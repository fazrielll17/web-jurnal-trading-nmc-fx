import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  Moon,
  Sun,
  TrendingUp,
} from 'lucide-react';
import {
  BRAND_ASSETS,
  POPULAR_PAIRS,
  TradeDirection,
} from '../types/trading';
import {
  computeTradeMetrics,
  formatMoney,
  formatSignedNumber,
  formatSignedPips,
} from '../utils/calculations';

interface LandingPageProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export function LandingPage({
  onSignIn,
  signingIn,
  authError,
  darkMode,
  onToggleTheme,
}: LandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);

  // Interactive preview calculator state
  const [pair, setPair] = useState('XAUUSD');
  const [direction, setDirection] = useState<TradeDirection>('BUY');
  const [lotSize, setLotSize] = useState('0.10');
  const [entryPrice, setEntryPrice] = useState('2642.50');
  const [exitPrice, setExitPrice] = useState('2658.20');
  const [stopLoss, setStopLoss] = useState('2635.00');
  const [simWins, setSimWins] = useState(6);
  const [simLosses, setSimLosses] = useState(4);

  const handlePairChange = (nextPair: string) => {
    setPair(nextPair);
    const spec = POPULAR_PAIRS.find((p) => p.symbol === nextPair);
    if (spec) {
      setEntryPrice(String(spec.sampleEntry));
      setExitPrice(String(spec.sampleExit));
      setStopLoss(String(spec.sampleSL));
      setDirection('BUY');
    }
  };

  const preview = computeTradeMetrics({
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
  });

  const simTotal = simWins + simLosses;
  const simWinrate = simTotal > 0 ? (simWins / simTotal) * 100 : 0;

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-[#090909] dark:text-neutral-100">
      {/* Top Bar Contract: 3 zones, single line */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 dark:border-neutral-800/80 bg-neutral-50/90 dark:bg-[#090909]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-10">
          <a
            href="#beranda"
            className="font-display text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap shrink-0"
          >
            NMC FX
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-neutral-600 dark:text-neutral-300">
            <a
              href="#simulasi"
              className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Simulasi
            </a>
            <a
              href="#keunggulan"
              className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Keunggulan
            </a>
            <a
              href="#cara-kerja"
              className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Cara Kerja
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors shrink-0"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {signingIn ? 'Memproses...' : 'Masuk Member'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split Section */}
      <section
        id="beranda"
        className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:px-10 lg:pt-16 lg:pb-20"
      >
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-orange-600 dark:text-orange-400">
              Jurnal Trading Komunitas NMC FX
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-neutral-900 dark:text-white sm:text-5xl lg:text-[3.35rem]">
              Catat Setiap Eksekusi. Ukur Profit dan Winrate Secara Otomatis.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-600 dark:text-neutral-300 lg:text-[17px]">
              Dirancang khusus untuk member NMC FX agar disiplin mengevaluasi posisi forex, emas, dan indeks. Masukkan harga entry, exit, serta lot—sistem langsung menghitung pips, profit atau loss bersih, rasio risk-reward, dan winrate Anda.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex h-12 items-center justify-center gap-2.5 rounded-lg bg-orange-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <span>{signingIn ? 'Menghubungkan Akun...' : 'Masuk dengan Google'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#simulasi"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-6 text-sm font-semibold text-neutral-800 dark:text-neutral-200 transition-colors hover:bg-neutral-200/50 dark:hover:bg-neutral-800/70 whitespace-nowrap shrink-0"
              >
                Coba Simulasi Kalkulator
              </a>
            </div>

            {authError && (
              <p className="mt-4 text-sm text-red-600 dark:text-red-400">
                {authError}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
              <span>Tersinkronisasi Cloud</span>
              <span aria-hidden="true">·</span>
              <span>Mendukung Forex, XAUUSD &amp; Indeks</span>
              <span aria-hidden="true">·</span>
              <span>Ekspor CSV</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="flex h-full min-h-[320px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-black lg:min-h-[460px]">
              <div className="flex flex-1 items-center justify-center p-10 sm:p-14">
                {!heroImgError ? (
                  <img
                    src={BRAND_ASSETS.heroDesk}
                    alt="Logo NMC FX"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="max-h-[280px] w-full object-contain object-center"
                  />
                ) : (
                  <div className="flex h-48 w-full items-center justify-center text-center">
                    <TrendingUp className="h-16 w-16 text-orange-500/80" />
                  </div>
                )}
              </div>
              <div className="border-t border-neutral-800/80 bg-[#090909]/95 px-6 py-5 sm:px-8">
                <p className="text-xs font-medium text-orange-400">
                  Evaluasi Berbasis Data
                </p>
                <p className="mt-1 max-w-md text-sm leading-relaxed text-neutral-300">
                  Satu ruang kerja privat untuk melacak performa strategi, kedisiplinan emosi, serta pertumbuhan kurva ekuitas setiap minggu.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 4-column summary strip below hero split */}
        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-neutral-200 dark:border-neutral-800 pt-10 lg:grid-cols-4">
          <div>
            <p className="font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
              Otomatis
            </p>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Pips, Net P/L &amp; Risk-Reward
            </p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold tabular-nums text-orange-500">
              Real-Time
            </p>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Winrate &amp; Profit Factor
            </p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
              14+ Pair
            </p>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              FX Mayor, Cross, XAUUSD &amp; Indeks
            </p>
          </div>
          <div>
            <p className="font-mono text-lg sm:text-xl font-bold tabular-nums text-neutral-900 dark:text-white">
              USD · IDR · IDC · CENT
            </p>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Dukungan multi akun &amp; jenis modal
            </p>
          </div>
        </div>
      </section>

      {/* Live Interactive Simulation Section */}
      <section
        id="simulasi"
        className="border-y border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E0E10] py-16 lg:py-20"
      >
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-neutral-900 dark:text-white sm:text-3xl">
              Coba Perhitungan Profit, Loss &amp; Winrate Otomatis
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-base">
              Ubah pair, harga entry, exit, atau jumlah menang dan kalah di bawah ini untuk melihat bagaimana mesin kalkulasi NMC FX bekerja secara instan sebelum Anda masuk.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Form Side */}
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#141416] p-6 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                    Pair Instrumen
                  </label>
                  <select
                    value={pair}
                    onChange={(e) => handlePairChange(e.target.value)}
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm font-mono font-medium text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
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
                    Arah Posisi
                  </label>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-200/70 dark:bg-[#090909] p-1 h-10">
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
                    Ukuran Lot
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={lotSize}
                    onChange={(e) => setLotSize(e.target.value)}
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                    Harga Entry
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={entryPrice}
                    onChange={(e) => setEntryPrice(e.target.value)}
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                    Harga Exit / Close
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={exitPrice}
                    onChange={(e) => setExitPrice(e.target.value)}
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                    Stop Loss (untuk RR)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#090909] px-3 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-6 border-t border-neutral-200 dark:border-neutral-800 pt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium text-neutral-600 dark:text-neutral-400">
                      Simulasi Trade Win
                    </span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {simWins} trade
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="30"
                    value={simWins}
                    onChange={(e) => setSimWins(Number(e.target.value))}
                    className="w-full accent-orange-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium text-neutral-600 dark:text-neutral-400">
                      Simulasi Trade Loss
                    </span>
                    <span className="font-mono font-semibold text-red-600 dark:text-red-400 tabular-nums">
                      {simLosses} trade
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="30"
                    value={simLosses}
                    onChange={(e) => setSimLosses(Number(e.target.value))}
                    className="w-full accent-red-600"
                  />
                </div>
              </div>
            </div>

            {/* Instant Output Side */}
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#141416] p-6 flex flex-col justify-between lg:col-span-5">
              <div>
                <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                  <span>Hasil Kalkulasi Otomatis</span>
                  <span
                    className={`font-mono font-semibold ${
                      preview.outcome === 'WIN'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : preview.outcome === 'LOSS'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {preview.outcome === 'WIN'
                      ? 'PROFIT (WIN)'
                      : preview.outcome === 'LOSS'
                        ? 'RUGI (LOSS)'
                        : preview.outcome === 'BE'
                          ? 'IMPAS (BE)'
                          : 'POSISI OPEN'}
                  </span>
                </div>

                <p
                  className={`mt-2 font-mono text-4xl font-bold tabular-nums tracking-tight ${
                    preview.netPnl > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : preview.netPnl < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-neutral-900 dark:text-white'
                  }`}
                >
                  {formatMoney(preview.netPnl, 'USD', 16200, true)}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-neutral-200 dark:border-neutral-800 pt-4">
                  <div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">Perolehan Pips</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-neutral-900 dark:text-white">
                      {formatSignedPips(preview.pips)} pips
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">Rasio Risk:Reward</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-neutral-900 dark:text-white">
                      {preview.rrRatio !== 0 ? `${formatSignedNumber(preview.rrRatio, 2)}R` : '-'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-neutral-200 dark:border-neutral-800 pt-5">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Winrate Simulasi ({simWins}W / {simLosses}L)
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
                      {simWinrate.toFixed(1)}%
                    </p>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {simTotal} transaksi
                  </p>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-red-500/20">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-200"
                    style={{ width: `${simWinrate}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Architecture Section */}
      <section id="keunggulan" className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-neutral-900 dark:text-white sm:text-3xl">
            Semua Kebutuhan Evaluasi Trader dalam Satu Workspace
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
            <BookOpen className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <h3 className="mt-4 font-display text-lg font-bold text-neutral-900 dark:text-white">
              01. Jurnal Posisi Presisi
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              Catat pair, arah posisi, lot, entry, exit, SL, dan TP dengan cepat. Profit, loss, pips, dan rasio risk-reward otomatis terhitung instan.
            </p>
          </div>
          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
            <BarChart3 className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <h3 className="mt-4 font-display text-lg font-bold text-neutral-900 dark:text-white">
              02. Analitik Winrate &amp; Kalender
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              Pantau kurva ekuitas, Profit Factor, drawdown maksimal, kalender P/L harian, serta winrate berdasarkan strategi dan kondisi emosi Anda.
            </p>
          </div>
          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
            <Calculator className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <h3 className="mt-4 font-display text-lg font-bold text-neutral-900 dark:text-white">
              03. Kalkulator Risiko &amp; Lot
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              Hitung ukuran lot ideal sebelum membuka posisi sesuai persentase risiko harian Anda, lengkap dengan proyeksi pertumbuhan berdasarkan winrate.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="cara-kerja"
        className="border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E0E10] py-16 lg:py-20"
      >
        <div className="mx-auto max-w-7xl px-6 lg:px-10 flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-neutral-900 dark:text-white sm:text-3xl">
              Mulai Mencatat dalam 30 Detik
            </h2>
            <ul className="mt-6 space-y-4 text-sm text-neutral-700 dark:text-neutral-300">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                <span>Masuk menggunakan akun Google untuk membuat ruang jurnal privat NMC FX Anda.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                <span>Atur modal awal dan target bulanan, lalu tambahkan catatan transaksi pertama Anda.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                <span>Profit, loss, pips, dan winrate langsung terhitung dan tergambar pada grafik otomatis.</span>
              </li>
            </ul>
          </div>

          <div className="flex flex-col items-start gap-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#141416] p-8 lg:min-w-[360px]">
            <p className="font-display text-xl font-bold text-neutral-900 dark:text-white">
              Siap Disiplin Bersama NMC FX?
            </p>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Data transaksi Anda tersimpan pribadi dan hanya dapat diakses oleh akun Anda sendiri.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-60"
            >
              <span>{signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-neutral-200 dark:border-neutral-800 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-xs text-neutral-500 dark:text-neutral-400 sm:flex-row lg:px-10">
          <span>NMC FX Jurnal Trading</span>
          <span>Data tersimpan aman di akun pribadi member.</span>
        </div>
      </footer>
    </div>
  );
}
