import * as T from "three";
const steel = (o = {}) => new T.MeshPhysicalMaterial({ color: "#f7f8f7", metalness: .86, roughness: .2, side: T.DoubleSide, envMapIntensity: 3.1, ...o });
const lathe = (pts, m, seg = 96) => { const g = new T.Mesh(new T.LatheGeometry(new T.SplineCurve(pts.map((p) => new T.Vector2(...p))).getPoints(90), seg), m); g.castShadow = g.receiveShadow = true; return g; };
const ring = (r, t, y, m) => { const g = new T.Mesh(new T.TorusGeometry(r, t, 14, 110), m); g.rotation.x = Math.PI / 2; g.position.y = y; g.castShadow = g.receiveShadow = true; return g; };
export function katori() {
  const g = new T.Group(), m = steel();
  g.add(lathe([[0, 0], [.55, 0], [.72, .06], [.92, .28], [1, .5]], m), ring(1.015, .045, .5, m)); return g;
}
export const TH = .74; // tier height
export function tier() {
  const g = new T.Group(), m = steel();
  const o = (pts) => { const l = new T.Mesh(new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), 128), m); l.castShadow = l.receiveShadow = true; g.add(l); };
  o([[0, .02], [.92, .02], [.975, .05], [1, .1], [1, .6], [1.012, .64], [1, .68], [1, TH]]); o([[.965, TH], [.965, .12], [.9, .06], [0, .06]]);
  g.add(ring(.985, .026, TH, m), ring(1.004, .014, .14, m));
  for (const s of [-1, 1]) { // brass side clips
    const b = new T.MeshPhysicalMaterial({ color: "#d9a24e", metalness: 1, roughness: .32, envMapIntensity: 1.8 });
    const c = new T.Mesh(new T.CapsuleGeometry(.05, .3, 6, 14), b); c.position.set(s * 1.07, .38, 0); c.castShadow = true; const p = new T.Mesh(new T.BoxGeometry(.12, .12, .2), b); p.position.set(s * 1.02, .38, 0); g.add(c, p);
  }
  return g;
}
export function lid() {
  const g = new T.Group(), m = steel();
  // near-flat top with a pressed step, rounded shoulder, short straight skirt
  const pts = [[0, .15], [.3, .146], [.55, .136], [.7, .122], [.735, .108], [.77, .104], [.93, .1], [.985, .088], [1.02, .058], [1.032, .02], [1.032, -.08]].map((p) => new T.Vector2(...p));
  // spun steel: soft wedges of light fanning out from the centre (u runs round the lid, v runs out along the profile)
  const c = document.createElement("canvas"); c.width = 1024; c.height = 64; const x = c.getContext("2d"), im = x.createImageData(1024, 64);
  const wedge = (u, at, w) => { let d = Math.abs(u - at); d = Math.min(d, 1 - d); return Math.exp(-(d * d) / (w * w)); };
  for (let j = 0; j < 64; j++) for (let i = 0; i < 1024; i++) {
    const u = i / 1024, out = 1 - j / 63, fade = Math.min(1, .25 + out * 2.2) * (out > .74 ? Math.max(0, 1 - (out - .74) * 9) : 1); // canvas row 0 is v = 1
    const k = (wedge(u, .10, .05) + .55 * wedge(u, .19, .022) + .95 * wedge(u, .60, .055) + .5 * wedge(u, .70, .02) + .3 * wedge(u, .37, .04) + .3 * wedge(u, .86, .04) + .16) * fade, o = (j * 1024 + i) * 4;
    im.data[o] = 250 * Math.min(1, k); im.data[o + 1] = 249 * Math.min(1, k); im.data[o + 2] = 244 * Math.min(1, k); im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); const sheen = new T.CanvasTexture(c); sheen.wrapS = T.RepeatWrapping;
  const top = steel({ emissive: "#ffffff", emissiveMap: sheen, emissiveIntensity: .62 });
  const cap = new T.Mesh(new T.LatheGeometry(pts, 160), top); cap.castShadow = cap.receiveShadow = true;
  g.add(cap, ring(1.036, .022, -.08, m));
  return g;
}
