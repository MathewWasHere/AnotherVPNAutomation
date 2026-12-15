"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Lock } from "lucide-react";

export default function ResellerLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reseller/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || "خطا در ورود");
        return;
      }
      localStorage.setItem("pn_reseller_token", data.token);
      router.replace("/reseller");
    } catch {
      setError("خطای ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
          <Link
            href="/"
            aria-label="بازگشت به فروشگاه"
            className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>بازگشت</span>
          </Link>
          <span className="text-xs font-extrabold text-[#A1A1AA] px-2">
            پنل نمایندگان
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 pb-16">
        <form
          onSubmit={handleSubmit}
          className="liquid-glass-bar liquid-glass-rim w-full max-w-[360px] p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-white" aria-hidden="true" />
            <h1 className="text-base font-extrabold text-white">
              ورود به پنل نمایندگان
            </h1>
          </div>

          <input
            type="text"
            name="username"
            autoComplete="username"
            spellCheck={false}
            aria-label="نام کاربری نماینده"
            dir="ltr"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="نام کاربری نماینده (مثلاً ali)…"
            className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-sm text-white text-center"
          />

          <input
            type="password"
            name="password"
            autoComplete="current-password"
            spellCheck={false}
            aria-label="رمز عبور"
            dir="ltr"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="رمز عبور…"
            className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-sm text-white text-center"
          />

          <div aria-live="polite">
            {error && (
              <p className="text-xs text-white text-center font-semibold">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              "ورود به پنل"
            )}
          </button>
        </form>
      </main>
    </>
  );
}
