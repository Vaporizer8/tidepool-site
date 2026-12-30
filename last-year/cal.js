// Calendars and year styles. A day is a Julian Day Number (an integer count of days), so every calendar is a
// different name for the same day. Works in the browser (window.Cal) and in node.
(function(g){
const f=Math.floor;
function jdn(y,m,d,greg){const a=f((14-m)/12),Y=y+4800-a,M=m+12*a-3;
 return d+f((153*M+2)/5)+365*Y+f(Y/4)+(greg?-f(Y/100)+f(Y/400)-32045:-32083)}
function date(j,greg){let b=0,c;if(greg){const a=j+32044;b=f((4*a+3)/146097);c=a-f(146097*b/4)}else c=j+32082;
 const d=f((4*c+3)/1461),e=c-f(1461*d/4),m=f((5*e+2)/153);
 return{y:100*b+d-4800+f(m/10),m:m+3-12*f(m/10),d:e-f((153*m+2)/5)+1}}
function easter(y,greg){if(!greg){const a=y%4,b=y%7,c=y%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7,k=d+e+114;return jdn(y,f(k/31),k%31+1)}
 const a=y%19,b=f(y/100),c=y%100,h=(19*a+b-f(b/4)-f((b-f((b+8)/25)+1)/3)+15)%30,l=(32+2*(b%4)+2*f(c/4)-h-c%4)%7,m=f((a+11*h+22*l)/451),k=h+l-7*m+114;
 return jdn(y,f(k/31),k%31+1,true)}
// Each style: which day the year begins in calendar year y, and which number it is then given.
const S={
 jan:{name:'1 January',start:(y,g)=>jdn(y,1,1,g),num:y=>y},
 mar1:{name:'1 March',start:(y,g)=>jdn(y,3,1,g),num:y=>y},
 lady:{name:'25 March',start:(y,g)=>jdn(y,3,25,g),num:y=>y},
 pisa:{name:'25 March, nine months early',start:(y,g)=>jdn(y,3,25,g),num:y=>y+1},
 easter:{name:'Easter',start:(y,g)=>easter(y,g),num:y=>y},
 sept:{name:'1 September',start:(y,g)=>jdn(y,9,1,g),num:y=>y+1},
 xmas:{name:'Christmas Day',start:(y,g)=>jdn(y,12,25,g),num:y=>y+1},
 era:{name:'1 January, counted from 38 BC',start:(y,g)=>jdn(y,1,1,g),num:y=>y+38}};
function year(j,style,greg){const s=S[style];let y=date(j,greg).y;if(j<s.start(y,greg))y--;return s.num(y)}
const begins=(j,style,greg)=>S[style].start(date(j,greg).y,greg)===j;
const MONTHS='January February March April May June July August September October November December'.split(' ');
const DAYS='Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
const say=(j,greg)=>{const t=date(j,greg);return t.d+' '+MONTHS[t.m-1]};
const weekday=j=>DAYS[((j%7)+7)%7];
g.Cal={jdn,date,easter,S,year,begins,MONTHS,say,weekday};
if(typeof module!=='undefined')module.exports=g.Cal;
})(typeof window==='undefined'?globalThis:window);
