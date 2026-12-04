/* صور الشخصيات المضغوطة (WebP) المحفوظة محليًا — تعمل بدون إنترنت */
(function(A){
  const CATS={history:"تاريخ وسياسة",science:"علوم",tech:"تقنية",sport:"رياضة",art:"فن وسينما",lit:"أدب",world:"شخصيات عالمية"};
  A.FIG_CATS=CATS;
  A.figures=A.lines(Data.figures||"").filter(p=>p.length>=3).map(p=>({k:p[0],n:p[1],c:p[2],l:p[3]||"",a:p[4]||"",f:p[5]||""}));
  const by={};A.figures.forEach(f=>by[f.n]=f);
  A.figureByName=n=>by[String(n).trim()]||null;
  A.figSrc=f=>`img/figs/${f.k}.webp`;
})(window.App);
