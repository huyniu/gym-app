// The 3D body alive during a workout: every finished set makes the worked muscles swell and fill with light, the camera flies to the next muscle,
// the muscle beats with the heart while resting, and the summary shows the whole body lit. It takes the place of the still picture (js/hero.js) on the
// home page (today's muscles lit, drag to turn), the workout screen, the rest screen, the summary and the recovery page (its colours, tap a muscle, drag to turn). One canvas is moved between them, so pressing Start flies from home to the first exercise. Without 3D, or on a phone that is too slow, the picture simply stays.
// A muscle is full when all its sets of the session are done. It draws only for a while after something happened, so the phone stays cool.
// Classic script loaded last: shares the global scope with the other js/*.js files.
const LIVE_AT = '.yr>.hero,#sheet:not([hidden]) .exl.on3>.hero,.wow-sum .su-b>.hero,.abot.full>.hero,.sg>.hero,.hm>.hero,.rc-fig';
let lv = null, lvState = '', lvLost = [], lvDrop = 0, lvTap = 0, lvFirst = true; // lvState: '' | 'load' | 'on' | 'bad'
const liveCan = () => S.settings.live !== false && lvState !== 'bad' && !(WOW_OFF && !window.liveForce) && !matchMedia('(prefers-reduced-motion: reduce)').matches && typeof DecompressionStream !== 'undefined';
// js/hero.js asks: does the living body stand here, so no still picture has to be drawn?
const liveUp = el => (lvState === 'on' || lvState === 'load') && liveCan() && el.matches(LIVE_AT) && !el.closest('.hm,.yr,.exl'); // these keep their picture: it is what they open with
const liveHost = () => { for (const q of LIVE_AT.split(',')) { const el = document.querySelector(q); if (el) return el; } return null; };

// how full every muscle is: [share of its sets done, 1 as main muscle or .4 as helper]
function liveLevels(exs, all) {
  const n = {}, d = {}, main = new Set();
  for (const e of exs) { const sets = workSets(e.sets), dn = all ? sets.length : sets.filter(s => s.done).length;
    for (const [k, v] of Object.entries(exSubs(e.name) || {})) { if (v === 1) main.add(k); n[k] = n[k] || [0, 0]; d[k] = d[k] || [0, 0]; const i = v === 1 ? 0 : 1; n[k][i] += sets.length; d[k][i] += dn; } }
  const out = {}; for (const k in n) { const i = main.has(k) ? 0 : 1; out[k] = [n[k][i] ? d[k][i] / n[k][i] : 0, i ? .4 : 1]; }
  return out;
}

// the main muscles of exercises with a new record: the same rule as the records of a finished workout
function liveGold(exs, prs) {
  const out = new Set(); for (const e of exs) { if (!workSets(e.sets).length || isCardio(e.name) || isTimed(e.name)) continue; let hit = prs?.includes(e.name);
    if (!prs) { const top = Math.max(0, ...workSets(e.sets).filter(s => s.done).map(s => num(s.w))), was = top ? bestOf(e.name).maxW : 0; hit = was > 0 && top > was; }
    if (hit) for (const [k, v] of Object.entries(exSubs(e.name) || {})) if (v === 1) out.add(k); }
  return out;
}

function liveStop(again, why) { if (why) liveStop.why = why; // give the 3D back; the still pictures return
  if (lv) { const o = lv; lv = null; cancelAnimationFrame(o.raf); try { o.off(); } catch (e) { /* already gone */ } }
  lvState = again || ''; clearTimeout(lvDrop);
  document.querySelectorAll('.alive').forEach(el => el.classList.remove('alive')); document.querySelectorAll('.su-b>.co.spin,.rc-fig>.co.spin,.lv-lines').forEach(e => e.remove());
  document.querySelectorAll(LIVE_AT).forEach(el => { if (el.matches('.hero') && !el.querySelector('img') && lvState !== 'load') { el.innerHTML = ''; heroFillOne(el); } });
  window.fxHero?.(); coSum(); coHome(); recPaint();
}
function liveGone() { // the phone took the 3D away: once more, at most twice in five minutes
  const now = Date.now(); lvLost = lvLost.filter(t => now - t < 3e5); lvLost.push(now); liveStop(lvLost.length > 2 ? 'bad' : '', 'lost');
  if (lvState === 'bad') return; const go = () => setTimeout(liveSync, 1200);
  document.hidden ? document.addEventListener('visibilitychange', go, { once: true }) : go();
}
async function liveStart() {
  lvState = 'load';
  try {
    const wait = ms => new Promise(r => setTimeout(r, ms)), home = () => liveHost()?.closest('.hm'); await wait(350); // the page and its animation first
    if (home()) { // the app just opened: picture, its light and the first taps go first
      for (let i = 0; i < 40 && home() && !document.querySelector('.hm>.hero img'); i++) await wait(200);
      const t = Date.now() + (lvFirst ? 1700 : 300); while (home() && (Date.now() < t || Date.now() - lvTap < 700)) await wait(100);
    }
    if (liveHost()?.matches('.rc-fig')) { await wait(500); for (let i = 0; i < 12 && document.querySelector('.rc-gr'); i++) await wait(150); } // the scan line first
    lvFirst = false; if (lvState !== 'load') return; if (!liveHost() || m3) { lvState = ''; return; }
    const [T, g] = await Promise.all([import(THREE_URL), loadBody3D()]); if (lvState !== 'load') return;
    if (!liveHost() || m3) { lvState = ''; return; }
    lv = liveBuild(T, g); lvState = 'on'; yearVideo(); liveSync(); if (!lv) return; if (!lv.ok()) return liveGone(); lv.cv.animate?.([{ opacity: 0 }, { opacity: 1 }], 450);
  } catch (e) { lv = null; liveStop('bad', String(e?.stack || e)); }
}
// called after every render, before the still pictures are filled in
function liveSync() {
  const el = liveHost(); if (m3) return; // the large 3D body is open
  if (!el || !liveCan()) { if (lv && !lvDrop) lvDrop = setTimeout(() => { lvDrop = 0; if (!liveHost()) liveStop(); }, 9e3); if (lvState === 'on' && !liveCan()) liveStop(); return; }
  clearTimeout(lvDrop); lvDrop = 0;
  if (lvState === 'on') lv.at(el); else if (!lvState) liveStart();
}

const liveTint = f => lv?.paint(f);

function liveBuild(T, g) {
  const cv = document.createElement('canvas'), n = g.part.length, V3 = T.Vector3; cv.className = 'lv-cv';
  const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); let ratio = Math.min(2, devicePixelRatio); ren.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 20);
  scene.add(new T.HemisphereLight(0xcfdcff, 0x0c0e13, .8)); for (const [c, i, x, y, z] of [[0xffffff, 2.3, 1.4, 2.4, 2.6], [0x5f95ff, 4.4, -3, 1.4, -2], [0x5f95ff, 3.2, 3, .8, -2.2]]) { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); }
  // for every point: which muscle, how far up in it (the fill), how close to its middle (the swelling); left and right apart
  const box = {}, id = i => g.part[i] * 2 + (g.pos[i * 3] > 0 ? 1 : 0), P = {}; g.subs.forEach((k, i) => { if (k) P[k] = i; });
  for (let i = 0; i < n; i++) { const b = box[id(i)] ||= { a: [9, 9, 9], b: [-9, -9, -9] }; for (let c = 0; c < 3; c++) { const v = g.pos[i * 3 + c]; if (v < b.a[c]) b.a[c] = v; if (v > b.b[c]) b.b[c] = v; } }
  const aB = new Float32Array(n), aH = new Float32Array(n), aP = new Float32Array(n), aS = new Float32Array(n);
  for (let i = 0; i < n; i++) { const b = box[id(i)]; let d = 0; for (let c = 0; c < 3; c++) { const e = (b.b[c] - b.a[c]) / 2 + 1e-4; d += ((g.pos[i * 3 + c] - (b.a[c] + b.b[c]) / 2) / e) ** 2; } aB[i] = Math.max(0, 1 - d / 1.5); aH[i] = (g.pos[i * 3 + 1] - b.a[1]) / (b.b[1] - b.a[1] + 1e-4); aP[i] = g.part[i]; aS[i] = .3 + .7 * g.shade[i] / 255; }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(g.nor, 3, true)); for (const [k, v] of Object.entries({ aB, aH, aP, aS })) geo.setAttribute(k, new T.BufferAttribute(v, 1)); geo.setIndex(new T.BufferAttribute(g.idx, 1));
  const arr = () => new Float32Array(40), U = { uL: { value: arr() }, uP: { value: arr() }, uE: { value: arr() }, uA: { value: arr() }, uG: { value: arr().fill(1) }, uO: { value: arr() }, uT: { value: 0 }, uC: { value: new V3() }, uR: { value: 9 }, uW: { value: 0 } };
  const pA = new Float32Array(160), pB = new Float32Array(160), pQ = new Float32Array(160), UP = { pA: { value: pA }, pB: { value: pB }, pQ: { value: pQ }, uT: U.uT, uC: U.uC, uR: U.uR, uW: U.uW }, Q = new Float32Array(160); // pQ: a colour of its own per muscle (recovery), Q: where it is going
  const pack = () => { for (let i = 0, j = 0; i < 40; i++, j += 4) { pA[j] = U.uL.value[i]; pA[j + 1] = U.uP.value[i]; pA[j + 2] = U.uE.value[i]; pA[j + 3] = U.uA.value[i]; pB[j] = U.uG.value[i]; pB[j + 1] = U.uO.value[i]; } };
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .42, side: T.DoubleSide });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, UP);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB,aH,aP,aS; uniform vec4 pA[40],pB[40],pQ[40]; varying vec4 vQ; varying float vH,vL,vE,vS,vK,vA,vG,vR; varying vec3 vO;')
      .replace('#include <begin_vertex>', 'int k=int(aP+.5); vH=aH; vL=pA[k].x; vE=pA[k].z; vA=pA[k].w; vG=pB[k].x; vR=pB[k].y; vQ=pQ[k]; vS=aS; vK=(k>=34)?1.:0.; vO=position; vec3 transformed=position+normalize(normal)*aB*pA[k].y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT,uR,uW; uniform vec3 uC; varying vec4 vQ; varying float vH,vL,vE,vS,vK,vA,vG,vR; varying vec3 vO;')
      .replace('#include <color_fragment>', `float ln=vL*1.12-.06+.018*sin(vO.x*70.+uT*3.)+.012*sin(vO.z*90.-uT*2.2); float fi=vL<.004?0.:smoothstep(ln+.02,ln-.02,vH), edge=(vL<.004||vL>.99)?0.:exp(-pow((vH-ln)*22.,2.));
        vec3 sk=mix(vec3(.105,.12,.15),vec3(.045,.05,.062),vK); sk=mix(sk,vec3(.055,.19,.6),vA)*vS; diffuseColor.rgb=mix(sk,mix(mix(vec3(.05,.1,.24),vec3(.035,.17,.8)*1.1,vG),vec3(.8,.4,.045),vR)*vS*vS,fi); diffuseColor.rgb=mix(diffuseColor.rgb,vQ.rgb*vS*.62,vQ.a);`)
      .replace('#include <emissivemap_fragment>', `float d=distance(vO,uC), w=exp(-pow((d-uR)*34.,2.))*uW, fr=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),1.6), st=.86+.14*sin((vO.x*1.3+vO.y*.55+vO.z)*260.);
        totalEmissiveRadiance+=vQ.rgb*vQ.a*vS*vS*(.1+vE*(.35+1.6*fr)); totalEmissiveRadiance+=mix(vec3(.03,.17,.85),vec3(.75,.36,.03),vR)*vS*vS*fi*vE*vG*(.3+1.9*fr)*st + mix(vec3(.3,.55,1.),vec3(1.,.72,.3),vR)*edge*(.3+vE)*vG*vS + vec3(.12,.36,1.)*w*vS;`);
  };
  const mesh = new T.Mesh(geo, mat), body = new T.Group(); mesh.position.z = -.07; mesh.frustumCulled = false; body.add(mesh); scene.add(body);
  cv.addEventListener('webglcontextlost', () => { if (lv && lv.cv === cv) setTimeout(() => { if (lv?.cv === cv) liveGone(); }, 60); });

  const L = arr(), Lg = arr(), pump = arr(), heat = arr(), act = arr(), O = arr(), v = { full: 0, cy: 0, a: -2.4 }, goal = { y: 0, h: 1, a: 0 };
  let host = null, W = 0, H = 0, top = 0, low = 0, mode = '', ex = '', sumW = null, wave = 9, waveE = 0, spin = 0, drag = 0, vel = 0, px = null, holdT = 0, holdEx = null, until = 0, fast = 0, t0 = 0, ph = 0, resting = 0, lines = null, raf = 0, slow = 0, seen = 0, fresh = true, key = '', pic = null, snap = 0, sway = 0, dragT = 0, moved0 = 0, late = false, filming = false, turned = false, side = '', said = '', page = null;
  const step = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)), wrap = (a, b) => b + Math.round((a - b) / 6.2832) * 6.2832;
  // where the camera looks for one exercise: the middle of its main muscles, from the side where they show
  function aim(name, sub) {
    const s = sub ? { main: [sub], back: !(sub in SUB_FRONT) } : name ? heroSpec([{ name }]) : { main: [] }; let a = 9, b = -9;
    for (const k of s.main) for (const q of [0, 1]) { const x = box[P[k] * 2 + q]; if (x) { a = Math.min(a, x.a[1]); b = Math.max(b, x.b[1]); } }
    if (a > b) return { y: -.05, h: 2.1, a: -.45 };
    const side = s.main.every(k => ['sideDelt', 'obl', 'gMed'].includes(k)); return { y: (a + b) / 2, h: Math.max(.42, Math.min(1.1, (b - a) * 1.45)), a: s.back ? Math.PI - .42 : side ? -.95 : -.5 };
  }
  function lookAt(name) { const t = aim(name); Object.assign(goal, t, { a: wrap(v.a, t.a) }); for (let i = 0; i < 40; i++) act[i] = 0; for (const [k, x] of Object.entries(exSubs(name) || {})) if (P[k] != null) act[P[k]] = x === 1 ? 1 : .35; }
  const lift = (keys, h) => { for (const k of keys) if (P[k] != null) heat[P[k]] = Math.max(heat[P[k]], h); };
  function hit(name) { // a set was just finished
    const s = heroSpec([{ name }]), b = box[P[s.main[0]] * 2 + 1]; lift(s.main, 1); lift(s.help, .45);
    if (b) { U.uC.value.set(...b.a.map((x, c) => (x + b.b[c]) / 2)); wave = 0; waveE = 1; }
    holdEx = name; holdT = performance.now() + 3400; ph = 0; lookAt(name); wake(6e3, 4200);
  }
  function wake(ms, quick = 0) { const now = performance.now(); until = Math.max(until, now + ms); fast = Math.max(fast, now + quick); if (!raf) { t0 = now; raf = requestAnimationFrame(loop); } }
  function measure() {
    const h0 = H; W = host.clientWidth; H = host.clientHeight; if (!W || !H) return false;
    if (h0 && v.full) { const f = v.full * H / h0; v.cy += (v.full - f) / 2; v.full = f; } // the body keeps its place and size when the canvas moves to another page
    if (mode === 'home') { const z = Math.max(W / 780, H / 1200), t = parseFloat(getComputedStyle(host).getPropertyValue('--sat')) || 0; pic = { k: H / 1200 / z, o: (t + 600 * z - H / 2) / 1200 / z }; } else pic = mode === 'rec' ? { k: 1, o: 0 } : null; // exactly where the still picture stands
    const r = host.getBoundingClientRect(), num = mode === 'sum' || mode === 'year' || mode === 'demo' || pic ? null : host.parentNode.querySelector('.sg-w,#abRest')?.getBoundingClientRect(); // the muscle stands between the top bar and the number
    top = mode === 'sum' || mode === 'demo' ? 12 : Math.min(76, H * .13); low = num && num.left < r.right - 20 && num.top > r.top + H * .3 ? Math.min(H, num.top - r.top) : H * (mode === 'sum' ? .9 : mode === 'year' ? .94 : 1);
    ren.setPixelRatio(ratio); ren.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); return true;
  }
  function levels(exs, all) { const l = liveLevels(exs, all); for (let i = 0; i < 40; i++) L[i] = 0; for (const k in l) if (P[k] != null) { L[P[k]] = l[k][0] ** .7; /* the first sets show more; full is still full */ Lg[P[k]] = l[k][1]; } if (fresh) { U.uL.value.set(L); fresh = false; } }
  const gold = set => { for (let i = 0; i < 40; i++) O[i] = 0; for (const k of set) if (P[k] != null) O[P[k]] = 1; };
  function sumLines(w) {
    host.parentNode.querySelectorAll('.co').forEach(e => e.remove()); const c = {}, gold = new Set();
    for (const e of w.exercises) for (const [k, x] of Object.entries(exSubs(e.name) || {})) if (x === 1) { c[k] = (c[k] || 0) + workSets(e.sets).length; if ((w.prs || []).includes(e.name)) gold.add(k); }
    lines = coSpin(host.parentNode); lines.set(Object.keys(c).filter(k => c[k] && CO_PT[k]).sort((a, b) => gold.has(b) - gold.has(a) || c[b] - c[a]).slice(0, 8).map(k => ({ k, num: subNum(c[k]), of: ' hiệp', col: gold.has(k) ? '#f2b544' : '#8fb8ff' })));
  }
  function at(el) {
    if (filming) return;
    const sum = !!el.closest('.wow'), moved = el !== host || cv.parentNode !== el, was = mode; mode = sum ? 'sum' : el.closest('.yr') ? 'year' : el.closest('.exl') ? 'demo' : el.matches('.rc-fig') ? 'rec' : el.closest('.hm') ? 'home' : el.closest('.abot') ? 'rest' : 'set'; const old = host; host = el;
    if (moved) { cv.getAnimations?.().forEach(a => a.finish()); old?.classList.remove('alive'); el.append(cv); el.classList.add('alive'); el.querySelector('.hero-flat')?.remove(); lines = null; v.a += drag; drag = vel = 0; if (!measure()) return; }
    resting = mode === 'rest' ? restEnd - restTotal * 1000 : 0;
    if (mode !== 'home') key = ''; if (mode !== 'home' && mode !== 'rec') sway = 0; if (mode !== 'rec') { side = said = ''; turned = false; for (let j = 3; j < 160; j += 4) Q[j] = 0; }
    if (mode !== 'year') page = null;
    if (mode === 'home') home(el, moved, was); else if (mode === 'rec') rec(el, moved, was); else if (mode === 'year') year(); else if (mode === 'demo') demo(el.parentNode.dataset.ex, moved);
    else if (sum) { const w = el.closest('.wow').sumW; if (!w) return;
      if (w !== sumW || moved) { const end = w === S.workouts[0] && Date.now() - w.endedAt < 2e4; sumW = w; levels(w.exercises, true); gold(liveGold(w.exercises, w.prs || [])); act.fill(0); const s = heroSpec(w.exercises), c = s.cam === 'up' ? [.34, .98] : s.cam === 'low' ? [-.4, 1.2] : [-.05, 1.95];
        Object.assign(goal, { y: c[0], h: c[1], a: wrap(v.a, s.back ? Math.PI - .4 : -.4) }); holdT = 0; drag = vel = 0; spin = 6.2832; if (!was || !end) { snap = 1.25; v.a = goal.a - 1.2; }
        if (end) { lift(Object.keys(P).filter(k => L[P[k]] > 0), .9); U.uC.value.set(0, .3, .05); wave = -.5; waveE = 2.2; } sumLines(w); wake(25e3, 3500); } }
    else if (S.active) {
      sumW = null; spin = 0; levels(S.active.exercises); gold(liveGold(S.active.exercises)); const { i } = openPos(), nm = S.active.exercises[i]?.name || ''; if (nm !== ex && ex && holdT < performance.now()) wake(5e3, 2600);
      ex = nm; if (performance.now() > holdT) lookAt(ex); wake(mode === 'rest' ? Math.max(5e3, 45e3 - (Date.now() - resting)) : 7e3, moved ? 1500 : 500);
    }
    if (moved) draw(0);
  }
  function home(el, moved, was) { // today's muscles lit, as on the picture; another day of the week changes the light and turns the body
    O.fill(0); const s = JSON.parse(el.dataset.hero), k = el.dataset.hero, c = HERO_CAM[s.cam] || heroFit(g, s.main), first = !v.full, now = k !== key; sumW = null; ex = ''; holdT = 0; spin = 0;
    if (now) { key = k; act.fill(0); L.fill(0); for (const [q, x] of [[s.help, .4], [s.main, 1]]) for (const m of q) if (P[m] != null) { L[P[m]] = 1; Lg[P[m]] = x; } if (fresh) { U.uL.value.set(L); fresh = false; }
      const a = s.back ? Math.PI + .38 : -.38; Object.assign(goal, { y: c[0], h: c[1], a: wrap(v.a, a) }); if (first) { snap = 1; v.a = goal.a; } else if (was === 'home') lift(s.main, .7); sway = 0; }
    if (moved || now) homeLines(el); wake(now ? 16e3 : 3e3, now && !first ? 2600 : 0);
  }
  function year() { // a page of the year (js/year.js): yearNow() says which muscles are lit and where the camera goes
    const o = yearNow(); if (!o) return; const first = !v.full, now = o.id !== page; sumW = null; ex = ''; holdT = 0; act.fill(0); fresh = false;
    for (let i = 0; i < 40; i++) { const x = o.lit[g.subs[i]] || 0; if (x > L[i] + .004) heat[i] = Math.max(heat[i], now ? .8 : .35); L[i] = x; Lg[i] = 1; } gold(o.gold || []);
    if (now) { page = o.id; const t = o.cam || aim(o.ex, o.sub); Object.assign(goal, t, { a: wrap(v.a, t.a) }); if (first) { snap = 1.3; v.a = goal.a - 1; } spin = o.spin ? 6.2832 : 0; U.uC.value.set(0, t.y, .05); wave = -.1; waveE = 1.6; }
    wake(9e3, 9e3);
  }
  function demo(name, moved) { // the page of an exercise: its muscles work in the rhythm of a rep
    sumW = null; ex = ''; holdT = 0; spin = 0; fresh = false; O.fill(0); lookAt(name); act.fill(0); L.fill(0); for (const [k, x] of Object.entries(exSubs(name) || {})) if (P[k] != null) { L[P[k]] = 1; Lg[P[k]] = x === 1 ? 1 : .1; }
    if (moved) sway = 0; wake(40e3, 1500);
  }
  const tint = (k, a, b, f = 0) => { if (P[k] == null) return; const c = new T.Color(a); if (f) c.lerp(new T.Color(b), f); Q.set([c.r, c.g, c.b, 1], P[k] * 4); };
  function rec(el, moved, was) { // the recovery page: every muscle in the colour of its state, the one that was tapped beats
    if (!recArgs) return; const first = !v.full; sumW = null; ex = ''; holdT = 0; spin = 0; L.fill(0); act.fill(0); O.fill(0); fresh = false; Object.assign(goal, { y: -.04, h: 1.79 });
    for (const k of SUB_KEYS) tint(k, recArgs.col[k]); if (first || was !== 'rec' && moved && was === '') pQ.set(Q); if (recArgs.sel) act[P[recArgs.sel]] = 1;
    const come = side !== recSide; if (come) { side = recSide; v.a += drag; drag = vel = 0; turned = false; goal.a = wrap(v.a, recSide === 'back' ? Math.PI + .2 : -.2); if (first) { snap = 1; v.a = goal.a; } sway = 0; }
    const it = coItems(SUB_KEYS.filter(k => CO_PT[k]), recSel, 12), now = it.map(q => q.k + q.num).join(); if (moved || now !== said) { said = now; el.querySelectorAll(':scope>.co').forEach(e => e.remove()); lines = coSpin(el); lines.set(it); }
    wake(come || now ? 9e3 : 3e3, come && !first ? 2600 : 900);
  }
  function recTurned() { // turned by hand past the side: the button and the first muscle follow
    turned = false; goal.a = v.a = v.a + drag; drag = 0; sway = 0; const s = Math.cos(v.a) >= 0 ? 'front' : 'back'; if (s !== recSide) { side = recSide = s; render(); }
  }
  function pick(e) {
    const r = cv.getBoundingClientRect(), ray = new T.Raycaster();
    for (const [dx, dy] of [[0, 0], [0, -9], [0, 9], [-9, 0], [9, 0]]) { ray.setFromCamera(new T.Vector2((e.clientX + dx - r.left) / r.width * 2 - 1, 1 - (e.clientY + dy - r.top) / r.height * 2), cam); const h = ray.intersectObject(mesh)[0], k = h && g.subs[g.part[h.face.a]]; if (k && SUBS[k]) { recSel = k === recSel ? null : k; render(); return; } }
  }
  function homeLines(el) {
    const hm = el.parentNode; hm.querySelectorAll(':scope>.co,:scope>.lv-lines').forEach(e => e.remove()); const c = {};
    for (const e of homeInfo().exs) for (const [k, x] of Object.entries(exSubs(e.name) || {})) if (x === 1) c[k] = (c[k] || 0) + (+e.sets || 0);
    const b = document.createElement('div'); b.className = 'lv-lines'; b.style.cssText = `left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${W}px;height:${H}px`; el.after(b); lines = coSpin(b);
    lines.set(Object.keys(c).filter(k => c[k] && CO_PT[k]).sort((a, b) => c[b] - c[a]).slice(0, 8).map(k => ({ k, num: subNum(c[k]), of: ' hiệp', col: '#8fb8ff' })));
  }
  function draw(dt) {
    const s = performance.now() / 1000, now = performance.now(), calm = Math.max(0, Math.min(1, (until - now) / 1500)); // the movement fades before the picture stops
    const pr = O.some((x, i) => x > U.uO.value[i] + .5) && document.querySelector('.wow-pr'); // the record page covers the body: turn gold when it is gone
    if (pr) { late = true; holdT = Math.max(holdT, now + 2600); until = Math.max(until, now + 5e3); } else if (late) { late = false; ph = 0; for (let i = 0; i < 40; i++) if (O[i]) heat[i] = 1; wave = 0; waveE = 1.2; fast = now + 3000; }
    if (!pr) for (let i = 0; i < 40; i++) U.uO.value[i] = step(U.uO.value[i], O[i], 2.4, dt);
    if (holdT && now > holdT && mode !== 'sum') { if (!$('#sheet').hidden) holdT = now + 900; else { holdT = 0; const was = holdEx; holdEx = null; lookAt(ex); if (was !== ex) { fast = now + 2600; until = Math.max(until, now + 4e3); } } }
    if (spin && px == null) { const q = Math.min(spin, dt * (mode === 'year' ? 1 : .3)); goal.a += q; spin -= q; } // one whole turn, back to where it began
    if (px == null) { drag += vel; vel *= Math.exp(-3 * dt); }
    if (mode === 'rec') { sway += dt; if (turned && px == null && Math.abs(vel) < .002) recTurned(); }
    if (mode === 'home' || mode === 'demo') { sway += dt; if (px == null && now > dragT) drag = step(drag, Math.round(drag / 6.2832) * 6.2832, 1.6, dt); }
    v.a = step(v.a, goal.a + (mode === 'home' || mode === 'demo' ? Math.sin(sway * .55) * .3 * calm : mode === 'rec' && !turned ? Math.sin(sway * .55) * .16 * calm : 0), 2.6, dt);
    const gone = resting ? (Date.now() - resting) / 1000 : 0; ph += dt * (resting ? 15 - 7 * Math.min(1, gone / 50) : 5.5); // the heart slows down while resting
    const beat = Math.pow(Math.max(0, Math.sin(ph)), 6) * calm * (resting ? 1 : .35);
    const rep = mode === 'demo' ? (.5 - .5 * Math.cos(s * 2.1)) ** 1.5 * Math.min(1, calm * 2) : 0, big = mode === 'sum' || mode === 'year' && goal.h > 1.5; // big: the whole body stands free
    for (let i = 0; i < 40; i++) { heat[i] *= Math.exp(-(resting ? .3 : .7) * dt); U.uL.value[i] = step(U.uL.value[i], L[i], 3.2, dt); U.uA.value[i] = step(U.uA.value[i], act[i], 4, dt); U.uG.value[i] = Lg[i] || 1; const on = L[i] > 0 ? 1 : 0;
      pump[i] = step(pump[i], L[i] * .009 * (Lg[i] || 0) + heat[i] * .02 * on + rep * .011 * L[i] * (Lg[i] || 0) + (act[i] === 1 || pic && L[i] && Lg[i] === 1 ? beat * .0045 : 0), 9, dt); U.uE.value[i] = step(U.uE.value[i], on * (.2 + heat[i] * 1.5 + (resting && act[i] === 1 ? beat * .6 : 0) + (sumW || mode === 'year' ? .25 : mode === 'demo' ? rep * .9 : pic ? .12 + beat * .5 : 0)), 8, dt); }
    { const q = 1 - Math.exp(-(twRun ? 14 : 6) * dt); for (let j = 0; j < 160; j++) pQ[j] += (Q[j] - pQ[j]) * q; }
    if (mode === 'rec') for (let i = 0; i < 40; i++) { U.uA.value[i] = 0; U.uE.value[i] = step(U.uE.value[i], act[i] ? .55 + beat * 1.6 : 0, 8, dt); }
    U.uP.value.set(pump); U.uT.value = s; wave += dt * 1.25; waveE *= Math.exp(-1.9 * dt); U.uR.value = wave; U.uW.value = waveE * 1.5;
    const free = Math.max(120, low - top); let full, cy; // where the camera should be; it glides there
    if (pic) { full = goal.h * pic.k; cy = goal.y + pic.o * goal.h; }
    else { full = Math.max(big ? goal.h * H / free : Math.min(goal.h * H / free, Math.max(1.12, goal.h * 1.1)), (big ? .62 : .45) / cam.aspect * (H / free > 1.2 ? 1 : .9)); cy = goal.y - (H / 2 - (top + low) / 2) / H * full; }
    if (!v.full && !snap) snap = 1.5; if (snap) { v.full = full * snap; v.cy = cy; snap = 0; } v.full = step(v.full, full, 2.6, dt); v.cy = step(v.cy, cy, 2.6, dt); full = v.full; cy = v.cy;
    cam.position.set(0, cy + Math.sin(s * .7) * .004 * calm, full / 2 / Math.tan(Math.PI / 15)); cam.lookAt(0, cam.position.y, 0); body.rotation.y = v.a + drag;
    host.style.setProperty('--lg', (.1 + Math.min(1, Math.max(...heat)) * .5 + beat * .08).toFixed(3)); host.style.setProperty('--ly', ((top + low) / 2 / H * 100).toFixed(1) + '%');
    pack(); ren.render(scene, cam); if (mode !== 'year' && mode !== 'demo') lines?.tick({ turn: body.rotation.y, tilt: 0, y: cam.position.y, dist: cam.position.z, W, H, lo: mode === 'rec' ? Math.min(118, H * .3) : pic ? 96 : 70, hi: mode === 'rec' ? Math.max(Math.min(118, H * .3), H - (H > 330 ? 200 : 160)) : pic ? H * .6 : H * .7, low: mode === 'rec' ? H * .76 : 0 /* the numbers stay above the legend, the muscles they point at may be lower */ }, mode === 'rec' && H > 330 ? 3 : 2);
  }
  function loop(t) {
    raf = 0; if (!lv || lv.cv !== cv || filming) return; if (!cv.isConnected) { host = null; liveSync(); return; }
    if (document.hidden || t > until && px == null) return; raf = requestAnimationFrame(loop); if (document.getElementById('m3d')) { t0 = t; return; }
    const gap = t - t0; if (t > fast && px == null && gap < 30) return; t0 = t;
    if (t < fast && seen < 60 && gap < 250) { seen++; if (gap > 34) slow++; if (seen === 60 && slow > 30) { if (ratio > 1.25) { ratio = 1.25; seen = slow = 0; measure(); } else if (gap > 90) { if (!window.liveForce) { setTimeout(() => liveStop('bad', 'slow')); return; } } } } // an older phone: fewer pixels first, then the still picture
    draw(Math.min(.05, gap / 1000));
  }
  const down = e => { if (!e.target.closest?.(mode === 'home' ? '.hm>.hero' : mode === 'demo' ? '.exl>.hero' : mode === 'sum' ? '.su-b' : mode === 'rec' ? '.rc-fig>.lv-cv' : '#none')) return; px = e.clientX; vel = moved0 = 0; wake(9e3, 9e3); }, move = e => { if (px == null) return; vel = (e.clientX - px) * .008; moved0 += Math.abs(e.clientX - px); drag += vel; px = e.clientX; }, up = () => { if (px != null) { px = null; dragT = performance.now() + 2500; if (mode === 'rec' && moved0 > 8) turned = true; wake(9e3, 1500); } }, click = e => { if (moved0 > 8 && e.target.closest?.('.hm>.hero')) { e.stopPropagation(); e.preventDefault(); } if (mode === 'rec' && moved0 <= 8 && e.target === cv) pick(e); moved0 = 0; }; // turning the body is not a tap
  const size = () => { if (!filming && host && cv.isConnected && measure()) { draw(0); wake(600, 600); } }, back = () => { if (!filming && !document.hidden && cv.isConnected) { draw(0); wake(4e3); } };
  document.addEventListener('pointerdown', down); document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up); document.addEventListener('click', click, true); addEventListener('resize', size); document.addEventListener('visibilitychange', back);
  const film = { // js/film.js: the body of a workout, drawn picture by picture
    on(w, FW, FH) { filming = true; film.w = w.year ? w : null; if (w.year) { L.fill(0); Lg.fill(1); O.fill(0); } else { levels(w.exercises, true); gold(liveGold(w.exercises, w.prs || [])); } const s = w.year ? { cam: 'all' } : heroSpec(w.exercises); film.c = s.cam === 'up' ? [.3, 1.12] : s.cam === 'low' ? [-.42, 1.22] : [-.06, 1.95]; film.a = s.back ? Math.PI - .4 : -.4; ren.setPixelRatio(1); ren.setSize(FW, FH, false); cam.aspect = FW / FH; cam.updateProjectionMatrix(); },
    draw(sec, len) { const e = 1 - Math.pow(1 - Math.min(1, sec / 2.4), 3), z = 1 + .22 * (1 - e), beat = Math.pow(Math.max(0, Math.sin(sec * 4.2)), 6);
      const y = film.w; if (y) { const l = y.fill(sec); for (let i = 0; i < 40; i++) L[i] = l[g.subs[i]] || 0; gold(y.gold(sec) || []); }
      for (let i = 0; i < 40; i++) { U.uL.value[i] = L[i] * (y ? 1 : e); U.uA.value[i] = 0; U.uG.value[i] = Lg[i] || 1; U.uO.value[i] = O[i]; U.uP.value[i] = L[i] ? (.009 + beat * .005) * (Lg[i] || 0) * e : 0; U.uE.value[i] = L[i] ? .5 + (1 - e) * 1.2 + beat * .3 : 0; }
      U.uT.value = sec; U.uC.value.set(0, film.c[0], .05); U.uR.value = (sec - .3) * .9; U.uW.value = sec > .3 ? 2 * Math.exp(-(sec - .3) * 1.5) : 0;
      cam.position.set(0, film.c[0], film.c[1] * z / 2 / Math.tan(Math.PI / 15)); cam.lookAt(0, film.c[0], 0); body.rotation.y = film.a + sec / len * 6.2832; pack(); for (let j = 3; j < 160; j += 4) pQ[j] = 0; ren.render(scene, cam); return cv; },
    off() { filming = false; if (host && cv.isConnected && measure()) { draw(0); wake(5e3); } else liveSync(); } };
  return { cv, at, hit, film, paint(f) { for (const k of SUB_KEYS) tint(k, ...f(k)); wake(2500, 900); }, /* paint: the colours while a finger is on the weeks */ get raf() { return raf; }, get host() { return host; }, info: () => ({ mode, ex, L: [...L], goal: { ...goal }, v: { ...v }, act: [...act], ratio, awake: !!raf, P }),
    ok() { if (!host || !W) return true; draw(0); const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 26; c.height = 40; x.drawImage(cv, 0, 0, 26, 40); const p = x.getImageData(0, 0, 26, 40).data; let k = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 40 && p[i] + p[i + 1] + p[i + 2] > 40) k++; return k > 5; }, // the phone can hand out an empty picture; the body may still be small and far
    skip(sec) { for (let i = 0; i < sec * 60; i++) { const r = ren.render; ren.render = () => {}; draw(.0167); ren.render = r; } draw(0); }, // for looking at one moment while testing
    off() { document.removeEventListener('pointerdown', down); document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.removeEventListener('click', click, true); removeEventListener('resize', size); document.removeEventListener('visibilitychange', back); geo.dispose(); mat.dispose(); ren.dispose(); ren.forceContextLoss(); cv.remove(); if (!m3) body3d = null; } };
}

/* ---------- a finished set ---------- */
(() => {
  const base = A.toggleSet;
  A.toggleSet = function (d) {
    const ex = S.active?.exercises[+d.i], s = ex?.sets[+d.j], was = s?.done, r = base.apply(this, arguments);
    if (!s || was || !s.done || lvState !== 'on' || !S.active) return r;
    if (s.type !== 'w') lv.hit(ex.name);
    const kg = volume({ exercises: [{ name: ex.name, sets: [s] }] }); if (!(kg > 0)) return r;
    const p = document.createElement('div'); p.className = 'lv-plus'; p.textContent = `+${fmtNum(Math.round(kg))} kg`; p.setAttribute('aria-hidden', 'true'); document.body.append(p);
    p.animate([{ opacity: 0, transform: 'translateY(40px) scale(.8)' }, { opacity: 1, transform: 'none', offset: .25 }, { opacity: 1, transform: 'none', offset: .6 }, { opacity: 0, transform: 'translateY(-60px) scale(.9)' }], { duration: 1300, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => p.remove(); setTimeout(() => p.remove(), 1600);
    return r;
  };
})();
document.addEventListener('pointerdown', () => { lvTap = Date.now(); }, { capture: true, passive: true });
liveSync();
