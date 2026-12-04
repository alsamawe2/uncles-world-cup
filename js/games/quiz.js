/* المسابقة: أسئلة موزّعة على تصنيفات بالتناوب، بدون تكرار حتى تنتهي الدورة */
(function(A){
  const {$,esc,shuf}=A,KEY="quizUsedV4";
  const C=Data.cats;
  const Q=A.lines(Data.questions).map(p=>({c:+p[0],q:p[1],a:p[2]}));
  const hash=t=>{let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return h.toString(36)};
  Q.forEach(x=>x.k=hash(x.q));
  const st={filter:-1,cur:null,rot:0,used:new Set(A.store.get(KEY,[])),order:shuf(Q.map((_,i)=>i))};
  const save=()=>A.store.set(KEY,[...st.used]);
  const avail=c=>st.order.filter(i=>!st.used.has(Q[i].k)&&(c<0||Q[i].c===c));

  function pick(){
    if(st.filter>=0){const p=avail(st.filter);return p.length?p[0]:-1}
    for(let t=0;t<C.length;t++){      // تناوب التصنيفات
      const p=avail(st.rot%C.length);st.rot++;
      if(p.length)return p[0];
    }
    return -1;
  }
  function counter(){$("left").textContent="المتبقي: "+avail(st.filter).length+" سؤال"}
  function next(){
    A.Score.off();
    let i=pick(),msg="";
    if(i<0){ // انتهت الدورة: أعد الخلط
      Q.forEach(x=>{if(st.filter<0||x.c===st.filter)st.used.delete(x.k)});
      shuf(st.order);st.rot=0;i=pick();msg="اكتملت الدورة كاملة، بدأت دورة جديدة بترتيب جديد.";
    }
    const x=Q[i];st.used.add(x.k);st.cur=i;save();
    $("tag").textContent=C[x.c].n;$("card").style.setProperty("--c",C[x.c].c);
    $("q").textContent=x.q;$("a").textContent=x.a;A.show("a",true);
    $("next").textContent="السؤال التالي";counter();
    if(msg)$("note").textContent=msg;
    A.Score.on("من أجاب بشكل صحيح؟",1);
  }
  function reset(){
    st.used.clear();st.rot=0;save();st.cur=null;A.Score.off();
    $("tag").textContent="جاهز؟";$("card").style.setProperty("--c","");
    $("q").textContent="تمت إعادة كل الأسئلة. اضغط «سؤال جديد».";
    A.show("a",false);$("next").textContent="سؤال جديد";counter();
  }
  A.initQuiz=function(){
    $("chips").innerHTML=["الكل",...C.map(c=>c.n)].map((n,i)=>
      `<button class="chip" aria-pressed="${i===0}" data-i="${i-1}"${i?` style="--c:${C[i-1].c}"`:""}>${esc(n)}</button>`).join("");
    $("chips").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;st.filter=+b.dataset.i;A.pressOnly($("chips"),b);counter()};
    $("next").onclick=next;$("reset").onclick=reset;counter();
  };
})(window.App);
