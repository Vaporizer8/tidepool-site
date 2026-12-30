// Where things were in 1245, the roads between them, and a search for the best possible year of travelling.
(function(g){
const Cal=g.Cal||require('./cal.js');
// id: name, lon, lat, style, label side, note
const T={
 burgos:['Burgos',-3.70,42.34,'era','r','Castile counted from 38 BC, so its clerks were 38 years ahead of everyone. Its year turned on 1 January.'],
 barcelona:['Barcelona',2.17,41.39,'lady','r','Catalonia had given up the Spanish count in 1180 and turned its year on 25 March.'],
 london:['London',-0.12,51.51,'lady','l','England turned the year on 25 March from the 12th century until 1752.'],
 bruges:['Bruges',3.22,51.21,'easter','t','Flanders turned its year at Easter.'],
 paris:['Paris',2.35,48.86,'easter','l','The French king’s clerks turned the year at Easter, a different day every time.'],
 nijmegen:['Nijmegen',5.86,51.84,'xmas','t','Guelders turned the year at Christmas, always.'],
 cologne:['Cologne',6.96,50.94,'easter','r','Cologne used Easter from the 1220s and went back to Christmas in 1310.'],
 trier:['Trier',6.64,49.75,'lady','l','Trier turned the year on 25 March.'],
 mainz:['Mainz',8.27,50.0,'xmas','r','Mainz turned the year at Christmas.'],
 metz:['Metz',6.18,49.12,'lady','l','Metz went with Trier: 25 March.'],
 basel:['Basel',7.59,47.56,'xmas','r','Basel turned the year at Christmas.'],
 lausanne:['Lausanne',6.63,46.52,'lady','l','Lausanne turned the year on 25 March, though Basel used Christmas.'],
 vienne:['Vienne',4.87,45.52,'xmas','l','The Dauphiné turned the year at Christmas.'],
 aix:['Aix',5.45,43.53,'lady','b','Provence. Poole’s traveller finds 1245 here in spring. I couldn’t find which day the year turned, so I’ve guessed 25 March and don’t count it as a New Year.'],
 genoa:['Genoa',8.93,44.41,'xmas','l','Genoa turned the year at Christmas.'],
 milan:['Milan',9.19,45.46,'xmas','t','Milan turned the year at Christmas.'],
 venice:['Venice',12.34,45.44,'mar1','r','Venice turned the year on 1 March, and kept doing so until the Republic fell in 1797.'],
 pisa:['Pisa',10.40,43.72,'pisa','b','Pisa turned the year on 25 March too, but nine months before our 1 January, not three months after. It was always exactly one year ahead of Florence.'],
 florence:['Florence',11.26,43.77,'lady','r','Florence turned the year on 25 March, and only stopped after a decree of 1749.'],
 bari:['Bari',16.87,41.13,'sept','l','Bari had kept the Byzantine habit of starting on 1 September, four months early.']};
const E='burgos-barcelona burgos-paris barcelona-aix aix-genoa aix-vienne vienne-lausanne vienne-paris vienne-milan genoa-milan genoa-pisa milan-venice milan-florence milan-lausanne milan-basel lausanne-basel lausanne-paris venice-florence florence-pisa florence-bari basel-metz basel-mainz metz-trier metz-paris trier-mainz trier-cologne mainz-cologne cologne-nijmegen cologne-bruges nijmegen-bruges paris-bruges bruges-london paris-london'.split(' ').map(s=>s.split('-'));
const rad=Math.PI/180;
function km(a,b){const[,x,y]=T[a],[,u,v]=T[b],h=Math.sin((v-y)*rad/2)**2+Math.cos(y*rad)*Math.cos(v*rad)*Math.sin((u-x)*rad/2)**2;return 2*6371*Math.asin(Math.sqrt(h))}
const DETOUR=1.25,N={};
for(const k in T)N[k]={};
for(const[a,b]of E)N[a][b]=N[b][a]=km(a,b)*DETOUR;
const days=(a,b,pace)=>Math.ceil(N[a][b]/pace);
function route(a,b,pace){const D={[a]:0},P={},Q=new Set([a]);
 while(Q.size){let u=null;for(const q of Q)if(u===null||D[q]<D[u])u=q;Q.delete(u);if(u===b)break;
  for(const v in N[u]){const d=D[u]+days(u,v,pace);if(!(v in D)||d<D[v]){D[v]=d;P[v]=u;Q.add(v)}}}
 const r=[b];while(r[0]!==a)r.unshift(P[r[0]]);return r}
const newYear=(k,j)=>k!=='aix'&&Cal.begins(j,T[k][3]);
// Most New Year's Days one traveller can be present for in the days from..to, starting anywhere.
function best(from,to,pace){const ks=Object.keys(T),B={};let top=null;
 for(let j=from;j<=to;j++)for(const k of ks){let b=null;
  if(j===from)b={n:0,p:null};
  const c=B[k+(j-1)];if(c)b={n:c.n,p:c};
  for(const u in N[k]){const c=B[u+(j-days(u,k,pace))];if(c&&(!b||c.n>b.n))b={n:c.n,p:c}}
  const hit=newYear(k,j);const s={n:b.n+hit,p:b.p,k,j,hit};B[k+j]=s;if(!top||s.n>top.n)top=s}
 const way=[];for(let s=top;s;s=s.p)if(s.hit||!s.p||s.p.k!==s.k)way.unshift(s);return{n:top.n,way}}
g.Trip={T,E,N,km,days,route,newYear,best};
if(typeof module!=='undefined')module.exports=g.Trip;
})(typeof window==='undefined'?globalThis:window);
