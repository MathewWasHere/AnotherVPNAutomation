export async function getEnvVar(key: string): Promise<string | undefined> {
  try {
    const cf = (await import("cloudflare:workers")) as {
      env?: Record<string, unknown>;
    };
    const val = cf.env?.[key];
    if (typeof val === "string" && val.length > 0) return val;
  } catch {
    // Not running inside Cloudflare Workers runtime
  }
  return process.env[key];
}
