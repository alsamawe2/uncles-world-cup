/* الصوت: مذيع المافيا (نطق عربي عبر المتصفح) + مؤثرات صوتية بدون ملفات */
(function(A){
  const synth=window.speechSynthesis;
  /* تطبيق أندرويد (Capacitor): نطق أصلي عبر إضافة TextToSpeech لأن WebView لا يدعم speechSynthesis */
  const C=window.Capacitor,NT=C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.TextToSpeech||null;
  const V=A.Voice={
    native:!!NT,
    supported:!!NT||(!!synth&&"SpeechSynthesisUtterance" in window),
    cfg:Object.assign({on:true,voices:{},rate:0.9,pitch:1,wait:10,reveal:true},A.store.get("voiceCfg",{})),
    voices:[],
    save(){A.store.set("voiceCfg",V.cfg)}
  };
  let token=0;
  function loadVoices(){
    if(!V.supported||NT)return;
    V.all=synth.getVoices();
    V.voices=V.all.filter(v=>v.lang.toLowerCase().startsWith(A.lang));
    if(A.Voice.onVoices)A.Voice.onVoices();
  }
  if(V.supported&&!NT){loadVoices();synth.addEventListener&&synth.addEventListener("voiceschanged",loadVoices)}
  const LOC={ar:"ar-SA",en:"en-US",es:"es-ES"};
  V.refresh=()=>{if(V.supported)loadVoices()};
  V.pickVoice=function(){
    const all=V.voices,want=V.cfg.voices[A.lang];
    return all.find(v=>v.voiceURI===want)||all.find(v=>/ar-IQ/i.test(v.lang))||all[0]||null;
  };
  /* ينطق النص ويعيد وعدًا ينتهي عند انتهاء النطق (أو إلغائه) */
  V.speak=function(text){
    return new Promise(res=>{
      if(!V.cfg.on||!V.supported){res();return}
      if(NT){
        const my=++token;if(A.Sfx)A.Sfx.duck(true);
        const fin=()=>{if(A.Sfx&&my===token)A.Sfx.duck(false);res()};
        Promise.resolve(NT.stop()).catch(()=>{}).then(()=>NT.speak({text,lang:LOC[A.lang],rate:V.cfg.rate,pitch:V.cfg.pitch,volume:1,category:"ambient"})).then(fin,fin);
        return;
      }
      const my=++token;synth.cancel();if(A.Sfx)A.Sfx.duck(true);
      const u=new SpeechSynthesisUtterance(text),v=V.pickVoice();
      u.lang=v?v.lang:LOC[A.lang];if(v)u.voice=v;
      u.rate=V.cfg.rate;u.pitch=V.cfg.pitch;
      let done=false;const fin=()=>{if(!done){done=true;clearTimeout(t);if(A.Sfx&&my===token)A.Sfx.duck(false);res()}};
      /* بعض المتصفحات لا تُطلق onend؛ مهلة احتياطية بحسب طول الجملة */
      const t=setTimeout(fin,3000+text.length*140/V.cfg.rate);
      u.onend=u.onerror=fin;
      synth.speak(u);
    });
  };
  V.cancel=function(){token++;if(NT){try{NT.stop()}catch(e){}}else if(V.supported)synth.cancel();if(A.Sfx)A.Sfx.duck(false)};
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
  let lock=null;
  V.keepAwake=async function(on){
    try{
      if(on&&"wakeLock" in navigator)lock=await navigator.wakeLock.request("screen");
      else if(lock){await lock.release();lock=null}
    }catch(e){}
  };
})(window.App);
