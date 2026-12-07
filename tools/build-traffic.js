// Builds site/data/traffic-network.js from the OpenStreetMap roads in site/data/surroundings.js:
// continuous driving routes (each one direction of travel) and walking routes for the regional traffic
// layer (site/js/region-traffic.js).
//
//   node tools/build-traffic.js            write the network file and print a summary
//   node tools/build-traffic.js --svg F    also draw the routes to an SVG file, for checking by eye
//
// The extract carries only each road's class and shape, so the rest is inferred:
//  - One-way: ramps (*_link) are one-way in their mapped direction. A motorway, trunk, primary or
//    secondary piece with a parallel twin 25 to 220 ft away that runs the other way, and lies on its left,
//    is one carriageway of a divided road (traffic keeps right, so the opposite carriageway is on the
//    driver's left). Motorways are always treated as one-way. Everything else carries both directions.
//  - Lanes and speeds come from the road class (estimates, not mapped values).
//  - Junctions: road ends within 6 ft of each other are joined. At each junction, each arriving direction
//    continues onto the departing one that turns least (under 50 degrees, preferring the same class),
//    one to one, so every road piece belongs to exactly one route and routes run through junctions.
// Run again whenever surroundings.js is regenerated.
'use strict';
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'site/data/surroundings.js'),'utf8');
const S=JSON.parse(src.slice(src.indexOf('{'),src.lastIndexOf('}')+1));

const drive={motorway:1,motorway_link:1,trunk:1,trunk_link:1,primary:1,primary_link:1,secondary:1,secondary_link:1,
  tertiary:1,tertiary_link:1,unclassified:1,residential:1,living_street:1};
const walkKinds={footway:1,cycleway:1,path:1};
// Class rank: higher is a bigger road.
const rank={motorway:9,trunk:8,primary:7,secondary:6,tertiary:5,motorway_link:4,trunk_link:4,primary_link:4,
  secondary_link:3,tertiary_link:3,unclassified:2,residential:1,living_street:0};
// Lanes in each direction and speed limit in mph, by class (estimates for Waukesha County roads).
const lanes={motorway:2,trunk:2,primary:2,secondary:1,tertiary:1};
const mph={motorway:70,trunk:55,primary:45,secondary:45,tertiary:40,motorway_link:40,trunk_link:35,primary_link:30,
  secondary_link:30,tertiary_link:30,unclassified:35,residential:25,living_street:15};

const toPts=flat=>{const p=[];for(let i=0;i<flat.length;i+=2)p.push([flat[i],flat[i+1]]);return p;};
const ways=[],walks=[];
for(const [kind,...flat] of S.roads){
  const pts=toPts(flat).filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>.5);
  if(pts.length<2)continue;
  if(drive[kind])ways.push({kind,pts});
  else if(walkKinds[kind])walks.push({kind,pts});
}

// ---- one-way inference ----
const segIndex=new Map(),cell=250;
const ckey=(x,y)=>Math.floor(x/cell)+','+Math.floor(y/cell);
ways.forEach((w,wi)=>{for(let i=1;i<w.pts.length;i++){
  const a=w.pts[i-1],b=w.pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/cell));
  const keys=new Set();for(let k=0;k<=n;k++)keys.add(ckey(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n));
  for(const k of keys){if(!segIndex.has(k))segIndex.set(k,[]);segIndex.get(k).push([wi,i]);}
}});
const divided=new Set(['motorway','trunk','primary','secondary']);
let twins=0;
for(const [wi,w] of ways.entries()){
  if(w.kind.endsWith('_link')||w.kind==='motorway'){w.oneway=true;continue;}
  if(!divided.has(w.kind)){w.oneway=false;continue;}
  // Vote along the piece: at several stations, is there a parallel road nearby, opposite and on the left?
  let left=0,right=0,samples=0;
  const L=w.pts.length;
  for(let i=1;i<L;i++){
    const a=w.pts[i-1],b=w.pts[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    for(let t=.5/Math.max(1,Math.round(len/150));t<1;t+=1/Math.max(1,Math.round(len/150))){
      const mx=a[0]+dx*t,my=a[1]+dy*t,ux=dx/len,uy=dy/len;samples++;
      let best=null;
      const cx=Math.floor(mx/cell),cy=Math.floor(my/cell);
      for(let p=-1;p<=1;p++)for(let q=-1;q<=1;q++)for(const [oj,k] of segIndex.get((cx+p)+','+(cy+q))||[]){
        if(oj===wi||!divided.has(ways[oj].kind))continue;
        const o=ways[oj],c=o.pts[k-1],e=o.pts[k],ex=e[0]-c[0],ey=e[1]-c[1],el=Math.hypot(ex,ey)||1;
        const along=(ex*ux+ey*uy)/el;
        if(along>-.9)continue; // needs to run the other way
        const s=Math.max(0,Math.min(1,((mx-c[0])*ex+(my-c[1])*ey)/(el*el)));
        const px=c[0]+ex*s-mx,py=c[1]+ey*s-my,d=Math.hypot(px,py);
        if(d<25||d>220)continue;
        if(!best||d<best.d)best={d,side:ux*py-uy*px,oj}; // x east, y south: positive cross = on the right
      }
      if(best){if(best.side<0){left++;(w.mates??=new Set()).add(best.oj);}else right++;}
    }
  }
  w.oneway=left>=Math.max(1,samples*.4)&&left>right*2;
}
// Both carriageways of a divided road see each other on their left; two ordinary parallel streets do not.
for(const w of ways)if(divided.has(w.kind)&&w.kind!=='motorway'&&w.oneway)
  w.keep=[...(w.mates||[])].some(j=>ways[j].oneway&&(ways[j].kind==='motorway'||ways[j].mates?.has(ways.indexOf(w))));
for(const w of ways){if(w.keep===false)w.oneway=false;if(w.oneway&&divided.has(w.kind)&&w.kind!=='motorway')twins++;}

// ---- junction graph ----
const snap=6,nodeOf=new Map(),nodes=[];
function nodeAt([x,y]){
  const i=Math.round(x/snap),j=Math.round(y/snap);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
    const n=nodeOf.get((i+a)+','+(j+b));
    if(n!==undefined&&Math.hypot(nodes[n].x-x,nodes[n].y-y)<=snap)return n;
  }
  nodes.push({x,y,out:[],in:[],kinds:new Set()});
  nodeOf.set(i+','+j,nodes.length-1);
  return nodes.length-1;
}
// Directed edges: one per one-way piece, two per two-way piece.
const edges=[];
for(const w of ways){
  const a=nodeAt(w.pts[0]),b=nodeAt(w.pts.at(-1));
  nodes[a].kinds.add(w.kind);nodes[b].kinds.add(w.kind);
  const add=(pts,from,to,two)=>{
    const e={kind:w.kind,pts,from,to,two,next:-1,prev:-1,id:edges.length,way:w};
    edges.push(e);nodes[from].out.push(e.id);nodes[to].in.push(e.id);return e;
  };
  const f=add(w.pts,a,b,!w.oneway);
  if(!w.oneway){const r=add(w.pts.slice().reverse(),b,a,true);f.twin=r.id;r.twin=f.id;}
}
for(const n of nodes)n.degree=new Set([...n.out,...n.in].map(id=>edges[id].way)).size;
const heading=(p,q)=>Math.atan2(q[0]-p[0],q[1]-p[1]);
const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
// Heading over the first or last ~60 ft of an edge, so a tiny end segment does not decide it.
function endHeading(pts,atEnd){
  const list=atEnd?pts.slice().reverse():pts;let i=1;
  while(i<list.length-1&&Math.hypot(list[i][0]-list[0][0],list[i][1]-list[0][1])<60)i++;
  const h=heading(list[0],list[i]);return atEnd?h+Math.PI:h;
}
for(const n of nodes){
  const pairs=[];
  for(const i of n.in)for(const o of n.out){
    const a=edges[i],b=edges[o];
    if(a.twin===o||a.way===b.way)continue;
    const t=turn(endHeading(a.pts,true),endHeading(b.pts,false));
    if(t>50*Math.PI/180)continue;
    const cost=t+.35*Math.abs(rank[a.kind]-rank[b.kind]);
    pairs.push([cost,i,o]);
  }
  pairs.sort((p,q)=>p[0]-q[0]);
  for(const [,i,o] of pairs)if(edges[i].next<0&&edges[o].prev<0){edges[i].next=o;edges[o].prev=i;}
}

// ---- routes: follow next pointers from each edge with no predecessor, then any remaining cycles ----
const used=new Uint8Array(edges.length),routes=[];
function follow(start){
  const chain=[];let e=start;
  while(e>=0&&!used[e]){used[e]=1;chain.push(edges[e]);e=edges[e].next;}
  return chain;
}
const starts=edges.filter(e=>e.prev<0).map(e=>e.id);
for(const s of starts)routes.push(follow(s));
for(const e of edges)if(!used[e.id])routes.push(follow(e.id));

// ---- traffic signals (inferred; the extract has no signal tags) ----
// A signal wherever pieces of tertiary-or-bigger road, at least one secondary or bigger, (not motorways or ramps) meet with at least three arms,
// one of them crossing the others (a way passing through a shared point gives two arms, one ending there one).
// That leaves out a road that is merely split, and a divided highway merging back into one road. The points of
// one crossing (each carriageway of a divided road meets the other road separately) are one intersection with
// one timing. Cycle and green split are estimates: 90 s where a trunk or primary road crosses, 75 s otherwise,
// with the bigger road getting the longer green.
const signalKinds=new Set(['trunk','primary','secondary','tertiary']);
const vkey=(x,y)=>Math.round(x/snap)+','+Math.round(y/snap);
const meet=new Map();
ways.forEach((w,wi)=>{
  if(!signalKinds.has(w.kind))return;
  w.pts.forEach((p,i)=>{
    const k=vkey(p[0],p[1]);if(!meet.has(k))meet.set(k,{x:p[0],y:p[1],arms:[]});
    const m=meet.get(k),L=w.pts.length;
    if(i>0)m.arms.push({wi,kind:w.kind,h:heading(p,w.pts[i-1])});
    if(i<L-1)m.arms.push({wi,kind:w.kind,h:heading(p,w.pts[i+1])});
  });
});
const signalPoints=[];
for(const [k,m] of meet){
  if(new Set(m.arms.map(a=>a.wi)).size<2||m.arms.length<3)continue;
  const crossing=m.arms.some(a=>m.arms.some(b=>Math.abs(Math.sin(a.h-b.h))>.6));
  if(crossing)signalPoints.push({k,...m});
}
// Cluster the points of one intersection.
const parent=signalPoints.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
for(let i=0;i<signalPoints.length;i++)for(let j=i+1;j<signalPoints.length;j++)
  if(Math.hypot(signalPoints[i].x-signalPoints[j].x,signalPoints[i].y-signalPoints[j].y)<200)parent[find(i)]=find(j);
const clusters=new Map();
signalPoints.forEach((p,i)=>{const r=find(i);if(!clusters.has(r))clusters.set(r,[]);clusters.get(r).push(p);});
const signals=[],signalAt=new Map();
for(const list of clusters.values()){
  const arms=list.flatMap(p=>p.arms),top=arms.reduce((a,b)=>rank[b.kind]>rank[a.kind]?b:a);
  const minor=arms.filter(a=>Math.abs(Math.sin(a.h-top.h))>.6).reduce((a,b)=>!a||rank[b.kind]>rank[a.kind]?b:a,null);
  // Two county roads crossing in the country usually get a four-way stop, not a signal.
  if(rank[top.kind]<rank.secondary)continue;
  const big=['trunk','primary'].includes(top.kind);
  const x=list.reduce((s,p)=>s+p.x,0)/list.length,y=list.reduce((s,p)=>s+p.y,0)/list.length;
  for(const p of list)signalAt.set(p.k,signals.length);
  // [x, y, major axis heading (degrees), cycle (s), green share of the major axis]
  signals.push([Math.round(x),Math.round(y),Math.round(((top.h*180/Math.PI)%180+180)%180),big?90:75,
    minor&&rank[top.kind]>rank[minor.kind]?.6:.5]);
}

const round=v=>Math.round(v);
const out={source:'Inferred from the OpenStreetMap roads in surroundings.js by tools/build-traffic.js; '+
  'directions, lanes and speeds are estimates by road class.',drive:[],walk:[]};
const length=pts=>pts.reduce((s,p,i)=>i?s+Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]):0,0);
const totals={};
for(const chain of routes){
  const pts=[],kinds=[],junctions=[];let s=0;
  // Dominant class by length.
  const byKind={};
  for(const e of chain){
    const L=length(e.pts);byKind[e.kind]=(byKind[e.kind]||0)+L;
    if(pts.length){
      // A junction where this route meets roads at least as big as itself: worth slowing for.
      const n=nodes[e.from];
      if(n.degree>=3)junctions.push(round(s));
    }
    for(const p of (pts.length?e.pts.slice(1):e.pts)){pts.push(p);kinds.push(e.kind);}
    s+=L;
  }
  // Signals along the route, [intersection, station]: one stop per intersection (a divided crossing road
  // is met twice, once per carriageway; drivers stop only before the first).
  const lights=[];let along=0;
  pts.forEach((p,i)=>{
    if(i)along+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]);
    const g=signalAt.get(vkey(p[0],p[1]));
    if(g!==undefined&&!kinds[i].startsWith('motorway')&&!lights.some(([h,at])=>h===g&&along-at<400))lights.push([g,round(along)]);
  });
  const kind=Object.entries(byKind).sort((a,b)=>b[1]-a[1])[0][0];
  const L=length(pts);
  if(L<200)continue;
  const two=chain[0].two;
  // Starting and ending at a dead end or the map edge vs. a junction: the renderer fades cars there.
  const flat=[];for(const p of pts)flat.push(round(p[0]),round(p[1]));
  out.drive.push({c:kind,two:two?1:0,n:lanes[kind]&&(!two||kind==='motorway')?lanes[kind]:1,v:mph[kind],
    j:junctions,...(lights.length?{g:lights}:{}),p:flat});
  totals[kind]=totals[kind]||{routes:0,miles:0};totals[kind].routes++;totals[kind].miles+=L/5280;
}
for(const w of walks){
  const flat=[];for(const p of w.pts)flat.push(round(p[0]),round(p[1]));
  if(length(w.pts)>=120)out.walk.push({c:w.kind,p:flat});
}
out.drive.sort((a,b)=>rank[b.c]-rank[a.c]);
out.signals=signals;

const file=path.join(root,'site/data/traffic-network.js');
fs.writeFileSync(file,'/* Regional traffic routes for site/js/region-traffic.js, in local feet (x east, y south).\n'+
  '   Map data © OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright).\n'+
  '   Generated by tools/build-traffic.js; do not edit by hand. */\nconst TRAFFIC_NETWORK='+JSON.stringify(out)+';\n');
const ends=edges.length,joined=edges.filter(e=>e.next>=0).length;
console.log('ways',ways.length,'divided carriageways found',twins,'directed edges',ends,'continuing through a junction',joined);
console.log('signalized intersections',signals.length,'from',signalPoints.length,'meeting points; routes with signals',out.drive.filter(r=>r.g).length);
console.log('drive routes',out.drive.length,'walk routes',out.walk.length,'file',(fs.statSync(file).size/1024).toFixed(0)+' KB');
for(const [k,v] of Object.entries(totals).sort((a,b)=>rank[b[0]]-rank[a[0]]))
  console.log(' ',k.padEnd(15),String(v.routes).padStart(5),'routes',v.miles.toFixed(1).padStart(7),'mi');

const svgAt=process.argv.indexOf('--svg');
if(svgAt>0){
  const color={motorway:'#c0392b',trunk:'#d35400',primary:'#e67e22',secondary:'#f1c40f',tertiary:'#27ae60',
    motorway_link:'#8e44ad',trunk_link:'#8e44ad',primary_link:'#8e44ad',residential:'#7f8c8d',unclassified:'#95a5a6'};
  const [cx,cy]=S.center,h=S.half;
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cx-h} ${cy-h} ${2*h} ${2*h}" width="2400" height="2400"><rect x="${cx-h}" y="${cy-h}" width="${2*h}" height="${2*h}" fill="#fff"/>`;
  for(const r of out.drive){
    const pts=[];for(let i=0;i<r.p.length;i+=2)pts.push(r.p[i]+','+r.p[i+1]);
    const hue=Math.floor(Math.random()*360);
    svg+=`<polyline fill="none" stroke="${r.two?color[r.c]||'#999':`hsl(${hue},70%,40%)`}" stroke-width="${r.two?20:40}" points="${pts.join(' ')}"/>`;
  }
  for(const w of out.walk){const pts=[];for(let i=0;i<w.p.length;i+=2)pts.push(w.p[i]+','+w.p[i+1]);
    svg+=`<polyline fill="none" stroke="#2e86de" stroke-width="12" points="${pts.join(' ')}"/>`;}
  for(const [x,y] of signals)svg+=`<circle cx="${x}" cy="${y}" r="90" fill="none" stroke="#e00" stroke-width="30"/>`;
  fs.writeFileSync(process.argv[svgAt+1],svg+'</svg>');
}
