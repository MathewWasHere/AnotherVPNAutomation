export interface CompressedImageResult {
  dataUrl: string;
  originalSizeKB: number;
  compressedSizeKB: number;
  width: number;
  height: number;
  durationMs: number;
}

const TARGET_MAX_BYTES = 140 * 1024; // ~140KB raw (~186KB base64) for fast Iranian mobile uploads
const HARD_RAW_FALLBACK_BYTES = 1.2 * 1024 * 1024; // Allow direct fallback up to 1.2MB if canvas fails

function dataUrlByteSize(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] || "";
  return Math.ceil((base64.length * 3) / 4);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string" && reader.result.startsWith("data:")) {
        resolve(reader.result);
      } else {
        reject(new Error("خطا در خواندن فایل تصویر"));
      }
    };
    reader.onerror = () => reject(new Error("خطا در خواندن فایل تصویر"));
    reader.readAsDataURL(file);
  });
}

function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("خطا در رمزگشایی تصویر"));
    img.src = src;
  });
}

async function decodeDrawableSource(
  file: File
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup?: () => void }> {
  // Stage 1: createImageBitmap (handles EXIF rotation on iOS & Android cleanly)
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => {
            try {
              bitmap.close();
            } catch {
              // ignore
            }
          },
        };
      }
      bitmap.close();
    } catch {
      // Fall through to Image element strategies
    }
  }

  // Stage 2: ObjectURL + <img>
  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await loadImageFromSrc(objectUrl);
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      const urlToRevoke = objectUrl;
      objectUrl = null;
      return {
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        cleanup: () => URL.revokeObjectURL(urlToRevoke),
      };
    }
  } catch {
    // Fall through to FileReader strategy (fixes Telegram/Bale/Instagram WebView blob bugs)
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }

  // Stage 3: FileReader DataURL + <img>
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageFromSrc(rawDataUrl);
  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    throw new Error("ابعاد تصویر نامعتبر است");
  }
  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
  };
}

function encodeCanvasAtMaxDim(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxDim: number,
  qualities: number[]
): { dataUrl: string; width: number; height: number } | null {
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, 0, 0, targetW, targetH);

  let bestDataUrl = "";
  for (const q of qualities) {
    const candidate = canvas.toDataURL("image/jpeg", q);
    if (!candidate.startsWith("data:image/") || dataUrlByteSize(candidate) < 100) {
      continue;
    }
    bestDataUrl = candidate;
    if (dataUrlByteSize(candidate) <= TARGET_MAX_BYTES) {
      break;
    }
  }

  // Release memory on low-RAM Android devices immediately
  canvas.width = 0;
  canvas.height = 0;

  if (!bestDataUrl) return null;
  return { dataUrl: bestDataUrl, width: targetW, height: targetH };
}

export async function compressReceiptImage(file: File): Promise<CompressedImageResult> {
  const startedAt = performance.now();
  const originalSizeKB = Math.max(1, Math.round(file.size / 1024));
  const lowerName = (file.name || "").toLowerCase();
  const mime = (file.type || "").toLowerCase();

  if (
    mime === "application/pdf" ||
    lowerName.endsWith(".pdf") ||
    (mime && !mime.startsWith("image/"))
  ) {
    throw new Error(
      "فقط فایل تصویر قابل ارسال است. اگر رسید شما PDF است، لطفاً از آن اسکرین‌شات بگیرید و عکس آن را انتخاب کنید."
    );
  }

  let decoded: { source: CanvasImageSource; width: number; height: number; cleanup?: () => void } | null = null;
  try {
    decoded = await decodeDrawableSource(file);

    const pass1 = encodeCanvasAtMaxDim(
      decoded.source,
      decoded.width,
      decoded.height,
      900,
      [0.76, 0.62, 0.5, 0.38]
    );
    let finalResult = pass1;

    if (!finalResult || dataUrlByteSize(finalResult.dataUrl) > TARGET_MAX_BYTES) {
      const pass2 = encodeCanvasAtMaxDim(
        decoded.source,
        decoded.width,
        decoded.height,
        720,
        [0.64, 0.5, 0.38]
      );
      if (pass2) finalResult = pass2;
    }

    if (finalResult) {
      const compressedSizeKB = Math.max(
        1,
        Math.round(dataUrlByteSize(finalResult.dataUrl) / 1024)
      );
      const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
      return {
        dataUrl: finalResult.dataUrl,
        originalSizeKB,
        compressedSizeKB,
        width: finalResult.width,
        height: finalResult.height,
        durationMs,
      };
    }
  } catch {
    // Fall through to raw image fallback below for WebView / HEIC quirks
  } finally {
    decoded?.cleanup?.();
  }

  // Safe fallback for small JPG/PNG/WebP when canvas fails inside Telegram/Bale WebView
  const isBrowserSafeRaw =
    mime === "image/jpeg" ||
    mime === "image/jpg" ||
    mime === "image/png" ||
    mime === "image/webp" ||
    /\.(jpe?g|png|webp)$/i.test(lowerName);

  if (isBrowserSafeRaw && file.size > 0 && file.size <= HARD_RAW_FALLBACK_BYTES) {
    const rawDataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl: rawDataUrl,
      originalSizeKB,
      compressedSizeKB: Math.max(1, Math.round(dataUrlByteSize(rawDataUrl) / 1024)),
      width: 0,
      height: 0,
      durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
    };
  }

  throw new Error(
    "این فرمت عکس در مرورگر شما پشتیبانی نشد. لطفاً از صفحه رسید اسکرین‌شات بگیرید و عکس اسکرین‌شات را ارسال کنید."
  );
}
