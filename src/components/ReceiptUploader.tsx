"use client";

import { useRef, useState } from "react";
import { ImagePlus, RefreshCw, CheckCircle2, Loader2 } from "lucide-react";
import { compressReceiptImage, CompressedImageResult } from "@/lib/image-compress";
import { toPersianDigits } from "@/lib/format";

interface ReceiptUploaderProps {
  value: CompressedImageResult | null;
  onChange: (result: CompressedImageResult | null) => void;
}

export function ReceiptUploader({ value, onChange }: ReceiptUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressReceiptImage(file);
      onChange(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در پردازش عکس");
    } finally {
      setCompressing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const triggerPicker = () => {
    inputRef.current?.click();
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {!value ? (
        <button
          type="button"
          onClick={triggerPicker}
          disabled={compressing}
          className="liquid-glass-bar liquid-glass-rim w-full min-h-[176px] border border-dashed border-white/20 active:scale-[0.97] transition-[transform,border-color] duration-150 flex flex-col items-center justify-center gap-3 p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          {compressing ? (
            <>
              <Loader2 className="h-9 w-9 text-white animate-spin" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-base font-bold text-white">
                  در حال آماده‌سازی تصویر…
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  چند لحظه صبر کنید
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="liquid-glass-btn liquid-glass-rim flex h-14 w-14 items-center justify-center text-white">
                <ImagePlus className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-extrabold text-white">
                  انتخاب عکس فیش از گالری
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  اینجا بزنید تا گالری گوشیتون باز بشه
                </p>
              </div>
            </>
          )}
        </button>
      ) : (
        <div className="liquid-glass-bar liquid-glass-rim overflow-hidden p-3">
          <div className="relative h-52 w-full overflow-hidden rounded-2xl bg-black/80">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value.dataUrl}
              alt="پیش‌نمایش فیش واریزی"
              className="h-full w-full object-contain"
            />
            <button
              type="button"
              onClick={triggerPicker}
              disabled={compressing}
              className="liquid-glass-btn liquid-glass-rim absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${compressing ? "animate-spin" : ""}`} />
              <span>تغییر عکس</span>
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between px-1 text-xs text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5 text-white font-bold">
              <CheckCircle2 className="h-4 w-4" />
              عکس فیش آماده ارسال است
            </span>
            <span className="tabular-nums">
              {toPersianDigits(value.compressedSizeKB)} کیلوبایت
            </span>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-white/90 font-medium px-1">{error}</p>
      )}
    </div>
  );
}
