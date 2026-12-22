/* Run from any directory: node tests/smoke.cjs. No external dependencies. */
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');

function staticChecks() {
  let total=0;
  for (const name of fs.readdirSync(root).filter(x=>x.endsWith('.html')||x.endsWith('.js'))) {
    const source=read(name);
    if(name.endsWith('.js')) { new vm.Script(source,{filename:name}); total++; continue; }
    assert.match(source,/^<!DOCTYPE html>/i,name);
    assert(!/^\s*```|\n```\s*$/.test(source),name);
    for(const [,attr,script] of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if(/\bsrc\s*=/.test(attr)||/type\s*=\s*["'](?:application\/ld\+json|module)/.test(attr)) continue;
      new vm.Script(script,{filename:name}); total++;
    }
  }
  const index=read('index.html');
  const cards=[...index.matchAll(/<article class="game-card"([^>]*)>/g)];
  assert.equal(cards.length,18);
  for(const [,attrs] of cards) {
    const href=attrs.match(/data-href="([^"]+)"/)[1];
    assert(fs.existsSync(path.join(root,href)));
  }
  for(const [id,title] of [['gra2','Xanaxar: Oddział Ostatniej Igły'],['gra3','Xanaxar: Survival'],['gra4','Lost World 3D'],['gra5','Tank Commander']]) {
    const c=cards.find(([,attrs])=>attrs.includes('data-game-id="'+id+'"'))[1];
    assert(c.includes('data-title="'+title+'"'));
  }
  const manifest=JSON.parse(read('manifest.json'));
  assert.equal(manifest.start_url,'./');
  assert.match(manifest.description,/18/);
  console.log('OK: syntax of',total,'scripts; catalogue, files, manifest.');
}
function storage() {
  const values=new Map();
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
}
function nodeStub() {
  const classes=new Set();
  return {
    classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),
      toggle:(x,force)=>{const on=force??!classes.has(x);on?classes.add(x):classes.delete(x);return on;}},
    style:{},dataset:{},checked:false,value:'',textContent:'',innerHTML:'',
    appendChild(){}, querySelector(){return nodeStub();},setAttribute(){},
    addEventListener(){},scrollIntoView(){},getContext(){return {clearRect(){}};},
  };
}
async function portalChecks() {
  const source=read('index.html');
  const cards=[...source.matchAll(/<article class="game-card"([^>]*)>/g)].map(([,attrs])=>{
    const card=nodeStub();
    for(const [,key,value] of attrs.matchAll(/data-([\w-]+)="([^"]+)"/g))
      card.dataset[key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;
    return card;
  });
  const nodes=new Map();
  const el=id=>{if(!nodes.has(id))nodes.set(id,nodeStub());return nodes.get(id);};
  const doc={
    body:nodeStub(),hidden:false,getElementById:el,addEventListener(){},
    querySelectorAll:sel=>sel.includes('.game-card')?cards:[],
    querySelector:sel=>{const id=sel.match(/data-game-id="([^"]+)"/); return id?cards.find(card=>card.dataset.gameId===id[1])||null:null;}
  };
  const localStorage=storage();
  localStorage.setItem('gnk_xmas_mode_enabled_v1','0');
  // Select a deterministic date for the first automatic game (frog).
  let ts;
  const pool=['gra18','gra17','gra13','gra15','gra16','gra14','gra12','gra6','gra11','gra10','gra9','gra8','gra7','gra1','gra2','gra3','gra4','gra5'];
  for(let i=0;i<100;i++){
    const day=Math.floor(Date.UTC(2026,11,22+i)/86400000);
    let hash=Math.imul(day,2654435761)>>>0;hash=Math.imul(hash^(hash>>>16),2246822519)>>>0;
    if(pool[hash%18]==='gra8'){ts=Date.UTC(2026,11,22+i,12);break;}
  }
  assert(ts);
  class Clock extends Date{constructor(...a){super(...(a.length?a:[ts]));}static now(){return ts;}}
  const ctx=vm.createContext({document:doc,navigator:{},localStorage,console,Date:Clock,Intl,
    addEventListener(){},removeEventListener(){},setTimeout(){return 1;},clearTimeout(){},setInterval(){return 1;},clearInterval(){},
    matchMedia(){return {matches:false};},innerWidth:360,innerHeight:800});
  ctx.window=ctx;
  const app=[...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].pop()[2];
  vm.runInContext(app,ctx);
  const evaluate=js=>vm.runInContext(js,ctx);
  assert.equal(evaluate("getTodaysChallenge(getWarsawDateInfo()).gameId"),'gra8');
  assert.equal(evaluate("new Set(Array.from({length:365}, (_,i) => getTodaysChallenge({epochDay:20000+i}).id)).size"),18);
  assert.equal(evaluate("getGameMeta('gra4').title"),'Lost World 3D');
  evaluate("startDailyChallenge()");
  assert.equal(evaluate("completeDailyChallenge('manual')"),false);
  assert.equal(evaluate("challengeState.xp"),0);
  vm.runInContext(read('challenge-bridge.js'),ctx);
  assert.equal(ctx.GNKChallenge.report('gra13',30),false);
  assert.equal(ctx.GNKChallenge.report('gra8',-1),false);
  assert.equal(ctx.GNKChallenge.report('gra8',2),true);
  assert.equal(ctx.GNKChallenge.report('gra8',1),false);
  evaluate('checkStoredLiveProgress()');
  assert.equal(evaluate('challengeState.xp'),0);
  assert.equal(ctx.GNKChallenge.report('gra8',3),true);
  evaluate('refreshDailyProgress()');
  assert.equal(evaluate('challengeState.xp'),10);
  evaluate('refreshDailyProgress()');
  assert.equal(evaluate('challengeState.xp'),10);
  assert.equal(evaluate('challengeState.completedCount'),1);
  assert.equal(ctx.GNKChallenge.report('gra8',3),false);
  await evaluate("ocenGre('gra1',5)");
  assert.equal(evaluate("savedRatings.gra1"),undefined);
  evaluate("firebaseDb={ref(){return {transaction(){return Promise.reject(new Error('test denied'));}}}}");
  await evaluate("ocenGre('gra1',5)");
  assert.equal(evaluate("savedRatings.gra1"),undefined);
  evaluate("firebaseDb={ref(){return {transaction(fn){fn({plays:0,ratingSum:0,ratingCount:0});return Promise.resolve({committed:true});}}}}");
  await evaluate("ocenGre('gra1',5)");
  assert.equal(evaluate("savedRatings.gra1"),5);
  console.log('OK: catalogue metadata; recorded progress, wrong game, decreasing progress, no manual bypass, one-time XP; rejected and accepted votes.');
}
async function workerChecks() {
  const events={}, entries=new Map(), deleted=[];
  const base='https://example.test/Gry-na-kibelek/';
  const key=r=>typeof r==='string'?r:r.url;
  const cache={addAll:async urls=>{for(const u of urls)entries.set(u,new Response('cached'));},
    add:async u=>entries.set(u,new Response('cached')),match:async r=>entries.get(key(r)),
    put:async(r,v)=>entries.set(key(r),v)};
  let offline=false;
  const ctx=vm.createContext({URL,Response,caches:{open:async()=>cache,keys:async()=>['foreign','grynakibelek-pwa-v1','grynakibelek-pwa-v2'],delete:async k=>deleted.push(k)},
    self:{registration:{scope:base},clients:{claim:async()=>{}},addEventListener:(type,fn)=>events[type]=fn},
    fetch:async()=>{if(offline)throw new Error('offline');return new Response('online');}});
  vm.runInContext(read('sw.js'),ctx);
  let promise;
  const waitUntil=p=>promise=p;
  events.install({waitUntil}); await promise;
  assert(entries.has(base+'gra17.html'));assert(entries.has(base+'gra18.html'));
  events.activate({waitUntil});await promise;assert.deepEqual(deleted,['grynakibelek-pwa-v1']);
  const request=(url,mode='navigate')=>{
    let result;events.fetch({request:{url,method:'GET',mode},respondWith:p=>result=p});return result;
  };
  assert.equal(await (await request(base+'index.html')).text(),'online');
  offline=true;
  assert.equal(await (await request(base+'gra18.html')).text(),'cached');
  assert.equal((await request(base+'missing.js','cors')).status,503);
  assert.match((await request(base+'missing.js','cors')).headers.get('Content-Type'),/text\/plain/);
  assert.equal((await request(base+'missing.html')).status,503);
  assert.equal(request('https://unrelated.test/api','cors'),undefined);
  console.log('OK: worker scope, 18-game cache, offline navigation, asset fallback, unrelated cache preserved.');
}
(async()=>{staticChecks();await portalChecks();await workerChecks();})().catch(err=>{console.error(err);process.exitCode=1;});
