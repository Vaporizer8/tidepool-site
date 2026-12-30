// choose wordings so that every word of the first line flows to the last word
const P=[["Somewhere up in the hills a drop of rain lands and picks a side."],
["It"],["slips","slides","runs","trickles"],["under the","beneath the","under"],["grass,","moss,","bracken,","roots,"],["meets","finds"],["another,","a second,","one more,"],["and the two","and both","and they"],["go on","carry on","travel on","go down"],["as one.","together."],
["Nobody"],["tells them","told them","shows them"],["the way."],["Past the"],["mill,","old mill,","farm,","chapel,"],["round the","around the","between the"],["cows,","sleeping cows,","stones,","willows,"],["beneath","under"],["a railway","a bridge,","the motorway,"].filter(x=>x!="a railway"),["behind the","through the","along the"],["gardens","backs"],["of a town"],["that never","that hardly","that seldom"],["looks","looks down,","notices,"].slice(1),
["every","each"],["brook","stream","ditch"],["finds","meets","joins"],["a larger","a bigger","a wider","a slower"],["one,","brook,","river,"],["until"],["there is"],["only","just"],["one"],["left,","water left,","name left,"],["and"],["it is","that is","that one is"],["the sea."]];
const L=w=>w.replace(/[^A-Za-z]/g,'').length;let best=null,ok=0,N=400000;
for(let n=0;n<N;n++){const t=P.map(o=>o[Math.random()*o.length|0]).join(' ').split(' ');const K=P[0][0].split(' ').length;
 const l=t.map(L),end=t.length-1;let good=true;const vis=new Set();const paths=[];
 for(let i=0;i<K;i++){let p=i;const q=[p];while(p+l[p]<=end){p+=l[p];q.push(p)}if(p!==end){good=false;break}paths.push(q)}
 if(!good)continue;ok++;
 // distinct streams alive at each position: score = sum of number of distinct "next landing" 
 let s=0,last=0;for(let x=K;x<end;x++){const d=new Set(paths.map(q=>q.find(p=>p>=x)));s+=d.size;if(d.size>1)last=x}
 if(!best||s>best.s)best={s,last,len:t.length,t:t.join(' ')};}
console.log(ok/N,best);
