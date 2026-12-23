// Simulated-annealing autogram search: change one letter's guess at a time.
// Usage: ALL=1 node anneal.js "prefix" seconds
const prefix=process.argv[2]||'This sentence contains',secs=+(process.argv[3]||60);
// LANG_AUTOGRAM=nl for Dutch; accented letters count as plain ones.
const NL=process.env.LANG_AUTOGRAM==='nl',AND=NL?'en':'and';
const ones=NL?['','één','twee','drie','vier','vijf','zes','zeven','acht','negen','tien','elf','twaalf','dertien','veertien','vijftien','zestien','zeventien','achttien','negentien']:['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens=NL?['','','twintig','dertig','veertig','vijftig','zestig','zeventig','tachtig','negentig']:['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
const U=['','een','twee','drie','vier','vijf','zes','zeven','acht','negen'];
const word=n=>n<20?ones[n]:NL?(n%10?U[n%10]+(/e$/.test(U[n%10])?'ën':'en'):'')+tens[n/10|0]:tens[n/10|0]+(n%10?'-'+ones[n%10]:'');
const A='abcdefghijklmnopqrstuvwxyz';
const cnt=s=>{const c=new Int32Array(26);for(const ch of s.normalize('NFD').toLowerCase()){const k=ch.charCodeAt(0)-97;if(k>=0&&k<26)c[k]++}return c};
const WC=[];for(let n=0;n<100;n++)WC.push(cnt(word(n)));
const S=process.env.ALL?[...A]:[...new Set((prefix+AND+ones.join('')+tens.join('')+(NL?'en':'')).normalize('NFD').toLowerCase().replace(/[^a-z]/g,''))].sort();
const idx=S.map(l=>A.indexOf(l)),inS=new Uint8Array(26);for(const k of idx)inS[k]=1;
const base=cnt(prefix+' '+AND);for(const k of idx)base[k]++;
const L=idx.length;
// keep actual counts c updated incrementally
function full(v){const c=Int32Array.from(base);for(let q=0;q<L;q++){const w=WC[v[q]];for(let k=0;k<26;k++)c[k]+=w[k];if(v[q]>1)c[18]++}return c}
function err(v,c){let e=0;for(let q=0;q<L;q++)e+=Math.abs(c[idx[q]]-v[q]);for(let k=0;k<26;k++)if(!inS[k]&&c[k])e+=100;return e}
const sentence=v=>prefix+' '+idx.map((k,q)=>`${word(v[q])} ${A[k]}${v[q]>1?"'s":''}`).map((p,i,a)=>i===a.length-1?AND+' '+p:p).join(', ')+'.';
let v=new Int32Array(L);for(let q=0;q<L;q++)v[q]=Math.max(1,base[idx[q]]+3);
let c=full(v),e=err(v,c),t0=Date.now(),it=0,T=2,best=e;
const nv=new Int32Array(L);
while(Date.now()-t0<secs*1000){
 for(let r=0;r<50000;r++){it++;
  const q=Math.random()*L|0,old=v[q];
  // propose: jump to the actual count, or step by one
  let n=Math.random()<0.6?c[idx[q]]:old+(Math.random()<.5?-1:1);n=Math.max(1,Math.min(99,n));if(n===old)continue;
  // incremental update of counts
  const wo=WC[old],wn=WC[n];for(let k=0;k<26;k++)c[k]+=wn[k]-wo[k];c[18]+=(n>1)-(old>1);v[q]=n;
  const e2=err(v,c);
  if(e2<=e||Math.random()<Math.exp((e-e2)/T)){e=e2;if(e<best)best=e;if(e===0){const s=sentence(v);const chk=cnt(s);const ok=idx.every((k,q)=>chk[k]===v[q]);console.log(JSON.stringify({ok,iterations:it,sentence:s}));process.exit(0)}}
  else{for(let k=0;k<26;k++)c[k]-=wn[k]-wo[k];c[18]-=(n>1)-(old>1);v[q]=old}
 }
 T=Math.max(0.3,T*0.999);
}
console.log(JSON.stringify({ok:false,iterations:it,best,final:e}));
