// Wow moments: record celebration mid-workout, full-screen workout summary with a share image,
// a greeting that reads your readiness, and streak milestones. Classic script loaded after main.js.
const STREAK_MILES = [3, 7, 14, 30, 50, 100, 150, 200, 300, 365];
const STREAK_KEY = 'gymlog.streakSeen'; // per device: never touches the synced state
const buzz = p => { try { navigator.vibrate?.(p); } catch (e) {} };

/* ---------- confetti on a canvas over everything ---------- */
function confetti(host, n = 140) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.className = 'wow-cf'; host.appendChild(cv);
  const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr, x = cv.getContext('2d');
  const cols = ['#3d82ff', '#64d2ff', '#ff9f0a', '#bf5af2', '#ffd60a', '#ffffff'];
  const ps = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .42, vx: (Math.random() - .5) * 16 * dpr, vy: (-Math.random() * 15 - 6) * dpr,
    s: (5 + Math.random() * 6) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .35, c: cols[n * Math.random() % cols.length | 0], round: Math.random() < .3 }));
  const t0 = performance.now();
  const step = now => {
    if (!cv.isConnected) return;
    const k = (now - t0) / 1000; x.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += .42 * dpr; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, 1 - Math.max(0, k - 1.8)); x.fillStyle = p.c;
      if (p.round) { x.beginPath(); x.arc(0, 0, p.s / 2, 0, 7); x.fill(); } else x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      x.restore();
    }
    if (k < 3) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}

/* ---------- one overlay layer, queued so moments never stack ---------- */
const wowQ = [];
function wowShow(html, { cls = '', auto = 0, onClose, onOpen, burst = false } = {}) {
  wowQ.push({ html, cls, auto, onClose, onOpen, burst });
  if (wowQ.length === 1) wowNext();
}
function wowNext() {
  const m = wowQ[0]; if (!m) return;
  const el = document.createElement('div');
  el.id = 'wow'; el.className = 'wow ' + m.cls; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.innerHTML = `<div class="wow-in">${m.html}</div>`;
  document.body.appendChild(el); m.onOpen?.(el);
  if (m.burst) setTimeout(() => confetti(el), 120);
  const close = () => {
    if (!el.isConnected) return; clearTimeout(t); el.classList.add('out');
    setTimeout(() => { el.remove(); wowQ.shift(); m.onClose?.(); wowNext(); }, 260);
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-wow]'); if (b) { e.stopPropagation(); wowAct[b.dataset.wow]?.(b, close); return; } if (!e.target.closest('.wow-keep')) close(); });
  const t = m.auto ? setTimeout(close, m.auto) : 0;
  // count the big numbers up
  el.querySelectorAll('[data-count]').forEach(n => { const v = +n.dataset.count, dec = +(n.dataset.dec || 0), t0 = performance.now(), D = 900;
    const f = now => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3); n.textContent = (v * e).toLocaleString('vi-VN', { minimumFractionDigits: dec, maximumFractionDigits: dec }); if (k < 1 && n.isConnected) requestAnimationFrame(f); };
    requestAnimationFrame(f); });
}
const wowAct = {
  close: (b, close) => close(),
  work: b => { // another workout of the same kind: the page stays, only what it shows changes
    const el = b.closest('.wow'), w = S.workouts.find(x => x.id === b.dataset.id); if (!w || w === el.sumW) return;
    el.sumW = w; el.querySelector('.wow-in').innerHTML = workHtml(w); heroFill(); coSum(); el.querySelector('.su-v .on')?.focus({ preventScroll: true });
  },
  routine: b => { const w = S.workouts.find(x => x.id === b.dataset.id); if (w) routineApply(w); b.remove(); },
  reopen: (b, close) => { b.closest('.wow').gone = true; close(); reopenWorkout(b.dataset.id); },
  edit: (b, close) => { b.closest('.wow').gone = true; close(); A.dayEditW({ id: b.dataset.id }); },
  more: b => { b.setAttribute('aria-expanded', b.closest('.su-q').classList.toggle('open')); },
  goto: (b, close) => { b.closest('.wow').gone = true; close(); closeSheet(); if (b.dataset.tab === 'nutrition') foodDay = logDay(); if (b.dataset.tab === 'recovery') recMode = 'set'; A.tab({ tab: b.dataset.tab }); },
  film: b => filmStart(b.dataset.id),
  share: async (b) => { b.disabled = true; try { await shareSummary(b.dataset.id); } finally { b.disabled = false; } },
};

/* ---------- 1. record moment ---------- */
function recordMoment(name, w, r, prevMax, kind) {
  buzz([30, 50, 30, 50, 120]);
  const up = prevMax > 0 ? w - prevMax : 0;
  wowShow(`${niu('up', 'n-wow gold') || `<div class="wow-trophy">${ic('trophy')}</div>`}
    <div class="wow-k" style="color:var(--warn)">${kind === 'e1rm' ? 'Kỷ lục sức mạnh mới' : 'Kỷ lục mới'}</div>
    <div class="wow-big"><span data-count="${w}" data-dec="${w % 1 ? 1 : 0}">0</span><small> kg × ${r}</small></div>
    <div class="wow-sub">${esc(exTitle(name))}</div>
    ${kind === 'e1rm' ? '<div class="wow-sub2">Cùng mức tạ nhưng nhiều rep hơn mọi lần trước</div>' : up > 0 ? `<div class="wow-sub2">Hơn kỷ lục cũ <b>${fmtNum(up)} kg</b></div>` : ''}
    <div class="wow-hint">Chạm để tập tiếp</div>`, { cls: 'wow-pr', auto: 3600, burst: true });
}
if (!WOW_OFF) {
  const baseToggle = A.toggleSet;
  A.toggleSet = d => {
    const a = S.active, ex = a?.exercises[+d.i], s = ex?.sets[+d.j];
    const was = s?.done, name = ex?.name;
    const hist = name ? bestOf(name) : null;
    // best already lifted earlier in this session, so a second heavier set is not a second "first" record
    const sess = ex ? ex.sets.filter((x, k) => k !== +d.j && x.done && x.type !== 'w').reduce((m, x) => ({ w: Math.max(m.w, num(x.w)), e: Math.max(m.e, e1rm(num(x.w), num(x.r))) }), { w: 0, e: 0 }) : null;
    baseToggle(d);
    if (!s || was || !s.done || s.type === 'w' || isCardio(name) || isTimed(name) || !hist || hist.maxW <= 0) return;
    const w = num(s.w), r = num(s.r), e = e1rm(w, r);
    if (w > hist.maxW && w > sess.w) recordMoment(name, w, r, hist.maxW, 'w');
    else if (w >= hist.maxW * .9 && e > hist.best * 1.005 && e > sess.e) recordMoment(name, w, r, hist.maxW, 'e1rm');
  };
}

/* ---------- 2. workout summary ---------- */
const sameKind = (x, w) => w.routineId ? x.routineId === w.routineId : x.name === w.name;
function summaryData(w) {
  const prev = S.workouts.find(x => x.id !== w.id && x.startedAt < w.startedAt && sameKind(x, w));
  const vol = volume(w), pv = prev ? volume(prev) : 0;
  const sets = w.exercises.reduce((a, e) => a + workSets(e.sets).length, 0);
  const mus = [...new Set(w.exercises.flatMap(e => getEx(e.name)?.p || []))].map(m => MUSCLES[m]).filter(Boolean);
  return { vol, pv, diff: pv ? Math.round((vol - pv) / pv * 100) : null, sets, mus, min: Math.round((w.endedAt - w.startedAt) / 6e4), prs: w.prs || [] };
}
const tonsTxt = v => v >= 1000 ? [fmtNum(Math.round(v / 100) / 10), 'tấn'] : [fmtNum(Math.round(v)), 'kg'];
// every exercise with its sets and what it did against the time before
function sumRows(w) {
  const cut = repCuts(w.startedAt); return w.exercises.map(e => {
    const plain = isCardio(e.name) || isTimed(e.name), p = prevSession(e.name, w.startedAt), rec = (w.prs || []).includes(e.name), ws = workSets(e.sets), top = l => plain ? l.reduce((a, s) => a + num(s.r), 0) : Math.max(0, ...l.map(s => e1rm(num(s.w), num(s.r)) || num(s.r)));
    const a = top(ws), b = p ? top(workSets(p.sets)) : 0, d = b ? Math.round((a - b) / b * 100) : null, mx = Math.max(0, ...ws.map(s => num(s.w)));
    return { e, rec, k: rec ? e.sets.findIndex(s => s.type !== 'w' && num(s.w) === mx) : -1, txt: rec ? 'Kỷ lục mới' : d == null ? 'Lần đầu' : d < 0 && cut[e.name] === w.startedAt ? 'Rep mới' : !d ? 'Bằng' : fmtSigned(d) + '%', cls: rec ? 'r' : d > 0 ? 'g' : '' };
  });
}
const exCells = (w, only) => sumRows(only ? { ...w, exercises: w.exercises.filter(only) } : w).map(r => `<div class="su-e"><p><button data-act="showEx" data-name="${esc(r.e.name)}"><i class="ph-s">${exThumbSm(r.e.name)}</i>${esc(exTitle(r.e.name))}</button><em class="${r.cls}">${r.txt}</em></p><div class="${r.e.sets.length > 3 ? 'many' : ''}" style="--n:${Math.max(3, Math.min(5, r.e.sets.length))}">${r.e.sets.map((s, k) => setCell(s, r.e.name, k === r.k)).join('')}</div></div>`).join('');
const sumDate = w => { const s = new Date(w.startedAt).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1); };
const sumTitle = w => String(w.name).split('·').pop().trim() || w.name;
function sumNums(w, d) { // three numbers: [value, unit, label, colour]
  const [vv, vu] = tonsTxt(d.vol);
  const r = raceNow(w), p = r ? r.p : d.diff; // strength against last time; kilos only when there is nothing else to go by
  return [d.vol > 0 ? [vv, vu, 'Khối lượng', ''] : [String(w.exercises.length), '', 'Bài tập', ''], [String(d.sets), '', 'Hiệp', ''], easyDay(w) ? [String(d.min), 'phút', 'Buổi nhẹ', ''] : p == null ? ['Lần đầu', '', 'Buổi này', ''] : [p ? fmtSigned(p) + '%' : 'Ngang', '', r ? 'Sức so lần trước' : 'So với lần trước', p > 0 ? '#4ec98a' : '']];
}
// Volume of the workouts of the same kind around this one, every bar opens its workout
function workBars(w) {
  const all = S.workouts.filter(x => sameKind(x, w)).sort((a, b) => a.startedAt - b.startedAt), i = all.findIndex(x => x.id === w.id), from = Math.max(0, Math.min(i - 4, all.length - 8)), l = all.slice(from, from + 8), v = l.map(volume), mx = Math.max(...v);
  if (l.length < 2 || !(mx > 0)) return '';
  const u = mx >= 1000 ? 1000 : 1, dm = t => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}`; }, end = from + l.length === all.length;
  return `<div class="su-v"><p><span>${end ? `${l.length} buổi ${esc(sumTitle(w))} gần nhất` : `Các buổi ${esc(sumTitle(w))}`}</span><em>Khối lượng, ${u > 1 ? 'tấn' : 'kg'}</em></p><div>${l.map((x, k) => { const on = x.id === w.id; return `<button data-wow="work" data-id="${esc(x.id)}" class="${on ? 'on' : ''}" aria-label="Buổi ${dm(x.startedAt)}, ${tonsTxt(v[k]).join(' ')}"${on ? ' aria-current="true"' : ''}>${on || k === 0 || k === l.length - 1 ? fmtNum(u > 1 ? round1(v[k] / u) : Math.round(v[k])) : ''}<i style="height:${Math.max(3, Math.round(v[k] / mx * 50))}px"></i>${dm(x.startedAt)}</button>`; }).join('')}</div></div>`;
}
function workNext(w, e) { // the weight for next time, only while this is still the latest time the exercise was done
  const reps = w.plan?.find(p => p.name === e.name)?.reps; if (!reps || isCardio(e.name) || isTimed(e.name) || S.workouts.find(x => x.exercises.some(y => y.name === e.name)) !== w) return '';
  const h = weightHint(e.name, reps); return h && h.w > 0 ? `<span class="su-x">Buổi sau: ${h.up ? 'lên' : h.down ? 'giảm còn' : 'giữ'} ${fmtNum(kgShow(e.name, h.w))} ${wUnit(e.name)}${h.reps ? `, cố ${h.reps} rep` : ''}</span>` : '';
}
// Exercises of the session that the routine lacks. One that trains the same muscle as a routine exercise left out today takes its place.
function routineDiff(w) {
  const r = w.routineId && !w.quick && S.routines.find(x => x.id === w.routineId); if (!r) return null;
  const did = w.exercises.map(e => e.name), had = r.exercises.map(e => e.name), plan = (w.plan || []).map(e => e.name), gone = had.filter(n => !plan.includes(n) && !did.includes(n)), out = [];
  for (const n of did.filter(n => !had.includes(n))) { const x = getEx(n), k = gone.findIndex(g => (getEx(g)?.p || []).some(m => x?.p.includes(m))); out.push([n, k < 0 ? null : gone.splice(k, 1)[0]]); }
  return out.length ? { r, out } : null;
}
const routineDiffTxt = d => d.out.length > 1 ? `Đưa ${d.out.length} bài mới vào lịch` : d.out[0][1] ? `Thay trong lịch: ${exTitle(d.out[0][1])} → ${exTitle(d.out[0][0])}` : `Thêm vào lịch: ${exTitle(d.out[0][0])}`;
function routineApply(w) {
  const d = routineDiff(w); if (!d) return; const was = JSON.stringify(d.r.exercises);
  for (const [n, o] of d.out) { const e = w.exercises.find(x => x.name === n), i = o ? d.r.exercises.findIndex(x => x.name === o) : -1, same = o && isTimed(o) === isTimed(n) && isCardio(o) === isCardio(n);
    if (i >= 0) { const { reps, ...rest } = d.r.exercises[i]; d.r.exercises[i] = { ...rest, name: n, ...(same && reps ? { reps } : {}) }; } else d.r.exercises.push({ name: n, sets: Math.max(1, workSets(e.sets).length) }); }
  save(); render(); toast(`Đã cập nhật ${plainName(d.r.name)}`, 6000, () => { d.r.exercises = JSON.parse(was); save(); render(); });
}
// What the latest session changed: muscles that now have their sets this week, protein still to eat today, the session to come
function sumAfter(w) {
  const ws = weekStart(); if (w.startedAt < ws || S.workouts.some(x => x.startedAt > w.startedAt)) return '';
  const now = weekSubs(ws), was = weekSubs(ws, w), full = q => SUB_KEYS.filter(k => q[k].n >= SUBS[k][3]), a = full(now), b = full(was), add = a.filter(k => !b.includes(k)), pc = n => (n / SUB_KEYS.length * 100).toFixed(1);
  const names = add.slice(0, 3).map(k => SUBS[k][1]).join('; ') + (add.length > 3 ? ` và ${add.length - 3} cơ nữa` : ''), st = schedState(), d = st && Object.keys(st.plan).map(Number).sort((x, y) => x - y)[0], r = d && st.plan[d];
  const today = dayKey(w.startedAt) === dayKey(), p = today && S.profile ? Math.round(targets(S.profile).protein - dayTotals(dayKey()).p) : 0;
  return `<div class="su-z"><h2>Sau buổi này</h2>
    <button data-wow="goto" data-tab="recovery"><span class="grow">Cơ đủ hiệp tuần này<small>${add.length ? 'Vừa đủ: ' + esc(names) : 'Chưa thêm cơ nào đủ'}</small><i><u style="width:${pc(a.length)}%"></u><u class="o" style="width:${pc(b.length)}%"></u></i></span><b>${a.length}<small>/${SUB_KEYS.length}</small></b></button>
    ${p >= 10 ? `<button data-wow="goto" data-tab="nutrition"><span class="grow">Đạm còn thiếu hôm nay</span><b>${p}<small> g</small></b></button>` : ''}
    ${r ? `<button data-wow="goto" data-tab="workout">${figHtml(figOf(r.exercises))}<span class="grow">Buổi tới: ${esc(plainName(r.name))}<small>${dayAhead(d)}, khoảng ${estMinutes(r.exercises)} phút</small></span>${ic('chev')}</button>` : ''}</div>`;
}
function workHtml(w, offer) {
  const d = summaryData(w), q = niuRoast(w), s = heroSpec(w.exercises), lit = s.main.length, rev = reviewWorkout(w), a = w.ai, last = !S.workouts.some(x => x.startedAt > w.startedAt && sameKind(x, w)); // advice for next time makes no sense once next time has been
  const notes = rev.items.filter(i => i[2] !== 'row' && (!q || i[0] === 'info')), list = notes.length ? revList(notes, 'rv') : '', more = q ? q.more.map(x => `<p>${esc(x)}</p>`).join('') + (last ? niuFix(q) : '') + list : '';
  return `<div class="su wow-keep${lit ? '' : ' flat'}">${lit ? `<div class="su-b${s.cam === 'up' ? '' : ' fit'}">${heroHtml(w.exercises, 'tabindex="-1" aria-hidden="true"')}</div>` : ''}
    <div class="su-c"><div class="su-h"><div><h1>${esc(sumTitle(w))}</h1><p class="su-d">${esc(sumDate(w))}, ${d.min} phút</p></div><div class="su-s"><b>${rev.score}</b>điểm</div></div>
    <div class="su-n">${sumNums(w, d).map(([v, u, l, c]) => `<div><b${c ? ` style="color:${c}"` : ''}${v.length > 6 ? ' class="s"' : ''}>${esc(v)}${u ? `<small>${u}</small>` : ''}</b><span>${l}</span></div>`).join('')}</div>
    ${workBars(w)}${q ? `<div class="su-q"><button data-wow="more" aria-expanded="false">${niuHead('su-niu', q.mood)}<span class="grow">${esc(q.say)}</span>${more ? ic('chev') : ''}</button>${more ? `<div>${more}</div>` : ''}</div>` : list}
    ${sumRows(w).map(r => `<div class="su-e"><p><button data-act="showEx" data-name="${esc(r.e.name)}"><i class="ph-s">${exThumbSm(r.e.name)}</i>${esc(exTitle(r.e.name))}</button><em class="${r.cls}">${r.txt}</em></p><div class="${r.e.sets.length > 3 ? 'many' : ''}" style="--n:${Math.max(3, Math.min(5, r.e.sets.length))}">${r.e.sets.map((s, k) => setCell(s, r.e.name, k === r.k)).join('')}</div>${workNext(w, r.e)}</div>`).join('')}${sumAfter(w)}
    <div class="su-a">${canReopen(w) ? `<button data-wow="reopen" data-id="${w.id}">${ic('play')} Tập tiếp buổi này</button>` : ''}${last && Date.now() - w.endedAt < 7 * 864e5 ? (z => z ? `<button data-wow="routine" data-id="${w.id}">${ic('refresh')}<span>${esc(routineDiffTxt(z))}</span></button>` : '')(routineDiff(w)) : ''}${offer ? `<button data-act="saveOffer">${ic('plus')} Lưu vào lịch tập</button>` : ''}<button data-act="stretch" data-id="${w.id}">${ic('pulse')} Giãn cơ<em>${Math.round(stretchesFor(musclesOf(w)).reduce((a, s) => a + s[2] * (s[3] ? 2 : 1), 0) / 60)} phút</em></button><button data-wow="edit" data-id="${w.id}">${ic('edit')} Sửa buổi này</button>
      <div id="aiBoxW">${a ? aiReviewHtml(a) : ''}<button data-act="aiReview" data-id="${w.id}">${ic('bolt')} ${a ? 'AI nhận xét lại' : 'AI nhận xét chi tiết'}${hasKey() ? aiProv() === 'gemini' ? '' : '<em>khoảng 750đ</em>' : '<em>cần API key</em>'}</button></div></div></div>
    <div class="su-f"><button class="cta line" data-wow="share" data-id="${w.id}">${lit && filmOk() ? 'Ảnh' : 'Lưu ảnh'}</button>${lit && filmOk() ? `<button class="cta line" data-wow="film" data-id="${w.id}">Video</button>` : ''}<button class="cta" data-wow="close">Xong</button></div></div>`;
}
// The page of one workout: right after finishing (done) and when an old one is opened. It lies under the sheets,
// so a sheet that was open is put away first and comes back afterwards
function workPage(w, { done = false, offer = false } = {}) {
  const q = done ? niuRoast(w) : null, prs = (w.prs || []).length; let back = null, page = null;
  if (done) buzz(q?.mood === 'mad' ? [90, 50, 90] : prs ? [40, 60, 40, 60, 160] : [60]);
  wowShow(workHtml(w, offer), { cls: 'wow-sum' + (q?.mood === 'mad' ? ' mad' : ''), burst: done && prs > 0,
    onOpen: el => { page = el; el.sumW = w; if (!$('#sheet').hidden) { back = $('#sheetPanel').firstElementChild; $('#sheet').hidden = true; } heroFill(); coSum(); },
    onClose: () => { if (back?.isConnected && !page.gone) $('#sheet').hidden = false; } });
}
// 1080×1920 story image of a workout in the look of the summary page: the lit body, the numbers, the sets
async function summaryImage(w) {
  const d = summaryData(w), c = document.createElement('canvas'); c.width = 1080; c.height = 1920; await document.fonts?.ready;
  const x = c.getContext('2d'), F = (s, wt = 500) => `${wt} ${s}px Geist, -apple-system, "SF Pro Display", sans-serif`, MUT = '#8f949e', GOLD = '#f2b544';
  const T = (t, X, Y, f, col, al = 'left') => { x.font = f; x.fillStyle = col; x.textAlign = al; x.fillText(t, X, Y); return x.measureText(t).width; }, fit = (t, f, max) => { x.font = f; if (x.measureText(t).width <= max) return t; while (t.length > 3 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  x.fillStyle = '#08090b'; x.fillRect(0, 0, 1080, 1920);
  const s = heroSpec(w.exercises), blob = s.main.length ? await heroJobs.get(heroKey(s)) || await kvGet(heroKey(s)).catch(() => null) : null; let y = 250;
  if (blob) { // the body fills the upper part and sinks into the dark
    const im = new Image(), u = URL.createObjectURL(blob); im.src = u; await im.decode(); URL.revokeObjectURL(u); const up = { up: -70, low: 0 }[s.cam] ?? 60, iw = s.cam === 'up' ? 1080 : 960 * im.width / im.height; x.save(); x.beginPath(); x.rect(0, 0, 1080, 960); x.clip(); x.drawImage(im, (1080 - iw) / 2, up, iw, iw * im.height / im.width); x.restore();
    const g = x.createLinearGradient(0, 600, 0, 960); g.addColorStop(0, 'rgba(8,9,11,0)'); g.addColorStop(1, '#08090b'); x.fillStyle = g; x.fillRect(0, 600, 1080, 360); y = 915;
    for (const q of coSumItems(w, 1080, 960, 0, up)) { // the same lines as on the page
      const l = q.side === 'l', X = l ? 64 : 1016, k = l ? 320 : 760, Y = Math.max(230, Math.min(620, q.y - 200)); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(k, Y); x.lineTo(X, Y); x.stroke();
      x.fillStyle = q.col; x.globalAlpha = .3; x.beginPath(); x.arc(q.x, q.y, 19, 0, 7); x.fill(); x.globalAlpha = 1; x.fillStyle = '#fff'; x.beginPath(); x.arc(q.x, q.y, 7, 0, 7); x.fill();
      const nm = SUBS[q.k][1].split(/(?<=,) /); nm.forEach((t, i) => T(fit(t, F(34, 400), 330), X, Y - 84 - (nm.length - 1 - i) * 42, F(34, 400), '#c9ced8', l ? 'left' : 'right')); x.font = F(34, 400); const uw = x.measureText(' hiệp').width; if (l) { const nw = T(q.num, X, Y - 18, F(66, 400), q.col); T(' hiệp', X + nw, Y - 18, F(34, 400), MUT); } else { T(' hiệp', X, Y - 18, F(34, 400), MUT, 'right'); T(q.num, X - uw, Y - 18, F(66, 400), q.col, 'right'); }
    }
  }
  T(fit(sumTitle(w), F(118), 950), 64, y, F(118), '#f4f5f7'); T(`${sumDate(w)}, ${d.min} phút`, 66, y + 66, F(40, 400), MUT); y += 210;
  sumNums(w, d).forEach(([v, u, l, col], i) => { const X = 64 + i * 325, f = F(v.length > 6 ? 58 : 92, 400), nw = T(v, X, y, f, col || '#f4f5f7'); if (u) T(u, X + nw + 10, y, F(40, 400), MUT); T(l, X, y + 54, F(36, 400), MUT); }); y += 150;
  const rows = sumRows(w), room = Math.floor((1790 - y) / 158), list = rows.length > room ? rows.slice(0, room) : rows;
  for (const r of list) {
    x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(64, y - 44, 952, 2); T(r.txt, 1016, y + 4, F(34, 400), { r: GOLD, g: '#4ec98a' }[r.cls] || MUT, 'right'); T(fit(exTitle(r.e.name), F(38), 690), 64, y + 4, F(38), '#f4f5f7');
    const cells = r.e.sets.slice(0, 5), n = Math.max(3, cells.length), cw = (952 - (n - 1) * 14) / n; cells.forEach((s, k) => { const X = 64 + k * (cw + 14), hit = k === r.k; x.fillStyle = hit ? 'rgba(242,181,68,.16)' : '#14161b'; x.beginPath(); x.roundRect(X, y + 24, cw, 70, 20); x.fill(); if (hit) { x.strokeStyle = 'rgba(242,181,68,.6)'; x.lineWidth = 2.5; x.stroke(); } T(fit(fmtSet(s, r.e.name), F(34), cw - 16), X + cw / 2, y + 71, F(34), hit ? GOLD : '#f4f5f7', 'center'); }); y += 158;
  }
  T('Gym Log', 64, 1862, F(40), '#6ba0ff'); if (rows.length > list.length) T(`và ${rows.length - list.length} bài nữa`, 1016, 1862, F(34, 400), MUT, 'right');
  return c;
}
async function shareSummary(id) {
  const w = S.workouts.find(x => x.id === id); if (!w) return;
  const cv = await summaryImage(w), blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], 'gym-log-buoi-tap.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
if (!WOW_OFF) {
  const baseFinish = A.finishWorkout;
  A.finishWorkout = (...args) => {
    const before = S.workouts[0]?.id;
    baseFinish(...args);
    const w = S.workouts[0];
    if (w && w.id !== before && !S.active) { tierMoment(w); streakCheck(); niuGrow(); }
  };
}

/* ---------- 3. streak milestones ---------- */
function streakCheck() {
  if (WOW_OFF) return;
  const n = streakDays(), hit = STREAK_MILES.filter(m => n >= m).pop();
  const seen = +localStorage.getItem(STREAK_KEY) || 0;
  try { localStorage.setItem(STREAK_KEY, hit || 0); } catch (e) { return; } // drops back when the streak breaks, so the next run is celebrated again
  if (!hit || seen >= hit) return;
  buzz([20, 40, 20, 40, 20, 40, 200]);
  const next = STREAK_MILES.find(m => m > hit);
  wowShow(`${niu('go', 'n-wow') || `<div class="wow-flame">${ic('flame')}</div>`}
    <div class="wow-big"><span data-count="${n}">0</span></div>
    <div class="wow-k" style="color:var(--orange)">ngày tập liên tiếp</div>
    <div class="wow-sub">${hit >= 100 ? 'Rất ít người đi được tới đây.' : hit >= 30 ? 'Không bỏ buổi nào. Đây đã là thói quen.' : hit >= 7 ? 'Không bỏ buổi nào. Giữ nhịp này nhé.' : 'Khởi đầu tốt. Đừng để đứt chuỗi.'}</div>
    ${next ? `<div class="wow-sub2">Mốc tiếp theo: ${next} ngày</div>` : ''}
    <div class="wow-hint">Chạm để tiếp tục</div>`, { cls: 'wow-streak', burst: true });
}
// existing streaks count from now on: mark the reached milestone as seen on first run, celebrate later ones
if (!WOW_OFF && localStorage.getItem(STREAK_KEY) == null && S.workouts.length) try { localStorage.setItem(STREAK_KEY, STREAK_MILES.filter(m => streakDays() >= m).pop() || 0); } catch (e) { /* full */ }
