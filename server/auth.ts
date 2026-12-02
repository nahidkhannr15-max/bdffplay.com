import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getSetting, setSetting } from './db.ts';

const ADMIN_USER_KEY = 'admin_username';
const ADMIN_HASH_KEY = 'admin_passcode_hash';
const DEFAULT_ADMIN_USERNAME = 'ZIM975';
// Pre-salted scrypt digest so no plain-text password resides in source code.
const DEFAULT_ADMIN_PASSCODE_HASH =
  'adc4192f9faa5cfef76ee9d1ff92f601:69fbd06a7008aa74286864dad9996397009358da6c970e27a3aa24b146ec09685c7a0b78a22498760618e22e6d3e476e26556fad8f05384624400194d9ccd258';

const IN_MEMORY_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.SESSION_SECRET?.trim() || IN_MEMORY_SIGNING_KEY;
}

export function hashPassword(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(secret: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  const derived = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function ensureDefaultAdminCredentials(): void {
  if (!getSetting(ADMIN_USER_KEY)) {
    setSetting(ADMIN_USER_KEY, DEFAULT_ADMIN_USERNAME);
  }
  if (!getSetting(ADMIN_HASH_KEY)) {
    setSetting(ADMIN_HASH_KEY, DEFAULT_ADMIN_PASSCODE_HASH);
  }
}

export function getAdminAuthState(): {
  hasEnvPasscode: boolean;
  needsSetup: boolean;
} {
  ensureDefaultAdminCredentials();
  const envCode = process.env.ADMIN_PASSCODE?.trim();
  if (envCode) {
    return { hasEnvPasscode: true, needsSetup: false };
  }
  const storedHash = getSetting(ADMIN_HASH_KEY);
  return { hasEnvPasscode: false, needsSetup: !storedHash };
}

export function setupInitialAdminPasscode(passcode: string): void {
  ensureDefaultAdminCredentials();
  const state = getAdminAuthState();
  if (!state.needsSetup) {
    throw new Error('Admin passcode is already configured.');
  }
  const clean = passcode.trim();
  if (clean.length < 4) {
    throw new Error('Passcode must be at least 4 characters.');
  }
  setSetting(ADMIN_HASH_KEY, hashPassword(clean));
}

export function updateAdminCredentials(
  username: string,
  passcode: string
): void {
  const cleanUser = username.trim();
  const cleanPass = passcode.trim();
  if (cleanUser.length < 3 || cleanUser.length > 32) {
    throw new Error('Admin username must be 3-32 characters.');
  }
  if (cleanPass.length < 4) {
    throw new Error('Admin password must be at least 4 characters.');
  }
  setSetting(ADMIN_USER_KEY, cleanUser);
  setSetting(ADMIN_HASH_KEY, hashPassword(cleanPass));
}

export function verifyAdminPasscode(passcode: string): boolean {
  ensureDefaultAdminCredentials();
  const clean = passcode.trim();
  if (!clean) return false;
  const envCode = process.env.ADMIN_PASSCODE?.trim();
  if (envCode) {
    const a = Buffer.from(clean);
    const b = Buffer.from(envCode);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const storedHash = getSetting(ADMIN_HASH_KEY);
  if (!storedHash) return false;
  return verifyPasswordHash(clean, storedHash);
}

export function getConfiguredAdminUsername(): string {
  ensureDefaultAdminCredentials();
  return (
    process.env.ADMIN_USERNAME?.trim() ||
    getSetting(ADMIN_USER_KEY) ||
    DEFAULT_ADMIN_USERNAME
  ).trim();
}

export function isReservedAdminUsername(username: string): boolean {
  const cleanUser = username.trim().toLowerCase();
  if (!cleanUser) return false;
  const expectedUser = getConfiguredAdminUsername().toLowerCase();
  const uA = Buffer.from(cleanUser);
  const uB = Buffer.from(expectedUser);
  return uA.length === uB.length && crypto.timingSafeEqual(uA, uB);
}

export function verifyAdminLogin(username: string, passcode: string): boolean {
  if (!isReservedAdminUsername(username)) return false;
  return verifyAdminPasscode(passcode);
}

function signToken(payloadObj: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken<T extends { exp?: number }>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as T;
    if (typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function issueAdminToken(): string {
  return signToken({
    role: 'admin',
    exp: Date.now() + 1000 * 60 * 60 * 12,
  });
}

export function verifyAdminToken(token: string): boolean {
  const decoded = verifySignedToken<{ role?: string; exp?: number }>(token);
  return Boolean(decoded && decoded.role === 'admin');
}

export function issuePlayerToken(playerId: number): string {
  return signToken({
    role: 'player',
    playerId,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
}

export function verifyPlayerToken(token: string): number | null {
  const decoded = verifySignedToken<{
    role?: string;
    playerId?: number;
    exp?: number;
  }>(token);
  if (
    !decoded ||
    decoded.role !== 'player' ||
    !Number.isFinite(decoded.playerId)
  ) {
    return null;
  }
  return Number(decoded.playerId);
}

export function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

export interface AuthedPlayerRequest extends Request {
  playerId?: number;
}

export function requirePlayer(
  req: AuthedPlayerRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  const playerId = token ? verifyPlayerToken(token) : null;
  if (!playerId) {
    res.status(401).json({ error: 'Please sign in to your BD FF PLAY account.' });
    return;
  }
  req.playerId = playerId;
  next();
}
