import * as T from "three";
import { buildFood, FOOD_NAMES } from "./foods.js";
import { katori, tier, lid, TH } from "./steel.js";
import { kitchen } from "./scene.js";
export const R = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor(0, 0);
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// Warm room that the steel reflects: window, cream walls, wooden floor.
function envMap() {
  const s = new T.Scene(), box = (w, h, d, x, y, z, c, i = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(20, 12, 20, 0, 3, 0, "#b59a78", .75); box(20, .1, 11, 0, -2.9, -4.5, "#a87446", .9); box(20, .1, 20, 0, 8.9, 0, "#fff3dd", 1.0);
  box(.1, 6, 5, -9.5, 3.5, 2, "#fff1cf", 5); box(.1, 5, 2, -9.5, 3, -5, "#dff0ff", 3); box(3, 5, .1, 7, 3, 9.5, "#ffd9a0", 1.6); box(24, 26, .1, 0, -2, 9.7, "#c9cdd0", 1.25);
  // tall strips in a ring: a cylinder reflects twice its own angle, so these become its vertical streaks
  [[-150, 24, "#8a9096", 1], [-118, 26, "#ffffff", 4.6], [-88, 26, "#7b8187", .8], [-62, 14, "#fff4df", 4], [-40, 24, "#a9afb3", 1], [-12, 20, "#dfe4e6", 1.5], [14, 16, "#ffffff", 5], [40, 26, "#969ca1", .9], [68, 18, "#f1f4f6", 2.2], [96, 26, "#6d7278", .7], [124, 14, "#ffdcae", 2.6], [150, 24, "#80868c", .8]].forEach(([a, w, c, k]) => { const q = a * Math.PI / 180, m = new T.Mesh(new T.BoxGeometry(9 * w * Math.PI / 180, 24, .1), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(8.6 * Math.sin(q), -3, 8.6 * Math.cos(q)); m.rotation.y = q; s.add(m); });
  
  const p = new T.PMREMGenerator(R); return p.fromScene(s, .025).texture;
}
const ENV = envMap();
const quad = (frag, uniforms) => { const s = new T.Scene(), m = new T.ShaderMaterial({ uniforms, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "precision highp float;varying vec2 u;" + frag, depthTest: false, depthWrite: false, blending: T.NoBlending }); s.add(new T.Mesh(new T.PlaneGeometry(2, 2), m)); return { s, m }; };
const cam0 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const target = (w, h) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter });

const PAINT = `uniform sampler2D t,g;uniform vec2 px;uniform float rad,grain;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ // Kuwahara: keeps the calmest of 8 wedges, which leaves brush-like dabs with crisp edges
 vec2 q=u+(vec2(n(u/px/9.),n(u/px/9.+40.))-.5)*px*rad*.22;
 vec4 m[8];vec3 s[8];float w[8];for(int k=0;k<8;k++){m[k]=vec4(0);s[k]=vec3(0);w[k]=0.;}
 int R=int(rad);for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){vec2 d=vec2(x,y);float r=length(d);if(r>rad)continue;vec4 c=texture2D(t,q+d*px);float e=exp(-r*r/(rad*rad)*1.6);
  float a=(atan(d.y,d.x)+3.14159265)/.78539816;int k=int(mod(a,8.));if(r<.5){for(int j=0;j<8;j++){m[j]+=c*e;s[j]+=c.rgb*c.rgb*e;w[j]+=e;}}else{m[k]+=c*e;s[k]+=c.rgb*c.rgb*e;w[k]+=e;}}
 vec4 o=vec4(0);float W=0.;for(int k=0;k<8;k++){m[k]/=w[k];s[k]=abs(s[k]/w[k]-m[k].rgb*m[k].rgb);float v=(s[k].r+s[k].g+s[k].b);float a=1./pow(1.+420.*v,4.);o+=m[k]*a;W+=a;}
 gl_FragColor=o/W;}`;
const GRADE = `uniform sampler2D t;uniform vec2 px;uniform float line,seedv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float L(vec4 c){return dot(pow(max(c.rgb,0.),vec3(.45)),vec3(.3,.59,.11))+c.a*.8;}
void main(){vec4 c=texture2D(t,u);float a=clamp(c.a,0.,1.);vec3 k=a>.003?c.rgb/a:vec3(0);
 k=k*1.12;k=k*(1.+k*.18)/(1.+k*.62)*1.2; // soft shoulder
 k=pow(max(k,0.),vec3(1./2.2));float l=dot(k,vec3(.3,.59,.11));
 k=mix(vec3(l),k,1.22);k=mix(k,k*vec3(.93,.90,1.09)+vec3(.045,.025,.06),(1.-smoothstep(0.,.45,l))*.85);k+=vec3(.05,.028,-.02)*smoothstep(.55,1.,l);
 vec2 e=px*1.6;float gx=L(texture2D(t,u+vec2(e.x,0)))-L(texture2D(t,u-vec2(e.x,0))),gy=L(texture2D(t,u+vec2(0,e.y)))-L(texture2D(t,u-vec2(0,e.y)));
 float ed=smoothstep(.16,.62,length(vec2(gx,gy)))*line*(.55+.6*n(u/px/14.));k=mix(k,vec3(.30,.15,.10),ed); // broken brown pencil line
 float g=n(u/px/2.2)*.5+n(u/px/5.)*.5-.5;k*=1.+g*.085;
 gl_FragColor=vec4(clamp(k,0.,1.),a);}`;

export async function shoot(scene, cam, w, h, { samples = 72, rad = 7, line = .75, ss = 2, key = [-3.2, 4.6, 2.6], keyCol = "#ffe2b4", keyI = 3.1, domeCol = "#cfdcff", domeI = 1.5, span = 2.2, ground = .8 } = {}) {
  const W = w * ss, H = h * ss; seed = 77;
  scene.environment = ENV; scene.environmentIntensity = scene.userData.env ?? .42;
  const mk = (c, i) => { const l = new T.DirectionalLight(c, i); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: .1, far: 40 }); l.shadow.bias = -.0006; l.shadow.normalBias = .012; scene.add(l, l.target); return l; };
  const k = mk(keyCol, keyI), d = mk(domeCol, domeI);
  const A = target(W, H), B = target(W, H), one = target(W, H); one.depthBuffer = true;
  const add = quad("uniform sampler2D a,b;uniform float f;void main(){gl_FragColor=mix(texture2D(a,u),texture2D(b,u),f);}", { a: {}, b: {}, f: {} });
  let src = A, dst = B; const kd = new T.Vector3(...key).normalize();
  for (let i = 0; i < samples; i++) {
    k.position.copy(kd).add(new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(.34)).multiplyScalar(12);
    const y = .12 + rnd() * .88, t = rnd() * 6.283, r = Math.sqrt(1 - y * y); d.position.set(r * Math.cos(t), y, r * Math.sin(t)).multiplyScalar(12);
    cam.setViewOffset(W, H, rnd() - .5, rnd() - .5, W, H); cam.updateProjectionMatrix();
    R.setRenderTarget(one); R.clear(); R.render(scene, cam);
    add.m.uniforms.a.value = src.texture; add.m.uniforms.b.value = one.texture; add.m.uniforms.f.value = 1 / (i + 1);
    R.setRenderTarget(dst); R.render(add.s, cam0); [src, dst] = [dst, src];
  }
  cam.clearViewOffset(); const px = new T.Vector2(1 / W, 1 / H);
  const p = quad(PAINT, { t: { value: src.texture }, px: { value: px }, rad: { value: rad } }); R.setRenderTarget(dst); R.render(p.s, cam0);
  R.setRenderTarget(null); R.setPixelRatio(1); R.setSize(W, H, false);
  const g = quad(GRADE, { t: { value: dst.texture }, px: { value: px }, line: { value: line } }); g.m.uniforms.t.value = dst.texture; R.clear(); g.m.premultipliedAlpha = false;
  // the canvas is premultiplied, so write rgb*a
  g.m.fragmentShader = g.m.fragmentShader.replace("gl_FragColor=vec4(clamp(k,0.,1.),a)", "gl_FragColor=vec4(clamp(k,0.,1.)*a,a)"); g.m.needsUpdate = true; R.render(g.s, cam0);
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(R.domElement, 0, 0, w, h);
  [A, B, one].forEach((t) => t.dispose()); scene.remove(k, d, k.target, d.target); return c;
}
export const save = (c, name, q = .86) => new Promise((ok) => c.toBlob(async (b) => { await fetch("/save/" + name + ".webp", { method: "POST", body: b }); ok(b.size); }, "image/webp", q));
export const ELEV = 30 * Math.PI / 180;
export const ortho = (hw, hh, cy, el = ELEV) => { const c = new T.OrthographicCamera(-hw, hw, hh, -hh, .1, 40), d = 14; c.position.set(0, cy + d * Math.sin(el), d * Math.cos(el)); c.lookAt(0, cy, 0); return c; };

export async function icon(name, size = 240, o = {}) {
  const s = new T.Scene(); s.add(katori()); const f = buildFood(name); if (f) { f.scale.setScalar(.935); f.position.y = .33; s.add(f); }
  return shoot(s, ortho(1.16, 1.16, .32, 56 * Math.PI / 180), size, size, { rad: 6, ...o });
}
const EL = 24 * Math.PI / 180;
// Every dabba sprite shares one 2.5 x 2.5 frame centred just above the tier mouth, so they stack by offset alone.
const frame = () => ortho(1.25, 1.25, TH + .12, EL);
export async function part(kind, name, size = 600, o = {}) {
  const s = new T.Scene();
  if (kind === "tier") s.add(tier());
  if (kind === "lid") { const l = lid(); l.position.y = TH + .08; s.add(l); }
  if (kind === "fill") { const t = tier(); t.traverse((m) => { if (m.material) { m.material = m.material.clone(); m.material.colorWrite = false; } m.renderOrder = -1; }); s.add(t); const f = buildFood(name); f.scale.setScalar(.93); f.position.y = TH - .17; s.add(f); }
  return shoot(s, frame(), size, size, { rad: 7, ...o });
}
export const room = (slot, w, h, o) => { const { scene, cam, light } = kitchen(slot, w / h); return shoot(scene, cam, w, h, { rad: 8, line: .5, span: 8, ...light, ...o }); };
Object.assign(window, { part, room, T, icon, shoot, save, ortho, buildFood, FOOD_NAMES, tier, lid, katori, ELEV, sheet: async (names, size = 240, o) => { const el = document.querySelector("#o"); el.innerHTML = ""; for (const n of names) { try { const c = await icon(n, size, o); c.title = n; el.append(c); } catch (e) { el.append(n + ": " + e.message); } } return names.length; } });
window.READY = true;

const SLUG = (n) => n.toLowerCase().replace(/[^a-z]+/g, "-");
window.finals = async (what) => { window.LOG = []; const L = (n, b) => window.LOG.push(n + " " + Math.round(b / 1024));
  if (what === "icons") for (const n of [...FOOD_NAMES.filter((n) => n !== "roti"), "none"]) L(n, await save(await icon(n, 220, { samples: 56 }), "bowl-" + SLUG(n), .84));
  if (what === "fills") for (const n of FOOD_NAMES) L(n, await save(await part("fill", n, 560, { samples: 56 }), "fill-" + SLUG(n), .82));
  if (what === "steel") for (const n of ["tier", "lid"]) L(n, await save(await part(n, null, 560, { samples: 64 }), n, .88));
  if (what === "rooms") for (const s of ["breakfast", "lunch", "dinner", "night"]) { L(s, await save(await room(s, 1000, 1240, { samples: 48, ss: 1.6 }), "room-" + s, .8)); L(s, await save(await room(s, 1500, 1000, { samples: 48, ss: 1.4 }), "room-" + s + "-wide", .8)); }
  window.LOG.push("done " + what); };
