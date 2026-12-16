const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html'), js=html.split('<script>')[1].split('</script>')[0];
new Function(js);
const dom={},errors=[];
function el(){return {value:'',dataset:{},style:{setProperty(){}},classList:{contains(){return false},add(){},remove(){},toggle(){}},querySelector:()=>el(),replaceChildren(){},append(){},before(){},remove(){},focus(){},setAttribute(){},addEventListener(){},clientWidth:390,clientHeight:760}}
const $=key=>dom[key]??=el();
const ctx=vm.createContext({hits:0,AbortController,setTimeout,clearTimeout,document:{readyState:'complete',baseURI:'https://example.org/map/',querySelector:$,createElement:el,querySelectorAll:()=>[],documentElement:{}},window:{addEventListener(){}},ResizeObserver:class{observe(){}},requestAnimationFrame:setImmediate,cancelAnimationFrame:x=>x&&clearImmediate(x),URL,console:{error:e=>{errors.push(e);console.log(e)}},fetch:async url=>{
  const path=new URL(url,'https://example.org/map/').pathname.slice(5);return {ok:true,json:async()=>JSON.parse(read(path))}
}});
const resources=[];
let boot,removed=false;
ctx.document.readyState='loading';
ctx.window.addEventListener=(name,fn)=>{if(name==='load')boot=fn};
ctx.document.head={append(item){
 const url=item.src||item.href;
 resources.push(url);
 if(url.startsWith('./')){
   vm.runInContext(read(url),ctx);
   item.onload();
 }else if(item.src)item.onerror(); // Block the CDN and leave the stylesheet pending.
}};
$('#loading').remove=()=>{removed=true};
ctx.setTimeout=(fn,ms)=>ms===0?fn():setTimeout(fn,ms);
(async()=>{
 vm.runInContext(js,ctx);
 assert.deepEqual(resources,[]);
 await boot();
 assert(removed);assert.deepEqual(errors,[]);
 assert.equal(resources[0],'./search.js');
 assert(!resources.includes('./walk.js'));
 assert.equal(typeof $('#togglePanel').onclick,'function');
 assert.match($('#state').textContent,/overview/);
 ctx.fetch=(url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted'))));
 ctx.setTimeout=fn=>setTimeout(fn,1);
 await assert.rejects(vm.runInContext("readJSON('delayed')",ctx),/aborted/);
 console.log('PASS simulated mobile startup, CDN failure, request timeout');
})().catch(e=>{console.error(e);process.exitCode=1})
