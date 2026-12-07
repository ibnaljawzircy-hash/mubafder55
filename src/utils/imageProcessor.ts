export const SHORT_REPORT_PRESETS = [
  'تم التنفيذ بنجاح',
  'مشاركة وتنظيم رائع',
  'تعاون وإنجاز مميز',
  'تنظيم واستقبال المشاركين',
  'توثيق وتغطية المبادرة',
  'مبادرة نافعة وممتعة',
] as const;

export function countReportWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function normalizeMaxThreeWords(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 3).join(' ');
}

export interface ProcessedPhotoResult {
  dataUrl: string;
  sizeKB: number;
  width: number;
  height: number;
}

/**
 * Automatically center-crops any uploaded image into a clean 16:9 landscape frame
 * and compresses it to a small JPEG (< ~85 KB) to conserve Firestore storage space.
 */
export async function processLandscapePhoto(file: File): Promise<ProcessedPhotoResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح.');
  }

  const imageUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة الصورة، يرجى تجربة صورة أخرى.'));
      el.src = imageUrl;
    });

    const targetWidth = 640;
    const targetHeight = 360; // Strict 16:9 landscape aspect ratio
    const targetAspect = targetWidth / targetHeight;

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const srcAspect = srcW / srcH;

    let cropX = 0;
    let cropY = 0;
    let cropW = srcW;
    let cropH = srcH;

    if (srcAspect > targetAspect) {
      // Wider than 16:9 -> crop left/right equally
      cropW = Math.round(srcH * targetAspect);
      cropX = Math.round((srcW - cropW) / 2);
    } else if (srcAspect < targetAspect) {
      // Taller (or portrait) -> center-crop horizontally into 16:9 landscape
      cropH = Math.round(srcW / targetAspect);
      cropY = Math.round((srcH - cropH) / 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر معالجة الصورة في المتصفح.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, targetWidth, targetHeight);

    const qualities = [0.72, 0.58, 0.46, 0.36, 0.28];
    let bestDataUrl = '';

    for (const q of qualities) {
      bestDataUrl = canvas.toDataURL('image/jpeg', q);
      if (bestDataUrl.length <= 115000) {
        break;
      }
    }

    // Extra safety shrink if still above Firestore limit
    if (bestDataUrl.length > 145000) {
      const smallCanvas = document.createElement('canvas');
      smallCanvas.width = 480;
      smallCanvas.height = 270;
      const sCtx = smallCanvas.getContext('2d');
      if (sCtx) {
        sCtx.drawImage(canvas, 0, 0, 480, 270);
        bestDataUrl = smallCanvas.toDataURL('image/jpeg', 0.45);
      }
    }

    const approxBytes = Math.round((bestDataUrl.length * 3) / 4);
    return {
      dataUrl: bestDataUrl,
      sizeKB: Math.max(1, Math.round(approxBytes / 1024)),
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
