const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};
const projectUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

const routes = {
  stores: ["GET", "/rest/v1/lowprice_stores?select=store_id,store_name,area&order=area,store_name"],
  areas: ["GET", "/rest/v1/rpc/lowprice_areas"],
  "store-search": ["POST", "/rest/v1/rpc/lowprice_find_stores"],
  search: ["POST", "/rest/v1/rpc/lowprice_search"],
  quotes: ["POST", "/rest/v1/rpc/lowprice_quotes"],
  "sign-in": ["POST", "/auth/v1/token?grant_type=password"],
  record: ["POST", "/rest/v1/rpc/lowprice_record"],
} as const;

function reply(status: number, data: unknown) {
  return Response.json(data, { status, headers: { ...cors, "Cache-Control": "no-store" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const action = new URL(req.url).pathname.split("/").pop() ?? "";
  if (!Object.hasOwn(routes, action)) return reply(404, { error: "Unknown action" });
  const [method, path] = routes[action as keyof typeof routes];
  if (req.method !== method) return reply(405, { error: "Method not allowed" });

  const token = action === "record" ? req.headers.get("Authorization") : "Bearer " + anonKey;
  if (!token || !/^Bearer [\w.-]+$/.test(token)) return reply(401, { error: "Authentication required" });
  try {
    const body = method === "POST" ? await req.text() : undefined;
    if (body && body.length > 4096) return reply(413, { error: "Request too large" });
    const response = await fetch(projectUrl + path, {
      method,
      headers: { apikey: anonKey, Authorization: token, "Content-Type": "application/json" },
      body,
    });
    if (!response.ok) {
      const status = action === "sign-in" && response.status === 400 ? 401 : response.status;
      return reply(status, { error: "Request failed" });
    }
    const data = await response.json();
    if (action === "sign-in") {
      if (data.user?.app_metadata?.lowprice_admin !== true) return reply(403, { error: "Administrator required" });
      return reply(200, { access_token: data.access_token, expires_in: data.expires_in });
    }
    return reply(200, data);
  } catch {
    return reply(502, { error: "Supabase unavailable" });
  }
});
