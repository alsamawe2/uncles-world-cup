/* أدوات مشتركة */
window.App=window.App||{};
(function(A){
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
    return{next(){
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
})(window.App);
