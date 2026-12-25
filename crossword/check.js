// node crossword/check.js : checks that every clue plays fair and that the grid agrees with the answers.
const A=require('assert'),C=require('./clues.js');
const up=s=>s.normalize('NFD').toUpperCase().replace(/[^A-Z]/g,'');
const all=[...C.LESSONS,...C.ACROSS,...C.DOWN];
for(const q of all){const text=C.plain(q.c),ps=C.parts(q.c),d=ps.filter(p=>p[0]==='d'),say=q.a+': '+text;
 A(C.TRICKS[q.t],say);
 A.equal(d.length,q.t==='double'?2:1,'definitions, '+say);
 A(!up(text).includes(q.a)||q.t==='hidden','answer printed in its own clue, '+say);
 // the definition stands at one end and is separated by at least one possible cut
 const solid=ps.filter(p=>/[A-Za-z]/.test(p[1]));A(solid[0][0]==='d'||solid.at(-1)[0]==='d','definition not at an end, '+say);
 A(C.cuts(q.c).length>=1,'no cut, '+say);
 if(q.t==='double')continue;
 A(ps.some(p=>p[0]==='s')||q.t==='charade','no signal, '+say);
 const w=ps.filter(p=>p[0]==='w').map(p=>up(p[1]));
 for(const s of q.src)A(w.includes(up(s[0])),'source not in clue: '+s[0]+', '+say);
 A.equal(w.length,q.src.length,'unused source, '+say);
 if(['hidden','picked','anagram'].includes(q.t))for(const s of q.src)if(s[1].length>1)A.equal(up(s[0]),s[1],'letters must be printed, '+say);
 const r=C.route(q);
 if(r){const L=q.src.map(s=>s[1]).join('');A.equal(r.map(i=>L[i]).join(''),q.a,'letters, '+say);A.equal(new Set(r).size,r.length,say);
  if(!['hidden','picked'].includes(q.t))A.equal(r.length,L.length,'letters left over, '+say);}}
const E=C.entries(),R=C.GRID.length;
C.GRID.forEach((row,r)=>{A.equal(row.length,R);[...row].forEach((ch,c)=>A.equal(ch==='#',C.GRID[R-1-r][R-1-c]==='#','symmetry'));});
for(const [dir,list] of [['across',C.ACROSS],['down',C.DOWN]]){const e=E.filter(x=>x.dir===dir);A.equal(e.length,list.length);
 e.forEach((x,i)=>{A.equal(x.n,list[i].n,dir+' numbering '+list[i].a);A.equal(x.cells.map(k=>C.GRID[k/R|0][k%R]).join(''),list[i].a);
  A(x.cells.filter(k=>E.some(y=>y.dir!==dir&&y.cells.includes(k))).length>x.cells.length/2,'too few crossings '+list[i].a);});}
A.equal(new Set(all.map(q=>q.a)).size,all.length);
console.log(all.length+' clues fair, grid agrees. Cuts: '+C.LESSONS.map(q=>C.cuts(q.c)).join(' | '));
if(process.argv[2]==='--spoil')console.log([...C.ACROSS,...C.DOWN].map(q=>up(C.plain(q.c))[0]).join(''));
