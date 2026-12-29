import {
  AccountCurrency,
  BreakdownStat,
  ComputedTradeMetrics,
  DashboardStats,
  DisplayCurrency,
  EquityPoint,
  PairSpec,
  POPULAR_PAIRS,
  ProbabilityBandPoint,
  ProbabilityMetrics,
  TradeEntry,
  TradeFormInput,
  TradeOutcome,
} from '../types/trading';

const DEFAULT_FX_SPEC: PairSpec = {
  symbol: 'EURUSD',
  category: 'Major FX',
  pipSize: 0.0001,
  pipValuePerLot: 10,
  decimals: 5,
  sampleEntry: 1.0842,
  sampleExit: 1.0886,
  sampleSL: 1.082,
};

export function sanitizePair(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9/]/g, '')
    .slice(0, 16);
}

export function getPairSpec(rawPair: string): PairSpec {
  const clean = sanitizePair(rawPair).replace('/', '');
  const matched = POPULAR_PAIRS.find((p) => p.symbol === clean);
  if (matched) return matched;

  if (clean.includes('XAU') || clean.includes('GOLD')) {
    return { ...DEFAULT_FX_SPEC, symbol: clean, category: 'Metal', pipSize: 0.1, pipValuePerLot: 10, decimals: 2 };
  }
  if (clean.includes('XAG') || clean.includes('SILVER')) {
    return { ...DEFAULT_FX_SPEC, symbol: clean, category: 'Metal', pipSize: 0.01, pipValuePerLot: 50, decimals: 3 };
  }
  if (clean.endsWith('JPY')) {
    return { ...DEFAULT_FX_SPEC, symbol: clean, category: 'Cross FX', pipSize: 0.01, pipValuePerLot: 6.7, decimals: 3 };
  }
  if (clean.includes('US30') || clean.includes('NAS') || clean.includes('SPX') || clean.includes('DAX') || clean.includes('BTC') || clean.includes('ETH')) {
    return { ...DEFAULT_FX_SPEC, symbol: clean, category: 'Index', pipSize: 1.0, pipValuePerLot: 1, decimals: 2 };
  }
  return { ...DEFAULT_FX_SPEC, symbol: clean || 'EURUSD' };
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.min(max, Math.max(min, val));
}

function round(val: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

export function computeTradeMetrics(
  input: Pick<
    TradeFormInput,
    | 'pair'
    | 'direction'
    | 'lotSize'
    | 'entryPrice'
    | 'exitPrice'
    | 'stopLoss'
    | 'commission'
    | 'swap'
    | 'useManualPnl'
    | 'manualGrossPnl'
  >,
  accountCurrency: AccountCurrency = 'USD',
  usdToIdrRate = 16200,
): ComputedTradeMetrics {
  const spec = getPairSpec(input.pair);
  const entry = Number(input.entryPrice) || 0;
  const exit = Number(input.exitPrice) || 0;
  const sl = Number(input.stopLoss) || 0;
  const lot = Number(input.lotSize) || 0;
  const commission = Math.max(0, Number(input.commission) || 0);
  const swap = Number(input.swap) || 0;
  const manualGross = Number(input.manualGrossPnl) || 0;

  // Still open when exitPrice is 0 and manual P/L is not used
  const isOpen = exit <= 0 && !input.useManualPnl;

  let pips = 0;
  if (entry > 0 && exit > 0) {
    const rawDiff = input.direction === 'BUY' ? exit - entry : entry - exit;
    pips = round(rawDiff / spec.pipSize, 1);
  }

  let grossPnl = 0;
  if (input.useManualPnl) {
    grossPnl = round(manualGross, 2);
  } else if (!isOpen && entry > 0 && exit > 0 && lot > 0) {
    // Dynamic USD base value per pip for 1.00 standard lot
    let effectivePipValue = spec.pipValuePerLot;
    const cleanPair = spec.symbol;
    if (cleanPair.endsWith('JPY') && exit > 0) {
      effectivePipValue = 1000 / exit;
    } else if (cleanPair.endsWith('CHF') && exit > 0) {
      effectivePipValue = 10 / exit;
    } else if (cleanPair.endsWith('CAD') && exit > 0) {
      effectivePipValue = 10 / exit;
    }
    // Native currency multiplier:
    // USD: 1 (standard USD), CENT: 1 (1.00 cent lot moves 10 USC/pip),
    // IDR / IDC: converted via usdToIdrRate into Rupiah / IDC units
    const currencyMultiplier =
      accountCurrency === 'IDR' || accountCurrency === 'IDC'
        ? Math.max(1000, usdToIdrRate || 16200)
        : 1;
    grossPnl = round(pips * lot * effectivePipValue * currencyMultiplier, 2);
  }

  const netPnl = isOpen ? 0 : round(grossPnl - commission + swap, 2);

  let outcome: TradeOutcome = 'OPEN';
  if (!isOpen) {
    if (netPnl > 0.005) {
      outcome = 'WIN';
    } else if (netPnl < -0.005) {
      outcome = 'LOSS';
    } else {
      outcome = 'BE';
    }
  }

  let rrRatio = 0;
  if (!isOpen && entry > 0 && exit > 0 && sl > 0) {
    const riskDist = Math.abs(entry - sl);
    if (riskDist > 0) {
      const rewardDist = input.direction === 'BUY' ? exit - entry : entry - exit;
      rrRatio = round(rewardDist / riskDist, 2);
    }
  }

  return {
    pips: clamp(pips, -1000000, 1000000),
    grossPnl: clamp(grossPnl, -100000000000, 100000000000),
    netPnl: clamp(netPnl, -100000000000, 100000000000),
    rrRatio: clamp(rrRatio, -100, 100),
    outcome,
    pipSize: spec.pipSize,
    pipValuePerLot: spec.pipValuePerLot,
  };
}

export function calculateDashboardStats(
  trades: TradeEntry[],
  startingBalance: number,
): DashboardStats {
  const safeStart = Math.max(0, Number(startingBalance) || 0);
  const closed = trades.filter((t) => t.outcome !== 'OPEN');
  const open = trades.filter((t) => t.outcome === 'OPEN');

  const winsArr = closed.filter((t) => t.outcome === 'WIN');
  const lossArr = closed.filter((t) => t.outcome === 'LOSS');
  const beArr = closed.filter((t) => t.outcome === 'BE');

  const wins = winsArr.length;
  const losses = lossArr.length;
  const breakevens = beArr.length;

  // Standard winrate = wins / (wins + losses + BE) * 100 (or closed trades)
  const winrate = closed.length > 0 ? round((wins / closed.length) * 100, 1) : 0;

  const grossProfit = round(
    winsArr.reduce((acc, t) => acc + Math.max(0, t.netPnl), 0),
    2,
  );
  const grossLoss = round(
    Math.abs(lossArr.reduce((acc, t) => acc + Math.min(0, t.netPnl), 0)),
    2,
  );
  const netPnl = round(closed.reduce((acc, t) => acc + t.netPnl, 0), 2);
  const returnPct = safeStart > 0 ? round((netPnl / safeStart) * 100, 2) : 0;

  const profitFactor =
    grossLoss > 0 ? round(grossProfit / grossLoss, 2) : grossProfit > 0 ? 99.9 : 0;

  const avgWin = wins > 0 ? round(grossProfit / wins, 2) : 0;
  const avgLoss = losses > 0 ? round(grossLoss / losses, 2) : 0;

  const expectancy =
    closed.length > 0
      ? round((wins / closed.length) * avgWin - (losses / closed.length) * avgLoss, 2)
      : 0;

  const rrTrades = closed.filter((t) => t.rrRatio !== 0);
  const avgRR =
    rrTrades.length > 0
      ? round(rrTrades.reduce((acc, t) => acc + t.rrRatio, 0) / rrTrades.length, 2)
      : 0;

  const totalPips = round(closed.reduce((acc, t) => acc + t.pips, 0), 1);
  const totalWinPips = round(
    winsArr.reduce((acc, t) => acc + Math.max(0, t.pips), 0),
    1,
  );
  const totalLossPips = round(
    lossArr.reduce((acc, t) => acc + Math.min(0, t.pips), 0),
    1,
  );
  const avgPips = closed.length > 0 ? round(totalPips / closed.length, 1) : 0;

  const bestTrade =
    closed.length > 0 ? round(Math.max(...closed.map((t) => t.netPnl)), 2) : 0;
  const worstTrade =
    closed.length > 0 ? round(Math.min(...closed.map((t) => t.netPnl)), 2) : 0;

  // Sort chronologically for drawdown & streak
  const sorted = [...closed].sort((a, b) => {
    const d = a.tradeDate.localeCompare(b.tradeDate);
    if (d !== 0) return d;
    const ta = a.createdAt?.toMillis?.() ?? 0;
    const tb = b.createdAt?.toMillis?.() ?? 0;
    return ta - tb;
  });

  let peak = safeStart;
  let equity = safeStart;
  let maxDrawdownUsd = 0;
  let maxDrawdownPct = 0;

  for (const t of sorted) {
    equity += t.netPnl;
    if (equity > peak) peak = equity;
    const ddUsd = peak - equity;
    const ddPct = peak > 0 ? (ddUsd / peak) * 100 : 0;
    if (ddUsd > maxDrawdownUsd) maxDrawdownUsd = ddUsd;
    if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;
  }

  let maxConsecutiveWins = 0;
  let maxConsecutiveLosses = 0;
  let runWins = 0;
  let runLosses = 0;
  for (const t of sorted) {
    if (t.outcome === 'WIN') {
      runWins += 1;
      runLosses = 0;
      if (runWins > maxConsecutiveWins) maxConsecutiveWins = runWins;
    } else if (t.outcome === 'LOSS') {
      runLosses += 1;
      runWins = 0;
      if (runLosses > maxConsecutiveLosses) maxConsecutiveLosses = runLosses;
    } else if (t.outcome === 'BE') {
      runWins = 0;
      runLosses = 0;
    }
  }

  let streakType: 'WIN' | 'LOSS' | 'NONE' = 'NONE';
  let streakCount = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const o = sorted[i].outcome;
    if (o === 'BE' || o === 'OPEN') continue;
    if (streakType === 'NONE') {
      streakType = o;
      streakCount = 1;
    } else if (o === streakType) {
      streakCount += 1;
    } else {
      break;
    }
  }

  return {
    totalTrades: trades.length,
    closedTrades: closed.length,
    openTrades: open.length,
    wins,
    losses,
    breakevens,
    winrate,
    grossProfit,
    grossLoss,
    netPnl,
    returnPct,
    profitFactor,
    expectancy,
    avgWin,
    avgLoss,
    avgRR,
    totalPips,
    avgPips,
    totalWinPips,
    totalLossPips,
    maxDrawdownUsd: round(maxDrawdownUsd, 2),
    maxDrawdownPct: round(maxDrawdownPct, 2),
    bestTrade,
    worstTrade,
    currentBalance: round(safeStart + netPnl, 2),
    maxConsecutiveWins,
    maxConsecutiveLosses,
    currentStreak: { type: streakType, count: streakCount },
  };
}

export function buildEquityCurve(
  trades: TradeEntry[],
  startingBalance: number,
): EquityPoint[] {
  const safeStart = Math.max(0, Number(startingBalance) || 0);
  const closed = [...trades]
    .filter((t) => t.outcome !== 'OPEN')
    .sort((a, b) => {
      const d = a.tradeDate.localeCompare(b.tradeDate);
      if (d !== 0) return d;
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return ta - tb;
    });

  const points: EquityPoint[] = [
    {
      index: 0,
      date: 'Awal',
      label: 'Modal Awal',
      pair: '-',
      tradePnl: 0,
      balance: round(safeStart, 2),
      cumulativePnl: 0,
      drawdownPct: 0,
    },
  ];

  let running = safeStart;
  let peak = safeStart;
  let cumPnl = 0;

  closed.forEach((t, idx) => {
    running += t.netPnl;
    cumPnl += t.netPnl;
    if (running > peak) peak = running;
    const ddPct = peak > 0 ? round(((peak - running) / peak) * 100, 2) : 0;

    points.push({
      index: idx + 1,
      date: t.tradeDate,
      label: `#${idx + 1} · ${t.pair}`,
      pair: t.pair,
      tradePnl: round(t.netPnl, 2),
      balance: round(running, 2),
      cumulativePnl: round(cumPnl, 2),
      drawdownPct: ddPct,
    });
  });

  return points;
}

export function buildBreakdown(
  trades: TradeEntry[],
  keyFn: (t: TradeEntry) => string,
): BreakdownStat[] {
  const closed = trades.filter((t) => t.outcome !== 'OPEN');
  const map = new Map<string, TradeEntry[]>();

  for (const t of closed) {
    const k = keyFn(t) || 'Lainnya';
    const arr = map.get(k) || [];
    arr.push(t);
    map.set(k, arr);
  }

  const results: BreakdownStat[] = [];
  map.forEach((items, label) => {
    const wins = items.filter((i) => i.outcome === 'WIN').length;
    const losses = items.filter((i) => i.outcome === 'LOSS').length;
    const breakevens = items.filter((i) => i.outcome === 'BE').length;
    const netPnl = round(items.reduce((sum, i) => sum + i.netPnl, 0), 2);
    const rrItems = items.filter((i) => i.rrRatio !== 0);
    const avgRR =
      rrItems.length > 0
        ? round(rrItems.reduce((sum, i) => sum + i.rrRatio, 0) / rrItems.length, 2)
        : 0;
    results.push({
      label,
      trades: items.length,
      wins,
      losses,
      breakevens,
      winrate: items.length > 0 ? round((wins / items.length) * 100, 1) : 0,
      netPnl,
      avgRR,
    });
  });

  return results.sort((a, b) => b.netPnl - a.netPnl);
}

export function formatMoney(
  amount: number,
  currency: DisplayCurrency = 'USD',
  _rate = 16200,
  showSign = false,
): string {
  const safeVal = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safeVal);
  const sign = safeVal < -0.004 ? '-' : showSign && safeVal > 0.004 ? '+' : '';

  if (currency === 'IDR') {
    const formatted = new Intl.NumberFormat('id-ID', {
      maximumFractionDigits: 0,
    }).format(abs);
    return `${sign}Rp${formatted}`;
  }

  if (currency === 'IDC') {
    const formatted = new Intl.NumberFormat('id-ID', {
      maximumFractionDigits: 0,
    }).format(abs);
    return `${sign}${formatted} IDC`;
  }

  if (currency === 'CENT') {
    const hasFraction = Math.abs(abs - Math.round(abs)) > 0.009;
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(abs);
    return `${sign}${formatted} ¢`;
  }

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${sign}$${formatted}`;
}

export function formatAxisMoney(val: number, currency: AccountCurrency = 'USD'): string {
  const n = Number(val) || 0;
  const abs = Math.abs(n);
  if (currency === 'IDR') {
    if (abs >= 1000000) return `${(n / 1000000).toFixed(1)}jt`;
    if (abs >= 1000) return `${(n / 1000).toFixed(0)}rb`;
    return `Rp${n.toFixed(0)}`;
  }
  if (currency === 'IDC') {
    if (abs >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (abs >= 1000) return `${(n / 1000).toFixed(0)}k`;
    return `${n.toFixed(0)}`;
  }
  if (currency === 'CENT') {
    if (abs >= 1000000) return `${(n / 1000000).toFixed(1)}M¢`;
    if (abs >= 1000) return `${(n / 1000).toFixed(1)}k¢`;
    return `${n.toFixed(0)}¢`;
  }
  return `$${n.toFixed(0)}`;
}

export function formatPrice(price: number, pair: string): string {
  if (!price || price <= 0) return '-';
  const spec = getPairSpec(pair);
  return price.toFixed(spec.decimals);
}

export function formatSignedPips(pips: number): string {
  if (pips > 0) return `+${pips.toFixed(1)}`;
  return pips.toFixed(1);
}

export function formatSignedNumber(val: number, decimals = 2): string {
  if (val > 0) return `+${val.toFixed(decimals)}`;
  return val.toFixed(decimals);
}

export function exportTradesToCSV(
  trades: TradeEntry[],
  currency: AccountCurrency = 'USD',
  accountName = 'NMC FX',
): void {
  const headers = [
    'Tanggal',
    'Pair',
    'Arah',
    'Lot',
    'Entry',
    'Exit',
    'Stop Loss',
    'Take Profit',
    'Pips',
    `Net P/L (${currency})`,
    'R-Multiple',
    'Hasil',
    'Sesi',
    'Strategi',
    'Emosi',
    'Catatan',
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = trades.map((t) => [
    t.tradeDate,
    t.pair,
    t.direction,
    t.lotSize,
    t.entryPrice,
    t.exitPrice,
    t.stopLoss,
    t.takeProfit,
    t.pips,
    t.netPnl,
    t.rrRatio,
    t.outcome,
    t.session,
    t.strategy,
    t.emotion,
    t.notes,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  const slug = accountName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'nmc-fx';
  link.href = url;
  link.download = `nmc-fx-${slug}-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function calculateProbabilityMetrics(
  stats: DashboardStats,
  riskPerTradePct = 1,
): ProbabilityMetrics {
  const closed = stats.closedTrades;
  const decisive = stats.wins + stats.losses;
  const safeRisk = clamp(riskPerTradePct, 0.1, 20);

  const winProbability = closed > 0 ? round((stats.wins / closed) * 100, 1) : 0;
  const lossProbability = closed > 0 ? round((stats.losses / closed) * 100, 1) : 0;
  const beProbability = closed > 0 ? round((stats.breakevens / closed) * 100, 1) : 0;
  const decisiveWinProbability =
    decisive > 0 ? round((stats.wins / decisive) * 100, 1) : 0;

  let payoffRatio = 0;
  if (stats.avgLoss > 0) {
    payoffRatio = round(stats.avgWin / stats.avgLoss, 2);
  } else if (stats.avgRR > 0) {
    payoffRatio = round(stats.avgRR, 2);
  } else if (stats.avgWin > 0) {
    payoffRatio = 3.0;
  }

  const breakevenWinrate =
    payoffRatio > 0 ? round((1 / (1 + payoffRatio)) * 100, 1) : 0;

  const p = decisive > 0 ? stats.wins / decisive : 0;
  const q = decisive > 0 ? stats.losses / decisive : 0;

  const edgePct =
    decisive > 0 && payoffRatio > 0
      ? round(decisiveWinProbability - breakevenWinrate, 1)
      : 0;

  const expectancyR =
    decisive > 0 && payoffRatio > 0 ? round(p * payoffRatio - q, 2) : 0;

  const rawKelly =
    decisive > 0 && payoffRatio > 0 ? (p - q / payoffRatio) * 100 : 0;
  const kellyPct = round(rawKelly, 1);
  const halfKellyPct = round(clamp(rawKelly / 2, 0, 5), 2);

  // Use overall closed rate for streak probabilities so BE trades don't distort risk estimate
  const lossProbFrac = closed > 0 ? stats.losses / closed : 0;
  const winProbFrac = closed > 0 ? stats.wins / closed : 0;

  const losingStreaks = [2, 3, 4, 5, 6, 8, 10].map((streak) => ({
    streak,
    probabilityPct: round(Math.pow(lossProbFrac, streak) * 100, 2),
    estimatedDrawdownPct: round(
      (1 - Math.pow(1 - safeRisk / 100, streak)) * 100,
      2,
    ),
  }));

  const winningStreaks = [2, 3, 4, 5].map((streak) => ({
    streak,
    probabilityPct: round(Math.pow(winProbFrac, streak) * 100, 2),
  }));

  const sampleConfidence: ProbabilityMetrics['sampleConfidence'] =
    closed < 10 ? 'Kurang' : closed < 30 ? 'Cukup' : 'Kuat';

  let edgeStatus: ProbabilityMetrics['edgeStatus'] = 'Belum Cukup Data';
  if (decisive >= 1 && payoffRatio > 0) {
    if (edgePct > 1.5) edgeStatus = 'Edge Positif';
    else if (edgePct < -1.5) edgeStatus = 'Edge Negatif';
    else edgeStatus = 'Impas / Netral';
  }

  return {
    sampleSize: closed,
    winProbability,
    lossProbability,
    beProbability,
    decisiveWinProbability,
    payoffRatio,
    breakevenWinrate,
    edgePct,
    expectancyR,
    expectancyMoney: stats.expectancy,
    kellyPct,
    halfKellyPct,
    losingStreaks,
    winningStreaks,
    sampleConfidence,
    edgeStatus,
  };
}

/** Log-space binomial PMF to stay numerically stable up to hundreds of trades */
function binomialPMF(n: number, k: number, p: number): number {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  let logC = 0;
  for (let i = 1; i <= k; i++) {
    logC += Math.log(n - k + i) - Math.log(i);
  }
  const logProb = logC + k * Math.log(p) + (n - k) * Math.log(1 - p);
  return Math.exp(logProb);
}

export function simulateProbabilityScenario(
  startBalance: number,
  winratePct: number,
  avgWinR: number,
  riskPct: number,
  totalTrades: number,
  targetProfitPct: number,
): {
  points: ProbabilityBandPoint[];
  probProfitPct: number;
  probLossPct: number;
  probTargetPct: number;
  expectancyR: number;
  breakevenWrPct: number;
  finalExpected: number;
  finalOptimistic: number;
  finalConservative: number;
} {
  const safeStart = Math.max(1, startBalance || 1000);
  const p = clamp(winratePct / 100, 0.01, 0.99);
  const q = 1 - p;
  const r = clamp(riskPct / 100, 0.001, 0.25);
  const R = clamp(avgWinR, 0.2, 10);
  const n = Math.round(clamp(totalTrades, 5, 150));

  const expectancyR = p * R - q;
  const breakevenWrPct = (1 / (1 + R)) * 100;

  const equityForWins = (wins: number, t: number) =>
    safeStart * Math.pow(1 + r * R, wins) * Math.pow(1 - r, Math.max(0, t - wins));

  const points: ProbabilityBandPoint[] = [];
  for (let t = 0; t <= n; t++) {
    const meanW = t * p;
    const stdW = Math.sqrt(t * p * q);
    const wOpt = Math.min(t, meanW + stdW);
    const wCons = Math.max(0, meanW - stdW);
    points.push({
      trade: t,
      expected: round(equityForWins(meanW, t), 2),
      optimistic: round(equityForWins(wOpt, t), 2),
      conservative: round(equityForWins(wCons, t), 2),
    });
  }

  let probProfit = 0;
  let probTarget = 0;
  const targetEquity = safeStart * (1 + Math.max(0, targetProfitPct) / 100);

  for (let w = 0; w <= n; w++) {
    const pmf = binomialPMF(n, w, p);
    const eq = equityForWins(w, n);
    if (eq >= safeStart) probProfit += pmf;
    if (eq >= targetEquity) probTarget += pmf;
  }

  const last = points[points.length - 1] || {
    expected: safeStart,
    optimistic: safeStart,
    conservative: safeStart,
  };

  return {
    points,
    probProfitPct: round(clamp(probProfit * 100, 0, 100), 1),
    probLossPct: round(clamp((1 - probProfit) * 100, 0, 100), 1),
    probTargetPct: round(clamp(probTarget * 100, 0, 100), 1),
    expectancyR: round(expectancyR, 2),
    breakevenWrPct: round(breakevenWrPct, 1),
    finalExpected: last.expected,
    finalOptimistic: last.optimistic,
    finalConservative: last.conservative,
  };
}
