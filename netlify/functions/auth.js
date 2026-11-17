// Thin proxy to Swiggy OAuth (browser CORS on these endpoints is undocumented).
const BASE = "https://mcp.swiggy.com/auth";
const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const { op, redirect_uri, body } = await req.json();
  let url, payload;
  if (op === "register") {
    if (!/^https:\/\/|^http:\/\/localhost/.test(redirect_uri || "")) return json({ error: "bad redirect_uri" }, 400);
    url = `${BASE}/register`;
    payload = {
      client_name: "Bhookh",
      redirect_uris: [redirect_uri],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "mcp:tools",
    };
  } else if (op === "token") {
    url = `${BASE}/token`;
    payload = body; // authorization_code or refresh_token grant, built by the client
  } else return json({ error: "bad op" }, 400);
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
  return new Response(await r.text(), { status: r.status, headers: { "content-type": "application/json" } });
};
