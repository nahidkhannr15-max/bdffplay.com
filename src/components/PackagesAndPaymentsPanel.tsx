import React, { useState } from 'react';
import { CreditCard, Gem, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Language, PackageRow, PaymentMethodRow } from '../types';
import { translations } from '../i18n/translations';

interface PackagesAndPaymentsPanelProps {
  packages: PackageRow[];
  paymentMethods: PaymentMethodRow[];
  lang: Language;
  onAddPackage: (payload: {
    name: string;
    price: number;
    sortOrder: number;
  }) => Promise<void>;
  onUpdatePackage: (
    id: number,
    payload: Partial<Pick<PackageRow, 'name' | 'price' | 'sort_order' | 'active'>>
  ) => Promise<void>;
  onDeletePackage: (id: number) => Promise<void>;
  onAddPaymentMethod: (payload: {
    name: string;
    account_number: string;
    account_type: string;
    instructions: string;
    min_amount: number;
  }) => Promise<void>;
  onUpdatePaymentMethod: (
    id: number,
    payload: Partial<
      Pick<
        PaymentMethodRow,
        | 'name'
        | 'account_number'
        | 'account_type'
        | 'instructions'
        | 'min_amount'
        | 'active'
      >
    >
  ) => Promise<void>;
  onDeletePaymentMethod: (id: number) => Promise<void>;
}

export const PackagesAndPaymentsPanel: React.FC<
  PackagesAndPaymentsPanelProps
> = ({
  packages,
  paymentMethods,
  lang,
  onAddPackage,
  onUpdatePackage,
  onDeletePackage,
  onAddPaymentMethod,
  onUpdatePaymentMethod,
  onDeletePaymentMethod,
}) => {
  const t = translations[lang];

  // New package state
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState('');
  const [newPkgOrder, setNewPkgOrder] = useState('16');
  const [addingPkg, setAddingPkg] = useState(false);

  // Edit package inline state
  const [editingPkgId, setEditingPkgId] = useState<number | null>(null);
  const [editPkgName, setEditPkgName] = useState('');
  const [editPkgPrice, setEditPkgPrice] = useState('');
  const [editPkgOrder, setEditPkgOrder] = useState('');

  // New payment method state
  const [newPmName, setNewPmName] = useState('');
  const [newPmNumber, setNewPmNumber] = useState('');
  const [newPmType, setNewPmType] = useState('Personal (Send Money)');
  const [newPmMin, setNewPmMin] = useState('20');
  const [newPmInst, setNewPmInst] = useState('');
  const [addingPm, setAddingPm] = useState(false);

  // Edit payment method inline state
  const [editingPmId, setEditingPmId] = useState<number | null>(null);
  const [editPmName, setEditPmName] = useState('');
  const [editPmNumber, setEditPmNumber] = useState('');
  const [editPmType, setEditPmType] = useState('');
  const [editPmMin, setEditPmMin] = useState('');
  const [editPmInst, setEditPmInst] = useState('');

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(newPkgPrice);
    const sortOrder = Number(newPkgOrder) || 99;
    if (!newPkgName.trim() || !Number.isFinite(price) || price <= 0) return;
    setAddingPkg(true);
    try {
      await onAddPackage({ name: newPkgName.trim(), price, sortOrder });
      setNewPkgName('');
      setNewPkgPrice('');
      setNewPkgOrder(String(packages.length + 2));
    } finally {
      setAddingPkg(false);
    }
  };

  const startEditPkg = (pkg: PackageRow) => {
    setEditingPkgId(pkg.id);
    setEditPkgName(pkg.name);
    setEditPkgPrice(String(pkg.price));
    setEditPkgOrder(String(pkg.sort_order));
  };

  const saveEditPkg = async (id: number) => {
    const price = Number(editPkgPrice);
    const sort_order = Number(editPkgOrder);
    if (!editPkgName.trim() || !Number.isFinite(price) || price <= 0) return;
    await onUpdatePackage(id, {
      name: editPkgName.trim(),
      price,
      sort_order: Number.isFinite(sort_order) ? sort_order : 0,
    });
    setEditingPkgId(null);
  };

  const handleCreateMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    const minAmt = Number(newPmMin) || 20;
    if (!newPmName.trim() || !newPmNumber.trim()) return;
    setAddingPm(true);
    try {
      await onAddPaymentMethod({
        name: newPmName.trim(),
        account_number: newPmNumber.trim(),
        account_type: newPmType.trim() || 'Personal (Send Money)',
        instructions:
          newPmInst.trim() || 'Send Money করে সঠিক TrxID ও নাম্বার জমা দিন।',
        min_amount: minAmt,
      });
      setNewPmName('');
      setNewPmNumber('');
      setNewPmInst('');
    } finally {
      setAddingPm(false);
    }
  };

  const startEditPm = (pm: PaymentMethodRow) => {
    setEditingPmId(pm.id);
    setEditPmName(pm.name);
    setEditPmNumber(pm.account_number);
    setEditPmType(pm.account_type);
    setEditPmMin(String(pm.min_amount));
    setEditPmInst(pm.instructions);
  };

  const saveEditPm = async (id: number) => {
    const minAmt = Number(editPmMin);
    if (!editPmName.trim() || !editPmNumber.trim()) return;
    await onUpdatePaymentMethod(id, {
      name: editPmName.trim(),
      account_number: editPmNumber.trim(),
      account_type: editPmType.trim() || 'Personal (Send Money)',
      min_amount: Number.isFinite(minAmt) && minAmt > 0 ? minAmt : 20,
      instructions: editPmInst.trim(),
    });
    setEditingPmId(null);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Diamond Packages Column */}
      <section className="xl:col-span-7 bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[#232a38]">
          <div className="flex items-center gap-2">
            <Gem className="w-4 h-4 text-orange-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              {t.catalog.packagesTitle}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {t.catalog.packagesSubtitle}
          </p>
        </div>

        {/* Add package inline bar */}
        <form
          onSubmit={handleCreatePackage}
          className="px-5 py-3.5 border-b border-[#232a38] bg-[#0b0e14]/50 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
        >
          <input
            type="text"
            value={newPkgName}
            onChange={(e) => setNewPkgName(e.target.value)}
            placeholder={t.catalog.pkgName}
            className="sm:col-span-5 bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none"
          />
          <input
            type="number"
            min="1"
            step="1"
            value={newPkgPrice}
            onChange={(e) => setNewPkgPrice(e.target.value)}
            placeholder={t.catalog.pkgPrice}
            className="sm:col-span-3 bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none tabular-nums"
          />
          <input
            type="number"
            value={newPkgOrder}
            onChange={(e) => setNewPkgOrder(e.target.value)}
            placeholder={t.catalog.pkgOrder}
            className="sm:col-span-2 bg-[#0b0e14] border border-[#232a38] focus:border-orange-500/70 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none tabular-nums"
          />
          <button
            type="submit"
            disabled={addingPkg}
            className="sm:col-span-2 bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs font-medium py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.catalog.addPkgBtn}</span>
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#232a38] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-4 font-medium">#</th>
                <th className="py-2.5 px-4 font-medium">{t.catalog.pkgName}</th>
                <th className="py-2.5 px-4 font-medium">{t.catalog.pkgPrice}</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232a38]/70 text-xs">
              {packages.map((pkg) => {
                const isEditing = editingPkgId === pkg.id;
                return (
                  <tr
                    key={pkg.id}
                    className="hover:bg-[#191f2c]/40 transition-colors"
                  >
                    <td className="py-2.5 px-4 tabular-nums text-slate-400">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editPkgOrder}
                          onChange={(e) => setEditPkgOrder(e.target.value)}
                          className="w-12 bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-xs text-slate-100 tabular-nums"
                        />
                      ) : (
                        pkg.sort_order
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-100">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editPkgName}
                          onChange={(e) => setEditPkgName(e.target.value)}
                          className="w-full bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-xs text-slate-100"
                        />
                      ) : (
                        pkg.name
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-orange-300 tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editPkgPrice}
                          onChange={(e) => setEditPkgPrice(e.target.value)}
                          className="w-20 bg-[#0b0e14] border border-[#232a38] rounded px-2 py-1 text-xs text-slate-100 tabular-nums"
                        />
                      ) : (
                        `${pkg.price} ৳`
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePackage(pkg.id, {
                            active: pkg.active ? 0 : 1,
                          })
                        }
                        className={`text-xs font-medium transition-colors ${
                          pkg.active
                            ? 'text-emerald-400 hover:text-emerald-300'
                            : 'text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {pkg.active
                          ? t.catalog.activeLabel
                          : t.catalog.inactiveLabel}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => saveEditPkg(pkg.id)}
                              className="px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-500 text-white font-medium"
                            >
                              {t.catalog.save}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPkgId(null)}
                              className="px-2 py-1 rounded border border-[#232a38] text-slate-300 hover:bg-[#191f2c]"
                            >
                              {t.operations.cancel}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditPkg(pkg)}
                              className="p-1 text-slate-400 hover:text-slate-100 transition-colors"
                              title={t.catalog.edit}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePackage(pkg.id)}
                              className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                              title={t.catalog.delete}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment Methods Column */}
      <section className="xl:col-span-5 space-y-4">
        <div className="bg-[#131720] border border-[#232a38] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#232a38]">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-orange-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                {t.catalog.paymentsTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {t.catalog.paymentsSubtitle}
            </p>
          </div>

          <div className="divide-y divide-[#232a38]">
            {paymentMethods.map((pm) => {
              const isEditing = editingPmId === pm.id;
              return (
                <div key={pm.id} className="p-4 space-y-2.5">
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editPmName}
                          onChange={(e) => setEditPmName(e.target.value)}
                          placeholder={t.catalog.methodName}
                          className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none"
                        />
                        <input
                          type="text"
                          value={editPmNumber}
                          onChange={(e) => setEditPmNumber(e.target.value)}
                          placeholder={t.catalog.accountNumber}
                          className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono tabular-nums outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editPmType}
                          onChange={(e) => setEditPmType(e.target.value)}
                          placeholder={t.catalog.accountType}
                          className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none"
                        />
                        <input
                          type="number"
                          value={editPmMin}
                          onChange={(e) => setEditPmMin(e.target.value)}
                          placeholder={t.catalog.minAmount}
                          className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-1.5 text-xs text-slate-100 tabular-nums outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={editPmInst}
                        onChange={(e) => setEditPmInst(e.target.value)}
                        placeholder={t.catalog.instructions}
                        className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPmId(null)}
                          className="px-3 py-1 rounded-md border border-[#232a38] text-xs text-slate-300"
                        >
                          {t.operations.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEditPm(pm.id)}
                          className="px-3 py-1 rounded-md bg-orange-600 hover:bg-orange-500 text-xs font-medium text-white"
                        >
                          {t.catalog.save}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-semibold text-slate-100">
                            {pm.name}
                          </span>
                          <span className="font-mono text-xs text-orange-300 tabular-nums">
                            {pm.account_number}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                          {pm.account_type} · Min {pm.min_amount} ৳
                        </div>
                        <p className="text-xs text-slate-300 mt-1.5">
                          {pm.instructions}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePaymentMethod(pm.id, {
                              active: pm.active ? 0 : 1,
                            })
                          }
                          className={`text-xs font-medium ${
                            pm.active ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {pm.active
                            ? t.catalog.activeLabel
                            : t.catalog.inactiveLabel}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditPm(pm)}
                          className="p-1 text-slate-400 hover:text-slate-100"
                          title={t.catalog.edit}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePaymentMethod(pm.id)}
                          className="p-1 text-slate-500 hover:text-rose-400"
                          title={t.catalog.delete}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Add Payment Method Form */}
        <form
          onSubmit={handleCreateMethod}
          className="bg-[#131720] border border-[#232a38] rounded-xl p-4 space-y-3"
        >
          <h3 className="text-xs font-semibold text-slate-200">
            {t.catalog.addPaymentTitle}
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={newPmName}
              onChange={(e) => setNewPmName(e.target.value)}
              placeholder={t.catalog.methodName}
              className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none"
            />
            <input
              type="text"
              value={newPmNumber}
              onChange={(e) => setNewPmNumber(e.target.value)}
              placeholder={t.catalog.accountNumber}
              className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 font-mono tabular-nums outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={newPmType}
              onChange={(e) => setNewPmType(e.target.value)}
              placeholder={t.catalog.accountType}
              className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none"
            />
            <input
              type="number"
              min="1"
              value={newPmMin}
              onChange={(e) => setNewPmMin(e.target.value)}
              placeholder={t.catalog.minAmount}
              className="bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 tabular-nums outline-none"
            />
          </div>
          <input
            type="text"
            value={newPmInst}
            onChange={(e) => setNewPmInst(e.target.value)}
            placeholder={t.catalog.instructions}
            className="w-full bg-[#0b0e14] border border-[#232a38] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none"
          />
          <button
            type="submit"
            disabled={addingPm}
            className="w-full bg-[#191f2c] hover:bg-[#232a38] border border-[#2d3648] text-slate-100 text-xs font-medium py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-orange-400" />
            <span>{t.catalog.addMethodBtn}</span>
          </button>
        </form>
      </section>
    </div>
  );
};
