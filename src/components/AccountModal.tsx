import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ACCOUNT_CURRENCIES,
  AccountCurrency,
  TRADING_STYLES,
  TradingAccount,
  TradingAccountInput,
  TradingStyle,
} from '../types/trading';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: TradingAccountInput) => Promise<void>;
  editingAccount: TradingAccount | null;
}

export function AccountModal({
  open,
  onClose,
  onSubmit,
  editingAccount,
}: AccountModalProps) {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<AccountCurrency>('USD');
  const [startingBalance, setStartingBalance] = useState('1000');
  const [monthlyTarget, setMonthlyTarget] = useState('150');
  const [maxDailyLossPct, setMaxDailyLossPct] = useState('3');
  const [tradingStyle, setTradingStyle] = useState<TradingStyle>('Intraday');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingAccount) {
      setName(editingAccount.name);
      setCurrency(editingAccount.currency);
      setStartingBalance(String(editingAccount.startingBalance));
      setMonthlyTarget(String(editingAccount.monthlyTarget));
      setMaxDailyLossPct(String(editingAccount.maxDailyLossPct));
      setTradingStyle(editingAccount.tradingStyle);
    } else {
      setName('');
      setCurrency('USD');
      setStartingBalance('1000');
      setMonthlyTarget('150');
      setMaxDailyLossPct('3');
      setTradingStyle('Intraday');
    }
  }, [open, editingAccount]);

  if (!open) return null;

  const handleSelectCurrency = (next: AccountCurrency) => {
    setCurrency(next);
    if (!editingAccount) {
      const meta = ACCOUNT_CURRENCIES.find((c) => c.code === next);
      if (meta) {
        setStartingBalance(String(meta.exampleBalance));
        setMonthlyTarget(String(Math.round(meta.exampleBalance * 0.15)));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Nama akun trading wajib diisi.');
      return;
    }

    const bal = parseFloat(startingBalance);
    if (!Number.isFinite(bal) || bal < 1) {
      setFormError('Modal awal minimal 1.');
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit({
        name: trimmedName.slice(0, 60),
        broker: '',
        currency,
        startingBalance: Math.min(100000000000, bal),
        monthlyTarget: Math.min(100000000000, Math.max(0, parseFloat(monthlyTarget) || 0)),
        maxDailyLossPct: Math.min(100, Math.max(0.1, parseFloat(maxDailyLossPct) || 3)),
        tradingStyle,
      });
      onClose();
    } catch {
      setFormError('Gagal menyimpan akun trading. Coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeCurrencyMeta = ACCOUNT_CURRENCIES.find((c) => c.code === currency);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-6 py-4">
          <div>
            <h2
              id="account-modal-title"
              className="font-display text-lg font-bold text-neutral-900 dark:text-white"
            >
              {editingAccount ? 'Edit Akun Trading' : 'Tambah Akun Trading'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Pisahkan modal dan catatan jurnal untuk setiap akun trading Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Currency Picker: USD / IDR / IDC / CENT */}
          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-2">
              Jenis Mata Uang Modal *
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ACCOUNT_CURRENCIES.map((c) => {
                const selected = currency === c.code;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleSelectCurrency(c.code)}
                    className={`rounded-lg border px-3 py-2.5 text-center font-mono text-xs font-bold transition-colors ${
                      selected
                        ? 'border-orange-500 bg-orange-600 text-white'
                        : 'border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] text-neutral-700 dark:text-neutral-300 hover:border-orange-500/60'
                    }`}
                  >
                    {c.shortLabel}
                  </button>
                );
              })}
            </div>
            {activeCurrencyMeta && (
              <p className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                {activeCurrencyMeta.description}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
              Nama Akun *
            </label>
            <input
              type="text"
              maxLength={60}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mis. Akun Cent XAUUSD"
              className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Modal Awal ({currency}) *
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={startingBalance}
                onChange={(e) => setStartingBalance(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Target Profit Bulanan ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Batas Rugi Harian (%)
              </label>
              <input
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                value={maxDailyLossPct}
                onChange={(e) => setMaxDailyLossPct(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Gaya Trading
              </label>
              <select
                value={tradingStyle}
                onChange={(e) => setTradingStyle(e.target.value as TradingStyle)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              >
                {TRADING_STYLES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {formError && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-600 dark:text-red-400">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-neutral-200 dark:border-neutral-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-neutral-300 dark:border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Menyimpan...'
                : editingAccount
                  ? 'Simpan Perubahan'
                  : 'Buat Akun Trading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
