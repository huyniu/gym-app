// The dial: one ring of ticks that is the main picture of every screen. It shows readiness at home, the weight while lifting
// (turn it to change the weight), the time left while resting, recovery per muscle and the calories eaten.
// The ticks keep their state between renders, so changing screen makes the ring run to its new value.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).
const DIAL_N = 126, DIAL_INK = [244, 245, 247], DIAL_OFF = [42, 45, 51], DIAL_AC = [61, 130, 255];
const dialCur = Array.from({ length: DIAL_N }, () => [0, 0, 0]); // brightness, length, accent of each tick
let dialRaf = 0, dialAt = 0;
const clamp01 = x => Math.max(0, Math.min(1, +x || 0));
// p: 0–1 for an arc, or { seg: [0–1 per slice], sel: index } for a ring cut in slices
function dial(p, inner, { cls = '', id = '', act = '', extra = '' } = {}) {
  const data = typeof p === 'object' ? `data-seg="${p.seg.map(x => x.toFixed(2)).join(',')}" data-sel="${p.sel}"` : `data-p="${clamp01(p).toFixed(4)}"`;
  return `<div class="dial ${cls}"><canvas${id ? ` id="${id}"` : ''} ${data} aria-hidden="true"></canvas>${act ? `<button class="dial-in" ${act}>${inner}</button>` : `<div class="dial-in">${inner}</div>`}${extra}</div>`;
}
const dialCanvas = () => { const cs = document.querySelectorAll('.dial canvas'); return cs[cs.length - 1]; };
function dialGoal(c) {
  if (c.dataset.seg) {
    const seg = c.dataset.seg.split(',').map(Number), sel = +c.dataset.sel, per = DIAL_N / seg.length;
    return i => {
      const g = Math.floor(i / per), j = i - g * per; if (j >= per - 1) return [0, 0, 0];
      const on = j < Math.round(seg[g] * (per - 1)); return [on ? (g === sel ? 1 : .6) : 0, g === sel ? 1 : .3, on ? (g === sel ? 1 : .35) : 0];
    };
  }
  const h = clamp01(c.dataset.p) * DIAL_N;
  return i => i < h ? [1, .42 + .58 * Math.pow(i / h, 4), .5 + .5 * Math.pow(i / h, 1.2)] : [0, .2, 0];
}
function dialFrame() {
  dialRaf = 0;
  const c = dialCanvas(); if (!c) return;
  const px = Math.round(c.clientWidth * Math.min(3, devicePixelRatio || 1)); if (!px) return;
  if (c.width !== px) c.width = c.height = px;
  const g = c.getContext('2d'), goal = dialGoal(c), R = px / 2, u = px / 346, jump = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = performance.now(), ease = 1 - Math.exp(-Math.min(400, dialAt ? now - dialAt : 16) / 100); // by time, so slow phones finish just as fast
  let moving = false;
  g.clearRect(0, 0, px, px); g.lineCap = 'round'; g.lineWidth = 2.6 * u;
  for (let i = 0; i < DIAL_N; i++) {
    const t = goal(i), q = dialCur[i];
    for (let k = 0; k < 3; k++) { const d = t[k] - q[k]; if (jump || Math.abs(d) < .004) q[k] = t[k]; else { q[k] += d * ease; moving = true; } }
    if (q[1] < .02) continue;
    const a = i / DIAL_N * Math.PI * 2 - Math.PI / 2, out = R - 4 * u, inn = out - (8 + q[1] * 20) * u;
    g.strokeStyle = `rgb(${DIAL_INK.map((v, k) => { const b = DIAL_OFF[k] + (v - DIAL_OFF[k]) * q[0]; return Math.round(b + (DIAL_AC[k] - b) * q[2]); })})`;
    g.beginPath(); g.moveTo(R + Math.cos(a) * inn, R + Math.sin(a) * inn); g.lineTo(R + Math.cos(a) * out, R + Math.sin(a) * out); g.stroke();
  }
  dialAt = moving ? now : 0;
  if (moving) dialRaf = requestAnimationFrame(dialFrame); // stops by itself once the ring has settled
}
const dialKick = () => { if (!dialRaf) dialRaf = requestAnimationFrame(dialFrame); };
const dialSet = (c, p) => { if (c) { c.dataset.p = clamp01(p).toFixed(4); dialKick(); } };
addEventListener('resize', dialKick);
const dialHead = (title, right = '') => `<div class="dh"><b>${title}</b>${right}</div>`;

/* ---------- turning the ring with a finger ---------- */
(() => {
  let run = null;
  const angle = e => { const b = run.c.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  const pickSeg = e => { const k = Math.floor(((angle(e) + 450) % 360) / 360 * run.c.dataset.seg.split(',').length); if (k !== +run.c.dataset.sel) recPick(k); };
  document.addEventListener('pointerdown', e => {
    const c = e.target.closest?.('.dial.turn canvas'); if (!c) return;
    run = { c, id: e.pointerId, acc: 0, moved: false }; run.a = angle(e);
    try { c.setPointerCapture(e.pointerId); } catch (er) { /* pointer already gone */ }
    if (c.dataset.seg) pickSeg(e);
  });
  document.addEventListener('pointermove', e => {
    if (!run || e.pointerId !== run.id) return;
    if (run.c.dataset.seg) return pickSeg(e);
    const a = angle(e); let d = a - run.a; if (d > 180) d -= 360; if (d < -180) d += 360;
    run.a = a; run.acc += d;
    const n = Math.trunc(run.acc / 7); if (!n || !S.active) return;
    run.acc -= n * 7;
    const inp = run.c.parentNode.querySelector('.sg-n'), i = +inp.dataset.i, j = +inp.dataset.j, name = S.active.exercises[i].name;
    const v = stepSet(i, j, inp.dataset.f, n * (isTimed(name) ? 5 : 1));
    inp.value = fmtNum(v); inp.style.setProperty('--len', inp.value.length); dialSet(run.c, v / dialMax(name, v)); run.moved = true;
    try { navigator.vibrate?.(4); } catch (er) { /* not supported */ }
  });
  const end = e => { if (!run || e.pointerId !== run.id) return; const m = run.moved; run = null; if (m && S.active) { save(); render(); } };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
})();
