/* node tests/e2e.cjs [ui|rooms|table|pwa|social|all] [مجلد]
   اختبار كامل بمتصفح حقيقي: كل الشاشات، الغرف، الرجوع بعد الانقطاع، الطرد، والعمل بلا إنترنت */
const {chromium}=require("playwright"),serve=require("./serve.cjs"),path=require("path");
const PART=process.argv[2]||"all",ROOT=path.resolve(process.argv[3]||path.join(__dirname,"..")),PP=9200+process.pid%500,SHOT=process.env.SHOTS;
let bad=0;const ok=(c,m)=>{console.log(c?"✓":"✗",m);if(!c)bad++};
const T=s=>String(s).replace(/\s+/g," ").trim();
const SCREENS=["home","quiz","guess","said","pic","salfa","mafia","qz","azm","dom","kon","tar","trx","privacy","acct"];
(async()=>{
  const srv=await serve(ROOT,PP),Q=`?peerhost=127.0.0.1&peerport=${PP}&peersecure=0`;
  const b=await chromium.launch({args:["--allow-loopback-in-peer-connection","--disable-features=WebRtcHideLocalIpsWithMdns"]});
  const errs=[];
  const mk=async(n,o={},q=Q)=>{
    const c=await b.newContext(Object.assign({viewport:{width:360,height:740},hasTouch:true},o)),p=await c.newPage();
    p.on("pageerror",e=>errs.push(n+": "+e.message));
    p.on("console",m=>{if(/Content Security|Refused to/.test(m.text()))errs.push(n+": "+m.text())});
    await c.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    p.setDefaultTimeout(20000);await p.goto(srv.url+q);await p.evaluate(()=>{App.Sfx.cfg.music=false});return p;
  };
  const run=async(n,f)=>{if(PART==="all"||PART===n)await f()};
  await run("ui",async()=>{
  /* ---- كل الشاشات × 3 لغات × فاتح/داكن × مقاسات ---- */
  const p=await mk("ui");
  const prob=[];
  for(const [w,h] of [[320,600],[360,740],[820,1100],[1280,800]]){
    await p.setViewportSize({width:w,height:h});
    for(const l of ["ar","en","es"])for(const s of SCREENS){
      if(s==="said"&&l!=="ar")continue;
      await p.evaluate(([l,s])=>{if(App.lang!==l)App.setLang(l);App.go(s)},[l,s]);
      const r=await p.evaluate(()=>{
        const vis=e=>e.offsetParent&&e.getClientRects().length,tt=document.getElementById("topTitle");
        return{over:document.documentElement.scrollWidth-innerWidth,cut:getComputedStyle(tt).visibility!=="hidden"&&tt.scrollWidth>tt.clientWidth+1,raw:(document.querySelector("main").innerText.match(/\b(undefined|null|NaN|[a-z]+\.[a-z][A-Za-z.]+)\b/)||[])[0],
          small:[...document.querySelectorAll("header button,.tile,.chip,.main,.icon")].filter(vis).filter(e=>{const r=e.getBoundingClientRect();return r.height<38||r.width<38}).map(e=>e.id||e.className).slice(0,3),
          dir:document.documentElement.dir};
      });
      const mail=r.raw&&/^www\.|gmail\.com|kepler|github|kkbb/.test(r.raw);
      if(r.over>0||r.cut||(r.raw&&!mail)||r.small.length||r.dir!==(l==="ar"?"rtl":"ltr"))prob.push([w,l,s,r]);
    }
  }
  ok(!prob.length,"no overflow, cut titles, raw keys or tiny buttons "+JSON.stringify(prob.slice(0,6)));
  await p.setViewportSize({width:360,height:740});await p.evaluate(()=>{App.setLang("ar");App.go("home")});
  /* تباين الألوان (WCAG AA) */
  for(const th of ["light","dark"]){
    const low=await p.evaluate(th=>{
      document.documentElement.dataset.theme=th;const g=getComputedStyle(document.documentElement),v=n=>g.getPropertyValue(n).trim();
      const L=c=>{const x=document.createElement("canvas").getContext("2d");x.fillStyle=c;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;const f=[0,1,2].map(i=>{const s=d[i]/255;return s<=.03928?s/12.92:((s+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
      const R=(a,b)=>{const x=L(v(a)),y=L(v(b));return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
      return [["--ink","--bg"],["--ink","--card"],["--mute","--bg"],["--mute","--card"],["--bad","--bg"],["--bad","--card"],["--ok","--card"],["--soft-ink","--soft"]].map(([a,b])=>[a,b,+R(a,b).toFixed(2)]).filter(x=>x[2]<4.5);
    },th);ok(!low.length,"contrast "+th+" "+JSON.stringify(low));
  }
  await p.evaluate(()=>{document.documentElement.dataset.theme=""});
  /* ---- الإعدادات والشرح وزر رجوع الجهاز ---- */
  await p.click("#setBtn");ok(await p.isVisible("#settings"),"settings open");
  await p.click('#themeSeg [data-m="dark"]');ok(await p.evaluate(()=>document.documentElement.dataset.theme)==="dark","theme switch");
  if(SHOT)await p.screenshot({path:SHOT+"/settings.png"});
  await p.selectOption("#langSel","en");ok(T(await p.textContent("#settings h2"))==="Settings","language switch");await p.selectOption("#langSel","ar");
  await p.click('#themeSeg [data-m="auto"]');
  await p.goBack();ok(await p.isHidden("#settings")&&await p.isVisible("#home"),"device back closes the sheet only");
  await p.click('.tile[data-t="kon"]');await p.click("#helpBtn");ok(await p.locator(".helpl li").count()>3,"rules sheet");if(SHOT)await p.waitForTimeout(300);
  if(SHOT)await p.screenshot({path:SHOT+"/help.png"});
  await p.keyboard.press("Escape");await p.waitForSelector(".helpl",{state:"detached"});ok(await p.isVisible("#kon"),"escape closes rules, stays in game");
  await p.goBack();ok(await p.isVisible("#home"),"back returns home");
  /* ---- المسابقة والنقاط ---- */
  await p.evaluate(()=>App.go("quiz"));await p.fill("#pn","علي");await p.click("#addp");await p.click("#next");await p.click("#reveal");await p.click('#who [data-w="0"]');
  ok(await p.isVisible("#pzero"),"score given");await p.click("#pzero");ok(await p.isHidden("#pzero"),"scores reset");
  if(SHOT){for(const [n,w,h,th,l,s] of [["home_ar",390,844,"light","ar","home"],["home_dark",390,844,"dark","ar","home"],["home_en",390,844,"light","en","home"],["home_tab",820,1100,"light","ar","home"],["quiz",390,844,"light","ar","quiz"],["mafia_dark",390,844,"dark","ar","mafia"],["dom",390,844,"light","ar","dom"],["acct",390,844,"dark","ar","acct"]]){
    await p.setViewportSize({width:w,height:h});await p.evaluate(([th,l,s])=>{document.documentElement.dataset.theme=th;App.setLang(l);App.go(s)},[th,l,s]);await p.waitForTimeout(250);await p.screenshot({path:`${SHOT}/${n}.png`})}}
  });
  await run("rooms",async()=>{
  /* ---- غرفة + QR + انقطاع + طرد ---- */
  const H=await mk("host"),J1=await mk("j1"),J2=await mk("j2");
  const join=async(P,g,code,n)=>{await P.evaluate(g=>App.go(g),g);await P.fill(`#${g}Name`,n);await P.fill(`#${g}Code`,code);await P.click(`#${g} [data-l=join]`)};
  await H.evaluate(()=>App.go("dom"));await H.fill("#domName","علي");await H.click("#dom [data-l=host]");await H.waitForSelector("#dom .roomcode b");
  const code=T(await H.textContent("#dom .roomcode b"));
  await H.click("[data-qr]");await H.waitForSelector(".qrbox svg");if(SHOT)await H.waitForTimeout(300);ok(await H.getAttribute("[data-qr]","data-qr")===`${srv.url}?g=dom&room=${code}#dom`,"QR + invite link");
  if(SHOT)await H.screenshot({path:SHOT+"/qr.png"});
  await H.goBack();await H.waitForSelector(".qrbox",{state:"detached"});ok(await H.isVisible("#dom"),"room stays open after closing QR");
  await join(J1,"dom",code,"محمد");await join(J2,"dom",code,"سجاد");
  const count=n=>H.waitForFunction(n=>document.querySelectorAll("#dom .mall li").length===n,n);
  await count(3);ok(true,"3 players in lobby");
  /* انقطاع خادم الوسيط عند المنظّم لا يغلق الغرفة */
  await H.evaluate(()=>App.lobbies.dom.h.players[1].conn.provider.disconnect());await H.waitForTimeout(400);
  ok(await H.isVisible("#dom .roomcode"),"room survives signalling drop");
  await H.waitForFunction(()=>!App.lobbies.dom.h.players[1].conn.provider.disconnected);ok(true,"signalling reconnected");
  /* طرد: لا يرجع تلقائيًا */
  await H.click('#dom [data-kick]>>nth=1');await count(2);await J2.waitForSelector("#dom .note.err");await H.waitForTimeout(3000);
  ok(await H.locator("#dom .mall li").count()===2,"kicked player does not come back");
  await H.click("#dom [data-l=start]");await J1.waitForSelector("#dom .gplay > *");
  /* انقطاع اتصال اللاعب أثناء اللعب: يرجع لوحده لنفس المقعد */
  await H.evaluate(()=>App.lobbies.dom.h.players[1].conn.close());
  await J1.waitForSelector(".netban");ok(true,"player sees reconnecting banner");
  await H.waitForFunction(()=>App.lobbies.dom.h.players[1].on);await J1.waitForSelector(".netban",{state:"detached"});
  ok(await J1.isVisible("#dom .gplay > *"),"player auto-returned to the same seat");
  await H.evaluate(()=>App.lobbies.dom.h.close());await J1.waitForSelector("#dom .note.err");ok(true,"closing the room tells players");
  /* ---- مافيا بغرفة ---- */
  await H.evaluate(()=>App.go("mafia"));await H.click('#mmodes [data-m=host]');await H.click("#lcreate");await H.waitForSelector("#lcopy");
  const mc=await H.evaluate(()=>App.RoomHost.code);
  for(const [P,n] of [[J1,"محمد"],[J2,"سجاد"]]){await P.evaluate(()=>App.go("mafia"));await P.click('#mmodes [data-m=join]');await P.fill("#jcode",mc);await P.fill("#jname",n);await P.click("#jgo")}
  await H.waitForFunction(()=>App.RoomHost.players.length===2);
  await H.evaluate(()=>{App.RoomHost.started=true;App.RoomHost.players[0].conn.close()});
  await H.waitForFunction(()=>App.RoomHost.players[0].conn.open);ok(true,"mafia player auto-returned");
  if(SHOT)await H.screenshot({path:SHOT+"/mafia_room.png",fullPage:true});
  });
  await run("pwa",async()=>{
  /* ---- خطأ دخول Google ---- */
  const G=await mk("oauth",{},"?error=server_error&error_description=Unable+to+exchange+external+code#acct");
  await G.waitForSelector("#acct .note.err");ok(/المطوّر/.test(await G.textContent("#acct"))&&!/error=/.test(G.url()),"sign-in error explained, URL cleaned");
  /* ---- بلا إنترنت + التحديث ---- */
  const O=await mk("offline",{},"?sw=1");await O.evaluate(()=>navigator.serviceWorker.ready);
  await O.waitForFunction(()=>navigator.serviceWorker.controller);
  const urls=await O.evaluate(async()=>{let r=[];for(const k of await caches.keys())r=r.concat((await (await caches.open(k)).keys()).map(x=>x.url));return r});
  ok(!urls.some(u=>u.includes("?")),"no query URLs cached");
  await O.context().setOffline(true);await O.goto(srv.url+"?g=quiz");await O.waitForFunction(()=>window.App&&App.go);await O.evaluate(()=>App.go("quiz"));await O.click("#next");
  ok(T(await O.textContent("#q")).length>3&&await O.evaluate(()=>document.fonts.load("16px Tajawal","ا").then(f=>f.length>0)),"works offline with fonts");
  /* ---- نسخة جديدة: شريط أثناء اللعب، وتحديث تلقائي من الرئيسية ---- */
  srv.ver="A";const V=await mk("update",{},"?sw=1");await V.waitForFunction(()=>navigator.serviceWorker.controller);
  const upd=()=>V.evaluate(()=>{navigator.serviceWorker.getRegistration().then(r=>r.update())}),at=v=>V.waitForFunction(v=>document.documentElement.dataset.v===v&&!!window.App&&!!App.go&&!!document.querySelector("#tilesNet .tile"),v);
  await V.waitForTimeout(5000);   // أثناء تنزيل صور الشخصيات بالخلفية
  await V.evaluate(()=>App.go("mafia"));srv.ver="B";await upd();await V.waitForSelector(".updbar");
  ok(await V.evaluate(()=>document.documentElement.dataset.v)==="A"&&await V.isVisible("#mafia"),"update never interrupts a game");
  await V.click(".updbar button");await at("B");ok(true,"update applied on tap");
  await V.evaluate(()=>App.go("home"));srv.ver="C";await upd();await at("C");ok(true,"home screen updates by itself");
  });
  /* ---- الطاولة: طرنيب بغرفة، تفاعلات، انقطاع، ومقاسات ---- */
  await run("table",async()=>{
    const [H,J]=await Promise.all([mk("th"),mk("tj",{viewport:{width:320,height:600}})]);
    await H.evaluate(()=>App.go("tar"));await H.fill("#tarName","علي");await H.click("#tar [data-l=host]");await H.waitForSelector("#tar .roomcode b");
    const c=T(await H.textContent("#tar .roomcode b"));
    await J.evaluate(()=>{App.setLang("en");App.go("tar")});await J.fill("#tarName","Sara");await J.fill("#tarCode",c);await J.click("#tar [data-l=join]");
    await H.waitForFunction(()=>document.querySelectorAll("#tar .mall li").length===2);await H.click("#tar [data-l=start]");
    await Promise.all([H,J].map(p=>p.waitForSelector("#tar .tseat>>nth=3")));
    ok(await J.locator("#tar .bot").count()===2&&await J.locator("#tar .khand .kc").count()===13,"bots fill empty seats, 13 cards each");
    ok(await H.evaluate(()=>{const v=App.lobbies.tar.h.players[1].last.v,o=new Set(App.tar.state().hands.filter((_,i)=>i!==1).flat());return v.hand.length===13&&!("hands" in v)&&!v.hand.some(c=>o.has(c))}),"other hands are not sent");
    await J.click(".treact");await J.click('[data-r="9"]');await H.waitForSelector(".bub");ok(/عاشت/.test(await H.textContent(".bub")),"reaction shown in each player's language");
    const fit=p=>p.evaluate(()=>{const r=document.querySelector(".tb").getBoundingClientRect(),k=[...document.querySelectorAll(".khand .kc")].every(x=>{const q=x.getBoundingClientRect();return q.left>=0&&q.right<=innerWidth+1&&x.parentNode.getBoundingClientRect().width>=30});return k&&document.documentElement.scrollWidth<=innerWidth});
    ok(await fit(H)&&await fit(J),"table and hand fit 360 and 320 px");
    /* اللعب: كل طرف يتصرف بنفسه حتى نهاية الجولة */
    const play=p=>p.evaluate(()=>{const q=s=>document.querySelector("#tar "+s);const a=q('[data-s="0"]')||q('.tbids [data-b="7"]:not(:disabled)')||q('.tbids [data-b="0"]')||q(".khand .kc.ok");if(a)a.click()});
    await H.waitForFunction(()=>App.tar.state().phase==="play"||App.tar.state().turn<2,null,{timeout:15000});
    for(let i=0;i<400&&await H.evaluate(()=>!App.tar.state().over);i++){await play(H);await play(J);if(i===12)await J.evaluate(()=>{App.tarFast=true});await H.evaluate(()=>{App.tarFast=true});await H.waitForTimeout(90)}
    await J.waitForSelector("#tar .tover:not(.hide) h2");ok(/XP/.test(await J.textContent("#tar .tcard")),"full round played over the network");
    ok(await J.evaluate(()=>App.store.get("stats",{}).g.tar[0])===1&&await H.evaluate(()=>App.store.get("stats",{}).g.tar[0])===1,"round counted once on each phone");
    /* انقطاع لاعب: يُلعب عنه بعد 8 ثوانٍ */
    await H.click('#tar [data-d="next"]');await H.waitForFunction(()=>!App.tar.state().over);await J.close();
    const q0=await H.evaluate(()=>{const s=App.tar.state();s.turn=1;s.seq++;s.phase="bid";s.bids=[null,null,null,null];s.high=null;App.lobbies.tar.h.players[1].conn.close();return s.bids[1]});
    await H.waitForFunction(()=>App.lobbies.tar.h.players[1].on===false);
    await H.waitForFunction(()=>{const s=App.tar.state();return s.bids[1]!==null||s.round>2||s.phase!=="bid"},null,{timeout:14000});
    ok(q0===null&&await H.evaluate(()=>{const s=App.tar.state();return s.bids[1]!==null||s.round>2||s.phase!=="bid"}),"absent player's turn is played automatically");
    /* التركس بين جهازين: جولتان تشملان لعبة التركس نفسها */
    const [X,Y]=await Promise.all([mk("xh",{viewport:{width:320,height:600}}),mk("xj")]);
    await X.evaluate(()=>{App.store.set("trxLen",1);App.go("trx")});await X.fill("#trxName","علي");await X.click("#trx [data-l=host]");await X.waitForSelector("#trx .roomcode b");
    const xc=T(await X.textContent("#trx .roomcode b"));
    ok(await X.locator("#trx [data-lvl]").count()===1,"bot level offered in the room");
    await Y.evaluate(()=>App.go("trx"));await Y.fill("#trxName","سارة");await Y.fill("#trxCode",xc);await Y.click("#trx [data-l=join]");
    await X.waitForFunction(()=>document.querySelectorAll("#trx .mall li").length===2);await X.click("#trx [data-l=start]");
    await Promise.all([X,Y].map(p=>p.waitForSelector("#trx .tseat>>nth=3")));
    await X.evaluate(()=>{App.tarFast=true;const s=App.trx.state();s.king=s.turn=1;s.seq++;App.trx.push()});
    await Y.click('[data-g="4"]');await X.waitForSelector("#trx .tboard");
    const px=p=>p.evaluate(()=>{const a=document.querySelector("#trx .tgames button:not(:disabled)")||document.querySelector("#trx .khand .kc.ok");if(a)a.click()});
    let fits=true;
    for(let i=0;i<500&&await X.evaluate(()=>!App.trx.state().over);i++){await px(X);await px(Y);await X.waitForTimeout(70);
      if(i%15===5)fits=fits&&await X.evaluate(()=>{const c=document.querySelector("#trx .tcenter").getBoundingClientRect();return[...document.querySelectorAll("#trx .tcol .kc:not([data-new])")].every(k=>{const r=k.getBoundingClientRect();return r.top>=c.top-3&&r.bottom<=c.bottom+3&&r.left>=c.left-3&&r.right<=c.right+3})&&document.documentElement.scrollWidth<=innerWidth})}
    await Y.waitForSelector("#trx .tover:not(.hide) .ksc");
    ok(await X.evaluate(()=>App.trx.state().over.pts.slice().sort((a,b)=>a-b).join()==="50,100,150,200"),"trix deal played over the network");await X.evaluate(()=>{const s=App.trx.state();s.over=null;s.game=4;s.phase="play";s.board=[[2,14],[2,14],[2,14],[2,14]];s.turn=0;s.hands[0]=[5];App.trx.push()});await X.screenshot({path:(process.env.SHOTS||require("os").tmpdir())+"/trix320.png"});
    ok(fits,"trix board stays inside the table at 320 px");
    await Promise.all([X.close(),Y.close()]);
    /* سلسلة الدومينو: لا تتراكب الأحجار بأي طول */
    const over=await H.evaluate(()=>{let bad=0;for(const [W,Hh] of [[230,300],[300,260],[700,300]])for(let n=1;n<=28;n++){const c=[...Array(n)].map((_,i)=>i%5===2?[i%7,i%7]:[i%7,(i+1)%7]),s=App.domSnake(c,W,Hh),R=s.out.map(o=>[o.x,o.y,o.x+(o.v?1:2),o.y+(o.v?2:1)]);
      for(let a=0;a<n;a++){for(let b=a+1;b<n;b++)if(R[a][0]<R[b][2]-.01&&R[b][0]<R[a][2]-.01&&R[a][1]<R[b][3]-.01&&R[b][1]<R[a][3]-.01)bad++;if(s.ox+R[a][0]*s.k<-1||s.ox+R[a][2]*s.k>W+1)bad++}}return bad});
    ok(over===0,"domino chain never overlaps or leaves the board "+over);
  });
  /* ---- الحساب والدعوات (خادم وهمي) ---- */
  await run("social",async()=>{
    const user=async id=>{const p=await mk("social-"+id);await p.route("**/vendor/supabase.min.js",r=>r.fulfill({path:path.join(__dirname,"fake-supabase.js"),contentType:"text/javascript"}));
      await p.evaluate(id=>{localStorage.setItem("fakeUser",id);App.store.set("sbOn",1)},id);await p.reload();await p.waitForFunction(()=>App.Social.me);await p.evaluate(()=>{App.Sfx.cfg.music=false});return p};
    const A1=await user("u1"),A2=await user("u2");
    ok(await A1.evaluate(async()=>{const [a,b]=await Promise.all([App.Social.client(),App.Social.client()]);return a===b}),"one shared client");
    await A1.click("#acctBtn");ok(/محمد/.test(await A1.textContent("#acct"))&&/العمام/.test(await A1.textContent("#acct")),"friends and clan listed");
    if(SHOT)await A1.screenshot({path:SHOT+"/acct_in.png",fullPage:true});
    ok(await A1.evaluate(()=>[...document.querySelectorAll("#acct .chip")].every(b=>{const r=b.getBoundingClientRect(),q=b.closest(".mrow");if(!q)return true;const w=q.getBoundingClientRect();return r.left>=w.left&&r.right<=w.right})),"account buttons stay inside their rows");
    /* ترتيب الأسبوع وحفظ المستوى بالحساب */
    await A1.waitForSelector(".wboard li");
    ok(await A1.evaluate(()=>{const r=[...document.querySelectorAll(".wboard li")];return r.length===2&&/محمد/.test(r[0].textContent)&&/300/.test(r[0].textContent)&&r[1].classList.contains("me")&&/500/.test(document.querySelector("#acct").textContent)&&document.documentElement.scrollWidth<=innerWidth}),"weekly ranking sorted, last week's champion shown");
    await A1.click('[data-a="board"][data-id="c1"]');ok(await A1.locator(".wboard li").count()===2,"clan ranking");
    await A1.evaluate(()=>App.Stats.add("dom",{win:true,solo:false}));
    ok(await A1.evaluate(()=>fakeSb.saved.user_id==="u1"&&fakeSb.saved.stats.xp===60&&fakeSb.res.g==="dom"&&fakeSb.res.win===true&&fakeSb.res.solo===false),"round reported and level saved");
    const swap=async(owner,xp)=>{await A1.evaluate(([o,x])=>{App.store.set("statsOwner",o);App.store.set("stats",{xp:x,g:{dom:[5,3]},cur:0,best:1,b:["first"]});localStorage.setItem("fakeProg",JSON.stringify([{stats:{xp:250,g:{kon:[4,2],dom:[2,1]},best:3,b:["s3","<x>"]}}]))},[owner,xp]);await A1.reload();await A1.waitForFunction(()=>App.Social.me&&fakeSb.saved);await A1.evaluate(()=>{App.Sfx.cfg.music=false});return A1.evaluate(()=>App.store.get("stats"))};
    const g1=await swap(null,90),g2=await swap("u9",9000);
    ok(g1.xp===250&&g1.g.dom[0]===5&&g1.g.kon[0]===4&&g1.b.join()==="first,s3","guest progress merges with the account "+JSON.stringify(g1));
    ok(g2.xp===250&&!g2.b.includes("first"),"another account's progress is not inherited");
    await A1.evaluate(()=>{localStorage.removeItem("fakeProg")});
    await A1.evaluate(()=>App.go("dom"));await A1.click("#dom [data-l=host]");await A1.click("[data-inv]");
    ok(await A1.isDisabled('[data-k="send"]'),"nothing selected yet");await A1.click('[data-k="u:u2"]');await A1.click('[data-k="send"]');await A1.waitForSelector(".flash");
    const inv=await A1.evaluate(()=>fakeSb.sent[0]);ok(inv.to_user==="u2"&&inv.game==="dom"&&/^[A-Z0-9]{6}$/.test(inv.code),"invite sent");
    await A1.waitForSelector(".sheet:not(#settings)",{state:"detached"});ok(await A1.isVisible("#dom .roomcode"),"still in the room");
    /* الطرف الثاني داخل نافذة مفتوحة: يضغط «انضم» فيدخل الغرفة مباشرة */
    await A2.evaluate(()=>App.go("quiz"));await A2.click("#helpBtn");
    await A2.evaluate(v=>fakeSb.live.invites({new:v}),Object.assign({id:"i1",from_user:"u1",clan_id:null,created_at:new Date().toISOString()},inv));
    await A2.click('.invtoast [data-k="go"]');await A2.waitForSelector("#dom .roomcode");
    await A1.waitForFunction(()=>document.querySelectorAll("#dom .mall li").length===2);ok(await A2.locator(".helpl").count()===0,"one tap on the invite joins the room");
    await A1.evaluate(()=>{fakeSb.fail="limit";App.Social.pickInvite("dom","ABCDEF")});await A1.click('[data-k="c:c1"]');await A1.click('[data-k="send"]');
    await A1.waitForFunction(()=>[...document.querySelectorAll(".flash")].some(x=>x.textContent===App.t("acc.errLimit")));ok(true,"invite rate limit explained");
  });
  ok(!errs.length,"no page or CSP errors "+JSON.stringify(errs.slice(0,5)));
  await b.close();console.log(bad?`\n${bad} failed`:"\nall passed");process.exit(bad?1:0);
})().catch(e=>{console.error("FAIL",e.stack);process.exit(1)});
