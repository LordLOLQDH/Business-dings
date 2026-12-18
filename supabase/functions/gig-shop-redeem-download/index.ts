import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store" } });

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const body = await req.json();
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "Dieser Download-Link ist ungültig." }, 400);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const keysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (!supabaseUrl || !keysRaw) return json({ error: "Backend nicht konfiguriert." }, 503);
    const key = JSON.parse(keysRaw).default;
    if (!key) return json({ error: "Backend-Schlüssel fehlt." }, 503);
    const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

    const tokenHash = await sha256(token);
    const lookup = new URL("/rest/v1/gig_shop_download_requests", supabaseUrl);
    lookup.searchParams.set("select", "id,product_id,expires_at,used_at");
    lookup.searchParams.set("token_hash", `eq.${tokenHash}`);
    lookup.searchParams.set("limit", "1");
    const lookupResponse = await fetch(lookup, { headers });
    if (!lookupResponse.ok) return json({ error: "Download-Link konnte nicht geprüft werden." }, 502);
    const rows = await lookupResponse.json();
    const requestRow = rows[0];
    if (!requestRow || requestRow.used_at || new Date(requestRow.expires_at).getTime() <= Date.now()) {
      return json({ error: "Dieser Link wurde bereits verwendet oder ist abgelaufen." }, 410);
    }

    const productUrl = new URL("/rest/v1/gig_shop_products", supabaseUrl);
    productUrl.searchParams.set("select", "title,full_file_path");
    productUrl.searchParams.set("id", `eq.${requestRow.product_id}`);
    productUrl.searchParams.set("limit", "1");
    const productResponse = await fetch(productUrl, { headers });
    if (!productResponse.ok) return json({ error: "Produkt konnte nicht geladen werden." }, 502);
    const product = (await productResponse.json())[0];
    if (!product?.full_file_path) return json({ error: "Die geschützte Datei ist noch nicht bereit." }, 503);

    // Conditional PATCH is atomic: simultaneous requests cannot both redeem the same token.
    const consumeUrl = new URL("/rest/v1/gig_shop_download_requests", supabaseUrl);
    consumeUrl.searchParams.set("id", `eq.${requestRow.id}`);
    consumeUrl.searchParams.set("used_at", "is.null");
    consumeUrl.searchParams.set("expires_at", `gt.${new Date().toISOString()}`);
    const consumeResponse = await fetch(consumeUrl, {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify({ used_at: new Date().toISOString() }),
    });
    if (!consumeResponse.ok) return json({ error: "Download konnte nicht freigegeben werden." }, 502);
    const consumed = await consumeResponse.json();
    if (!Array.isArray(consumed) || consumed.length !== 1) {
      return json({ error: "Dieser Link wurde bereits verwendet oder ist abgelaufen." }, 410);
    }

    const objectPath = product.full_file_path.split("/").map(encodeURIComponent).join("/");
    const fileUrl = new URL(`/storage/v1/object/gig-shop-files/${objectPath}`, supabaseUrl);
    const fileResponse = await fetch(fileUrl, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!fileResponse.ok || !fileResponse.body) {
      console.error("Private file fetch failed", fileResponse.status);
      return json({ error: "Datei konnte nicht geladen werden." }, 502);
    }

    const filename = (product.title || "Workbook").replace(/[^a-z0-9äöüß _-]/gi, "").trim() + ".pdf";
    return new Response(fileResponse.body, {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Workbook.pdf"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("One-time download failed", error);
    return json({ error: "Download momentan nicht verfügbar." }, 500);
  }
});