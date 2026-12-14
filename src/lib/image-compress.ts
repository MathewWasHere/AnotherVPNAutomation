export interface CompressedImageResult {
  dataUrl: string;
  originalSizeKB: number;
  compressedSizeKB: number;
  width: number;
  height: number;
  durationMs: number;
}

const MAX_DIMENSION = 1000;
const TARGET_MAX_BYTES = 380 * 1024; // < 400KB

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("خطا در خواندن تصویر فیش"));
    };
    img.src = url;
  });
}

function dataUrlByteSize(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] || "";
  return Math.ceil((base64.length * 3) / 4);
}

export async function compressReceiptImage(file: File): Promise<CompressedImageResult> {
  const startedAt = performance.now();
  const originalSizeKB = Math.max(1, Math.round(file.size / 1024));

  const img = await loadImageElement(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("مرورگر از پردازش تصویر پشتیبانی نمی‌کند");
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const qualities = [0.82, 0.68, 0.54, 0.42];
  let bestDataUrl = canvas.toDataURL("image/jpeg", qualities[0]);

  for (const q of qualities) {
    const candidate = canvas.toDataURL("image/jpeg", q);
    bestDataUrl = candidate;
    if (dataUrlByteSize(candidate) <= TARGET_MAX_BYTES) {
      break;
    }
  }

  const compressedSizeKB = Math.max(1, Math.round(dataUrlByteSize(bestDataUrl) / 1024));
  const durationMs = Math.max(1, Math.round(performance.now() - startedAt));

  return {
    dataUrl: bestDataUrl,
    originalSizeKB,
    compressedSizeKB,
    width: targetW,
    height: targetH,
    durationMs,
  };
}
