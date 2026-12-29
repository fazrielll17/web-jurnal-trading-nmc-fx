import { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  DisplayCurrency,
  TradeDirection,
  TradeEntry,
  TradeOutcome,
  TradingAccount,
} from '../types/trading';
import { getTradeImage } from '../services/firestoreService';
import {
  calculateDashboardStats,
  exportTradesToCSV,
  formatMoney,
  formatPrice,
  formatSignedNumber,
  formatSignedPips,
} from '../utils/calculations';
import { exportTradesToExcel } from '../utils/excelExport';
import { ImagePreviewModal } from './ImagePreviewModal';

interface JournalTabProps {
  trades: TradeEntry[];
  account: TradingAccount;
  startingBalance: number;
  currency: DisplayCurrency;
  accountName: string;
  usdToIdrRate: number;
  ownerUid: string;
  onAddTrade: () => void;
  onEditTrade: (trade: TradeEntry) => void;
  onDeleteTrade: (tradeId: string) => Promise<void>;
}

export function JournalTab({
  trades,
  account,
  startingBalance,
  currency,
  accountName,
  usdToIdrRate,
  ownerUid,
  onAddTrade,
  onEditTrade,
  onDeleteTrade,
}: JournalTabProps) {
  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | TradeOutcome>('ALL');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | TradeDirection>('ALL');
  const [pairFilter, setPairFilter] = useState<string>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [previewTrade, setPreviewTrade] = useState<TradeEntry | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const handleOpenImage = async (trade: TradeEntry) => {
    setPreviewTrade(trade);
    setPreviewImage(null);
    setPreviewLoading(true);
    try {
      const data = await getTradeImage(ownerUid, trade.id);
      setPreviewImage(data);
    } catch {
      setPreviewImage(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const uniquePairs = useMemo(
    () => Array.from(new Set(trades.map((t) => t.pair))).sort(),
    [trades],
  );

  const filteredTrades = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...trades]
      .filter((t) => {
        if (outcomeFilter !== 'ALL' && t.outcome !== outcomeFilter) return false;
        if (directionFilter !== 'ALL' && t.direction !== directionFilter) return false;
        if (pairFilter !== 'ALL' && t.pair !== pairFilter) return false;
        if (!q) return true;
        return (
          t.pair.toLowerCase().includes(q) ||
          t.strategy.toLowerCase().includes(q) ||
          t.session.toLowerCase().includes(q) ||
          t.emotion.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.tradeDate.includes(q)
        );
      })
      .sort((a, b) => {
        const d = b.tradeDate.localeCompare(a.tradeDate);
        if (d !== 0) return d;
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      });
  }, [trades, search, outcomeFilter, directionFilter, pairFilter]);

  const filteredStats = useMemo(
    () => calculateDashboardStats(filteredTrades, startingBalance),
    [filteredTrades, startingBalance],
  );

  const handleConfirmDelete = async (id: string) => {
    try {
      setDeleting(true);
      await onDeleteTrade(id);
      setConfirmDeleteId(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      setExportingExcel(true);
      await exportTradesToExcel(filteredTrades, account, usdToIdrRate);
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Account Type & Note Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-bold text-orange-600 dark:text-orange-400">
            AKUN {account.tradingStyle.toUpperCase()}
          </span>
          <span className="text-neutral-400">·</span>
          <span className="font-semibold text-neutral-900 dark:text-white">{account.name}</span>
          <span className="font-mono text-neutral-500">({account.currency})</span>
        </div>
        {account.notes && (
          <p className="text-neutral-500 dark:text-neutral-400 truncate max-w-xl">
            Catatan: {account.notes}
          </p>
        )}
      </div>

      {/* Toolbar & Filters */}
      <div className="flex flex-col gap-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Segmented Status Filter */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-neutral-100 dark:bg-[#090909] p-1">
            {(['ALL', 'WIN', 'LOSS', 'BE', 'OPEN'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setOutcomeFilter(status)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  outcomeFilter === status
                    ? 'bg-white dark:bg-[#222226] text-neutral-900 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {status === 'ALL' ? 'Semua' : status}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pair, strategi, catatan..."
                className="h-9 w-full sm:w-56 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] pl-9 pr-3 text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <select
              value={pairFilter}
              onChange={(e) => setPairFilter(e.target.value)}
              aria-label="Filter pair"
              className="h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-2.5 font-mono text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
            >
              <option value="ALL">Semua Pair</option>
              {uniquePairs.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={directionFilter}
              onChange={(e) => setDirectionFilter(e.target.value as 'ALL' | TradeDirection)}
              aria-label="Filter arah"
              className="h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-2.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
            >
              <option value="ALL">Buy &amp; Sell</option>
              <option value="BUY">BUY saja</option>
              <option value="SELL">SELL saja</option>
            </select>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredTrades.length === 0 || exportingExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-orange-500/50 bg-orange-500/10 px-3 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-500/20 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {exportingExcel ? 'Membuat Excel...' : 'Excel (.xlsx)'}
            </button>

            <button
              type="button"
              onClick={() => exportTradesToCSV(filteredTrades, currency, accountName)}
              disabled={filteredTrades.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        </div>

        {/* Live Filtered Summary Bar */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-neutral-200 dark:border-neutral-800 pt-3 text-xs">
          <span className="text-neutral-500 dark:text-neutral-400">
            Menampilkan{' '}
            <strong className="font-mono text-neutral-900 dark:text-white tabular-nums">
              {filteredTrades.length}
            </strong>{' '}
            transaksi
          </span>
          <span className="text-neutral-500 dark:text-neutral-400">
            Net P/L Filter:{' '}
            <strong
              className={`font-mono tabular-nums ${
                filteredStats.netPnl > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : filteredStats.netPnl < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-neutral-900 dark:text-white'
              }`}
            >
              {formatMoney(filteredStats.netPnl, currency, usdToIdrRate, true)}
            </strong>
          </span>
          <span className="text-neutral-500 dark:text-neutral-400">
            Winrate Filter:{' '}
            <strong className="font-mono text-neutral-900 dark:text-white tabular-nums">
              {filteredStats.winrate.toFixed(1)}%
            </strong>{' '}
            ({filteredStats.wins}W / {filteredStats.losses}L / {filteredStats.breakevens}BE)
          </span>
          <span className="text-neutral-500 dark:text-neutral-400">
            Total Pips:{' '}
            <strong className="font-mono text-neutral-900 dark:text-white tabular-nums">
              {formatSignedPips(filteredStats.totalPips)}
            </strong>
          </span>
          <span className="text-neutral-500 dark:text-neutral-400">
            Max Beruntun:{' '}
            <strong className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
              {filteredStats.maxConsecutiveWins}W
            </strong>
            {' / '}
            <strong className="font-mono text-red-600 dark:text-red-400 tabular-nums">
              {filteredStats.maxConsecutiveLosses}L
            </strong>
          </span>
        </div>
      </div>

      {/* Data Grid */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] overflow-hidden">
        {filteredTrades.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="font-display text-base font-bold text-neutral-900 dark:text-white">
              Tidak ada transaksi yang cocok
            </p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              Ubah kata kunci pencarian atau filter, atau catat transaksi baru.
            </p>
            <button
              type="button"
              onClick={onAddTrade}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat Trade Baru
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0E0E10] text-neutral-500 dark:text-neutral-400">
                  <th className="py-3 pl-5 pr-3 font-medium">Tanggal</th>
                  <th className="py-3 px-3 font-medium">Pair &amp; Arah</th>
                  <th className="py-3 px-3 font-medium text-right">Lot</th>
                  <th className="py-3 px-3 font-medium text-right">Entry</th>
                  <th className="py-3 px-3 font-medium text-right">Exit</th>
                  <th className="py-3 px-3 font-medium text-right">Pips</th>
                  <th className="py-3 px-3 font-medium text-right">RR</th>
                  <th className="py-3 px-3 font-medium text-right">Net P/L</th>
                  <th className="py-3 px-3 font-medium">Hasil</th>
                  <th className="py-3 px-3 font-medium">Strategi &amp; Sesi</th>
                  <th className="py-3 px-3 font-medium">Emosi</th>
                  <th className="py-3 pl-3 pr-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                {filteredTrades.map((t) => (
                  <tr
                    key={t.id}
                    className="h-11 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                  >
                    <td className="py-2.5 pl-5 pr-3 font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                      {t.tradeDate}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                        {t.pair}
                      </span>
                      <span
                        className={`ml-2 font-mono font-medium ${
                          t.direction === 'BUY'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {t.direction}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {t.lotSize.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatPrice(t.entryPrice, t.pair)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {t.exitPrice > 0 ? formatPrice(t.exitPrice, t.pair) : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {t.outcome === 'OPEN' ? '-' : formatSignedPips(t.pips)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {t.rrRatio !== 0 ? `${formatSignedNumber(t.rrRatio, 2)}R` : '-'}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        t.netPnl > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : t.netPnl < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {t.outcome === 'OPEN' ? '-' : formatMoney(t.netPnl, currency, usdToIdrRate, true)}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">
                      <span
                        className={
                          t.outcome === 'WIN'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : t.outcome === 'LOSS'
                              ? 'text-red-600 dark:text-red-400'
                              : t.outcome === 'BE'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-sky-600 dark:text-sky-400'
                        }
                      >
                        {t.outcome}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                      <span>{t.strategy}</span>
                      <span className="mx-1.5 text-neutral-400">·</span>
                      <span className="text-neutral-500 dark:text-neutral-400">{t.session}</span>
                    </td>
                    <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                      {t.emotion}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                      {confirmDeleteId === t.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => handleConfirmDelete(t.id)}
                            className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-neutral-300 dark:border-neutral-700 px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          {t.hasImage && (
                            <button
                              type="button"
                              onClick={() => void handleOpenImage(t)}
                              aria-label={`Lihat foto analisa ${t.pair}`}
                              title="Lihat foto analisa chart"
                              className="flex h-7 w-7 items-center justify-center rounded-md text-orange-500 hover:bg-orange-500/15 transition-colors"
                            >
                              <ImageIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditTrade(t)}
                            aria-label={`Edit ${t.pair}`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-200 dark:hover:bg-neutral-700 hover:text-neutral-900 dark:hover:text-white transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(t.id)}
                            aria-label={`Hapus ${t.pair}`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-neutral-500 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ImagePreviewModal
        open={Boolean(previewTrade)}
        onClose={() => {
          setPreviewTrade(null);
          setPreviewImage(null);
        }}
        title={
          previewTrade
            ? `Foto Analisa — ${previewTrade.pair} ${previewTrade.direction}`
            : 'Foto Analisa'
        }
        subtitle={
          previewTrade
            ? `${previewTrade.tradeDate} · ${previewTrade.strategy} · ${previewTrade.outcome}${
                previewTrade.outcome === 'OPEN'
                  ? ''
                  : ` · ${formatMoney(previewTrade.netPnl, currency, usdToIdrRate, true)}`
              }`
            : undefined
        }
        notes={previewTrade?.notes}
        imageData={previewImage}
        loading={previewLoading}
      />
    </div>
  );
}
