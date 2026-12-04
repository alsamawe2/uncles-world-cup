/* موسيقى خلفية: مقطوعات بيانو هادئة (ملكية عامة/CC0) تُشغَّل بترتيب عشوائي + أصوات الأزرار */
(function(A){
  const S=A.Sfx={
    cfg:Object.assign({music:true,fx:true,vol:.35},A.store.get("sfx3",{})),
    save(){A.store.set("sfx3",S.cfg)}
  };
  /* قائمة التشغيل — راجع CREDITS.md */
  const TRACKS=["audio/satie-gymnopedie-1.webm","audio/chopin-nocturne-op9-2.webm"];
  let au=null,list=[],li=0,fadeT=null,gapT=null,ducked=false,started=false;
  const target=()=>S.cfg.music?(.06+.5*S.cfg.vol)*(ducked?.25:1):0;
  /* تدرّج ناعم لمستوى الصوت بدل القفز المفاجئ */
  function fadeTo(v,ms,done){
    clearInterval(fadeT);
    if(!au){done&&done();return}
    const from=au.volume,steps=Math.max(1,Math.round(ms/50));let i=0;
    fadeT=setInterval(()=>{
      i++;au.volume=Math.min(1,Math.max(0,from+(v-from)*i/steps));
      if(i>=steps){clearInterval(fadeT);done&&done()}
    },50);
  }
  function load(){
    if(!list.length||li>=list.length){
      const last=list[list.length-1];list=A.shuf(TRACKS.slice());li=0;
      if(list.length>1&&list[0]===last)list.push(list.shift());   // لا تتكرر المقطوعة نفسها مباشرة
    }
    au.src=list[li++];au.volume=0;
    const p=au.play();if(p&&p.catch)p.catch(()=>{started=false});
    fadeTo(target(),2500);
  }
  function player(){
    if(au)return au;
    const a=document.createElement("audio");
    if(!a.canPlayType||!a.canPlayType('audio/webm; codecs="opus"'))return null;
    au=a;au.preload="none";
    /* فاصل هادئ قصير بين المقطوعات */
    au.addEventListener("ended",()=>{clearTimeout(gapT);gapT=setTimeout(()=>{if(S.cfg.music&&!document.hidden)load()},3500)});
    au.addEventListener("error",()=>{clearTimeout(gapT);gapT=setTimeout(()=>{if(S.cfg.music)load()},1000)});
    return au;
  }
  S.startMusic=function(){
    if(started||!S.cfg.music||!player())return;
    started=true;load();
  };
  function stopMusic(){if(au&&started)fadeTo(0,800,()=>au.pause());started=false;clearTimeout(gapT)}
  S.refresh=function(){
    if(S.cfg.music){if(!started)S.startMusic();else fadeTo(target(),400)}
    else stopMusic();
  };
  S.state=()=>au?{src:au.currentSrc.split("/").pop(),paused:au.paused,vol:+au.volume.toFixed(2),t:+au.currentTime.toFixed(1)}:null;
  S.duck=function(on){ducked=!!on;if(au&&started)fadeTo(target(),on?300:1200)};

  /* نقرة ناعمة للأزرار (WebAudio، بلا ملفات) */
  let ac=null;
  const AC=window.AudioContext||window.webkitAudioContext;
  function ctx(){
    if(!AC)return null;
    if(!ac)ac=new AC();
    if(ac.state==="suspended")ac.resume();
    return ac;
  }
  S.click=function(kind){
    if(!S.cfg.fx||!ctx())return;
    const t=ac.currentTime,v=.04+.12*S.cfg.vol;
    const seq=kind==="tile"?[[523,0],[784,.07]]:[[kind==="soft"?440:660,0]];
    seq.forEach(([f,d])=>{
      const o=ac.createOscillator(),g=ac.createGain();
      o.type="sine";o.frequency.setValueAtTime(f,t+d);o.frequency.exponentialRampToValueAtTime(f*.82,t+d+.09);
      g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(v,t+d+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d+.14);
      o.connect(g);g.connect(ac.destination);o.start(t+d);o.stop(t+d+.16);
    });
  };
  /* المتصفح يمنع التشغيل التلقائي: تبدأ الموسيقى مع أول لمسة */
  document.addEventListener("pointerdown",e=>{
    if(S.cfg.music&&!started)S.startMusic();
    const b=e.target.closest&&e.target.closest("button,summary,.chip,.tile,label.mrow input");
    if(!b||b.disabled)return;
    S.click(b.classList.contains("tile")?"tile":b.classList.contains("chip")?"soft":"");
  },true);
  /* إيقاف مؤقت عند الخروج من التطبيق/التبويب واستئناف عند العودة */
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){if(au)au.pause();if(ac)ac.suspend()}
    else{if(au&&started&&S.cfg.music){const p=au.play();p&&p.catch&&p.catch(()=>{})}if(ac&&S.cfg.fx)ac.resume()}
  });
  /* واجهة التحكم: زر الرأس + إعدادات الشاشة الرئيسية */
  A.initSfx=function(){
    const btn=document.getElementById("sndBtn"),mu=document.getElementById("sndMusic"),fx=document.getElementById("sndFx"),vol=document.getElementById("sndVol");
    const sync=()=>{
      if(btn)btn.innerHTML=A.ico(S.cfg.music||S.cfg.fx?"sound":"mute");
      if(mu)mu.checked=S.cfg.music;if(fx)fx.checked=S.cfg.fx;if(vol)vol.value=S.cfg.vol;
    };
    sync();
    if(btn)btn.onclick=()=>{const on=!(S.cfg.music||S.cfg.fx);S.cfg.music=S.cfg.fx=on;S.save();sync();S.refresh()};
    if(mu)mu.onchange=()=>{S.cfg.music=mu.checked;S.save();sync();S.refresh()};
    if(fx)fx.onchange=()=>{S.cfg.fx=fx.checked;S.save();sync()};
    if(vol)vol.oninput=()=>{S.cfg.vol=+vol.value;S.save();if(au&&started)fadeTo(target(),150)};
  };
})(window.App);
