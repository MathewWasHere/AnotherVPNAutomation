"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";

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
    <main className="flex-1 flex items-center justify-center px-5">
      <form
        onSubmit={handleSubmit}
        className="liquid-glass-bar liquid-glass-rim w-full max-w-[360px] p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-white" />
          <h1 className="text-base font-extrabold text-white">
            ورود به پنل نمایندگان
          </h1>
        </div>
        <input
          type="text"
          dir="ltr"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="نام کاربری نماینده (مثلاً ali)"
          className="w-full rounded-2xl bg-black/70 border border-white/20 px-4 py-3 text-sm text-white text-center"
        />
        <input
          type="password"
          dir="ltr"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="رمز عبور"
          className="w-full rounded-2xl bg-black/70 border border-white/20 px-4 py-3 text-sm text-white text-center"
        />
        {error && (
          <p className="text-xs text-white text-center font-semibold">{error}</p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "ورود به پنل"}
        </button>
      </form>
    </main>
  );
}
