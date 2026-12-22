const C='dar-alamin-v2',META='dar-meta';
const SHELL=['./','index.html','logo.png','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!==META).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  const u=new URL(r.url);
  // pages and data: network first so new books and prices appear at once; cache as fallback offline
  if(r.mode==='navigate'||u.pathname.endsWith('books.json')||u.pathname.endsWith('.html')){
    e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));return;
  }
  if(u.pathname.endsWith('.pdf')||u.pathname.endsWith('.bin'))return; // books to read: straight from network
  // covers, icons: cache first
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res})));
});

// new-book notifications (Android, installed app): check books.json in the background
async function checkNew(){
  const res=await fetch('books.json?t='+Date.now(),{cache:'no-store'});const d=await res.json();
  const ids=(d.books||[]).map(b=>b.id);const m=await caches.open(META);
  const old=await m.match('seen');await m.put('seen',new Response(JSON.stringify(ids)));
  if(!old)return;const seen=new Set(await old.json());
  const fresh=(d.books||[]).filter(b=>!seen.has(b.id));
  if(!fresh.length)return;
  const b=fresh[0];
  await self.registration.showNotification(fresh.length>1?`${fresh.length} كتب جديدة في دار الأمين`:'كتاب جديد في دار الأمين',{
    body:fresh.length>1?fresh.map(x=>'«'+x.t+'»').join('، '):`«${b.t}» — ${b.a}${b.free?' · مجاني للمطالعة':''}`,
    icon:b.img||'icons/icon-192.png',badge:'icons/icon-192.png',lang:'ar',dir:'rtl',tag:'new-books',
    data:{url:fresh.length>1?'./#books':'./#'+b.id}});
}
self.addEventListener('periodicsync',e=>{if(e.tag==='new-books')e.waitUntil(checkNew().catch(()=>{}))});
self.addEventListener('message',e=>{if(e.data==='seed')e.waitUntil(checkNew().catch(()=>{}))});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const url=new URL((e.notification.data||{}).url||'./',self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('navigate' in c){c.focus();return c.navigate(url);}}return clients.openWindow(url);}));
});
