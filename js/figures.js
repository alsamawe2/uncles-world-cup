/* صور الشخصيات المضغوطة (WebP) المحفوظة محليًا — تعمل بدون إنترنت */
(function(A){
  A.FIG_CATS=["history","science","tech","sport","art","cinema","music","lit","world"];
  A.figures=A.lines(Data.figures||"").filter(p=>p.length>=3).map(p=>({k:p[0],ar:p[1],c:p[2],l:p[3]||"",a:p[4]||"",en:p[5]||p[1]}));
  /* أسماء إسبانية مختلفة عن الإنجليزية */
  const ES={"Napoleon":"Napoleón Bonaparte","Alexander the Great":"Alejandro Magno","Saladin":"Saladino","Harun al-Rashid":"Harún al-Rashid","Mehmed the Conqueror":"Mehmed II el Conquistador","Abraham Lincoln":"Abraham Lincoln","Mahatma Gandhi":"Mahatma Gandhi","Queen Victoria":"Reina Victoria","Julius Caesar":"Julio César","Vladimir Lenin":"Lenin","Faisal I of Iraq":"Faisal I de Irak","Isaac Newton":"Isaac Newton","Charles Darwin":"Charles Darwin","Galileo Galilei":"Galileo Galilei","Thomas Edison":"Thomas Edison","Louis Pasteur":"Louis Pasteur","Pelé":"Pelé","Diego Maradona":"Diego Maradona","Pope Francis":"Papa Francisco","Elizabeth II":"Isabel II","Diana, Princess of Wales":"Diana de Gales","Leonardo da Vinci":"Leonardo da Vinci","Pablo Picasso":"Pablo Picasso","Vincent van Gogh":"Vincent van Gogh","William Shakespeare":"William Shakespeare","Leo Tolstoy":"León Tolstói","Victor Hugo":"Victor Hugo","Agatha Christie":"Agatha Christie","Charlie Chaplin":"Charles Chaplin","Marilyn Monroe":"Marilyn Monroe","Angela Merkel":"Angela Merkel","Vladimir Putin":"Vladímir Putin","Johan Cruyff":"Johan Cruyff","Zlatan Ibrahimović":"Zlatan Ibrahimović","Muhammad Ali":"Muhammad Ali","Michael Phelps":"Michael Phelps","Stephen Hawking":"Stephen Hawking"};
  A.figName=f=>A.lang==="ar"?f.ar:A.lang==="es"?(ES[f.en]||f.en):f.en;
  /* فهرس (Map) مرة واحدة بدل بحث خطي عند كل استدعاء — لا N+1 */
  const IDX=new Map();
  A.figures.forEach(f=>{IDX.set(f.ar,f);IDX.set(f.en,f);if(ES[f.en])IDX.set(ES[f.en],f)});
  A.figureByName=n=>IDX.get(String(n).trim())||null;
  A.FIG_CATS=A.FIG_CATS.filter(c=>A.figures.some(f=>f.c===c));
  A.figSrc=f=>`img/figs/${f.k}.webp`;
})(window.App);
