// node writing/alone-below-check.js : does the index keep an index's promises?
const A=require('./alone-below.js');const heads=A.parse();let bad=0;
const say=(ok,msg)=>{if(!ok){bad++;console.log('FAIL',msg);}};
const key=t=>t.normalize('NFD').replace(/[^\w ]/g,'').toLowerCase();
for(let i=1;i<heads.length;i++){const a=key(heads[i-1].title).split(' ').join('\u0001'),b=key(heads[i].title).split(' ').join('\u0001');say(a<b,`order: ${heads[i-1].title} / ${heads[i].title}`);}
const ids=new Set(heads.map(h=>h.title));say(ids.size===heads.length,'double heading');
const last=heads.at(-1).page,free=new Set(['December 1957','Pocock, Dr Leonard','omissions','you (Rowland)','Skelder Pot','Thwaite, Amos (farmer)','rumour, malicious','rules of the club']);
let n=0;const pages=new Map();
for(const h of heads){
  const lines=[h.line,...h.subs];let prev=-9;
  for(const l of lines){
    for(const m of l.matchAll(/\{([^}]+)\}/g))say(A.resolve(heads,m[1]),`${h.title}: no heading "${m[1]}"`);
    const L=A.locs(l);
    for(const p of L){n++;say(p.b>=p.a&&p.a&&p.b<=last,`${h.title}: ${p.s}`);for(let q=p.a;q<=p.b;q++)if(q)pages.set(q,(pages.get(q)||0)+1);}
    if(L.length&&!free.has(h.title)){if(L[0].a<prev)console.log('  out of book order:',h.title,'|',l);prev=L[0].a;}
  }
}
// the index's claims about itself
const you=heads.at(-1);say(you.title.startsWith('you'),'last heading');say(heads.find(h=>h.title==='I').subs[1].includes(`[${you.page}]`),'"I, indexer\'s first use of" must be the page "you" is on');
for(const h of heads)for(const l of h.subs)if(h!==you&&/\b(me|my|I|mine)\b/.test(l.replace(/‘[^’]*’/g,'')))console.log('  first person before the end?',h.title,'|',l);
for(const l of [...heads.flatMap(h=>h.subs)])for(const p of A.locs(l))if(p.a>A.TEXT_END&&![A.FIRST,you.page].includes(p.a))say(false,'self reference '+l);
const per={};for(const h of heads)per[h.page]=(per[h.page]||0)+1+h.subs.length;console.log('lines per page',per);
console.log(heads.length,'headings,',n,'locators,',pages.size,'pages cited;',bad?bad+' problems':'all well');process.exit(bad?1:0);
