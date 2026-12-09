const CACHE='dxcd-protect-v1.31';
const ASSETS=['./','./index.html','./app.js?v=1.31','./vault.js?v=1.15','./timestamp.js?v=1.31','./dual-verify.js?v=1.31','./certificate.js?v=1.31','./pdf-stamp.js?v=1.31','./qr-proof.js?v=1.13','./verify.html','./verify-public.js?v=1.28','./timestamp-verify.js?v=1.29','./evidence.js?v=1.7','./core.js?v=1.16','./png-stream.js?v=1.16','./style.css?v=1.20','./style.css?v=1.13','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
const allowed=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data?.type==='DXCD_ACTIVATE_UPDATE')e.waitUntil(self.skipWaiting());});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('dxcd-protect-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith('/dxcd/'))return;
 if(u.pathname.endsWith('/version.json')){e.respondWith(fetch(e.request,{cache:'no-store'}));return;}
 if(e.request.mode!=='navigate'&&!allowed.has(u.href))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok){if(allowed.has(u.href))await c.put(e.request,r.clone());return r;}if(e.request.mode!=='navigate')return r;}catch(_){}return await c.match(e.request)||(e.request.mode==='navigate'?await c.match('./index.html'):null)||Response.error();})());
});