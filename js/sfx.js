/* موسيقى خلفية هادئة (تُولَّد بالكود، بلا ملفات) + أصوات الأزرار */
(function(A){
  const S=A.Sfx={
    cfg:Object.assign({music:false,fx:true,vol:.3},A.store.get("sfx2",{})),
    save(){A.store.set("sfx2",S.cfg)}
  };
  let ac=null,master=null,music=null,delay=null,timer=null,nextAt=0,step=0,ducked=false,started=false;
  const AC=window.AudioContext||window.webkitAudioContext;
  function ctx(){
    if(!AC)return null;
    if(!ac){
      ac=new AC();
      master=ac.createGain();master.connect(ac.destination);
      music=ac.createGain();music.gain.value=0;
      const lp=ac.createBiquadFilter();lp.type="lowpass";lp.frequency.value=1100;lp.Q.value=.3;
      delay=ac.createDelay(1.5);delay.delayTime.value=.55;
      const fb=ac.createGain();fb.gain.value=.38;const wet=ac.createGain();wet.gain.value=.5;
      music.connect(lp);lp.connect(master);                     // جاف
      lp.connect(delay);delay.connect(fb);fb.connect(delay);delay.connect(wet);wet.connect(master);   // صدى ناعم
      applyVol();
    }
    if(ac.state==="suspended")ac.resume();
    return ac;
  }
  const level=()=>S.cfg.music?(.012+.045*S.cfg.vol)*(ducked?.3:1):0;
  function applyVol(){
    if(!ac)return;
    music.gain.cancelScheduledValues(ac.currentTime);
    music.gain.setTargetAtTime(level(),ac.currentTime,.6);
  }
  const hz=n=>440*Math.pow(2,(n-69)/12);
  /* تتابع هادئ: Cmaj7 · Am7 · Fmaj7 · G6 — أنغام بنتاتونية ناعمة */
  const CH=[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,55,59]];
  const PENTA=[72,74,76,79,81,84];
  function pad(t,notes,len){
    notes.forEach((m,i)=>{
      [["sine",0],["triangle",6]].forEach(([type,det])=>{
        const o=ac.createOscillator(),g=ac.createGain();
        o.type=type;o.frequency.value=hz(m);o.detune.value=det+(i-1.5)*2;
        g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(type==="sine"?.16:.05,t+len*.4);
        g.gain.linearRampToValueAtTime(.0001,t+len+2);
        o.connect(g);g.connect(music);o.start(t);o.stop(t+len+2.2);
      });
    });
  }
  function pluck(t,m){
    const o=ac.createOscillator(),g=ac.createGain();
    o.type="sine";o.frequency.value=hz(m);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.1,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+2.6);
    o.connect(g);g.connect(music);o.start(t);o.stop(t+2.8);
  }
  function schedule(){
    if(!ac||ac.state!=="running")return;
    while(nextAt<ac.currentTime+4){
      if(nextAt<ac.currentTime)nextAt=ac.currentTime+.1;
      const len=8,ch=CH[step%CH.length];
      pad(nextAt,ch,len);
      for(let k=0;k<2;k++)if(A.rnd(3))pluck(nextAt+1+k*3.2+A.rnd(100)/100,PENTA[A.rnd(PENTA.length)]);
      nextAt+=len;step++;
    }
  }
  S.startMusic=function(){
    if(started||!S.cfg.music)return;
    if(!ctx())return;
    started=true;nextAt=ac.currentTime+.2;schedule();
    timer=setInterval(schedule,1000);applyVol();
  };
  S.refresh=function(){
    if(S.cfg.music){if(!started)S.startMusic();else{ctx();applyVol()}}
    else if(ac)applyVol();
  };
  S.duck=function(on){ducked=!!on;applyVol()};
  /* نقرة ناعمة للأزرار */
  S.click=function(kind){
    if(!S.cfg.fx||!ctx())return;
    const t=ac.currentTime,v=.04+.12*S.cfg.vol;
    const seq=kind==="tile"?[[523,0],[784,.07]]:[[kind==="soft"?440:660,0]];
    seq.forEach(([f,d])=>{
      const o=ac.createOscillator(),g=ac.createGain();
      o.type="sine";o.frequency.setValueAtTime(f,t+d);o.frequency.exponentialRampToValueAtTime(f*.82,t+d+.09);
      g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(v,t+d+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d+.14);
      o.connect(g);g.connect(master);o.start(t+d);o.stop(t+d+.16);
    });
  };
  document.addEventListener("pointerdown",e=>{
    if(S.cfg.music&&!started)S.startMusic();
    const b=e.target.closest&&e.target.closest("button,summary,.chip,.tile,label.mrow input");
    if(!b||b.disabled)return;
    S.click(b.classList.contains("tile")?"tile":b.classList.contains("chip")?"soft":"");
  },true);
  document.addEventListener("visibilitychange",()=>{
    if(!ac)return;
    if(document.hidden)ac.suspend();else if(S.cfg.music||S.cfg.fx)ac.resume();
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
    if(vol)vol.oninput=()=>{S.cfg.vol=+vol.value;S.save();applyVol()};
  };
})(window.App);
