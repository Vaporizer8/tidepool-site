// node midnight-shell/check.js : does the model do what the page says?
const S=require('./shell.js');let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
const v=S.SPEED*S.RIM;
ok(Math.abs(S.reach(v,3.4)-S.BLOOM)<.1,`rim star leaves at ${v.toFixed(0)} m/s and gets ${S.reach(v,3.4).toFixed(1)} m out`);
ok(v<233,'that is within the speeds Ooki et al. fired stars at (up to about 230 m/s)');
ok(Math.abs(S.toSky(.5*S.RIM)-.70)<.01,`half-way star ends ${(100*S.toSky(.5*S.RIM)).toFixed(0)}% of the way out`);
for(const r of[.1,.4,.8])ok(Math.abs(S.toSky(S.toCase(r))-r)<1e-3,`toCase undoes toSky at ${r}`);
// their shot 10: 22.0 mm, 91 m/s; compare the closed step used here with a fine Euler integration, gravity off
{let x=0,u=91;for(let t=0;t<2;t+=1e-5){u-=S.dragK(t,3.4)*u*u*1e-5;x+=u*1e-5;}ok(Math.abs(x-S.reach(91,3.4,2))<.1,'integration agrees with a fine-step one');}
for(const[k,p]of Object.entries(S.PRESETS)){const d=p.make(),e=S.decode(S.encode(d));let c=0,off=0;d.stars.forEach((s,i)=>{if(S.clash(d.stars,s.x,s.y,s)>=0)c++;off=Math.max(off,Math.hypot(s.x-e.stars[i].x,s.y-e.stars[i].y));if(s.a!==e.stars[i].a||s.b!==e.stars[i].b)off=9;});
 ok(!c&&off<.006&&e.spun===d.spun&&d.stars.every(s=>Math.hypot(s.x,s.y)<=S.RIM+1e-9),`${k}: ${d.stars.length} stars, ${S.unfold(d).length} in the round, no overlaps, survives the link (${S.encode(d).length} characters)`);}
ok(S.decode('????')===null&&S.decode('')===null&&S.decode('AA')===null,'nonsense links are refused');
{const d={spun:false,stars:[]};for(let i=0;i<30000;i++)S.put(d,Math.random()*2-1,Math.random()*2-1,0,15);const r=S.forSky(d);ok(r.design.stars.length+r.lost===d.stars.length,`a crammed shell of ${d.stars.length}: repacking loses ${r.lost} and leaves ${r.off} off their mark`);
 const h={spun:false,stars:[{x:.4,y:.3,a:0,b:15},{x:-.4,y:.3,a:0,b:15}]},f=S.forSky(h);ok(!f.lost&&!f.off,'a sparse one repacks exactly');}
process.exit(bad?1:0);
