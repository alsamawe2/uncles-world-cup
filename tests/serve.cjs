/* خادم محلي للاختبار: ملفات المشروع + خادم وسيط PeerJS محلي. يضيف localhost للـ CSP أثناء الاختبار فقط */
const http=require("http"),fs=require("fs"),path=require("path");
const TYPES={".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".woff2":"font/woff2",".webmanifest":"application/json",".mp3":"audio/mpeg"};
module.exports=(root,peerPort)=>new Promise(ok=>{
  if(peerPort)require("peer").PeerServer({port:peerPort,host:"127.0.0.1",path:"/"});
  const out={ver:""};   // out.ver: يحاكي نشر نسخة جديدة
  const s=http.createServer((q,r)=>{
    const p=decodeURIComponent(q.url.split("?")[0]),f=path.join(root,p.endsWith("/")?p+"index.html":p);
    if(!f.startsWith(path.resolve(root))||!fs.existsSync(f)){r.writeHead(404);r.end();return}
    let b=fs.readFileSync(f);
    if(out.ver&&f.endsWith("sw.js"))b=String(b).replace(/V="uncles-\w+"/,`V="uncles-${out.ver}"`);
    if(out.ver&&f.endsWith("index.html"))b=String(b).replace("<html",`<html data-v="${out.ver}"`);
    if(f.endsWith("index.html"))b=String(b).replace("connect-src 'self'",`connect-src 'self' http://127.0.0.1:${peerPort} ws://127.0.0.1:${peerPort}`);
    r.writeHead(200,{"content-type":TYPES[path.extname(f)]||"application/octet-stream","cache-control":"no-store"});r.end(b);
  }).listen(0,"127.0.0.1",()=>{out.url=`http://127.0.0.1:${s.address().port}/`;ok(out)});
});
