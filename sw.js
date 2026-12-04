const V="uncles-v12";
const CORE=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","css/style.css",
 "data/questions.js","data/texts.js","data/figures.js","data/lang/en.js","data/lang/es.js",
 "js/util.js","js/i18n.js","js/figures.js","js/score.js","js/voice.js","js/room.js","js/app.js",
 "js/games/quiz.js","js/games/guess.js","js/games/said.js","js/games/pic.js","js/games/salfa.js","js/games/mafia.js"];
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(
  caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
/* كاش أولًا، ثم الشبكة، والصور تُخزَّن عند أول استخدام */
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(n=>{
    if(n.ok){const c=n.clone();caches.open(V).then(x=>x.put(r,c))}
    return n;
  }).catch(()=>caches.match("index.html"))));
});
