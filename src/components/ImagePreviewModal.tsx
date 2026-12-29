import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { isSafeImageSource } from '../utils/imageUtils';

interface ImagePreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  notes?: string;
  imageData: string | null;
  loading?: boolean;
}

export function ImagePreviewModal({
  open,
  onClose,
  title,
  subtitle,
  notes,
  imageData,
  loading = false,
}: ImagePreviewModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const safeSrc = imageData && isSafeImageSource(imageData) ? imageData.trim() : null;
  const isExternalUrl = Boolean(safeSrc && /^https?:\/\//i.test(safeSrc));

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-neutral-700 bg-[#111113] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-neutral-800 px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="truncate font-display text-sm sm:text-base font-bold text-white">
              {title}
            </h3>
            {subtitle && (
              <p className="truncate font-mono text-[11px] text-neutral-400">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isExternalUrl && safeSrc && (
              <a
                href={safeSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-700 px-3 text-xs font-medium text-neutral-200 hover:border-orange-500 hover:text-orange-400 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Asli
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-800 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#090909] p-4 flex items-center justify-center min-h-[260px]">
          {loading ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-700 border-t-orange-500" />
              <p className="text-xs text-neutral-400">Memuat foto analisa...</p>
            </div>
          ) : safeSrc ? (
            <img
              src={safeSrc}
              alt={title}
              referrerPolicy="no-referrer"
              className="max-h-[68vh] w-auto max-w-full rounded-lg object-contain"
            />
          ) : (
            <p className="py-12 text-xs text-neutral-500">
              Foto analisa tidak ditemukan atau tautan tidak valid.
            </p>
          )}
        </div>

        {notes && (
          <div className="border-t border-neutral-800 bg-[#141416] px-5 py-3">
            <p className="text-[11px] font-semibold text-orange-400 mb-0.5">
              Catatan Evaluasi
            </p>
            <p className="whitespace-pre-line text-xs leading-relaxed text-neutral-300">
              {notes}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
