const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();
const mk=async(o,t)=>{const c=await b.newContext(o);const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(()=>localStorage.setItem('mbf_visitor_v1','{}'));await p.route(u=>!u.href.startsWith('http://localhost:8899'),r=>r.abort());const T=Date.now();await p.goto('http://localhost:8899/');await p.waitForSelector('body.ready');console.log(t,'ready',Date.now()-T,'ms');await p.waitForTimeout(2500);return p};
const p=await mk({viewport:{width:1440,height:810}},'desktop');await p.screenshot({path:'shots/n1.png'});
console.log(await p.evaluate(()=>{const o=[];for(const k of [cam.k,.12,.35,1]){cam.k=k;const t=performance.now();draw();const lk=performance.now();for(let i=0;i<10;i++)draw();o.push([k.toFixed(3),((performance.now()-t)/10).toFixed(1)+'ms'])}return JSON.stringify(o)}));
const at=(name,k)=>p.evaluate(([name,k])=>{const n=nodes.find(n=>n.title===name);Object.assign(cam,{x:n.x,y:n.y,k});view.touch()},[name,k]);
await at('Robert Bresson',.3);await p.waitForTimeout(500);await p.mouse.move(300,300);await p.mouse.move(720,405);await p.waitForTimeout(500);await p.screenshot({path:'shots/n2.png'});
await at('Pickpocket',.45);await p.waitForTimeout(300);await p.mouse.move(300,300);await p.mouse.move(720,405);await p.waitForTimeout(500);await p.screenshot({path:'shots/n3.png'});
await at('Émile Zola',.3);await p.waitForTimeout(300);await p.mouse.move(300,300);await p.mouse.move(720,405);await p.waitForTimeout(500);await p.screenshot({path:'shots/n4.png'});
await p.evaluate(()=>openCard(nodes.find(n=>n.title==='Pickpocket')));await p.waitForTimeout(700);await p.screenshot({path:'shots/n5.png'});
console.log(await p.evaluate(()=>nodes.filter(n=>n.type==='anchor').slice(0,8).map(a=>a.title+': '+ridesFor(a).map(r=>r.f.title+' via '+r.via).join('; ')).join('\n')));
const path=(a,b)=>p.evaluate(([a,b])=>{const f=t=>nodes.find(n=>n.title===t),r=shortestPath(f(a),f(b));return r?r.seq.map(n=>n.title).join(' > '):null},[a,b]);
for(const [a,c] of [['Robert Bresson','Avengers: Doomsday'],['Chantal Akerman','Toy Story 5'],['Michal Bat-Adam','Dune: Part Three'],['Sergei Eisenstein','Jackass: Best and Last'],['Pina Bausch','The Odyssey']])console.log(await path(a,c));
const m=await mk({...devices['iPhone 13'],defaultBrowserType:undefined},'phone');await m.screenshot({path:'shots/n6.png'});
await b.close()})()
