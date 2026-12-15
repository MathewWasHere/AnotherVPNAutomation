import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { LiquidGlassFilters } from "@/components/LiquidGlassFilters";

export async function generateMetadata(): Promise<Metadata> {
  let origin = "";
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    const proto = h.get("x-forwarded-proto") || "https";
    if (host) origin = `${proto}://${host}`;
  } catch {
    // static build fallback
  }

  const ogImageUrl = origin ? `${origin}/og-banner.png` : "/og-banner.png";

  return {
    ...(origin ? { metadataBase: new URL(origin) } : {}),
    title: "anotherthing",
    description: "سرعت واقعی، بدون افت و قطعی • تحویل آنی با تست رایگان ۲۴ ساعته",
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
    openGraph: {
      type: "website",
      locale: "fa_IR",
      siteName: "anotherthing",
      title: "anotherthing | اتصال پرسرعت و تحویل آنی ⚡",
      description:
        "با یک کلیک وصل شو! سرعت ثابت، حجم نامحدود و تست رایگان ۲۴ ساعته — همین حالا باز کن",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: "anotherthing",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "anotherthing | اتصال پرسرعت و تحویل آنی ⚡",
      description:
        "با یک کلیک وصل شو! سرعت ثابت، حجم نامحدود و تست رایگان ۲۴ ساعته",
      images: [ogImageUrl],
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
