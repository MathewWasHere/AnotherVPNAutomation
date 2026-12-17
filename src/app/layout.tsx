import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LiquidGlassFilters } from "@/components/LiquidGlassFilters";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "anotherthing",
    robots: {
      index: false,
      follow: false,
    },
    icons: {
      icon: [
        { url: "/favicon.png", type: "image/png", sizes: "192x192" },
        { url: "/logo-white.png", type: "image/png" },
      ],
      shortcut: "/favicon.png",
      apple: "/apple-icon.png",
    },
  };
}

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
    <html lang="fa" dir="rtl" className="dark">
      <head>
        <meta name="robots" content="noindex, nofollow" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <link
          rel="preload"
          href="/fonts/vazirmatn-arabic-wght-normal.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/vazirmatn-latin-wght-normal.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <style
          dangerouslySetInnerHTML={{
            __html:
              "html,body{background-color:#000;color:#fff;margin:0}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}",
          }}
        />
      </head>
      <body className="min-h-dvh bw-canvas text-white antialiased selection:bg-white/25 selection:text-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-[100] rounded-full bg-white px-4 py-2 text-xs font-extrabold text-black shadow-lg"
        >
          پرش به محتوای اصلی
        </a>
        <LiquidGlassFilters />
        <div
          id="main-content"
          className="mx-auto min-h-dvh w-full max-w-[460px] relative flex flex-col"
        >
          {children}
        </div>
      </body>
    </html>
  );
}
