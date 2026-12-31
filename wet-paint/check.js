// node wet-paint/check.js : the colour sums, tested against themselves and against four measured mixtures.
const M=require('./mix.js'),{PICTURES}=require('./pictures.js'),P=M.P;let bad=0;
const ok=(n,c,x)=>{console.log((c?'ok   ':'FAIL ')+n+(x!==undefined?'  '+x:''));if(!c)bad++};
const mk=o=>{const a=new Array(12).fill(0);for(const k in o){const i=P.paints.findIndex(p=>p.key===k);if(i<0)throw k;a[i]=o[k]}return a};
ok('no negative absorption or scattering',P.paints.every(p=>p.K.concat(p.S).every(v=>v>0)));
const w=M.spectrum(mk({white:1})),y=mk({'cold yellow':1}),g=P.bands.map(()=>.5);
ok('a layer of no thickness shows the ground',M.spectrum(y,g,1e-7).every(v=>Math.abs(v-.5)<1e-4));
ok('a very thick layer hides it',M.spectrum(y,g,60).every((v,j)=>Math.abs(v-M.spectrum(y)[j])<1e-3));
// two thin coats of one paint must equal one coat of double thickness
const one=M.spectrum(y,g,.3),two=M.spectrum(y,M.spectrum(y,g,.15),.15);ok('two half coats make one whole coat',one.every((v,j)=>Math.abs(v-two[j])<1e-9));
const med=y.slice();med[11]=1;ok('medium thins and does nothing else',M.spectrum(med,g,.6).every((v,j)=>Math.abs(v-one[j])<1e-9));
const hue=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));return g>r&&g>b};
const gr=mk({'cold yellow':8,'blue green shade':1,white:1});ok('yellow and blue make green in paint',hue(M.colour(gr)),M.colour(gr));ok('and do not on a screen',!hue(M.screen(gr)),M.screen(gr));
const H=PICTURES(.66).HEDGE,d=l=>M.dist(M.lab(M.light(M.spectrum(H[0]),l)),M.lab(M.light(M.spectrum(H[1]),l)));
ok('the hedge greens match by day',d('day')<.6,d('day').toFixed(2));ok('and part by candlelight',d('candle')>15,d('candle').toFixed(1));
// reflectance of mixtures Iwanicki measured and did not use for the fit, read off the plots, 400 to 700 nm
const T=[['ochre 1, magenta 1',{'yellow oxide':1,magenta:1},[.069,.05,.054,.051,.046,.043,.04,.04,.042,.055,.118,.225,.296,.327,.346,.37]],
 ['warm blue 1, lemon 2, white 2',{'blue red shade':1,'cold yellow':2,white:2},[.114,.12,.125,.145,.209,.31,.286,.19,.121,.096,.087,.086,.097,.106,.098,.093]],
 ['lemon 1, red 1',{'cold yellow':1,red:1},[.092,.044,.042,.043,.045,.049,.047,.047,.052,.084,.291,.586,.73,.759,.764,.762]]];
for(const[n,m,r]of T){const R=Array.from(M.spectrum(mk(m)),v=>P.K0+(1-P.K0)*M.outer(v)),e=Math.sqrt(R.slice(1).reduce((s,v,j)=>s+(v-r[j+1])**2,0)/15);ok('measured mixture: '+n,e<.045,'rms '+(e*100).toFixed(1)+' % reflectance')}
for(const c of['#8a9a5b','#d08a6a','#6c7f99']){const r=M.recipe(M.unhex(c));ok('recipe for '+c,r.off<3,r.off.toFixed(1))}
for(const n of['lemon','sea','hedge']){const s=PICTURES(.66)[n]();ok('picture '+n,s.every(q=>q.dry||q.p.every(p=>isFinite(p[0]+p[1]))&&q.m.some(v=>v>0)),s.length+' strokes')}
process.exit(bad?1:0);
