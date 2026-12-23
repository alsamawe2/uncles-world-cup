/* أدوات مشتركة */
window.App=window.App||{};
(function(A){
  const CAP=window.Capacitor;
  A.native=!!(CAP&&CAP.isNativePlatform&&CAP.isNativePlatform());   // داخل تطبيق أندرويد
  /* رابط الدعوات: داخل التطبيق العنوان هو https://localhost فلا يصلح للمشاركة، فنستعمل رابط الموقع */
  A.SITE="https://alsamawe2.github.io/uncles-world-cup/";
  A.siteUrl=()=>A.native?A.SITE:location.origin+location.pathname;
  A.backHooks={};   // رجوع خطوة لكل لعبة (يملؤها كل ملف لعبة)
  A.$=id=>document.getElementById(id);
  A.esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  /* رقم عشوائي آمن بدون انحياز */
  A.rnd=k=>{const a=new Uint32Array(1),lim=Math.floor(4294967296/k)*k;let x;do{crypto.getRandomValues(a);x=a[0]}while(x>=lim);return x%k};
  A.shuf=a=>{for(let i=a.length-1;i>0;i--){const j=A.rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
  A.pick=a=>a[A.rnd(a.length)];
  /* تخزين محلي آمن */
  A.store={
    get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
    set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
  };
  /* "نصوص → مصفوفة": سطر لكل عنصر والحقول مفصولة بـ | */
  A.lines=t=>t.trim().split("\n").map(l=>l.split("|"));
  /* ترتيب عشوائي بدون تكرار حتى تنتهي الدورة، مع حفظ المستخدم في التخزين المحلي */
  A.Seq=function(key,n){
    let used={},ord=[];
    if(key)(A.store.get(key,[])).forEach(i=>used[i]=1);
    const mk=()=>{ord=[...Array(n).keys()];A.shuf(ord)};
    mk();
    return{peek(){const p=ord.filter(i=>!used[i]);return p.length?p[0]:ord[0]},next(){
      if(!n)return -1;
      let p=ord.filter(i=>!used[i]);
      if(!p.length){used={};mk();p=ord.slice()}
      const i=p[0];used[i]=1;
      if(key)A.store.set(key,Object.keys(used));
      return i}}
  };
  /* تبديل أزرار الاختيار (chips) */
  A.pressOnly=(box,btn)=>[].forEach.call(box.children,c=>c.setAttribute("aria-pressed",c===btn));
  A.show=(id,on=true)=>A.$(id).classList.toggle("hide",!on);
  A.sleep=ms=>new Promise(r=>setTimeout(r,ms));
  /* Pagination: يعرض أول 20 عنصرًا فقط مع زر «المزيد» (LIMIT 20) */
  A.paged=function(el,items,render,size=20,more="＋"){
    let n=size;const li=/^(UL|OL)$/.test(el.tagName),tag=li?"li":"button";
    const draw=()=>{
      el.innerHTML=items.slice(0,n).map(render).join("")+
        (items.length>n?`<${tag} class="chip morebtn" data-more="1">${more} (${items.length-n})</${tag}>`:"");
    };
    if(!el._pg){el._pg=1;el.addEventListener("click",e=>{if(e.target.closest("[data-more]")){e.stopPropagation();n+=size;draw()}},true)}
    draw();
  };
  /* صورة بتحميل كسول + هيكل عظمي (skeleton) حتى تكتمل */
  A.img=(src,cls="",alt="")=>`<img class="${cls} skel" loading="lazy" decoding="async" width="256" height="256" alt="${A.esc(alt)}" src="${A.esc(src)}">`;
  document.addEventListener("load",e=>{const i=e.target;if(i&&i.tagName==="IMG")i.classList.remove("skel")},true);   // بدون onload مضمّن (متوافق مع CSP)
  /* تحميل مكتبة عند الحاجة، مرة واحدة */
  const LIBS={};
  A.script=src=>LIBS[src]||(LIBS[src]=new Promise((ok,no)=>{
    const s=document.createElement("script");s.src=src;
    s.onload=()=>ok();s.onerror=()=>{delete LIBS[src];s.remove();no(new Error("lib"))};document.head.appendChild(s);
  }));
  A.ico=n=>`<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
})(window.App);
