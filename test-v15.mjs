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
context.diamondData={title:'Ulaşım <img onerror=bad()>',goal:'comment',original:'Günlük ulaşım bileti almak her zaman daha ekonomik değil!\nHavalimanı ulaşımı dahil mi?\nBu videoyu kaydet!',revised:'İlk kez gidiyorsan gereksiz para harcamak istemezsin.\nBilet fiyatlarını karşılaştır.\nSıradaki seyahatin hangi şehre? Yorumlara yaz!',originalEvidence:'1 | [kaynak eklenecek]',revisedEvidence:'2 | Kullanıcının gerçek bilet ekran görüntüsü'};
const a=run('diamondAnalyze(diamondData.original,diamondData.originalEvidence,diamondData.goal)');
check(a.rows.length===3&&a.corners.proof===0,'every nonempty line scored; placeholder never counts as proof');
check(a.pending.includes(1)&&a.ignored===1,'unsubstantiated claims and invalid evidence flagged');
check(run("diamondLine('Resmî fiyat 20 euro',null).proof")===0,'source mention and numbers do not fabricate proof');
const b=run('diamondAnalyze(diamondData.revised,diamondData.revisedEvidence,diamondData.goal)');
check(b.corners.proof===3&&b.rows[0].scores.proof===0,'only explicitly linked user evidence gets limited score');
check(b.cta===5&&a.cta===0,'goal-specific CTA scoring');
check(b.score===Math.round((b.corners.value*25+b.corners.emotion*20+b.corners.curiosity*20+b.corners.proof*20+b.cta*15)/5),'weighted score formula');
check(run('diamondCompare(diamondData)').includes('Önce')&&run('diamondCompare(diamondData)').includes('Sonra'),'comparison rendered');
assert.throws(()=>run("diamondInput({...diamondData,goal:'unknown'})"));
assert.throws(()=>run("diamondInput({...diamondData,original:'  '})"));
run("go('Story Diamond Engine')");
check(element('view').innerHTML.includes('Story Diamond Engine'),'new tab renders');
check(run('JSON.stringify(db.items)')===previous,'opening module does not write or change older records');
context.FormData=class{constructor(form){this.data=form.data||{}} [Symbol.iterator](){return Object.entries(this.data)[Symbol.iterator]();}};
element('diamondForm').data=structuredClone(context.diamondData);
run('diamondSave()');
const id=run('db.items.at(-1).id');context.diamondId=id;
check(run('db.items.at(-1).kind')==='AI Content Strategist'&&run('valid(db)'),'uses backwards-compatible record kind and schema');
check(run('JSON.stringify(db.items.slice(0,-1))')===previous,'existing records unchanged');
check(element('view').innerHTML.includes('&lt;img onerror=bad()&gt;'),'user text escaped');
check(element('view').innerHTML.includes('doğrulanmadı'),'proof not represented as verified');
await run('push(true)');await run('pull()');
check(run('db.items.find(x=>x.id===diamondId).diamond.original')===context.diamondData.original,'original and revision survive cloud roundtrip');
check(run('db.items.find(x=>x.id===diamondId).diamond.revisedEvidence')===context.diamondData.revisedEvidence,'evidence survives cloud roundtrip');
context.measureData={date:'2026-12-23',published:'2026-12-20',version:'revised',reach:'1000',comments:'0',shares:'20',clicks:'10',sales:'2',skip:'55.5'};
const m=run('diamondMeasurement(measureData)');
check(m.comments===0&&m.views===null&&m.skip===55.5,'missing vs actual zero maintained');
assert.throws(()=>run("diamondMeasurement({...measureData,skip:'101'})"));
assert.throws(()=>run("diamondMeasurement({...measureData,published:'2026-12-24'})"));
assert.throws(()=>run("diamondMeasurement({...measureData,comments:'-1'})"));
context.measureForm={data:context.measureData};
run('diamondMeasure(measureForm,diamondId)');
check(run('db.items.find(x=>x.id===diamondId).diamond.measurements[0].script')===context.diamondData.revised,'measurement captures actual script snapshot');
await run('push(true)');await run('pull()');
check(run('db.items.find(x=>x.id===diamondId).diamond.measurements[0].sales')===2,'measurements survive cloud roundtrip');
run("go('Story Diamond Engine');renderDiamond($('view'),diamondId)");
check(element('view').innerHTML.includes('Yorum / 1.000 erişim')&&element('view').innerHTML.includes('Satış / tıklama'),'normalized metrics shown');
element('diamondForm').dataset.id=id;
element('diamondForm').data={...context.diamondData,revised:'Yeni düzenleme'};
run('diamondSave()');
check(run('db.items.filter(x=>x.source===diamondSource).length')===1,'editing same record does not duplicate');
check(run('db.items.find(x=>x.id===diamondId).diamond.measurements[0].script')===context.diamondData.revised,'editing script preserves historical measurement');
run('backup()');check(clickDownloads.at(-1).name==='neli-dashboard-yedek.json','Story Diamond follows existing backup');
run("go('Modüller')");check((element('view').innerHTML.match(/Komutu kopyala/g)||[]).length===11,'all eleven expert modules unchanged');
await element('logout').onclick();check(element('workspace').hidden,'logout locks dashboard');
console.log('V1.5 Story Diamond tests passed.');
