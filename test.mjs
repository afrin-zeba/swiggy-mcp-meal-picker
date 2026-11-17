import assert from "node:assert/strict";
import { parseCount, eligibleRestaurants, flattenMenu, validatePicks } from "./public/lib.js";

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
console.log("ok");
