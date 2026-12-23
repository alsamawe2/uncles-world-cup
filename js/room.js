/* الاتصال بين الأجهزة عبر PeerJS (WebRTC) — مشترك بين غرفة المافيا وغرف js/net.js.
   - openHost: يحجز رمز غرفة، ويبقى حيًّا إن انقطع خادم الوسيط (اللاعبون المتصلون لا يتأثرون).
   - dial: يتصل بالمنظّم، ويعيد الاتصال تلقائيًا بنفس المقعد إن انقطع النت أو قُفلت الشاشة.
   المكتبة تُحمَّل عند الحاجة فقط (js/vendor/peerjs.min.js) فلا تؤثر على اللعب بجهاز واحد. */
(function(A){
  const PREFIX="uwcmafia-",ALPHA="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const CODE_LEN=6,MAX_PLAYERS=30,JOIN_MS=12000,RETRY=[1000,2000,3000,5000,5000,8000,8000,10000,10000,10000];
  /* الشاشة تبقى مضاءة ما دامت الغرفة مفتوحة، فلا ينقطع اللاعب */
  const awake=on=>{A.Voice&&A.Voice.keepAwake&&A.Voice.keepAwake(on)};
  const lib=()=>window.Peer?Promise.resolve():A.script("js/vendor/peerjs.min.js");
  /* خادم الوسيط هو السحابة العامة لـ PeerJS. للاختبار المحلي فقط: ?peerhost=&peerport=&peersecure=0 */
  const DEV=!A.native&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  function opts(){
    const q=new URLSearchParams(location.search),o={debug:0};
    if(DEV&&q.get("peerhost")){o.host=q.get("peerhost");o.port=+q.get("peerport")||9000;o.secure=q.get("peersecure")==="1";o.path=q.get("peerpath")||"/"}
    o.config={iceServers:[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}]};
    return o;
  }
  const code=()=>[...Array(CODE_LEN)].map(()=>ALPHA[A.rnd(ALPHA.length)]).join("");
  const norm=c=>String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,CODE_LEN);
  const clean=s=>String(s==null?"":s).replace(/[\u0000-\u001f\u007f<>"'`]/g,"").trim();
  /* رمز سرّي لكل جهاز: يعيد اللاعب لمقعده بعد الانقطاع، ويمنع غيره من انتحاله */
  let memTok="";
  function token(){
    let k=A.store.get("uwcTok","")||memTok;
    if(!/^[0-9a-f]{32}$/.test(k)){k=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("");memTok=k;A.store.set("uwcTok",k)}
    return k;
  }
  /* حدّ معدل الرسائل لكل اتصال */
  const limiter=(max=15)=>{let n=0,t0=Date.now();return()=>{const now=Date.now();if(now-t0>1000){t0=now;n=0}return ++n<=max}};
  /* «bye» ثم إغلاق بعد مهلة قصيرة حتى تصل الرسالة */
  const bye=conn=>{try{conn.send({t:"bye"});setTimeout(()=>{try{conn.close()}catch(e){}},250)}catch(e){}};

  /* ===== المنظّم: cb.open(code), cb.error(type), cb.conn(conn) ===== */
  function openHost(prefix,cb){
    const h={code:"",peer:null,dead:false};
    let opened=false,tm=0,n=0,tries=0;
    /* انقطع خادم الوسيط: نعيد التسجيل بنفس الرمز بمهل متزايدة، والغرفة تبقى مفتوحة */
    const again=()=>{
      clearTimeout(tm);if(h.dead||!opened)return;
      tm=setTimeout(()=>{const p=h.peer;if(h.dead||!p||p.destroyed||!p.disconnected)return;try{p.reconnect()}catch(e){}again()},Math.min(15000,1500*++n));
    };
    const wake=()=>{if(!document.hidden&&opened&&h.peer&&h.peer.disconnected){n=0;again()}};
    h.close=()=>{if(opened&&!h.dead)awake(false);h.dead=true;clearTimeout(tm);window.removeEventListener("online",wake);document.removeEventListener("visibilitychange",wake);const p=h.peer;h.peer=null;if(p)setTimeout(()=>{try{p.destroy()}catch(e){}},300)};
    const tryOpen=()=>{
      h.code=code();
      const peer=h.peer=new Peer(prefix+h.code,opts());
      peer.on("open",()=>{n=0;clearTimeout(tm);if(!opened){opened=true;awake(true);cb.open(h.code)}});
      peer.on("disconnected",again);
      peer.on("error",e=>{
        if(h.dead||opened)return;                       // بعد الفتح: أخطاء الوسيط لا تُغلق الغرفة
        if(e.type==="unavailable-id"&&tries++<5){peer.destroy();tryOpen()}   // الرمز مستخدم: جرّب غيره
        else{h.close();cb.error(e.type||"err")}
      });
      peer.on("connection",cb.conn);
    };
    window.addEventListener("online",wake);document.addEventListener("visibilitychange",wake);
    lib().then(()=>{if(!h.dead)tryOpen()},()=>{if(!h.dead)cb.error("lib")});
    return h;
  }

  /* ===== اللاعب: cb.msg(m), cb.error(why), cb.close(why), cb.retry(bool) ===== */
  function dial(id,hello,cb){
    const j={dead:false};
    let peer=null,conn=null,joined=false,k=0,tm=0;
    const drop=()=>{clearTimeout(tm);const p=peer;peer=conn=null;if(p)try{p.destroy()}catch(e){}};
    const off=()=>{window.removeEventListener("online",wake);document.removeEventListener("visibilitychange",wake)};
    const end=(f,why)=>{if(j.dead)return;j.dead=true;off();drop();if(joined)awake(false);if(joined)cb.retry&&cb.retry(false);f&&f(why)};
    /* why: سبب الفشل. قبل الانضمام الأول نبلّغ مباشرة، وبعده نعيد المحاولة */
    const fail=why=>{
      if(j.dead)return;
      if(!joined){end(cb.error,why);return}
      drop();
      if(k>=RETRY.length){end(cb.close,"net");return}
      cb.retry&&cb.retry(true);tm=setTimeout(connect,RETRY[k++]);
    };
    function connect(){
      if(j.dead)return;
      drop();
      const p=peer=new Peer(opts()),mine=f=>(...a)=>{if(!j.dead&&peer===p)f(...a)};
      tm=setTimeout(mine(()=>fail("nocode")),JOIN_MS);
      p.on("error",mine(e=>{
        /* أخطاء الوسيط لا تهم إن كان الاتصال المباشر قائمًا */
        if(conn&&conn.open&&e.type!=="peer-unavailable")return;
        fail(e.type==="peer-unavailable"?"nocode":"net");
      }));
      p.on("open",mine(()=>{
        if(conn)return;
        const c=conn=p.connect(id,{reliable:true});
        c.on("open",mine(()=>c.send(hello())));
        c.on("data",mine(m=>{
          if(!m||typeof m!=="object")return;
          if(m.t==="err"){end(cb.error,m.why);return}
          if(m.t==="bye"){end(cb.close,"bye");return}
          if(m.t==="ok"){clearTimeout(tm);if(joined)cb.retry&&cb.retry(false);joined=true;k=0;awake(true)}
          cb.msg(m);
        }));
        c.on("close",mine(()=>fail("net")));
        c.on("error",mine(()=>fail("net")));
      }));
    }
    const wake=()=>{if(!document.hidden&&!j.dead&&joined&&!conn){clearTimeout(tm);k=0;connect()}};
    window.addEventListener("online",wake);document.addEventListener("visibilitychange",wake);
    j.send=m=>{try{conn&&conn.open&&conn.send(m)}catch(e){}};
    j.leave=()=>{if(joined&&!j.dead){awake(false);cb.retry&&cb.retry(false)}j.dead=true;try{conn&&conn.close()}catch(e){}off();drop()};
    lib().then(connect,()=>end(cb.error,"lib"));
    return j;
  }
  A.roomNorm=norm;
  A.RoomUtil={norm,clean,token,limiter,bye,openHost,dial};

  /* ===== غرفة المافيا: المنظّم ===== */
  const H=A.RoomHost={peer:null,code:"",players:[],started:false,cb:{}};
  let hp=null,ban=new Set();
  H.link=()=>`${A.siteUrl()}?room=${H.code}#mafia`;
  H.open=function(cb){
    H.close();H.cb=cb;ban=new Set();
    hp=openHost(PREFIX,{
      open:c=>{H.code=c;cb.open(c)},error:cb.error,
      conn:conn=>{
        let me=null;const ok=limiter();
        conn.on("data",m=>{
          if(!ok()||!m||typeof m!=="object")return;
          if(m.t==="pick"){if(me&&me.conn===conn&&H.players.includes(me))cb.pick(me,m);return}
          if(m.t!=="join"||me)return;
          const nm=clean(m.name).slice(0,24)||"?",tok=String(m.tok||"").slice(0,64);
          if(ban.has(tok)){conn.send({t:"err",why:"bye"});return}
          const old=tok&&H.players.find(p=>p.tok===tok);
          if(old){if(old.conn!==conn&&old.conn.open)bye(old.conn);old.conn=conn;me=old}   // عودة لنفس المقعد بالرمز السري
          else if(H.started){conn.send({t:"err",why:"started"});return}
          else if(H.players.length>=MAX_PLAYERS){conn.send({t:"err",why:"full"});return}
          else{
            let name=nm,k=2;while(H.players.some(p=>p.name===name))name=nm+" "+k++;
            me={name,conn,tok,last:{}};H.players.push(me);
          }
          conn.send({t:"ok",name:me.name});
          ["deal","state","act"].forEach(k=>me.last[k]&&conn.send(me.last[k]));   // أعد آخر حالة
          cb.change();
        });
        conn.on("close",()=>{if(!me||me.conn!==conn)return;if(!H.started)H.players=H.players.filter(p=>p!==me);cb.change()});
      }
    });
  };
  H.send=(p,msg)=>{
    if(msg.t==="deal"||msg.t==="state"||msg.t==="act")p.last[msg.t]=msg;
    if(msg.t==="actEnd"||(msg.t==="state"&&msg.phase!=="night"))delete p.last.act;
    try{p.conn.open&&p.conn.send(msg)}catch(e){}
  };
  H.kick=p=>{if(!p)return;ban.add(p.tok);bye(p.conn);H.players=H.players.filter(x=>x!==p);H.cb.change&&H.cb.change()};
  H.close=function(){
    H.players.forEach(p=>bye(p.conn));
    if(hp)hp.close();hp=null;H.players=[];H.started=false;H.code="";
  };

  /* ===== غرفة المافيا: اللاعب ===== */
  const J=A.RoomJoin={};let jn=null;
  J.connect=(c,name,cb)=>{J.leave();jn=dial(PREFIX+norm(c),()=>({t:"join",name,tok:token()}),Object.assign({retry:A.netBanner},cb))};
  J.send=m=>{jn&&jn.send(m)};
  J.leave=()=>{if(jn)jn.leave();jn=null};
})(window.App);
