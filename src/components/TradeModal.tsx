import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Link2, Trash2, Upload, X } from 'lucide-react';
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
import { getTradeImage } from '../services/firestoreService';
import {
  computeTradeMetrics,
  formatMoney,
  formatSignedNumber,
  formatSignedPips,
  sanitizePair,
} from '../utils/calculations';
import {
  compressChartImage,
  isSafeImageSource,
  isValidImageUrl,
} from '../utils/imageUtils';
import { ImagePreviewModal } from './ImagePreviewModal';

export interface TradeImageAction {
  changed: boolean;
  imageData: string | null;
}

interface TradeModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (
    data: TradeFormInput,
    accountCurrency: AccountCurrency,
    imageAction: TradeImageAction,
  ) => Promise<void>;
  editingTrade: TradeEntry | null;
  accounts: TradingAccount[];
  activeAccountId: string;
  usdToIdrRate: number;
  ownerUid: string;
}

export function TradeModal({
  open,
  onClose,
  onSubmit,
  editingTrade,
  accounts,
  activeAccountId,
  usdToIdrRate,
  ownerUid,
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
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageChanged, setImageChanged] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setImageError(null);
    setImageChanged(false);
    setShowUrlInput(false);
    setUrlDraft('');
    setPreviewOpen(false);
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
      if (editingTrade.hasImage && ownerUid) {
        let active = true;
        setImageData(null);
        setImageLoading(true);
        void getTradeImage(ownerUid, editingTrade.id)
          .then((img) => {
            if (active) setImageData(img);
          })
          .catch(() => {
            if (active) setImageError('Gagal memuat foto analisa tersimpan.');
          })
          .finally(() => {
            if (active) setImageLoading(false);
          });
        return () => {
          active = false;
        };
      } else {
        setImageData(null);
        setImageLoading(false);
      }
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
      setImageData(null);
      setImageLoading(false);
    }
  }, [open, editingTrade, activeAccountId, ownerUid]);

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
      hasImage: Boolean(imageData),
    };

    try {
      setSubmitting(true);
      await onSubmit(payload, accountCurrency, {
        changed: imageChanged,
        imageData: imageData && isSafeImageSource(imageData) ? imageData : null,
      });
      onClose();
    } catch {
      setFormError('Gagal menyimpan transaksi. Periksa koneksi dan coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageError(null);
    setImageLoading(true);
    try {
      const compressed = await compressChartImage(file);
      setImageData(compressed);
      setImageChanged(true);
      setShowUrlInput(false);
      setUrlDraft('');
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Gagal memproses gambar analisa.',
      );
    } finally {
      setImageLoading(false);
    }
  };

  const handleApplyUrl = () => {
    setImageError(null);
    const trimmed = urlDraft.trim();
    if (!isValidImageUrl(trimmed)) {
      setImageError('Masukkan link gambar yang valid diawali https:// atau http://');
      return;
    }
    setImageData(trimmed);
    setImageChanged(true);
    setShowUrlInput(false);
  };

  const handleRemoveImage = () => {
    setImageData(null);
    setImageChanged(true);
    setImageError(null);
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
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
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
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Catatan Evaluasi
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md bg-orange-500/15 px-2 py-0.5 text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-500/25 transition-colors"
                >
                  <ImageIcon className="h-3 w-3" />
                  {imageData ? 'Ganti Foto' : '+ Tambah Foto'}
                </button>
                <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                  {notes.length}/1000
                </span>
              </div>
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

          {/* Foto Analisa Chart */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                <ImageIcon className="h-3.5 w-3.5 text-orange-500" />
                Foto Analisa Chart (Opsional)
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowUrlInput((prev) => !prev);
                  setImageError(null);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-600 dark:text-orange-400 hover:underline"
              >
                <Link2 className="h-3 w-3" />
                {showUrlInput ? 'Tutup input link' : 'Tempel link gambar'}
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />

            {showUrlInput && (
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://www.tradingview.com/x/..."
                  className="h-9 flex-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyUrl}
                  className="h-9 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
                >
                  Pakai
                </button>
              </div>
            )}

            {imageLoading ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-orange-500/50 bg-orange-500/5 py-8 text-xs text-neutral-500">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-400 border-t-orange-500" />
                <span>Memproses foto analisa...</span>
              </div>
            ) : imageData && isSafeImageSource(imageData) ? (
              <div className="overflow-hidden rounded-xl border border-orange-500/40 bg-neutral-50 dark:bg-[#090909]">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="group relative block w-full overflow-hidden bg-black"
                  title="Klik untuk memperbesar foto analisa"
                >
                  <img
                    src={imageData}
                    alt="Preview foto analisa chart"
                    referrerPolicy="no-referrer"
                    className="max-h-56 w-full object-contain transition-transform group-hover:scale-[1.01]"
                  />
                  <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-2 py-1 text-[10px] font-medium text-white">
                    Klik untuk perbesar
                  </span>
                </button>
                <div className="flex items-center justify-between gap-2 border-t border-neutral-200 dark:border-neutral-800 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:text-orange-500"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Ganti Foto
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Foto
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-orange-500/50 bg-orange-500/5 px-4 py-5 text-center hover:border-orange-500 hover:bg-orange-500/10 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white">
                  <Upload className="h-3.5 w-3.5" />
                  Pilih / Upload Foto Analisa
                </span>
                <span className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Format JPG, PNG, atau WebP · otomatis dikompres agar tetap tajam
                </span>
              </button>
            )}

            {imageError && (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-600 dark:text-red-400">
                {imageError}
              </p>
            )}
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
              disabled={submitting || imageLoading}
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

      <ImagePreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={`Foto Analisa — ${sanitizePair(pair) || 'Trade'} ${direction}`}
        subtitle={tradeDate}
        notes={notes}
        imageData={imageData}
      />
    </div>
  );
}
