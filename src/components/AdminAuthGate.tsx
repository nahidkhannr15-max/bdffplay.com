import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, User } from 'lucide-react';
import type { AuthStatus, Language } from '../types';

interface AdminAuthGateProps {
  authStatus: AuthStatus;
  lang: Language;
  onLangChange: (lang: Language) => void;
  onAuthenticated: (token: string) => void;
  onBackToApp?: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  authStatus,
  lang,
  onLangChange,
  onAuthenticated,
  onBackToApp,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUser = username.trim();
    const cleanPass = password.trim();
    if (!cleanUser || !cleanPass) {
      setError(
        lang === 'bn'
          ? 'এডমিন নাম এবং পাসওয়ার্ড উভয়ই দিন।'
          : 'Please enter both admin name and password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password: cleanPass }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setError(
          data.error ||
            (lang === 'bn'
              ? 'এডমিন নাম অথবা পাসওয়ার্ড সঠিক নয়।'
              : 'Invalid admin credentials.')
        );
        return;
      }
      onAuthenticated(data.token);
    } catch {
      setError(
        lang === 'bn'
          ? 'সার্ভারে কানেক্ট করতে সমস্যা হয়েছে।'
          : 'Network error while contacting server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080c] text-slate-100 flex flex-col">
      <header className="border-b border-[#232a38] bg-[#101219]/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/brand/logo.jpg"
              alt="BD FF PLAY"
              className="w-8 h-8 rounded-full object-cover border border-red-500/50 bg-[#0d1017]"
            />
            <span className="font-semibold tracking-tight text-sm text-slate-100 whitespace-nowrap">
              BD FF PLAY Admin
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onBackToApp && (
              <button
                type="button"
                onClick={onBackToApp}
                className="px-3 py-1 rounded-md border border-[#232a38] text-xs text-slate-300 hover:bg-[#191f2c] whitespace-nowrap"
              >
                {lang === 'bn' ? 'অ্যাপে ফিরুন' : 'Back to App'}
              </button>
            )}
            <div className="flex items-center border border-[#232a38] rounded-md overflow-hidden bg-[#0b0e14]">
              <button
                type="button"
                onClick={() => onLangChange('bn')}
                className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-[#191f2c] text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onLangChange('en')}
                className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-[#191f2c] text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-[#11131b] border border-[#252a3a] rounded-2xl p-6 sm:p-7 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                {lang === 'bn'
                  ? 'এডমিন প্যানেল লগইন'
                  : 'Admin Panel Sign In'}
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {lang === 'bn'
                  ? 'ডিপোজিট TrxID, উত্তোলন নাম্বার ও ম্যাচ নিয়ন্ত্রণ করতে লগইন করুন'
                  : 'Sign in to manage deposits, withdrawals, and tournaments'}
              </p>
            </div>
          </div>

          {authStatus.hasEnvPasscode && (
            <p className="text-xs text-emerald-400/90 mb-4 border-t border-[#232a38] pt-3">
              Server environment override is active.
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 mt-5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {lang === 'bn'
                  ? 'এডমিন নাম (Admin Name)'
                  : 'Admin Name / Username'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'আপনার এডমিন নাম লিখুন'
                      : 'Enter admin username'
                  }
                  autoFocus
                  autoComplete="username"
                  className="w-full bg-[#080a0f] border border-[#232a38] focus:border-red-500/70 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {lang === 'bn' ? 'পাসওয়ার্ড (Password)' : 'Password'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'এডমিন পাসওয়ার্ড লিখুন'
                      : 'Enter admin password'
                  }
                  autoComplete="current-password"
                  className="w-full bg-[#080a0f] border border-[#232a38] focus:border-red-500/70 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold text-sm py-3 rounded-xl transition-colors whitespace-nowrap"
            >
              {submitting
                ? lang === 'bn'
                  ? 'যাচাই করা হচ্ছে...'
                  : 'Signing in...'
                : lang === 'bn'
                  ? 'এডমিন প্যানেলে প্রবেশ করুন'
                  : 'Unlock Admin Panel'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
