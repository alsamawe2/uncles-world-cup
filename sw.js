const V="uncles-v29",IMG="uncles-img-v2";
const CORE=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","css/style.css",
 "data/questions.js","data/texts.js","data/figures.js","data/lang/en.js","data/lang/es.js",
 "js/util.js","js/i18n.js","js/figures.js","js/score.js","js/voice.js","js/sfx.js","js/room.js","js/net.js","js/social.js","js/app.js",
 "js/games/quiz.js","js/games/guess.js","js/games/said.js","js/games/pic.js","js/games/salfa.js","js/games/mafia.js","js/games/quizroom.js","js/games/feast.js","js/games/domino.js","js/games/konkan.js"];
/* الكاش: الملفات الأساسية تُخزَّن فورًا، والصور (WebP) تُخزَّن في الخلفية دون تعطيل التثبيت */
async function warmImages(){
  try{
    const txt=await (await fetch("data/figures.js")).text(),keys=[...txt.matchAll(/^([a-z0-9]+)\|/gm)].map(m=>m[1]);
    const c=await caches.open(IMG);
    for(const k of keys){const u="img/figs/"+k+".webp";if(!(await c.match(u)))await c.add(u).catch(()=>{})}
  }catch(e){}
}
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==IMG).map(x=>caches.delete(x)))).then(()=>self.clients.claim()).then(()=>{warmImages()}));
});
/* الصور: كاش أولًا (لا تتغيّر). باقي الملفات: الشبكة أولًا لتظهر التحديثات فورًا، والكاش عند انقطاع الإنترنت */
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin)return;
  /* الموسيقى: يتولاها المتصفح مباشرة (طلبات Range) دون كاش الـ SW */
  if(u.pathname.includes("/audio/"))return;
  if(u.pathname.includes("/img/figs/")){
    e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(n=>{
      if(n.ok){const c=n.clone();caches.open(IMG).then(x=>x.put(r,c))}
      return n;
    })));
    return;
  }
  e.respondWith(fetch(r).then(n=>{
    if(n.ok){const c=n.clone();caches.open(V).then(x=>x.put(r,c))}
    return n;
  }).catch(()=>caches.match(r).then(hit=>hit||caches.match("index.html"))));
});
