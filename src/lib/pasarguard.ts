import type { VpnOrder } from "./orders-store";
import { getEnvVar } from "./env";
import { getSettings } from "./settings-store";

export interface PasarguardResult {
  synced: boolean;
  subscriptionUrl?: string;
  username?: string;
  error?: string;
}

const PLAN_DATA_LIMIT_BYTES: Record<string, number> = {
  "plus-50": 50 * 1024 * 1024 * 1024,
  "pro-100": 100 * 1024 * 1024 * 1024,
  "vip-unlimited": 0, // 0 = unlimited
};

export async function provisionPasarguardUser(
  order: VpnOrder
): Promise<PasarguardResult> {
  const settings = await getSettings();
  const baseUrlFromSettings = settings.integrations?.pasarguardBaseUrl?.trim();
  const baseUrl = (baseUrlFromSettings || (await getEnvVar("PASARGUARD_BASE_URL")) || "")
    .trim()
    .replace(/\/+$/, "");
  const apiKey = (await getEnvVar("PASARGUARD_API_KEY"))?.trim();

  if (!baseUrl || !apiKey) {
    return {
      synced: false,
      error: "PASARGUARD_BASE_URL_NOT_CONFIGURED",
    };
  }

  const username = `pn_${order.orderCode.toLowerCase().replace(/[^a-z0-9]/g, "")}_${Date.now()
    .toString(36)
    .slice(-4)}`;
  const expireSeconds =
    Math.floor(Date.now() / 1000) + order.durationMonths * 30 * 24 * 60 * 60;
  const matchedPlan = settings.plans.find((p) => p.id === order.planId);
  const dataLimit = matchedPlan
    ? matchedPlan.dataLimitGB > 0
      ? matchedPlan.dataLimitGB * 1024 * 1024 * 1024
      : 0
    : PLAN_DATA_LIMIT_BYTES[order.planId] ?? 100 * 1024 * 1024 * 1024;

  try {
    const res = await fetch(`${baseUrl}/api/user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-API-Key": apiKey,
      },
      body: JSON.stringify({
        username,
        data_limit: dataLimit,
        expire: expireSeconds,
        status: "active",
        note: `Order ${order.orderCode} (${order.planName})`,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return { synced: false, error: `HTTP ${res.status}: ${text}` };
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
      subscriptionUrl: subUrl,
      username: data.username || username,
    };
  } catch (err) {
    return {
      synced: false,
      error: err instanceof Error ? err.message : "Pasarguard request failed",
    };
  }
}
