// Autogram search: find a sentence that correctly counts its own letters.
// Usage: node search.js "prefix text, contains" [seconds]
const prefix=process.argv[2]||'This sentence contains';
const secs=+(process.argv[3]||60);
// LANG=nl for Dutch. Accented letters (é, ë) are counted as plain e.
const NL=process.env.LANG_AUTOGRAM==='nl';
const ones=NL?['','één','twee','drie','vier','vijf','zes','zeven','acht','negen','tien','elf','twaalf','dertien','veertien','vijftien','zestien','zeventien','achttien','negentien']
 :['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens=NL?['','','twintig','dertig','veertig','vijftig','zestig','zeventig','tachtig','negentig']:['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
const AND=NL?'en':'and';
const nlUnit=['','een','twee','drie','vier','vijf','zes','zeven','acht','negen'];
const word=n=>n<20?ones[n]:NL?(n%10?nlUnit[n%10]+(/e$/.test(nlUnit[n%10])?'ën':'en'):'')+tens[n/10|0]:tens[n/10|0]+(n%10?'-'+ones[n%10]:'');
const A='abcdefghijklmnopqrstuvwxyz';
const cnt=s=>{const c=new Int32Array(26);for(const ch of s.normalize('NFD').toLowerCase()){const k=ch.charCodeAt(0)-97;if(k>=0&&k<26)c[k]++}return c};
const MAXN=99,WC=[];for(let n=0;n<=MAXN;n++)WC.push(cnt(word(n)));
// letters to list: those in the prefix or in any number word up to 99
const S=process.env.ALL?[...'abcdefghijklmnopqrstuvwxyz']:[...new Set((prefix+AND+ones.join('')+tens.join('')+'en').normalize('NFD').toLowerCase().replace(/[^a-z]/g,''))].sort();
const idx=S.map(l=>A.indexOf(l));
const base=cnt(prefix+' '+AND+' .');for(const k of idx)base[k]++; // each listed letter appears once as itself
function actual(v){const c=Int32Array.from(base);for(let q=0;q<idx.length;q++){const n=v[q],w=WC[n];for(let k=0;k<26;k++)c[k]+=w[k];if(n>1)c[18]++}return c}
function sentence(v){return prefix+' '+idx.map((k,q)=>`${word(v[q])} ${A[k]}${v[q]>1?"'s":''}`).map((p,i,a)=>i===a.length-1?AND+' '+p:p).join(', ')+'.'}
const SHAKE=+(process.env.SHAKE||100000); // shake the guesses every so often to escape near-miss cycles
let v=idx.map(k=>Math.max(1,base[k]+3)),t0=Date.now(),it=0,best=1e9;
while(Date.now()-t0<secs*1000){
 for(let r=0;r<20000;r++){it++;
  const c=actual(v);let err=0;
  for(let q=0;q<idx.length;q++)err+=Math.abs(c[idx[q]]-v[q]);
  // letters outside the list must not appear at all
  for(let k=0;k<26;k++)if(!idx.includes(k)&&c[k])err+=100;
  if(err===0){const s=sentence(v);const chk=cnt(s);const ok=idx.every((k,q)=>chk[k]===v[q])&&[...A].every((l,k)=>idx.includes(k)||!chk[k]);console.log(JSON.stringify({ok,iterations:it,sentence:s}));process.exit(0)}
  if(err<best){best=err}
  if(it%SHAKE===0){for(let q=0;q<idx.length;q++)v[q]=Math.min(MAXN,Math.max(1,v[q]+((Math.random()*7|0)-3)))}
  // randomized update: move a random subset of guesses to their actual counts, sometimes with a nudge
  for(let q=0;q<idx.length;q++){if(Math.random()<0.3){let n=c[idx[q]];if(Math.random()<0.05)n+=Math.random()<.5?-1:1;v[q]=Math.min(MAXN,Math.max(1,n))}}
 }
}
console.log(JSON.stringify({ok:false,iterations:it,best}));
