// Welcome Kit: serves one HTML page from KV and keeps it in step with site/index.html on GitHub.
const SRC = "https://raw.githubusercontent.com/ahmedrmuhammed19-lab/eis-transport-c8fc04f8b42e/main/site/index.html";
const KEY = "index.html";

async function sync(env) {
  const { metadata } = await env.SITE.getWithMetadata(KEY, "stream").then((r) => { r.value?.cancel(); return r; });
  const headers = { "Accept-Encoding": "identity" };
  if (metadata?.etag) headers["If-None-Match"] = metadata.etag;
  const res = await fetch(SRC, { headers });
  if (res.status === 304) return "same";
  const type = res.headers.get("content-type") || "";
  if (res.status !== 200 || !type.startsWith("text/")) { res.body?.cancel(); throw new Error("source " + res.status); }
  const etag = res.headers.get("etag") || "";
  if (etag && etag === metadata?.etag) { res.body?.cancel(); return "same"; }
  await env.SITE.put(KEY, res.body, { metadata: { etag, at: new Date().toISOString() } });
  return "updated";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    if (url.pathname !== "/" && url.pathname !== "/index.html") return new Response("Not found", { status: 404 });
    let r = await env.SITE.getWithMetadata(KEY, "stream");
    if (!r.value) { await sync(env); r = await env.SITE.getWithMetadata(KEY, "stream"); }
    if (!r.value) return new Response("Please reload in a minute.", { status: 503, headers: { "Retry-After": "60" } });
    const etag = 'W/"' + (r.metadata?.etag || "").replace(/^W\/|"/g, "") + '"';
    const headers = {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", ETag: etag,
      "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
    };
    if ((request.headers.get("if-none-match") || "") === etag) { r.value.cancel(); return new Response(null, { status: 304, headers }); }
    if (request.method === "HEAD") { r.value.cancel(); return new Response(null, { headers }); }
    return new Response(r.value, { headers });
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(sync(env)); },
};
