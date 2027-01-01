const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const c=await b.newContext({viewport:{width:1366,height:768}});const p=await c.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{errs.push&&dl.push(d.type()+': '+d.message().slice(0,60));d.accept()});const dl=[];
await p.addInitScript(()=>localStorage.setItem('mbf_visitor_v1','{}'));
await p.route(u=>!u.href.startsWith('http://localhost:8899'),r=>r.abort());
await p.route('**/api/tmdb?**',async r=>{const u=new URL(r.request().url()),path=u.searchParams.get('path');const j=
 path==='/search/movie'?{results:[{id:999001,title:'<img src=x onerror=window.PWN=1>Evil',release_date:'2010-01-01',poster_path:'/abcdefghijkl.jpg'}]}:
 path==='/movie/999001'?{id:999001,title:'<img src=x onerror=window.PWN=1>Evil',release_date:'2010-01-01',poster_path:'/abcdefghijkl.jpg',popularity:5,vote_average:7,budget:1e6,overview:'o',production_countries:[{iso_3166_1:'US'}],credits:{cast:[{id:31,name:'Tom Hanks',popularity:9}],crew:[{id:488,name:'Steven Spielberg',job:'Director'}]}}:
 path==='/search/person'?{results:[{id:777,name:'Test Person',known_for_department:'Acting',known_for:[{title:'X'}]}]}:
 {id:777,name:'Test Person',biography:'bio',imdb_id:'nm0000777',profile_path:'/zzzzzzzzzzzz.jpg',movie_credits:{cast:[{id:13},{id:862}],crew:[{id:13,job:'Producer'}]}};
 r.fulfill({json:j})});
await p.goto('http://localhost:8899/');await p.waitForSelector('body.ready');await p.waitForTimeout(1200);
const m=()=>p.textContent('#editorMsg');
await p.click('#editorToggle');console.log('tools hidden before login:',!(await p.isVisible('#edAdd')),'| remove hidden:',!(await p.isVisible('#modalRemove')));
await p.fill('#edUser','AaronSorkin');await p.fill('#edPass','old-password-here');await p.keyboard.press('Enter');await p.waitForTimeout(900);console.log('old password ->',await m(),'| tools',await p.isVisible('#edAdd'));
await p.fill('#edUser','test-user');await p.fill('#edPass','test-password-123');await p.keyboard.press('Enter');await p.waitForSelector('body.editor-authed');await p.waitForTimeout(300);console.log(await m(),'|',await p.textContent('#syncStatus'));
await p.fill('#edQuery','evil');await p.click('#edSearch');await p.waitForSelector('.sr');await p.click('.sr');await p.click('#edAdd');await p.waitForTimeout(2200);console.log('ADD',await m(),'|',await p.textContent('#syncStatus'));
await p.screenshot({path:'shots/e1.png'});
await p.fill('#edPersonName','x');await p.click('#edPersonSearch');await p.waitForSelector('[data-pid]');await p.click('[data-pid]');await p.waitForSelector('.go');console.log('ticks',await p.$$eval('.prow',e=>e.map(x=>x.textContent)));await p.click('.go');await p.waitForTimeout(2000);console.log('PERSON',await m());
await p.click('#edLinkMode');await p.evaluate(()=>{Editor.click(byId.get(13));Editor.click(byId.get(550))});console.log('LINK',await m());await p.waitForTimeout(1500);
await p.click('#edUnlinkMode');await p.evaluate(()=>Editor.click(null,linkKeys.get(pairKey(13,550))));console.log('UNLINK',await m());await p.click('#edUnlinkMode');
await p.evaluate(()=>openCard(byId.get(862)));await p.waitForTimeout(200);await p.screenshot({path:'shots/e2.png'});await p.click('#modalRemove');await p.waitForTimeout(1600);console.log('REMOVE',await m(),'|',await p.textContent('#syncStatus'));
const v=await b.newPage();await v.addInitScript(()=>localStorage.setItem('mbf_visitor_v1','{}'));await v.route(u=>!u.href.startsWith('http://localhost:8899'),r=>r.abort());await v.goto('http://localhost:8899/');await v.waitForSelector('body.ready');await v.waitForTimeout(800);
console.log('VISITOR sees film',await v.evaluate(()=>[byId.has(999001),byId.has(862),byId.get('p777')?.links.length,!!window.PWN]),'editor file fetched?',await v.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('editor'))));
await p.click('#edHistory');await p.waitForSelector('#historyList .pbtn');console.log('versions',await p.$$eval('#historyList .pbtn',e=>e.length));
const [d]=await Promise.all([p.waitForEvent('download'),p.click('#edExport')]);const j=JSON.parse(require('fs').readFileSync(await d.path()));console.log('export',j.movies.length,j.people.length,j.movies[0]._label,j.movies.reduce((s,m)=>s+m.connected_to.length,0));
await p.click('#edReset');await p.waitForTimeout(2500);await p.waitForSelector('body.editor-authed');console.log('after reset, still signed in; 862 back:',await p.evaluate(()=>[byId.has(862),byId.has(999001)]),'pwn',await p.evaluate(()=>!!window.PWN));
await p.click('#editorToggle');await p.click('#edLogout');await p.waitForTimeout(1200);console.log('signed out:',!(await p.evaluate(()=>document.body.classList.contains('editor-authed'))));
// path + short screen
await p.setViewportSize({width:1366,height:600});await p.reload();await p.waitForSelector('body.ready');await p.waitForTimeout(1200);await p.click('#legendToggle').catch(()=>{});await p.click('#vsModeBtn');await p.fill('#vsInput','akira kuro');await p.keyboard.press('Enter');await p.fill('#vsPathB','minions & mon');await p.keyboard.press('Enter');await p.waitForTimeout(1300);await p.screenshot({path:'shots/l3.png'});console.log(await p.textContent('#vsPathMsg'));
console.log('dialogs',dl,'errors',errs);await b.close()})()
