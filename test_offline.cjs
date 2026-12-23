const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dist=fs.existsSync('dist/index.html')?'dist/':'';
const read=f=>fs.readFileSync(dist+f,'utf8');
const events={},root='https://example.org/guide/',cache=new Map();
let network='ok',claims=0;
const self={registration:{scope:root},addEventListener:(k,f)=>events[k]=f,
 skipWaiting(){},clients:{claim(){claims++}}};
const caches={open:async key=>{
 assert.equal(key,'suyu-essentials-v1:'+root);
 return {put:async(k,v)=>cache.set(k,v),match:async k=>cache.get(k)?.clone()};
}};
const fetch=async request=>{
 if(network==='offline')throw Error('offline');
 if(network==='error')return new Response('server error',{status:503});
 const html=network==='broken'?'login':typeof request==='string'?read('offline.html'):'live';
 return new Response(html,{headers:{'Content-Type':'text/html'}});
};
vm.runInNewContext(read('sw.js'),{self,caches,fetch,URL,Response,AbortController,setTimeout,clearTimeout});
const fire=(name,p={})=>{let task;events[name]({...p,waitUntil:v=>task=v,respondWith:v=>task=v});return task};
const visit=(url,mode='navigate')=>fire('fetch',{request:{method:'GET',url,mode}});
(async()=>{
 for(const match of read('index.html').matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(match[1]);
 await fire('install');await fire('activate');assert.equal(claims,1);
 assert.equal(await (await visit(root)).text(),'live');
 network='broken';await fire('message',{data:'refresh-card'});
 assert.deepEqual([...cache.keys()],[root+'offline.html']);
 for(network of ['offline','error']){
  for(const url of [root,root+'?place=suyu-station',root+'index.html',root+'offline.html']){
    const response=await visit(url);
    assert(response.headers.get('X-Guide-Saved'));
    const card=await response.text();
    assert.equal(card,read('offline.html'));
    assert.equal(card.match(/<details/g).length,4);
    for(const key of ['삼각산로 165','tel:119','tel:112','수유동성당','tel:+8229999701'])assert(card.includes(key));
    assert(!card.includes('<script'));
  }
 }
 for(const u of ['https://example.org/','https://other.org/guide/',root+'secret'])assert.equal(visit(u),undefined);
 assert.equal(visit(root+'data/manifest.json','cors'),undefined);
 network='ok';assert.equal(await (await visit(root)).text(),'live');
 console.log('PASS offline navigation, shared links, damaged update, 503, cache isolation, reconnection');
})().catch(e=>{console.error(e);process.exitCode=1});
