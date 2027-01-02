// First visit: guide open, nearest places listed, location only on request.
// Later loads in the same tab: exactly the saved state.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8');
const code=read('index.html').split('<script>')[1].split('</script>')[0];
const base='https://example.org/guide/';
const settle=async()=>{for(let i=0;i<30;i++)await new Promise(r=>setImmediate(r))};
const store=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),data}};
async function boot({opening,session=store(),query='',permission,at,broken=false}={}){
 const ui={},handlers={},moves=[],tiles=[],made=[];let asked=0,fails=broken;
 const modes=new Set(['folded']);
 const element=()=>({dataset:{},style:{setProperty(){}},kids:[],classList:{contains(){return false},add(){},toggle(){},remove(){}},
  append(...v){this.kids.push(...v)},prepend(){},replaceChildren(){},before(){},addEventListener(){},setAttribute(){},focus(){},querySelector:element,remove(){},clientWidth:375,clientHeight:317,offsetTop:10,offsetHeight:44,value:''});
 const $=k=>ui[k]??=element();
 $('main').classList={contains:k=>modes.has(k),add:k=>modes.add(k),remove:k=>modes.delete(k),toggle:(k,on)=>on?modes.add(k):modes.delete(k)};
 if(opening)$('main').getAnimations=()=>opening;
 const map={getSource(){},getZoom:()=>15,getCenter:()=>({lng:127.022,lat:37.642}),on:(k,fn)=>handlers[k]=fn,once:(k,fn)=>handlers[k]=fn,addControl(){},getStyle:()=>({layers:[]}),
  jumpTo:o=>moves.push(['jump',o]),fitBounds:(b,o)=>moves.push(['fit',b,o]),setPadding(){},getBounds:()=>({getWest:()=>127,getEast:()=>127.05,getNorth:()=>37.68,getSouth:()=>37.6}),
  project:()=>({x:100,y:150}),getContainer:element,resize(){},stop(){},panTo(){}};
 const pins=[];
 const ml={Map:class{constructor(){return map}},Marker:class{constructor({element}){pins.push(element.title)}setLngLat(){return this}addTo(){return this}remove(){}},NavigationControl:class{}};
 const navigator={geolocation:{getCurrentPosition:(ok,no)=>{asked++;at?ok({coords:{longitude:at[0],latitude:at[1]}}):no()}}};
 if(permission)navigator.permissions={query:async()=>({state:permission})};
 const window={maplibregl:ml,navigator,sessionStorage:session,localStorage:store(),addEventListener:(k,fn)=>handlers[k]=fn,history:{replaceState(){}}};
 const ctx=vm.createContext({AbortController,URL,setTimeout,clearTimeout,requestAnimationFrame:setImmediate,cancelAnimationFrame:clearImmediate,
  console:{error(){}},ResizeObserver:class{observe(){}},maplibregl:ml,navigator,window,
  document:{readyState:'complete',baseURI:base+query,querySelector:$,querySelectorAll:()=>[],addEventListener(){},createElement:()=>{const e=element();made.push(e);return e},documentElement:{}},
  fetch:async u=>{const path=new URL(u,base).pathname.slice(7);
   if(path.includes('tiles/')){tiles.push(path);if(fails)throw Error('offline')}
   return {ok:true,json:async()=>JSON.parse(read(path))}}});
 vm.runInContext(read('search.js'),ctx);
 await vm.runInContext(code.replace("$('#backList').onclick=backToList;","globalThis.choose=selectCategory;$('#backList').onclick=backToList;"),ctx);
 handlers.load();await settle();
 const section=()=>$('.chips').kids.at(-1);
 const texts=e=>[e.textContent,e.innerHTML,...(e.kids||[]).flatMap(texts)].filter(Boolean);
 return {$,ctx,modes,session,moves,tiles,pins,made,asked:()=>asked,section,say:()=>texts(section()).join('\n'),setBroken:v=>fails=v};
}
const names=html=>[...html.matchAll(/<b>(.*?)<\/b>/g)].map(m=>m[1]);
const church=['Songdo Pharmacy','GS25 Suyu','Suyu Station · Line 4','Seoul Hyundai Hospital'];
(async()=>{
 const a=await boot();
 assert(!a.modes.has('folded'));
 assert.equal(a.asked(),0);
 assert.match(a.say(),/Near Suyu Church/);
 const listed=names(a.say());
 assert.equal(listed.length,4);
 assert.deepEqual([...listed].sort(),[...church].sort());
 const metres=[...a.say().matchAll(/<em>(\d+) m<\/em>/g)].map(m=>+m[1]);
 assert.deepEqual(metres,[...metres].sort((x,y)=>x-y));
 for(const name of church)assert(a.pins.includes(name));
 // The opening view frames the church and the listed places, once.
 assert.equal(a.moves.length,2);
 const [[w,s],[e1,n]]=a.moves[1][1];
 assert(w<=127.0220147&&e1>=127.0285199&&s<=37.63773&&n>=37.64245716);
 // While the panel is still opening the map height is not final: fit only afterwards.
 let opened;const slide={playState:'running',finished:new Promise(r=>opened=r)};
 const early=await boot({opening:[slide]});
 assert.equal(early.moves.length,1);
 slide.playState='finished';opened();await settle();
 assert.equal(early.moves.length,2);
 // The same tab restores what was saved instead of starting over.
 a.$('#togglePanel').onclick({detail:0});
 const b=await boot({session:a.session,permission:'granted',at:[127.025,37.638]});
 assert(b.modes.has('folded'));assert.equal(b.asked(),0);
 b.$('#togglePanel').onclick({detail:0});b.ctx.choose(1);await settle();
 const c=await boot({session:b.session});
 assert(!c.modes.has('folded'));assert.match(c.$('#allCategories span').textContent,/Pharmacy/);
 // Location near the church: asked for on tap, then everything is measured from there.
 const d=await boot({permission:'prompt',at:[127.0254,37.6378]});
 assert.equal(d.asked(),0);
 d.made.findLast(e=>e.id==='nearMe').onclick();await settle();
 assert.equal(d.asked(),1);assert.match(d.say(),/Near you/);
 assert.equal(names(d.say())[0],'Suyu Station · Line 4');
 assert.equal(d.moves.at(-1)[0],'fit');
 const saved=JSON.stringify([...d.session.data]);
 assert(!saved.includes('127.0254')&&!saved.includes('37.6378'));
 // Already allowed: used without a tap. Far away: say so, keep the church and the map.
 const e=await boot({permission:'granted',at:[127.0254,37.6378]});
 assert.equal(e.asked(),1);assert.match(e.say(),/Near you/);
 const f=await boot({permission:'granted',at:[126.978,37.5665]});
 assert.match(f.say(),/Near Suyu Church/);assert.match(f.say(),/You are 9\.\d km from the guide area/);
 assert.deepEqual(names(f.say()).sort(),[...church].sort());
 for(const [,box] of f.moves)assert(box[0][0]>127);
 // Denied: the church list stays. Load failure: says so and can be retried.
 const g=await boot();g.made.findLast(x=>x.id==='nearMe').onclick();await settle();
 assert.match(g.say(),/Near Suyu Church/);assert.match(g.$('#state').textContent,/Location unavailable/);
 const h=await boot({broken:true});
 assert.match(h.say(),/Unable to load nearby places/);
 h.setBroken(false);h.made.findLast(x=>x.id==='retryStart').onclick();await settle();
 assert.equal(names(h.say()).length,4);
 // A shared place opens directly, without the start screen or its downloads.
 const i=await boot({query:'?place=suyu-church',permission:'granted',at:[127.0254,37.6378]});
 assert.equal(i.asked(),0);assert.equal(i.tiles.length,0);
 console.log('PASS first visit, saved session, near me, already allowed, far away, denied, retry, shared link');
})().catch(e=>{console.error(e);process.exitCode=1});
