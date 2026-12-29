import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Database, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import {
  BreakdownStat,
  DashboardStats,
  DisplayCurrency,
  EquityPoint,
  TradeEntry,
  TradingAccount,
} from '../types/trading';
import {
  calculateProbabilityMetrics,
  formatAxisMoney,
  formatMoney,
  formatSignedNumber,
  formatSignedPips,
} from '../utils/calculations';

interface OverviewTabProps {
  account: TradingAccount;
  usdToIdrRate: number;
  trades: TradeEntry[];
  stats: DashboardStats;
  equityCurve: EquityPoint[];
  pairBreakdown: BreakdownStat[];
  loading: boolean;
  onAddTrade: () => void;
  onEditTrade: (trade: TradeEntry) => void;
  onSeedSamples: () => Promise<void>;
  seeding: boolean;
  onGoToJournal: () => void;
  onGoToProbability: () => void;
}

export function OverviewTab({
  account,
  usdToIdrRate,
  trades,
  stats,
  equityCurve,
  pairBreakdown,
  loading,
  onAddTrade,
  onEditTrade,
  onSeedSamples,
  seeding,
  onGoToJournal,
  onGoToProbability,
}: OverviewTabProps) {
  const currency: DisplayCurrency = account.currency || 'USD';
  const rate = usdToIdrRate || 16200;
  const prob = calculateProbabilityMetrics(stats, Math.min(3, Math.max(0.5, account.maxDailyLossPct / 2)));

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] lg:col-span-8" />
          <div className="h-80 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (trades.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] px-6 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
          <TrendingUp className="h-7 w-7" />
        </div>
        <h2 className="mt-5 font-display text-2xl font-bold text-neutral-900 dark:text-white">
          Jurnal Trading Anda Masih Kosong
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
          Catat posisi trading pertama Anda untuk melihat perhitungan profit/loss otomatis, winrate, kurva ekuitas, dan analisis strategi NMC FX.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onAddTrade}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-orange-600 px-6 text-sm font-semibold text-white hover:bg-orange-500 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Catat Trade Pertama
          </button>
          <button
            type="button"
            onClick={onSeedSamples}
            disabled={seeding}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-neutral-300 dark:border-neutral-700 px-6 text-sm font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Database className="h-4 w-4" />
            {seeding ? 'Memuat Contoh...' : 'Muat 8 Data Contoh'}
          </button>
        </div>
      </div>
    );
  }

  const pieData = [
    { name: 'Win', value: stats.wins, color: '#10b981' },
    { name: 'Loss', value: stats.losses, color: '#ef4444' },
    { name: 'BE', value: stats.breakevens, color: '#f59e0b' },
  ].filter((d) => d.value > 0);

  const targetPct =
    account.monthlyTarget > 0
      ? Math.max(0, Math.min(100, (stats.netPnl / account.monthlyTarget) * 100))
      : 0;

  const recentTrades = [...trades]
    .sort((a, b) => {
      const d = b.tradeDate.localeCompare(a.tradeDate);
      if (d !== 0) return d;
      return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
    })
    .slice(0, 6);

  const maxAbsPairPnl = Math.max(
    1,
    ...pairBreakdown.map((p) => Math.abs(p.netPnl)),
  );

  const isPositiveNet = stats.netPnl >= 0;

  return (
    <div className="space-y-6">
      {/* Active Account Type & Note Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-mono font-bold text-orange-600 dark:text-orange-400">
            AKUN {account.tradingStyle.toUpperCase()}
          </span>
          <span className="text-neutral-400">·</span>
          <span className="font-semibold text-neutral-900 dark:text-white truncate">
            {account.name}
          </span>
          {account.notes && (
            <>
              <span className="hidden sm:inline text-neutral-400">—</span>
              <span className="text-neutral-500 dark:text-neutral-400 truncate max-w-md">
                {account.notes}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onGoToProbability}
          className="inline-flex items-center gap-1.5 font-semibold text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap shrink-0"
        >
          <Activity className="h-3.5 w-3.5" />
          <span>
            {prob.edgeStatus} ({prob.edgePct > 0 ? '+' : ''}
            {prob.edgePct.toFixed(1)}% Edge) →
          </span>
        </button>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Net P/L */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-5">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Profit / Loss Bersih</span>
            {isPositiveNet ? (
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-500" />
            )}
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight ${
              stats.netPnl > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : stats.netPnl < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-neutral-900 dark:text-white'
            }`}
          >
            {formatMoney(stats.netPnl, currency, rate, true)}
          </p>
          <p className="mt-1.5 font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            {formatSignedNumber(stats.returnPct, 2)}% dari modal · {formatSignedPips(stats.totalPips)} pips
          </p>
        </div>

        {/* Winrate */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-5">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Winrate Keseluruhan</span>
            <span className="font-mono tabular-nums text-neutral-400">
              {stats.closedTrades} closed
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-neutral-900 dark:text-white">
            {stats.winrate.toFixed(1)}%
          </p>
          <p className="mt-1.5 font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            {stats.wins} Win · {stats.losses} Loss · {stats.breakevens} BE
          </p>
        </div>

        {/* Profit Factor */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-5">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Profit Factor</span>
            <span className="font-mono tabular-nums text-neutral-400">
              Avg RR {formatSignedNumber(stats.avgRR, 2)}R
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-neutral-900 dark:text-white">
            {stats.profitFactor >= 99 ? '∞' : stats.profitFactor.toFixed(2)}
          </p>
          <p className="mt-1.5 font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            Ekspektasi {formatMoney(stats.expectancy, currency, rate, true)}/trade
          </p>
        </div>

        {/* Balance & Drawdown */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-5">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Ekuitas Saat Ini</span>
            <span className="font-mono tabular-nums text-neutral-400">
              {stats.currentStreak.count > 0
                ? `${stats.currentStreak.count} ${stats.currentStreak.type === 'WIN' ? 'W' : 'L'} beruntun`
                : 'Belum ada streak'}
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-neutral-900 dark:text-white">
            {formatMoney(stats.currentBalance, currency, rate)}
          </p>
          <p className="mt-1.5 font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            Max Drawdown {stats.maxDrawdownPct.toFixed(2)}% ({formatMoney(stats.maxDrawdownUsd, currency, rate)})
          </p>
        </div>
      </div>

      {/* Secondary Stats Strip: Total Trade, Consecutive Profit/Loss, Total Pips, Probabilitas */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] px-5 py-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Total Trade</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white">
            {stats.totalTrades} Trade
          </p>
          <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
            {stats.closedTrades} closed · {stats.openTrades} open
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] px-5 py-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Consecutive Profit</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.maxConsecutiveWins}x Win
          </p>
          <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
            Max beruntun · Aktif:{' '}
            {stats.currentStreak.type === 'WIN' ? `${stats.currentStreak.count}x` : '0x'}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] px-5 py-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Consecutive Loss</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-red-600 dark:text-red-400">
            {stats.maxConsecutiveLosses}x Loss
          </p>
          <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
            Max beruntun · Aktif:{' '}
            {stats.currentStreak.type === 'LOSS' ? `${stats.currentStreak.count}x` : '0x'}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] px-5 py-4">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Total Pips &amp; Prob. Win</p>
          <p
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              stats.totalPips > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : stats.totalPips < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-neutral-900 dark:text-white'
            }`}
          >
            {formatSignedPips(stats.totalPips)} pips
          </p>
          <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
            Avg {formatSignedPips(stats.avgPips)} · Prob. {prob.winProbability.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Main Chart Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Equity Curve */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
                Kurva Pertumbuhan Ekuitas
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {account.name} · Modal awal{' '}
                {account.startingBalance > 0
                  ? formatMoney(account.startingBalance, currency, rate)
                  : 'Belum diisi'}{' '}
                · {stats.openTrades} open
              </p>
            </div>
            <p className="font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
              Terbaik {formatMoney(stats.bestTrade, currency, rate, true)} · Terburuk{' '}
              {formatMoney(stats.worstTrade, currency, rate, true)}
            </p>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={equityCurve} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={isPositiveNet ? '#10b981' : '#ef4444'}
                      stopOpacity={0.28}
                    />
                    <stop
                      offset="95%"
                      stopColor={isPositiveNet ? '#10b981' : '#ef4444'}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                  tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#121214',
                    borderColor: '#222226',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                    fontFamily: 'JetBrains Mono',
                  }}
                  formatter={(value) => [
                    formatMoney(Number(value), currency, rate),
                    'Ekuitas',
                  ]}
                  labelFormatter={(label, payload) => {
                    const pt = payload?.[0]?.payload as EquityPoint | undefined;
                    return pt ? `${pt.label} (${label})` : String(label);
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="balance"
                  stroke={isPositiveNet ? '#10b981' : '#ef4444'}
                  strokeWidth={2.2}
                  fill="url(#equityGrad)"
                  dot={{ r: 3, fill: isPositiveNet ? '#10b981' : '#ef4444' }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Win/Loss Distribution + Monthly Target */}
        <div className="flex flex-col justify-between rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-4">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
              Distribusi Win / Loss
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Rasio rata-rata profit dibanding loss
            </p>
          </div>

          <div className="relative mx-auto my-2 h-[170px] w-full max-w-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData.length > 0 ? pieData : [{ name: 'Kosong', value: 1, color: '#334155' }]}
                  innerRadius={52}
                  outerRadius={74}
                  paddingAngle={pieData.length > 1 ? 3 : 0}
                  dataKey="value"
                  stroke="none"
                >
                  {(pieData.length > 0 ? pieData : [{ name: 'Kosong', value: 1, color: '#334155' }]).map(
                    (entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ),
                  )}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
                {stats.winrate.toFixed(0)}%
              </span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Winrate
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 dark:border-neutral-800 pt-4 text-xs">
            <div>
              <p className="text-neutral-500 dark:text-neutral-400">Rata-rata Win</p>
              <p className="mt-0.5 font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatMoney(stats.avgWin, currency, rate, true)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-neutral-500 dark:text-neutral-400">Rata-rata Loss</p>
              <p className="mt-0.5 font-mono font-semibold text-red-600 dark:text-red-400 tabular-nums">
                {stats.avgLoss > 0 ? formatMoney(-stats.avgLoss, currency, rate, true) : formatMoney(0, currency, rate)}
              </p>
            </div>
          </div>

          {account.monthlyTarget > 0 && (
            <div className="mt-4 border-t border-neutral-200 dark:border-neutral-800 pt-4">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-neutral-500 dark:text-neutral-400">Target Profit</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  {targetPct.toFixed(0)}% · {formatMoney(account.monthlyTarget, currency, rate)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                <div
                  className="h-full bg-orange-500 transition-all duration-300"
                  style={{ width: `${targetPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Pair Performance + Recent Trades */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Pair Performance */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
            Performa per Pair
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-5">
            Net P/L dan winrate dari setiap instrumen
          </p>

          <div className="space-y-4">
            {pairBreakdown.slice(0, 6).map((item) => {
              const widthPct = Math.max(6, (Math.abs(item.netPnl) / maxAbsPairPnl) * 100);
              const positive = item.netPnl >= 0;
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                        {item.label}
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {item.trades} trade · WR {item.winrate.toFixed(0)}%
                      </span>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        positive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatMoney(item.netPnl, currency, rate, true)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/80 dark:bg-neutral-800">
                    <div
                      className={`h-full rounded-full ${positive ? 'bg-emerald-500' : 'bg-red-500'}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Trades */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
                Transaksi Terbaru
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Klik baris untuk melihat atau mengedit detail
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToJournal}
              className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap"
            >
              Lihat Semua
            </button>
          </div>

          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400">
                  <th className="py-2.5 pr-3 font-medium">Tanggal</th>
                  <th className="py-2.5 px-3 font-medium">Pair &amp; Arah</th>
                  <th className="py-2.5 px-3 font-medium text-right">Lot</th>
                  <th className="py-2.5 px-3 font-medium text-right">Pips</th>
                  <th className="py-2.5 px-3 font-medium text-right">Net P/L</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Hasil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                {recentTrades.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => onEditTrade(t)}
                    className="h-10 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                  >
                    <td className="py-2.5 pr-3 font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap">
                      {t.tradeDate}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                        {t.pair}
                      </span>
                      <span
                        className={`ml-2 font-mono text-xs font-medium ${
                          t.direction === 'BUY'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {t.direction}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-neutral-700 dark:text-neutral-300">
                      {t.lotSize.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-neutral-700 dark:text-neutral-300">
                      {t.outcome === 'OPEN' ? '-' : formatSignedPips(t.pips)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                        t.netPnl > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : t.netPnl < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {t.outcome === 'OPEN' ? '-' : formatMoney(t.netPnl, currency, rate, true)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-xs font-semibold whitespace-nowrap">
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
