// Account, multi-device sync, friends and push notifications (server: github.com/huyniu/gym-app-server).
// Optional: the app works fully without signing in. Never sent to the server: the body photo vault, AI keys,
// meal photos, the workout in progress, and the AI coach chat.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const CLOUD_KEY = 'gymlog.cloud';
const SERVER_DEFAULT = 'https://gymlog-server.onrender.com';
const CLOUD_TEST = /[?&]test\b/.test(location.search); // smoke tests never touch the real account
let cloud = (() => { try { return CLOUD_TEST ? {} : JSON.parse(localStorage.getItem(CLOUD_KEY)) || {}; } catch (e) { return {}; } })();
const cloudSave = () => { if (CLOUD_TEST) return; try { localStorage.setItem(CLOUD_KEY, JSON.stringify(cloud)); } catch (e) {} };
const cloudOn = () => !!cloud.token;
const cloudUrl = () => (cloud.url || SERVER_DEFAULT).replace(/\/+$/, '');

async function api(path, opt = {}) {
  const ctl = new AbortController();
  const slow = setTimeout(() => opt.onSlow && opt.onSlow(), 5000), kill = setTimeout(() => ctl.abort(), opt.timeout || 100000);
  try {
    const r = await fetch(cloudUrl() + path, {
      method: opt.method || (opt.body ? 'POST' : 'GET'), keepalive: !!opt.keepalive, signal: ctl.signal,
      headers: { ...(opt.body ? { 'Content-Type': 'application/json' } : {}), ...(cloud.token ? { Authorization: 'Bearer ' + cloud.token } : {}) },
      body: opt.body ? JSON.stringify(opt.body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && cloud.token && !path.startsWith('/api/auth')) { cloudLogout(true); throw new Error('Phiên đăng nhập đã hết, hãy đăng nhập lại'); }
    if (!r.ok) throw new Error(j.error || `Máy chủ lỗi (${r.status})`);
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Máy chủ không phản hồi, thử lại sau');
    if (e instanceof TypeError) throw new Error('Không kết nối được máy chủ');
    throw e;
  } finally { clearTimeout(slow); clearTimeout(kill); }
}
const wakeToast = () => toast('Máy chủ đang thức dậy, đợi khoảng 1 phút…', 5000);

/* ---------- sync: every record is its own item; the server keeps the latest write of each ---------- */
const SYNC_SKIP = new Set(['active', 'photos', 'mealQueue', 'chat', 'vLastAdd', 'vPoses', 'vDays', 'bodyRev', 'photoAt', 'lastBackup', 'checkShown',
  'sleepSince', 'workouts', 'routines', 'body', 'food', 'sleep', 'water']);
const SYNC_ID = /^[A-Za-z0-9_.:\-]{1,64}$/;
function hashOf(v) { const s = JSON.stringify(v) ?? ''; let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); }
// Records made by old versions may have no id; give them one so they can sync.
function syncIds() {
  let changed = false;
  const fix = x => { if (x && typeof x === 'object' && !(x.id && SYNC_ID.test(String(x.id)))) { x.id = uid(); changed = true; } };
  (S.workouts || []).forEach(fix); (S.routines || []).forEach(fix); (S.body || []).forEach(fix);
  for (const list of Object.values(S.food || {})) (list || []).forEach(fix);
  return changed;
}
function syncItems() {
  const m = new Map(), put = (kind, id, data) => { id = String(id); if (SYNC_ID.test(id) && data != null) m.set(kind + '/' + id, { kind, id, data }); };
  for (const w of S.workouts || []) put('workout', w.id, w);
  for (const r of S.routines || []) put('routine', r.id, r);
  for (const b of S.body || []) put('body', b.id, b);
  for (const [day, list] of Object.entries(S.food || {})) for (const f of list || []) put('food', f.id, { ...f, day });
  for (const [k, v] of Object.entries(S.sleep || {})) put('sleep', k, v);
  for (const [k, v] of Object.entries(S.water || {})) put('water', k, v);
  for (const [k, v] of Object.entries(S)) if (!SYNC_SKIP.has(k)) put('kv', k, v);
  return m;
}
function syncLocal(kind, id) {
  if (kind === 'workout') return (S.workouts || []).find(x => x.id === id);
  if (kind === 'routine') return (S.routines || []).find(x => x.id === id);
  if (kind === 'body') return (S.body || []).find(x => x.id === id);
  if (kind === 'food') { for (const [day, list] of Object.entries(S.food || {})) { const f = (list || []).find(x => x.id === id); if (f) return { ...f, day }; } return undefined; }
  if (kind === 'sleep' || kind === 'water') return (S[kind] || {})[id];
  if (kind === 'kv') return SYNC_SKIP.has(id) ? undefined : S[id];
}
function syncSet(kind, id, data) {
  const upsert = (arr, x) => { const i = arr.findIndex(y => y.id === id); if (i >= 0) arr[i] = x; else arr.push(x); };
  if (kind === 'workout') upsert(S.workouts = S.workouts || [], data);
  else if (kind === 'routine') upsert(S.routines = S.routines || [], data);
  else if (kind === 'body') upsert(S.body = S.body || [], data);
  else if (kind === 'food') { syncDel('food', id); const { day, ...f } = data; if (day) (S.food[day] = S.food[day] || []).push(f); }
  else if (kind === 'sleep' || kind === 'water') (S[kind] = S[kind] || {})[id] = data;
  else if (kind === 'kv' && !SYNC_SKIP.has(id)) S[id] = data;
}
function syncDel(kind, id) {
  if (kind === 'workout') S.workouts = (S.workouts || []).filter(x => x.id !== id);
  else if (kind === 'routine') S.routines = (S.routines || []).filter(x => x.id !== id);
  else if (kind === 'body') S.body = (S.body || []).filter(x => x.id !== id);
  else if (kind === 'food') for (const [day, list] of Object.entries(S.food || {})) { const n = (list || []).filter(x => x.id !== id); if (n.length !== (list || []).length) { if (n.length) S.food[day] = n; else delete S.food[day]; } }
  else if (kind === 'sleep' || kind === 'water') { if (S[kind]) delete S[kind][id]; }
  else if (kind === 'kv' && !SYNC_SKIP.has(id)) delete S[id];
}
// Remote records are applied unless this device has a newer unsent change to the same record (that one is sent next and wins).
function applyRemote(list, sent, first) {
  const snap = cloud.snap = cloud.snap || {};
  let touched = false;
  for (const c of list || []) {
    const k = c.kind + '/' + c.id, local = syncLocal(c.kind, c.id) ?? undefined, lh = local === undefined ? undefined : hashOf(local);
    if (sent.has(k)) { snap[k] = c.deleted ? undefined : sent.get(k); if (c.deleted) delete snap[k]; continue; }
    const pending = lh !== snap[k];
    if (pending && !first) continue;
    if (c.deleted) { if (local !== undefined) { syncDel(c.kind, c.id); touched = true; } delete snap[k]; }
    else { syncSet(c.kind, c.id, c.data); const now = hashOf(syncLocal(c.kind, c.id)); if (now !== lh) touched = true; snap[k] = now; } // hash the stored copy: field order may differ
  }
  if (touched) {
    S.workouts.sort((a, b) => b.startedAt - a.startedAt);
    (S.body || []).sort((a, b) => a.t - b.t);
    for (const l of Object.values(S.food || {})) l.sort((a, b) => (a.t || 0) - (b.t || 0));
  }
  return touched;
}
let syncBusy = false, syncAgain = false, syncTimer = null, syncApplying = false;
function syncSoon(ms = 5000) { if (!cloudOn() || syncApplying) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(), ms); }
async function syncNow(manual) {
  if (!cloudOn()) return false;
  if (syncBusy) { syncAgain = true; return false; }
  syncBusy = true; clearTimeout(syncTimer);
  let touched = false, ok = true;
  try {
    let first = !cloud.seq;
    for (let round = 0; round < 40; round++) {
      if (syncIds()) { syncApplying = true; save(); syncApplying = false; }
      const items = syncItems(), snap = cloud.snap = cloud.snap || {}, changes = [];
      if (!first) {
        for (const [k, it] of items) if (snap[k] !== hashOf(it.data)) changes.push(it);
        for (const k of Object.keys(snap)) if (!items.has(k)) { const i = k.indexOf('/'); changes.push({ kind: k.slice(0, i), id: k.slice(i + 1), deleted: true }); }
      }
      const batch = changes.slice(0, 300), sent = new Map(batch.map(c => [c.kind + '/' + c.id, c.deleted ? undefined : hashOf(c.data)]));
      const r = await api('/api/sync', { body: { since: cloud.seq || 0, changes: batch }, onSlow: manual ? wakeToast : null });
      if (applyRemote(r.changes, sent, first)) touched = true;
      cloud.seq = r.seq; cloudSave();
      const wasFirst = first; first = wasFirst && r.more; // keep taking the server's copy until the first download is complete
      if (!r.more && !wasFirst && batch.length === changes.length) break;
    }
    cloud.at = Date.now(); cloud.err = null;
  } catch (e) { ok = false; cloud.err = e.message; if (manual) toast(e.message, 4000); }
  cloudSave(); syncBusy = false;
  if (touched) { syncApplying = true; save(); syncApplying = false; if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && $('#sheet').hidden) render(); }
  if (syncAgain) { syncAgain = false; syncSoon(500); }
  return ok;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncSoon(300); });
setInterval(() => { if (document.visibilityState === 'visible') syncSoon(100); }, 3 * 60e3);

/* ---------- sign in / out ---------- */
async function cloudAuth(mode) {
  const u = $('#clU')?.value.trim().toLowerCase(), p = $('#clP')?.value, n = $('#clN')?.value.trim();
  const url = $('#clUrl')?.value.trim(); if (url) cloud.url = url;
  if (!u || !p || (mode === 'register' && !n)) { toast('Điền đủ các ô'); return; }
  const btn = $('#clGo'); if (btn) { btn.disabled = true; btn.innerHTML = `${ic('refresh')} Đang kết nối…`; }
  try {
    const r = await api('/api/auth/' + mode, { body: mode === 'register' ? { username: u, password: p, name: n } : { username: u, password: p }, onSlow: wakeToast });
    cloud = { url: cloud.url, token: r.token, user: r.user, seq: 0, snap: {} }; cloudSave();
    toast(mode === 'register' ? `Đã tạo tài khoản ${r.user.username}` : `Chào ${r.user.name}`);
    cloudTz();
    openCloud();
    await syncNow(true);
    if ($('#clSync')) openCloud();
  } catch (e) { toast(e.message, 4000); if (btn) { btn.disabled = false; btn.textContent = mode === 'register' ? 'Tạo tài khoản' : 'Đăng nhập'; } }
}
function cloudTz() { try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (tz && tz !== cloud.user?.tz) api('/api/me', { method: 'PUT', body: { tz } }).then(u => { cloud.user = u; cloudSave(); }).catch(() => {}); } catch (e) {} }
function cloudLogout(expired) {
  const url = cloud.url; cloud = url ? { url } : {}; cloudSave();
  if (expired) toast('Phiên đăng nhập đã hết, hãy đăng nhập lại', 4000);
  if ($('#clSync') || $('#clGo')) openCloud();
}

/* ---------- push notifications ---------- */
const b64u = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
async function pushEnable() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.Notification) {
    toast(/iPhone|iPad/.test(navigator.userAgent) && !standalone() ? 'Trên iPhone: bấm Chia sẻ → Thêm vào MH chính, rồi mở app từ màn hình chính để bật thông báo' : 'Trình duyệt này không hỗ trợ thông báo', 6000);
    return;
  }
  try {
    if (await Notification.requestPermission() !== 'granted') { toast('Bạn chưa cho phép thông báo. Bật lại trong Cài đặt → Thông báo.', 5000); return; }
    const { key } = await api('/api/push/key', { onSlow: wakeToast });
    if (!key) { toast('Máy chủ chưa bật thông báo'); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options?.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== key) { await sub.unsubscribe(); sub = null; }
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
    await api('/api/push/sub', { body: sub.toJSON() });
    cloud.push = true; cloudSave(); toast('Đã bật thông báo'); openCloud();
  } catch (e) { toast(e.message || 'Không bật được thông báo', 4000); }
}
async function pushOff() {
  try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { await api('/api/push/unsub', { body: { endpoint: sub.endpoint } }).catch(() => {}); await sub.unsubscribe(); } } catch (e) {}
  cloud.push = false; cloudSave(); openCloud();
}
// Rest timer: while the phone is locked the page cannot beep, so the server sends a notification when the rest ends.
document.addEventListener('visibilitychange', () => {
  if (!cloudOn() || !cloud.push) return;
  if (document.visibilityState === 'hidden') {
    const left = Math.round((restEnd - Date.now()) / 1000);
    if (S.active && left >= 8) { cloud.restPush = true; api('/api/push/later', { keepalive: true, body: { tag: 'rest', inSec: left, title: 'Hết giờ nghỉ ⏱️', body: `Vào hiệp tiếp theo · ${S.active.name || 'buổi tập'}` } }).catch(() => {}); }
  } else if (cloud.restPush) { cloud.restPush = false; api('/api/push/later/rest', { method: 'DELETE' }).catch(() => {}); }
});

/* ---------- account sheet: sync status, notifications, reminders, friends ---------- */
let clMode = 'login', clSocial = null;
function openCloud() {
  if (!cloudOn()) {
    openSheet(`<div class="sheet-h"><h3>Tài khoản & bạn bè</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <div class="muted small" style="margin-bottom:12px">Không bắt buộc. Đăng nhập để <b style="color:var(--text)">đồng bộ giữa các máy</b>, <b style="color:var(--text)">tập cùng bạn bè</b> và nhận <b style="color:var(--text)">thông báo</b>.
        Không bao giờ gửi lên máy chủ: kho ảnh body, khóa AI, ảnh bữa ăn.</div>
      <div class="seg">${[['login', 'Đăng nhập'], ['register', 'Tạo tài khoản']].map(([k, l]) => `<button class="${clMode === k ? 'on' : ''}" data-act="clMode" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="cl-form">
        <input id="clU" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Tên đăng nhập (vd: huy.gym)">
        <input id="clP" type="password" autocomplete="${clMode === 'register' ? 'new-password' : 'current-password'}" placeholder="Mật khẩu${clMode === 'register' ? ' (ít nhất 8 ký tự)' : ''}">
        ${clMode === 'register' ? '<input id="clN" maxlength="40" placeholder="Tên hiển thị cho bạn bè">' : ''}
        <button class="btn primary big" id="clGo" data-act="clAuth">${clMode === 'register' ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
      </div>
      <details class="mt"><summary class="muted small">Máy chủ</summary><input id="clUrl" class="mt" value="${esc(cloudUrl())}" autocapitalize="none" spellcheck="false"></details>`);
    return;
  }
  const u = cloud.user || {}, rd = new Set(String(u.remindDays || schedSeq().map(r => r.day).join(',')).split(',').filter(Boolean));
  openSheet(`<div class="sheet-h"><h3>${esc(u.name || 'Tài khoản')}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="card cl-sync"><div class="row gap"><span class="grow"><b>Đồng bộ</b><small id="clSync" class="muted">${cloud.err ? `<span style="color:var(--danger)">${esc(cloud.err)}</span>` : cloud.at ? `Lần cuối ${new Date(cloud.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })}` : 'Chưa đồng bộ'}</small></span>
      <button class="btn" data-act="clSyncNow">${ic('refresh')} Đồng bộ</button></div></div>
    <div class="card"><div class="row gap"><span class="grow"><b>Thông báo</b><small class="muted">${cloud.push ? 'Đã bật trên máy này' : 'Nhắc tập, hết giờ nghỉ khi khóa máy, bạn bè tập xong'}</small></span>
      ${cloud.push ? `<button class="btn" data-act="clPushTest">Gửi thử</button><button class="link" data-act="clPushOff">Tắt</button>` : `<button class="btn primary" data-act="clPush">${ic('bolt')} Bật</button>`}</div>
      <div class="cl-rem"><span>Nhắc tập lúc</span><input type="time" id="clT" value="${esc(u.remindTime || '18:00')}">
        <div class="chips">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button class="chip${rd.has(String(d)) ? ' on' : ''}" data-act="clDay" data-v="${d}">${DOW_VI[d]}</button>`).join('')}</div></div>
      <div class="row gap"><button class="btn grow" data-act="clRemind" data-on="1">${ic('clock')} ${u.remindTime ? 'Lưu giờ nhắc' : 'Bật nhắc tập'}</button>${u.remindTime ? '<button class="link" data-act="clRemind">Tắt nhắc</button>' : ''}</div></div>
    <h4 style="margin:16px 0 6px">Bạn bè</h4>
    <div class="card cl-code"><div class="grow"><small class="muted">Mã kết bạn của bạn</small><b>${esc(u.code || '······')}</b></div><button class="btn" data-act="clShare">Chia sẻ</button></div>
    <div class="row gap mt"><input id="clF" maxlength="6" autocapitalize="characters" spellcheck="false" placeholder="Nhập mã của bạn bè" style="text-transform:uppercase"><button class="btn primary" data-act="clAdd">Kết bạn</button></div>
    <div id="clSocial"><div class="muted small mt">${ic('refresh')} Đang tải bạn bè…</div></div>
    <details class="mt"><summary class="muted small">Tài khoản @${esc(u.username || '')}</summary>
      <div class="cl-form"><input id="clOld" type="password" autocomplete="current-password" placeholder="Mật khẩu hiện tại"><input id="clNew" type="password" autocomplete="new-password" placeholder="Mật khẩu mới">
        <button class="btn" data-act="clPass">Đổi mật khẩu (đăng xuất các máy khác)</button>
        <button class="btn" data-act="clLogout">Đăng xuất khỏi máy này</button>
        <button class="btn danger" data-act="clDelete">Xóa tài khoản trên máy chủ</button>
        <div class="muted small">Đăng xuất hay xóa tài khoản không xóa dữ liệu trên máy này. Máy chủ: ${esc(cloudUrl())}</div></div></details>`);
  if (clSocial) $('#clSocial').innerHTML = socialHtml(clSocial);
  loadSocial();
}
async function loadSocial() {
  try { clSocial = await api('/api/social', { onSlow: wakeToast }); if (cloud.user && clSocial.me) { cloud.user.code = clSocial.me.code; cloudSave(); } if ($('#clSocial')) $('#clSocial').innerHTML = socialHtml(clSocial); }
  catch (e) { if ($('#clSocial')) $('#clSocial').innerHTML = `<div class="muted small mt" style="color:var(--danger)">${esc(e.message)}</div>`; }
}
const agoVi = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `${Math.max(1, m)} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : `${Math.round(m / 1440)} ngày trước`; };
function socialHtml(s) {
  if (!s.friends.length) return `<div class="muted small mt">Chưa có bạn nào. Gửi mã của bạn cho bạn tập, hoặc nhập mã của họ ở trên.</div>`;
  const tn = v => v >= 1000 ? fmtNum(Math.round(v / 100) / 10) + ' tấn' : fmtNum(v) + ' kg';
  return `<h4 style="margin:16px 0 6px">Bảng xếp hạng tuần này</h4>
    <div class="card cl-board">${s.board.map((r, i) => `<div class="cl-row${r.me ? ' me' : ''}"><b>${i + 1}</b><span class="grow">${esc(r.name)}${r.me ? ' (bạn)' : ''}</span><span class="muted small">${r.workouts} buổi</span><b>${r.sets} hiệp</b><span class="muted small">${tn(r.volume)}</span></div>`).join('')}</div>
    <h4 style="margin:16px 0 6px">Hoạt động</h4>
    ${s.feed.length ? s.feed.map(e => { const d = e.data || {}, mine = e.userId === s.me.id; return `<div class="card cl-ev"><div class="row gap"><span class="grow"><b>${esc(e.name)}</b> tập xong <b>${esc(d.name || 'buổi tập')}</b><small class="muted">${agoVi(e.t)} · ${d.minutes || 0} phút</small></span>
      ${mine ? (e.cheers ? `<span class="muted small">👏 ${e.cheers}</span>` : '') : `<button class="btn cl-cheer${e.cheered ? ' on' : ''}" data-act="clCheer" data-id="${e.id}" ${e.cheered ? 'disabled' : ''}>👏 ${e.cheers || ''}</button>`}</div>
      <div class="small">${d.sets} hiệp · ${tn(d.volume || 0)}${d.prs ? ` · <b style="color:var(--accent)">${d.prs} kỷ lục 🏆</b>` : ''}</div>
      ${(d.exercises || []).length ? `<div class="muted small">${d.exercises.map(n => esc(exTitle(n))).join(' · ')}</div>` : ''}
      ${e.cheerBy?.length && mine ? `<div class="muted small">👏 ${e.cheerBy.map(esc).join(', ')}</div>` : ''}</div>`; }).join('') : '<div class="muted small">Chưa có buổi tập nào trong 2 tuần qua.</div>'}
    <details class="mt"><summary class="muted small">Danh sách bạn (${s.friends.length})</summary>${s.friends.map(f => `<div class="cl-row"><span class="grow">${esc(f.name)}</span><button class="link" data-act="clUnfriend" data-id="${f.id}" data-n="${esc(f.name)}">Bỏ kết bạn</button></div>`).join('')}</details>`;
}
const cloudAct = {
  clMode: d => { clMode = d.v; openCloud(); },
  clAuth: () => cloudAuth(clMode),
  clSyncNow: async () => { $('#clSync').textContent = 'Đang đồng bộ…'; await syncNow(true); if ($('#clSync')) openCloud(); },
  clPush: () => pushEnable(),
  clPushOff: () => pushOff(),
  clPushTest: () => api('/api/push/test', { body: {} }).then(() => toast('Đã gửi, thông báo sẽ hiện sau vài giây')).catch(e => toast(e.message)),
  clDay: (d, el) => el.classList.toggle('on'),
  clRemind: async d => {
    const days = [...document.querySelectorAll('[data-act="clDay"].on')].map(b => b.dataset.v).join(',');
    if (d.on && !days) { toast('Chọn ít nhất 1 ngày'); return; }
    try {
      cloud.user = await api('/api/me', { method: 'PUT', body: d.on ? { remindTime: $('#clT').value, remindDays: days } : { remindTime: '', remindDays: '' } }); cloudSave();
      toast(d.on ? `Sẽ nhắc lúc ${cloud.user.remindTime} nếu hôm đó chưa tập${cloud.push ? '' : '. Nhớ bật thông báo.'}` : 'Đã tắt nhắc tập', 4000); openCloud();
    } catch (e) { toast(e.message); }
  },
  clShare: async () => {
    const t = `Kết bạn với mình trên Gym Log nhé! Mã: ${cloud.user?.code}\nhttps://huyniu.github.io/gym-app/`;
    try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Đã sao chép mã'); } } catch (e) {}
  },
  clAdd: async () => {
    const code = ($('#clF')?.value || '').trim().toUpperCase(); if (code.length !== 6) { toast('Mã có 6 ký tự'); return; }
    try { const f = await api('/api/friends', { body: { code } }); toast(`Đã kết bạn với ${f.name}`); $('#clF').value = ''; loadSocial(); } catch (e) { toast(e.message); }
  },
  clUnfriend: async d => { if (!confirm(`Bỏ kết bạn với ${d.n}?`)) return; try { await api('/api/friends/' + d.id, { method: 'DELETE' }); loadSocial(); } catch (e) { toast(e.message); } },
  clCheer: async (d, el) => { el.disabled = true; el.classList.add('on'); try { await api('/api/cheer/' + d.id, { body: {} }); loadSocial(); } catch (e) { toast(e.message); el.disabled = false; } },
  clPass: async () => {
    try { const r = await api('/api/me/password', { body: { old: $('#clOld').value, password: $('#clNew').value } }); cloud.token = r.token; cloud.user = r.user; cloudSave(); toast('Đã đổi mật khẩu'); openCloud(); } catch (e) { toast(e.message); }
  },
  clLogout: () => { if (confirm('Đăng xuất? Dữ liệu trên máy này vẫn giữ nguyên.')) { pushOff().finally(() => { cloudLogout(); openCloud(); }); } },
  clDelete: async () => {
    const p = prompt('Xóa tài khoản và mọi dữ liệu đã đồng bộ trên máy chủ (không hoàn tác được). Dữ liệu trên máy này vẫn giữ. Nhập mật khẩu để xác nhận:');
    if (!p) return;
    try { await api('/api/me/delete', { body: { username: cloud.user.username, password: p } }); cloudLogout(); toast('Đã xóa tài khoản trên máy chủ'); openCloud(); } catch (e) { toast(e.message); }
  },
};
function cloudCard() {
  return `<button class="lib-item" data-act="cloud"><span class="ti-big">${ic('users')}</span><span class="grow"><b>${cloudOn() ? esc(cloud.user?.name || 'Tài khoản') : 'Tài khoản & bạn bè'}</b><small>${cloudOn() ? (cloud.err ? 'Lỗi đồng bộ, chạm để xem' : 'Đồng bộ, bạn bè, thông báo') : 'Đồng bộ nhiều máy · tập cùng bạn · thông báo'}</small></span><span class="chev">${ic('chev')}</span></button>`;
}
// Opened from a notification ("./#friends") or after signing in on load
window.addEventListener('load', () => {
  if (location.hash === '#friends') { history.replaceState(null, '', location.pathname); setTimeout(() => cloudOn() ? openCloud() : null, 300); }
  if (cloudOn()) setTimeout(() => { syncNow(); cloudTz(); }, 1500);
});
