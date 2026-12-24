// Pure logic: rating floor, ranking, menu flattening, pick validation.
export const MIN_RATING = 3.5; // hard floor, never relaxed
export const MIN_VOTES = 50;   // 4.5★ from 6 votes is noise

// "1.2K+ ratings" / "500+" / 340 -> number
export function parseCount(s) {
  const m = String(s ?? "").replace(/,/g, "").match(/([\d.]+)\s*([kKlL]?)/);
  if (!m) return 0;
  const n = parseFloat(m[1]);
  return Math.round(/k/i.test(m[2]) ? n * 1e3 : /l/i.test(m[2]) ? n * 1e5 : n);
}

export const rating = (x) => {
  const n = parseFloat(x);
  return Number.isFinite(n) ? n : null;
};

export function eligibleRestaurants(list, { maxMins } = {}) {
  const seen = new Set();
  return list
    .filter((r) => r && r.id && !seen.has(r.id) && seen.add(r.id))
    .filter((r) => r.availabilityStatus === "OPEN")
    .filter((r) => (rating(r.avgRating) ?? 0) >= MIN_RATING)
    .filter((r) => parseCount(r.totalRatings) >= MIN_VOTES)
    .filter((r) => !maxMins || !r.deliveryTimeMinutes || r.deliveryTimeMinutes <= maxMins)
    .map((r) => ({ ...r, score: rating(r.avgRating) * Math.log10(parseCount(r.totalRatings) + 10) - (r.distanceKm || 0) * 0.15 }))
    .sort((a, b) => b.score - a.score);
}

// Menu shape is under-documented: collect every `items` array at any depth.
export function flattenMenu(menu, { vegOnly } = {}) {
  const out = [];
  const walk = (n) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n.items)) out.push(...n.items);
    for (const v of Object.values(n)) if (v && typeof v === "object") walk(v);
  };
  walk(menu);
  const seen = new Set();
  return out
    .filter((i) => i && i.id && i.name && !seen.has(i.id) && seen.add(i.id))
    .filter((i) => i.inStock !== false)
    .filter((i) => !vegOnly || i.isVeg === true)
    .filter((i) => (rating(i.rating) ?? MIN_RATING) >= MIN_RATING) // unrated allowed, flagged downstream
    .map((i) => ({
      id: i.id, name: i.name, price: i.price ?? null, isVeg: i.isVeg ?? null,
      rating: rating(i.rating), bestseller: !!i.isBestseller,
    }));
}

// LLM output is untrusted: keep only picks backed by real, floor-passing data.
export function validatePicks(picks, candidates) {
  const byId = new Map(candidates.map((c) => [c.restaurant.id, c]));
  return (picks || [])
    .map((p) => {
      const c = byId.get(p.restaurantId);
      if (!c) return null;
      const dishes = (p.dishIds || []).map((id) => c.dishes.find((d) => d.id === id)).filter(Boolean).slice(0, 3); // keeps receipts a similar length
      if (!dishes.length) return null;
      return { ...p, restaurant: c.restaurant, dishes };
    })
    .filter(Boolean)
    .slice(0, 4);
}

// Before 12:30 stays breakfast, so there is no gap between breakfast and lunch.
export function mealSlot(date) {
  const m = date.getHours() * 60 + date.getMinutes();
  return m < 300 || m >= 960 ? "dinner" : m < 750 ? "breakfast" : "lunch";
}
