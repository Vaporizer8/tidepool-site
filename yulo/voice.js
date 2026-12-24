// A small synthetic voice for Yulo: a buzz and a hiss pushed through four moving resonances.
// say(ctx, out, syllables, {question}) schedules the sound and returns when each syllable starts.
// syllables: [{c, v, word}]. Works on an OfflineAudioContext too, which is how it was checked.
(function(root){
'use strict';
const V={i:[290,2200,2950],e:[440,1900,2550],a:[760,1250,2500],o:[470,860,2450],u:[320,740,2350]};
// where the resonances start from as each consonant opens (F1, F2, F3)
const FROM={p:[250,800,2200],m:[250,900,2200],f:[260,950,2200],w:[300,640,2200],t:[260,1750,2700],n:[250,1650,2600],
 s:[260,1700,2600],l:[350,1150,2700],k:[260,1900,2300],h:null,y:[270,2250,3000]};
const HISS={p:[900,.8,.35],t:[3900,1.1,.5],k:[1900,2,.5],f:[5200,.5,.16],s:[6300,2.2,.42]}; // centre, Q, level
const LONG={p:.085,t:.08,k:.085,m:.085,n:.08,f:.1,s:.115,h:.08,w:.075,l:.075,y:.075};
let noise=null;
function hissBuffer(ctx){
 if(noise&&noise.sampleRate===ctx.sampleRate)return noise;
 const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=b.getChannelData(0);
 let s=12345;for(let i=0;i<d.length;i++){s=(s*1103515245+12345)&0x7fffffff;d[i]=s/0x3fffffff-1}
 return noise=b;
}
function say(ctx,out,syl,opt){
 opt=opt||{};
 const t0=ctx.currentTime+.06,starts=[];
 const g=v=>{const n=ctx.createGain();n.gain.value=v;return n};
 const master=g(.8);master.connect(out);
 const buzz=ctx.createOscillator();buzz.type='sawtooth';
 const soft=ctx.createBiquadFilter();soft.type='lowpass';soft.frequency.value=1500;soft.Q.value=.3;
 const voiced=g(0),breath=g(0),bank=g(1);
 buzz.connect(soft).connect(voiced).connect(bank);
 const air=ctx.createBufferSource();air.buffer=hissBuffer(ctx);air.loop=true;air.connect(breath).connect(bank);
 const F=[1,.75,.42,.2].map((lev,i)=>{
  const f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=[5,9,11,12][i];f.frequency.value=[400,1400,2500,3500][i];
  const a=g(lev*[1.5,2.2,2.6,2.6][i]);bank.connect(f).connect(a).connect(master);return {f:f.frequency,a:a.gain,lev:lev*[1.5,2.2,2.6,2.6][i]};
 });
 const fric=ctx.createBiquadFilter(),fricG=g(0);fric.type='bandpass';air.connect(fric).connect(fricG).connect(master);
 const base=opt.pitch||168;
 buzz.frequency.setValueAtTime(base,t0);
 const vib=ctx.createOscillator(),vibG=g(1.6);vib.frequency.value=5.2;vib.connect(vibG).connect(buzz.frequency);
 let t=t0;const set=(p,v,at,tc)=>p.setTargetAtTime(v,at,tc);
 syl.forEach((s,i)=>{
  const last=i===syl.length-1,first=!i||syl[i-1].word!==s.word,ends=last||syl[i+1].word!==s.word;
  if(i&&first)t+=.05;
  starts.push(t-t0);
  const cd=LONG[s.c],vd=last?.3:ends?.17:.135,on=t+cd,stop='ptk'.includes(s.c),nose='mn'.includes(s.c);
  const vow=V[s.v],from=FROM[s.c]||vow;
  for(let k=0;k<3;k++){F[k].f.setTargetAtTime(from[k],t-.01,.012);F[k].f.setTargetAtTime(vow[k],on-('wyl'.includes(s.c)?.02:0),'wyl'.includes(s.c)?.035:.022)}
  // the mouth is shut or narrowed during the consonant
  const lev=nose?.5:'wly'.includes(s.c)?.5:0;
  set(voiced.gain,lev,t,.01);
  for(let k=1;k<4;k++){set(F[k].a,nose?F[k].lev*.12:F[k].lev,t,.008);set(F[k].a,F[k].lev,on,.01)}
  const h=HISS[s.c];
  if(h){
   const a=stop?on-.018:t,b=stop?on+.004:on-.012;
   fric.frequency.setValueAtTime(h[0],a);fric.Q.setValueAtTime(h[1],a);
   fricG.gain.setTargetAtTime(h[2],a,stop?.002:.018);fricG.gain.setTargetAtTime(0,b,stop?.006:.012);
  }
  if(s.c==='h'){set(breath.gain,.2,t,.015);set(breath.gain,.006,on,.015)}
  set(voiced.gain,1,on,.012);
  set(voiced.gain,last?0:.75,on+vd-(last?.09:.03),last?.045:.02);
  // the voice falls through a sentence, lifts on the first syllable of a word, and rises on a question
  const fall=1-.16*(i/Math.max(1,syl.length-1));
  set(buzz.frequency,base*fall*(first?1.12:1),t,.03);
  if(last)set(buzz.frequency,base*(opt.question?1.5:.78),on+.05,.09);
  t=on+vd;
 });
 const end=t+.3;
 set(breath.gain,0,t-.05,.03);
 for(const n of [buzz,air,vib]){n.start(t0);n.stop(end)}
 buzz.onended=()=>master.disconnect();
 return {starts,length:t-t0,t0,end,stop(){for(const n of [buzz,air,vib])try{n.stop()}catch(e){}}};
}
const api={say,V};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.YuloVoice=api;
})(typeof self!=='undefined'?self:this);
