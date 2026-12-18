import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sha = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Methode nicht erlaubt" }, 405);
  const { slug, email, consent } = await req.json().catch(() => ({}));
  if (typeof slug !== "string") return json({ error: "Ungültige Anfrage" }, 400);

  const mail = typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null;
  if (mail && (mail.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail))) return json({ error: "Ungültige E-Mail-Adresse" }, 400);
  if (mail && consent !== true) return json({ error: "Die Einwilligung fehlt." }, 400);

  const { data: p } = await sb.from("gs_products").select("id,price_cents").eq("slug", slug).eq("is_active", true).maybeSingle();
  if (!p) return json({ error: "Workbook nicht gefunden" }, 404);
  if (p.price_cents > 0) return json({ error: "Dieses Workbook ist noch nicht verfügbar." }, 402);

  // Einfaches Rate-Limit: max. 10 Links pro 10 Minuten je (gehashter) IP.
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const ip_hash = await sha(ip + (Deno.env.get("IP_SALT") ?? ""));
  const since = new Date(Date.now() - 10 * 60e3).toISOString();
  const { count } = await sb.from("gs_download_tokens").select("id", { count: "exact", head: true }).eq("ip_hash", ip_hash).gte("created_at", since);
  if ((count ?? 0) >= 10) return json({ error: "Zu viele Anfragen. Bitte warte ein paar Minuten." }, 429);

  const token = b64(crypto.getRandomValues(new Uint8Array(32)));
  const expires_at = new Date(Date.now() + 30 * 60e3).toISOString();
  const { error } = await sb.from("gs_download_tokens").insert({ token_hash: await sha(token), product_id: p.id, expires_at, ip_hash });
  if (error) return json({ error: "Serverfehler. Bitte später erneut versuchen." }, 500);

  let code: string | undefined;
  if (mail) {
    const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    code = [...crypto.getRandomValues(new Uint8Array(10))].map((x) => A[x % A.length]).join("");
    await sb.from("gs_email_requests").insert({ request_code: code, email: mail, product_id: p.id, consent_at: new Date().toISOString() });
  }
  return json({ url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/shop-download?t=${token}`, code, expires_at });
});
