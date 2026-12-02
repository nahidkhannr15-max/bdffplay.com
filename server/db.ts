import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.resolve(DATA_DIR, 'topup.db');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    telegram_id INTEGER PRIMARY KEY,
    username TEXT,
    first_name TEXT NOT NULL,
    balance REAL NOT NULL DEFAULT 0,
    total_deposited REAL NOT NULL DEFAULT 0,
    total_spent REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    last_active_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS packages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    server_region TEXT NOT NULL DEFAULT 'BD',
    category_tag TEXT NOT NULL DEFAULT 'UID TOPUP',
    sort_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS payment_methods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    account_number TEXT NOT NULL,
    account_type TEXT NOT NULL DEFAULT 'Personal',
    instructions TEXT NOT NULL,
    min_amount REAL NOT NULL DEFAULT 20,
    active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS deposits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deposit_code TEXT NOT NULL UNIQUE,
    telegram_id INTEGER NOT NULL,
    method_name TEXT NOT NULL,
    sender_number TEXT NOT NULL,
    trx_id TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (telegram_id) REFERENCES users(telegram_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL UNIQUE,
    telegram_id INTEGER NOT NULL,
    package_id INTEGER,
    package_name TEXT NOT NULL,
    player_uid TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (telegram_id) REFERENCES users(telegram_id)
  );

  /* BD FF PLAY Tournament App Tables */
  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bfp_id TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    ff_uid TEXT,
    ff_ign TEXT,
    bdt_balance REAL NOT NULL DEFAULT 0,
    topup_balance REAL NOT NULL DEFAULT 0,
    total_matches INTEGER NOT NULL DEFAULT 0,
    total_won REAL NOT NULL DEFAULT 0,
    last_spin_date TEXT,
    created_at TEXT NOT NULL,
    last_active_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tournaments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_code TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL,
    title TEXT NOT NULL,
    rules_note TEXT NOT NULL,
    prize_pool REAL NOT NULL,
    prize_breakdown TEXT NOT NULL,
    entry_fee REAL NOT NULL,
    per_kill REAL NOT NULL DEFAULT 0,
    match_type TEXT NOT NULL,
    map_name TEXT NOT NULL,
    pov TEXT NOT NULL DEFAULT 'TPP',
    max_slots INTEGER NOT NULL DEFAULT 48,
    starts_at TEXT NOT NULL,
    room_id TEXT,
    room_pass TEXT,
    room_visible INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'upcoming',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS match_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tournament_id INTEGER NOT NULL,
    player_id INTEGER NOT NULL,
    slot_number INTEGER NOT NULL,
    in_game_name TEXT NOT NULL,
    player_uid TEXT NOT NULL,
    entry_paid REAL NOT NULL,
    kills INTEGER NOT NULL DEFAULT 0,
    rank_position INTEGER,
    prize_won REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(tournament_id, player_id),
    FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS app_deposits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deposit_code TEXT NOT NULL UNIQUE,
    player_id INTEGER NOT NULL,
    method_name TEXT NOT NULL,
    sender_number TEXT NOT NULL,
    trx_id TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS app_withdrawals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    withdraw_code TEXT NOT NULL UNIQUE,
    player_id INTEGER NOT NULL,
    method_name TEXT NOT NULL,
    receiver_number TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS app_topup_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL UNIQUE,
    player_id INTEGER NOT NULL,
    package_id INTEGER,
    package_name TEXT NOT NULL,
    server_region TEXT NOT NULL DEFAULT 'BD',
    player_uid TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tab_type TEXT NOT NULL DEFAULT 'App',
    target_player_id INTEGER,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS support_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER,
    sender_name TEXT NOT NULL,
    contact TEXT NOT NULL,
    message TEXT NOT NULL,
    admin_reply TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

// Safe migrations for existing packages table if created before BD FF PLAY columns
const pkgCols = db.prepare('PRAGMA table_info(packages)').all() as Array<{
  name: string;
}>;
const pkgColNames = new Set(pkgCols.map((c) => c.name));
if (!pkgColNames.has('server_region')) {
  db.exec(
    "ALTER TABLE packages ADD COLUMN server_region TEXT NOT NULL DEFAULT 'BD';"
  );
}
if (!pkgColNames.has('category_tag')) {
  db.exec(
    "ALTER TABLE packages ADD COLUMN category_tag TEXT NOT NULL DEFAULT 'UID TOPUP';"
  );
}

// Seed default packages if empty
const pkgCountRow = db
  .prepare('SELECT COUNT(*) as cnt FROM packages')
  .get() as { cnt: number };

if (pkgCountRow.cnt === 0) {
  const defaultPackages: Array<[string, number, string, string, number]> = [
    ['25 Diamonds', 25, 'BD', 'UID TOPUP', 1],
    ['50 Diamonds', 40, 'BD', 'UID TOPUP', 2],
    ['WEEKLY LITE', 50, 'BD', 'Weekly Lite', 3],
    ['115 Diamonds', 85, 'BD', 'UID TOPUP', 4],
    ['113 Diamonds', 105, 'BD', 'UID TOPUP', 5],
    ['240 Diamonds', 160, 'BD', 'UID TOPUP', 6],
    ['Weekly Membership', 160, 'BD', 'Weekly & Monthly', 7],
    ['283 Diamonds', 255, 'BD', 'UID TOPUP', 8],
    ['610 Diamonds', 400, 'BD', 'UID TOPUP', 9],
    ['566 Diamonds', 505, 'BD', 'UID TOPUP', 10],
    ['Monthly Membership', 790, 'BD', 'Weekly & Monthly', 11],
    ['1240 Diamonds', 790, 'BD', 'UID TOPUP', 12],
    ['1132 Diamonds', 1065, 'BD', 'UID TOPUP', 13],
    ['2530 Diamonds', 1570, 'BD', 'UID TOPUP', 14],
    ['2830 Diamonds', 2500, 'BD', 'UID TOPUP', 15],
    ['Level Up Pass (BD)', 160, 'BD', 'Level Up Pass', 16],
    ['UniPin 100 Voucher', 92, 'BD', 'UniPin Voucher', 17],
    ['140 Diamonds (ID)', 115, 'ID', 'UID TOPUP (ID)', 18],
    ['Weekly Membership (ID)', 170, 'ID', 'Weekly & Monthly (ID)', 19],
    ['Level Up Pass (ID)', 180, 'ID', 'Level Up Pass (ID)', 20],
  ];
  const insertPkg = db.prepare(
    'INSERT INTO packages (name, price, server_region, category_tag, sort_order, active) VALUES (?, ?, ?, ?, ?, 1)'
  );
  for (const [name, price, region, tag, sortOrder] of defaultPackages) {
    insertPkg.run(name, price, region, tag, sortOrder);
  }
}

// Seed default payment methods if empty
const pmCountRow = db
  .prepare('SELECT COUNT(*) as cnt FROM payment_methods')
  .get() as { cnt: number };

if (pmCountRow.cnt === 0) {
  const insertPm = db.prepare(
    'INSERT INTO payment_methods (name, account_number, account_type, instructions, min_amount, active) VALUES (?, ?, ?, ?, ?, 1)'
  );
  insertPm.run(
    'bKash',
    '01790747253',
    'Personal (Send Money)',
    'বিকাশ অ্যাপ থেকে Send Money অপশনে গিয়ে উক্ত নাম্বারে টাকা পাঠান।',
    20
  );
  insertPm.run(
    'Nagad',
    '01300404024',
    'Personal (Send Money)',
    'নগদ অ্যাপ থেকে Send Money অপশনে গিয়ে উক্ত নাম্বারে টাকা পাঠান।',
    20
  );
}

// Ensure Rocket deposit method is closed
db.prepare("DELETE FROM payment_methods WHERE LOWER(name) = 'rocket'").run();

// Seed initial tournaments for BD FF PLAY if empty
const tourneyCountRow = db
  .prepare('SELECT COUNT(*) as cnt FROM tournaments')
  .get() as { cnt: number };

if (tourneyCountRow.cnt === 0) {
  const now = Date.now();
  const h = 3600 * 1000;
  const insertTourney = db.prepare(`
    INSERT INTO tournaments (
      match_code, category, subcategory, title, rules_note, prize_pool,
      prize_breakdown, entry_fee, per_kill, match_type, map_name, pov,
      max_slots, starts_at, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const created = new Date(now - 24 * h).toISOString();
  const seeds: Array<[string, string, string, string, string, number, string, number, number, string, string, string, number, number, string]> = [
    [
      '#144797',
      'BR',
      'BR Solo',
      'Solo Time | Normal | ম্যাচ ৪',
      'জয়েন করার আগে রুলস পরে নেন। রুলস ফলো না করলে রিওয়ার্ড দেয়া হবে না & রিফান্ড পাবেন না।',
      405,
      '1st: 200 TK · 2nd: 120 TK · 3rd: 85 TK · Per Kill: 5 TK',
      10,
      5,
      'Solo',
      'Bermuda',
      'TPP',
      48,
      now + 4.8 * h,
      'upcoming',
    ],
    [
      '#144798',
      'BR',
      'BR Solo',
      'Solo Time | Normal | ম্যাচ ৫',
      'জয়েন করার আগে রুলস পরে নেন। হ্যাক বা টিম-আপ সম্পূর্ণ নিষিদ্ধ।',
      405,
      '1st: 200 TK · 2nd: 120 TK · 3rd: 85 TK · Per Kill: 5 TK',
      10,
      5,
      'Solo',
      'Bermuda',
      'TPP',
      48,
      now + 6.5 * h,
      'upcoming',
    ],
    [
      '#144810',
      'BR',
      'BR Duo',
      'Duo Rush | Classic | ম্যাচ ২',
      'স্কোয়াড/ডুও মেম্বারদের অবশ্যই একই স্লটে জয়েন করতে হবে।',
      520,
      '1st: 300 TK · 2nd: 140 TK · 3rd: 80 TK · Per Kill: 8 TK',
      20,
      8,
      'Duo',
      'Bermuda',
      'TPP',
      48,
      now + 3.2 * h,
      'upcoming',
    ],
    [
      '#144830',
      'BR',
      'BR E-Sports PRO League',
      'Br Pro League Time | Normal | ম্যাচ ১',
      'শুধুমাত্র মোবাইল প্লেয়ার এলাউড। পিসি/এমুলেটর সম্পূর্ণ নিষিদ্ধ।',
      380,
      '1st: 220 TK · 2nd: 100 TK · 3rd: 60 TK',
      10,
      0,
      'Squad',
      'Purgatory',
      'TPP',
      48,
      now + 5.3 * h,
      'upcoming',
    ],
    [
      '#144859',
      'CS',
      'Clash Squad',
      'CS 4 V 4 || 1,3,5,7 VS 2,4,6,8 || সবাই',
      'CS ম্যাচ এর রুলস গুলো ভালোমতো পড়ে জয়েন দিবেন। কেউ রুলস ভঙ্গ করলে রিওয়ার্ড পাবেন না।',
      320,
      'Winner Team: 320 TK (80 TK / Player)',
      50,
      0,
      'Squad',
      'Bermuda',
      'TPP',
      8,
      now + 4.9 * h,
      'upcoming',
    ],
    [
      '#144860',
      'CS',
      'CS 1v1',
      'CS 1 V 1 || Only Desert & UMP ||',
      'জিতে সাথে সাথে উইন স্ক্রিনশট সাপোর্টে পাঠাবেন। গ্রেনেড নিষিদ্ধ।',
      180,
      'Winner: 180 TK',
      100,
      0,
      'Solo',
      'Bermuda',
      'TPP',
      2,
      now + 2.1 * h,
      'upcoming',
    ],
    [
      '#144865',
      'CS',
      'CS Headshot Only',
      'CS Headshot Only || 1v1 Custom ||',
      'কেবল হেডশট কিল কাউন্ট হবে। বডি কিল নিষিদ্ধ।',
      190,
      'Winner: 190 TK',
      110,
      0,
      'Solo',
      'Bermuda',
      'TPP',
      2,
      now + 3.7 * h,
      'upcoming',
    ],
    [
      '#144905',
      'LW',
      'Lone Wolf 1V1',
      'Lone Wolf 1 VS 1 || No Grenade ||',
      'রুম স্টার্ট হওয়ার ৫ মিনিট আগে রুম আইডি পাসওয়ার্ড দেওয়া হবে।',
      90,
      'Winner: 90 TK',
      50,
      0,
      'Solo',
      'Bermuda',
      'TPP',
      2,
      now + 1.8 * h,
      'upcoming',
    ],
    [
      '#144911',
      'LW',
      'Lone Wolf 2V2',
      'Lone Wolf 2 VS 2 || [1,3 VS 2,4]',
      'স্লট [1,3] vs [2,4] নিয়ম মেনে বসতে হবে।',
      160,
      'Winner Duo: 160 TK',
      50,
      0,
      'Duo',
      'Bermuda',
      'TPP',
      4,
      now + 4.8 * h,
      'upcoming',
    ],
    [
      '#144643',
      'LW',
      'Lose To Win',
      'Lose To Win 1 VS 1 || যে আগে ০ রাউন্ডে হারবে সে উইনার',
      'ম্যাচ শুরুর আগে রুলস ভালোমতো পড়ে নিন। ইচ্ছাকৃত আফকে থাকা যাবে না।',
      100,
      'Winner (Loser of match): 100 TK',
      60,
      0,
      'Solo',
      'Bermuda',
      'TPP',
      2,
      now + 4.9 * h,
      'upcoming',
    ],
    [
      '#144920',
      'LW',
      'LW Headshot Only',
      'LW Headshot Only || One Tap M1887 ||',
      'শুধু ওয়ান ট্যাপ হেডশট প্রযোজ্য।',
      150,
      'Winner: 150 TK',
      80,
      0,
      'Solo',
      'Bermuda',
      'TPP',
      2,
      now + 5.5 * h,
      'upcoming',
    ],
    [
      '#144249',
      'BR',
      'BR Solo',
      'Solo Time | Normal | ম্যাচ ১ (Completed)',
      'ম্যাচ সম্পন্ন হয়েছে। বিজয়ীদের ওয়ালেটে পুরস্কার পাঠানো হয়েছে।',
      405,
      '1st: 200 TK · 2nd: 120 TK · 3rd: 85 TK · Per Kill: 5 TK',
      10,
      5,
      'Solo',
      'Bermuda',
      'TPP',
      48,
      now - 4 * h,
      'completed',
    ],
    [
      '#144248',
      'BR',
      'BR Solo',
      'Solo Time | Normal | ম্যাচ ২ (Completed)',
      'ম্যাচ সম্পন্ন হয়েছে। রেজাল্ট লিস্ট দেখুন।',
      405,
      '1st: 200 TK · 2nd: 120 TK · 3rd: 85 TK · Per Kill: 5 TK',
      10,
      5,
      'Solo',
      'Bermuda',
      'TPP',
      48,
      now - 8 * h,
      'completed',
    ],
  ];

  for (const s of seeds) {
    insertTourney.run(
      s[0],
      s[1],
      s[2],
      s[3],
      s[4],
      s[5],
      s[6],
      s[7],
      s[8],
      s[9],
      s[10],
      s[11],
      s[12],
      new Date(s[13]).toISOString(),
      s[14],
      created
    );
  }
}

// Seed initial notifications if empty
const notifCountRow = db
  .prepare('SELECT COUNT(*) as cnt FROM notifications')
  .get() as { cnt: number };

if (notifCountRow.cnt === 0) {
  const now = Date.now();
  const insertNotif = db.prepare(
    'INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES (?, NULL, ?, ?, ?)'
  );
  insertNotif.run(
    'Matches',
    'LW 2v2',
    'LW 2v2 ম্যাচ সন্ধ্যা ৭:০০ টায়! যারা উইন হবেন তারা সাপোর্টে উইন স্ক্রিনশট দিন।',
    new Date(now - 3600 * 1000).toISOString()
  );
  insertNotif.run(
    'Matches',
    'BR SQUAD',
    'সবাই জয়েন করেন, নিজের SQUAD নিয়ে তাড়াতাড়ি চলে আসুন।',
    new Date(now - 7200 * 1000).toISOString()
  );
  insertNotif.run(
    'App',
    'BD FF PLAY Welcome Bonus',
    'নতুন টুর্নামেন্ট ও সবচেয়ে কম দামে ফ্রি ফায়ার ডায়মন্ড টপআপ চালু হয়েছে!',
    new Date(now - 14400 * 1000).toISOString()
  );
}

// Interfaces
export interface UserRow {
  telegram_id: number;
  username: string | null;
  first_name: string;
  balance: number;
  total_deposited: number;
  total_spent: number;
  created_at: string;
  last_active_at: string;
}

export interface PackageRow {
  id: number;
  name: string;
  price: number;
  server_region: string;
  category_tag: string;
  sort_order: number;
  active: number;
}

export interface PaymentMethodRow {
  id: number;
  name: string;
  account_number: string;
  account_type: string;
  instructions: string;
  min_amount: number;
  active: number;
}

export interface DepositRow {
  id: number;
  deposit_code: string;
  telegram_id: number;
  method_name: string;
  sender_number: string;
  trx_id: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string | null;
  first_name?: string;
}

export interface OrderRow {
  id: number;
  order_code: string;
  telegram_id: number;
  package_id: number | null;
  package_name: string;
  player_uid: string;
  amount: number;
  status: 'pending' | 'completed' | 'refunded';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string | null;
  first_name?: string;
}

export interface PlayerRow {
  id: number;
  bfp_id: string;
  username: string;
  phone: string;
  password_hash?: string;
  ff_uid: string | null;
  ff_ign: string | null;
  bdt_balance: number;
  topup_balance: number;
  total_matches: number;
  total_won: number;
  last_spin_date: string | null;
  created_at: string;
  last_active_at: string;
}

export interface TournamentRow {
  id: number;
  match_code: string;
  category: 'BR' | 'CS' | 'LW';
  subcategory: string;
  title: string;
  rules_note: string;
  prize_pool: number;
  prize_breakdown: string;
  entry_fee: number;
  per_kill: number;
  match_type: string;
  map_name: string;
  pov: string;
  max_slots: number;
  starts_at: string;
  room_id: string | null;
  room_pass: string | null;
  room_visible: number;
  status: 'upcoming' | 'live' | 'completed' | 'cancelled';
  created_at: string;
  joined_count?: number;
  user_joined?: boolean;
  user_slot?: number | null;
}

export interface MatchEntryRow {
  id: number;
  tournament_id: number;
  player_id: number;
  slot_number: number;
  in_game_name: string;
  player_uid: string;
  entry_paid: number;
  kills: number;
  rank_position: number | null;
  prize_won: number;
  created_at: string;
  bfp_id?: string;
  username?: string;
}

export interface AppDepositRow {
  id: number;
  deposit_code: string;
  player_id: number;
  method_name: string;
  sender_number: string;
  trx_id: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string;
  bfp_id?: string;
}

export interface AppWithdrawRow {
  id: number;
  withdraw_code: string;
  player_id: number;
  method_name: string;
  receiver_number: string;
  amount: number;
  status: 'pending' | 'paid' | 'rejected';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string;
  bfp_id?: string;
}

export interface AppTopupOrderRow {
  id: number;
  order_code: string;
  player_id: number;
  package_id: number | null;
  package_name: string;
  server_region: string;
  player_uid: string;
  amount: number;
  status: 'pending' | 'completed' | 'refunded';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string;
  bfp_id?: string;
}

export interface NotificationRow {
  id: number;
  tab_type: 'App' | 'Matches' | 'Yours';
  target_player_id: number | null;
  title: string;
  message: string;
  created_at: string;
}

export interface SupportMessageRow {
  id: number;
  player_id: number | null;
  sender_name: string;
  contact: string;
  message: string;
  admin_reply: string | null;
  status: 'open' | 'replied';
  created_at: string;
  updated_at: string;
}

export function getSetting(key: string): string | null {
  const row = db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

export interface AdminNotifyConfig {
  chatId: string;
  enabled: boolean;
}

export function getAdminNotificationConfig(): AdminNotifyConfig {
  const chatId = getSetting('admin_notify_chat_id') || '';
  const rawEnabled = getSetting('admin_notify_enabled');
  const enabled = rawEnabled === null ? Boolean(chatId) : rawEnabled === '1';
  return { chatId, enabled };
}

export function setAdminNotificationConfig(
  chatId: string,
  enabled: boolean
): AdminNotifyConfig {
  const cleanId = chatId.trim();
  if (cleanId && !/^-?\d{5,20}$/.test(cleanId)) {
    throw new Error('Telegram Chat ID must be a valid numeric ID.');
  }
  setSetting('admin_notify_chat_id', cleanId);
  setSetting('admin_notify_enabled', enabled ? '1' : '0');
  return getAdminNotificationConfig();
}

export function getSupportChannelUrl(): string {
  return getSetting('support_channel_url') || 'https://t.me/bdffplay_official';
}

export function setSupportChannelUrl(url: string): string {
  const clean = url.trim();
  if (clean && !/^https?:\/\//i.test(clean)) {
    throw new Error('Channel URL must start with https:// or http://');
  }
  setSetting('support_channel_url', clean);
  return getSupportChannelUrl();
}

// ==========================================
// Player Auth & Profile Functions
// ==========================================
export function sanitizePlayer(row: PlayerRow): Omit<PlayerRow, 'password_hash'> {
  const { password_hash: _ignored, ...safe } = row;
  return safe;
}

export function registerPlayer(params: {
  username: string;
  phone: string;
  passwordHash: string;
  ffUid?: string;
  ffIgn?: string;
}): Omit<PlayerRow, 'password_hash'> {
  const now = new Date().toISOString();
  const cleanUser = params.username.trim();
  const existing = db
    .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?)')
    .get(cleanUser) as { id: number } | undefined;
  if (existing) {
    throw new Error('এই ইউজারনেমটি আগেই নেওয়া হয়েছে। অন্য একটি দিন।');
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const countRow = db
      .prepare('SELECT COALESCE(MAX(id), 0) as maxId FROM players')
      .get() as { maxId: number };
    const bfpId = `#${100927 + countRow.maxId}`;

    const info = db
      .prepare(
        `INSERT INTO players (bfp_id, username, phone, password_hash, ff_uid, ff_ign, bdt_balance, topup_balance, total_matches, total_won, created_at, last_active_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?)`
      )
      .run(
        bfpId,
        cleanUser,
        params.phone.trim(),
        params.passwordHash,
        params.ffUid?.trim() || null,
        params.ffIgn?.trim() || null,
        now,
        now
      );
    const created = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as PlayerRow;
    db.exec('COMMIT;');
    return sanitizePlayer(created);
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function findPlayerByUsernameOrPhone(
  identifier: string
): PlayerRow | null {
  const clean = identifier.trim();
  const row = db
    .prepare(
      'SELECT * FROM players WHERE LOWER(username) = LOWER(?) OR phone = ? LIMIT 1'
    )
    .get(clean, clean) as unknown as PlayerRow | undefined;
  return row ?? null;
}

export function getPlayerById(
  playerId: number
): Omit<PlayerRow, 'password_hash'> | null {
  const row = db
    .prepare('SELECT * FROM players WHERE id = ?')
    .get(playerId) as unknown as PlayerRow | undefined;
  return row ? sanitizePlayer(row) : null;
}

export function updatePlayerProfile(
  playerId: number,
  params: { ffUid?: string; ffIgn?: string; phone?: string }
): Omit<PlayerRow, 'password_hash'> {
  const existing = getPlayerById(playerId);
  if (!existing) throw new Error('Player not found.');
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE players SET ff_uid = ?, ff_ign = ?, phone = ?, last_active_at = ? WHERE id = ?'
  ).run(
    params.ffUid !== undefined ? params.ffUid.trim() || null : existing.ff_uid,
    params.ffIgn !== undefined ? params.ffIgn.trim() || null : existing.ff_ign,
    params.phone !== undefined && params.phone.trim()
      ? params.phone.trim()
      : existing.phone,
    now,
    playerId
  );
  return getPlayerById(playerId)!;
}

export function spinDailyWheelAtomic(playerId: number): {
  reward: number;
  player: Omit<PlayerRow, 'password_hash'>;
} {
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  const rewards = [0, 2, 5, 10, 3, 1, 15, 5];
  const reward = rewards[crypto.randomInt(0, rewards.length)];

  db.exec('BEGIN IMMEDIATE;');
  try {
    const p = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(playerId) as unknown as PlayerRow | undefined;
    if (!p) throw new Error('Player not found.');
    if (p.last_spin_date === today) {
      throw new Error('আজকের ডেইলি স্পিন ইতিমধ্যে ব্যবহার করেছেন। আগামীকাল আবার আসুন!');
    }
    db.prepare(
      'UPDATE players SET topup_balance = topup_balance + ?, last_spin_date = ?, last_active_at = ? WHERE id = ?'
    ).run(reward, today, now, playerId);

    if (reward > 0) {
      db.prepare(
        "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
      ).run(
        playerId,
        'Daily Spin Reward',
        `অভিনন্দন! ডেইলি স্পিনে আপনি ${reward} ৳ টপআপ বোনাস পেয়েছেন।`,
        now
      );
    }

    const updated = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(playerId) as unknown as PlayerRow;
    db.exec('COMMIT;');
    return { reward, player: sanitizePlayer(updated) };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

// ==========================================
// Tournament & Match Functions
// ==========================================
export function listTournamentsForClient(
  playerId?: number | null
): TournamentRow[] {
  const rows = db
    .prepare(
      `SELECT t.*,
              (SELECT COUNT(*) FROM match_entries me WHERE me.tournament_id = t.id) as joined_count
       FROM tournaments t
       ORDER BY CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END, t.starts_at ASC, t.id DESC`
    )
    .all() as unknown as TournamentRow[];

  let joinedMap = new Map<number, number>();
  if (playerId) {
    const myEntries = db
      .prepare(
        'SELECT tournament_id, slot_number FROM match_entries WHERE player_id = ?'
      )
      .all(playerId) as Array<{ tournament_id: number; slot_number: number }>;
    for (const e of myEntries) {
      joinedMap.set(e.tournament_id, e.slot_number);
    }
  }

  return rows.map((row) => {
    const slot = joinedMap.get(row.id) ?? null;
    const isJoined = slot !== null;
    const canSeeRoom = Boolean(row.room_visible && isJoined);
    return {
      ...row,
      room_id: canSeeRoom ? row.room_id : null,
      room_pass: canSeeRoom ? row.room_pass : null,
      user_joined: isJoined,
      user_slot: slot,
    };
  });
}

export function getTournamentSlotsAndResults(tournamentId: number): {
  tournament: TournamentRow | null;
  entries: MatchEntryRow[];
} {
  const t = db
    .prepare('SELECT * FROM tournaments WHERE id = ?')
    .get(tournamentId) as unknown as TournamentRow | undefined;
  if (!t) return { tournament: null, entries: [] };

  const entries = db
    .prepare(
      `SELECT me.*, p.username, p.bfp_id
       FROM match_entries me
       JOIN players p ON p.id = me.player_id
       WHERE me.tournament_id = ?
       ORDER BY CASE WHEN me.rank_position IS NULL THEN 999 ELSE me.rank_position END ASC, me.slot_number ASC`
    )
    .all(tournamentId) as unknown as MatchEntryRow[];

  const { room_id: _rid, room_pass: _rp, ...safeT } = t;
  return {
    tournament: { ...safeT, room_id: null, room_pass: null },
    entries,
  };
}

export function listPlayerJoinedMatches(playerId: number) {
  return db
    .prepare(
      `SELECT t.id, t.match_code, t.category, t.subcategory, t.title, t.rules_note,
              t.prize_pool, t.prize_breakdown, t.entry_fee, t.per_kill, t.match_type,
              t.map_name, t.pov, t.max_slots, t.starts_at, t.room_visible, t.status,
              CASE WHEN t.room_visible = 1 THEN t.room_id ELSE NULL END as room_id,
              CASE WHEN t.room_visible = 1 THEN t.room_pass ELSE NULL END as room_pass,
              me.slot_number, me.in_game_name, me.player_uid, me.kills, me.rank_position, me.prize_won,
              (SELECT COUNT(*) FROM match_entries x WHERE x.tournament_id = t.id) as joined_count
       FROM match_entries me
       JOIN tournaments t ON t.id = me.tournament_id
       WHERE me.player_id = ?
       ORDER BY me.id DESC`
    )
    .all(playerId);
}

export function joinTournamentAtomic(params: {
  playerId: number;
  tournamentId: number;
  inGameName: string;
  playerUid: string;
}): {
  entry: MatchEntryRow;
  player: Omit<PlayerRow, 'password_hash'>;
} {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const t = db
      .prepare('SELECT * FROM tournaments WHERE id = ?')
      .get(params.tournamentId) as unknown as TournamentRow | undefined;
    if (!t) throw new Error('ম্যাচটি পাওয়া যায়নি।');
    if (t.status !== 'upcoming' && t.status !== 'live') {
      throw new Error('এই ম্যাচে এখন জয়েন করা যাবে না।');
    }

    const existing = db
      .prepare(
        'SELECT id FROM match_entries WHERE tournament_id = ? AND player_id = ?'
      )
      .get(params.tournamentId, params.playerId) as { id: number } | undefined;
    if (existing) {
      throw new Error('আপনি ইতিমধ্যে এই ম্যাচে জয়েন করেছেন!');
    }

    const countRow = db
      .prepare(
        'SELECT COUNT(*) as cnt FROM match_entries WHERE tournament_id = ?'
      )
      .get(params.tournamentId) as { cnt: number };
    if (countRow.cnt >= t.max_slots) {
      throw new Error('দুঃখিত, এই ম্যাচের সব স্লট পূর্ণ হয়ে গেছে।');
    }

    const player = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(params.playerId) as unknown as PlayerRow | undefined;
    if (!player) throw new Error('Player account not found.');

    const totalAvail = player.topup_balance + player.bdt_balance;
    if (totalAvail < t.entry_fee) {
      throw new Error(
        `ব্যালেন্স অপর্যাপ্ত! এন্ট্রি ফি ${t.entry_fee} ৳, আপনার মোট ব্যালেন্স ${totalAvail.toFixed(0)} ৳।`
      );
    }

    // Deduct from topup_balance first, remainder from bdt_balance
    const fromTopup = Math.min(player.topup_balance, t.entry_fee);
    const fromBdt = t.entry_fee - fromTopup;

    db.prepare(
      `UPDATE players
       SET topup_balance = topup_balance - ?,
           bdt_balance = bdt_balance - ?,
           total_matches = total_matches + 1,
           ff_uid = COALESCE(ff_uid, ?),
           ff_ign = COALESCE(ff_ign, ?),
           last_active_at = ?
       WHERE id = ?`
    ).run(
      fromTopup,
      fromBdt,
      params.playerUid,
      params.inGameName,
      now,
      params.playerId
    );

    const nextSlot = countRow.cnt + 1;
    const info = db
      .prepare(
        `INSERT INTO match_entries (tournament_id, player_id, slot_number, in_game_name, player_uid, entry_paid, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        params.tournamentId,
        params.playerId,
        nextSlot,
        params.inGameName.trim().slice(0, 40),
        params.playerUid.trim().slice(0, 20),
        t.entry_fee,
        now
      );

    db.prepare(
      "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
    ).run(
      params.playerId,
      `${t.subcategory} · ${t.match_code}`,
      `আপনি সফলভাবে "${t.title}" ম্যাচে জয়েন করেছেন (Slot #${nextSlot})। সময়মতো Room ID ও পাসওয়ার্ড চেক করুন।`,
      now
    );

    const entry = db
      .prepare('SELECT * FROM match_entries WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as MatchEntryRow;
    const updatedPlayer = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(params.playerId) as unknown as PlayerRow;

    db.exec('COMMIT;');
    return { entry, player: sanitizePlayer(updatedPlayer) };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function createTournament(params: {
  category: 'BR' | 'CS' | 'LW';
  subcategory: string;
  title: string;
  rulesNote: string;
  prizePool: number;
  prizeBreakdown: string;
  entryFee: number;
  perKill: number;
  matchType: string;
  mapName: string;
  pov: string;
  maxSlots: number;
  startsAt: string;
}): TournamentRow {
  const now = new Date().toISOString();
  const code = `#${145000 + crypto.randomInt(100, 9999)}`;
  const info = db
    .prepare(
      `INSERT INTO tournaments (
        match_code, category, subcategory, title, rules_note, prize_pool,
        prize_breakdown, entry_fee, per_kill, match_type, map_name, pov,
        max_slots, starts_at, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'upcoming', ?)`
    )
    .run(
      code,
      params.category,
      params.subcategory.trim(),
      params.title.trim(),
      params.rulesNote.trim(),
      params.prizePool,
      params.prizeBreakdown.trim(),
      params.entryFee,
      params.perKill,
      params.matchType,
      params.mapName,
      params.pov || 'TPP',
      params.maxSlots,
      params.startsAt,
      now
    );

  return db
    .prepare('SELECT * FROM tournaments WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as unknown as TournamentRow;
}

export function updateTournamentAdmin(
  tournamentId: number,
  params: {
    title?: string;
    prize_pool?: number;
    entry_fee?: number;
    per_kill?: number;
    max_slots?: number;
    starts_at?: string;
    room_id?: string | null;
    room_pass?: string | null;
    room_visible?: number;
    status?: 'upcoming' | 'live' | 'completed' | 'cancelled';
    rules_note?: string;
    prize_breakdown?: string;
  }
): TournamentRow {
  const existing = db
    .prepare('SELECT * FROM tournaments WHERE id = ?')
    .get(tournamentId) as unknown as TournamentRow | undefined;
  if (!existing) throw new Error('Tournament not found.');

  db.prepare(
    `UPDATE tournaments SET
      title = ?, prize_pool = ?, entry_fee = ?, per_kill = ?, max_slots = ?,
      starts_at = ?, room_id = ?, room_pass = ?, room_visible = ?, status = ?,
      rules_note = ?, prize_breakdown = ?
     WHERE id = ?`
  ).run(
    params.title !== undefined ? params.title.trim() : existing.title,
    params.prize_pool !== undefined ? params.prize_pool : existing.prize_pool,
    params.entry_fee !== undefined ? params.entry_fee : existing.entry_fee,
    params.per_kill !== undefined ? params.per_kill : existing.per_kill,
    params.max_slots !== undefined ? params.max_slots : existing.max_slots,
    params.starts_at !== undefined ? params.starts_at : existing.starts_at,
    params.room_id !== undefined ? params.room_id : existing.room_id,
    params.room_pass !== undefined ? params.room_pass : existing.room_pass,
    params.room_visible !== undefined
      ? params.room_visible
        ? 1
        : 0
      : existing.room_visible,
    params.status !== undefined ? params.status : existing.status,
    params.rules_note !== undefined
      ? params.rules_note.trim()
      : existing.rules_note,
    params.prize_breakdown !== undefined
      ? params.prize_breakdown.trim()
      : existing.prize_breakdown,
    tournamentId
  );

  if (params.room_visible && params.room_id) {
    const now = new Date().toISOString();
    const joined = db
      .prepare('SELECT player_id FROM match_entries WHERE tournament_id = ?')
      .all(tournamentId) as Array<{ player_id: number }>;
    const insertN = db.prepare(
      "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Matches', ?, ?, ?, ?)"
    );
    for (const j of joined) {
      insertN.run(
        j.player_id,
        `Room ID Published · ${existing.match_code}`,
        `"${existing.title}" ম্যাচের Room ID & Password প্রকাশ করা হয়েছে। My Matches থেকে এখনই জয়েন করুন!`,
        now
      );
    }
  }

  return db
    .prepare('SELECT * FROM tournaments WHERE id = ?')
    .get(tournamentId) as unknown as TournamentRow;
}

export function publishMatchRewardsAtomic(params: {
  tournamentId: number;
  awards: Array<{
    entryId: number;
    kills: number;
    rankPosition: number | null;
    prizeWon: number;
  }>;
}): TournamentRow {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const t = db
      .prepare('SELECT * FROM tournaments WHERE id = ?')
      .get(params.tournamentId) as unknown as TournamentRow | undefined;
    if (!t) throw new Error('Tournament not found.');

    for (const a of params.awards) {
      const entry = db
        .prepare(
          'SELECT * FROM match_entries WHERE id = ? AND tournament_id = ?'
        )
        .get(a.entryId, params.tournamentId) as
        | unknown as MatchEntryRow
        | undefined;
      if (!entry) continue;

      const deltaPrize = Math.max(0, a.prizeWon) - entry.prize_won;
      db.prepare(
        'UPDATE match_entries SET kills = ?, rank_position = ?, prize_won = ? WHERE id = ?'
      ).run(
        Math.max(0, a.kills),
        a.rankPosition,
        Math.max(0, a.prizeWon),
        entry.id
      );

      if (deltaPrize !== 0) {
        db.prepare(
          'UPDATE players SET bdt_balance = MAX(0, bdt_balance + ?), total_won = MAX(0, total_won + ?) WHERE id = ?'
        ).run(deltaPrize, deltaPrize, entry.player_id);

        if (deltaPrize > 0) {
          db.prepare(
            "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
          ).run(
            entry.player_id,
            `Prize Credited · ${t.match_code}`,
            `অভিনন্দন! "${t.title}" ম্যাচে আপনি ${a.prizeWon} ৳ পুরস্কার জিতেছেন। আপনার BDT Balance-এ যোগ হয়েছে।`,
            now
          );
        }
      }
    }

    db.prepare("UPDATE tournaments SET status = 'completed' WHERE id = ?").run(
      params.tournamentId
    );
    const updated = db
      .prepare('SELECT * FROM tournaments WHERE id = ?')
      .get(params.tournamentId) as unknown as TournamentRow;
    db.exec('COMMIT;');
    return updated;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function cancelTournamentAndRefundAtomic(tournamentId: number): void {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const t = db
      .prepare('SELECT * FROM tournaments WHERE id = ?')
      .get(tournamentId) as unknown as TournamentRow | undefined;
    if (!t) throw new Error('Tournament not found.');
    if (t.status === 'cancelled') throw new Error('Already cancelled.');

    const entries = db
      .prepare('SELECT * FROM match_entries WHERE tournament_id = ?')
      .all(tournamentId) as unknown as MatchEntryRow[];

    for (const e of entries) {
      db.prepare(
        'UPDATE players SET topup_balance = topup_balance + ? WHERE id = ?'
      ).run(e.entry_paid, e.player_id);
      db.prepare(
        "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
      ).run(
        e.player_id,
        `Match Refund · ${t.match_code}`,
        `"${t.title}" ম্যাচ বাতিল হওয়ায় আপনার ${e.entry_paid} ৳ ওয়ালেটে রিফান্ড করা হয়েছে।`,
        now
      );
    }

    db.prepare("UPDATE tournaments SET status = 'cancelled' WHERE id = ?").run(
      tournamentId
    );
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

// ==========================================
// App Wallet: Deposits, Withdrawals, TopUp Orders
// ==========================================
export function createAppDeposit(params: {
  playerId: number;
  methodName: string;
  senderNumber: string;
  trxId: string;
  amount: number;
}): AppDepositRow {
  const now = new Date().toISOString();
  const code = `DEP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const info = db
    .prepare(
      `INSERT INTO app_deposits (deposit_code, player_id, method_name, sender_number, trx_id, amount, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    )
    .run(
      code,
      params.playerId,
      params.methodName,
      params.senderNumber.trim(),
      params.trxId.trim(),
      params.amount,
      now,
      now
    );

  return db
    .prepare('SELECT * FROM app_deposits WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as unknown as AppDepositRow;
}

export function resolveAppDepositAtomic(
  depositId: number,
  decision: 'approved' | 'rejected',
  adminNote?: string
): AppDepositRow {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const dep = db
      .prepare('SELECT * FROM app_deposits WHERE id = ?')
      .get(depositId) as unknown as AppDepositRow | undefined;
    if (!dep) throw new Error('Deposit request not found.');
    if (dep.status !== 'pending') throw new Error(`Deposit already ${dep.status}.`);

    db.prepare(
      'UPDATE app_deposits SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?'
    ).run(decision, adminNote ?? null, now, depositId);

    if (decision === 'approved') {
      db.prepare(
        'UPDATE players SET topup_balance = topup_balance + ? WHERE id = ?'
      ).run(dep.amount, dep.player_id);
      db.prepare(
        "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
      ).run(
        dep.player_id,
        `Deposit Approved · ${dep.deposit_code}`,
        `আপনার ${dep.amount} ৳ ডিপোজিট (${dep.method_name}, TrxID: ${dep.trx_id}) অনুমোদিত হয়েছে ও Topup Balance-এ যোগ হয়েছে।`,
        now
      );
    } else {
      db.prepare(
        "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
      ).run(
        dep.player_id,
        `Deposit Rejected · ${dep.deposit_code}`,
        `আপনার ${dep.amount} ৳ ডিপোজিট বাতিল হয়েছে।${adminNote ? ` কারণ: ${adminNote}` : ''}`,
        now
      );
    }

    const updated = db
      .prepare('SELECT * FROM app_deposits WHERE id = ?')
      .get(depositId) as unknown as AppDepositRow;
    db.exec('COMMIT;');
    return updated;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function createAppWithdrawalAtomic(params: {
  playerId: number;
  methodName: string;
  receiverNumber: string;
  amount: number;
}): AppWithdrawRow {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const p = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(params.playerId) as unknown as PlayerRow | undefined;
    if (!p) throw new Error('Player not found.');
    if (params.amount < 50) {
      throw new Error('সর্বনিম্ন উইথড্র ৫০ ৳।');
    }
    if (p.bdt_balance < params.amount) {
      throw new Error(
        `উইথড্রযোগ্য BDT ব্যালেন্স অপর্যাপ্ত (বর্তমান: ${p.bdt_balance.toFixed(0)} ৳)।`
      );
    }

    db.prepare(
      'UPDATE players SET bdt_balance = bdt_balance - ?, last_active_at = ? WHERE id = ?'
    ).run(params.amount, now, params.playerId);

    const code = `WDR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const info = db
      .prepare(
        `INSERT INTO app_withdrawals (withdraw_code, player_id, method_name, receiver_number, amount, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
      .run(
        code,
        params.playerId,
        params.methodName,
        params.receiverNumber.trim(),
        params.amount,
        now,
        now
      );

    const created = db
      .prepare('SELECT * FROM app_withdrawals WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as AppWithdrawRow;
    db.exec('COMMIT;');
    return created;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function resolveAppWithdrawalAtomic(
  withdrawId: number,
  decision: 'paid' | 'rejected',
  adminNote?: string
): AppWithdrawRow {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const w = db
      .prepare('SELECT * FROM app_withdrawals WHERE id = ?')
      .get(withdrawId) as unknown as AppWithdrawRow | undefined;
    if (!w) throw new Error('Withdrawal request not found.');
    if (w.status !== 'pending') throw new Error(`Withdrawal already ${w.status}.`);

    db.prepare(
      'UPDATE app_withdrawals SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?'
    ).run(decision, adminNote ?? null, now, withdrawId);

    if (decision === 'rejected') {
      db.prepare(
        'UPDATE players SET bdt_balance = bdt_balance + ? WHERE id = ?'
      ).run(w.amount, w.player_id);
      db.prepare(
        "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
      ).run(
        w.player_id,
        `Withdraw Refunded · ${w.withdraw_code}`,
        `আপনার ${w.amount} ৳ উইথড্র রিকোয়েস্ট বাতিল হয়ে BDT ব্যালেন্সে ফেরত দেওয়া হয়েছে।${adminNote ? ` কারণ: ${adminNote}` : ''}`,
        now
      );
    } else {
      db.prepare(
        "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
      ).run(
        w.player_id,
        `Withdraw Paid · ${w.withdraw_code}`,
        `আপনার ${w.amount} ৳ (${w.method_name}: ${w.receiver_number}) সফলভাবে পাঠানো হয়েছে।`,
        now
      );
    }

    const updated = db
      .prepare('SELECT * FROM app_withdrawals WHERE id = ?')
      .get(withdrawId) as unknown as AppWithdrawRow;
    db.exec('COMMIT;');
    return updated;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function createAppTopupOrderAtomic(params: {
  playerId: number;
  packageId: number;
  playerUid: string;
}): AppTopupOrderRow {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const pkg = db
      .prepare('SELECT * FROM packages WHERE id = ? AND active = 1')
      .get(params.packageId) as unknown as PackageRow | undefined;
    if (!pkg) throw new Error('Selected package is unavailable.');

    const p = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(params.playerId) as unknown as PlayerRow | undefined;
    if (!p) throw new Error('Player account not found.');

    const totalAvail = p.topup_balance + p.bdt_balance;
    if (totalAvail < pkg.price) {
      throw new Error(
        `ব্যালেন্স অপর্যাপ্ত! প্যাকেজ মূল্য ${pkg.price} ৳, আপনার ব্যালেন্স ${totalAvail.toFixed(0)} ৳। আগে ডিপোজিট করুন।`
      );
    }

    const fromTopup = Math.min(p.topup_balance, pkg.price);
    const fromBdt = pkg.price - fromTopup;

    db.prepare(
      'UPDATE players SET topup_balance = topup_balance - ?, bdt_balance = bdt_balance - ?, last_active_at = ? WHERE id = ?'
    ).run(fromTopup, fromBdt, now, params.playerId);

    const code = `FF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const info = db
      .prepare(
        `INSERT INTO app_topup_orders (order_code, player_id, package_id, package_name, server_region, player_uid, amount, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
      .run(
        code,
        params.playerId,
        pkg.id,
        pkg.name,
        pkg.server_region,
        params.playerUid.trim(),
        pkg.price,
        now,
        now
      );

    const created = db
      .prepare('SELECT * FROM app_topup_orders WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as AppTopupOrderRow;
    db.exec('COMMIT;');
    return created;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function resolveAppTopupOrderAtomic(
  orderId: number,
  decision: 'completed' | 'refunded',
  adminNote?: string
): AppTopupOrderRow {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const order = db
      .prepare('SELECT * FROM app_topup_orders WHERE id = ?')
      .get(orderId) as unknown as AppTopupOrderRow | undefined;
    if (!order) throw new Error('Order not found.');
    if (order.status !== 'pending') throw new Error(`Order already ${order.status}.`);

    db.prepare(
      'UPDATE app_topup_orders SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?'
    ).run(decision, adminNote ?? null, now, orderId);

    if (decision === 'refunded') {
      db.prepare(
        'UPDATE players SET topup_balance = topup_balance + ? WHERE id = ?'
      ).run(order.amount, order.player_id);
      db.prepare(
        "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
      ).run(
        order.player_id,
        `Topup Refunded · ${order.order_code}`,
        `আপনার ${order.package_name} (UID: ${order.player_uid}) অর্ডারটি রিফান্ড করা হয়েছে ও ${order.amount} ৳ ওয়ালেটে ফেরত দেওয়া হয়েছে।`,
        now
      );
    } else {
      db.prepare(
        "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
      ).run(
        order.player_id,
        `Diamond Delivered · ${order.order_code}`,
        `অভিনন্দন! আপনার ${order.package_name} (UID: ${order.player_uid}) টপআপ সফলভাবে ডেলিভারি হয়েছে।`,
        now
      );
    }

    const updated = db
      .prepare('SELECT * FROM app_topup_orders WHERE id = ?')
      .get(orderId) as unknown as AppTopupOrderRow;
    db.exec('COMMIT;');
    return updated;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function adjustPlayerBalanceAtomic(params: {
  playerId: number;
  bucket: 'topup_balance' | 'bdt_balance';
  delta: number;
}): Omit<PlayerRow, 'password_hash'> {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const p = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(params.playerId) as unknown as PlayerRow | undefined;
    if (!p) throw new Error('Player not found.');

    const current = params.bucket === 'bdt_balance' ? p.bdt_balance : p.topup_balance;
    const nextVal = Math.max(0, current + params.delta);

    if (params.bucket === 'bdt_balance') {
      db.prepare(
        'UPDATE players SET bdt_balance = ?, last_active_at = ? WHERE id = ?'
      ).run(nextVal, now, params.playerId);
    } else {
      db.prepare(
        'UPDATE players SET topup_balance = ?, last_active_at = ? WHERE id = ?'
      ).run(nextVal, now, params.playerId);
    }

    const updated = db
      .prepare('SELECT * FROM players WHERE id = ?')
      .get(params.playerId) as unknown as PlayerRow;
    db.exec('COMMIT;');
    return sanitizePlayer(updated);
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function getPlayerWalletHistory(playerId: number) {
  const deposits = db
    .prepare(
      'SELECT * FROM app_deposits WHERE player_id = ? ORDER BY id DESC LIMIT 30'
    )
    .all(playerId) as unknown as AppDepositRow[];
  const withdrawals = db
    .prepare(
      'SELECT * FROM app_withdrawals WHERE player_id = ? ORDER BY id DESC LIMIT 30'
    )
    .all(playerId) as unknown as AppWithdrawRow[];
  const topupOrders = db
    .prepare(
      'SELECT * FROM app_topup_orders WHERE player_id = ? ORDER BY id DESC LIMIT 30'
    )
    .all(playerId) as unknown as AppTopupOrderRow[];
  return { deposits, withdrawals, topupOrders };
}

export function listNotificationsForPlayer(playerId?: number | null): NotificationRow[] {
  if (playerId) {
    return db
      .prepare(
        'SELECT * FROM notifications WHERE target_player_id IS NULL OR target_player_id = ? ORDER BY id DESC LIMIT 60'
      )
      .all(playerId) as unknown as NotificationRow[];
  }
  return db
    .prepare(
      'SELECT * FROM notifications WHERE target_player_id IS NULL ORDER BY id DESC LIMIT 60'
    )
    .all() as unknown as NotificationRow[];
}

export function getLeaderboardTopPlayers() {
  return db
    .prepare(
      `SELECT id, bfp_id, username, total_matches, total_won
       FROM players
       ORDER BY total_won DESC, total_matches DESC, id ASC
       LIMIT 25`
    )
    .all();
}

export function createNotificationEntry(params: {
  tabType: 'App' | 'Matches' | 'Yours';
  title: string;
  message: string;
  targetPlayerId?: number | null;
}): NotificationRow {
  const now = new Date().toISOString();
  const info = db
    .prepare(
      'INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(
      params.tabType,
      params.targetPlayerId ?? null,
      params.title.trim(),
      params.message.trim(),
      now
    );
  return db
    .prepare('SELECT * FROM notifications WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as unknown as NotificationRow;
}

export function createSupportTicket(params: {
  playerId?: number | null;
  senderName: string;
  contact: string;
  message: string;
}): SupportMessageRow {
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO support_messages (player_id, sender_name, contact, message, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'open', ?, ?)`
    )
    .run(
      params.playerId ?? null,
      params.senderName.trim().slice(0, 60),
      params.contact.trim().slice(0, 60),
      params.message.trim().slice(0, 1000),
      now,
      now
    );
  return db
    .prepare('SELECT * FROM support_messages WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as unknown as SupportMessageRow;
}

export function replySupportTicket(id: number, replyText: string): SupportMessageRow {
  const now = new Date().toISOString();
  const ticket = db
    .prepare('SELECT * FROM support_messages WHERE id = ?')
    .get(id) as unknown as SupportMessageRow | undefined;
  if (!ticket) throw new Error('Support message not found.');

  db.prepare(
    "UPDATE support_messages SET admin_reply = ?, status = 'replied', updated_at = ? WHERE id = ?"
  ).run(replyText.trim().slice(0, 1000), now, id);

  if (ticket.player_id) {
    db.prepare(
      "INSERT INTO notifications (tab_type, target_player_id, title, message, created_at) VALUES ('Yours', ?, ?, ?, ?)"
    ).run(
      ticket.player_id,
      'Customer Support Reply',
      replyText.trim().slice(0, 1000),
      now
    );
  }

  return db
    .prepare('SELECT * FROM support_messages WHERE id = ?')
    .get(id) as unknown as SupportMessageRow;
}

// ==========================================
// Legacy Telegram Bot Compatibility Helpers
// ==========================================
export function upsertTelegramUser(
  telegramId: number,
  firstName: string,
  username?: string
): UserRow {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (telegram_id, username, first_name, balance, total_deposited, total_spent, created_at, last_active_at)
     VALUES (?, ?, ?, 0, 0, 0, ?, ?)
     ON CONFLICT(telegram_id) DO UPDATE SET
       username = COALESCE(excluded.username, users.username),
       first_name = excluded.first_name,
       last_active_at = excluded.last_active_at`
  ).run(telegramId, username ?? null, firstName || 'User', now, now);

  return db
    .prepare('SELECT * FROM users WHERE telegram_id = ?')
    .get(telegramId) as unknown as UserRow;
}

export function getUserById(telegramId: number): UserRow | null {
  const row = db
    .prepare('SELECT * FROM users WHERE telegram_id = ?')
    .get(telegramId) as unknown as UserRow | undefined;
  return row ?? null;
}

export function listActivePackages(): PackageRow[] {
  return db
    .prepare(
      'SELECT * FROM packages WHERE active = 1 ORDER BY sort_order ASC, id ASC'
    )
    .all() as unknown as PackageRow[];
}

export function listAllPackages(): PackageRow[] {
  return db
    .prepare('SELECT * FROM packages ORDER BY sort_order ASC, id ASC')
    .all() as unknown as PackageRow[];
}

export function getPackageById(id: number): PackageRow | null {
  const row = db
    .prepare('SELECT * FROM packages WHERE id = ?')
    .get(id) as unknown as PackageRow | undefined;
  return row ?? null;
}

export function listActivePaymentMethods(): PaymentMethodRow[] {
  return db
    .prepare('SELECT * FROM payment_methods WHERE active = 1 ORDER BY id ASC')
    .all() as unknown as PaymentMethodRow[];
}

export function listAllPaymentMethods(): PaymentMethodRow[] {
  return db
    .prepare('SELECT * FROM payment_methods ORDER BY id ASC')
    .all() as unknown as PaymentMethodRow[];
}

export function getPaymentMethodById(id: number): PaymentMethodRow | null {
  const row = db
    .prepare('SELECT * FROM payment_methods WHERE id = ?')
    .get(id) as unknown as PaymentMethodRow | undefined;
  return row ?? null;
}

export function createDepositRequest(params: {
  telegramId: number;
  methodName: string;
  senderNumber: string;
  trxId: string;
  amount: number;
}): DepositRow {
  const now = new Date().toISOString();
  const code = `DEP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const info = db
    .prepare(
      `INSERT INTO deposits (deposit_code, telegram_id, method_name, sender_number, trx_id, amount, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    )
    .run(
      code,
      params.telegramId,
      params.methodName,
      params.senderNumber,
      params.trxId,
      params.amount,
      now,
      now
    );

  return db
    .prepare('SELECT * FROM deposits WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as unknown as DepositRow;
}

export function createTopupOrderAtomic(params: {
  telegramId: number;
  packageId: number;
  playerUid: string;
}): { order: OrderRow; newBalance: number } {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const pkg = db
      .prepare('SELECT * FROM packages WHERE id = ? AND active = 1')
      .get(params.packageId) as unknown as PackageRow | undefined;
    if (!pkg) throw new Error('Selected package is unavailable.');

    const user = db
      .prepare('SELECT * FROM users WHERE telegram_id = ?')
      .get(params.telegramId) as unknown as UserRow | undefined;
    if (!user) throw new Error('User account not found.');
    if (user.balance < pkg.price) throw new Error('Insufficient balance.');

    const updated = db
      .prepare(
        'UPDATE users SET balance = balance - ?, total_spent = total_spent + ?, last_active_at = ? WHERE telegram_id = ? AND balance >= ?'
      )
      .run(pkg.price, pkg.price, now, params.telegramId, pkg.price);
    if (updated.changes === 0) throw new Error('Insufficient balance.');

    const code = `FF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const info = db
      .prepare(
        `INSERT INTO orders (order_code, telegram_id, package_id, package_name, player_uid, amount, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
      .run(
        code,
        params.telegramId,
        pkg.id,
        pkg.name,
        params.playerUid,
        pkg.price,
        now,
        now
      );

    const order = db
      .prepare('SELECT * FROM orders WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as OrderRow;
    const afterUser = db
      .prepare('SELECT balance FROM users WHERE telegram_id = ?')
      .get(params.telegramId) as { balance: number };

    db.exec('COMMIT;');
    return { order, newBalance: afterUser.balance };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function resolveDepositAtomic(
  depositId: number,
  decision: 'approved' | 'rejected',
  adminNote?: string
): { deposit: DepositRow; newBalance: number } {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const dep = db
      .prepare('SELECT * FROM deposits WHERE id = ?')
      .get(depositId) as unknown as DepositRow | undefined;
    if (!dep) throw new Error('Deposit request not found.');
    if (dep.status !== 'pending') throw new Error(`Deposit already ${dep.status}.`);

    db.prepare(
      'UPDATE deposits SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?'
    ).run(decision, adminNote ?? null, now, depositId);

    if (decision === 'approved') {
      db.prepare(
        'UPDATE users SET balance = balance + ?, total_deposited = total_deposited + ? WHERE telegram_id = ?'
      ).run(dep.amount, dep.amount, dep.telegram_id);
    }

    const updatedDep = db
      .prepare('SELECT * FROM deposits WHERE id = ?')
      .get(depositId) as unknown as DepositRow;
    const user = db
      .prepare('SELECT balance FROM users WHERE telegram_id = ?')
      .get(dep.telegram_id) as { balance: number };

    db.exec('COMMIT;');
    return { deposit: updatedDep, newBalance: user.balance };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function resolveOrderAtomic(
  orderId: number,
  decision: 'completed' | 'refunded',
  adminNote?: string
): { order: OrderRow; newBalance: number } {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const order = db
      .prepare('SELECT * FROM orders WHERE id = ?')
      .get(orderId) as unknown as OrderRow | undefined;
    if (!order) throw new Error('Order not found.');
    if (order.status !== 'pending') throw new Error(`Order already ${order.status}.`);

    db.prepare(
      'UPDATE orders SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?'
    ).run(decision, adminNote ?? null, now, orderId);

    if (decision === 'refunded') {
      db.prepare(
        'UPDATE users SET balance = balance + ?, total_spent = MAX(0, total_spent - ?) WHERE telegram_id = ?'
      ).run(order.amount, order.amount, order.telegram_id);
    }

    const updatedOrder = db
      .prepare('SELECT * FROM orders WHERE id = ?')
      .get(orderId) as unknown as OrderRow;
    const user = db
      .prepare('SELECT balance FROM users WHERE telegram_id = ?')
      .get(order.telegram_id) as { balance: number };

    db.exec('COMMIT;');
    return { order: updatedOrder, newBalance: user.balance };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function adjustUserBalanceAtomic(
  telegramId: number,
  delta: number
): UserRow {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const user = db
      .prepare('SELECT * FROM users WHERE telegram_id = ?')
      .get(telegramId) as unknown as UserRow | undefined;
    if (!user) throw new Error('User not found.');
    const nextBalance = Math.max(0, user.balance + delta);
    db.prepare(
      'UPDATE users SET balance = ?, last_active_at = ? WHERE telegram_id = ?'
    ).run(nextBalance, now, telegramId);
    const updated = db
      .prepare('SELECT * FROM users WHERE telegram_id = ?')
      .get(telegramId) as unknown as UserRow;
    db.exec('COMMIT;');
    return updated;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function listUserOrders(telegramId: number, limit = 8): OrderRow[] {
  return db
    .prepare(
      'SELECT * FROM orders WHERE telegram_id = ? ORDER BY id DESC LIMIT ?'
    )
    .all(telegramId, limit) as unknown as OrderRow[];
}

export function getAdminDashboardData() {
  const stats = {
    totalPlayers: (
      db.prepare('SELECT COUNT(*) as c FROM players').get() as { c: number }
    ).c,
    liveTournaments: (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM tournaments WHERE status IN ('upcoming', 'live')"
        )
        .get() as { c: number }
    ).c,
    pendingDepositsCount: (
      db
        .prepare("SELECT COUNT(*) as c FROM app_deposits WHERE status = 'pending'")
        .get() as { c: number }
    ).c,
    pendingDepositsAmount: (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as s FROM app_deposits WHERE status = 'pending'"
        )
        .get() as { s: number }
    ).s,
    pendingWithdrawalsCount: (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM app_withdrawals WHERE status = 'pending'"
        )
        .get() as { c: number }
    ).c,
    pendingWithdrawalsAmount: (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as s FROM app_withdrawals WHERE status = 'pending'"
        )
        .get() as { s: number }
    ).s,
    pendingTopupOrdersCount: (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM app_topup_orders WHERE status = 'pending'"
        )
        .get() as { c: number }
    ).c,
    openSupportCount: (
      db
        .prepare("SELECT COUNT(*) as c FROM support_messages WHERE status = 'open'")
        .get() as { c: number }
    ).c,
    // Keep Telegram summary counts too
    totalUsers: (
      db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }
    ).c,
    pendingOrdersCount: (
      db
        .prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'pending'")
        .get() as { c: number }
    ).c,
    pendingOrdersAmount: (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as s FROM orders WHERE status = 'pending'"
        )
        .get() as { s: number }
    ).s,
    completedSalesAmount: (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as s FROM app_topup_orders WHERE status = 'completed'"
        )
        .get() as { s: number }
    ).s,
    completedOrdersCount: (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM app_topup_orders WHERE status = 'completed'"
        )
        .get() as { c: number }
    ).c,
  };

  const tournaments = db
    .prepare(
      `SELECT t.*,
              (SELECT COUNT(*) FROM match_entries me WHERE me.tournament_id = t.id) as joined_count
       FROM tournaments t
       ORDER BY CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END, t.id DESC
       LIMIT 150`
    )
    .all() as unknown as TournamentRow[];

  const appDeposits = db
    .prepare(
      `SELECT d.*, p.username, p.bfp_id
       FROM app_deposits d
       JOIN players p ON p.id = d.player_id
       ORDER BY CASE WHEN d.status = 'pending' THEN 0 ELSE 1 END, d.id DESC
       LIMIT 150`
    )
    .all() as unknown as AppDepositRow[];

  const appWithdrawals = db
    .prepare(
      `SELECT w.*, p.username, p.bfp_id
       FROM app_withdrawals w
       JOIN players p ON p.id = w.player_id
       ORDER BY CASE WHEN w.status = 'pending' THEN 0 ELSE 1 END, w.id DESC
       LIMIT 150`
    )
    .all() as unknown as AppWithdrawRow[];

  const appTopupOrders = db
    .prepare(
      `SELECT o.*, p.username, p.bfp_id
       FROM app_topup_orders o
       JOIN players p ON p.id = o.player_id
       ORDER BY CASE WHEN o.status = 'pending' THEN 0 ELSE 1 END, o.id DESC
       LIMIT 150`
    )
    .all() as unknown as AppTopupOrderRow[];

  const players = (
    db
      .prepare('SELECT * FROM players ORDER BY id DESC LIMIT 200')
      .all() as unknown as PlayerRow[]
  ).map(sanitizePlayer);

  const notifications = db
    .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 80')
    .all() as unknown as NotificationRow[];

  const supportMessages = db
    .prepare(
      `SELECT * FROM support_messages ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, id DESC LIMIT 80`
    )
    .all() as unknown as SupportMessageRow[];

  // Legacy bot rows
  const orders = db
    .prepare(
      `SELECT o.*, u.username, u.first_name
       FROM orders o
       LEFT JOIN users u ON u.telegram_id = o.telegram_id
       ORDER BY CASE WHEN o.status = 'pending' THEN 0 ELSE 1 END, o.id DESC
       LIMIT 100`
    )
    .all() as unknown as OrderRow[];

  const deposits = db
    .prepare(
      `SELECT d.*, u.username, u.first_name
       FROM deposits d
       LEFT JOIN users u ON u.telegram_id = d.telegram_id
       ORDER BY CASE WHEN d.status = 'pending' THEN 0 ELSE 1 END, d.id DESC
       LIMIT 100`
    )
    .all() as unknown as DepositRow[];

  const users = db
    .prepare('SELECT * FROM users ORDER BY last_active_at DESC LIMIT 150')
    .all() as unknown as UserRow[];

  const packages = listAllPackages();
  const paymentMethods = listAllPaymentMethods();
  const adminNotify = getAdminNotificationConfig();
  const supportChannelUrl = getSupportChannelUrl();

  return {
    stats,
    tournaments,
    appDeposits,
    appWithdrawals,
    appTopupOrders,
    players,
    notifications,
    supportMessages,
    orders,
    deposits,
    users,
    packages,
    paymentMethods,
    adminNotify,
    supportChannelUrl,
  };
}
