import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gem,
  RotateCcw,
  Search,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  AdminNotifyConfig,
  DashboardStats,
  DepositRow,
  Language,
  OrderRow,
} from '../types';
import { translations } from '../i18n/translations';

interface OrdersAndDepositsPanelProps {
  stats: DashboardStats;
  orders: OrderRow[];
  deposits: DepositRow[];
  adminNotify: AdminNotifyConfig;
  lang: Language;
  onOpenBotTab: () => void;
  onResolveOrder: (
    orderId: number,
    decision: 'completed' | 'refunded',
    note?: string
  ) => Promise<void>;
  onResolveDeposit: (
    depositId: number,
    decision: 'approved' | 'rejected',
    note?: string
  ) => Promise<void>;
}

type OrderFilter = 'all' | 'pending' | 'completed' | 'refunded';
type DepositFilter = 'all' | 'pending' | 'approved' | 'rejected';

export const OrdersAndDepositsPanel: React.FC<OrdersAndDepositsPanelProps> = ({
  stats,
  orders,
  deposits,
  adminNotify,
  lang,
  onOpenBotTab,
  onResolveOrder,
  onResolveDeposit,
}) => {
  const t = translations[lang];
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [depositFilter, setDepositFilter] = useState<DepositFilter>('all');
  const [orderQuery, setOrderQuery] = useState('');
  const [depositQuery, setDepositQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<{
    kind: 'order' | 'deposit';
    id: number;
    decision: 'refunded' | 'rejected';
    label: string;
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        o.player_uid.toLowerCase().includes(q) ||
        o.package_name.toLowerCase().includes(q) ||
        (o.first_name || '').toLowerCase().includes(q) ||
        (o.username || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderQuery]);

  const filteredDeposits = useMemo(() => {
    const q = depositQuery.trim().toLowerCase();
    return deposits.filter((d) => {
      if (depositFilter !== 'all' && d.status !== depositFilter) return false;
      if (!q) return true;
      return (
        d.deposit_code.toLowerCase().includes(q) ||
        d.trx_id.toLowerCase().includes(q) ||
        d.sender_number.toLowerCase().includes(q) ||
        d.method_name.toLowerCase().includes(q) ||
        (d.first_name || '').toLowerCase().includes(q) ||
        (d.username || '').toLowerCase().includes(q)
      );
    });
  }, [deposits, depositFilter, depositQuery]);

  const handleCopyValue = (key: string, value: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => undefined);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  };

  const triggerOrderAction = async (
    id: number,
    decision: 'completed' | 'refunded',
    note?: string
  ) => {
    setBusyKey(`order-${id}`);
    try {
      await onResolveOrder(id, decision, note);
    } finally {
      setBusyKey(null);
    }
  };

  const triggerDepositAction = async (
    id: number,
    decision: 'approved' | 'rejected',
    note?: string
  ) => {
    setBusyKey(`dep-${id}`);
    try {
      await onResolveDeposit(id, decision, note);
    } finally {
      setBusyKey(null);
    }
  };

  const confirmModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;
    const target = pendingAction;
    const note = noteInput.trim() || undefined;
    setPendingAction(null);
    setNoteInput('');
    if (target.kind === 'order') {
      await triggerOrderAction(target.id, 'refunded', note);
    } else {
      await triggerDepositAction(target.id, 'rejected', note);
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      {(!adminNotify.chatId || !adminNotify.enabled) && (
        <div className="bg-[#131720] border border-orange-500/35 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-200">
            <BellRing className="w-4 h-4 text-orange-400 shrink-0" />
            <span>{t.operations.alertBannerUnset}</span>
          </div>
          <button
            type="button"
            onClick={onOpenBotTab}
            className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-medium whitespace-nowrap self-start sm:self-auto transition-colors"
          >
            {t.operations.alertBannerBtn}
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#131720] border border-[#232a38] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t.kpi.pendingOrders}</span>
            <Gem className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-100 tabular-nums">
              {stats.pendingOrdersAmount.toLocaleString()} ৳
            </span>
          </div>
          <p className="mt-1 text-xs text-amber-400/90 tabular-nums">
            {stats.pendingOrdersCount} {t.kpi.ordersSuffix}
          </p>
        </div>

        <div className="bg-[#131720] border border-[#232a38] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t.kpi.pendingDeposits}</span>
            <Wallet className="w-4 h-4 text-orange-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-100 tabular-nums">
              {stats.pendingDepositsAmount.toLocaleString()} ৳
            </span>
          </div>
          <p className="mt-1 text-xs text-orange-400/90 tabular-nums">
            {stats.pendingDepositsCount} {t.kpi.requestsSuffix}
          </p>
        </div>

        <div className="bg-[#131720] border border-[#232a38] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t.kpi.completedSales}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-100 tabular-nums">
              {stats.completedSalesAmount.toLocaleString()} ৳
            </span>
          </div>
          <p className="mt-1 text-xs text-emerald-400/90 tabular-nums">
            {stats.completedOrdersCount} {t.kpi.completedSuffix}
          </p>
        </div>

        <div className="bg-[#131720] border border-[#232a38] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t.kpi.totalUsers}</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-100 tabular-nums">
              {stats.totalUsers}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {stats.totalUsers} {t.kpi.registeredSuffix}
          </p>
        </div>
      </section>

      {/* Top-Up Orders Table */}
      <section className="bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#232a38] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-100">
            {t.operations.ordersTitle}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderQuery}
                onChange={(e) => setOrderQuery(e.target.value)}
                placeholder={t.operations.searchOrders}
                className="bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none w-52 sm:w-60"
              />
            </div>

            <div className="flex items-center border border-[#232a38] rounded-lg overflow-hidden bg-[#0b0e14]">
              {(['all', 'pending', 'completed', 'refunded'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderFilter(st)}
                    className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      orderFilter === st
                        ? 'bg-[#191f2c] text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.operations[st]}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#232a38] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-4 font-medium">{t.operations.cols.orderId}</th>
                <th className="py-2.5 px-4 font-medium">{t.operations.cols.user}</th>
                <th className="py-2.5 px-4 font-medium">{t.operations.cols.package}</th>
                <th className="py-2.5 px-4 font-medium">{t.operations.cols.uid}</th>
                <th className="py-2.5 px-4 font-medium">{t.operations.cols.amount}</th>
                <th className="py-2.5 px-4 font-medium">{t.operations.cols.status}</th>
                <th className="py-2.5 px-4 font-medium text-right">
                  {t.operations.cols.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232a38]/70 text-xs">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 px-4 text-center text-slate-500"
                  >
                    {t.operations.noOrders}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const isBusy = busyKey === `order-${order.id}`;
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-[#191f2c]/50 transition-colors"
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="font-mono text-slate-200 tabular-nums">
                          {order.order_code}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {formatTime(order.created_at)}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="text-slate-200 font-medium">
                          {order.first_name || 'User'}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {order.username
                            ? `@${order.username}`
                            : `ID: ${order.telegram_id}`}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-slate-200">
                        {order.package_name}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-slate-100 tabular-nums">
                            {order.player_uid}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyValue(
                                `uid-${order.id}`,
                                order.player_uid
                              )
                            }
                            className="text-slate-400 hover:text-orange-400 transition-colors flex items-center gap-1 text-[11px]"
                            title={t.operations.copyUid}
                          >
                            {copiedKey === `uid-${order.id}` ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-400">
                                  {t.operations.copied}
                                </span>
                              </>
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top font-semibold text-slate-100 tabular-nums">
                        {order.amount} ৳
                      </td>
                      <td className="py-3 px-4 align-top">
                        {order.status === 'pending' && (
                          <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            {t.operations.pending}
                          </span>
                        )}
                        {order.status === 'completed' && (
                          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t.operations.completed}
                          </span>
                        )}
                        {order.status === 'refunded' && (
                          <span className="inline-flex items-center gap-1.5 text-rose-400 font-medium">
                            <RotateCcw className="w-3.5 h-3.5" />
                            {t.operations.refunded}
                          </span>
                        )}
                        {order.admin_note && (
                          <p className="text-[11px] text-slate-400 mt-0.5 max-w-[180px] truncate">
                            {order.admin_note}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right">
                        {order.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                triggerOrderAction(order.id, 'completed')
                              }
                              className="px-2.5 py-1 rounded-md bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-300 font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                              {t.operations.completeBtn}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setNoteInput('');
                                setPendingAction({
                                  kind: 'order',
                                  id: order.id,
                                  decision: 'refunded',
                                  label: `${order.order_code} (${order.package_name})`,
                                });
                              }}
                              className="px-2.5 py-1 rounded-md bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                              {t.operations.refundBtn}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deposit Requests Table */}
      <section className="bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#232a38] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-100">
            {t.operations.depositsTitle}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={depositQuery}
                onChange={(e) => setDepositQuery(e.target.value)}
                placeholder={t.operations.searchDeposits}
                className="bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none w-52 sm:w-60"
              />
            </div>

            <div className="flex items-center border border-[#232a38] rounded-lg overflow-hidden bg-[#0b0e14]">
              {(['all', 'pending', 'approved', 'rejected'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDepositFilter(st)}
                    className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      depositFilter === st
                        ? 'bg-[#191f2c] text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.operations[st]}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#232a38] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-4 font-medium">
                  {t.operations.cols.depositId}
                </th>
                <th className="py-2.5 px-4 font-medium">{t.operations.cols.user}</th>
                <th className="py-2.5 px-4 font-medium">
                  {t.operations.cols.method}
                </th>
                <th className="py-2.5 px-4 font-medium">
                  {t.operations.cols.trxId}
                </th>
                <th className="py-2.5 px-4 font-medium">
                  {t.operations.cols.sender}
                </th>
                <th className="py-2.5 px-4 font-medium">
                  {t.operations.cols.amount}
                </th>
                <th className="py-2.5 px-4 font-medium">
                  {t.operations.cols.status}
                </th>
                <th className="py-2.5 px-4 font-medium text-right">
                  {t.operations.cols.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232a38]/70 text-xs">
              {filteredDeposits.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 px-4 text-center text-slate-500"
                  >
                    {t.operations.noDeposits}
                  </td>
                </tr>
              ) : (
                filteredDeposits.map((dep) => {
                  const isBusy = busyKey === `dep-${dep.id}`;
                  return (
                    <tr
                      key={dep.id}
                      className="hover:bg-[#191f2c]/50 transition-colors"
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="font-mono text-slate-200 tabular-nums">
                          {dep.deposit_code}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {formatTime(dep.created_at)}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="text-slate-200 font-medium">
                          {dep.first_name || 'User'}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {dep.username
                            ? `@${dep.username}`
                            : `ID: ${dep.telegram_id}`}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-slate-200 font-medium">
                        {dep.method_name}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-orange-300 tabular-nums">
                            {dep.trx_id}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyValue(`trx-${dep.id}`, dep.trx_id)
                            }
                            className="text-slate-400 hover:text-orange-400 transition-colors flex items-center gap-1 text-[11px]"
                            title={t.operations.copyTrx}
                          >
                            {copiedKey === `trx-${dep.id}` ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-400">
                                  {t.operations.copied}
                                </span>
                              </>
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top font-mono text-slate-300 tabular-nums">
                        {dep.sender_number}
                      </td>
                      <td className="py-3 px-4 align-top font-semibold text-slate-100 tabular-nums">
                        {dep.amount} ৳
                      </td>
                      <td className="py-3 px-4 align-top">
                        {dep.status === 'pending' && (
                          <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            {t.operations.pending}
                          </span>
                        )}
                        {dep.status === 'approved' && (
                          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t.operations.approved}
                          </span>
                        )}
                        {dep.status === 'rejected' && (
                          <span className="inline-flex items-center gap-1.5 text-rose-400 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            {t.operations.rejected}
                          </span>
                        )}
                        {dep.admin_note && (
                          <p className="text-[11px] text-slate-400 mt-0.5 max-w-[180px] truncate">
                            {dep.admin_note}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right">
                        {dep.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                triggerDepositAction(dep.id, 'approved')
                              }
                              className="px-2.5 py-1 rounded-md bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-300 font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                              {t.operations.approveBtn}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setNoteInput('');
                                setPendingAction({
                                  kind: 'deposit',
                                  id: dep.id,
                                  decision: 'rejected',
                                  label: `${dep.deposit_code} (${dep.amount} ৳)`,
                                });
                              }}
                              className="px-2.5 py-1 rounded-md bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                              {t.operations.rejectBtn}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Optional Note Modal for Reject / Refund */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={confirmModalSubmit}
            className="w-full max-w-sm bg-[#131720] border border-[#232a38] rounded-xl p-5 space-y-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                {pendingAction.kind === 'order'
                  ? t.operations.refundBtn
                  : t.operations.rejectBtn}
              </h3>
              <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                {pendingAction.label}
              </p>
            </div>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={t.operations.notePlaceholder}
              autoFocus
              className="w-full bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-3 py-1.5 rounded-lg border border-[#232a38] text-xs text-slate-300 hover:bg-[#191f2c] transition-colors"
              >
                {t.operations.cancel}
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white transition-colors"
              >
                {t.operations.confirmNote}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
