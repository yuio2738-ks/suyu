// Keep only the public bilingual rescue card. Never store visitor requests,
// external map tiles, signed pages, query parameters or location fixes.
const root = self.registration.scope;
const card = new URL('offline.html', root).href;
const cacheName = 'suyu-essentials-v1:' + root;
let inFlight;
async function saveCard() {
  const response = await fetch(card, {cache: 'no-store', redirect: 'error'});
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html'))
    throw Error('Card unavailable');
  const html = await response.text();
  if (!html.includes('data-guide-card="1"') || !html.includes('<!-- end-guide-card -->'))
    throw Error('Incomplete guide');
  const cache = await caches.open(cacheName);
  await cache.put(card, new Response(html, {headers:{
    'Content-Type':'text/html; charset=utf-8',
    'X-Guide-Saved': new Date().toISOString()
  }}));
}
function refresh() {
  if (!inFlight) inFlight = saveCard().finally(()=>{inFlight=null});
  return inFlight;
}
self.addEventListener('install', event=>event.waitUntil(refresh().then(()=>self.skipWaiting())));
self.addEventListener('activate', event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message', event=>{
  if(event.data==='refresh-card') event.waitUntil(refresh().then(()=>event.source?.postMessage('card-saved')).catch(()=>{}));
});
async function navigate(request) {
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(), 5500);
  let response;
  try {
    response = await fetch(request,{signal:controller.signal});
    if(response.status<500)return response;
  } catch {} finally { clearTimeout(timeout) }
  const saved = await (await caches.open(cacheName)).match(card);
  return saved || response || Response.error();
}
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET'||r.mode!=='navigate')return;
  const url=new URL(r.url);
  url.search='';url.hash='';
  if([root,new URL('index.html',root).href,card].includes(url.href))
    event.respondWith(navigate(r));
});
