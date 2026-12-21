// Cloudflare Worker: يخفي رابط الويب هوك + يتأكد من Turnstile قبل ما يمرّر التهنئة
// Variables المطلوبة:
//   DISCORD_WEBHOOK  (Secret)  رابط الويب هوك
//   TURNSTILE_SECRET (Secret)  Secret key من Turnstile
//   ALLOWED_ORIGIN   (Text)    https://aboqht5alfihri.github.io
export default {
  async fetch(req, env) {
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST" || req.headers.get("Origin") !== env.ALLOWED_ORIGIN)
      return new Response("forbidden", { status: 403, headers: cors });
    try {
      const inc = await req.formData();

      // التحقق من الكابتشا
      const token = inc.get("cf-turnstile-response");
      if (!token) return new Response("captcha", { status: 403, headers: cors });
      const v = new FormData();
      v.append("secret", env.TURNSTILE_SECRET);
      v.append("response", token);
      v.append("remoteip", req.headers.get("CF-Connecting-IP") || "");
      const vr = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: v });
      const vj = await vr.json();
      if (!vj.success || vj.hostname !== new URL(env.ALLOWED_ORIGIN).hostname)
        return new Response("captcha", { status: 403, headers: cors });

      // حد الإرسال: تهنئة وحدة كل دقيقة لكل شخص (يحتاج KV باسم RL، اختياري)
      if (env.RL) {
        const k = "rl:" + (req.headers.get("CF-Connecting-IP") || "x");
        if (await env.RL.get(k)) return new Response("slow down", { status: 429, headers: cors });
        await env.RL.put(k, "1", { expirationTtl: 60 });
      }

      const p = JSON.parse(inc.get("payload_json"));
      const e = (p.embeds && p.embeds[0]) || {};
      const out = new FormData();
      out.append("payload_json", JSON.stringify({
        embeds: [{
          title: String(e.title || "").slice(0, 100),
          description: String(e.description || "").slice(0, 1000),
          color: e.color,
          author: { name: String((e.author && e.author.name) || "").slice(0, 40) },
          timestamp: e.timestamp,
          image: e.image,
        }],
        allowed_mentions: { parse: [] },
      }));
      const f = inc.get("files[0]");
      if (f && f.size <= 8 * 1024 * 1024) out.append("files[0]", f, "photo.jpg");
      const r = await fetch(env.DISCORD_WEBHOOK, { method: "POST", body: out });
      return new Response(null, { status: r.ok ? 204 : 502, headers: cors });
    } catch (_) {
      return new Response("bad request", { status: 400, headers: cors });
    }
  },
};
