// No private dashboard data, auth responses or HTML are cached.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let data={};try{data=e.data?.json()||{};}catch{}
 e.waitUntil(self.registration.showNotification('Neli Weekly Planner',{
  body:'Planlanan içerik yayını yaklaşıyor. Yayın takvimini kontrol et.',
  tag:typeof data.tag==='string'?data.tag.slice(0,200):'neli-publication',
  icon:'./icon-192.png'
 }));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 e.waitUntil((async()=>{const url=new URL('./index.html',self.registration.scope).href;
  const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const hit=list.find(c=>c.url.startsWith(self.registration.scope));if(hit)return hit.focus();
  return self.clients.openWindow(url);
 })());
});
