// A broad-nibbed pen, held at 40 degrees. A letter is a list of pen paths; the ink is whatever the nib sweeps.
// Units: the small letters are 10 high, uprights stand 5 apart, y points down and 0 is the line.
const A=40*Math.PI/180,NX=1.5*Math.cos(A),NY=-1.5*Math.sin(A);
const minim=(x=0)=>[[x-1.2,-9],[x,-8],[x,-1.7],[x+1.2,-.7]];
const bowlL=[[2.9,-9.5],[0,-7.8],[0,-2],[2.4,-.3]],bowlR=[[2.7,-9.4],[5,-7.8],[5,-2.2],[2.4,-.3]];
const tall=[[-1.3,-14.9],[0,-13.8],[0,-1.7],[1.2,-.7]];
// letter: [advance, paths, joins]. Joins are the hairlines a careful scribe adds, and a hurried one doesn't.
export const G={
 i:[5,[minim()]],n:[10,[minim(),minim(5)],[[[.4,-6.3],[4.2,-9.3]]]],u:[10,[minim(),minim(5)],[[[1,-.5],[4.8,-3.9]]]],
 m:[15,[minim(),minim(5),minim(10)],[[[.4,-6.3],[4.2,-9.3]],[[5.4,-6.3],[9.2,-9.3]]]],
 o:[10,[bowlL,bowlR]],a:[9.6,[[[.4,-8.2],[1.8,-9.4],[4.4,-7.9],[4.4,-1.7],[5.6,-.7]],[[4.4,-5.6],[.2,-3.9],[.2,-2],[1.7,-.5],[4.4,-2.3]]]],
 c:[8.4,[[[4,-8.5],[2.6,-9.5],[0,-7.8],[0,-2],[2.2,-.3],[4.4,-1.9]]]],
 e:[8.8,[[[.3,-4.6],[4.6,-7.6],[2.7,-9.5],[0,-7.8],[0,-2],[2.2,-.3],[4.6,-1.9]]]],
 d:[10,[[[.2,-14.6],[5,-9.6],[5,-2.2],[2.4,-.3]],[[2.9,-9.5],[0,-7.8],[0,-2],[2.4,-.3]]]],
 f:[7,[[[4.6,-13.6],[2.8,-15],[0,-12.8],[0,-1.7],[1.2,-.7]],[[-1.8,-8.6],[3.4,-8.6]]]],
 'ſ':[7,[[[4.6,-13.6],[2.8,-15],[0,-12.8],[0,-1.7],[1.2,-.7]],[[-1.8,-8.6],[0,-8.6]]]],
 t:[7,[[[0,-12.4],[0,-2],[1.8,-.4],[3.4,-1.8]],[[-1.7,-8.6],[3.6,-8.6]]]],
 l:[6.4,[tall]],r:[7.4,[minim(),[[.6,-7.8],[2.4,-9.4],[4,-8.1]]]],
 s:[8.6,[[[4.6,-8.3],[2.5,-9.5],[.2,-7.6],[4.6,-2.6],[2.3,-.3],[0,-1.7]]]],
 g:[10,[[[2.9,-9.5],[0,-7.8],[0,-3.4],[2,-1.9],[5,-3.6]],[[2.7,-9.4],[5,-7.8],[5,1.6],[2.6,3.7],[-.2,2.2]]]],
 p:[10,[[[-1.2,-9],[0,-8],[0,4.6]],[[.2,-7.8],[2.7,-9.4],[5,-7.8],[5,-2.2],[2.4,-.3],[0,-2]]]],
 q:[10,[bowlL,[[2.7,-9.4],[5,-7.8],[5,4.6]],[[2.4,-.3],[5,-2.4]]]],
 b:[10,[tall,[[.2,-7.4],[2.7,-9.4],[5,-7.8],[5,-2.2],[2.4,-.3],[0,-1.8]]]],
 h:[10,[tall,[[.2,-7.4],[2.7,-9.4],[5,-7.6],[5,-1],[2.8,2.6]]]],
 k:[9,[tall,[[.4,-6.4],[2.8,-9.3],[4.6,-7.6],[.6,-5]],[[1.4,-5.4],[4,-1.7],[5.4,-.7]]]],
 j:[5,[[[-1.2,-9],[0,-8],[0,2],[-2.6,4.4]]]],
 y:[10,[minim(),[[3.8,-9],[5,-8],[5,1],[1.4,4.6]]]],
 w:[15,[[[-1.2,-12],[0,-11],[0,-2],[2.4,-.3],[5,-2.4]],[[3.8,-12],[5,-11],[5,-2],[7.4,-.3],[10,-2.4]],[[8,-9],[10,-7.6],[10,-2.2]]]],
 x:[8.8,[[[-.4,-9.2],[4.6,-.5]],[[4.8,-8.7],[2.2,-5],[-.4,-.9]]]],
 z:[8.8,[[[-.4,-8.4],[.6,-9.2],[4.8,-8.6],[0,-1],[4.6,-.6],[5,-1.6]]]],
 '.':[5,[[[-.5,-1.2],[.4,-.5]]]],' ':[7,[]]};
G.v=G.u;
const f=n=>+n.toFixed(2);
function sweep(p){let d='';for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[c,e]=p[i];
 let q=[[a-NX,b-NY],[a+NX,b+NY],[c+NX,e+NY],[c-NX,e-NY]];
 const area=q.reduce((s,[x,y],j)=>{const[X,Y]=q[(j+1)%4];return s+x*Y-X*y},0);if(area<0)q.reverse();   // one winding, so overlaps stay inked
 d+='M'+q.map(v=>f(v[0])+' '+f(v[1])).join('L')+'Z'}return d}
export function layout(word){let x=0;const L=[];for(const ch of word){const g=G[ch];if(!g)continue;L.push({ch,x,w:g[0]});x+=g[0]}return{L,w:x}}
// An <svg> string of the word. joins: draw the hairlines. write: strokes appear one after another. labels: see desk.js
export function hand(word,{joins=false,write=false,labels='',top=-18,bottom=7,alt='',scale=0}={}){const{L,w}=layout(word);let n=0,s='';
 for(const{ch,x}of L){const g=G[ch];
  for(const p of g[1])s+=`<path transform="translate(${f(x)})" d="${sweep(p)}"${write?` style="animation-delay:${n++*70}ms"`:''}/>`;
  if(joins&&g[2])for(const p of g[2])s+=`<path class="join" transform="translate(${f(x)})" d="M${p.map(q=>q.join(' ')).join('L')}"/>`}
 const W=w+2;return`<svg class="hand${write?' write':''}" viewBox="-4 ${top} ${f(W)} ${bottom-top}" role="img" aria-label="${alt}"${scale?` style="width:min(100%,${f(W*scale)}px)"`:''}><g class="ink">${s}</g>${labels}</svg>`}
