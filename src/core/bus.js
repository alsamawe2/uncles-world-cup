/* ناقل أحداث داخلي يفصل الوحدات عن بعضها.
   الأحداث: "lang" تغيّرت اللغة · "screen" انتقل المستخدم إلى شاشة (معرّفها)
   "round" انتهت جولة {game, win, solo, kaboot}
   "room:open" فُتحت غرفة {game, code} · "room:change" دخل اللاعب غرفة أو غادرها
   "stats" تغيّر المستوى · "account" تغيّر الحساب أو بياناته */
const target = new EventTarget();

export const on = (type, fn) => target.addEventListener(type, (event) => fn(event.detail));
export const emit = (type, detail) => target.dispatchEvent(new CustomEvent(type, { detail }));
