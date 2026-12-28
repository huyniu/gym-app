// Account and sync (server: github.com/huyniu/gym-app-server). Optional: the app works fully without signing in.
// Goes to the server: sessions, plan, food, weight, sleep, water, profile and app settings, as listed in SYNC_KV and syncItems.
// Never goes there: body photos, AI keys, health, medicine, mood, habits, spending, notes, tasks, sore spots, AI chat.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const CLOUD_SERVER = location.hostname === 'localhost' ? 'http://localhost:8080' : 'https://gymlog-server-15hf.onrender.com'; // empty: the account pages stay hidden
const CLOUD_KEY = 'gymlog.account', CLOUD_LAST = 'gymlog.lastuser';
let cloud = (() => { try { return TEST ? {} : JSON.parse(localStorage.getItem(CLOUD_KEY)) || {}; } catch (e) { return {}; } })(); // { token, user, seq, snap, at, err }
const cloudSave = () => { if (TEST) return; try { if (cloud.token) localStorage.setItem(CLOUD_KEY, JSON.stringify(cloud)); else localStorage.removeItem(CLOUD_KEY); } catch (e) { /* full: the older copy only means some records are sent again */ } };
const cloudOn = () => !!cloud.token, cloudHas = () => !!CLOUD_SERVER;

async function cloudApi(path, body, onSlow) {
  const ctl = new AbortController(), slow = setTimeout(() => onSlow?.(), 4000), kill = setTimeout(() => ctl.abort(), 120000), token = cloud.token; // the free server needs up to a minute to wake
  try {
    const r = await fetch(CLOUD_SERVER + path, { method: body ? 'POST' : 'GET', signal: ctl.signal, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && token && !path.startsWith('/api/auth')) { if (cloud.token === token) cloudOut(); throw new Error('Phiên đăng nhập đã hết, hãy đăng nhập lại'); }
    if (!r.ok) throw new Error(j.error || `Máy chủ lỗi (${r.status}), thử lại sau`);
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Máy chủ không phản hồi, thử lại sau');
    throw e instanceof TypeError ? new Error(navigator.onLine ? 'Không kết nối được máy chủ' : 'Không có mạng') : e;
  } finally { clearTimeout(slow); clearTimeout(kill); }
}

/* ---------- sync: every record is its own item, the last write of each one wins ---------- */
const SYNC_KV = ['profile', 'me', 'settings', 'exMeta', 'exNotes', 'exUnit', 'exStep', 'customEx', 'customFoods', 'barcodes', 'favMeals', 'mealPlan', 'goals', 'noEx', 'schedAt', 'skips', 'offDays', 'deload', 'cycle', 'tape', 'niu', 'badges', 'adjAt'];
const SYNC_KEEP = { me: ['note'], settings: ['budget', 'bkLock'] }; // parts of those that stay on this phone
const SYNC_ID = /^[A-Za-z0-9_.:\-]{1,64}$/, SYNC_LISTS = { workout: 'workouts', routine: 'routines', body: 'body' };
function syncHash(v) { const s = JSON.stringify(v) ?? ''; let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); }
function syncKv(k) { const v = S[k]; if (v == null || !SYNC_KEEP[k]) return v ?? undefined; const o = { ...v }; for (const x of SYNC_KEEP[k]) delete o[x]; return o; }
function syncIds() { // records from old versions may have no usable id
  let n = 0; const fix = x => { if (x && !(x.id && SYNC_ID.test(String(x.id)))) { x.id = uid(); n++; } };
  Object.values(SYNC_LISTS).forEach(k => (S[k] || []).forEach(fix)); Object.values(S.food || {}).forEach(l => l.forEach(fix)); return n > 0;
}
function syncItems() {
  const m = new Map(), put = (kind, id, data) => { id = String(id); if (SYNC_ID.test(id) && data != null) m.set(kind + '/' + id, { kind, id, data }); };
  for (const [kind, k] of Object.entries(SYNC_LISTS)) for (const x of S[k] || []) put(kind, x.id, x);
  for (const [day, l] of Object.entries(S.food || {})) for (const f of l) put('food', f.id, { ...f, day });
  for (const kind of ['sleep', 'water']) for (const [k, v] of Object.entries(S[kind] || {})) put(kind, k, v);
  for (const k of SYNC_KV) put('kv', k, syncKv(k));
  return m;
}
function syncGet(kind, id) {
  if (SYNC_LISTS[kind]) return (S[SYNC_LISTS[kind]] || []).find(x => x.id === id);
  if (kind === 'food') { for (const [day, l] of Object.entries(S.food || {})) { const f = l.find(x => x.id === id); if (f) return { ...f, day }; } return undefined; }
  return kind === 'kv' ? SYNC_KV.includes(id) ? syncKv(id) : undefined : (S[kind] || {})[id];
}
function syncDel(kind, id) {
  if (SYNC_LISTS[kind]) S[SYNC_LISTS[kind]] = (S[SYNC_LISTS[kind]] || []).filter(x => x.id !== id);
  else if (kind === 'food') { for (const [day, l] of Object.entries(S.food || {})) if (l.some(x => x.id === id)) { S.food[day] = l.filter(x => x.id !== id); if (!S.food[day].length) delete S.food[day]; } }
  else if (kind === 'kv') { if (!SYNC_KV.includes(id) || id === 'settings' || id === 'me') return; if (id === 'profile') S.profile = null; else if (id in defaults()) S[id] = defaults()[id]; else delete S[id]; }
  else if (S[kind]) delete S[kind][id];
}
function syncPut(kind, id, data) {
  if (SYNC_LISTS[kind]) { const l = S[SYNC_LISTS[kind]] = S[SYNC_LISTS[kind]] || [], i = l.findIndex(x => x.id === id); if (i >= 0) l[i] = data; else l.push(data); }
  else if (kind === 'food') { syncDel(kind, id); const { day, ...f } = data; if (/^\d{4}-\d\d-\d\d$/.test(day)) (S.food[day] = S.food[day] || []).push(f); }
  else if (kind === 'kv') { if (!SYNC_KV.includes(id)) return; const keep = {}; for (const x of SYNC_KEEP[id] || []) if (S[id]?.[x] !== undefined) keep[x] = S[id][x]; S[id] = SYNC_KEEP[id] ? { ...data, ...keep } : data; }
  else if (kind === 'sleep' || kind === 'water') (S[kind] = S[kind] || {})[id] = data;
}
// What came from the server is taken, unless this phone has a newer change to the same record that has not been sent: that one goes next and wins.
function syncApply(list, sent, first) {
  const snap = cloud.snap = cloud.snap || {}; let touched = false;
  for (const c of list || []) {
    const k = c.kind + '/' + c.id; if (sent.has(k)) { if (c.deleted) delete snap[k]; else snap[k] = sent.get(k); continue; }
    const cur = syncGet(c.kind, c.id), h = cur == null ? undefined : syncHash(cur); if (h !== snap[k] && !first) continue;
    if (c.deleted) { if (cur != null) { syncDel(c.kind, c.id); touched = true; } delete snap[k]; continue; }
    syncPut(c.kind, c.id, c.data); const now = syncGet(c.kind, c.id); if (now == null) continue; // a kind this version does not know
    snap[k] = syncHash(now); if (snap[k] !== h) touched = true;
  }
  if (touched) { S.workouts.sort((a, b) => b.startedAt - a.startedAt); S.body.sort((a, b) => a.t - b.t); for (const l of Object.values(S.food)) l.sort((a, b) => (a.t || 0) - (b.t || 0)); }
  return touched;
}
function syncDiff() { // what this phone has changed since the last sync
  const items = syncItems(), snap = cloud.snap || {}, out = [], gone = []; for (const [k, x] of items) if (snap[k] !== syncHash(x.data)) out.push(x);
  for (const k of Object.keys(snap)) if (!items.has(k)) { const i = k.indexOf('/'); gone.push({ kind: k.slice(0, i), id: k.slice(i + 1), deleted: true }); }
  // Most of the records missing at once looks like a phone that lost its data, not like someone deleting them.
  if (gone.length > 20 && gone.length > Object.keys(snap).length / 2 && !cloud.wipeOk) { cloud.hold = gone.length; throw new Error('Máy này thiếu nhiều dữ liệu so với tài khoản'); }
  return [...out, ...gone];
}
let syncBusy = null, syncTimer = 0, syncQuiet = false;
function syncSoon(ms = 6000) { if (!cloudOn() || syncQuiet || TEST) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(), ms); }
const syncNow = manual => syncBusy || (syncBusy = syncRun(manual).finally(() => { syncBusy = null; }));
async function syncRun(manual) {
  if (!cloudOn() || !stateReady) return false; clearTimeout(syncTimer);
  const mine = cloud; let touched = false, ok = true; const quiet = f => { syncQuiet = true; try { f(); } finally { syncQuiet = false; } };
  try {
    if (syncIds()) quiet(save); let first = !cloud.seq && !Object.keys(cloud.snap || {}).length;
    for (let round = 0; round < 60; round++) {
      const all = first ? [] : syncDiff(), part = all.slice(0, 300), sent = new Map(part.map(c => [c.kind + '/' + c.id, c.deleted ? undefined : syncHash(c.data)]));
      const r = await cloudApi('/api/sync', { since: cloud.seq || 0, changes: part }, manual ? cloudWake : null); if (cloud !== mine) return false; // signed out meanwhile
      if (syncApply(r.changes, sent, first)) touched = true; cloud.seq = r.seq;
      if (first && !r.more) { first = false; if (cloud.fresh) { delete cloud.fresh; if (S.routines.some(x => x.day && cloud.snap['routine/' + x.id])) { const n = S.routines.length; S.routines = S.routines.filter(x => !x.day || cloud.snap['routine/' + x.id]); if (S.routines.length < n) touched = true; } } if (touched) quiet(save); cloudSave(); continue; } // a plan made on a new phone gives way to the one in the account
      if (!first && !r.more && part.length === all.length) break;
    }
    cloud.at = Date.now(); delete cloud.err; delete cloud.hold; delete cloud.wipeOk;
  } catch (e) { ok = false; if (cloud === mine) cloud.err = e.message; if (manual) toast(e.message, 4000); }
  if (touched) { cleanState(S); quiet(save); if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && $('#sheet').hidden) render(); }
  if (cloud === mine) cloudSave(); return ok;
}
const cloudWake = () => toast('Máy chủ đang thức dậy, chờ khoảng 1 phút…', 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - (cloud.at || 0) > 60000) syncSoon(400); });
window.addEventListener('online', () => syncSoon(1500));

/* ---------- sign up, sign in, out ---------- */
let clMode = 'login', clSee = false;
function cloudOut() { cloud = {}; cloudSave(); }
async function cloudAuth() {
  const u = $('#clU').value.trim().toLowerCase(), p = $('#clP').value, reg = clMode === 'register', name = reg ? $('#clN').value.trim() : '', err = t => { const e = $('#clErr'); if (e) { e.textContent = t; e.hidden = !t; } };
  if (!u || !p || (reg && !name)) return err('Điền đủ các ô'); if (reg && !/^[a-z0-9_.]{3,20}$/.test(u)) return err('Tên đăng nhập 3 đến 20 ký tự: chữ không dấu, số, dấu chấm hoặc gạch dưới'); if (reg && p.length < 8) return err('Mật khẩu cần ít nhất 8 ký tự');
  let last = ''; try { last = localStorage.getItem(CLOUD_LAST) || ''; } catch (e) { /* no storage */ }
  if (last && last !== u && hasLog(S) && !confirm(`Máy này đang có dữ liệu của tài khoản ${last}. Đăng nhập ${u} sẽ gộp dữ liệu đó vào tài khoản này. Tiếp tục?`)) return;
  const b = $('#clGo'); b.disabled = true; b.textContent = 'Đang kết nối…'; err('');
  try {
    const r = await cloudApi(reg ? '/api/auth/register' : '/api/auth/login', reg ? { username: u, password: p, name } : { username: u, password: p }, cloudWake);
    await snapTake('Trước khi đăng nhập'); cloud = { token: r.token, user: r.user, seq: 0, snap: {}, ...(!reg && !S.workouts.length ? { fresh: 1 } : {}) }; cloudSave(); if (!TEST) try { localStorage.setItem(CLOUD_LAST, u); } catch (e) { /* full */ }
    if (reg && !meName()) setMe({ name: name.slice(0, 30) }); if (b.isConnected) b.textContent = 'Đang lấy dữ liệu…';
    const ok = await syncNow(true); $('#toast').hidden = true; render(); if (!cloudOn()) return; if (ok && isNewUser()) { closeSheet(); setupStart(); return; } if (!$('#sheet').hidden) openCloud(); if (ok) toast(reg ? 'Đã tạo tài khoản' : `Chào ${r.user.name}`);
  } catch (e) { $('#toast').hidden = true; err(e.message); if (b.isConnected) { b.disabled = false; b.textContent = reg ? 'Tạo tài khoản' : 'Đăng nhập'; } }
}
const cloudWhen = () => cloud.err ? esc(cloud.err) : cloud.at ? `Đã lưu lúc ${hhmm(cloud.at)}${dayKey(cloud.at) === dayKey() ? '' : `, ${fmtDate(cloud.at)}`}` : 'Chưa lưu lần nào';
function openCloud() {
  if (!cloudHas()) return;
  if (!cloudOn()) {
    const reg = clMode === 'register', keep = id => esc($('#' + id)?.value || '');
    openSheet(`<div class="sheet-h"><h3>Tài khoản</h3><button class="link" data-act="closeSheet">Đóng</button></div>${niu('hi', 'n-e keep')}
      <div class="seg">${[['login', 'Đăng nhập'], ['register', 'Đăng ký']].map(([k, l]) => `<button class="${clMode === k ? 'on' : ''}" aria-pressed="${clMode === k}" data-act="clMode" data-v="${k}">${l}</button>`).join('')}</div>
      <form id="clForm" class="cl-f" novalidate>${reg ? `<label class="lbl">Tên của bạn<input id="clN" maxlength="40" autocomplete="name" value="${keep('clN') || esc(meName())}"></label>` : ''}
        <label class="lbl">Tên đăng nhập<input id="clU" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20" value="${keep('clU')}"></label>
        <label class="lbl">Mật khẩu<span class="cl-p"><input id="clP" name="password" type="${clSee ? 'text' : 'password'}" autocomplete="${reg ? 'new-password' : 'current-password'}" maxlength="72" value="${keep('clP')}"><button type="button" data-act="clSee" aria-pressed="${clSee}">${clSee ? 'Ẩn' : 'Hiện'}</button></span></label>
        <p id="clErr" class="cl-e" role="alert" hidden></p><button class="btn primary big" id="clGo">${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button></form>
      <p class="muted small mt">${reg ? 'Ghi nhớ mật khẩu: quên thì không lấy lại được. ' : ''}Lưu lên máy chủ: buổi tập, lịch, món ăn, cân nặng, giấc ngủ, hồ sơ. Ảnh cơ thể, sức khỏe, tâm trạng, chi tiêu, ghi chú vẫn chỉ ở trên máy.</p>`);
    return;
  }
  const u = cloud.user || {};
  openSheet(`<div class="sheet-h"><h3>${esc(u.name || 'Tài khoản')}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="cl-s${cloud.err ? ' bad' : ''}"><i></i><span class="grow"><b>${cloud.err ? 'Chưa lưu được' : 'Tài khoản ' + esc(u.username || '')}</b><small id="clWhen">${cloudWhen()}</small></span><button class="btn" data-act="clSync">Lưu ngay</button></div>
    ${cloud.hold ? `<p class="small">Tài khoản có ${cloud.hold} mục mà máy này không còn.</p><button class="btn primary big" data-act="clPull">Lấy lại về máy này</button><button class="text-btn" data-act="clWipe">Xóa các mục đó khỏi tài khoản</button>` : ''}
    <p class="muted small mt">Đăng nhập cùng tài khoản trên máy khác là có lại buổi tập, lịch, món ăn, cân nặng, giấc ngủ và hồ sơ. Phần còn lại chuyển bằng file sao lưu.</p>
    ${foldCard('clPw', 'Đổi mật khẩu', '', `<div class="cl-f"><label class="lbl">Mật khẩu hiện tại<input id="clOld" type="password" autocomplete="current-password" maxlength="72"></label><label class="lbl">Mật khẩu mới<input id="clNew" type="password" autocomplete="new-password" maxlength="72"></label><button class="btn big" data-act="clPass">Đổi và đăng xuất máy khác</button></div>`)}
    ${foldCard('clDel', 'Xóa tài khoản', '', `<div class="cl-f"><p class="muted small">Xóa hẳn dữ liệu trên máy chủ, không lấy lại được. Dữ liệu trên máy này vẫn còn.</p><label class="lbl">Mật khẩu<input id="clDp" type="password" autocomplete="current-password" maxlength="72"></label><button class="btn danger big" data-act="clDelete">Xóa tài khoản</button></div>`)}
    <button class="btn big mt" data-act="clLogout">Đăng xuất</button>`);
}
const cloudRow = () => cloudHas() ? `<button class="fc2-l" data-act="cloud"><span class="grow">Tài khoản</span><em>${cloudOn() ? cloud.err ? 'Chưa lưu được' : esc(cloud.user?.username || '') : 'Chưa đăng nhập'}</em>${ic('chev')}</button>` : '';
document.addEventListener('submit', e => { if (e.target.id === 'clForm') { e.preventDefault(); if (!$('#clGo').disabled) cloudAuth(); } });
const cloudActs = {
  cloud: () => openCloud(), cloudIn: () => { clMode = 'login'; openCloud(); }, clMode: d => { clMode = d.v; openCloud(); }, clSee: () => { clSee = !clSee; openCloud(); },
  clSync: async () => { if ($('#clWhen')) $('#clWhen').textContent = 'Đang lưu…'; await syncNow(true); $('#toast').hidden = !cloud.err; if ($('#clWhen') || $('#clForm')) openCloud(); render(); },
  clPull: async () => { await snapTake('Trước khi lấy lại'); cloud.seq = 0; cloud.snap = {}; delete cloud.hold; await A.clSync(); },
  clWipe: async () => { if (!confirm(`Xóa hẳn ${cloud.hold} mục khỏi tài khoản? Không lấy lại được.`)) return; cloud.wipeOk = 1; await A.clSync(); },
  clPass: async () => { const n = $('#clNew').value; if (n.length < 8) { toast('Mật khẩu mới cần ít nhất 8 ký tự'); return; } try { const r = await cloudApi('/api/me/password', { old: $('#clOld').value, password: n }, cloudWake); cloud.token = r.token; cloud.user = r.user; cloudSave(); openCloud(); toast('Đã đổi mật khẩu'); } catch (e) { toast(e.message, 4000); } },
  clDelete: async () => { const p = $('#clDp').value; if (!p) { toast('Nhập mật khẩu'); return; } if (!confirm('Xóa hẳn tài khoản trên máy chủ?')) return; try { await cloudApi('/api/me/delete', { username: cloud.user.username, password: p }, cloudWake); cloudOut(); try { localStorage.removeItem(CLOUD_LAST); } catch (e) { /* no storage */ } openCloud(); toast('Đã xóa tài khoản'); } catch (e) { toast(e.message, 4000); } },
  clLogout: async () => { if (!confirm('Đăng xuất? Dữ liệu trên máy này vẫn còn.')) return; if (!await syncNow() && cloudOn() && !confirm('Có thay đổi chưa lưu được lên tài khoản. Vẫn đăng xuất?')) return; cloudOut(); openCloud(); render(); },
};
if (!TEST) { window.addEventListener('load', () => syncSoon(2500)); setInterval(() => { if (document.visibilityState === 'visible') syncSoon(100); }, 10 * 60e3); }
