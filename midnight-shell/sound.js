// Bangs from noise and a falling sine. Every sound is started when its wave reaches the listener, so nothing here knows about delay.
(function(root){
'use strict';
let ac,out,wet,noise,mute=false,pops=0;
let test=false;
function wake(given){if(!ac){const A=root.AudioContext||root.webkitAudioContext;if(!A)return;test=!!given;ac=given||new A();
  const lim=ac.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=8;lim.attack.value=.002;out=ac.createGain();out.connect(lim).connect(ac.destination);
  noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  // the town answers: a slap off the fronts, then a long rumble
  const ir=ac.createBuffer(2,ac.sampleRate*3.2,ac.sampleRate);for(let c=0;c<2;c++){const e=ir.getChannelData(c);for(let i=0;i<e.length;i++){const t=i/ac.sampleRate;e[i]=t<.35?0:(Math.random()*2-1)*(Math.exp(-(t-.35)*2.2)*.5+(Math.abs(t-.62-.07*c)<.02?1.2:0));}}
  wet=ac.createGain();wet.gain.value=.65;const v=ac.createConvolver();v.buffer=ir;const lp=ac.createBiquadFilter();lp.frequency.value=700;wet.connect(lp).connect(v).connect(out);out.gain.value=mute?0:1.25;}
 if(!test&&ac.state==='suspended')ac.resume();}
function hiss(type,f,q,g,at,len,pan=0){const s=ac.createBufferSource();s.buffer=noise;const b=ac.createBiquadFilter();b.type=type;b.frequency.setValueAtTime(f,at);if(type==='lowpass')b.frequency.exponentialRampToValueAtTime(Math.max(60,f*.12),at+len);b.Q.value=q;
 const v=ac.createGain();v.gain.setValueAtTime(0,at);v.gain.linearRampToValueAtTime(g,at+.003);v.gain.exponentialRampToValueAtTime(.0004,at+len);s.connect(b).connect(v);
 let end=v;if(pan&&ac.createStereoPanner){end=ac.createStereoPanner();end.pan.value=Math.max(-1,Math.min(1,pan));v.connect(end);}end.connect(out);end.connect(wet);s.start(at,Math.random()*1.5,len+.05);return s;}
function thud(f0,f1,g,at,len){const o=ac.createOscillator(),v=ac.createGain();o.frequency.setValueAtTime(f0,at);o.frequency.exponentialRampToValueAtTime(f1,at+len*.6);v.gain.setValueAtTime(0,at);v.gain.linearRampToValueAtTime(g,at+.004);v.gain.exponentialRampToValueAtTime(.0004,at+len);o.connect(v);v.connect(out);v.connect(wet);o.start(at);o.stop(at+len+.05);}
function play(type,dist,pan=0){if(!ac||(!test&&ac.state!=='running'))return;const t=ac.currentTime+.005,near=Math.min(1,420/dist);
 // far away, the air has eaten the sharp edge and left the thump
 if(type==='burst'){hiss('lowpass',5200*near*near+260,.4,1.1*near,t,.9);thud(95,26,1.1*near,t,.75);}
 else if(type==='lift'){hiss('lowpass',700*near+150,.5,.5*near,t,.35);thud(70,34,.7*near,t,.3);}
 else{if(pops>36)return;pops++;hiss('bandpass',2600*near+500+Math.random()*1200,1.2,1.1*near*near,t,.06,pan).onended=()=>pops--;}}
root.Sound={wake,play,get muted(){return mute;},mute(v){mute=v;if(ac)out.gain.value=v?0:1.25;},get state(){return ac?ac.state:'none';}};
})(self);
