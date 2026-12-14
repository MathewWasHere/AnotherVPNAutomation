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
      setError(err instanceof Error ? err.message : "خطا در پردازش تصویر");
    } finally {
      setCompressing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const triggerPicker = () => {
    inputRef.current?.click();
  };

  return (
    <div className="space-y-2">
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
          className="w-full min-h-[164px] rounded-2xl border border-dashed border-white/20 bg-[#12141A]/75 hover:border-[#10B981]/60 hover:bg-[#10B981]/[0.04] active:scale-[0.99] transition-all flex flex-col items-center justify-center gap-3 p-5 text-center"
        >
          {compressing ? (
            <>
              <Loader2 className="h-8 w-8 text-[#10B981] animate-spin" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#F8FAFC]">
                  در حال بهینه‌سازی تصویر...
                </p>
                <p className="text-xs text-[#94A3B8]">
                  فشرده‌سازی هوشمند برای ارسال زیر ۱ ثانیه
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981]">
                <ImagePlus className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#F8FAFC]">
                  آپلود تصویر فیش واریزی
                </p>
                <p className="text-xs text-[#94A3B8]">
                  برای انتخاب از گالری لمس کنید (فشرده‌سازی خودکار)
                </p>
              </div>
            </>
          )}
        </button>
      ) : (
        <div className="relative overflow-hidden rounded-2xl glass-card p-2.5">
          <div className="relative h-48 w-full overflow-hidden rounded-xl bg-black/40">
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
              className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#09090B]/85 border border-white/15 px-3 py-1.5 text-xs font-semibold text-[#F8FAFC] backdrop-blur-md hover:border-[#10B981]/50 active:scale-95 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${compressing ? "animate-spin" : ""}`} />
              <span>تغییر تصویر</span>
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between px-1.5 text-[11px] text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5 text-[#10B981] font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" />
              آماده ارسال آنی
            </span>
            <span className="tabular-nums">
              {toPersianDigits(value.compressedSizeKB)} کیلوبایت
              {value.originalSizeKB > value.compressedSizeKB &&
                ` (از ${toPersianDigits(value.originalSizeKB)} KB)`}
            </span>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-rose-400 font-medium px-1">{error}</p>
      )}
    </div>
  );
}
