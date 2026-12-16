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
          className="liquid-glass-bar liquid-glass-rim w-full min-h-[84px] border border-dashed border-emerald-500/40 active:scale-[0.97] transition-[transform,border-color] duration-150 flex items-center justify-center gap-3 px-4 py-3 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          {compressing ? (
            <>
              <Loader2 className="h-6 w-6 text-emerald-400 animate-spin shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-white">
                  در حال آماده‌سازی تصویر…
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  چند لحظه صبر کنید
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="liquid-glass-btn liquid-glass-rim flex h-10 w-10 shrink-0 items-center justify-center text-emerald-400">
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-extrabold text-white">
                  مرحله آخر: انتخاب عکس فیش از گالری
                </p>
                <p className="text-[11px] text-emerald-300/85">
                  عکس فیش را انتخاب کنید تا دکمه ارسال فعال شود
                </p>
              </div>
            </>
          )}
        </button>
      ) : (
        <div className="liquid-glass-bar liquid-glass-rim overflow-hidden p-2.5">
          <div className="relative h-28 w-full overflow-hidden rounded-xl bg-black/80">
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
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              عکس فیش آماده ارسال است
            </span>
            <span className="tabular-nums">
              {toPersianDigits(value.compressedSizeKB)} کیلوبایت
            </span>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-400 font-semibold px-1">{error}</p>
      )}
    </div>
  );
}
