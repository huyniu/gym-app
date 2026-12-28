// The backup file: saving it, locking it with a password, reading it back.
// The password itself is never kept. The key made from it stays in this phone's database, so later backups are locked without asking again.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const BK_KEY = 'bkKey';
const bkLocked = () => !!S.settings.bkLock;
const bkB64 = buf => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(new Blob([buf])); });
const bkUn64 = async s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
async function bkSetPw(pw) { const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey(pw, salt); if (!await kvPut(BK_KEY, { key, salt })) return false; S.settings.bkLock = true; save(); return true; }
async function bkText() { // the text of the file; with a lock set but no key left it fails, it never falls back to an open file
  const plainText = JSON.stringify(S); if (!bkLocked()) return plainText;
  const k = await kvGet(BK_KEY); if (!k?.key) throw Error('nokey'); const x = await enc(k.key, new TextEncoder().encode(plainText));
  return JSON.stringify({ gymlogLock: 1, t: Date.now(), salt: await bkB64(k.salt), iv: await bkB64(x.iv), data: await bkB64(x.data) });
}
async function bkOpen(d, pw) { const key = await deriveKey(pw, await bkUn64(d.salt)); return JSON.parse(new TextDecoder().decode(await dec(key, { iv: await bkUn64(d.iv), data: await bkUn64(d.data) }))); }
// days since the last backup, or since the first record when there has been none; 0 while there is almost nothing to lose
function sinceBackup() {
  const l = [...S.workouts.map(w => w.startedAt), ...['notes', 'spend', 'todos', 'vitals'].flatMap(q => (S[q] || []).map(x => x.t))]; return l.length >= 3 ? daysAgo(S.lastBackup || l.reduce((a, t) => Math.min(a, t), Infinity)) : 0;
}
// With an account only what never leaves the phone can be lost, and that changes slowly: once a month is enough.
const onlyHere = () => ['notes', 'todos', 'spend', 'vitals', 'meds', 'labs', 'habits'].some(k => S[k]?.length) || ['mood', 'steps'].some(k => Object.keys(S[k] || {}).length);
const backupDue = days => cloudSafe() ? onlyHere() && sinceBackup() >= 30 : sinceBackup() >= days;
function openBkLock() {
  const on = bkLocked();
  openSheet(`<div class="sheet-h"><h3>Mật khẩu file sao lưu</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <p class="rk-why">${on ? 'Đang bật. File xuất ra phải có mật khẩu mới mở được.' : 'File sao lưu có số liệu sức khỏe, chi tiêu và ghi chú. Đặt mật khẩu để người khác cầm file cũng không đọc được.'}</p>
    <label for="bkP">${on ? 'Mật khẩu mới' : 'Mật khẩu, ít nhất 6 ký tự'}</label><input id="bkP" type="password" autocomplete="new-password" maxlength="100"><label for="bkP2">Nhập lại</label><input id="bkP2" type="password" autocomplete="new-password" maxlength="100">
    <button class="btn primary big mt" data-act="bkSave">${on ? 'Đổi mật khẩu' : 'Bật mật khẩu'}</button>${on ? '<button class="text-btn" data-act="bkOff" style="color:var(--danger)">Tắt mật khẩu</button>' : ''}
    <p class="rk-tip">Quên mật khẩu thì không ai mở được file, kể cả app này. ${on ? 'File đã xuất trước đây vẫn dùng mật khẩu cũ.' : 'Mật khẩu này khác với mật khẩu kho ảnh.'}</p>`);
}
function bkAsk(d) { // a locked file was picked
  openSheet(`<div class="sheet-h"><h3>File có mật khẩu</h3><button class="link" data-act="closeSheet">Hủy</button></div><p class="rk-why">Sao lưu ngày ${isFinite(d.t) ? fmtDate(d.t) : 'không rõ'}. Nhập mật khẩu đã đặt lúc đó.</p><label for="bkI">Mật khẩu</label><input id="bkI" type="password" autocomplete="off" maxlength="100"><button class="btn primary big mt" data-act="bkTry">Mở file</button>`, () => { bkFile = null; });
  bkFile = d;
}
let bkFile = null;
function importOpen(d) { // the sheet that asks what to do with a file that has been read
  if (!Array.isArray(d.workouts) || !Array.isArray(d.routines)) throw Error('file');
  d.workouts = d.workouts.filter(w => w && w.id && isFinite(w.startedAt) && Array.isArray(w.exercises)); d.routines = d.routines.filter(r => r && r.id && Array.isArray(r.exercises));
  const x = pendingImport = hydrate(d), ids = new Set(S.workouts.map(w => w.id)), fresh = x.workouts.filter(w => !ids.has(w.id)).length;
  const more = [[Object.keys(x.food || {}).length, 'ngày ăn uống'], [(x.spend || []).length, 'khoản chi'], [(x.notes || []).length, 'ghi chú'], [(x.vitals || []).length, 'số đo sức khỏe']].filter(q => q[0]).map(q => `${fmtNum(q[0])} ${q[1]}`).join(', ');
  openSheet(`<div class="sheet-h"><h3>Nhập dữ liệu</h3><button class="link" data-act="closeSheet">Hủy</button></div>
    <div class="muted" style="margin-bottom:14px">File có <b style="color:var(--text)">${x.workouts.length} buổi tập</b>, ${x.routines.length} buổi trong lịch${more ? `, ${more}` : ''}${x.lastBackup ? `. Lần sao lưu trước đó: ${fmtDate(x.lastBackup)}` : ''}.</div>
    <button class="btn primary big" data-act="importMerge">Gộp: thêm ${fresh} buổi chưa có</button><div class="muted small" style="margin:6px 0 14px">Giữ nguyên dữ liệu hiện tại, chỉ thêm những gì chưa có.</div>
    <button class="btn danger big" data-act="importReplace">Thay thế toàn bộ</button><div class="muted small" style="margin-top:6px">Xóa dữ liệu hiện tại (${S.workouts.length} buổi) và dùng dữ liệu trong file.</div>`, () => { pendingImport = null; });
}

const backupActs = {
  exportData: async () => {
    await mediaLoaded; // meal photos live in IndexedDB and are read back in after start-up
    let text; try { text = await bkText(); } catch (e) { toast('Không tìm thấy khóa của mật khẩu. Đặt lại mật khẩu rồi xuất lại', 5000); openBkLock(); return; }
    const name = `gym-backup-${dayKey()}.json`, file = new File([text], name, { type: 'application/json' }), nPh = Object.keys(S.photos || {}).length, nQ = (S.mealQueue || []).length;
    const done = () => { S.lastBackup = Date.now(); save(); render(); toast(`Đã sao lưu ${S.workouts.length} buổi tập${nPh ? `, ${nPh} ảnh bữa ăn` : ''}${nQ ? `, ${nQ} ảnh chờ AI` : ''}${bkLocked() ? ', có mật khẩu' : ''}`, 3500); };
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); done(); return; } catch (e) { if (e.name === 'AbortError') return; } } // refused for another reason: save it as a download
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); done();
  },
  bkLock: () => openBkLock(),
  bkSave: async (d, b) => {
    const p = $('#bkP').value; if (p.length < 6) { toast('Mật khẩu cần ít nhất 6 ký tự'); return; } if (p !== $('#bkP2').value) { toast('Hai lần nhập không giống nhau'); return; }
    b.disabled = true; const ok = await bkSetPw(p).catch(() => false); b.disabled = false; if (!ok) { toast('Máy không lưu được khóa, chưa đổi gì'); return; } closeSheet(); render(); toast('Từ giờ file sao lưu có mật khẩu. Xuất một file mới nhé', 4500);
  },
  bkOff: async () => { S.settings.bkLock = false; save(); await kvPut(BK_KEY, null); closeSheet(); render(); toast('Đã tắt mật khẩu file sao lưu'); },
  bkTry: async (d, b) => { const f = bkFile; if (!f) return; b.disabled = true; let x; try { x = await bkOpen(f, $('#bkI').value); } catch (e) { b.disabled = false; toast('Sai mật khẩu hoặc file bị hỏng'); return; } if (bkFile !== f) return; try { importOpen(x); } catch (e) { toast('File không hợp lệ'); } },
};
