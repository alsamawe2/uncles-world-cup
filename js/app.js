/* التشغيل: التبويبات + تسجيل الـ Service Worker */
(function(A){
  const {$}=A;
  const TABS=["quiz","guess","said","pic","salfa","mafia"];
  function go(t){
    TABS.forEach(x=>A.show(x,x===t));
    [].forEach.call($("tabs").children,c=>c.setAttribute("aria-pressed",c.dataset.t===t));
    A.show("players",!(t==="salfa"||t==="mafia"));
    A.Score.place(t);
    try{location.hash=t}catch(e){}
  }
  A.Score.init();
  A.initQuiz();A.initGuess();A.initSaid();A.initPic();A.initSalfa();A.initMafia();
  $("tabs").onclick=e=>{const b=e.target.closest(".tab");if(b)go(b.dataset.t)};
  const h=location.hash.slice(1);
  if(TABS.includes(h))go(h);else A.Score.place("quiz");
  if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
})(window.App);
