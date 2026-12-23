const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync((fs.existsSync('dist/index.html')?'dist/':'')+f,'utf8');
const code=read('index.html').split('<script>')[1].split('</script>')[0];
const tick=()=>new Promise(r=>setImmediate(r));
const store=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),data}};
const local=store(),session=store(),base='https://example.org/guide/';
async function boot(query='',tab=session){
 const pins=[],ui={},events={},calls=[],tiles=[];
 const element=()=>({dataset:{},style:{setProperty(){}},classList:{contains(){return false},add(){},toggle(){},remove(){}},append(){},replaceChildren(){},before(){},addEventListener(){},setAttribute(){},focus(){},querySelector:element,remove(){},clientWidth:390,clientHeight:800,value:''});
 const $=k=>ui[k]??=element();
 const map={bearing:0,getBearing:()=>map.bearing,getSource(){},getZoom:()=>15.25,getCenter:()=>({lng:127.024,lat:37.64}),on:(k,fn)=>events[k]=fn,once:(k,fn)=>events[k]=fn,addControl(){},getStyle:()=>({layers:[]}),jumpTo:o=>calls.push(o),fitBounds:()=>calls.push('fit'),setPadding(){},getBounds:()=>({getWest:()=>127,getEast:()=>128,getNorth:()=>38,getSouth:()=>37}),project:()=>({x:10,y:10}),getContainer:element,resize(){},stop(){},panTo(){}};
 const ml={Map:class{constructor(){return map}},Marker:class{constructor({element}){this.element=element;pins.push(element)}setLngLat(c){this.element.point=c;return this}addTo(){return this}remove(){}},NavigationControl:class{}};
 const ctx=vm.createContext({AbortController,URL,setTimeout,clearTimeout,requestAnimationFrame:setImmediate,cancelAnimationFrame:clearImmediate,console,ResizeObserver:class{observe(){}},maplibregl:ml,
   navigator:{clipboard:{writeText:s=>calls.push(s)}},window:{maplibregl:ml,localStorage:local,sessionStorage:tab,addEventListener:(k,fn)=>events[k]=fn,history:{replaceState:(a,b,url)=>calls.push(url)}},
   document:{addEventListener:(k,fn)=>events[k]=fn,readyState:'complete',baseURI:base+query,querySelector:$,querySelectorAll:()=>[],createElement:element,documentElement:{}},
   fetch:async u=>{const path=new URL(u,base).pathname.slice(7);if(path.includes('tiles/'))tiles.push(path);return {ok:true,json:async()=>JSON.parse(read(path))}}});
 vm.runInContext(read('search.js'),ctx);
 await vm.runInContext(code.replace("$('#backList').onclick=backToList;", "globalThis.choose=selectCategory;$('#backList').onclick=backToList;"),ctx);
 events.load();await tick();
 return {ctx,$,events,calls,tiles,pins,map};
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
 const g=await boot('?place=suyu-station',store());
 const {ctx,$,events,calls,pins}=g;
 let taxiOpen=false;
 $('#taxiCard').showModal=()=>{taxiOpen=true};
 $('#taxiCard').close=()=>{taxiOpen=false};
 $('#en').onclick();
 $('#taxi').onclick();
 assert.match($('#taxiName').textContent,/수유역/);
 assert.match($('#taxiAddr').textContent,/[가-힣]/);
 assert(taxiOpen);$('#taxiClose').onclick();assert(!taxiOpen);
 $('#ko').onclick();
 let fix,deny,cleared=[],angles=[];
 ctx.window.removeEventListener=k=>delete events[k];
 ctx.navigator.geolocation={
   getCurrentPosition:fn=>fn({coords:{longitude:127.02,latitude:37.64}}),
   watchPosition:(fn,error)=>{fix=fn;deny=error;return 0},
   clearWatch:id=>cleared.push(id)
 };
 $('#gps').onclick();assert.match($('#gps').innerHTML,/위치 추적/);
 $('#gps').onclick();assert.match($('#gps').innerHTML,/추적 중지/);
 pins.at(-1).style.setProperty=(key,val)=>angles.push(val);
 const move=(longitude=127.021)=>fix({coords:{longitude,latitude:37.641,heading:80,speed:1}});
 move();assert.equal(angles.at(-1),'80deg');
 assert.equal(calls.at(-1).center.join(','),'127.021,37.641');
 events.deviceorientation({alpha:30});assert.equal(angles.at(-1),'80deg');
 events.deviceorientationabsolute({absolute:true,alpha:30});assert.equal(angles.at(-1),'330deg');
 events.deviceorientation({webkitCompassHeading:91});assert.equal(angles.at(-1),'91deg');
 ctx.window.screen={orientation:{angle:90}};
 g.map.bearing=210;events.rotate();assert.equal(angles.at(-1),'331deg');
 ctx.window.screen.orientation.angle=0;g.map.bearing=0;events.rotate();
 assert.equal(angles.at(-1),'91deg');
 assert.deepEqual(Object.keys(calls.at(-1)),['center']);
 events.moveend();assert(!JSON.stringify([...ctx.window.sessionStorage.data]).includes('127.021'));
 events.dragstart();const count=calls.length;move(127.022);assert.equal(calls.length,count);
 assert.equal(pins.at(-1).point.join(','),'127.022,37.641');
 assert.equal($('#resume').hidden,false);$('#resume').onclick();assert.equal(calls.length,count+1);
 assert.equal(calls.at(-1).center.join(','),'127.022,37.641');
 $('#gps').onclick();assert.deepEqual(cleared,[0]);assert(!events.deviceorientation);
 move();assert.equal(calls.length,count+1);
 ctx.window.DeviceOrientationEvent={requestPermission:async()=>'denied'};
 $('#gps').onclick();$('#gps').onclick();await tick();assert(!events.deviceorientation);
 move();deny();assert.deepEqual(cleared,[0,0]);
 $('#gps').onclick();$('#gps').onclick();events.pagehide();assert.deepEqual(cleared,[0,0,0]);
 let grant;
 ctx.window.DeviceOrientationEvent={requestPermission:()=>new Promise(resolve=>{grant=resolve})};
 $('#gps').onclick();$('#gps').onclick();
 ctx.document.hidden=true;events.visibilitychange();grant('granted');await tick();
 assert.deepEqual(cleared,[0,0,0,0]);assert(!events.deviceorientation);
 const before=calls.length;move();assert.equal(calls.length,before);
 ctx.document.hidden=false;
 ctx.navigator.geolocation.getCurrentPosition=(_,fail)=>fail();
 $('#gps').onclick();assert.match($('#state').textContent,/위치 확인 불가/);
 assert.match(read('offline.html'),/기사님, 이곳으로 가 주세요/);
 console.log('PASS taxi, follow, drag, compass, course, denied permission, stop, stale GPS, pagehide');
 console.log('PASS reload, independent tabs, language, category, camera, share, unknown ID, blocked storage');
})().catch(e=>{console.error(e);process.exitCode=1});
