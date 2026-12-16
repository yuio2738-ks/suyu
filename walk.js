// Local tangent plane for this small extract. Distances in metres.
function walkingNetwork({nodes,edges,majorEdges=[],centerlineEdges=[],bounds:[w,s,e,n]}){
  const scale=111195*Math.cos((s+n)*Math.PI/360);
  const length=(a,b)=>Math.hypot((a[0]-b[0])*scale,(a[1]-b[1])*111195);
  const adj=nodes.map(()=>[]);
  const major=new Set(majorEdges),centerlines=new Set(centerlineEdges);
  edges.forEach(([i,j],id)=>{
    const d=length(nodes[i],nodes[j]);
    adj[i].push([j,id,d]);adj[j].push([i,id,d]);
  });
  // Snap onto segments, not intersections. Never connect separate components.
  function snap(p){
    if(p[0]<w||p[0]>e||p[1]<s||p[1]>n)return null;
    let best=null;
    for(const [id,[i,j]] of edges.entries()){
      const a=nodes[i],b=nodes[j],dx=(b[0]-a[0])*scale,dy=(b[1]-a[1])*111195;
      const ratio=((p[0]-a[0])*scale*dx+(p[1]-a[1])*111195*dy)/(dx*dx+dy*dy);
      const t=Math.max(0,Math.min(1,ratio));
      const point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
      const gap=length(p,point);
      if(!best||gap<best.gap)best={i,j,id,point,gap};
    }
    return best && best.gap<=65?best:null;
  }
  return (from,to,preferMajor=false)=>{
    const a=snap(from),b=snap(to);
    if(!a||!b)return {error:'outside'};
    function result(points,edgeIds){
      const line=[points[0]],offsetEdges=[];
      let metres=0,majorMetres=0;
      for(let k=0;k<edgeIds.length;k++){
        const start=points[k],end=points[k+1],d=length(start,end);
        if(!d)continue;
        line.push(end);offsetEdges.push(centerlines.has(edgeIds[k]));metres+=d;
        if(major.has(edgeIds[k])){
          majorMetres+=d;
        }
      }
      if(metres<1)return {error:length(from,to)<5?'near':'ambiguous'};
      return {line,metres,majorMetres,offsetEdges,gaps:[a.gap,b.gap]};
    }


    // A* charges 45% extra for side streets. Straight-line distance stays admissible.
    // The final partial segment must be scored before choosing an endpoint.
    const goal=nodes.length;
    const total=new Float64Array(goal+1).fill(Infinity);
    const parent=new Int32Array(goal+1).fill(-1);
    const via=new Int32Array(goal+1);
    const open=new Map();
    function relax(i,prev,id,d){
      const cost=(prev<0?0:total[prev])+d*(preferMajor&&!major.has(id)?1.45:1);
      if(cost>=total[i])return;
      total[i]=cost;parent[i]=prev;via[i]=id;
      open.set(i,cost+(i===goal?0:length(nodes[i],b.point)));
    }
    // The direct segment competes with detours under the same cost function.
    if(a.id===b.id)relax(goal,-1,a.id,length(a.point,b.point));
    for(const i of [a.i,a.j])relax(i,-1,a.id,length(a.point,nodes[i]));
    while(open.size){
      let current,best=Infinity;
      for(const [i,f] of open)if(f<best){current=i;best=f}
      open.delete(current);
      if(current===goal){
        const points=[b.point],ids=[via[goal]];
        for(let i=parent[goal];i!==-1;i=parent[i]){
          points.push(nodes[i]);ids.push(via[i]);
        }
        points.push(a.point);
        return result(points.reverse(),ids.reverse());
      }
      if(current===b.i||current===b.j)
        relax(goal,current,b.id,length(nodes[current],b.point));
      for(const [j,id,d] of adj[current])relax(j,current,id,d);
    }
    return {error:'disconnected'};
  };
}

// Rendering only. Real sidewalk geometry must not be shifted or used as a road axis.
function displayWalk({line,offsetEdges}){
  const x=111195*Math.cos(line[0][1]*Math.PI/180),y=111195;
  const normals=offsetEdges.map((shift,i)=>{
    if(!shift)return null;
    const dx=(line[i+1][0]-line[i][0])*x,dy=(line[i+1][1]-line[i][1])*y;
    const d=Math.hypot(dx,dy);
    return d?[dy/d,-dx/d]:null;
  });
  return line.map(([lon,lat],i)=>{
    const a=normals[i-1],b=normals[i];
    const dx=(a?.[0]||0)+(b?.[0]||0),dy=(a?.[1]||0)+(b?.[1]||0);
    const k=6/Math.max(1,Math.hypot(dx,dy));
    return [lon+dx*k/x,lat+dy*k/y];
  });
}

// Let Google Maps choose the route. Omit the origin for device location.
function directionsURL(origin,destination){
  const url=new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');
  if(origin)url.searchParams.set('origin',origin);
  url.searchParams.set('destination',destination);
  return url.href;
}
