/* من القائل + أكمل البيت */
(function(A){
  const {$}=A;
  const S=A.lines(Data.quotes).map(p=>({q:p[0],a:p[1]}));
  const V=A.lines(Data.verses).map(p=>{const h=p[0].split("*");return{a:h[0].trim(),b:h[1].trim(),w:p[1]}});
  const SW=S.concat(V.map(v=>({q:`«${v.a} … ${v.b}»`,a:v.w})));
  const sq=A.Seq("saidV2",SW.length),vq=A.Seq("verseV1",V.length);
  let mode="who",si=-1;
  const TXT={
    who:{tag:"من القائل؟",next:"اقتباس جديد",show:"اكشف القائل",sub:"يُعرض اقتباس أو بيت شعر، ومن يعرف قائله يجاوب."},
    verse:{tag:"أكمل البيت",next:"بيت جديد",show:"اكشف تكملة البيت",sub:"يُعرض صدر البيت، ومن يكمل عجزه يجاوب."}
  };
  function labels(){const t=TXT[mode];$("stag").textContent=t.tag;$("snext").textContent=t.next;$("sshow").textContent=t.show;$("ssub").textContent=t.sub}
  A.initSaid=function(){
    $("smodes").onclick=e=>{
      const b=e.target.closest(".chip");if(!b)return;
      mode=b.dataset.m;A.pressOnly($("smodes"),b);A.Score.off();si=-1;
      $("sq").textContent="اضغط الزر لبدء السؤال";A.show("sa",false);A.show("sshow",false);labels();
    };
    $("snext").onclick=()=>{
      A.Score.off();A.show("sa",false);A.show("sshow",true);
      if(mode==="who"){si=sq.next();$("sq").textContent=SW[si].q}
      else{si=vq.next();$("sq").textContent=`«${V[si].a} …»`}
    };
    $("sshow").onclick=()=>{
      if(si<0)return;
      $("sa").textContent=mode==="who"?SW[si].a:`«${V[si].b}» — ${V[si].w}`;
      A.show("sa",true);A.show("sshow",false);
      A.Score.on(mode==="who"?"من عرف القائل؟":"من أكمل البيت؟",1);
    };
  };
})(window.App);
