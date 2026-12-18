/* الكونكان أونلاين (2–4 لاعبين): مجموعتان من الورق + جوكرين، 14 ورقة لكل لاعب و15 للبادئ.
   النزول الأول بمجموع 51 نقطة أو أكثر، ومن يأخذ الورقة المرمية يجب أن يستخدمها بنفس الدور. */
(function(A){
  const {$,esc}=A,t=(k,v)=>A.t(k,v);
  const SUIT=["♠","♥","♦","♣"],RANK=["","A","2","3","4","5","6","7","8","9","10","J","Q","K"];
  const MIN_DOWN=51,JOKER_PTS=25,NOT_DOWN=100;
  let L=null,S=null,V=null,sel=new Set(),stage=[],sortBy="suit";

  /* ===== الورق ===== */
  const isJ=id=>id>=104;
  const suit=id=>Math.floor((id%52)/13),rank=id=>id%13+1;
  const pts=r=>r===1?11:r>=10?10:r;          // قيمة الورقة في النزول
  const handPts=id=>isJ(id)?JOKER_PTS:pts(rank(id));
  /* يتحقق من مجموعة: يعيد {kind, cards مرتّبة, value} أو null */
  function meld(ids){
    if(!Array.isArray(ids)||ids.length<3||new Set(ids).size!==ids.length)return null;
    const nat=ids.filter(x=>!isJ(x)),jk=ids.filter(isJ);
    if(nat.length<2)return null;
    /* ثلاثية/رباعية: نفس الرقم، أشكال مختلفة */
    if(ids.length<=4&&nat.every(x=>rank(x)===rank(nat[0]))&&new Set(nat.map(suit)).size===nat.length)
      return{kind:"set",cards:[...nat,...jk],value:pts(rank(nat[0]))*ids.length};
    /* سلسلة: نفس الشكل وأرقام متتالية؛ الآص قبل 2 أو بعد K */
    if(!nat.every(x=>suit(x)===suit(nat[0])))return null;
    for(const hi of [false,true]){
      const rs=nat.map(x=>{const r=rank(x);return r===1&&hi?14:r}).sort((a,b)=>a-b);
      if(new Set(rs).size!==rs.length)continue;
      const span=rs[rs.length-1]-rs[0]+1;
      if(span>ids.length)continue;
      let lo=rs[0],extra=ids.length-span;
      const top=hi?14:13;
      let up=Math.min(extra,top-rs[rs.length-1]);extra-=up;lo-=extra;
      if(lo<1)continue;
      const order=[],J=[...jk],byR={};nat.forEach(x=>{const r=rank(x);byR[r===1&&hi?14:r]=x});
      let value=0;
      for(let r=lo;r<lo+ids.length;r++){order.push(byR[r]!=null?byR[r]:J.pop());value+=r===14?11:r===1?1:pts(r)}
      return{kind:"run",cards:order,value};
    }
    return null;
  }
  function deck(){const d=[...Array(106).keys()];return A.shuf(d)}

  /* ===== المنطق (المنظّم) ===== */
  function newRound(){
    const d=deck();
    S.hands=S.ids.map(()=>d.splice(0,14));
    S.dealer=(S.dealer+1)%S.n;S.turn=S.dealer;
    S.hands[S.turn].push(d.pop());
    S.deck=d;S.pile=[];S.melds=[];S.down=S.ids.map(()=>false);S.phase="play";S.must=null;S.took=false;S.laid=0;S.over=null;S.round++;S.mid=1;
    S.last={k:"start",who:S.turn};
  }
  function start(l){
    const ps=l.h.players;
    S={ids:ps.map(p=>p.id),names:ps.map(p=>p.name),n:ps.length,scores:ps.map(()=>0),round:0,dealer:-1};
    newRound();push();
  }
  function take(h,ids){for(const x of ids){const k=h.indexOf(x);if(k<0)return false}ids.forEach(x=>h.splice(h.indexOf(x),1));return true}
  const owns=(h,ids)=>Array.isArray(ids)&&ids.every(x=>Number.isInteger(x)&&h.includes(x))&&new Set(ids).size===ids.length;
  function finish(w){
    S.hands.forEach((h,i)=>{if(i!==w)S.scores[i]+=S.down[i]?h.reduce((a,x)=>a+handPts(x),0):NOT_DOWN});
    S.over={win:w,hands:S.hands.map(h=>h.slice())};
  }
  /* كل فعل يُتبع بإرسال المنظر الجديد للجميع */
  function act(p,a){act0(p,a);push()}
  function act0(p,a){
    if(!S)return;
    const i=S.ids.indexOf(p.id);
    if(a.k==="next"&&i===0&&S.over){newRound();return}
    if(a.k==="lobby"&&i===0){S=null;L.toLobby();return}
    if(a.k==="skip"&&i===0&&!S.over){autoTurn();return}
    if(i<0||S.over||i!==S.turn)return;
    const h=S.hands[i];
    if(a.k==="deck"&&S.phase==="draw"){
      if(!S.deck.length){const top=S.pile.pop();S.deck=A.shuf(S.pile);S.pile=top!=null?[top]:[]}
      if(!S.deck.length)return;
      h.push(S.deck.pop());S.phase="play";S.last={k:"deck",who:i};
    }else if(a.k==="pile"&&S.phase==="draw"&&S.pile.length){
      const x=S.pile.pop();h.push(x);S.phase="play";S.must=x;S.took=true;S.laid=0;S.last={k:"pile",who:i,c:x};
    }else if(a.k==="untake"&&S.must!=null&&S.laid===0&&h.includes(S.must)){
      h.splice(h.indexOf(S.must),1);S.pile.push(S.must);S.must=null;S.phase="draw";S.last=null;
    }else if(a.k==="down"&&S.phase==="play"){
      /* نزول: عدة مجموعات دفعة واحدة؛ أول نزول ≥ 51 */
      const gs=Array.isArray(a.g)?a.g.slice(0,8):[];
      const all=[].concat(...gs);
      if(!gs.length||!owns(h,all))return;
      const ms=gs.map(meld);if(ms.some(m=>!m))return;
      if(!S.down[i]&&ms.reduce((s,m)=>s+m.value,0)<MIN_DOWN)return;
      take(h,all);
      ms.forEach(m=>S.melds.push({id:S.mid++,o:i,kind:m.kind,cards:m.cards}));
      S.down[i]=true;S.laid+=ms.length;
      if(S.must!=null&&!h.includes(S.must))S.must=null;
      S.last={k:"down",who:i};
      if(!h.length){finish(i);return}
    }else if(a.k==="add"&&S.phase==="play"&&S.down[i]){
      const m=S.melds.find(x=>x.id===a.m),ids=Array.isArray(a.c)?a.c:[];
      if(!m||!ids.length||!owns(h,ids))return;
      const r=meld([...m.cards,...ids]);if(!r||r.kind!==m.kind)return;
      take(h,ids);m.cards=r.cards;S.laid++;
      if(S.must!=null&&!h.includes(S.must))S.must=null;
      S.last={k:"add",who:i};
      if(!h.length){finish(i);return}
    }else if(a.k==="throw"&&S.phase==="play"){
      const x=a.c;if(!Number.isInteger(x)||!h.includes(x)||x===S.must)return;
      h.splice(h.indexOf(x),1);S.pile.push(x);S.last={k:"throw",who:i,c:x};
      if(!h.length){finish(i);return}
      S.turn=(S.turn+1)%S.n;S.phase="draw";S.must=null;S.took=false;S.laid=0;
    }
  }
  /* المنظّم يتخطّى دور لاعب منقطع: يسحب ويرمي نفس الورقة */
  function autoTurn(){
    const i=S.turn,h=S.hands[i];
    if(S.must!=null&&h.includes(S.must)){h.splice(h.indexOf(S.must),1);S.pile.push(S.must);S.must=null;S.phase="draw"}
    if(S.phase==="draw"){if(!S.deck.length){const top=S.pile.pop();S.deck=A.shuf(S.pile);S.pile=top!=null?[top]:[]}if(S.deck.length)h.push(S.deck.pop())}
    const x=h[h.length-1];h.splice(h.length-1,1);S.pile.push(x);S.last={k:"throw",who:i,c:x};
    S.turn=(S.turn+1)%S.n;S.phase="draw";S.must=null;S.laid=0;
  }
  function push(){
    if(!S||!L.h)return;
    L.h.all(p=>{
      const i=S.ids.indexOf(p.id);
      return{t:"v",v:{me:i,names:S.names,counts:S.hands.map(h=>h.length),hand:i>=0?S.hands[i]:[],melds:S.melds,top:S.pile.length?S.pile[S.pile.length-1]:null,
        deck:S.deck.length,turn:S.turn,phase:S.phase,must:i===S.turn?S.must:null,laid:S.laid,down:S.down,scores:S.scores,round:S.round,last:S.last,
        off:L.h.players.filter(q=>!q.on).map(q=>S.ids.indexOf(q.id)),over:S.over}};
    });
  }

  /* ===== الرسم ===== */
  const red=id=>!isJ(id)&&(suit(id)===1||suit(id)===2);
  const card=(id,cls="",attr="")=>isJ(id)?`<span class="kc jk ${cls}" ${attr}><b>★</b><i>J</i></span>`:
    `<span class="kc${red(id)?" r":""} ${cls}" ${attr}><b>${RANK[rank(id)]}</b><i>${SUIT[suit(id)]}</i></span>`;
  const sorted=h=>h.slice().sort((a,b)=>{
    if(isJ(a)!==isJ(b))return isJ(a)?1:-1;
    return sortBy==="suit"?(suit(a)-suit(b))||(rank(a)-rank(b))||(a-b):(rank(a)-rank(b))||(suit(a)-suit(b))||(a-b);
  });
  function lastLine(v){
    const l=v.last;if(!l)return "";const n=v.names[l.who];
    const k={start:"kon.starts",deck:"kon.fromDeck",pile:"kon.fromPile",down:"kon.wentDown",add:"kon.added",throw:"kon.threw"}[l.k];
    return t(k,{n});
  }
  function render(){
    const v=V,P=L.play;if(!v)return;
    const my=v.turn===v.me&&!v.over,hand=v.hand;
    [...sel].forEach(x=>{if(!hand.includes(x))sel.delete(x)});
    stage=stage.filter(g=>g.every(x=>hand.includes(x)));
    const staged=new Set([].concat(...stage));
    const seats=v.names.map((n,i)=>`<span class="seat${i===v.turn?" on":""}${v.off.includes(i)?" off":""}">${esc(n)} · ${v.counts[i]}${v.down[i]?" ✓":""} <small>(${v.scores[i]})</small></span>`).join("");
    const byO={};v.melds.forEach(m=>(byO[m.o]=byO[m.o]||[]).push(m));
    let h=`<div class="seats">${seats}</div><p class="note">${esc(lastLine(v))}</p>
      <div class="ktable">${Object.keys(byO).map(o=>`<div class="kown"><small>${esc(v.names[o])}</small>${byO[o].map(m=>`<div class="kmeld${my&&v.down[v.me]&&sel.size?" can":""}" data-m="${m.id}" dir="ltr">${m.cards.map(c=>card(c,"sm")).join("")}</div>`).join("")}</div>`).join("")||`<p class="sub">${esc(t("kon.noMelds"))}</p>`}</div>
      <div class="kpile"><span class="kdeck">${esc(t("kon.deck",{n:v.deck}))}</span>${v.top!=null?card(v.top,"top"):`<span class="kc empty"></span>`}</div>`;
    if(v.over){
      const w=v.over.win;
      h+=`<div class="pass"><h2>${esc(t("kon.won",{n:v.names[w]}))}</h2><table class="ksc">${v.names.map((n,i)=>`<tr><td>${esc(n)}</td><td>${v.scores[i]}</td></tr>`).join("")}</table><p class="sub">${esc(t("kon.scoreNote"))}</p></div>
        ${v.me===0?`<div class="row"><button class="main" data-k="next">${esc(t("dom.nextRound"))}</button><button class="main alt" data-k="lobby">${esc(t("net.toLobby"))}</button></div>`:`<p class="note">${esc(t("net.waitHost"))}</p>`}`;
      P.innerHTML=h;return;
    }
    const stVal=stage.reduce((s,g)=>{const m=meld(g);return s+(m?m.value:0)},0);
    let tip=my?(v.phase==="draw"?t("kon.drawTip"):v.must!=null?t("kon.mustUse"):t("kon.playTip")):t("dom.waitFor",{n:v.names[v.turn]});
    h+=`<p class="note">${esc(tip)}</p>`;
    if(stage.length)h+=`<div class="kstage">${stage.map((g,k)=>{const m=meld(g);return `<div class="kmeld st${m?"":" bad"}" dir="ltr" data-st="${k}">${g.map(c=>card(c,"sm")).join("")}<small>${m?m.value:"✗"}</small></div>`}).join("")}
      <p class="sub">${esc(t("kon.stageSum",{n:stVal,m:MIN_DOWN}))}</p></div>`;
    h+=`<div class="khand" dir="ltr">${sorted(hand).map(x=>card(x,(sel.has(x)?"sel ":"")+(staged.has(x)?"stg ":"")+(x===v.must?"must":""),`data-c="${x}" role="button"`)).join("")}</div>
      <div class="row">`;
    if(my&&v.phase==="draw"){
      h+=`<button class="main" data-k="deck">${esc(t("kon.drawDeck"))}</button>${v.top!=null?`<button class="main alt" data-k="pile">${esc(t("kon.takePile"))}</button>`:""}`;
    }else if(my){
      const s=[...sel].filter(x=>!staged.has(x));
      if(s.length>=3)h+=`<button class="main alt" data-k="group">${esc(t("kon.group"))}</button>`;
      if(stage.length)h+=`<button class="main" data-k="down"${stage.every(g=>meld(g))&&(v.down[v.me]||stVal>=MIN_DOWN)?"":" disabled"}>${esc(t("kon.down"))}</button><button class="main alt" data-k="unstage">${esc(t("kon.unstage"))}</button>`;
      if(s.length===1&&!stage.length)h+=`<button class="main" data-k="throw"${s[0]===v.must?" disabled":""}>${esc(t("kon.throw"))}</button>`;
      if(v.must!=null&&v.laid===0)h+=`<button class="main alt" data-k="untake">${esc(t("kon.untake"))}</button>`;
    }
    h+=`<button class="main alt" data-k="sort">${esc(t(sortBy==="suit"?"kon.sortRank":"kon.sortSuit"))}</button>
      ${v.me===0&&v.off.includes(v.turn)?`<button class="main alt" data-k="skip">${esc(t("dom.auto"))}</button>`:""}</div>
      ${my&&v.down[v.me]&&sel.size?`<p class="sub">${esc(t("kon.addTip"))}</p>`:""}`;
    P.innerHTML=h;
  }
  function click(e){
    const v=V;if(!v)return;
    const c=e.target.closest(".khand .kc"),m=e.target.closest(".kmeld[data-m]"),st=e.target.closest(".kmeld[data-st]"),b=e.target.closest("button");
    if(c){const x=+c.dataset.c;sel.has(x)?sel.delete(x):sel.add(x);render();return}
    if(st){stage.splice(+st.dataset.st,1);render();return}
    if(m&&sel.size&&v.turn===v.me&&v.down[v.me]&&v.phase==="play"){const ids=[...sel];sel.clear();L.send({k:"add",m:+m.dataset.m,c:ids});return}
    if(!b)return;
    const k=b.dataset.k;
    if(k==="sort"){sortBy=sortBy==="suit"?"rank":"suit";render()}
    else if(k==="group"){const staged=new Set([].concat(...stage));const g=[...sel].filter(x=>!staged.has(x));stage.push(g);sel.clear();render()}
    else if(k==="unstage"){stage=[];render()}
    else if(k==="down"){const g=stage;stage=[];sel.clear();L.send({k:"down",g})}
    else if(k==="throw"){const x=[...sel][0];sel.clear();L.send({k:"throw",c:x})}
    else if(k)L.send({k});
  }
  A.initKonkan=function(){
    L=A.Lobby({id:"kon",box:"kon",min:2,max:4,
      start:l=>start(l),action:(p,a)=>act(p,a),
      msg:m=>{if(m.t==="v"){const was=V&&V.turn;V=m.v;if(V.turn===V.me&&was!==V.turn&&navigator.vibrate)navigator.vibrate(40);render()}},
      stop:()=>{S=null;V=null;sel.clear();stage=[]},
      change:()=>push(),lang:()=>render()});
    L.play.addEventListener("click",click);
    A.backHooks.kon=()=>L.back();
    A.konFromLink=()=>L.fromLink();
    A.konMeld=meld;A.konState=()=>S;A.konPush=()=>push();   // للاختبار
  };
})(window.App);
