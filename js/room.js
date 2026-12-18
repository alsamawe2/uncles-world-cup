/* غرفة المافيا (اختيارية): اتصال مباشر بين الأجهزة عبر PeerJS (WebRTC)
   المنظّم ينشئ غرفة برمز قصير، واللاعبون ينضمّون برمز أو رابط، وكل جهاز يستلم دوره سرًّا.
   المكتبة تُحمَّل عند الحاجة فقط (js/vendor/peerjs.min.js) فلا تؤثر على اللعب بجهاز واحد. */
(function(A){
  const PREFIX="uwcmafia-",ALPHA="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let libP=null;
  function lib(){
    if(window.Peer)return Promise.resolve();
    return libP||(libP=new Promise((ok,no)=>{
      const s=document.createElement("script");s.src="js/vendor/peerjs.min.js";
      s.onload=ok;s.onerror=()=>{libP=null;no(new Error("lib"))};document.head.appendChild(s);
    }));
  }
  /* خادم الوسيط الافتراضي هو السحابة العامة لـ PeerJS؛ ويمكن تغييره بـ ?peerhost=&peerport=&peersecure=0 */
  function opts(){
    const q=new URLSearchParams(location.search),o={debug:0};
    if(q.get("peerhost")){o.host=q.get("peerhost");o.port=+q.get("peerport")||9000;o.secure=q.get("peersecure")==="1";o.path=q.get("peerpath")||"/"}
    o.config={iceServers:[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}]};
    return o;
  }
  const CODE_LEN=6,MAX_PLAYERS=30;
  const code=()=>[...Array(CODE_LEN)].map(()=>ALPHA[A.rnd(ALPHA.length)]).join("");
  const norm=c=>String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,CODE_LEN);
  const clean=s=>String(s==null?"":s).replace(/[\u0000-\u001f\u007f<>"'`]/g,"").trim();
  /* رمز سرّي لكل جهاز: يمنع شخصًا آخر من انتحال مقعد لاعب منقطع */
  function token(){
    try{let t=sessionStorage.getItem("uwcTok");if(!t){t=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("");sessionStorage.setItem("uwcTok",t)}return t}catch(e){return "t"+Math.random()}
  }
  /* حدّ معدل الرسائل لكل اتصال */
  const limiter=(max=15)=>{let n=0,t0=Date.now();return()=>{const now=Date.now();if(now-t0>1000){t0=now;n=0}return ++n<=max}};

  /* ===== المنظّم ===== */
  const H=A.RoomHost={peer:null,code:"",players:[],started:false,cb:{}};
  H.link=()=>`${location.origin}${location.pathname}?room=${H.code}#mafia`;
  H.open=async function(cb){
    H.cb=cb||{};H.players=[];H.started=false;
    try{await lib()}catch(e){cb.error&&cb.error("lib");return}
    const tryOpen=(n)=>{
      H.code=code();
      const peer=new Peer(PREFIX+H.code,opts());H.peer=peer;
      peer.on("open",()=>cb.open&&cb.open(H.code));
      peer.on("error",e=>{
        if(e.type==="unavailable-id"&&n<5){peer.destroy();tryOpen(n+1)}  // الرمز مستخدم: جرّب غيره
        else cb.error&&cb.error(e.type||"err");
      });
      peer.on("connection",conn=>{
        let me=null;const ok=limiter();
        conn.on("data",m=>{
          if(!ok()||!m||typeof m!=="object")return;
          if(m.t==="pick"){const who=H.players.find(p=>p.conn===conn);if(who)cb.pick&&cb.pick(who,m);return}
          if(m.t!=="join")return;
          const nm=clean(m.name).slice(0,24)||"?",tok=String(m.tok||"").slice(0,64);
          const old=H.players.find(p=>p.name===nm);
          if(old&&old.tok===tok&&(old.conn===conn||!old.conn.open)){old.conn=conn;me=old}   // إعادة اتصال بنفس الرمز السري فقط
          else if(H.started){conn.send({t:"err",why:"started"});return}
          else if(H.players.length>=MAX_PLAYERS){conn.send({t:"err",why:"full"});return}
          else if(me){return}
          else{
            let name=nm,k=2;while(H.players.some(p=>p.name===name))name=nm+" "+k++;
            me={name,conn,tok,last:{}};H.players.push(me);
          }
          conn.send({t:"ok",name:me.name});
          ["deal","state"].forEach(k=>me.last[k]&&conn.send(me.last[k]));   // أعد آخر حالة
          cb.change&&cb.change();
        });
        conn.on("close",()=>{if(me&&!H.started)H.players=H.players.filter(p=>p!==me);cb.change&&cb.change()});
      });
    };
    tryOpen(0);
  };
  H.send=(p,msg)=>{if(msg.t==="deal"||msg.t==="state")p.last[msg.t]=msg;try{p.conn.open&&p.conn.send(msg)}catch(e){}};
  H.kick=p=>{try{p.conn.send({t:"bye"});p.conn.close()}catch(e){}H.players=H.players.filter(x=>x!==p);H.cb.change&&H.cb.change()};
  H.close=function(){
    H.players.forEach(p=>{try{p.conn.send({t:"bye"})}catch(e){}});
    if(H.peer)H.peer.destroy();H.peer=null;H.players=[];H.started=false;H.code="";
  };

  /* ===== اللاعب ===== */
  const J=A.RoomJoin={peer:null,conn:null};
  J.connect=async function(c,name,cb){
    J.leave();c=norm(c);
    try{await lib()}catch(e){cb.error("lib");return}
    const peer=new Peer(opts());J.peer=peer;
    peer.on("error",e=>cb.error(e.type==="peer-unavailable"?"nocode":"net"));
    peer.on("open",()=>{
      const conn=peer.connect(PREFIX+c,{reliable:true});J.conn=conn;
      const to=setTimeout(()=>cb.error("nocode"),12000);
      conn.on("open",()=>conn.send({t:"join",name,tok:token()}));
      conn.on("data",m=>{clearTimeout(to);if(!m||typeof m!=="object")return;if(m.t==="err")cb.error(m.why);else cb.msg(m)});
      conn.on("close",()=>{clearTimeout(to);cb.close&&cb.close()});
      conn.on("error",()=>cb.error("net"));
    });
  };
  J.send=m=>{try{J.conn&&J.conn.open&&J.conn.send(m)}catch(e){}};
  J.leave=function(){try{J.conn&&J.conn.close()}catch(e){}try{J.peer&&J.peer.destroy()}catch(e){}J.peer=J.conn=null};
  A.roomNorm=norm;
  /* أدوات مشتركة لغرف الألعاب الأخرى (js/net.js) */
  A.RoomUtil={lib,opts,code,norm,clean,token,limiter};
})(window.App);
