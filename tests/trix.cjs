/* محاكاة التركس: قوانين اللعب ومجموع النقاط، وقوة الروبوت مقابل لاعبين عشوائيين */
const {chromium}=require("playwright"),serve=require("./serve.cjs"),path=require("path");
(async()=>{
  const srv=await serve(path.join(__dirname,"..")),b=await chromium.launch(),p=await b.newPage();await p.goto(srv.url);
  const r=await p.evaluate(()=>{
    const T=App.trx,SUM=[-75,-100,-130,-195,500],o={bad:[],deals:0,matches:0,botWins:0,games:[0,0,0,0,0],bot:0,rnd:0};App.tarFast=true;
    for(let m=0;m<80;m++){
      const S=T.init(["a","b","c","d"],m%2?5:2);let g=0;
      while(g++<9000){
        if(S.show){T.collect();continue}
        if(S.over){
          o.deals++;o.games[S.over.g]++;const x=S.over.pts;
          if(x.reduce((a,c)=>a+c,0)!==SUM[S.over.g])o.bad.push("sum "+S.over.g+" "+x);
          if(S.over.match){o.matches++;if(S.round!==S.per*4)o.bad.push("deals "+S.round);if(S.used.some(u=>new Set(u).size!==S.per))o.bad.push("used");
            const mx=Math.max(...S.scores);if(S.scores[0]===mx||S.scores[2]===mx)o.botWins++;o.bot+=S.scores[0]+S.scores[2];o.rnd+=S.scores[1]+S.scores[3];break}
          T.deal();continue;
        }
        const i=S.turn,h=S.hands[i];let a=T.bot();
        if(S.phase==="pick"){if(S.used[i].length&&T.move({k:"pick",g:S.used[i][0]}))o.bad.push("reused game")}
        else{
          const l=T.legal(h,S.game,S.trick,S.board);
          const x=h.find(c=>!l.includes(c));if(x!=null&&T.move({k:"play",c:x}))o.bad.push("illegal accepted");
          if(l.length&&T.move({k:"pass"}))o.bad.push("pass accepted");
          if(i%2&&l.length)a={k:"play",c:App.pick(l)};
        }
        if(!T.move(a)){o.bad.push("bot illegal "+JSON.stringify(a));break}
      }
      if(g>=9000)o.bad.push("stuck");
    }
    T.drop();return o;
  });
  console.log(JSON.stringify(r));
  const ok=!r.bad.length&&r.matches===80&&r.botWins>=64&&r.bot>r.rnd;
  console.log(ok?"✓ trix rules and bot":"✗ trix");await b.close();process.exit(ok?0:1);
})().catch(e=>{console.error(e);process.exit(1)});
