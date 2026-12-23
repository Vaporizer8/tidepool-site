// Enigma I and a Turing–Welchman bombe, in plain JavaScript.
// Letters are numbers 0..25 (A..Z). Works in the browser (window.Enigma) and in Node (module.exports).
(function(root){
'use strict';
const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const toN=s=>[...s].map(c=>c.charCodeAt(0)-65);
const toS=a=>a.map(n=>A[n]).join('');
const mod=n=>((n%26)+26)%26;

// Wiring and turnover letters of the Enigma I rotors and reflector B (Wikipedia, "Enigma rotor details").
const ROTORS={
  I:  {w:'EKMFLGDQVZNTOWYHXUSPAIBRCJ',notch:'Q'},
  II: {w:'AJDKSIRUXBLHWTMCQGZNPYFVOE',notch:'E'},
  III:{w:'BDFHJLCPRTXVZNYEIWGAKMUSQO',notch:'V'},
  IV: {w:'ESOVPZJAYQUIRHXLNFTGKDCMWB',notch:'J'},
  V:  {w:'VZBRGITYUPSDNHLXAWMJQOFECK',notch:'Z'}
};
const REFLECTOR_B='YRUHQSLDPXNGOKMIEBFZCWVJAT';
const NAMES=['I','II','III','IV','V'];
const FWD={},BWD={},NOTCH={};
for(const k of NAMES){const f=toN(ROTORS[k].w),b=new Array(26);f.forEach((v,i)=>b[v]=i);FWD[k]=f;BWD[k]=b;NOTCH[k]=ROTORS[k].notch.charCodeAt(0)-65;}
const REFL=toN(REFLECTOR_B);

// All 60 ordered choices of three rotors out of five, left to right.
const ORDERS=[];
for(const a of NAMES)for(const b of NAMES)for(const c of NAMES)if(a!==b&&b!==c&&a!==c)ORDERS.push([a,b,c]);

// A rotor seen at a 'core offset' k = window position − ring setting.
const thru=(w,k,c)=>mod(w[mod(c+k)]-k);

// key: {order:['I','II','III'], rings:[0,0,0], pos:[0,0,0], plugs:'AB CD ...' or array of pairs}
function plugMap(plugs){
  const p=[...Array(26).keys()];
  const pairs=Array.isArray(plugs)?plugs:(plugs||'').trim().split(/\s+/).filter(Boolean);
  for(const pr of pairs){const a=pr.charCodeAt(0)-65,b=pr.charCodeAt(1)-65;p[a]=b;p[b]=a;}
  return p;
}
function step(order,pos){
  // Enigma I stepping, including the middle rotor's double step.
  const [L,M,R]=order;const p=pos.slice();
  if(p[1]===NOTCH[M]){p[1]=mod(p[1]+1);p[0]=mod(p[0]+1);}
  else if(p[2]===NOTCH[R]){p[1]=mod(p[1]+1);}
  p[2]=mod(p[2]+1);
  return p;
}
// Scramble one letter (no plugboard) with the rotors at window positions pos and rings rings.
function scramble(order,rings,pos,c){
  const [L,M,R]=order;
  const kL=mod(pos[0]-rings[0]),kM=mod(pos[1]-rings[1]),kR=mod(pos[2]-rings[2]);
  c=thru(FWD[R],kR,c);c=thru(FWD[M],kM,c);c=thru(FWD[L],kL,c);
  c=REFL[c];
  c=thru(BWD[L],kL,c);c=thru(BWD[M],kM,c);c=thru(BWD[R],kR,c);
  return c;
}
// Encrypt (= decrypt) a string of A–Z. Returns {text, states} where states[i] are the positions used for letter i.
function crypt(key,text){
  const pm=plugMap(key.plugs);let pos=key.pos.slice();const out=[],states=[];
  for(const ch of text){
    const c=ch.charCodeAt(0)-65;
    pos=step(key.order,pos);states.push(pos);
    out.push(pm[scramble(key.order,key.rings,pos,pm[c])]);
  }
  return {text:toS(out),states};
}

// ---------- Crib, menu, bombe ----------
// Positions where a crib can't sit because a letter would encrypt to itself.
function crashes(cipher,crib,at){
  const r=[];for(let i=0;i<crib.length;i++)if(cipher[at+i]===crib[i])r.push(i);return r;
}
// The menu: one edge per crib letter, joining the plain and cipher letters, labelled with its place in the crib.
function menu(cipher,crib,at){
  const edges=[];
  for(let i=0;i<crib.length;i++)edges.push({a:crib.charCodeAt(i)-65,b:cipher.charCodeAt(at+i)-65,i});
  // Count independent loops (closures) = edges − letters + components.
  const par=[...Array(26).keys()];const find=x=>par[x]===x?x:(par[x]=find(par[x]));
  const used=new Set();let loops=0;
  for(const e of edges){used.add(e.a);used.add(e.b);const x=find(e.a),y=find(e.b);if(x===y)loops++;else par[x]=y;}
  const deg=new Array(26).fill(0);for(const e of edges){deg[e.a]++;deg[e.b]++;}
  // The test letter: the best connected letter in the biggest piece.
  const size={};for(const u of used){const r=find(u);size[r]=(size[r]||0)+1;}
  let best=-1;for(const u of used)if(best<0||size[find(u)]>size[find(best)]||(find(u)===find(best)&&deg[u]>deg[best]))best=u;
  const inMain=[...used].filter(u=>find(u)===find(best));
  return {edges,loops,letters:[...used].sort((a,b)=>a-b),test:best,deg,inMain,
          mainEdges:edges.filter(e=>find(e.a)===find(best))};
}

// Precompute, for one rotor order, the 'inner' permutation (middle, left, reflector, back) for every
// left/middle core offset: 676 × 26 numbers. With rings at A the bombe's drums show core offsets directly.
function innerTable(order){
  const [L,M]=order;const t=new Uint8Array(676*26);
  for(let l=0;l<26;l++)for(let m=0;m<26;m++)for(let c=0;c<26;c++){
    let x=thru(FWD[M],m,c);x=thru(FWD[L],l,x);x=REFL[x];x=thru(BWD[L],l,x);x=thru(BWD[M],m,x);
    t[(l*26+m)*26+c]=x;
  }
  return t;
}
// A bombe for one rotor order and one menu.
// Drum positions (l,m,r) are the core offsets of the machine *before* the first crib letter is typed;
// scrambler j (crib letter j) sits at fast offset r+j+1 and, as on the real bombe, the middle and left
// drums are assumed not to move during the crib.
function Bombe(order,mn){
  const inner=innerTable(order);const fw=FWD[order[2]],bw=BWD[order[2]];
  // scramblers for every crib link; current flows only through the links of the main piece
  const edges=mn.edges;const n=edges.length;const main=new Set(mn.mainEdges);
  // adjacency: for each letter, the list of (other letter, edge index)
  const adj=Array.from({length:26},()=>[]);
  edges.forEach((e,k)=>{if(!main.has(e))return;adj[e.a].push([e.b,k]);if(e.b!==e.a)adj[e.b].push([e.a,k]);});
  const S=Array.from({length:n},()=>new Uint8Array(26));
  const FULL=(1<<26)-1;
  const lit=new Int32Array(26);const qx=new Uint8Array(676),qy=new Uint8Array(676);
  const mainIdx=[];edges.forEach((e,k)=>{if(main.has(e))mainIdx.push(k);});
  function setScramblers(l,m,r,all){
    const base=(l*26+m)*26;
    for(let j=0;j<(all?n:mainIdx.length);j++){const k=all?j:mainIdx[j];
      const f=(r+edges[k].i+1)%26;const s=S[k];
      for(let c=0;c<26;c++){let x=fw[(c+f)%26]-f;if(x<0)x+=26;x=inner[base+x];x=bw[(x+f)%26]-f;if(x<0)x+=26;s[c]=x;}
    }
  }
  // Light wire y of letter x and everything it implies. Stops early once the test register is full.
  function spread(x0,y0,test,early){
    lit.fill(0);let h=0,t=0;
    lit[x0]=1<<y0;qx[t]=x0;qy[t++]=y0;
    while(h<t){
      const x=qx[h],y=qy[h++];
      // diagonal board: 'x is steckered to y' means 'y is steckered to x'
      if(!(lit[y]>>x&1)){lit[y]|=1<<x;qx[t]=y;qy[t++]=x;}
      const a=adj[x];
      for(let j=0;j<a.length;j++){
        const z=a[j][0],w=S[a[j][1]][y];
        if(!(lit[z]>>w&1)){lit[z]|=1<<w;qx[t]=z;qy[t++]=w;}
      }
      if(early&&lit[test]===FULL)return false;
    }
    return true;
  }
  const pop=v=>{v=v-((v>>>1)&0x55555555);v=(v&0x33333333)+((v>>>2)&0x33333333);return(((v+(v>>>4))&0xF0F0F0F)*0x1010101)>>>24;};
  // Test one drum position. Returns null (all 26 wires of the test letter lit: reject) or a stop.
  function test(l,m,r,hyp){
    const T=mn.test;hyp=hyp===undefined?0:hyp;
    setScramblers(l,m,r);
    if(!spread(T,hyp,T,true))return null;
    const row=lit[T];const count=pop(row);
    return {pos:[l,m,r],count,row};
  }
  // After a stop: find the stecker partners of the test letter that are self-consistent, and what they imply.
  function deduce(l,m,r){
    const T=mn.test;setScramblers(l,m,r);const out=[];
    for(let y=0;y<26;y++){
      spread(T,y,T,false);
      if(lit[T]!==(1<<y))continue;
      let ok=true;const pairs=[];
      for(let x=0;x<26;x++){if(!lit[x])continue;if(pop(lit[x])>1){ok=false;break;}const w=31-Math.clz32(lit[x]);pairs[x]=w;}
      out.push({hyp:y,ok,pairs:ok?pairs:null});
    }
    return out;
  }
  // The paper check after a stop: start from one consistent set of plugs, push it through every crib
  // link (including the ones the bombe didn't use), and refuse anything that plugs a letter twice, needs
  // more than ten pairs, or leaves more than twelve letters unplugged (seven to ten pairs were in use).
  // Returns the extended plugs (26 entries, −1 unknown) or null.
  function check(l,m,r,pairs){
    setScramblers(l,m,r,true);
    const pa=new Array(26).fill(-1);
    for(let x=0;x<26;x++){const w=pairs[x];if(w===undefined)continue;if((pa[x]>=0&&pa[x]!==w)||(pa[w]>=0&&pa[w]!==x))return null;pa[x]=w;pa[w]=x;}
    let changed=true;
    while(changed){changed=false;
      for(let k=0;k<n;k++){const e=edges[k],Sk=S[k];
        for(let side=0;side<2;side++){
          const u=side?e.b:e.a,v=side?e.a:e.b;
          if(pa[u]<0)continue;const w=Sk[pa[u]];
          if(pa[v]<0){if(pa[w]>=0&&pa[w]!==v)return null;pa[v]=w;pa[w]=v;changed=true;}
          else if(pa[v]!==w)return null;
        }
      }
    }
    let pr=0,self=0;for(let i=0;i<26;i++){if(pa[i]>i)pr++;if(pa[i]===i)self++;}
    return pr<=10&&self<=12?pa:null;
  }
  // Snapshot the lit grid (26 rows of 26-bit masks) for drawing, plus the order things lit up.
  function trace(l,m,r,hyp){
    const T=mn.test;setScramblers(l,m,r,true);
    const order=[];lit.fill(0);let h=0,t=0;
    lit[T]=1<<hyp;qx[t]=T;qy[t++]=hyp;order.push([T,hyp,-1]);
    while(h<t){const x=qx[h],y=qy[h++];
      if(!(lit[y]>>x&1)){lit[y]|=1<<x;qx[t]=y;qy[t++]=x;order.push([y,x,-2]);}
      for(const [z,k] of adj[x]){const w=S[k][y];if(!(lit[z]>>w&1)){lit[z]|=1<<w;qx[t]=z;qy[t++]=w;order.push([z,w,k]);}}
    }
    return {grid:Array.from(lit),order};
  }
  return {test,deduce,check,trace,setScramblers,S,edges,n};
}

// Run a bombe over all 17,576 drum positions of one order. Positions run like the real drums:
// fast drum fastest (here the right-hand rotor).
function runOrder(order,mn,onStop){
  const b=Bombe(order,mn);const stops=[];
  for(let l=0;l<26;l++)for(let m=0;m<26;m++)for(let r=0;r<26;r++){const s=b.test(l,m,r);if(s){s.order=order;stops.push(s);onStop&&onStop(s);}}
  return stops;
}

// Letter frequencies of German, percent (Wikipedia, "Letter frequency"), for scoring decrypts.
const DE=[6.516,1.886,2.732,5.076,16.396,1.656,3.009,4.577,6.550,0.268,1.417,3.437,2.534,9.776,2.594,0.670,0.018,7.003,7.270,6.154,4.166,0.846,1.921,0.034,0.039,1.134];
function germanScore(s){
  // mean log-probability per letter under German unigram frequencies
  let t=0;for(const ch of s){t+=Math.log(DE[ch.charCodeAt(0)-65]/100);}return t/Math.max(1,s.length);
}


// From a bombe stop to a readable message.
// Given the drums' core offsets just before the crib (as the bombe finds them), the crib's place in the
// message and a guess at the rings, find the window positions the operator set at the start.
function startFrom(order,core,at,rings){
  let states=[core.map((v,i)=>mod(v+rings[i]))];
  for(let k=0;k<at;k++){
    const prev=[];
    for(const p of states)for(const dl of [0,1])for(const dm of [0,1]){
      const q=[mod(p[0]-dl),mod(p[1]-dm),mod(p[2]-1)];const t=step(order,q);
      if(t[0]===p[0]&&t[1]===p[1]&&t[2]===p[2])prev.push(q);
    }
    states=prev;
  }
  return states;
}
// Plug pairs as a 26-array (−1 = not known yet).
function readWith(order,rings,start,plugArr,cipher){
  // unknown plugs are treated as unplugged; returns text and, per letter, whether every plug it used was known
  const pm=plugArr.map((v,i)=>v<0?i:v);let pos=start.slice();let out='';const sure=[];
  for(const ch of cipher){const c=ch.charCodeAt(0)-65;pos=step(order,pos);const x=pm[c];const y=scramble(order,rings,pos,x);out+=A[pm[y]];sure.push(plugArr[c]>=0&&plugArr[y]>=0);}
  return {text:out,sure};
}
// German letter pairs: log-probabilities ×10 of the next letter given this one, with X standing for the
// gap between words (as in Enigma traffic). Built by build_bigrams.py from the 30,000 commonest German
// words in the wordfreq package, weighted by how often each is used.
const BIGRAM=[[-56,-28,-30,-44,-27,-42,-35,-36,-53,-78,-50,-23,-33,-18,-85,-53,-104,-26,-22,-29,-20,-59,-78,-33,-60,-58],[-29,-62,-77,-70,-6,-71,-50,-56,-25,-68,-73,-33,-75,-56,-39,-96,-121,-31,-36,-34,-33,-80,-57,-28,-61,-54],[-51,-97,-75,-66,-51,-109,-125,-1,-63,-125,-31,-62,-74,-98,-48,-97,-96,-68,-72,-67,-69,-104,-111,-50,-83,-125],[-20,-75,-71,-73,-9,-74,-74,-71,-17,-87,-77,-53,-76,-63,-41,-77,-131,-43,-56,-53,-33,-85,-59,-17,-69,-103],[-60,-40,-44,-44,-62,-49,-41,-35,-21,-96,-54,-34,-37,-16,-67,-63,-87,-15,-27,-36,-42,-67,-54,-18,-78,-62],[-21,-60,-65,-58,-20,-29,-43,-62,-30,-104,-69,-36,-60,-50,-28,-71,-118,-24,-49,-26,-18,-84,-65,-18,-90,-60],[-29,-68,-106,-74,-7,-70,-65,-59,-32,-84,-54,-32,-67,-50,-46,-87,-123,-29,-40,-31,-33,-100,-75,-17,-71,-74],[-21,-67,-95,-66,-17,-72,-69,-70,-32,-87,-61,-32,-40,-35,-32,-93,-115,-24,-45,-20,-42,-84,-46,-14,-73,-67],[-53,-48,-19,-46,-16,-54,-33,-40,-69,-108,-49,-37,-34,-14,-43,-63,-99,-33,-25,-25,-70,-51,-85,-36,-116,-56],[-8,-87,-102,-102,-10,-102,-74,-73,-61,-102,-86,-102,-84,-102,-28,-86,-102,-76,-79,-102,-22,-86,-102,-49,-102,-88],[-19,-65,-80,-85,-16,-56,-58,-62,-34,-116,-63,-25,-57,-51,-17,-70,-116,-31,-42,-23,-28,-78,-58,-23,-69,-59],[-23,-41,-48,-38,-16,-48,-44,-68,-19,-90,-53,-20,-54,-47,-36,-67,-126,-65,-28,-26,-35,-68,-69,-21,-62,-57],[-19,-47,-88,-67,-17,-63,-60,-79,-18,-108,-71,-54,-26,-65,-34,-43,-124,-77,-49,-39,-32,-93,-70,-12,-69,-77],[-35,-60,-60,-20,-23,-48,-29,-58,-31,-89,-45,-56,-63,-31,-42,-82,-110,-66,-35,-32,-41,-72,-65,-8,-79,-45],[-63,-36,-27,-33,-23,-38,-42,-34,-64,-64,-47,-24,-28,-16,-51,-41,-124,-21,-32,-36,-48,-54,-45,-24,-71,-52],[-18,-84,-62,-47,-21,-29,-86,-37,-24,-111,-68,-29,-72,-75,-24,-31,-111,-17,-42,-32,-33,-83,-84,-30,-68,-58],[-57,-73,-73,-73,-73,-73,-73,-73,-73,-73,-73,-59,-48,-73,-73,-73,-73,-56,-73,-73,-1,-73,-73,-33,-73,-73],[-28,-43,-45,-31,-21,-45,-40,-46,-31,-87,-41,-42,-46,-37,-35,-62,-101,-48,-33,-30,-33,-63,-50,-9,-69,-46],[-36,-57,-23,-69,-21,-67,-54,-55,-24,-91,-60,-54,-61,-71,-29,-38,-97,-65,-24,-17,-45,-71,-58,-13,-61,-65],[-30,-66,-71,-68,-14,-62,-57,-45,-28,-85,-76,-42,-62,-63,-39,-67,-106,-34,-35,-34,-36,-68,-45,-9,-63,-34],[-54,-47,-29,-50,-18,-27,-43,-51,-66,-100,-57,-44,-30,-13,-80,-49,-129,-25,-24,-29,-81,-69,-74,-24,-95,-65],[-37,-75,-91,-72,-11,-71,-70,-88,-21,-112,-112,-72,-90,-97,-8,-69,-112,-78,-71,-68,-75,-112,-72,-35,-82,-112],[-15,-91,-92,-80,-11,-91,-84,-65,-13,-77,-91,-76,-74,-69,-24,-100,-119,-79,-63,-84,-28,-119,-86,-42,-104,-119],[-26,-32,-54,-18,-26,-35,-32,-34,-26,-43,-35,-40,-30,-32,-44,-42,-75,-43,-25,-42,-30,-34,-28,-67,-76,-35],[-42,-51,-36,-51,-24,-91,-64,-91,-59,-91,-57,-36,-28,-38,-27,-27,-91,-36,-22,-45,-63,-65,-54,-8,-77,-70],[-36,-53,-83,-55,-16,-72,-71,-77,-26,-97,-81,-45,-75,-81,-43,-83,-115,-115,-79,-25,-9,-94,-27,-24,-73,-65]];
// P(next | two before), tenths of a nat below zero, one character per entry: value = code − 35.
const TRIGRAM_S="bXGd}}P}}}}E}U}}}*I,}}}T}}_Yrf'_EOP}^Psb[}}TALb}U7YWrz]}P}}$l}C}}}a}mx}Yv}}]u}HW}Z,S}l;e}TV}M}}HY3@\\Z7T}}[=GiHC7R}}<H4nes8>6>t}d}l\\e}D;4U}I}j}p}^}}H`+8c}C}[Pf}U+}SpI}}baNR}}\\H6P}e1}`R}}}?}}mO}}5;=e}})}a}l}D}}}}}IL[P}Y}R5T/}}}:5PdP]6}^&ppp;ppppppppp6ppppppppMppCj}};}}}R}P_}}O`}jZ&G}cF}CVEtK?_iwB}V1b}[_}x17mlj5\\ZBH}r7uuo7}Up7m[E}}K@b}},o}N]M3RP9ZKsBVd4`k}aECY}W2j?jjjjjjjjjj<A?jjjjj,Bjjj-jj9}d}AK}E5}}_f}C/}9BID}}A}}WWWWWWWWWWWWWWWWWWWW)WW/WW@<OH=IRpE}AKHPZu|OI6@f{.cJl}M}Rz}_Q}cyl}ma}}/Aw}}(blVrc}8|mJ5mvSY}Oo}VF5?ns.}?lG4aC.Nww}oXKW}M}X0Do}rB}sC}}}7}}}5}}}}}(}}a}}}}}DO},ppp;Lpp>pEpp??ppAMpIpp5ppzzzzAzzz*zzUzzVzzzzLzzV-GzQU}],}}}}}}JRSKP}GB}}}}+_}O}}_S}}}3}}}}}@}}}}}(}K?WHkL@@Ala?a}Y8Q:}}}3AI4poR?}9tAt;ttt2ttHttttt;tNttL62t9fff8ff3fffffffffffffff)ff8mmm3mmmHmmmmmmmm;DmBmm+mmUobLYQJQ4}JM^4`}m0;HbVL={M-lllGlll.ll<llElllllIll8llCH}}$}}MW}}U}}}}}F}}}}}U}}(zzzJzzzNzzzzzAzzzzzPzz/zzYP}v;}N}}}[5t2Pl}T-<}}}T}h>ooo%ooooooooo=ooooooooDoo;iii@iiiiiiiiF+iiiii/ii@ii:}}}-}}}-}}}}};}}f}}?}}Y}}6hhh@hhh>hhhhhhhhhhhhh)5hhGWzK;zzz%zzzzzzzzzzzzzzBzzMOF<:}JNh}}CJ>9}}8F1M}WBIbTTTTT0TTTTTTTTTTTTTTTTT)TTDDDDDDDDDDDDDDDDDDDDDDDDDD-}}\\6}}}0}}}}}A}}}}}6}}Ye}Kd7}Egh}?}e}}}=N}_\\)U}c<}}}}}}<}}aV}}}}}}}}XB}}bZ%}}}\\9N4b_}e}jIK/}}}1AL}}}Vh}c*cc2c7cccccccccccccccc;cc<zzz/zzzKzzPzz*zzzzzCzzCzzDDDDDDDDDDDDDDDDDDDDDDDDDDvvvv;vvvOvvEvvvvvG;vvvv&vS}}}}>}N}I}}}}}W}}}}}3}'X}}}Z_PSEK}}}}=<;}B}3:DH}}0}}WWWWWWWWWWWWWW1WWW4WWWW+WW;lGl7llGHllEGl*llllllll6lluuuuuuuuuuuuuuEuuuCu&uu4uuZ9}G}a}}`}}?\\5TW}HER}}})}}MMMMMMMMMMMMMMMMMMMMMMM(MMDDDDDDDDDDDDDDDDDDDDDDDDDDEc}a4fdeJ}\\EVMG}}LK3MsL,}b.xNU6TxVxxxRx@xxx=;4MQxDxxDDDDDDDDDDDDDDDDDDDDDDDDDDZ\\`o/^LWO}R=`Ykd}eC7Q}R-^S.zzz8zzz8zzzzz;zzzzz/zzEVzmmmmmmmmmmmmmmmmmmKmmmm#mmVV4VVVVVVVVVV*VVVVVVVVV4VVKIMBd`}ZM}};48;M}@MI;KZ5}}WWWWWWWWWWWWWWWWWWWW(WW1WWXXXXXXXXXXXXXXXXXXXX$XXXXX5sss-sss<sssOs0sssssDssMAspppMppppppppppppppIp(pp-ppMuuuPuuu/uuuuu0uuBEuEuu/uuJHrrrrrrrrr>=rr0r51<rrrFrrQQQQQQQQQQQQQQQ-QQQQQQQ-QQKKKKKKKKKKKKKKKKKKKKKKK)KKDDDDDDDDDDDDDDDDDDDDDDDDDDe8;eeeeeeeeeeeeee:eeeee'eeDDDDDDDDDDDDDDDDDDDDDDDDDD}KPXZMXQe}eeB9}m}?(NSMy=fL-rrr3rrrrrrrrrCrr=rr9rr5Mr>vvvvvv%vvvvvvAvvvvvvvv@vvJttt0ttC:ttOttttt,ttttt@9tfi^}_eywP}tR=1_m}+<MGy}<}d28ssssPsLssCsssssBss9ss,ss9Gss(ssssssssssssPss1ssOss5vvv)vvvDvvDvv:vvvOvvvv9vvW}Ic%kF}}}_tlHYj}FOW^]}]}_@fff,fffffBfffffffAffff,ff<ppppppppppppp5pp'ppMppIpp>}d};}}}'}}}}}P}}e}}6}}M}}8qqq/qqq2qqqqqqqqqqqAqq0qqG}}},}}}3}}}}}}}}}Q}-}}R}}o`*qS}Rq}}GEI?SI}2Na[}KEk_2pppppppppppppEppDpp7pp)ppDDDDDDDDDDDDDDDDDDDDDDDDDD6}}}.}}T4}e}}}>}}}}}5}};o}:W2aI}VSK}}NM}VH}QP9a[},}}CS^}6dT[D}a}U}cX}LYJUQY'}\\`edi?g}}_}IVM7c}}/K\\j}},}M@@h+2hhhhhhhhh9hhhhhhhh=hh0}}]3}}},}}}}}8}}}}}}}}V}}DDDDDDDDDDDDDDDDDDDDDDDDDDxxxxxxxxxxxIx6xxxx=xxxx&xxWWWWWWWWWWWWWWWWWWWW)WW.WW}[BGE}?Q}}@65:}Z}:A:BY}@}}Fkpo&}}gI}vI}LF}}AJDF}vH}mp}jqm}}'a}.}}}`}}h}Wa}}cr}@cKZ(xd`9}jGllC}}EWKLr[?c}}}fG}W[I9}U?[5}P}6RC}}_-}}5t}}83g}@}hOg}@o}AX96ri=}}@\\}}+d_}<}};mON}}CM:G}n<_}Gf|}1}}}Qe}<?CD}}.U8Q}vJ}m}LAHSXGX}}qCL*}f}f?7{}l;}\\8hhh&hhhhhhhhhhhhhhhhhh;hh4}}_E}n}[}kC}a1}}L],A}}J}}G@FC7J__I}V1QCS_}lK7Zop3|]:H}W;}u}J}}LTZLE}}Y\\V}}'prT_a@HXN\\RzT_pA[u}nGCXul&}W}9}PD}L}}}}<R?}F}/;UV}}2}}8}}}N:}CI}}=}Y@>}9S0<}}E}}qqqqqqqqqqqqqqqqqqqq#qqqqqLPgD>MMMLxMISC]\\}P@BM]P)}PMe@b6qrVJwh^c}KO}a78LqZ+}mKjX}5j}QE}}^ppVu}?R:\\u>1p0eU@K5CAifvhUG@um}:D-b}gC}T7}}}1}}}9}}}}},G}b}KS}}B}}4}j}.}n}3}}}p}6}}}Jd@}}>}}<}U}@}}}7}J}}}\\6}}}0@}}3JX{D{{5{{{{{{{OOT{{PR{{{{&{{9Y}d.}}}0}g}}}:}}}}}:}FI}}}Z5\\7}}6U}M3B8}}sI9hX^}Rw\\*ttt8tttCtttttttt<ttttt1ttJIpppppLppMpppppppppppp$ppwwwwQwwwwwwwwww0wGwwwww'ww`P__Phz@B}H?c,}}}5=SK}}9}vI}}}(l}jA}}`Y<[`}lR<N}j9}}1}}})}}F_}}}}}}}}5}}}}}Q}}3sss9sss0sssss-ssssssssBssV}EoAT=}}}I:}*o}}ACG}d}L}>LLLL(LLLLLLLLLLLLLLLLLLLLL8lllllllIlF)ll5llDlllll?ll3}}}7}}}2}}}}};}}}}}.}}LS},ttt*tttttttttttttttQtt:tt6}}}*}}}=}}}}}}}}}}}0}}O}}}}_}C}}W}}T-}DW}}+N?[}}Ol}0jjjjjjjjjjEjj1jj6Ej3jjCjjDDDDDDDDDDDDDDDDDDDDDDDDDD+}}}.}}}9}}}}}F}}}}};}}X}uDD;}E}XWD}TSO}TU}}R-RQL0}LPc}q4c}d>}}?Z}}t}CGlMlP(sh}}[}$}fVw}rcx>}}}JKe}}}i}}8]]]']]]]]]]]]]]]]]]]]]6]]*ooo-oooLoooooooooooMoo?ooTTTTTTTTTTTTTTTTTTTTTTT%TTWWWWWWWW4WWWWWWWWWWWWWW'WWHttt2ttt6ttttttttttt*tt:tt}6}gA}Orc}}?O,}d}3GJY}}EgV+qqqNqqqqqqAqqqqqNqKKqq,JqNNNNNNNNNNNNNNNNNNNNNNN'NN8kkk,kkkkkkAkk>kkkkkkkk-kk^@}RcEB?V}RAF.XX};9Pt}D9}U1pppppppppHpppppp*ppBpp4ppIuuu*:uuJuuuRuQuu4Puuuu8Lu.zzzAzzzzzz@zzOzzzT/LzP3zUk/da3UB}}}VBV5=W}T=Fei}e}}#aaaaaaaaaaaaaaaaaaaaaaaaa}}}}#}}}}}}}}}H}}}}}}X}}}}3}}}.}}}-}}}}}L}}}}}<}}S}}5(ss;sssssssssCsssssAssDss8}}}+}}}4}}}}}:}}}Y}<}}?}}}}}Y8}G}T}}6W>:}};L1RYY8}}___________-______-____4__DDDDDDDDDDDDDDDDDDDDDDDDDD5}}}8}}};}}}}}.}}}}}/}}\\}}=ETbYNJSjkTJPkgM}XN.YXF,}Tg}}}3}}t}}}q}}V}}}}}f}}%}}V}Ik<}}}U}}SL1}}}JC)}}}n_}RRRR0RRRRRRRRR*RRRRRRRRRRRkkkk&kkkHkkkkkDkkFkk9kkCkkDDDDDDDDDDDDDDDDDDDDDDDDDDoooooooooooo+oo.ooCoooo4oollll#lllllllllllllllIlllll[2bV9<g]b}i9O=ik}GG2<emV{}'xxx9JxxSxxUxxJxx>xx@xxPxx]]]]]]]9]]]]]]]]]]]]]]]%]]Izzz%zzzzzzzVzzzzBzzzzz>zz^WavfVrb9}_LJ,[i}5LaG}|2_f:ttttttttttttt,tt2tt2ttAttAPvv%vvvvvvvvvvvvPvvGvv?vv-uuu+uuS?uuuuu<uuuuuuuu@uuTx<k,PEl}}c<K0dX}L@JuW}S}v$eeeeeeeeeeeeeeeeeeeeeeAee}}}}$}}}}}}}}}E}}B}}}}}J}}4^}}3imh6}\\h}}Ak}KV;?si3}c9}}})}}}B}}_V}a}}}YJH}}1}}Iqlh+}lM>}}C`eSs}dM?<uk2}_sKBR/=}En}`;F0YO}KJIYfOVw}.________________;_____)__LLLLLLLLLLLLLLLLLLLL)LLLLLQe}a-]\\L=}jLbcXm}`N@G}l-}RUe?}3}f[L}jSk}]O}}}*WOV7}}o]|}6e}pA}}Ngk|}}jA[L}l&}f[J`c4ZUHe}}1E.}[}HF?}}}`}}gggg)ggggggggg+ggggggggggg0}}}*}}}5}}}}}G}}}}}B}}bi}DDDDDDDDDDDDDDDDDDDDDDDDDDsAsJssAsssss@ss7ss+:Kss6ssTxxx&xxxBxxxxxSxxxxx5xxCxx}O}gR}J}}}\\.E4`}}EC=}}}0}bVo`}0m}}P}}Ca`}}}VP(B}dF[}c}}}]}}#z}G}}}i}}qol}}}_}}F}}d'}]}@}}_QkW}}`RQ=}}8o}}HbB}SIL{o}=UE}}}:;Spoc)}}Dc}}3-}};}}P}}K}}`_1Xd}IY}L}}}+}hPI|DSiIs}}XJ;E}}0}}f}}}B}}}i}h}:4}}}'}Z[}}j}}||||>|||3||||||||||||||&||%WWWWWWWWWWWWWWWWWWWWWWWWW2}}}2}n}Q}e_i}B}}V^CI^k,}}QUY8<C`T9}t2FLIv}}GBM_Q2][Gi}gJ}xtL}s]0]WS}zdp`}o'}}N^m;/JBZK}R[VJg}}bGFVd^,}Oh}g[N}[}}}}Oq$}o}NTJ}h}@}}J}}}@E}DC}};X}S/}XCJH}}4}7____________________(__.__MYJ1E_C}W}<ZNWWo}TRG]}}*}}Ve4}B}vRN}UVTtWO}`:*cnu9}jBded5uNZ?}kXi_g_}TF;Ixf*[F{{{{{{{{{{{{%C{{{{6{{{{V{{9}}}*}}}7}}}}}i}}}b}}}}0}}<lll?@ll%lllllllllllllllllwSww?wwwBwwwwwLwwwwSwww%wwPPPPPPPPPPPPPPPPPPPPPPP&PPOe}}-}}},}}}V}I}}}}WLe}7}G}}MoA}S+}hZ}OE}K}t_}m`j,d^LLLLLLLLLLLLLLLLLLLLLLL(LLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDS}e.n_Wc}}A};A}n}VM.}lEA}}DDDDDDDDDDDDDDDDDDDDDDDDDDWWWWWWWWWWWWWWWWWWWWWWW%WWXXXXXXXXXXXXXXXXXXXXXXX$XXcccccccccccc(<cccc@cccc7c>DDDDDDDDDDDDDDDDDDDDDDDDDDLLLLLLLLLLLLLLLLLLLLLLL(LLDDDDDDDDDDDDDDDDDDDDDDDDDDNNN'NNNNNNNNNNNNNNNNNNNNNNDDDDDDDDDDDDDDDDDDDDDDDDDDA3L}?}P0S`R}}?}_}C9}9}}ER}LLLLLLLLLLLLLLLLLLLLLLL(LLDDDDDDDDDDDDDDDDDDDDDDDDDDUUUUUUUUUUUUUUUUUUUUUUU%UURRRRRRRRRRRRRRRRRRRRRRR&RRDDDDDDDDDDDDDDDDDDDDDDDDDDWKXA8}9ch}}7]+}V}BB\\}e_Z}}(MMMMMMMMMMMMMMMMMMMMMMMMMDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLLLLLLLLLLLLLLLLLLLLLLL)LL}V`SCR}hNvnC:+nH}?J@9r}GO}&nnnHnnnnnn6nnnnnnnnJnn>nn:^^^^^^&^^^^^^^^^^^^^^^:^^ZZZZZZZZZZZZZZ&ZZZZZZZZ4ZZh}}}n}vG-}g?e0}d};TLx`}6\\}HvSvQvvvvvvJvvvvvSvv%vQvv=8Qtt+tttttttttttt;ttttt.tt/ppp)ppppppppp;ppppppppCppX}PP=]P}}}}>P)TM}6>J}}}H}YDDDDDDDDDDDDDDDDDDDDDDDDDD?ppp*pppMppppp5ppppp4pp:pp-}}}1}}}0}}}}}K}}}}}>}}Ue}/uuuBuuuRuuuuuKuuuuuHuu(uu+{{{8{{{:{{{{{2{{Y{{:{{S{{\\]Rk0^oQ}}dH-4VF}KCYszsO}}hhh<hhhh;hh)hh@hhhhhFhh5hhDDDDDDDDDDDDDDDDDDDDDDDDDD-}}}0}}}/}}}}}E}}}}}N}}`}}3QA}H\\}E<}YVU}LI}YQ5}LJ.}}P}}}4nsq2}}Xr}Aa}H`}=pf,}q}\\P}2}SYa}}<@/}V}3?Hg}}S}}````<```0``````````````(``;ttt;ttGAtttttttttNt/tt+ttDDDDDDDDDDDDDDDDDDDDDDDDDDiiiiiiiiiii=ii9=iiiiiii&iiCsss(sssCsssssssssss2ss@ssz\\LI5P<d^}`^K0}V}B8@7\\eIVnD}}}1S}}S_}dh}`}}P-_H}]1}Ua}}}}}}#c}}}}}Q}}}}}}}}\\}}G[}i0}mfC}eba[Im}cP[;}k*}i\\AMW[XBO4}UeE3_l}:?CI]o3c}<}}},SB}I}}SV}[d}BH5U}}3}}Jf}})}}}J}}R}}V}};X5O}}:}}-ttt*tttDtttttBttttttttOLtQ]+a3X@}t}PgN;OXvsB@gV}P}J$_________________________A}}}.}}}K}}O}}1}}Q;[I}C6}}Ok}}*wQ}BsU}hgRz}}@7Hb}2]\\1[}}2_}_S}}}^}N}}}GNB}},}}E}}G1}}}H}}}}}}}}}^}}}}'}}XGAU5}8Ed}KTGBVT}=0HNRM@[}=uuu4Ou4Duu=uu=uu@Q=7uu=uuDDDDDDDDDDDDDDDDDDDDDDDDDD@www&www4wwwwwwwwwwwwwwEww]f?uSn}ed}g}q}9e}ZrCo}P&v}Oblo+}vfH}YY[T_t}^OiB}U+}lmIGM3E@}ZpX}J.}b}\\4=}}}N}`>ttt)ttt.tttttIttttttttMtt8sss&sss@sssssHsssssNssPssDDDDDDDDDDDDDDDDDDDDDDDDDDzzzMCzzzUzzz4AOOzF0Ozz@.zzE<}}2}WT?}]}}}M}}}}Y=}U+}}g}6\\?oIaJdd2\\/uk}?DBV}kBa]D}}}+}}<;}}I}}?}}K}}2}}T}}__<.___;___9___________.__sIss*sss:ssGsssss=BsHss3ss}qYLU|g83}}Ie.ub}5LI{}}=er'www6wQwwwwwwwHww6SwwwwOww4zzz&zzzSzzzzzUzzzzzzzz>zz2hhh+hhhhhhh=h>hhhhhhhh9h?h{:]J}X}}}[Cp>`}}:D(j}}X}}MMMM(MMMMMMMMMMMMMMMMMMMMMoooo&oooooooooCoo7oooooBooE}}}B}}}'}}}}}A}}}}}5}}C}}Rh}}'}}gO}xNonZ}}}N3D}}?_t)uuu9uuu.uuuuuuuuuuuuuuIuuqFW;.}f\\ZjEWA4Yf}7D?W\\}M}]@b}}6-}T?}}5}}?}}OOKB}}@}}DDDDDDDDDDDDDDDDDDDDDDDDDDGii/Diiiiiiiiiiiii7Biii+iiG}H];}}XZ}}T}}@M}}},M^N.}}}^}}5}l\\X}iG}}}}}kM}}`g&}h}}Y}/r}s}}}M[:}}}]*:}}}h}}ZZZZ(ZZZZZZZZZZZZZZZZZZ.ZZ:ppp)pppppppppCpppKpppp0ppLLLLLLLLLLLLLLLLLLLLLLL(LLMqqqqqqqqqqqqqqqqq95qqq'qqiiiiAiii8iiiiiiiiiii&iiDii}Q-W=}T?`Xp=C>|Q}NO8?f}B}W/}d}-}}}<}}=}}N}}@}}8}}]}}V}}}0}}(F}QT}}K}}}dZ}}}NT}Xk}}1pd`JveM}cZu}VQ\\Q|R'b}oRkhdrcGO}}M>0m}}6DGBrZ.kw)}m}H}}}V}}@g}9}}D}8F}}?}\\Oz}}-a}pSinH}`d|}R@FV}b*}}*}}}-}}}T}}]}}9}}}}}d}}d`}\\|(}9b:}}}MiMUTg}e9HkR}L}f&jjj6jjjjjjjjjCjjjjj@jjjjjKQ}},FjOR}rEXbK}}CD3E}b6}}2}}}=}}}(}}}}}<}}}}}}}}_W}(}}}8}}}6}}}}}>}}}}}P}}O}}Qer}3}ocR}xZ}}O|}}F6S_})]ai](pCl}}`}kQ<P}[};KBoCUE}s.qq7C<qHqqqAqq7qq;qqAqqCqqVVVVVVVVVVVVVVVVVVVV%VVVVV=}}}2}}}0}}}}}U}}}}}8}>3D}BM4i7_ObDisa_}IImhh1VjU0iaC}}V+PXOD|p>{UTv}D?_R}A4raM}}e>tF}_}pXL0}n}+P9}}}[}}H{{{&{{{O{{{{{3{{{{{{{{K{{-}}}+}}}=}}}}}:}}}}}Q}}W}}DDDDDDDDDDDDDDDDDDDDDDDDDDuuuuRuuuuuuE3uKuuuRuuuu&uuJ}}}.rq}8njL`}F}}}}K<rK.glwT26Lww@wwI6S9wQw?B<EwwFww<Lc^/}fh>J}6j}V}}]KSV}B0m}]}n}k}}$W}?}}}t}}}}ie}}^}}Mp]n%}k}O}f}}}W}}jc}>}}A[}}Z@N}><@p}WAU/nU}57B}_^SshN}}}=+}}B}}}]}=}}}Z7Q}}4}}3}}}0}U_5}}AiMN}}7UYh}}8\\}F}}o;}}hQ}}1d*O}}H]LS}}>}}QRB7vvKvvvv6v.vvv<8Hvvv?vvDvvv$vvvGvvvvvRvvvvvvvvvvv4}}}H]}}J}SS\\}B}}7K69}}0Y}KnDFEI7}9}K+a\\Fe}yZLHX}GWM@L}}=jo}@}n}*rM?}}ou}kp2p}Bup??YUwLrWQlA[}}hEGhh}'^P}}}<[H8}}}34FNL>}AK:}a}=}}2}a}93};I}kWY}M;}iP?M}}8Z}DDDDDDDDDDDDDDDDDDDDDDDDDDHF]8CK;KBhPP>Ld`}LA3TuS3[UTnO}<r^_>}PWaZKR}},4h}^4qgC\\}}2V}A>}}_}}9p}]D6c}E5_:}SKNY}L}E}}E}6}H}.@3}D}<}}<}}}(}]}3}}}}};}}}}}Z}}N}}<X}R9}}},H}U}A:}}}C}}}}6}}nnnn1>nnHnnnnnnnnnnnnnn'nn3oA:=oooooBooo@ooo9oooo-ooL}}}+}}}+}}}}}]}}}}}>}}W}}=gHX6}Jgj}PJ\\:nF}24BEhd?^SVVVV(VVVVVVVVVVVVVVVVVV0VVjjjjjjj8jjjjjj>jjj=jjjj&jj:yyyy7yyyyyyyyyyyySyyyy&yyR}PTW}Z}I}A@}7_a}+W?W}}9hD;}hg.}}VD}i5}}I}}}R?D}}2}}TTTTTTTTTTTTTTTTT)TTTTT/TT2}}};}}}.}}}}}7\\}R}}}}}9=}M}MX&}f}}}}IjFM[}GA=d}}T}SDDDDDDDDDDDDDDDDDDDDDDDDDDeeeeeeeeBe8eeeeeeeeeeB';ee'}}}5}}}@}}}}}:}}}}}C}}Vba>aaa-aaaaaaaaa;aaaaa:aa.aa^^^^^^^^^^^^^^6<^^^^^.^,^^}}YQH}}gS}L,TDSI}35@\\}SL}}U}Z})e}}D}}C}}D}}}B>f}}3O}DDDDDDDDDDDDDDDDDDDDDDDDDD4}}}4}}}6}}}}},}}}}}<}}Z}}O}}}C}}}N}}}}}H}}}Z:}}})1}IM}^2X[}5}}`P}EeYU9]HZf.}d}5Xa=W}X}}d=M,}P}<G7}}}U}YWW4WWW-WWWWWWWWWWWWWWWW.WWVVVVVVVVVVVVVVVVVVVVVVV%VVDDDDDDDDDDDDDDDDDDDDDDDDDDeeeeeeeeeeeeeeeee.e=eee)eeoooooooo#oooooooooooooooooLLLLLLLL(LLLLLLLLLLLLLLLLLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDKKKKKKKKKKKKKKKKKKKKKKK)KKTTTTTTTTTTTTTTTTTTTTTTT%TTDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDNNNNNNNNNNNNNNNNNNNNNNN'NNDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD+}}}+}}}@}}}}}B}}}}}}}}}}}DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDuO@>9F9NL}KEJ7xT}PB<3apHba>k}}(}r}=}}K}qF}};KN>}}Fb}T}}}F}}$_}`l}}T}}o}}U}}Tk}Nflh({hsA}kasJXq}XXlc}e0v}M_>L]PEX3}OQG0{Vs@@JE^i5nc3k}}5}j}M}}L}S3}}LR?8}}4}}8h}s)\\}gA}}Ch[`}}E_HI}t5d}+}}}0}}}8}}}}};}}}}}A}}mY}Hb4X3A=qm}FMO6P[}h9;VM}Y}a)hhh+hhhhhhhhhhhhhhhhhhhhh<d}}0}kdI}}3W\\KW}LA:=}Z6}Y1a}T4}}m+}}}}}@r}}P}P}}Ca}/h}}2}le6}}S}}@}}}NV<}}5b}=SiQ1k}UH}}}r}L}}}BCOso*}jZ<CF9AFFZJ\\@CD_>}M5<TR\\=]F7}}}/6]WQ}}J}}A}}2O}?}}M}}[[[[[[[[[[[[[[[[[[[[$[[[[[6li},}c_8}aO[JD}}}AED}}<B}Ff3z@u\\gB}qgjz>E}ur,@pj:}}Pm}}1icS?}}MWRZ[}BC[M^h*WcR]@M/CSF]}O{9.}E}ODV}}}h}t=}}}/}}}/}}}}}1}}}}BW}}L}}-}}}+}}}9}}}}}G}}}}jB}}J}}aaaaaaaa8aaaaaaaaaaaaaa%aaC{{{{{{{{{{{{{{{{{FV{{S${{<Mo}-R^V=}}HccH}}}a=?}M2}bSR<\\<Z1JK}cH1?v^}JP<GqwAa}0Z}}1}}}6}}I}NZ}}9}}4}}L}}f}}}}}}#l}}}}}`}}l}}}}}d}}4yyy0yyy<yyyyDUyy.Vyyyy>yyggWmVef<3}X?J2xWc7HC]t}5t}3|||<|||@||@||5||<||.||J||:\\}}%}}}S}}L}}c}}F}}}`}B}}-}}}1}}}9}}be}4}}}}ZO}}>}}_k/R.vJ}}}KW[4Jz}jHBbR}]}s$dddAddddddddddddddddddddd2}}}9}}}<}}A}}@}}9}T0}}DC}+}}}@}}}-}}}}};}}}}}L}}P}}-}}}E}}}4}}}}}N}}}H}-}}J}}&xxx=xxxHxxxxx>xxxxxDxxGxx|YZYLIGNzxu4L5iV}ClqV^@,}J4v}G;}}V/}}T}}@}}0}}Hph\\v}___________<________%_____/}}},Y}}=}}}}}}}}}}}6}}FV}KSNx,tdn?}}Lm[Xa}kc9Rfh-jo8n|l0g_a@}rS\\rIt}C[}Cel+qpbL+d9}dcU}kJF2}>}IHn}c}F}d?xxx+xxxxxxxxx4Kxxxxxxx/xx4}}})}}}8}}}}}G}}U}}M}}=}}DDDDDDDDDDDDDDDDDDDDDDDDDD}}4P}}}}}}}<5@}}}:-}}}}B}}I}}})}}}8}}}}}}}}}}Z/}}H}}EKY>4W5\\Q}M<P7}\\};L9Eg}Lfl+{{{.{{W={{W{{{{{C{{B{{I{{vvvvvvv+vvvvvv=vvvvvDvv+vvJyyy%yyyUyyyyyAyyCyyyyy@yy[}Tphi\\GB}j@P0}k}2JCWp}/}w1}}},}}}8}}F}}<}}C]}@}}J}}6S}}*}}}}}}/}}_}}S}}^}}P}}6}mg*}}}<}}RRY9}}Lm}F}e=[}PiR}:Q1}r}>P=D3TzV:G}=}W}Y$hhhAhhhhhhhhhhhhhhhhhhhhh1rrrrrrrErrBrr:rr+rr>rrFrrB}}}8}}}%}}}}}P}}}}nP}}N}})}}}4}}}U}}I}};}}}}}7}}L}};}}}*}}},}}}}}M}}}}}}}}}}}fDCB=EOXS}V=C=UA}3AAGh]6d}HzzzIMz6zzz9zzOzzA;z0zz0zzUUUUUUUUUUUUUUUUUUUU%UUUUU,}}}3}}}5}}}}}7}}}}}>}}a_}@W,XKXV_eoXUVwZ@}^S=kZZ/}YHTlY'PLVP}cDt}NO}V]}Q}T4f}IQ[@1SYX`}v_H,}f}7N@s}}X}}yyyy-yyyVyyyyy6yyyyyyyy+yy*}}}6}}}5}}}}}4}}}}}M}}Z}}KKKKKKKKKKKKKKKKKKKKKKK)KK}}}}}}}}}}}B}}}*}NM}}}}+}}i`gJ3s^}M}mBoijg}}f+>}V4}}}}}HQ}Y}}}}0}D}}}.E4R}[>V}Dd}},}}bCS}6}S}}}LB;W`T6d}b}r}f}}$i}@}}}}}}}}i}}}so}L}}Q)}N}/}}}}}E}}ST}}}CHX}}5>QoVK=u}}DX9}f},AI}x}G}}TS}p=R?RM|ZORR_b}NH?W{U'}RDc}},}[FM}}G}OVd}MJA=n}/}K<}}}3}}}:}}FRRF}}*}La}}D}}yyM=5y=yyyyDy9yOyy/;yPy>yD$XXXXXXXXXXXXXXXXXXXXXXXXXD}}}D}}}T}}P}}B}}=}+/}_K}\\;h}81]V]5XXCR}UY}MO6T^j=kIMU}hBJGhO}fXFp[N}{DYexU&}YU[q)WU2pP}Lm_dp}}h@?tgjH}ikkkkkkkkkkkkkkkkk/G-kkk/kkY}}K6R_]]}}U}}g/}WP,}}}<}}DDDDDDDDDDDDDDDDDDDDDDDDDDTb57DSBkM}_WZPBj}[IEEee-hD?OJUAPAXG}YO^YWU}T0>bnL-}RStqg/e}VC}}FbiAx}V4CK}}1j>jjjj=jjjjjjj4&jjjjjjjjjjjjvvvv.vvv<vvvNv*vvOvvvvv@vv/ppp(pLp?pppppppppppppppppllll-llDlllllllllllH2ll.ll\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\8\\\\\\\\%\\\\WHzz2Lzz,zzzzSzzzzzW6zz8zL}}[TM}Q}}}O:T4}}}:M*}}}>}}```````````````````````$``QQQQQQQQQQQQQQQQQQQQQQQ&QQcccc@ccc?ccccccccc3cccc'cc]zr}}}[tq}}ZQC}}}$Qd}}}Av}d*ddddddddd-ddddd<ddddddddeeeeee;eeee)eeeeeeeeeee.eeTTTTTTTTTTTTTTTTTT%TTTTTTTPqK<&}^}Z}]J}J^g}PGJ}^}U}WDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD=cccccccccc(ccccccc3ccc:ccRRRRRRRRRRRRRRRRRRRRRRR&RRLLL(LLLLLLLLLLLLLLLLLLLLLL}}}nK}a}m}n@=)}}}0lq}}}`}nfffffffffffff<fffffffff$ffDDDDDDDDDDDDDDDDDDDDDDDDDD]]]]1]]]]]]]]]:]]]]]]]](]]ccccccccccccccccccc=ccc$ccggggggggggg,ggggggggggg(gg````-``````2:`````7````8``DDDDDDDDDDDDDDDDDDDDDDDDDDccccccccccccccccccccccc#ccDDDDDDDDDDDDDDDDDDDDDDDDDDYYYYYYYYYYYYYYYYYYYYYYY$YYDDDDDDDDDDDDDDDDDDDDDDDDDDrhH{7TP?f}lEwA}q}-0`}{}Hb}WWWWWWWWWWWWWW'WWWWWWWW3WWVVVVVVVVVVVVVV-VVVVVVVV*VVaaaa/:aaaaaaaa>aa,aaaaa=aa}TOPc}>S/}}>a3}}}1DT}}}\\}}WWWWWWWWWWWWWW4WWWWWWWW'WW]]]]]]]]]]]]]]]]]]]]]]]$]]/ppp9ppp.ppppp6ppppppppCAp}}BR-tU}{}g>`E}}}-=O}}}w}}dddd%ddddddddd8dddddddddddWWWWWWWW4WWWWWWWWWWWWWW'WW'fffBfffBffffffffffffff3ffEhhhhhhhhhhhhhhhhhhhhhh$hhlllllllllll2llllllBllll&ll_I;XCZa2}}}4RMZ}}1}}o[S7}ZOOOOOOOOOOOOOOOOOOOOOOO'OODDDDDDDDDDDDDDDDDDDDDDDDDD7bbb0bbb4bbbbb>bbbbbbbb/bbrrrr<rrrrrF@rrOrrrrMrrr%rr;^^^^+^;^^^^^^4^^^^^^^^7^^}}T}.}}}}}}S};}Z}*@Z}}}j}}DDDDDDDDDDDDDDDDDDDDDDDDDD[[[[46[[[[[[[[[[[[[[[[//[[DDDDDDDDDDDDDDDDDDDDDDDDDDLLLLLLLLLLLLLLLLLLLLLLLLL(DDDDDDDDDDDDDDDDDDDDDDDDDDk9U[NY^^f}O4A4}W}DYZ-nrQ}v>n{g)}jz6uwBj{G}}>mqBlrScT7j^BHo}.H}m>Jc3b}IKeLir>a}2}}p,z}w0{}}v|Iy}Mx{By}\\v}lPT_|d[O+}qQT?}k}27HG[fMt{6n[`<g}v<}{C{{<k}3rz-}zX}}<p}}(|hr@}}@_mJt}9}t>}}[f})tuk6}o}6}}qb};u}di[J}}Tdz{m4Utsj:[}jd6.ol}P3Z}h}V}}+|}}-}mlb}}}x}?{}oy}8z}V}|2w|}6lav@}|;YP/t}>u}=rk[{s.z{}.zg}3}_pqu=m}|tfBz}Pe}0rrs3}tv-}}wc}=z}gos;}}Rc}2v}o8wxz-}}}{}7n}Yd}7}}T{}m7d/<9k9ryENYDjB};JVWckL}f3z[\\9E}HJ}_<mq6j}0MxCs}Ql}[}}}}}}}}}}}Q}}}}Y}}$}}E}}7euv+|{R8}yvyp:o}wla7rlLivB}6}5}u\\1}aner5@}yq7LmoTWe4nr}4}o:>_tkw}8{}3Xk=SUILufq}s9k}P}}ea;&}a}ROp}zqS}}N}}{.hjz8}}i}})w}tj}v}iW}}2}}x/}wb/}}oj}<}}v}z=}z_}}HFz?zzzz;zzGVzzMzzzzzGz'Lz@}}}<}}}S}}}}}'}}}}MON}5}}GY}h9}}}D}}}}}T}}}}z'}:Xj}kkBkkkk@kkk.E0kkkAkkkkk7Dk/ccc2ccccccccc3cc1ccccccccqqqqCqq$qqqHqqqqqqqqqqqqqqbbbb?bbb9bbbb.bbb:bbbbb-bb@}}}}}}}}}}X}B}V}%G}}}}A}}DDDDDDDDDDDDDDDDDDDDDDDDDDVVVVVVVV%VVVVVVVVVVVVVVVVVDDDDDDDDDDDDDDDDDDDDDDDDDDZZZZZZZZZZZZZ,Z7ZZ3ZZZZ5ZZDDDDDDDDDDDDDDDDDDDDDDDDDD\\\\\\\\\\\\\\\\\\\\\\(\\\\.\\\\\\\\\\\\\\\\\\\\\\>8qq3qqq<qqFqq7MqqMGq9N5qqM4yyAyyyQyyyU4H+yyyyRyy<yy-o>>@ooLBooooB:oooo;Joo9oozzzzzIGzzzzzzFzzz0zI)zzAzzGzzz2zzz1zzzzRFzzzH:Szz.zzDDDDDDDDDDDDDDDDDDDDDDDDDD>rrr5rrr'rrrrrNrrrrrGrrBrr[}\\}9}}}4}}Y}}}}}}P)}}}6}}hhhhhhh&=hhhhhhhhhhhhhh8hh1WWWWWWWWWWWW/WWWWWWWWW.WWUUUU/UUUUUUUUU)UUUUUUUUUUU______________%_____8_____DDDDDDDDDDDDDDDDDDDDDDDDDDLLLLLLLL)LLLLLLLLLLLLLLLLL-QQQQQQQQQQQQQQQQQQQQQQ,QQ}US}/}](}}}bWU}e}G}}G}}F}}>xxx@xxxExxRxxxxxxxx/xx)xxZZZZZZZ$ZZZZZZZZZZZZZZZZZZQvvv%7vvvvvvvvvvvvvvvvvvvvhyon}}tH-}sDL0}J}>HcA}}9}}5fffffff>ffAffCff'ffffffffgggg%ggg>gg8gggggggggggggg+```*`````````````````````;}K_*R6}j}}ZB@\\G}KCD}Q}R}}'OOOOOOOOOOOOOOOOOOOOOOOOO:]]]:]]]]]]]]]]]]+]]]]]0]]O}}}8}}}%}}}}}P}}}}}}}}}}}6ccc=ccc'ccccccccccc?ccccc*]]],]]]]]]]]]]]]]]]]]]]]]}}J}2}+}}}}DN6FW}LC}}}}Q}}[[[[[[[[[[[+[[5[[[[[/[[[[[DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD__'________________1______}}}}1}}}b}}O}}}}}}}}}}}&}}yYaSLODV}}PR7Bkp}8?YxU]*}aQQQQ-QQQQQQQQQ-QQQQQQQQQQQ8}}}*}}}0}}}}}N}}}}}R}}<}}DDDDDDDDDDDDDDDDDDDDDDDDDDdddddddddd05:6d7ddddddd7dd-lll3lll?llCllIlllllGll0ll";
const TRIGRAM=new Int8Array(17576);for(let i=0;i<17576;i++)TRIGRAM[i]=-(TRIGRAM_S.charCodeAt(i)-35);
// Mean log-probability per letter under the triple table (the reader's sense of 'German').
function trigramScore(text){
  let t=0,n=0;
  for(let i=2;i<text.length;i++){t+=TRIGRAM[(text.charCodeAt(i-2)-65)*676+(text.charCodeAt(i-1)-65)*26+text.charCodeAt(i)-65];n++;}
  return n?t/n/10:-99;
}
function bigramScore(text,sure){
  let t=0,n=0;
  for(let i=1;i<text.length;i++){
    if(sure&&!(sure[i]&&sure[i-1]))continue;
    t+=BIGRAM[text.charCodeAt(i-1)-65][text.charCodeAt(i)-65];n++;
  }
  return n?t/n/10:-99;
}
// Guess the fast and middle rings (they only decide *when* the middle and left rotors step) by reading
// the letters whose plugs are known. Returns candidates, best first.
function guessRings(order,core,at,plugArr,cipher,useAll){
  // The fast ring decides when the middle rotor steps; the middle ring only when the left one does
  // (and the double step). So find the fast ring first with the middle ring at A, then the middle ring for the four best fast rings.
  const tryRings=(rings,res)=>{
    for(const start of startFrom(order,core,at,rings)){
      const r=readWith(order,rings,start,plugArr,cipher);
      res.push({rings,start,score:bigramScore(r.text,useAll?null:r.sure),text:r.text});
    }
  };
  const a=[];for(let rr=0;rr<26;rr++)tryRings([0,0,rr],a);
  a.sort((x,y)=>y.score-x.score);
  const res=[];const fast=[...new Set(a.map(x=>x.rings[2]))].slice(0,4);
  for(const rr of fast)for(let rm=0;rm<26;rm++)tryRings([0,rm,rr],res);
  res.sort((x,y)=>y.score-x.score||x.rings[1]-y.rings[1]);
  return res;
}
// Fill in unknown plug pairs by hill-climbing the German letter-triple score: a crude stand-in for a
// person reading the decrypt and spotting words. Only letters the bombe left open are touched. A move
// plugs two open letters together, unplugs a pair, or moves one end of a pair to another letter.
function completePlugs(order,rings,start,plugArr,cipher,maxPairs){
  const fixed=plugArr.map(v=>v>=0);
  const free=[];for(let i=0;i<26;i++)if(!fixed[i])free.push(i);
  let cur=plugArr.map((v,i)=>v>=0?v:i);
  const score=a=>trigramScore(readWith(order,rings,start,a,cipher).text);
  const pairs=a=>{let n=0;for(let i=0;i<26;i++)if(a[i]>i)n++;return n;};
  let best=score(cur);
  for(let round=0;round<40;round++){
    let gain=null;
    for(let x=0;x<free.length;x++)for(let y=x+1;y<free.length;y++){
      const a=free[x],b=free[y];const t=cur.slice();
      if(t[a]===b){t[a]=a;t[b]=b;}
      else{
        if(t[a]!==a)t[t[a]]=t[a];
        if(t[b]!==b)t[t[b]]=t[b];
        t[a]=b;t[b]=a;
        if(pairs(t)>maxPairs)continue;
      }
      const s=score(t);if(s>best+1e-9&&(!gain||s>gain.s))gain={s,t};
    }
    if(!gain)break;cur=gain.t;best=gain.s;
  }
  return {plugs:cur,score:best};
}
// The whole route from a bombe stop to a message: rings from the known plugs, then the missing plugs,
// then the rings again with every plug in, then the plugs once more.
function solveFromStop(order,core,at,plugArr,cipher,maxPairs){
  const cands=guessRings(order,core,at,plugArr,cipher);
  const tried=new Set();let best=null;
  for(const g0 of cands){
    // three fast-ring candidates are usually enough; if nothing reads yet, keep going through all 26
    if(tried.size>=3&&best&&best.score>-3.3)break;
    if(tried.has(g0.rings[2]))continue;tried.add(g0.rings[2]);
    let g=g0,c=completePlugs(order,g.rings,g.start,plugArr,cipher,maxPairs);
    // read every ring setting again with all the plugs in, and redo the plugs if a better one shows up
    let alt=null;
    for(let rm=0;rm<26;rm++)for(let rr=0;rr<26;rr++){
      const rings=[0,rm,rr];
      for(const start of startFrom(order,core,at,rings)){
        const sc=trigramScore(readWith(order,rings,start,c.plugs,cipher).text);
        if(sc>c.score+1e-9&&(!alt||sc>alt.sc))alt={rings,start,sc};
      }
    }
    if(alt){g=alt;c=completePlugs(order,g.rings,g.start,plugArr,cipher,maxPairs);}
    if(!best||c.score>best.score)best={rings:g.rings,start:g.start,plugs:c.plugs,score:c.score};
  }
  best.text=readWith(order,best.rings,best.start,best.plugs,cipher).text;
  return best;
}
const api={trigramScore,solveFromStop,startFrom,readWith,completePlugs,guessRings,bigramScore,BIGRAM,A,toN,toS,mod,ROTORS,REFLECTOR_B,NAMES,ORDERS,NOTCH,plugMap,step,scramble,crypt,crashes,menu,Bombe,runOrder,innerTable,germanScore,DE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Enigma=api;
})(typeof window!=='undefined'?window:globalThis);
