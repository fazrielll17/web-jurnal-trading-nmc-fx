import {
  AccountCurrency,
  BreakdownStat,
  ComputedTradeMetrics,
  DashboardStats,
  DisplayCurrency,
  EquityPoint,
  PairSpec,
  POPULAR_PAIRS,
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
  const safeStart = Math.max(1, startingBalance || 1000);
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
  const returnPct = round((netPnl / safeStart) * 100, 2);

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
    maxDrawdownUsd: round(maxDrawdownUsd, 2),
    maxDrawdownPct: round(maxDrawdownPct, 2),
    bestTrade,
    worstTrade,
    currentBalance: round(safeStart + netPnl, 2),
    currentStreak: { type: streakType, count: streakCount },
  };
}

export function buildEquityCurve(
  trades: TradeEntry[],
  startingBalance: number,
): EquityPoint[] {
  const safeStart = Math.max(1, startingBalance || 1000);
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
