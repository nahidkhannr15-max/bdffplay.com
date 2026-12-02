import React, { useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import type { Language, PlayerProfile } from '../types';

interface PlayerAuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  lang: Language;
  onClose: () => void;
  onAuthenticated: (token: string, player: PlayerProfile) => void;
  onAdminAuthenticated?: (token: string) => void;
}

export const PlayerAuthModal: React.FC<PlayerAuthModalProps> = ({
  open,
  initialMode = 'login',
  lang,
  onClose,
  onAuthenticated,
  onAdminAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [ffUid, setFfUid] = useState('');
  const [ffIgn, setFfIgn] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint =
        mode === 'register' ? '/api/player/register' : '/api/player/login';
      const payload =
        mode === 'register'
          ? { username, phone, password, ffUid, ffIgn }
          : { identifier, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        role?: 'admin' | 'player';
        token?: string;
        player?: PlayerProfile;
        error?: string;
      };
      if (res.ok && json.role === 'admin' && json.token) {
        setPassword('');
        setIdentifier('');
        onAdminAuthenticated?.(json.token);
        onClose();
        return;
      }
      if (!res.ok || !json.token || !json.player) {
        setError(json.error || 'Authentication failed.');
        return;
      }
      setPassword('');
      onAuthenticated(json.token, json.player);
      onClose();
    } catch {
      setError('Server connection failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#11131a] border border-red-900/40 rounded-2xl p-6 space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <img
            src="/assets/brand/logo.jpg"
            alt="BD FF PLAY"
            className="w-11 h-11 rounded-xl object-cover border border-red-500/50 shrink-0 bg-[#0d1017]"
          />
          <div>
            <h2 className="text-base font-bold text-white">BD FF PLAY</h2>
            <p className="text-xs text-slate-400">
              {mode === 'login'
                ? lang === 'bn'
                  ? 'আপনার একাউন্টে লগইন করুন'
                  : 'Sign in to your player account'
                : lang === 'bn'
                  ? 'নতুন খেলোয়াড় একাউন্ট তৈরি করুন'
                  : 'Create your player account'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#08090d] border border-[#222633] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'login'
                ? 'bg-red-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? 'লগইন' : 'Login'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'register'
                ? 'bg-red-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? 'রেজিস্টার' : 'Register'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'login' ? (
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {lang === 'bn' ? 'ইউজারনেম বা মোবাইল নাম্বার' : 'Username or Phone'}
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="mdzim120k / 017XXXXXXXX"
                required
                className="w-full bg-[#08090d] border border-[#242936] focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {lang === 'bn' ? 'ইউজারনেম' : 'Username'}
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="player123"
                    required
                    className="w-full bg-[#08090d] border border-[#242936] focus:border-red-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {lang === 'bn' ? 'মোবাইল নাম্বার' : 'Phone'}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    required
                    className="w-full bg-[#08090d] border border-[#242936] focus:border-red-500 rounded-xl px-3 py-2.5 text-sm text-white tabular-nums outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {lang === 'bn' ? 'Free Fire নাম (ঐচ্ছিক)' : 'FF Name (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={ffIgn}
                    onChange={(e) => setFfIgn(e.target.value)}
                    placeholder="BDxKING"
                    className="w-full bg-[#08090d] border border-[#242936] focus:border-red-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {lang === 'bn' ? 'Free Fire UID (ঐচ্ছিক)' : 'FF UID (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={ffUid}
                    onChange={(e) => setFfUid(e.target.value)}
                    placeholder="1234567890"
                    className="w-full bg-[#08090d] border border-[#242936] focus:border-red-500 rounded-xl px-3 py-2.5 text-sm text-white font-mono tabular-nums outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs text-slate-300 mb-1">
              {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                required
                className="w-full bg-[#08090d] border border-[#242936] focus:border-red-500 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-white outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
              >
                {showPass ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold text-sm transition-colors"
          >
            {submitting
              ? '...'
              : mode === 'login'
                ? lang === 'bn'
                  ? 'লগইন করুন'
                  : 'Sign In'
                : lang === 'bn'
                  ? 'একাউন্ট তৈরি করুন'
                  : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
