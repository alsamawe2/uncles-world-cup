/* التشغيل: التبويبات + اللغة + الوضع الليلي + تسجيل الـ Service Worker */
(function(A){
  const {$}=A;
  const TABS=["quiz","guess","said","pic","salfa","mafia"];
  let cur="quiz";
  function go(t){
    if(t==="said"&&A.lang!=="ar")t="quiz";
    cur=t;
    TABS.forEach(x=>A.show(x,x===t));
    [].forEach.call($("tabs").children,c=>c.setAttribute("aria-pressed",c.dataset.t===t));
    A.show("players",!(t==="salfa"||t==="mafia"));
    A.Score.place(t);
    try{history.replaceState(null,"",location.pathname+location.search+"#"+t)}catch(e){}
    window.scrollTo({top:0});
  }
  /* الوضع الليلي: تلقائي ← فاتح ← داكن */
  const THEMES=["auto","light","dark"],ICONS={auto:"auto",light:"sun",dark:"moon"};
  function theme(set){
    let m=A.store.get("theme","auto");if(set)m=set;
    document.documentElement.dataset.theme=m==="auto"?"":m;
    $("themeBtn").innerHTML=A.ico(ICONS[m]);
    A.store.set("theme",m);
  }
  A.Score.init();
  A.applyI18n();
  A.initQuiz();A.initGuess();A.initSaid();A.initPic();A.initSalfa();A.initMafia();
  $("tabs").onclick=e=>{const b=e.target.closest(".tab");if(b)go(b.dataset.t)};
  $("langSel").onchange=e=>{A.setLang(e.target.value);go(cur)};
  $("themeBtn").onclick=()=>{const m=A.store.get("theme","auto");theme(THEMES[(THEMES.indexOf(m)+1)%3])};
  theme();
  const h=location.hash.slice(1);
  go(A.mafiaJoinFromLink()?"mafia":TABS.includes(h)?h:"quiz");
  if("serviceWorker" in navigator){
    /* إذا كانت هناك نسخة قديمة مثبّتة، حدّث الصفحة مرة واحدة عند استلام النسخة الجديدة */
    const had=!!navigator.serviceWorker.controller;let reloaded=false;
    navigator.serviceWorker.addEventListener("controllerchange",()=>{if(had&&!reloaded){reloaded=true;location.reload()}});
    window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
  }
})(window.App);
