import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, ShieldCheck, Target, TrendingUp } from 'lucide-react';
import {
  DashboardStats,
  DisplayCurrency,
  TradeEntry,
  TradingAccount,
} from '../types/trading';
import {
  buildBreakdown,
  calculateProbabilityMetrics,
  formatAxisMoney,
  formatMoney,
  formatSignedPips,
  simulateProbabilityScenario,
} from '../utils/calculations';

interface ProbabilityTabProps {
  account: TradingAccount;
  trades: TradeEntry[];
  stats: DashboardStats;
  usdToIdrRate: number;
  onAddTrade: () => void;
}

export function ProbabilityTab({
  account,
  trades,
  stats,
  usdToIdrRate,
  onAddTrade,
}: ProbabilityTabProps) {
  const currency: DisplayCurrency = account.currency || 'USD';
  const defaultRisk = Math.min(3, Math.max(0.5, Number((account.maxDailyLossPct / 2).toFixed(1)) || 1));

  const [riskPerTrade, setRiskPerTrade] = useState<number>(defaultRisk);
  const [simWinrate, setSimWinrate] = useState<number>(() =>
    stats.closedTrades >= 3 ? Math.min(90, Math.max(15, Math.round(stats.winrate))) : 55,
  );
  const [simRR, setSimRR] = useState<number>(() =>
    stats.avgLoss > 0 && stats.avgWin > 0
      ? Math.min(5, Math.max(0.5, Number((stats.avgWin / stats.avgLoss).toFixed(1))))
      : 2.0,
  );
  const [simTrades, setSimTrades] = useState<number>(30);
  const [simRisk, setSimRisk] = useState<number>(defaultRisk);
  const [simTargetPct, setSimTargetPct] = useState<number>(() =>
    account.startingBalance > 0 && account.monthlyTarget > 0
      ? Math.min(100, Math.max(5, Math.round((account.monthlyTarget / account.startingBalance) * 100)))
      : 15,
  );

  const prob = useMemo(
    () => calculateProbabilityMetrics(stats, riskPerTrade),
    [stats, riskPerTrade],
  );

  const simulation = useMemo(
    () =>
      simulateProbabilityScenario(
        stats.currentBalance || account.startingBalance,
        simWinrate,
        simRR,
        simRisk,
        simTrades,
        simTargetPct,
      ),
    [stats.currentBalance, account.startingBalance, simWinrate, simRR, simRisk, simTrades, simTargetPct],
  );

  const pairProb = useMemo(() => {
    const items = buildBreakdown(trades, (t) => t.pair);
    return items.map((row) => {
      const closed = row.wins + row.losses;
      const winPct = closed > 0 ? (row.wins / closed) * 100 : 0;
      const rr = row.avgRR > 0 ? row.avgRR : 1.5;
      const beWr = (1 / (1 + rr)) * 100;
      const edge = closed > 0 ? winPct - beWr : 0;
      return { ...row, beWr, edge };
    });
  }, [trades]);

  const strategyProb = useMemo(() => {
    const items = buildBreakdown(trades, (t) => t.strategy);
    return items.map((row) => {
      const closed = row.wins + row.losses;
      const winPct = closed > 0 ? (row.wins / closed) * 100 : 0;
      const rr = row.avgRR > 0 ? row.avgRR : 1.5;
      const beWr = (1 / (1 + rr)) * 100;
      const edge = closed > 0 ? winPct - beWr : 0;
      return { ...row, beWr, edge };
    });
  }, [trades]);

  const applyAccountStatsToSim = () => {
    if (stats.closedTrades < 1) return;
    setSimWinrate(Math.min(90, Math.max(15, Math.round(prob.decisiveWinProbability || stats.winrate))));
    if (prob.payoffRatio > 0) {
      setSimRR(Math.min(5, Math.max(0.5, Number(prob.payoffRatio.toFixed(1)))));
    }
  };

  const edgeColor =
    prob.edgeStatus === 'Edge Positif'
      ? 'text-emerald-600 dark:text-emerald-400'
      : prob.edgeStatus === 'Edge Negatif'
        ? 'text-red-600 dark:text-red-400'
        : 'text-orange-600 dark:text-orange-400';

  return (
    <div className="space-y-6">
      {/* Top Status & Probability Overview */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-orange-600 dark:text-orange-400">
              <Activity className="h-4 w-4" />
              <span>Analisis Probabilitas Statistik · Akun {account.tradingStyle}</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-neutral-900 dark:text-white">
              Status Keunggulan: <span className={edgeColor}>{prob.edgeStatus}</span>
            </h2>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              Dihitung dari {prob.sampleSize} transaksi closed (Kepercayaan sampel:{' '}
              <strong className="text-neutral-900 dark:text-white">{prob.sampleConfidence}</strong>).
              {account.notes ? ` · Catatan: ${account.notes}` : ''}
            </p>
          </div>

          {stats.closedTrades === 0 && (
            <button
              type="button"
              onClick={onAddTrade}
              className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 transition-colors whitespace-nowrap shrink-0"
            >
              Catat Trade Pertama
            </button>
          )}
        </div>

        {/* 4 Probability KPIs */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Probabilitas Win</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {prob.winProbability.toFixed(1)}%
            </p>
            <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              Loss {prob.lossProbability.toFixed(1)}% · BE {prob.beProbability.toFixed(1)}%
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Winrate Minimal Impas</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
              {prob.breakevenWinrate.toFixed(1)}%
            </p>
            <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              Payoff Ratio 1:{prob.payoffRatio.toFixed(2)}
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Edge &amp; Expectancy</p>
            <p
              className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
                prob.edgePct > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : prob.edgePct < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-neutral-900 dark:text-white'
              }`}
            >
              {prob.edgePct > 0 ? '+' : ''}
              {prob.edgePct.toFixed(1)}%
            </p>
            <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              {prob.expectancyR >= 0 ? '+' : ''}
              {prob.expectancyR.toFixed(2)}R / {formatMoney(prob.expectancyMoney, currency, usdToIdrRate, true)}
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Risiko Aman (Half-Kelly)</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-orange-500">
              {prob.halfKellyPct.toFixed(2)}%
            </p>
            <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              Kelly penuh: {prob.kellyPct.toFixed(1)}%
            </p>
          </div>
        </div>

        {/* Additional Key Metrics: Total Trade, Consecutive Profit/Loss, Total Pips */}
        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Total Trade</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
              {stats.totalTrades}
            </p>
            <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              {stats.closedTrades} closed · {stats.openTrades} open
            </p>
          </div>

          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Consecutive Profit</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {stats.maxConsecutiveWins}x Win
            </p>
            <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              Berjalan:{' '}
              {stats.currentStreak.type === 'WIN' ? `${stats.currentStreak.count}x Win` : '0x'}
            </p>
          </div>

          <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Consecutive Loss</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
              {stats.maxConsecutiveLosses}x Loss
            </p>
            <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              Berjalan:{' '}
              {stats.currentStreak.type === 'LOSS' ? `${stats.currentStreak.count}x Loss` : '0x'}
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Total Pips</p>
            <p
              className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
                stats.totalPips > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : stats.totalPips < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-neutral-900 dark:text-white'
              }`}
            >
              {formatSignedPips(stats.totalPips)}
            </p>
            <p className="mt-1 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              Avg {formatSignedPips(stats.avgPips)} · W {formatSignedPips(stats.totalWinPips)}
            </p>
          </div>
        </div>

        {/* Visual Distribution Split Bar */}
        <div className="mt-5">
          <div className="flex items-center justify-between text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">
            <span>Distribusi Peluang Hasil per Transaksi</span>
            <span className="font-mono tabular-nums">
              Win {prob.winProbability.toFixed(1)}% · BE {prob.beProbability.toFixed(1)}% · Loss{' '}
              {prob.lossProbability.toFixed(1)}%
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
            {stats.closedTrades > 0 ? (
              <>
                <div
                  className="bg-emerald-500 transition-all duration-300"
                  style={{ width: `${prob.winProbability}%` }}
                />
                <div
                  className="bg-amber-400 transition-all duration-300"
                  style={{ width: `${prob.beProbability}%` }}
                />
                <div
                  className="bg-red-500 transition-all duration-300"
                  style={{ width: `${prob.lossProbability}%` }}
                />
              </>
            ) : (
              <div className="w-full bg-neutral-300 dark:bg-neutral-700" />
            )}
          </div>
        </div>
      </div>

      {/* Interactive Probability Scenario Simulator */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h3 className="font-display text-base font-bold text-neutral-900 dark:text-white">
              Simulator Probabilitas Skenario (Distribusi Binomial)
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Uji peluang profit, peluang mencapai target, dan rentang ekuitas Optimis vs Konservatif.
            </p>
          </div>
          {stats.closedTrades >= 1 && (
            <button
              type="button"
              onClick={applyAccountStatsToSim}
              className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-500/20 transition-colors whitespace-nowrap shrink-0"
            >
              Pakai Statistik Akun Ini
            </button>
          )}
        </div>

        {/* Result Highlight Strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 mb-6">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
            <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-300">
                Peluang Profit (di atas modal)
              </p>
              <p className="font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {simulation.probProfitPct.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-orange-500/30 bg-orange-500/10 px-4 py-3">
            <Target className="h-5 w-5 text-orange-600 dark:text-orange-400 shrink-0" />
            <div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-300">
                Peluang Capai Target +{simTargetPct}%
              </p>
              <p className="font-mono text-lg font-bold tabular-nums text-orange-600 dark:text-orange-400">
                {simulation.probTargetPct.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3">
            <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" />
            <div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-300">
                Peluang Rugi (di bawah modal)
              </p>
              <p className="font-mono text-lg font-bold tabular-nums text-red-700 dark:text-red-300">
                {simulation.probLossPct.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-600 dark:text-neutral-400">Asumsi Winrate</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  {simWinrate}%
                </span>
              </div>
              <input
                type="range"
                min="15"
                max="90"
                value={simWinrate}
                onChange={(e) => setSimWinrate(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-600 dark:text-neutral-400">Rata-rata Risk:Reward</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  1 : {simRR.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="5"
                step="0.1"
                value={simRR}
                onChange={(e) => setSimRR(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-600 dark:text-neutral-400">Risiko per Trade</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  {simRisk.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="5"
                step="0.1"
                value={simRisk}
                onChange={(e) => setSimRisk(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-600 dark:text-neutral-400">Jumlah Transaksi</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  {simTrades} trade
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                value={simTrades}
                onChange={(e) => setSimTrades(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-600 dark:text-neutral-400">Target Profit</span>
                <span className="font-mono font-semibold text-orange-500 tabular-nums">
                  +{simTargetPct}%
                </span>
              </div>
              <input
                type="range"
                min="5"
                max="100"
                step="5"
                value={simTargetPct}
                onChange={(e) => setSimTargetPct(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#090909] p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-neutral-500">Optimis (+1 SD)</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatMoney(simulation.finalOptimistic, currency, usdToIdrRate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Ekspektasi Rata-rata</span>
                <span className="font-mono font-bold text-orange-500 tabular-nums">
                  {formatMoney(simulation.finalExpected, currency, usdToIdrRate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Konservatif (-1 SD)</span>
                <span className="font-mono font-semibold text-red-600 dark:text-red-400 tabular-nums">
                  {formatMoney(simulation.finalConservative, currency, usdToIdrRate)}
                </span>
              </div>
            </div>
          </div>

          <div className="h-[310px] lg:col-span-8">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={simulation.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="probBandGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis
                  dataKey="trade"
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `#${v}`}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={78}
                  tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
                />
                <ReferenceLine
                  y={stats.currentBalance || account.startingBalance}
                  stroke="#94a3b8"
                  strokeDasharray="4 4"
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
                  labelFormatter={(v) => `Setelah Trade #${v}`}
                  formatter={(value, name) => [
                    formatMoney(Number(value), currency, usdToIdrRate),
                    name === 'optimistic'
                      ? 'Optimis (+1 SD)'
                      : name === 'expected'
                        ? 'Ekspektasi'
                        : 'Konservatif (-1 SD)',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="optimistic"
                  stroke="#10b981"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  fill="url(#probBandGrad)"
                />
                <Line
                  type="monotone"
                  dataKey="expected"
                  stroke="#f97316"
                  strokeWidth={2.6}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="conservative"
                  stroke="#ef4444"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Losing Streak & Winning Streak Probabilities */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-neutral-900 dark:text-white">
                Probabilitas Loss Beruntun (Losing Streak)
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Peluang mengalami kerugian beruntun &amp; estimasi penurunan modal.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-neutral-500 dark:text-neutral-400">Risiko/Trade:</span>
              <input
                type="number"
                min="0.1"
                max="10"
                step="0.1"
                value={riskPerTrade}
                onChange={(e) => setRiskPerTrade(Math.max(0.1, Math.min(10, parseFloat(e.target.value) || 1)))}
                className="h-8 w-16 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-2 text-center font-mono text-xs tabular-nums text-neutral-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
              <span className="font-mono text-neutral-500">%</span>
            </div>
          </div>

          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
                  <th className="py-2 pr-3 font-medium">Streak Loss</th>
                  <th className="py-2 px-3 font-medium text-right">Peluang Terjadi</th>
                  <th className="py-2 px-3 font-medium">Skala Risiko</th>
                  <th className="py-2 pl-3 font-medium text-right">Est. Drawdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                {prob.losingStreaks.map((row) => (
                  <tr key={row.streak} className="h-10">
                    <td className="py-2 pr-3 font-mono font-semibold text-neutral-900 dark:text-white">
                      {row.streak}x Loss beruntun
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                      {row.probabilityPct.toFixed(2)}%
                    </td>
                    <td className="py-2 px-3 w-36">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                        <div
                          className="h-full rounded-full bg-red-500"
                          style={{ width: `${Math.min(100, row.probabilityPct)}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2 pl-3 text-right font-mono font-semibold tabular-nums text-neutral-700 dark:text-neutral-300">
                      -{row.estimatedDrawdownPct.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <h3 className="font-display text-base font-bold text-neutral-900 dark:text-white">
                Probabilitas Win Beruntun
              </h3>
            </div>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 mb-4">
              Peluang meraih kemenangan beruntun berdasarkan winrate saat ini ({prob.winProbability.toFixed(1)}%).
            </p>

            <div className="space-y-3">
              {prob.winningStreaks.map((row) => (
                <div key={row.streak}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                      {row.streak}x Win beruntun
                    </span>
                    <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {row.probabilityPct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.min(100, row.probabilityPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-orange-500/25 bg-orange-500/5 p-3.5 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
            <strong className="text-orange-600 dark:text-orange-400">Saran Disiplin NMC FX:</strong>{' '}
            {prob.sampleSize < 10
              ? 'Catat minimal 10–30 transaksi pada akun ini agar estimasi probabilitas lebih stabil.'
              : prob.edgePct > 0
                ? `Sistem Anda memiliki edge positif (+${prob.edgePct.toFixed(1)}%). Pertahankan risiko maksimal sekitar ${Math.max(0.5, prob.halfKellyPct).toFixed(1)}% per trade agar tahan terhadap streak loss.`
                : 'Saat ini edge masih negatif/impas. Fokus tingkatkan rasio Risk:Reward atau seleksi setup dengan probabilitas lebih tinggi.'}
          </div>
        </div>
      </div>

      {/* Edge Probability Breakdown by Pair & Strategy */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {[
          { title: 'Probabilitas & Edge per Pair', rows: pairProb },
          { title: 'Probabilitas & Edge per Strategi', rows: strategyProb },
        ].map((section) => (
          <div
            key={section.title}
            className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6"
          >
            <h3 className="font-display text-base font-bold text-neutral-900 dark:text-white mb-4">
              {section.title}
            </h3>
            {section.rows.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                Belum ada transaksi closed untuk dianalisis.
              </p>
            ) : (
              <div className="overflow-x-auto -mx-6 px-6">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
                      <th className="py-2 pr-3 font-medium">Nama</th>
                      <th className="py-2 px-2 font-medium text-right">Trade</th>
                      <th className="py-2 px-2 font-medium text-right">Prob Win</th>
                      <th className="py-2 px-2 font-medium text-right">BEP WR</th>
                      <th className="py-2 pl-2 font-medium text-right">Edge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                    {section.rows.map((row) => (
                      <tr key={row.label} className="h-10">
                        <td className="py-2 pr-3 font-semibold text-neutral-900 dark:text-neutral-100">
                          {row.label}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-neutral-500">
                          {row.trades}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums text-neutral-900 dark:text-white">
                          {row.winrate.toFixed(1)}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-neutral-500">
                          {row.beWr.toFixed(1)}%
                        </td>
                        <td
                          className={`py-2 pl-2 text-right font-mono font-bold tabular-nums ${
                            row.edge > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : row.edge < 0
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-neutral-500'
                          }`}
                        >
                          {row.edge > 0 ? '+' : ''}
                          {row.edge.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
