/* لوحة اللاعبين والنقاط + نافذة «من أجاب؟» المشتركة بين الألعاب */
(function(A){
  const {$,esc}=A;
  const S=A.Score={players:[],pts:1,open:false,awarded:false,tab:"quiz",title:"award.who"};
  /* title: مفتاح ترجمة أو نص جاهز */
  S.on=function(title,pts,vars){
    S.awarded=false;S.open=true;S.pts=pts||1;$("note").textContent="";
    $("award").querySelector(".tag").textContent=A.t(title,vars);
    if(S.players.length)A.show("award",true);
  };
  S.off=function(){S.awarded=false;S.open=false;A.show("award",false);$("note").textContent=""};
  S.place=function(tab){
    if(tab)S.tab=tab;
    const sl=[].filter.call(document.querySelectorAll("#"+S.tab+" .slot"),x=>!x.closest(".hide"))[0];
    if(sl){sl.appendChild($("award"));sl.appendChild($("note"))}
  };
  function render(){
    const o=S.players.map((_,i)=>i).sort((a,b)=>S.players[b].s-S.players[a].s);
    $("plist").innerHTML=o.map((i,r)=>`<li><span class="rank">${S.players[i].s>0?r+1:""}</span><span>${esc(S.players[i].n)}</span><b>${S.players[i].s}</b><button data-r="${i}" aria-label="${esc(A.t("players.del"))}">×</button></li>`).join("")
      ||`<li class="empty">${esc(A.t("players.empty"))}</li>`;
    $("who").innerHTML=S.players.map((p,i)=>`<button class="chip" data-w="${i}">${esc(p.n)}</button>`).join("")+`<button class="chip" data-w="x">${esc(A.t("award.none"))}</button>`;
    if(S.open&&!S.awarded&&S.players.length)A.show("award",true);
    A.show("pzero",S.players.some(p=>p.s>0));
    A.store.set("players",S.players);
  }
  S.render=render;
  function add(){const n=$("pn").value.trim();if(!n)return;S.players.push({n,s:0});$("pn").value="";render()}
  S.init=function(){
    S.players=A.store.get("players",[]);
    $("addp").onclick=add;
    $("pn").onkeydown=e=>{if(e.key==="Enter")add()};
    $("pzero").onclick=()=>{S.players.forEach(p=>p.s=0);render()};
    $("plist").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.players.splice(+b.dataset.r,1);render()};
    $("who").onclick=e=>{
      const b=e.target.closest("button");if(!b)return;
      S.awarded=true;S.open=false;A.show("award",false);
      if(b.dataset.w==="x")$("note").textContent=A.t("award.zero");
      else{const p=S.players[+b.dataset.w];p.s+=S.pts;$("note").textContent=A.t("award.plus",{p:S.pts,n:p.n});render()}
    };
    document.addEventListener("langchange",render);
    render();
  };
})(window.App);
