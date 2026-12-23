/* محاكاة الطرنيب: قوانين اللعب والنقاط، وقوة الروبوت مقابل لاعب عشوائي */
const {chromium}=require("playwright"),serve=require("./serve.cjs"),path=require("path");
(async()=>{
  const srv=await serve(path.join(__dirname,"..")),b=await chromium.launch(),p=await b.newPage();await p.goto(srv.url);
  const r=await p.evaluate(()=>{
    const T=App.tar,out={bad:[],deals:0,made:0,bids:{},redeal:0,botWins:0,matches:0};App.tarFast=true;
    const su=App.suitOf;
    for(let m=0;m<60;m++){
      const S=T.init(["a","b","c","d"]);let guard=0;
      while(guard++<9000){
        if(S.show){T.collect();continue}
        if(S.over){
          out.deals++;out.bids[S.over.bid]=(out.bids[S.over.bid]||0)+1;if(S.over.ok)out.made++;
          if(S.won[0]+S.won[1]!==13)out.bad.push("tricks");if(S.over.ok!==(S.won[S.over.who%2]>=S.over.bid))out.bad.push("score");
          if(S.over.match!=null){out.matches++;if(S.over.match===0)out.botWins++;break}
          T.deal();continue;
        }
        const i=S.turn;let a=T.bot();
        /* الفريق الثاني يلعب ورقًا قانونيًا عشوائيًا */
        if(i%2===1&&S.phase==="play"){const l=T.legal(S.hands[i],S.trick.length?su(S.trick[0].c):null);a={k:"play",c:App.pick(l)}}
        if(S.phase==="play"){
          const led=S.trick.length?su(S.trick[0].c):null,h=S.hands[i];
          if(led!=null&&h.some(c=>su(c)===led)){const x=h.find(c=>su(c)!==led);if(x!=null&&T.move({k:"play",c:x}))out.bad.push("revoke allowed")}
          if(T.move({k:"play",c:S.hands[(i+1)%4][0]}))out.bad.push("foreign card");
        }else if(S.phase==="bid"&&S.high&&T.move({k:"bid",n:S.high.n}))out.bad.push("low bid");
        const rd=S.round;if(!T.move(a)){out.bad.push("bot illegal "+JSON.stringify(a));break}
        if(S.round!==rd)out.redeal++;
      }
      if(guard>=9000)out.bad.push("stuck");
    }
    T.drop();return out;
  });
  console.log(JSON.stringify(r));
  const ok=!r.bad.length&&r.matches===60&&r.botWins>=50&&r.made/r.deals>.4;
  console.log(ok?"✓ tarneeb rules and bot":"✗ tarneeb");await b.close();process.exit(ok?0:1);
})().catch(e=>{console.error(e);process.exit(1)});
