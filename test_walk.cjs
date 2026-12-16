// Run with node test_walk.cjs. Reference Dijkstra with independent virtual endpoint edges.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const network=vm.runInNewContext(fs.readFileSync('walk.js','utf8')+';walkingNetwork');
const places=JSON.parse(fs.readFileSync('data/places.geojson')).features.map(f=>f.geometry.coordinates);
const mini=network({nodes:[[0,0],[.001,0],[.002,0],[.003,0]],edges:[[0,1],[2,3]],majorEdges:[0],bounds:[0,0,.004,.004]});
assert.equal(mini([0,0],[.002,0]).error,'disconnected');
assert.equal(mini([0,0],[.004,.004]).error,'outside');
assert.equal(mini([0,0],[0,0]).error,'near');
assert.equal(mini([0,0],[0,.0003]).error,'ambiguous');
assert.equal(Math.round(mini([.0001,0],[.0006,0]).majorMetres),56);
for(const file of ['walk','walk-trial']){
 const graph=require('./data/'+file+'.json'),find=network(graph);
 const {nodes,edges,bounds}=graph,major=new Set(graph.majorEdges);
 const x=111195*Math.cos((bounds[1]+bounds[3])*Math.PI/360);
 const length=(a,b)=>Math.hypot(x*(a[0]-b[0]),111195*(a[1]-b[1]));
 const adj=nodes.map(()=>[]);
 edges.forEach(([u,v],k)=>{for(const [a,b] of [[u,v],[v,u]])adj[a].push([b,length(nodes[u],nodes[v]),major.has(k)])});
 function snap(p){
   let best=Infinity,out;
   edges.forEach(([i,j],k)=>{
     const a=nodes[i],b=nodes[j],d=length(a,b);
     const t=Math.min(d,Math.max(0,(length(p,a)**2+d*d-length(p,b)**2)/(2*d)));
     const q=a.map((v,l)=>v+t/d*(b[l]-v));
     if(length(q,p)<best){best=length(q,p);out=[[i,t,major.has(k)],[j,d-t,major.has(k)]]}
   });return out;
 }
 const endpoints=places.map(snap);
 const less=([a,b],[c,d])=>a<c||a===c&&b<d;
 const add=([a,b],d,m)=>[a+d*(m?1.45:1),b+d];
 for(const prefer of graph.majorEdges?[false,true]:[false]){
   let count=0;
   for(const [src,start] of endpoints.entries()){
     const costs=nodes.map(()=>[Infinity,Infinity]),queue=new Set();
     function relax(i,pair){if(less(pair,costs[i])){costs[i]=pair;queue.add(i)}}
     for(const [i,d,m] of start)relax(i,add([0,0],d,!m&&prefer));
     while(queue.size){
       let i;
       for(const j of queue)if(i===undefined||less(costs[j],costs[i]))i=j;
       queue.delete(i);
       for(const [j,d,m] of adj[i])relax(j,add(costs[i],d,!m&&prefer));
     }
     for(const [dest,end] of endpoints.entries())if(src!==dest){
       const expected=end.map(([j,d,m])=>add(costs[j],d,!m&&prefer)).reduce((a,b)=>less(a,b)?a:b);
       const r=find(places[src],places[dest],prefer);
       assert(Math.abs(r.metres-expected[1])<1e-5,[src,dest,r.metres,expected]);
       if(prefer)assert(Math.abs(r.metres+0.45*(r.metres-r.majorMetres)-expected[0])<1e-5);
       count++;
     }
   }
   console.log(file,prefer,count,'PASS');
 }
}
const {displayWalk,directionsURL}=vm.runInNewContext(fs.readFileSync('walk.js','utf8')+';({displayWalk,directionsURL})',{URL});
const trial=network(require('./data/walk-trial.json'));
const from=places[0],to=places[2];
for(const prefer of [false,true]){
  const route=trial(from,to,prefer);
  const original=JSON.stringify(route.line);
  assert.notEqual(JSON.stringify(displayWalk(route)),original);
  assert.equal(JSON.stringify(route.line),original);
}
for(const origin of ['수유동성당',null]){
  const destination='서울현대병원';
  const url=new URL(directionsURL(origin,destination));
  assert.equal(url.pathname,'/maps/dir/');
  assert.deepEqual(Object.fromEntries(url.searchParams),{api:'1',...(origin?{origin}:{}),destination});
}
// Two pins on one side street can still have a cheaper weighted detour.
const fork=network({bounds:[0,0,.002,.002],nodes:[[0,0],[.001,0],[.0005,.00015]],edges:[[0,1],[0,2],[2,1]],majorEdges:[1,2]});
for(const [a,b] of [[.00002,.00098],[.00098,.00002]]){
 const shortest=fork([a,0],[b,0]),main=fork([a,0],[b,0],true);
 assert.equal(shortest.majorMetres,0);
 assert(main.majorMetres>110 && main.metres>shortest.metres);
 assert(main.metres+0.45*(main.metres-main.majorMetres)<1.45*shortest.metres);
}
assert.equal(fork([.00045,0],[.00055,0],true).majorMetres,0);
