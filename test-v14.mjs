// Regression suite, runs offline with Node built-in modules.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto,createHash,randomUUID} from 'node:crypto';
const source=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const fixtureOwner='00000000-0000-4000-8000-000000000001';
const fixtureHash=createHash('sha256').update(fixtureOwner).digest('hex');
const script=source.split('<script>')[1].split('</script>')[0]
  .replace(/const OWNER_HASH='[a-f0-9]{64}'/,"const OWNER_HASH='"+fixtureHash+"'");
class Element {
  constructor(id){this.id=id;this.hidden=['controls','workspace'].includes(id);this.inert=false;this.disabled=false;this.options=[];this.value='';this.textContent='';this.innerHTML='';this.dataset={};this.files=[];}
  reset(){}
  replaceChildren(...items){this.options=items;this.innerHTML='';if(!items.some(x=>x.value===this.value))this.value='';}
  add(item){this.options.push(item);}
  click(){}
}
const elements=new Map();
const element=id=>{if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};
class Storage {
  constructor(){this.map=new Map();this.fail=false;}
  get length(){return this.map.size}
  key(i){return [...this.map.keys()][i]}
  getItem(k){return this.map.get(k)??null}
  setItem(k,v){if(this.fail)throw Error('storage quota');this.map.set(k,String(v));}
  removeItem(k){this.map.delete(k);}
}
const localStorage=new Storage(),mock={row:null,wrong:false,fail:false,conflict:false,writes:0,callback:null};
let clickDownloads=[];
function fakeTable(){
 let kind='read',payload,filters={};
 const q={select(){return q},eq(k,v){filters[k]=v;return q},abortSignal(){return q},
 insert(v){kind='insert';payload=v;return q},update(v){kind='update';payload=v;return q},
 async maybeSingle(){
  if(mock.fail)throw Error('network');
  if(kind==='read')return {data:mock.row?structuredClone(mock.row):null,error:null};
  mock.writes++;
  if(mock.conflict&&mock.row){mock.row.updated_at='2099-01-01T00:00:00.000Z';mock.conflict=false;}
  if(kind==='insert'&&mock.row)return {data:null,error:{code:'23505'}};
  if(kind==='update'&&(!mock.row||mock.row.updated_at!==filters.updated_at))return {data:null,error:null};
  mock.row={data:structuredClone(payload.data),updated_at:payload.updated_at};
  return {data:{updated_at:mock.row.updated_at},error:null};
 }};return q;
}
const sdk={createClient(url,key,opts){
 assert.equal(opts.auth.persistSession,false);
 assert.equal(opts.auth.detectSessionInUrl,false);
 assert.ok(key.startsWith('sb_publishable_'));
 return {auth:{
 signInWithPassword:async()=>({data:{user:{id:mock.wrong?'wrong':fixtureOwner}},error:null}),
 signOut:async()=>{mock.callback?.('SIGNED_OUT');return {error:null}},
 onAuthStateChange:fn=>{mock.callback=fn;return {data:{subscription:{unsubscribe(){}}}}}
 },from:fakeTable};
}};
let timeoutCb=null;
const window={supabase:sdk,addEventListener(){},scrollTo(){}};
const context=vm.createContext({
  document:{getElementById:element,querySelectorAll:()=>[],createElement:()=>({click(){clickDownloads.push({name:this.download,url:this.href})}})},
  window,localStorage,crypto:{subtle:webcrypto.subtle,randomUUID},TextEncoder,AbortSignal,
  Option:class{constructor(text,value){this.text=text;this.value=value;}},
  FormData:class{get(){return 'synthetic credential';}},
  Blob,URL,console,navigator:{},alert(){},confirm(){return true;},
  setTimeout(fn){timeoutCb=fn;return 1;},clearTimeout(){timeoutCb=null;},
});
const run=code=>vm.runInContext(code,context);
function check(condition,label){assert.ok(condition,label);console.log('PASS',label);}
const legacy={items:[{id:'old-1',kind:'İçerikler',title:'Eski kayıt',date:'2026-12-23',format:'Reels',status:'Fikir',notes:'<script>bad()</script>'}]};
localStorage.setItem('neli-creator-dashboard-v1',JSON.stringify(legacy));
run(script);
const login=()=>element('login').onsubmit({preventDefault(){},target:element('login')});
check(element('workspace').hidden,'workspace locked before login');
mock.wrong=true;await login();
check(element('workspace').hidden&&element('syncmsg').textContent.includes('yetkisiz'),'non-owner denied');
mock.wrong=false;await login();
check(!element('workspace').hidden,'owner login loads workspace');
check(mock.writes===0,'empty cloud does not receive automatic writes');
run('importLegacy()');
check(run('db.items.length')===1&&mock.writes===0,'legacy import is explicit and local');
await run('push(true)');
check(mock.row.data.items.length===1,'initial insert successful');
check(localStorage.getItem('neli-creator-dashboard-v1')===JSON.stringify(legacy),'V1.1 key untouched');
run("db.items.push({id:'new-1',kind:'İçerikler',title:'Yeni Reels',date:'',format:'Reels',status:'Fikir'});save()");
check(typeof timeoutCb==='function','automatic sync scheduled');
await run('push(false)');
check(mock.row.data.items.length===2,'existing row updated with CAS');
run("go('Modüller')");
check((element('view').innerHTML.match(/Komutu kopyala/g)||[]).length===11,'all 11 module buttons remain');
run("go('İçerikler')");
check(element('view').innerHTML.includes('&lt;script&gt;bad()&lt;/script&gt;'),'imported HTML escaped');
mock.conflict=true;
run("db.items.push({id:'conflict-1',kind:'İçerikler',title:'Çakışan taslak',date:'',format:'Reels',status:'Fikir'});save()");
await run('push(false)');
check(mock.row.data.items.length===2,'concurrent update cannot overwrite cloud');
check(run('db.items.length')===3&&run('drafts().length')>=1,'unsynced conflict retained locally');
check(element('push').disabled,'writes blocked on unresolved conflict');
run('backup()');
check(clickDownloads.at(-1).name==='neli-dashboard-yedek.json','JSON export available');
await run('pull()');
check(run('db.items.length')===2&&run('drafts().length')>=1,'pull preserves recovery draft');
element('drafts').value=run('drafts()[0].k');
run('recover()');
check(run('db.items.some(i=>i.id==="conflict-1")'),'conflicting draft recoverable');
await run('pull()');
mock.fail=true;
run("db.items.push({id:'offline-1',kind:'İçerikler',title:'Offline',date:'',format:'Reels',status:'Fikir'});save()");
await run('push(false)');
check(run('db.items.some(i=>i.id==="offline-1")')&&run('drafts().some(d=>d.data.items.some(i=>i.id==="offline-1"))'),'network failure retains data');
mock.fail=false;
await run('pull()');
run("db.items.push({id:'quota-1',kind:'İçerikler',title:'Quota',date:'',format:'Reels',status:'Fikir'})");
localStorage.fail=true;run('save()');
check(!run('durable')&&element('syncmsg').textContent.includes('yazılamadı'),'storage quota error visible');
await element('logout').onclick();
check(!element('workspace').hidden,'logout blocked if unsaved local draft cannot be written');
localStorage.fail=false;run('save()');
await element('logout').onclick();
check(element('workspace').hidden&&element('view').innerHTML==='','logout clears private UI');
check(localStorage.getItem('neli-creator-dashboard-v1')===JSON.stringify(legacy),'legacy key preserved after logout');
mock.row=null;await login();
run('importLegacy()');
mock.row={data:{items:[{id:'another-device',title:'Other device',kind:'İçerikler',status:'Fikir',date:''}]},updated_at:'2026-12-23T10:00:00.000Z'};
await run('push(true)');
check(mock.row.data.items[0].id==='another-device','initial insert race cannot replace row');
check(run('db.items[0].id')==='old-1'&&run('drafts().length')>=1,'initial race retains first-device draft');
await run('pull()');
element('drafts').value=run('drafts().find(d=>d.data.items.some(i=>i.id==="old-1")).k');
element('mergeDraft').onclick();
check(run('db.items.some(i=>i.id==="another-device")')&&run('db.items.some(i=>i.id==="old-1")'),'conflict recovery merges missing IDs only');
check(!source.includes(fixtureOwner),'test identity never in production source');
check(!/sb_secret_|service_role/.test(source),'no secret or service-role key in HTML');
console.log('All regression checks passed.');

const synthetic={schema:'windsor-instagram-v1',account:'neliinthecity',rows:[{mediaId:'12345678901',title:'<img onerror=bad()>',date:'2026-12-20',fetchedAt:'2026-12-23T08:00:00Z',views:1200,reach:1000,likes:30,comments:0,shares:20,saves:40,watchMs:10000,skipRate:.5}]};
context.sample=synthetic;
check(run('growthParse(sample)[0].id')==='windsor-reel-12345678901','stable media ID');
check(run('growthRate(0,1000)')===0&&run('growthRate(null,1000)')===null&&run('growthRate(10,0)')===null,'zeros and missing denominator handled');
check(run('growthRate(20,1000)')===20,'per 1000 reach calculation');
check(run('growthMerge(db.items,growthParse(sample)).added')===1,'import adds without replacing preexisting data');
const count=run('db.items.length');
await run('growthImport({files:[{size:100,text:async()=>JSON.stringify(sample)}],value:""})');
check(run('db.items.length')===count+1,'file import preserves other records');
check(run('growthMerge(db.items,growthParse(sample)).skipped')===1,'repeated import deduplicated');
context.newer=structuredClone(synthetic);context.newer.rows[0].fetchedAt='2026-12-24T08:00:00Z';context.newer.rows[0].shares=null;
check(run('growthMerge(db.items,growthParse(newer)).updated')===1,'newer snapshot updates same entry');
check(run('growthMerge(db.items,growthParse(newer)).items.at(-1).shares')===null,'missing metric not invented');
check(run('growthMerge(db.items,growthParse(newer)).items.at(-1).previousMeasurement.shares')===20,'previous measurement retained separately');
check(run('growthMerge([{id:"windsor-reel-12345678901",title:"manual"}],growthParse(newer)).skipped')===1,'manual ID collision never overwritten');
context.invalid=structuredClone(synthetic);context.invalid.rows[0].skipRate=42;
assert.throws(()=>run('growthParse(invalid)'));console.log('PASS invalid percentage rejected');
context.invalid=structuredClone(synthetic);context.invalid.rows.push(context.invalid.rows[0]);
assert.throws(()=>run('growthParse(invalid)'));console.log('PASS duplicate input rejected');
run("go('Growth Intelligence')");
check(element('view').innerHTML.includes('&lt;img onerror=bad()&gt;'),'analytics table escapes titles');
check(element('view').innerHTML.includes('1/20'),'actual coverage shown');
check(run('valid(db)'),'existing cloud schema accepts imported data');
await run('push(true)');
check(mock.row.data.items.some(x=>x.id==='windsor-reel-12345678901'),'import saved using existing cloud sync');
await run('pull()');
check(run('db.items.some(x=>x.id==="windsor-reel-12345678901")'),'cloud reload retains imported item');
console.log('Growth Intelligence tests passed.');


const fixtureRows=Array.from({length:6},(_,i)=>({...synthetic.rows[0],mediaId:String(12345678910+i),title:i<3?'Havalimanı ulaşım '+i:'Vize randevu '+i,date:'2026-12-'+String(10+i),reach:1000,shares:i*10,saves:i*10,likes:i*10,watchMs:i*1000,skipRate:i/10}));
context.fixtureRows=fixtureRows;
check(run('strategyAnalyze([]).scores.length')===0,'empty data does not invent score');
check(run('strategyIdeas(strategyAnalyze([])).length')===3,'empty data provides explicit exploratory ideas');
check(run('strategyAnalyze(growthParse({...sample,rows:fixtureRows})).scores[0].score')===100,'top percentile score 100');
check(run('strategyAnalyze(growthParse({...sample,rows:fixtureRows})).scores.at(-1).score')===0,'bottom percentile score 0');
check(run('strategyPercentile(3,[3,3,3,3,3])')===50,'tied values receive midpoint');
check(run('strategyMedian([0,4,null,8,12])')===6,'median preserves zero and excludes missing');
check(run('strategyAnalyze(growthParse({...sample,rows:fixtureRows.slice(0,4)})).scores.length')===0,'small sample not scored');
check(run("strategyAnalyze(growthParse({...sample,rows:fixtureRows.map((x,i)=>i>1?{...x,watchMs:null}:x)})).scores.length")===0,'missing watch not imputed');
check(run("strategyAnalyze(growthParse({...sample,rows:fixtureRows})).eligible[0].t.id")==='visa','topic ranking reflects share median');
check(run('strategyAnalyze(growthParse({...sample,rows:fixtureRows})).hooks[0].title').includes('0'),'lower skip rate ranks first');
check(run("strategyDate('2026-02-30')")===false&&run("strategyDate('2028-02-29')")===true,'calendar validity');
check(run("strategyPlan(strategyAnalyze([]),'2026-12-30').map(x=>x.date).join(',')")==='2026-12-30,2027-01-01,2027-01-03','weekly plan spans year rollover');
check(run("strategyPlan(strategyAnalyze([]),'2026-12-30').map(x=>x.id.split('-').at(-1)).join(',')")==='visa,transport,budget','three distinct brand pillars');
check(run("strategyAppend(strategyPlan(strategyAnalyze([]),'2026-12-30'),strategyPlan(strategyAnalyze([]),'2026-12-30')).length")===3,'plan deduplicates stable IDs');
const before=run('JSON.stringify(db.items)');
run("strategyStart='2026-12-30';go('AI Content Strategist')");
check(run('JSON.stringify(db.items)')===before,'strategist rendering never writes existing items');
for(const heading of ['Growth Score','Content DNA','Hook Intelligence','Smart Content Ideas','Weekly AI Planner','Smart Recommendations','Experiment Tracker'])check(element('view').innerHTML.includes(heading),'renders '+heading);
check(element('view').innerHTML.includes('ChatGPT strateji komutunu kopyala'),'AI handoff button visible');
check(run("strategyPrompt(strategyAnalyze([])).includes('eksik veriyi uydurma')"),'prompt includes missing-data guard');
const oldCount=run('db.items.length');
run('strategyAddPlan()');
check(run('db.items.length')===oldCount+3,'explicit plan save appends only');
run('strategyAddPlan()');
check(run('db.items.length')===oldCount+3,'repeat plan save no duplicate');
context.expInput={title:'<img onerror=bad()>',a:'Soru',b:'Fayda',variable:'Hook',metric:'shares',date:'2026-12-30'};
run("db.items=strategyAppend(db.items,[strategyExperiment(expInput,'experiment-1')]);save();render()");
check(run('valid(db)'),'plan and experiment remain backward-compatible items');
check(element('view').innerHTML.includes('&lt;img onerror=bad()&gt;'),'experiment title escaped');
assert.throws(()=>run("strategyExperiment({...expInput,b:'Soru'},'test')"));console.log('PASS identical variants rejected');
assert.throws(()=>run("strategyExperimentResult({ra:'0',rb:'100',na:'10',nb:'20'})"));console.log('PASS zero denominator rejected');
assert.throws(()=>run("strategyExperimentResult({ra:'100',rb:'100',na:'',nb:'20'})"));console.log('PASS missing result rejected');
check(run("strategyResultText(strategyExperimentResult({ra:'1000',rb:'500',na:'10',nb:'10'}))").includes('B daha yüksek'),'A/B result normalizes by reach');
check(run("strategyResultText(strategyExperimentResult({ra:'1000',rb:'500',na:'0',nb:'0'}))").includes('Eşit'),'valid zero outcomes retained');
run("db.items=db.items.map(x=>x.id==='experiment-1'?{...x,experiment:{...x.experiment,result:strategyExperimentResult({ra:'1000',rb:'500',na:'10',nb:'10'})}}:x);save()");
await run('push(true)');await run('pull()');
check(run("db.items.find(x=>x.id==='experiment-1').experiment.result.rb")===500,'experiment result survives cloud roundtrip');
check(run("db.items.some(x=>x.id==='strategy-plan-2026-12-30-visa')"),'weekly plan survives cloud roundtrip');
check(run('db.items.slice(0,'+oldCount+').length')===oldCount,'preexisting records retained');
check(run('JSON.stringify(db.items.slice(0,'+oldCount+'))')===before,'preexisting records unchanged byte for byte');
run('backup()');check(clickDownloads.at(-1).name==='neli-dashboard-yedek.json','new records use existing JSON backup');
if(process.env.NELI_PRIVATE_DATA){
 context.real=JSON.parse(readFileSync(process.env.NELI_PRIVATE_DATA,'utf8'));
 check(run('strategyAnalyze(growthParse(real)).recent.length')===12,'private real Windsor dataset: 12 rows');
 check(run('strategyAnalyze(growthParse(real)).scores.length')===12,'private real dataset: 12 valid scores');
 run("db.items=growthParse(real);go('AI Content Strategist')");
 check(element('view').innerHTML.includes('12/20'),'private real dataset shows accurate coverage');
 check(run('strategyAnalyze(db.items).eligible.length')>0,'private real dataset yields topic evidence');
 console.log('PRIVATE RESULTS',run("JSON.stringify(strategyAnalyze(db.items).scores.slice(0,3).map(s=>({title:s.x.title,score:Math.round(s.score*10)/10})))"));
}
console.log('V1.4 strategist tests passed.');
