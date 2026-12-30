import {createClient} from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';
import {dueReminders,validEndpoint} from './logic.ts';
const env=(k:string)=>Deno.env.get(k)||'';
// Log only a fixed stage and a validated machine code; never payloads, URLs, user IDs or secrets.
function logFailure(stage:string,error:unknown){
 const e=error as {code?:unknown;statusCode?:unknown}|null;
 const code=typeof e?.code==='string'&&/^[A-Z0-9_]{1,24}$/.test(e.code)?e.code:undefined;
 const status=typeof e?.statusCode==='number'&&Number.isInteger(e.statusCode)&&e.statusCode>=100&&e.statusCode<=599?e.statusCode:undefined;
 console.error(JSON.stringify({event:'planner_reminder_failure',stage,code,status}));
}
Deno.serve(async (req)=>{
 const secret=env('PLANNER_CRON_SECRET');
 // A separate unguessable scheduler credential is mandatory; never expose it in the app.
 if(req.method!=='POST'||!secret||req.headers.get('x-planner-secret')!==secret)return new Response('Unauthorized',{status:401});
 const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false}});
 try{
  webpush.setVapidDetails(env('PLANNER_VAPID_SUBJECT'),env('PLANNER_VAPID_PUBLIC_KEY'),env('PLANNER_VAPID_PRIVATE_KEY'));
  const {data:subs,error}=await db.from('planner_push_subscriptions').select('user_id,endpoint,subscription');
  if(error){logFailure('subscriptions_read',error);throw error;}
  let sent=0,failed=0;
  const now=Date.now();
  for(const sub of subs||[]){
   if(!validEndpoint(sub.endpoint)||sub.subscription?.endpoint!==sub.endpoint)continue;
   const {data:row,error:readError}=await db.from('dashboard_data').select('data').eq('user_id',sub.user_id).maybeSingle();
   if(readError){logFailure('dashboard_read',readError);failed++;continue;}
   for(const r of dueReminders(row?.data?.items,now)){
    const claim={user_id:sub.user_id,endpoint:sub.endpoint,reminder_key:r.key};
    const {error:claimError}=await db.from('planner_push_deliveries').insert(claim);
    if(claimError){if(claimError.code!=='23505'){logFailure('delivery_claim',claimError);failed++;}continue;}
    try{
     // Never expose user content titles or tokens in push payloads.
     await webpush.sendNotification(sub.subscription,JSON.stringify({tag:'neli-'+r.key}),{TTL:Math.max(1,Math.ceil((r.ts-Date.now())/1000)),timeout:10000});
     sent++;
    }catch(e){
     failed++;
     logFailure('push_send',e);
     const code=(e as {statusCode?:number}).statusCode;
     if(code===404||code===410)await db.from('planner_push_subscriptions').delete().eq('user_id',sub.user_id).eq('endpoint',sub.endpoint);
     else await db.from('planner_push_deliveries').delete().eq('user_id',sub.user_id).eq('endpoint',sub.endpoint).eq('reminder_key',r.key);
    }
   }
  }
  await db.from('planner_push_deliveries').delete().lt('created_at',new Date(now-30*86400000).toISOString());
  return Response.json({sent,failed});
 }catch(e){logFailure('job',e);return Response.json({error:'Reminder job failed'},{status:500});}
});
