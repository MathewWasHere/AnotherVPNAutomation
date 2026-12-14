import type { Metadata, Viewport } from "next";
import { Vazirmatn } from "next/font/google";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-vazirmatn",
});

export const metadata: Metadata = {
  title: "پارس‌نت | خرید آنی اشتراک پرسرعت",
  description: "سرویس اختصاصی بدون قطعی با تحویل آنی، پشتیبانی ۲۴ ساعته و پرداخت امن کارت‌به‌کارت",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#09090B",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body className="min-h-dvh ambient-bg text-[#F8FAFC] antialiased selection:bg-[#10B981]/30 selection:text-[#F8FAFC]">
        <div className="mx-auto min-h-dvh w-full max-w-[460px] relative flex flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
