// Small metal noises, all synthesized. Each lock body has its own ring.
(function(root){
let ac=null,out,loop,scr,spr,noise,on=true,body=1,lastBuzz=0;
function start(){
  if(ac){if(ac.state==='suspended')ac.resume();return}
  const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
  ac=new A();build(ac);
}
function build(c){
  ac=c;out=c.createGain();out.gain.value=on?2.4:0;
  const comp=c.createDynamicsCompressor();out.connect(comp).connect(c.destination);
  noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const d=noise.getChannelData(0);let r=1;
  for(let i=0;i<d.length;i++){r=(r*16807)%2147483647;d[i]=r/1073741823.5-1}
  loop=c.createBufferSource();loop.buffer=noise;loop.loop=true;
  const f1=c.createBiquadFilter();f1.type='bandpass';f1.frequency.value=620;f1.Q.value=2.2;
  const f2=c.createBiquadFilter();f2.type='bandpass';f2.frequency.value=3900;f2.Q.value=5;
  scr=c.createGain();scr.gain.value=0;spr=c.createGain();spr.gain.value=0;
  loop.connect(f1).connect(scr).connect(out);loop.connect(f2).connect(spr).connect(out);loop.start();
}
// a knock: a few damped tones and a grain of noise
function knock(freqs,amp,dec,grain,at){
  if(!ac)return;const t=ac.currentTime+(at||0)+.002;
  freqs.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f*body;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp/(1+i*.7),t+.0008);g.gain.exponentialRampToValueAtTime(1e-4,t+dec/(1+i*.45));
    o.connect(g).connect(out);o.start(t);o.stop(t+dec+.02)});
  const n=ac.createBufferSource(),g=ac.createGain(),h=ac.createBiquadFilter();n.buffer=noise;h.type='highpass';h.frequency.value=1800;
  g.gain.setValueAtTime(grain,t);g.gain.exponentialRampToValueAtTime(1e-4,t+.014);n.connect(h).connect(g).connect(out);n.start(t,(t*7.3)%1.5,.03);
}
const buzz=p=>{try{if(on&&navigator.vibrate)navigator.vibrate(p)}catch(e){}};
const api={
  start,build,
  set on(v){on=v;if(out)out.gain.value=v?2.4:0},get on(){return on},
  set body(v){body=v},
  ev(k,v,i){
    if(k==='tap'){knock([3300+i*140,5200],.018+.05*(v||0),.03,.02);buzz(6)}
    else if(k==='set'){knock([1480,2630,4170],.24,.13,.2);knock([410],.16,.07,0,.004);buzz(24)}
    else if(k==='wall'){knock([900,2100],.09,.04,.05);buzz(10)}
    else if(k==='drop'){knock([1900,3500],.1,.05,.09,(i||0)*.035);buzz(9)}
    else if(k==='over'){knock([300,700],.2,.09,.12);buzz([12,20,12])}
    else if(k==='false'){knock([240,560,1310],.32,.16,.18);buzz(45)}
    else if(k==='open'){knock([190,430,980],.5,.3,.3);knock([720,1530,2890],.3,.5,.25,.09);knock([1210,3020],.2,.4,.1,.17);buzz([40,40,90])}
  },
  feel(scrape,springy,stiff,lifting){
    if(!ac)return;const t=ac.currentTime;
    scr.gain.setTargetAtTime(Math.min(.55,scrape*.035),t,.012);spr.gain.setTargetAtTime(springy?.05:0,t,.02);
    const now=performance.now();if(lifting&&stiff>.8&&now-lastBuzz>75){lastBuzz=now;buzz(4)}
  }
};
root.LockSound=api;
})(this);
