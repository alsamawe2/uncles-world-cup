/* «كيف نلعب»: شرح مختصر لكل لعبة — سطر لكل خطوة [عربي, English, Español] */
(function(A){
  const {esc}=A;
  A.addT({"help.h":["كيف نلعب","How to play","Cómo se juega"]});
  const H={
    quiz:[["اختاروا تصنيفًا أو «الكل»، واضغطوا «سؤال جديد».","Pick a category or “All”, then tap “New question”.","Elijan una categoría o «Todas» y toquen «Nueva pregunta»."],
      ["«مقدّم»: واحد يقرأ والبقية يجاوبون، وبعدها يكشف الجواب.","“Quizmaster”: one person reads, the rest answer, then reveal.","«Presentador»: uno lee, los demás responden y luego se revela."],
      ["«اختيارات ووقت»: أربع خيارات و20 ثانية.","“Choices & timer”: four options and 20 seconds.","«Opciones y tiempo»: cuatro opciones y 20 segundos."],
      ["أضيفوا أسماءكم تحت، واختاروا من أجاب. السهل نقطة، والمتوسط نقطتان، والصعب 3.","Add your names below and pick who got it. Easy 1, medium 2, hard 3 points.","Añadan sus nombres abajo y elijan quién acertó. Fácil 1, media 2, difícil 3."]],
    guess:[["«تلميحات»: يظهر تلميح واحد كل مرة. كلما خمّنتم أبكر زادت النقاط.","“Clues”: one clue at a time. Guess earlier for more points.","«Pistas»: una pista cada vez. Cuanto antes acierten, más puntos."],
      ["«20 سؤال»: لاعب يفكر بشخصية ويكتب اسمها سرًّا.","“20 Questions”: one player secretly enters a character.","«20 preguntas»: un jugador escribe un personaje en secreto."],
      ["البقية يسألون أسئلة جوابها نعم أو لا أو ربما، حتى 20 سؤالًا.","Others ask up to 20 yes / no / maybe questions.","Los demás hacen hasta 20 preguntas de sí, no o quizá."]],
    said:[["«من القائل»: اقرؤوا العبارة أو البيت وخمّنوا صاحبه.","“Who said it”: read the line and guess who said it.","«¿Quién lo dijo?»: lean la frase y adivinen el autor."],
      ["«أكمل البيت»: يظهر الشطر الأول، وعليكم الشطر الثاني.","“Finish the verse”: you see the first half, recite the second.","«Completa el verso»: ven la primera mitad y dicen la segunda."],
      ["اكشفوا الجواب واختاروا من أجاب لينال نقطة.","Reveal, then pick who answered to give a point.","Revelen y elijan quién acertó para darle un punto."]],
    pic:[["تظهر صورة شخصية مشهورة، وأول من يعرفها يأخذ نقطة.","A famous person's picture appears; first to name them scores.","Aparece la foto de un famoso; quien lo reconozca primero gana un punto."],
      ["«صوري»: أضيفوا صور أقاربكم وأصدقائكم. تبقى على جهازكم فقط.","“My pictures”: add photos of friends and family. They stay on your device.","«Mis fotos»: añadan fotos de amigos y familia. Se quedan en su dispositivo."]],
    salfa:[["مرّروا الموبايل: كل لاعب يشوف السالفة، إلا «برّه السالفة».","Pass the phone: everyone sees the topic except the outsider.","Pasen el móvil: todos ven el tema menos el infiltrado."],
      ["اسألوا بعضكم أسئلة عن السالفة بدون ما تفضحوها.","Ask each other about the topic without giving it away.","Háganse preguntas sobre el tema sin delatarlo."],
      ["صوّتوا على من تشكون به. وإذا انكشف، له فرصة يخمّن السالفة.","Vote on who you suspect. If caught, they may guess the topic.","Voten al sospechoso. Si lo descubren, puede adivinar el tema."]],
    mafia:[["وزّعوا البطاقات بالسر: مافيا ضد أهل المدينة. ومرّروا الموبايل بترتيب الأسماء، أو العبوا بغرفة وكل واحد من جهازه.","Deal secret cards: mafia vs town. Pass the phone in name order, or use a room with one phone each.","Repartan cartas secretas: mafia contra pueblo. Pasen el móvil en orden o usen una sala."],
      ["بالليل الكل يغمض، والمذيع ينادي كل دور ليختار.","At night everyone closes their eyes and the announcer calls each role.","De noche todos cierran los ojos y el presentador llama a cada rol."],
      ["بالنهار تناقشوا وصوّتوا على إخراج واحد. التعادل لا يُخرج أحدًا.","By day, discuss and vote someone out. A tie removes nobody.","De día debatan y voten para expulsar. Un empate no expulsa a nadie."],
      ["تفوز المدينة إذا خرجت كل المافيا، وتفوز المافيا إذا تساوى عددهم مع البقية.","Town wins when all mafia are out; mafia wins when they equal the rest.","El pueblo gana si no queda mafia; la mafia gana si iguala al resto."],
      ["المهرّج يفوز وحده إذا صوّتّم على إخراجه.","The Jester wins alone if you vote them out.","El Bufón gana solo si lo expulsan por votación."]],
    qz:[["نفس السؤال يظهر على كل الأجهزة، وكل واحد يجاوب من موبايله.","Everyone sees the same question and answers on their own phone.","Todos ven la misma pregunta y responden en su móvil."],
      ["النقاط حسب الصعوبة (100 إلى 300)، ومكافأة سرعة حتى 100.","Points depend on difficulty (100–300) plus up to 100 for speed.","Los puntos dependen de la dificultad (100–300) más hasta 100 por rapidez."]],
    azm:[["اسحب على الشاشة للمشي. خذ مكوّنًا من محل وحطه بالقدر قبل ما يخلص الوقت.","Drag to walk. Take an ingredient from a shop to the pot before time runs out.","Arrastra para caminar. Lleva ingredientes de las tiendas a la olla antes de que acabe el tiempo."],
      ["بينكم طفيلي يرشّ الملح ويطفّي الكهرباء.","A gate-crasher among you salts the pot and cuts the power.","Un colado sala la olla y corta la luz."],
      ["كل رشّة ملح تترك أثرًا: أسماء من كانوا يمّ القدر.","Every salting leaves a trail: who was near the pot.","Cada vez que salan queda un rastro: quién estaba cerca."],
      ["اجمعوا المجلس وصوّتوا على من تشكون به ليروح لبيته.","Call the majlis and vote to send a suspect home.","Convoquen la asamblea y voten para mandar a casa a un sospechoso."]],
    dom:[["حط حجرًا يطابق أحد طرفي السلسلة. الأحجار الممكنة لونها أخضر.","Play a tile that matches either end. Playable tiles are outlined green.","Juega una ficha que coincida con un extremo. Las jugables van en verde."],
      ["إذا ما عندك حجر مناسب اسحب، وإذا خلص المخزون مرّر.","No match? Draw. If the stock is empty, pass.","¿No tienes? Roba. Si no quedan, pasa."],
      ["أول من يخلص أحجاره يأخذ مجموع نقاط البقية. والفائز من يوصل للهدف أولًا.","First to go out scores everyone else's pips. First to the target wins.","Quien se queda sin fichas suma los puntos de los demás. Gana el primero en llegar a la meta."]],
    trx:[["4 لاعبين وكل واحد لنفسه، 13 ورقة لكل لاعب. المباراة ممالك: صاحب المملكة يختار لعبة ما لعبها قبل ويبدأ. أول مملكة لصاحب سبعة الكبة.","4 players, everyone for themselves, 13 cards each. The match is played in kingdoms: the owner picks a game they have not used yet and leads. The holder of the 7 of hearts owns the first kingdom.","4 jugadores, cada uno por su cuenta, 13 cartas cada uno. Se juega por reinos: el dueño elige un juego que no haya usado y sale primero. El primer reino es de quien tenga el 7 de corazones."],
      ["بأول أربع ألعاب لازم تلعب من نفس الشكل إذا عندك، وأعلى ورقة منه تاخذ اللمّة. ماكو طرنيب.","In the first four games you must follow suit if you can; the highest card of that suit takes the trick. There is no trump.","En los cuatro primeros juegos hay que seguir el palo si se puede; la carta más alta de ese palo gana la baza. No hay triunfo."],
      ["شيخ الكبة: اللي ياخذه ينقص 75، وما تگدر تبدي بالكبة إلا إذا ما عندك غيرها. البنات: كل بنت −25. الديناري: كل ورقة −10. اللطوش: كل لمّة −15.","King of Hearts: taking it costs 75, and you can't lead hearts unless you have nothing else. Queens: −25 each. Diamonds: −10 each. Tricks: −15 each.","Rey de corazones: quien se lo lleva pierde 75, y no se puede salir con corazones salvo que no haya otra cosa. Reinas: −25 cada una. Diamantes: −10 cada uno. Bazas: −15 cada una."],
      ["التركس: الولد يفتح شكله، وبعده تلعب الورقة اللي فوقه أو جواه مباشرة. إذا ما عندك ورقة تنلعب، تصير باص تلقائيًا. الترتيب: 200 ثم 150 ثم 100 ثم 50.","Trix: a jack opens its suit, then you add the next card up or down. With no playable card you pass automatically. Finishing order scores 200, 150, 100, 50.","Trix: la jota abre su palo y luego se añade la carta siguiente hacia arriba o abajo. Si no puedes jugar, pasas automáticamente. Según el orden de salida: 200, 150, 100 y 50."],
      ["بنهاية الممالك، صاحب أعلى مجموع يفوز. تگدر تختار مباراة قصيرة أو كاملة من 20 جولة.","After all kingdoms, the highest total wins. Choose a short match or the full 20 deals.","Al terminar los reinos gana el total más alto. Puedes elegir partida corta o completa de 20 rondas."]],
    tar:[["4 لاعبين: أنت وشريكك قبالك ضد الاثنين الباقين. لكل لاعب 13 ورقة، والآص أعلى ورقة.","4 players: you and the player facing you against the other two. 13 cards each, ace is high.","4 jugadores: tú y quien está enfrente contra los otros dos. 13 cartas cada uno, el as es la más alta."],
      ["المزايدة: كل واحد يطلب عدد لمّات من 7 إلى 13 أعلى من الطلب قبله، أو يقول «باص» ويطلع منها.","Bidding: each player bids 7–13 tricks, higher than the last bid, or passes and drops out.","Apuestas: cada uno apuesta de 7 a 13 bazas, más que la anterior, o pasa y queda fuera."],
      ["صاحب أعلى طلب يختار الطرنيب ويلعب أول ورقة.","The highest bidder chooses trump and leads the first card.","Quien más apuesta elige el triunfo y sale primero."],
      ["لازم تلعب من نفس الشكل إذا عندك. وإذا ما عندك، تگدر تقطع بالطرنيب أو ترمي أي ورقة.","Follow suit if you can. If not, trump it or throw any card.","Sigue el palo si puedes. Si no, usa el triunfo o tira cualquiera."],
      ["نجح الطلب: ينحسب لفريقه كل اللمّات اللي أخذها. فشل: ينقص منه الطلب، والفريق الثاني ياخذ نقاط لمّاته.","Bid made: the team scores every trick it took. Failed: it loses the bid and the other team scores its own tricks.","Si cumple, el equipo suma sus bazas. Si falla, pierde la apuesta y el rival suma las suyas."],
      ["أول فريق يوصل للهدف (31 أو 41 أو 61) يفوز بالمباراة.","First team to the target (31, 41 or 61) wins the match.","Gana el primer equipo que llega a la meta (31, 41 o 61)."]],
    kon:[["بدورك اسحب ورقة من الكومة أو خذ المرمية، وبعدها ارمِ ورقة.","On your turn draw from the deck or take the discard, then discard one.","En tu turno roba del mazo o toma el descarte, y luego descarta una."],
      ["كوّن مجموعات: 3 أو 4 أوراق بنفس الرقم، أو سلسلة متتالية بنفس الشكل.","Make sets of 3–4 equal ranks, or runs in the same suit.","Forma grupos de 3–4 iguales o escaleras del mismo palo."],
      ["أول نزول لازم مجموعه 51 أو أكثر. وبعده تگدر تركّب على مجموعات البقية.","Your first meld must total 51+. After that you can add to any meld.","La primera bajada debe sumar 51 o más. Después puedes añadir a cualquier grupo."],
      ["إذا أخذت الورقة المرمية لازم تستخدمها بنفس الدور.","If you take the discard you must use it that same turn.","Si tomas el descarte debes usarlo en ese turno."],
      ["أول من يخلص ورقه يفوز، والبقية تنحسب عليهم قيمة أوراقهم. الأقل نقاطًا أفضل.","First to empty their hand wins; the rest score their cards. Fewer points is better.","Gana quien se queda sin cartas; el resto suma las suyas. Menos puntos es mejor."]]
  };
  A.hasHelp=id=>!!H[id];
  A.help=id=>{
    if(!H[id])return;
    const i=["ar","en","es"].indexOf(A.lang);
    A.sheet(A.t("help.h")+": "+A.t("tab."+id),`<ol class="helpl">${H[id].map(r=>`<li>${esc(r[i])}</li>`).join("")}</ol>`);
  };
})(window.App);
