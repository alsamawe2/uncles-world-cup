/* برّه السالفة */
(function(A){
  const {$,esc,rnd,shuf}=A;
  const T={};A.lines(Data.topics).forEach(p=>T[p[0]]=p[1].split("،"));
  const st={n:8,o:1,deck:[],i:0,confirm:0,topic:"",cat:""};

  function cfg(){
    $("fset").innerHTML=[["n","عدد اللاعبين",""],["o","عدد من هم برّه السالفة","m"]].map(([k,t,cls])=>
      `<div class="mrow ${cls}"><span>${t}</span><span class="step"><button data-k="${k}" data-d="-1" aria-label="نقص">−</button><b>${st[k]}</b><button data-k="${k}" data-d="1" aria-label="زد">+</button></span></div>`).join("");
  }
  function card(rev){
    const box=$("fplay"),p=st.deck[st.i];
    if(st.i>=st.deck.length){
      box.innerHTML='<div class="pass"><h2>تم التوزيع</h2><p>ابدأوا النقاش: كل واحد يلمّح للموضوع ثم يصوّتون على برّه السالفة.</p></div><div class="row"><button class="main alt" id="fall">كشف الموضوع ومن برّه السالفة (للمنظّم)</button><button class="main" id="fagain">لعبة جديدة</button></div><div id="fallbox"></div>';
      return;
    }
    if(!rev){
      box.innerHTML=`<div class="pass"><p>مرّر الجهاز إلى</p><h2>${esc(p.n)}</h2><p>${st.i+1} من ${st.deck.length}</p></div><button class="main" id="fgo">اكشف بطاقتي</button>`;
      return;
    }
    const body=p.o
      ?`<div class="role m"><h2>أنت برّه السالفة</h2><p>${$("fhint").checked?"نوع الموضوع: "+esc(st.cat):"حاول تعرف الموضوع من كلامهم"}</p></div>`
      :`<div class="role c"><p>الموضوع</p><h2>${esc(st.topic)}</h2></div>`;
    box.innerHTML=body+`<button class="main" id="fhid">${st.i+1<st.deck.length?"أخفِ البطاقة والتالي":"أخفِ البطاقة وأنهِ"}</button>`;
  }
  A.initSalfa=function(){
    $("fcat").innerHTML='<option value="*">عشوائي</option>'+Object.keys(T).map(k=>`<option>${esc(k)}</option>`).join("");
    cfg();
    $("fset").onclick=e=>{
      const b=e.target.closest("button");if(!b)return;
      const d=+b.dataset.d;
      if(b.dataset.k==="n")st.n=Math.max(3,Math.min(40,st.n+d));else st.o+=d;
      st.o=Math.max(1,Math.min(st.n-1,st.o));cfg();
    };
    $("fdeal").onclick=()=>{
      const names=$("fnames").value.split("\n").map(t=>t.trim()).filter(Boolean),ks=Object.keys(T);
      let c=$("fcat").value;if(c==="*"||!T[c])c=A.pick(ks);
      st.cat=c;st.topic=A.pick(T[c]);
      const out=new Set(shuf([...Array(st.n).keys()]).slice(0,st.o));
      st.deck=[...Array(st.n).keys()].map(k=>({n:names[k]||"لاعب "+(k+1),o:out.has(k)}));
      st.i=0;st.confirm=0;A.show("fcfg",false);A.show("fplay",true);card(false);
    };
    $("fplay").onclick=e=>{
      const b=e.target.closest("button");if(!b)return;
      if(b.id==="fgo")card(true);
      else if(b.id==="fhid"){st.i++;card(false)}
      else if(b.id==="fagain"){st.deck=[];st.i=0;A.show("fplay",false);A.show("fcfg",true)}
      else if(b.id==="fall"){
        if(st.confirm===0){st.confirm=1;b.textContent="اضغط مرة ثانية للتأكيد"}
        else if(st.confirm===1){
          st.confirm=2;b.textContent="إخفاء";
          $("fallbox").innerHTML=`<div class="pass"><p>الموضوع (${esc(st.cat)})</p><h2>${esc(st.topic)}</h2></div><ol class="mall">${st.deck.filter(p=>p.o).map(p=>`<li class="mrow m"><span>برّه السالفة</span><b>${esc(p.n)}</b></li>`).join("")}</ol>`;
        }else{st.confirm=0;b.textContent="كشف الموضوع ومن برّه السالفة (للمنظّم)";$("fallbox").innerHTML=""}
      }
    };
  };
})(window.App);
