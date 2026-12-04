/* المسابقة: أسئلة موزّعة على تصنيفات بالتناوب، بدون تكرار حتى تنتهي الدورة */
(function(A){
  const {$,esc,shuf}=A,KEY="quizUsedV4";
  const hash=t=>{let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return h.toString(36)};
  let C=[],Q=[];
  const st={filter:-1,cur:null,rot:0,used:new Set(A.store.get(KEY,[])),order:[]};
  const save=()=>A.store.set(KEY,[...st.used]);
  const avail=c=>st.order.filter(i=>!st.used.has(Q[i].k)&&(c<0||Q[i].c===c));

  function pick(){
    if(st.filter>=0){const p=avail(st.filter);return p.length?p[0]:-1}
    for(let t=0;t<C.length;t++){
      const p=avail(st.rot%C.length);st.rot++;
      if(p.length)return p[0];
    }
    return -1;
  }
  function counter(){$("left").textContent=A.t("quiz.left",{n:avail(st.filter).length})}
  function show(x){
    $("tag").textContent=C[x.c].i+" "+C[x.c].n;$("card").style.setProperty("--c",C[x.c].c);
    $("q").textContent=x.q;$("a").textContent=x.a;A.show("a",true);
  }
  function next(){
    A.Score.off();
    let i=pick(),msg="";
    if(i<0){
      Q.forEach(x=>{if(st.filter<0||x.c===st.filter)st.used.delete(x.k)});
      shuf(st.order);st.rot=0;i=pick();msg=A.t("quiz.cycle");
    }
    const x=Q[i];st.used.add(x.k);st.cur=i;save();show(x);
    $("next").textContent=A.t("quiz.next");counter();
    if(msg)$("note").textContent=msg;
    A.Score.on("award.who",1);
  }
  function reset(){
    st.used.clear();st.rot=0;save();st.cur=null;A.Score.off();
    $("tag").textContent=A.t("quiz.ready");$("card").style.setProperty("--c","");
    $("q").textContent=A.t("quiz.resetmsg");
    A.show("a",false);$("next").textContent=A.t("quiz.new");counter();
  }
  function build(){
    const c=A.content();C=c.cats;Q=c.questions;
    st.order=shuf(Q.map((_,i)=>i));
    $("chips").innerHTML=[{n:A.t("quiz.all"),i:"✨"},...C].map((x,i)=>
      `<button class="chip" aria-pressed="${i-1===st.filter}" data-i="${i-1}"${i?` style="--c:${x.c}"`:""}>${x.i} ${esc(x.n)}</button>`).join("");
    if(st.cur==null){$("tag").textContent=A.t("quiz.ready");$("q").textContent=A.t("quiz.pick")}
    else{st.cur=null;$("tag").textContent=A.t("quiz.ready");$("q").textContent=A.t("quiz.pick");A.show("a",false)}
    $("next").textContent=A.t("quiz.new");counter();
  }
  A.initQuiz=function(){
    build();
    $("chips").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;st.filter=+b.dataset.i;A.pressOnly($("chips"),b);counter()};
    $("next").onclick=next;$("reset").onclick=reset;
    document.addEventListener("langchange",build);
  };
})(window.App);
