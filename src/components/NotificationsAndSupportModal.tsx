import React, { useMemo, useState } from 'react';
import { Bell, ExternalLink, Headphones, Send, X } from 'lucide-react';
import type { Language, NotificationRow, PlayerProfile } from '../types';

interface NotificationsModalProps {
  open: boolean;
  notifications: NotificationRow[];
  lang: Language;
  onClose: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  open,
  notifications,
  lang,
  onClose,
}) => {
  const [tab, setTab] = useState<'All' | 'App' | 'Matches' | 'Yours'>('All');

  const filtered = useMemo(() => {
    if (tab === 'All') return notifications;
    return notifications.filter((n) => n.tab_type === tab);
  }, [notifications, tab]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#0d0f14] border border-red-900/50 rounded-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-[#202432] flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-red-400" />
            <span>NOTIFICATIONS</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 border-b border-[#202432] text-xs font-semibold">
          {(['All', 'App', 'Matches', 'Yours'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-3 border-b-2 transition-colors ${
                tab === t
                  ? 'border-red-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto p-4 space-y-3">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              {lang === 'bn'
                ? 'কোনো নোটিফিকেশন নেই।'
                : 'No notifications in this tab.'}
            </p>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="bg-[#11131a] border border-[#222634] rounded-2xl p-4 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-full bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-white truncate">
                      {item.title}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {item.message}
                  </p>
                  <div className="text-[11px] text-slate-500 mt-2 tabular-nums">
                    {new Date(item.created_at).toLocaleString('en-US', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface SupportModalProps {
  open: boolean;
  player: PlayerProfile | null;
  playerToken: string | null;
  supportChannelUrl: string;
  lang: Language;
  onClose: () => void;
}

export const SupportModal: React.FC<SupportModalProps> = ({
  open,
  player,
  playerToken,
  supportChannelUrl,
  lang,
  onClose,
}) => {
  const [name, setName] = useState(player?.username || '');
  const [contact, setContact] = useState(player?.phone || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentOk, setSentOk] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSentOk(false);
    setSending(true);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(playerToken ? { Authorization: `Bearer ${playerToken}` } : {}),
        },
        body: JSON.stringify({
          senderName: name || player?.username || 'Player',
          contact: contact || player?.phone || '-',
          message,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErr(json.error || 'Failed to send message.');
        return;
      }
      setMessage('');
      setSentOk(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#11131a] border border-red-900/50 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Headphones className="w-5 h-5 text-red-400" />
            <h3 className="text-base font-bold text-white">Customer Support</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <a
          href={supportChannelUrl}
          target="_blank"
          rel="noreferrer"
          className="w-full rounded-xl bg-[#08090d] hover:bg-[#151822] border border-[#242937] p-3.5 flex items-center justify-between text-xs font-semibold text-white transition-colors"
        >
          <span>
            {lang === 'bn'
              ? 'অফিসিয়াল টেলিগ্রাম সাপোর্ট চ্যানেল'
              : 'Official Telegram Support Channel'}
          </span>
          <ExternalLink className="w-4 h-4 text-red-400" />
        </a>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name / IGN"
              className="bg-[#08090d] border border-[#242937] rounded-xl px-3 py-2 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Phone / Telegram"
              className="bg-[#08090d] border border-[#242937] rounded-xl px-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            placeholder={
              lang === 'bn'
                ? 'আপনার ম্যাচ আইডি বা সমস্যা বিস্তারিত লিখুন...'
                : 'Describe your match ID, deposit TrxID, or issue...'
            }
            className="w-full bg-[#08090d] border border-[#242937] focus:border-red-500 rounded-xl p-3 text-xs text-white outline-none resize-none"
          />
          {err && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
              {err}
            </p>
          )}
          {sentOk && (
            <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
              {lang === 'bn'
                ? 'আপনার মেসেজ পাঠানো হয়েছে! এডমিন উত্তর দিলে Notifications > Yours-এ পাবেন।'
                : 'Support message sent! Admin reply will appear in Notifications.'}
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            className="w-full h-10 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center justify-center gap-2"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? '...' : 'Send Message'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
