// node last-year/check.js : dates against known ones, and every claim on the page that can be computed.
const C=require('./cal.js'),{T,N,days,route,best}=require('./towns.js');
let bad=0;const ok=(w,a,b)=>{const p=JSON.stringify(a)===JSON.stringify(b);if(!p)bad++;console.log(p?'ok  ':'FAIL',w,JSON.stringify(a),p?'':'wanted '+JSON.stringify(b))};
const J=(y,m,d)=>C.jdn(y,m,d),G=(y,m,d)=>C.jdn(y,m,d,true),t=j=>{const x=C.date(j);return[x.y,x.m,x.d]};
ok('JDN of 1 Jan 2000',G(2000,1,1),2451545);ok('4 Oct 1582 is followed by 15 Oct',G(1582,10,15)-J(1582,10,4),1);
ok('weekday 15 Oct 1582',C.weekday(G(1582,10,15)),'Friday');
let r=true;for(let j=J(1100,1,1);j<J(1800,1,1);j++){const a=C.date(j),b=C.date(j,true);if(C.jdn(a.y,a.m,a.d)!==j||C.jdn(b.y,b.m,b.d,true)!==j)r=false}ok('round trip 1100-1800',r,true);
ok('Easter 1245 (Poole: 16 April)',t(C.easter(1245)),[1245,4,16]);
ok('Easter 2026',C.say(C.easter(2026,true),true),'5 April');ok('Easter 2027',C.say(C.easter(2027,true),true),'28 March');
ok('Easter Sundays fall on Sunday',[1245,1246,1321,1570].map(y=>C.weekday(C.easter(y))),['Sunday','Sunday','Sunday','Sunday']);
ok('Easter 1570',t(C.easter(1570)),[1570,3,26]);
const Y=(k,j)=>C.year(j,T[k][3]);
ok("Poole's walk",[Y('venice',J(1245,3,1)),Y('florence',J(1245,3,10)),Y('pisa',J(1245,3,25)),Y('aix',J(1245,4,5)),Y('paris',J(1245,4,15))],[1245,1244,1246,1245,1244]);
let one=true;for(let j=J(1200,1,1);j<J(1300,1,1);j++)if(Y('pisa',j)-Y('florence',j)!==1)one=false;ok('Pisa always one ahead of Florence',one,true);
ok('Candlemas 1321 in Holland is 1322',C.year(J(1322,2,2),'easter'),1321);
ok('Sion fire 30 Jan 1545 is 1544 in Delft',C.year(J(1545,1,30),'lady'),1544);
ok('10 Feb 1570 up the road',['easter','jan','lady','jan','lady','jan'].map(s=>C.year(J(1570,2,10),s)),[1569,1570,1569,1570,1569,1570]);
ok('27 March 1570',['easter','jan','lady'].map(s=>C.year(J(1570,3,27),s)),[1570,1570,1570]);
ok("Delft's 1581, 25 March to 31 Dec, days",J(1582,1,1)-J(1581,3,25),282);
ok('French 1244 in days',C.easter(1245)-C.easter(1244),378);ok('French 1245 in days',C.easter(1246)-C.easter(1245),357);
ok('Amsterdam minus Utrecht 1665',C.jdn(1665,12,20)-C.jdn(1665,12,20,true),10);
for(const[w,a,b,d]of[['Brabant',[1582,12,14],[1582,12,25]],['Holland',[1583,1,1],[1583,1,12]],['Gelderland',[1700,6,30],[1700,7,12]],['Utrecht',[1700,11,30],[1700,12,12]],['Friesland',[1700,12,31],[1701,1,12]],['Drenthe',[1701,4,30],[1701,5,12]]])ok(w+' switch is seamless',G(...b)-J(...a),1);
const s=J(1244,12,25);
for(const p of[30,75]){const b=best(s,s+364,p);console.log(p+' km/day: best',b.n,b.way.map(x=>x.k+' '+C.say(x.j)+(x.hit?'*':'')).join(', '));
 const w=['pisa','genoa','aix','vienne','paris'];let d=0;for(let i=1;i<w.length;i++)d+=days(w[i-1],w[i],p);console.log('  Pisa to Paris',d,'days; Venice-Florence',days('venice','florence',p),'Florence-Pisa',days('florence','pisa',p))}
let D=0;['pisa','genoa','aix','vienne','paris'].reduce((a,b)=>(D+=N[a][b],b));console.log('km Pisa-Paris',D|0);
process.exit(bad?1:0);
