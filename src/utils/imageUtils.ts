const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB before compression
const MAX_DATA_URL_LENGTH = 340_000; // ~250 KB encoded, safely under Firestore rules cap

export function isSafeImageSource(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 360_000) return false;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000 || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Format file gambar tidak valid.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export async function compressChartImage(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Gunakan file gambar JPG, PNG, atau WebP.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Ukuran file terlalu besar (maksimal 10 MB).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar.');
  }

  const dimensionSteps = [1280, 1080, 920, 760];
  const qualitySteps = [0.78, 0.66, 0.54, 0.42];
  const mimeCandidates: ('image/webp' | 'image/jpeg')[] = ['image/webp', 'image/jpeg'];

  for (const maxDim of dimensionSteps) {
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
    canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
    ctx.fillStyle = '#090909';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const mime of mimeCandidates) {
      for (const quality of qualitySteps) {
        const result = canvas.toDataURL(mime, quality);
        if (result.startsWith(`data:${mime};base64,`) && result.length <= MAX_DATA_URL_LENGTH) {
          return result;
        }
      }
    }
  }

  throw new Error('Gambar terlalu kompleks untuk dikompres. Coba crop atau gunakan screenshot lebih kecil.');
}
