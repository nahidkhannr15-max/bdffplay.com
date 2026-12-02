import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Code2,
  Copy,
  Disc3,
  Edit3,
  Info,
  Lock,
  LogOut,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallBanner';
import type {
  AppDepositRow,
  AppTopupOrderRow,
  AppWithdrawRow,
  Language,
  LeaderboardEntry,
  PaymentMethodRow,
  PlayerProfile,
} from '../types';

interface ProfileAndWalletViewProps {
  player: PlayerProfile | null;
  paymentMethods: PaymentMethodRow[];
  leaderboard: LeaderboardEntry[];
  lang: Language;
  playerToken: string | null;
  onRequireLogin: () => void;
  onLogout: () => void;
  onOpenAdminPanel: () => void;
  onRefreshBootstrap: () => Promise<void>;
  onPlayerUpdated: (player: PlayerProfile) => void;
}

export const ProfileAndWalletView: React.FC<ProfileAndWalletViewProps> = ({
  player,
  paymentMethods,
  leaderboard,
  lang,
  playerToken,
  onRequireLogin,
  onLogout,
  onOpenAdminPanel,
  onRefreshBootstrap,
  onPlayerUpdated,
}) => {
  const [copiedId, setCopiedId] = useState(false);

  // Active sub-modal
  const [modal, setModal] = useState<
    | 'wallet'
    | 'edit'
    | 'rules'
    | 'spin'
    | 'leaderboard'
    | 'developer'
    | null
  >(null);

  // Wallet modal state
  const [walletTab, setWalletTab] = useState<'deposit' | 'withdraw' | 'history'>(
    'deposit'
  );
  const [depMethodId, setDepMethodId] = useState<number>(
    paymentMethods[0]?.id ?? 1
  );
  const [depAmount, setDepAmount] = useState('');
  const [depSender, setDepSender] = useState('');
  const [depTrxId, setDepTrxId] = useState('');
  const [wdrMethod, setWdrMethod] = useState('bKash');
  const [wdrNumber, setWdrNumber] = useState('');
  const [wdrAmount, setWdrAmount] = useState('');
  const [walletHistory, setWalletHistory] = useState<{
    deposits: AppDepositRow[];
    withdrawals: AppWithdrawRow[];
    topupOrders: AppTopupOrderRow[];
  } | null>(null);
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletMsg, setWalletMsg] = useState<string | null>(null);
  const [walletErr, setWalletErr] = useState<string | null>(null);
  const [copiedNum, setCopiedNum] = useState(false);

  // Edit profile state
  const [editIgn, setEditIgn] = useState(player?.ff_ign || '');
  const [editUid, setEditUid] = useState(player?.ff_uid || '');
  const [editPhone, setEditPhone] = useState(player?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Daily spin state
  const [spinning, setSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<string | null>(null);
  const [spinError, setSpinError] = useState<string | null>(null);

  const copyBfpId = () => {
    if (!player) return;
    navigator.clipboard?.writeText(player.bfp_id).catch(() => undefined);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const loadWalletHistory = async () => {
    if (!playerToken) return;
    try {
      const res = await fetch('/api/player/wallet', {
        headers: { Authorization: `Bearer ${playerToken}` },
      });
      const data = (await res.json()) as {
        deposits?: AppDepositRow[];
        withdrawals?: AppWithdrawRow[];
        topupOrders?: AppTopupOrderRow[];
      };
      setWalletHistory({
        deposits: data.deposits || [],
        withdrawals: data.withdrawals || [],
        topupOrders: data.topupOrders || [],
      });
    } catch {
      // ignore
    }
  };

  const openWallet = (tab: 'deposit' | 'withdraw' | 'history' = 'deposit') => {
    if (!player) {
      onRequireLogin();
      return;
    }
    setWalletTab(tab);
    setWalletMsg(null);
    setWalletErr(null);
    setModal('wallet');
    loadWalletHistory();
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerToken) return;
    setWalletErr(null);
    setWalletMsg(null);
    setWalletBusy(true);
    try {
      const res = await fetch('/api/player/deposit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${playerToken}`,
        },
        body: JSON.stringify({
          methodId: depMethodId,
          amount: Number(depAmount),
          senderNumber: depSender,
          trxId: depTrxId,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setWalletErr(json.error || 'Deposit failed.');
        return;
      }
      setDepAmount('');
      setDepSender('');
      setDepTrxId('');
      setWalletMsg(
        lang === 'bn'
          ? 'ডিপোজিট রিকোয়েস্ট জমা হয়েছে! এডমিন অনুমোদন দিলে ব্যালেন্স যোগ হবে।'
          : 'Deposit submitted! Balance will be credited after admin review.'
      );
      loadWalletHistory();
    } finally {
      setWalletBusy(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerToken) return;
    setWalletErr(null);
    setWalletMsg(null);
    setWalletBusy(true);
    try {
      const res = await fetch('/api/player/withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${playerToken}`,
        },
        body: JSON.stringify({
          methodName: wdrMethod,
          receiverNumber: wdrNumber,
          amount: Number(wdrAmount),
        }),
      });
      const json = (await res.json()) as {
        player?: PlayerProfile;
        error?: string;
      };
      if (!res.ok) {
        setWalletErr(json.error || 'Withdraw failed.');
        return;
      }
      if (json.player) onPlayerUpdated(json.player);
      setWdrAmount('');
      setWdrNumber('');
      setWalletMsg(
        lang === 'bn'
          ? 'উইথড্র রিকোয়েস্ট সফলভাবে পাঠানো হয়েছে!'
          : 'Withdrawal request submitted!'
      );
      loadWalletHistory();
    } finally {
      setWalletBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerToken) return;
    setSavingProfile(true);
    try {
      const res = await fetch('/api/player/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${playerToken}`,
        },
        body: JSON.stringify({
          ffIgn: editIgn,
          ffUid: editUid,
          phone: editPhone,
        }),
      });
      const json = (await res.json()) as { player?: PlayerProfile };
      if (res.ok && json.player) {
        onPlayerUpdated(json.player);
        setModal(null);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSpin = async () => {
    if (!playerToken) {
      onRequireLogin();
      return;
    }
    setSpinError(null);
    setSpinResult(null);
    setSpinning(true);
    try {
      const res = await fetch('/api/player/spin', {
        method: 'POST',
        headers: { Authorization: `Bearer ${playerToken}` },
      });
      const json = (await res.json()) as {
        reward?: number;
        player?: PlayerProfile;
        error?: string;
      };
      if (!res.ok) {
        setSpinError(json.error || 'Spin unavailable.');
        return;
      }
      if (json.player) onPlayerUpdated(json.player);
      setSpinResult(
        json.reward && json.reward > 0
          ? lang === 'bn'
            ? `অভিনন্দন! আপনি ${json.reward} ৳ টপআপ বোনাস জিতেছেন!`
            : `Congrats! You won ${json.reward} TK bonus!`
          : lang === 'bn'
            ? 'দুঃখিত, আজকে কোনো বোনাস ওঠেনি। আগামীকাল আবার চেষ্টা করুন!'
            : 'Better luck tomorrow!'
      );
      await onRefreshBootstrap();
    } finally {
      setSpinning(false);
    }
  };

  const selectedMethod =
    paymentMethods.find((m) => m.id === depMethodId) || paymentMethods[0];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Profile Identity Block matching video 00:10 & 00:47 */}
      <section className="flex flex-col items-center text-center pt-2 space-y-3">
        <img
          src="/assets/brand/logo.jpg"
          alt="BD FF PLAY"
          className="w-24 h-24 rounded-full object-cover border-2 border-red-500 shadow-lg shadow-red-950/50 bg-[#0d1017]"
        />

        {player ? (
          <>
            <h2 className="text-xl font-bold text-white">{player.username}</h2>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={copyBfpId}
                className="px-3 py-1.5 rounded-full bg-[#12151f] border border-[#262b3a] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 tabular-nums"
              >
                <span>BFP ID {player.bfp_id}</span>
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-red-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditIgn(player.ff_ign || '');
                  setEditUid(player.ff_uid || '');
                  setEditPhone(player.phone || '');
                  setModal('edit');
                }}
                className="px-3.5 py-1.5 rounded-full bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-xs font-semibold text-red-300 inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-white">Guest Player</h2>
            <button
              type="button"
              onClick={onRequireLogin}
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
            >
              {lang === 'bn' ? 'লগইন / একাউন্ট খুলুন' : 'Login / Create Account'}
            </button>
          </div>
        )}
      </section>

      {/* 2x2 Stats Grid matching video 00:10 */}
      <section className="grid grid-cols-2 gap-3">
        <div className="bg-[#101219] border border-red-600/50 rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            BDT BALANCE
          </div>
          <div className="text-xl font-bold text-red-400 mt-1 tabular-nums">
            ৳{player ? player.bdt_balance.toFixed(0) : '0'}
          </div>
        </div>

        <div className="bg-[#101219] border border-[#242836] rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            TOPUP BALANCE
          </div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            ৳{player ? player.topup_balance.toFixed(0) : '0'}
          </div>
        </div>

        <div className="bg-[#101219] border border-[#242836] rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            TOTAL MATCHES
          </div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {player ? player.total_matches : 0}
          </div>
        </div>

        <div className="bg-[#101219] border border-[#242836] rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            TOTAL WON
          </div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            ৳{player ? player.total_won.toFixed(0) : '0'}
          </div>
        </div>
      </section>

      {/* Action Menu Rows matching video 00:11 */}
      <section className="space-y-2.5">
        <PWAInstallButton lang={lang} variant="row" />

        <button
          type="button"
          onClick={() => openWallet('deposit')}
          className="w-full text-left bg-[#101219] hover:bg-[#151822] border border-[#232736] rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">Wallet</div>
              <div className="text-xs text-slate-400">
                Manage payments &amp; withdrawals
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setModal('rules')}
          className="w-full text-left bg-[#101219] hover:bg-[#151822] border border-[#232736] rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">All Rules</div>
              <div className="text-xs text-slate-400">
                Check gameplay guidelines
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            setSpinResult(null);
            setSpinError(null);
            setModal('spin');
          }}
          className="w-full text-left bg-[#101219] hover:bg-[#151822] border border-[#232736] rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <Disc3 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">Daily Spin</div>
              <div className="text-xs text-slate-400">
                Spin to win free match passes
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setModal('leaderboard')}
          className="w-full text-left bg-[#101219] hover:bg-[#151822] border border-[#232736] rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">Leaderboard</div>
              <div className="text-xs text-slate-400">
                See top ranking players
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setModal('developer')}
          className="w-full text-left bg-[#101219] hover:bg-[#151822] border border-[#232736] rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                About BD FF PLAY
              </div>
              <div className="text-xs text-slate-400">
                Official esports tournament platform
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
      </section>

      {player && (
        <button
          type="button"
          onClick={onLogout}
          className="w-full h-12 rounded-2xl border border-[#262b3a] hover:bg-[#151822] text-sm font-semibold text-red-400 flex items-center justify-center gap-2 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      )}

      <div className="pt-1 flex items-center justify-center gap-1.5">
        <span className="text-[11px] text-slate-600 select-none">
          BD FF PLAY · v2.4.0
        </span>
        <button
          type="button"
          onClick={onOpenAdminPanel}
          aria-label="Official Staff Access"
          className="p-1 text-slate-700 hover:text-slate-400 transition-colors"
        >
          <Lock className="w-3 h-3" />
        </button>
      </div>

      {/* Wallet Modal (Deposit / Withdraw / History) */}
      {modal === 'wallet' && player && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Wallet</h3>
                <p className="text-xs text-slate-400 tabular-nums">
                  BDT: ৳{player.bdt_balance.toFixed(0)} · Topup: ৳
                  {player.topup_balance.toFixed(0)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-[#08090d] border border-[#232736] rounded-xl">
              {(['deposit', 'withdraw', 'history'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setWalletTab(tab);
                    setWalletErr(null);
                    setWalletMsg(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg capitalize transition-colors ${
                    walletTab === tab
                      ? 'bg-red-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {walletTab === 'deposit' && (
              <form onSubmit={handleDepositSubmit} className="space-y-3.5">
                <div className="grid grid-cols-3 gap-2">
                  {paymentMethods
                    .filter((m) => m.active)
                    .map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setDepMethodId(pm.id)}
                        className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                          depMethodId === pm.id
                            ? 'bg-red-600/20 border-red-500 text-white'
                            : 'bg-[#08090d] border-[#232736] text-slate-300'
                        }`}
                      >
                        {pm.name}
                      </button>
                    ))}
                </div>

                {selectedMethod && (
                  <div className="bg-[#08090d] border border-[#242937] rounded-xl p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        {selectedMethod.name} ({selectedMethod.account_type})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard
                            ?.writeText(selectedMethod.account_number)
                            .catch(() => undefined);
                          setCopiedNum(true);
                          setTimeout(() => setCopiedNum(false), 1400);
                        }}
                        className="text-xs text-red-400 font-semibold flex items-center gap-1"
                      >
                        {copiedNum ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Copy</span>
                      </button>
                    </div>
                    <div className="text-base font-mono font-bold text-amber-300 tabular-nums">
                      {selectedMethod.account_number}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {selectedMethod.instructions} (Min: {selectedMethod.min_amount} ৳)
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    min="10"
                    value={depAmount}
                    onChange={(e) => setDepAmount(e.target.value)}
                    required
                    placeholder="Amount (৳)"
                    className="bg-[#08090d] border border-[#242937] focus:border-red-500 rounded-xl px-3 py-2.5 text-xs text-white tabular-nums outline-none"
                  />
                  <input
                    type="tel"
                    value={depSender}
                    onChange={(e) => setDepSender(e.target.value)}
                    required
                    placeholder="Sender Number"
                    className="bg-[#08090d] border border-[#242937] focus:border-red-500 rounded-xl px-3 py-2.5 text-xs font-mono text-white tabular-nums outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={depTrxId}
                  onChange={(e) => setDepTrxId(e.target.value)}
                  required
                  placeholder="Transaction ID (TrxID)"
                  className="w-full bg-[#08090d] border border-[#242937] focus:border-red-500 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white outline-none"
                />

                {walletErr && (
                  <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                    {walletErr}
                  </p>
                )}
                {walletMsg && (
                  <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
                    {walletMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={walletBusy}
                  className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white"
                >
                  {walletBusy ? '...' : 'Verify & Submit Deposit'}
                </button>
              </form>
            )}

            {walletTab === 'withdraw' && (
              <form onSubmit={handleWithdrawSubmit} className="space-y-3.5">
                <div className="bg-[#08090d] border border-[#242937] rounded-xl p-3 text-xs text-slate-300">
                  Withdrawable Winning BDT Balance:{' '}
                  <span className="font-bold text-red-400 tabular-nums">
                    ৳{player.bdt_balance.toFixed(0)}
                  </span>{' '}
                  (Minimum 50 ৳)
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {['bKash', 'Nagad'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setWdrMethod(m)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold ${
                        wdrMethod === m
                          ? 'bg-red-600/20 border-red-500 text-white'
                          : 'bg-[#08090d] border-[#232736] text-slate-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <input
                  type="tel"
                  value={wdrNumber}
                  onChange={(e) => setWdrNumber(e.target.value)}
                  required
                  placeholder={`${wdrMethod} Personal Number`}
                  className="w-full bg-[#08090d] border border-[#242937] focus:border-red-500 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white tabular-nums outline-none"
                />
                <input
                  type="number"
                  min="50"
                  value={wdrAmount}
                  onChange={(e) => setWdrAmount(e.target.value)}
                  required
                  placeholder="Withdraw Amount (Min 50 ৳)"
                  className="w-full bg-[#08090d] border border-[#242937] focus:border-red-500 rounded-xl px-3.5 py-2.5 text-xs text-white tabular-nums outline-none"
                />

                {walletErr && (
                  <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                    {walletErr}
                  </p>
                )}
                {walletMsg && (
                  <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
                    {walletMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={walletBusy}
                  className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white"
                >
                  {walletBusy ? '...' : 'Request Withdraw'}
                </button>
              </form>
            )}

            {walletTab === 'history' && (
              <div className="space-y-3 text-xs max-h-72 overflow-y-auto">
                {!walletHistory ||
                (walletHistory.deposits.length === 0 &&
                  walletHistory.withdrawals.length === 0 &&
                  walletHistory.topupOrders.length === 0) ? (
                  <p className="text-center text-slate-500 py-8">
                    No transactions yet.
                  </p>
                ) : (
                  <>
                    {walletHistory.deposits.map((d) => (
                      <div
                        key={`d-${d.id}`}
                        className="bg-[#08090d] border border-[#222634] rounded-xl p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            Deposit · {d.method_name} ({d.trx_id})
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {d.deposit_code} · {d.status}
                          </div>
                        </div>
                        <span className="font-bold text-emerald-400 tabular-nums">
                          +{d.amount} ৳
                        </span>
                      </div>
                    ))}
                    {walletHistory.withdrawals.map((w) => (
                      <div
                        key={`w-${w.id}`}
                        className="bg-[#08090d] border border-[#222634] rounded-xl p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            Withdraw · {w.method_name} ({w.receiver_number})
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {w.withdraw_code} · {w.status}
                          </div>
                        </div>
                        <span className="font-bold text-amber-400 tabular-nums">
                          -{w.amount} ৳
                        </span>
                      </div>
                    ))}
                    {walletHistory.topupOrders.map((o) => (
                      <div
                        key={`o-${o.id}`}
                        className="bg-[#08090d] border border-[#222634] rounded-xl p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            Topup · {o.package_name} (UID: {o.player_uid})
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {o.order_code} · {o.status}
                          </div>
                        </div>
                        <span className="font-bold text-red-400 tabular-nums">
                          -{o.amount} ৳
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {modal === 'edit' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-sm bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editIgn}
              onChange={(e) => setEditIgn(e.target.value)}
              placeholder="Free Fire In-Game Name"
              className="w-full bg-[#08090d] border border-[#242937] rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={editUid}
              onChange={(e) => setEditUid(e.target.value)}
              placeholder="Free Fire UID"
              className="w-full bg-[#08090d] border border-[#242937] rounded-xl px-3.5 py-2.5 text-xs font-mono text-white tabular-nums outline-none"
            />
            <input
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="Mobile Number"
              className="w-full bg-[#08090d] border border-[#242937] rounded-xl px-3.5 py-2.5 text-xs font-mono text-white tabular-nums outline-none"
            />
            <button
              type="submit"
              disabled={savingProfile}
              className="w-full h-10 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
            >
              {savingProfile ? '...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {/* All Rules Modal */}
      {modal === 'rules' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                BD FF PLAY — All Rules
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-slate-300 space-y-2 list-disc pl-4 leading-relaxed">
              <li>কাস্টম রুমে পিসি/এমুলেটর বা হ্যাক ব্যবহার করলে একাউন্ট ব্যান হবে।</li>
              <li>যে ইন-গেম নাম দিয়ে জয়েন করবেন, সেই নামেই রুমে ঢুকতে হবে।</li>
              <li>সোলো ম্যাচে টিম-আপ সম্পূর্ণ নিষিদ্ধ; প্রমাণিত হলে কোনো পুরস্কার বা রিফান্ড দেওয়া হবে না।</li>
              <li>ম্যাচ শুরুর নির্ধারিত সময়ের অন্তত ৫ মিনিট আগে Room ID ও Password দেওয়া হবে।</li>
              <li>উইথড্র সর্বনিম্ন ৫০ ৳ (বিকাশ/নগদ/রকেট)।</li>
            </ul>
          </div>
        </div>
      )}

      {/* Daily Spin Modal */}
      {modal === 'spin' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#11131a] border border-red-900/50 rounded-2xl p-6 text-center space-y-4 relative">
            <button
              type="button"
              onClick={() => setModal(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-red-600/30 to-amber-500/20 border-2 border-red-500 flex items-center justify-center mx-auto">
              <Disc3
                className={`w-10 h-10 text-amber-400 ${spinning ? 'animate-spin' : ''}`}
              />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Daily Spin</h3>
              <p className="text-xs text-slate-400 mt-1">
                প্রতিদিন ১ বার ফ্রি স্পিন করে জিতে নিন ১ থেকে ১৫ ৳ পর্যন্ত বোনাস!
              </p>
            </div>
            {spinResult && (
              <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
                {spinResult}
              </p>
            )}
            {spinError && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                {spinError}
              </p>
            )}
            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white"
            >
              {spinning ? 'Spinning...' : 'Spin Now'}
            </button>
          </div>
        </div>
      )}

      {/* Leaderboard Modal */}
      {modal === 'leaderboard' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <span>Top Players Leaderboard</span>
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-[#202432] text-xs">
              {leaderboard.length === 0 ? (
                <p className="py-8 text-center text-slate-500">
                  No ranked players yet.
                </p>
              ) : (
                leaderboard.map((row, idx) => (
                  <div
                    key={row.id}
                    className="py-2.5 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-red-600/15 border border-red-500/30 flex items-center justify-center font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-white">
                          {row.username}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {row.bfp_id} · {row.total_matches} Matches
                        </div>
                      </div>
                    </div>
                    <span className="font-bold text-emerald-400 tabular-nums">
                      ৳{row.total_won.toFixed(0)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Developer Profile Modal */}
      {modal === 'developer' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-3 text-center">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src="/assets/brand/logo.jpg"
              alt="BD FF PLAY"
              className="w-20 h-20 rounded-2xl object-cover border border-red-500/50 mx-auto bg-[#0d1017]"
            />
            <h3 className="text-base font-bold text-white">BD FF PLAY</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Bangladesh Free Fire Esports Tournament &amp; Instant Diamond
              Top-Up Platform. Fast custom rooms, fair results, and instant
              bKash/Nagad wallet payouts.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
