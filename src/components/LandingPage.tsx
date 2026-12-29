import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Moon,
  Sun,
} from 'lucide-react';
import {
  POPULAR_PAIRS,
  TradeDirection,
} from '../types/trading';
import {
  computeTradeMetrics,
  formatMoney,
  formatSignedNumber,
  formatSignedPips,
} from '../utils/calculations';
import { SHOWCASE_SLIDES } from './landing/showcaseData';
import { ShowcaseDisc } from './landing/ShowcaseDisc';
import { usePrefersReducedMotion } from './landing/useScrollMotion';
import {
  DisciplineStoryAct,
  ModuleRailAct,
  OrbitFinaleAct,
} from './landing/MotionActs';

interface LandingPageProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
  darkMode: boolean;
  onToggleTheme: () => void;
}

const AUTO_ADVANCE_MS = 4400;

export function LandingPage({
  onSignIn,
  signingIn,
  authError,
  darkMode,
  onToggleTheme,
}: LandingPageProps) {
  const reduced = usePrefersReducedMotion();

  // Act 1 — Kinetic Stage Carousel state
  const [activeIdx, setActiveIdx] = useState(0);
  const [directionDir, setDirectionDir] = useState<'next' | 'prev'>('next');
  const [isPaused, setIsPaused] = useState(false);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const dragStartX = useRef<number | null>(null);

  const count = SHOWCASE_SLIDES.length;
  const activeSlide = SHOWCASE_SLIDES[activeIdx];
  const prevIdx = (activeIdx - 1 + count) % count;
  const nextIdx = (activeIdx + 1) % count;
  const prevSlide = SHOWCASE_SLIDES[prevIdx];
  const nextSlide = SHOWCASE_SLIDES[nextIdx];

  const goToSlide = useCallback(
    (index: number, dir: 'next' | 'prev' = 'next') => {
      setDirectionDir(dir);
      setActiveIdx((index + count) % count);
    },
    [count],
  );

  const handleNext = useCallback(() => {
    setDirectionDir('next');
    setActiveIdx((prev) => (prev + 1) % count);
  }, [count]);

  const handlePrev = useCallback(() => {
    setDirectionDir('prev');
    setActiveIdx((prev) => (prev - 1 + count) % count);
  }, [count]);

  // Smooth auto-advance paused on hover, focus, drag, or reduced motion
  useEffect(() => {
    if (reduced || isPaused) return;
    const timer = window.setInterval(handleNext, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [reduced, isPaused, handleNext]);

  // Keyboard navigation on Act 1
  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    }
  };

  // Pointer parallax (subtle, compositor-only)
  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reduced || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setPointer({ x: nx, y: ny });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    dragStartX.current = e.clientX;
    setIsPaused(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (dragStartX.current !== null) {
      const delta = e.clientX - dragStartX.current;
      if (Math.abs(delta) > 48) {
        if (delta < 0) handleNext();
        else handlePrev();
      }
      dragStartX.current = null;
    }
    setIsPaused(false);
  };

  // Interactive preview calculator state (Act 4)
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
    <div className="min-h-screen bg-[#090909] text-neutral-100">
      {/* Top Bar Contract: 3 zones, single line */}
      <header className="fixed top-0 inset-x-0 z-40 h-16 border-b border-white/10 bg-[#090909]/55 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-6 lg:px-10">
          <a
            href="#beranda"
            className="font-poster text-2xl font-extrabold uppercase tracking-[0.04em] text-white whitespace-nowrap shrink-0"
          >
            NMC FX
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-white/80">
            <a
              href="#beranda"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Showcase
            </a>
            <a
              href="#disiplin"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Disiplin
            </a>
            <a
              href="#modul"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Modul
            </a>
            <a
              href="#simulasi"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Simulasi
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white/85 hover:bg-white/10 transition-colors shrink-0"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={signingIn}
              className="rounded-full bg-white px-4 py-2 text-xs font-bold text-neutral-950 transition-colors hover:bg-orange-100 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {signingIn ? 'Memproses...' : 'Masuk Member'}
            </button>
          </div>
        </div>
      </header>

      {/* ACT 1 — Full-Viewport Kinetic Poster Stage */}
      <section
        id="beranda"
        tabIndex={0}
        onKeyDown={handleStageKeyDown}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => {
          setIsPaused(false);
          setPointer({ x: 0, y: 0 });
        }}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStartX.current = null;
          setIsPaused(false);
        }}
        className="relative flex min-h-[100svh] select-none flex-col justify-between overflow-hidden pt-20 pb-8 outline-none transition-[background-color] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] sm:pb-10"
        style={{ backgroundColor: activeSlide.stageBg }}
      >
        {/* Subtle vignette + warm radial depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(249,115,22,0.22)_0%,transparent_52%),linear-gradient(180deg,rgba(0,0,0,0.34)_0%,transparent_28%,transparent_68%,rgba(0,0,0,0.48)_100%)]"
        />

        {/* Subtle eyebrow line */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pt-3 text-center sm:pt-5 lg:px-10">
          <p className="font-mono text-[11px] tracking-[0.22em] text-white/75 uppercase">
            Jurnal Trading Komunitas NMC FX · {activeSlide.accentLabel}
          </p>
        </div>

        {/* Center kinetic word + peeking discs + active hero disc */}
        <div className="relative z-10 my-auto flex w-full flex-col items-center justify-center py-6 sm:py-10">
          {/* Drifting left candlestick outline */}
          <svg
            aria-hidden="true"
            viewBox="0 0 64 112"
            className="pointer-events-none absolute left-[7%] top-[12%] hidden h-24 w-12 text-white/30 md:block nmc-float-slow"
            style={{
              transform: `translate3d(${pointer.x * -24}px, ${pointer.y * -18}px, 0)`,
              willChange: 'transform',
            }}
          >
            <line x1="32" y1="6" x2="32" y2="106" stroke="currentColor" strokeWidth="2" />
            <rect x="20" y="28" width="24" height="52" rx="2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2" />
          </svg>

          {/* Drifting right geometric reticle */}
          <svg
            aria-hidden="true"
            viewBox="0 0 72 72"
            className="pointer-events-none absolute right-[8%] bottom-[12%] hidden h-20 w-20 text-white/30 md:block nmc-float-reverse"
            style={{
              transform: `translate3d(${pointer.x * 26}px, ${pointer.y * 20}px, 0)`,
              willChange: 'transform',
            }}
          >
            <circle cx="36" cy="36" r="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 6" />
            <line x1="36" y1="6" x2="36" y2="66" stroke="currentColor" strokeWidth="1.5" />
            <line x1="6" y1="36" x2="66" y2="36" stroke="currentColor" strokeWidth="1.5" />
          </svg>

          {/* Giant kinetic display title behind center disc */}
          <div className="pointer-events-none relative flex w-full items-center justify-center overflow-hidden px-4">
            <h1
              key={`${activeSlide.id}-title`}
              className={`font-poster text-center text-[clamp(4.4rem,18.5vw,15.5rem)] font-extrabold uppercase leading-[0.82] tracking-[-0.02em] text-white whitespace-nowrap ${
                directionDir === 'next' ? 'nmc-poster-in-right' : 'nmc-poster-in-left'
              }`}
              style={{
                transform: reduced
                  ? undefined
                  : `translate3d(${pointer.x * -18}px, ${pointer.y * -8}px, 0)`,
                willChange: 'transform',
              }}
            >
              {activeSlide.title}
            </h1>
          </div>

          {/* Orbiting Discs Layer */}
          <div className="relative -mt-[2.2rem] flex w-full max-w-7xl items-center justify-center px-6 sm:-mt-[5.2rem] lg:-mt-[8.6rem]">
            {/* Peeking Left Disc (clickable) */}
            <button
              type="button"
              onClick={() => goToSlide(prevIdx, 'prev')}
              aria-label={`Lihat modul sebelumnya: ${prevSlide.title}`}
              className="group absolute left-0 hidden w-[135px] -translate-x-4 cursor-pointer opacity-80 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-105 hover:opacity-100 md:block lg:left-6 lg:w-[195px] lg:translate-x-0"
              style={{
                transform: reduced
                  ? undefined
                  : `translate3d(${pointer.x * -12}px, ${pointer.y * 10}px, 0)`,
              }}
            >
              <ShowcaseDisc slide={prevSlide} />
            </button>

            {/* Primary Center Disc */}
            <div
              key={`${activeSlide.id}-disc`}
              className={`relative z-20 w-[235px] sm:w-[320px] lg:w-[390px] ${
                directionDir === 'next' ? 'nmc-poster-in-right' : 'nmc-poster-in-left'
              }`}
              style={{
                transform: reduced
                  ? undefined
                  : `translate3d(${pointer.x * 16}px, ${pointer.y * 14}px, 0)`,
                willChange: 'transform',
              }}
            >
              <ShowcaseDisc
                slide={activeSlide}
                priority
                ringClassName="ring-2 ring-white/30"
              />
            </div>

            {/* Peeking Right Disc (clickable) */}
            <button
              type="button"
              onClick={() => goToSlide(nextIdx, 'next')}
              aria-label={`Lihat modul berikutnya: ${nextSlide.title}`}
              className="group absolute right-0 hidden w-[135px] translate-x-4 cursor-pointer opacity-80 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-105 hover:opacity-100 md:block lg:right-6 lg:w-[195px] lg:translate-x-0"
              style={{
                transform: reduced
                  ? undefined
                  : `translate3d(${pointer.x * 12}px, ${pointer.y * -10}px, 0)`,
              }}
            >
              <ShowcaseDisc slide={nextSlide} />
            </button>
          </div>
        </div>

        {/* Bottom Editorial Stage HUD */}
        <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 sm:flex-row sm:items-end sm:justify-between lg:px-10">
          <div className="max-w-md">
            <div className="flex items-center gap-4">
              <p className="font-mono text-2xl font-bold tabular-nums text-white sm:text-3xl">
                {activeSlide.indexLabel}
                <span className="ml-1.5 text-sm font-medium text-white/55">
                  / 06
                </span>
              </p>

              {/* Hairline interactive slide indicator track */}
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih modul showcase">
                {SHOWCASE_SLIDES.map((s, idx) => {
                  const isCurrent = idx === activeIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Modul ${s.indexLabel}: ${s.title}`}
                      onClick={() => goToSlide(idx, idx > activeIdx ? 'next' : 'prev')}
                      className={`h-[3px] rounded-full transition-all duration-300 ${
                        isCurrent
                          ? 'w-8 bg-white'
                          : 'w-3 bg-white/35 hover:bg-white/65'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-[15px]">
              {activeSlide.caption}
            </p>

            {authError && (
              <p className="mt-3 rounded-lg border border-red-300/40 bg-black/55 px-3 py-1.5 text-xs text-red-200">
                {authError}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 self-start sm:self-end shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Slide sebelumnya"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/25 text-white hover:bg-white hover:text-neutral-950 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Slide berikutnya"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/25 text-white hover:bg-white hover:text-neutral-950 transition-colors"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={signingIn}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-neutral-950 transition-transform duration-150 hover:scale-[1.03] hover:bg-orange-50 disabled:opacity-60 whitespace-nowrap"
            >
              <span>{signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ACT 2 — Scroll-Linked Split Storytelling ("DISIPLIN DULU, BARU PROFIT.") */}
      <DisciplineStoryAct />

      {/* ACT 3 — Horizontal Scroll-Linked Module Rail ("ENAM MODUL, SATU JURNAL.") */}
      <ModuleRailAct onSignIn={onSignIn} />

      {/* ACT 4 — Interactive Live Simulation Section */}
      <section
        id="simulasi"
        className="border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 text-neutral-900 dark:bg-[#090909] dark:text-neutral-100 py-20 lg:py-24"
      >
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="max-w-2xl">
            <p className="font-mono text-xs tracking-[0.18em] text-orange-600 dark:text-orange-400 uppercase">
              03 · Uji Kalkulasi
            </p>
            <h2 className="mt-2 font-poster text-[clamp(2.6rem,5vw,4.25rem)] font-extrabold uppercase leading-[0.92] text-neutral-900 dark:text-white">
              Simulasi Profit, Loss &amp; Winrate.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-base">
              Ubah pair, harga entry, exit, atau jumlah menang dan kalah di bawah ini untuk mencoba mesin kalkulasi NMC FX secara instan sebelum masuk ke jurnal pribadi Anda.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Form Side */}
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                    Pair Instrumen
                  </label>
                  <select
                    value={pair}
                    onChange={(e) => handlePairChange(e.target.value)}
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 text-sm font-mono font-medium text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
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
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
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
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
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
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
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
                    className="h-10 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#090909] px-3 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:border-orange-500 focus:outline-none"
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
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] p-6 flex flex-col justify-between lg:col-span-5">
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
                    className="h-full bg-emerald-500 transition-transform duration-200 origin-left"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, simWinrate / 100))})` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ACT 5 — Orbital Convergence Finale ("#DisiplinTrading") */}
      <OrbitFinaleAct onSignIn={onSignIn} signingIn={signingIn} />

      <footer className="border-t border-white/10 bg-[#090909] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-xs text-white/55 sm:flex-row lg:px-10">
          <span className="font-poster text-base font-extrabold uppercase tracking-[0.06em] text-white">
            NMC FX Jurnal Trading
          </span>
          <span>Data tersimpan aman di akun pribadi member NMC FX.</span>
        </div>
      </footer>
    </div>
  );
}
