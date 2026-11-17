// Calls ONE read-only Swiggy Food tool. Cart/order tools are blocked on purpose.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const ALLOWED = new Set(["get_addresses", "search_restaurants", "search_menu", "get_restaurant_menu"]);
const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const { token, tool, args } = await req.json();
  if (!token) return json({ error: "no token" }, 401);
  if (!ALLOWED.has(tool)) return json({ error: "tool not allowed" }, 403);
  const client = new Client({ name: "bhookh", version: "0.1.0" });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL("https://mcp.swiggy.com/food"), {
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
      })
    );
    const res = await client.callTool({ name: tool, arguments: args || {} });
    if (res.isError) return json({ error: res.content?.[0]?.text || "tool error" }, 502);
    const sc = res.structuredContent ?? JSON.parse(res.content?.[0]?.text || "{}");
    return json(sc);
  } catch (e) {
    const msg = String(e?.message || e);
    return json({ error: msg }, /401|-32001|unauthor|invalid_token/i.test(msg) ? 401 : 502);
  } finally {
    client.close().catch(() => {});
  }
};
