/* The five small boards. */
(function(){
'use strict';
const {Board,T,copyBit,addBit,countBit}=Marbles,{View,Roller,INK}=MarbleView,S=MarbleSound;
const $=q=>document.querySelector(q),num=(b,a)=>a.reduce((n,g,i)=>n|b.s[g]<<i,0),set=(b,a,n)=>a.forEach((g,i)=>{b.s[g]=n>>i&1});
const rnd=n=>Math.floor(Math.random()*n);

function lesson(id,b,hopper,o){
  let queue=0;
  const say=()=>{$('#r-'+id).innerHTML=o.say()};
  const v=new View($('#c-'+id),b,Object.assign({hoppers:[hopper],pad:[1,1.3,1,.6],maxCell:60,
    onTap(x,y){if(r.m)return;if(x<0||y<0||x>=b.w||y>=b.h)return;const g=b.g[y*b.w+x];if(g<0||o.may&&!o.may(g))return;b.s[g]^=1;v.flash.set(g,performance.now());if(o.touched)o.touched();say();v.ask()}},o.view));
  const r=new Roller(v,{hopper:()=>hopper,speed:()=>queue>1?26:o.speed||5,
    log(e,val){if(e==='flip')S.click(b.s[val]);if(e==='bell')S.bell(val);if(o.log)o.log(e,val)},
    done(res){if(v.o.tray&&res.out)v.piles[res.x]=(v.piles[res.x]||0)+1;if(o.done)o.done(res);v.trail=[];queue--;say();return queue>0}});
  const drop=n=>{if(!r.m&&queue<=0){if(o.before)o.before();queue=0}if(queue<20)queue+=n;say();r.go()};
  const d=$(`[data-drop=${id}]`);d.addEventListener('click',()=>drop(1));
  const m=$(`[data-many=${id}]`);if(m)m.addEventListener('click',()=>drop(10));
  const nw=$(`[data-new=${id}]`);if(nw)nw.addEventListener('click',()=>{if(r.m)return;o.fresh();v.piles={};say();v.ask()});
  say();return {v,r,say};
}
const tag=(x,v,s,px,py,size,col,al)=>v.say(x,s,px,py,size,col,al);

{ // one switch
  const b=new Board(5,3),g=b.link('the switch','acc');b.put(2,0,T.CHUTE).put(2,1,T.TOGGLE,g).put(1,1,T.CHUTE).put(3,1,T.CHUTE).put(1,2,T.CHUTE).put(3,2,T.CHUTE);
  let v=null;v=lesson('one',b,2,{view:{tray:true,pad:[1,1.3,1,2.1]},speed:3.5,
    say(){const l=v?v.v.piles[1]||0:0,r=v?v.v.piles[3]||0:0;return l+r?`The switch says <b>${b.s[g]}</b>. Left <b>${l}</b>, right <b>${r}</b>. ${l+r>3?'They stay even, or differ by one, for as long as you care to go on.':''}`:'The switch says <b>0</b>. The next marble goes left.'}});
}
{ // counter
  const b=new Board(5,9),a=[];for(let i=0;i<4;i++)a.push(b.link('worth '+(1<<i),'acc'));
  b.put(2,0,T.CHUTE);a.forEach((g,i)=>countBit(b,2,1+2*i,g));
  let n=0;
  lesson('count',b,2,{speed:7,may:()=>false,done(){n++},
    view:{pad:[1,1.3,1,.4],over(x,v){a.forEach((g,i)=>{tag(x,v,'worth '+(1<<i),4.05,1.55+2*i,.42,INK.mute);tag(x,v,b.s[g],4.05,2.15+2*i,.72,b.s[g]?INK.acc:INK.mute)})}},
    say(){const k=a.filter(g=>b.s[g]).map(g=>1<<a.indexOf(g)).reverse();return `The switches say <b>${num(b,a)}</b>${k.length>1?' ('+k.join(' + ')+')':''}. Marbles so far: <b>${n}</b>.${n>15?' That’s '+(n>>4)+' × 16 more than it can hold.':''}`}});
}
{ // copy
  const b=new Board(5,10),A=[],B=[];for(let i=0;i<3;i++)A.push(b.link('blue '+i,'bus'));for(let i=0;i<3;i++)B.push(b.link('orange '+i,'acc'));
  b.put(2,0,T.CHUTE);for(let i=0;i<3;i++)copyBit(b,2,1+3*i,A[i],B[i]);set(b,A,5);
  lesson('copy',b,2,{speed:6,may:g=>A.includes(g),fresh(){let n;do n=rnd(8);while(n===num(b,A));set(b,A,n)},
    view:{pad:[.8,1.3,1.2,.2],over(x,v){for(let i=0;i<3;i++){tag(x,v,'worth '+(1<<i),4.1,1.5+3*i,.4,INK.mute);tag(x,v,b.s[A[i]],4.1,2.15+3*i,.66,INK.bus);tag(x,v,b.s[B[i]],4.8,2.15+3*i,.66,INK.acc)}}},
    say(){const p=num(b,A),q=num(b,B);return `Blue says <b>${p}</b>, orange says <b>${q}</b>. ${p===q?'The same, and blue is still there.':''}`}});
}
{ // add
  const b=new Board(7,14),A=[],B=[];for(let i=0;i<4;i++)A.push(b.link('orange '+i,'acc'));for(let i=0;i<4;i++)B.push(b.link('blue '+i,'bus'));
  b.put(2,0,T.CHUTE);for(let i=0;i<4;i++){addBit(b,2,1+3*i,B[i],A[i],false,!i);b.put(2,3+3*i,T.CHUTE);b.put(4,3+3*i,T.CHUTE)}b.put(2,13,T.CHUTE);b.put(4,13,T.CHUTE);
  set(b,A,6);set(b,B,7);let was=null,over=false;
  lesson('add',b,2,{speed:5,before(){was=[num(b,A),num(b,B)];over=false},touched(){was=null;over=false},fresh(){set(b,A,1+rnd(15));set(b,B,1+rnd(15));was=null;over=false},
    done(r){over=r.x===4;S.bell(over?0:4)},
    view:{pad:[.6,1.3,2,.2],over(x,v){for(let i=0;i<4;i++){tag(x,v,'worth '+(1<<i),7.05,1.5+3*i,.4,INK.mute);tag(x,v,b.s[B[i]],7.05,2.2+3*i,.7,INK.bus);tag(x,v,b.s[A[i]],7.8,2.2+3*i,.7,INK.acc)}
      tag(x,v,'no carry',1.3,3.45,.36,INK.mute,'center');tag(x,v,'carry',5.7,3.45,.36,INK.mute,'center')}},
    say(){const p=num(b,A),q=num(b,B);
      if(!was)return `Orange <b>${p}</b>, blue <b>${q}</b>. Together that should be ${p+q}.`;
      const s=was[0]+was[1];if(p!==(s&15))return `${was[0]} + ${was[1]} …`;
      return `<b>${was[0]} + ${was[1]} = ${s}</b>${s>15?`, but four switches only go up to 15. So orange says ${p}, and the marble comes out on the right to tell you that a 16 is missing.`:'. Orange has the answer, and blue is still there. Drop another and it adds again.'}`}});
}
{ // drawers
  const b=new Board(16,17),A=[b.link('address, worth 1','mar'),b.link('address, worth 2','mar')],D=[],M=[];
  for(let i=0;i<4;i++)D.push(b.link('blue, worth '+(1<<i),'bus',{trunk:15.4}));
  for(let w=0;w<4;w++){M.push([]);for(let i=0;i<4;i++)M[w].push(b.link('m','mem'));set(b,M[w],[3,14,9,6][w])}
  b.put(7,0,T.CHUTE);b.put(7,1,T.GATE,A[1]);b.across(6,3,1);b.across(8,11,1);b.down(3,2,2);b.down(11,2,2);
  for(const x of[3,11]){b.put(x,3,T.GATE,A[0]);b.across(x-1,x-2,3);b.across(x+1,x+2,3);b.down(x-2,4,4);b.down(x+2,4,4)}
  for(let w=0;w<4;w++)for(let i=0;i<4;i++)copyBit(b,1+4*w,5+3*i,M[w][i],D[i]);
  const btn=[...document.querySelectorAll('[data-a]')];let got=false;
  const l=lesson('mem',b,7,{speed:8,before(){got=false},done(){got=true},touched(){got=false;mark()},
    view:{pad:[.6,1.3,1.6,1.1],over(x,v){for(let w=0;w<4;w++)tag(x,v,`${w}: ${num(b,M[w])}`,1.5+4*w,17.55,.6,num(b,A)===w?INK.mar:INK.mem,'center');
      for(let i=0;i<4;i++)tag(x,v,b.s[D[i]],15.75,6.6+3*i,.8,INK.bus)}},
    say(){const a=num(b,A);return got?`Drawer ${a} held <b>${num(b,M[a])}</b>, and now the blue rods say <b>${num(b,D)}</b>.`:`The address is <b>${a}</b>. The blue rods say <b>${num(b,D)}</b>.`}});
  const mark=()=>btn.forEach(x=>x.setAttribute('aria-pressed',+x.dataset.a===num(b,A)));
  btn.forEach(x=>x.addEventListener('click',()=>{if(l.r.m)return;set(b,A,+x.dataset.a);got=false;mark();l.say();l.v.ask()}));mark();
}
})();
