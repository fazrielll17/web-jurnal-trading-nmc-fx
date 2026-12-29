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
  | 'probability'
  | 'calculator'
  | 'settings'
  | 'admin';

export const ADMIN_EMAIL = 'adenfazriel07@gmail.com';
export const ADMIN_EMAILS: readonly string[] = [
  'adenfazriel07@gmail.com',
  'devriputra44@gmail.com',
];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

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
  approvalStatus?: ApprovalStatus;
  tradingId?: string;
  brokerName?: string;
  approvalNote?: string;
  approvedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminMemberRow {
  uid: string;
  displayName: string;
  email: string;
  approvalStatus: ApprovalStatus;
  tradingId: string;
  brokerName: string;
  approvalNote: string;
  accountCount: number;
  createdAtMillis: number;
}

export interface TradingAccount {
  id: string;
  ownerId: string;
  name: string;
  broker: string;
  accountNumber?: string;
  currency: AccountCurrency;
  startingBalance: number;
  monthlyTarget: number;
  maxDailyLossPct: number;
  tradingStyle: TradingStyle;
  notes?: string;
  approvalStatus?: ApprovalStatus;
  approvalNote?: string;
  approvedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TradingAccountInput {
  name: string;
  broker: string;
  accountNumber?: string;
  currency: AccountCurrency;
  startingBalance: number;
  monthlyTarget: number;
  maxDailyLossPct: number;
  tradingStyle: TradingStyle;
  notes?: string;
}

export interface AdminAccountRow {
  accountId: string;
  ownerId: string;
  memberName: string;
  memberEmail: string;
  accountName: string;
  accountNumber: string;
  broker: string;
  currency: AccountCurrency;
  tradingStyle: TradingStyle;
  startingBalance: number;
  notes: string;
  approvalStatus: ApprovalStatus;
  approvalNote: string;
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
  hasImage?: boolean;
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
  hasImage?: boolean;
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
  avgPips: number;
  totalWinPips: number;
  totalLossPips: number;
  maxDrawdownUsd: number;
  maxDrawdownPct: number;
  bestTrade: number;
  worstTrade: number;
  currentBalance: number;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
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

export interface StreakProbability {
  streak: number;
  probabilityPct: number;
  estimatedDrawdownPct: number;
}

export interface ProbabilityMetrics {
  sampleSize: number;
  winProbability: number; // 0-100 (closed trades)
  lossProbability: number; // 0-100
  beProbability: number; // 0-100
  decisiveWinProbability: number; // win / (win + loss)
  payoffRatio: number; // avgWin / avgLoss
  breakevenWinrate: number; // 1 / (1 + payoffRatio) * 100
  edgePct: number; // decisiveWinProbability - breakevenWinrate
  expectancyR: number;
  expectancyMoney: number;
  kellyPct: number; // raw Kelly %
  halfKellyPct: number; // conservative half-Kelly capped 0-5%
  losingStreaks: StreakProbability[];
  winningStreaks: { streak: number; probabilityPct: number }[];
  sampleConfidence: 'Kurang' | 'Cukup' | 'Kuat';
  edgeStatus: 'Edge Positif' | 'Impas / Netral' | 'Edge Negatif' | 'Belum Cukup Data';
}

export interface ProbabilityBandPoint {
  trade: number;
  expected: number;
  optimistic: number;
  conservative: number;
}

export interface TradingStyleMeta {
  value: TradingStyle;
  label: string;
  timeframe: string;
  description: string;
}

export const TRADING_STYLE_META: TradingStyleMeta[] = [
  {
    value: 'Scalping',
    label: 'Scalping',
    timeframe: 'M1 – M15',
    description: 'Entry cepat, hold hitungan menit hingga beberapa jam.',
  },
  {
    value: 'Swing',
    label: 'Swing',
    timeframe: 'H4 – D1',
    description: 'Mengikuti struktur besar, hold harian hingga mingguan.',
  },
  {
    value: 'Intraday',
    label: 'Intraday',
    timeframe: 'M15 – H1',
    description: 'Posisi dibuka dan ditutup di hari yang sama.',
  },
  {
    value: 'Position',
    label: 'Position',
    timeframe: 'D1 – W1',
    description: 'Investasi tren jangka panjang mingguan hingga bulanan.',
  },
];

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
