import React, { useState } from 'react';
import {
  Activity,
  BellRing,
  Bot,
  ExternalLink,
  Eye,
  EyeOff,
  Power,
  Terminal,
  Unplug,
} from 'lucide-react';
import type { AdminNotifyConfig, BotStatus, Language } from '../types';
import { translations } from '../i18n/translations';

interface BotControlPanelProps {
  botStatus: BotStatus;
  adminNotify: AdminNotifyConfig;
  lang: Language;
  onConnectBot: (token: string) => Promise<void>;
  onTogglePower: (enabled: boolean) => Promise<void>;
  onDisconnectBot: () => Promise<void>;
  onSaveAdminNotify: (chatId: string, enabled: boolean) => Promise<void>;
}

export const BotControlPanel: React.FC<BotControlPanelProps> = ({
  botStatus,
  adminNotify,
  lang,
  onConnectBot,
  onTogglePower,
  onDisconnectBot,
  onSaveAdminNotify,
}) => {
  const t = translations[lang];
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alertChatId, setAlertChatId] = useState(adminNotify.chatId);
  const [alertEnabled, setAlertEnabled] = useState(adminNotify.enabled);
  const [savingAlert, setSavingAlert] = useState(false);
  const [alertSavedMsg, setAlertSavedMsg] = useState<string | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);

  const handleSaveAlerts = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertError(null);
    setAlertSavedMsg(null);
    setSavingAlert(true);
    try {
      await onSaveAdminNotify(alertChatId.trim(), alertEnabled);
      setAlertSavedMsg(t.bot.alertSaved);
    } catch (err) {
      setAlertError(
        err instanceof Error ? err.message : 'Failed to save alert settings.'
      );
    } finally {
      setSavingAlert(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setError(null);
    setBusy(true);
    try {
      await onConnectBot(tokenInput.trim());
      setTokenInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePower = async (enabled: boolean) => {
    setError(null);
    setBusy(true);
    try {
      await onTogglePower(enabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Power toggle failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    setBusy(true);
    try {
      await onDisconnectBot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disconnect failed.');
    } finally {
      setBusy(false);
    }
  };

  const commands = [
    { cmd: '/start', desc: 'Main menu & reply keyboard' },
    { cmd: '/topup', desc: 'Open 2-column Free Fire diamond grid' },
    { cmd: '/deposit', desc: 'Deposit via bKash / Nagad' },
    { cmd: '/balance', desc: 'Check wallet balance & stats' },
    { cmd: '/orders', desc: 'View recent diamond orders' },
    { cmd: '/myid', desc: 'Get your Telegram Chat ID for alerts' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Connection & ON/OFF Column */}
      <section className="lg:col-span-6 space-y-4">
        <div className="bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-orange-400" />
                <h2 className="text-sm font-semibold text-slate-100">
                  {t.bot.controlTitle}
                </h2>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {t.bot.controlSubtitle}
              </p>
            </div>

            <div className="text-right shrink-0">
              <div
                className={`text-xs font-semibold ${
                  botStatus.pollingActive
                    ? 'text-emerald-400'
                    : botStatus.connected
                      ? 'text-amber-400'
                      : 'text-slate-500'
                }`}
              >
                {botStatus.pollingActive
                  ? t.botPower.active
                  : botStatus.connected
                    ? t.botPower.paused
                    : t.botPower.unlinked}
              </div>
            </div>
          </div>

          {botStatus.connected && botStatus.botUsername ? (
            <div className="bg-[#0b0e14] border border-[#232a38] rounded-lg p-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-400">
                    {t.bot.connectedAs}
                  </div>
                  <div className="text-sm font-semibold text-slate-100 mt-0.5">
                    {botStatus.botFirstName || botStatus.botUsername}{' '}
                    <span className="font-mono text-orange-400">
                      @{botStatus.botUsername}
                    </span>
                  </div>
                </div>
                <a
                  href={`https://t.me/${botStatus.botUsername}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-400 hover:text-orange-300 whitespace-nowrap"
                >
                  <span>{t.bot.openBot}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#232a38]">
                {botStatus.pollingActive ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePower(false)}
                    className="flex-1 bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/35 text-rose-300 text-xs font-medium py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{t.bot.turnOffBtn}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePower(true)}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{t.bot.turnOnBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDisconnect}
                  className="bg-[#191f2c] hover:bg-[#232a38] border border-[#2d3648] text-slate-300 text-xs font-medium py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>{t.bot.disconnectBtn}</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConnect} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t.bot.tokenLabel}
                </label>
                <div className="relative">
                  <input
                    type={showToken ? 'text' : 'password'}
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder={t.bot.tokenPlaceholder}
                    className="w-full bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg px-3.5 py-2.5 pr-10 text-xs font-mono text-slate-100 placeholder-slate-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
                    aria-label="Toggle token visibility"
                  >
                    {showToken ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || !tokenInput.trim()}
                className="w-full bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs font-medium py-2.5 rounded-lg transition-colors"
              >
                {busy ? t.common.loading : t.bot.connectBtn}
              </button>
            </form>
          )}

          {(error || botStatus.lastError) && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {error || botStatus.lastError}
            </p>
          )}

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {t.bot.tokenHelp}
          </p>
        </div>

        {/* Admin Telegram Alerts (TrxID & Order UID) */}
        <form
          onSubmit={handleSaveAlerts}
          className="bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-4"
        >
          <div>
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-orange-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                {t.bot.alertTitle}
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {t.bot.alertSubtitle}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t.bot.alertChatIdLabel}
            </label>
            <input
              type="text"
              value={alertChatId}
              onChange={(e) => setAlertChatId(e.target.value)}
              placeholder={t.bot.alertChatIdPlaceholder}
              className="w-full bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg px-3.5 py-2 text-xs font-mono text-slate-100 placeholder-slate-500 tabular-nums outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={alertEnabled}
              onChange={(e) => setAlertEnabled(e.target.checked)}
              className="accent-orange-500 w-4 h-4 rounded"
            />
            <span>{t.bot.alertEnableLabel}</span>
          </label>

          {alertSavedMsg && (
            <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2">
              {alertSavedMsg}
            </p>
          )}
          {alertError && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {alertError}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {t.bot.alertMyIdHint}
            </p>
            <button
              type="submit"
              disabled={savingAlert}
              className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs font-medium whitespace-nowrap transition-colors shrink-0"
            >
              {savingAlert ? t.common.loading : t.bot.alertSaveBtn}
            </button>
          </div>
        </form>

        {/* Commands reference */}
        <div className="bg-[#131720] border border-[#232a38] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Terminal className="w-4 h-4 text-slate-400" />
            <h3 className="text-xs font-semibold text-slate-200">
              {t.bot.commandsTitle}
            </h3>
          </div>
          <div className="divide-y divide-[#232a38]/70 text-xs">
            {commands.map((item) => (
              <div
                key={item.cmd}
                className="py-2 flex items-center justify-between gap-4"
              >
                <span className="font-mono text-orange-400">{item.cmd}</span>
                <span className="text-slate-400 text-right">{item.desc}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Activity Feed */}
      <section className="lg:col-span-6 bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[#232a38] flex items-center gap-2">
          <Activity className="w-4 h-4 text-orange-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            {t.bot.activityTitle}
          </h2>
        </div>

        <div className="divide-y divide-[#232a38]/70 max-h-[520px] overflow-y-auto">
          {botStatus.activityLog.length === 0 ? (
            <div className="py-12 px-5 text-center text-xs text-slate-500">
              {t.bot.noActivity}
            </div>
          ) : (
            botStatus.activityLog.map((entry) => (
              <div key={entry.id} className="px-5 py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-100">
                    {entry.action}{' '}
                    <span className="text-orange-400 font-mono">
                      {entry.userLabel}
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {new Date(entry.timestamp).toLocaleTimeString(
                      lang === 'bn' ? 'bn-BD' : 'en-US',
                      { hour: '2-digit', minute: '2-digit', second: '2-digit' }
                    )}
                  </span>
                </div>
                <p className="text-slate-400 mt-1 break-words">{entry.detail}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
