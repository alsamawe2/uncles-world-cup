/* المسابقة (جهاز واحد): أسئلة موزّعة على التصنيفات بالتناوب، بلا تكرار حتى تنتهي الدورة.
   وضع «مقدّم»: الجواب مخفي حتى يُكشف. وضع «اختيارات»: 4 خيارات ومؤقّت. النقاط = درجة الصعوبة. */
(function(A){
  const {$,esc,shuf}=A,KEY="quizUsedV5",SECS=20;
  A.addT({
    "quiz.m.host":["مقدّم","Quizmaster","Presentador"],
    "quiz.m.opt":["اختيارات ووقت","Choices & timer","Opciones y tiempo"],
    "quiz.reveal":["اكشف الجواب","Reveal answer","Revelar respuesta"],
    "quiz.d1":["سهل · نقطة","Easy · 1 pt","Fácil · 1 pt"],
    "quiz.d2":["متوسط · نقطتان","Medium · 2 pts","Media · 2 pts"],
    "quiz.d3":["صعب · 3 نقاط","Hard · 3 pts","Difícil · 3 pts"],
    "quiz.right":["صحيح!","Correct!","¡Correcto!"],
    "quiz.wrong":["خطأ","Wrong","Incorrecto"],
    "quiz.ansIs":["الجواب: {a}","Answer: {a}","Respuesta: {a}"],
    "quiz.time":["انتهى الوقت","Time's up","Se acabó el tiempo"],
    "quiz.subOpt":["اتفقوا على جواب قبل انتهاء الوقت.","Agree on an answer before time runs out.","Elijan una respuesta antes de que acabe el tiempo."]
  });
  let C=[],Q=[],mode=A.store.get("quizMode","host"),tm=0,open=false;
  const st={filter:-1,cur:null,rot:0,used:new Set(A.store.get(KEY,[])),order:[]};
  const save=()=>A.store.set(KEY,[...st.used]);
  const avail=c=>st.order.filter(i=>!st.used.has(Q[i].k)&&(c<0||Q[i].c===c));

  function pick(){
    if(st.filter>=0){const p=avail(st.filter);return p.length?p[0]:-1}
    for(let n=0;n<C.length;n++){
      const p=avail(st.rot%C.length);st.rot++;
      if(p.length)return p[0];
    }
    return -1;
  }
  function counter(){$("left").textContent=A.t("quiz.left",{n:avail(st.filter).length})}
  function stop(){clearInterval(tm);tm=0;A.show("qbar",false)}
  function show(x){
    open=true;
    $("tag").textContent=C[x.c].n+" — "+A.t("quiz.d"+x.d);$("card").style.setProperty("--c",C[x.c].c);
    $("q").textContent=x.q;A.show("a",false);
    if(mode==="opt"){
      $("qopts").innerHTML=shuf([x.a,...x.w]).map(o=>`<button class="qopt" data-o="${esc(o)}">${esc(o)}</button>`).join("");
      A.show("qopts",true);A.show("reveal",false);
      const end=Date.now()+SECS*1000,bar=$("qbar").firstElementChild;
      A.show("qbar",true);bar.style.width="100%";
      clearInterval(tm);
      tm=setInterval(()=>{const l=end-Date.now();bar.style.width=Math.max(0,l/SECS/10)+"%";if(l<=0)reveal(null,true)},100);
    }else{A.show("qopts",false);A.show("reveal",true)}
  }
  function reveal(choice,late){
    if(!open)return;
    open=false;stop();A.show("reveal",false);
    const x=Q[st.cur],ok=choice===x.a;
    if(mode==="opt")[].forEach.call($("qopts").children,b=>{b.disabled=true;if(b.dataset.o===x.a)b.classList.add("ok");else if(b.dataset.o===choice)b.classList.add("no")});
    $("a").textContent=mode==="opt"?A.t(late?"quiz.time":ok?"quiz.right":"quiz.wrong")+" — "+A.t("quiz.ansIs",{a:x.a}):x.a;
    A.show("a",true);
    if(mode==="host"||ok)A.Score.on("award.who",x.d);
  }
  function next(){
    A.Score.off();stop();
    let i=pick(),msg="";
    if(i<0){
      Q.forEach(x=>{if(st.filter<0||x.c===st.filter)st.used.delete(x.k)});
      shuf(st.order);st.rot=0;i=pick();msg=A.t("quiz.cycle");
    }
    const x=Q[i];st.used.add(x.k);st.cur=i;save();show(x);
    $("next").textContent=A.t("quiz.next");counter();
    if(msg)$("note").textContent=msg;
  }
  function idle(msg){
    stop();open=false;st.cur=null;A.Score.off();
    $("tag").textContent=A.t("quiz.ready");$("card").style.setProperty("--c","");
    $("q").textContent=A.t(msg);
    ["a","qopts","reveal"].forEach(k=>A.show(k,false));
    $("next").textContent=A.t("quiz.new");
    $("qsub").textContent=A.t(mode==="opt"?"quiz.subOpt":"quiz.sub");
    counter();
  }
  function build(){
    const c=A.content();C=c.cats;Q=c.questions;
    st.order=shuf(Q.map((_,i)=>i));
    $("chips").innerHTML=[{n:A.t("quiz.all")},...C].map((x,i)=>
      `<button class="chip" aria-pressed="${i-1===st.filter}" data-i="${i-1}"${i?` style="--c:${x.c}"`:""}>${esc(x.n)}</button>`).join("");
    [].forEach.call($("qmodes").children,b=>b.setAttribute("aria-pressed",b.dataset.m===mode));
    idle("quiz.pick");
  }
  A.initQuiz=function(){
    build();
    $("chips").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;st.filter=+b.dataset.i;A.pressOnly($("chips"),b);counter()};
    $("qmodes").onclick=e=>{const b=e.target.closest(".chip");if(!b||b.dataset.m===mode)return;mode=b.dataset.m;A.store.set("quizMode",mode);A.pressOnly($("qmodes"),b);idle("quiz.pick")};
    $("qopts").onclick=e=>{const b=e.target.closest(".qopt");if(b&&open)reveal(b.dataset.o)};
    $("reveal").onclick=()=>reveal(null);
    $("next").onclick=next;$("reset").onclick=()=>{st.used.clear();st.rot=0;save();idle("quiz.resetmsg")};
    A.quizLeave=()=>{if(tm)idle("quiz.pick")};   // مغادرة الشاشة توقف المؤقّت
    document.addEventListener("langchange",build);
  };
})(window.App);
