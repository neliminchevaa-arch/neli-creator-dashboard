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

await login();
check(!element('workspace').hidden,'owner only workspace');
run('importLegacy()');await run('push(true)');
const previous=run('JSON.stringify(db.items)');

run("go('Weekly Planner');wpWeek='2027-01-04';render()");
check(element('view').innerHTML.includes('Haftalık çalışma ve yayın planı'),'planner tab renders');
check(run('JSON.stringify(db.items)')===previous,'opening planner never changes old records');
run('wpSeed()');
check(run("wpRecords(db.items,'template').length")===14,'14 default recurring templates');
check(run("wpReport(db.items,'2027-01-04').tasks.length")===14,'weekly tasks generated');
run('wpBuild()');
check(run("wpReport(db.items,'2027-01-04').tasks.length")===14,'generation idempotent');
context.taskId=run("wpReport(db.items,'2027-01-04').tasks[0].id");
run('wpToggle(taskId,true)');
check(run("wpReport(db.items,'2027-01-04').done")===1,'task completion');
run('wpToggle(taskId,false);wpMove(taskId);wpBuild()');
check(run("wpReport(db.items,'2027-01-04').tasks.length")===13,'moved task cannot duplicate on regeneration');
context.cancelId=run("wpReport(db.items,'2027-01-04').tasks[0].id");
run("wpDelete(cancelId,'task');wpBuild()");
check(run("wpReport(db.items,'2027-01-04').tasks.length")===12,'cancelled recurring instance stays cancelled');
context.FormData=class{constructor(form){this.data=form.data||{}} [Symbol.iterator](){return Object.entries(this.data)[Symbol.iterator]();}};
context.tForm={data:{title:'Kontrol <img>',date:'2027-01-06',minutes:'45'}};
run('wpSaveTask(tForm)');
check(run("wpReport(db.items,'2027-01-04').tasks.some(x=>x.title==='Kontrol <img>')"),'custom task added');
check(element('view').innerHTML.includes('&lt;img&gt;'),'planner escapes user title');
context.cForm={data:{title:'Viyana',start:'2027-01-04',end:'2027-01-10'}};
run('wpSaveCampaign(cForm)');
context.cid=run("wpRecords(db.items,'campaign')[0].id");
context.pForm={data:{title:'Viyana ulaşım',date:'2027-01-06',time:'19:30',format:'Reels',lead:'60',campaign:context.cid}};
run('wpSavePost(pForm)');
context.pid=run("db.items.at(-1).id");
run('wpCheck(pid,0,true)');
check(run("db.items.at(-1).wp.checks['Araştırma']"),'production checklist saved');
check(run("wpInstant('2027-01-06','19:30')===Date.parse('2027-01-06T16:30:00Z')"),'Istanbul conversion');
check(run("wpMonday('2027-01-01')")==='2026-12-28','week across year boundary');
check(run("wpDue(db.items,Date.parse('2027-01-06T15:30:00Z')).length")===1,'reminder due at exact hour');
check(run("wpDue(db.items,Date.parse('2027-01-06T16:30:00Z')).length")===0,'no reminder after publication time');
check(run("wpIcs(db.items.at(-1)).includes('TRIGGER:-PT60M')"),'calendar alarm');
run('wpToggle(pid,true)');
check(run("wpReport(db.items,'2027-01-04').published")===1,'published checkbox updates original content record');
check(run("wpDue(db.items,Date.parse('2027-01-06T15:30:00Z')).length")===0,'published posts do not remind');
check(run("wpIcs(db.items.at(-1))")===null,'published post calendar export disabled');
await run('push(true)');await run('pull()');
check(run("db.items.find(x=>x.id===pid).wp.campaign")===context.cid,'campaign links survive cloud roundtrip');
check(run("db.items.find(x=>x.id===pid).wp.checks['Araştırma']"),'checklist survives cloud');
check(run('JSON.stringify(db.items.slice(0,1))')===previous,'old content unmodified');
run("wpSection='campaigns';render()");
check(element('view').innerHTML.includes('Viyana'),'campaign renders');
run("wpSection='reminders';render()");
check(element('view').innerHTML.includes('Henüz etkin değil'),'push unavailable honestly marked');
// Permission paths tested with mocked device APIs; hardware delivery not implied.
context.window.PushManager=function(){};
context.navigator.serviceWorker={ready:Promise.resolve({active:true,showNotification:async()=>{context.noticeCount=(context.noticeCount||0)+1;}})};
context.Notification={permission:'denied',requestPermission:async()=> 'denied'};
await run('wpTestNotice()');
check(run("wpNotice.includes('izni verilmedi')")&&!context.noticeCount,'denied permission prevents notification');
context.Notification={permission:'granted',requestPermission:async()=> 'granted'};
await run('wpTestNotice()');
check(context.noticeCount===1&&run("wpNotice.includes('tarayıcıya gönderildi')"),'granted permission calls device notification API');
run('backup()');check(clickDownloads.at(-1).name==='neli-dashboard-yedek.json','existing backup preserved');
await element('logout').onclick();check(element('workspace').hidden,'logout hides private planner');
console.log('V1.6 tests passed.');
