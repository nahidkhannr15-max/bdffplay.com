import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Check,
  Copy,
  Gamepad2,
  Gem,
  MessageSquare,
  Trophy,
  User,
  Wallet,
} from 'lucide-react';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DiamondTopupView } from './components/DiamondTopupView';
import {
  NotificationsModal,
  SupportModal,
} from './components/NotificationsAndSupportModal';
import { PlayArenaView } from './components/PlayArenaView';
import { PlayerAuthModal } from './components/PlayerAuthModal';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallBanner';
import { ProfileAndWalletView } from './components/ProfileAndWalletView';
import { MyMatchesView, ResultsView } from './components/ResultsAndMyMatchesView';
import type {
  AdminDashboardPayload,
  AppBootstrapPayload,
  AuthStatus,
  JoinedMatch,
  Language,
  MainAppTab,
  PlayerProfile,
} from './types';

export function App() {
  const [lang, setLang] = useState<Language>('bn');
  const [mode, setMode] = useState<'app' | 'admin'>(() =>
    window.location.hash === '#/admin' || window.location.pathname === '/admin'
      ? 'admin'
      : 'app'
  );
  const [activeTab, setActiveTab] = useState<MainAppTab>('play');

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#/admin' || window.location.pathname === '/admin') {
        setMode('admin');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const origin = window.location.origin;
    const isLocal =
      origin.includes('localhost') || origin.includes('127.0.0.1');
    const resolvedUrl = isLocal
      ? 'https://bdffplay.com/'
      : `${origin}${window.location.pathname}`;
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) canonicalEl.setAttribute('href', resolvedUrl);
    const ogUrlEl = document.querySelector('meta[property="og:url"]');
    if (ogUrlEl) ogUrlEl.setAttribute('content', resolvedUrl);
    const robotsEl = document.querySelector('meta[name="robots"]');
    if (robotsEl) {
      robotsEl.setAttribute(
        'content',
        mode === 'admin'
          ? 'noindex, nofollow'
          : 'index, follow, max-image-preview:large'
      );
    }
  }, [mode]);

  // Player state (Bearer token kept strictly in React memory)
  const [playerToken, setPlayerToken] = useState<string | null>(null);
  const [bootstrap, setBootstrap] = useState<AppBootstrapPayload | null>(null);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [myMatches, setMyMatches] = useState<JoinedMatch[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [crestTaps, setCrestTaps] = useState(0);

  // Admin state (Bearer token kept strictly in React memory)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthStatus, setAdminAuthStatus] = useState<AuthStatus | null>(
    null
  );
  const [adminDashboard, setAdminDashboard] =
    useState<AdminDashboardPayload | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/app/bootstrap', {
        cache: 'no-store',
        headers: playerToken
          ? { Authorization: `Bearer ${playerToken}` }
          : undefined,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as Partial<AppBootstrapPayload>;
      if (!data || !Array.isArray(data.tournaments)) {
        throw new Error('Invalid bootstrap payload');
      }
      setBootstrap({
        player: data.player ?? null,
        tournaments: data.tournaments ?? [],
        packages: Array.isArray(data.packages) ? data.packages : [],
        paymentMethods: Array.isArray(data.paymentMethods)
          ? data.paymentMethods
          : [],
        notifications: Array.isArray(data.notifications)
          ? data.notifications
          : [],
        leaderboard: Array.isArray(data.leaderboard) ? data.leaderboard : [],
        supportChannelUrl:
          typeof data.supportChannelUrl === 'string'
            ? data.supportChannelUrl
            : 'https://t.me/bdffplay_official',
      });
      setBootstrapError(null);
    } catch {
      setBootstrapError('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে।');
    }
  }, [playerToken]);

  const loadMyMatches = useCallback(async () => {
    if (!playerToken) {
      setMyMatches([]);
      return;
    }
    try {
      const res = await fetch('/api/player/my-matches', {
        headers: { Authorization: `Bearer ${playerToken}` },
      });
      if (res.status === 401) {
        setPlayerToken(null);
        setMyMatches([]);
        return;
      }
      const data = (await res.json()) as { matches?: JoinedMatch[] };
      setMyMatches(data.matches || []);
    } catch {
      // ignore
    }
  }, [playerToken]);

  useEffect(() => {
    loadBootstrap();
    loadMyMatches();
  }, [loadBootstrap, loadMyMatches]);

  useEffect(() => {
    if (bootstrap || mode === 'admin') return;
    const retryId = window.setInterval(() => {
      loadBootstrap();
    }, 4000);
    return () => window.clearInterval(retryId);
  }, [bootstrap, mode, loadBootstrap]);

  // Admin Auth & Dashboard polling when in admin mode
  const loadAdminAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status');
      const data = (await res.json()) as AuthStatus;
      setAdminAuthStatus(data);
    } catch {
      setAdminAuthStatus({
        hasEnvPasscode: false,
        needsSetup: false,
        authenticated: false,
      });
    }
  }, []);

  useEffect(() => {
    if (mode === 'admin') {
      loadAdminAuthStatus();
    }
  }, [mode, loadAdminAuthStatus]);

  const adminAuthedFetch = useCallback(
    async <T,>(url: string, init?: RequestInit): Promise<T> => {
      if (!adminToken) {
        throw new Error('Admin authentication required.');
      }
      const res = await fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          ...(init?.headers || {}),
        },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAdminDashboard(null);
        loadAdminAuthStatus();
        throw new Error('Admin session expired. Please sign in again.');
      }
      const json = (await res.json()) as T & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `Request failed (${res.status})`);
      }
      return json;
    },
    [adminToken, loadAdminAuthStatus]
  );

  const loadAdminDashboard = useCallback(
    async (silent = false) => {
      if (!adminToken) return;
      if (!silent) setLoadingAdmin(true);
      try {
        const data = await adminAuthedFetch<AdminDashboardPayload>(
          '/api/admin/dashboard'
        );
        setAdminDashboard(data);
      } finally {
        if (!silent) setLoadingAdmin(false);
      }
    },
    [adminToken, adminAuthedFetch]
  );

  useEffect(() => {
    if (mode !== 'admin' || !adminToken) return;
    loadAdminDashboard(false);
    const id = window.setInterval(() => {
      loadAdminDashboard(true);
    }, 5000);
    return () => window.clearInterval(id);
  }, [mode, adminToken, loadAdminDashboard]);

  // Player actions
  const handleJoinMatch = async (
    tournamentId: number,
    inGameName: string,
    playerUid: string
  ) => {
    if (!playerToken) {
      setAuthModalOpen(true);
      return;
    }
    const res = await fetch(`/api/tournaments/${tournamentId}/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${playerToken}`,
      },
      body: JSON.stringify({ inGameName, playerUid }),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      player?: PlayerProfile;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(json.error || 'Failed to join match.');
    }
    await loadBootstrap();
    await loadMyMatches();
    showToast(
      lang === 'bn'
        ? 'ম্যাচে সফলভাবে জয়েন হয়েছে!'
        : 'Successfully joined match!'
    );
  };

  const handleOrderTopup = async (packageId: number, playerUid: string) => {
    if (!playerToken) {
      setAuthModalOpen(true);
      return;
    }
    const res = await fetch('/api/player/topup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${playerToken}`,
      },
      body: JSON.stringify({ packageId, playerUid }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      throw new Error(json.error || 'Failed to submit top-up.');
    }
    await loadBootstrap();
  };

  // ==========================================================
  // Render Admin Mode
  // ==========================================================
  if (mode === 'admin') {
    if (!adminToken) {
      if (!adminAuthStatus) {
        return (
          <div className="min-h-screen bg-[#0b0e14] text-slate-400 flex items-center justify-center text-xs">
            Checking admin session...
          </div>
        );
      }
      return (
        <AdminAuthGate
          authStatus={adminAuthStatus}
          lang={lang}
          onLangChange={setLang}
          onAuthenticated={(tok) => setAdminToken(tok)}
          onBackToApp={() => {
            setMode('app');
            loadBootstrap();
          }}
        />
      );
    }

    if (!adminDashboard) {
      return (
        <div className="min-h-screen bg-[#0b0e14] text-slate-400 flex items-center justify-center text-xs">
          Loading BD FF PLAY Admin Console...
        </div>
      );
    }

    return (
      <AdminDashboardView
        dashboard={adminDashboard}
        lang={lang}
        loading={loadingAdmin}
        onLangChange={setLang}
        onRefresh={() => loadAdminDashboard(false)}
        onBackToApp={() => {
          setMode('app');
          loadBootstrap();
          loadMyMatches();
        }}
        onSignOut={() => {
          setAdminToken(null);
          setAdminDashboard(null);
          loadAdminAuthStatus();
        }}
        authedFetch={adminAuthedFetch}
      />
    );
  }

  // ==========================================================
  // Render BD FF PLAY Player App
  // ==========================================================
  const player = bootstrap?.player ?? null;
  const totalBalance = player
    ? player.bdt_balance + player.topup_balance
    : 0;
  const notifications = bootstrap?.notifications ?? [];

  const navItems: Array<{
    id: MainAppTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'topup',
      label: 'Diamond Topup',
      icon: <Gem className="w-5 h-5" />,
    },
    {
      id: 'results',
      label: 'Results',
      icon: <BarChart3 className="w-5 h-5" />,
    },
    {
      id: 'play',
      label: 'Play',
      icon: <Gamepad2 className="w-5 h-5" />,
    },
    {
      id: 'my-matches',
      label: 'My Matches',
      icon: <Trophy className="w-5 h-5" />,
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: <User className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#07080c] text-slate-100 flex flex-col pb-20 md:pb-6">
      {/* Top Bar: Mobile Identity Header + Desktop 3-Zone Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#1d202b] bg-[#0a0b10]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Player crest / Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/brand/logo.jpg"
              alt="BD FF PLAY"
              onClick={() => {
                const next = crestTaps + 1;
                if (next >= 5) {
                  setCrestTaps(0);
                  setMode('admin');
                } else {
                  setCrestTaps(next);
                  window.setTimeout(() => setCrestTaps(0), 2500);
                }
              }}
              className="w-10 h-10 rounded-full object-cover border border-red-500/60 shrink-0 bg-[#0d1017] cursor-pointer select-none"
            />

            {player ? (
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase leading-none">
                  BD FF PLAY · WELCOME BACK
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-xs sm:text-sm font-bold text-white truncate tabular-nums">
                    BFP ID: {player.bfp_id}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard
                        ?.writeText(player.bfp_id)
                        .catch(() => undefined);
                      showToast('BFP ID copied to clipboard');
                    }}
                    className="text-slate-400 hover:text-white p-0.5"
                    aria-label="Copy BFP ID"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-slate-400 truncate leading-none mt-0.5">
                  {player.username}
                </div>
              </div>
            ) : (
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap">
                  BD FF PLAY
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {lang === 'bn'
                    ? 'ফ্রি ফায়ার টুর্নামেন্ট ও ডায়মন্ড'
                    : 'Free Fire Tournament Arena'}
                </div>
              </div>
            )}
          </div>

          {/* Desktop Center Nav */}
          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-2 border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === item.id
                    ? 'border-red-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right: Install App, Bell, Wallet, Lang & Admin/Auth */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} variant="header" />
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative w-10 h-10 rounded-xl bg-[#12141c] border border-[#242836] flex items-center justify-center text-slate-200 hover:border-red-500/40"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                  {notifications.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!player) setAuthModalOpen(true);
                else setActiveTab('profile');
              }}
              className="h-10 px-3 rounded-xl bg-[#12141c] border border-red-900/50 text-xs font-bold text-white flex items-center gap-1.5 tabular-nums whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5 text-red-400" />
              <span>৳{totalBalance.toFixed(0)}</span>
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              className="hidden sm:inline-flex h-10 px-2.5 rounded-xl bg-[#12141c] border border-[#242836] text-xs font-medium text-slate-300 items-center"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>

            {!player && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="h-10 px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white whitespace-nowrap"
              >
                {lang === 'bn' ? 'লগইন' : 'Login'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5">
        {!bootstrap ? (
          <div className="py-20 text-center space-y-4">
            <img
              src="/assets/brand/logo.jpg"
              alt="BD FF PLAY"
              className="w-16 h-16 rounded-2xl mx-auto object-cover border border-red-500/40"
            />
            <div className="text-xs text-slate-300">
              {bootstrapError || 'Loading BD FF PLAY...'}
            </div>
            {bootstrapError && (
              <button
                type="button"
                onClick={() => {
                  setBootstrapError(null);
                  loadBootstrap();
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
              >
                {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
              </button>
            )}
          </div>
        ) : (
          <>
            {activeTab === 'play' && (
              <PlayArenaView
                tournaments={bootstrap.tournaments}
                player={player}
                supportChannelUrl={bootstrap.supportChannelUrl}
                lang={lang}
                onOpenSupport={() => setSupportOpen(true)}
                onRequireLogin={() => setAuthModalOpen(true)}
                onJoinMatch={handleJoinMatch}
              />
            )}

            {activeTab === 'topup' && (
              <DiamondTopupView
                packages={bootstrap.packages}
                player={player}
                lang={lang}
                onRequireLogin={() => setAuthModalOpen(true)}
                onOrderTopup={handleOrderTopup}
              />
            )}

            {activeTab === 'results' && (
              <ResultsView
                tournaments={bootstrap.tournaments}
                lang={lang}
              />
            )}

            {activeTab === 'my-matches' && (
              <MyMatchesView
                player={player}
                matches={myMatches}
                lang={lang}
                onGoToPlay={() => setActiveTab('play')}
                onRequireLogin={() => setAuthModalOpen(true)}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileAndWalletView
                player={player}
                paymentMethods={bootstrap.paymentMethods}
                leaderboard={bootstrap.leaderboard}
                lang={lang}
                playerToken={playerToken}
                onRequireLogin={() => setAuthModalOpen(true)}
                onLogout={() => {
                  setPlayerToken(null);
                  setMyMatches([]);
                  loadBootstrap();
                }}
                onOpenAdminPanel={() => setMode('admin')}
                onRefreshBootstrap={loadBootstrap}
                onPlayerUpdated={(updated) => {
                  setBootstrap((prev) =>
                    prev ? { ...prev, player: updated } : prev
                  );
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Floating Support Chat Bubble matching video 00:00 */}
      <button
        type="button"
        onClick={() => setSupportOpen(true)}
        aria-label="Customer Support Chat"
        className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-30 w-12 h-12 rounded-2xl bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-950/60 flex items-center justify-center transition-transform active:scale-95"
      >
        <MessageSquare className="w-5 h-5" />
      </button>

      {/* Mobile 5-Tab Bottom Navigation Bar matching video */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0a0b10]/95 backdrop-blur-md border-t border-[#1e222f] pb-safe">
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors min-h-[44px] ${
                  active ? 'text-red-500' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-3 right-3 h-0.5 bg-red-500 rounded-full" />
                )}
                {item.icon}
                <span className="truncate max-w-[68px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <PlayerAuthModal
        open={authModalOpen}
        lang={lang}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(tok, p) => {
          setPlayerToken(tok);
          setBootstrap((prev) => (prev ? { ...prev, player: p } : prev));
        }}
        onAdminAuthenticated={(tok) => {
          setAdminToken(tok);
          setMode('admin');
        }}
      />

      <NotificationsModal
        open={notificationsOpen}
        notifications={notifications}
        lang={lang}
        onClose={() => setNotificationsOpen(false)}
      />

      <SupportModal
        open={supportOpen}
        player={player}
        playerToken={playerToken}
        supportChannelUrl={
          bootstrap?.supportChannelUrl || 'https://t.me/bdffplay_official'
        }
        lang={lang}
        onClose={() => setSupportOpen(false)}
      />

      <OfflineIndicator lang={lang} />

      {/* Clipboard / Action Toast */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 bg-[#151822] border border-[#2a3040] rounded-xl px-4 py-2.5 text-xs font-medium text-white flex items-center gap-2 shadow-xl">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}

export default App;
