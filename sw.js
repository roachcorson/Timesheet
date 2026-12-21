const C="timesheet-v21";
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(["./","./index.html","./expenses.html","./manifest.webmanifest","./jspdf.umd.min.js","./voice.js?v=5","./batch.js?v=1","./assist.js?v=2","./tour.js?v=4","./apple-touch-icon.png","./icon-192.png","./icon-512.png"])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;
e.respondWith(fetch(e.request,new URL(e.request.url).origin===location.origin?{cache:"no-cache"}:{}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{});return r}).catch(()=>caches.match(e.request).then(m=>m||caches.match("./index.html"))))});
