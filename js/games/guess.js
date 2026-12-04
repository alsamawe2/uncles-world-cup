/* خمّن الشخصية: وضع التلميحات + وضع 20 سؤال */
(function(A){
  const {$,esc,rnd}=A;
  const G=A.lines(Data.clues).map(p=>({n:p[0],c:p.slice(1)}));
  const gq=A.Seq("guessV1",G.length);
  let gi=-1,gs=0,g2={n:"",log:[],end:false};

  function showPhoto(el,name,prefix=""){
    const f=A.figureByName(name);
    el.innerHTML=esc(prefix+name)+(f?`<img class="gphoto" alt="" src="${A.figSrc(f)}">`:"");
  }
  function renderClues(){
    const it=G[gi];
    $("gclues").innerHTML=it.c.slice(0,gs).map(c=>`<li>${esc(c)}</li>`).join("");
    A.show("gclue",gs<it.c.length);
  }
  function renderQ20(){
    const a=g2.log.length;
    $("g20cnt").textContent=g2.end?"انتهت الأسئلة":`السؤال ${a+1} من 20`;
    $("g20log").innerHTML=g2.log.slice().reverse().map(x=>`<li>${esc(x.q)} <b class="${x.a==="نعم"?"ay":x.a==="لا"?"an":"ax"}">${x.a}</b></li>`).join("");
    ["g20ans","g20q","g20sug"].forEach(id=>A.show(id,!g2.end));
  }
  function finishQ20(win){
    const a=g2.log.length,pts=a<=5?5:a<=10?4:a<=15?3:2;
    g2.end=true;renderQ20();showPhoto($("g20pk"),g2.n,"الشخصية: ");
    A.show("g20end",false);A.show("g20new",true);
    if(win)A.Score.on(`من خمّن الشخصية؟ (+${pts})`,pts);else A.Score.on("المفكّر كسب! اختر المفكّر (+3)",3);
  }
  A.initGuess=function(){
    const names=Data.names.split("،");
    $("g20sug").innerHTML=Data.q20.split("،").map(x=>`<button class="chip" data-q="${esc(x)}">${esc(x)}</button>`).join("");
    $("g20sug").onclick=e=>{const b=e.target.closest(".chip");if(b){$("g20q").value=b.dataset.q;$("g20q").focus()}};
    $("gmodes").onclick=e=>{
      const b=e.target.closest(".chip");if(!b)return;
      A.pressOnly($("gmodes"),b);A.show("gm1",b.dataset.m==="clue");A.show("gm2",b.dataset.m==="q20");
      A.Score.off();A.Score.place("guess");
    };
    // وضع التلميحات
    $("gnext").onclick=()=>{
      A.Score.off();gi=gq.next();gs=1;A.show("ga",false);A.show("gshow",true);
      renderClues();
    };
    $("gclue").onclick=()=>{if(gi>=0&&gs<G[gi].c.length){gs++;renderClues()}};
    $("gshow").onclick=()=>{
      if(gi<0)return;
      showPhoto($("ga"),G[gi].n);A.show("ga",true);A.show("gshow",false);A.show("gclue",false);
      const p=Math.max(1,G[gi].c.length+1-gs);A.Score.on(`من خمّن الشخصية؟ (+${p})`,p);
    };
    // وضع 20 سؤال
    $("g20rand").onclick=()=>{$("g20name").value=A.pick(names)};
    $("g20start").onclick=()=>{
      const n=$("g20name").value.trim();
      if(!n){$("g20warn").textContent="اكتب شخصية أو اختر عشوائية.";return}
      g2={n,log:[],end:false};$("g20name").value="";$("g20warn").textContent="";$("g20pk").innerHTML="";
      $("g20peek").textContent="إظهار الشخصية (للمفكّر)";
      A.show("g20set",false);A.show("g20play",true);A.show("g20end",true);A.show("g20new",false);
      A.Score.off();renderQ20();A.Score.place("guess");
    };
    $("g20peek").onclick=function(){
      const on=$("g20pk").innerHTML==="";
      if(on)showPhoto($("g20pk"),g2.n,"الشخصية: ");else $("g20pk").innerHTML="";this.textContent=on?"إخفاء الشخصية":"إظهار الشخصية (للمفكّر)";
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
  };
})(window.App);
