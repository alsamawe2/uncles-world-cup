import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE_LENGTH, newCode, normalizeCode } from "../../src/net/codes.js";
import { cleanText, rateLimiter, sanitize, uniqueName } from "../../src/net/guard.js";
import { createKeyPair, createSecureChannel } from "../../src/net/transport/crypto.js";

test("رموز الغرف واضحة، وتُقبل كما يكتبها الناس", () => {
  for (let i = 0; i < 200; i++) assert.match(newCode(), /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(normalizeCode(" ab-3 xyz9 "), "AB3XYZ");
  assert.equal(normalizeCode("ABCDEFGHIJ").length, CODE_LENGTH);
  assert.equal(normalizeCode(null), "");
});

test("النصوص القادمة من الشبكة تُنظّف", () => {
  assert.equal(cleanText("  <b>علي</b>\u202e\u0000 "), "bعلي/b");
  assert.equal(cleanText("محمد", 2), "مح");
  assert.equal(cleanText(undefined), "");
  assert.equal(cleanText("a".repeat(9000)).length, 500);
});

test("الرسائل القادمة من الشبكة محدودة الشكل والحجم", () => {
  assert.deepEqual(sanitize({ t: "a", a: { k: "play", n: 3, ok: true, x: null } }), {
    t: "a",
    a: { k: "play", n: 3, ok: true, x: null },
  });
  assert.deepEqual(sanitize({ n: NaN, i: Infinity, f: () => 1 }), { n: 0, i: 0, f: null });
  assert.equal(sanitize(Array(5000).fill(1)).length, 400);
  const hostile = sanitize(JSON.parse('{"__proto__": {"admin": true}, "bad key": 1, "ok": 1}'));
  assert.deepEqual(Object.keys(hostile), ["ok"]);
  assert.equal(hostile.admin, undefined);
  let deep = {};
  for (let i = 0; i < 1000; i++) deep = { deep };
  assert.ok(JSON.stringify(sanitize(deep)).length < 100);
});

test("الأسماء المكررة تُميّز، والرسائل الكثيرة تُهمل", () => {
  assert.equal(uniqueName("علي", ["محمد"]), "علي");
  assert.equal(uniqueName("علي", ["علي", "علي 2"]), "علي 3");
  let now = 0;
  const allowed = rateLimiter(3, () => now);
  assert.deepEqual([allowed(), allowed(), allowed(), allowed()], [true, true, true, false]);
  now = 1001;
  assert.equal(allowed(), true);
});

async function securePair(context = "room:x:1") {
  const [host, guest] = [await createKeyPair(), await createKeyPair()];
  return {
    host: await createSecureChannel(host, guest.publicKey, context, true),
    guest: await createSecureChannel(guest, host.publicKey, context, false),
    keys: { host, guest },
  };
}

test("المسار البديل: كل طرف يقرأ رسائل الآخر، ولا يظهر نصها", async () => {
  const { host, guest } = await securePair();
  const sealed = await host.seal({ role: "مافيا" });
  assert.ok(!JSON.stringify(sealed).includes("مافيا"));
  assert.deepEqual(await guest.open(sealed), { role: "مافيا" });
  assert.deepEqual(await host.open(await guest.seal([1, 2])), [1, 2]);
});

test("المسار البديل: رسالة معادة أو معدّلة أو من غرفة أخرى تُرفض", async () => {
  const { host, guest, keys } = await securePair();
  const sealed = await host.seal("first");
  await guest.open(sealed);
  await assert.rejects(guest.open(sealed), "إعادة الرسالة نفسها");
  const next = await host.seal("second");
  await assert.rejects(guest.open({ ...next, n: next.n + 1 }), "تغيير الرقم");
  await assert.rejects(guest.open({ ...next, d: `AAAA${next.d.slice(4)}` }), "تغيير المحتوى");
  await assert.rejects(host.open(next), "رسالة المنظّم لا تُعاد إليه");
  const elsewhere = await createSecureChannel(keys.guest, keys.host.publicKey, "room:y:1", false);
  await assert.rejects(elsewhere.open(next), "غرفة أخرى");
  const stranger = await createSecureChannel(await createKeyPair(), keys.host.publicKey, "room:x:1", false);
  await assert.rejects(stranger.open(next), "لاعب آخر");
  assert.equal(await guest.open(next), "second", "الرفض لا يقطع القناة");
});
