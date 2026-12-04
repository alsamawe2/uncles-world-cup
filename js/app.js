/* التشغيل: التبويبات + اللغة + الوضع الليلي + تسجيل الـ Service Worker */
(function(A){
  /* منع تضمين الصفحة داخل إطار (clickjacking) */
  if(window.top!==window.self){document.documentElement.hidden=true;try{window.top.location=window.location.href}catch(e){}return}
  const {$}=A;
  const TABS=["quiz","guess","said","pic","salfa","mafia"];
  let cur="home";
  function layoutHome(){
    const v=[].filter.call($("tiles").children,e=>!e.classList.contains("langhide"));
    v.forEach((e,i)=>e.classList.toggle("wide",v.length%2===1&&i===v.length-1));
  }
  function go(t,pop){
    if(t==="said"&&A.lang!=="ar")t="quiz";
    const home=t==="home";
    if(!pop&&!home&&cur==="home"){try{history.pushState(null,"","#"+t)}catch(e){}}
    else{try{history.replaceState(null,"",location.pathname+location.search+(home?"":"#"+t))}catch(e){}}
    cur=t;
    TABS.forEach(x=>A.show(x,x===t));
    A.show("home",home);A.show("homeBtn",!home);
    document.body.classList.toggle("is-home",home);
    A.show("players",!(home||t==="salfa"||t==="mafia"));
    if(home)layoutHome();else A.Score.place(t);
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
  A.Score.init();A.initSfx();
  A.applyI18n();
  A.initQuiz();A.initGuess();A.initSaid();A.initPic();A.initSalfa();A.initMafia();
  $("tiles").onclick=e=>{const b=e.target.closest(".tile");if(b)go(b.dataset.t)};
  $("homeBtn").onclick=()=>go("home");
  window.addEventListener("popstate",()=>{const h=location.hash.slice(1);go(TABS.includes(h)?h:"home",true)});
  $("langSel").onchange=e=>{A.setLang(e.target.value);go(cur)};
  $("themeBtn").onclick=()=>{const m=A.store.get("theme","auto");theme(THEMES[(THEMES.indexOf(m)+1)%3])};
  theme();
  const h=location.hash.slice(1);
  go(A.mafiaJoinFromLink()?"mafia":"home",true);
  if("serviceWorker" in navigator){
    /* إذا كانت هناك نسخة قديمة مثبّتة، حدّث الصفحة مرة واحدة عند استلام النسخة الجديدة */
    const had=!!navigator.serviceWorker.controller;let reloaded=false;
    navigator.serviceWorker.addEventListener("controllerchange",()=>{if(had&&!reloaded){reloaded=true;location.reload()}});
    window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
  }
})(window.App);
