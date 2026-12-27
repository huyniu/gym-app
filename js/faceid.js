// Opening the photo vault with Face ID.
// A passkey on the phone gives the same secret each time the face is recognised (WebAuthn PRF). That secret encrypts the
// vault's key, so what is saved here is useless without the face. The password keeps working and stays the way back in.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const FACE_USER = new TextEncoder().encode('gymlog-vault'); // one fixed id: turning it on again replaces the old passkey
const faceRnd = n => crypto.getRandomValues(new Uint8Array(n));
async function faceCan() {
  try {
    if (!window.PublicKeyCredential || !navigator.credentials || !(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return false;
    const c = await PublicKeyCredential.getClientCapabilities?.(); return c?.['extension:prf'] !== false;
  } catch (e) { return false; }
}
// A record made for another password no longer fits: it counts as off.
async function faceRead(m) { const f = await vGet('meta', 'face'); return f && m && b64(f.salt) === b64(m.salt) ? f : null; }
async function faceWrapKey(secret) {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('gymlog-vault-face') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function faceSecret(id, prf) {
  const c = await navigator.credentials.get({ publicKey: { challenge: faceRnd(32), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id, transports: ['internal'] }], userVerification: 'required', timeout: 60000, extensions: { prf: { eval: { first: prf } } } } });
  return c?.getClientExtensionResults?.().prf?.results?.first || null;
}
const faceSay = e => e?.name === 'NotAllowedError' || e?.name === 'AbortError' ? 'Chưa quét được khuôn mặt' : e?.name === 'InvalidStateError' || e?.name === 'NotSupportedError' ? 'Máy này chưa hỗ trợ' : e?.message || 'Chưa bật được Face ID';

let faceNew = null; // passkey made, face still to be scanned once more: { id, prf, raw, m }
function openFace() {
  faceNew = null;
  openSheet(`<div class="sheet-h"><h3>Mở bằng Face ID</h3><button class="link" data-act="closeSheet">Hủy</button></div>
    <p class="muted">Nhập mật khẩu kho ảnh một lần. iPhone sẽ hỏi lưu một khóa truy cập (passkey), bạn đồng ý là xong. Cần iOS 18 trở lên và đã bật Chuỗi khóa iCloud.</p>
    <p class="muted">Đừng quên mật khẩu: đổi máy hoặc xóa passkey thì chỉ còn mật khẩu mở được ảnh.</p>
    <input id="vfaPw" type="password" inputmode="numeric" autocomplete="off" placeholder="Mật khẩu kho ảnh">
    <button class="btn primary big mt" data-act="faceOn">Bật Face ID</button>`, () => { faceNew = null; });
}
async function faceOn() {
  if (!faceNew) {
    const pw = $('#vfaPw').value; if (!pw) return; const m = await vaultMeta(), te = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveBits']), raw = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: m.salt, iterations: VAULT_ITER, hash: 'SHA-256' }, base, 256);
    if (!(await faceKey(raw, m))) throw new Error('Sai mật khẩu');
    if (!(await faceCan())) throw new Error('Máy này chưa hỗ trợ. Cần iPhone có Face ID và iOS 18 trở lên.');
    const prf = faceRnd(32), c = await navigator.credentials.create({ publicKey: { challenge: faceRnd(32), rp: { id: location.hostname, name: 'Gym Log' }, user: { id: FACE_USER, name: 'Kho ảnh body', displayName: 'Kho ảnh body' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }, attestation: 'none', timeout: 60000, extensions: { prf: { eval: { first: prf } } } } });
    const x = c.getClientExtensionResults?.().prf; if (!x || x.enabled === false) throw new Error('Máy này chưa hỗ trợ. Cần iOS 18 trở lên.');
    faceNew = { id: c.rawId, prf, raw, m, first: x.results?.first || null };
  }
  const f = faceNew, secret = f.first || await faceSecret(f.id, f.prf); if (!secret) throw new Error('Máy này chưa hỗ trợ. Cần iOS 18 trở lên.');
  const row = { id: f.id, prf: f.prf, salt: f.m.salt, k: await enc(await faceWrapKey(secret), f.raw) };
  const now = await vaultMeta(); if (b64(now.salt) !== b64(f.m.salt)) throw new Error('Mật khẩu vừa đổi, thử lại nhé');
  await vPut('meta', row, 'face'); vault.face = row; faceNew = null;
}
// the vault's own key from its raw bytes, or null when they are not the right ones
async function faceKey(raw, m) {
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  try { return new TextDecoder().decode(await dec(key, m.check)) === CHECK ? key : null; } catch (e) { return null; }
}
async function faceUnlock() {
  const m = await vaultMeta(), f = await faceRead(m); if (!f) { vault.face = null; throw new Error('Face ID chưa bật, mở bằng mật khẩu nhé'); }
  const secret = await faceSecret(f.id, f.prf); let key = null;
  if (secret) { try { key = await faceKey(await dec(await faceWrapKey(secret), f.k), m); } catch (e) {} }
  if (!key) throw new Error('Face ID không mở được, dùng mật khẩu nhé');
  if (tab !== 'vault') return false; // left the page while the face was being scanned
  vault.key = key; vault.salt = m.salt; await vaultLoad(); vaultTouch(); return true;
}

const faceActs = {
  faceSheet: () => openFace(),
  faceOn: async (d, b) => {
    b.disabled = true; b.textContent = 'Đang bật…';
    try { await faceOn(); closeSheet(); if (tab === 'vault') render(); toast('Lần sau mở kho ảnh bằng Face ID', 3500); }
    catch (e) { toast(faceSay(e), 4000); b.disabled = false; b.textContent = faceNew ? 'Quét khuôn mặt' : 'Bật Face ID'; }
  },
  faceOff: async () => { const was = vault.face; await vDel('meta', 'face'); vault.face = null; render(); toast('Đã tắt Face ID', 6000, async () => { await vPut('meta', was, 'face'); vault.face = await faceRead(await vaultMeta()); render(); }); },
  faceOpen: async (d, b) => {
    b.disabled = true;
    try { if (!(await faceUnlock())) return; vault.fails = 0; vault.lockUntil = 0; render(); await vaultAfter(); }
    catch (e) { b.disabled = false; toast(faceSay(e), 3500); if (!vault.face && tab === 'vault') render(); }
  },
};
