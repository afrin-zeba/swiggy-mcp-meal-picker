import { eligibleRestaurants, flattenMenu, validatePicks, mealSlot, MIN_RATING } from "./lib.js";
import { barcode, fill, katori, stage } from "./dabba.js";

const $ = (s) => document.querySelector(s);
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const REDIRECT = location.origin + "/";
const AUTHORIZE = "https://mcp.swiggy.com/auth/authorize";

// ---------- Swiggy OAuth (PKCE) ----------
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const post = (url, body) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const tokens = () => JSON.parse(ls.get("sw_tokens") || "null");
const saveTokens = (t) => ls.set("sw_tokens", JSON.stringify({ access: t.access_token, refresh: t.refresh_token, exp: Date.now() + (t.expires_in || 432000) * 1000 }));

async function connect() {
  let reg = JSON.parse(ls.get("sw_client") || "null");
  if (!reg || reg.redirect !== REDIRECT) {
    const r = await post("/.netlify/functions/auth", { op: "register", redirect_uri: REDIRECT });
    const j = await r.json();
    if (!r.ok || !j.client_id) throw new Error("Swiggy registration failed: " + JSON.stringify(j));
    reg = { id: j.client_id, redirect: REDIRECT };
    ls.set("sw_client", JSON.stringify(reg));
  }
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.setItem("pkce", JSON.stringify({ verifier, state }));
  const q = new URLSearchParams({ response_type: "code", client_id: reg.id, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: "S256", scope: "mcp:tools", state });
  location.href = `${AUTHORIZE}?${q}`;
}

async function finishLogin() {
  const p = new URLSearchParams(location.search);
  if (!p.get("code")) return;
  const saved = JSON.parse(sessionStorage.getItem("pkce") || "{}");
  history.replaceState({}, "", REDIRECT);
  if (p.get("state") !== saved.state) throw new Error("OAuth state mismatch");
  const reg = JSON.parse(ls.get("sw_client"));
  const r = await post("/.netlify/functions/auth", { op: "token", body: { grant_type: "authorization_code", code: p.get("code"), redirect_uri: REDIRECT, client_id: reg.id, code_verifier: saved.verifier } });
  const j = await r.json();
  if (!r.ok) throw new Error("Swiggy login failed: " + JSON.stringify(j));
  saveTokens(j);
}

async function refresh() {
  const t = tokens(), reg = JSON.parse(ls.get("sw_client") || "null");
  if (!t?.refresh || !reg) throw new Error("login");
  const r = await post("/.netlify/functions/auth", { op: "token", body: { grant_type: "refresh_token", refresh_token: t.refresh, client_id: reg.id } });
  if (!r.ok) { ls.set("sw_tokens", ""); throw new Error("login"); } // invalid_grant -> full re-auth
  saveTokens(await r.json());
}

async function swiggy(tool, args = {}, retry = true) {
  let t = tokens();
  if (!t) throw new Error("login");
  if (t.exp - Date.now() < 60000) { await refresh(); t = tokens(); }
  const r = await post("/.netlify/functions/call", { token: t.access, tool, args });
  if (r.status === 401 && retry) { await refresh(); return swiggy(tool, args, false); }
  if (r.status === 401) { ls.set("sw_tokens", ""); throw new Error("login"); } // a fresh token was refused too
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Swiggy error");
  return j;
}

// ---------- Claude (BYOK, direct from browser) ----------
async function claude(system, user, tool) {
  const key = $("#key").value.trim();
  if (!key) throw new Error("Add your Anthropic API key first.");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
    body: JSON.stringify({ model: $("#model").value, max_tokens: 2000, system: `${system}\n\nRespond ONLY by calling the "${tool.name}" tool.`, messages: [{ role: "user", content: user }], tools: [tool] }), // no forced tool_choice: newer models reject it
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Claude: " + (j.error?.message || r.status));
  const use = j.content.find((c) => c.type === "tool_use");
  if (!use) throw new Error("Claude didn't return a structured answer. Try again.");
  return use.input;
}

const queryTool = { name: "queries", description: "Swiggy search terms", input_schema: { type: "object", properties: { queries: { type: "array", items: { type: "string" }, maxItems: 5 } }, required: ["queries"] } };
const pickTool = { name: "picks", description: "Final 3-4 recommendations", input_schema: { type: "object", properties: { picks: { type: "array", maxItems: 4, items: { type: "object", properties: {
  restaurantId: { type: "string" }, dishIds: { type: "array", items: { type: "string" }, description: "2-3 dish ids from that restaurant's list" },
  why: { type: "string", description: "one sentence, 12-18 words" }, quantityNote: { type: "string", description: "how much to order for the group, under 10 words" } },
  required: ["restaurantId", "dishIds", "why"] } } }, required: ["picks"] } };

// ---------- flow ----------
const STEPS = ["diet", "cuisine", "goal", "details"];
const SCREENS = ["setup", ...STEPS, "loading", "results"];
const ready = () => !!$("#key").value.trim() && $("#addr").options.length > 0;

function show(name) {
  document.querySelectorAll(".screen").forEach((s) => { s.hidden = s.dataset.screen !== name; });
  document.body.dataset.screen = name;
  const step = STEPS.indexOf(name) + 1 || STEPS.length; // setup and loading show the full stack
  $("#stage").style.setProperty("--n", step);
  document.querySelectorAll(".tier").forEach((t) => t.classList.toggle("off", t.dataset.tier > step));
  scrollTo(0, 0);
  $(`[data-screen=${name}] h1`).focus({ preventScroll: true });
}

function route() {
  let s = location.hash.slice(1);
  if (!SCREENS.includes(s) || (s === "loading" && !$("#go").disabled) || (s === "results" && !$("#results").innerHTML)) s = "diet";
  if (STEPS.includes(s) && !ready()) s = "setup";
  if (location.hash !== "#" + s) history.replaceState(null, "", "#" + s);
  $("#continue").disabled = !ready();
  show(s);
}
const swap = (s) => { history.replaceState(null, "", "#" + s); route(); }; // replaces the entry, so Back skips it

const status = (m) => { $("#status").innerHTML = m; };
const chosen = (name) => [...document.querySelectorAll(`[data-name=${name}] .on`)].map((b) => b.dataset.v || b.textContent.trim());

async function run() {
  const a = {
    diet: chosen("diet")[0], cuisines: chosen("cuisine"), goal: chosen("goal")[0], people: +$("#people").value || 1,
    budget: +$("#budget").value || null, avoid: $("#avoid").value, extra: $("#extra").value,
  };
  const addressId = $("#addr").value, maxMins = +$("#mins").value || 0;
  $("#results").innerHTML = "";
  location.hash = "loading";
  status("Thinking up <em>what to search…</em>");
  const { queries } = await claude("You turn food cravings into 3-5 short Swiggy search terms (dish or cuisine names, e.g. 'grilled chicken', 'paneer tikka'). Respect diet and avoid-list.", JSON.stringify(a), queryTool);

  status("Looking <em>around you…</em>");
  const found = (await Promise.all(queries.map((q) => swiggy("search_restaurants", { addressId, query: q }).catch(() => ({}))))).flatMap((r) => r.restaurants || []);
  const top = eligibleRestaurants(found, { maxMins }).slice(0, 6);
  if (!top.length) throw new Error(`Nothing open near you at ${MIN_RATING}★+ for that. Try other cuisines or a longer delivery time.`);

  status(`Reading <em>${top.length} menus…</em>`);
  const candidates = (await Promise.all(top.map(async (r) => {
    const m = await swiggy("get_restaurant_menu", { addressId, restaurantId: r.id }).catch(() => null);
    return m && { restaurant: r, dishes: flattenMenu(m, { vegOnly: a.diet === "veg" }).slice(0, 25) }; // shortcut: first menu page only
  }))).filter((c) => c && c.dishes.length);
  if (!candidates.length) throw new Error("Couldn't read any menus. Try again.");

  status("Picking <em>the best…</em>");
  const payload = candidates.map((c) => ({ restaurantId: c.restaurant.id, name: c.restaurant.name, cuisines: c.restaurant.cuisines, rating: c.restaurant.avgRating, ratings: c.restaurant.totalRatings, costForTwo: c.restaurant.costForTwo, distanceKm: c.restaurant.distanceKm, mins: c.restaurant.deliveryTimeMinutes, dishes: c.dishes }));
  const { picks } = await claude(
    `Pick the 3-4 best options for this group from the candidates ONLY. Weigh restaurant rating AND rating count, dish rating, bestseller flag, goal fit, distance/ETA, budget. Never invent ids. Suggest dishes sized for the people count. Obey diet and avoid-list strictly (judge by dish names; if unsure, leave the dish out). Never state protein amounts. Be warm, concise.`,
    JSON.stringify({ answers: a, candidates: payload }), pickTool);
  const final = validatePicks(picks, candidates);
  if (!final.length) throw new Error("Claude's picks didn't check out against live data. Try again.");
  render(final);
  swap("results");
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function render(picks) {
  $("#results-title").innerHTML = "Packed. <em>Pick one.</em>";
  $("#results").innerHTML = picks.map((p, i) => {
    const r = p.restaurant;
    const row = (k, v) => (v == null || v === "" ? "" : `<div class="row"><span>${k}</span><span>${esc(v)}</span></div>`);
    return `<article class="ticket" style="--i:${i}"><h2>${esc(r.name)}</h2>
      <p class="centre">Bhookh pick no. ${i + 1}<br>Packed by: Claude</p>
      <ul>${p.dishes.map((d) => `<li><div class="row"><span>${esc(d.name)}</span><span>${d.price != null ? "₹" + esc(d.price) : ""}</span></div><small>${d.isVeg == null ? "" : `<i class="mark ${d.isVeg ? "veg" : "meat"}" role="img" aria-label="${d.isVeg ? "Veg" : "Non-veg"}"></i>`}${d.rating ? "★ " + d.rating : "Unrated"}${d.bestseller ? " · Bestseller" : ""}</small></li>`).join("")}</ul>
      <p class="why">${esc(p.why)}</p>
      <div class="totals">${row("Rating", `★ ${r.avgRating} (${r.totalRatings})`)}${row("Delivery", r.deliveryTimeMinutes && r.deliveryTimeMinutes + " min")}${row("Distance", r.distanceKm && r.distanceKm + " km")}${row("Cost", r.costForTwo)}</div>
      ${p.quantityNote ? `<p class="why"><b>Order:</b> ${esc(p.quantityNote)}</p>` : ""}
      ${barcode(r.id)}<p class="centre">Thank you, eat well</p></article>`;
  }).join("");
}

// ---------- boot ----------
const press = (g) => {
  g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.classList.contains("on")));
  pack();
};
function pack() {
  const picks = [chosen("diet"), chosen("cuisine"), chosen("goal"), ["roti"]];
  document.querySelectorAll(".tier .fill").forEach((f, i) => {
    const html = fill(picks[i]);
    if (f.dataset.html !== html) f.innerHTML = f.dataset.html = html; // unchanged tiers must not replay the drop
  });
}
function chips() {
  document.querySelectorAll(".chips").forEach((g) => g.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if ("one" in g.dataset) g.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
    b.classList.toggle("on", "one" in g.dataset ? true : !b.classList.contains("on"));
    press(g);
  }));
  document.querySelectorAll(".option").forEach((b) => b.insertAdjacentHTML("afterbegin", katori(b.dataset.v || b.textContent.trim())));
  document.querySelectorAll(".chips").forEach(press);
}

async function loadAddresses() {
  const r = await swiggy("get_addresses");
  const list = r.addresses || r.data?.addresses || [];
  const def = r.resolution?.defaultAddressId;
  $("#addr").innerHTML = list.map((a) => `<option value="${esc(a.id)}" ${a.id === def ? "selected" : ""}>${esc(a.addressCategory || "")} — ${esc(a.addressLine)}</option>`).join("");
  if (!list.length) throw new Error("No saved Swiggy addresses found.");
  $("#swiggy-status").textContent = "✓ Swiggy connected";
  $("#connect").textContent = "Reconnect";
}

const fail = (e) => {
  const expired = e.message === "login";
  if (expired) $("#addr").innerHTML = ""; // forces setup until Swiggy is reconnected
  if (!ready()) {
    $("#swiggy-status").textContent = expired ? "Session expired — connect Swiggy again." : e.message;
    $("#connect").textContent = tokens() ? "Try again" : "Connect Swiggy";
    return swap("setup");
  }
  $("#results-title").innerHTML = "Empty dabba, <em>sorry.</em>";
  $("#results").innerHTML = `<p class="err">${esc(e.message)}</p>`;
  swap("results");
};

document.documentElement.dataset.slot = mealSlot(new Date());
$("#stage").innerHTML = stage();
$("#key").value = ls.get("key") || "";
$("#model").value = ls.get("model") || "claude-sonnet-5-5";
$("#theme").value = ls.get("theme") || "";
$("#theme").onchange = () => { ls.set("theme", $("#theme").value); setTheme(); };
$("#key").oninput = () => { ls.set("key", $("#key").value.trim()); $("#continue").disabled = !ready(); };
$("#continue").onclick = () => { location.hash = "diet"; };
document.querySelectorAll("[data-step]").forEach((b) => { b.onclick = () => { b.dataset.step > 0 ? $("#people").stepUp() : $("#people").stepDown(); }; });
$("#model").onchange = () => ls.set("model", $("#model").value);
$("#connect").onclick = async () => {
  try {
    if (tokens() && !$("#addr").options.length) { // logged in but addresses failed: retry before asking for another OTP
      $("#swiggy-status").textContent = "Trying again…";
      try { await loadAddresses(); return route(); } catch { /* fall through to a new login */ }
    }
    await connect();
  } catch (e) { fail(e); }
};
$("#go").onclick = async (e) => { e.target.disabled = true; try { await run(); } catch (err) { fail(err); } e.target.disabled = false; };
chips();
onhashchange = route;
if ($("#key").value && (tokens() || location.search.includes("code="))) { status("Finding <em>your addresses…</em>"); show("loading"); } else route();
finishLogin().then(async () => { if (tokens()) { await loadAddresses(); route(); } }).catch(fail);
