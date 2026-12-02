import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crosshair,
  Gamepad2,
  KeyRound,
  MapPin,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  JoinedMatch,
  Language,
  MatchEntry,
  PlayerProfile,
  Tournament,
} from '../types';

interface ResultsViewProps {
  tournaments: Tournament[];
  lang: Language;
}

const RESULT_SUBTABS = [
  'BR Solo',
  'BR Duo',
  'BR E-Sports PRO League',
  'Clash Squad',
  'Lone Wolf',
] as const;

export const ResultsView: React.FC<ResultsViewProps> = ({
  tournaments,
  lang,
}) => {
  const [subTab, setSubTab] = useState<string>('BR Solo');
  const [resultModalMatch, setResultModalMatch] = useState<Tournament | null>(
    null
  );
  const [entries, setEntries] = useState<MatchEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const completed = useMemo(() => {
    const allDone = tournaments.filter((t) => t.status === 'completed');
    if (subTab === 'Clash Squad') {
      return allDone.filter((t) => t.category === 'CS');
    }
    if (subTab === 'Lone Wolf') {
      return allDone.filter((t) => t.category === 'LW');
    }
    return allDone.filter((t) => t.subcategory === subTab);
  }, [tournaments, subTab]);

  const openMatchResults = async (match: Tournament) => {
    setResultModalMatch(match);
    setLoading(true);
    try {
      const res = await fetch(`/api/tournaments/${match.id}/slots`);
      const data = (await res.json()) as { entries?: MatchEntry[] };
      setEntries(data.entries || []);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Results</h2>
      </div>

      {/* Sub-tabs matching video 00:18 */}
      <div className="flex items-center gap-4 border-b border-[#222634] overflow-x-auto pb-0.5">
        {RESULT_SUBTABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSubTab(tab)}
            className={`pb-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
              subTab === tab
                ? 'border-red-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {completed.length === 0 ? (
        <div className="bg-[#101219] border border-[#222634] rounded-2xl p-10 text-center text-xs text-slate-400">
          {lang === 'bn'
            ? 'এই ক্যাটাগরিতে এখনো কোনো সম্পন্ন ম্যাচের রেজাল্ট নেই।'
            : 'No completed match results in this category yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {completed.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => openMatchResults(m)}
              className="text-left bg-[#101219] hover:bg-[#151822] border border-red-900/50 rounded-2xl p-4 space-y-3 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">{m.title}</h3>
                  <p className="text-xs text-red-400/90 mt-1 line-clamp-2">
                    {m.rules_note}
                  </p>
                  <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    {new Date(m.starts_at).toLocaleString('en-US', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-red-400 font-semibold tabular-nums shrink-0">
                  {m.match_code}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1e222f] text-xs">
                <div>
                  <div className="text-[10px] text-slate-400">WIN PRIZE</div>
                  <div className="font-bold text-amber-400 tabular-nums">
                    {m.prize_pool} TK
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">ENTRY TYPE</div>
                  <div className="font-bold text-white">{m.match_type}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">ENTRY FEE</div>
                  <div className="font-bold text-white tabular-nums">
                    {m.entry_fee} TK
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">PER KILL</div>
                  <div className="font-bold text-white tabular-nums">
                    {m.per_kill}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">MAP</div>
                  <div className="font-bold text-white">{m.map_name}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">VERSION</div>
                  <div className="font-bold text-white">{m.pov}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Winners Leaderboard Modal */}
      {resultModalMatch && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>Results · {resultModalMatch.match_code}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {resultModalMatch.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResultModalMatch(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-[#202432] text-xs">
              {loading ? (
                <p className="py-8 text-center text-slate-400">Loading...</p>
              ) : entries.length === 0 ? (
                <p className="py-8 text-center text-slate-500">
                  {lang === 'bn'
                    ? 'এই ম্যাচের বিস্তারিত উইনার লিস্ট এখনো যুক্ত হয়নি।'
                    : 'Detailed player breakdown not published yet.'}
                </p>
              ) : (
                entries.map((e) => (
                  <div
                    key={e.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                        {e.rank_position ? `#${e.rank_position}` : '-'}
                      </span>
                      <div>
                        <div className="font-semibold text-white">
                          {e.in_game_name}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          Kills: {e.kills} · @{e.username}
                        </div>
                      </div>
                    </div>
                    <span className="font-bold text-emerald-400 tabular-nums">
                      +{e.prize_won} ৳
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface MyMatchesViewProps {
  player: PlayerProfile | null;
  matches: JoinedMatch[];
  lang: Language;
  onGoToPlay: () => void;
  onRequireLogin: () => void;
}

export const MyMatchesView: React.FC<MyMatchesViewProps> = ({
  player,
  matches,
  lang,
  onGoToPlay,
  onRequireLogin,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyVal = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1400);
  };

  if (!player) {
    return (
      <div className="min-h-[55vh] flex flex-col items-center justify-center text-center space-y-3 px-4">
        <Gamepad2 className="w-12 h-12 text-slate-500" />
        <h3 className="text-base font-bold text-white">
          {lang === 'bn'
            ? 'আপনার ম্যাচগুলো দেখতে লগইন করুন'
            : 'Sign in to view your joined matches'}
        </h3>
        <button
          type="button"
          onClick={onRequireLogin}
          className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
        >
          {lang === 'bn' ? 'লগইন / রেজিস্টার' : 'Login / Register'}
        </button>
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className="min-h-[55vh] flex flex-col items-center justify-center text-center space-y-3 px-4">
        <Gamepad2 className="w-14 h-14 text-slate-400" />
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-200">
            You haven&apos;t joined any matches yet
          </h3>
          <p className="text-xs text-slate-400">
            Go to &apos;Play&apos; to join matches
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToPlay}
          className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
        >
          {lang === 'bn' ? 'Play পেজে যান' : 'Go to Play'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-white">My Matches</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {matches.map((m) => (
          <div
            key={`${m.id}-${m.slot_number}`}
            className="bg-[#101219] border border-red-900/50 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-red-400">
                  {m.subcategory} · Slot #{m.slot_number}
                </div>
                <h3 className="text-sm font-bold text-white mt-0.5">
                  {m.title}
                </h3>
                <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2 tabular-nums">
                  <Clock className="w-3 h-3" />
                  <span>
                    {new Date(m.starts_at).toLocaleString('en-US', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-mono text-amber-400 font-semibold tabular-nums">
                {m.match_code}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs bg-[#08090d] border border-[#222634] rounded-xl p-2.5">
              <div>
                <div className="text-[10px] text-slate-400">IGN</div>
                <div className="font-semibold text-white truncate">
                  {m.in_game_name}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">PRIZE</div>
                <div className="font-semibold text-amber-400 tabular-nums">
                  {m.prize_pool} TK
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">STATUS</div>
                <div className="font-semibold text-emerald-400 capitalize">
                  {m.status}
                </div>
              </div>
            </div>

            {m.room_visible && m.room_id ? (
              <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-xl p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-emerald-300 font-semibold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    Room ID: <span className="font-mono">{m.room_id}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyVal(`id-${m.id}`, m.room_id || '')}
                    className="text-emerald-300 hover:text-white flex items-center gap-1"
                  >
                    {copiedId === `id-${m.id}` ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-emerald-300 font-semibold">
                    Password:{' '}
                    <span className="font-mono">{m.room_pass || '-'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyVal(`pw-${m.id}`, m.room_pass || '')}
                    className="text-emerald-300 hover:text-white flex items-center gap-1"
                  >
                    {copiedId === `pw-${m.id}` ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 bg-[#08090d] border border-[#222634] rounded-xl px-3 py-2 flex items-center justify-between">
                <span>Room ID: HIDDEN</span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <MapPin className="w-3 h-3" /> {m.map_name} ·{' '}
                  <Users className="w-3 h-3" /> {m.joined_count}/{m.max_slots}
                  {m.prize_won > 0 && (
                    <span className="text-emerald-400 font-semibold ml-1 inline-flex items-center gap-0.5">
                      <Crosshair className="w-3 h-3" /> Won {m.prize_won}৳
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
