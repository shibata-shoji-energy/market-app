/* 画面のファイルを控えておき、電波が無いときも開けるようにする（データの控えは app.js 側） */
const C='mx-app-v3';
const FILES=['./','index.html','app.css?v=2','app.js?v=2','manifest.webmanifest?v=2','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png?v=2','favicon-32.png',
 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js','https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(FILES.map(f=>c.add(f).catch(()=>{})))));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('mx-app-')&&k!==C).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.hostname==='api.github.com')return;   /* データは app.js が扱う */
  /* 画面のファイルは新しい方を優先（更新が届くように）。電波が無ければ控え */
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));}return r;})
    .catch(()=>caches.match(e.request,{ignoreSearch:false}).then(r=>r||caches.match('index.html'))));
});
