// A map view without a match must list the nearest places instead of looking empty.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8');
const code=read('index.html').split('<script>')[1].split('</script>')[0];
const base='https://example.org/guide/';
const settle=async()=>{for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r))};
async function boot(broken=false){
 const ui={},handlers={},tiles=[],moves=[],notes=[],errors=[];
 let inView=false,far=false;
 const element=()=>({dataset:{},style:{setProperty(){}},kids:[],classList:{contains(){return false},add(){},toggle(){},remove(){}},
  append(...v){this.kids.push(...v)},prepend(v){notes.push(v)},replaceChildren(){},before(){},addEventListener(){},setAttribute(){},focus(){},querySelector:element,remove(){},clientWidth:375,clientHeight:317,offsetTop:10,offsetHeight:44,value:''});
 const $=k=>ui[k]??=element();
 const map={getSource(){},getZoom:()=>15,getCenter:()=>({lng:127.022,lat:37.642}),on(){},once:(k,fn)=>handlers[k]=fn,addControl(){},getStyle:()=>({layers:[]}),
  fitBounds:b=>moves.push(b),setPadding(){},getBounds:()=>far?{getWest:()=>126.97,getEast:()=>126.99,getNorth:()=>37.575,getSouth:()=>37.56}:inView?{getWest:()=>127,getEast:()=>127.05,getNorth:()=>37.68,getSouth:()=>37.6}:{getWest:()=>127.021,getEast:()=>127.023,getNorth:()=>37.643,getSouth:()=>37.641},
  project:()=>inView?{x:10,y:10}:{x:-99,y:-99},getContainer:element,resize(){},stop(){},panTo(){}};
 const ml={Map:class{constructor(){return map}},Marker:class{setLngLat(){return this}addTo(){return this}remove(){}},NavigationControl:class{}};
 const ctx=vm.createContext({AbortController,URL,setTimeout,clearTimeout,requestAnimationFrame:setImmediate,cancelAnimationFrame:clearImmediate,
  console:{error:e=>errors.push(e)},ResizeObserver:class{observe(){}},maplibregl:ml,navigator:{},window:{maplibregl:ml,addEventListener(){}},
  document:{readyState:'complete',baseURI:base,querySelector:$,querySelectorAll:()=>[],createElement:element,documentElement:{}},
  fetch:async u=>{const path=new URL(u,base).pathname.slice(7);
   if(path.includes('tiles/')){tiles.push(path);if(broken)throw Error('offline')}
   return {ok:true,json:async()=>JSON.parse(read(path))}}});
 vm.runInContext(read('search.js'),ctx);
 await vm.runInContext(code.replace("$('#backList').onclick=backToList;","globalThis.choose=selectCategory;$('#backList').onclick=backToList;"),ctx);
 handlers.load();await settle();
 return {$,ctx,handlers,tiles,moves,notes,errors,setBroken:v=>broken=v,setInView:v=>inView=v,setFar:v=>far=v};
}
const names=html=>[...html.matchAll(/<b>(.*?)<\/b>/g)].map(m=>m[1]);
(async()=>{
 const a=await boot();
 a.ctx.choose(0);await settle();
 // Both hospitals, nearest to the church first, with distances.
 assert.deepEqual(names(a.$('#list').innerHTML),['Seoul Hyundai Hospital','Daehan Hospital']);
 assert.match(a.$('#list').innerHTML,/<em>623 m<\/em>[\s\S]*<em>779 m<\/em>/);
 const note=a.notes.at(-1);
 assert.match(note.kids[0].textContent,/None in this map view\. Nearest to Suyu Church:/);
 assert.match(a.$('#foot').textContent,/None in view/);
 // Showing them fits the map to every result, then searches that view normally.
 const before=a.moves.length;
 note.kids[1].onclick();
 assert.equal(a.moves.length,before+1);
 const [[w,s],[e,n]]=a.moves.at(-1);
 assert(w<=127.0220147&&e>=127.0285199&&s<=37.6354747&&n>=37.64245716);
 a.setInView(true);a.handlers.moveend();await settle();
 assert.equal(names(a.$('#list').innerHTML).length,2);
 assert(!a.$('#list').innerHTML.includes('<em>'));
 assert.match(a.$('#foot').textContent,/2 places/);
 // A query that matches nothing anywhere says so.
 a.setInView(false);
 a.$('#search').value='zzzz';a.$('#search').oninput();await settle();
 a.ctx.choose(0);a.$('#search').value='zzzz';a.$('#search').oninput();await settle();
 assert.match(a.notes.at(-1).kids[0].textContent,/No matching places/);
 assert.deepEqual(a.errors,[]);
 // A network failure is never shown as "no hospitals", and can be retried.
 const b=await boot(true);
 b.ctx.choose(0);await settle();
 assert.match(b.notes.at(-1).kids[0].textContent,/Unable to load nearby places/);
 b.setBroken(false);b.notes.at(-1).kids[1].onclick();await settle();
 assert.equal(names(b.$('#list').innerHTML).length,2);
 // Searching central Seoul, far from every place, finds nothing and loads nothing.
 const c=await boot();
 const loaded=c.tiles.length;c.setFar(true);c.ctx.choose(0);await settle();
 assert.deepEqual(names(c.$('#list').innerHTML),[]);
 assert.match(c.$('#foot').textContent,/0 places/);
 assert.match(c.notes.at(-1).kids[0].textContent,/No places here/);
 assert.equal(c.tiles.length,loaded);
 c.$('#search').value='hyundai';c.$('#search').oninput();await settle();
 assert.deepEqual(names(c.$('#list').innerHTML),[]);
 // One tap returns to the guide area and searches again.
 c.setFar(false);c.notes.at(-1).kids[1].onclick();c.handlers.moveend();await settle();
 assert.deepEqual(names(c.$('#list').innerHTML),['Seoul Hyundai Hospital']);
 console.log('PASS nearest places, fit to results, far away, no match, load failure and retry');
})().catch(e=>{console.error(e);process.exitCode=1});
