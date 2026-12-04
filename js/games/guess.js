/* خمّن الشخصية: وضع التلميحات (عربي) + وضع 20 سؤال (كل اللغات) */
(function(A){
  const {$,esc}=A;
  const G=A.lines(Data.clues).map(p=>({n:p[0],c:p.slice(1)}));
  const gq=A.Seq("guessV1",G.length);
  let gi=-1,gs=0,g2={n:"",log:[],end:false},mode="clue";

  function showPhoto(el,name,prefix){
    const f=A.figureByName(name);
    el.innerHTML=esc((prefix||"")+name)+(f?`<img class="gphoto" alt="" src="${A.figSrc(f)}">`:"");
  }
  const charLine=n=>A.t("g20.is",{n});
  function renderClues(){
    const it=G[gi];
    $("gclues").innerHTML=it.c.slice(0,gs).map(c=>`<li>${esc(c)}</li>`).join("");
    A.show("gclue",gs<it.c.length);
  }
  const lbl={y:"common.yes",n:"common.no",x:"common.maybe"};
  function renderQ20(){
    const a=g2.log.length;
    $("g20cnt").textContent=g2.end?A.t("g20.over"):A.t("g20.cnt",{a:a+1});
    $("g20log").innerHTML=g2.log.slice().reverse().map(x=>`<li>${esc(x.q)} <b class="a${x.a}">${esc(A.t(lbl[x.a]))}</b></li>`).join("");
    ["g20ans","g20q","g20sug"].forEach(id=>A.show(id,!g2.end));
  }
  function finishQ20(win){
    const a=g2.log.length,pts=a<=5?5:a<=10?4:a<=15?3:2;
    g2.end=true;renderQ20();showPhoto($("g20pk"),g2.n,charLine(""));
    A.show("g20end",false);A.show("g20new",true);
    if(win)A.Score.on("guess.who",pts,{p:pts});else A.Score.on("g20.thinker",3);
  }
  function setMode(m){
    mode=A.lang==="ar"?m:"q20";
    A.show("gm1",mode==="clue");A.show("gm2",mode==="q20");
    [].forEach.call($("gmodes").children,c=>c.setAttribute("aria-pressed",c.dataset.m===mode));
    A.Score.off();A.Score.place("guess");
  }
  function build(){
    $("g20sug").innerHTML=A.content().q20.map(x=>`<button class="chip" data-q="${esc(x)}">${esc(x)}</button>`).join("");
    setMode(mode);
    if(g2.name&&!g2.end)return;
    $("gclues").innerHTML=`<li>${esc(A.t("guess.first"))}</li>`;gi=-1;
  }
  const namesList=()=>A.lang==="ar"?Data.names.split("،"):A.figures.map(A.figName);
  A.initGuess=function(){
    $("g20sug").onclick=e=>{const b=e.target.closest(".chip");if(b){$("g20q").value=b.dataset.q;$("g20q").focus()}};
    $("gmodes").onclick=e=>{const b=e.target.closest(".chip");if(b)setMode(b.dataset.m)};
    $("gnext").onclick=()=>{
      A.Score.off();gi=gq.next();gs=1;A.show("ga",false);A.show("gshow",true);renderClues();
    };
    $("gclue").onclick=()=>{if(gi>=0&&gs<G[gi].c.length){gs++;renderClues()}};
    $("gshow").onclick=()=>{
      if(gi<0)return;
      showPhoto($("ga"),G[gi].n);A.show("ga",true);A.show("gshow",false);A.show("gclue",false);
      const p=Math.max(1,G[gi].c.length+1-gs);A.Score.on("guess.who",p,{p});
    };
    $("g20rand").onclick=()=>{$("g20name").value=A.pick(namesList())};
    $("g20start").onclick=()=>{
      const n=$("g20name").value.trim();
      if(!n){$("g20warn").textContent=A.t("g20.warn");return}
      g2={n,log:[],end:false,name:true};$("g20name").value="";$("g20warn").textContent="";$("g20pk").innerHTML="";
      $("g20peek").textContent=A.t("g20.peek");
      A.show("g20set",false);A.show("g20play",true);A.show("g20end",true);A.show("g20new",false);
      A.Score.off();renderQ20();A.Score.place("guess");
    };
    $("g20peek").onclick=function(){
      const on=$("g20pk").innerHTML==="";
      if(on)showPhoto($("g20pk"),g2.n,charLine(""));else $("g20pk").innerHTML="";
      this.textContent=A.t(on?"g20.unpeek":"g20.peek");
    };
    $("g20ans").onclick=e=>{
      const b=e.target.closest("button");if(!b||g2.end)return;
      const q=$("g20q").value.trim();if(!q){$("g20q").focus();return}
      g2.log.push({q,a:b.dataset.a});$("g20q").value="";
      if(g2.log.length>=20)g2.end=true;renderQ20();
    };
    $("g20win").onclick=()=>finishQ20(true);
    $("g20fail").onclick=()=>finishQ20(false);
    $("g20again").onclick=()=>{
      g2={n:"",log:[],end:false};A.Score.off();$("g20pk").innerHTML="";
      A.show("g20play",false);A.show("g20set",true);
    };
    document.addEventListener("langchange",()=>{build();if(g2.name)renderQ20()});
    build();
  };
})(window.App);
