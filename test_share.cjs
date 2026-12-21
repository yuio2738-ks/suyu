const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8');
const code=read('index.html').split('<script>')[1].split('</script>')[0];
const tick=()=>new Promise(r=>setImmediate(r));
const store=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),data}};
const local=store(),session=store(),base='https://example.org/guide/';
async function boot(query='',tab=session){
 const ui={},events={},calls=[],tiles=[];
 const element=()=>({dataset:{},style:{setProperty(){}},classList:{contains(){return false},add(){},toggle(){},remove(){}},append(){},replaceChildren(){},before(){},addEventListener(){},setAttribute(){},focus(){},querySelector:element,remove(){},clientWidth:390,clientHeight:800,value:''});
 const $=k=>ui[k]??=element();
 const map={getSource(){},getZoom:()=>15.25,getCenter:()=>({lng:127.024,lat:37.64}),on:(k,fn)=>events[k]=fn,once:(k,fn)=>events[k]=fn,addControl(){},getStyle:()=>({layers:[]}),jumpTo:o=>calls.push(o),fitBounds:()=>calls.push('fit'),setPadding(){},getBounds:()=>({getWest:()=>127,getEast:()=>128,getNorth:()=>38,getSouth:()=>37}),project:()=>({x:10,y:10}),getContainer:element,resize(){},stop(){},panTo(){}};
 const ml={Map:class{constructor(){return map}},Marker:class{setLngLat(){return this}addTo(){return this}remove(){}},NavigationControl:class{}};
 const ctx=vm.createContext({AbortController,URL,setTimeout,clearTimeout,requestAnimationFrame:setImmediate,cancelAnimationFrame:clearImmediate,console,ResizeObserver:class{observe(){}},maplibregl:ml,
   navigator:{clipboard:{writeText:s=>calls.push(s)}},window:{maplibregl:ml,localStorage:local,sessionStorage:tab,addEventListener:(k,fn)=>events[k]=fn,history:{replaceState:(a,b,url)=>calls.push(url)}},
   document:{readyState:'complete',baseURI:base+query,querySelector:$,querySelectorAll:()=>[],createElement:element,documentElement:{}},
   fetch:async u=>{const path=new URL(u,base).pathname.slice(7);if(path.includes('tiles/'))tiles.push(path);return {ok:true,json:async()=>JSON.parse(read(path))}}});
 vm.runInContext(read('search.js'),ctx);
 await vm.runInContext(code.replace("$('#backList').onclick=backToList;", "globalThis.choose=selectCategory;$('#backList').onclick=backToList;"),ctx);
 events.load();await tick();
 return {ctx,$,events,calls,tiles};
}
(async()=>{
 const a=await boot();a.$('#ko').onclick();a.ctx.choose(1);await tick();a.events.moveend();
 const b=await boot();assert.equal(b.ctx.document.documentElement.lang,'ko');
 assert.equal(b.calls[0].zoom,15.25);assert.equal(b.calls[0].center.join(','),'127.024,37.64');
 assert.match(b.$('#allCategories span').textContent,/약국/);
 const c=await boot('?place=suyu-station&token=omit#private');
 assert.equal(c.tiles.length,1);assert.equal(c.calls[0].center.join(','),'127.02537,37.63773');
 assert.match(c.$('#placeDetail').innerHTML,/수유역/);
 await c.$('#sharePlace').onclick();assert.equal(c.calls.at(-1),base+'?place=suyu-station');
 c.ctx.navigator.share=info=>c.calls.push(info.url);await c.$('#sharePlace').onclick();
 assert.equal(c.calls.at(-1),base+'?place=suyu-station');
 c.$('#backList').onclick();assert(!c.calls.at(-1).includes('place='));
 const d=await boot('?place=deleted',store());assert.match(d.$('#state').textContent,/찾을 수 없/);
 const e=await boot('',store());assert.equal(e.calls[0],'fit');assert.equal(e.ctx.document.documentElement.lang,'ko');
 const f=await boot('?place=suyu-church',{getItem(){throw Error()},setItem(){throw Error()}});
 assert.equal(f.tiles.length,0);assert.match(f.$('#placeDetail').innerHTML,/수유동성당/);
 console.log('PASS reload, independent tabs, language, category, camera, share, unknown ID, blocked storage');
})().catch(e=>{console.error(e);process.exitCode=1});
