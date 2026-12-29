import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { DISCIPLINE_PILLARS, SHOWCASE_SLIDES } from './showcaseData';
import { ShowcaseDisc } from './ShowcaseDisc';
import { usePrefersReducedMotion, useSectionProgress } from './useScrollMotion';

function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - clamped, 3);
}

/* -------------------------------------------------------------------------- */
/* Act 2 — Scroll-Linked Split Storytelling ("DISIPLIN DULU, BARU PROFIT.")   */
/* -------------------------------------------------------------------------- */
export function DisciplineStoryAct() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const progress = useSectionProgress(sectionRef, 'through');
  const reduced = usePrefersReducedMotion();

  const shiftY = reduced ? 0 : (0.5 - progress) * 84;
  const discRotate = reduced ? 0 : (progress - 0.5) * 44;
  const accentUp = reduced ? 0 : (0.5 - progress) * 120;
  const accentDown = reduced ? 0 : (progress - 0.5) * 100;

  return (
    <section
      id="disiplin"
      ref={sectionRef}
      className="relative overflow-hidden bg-[#9F2B08] text-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_48%,rgba(249,115,22,0.28)_0%,rgba(159,43,8,0)_54%),linear-gradient(180deg,rgba(9,9,9,0.24)_0%,rgba(9,9,9,0)_24%,rgba(9,9,9,0.34)_100%)]"
      />

      <div className="relative mx-auto grid min-h-[82vh] max-w-7xl grid-cols-1 items-center gap-12 px-6 py-24 lg:grid-cols-12 lg:px-10 lg:py-28">
        {/* Copy Column */}
        <div className="lg:col-span-6">
          <p className="font-mono text-xs tracking-[0.18em] text-white/75 uppercase">
            01 · Fondasi Evaluasi
          </p>
          <h2 className="mt-4 font-poster text-[clamp(3.2rem,7.2vw,6.1rem)] font-extrabold uppercase leading-[0.88] tracking-[-0.015em] text-white">
            Disiplin Dulu,
            <br />
            Baru Profit.
          </h2>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-white/85 sm:text-base">
            Konsistensi lahir dari evaluasi jujur setelah setiap posisi ditutup. NMC FX menyatukan pencatatan harga, foto analisa chart, emosi, serta batas risiko harian dalam satu alur yang cepat dibaca.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/25 pt-5 text-xs font-medium text-white/90">
            {DISCIPLINE_PILLARS.map((pillar, idx) => (
              <span key={pillar} className="inline-flex items-center gap-3 whitespace-nowrap">
                <span>{pillar}</span>
                {idx < DISCIPLINE_PILLARS.length - 1 && (
                  <span aria-hidden="true" className="text-white/45">
                    ·
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Parallax Disc Column */}
        <div className="relative flex items-center justify-center lg:col-span-6">
          {/* Drifting geometric candlestick accent (top-right) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 80 120"
            className="pointer-events-none absolute -top-6 right-2 h-24 w-16 text-white/45 sm:right-8 sm:h-28 sm:w-20"
            style={{
              transform: `translate3d(0, ${accentUp}px, 0) rotate(12deg)`,
              willChange: 'transform',
            }}
          >
            <line x1="22" y1="12" x2="22" y2="108" stroke="currentColor" strokeWidth="2" />
            <rect x="13" y="34" width="18" height="44" rx="2" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
            <line x1="56" y1="6" x2="56" y2="96" stroke="#FDBA74" strokeWidth="2" />
            <rect x="47" y="22" width="18" height="52" rx="2" fill="#F97316" fillOpacity="0.5" stroke="#FDBA74" strokeWidth="2" />
          </svg>

          {/* Drifting hairline crosshair (bottom-left) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 72 72"
            className="pointer-events-none absolute -bottom-6 left-2 h-16 w-16 text-white/40 sm:left-10"
            style={{
              transform: `translate3d(0, ${accentDown}px, 0)`,
              willChange: 'transform',
            }}
          >
            <circle cx="36" cy="36" r="26" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 6" />
            <line x1="36" y1="4" x2="36" y2="68" stroke="currentColor" strokeWidth="1.5" />
            <line x1="4" y1="36" x2="68" y2="36" stroke="currentColor" strokeWidth="1.5" />
          </svg>

          <div
            className="w-[270px] sm:w-[360px] lg:w-[410px]"
            style={{
              transform: `translate3d(0, ${shiftY}px, 0) rotate(${discRotate}deg)`,
              willChange: 'transform',
            }}
          >
            <ShowcaseDisc slide={SHOWCASE_SLIDES[2]} ringClassName="ring-2 ring-white/25" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Act 3 — Scroll-Linked Horizontal Rail ("ENAM MODUL, SATU JURNAL.")         */
/* -------------------------------------------------------------------------- */
interface ModuleRailActProps {
  onSignIn: () => Promise<void>;
}

export function ModuleRailAct({ onSignIn }: ModuleRailActProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const progress = useSectionProgress(wrapperRef, 'sticky');
  const reduced = usePrefersReducedMotion();

  const translatePct = reduced ? 0 : progress * 66;

  return (
    <section
      id="modul"
      className="relative bg-[#0E0E10] text-white border-t border-white/10"
    >
      {/* Desktop: sticky scroll-driven horizontal showcase rail */}
      <div ref={wrapperRef} className="hidden lg:block h-[240vh] relative">
        <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden bg-[radial-gradient(circle_at_18%_22%,rgba(234,88,12,0.16)_0%,rgba(14,14,16,0)_45%)]">
          <div className="mx-auto w-full max-w-7xl px-10 mb-8 flex items-end justify-between gap-6">
            <div>
              <p className="font-mono text-xs tracking-[0.18em] text-orange-400 uppercase">
                02 · Rangkaian Fitur
              </p>
              <h2 className="mt-2 font-poster text-[clamp(3rem,5.4vw,4.75rem)] font-extrabold uppercase leading-[0.9] text-white">
                Enam Modul, Satu Jurnal.
              </h2>
            </div>
            <p className="font-mono text-xs tabular-nums text-white/60">
              {String(Math.min(6, Math.max(1, Math.round(progress * 5) + 1))).padStart(2, '0')} / 06
            </p>
          </div>

          <div
            className="flex gap-8 pl-[max(2.5rem,calc((100vw-80rem)/2+2.5rem))] pr-16"
            style={{
              transform: `translate3d(-${translatePct}%, 0, 0)`,
              willChange: 'transform',
            }}
          >
            {SHOWCASE_SLIDES.map((slide) => (
              <article
                key={slide.id}
                className="group relative flex w-[500px] shrink-0 items-center gap-6 overflow-hidden rounded-2xl border border-white/15 bg-[#151518] p-7 transition-colors hover:border-orange-500/60"
                style={{
                  backgroundImage: `radial-gradient(circle at 82% 50%, ${slide.stageBg}55 0%, transparent 62%)`,
                }}
              >
                <div className="flex flex-1 flex-col justify-between min-h-[210px]">
                  <div>
                    <p className="font-mono text-xs tabular-nums text-orange-400">
                      {slide.indexLabel} · {slide.accentLabel}
                    </p>
                    <h3 className="mt-3 font-poster text-5xl font-extrabold uppercase leading-[0.92] text-white">
                      {slide.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-white/75">
                      {slide.subtitle}
                    </p>
                  </div>

                  <div className="mt-5">
                    {slide.targetSection === '#simulasi' ? (
                      <a
                        href="#simulasi"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-orange-400 transition-colors whitespace-nowrap"
                      >
                        <span>{slide.ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onSignIn()}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-orange-400 transition-colors whitespace-nowrap"
                      >
                        <span>{slide.ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="w-[180px] shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-6 group-hover:scale-105">
                  <ShowcaseDisc slide={slide} />
                </div>
              </article>
            ))}
          </div>

          {/* Scroll progress hairline */}
          <div className="mx-auto mt-10 w-full max-w-7xl px-10">
            <div className="h-[2px] w-full overflow-hidden bg-white/15">
              <div
                className="h-full bg-orange-500 origin-left"
                style={{
                  transform: `scaleX(${Math.max(0.06, reduced ? 1 : progress)})`,
                  willChange: 'transform',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet: clean native horizontal snap strip */}
      <div className="lg:hidden px-6 py-16">
        <p className="font-mono text-xs tracking-[0.18em] text-orange-400 uppercase">
          02 · Rangkaian Fitur
        </p>
        <h2 className="mt-2 font-poster text-[clamp(2.6rem,11vw,4rem)] font-extrabold uppercase leading-[0.9] text-white">
          Enam Modul, Satu Jurnal.
        </h2>

        <div className="mt-8 -mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4">
          {SHOWCASE_SLIDES.map((slide) => (
            <article
              key={slide.id}
              className="flex w-[82vw] max-w-[340px] shrink-0 snap-center flex-col justify-between rounded-2xl border border-white/15 bg-[#151518] p-5"
              style={{
                backgroundImage: `radial-gradient(circle at 80% 24%, ${slide.stageBg}55 0%, transparent 62%)`,
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] tabular-nums text-orange-400">
                    {slide.indexLabel} / 06
                  </p>
                  <h3 className="mt-1.5 font-poster text-4xl font-extrabold uppercase leading-[0.92] text-white">
                    {slide.title}
                  </h3>
                </div>
                <div className="w-[88px] shrink-0">
                  <ShowcaseDisc slide={slide} />
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-white/75">
                {slide.subtitle}
              </p>
              <div className="mt-4 pt-3 border-t border-white/10">
                {slide.targetSection === '#simulasi' ? (
                  <a
                    href="#simulasi"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    <span>{slide.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    <span>{slide.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Act 5 — Orbital Convergence Finale ("#DisiplinTrading")                    */
/* -------------------------------------------------------------------------- */
interface OrbitFinaleActProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
}

const ORBIT_START_OFFSETS = [
  { x: -340, y: -180 },
  { x: 0, y: -230 },
  { x: 340, y: -180 },
  { x: -350, y: 150 },
  { x: 0, y: 210 },
  { x: 350, y: 150 },
];

export function OrbitFinaleAct({ onSignIn, signingIn }: OrbitFinaleActProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const progress = useSectionProgress(wrapperRef, 'sticky');
  const reduced = usePrefersReducedMotion();

  const converge = reduced ? 1 : easeOutCubic(Math.min(1, progress / 0.82));
  const spread = 1 - converge;
  const textOpacity = reduced ? 1 : Math.min(1, Math.max(0.2, (progress - 0.1) * 1.45));
  const textShift = reduced ? 0 : (1 - Math.min(1, progress * 1.25)) * 28;

  return (
    <section
      id="gabung"
      ref={wrapperRef}
      className="relative bg-[#9A2C0A] text-white lg:h-[165vh]"
    >
      <div className="relative flex min-h-[82vh] flex-col items-center justify-center overflow-hidden px-6 py-20 lg:sticky lg:top-0 lg:h-screen lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(249,115,22,0.28)_0%,rgba(154,44,10,0)_58%),linear-gradient(180deg,rgba(9,9,9,0.28)_0%,rgba(9,9,9,0.04)_45%,rgba(9,9,9,0.38)_100%)]"
        />

        {/* Converging 6-disc ring tray */}
        <div className="relative z-10 flex h-[250px] w-[250px] items-center justify-center rounded-full border border-white/25 bg-[#090909]/45 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.8)] sm:h-[310px] sm:w-[310px]">
          <div
            aria-hidden="true"
            className="absolute inset-4 rounded-full border border-dashed border-white/15"
          />

          {SHOWCASE_SLIDES.map((slide, idx) => {
            const angle = ((idx * 60 - 90) * Math.PI) / 180;
            const ringRadius = 92; // px on desktop (scaled cleanly via transform)
            const targetX = Math.cos(angle) * ringRadius;
            const targetY = Math.sin(angle) * ringRadius;
            const start = ORBIT_START_OFFSETS[idx];

            const x = targetX + start.x * spread;
            const y = targetY + start.y * spread;
            const scale = 0.72 + 0.28 * converge;
            const rot = spread * (idx % 2 === 0 ? -36 : 36);

            return (
              <div
                key={slide.id}
                className="absolute h-[76px] w-[76px] sm:h-[94px] sm:w-[94px]"
                style={{
                  transform: `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${rot}deg)`,
                  willChange: 'transform',
                }}
              >
                <ShowcaseDisc
                  slide={slide}
                  ringClassName="ring-2 ring-white/25"
                />
              </div>
            );
          })}
        </div>

        {/* Finale Statement */}
        <div
          className="relative z-10 mt-10 text-center"
          style={{
            opacity: textOpacity,
            transform: `translate3d(0, ${textShift}px, 0)`,
            willChange: 'transform, opacity',
          }}
        >
          <p className="font-poster text-[clamp(2rem,4.6vw,3.5rem)] font-extrabold uppercase leading-none tracking-tight text-white">
            Enam Modul. Satu Jurnal.
          </p>
          <p className="mt-2 font-poster italic text-[clamp(2.8rem,8.4vw,6.4rem)] font-extrabold leading-[0.9] tracking-[-0.015em] text-[#FED7AA]">
            #DisiplinTrading
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={signingIn}
              className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-white px-7 text-sm font-bold text-neutral-950 transition-transform duration-150 hover:scale-[1.03] hover:bg-orange-50 disabled:opacity-60 whitespace-nowrap"
            >
              <span>{signingIn ? 'Menghubungkan Akun...' : 'Masuk dengan Google'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
