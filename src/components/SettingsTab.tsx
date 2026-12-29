import React, { useEffect, useState } from 'react';
import { Check, LogOut, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  ACCOUNT_CURRENCIES,
  AccountCurrency,
  DisplayCurrency,
  TradeEntry,
  TradingAccount,
  TradingStyle,
  UserProfile,
} from '../types/trading';
import { calculateDashboardStats, formatMoney } from '../utils/calculations';

interface SettingsTabProps {
  profile: UserProfile;
  accounts: TradingAccount[];
  activeAccountId: string;
  allTrades: TradeEntry[];
  onSelectAccount: (accountId: string) => void;
  onAddAccount: () => void;
  onEditAccount: (account: TradingAccount) => void;
  onDeleteAccount: (accountId: string) => Promise<void>;
  onSaveProfile: (updates: {
    displayName: string;
    startingBalance: number;
    monthlyTarget: number;
    maxDailyLossPct: number;
    tradingStyle: TradingStyle;
    displayCurrency: DisplayCurrency;
    usdToIdrRate: number;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsTab({
  profile,
  accounts,
  activeAccountId,
  allTrades,
  onSelectAccount,
  onAddAccount,
  onEditAccount,
  onDeleteAccount,
  onSaveProfile,
  onSignOut,
}: SettingsTabProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [defaultCurrency, setDefaultCurrency] = useState<AccountCurrency>(
    profile.displayCurrency || 'USD',
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setDefaultCurrency(profile.displayCurrency || 'USD');
  }, [profile]);

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await onSaveProfile({
        displayName,
        startingBalance: profile.startingBalance,
        monthlyTarget: profile.monthlyTarget,
        maxDailyLossPct: profile.maxDailyLossPct,
        tradingStyle: profile.tradingStyle,
        displayCurrency: defaultCurrency,
        usdToIdrRate: Math.min(100000, Math.max(1000, profile.usdToIdrRate || 16200)),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteAccount = async (id: string) => {
    try {
      setDeleting(true);
      await onDeleteAccount(id);
      setConfirmDeleteId(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Multi Trading Accounts Section */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
              Daftar Akun Trading ({accounts.length})
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              1 member dapat menambahkan banyak akun trading dengan modal USD, IDR, IDC, atau CENT.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddAccount}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-4 text-xs font-semibold text-white hover:bg-orange-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Tambah Akun Trading
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {accounts.map((acc) => {
            const accTrades = allTrades.filter(
              (t) =>
                t.accountId === acc.id ||
                (!t.accountId && acc.id === accounts[0]?.id),
            );
            const s = calculateDashboardStats(accTrades, acc.startingBalance);
            const isActive = acc.id === activeAccountId;

            return (
              <div
                key={acc.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isActive
                    ? 'border-orange-500 bg-orange-500/5'
                    : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="truncate font-display text-sm font-bold text-neutral-900 dark:text-white">
                        {acc.name}
                      </p>
                      <span className="font-mono text-[11px] font-bold text-orange-600 dark:text-orange-400 shrink-0">
                        {acc.currency}
                      </span>
                    </div>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          acc.tradingStyle === 'Swing'
                            ? 'bg-orange-500'
                            : acc.tradingStyle === 'Scalping'
                              ? 'bg-white dark:bg-orange-300 border border-orange-500'
                              : 'bg-neutral-400'
                        }`}
                      />
                      Akun {acc.tradingStyle}
                    </p>
                    {(acc.accountNumber || acc.broker) && (
                      <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                        {acc.broker ? acc.broker : 'Broker -'}
                        {acc.accountNumber ? ` · ID ${acc.accountNumber}` : ''}
                      </p>
                    )}
                    {acc.notes && (
                      <p className="mt-1 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400 line-clamp-2">
                        {acc.notes}
                      </p>
                    )}
                    <div className="mt-2">
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          acc.approvalStatus === 'pending'
                            ? 'text-orange-600 dark:text-orange-400'
                            : acc.approvalStatus === 'rejected'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {acc.approvalStatus === 'pending'
                          ? 'MENUNGGU ACC ADMIN'
                          : acc.approvalStatus === 'rejected'
                            ? 'DITOLAK ADMIN'
                            : 'SUDAH ACC'}
                      </span>
                      {acc.approvalStatus === 'rejected' && acc.approvalNote && (
                        <p className="mt-0.5 text-[11px] text-red-600 dark:text-red-400">
                          Alasan: {acc.approvalNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditAccount(acc)}
                      aria-label={`Edit ${acc.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-200 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {accounts.length > 1 && confirmDeleteId !== acc.id && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(acc.id)}
                        aria-label={`Hapus ${acc.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-neutral-500 hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {confirmDeleteId === acc.id && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px]">
                    <span className="text-red-600 dark:text-red-400">Hapus akun ini?</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => handleConfirmDeleteAccount(acc.id)}
                        className="rounded bg-red-600 px-2 py-1 font-semibold text-white"
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-neutral-400 px-2 py-1 text-neutral-700 dark:text-neutral-200"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-neutral-200 dark:border-neutral-800 pt-3 text-xs">
                  <div>
                    <p className="text-neutral-500 dark:text-neutral-400">Modal Awal</p>
                    <p className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-white">
                      {acc.startingBalance > 0
                        ? formatMoney(acc.startingBalance, acc.currency)
                        : 'Belum diisi'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-neutral-500 dark:text-neutral-400">
                      Net P/L · WR {s.winrate.toFixed(0)}%
                    </p>
                    <p
                      className={`font-mono font-semibold tabular-nums ${
                        s.netPnl > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : s.netPnl < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-neutral-900 dark:text-white'
                      }`}
                    >
                      {formatMoney(s.netPnl, acc.currency, profile.usdToIdrRate, true)}
                    </p>
                  </div>
                </div>

                {!isActive && (
                  <button
                    type="button"
                    onClick={() => onSelectAccount(acc.id)}
                    className="mt-3 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
                  >
                    Aktifkan Akun Ini
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Member Preferences */}
      <form
        onSubmit={handleSubmitProfile}
        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 space-y-6"
      >
        <div>
          <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
            Profil Member
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Atur nama tampilan dan mata uang default saat membuat akun trading baru.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
              Nama Tampilan Trader
            </label>
            <input
              type="text"
              maxLength={80}
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
              Email Akun (Pribadi)
            </label>
            <input
              type="email"
              value={profile.email}
              disabled
              className="h-10 w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#0E0E10] px-3 text-sm text-neutral-500 dark:text-neutral-400 cursor-not-allowed"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
              Mata Uang Default Akun Baru
            </label>
            <div className="grid h-10 grid-cols-4 gap-1 rounded-lg bg-neutral-100 dark:bg-[#090909] p-1">
              {ACCOUNT_CURRENCIES.map((curr) => (
                <button
                  key={curr.code}
                  type="button"
                  onClick={() => setDefaultCurrency(curr.code)}
                  className={`rounded-md font-mono text-xs font-semibold transition-colors ${
                    defaultCurrency === curr.code
                      ? 'bg-orange-600 text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {curr.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 dark:border-neutral-800 pt-5">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            {saved && (
              <>
                <Check className="h-4 w-4" />
                <span>Pengaturan berhasil disimpan.</span>
              </>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-60 transition-colors"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* Sign Out */}
      <div className="flex items-center justify-between rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6">
        <div>
          <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
            Sesi Akun Member
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Keluar dari perangkat ini. Semua akun dan jurnal Anda tetap tersimpan di cloud.
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" />
          Keluar Akun
        </button>
      </div>
    </div>
  );
}
