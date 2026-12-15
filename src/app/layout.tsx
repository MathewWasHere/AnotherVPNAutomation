import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LiquidGlassFilters } from "@/components/LiquidGlassFilters";

export const metadata: Metadata = {
  title: "پورتال اشتراک",
  description: "مدیریت و تمدید سریع اشتراک",
  robots: {
    index: false,
    follow: false,
  },
  icons: {
    apple: "/logo-white.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        <meta name="robots" content="noindex, nofollow" />
        <link rel="apple-touch-icon" href="/logo-white.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-dvh bw-canvas text-white antialiased selection:bg-white/25 selection:text-white">
        <LiquidGlassFilters />
        <div className="mx-auto min-h-dvh w-full max-w-[460px] relative flex flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
