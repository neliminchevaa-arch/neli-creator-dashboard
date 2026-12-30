// Current Istanbul time zone is UTC+03:00 (publication dates are prospective).
export function dueReminders(items: unknown, now: number) {
 if (!Array.isArray(items)) return [];
 return items.flatMap((x)=>{
  const date=x?.date,time=x?.wp?.time,lead=x?.wp?.lead;
  if (x?.kind!=='İçerikler'||x.status==='Yayınlandı'||typeof x.id!=='string'||! /^[a-zA-Z0-9-]+$/.test(x.id)||
   typeof date!=='string'||!/^20\d\d-\d\d-\d\d$/.test(date)||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||
   ![15,30,60,120,1440].includes(lead)) return [];
  const midnight=Date.parse(date+'T00:00:00Z');
  if(!Number.isFinite(midnight)||new Date(midnight).toISOString().slice(0,10)!==date)return [];
  const ts=Date.parse(date+'T'+time+':00+03:00');
  if (!Number.isFinite(ts)||now<ts-lead*60000||now>=ts)return [];
  return [{key:x.id+'-'+ts+'-'+lead,ts}];
 });
}
export function validEndpoint(endpoint: unknown) {
 if(typeof endpoint!=='string')return false;
 try{
  const u=new URL(endpoint);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
   (['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','notify.windows.com'].includes(u.hostname)||
    u.hostname.endsWith('.push.apple.com')||u.hostname.endsWith('.notify.windows.com'));
 }catch{return false;}
}
