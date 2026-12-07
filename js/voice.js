/* الصوت: مذيع المافيا (نطق عربي عبر المتصفح) + مؤثرات صوتية بدون ملفات */
(function(A){
  const synth=window.speechSynthesis;
  /* تطبيق أندرويد (Capacitor): نطق أصلي عبر إضافة TextToSpeech لأن WebView لا يدعم speechSynthesis */
  const C=window.Capacitor,NT=C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.TextToSpeech||null;
  const V=A.Voice={
    native:!!NT,
    supported:!!NT||(!!synth&&"SpeechSynthesisUtterance" in window),
    cfg:Object.assign({on:true,voices:{},rate:0.95,pitch:0.8,wait:10,reveal:true},A.store.get("voiceCfg",{})),
    voices:[],
    save(){A.store.set("voiceCfg",V.cfg)}
  };
  /* ترحيل الإعداد القديم: صوت رجولي أعمق وأوضح افتراضيًا */
  /* v3: نبرة مقدّم برامج — رجولية واثقة بإيقاع طبيعي */
  if(V.cfg.v!==3){V.cfg.v=3;V.cfg.pitch=0.8;V.cfg.rate=0.95;V.cfg.voices={};V.save()}
  let token=0,pend=null;   // pend: إنهاء النطق الجاري (يُستدعى عند الإلغاء/التخطي)
  function loadVoices(){
    if(!V.supported)return;
    /* أندرويد: قائمة أصوات النظام (يُختار الصوت برقمه) */
    if(NT){
      if(!NT.getSupportedVoices)return;
      Promise.resolve(NT.getSupportedVoices()).then(r=>{
        V.all=((r&&r.voices)||[]).map((v,i)=>Object.assign({},v,{idx:i,voiceURI:v.voiceURI||v.name||String(i)}));
        V.voices=V.all.filter(v=>String(v.lang||"").toLowerCase().replace("_","-").startsWith(A.lang));
        if(A.Voice.onVoices)A.Voice.onVoices();
      }).catch(()=>{});
      return;
    }
    V.all=synth.getVoices();
    V.voices=V.all.filter(v=>v.lang.toLowerCase().startsWith(A.lang));
    if(A.Voice.onVoices)A.Voice.onVoices();
  }
  if(NT)loadVoices();
  if(V.supported&&!NT){loadVoices();synth.addEventListener&&synth.addEventListener("voiceschanged",loadVoices)}
  const LOC={ar:"ar-SA",en:"en-US",es:"es-ES"};
  V.refresh=()=>{if(V.supported)loadVoices()};
  /* أسماء الأصوات الرجالية المعروفة (ويندوز/أبل/جوجل) مقابل الأنثوية */
  const MALE=/\b(male|naayf|hamed|maged|majed|tarik|tariq|ahmed|mehdi|david|daniel|alex|mark|guy|george|fred|arthur|jorge|diego|pablo|raul|enrique|juan|carlos|miguel)\b|-x-(ard|arc|ara|are)-|-x-(eed|eec|eeb)-|-x-(esd|esc)-/i;
  const FEMALE=/\b(female|hoda|laila|zariyah|salma|mariam|amira|zira|samantha|karen|susan|hazel|helena|monica|paulina|lucia|elena|sabina|laura|paloma)\b/i;
  const rank=v=>(MALE.test(v.name+" "+v.voiceURI)?2:0)+(FEMALE.test(v.name+" "+v.voiceURI)?-3:0)+(/ar-IQ/i.test(v.lang)?1:0);
  V.pickVoice=function(){
    const all=V.voices,want=V.cfg.voices[A.lang];
    return all.find(v=>v.voiceURI===want)||[...all].sort((a,b)=>rank(b)-rank(a))[0]||null;
  };
  /* ينطق النص ويعيد وعدًا ينتهي عند انتهاء النطق (أو إلغائه) */
  V.speak=function(text){
    /* إزالة علامات عزل الاتجاه (FSI/PDI) قبل النطق */
    text=String(text).replace(/[\u2066-\u2069]/g,"");
    return new Promise(res=>{
      if(!V.cfg.on||!V.supported){res();return}
      if(NT){
        const my=++token;if(A.Sfx)A.Sfx.duck(true);
        let done=false;
        const fin=()=>{if(done)return;done=true;clearTimeout(tm);if(pend===fin)pend=null;if(A.Sfx&&my===token)A.Sfx.duck(false);res()};
        /* مهلة احتياطية: لا يتعلّق الليل إن لم تُرجع إضافة النطق نتيجة */
        const tm=setTimeout(fin,4000+text.length*160/V.cfg.rate);
        pend=fin;
        Promise.resolve(NT.stop()).catch(()=>{}).then(()=>NT.speak(Object.assign({text,lang:LOC[A.lang],rate:V.cfg.rate,pitch:V.cfg.pitch,volume:1,category:"ambient"},(()=>{const v=V.pickVoice();return v&&v.idx!=null?{voice:v.idx}:{}})()))).then(fin,fin);
        return;
      }
      const my=++token;synth.cancel();if(A.Sfx)A.Sfx.duck(true);
      const u=new SpeechSynthesisUtterance(text),v=V.pickVoice();
      u.lang=v?v.lang:LOC[A.lang];if(v)u.voice=v;
      u.rate=V.cfg.rate;u.pitch=V.cfg.pitch;
      let done=false;const fin=()=>{if(!done){done=true;clearTimeout(t);if(pend===fin)pend=null;if(A.Sfx&&my===token)A.Sfx.duck(false);res()}};
      pend=fin;
      /* بعض المتصفحات لا تُطلق onend؛ مهلة احتياطية بحسب طول الجملة */
      const t=setTimeout(fin,3000+text.length*140/V.cfg.rate);
      u.onend=u.onerror=fin;
      synth.speak(u);
    });
  };
  V.cancel=function(){
    token++;const p=pend;pend=null;
    if(NT){try{Promise.resolve(NT.stop()).catch(()=>{})}catch(e){}}else if(V.supported)synth.cancel();
    if(A.Sfx)A.Sfx.duck(false);
    if(p)p();   // إنهاء الانتظار فورًا (يعمل «تخطٍّ» و«إيقاف» حتى لو لم يُرجع محرك النطق شيئًا)
  };
  /* مؤثرات: night | day | tick | alert */
  let ac;
  V.chime=function(kind){
    if(!V.cfg.on)return;
    try{
      ac=ac||new (window.AudioContext||window.webkitAudioContext)();
      if(ac.state==="suspended")ac.resume();
      const seq={night:[[392,0,.35],[330,.3,.35],[262,.6,.6]],day:[[262,0,.3],[330,.25,.3],[392,.5,.3],[523,.75,.6]],
        tick:[[880,0,.08]],alert:[[220,0,.25],[220,.3,.25],[165,.6,.5]]}[kind]||[];
      seq.forEach(([f,t,d])=>{
        const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;
        o.type="sine";o.frequency.value=f;g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(.25,n+.03);
        g.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(g);g.connect(ac.destination);o.start(n);o.stop(n+d+.05);
      });
    }catch(e){}
  };
  /* إبقاء الشاشة مضاءة أثناء إدارة اللعبة */
  let lock=null,want=false;
  V.keepAwake=async function(on){
    want=!!on;
    try{
      if(on&&"wakeLock" in navigator){if(!lock){lock=await navigator.wakeLock.request("screen");lock.addEventListener&&lock.addEventListener("release",()=>{lock=null})}}
      else if(!on&&lock){const l=lock;lock=null;await l.release()}
    }catch(e){lock=null}
  };
  /* المتصفح يُسقط القفل عند الخروج من التطبيق: يُعاد طلبه عند العودة إن كانت اللعبة جارية */
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&want&&!lock)V.keepAwake(true)});
})(window.App);
