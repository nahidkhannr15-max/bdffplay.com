import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  type AuthedPlayerRequest,
  ensureDefaultAdminCredentials,
  extractBearerToken,
  getAdminAuthState,
  hashPassword,
  isReservedAdminUsername,
  issueAdminToken,
  issuePlayerToken,
  requireAdmin,
  requirePlayer,
  setupInitialAdminPasscode,
  updateAdminCredentials,
  verifyAdminLogin,
  verifyAdminToken,
  verifyPasswordHash,
  verifyPlayerToken,
} from './server/auth.ts';
import {
  adjustPlayerBalanceAtomic,
  adjustUserBalanceAtomic,
  cancelTournamentAndRefundAtomic,
  createAppDeposit,
  createAppTopupOrderAtomic,
  createAppWithdrawalAtomic,
  createNotificationEntry,
  createSupportTicket,
  createTournament,
  db,
  findPlayerByUsernameOrPhone,
  getAdminDashboardData,
  getLeaderboardTopPlayers,
  getPaymentMethodById,
  getPlayerById,
  getPlayerWalletHistory,
  getSupportChannelUrl,
  getTournamentSlotsAndResults,
  joinTournamentAtomic,
  listActivePackages,
  listActivePaymentMethods,
  listNotificationsForPlayer,
  listPlayerJoinedMatches,
  listTournamentsForClient,
  publishMatchRewardsAtomic,
  registerPlayer,
  replySupportTicket,
  resolveAppDepositAtomic,
  resolveAppTopupOrderAtomic,
  resolveAppWithdrawalAtomic,
  resolveDepositAtomic,
  resolveOrderAtomic,
  sanitizePlayer,
  setAdminNotificationConfig,
  setSupportChannelUrl,
  spinDailyWheelAtomic,
  updatePlayerProfile,
  updateTournamentAdmin,
} from './server/db.ts';
import { topupBot } from './server/topupBot.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  ensureDefaultAdminCredentials();
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ==========================================================
  // BD FF PLAY Public / Player App Routes
  // ==========================================================
  app.get('/api/app/bootstrap', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req);
    const playerId = token ? verifyPlayerToken(token) : null;
    const player = playerId ? getPlayerById(playerId) : null;

    res.json({
      player,
      tournaments: listTournamentsForClient(player?.id ?? null),
      packages: listActivePackages(),
      paymentMethods: listActivePaymentMethods(),
      notifications: listNotificationsForPlayer(player?.id ?? null),
      leaderboard: getLeaderboardTopPlayers(),
      supportChannelUrl: getSupportChannelUrl(),
    });
  });

  app.post('/api/player/register', (req, res) => {
    try {
      const { username, phone, password, ffUid, ffIgn } = req.body ?? {};
      if (
        typeof username !== 'string' ||
        username.trim().length < 3 ||
        username.trim().length > 24
      ) {
        res
          .status(400)
          .json({ error: 'ইউজারনেম কমপক্ষে ৩ থেকে ২৪ অক্ষরের হতে হবে।' });
        return;
      }
      if (typeof phone !== 'string' || phone.trim().length < 8) {
        res.status(400).json({ error: 'সঠিক মোবাইল নাম্বার দিন।' });
        return;
      }
      if (typeof password !== 'string' || password.trim().length < 4) {
        res
          .status(400)
          .json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' });
        return;
      }
      if (isReservedAdminUsername(username)) {
        res
          .status(400)
          .json({ error: 'এই ইউজারনেমটি আগেই নেওয়া হয়েছে। অন্য একটি দিন।' });
        return;
      }
      const player = registerPlayer({
        username,
        phone,
        passwordHash: hashPassword(password.trim()),
        ffUid: typeof ffUid === 'string' ? ffUid : undefined,
        ffIgn: typeof ffIgn === 'string' ? ffIgn : undefined,
      });
      const token = issuePlayerToken(player.id);
      res.json({ ok: true, role: 'player', token, player });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/player/login', (req, res) => {
    const { identifier, password } = req.body ?? {};
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'ইউজারনেম/নাম্বার এবং পাসওয়ার্ড দিন।' });
      return;
    }

    if (verifyAdminLogin(identifier, password)) {
      const token = issueAdminToken();
      res.json({ ok: true, role: 'admin', token });
      return;
    }

    const row = findPlayerByUsernameOrPhone(identifier);
    if (!row || !row.password_hash || !verifyPasswordHash(password.trim(), row.password_hash)) {
      res.status(401).json({ error: 'ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়।' });
      return;
    }
    const player = sanitizePlayer(row);
    const token = issuePlayerToken(player.id);
    res.json({ ok: true, role: 'player', token, player });
  });

  app.get('/api/player/me', requirePlayer, (req: AuthedPlayerRequest, res) => {
    const player = getPlayerById(req.playerId!);
    if (!player) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }
    res.json({ player });
  });

  app.patch(
    '/api/player/profile',
    requirePlayer,
    (req: AuthedPlayerRequest, res) => {
      try {
        const { ffUid, ffIgn, phone } = req.body ?? {};
        const player = updatePlayerProfile(req.playerId!, {
          ffUid: typeof ffUid === 'string' ? ffUid : undefined,
          ffIgn: typeof ffIgn === 'string' ? ffIgn : undefined,
          phone: typeof phone === 'string' ? phone : undefined,
        });
        res.json({ ok: true, player });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Update failed.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.post(
    '/api/player/spin',
    requirePlayer,
    (req: AuthedPlayerRequest, res) => {
      try {
        const result = spinDailyWheelAtomic(req.playerId!);
        res.json({ ok: true, ...result });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Spin failed.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.get('/api/tournaments/:id/slots', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid match ID.' });
      return;
    }
    const data = getTournamentSlotsAndResults(id);
    if (!data.tournament) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    res.json(data);
  });

  app.post(
    '/api/tournaments/:id/join',
    requirePlayer,
    (req: AuthedPlayerRequest, res) => {
      try {
        const tournamentId = Number(req.params.id);
        const { inGameName, playerUid } = req.body ?? {};
        if (!Number.isFinite(tournamentId)) {
          res.status(400).json({ error: 'Invalid match ID.' });
          return;
        }
        if (typeof inGameName !== 'string' || inGameName.trim().length < 2) {
          res.status(400).json({ error: 'আপনার Free Fire ইন-গেম নাম (IGN) লিখুন।' });
          return;
        }
        const cleanUid =
          typeof playerUid === 'string' ? playerUid.replace(/\s+/g, '') : '';
        if (!/^\d{6,15}$/.test(cleanUid)) {
          res
            .status(400)
            .json({ error: 'সঠিক Free Fire Player UID দিন (৬-১৫ ডিজিট)।' });
          return;
        }

        const result = joinTournamentAtomic({
          playerId: req.playerId!,
          tournamentId,
          inGameName: inGameName.trim(),
          playerUid: cleanUid,
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to join match.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.get(
    '/api/player/my-matches',
    requirePlayer,
    (req: AuthedPlayerRequest, res) => {
      res.json({ matches: listPlayerJoinedMatches(req.playerId!) });
    }
  );

  app.get(
    '/api/player/wallet',
    requirePlayer,
    (req: AuthedPlayerRequest, res) => {
      const player = getPlayerById(req.playerId!);
      const history = getPlayerWalletHistory(req.playerId!);
      res.json({ player, ...history });
    }
  );

  app.post(
    '/api/player/deposit',
    requirePlayer,
    async (req: AuthedPlayerRequest, res) => {
      try {
        const { methodId, senderNumber, trxId, amount } = req.body ?? {};
        const pm = getPaymentMethodById(Number(methodId));
        if (!pm || !pm.active) {
          res.status(400).json({ error: 'নির্বাচিত পেমেন্ট মাধ্যম চালু নেই।' });
          return;
        }
        const numAmount = Number(amount);
        if (
          !Number.isFinite(numAmount) ||
          numAmount < pm.min_amount ||
          numAmount > 100000
        ) {
          res.status(400).json({
            error: `সর্বনিম্ন ডিপোজিট ${pm.min_amount} ৳ থেকে ১০০০০০ ৳।`,
          });
          return;
        }
        if (typeof senderNumber !== 'string' || senderNumber.trim().length < 6) {
          res.status(400).json({ error: 'সঠিক সেন্ডার নাম্বার দিন।' });
          return;
        }
        if (typeof trxId !== 'string' || trxId.trim().length < 4) {
          res.status(400).json({ error: 'সঠিক Transaction ID (TrxID) দিন।' });
          return;
        }

        const deposit = createAppDeposit({
          playerId: req.playerId!,
          methodName: pm.name,
          senderNumber,
          trxId,
          amount: numAmount,
        });

        const player = getPlayerById(req.playerId!);
        await topupBot.notifyAdmin(
          [
            '💰 *BD FF PLAY — নতুন অ্যাপ ডিপোজিট!*',
            `• কোড: \`${deposit.deposit_code}\``,
            `• প্লেয়ার: *${player?.username || 'Player'}* (${player?.bfp_id || ''})`,
            `• মাধ্যম: *${deposit.method_name}* (${deposit.amount} ৳)`,
            `• সেন্ডার: \`${deposit.sender_number}\``,
            `• TrxID: \`${deposit.trx_id}\``,
          ].join('\n')
        );

        res.json({ ok: true, deposit });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Deposit failed.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.post(
    '/api/player/withdraw',
    requirePlayer,
    async (req: AuthedPlayerRequest, res) => {
      try {
        const { methodName, receiverNumber, amount } = req.body ?? {};
        const numAmount = Number(amount);
        if (
          typeof methodName !== 'string' ||
          !methodName.trim() ||
          typeof receiverNumber !== 'string' ||
          receiverNumber.trim().length < 8 ||
          !Number.isFinite(numAmount)
        ) {
          res
            .status(400)
            .json({ error: 'সঠিক পেমেন্ট মাধ্যম, নাম্বার ও টাকার পরিমাণ দিন।' });
          return;
        }
        const cleanMethod = methodName.trim();
        if (
          cleanMethod.toLowerCase() !== 'bkash' &&
          cleanMethod.toLowerCase() !== 'nagad'
        ) {
          res.status(400).json({
            error: 'রকেট বন্ধ করা হয়েছে। শুধুমাত্র bKash বা Nagad দিয়ে উত্তোলন করুন।',
          });
          return;
        }
        const withdrawal = createAppWithdrawalAtomic({
          playerId: req.playerId!,
          methodName:
            cleanMethod.toLowerCase() === 'bkash' ? 'bKash' : 'Nagad',
          receiverNumber: receiverNumber.trim().slice(0, 30),
          amount: numAmount,
        });
        const player = getPlayerById(req.playerId!);
        await topupBot.notifyAdmin(
          [
            '💸 *BD FF PLAY — নতুন উইথড্র রিকোয়েস্ট!*',
            `• কোড: \`${withdrawal.withdraw_code}\``,
            `• প্লেয়ার: *${player?.username || 'Player'}* (${player?.bfp_id || ''})`,
            `• মাধ্যম: *${withdrawal.method_name}* (${withdrawal.amount} ৳)`,
            `• নাম্বার: \`${withdrawal.receiver_number}\``,
          ].join('\n')
        );
        res.json({ ok: true, withdrawal, player });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Withdrawal failed.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.post(
    '/api/player/topup',
    requirePlayer,
    async (req: AuthedPlayerRequest, res) => {
      try {
        const { packageId, playerUid } = req.body ?? {};
        const cleanUid =
          typeof playerUid === 'string' ? playerUid.replace(/\s+/g, '') : '';
        if (!/^\d{6,15}$/.test(cleanUid)) {
          res
            .status(400)
            .json({ error: 'সঠিক Free Fire Player UID দিন (৬-১৫ ডিজিট)।' });
          return;
        }
        const order = createAppTopupOrderAtomic({
          playerId: req.playerId!,
          packageId: Number(packageId),
          playerUid: cleanUid,
        });
        const player = getPlayerById(req.playerId!);
        await topupBot.notifyAdmin(
          [
            '💎 *BD FF PLAY — নতুন ডায়মন্ড টপআপ অর্ডার!*',
            `• অর্ডার: \`${order.order_code}\``,
            `• প্লেয়ার: *${player?.username || 'Player'}* (${player?.bfp_id || ''})`,
            `• প্যাকেজ: *${order.package_name}* (${order.amount} ৳)`,
            `• Player UID: \`${order.player_uid}\``,
          ].join('\n')
        );
        res.json({ ok: true, order, player });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Topup failed.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.post('/api/support', (req, res) => {
    try {
      const token = extractBearerToken(req);
      const playerId = token ? verifyPlayerToken(token) : null;
      const { senderName, contact, message } = req.body ?? {};
      if (typeof message !== 'string' || message.trim().length < 3) {
        res.status(400).json({ error: 'অনুগ্রহ করে আপনার বার্তা লিখুন।' });
        return;
      }
      const ticket = createSupportTicket({
        playerId,
        senderName:
          typeof senderName === 'string' && senderName.trim()
            ? senderName
            : 'Player',
        contact: typeof contact === 'string' ? contact : '-',
        message,
      });
      res.json({ ok: true, ticket });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send message.';
      res.status(400).json({ error: msg });
    }
  });

  // ==========================================================
  // Admin Auth Routes
  // ==========================================================
  app.get('/api/auth/status', (req, res) => {
    const state = getAdminAuthState();
    const token = extractBearerToken(req);
    const authenticated = Boolean(token && verifyAdminToken(token));
    res.json({ ...state, authenticated });
  });

  app.post('/api/auth/setup', (req, res) => {
    try {
      const { passcode } = req.body ?? {};
      if (typeof passcode !== 'string') {
        res.status(400).json({ error: 'Passcode is required.' });
        return;
      }
      setupInitialAdminPasscode(passcode);
      const token = issueAdminToken();
      res.json({ ok: true, token });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Setup failed.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password, passcode } = req.body ?? {};
    const secret =
      typeof password === 'string'
        ? password
        : typeof passcode === 'string'
          ? passcode
          : '';
    if (
      typeof username !== 'string' ||
      !username.trim() ||
      !secret ||
      !verifyAdminLogin(username, secret)
    ) {
      res.status(401).json({
        error: 'এডমিন নাম অথবা পাসওয়ার্ড সঠিক নয়।',
      });
      return;
    }
    const token = issueAdminToken();
    res.json({ ok: true, token });
  });

  app.post('/api/admin/auth/credentials', requireAdmin, (req, res) => {
    try {
      const { username, password } = req.body ?? {};
      if (typeof username !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Username and password are required.' });
        return;
      }
      updateAdminCredentials(username, password);
      res.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Update failed.';
      res.status(400).json({ error: msg });
    }
  });

  // ==========================================================
  // Protected Admin Panel Routes
  // ==========================================================
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const data = getAdminDashboardData();
    res.json({ ...data, botStatus: topupBot.getStatus() });
  });

  // Tournament Admin CRUD + Room ID + Results
  app.post('/api/admin/tournaments', requireAdmin, (req, res) => {
    try {
      const {
        category,
        subcategory,
        title,
        rulesNote,
        prizePool,
        prizeBreakdown,
        entryFee,
        perKill,
        matchType,
        mapName,
        pov,
        maxSlots,
        startsAt,
      } = req.body ?? {};
      if (
        (category !== 'BR' && category !== 'CS' && category !== 'LW') ||
        typeof subcategory !== 'string' ||
        !subcategory.trim() ||
        typeof title !== 'string' ||
        !title.trim()
      ) {
        res
          .status(400)
          .json({ error: 'Category, subcategory, and match title are required.' });
        return;
      }
      const created = createTournament({
        category,
        subcategory,
        title,
        rulesNote:
          typeof rulesNote === 'string' && rulesNote.trim()
            ? rulesNote
            : 'জয়েন করার আগে রুলস পরে নেন। রুলস ফলো না করলে রিওয়ার্ড দেয়া হবে না।',
        prizePool: Number(prizePool) || 0,
        prizeBreakdown:
          typeof prizeBreakdown === 'string' && prizeBreakdown.trim()
            ? prizeBreakdown
            : `Winner Prize: ${Number(prizePool) || 0} TK`,
        entryFee: Number(entryFee) || 0,
        perKill: Number(perKill) || 0,
        matchType: typeof matchType === 'string' ? matchType : 'Solo',
        mapName: typeof mapName === 'string' ? mapName : 'Bermuda',
        pov: typeof pov === 'string' ? pov : 'TPP',
        maxSlots: Math.max(2, Number(maxSlots) || 48),
        startsAt:
          typeof startsAt === 'string' && startsAt
            ? new Date(startsAt).toISOString()
            : new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
      });
      res.json({ ok: true, tournament: created });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create match.';
      res.status(400).json({ error: msg });
    }
  });

  app.patch('/api/admin/tournaments/:id', requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: 'Invalid match ID.' });
        return;
      }
      const updated = updateTournamentAdmin(id, req.body ?? {});
      res.json({ ok: true, tournament: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update match.';
      res.status(400).json({ error: msg });
    }
  });

  app.get('/api/admin/tournaments/:id/slots', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid match ID.' });
      return;
    }
    const row = db.prepare('SELECT * FROM tournaments WHERE id = ?').get(id);
    if (!row) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const { entries } = getTournamentSlotsAndResults(id);
    res.json({ tournament: row, entries });
  });

  app.post('/api/admin/tournaments/:id/results', requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { awards } = req.body ?? {};
      if (!Number.isFinite(id) || !Array.isArray(awards)) {
        res.status(400).json({ error: 'Valid tournament ID and awards required.' });
        return;
      }
      const updated = publishMatchRewardsAtomic({
        tournamentId: id,
        awards: awards.map((a) => ({
          entryId: Number(a.entryId),
          kills: Number(a.kills) || 0,
          rankPosition:
            a.rankPosition === null || a.rankPosition === ''
              ? null
              : Number(a.rankPosition),
          prizeWon: Number(a.prizeWon) || 0,
        })),
      });
      res.json({ ok: true, tournament: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to publish results.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/admin/tournaments/:id/cancel', requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      cancelTournamentAndRefundAtomic(id);
      res.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel match.';
      res.status(400).json({ error: msg });
    }
  });

  app.delete('/api/admin/tournaments/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid match ID.' });
      return;
    }
    db.prepare('DELETE FROM tournaments WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // App Deposits, Withdrawals, Topup Orders & Players
  app.post('/api/admin/app-deposits/:id/resolve', requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { decision, note } = req.body ?? {};
      if (
        !Number.isFinite(id) ||
        (decision !== 'approved' && decision !== 'rejected')
      ) {
        res.status(400).json({ error: 'Valid deposit ID and decision required.' });
        return;
      }
      const deposit = resolveAppDepositAtomic(
        id,
        decision,
        typeof note === 'string' ? note.slice(0, 200) : undefined
      );
      res.json({ ok: true, deposit });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to resolve deposit.';
      res.status(400).json({ error: msg });
    }
  });

  app.post(
    '/api/admin/app-withdrawals/:id/resolve',
    requireAdmin,
    (req, res) => {
      try {
        const id = Number(req.params.id);
        const { decision, note } = req.body ?? {};
        if (
          !Number.isFinite(id) ||
          (decision !== 'paid' && decision !== 'rejected')
        ) {
          res
            .status(400)
            .json({ error: 'Valid withdrawal ID and decision required.' });
          return;
        }
        const withdrawal = resolveAppWithdrawalAtomic(
          id,
          decision,
          typeof note === 'string' ? note.slice(0, 200) : undefined
        );
        res.json({ ok: true, withdrawal });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to resolve withdrawal.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.post(
    '/api/admin/app-topup-orders/:id/resolve',
    requireAdmin,
    (req, res) => {
      try {
        const id = Number(req.params.id);
        const { decision, note } = req.body ?? {};
        if (
          !Number.isFinite(id) ||
          (decision !== 'completed' && decision !== 'refunded')
        ) {
          res.status(400).json({ error: 'Valid order ID and decision required.' });
          return;
        }
        const order = resolveAppTopupOrderAtomic(
          id,
          decision,
          typeof note === 'string' ? note.slice(0, 200) : undefined
        );
        res.json({ ok: true, order });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to resolve order.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.post('/api/admin/players/:id/balance', requireAdmin, (req, res) => {
    try {
      const playerId = Number(req.params.id);
      const { bucket, delta } = req.body ?? {};
      const numericDelta = Number(delta);
      if (
        !Number.isFinite(playerId) ||
        (bucket !== 'topup_balance' && bucket !== 'bdt_balance') ||
        !Number.isFinite(numericDelta) ||
        numericDelta === 0 ||
        Math.abs(numericDelta) > 500000
      ) {
        res
          .status(400)
          .json({ error: 'Valid bucket and non-zero delta required.' });
        return;
      }
      const player = adjustPlayerBalanceAtomic({
        playerId,
        bucket,
        delta: numericDelta,
      });
      res.json({ ok: true, player });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Balance adjustment failed.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/admin/notifications', requireAdmin, (req, res) => {
    try {
      const { tabType, title, message, targetPlayerId } = req.body ?? {};
      if (
        (tabType !== 'App' && tabType !== 'Matches' && tabType !== 'Yours') ||
        typeof title !== 'string' ||
        !title.trim() ||
        typeof message !== 'string' ||
        !message.trim()
      ) {
        res.status(400).json({ error: 'Tab type, title, and message required.' });
        return;
      }
      const notification = createNotificationEntry({
        tabType,
        title,
        message,
        targetPlayerId: targetPlayerId ? Number(targetPlayerId) : null,
      });
      res.json({ ok: true, notification });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to send notification.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/admin/support/:id/reply', requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { reply } = req.body ?? {};
      if (!Number.isFinite(id) || typeof reply !== 'string' || !reply.trim()) {
        res.status(400).json({ error: 'Reply text is required.' });
        return;
      }
      const ticket = replySupportTicket(id, reply);
      res.json({ ok: true, ticket });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Reply failed.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/admin/settings/support-channel', requireAdmin, (req, res) => {
    try {
      const { url } = req.body ?? {};
      const saved = setSupportChannelUrl(typeof url === 'string' ? url : '');
      res.json({ ok: true, supportChannelUrl: saved });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid URL.';
      res.status(400).json({ error: msg });
    }
  });

  // Packages CRUD (supports BD/ID server regions + category tags)
  app.post('/api/admin/packages', requireAdmin, (req, res) => {
    const { name, price, serverRegion, categoryTag, sortOrder } = req.body ?? {};
    const numPrice = Number(price);
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      !Number.isFinite(numPrice) ||
      numPrice <= 0
    ) {
      res
        .status(400)
        .json({ error: 'Valid package name and positive price required.' });
      return;
    }
    const order = Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 99;
    const region = serverRegion === 'ID' ? 'ID' : 'BD';
    const tag =
      typeof categoryTag === 'string' && categoryTag.trim()
        ? categoryTag.trim().slice(0, 40)
        : 'UID TOPUP';
    const info = db
      .prepare(
        'INSERT INTO packages (name, price, server_region, category_tag, sort_order, active) VALUES (?, ?, ?, ?, ?, 1)'
      )
      .run(name.trim().slice(0, 80), numPrice, region, tag, order);
    const created = db
      .prepare('SELECT * FROM packages WHERE id = ?')
      .get(Number(info.lastInsertRowid));
    res.json({ ok: true, package: created });
  });

  app.patch('/api/admin/packages/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid package ID.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM packages WHERE id = ?').get(id) as
      | {
          id: number;
          name: string;
          price: number;
          server_region: string;
          category_tag: string;
          sort_order: number;
          active: number;
        }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Package not found.' });
      return;
    }
    const { name, price, server_region, category_tag, sort_order, active } =
      req.body ?? {};
    db.prepare(
      'UPDATE packages SET name = ?, price = ?, server_region = ?, category_tag = ?, sort_order = ?, active = ? WHERE id = ?'
    ).run(
      typeof name === 'string' && name.trim()
        ? name.trim().slice(0, 80)
        : existing.name,
      price !== undefined && Number.isFinite(Number(price)) && Number(price) > 0
        ? Number(price)
        : existing.price,
      server_region === 'ID' || server_region === 'BD'
        ? server_region
        : existing.server_region,
      typeof category_tag === 'string' && category_tag.trim()
        ? category_tag.trim().slice(0, 40)
        : existing.category_tag,
      sort_order !== undefined && Number.isFinite(Number(sort_order))
        ? Number(sort_order)
        : existing.sort_order,
      active !== undefined ? (active ? 1 : 0) : existing.active,
      id
    );
    const updated = db.prepare('SELECT * FROM packages WHERE id = ?').get(id);
    res.json({ ok: true, package: updated });
  });

  app.delete('/api/admin/packages/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid package ID.' });
      return;
    }
    db.prepare('DELETE FROM packages WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // Payment Methods CRUD
  app.post('/api/admin/payment-methods', requireAdmin, (req, res) => {
    const { name, account_number, account_type, instructions, min_amount } =
      req.body ?? {};
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof account_number !== 'string' ||
      !account_number.trim()
    ) {
      res
        .status(400)
        .json({ error: 'Method name and account number are required.' });
      return;
    }
    const minAmt =
      Number.isFinite(Number(min_amount)) && Number(min_amount) > 0
        ? Number(min_amount)
        : 20;
    const info = db
      .prepare(
        'INSERT INTO payment_methods (name, account_number, account_type, instructions, min_amount, active) VALUES (?, ?, ?, ?, ?, 1)'
      )
      .run(
        name.trim().slice(0, 40),
        account_number.trim().slice(0, 40),
        typeof account_type === 'string' && account_type.trim()
          ? account_type.trim().slice(0, 40)
          : 'Personal (Send Money)',
        typeof instructions === 'string' && instructions.trim()
          ? instructions.trim().slice(0, 240)
          : 'Send Money করে সঠিক TrxID দিন।',
        minAmt
      );
    const created = db
      .prepare('SELECT * FROM payment_methods WHERE id = ?')
      .get(Number(info.lastInsertRowid));
    res.json({ ok: true, paymentMethod: created });
  });

  app.patch('/api/admin/payment-methods/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid payment method ID.' });
      return;
    }
    const existing = db
      .prepare('SELECT * FROM payment_methods WHERE id = ?')
      .get(id) as
      | {
          id: number;
          name: string;
          account_number: string;
          account_type: string;
          instructions: string;
          min_amount: number;
          active: number;
        }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Payment method not found.' });
      return;
    }
    const { name, account_number, account_type, instructions, min_amount, active } =
      req.body ?? {};
    db.prepare(
      'UPDATE payment_methods SET name = ?, account_number = ?, account_type = ?, instructions = ?, min_amount = ?, active = ? WHERE id = ?'
    ).run(
      typeof name === 'string' && name.trim()
        ? name.trim().slice(0, 40)
        : existing.name,
      typeof account_number === 'string' && account_number.trim()
        ? account_number.trim().slice(0, 40)
        : existing.account_number,
      typeof account_type === 'string' && account_type.trim()
        ? account_type.trim().slice(0, 40)
        : existing.account_type,
      typeof instructions === 'string' && instructions.trim()
        ? instructions.trim().slice(0, 240)
        : existing.instructions,
      min_amount !== undefined &&
        Number.isFinite(Number(min_amount)) &&
        Number(min_amount) > 0
        ? Number(min_amount)
        : existing.min_amount,
      active !== undefined ? (active ? 1 : 0) : existing.active,
      id
    );
    const updated = db
      .prepare('SELECT * FROM payment_methods WHERE id = ?')
      .get(id);
    res.json({ ok: true, paymentMethod: updated });
  });

  app.delete('/api/admin/payment-methods/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid payment method ID.' });
      return;
    }
    db.prepare('DELETE FROM payment_methods WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // Telegram Bot Control + Legacy Telegram Order/Deposit Routes
  app.get('/api/bot/status', requireAdmin, (_req, res) => {
    res.json(topupBot.getStatus());
  });

  app.post('/api/bot/connect', requireAdmin, async (req, res) => {
    try {
      const { token } = req.body ?? {};
      if (typeof token !== 'string' || !token.trim()) {
        res.status(400).json({ error: 'Telegram Bot Token is required.' });
        return;
      }
      const info = await topupBot.connect(token);
      res.json({ ok: true, ...info, status: topupBot.getStatus() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect bot.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/bot/power', requireAdmin, async (req, res) => {
    try {
      const { enabled, token } = req.body ?? {};
      if (enabled) {
        if (typeof token === 'string' && token.trim()) {
          await topupBot.connect(token);
        } else {
          await topupBot.turnOn();
        }
      } else {
        await topupBot.turnOff();
      }
      res.json({ ok: true, status: topupBot.getStatus() });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to toggle bot power.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/bot/disconnect', requireAdmin, async (_req, res) => {
    await topupBot.disconnect();
    res.json({ ok: true, status: topupBot.getStatus() });
  });

  app.post('/api/admin/deposits/:id/resolve', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { decision, note } = req.body ?? {};
      if (
        !Number.isFinite(id) ||
        (decision !== 'approved' && decision !== 'rejected')
      ) {
        res.status(400).json({ error: 'Valid deposit ID and decision required.' });
        return;
      }
      const { deposit, newBalance } = resolveDepositAtomic(
        id,
        decision,
        typeof note === 'string' ? note.slice(0, 200) : undefined
      );
      if (decision === 'approved') {
        await topupBot.notifyUser(
          deposit.telegram_id,
          `✅ *ডিপোজিট অনুমোদিত হয়েছে!*\n• আইডি: \`${deposit.deposit_code}\`\n• যোগ হয়েছে: *${deposit.amount} ৳*\n• নতুন ব্যালেন্স: *${newBalance.toFixed(2)} ৳*`
        );
      } else {
        await topupBot.notifyUser(
          deposit.telegram_id,
          `❌ *ডিপোজিট বাতিল হয়েছে*\n• আইডি: \`${deposit.deposit_code}\``
        );
      }
      res.json({ ok: true, deposit, newBalance });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to resolve deposit.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/admin/orders/:id/resolve', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { decision, note } = req.body ?? {};
      if (
        !Number.isFinite(id) ||
        (decision !== 'completed' && decision !== 'refunded')
      ) {
        res.status(400).json({ error: 'Valid order ID and decision required.' });
        return;
      }
      const { order, newBalance } = resolveOrderAtomic(
        id,
        decision,
        typeof note === 'string' ? note.slice(0, 200) : undefined
      );
      if (decision === 'completed') {
        await topupBot.notifyUser(
          order.telegram_id,
          `🎉 *টপআপ সম্পন্ন!*\n• অর্ডার: \`${order.order_code}\`\n• প্যাকেজ: *${order.package_name}*\n• UID: \`${order.player_uid}\``
        );
      } else {
        await topupBot.notifyUser(
          order.telegram_id,
          `↩️ *অর্ডার রিফান্ড*\n• অর্ডার: \`${order.order_code}\`\n• ব্যালেন্স: *${newBalance.toFixed(2)} ৳*`
        );
      }
      res.json({ ok: true, order, newBalance });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to resolve order.';
      res.status(400).json({ error: msg });
    }
  });

  app.post(
    '/api/admin/users/:telegramId/balance',
    requireAdmin,
    async (req, res) => {
      try {
        const telegramId = Number(req.params.telegramId);
        const { delta } = req.body ?? {};
        const numericDelta = Number(delta);
        if (
          !Number.isFinite(telegramId) ||
          !Number.isFinite(numericDelta) ||
          numericDelta === 0
        ) {
          res.status(400).json({ error: 'Valid delta required.' });
          return;
        }
        const user = adjustUserBalanceAtomic(telegramId, numericDelta);
        res.json({ ok: true, user });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed.';
        res.status(400).json({ error: msg });
      }
    }
  );

  app.post('/api/admin/broadcast', requireAdmin, async (req, res) => {
    try {
      const { message } = req.body ?? {};
      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Broadcast message is required.' });
        return;
      }
      const result = await topupBot.broadcastToAllUsers(
        message.trim().slice(0, 2000)
      );
      res.json({ ok: true, ...result });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Broadcast failed.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/admin/settings/notify', requireAdmin, (req, res) => {
    try {
      const { chatId, enabled } = req.body ?? {};
      const config = setAdminNotificationConfig(
        typeof chatId === 'string' ? chatId : String(chatId ?? ''),
        Boolean(enabled)
      );
      res.json({ ok: true, adminNotify: config });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to update alert settings.';
      res.status(400).json({ error: msg });
    }
  });

  const envBotToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (envBotToken) {
    topupBot.connect(envBotToken).catch((err) => {
      console.error(
        'Telegram auto-connect error:',
        err instanceof Error ? err.message : err
      );
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('/{*splat}', (req, res) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/assets/') ||
        /\.[a-zA-Z0-9]{1,8}$/.test(req.path)
      ) {
        res.status(404).end();
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BD FF PLAY Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
