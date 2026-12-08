import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (!supabaseUrl || !secretKeysRaw) {
      return Response.json({ error: "Shop backend is not configured" }, { status: 503, headers: corsHeaders });
    }
    const secretKey = JSON.parse(secretKeysRaw).default;
    if (!secretKey) {
      return Response.json({ error: "Supabase secret key is missing" }, { status: 503, headers: corsHeaders });
    }

    const endpoint = new URL("/rest/v1/gig_shop_products", supabaseUrl);
    endpoint.searchParams.set("select", [
      "slug", "title", "category", "short_description", "description",
      "whats_inside", "benefits", "price_cents", "currency", "is_free",
      "cover_image_path", "first_page_preview_path", "page_count", "sort_order"
    ].join(","));
    endpoint.searchParams.set("status", "eq.published");
    endpoint.searchParams.set("order", "sort_order.asc");

    const response = await fetch(endpoint, { headers: { apikey: secretKey } });
    if (!response.ok) {
      console.error("Catalog query failed", response.status, await response.text());
      return Response.json({ error: "Catalog temporarily unavailable" }, { status: 502, headers: corsHeaders });
    }

    return Response.json({ products: await response.json() }, {
      headers: { ...corsHeaders, "Cache-Control": "public, max-age=60" },
    });
  } catch (error) {
    console.error("Catalog error", error);
    return Response.json({ error: "Catalog temporarily unavailable" }, { status: 500, headers: corsHeaders });
  }
});
