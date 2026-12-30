// Account and sync (server: github.com/huyniu/gym-app-server). Optional: the app works fully without signing in.
// Goes to the server: sessions, plan, food, weight, sleep, water, profile and app settings, as listed in SYNC_KV and syncItems.
// Never goes there: body photos, AI keys, health, medicine, mood, habits, spending, notes, tasks, sore spots, AI chat.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const CLOUD_SERVER = location.hostname === 'localhost' ? 'http://localhost:8080' : 'https://gymlog-server-15hf.onrender.com'; // empty: the account pages stay hidden
const CLOUD_KEY = 'gymlog.account', CLOUD_LAST = 'gymlog.lastuser';
let cloud = (() => { try { return TEST ? {} : JSON.parse(localStorage.getItem(CLOUD_KEY)) || {}; } catch (e) { return {}; } })(); // { token, user, seq, snap, at, err }
const cloudReload = () => { try { cloud = JSON.parse(localStorage.getItem(CLOUD_KEY)) || {}; } catch (e) { /* unreadable: keep what this tab knows */ } }; // another tab synced, signed in or out
const cloudSave = () => { if (TEST) return; try { if (cloud.token || cloud.lost) localStorage.setItem(CLOUD_KEY, JSON.stringify(cloud)); else localStorage.removeItem(CLOUD_KEY); } catch (e) { /* full: the older copy only means some records are sent again */ } };
const cloudOn = () => !!cloud.token, cloudHas = () => !!CLOUD_SERVER;

async function cloudApi(path, body, onSlow) {
  const ctl = new AbortController(), slow = setTimeout(() => onSlow?.(), 4000), kill = setTimeout(() => ctl.abort(), 120000), token = cloud.token; // the free server needs up to a minute to wake
  try {
    const r = await fetch(CLOUD_SERVER + path, { method: body ? 'POST' : 'GET', signal: ctl.signal, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && token && !path.startsWith('/api/auth')) { if (cloud.token === token) { cloud = { lost: Date.now(), user: cloud.user, seq: cloud.seq, snap: cloud.snap }; cloudSave(); } throw new Error('Phiên đăng nhập đã hết, hãy đăng nhập lại'); }
    if (!r.ok) throw new Error(j.error || `Máy chủ lỗi (${r.status}), thử lại sau`);
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Máy chủ không phản hồi, thử lại sau');
    throw e instanceof TypeError ? new Error(navigator.onLine ? 'Không kết nối được máy chủ' : 'Không có mạng') : e;
  } finally { clearTimeout(slow); clearTimeout(kill); }
}

/* ---------- sync: every record is its own item, the last write of each one wins ---------- */
const SYNC_KV = ['profile', 'me', 'settings', 'exMeta', 'exNotes', 'exUnit', 'exStep', 'customEx', 'customFoods', 'barcodes', 'favMeals', 'mealPlan', 'goals', 'noEx', 'schedAt', 'weekPlan', 'weekNeed', 'planLog', 'oldSched', 'skips', 'offDays', 'deload', 'cycle', 'tape', 'niu', 'partner', 'badges', 'adjAt'];
const SYNC_KEEP = { me: ['note'], settings: ['budget', 'bkLock'] }; // parts of those that stay on this phone
// These travel as one piece, so two phones that both added to them must be put together, not one over the other. What was deleted on one and kept on the other stays.
const byKey = f => (theirs, own) => { const l = Array.isArray(theirs) ? theirs : [], k = new Set(l.map(f)); return [...l.map(x => typeof x === 'object' && own.find(y => f(y) === f(x)) || x), ...own.filter(x => !k.has(f(x)))]; };
const byMap = (theirs, own) => ({ ...theirs, ...own }), byId = byKey(x => x?.id), byWord = byKey(x => x);
const SYNC_MERGE = { exMeta: byMap, exNotes: byMap, exUnit: byMap, exStep: byMap, barcodes: byMap, offDays: byMap, weekNeed: byMap, planLog: byMap, badges: byMap, customEx: byWord, noEx: byWord, customFoods: byId, favMeals: byId, goals: byId, tape: byId, skips: byKey(x => x?.id + '|' + x?.t), niu: (a, b) => ({ ...a, ...b, days: { ...a?.days, ...b?.days } }) };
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
    const cur = syncGet(c.kind, c.id), h = cur == null ? undefined : syncHash(cur), merge = c.kind === 'kv' && SYNC_MERGE[c.id];
    if (merge && cur != null && c.data != null && !c.deleted && h !== snap[k]) { syncPut('kv', c.id, merge(c.data, cur)); snap[k] = syncHash(c.data); if (syncHash(syncGet('kv', c.id)) !== h) touched = true; continue; } // sent back next when it is more than what the server has
    if (h !== snap[k] && !first) continue;
    if (c.deleted) { if (cur != null) { syncDel(c.kind, c.id); touched = true; } delete snap[k]; continue; }
    syncPut(c.kind, c.id, c.data); const now = syncGet(c.kind, c.id); if (now == null) continue; // a kind this version does not know
    snap[k] = syncHash(now); if (snap[k] !== h) touched = true;
  }
  if (touched) { S.workouts.sort((a, b) => b.startedAt - a.startedAt); S.body.sort((a, b) => a.t - b.t); for (const l of Object.values(S.food)) l.sort((a, b) => (a.t || 0) - (b.t || 0)); }
  return touched;
}
function syncDiff() { // what this phone has changed since the last sync
  const items = syncItems(), snap = cloud.snap || {}, out = [], gone = []; for (const [k, x] of items) if (snap[k] !== syncHash(x.data) && JSON.stringify(x.data).length < 190000) out.push(x); // the server refuses bigger ones, and one refusal would hold up all the rest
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
    if (syncIds()) quiet(save); let first = !cloud.seq && !Object.keys(cloud.snap || {}).length, pulled = first;
    for (let round = 0; round < 60; round++) {
      const all = first ? [] : syncDiff(), look = !pulled && all.some(c => c.kind === 'kv' && SYNC_MERGE[c.id]), part = look ? [] : all.slice(0, 300), sent = new Map(part.map(c => [c.kind + '/' + c.id, c.deleted ? undefined : syncHash(c.data)]));
      const r = await cloudApi('/api/sync', { since: cloud.seq || 0, changes: part }, manual ? cloudWake : null); if (cloud !== mine) return false; // signed out meanwhile
      if (syncApply(r.changes, sent, first)) touched = true; cloud.seq = r.seq; if (!r.more) pulled = true; // lists are only sent after looking at what another phone added to them
      if (first && !r.more) { first = false; if (cloud.fresh) { delete cloud.fresh; if (S.routines.some(x => x.day && cloud.snap['routine/' + x.id])) { const n = S.routines.length; S.routines = S.routines.filter(x => !x.day || cloud.snap['routine/' + x.id]); if (S.routines.length < n) touched = true; } } if (touched) quiet(save); cloudSave(); continue; } // a plan made on a new phone gives way to the one in the account
      if (!first && !r.more && !look && part.length === all.length) break;
    }
    cloud.at = Date.now(); delete cloud.bad; delete cloud.err; delete cloud.hold; delete cloud.wipeOk;
    if (Date.now() - (cloud.tokAt || 0) > 30 * 864e5) try { const r = await cloudApi('/api/me/renew', {}); if (cloud === mine) { cloud.token = r.token; cloud.tokAt = Date.now(); } } catch (e) { /* next time: the old one lasts for months */ }
    if (cloud !== mine) return false;
  } catch (e) { ok = false; if (cloud === mine) { cloud.err = e.message; cloud.bad = cloud.bad || Date.now(); } if (manual) toast(e.message, 4000); }
  if (touched) { cleanState(S); quiet(save); if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && $('#sheet').hidden) render(); }
  if (cloud === mine) cloudSave(); return ok;
}
const cloudWake = () => toast('Máy chủ đang thức dậy, chờ khoảng 1 phút…', 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - (cloud.at || 0) > 60000) syncSoon(400); });
window.addEventListener('online', () => syncSoon(1500));

/* ---------- sign up, sign in, out ---------- */
const CL_PEND = 'gymlog.signpend' + TEST, CL_LIVE = 9 * 60e3, CL_NAME = { google: 'Google', facebook: 'Facebook' };
const CL_LOGO = {
  google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>',
};
let clMode = 'login', clSee = false, clNew = null; // clNew: a Google or Facebook account nobody here uses yet, { code, v, p, name, t }
let clProv = (() => { try { return JSON.parse(localStorage.getItem('gymlog.signin')) || []; } catch (e) { return []; } })(), clProvAt = 0;
function cloudOut() { cloud = {}; cloudSave(); }
async function clProvLoad() { // which buttons the server offers; asking also wakes it up early
  if (Date.now() - clProvAt < 60e3) return; clProvAt = Date.now();
  try { const l = (await cloudApi('/api/auth/providers')).providers.filter(p => CL_NAME[p]), same = l.join() === clProv.join(); clProv = l; if (!TEST) try { localStorage.setItem('gymlog.signin', JSON.stringify(l)); } catch (e) { /* full */ } if (!same && $('.lg,.cl-in') && !$('.lg [aria-busy=true]')) openCloud(); } catch (e) { clProvAt = 0; }
}
const clPend = () => { try { const p = JSON.parse(localStorage.getItem(CL_PEND)); return p && Date.now() - p.t < CL_LIVE ? p : null; } catch (e) { return null; } };
const clPendSet = p => { try { if (p) localStorage.setItem(CL_PEND, JSON.stringify(p)); else localStorage.removeItem(CL_PEND); } catch (e) { /* no storage */ } };
function clErr(text, id) { // under the field it is about
  const e = $('#clErr'); if (!e) return; document.querySelectorAll('.lg [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); e.textContent = text || ''; e.hidden = !text; if (!text) return;
  const f = id && $('#' + id); if (f) { f.setAttribute('aria-invalid', 'true'); f.closest('.lbl').after(e); f.focus(); } else $('#clGo')?.before(e);
}
function clBusy(b, text) { if (!b?.isConnected) return; if (text) { b.dataset.t = b.dataset.t || b.innerHTML; b.disabled = true; b.setAttribute('aria-busy', 'true'); b.innerHTML = '<i class="lg-spin"></i>' + text; } else { b.disabled = false; b.removeAttribute('aria-busy'); if (b.dataset.t) b.innerHTML = b.dataset.t; delete b.dataset.t; } }
const clWaking = b => () => clBusy(b, 'Máy chủ đang thức dậy…');
function clMix(u) { // someone else's data is on this phone
  let last = ''; try { last = localStorage.getItem(CLOUD_LAST) || ''; } catch (e) { /* no storage */ }
  return !last || last === u || !hasLog(S) || confirm(`Máy này đang có dữ liệu của tài khoản ${last}. Đăng nhập ${u || 'tài khoản khác'} sẽ gộp dữ liệu đó vào tài khoản này. Tiếp tục?`);
}
async function cloudEnter(r, reg, busy, social) { // signed in, whichever way
  await snapTake('Trước khi đăng nhập'); const back = cloud.lost && cloud.seq && cloud.user?.username === r.user.username; // signed out by the server: go on from the last sync, so what was changed since is sent
  cloud = { token: r.token, tokAt: Date.now(), user: r.user, seq: back ? cloud.seq : 0, snap: back ? cloud.snap || {} : {}, ...(social ? { social: Date.now() } : {}), ...(!reg && !back && !S.workouts.length ? { fresh: 1 } : {}) }; cloudSave();
  if (!TEST) try { localStorage.setItem(CLOUD_LAST, r.user.username); } catch (e) { /* full */ }
  if (reg && !meName()) setMe({ name: r.user.name.slice(0, 30) }); busy?.('Đang lấy dữ liệu…');
  let linked = ''; if (clNew && !social && Date.now() - clNew.t < CL_LIVE) try { cloud.user = await cloudApi('/api/me/link', { code: clNew.code, verifier: clNew.v }); cloudSave(); linked = CL_NAME[clNew.p]; } catch (e) { toast(e.message, 4000); } clNew = null;
  const ok = await syncNow(true); $('#toast').hidden = true; render(); if (!cloudOn()) return; if (ok && isNewUser()) { closeSheet(); setupStart(); return; }
  if (!$('#sheet').hidden) openCloud(); if (ok) toast(linked ? `Đã liên kết ${linked}` : reg ? 'Đã tạo tài khoản' : `Chào ${r.user.name}`);
}
async function cloudAuth() {
  const u = $('#clU').value.trim().toLowerCase(), p = $('#clP').value, reg = clMode === 'register', name = reg ? $('#clN').value.trim() : '';
  if (reg && !name) return clErr('Nhập tên của bạn', 'clN'); if (!u) return clErr('Nhập tên đăng nhập', 'clU'); if (reg && !/^[a-z0-9_.]{3,20}$/.test(u)) return clErr('3 đến 20 ký tự: chữ không dấu, số, dấu chấm hoặc gạch dưới', 'clU');
  if (!p) return clErr('Nhập mật khẩu', 'clP'); if (reg && p.length < 8) return clErr('Mật khẩu cần ít nhất 8 ký tự', 'clP'); if (!clMix(u)) return;
  const b = $('#clGo'); clErr(''); clBusy(b, reg ? 'Đang tạo…' : 'Đang đăng nhập…');
  try { await cloudEnter(await cloudApi(reg ? '/api/auth/register' : '/api/auth/login', reg ? { username: u, password: p, name } : { username: u, password: p }, clWaking(b)), reg, t => clBusy(b, t)); }
  catch (e) { $('#toast').hidden = true; clBusy(b); clErr(e.message, /đã có người/.test(e.message) ? 'clU' : /^Sai/.test(e.message) ? 'clP' : ''); }
}
/* Google and Facebook. The browser leaves for their page and comes back to #dn=CODE. The code only works together with
   the secret kept here (clPend). On iPhone the way back can open in Safari instead of the installed app: Safari then
   shows the code, and it is typed into the app. */
const clB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
let clGoTo = url => { location.href = url; };
async function clSocial(p, b, link) {
  clErr(''); clBusy(b, 'Đang mở ' + CL_NAME[p] + '…');
  try {
    await cloudApi('/api/health', null, clWaking(b)); const v = clB64(crypto.getRandomValues(new Uint8Array(32))), ch = clB64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    if (!TEST) history.pushState(null, ''); // now this page is the last entry, and its place is history.length
    clPendSet({ v, p, t: Date.now(), n: history.length, ...(link ? { link: 1 } : {}) }); clGoTo(`${CLOUD_SERVER}/api/auth/social/${p}/start?challenge=${ch}&app=${encodeURIComponent(location.origin + location.pathname.replace(/[^/]*$/, ''))}`);
  } catch (e) { clBusy(b); if ($('#clErr')) clErr(e.message); else toast(e.message, 4000); }
}
// The provider's pages must not stay in the history, or swiping back in the app opens them again. So the page that
// receives the code hands it over and jumps to the entry the sign-in started from; a new entry there drops all the rest.
let clLeaving = false;
function clUnwind() {
  const p = clPend(); if (!/^#dn(loi)?=[A-Za-z0-9-]{1,20}$/.test(location.hash) || !(p?.n > 0) || history.length <= p.n) return;
  clPendSet({ ...p, back: location.hash }); clLeaving = true; history.replaceState(null, '', location.pathname + location.search); history.go(p.n - history.length);
  setTimeout(() => { clLeaving = false; cloudBack(); }, 2500); // still here: go on without it
}
function cloudBack(hash = location.hash) { // at start-up, and when the page the sign-in started from is shown again
  if (clLeaving) return true; const kept = !hash && clPend(); if (kept?.back) { hash = kept.back; delete kept.back; delete kept.n; clPendSet(kept); history.pushState(null, ''); }
  const m = /^#dn=([A-Z0-9]{8})$/.exec(hash), bad = /^#dnloi=([a-z-]+)$/.exec(hash); if (!m && !bad) return false; if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (!cloudHas()) return false; const pend = clPend(); clMode = 'login';
  if (bad) { clPendSet(null); openCloud(); if (bad[1] !== 'huy') { const t = bad[1] === 'het-han' ? 'Lượt đăng nhập đã hết hạn, hãy thử lại' : 'Chưa đăng nhập được, hãy thử lại'; if ($('#clErr')) clErr(t); else toast(t, 4000); } return true; }
  if (!pend) { clShowCode(m[1]); return true; } clClaim(m[1], pend); return true;
}
function clShowCode(c) {
  openSheet(`<div class="lg"><div class="lg-x"><button class="link" data-act="closeSheet">Đóng</button></div>${niu('go', 'n-e')}<h3>Còn một bước</h3><p class="lg-s">Mở Gym Log trên màn hình chính, vào Tài khoản, bấm <b>Nhập mã</b>.</p>
    <output class="lg-code" aria-label="Mã đăng nhập">${c.slice(0, 4)} ${c.slice(4)}</output><p class="lg-f">Mã dùng một lần, trong 10 phút. Đừng gửi cho ai.</p></div>`);
}
async function clClaim(code, pend, create) {
  const b = $('#clGo'); if (b) clBusy(b, create ? 'Đang tạo…' : 'Đang đăng nhập…'); else openSheet(`<div class="lg lg-w" role="status">${niuBusy()}<p class="lg-s" id="clWait">Đang đăng nhập…</p></div>`);
  const busy = t => { if (b?.isConnected) clBusy(b, t); else if ($('#clWait')) $('#clWait').textContent = t; }, slow = () => busy('Máy chủ đang thức dậy…');
  try {
    if (pend.link && cloudOn()) { cloud.user = await cloudApi('/api/me/link', { code, verifier: pend.v }, slow); cloudSave(); clPendSet(null); openCloud(); toast('Đã liên kết ' + CL_NAME[pend.p]); return; }
    const r = await cloudApi('/api/auth/social', { code, verifier: pend.v, create: !!create }, slow); clPendSet(null);
    if (r.unknown) { clNew = { code, v: pend.v, p: r.provider, name: r.name, t: pend.t }; clMode = 'new'; openCloud(); return; }
    if (!create && !clMix(r.user.username)) { clMode = 'login'; openCloud(); return; } await cloudEnter(r, !!create, busy, true);
  } catch (e) { $('#toast').hidden = true; if (b?.isConnected) { clBusy(b); clErr(e.message, $('#clC') ? 'clC' : ''); return; } clMode = 'login'; openCloud(); if ($('#clErr')) clErr(e.message); else toast(e.message, 4000); }
}
const cloudWhen = () => cloud.err ? esc(cloud.err) : cloud.at ? `Đã lưu lúc ${hhmm(cloud.at)}${dayKey(cloud.at) === dayKey() ? '' : `, ${fmtDate(cloud.at)}`}` : 'Chưa lưu lần nào';
const clProvBtns = () => clProv.map(p => `<button type="button" class="lg-p" data-act="clSocial" data-p="${p}">${CL_LOGO[p]}<span>Tiếp tục với ${CL_NAME[p]}</span></button>`).join('');
const clStrong = p => p.length < 8 ? 0 : 1 + (p.length >= 12) + (/[^a-z]/i.test(p) && /[a-z]/i.test(p)); // 0 too short, 3 good
const clMeter = p => { const n = clStrong(p); return `<span class="lg-m" id="clM" data-n="${n}"><i></i><i></i><i></i><em>${!p ? 'Ít nhất 8 ký tự' : ['Còn thiếu ' + (8 - p.length) + ' ký tự', 'Tạm được', 'Khá', 'Tốt'][n]}</em></span>`; };
function clForm() {
  const reg = clMode === 'register', keep = id => esc($('#' + id)?.value || ''), top = (t, sub, back) => `<div class="lg-x">${back ? `<button class="link" data-act="clMode" data-v="login">Quay lại</button>` : ''}<button class="link" data-act="closeSheet">Đóng</button></div>${niu(clMode === 'forgot' ? 'think' : 'hi', 'n-e')}<h3>${t}</h3>${sub ? `<p class="lg-s">${sub}</p>` : ''}`, err = '<p id="clErr" class="cl-e" role="alert" hidden></p>';
  if (clMode === 'new' && clNew) return top('Chào ' + esc(clNew.name), `Tài khoản ${CL_NAME[clNew.p]} này chưa dùng ở Gym Log.`) + err + '<button class="btn primary big" id="clGo" data-act="clMake">Tạo tài khoản mới</button><button class="btn big" data-act="clHave">Tôi đã có tài khoản</button>';
  if (clMode === 'code') return top('Nhập mã', 'Mã 8 ký tự đang hiện trong trình duyệt.', true) + '<form id="clCode" class="lg-form" novalidate><label class="lbl">Mã đăng nhập<input id="clC" class="lg-ci" maxlength="9" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCD 2345"></label>' + err + '<button class="btn primary big" id="clGo">Đăng nhập</button></form>';
  if (clMode === 'forgot') return top('Quên mật khẩu', clProv.length ? `Nếu đã liên kết ${clProv.map(p => CL_NAME[p]).join(' hoặc ')}, hãy đăng nhập bằng nút dưới rồi đặt mật khẩu mới.` : '', true) + `<div class="lg-ps">${clProvBtns()}</div>` + err + '<p class="lg-f">Chưa liên kết thì không lấy lại được mật khẩu. Dữ liệu trên máy này vẫn còn, bạn có thể tạo tài khoản mới để lưu tiếp.</p>';
  const link = clNew && Date.now() - clNew.t < CL_LIVE;
  return top(reg ? 'Tạo tài khoản' : 'Đăng nhập', link ? `Đăng nhập để liên kết với ${CL_NAME[clNew.p]}.` : reg ? 'Đổi máy vẫn còn đủ buổi tập.' : cloud.lost ? 'Phiên cũ đã hết. Đăng nhập để lưu tiếp.' : 'Có lại buổi tập, lịch và món ăn của bạn.')
    + (clProv.length && !link ? `<div class="lg-ps">${clProvBtns()}</div><div class="lg-or"><span>hoặc</span></div>` : '')
    + `<form id="clForm" class="lg-form" novalidate>${reg ? `<label class="lbl">Tên của bạn<input id="clN" maxlength="40" autocomplete="name" enterkeyhint="next" value="${keep('clN') || esc(meName())}"></label>` : ''}
      <label class="lbl">Tên đăng nhập<input id="clU" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="20" value="${keep('clU') || (reg ? '' : esc(cloud.lost && cloud.user?.username || ''))}"></label>
      <div class="lbl"><label for="clP">Mật khẩu</label><span class="cl-p"><input id="clP" name="password" type="${clSee ? 'text' : 'password'}" autocomplete="${reg ? 'new-password' : 'current-password'}" enterkeyhint="go" maxlength="72" value="${keep('clP')}"><button type="button" data-act="clSee" aria-pressed="${clSee}">${clSee ? 'Ẩn' : 'Hiện'}</button></span>${reg ? clMeter($('#clP')?.value || '') : ''}</div>${err}
      ${reg ? '' : '<button type="button" class="lg-q" data-act="clMode" data-v="forgot">Quên mật khẩu?</button>'}<button class="btn primary big" id="clGo">${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button></form>
    ${!reg && clPend() ? '<button class="btn big" data-act="clMode" data-v="code">Nhập mã từ trình duyệt</button>' : ''}
    <p class="lg-t">${reg ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <button data-act="clMode" data-v="${reg ? 'login' : 'register'}">${reg ? 'Đăng nhập' : 'Đăng ký'}</button></p>
    <p class="lg-f">Ảnh cơ thể, sức khỏe, chi tiêu và ghi chú chỉ ở trên máy. <a href="quyen-rieng-tu.html" target="_blank" rel="noopener">Quyền riêng tư</a></p>`;
}
function openCloud() {
  if (!cloudHas()) return; if (!cloudOn()) { openSheet(`<div class="lg">${clForm()}</div>`); clProvLoad(); return; }
  const u = cloud.user || {}, links = u.links || [], can = clProv.concat(links.map(x => x.provider).filter(p => !clProv.includes(p))), free = u.hasPass === false || Date.now() - (cloud.social || 0) < CL_LIVE;
  openSheet(`<div class="sheet-h cl-in"><h3>Tài khoản</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="cl-u"><span class="cl-a">${esc((u.name || '?').trim()[0].toUpperCase())}</span><span class="grow"><b>${esc(u.name || '')}</b><small>${esc(u.username || '')}</small></span></div>
    <div class="cl-s${cloud.err ? ' bad' : ''}"><i></i><span class="grow"><b>${cloud.err ? 'Chưa lưu được' : 'Đã đồng bộ'}</b><small id="clWhen">${cloudWhen()}</small></span><button class="btn" data-act="clSync">Lưu ngay</button></div>
    ${cloud.hold ? `<p class="small">Tài khoản có ${cloud.hold} mục mà máy này không còn.</p><button class="btn primary big" data-act="clPull">Lấy lại về máy này</button><button class="text-btn" data-act="clWipe">Xóa các mục đó khỏi tài khoản</button>` : ''}
    ${can.length ? `<div class="cl-ls"><h4>Đăng nhập bằng</h4>${can.map(p => { const l = links.find(x => x.provider === p); return `<div class="cl-l">${CL_LOGO[p]}<span class="grow"><b>${CL_NAME[p]}</b>${l ? `<small>${esc(l.label)}</small>` : ''}</span><button class="btn" data-act="${l ? 'clUnlink' : 'clLink'}" data-p="${p}">${l ? 'Gỡ' : 'Liên kết'}</button></div>`; }).join('')}</div>` : ''}
    ${foldCard('clPw', u.hasPass === false ? 'Đặt mật khẩu' : 'Đổi mật khẩu', '', `<div class="cl-f">${free ? '' : '<label class="lbl">Mật khẩu hiện tại<input id="clOld" type="password" autocomplete="current-password" maxlength="72"></label>'}<label class="lbl">Mật khẩu mới<input id="clNew" type="password" autocomplete="new-password" maxlength="72"></label><button class="btn big" data-act="clPass">${u.hasPass === false ? 'Lưu mật khẩu' : 'Đổi và đăng xuất máy khác'}</button></div>`)}
    ${foldCard('clDel', 'Xóa tài khoản', '', `<div class="cl-f"><p class="muted small">Xóa hẳn dữ liệu trên máy chủ, không lấy lại được. Dữ liệu trên máy này vẫn còn.</p>${u.hasPass === false ? '' : '<label class="lbl">Mật khẩu<input id="clDp" type="password" autocomplete="current-password" maxlength="72"></label>'}<button class="btn danger big" data-act="clDelete">Xóa tài khoản</button></div>`)}
    <button class="btn big mt" data-act="clLogout">Đăng xuất</button><p class="lg-f">Ảnh cơ thể, sức khỏe, chi tiêu và ghi chú chuyển bằng file sao lưu. <a href="quyen-rieng-tu.html" target="_blank" rel="noopener">Quyền riêng tư</a></p>`);
  clProvLoad(); clUserLoad();
}
let clUserAt = 0;
async function clUserLoad() { // links may have changed on another phone
  if (Date.now() - clUserAt < 60e3 || TEST) return; clUserAt = Date.now(); const mine = cloud;
  try { const u = await cloudApi('/api/me'); if (cloud !== mine) return; const same = JSON.stringify(u) === JSON.stringify(cloud.user); cloud.user = u; cloudSave(); if (!same && $('.cl-in') && !/INPUT/.test(document.activeElement?.tagName || '')) openCloud(); } catch (e) { clUserAt = 0; }
}
// What needs the user's hand about the account, for the partner and the home page: [title, short title, reason]
function cloudJob() {
  if (!cloudHas()) return null; if (cloud.lost) return ['Đăng nhập lại', 'Đăng nhập', 'Dữ liệu mới chưa được lưu lên tài khoản']; if (!cloudOn()) return null;
  if (cloud.hold) return ['Xem lại tài khoản', 'Tài khoản', 'Máy này thiếu dữ liệu so với tài khoản']; const d = cloud.err && cloud.bad ? Math.floor((Date.now() - cloud.bad) / 864e5) : 0;
  return d >= 1 ? ['Lưu lên tài khoản', 'Tài khoản', `${d} ngày chưa lưu được`] : null;
}
const cloudSafe = () => cloudOn() && !cloud.err && !!cloud.at;
/* The app has moved: the old address keeps working, but shows how to take everything along. */
const APP_HOME = 'https://gymlog-app-llbl.onrender.com/', oldHome = () => location.hostname === 'huyniu.github.io';
function openMove() {
  openSheet(`<div class="sheet-h"><h3>Chuyển sang app mới</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <ol class="mv"><li><b>Lưu dữ liệu ra file</b><button class="btn big" data-act="exportData">Xuất dữ liệu</button></li><li><b>Có ảnh cơ thể thì xuất thêm</b><button class="btn big" data-act="openVault">Mở kho ảnh</button></li>
    <li><b>Mở app mới bằng Safari</b><small>Bấm Chia sẻ, chọn Thêm vào MH chính.</small><a class="btn primary big" href="${APP_HOME}" target="_blank" rel="noopener">Mở app mới</a></li><li><b>Nhập hai file đó ở app mới</b><small>Cài đặt, Sao lưu, Nhập. Ảnh nhập trong kho ảnh.</small></li></ol><p class="muted small">Đủ dữ liệu rồi hãy xóa app này.</p>`);
}
const cloudRow = () => cloudHas() ? `<button class="fc2-l" data-act="cloud"><span class="grow">${li('user')}Tài khoản</span><em>${cloudOn() ? cloud.err ? 'Chưa lưu được' : esc(cloud.user?.username || '') : cloud.lost ? 'Cần đăng nhập lại' : 'Chưa đăng nhập'}</em>${ic('chev')}</button>${oldHome() ? `<button class="fc2-l" data-act="moveOpen"><span class="grow">Chuyển sang app mới</span>${ic('chev')}</button>` : ''}` : '';
document.addEventListener('submit', e => {
  if (e.target.id === 'clForm') { e.preventDefault(); if (!$('#clGo').disabled) cloudAuth(); }
  if (e.target.id === 'clCode') { e.preventDefault(); if ($('#clGo').disabled) return; const c = $('#clC').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), p = clPend(); if (c.length !== 8) clErr('Mã có 8 ký tự', 'clC'); else if (!p) clErr('Mã đã hết hạn, hãy đăng nhập lại', 'clC'); else { clErr(''); clClaim(c, p); } }
});
document.addEventListener('input', e => { const t = e.target; if (!t.closest?.('.lg')) return; if (t.getAttribute('aria-invalid')) clErr(''); if (t.id === 'clP' && $('#clM')) $('#clM').outerHTML = clMeter(t.value); });
// Back in the app after the provider's page opened somewhere else: offer the box for the code.
const clReturn = () => { if (clLeaving || clPend()?.back) return; if ($('.lg [aria-busy=true]') && clPend() || $('#clForm') && clMode === 'login' && clPend() && !$('[data-v=code]')) openCloud(); else if ($('.cl-in [aria-busy=true]')) openCloud(); };
window.addEventListener('pageshow', e => { if (e.persisted && !cloudBack()) clReturn(); });
if (!TEST) clUnwind();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(clReturn, 600); });
const cloudActs = {
  moveOpen: openMove, cloud: () => openCloud(), cloudIn: () => { clMode = 'login'; openCloud(); }, clMode: d => { clMode = d.v; if (d.v === 'register') clNew = null; openCloud(); },
  clSocial: (d, el) => clSocial(d.p, el), clLink: (d, el) => clSocial(d.p, el, true), clMake: () => clNew && clMix('') && clClaim(clNew.code, { v: clNew.v, p: clNew.p, t: clNew.t }, true), clHave: () => { clMode = 'login'; openCloud(); },
  clUnlink: async d => { if (!confirm(`Gỡ ${CL_NAME[d.p]} khỏi tài khoản?`)) return; try { cloud.user = await cloudApi('/api/me/unlink', { provider: d.p }, cloudWake); cloudSave(); openCloud(); toast('Đã gỡ ' + CL_NAME[d.p]); } catch (e) { toast(e.message, 4000); } }, clSee: () => { clSee = !clSee; openCloud(); },
  clSync: async () => { if ($('#clWhen')) $('#clWhen').textContent = 'Đang lưu…'; await syncNow(true); $('#toast').hidden = !cloud.err; if ($('#clWhen') || $('#clForm')) openCloud(); render(); },
  clPull: async () => { await snapTake('Trước khi lấy lại'); cloud.seq = 0; cloud.snap = {}; delete cloud.hold; await A.clSync(); },
  clWipe: async () => { if (!confirm(`Xóa hẳn ${cloud.hold} mục khỏi tài khoản? Không lấy lại được.`)) return; cloud.wipeOk = 1; await A.clSync(); },
  clPass: async () => { const n = $('#clNew').value; if (n.length < 8) { toast('Mật khẩu mới cần ít nhất 8 ký tự'); return; } try { const r = await cloudApi('/api/me/password', { old: $('#clOld')?.value, password: n }, cloudWake); cloud.token = r.token; cloud.tokAt = Date.now(); cloud.user = r.user; delete cloud.social; cloudSave(); openCloud(); toast('Đã lưu mật khẩu mới'); } catch (e) { toast(e.message, 4000); } },
  clDelete: async () => { const p = $('#clDp')?.value; if ($('#clDp') && !p) { toast('Nhập mật khẩu'); return; } if (!confirm('Xóa hẳn tài khoản trên máy chủ?')) return; try { await cloudApi('/api/me/delete', { username: cloud.user.username, password: p }, cloudWake); cloudOut(); try { localStorage.removeItem(CLOUD_LAST); } catch (e) { /* no storage */ } openCloud(); toast('Đã xóa tài khoản'); } catch (e) { toast(e.message, 4000); } },
  clLogout: async () => { if (!confirm('Đăng xuất? Dữ liệu trên máy này vẫn còn.')) return; if (!await syncNow() && cloudOn() && !confirm('Có thay đổi chưa lưu được lên tài khoản. Vẫn đăng xuất?')) return; cloudOut(); openCloud(); render(); },
};
if (!TEST) { window.addEventListener('load', () => syncSoon(2500)); setInterval(() => { if (document.visibilityState === 'visible') syncSoon(100); }, 10 * 60e3); }
