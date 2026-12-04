/* لوحة اللاعبين والنقاط + نافذة «من أجاب؟» المشتركة بين الألعاب */
(function(A){
  const {$,esc}=A;
  const S=A.Score={players:[],pts:1,open:false,awarded:false,tab:"quiz"};
  S.on=function(title,pts){
    S.awarded=false;S.open=true;S.pts=pts||1;$("note").textContent="";
    $("award").querySelector(".tag").textContent=title;
    if(S.players.length)A.show("award",true);
  };
  S.off=function(){S.awarded=false;S.open=false;A.show("award",false);$("note").textContent=""};
  /* ينقل نافذة النقاط للمكان المخصص في اللعبة الظاهرة */
  S.place=function(tab){
    if(tab)S.tab=tab;
    const sl=[].filter.call(document.querySelectorAll("#"+S.tab+" .slot"),x=>!x.closest(".hide"))[0];
    if(sl){sl.appendChild($("award"));sl.appendChild($("note"))}
  };
  function render(){
    const o=S.players.map((_,i)=>i).sort((a,b)=>S.players[b].s-S.players[a].s);
    $("plist").innerHTML=o.map(i=>`<li><span>${esc(S.players[i].n)}</span><b>${S.players[i].s}</b><button data-r="${i}" aria-label="حذف اللاعب">×</button></li>`).join("")
      ||'<li class="empty">أضف أسماء اللاعبين ليبدأ احتساب النقاط.</li>';
    $("who").innerHTML=S.players.map((p,i)=>`<button class="chip" data-w="${i}">${esc(p.n)}</button>`).join("")+'<button class="chip" data-w="x">لا أحد</button>';
    if(S.open&&!S.awarded&&S.players.length)A.show("award",true);
    A.store.set("players",S.players);
  }
  function add(){const n=$("pn").value.trim();if(!n)return;S.players.push({n,s:0});$("pn").value="";render()}
  S.init=function(){
    S.players=A.store.get("players",[]);
    $("addp").onclick=add;
    $("pn").onkeydown=e=>{if(e.key==="Enter")add()};
    $("plist").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.players.splice(+b.dataset.r,1);render()};
    $("who").onclick=e=>{
      const b=e.target.closest("button");if(!b)return;
      S.awarded=true;S.open=false;A.show("award",false);
      if(b.dataset.w==="x")$("note").textContent="لم تُمنح نقطة.";
      else{const p=S.players[+b.dataset.w];p.s+=S.pts;$("note").textContent=`+${S.pts} لـ ${p.n}`;render()}
    };
    render();
  };
})(window.App);
