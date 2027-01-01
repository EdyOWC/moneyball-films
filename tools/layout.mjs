import fs from 'fs';import {forceSimulation,forceLink,forceManyBody} from 'd3-force-3d';
const E={P:.75,S:.2,R:.012,G:7,C:1500,K:.006,FLAT:3.2,EVEN:.6,WIDE:1.6,...process.env},g=JSON.parse(fs.readFileSync(new URL('data/graph.json',import.meta.url),'utf8')),n=g.nodes.length;
const deg=new Array(n).fill(0);g.links.forEach(l=>{deg[l[0]]++;deg[l[1]]++});
const B=7,size=(t,d)=>t==='anchor'?B*4:t==='person'?Math.min(B*2,B*1.1+d*.35):t==='franchise_hub'?Math.min(B*2.2,B*1.2+d*.4):t==='location_hub'?Math.min(B*2.6,B*1.3+d*.3):t.endsWith('_hub')?Math.min(B*2.8,B*1.4+d*.3):Math.min(B*1.7,B*.8+d*1.1);
// Each film belongs mostly to one neighborhood: its series or director first, then one more link. The rest only lean.
const W={franchise:9,director:8,source:5,algo:7,screenwriter:3.2,cast:3,cinematographer:1.6,composer:1,producer:1.4,topic:.8,location:.4,book:.5,topical:1};
const isF=i=>!g.nodes[i].t.endsWith('_hub')&&g.nodes[i].t!=='person';
const by=Array.from({length:n},()=>[]);
g.links.forEach((l,k)=>{const w=W[l[2]]/Math.pow(Math.max(2,Math.min(deg[l[0]],deg[l[1]])===deg[l[0]]?deg[l[1]]:deg[l[0]]),.35);for(const e of [l[0],l[1]])by[e].push([w,k])});
const st=new Array(g.links.length).fill(+E.R);
for(let i=0;i<n;i++){by[i].sort((a,b)=>b[0]-a[0]);if(isF(i)){if(by[i][0])st[by[i][0][1]]=+E.P;if(by[i][1])st[by[i][1][1]]=Math.max(st[by[i][1][1]],+E.S)}else if(deg[i]<=3&&by[i][0])st[by[i][0][1]]=Math.max(st[by[i][0][1]],+E.S)}
const GA=Math.PI*(3-Math.sqrt(5));
const N=g.nodes.map((o,i)=>({i,val:size(o.t,deg[i]),x:Math.cos(i*GA)*60*Math.sqrt(i),y:Math.sin(i*GA)*60*Math.sqrt(i)}));
const L=g.links.map((l,k)=>({source:l[0],target:l[1],s:st[k]}));
const p=+E.G;
function collide(){const cell=(28*1.75*2)*p,m=new Map(),r=a=>a.val*1.75;
  for(let k=0;k<2;k++){m.clear();for(const a of N){const c=Math.floor(a.x/cell)+','+Math.floor(a.y/cell);(m.get(c)||m.set(c,[]).get(c)).push(a)}
  for(const a of N){const cx=Math.floor(a.x/cell),cy=Math.floor(a.y/cell);for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)for(const b of m.get((cx+u)+','+(cy+v))||[]){if(b.i<=a.i)continue;const min=(r(a)+r(b))*p;let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=min)continue;if(!d){dx=dy=1e-3;d=.0014}const q=(min-d)/d*.35;a.x-=dx*q;a.y-=dy*q;b.x+=dx*q;b.y+=dy*q}}}}
const sim=forceSimulation(N,2).alphaDecay(.0115).velocityDecay(.42).stop()
 .force('link',forceLink(L).distance(105).strength(l=>l.s)).force('charge',forceManyBody().strength(-(+E.C)).theta(.9))
 .force('collide',collide).force('g',al=>{for(const a of N){a.vx-=a.x*(+E.K)*al;a.vy-=a.y*(+E.K)*(+E.FLAT)*al}});
const t=Date.now();for(let i=0;i<520;i++)sim.tick();
const xs=N.map(a=>Math.hypot(a.x,a.y)).sort((a,b)=>a-b);console.log(Date.now()-t,'ms r50',xs[n>>1]|0,'r95',xs[n*.95|0]|0,'max',xs[n-1]|0);
/* Spread the crowded middle: every node keeps its direction from the center, and its distance moves part of the way (EVEN) to an even density. WIDE is width / height. */
const mid=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.floor(n*q)];
const cx=mid(N.map(a=>a.x),.5),cy=mid(N.map(a=>a.y),.5),sx=mid(N.map(a=>Math.abs(a.x-cx)),.9),sy=mid(N.map(a=>Math.abs(a.y-cy)),.9);
const U=N.map(a=>{const x=(a.x-cx)/sx,y=(a.y-cy)/sy;return{x,y,r:Math.hypot(x,y)||1e-6}}),far=U.slice().sort((a,b)=>a.r-b.r),R=far[Math.floor(n*.985)].r,S=Math.sqrt(sx*sy)*.82,wide=Math.sqrt(+E.WIDE);
far.forEach((u,k)=>{let t=(1-E.EVEN)*u.r+E.EVEN*R*Math.sqrt((k+.5)/n);if(t>R*1.12)t=R*1.12+(t-R*1.12)*.3;u.m=t/u.r*S});
fs.writeFileSync(new URL('data/positions.json',import.meta.url),JSON.stringify(U.map(u=>[Math.round(u.x*u.m*wide),Math.round(u.y*u.m/wide)])));
