// What every periwinkle carries: a way home, a footnote if it wants one (<template id="why">), and a way to the next.
{
const me=location.pathname.split('/').pop().replace(/\.html$/,''),i=PERIWINKLES.findIndex(p=>p[0]===me),next=PERIWINKLES[(i+1)%PERIWINKLES.length];
const bar=document.createElement('nav');bar.className='pocket';bar.setAttribute('aria-label','Periwinkles');
const why=document.getElementById('why');
bar.innerHTML=`<a href="../index.html">‹ Tidepool</a>${why?'<button type="button">How?</button>':''}<a href="${next[0]}.html">Another one ›</a>`;
document.body.append(bar);
if(why){const d=document.createElement('dialog');d.className='why';d.append(why.content.cloneNode(true));
 const b=document.createElement('button');b.textContent='Close';b.onclick=()=>d.close();d.append(b);
 d.onclick=e=>{if(e.target===d)d.close()};document.body.append(d);bar.querySelector('button').onclick=()=>d.showModal();}
}
// One audio context, woken by the first touch.
const Sound={ctx:null,out:null,on(){if(!this.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
  this.ctx=new C();const c=this.ctx.createDynamicsCompressor();c.connect(this.ctx.destination);this.out=this.ctx.createGain();this.out.gain.value=.8;this.out.connect(c);}
 if(this.ctx.state==='suspended')this.ctx.resume();return this.ctx;},
 noise(sec){const c=this.ctx,b=c.createBuffer(1,Math.ceil(c.sampleRate*sec),c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=c.createBufferSource();s.buffer=b;return s;}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function fitCanvas(cv,draw){const f=()=>{const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);draw(r.width,r.height,d)};addEventListener('resize',f);f();}
