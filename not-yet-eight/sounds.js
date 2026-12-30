// All eighteen sounds, made on the spot with oscillators and noise. Nothing is recorded.
// Sounds.play(id,{gain,pan,at}) ; Sounds.tune(idForA) plays the waltz with any sound in place of its As.
(function(root){
'use strict';
const TRIM={CREAK:3.4,TICK:3,DRIP:1.9,WALTZ:2.2,SQUEAK:1.8,SCREECH:1.7,CLINK:2,TINK:1.6,BARK:1.5,CROW:1.4,KNOCK:.8,BELL:.8}; // evens out how loud they seem
let ac=null,out=null,noiseBuf=null,hall=null,muted=false,bed=null;
const LEN={SEA:3.6,DRIP:.25,A:1.1,BARK:.45,SCREECH:.8,TINK:.7,CHUG:.9,WHISTLE:4.2,CROW:1.5,PURR:1.3,KETTLE:1.6,WALTZ:4.2,CREAK:.7,TICK:.12,KNOCK:.45,CLINK:.5,BELL:5,SQUEAK:.4};
function start(){
 if(ac){ac.resume&&ac.resume();return}
 const C=root.AudioContext||root.webkitAudioContext;if(!C)return;
 ac=new C();init(ac);
}
function init(ctx){
 ac=ctx;out=ac.createGain();out.gain.value=muted?0:.8;
 const lim=ac.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=8;out.connect(lim);lim.connect(ac.destination);
 noiseBuf=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate);const d=noiseBuf.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 // a small made-up room, so that a dry beep sounds as if it happened somewhere
 const n=ac.sampleRate*1.6|0,ir=ac.createBuffer(2,n,ac.sampleRate);
 for(let c=0;c<2;c++){const e=ir.getChannelData(c);for(let i=0;i<n;i++)e[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2)*.5}
 const cv=ac.createConvolver();cv.buffer=ir;hall=ac.createGain();hall.gain.value=.22;hall.connect(cv);cv.connect(out);
}
const mute=m=>{muted=m;if(out)out.gain.setTargetAtTime(m?0:.8,ac.currentTime,.05)};
function env(g,t,a,peak,d){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)}
function osc(to,type,f,t,a,p,d,bend){const o=ac.createOscillator(),g=ac.createGain();o.type=type;
 if(Array.isArray(f)){o.frequency.setValueAtTime(f[0],t);for(let i=1;i<f.length;i++)o.frequency.exponentialRampToValueAtTime(f[i],t+(a+d)*i/(f.length-1)*(bend||1))}else o.frequency.value=f;
 env(g,t,a,p,d);o.connect(g);g.connect(to);o.start(t);o.stop(t+a+d+.05);return o}
function hiss(to,type,f,q,t,a,p,d){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;s.loop=true;b.type=type;b.Q.value=q;
 if(Array.isArray(f)){b.frequency.setValueAtTime(f[0],t);for(let i=1;i<f.length;i++)b.frequency.exponentialRampToValueAtTime(f[i],t+(a+d)*i/(f.length-1))}else b.frequency.value=f;
 env(g,t,a,p,d);s.connect(b);b.connect(g);g.connect(to);s.start(t,Math.random()*3);s.stop(t+a+d+.05)}
const hz=m=>440*Math.pow(2,(m-69)/12);
// The waltz: [midi, beats]. 69 is the A above middle C.
const WALTZ=[[69,1],[74,1],[76,1],[78,2],[76,1],[74,1],[69,2],[71,1],[69,1],[67,1],[69,1],[74,1],[76,1],[78,1],[79,1],[78,1],[76,1],[69,1],[73,1],[74,3]];
const BASS=[[50,57,62],[50,57,62],[50,54,57],[43,59,62],[50,57,62],[50,57,62],[45,57,61],[50,54,57]]; // bass, then the two notes of the pa-pa
function reed(to,f,t,d,p){for(const c of [-7,6]){const o=osc(to,'sawtooth',f,t,.03,p,d);o.detune.value=c}}
const MAKE={
 SEA(o,t){hiss(o,'lowpass',[260,1500,420],.4,t,1.3,.55,2.2);hiss(o,'highpass',[3800,2600],.3,t+.9,.45,.07,1.6)},
 DRIP(o,t){osc(o,'sine',[620,1500],t,.004,.5,.11);osc(o,'sine',[1500,1900],t+.05,.004,.16,.09)},
 A(o,t){osc(o,'triangle',440,t,.008,.42,1);osc(o,'sine',880,t,.005,.14,.6);osc(o,'sine',1322,t,.004,.05,.35)},
 BARK(o,t){for(const k of [0,.2]){osc(o,'sawtooth',[330,460,150],t+k,.012,.34,.13);hiss(o,'bandpass',[900,600],1.2,t+k,.01,.55,.11)}},
 SCREECH(o,t){osc(o,'sawtooth',[900,1750,1500,1050],t,.05,.16,.6);osc(o,'square',[1810,3500,3000,2100],t,.05,.04,.5);hiss(o,'bandpass',2600,3,t,.05,.12,.5)},
 TINK(o,t){for(const k of [0,.26])for(const [f,p] of [[2350,.13],[3710,.07],[5230,.03]])osc(o,'sine',f*(k?1.01:1),t+k,.002,p,.22)},
 CHUG(o,t){for(let i=0;i<5;i++){osc(o,'sine',[95,48],t+i*.18,.01,.6,.12);hiss(o,'lowpass',420,.8,t+i*.18,.01,.3,.09)}},
 WHISTLE(o,t){let k=t;for(const [m,b] of WALTZ.slice(0,7)){const f=hz(m+12);osc(o,'sine',[f*.97,f,f],k,.05,.2,b*.46-.04);hiss(o,'bandpass',f,18,k,.05,.05,b*.4);k+=b*.46}},
 CROW(o,t){osc(o,'sawtooth',[520,680],t,.02,.16,.14);osc(o,'sawtooth',[640,760],t+.2,.02,.17,.13);osc(o,'sawtooth',[720,980,900,520],t+.4,.04,.2,.95);hiss(o,'bandpass',[1500,2100,1200],2.5,t+.4,.04,.12,.8)},
 PURR(o,t){for(let i=0;i<26;i++){const k=i/26,e=Math.sin(Math.PI*k);osc(o,'triangle',[70,52],t+i*.047,.006,.1+.32*e,.032);hiss(o,'lowpass',650,.6,t+i*.047,.006,.02+.1*e,.03)}},
 KETTLE(o,t){hiss(o,'bandpass',[1500,2300],6,t,.6,.2,.8);osc(o,'sine',[1350,2180,2240,2150],t,.6,.13,.9);osc(o,'sine',[1364,2203,2262,2170],t,.6,.07,.9)},
 WALTZ(o,t){let k=t;const q=.42;for(const [m,b] of WALTZ.slice(0,7)){reed(o,hz(m),k,b*q-.06,.055);k+=b*q}
  for(let i=0;i<3;i++){const [a,b,c]=BASS[i];reed(o,hz(a),t+i*3*q,.2,.07);for(const j of [1,2]){reed(o,hz(b),t+(i*3+j)*q,.1,.03);reed(o,hz(c),t+(i*3+j)*q,.1,.025)}}},
 CREAK(o,t){let k=0;for(let i=0;i<24;i++){k+=.014+.022*Math.abs(Math.sin(i*.33+.4));hiss(o,'bandpass',720+i*24+(i%3)*60,9,t+k,.002,1.1,.022)}},
 TICK(o,t){hiss(o,'bandpass',2600,3,t,.001,1.1,.028);osc(o,'sine',[1200,700],t,.001,.16,.03)},
 KNOCK(o,t){for(const k of [0,.22]){osc(o,'sine',[190,110],t+k,.002,.8,.12);hiss(o,'bandpass',800,1.4,t+k,.001,.6,.04)}},
 CLINK(o,t){for(const [f,p,d] of [[3120,.16,.4],[4870,.1,.28],[6900,.04,.2],[2210,.05,.12]])osc(o,'sine',f,t,.001,p,d);osc(o,'sine',3090,t+.09,.001,.05,.25)},
 BELL(o,t){for(const [r,p,d] of [[.5,.3,5.5],[1,.3,3.8],[1.19,.2,3],[1.5,.13,2.2],[2,.2,2],[2.51,.08,1.2],[3.01,.06,.9],[4.1,.05,.5]])osc(o,'sine',220*r,t,.006,p,d);hiss(o,'bandpass',900,.8,t,.002,.4,.06)},
 SQUEAK(o,t){osc(o,'triangle',[1050,1500],t,.04,.2,.1);osc(o,'triangle',[1420,980],t+.17,.04,.2,.13);hiss(o,'bandpass',2800,6,t,.03,.1,.25)}
};
function play(id,o){
 if(!ac||!id||!MAKE[id])return;o=o||{};
 const g=ac.createGain();g.gain.value=(o.gain===undefined?1:o.gain)*(TRIM[id]||1);let n=g;
 if(ac.createStereoPanner&&o.pan){n=ac.createStereoPanner();n.pan.value=Math.max(-1,Math.min(1,o.pan));g.connect(n)}
 n.connect(out);const w=ac.createGain();w.gain.value=o.wet===undefined?1:o.wet;n.connect(w);w.connect(hall);
 MAKE[id](g,(o.at||ac.currentTime)+.02);
 setTimeout(()=>{n.disconnect();w.disconnect()},((o.at?o.at-ac.currentTime:0)+LEN[id]+4)*1000);
}
// Piano. `a` is what the A key gives: 'A', null, or anything else in town.
function tune(a){
 if(!ac)return 0;const q=.44;let k=ac.currentTime+.05;const t0=k,g=ac.createGain();g.gain.value=.7;g.connect(out);g.connect(hall);
 const key=(f,t,d,p)=>{osc(g,'triangle',f,t,.006,p,d);osc(g,'sine',f*2,t,.004,p*.35,d*.6);osc(g,'sine',f*3.01,t,.003,p*.12,d*.3)};
 for(const [m,b] of WALTZ){
  if(m===69&&a!=='A'){if(a)play(a,{at:k,gain:.8,wet:.4});else hiss(g,'lowpass',300,.7,k,.002,.5,.04)}
  else key(hz(m),k,b*q*1.3,.34);
  k+=b*q}
 for(let i=0;i<8;i++){const [x,y,z]=BASS[i];key(hz(x),t0+i*3*q,.7,.2);for(const j of [1,2]){key(hz(y),t0+(i*3+j)*q,.3,.09);key(hz(z),t0+(i*3+j)*q,.3,.08)}}
 setTimeout(()=>g.disconnect(),(k-ac.currentTime+4)*1000);
 return k-t0;
}
// The steady murmur of the sea, once it has its voice back. level 0..1
function murmur(level){
 if(!ac)return;
 if(!bed){if(!level)return;const s=ac.createBufferSource(),b=ac.createBiquadFilter();bed=ac.createGain();s.buffer=noiseBuf;s.loop=true;b.type='lowpass';b.frequency.value=380;bed.gain.value=0;s.connect(b);b.connect(bed);bed.connect(out);s.start()}
 bed.gain.setTargetAtTime(level*.13,ac.currentTime,1.2);
}
const api={start,init,play,tune,mute,murmur,LEN,WALTZ,IDS:Object.keys(MAKE),get ready(){return !!ac}};
root.Sounds=api;
})(this);
