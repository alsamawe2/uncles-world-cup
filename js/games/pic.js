/* من الصورة: صور شخصيات عالمية محفوظة محليًا + صور المستخدم */
(function(A){
  const {$,esc}=A;
  const F=A.figures;
  let up=A.store.get("picsV1",[]),mode="world",cat="*",fq=null,uq=null;
  const newSeq=()=>{
    const idx=F.map((f,i)=>i).filter(i=>cat==="*"||F[i].c===cat);
    const s=A.Seq(null,idx.length);return{next:()=>idx[s.next()]};
  };
  const mkU=()=>uq=A.Seq(null,up.length);
  const saveU=()=>A.store.set("picsV1",up);
  function listUp(){
    $("plst").innerHTML=up.map((p,i)=>`<li><img alt="" src="${p.d}"><span>${esc(p.n)}</span><button data-r="${i}" aria-label="حذف">×</button></li>`).join("")
      ||'<li class="empty">لا توجد صور بعد.</li>';
  }
  function reset(msg){
    A.Score.off();A.show("pa",false);A.show("pshow",false);
    $("pimg").textContent=msg||"اضغط «صورة جديدة»";
  }
  /* تصغير صورة المستخدم وضغطها قبل حفظها */
  function compress(file){
    return new Promise((res,rej)=>{
      const r=new FileReader();
      r.onerror=rej;
      r.onload=()=>{
        const im=new Image();im.onerror=rej;
        im.onload=()=>{
          const k=Math.min(1,400/Math.max(im.width,im.height)),c=document.createElement("canvas");
          c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
          c.getContext("2d").drawImage(im,0,0,c.width,c.height);
          res(c.toDataURL("image/webp",.72).startsWith("data:image/webp")?c.toDataURL("image/webp",.72):c.toDataURL("image/jpeg",.7));
        };
        im.src=r.result;
      };
      r.readAsDataURL(file);
    });
  }
  A.initPic=function(){
    fq=newSeq();mkU();listUp();
    $("pcats").innerHTML=[["*","الكل"],...Object.entries(A.FIG_CATS)].map(([k,n],i)=>
      `<button class="chip" data-c="${k}" aria-pressed="${i===0}">${n}</button>`).join("");
    $("pcats").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;cat=b.dataset.c;A.pressOnly($("pcats"),b);fq=newSeq();reset()};
    $("psug").innerHTML=Data.names.split("،").map(x=>`<button class="chip" data-n="${esc(x)}">${esc(x)}</button>`).join("");
    $("psug").onclick=e=>{const b=e.target.closest(".chip");if(b)$("pname").value=b.dataset.n};
    $("pmodes").onclick=e=>{
      const b=e.target.closest(".chip");if(!b)return;
      mode=b.dataset.m;A.pressOnly($("pmodes"),b);
      A.show("pmine",mode==="mine");A.show("pcats",mode==="world");reset();
    };
    $("pnext").onclick=()=>{
      reset();
      if(mode==="world"){
        const i=fq.next();if(i<0||i==null){reset("لا توجد صور في هذا التصنيف");return}
        const f=F[i];
        $("pimg").innerHTML=`<img alt="" src="${A.figSrc(f)}" onerror="this.replaceWith(document.createTextNode('تعذّر تحميل الصورة'))">`;
        $("pa").textContent=f.n;A.show("pshow",true);return;
      }
      if(!up.length){$("pimg").textContent="أضف صورك أولًا من الأسفل";return}
      const k=uq.next();$("pimg").innerHTML=`<img alt="" src="${up[k].d}">`;
      $("pa").textContent=up[k].n;A.show("pshow",true);
    };
    $("pshow").onclick=()=>{A.show("pa",true);A.show("pshow",false);A.Score.on("من عرف صاحب الصورة؟",1)};
    $("pfile").onchange=async function(){
      const fs=[...(this.files||[])];if(!fs.length)return;
      const nm=$("pname").value.trim();let ok=0,bad=0;$("pwarn").textContent="جارٍ المعالجة...";
      for(const f of fs){
        try{
          const d=await compress(f);
          const n=(fs.length===1&&nm)?nm:(f.name.replace(/\.[^.]+$/,"").replace(/[_\-]+/g," ").trim()||"بدون اسم");
          up.push({n,d});if(saveU())ok++;else{up.pop();bad++}
        }catch(e){bad++}
      }
      this.value="";$("pname").value="";mkU();listUp();
      $("pwarn").textContent=`تمت إضافة ${ok} صورة`+(bad?` (تعذّر ${bad})`:"");
    };
    $("plst").onclick=e=>{const b=e.target.closest("button");if(!b)return;up.splice(+b.dataset.r,1);saveU();mkU();listUp()};
    // حقوق الصور
    $("credits").innerHTML=F.map(f=>`<li>${esc(f.n)} — ${esc(f.a||"ويكيميديا")} (${esc(f.l)})</li>`).join("");
  };
})(window.App);
