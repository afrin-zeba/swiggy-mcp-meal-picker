// Calls ONE read-only Swiggy Food tool. Cart/order tools are blocked on purpose.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const ALLOWED = new Set(["get_addresses", "search_restaurants", "search_menu", "get_restaurant_menu"]);
const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

async function callSwiggy(token, tool, args) {
  const client = new Client({ name: "bhookh", version: "0.1.0" });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL("https://mcp.swiggy.com/food"), {
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
      })
    );
    return await client.callTool({ name: tool, arguments: args || {} });
  } finally {
    client.close().catch(() => {});
  }
}

// Swiggy sometimes refuses a call with an empty reply. Every allowed tool only reads, so repeating is safe.
const worthRetrying = (e) => e instanceof TypeError || (e?.code >= 400 && e.code !== 401 && e.code !== 403);

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const { token, tool, args } = await req.json();
  if (!token) return json({ error: "no token" }, 401);
  if (!ALLOWED.has(tool)) return json({ error: "tool not allowed" }, 403);
  try {
    let res;
    for (let wait = 400; !res; wait *= 3) {
      try {
        res = await callSwiggy(token, tool, args);
      } catch (e) {
        console.error(`Swiggy ${tool} failed:`, e?.code ?? "", e?.message);
        if (wait > 1200 || !worthRetrying(e)) throw e;
        await new Promise((r) => setTimeout(r, wait));
      }
    }
    if (res.isError) return json({ error: res.content?.[0]?.text || "tool error" }, 502);
    const sc = res.structuredContent ?? JSON.parse(res.content?.[0]?.text || "{}");
    return json(sc);
  } catch (e) {
    const msg = String(e?.message || e);
    if (e?.code === 401 || /401|-32001|unauthor|invalid_token/i.test(msg)) return json({ error: msg }, 401);
    return json({ error: e?.code >= 400 ? `Swiggy isn't responding properly (error ${e.code}). Try again in a minute.` : msg }, 502);
  }
};
