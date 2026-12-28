// Encrypted body photo vault, AI body review, before/after collage.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

/* Each side of a comparison is a week, or one day of it: { w: start of the week, d: day key or '' for the whole week }.
   A whole week gives the newest photo of each pose. */
const cmpDays = w => [...new Set(vault.items.filter(i => weekStart(i.t) === w).map(i => dayKey(i.t)))].sort().reverse();
function cmpSides() {
  const wk = [...new Set(vault.items.map(i => weekStart(i.t)))].sort((a, b) => a - b), one = wk.length === 1 ? cmpDays(wk[0]) : null;
  const std = one ? [{ w: wk[0], d: one[one.length - 1] }, { w: wk[0], d: one[0] }] : [{ w: wk[0], d: '' }, { w: wk[wk.length - 1], d: '' }];
  return std.map((s, i) => { const c = vault.cmp?.[i]; return !c || !wk.includes(c.w) ? s : { w: c.w, d: cmpDays(c.w).includes(c.d) ? c.d : '' }; }); // a deleted photo may have taken its day away
}
const cmpShots = s => POSES.map(p => vault.items.filter(i => i.pose === p && (s.d ? dayKey(i.t) === s.d : weekStart(i.t) === s.w)).sort((a, b) => b.t - a.t)[0] || null);
const cmpAt = s => s.d ? dayStart(s.d) : s.w;
function cmpPick(i, w, d) { const c = cmpSides(); c[i] = { w, d }; vault.cmp = c; render(); }
async function buildCollage(sa, sb) {
  const A = cmpShots(sa), B = cmpShots(sb), cols = POSES.map((p, i) => [A[i], B[i]]).filter(([x, y]) => x && y);
  if (!cols.length) throw new Error('Hai bên cần có chung ít nhất 1 tư thế');
  const load = async it => { const src = await vaultFull(it.id); return new Promise((ok, bad) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => bad(new Error('Không đọc được ảnh')); img.src = src; }); };
  const W = 360, H = 480, head = 56, c = document.createElement('canvas'); c.width = cols.length * W + (cols.length + 1) * 8; c.height = head + 2 * (H + 34) + 16;
  const g = c.getContext('2d'); g.fillStyle = '#0e0e10'; g.fillRect(0, 0, c.width, c.height);
  const wAt = t => { const x = bodyLog().filter(b => b.w && Math.abs(b.t - t) < 4 * 864e5).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]; return x ? ` · ${fmtNum(x.w)} kg` : ''; };
  g.fillStyle = '#3d82ff'; g.font = 'bold 26px sans-serif'; g.fillText('Trước → Sau', 12, 38);
  for (const [k, w] of [[0, sa], [1, sb]]) {
    const y0 = head + k * (H + 34);
    g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.fillText((w.d ? '' : 'Tuần ') + new Date(cmpAt(w)).toLocaleDateString('vi-VN') + wAt(cmpAt(w) + (w.d ? .5 : 3) * 864e5), 12, y0 + 22);
    for (const [ci, pair] of cols.entries()) {
      const img = await load(pair[k]), x = 8 + ci * (W + 8), y = y0 + 30, s = Math.max(W / img.width, H / img.height);
      g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.drawImage(img, x + (W - img.width * s) / 2, y + (H - img.height * s) / 2, img.width * s, img.height * s); g.restore();
    }
  }
  return c.toDataURL('image/jpeg', .86);
}
const cmpReady = () => new Set(vault.items.map(i => dayKey(i.t))).size >= 2;
let collageUrl = null;
async function openCollage() {
  if (!cmpReady()) { toast('Cần ảnh của ít nhất 2 ngày'); return; }
  const late = s => Math.max(...cmpShots(s).map(x => x?.t || 0)), [sa, sb] = cmpSides().sort((a, b) => late(a) - late(b)); // older on top
  openSheet(`<div class="sheet-h"><h3>Ảnh trước – sau</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="empty">${niuBusy()}Đang ghép ảnh…</div>`);
  try {
    collageUrl = await buildCollage(sa, sb);
    openSheet(`<div class="sheet-h"><h3>Ảnh trước – sau</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <img src="${collageUrl}" alt="" style="width:100%;border-radius:12px">
      <div class="muted small mt" style="color:var(--warn)">Ảnh ghép này KHÔNG được mã hóa. Lưu ra máy là nằm trong Ảnh/Tệp như ảnh thường.</div>
      <button class="btn primary big mt" data-act="collageSave">${ic('download')} Lưu / chia sẻ</button>`, () => { collageUrl = null; });
  } catch (e) { openSheet(`<div class="sheet-h"><h3>Ảnh trước – sau</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="empty">${esc(e.message)}</div>`); }
}
async function saveCollage() {
  if (!collageUrl) return;
  const blob = await (await fetch(collageUrl)).blob(), file = new File([blob], `truoc-sau-${dayKey()}.jpg`, { type: 'image/jpeg' });
  await shareFile(file);
}

/* ---------- body photo vault: IndexedDB, AES-GCM with a key derived from the user's password ----------
   The password is never stored; only a salt and an encrypted check value. Wrong password -> decrypt fails. */
const VAULT_DB = 'gymlog-vault', POSES = ['Trước', 'Nghiêng', 'Sau'];
let vault = { key: null, items: [], reviews: {}, salt: null, busy: false, fails: 0, lockUntil: 0, pose: 'Trước', cmp: null, ghost: false };
let vaultIdleT = null;
function vaultTouch() {
  clearTimeout(vaultIdleT);
  if (vault.key) vaultIdleT = setTimeout(() => { if (vault.key) { vaultAutoLock(); toast('Kho ảnh tự khóa do không thao tác', 2500); } }, 5 * 60e3);
}
function vdb() {
  return new Promise((ok, bad) => { const r = indexedDB.open(VAULT_DB, 1);
    r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('meta'); db.createObjectStore('photos', { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
}
// One transaction over one store, or several (then fn gets one store each): everything in it is saved, or nothing is.
async function vtx(store, mode, fn) {
  const db = await vdb(), names = [].concat(store);
  try {
    return await new Promise((ok, bad) => { const t = db.transaction(names, mode); let res;
      t.oncomplete = () => ok(res && 'result' in res ? res.result : undefined); t.onerror = t.onabort = () => bad(t.error || new Error('Không ghi được kho ảnh'));
      try { res = fn(...names.map(n => t.objectStore(n))); } catch (e) { try { t.abort(); } catch (x) {} bad(e); } });
  } finally { db.close(); }
}
const vGet = (store, k) => vtx(store, 'readonly', s => s.get(k));
const vAll = store => vtx(store, 'readonly', s => s.getAll());
const vPut = (store, v, k) => vtx(store, 'readwrite', s => k === undefined ? s.put(v) : s.put(v, k));
const vDel = (store, k) => vtx(store, 'readwrite', s => s.delete(k));
const VAULT_ITER = 310000;
async function deriveKey(pw, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: VAULT_ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function enc(key, buf) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, buf) }; }
const dec = (key, x) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv }, key, x.data);
const CHECK = 'gymlog-vault-ok';
// A read error must not look like "no vault yet": a new password over an existing vault would make its photos unreadable.
const vaultMeta = () => vGet('meta', 'kdf');
async function vaultSetPassword(pw) {
  if (await vaultMeta()) throw new Error('Kho ảnh đã có mật khẩu. Mở lại trang này rồi nhập mật khẩu cũ.');
  const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey(pw, salt);
  await vPut('meta', { salt, check: await enc(key, new TextEncoder().encode(CHECK)) }, 'kdf');
  vault.key = key; vault.salt = salt; await vaultLoad();
}
async function vaultUnlock(pw) {
  const m = await vaultMeta(), key = await deriveKey(pw, m.salt);
  try { if (new TextDecoder().decode(await dec(key, m.check)) !== CHECK) throw 0; } catch (e) { return false; }
  vault.key = key; vault.salt = m.salt; await vaultLoad(); vaultTouch(); return true;
}
async function vaultChangePassword(oldPw, newPw) {
  const m = await vaultMeta(); if (!m) throw new Error('Chưa có kho ảnh');
  const oldKey = await deriveKey(oldPw, m.salt);
  try { if (new TextDecoder().decode(await dec(oldKey, m.check)) !== CHECK) throw 0; } catch (e) { throw new Error('Mật khẩu hiện tại không đúng'); }
  const salt = crypto.getRandomValues(new Uint8Array(16)), newKey = await deriveKey(newPw, salt);
  const rows = await vAll('photos'), rvRow = await vGet('meta', 'reviews');
  const decRows = [];
  for (const r of rows) decRows.push({ id: r.id, t: r.t, pose: r.pose, full: await dec(oldKey, r.full), thumb: await dec(oldKey, r.thumb) });
  const decRev = rvRow ? await dec(oldKey, rvRow) : null;
  // Everything is encrypted first and saved in one go, so closing the app half way leaves the old password working.
  const check = await enc(newKey, new TextEncoder().encode(CHECK)), out = [], rev = decRev && await enc(newKey, decRev);
  for (const r of decRows) out.push({ id: r.id, t: r.t, pose: r.pose, full: await enc(newKey, r.full), thumb: await enc(newKey, r.thumb) });
  await vtx(['meta', 'photos'], 'readwrite', (meta, photos) => { meta.put({ salt, check }, 'kdf'); meta.delete('face'); out.forEach(r => photos.put(r)); if (rev) meta.put(rev, 'reviews'); });
  vault.face = null; // it held the old key
  if (!vault.key) return; // locked meanwhile: the new password opens it
  vault.key = newKey; vault.salt = salt; await vaultLoad(); vaultTouch();
}
function openVaultPw() {
  openSheet(`<div class="sheet-h"><h3>Đổi mật khẩu kho ảnh</h3><button class="link" data-act="closeSheet">Hủy</button></div>
    <div class="muted small" style="margin-bottom:10px">Toàn bộ ảnh sẽ được mã hóa lại bằng mật khẩu mới.${vault.face ? ' Đổi xong cần bật lại Face ID.' : ''}</div>
    <input id="vpOld" type="password" inputmode="numeric" autocomplete="off" placeholder="Mật khẩu hiện tại">
    <input id="vpNew" type="password" inputmode="numeric" autocomplete="off" placeholder="Mật khẩu mới (≥ 4 ký tự)" style="margin-top:8px">
    <input id="vpNew2" type="password" inputmode="numeric" autocomplete="off" placeholder="Nhập lại mật khẩu mới" style="margin-top:8px">
    <button class="btn primary big mt" data-act="vaultPwSave">Đổi mật khẩu</button>`);
}
async function openSlider(a, b, pose) {
  const [A, B] = [a, b].map(id => vault.items.find(i => i.id === id)).sort((x, y) => (x?.t || 0) - (y?.t || 0)); // older photo always on the left
  if (!A || !B) { toast('Thiếu ảnh ở một trong hai bên'); return; }
  openSheet(`<div class="sheet-h"><h3>Trượt so sánh · ${esc(pose)}</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="empty">${niuBusy()}Đang mở ảnh…</div>`);
  const [srcA, srcB] = await Promise.all([vaultFull(A.id), vaultFull(B.id)]);
  openSheet(`<div class="sheet-h"><h3>Trượt so sánh · ${esc(pose)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="slider-box" id="sliderBox" style="--pos:50%">
      <img src="${srcB}" alt="Sau">
      <img class="sl-top" src="${srcA}" alt="Trước">
      <i class="sl-line"></i>
      <span class="sl-lbl l">${new Date(A.t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}</span>
      <span class="sl-lbl r">${new Date(B.t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}</span>
    </div>
    <input type="range" id="slRange" min="0" max="100" value="50" class="sl-range">`);
  // drag straight on the photo as well as on the range
  const box = $('#sliderBox'), set = e => { const r = box.getBoundingClientRect(), p = Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)); box.style.setProperty('--pos', p + '%'); $('#slRange').value = Math.round(p); };
  box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); set(e); });
  box.addEventListener('pointermove', e => { if (box.hasPointerCapture(e.pointerId)) set(e); });
}
async function vaultLoad() {
  const key = vault.key, rows = (await vAll('photos')).sort((a, b) => b.t - a.t), items = [];
  for (const r of rows) { try { items.push({ id: r.id, t: r.t, pose: r.pose, thumb: URL.createObjectURL(new Blob([await dec(key, r.thumb)], { type: 'image/jpeg' })) }); } catch (e) { /* unreadable item */ } }
  const reviews = await loadReviews(key);
  if (!key || vault.key !== key) { items.forEach(i => URL.revokeObjectURL(i.thumb)); return; } // locked while loading
  vaultUrls(); vault.items = items; vault.reviews = reviews; vaultIndex(items.length === rows.length);
  await vaultCount().catch(() => {});
}
function vaultUrls() { vault.items.forEach(i => { URL.revokeObjectURL(i.thumb); if (i.full) URL.revokeObjectURL(i.full); }); }
function vaultLock() { clearTimeout(vaultIdleT); vaultUrls(); vault = { ...vault, key: null, items: [], reviews: {}, cmp: null, ghost: false }; }
// Locks and also takes any open photo off the screen. A photo or file just picked is kept for after the unlock.
function vaultAutoLock() {
  const f = vault.pendingFile, t = vaultFileText; vaultLock();
  if (tab === 'vault') { closeSheet(); render(); vault.pendingFile = f; vaultFileText = t; }
}
function resizeJpeg(src, max, q) {
  return new Promise((ok, bad) => { const img = new Image(); img.onload = () => {
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => b ? ok(b) : bad(new Error('Không xử lý được ảnh')), 'image/jpeg', q); };
    img.onerror = () => bad(new Error('Không đọc được ảnh')); img.src = src; });
}
async function vaultAdd(file) {
  const key = vault.key; // saved even if the vault locks meanwhile
  const url = URL.createObjectURL(file);
  try {
    const [full, thumb] = await Promise.all([resizeJpeg(url, 1280, .82), resizeJpeg(url, 300, .7)]);
    const age = Date.now() - file.lastModified, t = age > 10 * 6e4 && age < 60 * 864e5 ? file.lastModified : Date.now();
    const id = uid();
    await vPut('photos', { id, t, pose: vault.pose, full: await enc(key, await full.arrayBuffer()), thumb: await enc(key, await thumb.arrayBuffer()) });
    S.photoAt = Math.max(S.photoAt || 0, t); S.vLastAdd = { id, at: Date.now(), w: weekStart(t) }; save();
    if (vault.key) await vaultLoad();
  } finally { URL.revokeObjectURL(url); }
}
async function vaultFull(id) {
  const it = vault.items.find(i => i.id === id); if (!it) return null;
  if (!it.full) { const r = await vGet('photos', id); it.full = URL.createObjectURL(new Blob([await dec(vault.key, r.full)], { type: 'image/jpeg' })); }
  return it.full;
}
// Export keeps everything encrypted (salt, check value, photos) so the file is safe to keep in iCloud.
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const packEnc = x => ({ iv: b64(x.iv), data: b64(x.data) }), unpackEnc = x => ({ iv: unb64(x.iv), data: unb64(x.data).buffer });
// Which photos are already in a backup file. Kept in the vault's own database, because it is about this phone only:
// saved = { ids, since: when the first photo not in a file was noticed }. Works while the vault is locked.
let vaultUn = { n: 0, since: 0, none: true };
async function vaultCount(mark, exported) {
  let out = null;
  await vtx(['meta', 'photos'], 'readwrite', (meta, photos) => {
    const a = meta.get('saved'), b = photos.getAllKeys();
    b.onsuccess = () => {
      const o = a.result || {}, ids = new Set([...(o.ids || []), ...(mark || [])]), keep = b.result.filter(x => ids.has(x)), n = b.result.length - keep.length;
      out = { n, since: n ? !exported && o.since || Date.now() : 0, none: !keep.length }; if (b.result.length || a.result) meta.put({ ids: keep, since: out.since }, 'saved');
    };
  });
  if (out) vaultUn = out;
}
const vaultDue = () => vaultUn.n > 0 && Date.now() - vaultUn.since >= (vaultUn.none ? 3 : 14) * 864e5;
async function vaultExport() {
  const m = await vaultMeta(), rows = await vAll('photos'), rv = await vGet('meta', 'reviews');
  const json = JSON.stringify({ app: 'gymlog-vault', v: 1, salt: b64(m.salt), check: packEnc(m.check), ...(rv ? { reviews: packEnc(rv) } : {}), photos: rows.map(r => ({ id: r.id, t: r.t, pose: r.pose, full: packEnc(r.full), thumb: packEnc(r.thumb) })) });
  const name = `gym-anh-body-${dayKey()}.gymvault`, file = new File([json], name, { type: 'application/octet-stream' });
  if (!await shareFile(file, name)) return; // closed without saving
  await vaultCount(rows.map(r => r.id), true); render(); toast(`Đã xuất ${rows.length} ảnh`, 3000);
}
// Every vault has its own random salt, so two vaults never share a key, even with the same password.
// A file from another vault is opened with its own password and encrypted again with this vault's key.
async function vaultImport(text, pw) {
  let d = null; try { d = JSON.parse(text); } catch (e) {}
  if (d?.app !== 'gymlog-vault' || !d.salt || !d.check || !Array.isArray(d.photos)) throw new Error('Không phải file kho ảnh');
  const m = await vaultMeta(), salt = unb64(d.salt);
  if (m && b64(m.salt) !== d.salt) {
    const key = vault.key; if (!key) { vaultFileText = text; throw new Error('Mở khóa kho ảnh trước, app sẽ nhập file tiếp'); }
    if (pw == null) return null; // the caller asks for the file's password
    const old = await deriveKey(pw, salt), move = async x => enc(key, await dec(old, unpackEnc(x)));
    try { if (new TextDecoder().decode(await dec(old, unpackEnc(d.check))) !== CHECK) throw 0; } catch (e) { throw new Error('Sai mật khẩu của file sao lưu'); }
    const rows = []; for (const p of d.photos) rows.push({ id: p.id, t: p.t, pose: p.pose, full: await move(p.full), thumb: await move(p.thumb) }); // all readable before anything is saved
    await vtx('photos', 'readwrite', s => { rows.forEach(r => s.put(r)); });
    if (d.reviews) { vault.reviews = { ...JSON.parse(new TextDecoder().decode(await dec(old, unpackEnc(d.reviews)))), ...vault.reviews }; await saveReviews(key); }
    await vaultCount(rows.map(r => r.id)).catch(() => {}); return rows.length;
  }
  const check = unpackEnc(d.check), rows = d.photos.map(p => ({ id: p.id, t: p.t, pose: p.pose, full: unpackEnc(p.full), thumb: unpackEnc(p.thumb) }));
  const rev = d.reviews && !(await vGet('meta', 'reviews')) ? unpackEnc(d.reviews) : null;
  await vtx(['meta', 'photos'], 'readwrite', (meta, photos) => { if (!m) meta.put({ salt, check }, 'kdf'); rows.forEach(r => photos.put(r)); if (rev) meta.put(rev, 'reviews'); });
  await vaultCount(rows.map(r => r.id)).catch(() => {}); return d.photos.length;
}
let vaultFileText = null;
async function vaultImportFile(text, pw) {
  const n = await vaultImport(text, pw);
  if (n == null) {
    vaultFileText = text;
    openSheet(`<div class="sheet-h"><h3>Mật khẩu của file sao lưu</h3><button class="link" data-act="closeSheet">Hủy</button></div>
      <p class="muted">Nhập mật khẩu của kho ảnh lúc bạn xuất file này. Nhập xong, ảnh dùng mật khẩu của kho hiện tại.</p>
      <input id="vfPw" type="password" inputmode="numeric" autocomplete="off" placeholder="Mật khẩu của file">
      <button class="btn primary big mt" data-act="vaultImportPw">Nhập ảnh</button>`, () => { vaultFileText = null; });
    return;
  }
  if (pw != null) closeSheet();
  vault.needsSetup = false; if (vault.key) await vaultLoad(); render();
  toast(vault.key ? `Đã nhập ${n} ảnh` : `Đã nhập ${n} ảnh. Mở khóa bằng mật khẩu của file đó.`, 4000);
}
function viewVault() {
  if (vault.err) return `<div class="card vault-lock"><div class="title">Chưa đọc được kho ảnh</div><div class="muted small" style="margin-bottom:12px">Ảnh vẫn còn trên máy. Thử lại, nếu không được thì đóng hẳn app rồi mở lại.</div><button class="btn primary big" data-act="vaultRetry">Thử lại</button></div>`;
  if (vault.busy) return `<div class="empty">${niuBusy()}Đang xử lý…</div>`;
  if (!vault.key) {
    const setup = vault.needsSetup;
    return `<div class="card vault-lock">
      <div class="title">${setup ? 'Đặt mật khẩu cho kho ảnh' : 'Kho ảnh body đang khóa'}</div>
      <div class="muted small" style="margin-bottom:12px">${setup ? '<b style="color:var(--warn)">Quên mật khẩu là mất ảnh</b>, không lấy lại được.' : vault.face ? 'Quét khuôn mặt hoặc nhập mật khẩu.' : 'Nhập mật khẩu để mở.'}</div>
      ${!setup && vault.face ? '<button class="btn primary big" data-act="faceOpen" style="margin-bottom:18px">Mở bằng Face ID</button>' : ''}
      <input id="vPw" type="password" inputmode="numeric" autocomplete="off" placeholder="Mật khẩu">
      ${setup ? '<input id="vPw2" type="password" inputmode="numeric" autocomplete="off" placeholder="Nhập lại mật khẩu" style="margin-top:8px">' : ''}
      <button class="btn ${!setup && vault.face ? '' : 'primary '}big mt" data-act="${setup ? 'vaultSetup' : 'vaultOpen'}">${setup ? 'Tạo kho ảnh' : vault.face ? 'Mở bằng mật khẩu' : 'Mở khóa'}</button>
      <button class="text-btn" data-act="vaultImportBtn">Nhập kho ảnh từ file sao lưu</button></div>`;
  }
  const weeks = {}; vault.items.forEach(i => { const w = weekStart(i.t); (weeks[w] = weeks[w] || []).push(i); });
  const wk = Object.keys(weeks).map(Number).sort((a, b) => b - a), lbl = w => `Tuần ${new Date(w).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}`;
  const due = !S.photoAt || daysAgo(S.photoAt) >= 7, sides = vault.items.length ? cmpSides() : [], shots = sides.map(cmpShots);
  return `${bodyRevCard()}<div class="card">
      <div class="row gap"><div class="grow"><div class="title">Thêm ảnh tuần này ${tip('photo')}</div><div class="muted small">${due ? '<b style="color:var(--warn)">Đến lúc chụp</b> · ' : ''}${S.photoAt ? 'Lần cuối ' + (daysAgo(S.photoAt) ? daysAgo(S.photoAt) + ' ngày trước' : 'hôm nay') : 'Chưa có ảnh'}</div></div>
        <button class="btn" data-act="vaultLock">${ic('x')} Khóa</button></div>
      <div class="seg mt">${POSES.map(p => `<button class="${vault.pose === p ? 'on' : ''}" data-act="vaultPose" data-v="${p}">${p}</button>`).join('')}</div>
      <button class="btn primary big mt" data-act="vaultShot">${ic('camera')} Chụp / chọn ảnh ${vault.pose.toLowerCase()}</button>
</div>
    ${cmpReady() ? `<div class="card"><div class="title" style="margin-bottom:8px">So sánh</div>
      <div class="cmp-s">${sides.map((s, i) => { const ds = cmpDays(s.w), dl = k => new Date(dayStart(k)).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' }).replace(',', ''); return `<div><b>${i ? 'Sau' : 'Trước'}</b><select id="${i ? 'vCmpB' : 'vCmpA'}" aria-label="Tuần ${i ? 'sau' : 'trước'}">${wk.map(w => `<option value="${w}" ${w === s.w ? 'selected' : ''}>${lbl(w)}</option>`).join('')}</select>
        <select id="${i ? 'vDayB' : 'vDayA'}" aria-label="Ngày ${i ? 'sau' : 'trước'}">${ds.length > 1 ? `<option value="">Cả tuần</option>` : ''}${ds.map(k => `<option value="${k}" ${k === s.d || ds.length === 1 ? 'selected' : ''}>${dl(k)}</option>`).join('')}</select></div>`; }).join('')}</div>
      ${POSES.map((p, n) => { const [A, B] = shots.map(l => l[n]), cell = x => x ? `<div class="vc-i"><img src="${x.thumb}" data-act="vaultView" data-id="${x.id}" alt=""><small>${new Date(x.t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}</small></div>` : '<i></i>';
        return A || B ? `<div class="vcmp"><span>${p}${A && B && A !== B ? `<button class="link sl-btn" data-act="vaultSlide" data-a="${A.id}" data-b="${B.id}" data-p="${p}">Trượt</button>` : ''}</span><div class="vc-2">${cell(A)}${cell(B)}</div></div>` : ''; }).join('')}
      <button class="btn big mt" data-act="collage">${ic('camera')} Tạo ảnh ghép trước – sau</button>
      ${tlPoses().length ? `<button class="btn big mt" data-act="timelapse">${ic('play')} Video timelapse</button>` : ''}</div>` : ''}
    ${wk.map(w => `<div class="section-h"><h2>${lbl(w)}</h2>${vault.reviews[w] ? `<button class="link" data-act="bodyRevView" data-w="${w}" style="color:${vault.reviews[w].photoQuality === 'Chụp lại' ? 'var(--danger)' : VC[vault.reviews[w].verdict]}">${vault.reviews[w].photoQuality === 'Chụp lại' ? 'Chụp lại' : `AI ${vault.reviews[w].score}/100`}</button>` : `<span class="muted small">${weeks[w].length} ảnh</span>`}</div>
      <div class="vgrid">${weeks[w].map(i => `<button class="vcell" data-act="vaultView" data-id="${i.id}"><img src="${i.thumb}" alt=""><span>${i.pose} · ${new Date(i.t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}</span></button>`).join('')}</div>`).join('') || `<div class="empty">${niu('hi', 'n-e keep')}Chưa có ảnh nào</div>`}
    ${vault.face ? '' : '<button class="btn big mt" data-act="faceSheet">Bật mở khóa bằng Face ID</button>'}
    ${vaultDue() ? `<button class="btn big mt" data-act="vaultExport">${ic('download')} Xuất ${vaultUn.n} ảnh chưa sao lưu</button>` : ''}
    ${foldCard('vbk', 'Sao lưu và mật khẩu', vaultUn.n ? `${vaultUn.n} ảnh chưa xuất` : vault.items.length ? 'Đã xuất hết' : '', `<p class="muted small">Kho ảnh không nằm trong sao lưu thường, nhớ xuất riêng.</p>
      <div class="row gap mt"><button class="btn grow" data-act="vaultExport">${ic('download')} Xuất</button><button class="btn grow" data-act="vaultImportBtn">Nhập</button></div>
      <button class="btn big mt" data-act="vaultPwOpen">Đổi mật khẩu</button>${vault.face ? '<button class="btn big mt" data-act="faceOff">Tắt Face ID</button>' : ''}`)}`;
}
/* ---------- AI body review: mandatory once a week's 3 poses are in. Full results stay encrypted in the vault;
   S.bodyRev only keeps score/verdict per week so reminders and the day score work while the vault is locked. ---------- */
// Every new photo is graded right away. 'review' = a photo of this week is not graded yet (no key, offline, error);
// 'retake' = AI rejected the last photo. S.vLastAdd records when a photo was added, since a photo's own date can be older.
function bodyPending() {
  const w = weekStart(), v = S.vPoses?.[w], rev = S.bodyRev?.[w], la = S.vLastAdd;
  if (!v) return null;
  if (!rev || (la && la.w === w && la.at > rev.t)) return 'review';
  return rev.retake ? 'retake' : null;
}
function vaultIndex(all) {
  if (all) S.photoAt = Math.max(0, ...vault.items.map(i => i.t));
  const vp = {};
  vault.items.forEach(i => { const w = weekStart(i.t), x = vp[w] = vp[w] || { p: [], last: 0 }; if (!x.p.includes(i.pose)) x.p.push(i.pose); x.last = Math.max(x.last, i.t); });
  S.vPoses = vp; S.vDays = [...new Set(vault.items.map(i => dayKey(i.t)))]; save();
}
async function loadReviews(key) {
  const r = await vGet('meta', 'reviews'); if (!r) return {};
  try { return JSON.parse(new TextDecoder().decode(await dec(key, r))); } catch (e) { return {}; }
}
async function saveReviews(key) { await vPut('meta', await enc(key, new TextEncoder().encode(JSON.stringify(vault.reviews))), 'reviews'); }
const posesOf = w => POSES.map(p => vault.items.filter(i => weekStart(i.t) === w && i.pose === p).sort((a, b) => b.t - a.t)[0] || null);
async function photo64(id) { const blob = await resizeJpeg(await vaultFull(id), 768, .8); return b64(await blob.arrayBuffer()); }
const BODY_SCHEMA = obj({
  photoQuality: { type: 'string', enum: ['Đạt', 'Chụp lại'] }, photoIssue: { type: 'string' },
  score: { type: 'integer' }, verdict: { type: 'string', enum: ['Đạt', 'Tạm', 'Không đạt'] }, verdictReason: { type: 'string' },
  bodyFat: { type: 'string' }, summary: { type: 'string' },
  areas: { type: 'array', items: obj({ area: { type: 'string' }, note: { type: 'string' } }) },
  weakest: { type: 'string' }, posture: { type: 'string' }, vsLast: { type: 'string' }, vsFirst: { type: 'string' },
  nextWeek: { type: 'array', items: { type: 'string' } },
});
// The photo to grade: the one given, else the one the week's grade was for, else the week's newest.
function revPhoto(w, id) {
  return vault.items.find(i => i.id === (id || vault.reviews?.[w]?.photoId)) || vault.items.filter(i => weekStart(i.t) === w).sort((a, b) => b.t - a.t)[0] || null;
}
// Same pose: the very first photo (starting point) and the latest one before the new photo.
function revRefs(cur) {
  const same = vault.items.filter(i => i.pose === cur.pose && i.id !== cur.id && i.t < cur.t).sort((a, b) => a.t - b.t);
  const first = same[0] || null, last = same.length > 1 ? same[same.length - 1] : null;
  return { first, last };
}
async function runBodyReview(w, onPartial, id) {
  const cur = revPhoto(w, id); if (!cur) throw new Error('Chưa có ảnh nào trong tuần này');
  const { first, last } = revRefs(cur), content = [], d = t => new Date(t).toLocaleDateString('vi-VN');
  content.push({ text: `ẢNH VỪA CHỤP – ${cur.pose} (${d(cur.t)})` }); content.push({ image: await photo64(cur.id) });
  if (first) { content.push({ text: `ẢNH ĐẦU TIÊN (mốc xuất phát) – ${cur.pose} (${d(first.t)})` }); content.push({ image: await photo64(first.id) }); }
  if (last) { content.push({ text: `ẢNH GẦN NHẤT TRƯỚC ĐÓ – ${cur.pose} (${d(last.t)})` }); content.push({ image: await photo64(last.id) }); }
  const prevW = Object.keys(vault.reviews || {}).map(Number).filter(x => x !== w && vault.reviews[x].photoQuality !== 'Chụp lại').sort((a, b) => b - a)[0] ?? null;
  const p = S.profile, tr = weightTrend(), wa = bodyLog().filter(b => b.waist), tet = Math.ceil((new Date(goalDeadline().date + 'T00:00') - new Date().setHours(0, 0, 0, 0)) / 864e5);
  const pr = prevW != null ? vault.reviews[prevW] : null, last7 = [1, 2, 3, 4, 5, 6, 7].map(i => addDays(dayKey(), -i));
  const nights = last7.filter(k => S.sleep?.[k]);
  const data = {
    athlete: p ? { sex: p.sex, age: p.age, heightCm: p.height, goal: GOALS[p.goal][0], kcalTarget: targets(p).kcal, proteinTarget: targets(p).protein } : null,
    weight7DayAvgKg: tr ? Math.round(tr.now * 10) / 10 : null, weightChangeVsPrevWeekKg: tr ? Math.round(tr.rate * 10) / 10 : null,
    waistCm: wa.length ? wa[wa.length - 1].waist : null, waistFirstCm: wa.length ? wa[0].waist : null,
    daysUntilTetGoal: tet, workoutsLast7Days: S.workouts.filter(x => x.startedAt >= Date.now() - 7 * 864e5).length, plannedPerWeek: schedSeq().length,
    avgDayScoreLast7: Math.round(last7.reduce((a, k) => a + dayScore(k).score, 0) / 7),
    avgSleepHoursLast7: nights.length ? Math.round(nights.reduce((a, k) => a + sleepMin(S.sleep[k]), 0) / nights.length / 6) / 10 : 'không ghi',
    previousReview: pr ? { date: new Date(+prevW).toLocaleDateString('vi-VN'), score: pr.score, bodyFat: pr.bodyFat, weakest: pr.weakest } : null,
    pose: cur.pose, daysSinceFirstPhoto: first ? Math.round((cur.t - first.t) / 864e5) : null, daysSinceLatestPhoto: (last || first) ? Math.round((cur.t - (last || first).t) / 864e5) : null,
    hasFirstPhoto: !!first, hasLatestPhoto: !!last,
  };
  content.push({ text: 'Dữ liệu: ' + JSON.stringify(data) });
  return askAI({
    system: 'Bạn là HLV thể hình kiêm giám khảo cực kỳ khó tính, nói tiếng Việt, phũ và thẳng. Chấm MỘT ảnh body vừa chụp (tư thế ghi trong dữ liệu: trước, nghiêng hoặc sau) của người đang tập để đạt mục tiêu trước Tết, so với ẢNH ĐẦU TIÊN (mốc xuất phát) và ẢNH GẦN NHẤT trước đó cùng tư thế nếu có. ' +
      'Bước 1, kiểm tra ảnh: nếu ảnh quá tối, mờ, bị che, không thấy rõ thân người, sai tư thế, hoặc góc/khoảng cách/ánh sáng khác hẳn ảnh lần trước đến mức không so sánh được thì photoQuality="Chụp lại", photoIssue nói rõ phải sửa gì (so với ẢNH ĐẦU TIÊN và ẢNH GẦN NHẤT), score=0, verdict="Không đạt", các mục khác ghi ngắn "Chưa chấm được". Ảnh dùng được thì photoQuality="Đạt", photoIssue="". ' +
      'Bước 2, chấm khắt khe. Thang điểm: 50 = không thấy thay đổi so với lần trước; dưới 50 = xấu đi (mỡ bụng nhiều hơn, mềm hơn); 60–70 = tiến bộ nhỏ nhưng thấy được; trên 80 chỉ khi tiến bộ rõ ràng nhìn bằng mắt VÀ khớp số liệu (cân/vòng bụng); trên 90 gần như không cho. Lần đầu (không có ảnh trước) thì chấm theo khoảng cách tới mục tiêu, tối đa 60. Nghi ngờ thì chấm thấp. ' +
      'verdict so với tốc độ cần để kịp mục tiêu Tết (daysUntilTetGoal): "Đạt" khi tiến bộ đúng tốc độ, "Tạm" khi chậm, "Không đạt" khi đứng yên hoặc xấu đi. verdictReason: 1 câu có căn cứ. ' +
      'Viết NGẮN. bodyFat: ước lượng % mỡ bằng khoảng, ví dụ "18–21%". summary: 2 câu phũ, tổng dưới 40 từ, nói điều quan trọng nhất. areas: đúng 6 mục theo thứ tự Bụng, Ngực, Vai, Lưng, Tay, Chân; mỗi note 1 câu thẳng dưới 15 từ (vùng không thấy rõ thì ghi "không thấy rõ trong ảnh"). ' +
      'weakest: vùng yếu nhất và lý do. posture: lệch vai, gù, nghiêng hông, bụng đẩy trước nếu thấy; không có thì ghi "Không thấy lỗi rõ". vsLast: so với ẢNH GẦN NHẤT cụ thể chỗ nào thay đổi (không có thì so với ẢNH ĐẦU TIÊN; không có ảnh nào trước thì ghi "Lần đầu, chưa so sánh"). vsFirst: so với ẢNH ĐẦU TIÊN tổng thay đổi từ lúc bắt đầu, dưới 30 từ (không có thì ghi "Đây là ảnh mốc"). Điểm chấm theo thay đổi so với ẢNH GẦN NHẤT (hoặc ẢNH ĐẦU TIÊN nếu chỉ có ảnh đó). Vùng không nhìn thấy ở tư thế này thì ghi "không thấy ở tư thế này". ' +
      'nextWeek: đúng 3 lệnh cụ thể cho tuần tới (tập, ăn, ngủ), mỗi lệnh dưới 15 từ, dựa trên dữ liệu kèm theo. ' +
      'Luật: cấm khen xã giao và câu an ủi; chỉ khen khi thấy rõ trong ảnh. Phũ về kết quả, KHÔNG chế giễu hay xúc phạm cơ thể con người. Không khuyên ăn dưới kcalTarget, không khuyên nhịn ăn, không khuyên thuốc hay chất bổ trợ; không chẩn đoán y tế. Chỉ nói điều thấy trong ảnh hoặc có trong dữ liệu.',
    content, schema: BODY_SCHEMA, think: 'MEDIUM', maxTokens: 4000, onPartial, media: 'MEDIA_RESOLUTION_MEDIUM',
  });
}
const VC = { 'Đạt': 'var(--ok)', 'Tạm': 'var(--warn)', 'Không đạt': 'var(--danger)' };
function bodyRevHtml(r, w) {
  const retake = r.photoQuality === 'Chụp lại';
  const ph = r.photoId && vault.items.find(i => i.id === r.photoId);
  return `<div class="sheet-h"><h3>AI chấm body · ${ph ? `${ph.pose.toLowerCase()} ${new Date(ph.t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}` : `tuần ${new Date(+w).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}`}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${retake ? `<div class="verdict" style="color:var(--danger);background:color-mix(in srgb, var(--danger) 15%, transparent)"><b>Chụp lại</b><span>${esc(r.photoIssue)}</span></div>
      <div class="muted small mt">Chụp lại ảnh này rồi app tự chấm lại.</div>
      <button class="btn primary big mt" data-act="closeSheet">${ic('camera')} Đi chụp lại</button>` : `
    <div class="score"><div class="ring" style="--p:${r.score}"><b>${r.score}</b></div><div class="grow"><div class="title" style="color:${VC[r.verdict]}">${esc(r.verdict)}</div>
      <div class="muted small">${esc(r.verdictReason)}</div><div class="small" style="margin-top:4px">Mỡ ước lượng: <b>${esc(r.bodyFat)}</b></div></div></div>
    <div class="ai-card"><p>${esc(r.summary)}</p>
      <h4>Từng vùng</h4>${(r.areas || []).map(a => `<div class="rev-i"><b style="min-width:42px">${esc(a.area)}</b><span>${esc(a.note)}</span></div>`).join('')}
      <h4>Yếu nhất</h4><p>${esc(r.weakest)}</p><h4>Tư thế</h4><p>${esc(r.posture)}</p><h4>So với ảnh gần nhất</h4><p>${esc(r.vsLast)}</p>${r.vsFirst ? `<h4>So với ảnh đầu tiên</h4><p>${esc(r.vsFirst)}</p>` : ''}
      <h4>Tuần tới phải làm</h4><ol class="steps small" style="font-size:14px">${(r.nextWeek || []).map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>`}
    <button class="text-btn" data-act="bodyReview" data-w="${w}" data-id="${r.photoId || ''}">${ic('refresh')} Chấm lại</button>`;
}
function bodyRevCard() {
  const w = weekStart(), cur = posesOf(w), r = vault.reviews?.[w], bp = bodyPending();
  if (!cur.some(Boolean) && !r) return '';
  return `<div class="card body-rev">
    <div class="row gap"><span class="qt-ic">${ic('bolt')}</span><div class="grow"><div class="title" style="font-size:15px">AI chấm body tuần này</div>
      <div class="muted small">${bp === 'review' ? '<b style="color:var(--warn)">Chưa chấm, bắt buộc trước khi xong tuần</b>'
        : bp === 'retake' ? `<b style="color:var(--danger)">AI yêu cầu chụp lại:</b> ${esc(r?.photoIssue || '')}`
        : r ? `<b style="color:${VC[r.verdict]}">${r.score}/100 · ${esc(r.verdict)}</b> · mỡ ~${esc(r.bodyFat)}` : ''}
        <div style="margin-top:2px">So với ảnh đầu tiên và ảnh gần nhất.</div></div></div></div>
    ${bp === 'review' ? `<button class="btn primary big mt" data-act="bodyReview" data-w="${w}" data-id="${S.vLastAdd?.w === w ? S.vLastAdd.id : ''}">${ic('bolt')} Chấm ngay</button>`
      : r && !bp ? `<button class="btn mt" data-act="bodyRevView" data-w="${w}">Xem chi tiết</button>` : ''}
    ${(() => { const ws = Object.keys(vault.reviews || {}).map(Number).filter(x => vault.reviews[x].photoQuality !== 'Chụp lại').sort((a, b) => a - b);
      return ws.length >= 2 ? `<div class="mt">${chart(ws.map(x => vault.reviews[x].score), ws.map(x => new Date(x).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })), { t: ws.map(Number), diff: false })}</div>` : ''; })()}
  </div>`;
}
async function bodyReviewUI(w, id) {
  const key = vault.key; if (!key) return;
  openSheet(`<div class="sheet-h"><h3>AI đang chấm body… <span class="ai-sec" data-t0="${Date.now()}"></span></h3></div><div class="empty">${niuBusy()}Đang gửi ảnh và chờ AI soi từng vùng (10–40 giây)</div><div id="aiPart" class="ai-part"></div>`);
  try {
    const pid = revPhoto(w, id)?.id;
    const r = await runBodyReview(w, txt => { const p = partialJSON(txt), box = $('#aiPart'); if (box && p?.summary) box.innerHTML = `${p.score != null ? `<div class="ai-part-i"><span class="grow">Điểm</span><b>${esc(p.score)}/100 · ${esc(p.verdict || '')}</b></div>` : ''}<p class="small">${esc(p.summary)}</p>`; }, pid), t = Date.now();
    r.photoId = pid;
    r.score = Math.max(0, Math.min(100, Math.round(r.score || 0))); r.t = t;
    vault.reviews = vault.reviews || {}; vault.reviews[w] = r; await saveReviews(key);
    S.bodyRev = S.bodyRev || {}; S.bodyRev[w] = { t, score: r.score, verdict: r.verdict, bodyFat: r.bodyFat, retake: r.photoQuality === 'Chụp lại' }; save();
    if (vault.key) { openSheet(bodyRevHtml(r, w) + aiStamp()); render(); }
    else toast('Đã chấm xong. Mở kho ảnh để xem kết quả.', 3500);
  } catch (e) {
    openSheet(`<div class="sheet-h"><h3>Chưa chấm được</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <div class="muted small">${esc(e.message)}</div><button class="btn primary big mt" data-act="bodyReview" data-w="${w}" data-id="${id || ''}">${ic('refresh')} Thử lại</button>`);
  }
}
// what was waiting for the vault to open: a photo just picked, or a backup file
async function vaultAfter() {
  if (vault.pendingFile) vaultPreview();
  else if (vaultFileText) { const t = vaultFileText; vaultFileText = null; try { await vaultImportFile(t); } catch (e) { toast(e.message, 4000); } }
}
async function openVault() {
  tab = 'vault'; vault.busy = true; vault.err = false; vault.pendingFile = null; vaultFileText = null; render();
  try { const m = await vaultMeta(); vault.needsSetup = !m; vault.face = await faceRead(m); } catch (e) { vault.err = true; }
  vault.busy = false; render(); window.scrollTo(0, 0);
}

function vaultPreview() {
  const f = vault.pendingFile; if (!f) return;
  if (vault.pendingUrl) URL.revokeObjectURL(vault.pendingUrl);
  vault.pendingUrl = URL.createObjectURL(f);
  const prevRef = vault.items.find(i => i.pose === vault.pose && weekStart(i.t) < weekStart());
  openSheet(`<div class="sheet-h"><h3>Kiểm tra trước khi lưu</h3><button class="link" data-act="vaultCancel">Hủy</button></div>
    <div class="seg" style="margin-bottom:10px">${POSES.map(p => `<button class="${vault.pose === p ? 'on' : ''}" data-act="vaultPoseSheet" data-v="${p}">${p}</button>`).join('')}</div>
    <div class="ghost-box"><img src="${vault.pendingUrl}" alt="">${prevRef && vault.ghost ? `<img class="ghost-ov" src="${prevRef.thumb}" alt="">` : ''}</div>
    ${prevRef ? `<button class="btn mt" style="width:100%" data-act="vaultGhost">${vault.ghost ? 'Ẩn ảnh tuần trước' : 'Hiện ảnh tuần trước mờ (so góc)'}</button>` : ''}
    <div class="small mt" style="color:var(--warn)">Bấm Lưu là AI chấm ngay: ảnh này, ảnh đầu tiên và ảnh gần nhất cùng tư thế được gửi đi để so sánh.</div>
    <button class="btn primary big mt" data-act="vaultSave">${ic('check')} Lưu ảnh ${vault.pose.toLowerCase()}</button>
    <button class="btn big mt" data-act="vaultRepick">${ic('camera')} Chọn ảnh khác</button>`, () => { if (vault.pendingUrl) URL.revokeObjectURL(vault.pendingUrl); vault.pendingUrl = null; vault.pendingFile = null; });
}
async function vaultSavePending() {
  const f = vault.pendingFile; if (!f || !vault.key) return;
  vault.pendingFile = null; closeSheet();
  vault.busy = true; render();
  try { await vaultAdd(f); toast(`Đã lưu ảnh ${vault.pose.toLowerCase()} (đã mã hóa)`); } catch (err) { toast(err.message); }
  vault.busy = false; render();
  const la = S.vLastAdd, added = la && vault.items.find(i => i.id === la.id);
  if (vault.key && added) {
    const m = POSES.filter((p, i) => !posesOf(weekStart())[i]); if (m.length && m.length < 3) vault.pose = m[0];
    bodyReviewUI(weekStart(added.t), added.id);
  }
}
