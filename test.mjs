import assert from "node:assert/strict";
import { parseCount, eligibleRestaurants, flattenMenu, validatePicks, mealSlot } from "./public/lib.js";

assert.equal(parseCount("1.2K+ ratings"), 1200);
assert.equal(parseCount("500+"), 500);
assert.equal(parseCount(undefined), 0);

const R = (o) => ({ availabilityStatus: "OPEN", avgRating: 4.2, totalRatings: "1K+", distanceKm: 2, ...o });
const el = eligibleRestaurants([
  R({ id: "a" }), R({ id: "a" }),                       // dupe
  R({ id: "low", avgRating: 3.4 }),                     // below floor
  R({ id: "closed", availabilityStatus: "CLOSED" }),
  R({ id: "few", totalRatings: "8" }),                  // too few votes
  R({ id: "slow", deliveryTimeMinutes: 70 }),
  R({ id: "edge", avgRating: 3.5 }),
], { maxMins: 45 });
assert.deepEqual(el.map((r) => r.id).sort(), ["a", "edge"]);

const items = flattenMenu({ categories: [
  { items: [{ id: 1, name: "A", rating: "4.1", isVeg: true }, { id: 2, name: "B", rating: "3.2" }] },
  { subcategories: [{ items: [{ id: 3, name: "C", isVeg: false }, { id: 4, name: "D", inStock: false }] }] },
] });
assert.deepEqual(items.map((i) => i.id), [1, 3]);       // 2 below floor, 4 out of stock
assert.deepEqual(flattenMenu({ items: [{ id: 3, name: "C", isVeg: false }] }, { vegOnly: true }), []);

const cands = [{ restaurant: { id: "a" }, dishes: [{ id: 1 }] }];
const v = validatePicks([{ restaurantId: "a", dishIds: [1, 99] }, { restaurantId: "zzz", dishIds: [1] }, { restaurantId: "a", dishIds: [99] }], cands);
assert.equal(v.length, 1);
assert.equal(v[0].dishes.length, 1);
const big = [{ restaurant: { id: "b" }, dishes: [1, 2, 3, 4].map((id) => ({ id })) }];
assert.equal(validatePicks([{ restaurantId: "b", dishIds: [9, 1, 2, 3, 4] }], big)[0].dishes.length, 3);
const slotAt = (h, m) => mealSlot(new Date(2026, 0, 1, h, m));
assert.deepEqual([[4, 59], [5, 0], [12, 29], [12, 30], [15, 59], [16, 0]].map((t) => slotAt(...t)),
  ["dinner", "breakfast", "breakfast", "lunch", "lunch", "dinner"]);

// Swiggy proxy: retries an empty refusal, but not a bad login.
const { default: call } = await import("./netlify/functions/call.js");
console.error = () => {};
let refusals, code, posts;
globalThis.fetch = async (_url, o) => {
  if (o.method !== "POST") return new Response(null, { status: 405 });
  posts++;
  if (refusals-- > 0) return new Response("", { status: code });
  const m = JSON.parse(o.body);
  if (m.id == null) return new Response(null, { status: 202 });
  const result = m.method === "initialize"
    ? { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "s", version: "1" } }
    : { content: [{ type: "text", text: '{"addresses":[1]}' }] };
  return Response.json({ jsonrpc: "2.0", id: m.id, result });
};
const ask = async (n, status) => {
  [refusals, code, posts] = [n, status, 0];
  const r = await call(new Request("http://x/", { method: "POST", body: JSON.stringify({ token: "t", tool: "get_addresses" }) }));
  return [r.status, await r.json(), posts];
};
assert.deepEqual((await ask(1, 503)).slice(0, 2), [200, { addresses: [1] }]);
const down = await ask(99, 503);
assert.equal(down[0], 502); assert.match(down[1].error, /503/); assert.equal(down[2], 3);
const denied = await ask(99, 401);
assert.equal(denied[0], 401); assert.equal(denied[2], 1);
console.log("ok");
