import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DisplayCurrency, POPULAR_PAIRS } from '../types/trading';
import { formatAxisMoney, formatMoney, getPairSpec } from '../utils/calculations';

interface CalculatorTabProps {
  defaultBalance: number;
  currency: DisplayCurrency;
  usdToIdrRate: number;
}

export function CalculatorTab({
  defaultBalance,
  currency,
  usdToIdrRate,
}: CalculatorTabProps) {
  // Lot Size Calculator State
  const [balance, setBalance] = useState(defaultBalance > 0 ? String(defaultBalance) : '');
  const [riskPct, setRiskPct] = useState('1.0');
  const [slPips, setSlPips] = useState('25');
  const [pair, setPair] = useState('XAUUSD');

  // Expectancy / Winrate Projection State
  const [projWinrate, setProjWinrate] = useState(55);
  const [projAvgWinR, setProjAvgWinR] = useState(2.0);
  const [projTrades, setProjTrades] = useState(30);
  const [projRiskPct, setProjRiskPct] = useState(1.0);

  const lotCalc = useMemo(() => {
    const bal = Math.max(0, parseFloat(balance) || 0);
    const rPct = Math.max(0, parseFloat(riskPct) || 0);
    const sl = Math.max(0.1, parseFloat(slPips) || 0.1);
    const spec = getPairSpec(pair);

    const riskAmount = (bal * rPct) / 100;
    const currencyMultiplier =
      currency === 'IDR' || currency === 'IDC' ? Math.max(1000, usdToIdrRate || 16200) : 1;
    const pipValueInCurrency = spec.pipValuePerLot * currencyMultiplier;
    const rawLot = riskAmount / (sl * pipValueInCurrency);
    const recommendedLot = Math.floor(rawLot * 100) / 100;

    return {
      riskUsd: riskAmount,
      recommendedLot: Math.max(0.01, recommendedLot),
      pipValuePerLot: pipValueInCurrency,
      rr1: riskAmount * 1,
      rr2: riskAmount * 2,
      rr3: riskAmount * 3,
    };
  }, [balance, riskPct, slPips, pair, currency, usdToIdrRate]);

  const projection = useMemo(() => {
    const startBal = Math.max(10, parseFloat(balance) || defaultBalance || 1000);
    const wr = projWinrate / 100;
    const lossRate = 1 - wr;
    const expectancyR = wr * projAvgWinR - lossRate * 1;
    const data: { trade: number; equity: number }[] = [{ trade: 0, equity: startBal }];

    let equity = startBal;
    for (let i = 1; i <= projTrades; i++) {
      const riskAmount = equity * (projRiskPct / 100);
      equity += riskAmount * expectancyR;
      data.push({ trade: i, equity: Math.round(equity * 100) / 100 });
    }

    const finalEquity = data[data.length - 1]?.equity ?? startBal;
    const growthPct = ((finalEquity - startBal) / startBal) * 100;

    return {
      expectancyR,
      finalEquity,
      netProfit: finalEquity - startBal,
      growthPct,
      breakevenWr: (1 / (1 + projAvgWinR)) * 100,
      data,
    };
  }, [balance, defaultBalance, projWinrate, projAvgWinR, projTrades, projRiskPct]);

  return (
    <div className="space-y-6">
      {/* Lot Size Calculator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
            Kalkulator Ukuran Lot &amp; Risiko
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-5">
            Tentukan lot size ideal agar kerugian tetap terkendali saat menyentuh Stop Loss.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Modal Akun ({currency})
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Risiko per Trade (%)
              </label>
              <input
                type="number"
                min="0.1"
                max="20"
                step="0.1"
                value={riskPct}
                onChange={(e) => setRiskPct(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Pair Instrumen
              </label>
              <select
                value={pair}
                onChange={(e) => setPair(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 font-mono text-sm text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              >
                {POPULAR_PAIRS.map((p) => (
                  <option key={p.symbol} value={p.symbol}>
                    {p.symbol}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Jarak Stop Loss (Pips)
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={slPips}
                onChange={(e) => setSlPips(e.target.value)}
                className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 font-mono text-sm tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <p className="mt-4 text-[11px] text-neutral-500 dark:text-neutral-400">
            Catatan: Nilai per pip untuk {pair} diestimasi sebesar{' '}
            <span className="font-mono text-neutral-700 dark:text-neutral-300">
              {formatMoney(lotCalc.pipValuePerLot, currency, usdToIdrRate)}
            </span>{' '}
            per 1.00 lot standar. Selalu sesuaikan dengan kontrak broker Anda.
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-5">
          <div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Rekomendasi Ukuran Lot
            </p>
            <p className="mt-1 font-mono text-4xl font-bold tabular-nums text-orange-500">
              {lotCalc.recommendedLot.toFixed(2)} Lot
            </p>
            <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
              Risiko maksimal jika kena SL:{' '}
              <strong className="font-mono text-red-600 dark:text-red-400 tabular-nums">
                {formatMoney(-lotCalc.riskUsd, currency, usdToIdrRate, true)}
              </strong>
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-neutral-200 dark:border-neutral-800 pt-4 text-center">
            <div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Target 1:1</p>
              <p className="mt-1 font-mono text-xs font-bold tabular-nums text-neutral-900 dark:text-white">
                {formatMoney(lotCalc.rr1, currency, usdToIdrRate, true)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Target 1:2</p>
              <p className="mt-1 font-mono text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatMoney(lotCalc.rr2, currency, usdToIdrRate, true)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Target 1:3</p>
              <p className="mt-1 font-mono text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatMoney(lotCalc.rr3, currency, usdToIdrRate, true)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Winrate & Expectancy Simulator */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between mb-6">
          <div>
            <h2 className="font-display text-base font-bold text-neutral-900 dark:text-white">
              Simulator Proyeksi Winrate &amp; Expectancy
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Minimum winrate untuk impas (BEP) pada RR 1:{projAvgWinR.toFixed(1)} adalah{' '}
              <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                {projection.breakevenWr.toFixed(1)}%
              </span>
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Ekspektasi per trade:{' '}
              <span
                className={`font-mono font-bold tabular-nums ${
                  projection.expectancyR >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {projection.expectancyR >= 0 ? '+' : ''}
                {projection.expectancyR.toFixed(2)}R
              </span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-neutral-600 dark:text-neutral-400">Asumsi Winrate</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  {projWinrate}%
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="90"
                value={projWinrate}
                onChange={(e) => setProjWinrate(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-neutral-600 dark:text-neutral-400">Rata-rata Risk:Reward</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  1 : {projAvgWinR.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="5"
                step="0.1"
                value={projAvgWinR}
                onChange={(e) => setProjAvgWinR(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-neutral-600 dark:text-neutral-400">Risiko per Trade</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  {projRiskPct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="5"
                step="0.1"
                value={projRiskPct}
                onChange={(e) => setProjRiskPct(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-neutral-600 dark:text-neutral-400">Jumlah Transaksi</span>
                <span className="font-mono font-semibold text-neutral-900 dark:text-white tabular-nums">
                  {projTrades} trade
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                value={projTrades}
                onChange={(e) => setProjTrades(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4">
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Estimasi Saldo Akhir
              </p>
              <p
                className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                  projection.netProfit >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatMoney(projection.finalEquity, currency, usdToIdrRate)}
              </p>
              <p className="font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                {projection.growthPct >= 0 ? '+' : ''}
                {projection.growthPct.toFixed(1)}% ({formatMoney(projection.netProfit, currency, usdToIdrRate, true)})
              </p>
            </div>
          </div>

          <div className="h-[280px] lg:col-span-8">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projection.data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="projGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={projection.netProfit >= 0 ? '#10b981' : '#ef4444'}
                      stopOpacity={0.25}
                    />
                    <stop
                      offset="95%"
                      stopColor={projection.netProfit >= 0 ? '#10b981' : '#ef4444'}
                      stopOpacity={0}
                    />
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
                    formatMoney(Number(value), currency, usdToIdrRate),
                    'Proyeksi Ekuitas',
                  ]}
                  labelFormatter={(v) => `Setelah Trade #${v}`}
                />
                <Area
                  type="monotone"
                  dataKey="equity"
                  stroke={projection.netProfit >= 0 ? '#10b981' : '#ef4444'}
                  strokeWidth={2.2}
                  fill="url(#projGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
