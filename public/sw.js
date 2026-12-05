const C='ana201-v2';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.webmanifest','icon.svg'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const store=(r,q)=>{const c=r.clone();caches.open(C).then(x=>x.put(q,c));return r};
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET'||!q.url.startsWith(self.location.origin))return;
// pages: network first (so new question banks arrive), cache when offline. Hashed assets: cache first.
if(q.mode==='navigate')e.respondWith(fetch(q).then(r=>store(r,q)).catch(()=>caches.match(q).then(m=>m||caches.match('./'))));
else e.respondWith(caches.match(q).then(m=>m||fetch(q).then(r=>store(r,q))))});
