'use strict';
// The commercial strip just north of the neighborhood, between Lexington Drive, Robruck Lane,
// Snyder Way and Summit Avenue: townhomes, the church, Culver's, the dance studio, the Kids Club
// and Ixonia Bank. Outside the modeled community, so the mapped surroundings drew it as generic
// footprints on one gray slab. This file replaces that with a hand-traced version.
//
// Traced from satellite imagery, in image pixels, then registered to the model's feet with
// stripFt() (fit on the Kids Club, the bank and the Snyder Way / Lexington Drive / Robruck Lane
// centerlines; residual about 15 ft). Building footprints still come from OpenStreetMap, so each
// authored building is matched to its footprint by center. Heights, roofs, colors, parking rows,
// cars, lights and trees are illustrative.
//
// Used by surroundings.js: stripClaims (which mapped buildings are replaced here), paintStrip
// (ground, painted into the tiles and the backdrop), stripMeshes (buildings, cars, poles),
// stripTrees (trees in the model's own tree format) and stripTouches (tiles that get more pixels).

// Feet from satellite pixels (image 3 of the reference set; 0.75 px per foot, north up).
const stripFt=(x,y)=>[1018+(x-845)/.75,-438+(y-520)/.75];
const stripRing=flat=>{const r=[];for(let i=0;i<flat.length;i+=2)r.push(stripFt(flat[i],flat[i+1]));return r};
// Where the strip's own ground, trees and buildings apply [left, top, right, bottom] in feet.
const STRIP_BOX=[520,-1190,1900,-100];
const stripHit=([l,t,r,b],pad=0)=>l<=STRIP_BOX[2]+pad&&r>=STRIP_BOX[0]-pad&&t<=STRIP_BOX[3]+pad&&b>=STRIP_BOX[1]-pad;
function stripTouches(X,Y,S){return stripHit([X,Y,X+S,Y+S])}

const stripColor={
  lot:'#4d5054',lotPale:'#8a8c8d',road:'#56595c',curb:'#bdb9ab',walk:'#c9c5b8',tanWalk:'#cdb98f',concrete:'#bdb8aa',
  stall:'#d9d8d0',yellow:'#d4ae35',lawn:'#8da56a',lawnDry:'#a2a06a',wood:'#4f663b',bed:'#6d4a3a',median:'#7c9a5b'
};

// Parking rows: [x1, y1, x2, y2, side, depth] in pixels. The row's front line runs from the first
// point to the second; stalls extend `depth` feet to its right (+1: south when heading east) or
// its left (-1: north when heading east). Stall lines, parked cars and lights follow from these.
const stripRows=[
  // Culver's
  [843,248,1030,248,-1,16],[843,255,843,303,1,16],
  // North office
  [835,122,835,205,1,16],[861,142,861,197,-1,16],[861,142,861,197,1,16],[950,207,1002,207,1,16],
  // Dance studio
  [868,382,1040,382,1,16],[868,420,1040,420,-1,16],[1030,340,1030,395,-1,16],
  // Kids Club
  [860,478,977,478,-1,16],[997,485,997,545,-1,16],[883,608,950,608,1,16],
  // Ixonia Bank
  [1070,498,1070,562,1,16],[1148,583,1197,583,1,14]
];

// Paved lots.
const stripLots=[
  {color:'lot',ring:[820,111,893,111,940,113,987,137,1027,173,1030,200,1013,223,833,223,820,217]},
  {color:'lot',ring:[835,227,1030,227,1037,250,1035,270,1033,290,1047,303,1067,317,1085,337,1093,377,1100,420,1083,420,1079,383,1072,350,1053,330,1030,320,1000,320,933,323,853,323,832,307]},
  {color:'lotPale',ring:[828,333,1056,333,1060,390,1050,418,860,418,828,400]},
  {color:'lot',ring:[833,452,995,452,993,487,1017,493,1017,560,987,577,1037,602,1037,610,960,630,883,633,833,607]},
  {color:'lot',ring:[1049,473,1103,470,1140,475,1183,480,1210,527,1233,573,1230,600,1207,607,1153,587,1100,580,1068,577,1050,560]}
];
// Lawn islands and strips inside or beside the lots.
const stripLawn=[
  [875,260,883,260,883,304,875,304],[913,262,919,262,919,297,913,297],
  [1153,490,1203,487,1205,545,1160,553],[1005,150,1030,175,1030,225,1008,225],
  [1000,505,1030,507,1030,560,1005,565]
];
// Planting beds (mulch) along the dance studio and Robruck Lane.
const stripBeds=[
  [868,420,1040,420,1040,428,868,428],[860,430,1020,432,1020,438,860,436]
];
const stripWalks=[
  [860,377,1018,377,1018,383,860,383],                  // dance studio frontage
  [897,498,982,498,982,506,897,506],[967,498,982,498,982,577,967,577], // Kids Club, tan concrete
  [655,255,680,255,680,408,655,408],                    // townhomes west row
  [725,255,745,255,745,408,725,408]
];
const stripTanWalk=[1,2];  // indices into stripWalks painted tan

// Woods and meadow: [kind, polygon in pixels, tree spacing in feet].
const stripGround=[
  ['wood',[600,440,700,432,790,436,832,452,836,610,830,700,760,705,640,700,590,640,592,500],15],
  ['wood',[560,690,760,690,1000,700,1250,680,1500,560,1570,560,1570,700,1250,760,900,790,560,790],17],
  ['wood',[990,430,1020,440,1046,560,1030,600,985,600,985,490],17],
  ['wood',[1005,148,1035,150,1050,260,1030,262,1002,230],14],
  ['wood',[1100,625,1190,610,1270,680,1180,740,1090,720],17],
  ['dry',[870,640,1010,632,1030,700,880,710],0],
  ['dry',[1160,520,1300,470,1420,580,1330,640,1210,610],0]
];

// Buildings: matched by the center of the mapped footprint. `fit` frames are along the long side.
// roof: gable | hip | flat. rise is roof height as a fraction of the span.
const stripSpecs=[
  {at:[1101,-390],name:'Kids Club',hours:[6.5,18.5],wings:[
    {s:[0,1],t:[0,1],eave:15,roof:'hip',rise:.34,wall:'#c8c3b4',roofColor:'#444a53'},
    {s:[.24,.62],t:[-.04,.52],eave:15,roof:'gable',across:true,rise:.5,wall:'#c8c3b4',roofColor:'#444a53'},
    {s:[.9,1.12],t:[.12,.88],eave:11,roof:'flat',wall:'#c9b690',roofColor:'#6c6a65'}
  ],windows:{rows:1,z:[4,10],spacing:15,w:7,color:'#35444f'}},
  {at:[1140,-650],name:'Dance studio strip',hours:[15,21.5],wings:[
    {s:[0,1],t:[0,1],eave:13,roof:'flat',wall:'#d3c6aa',roofColor:'#9b9a94',trim:'#7e3350',band:[8.5,13]}
  ],windows:{rows:1,z:[0.8,8],spacing:21,w:15,color:'#3c4e5a',side:'south'},units:[
    {s:[0,1],z:[11.5,13],color:'#86374f'}
  ]},
  {at:[1163,-743],name:"Culver's",hours:[10,22.5],wings:[
    {s:[0,1],t:[0,1],eave:12,roof:'hip',rise:.3,wall:'#e1dfd8',roofColor:'#7d8a97'},
    {s:[.84,1.16],t:[.1,.9],eave:10.5,roof:'flat',wall:'#f2f1ec',roofColor:'#d9d8d2'}
  ],windows:{rows:1,z:[3,9],spacing:11,w:7,color:'#3a4953'},units:[]},
  {at:[1133,-910],name:'Office',wings:[
    {s:[0,1],t:[0,1],eave:14,roof:'gable',rise:.4,wall:'#dcd8cd',roofColor:'#4d5258'},
    {s:[.25,.6],t:[-.12,1.12],eave:14,roof:'gable',across:true,rise:.5,wall:'#dcd8cd',roofColor:'#4d5258'}
  ],windows:{rows:2,z:[3,7],spacing:12,w:4.5,color:'#3a4651'}},
  {at:[772,-904],name:'Church',wings:[
    {s:[0,1],t:[0,1],eave:15,roof:'gable',rise:.42,wall:'#a45d48',roofColor:'#a9b8ac'},
    {s:[.31,.62],t:[-.43,1.42],eave:15,roof:'gable',across:true,rise:.55,wall:'#a45d48',roofColor:'#a9b8ac'}
  ],windows:{rows:1,z:[4,12],spacing:14,w:3.5,color:'#4a5a66'}},
  {at:[1405,-429],name:'Ixonia Bank',hours:[8,17],wings:[
    {s:[0,1],t:[0,1],eave:13,roof:'hip',rise:.36,wall:'#b8a088',roofColor:'#5a4740'}
  ],windows:{rows:1,z:[3,10],spacing:14,w:8,color:'#3a4b57'}},
  {at:[776,-663],name:'Townhomes west',townhomes:{court:1}},
  {at:[878,-672],name:'Townhomes east',townhomes:{court:-1}}
];

let stripModel=null;
function stripData(){
  if(stripModel)return stripModel;
  const rows=stripRows.map(([a,b,c,d,side,depth])=>{
    const [p,q]=[stripFt(a,b),stripFt(c,d)],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
    const u=[(q[0]-p[0])/len,(q[1]-p[1])/len],n=[-u[1]*side,u[0]*side];
    return {p,q,len,u,n,depth};
  });
  stripModel={
    rows,lots:stripLots.map(l=>({...l,ring:stripRing(l.ring)})),lawn:stripLawn.map(stripRing),beds:stripBeds.map(stripRing),
    walks:stripWalks.map(stripRing),ground:stripGround.map(([kind,ring,spacing])=>({kind,ring:stripRing(ring),spacing})),
    trees:null
  };
  return stripModel;
}
function stripBounds(ring){
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  for(const [x,y] of ring){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y)}
  return [l,t,r,b];
}
// Mapped footprints replaced by authored ones: the specs find their footprint by center.
function stripClaims(buildings){
  const found=new Map();
  for(const spec of stripSpecs){
    let best=null,gap=40;
    for(const b of buildings){const d=Math.hypot(b.center[0]-spec.at[0],b.center[1]-spec.at[1]);if(d<gap){gap=d;best=b}}
    if(best)found.set(best,spec);
  }
  return found;
}

// A point where the strip draws the roads itself.
const stripContains=([x,y])=>x>=STRIP_BOX[0]&&x<=STRIP_BOX[2]&&y>=STRIP_BOX[1]&&y<=STRIP_BOX[3];

// ---- Ground -------------------------------------------------------------------------------

function stripOffset(path,d){
  return path.map((p,i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    let dx=b[0]-a[0],dy=b[1]-a[1];const L=Math.hypot(dx,dy)||1;dx/=L;dy/=L;
    return [p[0]-dy*d,p[1]+dx*d];
  });
}
function stripNearest(path,[x,y]){
  let best=Infinity,at=null;
  for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1;
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)),q=[a[0]+dx*t,a[1]+dy*t],d=Math.hypot(q[0]-x,q[1]-y);
    if(d<best){best=d;at=q}
  }
  return {d:best,at};
}

function paintStrip(g,region,ftPerPx,D){
  const [l,t,r,b]=region;
  if(!stripHit(region))return;
  const S=stripData(),hit=box=>box[0]<=r&&box[2]>=l&&box[1]<=b&&box[3]>=t;
  const fill=(ring,color,alpha=1)=>{g.globalAlpha=alpha;g.beginPath();tracePath(g,ring,true);g.fillStyle=color;g.fill()};
  const line=(path,color,w,dash)=>{g.beginPath();tracePath(g,path);g.strokeStyle=color;g.lineWidth=Math.max(w,ftPerPx*.9);g.setLineDash(dash||[]);g.stroke();g.setLineDash([])};
  g.save();g.lineJoin='round';g.lineCap='butt';
  // Woods floor and dry meadow.
  for(const gr of S.ground){
    if(!hit(stripBounds(gr.ring)))continue;
    fill(gr.ring,gr.kind==='wood'?stripColor.wood:stripColor.lawnDry,gr.kind==='wood'?.9:.8);
  }
  g.globalAlpha=1;
  // Roads the strip draws itself (mapped roads inside it), then paving.
  const strip=D.roads.filter(road=>road.strip&&hit(road.box));
  const kinds=(...k)=>strip.filter(road=>k.includes(road.kind));
  // Summit Avenue: a grass verge and median, then each carriageway with curbs and lane lines.
  const carriages=kinds('trunk');
  for(const road of carriages)line(road.path,stripColor.median,road.w+26);
  for(const road of kinds('trunk_link','motorway_link'))line(road.path,stripColor.median,road.w+10);
  for(const road of [...carriages,...kinds('trunk_link','motorway_link')]){
    line(road.path,stripColor.curb,road.w+2.4);
    line(road.path,stripColor.road,road.w);
  }
  for(const road of carriages){
    const mid=road.path[Math.floor(road.path.length/2)];
    let side=1,near=Infinity;
    for(const other of carriages){
      if(other===road)continue;
      const {d,at}=stripNearest(other.path,mid);
      if(d<near){near=d;
        const a=road.path[0],c=road.path.at(-1),nx=-(c[1]-a[1]),ny=c[0]-a[0];
        side=((at[0]-mid[0])*nx+(at[1]-mid[1])*ny)>=0?1:-1}
    }
    const half=road.w/2;
    line(stripOffset(road.path,side*(half-1)),stripColor.yellow,.7);
    line(stripOffset(road.path,-side*(half-1.2)),'#e4e2da',.7);
    line(road.path,'#e4e2da',.6,[9,27]);
  }
  // Lots: asphalt, then lawn islands and stall lines.
  for(const lot of S.lots){
    if(!hit(stripBounds(lot.ring)))continue;
    g.beginPath();tracePath(g,lot.ring,true);g.strokeStyle=stripColor.curb;g.lineWidth=2.6;g.stroke();
    fill(lot.ring,stripColor[lot.color]);
  }
  for(const road of strip.filter(x=>['service','unclassified'].includes(x.kind)))line(road.path,stripColor.lot,Math.min(road.w,20));
  for(const road of strip.filter(x=>['cycleway','path','footway'].includes(x.kind)))line(road.path,stripColor.walk,road.kind==='cycleway'?8:5);
  for(const road of strip.filter(x=>['residential','tertiary','secondary','primary'].includes(x.kind))){
    line(road.path,stripColor.curb,road.w+2.4);line(road.path,stripColor.road,road.w);
  }
  // Robruck Lane's south leg is concrete, ending in a turnaround, then a path south.
  const stem=[[1023,458],[1024,520],[1031,566],[1058,596]].map(p=>stripFt(...p));
  if(hit(stripBounds(stem))){
    line(stem,stripColor.curb,31);line(stem,stripColor.concrete,28);
    const bulb=stripFt(1067,603);g.beginPath();g.arc(bulb[0],bulb[1],27,0,7);g.fillStyle=stripColor.concrete;g.fill();
    line([stripFt(1067,628),stripFt(1062,670),stripFt(1040,700)],stripColor.walk,6);
  }
  for(const ring of S.lawn)if(hit(stripBounds(ring)))fill(ring,stripColor.lawn);
  for(const ring of S.beds)if(hit(stripBounds(ring)))fill(ring,stripColor.bed);
  S.walks.forEach((ring,i)=>{if(hit(stripBounds(ring)))fill(ring,stripTanWalk.includes(i)?stripColor.tanWalk:stripColor.walk)});
  for(const row of S.rows){
    const box=stripBounds([row.p,row.q].map(p=>[p[0]-row.depth-2,p[1]-row.depth-2]).concat([row.p,row.q].map(p=>[p[0]+row.depth+2,p[1]+row.depth+2])));
    if(!hit(box))continue;
    const stalls=Math.floor(row.len/9);
    g.beginPath();
    for(let i=0;i<=stalls;i++){
      const s=row.len*i/stalls,x=row.p[0]+row.u[0]*s,y=row.p[1]+row.u[1]*s;
      g.moveTo(x,y);g.lineTo(x+row.n[0]*row.depth,y+row.n[1]*row.depth);
    }
    g.strokeStyle=stripColor.stall;g.lineWidth=Math.max(.45,ftPerPx*.9);g.globalAlpha=.8;g.stroke();g.globalAlpha=1;
  }
  // Building pads: a darker apron where buildings meet the pavement, and soft shadows.
  for(const [b] of D.claimed||[]){
    if(!hit(b.box))continue;
    fill(b.ring.map(([x,y])=>[x+3,y+4]),'#3a4436',.4);
  }
  g.restore();
}


// ---- Buildings and props ------------------------------------------------------------------

// A rectangle fitted to a footprint, long side first: unit vectors and extents along them.
function stripFrame(ring){
  let best=null;
  for(let i=0;i<ring.length;i++){
    const p=ring[i],q=ring[(i+1)%ring.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]);if(len<1)continue;
    const u=[(q[0]-p[0])/len,(q[1]-p[1])/len],v=[-u[1],u[0]];
    const su=ring.map(([x,y])=>x*u[0]+y*u[1]),sv=ring.map(([x,y])=>x*v[0]+y*v[1]);
    const fit={u,v,a:Math.min(...su),b:Math.max(...su),c:Math.min(...sv),d:Math.max(...sv)};
    fit.area=(fit.b-fit.a)*(fit.d-fit.c);
    if(!best||fit.area<best.area)best=fit;
  }
  let {u,v,a,b,c,d}=best;
  if(b-a<d-c){[u,v]=[v,u];[a,b,c,d]=[c,d,a,b]}
  return {u,v,a,b,c,d,len:b-a,wid:d-c};
}

const stripCarColors=['#2b2d31','#8a8d91','#c9cacc','#9b2f2c','#2f4c7a','#ebe9e2','#4b5a4a','#6b4a30','#1c1d20','#b8bcc0'];

function stripMeshes(T,height,{high,light}){
  const D=surroundings(),S=stripData();
  if(!D||!D.claimed)return [];
  const out={pos:[],rgb:[]},colors=new Map();
  const paint=c=>{if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c)};
  const quad=(p,c)=>{const k=paint(c);for(const i of [0,1,2,0,2,3]){out.pos.push(...p[i]);out.rgb.push(k.r,k.g,k.b)}};
  const tri=(p,c)=>{const k=paint(c);for(const q of p){out.pos.push(...q);out.rgb.push(k.r,k.g,k.b)}};
  // Lit windows at night: a second, glowing layer just in front of the glass, one per opening hours.
  const glows=new Map();
  const glowQuad=(key,p,c)=>{
    if(!glows.has(key))glows.set(key,{pos:[],rgb:[]});
    const g=glows.get(key),k=paint(c);
    for(const i of [0,1,2,0,2,3]){g.pos.push(...p[i]);g.rgb.push(k.r,k.g,k.b)}
  };

  for(const [footprint,spec] of D.claimed){
    const fr=stripFrame(footprint.ring);
    const base=Math.min(...footprint.ring.map(p=>height(...p)))-.5;
    // s runs along the long side, t across it, both from the fitted rectangle's corner.
    const at=(s,t,z)=>{const a=fr.a+s,c=fr.c+t;return [fr.u[0]*a+fr.v[0]*c,base+z,fr.u[1]*a+fr.v[1]*c]};
    const shade=(color,k)=>'#'+new T.Color(color).multiplyScalar(k).getHexString();
    // A flat panel on a wall, pushed slightly outward so it does not fight the wall.
    const hours=spec.hours,glowKey=hours?'pub '+hours.join(' '):null;
    const panel=(s0,t0,s1,t1,z0,z1,color,out_,glow)=>{
      const o=[out_[0]*.14,out_[1]*.14],P=(s,t,z,k=1)=>{const p=at(s,t,z);return [p[0]+o[0]*k,p[1],p[2]+o[1]*k]};
      quad([P(s0,t0,z0),P(s1,t1,z0),P(s1,t1,z1),P(s0,t0,z1)],color);
      if(glow)glowQuad(glow,[P(s0,t0,z0,1.7),P(s1,t1,z0,1.7),P(s1,t1,z1,1.7),P(s0,t0,z1,1.7)],glow==='home'?'#ffd28c':'#ffe0ae');
    };
    const outward={c:[-fr.v[0],-fr.v[1]],d:[fr.v[0],fr.v[1]],a:[-fr.u[0],-fr.u[1]],b:[fr.u[0],fr.u[1]]};

    // One block: walls and roof over [A0,A1]x[B0,B1] (a along the ridge). map(a,b,z) places it.
    const block=(A0,A1,B0,B1,w,map)=>{
      const eave=w.eave,rise=(w.rise||.35)*(B1-B0),Bm=(B0+B1)/2,H=eave+rise,o=1.4;
      const wallColor=w.wall,roofColor=w.roofColor,trim=w.trim||shade(w.wall,.88);
      const wallq=(a0,b0,a1,b1)=>quad([map(a0,b0,0),map(a1,b1,0),map(a1,b1,eave),map(a0,b0,eave)],wallColor);
      wallq(A0,B0,A1,B0);wallq(A1,B0,A1,B1);wallq(A1,B1,A0,B1);wallq(A0,B1,A0,B0);
      quad([map(A0,B0,0),map(A1,B0,0),map(A1,B0,1.6),map(A0,B0,1.6)],shade(wallColor,.78));
      if(w.roof==='flat'){
        quad([map(A0,B0,eave),map(A1,B0,eave),map(A1,B1,eave),map(A0,B1,eave)],roofColor);
        const par=(a0,b0,a1,b1)=>quad([map(a0,b0,eave),map(a1,b1,eave),map(a1,b1,eave+1.4),map(a0,b0,eave+1.4)],trim);
        par(A0,B0,A1,B0);par(A1,B0,A1,B1);par(A1,B1,A0,B1);par(A0,B1,A0,B0);
        return {top:eave};
      }
      if(w.roof==='gable'){
        for(const a of [A0,A1])tri([map(a,B0,eave),map(a,B1,eave),map(a,Bm,H)],wallColor);
        quad([map(A0-o,B0-o,eave-.7),map(A1+o,B0-o,eave-.7),map(A1+o,Bm,H),map(A0-o,Bm,H)],roofColor);
        quad([map(A1+o,B1+o,eave-.7),map(A0-o,B1+o,eave-.7),map(A0-o,Bm,H),map(A1+o,Bm,H)],shade(roofColor,.86));
        return {top:H};
      }
      // hip
      const half=Math.min((B1-B0)/2,(A1-A0)/2),a0=A0+half,a1=A1-half;
      const E=(a,b)=>map(a,b,eave-.7);
      quad([E(A0-o,B0-o),E(A1+o,B0-o),map(a1,Bm,H),map(a0,Bm,H)],roofColor);
      quad([E(A1+o,B1+o),E(A0-o,B1+o),map(a0,Bm,H),map(a1,Bm,H)],shade(roofColor,.86));
      tri([E(A0-o,B1+o),E(A0-o,B0-o),map(a0,Bm,H)],shade(roofColor,.93));
      tri([E(A1+o,B0-o),E(A1+o,B1+o),map(a1,Bm,H)],shade(roofColor,.93));
      return {top:H};
    };
    const wing=w=>{
      const s0=fr.len*w.s[0],s1=fr.len*w.s[1],t0=fr.wid*w.t[0],t1=fr.wid*w.t[1];
      return w.across?block(t0,t1,s0,s1,w,(a,b,z)=>at(b,a,z)):block(s0,s1,t0,t1,w,(a,b,z)=>at(a,b,z));
    };

    if(spec.townhomes){
      // Eight units to a row: a long gable with a front gable, garage and door on the court side.
      const courtD=fr.v[0]*spec.townhomes.court>0,units=Math.max(2,Math.round(fr.len/23)),pitch=fr.len/units;
      const wallColors=['#e4e1d8','#cdd4d9','#d9d1bc','#bcc8cf'],front=courtD?fr.wid:0;
      const sideOut=courtD?outward.d:outward.c,backOut=courtD?outward.c:outward.d;
      const roof='#5b5e63';
      for(let i=0;i<units;i++){
        const s0=pitch*i,s1=pitch*(i+1),color=wallColors[(i*5+(spec.townhomes.court>0?0:2))%4];
        block(s0,s1,0,fr.wid,{eave:23,roof:'gable',rise:.2,wall:color,roofColor:roof},(a,b,z)=>at(a,b,z));
        // Front gable over the garage.
        const g0=s0+3,g1=s1-3,gt0=courtD?fr.wid-14:-0,gt1=courtD?fr.wid:14;
        block(gt0,gt1,g0,g1,{eave:23,roof:'gable',rise:.62,wall:color,roofColor:roof},(a,b,z)=>at(b,a,z));
        const mid=(s0+s1)/2;
        panel(mid-8,front,mid+8,front,.2,8.2,'#d9d7d0',sideOut);                   // garage door
        panel(mid-8,front,mid+8,front,5.2,6.6,'#c4c2bb',sideOut);
        panel(s0+1.3,front,s0+4.7,front,.2,7,'#3e403f',sideOut);                   // entry
        const lit=(k,j)=>surroundingsHash(footprint.center[0]+i*7+k,footprint.center[1]+j)<.4?'home':null;
        for(const k of [-4,4])panel(mid+k-1.7,front,mid+k+1.7,front,12.5,18,'#36444d',sideOut,lit(k,1));
        panel(mid-1.7,front,mid+1.7,front,21,25.5,'#36444d',sideOut,lit(0,2));
        // Back: two floors of windows over a patio door.
        for(const k of [-5,5]){
          panel(mid+k-1.7,fr.wid-front,mid+k+1.7,fr.wid-front,12,17,'#36444d',backOut,lit(k,3));
          panel(mid+k-1.7,fr.wid-front,mid+k+1.7,fr.wid-front,20,24.5,'#36444d',backOut,lit(k,4));
        }
        panel(mid-2.5,fr.wid-front,mid+2.5,fr.wid-front,.2,7.2,'#36444d',backOut);
      }
      continue;
    }
    for(const w of spec.wings)wing(w);
    // Windows on the main block's long sides (and storefront glass facing the lot).
    const win=spec.windows;
    if(win){
      const main=spec.wings[0],margin=5;
      for(const side of ['c','d']){
        const out_=outward[side];
        if(win.side==='south'&&out_[1]<=0)continue;
        const t=side==='c'?fr.wid*main.t[0]:fr.wid*main.t[1];
        const n=Math.max(1,Math.floor((fr.len*(main.s[1]-main.s[0])-margin*2)/win.spacing));
        const start=fr.len*main.s[0]+(fr.len*(main.s[1]-main.s[0])-(n-1)*win.spacing)/2;
        for(let k=0;k<n;k++)for(let r=0;r<(win.rows||1);r++){
          const s=start+k*win.spacing,z0=win.z[0]+r*8,z1=win.z[1]+r*8;
          panel(s-win.w/2,t,s+win.w/2,t,z0,z1,win.color,out_,glowKey);
        }
      }
    }
    // Colored band along the fronts (the dance studio's burgundy fascia).
    for(const u_ of spec.units||[]){
      for(const side of ['c','d']){
        if(outward[side][1]<=0)continue;
        const main=spec.wings[0],t=side==='c'?fr.wid*main.t[0]:fr.wid*main.t[1];
        panel(fr.len*u_.s[0],t,fr.len*u_.s[1],t,u_.z[0],u_.z[1],u_.color,outward[side]);
      }
    }
    // Rooftop units on flat roofs.
    if(spec.wings[0].roof==='flat'||spec.name==="Culver's"){
      const top=spec.wings[0].roof==='flat'?spec.wings[0].eave+1.2:spec.wings[0].eave+5;
      const rooftop=[[.3,.4],[.55,.55],[.75,.35]];
      for(const [fs,ft] of rooftop){
        const s=fr.len*fs,t=fr.wid*ft,w=3.5,h=2.4;
        quad([at(s-w,t-w,top),at(s+w,t-w,top),at(s+w,t+w,top),at(s-w,t+w,top)],'#a9aaa6');
        for(const [a,b,c,d] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])
          quad([at(s+a*w,t+b*w,top),at(s+c*w,t+d*w,top),at(s+c*w,t+d*w,top+h),at(s+a*w,t+b*w,top+h)],'#8e908c');
        quad([at(s-w,t-w,top+h),at(s+w,t-w,top+h),at(s+w,t+w,top+h),at(s-w,t+w,top+h)],'#9fa19d');
      }
    }
  }
  const meshes=[];
  if(out.pos.length){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(out.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(out.rgb,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide}));
    mesh.castShadow=mesh.receiveShadow=true;mesh.name='strip-buildings';meshes.push(mesh);
  }
  for(const [key,g] of glows){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(g.rgb,3));
    const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
    material.defines={ENV_EXEMPT:''};
    const [kind,open,close]=key.split(' '),mesh=new T.Mesh(geo,material);
    mesh.name='strip-windows';mesh.frustumCulled=false;
    mesh.onBeforeRender=()=>{
      const e=WorldEnv.get(),dark=e.lightsOn?Math.min(1,Math.max(0,e.night*1.4+(1-e.day)*.6)):0,h=e.hour;
      const open_=kind==='home'?(h>=17||h<1?1:h<6?.35:h<7.5?.7:0):(h>=+open&&h<=+close?1:0);
      material.opacity=dark*open_*(kind==='home'?.9:1);
    };
    meshes.push(mesh);
  }
  meshes.push(...stripProps(T,height,high,light,D,S));
  return meshes;
}

// Parked cars and light poles.
function stripProps(T,height,high,light,D,S){
  const meshes=[],hash=surroundingsHash;
  // A car: body, a cabin with dark glass, and dark wheels, tinted per instance.
  const parts=[],add=(w,h,l,x,y,z,color)=>{
    const g=new T.BoxGeometry(l,h,w).translate(x,y,z).toNonIndexed(),c=new T.Color(color),rgb=[];
    for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b);
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));parts.push(g);
  };
  add(5.8,1.7,15,0,1.9,0,'#ffffff');add(5.2,1.6,8.2,-.6,3.55,0,'#cfd6dc');add(5.9,.9,14,0,.75,0,'#25272a');
  const merged=new T.BufferGeometry(),pos=[],col=[];
  for(const g of parts){pos.push(...g.attributes.position.array);col.push(...g.attributes.color.array)}
  merged.setAttribute('position',new T.Float32BufferAttribute(pos,3));merged.setAttribute('color',new T.Float32BufferAttribute(col,3));
  merged.computeVertexNormals();
  const cars=[];
  S.rows.forEach((row,ri)=>{
    const stalls=Math.floor(row.len/9),pitch=row.len/stalls;
    for(let i=0;i<stalls;i++){
      const seed=hash(ri*131+i,ri+7);
      if(seed>.62)continue;
      const s=(i+.5)*pitch,x=row.p[0]+row.u[0]*s+row.n[0]*row.depth*.5,y=row.p[1]+row.u[1]*s+row.n[1]*row.depth*.5;
      cars.push([x,y,Math.atan2(-row.n[1],row.n[0])+(hash(i,ri)<.5?0:Math.PI),stripCarColors[Math.floor(hash(ri,i*3)*stripCarColors.length)]]);
    }
  });
  if(cars.length){
    const mesh=new T.InstancedMesh(merged,new T.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.25}),cars.length);
    const m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),sc=new T.Vector3(1,1,1),p=new T.Vector3(),c=new T.Color();
    cars.forEach(([x,y,yaw,color],i)=>{
      q.setFromAxisAngle(up,yaw);p.set(x,height(x,y)+.05,y);mesh.setMatrixAt(i,m.compose(p,q,sc));mesh.setColorAt(i,c.set(color));
    });
    mesh.castShadow=true;mesh.name='strip-cars';meshes.push(mesh);
  }
  // Light poles: lot lamps at the row ends, double-arm lamps down Summit Avenue's median.
  const lamp=(tall,arms)=>{
    const ps=[],cs=[],box=(w,h,l,x,y,z,color)=>{
      const g=new T.BoxGeometry(w,h,l).translate(x,y,z).toNonIndexed(),k=new T.Color(color);
      ps.push(...g.attributes.position.array);for(let i=0;i<g.attributes.position.count;i++)cs.push(k.r,k.g,k.b);
    };
    box(.9,tall,.9,0,tall/2,0,'#4a4d50');
    for(const a of arms){box(Math.abs(a),.5,.7,a/2,tall-.2,0,'#4a4d50');box(2.6,.7,1.5,a,tall-.55,0,'#d8d8c8')}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.computeVertexNormals();return g;
  };
  const spots=[],tall=[];
  S.rows.forEach(row=>{
    for(const s of [-3,row.len+3])spots.push([row.p[0]+row.u[0]*s-row.n[0]*2,row.p[1]+row.u[1]*s-row.n[1]*2]);
    for(let s=60;s<row.len-30;s+=60)spots.push([row.p[0]+row.u[0]*s-row.n[0]*2,row.p[1]+row.u[1]*s-row.n[1]*2]);
  });
  const carriages=D.roads.filter(r=>r.strip&&r.kind==='trunk');
  for(const road of carriages){
    for(let i=1;i<road.path.length;i++){
      const [a,b]=[road.path[i-1],road.path[i]],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      for(let s=40;s<len;s+=125){
        const p=[a[0]+(b[0]-a[0])*s/len,a[1]+(b[1]-a[1])*s/len];
        let best=null;
        for(const other of carriages){if(other===road)continue;const n=stripNearest(other.path,p);if(!best||n.d<best.d)best=n}
        if(!best||best.d<26||best.d>90)continue;
        const m=[(p[0]+best.at[0])/2,(p[1]+best.at[1])/2];
        if(tall.some(q=>Math.hypot(q[0]-m[0],q[1]-m[1])<70))continue;
        const ang=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);
        tall.push([m[0],m[1],ang]);
      }
    }
  }
  // Pools of light on the pavement at night.
  const pool=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
    const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,214,150,.85)');r.addColorStop(.45,'rgba(255,200,130,.32)');r.addColorStop(1,'rgba(255,190,120,0)');
    g.fillStyle=r;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);
  })();
  const pools=[...spots.map(p=>[p[0],p[1],64]),...tall.map(p=>[p[0],p[1],110])];
  if(pools.length){
    const material=new T.MeshBasicMaterial({map:pool,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
    material.defines={ENV_EXEMPT:''};
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,pools.length),m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),sc=new T.Vector3();
    pools.forEach(([x,y,size],i)=>{p.set(x,height(x,y)+.5,y);sc.set(size,1,size);mesh.setMatrixAt(i,m.compose(p,q,sc))});
    mesh.frustumCulled=false;mesh.name='strip-light-pools';
    mesh.onBeforeRender=()=>{const e=WorldEnv.get();material.opacity=e.lightsOn?Math.min(1,Math.max(0,e.night*1.5+(1-e.day)*.5))*.45:0};
    meshes.push(mesh);
  }
  for(const [list,geo] of [[spots,lamp(22,[4])],[tall,lamp(30,[-9,9])]]){
    if(!list.length)continue;
    const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.2}),list.length);
    const m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),sc=new T.Vector3(1,1,1),p=new T.Vector3();
    list.forEach(([x,y,yaw=0],i)=>{q.setFromAxisAngle(up,yaw);p.set(x,height(x,y),y);mesh.setMatrixAt(i,m.compose(p,q,sc))});
    mesh.name='strip-lights';meshes.push(mesh);
  }
  return meshes;
}

// ---- Trees --------------------------------------------------------------------------------

// Trees as [x, y, width, height, style], the model's own tree format: woods, street trees along
// the roads, trees along Summit Avenue, in the islands and on the lawns, and foundation shrubs.
const stripTreeCache={};
function stripTrees(high,light){
  const D=surroundings(),S=stripData(),key=high?'h':light?'l':'b';
  if(!D||!D.claimed)return [];
  if(stripTreeCache[key])return stripTreeCache[key];
  const scale=high?1:light?.45:.75,hash=surroundingsHash,list=[];
  const rings=D.claimed.map(([b])=>({ring:b.ring,box:b.box}));
  const roads=D.roads.filter(r=>r.strip);
  const blocked=(x,y,margin=0)=>{
    if(D.modelHas(x,y,14))return true;
    for(const {box:[l,t,r,b]} of rings)if(x>l-9-margin&&x<r+9+margin&&y>t-9-margin&&y<b+9+margin)return true;
    for(const lot of S.lots){
      const [l,t,r,b]=lot.box||(lot.box=stripBounds(lot.ring));
      if(x>l&&x<r&&y>t&&y<b&&inside([x,y],lot.ring)&&!S.lawn.some(ring=>inside([x,y],ring)))return true;
    }
    for(const road of roads){
      const [l,t,r,b]=road.box;if(x<l-30||x>r+30||y<t-30||y>b+30)continue;
      const need=road.w/2+(road.kind==='trunk'?18:5)+margin;
      if(stripNearest(road.path,[x,y]).d<need)return true;
    }
    return false;
  };
  const place=(x,y,r,wood)=>{
    const fir=r<(wood?.34:.2);
    if(fir){const w=13+r*40;list.push([x,y,w,w*(1.9+r),'spruce'])}
    else{const w=(wood?20:22)+r*16;list.push([x,y,w,w*(1.06+r*.3),'deciduous'])}
  };
  // Woods.
  for(const zone of S.ground){
    if(zone.kind!=='wood')continue;
    const [l,t,r,b]=stripBounds(zone.ring),step=zone.spacing/Math.sqrt(scale);
    for(let x=l;x<r;x+=step)for(let y=t;y<b;y+=step){
      const px=x+step*(hash(x,y)-.5)*.9,py=y+step*(hash(y+5,x)-.5)*.9;
      if(!inside([px,py],zone.ring)||blocked(px,py))continue;
      place(px,py,hash(px*3,py*7),true);
    }
  }
  // Street trees on both sides of Snyder Way, Lexington Drive and Robruck Lane.
  for(const road of roads){
    if(!['residential','tertiary','unclassified'].includes(road.kind)||road.w<24)continue;
    let carry=0;
    for(let i=1;i<road.path.length;i++){
      const [a,b]=[road.path[i-1],road.path[i]],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(len<1)continue;
      const u=[(b[0]-a[0])/len,(b[1]-a[1])/len];
      for(let s=carry;s<len;s+=62/Math.sqrt(scale)){
        for(const side of [-1,1]){
          const o=road.w/2+11+hash(s,i)*4,x=a[0]+u[0]*s-u[1]*o*side,y=a[1]+u[1]*s+u[0]*o*side;
          if(hash(x,y)<.28||blocked(x,y,-3))continue;
          place(x,y,.4+hash(y,x)*.6,false);
        }
        carry=s+62/Math.sqrt(scale)-len;
      }
    }
  }
  // Summit Avenue's verges.
  for(const road of roads){
    if(road.kind!=='trunk')continue;
    for(let i=1;i<road.path.length;i++){
      const [a,b]=[road.path[i-1],road.path[i]],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const u=[(b[0]-a[0])/len,(b[1]-a[1])/len];
      for(let s=10;s<len;s+=46/Math.sqrt(scale))for(const side of [-1,1]){
        const o=road.w/2+26+hash(s,i*3)*16,x=a[0]+u[0]*s-u[1]*o*side,y=a[1]+u[1]*s+u[0]*o*side;
        if(hash(x,y)<.45||blocked(x,y,-14))continue;
        place(x,y,.15+hash(y,x)*.85,false);
      }
    }
  }
  // Islands and lawns.
  S.lawn.forEach((ring,i)=>{
    const [l,t,r,b]=stripBounds(ring);
    if(r-l<14&&b-t<14)return;
    list.push([(l+r)/2,(t+b)/2,21+hash(i,3)*6,25+hash(i,4)*6,'deciduous']);
  });
  for(const area of D.areas){
    if(area.kind!=='lawn')continue;
    const [l,t,r,b]=area.box,step=70/Math.sqrt(scale);
    for(let x=l;x<r;x+=step)for(let y=t;y<b;y+=step){
      const px=x+step*hash(x,y),py=y+step*hash(y+9,x);
      if(hash(px,py*3)<.5||!area.rings.some(ring=>inside([px,py],ring))||!stripContains([px,py])||blocked(px,py,4))continue;
      if(S.ground.some(z=>inside([px,py],z.ring)))continue;
      place(px,py,hash(px*5,py),false);
    }
  }
  // Foundation shrubs around the buildings, where the ground beside them is not paved.
  for(const [b,spec] of D.claimed){
    if(spec.townhomes)continue;
    const ring=b.ring;
    for(let i=0;i<ring.length;i++){
      const [p,q]=[ring[i],ring[(i+1)%ring.length]],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
      if(len<8)continue;
      const u=[(q[0]-p[0])/len,(q[1]-p[1])/len];
      // Outward: the side away from the footprint's center.
      let nx=-u[1],ny=u[0];
      const mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2;
      if((mx+nx*3-b.center[0])*nx+(my+ny*3-b.center[1])*ny<0){nx=-nx;ny=-ny}
      for(let s=5;s<len-3;s+=11/Math.sqrt(scale)){
        const x=p[0]+u[0]*s+nx*3.5,y=p[1]+u[1]*s+ny*3.5;
        if(S.lots.some(lot=>inside([x,y],lot.ring))&&!S.lawn.some(r=>inside([x,y],r)))continue;
        if(S.walks.some(w=>inside([x,y],w)))continue;
        list.push([x,y,5+hash(x,y)*3,4+hash(y,x)*2.5,'shrub']);
      }
    }
  }
  return stripTreeCache[key]=list;
}
