import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { ShowcaseSlide } from './showcaseData';

interface ShowcaseDiscProps {
  slide: ShowcaseSlide;
  className?: string;
  priority?: boolean;
  ringClassName?: string;
}

export function ShowcaseDisc({
  slide,
  className = '',
  priority = false,
  ringClassName = 'ring-1 ring-white/25',
}: ShowcaseDiscProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className={`relative aspect-square overflow-hidden rounded-full bg-black shadow-[0_32px_70px_-16px_rgba(0,0,0,0.85)] ${ringClassName} ${className}`}
    >
      {!imgError ? (
        slide.isLogo ? (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_35%_30%,#1e1e22_0%,#090909_62%,#000000_100%)] p-[16%]">
            <img
              src={slide.image}
              alt={`NMC FX — ${slide.title}`}
              referrerPolicy="no-referrer"
              loading={priority ? 'eager' : 'lazy'}
              onError={() => setImgError(true)}
              className="h-full w-full object-contain drop-shadow-[0_12px_28px_rgba(234,88,12,0.35)]"
            />
          </div>
        ) : (
          <img
            src={slide.image}
            alt={`Visual modul ${slide.title} NMC FX`}
            referrerPolicy="no-referrer"
            loading={priority ? 'eager' : 'lazy'}
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover object-center ${slide.cropScale}`}
          />
        )
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-neutral-950 p-6 text-center">
          <TrendingUp className="h-10 w-10 text-orange-500" />
          <span className="mt-2 font-poster text-lg font-extrabold tracking-wide text-white">
            {slide.title}
          </span>
        </div>
      )}

      {/* Subtle glass rim highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_28%_18%,rgba(255,255,255,0.14)_0%,transparent_42%,rgba(0,0,0,0.32)_100%)]"
      />
    </div>
  );
}
