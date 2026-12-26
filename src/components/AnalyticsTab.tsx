import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  startOfMonth,
  subMonths,
} from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  BreakdownStat,
  DisplayCurrency,
  TradeEntry,
} from '../types/trading';
import {
  buildBreakdown,
  formatAxisMoney,
  formatMoney,
  formatSignedNumber,
} from '../utils/calculations';

interface AnalyticsTabProps {
  trades: TradeEntry[];
  currency: DisplayCurrency;
  usdToIdrRate: number;
}

function BreakdownTable({
  title,
  subtitle,
  items,
  currency,
  rate,
}: {
  title: string;
  subtitle: string;
  items: BreakdownStat[];
  currency: DisplayCurrency;
  rate: number;
}) {
  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6">
      <h3 className="font-display text-base font-bold text-neutral-900 dark:text-white">
        {title}
      </h3>
      <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">{subtitle}</p>

      {items.length === 0 ? (
        <p className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
          Belum ada data transaksi closed.
        </p>
      ) : (
        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full min-w-[400px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
                <th className="py-2 pr-3 font-medium">Kategori</th>
                <th className="py-2 px-2 font-medium text-right">Trade</th>
                <th className="py-2 px-2 font-medium text-right">Winrate</th>
                <th className="py-2 px-2 font-medium text-right">Avg RR</th>
                <th className="py-2 pl-2 font-medium text-right">Net P/L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
              {items.map((row) => (
                <tr key={row.label} className="h-10">
                  <td className="py-2 pr-3 font-medium text-neutral-900 dark:text-neutral-100">
                    {row.label}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    {row.trades} ({row.wins}W/{row.losses}L)
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums text-neutral-900 dark:text-white">
                    {row.winrate.toFixed(1)}%
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                    {formatSignedNumber(row.avgRR, 2)}R
                  </td>
                  <td
                    className={`py-2 pl-2 text-right font-mono font-semibold tabular-nums ${
                      row.netPnl > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : row.netPnl < 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    {formatMoney(row.netPnl, currency, rate, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AnalyticsTab({ trades, currency, usdToIdrRate }: AnalyticsTabProps) {
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());

  const closedTrades = useMemo(
    () => trades.filter((t) => t.outcome !== 'OPEN'),
    [trades],
  );

  const pairStats = useMemo(() => buildBreakdown(trades, (t) => t.pair), [trades]);
  const strategyStats = useMemo(() => buildBreakdown(trades, (t) => t.strategy), [trades]);
  const emotionStats = useMemo(() => buildBreakdown(trades, (t) => t.emotion), [trades]);
  const sessionStats = useMemo(() => buildBreakdown(trades, (t) => t.session), [trades]);

  // Daily P/L map for calendar
  const dailyMap = useMemo(() => {
    const map = new Map<string, { pnl: number; count: number; wins: number }>();
    for (const t of closedTrades) {
      const prev = map.get(t.tradeDate) || { pnl: 0, count: 0, wins: 0 };
      prev.pnl += t.netPnl;
      prev.count += 1;
      if (t.outcome === 'WIN') prev.wins += 1;
      map.set(t.tradeDate, prev);
    }
    return map;
  }, [closedTrades]);

  const monthDays = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const startOffset = useMemo(() => {
    const dow = getDay(startOfMonth(currentMonth)); // 0=Sun
    return dow === 0 ? 6 : dow - 1; // Monday start
  }, [currentMonth]);

  const monthSummary = useMemo(() => {
    const prefix = format(currentMonth, 'yyyy-MM');
    const items = closedTrades.filter((t) => t.tradeDate.startsWith(prefix));
    const pnl = items.reduce((s, i) => s + i.netPnl, 0);
    const wins = items.filter((i) => i.outcome === 'WIN').length;
    const wr = items.length > 0 ? (wins / items.length) * 100 : 0;
    return { count: items.length, pnl, wr };
  }, [closedTrades, currentMonth]);

  return (
    <div className="space-y-6">
      {/* Monthly P/L Calendar */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
              Kalender Profit / Loss Bulanan
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {monthSummary.count} transaksi · Winrate{' '}
              <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                {monthSummary.wr.toFixed(1)}%
              </span>{' '}
              · Total{' '}
              <span
                className={`font-mono font-semibold tabular-nums ${
                  monthSummary.pnl >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatMoney(monthSummary.pnl, currency, usdToIdrRate, true)}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
              aria-label="Bulan sebelumnya"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[140px] text-center font-display text-sm font-bold text-neutral-900 dark:text-white capitalize">
              {format(currentMonth, 'MMMM yyyy', { locale: localeId })}
            </span>
            <button
              type="button"
              onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
              aria-label="Bulan berikutnya"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-2">
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {Array.from({ length: startOffset }).map((_, idx) => (
            <div key={`empty-${idx}`} className="min-h-[60px] sm:min-h-[76px]" />
          ))}
          {monthDays.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const entry = dailyMap.get(key);
            const isWin = entry && entry.pnl > 0;
            const isLoss = entry && entry.pnl < 0;

            return (
              <div
                key={key}
                className={`flex min-h-[60px] sm:min-h-[76px] flex-col justify-between rounded-lg border p-1.5 sm:p-2 transition-colors ${
                  isWin
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : isLoss
                      ? 'border-red-500/40 bg-red-500/10'
                      : entry
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : 'border-neutral-200/70 dark:border-neutral-800/80 bg-neutral-50/50 dark:bg-[#090909]/60'
                }`}
              >
                <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {format(day, 'd')}
                </span>
                {entry && (
                  <div className="mt-1">
                    <p
                      className={`font-mono text-[10px] sm:text-xs font-bold tabular-nums leading-tight truncate ${
                        isWin
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : isLoss
                            ? 'text-red-700 dark:text-red-300'
                            : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {formatMoney(entry.pnl, currency, usdToIdrRate, true)}
                    </p>
                    <p className="hidden sm:block text-[10px] text-neutral-500 dark:text-neutral-400">
                      {entry.count} trade
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* P/L by Pair Bar Chart */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6">
        <h3 className="font-display text-base font-bold text-neutral-900 dark:text-white">
          Grafik Profit / Loss per Pair
        </h3>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-5">
          Perbandingan kontribusi bersih setiap instrumen terhadap akun
        </p>

        {pairStats.length === 0 ? (
          <p className="py-12 text-center text-xs text-neutral-500 dark:text-neutral-400">
            Tambahkan transaksi closed untuk melihat grafik pair.
          </p>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pairStats} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                  tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
                />
                <ReferenceLine y={0} stroke="#64748b" strokeOpacity={0.5} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#121214',
                    borderColor: '#222226',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                    fontFamily: 'JetBrains Mono',
                  }}
                  formatter={(value) => [
                    formatMoney(Number(value), currency, usdToIdrRate, true),
                    'Net P/L',
                  ]}
                />
                <Bar dataKey="netPnl" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {pairStats.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.netPnl >= 0 ? '#10b981' : '#ef4444'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Strategy, Emotion, Session Breakdowns */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <BreakdownTable
          title="Performa per Strategi"
          subtitle="Setup mana yang memberikan winrate dan profit terbaik"
          items={strategyStats}
          currency={currency}
          rate={usdToIdrRate}
        />
        <BreakdownTable
          title="Analisis Psikologi & Emosi"
          subtitle="Hubungan antara kondisi emosi saat entry dengan hasil trade"
          items={emotionStats}
          currency={currency}
          rate={usdToIdrRate}
        />
      </div>

      <BreakdownTable
        title="Performa per Sesi Trading"
        subtitle="Bandingkan efektivitas eksekusi pada sesi Asia, London, New York, dan Overlap"
        items={sessionStats}
        currency={currency}
        rate={usdToIdrRate}
      />
    </div>
  );
}
