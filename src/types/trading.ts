import { Timestamp } from 'firebase/firestore';

export type TradeDirection = 'BUY' | 'SELL';
export type TradeOutcome = 'WIN' | 'LOSS' | 'BE' | 'OPEN';
export type TradingSession = 'Asia' | 'London' | 'New York' | 'Overlap';
export type TradingEmotion =
  | 'Disiplin'
  | 'Tenang'
  | 'Ragu-ragu'
  | 'FOMO'
  | 'Revenge Trade'
  | 'Serakah';
export type TradingStyle = 'Scalping' | 'Intraday' | 'Swing' | 'Position';
export type AccountCurrency = 'USD' | 'IDR' | 'IDC' | 'CENT';
export type DisplayCurrency = AccountCurrency;

export interface CurrencyMeta {
  code: AccountCurrency;
  label: string;
  shortLabel: string;
  description: string;
  exampleBalance: number;
}

export const ACCOUNT_CURRENCIES: CurrencyMeta[] = [
  {
    code: 'USD',
    label: 'USD (Dolar AS)',
    shortLabel: 'USD',
    description: 'Akun standar dalam Dolar AS ($)',
    exampleBalance: 1000,
  },
  {
    code: 'IDR',
    label: 'IDR (Rupiah)',
    shortLabel: 'IDR',
    description: 'Akun standar dalam Rupiah (Rp)',
    exampleBalance: 5000000,
  },
  {
    code: 'IDC',
    label: 'IDC (IDR Cent)',
    shortLabel: 'IDC',
    description: 'Akun cent berbasis Rupiah (IDC)',
    exampleBalance: 500000,
  },
  {
    code: 'CENT',
    label: 'CENT (USD Cent)',
    shortLabel: 'CENT',
    description: 'Akun cent / micro Dolar AS (¢ / USC)',
    exampleBalance: 10000,
  },
];

export type ActiveTab =
  | 'overview'
  | 'journal'
  | 'analytics'
  | 'calculator'
  | 'settings';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  startingBalance: number;
  monthlyTarget: number;
  maxDailyLossPct: number;
  tradingStyle: TradingStyle;
  displayCurrency: DisplayCurrency;
  usdToIdrRate: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TradingAccount {
  id: string;
  ownerId: string;
  name: string;
  broker: string;
  currency: AccountCurrency;
  startingBalance: number;
  monthlyTarget: number;
  maxDailyLossPct: number;
  tradingStyle: TradingStyle;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TradingAccountInput {
  name: string;
  broker: string;
  currency: AccountCurrency;
  startingBalance: number;
  monthlyTarget: number;
  maxDailyLossPct: number;
  tradingStyle: TradingStyle;
}

export interface TradeEntry {
  id: string;
  ownerId: string;
  accountId?: string;
  pair: string;
  direction: TradeDirection;
  lotSize: number;
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  commission: number;
  swap: number;
  useManualPnl: boolean;
  manualGrossPnl: number;
  pips: number;
  grossPnl: number;
  netPnl: number;
  rrRatio: number;
  outcome: TradeOutcome;
  session: TradingSession;
  strategy: string;
  emotion: TradingEmotion;
  tradeDate: string; // YYYY-MM-DD
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TradeFormInput {
  accountId?: string;
  pair: string;
  direction: TradeDirection;
  lotSize: number;
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  commission: number;
  swap: number;
  useManualPnl: boolean;
  manualGrossPnl: number;
  session: TradingSession;
  strategy: string;
  emotion: TradingEmotion;
  tradeDate: string;
  notes: string;
}

export interface ComputedTradeMetrics {
  pips: number;
  grossPnl: number;
  netPnl: number;
  rrRatio: number;
  outcome: TradeOutcome;
  pipSize: number;
  pipValuePerLot: number;
}

export interface DashboardStats {
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  wins: number;
  losses: number;
  breakevens: number;
  winrate: number; // 0 - 100
  grossProfit: number;
  grossLoss: number;
  netPnl: number;
  returnPct: number;
  profitFactor: number;
  expectancy: number;
  avgWin: number;
  avgLoss: number;
  avgRR: number;
  totalPips: number;
  maxDrawdownUsd: number;
  maxDrawdownPct: number;
  bestTrade: number;
  worstTrade: number;
  currentBalance: number;
  currentStreak: { type: 'WIN' | 'LOSS' | 'NONE'; count: number };
}

export interface BreakdownStat {
  label: string;
  trades: number;
  wins: number;
  losses: number;
  breakevens: number;
  winrate: number;
  netPnl: number;
  avgRR: number;
}

export interface EquityPoint {
  index: number;
  date: string;
  label: string;
  pair: string;
  tradePnl: number;
  balance: number;
  cumulativePnl: number;
  drawdownPct: number;
}

export interface PairSpec {
  symbol: string;
  category: 'Major FX' | 'Cross FX' | 'Metal' | 'Index' | 'Crypto';
  pipSize: number;
  pipValuePerLot: number; // approx USD value of 1 pip for 1.00 standard lot
  decimals: number;
  sampleEntry: number;
  sampleExit: number;
  sampleSL: number;
}

export const POPULAR_PAIRS: PairSpec[] = [
  { symbol: 'EURUSD', category: 'Major FX', pipSize: 0.0001, pipValuePerLot: 10, decimals: 5, sampleEntry: 1.08420, sampleExit: 1.08860, sampleSL: 1.08200 },
  { symbol: 'GBPUSD', category: 'Major FX', pipSize: 0.0001, pipValuePerLot: 10, decimals: 5, sampleEntry: 1.26500, sampleExit: 1.27040, sampleSL: 1.26250 },
  { symbol: 'XAUUSD', category: 'Metal', pipSize: 0.1, pipValuePerLot: 10, decimals: 2, sampleEntry: 2642.50, sampleExit: 2658.20, sampleSL: 2635.00 },
  { symbol: 'USDJPY', category: 'Major FX', pipSize: 0.01, pipValuePerLot: 6.7, decimals: 3, sampleEntry: 152.400, sampleExit: 153.150, sampleSL: 152.000 },
  { symbol: 'GBPJPY', category: 'Cross FX', pipSize: 0.01, pipValuePerLot: 6.7, decimals: 3, sampleEntry: 193.200, sampleExit: 194.100, sampleSL: 192.750 },
  { symbol: 'EURJPY', category: 'Cross FX', pipSize: 0.01, pipValuePerLot: 6.7, decimals: 3, sampleEntry: 165.300, sampleExit: 164.600, sampleSL: 165.650 },
  { symbol: 'AUDUSD', category: 'Major FX', pipSize: 0.0001, pipValuePerLot: 10, decimals: 5, sampleEntry: 0.65400, sampleExit: 0.65780, sampleSL: 0.65200 },
  { symbol: 'USDCHF', category: 'Major FX', pipSize: 0.0001, pipValuePerLot: 11.3, decimals: 5, sampleEntry: 0.88200, sampleExit: 0.88550, sampleSL: 0.88020 },
  { symbol: 'USDCAD', category: 'Major FX', pipSize: 0.0001, pipValuePerLot: 7.2, decimals: 5, sampleEntry: 1.39400, sampleExit: 1.39850, sampleSL: 1.39180 },
  { symbol: 'NZDUSD', category: 'Major FX', pipSize: 0.0001, pipValuePerLot: 10, decimals: 5, sampleEntry: 0.59200, sampleExit: 0.59550, sampleSL: 0.59020 },
  { symbol: 'XAGUSD', category: 'Metal', pipSize: 0.01, pipValuePerLot: 50, decimals: 3, sampleEntry: 30.850, sampleExit: 31.420, sampleSL: 30.550 },
  { symbol: 'NAS100', category: 'Index', pipSize: 1.0, pipValuePerLot: 1, decimals: 1, sampleEntry: 20450.0, sampleExit: 20610.0, sampleSL: 20370.0 },
  { symbol: 'US30', category: 'Index', pipSize: 1.0, pipValuePerLot: 1, decimals: 1, sampleEntry: 43200.0, sampleExit: 43480.0, sampleSL: 43080.0 },
  { symbol: 'BTCUSD', category: 'Crypto', pipSize: 1.0, pipValuePerLot: 1, decimals: 2, sampleEntry: 94200.00, sampleExit: 95600.00, sampleSL: 93500.00 },
];

export const TRADING_SESSIONS: TradingSession[] = ['Asia', 'London', 'New York', 'Overlap'];

export const TRADING_STRATEGIES: string[] = [
  'SMC Order Block',
  'Break & Retest',
  'Supply & Demand',
  'Liquidity Sweep',
  'Trend Continuation',
  'Fibonacci Pullback',
  'Scalping M5',
  'Lainnya',
];

export const TRADING_EMOTIONS: TradingEmotion[] = [
  'Disiplin',
  'Tenang',
  'Ragu-ragu',
  'FOMO',
  'Revenge Trade',
  'Serakah',
];

export const TRADING_STYLES: TradingStyle[] = [
  'Scalping',
  'Intraday',
  'Swing',
  'Position',
];

export const BRAND_ASSETS = {
  heroDesk: '/assets/aistudio/IMG_3264_c379e2df.PNG',
  emblem: '/assets/aistudio/IMG_3264_c379e2df.PNG',
  abstract: '/src/assets/images/nmcfx_market_abstract_1798289228576.jpg',
};
