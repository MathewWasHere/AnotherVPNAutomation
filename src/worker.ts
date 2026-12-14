import handler from "vinext/server/fetch-handler";

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      return await (handler as { fetch: (r: Request, e: unknown, c: unknown) => Promise<Response> }).fetch(
        request,
        env,
        ctx
      );
    } catch (err) {
      const msg = err instanceof Error ? `${err.message}\n${err.stack}` : String(err);
      return new Response(`Worker Runtime Error:\n${msg}`, {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
  },
};
