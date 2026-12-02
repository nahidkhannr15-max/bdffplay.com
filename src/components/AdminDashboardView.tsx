import React, { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bot,
  Check,
  Copy,
  Gem,
  Headphones,
  KeyRound,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AdminDashboardPayload,
  AdminSectionTab,
  Language,
  MatchEntry,
  Tournament,
} from '../types';
import { BotControlPanel } from './BotControlPanel';
import { PackagesAndPaymentsPanel } from './PackagesAndPaymentsPanel';

interface AdminDashboardViewProps {
  dashboard: AdminDashboardPayload;
  lang: Language;
  loading: boolean;
  onLangChange: (lang: Language) => void;
  onRefresh: () => void;
  onBackToApp: () => void;
  onSignOut: () => void;
  authedFetch: <T,>(url: string, init?: RequestInit) => Promise<T>;
}

const SUBCAT_OPTIONS: Record<'BR' | 'CS' | 'LW', string[]> = {
  BR: ['BR Solo', 'BR Duo', 'BR E-Sports PRO League'],
  CS: ['Clash Squad', 'CS 1v1', 'CS Headshot Only'],
  LW: ['Lone Wolf 1V1', 'Lone Wolf 2V2', 'Lose To Win', 'LW Headshot Only'],
};

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  dashboard,
  lang,
  loading,
  onLangChange,
  onRefresh,
  onBackToApp,
  onSignOut,
  authedFetch,
}) => {
  const [tab, setTab] = useState<AdminSectionTab>('finance');
  const [financeSearch, setFinanceSearch] = useState('');
  const [copiedVal, setCopiedVal] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Create Match Form State
  const [cat, setCat] = useState<'BR' | 'CS' | 'LW'>('BR');
  const [subcat, setSubcat] = useState<string>('BR Solo');
  const [title, setTitle] = useState('');
  const [prizePool, setPrizePool] = useState('405');
  const [entryFee, setEntryFee] = useState('10');
  const [perKill, setPerKill] = useState('5');
  const [matchType, setMatchType] = useState('Solo');
  const [mapName, setMapName] = useState('Bermuda');
  const [maxSlots, setMaxSlots] = useState('48');
  const [hoursFromNow, setHoursFromNow] = useState('3');
  const [prizeBreakdown, setPrizeBreakdown] = useState(
    '1st: 200 TK · 2nd: 120 TK · 3rd: 85 TK'
  );
  const [rulesNote, setRulesNote] = useState(
    'জয়েন করার আগে রুলস পরে নেন। রুলস ফলো না করলে রিওয়ার্ড দেয়া হবে না & রিফান্ড পাবেন না।'
  );
  const [creatingMatch, setCreatingMatch] = useState(false);

  // Room ID Modal State
  const [roomModal, setRoomModal] = useState<Tournament | null>(null);
  const [roomId, setRoomId] = useState('');
  const [roomPass, setRoomPass] = useState('');
  const [roomVisible, setRoomVisible] = useState(true);
  const [savingRoom, setSavingRoom] = useState(false);

  // Results & Payout Modal State
  const [resultsModal, setResultsModal] = useState<Tournament | null>(null);
  const [matchEntries, setMatchEntries] = useState<MatchEntry[]>([]);
  const [awardsMap, setAwardsMap] = useState<
    Record<number, { rank: string; kills: string; prize: string }>
  >({});
  const [savingResults, setSavingResults] = useState(false);

  // Player Balance Adjust State
  const [balAmountMap, setBalAmountMap] = useState<Record<number, string>>({});
  const [balBucketMap, setBalBucketMap] = useState<
    Record<number, 'topup_balance' | 'bdt_balance'>
  >({});

  // Notification & Support Channel State
  const [notifTab, setNotifTab] = useState<'App' | 'Matches'>('Matches');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

  const [channelInput, setChannelInput] = useState(dashboard.supportChannelUrl);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedVal(key);
    setTimeout(() => setCopiedVal(null), 1500);
  };

  const runAction = async (fn: () => Promise<void>) => {
    setErrorBanner(null);
    try {
      await fn();
      onRefresh();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreatingMatch(true);
    await runAction(async () => {
      const hrs = Number(hoursFromNow) || 2;
      await authedFetch('/api/admin/tournaments', {
        method: 'POST',
        body: JSON.stringify({
          category: cat,
          subcategory: subcat,
          title: title.trim(),
          prizePool: Number(prizePool) || 0,
          entryFee: Number(entryFee) || 0,
          perKill: Number(perKill) || 0,
          matchType,
          mapName,
          pov: 'TPP',
          maxSlots: Number(maxSlots) || 48,
          startsAt: new Date(Date.now() + hrs * 3600 * 1000).toISOString(),
          prizeBreakdown,
          rulesNote,
        }),
      });
      setTitle('');
    });
    setCreatingMatch(false);
  };

  const openRoomEditor = (t: Tournament) => {
    setRoomModal(t);
    setRoomId(t.room_id || '');
    setRoomPass(t.room_pass || '');
    setRoomVisible(Boolean(t.room_visible));
  };

  const saveRoomDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomModal) return;
    setSavingRoom(true);
    await runAction(async () => {
      await authedFetch(`/api/admin/tournaments/${roomModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          room_id: roomId.trim() || null,
          room_pass: roomPass.trim() || null,
          room_visible: roomVisible ? 1 : 0,
        }),
      });
      setRoomModal(null);
    });
    setSavingRoom(false);
  };

  const openResultsEditor = async (t: Tournament) => {
    setResultsModal(t);
    try {
      const data = await authedFetch<{ entries: MatchEntry[] }>(
        `/api/admin/tournaments/${t.id}/slots`
      );
      setMatchEntries(data.entries || []);
      const nextMap: Record<
        number,
        { rank: string; kills: string; prize: string }
      > = {};
      for (const entry of data.entries || []) {
        nextMap[entry.id] = {
          rank: entry.rank_position ? String(entry.rank_position) : '',
          kills: String(entry.kills || 0),
          prize: String(entry.prize_won || 0),
        };
      }
      setAwardsMap(nextMap);
    } catch {
      setMatchEntries([]);
    }
  };

  const saveResultsPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultsModal) return;
    setSavingResults(true);
    await runAction(async () => {
      const awards = matchEntries.map((entry) => {
        const draft = awardsMap[entry.id] || {
          rank: '',
          kills: '0',
          prize: '0',
        };
        return {
          entryId: entry.id,
          rankPosition: draft.rank.trim() ? Number(draft.rank) : null,
          kills: Number(draft.kills) || 0,
          prizeWon: Number(draft.prize) || 0,
        };
      });
      await authedFetch(`/api/admin/tournaments/${resultsModal.id}/results`, {
        method: 'POST',
        body: JSON.stringify({ awards }),
      });
      setResultsModal(null);
    });
    setSavingResults(false);
  };

  const { stats } = dashboard;

  return (
    <div className="min-h-screen bg-[#0b0e14] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#232a38] bg-[#131720]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-14 py-2 md:py-0 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <img
              src="/assets/brand/logo.jpg"
              alt="BD FF PLAY"
              className="w-8 h-8 rounded-full object-cover border border-red-500/50 bg-[#0d1017]"
            />
            <span className="font-semibold tracking-tight text-sm text-white whitespace-nowrap">
              BD FF PLAY Admin
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 md:order-3">
            <button
              type="button"
              onClick={onBackToApp}
              className="px-3 py-1.5 rounded-lg border border-[#2a3040] bg-[#0b0e14] hover:bg-[#191f2c] text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'অ্যাপ দেখুন' : 'View App'}</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="p-1.5 rounded-lg border border-[#232a38] text-slate-400 hover:text-white hover:bg-[#191f2c]"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <nav className="w-full md:w-auto md:order-2 flex items-center gap-1 overflow-x-auto pb-0.5 md:pb-0">
            <button
              type="button"
              onClick={() => setTab('finance')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                tab === 'finance'
                  ? 'bg-[#191f2c] text-white border border-[#2d3648]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Wallet className="w-3.5 h-3.5 text-red-400" />
              <span>
                {lang === 'bn' ? 'ডিপোজিট ও উত্তোলন' : 'Deposits & Withdrawals'}
              </span>
              {(stats.pendingDepositsCount +
                stats.pendingWithdrawalsCount +
                stats.pendingTopupOrdersCount) >
                0 && (
                <span className="text-[11px] font-mono text-amber-400 tabular-nums">
                  (
                  {stats.pendingDepositsCount +
                    stats.pendingWithdrawalsCount +
                    stats.pendingTopupOrdersCount}
                  )
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab('tournaments')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                tab === 'tournaments'
                  ? 'bg-[#191f2c] text-white border border-[#2d3648]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-red-400" />
              <span>{lang === 'bn' ? 'টুর্নামেন্ট' : 'Tournaments'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('catalog')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                tab === 'catalog'
                  ? 'bg-[#191f2c] text-white border border-[#2d3648]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-red-400" />
              <span>{lang === 'bn' ? 'প্যাকেজ ও নাম্বার' : 'Packages & Pay'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('community')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                tab === 'community'
                  ? 'bg-[#191f2c] text-white border border-[#2d3648]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-red-400" />
              <span>
                {lang === 'bn' ? 'প্লেয়ার ও নোটিশ' : 'Players & Alerts'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('bot')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                tab === 'bot'
                  ? 'bg-[#191f2c] text-white border border-[#2d3648]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Bot className="w-3.5 h-3.5 text-red-400" />
              <span>{lang === 'bn' ? 'টেলিগ্রাম বট' : 'Telegram Bot'}</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Utility Sub-bar */}
      <div className="border-b border-[#232a38] bg-[#0b0e14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-400">
            {lang === 'bn'
              ? 'BD FF PLAY — টুর্নামেন্ট, রুম আইডি, পেমেন্ট ও টপআপ কন্ট্রোল'
              : 'BD FF PLAY Operations Console'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="px-2.5 py-1 rounded-md border border-[#232a38] bg-[#131720] hover:bg-[#191f2c] text-slate-300 flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
              />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
            <div className="flex items-center border border-[#232a38] rounded-md overflow-hidden bg-[#131720]">
              <button
                type="button"
                onClick={() => onLangChange('bn')}
                className={`px-2.5 py-1 font-medium ${
                  lang === 'bn' ? 'bg-[#191f2c] text-white' : 'text-slate-400'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onLangChange('en')}
                className={`px-2.5 py-1 font-medium ${
                  lang === 'en' ? 'bg-[#191f2c] text-white' : 'text-slate-400'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {errorBanner && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-2.5">
            {errorBanner}
          </div>
        )}

        {/* KPI Strip (clickable shortcuts) */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => setTab('finance')}
            className="text-left bg-[#131720] hover:border-amber-500/40 border border-[#232a38] rounded-xl p-4 transition-colors"
          >
            <div className="text-xs text-slate-400">
              {lang === 'bn' ? 'পেন্ডিং ডিপোজিট (TrxID)' : 'Pending Deposits'}
            </div>
            <div className="text-2xl font-semibold text-amber-400 mt-1 tabular-nums">
              {stats.pendingDepositsCount}{' '}
              <span className="text-xs font-normal text-slate-400">
                ({stats.pendingDepositsAmount} ৳)
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTab('finance')}
            className="text-left bg-[#131720] hover:border-red-500/40 border border-[#232a38] rounded-xl p-4 transition-colors"
          >
            <div className="text-xs text-slate-400">
              {lang === 'bn' ? 'পেন্ডিং উত্তোলন (Withdraw)' : 'Pending Withdrawals'}
            </div>
            <div className="text-2xl font-semibold text-red-400 mt-1 tabular-nums">
              {stats.pendingWithdrawalsCount}{' '}
              <span className="text-xs font-normal text-slate-400">
                ({stats.pendingWithdrawalsAmount} ৳)
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTab('finance')}
            className="text-left bg-[#131720] hover:border-orange-500/40 border border-[#232a38] rounded-xl p-4 transition-colors"
          >
            <div className="text-xs text-slate-400">
              {lang === 'bn' ? 'পেন্ডিং ডায়মন্ড অর্ডার' : 'Pending TopUps'}
            </div>
            <div className="text-2xl font-semibold text-orange-400 mt-1 tabular-nums">
              {stats.pendingTopupOrdersCount}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTab('tournaments')}
            className="text-left bg-[#131720] hover:border-slate-500/40 border border-[#232a38] rounded-xl p-4 transition-colors"
          >
            <div className="text-xs text-slate-400">
              {lang === 'bn' ? 'লাইভ ম্যাচ' : 'Live Matches'}
            </div>
            <div className="text-2xl font-semibold text-white mt-1 tabular-nums">
              {stats.liveTournaments}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTab('community')}
            className="text-left bg-[#131720] hover:border-emerald-500/40 border border-[#232a38] rounded-xl p-4 transition-colors"
          >
            <div className="text-xs text-slate-400">
              {lang === 'bn' ? 'মোট প্লেয়ার' : 'Registered Players'}
            </div>
            <div className="text-2xl font-semibold text-emerald-400 mt-1 tabular-nums">
              {stats.totalPlayers}
            </div>
          </button>
        </section>

        {/* ===================================================== */}
        {/* TAB 1: TOURNAMENTS MANAGER                            */}
        {/* ===================================================== */}
        {tab === 'tournaments' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateMatch}
              className="bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-4"
            >
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-red-400" />
                <span>
                  {lang === 'bn'
                    ? 'নতুন টুর্নামেন্ট ম্যাচ তৈরি করুন'
                    : 'Create New Tournament Match'}
                </span>
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <select
                    value={cat}
                    onChange={(e) => {
                      const nextCat = e.target.value as 'BR' | 'CS' | 'LW';
                      setCat(nextCat);
                      setSubcat(SUBCAT_OPTIONS[nextCat][0]);
                    }}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white outline-none"
                  >
                    <option value="BR">BR MATCHES</option>
                    <option value="CS">CS MATCHES</option>
                    <option value="LW">LW MATCHES</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">
                    Subcategory
                  </label>
                  <select
                    value={subcat}
                    onChange={(e) => setSubcat(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white outline-none"
                  >
                    {SUBCAT_OPTIONS[cat].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="block text-slate-400 mb-1">
                    Match Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    placeholder="Solo Time | Normal | ম্যাচ ৬"
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">
                    Win Prize (৳)
                  </label>
                  <input
                    type="number"
                    value={prizePool}
                    onChange={(e) => setPrizePool(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Entry Fee (৳)
                  </label>
                  <input
                    type="number"
                    value={entryFee}
                    onChange={(e) => setEntryFee(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Per Kill (৳)
                  </label>
                  <input
                    type="number"
                    value={perKill}
                    onChange={(e) => setPerKill(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Max Slots</label>
                  <input
                    type="number"
                    value={maxSlots}
                    onChange={(e) => setMaxSlots(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Type</label>
                  <select
                    value={matchType}
                    onChange={(e) => setMatchType(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white outline-none"
                  >
                    <option value="Solo">Solo</option>
                    <option value="Duo">Duo</option>
                    <option value="Squad">Squad</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Map</label>
                  <select
                    value={mapName}
                    onChange={(e) => setMapName(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white outline-none"
                  >
                    <option value="Bermuda">Bermuda</option>
                    <option value="Purgatory">Purgatory</option>
                    <option value="Kalahari">Kalahari</option>
                    <option value="Nexterra">Nexterra</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Starts In (Hours)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={hoursFromNow}
                    onChange={(e) => setHoursFromNow(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Prize Breakdown
                  </label>
                  <input
                    type="text"
                    value={prizeBreakdown}
                    onChange={(e) => setPrizeBreakdown(e.target.value)}
                    className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                <input
                  type="text"
                  value={rulesNote}
                  onChange={(e) => setRulesNote(e.target.value)}
                  placeholder="Match rules notice..."
                  className="flex-1 bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={creatingMatch}
                  className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white whitespace-nowrap"
                >
                  {creatingMatch ? '...' : 'Publish Match'}
                </button>
              </div>
            </form>

            {/* Tournaments List Table */}
            <section className="bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#232a38] text-sm font-semibold text-white">
                All Tournaments ({dashboard.tournaments.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#232a38] text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 px-4">Code / Mode</th>
                      <th className="py-2.5 px-4">Title</th>
                      <th className="py-2.5 px-4">Prize / Fee</th>
                      <th className="py-2.5 px-4">Slots</th>
                      <th className="py-2.5 px-4">Room ID</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#232a38]/70">
                    {dashboard.tournaments.map((t) => (
                      <tr key={t.id} className="hover:bg-[#191f2c]/40">
                        <td className="py-3 px-4">
                          <div className="font-mono text-red-400 font-semibold tabular-nums">
                            {t.match_code}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {t.subcategory}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-white">
                            {t.title}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            {t.map_name} · {t.match_type}
                          </div>
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          <div className="text-amber-400 font-semibold">
                            Prize: {t.prize_pool} ৳
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Fee: {t.entry_fee} ৳ · Kill: {t.per_kill} ৳
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-200">
                          {t.joined_count ?? 0}/{t.max_slots}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          {t.room_id ? (
                            <span className="text-emerald-400">
                              {t.room_id} / {t.room_pass || '-'}{' '}
                              {t.room_visible ? '(Live)' : '(Hidden)'}
                            </span>
                          ) : (
                            <span className="text-slate-500">Not Set</span>
                          )}
                        </td>
                        <td className="py-3 px-4 capitalize font-medium text-slate-200">
                          {t.status}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openRoomEditor(t)}
                              className="px-2.5 py-1 rounded bg-[#191f2c] hover:bg-[#232a38] border border-[#2d3648] text-slate-200 inline-flex items-center gap-1"
                            >
                              <KeyRound className="w-3 h-3 text-amber-400" />
                              <span>Room</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openResultsEditor(t)}
                              className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-300 inline-flex items-center gap-1"
                            >
                              <Trophy className="w-3 h-3" />
                              <span>Result</span>
                            </button>
                            {t.status !== 'cancelled' &&
                              t.status !== 'completed' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(async () => {
                                      await authedFetch(
                                        `/api/admin/tournaments/${t.id}/cancel`,
                                        { method: 'POST' }
                                      );
                                    })
                                  }
                                  className="px-2 py-1 rounded bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300"
                                >
                                  Refund
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={() =>
                                runAction(async () => {
                                  await authedFetch(
                                    `/api/admin/tournaments/${t.id}`,
                                    { method: 'DELETE' }
                                  );
                                })
                              }
                              className="p-1 text-slate-500 hover:text-rose-400"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ===================================================== */}
        {/* TAB 2: FINANCE & TOPUP ORDERS                         */}
        {/* ===================================================== */}
        {tab === 'finance' && (
          <div className="space-y-6">
            {/* Quick Search Filter for TrxID / Number / UID */}
            <div className="bg-[#131720] border border-[#232a38] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                {lang === 'bn'
                  ? 'এখানে প্লেয়ারদের পাঠানো ডিপোজিট TrxID, উত্তোলন (Withdraw) নাম্বার ও ডায়মন্ড UID দেখুন ও অনুমোদন দিন।'
                  : 'Review player deposit TrxIDs, withdrawal phone numbers, and diamond top-up UIDs.'}
              </div>
              <input
                type="text"
                value={financeSearch}
                onChange={(e) => setFinanceSearch(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'TrxID, নাম্বার, UID বা BFP ID খুঁজুন...'
                    : 'Search TrxID, phone, UID, or BFP ID...'
                }
                className="w-full sm:w-72 bg-[#0b0e14] border border-[#232a38] focus:border-red-500/60 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 outline-none"
              />
            </div>

            {/* App Deposits (Transaction IDs) */}
            <section className="bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#232a38] flex items-center justify-between">
                <span className="text-sm font-semibold text-white">
                  {lang === 'bn'
                    ? `ডিপোজিট রিকোয়েস্ট ও ট্রানজ্যাকশন আইডি (${dashboard.appDeposits.length})`
                    : `App Wallet Deposits & TrxIDs (${dashboard.appDeposits.length})`}
                </span>
                <span className="text-xs text-amber-400 font-medium tabular-nums">
                  Pending: {stats.pendingDepositsCount}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#232a38] text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 px-4">Code / Time</th>
                      <th className="py-2.5 px-4">Player</th>
                      <th className="py-2.5 px-4">Method</th>
                      <th className="py-2.5 px-4">Transaction ID (TrxID)</th>
                      <th className="py-2.5 px-4">Sender Number</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#232a38]/70">
                    {dashboard.appDeposits.filter((d) => {
                      const q = financeSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        d.trx_id.toLowerCase().includes(q) ||
                        d.sender_number.toLowerCase().includes(q) ||
                        d.deposit_code.toLowerCase().includes(q) ||
                        (d.username || '').toLowerCase().includes(q) ||
                        (d.bfp_id || '').toLowerCase().includes(q)
                      );
                    }).length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-6 text-center text-slate-500"
                        >
                          {lang === 'bn'
                            ? 'কোনো ডিপোজিট রিকোয়েস্ট পাওয়া যায়নি।'
                            : 'No deposit requests found.'}
                        </td>
                      </tr>
                    ) : (
                      dashboard.appDeposits
                        .filter((d) => {
                          const q = financeSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            d.trx_id.toLowerCase().includes(q) ||
                            d.sender_number.toLowerCase().includes(q) ||
                            d.deposit_code.toLowerCase().includes(q) ||
                            (d.username || '').toLowerCase().includes(q) ||
                            (d.bfp_id || '').toLowerCase().includes(q)
                          );
                        })
                        .map((d) => (
                        <tr key={d.id} className="hover:bg-[#191f2c]/40">
                          <td className="py-3 px-4">
                            <div className="font-mono tabular-nums text-white">
                              {d.deposit_code}
                            </div>
                            <div className="text-[10px] text-slate-500 tabular-nums">
                              {new Date(d.created_at).toLocaleString()}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-white">
                              {d.username}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {d.bfp_id}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-medium">{d.method_name}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 font-mono font-semibold text-amber-300">
                              <span>{d.trx_id}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(`dep-${d.id}`, d.trx_id)
                                }
                                className="p-1 rounded bg-[#0b0e14] border border-[#232a38] text-slate-300 hover:text-white"
                                title="Copy TrxID"
                              >
                                {copiedVal === `dep-${d.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 font-mono tabular-nums text-slate-200">
                              <span>{d.sender_number}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(`depsend-${d.id}`, d.sender_number)
                                }
                                className="p-1 rounded bg-[#0b0e14] border border-[#232a38] text-slate-400 hover:text-white"
                                title="Copy Sender Number"
                              >
                                {copiedVal === `depsend-${d.id}` ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-semibold text-white tabular-nums">
                            {d.amount} ৳
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                                d.status === 'approved'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : d.status === 'rejected'
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {d.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {d.status === 'pending' ? (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(async () => {
                                      await authedFetch(
                                        `/api/admin/app-deposits/${d.id}/resolve`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            decision: 'approved',
                                          }),
                                        }
                                      );
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-300 font-medium"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(async () => {
                                      await authedFetch(
                                        `/api/admin/app-deposits/${d.id}/resolve`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            decision: 'rejected',
                                          }),
                                        }
                                      );
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 font-medium"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* App Withdrawals (Withdraw Numbers) */}
            <section className="bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#232a38] flex items-center justify-between">
                <span className="text-sm font-semibold text-white">
                  {lang === 'bn'
                    ? `উত্তোলন / উইথড্র রিকোয়েস্ট ও নাম্বার (${dashboard.appWithdrawals.length})`
                    : `Player Withdrawal Requests & Numbers (${dashboard.appWithdrawals.length})`}
                </span>
                <span className="text-xs text-red-400 font-medium tabular-nums">
                  Pending: {stats.pendingWithdrawalsCount}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#232a38] text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 px-4">Code / Time</th>
                      <th className="py-2.5 px-4">Player</th>
                      <th className="py-2.5 px-4">Method</th>
                      <th className="py-2.5 px-4">Withdraw Number</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#232a38]/70">
                    {dashboard.appWithdrawals.filter((w) => {
                      const q = financeSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        w.receiver_number.toLowerCase().includes(q) ||
                        w.withdraw_code.toLowerCase().includes(q) ||
                        w.method_name.toLowerCase().includes(q) ||
                        (w.username || '').toLowerCase().includes(q) ||
                        (w.bfp_id || '').toLowerCase().includes(q)
                      );
                    }).length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-6 text-center text-slate-500"
                        >
                          {lang === 'bn'
                            ? 'কোনো উত্তোলন রিকোয়েস্ট পাওয়া যায়নি।'
                            : 'No withdrawal requests found.'}
                        </td>
                      </tr>
                    ) : (
                      dashboard.appWithdrawals
                        .filter((w) => {
                          const q = financeSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            w.receiver_number.toLowerCase().includes(q) ||
                            w.withdraw_code.toLowerCase().includes(q) ||
                            w.method_name.toLowerCase().includes(q) ||
                            (w.username || '').toLowerCase().includes(q) ||
                            (w.bfp_id || '').toLowerCase().includes(q)
                          );
                        })
                        .map((w) => (
                        <tr key={w.id} className="hover:bg-[#191f2c]/40">
                          <td className="py-3 px-4">
                            <div className="font-mono tabular-nums text-white">
                              {w.withdraw_code}
                            </div>
                            <div className="text-[10px] text-slate-500 tabular-nums">
                              {new Date(w.created_at).toLocaleString()}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-white">
                              {w.username}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {w.bfp_id}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-200">
                            {w.method_name}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 font-mono font-semibold text-emerald-300 tabular-nums">
                              <span>{w.receiver_number}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(`wdr-${w.id}`, w.receiver_number)
                                }
                                className="p-1 rounded bg-[#0b0e14] border border-[#232a38] text-slate-300 hover:text-white"
                                title="Copy Withdraw Number"
                              >
                                {copiedVal === `wdr-${w.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-semibold text-amber-300 tabular-nums">
                            {w.amount} ৳
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold capitalize ${
                                w.status === 'paid'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : w.status === 'rejected'
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {w.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {w.status === 'pending' ? (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(async () => {
                                      await authedFetch(
                                        `/api/admin/app-withdrawals/${w.id}/resolve`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            decision: 'paid',
                                          }),
                                        }
                                      );
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-300 font-medium"
                                >
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(async () => {
                                      await authedFetch(
                                        `/api/admin/app-withdrawals/${w.id}/resolve`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            decision: 'rejected',
                                          }),
                                        }
                                      );
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 font-medium"
                                >
                                  Reject &amp; Refund
                                </button>
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Diamond Top-Up Orders */}
            <section className="bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#232a38] text-sm font-semibold text-white flex items-center gap-2">
                <Gem className="w-4 h-4 text-red-400" />
                <span>
                  Diamond Top-Up Orders ({dashboard.appTopupOrders.length})
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#232a38] text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 px-4">Order</th>
                      <th className="py-2.5 px-4">Player</th>
                      <th className="py-2.5 px-4">Package</th>
                      <th className="py-2.5 px-4">Free Fire UID</th>
                      <th className="py-2.5 px-4">Price</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#232a38]/70">
                    {dashboard.appTopupOrders.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-6 text-center text-slate-500"
                        >
                          No diamond top-up orders yet.
                        </td>
                      </tr>
                    ) : (
                      dashboard.appTopupOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-[#191f2c]/40">
                          <td className="py-3 px-4 font-mono tabular-nums">
                            {o.order_code}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-white">
                              {o.username}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {o.bfp_id}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {o.package_name} ({o.server_region})
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 font-mono font-semibold text-white">
                              <span>{o.player_uid}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(`ord-${o.id}`, o.player_uid)
                                }
                                className="text-slate-400 hover:text-white"
                              >
                                {copiedVal === `ord-${o.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-semibold text-white tabular-nums">
                            {o.amount} ৳
                          </td>
                          <td className="py-3 px-4 capitalize">{o.status}</td>
                          <td className="py-3 px-4 text-right">
                            {o.status === 'pending' ? (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(async () => {
                                      await authedFetch(
                                        `/api/admin/app-topup-orders/${o.id}/resolve`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            decision: 'completed',
                                          }),
                                        }
                                      );
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-300 font-medium"
                                >
                                  Complete
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(async () => {
                                      await authedFetch(
                                        `/api/admin/app-topup-orders/${o.id}/resolve`,
                                        {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            decision: 'refunded',
                                          }),
                                        }
                                      );
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 font-medium"
                                >
                                  Refund
                                </button>
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ===================================================== */}
        {/* TAB 3: PACKAGES & PAYMENT NUMBERS                     */}
        {/* ===================================================== */}
        {tab === 'catalog' && (
          <PackagesAndPaymentsPanel
            packages={dashboard.packages}
            paymentMethods={dashboard.paymentMethods}
            lang={lang}
            onAddPackage={async (payload) => {
              await runAction(async () => {
                await authedFetch('/api/admin/packages', {
                  method: 'POST',
                  body: JSON.stringify(payload),
                });
              });
            }}
            onUpdatePackage={async (id, payload) => {
              await runAction(async () => {
                await authedFetch(`/api/admin/packages/${id}`, {
                  method: 'PATCH',
                  body: JSON.stringify(payload),
                });
              });
            }}
            onDeletePackage={async (id) => {
              await runAction(async () => {
                await authedFetch(`/api/admin/packages/${id}`, {
                  method: 'DELETE',
                });
              });
            }}
            onAddPaymentMethod={async (payload) => {
              await runAction(async () => {
                await authedFetch('/api/admin/payment-methods', {
                  method: 'POST',
                  body: JSON.stringify(payload),
                });
              });
            }}
            onUpdatePaymentMethod={async (id, payload) => {
              await runAction(async () => {
                await authedFetch(`/api/admin/payment-methods/${id}`, {
                  method: 'PATCH',
                  body: JSON.stringify(payload),
                });
              });
            }}
            onDeletePaymentMethod={async (id) => {
              await runAction(async () => {
                await authedFetch(`/api/admin/payment-methods/${id}`, {
                  method: 'DELETE',
                });
              });
            }}
          />
        )}

        {/* ===================================================== */}
        {/* TAB 4: PLAYERS, NOTIFICATIONS & SUPPORT               */}
        {/* ===================================================== */}
        {tab === 'community' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <section className="xl:col-span-7 bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#232a38] text-sm font-semibold text-white">
                App Players ({dashboard.players.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#232a38] text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 px-4">Player</th>
                      <th className="py-2.5 px-4">BDT / Topup</th>
                      <th className="py-2.5 px-4">Matches / Won</th>
                      <th className="py-2.5 px-4">Adjust Wallet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#232a38]/70">
                    {dashboard.players.map((p) => {
                      const bucket = balBucketMap[p.id] || 'topup_balance';
                      const amt = Number(balAmountMap[p.id]);
                      return (
                        <tr key={p.id}>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-white">
                              {p.username}{' '}
                              <span className="font-mono text-red-400">
                                {p.bfp_id}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                              {p.phone} {p.ff_uid ? `· UID: ${p.ff_uid}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <div className="text-red-400 font-semibold">
                              BDT: ৳{p.bdt_balance.toFixed(0)}
                            </div>
                            <div className="text-emerald-400">
                              Topup: ৳{p.topup_balance.toFixed(0)}
                            </div>
                          </td>
                          <td className="py-3 px-4 tabular-nums text-slate-300">
                            {p.total_matches} / ৳{p.total_won.toFixed(0)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={bucket}
                                onChange={(e) =>
                                  setBalBucketMap((prev) => ({
                                    ...prev,
                                    [p.id]: e.target.value as
                                      | 'topup_balance'
                                      | 'bdt_balance',
                                  }))
                                }
                                className="bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-white"
                              >
                                <option value="topup_balance">Topup</option>
                                <option value="bdt_balance">BDT</option>
                              </select>
                              <input
                                type="number"
                                value={balAmountMap[p.id] || ''}
                                onChange={(e) =>
                                  setBalAmountMap((prev) => ({
                                    ...prev,
                                    [p.id]: e.target.value,
                                  }))
                                }
                                placeholder="৳"
                                className="w-16 bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-white tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!Number.isFinite(amt) || amt <= 0) return;
                                  runAction(async () => {
                                    await authedFetch(
                                      `/api/admin/players/${p.id}/balance`,
                                      {
                                        method: 'POST',
                                        body: JSON.stringify({
                                          bucket,
                                          delta: amt,
                                        }),
                                      }
                                    );
                                    setBalAmountMap((prev) => ({
                                      ...prev,
                                      [p.id]: '',
                                    }));
                                  });
                                }}
                                className="px-2 py-1 rounded bg-emerald-600/20 border border-emerald-500/35 text-emerald-300"
                              >
                                +Add
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!Number.isFinite(amt) || amt <= 0) return;
                                  runAction(async () => {
                                    await authedFetch(
                                      `/api/admin/players/${p.id}/balance`,
                                      {
                                        method: 'POST',
                                        body: JSON.stringify({
                                          bucket,
                                          delta: -amt,
                                        }),
                                      }
                                    );
                                    setBalAmountMap((prev) => ({
                                      ...prev,
                                      [p.id]: '',
                                    }));
                                  });
                                }}
                                className="px-2 py-1 rounded bg-rose-600/15 border border-rose-500/30 text-rose-300"
                              >
                                -Cut
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="xl:col-span-5 space-y-5">
              {/* Send App Notification */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!notifTitle.trim() || !notifMsg.trim()) return;
                  setSendingNotif(true);
                  await runAction(async () => {
                    await authedFetch('/api/admin/notifications', {
                      method: 'POST',
                      body: JSON.stringify({
                        tabType: notifTab,
                        title: notifTitle,
                        message: notifMsg,
                      }),
                    });
                    setNotifTitle('');
                    setNotifMsg('');
                  });
                  setSendingNotif(false);
                }}
                className="bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-3 text-xs"
              >
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-red-400" />
                  <span>Send Notification to All Players</span>
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={notifTab}
                    onChange={(e) =>
                      setNotifTab(e.target.value as 'App' | 'Matches')
                    }
                    className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white"
                  >
                    <option value="Matches">Matches Tab</option>
                    <option value="App">App Tab</option>
                  </select>
                  <input
                    type="text"
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="Title (e.g. BR SQUAD)"
                    className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <textarea
                  rows={3}
                  value={notifMsg}
                  onChange={(e) => setNotifMsg(e.target.value)}
                  placeholder="Message..."
                  className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg p-3 text-white resize-none"
                />
                <button
                  type="submit"
                  disabled={sendingNotif}
                  className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-500 font-semibold text-white"
                >
                  {sendingNotif ? '...' : 'Publish Notification'}
                </button>
              </form>

              {/* Telegram Support Channel URL */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await runAction(async () => {
                    await authedFetch('/api/admin/settings/support-channel', {
                      method: 'POST',
                      body: JSON.stringify({ url: channelInput }),
                    });
                  });
                }}
                className="bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-3 text-xs"
              >
                <h3 className="text-sm font-semibold text-white">
                  Telegram Channel / Support Link
                </h3>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={channelInput}
                    onChange={(e) => setChannelInput(e.target.value)}
                    className="flex-1 bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#191f2c] border border-[#2d3648] text-white font-medium"
                  >
                    Save
                  </button>
                </div>
              </form>

              {/* Support Messages */}
              <div className="bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-3 text-xs">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Headphones className="w-4 h-4 text-red-400" />
                  <span>
                    Support Messages ({dashboard.supportMessages.length})
                  </span>
                </h3>
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {dashboard.supportMessages.length === 0 ? (
                    <p className="text-slate-500">No support messages yet.</p>
                  ) : (
                    dashboard.supportMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className="bg-[#0b0e14] border border-[#232a38] rounded-lg p-3 space-y-2"
                      >
                        <div className="flex justify-between text-slate-400">
                          <span className="font-semibold text-white">
                            {msg.sender_name} ({msg.contact})
                          </span>
                          <span className="capitalize">{msg.status}</span>
                        </div>
                        <p className="text-slate-300">{msg.message}</p>
                        {msg.admin_reply ? (
                          <p className="text-emerald-400">
                            Reply: {msg.admin_reply}
                          </p>
                        ) : (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={replyDrafts[msg.id] || ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [msg.id]: e.target.value,
                                }))
                              }
                              placeholder="Write reply..."
                              className="flex-1 bg-[#131720] border border-[#232a38] rounded px-2.5 py-1 text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const r = replyDrafts[msg.id]?.trim();
                                if (!r) return;
                                runAction(async () => {
                                  await authedFetch(
                                    `/api/admin/support/${msg.id}/reply`,
                                    {
                                      method: 'POST',
                                      body: JSON.stringify({ reply: r }),
                                    }
                                  );
                                });
                              }}
                              className="px-3 py-1 rounded bg-red-600 text-white font-medium"
                            >
                              Send
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ===================================================== */}
        {/* TAB 5: TELEGRAM BOT ON/OFF & ALERTS                   */}
        {/* ===================================================== */}
        {tab === 'bot' && (
          <BotControlPanel
            botStatus={dashboard.botStatus}
            adminNotify={dashboard.adminNotify}
            lang={lang}
            onConnectBot={async (token) => {
              await runAction(async () => {
                await authedFetch('/api/bot/connect', {
                  method: 'POST',
                  body: JSON.stringify({ token }),
                });
              });
            }}
            onTogglePower={async (enabled) => {
              await runAction(async () => {
                await authedFetch('/api/bot/power', {
                  method: 'POST',
                  body: JSON.stringify({ enabled }),
                });
              });
            }}
            onDisconnectBot={async () => {
              await runAction(async () => {
                await authedFetch('/api/bot/disconnect', { method: 'POST' });
              });
            }}
            onSaveAdminNotify={async (chatId, enabled) => {
              await runAction(async () => {
                await authedFetch('/api/admin/settings/notify', {
                  method: 'POST',
                  body: JSON.stringify({ chatId, enabled }),
                });
              });
            }}
          />
        )}
      </main>

      {/* Room ID & Password Editor Modal */}
      {roomModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={saveRoomDetails}
            className="w-full max-w-sm bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Room Details · {roomModal.match_code}
              </h3>
              <button
                type="button"
                onClick={() => setRoomModal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Custom Room ID"
              className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white font-mono"
            />
            <input
              type="text"
              value={roomPass}
              onChange={(e) => setRoomPass(e.target.value)}
              placeholder="Room Password"
              className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-white font-mono"
            />
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={roomVisible}
                onChange={(e) => setRoomVisible(e.target.checked)}
                className="accent-red-500 w-4 h-4"
              />
              <span>Publish to Joined Players (unlocks &amp; notifies)</span>
            </label>
            <button
              type="submit"
              disabled={savingRoom}
              className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-500 font-semibold text-white"
            >
              {savingRoom ? '...' : 'Save Room Details'}
            </button>
          </form>
        </div>
      )}

      {/* Results & Prize Payout Modal */}
      {resultsModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={saveResultsPayout}
            className="w-full max-w-2xl bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-4 text-xs max-h-[85vh] flex flex-col"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Publish Results &amp; Credit Winners ·{' '}
                  {resultsModal.match_code}
                </h3>
                <p className="text-slate-400">{resultsModal.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setResultsModal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-[#232a38]">
              {matchEntries.length === 0 ? (
                <p className="py-8 text-center text-slate-400">
                  No players joined this match. Publishing will mark it
                  completed.
                </p>
              ) : (
                matchEntries.map((entry) => {
                  const draft = awardsMap[entry.id] || {
                    rank: '',
                    kills: '0',
                    prize: '0',
                  };
                  return (
                    <div
                      key={entry.id}
                      className="py-2.5 grid grid-cols-12 gap-2 items-center"
                    >
                      <div className="col-span-5">
                        <div className="font-semibold text-white">
                          #{entry.slot_number} {entry.in_game_name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          UID: {entry.player_uid} (@{entry.username})
                        </div>
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          placeholder="Rank"
                          value={draft.rank}
                          onChange={(e) =>
                            setAwardsMap((prev) => ({
                              ...prev,
                              [entry.id]: { ...draft, rank: e.target.value },
                            }))
                          }
                          className="w-full bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-white tabular-nums"
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          placeholder="Kills"
                          value={draft.kills}
                          onChange={(e) =>
                            setAwardsMap((prev) => ({
                              ...prev,
                              [entry.id]: { ...draft, kills: e.target.value },
                            }))
                          }
                          className="w-full bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-white tabular-nums"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          placeholder="Prize ৳"
                          value={draft.prize}
                          onChange={(e) =>
                            setAwardsMap((prev) => ({
                              ...prev,
                              [entry.id]: { ...draft, prize: e.target.value },
                            }))
                          }
                          className="w-full bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-emerald-300 font-semibold tabular-nums"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="submit"
              disabled={savingResults}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white"
            >
              {savingResults ? '...' : 'Publish Results & Pay Winners'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
