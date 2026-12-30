// Pictures of the 3D body: the muscles of a workout or an exercise lit up (home, workout screen), and the recovery map (end of this file).
// It is drawn once per set of muscles (three.js + lib/body3d.bin, after the page is on screen) and kept as an image in IndexedDB,
// so opening the app only has to show a picture. Until it exists, or without network the first time, the flat figure is shown.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).
const HERO_V = 3, HERO_LOW = ['qR', 'qO', 'qT', 'ham', 'add', 'gMax', 'gMed', 'gas', 'sol'];
const HERO_CAM = { up: [.435, .96], low: [-.37, 1.12], all: [-.07, 1.9] }; // centre height and visible height, in model units
const heroUrl = new Map(); const heroJobs = new Map(); let heroLast = Promise.resolve();

// A phone short of memory can take the 3D away in the middle of a drawing: the picture is then empty, and a kept one would stay empty forever.
// So a picture is looked at before it is kept or shown: enough of it has to be filled, and not all black
async function picOk(blob) {
  if (!blob?.size) return false; const im = new Image(), u = URL.createObjectURL(blob);
  try {
    await new Promise((ok, bad) => { im.onload = ok; im.onerror = bad; im.src = u; });
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 26; c.height = 40; x.drawImage(im, 0, 0, 26, 40); return pxOk(x.getImageData(0, 0, 26, 40).data);
  } catch (e) { return false; } finally { URL.revokeObjectURL(u); }
}
function pxOk(p) { let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 40 && p[i] + p[i + 1] + p[i + 2] > 60) n++; return n > p.length / 4 * .03; }
async function twice(draw, good) { for (let i = 0; i < 2; i++) { const r = await draw(); if (r && await good(r)) return r; await new Promise(ok => setTimeout(ok, 400)); } return null; }

function heroSpec(exs) {
  const on = {}; for (const e of exs) for (const [k, v] of Object.entries(exSubs(e.name) || {})) on[k] = Math.max(on[k] || 0, v);
  const main = SUB_KEYS.filter(k => on[k] === 1), low = main.filter(k => HERO_LOW.includes(k)).length / (main.length || 1);
  const only = (a, b) => main.filter(k => k in a && !(k in b)).length;
  return { main, help: SUB_KEYS.filter(k => on[k] && on[k] < 1), back: only(SUB_BACK, SUB_FRONT) > only(SUB_FRONT, SUB_BACK), cam: exs.length === 1 ? 'fit' : low >= .75 ? 'low' : low <= .3 ? 'up' : 'all' };
}
const heroKey = s => `fig${HERO_V}:${s.cam}${s.back ? 'b' : 'f'}:${s.main.join()}:${s.help.join()}`;
function heroHtml(exs, act = 'data-act="open3D" aria-label="Xem cơ thể 3D"') {
  const s = heroSpec(exs), key = heroKey(s), url = heroUrl.get(key);
  return `<button class="hero ${s.cam}" ${act} data-hero="${esc(JSON.stringify(s))}">${url ? `<img src="${url}" alt="">` : ''}</button>`;
}
const heroFlat = s => `<svg viewBox="10 0 180 396" class="hero-flat ${s.cam}"><g fill="#16191e">${subMir(SUB_OUT)}</g><g stroke="#08090b" stroke-width=".9">${Object.entries(s.back ? SUB_BACK : SUB_FRONT)
  .map(([k, d]) => `<g fill="${s.main.includes(k) ? '#3d82ff' : s.help.includes(k) ? '#234a8f' : '#262a32'}">${[d].flat().map(subMir).join('')}</g>`).join('')}</g></svg>`;

// called after every render: fills the pictures that are not there yet
/* ---------- small bodies in lists: the muscles of a workout or a group, cut out of the recovery picture ----------
   Each one is made once and kept in IndexedDB, so a list only shows pictures; the flat figure stands in until then. */
const FIG_CUT = { up: [.015, .5], low: [.44, .56], all: [0, 1], bust: [.1, .26], hip: [.36, .3] }, FIG_W = 312, FIG_H = 345, figUrl = new Map(), figJobs = new Map();
function figSpec(main, help = []) {
  if (main.length === 1 && !help.length) { // two small ones are cut off or lost in the usual picture: go closer
    if (main[0] === 'chestLow') return { m: main, h: ['chestMid', 'chestUp'], c: 'bust', b: 0 }; if (main[0] === 'gMed') return { m: main, h: ['gMax'], c: 'hip', b: 1 };
  }
  const low = main.filter(k => HERO_LOW.includes(k)).length / (main.length || 1), only = (a, b) => main.filter(k => k in a && !(k in b)).length;
  return { m: main, h: help, c: low >= .75 ? 'low' : low <= .3 ? 'up' : 'all', b: !main.includes('chestMid') && only(SUB_BACK, SUB_FRONT) > only(SUB_FRONT, SUB_BACK) ? 1 : 0 };
}
const figKey = s => `mini1:${s.c}${s.b}:${s.m.join()}:${s.h.join()}`;
const figOf = exs => { const s = heroSpec(exs); return figSpec(s.main, s.help); };
function figFlat(s) {
  const box = { up: '10.5 4 179 198', low: '0 174 200 222', all: '-79 0 358 396', bust: '53.5 40 93 103', hip: '46.5 142 107 119' }[s.c];
  return `<svg viewBox="${box}"><g fill="#16191e">${subMir(SUB_OUT)}</g>${Object.entries(s.b ? SUB_BACK : SUB_FRONT).map(([k, d]) => `<g fill="${s.m.includes(k) ? '#3d82ff' : s.h.includes(k) ? '#234a8f' : '#262a32'}">${[d].flat().map(subMir).join('')}</g>`).join('')}</svg>`;
}
// late: in a long list, leave the place empty instead of drawing hundreds of flat bodies
function figHtml(s, late) {
  const url = figUrl.get(figKey(s)); return `<span class="mf" data-fig="${esc(JSON.stringify(s))}" aria-hidden="true">${url ? `<img src="${url}" alt="">` : late ? '' : figFlat(s)}</span>`;
}
async function figDraw(s) {
  if (!recMaps) { recMapsJob ||= recLoad().then(m => { recMaps = m; recPaint(); }).catch(() => { recMapsJob = null; }); await recMapsJob; } if (!recMaps) return null;
  const a = document.createElement('canvas'), c = document.createElement('canvas'), x = c.getContext('2d'), [y, h] = FIG_CUT[s.c], sh = h * REC_H, sw = sh * FIG_W / FIG_H; a.width = REC_W; a.height = REC_H; c.width = FIG_W; c.height = FIG_H;
  a.getContext('2d').putImageData(recFill(k => recLut(s.m.includes(k) ? '#3d82ff' : s.h.includes(k) ? '#234a8f' : REC_GREY), null, s.b ? 'back' : 'front'), 0, 0);
  x.imageSmoothingQuality = 'high'; x.drawImage(a, (REC_W - sw) / 2, y * REC_H, sw, sh, 0, 0, FIG_W, FIG_H); return new Promise(ok => c.toBlob(ok, 'image/webp', .9));
}
function figFill() {
  for (const el of document.querySelectorAll('.mf')) { if (el.querySelector('img')) continue;
    const s = JSON.parse(el.dataset.fig), key = figKey(s);
    if (!figJobs.has(key)) figJobs.set(key, (async () => {
      let b = null; try { b = await kvGet(key); } catch (e) { /* private mode */ }
      if (b && !await picOk(b)) b = null;
      if (!b) { b = await (heroLast = heroLast.catch(() => {}).then(() => new Promise(r => setTimeout(r, 60))).then(() => figDraw(s)).then(async p => await picOk(p) ? p : null).catch(() => null)); if (b) kvPut(key, b); } // one at a time, after the big picture
      if (b) figUrl.set(key, URL.createObjectURL(b)); else figJobs.delete(key);
    })());
    figJobs.get(key).then(() => { if (!el.isConnected) return; if (figUrl.has(key)) el.innerHTML = `<img src="${figUrl.get(key)}" alt="">`; else if (!el.firstChild) el.innerHTML = figFlat(s); });
  }
}
function heroFill() { figFill(); if (typeof liveSync === 'function') liveSync(); document.querySelectorAll('.hero:empty').forEach(heroFillOne); window.fxHero?.(); coHome(); niuSettle(); }
const heroLive = el => typeof liveUp === 'function' && liveUp(el); // the living 3D body stands there (js/live.js)
async function heroFillOne(el) {
  if (heroLive(el) && lvState === 'on') return;
  const raw = el.dataset.hero, s = JSON.parse(raw), key = heroKey(s), put = html => { if (el.isConnected && el.dataset.hero === raw && !el.classList.contains('alive')) el.innerHTML = html; };
  const show = blob => { if (!heroUrl.has(key)) heroUrl.set(key, URL.createObjectURL(blob)); put(`<img class="in" src="${heroUrl.get(key)}" alt="">`); window.fxHero?.(); if (el.closest('.hm')) coHome(); if (el.closest('.su-b')) coSum(); };
  let blob = null; try { blob = await kvGet(key); } catch (e) { /* private mode */ }
  if (blob && await picOk(blob)) return show(blob);
  put(heroFlat(s));
  heroJobs.set(key, heroJobs.get(key) || (heroLast = heroLast.then(() => new Promise(r => setTimeout(r, 500))) // let the page and its animation finish first; one at a time
    .then(() => [...document.querySelectorAll('.hero')].some(x => !heroLive(x) && heroKey(JSON.parse(x.dataset.hero)) === key) ? twice(() => heroDraw(s), picOk) : null) // already on another exercise
    .then(b => { if (b) kvPut(key, b); return b; }).catch(() => null).finally(() => heroJobs.delete(key))));
  blob = await heroJobs.get(key);
  if (blob) show(blob); else if (el.isConnected) el.dataset.miss = 1;
}
function heroStage(T, g, W, H, back, turn, y, h) { // the lit scene shared by every picture
  const cv = document.createElement('canvas'), ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); ren.setSize(W, H, false);
  const scene = new T.Scene(), body = new T.Group(), geo = new T.BufferGeometry(), n = g.part.length, col = new Float32Array(n * 3);
  scene.add(new T.HemisphereLight(0xdfe8ff, 0x14161c, 1.3));
  for (const [c, i, x, y, z] of [[0xffffff, 2.6, 1.8, 2.2, 2.6], [0x6ea0ff, 3.2, -3, 1.2, -1.6], [0x6ea0ff, 2.4, 3, .6, -2]]) { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); }
  geo.setAttribute('position', new T.BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(g.nor, 3, true));
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(new T.BufferAttribute(g.idx, 1));
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide }), mesh = new T.Mesh(geo, mat); mesh.position.z = -.07;
  body.add(mesh); scene.add(body);
  const cam = new T.PerspectiveCamera(24, W / H, .1, 20), look = (back, y, h) => { body.rotation.y = back ? Math.PI + turn : -turn; cam.position.set(0, y, h / 2 / Math.tan(Math.PI / 15)); cam.lookAt(0, y, 0); };
  look(back, y, h);
  const paint = pal => { for (let i = 0; i < n; i++) { const c = pal[g.part[i]], k = .3 + .7 * g.shade[i] / 255; col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; } geo.attributes.color.needsUpdate = true; };
  return { cv, ren, scene, geo, mesh, cam, look, paint, off() { geo.dispose(); mat.dispose(); ren.dispose(); ren.forceContextLoss(); if (!m3) body3d = null; } }; // off: give the memory back
}
// one exercise: the lit muscles sit in the upper half of the picture, the number covers the lower part
function heroFit(g, main) {
  let a = 9, b = -9; for (let i = 0; i < g.part.length; i++) if (main.includes(g.subs[g.part[i]])) { const y = g.pos[i * 3 + 1]; if (y < a) a = y; if (y > b) b = y; }
  return a > b ? HERO_CAM.up : [Math.min(.435, (a + b) / 2 - .1), .96];
}
async function heroDraw(s) {
  const [T, g] = await Promise.all([import(THREE_URL), loadBody3D()]), st = heroStage(T, g, 780, 1200, s.back, .38, ...(s.cam === 'fit' ? heroFit(g, s.main) : HERO_CAM[s.cam]));
  st.paint(Array.from({ length: 40 }, (_, i) => { const k = g.subs[i]; return new T.Color(s.main.includes(k) ? '#3d82ff' : s.help.includes(k) ? '#2b477c' : k ? '#5a6475' : '#363d49'); }));
  st.ren.render(st.scene, st.cam);
  const blob = await new Promise(ok => st.cv.toBlob(ok, 'image/webp', .9)); // Safari gives PNG, also fine
  st.off();
  return blob;
}

/* ---------- recovery map ---------- */
// The body is drawn once per side in plain light grey, together with the muscle of every pixel.
// Colouring it for today, marking a muscle and finding the one under a finger then need no 3D at all.
const REC_W = 660, REC_H = 1320, REC_KEY = 'recmap1';
let recMaps = null, recMapsJob = null, recArgs = null;
async function recDraw() {
  const [T, g] = await Promise.all([import(THREE_URL), loadBody3D()]), st = heroStage(T, g, REC_W, REC_H, false, .2, -.04, 1.79), out = { subs: g.subs };
  st.paint(Array.from({ length: 40 }, () => new T.Color(.6, .6, .6)));
  const flat = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, vertexShader: 'in float part; flat out float p; void main(){ p = part; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'flat in float p; out vec4 c; void main(){ c = vec4((p + 1.) / 255., 0., 0., 1.); }' }), lit = st.mesh.material, rt = new T.WebGLRenderTarget(REC_W, REC_H);
  st.geo.setAttribute('part', new T.BufferAttribute(Float32Array.from(g.part), 1));
  for (const side of ['front', 'back']) {
    st.look(side === 'back', -.04, 1.79); st.mesh.material = lit; st.ren.setRenderTarget(null); st.ren.render(st.scene, st.cam);
    const img = await new Promise(ok => st.cv.toBlob(ok, 'image/webp', .92)), px = new Uint8Array(REC_W * REC_H * 4), id = new Uint8Array(REC_W * REC_H);
    st.mesh.material = flat; st.ren.setRenderTarget(rt); st.ren.clear(); st.ren.render(st.scene, st.cam); st.ren.readRenderTargetPixels(rt, 0, 0, REC_W, REC_H, px);
    for (let y = 0; y < REC_H; y++) for (let x = 0; x < REC_W; x++) id[y * REC_W + x] = px[((REC_H - 1 - y) * REC_W + x) * 4];
    out[side] = { img, id };
  }
  st.mesh.material = lit; rt.dispose(); flat.dispose(); st.off();
  return out;
}
async function recLoad() {
  let d = null; try { d = await kvGet(REC_KEY); } catch (e) { /* private mode */ }
  const good = async r => await picOk(r.front?.img) && await picOk(r.back?.img) && [r.front, r.back].every(m => m.id?.some(v => v));
  if (!d || !await good(d)) { d = await twice(recDraw, good); if (!d) throw new Error('no picture'); kvPut(REC_KEY, d); }
  const out = { subs: d.subs }, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = REC_W; c.height = REC_H;
  for (const side of ['front', 'back']) {
    const im = new Image(), u = URL.createObjectURL(d[side].img); im.src = u; await im.decode(); URL.revokeObjectURL(u);
    x.clearRect(0, 0, REC_W, REC_H); x.drawImage(im, 0, 0); out[side] = { px: x.getImageData(0, 0, REC_W, REC_H).data, id: d[side].id };
  }
  return out;
}
// the figure of the recovery page: the 3D picture, or the flat one until it is ready
function recBody(col, sel) {
  recArgs = { col: Object.fromEntries(SUB_KEYS.map(k => [k, col(k)])), sel };
  return recMaps ? `<canvas class="rc-cv" width="${REC_W}" height="${REC_H}" role="img" aria-label="${recSide === 'front' ? 'Mặt trước' : 'Mặt sau'} cơ thể"></canvas>` : subBody(col, sel);
}
// one table per colour: what each shade of the grey picture turns into
const recLuts = new Map(), REC_GREY = '#2b303a';
function recLut(c) {
  if (!recLuts.has(c)) { const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    recLuts.set(c, [1, 3, 5].map(i => { const m = lin(parseInt(c.slice(i, i + 2), 16)) / .6; return Uint8ClampedArray.from({ length: 256 }, (_, v) => { const l = lin(v) * m; return (l <= .0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - .055) * 255; }); })); }
  return recLuts.get(c);
}
// Paints the body: lut(muscle) gives its table. The pixels that are not empty are listed once, so this is fast enough to follow a finger
function recFill(lut, sel, side = recSide) {
  const m = recMaps[side], { px, id } = m;
  if (!m.at) { const at = []; m.img = new ImageData(REC_W, REC_H); for (let i = 0; i < id.length; i++) if (px[i * 4 + 3]) { at.push(i); m.img.data[i * 4 + 3] = px[i * 4 + 3]; } m.at = Uint32Array.from(at); }
  const o = m.img.data, at = m.at, pal = Array.from({ length: 256 }, (_, i) => { const k = i && recMaps.subs[i - 1]; return k && lut(k) || recLut(REC_GREY); }), r = pal.map(l => l[0]), g = pal.map(l => l[1]), b = pal.map(l => l[2]);
  for (let j = 0; j < at.length; j++) { const i = at[j], p = i * 4, t = id[i]; o[p] = r[t][px[p]]; o[p + 1] = g[t][px[p + 1]]; o[p + 2] = b[t][px[p + 2]]; }
  const me = recMaps.subs.indexOf(sel) + 1, E = 3;
  if (me) for (let j = 0; j < at.length; j++) { const i = at[j]; if (id[i] === me && (id[i - E] !== me || id[i + E] !== me || id[i - E * REC_W] !== me || id[i + E * REC_W] !== me)) o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = 255; }
  return m.img;
}
function recPaint() { // called after every render
  const fig = document.querySelector('.rc-fig'); if (!fig) return;
  if (!recMaps) { recMapsJob ||= recLoad().then(m => { recMaps = m; const s = document.querySelector('.rc-svg'); if (s) { s.outerHTML = recBody(k => recArgs.col[k], recArgs.sel); recPaint(); } }).catch(() => { recMapsJob = null; }); return; }
  if (fig.classList.contains('alive')) return; // the living body has the colours already (js/live.js)
  const cv = fig.querySelector('.rc-cv'); if (!cv) return;
  cv.getContext('2d').putImageData(recFill(k => recLut(recArgs.col[k] || REC_GREY), recArgs.sel), 0, 0);
  coRec(recScan(fig, cv, () => recFill(() => null)));
}
// the two small bodies of the exercise library: front and back side by side
function libPaint() {
  const box = document.querySelector('.lb'); if (!box) return;
  if (!recMaps) { recMapsJob ||= recLoad().then(m => { recMaps = m; recPaint(); }).catch(() => { recMapsJob = null; }); recMapsJob.then(() => { const b = document.querySelector('.lb'); if (recMaps && b?.querySelector('.ex-body')) { b.outerHTML = libBody(); libPaint(); } }); return; }
  const col = libCols(); box.querySelectorAll('.lb-cv').forEach(c => c.getContext('2d').putImageData(recFill(k => recLut(col[k]), libSub, c.dataset.side), 0, 0));
}
// the two bodies of the schedule check
function planPaint() {
  const box = document.querySelector('.plchk'); if (!box) return;
  if (!recMaps) { recMapsJob ||= recLoad().then(m => { recMaps = m; recPaint(); }).catch(() => { recMapsJob = null; }); recMapsJob.then(() => { const b = document.querySelector('.plchk'); if (recMaps && b?.querySelector('.ex-body')) { b.innerHTML = planBody(planSubs()); planPaint(); } }); return; }
  const n = planSubs(); box.querySelectorAll('canvas').forEach(c => c.getContext('2d').putImageData(recFill(k => recLut(subSetCol(n[k], SUBS[k][3])), null, c.dataset.side), 0, 0));
}
// muscle at a point of the picture (0–1), or the closest one nearby: some are only a few pixels wide
function recAt(u, v, side = recSide) {
  const { id } = recMaps[side], X = Math.round(u * REC_W), Y = Math.round(v * REC_H);
  for (const r of [0, 8, 16, 26, 38]) for (let a = 0; a < (r ? 12 : 1); a++) {
    const x = Math.round(X + r * Math.cos(a * Math.PI / 6)), y = Math.round(Y + r * Math.sin(a * Math.PI / 6)), k = x >= 0 && y >= 0 && x < REC_W && y < REC_H && id[y * REC_W + x] && recMaps.subs[id[y * REC_W + x] - 1];
    if (k && SUBS[k]) return k;
  }
  return null;
}
document.addEventListener('click', e => {
  const l = e.target.closest?.('.lb-cv'); if (l) { const b = l.getBoundingClientRect(), k = recAt((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height, l.dataset.side); if (k) A.libSub({ k: k === libSub ? '' : k }); return; }
  const c = e.target.closest?.('.rc-cv'); if (!c) return;
  const b = c.getBoundingClientRect(), k = recAt((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); if (k) { recSel = k === recSel ? null : k; render(); } // a second tap: back to the muscles that lack the most
});
// a picture that was fine can become unreadable later (iOS drops the file behind it): draw it again, once per picture
const heroRetry = new Set();
document.addEventListener('error', e => {
  const im = e.target, h = im.tagName === 'IMG' && im.closest('.hero[data-hero]'); if (!h) return;
  const s = JSON.parse(h.dataset.hero), key = heroKey(s); heroUrl.delete(key); h.innerHTML = ''; h.parentNode.querySelector(':scope>.co')?.remove();
  if (heroRetry.has(key)) { h.innerHTML = heroFlat(s); return; } heroRetry.add(key); kvPut(key, null).then(() => heroFillOne(h));
}, true);
