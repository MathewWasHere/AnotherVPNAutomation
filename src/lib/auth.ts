import { getEnvVar } from "./env";

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashSecret(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return toHex(digest);
}

async function getSigningSecret(): Promise<string> {
  return (
    (await getEnvVar("SESSION_SECRET")) ||
    (await getEnvVar("PASARGUARD_API_KEY")) ||
    "anotherthing_default_signing_secret_2026"
  );
}

async function hmacSign(payloadB64: string): Promise<string> {
  const secret = await getSigningSecret();
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadB64)
  );
  return toHex(sig);
}

export interface CustomerTokenPayload {
  role: "customer";
  customerId: string;
  phone: string;
  resellerId: string | null;
  exp: number;
}

export interface ResellerTokenPayload {
  role: "reseller";
  resellerId: string;
  slug: string;
  exp: number;
}

type TokenPayload = CustomerTokenPayload | ResellerTokenPayload;

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(b64: string): string {
  const norm = b64.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(norm);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export async function signToken(payload: TokenPayload): Promise<string> {
  const body = encodeBase64Url(JSON.stringify(payload));
  const sig = await hmacSign(body);
  return `${body}.${sig}`;
}

export async function verifyToken<T extends TokenPayload>(
  token: string | null | undefined,
  expectedRole: T["role"]
): Promise<T | null> {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".", 2);
  if (!body || !sig) return null;
  const expectedSig = await hmacSign(body);
  if (sig !== expectedSig) return null;
  try {
    const parsed = JSON.parse(decodeBase64Url(body)) as T;
    if (parsed.role !== expectedRole) return null;
    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function normalizeIranPhone(raw: string): string {
  const persian = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  const arabic = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  let s = raw.trim();
  persian.forEach((p, idx) => {
    s = s.replaceAll(p, String(idx));
  });
  arabic.forEach((a, idx) => {
    s = s.replaceAll(a, String(idx));
  });
  s = s.replace(/\D/g, "");
  if (s.startsWith("98") && s.length === 12) s = "0" + s.slice(2);
  if (s.startsWith("9") && s.length === 10) s = "0" + s;
  return s;
}

export function isValidIranPhone(phone: string): boolean {
  return /^09\d{9}$/.test(phone);
}
