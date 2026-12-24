// Checks plate.js against other people's numbers. Run: node check.js
'use strict';
const P = require('./plate.js');
const pct = (a, b) => ((a / b - 1) * 100).toFixed(3) + '%';
// 1. Free square plate, Poisson 0.225: Table 1 of the Bristol paper (N = 48), given as (omega a^2)^2 for half the side.
const table = [12.4552, 25.9900, 35.6495, 80.9341, 80.9341, 235.500, 235.500, 269.437, 320.969, 375.420];
const sq = P.solve(P.SHAPES.square.poly(), 0.225).lambda.slice(3);
console.log('square, nu = 0.225'); table.forEach((v, i) => { const r = 4 * Math.sqrt(v); console.log('  ', sq[i].toFixed(3), r.toFixed(3), pct(sq[i], r)); });
// 2. Free circular plate, Poisson 0.33: exact solution from Bessel functions J and I and Kirchhoff's edge conditions.
const nu = 0.33;
function J(n,x,s){let t=1;for(let k=1;k<=n;k++)t*=x/2/k;let r=0;for(let k=0;k<80;k++){r+=t;t*=s*x*x/4/((k+1)*(k+1+n))}return r}
const d=(n,x,s)=>(n?J(n-1,x,s):s*J(1,x,s))-(n?n/x*J(n,x,s):0);
function det(n,x){const M=s=>{const f=J(n,x,s),g=x*d(n,x,s),L=s*x*x*f; // r=1: laplacian = s k^2 f
 const mr=L-(1-nu)*(g-n*n*f); const v=s*x*x*g+(1-nu)*n*n*(f-g)*1; return [mr,v]};
 const [a,b]=M(-1),[c,e]=M(1);return a*e-b*c}
const out=[];for(let n=0;n<8;n++){let p=det(n,.3);for(let x=.31;x<9;x+=.01){const q=det(n,x);if(p*q<0){let a=x-.01,b=x;for(let i=0;i<50;i++){const m=(a+b)/2;det(n,a)*det(n,m)<=0?b=m:a=m}out.push([a*a,n])}p=q}}
out.sort((a, b) => a[0] - b[0]);
const exact = out.flatMap(([l, n]) => n ? [l, l] : [l]), ci = P.solve(P.SHAPES.circle.poly(), 0.33).lambda.slice(3);
console.log('circle, nu = 0.33'); exact.slice(0, 16).forEach((v, i) => console.log('  ', (ci[i] / 4).toFixed(3), v.toFixed(3), pct(ci[i] / 4, v)));
// 3. No reference exists for the other outlines, so compare polynomials of degree 24 (the page) with degree 28.
console.log('largest change from degree 24 to 28 over the first 60 modes');
for (const s in P.SHAPES) {
  const a = P.solve(P.SHAPES[s].poly(), 0.29).lambda, b = P.solve(P.SHAPES[s].poly(), 0.29, { degree: 28 }).lambda;
  let w = 0; for (let i = 3; i < 63; i++) w = Math.max(w, Math.abs(a[i] / b[i] - 1));
  console.log('  ', s, (100 * w).toFixed(2) + '%');
}
