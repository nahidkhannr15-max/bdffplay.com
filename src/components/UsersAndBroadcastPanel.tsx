import React, { useMemo, useState } from 'react';
import { Megaphone, Search, Users } from 'lucide-react';
import type { Language, UserRow } from '../types';
import { translations } from '../i18n/translations';

interface UsersAndBroadcastPanelProps {
  users: UserRow[];
  lang: Language;
  onAdjustBalance: (
    telegramId: number,
    delta: number,
    reason?: string
  ) => Promise<void>;
  onBroadcast: (message: string) => Promise<{ sent: number; failed: number }>;
}

export const UsersAndBroadcastPanel: React.FC<UsersAndBroadcastPanelProps> = ({
  users,
  lang,
  onAdjustBalance,
  onBroadcast,
}) => {
  const t = translations[lang];
  const [query, setQuery] = useState('');
  const [amountMap, setAmountMap] = useState<Record<number, string>>({});
  const [reasonMap, setReasonMap] = useState<Record<number, string>>({});
  const [busyUser, setBusyUser] = useState<number | null>(null);

  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<string | null>(null);
  const [broadcastError, setBroadcastError] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.first_name.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        String(u.telegram_id).includes(q)
    );
  }, [users, query]);

  const handleAdjust = async (telegramId: number, sign: 1 | -1) => {
    const rawAmt = Number(amountMap[telegramId]);
    if (!Number.isFinite(rawAmt) || rawAmt <= 0) return;
    setBusyUser(telegramId);
    try {
      await onAdjustBalance(
        telegramId,
        sign * rawAmt,
        reasonMap[telegramId]?.trim() || undefined
      );
      setAmountMap((prev) => ({ ...prev, [telegramId]: '' }));
      setReasonMap((prev) => ({ ...prev, [telegramId]: '' }));
    } finally {
      setBusyUser(null);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMsg.trim()) return;
    setSendingBroadcast(true);
    setBroadcastResult(null);
    setBroadcastError(null);
    try {
      const res = await onBroadcast(broadcastMsg.trim());
      setBroadcastResult(
        `${t.users.broadcastSent}: ${res.sent} (${res.failed} failed)`
      );
      setBroadcastMsg('');
    } catch (err) {
      setBroadcastError(
        err instanceof Error ? err.message : 'Broadcast failed.'
      );
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Users & Manual Balance Table */}
      <section className="xl:col-span-8 bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232a38] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-orange-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                {t.users.usersTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.users.usersSubtitle}
            </p>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.users.searchUsers}
              className="bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none w-56 sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#232a38] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-4 font-medium">User</th>
                <th className="py-2.5 px-4 font-medium">{t.users.balanceCol}</th>
                <th className="py-2.5 px-4 font-medium">
                  {t.users.depositedCol}
                </th>
                <th className="py-2.5 px-4 font-medium">{t.users.spentCol}</th>
                <th className="py-2.5 px-4 font-medium">{t.users.adjustCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232a38]/70 text-xs">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 px-4 text-center text-slate-500"
                  >
                    {t.users.noUsers}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isBusy = busyUser === u.telegram_id;
                  return (
                    <tr
                      key={u.telegram_id}
                      className="hover:bg-[#191f2c]/40 transition-colors"
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="font-medium text-slate-100">
                          {u.first_name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {u.username ? `@${u.username} · ` : ''}
                          {u.telegram_id}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top font-semibold text-emerald-400 tabular-nums">
                        {u.balance.toFixed(2)} ৳
                      </td>
                      <td className="py-3 px-4 align-top text-slate-300 tabular-nums">
                        {u.total_deposited.toFixed(2)} ৳
                      </td>
                      <td className="py-3 px-4 align-top text-slate-300 tabular-nums">
                        {u.total_spent.toFixed(2)} ৳
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={amountMap[u.telegram_id] || ''}
                            onChange={(e) =>
                              setAmountMap((prev) => ({
                                ...prev,
                                [u.telegram_id]: e.target.value,
                              }))
                            }
                            placeholder={t.users.amountPlaceholder}
                            className="w-20 bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-xs text-slate-100 tabular-nums outline-none"
                          />
                          <input
                            type="text"
                            value={reasonMap[u.telegram_id] || ''}
                            onChange={(e) =>
                              setReasonMap((prev) => ({
                                ...prev,
                                [u.telegram_id]: e.target.value,
                              }))
                            }
                            placeholder={t.users.reasonPlaceholder}
                            className="w-24 bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-xs text-slate-100 outline-none"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdjust(u.telegram_id, 1)}
                            className="px-2 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-300 font-medium whitespace-nowrap"
                          >
                            {t.users.addBalBtn}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdjust(u.telegram_id, -1)}
                            className="px-2 py-1 rounded bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 font-medium whitespace-nowrap"
                          >
                            {t.users.deductBalBtn}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Broadcast Composer */}
      <section className="xl:col-span-4">
        <form
          onSubmit={handleSendBroadcast}
          className="bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-4"
        >
          <div>
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-orange-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                {t.users.broadcastTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {t.users.broadcastSubtitle}
            </p>
          </div>

          <textarea
            rows={5}
            value={broadcastMsg}
            onChange={(e) => setBroadcastMsg(e.target.value)}
            placeholder={t.users.broadcastPlaceholder}
            className="w-full bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg p-3 text-xs text-slate-100 placeholder-slate-500 outline-none resize-none"
          />

          {broadcastResult && (
            <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2 tabular-nums">
              {broadcastResult}
            </p>
          )}
          {broadcastError && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {broadcastError}
            </p>
          )}

          <button
            type="submit"
            disabled={sendingBroadcast || !broadcastMsg.trim()}
            className="w-full bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs font-medium py-2.5 rounded-lg transition-colors"
          >
            {sendingBroadcast ? t.common.loading : t.users.sendBroadcast}
          </button>
        </form>
      </section>
    </div>
  );
};
