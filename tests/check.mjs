/* فحص ثابت سريع بلا متصفح: npm test */
import {readFileSync as rd,readdirSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
import vm from "node:vm";
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.error("✗",m)}};
const js=["js","js/games","data","data/lang"].flatMap(d=>readdirSync(d).filter(f=>f.endsWith(".js")).map(f=>d+"/"+f)).concat("sw.js");
for(const f of js)try{execFileSync(process.execPath,["--check",f],{stdio:"pipe"})}catch(e){ok(0,"syntax "+f+"\n"+e.stderr)}

const html=rd("index.html","utf8"),sw=rd("sw.js","utf8"),css=rd("css/style.css","utf8");
/* كل ما تحمّله الصفحة موجود، ومخزَّن للعب بلا إنترنت */
const core=[...sw.match(/CORE=\[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]);
const used=[...html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map(m=>m[1]).concat([...css.matchAll(/url\(\.\.\/([^)]+)\)/g)].map(m=>m[1]));
for(const f of core)ok(existsSync(f),"CORE missing file: "+f);
for(const f of used){ok(existsSync(f),"missing: "+f);ok(core.includes(f),"not in sw.js CORE: "+f)}
/* CSP */
const csp=html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
ok(!/127\.0\.0\.1|localhost|'unsafe-eval'/.test(csp),"CSP too loose");
ok(/script-src 'self'(;|$)/.test(csp),"script-src must be 'self' only");
ok(!/\son\w+=/.test(html.replace(/<svg[\s\S]*?<\/svg>/g,"")),"inline handler in index.html");

/* الترجمات: ثلاث لغات لكل مفتاح، وكل مفتاح مستعمل موجود، والمتغيرات {x} نفسها */
const T={},dummy=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>"":dummy,apply:()=>dummy,construct:()=>dummy,set:()=>true});
const src=js.filter(f=>f.startsWith("js/")).map(f=>rd(f,"utf8")).join("\n");
const add=(o,f)=>{for(const k in o){ok(!T[k],"duplicate key "+k+" in "+f);T[k]=o[k]}};
for(const f of js.filter(f=>f.startsWith("js/")&&!f.includes("vendor"))){
  const s=rd(f,"utf8");let i=-1;
  const re=f==="js/i18n.js"?/\bT\s*=\s*\{/g:/A\.addT\(\{/g;
  for(let m;(m=re.exec(s));){i=s.indexOf("{",m.index);let d=0,j=i,q="";for(;j<s.length;j++){const c=s[j];if(q){if(c==="\\")j++;else if(c===q)q=""}else if(c==='"'||c==="'"||c==="`")q=c;else if(c==="/"&&s[j+1]==="*")j=s.indexOf("*/",j)+1;else if(c==="/"&&s[j+1]==="/")j=s.indexOf("\n",j);else if(c==="{")d++;else if(c==="}"&&!--d)break}
    add(vm.runInNewContext("("+s.slice(i,j+1)+")"),f)}
}
ok(Object.keys(T).length>200,"i18n keys not found");
for(const [k,v] of Object.entries(T)){
  ok(Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==="string"&&x.trim()),"translation incomplete: "+k);
  const p=v.map(x=>[...new Set(String(x).match(/\{\w+\}/g)||[])].sort().join());ok(p[0]===p[1]&&p[0]===p[2],"placeholders differ: "+k);
}
for(const m of html.matchAll(/data-(?:i|aria|ph)="([\w.]+)"/g))ok(T[m[1]],"index.html uses unknown key "+m[1]);
for(const m of src.matchAll(/\b(?:A\.)?t\("([\w.]+)"[,)]/g))ok(T[m[1]],"code uses unknown key "+m[1]);

/* لا مفاتيح سرية */
for(const f of [...js,"index.html","package.json"])ok(!/sb_secret_|service_role|GOCSPX-|-----BEGIN|AIza[\w-]{30}|gh[pous]_\w{30}/.test(rd(f,"utf8").replace(/\/\*[\s\S]*?\*\//g,"")),"possible secret in "+f);
console.log(bad?`\n${bad} problem(s)`:`✓ ${js.length} files, ${Object.keys(T).length} translations, ${core.length} offline files`);
process.exit(bad?1:0);
