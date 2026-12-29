// The year as a story: the living 3D body stands behind every page and shows what the page tells. Month by month it fills with light,
// the camera flies to the muscle and the lift that got the most work, muscles with a record turn gold. The end can be saved as a picture or a 10 second video.
// Loaded before main.js: the home page asks yearCall. The numbers come from wrapStats (js/extra.js). Without 3D a still picture of the body stands there. Classic script: shares the global scope with the other js/*.js files.
function yearSubs(y) { // sets of every small muscle, month by month
  const m = Array.from({ length: 12 }, subZero), sum = subZero(), gold = new Set();
  for (const w of S.workouts) { const d = new Date(w.startedAt); if (d.getFullYear() !== y) continue;
    for (const e of w.exercises) { const n = isCardio(e.name) ? 0 : workSets(e.sets).length; if (!n) continue; const rec = (w.prs || []).includes(e.name);
      for (const [k, v] of Object.entries(exSubs(e.name))) if (k in sum) { m[d.getMonth()][k] += n * v; sum[k] += n * v; if (rec && v === 1) gold.add(k); } } }
  const rank = SUB_KEYS.filter(k => sum[k]).sort((a, b) => sum[b] - sum[a]); return { m, sum, gold, rank, max: rank.length ? sum[rank[0]] : 0 };
}
// how full the body is after `to` months (0–12, may lie between two). A muscle that got little work never fills up
function yearFill(sb, to) {
  const out = {}; for (const k of sb.rank) { let c = 0; for (let i = 0; i < 12; i++) c += sb.m[i][k] * Math.max(0, Math.min(1, to - i)); out[k] = c / Math.max(sb.sum[k], sb.max * .35); }
  return out;
}
const yearSpan = st => [st.byMonth.findIndex(v => v), 12 - [...st.byMonth].reverse().findIndex(v => v)]; // first month with a workout, and the one after the last
const cnt = (v, dec = 0) => `<b class="yr-n" data-to="${v}" data-dec="${dec}">0</b>`; // counts up when its page appears
function wrapSlides(st, sb = yearSubs(st.y)) { // [what the body shows, the words]
  const fav = st.favs[0], hr = HOUR_VI[st.hour], all = yearFill(sb, 12), max = Math.max(1, ...st.byMonth), sl = [], most = sb.rank[0], whole = { y: -.05, h: 1.95, a: -.4 }, big = st.vol >= 1000;
  const bars = `<div class="yr-months">${st.byMonth.map((v, i) => `<i style="--h:${Math.round(v / max * 100)}%"><span>${i + 1}</span></i>`).join('')}</div>`, li = (l, v, c = '') => `<div class="yr-r ${c}"><span>${l}</span><b>${v}</b></div>`;
  sl.push([{ lit: all, cam: { ...whole, h: 1.2, y: .28 } }, `<small>Một năm của bạn</small><div class="yr-year">${st.y}</div>`]);
  sl.push([{ lit: {}, months: true, cam: whole, spin: true }, `<small class="yr-mo">Tháng 1</small>${cnt(st.n)}<p>buổi, ${fmtNum(st.hours)} giờ tập</p>${bars}`]);
  sl.push([{ lit: all, cam: { ...whole, a: Math.PI - .4 }, spin: true }, `<small>Bạn đã nâng</small>${cnt(big ? Math.round(st.vol / 100) / 10 : st.vol, big ? 1 : 0)}<p>${big ? 'tấn' : 'kg'}${st.vol >= 4000 ? `, bằng ${fmtNum(Math.round(st.vol / 4000))} con voi châu Á` : ''}</p>${li('Hiệp', fmtNum(st.nSets))}${li('Rep', fmtNum(st.reps))}`]);
  if (most) sl.push([{ lit: { [most]: 1 }, sub: most }, `<small>Cơ được chăm nhất</small><h2>${SUBS[most][1]}</h2><p>${subNum(sb.sum[most])} hiệp</p>${sb.rank.slice(1, 3).map(k => li(SUBS[k][1], subNum(sb.sum[k]))).join('')}`]);
  if (fav) { const on = exSubs(fav[0]) || {}; sl.push([{ lit: Object.fromEntries(Object.entries(on).map(([k, v]) => [k, v === 1 ? 1 : .4])), ex: fav[0] }, `<small>Bài ruột</small><h2>${esc(exTitle(fav[0]))}</h2><p>${fmtNum(fav[1])} hiệp</p>${st.favs.slice(1).map(f => li(esc(exTitle(f[0])), fmtNum(f[1]))).join('')}`]); }
  sl.push([{ lit: all, cam: { y: .3, h: 1.05, a: Math.PI + .45 } }, `<small>Kiểu người tập</small><h2>${hr[2]}</h2><p>Hay tập ${hr[1]}, nhất là ${DOW_FULL[st.dow]}</p>${st.weeks >= 2 ? li('Tập đều dài nhất', st.weeks + ' tuần') : ''}`]);
  if (st.gains.length || st.prs) sl.push([{ lit: sb.gold.size ? Object.fromEntries([...sb.gold].map(k => [k, 1])) : all, gold: sb.gold, cam: whole, spin: true }, `<small>Mạnh hơn đầu năm</small>${st.prs ? `${cnt(st.prs)}<p>kỷ lục mới${st.gains.length ? '. 1RM ước tính:' : ''}</p>` : ''}${st.gains.map(g => li(esc(exTitle(g.n)), `${fmtNum(Math.round(kgShow(g.n, g.from)))} → ${fmtNum(Math.round(kgShow(g.n, g.to)))} ${wUnit(g.n)}`, 'gold')).join('')}`]);
  const out = [st.w0 != null && st.w1 != null && Math.abs(st.w1 - st.w0) >= .3 && li('Cân nặng', `${fmtNum(st.w0)} → ${fmtNum(st.w1)} kg`), st.meals && li('Món đã ghi', fmtNum(st.meals)), st.protein >= .5 && li('Tổng đạm', fmtNum(st.protein) + ' kg'), st.sleep && li('Ngủ mỗi đêm', fmtHM(st.sleep)), st.badges && li('Huy hiệu', st.badges)].filter(Boolean);
  if (out.length) sl.push([{ lit: all, cam: { ...whole, a: .5 } }, `<small>Ngoài phòng tập</small>${out.join('')}`]);
  sl.push([{ lit: all, gold: sb.gold, cam: whole, spin: true }, `<div class="yr-year s">${st.y}</div><div class="yr-sum"><div><b>${st.n}</b><span>Buổi</span></div><div><b>${tonnes(st.vol)}</b><span>Đã nâng</span></div><div><b>${st.prs}</b><span>Kỷ lục</span></div></div>
    <div class="yr-go"><button class="cta line" data-wr="share">Ảnh</button><button class="cta" data-wr="film" hidden>Video</button><button class="cta line" data-wr="again">Xem lại</button></div>`]);
  return sl;
}
let wrap = null; // { el, st, sb, sl, scene: what the body shows, i: page }
const yearNow = () => wrap?.scene; // for js/live.js
function openWrapped(y = wrapYear()) {
  const st = wrapStats(y); if (!st) { toast(`Chưa có buổi tập nào trong năm ${y}`); return; }
  closeWrapped(); S.wrapSeen = { ...(S.wrapSeen || {}), [y]: Date.now() }; save();
  const sb = yearSubs(y), sl = wrapSlides(st, sb), el = document.createElement('div'), still = heroSpec(st.favs.map(f => ({ name: f[0] })));
  el.id = 'wrap'; el.className = 'yr'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Năm ${y} của bạn`);
  el.innerHTML = `<div class="hero ${still.cam}" data-hero="${esc(JSON.stringify(still))}"></div><div class="yr-bars">${sl.map(() => '<i><b></b></i>').join('')}</div><button class="yr-x" data-wr="close" aria-label="Đóng">${ic('x')}</button>
    <div class="yr-stage">${sl.map(([, h], i) => `<section class="yr-s" data-i="${i}">${h}</section>`).join('')}</div>`;
  document.body.append(el); wrap = { el, st, sb, sl, scene: null, i: -1, n: sl.length, down: 0, paused: false, tick: 0 };
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; wrap.down = Date.now(); wrapPause(true); });
  el.addEventListener('pointercancel', () => { if (wrap) { wrap.down = 0; wrapPause(false); } });
  el.addEventListener('pointerup', e => { if (!wrap || e.target.closest('button')) return; const held = Date.now() - wrap.down > 280, was = wrap.down; wrap.down = 0; wrapPause(false); if (!held && was) wrapGo(wrap.i + (e.clientX < innerWidth / 3 ? -1 : 1)); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-wr]'); if (b) wrapAct(b.dataset.wr); });
  wrapGo(0); heroFill();
}
function wrapGo(i) {
  if (!wrap) return; if (i >= wrap.n) { closeWrapped(); return; }
  const w = wrap, last = i === w.n - 1; w.i = i = Math.max(0, i); clearInterval(w.tick);
  w.el.querySelectorAll('.yr-bars i').forEach((b, k) => b.className = k < i ? 'done' : k === i ? 'on' : '');
  const pages = w.el.querySelectorAll('.yr-s'); pages.forEach((s, k) => { s.classList.toggle('on', k === i); s.inert = k !== i; });
  w.el.querySelectorAll('.yr-bars i')[i].firstChild.onanimationend = () => { if (wrap === w && w.i === i && !last) wrapGo(i + 1); };
  w.scene = { ...w.sl[i][0], id: i }; pages[i].querySelectorAll('.yr-n').forEach(countUp);
  if (last) { const f = pages[i].querySelector('[data-wr="film"]'); f.hidden = !(lvState === 'on' && filmOk()); }
  if (w.scene.months) { const [m0, m1] = yearSpan(w.st); let m = m0; const bars = pages[i].querySelectorAll('.yr-months i'), t = pages[i].querySelector('.yr-mo');
    const go = () => { if (wrap !== w) return clearInterval(w.tick); if (w.paused) return; bars.forEach((b, k) => b.className = k < m ? 'in' : k === m ? 'in on' : ''); t.textContent = m < m1 ? `Tháng ${m + 1}, ${w.st.byMonth[m]} buổi` : `Nhiều nhất là tháng ${w.st.month + 1}`; w.scene.lit = yearFill(w.sb, ++m); liveSync(); if (m > m1) { bars[w.st.month].classList.add('on'); clearInterval(w.tick); } };
    go(); w.tick = setInterval(go, Math.min(1100, 5000 / (m1 - m0))); }
  yearStill(); liveSync();
}
function yearStill() { // without the living body: the still picture of what the page is about
  if (lvState === 'on') return; const h = wrap.el.querySelector('.hero'), o = wrap.scene, s = o.ex ? heroSpec([{ name: o.ex }]) : o.sub ? { main: [o.sub], help: [], back: !(o.sub in SUB_FRONT), cam: 'fit' } : heroSpec(wrap.st.favs.map(f => ({ name: f[0] }))), raw = JSON.stringify(s);
  if (raw !== h.dataset.hero) { h.dataset.hero = raw; h.className = 'hero ' + s.cam; h.innerHTML = ''; heroFill(); }
}
function wrapPause(p) { if (wrap) { wrap.paused = p; wrap.el.classList.toggle('paused', p); } }
function countUp(el) {
  const to = +el.dataset.to, dec = +el.dataset.dec, t0 = performance.now();
  const step = now => { const k = Math.max(0, Math.min(1, (now - t0) / 1100)), v = to * (1 - (1 - k) ** 3); el.textContent = fmtNum(dec ? Math.round(v * 10) / 10 : Math.round(v)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function closeWrapped() { if (!wrap) return; clearInterval(wrap.tick); wrap.el.remove(); wrap = null; heroFill(); }
async function wrapAct(a) {
  if (a === 'close') { closeWrapped(); if (tab === 'workout') render(); } else if (a === 'again') wrapGo(0);
  else if (a === 'share') { const st = wrap.st, blob = await wrapImage(st); shareFile(new File([blob], `gym-log-${st.y}.png`, { type: 'image/png' })); }
  else if (a === 'film') yearFilm(wrap.st);
}

/* ---------- picture and video ---------- */
const YEAR_LEN = 10, YEAR_ROLL = 6; // seconds; the months take the first six
function yearPaint(x, body, st, sb, q) {
  const { T, F, part } = filmPen(x, q), [m0, m1] = yearSpan(st), m = q >= YEAR_ROLL ? 12 : m0 + q / YEAR_ROLL * (m1 - m0), max = Math.max(1, ...st.byMonth); filmBack(x, body, q);
  T(String(st.y), 40, 800, F(132), '#f4f5f7'); T(m < 12 ? `Tháng ${Math.floor(m) + 1}` : 'Cả năm', 676, 800, F(34, 400), '#8f949e', 'right');
  st.byMonth.forEach((v, i) => { const k = Math.max(0, Math.min(1, m - i)), h = Math.max(4, v / max * 84 * k), X = 44 + i * 53; x.fillStyle = m >= 12 && i !== st.month || i > m ? '#2b303a' : '#3d82ff'; x.beginPath(); x.roundRect ? x.roundRect(X, 922 - h, 45, h, Math.min(7, h / 2)) : x.rect(X, 922 - h, 45, h); x.fill(); });
  const vol = tonnes(st.vol).split(' ');
  [[String(st.n), '', 'Buổi'], [vol[0], vol[1], 'Đã nâng'], [fmtNum(st.hours), 'giờ', 'Ở phòng tập']].forEach(([v, u, l], i) => part(YEAR_ROLL + i * .22, () => { const X = [44, 224, 484][i], w = T(v, X, 1012, F(v.length > 5 ? 48 : 60, 400), '#f4f5f7'); if (u) T(u, X + w + 7, 1012, F(26, 400), '#8f949e'); T(l, X, 1048, F(24, 400), '#8f949e'); }));
  const g = st.gains[0], rows = [st.prs && ['Kỷ lục mới', String(st.prs), 1], g && [exTitle(g.n), `+${g.pct}%`, 1], st.favs[0] && ['Bài ruột', exTitle(st.favs[0][0])], sb.rank[0] && ['Cơ chăm nhất', SUBS[sb.rank[0]][1]]].filter(Boolean).slice(0, 4);
  rows.forEach(([l, v, c], i) => part(YEAR_ROLL + .8 + i * .22, () => { const Y = 1104 + i * 38; x.fillStyle = 'rgba(255,255,255,.09)'; x.fillRect(44, Y - 28, 632, 1.5); T(l, 44, Y, F(25, 400), '#8f949e', 'left', c ? 440 : 190); T(v, 676, Y, F(25, 400), c ? '#f2b544' : '#f4f5f7', 'right', c ? 180 : 420); }));
  T('Gym Log', 44, 1258, F(26), '#6ba0ff');
}
const yearScene = (st, sb) => ({ year: true, fill: sec => { const [m0, m1] = yearSpan(st); return yearFill(sb, m0 + Math.min(1, sec / YEAR_ROLL) * (m1 - m0)); }, gold: sec => sec > YEAR_ROLL + .3 ? sb.gold : null });
function yearFilm(st) { const sb = yearSubs(st.y); filmRun({ on: yearScene(st, sb), len: YEAR_LEN, name: 'gym-log-' + st.y, label: `Quay video năm ${st.y}`, paint: (x, body, q) => yearPaint(x, body, st, sb, q) }); }
async function wrapImage(st) { // 1080 × 1920
  const c = document.createElement('canvas'), x = c.getContext('2d'), sb = yearSubs(st.y), k = 1.5; c.width = FILM_W * k; c.height = FILM_H * k; x.scale(k, k); try { await document.fonts?.ready; } catch (e) { /* the phone's own font then */ }
  if (lvState === 'on' && lv) { try { lv.film.on(yearScene(st, sb), FILM_W * k, 820 * k); yearPaint(x, lv.film.draw(YEAR_LEN, YEAR_LEN), st, sb, YEAR_LEN); } finally { lv?.film.off(); } }
  else { const im = document.querySelector('.yr>.hero img'), b = document.createElement('canvas'); b.width = 720; b.height = 820; if (im?.naturalWidth) { const w = 820 / im.naturalHeight * im.naturalWidth; b.getContext('2d').drawImage(im, (720 - w) / 2, 0, w, 820); } yearPaint(x, b, st, sb, YEAR_LEN); }
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
// a line on the home page around New Year, until the story was opened once
function yearCall() {
  const d = new Date(), y = wrapYear(), near = d.getMonth() === 11 && d.getDate() >= 20 || d.getMonth() === 0 && d.getDate() <= 20; if (!near || S.wrapSeen?.[y]) return '';
  const n = S.workouts.filter(w => new Date(w.startedAt).getFullYear() === y).length; return n < 5 ? '' : `<button class="yr-call" data-act="wrapped"><b>Năm ${y} của bạn</b><span>${n} buổi</span>${ic('chev')}</button>`;
}
