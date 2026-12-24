// Rival colonies on the processor: the fallback when there is no usable graphics card,
// and the version that runs in Node. Same rules as gpu.js, on a smaller dish.
(function(root){
const CAP=30,TAU=Math.PI*2,SA=TAU/8,TA=0.61,DEP=5,DROP=0.3;
const COL=[[245,196,0],[255,92,80],[40,200,180],[150,110,255]];
// where the starting patches go: one big blob per species, or a scatter of small ones
function patches(W,H,K,layout,rnd=Math.random){
  const out=[];
  if(layout==='scatter'){
    const n=K*Math.max(3,Math.min(80,Math.round(W*H/(110*110)/K))),r=Math.sqrt(W*H/n/Math.PI)*0.8;
    for(let i=0;i<n;i++)out.push([rnd()*W,rnd()*H,r]);
  }else for(let k=0;k<K;k++){const a=k*TAU/K-TAU/4+(K===2?TAU/4:K===4?TAU/8:0);
    out.push([W/2+Math.cos(a)*W*0.26,H/2+Math.sin(a)*H*0.28,H*(K===4?0.15:0.17)])}
  return out; // patch i belongs to species i % K
}
class CpuDish{
  constructor(W,H,COUNT,rnd=Math.random){
    this.W=W;this.H=H;this.N=COUNT;this.rnd=rnd;this.K=3;this.steps=0;
    this.T=new Float32Array(4*W*H);this.T2=new Float32Array(4*W*H);
    this.x=new Float32Array(COUNT);this.y=new Float32Array(COUNT);this.a=new Float32Array(COUNT);this.s=new Uint8Array(COUNT);
  }
  seed(K,layout){
    const{W,H,N,rnd}=this,ps=patches(W,H,K,layout,rnd);this.K=K;this.T.fill(0);this.steps=0;
    for(let i=0;i<N;i++){const j=i%ps.length,p=ps[j],t=rnd()*TAU,d=Math.sqrt(rnd())*p[2];
      this.s[i]=j%K;this.x[i]=((p[0]+Math.cos(t)*d)%W+W)%W;this.y[i]=((p[1]+Math.sin(t)*d)%H+H)%H;this.a[i]=rnd()*TAU}
  }
  // a pinch of spores: a few cells from all over the dish land here as species k
  drop(gx,gy,r,k){
    const{W,H,N,rnd}=this,q=Math.min(0.1,DROP*Math.PI*r*r/(W*H));
    for(let i=0;i<N;i++)if(rnd()<q){const t=rnd()*TAU,d=Math.sqrt(rnd())*r;
      this.x[i]=((gx+Math.cos(t)*d)%W+W)%W;this.y[i]=((gy+Math.sin(t)*d)%H+H)%H;this.s[i]=k}
  }
  step(P){
    const{W,H,N,K,x:X,y:Y,a:A,s:S,rnd}=this,T=this.T,sd=P.dist,hate=P.hate,hunt=P.hunt;
    const sense=(k,x,y)=>{x=Math.floor(x);y=Math.floor(y);if(x<0)x+=W;else if(x>=W)x-=W;if(y<0)y+=H;else if(y>=H)y-=H;
      const j=(y*W+x)*4,own=T[j+k];return own-hate*(T[j]+T[j+1]+T[j+2]+T[j+3]-own)};
    for(let i=0;i<N;i++){
      let x=X[i],y=Y[i],a=A[i],k=S[i];
      if(hunt){ // a cell standing in its hunter's scent may be won over; species h hunts species h+1
        const h=(k+K-1)%K;if(rnd()<hunt*T[((y|0)*W+(x|0))*4+h]/CAP)k=S[i]=h}
      const f=sense(k,x+Math.cos(a)*sd,y+Math.sin(a)*sd),l=sense(k,x+Math.cos(a-SA)*sd,y+Math.sin(a-SA)*sd),r=sense(k,x+Math.cos(a+SA)*sd,y+Math.sin(a+SA)*sd),q=rnd();
      if(f>l&&f>r){}else if(f<l&&f<r)a+=q<.5?-TA:TA;else if(l>r)a-=TA*q;else if(r>l)a+=TA*q;
      x+=Math.cos(a);y+=Math.sin(a);
      if(x<0)x+=W;else if(x>=W)x-=W;if(y<0)y+=H;else if(y>=H)y-=H;
      if(x>=W)x=0;if(y>=H)y=0; // float32 rounding can land exactly on the edge
      X[i]=x;Y[i]=y;A[i]=a%TAU;
    }
    for(let i=0;i<N;i++)T[((Y[i]|0)*W+(X[i]|0))*4+S[i]]+=DEP;
    const d=P.decay/9,O=this.T2,R=W*4;
    for(let y=0;y<H;y++){const a=(y?y-1:H-1)*R,b=y*R,c=(y<H-1?y+1:0)*R;
      for(let x=0;x<W;x++){const l=(x?x-1:W-1)*4,m=x*4,r=(x<W-1?x+1:0)*4;
        for(let q=0;q<K;q++){const v=(T[a+l+q]+T[a+m+q]+T[a+r+q]+T[b+l+q]+T[b+m+q]+T[b+r+q]+T[c+l+q]+T[c+m+q]+T[c+r+q])*d;O[b+m+q]=v>CAP?CAP:v}}}
    this.T2=T;this.T=O;this.steps++;
  }
  // draw through a view {x,y,z}: centre in dish pixels and zoom; the dish wraps round, so tile it
  paint(cv,view){
    const{W,H,T}=this;
    if(!this.off){this.off=document.createElement('canvas');this.off.width=W;this.off.height=H;this.octx=this.off.getContext('2d');this.img=this.octx.createImageData(W,H)}
    const px=this.img.data;
    for(let j=0;j<T.length;j+=4){
      let r=0,g=0,b=0,w=1e-6,tot=0;
      for(let q=0;q<4;q++){const v=T[j+q],e=v*v,c=COL[q];tot+=v;w+=e;r+=c[0]*e;g+=c[1]*e;b+=c[2]*e}
      const s=Math.min(1,Math.sqrt(tot)*0.2);
      px[j]=18+(r/w-18)*s;px[j+1]=14+(g/w-14)*s;px[j+2]=6+(b/w-6)*s;px[j+3]=255;
    }
    this.octx.putImageData(this.img,0,0);
    const c=cv.getContext('2d'),k=cv.width/W*view.z,x0=cv.width/2-view.x*k,y0=cv.height/2-view.y*k,tw=W*k,th=H*k;
    for(let x=((x0%tw)+tw)%tw-tw;x<cv.width;x+=tw)for(let y=((y0%th)+th)%th-th;y<cv.height;y+=th)c.drawImage(this.off,x,y,tw,th);
  }
  // share of the ground each species holds (strongest scent wins the pixel; faint ground counts for nobody)
  sample(cb){cb(this.held())}
  held(){
    const n=[0,0,0,0],T=this.T;
    for(let j=0;j<T.length;j+=4){let m=2,k=-1;for(let q=0;q<4;q++)if(T[j+q]>m){m=T[j+q];k=q}if(k>=0)n[k]++}
    const t=n[0]+n[1]+n[2]+n[3]||1;return n.map(v=>v/t);
  }
}
const api={CpuDish,patches,CAP,SA,TA,DEP,DROP,COL};
if(typeof module!=='undefined')module.exports=api;else root.Rival=api;
})(this);
