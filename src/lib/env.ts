export async function getEnvVar(key: string): Promise<string | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx.env as unknown as Record<string, unknown> | undefined;
    const val = env?.[key];
    if (typeof val === "string" && val.length > 0) return val;
  } catch {
    // Not running inside Cloudflare Workers runtime
  }
  return process.env[key];
}
