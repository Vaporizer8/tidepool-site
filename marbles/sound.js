/* Clicks for switches, bells for bells. Silent until someone asks. */
(function(root){
let ac=null,on=false,last=0;const SCALE=[0,2,4,7,9,12,14,16];
const S={get on(){return on},
  toggle(){on=!on;if(on){ac=ac||new (root.AudioContext||root.webkitAudioContext)();ac.resume()}
    document.querySelectorAll('.sound').forEach(b=>b.setAttribute('aria-pressed',on));return on},
  tone(f,vol,len,type='sine',at=0){if(!on)return;const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(1e-4,t+len);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+len)},
  click(hi){if(!on)return;const n=performance.now();if(n-last<22)return;last=n;S.tone(hi?920:680,.07,.05,'triangle')},
  bell(i){if(!on)return;const f=392*2**(SCALE[i&7]/12);S.tone(f,.16,1.3);S.tone(f*2.76,.05,.5);S.tone(f*5.4,.02,.2)}};
document.querySelectorAll('.sound').forEach(b=>b.addEventListener('click',()=>S.toggle()));
root.MarbleSound=S;
})(self);
