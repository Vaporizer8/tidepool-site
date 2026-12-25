// Which words become the same row of strokes once the i loses its dot and the joins go missing?
// In a gothic hand i is one short upright (a minim), n and u are two, m is three. A scribe wrote u and v as one letter.
const N={i:1,n:2,u:2,v:2,m:3};
export const strokes=w=>w.toLowerCase().replace(/[imnuv]+/g,r=>[...r].reduce((s,c)=>s+N[c],0));
// A second, looser key: long s and f differ by half a crossbar, c and t by a nub, l and t by a bar.
// (A round s closes a word, so only an s inside or at the start can pass for f.)
export const loose=w=>strokes(w).replace(/s(?!$)/g,'f').replace(/[tl]/g,'c');
export function index(words){const a=new Map,b=new Map;
 const add=(m,k,w)=>m.has(k)?m.get(k).push(w):m.set(k,[w]);
 for(const w of words){add(a,strokes(w),w);add(b,loose(w),w)}
 return{same:w=>(a.get(strokes(w))||[]).filter(x=>x!==w.toLowerCase()),
  near:w=>(b.get(loose(w))||[]).filter(x=>x!==w.toLowerCase()&&strokes(x)!==strokes(w)),families:[...a.values()].filter(v=>v.length>1)}}
// How many ways can a run of n strokes be cut into i, n, u and m? (v left out: it is u.)
export function cuts(n){const c=[1];for(let k=1;k<=n;k++)c[k]=c[k-1]+(k>1?2*c[k-2]:0)+(k>2?c[k-3]:0);return c[n]}
