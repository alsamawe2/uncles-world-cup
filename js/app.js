/* التشغيل: التبويبات + اللغة + الوضع الليلي + تسجيل الـ Service Worker */
(function(A){
  /* منع تضمين الصفحة داخل إطار (clickjacking) */
  if(window.top!==window.self){document.documentElement.hidden=true;try{window.top.location=window.location.href}catch(e){}return}
  const {$}=A;
  const TABS=["quiz","guess","said","pic","salfa","mafia","qz","azm","dom","kon","privacy","acct"];
  const NET=["qz","azm","dom","kon"];
  /* زر/إيماءة الرجوع: كل لعبة تسجّل دالة تتراجع خطوة وتعيد true إن عالجتها */
  A.backHooks=A.backHooks||{};
  let cur="home";
  function layoutHome(){
    const v=[].filter.call($("tiles").children,e=>!e.classList.contains("langhide"));
    v.forEach((e,i)=>e.classList.toggle("wide",v.length%2===1&&i===v.length-1));
  }
  /* شاشة الخصوصية والحقوق داخل التطبيق (تعمل بلا إنترنت وبإيماءة الرجوع) */
  function renderPrivacy(){
    const e=A.esc,t=A.t,F=A.figures||[];
    $("privacy").innerHTML=`<h1 class="ph">${e(t("priv.h"))}</h1><p>${e(t("priv.p1"))}</p>
      <h2>${e(t("priv.h2"))}</h2><p>${e(t("priv.p2"))}</p>
      <h2>${e(t("priv.h3"))}</h2><p>${e(t("priv.p3"))}</p>
      <h2>${e(t("priv.h5"))}</h2><p>${e(t("priv.p5"))}</p>
      <h2>${e(t("priv.h4"))}</h2><p>${e(t("priv.p4"))}</p><ul class="credits" id="credits"></ul><p>${e(t("priv.music"))}</p>
      <p dir="ltr" style="text-align:start">Yousef Mansour — kkbb.iraq@gmail.com</p>`;
    A.paged($("credits"),F,f=>`<li>${e(A.figName(f))} — ${e(f.a||"Wikimedia")} (${e(f.l)})</li>`,30);
  }
  function go(t,pop){
    if(t==="said"&&A.lang!=="ar")t="quiz";
    const home=t==="home";
    if(!pop&&!home&&cur==="home"){try{history.pushState({a:1},"","#"+t)}catch(e){}}
    else{try{history.replaceState(null,"",location.pathname+location.search+(home?"":"#"+t))}catch(e){}}
    if(cur==="quiz"&&t!=="quiz"&&A.quizLeave)A.quizLeave();
    cur=t;
    TABS.forEach(x=>A.show(x,x===t));
    A.show("home",home);A.show("homeBtn",!home);
    document.body.classList.toggle("is-home",home);
    A.show("players",!(home||t==="salfa"||t==="mafia"||t==="privacy"||t==="acct"||NET.includes(t)));
    if(t==="privacy")renderPrivacy();
    if(t==="acct")A.Social.show();
    if(home)layoutHome();else if(t!=="privacy"&&t!=="acct"&&!NET.includes(t))A.Score.place(t);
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
  A.initQuiz();A.initGuess();A.initSaid();A.initPic();A.initSalfa();A.initMafia();A.initQuizRoom();A.initFeast();A.initDomino();A.initKonkan();
  A.go=t=>{if(t!==cur)go(t)};
  A.Social.init();
  $("acctBtn").onclick=()=>go("acct");
  $("tiles").onclick=e=>{const b=e.target.closest(".tile");if(b)go(b.dataset.t)};
  $("privLink").onclick=e=>{e.preventDefault();go("privacy")};
  let viaBtn=false;
  /* زر الرأس «بيت»: إن وُجدت خطوة في السجل نرجع بها (فيبقى سجل الجهاز متّسقًا) وإلا ننتقل مباشرة */
  $("homeBtn").onclick=()=>{
    if(history.state&&history.state.a){viaBtn=true;history.back()}else go("home");
  };
  window.addEventListener("popstate",()=>{
    const h=location.hash.slice(1),t=TABS.includes(h)?h:"home";
    if(viaBtn){viaBtn=false;go(t,true);return}
    /* إيماءة رجوع الجهاز داخل لعبة: تتراجع خطوة داخل اللعبة أولًا، ثم للرئيسية، ثم تخرج من التطبيق */
    if(cur!=="home"&&t==="home"){
      const f=A.backHooks[cur];
      if(f&&f()){try{history.pushState({a:1},"","#"+cur)}catch(e){}return}
    }
    go(t,true);
  });
  $("langSel").onchange=e=>{A.setLang(e.target.value);go(cur)};
  $("themeBtn").onclick=()=>{const m=A.store.get("theme","auto");theme(THEMES[(THEMES.indexOf(m)+1)%3])};
  theme();
  const h=location.hash.slice(1);
  /* رابط دعوة: ?g=dom&room=CODE (الألعاب الأونلاين) أو ?room=CODE (المافيا) */
  const lg=new URLSearchParams(location.search).get("g");
  const fl=NET.includes(lg)&&A.lobbies[lg].fromLink;
  const sq=new URLSearchParams(location.search);
  go(fl&&fl()?lg:A.mafiaJoinFromLink()?"mafia":(sq.get("clan")||sq.get("code"))?"acct":"home",true);
  if("serviceWorker" in navigator){
    /* إذا كانت هناك نسخة قديمة مثبّتة، حدّث الصفحة مرة واحدة عند استلام النسخة الجديدة */
    const had=!!navigator.serviceWorker.controller;let reloaded=false;
    navigator.serviceWorker.addEventListener("controllerchange",()=>{if(had&&!reloaded){reloaded=true;location.reload()}});
    window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
  }
})(window.App);
