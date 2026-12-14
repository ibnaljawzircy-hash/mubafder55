export const SHORT_REPORT_PRESETS = [
  'تم التنفيذ بنجاح',
  'مشاركة وتنظيم رائع',
  'تعاون وإنجاز مميز',
  'تنظيم واستقبال المشاركين',
  'توثيق وتغطية المبادرة',
  'مبادرة نافعة وممتعة',
] as const;

export const MAX_REPORT_PHOTO_CHARS = 152000; // Safely under Firestore rules limit (160,000)

export function countReportWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function normalizeMaxThreeWords(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 3).join(' ').slice(0, 80).trim();
}

export interface ProcessedPhotoResult {
  dataUrl: string;
  sizeKB: number;
  width: number;
  height: number;
}

function isLikelyImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
}

/**
 * Automatically center-crops any uploaded image into a uniform 16:9 landscape frame
 * and progressively compresses it to a lightweight JPEG guaranteed to stay well within
 * Firestore document/rule size limits.
 */
export async function processLandscapePhoto(file: File): Promise<ProcessedPhotoResult> {
  if (!isLikelyImageFile(file)) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }

  const imageUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(
          new Error(
            'تعذر قراءة الصورة المختارة. إذا كانت بصيغة HEIC من الجوال يرجى اختيار صورة بصيغة JPG أو PNG.'
          )
        );
      el.src = imageUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('أبعاد الصورة غير صالحة، يرجى تجربة صورة أخرى.');
    }

    const targetAspect = 16 / 9;
    const srcAspect = srcW / srcH;

    let cropX = 0;
    let cropY = 0;
    let cropW = srcW;
    let cropH = srcH;

    if (srcAspect > targetAspect) {
      // Wider than 16:9 -> center-crop left/right equally
      cropW = Math.round(srcH * targetAspect);
      cropX = Math.round((srcW - cropW) / 2);
    } else if (srcAspect < targetAspect) {
      // Taller (or portrait) -> center-crop top/bottom equally into 16:9 landscape
      cropH = Math.round(srcW / targetAspect);
      cropY = Math.round((srcH - cropH) / 2);
    }

    // Uniform 16:9 steps: primary 640x360, fallback smaller 16:9 only if needed for tight size cap
    const sizeSteps: Array<{ width: number; height: number; qualities: number[]; targetChars: number }> = [
      { width: 640, height: 360, qualities: [0.72, 0.58, 0.46, 0.36, 0.28], targetChars: 110000 },
      { width: 480, height: 270, qualities: [0.58, 0.45, 0.34, 0.26], targetChars: 135000 },
      { width: 384, height: 216, qualities: [0.45, 0.32, 0.22], targetChars: MAX_REPORT_PHOTO_CHARS },
    ];

    let bestDataUrl = '';
    let finalWidth = 640;
    let finalHeight = 360;

    for (const step of sizeSteps) {
      const canvas = document.createElement('canvas');
      canvas.width = step.width;
      canvas.height = step.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('تعذر معالجة الصورة في المتصفح.');
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, step.width, step.height);
      ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, step.width, step.height);

      for (const q of step.qualities) {
        bestDataUrl = canvas.toDataURL('image/jpeg', q);
        finalWidth = step.width;
        finalHeight = step.height;
        if (bestDataUrl.length <= step.targetChars) {
          break;
        }
      }

      if (bestDataUrl.length <= MAX_REPORT_PHOTO_CHARS) {
        break;
      }
    }

    if (!bestDataUrl || bestDataUrl.length > MAX_REPORT_PHOTO_CHARS) {
      throw new Error('حجم الصورة كبير جداً حتى بعد الضغط، يرجى اختيار صورة أخرى أصغر حجماً.');
    }

    const approxBytes = Math.round((bestDataUrl.length * 3) / 4);
    return {
      dataUrl: bestDataUrl,
      sizeKB: Math.max(1, Math.round(approxBytes / 1024)),
      width: finalWidth,
      height: finalHeight,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
