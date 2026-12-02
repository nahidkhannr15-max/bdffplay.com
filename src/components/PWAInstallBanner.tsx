import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MoreVertical,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'header' | 'row';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Suppress button when already running inside installed standalone app
  if (isInstalled) {
    return null;
  }

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = () => {
    navigator.clipboard
      ?.writeText(window.location.origin)
      .catch(() => undefined);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          className="h-10 px-2.5 sm:px-3 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-xs font-semibold text-red-300 flex items-center gap-1.5 whitespace-nowrap transition-colors"
          title={lang === 'bn' ? 'অ্যাপ ডাউনলোড / ইনস্টল করুন' : 'Download App'}
        >
          <Download className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <span className="hidden xs:inline sm:inline">
            {lang === 'bn' ? 'অ্যাপ ডাউনলোড' : 'Get App'}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full text-left bg-gradient-to-r from-red-950/50 to-[#101219] hover:from-red-950/70 hover:to-[#151822] border border-red-500/40 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                {lang === 'bn'
                  ? 'BD FF PLAY অ্যাপ ডাউনলোড করুন'
                  : 'Download / Install BD FF PLAY App'}
              </div>
              <div className="text-xs text-slate-300">
                {lang === 'bn'
                  ? 'মোবাইলের হোম স্ক্রিনে সরাসরি অ্যাপ হিসেবে ইনস্টল করুন'
                  : 'Install directly to your phone home screen'}
              </div>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-red-600 text-xs font-semibold text-white shrink-0">
            {lang === 'bn' ? 'ইনস্টল' : 'Install'}
          </span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#11131b] border border-[#252a3a] rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {lang === 'bn'
                      ? 'BD FF PLAY অফিসিয়াল অ্যাপ'
                      : 'BD FF PLAY Official App'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'bn'
                      ? 'মোবাইলে দ্রুত ও ফুল-স্ক্রিন অভিজ্ঞতার জন্য ইনস্টল করুন'
                      : 'Install for fast full-screen gameplay'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-slate-400 hover:text-white"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && (
              <a
                href={typeof window !== 'undefined' ? window.location.href : '/'}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? 'ইনস্টল করতে সরাসরি Chrome / ব্রাউজারে ওপেন করুন'
                    : 'Open in Browser Tab to Install'}
                </span>
              </a>
            )}

            {isIOS ? (
              <div className="bg-[#0a0b10] border border-[#232736] rounded-xl p-4 space-y-2.5 text-xs text-slate-200">
                <div className="font-semibold text-red-400">
                  iPhone / iPad (Safari):
                </div>
                <p className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-600/20 text-red-300 flex items-center justify-center text-[11px] font-bold shrink-0">
                    1
                  </span>
                  <span>
                    {lang === 'bn' ? (
                      <>
                        Safari-এর নিচে থাকা{' '}
                        <strong className="inline-flex items-center gap-1 text-white">
                          <Share className="w-3.5 h-3.5" /> Share
                        </strong>{' '}
                        বাটনে ট্যাপ করুন।
                      </>
                    ) : (
                      <>
                        Tap the <strong className="text-white">Share</strong>{' '}
                        button in Safari.
                      </>
                    )}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-600/20 text-red-300 flex items-center justify-center text-[11px] font-bold shrink-0">
                    2
                  </span>
                  <span>
                    {lang === 'bn' ? (
                      <>
                        নিচে স্ক্রল করে{' '}
                        <strong className="text-white">
                          Add to Home Screen
                        </strong>{' '}
                        সিলেক্ট করুন।
                      </>
                    ) : (
                      <>
                        Scroll down and tap{' '}
                        <strong className="text-white">
                          Add to Home Screen
                        </strong>
                        .
                      </>
                    )}
                  </span>
                </p>
              </div>
            ) : (
              <div className="bg-[#0a0b10] border border-[#232736] rounded-xl p-4 space-y-2.5 text-xs text-slate-200">
                <div className="font-semibold text-red-400">
                  Android (Google Chrome):
                </div>
                <p className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-600/20 text-red-300 flex items-center justify-center text-[11px] font-bold shrink-0">
                    1
                  </span>
                  <span>
                    {lang === 'bn' ? (
                      <>
                        অ্যাপটি <strong className="text-white">Chrome</strong>{' '}
                        ব্রাউজারে ওপেন করুন (Messenger/Telegram হলে নিচের কপি
                        লিংক দিয়ে Chrome-এ ওপেন করুন)।
                      </>
                    ) : (
                      <>
                        Open this link in{' '}
                        <strong className="text-white">Google Chrome</strong>.
                      </>
                    )}
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-600/20 text-red-300 flex items-center justify-center text-[11px] font-bold shrink-0">
                    2
                  </span>
                  <span>
                    {lang === 'bn' ? (
                      <>
                        উপরে ডান পাশের{' '}
                        <strong className="inline-flex items-center text-white">
                          <MoreVertical className="w-3.5 h-3.5" /> মেনু
                        </strong>{' '}
                        থেকে{' '}
                        <strong className="text-white">
                          Install app / Add to Home screen
                        </strong>{' '}
                        চাপুন।
                      </>
                    ) : (
                      <>
                        Tap the{' '}
                        <strong className="text-white">⋮ menu</strong> and
                        choose{' '}
                        <strong className="text-white">
                          Install app / Add to Home screen
                        </strong>
                        .
                      </>
                    )}
                  </span>
                </p>
              </div>
            )}

            <div className="bg-[#0a0b10] border border-[#232736] rounded-xl p-3 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-300 truncate font-mono">
                {typeof window !== 'undefined' ? window.location.origin : ''}
              </span>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="px-3 py-1.5 rounded-lg bg-[#191d2b] hover:bg-[#23283a] text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-red-400" />
                    <span>{lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
            >
              {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {lang === 'bn'
          ? 'অফলাইন মোড — সংরক্ষিত ডাটা দেখাচ্ছে'
          : 'Offline Mode — Showing cached data'}
      </span>
    </div>
  );
};
