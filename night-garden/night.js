// One night, 1-2 August at 52° N, 5° E: where the sun and moon are, how much light there is,
// and how much of seeing is done by rods. No drawing here; runs under Node too.
(function(root){
const R=Math.PI/180, LAT=52.1*R, SUN_DEC=18*R, SOLAR_NOON=13.76; // summer time
// The moon is made up but consistent: 131° ahead of the sun, five nights after full.
const MOON_DEC=2*R, MOON_TRANSIT=29.0;
function altaz(dec,hours){           // hours since transit; azimuth from north, clockwise
  const H=hours*15*R, s=Math.sin(LAT)*Math.sin(dec)+Math.cos(LAT)*Math.cos(dec)*Math.cos(H), alt=Math.asin(s);
  const az=Math.atan2(-Math.cos(dec)*Math.sin(H), Math.sin(dec)*Math.cos(LAT)-Math.cos(dec)*Math.cos(H)*Math.sin(LAT));
  return [alt/R,(az/R+360)%360];
}
const sun=t=>altaz(SUN_DEC,t-SOLAR_NOON), moon=t=>altaz(MOON_DEC,t-MOON_TRANSIT);
// Illuminance in lux. Anchors: 400 at sunset, 3.4 at -6°, 0.002 for a moonless clear night; the rest is a smooth guess.
const LUX=[[-90,.002],[-18,.002],[-12,.012],[-6,3.4],[-.83,400],[6,5000],[60,90000]];
function sunLux(a){
  for(let i=1;i<LUX.length;i++) if(a<=LUX[i][0]){const [a0,l0]=LUX[i-1],[a1,l1]=LUX[i],k=(a-a0)/(a1-a0);return Math.exp(Math.log(l0)*(1-k)+Math.log(l1)*k)}
  return 90000;
}
const moonLux=a=>a>0?.1*Math.sin(a*R)*Math.min(1,a/6):0;
// Rod share of vision at luminance L in cd/m² (Krawczyk et al. 2005, after Hunt)
const rods=L=>.04/(.04+L);
// Linear sRGB → [what cones call brightness, what rods call it], both 1 for white.
function brightness(c){
  const [r,g,b]=c,X=.4124*r+.3576*g+.1805*b,Y=.2126*r+.7152*g+.0722*b,Z=.0193*r+.1192*g+.9505*b;
  return [Y,Math.max(0,Y*(1.33*(1+(Y+Z)/X)-1.68))/WHITE];
}
const WHITE=1.33*(1+(1+1.089)/.9505)-1.68;
// The slider: twilight gets most of the track, the last bit is a whole day going by.
const TRACK=[[0,21.4],[.42,24.4],[.6,27],[.95,30.2],[1,45.4]];
function clock(u){u=((u%1)+1)%1;for(let i=1;i<TRACK.length;i++)if(u<=TRACK[i][0]){const a=TRACK[i-1],b=TRACK[i];return a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0])}}
function track(t){for(let i=1;i<TRACK.length;i++)if(t<=TRACK[i][1]){const a=TRACK[i-1],b=TRACK[i];return a[0]+(b[0]-a[0])*(t-a[1])/(b[1]-a[1])}return 1}
const api={sun,moon,sunLux,moonLux,rods,brightness,WHITE,clock,track};
if(typeof module!=='undefined')module.exports=api;else root.Night=api;
})(this);
