import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  AccountCurrency,
  POPULAR_PAIRS,
  TradeDirection,
  TradeEntry,
  TradeFormInput,
  TRADING_EMOTIONS,
  TRADING_SESSIONS,
  TRADING_STRATEGIES,
  TradingAccount,
  TradingEmotion,
  TradingSession,
} from '../types/trading';
import {
  computeTradeMetrics,
  formatMoney,
  formatSignedNumber,
  formatSignedPips,
  sanitizePair,
} from '../utils/calculations';

interface TradeModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (
    data: TradeFormInput,
    accountCurrency: AccountCurrency,
  ) => Promise<void>;
  editingTrade: TradeEntry | null;
  accounts: TradingAccount[];
  activeAccountId: string;
  usdToIdrRate: number;
}

export function TradeModal({
  open,
  onClose,
  onSubmit,
  editingTrade,
  accounts,
  activeAccountId,
  usdToIdrRate,
}: TradeModalProps) {
  const [accountId, setAccountId] = useState(activeAccountId);
  const [pair, setPair] = useState('XAUUSD');
  const [direction, setDirection] = useState<TradeDirection>('BUY');
  const [lotSize, setLotSize] = useState('0.10');
  const [entryPrice, setEntryPrice] = useState('');
  const [exitPrice, setExitPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [session, setSession] = useState<TradingSession>('London');
  const [strategy, setStrategy] = useState('SMC Order Block');
  const [emotion, setEmotion] = useState<TradingEmotion>('Disiplin');
  const [tradeDate, setTradeDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingTrade) {
      setAccountId(editingTrade.accountId || activeAccountId);
      setPair(editingTrade.pair);
      setDirection(editingTrade.direction);
      setLotSize(String(editingTrade.lotSize));
      setEntryPrice(editingTrade.entryPrice ? String(editingTrade.entryPrice) : '');
      setExitPrice(editingTrade.exitPrice ? String(editingTrade.exitPrice) : '');
      setStopLoss(editingTrade.stopLoss ? String(editingTrade.stopLoss) : '');
      setTakeProfit(editingTrade.takeProfit ? String(editingTrade.takeProfit) : '');
      setSession(editingTrade.session);
      setStrategy(editingTrade.strategy);
      setEmotion(editingTrade.emotion);
      setTradeDate(editingTrade.tradeDate);
      setNotes(editingTrade.notes || '');
    } else {
      setAccountId(activeAccountId);
      setPair('XAUUSD');
      setDirection('BUY');
      setLotSize('0.10');
      setEntryPrice('');
      setExitPrice('');
      setStopLoss('');
      setTakeProfit('');
      setSession('London');
      setStrategy('SMC Order Block');
      setEmotion('Disiplin');
      setTradeDate(new Date().toISOString().slice(0, 10));
      setNotes('');
    }
  }, [open, editingTrade, activeAccountId]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) || accounts[0],
    [accounts, accountId],
  );
  const accountCurrency: AccountCurrency = selectedAccount?.currency || 'USD';

  const preview = useMemo(
    () =>
      computeTradeMetrics(
        {
          pair,
          direction,
          lotSize: parseFloat(lotSize) || 0,
          entryPrice: parseFloat(entryPrice) || 0,
          exitPrice: parseFloat(exitPrice) || 0,
          stopLoss: parseFloat(stopLoss) || 0,
          commission: 0,
          swap: 0,
          useManualPnl: false,
          manualGrossPnl: 0,
        },
        accountCurrency,
        usdToIdrRate,
      ),
    [pair, direction, lotSize, entryPrice, exitPrice, stopLoss, accountCurrency, usdToIdrRate],
  );

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanPair = sanitizePair(pair);
    if (cleanPair.length < 3) {
      setFormError('Masukkan simbol pair minimal 3 karakter (mis. EURUSD atau XAUUSD).');
      return;
    }

    const parsedLot = parseFloat(lotSize);
    const parsedEntry = parseFloat(entryPrice);
    if (!Number.isFinite(parsedLot) || parsedLot <= 0 || parsedLot > 1000) {
      setFormError('Ukuran lot harus lebih dari 0 dan maksimal 1000.');
      return;
    }
    if (!Number.isFinite(parsedEntry) || parsedEntry <= 0) {
      setFormError('Harga entry wajib diisi dan lebih dari 0.');
      return;
    }

    const payload: TradeFormInput = {
      accountId: selectedAccount?.id || activeAccountId,
      pair: cleanPair,
      direction,
      lotSize: parsedLot,
      entryPrice: parsedEntry,
      exitPrice: parseFloat(exitPrice) || 0,
      stopLoss: parseFloat(stopLoss) || 0,
      takeProfit: parseFloat(takeProfit) || 0,
      commission: 0,
      swap: 0,
      useManualPnl: false,
      manualGrossPnl: 0,
      session,
      strategy,
      emotion,
      tradeDate,
      notes: notes.slice(0, 1000),
    };

    try {
      setSubmitting(true);
      await onSubmit(payload, accountCurrency);
      onClose();
    } catch {
      setFormError('Gagal menyimpan transaksi. Periksa koneksi dan coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  const applySamplePrices = () => {
    const clean = sanitizePair(pair).replace('/', '');
    const spec = POPULAR_PAIRS.find((p) => p.symbol === clean);
    if (spec) {
      setEntryPrice(String(spec.sampleEntry));
      setExitPrice(String(spec.sampleExit));
      setStopLoss(String(spec.sampleSL));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trade-modal-title"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-6 py-4">
          <div>
            <h2
              id="trade-modal-title"
              className="font-display text-lg font-bold text-neutral-900 dark:text-white"
            >
              {editingTrade ? 'Edit Catatan Trade' : 'Catat Trade Baru'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Pips, profit atau loss bersih ({accountCurrency}), dan status hasil dihitung otomatis.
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Live Calculation Preview Banner */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Estimasi Net P/L · {accountCurrency}
                </p>
                <p
                  className={`mt-0.5 font-mono text-2xl font-bold tabular-nums ${
                    preview.outcome === 'WIN'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : preview.outcome === 'LOSS'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-neutral-900 dark:text-white'
                  }`}
                >
                  {preview.outcome === 'OPEN'
                    ? 'Posisi Open'
                    : formatMoney(preview.netPnl, accountCurrency, usdToIdrRate, true)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-right">
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Pips</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {preview.outcome === 'OPEN' ? '-' : `${formatSignedPips(preview.pips)}`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Risk:Reward</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {preview.rrRatio !== 0 ? `${formatSignedNumber(preview.rrRatio, 2)}R` : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Status</p>
                  <p
                    className={`font-mono text-sm font-bold ${
                      preview.outcome === 'WIN'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : preview.outcome === 'LOSS'
                          ? 'text-red-600 dark:text-red-400'
                          : preview.outcome === 'BE'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-orange-600 dark:text-orange-400'
                    }`}
                  >
                    {preview.outcome}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Account Selector when multiple accounts exist */}
          {accounts.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Akun Trading
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              >
                {accounts.map((acc) => {
                  const unapproved =
                    acc.approvalStatus === 'pending' || acc.approvalStatus === 'rejected';
                  return (
                    <option key={acc.id} value={acc.id} disabled={unapproved}>
                      {acc.name} ({acc.currency} · {acc.tradingStyle})
                      {acc.approvalStatus === 'pending'
                        ? ' — Menunggu ACC'
                        : acc.approvalStatus === 'rejected'
                          ? ' — Ditolak'
                          : ''}
                    </option>
                  );
                })}
              </select>
              {selectedAccount?.notes && (
                <p className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Catatan akun: {selectedAccount.notes}
                </p>
              )}
            </div>
          )}

          {/* Row 1: Pair, Direction, Date, Lot */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Pair
                </label>
                {!editingTrade && POPULAR_PAIRS.some((p) => p.symbol === sanitizePair(pair)) && (
                  <button
                    type="button"
                    onClick={applySamplePrices}
                    className="text-[11px] font-medium text-orange-600 dark:text-orange-400 hover:underline"
                  >
                    Isi contoh
                  </button>
                )}
              </div>
              <input
                list="nmc-pair-options"
                value={pair}
                onChange={(e) => setPair(sanitizePair(e.target.value))}
                placeholder="XAUUSD"
                required
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm uppercase text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
              <datalist id="nmc-pair-options">
                {POPULAR_PAIRS.map((p) => (
                  <option key={p.symbol} value={p.symbol} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Arah
              </label>
              <div className="grid h-10 grid-cols-2 gap-1 rounded-lg bg-neutral-100 dark:bg-[#090909] p-1">
                <button
                  type="button"
                  onClick={() => setDirection('BUY')}
                  className={`rounded-md text-xs font-semibold transition-colors ${
                    direction === 'BUY'
                      ? 'bg-emerald-600 text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('SELL')}
                  className={`rounded-md text-xs font-semibold transition-colors ${
                    direction === 'SELL'
                      ? 'bg-red-600 text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  SELL
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Lot Size
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="1000"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Tanggal
              </label>
              <input
                type="date"
                value={tradeDate}
                onChange={(e) => setTradeDate(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Prices */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Harga Entry *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                placeholder="mis. 2642.50"
                required
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Harga Exit (0 = Open)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={exitPrice}
                onChange={(e) => setExitPrice(e.target.value)}
                placeholder="Kosongkan jika open"
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Stop Loss
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                placeholder="Opsional"
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Take Profit
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                placeholder="Opsional"
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Row 3: Metadata */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Sesi Trading
              </label>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value as TradingSession)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              >
                {TRADING_SESSIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Strategi / Setup NMC FX
              </label>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              >
                {TRADING_STRATEGIES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Kondisi Emosi
              </label>
              <select
                value={emotion}
                onChange={(e) => setEmotion(e.target.value as TradingEmotion)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              >
                {TRADING_EMOTIONS.map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Catatan Evaluasi
              </label>
              <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                {notes.length}/1000
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Alasan entry, konfirmasi timeframe, atau pelajaran dari trade ini..."
              className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none resize-none"
            />
          </div>

          {formError && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-600 dark:text-red-400">
              {formError}
            </p>
          )}

          {/* Footer Actions */}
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
                : editingTrade
                  ? 'Simpan Perubahan'
                  : 'Simpan ke Jurnal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
