-- Cloudflare D1 Schema for Multi-Tenant White-Label Subscription Portal

CREATE TABLE IF NOT EXISTS resellers (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  accent_theme TEXT NOT NULL DEFAULT 'mono', -- 'mono' | 'emerald' | 'ocean' | 'violet'
  card_number TEXT NOT NULL,
  card_holder TEXT NOT NULL,
  whatsapp_url TEXT DEFAULT '',
  wallet_balance INTEGER NOT NULL DEFAULT 0,
  wholesale_prices_json TEXT NOT NULL,
  retail_plans_json TEXT NOT NULL,
  trial_enabled INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  reseller_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'topup' | 'order_deduction' | 'refund'
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  order_id TEXT,
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (reseller_id) REFERENCES resellers(id)
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  reseller_id TEXT, -- NULL means Super Admin main storefront
  phone TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  referral_code TEXT UNIQUE NOT NULL,
  referred_by_code TEXT,
  bonus_days_earned INTEGER NOT NULL DEFAULT 0,
  invited_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_reseller_phone
  ON customers (COALESCE(reseller_id, ''), phone);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT UNIQUE NOT NULL,
  reseller_id TEXT, -- NULL means Super Admin main storefront
  customer_id TEXT,
  customer_phone TEXT,
  plan_id TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  traffic_label TEXT NOT NULL,
  duration_months INTEGER NOT NULL,
  amount_toman INTEGER NOT NULL,
  discount_toman INTEGER NOT NULL DEFAULT 0,
  wholesale_toman INTEGER NOT NULL DEFAULT 0,
  order_type TEXT NOT NULL DEFAULT 'new', -- 'new' | 'renewal'
  is_gift INTEGER NOT NULL DEFAULT 0,
  gift_code TEXT,
  referral_code_used TEXT,
  existing_sub_code TEXT,
  customer_contact TEXT,
  receipt_data_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'approved' | 'rejected'
  subscription_url TEXT,
  pasarguard_username TEXT,
  referral_code TEXT,
  rejection_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trials (
  id TEXT PRIMARY KEY,
  reseller_id TEXT,
  phone TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  subscription_url TEXT NOT NULL,
  pasarguard_username TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
