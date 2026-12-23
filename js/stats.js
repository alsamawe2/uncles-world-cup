/* المستوى والإحصائيات والإنجازات — على الجهاز، وتُحفظ بالحساب عند تسجيل الدخول (js/social.js) */
(function(A){
  const {$,esc}=A,t=(k,v)=>A.t(k,v);
  A.addT({
    "st.h":["مستواي","My level","Mi nivel"],
    "st.lv":["المستوى {n}","Level {n}","Nivel {n}"],
    "st.next":["{a} من {b} خبرة","{a} of {b} XP","{a} de {b} XP"],
    "st.plays":["جولات","Rounds","Rondas"],"st.wins":["فوز","Wins","Victorias"],"st.rate":["نسبة الفوز","Win rate","% victorias"],"st.streak":["أطول سلسلة","Best streak","Mejor racha"],
    "st.badges":["الإنجازات","Achievements","Logros"],
    "st.up":["صعدت للمستوى {n}! 🎉","Level {n} reached! 🎉","¡Nivel {n}! 🎉"],
    "st.got":["إنجاز جديد: {n}","New achievement: {n}","Nuevo logro: {n}"],
    "st.none":["العب أول جولة أونلاين أو ضد الروبوت ليبدأ مستواك.","Play a round online or vs bots to start levelling up.","Juega una ronda en línea o contra bots para empezar."],
    "st.b.first":["أول فوز","First win","Primera victoria"],
    "st.b.s3":["3 انتصارات متتالية","3 wins in a row","3 victorias seguidas"],
    "st.b.s7":["7 انتصارات متتالية","7 wins in a row","7 victorias seguidas"],
    "st.b.p25":["25 جولة","25 rounds","25 rondas"],
    "st.b.p100":["100 جولة","100 rounds","100 rondas"],
    "st.b.w50":["50 فوزًا","50 wins","50 victorias"],
    "st.b.all":["الفوز بكل لعبة أونلاين","Win every online game","Gana en todos los juegos en línea"],
    "st.b.net":["فوز في غرفة أونلاين","Win in an online room","Gana en una sala en línea"],
    "st.b.kab":["كبّوت: كل اللمّات بالطرنيب","Kaboot: all 13 Tarneeb tricks","Kaboot: las 13 bazas en Tarneeb"]
  });
  const GAMES=["qz","azm","dom","kon","tar","trx"];
  const load=()=>{const d=A.store.get("stats",null)||{};return{xp:+d.xp||0,g:d.g||{},cur:+d.cur||0,best:+d.best||0,b:Array.isArray(d.b)?d.b:[]}};
  let D=load();
  /* المستوى n يحتاج 100×n خبرة إضافية */
  const lvl=xp=>{let n=1,need=100;while(xp>=need){xp-=need;n++;need=100*n}return{n,a:xp,b:need}};
  const tot=k=>GAMES.reduce((s,g)=>s+((D.g[g]||[0,0])[k]||0),0);
  const B={first:()=>tot(1)>=1,s3:()=>D.best>=3,s7:()=>D.best>=7,p25:()=>tot(0)>=25,p100:()=>tot(0)>=100,w50:()=>tot(1)>=50,all:()=>GAMES.every(g=>(D.g[g]||[0,0])[1]>0),net:x=>x.win&&!x.solo,kab:x=>!!x.kaboot};
  const ICO={first:"🥇",s3:"🔥",s7:"🚀",p25:"🎯",p100:"💯",w50:"👑",all:"🌍",net:"🤝",kab:"🃏"};
  const S=A.Stats={
    /* نهاية جولة. x: {win, solo, kaboot} — يعيد سطر الخبرة لعرضه في لوحة النهاية */
    add(game,x){
      D=load();const was=lvl(D.xp).n,g=D.g[game]=D.g[game]||[0,0],xp=(x.win?30:10)*(x.solo?1:2);
      g[0]++;if(x.win){g[1]++;D.cur++;D.best=Math.max(D.best,D.cur)}else D.cur=0;
      D.xp+=xp;
      const got=Object.keys(B).filter(k=>!D.b.includes(k)&&B[k](x));D.b.push(...got);
      A.store.set("stats",D);S.badge();
      if(A.Social&&A.Social.result)A.Social.result(game,x);
      const now=lvl(D.xp).n;
      got.forEach((k,i)=>setTimeout(()=>A.flash(ICO[k]+" "+t("st.got",{n:t("st.b."+k)})),900+i*2700));
      if(now>was)setTimeout(()=>A.flash(t("st.up",{n:now})),900+got.length*2700);
      return `+${xp} XP`;
    },
    level:()=>lvl(D.xp).n,
    raw:()=>D=load(),
    /* دمج نسختين (الجهاز والحساب): الأعلى من كل رقم، واتحاد الإنجازات */
    merge(x,own){
      const a=own?load():{xp:0,g:{},cur:0,best:0,b:[]},n=v=>Math.max(0,Math.floor(+v)||0),o=x&&typeof x==="object"?x:{},og=o.g&&typeof o.g==="object"?o.g:{},g={};
      GAMES.forEach(k=>{const p=a.g[k]||[0,0],q=Array.isArray(og[k])?og[k]:[0,0];if(p[0]||n(q[0]))g[k]=[Math.max(p[0],n(q[0])),Math.max(p[1],n(q[1]))]});
      D={xp:Math.max(a.xp,n(o.xp)),g,cur:Math.max(a.cur,n(o.cur)),best:Math.max(a.best,n(o.best)),b:Object.keys(B).filter(k=>a.b.includes(k)||Array.isArray(o.b)&&o.b.includes(k))};
      A.store.set("stats",D);S.badge();return D;
    },
    badge(){
      const b=$("lvl");if(!b)return;const l=lvl(D.xp);
      b.innerHTML=`<span class="lvn">${l.n}</span><span class="lvb"><b>${esc(t("st.lv",{n:l.n}))}</b><i><u style="width:${Math.round(l.a/l.b*100)}%"></u></i></span><small>${esc(t("st.next",{a:l.a,b:l.b}))}</small>`;
    },
    open(){
      const l=lvl(D.xp),p=tot(0),w=tot(1),cell=(a,b)=>`<div><b>${esc(a)}</b><small>${esc(b)}</small></div>`;
      A.sheet(t("st.h"),`<div class="lvhead"><span class="lvn">${l.n}</span><span class="lvb"><b>${esc(t("st.lv",{n:l.n}))}</b><i><u style="width:${Math.round(l.a/l.b*100)}%"></u></i><small>${esc(t("st.next",{a:l.a,b:l.b}))}</small></span></div>
        ${p?`<div class="stgrid">${cell(p,t("st.plays"))}${cell(w,t("st.wins"))}${cell(Math.round(w/p*100)+"%",t("st.rate"))}${cell(D.best,t("st.streak"))}</div>
        ${GAMES.filter(g=>D.g[g]).map(g=>`<div class="mrow"><span>${esc(t("tab."+g))}</span><b>${D.g[g][1]} / ${D.g[g][0]}</b></div>`).join("")}`:`<p class="note">${esc(t("st.none"))}</p>`}
        <h3 class="hs">${esc(t("st.badges"))} <small>${D.b.length}/${Object.keys(B).length}</small></h3>
        <div class="bdgs">${Object.keys(B).map(k=>`<div class="${D.b.includes(k)?"":"lock"}"><span>${D.b.includes(k)?ICO[k]:"🔒"}</span><small>${esc(t("st.b."+k))}</small></div>`).join("")}</div>`);
    }
  };
  document.addEventListener("click",e=>{if(e.target.closest("#lvl"))S.open()});
  document.addEventListener("langchange",()=>S.badge());
})(window.App);
