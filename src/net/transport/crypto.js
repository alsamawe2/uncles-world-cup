/* تشفير المسار البديل من طرف إلى طرف: مفتاح لكل لاعب (ECDH P-256 ← HKDF ← AES-GCM).
   الخادم الوسيط وبقية اللاعبين في الغرفة لا يستطيعون قراءة الأوراق أو الأدوار المارّة عبره. */

const CURVE = { name: "ECDH", namedCurve: "P-256" };
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const toBase64 = (bytes) => btoa(Array.from(new Uint8Array(bytes), (b) => String.fromCharCode(b)).join(""));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function createKeyPair() {
  const pair = await crypto.subtle.generateKey(CURVE, false, ["deriveBits"]);
  return {
    privateKey: pair.privateKey,
    publicKey: toBase64(await crypto.subtle.exportKey("raw", pair.publicKey)),
  };
}

/* لكل اتجاه عدّاد يدخل في قيمة IV، فلا تتكرر أبدًا مع المفتاح نفسه */
function initVector(direction, counter) {
  const iv = new DataView(new ArrayBuffer(12));
  iv.setUint8(0, direction);
  iv.setBigUint64(4, BigInt(counter));
  return iv.buffer;
}

/**
 * قناة مشفّرة بين جهازين.
 * @param {{privateKey: CryptoKey, publicKey: string}} own مفتاحي
 * @param {string} otherKey المفتاح العام للطرف الثاني
 * @param {string} context معرّف القناة: يربط المفتاح بهذه الغرفة وهذا اللاعب
 * @param {boolean} isHost يحدد اتجاه العدّاد
 */
export async function createSecureChannel(own, otherKey, context, isHost) {
  const other = await crypto.subtle.importKey("raw", fromBase64(otherKey), CURVE, false, []);
  const secret = await crypto.subtle.deriveBits({ name: "ECDH", public: other }, own.privateKey, 256);
  const material = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveKey"]);
  const transcript = [context, ...(isHost ? [otherKey, own.publicKey] : [own.publicKey, otherKey])].join("|");
  const key = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: encoder.encode(transcript) },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const [outgoing, incoming] = isHost ? [1, 2] : [2, 1];
  let sent = 0;
  let received = 0;
  return {
    async seal(message) {
      const n = ++sent;
      const data = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv: initVector(outgoing, n) },
        key,
        encoder.encode(JSON.stringify(message)),
      );
      return { n, d: toBase64(data) };
    },
    /** يرمي خطأ إن عُبث بالرسالة أو أُعيد إرسالها. */
    async open({ n, d }) {
      if (!Number.isSafeInteger(n) || n <= received) throw new Error("replayed");
      const data = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: initVector(incoming, n) },
        key,
        fromBase64(d),
      );
      received = Math.max(received, n);
      return JSON.parse(decoder.decode(data));
    },
  };
}
