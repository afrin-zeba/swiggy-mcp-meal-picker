// Painted katoris and tiffin, built from the images in art/. Markup only, no state.
const src = (kind, name) => `art/${kind}-${name.toLowerCase().replace(/[^a-z]+/g, "-")}.webp`;

export const katori = (name) => `<img class="katori" src="${src("bowl", name)}" width="220" height="220" alt="">`;

// Up to four dishes share one tier, side by side with soft edges.
export function fill(names) {
  const list = names.filter((n) => n !== "none").slice(0, 4), k = list.length;
  return list.map((n, i) => {
    const a = 10 + (80 * i) / k, b = 10 + (80 * (i + 1)) / k;
    const mask = `linear-gradient(90deg,${i ? `transparent ${a - 1.5}%,#000 ${a + 1.5}%` : "#000 0%"},${i < k - 1 ? `#000 ${b - 1.5}%,transparent ${b + 1.5}%` : "#000 100%"})`;
    return `<img src="${src("fill", n)}" alt="" style="--i:${i}${k > 1 ? `;-webkit-mask-image:${mask};mask-image:${mask}` : ""}">`;
  }).join("");
}

export const stage = () => `<div class="sun"></div>${'<i class="mote"></i>'.repeat(9)}
  <div class="dabba"><div class="shadow"></div>
    ${[1, 2, 3, 4].map((n) => `<div class="tier" data-tier="${n}" style="--t:${n}"><img src="art/tier.webp" alt=""><div class="fill"></div></div>`).join("")}
    <div class="steam"><i></i><i></i><i></i></div>
    <div class="lid"><img src="art/lid.webp" alt=""></div></div>`;

// Decorative bars, different for every restaurant.
export function barcode(id) {
  let h = 7, x = 0, bars = "";
  for (let i = 0; i < 58; i++) {
    h = (h * 31 + String(id).charCodeAt(i % String(id).length) + i) % 9973;
    const w = 1 + (h % 3);
    bars += `<rect x="${x}" width="${w}" height="40"/>`;
    x += w + 1 + ((h >> 3) % 3);
  }
  return `<svg class="barcode" viewBox="0 0 ${x} 40" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
}
