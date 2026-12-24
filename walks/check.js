// node walks/check.js: every stop exists, loads the signpost, has a preview, and carries the title the front page gives it.
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
global.window={};global.location={hash:'',pathname:''};global.history={};
require('./trail.js');
const front=fs.readFileSync(path.join(root,'index.html'),'utf8');let bad=0,n=0;const seen=new Set();
const fail=(p,m)=>{bad++;console.log(p+': '+m)};
for(const w of window.TidepoolWalks.list)for(const [p,t,tip,why,form] of w.stops){n++;
 const f=path.join(root,p.endsWith('/')?p+'index.html':p);
 if(!fs.existsSync(f)){fail(p,'missing');continue}
 if(seen.has(p))fail(p,'on two walks');seen.add(p);
 if(!/<body[^>]*>\s*<script src="\.\.\/walks\/trail\.js"><\/script>/.test(fs.readFileSync(f,'utf8')))fail(p,'no signpost script after <body>');
 if(!form&&!fs.existsSync(path.join(root,'previews',p.slice(0,-1)+'.jpg')))fail(p,'no preview');
 if(!front.includes(`['${p.replace(/\/$/,'')}','${t}'`))fail(p,'title differs from the front page');
 if(!tip||!why)fail(p,'missing words');}
console.log(`${n} stops, ${bad} problems`);process.exit(bad?1:0);
