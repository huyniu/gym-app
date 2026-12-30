// 3D recovery map: a real anatomy model with the same 32 small muscles as the 2D map (SUBS in muscles.js).
// Model: human-muscle-rig © 2026 Robin Neubauer, CC BY 4.0, adapted from BodyParts3D © The Database Center for Life Science, CC BY 4.0.
// lib/body3d.bin holds one mesh: hidden triangles removed, each vertex knows its muscle, muscles of the outer layer come last.
// It shows what the 2D map shows: sets done this week, or recovery (recMode).
// three.js and the model are fetched on first use and then kept by the service worker.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', BODY3D_URL = './lib/body3d.bin?v=1';
let m3 = null, body3d = null, m3Lost = []; // m3Lost: when the phone took the 3D away

async function loadBody3D() {
  if (body3d) return body3d;
  const res = await fetch(BODY3D_URL); if (!res.ok) throw new Error('model ' + res.status);
  const raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const hl = new DataView(raw.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl))), n = h.v, m = h.t * 3;
  let o = 4 + hl; const take = len => raw.subarray(o, o += len);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), idx = new Uint32Array(m);
  for (let c = 0; c < 3; c++) { const b = take(n * 2); let p = 0; for (let i = 0; i < n; i++) { p = (p + (b[i] | b[n + i] << 8)) << 16 >> 16; pos[i * 3 + c] = p * h.scale; } }
  for (let c = 0; c < 3; c++) { const b = take(n); let p = 0; for (let i = 0; i < n; i++) { p = (p + b[i]) << 24 >> 24; nor[i * 3 + c] = p; } }
  const part = take(n), shade = take(n), b = take(m * 3);
  for (let i = 0, hi = 0; i < m; i++) { const d = b[i] | b[m + i] << 8 | b[2 * m + i] << 16; idx[i] = hi - d; if (!d) hi++; }
  return body3d = { pos, nor, idx, part, shade, base: h.base * 3, subs: h.subs };
}

// The phone can take the 3D away (short of memory, or the app was in the background): open it again where it was, at most twice a minute
function m3Again(el) {
  if (!m3?.run || m3.el !== el) return;
  if (document.visibilityState !== 'visible') { document.addEventListener('visibilitychange', () => m3Again(el), { once: true }); return; }
  const now = Date.now(), at = m3.state?.(); m3Lost = m3Lost.filter(t => now - t < 60e3); if (m3Lost.length >= 2) { m3.run = false; try { m3.off?.(); } catch (e) {} m3Fail(el, true); return; }
  m3Lost.push(now); open3D(null, null, null, at);
}
function m3Fail(el, loaded) {
  el.querySelector('canvas').hidden = true; const l = el.querySelector('.cam-load'), old = typeof DecompressionStream === 'undefined'; l.hidden = false;
  l.innerHTML = `${ic('info')} ${old ? 'Cần iOS 16.4 trở lên để xem 3D.' : loaded ? 'Máy đang thiếu bộ nhớ để hiện 3D.<small>Đóng bớt app khác rồi thử lại.</small>' : 'Không tải được hình 3D. Lần đầu cần có mạng.'}${old ? '' : '<button class="btn" data-m3="again">Thử lại</button>'}`;
}
async function open3D(d, b, e, at) { // at: the view to come back to
  close3D(); if (typeof liveStop === 'function' && lvState !== 'bad') liveStop(); // one 3D at a time
  const el = document.createElement('div'); el.id = 'm3d'; el.className = 'hiit m3';
  el.innerHTML = `<canvas class="m3-cv"></canvas>
    <div class="hi-top"><button class="cam-b" data-m3="close" aria-label="Đóng">${ic('x')}</button><div class="seg"><button class="on" data-m3="front">Trước</button><button data-m3="back">Sau</button></div><button class="m3-deep" data-m3="deep" aria-pressed="false">Cơ bên trong</button></div>
    <div class="m3-bot"><div class="m3-tip">Chạm vào cơ để xem</div>
    <div class="legend">${recMode === 'tier' ? TIERS.map(([t], i) => `<span><i style="background:${TIER_COL[i]}"></i>${t}</span>`).join('') : (recMode === 'set' ? ['Chưa tập', 'Còn thiếu', 'Đủ'] : recMode === 'up' ? ['Đang tụt', 'Đứng yên', 'Mạnh lên'] : ['Cần nghỉ', 'Đang hồi', 'Sẵn sàng']).map((l, i) => `<span><i style="background:${REC_COL[i]}"></i>${l}</span>`).join('')}</div></div>
    <div class="cam-load">${ic('refresh')} Đang tải hình 3D…<small>Chỉ tải lần đầu, khoảng 1 MB.</small></div>`;
  document.body.appendChild(el); document.body.classList.add('on-m3'); // sheets open above this screen
  m3 = { el, run: true };
  el.addEventListener('click', e => { const b = e.target.closest('[data-m3]'); if (b) b.dataset.m3 === 'close' ? close3D() : b.dataset.m3 === 'again' ? (m3Lost = [], open3D()) : m3?.act?.(b.dataset.m3); });
  let loaded = false;
  try {
    const [T, g] = await Promise.all([import(THREE_URL), loadBody3D()]); if (!m3 || m3.el !== el) return;
    loaded = true; el.querySelector('canvas').addEventListener('webglcontextlost', () => setTimeout(() => m3Again(el), 300)); build3D(T, g, el, at); el.querySelector('.cam-load').hidden = true;
  } catch (e) {
    if (m3?.el === el) m3Fail(el, loaded);
  }
}

function build3D(T, g, el, at) {
  const cv = el.querySelector('canvas'), sets = recMode === 'set', rec = recLook(), week = weekSubs(sets ? setsWeek ?? weekStart() : weekStart()), trend = recMode === 'up' ? subTrends() : null, rank = recMode === 'tier' ? tierMus() : null, colOf = k => rank ? rank[k] ? tierCol(rank[k].step) : REC_GREY : trend ? trend[k] ? REC_COL[trend[k].lv] : REC_GREY : sets ? subSetCol(week[k].n, SUBS[k][3]) : subRecCol(rec[k].pct), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 20);
  scene.add(new T.HemisphereLight(0xdfe8ff, 0x14161c, 1.5));
  for (const [c, i, x, y, z] of [[0xffffff, 2.3, 1.6, 2.2, 3], [0x9dbcff, 2.2, -3, 1.2, -1.6], [0x9dbcff, 1.6, 3, .6, -2]]) { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); }
  const geo = new T.BufferGeometry(), n = g.part.length, col = new Float32Array(n * 3);
  geo.setAttribute('position', new T.BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(g.nor, 3, true));
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(new T.BufferAttribute(g.idx, 1));
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .52, metalness: 0, side: T.DoubleSide })); mesh.position.z = -.07;
  const body = new T.Group(); body.add(mesh); scene.add(body);

  let sel = at?.sel || null, deep = false, dirty = true, rotY = at?.rotY ?? -.45, tilt = 0, goal = null, vel = 0, zoom = at?.zoom || 1, pan = 0, auto = !still && !at, moved = 0, gap = 0, W = 0, H = 0, top = 0, bot = 0;
  const paint = () => {
    const pal = []; for (let i = 0; i < 40; i++) {
      const k = g.subs[i], c = new T.Color(k ? colOf(k) : i === 34 ? '#3b414c' : i === 35 ? '#252932' : '#2b303a');
      if (sel && k !== sel) c.multiplyScalar(.15); else if (sel) c.lerp(new T.Color('#fff'), .06);
      pal.push(c);
    }
    for (let i = 0; i < n; i++) { const c = pal[g.part[i]], s = .3 + .7 * g.shade[i] / 255; col[i * 3] = c.r * s; col[i * 3 + 1] = c.g * s; col[i * 3 + 2] = c.b * s; }
    geo.attributes.color.needsUpdate = true; geo.setDrawRange(0, deep ? g.base : g.idx.length); dirty = true;
  };
  const lines = coSpin(el);
  const tell = () => lines.set(deep ? [] : coItems(SUB_KEYS.filter(k => CO_PT[k]), sel, 12));
  const place = () => {
    // fit the whole body (1.72 tall) between the top bar and the bottom panel
    const free = Math.max(120, H - top - bot), full = Math.max(1.8 * H / free, .8 / cam.aspect), y0 = -.042 - (bot - top) / 2 / H * full, lim = .9 * (1 - 1 / zoom); pan = Math.max(-lim, Math.min(lim, pan));
    const y = pan + y0 / zoom; cam.position.set(0, y, full / 2 / Math.tan(Math.PI / 15) / zoom); cam.lookAt(0, y, 0); dirty = true;
  };
  const size = () => { W = innerWidth; H = innerHeight; top = el.querySelector('.hi-top').offsetHeight; bot = W > H ? 10 : el.querySelector('.m3-bot').offsetHeight - 34; ren.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); place(); };
  const tip = () => {
    const t = el.querySelector('.m3-tip'); if (!sel) { t.innerHTML = 'Chạm vào cơ để xem'; return; }
    const r = rec[sel], s = SUBS[sel];
    const ready = r.lastH == null ? 'Chưa tập' : r.hoursLeft ? `Còn ${r.hoursLeft} giờ` : 'Sẵn sàng', done = `${subNum(week[sel].n)}/${s[3]}`;
    t.innerHTML = `<button data-act="subOpen" data-k="${sel}"><span class="grow"><b>${s[1]}</b><small>${sets ? `${r.pct}%, ${ready.toLowerCase()}` : `${ready}, tuần này ${done} hiệp`}</small></span><em style="color:${colOf(sel)}">${rank ? tierBadge(rank[sel]?.step, 44) : sets ? `${done}<i> hiệp</i>` : r.pct + '%'}</em>${ic('chev')}</button>`;
  };
  const pick = k => { sel = k === sel ? null : k; paint(); tip(); tell(); };
  const face = y => { auto = false; vel = 0; goal = y + Math.round((rotY - y) / (2 * Math.PI)) * 2 * Math.PI; };
  const marks = () => { const f = Math.cos(rotY) >= 0; el.querySelector('[data-m3="front"]').classList.toggle('on', f); el.querySelector('[data-m3="back"]').classList.toggle('on', !f); };
  m3.act = a => {
    if (a === 'front') face(0); else if (a === 'back') face(Math.PI);
    else if (a === 'deep') { deep = !deep; const b = el.querySelector('.m3-deep'); b.classList.toggle('on', deep); b.setAttribute('aria-pressed', deep); sel = null; paint(); tip(); tell(); }
  };
  m3.pick = pick; m3.state = () => ({ sel, deep, rotY, zoom });

  const pts = new Map(), mid = () => { const [a, b] = [...pts.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[1] + b[1]) / 2]; };
  cv.addEventListener('pointerdown', e => { if (!pts.size) moved = 0; pts.set(e.pointerId, [e.clientX, e.clientY]); auto = false; goal = null; vel = 0; if (pts.size === 2) { gap = mid(); moved = 99; } try { cv.setPointerCapture(e.pointerId); } catch (err) {} });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const m = mid(); zoom = Math.max(1, Math.min(4, zoom * m[0] / gap[0])); pan += (m[1] - gap[1]) * 1.9 / H / zoom; gap = m; place(); return; }
    moved += Math.abs(dx) + Math.abs(dy); vel = dx * .009 / Math.sqrt(zoom); rotY += vel;
    if (zoom > 1.05) { pan += dy * 1.9 / H / zoom; place(); } else tilt = Math.max(-.5, Math.min(.5, tilt + dy * .004)); dirty = true;
  });
  const up = e => {
    const had = pts.delete(e.pointerId); if (!had || pts.size || moved > 8 || e.type !== 'pointerup') return;
    vel = 0; const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam);
    const h = ray.intersectObject(mesh)[0], k = h && g.subs[g.part[h.face.a]]; if (k) pick(k); else if (sel) pick(sel);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); auto = false; zoom = Math.max(1, Math.min(4, zoom * Math.exp(-e.deltaY * .0015))); place(); }, { passive: false });
  addEventListener('resize', size); m3.off = () => { removeEventListener('resize', size); geo.dispose(); mesh.material.dispose(); ren.dispose(); ren.forceContextLoss(); };

  // draws only while something moves, so the phone stays cool
  let t0 = performance.now();
  const loop = t => {
    if (!m3?.run || m3.el !== el) return; const dt = Math.min(50, t - t0) / 16.7; t0 = t;
    if (auto) { rotY += .004 * dt; dirty = true; }
    else if (goal != null) { rotY += (goal - rotY) * (still ? 1 : 1 - Math.pow(.86, dt)); tilt *= still ? 0 : Math.pow(.86, dt); if (Math.abs(goal - rotY) < .002) { rotY = goal; goal = null; } dirty = true; }
    else if (!pts.size && Math.abs(vel) > .0004) { rotY += vel * dt; vel *= Math.pow(.93, dt); dirty = true; }
    if (dirty) { dirty = false; body.rotation.set(tilt, rotY, 0); marks(); ren.render(scene, cam); if (lines.tick({ turn: rotY, tilt, y: cam.position.y, dist: cam.position.z, W, H, lo: top + 58, hi: H - bot - 60 }, W > H && H < 480 ? 2 : 3)) dirty = true; }
    m3.raf = requestAnimationFrame(loop);
  };
  size(); paint(); tell(); if (sel) tip(); loop(t0);
}
function close3D() { if (!m3) return; m3.run = false; cancelAnimationFrame(m3.raf); try { m3.off?.(); } catch (e) {} m3.el.remove(); m3 = null; document.body.classList.remove('on-m3'); if (typeof liveSync === 'function') setTimeout(liveSync, 50); }
