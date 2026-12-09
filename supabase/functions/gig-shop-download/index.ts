import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  try {
    const slug = new URL(req.url).searchParams.get("slug")?.trim();
    if (!slug || !/^[a-z0-9-]{2,80}$/.test(slug)) {
      return Response.json({ error: "Ungültiges Produkt." }, { status: 400, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (!supabaseUrl || !secretKeysRaw) {
      return Response.json({ error: "Shop-Backend ist nicht konfiguriert." }, { status: 503, headers: corsHeaders });
    }
    const secretKey = JSON.parse(secretKeysRaw).default;
    if (!secretKey) return Response.json({ error: "Supabase-Schlüssel fehlt." }, { status: 503, headers: corsHeaders });

    const productUrl = new URL("/rest/v1/gig_shop_products", supabaseUrl);
    productUrl.searchParams.set("select", "slug,status,is_free,full_file_path");
    productUrl.searchParams.set("slug", `eq.${slug}`);
    productUrl.searchParams.set("status", "eq.published");
    productUrl.searchParams.set("limit", "1");

    const productResponse = await fetch(productUrl, { headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` } });
    if (!productResponse.ok) {
      console.error("Product lookup failed", productResponse.status, await productResponse.text());
      return Response.json({ error: "Produkt konnte nicht geladen werden." }, { status: 502, headers: corsHeaders });
    }
    const products = await productResponse.json();
    const product = products[0];
    if (!product || !product.is_free) return Response.json({ error: "Produkt nicht gefunden." }, { status: 404, headers: corsHeaders });
    if (!product.full_file_path) {
      return Response.json({ error: "Die sichere Datei ist noch nicht hochgeladen. Der bisherige Download bleibt verfügbar." }, { status: 409, headers: corsHeaders });
    }

    const signUrl = new URL(`/storage/v1/object/sign/gig-shop-files/${product.full_file_path.split("/").map(encodeURIComponent).join("/")}`, supabaseUrl);
    const signedResponse = await fetch(signUrl, {
      method: "POST",
      headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: 300, download: true }),
    });
    const signed = await signedResponse.json();
    if (!signedResponse.ok || !signed.signedURL) {
      console.error("Signed URL creation failed", signedResponse.status, signed);
      return Response.json({ error: "Download-Link konnte nicht erstellt werden." }, { status: 502, headers: corsHeaders });
    }
    const downloadUrl = new URL(signed.signedURL, supabaseUrl).toString();
    return Response.json({ url: downloadUrl, expires_in: 300 }, {
      headers: { ...corsHeaders, "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Secure download error", error);
    return Response.json({ error: "Download vorübergehend nicht verfügbar." }, { status: 500, headers: corsHeaders });
  }
});
