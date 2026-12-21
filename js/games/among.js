/* أمونغ أس أونلاين (4–12 لاعبًا): خريطة وحركة ومهام ومخادع واجتماعات طوارئ وتصويت.
   المنظّم هو المرجع: يستلم مواقع اللاعبين، يتحقق من القتل والمهام، ويرسل لكل لاعب منظره 10 مرات في الثانية. */
(function(A){
  const {$,esc}=A,t=(k,v)=>A.t(k,v);
  /* ===== الخريطة (عدّلها هنا) ===== */
  const W=1600,H=1000,M=12,SPEED=190;
  const ROOMS={caf:[650,60,300,220],weap:[1100,80,220,170],nav:[1350,380,200,200],shld:[1100,700,220,170],stor:[650,720,300,220],
    elec:[350,620,220,170],eng:[60,380,220,200],med:[350,120,220,170],adm:[680,420,220,160]};
  const HALLS=[[920,135,210,70],[1240,220,70,260],[1240,410,140,70],[1240,500,70,230],[1240,500,140,70],[920,780,210,70],[540,735,140,55],
    [170,550,70,170],[170,650,210,70],[170,200,70,210],[170,200,210,70],[540,160,140,70],[760,250,70,200],[760,550,70,200]];
  const RECTS=[...Object.values(ROOMS),...HALLS];
  const BTN=[800,170];   // زر الطوارئ
  /* محطات المهام: [غرفة، x، y، نوع] */
  const ST=[["caf",700,240,"wires"],["weap",1250,120,"nums"],["nav",1500,520,"swipe"],["nav",1400,420,"hold"],["shld",1150,830,"nums"],
    ["stor",900,900,"hold"],["stor",700,760,"wires"],["elec",400,660,"wires"],["elec",530,760,"hold"],["eng",100,420,"swipe"],
    ["eng",240,540,"nums"],["med",400,250,"swipe"],["med",530,160,"hold"],["adm",860,540,"swipe"],["weap",1140,220,"wires"],["shld",1280,740,"swipe"]];
  const COLS=["#d33b3b","#2f5fd8","#2f9e4f","#e35fb4","#ef8b26","#f0d13a","#ece9e4","#8a4cd8","#7b4b2a","#38c7d4","#90d63a","#5c6773"];
  const walk=(x,y)=>RECTS.some(([rx,ry,w,h])=>x>=rx+M&&x<=rx+w-M&&y>=ry+M&&y<=ry+h-M);
  const d2=(a,b,c,d)=>(a-c)*(a-c)+(b-d)*(b-d);
  const roomAt=(x,y)=>Object.keys(ROOMS).find(k=>{const[rx,ry,w,h]=ROOMS[k];return x>=rx&&x<=rx+w&&y>=ry&&y<=ry+h})||"";
  const spawn=(i,n)=>{const a=i/n*Math.PI*2;return[BTN[0]+Math.cos(a)*70,BTN[1]+Math.sin(a)*55]};
  const cfgDef={imp:1,cd:25,meet:60,tasks:4};
  const cfg=()=>Object.assign({},cfgDef,A.store.get("amgCfg",{}));

  let L=null,S=null,V=null,me={x:0,y:0,tp:-1},loop=0,tick=0,keys={},joy=null,lastSent="",task=null,meetSel=null;

  /* ===== المنطق (المنظّم) ===== */
  function start(l){
    const ps=l.h.players,n=ps.length,c=cfg();
    const imps=new Set(A.shuf([...Array(n).keys()]).slice(0,Math.max(1,Math.min(c.imp,Math.floor((n-1)/2)))));
    S={n,ids:ps.map(p=>p.id),names:ps.map(p=>p.name),imp:[...imps],alive:ps.map(()=>true),pos:ps.map((p,i)=>spawn(i,n)),
      tasks:ps.map((p,i)=>imps.has(i)?[]:A.shuf([...ST.keys()]).slice(0,c.tasks).map(k=>({k,done:false}))),
      bodies:[],cd:ps.map(()=>c.cd*0.6),em:ps.map(()=>1),ph:"play",meet:null,eject:null,end:null,tp:1,c,at:Date.now(),chat:[],
      bot:ps.map(p=>!!p.bot),B:ps.map(()=>({p:[],wait:0,task:null,sus:{},rep:0,vote:0,said:false,saw:null}))};
    clearInterval(tick);tick=setInterval(step,100);
    A.Voice&&A.Voice.keepAwake&&A.Voice.keepAwake(true);
  }
  const crewLeft=()=>S.alive.filter((a,i)=>a&&!S.imp.includes(i)).length;
  const impLeft=()=>S.alive.filter((a,i)=>a&&S.imp.includes(i)).length;
  const taskPct=()=>{let all=0,dn=0;S.tasks.forEach(l=>l.forEach(x=>{all++;if(x.done)dn++}));return all?dn/all:0};
  function win(){
    if(S.ph==="end")return true;
    let w=null;
    if(impLeft()===0)w="crew";else if(impLeft()>=crewLeft())w="imp";else if(taskPct()>=1)w="crew";
    if(w){S.ph="end";S.end={w};return true}
    return false;
  }
  function act(p,a){
    if(!S)return;
    const i=S.ids.indexOf(p.id);
    if(a.k==="again"&&i===0&&S.ph==="end"){start(L);return}
    if(a.k==="lobby"&&i===0){stopHost();L.toLobby();return}
    if(i<0)return;
    if(a.k==="mv"&&S.ph==="play"){const x=+a.x,y=+a.y;if(isFinite(x)&&isFinite(y)&&a.tp===S.tp)S.pos[i]=[Math.max(0,Math.min(W,x)),Math.max(0,Math.min(H,y))];return}
    if(a.k==="task"&&S.ph==="play"){
      const tk=S.tasks[i].find(x=>x.k===a.id&&!x.done),s=tk&&ST[tk.k];
      if(s&&d2(S.pos[i][0],S.pos[i][1],s[1],s[2])<110*110){tk.done=true;win()}
      return;
    }
    if(a.k==="chat"&&S.ph==="meet"&&S.alive[i]){const m=String(a.m||"").replace(/[\u0000-\u001f<>]/g,"").slice(0,80).trim();if(m){S.chat.push([i,m]);if(S.chat.length>30)S.chat.shift()}return}
    if(a.k==="vote"&&S.ph==="meet"&&S.alive[i]&&S.meet.votes[i]===undefined){
      const v=a.v==="skip"?"skip":Number.isInteger(a.v)&&S.alive[a.v]?a.v:null;if(v===null)return;
      castVote(i,v);
      return;
    }
    if(!S.alive[i]||S.ph!=="play")return;
    const[x,y]=S.pos[i];
    if(a.k==="kill"&&S.imp.includes(i)&&S.cd[i]<=0){
      const v=a.v;if(!Number.isInteger(v)||!S.alive[v]||S.imp.includes(v))return;
      if(d2(x,y,S.pos[v][0],S.pos[v][1])>130*130)return;
      doKill(i,v);
    }else if(a.k==="report"){
      const b=S.bodies.find(b=>d2(x,y,b[1],b[2])<150*150);if(b)meeting(i,b[0]);
    }else if(a.k==="emerg"&&S.em[i]>0&&d2(x,y,BTN[0],BTN[1])<110*110){S.em[i]--;meeting(i,null)}
  }
  function doKill(i,v){S.alive[v]=false;S.bodies.push([v,S.pos[v][0],S.pos[v][1]]);S.cd[i]=S.c.cd;witness(i,v);win()}
  function castVote(i,v){
    S.meet.votes[i]=v;
    if(S.alive.every((al,k)=>!al||S.meet.votes[k]!==undefined))S.meet.until=Math.min(S.meet.until,Date.now()+1500);
  }
  function meeting(by,body){
    S.ph="meet";S.meet={by,body,votes:{},until:Date.now()+S.c.meet*1000};S.chat=[];
    const now=Date.now();
    S.B.forEach((b,i)=>{if(!S.bot[i])return;b.p=[];b.wait=0;b.rep=0;b.said=false;b.vote=now+4000+A.rnd(Math.max(3000,S.c.meet*1000*.45))});
  }
  function step(){
    if(!S)return;
    const now=Date.now(),dt=(now-S.at)/1000;S.at=now;
    if(S.ph==="play"){S.cd=S.cd.map(c=>Math.max(0,c-dt));bots(now,dt)}
    else if(S.ph==="meet")botsMeet(now);
    if(S.ph==="meet"&&now>=S.meet.until){
      const tally={};Object.values(S.meet.votes).forEach(v=>{tally[v]=(tally[v]||0)+1});
      const top=Math.max(0,...Object.values(tally)),best=Object.keys(tally).filter(k=>tally[k]===top);
      const out=best.length===1&&best[0]!=="skip"?+best[0]:null;
      if(out!=null)S.alive[out]=false;
      S.eject={out,imp:out!=null&&S.imp.includes(out),left:impLeft(),until:now+5000,tally};
      S.ph="eject";
    }
    if(S.ph==="eject"&&now>=S.eject.until){
      if(!win()){S.ph="play";S.bodies=[];S.tp++;S.pos=S.pos.map((p,i)=>spawn(i,S.n));S.cd=S.cd.map(()=>S.c.cd);S.B.forEach(b=>{b.p=[];b.wait=0;b.task=null;b.saw=null})}
    }
    push();
  }
  function push(){
    if(!S||!L.h)return;
    const pct=taskPct(),now=Date.now();
    L.h.all(p=>{
      const i=S.ids.indexOf(p.id),imp=S.imp.includes(i);
      return{t:"v",v:{me:i,ph:S.ph,names:S.names,pos:S.pos.map(q=>[Math.round(q[0]),Math.round(q[1])]),alive:S.alive,tp:S.tp,
        imp:imp||S.ph==="end"?S.imp:[],role:imp?"imp":"crew",bodies:S.bodies,pct,
        tasks:i>=0?S.tasks[i]:[],cd:imp?Math.ceil(S.cd[i]):0,em:i>=0?S.em[i]:0,
        meet:S.ph==="meet"?{by:S.meet.by,body:S.meet.body,left:Math.max(0,Math.ceil((S.meet.until-now)/1000)),voted:Object.keys(S.meet.votes).map(Number),mine:S.meet.votes[i]===undefined?null:S.meet.votes[i]}:null,
        chat:S.ph==="meet"?S.chat:null,eject:S.ph==="eject"?S.eject:null,end:S.end,off:L.h.players.filter(q=>!q.on).map(q=>S.ids.indexOf(q.id))}};
    });
  }
  function stopHost(){clearInterval(tick);tick=0;S=null}

  /* ===== الروبوتات (يشغّلها المنظّم) =====
     الطاقم: يمشي لمهامه وينفّذها، يبلّغ عن الجثث التي يراها، ويتذكّر من رآه يقتل.
     المخادع: يتجوّل، ويقتل لاعبًا منفردًا لا يراه أحد، ويصوّت مع الأغلبية. */
  const GS=20,GW=Math.ceil(W/GS),GH=Math.ceil(H/GS);
  let GRID=null;
  const grid=()=>GRID||(GRID=(()=>{const g=new Uint8Array(GW*GH);for(let y=0;y<GH;y++)for(let x=0;x<GW;x++)g[y*GW+x]=walk(x*GS+GS/2,y*GS+GS/2)?1:0;return g})());
  function cellOf(x,y){
    const g=grid(),cx=Math.floor(x/GS),cy=Math.floor(y/GS);
    if(cx>=0&&cy>=0&&cx<GW&&cy<GH&&g[cy*GW+cx])return cy*GW+cx;
    let best=-1,bd=1e9;for(let k=0;k<g.length;k++)if(g[k]){const dx=k%GW-cx,dy=(k/GW|0)-cy,d=dx*dx+dy*dy;if(d<bd){bd=d;best=k}}return best;
  }
  const los=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8);for(let k=1;k<n;k++){if(!walk(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))return false}return true};
  function path(ax,ay,bx,by){
    const g=grid(),s=cellOf(ax,ay),e=cellOf(bx,by);if(s<0||e<0)return[];
    const prev=new Int32Array(g.length).fill(-1),q=[s];prev[s]=s;
    for(let h=0;h<q.length;h++){const c=q[h];if(c===e)break;const x=c%GW,y=c/GW|0;
      for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=GW||ny>=GH)continue;const n=ny*GW+nx;if(g[n]&&prev[n]<0){prev[n]=c;q.push(n)}}}
    if(prev[e]<0)return[];
    const pts=[];for(let c=e;c!==s;c=prev[c])pts.push([c%GW*GS+GS/2,(c/GW|0)*GS+GS/2]);
    pts.reverse();if(walk(bx,by))pts.push([bx,by]);
    /* تنعيم: تخطَّ النقاط التي يُرى ما بعدها بخط مستقيم */
    const out=[];let cur=[ax,ay],k=0;
    while(k<pts.length){let j=k;while(j+1<pts.length&&los(cur,pts[j+1]))j++;out.push(pts[j]);cur=pts[j];k=j+1}
    return out;
  }
  const isImp=i=>S.imp.includes(i);
  function witness(killer,victim){
    const[vx,vy]=S.pos[victim];
    S.B.forEach((b,j)=>{if(!S.bot[j]||!S.alive[j]||isImp(j)||j===victim)return;
      if(d2(S.pos[j][0],S.pos[j][1],vx,vy)<300*300){b.sus[killer]=(b.sus[killer]||0)+6;b.saw=killer}});
  }
  function bots(now,dt){
    S.B.forEach((b,i)=>{
      if(!S.bot[i]||S.ph!=="play")return;
      const al=S.alive[i],imp=isImp(i),me=S.pos[i];
      if(!al&&imp)return;
      /* تبليغ عن جثة قريبة */
      if(al&&!imp){
        const body=S.bodies.find(x=>d2(me[0],me[1],x[1],x[2])<170*170);
        if(body){if(!b.rep)b.rep=now+700+A.rnd(1500);else if(now>=b.rep){
          S.pos.forEach((p,j)=>{if(j!==i&&S.alive[j]&&d2(p[0],p[1],body[1],body[2])<220*220)b.sus[j]=(b.sus[j]||0)+1});
          meeting(i,body[0]);return}}
      }
      /* المخادع: قتل لاعب منفرد */
      if(al&&imp&&S.cd[i]<=0){
        let tg=null,bd=380*380;
        S.pos.forEach((p,j)=>{if(!S.alive[j]||isImp(j))return;const dd=d2(me[0],me[1],p[0],p[1]);if(dd>=bd)return;
          const seen=S.pos.some((q,k)=>k!==i&&k!==j&&S.alive[k]&&!isImp(k)&&d2(q[0],q[1],p[0],p[1])<300*300);if(!seen){bd=dd;tg=j}});
        if(tg!=null){
          if(bd<80*80){doKill(i,tg);b.p=[];b.wait=now+1500;return}
          if(!b.chase||now>b.chase){b.chase=now+700;b.p=path(me[0],me[1],S.pos[tg][0],S.pos[tg][1]);b.wait=0;b.task=null}
        }
      }
      if(b.wait){if(now<b.wait)return;b.wait=0;if(b.task&&!imp){b.task.done=true;b.task=null;if(win())return}}
      if(!b.p.length){
        /* أحيانًا يتجوّل قبل المهمة التالية كي لا ينهي الطاقم بسرعة غير واقعية */
        const tk=imp||A.rnd(10)<4?null:S.tasks[i].find(x=>!x.done);
        const s=tk?ST[tk.k]:A.pick(ST);
        b.task=tk||null;b.p=path(me[0],me[1],s[1],s[2]);
        if(!b.p.length){b.wait=now+800;return}
      }
      let mv=SPEED*.7*dt;
      while(mv>0&&b.p.length){
        const[tx,ty]=b.p[0],dx=tx-me[0],dy=ty-me[1],d=Math.hypot(dx,dy);
        if(d<=mv){me[0]=tx;me[1]=ty;mv-=d;b.p.shift()}else{me[0]+=dx/d*mv;me[1]+=dy/d*mv;mv=0}
      }
      if(!b.p.length)b.wait=now+(b.task?5000+A.rnd(4000):1500+A.rnd(3500));
    });
  }
  function botsMeet(now){
    S.B.forEach((b,i)=>{
      if(!S.bot[i]||!S.alive[i]||S.meet.votes[i]!==undefined)return;
      const imp=isImp(i);
      if(!b.said&&now>b.vote-2500){
        b.said=true;let m=null;
        if(!imp&&b.saw!=null&&S.alive[b.saw])m=t("amg.botSaw",{n:S.names[b.saw]});
        else if(imp&&A.rnd(3)===0){const c=S.alive.map((a,k)=>k).filter(k=>S.alive[k]&&!isImp(k)&&k!==i);if(c.length)m=t("amg.botSus",{n:S.names[A.pick(c)]})}
        else m=t(A.pick(["amg.botNo1","amg.botNo2","amg.botNo3"]));
        if(m){S.chat.push([i,m.replace(/[\u2066-\u2069]/g,"")]);if(S.chat.length>30)S.chat.shift()}
      }
      if(now<b.vote)return;
      let v="skip";
      if(!imp){
        let best=null,bs=0;Object.keys(b.sus).forEach(k=>{k=+k;if(S.alive[k]&&k!==i&&b.sus[k]>bs){bs=b.sus[k];best=k}});
        if(best!=null&&(bs>=3||A.rnd(2)===0))v=best;
      }else{
        const tl={};Object.values(S.meet.votes).forEach(x=>{if(x!=="skip"&&!isImp(x))tl[x]=(tl[x]||0)+1});
        const k=Object.keys(tl).sort((a,c)=>tl[c]-tl[a])[0];if(k!=null)v=+k;
      }
      castVote(i,v);
    });
  }

  /* ===== الرسم والتحكم ===== */
  let cv=null,ctx=null,ui=null,lastPh="";
  /* لا نعيد بناء العناصر إلا عند تغيّر محتواها (حتى لا تضيع لمسات الأزرار) */
  const set=(el,h)=>{if(el&&el._h!==h){el._h=h;el.innerHTML=h}};
  function build(){
    L.play.innerHTML=`<div class="amg"><div class="amgtop"><div class="abar"><i id="aBar"></i></div><span id="aRole"></span></div>
      <div class="acv"><canvas id="aCv"></canvas><div class="atasks" id="aTasks"></div>
        <div class="abtns"><button id="aUse" class="ab" disabled>${esc(t("amg.use"))}</button><button id="aRep" class="ab red" disabled>${esc(t("amg.report"))}</button><button id="aKill" class="ab red hide" disabled>${esc(t("amg.kill"))}</button><button id="aEm" class="ab hide">${esc(t("amg.emerg"))}</button></div></div>
      <div id="aOver" class="aover hide"></div></div>`;
    cv=$("aCv");ctx=cv.getContext("2d");ui=L.play;size();
  }
  function size(){if(!cv)return;const r=cv.parentNode.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);cv.width=r.width*dpr;cv.height=r.height*dpr;cv.style.width=r.width+"px";cv.style.height=r.height+"px"}
  function bean(x,y,c,alpha,label){
    ctx.globalAlpha=alpha;ctx.fillStyle=c;ctx.strokeStyle="#111";ctx.lineWidth=2.5;
    ctx.beginPath();ctx.roundRect(x-13,y-18,26,34,12);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.roundRect(x+9,y-8,7,16,3);ctx.fill();ctx.stroke();
    ctx.fillStyle="#9fd6f2";ctx.beginPath();ctx.roundRect(x-11,y-11,16,9,5);ctx.fill();ctx.stroke();
    if(label){ctx.fillStyle="#fff";ctx.font="600 12px Tajawal,sans-serif";ctx.textAlign="center";ctx.fillText(label,x,y-24)}
    ctx.globalAlpha=1;
  }
  function draw(){
    const v=V;if(!v||!ctx)return;
    const cw=cv.width,ch=cv.height;
    const z=Math.max(cw,ch)/760*1.05;
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle="#0b0f1c";ctx.fillRect(0,0,cw,ch);
    ctx.setTransform(z,0,0,z,cw/2-me.x*z,ch/2-me.y*z);
    ctx.fillStyle="#2b3352";RECTS.forEach(r=>ctx.fillRect(...r));
    ctx.strokeStyle="#5b678f";ctx.lineWidth=3;Object.values(ROOMS).forEach(r=>ctx.strokeRect(...r));
    ctx.fillStyle="rgba(255,255,255,.35)";ctx.font="700 18px Tajawal,sans-serif";ctx.textAlign="center";
    Object.keys(ROOMS).forEach(k=>{const r=ROOMS[k];ctx.fillText(t("amg.r."+k),r[0]+r[2]/2,r[1]+28)});
    /* زر الطوارئ والمحطات */
    ctx.fillStyle="#c23";ctx.beginPath();ctx.arc(BTN[0],BTN[1],16,0,7);ctx.fill();
    const mine=new Set(v.tasks.filter(x=>!x.done).map(x=>x.k));
    ST.forEach((s,k)=>{ctx.fillStyle=mine.has(k)?"#ffd84a":"#4a5478";ctx.fillRect(s[1]-9,s[2]-9,18,18)});
    v.bodies.forEach(b=>{ctx.fillStyle=COLS[b[0]%12];ctx.beginPath();ctx.ellipse(b[1],b[2]+6,15,8,0,0,7);ctx.fill();ctx.fillStyle="#fff";ctx.fillRect(b[1]-3,b[2]-8,6,10)});
    const alive=v.alive[v.me],R=alive?(v.role==="imp"?380:280):9999;
    v.pos.forEach((p,i)=>{
      if(i===v.me)return;
      const ghost=!v.alive[i];if(ghost&&alive)return;
      const[x,y]=lerp(i,p);if(d2(x,y,me.x,me.y)>R*R)return;
      bean(x,y,COLS[i%12],ghost?.4:1,v.names[i]+(v.imp.includes(i)&&v.role==="imp"?" ●":""));
    });
    bean(me.x,me.y,COLS[v.me%12],alive?1:.5,v.names[v.me]);
    if(alive&&R<9999){
      ctx.setTransform(1,0,0,1,0,0);
      const g=ctx.createRadialGradient(cw/2,ch/2,R*z*.7,cw/2,ch/2,R*z);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,.92)");
      ctx.fillStyle=g;ctx.fillRect(0,0,cw,ch);
    }
    if(joy){ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=.35;ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(joy.x0,joy.y0,46*(window.devicePixelRatio>1?2:1),0,7);ctx.fill();ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(joy.x,joy.y,20*(window.devicePixelRatio>1?2:1),0,7);ctx.fill();ctx.globalAlpha=1}
  }
  /* تنعيم حركة الآخرين */
  const sm={};
  function lerp(i,p){const s=sm[i]||(sm[i]=[p[0],p[1]]);s[0]+=(p[0]-s[0])*.3;s[1]+=(p[1]-s[1])*.3;if(d2(s[0],s[1],p[0],p[1])>300*300){s[0]=p[0];s[1]=p[1]}return s}
  function frame(ts){
    loop=requestAnimationFrame(frame);
    const v=V;if(!v)return;
    const dt=Math.min(.05,(ts-(frame.l||ts))/1000);frame.l=ts;
    if(v.ph==="play"&&!task){
      let dx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),dy=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);
      if(joy){const jx=joy.x-joy.x0,jy=joy.y-joy.y0,m=Math.hypot(jx,jy);if(m>8){dx=jx/Math.max(m,40);dy=jy/Math.max(m,40)}}
      const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
      if(m){const nx=me.x+dx*SPEED*dt,ny=me.y+dy*SPEED*dt;
        if(walk(nx,ny)){me.x=nx;me.y=ny}else if(walk(nx,me.y))me.x=nx;else if(walk(me.x,ny))me.y=ny}
    }
    draw();
  }
  setInterval(()=>{if(!V||V.ph!=="play")return;const s=Math.round(me.x)+","+Math.round(me.y);if(s!==lastSent){lastSent=s;L.send({k:"mv",x:me.x,y:me.y,tp:V.tp})}},100);
  function near(){
    const v=V,a=v.alive[v.me],r={};
    const st=v.tasks.find(x=>!x.done&&d2(me.x,me.y,ST[x.k][1],ST[x.k][2])<60*60);r.task=st;
    if(a){
      r.body=v.bodies.some(b=>d2(me.x,me.y,b[1],b[2])<120*120);
      r.btn=d2(me.x,me.y,BTN[0],BTN[1])<90*90&&v.em>0;
      if(v.role==="imp"){let best=null,bd=1e9;v.pos.forEach((p,i)=>{if(i===v.me||!v.alive[i]||v.imp.includes(i))return;const q=sm[i]||p,dd=d2(me.x,me.y,q[0],q[1]);if(dd<bd){bd=dd;best=i}});r.kill=bd<100*100?best:null}
    }
    return r;
  }
  function hud(){
    const v=V;if(!v||!ui||!$("aBar"))return;
    $("aBar").style.width=Math.round(v.pct*100)+"%";
    $("aRole").textContent=t(v.role==="imp"?"amg.youImp":"amg.youCrew")+(v.alive[v.me]?"":" · "+t("amg.ghost"));
    $("aRole").className=v.role==="imp"?"imp":"";
    set($("aTasks"),v.role==="imp"?`<small>${esc(t("amg.impTip"))}</small>`:v.tasks.map(x=>`<div class="${x.done?"done":""}">${esc(t("amg.r."+ST[x.k][0]))}: ${esc(t("amg.t."+ST[x.k][3]))}</div>`).join(""));
    const n=near(),imp=v.role==="imp";
    $("aUse").disabled=!n.task||imp;$("aUse").classList.toggle("hide",imp);
    $("aRep").disabled=!n.body;
    $("aKill").classList.toggle("hide",!imp||!v.alive[v.me]);$("aKill").disabled=n.kill==null||v.cd>0;$("aKill").textContent=t("amg.kill")+(v.cd>0?" "+v.cd:"");
    $("aEm").classList.toggle("hide",!n.btn);
  }
  function overlay(){
    const v=V,o=$("aOver");if(!o)return;
    if(v.ph==="play"){if(!task){o.classList.add("hide");o.dataset.ph=""}return}
    task=null;o.classList.remove("hide");
    if(v.ph==="meet"){
      const m=v.meet,a=v.alive[v.me],vt=m.mine!=null;
      const hdr=m.body!=null?t("amg.found",{a:v.names[m.by],b:v.names[m.body]}):t("amg.called",{a:v.names[m.by]});
      if(o.dataset.ph!=="meet"){
        o.dataset.ph="meet";o._h=null;
        o.innerHTML=`<h2 id="mH"></h2><p class="sub" id="mS"></p><div id="mV"></div><div class="achat" id="mC"></div>
          ${a?`<div class="mrow"><input class="qin" id="aMsg" maxlength="80" placeholder="${esc(t("amg.chatPh"))}"><button class="main" id="aSend">${esc(t("amg.send"))}</button></div>`:`<p class="note">${esc(t("amg.ghostNoVote"))}</p>`}`;
      }
      set($("mH"),esc(t("amg.meeting"))+" · "+m.left);set($("mS"),esc(hdr));
      set($("mV"),`<div class="avote">${v.names.map((nm,i)=>`<button class="chip${v.alive[i]?"":" dead"}" data-v="${i}"${!a||vt||!v.alive[i]?" disabled":""} aria-pressed="${m.mine===i||meetSel===i}" style="--c:${COLS[i%12]}">${esc(nm)}${m.voted.includes(i)?" ✓":""}</button>`).join("")}
        <button class="chip" data-v="skip"${!a||vt?" disabled":""} aria-pressed="${m.mine==="skip"||meetSel==="skip"}">${esc(t("amg.skip"))}</button></div>
        ${a&&!vt&&meetSel!=null?`<button class="main" id="aVote" style="width:100%">${esc(t("amg.confirmVote"))}</button>`:""}`);
      const c=$("mC"),before=c._h;
      set(c,(v.chat||[]).map(([i,txt])=>`<div><b style="color:${COLS[i%12]}">${esc(v.names[i])}:</b> ${esc(txt)}</div>`).join(""));
      if(c._h!==before)c.scrollTop=c.scrollHeight;
      return;
    }
    o.dataset.ph=v.ph;
    if(v.ph==="eject"){
      const e=v.eject;meetSel=null;
      set(o,`<div class="pass"><h2>${esc(e.out==null?t("amg.noEject"):t(e.imp?"amg.wasImp":"amg.notImp",{n:v.names[e.out]}))}</h2><p>${esc(t("amg.impLeft",{n:e.left}))}</p></div>`);
    }else if(v.ph==="end"){
      const w=v.end.w;
      set(o,`<div class="pass"><h2>${esc(t(w==="imp"?"amg.impWin":"amg.crewWin"))}</h2><p>${esc(t("amg.imps",{n:v.imp.map(i=>v.names[i]).join("، ")}))}</p></div>
        ${v.me===0?`<div class="row"><button class="main" id="aAgain">${esc(t("amg.again"))}</button><button class="main alt" id="aLobby">${esc(t("net.toLobby"))}</button></div>`:`<p class="note">${esc(t("net.waitHost"))}</p>`}`);
    }
  }
  /* ===== المهام المصغّرة ===== */
  function openTask(tk){
    const o=$("aOver"),type=ST[tk.k][3];task=tk;o.classList.remove("hide");o._h=null;o.dataset.ph="task";
    const done=()=>{L.send({k:"task",id:tk.k});task=null;o.classList.add("hide");A.Voice&&A.Voice.chime&&A.Voice.chime("tick")};
    const head=`<h2>${esc(t("amg.t."+type))}</h2><p class="sub">${esc(t("amg.h."+type))}</p>`,close=`<button class="main alt" id="tX" style="width:100%;margin-top:10px">${esc(t("amg.close"))}</button>`;
    if(type==="wires"){
      const C=["#d33b3b","#2f5fd8","#f0d13a","#e35fb4"],R=A.shuf([0,1,2,3]);let pick=null,ok=0;
      o.innerHTML=head+`<div class="wires"><div>${C.map((c,i)=>`<button class="wl" data-w="${i}" style="background:${c}"></button>`).join("")}</div><div>${R.map(i=>`<button class="wr" data-w="${i}" style="background:${C[i]}"></button>`).join("")}</div></div>`+close;
      o.onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.id==="tX"){task=null;o.classList.add("hide");return}
        if(b.classList.contains("wl")&&!b.disabled){o.querySelectorAll(".wl").forEach(x=>x.classList.remove("on"));b.classList.add("on");pick=+b.dataset.w}
        else if(b.classList.contains("wr")&&pick!=null&&!b.disabled){if(+b.dataset.w===pick){b.disabled=true;o.querySelector(`.wl[data-w="${pick}"]`).disabled=true;pick=null;if(++ok===4)setTimeout(done,250)}else{o.querySelectorAll(".wl").forEach(x=>x.classList.remove("on"));pick=null}}};
    }else if(type==="nums"){
      const N=A.shuf([...Array(8)].map((_,i)=>i+1));let want=1;
      o.innerHTML=head+`<div class="nums">${N.map(n=>`<button data-n="${n}">${n}</button>`).join("")}</div>`+close;
      o.onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.id==="tX"){task=null;o.classList.add("hide");return}
        if(+b.dataset.n===want){b.disabled=true;if(++want>8)setTimeout(done,200)}else{want=1;o.querySelectorAll(".nums button").forEach(x=>x.disabled=false)}};
    }else if(type==="hold"){
      o.innerHTML=head+`<div class="abar big"><i id="hP"></i></div><button class="main" id="hB" style="width:100%">${esc(t("amg.holdBtn"))}</button>`+close;
      let tm=0,v0=0;const b=o.querySelector("#hB"),bar=o.querySelector("#hP");
      const stop=()=>{clearInterval(tm);tm=0;v0=0;bar.style.width="0"};
      b.onpointerdown=e=>{e.preventDefault();clearInterval(tm);tm=setInterval(()=>{v0+=100/30;bar.style.width=v0+"%";if(v0>=100){clearInterval(tm);done()}},100)};
      b.onpointerup=b.onpointerleave=b.onpointercancel=stop;
      o.onclick=e=>{if(e.target.id==="tX"){stop();task=null;o.classList.add("hide")}};
    }else{
      o.innerHTML=head+`<input type="range" id="sw" min="0" max="100" value="0" class="swipe"><p class="note" id="swN"></p>`+close;
      const r=o.querySelector("#sw");let t0=0;
      r.oninput=()=>{if(!t0)t0=Date.now();if(+r.value>=100){const d=Date.now()-t0;t0=0;
        if(d<500){$("swN").textContent=t("amg.tooFast");r.value=0}else if(d>2500){$("swN").textContent=t("amg.tooSlow");r.value=0}else done()}};
      r.onchange=()=>{if(+r.value<100){r.value=0;t0=0}};
      o.onclick=e=>{if(e.target.id==="tX"){task=null;o.classList.add("hide")}};
    }
  }
  function onView(v){
    const first=!V||V.tp!==v.tp;
    if(!V||!cv||!document.body.contains(cv))build();
    V=v;
    if(first&&v.me>=0){me.x=v.pos[v.me][0];me.y=v.pos[v.me][1];me.tp=v.tp}
    if(v.ph!==lastPh){
      if(v.ph==="meet"||v.ph==="end")A.Voice&&A.Voice.chime&&A.Voice.chime("alert");
      if(v.ph==="meet"&&navigator.vibrate)navigator.vibrate([80,60,80]);
      lastPh=v.ph;meetSel=null;
      const o=$("aOver");if(o&&v.ph==="play"&&!task)o.onclick=null;
    }
    if(v.ph!=="play"){const o=$("aOver");if(o)o.onclick=overClick}
    hud();overlay();
    if(!loop)loop=requestAnimationFrame(frame);
  }
  function overClick(e){
    const b=e.target.closest("button");if(!b)return;const v=V;
    if(b.dataset.v!=null){meetSel=b.dataset.v==="skip"?"skip":+b.dataset.v;overlay()}
    else if(b.id==="aVote"&&meetSel!=null){L.send({k:"vote",v:meetSel})}
    else if(b.id==="aSend"){const i=$("aMsg");if(i&&i.value.trim()){L.send({k:"chat",m:i.value});i.value=""}}
    else if(b.id==="aAgain")L.send({k:"again"});
    else if(b.id==="aLobby")L.send({k:"lobby"});
  }
  function stopAll(){cancelAnimationFrame(loop);loop=0;V=null;task=null;joy=null;lastPh="";A.Voice&&A.Voice.keepAwake&&A.Voice.keepAwake(false)}
  A.initAmong=function(){
    L=A.Lobby({id:"amg",box:"amg",min:4,max:12,solo:[3,4,5,6,7,8,9],soloDef:5,
      start:l=>start(l),action:(p,a)=>act(p,a),msg:m=>{if(m.t==="v")onView(m.v)},
      stop:()=>{stopHost();stopAll()},change:()=>{},lang:()=>{if(V){build();onView(V)}},
      opts:()=>{const c=cfg(),sel=(id,vals,cur,lab)=>`<label class="mrow"><span>${esc(t(lab))}</span><select data-c="${id}">${vals.map(x=>`<option${x===cur?" selected":""}>${x}</option>`).join("")}</select></label>`;
        return sel("imp",[1,2,3],c.imp,"amg.cImp")+sel("cd",[15,25,35,45],c.cd,"amg.cCd")+sel("meet",[45,60,90,120],c.meet,"amg.cMeet")+sel("tasks",[3,4,5,6],c.tasks,"amg.cTasks")},
      optChange:e=>{const k=e.target.dataset.c;if(k){const c=cfg();c[k]=+e.target.value;A.store.set("amgCfg",c)}}});
    const P=L.play;
    P.addEventListener("click",e=>{
      const b=e.target.closest(".abtns button");if(!b||b.disabled||!V)return;
      const n=near();
      if(b.id==="aUse"&&n.task)openTask(n.task);
      else if(b.id==="aRep")L.send({k:"report"});
      else if(b.id==="aKill"&&n.kill!=null)L.send({k:"kill",v:n.kill});
      else if(b.id==="aEm")L.send({k:"emerg"});
    });
    /* عصا التحكم باللمس */
    const pt=e=>{const r=cv.getBoundingClientRect(),k=cv.width/r.width;return[(e.clientX-r.left)*k,(e.clientY-r.top)*k]};
    P.addEventListener("pointerdown",e=>{if(e.target.id!=="aCv")return;const[x,y]=pt(e);joy={id:e.pointerId,x0:x,y0:y,x,y};try{cv.setPointerCapture(e.pointerId)}catch(er){}});
    P.addEventListener("pointermove",e=>{if(joy&&e.pointerId===joy.id){const[x,y]=pt(e);joy.x=x;joy.y=y}});
    const up=e=>{if(joy&&e.pointerId===joy.id)joy=null};P.addEventListener("pointerup",up);P.addEventListener("pointercancel",up);
    document.addEventListener("keydown",e=>{if(V&&V.ph==="play"&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){keys[e.key.length===1?e.key.toLowerCase():e.key]=true;if(e.key.startsWith("Arrow"))e.preventDefault()}});
    document.addEventListener("keyup",e=>{keys[e.key.length===1?e.key.toLowerCase():e.key]=false});
    window.addEventListener("resize",size);
    A.backHooks.amg=()=>{if(task){task=null;$("aOver").classList.add("hide");return true}return L.back()};
    A.amgFromLink=()=>L.fromLink();
    A.amgWalk=walk;A.amgState=()=>S;A.amgST=ST;A.amgPath=(a,b,c,d)=>path(a,b,c,d);   // للاختبار
  };
})(window.App);
