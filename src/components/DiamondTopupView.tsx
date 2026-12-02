import React, { useMemo, useState } from 'react';
import { CheckCircle2, Gem, Globe2, ShieldCheck, Ticket, X, Zap } from 'lucide-react';
import type { Language, PackageRow, PlayerProfile } from '../types';

interface DiamondTopupViewProps {
  packages: PackageRow[];
  player: PlayerProfile | null;
  lang: Language;
  onRequireLogin: () => void;
  onOrderTopup: (packageId: number, playerUid: string) => Promise<void>;
}

interface TopupCategoryCard {
  tag: string;
  region: 'BD' | 'ID';
  titleBn: string;
  titleEn: string;
  subtitle: string;
}

const BD_CARDS: TopupCategoryCard[] = [
  {
    tag: 'UID TOPUP',
    region: 'BD',
    titleBn: 'ইউআইডি টপআপ',
    titleEn: 'UID TOPUP',
    subtitle: 'UID TOPUP',
  },
  {
    tag: 'UniPin Voucher',
    region: 'BD',
    titleBn: 'ইউনিপিন ভাউচার',
    titleEn: 'UniPin Voucher',
    subtitle: 'UniPin Voucher',
  },
  {
    tag: 'Level Up Pass',
    region: 'BD',
    titleBn: 'লেভেল আপ পাস',
    titleEn: 'Level Up Pass',
    subtitle: 'Level Up Pass',
  },
  {
    tag: 'Weekly Lite',
    region: 'BD',
    titleBn: 'উইকলি লাইট',
    titleEn: 'Weekly Lite',
    subtitle: 'Weekly Lite',
  },
  {
    tag: 'Weekly & Monthly',
    region: 'BD',
    titleBn: 'উইকলি & মান্থলি',
    titleEn: 'Weekly & Monthly',
    subtitle: 'Weekly & Monthly',
  },
];

const ID_CARDS: TopupCategoryCard[] = [
  {
    tag: 'UID TOPUP (ID)',
    region: 'ID',
    titleBn: 'Uid topup (Indonesia)',
    titleEn: 'UID Topup (Indonesia)',
    subtitle: 'Indonesia Server',
  },
  {
    tag: 'Weekly & Monthly (ID)',
    region: 'ID',
    titleBn: 'Weekly Monthly & UP (Indonesia)',
    titleEn: 'Weekly & Monthly (Indonesia)',
    subtitle: 'Indonesia Server',
  },
  {
    tag: 'Level Up Pass (ID)',
    region: 'ID',
    titleBn: 'Level Up Pass (Indonesia)',
    titleEn: 'Level Up Pass (Indonesia)',
    subtitle: 'Indonesia Server',
  },
];

export const DiamondTopupView: React.FC<DiamondTopupViewProps> = ({
  packages,
  player,
  lang,
  onRequireLogin,
  onOrderTopup,
}) => {
  const [selectedCard, setSelectedCard] = useState<TopupCategoryCard | null>(
    null
  );
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(
    null
  );
  const [playerUid, setPlayerUid] = useState(player?.ff_uid || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activePackages = useMemo(
    () => packages.filter((p) => p.active),
    [packages]
  );

  const openCategory = (card: TopupCategoryCard) => {
    const matching = activePackages.filter(
      (p) =>
        p.server_region === card.region &&
        (p.category_tag === card.tag || card.tag === 'UID TOPUP')
    );
    const fallback = activePackages.filter(
      (p) => p.server_region === card.region
    );
    const list = matching.length > 0 ? matching : fallback;
    setSelectedCard(card);
    setSelectedPackageId(list[0]?.id ?? null);
    setPlayerUid(player?.ff_uid || '');
    setError(null);
    setSuccessMsg(null);
  };

  const modalPackages = useMemo(() => {
    if (!selectedCard) return [];
    const matching = activePackages.filter(
      (p) => p.server_region === selectedCard.region && p.category_tag === selectedCard.tag
    );
    if (matching.length > 0) return matching;
    return activePackages.filter((p) => p.server_region === selectedCard.region);
  }, [activePackages, selectedCard]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!player) {
      onRequireLogin();
      return;
    }
    if (!selectedPackageId) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await onOrderTopup(selectedPackageId, playerUid);
      setSuccessMsg(
        lang === 'bn'
          ? 'টপআপ অর্ডার সফলভাবে জমা হয়েছে! এডমিন ডেলিভারি দিলেই নোটিফিকেশন পাবেন।'
          : 'Top-up order submitted! Delivery will complete shortly.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Top-up failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Topup Hero Promo Banner matching video 00:43 */}
      <section className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-[#2c1205] via-[#170f14] to-[#11131a] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
            <Zap className="w-3.5 h-3.5" />
            <span>INSTANT 5-SECOND DELIVERY</span>
          </div>
          <h2 className="text-lg font-bold text-white">
            {lang === 'bn'
              ? 'সব থেকে কম দামে ডায়মন্ড টপ-আপ করুন মাত্র ৫ সেকেন্ডে'
              : 'Lowest Price Free Fire Diamond Top-Up'}
          </h2>
          <p className="text-xs text-slate-300">
            {lang === 'bn'
              ? 'অটো ওয়ালেট পেমেন্ট · সরাসরি Player UID তে ডায়মন্ড ডেলিভারি'
              : 'Pay directly from your BD FF PLAY wallet balance'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCategory(BD_CARDS[0])}
          className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap self-start sm:self-center"
        >
          {lang === 'bn' ? 'UID টপআপ করুন' : 'Quick UID Topup'}
        </button>
      </section>

      {/* FREE FIRE TOPUP BD SERVER */}
      <section className="space-y-3">
        <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200">
          FREE FIRE TOPUP BD SERVER
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {BD_CARDS.map((card) => (
            <button
              key={card.tag}
              type="button"
              onClick={() => openCategory(card)}
              className="bg-[#101219] hover:bg-[#161924] border border-red-900/45 rounded-2xl p-4 text-center flex flex-col items-center justify-center gap-2.5 transition-colors min-h-[132px]"
            >
              <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-600/20 to-amber-500/15 border border-red-500/35 flex items-center justify-center text-amber-300">
                {card.tag.includes('Voucher') ? (
                  <Ticket className="w-7 h-7" />
                ) : card.tag.includes('Pass') ? (
                  <ShieldCheck className="w-7 h-7" />
                ) : (
                  <Gem className="w-7 h-7" />
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {lang === 'bn' ? card.titleBn : card.titleEn}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {card.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* INDONESIA SERVER */}
      <section className="space-y-3">
        <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200 flex items-center gap-2">
          <Globe2 className="w-3.5 h-3.5 text-red-400" />
          <span>INDONESIA SERVER</span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {ID_CARDS.map((card) => (
            <button
              key={card.tag}
              type="button"
              onClick={() => openCategory(card)}
              className="bg-[#101219] hover:bg-[#161924] border border-red-900/45 rounded-2xl p-4 text-center flex flex-col items-center justify-center gap-2.5 transition-colors min-h-[126px]"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500/20 to-red-600/20 border border-amber-500/35 flex items-center justify-center text-amber-300">
                <Gem className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {lang === 'bn' ? card.titleBn : card.titleEn}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {card.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Package Purchase Modal */}
      {selectedCard && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-4 max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  {lang === 'bn' ? selectedCard.titleBn : selectedCard.titleEn}
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedCard.region === 'BD'
                    ? 'Bangladesh Server'
                    : 'Indonesia Server'}
                  {player
                    ? ` · Wallet: ${(player.topup_balance + player.bdt_balance).toFixed(0)} ৳`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {modalPackages.map((pkg) => {
                const active = selectedPackageId === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedPackageId(pkg.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-red-600/20 border-red-500 text-white'
                        : 'bg-[#08090d] border-[#242937] text-slate-300 hover:border-red-900/60'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">
                      {pkg.name}
                    </div>
                    <div className="text-sm font-bold text-amber-400 mt-1 tabular-nums">
                      {pkg.price} ৳
                    </div>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                {lang === 'bn' ? 'Free Fire Player UID' : 'Free Fire Player UID'}
              </label>
              <input
                type="text"
                value={playerUid}
                onChange={(e) => setPlayerUid(e.target.value)}
                required
                placeholder="1234567890"
                className="w-full bg-[#08090d] border border-[#242937] focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white tabular-nums outline-none"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                {error}
              </p>
            )}
            {successMsg && (
              <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </p>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                className="flex-1 h-11 rounded-xl border border-[#262b3a] text-xs font-semibold text-slate-300"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedPackageId}
                className="flex-1 h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white"
              >
                {submitting
                  ? '...'
                  : lang === 'bn'
                    ? 'অর্ডার কনফার্ম করুন'
                    : 'Buy Now'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
