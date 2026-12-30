// Lines from the muscles of the 3D body to their numbers: the recovery page, home, and the body that can be turned.
// CO_PT holds, for every small muscle, points on its surface that can be seen from the front or the back: [x, y, z, normal x, normal z] in model units,
// from the side where most of it shows, so the place in any picture of the body is plain arithmetic (the camera of heroStage in js/hero.js) and needs no 3D.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).
const CO_PT = {
  chestUp:[[-.112,.482,.137,-.35,.72],[.112,.482,.137,.35,.72]], chestMid:[[-.057,.412,.209,.03,.87],[.081,.41,.207,.22,.86]], chestLow:[[.136,.398,.145,.82,.54]], frontDelt:[[-.159,.489,.116,-.17,.88],[.176,.481,.116,.33,.91]],
  sideDelt:[[-.211,.464,.095,-.63,.76],[.218,.463,.09,.68,.71],[.216,.471,.049,.76,-.65]], rearDelt:[[.178,.457,.008,.3,-.94],[-.162,.459,.003,-.08,-1]], lats:[[.106,.294,.009,.74,-.68],[-.09,.3,-.004,-.49,-.87]], trapUp:[[.025,.598,.039,.39,-.91],[-.013,.601,.035,-.22,-.98]],
  bicL:[[-.207,.328,.108,-.21,.98],[.213,.316,.106,.37,.92]], bicS:[[-.179,.336,.11,.25,.96],[.179,.336,.11,-.25,.96]], brach:[[-.19,.247,.087,.55,.8],[.231,.265,.086,.4,.91]], triL:[[.185,.323,.019,-.17,-.98],[-.185,.323,.019,.17,-.98]],
  triO:[[.21,.322,.026,.59,-.81],[-.196,.333,.019,.02,-1]], triM:[[-.17,.29,.062,.87,.47],[.185,.244,.047,-.06,-1],[-.185,.244,.047,.06,-1]], faF:[[-.216,.104,.116,.91,.38],[.23,.099,.124,-.06,.99],[-.198,.133,.067,.52,-.81]], faE:[[.254,.153,.11,.29,.96],[.252,.109,.057,.46,-.86],[-.24,.092,.064,.5,-.81]],
  absU:[[-.027,.248,.22,.08,1],[.061,.253,.215,.38,.91]], absL:[[-.023,.084,.198,.29,.94],[.045,.086,.196,.41,.89]], obl:[[-.09,.119,.177,-.54,.83],[.096,.165,.174,.7,.71]], qR:[[-.113,-.2,.153,.01,1],[.124,-.199,.153,.18,.98]],
  qO:[[-.129,-.323,.134,-.44,.88],[.131,-.311,.135,.42,.9]], qT:[[-.067,-.318,.144,.32,.94],[.074,-.322,.145,.08,.98]], ham:[[.072,-.273,.02,-.46,-.88],[-.057,-.263,.025,-.11,-.99]], add:[[-.033,-.16,.121,1,-.02],[.044,-.129,.133,-.17,.98]],
  gas:[[.08,-.549,.007,-.05,-1],[-.064,-.558,.011,.58,-.81]], sol:[[-.042,-.652,.079,.75,.65],[.052,-.638,.088,-.34,.92],[.087,-.711,.036,.17,-.98],[-.087,-.711,.036,-.17,-.98]], teres:[[.139,.41,.023,.71,-.69],[-.124,.4,.008,-.48,-.87]], trapMid:[[.058,.451,-.014,0,-1],[-.035,.426,-.01,.17,-.98]],
  lowerBack:[[.043,.166,.015,-.11,-.99],[-.027,.145,.019,.34,-.94]], gMax:[[.082,-.018,-.009,.5,-.84],[-.06,-.014,-.019,.07,-.98]], gMed:[[.111,.1,.042,.54,-.71],[-.104,.095,.034,-.46,-.78]],
};
const CO_T = Math.tan(Math.PI / 15), CO_W = 92, CO_GAP = 64;
// where a point is in a picture (0–1 from the top left) and how much its surface faces the viewer (1 = straight at us)
function coAt([x, y, z, nx, nz], turn, camY, dist, aspect, tilt = 0) {
  const c = Math.cos(turn), s = Math.sin(turn), d = z - .07, X = x * c + d * s, Z0 = -x * s + d * c, Y = y * Math.cos(tilt) - Z0 * Math.sin(tilt), k = (dist - y * Math.sin(tilt) - Z0 * Math.cos(tilt)) * CO_T;
  return { u: (X / (k * aspect) + 1) / 2, v: (1 - (Y - camY) / k) / 2, f: nz * c - nx * s };
}
// what to tell: the muscles that lack the most, one per big group first. With a chosen muscle only that one
function coItems(keys, sel, max) {
  if (recMode === 'tier') return tierItems(keys, sel, max);
  const sets = recMode === 'set', wk = sets ? weekSubs(setsWeek ?? weekStart()) : null, rec = sets ? null : recLook();
  const one = k => sets ? { k, p: wk[k].n / SUBS[k][3], num: subNum(wk[k].n), of: `/${SUBS[k][3]} hiệp`, col: subSetCol(wk[k].n, SUBS[k][3]) }
    : { k, p: rec[k].pct / 85, num: rec[k].hoursLeft || rec[k].pct, of: rec[k].hoursLeft ? ' giờ' : '%', col: subRecCol(rec[k].pct) };
  if (recMode === 'up') { // what falls or stands still first; when all rises, the best ones
    const t = subTrends(), up = k => ({ k, num: subTrendTxt(t[k].r), of: '%', col: REC_COL[t[k].lv] }), l = keys.filter(k => t[k] && (!sel || k === sel)), low = l.filter(k => t[k].lv < 2).sort((a, b) => t[a].r - t[b].r);
    return (low.length ? low : l.sort((a, b) => t[b].r - t[a].r)).slice(0, max).map(up);
  }
  if (sel) return keys.includes(sel) ? [one(sel)] : [];
  const l = keys.map(one).filter(q => q.p < 1).sort((a, b) => a.p - b.p || SUBS[b.k][3] - SUBS[a.k][3]), seen = new Set(), first = l.filter(q => !seen.has(SUBS[q.k][2]) && seen.add(SUBS[q.k][2]));
  return [...first, ...l.filter(q => !first.includes(q))].slice(0, max);
}
const coLabel = (q, i = 0) => `<button class="${q.side || 'l'}" style="--i:${i};${q.ly != null ? `top:${q.ly.toFixed(1)}px` : ''}" data-act="subOpen" data-k="${q.k}" aria-label="${SUBS[q.k][1]}, ${q.num}${q.of}"><span>${SUBS[q.k][1]}</span>${q.pic || `<b style="color:${q.col}">${q.num}<small>${q.of}</small></b>`}</button>`;
const coLine = (q, L, R, w) => `M${q.x.toFixed(1)} ${q.y.toFixed(1)}L${(q.side === 'l' ? L + w : R - w).toFixed(1)} ${q.ly.toFixed(1)}H${q.side === 'l' ? L : R}`;
let coLast = ''; // the lines draw themselves only when they are new
function coDraw(box, items, key, o) { // o: { L, R, w, l: [lowest, highest line on the left], r: the same on the right, wait }
  box.querySelector(':scope>.co')?.remove(); const put = [];
  for (const side of ['l', 'r']) { // from top to bottom in the order of the muscles, so the lines never cross
    const [lo, hi] = o[side], a = items.filter(q => q.side === side).sort((p, q) => p.y - q.y); let y = -1e3;
    for (const q of a) y = q.ly = Math.max(lo, y + CO_GAP, q.y - (o.up ?? 30));
    for (let i = a.length - 1, m = hi; i >= 0; i--, m -= CO_GAP) a[i].ly = Math.min(a[i].ly, m);
    put.push(...a.filter(q => q.ly >= lo - 1));
  }
  if (!put.length) { coLast = key; return; }
  const el = document.createElement('div'), fresh = key !== coLast && !niuStill(); coLast = key; el.className = 'co' + (fresh ? ' new' : ''); el.style.cssText = `--w:${o.w}px;--cl:${o.L}px;--cr:${box.clientWidth - o.R}px;--wait:${o.wait || 0}s`;
  el.innerHTML = `<svg aria-hidden="true">${put.map((q, i) => `<g style="--i:${i}"><path pathLength="1" d="${coLine(q, o.L, o.R, o.w)}"/><circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="7" fill="${q.col}" opacity=".3"/><circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="2.6" fill="#fff"/></g>`).join('')}</svg>${put.map(coLabel).join('')}`;
  box.append(el);
}
// gives each muscle a side: the emptier one, when the muscle can be seen there
function coSides(items, at) { // at(point) -> { x, y, f, left } of a point in the box
  const n = { l: 0, r: 0 };
  return items.map(q => {
    const ps = (CO_PT[q.k] || []).map(at).filter(p => p.f > .25), l = ps.filter(p => p.left).sort((a, b) => b.f - a.f)[0], r = ps.filter(p => !p.left).sort((a, b) => b.f - a.f)[0];
    const side = l && (n.l <= n.r || !r) ? 'l' : r ? 'r' : null; if (!side) return null; n[side]++; const p = side === 'l' ? l : r; return { ...q, side, x: p.x, y: p.y };
  }).filter(Boolean);
}

/* ---------- the recovery page ---------- */
function coRec(wait = 0) { // called after the figure is painted
  const fig = document.querySelector('.rc-fig'), cv = fig?.querySelector('.rc-cv'); if (!cv) return;
  const W = fig.clientWidth, H = fig.clientHeight, cw = cv.offsetWidth, cx = cv.offsetLeft, cy = cv.offsetTop, back = recSide === 'back', turn = back ? Math.PI + .2 : -.2, dist = 1.79 / 2 / CO_T;
  const at = p => { const q = coAt(p, turn, -.04, dist, .5); return { x: cx + q.u * cw, y: cy + q.v * H, f: q.f, left: q.u < .5 }; }, small = W < 330 || H < 330;
  const items = coSides(coItems(SUB_KEYS.filter(k => (CO_PT[k] || []).some(p => at(p).f > .25)), recSel, small || recMode === 'tier' ? 2 : 3), at);
  coDraw(fig, items, ['rec', recMode, recSide, setsWeek, recIn, recSim?.t, items.map(q => q.k)].join(), { L: 0, R: W, w: small ? 76 : CO_W, l: [recMode === 'tier' ? 62 : 48, H - 178], r: [122, Math.max(122, H - 80)], wait });
}

/* ---------- home: the sets of today's workout ---------- */
function coHome() {
  const hm = document.querySelector('.hm'), h = hm?.querySelector(':scope>.hero'), img = h?.querySelector('img'); if (!img || h.classList.contains('alive')) return;
  const s = JSON.parse(h.dataset.hero), cam = HERO_CAM[s.cam], n = {}; if (!cam) { hm.querySelector(':scope>.co')?.remove(); return; }
  for (const e of homeInfo().exs) for (const [k, v] of Object.entries(exSubs(e.name) || {})) if (v === 1) n[k] = (n[k] || 0) + (+e.sets || 0);
  const W = h.clientWidth, H = h.clientHeight, top = img.offsetTop, z = Math.max(W / 780, H / 1200), pw = 780 * z, ph = 1200 * z, turn = s.back ? Math.PI + .38 : -.38, dist = cam[1] / 2 / CO_T;
  const at = p => { const q = coAt(p, turn, cam[0], dist, .65), x = (W - pw) / 2 + q.u * pw; return { x: h.offsetLeft + x, y: h.offsetTop + top + q.v * ph, f: q.f, left: x < W / 2 }; };
  const low = h.offsetTop + H * .74, high = h.offsetTop + top + (s.cam === 'low' ? H * .12 : 0), ok = k => (CO_PT[k] || []).some(p => { const q = at(p); return q.f > .25 && q.y < low && q.y > high && // a leg picture starts at the hips: no line to the belly above it
    q.x > 4 && q.x < hm.clientWidth - 4; });
  const l = Object.keys(n).filter(k => n[k] && ok(k)).sort((a, b) => n[b] - n[a]), a = l[0], b = l.find(k => SUBS[k][2] !== SUBS[a][2]) || l[1];
  const wide = Math.max(0, h.offsetLeft), right = Math.min(hm.clientWidth, h.offsetLeft + W), items = coSides([a, b].filter(Boolean).map(k => ({ k, num: subNum(n[k]), of: ' hiệp', col: '#8fb8ff' })), at);
  coDraw(hm, items, 'home' + h.dataset.hero, { L: wide, R: right, w: hm.clientWidth < 330 ? 78 : CO_W, l: [50, h.offsetTop + H * .5], r: [50, h.offsetTop + H * .5], up: s.cam === 'up' ? 100 : 40, wait: .9 });
}

/* ---------- the summary of a workout: sets done, gold where a record fell ---------- */
function coSumItems(w, W, H, ox = 0, oy = 0) { // in pixels of a box W × H filled by the picture from the top
  const s = heroSpec(w.exercises), cam = HERO_CAM[s.cam], n = {}, gold = new Set(); if (!cam) return [];
  for (const e of w.exercises) for (const [k, v] of Object.entries(exSubs(e.name) || {})) if (v === 1) { n[k] = (n[k] || 0) + workSets(e.sets).length; if ((w.prs || []).includes(e.name)) gold.add(k); }
  const z = s.cam === 'up' ? Math.max(W / 780, H / 1200) : H / 1200, pw = 780 * z, ph = 1200 * z, turn = s.back ? Math.PI + .38 : -.38, dist = cam[1] / 2 / CO_T;
  const at = p => { const q = coAt(p, turn, cam[0], dist, .65), x = (W - pw) / 2 + q.u * pw; return { x: ox + x, y: oy + q.v * ph, f: q.f, left: x < W / 2 }; };
  const l = Object.keys(n).filter(k => n[k] && (CO_PT[k] || []).some(p => { const q = at(p); return q.f > .25 && q.y > oy + (s.cam === 'low' ? H * .08 : 0) && q.y < oy + H * .84 && q.x > ox + 8 && q.x < ox + W - 8; })).sort((a, b) => gold.has(b) - gold.has(a) || n[b] - n[a]), a = l[0], b = l.find(k => SUBS[k][2] !== SUBS[a][2]) || l[1];
  return coSides([a, b].filter(Boolean).map(k => ({ k, num: subNum(n[k]), of: ' hiệp', col: gold.has(k) ? '#f2b544' : '#8fb8ff' })), at);
}
function coSum() {
  const b = document.querySelector('.su-b'), w = b?.closest('.wow')?.sumW; if (!b?.querySelector('img') || !w || b.querySelector('.alive')) return;
  const im = b.querySelector('img'), W = b.clientWidth, H = im.clientHeight, top = im.offsetTop, lim = [top + Math.max(70, H * .2), top + H * .68]; coDraw(b, coSumItems(w, W, H, 0, top), 'sum' + w.id, { L: 18, R: W - 18, w: W < 330 ? 78 : CO_W, l: lim, r: lim, up: 76, wait: .5 });
}

addEventListener('resize', () => requestAnimationFrame(() => { coSum(); coHome(); }));

/* ---------- the body that turns ---------- */
// The numbers keep their place, only the lines follow the muscle. One that turns away fades out and makes room for another
function coSpin(host) {
  const el = document.createElement('div'); el.className = 'co spin'; host.append(el); let list = [];
  return {
    set(items) { list = items.map(q => ({ ...q, a: null, rest: 0 })); el.innerHTML = `<svg aria-hidden="true">${list.map(() => '<g><path/><circle r="7" opacity=".3"/><circle r="2.6" fill="#fff"/></g>').join('')}</svg>${list.map(q => coLabel(q)).join('')}`;
      const g = el.querySelectorAll('g'), b = el.querySelectorAll('button'); list.forEach((q, i) => { q.g = g[i]; q.b = b[i]; q.g.children[1].setAttribute('fill', q.col); }); },
    tick(v, max = 3) { // v: { turn, tilt, y, dist, W, H, lo, hi }
      const now = performance.now(), M = Math.min(560, v.W), L = (v.W - M) / 2 + 16, R = v.W - L, w = M < 350 ? 78 : CO_W;
      el.style.cssText = `--w:${w}px;--cl:${L}px;--cr:${L}px`;
      const at = p => { const q = coAt(p, v.turn, v.y, v.dist, v.W / v.H, v.tilt); return { x: q.u * v.W, y: q.v * v.H, f: q.f }; }, inside = p => p.y > v.lo - 50 && p.y < (v.low || v.hi + 30) && p.x > 8 && p.x < v.W - 8;
      for (const q of list) if (q.a) { const p = at(q.a); if (p.f < .2 || !inside(p) || q.ly < v.lo - 1 || q.ly > v.hi + 1) { q.a = null; q.rest = now + 260; q.g.classList.remove('on'); q.b.classList.remove('on'); } else { q.x = p.x; q.y = p.y; q.g.firstChild.setAttribute('d', coLine(q, L, R, w)); for (const c of [1, 2]) { q.g.children[c].setAttribute('cx', p.x); q.g.children[c].setAttribute('cy', p.y); } } }
      for (const q of list) {
        const on = list.filter(o => o.a); if (on.length >= max) break; if (q.a || now < q.rest) continue;
        const best = CO_PT[q.k].map(p => [p, at(p)]).filter(x => x[1].f > .45 && inside(x[1])).sort((a, b) => b[1].f - a[1].f)[0]; if (!best) continue;
        const { x, y } = best[1], sides = x < v.W / 2 ? ['l', 'r'] : ['r', 'l'];
        for (const side of sides) { const o = on.filter(o => o.side === side), ly = [-34, -74, -114, 10, 50, -154].map(d => Math.max(v.lo, Math.min(v.hi, y + d))).find(t => o.every(p => Math.abs(p.ly - t) >= CO_GAP && (p.y < y) === (p.ly < t)));
          if (ly == null) continue; Object.assign(q, { a: best[0], side, x, y, ly }); q.b.className = side + ' on'; q.b.style.top = ly + 'px'; q.g.classList.add('on'); q.g.firstChild.setAttribute('d', coLine(q, L, R, w)); for (const c of [1, 2]) { q.g.children[c].setAttribute('cx', x); q.g.children[c].setAttribute('cy', y); } break; }
      }
      return list.some(q => !q.a && now < q.rest); // still waiting: draw once more
    },
  };
}
