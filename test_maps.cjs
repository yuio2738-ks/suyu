const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html'), js=html.split('<script>')[1].split('</script>')[0];
new Function(js);
const dom={},errors=[];
function el(){return {value:'',dataset:{},style:{setProperty(){}},classList:{contains(){return false},add(){},remove(){},toggle(){}},querySelector:()=>el(),replaceChildren(){},append(){},before(){},remove(){},focus(){},setAttribute(){},addEventListener(){},clientWidth:800,clientHeight:700}}
const $=key=>dom[key]??=el();
const ctx=vm.createContext({hits:0,AbortController,setTimeout,clearTimeout,document:{readyState:'complete',baseURI:'https://example.org/map/',querySelector:$,createElement:el,querySelectorAll:()=>[],documentElement:{}},window:{addEventListener(){}},ResizeObserver:class{observe(){}},requestAnimationFrame:setImmediate,cancelAnimationFrame:x=>x&&clearImmediate(x),URL,console:{error:e=>{errors.push(e);console.log(e)}},fetch:async url=>{
  const path=new URL(url,'https://example.org/map/').pathname.slice(5);return {ok:true,json:async()=>JSON.parse(read(path))}
}});
vm.runInContext(read('search.js'),ctx);
const tick=()=>new Promise(r=>setImmediate(r));
const trace=[],pins=[],buttons=[];
const mock={
  getZoom:()=>16,getStyle:()=>({layers:[]}),on(){},once(ev,fn){this.load=fn},addControl(){},
  getBounds:()=>({getWest:()=>127,getEast:()=>127.05,getSouth:()=>37.62,getNorth:()=>37.68}),
  project:()=>({x:40,y:90}),getContainer:()=>el(),fitBounds(){trace.push('fit')},setPadding(){},resize(){},stop(){},
  panTo(pt,opt){assert(!('zoom' in opt));trace.push([...pt])},
  getSource(){return this.src},addSource(){this.src={setData(){}}},addLayer(){},setPaintProperty(){}
};
ctx.maplibregl=ctx.window.maplibregl={Map:class {constructor(){return mock}},NavigationControl:class{},Marker:class{constructor({element}){pins.push(element)}setLngLat(){return this}addTo(){return this}remove(){}}};
ctx.navigator={};ctx.document.createElement=tag=>{const item=el();if(tag==='button')buttons.push(item);return item};
vm.runInContext(read('walk.js'),ctx);
(async()=>{
await vm.runInContext(js.replace("$('#backList').onclick=backToList;", "globalThis.select=selectCategory;$('#backList').onclick=backToList;"),ctx);
assert.deepEqual(errors,[]);mock.load();ctx.select(-2);await tick();
const pin=pins.find(p=>p.title.includes('Hyundai'));assert(pin);pin.onclick();
assert.equal(trace.length,2);
await buttons.findLast(b=>b.textContent==='Suyu Church').onclick();
assert(mock.src);const link=$('#placeDetail .actions a.primary');const before=link.href;buttons.findLast(b=>b.textContent==='Main roads').onclick();assert.equal(link.href,before);assert.deepEqual(Object.fromEntries(new URL(link.href).searchParams),{api:'1',origin:'Suyudong Catholic Church, 165 Samgaksan-ro, Gangbuk-gu, Seoul',destination:'Seoul Hyundai Hospital, 374 Dobong-ro, Gangbuk-gu, Seoul'});$('#ko').onclick();
assert.deepEqual(Object.fromEntries(new URL(link.href).searchParams),{api:'1',origin:'수유동성당 서울특별시 강북구 삼각산로 165',destination:'서울현대병원 서울특별시 강북구 도봉로 374'});
$('#en').onclick();
buttons.findLast(b=>b.textContent==='Clear route').onclick();
$('#backList').onclick();$('#ko').onclick();ctx.select(0);await tick();$('#gps').onclick();
assert.equal(trace.length,2);
$('#home').onclick();assert.equal(trace.length,3);assert.deepEqual(errors,[]);
console.log('PASS mock camera',trace)
})().catch(e=>{console.error(e);process.exitCode=1})
