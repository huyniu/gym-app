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
function wowShow(html, { cls = '', auto = 0, onClose, burst = false } = {}) {
  wowQ.push({ html, cls, auto, onClose, burst });
  if (wowQ.length === 1) wowNext();
}
function wowNext() {
  const m = wowQ[0]; if (!m) return;
  const el = document.createElement('div');
  el.id = 'wow'; el.className = 'wow ' + m.cls; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.innerHTML = `<div class="wow-in">${m.html}</div>`;
  document.body.appendChild(el);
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
function summaryData(w) {
  const prev = S.workouts.find(x => x.id !== w.id && x.startedAt < w.startedAt && (w.routineId ? x.routineId === w.routineId : x.name === w.name));
  const vol = volume(w), pv = prev ? volume(prev) : 0;
  const sets = w.exercises.reduce((a, e) => a + workSets(e.sets).length, 0);
  const mus = [...new Set(w.exercises.flatMap(e => getEx(e.name)?.p || []))].map(m => MUSCLES[m]).filter(Boolean);
  return { vol, pv, diff: pv ? Math.round((vol - pv) / pv * 100) : null, sets, mus, min: Math.round((w.endedAt - w.startedAt) / 6e4), prs: w.prs || [] };
}
const tonsTxt = v => v >= 1000 ? [fmtNum(Math.round(v / 100) / 10), 'tấn'] : [fmtNum(Math.round(v)), 'kg'];
function workoutSummary(w) {
  const d = summaryData(w), [vv, vu] = tonsTxt(d.vol), q = niuOn() ? niuRoast(w) : null;
  buzz(q?.bad ? [90, 50, 90] : d.prs.length ? [40, 60, 40, 60, 160] : [60]);
  const card = (k, html, c = '', i) => `<div class="wow-card" style="animation-delay:${.25 + i * .12}s"><small>${k}</small><b style="${c ? `color:${c}` : ''}">${html}</b></div>`;
  wowShow(`${q ? `${niu(q.mood, 'n-wow sum')}<div class="rq-say">${niuWords(q.say)}</div>` : ''}<div class="wow-k">Xong buổi · ${d.min} phút</div>
    <div class="wow-title">${esc(w.name)}</div>
    <div class="wow-grid wow-keep">
      ${card('Khối lượng', `<span data-count="${vu === 'tấn' ? Math.round(d.vol / 100) / 10 : Math.round(d.vol)}" data-dec="${vu === 'tấn' ? 1 : 0}">0</span><small> ${vu}</small>`, 'var(--accent)', 0)}
      ${card('Hiệp', `<span data-count="${d.sets}">0</span>`, '', 1)}
      ${card('Kỷ lục', `<span data-count="${d.prs.length}">0</span><small> mới</small>`, d.prs.length ? 'var(--warn)' : '', 2)}
      ${card('So với lần trước', d.diff == null ? 'Lần đầu' : `${d.diff >= 0 ? '+' : '−'}${Math.abs(d.diff)}%`, d.diff == null ? '' : d.diff >= 0 ? 'var(--ok)' : 'var(--orange)', 3)}
    </div>
    ${d.prs.length ? `<div class="wow-prs wow-keep" style="animation-delay:.8s">${ic('trophy')} ${d.prs.map(n => esc(exTitle(n))).join(' · ')}</div>` : ''}
    ${q ? niuFix(q) : ''}${!q && d.mus.length ? `<div class="wow-mus wow-keep" style="animation-delay:.9s">${d.mus.slice(0, 8).map(m => `<span>${esc(m)}</span>`).join('')}</div>` : ''}
    <div class="wow-btns wow-keep"><button class="btn" data-wow="share" data-id="${w.id}">${ic('download')} Ảnh tổng kết</button><button class="btn primary" data-wow="close">Xong</button></div>`,
  { cls: 'wow-sum' + (q ? ' has-rq' : '') + (q?.bad ? ' mad' : ''), burst: d.prs.length > 0 });
}
// 1080×1920 story image of a workout, drawn on a canvas
function summaryImage(w) {
  const d = summaryData(w), c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d'), F = (s, wt = 800) => `${wt} ${s}px -apple-system, "SF Pro Display", Inter, sans-serif`;
  x.fillStyle = '#000'; x.fillRect(0, 0, 1080, 1920);
  const g = x.createRadialGradient(540, 80, 40, 540, 80, 900); g.addColorStop(0, 'rgba(61,130,255,.34)'); g.addColorStop(1, 'rgba(61,130,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1100);
  x.fillStyle = '#8e8e93'; x.font = F(40, 600); x.fillText(new Date(w.startedAt).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }) + ` · ${d.min} phút`, 90, 230);
  x.fillStyle = '#fff'; x.font = F(104); let title = w.name; while (x.measureText(title).width > 900 && title.length > 4) title = title.slice(0, -2) + '…'; x.fillText(title, 90, 360);
  const [vv, vu] = tonsTxt(d.vol), stats = [['Khối lượng', vv, vu, '#3d82ff'], ['Hiệp', String(d.sets), '', '#fff'], ['Kỷ lục mới', String(d.prs.length), '', d.prs.length ? '#ffd60a' : '#fff'], ['So với lần trước', d.diff == null ? '—' : `${d.diff >= 0 ? '+' : '−'}${Math.abs(d.diff)}%`, '', d.diff == null ? '#fff' : d.diff >= 0 ? '#30d158' : '#ff9f0a']];
  stats.forEach(([k, v, u, col], i) => {
    const cx = 90 + (i % 2) * 460, cy = 470 + (i / 2 | 0) * 330;
    x.fillStyle = '#1c1c1e'; x.beginPath(); x.roundRect(cx, cy, 440, 300, 44); x.fill();
    x.fillStyle = '#8e8e93'; x.font = F(38, 600); x.fillText(k, cx + 44, cy + 84);
    x.fillStyle = col; x.font = F(120); x.fillText(v, cx + 40, cy + 230); if (u) { const tw = x.measureText(v).width; x.fillStyle = '#8e8e93'; x.font = F(48, 700); x.fillText(' ' + u, cx + 40 + tw, cy + 230); }
  });
  let y = 1220;
  const fit = (t, max) => { if (x.measureText(t).width <= max) return t; while (t.length > 4 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  x.fillStyle = '#ffd60a'; x.font = F(44, 700);
  for (const n of d.prs.slice(0, 3)) { x.fillText(fit('🏆 ' + exTitle(n), 900), 90, y); y += 68; }
  if (d.prs.length) y += 30;
  x.fillStyle = '#8e8e93'; x.font = F(38, 600); if (d.mus.length) x.fillText('Đã tập', 90, y); y += 92;
  x.font = F(40, 700); let lx = 90;
  for (const m of d.mus.slice(0, 9)) { const tw = x.measureText(m).width + 64; if (lx + tw > 990) { lx = 90; y += 96; } x.fillStyle = '#1c1c1e'; x.beginPath(); x.roundRect(lx, y - 52, tw, 76, 38); x.fill(); x.fillStyle = '#fff'; x.fillText(m, lx + 32, y); lx += tw + 16; }
  x.fillStyle = '#3d82ff'; x.font = F(54); x.fillText('Gym Log', 90, 1810);
  return c;
}
async function shareSummary(id) {
  const w = S.workouts.find(x => x.id === id); if (!w) return;
  const blob = await new Promise(r => summaryImage(w).toBlob(r, 'image/png')), file = new File([blob], 'gym-log-buoi-tap.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
if (!WOW_OFF) {
  const baseFinish = A.finishWorkout;
  A.finishWorkout = (...args) => {
    const before = S.workouts[0]?.id;
    baseFinish(...args);
    const w = S.workouts[0];
    if (w && w.id !== before && !S.active) { workoutSummary(w); streakCheck(); niuGrow(); }
  };
}

/* ---------- 3. streak milestones ---------- */
function streakCheck() {
  if (WOW_OFF) return;
  const n = streakDays(), hit = STREAK_MILES.filter(m => n >= m).pop();
  const seen = +localStorage.getItem(STREAK_KEY) || 0;
  localStorage.setItem(STREAK_KEY, hit || 0); // drops back when the streak breaks, so the next run is celebrated again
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
if (!WOW_OFF && localStorage.getItem(STREAK_KEY) == null && S.workouts.length) localStorage.setItem(STREAK_KEY, STREAK_MILES.filter(m => streakDays() >= m).pop() || 0);
