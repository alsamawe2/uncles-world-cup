/* غرف أونلاين عامة للألعاب (دومينو، كونكان، ليلة العزيمة، غرفة المسابقة) عبر PeerJS:
   - المنظّم هو المرجع: يملك حالة اللعبة ويرسل لكل لاعب «منظره» فقط (ورقه لا يراه غيره).
   - اللاعب يرسل «أفعالًا» فقط، والمنظّم يتحقق منها.
   - المنظّم لاعب أيضًا (المقعد 0)، وإعادة الاتصال بنفس الرمز السري تعيد اللاعب لمقعده. */
(function(A){
  const U=()=>A.RoomUtil,PRE="uwc-";
  const MAX=12;
  /* صورة الحساب (إن سجّل اللاعب دخوله) — تُقبل فقط روابط صور الحسابات الموثوقة */
  const myAv=()=>{const m=A.Social&&A.Social.on&&A.Social.me;return m&&A.avOk&&A.avOk(m.avatar)?m.avatar:null};
  const avIn=v=>A.avOk&&A.avOk(v)?String(v).slice(0,500):null;

  /* ===== المنظّم ===== */
  function host(game,name,cb){
    const u=U(),ban=new Set();
    const h={code:"",players:[],started:false,link:()=>`${A.siteUrl()}?g=${game}&room=${h.code}#${game}`};
    h.players.push({id:0,name,local:true,on:true,av:myAv()});
    let seq=1;
    h.send=(p,m)=>{if(!p||p.bot)return;if(p.local){cb.local(m);return}if(p.on&&p.conn&&p.conn.open){try{p.conn.send(m)}catch(e){}}if(m.t==="v")p.last=m};
    h.all=f=>h.players.forEach(p=>h.send(p,typeof f==="function"?f(p):f));
    /* روبوت: مقعد يلعبه المنظّم آليًا */
    h.addBot=nm=>{const b={id:seq++,name:nm,bot:true,on:true};h.players.push(b);cb.change();return b};
    h.kick=p=>{if(p.local)return;if(!p.bot){ban.add(p.tok);u.bye(p.conn)}h.players=h.players.filter(x=>x!==p);cb.change()};
    const hp=u.openHost(PRE+game+"-",{
      open:c=>{h.code=c;cb.open(c)},error:cb.error,
      conn:conn=>{
        let me=null;const ok=u.limiter(game==="azm"?40:15);
        conn.on("data",m=>{
          if(!ok()||!m||typeof m!=="object")return;
          if(m.t==="a"){if(me&&me.conn===conn&&m.a&&typeof m.a==="object"&&h.players.includes(me))cb.action(me,m.a);return}
          if(m.t!=="join"||me)return;
          const nm=u.clean(m.name).slice(0,20)||"?",tok=String(m.tok||"").slice(0,64);
          if(ban.has(tok)){conn.send({t:"err",why:"bye"});return}
          const old=tok&&h.players.find(p=>!p.local&&p.tok===tok);
          if(old){if(old.conn!==conn&&old.conn.open)u.bye(old.conn);old.conn=conn;old.on=true;me=old}   // عودة لنفس المقعد
          else if(h.started){conn.send({t:"err",why:"started"});return}
          else if(h.players.length>=MAX){conn.send({t:"err",why:"full"});return}
          else{
            let nn=nm,k=2;while(h.players.some(p=>p.name===nn))nn=nm+" "+k++;
            me={id:seq++,name:nn,conn,tok,on:true,av:avIn(m.av)};h.players.push(me);
          }
          conn.send({t:"ok",id:me.id,name:me.name});
          if(me.last&&h.started)conn.send(me.last);
          cb.change();
        });
        conn.on("close",()=>{
          if(!me||me.conn!==conn)return;
          me.on=false;
          if(!h.started)h.players=h.players.filter(p=>p!==me);
          cb.change();
        });
      }
    });
    h.close=()=>{h.players.forEach(p=>{if(p.conn)u.bye(p.conn)});hp.close()};
    return h;
  }

  /* ===== اللاعب ===== */
  function join(game,code,name,cb){
    const u=U(),d=u.dial(PRE+game+"-"+u.norm(code),()=>({t:"join",name,tok:u.token(),av:myAv()}),{
      msg:m=>m.t==="ok"?cb.ok(m):cb.msg(m),error:cb.error,close:cb.close,retry:A.netBanner});
    return{send:a=>d.send({t:"a",a}),leave:d.leave};
  }
  A.Net={host,join};

  /* ===== شاشة الغرفة المشتركة =====
     cfg: {id, box, min, max, start(L), action(p,a), msg(m), stop()}
     L.me = رقم مقعدي، L.isHost، L.send(a) يرسل فعلًا للمنظّم (أو ينفّذه محليًا إن كنت المنظّم) */
  /* صعوبة الروبوت: السهل والمتوسط يخطئان أحيانًا، والصعب يلعب بأفضل ما عنده */
  A.addT({"net.lvl":["مستوى الروبوت","Bot level","Nivel de los bots"],"net.lvl0":["سهل","Easy","Fácil"],"net.lvl1":["متوسط","Medium","Medio"],"net.lvl2":["صعب","Hard","Difícil"]});
  A.botLvl=()=>{const l=A.store.get("botLvl",1);return[0,1,2].includes(l)?l:1};
  A.botSlip=()=>Math.random()<[.55,.18,0][A.botLvl()];
  A.Lobby=function(cfg){
    const {$,esc}=A,t=(k,v)=>A.t(k,v);
    const L={isHost:false,me:null,h:null,j:null,state:"idle",err:"",code:"",names:[],avs:[],playing:false};
    const box=$(cfg.box),lob=document.createElement("div"),play=document.createElement("div");
    lob.className="lobby";play.className="gplay";box.append(lob,play);
    const nameOf=()=>A.store.get("joinName","");
    /* تفاعل سريع: المنظّم يوزّعه على الكل، وبحدّ واحد كل ثانية وربع لكل لاعب */
    const act=(p,a)=>{
      if(a.k!=="em"){cfg.action(p,a);return}
      const n=Date.now();if(!L.playing||!Number.isInteger(a.e)||a.e<0||a.e>=A.reactCount||n-(p.em||0)<1250)return;
      p.em=n;L.h.all({t:"em",id:p.id,e:a.e});
    };
    L.send=a=>{if(L.isHost)act(L.h.players[0],a);else if(L.j)L.j.send(a)};
    L.avOf=i=>L.isHost?(L.h.players[i]||{}).av:avIn(L.avs[i]);
    L.isBot=i=>L.isHost?!!(L.h.players[i]||{}).bot:/^🤖/.test(L.names[i]||"");
    L.players=()=>L.h?L.h.players:[];
    const ERR={nocode:"net.nocode",net:"net.net",lib:"net.lib",started:"net.started",full:"net.full",bye:"net.bye"};
    function names(){
      if(!L.isHost)return;
      const n=L.h.players.map(p=>(p.bot?"🤖 ":"")+p.name+(p.on?"":" ⚠"));
      L.h.all({t:"lob",n,a:L.h.players.map(p=>p.av||null),code:L.h.code,on:L.playing});
      draw();
    }
    function draw(){
      lob.classList.toggle("hide",L.playing);
      if(L.playing)return;
      const s=L.state;
      if(s==="idle"||s==="err"){
        const q=L.code||"";
        lob.innerHTML=`<label class="mrow"><span>${esc(t("net.name"))}</span><input class="qin" id="${cfg.id}Name" maxlength="20" value="${esc(nameOf())}"></label>
          ${L.err?`<p class="note err">${esc(t(L.err))}</p>`:""}
          ${cfg.solo?`<div class="mrow${cfg.solo.length<2?" hide":""}"><span>${esc(t("net.soloBots"))}</span><select id="${cfg.id}Bots">${cfg.solo.map(n=>`<option${n===A.store.get(cfg.id+"Bots",cfg.soloDef)?" selected":""}>${n}</option>`).join("")}</select></div>${lvlRow()}${cfg.soloOpts?cfg.opts():""}
          <button class="main" data-l="solo" style="width:100%;margin-bottom:10px">${esc(t("net.solo"))}</button>`:""}
          <button class="main${cfg.solo?" alt":""}" data-l="host" style="width:100%">${esc(t("net.create"))}</button>
          <div class="mrow" style="margin-top:10px"><input class="qin" id="${cfg.id}Code" maxlength="6" placeholder="${esc(t("net.codeph"))}" value="${esc(q)}" dir="ltr" style="text-transform:uppercase;width:8em"><button class="main" data-l="join">${esc(t("net.join"))}</button></div>`;
      }else if(s==="opening")lob.innerHTML=`<p class="note">${esc(t("net.opening"))}</p>`;
      else{
        const hst=L.isHost,list=hst?L.h.players.map(p=>({n:(p.bot?"🤖 ":"")+p.name,on:p.on,id:p.id,av:p.av})):L.names.map((n,i)=>({n,on:true,id:i,av:avIn(L.avs[i])}));
        const ok=hst&&(cfg.fill||L.h.players.length>=cfg.min)&&L.h.players.length<=cfg.max;
        lob.innerHTML=`<div class="roomcode"><small>${esc(t("net.code"))}</small><b>${esc(L.code)}</b></div>
          ${hst?`<div class="row"><button class="main alt" data-l="copy">${esc(t("room.link"))}</button>${navigator.share?`<button class="main alt" data-l="share">${esc(t("room.share"))}</button>`:""}${A.qrBtn(L.h.link(),L.code)}${A.Social?A.Social.inviteBtn(cfg.id,L.code):""}</div>`:""}
          <h3 class="lh">${esc(t("room.lobby",{n:list.length}))} · ${esc(t("net.range",{a:cfg.min,b:cfg.max}))}</h3>
          <ol class="mall">${list.map((p,i)=>`<li class="mrow"><span class="who">${A.avatar?A.avatar(p.av,p.n.replace(/^🤖 /,"")):""}${esc(p.n)}${i===0?` <small>(${esc(t("net.hostTag"))})</small>`:""}</span>${hst&&i>0?`<button class="chip" data-kick="${p.id}">${esc(t("room.kick"))}</button>`:""}</li>`).join("")}</ol>
          ${cfg.solo&&hst?`<div class="row" style="margin:6px 0"><button class="main alt" data-l="bot+"${L.h.players.length>=cfg.max?" disabled":""}>${esc(t("net.addBot"))}</button></div>`:""}
          ${hst?lvlRow():""}${cfg.opts&&hst?cfg.opts():""}
          <div class="row" style="margin-top:8px">${hst?`<button class="main" data-l="start"${ok?"":" disabled"}>${esc(t("net.start"))}</button>`:`<p class="note" style="flex:1">${esc(t("net.wait"))}</p>`}<button class="main alt" data-l="leave">${esc(t(hst?"room.close":"join.leave"))}</button></div>`;
      }
    }
    /* لعب فردي ضد الروبوت: بلا إنترنت، «غرفة» محلية فيها المنظّم وروبوتات */
    function solo(){
      const nm=($(cfg.id+"Name").value||"").trim().slice(0,20)||t("net.you");
      A.store.set("joinName",nm);
      const k=+(($(cfg.id+"Bots")||{}).value||cfg.soloDef);A.store.set(cfg.id+"Bots",k);
      let seq=1;
      const h={code:"",started:true,players:[{id:0,name:nm,local:true,on:true,av:myAv()}],link:()=>"",close(){},
        send(p,m){if(p&&p.local)cfg.msg(m)},all(f){h.players.forEach(p=>{if(!p.bot)h.send(p,typeof f==="function"?f(p):f)})},
        addBot(n){const b={id:seq++,name:n,bot:true,on:true};h.players.push(b);return b},kick(){}};
      for(let i=1;i<=k;i++)h.addBot(botName(i));
      L.h=h;L.isHost=true;L.solo=true;L.me=0;L.state="open";L.err="";L.playing=true;draw();cfg.start(L);
    }
    const lvlRow=()=>cfg.lvl?`<label class="mrow"><span>${esc(t("net.lvl"))}</span><select data-lvl>${[0,1,2].map(n=>`<option value="${n}"${n===A.botLvl()?" selected":""}>${esc(t("net.lvl"+n))}</option>`).join("")}</select></label>`:"";
    /* أسماء الروبوتات: شخصيات العزيمة */
    const BOTS=[["أبو جاسم","Abu Jasim"],["أم علي","Um Ali"],["عمو فاضل","Uncle Fadhil"],["خالة زهرة","Aunt Zahra"],["أبو سمير","Abu Samir"],["حجي كاظم","Haji Kadhim"],["أم حيدر","Um Haider"],["عمو نوري","Uncle Nouri"],["خالة سعاد","Aunt Suad"],["أبو ليث","Abu Laith"],["عمو رزاق","Uncle Razzaq"]];
    const botName=i=>{const b=BOTS[(i-1)%BOTS.length];return b[A.lang==="ar"?0:1]};
    function reset(err){
      L.playing=false;L.state=err?"err":"idle";L.err=err?(ERR[err]||"net.net"):"";
      try{L.h&&L.h.close()}catch(e){}try{L.j&&L.j.leave()}catch(e){}
      L.h=L.j=null;L.isHost=false;L.solo=false;L.me=null;play.innerHTML="";cfg.stop&&cfg.stop();draw();
    }
    function hostRoom(){
      const nm=($(cfg.id+"Name").value||"").trim().slice(0,20);
      if(!nm){L.err="net.needName";draw();return}
      A.store.set("joinName",nm);
      L.state="opening";L.err="";L.isHost=true;L.me=0;draw();
      L.h=A.Net.host(cfg.id,nm,{
        open:c=>{L.code=c;L.state="open";names();A.Social&&A.Social.roomOpen(cfg.id,c)},
        change:()=>{names();cfg.change&&cfg.change()},
        error:e=>reset(e),
        action:act,
        local:m=>cfg.msg(m)
      });
    }
    function joinRoom(code){
      const nm=($(cfg.id+"Name").value||"").trim().slice(0,20),c=A.roomNorm(code||($(cfg.id+"Code")||{}).value);
      if(!nm){L.err="net.needName";L.code=c;draw();return}
      if(c.length<6){L.err="net.nocode";draw();return}
      A.store.set("joinName",nm);
      L.state="opening";L.err="";L.isHost=false;L.code=c;draw();
      L.j=A.Net.join(cfg.id,c,nm,{
        ok:m=>{L.me=m.id;L.state="open";draw()},
        msg:m=>{
          if(m.t==="lob"){L.names=m.n||[];L.avs=Array.isArray(m.a)?m.a:[];if(!m.on&&L.playing){L.playing=false;play.innerHTML="";cfg.stop&&cfg.stop()}draw();return}
          if(!L.playing){L.playing=true;draw()}
          cfg.msg(m);
        },
        error:e=>reset(e),
        close:why=>reset(why==="bye"?"bye":"net")
      });
    }
    lob.addEventListener("click",e=>{
      const b=e.target.closest("button");if(!b||b.disabled)return;
      const k=b.dataset.l;
      if(k==="host")hostRoom();
      else if(k==="solo")solo();
      else if(k==="bot+"){const n=L.h.players.filter(p=>p.bot).length+1;L.h.addBot(botName(n))}
      else if(k==="join")joinRoom();
      else if(k==="leave")reset();
      else if(k==="copy"){A.copy(L.h.link(),b)}
      else if(k==="share")navigator.share({title:t("tab."+cfg.id),text:t("net.invite",{c:L.code}),url:L.h.link()}).catch(()=>{});
      else if(k==="start"){
        if(cfg.fill)while(L.h.players.length<cfg.min)L.h.addBot(botName(L.h.players.length));   // الروبوت يكمل المقاعد الناقصة
        L.h.started=true;L.playing=true;draw();cfg.start(L);names()}
      else if(b.dataset.kick!=null){const p=L.h.players.find(x=>x.id===+b.dataset.kick);if(p)L.h.kick(p)}
    });
    lob.addEventListener("change",e=>{if(e.target.matches("[data-lvl]"))A.store.set("botLvl",+e.target.value);cfg.optChange&&cfg.optChange(e)});
    /* إنهاء الجولة والعودة للغرفة (المنظّم) */
    L.toLobby=()=>{if(!L.isHost)return;if(L.solo){reset();return}L.playing=false;L.h.started=false;
      L.h.players=L.h.players.filter(p=>p.local||p.on);play.innerHTML="";cfg.stop&&cfg.stop();names()};
    L.play=play;L.draw=draw;
    L.fromLink=()=>{const q=new URLSearchParams(location.search);if(q.get("g")===cfg.id&&q.get("room")){L.code=A.roomNorm(q.get("room"));draw();if(nameOf())joinRoom(L.code);return true}return false};
    /* من الحساب: فتح غرفة تلقائيًا (ابدأ لعبة مع صديق/كلان) أو الانضمام برمز دعوة */
    const fillName=()=>{const m=A.Social&&A.Social.me,i=$(cfg.id+"Name");if(i&&m&&m.name)i.value=m.name};
    L.hostAuto=()=>{if(L.state==="open"&&L.isHost&&!L.solo){A.Social&&A.Social.roomOpen(cfg.id,L.code);return}reset();fillName();hostRoom()};
    L.joinCode=c=>{reset();fillName();joinRoom(c)};
    (A.lobbies=A.lobbies||{})[cfg.id]=L;
    L.back=()=>{if(L.playing&&!L.isHost)return false;if(L.state==="open"){reset();return true}return false};
    document.addEventListener("langchange",()=>{draw();cfg.lang&&cfg.lang()});
    draw();
    return L;
  };
})(window.App);
