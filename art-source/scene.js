import * as T from "three";
import { katori } from "./steel.js";
let sd = 5; const r = (a = 1, b) => { sd = (sd * 48271) % 2147483647; const v = sd / 2147483647; return b === undefined ? v * a : a + v * (b - a); };
const M = (c, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: .75, side: T.DoubleSide, ...o });
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const at = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
const box = (g, w, h, d, x, y, z, c, o) => at(g, sh(new T.Mesh(new T.BoxGeometry(w, h, d), M(c, o))), x, y, z);
const lathe = (pts, c, o) => sh(new T.Mesh(new T.LatheGeometry(new T.SplineCurve(pts.map((p) => new T.Vector2(...p))).getPoints(60), 64), M(c, o)));
const puff = (g, x, y, z, R, mat, sq = 1) => { const m = new T.Mesh(new T.IcosahedronGeometry(R, 5), mat); m.scale.y = sq; m.position.set(x, y, z); g.add(m); return m; };
const leaf = (L, W, c) => { const g = new T.PlaneGeometry(L, W, 14, 6), p = g.attributes.position; g.translate(L / 2, 0, 0); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / L, t = p.getY(i) / W * 2, w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(Math.max(0, x), .75))), .8); p.setXYZ(i, x * L, x * x * -L * .35 + Math.abs(t) * W * .2 * w, t * W * .5 * w); } g.computeVertexNormals(); return sh(new T.Mesh(g, M(c, { roughness: .5 }))); };

// clay lamp: thick hand-thrown wall pinched into a spout, oil, cotton wick, soft flame
function diya(s, x, z) {
  const dir = -.75, g = new T.Group(), pull = (a) => { let d = a - dir; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.exp(-(d * d) / .13); };
  const shape = (pts, m) => { const q = new T.LatheGeometry(new T.SplineCurve(pts.map((p) => new T.Vector2(...p))).getPoints(70), 120), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), y = p.getY(i), rr = Math.hypot(px, pz), a = Math.atan2(px, pz), w = pull(a) * Math.min(1, rr / .24), k = 1 + .4 * w * Math.min(1, y / .16) + .014 * Math.sin(a * 3 + 1) + .008 * Math.sin(a * 7); p.setXYZ(i, px * k, y + .03 * w * Math.min(1, y / .16), pz * k); }
    q.computeVertexNormals(); return sh(new T.Mesh(q, m)); };
  g.add(shape([[0, 0], [.13, 0], [.175, .015], [.2, .05], [.262, .12], [.3, .19], [.302, .212], [.285, .222], [.265, .208], [.235, .15], [.16, .1], [0, .085]], M("#b9623a", { roughness: .88, emissive: "#6b2408", emissiveIntensity: .1 })));
  const oil = shape([[0, .165], [.12, .165], [.243, .165]], M("#8a4a12", { roughness: .08, clearcoat: 1, emissive: "#d9821e", emissiveIntensity: .42 })); g.add(oil);
  const on = (d, y) => new T.Vector3(Math.sin(dir) * d, y, Math.cos(dir) * d);
  g.add(sh(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([on(-.06, .172), on(.12, .18), on(.27, .215), on(.375, .262)]), 30, .02, 10), M("#f1dfbd", { roughness: 1 }))));
  g.add(new T.Mesh(new T.SphereGeometry(.021, 12, 10), M("#2a1710", { roughness: 1 })).translateX(on(.378, 0).x).translateY(.266).translateZ(on(.378, 0).z));
  const paint = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const q = c.getContext("2d"), im = q.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) im.data.set(f(i / (w - 1) * 2 - 1, 1 - j / (h - 1)), (j * w + i) * 4); q.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  const flame = paint(160, 320, (u, v) => { const wd = .62 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, v * 1.02), .56)), 1.25) + .001, d = Math.abs(u - .1 * Math.sin(v * 3.2) * v) / wd;
    let c = mix([255, 250, 214], [255, 190, 66], ss(.25, .8, d)); c = mix(c, [240, 104, 22], ss(.72, 1, d)); c = mix(c, [255, 170, 52], ss(.6, 1, v) * .7); c = mix([196, 84, 30], c, ss(.02, .24, v + (1 - Math.min(1, d)) * .02));
    return [...c, 255 * (1 - ss(.72, 1.04, d)) * (.55 + .45 * ss(.03, .22, v))]; });
  const halo = paint(128, 128, (u, v) => { const d = Math.hypot(u, v * 2 - 1); return [255, 150, 56, 255 * .36 * Math.pow(Math.max(0, 1 - d), 2.2)]; });
  const tip = on(.38, .245), card = (w, h, t, y, k, o) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: o === 9, color: new T.Color(k, k, k) })); m.position.set(tip.x, tip.y + y, tip.z + .03); m.renderOrder = o; g.add(m); };
  card(1.9, 1.9, halo, .16, 1, 8); card(.22, .4, flame, .19, 1.12, 9);
  g.scale.setScalar(1.08); g.position.set(x, .005, z); s.add(g);
  const pl = new T.PointLight("#ff9c42", 3.2, 7, 1.6); pl.castShadow = true; pl.shadow.mapSize.set(512, 512); pl.shadow.bias = -.004; pl.shadow.normalBias = .02; pl.shadow.camera.near = .04; s.add(pl);
  let n = 3; const j = () => { n = (n * 48271) % 2147483647; return n / 2147483647 - .5; }; // jitter for soft shadows
  s.onBeforeRender = () => { pl.position.set(x + tip.x * 1.08 + j() * .1, .5 + j() * .22, z + tip.z * 1.08 + j() * .1); pl.updateMatrixWorld(); };
}

const SLOTS = {
  breakfast: { sky: ["#8fcdf0", "#fff0cf"], cloud: "#fffaf0", cg: "#ffe6c4", hill: ["#8fc06a", "#6da653", "#4f8a44"], wall: "#f6e6c6", light: { key: [-4.4, 4.2, 4], keyCol: "#ffdc9e", keyI: 3.0, domeCol: "#dbe8ff", domeI: 1.55 } },
  lunch: { sky: ["#4fb0ea", "#c9ebfa"], cloud: "#ffffff", cg: "#dcecfb", hill: ["#7fc25a", "#5caa48", "#418a3b"], wall: "#f8ecd2", light: { key: [-2.6, 6, 4.2], keyCol: "#fff3d6", keyI: 3.1, domeCol: "#dceaff", domeI: 1.75 } },
  night: { sky: ["#070d26", "#2b3f70"], cloud: "#2b3a66", cg: "#1a264c", hill: ["#22395a", "#1a3047", "#1c3a3c"], wall: "#a98f78", light: { key: [-3.4, 4.4, 4.6], keyCol: "#ffa552", keyI: .95, domeCol: "#7d92e0", domeI: .42 } },
  dinner: { sky: ["#5a5fa6", "#ffb27a"], cloud: "#ffc9a4", cg: "#e2849a", hill: ["#9a9468", "#74855c", "#587252"], wall: "#e9c69c", light: { key: [3.6, 3.6, 5], keyCol: "#ffb56a", keyI: 2.9, domeCol: "#b9b4ea", domeI: 1.25 } },
};
export function kitchen(slot, aspect) {
  sd = 5; const S = SLOTS[slot], s = new T.Scene(); const night = slot === "night"; s.userData.env = night ? .1 : .3; const wide = aspect > 1.2;
  // sky
  const c = document.createElement("canvas"); c.width = 8; c.height = 256; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, S.sky[0]); g.addColorStop(1, S.sky[1]); x.fillStyle = g; x.fillRect(0, 0, 8, 256);
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; at(s, new T.Mesh(new T.PlaneGeometry(40, 13), new T.MeshBasicMaterial({ map: tx })), 0, 4.6, -16);
  // big summer clouds
  const cm = new T.MeshStandardMaterial({ color: S.cloud, roughness: 1, emissive: S.cg, emissiveIntensity: .5 });
  const cloud = (cx, cy, k) => { for (let i = 0; i < 120; i++) { const u = r(-1, 1), h = Math.pow(1 - u * u, .8) * (.75 + .25 * Math.sin(u * 7 + cx)), v = Math.pow(r(), .8); puff(s, cx + u * 2.5 * k, cy + v * 1.75 * h * k, -14.5 + r(-.7, .7) * h, r(.16, .4) * k * (1.15 - v * .45), cm, .9); } };
  if (!night) { cloud(-2.6, 3.9, 1.25); } if (!night) { cloud(2.7, 4.5, .95); cloud(.4, 2.9, .7); cloud(6.5, 3.6, 1.1); cloud(-7, 4.4, 1); }
  if (night) { // moon, stars, and a diya that lights the counter
    at(s, new T.Mesh(new T.CircleGeometry(.62, 48), new T.MeshBasicMaterial({ color: "#fff3cf" })), wide ? 1.15 : 1.0, wide ? 3.75 : 4.5, -13);
    for (let i = 0; i < 190; i++) at(s, new T.Mesh(new T.CircleGeometry(r(.018, .05), 10), new T.MeshBasicMaterial({ color: "#fff6dd" })), r(-4.5, 4.5), r(1.6, 7.5), -15.9);
    diya(s, wide ? -1.75 : -1.36, .6);
  }
  // hills and trees
  S.hill.forEach((h, i) => { const m = new T.MeshStandardMaterial({ color: h, roughness: 1 }); for (let k = 0; k < 6; k++) puff(s, -9.5 + k * 3.9 + i * 1.5, -1.75 + (2 - i) * .7 + r(-.25, .3), -13 + i * 1.7, 3.4, m, .62); });
  for (let t = 0; t < 13; t++) { const tx0 = -5 + t * .84 + r(-.3, .3), ty = r(.55, 1.15), tk = r(.6, 1.15); for (let k = 0; k < 110; k++) { const a = r(6.28), q = Math.sqrt(r()); puff(s, tx0 + Math.cos(a) * q * .62 * tk, ty + Math.sin(a) * q * .55 * tk, -7.6 + r(-.4, .4), r(.045, .125), new T.MeshStandardMaterial({ color: new T.Color(S.hill[2]).multiplyScalar(r(.7, 1.45)), roughness: 1 })); } }
  for (let k = 0; k < 260; k++) puff(s, r(-5, 5), r(.2, .75), -7.2 + r(-.3, .3), r(.05, .13), new T.MeshStandardMaterial({ color: new T.Color(S.hill[2]).multiplyScalar(r(.75, 1.25)), roughness: 1 }));
  // wall with window opening x -1.75..1.75, y 1.0..4.4
  const wz = -2.7, W = 1.9, y0 = 1.02, y1 = 4.5, wall = { roughness: .95 };
  box(s, 12, 1.02, .3, 0, .51, wz, S.wall, wall); box(s, 12, 5, .3, 0, y1 + 2.5, wz, S.wall, wall); box(s, 8, 3.6, .3, -W - 4, 2.75, wz, S.wall, wall); box(s, 8, 3.6, .3, W + 4, 2.75, wz, S.wall, wall);
  // tiles under the sill
  for (let i = -13; i <= 13; i++) for (let j = 0; j < 2; j++) box(s, .425, .425, .06, i * .45, .24 + j * .45, wz + .17, new T.Color(["#f3efe2", "#e4eee4", "#d2e4dc", "#f6e7cc"][Math.floor(r(4))]).multiplyScalar(r(.95, 1.03)), { roughness: .3, clearcoat: .6 });
  // window frame, open shutters
  const wood = "#a8683a", f = (w, h, a, b, d = .16) => box(s, w, h, d, a, b, wz + .16, wood, { roughness: .55 });
  f(.16, y1 - y0, -W, (y0 + y1) / 2); f(.16, y1 - y0, W, (y0 + y1) / 2); f(W * 2 + .16, .16, 0, y1); f(.09, y1 - y0, 0, (y0 + y1) / 2, .1); f(W * 2, .08, 0, 3.35, .1);
  box(s, W * 2 + .7, .1, .62, 0, y0, wz + .34, "#b97a47", { roughness: .5 });
  // curtains
  for (const e of [-1, 1]) { const q = new T.PlaneGeometry(1.15, 3.5, 70, 24), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 1.15 + .5, v = .5 - p.getY(i) / 3.5, pin = 1 - .5 * Math.exp(-Math.pow((v - .62) / .2, 2)); p.setXYZ(i, e * (-(u) * 1.15 * pin + 1.15), p.getY(i), (Math.sin(u * 23 + v * 2) * .034 + Math.sin(u * 9 + 1) * .03) + Math.sin(v * 3) * .05); } q.computeVertexNormals(); at(s, sh(new T.Mesh(q, M("#fffaf0", { roughness: .95, emissive: "#ffe6c0", emissiveIntensity: night ? .02 : .3 }))), e * (W - .85), 2.95, wz + .42); const tie = sh(new T.Mesh(new T.TorusGeometry(.27, .035, 8, 30), M("#c8553a"))); tie.scale.set(1, .6, .5); at(s, tie, e * (W + .02), 2.52, wz + .45, 1.3); }
  at(s, sh(new T.Mesh(new T.CylinderGeometry(.035, .035, 5, 12), M("#7a4a28"))), 0, 4.72, wz + .42, 0, 0, Math.PI / 2);
  // counter planks
  for (let i = 0; i < 9; i++) box(s, 14, .24, .66, r(-.4, .4), -.12 + r(-.006, .006), -2.3 + i * .675, new T.Color("#c98a52").multiplyScalar(r(.86, 1.1)), night ? { roughness: .7 } : { roughness: .42, clearcoat: .35, clearcoatRoughness: .4 });
  const X = wide ? 1 : .8;
  // tulsi and curry plants on the sill
  const pot = (px, k, cl, n) => { const q = new T.Group(); q.add(lathe([[0, 0], [.2, 0], [.25, .2], [.29, .38]], "#c9683d")); const rim = sh(new T.Mesh(new T.TorusGeometry(.29, .035, 10, 40), M("#d4774a"))); rim.rotation.x = 1.57; rim.position.y = .38; q.add(rim); for (let i = 0; i < n; i++) { const l = leaf(r(.26, .46), r(.13, .21), cl[i % cl.length]); l.position.set(r(-.12, .12), .38 + i / n * .5, r(-.12, .12)); l.rotation.set(0, i * 2.4, r(.15, 1.0)); q.add(l); } q.scale.setScalar(k); at(s, q, px, y0 + .05, wz + .42); };
  pot(-1.3, .95, ["#5b9e41", "#77b851", "#458a37"], 34); pot(1.42, .78, ["#7dbb4e", "#5fa347", "#9bcf63"], 28);
  // hanging ladles and chillies
  // counter props: spice jars, brass lota, crock with spoons, lemons, cloth
  const jar = (px, pz, col, k = 1) => { const q = new T.Group(); q.add(at(q, sh(new T.Mesh(new T.CylinderGeometry(.24, .24, .52, 40), M(col, { roughness: .2, clearcoat: 1 }))), 0, .27, 0)); at(q, sh(new T.Mesh(new T.CylinderGeometry(.21, .24, .12, 40), M("#e9f0ea", { roughness: .15, clearcoat: 1 }))), 0, .58, 0); at(q, sh(new T.Mesh(new T.CylinderGeometry(.235, .235, .13, 40), M("#b9793f"))), 0, .69, 0); at(q, new T.Mesh(new T.PlaneGeometry(.26, .2), M("#fff6df")), 0, .28, .245); q.scale.setScalar(k); at(s, q, px, 0, pz); };
  jar(-2.35 * X, -1.75, "#d8391f", 1.15); jar(-1.72 * X, -1.95, "#eeb02c", 1.15); jar(-2.95 * X, -1.55, "#7a4a22", 1.15);
  const crock = new T.Group(); crock.add(lathe([[0, 0], [.3, 0], [.37, .2], [.36, .5], [.31, .66]], "#7fa9b0", { roughness: .3, clearcoat: .8 })); for (let i = 0; i < 4; i++) { const sp = new T.Group(); at(sp, sh(new T.Mesh(new T.CylinderGeometry(.03, .035, 1.05, 10), M("#c08a55"))), 0, .5, 0); const b = sh(new T.Mesh(new T.SphereGeometry(.12, 20, 14), M("#cf9a62"))); b.scale.set(1, 1.35, .45); b.position.y = 1.1; sp.add(b); at(crock, sp, (i - 1.5) * .1, .25, 0, r(-.12, .12), r(3), (1.5 - i) * .16); } crock.scale.setScalar(1.1); at(s, crock, 2.3 * X, 0, -1.8);
  const lota = lathe([[0, 0], [.2, 0], [.36, .16], [.38, .34], [.2, .52], [.2, .58], [.29, .66]], "#e0a549", { metalness: 1, roughness: .25, envMapIntensity: 5 }); at(s, lota, 3.05 * X, 0, -1.35);
  const lem = (px, pz, k = 1) => { const m = sh(new T.Mesh(new T.SphereGeometry(.17 * k, 30, 20), M("#f8cf3a", { roughness: .4, clearcoat: .4 }))); m.scale.set(1.25, 1, 1); at(s, m, px, .16 * k, pz, 0, r(3), r(.3)); };
  lem(1.95 * X, -.55); lem(2.3 * X, -.3); lem(2.2 * X, -.8);
  const tom = (px, pz) => { const m = sh(new T.Mesh(new T.SphereGeometry(.2, 30, 20), M("#dc3a20", { roughness: .3, clearcoat: .8 }))); m.scale.y = .85; at(s, m, px, .17, pz); for (let i = 0; i < 5; i++) { const l = leaf(.13, .05, "#4d8f39"); at(s, l, px, .345, pz, 0, i * 1.256, .1); } }; tom(-2.15 * X, -.35); tom(-2.6 * X, -.65);
  // gingham cloth under the dabba
  const cc = document.createElement("canvas"); cc.width = cc.height = 512; const q = cc.getContext("2d"); q.fillStyle = "#fff8ea"; q.fillRect(0, 0, 512, 512); q.fillStyle = "rgba(196,74,52,.42)"; for (let i = 0; i < 8; i++) { q.fillRect(i * 64, 0, 32, 512); q.fillRect(0, i * 64, 512, 32); } const ct = new T.CanvasTexture(cc); ct.colorSpace = T.SRGBColorSpace; ct.anisotropy = 8;
  const pg = new T.PlaneGeometry(3.1, 2.5, 60, 60), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, .02 + .018 * Math.sin(pp.getX(i) * 5 + pp.getY(i) * 3) + .014 * Math.sin(pp.getY(i) * 9)); pg.computeVertexNormals(); at(s, sh(new T.Mesh(pg, M("#fff", { map: ct, roughness: .95 }))), 0, .02, .1, -Math.PI / 2, 0, .12);
  const cam = new T.PerspectiveCamera(wide ? 25 : 31, aspect, .1, 60); cam.position.set(0, 3.5, 10.4); cam.lookAt(0, wide ? 1.55 : 1.72, 0); s.add(cam);
  return { scene: s, cam, light: S.light };
}
