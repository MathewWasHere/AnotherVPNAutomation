# anotherthing — Liquid Glass Subscription Portal & Reseller Platform

A mobile-first, RTL (`dir="rtl"`, `lang="fa"`) Next.js App Router application for instant card-to-card VPN subscription checkout and 2-second mobile admin approval, integrated with **Telegram Bot notifications** and **Pasarguard Panel** provisioning.

---

## Key Features

### 1. Customer 2-Tap Checkout (`/`)
- **Obsidian & Emerald Design System:** `#09090B` background, `#111216` elevated surfaces, `#10B981` Trust Emerald CTAs, `#F59E0B` Amber popular pills, `Vazirmatn` font with `ss01` & `tabular-nums` for jitter-free Persian numerals.
- **2-Tap Flow:** Select New/Renewal (`سرویس جدید` / `تمدید اشتراک`), duration (`۱ ماهه` / `۲ ماهه` / `۳ ماهه` with animated sliding pill & savings calculation), and plan card (`پلاس` / `پرو` / `نامحدود VIP`). Sticky bottom thumb-zone CTA bar updates live.
- **Interactive Bank Card:** Brushed dark titanium 16:10 BluBank card (`۶۲۱۹  ۸۶۱۹  ۱۳۵۴  ۷۲۱۱` — `قاسم‌پور`). Tapping anywhere copies the raw 16-digit number and shows a non-overlapping bottom toast.
- **Fast Client-Side Receipt Compression:** Compresses mobile gallery photos on-device via HTML5 Canvas to JPEG (`<= 1000px`, `< 400KB`) before upload.
- **Zero-Anxiety Live Delivery & Referral:** 3-step live progress bar polling `/api/orders/[id]`. On admin approval, triggers `canvas-confetti`, reveals the subscription URL, QR code, `/sub/[id]` 1-tap app import page (`v2rayNG`, `Streisand`, `Hiddify`), and shareable referral card.

### 2. Mobile-First Admin Panel (`/admin/orders`)
- **2-Second Approval Layout:** Full uncropped receipt preview (`object-contain`) with pinch/double-tap fullscreen lightbox, bold price, plan, `جدید` / `تمدید` badge, and full-width thumb-zone **«تایید و ساخت آنی اشتراک»** + **«رد سفارش»** buttons.
- **Skeleton Loaders & Optimistic Feedback:** Instant loading spinner → green checkmark animation.

### 3. Backend Integrations
- **Telegram Bot (`src/lib/telegram.ts`):** Sends the uploaded receipt photo + order details to `TELEGRAM_ADMIN_CHAT_ID` on `POST /api/orders`, and sends an approval confirmation on `PATCH /api/orders/[id]`.
- **Pasarguard Panel (`src/lib/pasarguard.ts`):** Provisions users on your Pasarguard panel (`POST ${PASARGUARD_BASE_URL}/api/user`) using `PASARGUARD_API_KEY` when an order is approved. Falls back cleanly to a local subscription URL if `PASARGUARD_BASE_URL` is not yet configured.

---

## Project Structure

```text
src/
├── app/
│   ├── page.tsx                  # Customer checkout entry (/)
│   ├── admin/orders/page.tsx     # Mobile-first admin approval panel (/admin/orders)
│   ├── sub/[id]/page.tsx         # Dedicated subscription & 1-tap app import (/sub/[id])
│   └── api/orders/
│       ├── route.ts              # GET list, POST create order + Telegram notify
│       └── [id]/route.ts         # GET order status, PATCH approve/reject + Pasarguard
├── components/
│   ├── CheckoutFlow.tsx          # 3-step checkout orchestrator
│   ├── BankCard.tsx              # Interactive copy-on-tap BluBank card
│   ├── ReceiptUploader.tsx       # Gallery picker + Canvas compression
│   ├── LiveDeliveryScreen.tsx    # Live polling, confetti, QR & referral card
│   ├── AdminOrdersClient.tsx     # Thumb-zone admin triage UI
│   ├── ReceiptLightbox.tsx       # Fullscreen pinch/double-tap zoom modal
│   ├── SubscriptionView.tsx      # QR + deep links for v2rayNG/Streisand/Hiddify
│   └── Toast.tsx                 # Floating confirmation toast
└── lib/
    ├── plans.ts                  # Plans, pricing, duration discounts, bank card config
    ├── format.ts                 # Persian digits, Toman formatting, card grouping
    ├── image-compress.ts         # Client-side Canvas JPEG compressor (<400KB)
    ├── orders-store.ts           # JSON/in-memory order store (.data/orders.json)
    ├── telegram.ts               # Telegram Bot API client
    └── pasarguard.ts             # Pasarguard REST API client
```

---

## Setup & Environment Variables

1. Copy `.env.example` to `.env.local` and fill in your values (never commit `.env.local`):

```env
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_ADMIN_CHAT_ID=your_numeric_telegram_id
PASARGUARD_API_KEY=your_pasarguard_api_key
PASARGUARD_BASE_URL=https://your-pasarguard-panel-domain.com
```

2. Install & run locally:

```bash
npm install
npm run dev
```

3. Production build:

```bash
npm run build
npm run start
```

---

## Deployment on Cloudflare Workers

This project is pre-configured with **vinext** (`cloudflare.config.ts` + `vite.config.ts`) and **Cloudflare KV** (`ORDERS_KV` binding) so it runs natively on Cloudflare Workers:

1. Connect `MathewWasHere/AnotherVPNAutomation` (`main`) in **Cloudflare Dashboard → Workers & Pages → Create → Import a repository**.
2. Build & Deploy commands:
   - **Build command:** `npm run build:vinext`
   - **Deploy command:** `npm run deploy:vinext`
3. Bind a **KV Namespace** named `ORDERS_KV` (or let `cf` / `vinext-cloudflare deploy` provision `pars-vpn-orders` automatically).
4. Add your environment secrets in **Settings → Variables and Secrets**:
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_ADMIN_CHAT_ID`
   - `PASARGUARD_API_KEY`
   - `PASARGUARD_BASE_URL`
