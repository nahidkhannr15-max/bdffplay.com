import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Copy,
  Check,
  Crosshair,
  Flame,
  Headphones,
  KeyRound,
  Lock,
  MapPin,
  PlayCircle,
  Rocket,
  Send,
  ShieldAlert,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  Language,
  MatchEntry,
  PlayerProfile,
  Tournament,
} from '../types';

interface PlayArenaViewProps {
  tournaments: Tournament[];
  player: PlayerProfile | null;
  supportChannelUrl: string;
  lang: Language;
  onOpenSupport: () => void;
  onRequireLogin: () => void;
  onJoinMatch: (
    tournamentId: number,
    inGameName: string,
    playerUid: string
  ) => Promise<void>;
}

const SUBCATEGORIES: Record<'BR' | 'CS' | 'LW', string[]> = {
  BR: ['BR Solo', 'BR Duo', 'BR E-Sports PRO League'],
  CS: ['Clash Squad', 'CS 1v1', 'CS Headshot Only'],
  LW: ['Lone Wolf 1V1', 'Lone Wolf 2V2', 'Lose To Win', 'LW Headshot Only'],
};

function formatCountdown(isoDate: string): string {
  const diff = new Date(isoDate).getTime() - Date.now();
  if (diff <= 0) return 'Live / Starting Soon';
  const totalSec = Math.floor(diff / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `Starts In: ${hrs} Hour ${mins} Minute ${secs} Second`;
}

export const PlayArenaView: React.FC<PlayArenaViewProps> = ({
  tournaments,
  player,
  supportChannelUrl,
  lang,
  onOpenSupport,
  onRequireLogin,
  onJoinMatch,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<
    'BR' | 'CS' | 'LW' | null
  >(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(
    null
  );
  const [bannerIndex, setBannerIndex] = useState(0);
  const [, setTick] = useState(0);

  // Modals
  const [joinTarget, setJoinTarget] = useState<Tournament | null>(null);
  const [ignInput, setIgnInput] = useState('');
  const [uidInput, setUidInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [slotsTarget, setSlotsTarget] = useState<Tournament | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsList, setSlotsList] = useState<MatchEntry[]>([]);

  const [roomTarget, setRoomTarget] = useState<Tournament | null>(null);
  const [prizesTarget, setPrizesTarget] = useState<Tournament | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [copiedRoomField, setCopiedRoomField] = useState<string | null>(null);

  // Auto-advance hero banner every 4.5s + live 1s countdown tick when viewing matches
  useEffect(() => {
    const bTimer = window.setInterval(() => {
      setBannerIndex((i) => (i + 1) % 3);
    }, 4500);
    return () => window.clearInterval(bTimer);
  }, []);

  useEffect(() => {
    if (!selectedSubcategory) return;
    const tTimer = window.setInterval(() => {
      setTick((x) => x + 1);
    }, 1000);
    return () => window.clearInterval(tTimer);
  }, [selectedSubcategory]);

  const activeTournaments = useMemo(
    () =>
      tournaments.filter(
        (t) => t.status === 'upcoming' || t.status === 'live'
      ),
    [tournaments]
  );

  const categoryCounts = useMemo(() => {
    const counts = { BR: 0, CS: 0, LW: 0 };
    for (const t of activeTournaments) {
      if (t.category in counts) counts[t.category]++;
    }
    return counts;
  }, [activeTournaments]);

  const getSubcategoryCount = (sub: string) =>
    activeTournaments.filter((t) => t.subcategory === sub).length;

  const visibleMatches = useMemo(() => {
    if (!selectedSubcategory) return [];
    return activeTournaments.filter(
      (t) => t.subcategory === selectedSubcategory
    );
  }, [activeTournaments, selectedSubcategory]);

  const openJoinModal = (match: Tournament) => {
    if (!player) {
      onRequireLogin();
      return;
    }
    setIgnInput(player.ff_ign || player.username);
    setUidInput(player.ff_uid || '');
    setJoinError(null);
    setJoinTarget(match);
  };

  const submitJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinTarget) return;
    setJoinError(null);
    setJoining(true);
    try {
      await onJoinMatch(joinTarget.id, ignInput, uidInput);
      setJoinTarget(null);
    } catch (err) {
      setJoinError(
        err instanceof Error ? err.message : 'ম্যাচে জয়েন করা যায়নি।'
      );
    } finally {
      setJoining(false);
    }
  };

  const openSlotsModal = async (match: Tournament) => {
    setSlotsTarget(match);
    setSlotsLoading(true);
    try {
      const res = await fetch(`/api/tournaments/${match.id}/slots`);
      const data = (await res.json()) as { entries?: MatchEntry[] };
      setSlotsList(data.entries || []);
    } catch {
      setSlotsList([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  const copyRoomValue = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedRoomField(key);
    setTimeout(() => setCopiedRoomField(null), 1500);
  };

  const banners = [
    {
      badge: 'BD FF PLAY · OFFICIAL',
      title:
        lang === 'bn'
          ? 'সকল প্রকার আপডেট পেতে টেলিগ্রাম চ্যানেলে জয়েন হন'
          : 'Join our Telegram channel for live match alerts',
      sub:
        lang === 'bn'
          ? 'প্রতিদিন ফ্রি ও পেইড কাস্টম ম্যাচ, ইনস্ট্যান্ট পেমেন্ট ও উইনার আপডেট'
          : 'Daily Solo, Duo, Squad & Clash Squad rooms with instant payouts',
      cta: lang === 'bn' ? 'চ্যানেলে জয়েন করুন' : 'Join Telegram',
      action: () => window.open(supportChannelUrl, '_blank', 'noopener,noreferrer'),
    },
    {
      badge: 'FREE FIRE TOURNAMENT APP',
      title:
        lang === 'bn'
          ? 'বাংলাদেশের সেরা ফ্রি ফায়ার টুর্নামেন্ট প্ল্যাটফর্ম'
          : 'Free Fire Best Esports Tournament Platform',
      sub:
        lang === 'bn'
          ? 'BR Solo, Clash Squad 4v4 ও Lone Wolf খেলে প্রতিদিন আয় করুন'
          : 'Compete in BR, CS & Lone Wolf and withdraw directly to bKash/Nagad',
      cta: lang === 'bn' ? 'ম্যাচ দেখুন' : 'Browse Matches',
      action: () => setSelectedCategory('BR'),
    },
    {
      badge: 'HOW TO JOIN & PLAY',
      title:
        lang === 'bn'
          ? 'ম্যাচ শুরুর ৫ মিনিট আগেই রুম আইডি ও পাসওয়ার্ড'
          : 'Room ID & Pass delivered inside My Matches',
      sub:
        lang === 'bn'
          ? 'অবজারভার ও হ্যাকমুক্ত ১০০% ফেয়ার কাস্টম রুম'
          : 'Strict anti-hack rules with transparent slot verification',
      cta: lang === 'bn' ? 'নিয়ম দেখুন' : 'Watch Guide',
      action: () => setTutorialOpen(true),
    },
  ];

  // ==========================================================
  // View Level 3: Match Cards inside Selected Subcategory
  // ==========================================================
  if (selectedCategory && selectedSubcategory) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedSubcategory(null)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-red-400 transition-colors min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{selectedSubcategory}</span>
          </button>

          <button
            type="button"
            onClick={() => setTutorialOpen(true)}
            className="px-3.5 py-1.5 rounded-full bg-red-600/15 border border-red-500/40 text-xs font-semibold text-red-400 hover:bg-red-600/25 inline-flex items-center gap-1.5"
          >
            <PlayCircle className="w-3.5 h-3.5" />
            <span>Tutorial</span>
          </button>
        </div>

        {visibleMatches.length === 0 ? (
          <div className="bg-[#11131a] border border-[#222634] rounded-2xl p-10 text-center space-y-2">
            <Swords className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm font-medium text-slate-300">
              {lang === 'bn'
                ? 'এই ক্যাটাগরিতে এখন কোনো ম্যাচ নেই।'
                : 'No upcoming matches in this category right now.'}
            </p>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'শীঘ্রই নতুন ম্যাচ এড করা হবে।'
                : 'New rooms are added regularly by admin.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleMatches.map((match) => {
              const joined = match.joined_count ?? 0;
              const pct = Math.min(100, Math.round((joined / match.max_slots) * 100));
              const isFull = joined >= match.max_slots;
              const startText = new Date(match.starts_at).toLocaleString(
                'en-US',
                {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }
              );

              return (
                <article
                  key={match.id}
                  className="bg-[#101219] border border-red-900/50 rounded-2xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Top row: Crest + Title + Match Code */}
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-950/90 to-[#181a24] border border-red-700/40 flex flex-col items-center justify-center shrink-0">
                        <Flame className="w-5 h-5 text-red-500" />
                        <span className="text-[9px] font-bold text-amber-300 mt-0.5 tracking-wide">
                          {match.category}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-white leading-snug">
                            {match.title}
                          </h3>
                          <span className="text-[11px] font-mono text-red-400 font-semibold tabular-nums shrink-0">
                            {match.match_code}
                          </span>
                        </div>
                        <p className="text-xs text-red-400/90 mt-1 leading-relaxed">
                          {match.rules_note}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-1.5 tabular-nums">
                          <Clock className="w-3 h-3 text-slate-500" />
                          <span>{startText}</span>
                        </div>
                      </div>
                    </div>

                    {/* 2x3 Metric Grid matching video */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="bg-[#161923] border border-[#232736] rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 uppercase tracking-wider">
                          <Trophy className="w-3 h-3 text-amber-400" />
                          <span>Prize</span>
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                          {match.prize_pool} TK
                        </div>
                      </div>

                      <div className="bg-[#161923] border border-[#232736] rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 uppercase tracking-wider">
                          <Users className="w-3 h-3 text-slate-300" />
                          <span>Type</span>
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5">
                          {match.match_type}
                        </div>
                      </div>

                      <div className="bg-[#161923] border border-[#232736] rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 uppercase tracking-wider">
                          <Flame className="w-3 h-3 text-red-400" />
                          <span>Fee</span>
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                          {match.entry_fee} TK
                        </div>
                      </div>

                      <div className="bg-[#161923] border border-[#232736] rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 uppercase tracking-wider">
                          <Crosshair className="w-3 h-3 text-rose-400" />
                          <span>Kill</span>
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                          {match.per_kill} TK
                        </div>
                      </div>

                      <div className="bg-[#161923] border border-[#232736] rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 uppercase tracking-wider">
                          <MapPin className="w-3 h-3 text-emerald-400" />
                          <span>Map</span>
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5 truncate">
                          {match.map_name}
                        </div>
                      </div>

                      <div className="bg-[#161923] border border-[#232736] rounded-xl p-2.5">
                        <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                          POV
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5">
                          {match.pov}
                        </div>
                      </div>
                    </div>

                    {/* Registration Progress Bar */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-400">Registration</span>
                        <span className="font-mono font-semibold text-slate-200 tabular-nums">
                          {joined}/{match.max_slots}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#1d212e] overflow-hidden">
                        <div
                          className="h-full bg-red-600 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Primary Join CTA + Slots/Room/Prizes + Countdown */}
                  <div className="space-y-2.5">
                    {match.user_joined ? (
                      <div className="w-full h-11 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 font-semibold text-sm flex items-center justify-center gap-2">
                        <Check className="w-4 h-4" />
                        <span>
                          Joined · Slot #{match.user_slot}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={() => openJoinModal(match)}
                        className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                      >
                        <Rocket className="w-4 h-4" />
                        <span>{isFull ? 'Match Full' : 'Join Now'}</span>
                      </button>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => openSlotsModal(match)}
                        className="h-9 rounded-xl bg-[#161923] hover:bg-[#1e2230] border border-[#262b3b] text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Users className="w-3.5 h-3.5 text-red-400" />
                        <span>Slots</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomTarget(match)}
                        className="h-9 rounded-xl bg-[#161923] hover:bg-[#1e2230] border border-[#262b3b] text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-red-400" />
                        <span>Room</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrizesTarget(match)}
                        className="h-9 rounded-xl bg-[#161923] hover:bg-[#1e2230] border border-[#262b3b] text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Trophy className="w-3.5 h-3.5 text-amber-400" />
                        <span>Prizes</span>
                      </button>
                    </div>

                    <div className="pt-1 border-t border-[#1e222f] flex items-center justify-center gap-1.5 text-xs font-medium text-amber-400 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatCountdown(match.starts_at)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Join Match Modal */}
        {joinTarget && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={submitJoin}
              className="w-full max-w-md bg-[#11131a] border border-red-900/50 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {lang === 'bn' ? 'ম্যাচে জয়েন করুন' : 'Join Tournament'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {joinTarget.title} · Entry Fee:{' '}
                    <span className="text-red-400 font-semibold tabular-nums">
                      {joinTarget.entry_fee} ৳
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setJoinTarget(null)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {lang === 'bn'
                      ? 'আপনার Free Fire গেম নাম (IGN)'
                      : 'Free Fire In-Game Name (IGN)'}
                  </label>
                  <input
                    type="text"
                    value={ignInput}
                    onChange={(e) => setIgnInput(e.target.value)}
                    required
                    placeholder="BDxKING"
                    className="w-full bg-[#08090d] border border-[#252a38] focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {lang === 'bn' ? 'Free Fire Player UID' : 'Free Fire Player UID'}
                  </label>
                  <input
                    type="text"
                    value={uidInput}
                    onChange={(e) => setUidInput(e.target.value)}
                    required
                    placeholder="1234567890"
                    className="w-full bg-[#08090d] border border-[#252a38] focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white tabular-nums outline-none"
                  />
                </div>
              </div>

              {joinError && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                  {joinError}
                </p>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setJoinTarget(null)}
                  className="flex-1 h-11 rounded-xl border border-[#262b3a] text-xs font-semibold text-slate-300 hover:bg-white/5"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={joining}
                  className="flex-1 h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white"
                >
                  {joining
                    ? '...'
                    : lang === 'bn'
                      ? `কনফার্ম (${joinTarget.entry_fee} ৳)`
                      : `Confirm (${joinTarget.entry_fee} TK)`}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Slots Modal */}
        {slotsTarget && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-4 max-h-[80vh] flex flex-col">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Joined Slots · {slotsTarget.match_code}
                  </h3>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {slotsList.length}/{slotsTarget.max_slots} Players Joined
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSlotsTarget(null)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto divide-y divide-[#202432] text-xs">
                {slotsLoading ? (
                  <p className="py-8 text-center text-slate-400">Loading...</p>
                ) : slotsList.length === 0 ? (
                  <p className="py-8 text-center text-slate-500">
                    {lang === 'bn'
                      ? 'এখনো কেউ জয়েন করেনি।'
                      : 'No players joined yet.'}
                  </p>
                ) : (
                  slotsList.map((s) => (
                    <div
                      key={s.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-lg bg-red-600/15 border border-red-500/30 flex items-center justify-center font-mono text-[11px] font-bold text-red-400 tabular-nums">
                          #{s.slot_number}
                        </span>
                        <div>
                          <div className="font-semibold text-white">
                            {s.in_game_name}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                            UID: {s.player_uid}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        @{s.username}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Room ID & Password Modal */}
        {roomTarget && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Room Details · {roomTarget.match_code}
                </h3>
                <button
                  type="button"
                  onClick={() => setRoomTarget(null)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!roomTarget.user_joined ? (
                <div className="bg-[#08090d] border border-[#222634] rounded-xl p-4 text-center space-y-2">
                  <Lock className="w-6 h-6 text-red-400 mx-auto" />
                  <p className="text-xs text-slate-300">
                    {lang === 'bn'
                      ? 'রুম আইডি ও পাসওয়ার্ড দেখতে হলে আগে ম্যাচে জয়েন করতে হবে।'
                      : 'Join this match first to unlock Room ID & Password.'}
                  </p>
                </div>
              ) : roomTarget.room_visible && roomTarget.room_id ? (
                <div className="space-y-3">
                  <div className="bg-[#08090d] border border-[#252a38] rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-slate-400">Room ID</div>
                      <div className="text-base font-mono font-bold text-white tabular-nums">
                        {roomTarget.room_id}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyRoomValue('rid', roomTarget.room_id || '')
                      }
                      className="px-3 py-1.5 rounded-lg bg-red-600/20 text-red-300 text-xs font-medium flex items-center gap-1"
                    >
                      {copiedRoomField === 'rid' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy</span>
                    </button>
                  </div>
                  <div className="bg-[#08090d] border border-[#252a38] rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-slate-400">Password</div>
                      <div className="text-base font-mono font-bold text-white tabular-nums">
                        {roomTarget.room_pass || 'No Pass'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyRoomValue('rpass', roomTarget.room_pass || '')
                      }
                      className="px-3 py-1.5 rounded-lg bg-red-600/20 text-red-300 text-xs font-medium flex items-center gap-1"
                    >
                      {copiedRoomField === 'rpass' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-[#08090d] border border-[#222634] rounded-xl p-4 text-center space-y-1.5">
                  <Clock className="w-6 h-6 text-amber-400 mx-auto" />
                  <p className="text-xs font-semibold text-white">
                    Room ID: HIDDEN
                  </p>
                  <p className="text-xs text-slate-400">
                    {lang === 'bn'
                      ? 'ম্যাচ শুরুর ৫-১০ মিনিট আগে এখানে Room ID & Password পাওয়া যাবে।'
                      : 'Room ID & Password will appear 5–10 minutes before start.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Prizes Modal */}
        {prizesTarget && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>Prize Pool · {prizesTarget.prize_pool} TK</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setPrizesTarget(null)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed bg-[#08090d] border border-[#232736] rounded-xl p-3.5">
                {prizesTarget.prize_breakdown}
              </p>
              <p className="text-[11px] text-slate-400">
                {prizesTarget.rules_note}
              </p>
            </div>
          </div>
        )}

        {tutorialOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  {lang === 'bn'
                    ? 'কিভাবে ম্যাচে জয়েন করবেন?'
                    : 'How to Join & Play'}
                </h3>
                <button
                  type="button"
                  onClick={() => setTutorialOpen(false)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-slate-300 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  {lang === 'bn'
                    ? 'প্রথমে Profile > Wallet থেকে bKash বা Nagad দিয়ে ডিপোজিট করুন।'
                    : 'Deposit balance via bKash or Nagad inside Profile > Wallet.'}
                </li>
                <li>
                  {lang === 'bn'
                    ? 'পছন্দের ম্যাচ বেছে Join Now বাটনে আপনার Free Fire IGN ও UID দিন।'
                    : 'Tap Join Now on any match and enter your exact Free Fire IGN & UID.'}
                </li>
                <li>
                  {lang === 'bn'
                    ? 'ম্যাচ শুরুর ৫–১০ মিনিট আগে Room বাটন বা My Matches-এ Room ID ও Password পাবেন।'
                    : 'Unlock Room ID & Password 5–10 mins before start inside Room or My Matches.'}
                </li>
                <li>
                  {lang === 'bn'
                    ? 'ম্যাচ শেষে বিজয়ীদের পুরস্কার সরাসরি BDT Balance-এ যোগ হবে।'
                    : 'Match winnings are credited directly to your withdrawable BDT Balance.'}
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================================
  // View Level 2: Subcategory List (BR / CS / LW)
  // ==========================================================
  if (selectedCategory) {
    const heading =
      selectedCategory === 'BR'
        ? 'BR MATCHES'
        : selectedCategory === 'CS'
          ? 'CS MATCHES'
          : 'LW MATCHES';
    const subs = SUBCATEGORIES[selectedCategory];

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedCategory(null)}
          className="inline-flex items-center gap-2 text-sm font-bold text-white hover:text-red-400 transition-colors min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{heading}</span>
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {subs.map((sub) => {
            const count = getSubcategoryCount(sub);
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubcategory(sub)}
                className="w-full text-left bg-[#101219] hover:bg-[#151822] border border-red-900/50 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors min-h-[76px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-950 to-[#181b26] border border-red-700/40 flex flex-col items-center justify-center shrink-0">
                    <Swords className="w-5 h-5 text-red-400" />
                    <span className="text-[9px] font-bold text-amber-300 mt-0.5">
                      {selectedCategory}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {sub}
                    </div>
                    <div className="text-xs font-medium text-emerald-400 mt-1 tabular-nums">
                      {count} Matches Live
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ==========================================================
  // View Level 1: Home / Play Screen
  // ==========================================================
  const activeBanner = banners[bannerIndex];

  return (
    <div className="space-y-4">
      {/* Hero Promo Carousel matching video */}
      <section className="relative overflow-hidden rounded-2xl border border-red-900/60 bg-gradient-to-r from-[#2b090c] via-[#170b12] to-[#0e1017] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src="/assets/brand/logo.jpg"
              alt="BD FF PLAY"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-red-500/50 shadow-lg shrink-0 bg-[#0d1017]"
            />
            <div className="space-y-1.5 max-w-2xl min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                {activeBanner.badge}
              </div>
              <h2 className="text-base sm:text-xl font-bold text-white leading-snug">
                {activeBanner.title}
              </h2>
              <p className="text-xs text-slate-300">{activeBanner.sub}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={activeBanner.action}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-center whitespace-nowrap shrink-0 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{activeBanner.cta}</span>
          </button>
        </div>

        {/* Slide switcher dots */}
        <div className="flex items-center gap-2 mt-4">
          {banners.map((b, idx) => (
            <button
              key={b.badge}
              type="button"
              onClick={() => setBannerIndex(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === bannerIndex
                  ? 'w-7 bg-red-500'
                  : 'w-2 bg-slate-600 hover:bg-slate-400'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Need any Help? Customer Support Bar */}
      <section className="bg-[#101219] border border-[#232736] rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-red-600/15 border border-red-500/35 flex items-center justify-center text-red-400 shrink-0">
            <Headphones className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">
              Need any Help?
            </div>
            <div className="text-xs text-slate-400">Customer Support</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSupport}
          className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>Contact</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* 3 Primary Tournament Categories: BR, CS, LW */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => setSelectedCategory('BR')}
          className="text-left bg-[#101219] hover:bg-[#151822] border border-red-900/55 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-950 to-[#181b25] border border-red-600/40 flex flex-col items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-red-400" />
              <span className="text-[9px] font-bold text-amber-300 mt-0.5">
                BR MATCH
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-white">BR MATCHES</div>
              <div className="text-xs text-slate-400 mt-0.5">
                Solo · Duo · Esports PRO
              </div>
              <div className="text-xs font-semibold text-emerald-400 mt-1 tabular-nums">
                {categoryCounts.BR} Matches Live
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setSelectedCategory('CS')}
          className="text-left bg-[#101219] hover:bg-[#151822] border border-red-900/55 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-950 to-[#181b25] border border-red-600/40 flex flex-col items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-red-400" />
              <span className="text-[9px] font-bold text-amber-300 mt-0.5">
                CS MATCH
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-white">CS MATCHES</div>
              <div className="text-xs text-slate-400 mt-0.5">
                4v4 · 1v1 · Headshot Only
              </div>
              <div className="text-xs font-semibold text-emerald-400 mt-1 tabular-nums">
                {categoryCounts.CS} Matches Live
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setSelectedCategory('LW')}
          className="text-left bg-[#101219] hover:bg-[#151822] border border-red-900/55 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-950 to-[#181b25] border border-red-600/40 flex flex-col items-center justify-center shrink-0">
              <Swords className="w-5 h-5 text-red-400" />
              <span className="text-[9px] font-bold text-amber-300 mt-0.5">
                LONE WOLF
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-white">LW MATCHES</div>
              <div className="text-xs text-slate-400 mt-0.5">
                1v1 · 2v2 · Lose To Win
              </div>
              <div className="text-xs font-semibold text-emerald-400 mt-1 tabular-nums">
                {categoryCounts.LW} Matches Live
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>
      </section>
    </div>
  );
};
