/* يجهّز مجلد النشر www: ملفات الموقع فقط، ويختم رقم النسخة في sw.js و index.html.
   بصمة النسخة من محتوى الملفات نفسها، فتتغير فقط عندما يتغير شيء فعلًا. */
import {rmSync,mkdirSync,cpSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";
const FILES=["index.html","privacy.html","manifest.webmanifest","sw.js","icon-192.png","icon-512.png","css","fonts","js","data","img","audio"],OUT="www";
rmSync(OUT,{recursive:true,force:true});mkdirSync(OUT);
for(const f of FILES)cpSync(f,join(OUT,f),{recursive:true});
const h=createHash("sha256");
(function walk(d){for(const e of readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){const p=join(d,e.name);e.isDirectory()?walk(p):h.update(p).update(readFileSync(p))}})(OUT);
const id=h.digest("hex").slice(0,8),ver=JSON.parse(readFileSync("package.json","utf8")).version;
const stamp=(f,a,b)=>{const p=join(OUT,f),s=readFileSync(p,"utf8");if(!s.includes(a))throw new Error(f+": "+a);writeFileSync(p,s.replace(a,b))};
stamp("sw.js",'"uncles-dev"',`"uncles-${id}"`);
stamp("index.html",'id="ver" dir="ltr">dev<',`id="ver" dir="ltr">v${ver} · ${id}<`);
console.log("www",ver,id);
