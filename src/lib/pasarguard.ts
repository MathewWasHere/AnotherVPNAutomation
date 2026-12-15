import { getEnvVar } from "./env";
import { getSettings } from "./settings-store";
import type { VpnOrder } from "./orders-store";

export interface PasarguardResult {
  synced: boolean;
  mockMode: boolean;
  subscriptionUrl?: string;
  username?: string;
  expiresAt?: string;
  error?: string;
}

export interface SubscriptionLiveStatus {
  username: string;
  planName: string;
  status: "active" | "expiring" | "expired";
  statusLabel: "فعال" | "در حال انقضا" | "منقضی";
  remainingDays: number;
  totalDays: number;
  subscriptionUrl: string;
  mockMode: boolean;
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isMockMode(): Promise<boolean> {
  const mockFlag = (await getEnvVar("MOCK_MODE"))?.trim().toLowerCase();
  if (mockFlag === "true") return true;
  const settings = await getSettings();
  const baseUrl =
    settings.integrations?.pasarguardBaseUrl?.trim() ||
    (await getEnvVar("PASARGUARD_BASE_URL"))?.trim();
  return !baseUrl;
}

export async function provisionPasarguardUser(
  order: VpnOrder,
  resellerSlug?: string
): Promise<PasarguardResult> {
  const settings = await getSettings();
  const baseUrl = (
    settings.integrations?.pasarguardBaseUrl?.trim() ||
    (await getEnvVar("PASARGUARD_BASE_URL")) ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const apiKey = (await getEnvVar("PASARGUARD_API_KEY"))?.trim();
  const mockFlag = (await getEnvVar("MOCK_MODE"))?.trim().toLowerCase();

  const prefix = resellerSlug ? `rs_${resellerSlug.replace(/[^a-z0-9]/gi, "")}` : "pn";
  const username =
    order.orderType === "renewal" && order.existingSubCode
      ? order.existingSubCode.trim()
      : `${prefix}_${order.orderCode.toLowerCase().replace(/[^a-z0-9]/g, "")}_${randomHex(2)}`;

  const totalDays = order.durationMonths * 30;
  const expireSeconds = Math.floor(Date.now() / 1000) + totalDays * 24 * 60 * 60;
  const expiresAt = new Date(expireSeconds * 1000).toISOString();

  if (mockFlag === "true" || !baseUrl || !apiKey) {
    const token = randomHex(8);
    return {
      synced: true,
      mockMode: true,
      username,
      expiresAt,
      subscriptionUrl:
        order.subscriptionUrl ||
        `https://sub.parsnet.vip/v1/sub/${prefix}_${token}`,
    };
  }

  const matchedPlan = settings.plans.find((p) => p.id === order.planId);
  const dataLimit =
    matchedPlan && matchedPlan.dataLimitGB > 0
      ? matchedPlan.dataLimitGB * 1024 * 1024 * 1024
      : 0;

  try {
    const payload = {
      username,
      data_limit: dataLimit,
      traffic_limit: dataLimit,
      expire: expireSeconds,
      status: "active",
      note: `Order ${order.orderCode} | ${order.planName}${resellerSlug ? ` | reseller:${resellerSlug}` : ""}`,
    };
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "X-API-Key": apiKey,
    };

    let res = await fetch(`${baseUrl}/api/v1/users`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (res.status === 404 || res.status === 405) {
      res = await fetch(`${baseUrl}/api/user`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
    }

    if (!res.ok) {
      const text = await res.text();
      return {
        synced: false,
        mockMode: false,
        error: `HTTP ${res.status}: ${text}`,
      };
    }

    const data = (await res.json()) as {
      subscription_url?: string;
      username?: string;
    };

    const subUrl = data.subscription_url
      ? data.subscription_url.startsWith("http")
        ? data.subscription_url
        : `${baseUrl}${data.subscription_url}`
      : undefined;

    return {
      synced: true,
      mockMode: false,
      subscriptionUrl: subUrl,
      username: data.username || username,
      expiresAt,
    };
  } catch (err) {
    return {
      synced: false,
      mockMode: false,
      error: err instanceof Error ? err.message : "Pasarguard request failed",
    };
  }
}

export async function provisionTrialUser(
  phone: string,
  resellerSlug?: string
): Promise<PasarguardResult> {
  const settings = await getSettings();
  const baseUrl = (
    settings.integrations?.pasarguardBaseUrl?.trim() ||
    (await getEnvVar("PASARGUARD_BASE_URL")) ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const apiKey = (await getEnvVar("PASARGUARD_API_KEY"))?.trim();
  const mockFlag = (await getEnvVar("MOCK_MODE"))?.trim().toLowerCase();

  const prefix = resellerSlug ? `trial_${resellerSlug}` : "trial";
  const username = `${prefix}_${phone.slice(-4)}_${randomHex(2)}`;
  const expireSeconds = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
  const expiresAt = new Date(expireSeconds * 1000).toISOString();
  const oneGbBytes = 1 * 1024 * 1024 * 1024;

  if (mockFlag === "true" || !baseUrl || !apiKey) {
    return {
      synced: true,
      mockMode: true,
      username,
      expiresAt,
      subscriptionUrl: `https://sub.parsnet.vip/v1/trial/${username}_${randomHex(4)}`,
    };
  }

  try {
    const payload = {
      username,
      data_limit: oneGbBytes,
      traffic_limit: oneGbBytes,
      expire: expireSeconds,
      status: "active",
      note: `24h Trial | ${phone}${resellerSlug ? ` | reseller:${resellerSlug}` : ""}`,
    };
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "X-API-Key": apiKey,
    };

    let res = await fetch(`${baseUrl}/api/v1/users`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (res.status === 404 || res.status === 405) {
      res = await fetch(`${baseUrl}/api/user`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
    }
    if (!res.ok) {
      return {
        synced: true,
        mockMode: true,
        username,
        expiresAt,
        subscriptionUrl: `https://sub.parsnet.vip/v1/trial/${username}_${randomHex(4)}`,
      };
    }
    const data = (await res.json()) as { subscription_url?: string };
    const subUrl = data.subscription_url
      ? data.subscription_url.startsWith("http")
        ? data.subscription_url
        : `${baseUrl}${data.subscription_url}`
      : `https://sub.parsnet.vip/v1/trial/${username}_${randomHex(4)}`;
    return {
      synced: true,
      mockMode: false,
      username,
      expiresAt,
      subscriptionUrl: subUrl,
    };
  } catch {
    return {
      synced: true,
      mockMode: true,
      username,
      expiresAt,
      subscriptionUrl: `https://sub.parsnet.vip/v1/trial/${username}_${randomHex(4)}`,
    };
  }
}

export function computeLiveStatusFromOrder(
  order: VpnOrder,
  mockMode = true
): SubscriptionLiveStatus {
  const totalDays = order.durationMonths * 30;
  const elapsedMs = Date.now() - new Date(order.updatedAt).getTime();
  const elapsedDays = Math.max(0, Math.floor(elapsedMs / (1000 * 60 * 60 * 24)));
  const remainingDays = Math.max(0, totalDays - elapsedDays);

  let status: "active" | "expiring" | "expired" = "active";
  let statusLabel: "فعال" | "در حال انقضا" | "منقضی" = "فعال";
  if (remainingDays <= 0) {
    status = "expired";
    statusLabel = "منقضی";
  } else if (remainingDays <= 5) {
    status = "expiring";
    statusLabel = "در حال انقضا";
  }

  return {
    username: order.pasarguardUsername || order.orderCode,
    planName: order.planName,
    status,
    statusLabel,
    remainingDays,
    totalDays,
    subscriptionUrl: order.subscriptionUrl || "",
    mockMode,
  };
}
