import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store" } });

async function sha256(value: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return Array.from(digest).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function allowRequest(url: string, key: string, scope: string, ip: string, ipLimit: number, windowSeconds: number, globalLimit = 100, globalWindow = 60) {
  const endpoint = url + "/rest/v1/rpc/adpixel_consume_auth_attempt";
  const headers = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
  const [g, i] = await Promise.all([
    fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ p_attempt_key: await sha256(scope + ":global"), p_limit: globalLimit, p_window_seconds: globalWindow }) }),
    fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ p_attempt_key: await sha256(scope + ":ip:" + ip), p_limit: ipLimit, p_window_seconds: windowSeconds }) }),
  ]);
  if (!g.ok || !i.ok) throw new Error("rate_limit_unavailable");
  const [globalOk, ipOk] = await Promise.all([g.json(), i.json()]);
  return globalOk === true && ipOk === true;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const body = await req.json();
    const slug = typeof body.slug === "string" ? body.slug.trim() : "";
    const emailRaw = typeof body.email === "string" ? body.email.trim() : "";
    const email = emailRaw || null;
    const emailConsent = body.email_consent === true;
    if (!/^[a-z0-9-]{2,80}$/.test(slug)) return json({ error: "Ungültiges Produkt." }, 400);
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return json({ error: "Bitte prüfe die E-Mail-Adresse." }, 400);
    }
    if (email && !emailConsent) {
      return json({ error: "Bitte bestätige die Speicherung der E-Mail-Adresse oder lasse das Feld leer." }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const keysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (!supabaseUrl || !keysRaw) return json({ error: "Backend nicht konfiguriert." }, 503);
    const key = JSON.parse(keysRaw).default;
    if (!key) return json({ error: "Backend-Schlüssel fehlt." }, 503);
    const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    // A higher per-IP allowance accommodates legitimate repeated tests while retaining an hourly abuse limit.
    if (!(await allowRequest(supabaseUrl, key, "gig-shop-request-download", ip, 30, 3600, 100, 86400))) {
      return json({ error: "Zu viele Download-Anfragen. Bitte später erneut versuchen." }, 429);
    }
    const productUrl = new URL("/rest/v1/gig_shop_products", supabaseUrl);
    productUrl.searchParams.set("select", "id,slug,title,full_file_path");
    productUrl.searchParams.set("slug", `eq.${slug}`);
    productUrl.searchParams.set("status", "eq.published");
    productUrl.searchParams.set("is_free", "eq.true");
    productUrl.searchParams.set("limit", "1");
    const productResponse = await fetch(productUrl, { headers });
    if (!productResponse.ok) return json({ error: "Produkt momentan nicht verfügbar." }, 502);
    const product = (await productResponse.json())[0];
    if (!product) return json({ error: "Produkt nicht gefunden." }, 404);
    if (!product.full_file_path) {
      return json({ error: "Der geschützte Download wird gerade eingerichtet. Bitte versuche es später erneut." }, 503);
    }

    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    const tokenHash = await sha256(token);
    const insertUrl = new URL("/rest/v1/gig_shop_download_requests", supabaseUrl);
    const insertResponse = await fetch(insertUrl, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        product_id: product.id,
        email,
        email_consent_at: email ? new Date().toISOString() : null,
        token_hash: tokenHash,
        expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      }),
    });
    if (!insertResponse.ok) {
      console.error("Could not create download request", insertResponse.status, await insertResponse.text());
      return json({ error: "Einmal-Link konnte nicht erstellt werden." }, 502);
    }
    return json({
      url: `https://lordlolqdh.github.io/Business-dings/download.html?token=${token}`,
      expires_in: 1800,
      product: product.title,
    });
  } catch (error) {
    console.error("Download request failed", error);
    return json({ error: "Anfrage konnte nicht verarbeitet werden." }, 500);
  }
});