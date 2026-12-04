/* المافيا: توزيع الأدوار + مذيع صوتي يدير الليل والنهار */
(function(A){
  const {$,esc,shuf}=A,V=A.Voice;

  /* ===== بيانات الأدوار — عدّلها هنا =====
     t: m = مافيا، c = مدينة | def: العدد الافتراضي
     wake: ترتيب الاستدعاء في الليل (0 = لا يُستدعى) | grp: الأدوار التي تُستدعى معًا
     say: ما يقوله المذيع عند استدعاء الدور */
  const ROLES=[
    {id:"mafia", n:"مافيا",        t:"m",def:1,wake:1,grp:"m"},
    {id:"boss",  n:"زعيم مافيا",   t:"m",def:1,wake:1,grp:"m"},
    {id:"joker", n:"جوكر",         t:"m",def:0,wake:1,grp:"m"},
    {id:"doctor",n:"طبيب",         t:"c",def:1,wake:2,grp:"doctor",
      say:"يصحى الطبيب. أشِر بصمت على اللاعب الذي تريد إنقاذه هذه الليلة."},
    {id:"sniper",n:"قناص",         t:"c",def:0,wake:3,grp:"sniper",
      say:"يصحى القناص. أشِر بصمت على اللاعب الذي تريد قنصه، أو لا تشِر لأحد."},
    {id:"sheikh",n:"شيخ الصالحين", t:"c",def:1,wake:4,grp:"sheikh",
      say:"يصحى شيخ الصالحين. أشِر على لاعب لتسأل عنه، وسيُجيبك المنظّم بإشارة."},
    {id:"citizen",n:"ولد صالح",    t:"c",def:0,wake:0,grp:"citizen"}
  ];
  const BASE={id:"good",n:"صالح",t:"c"};
  const byId=Object.fromEntries(ROLES.map(r=>[r.id,r]));
  const st={n:8,cnt:ROLES.map(r=>r.def),deal:[],ix:0,confirm:0,run:0,night:0,paused:false,skip:false};
  const CANCEL={};

  /* ---------- الإعداد ---------- */
  function cfgRows(){
    const sum=st.cnt.reduce((a,b)=>a+b,0),rest=st.n-sum;
    let m=0;
    const step=(i,v)=>`<span class="step"><button data-i="${i}" data-d="-1" aria-label="نقص">−</button><b>${v}</b><button data-i="${i}" data-d="1" aria-label="زد">+</button></span>`;
    let h=`<div class="mrow"><span>عدد اللاعبين</span>${step(-1,st.n)}</div>`;
    ROLES.forEach((r,i)=>{if(r.t==="m")m+=st.cnt[i];h+=`<div class="mrow ${r.t}"><span>${r.n}</span>${step(i,st.cnt[i])}</div>`});
    h+=`<div class="mrow c"><span>صالح (الباقي)</span><b>${Math.max(rest,0)}</b></div>`;
    $("mset").innerHTML=h;
    $("msum").textContent=rest<0?"عدد الأدوار أكبر من عدد اللاعبين":`المافيا: ${m} · المدينة: ${st.n-m}`;
    $("deal").disabled=rest<0;
  }
  function voiceRows(){
    const c=V.cfg;
    if(!V.supported){$("mvoice").innerHTML='<p class="note">متصفحك لا يدعم النطق الصوتي؛ سيعمل المذيع بالنص فقط.</p>';return}
    const opts=V.voices.map(v=>`<option value="${esc(v.voiceURI)}"${v.voiceURI===c.voice?" selected":""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("");
    $("mvoice").innerHTML=
     `<label class="mrow"><span>🎙️ مذيع صوتي</span><input type="checkbox" id="vOn"${c.on?" checked":""}></label>
      <label class="mrow"><span>الصوت</span><select id="vSel">${opts||'<option value="">لا يوجد صوت عربي — سيُستخدم الافتراضي</option>'}</select></label>
      <label class="mrow"><span>سرعة الكلام</span><input type="range" id="vRate" min="0.6" max="1.3" step="0.05" value="${c.rate}"></label>
      <label class="mrow"><span>مدة كل دور ليلًا: <b id="vWaitN">${c.wait}</b> ث</span><input type="range" id="vWait" min="4" max="30" step="1" value="${c.wait}"></label>
      <label class="mrow"><span>كشف دور من يموت</span><input type="checkbox" id="vRev"${c.reveal?" checked":""}></label>
      <button class="main alt" id="vTest" style="width:100%">جرّب الصوت</button>`;
  }
  V.onVoices=voiceRows;

  /* ---------- التوزيع وتمرير البطاقات ---------- */
  function dealCards(){
    const names=$("mnames").value.split("\n").map(t=>t.trim()).filter(Boolean),roles=[];
    ROLES.forEach((r,i)=>{for(let k=0;k<st.cnt[i];k++)roles.push(r)});
    while(roles.length<st.n)roles.push(BASE);
    shuf(roles);
    st.deal=roles.map((r,k)=>({n:names[k]||"لاعب "+(k+1),r:r.n,id:r.id,t:r.t,alive:true}));
    st.ix=0;st.confirm=0;st.night=0;
    A.show("mcfg",false);A.show("mplay",true);card(false);
  }
  function card(rev){
    const box=$("mplay"),p=st.deal[st.ix];
    if(st.ix>=st.deal.length){
      box.innerHTML=`<div class="pass"><h2>تم التوزيع</h2><p>ابدأوا اللعب ولا تُري بطاقتك لأحد.</p></div>
       <div class="row"><button class="main" id="mstart">🎙️ ابدأ إدارة اللعبة (المذيع)</button></div>
       <div class="row" style="margin-top:10px"><button class="main alt" id="all">كشف كل الأدوار (للمنظّم)</button><button class="main alt" id="again">توزيع جديد</button></div><div id="allbox"></div>`;
      return;
    }
    box.innerHTML=rev
      ?`<div class="role ${p.t}"><h2>${esc(p.r)}</h2><p>${p.t==="m"?"فريق المافيا":"فريق المدينة"}</p></div><button class="main" id="hid">${st.ix+1<st.deal.length?"أخفِ البطاقة والتالي":"أخفِ البطاقة وأنهِ"}</button>`
      :`<div class="pass"><p>مرّر الجهاز إلى</p><h2>${esc(p.n)}</h2><p>${st.ix+1} من ${st.deal.length}</p></div><button class="main" id="go">اكشف بطاقتي</button>`;
  }
  const rolesList=()=>`<ol class="mall">${st.deal.map(p=>`<li class="mrow ${p.t}"><span>${esc(p.n)}${p.alive?"":" ☠"}</span><b>${esc(p.r)}</b></li>`).join("")}</ol>`;

  /* ---------- المذيع ---------- */
  const alive=()=>st.deal.filter(p=>p.alive);
  const aliveM=()=>alive().filter(p=>p.t==="m").length;
  const names=list=>list.length<2?list.join(""):list.slice(0,-1).join("، ")+" و"+list[list.length-1];

  function ensure(my){if(my!==st.run)throw CANCEL}
  function setView(title,sub){
    const t=$("nTitle"),s=$("nSub");
    if(t&&title!=null)t.textContent=title;
    if(s&&sub!=null)s.textContent=sub;
  }
  async function say(text,my){
    ensure(my);setView(null,text);
    if(V.cfg.on&&V.supported){await V.speak(text)}else await wait(Math.max(2,text.length/14),my,true);
    ensure(my);st.skip=false;
  }
  async function wait(sec,my,quiet){
    let left=sec;
    while(left>0){
      ensure(my);
      if(st.skip){st.skip=false;break}
      if(!st.paused){
        left-=.1;
        const c=$("nClock");
        if(c&&!quiet){c.textContent=Math.ceil(left);if(left<=3&&Math.abs(left-Math.round(left))<.06&&left>0.05)V.chime("tick")}
      }
      await A.sleep(100);
    }
    const c=$("nClock");if(c)c.textContent="";
  }
  function nightSteps(){
    const present=id=>st.deal.some(p=>p.id===id);
    const steps=[];
    const AR={mafia:"المافيا",boss:"زعيم المافيا",joker:"الجوكر"};
    const mm=ROLES.filter(r=>r.grp==="m"&&present(r.id)).map(r=>AR[r.id]);
    if(mm.length)steps.push({t:"🕴️ المافيا",wake:`تصحى ${names(mm)}. اتفقوا بصمت وبالإشارة على ضحية الليلة.`,sleep:"تنام المافيا."});
    ROLES.filter(r=>r.say&&present(r.id)).sort((a,b)=>a.wake-b.wake).forEach(r=>
      steps.push({t:"🔹 "+r.n,wake:r.say,sleep:`ينام ${r.n}.`}));
    return steps;
  }
  async function runNight(){
    const my=++st.run;st.night++;st.paused=false;st.skip=false;
    A.show("mcfg",false);
    $("mplay").innerHTML=`<div class="pass nightbox"><p>🌙 الليلة ${st.night}</p><h2 id="nTitle">الجميع ينام</h2><p id="nSub"></p><div class="clk" id="nClock"></div></div>
      <div class="row"><button class="main alt" id="nSkip">تخطّي ⏭</button><button class="main alt" id="nPause">إيقاف مؤقت ⏸</button><button class="main alt" id="nStop">إنهاء</button></div>`;
    V.keepAwake(true);
    try{
      V.chime("night");
      await say("ليلة جديدة. ينام الجميع ويغمضون عيونهم، ولا أحد يفتح عينه أو يتكلم.",my);
      await wait(2,my,true);
      for(const s of nightSteps()){
        setView(s.t,"");V.chime("alert");
        await say(s.wake,my);
        await wait(V.cfg.wait,my);
        await say(s.sleep,my);
        await wait(1.5,my,true);
      }
      V.chime("day");setView("☀️ الصباح","");
      await say("طلع الصباح. يفتح الجميع عيونهم.",my);
      dawn();
    }catch(e){if(e!==CANCEL)throw e}
  }
  /* اختيار من قُتل الليلة */
  const sel=new Set();
  function playersChips(){
    return alive().map(p=>`<button class="chip" data-p="${st.deal.indexOf(p)}" aria-pressed="${sel.has(st.deal.indexOf(p))}">${esc(p.n)}</button>`).join("");
  }
  function status(){return `<div class="meta"><span>الأحياء: ${alive().length}</span><span>مافيا: ${aliveM()} · مدينة: ${alive().length-aliveM()}</span></div>`}
  function dawn(){
    sel.clear();
    $("mplay").innerHTML=`<div class="pass"><h2>☀️ الصباح</h2><p>اختر من قُتل هذه الليلة (يمكن اختيار أكثر من لاعب، أو لا أحد)</p></div>${status()}
      <div class="chips wrap" id="dChips">${playersChips()}</div>
      <div class="row"><button class="main" id="dGo">أعلن النتيجة 🎙️</button></div>`;
  }
  function deathLines(ps){
    return ps.map(p=>V.cfg.reveal?`${p.n}، وكان ${p.r}`:p.n);
  }
  function winner(){
    const m=aliveM(),c=alive().length-m;
    if(m===0)return "city";if(m>=c)return "mafia";return "";
  }
  async function announce(lines,intro,next){
    const my=++st.run;
    $("mplay").innerHTML=`<div class="pass nightbox"><h2 id="nTitle">📢</h2><p id="nSub"></p></div>`;
    try{
      await say(intro,my);
      for(const l of lines)await say(l,my);
      const w=winner();
      if(w)return end(w,my);
      next(my);
    }catch(e){if(e!==CANCEL)throw e}
  }
  async function end(w,my){
    V.chime(w==="city"?"day":"alert");V.keepAwake(false);
    const msg=w==="city"?"انتهت اللعبة. فازت المدينة! تم القضاء على كل المافيا.":"انتهت اللعبة. فازت المافيا! عددهم صار مثل عدد أهل المدينة أو أكثر.";
    $("mplay").innerHTML=`<div class="role ${w==="city"?"c":"m"}"><h2>${w==="city"?"فازت المدينة":"فازت المافيا"}</h2><p>${msg}</p></div>${rolesList()}
      <div class="row"><button class="main" id="again">لعبة جديدة</button></div>`;
    try{await say(msg,my)}catch(e){if(e!==CANCEL)throw e}
  }
  function dayView(){
    sel.clear();
    $("mplay").innerHTML=`<div class="pass"><h2>🗣️ النقاش والتصويت</h2><p>بعد التصويت اختر اللاعب الذي خرج</p></div>${status()}
      <div class="chips wrap" id="vChips">${alive().map(p=>`<button class="chip" data-v="${st.deal.indexOf(p)}">${esc(p.n)}</button>`).join("")}<button class="chip" data-v="x">لا أحد (تعادل)</button></div>`;
  }
  function stop(){
    st.run++;V.cancel();V.keepAwake(false);
    st.ix=st.deal.length;card(false);
  }

  /* ---------- الأحداث ---------- */
  A.initMafia=function(){
    cfgRows();voiceRows();
    $("mset").onclick=e=>{
      const b=e.target.closest("button");if(!b)return;
      const i=+b.dataset.i,d=+b.dataset.d;
      if(i<0)st.n=Math.max(1,Math.min(40,st.n+d));else st.cnt[i]=Math.max(0,st.cnt[i]+d);
      cfgRows();
    };
    $("mvoice").onchange=e=>{
      const t=e.target,c=V.cfg;
      if(t.id==="vOn")c.on=t.checked;
      else if(t.id==="vSel")c.voice=t.value;
      else if(t.id==="vRate")c.rate=+t.value;
      else if(t.id==="vWait"){c.wait=+t.value;$("vWaitN").textContent=t.value}
      else if(t.id==="vRev")c.reveal=t.checked;
      V.save();
    };
    $("mvoice").oninput=e=>{if(e.target.id==="vWait"){$("vWaitN").textContent=e.target.value}};
    $("mvoice").onclick=e=>{if(e.target.id==="vTest"){V.chime("night");V.speak("مرحبًا بكم في لعبة المافيا. ينام الجميع، وتصحى المافيا.")}};
    $("deal").onclick=dealCards;
    $("mplay").onclick=e=>{
      const b=e.target.closest("button");if(!b)return;
      const id=b.id;
      if(id==="go")card(true);
      else if(id==="hid"){st.ix++;card(false)}
      else if(id==="again"){st.run++;V.cancel();V.keepAwake(false);st.deal=[];st.ix=0;A.show("mplay",false);A.show("mcfg",true)}
      else if(id==="mstart"){V.chime("night");runNight()}
      else if(id==="all"){
        if(st.confirm===0){st.confirm=1;b.textContent="اضغط مرة ثانية للتأكيد"}
        else if(st.confirm===1){st.confirm=2;b.textContent="إخفاء الأدوار";$("allbox").innerHTML=rolesList()}
        else{st.confirm=0;b.textContent="كشف كل الأدوار (للمنظّم)";$("allbox").innerHTML=""}
      }
      else if(id==="nSkip"){st.skip=true;V.cancel()}
      else if(id==="nPause"){
        st.paused=!st.paused;b.textContent=st.paused?"متابعة ▶":"إيقاف مؤقت ⏸";
        if(V.supported)st.paused?speechSynthesis.pause():speechSynthesis.resume();
      }
      else if(id==="nStop"){stop()}
      else if(id==="dGo"){
        const dead=[...sel].map(i=>st.deal[i]);dead.forEach(p=>p.alive=false);
        announce(dead.length?[`مات هذه الليلة: ${names(deathLines(dead))}.`]:["الحمد لله، ما مات أحد هذه الليلة."],
          dead.length?"أعلن لكم الأخبار.":"صباح الخير.",dayStart);
      }
      else if(b.dataset.p!==undefined){
        const i=+b.dataset.p;sel.has(i)?sel.delete(i):sel.add(i);b.setAttribute("aria-pressed",sel.has(i));
      }
      else if(b.dataset.v!==undefined){
        if(b.dataset.v==="x")announce(["تعادلت الأصوات، ولم يخرج أحد."],"انتهى التصويت.",nightNext);
        else{
          const p=st.deal[+b.dataset.v];p.alive=false;
          announce([V.cfg.reveal?`قرر المجلس إخراج ${p.n}، وكان ${p.r}.`:`قرر المجلس إخراج ${p.n}.`],"انتهى التصويت.",nightNext);
        }
      }
    };
    function dayStart(my){V.speak("ابدأوا النقاش، ثم صوّتوا على من تشكّون به.");dayView()}
    function nightNext(my){
      say("تنتهي النهار، وتبدأ ليلة جديدة.",my).then(()=>runNight()).catch(e=>{if(e!==CANCEL)throw e});
    }
  };
})(window.App);
