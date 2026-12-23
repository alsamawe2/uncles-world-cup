/* بديل وهمي لـ supabase-js في الاختبار: لاعبان صديقان وكلان، بلا أي اتصال بالخادم الحقيقي */
(function(){
  const now=()=>new Date().toISOString(),me=localStorage.getItem("fakeUser")||"u1";
  const DB={profiles:[{id:"u1",pid:"AAAAAA",name:"علي",avatar:null,last_seen:now()},{id:"u2",pid:"BBBBBB",name:"محمد",avatar:null,last_seen:now()}],
    friendships:[{a:"u1",b:"u2",status:"accepted"}],clans:[{id:"c1",name:"العمام",code:"CCCCCC",owner:"u1",clan_members:[{user_id:"u1",joined_at:now()},{user_id:"u2",joined_at:now()}]}],invites:[],progress:JSON.parse(localStorage.getItem("fakeProg")||"[]")};
  const F=window.fakeSb={sent:[],live:{},rpc:[],me,board:[{user_id:"u1",cur:true,xp:120,plays:4,wins:2},{user_id:"u2",cur:true,xp:300,plays:7,wins:4},{user_id:"u1",cur:false,xp:500,plays:9,wins:8}]};
  const q=t=>{const p=Promise.resolve({data:DB[t],error:null});for(const k of ["select","gt","neq","eq","order","limit","update"])p[k]=()=>p;p.upsert=r=>{F.saved=r;return Promise.resolve({error:null})};p.insert=r=>{F.sent.push(...[].concat(r));return Promise.resolve({error:F.fail?{message:F.fail}:null})};return p};
  const ch={on:(e,o,f)=>{F.live[o.table]=f;return ch},subscribe:()=>ch};
  window.supabase={createClient:()=>({from:q,rpc:(n,a)=>{F.rpc.push(n);if(n==="add_result")F.res=a;return Promise.resolve({data:n==="board"?F.board:null,error:null})},channel:()=>ch,removeChannel(){},
    auth:{onAuthStateChange:f=>f("INITIAL",{user:{id:me}}),getSession:()=>Promise.resolve({data:{session:{user:{id:me}}}}),signOut:()=>Promise.resolve({})}})};
})();
