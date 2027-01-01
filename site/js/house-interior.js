/* Olde Highlander Explorer: house-interior.js. Loaded in order by index.html; classic script sharing global scope.
   Walkable interior of a house, all three levels. The renderer is plan-agnostic: HouseInterior.create(model) builds one
   interior from a model package (see js/interior-registry.js for its shape), and HouseInterior itself is the instance
   for Lot 251 (InteriorRegistry.forLot(251), the Birchwood). For Birchwood the package is js/interior-model-birchwood.js:
     first floor   data/interior-birchwood.js (traced from A-101 by scripts/build_interior_data.py)
     second floor  data/interior-birchwood-levels.js .upper (traced from A-102 by tools/trace_plan.py + tools/build_levels.py)
     basement      data/interior-birchwood-levels.js .basement (A-100)
     finishes, cabinetry, closets, fixtures, lights and furnishings: js/interior-design.js
     placement, corrections to the trace, sloped ceilings, named areas and check-mode spots: js/interior-model-birchwood.js
   Everything is drawn into the shared WebGL scene only when the visitor is near the house, and the exterior shell is
   swapped for a see-through one (real windows and doors) while inside.

   Levels: z is measured from the first-floor surface. The visitor's current height (state.z) decides which surface a
   point stands on where levels stack (stairs, the open great room and foyer, the basement stair under the main stair):
   the highest surface no more than a step above the current one. Collision is by height band, so a wall only blocks
   the level it stands on.

   Hooks for the day-night system (see README "Interior"):
     window.houseInteriorLighting = hour => ({lamps:0..1, daylight:0..1})   // replace to drive interior lamps and window light
     neighborhoodHour() is used when it is not set (it follows window.neighborhoodHourSource).
     HouseInterior.setLighting({lamps, daylight})                           // direct override; null returns to the hour curve
   Check mode: HouseInterior.goTo(name) puts the visitor at one of HouseInterior.spots (see check-mode.js view=inside:). */
'use strict';
const HouseInterior=(()=>{
  // create(model) holds the whole renderer; its body is not indented a level, to keep the history readable.
  function create(model){
  const data=model?.plan||null;
  const levels=data&&model.levels||null;
  const design=model?.design||null;
  const site=model?.site,fix=model?.corrections||{};
  const UP=levels?levels.upper:null,BS=levels?levels.basement:null;
  const BD=BS&&model.basementDesign?.config?model.basementDesign:null;   // the finished-basement layer (js/basement-design.js)
  const tau=Math.PI*2;
  const SECOND=data?.secondFloorZ??10.08,UP_CEIL=SECOND+(UP?.ceiling??8);
  const BASE_Z=BS?BS.z:-10,BASE_CEIL=BS?BS.ceiling:-1.17;
  const LEVEL_Z={main:0,upper:SECOND,basement:BASE_Z};
  const DC=design?design.C:{};
  const colors={
    plaster:DC.wall||'#e6e1d6',plasterDark:'#dcd7cb',trim:DC.trim||'#f2eee6',siding:'#867766',stone:'#d3cab9',foundation:'#a49d90',
    carpet:DC.carpet||'#a69e91',lvt:DC.lvp||'#b59d80',laminate:DC.lvp||'#a98e6f',concrete:DC.concrete||'#9b9b97',threshold:'#8d7d6a',
    ceiling:DC.ceiling||'#f1eee8',door:DC.door||'#c9bca6',doorOuter:DC.mahogany||'#865439',garageDoor:'#624832',
    stairs:DC.carpet||'#b89a72',stairsSide:DC.trim||'#e4ded2',rail:DC.cocoa||'#4a4540',iron:DC.iron||'#1f1f20',
    roof:'#3e3f42',joist:'#c9a877',subfloor:'#c4b18c',poured:'#ebe9e3',duct:'#b9bdc0',steel:'#5b6166',pine:'#c8ab7e',
    well:'#9fa3a6',gravel:'#8d8a84',chalk:'#e9e6dc',pvc:'#ecebe6'
  };
  const state={built:null,active:false,shellHidden:false,lighting:null,room:null,level:'main',z:null,badge:null,time:0,hidden:new Set(),badgeKey:''};

  // ------------------------------------------------------------------ registration with the app's geometry
  const outline=data?data.outline:[];
  const originOf=()=>site.origin();   // plan (0,0): see model.site.origin
  const planToWorld=(x,y)=>{const o=originOf();return [o[0]+x,o[1]+y];};
  const worldToPlan=p=>{const o=originOf();return [p[0]-o[0],p[1]-o[1]];};
  const enabled=()=>!!data&&typeof THREE!=='undefined'&&layers.house&&$('graphics').value!=='classic'&&!gpuFailed;
  const inside=(pt,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;};
  const rectHas=(r,x,y,e=0)=>x>=r[0]-e&&x<=r[2]+e&&y>=r[1]-e&&y<=r[3]+e;
  const R=s=>[s.x0,s.y0,s.x1,s.y1];
  const distToRect=(r,x,y)=>Math.hypot(Math.max(r[0]-x,0,x-r[2]),Math.max(r[1]-y,0,y-r[3]));
  const overlaps=(a,b,e=0)=>a[0]<b[2]+e&&a[2]>b[0]-e&&a[1]<b[3]+e&&a[3]>b[1]-e;
  const same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<.01);
  const hash=(a,b=0)=>{const h=Math.sin(a*127.1+b*311.7+.7)*43758.5453;return h-Math.floor(h);};
  // Rectilinear ring -> rectangles (horizontal slabs).
  function polyRects(ring){
    const ys=[...new Set(ring.map(p=>p[1]))].sort((a,b)=>a-b),out=[];
    for(let i=0;i<ys.length-1;i++){
      const y=(ys[i]+ys[i+1])/2,xs=[];
      for(let k=0,j=ring.length-1;k<ring.length;j=k++){const a=ring[j],b=ring[k];if(Math.abs(a[0]-b[0])<1e-6&&(a[1]>y)!==(b[1]>y))xs.push(a[0]);}
      xs.sort((a,b)=>a-b);
      for(let k=0;k+1<xs.length;k+=2)out.push([xs[k],ys[i],xs[k+1],ys[i+1]]);
    }
    return out;
  }
  // r minus z -> {in, out:[rects]}
  function clip(r,z){
    const ix0=Math.max(r[0],z[0]),iy0=Math.max(r[1],z[1]),ix1=Math.min(r[2],z[2]),iy1=Math.min(r[3],z[3]);
    if(ix0>=ix1||iy0>=iy1)return {in:null,out:[r]};
    const out=[];
    if(r[1]<iy0)out.push([r[0],r[1],r[2],iy0]);
    if(r[3]>iy1)out.push([r[0],iy1,r[2],r[3]]);
    if(r[0]<ix0)out.push([r[0],iy0,ix0,iy1]);
    if(r[2]>ix1)out.push([ix1,iy0,r[2],iy1]);
    return {in:[ix0,iy0,ix1,iy1],out};
  }
  const subtract=(rects,cuts)=>{let pieces=rects;for(const c of cuts)pieces=pieces.flatMap(p=>clip(p,c).out);return pieces;};

  // ------------------------------------------------------------------ corrected plan data
  // The model's corrections to the traced walls and doors (model.corrections.walls / .doors; the reasons are written there).
  const wallCorr=fix.walls||{},doorCorr=fix.doors||{};
  const applies=item=>!item.when||(item.when==='levels'&&!!levels);
  const correctWall=w=>{
    const hit=(wallCorr.set||[]).find(e=>same(e.match,w.slice(0,4)));
    return !hit?w:[...(hit.to||w.slice(0,4)),hit.h!==undefined?hit.h:w[4]];
  };
  const walls1=data?[...data.walls.map(correctWall).filter(w=>!(wallCorr.remove||[]).some(m=>same(m,w.slice(0,4)))),
    ...(wallCorr.add||[])]:[];
  const patchDoor=d=>{
    const hit=(doorCorr.patch||[]).find(e=>e.id===d.id&&applies(e));
    return hit?{...d,...hit.set}:d;
  };
  const doors=data?[
    ...data.doors.map(patchDoor),
    ...(doorCorr.add||[]).filter(applies).map(e=>e.door)
  ].map(d=>({...d,level:'main'})).concat(UP?UP.doors.map(d=>({...d,level:'upper',kind:d.kind==='bypass'?'slider':d.kind})):[]):[];
  const S=data?.stairs,BST=BS?.stair;
  // The basement stair runs under the main stair, so the first floor is open over it.
  const HOLE=BST?[BST.run1.x0,S.flightA.y0,S.landing.x1,S.landing.y1]:null;
  const upperRects=UP?polyRects(UP.outline):[];
  const upperFloorRects=UP?[...UP.rooms.flatMap(r=>r.rects),R(S.topLanding)]:[];
  const rakeFor=w=>levels?.rakeWalls.find(r=>same(r.match,w.slice(0,4)))||null;

  // First-floor walls: walls taller than the first floor stop under the second-floor rooms (the trace gives the
  // great-room and foyer walls their full two-storey height); walls at the basement stair reach down to the joists.
  function splitTall(w){
    const [x0,y0,x1,y1,h]=w;
    const z0=HOLE&&overlaps(HOLE,w,.7)?-1.2:0;
    if(!UP||h<=SECOND||rakeFor(w))return [[x0,y0,x1,y1,z0,h]];
    const alongX=(x1-x0)>=(y1-y0),A=alongX?x0:y0,B=alongX?x1:y1,s0=alongX?y0:x0,s1=alongX?y1:x1,e=.3;
    const cov=[];
    for(const r of upperFloorRects){
      const r0=(alongX?r[1]:r[0])-e,r1=(alongX?r[3]:r[2])+e;if(s1<=r0||s0>=r1)continue;
      const a=Math.max(A,(alongX?r[0]:r[1])-e),b=Math.min(B,(alongX?r[2]:r[3])+e);if(b>a)cov.push([a,b]);
    }
    cov.sort((p,q)=>p[0]-q[0]);
    const pieces=[];let at=A;
    const push=(a,b,top)=>{if(b-a>.01)pieces.push(alongX?[a,y0,b,y1,z0,top]:[x0,a,x1,b,z0,top]);};
    for(const [a,b] of cov){if(b<=at)continue;push(at,Math.max(at,a),h);push(Math.max(at,a),b,SECOND-.02);at=b;}
    push(at,B,h);
    return pieces;
  }
  const wallPieces1=walls1.flatMap(splitTall);

  // ------------------------------------------------------------------ plan model helpers
  function edgeFrames(ring){
    const n=ring.length,frames=[];
    for(let i=0;i<n;i++){
      const a=ring[i],b=ring[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const e=[(b[0]-a[0])/L,(b[1]-a[1])/L];
      frames.push({i,key:i+','+((i+1)%n),a,b,L,e,inward:[-e[1],e[0]]});
    }
    return frames;
  }
  const frames=data?edgeFrames(outline):[];
  const upFrames=UP?edgeFrames(UP.outline):[];
  const baseFrames=BS?edgeFrames(BS.outline):[];
  const uOf=(f,x,y)=>(x-f.a[0])*f.e[0]+(y-f.a[1])*f.e[1];
  const offOf=(f,x,y)=>(x-f.a[0])*f.inward[0]+(y-f.a[1])*f.inward[1];
  // Stretches of edge f that another ring's parallel edge runs along (within tol).
  function coverage(f,others,tol){
    const out=[];
    for(const g of others){
      if(Math.abs(f.e[0]*g.e[0]+f.e[1]*g.e[1])<.99)continue;
      if(Math.abs(offOf(f,...g.a))>tol||Math.abs(offOf(f,...g.b))>tol)continue;
      const a=uOf(f,...g.a),b=uOf(f,...g.b),u0=Math.max(0,Math.min(a,b)),u1=Math.min(f.L,Math.max(a,b));
      if(u1-u0>.05)out.push([u0,u1]);
    }
    return out.sort((p,q)=>p[0]-q[0]);
  }
  const covered=(cov,u)=>cov.some(([a,b])=>u>=a-.01&&u<=b+.01);
  // A level window [x0,y0,x1,y1,z0,z1,panes,label] on edge f.
  function onFrame(f,w,tol){
    const horiz=Math.abs(w[1]-w[3])<.01;if(horiz!==(Math.abs(f.e[1])<.01))return null;
    if(Math.abs(offOf(f,w[0],w[1]))>tol)return null;
    const a=uOf(f,w[0],w[1]),b=uOf(f,w[2],w[3]),u0=Math.max(0,Math.min(a,b)),u1=Math.min(f.L,Math.max(a,b));
    return u1-u0>.2?{u0,u1,z0:w[4],z1:w[5],panes:w[6]||1,type:'upper',label:w[7]}:null;
  }
  const FULL_H=data?.extHigh??18.18,LOW_H=11.5;
  for(const f of frames){
    f.cover=UP?coverage(f,upFrames,.6):[];
    f.upWins=UP?UP.windows.map(w=>onFrame(f,w,.6)).filter(Boolean):[];
  }
  for(const g of upFrames){g.cover=coverage(g,frames,.6);g.wins=UP.windows.map(w=>onFrame(g,w,.3)).filter(Boolean);}
  // Exterior wall height along a first-floor edge: full height under the second floor, a single storey elsewhere.
  const extH=(f,u)=>UP?(covered(f.cover,u)?FULL_H:LOW_H):(Math.min(f.a[1],f.b[1])<data.upperBreak-.001?data.extHigh:data.extLow);

  const extDoors=data?doors.filter(d=>d.ext).map(d=>{
    // the outline edge this door sits in and its distance range along that edge
    const horiz=d.orient==='h',mid=(d.a+d.b)/2;
    const f=frames.find(f=>{
      const fh=Math.abs(f.e[1])<.01;if(fh!==horiz)return false;
      const line=horiz?f.a[1]:f.a[0];
      if(Math.abs(line-(d.line+(horiz?(f.inward[1]):(f.inward[0]))*-.25))>.7)return false;
      const lo=horiz?Math.min(f.a[0],f.b[0]):Math.min(f.a[1],f.b[1]),hi=horiz?Math.max(f.a[0],f.b[0]):Math.max(f.a[1],f.b[1]);
      return mid>=lo-.01&&mid<=hi+.01;
    });
    if(!f)return null;
    const start=horiz?f.a[0]:f.a[1],dir=horiz?f.e[0]:f.e[1];
    const u0=Math.min((d.a-start)*dir,(d.b-start)*dir),u1=Math.max((d.a-start)*dir,(d.b-start)*dir);
    return {door:d,frame:f,u0,u1};
  }).filter(Boolean):[];
  const frameRect=(f,u0,u1,t)=>{
    const pa=[f.a[0]+f.e[0]*u0,f.a[1]+f.e[1]*u0],pb=[f.a[0]+f.e[0]*u1,f.a[1]+f.e[1]*u1];
    const qa=[pa[0]+f.inward[0]*t,pa[1]+f.inward[1]*t],qb=[pb[0]+f.inward[0]*t,pb[1]+f.inward[1]*t];
    return [Math.min(pa[0],pb[0],qa[0],qb[0]),Math.min(pa[1],pb[1],qa[1],qb[1]),Math.max(pa[0],pb[0],qa[0],qb[0]),Math.max(pa[1],pb[1],qa[1],qb[1])];
  };
  function extWallRects(){
    // collision rectangles for the outer walls, minus exterior door spans
    const rects=[];
    for(const f of frames){
      const cuts=extDoors.filter(c=>c.frame===f).map(c=>[c.u0,c.u1]).sort((p,q)=>p[0]-q[0]);
      let at=0;
      for(const [u0,u1] of cuts){if(u0>at)rects.push(frameRect(f,at,u0,data.extT));at=Math.max(at,u1);}
      if(at<f.L)rects.push(frameRect(f,at,f.L,data.extT));
    }
    return rects;
  }

  // ------------------------------------------------------------------ surfaces: which floor a point stands on
  const flightZ={
    A:x=>{const A=S.flightA;return A.z0+(A.z1-A.z0)*(x-A.x0)/(A.x1-A.x0);},
    B:x=>{const B=S.flightB;return B.z1+(B.z0-B.z1)*(B.x1-x)/(B.x1-B.x0);},
    run:(r,x)=>r.z0+(r.z1-r.z0)*(x-r.x0)/(r.x1-r.x0)
  };
  function roomAt(x,y){
    for(const room of data.rooms)for(const r of room.rects)if(rectHas(r,x,y))return room;
    return null;
  }
  function nearestRoom(x,y){
    let best=null,bd=Infinity;
    for(const room of data.rooms)for(const r of room.rects){const d=distToRect(r,x,y);if(d<bd){bd=d;best=room;}}
    return best;
  }
  const levelRooms=level=>level==='upper'?UP?.rooms||[]:level==='basement'?BS?.rooms||[]:data?.rooms||[];
  function roomAtLevel(level,x,y){
    if(level==='main')return roomAt(x,y);
    for(const room of levelRooms(level))for(const r of room.rects)if(rectHas(r,x,y))return room;
    let best=null,bd=1.2;
    for(const room of levelRooms(level))for(const r of room.rects){const d=distToRect(r,x,y);if(d<bd){bd=d;best=room;}}
    if(!best&&level==='basement')best=BST&&[BST.run1,BST.run2,BST.landing].some(r=>rectHas(R(r),x,y,.6))?{names:['Basement stair']}:BS.rooms[0];
    return best;
  }
  // Every surface at (x,y), z from the first floor.
  function surfaces(x,y){
    const out=[];
    const A=S.flightA,B=S.flightB,L=S.landing;
    if(rectHas(R(A),x,y))out.push(flightZ.A(x));
    if(rectHas(R(L),x,y)&&!(S.landing2&&rectHas(R(S.landing2),x,y)))out.push(L.z);
    if(S.landing2&&rectHas(R(S.landing2),x,y))out.push(S.landing2.z);
    if(rectHas(R(B),x,y))out.push(flightZ.B(x));
    if(UP){
      if(rectHas(R(S.topLanding),x,y))out.push(S.topLanding.z);
      if(upperFloorRects.some(r=>rectHas(r,x,y,.35)))out.push(SECOND);
    }
    if(BST){
      for(const r of [BST.run1,BST.run2])if(rectHas(R(r),x,y))out.push(flightZ.run(r,x));
      if(rectHas(R(BST.landing),x,y))out.push(BST.landing.z);
      // the foundation's outer face runs a little past the first-floor walls (under the front stoop), so the basement
      // floor counts only under the house itself; otherwise the front door's threshold reads as a 10 ft drop
      if(inside([x,y],BS.outline)&&inside([x,y],outline))out.push(BASE_Z);
    }
    if(!(HOLE&&rectHas(HOLE,x,y))){
      const room=roomAt(x,y);
      if(room)out.push(roomZ(room));
      else if(inside([x,y],outline))out.push(roomZ(nearestRoom(x,y)));
    }
    return out;
  }
  const STEP=1.7;
  const refZ=()=>state.z??.3;
  function pick(x,y,ref=refZ()){
    let best=null;
    for(const z of surfaces(x,y))if(z<=ref+STEP&&(best==null||z>best))best=z;
    return best;
  }
  const levelOf=z=>z>7?'upper':z<-3?'basement':'main';

  // ------------------------------------------------------------------ collision
  // Solids are [x0,y0,x1,y1,z0,z1] in plan feet; one blocks a visitor whose body (z+0.5 .. z+5.5) overlaps it.
  let solids=null,solidBuckets=null;
  const BUCKET=4,RADIUS=.62;
  function prepareCollision(){
    if(solids||!data)return;
    solids=[];
    for(const w of wallPieces1){
      const rake=rakeFor(w);
      solids.push(rake?[w[0],w[1],w[2],w[3],-1.2,rake.follows==='flightB'?SECOND+3:w[5]]:w);
    }
    for(const r of extWallRects())solids.push([...r,-1,SECOND]);
    const bd=doors.find(d=>d.locked);if(bd)solids.push([bd.line-.2,bd.a,bd.line+.2,bd.b,0,bd.h]);
    if(!levels){const g=S.gate;solids.push([g.x-.1,g.y0-.2,g.x+.4,g.y1+.2,g.z,g.z+9]);}
    if(UP){
      for(const w of UP.walls)solids.push(w.slice(0,6));
      for(const f of upFrames)solids.push([...frameRect(f,0,f.L,UP.extT),SECOND,FULL_H]);
      for(const [x0,y0,x1,y1,h] of UP.rails)solids.push([x0,y0,x1,y1,SECOND-.5,SECOND+h]);
    }
    if(BS){
      for(const f of baseFrames)solids.push([...frameRect(f,0,f.L,BS.wallT),BASE_Z,BASE_CEIL]);
      for(const w of BS.walls)solids.push(w.slice(0,6));
      for(const m of BS.mechanicals){
        if(m.box){const [x0,y0,x1,y1,z0,z1]=m.box;solids.push([x0,y0,x1,y1,BASE_Z+z0,BASE_Z+z1]);}
        else{const [x,y,r,h]=m.cyl;solids.push([x-r,y-r,x+r,y+r,BASE_Z,BASE_Z+h]);}
      }
      for(const [x,y] of BS.posts)solids.push([x-.2,y-.2,x+.2,y+.2,BASE_Z,BASE_CEIL]);
      // under the first run and the landing: closed (no headroom from the basement floor)
      // (a design with a fort opens it, as far as there is headroom)
      solids.push([BD?.fort()?55.4:BST.run1.x0,...R(BST.run1).slice(1),BASE_Z,BST.landing.z],[...R(BST.landing),BASE_Z,BST.landing.z]);
      if(BD)for(const r of BD.solids())solids.push([r[0],r[1],r[2],r[3],BASE_Z+r[4],BASE_Z+r[5],true]);   // true: see planBlocked
    }
    // furnishings and cabinetry that stand on the floor
    if(design)for(const item of design.items()){
      if(!item.block)continue;
      const lz=LEVEL_Z[item.level]??0;
      for(const [x,y,z,w,d,h] of item.parts)if(z<3&&h>.9&&w*d>.5)solids.push([x,y,x+w,y+d,lz+z,lz+z+h]);
    }
    solidBuckets=new Map();
    solids.forEach((r,i)=>{
      for(let bx=Math.floor((r[0]-RADIUS)/BUCKET);bx<=Math.floor((r[2]+RADIUS)/BUCKET);bx++)
        for(let by=Math.floor((r[1]-RADIUS)/BUCKET);by<=Math.floor((r[3]+RADIUS)/BUCKET);by++){
          const k=bx+','+by;if(!solidBuckets.has(k))solidBuckets.set(k,[]);solidBuckets.get(k).push(i);
        }
    });
  }
  const bounds=()=>{const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);return [Math.min(...xs)-5,Math.min(...ys)-5,Math.max(...xs)+5,Math.max(...ys)+5];};
  // True when a world point is close enough to the house for the interior rules to apply.
  const near=p=>{if(!data)return false;const q=worldToPlan(p),b=bounds();return rectHas(b,q[0],q[1]);};
  function planBlocked(x,y,z=0){
    prepareCollision();
    const list=solidBuckets.get(Math.floor(x/BUCKET)+','+Math.floor(y/BUCKET));
    if(!list)return false;
    for(const i of list){
      const s=solids[i];if(!(s[4]<z+5.5&&s[5]>z+.5&&distToRect(s,x,y)<RADIUS))continue;
      // design furniture can appear around a visitor (the basement switch) or be sat on: it never holds someone already in it
      if(s[6]&&typeof walkView!=='undefined'&&walkView.active&&distToRect(s,...worldToPlan(walkView.point))<RADIUS-.02)continue;
      return true;
    }
    return false;
  }
  // World-point collision for the interior. Null means "not mine": the caller keeps its own rules.
  function canWalk(point){
    if(!enabled()||!near(point))return null;
    const [x,y]=worldToPlan(point);
    const z=pick(x,y);
    if(z==null){
      // off every floor: an open edge inside the house, or the yard outside the walls
      if(inside([x,y],outline)||(state.z!=null&&Math.abs(state.z)>3))return false;
      return !planBlocked(x,y,0);
    }
    if(state.z!=null&&z<state.z-STEP)return false;
    return !planBlocked(x,y,z);
  }
  // Absolute ground height (what walkFloor returns) when the point is inside or at a door; null otherwise.
  function floorAt(point){
    const mine=typeof walkView!=='undefined'&&point===walkView.point;
    if(!enabled()||!near(point)){if(mine)state.z=null;return null;}
    const [x,y]=worldToPlan(point);
    const datum=houseDatum();if(datum==null)return null;
    const z=pick(x,y);
    if(z!=null){if(mine)state.z=z;return datum+z;}
    if(mine)state.z=null;
    // just outside an exterior door: blend from the ground up to the sill
    let best=null;
    for(const c of extDoors){
      const f=c.frame,mid=(c.u0+c.u1)/2;
      const p=[f.a[0]+f.e[0]*mid,f.a[1]+f.e[1]*mid];
      const out=[-f.inward[0],-f.inward[1]];
      const dx=x-p[0],dy=y-p[1],along=dx*out[0]+dy*out[1],across=Math.abs(dx*f.e[0]+dy*f.e[1]);
      if(along>-.01&&along<3&&across<(c.u1-c.u0)/2+.3){
        const t=1-along/3,sill=datum+(c.door.id.startsWith('overhead')?garageZ():0);
        const ground=walkTerrain(point),h=ground+(sill-ground)*t*t*(3-2*t);
        best=best==null?h:Math.max(best,h);
      }
    }
    return best;
  }
  // The garage slab: a step below the house, but never under the ground it is poured on (the lot can rise there).
  let garageCache=null;
  function garageZ(){
    const datum=houseDatum();
    if(datum==null)return data?.garageFloor??0;
    if(garageCache?.datum===datum)return garageCache.value;
    let top=-Infinity;
    for(const room of data.rooms)if(room.kind==='garage')for(const r of room.rects)
      for(let x=r[0];x<=r[2];x+=2)for(let y=r[1];y<=r[3];y+=2)top=Math.max(top,walkTerrain(planToWorld(x,y)));
    const value=Math.min(0,Math.max(data.garageFloor,top-datum+.06));
    garageCache={datum,value};return value;
  }
  const roomZ=room=>!room?0:room.kind==='garage'?garageZ():room.floorZ??0;
  let datumCache=null;
  function houseDatum(terrain=walkTerrain){
    if(!data)return null;
    const key=site.datumKey()+(layers.terrain?'t':'f')+(routeLook.detail?'d':'n');
    if(datumCache?.key===key)return datumCache.value;
    const ring=site.datumRing();
    const value=Math.max(...ring.map(p=>terrain(p)))+.08;
    datumCache={key,value};return value;
  }

  // ------------------------------------------------------------------ geometry batches
  class Batch{
    constructor(){this.pos=[];this.nor=[];this.col=[];}
    // quad from four points (THREE space); d may equal a for a triangle. Colour is a THREE.Color.
    quad(a,b,c,d,color){
      const u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-b[0],d[1]-b[1],d[2]-b[2]];
      let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const l=Math.hypot(...n)||1;n=n.map(q=>q/l);
      for(const p of [a,b,c,a,c,d]){this.pos.push(...p);this.nor.push(...n);this.col.push(color.r,color.g,color.b);}
    }
    mesh(T,material){
      if(!this.pos.length)return null;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3));
      g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
      g.computeBoundingSphere();
      return new T.Mesh(g,material);
    }
  }
  function build(host,T,terrain){
    const datum=houseDatum(terrain),[ox,oy]=originOf();
    const cache=new Map();
    const col=name=>{if(name&&name.isColor)return name;let c=cache.get(name);if(!c){c=new T.Color(colors[name]||name);cache.set(name,c);}return c;};
    const shade=(name,k)=>col(name).clone().multiplyScalar(k);
    const simple=$('graphics').value==='light';
    // plan (x,y,z) -> THREE (east, up, south)
    const P=(x,y,z)=>[ox+x,datum+z,oy+y];
    let solid=new Batch(),skin=new Batch(),glass=new Batch(),decor=new Batch();
    const lamps=new Batch(),wells=new Batch();
    const materials={
      solid:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
      glass:new T.MeshStandardMaterial({color:'#bcd5de',transparent:true,opacity:.26,roughness:.08,metalness:.1,depthWrite:false,side:T.DoubleSide}),
      well:Object.assign(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),{defines:{ENV_EXEMPT:''}}), // lit by the daylight coming down the well (applyLighting)
      lamp:Object.assign(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),{defines:{ENV_EXEMPT:''}}) // not dimmed at night (world-env3d.js)
    };
    // the interior fill (emissive) is scaled by each surface's own colour, so it reads as light bounced around the rooms
    materials.solid.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;','vec3 totalEmissiveRadiance = emissive * vColor;');};
    // Lamps and ceiling lights the visitor can switch have a mesh and material of their own (b.switches); the rest share materials.lamp.
    const newLampMaterial=()=>Object.assign(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),{defines:{ENV_EXEMPT:''}});
    const switches=[],HI=typeof HouseInteractives!=='undefined'?HouseInteractives:null;
    HI?.clear();
    const group=new T.Group(),skinGroup=new T.Group();
    group.name='houseInterior';skinGroup.name='houseInteriorSkin';
    // axis-aligned box in plan space; side colours may differ (w,e,n,s,b,t)
    function box(batch,x0,y0,z0,x1,y1,z1,c){
      const C=typeof c==='string'||c.isColor?{all:col(c)}:c;
      const side=k=>{const v=C[k]||(k!=='t'&&k!=='b'?C.sides:null)||C.all;return col(v);};
      const q=(a,b,c2,d,k)=>batch.quad(P(...a),P(...b),P(...c2),P(...d),side(k));
      q([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],'w');
      q([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],'e');
      q([x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0],'n');
      q([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],'s');
      q([x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],'t');
      q([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],'b');
    }
    const flat=(batch,x0,y0,x1,y1,z,c,up=true)=>{
      const a=P(x0,y0,z),b=P(x1,y0,z),c2=P(x1,y1,z),d=P(x0,y1,z);
      if(up)batch.quad(a,d,c2,b,col(c));else batch.quad(a,b,c2,d,col(c));
    };
    // cylinder (or elliptic prism) with its axis on x, y or z, filling the box x,y,z,w,d,h
    function cylBox(batch,x,y,z,w,d,h,c,axis,seg=10,caps=true){
      axis=axis||(d<.35*Math.min(w,h)?'y':w<.35*Math.min(d,h)?'x':'z');
      const C=col(c),pts=[];
      const [ca,cb,ra,rb]=axis==='z'?[x+w/2,y+d/2,w/2,d/2]:axis==='y'?[x+w/2,z+h/2,w/2,h/2]:[y+d/2,z+h/2,d/2,h/2];
      const [l0,l1]=axis==='z'?[z,z+h]:axis==='y'?[y,y+d]:[x,x+w];
      const pt=(a,b,l)=>axis==='z'?P(a,b,l):axis==='y'?P(a,l,b):P(l,a,b);
      for(let i=0;i<seg;i++){const t=i/seg*tau;pts.push([ca+Math.cos(t)*ra,cb+Math.sin(t)*rb]);}
      for(let i=0;i<seg;i++){
        const p=pts[i],q=pts[(i+1)%seg];
        batch.quad(pt(...p,l0),pt(...q,l0),pt(...q,l1),pt(...p,l1),C);
        if(!caps)continue;
        batch.quad(pt(ca,cb,l1),pt(...p,l1),pt(...q,l1),pt(ca,cb,l1),C);
        batch.quad(pt(ca,cb,l0),pt(...q,l0),pt(...p,l0),pt(ca,cb,l0),C);
      }
    }
    const cyl=(batch,cx,cy,z0,z1,r,c,seg,caps)=>cylBox(batch,cx-r,cy-r,z0,2*r,2*r,z1-z0,c,'z',seg,caps);
    // a thin square rod between two plan points a,b ([x,y,z])
    function rod(batch,a,b,th,c){
      const C=col(c),d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...d)||1,u=d.map(v=>v/L);
      const ref=Math.abs(u[2])<.9?[0,0,1]:[1,0,0];
      let p=[u[1]*ref[2]-u[2]*ref[1],u[2]*ref[0]-u[0]*ref[2],u[0]*ref[1]-u[1]*ref[0]];const pl=Math.hypot(...p);p=p.map(v=>v/pl*th/2);
      let q=[u[1]*p[2]-u[2]*p[1],u[2]*p[0]-u[0]*p[2],u[0]*p[1]-u[1]*p[0]];const ql=Math.hypot(...q)||1;q=q.map(v=>v/ql*th/2);
      const at=(o,s,t)=>P(o[0]+p[0]*s+q[0]*t,o[1]+p[1]*s+q[1]*t,o[2]+p[2]*s+q[2]*t);
      for(const [s0,t0,s1,t1] of [[1,1,-1,1],[-1,1,-1,-1],[-1,-1,1,-1],[1,-1,1,1]])batch.quad(at(a,s0,t0),at(a,s1,t1),at(b,s1,t1),at(b,s0,t0),C);
    }
    // a prism along x between y0,y1 whose top runs from zt0 at x0 to zt1 at x1
    function sloped(batch,x0,x1,y0,y1,zb,zt0,zt1,c,top){
      const C=col(c),T2=col(top||c);
      batch.quad(P(x0,y0,zb),P(x1,y0,zb),P(x1,y0,zt1),P(x0,y0,zt0),C);
      batch.quad(P(x0,y1,zb),P(x0,y1,zt0),P(x1,y1,zt1),P(x1,y1,zb),C);
      batch.quad(P(x0,y0,zb),P(x0,y0,zt0),P(x0,y1,zt0),P(x0,y1,zb),C);
      batch.quad(P(x1,y0,zb),P(x1,y1,zb),P(x1,y1,zt1),P(x1,y0,zt1),C);
      batch.quad(P(x0,y0,zt0),P(x0,y1,zt0),P(x1,y1,zt1),P(x1,y0,zt1),T2);
    }

    // a sloped bar along x (handrails, caps): its top runs from za at x0 to zb at x1, th deep
    function beam(batch,x0,x1,y0,y1,za,zb,th,c){
      const C=col(c),a0=za-th,b0=zb-th;
      batch.quad(P(x0,y0,a0),P(x1,y0,b0),P(x1,y0,zb),P(x0,y0,za),C);
      batch.quad(P(x0,y1,a0),P(x0,y1,za),P(x1,y1,zb),P(x1,y1,b0),C);
      batch.quad(P(x0,y0,za),P(x1,y0,zb),P(x1,y1,zb),P(x0,y1,za),C);
      batch.quad(P(x0,y0,a0),P(x0,y1,a0),P(x1,y1,b0),P(x1,y0,b0),C);
      batch.quad(P(x0,y0,a0),P(x0,y0,za),P(x0,y1,za),P(x0,y1,a0),C);
      batch.quad(P(x1,y0,b0),P(x1,y1,b0),P(x1,y1,zb),P(x1,y0,zb),C);
    }

    // --- floor finishes: planks, tile and carpet (InteriorDesign.floorLook; colours from the selection sheet)
    let salt=0;
    function floorFinish(r,z,finish){
      const look=design?.floorLook?.[finish]||{base:colors[finish]||colors.lvt};
      const base=col(look.base);salt++;
      const size=look.plank||look.tile;
      if(simple||!size||(r[2]-r[0])*(r[3]-r[1])<.3){flat(solid,r[0],r[1],r[2],r[3],z,base.clone().multiplyScalar(1+(hash(salt)-.5)*(look.vary||0)));return;}
      const [L,W]=size,plank=!!look.plank,g=look.gap??(plank?.012:.02);
      flat(solid,r[0],r[1],r[2],r[3],z,plank?base.clone().multiplyScalar(.72):col(look.grout));
      for(let j=Math.floor(r[1]/W);j*W<r[3]-1e-6;j++){
        const y0=Math.max(r[1],j*W),y1=Math.min(r[3],(j+1)*W);if(y1-y0<.02)continue;
        const off=plank?hash(j,7)*L:(look.grid?0:(j%2?L/2:0));
        for(let k=Math.floor((r[0]-off)/L);off+k*L<r[2]-1e-6;k++){
          const x0=Math.max(r[0],off+k*L),x1=Math.min(r[2],off+(k+1)*L);if(x1-x0<.02)continue;
          const v=1+(hash(j*13+k,salt%7)-.5)*2*(look.vary||0);
          flat(solid,x0+(x0>r[0]?g/2:0),y0+(y0>r[1]?g/2:0),x1-(x1<r[2]?g/2:0),y1-(y1<r[3]?g/2:0),z+.004,base.clone().multiplyScalar(v));
        }
      }
    }
    const finishOf=(level,room,r)=>design?design.floorFinish(level,room,r):(colors[room.mat]?room.mat:'lvt');

    // --- first floor: floors and ceilings per room (traced outlines; finishes from the selections)
    const ceilAt=(x,y)=>{for(const z of data.ceilZones)if(x>=z[0]&&x<=z[2]&&y>=z[1]&&y<=z[3])return z[4];return data.ceiling;};
    const ceilFix=fix.ceilings||{};
    const cath=data.cathedral.box,hall=ceilFix.cathedralExclude||[0,0,0,0];
    const cathZ=y=>data.ceiling+Math.min(y-cath[1],cath[3]-y)/(ceilFix.cathedralRun||4);
    // sloped ceilings: the model lists them (model.corrections.ceilings.slopes); each kind gives a height at (x,y)
    const slopeKinds={
      // flat at flatZ from lineY southward, falling 1 ft per `run` ft toward the north
      rampY:c=>({box:c.box,z:(x,y)=>c.flatZ-Math.max(0,c.lineY-y)/c.run}),
      // a gable over the box, ridge down its middle running north-south, rising from the walls at 1 ft per `run` ft
      gableX:c=>({box:c.box,z:(x,y)=>data.ceiling+Math.min(x-c.box[0],c.box[2]-x)/c.run,ridgeX:(c.box[0]+c.box[2])/2})
    };
    const slopes=(ceilFix.slopes||[]).map(c=>{
      if(!slopeKinds[c.kind])throw new Error('house-interior: unknown ceiling slope kind '+c.kind);
      return slopeKinds[c.kind](c);
    });
    const slopeAt=(x,y)=>{for(const S of slopes)if(rectHas(S.box,x,y))return S.z(x,y);return null;};
    const ceil1=(x,y)=>slopeAt(x,y)??(rectHas(cath,x,y)&&!rectHas(hall,x,y)?cathZ(y):ceilAt(x,y));
    function ceilingPiece(r,z){flat(solid,r[0],r[1],r[2],r[3],z,'ceiling',false);}
    function slopedPiece(r,S){
      const xs=S.ridgeX!=null&&r[0]<S.ridgeX&&r[2]>S.ridgeX?[r[0],S.ridgeX,r[2]]:[r[0],r[2]];
      const ys=S.ridgeY!=null&&r[1]<S.ridgeY&&r[3]>S.ridgeY?[r[1],S.ridgeY,r[3]]:[r[1],r[3]];
      for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
        const x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1];
        solid.quad(P(x0,y0,S.z(x0,y0)),P(x1,y0,S.z(x1,y0)),P(x1,y1,S.z(x1,y1)),P(x0,y1,S.z(x0,y1)),col('ceiling'));
      }
    }
    // a ceiling piece at height z, with any sloped region cut out and drawn as slopes
    function drawCeiling(r,z,k=0){
      for(;k<slopes.length;k++){
        const c=clip(r,slopes[k].box);
        if(!c.in)continue;
        slopedPiece(c.in,slopes[k]);
        for(const o of c.out)drawCeiling(o,z,k+1);
        return;
      }
      ceilingPiece(r,z);
    }
    for(const room of data.rooms){
      const fz=roomZ(room);
      for(const r0 of room.rects){
        for(const r of HOLE?clip(r0,HOLE).out:[r0])floorFinish(r,fz+.01,finishOf('main',room,r));
        // ceilings: split by the tall zones and the cathedral box
        let pieces=[r0],tall=[];
        for(const z of data.ceilZones){
          const next=[];
          for(const p of pieces){const c=clip(p,z);if(c.in)tall.push([c.in,z[4]]);next.push(...c.out);}
          pieces=next;
        }
        for(const [t,z] of tall)drawCeiling(t,z);
        for(const p of pieces){
          const c1=clip(p,cath);
          if(c1.in){
            const c2=clip(c1.in,hall);
            if(c2.in)ceilingPiece(c2.in,data.ceiling);
            for(const s of c2.out){
              const ridge=(cath[1]+cath[3])/2,parts=s[1]<ridge&&s[3]>ridge?[[s[0],s[1],s[2],ridge],[s[0],ridge,s[2],s[3]]]:[s];
              for(const q of parts){
                const za=cathZ(q[1]),zb=cathZ(q[3]);
                solid.quad(P(q[0],q[1],za),P(q[2],q[1],za),P(q[2],q[3],zb),P(q[0],q[3],zb),col('ceiling'));
              }
            }
          }
          for(const q of c1.out)drawCeiling(q,ceilAt((q[0]+q[2])/2,(q[1]+q[3])/2));
        }
      }
    }
    // door thresholds (first floor)
    for(const d of doors){
      if(d.level!=='main')continue;
      const th=d.ext?.2:d.t,fz=d.id.startsWith('overhead')||d.id==='garage-service'?garageZ():0;
      if(d.orient==='h')flat(solid,d.a,d.line-th/2-(d.ext?.25:0),d.b,d.line+th/2+(d.ext?.25:0),(d.id==='garage-house'?0:fz)+.016,'threshold');
      else flat(solid,d.line-th/2-(d.ext?.25:0),d.a,d.line+th/2+(d.ext?.25:0),d.b,fz+.016,'threshold');
    }

    // --- first-floor walls (the rake walls beside the stair follow the flights)
    const cathWall=r=>r[0]<cath[2]&&r[2]>cath[0]&&r[1]<cath[3]&&r[3]>cath[1];
    const wallColors={all:'plaster',t:'plasterDark',b:'plasterDark'};
    for(const w of wallPieces1){
      const rake=rakeFor(w);
      if(rake){rakeWall(w,rake);continue;}
      const h=cathWall(w)&&w[5]<=data.ceiling+.01?data.ceiling+(cath[3]-cath[1])/8:w[5];
      box(solid,w[0],w[1],w[4],w[2],w[3],h,wallColors);
      // base trim on both faces of the long side
      if(w[4]>=-.01&&h>2){
        const alongX=w[2]-w[0]>=w[3]-w[1];
        if(alongX)box(decor,w[0],w[1]-.04,0,w[2],w[3]+.04,.42,'trim');else box(decor,w[0]-.04,w[1],0,w[2]+.04,w[3],.42,'trim');
      }
    }
    function rakeWall(w,rake){
      const [x0,y0,x1,y1]=w;
      if(rake.follows==='flightB'){
        // the open guard between the two flights: skirt wall to the treads, black balusters, Cocoa handrail (same as the rest of the stair)
        const B=S.flightB,top=x=>flightZ.B(Math.min(B.x1,Math.max(B.x0,x)))+3,knee=x=>top(x)-2.45;
        sloped(solid,x0,B.x0,y0,y1,-1.2,knee(x0),knee(B.x0),'plaster','rail');
        sloped(solid,B.x0,x1,y0,y1,-1.2,knee(B.x0),knee(x1),'plaster','rail');
        beam(decor,x0,B.x0,y0-.06,y1+.06,top(x0)-.08,top(B.x0)-.08,.14,'rail');beam(decor,B.x0,x1,y0-.06,y1+.06,top(B.x0)-.08,top(x1)-.08,.14,'rail');
        const ymB=(y0+y1)/2;
        for(let x=x0+.25;x<x1-.1;x+=.42)box(decor,x-.03,ymB-.03,knee(x),x+.03,ymB+.03,top(x)-.15,'iron');
        for(const x of [x0+.05,x1-.25])box(decor,x,y0-.08,knee(x)-.2,x+.25,y1+.08,top(x)+.3,'rail');
        return;
      }
      // the open side of the first flight over the great room: skirt wall to the treads, black balusters, Cocoa handrail
      const A=S.flightA,L=S.landing,stair=x=>x<A.x1?flightZ.A(Math.max(A.x0,x)):L.z;
      const knee=x=>stair(x)+.55;
      sloped(solid,x0,A.x1,y0,y1,-1.2,knee(x0),knee(A.x1),'plaster','rail');
      box(solid,A.x1,y0,-1.2,x1,y1,L.z+.55,{all:'plaster',t:'rail'});
      const rail=x=>stair(x)+3;
      beam(decor,x0,A.x1,y0-.05,y1+.05,rail(x0),rail(A.x1),.16,'rail');
      box(decor,A.x1,y0-.05,rail(A.x1)-.16,x1,y1+.05,rail(A.x1),'rail');
      const ym=(y0+y1)/2;
      for(let x=x0+.25;x<x1-.1;x+=.42)box(decor,x-.03,ym-.03,knee(x),x+.03,ym+.03,rail(x)-.16,'iron');
      for(const x of [x0+.05,A.x1,x1-.25])box(decor,x,y0-.08,knee(x)-.2,x+.25,y1+.08,rail(x)+.35,'rail');
    }
    // headers over doorways in interior walls (up to the height of the wall the door sits in)
    const headerTop=d=>{
      if(d.level==='upper')return UP_CEIL;
      let top=data.ceiling;
      for(const w of wallPieces1){
        const lineHit=d.orient==='h'?w[1]<=d.line+.05&&w[3]>=d.line-.05:w[0]<=d.line+.05&&w[2]>=d.line-.05;
        if(!lineHit)continue;
        const [lo,hi]=d.orient==='h'?[w[0],w[2]]:[w[1],w[3]];
        if(Math.abs(lo-d.b)<.3||Math.abs(hi-d.a)<.3)top=Math.max(top,Math.min(w[5],FULL_H));
      }
      return top;
    };
    for(const d of doors){
      if(d.ext)continue;
      const lz=LEVEL_Z[d.level],top=headerTop(d);
      const x0=d.orient==='h'?d.a:d.line-d.t/2,x1=d.orient==='h'?d.b:d.line+d.t/2,y0=d.orient==='h'?d.line-d.t/2:d.a,y1=d.orient==='h'?d.line+d.t/2:d.b;
      if(top>lz+d.h)box(solid,x0,y0,lz+d.h,x1,y1,top,wallColors);
    }

    // --- exterior skin (shown only while the visitor is inside; the plan-accurate shell's own walls are hidden then)
    const winTable=(typeof exterior3D!=='undefined'?exterior3D.openings:{});
    const tExt=data.extT;
    const fA=(f,u,t,z)=>P(f.a[0]+f.e[0]*u+f.inward[0]*t,f.a[1]+f.e[1]*u+f.inward[1]*t,z);
    function wallBox(f,u0,u1,z0,z1,outer,t=tExt,inner='plaster',edge='trim',batch=skin){
      if(u1-u0<.005||z1-z0<.005)return;
      const A=(u,s,z)=>fA(f,u,s,z),O=col(outer),I=col(inner),E=col(edge);
      batch.quad(A(u0,0,z0),A(u1,0,z0),A(u1,0,z1),A(u0,0,z1),O);
      batch.quad(A(u0,t,z0),A(u0,t,z1),A(u1,t,z1),A(u1,t,z0),I);
      batch.quad(A(u0,0,z1),A(u1,0,z1),A(u1,t,z1),A(u0,t,z1),E);
      batch.quad(A(u0,0,z0),A(u0,t,z0),A(u1,t,z0),A(u1,0,z0),E);
      batch.quad(A(u0,0,z0),A(u0,0,z1),A(u0,t,z1),A(u0,t,z0),E);
      batch.quad(A(u1,0,z0),A(u1,t,z0),A(u1,t,z1),A(u1,0,z1),E);
    }
    // a wall stretch [uA,uB] of edge f from zBase to hAt(u), with openings cut out
    function cutWall(f,uA,uB,zBase,hAt,cuts,paint){
      const breaks=new Set([uA,uB]);
      for(const c of cuts)for(const u of [c.u0,c.u1])if(u>uA&&u<uB)breaks.add(u);
      for(const [a,b] of f.cover||[])for(const u of [a,b])if(u>uA&&u<uB)breaks.add(u);
      const us=[...breaks].sort((p,q)=>p-q);
      for(let k=0;k<us.length-1;k++){
        const u0=us[k],u1=us[k+1],mid=(u0+u1)/2,H=hAt(mid);
        const covering=cuts.filter(c=>c.u0<=mid&&c.u1>=mid).sort((p,q)=>p.z0-q.z0);
        let z=zBase;
        for(const c of covering){if(c.z0>z)paint(u0,u1,z,Math.min(c.z0,H));z=Math.max(z,c.z1);}
        if(z<H)paint(u0,u1,z,H);
      }
    }
    function drawWindow(f,w,t=tExt){
      const A=(u,s,z)=>fA(f,u,s,z),m=t/2;
      glass.quad(A(w.u0,m,w.z0),A(w.u1,m,w.z0),A(w.u1,m,w.z1),A(w.u0,m,w.z1),col('#ffffff'));
      for(const s of [m-.02,m+.02]){
        const bar=(u0,z0,u1,z1)=>skin.quad(A(u0,s,z0),A(u1,s,z0),A(u1,s,z1),A(u0,s,z1),col('trim'));
        if(!w.clipBottom)bar(w.u0,w.z0,w.u1,w.z0+.12);
        if(!w.clipTop)bar(w.u0,w.z1-.12,w.u1,w.z1);
        bar(w.u0,w.z0,w.u0+.12,w.z1);bar(w.u1-.12,w.z0,w.u1,w.z1);
        const n=Math.max(1,w.panes||1);
        for(let j=1;j<n;j++){const u=w.u0+(w.u1-w.u0)*j/n;bar(u-.05,w.z0,u+.05,w.z1);}
        if(w.type==='front'||w.type==='rear')bar(w.u0,w.z0+(w.z1-w.z0)*.5-.04,w.u1,w.z0+(w.z1-w.z0)*.5+.04);
      }
      // stool (inside) and sill (outside)
      if(!w.clipBottom){
        skin.quad(A(w.u0-.1,t+.18,w.z0-.04),A(w.u1+.1,t+.18,w.z0-.04),A(w.u1+.1,m,w.z0-.04),A(w.u0-.1,m,w.z0-.04),col('trim'));
        skin.quad(A(w.u0-.1,-.12,w.z0-.06),A(w.u1+.1,-.12,w.z0-.06),A(w.u1+.1,m,w.z0-.06),A(w.u0-.1,m,w.z0-.06),col('trim'));
      }
    }
    const sidingPaint=(f,faceSouth,zBase=0)=>(u0,u1,z0,z1)=>{
      // siding above the low stone belt on the front; the belt is stone
      if(faceSouth&&z0<2.05&&zBase<2.05){wallBox(f,u0,u1,z0,Math.min(z1,2.05),'stone');if(z1>2.05)wallBox(f,u0,u1,2.05,z1,'siding');}
      else wallBox(f,u0,u1,z0,z1,'siding');
    };
    for(const f of frames){
      let wins=(winTable[f.key]||[]).map(([u,z,w,h,panes,type])=>({u0:u,u1:Math.min(u+w,f.L-.1),z0:z,z1:z+h,panes,type}));
      // where the second-floor plan places windows on this wall, they replace the elevation's upper row
      if(f.upWins.length)wins=wins.filter(w=>w.z0<9).concat(f.upWins);
      wins=wins.map(w=>{const H=extH(f,(w.u0+w.u1)/2);if(w.z0>=H-.3)return null;return w.z1>H?{...w,z1:H,clipTop:true}:w;}).filter(Boolean);
      const doorsHere=extDoors.filter(c=>c.frame===f).map(c=>({u0:c.u0,u1:c.u1,z0:0,z1:c.door.h}));
      const faceSouth=f.inward[1]<-.9; // wall faces south (outer normal = -inward): front of the house
      cutWall(f,0,f.L,0,u=>extH(f,u),[...wins,...doorsHere],sidingPaint(f,faceSouth));
      // foundation band so the wall meets the ground on a sloping lot
      // (where the basement runs out past this wall, as at the porch, the basement's own wall and rim are there instead)
      const over=BS&&(()=>{const x=(f.a[0]+f.b[0])/2+f.inward[0]*tExt,y=(f.a[1]+f.b[1])/2+f.inward[1]*tExt;
        return inside([x,y],BS.outline)&&baseFrames.every(g=>{const u=uOf(g,x,y);return u<0||u>g.L||offOf(g,x,y)>BS.wallT+BS.foamT||offOf(g,x,y)<0;});})();
      if(!over)wallBox(f,0,f.L,-3,0,'foundation');
      for(const w of wins)drawWindow(f,w);
    }
    if(UP){
      // second-floor walls that stand back from the first-floor outline (bedrooms over the garage, the primary wing)
      for(const g of upFrames){
        let at=0;const spans=[];
        for(const [a,b] of g.cover){if(a>at)spans.push([at,a]);at=Math.max(at,b);}
        if(at<g.L)spans.push([at,g.L]);
        for(const [a,b] of spans){
          if(b-a<.05)continue;
          const wins=g.wins.filter(w=>w.u1>a&&w.u0<b).map(w=>({...w,u0:Math.max(a,w.u0),u1:Math.min(b,w.u1)}));
          cutWall({...g,cover:[]},a,b,SECOND-1.1,()=>FULL_H,wins,sidingPaint(g,false,SECOND));
          for(const w of wins)drawWindow(g,w,UP.extT);
        }
      }
      // single-storey roofs seen from the bedroom windows (the house roof is hidden while inside)
      const caps=subtract(polyRects(outline),upperRects);
      for(const r of caps)if((r[2]-r[0])*(r[3]-r[1])>1)box(skin,r[0],r[1],LOW_H,r[2],r[3],LOW_H+.25,{all:'roof',b:'ceiling'});
    }

    // --- second floor
    if(UP){
      const V=UP.vault,vb=V.box,vaultZ=x=>UP_CEIL+Math.min(x-vb[0],vb[2]-x)*V.pitch;
      for(const room of UP.rooms)for(const r of room.rects){
        box(solid,r[0],r[1],9.0,r[2],r[3],SECOND-.006,{all:'plaster',b:'ceiling',t:'subfloor'});
        floorFinish(r,SECOND+.01,finishOf('upper',room,r));
        const c=clip(r,vb);
        if(c.in){
          const q=c.in,xr=Math.min(Math.max(V.ridge,q[0]),q[2]);
          for(const [a,b] of [[q[0],xr],[xr,q[2]]])if(b-a>.01)
            solid.quad(P(a,q[1],vaultZ(a)),P(b,q[1],vaultZ(b)),P(b,q[3],vaultZ(b)),P(a,q[3],vaultZ(a)),col('ceiling'));
        }
      }
      // flat ceilings over the whole second-floor footprint (above the great room it sits over the 18 ft ceiling)
      for(const q of subtract(upperRects,[vb]))ceilingPiece(q,UP_CEIL);
      // gable ends of the vault: the outer wall to the north, the bath wall to the south
      const gable=(y0,y1,inner,outer)=>{
        const a=P(vb[0],y0,UP_CEIL),b=P(V.ridge,y0,vaultZ(V.ridge)+.1),c=P(vb[2],y0,UP_CEIL),a1=P(vb[0],y1,UP_CEIL),b1=P(V.ridge,y1,vaultZ(V.ridge)+.1),c1=P(vb[2],y1,UP_CEIL);
        solid.quad(a,b,c,a,col(outer));solid.quad(a1,c1,b1,a1,col(inner));
      };
      for(const g of fix.upper?.vaultGables||[])gable(g.y0,g.y1??vb[1],g.inner,g.outer);
      // diagonal walls arrive from the plan trace as chains of tiny stair-stepped boxes: draw each chain as one clean slab
      const tiny=w=>w[2]-w[0]<=.65&&w[3]-w[1]<=.65,chains=[];
      for(const w of UP.walls.filter(tiny)){
        const hit=chains.filter(c=>c.some(v=>v[0]<=w[2]+.02&&v[2]>=w[0]-.02&&v[1]<=w[3]+.02&&v[3]>=w[1]-.02));
        const merged=[w].concat(...hit);for(const c of hit)chains.splice(chains.indexOf(c),1);chains.push(merged);
      }
      const diag=new Set();
      for(const c of chains){
        if(c.length<4)continue;
        const pts=c.map(v=>[(v[0]+v[2])/2,(v[1]+v[3])/2]);
        // end points: the two centres farthest apart
        let A=pts[0],B=pts[1],best=-1;for(const a of pts)for(const b of pts){const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d>best){best=d;A=a;B=b;}}
        const dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy),nx=-dy/L*.17,ny=dx/L*.17,z0=c[0][4],z1=c[0][5];
        const cw=col('plaster'),ct=col('plasterDark');
        const a0=[A[0]+nx,A[1]+ny],a1=[A[0]-nx,A[1]-ny],b0=[B[0]+nx,B[1]+ny],b1=[B[0]-nx,B[1]-ny];
        solid.quad(P(a0[0],a0[1],z0),P(b0[0],b0[1],z0),P(b0[0],b0[1],z1),P(a0[0],a0[1],z1),cw);
        solid.quad(P(b1[0],b1[1],z0),P(a1[0],a1[1],z0),P(a1[0],a1[1],z1),P(b1[0],b1[1],z1),cw);
        solid.quad(P(a0[0],a0[1],z1),P(b0[0],b0[1],z1),P(b1[0],b1[1],z1),P(a1[0],a1[1],z1),ct);
        solid.quad(P(a1[0],a1[1],z0),P(b1[0],b1[1],z0),P(b0[0],b0[1],z0),P(a0[0],a0[1],z0),ct);
        solid.quad(P(a1[0],a1[1],z0),P(a0[0],a0[1],z0),P(a0[0],a0[1],z1),P(a1[0],a1[1],z1),cw);
        solid.quad(P(b0[0],b0[1],z0),P(b1[0],b1[1],z0),P(b1[0],b1[1],z1),P(b0[0],b0[1],z1),cw);
        for(const v of c)diag.add(v);
      }
      for(const w of UP.walls){
        if(diag.has(w))continue;
        box(solid,w[0],w[1],w[4],w[2],w[3],w[5],wallColors);
        if(w[2]-w[0]>.6||w[3]-w[1]>.6){
          const alongX=w[2]-w[0]>=w[3]-w[1];
          if(alongX)box(decor,w[0],w[1]-.04,SECOND,w[2],w[3]+.04,SECOND+.42,'trim');else box(decor,w[0]-.04,w[1],SECOND,w[2]+.04,w[3],SECOND+.42,'trim');
        }
      }
      // open rails over the great room and foyer (36" rail, Cocoa cap, satin black balusters) and the half wall
      for(const [x0,y0,x1,y1,h,kind] of UP.rails){
        const z0=SECOND,z1=SECOND+h;
        if(kind==='halfwall'){box(solid,x0,y0,9.0,x1,y1,z1,{all:'plaster',t:'rail'});continue;}
        box(solid,x0,y0,9.0,x1,y1,z0+.12,{all:'plaster',t:'trim'});
        box(decor,x0,y0-.04,z1-.16,x1,y1+.04,z1,'rail');
        const alongX=x1-x0>=y1-y0,L=alongX?x1-x0:y1-y0,xm=(x0+x1)/2,ym=(y0+y1)/2;
        for(let s=.25;s<L-.1;s+=.42){const x=alongX?x0+s:xm,y=alongX?ym:y0+s;box(decor,x-.03,y-.03,z0+.12,x+.03,y+.03,z1-.16,'iron');}
        for(const s of [0,L-.25]){const x=alongX?x0+s:x0,y=alongX?y0:y0+s;box(decor,alongX?x:x0-.04,alongX?y0-.04:y,z0,alongX?x+.25:x1+.04,alongX?y1+.04:y+.25,z1+.3,'rail');}
      }
    }

    // --- doors: leaves with hinge pivots, animated by distance (see animateDoors)
    const doorRuntime=[];
    function leafMesh(width,height,t,color,panels=true,glassy=false){
      const b=new Batch(),g=new Batch();
      const C=col(color);
      const A=(x,y,z)=>[x,z,y];
      // leaf in local space: x along the width from the hinge, y thickness, z up (THREE: x,z,y order)
      const bx=(x0,y0,z0,x1,y1,z1,c,batch=b)=>{
        batch.quad(A(x0,y0,z0),A(x1,y0,z0),A(x1,y0,z1),A(x0,y0,z1),c);batch.quad(A(x0,y1,z0),A(x0,y1,z1),A(x1,y1,z1),A(x1,y1,z0),c);
        batch.quad(A(x0,y0,z1),A(x1,y0,z1),A(x1,y1,z1),A(x0,y1,z1),c);batch.quad(A(x0,y0,z0),A(x0,y1,z0),A(x1,y1,z0),A(x1,y0,z0),c);
        batch.quad(A(x0,y0,z0),A(x0,y0,z1),A(x0,y1,z1),A(x0,y1,z0),c);batch.quad(A(x1,y0,z0),A(x1,y1,z0),A(x1,y1,z1),A(x1,y0,z1),c);
      };
      if(glassy){
        const s=.32;
        bx(0,-t/2,0,s,t/2,height,C);bx(width-s,-t/2,0,width,t/2,height,C);bx(s,-t/2,0,width-s,t/2,.8,C);bx(s,-t/2,height-s,width-s,t/2,height,C);
        bx(s,-.01,.8,width-s,.01,height-s,col('#ffffff'),g);
      }else{
        bx(0,-t/2,0,width,t/2,height,C);
        if(panels){const p=shade(color,.93);bx(width*.14,-t/2-.01,height*.08,width*.86,t/2+.01,height*.46,p);bx(width*.14,-t/2-.01,height*.54,width*.86,t/2+.01,height*.92,p);}
      }
      // lever
      bx(width-.42,-t/2-.12,3.0,width-.3,t/2+.12,3.12,col(DC.black||'#232324'));
      return {b,g};
    }
    const planCenter=d=>[d.orient==='h'?(d.a+d.b)/2:d.line,d.orient==='h'?d.line:(d.a+d.b)/2];
    for(const d of doors){
      const width=d.b-d.a,h=d.h,lz=LEVEL_Z[d.level];
      const horiz=d.orient==='h',ext=d.ext;
      const fz=d.id.startsWith('overhead')||d.id==='garage-service'?garageZ():0;
      const target=ext?skin:solid;
      const base=lz+(d.id==='garage-house'?0:fz);
      if(d.kind==='overhead'){
        // sectional door: a stack of panels, drawn in the skin group; slides up when someone is near
        const b=new Batch();
        const rows=5,rh=h/rows;
        for(let r=0;r<rows;r++)b.quad([0,r*rh,0],[0,r*rh,width],[0,(r+1)*rh-.04,width],[0,(r+1)*rh-.04,0],col('garageDoor'));
        const mesh=b.mesh(T,materials.solid);
        const piv=new T.Group();piv.add(mesh);
        const c=extDoors.find(q=>q.door===d);if(!c)continue;
        const f=c.frame,p=P(f.a[0]+f.e[0]*c.u0+f.inward[0]*.25,f.a[1]+f.e[1]*c.u0+f.inward[1]*.25,garageZ());
        piv.position.set(p[0],p[1],p[2]);
        piv.rotation.y=Math.atan2(f.e[0],f.e[1]);
        skinGroup.add(piv);
        doorRuntime.push({door:d,kind:'overhead',pivot:piv,open:0,target:0,center:planCenter(d),lift:h,z:0});
        continue;
      }
      if(d.kind==='slider'||d.kind==='double'||d.kind==='door'||d.kind==='pocket'){
        const leaves=d.kind==='double'?2:1,w1=width/leaves-.05;
        const geo=leafMesh(w1,h-.1,d.kind==='slider'?.15:.14,ext&&d.id==='front'?'doorOuter':'door',!d.glass,!!d.glass);
        const rt={door:d,kind:d.kind,leaves:[],open:0,target:0,sign:1,center:planCenter(d),locked:!!d.locked,z:lz};
        for(let li=0;li<leaves;li++){
          const m=geo.b.mesh(T,materials.solid);
          const pivot=new T.Group();pivot.add(m);
          if(d.glass){const gm=geo.g.mesh(T,materials.glass);if(gm){gm.renderOrder=2;pivot.add(gm);}}
          // hinge position in plan; leaf width extends along the wall direction (the second double leaf mirrored)
          const low=li===0,hi1=d.hinge&&(d.hinge.startsWith('x1')||d.hinge.startsWith('y1'));
          const hingeAlong=d.kind==='double'?(low?d.a+.025:d.b-.025):(hi1?d.b-.025:d.a+.025);
          const dirAlong=d.kind==='double'?(low?1:-1):(hi1?-1:1);
          const hp=horiz?[hingeAlong,d.line]:[d.line,hingeAlong];
          const wp=P(hp[0],hp[1],base);
          pivot.position.set(wp[0],wp[1],wp[2]);
          // leaf local +x must follow +dirAlong in plan: plan x -> THREE x, plan y -> THREE z
          pivot.userData={baseAngle:horiz?(dirAlong>0?0:Math.PI):(dirAlong>0?-Math.PI/2:Math.PI/2),dir:dirAlong};
          pivot.rotation.y=pivot.userData.baseAngle;
          (ext?skinGroup:group).add(pivot);
          rt.leaves.push(pivot);
        }
        rt.slide=d.kind==='slider'||d.kind==='pocket';rt.width=width;rt.horiz=horiz;
        doorRuntime.push(rt);
      }
      // door frame casing
      const t2=d.t+.1;
      const post=(x0,y0,x1,y1,z1)=>box(target,x0,y0,base,x1,y1,z1,'trim');
      if(horiz){post(d.a-.1,d.line-t2/2,d.a,d.line+t2/2,base+h+.1);post(d.b,d.line-t2/2,d.b+.1,d.line+t2/2,base+h+.1);box(target,d.a-.1,d.line-t2/2,base+h,d.b+.1,d.line+t2/2,base+h+.12,'trim');}
      else{post(d.line-t2/2,d.a-.1,d.line+t2/2,d.a,base+h+.1);post(d.line-t2/2,d.b,d.line+t2/2,d.b+.1,base+h+.1);box(target,d.line-t2/2,d.a-.1,base+h,d.line+t2/2,d.b+.1,base+h+.12,'trim');}
    }

    // --- main stair (carpeted treads, white risers and skirt), landings
    {
      const tread={all:'stairsSide',t:'stairs'};
      const A=S.flightA,ta=(A.x1-A.x0)/A.risers,r=S.riser;
      for(let k=1;k<=A.risers;k++){
        const x0=A.x0+(k-1)*ta,x1=A.x0+k*ta,zt=k*r;
        box(solid,x0,A.y0,Math.max(0,zt-r-.35),x1,A.y1,zt,tread);
        box(decor,x1-.08,A.y0,zt-.05,x1+.04,A.y1,zt+.02,'rail');   // Cocoa nosing
      }
      // sloped soffit under the first flight (open to the basement stair below)
      solid.quad(P(A.x0+ta,A.y0,0),P(A.x1,A.y0,A.z1-r-.35),P(A.x1,A.y1,A.z1-r-.35),P(A.x0+ta,A.y1,0),col('plaster'));
      const L=S.landing;box(solid,L.x0,L.y0,L.z-.6,L.x1,L.y1,L.z,{all:'stairsSide',t:'stairs',b:'ceiling'});
      // split landing (A-2.50): the half under the second run is one riser up
      const L2=S.landing2;if(L2)box(solid,L2.x0,L2.y0,L2.z-.6,L2.x1,L2.y1,L2.z,{all:'stairsSide',t:'stairs',b:'ceiling'});
      const B=S.flightB,tB=(B.x1-B.x0)/B.risers;
      for(let k=1;k<=B.risers;k++){
        const x0=B.x1-k*tB,x1=B.x1-(k-1)*tB,zt=B.z1+k*r;
        box(solid,x0,B.y0,zt-r-.35,x1,B.y1,zt,tread);
        box(decor,x0-.04,B.y0,zt-.05,x0+.08,B.y1,zt+.02,'rail');
      }
      solid.quad(P(B.x1,B.y0,B.z1-.35),P(B.x0,B.y0,B.z0-r-.35),P(B.x0,B.y1,B.z0-r-.35),P(B.x1,B.y1,B.z1-.35),col('plaster'));
      const TL=S.topLanding;
      box(solid,TL.x0,TL.y0,UP?9.0:TL.z-.4,TL.x1,TL.y1,TL.z,{all:'stairsSide',t:'stairs',b:'ceiling'});
      if(UP)floorFinish(R(TL),TL.z+.01,'carpet');
      // handrail on the wall side of the second flight
      beam(decor,B.x0,B.x1,B.y1-.22,B.y1-.12,B.z0+3.0,L.z+3.0,.12,'rail');
      if(!levels){
        // gate across the top of the second flight: the second floor is not modeled
        const g=S.gate;box(decor,g.x,g.y0,g.z,g.x+.25,g.y1,g.z+3.6,'#8a6a47');
        box(decor,g.x,g.y0,g.z+3.6,g.x+.25,g.y1,g.z+9,'#cfc7b6');
      }
    }

    // --- basement (A-1.00, E-1.00). Drawn into batches of its own, so the basement design can swap its ceiling and posts, light it
    // differently and show it without the house above; without a design the batches join the rest of the house.
    const first={solid,decor,skin,glass},lower=BS?{shell:new Batch(),glass:new Batch(),ceiling:new Batch(),posts:new Batch(),black:new Batch(),unfinished:new Batch()}:null;
    if(BS){
      solid=decor=skin=lower.shell;glass=lower.glass;
      const room=BS.rooms.flatMap(r=>r.rects);
      const under=HOLE?subtract(room,[HOLE]):room;
      for(const r of room)floorFinish(r,BASE_Z+.01,'concrete');
      // the slab also runs inside the stair enclosure (the foot of the stair), which the room list leaves out
      if(fix.basement?.stairEnclosure)for(const r of subtract([fix.basement.stairEnclosure],room))floorFinish(r,BASE_Z+.01,'concrete');
      // overhead: subfloor, 2x joists at 16" (bearing on the beams), rim on the foundation, trunks and dropped LVL beams
      const overhead=(batch,c)=>{
        for(const r of under){
          flat(batch,r[0],r[1],r[2],r[3],-.06,c.subfloor,false);
          if(simple&&!BD)continue;
          for(let x=Math.ceil(r[0]/1.333)*1.333;x<r[2]-.1;x+=1.333)box(batch,x-.07,r[1],BASE_CEIL,x+.07,r[3],-.06,c.joist);
        }
        for(const f of baseFrames)wallBox(f,0,f.L,BASE_CEIL,-.06,'foundation',BS.wallT,c.joist,c.joist,batch);
        if(BD){const a=BS.walls[0],b=BS.walls[2];box(batch,a[0]-.3,a[1]-.05,BASE_CEIL,61.2,a[1]-.01,-.06,c.joist);box(batch,b[0],b[3]+.01,BASE_CEIL-.05,61.2,35.26,-.06,c.joist);box(batch,50.8,35.26,BASE_CEIL-.05,51.42,37.92,-.06,c.beam);}   // rim over the stair walls
        for(const [x0,y0,x1,y1,z] of BS.soffits)for(const r of subtract([[x0,y0,x1,y1]],[HOLE]))box(batch,r[0],r[1]+.15,z,r[2],r[3]-.15,BASE_CEIL,c.duct);   // supply and return trunks
        for(const [x0,y0,x1,y1] of BS.beams)box(batch,x0,y0,BASE_CEIL-.9,x1,y1,BASE_CEIL,c.beam);
      };
      overhead(lower.ceiling,{subfloor:'subfloor',joist:'joist',duct:'duct',beam:'pine'});
      if(BD){const k=BD.config.colors;overhead(lower.black,{subfloor:k.ceilingDeep,joist:k.ceiling,duct:k.ceiling,beam:k.ceiling});}
      for(const f of baseFrames){
        const wins=BS.windows.map(w=>onFrame(f,w,.3)).filter(Boolean).map(w=>({...w,type:'egress',panes:2}));
        cutWall(f,0,f.L,BASE_Z,()=>BASE_CEIL,wins,(u0,u1,z0,z1)=>wallBox(f,u0,u1,z0,z1,'foundation',BS.wallT,'poured','poured',solid));
        for(const w of wins){
          drawWindow(f,w,BS.wallT);
          // window well: a half-round retaining wall of stacked stone courses, gravel floor, clear cover; daylight comes down it
          const A=(u,s,z)=>fA(f,u,s,z),zb=w.z0-.5,zt=.4,u0=w.u0-.5,u1=w.u1+.5,uc=(u0+u1)/2,R=(u1-u0)/2,sc=-.7;
          const path=[[u0,0],[u0,sc]];
          for(let i=1;i<=12;i++){const th=i/12*Math.PI;path.push([uc-R*Math.cos(th),sc-R*Math.sin(th)]);}
          path.push([u1,0]);
          const courses=Math.round((zt-zb)/.6),ch=(zt-zb)/courses;
          for(let i=0;i<path.length-1;i++){
            const [ua,sa]=path[i],[ub,sb]=path[i+1],len=Math.hypot(ub-ua,sb-sa);if(len<1e-3)continue;
            let nu=-(sb-sa)/len,ns=(ub-ua)/len;
            if(nu*(uc-(ua+ub)/2)+ns*(-1.6-(sa+sb)/2)<0){nu=-nu;ns=-ns;}
            for(let k=0;k<courses;k++){
              const z0=zb+k*ch,z1=z0+ch,inset=k%2?0:.09,tone=1+(hash(i*17+k,5)-.5)*.2;
              const face=col('#e0d4b6').clone().multiplyScalar(tone*(k%2?1:.9));
              const a0=A(ua+nu*inset,sa+ns*inset,z0),b0=A(ub+nu*inset,sb+ns*inset,z0),b1=A(ub+nu*inset,sb+ns*inset,z1-.05),a1=A(ua+nu*inset,sa+ns*inset,z1-.05);
              wells.quad(a0,b0,b1,a1,face);
              // the lit top edge of each course, and the shadowed underside of the one above
              const c0=A(ua+nu*inset,sa+ns*inset,z1-.05),c1=A(ub+nu*inset,sb+ns*inset,z1-.05),c2=A(ub,sb,z1-.05+.0),c3=A(ua,sa,z1-.05);
              wells.quad(c0,c1,c2,c3,col('#f3ead2'));
              const d0=A(ua,sa,z1),d1=A(ub,sb,z1),d2=A(ub+nu*(k%2?.09:0),sb+ns*(k%2?.09:0),z1),d3=A(ua+nu*(k%2?.09:0),sa+ns*(k%2?.09:0),z1);
              wells.quad(c3,c2,d1,d0,face.clone().multiplyScalar(.8));
            }
          }
          // gravel floor and the clear cover over the half-round
          const gravelPoly=path.map(([u,s2])=>A(u,s2,zb));
          for(let i=1;i<gravelPoly.length-1;i++)solid.quad(gravelPoly[0],gravelPoly[i],gravelPoly[i+1],gravelPoly[0],col('gravel'));
          const cover=path.map(([u,s2])=>A(u,s2,zt));
          for(let i=1;i<cover.length-1;i++)glass.quad(cover[0],cover[i],cover[i+1],cover[0],col('#ffffff'));
          // the wall above the window up to the cover
          wallBox(f,w.u0,w.u1,-.06,zt,'foundation',BS.wallT,'poured','poured',first.solid);
        }
      }
      // framed walls: where they face the open basement the studs show (the sheet calls for no finish there)
      BS.walls.forEach((w,i)=>{
        const studs=BD&&{0:-1,2:1}[i],t=.3;if(!studs){box(solid,w[0],w[1],w[4],w[2],w[3],w[5],{all:'plaster',t:'joist'});return;}
        const post=BS.posts.find(p=>p[2]==='wood'&&Math.abs(p[0]-w[0])<.4&&p[1]>w[1]&&p[1]<w[3]);if(post)w=[post[0]+.23,...w.slice(1)];   // the wall starts behind its end column
        const n=studs<0,y0=n?w[1]:w[3]-t,y1=n?w[1]+t:w[3],stud=BD.config.colors.stud,x1=Math.min(w[2],61.17);
        box(solid,w[0],n?y1:w[1],w[4],w[2],n?w[3]:y0,w[5],{all:'plaster',n:n?'#b9b2a4':'plaster',s:n?'plaster':'#b9b2a4',t:'joist'});
        for(let x=w[0];x<x1-.13;x+=1.333)box(solid,x,y0,w[4],x+.125,y1,w[5],stud);
        box(solid,x1-.125,y0,w[4],x1,y1,w[5],stud);box(solid,w[0],y0,w[4],x1,y1,w[4]+.125,stud);box(solid,w[0],y0,w[5]-.25,x1,y1,w[5],stud);
      });
      // columns (A-1.00): 3 1/2" steel on a base plate, one wood column at the stair
      for(const [x,y,kind] of BS.posts){
        if(kind==='wood'){box(lower.posts,x-.23,y-.23,BASE_Z,x+.23,y+.23,BASE_CEIL-.9,'pine');continue;}
        cyl(lower.posts,x,y,BASE_Z,BASE_CEIL-.9,.146,'steel',8);box(lower.posts,x-.3,y-.3,BASE_Z,x+.3,y+.3,BASE_Z+.05,'steel');
      }
      for(const m of BS.mechanicals){
        if(m.box){const [x0,y0,x1,y1,z0,z1]=m.box;box(decor,x0,y0,BASE_Z+z0,x1,y1,BASE_Z+z1,{all:m.color,t:shade(m.color,1.08)});
          // flue and supply plenum up to the trunks
          if(/furnace/i.test(m.label)){box(decor,x0+.3,y0+.3,BASE_Z+z1,x1-.3,y1-.3,BASE_CEIL,'duct');cyl(decor,x0+.4,y1-.4,BASE_Z+z1,BASE_CEIL,.18,'pvc',8);}
        }
        else{const [x,y,r,h]=m.cyl;cyl(decor,x,y,BASE_Z,BASE_Z+h,r,m.color,14);if(h>1)cyl(decor,x,y,BASE_Z+h,BASE_CEIL,.08,'#b87333',6);
          if(/sump/i.test(m.label))cyl(decor,x-r*.4,y-r*.4,BASE_Z+h,BASE_CEIL,.08,'pvc',8);}  // pump discharge
      }
      // future bath rough-in: chalk outline on the slab, drain and supply stubs (a finished design puts a bath there)
      decor=lower.unfinished;
      {
        const [x0,y0,x1,y1]=BS.roughIn.box,z=BASE_Z+.025,t=.06;
        for(const r of [[x0,y0,x1,y0+t],[x0,y1-t,x1,y1],[x0,y0,x0+t,y1],[x1-t,y0,x1,y1]])flat(decor,...r,z,'chalk');
        for(const [x,y,kind] of BS.roughIn.fixtures){
          if(kind==='toilet'){cyl(decor,x,y,BASE_Z,BASE_Z+.35,.22,'pvc',10);cyl(decor,x,y,BASE_Z+.35,BASE_Z+.37,.3,'#2a2d31',10);}
          else if(kind==='vanity'){cyl(decor,x,y,BASE_Z,BASE_Z+1.6,.1,'pvc',8);cyl(decor,x,y+.6,BASE_Z,BASE_Z+1.6,.06,'#b87333',6);cyl(decor,x,y-.6,BASE_Z,BASE_Z+1.6,.06,'#b87333',6);}
          else{box(decor,x-.6,y-.6,BASE_Z,x+.6,y+.6,BASE_Z+.02,'gravel');cyl(decor,x,y,BASE_Z,BASE_Z+.06,.12,'#2a2d31',10);}
        }
      }
      decor=lower.shell;
      // basement stair: under the main stair; 16 risers of 7 1/2" (pine treads, closed below)
      const st=BST,rz=st.riser,step={all:'plaster',t:'pine'};
      for(const run of [st.run1,st.run2]){
        const n=run.risers,tr=(run.x1-run.x0)/n,down=run.z1<run.z0;
        for(let k=1;k<=n;k++){
          const x0=run.x0+(k-1)*tr,x1=run.x0+k*tr,zt=down?run.z0-k*rz:run.z0+k*rz;
          box(run===st.run1?lower.unfinished:solid,x0,run.y0,BASE_Z,x1,run.y1,zt,step);   // a design can open the space under the upper flight
        }
        // wall rail
        const yr=run===st.run1?run.y1-.18:run.y0+.12;
        beam(decor,run.x0,run.x1,yr,yr+.1,run.z0+3,run.z1+3,.12,'rail');
      }
      box(lower.unfinished,...R(st.landing).slice(0,2),BASE_Z,...R(st.landing).slice(2),st.landing.z,{all:'plaster',t:'concrete'});   // the landing at the foot of the stair is slab, like the floor around it
      ({solid,decor,skin,glass}=first);
      if(!BD)for(const [from,to] of [[lower.shell,solid],[lower.ceiling,decor],[lower.posts,decor],[lower.unfinished,solid],[lower.glass,glass]])for(const k of ['pos','nor','col'])for(const v of from[k])to[k].push(v);
    }

    // --- cabinetry, closets, fixtures and furnishings (InteriorDesign)
    if(design){
      for(const item of design.items()){
        const lz=LEVEL_Z[item.level]??0;
        // a table, floor or desk lamp is its own switch
        const lampSwitch=HI&&/^(Table|Floor|Desk) lamps?$/.test(item.label);
        let own=null,at=null;
        for(const [x,y,z,w,d,h,c,s] of item.parts){
          if(simple&&!item.keep&&w*d*h<.06&&s!=='lamp'&&Math.max(w,d,h)<.8)continue; // thin but large panels (sink walls, shelves) stay
          if(s==='cyl')cylBox(decor,x,y,lz+z,w,d,h,c,null,simple?6:10);
          else if(s==='glass')box(glass,x,y,lz+z,x+w,y+d,lz+z+h,'#ffffff');
          else if(s==='lamp'){
            if(lampSwitch){own??=new Batch();at??=[x+w/2,y+d/2,lz+z+h/2];box(own,x,y,lz+z,x+w,y+d,lz+z+h,c);}
            else box(lamps,x,y,lz+z,x+w,y+d,lz+z+h,c);
          }
          else if(s==='flat')flat(decor,x,y,x+w,y+d,lz+z+h,c);
          else box(decor,x,y,lz+z,x+w,y+d,lz+z+h,c);
        }
        // someone in the house the visitor can talk to (InteriorDesign item.talk: name, line, at [x,y,z] from their level floor)
        if(HI&&item.talk){
          const t=item.talk,[tx,ty,tz]=t.at;
          HI.register({id:'talk:'+t.name,label:t.name,x:tx,y:ty,z:lz+tz,reach:8,cone:34,
            text:()=>'Talk to '+t.name,
            use(){HI.say(t.name,t.line);}});
        }
        if(own){
          const id='lamp:'+item.level+':'+at[0].toFixed(1)+','+at[1].toFixed(1),sw={id,batch:own,material:newLampMaterial(),level:null};
          switches.push(sw);
          const name=item.label.replace(/s$/,'').toLowerCase();
          HI.register({id,label:item.label,x:at[0],y:at[1],z:at[2],reach:6.5,cone:30,
            text:()=>(switchOn(id)?'Turn off ':'Turn on ')+name,
            use(){HI.set(id,!switchOn(id));HI.sfx.click();}});
        }
      }
      // light fixtures (lighting brochure; recessed cans and basement lamp holders estimated)
      const ceilingAt=(level,x,y)=>{
        if(level==='basement')return BASE_CEIL;
        if(level==='upper'){const V=UP.vault,vb=V.box;return rectHas(vb,x,y)?UP_CEIL+Math.min(x-vb[0],vb[2]-x)*V.pitch:UP_CEIL;}
        return ceil1(x,y);
      };
      const black='iron',glow='#fff1cf';
      // every fixture in a room is on one switch: look at a light and press F
      const roomLights=new Map();
      for(const L of design.lights){
        if(BD&&L.level==='basement')continue;   // the basement design draws and switches these
        const lz=LEVEL_Z[L.level]??0,cz=L.wall?lz+L.z:ceilingAt(L.level,L.x,L.y),x=L.x,y=L.y;
        const rm=roomAtLevel(L.level,x,y),rname=areaName(L.level,x,y,rm)||'House',gkey=L.level+'|'+rname;
        let grp=roomLights.get(gkey);
        if(!grp){
          grp={id:'lights:'+gkey,batch:new Batch(),material:newLampMaterial(),level:null,n:0};
          roomLights.set(gkey,grp);switches.push(grp);
        }
        const lamps=grp.batch;
        if(HI){
          const name=rname.replace(/\s*\(.*\)/,'').toLowerCase(),gid=grp.id;
          HI.register({id:gid+':'+(grp.n++),label:'Lights, '+rname,x,y,z:cz-(L.kind==='can'?.1:L.kind==='vanity3'||L.kind==='vanity2'?0:.7),reach:9,cone:30,
            text:()=>(switchOn(gid)?'Turn off ':'Turn on ')+name+' lights',
            use(){HI.set(gid,!switchOn(gid));HI.sfx.click();}});
        }
        switch(L.kind){
          case 'can':cyl(decor,x,y,cz-.03,cz-.005,.34,'trim',12);cyl(lamps,x,y,cz-.05,cz-.03,.25,glow,12);break;
          case 'bulb':cyl(decor,x,y,cz-.3,cz,.12,'#e8e4da',8);cyl(lamps,x,y,cz-.55,cz-.3,.1,glow,8);break;
          case 'semiflush3':
            cyl(decor,x,y,cz-.1,cz,.3,black,10);cyl(decor,x,y,cz-.55,cz-.1,.04,black,6);
            cyl(lamps,x,y,cz-1.05,cz-.55,.72,'#f6ead0',14);cyl(decor,x,y,cz-.6,cz-.55,.76,black,14);cyl(decor,x,y,cz-1.08,cz-1.0,.76,black,14,false);break;
          case 'chandelier6':case 'orb3':case 'lantern4':{
            const drop=L.drop??3,zb=cz-drop;
            cyl(decor,x,y,cz-.1,cz,.3,black,10);cyl(decor,x,y,zb+1.2,cz-.1,.03,black,6);
            if(L.kind==='chandelier6'){
              cyl(decor,x,y,zb,zb+1.3,.08,black,8);
              for(let i=0;i<6;i++){const a=i/6*tau,px=x+Math.cos(a)*1.2,py=y+Math.sin(a)*1.2;
                rod(decor,[x,y,zb+.5],[px,py,zb+.28],.06,black);
                cyl(decor,px,py,zb+.31,zb+.45,.1,black,8);cyl(lamps,px,py,zb+.45,zb+.85,.06,glow,6);}
            }else if(L.kind==='orb3'){
              const rO=.95,zc=zb+.6,n=20;
              const ring=f=>{for(let i=0;i<n;i++){rod(decor,f(i/n*tau),f((i+1)/n*tau),.05,black);}};
              ring(a=>[x+Math.cos(a)*rO,y,zc+Math.sin(a)*rO]);ring(a=>[x,y+Math.cos(a)*rO,zc+Math.sin(a)*rO]);ring(a=>[x+Math.cos(a)*rO,y+Math.sin(a)*rO,zc]);
              for(let i=0;i<3;i++){const a=i/3*tau;cyl(lamps,x+Math.cos(a)*.25,y+Math.sin(a)*.25,zc-.1,zc+.25,.08,glow,6);}
            }else{
              const s=.45,z0=zb,z1=zb+1.5;
              for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(decor,x+dx*s-.03,y+dy*s-.03,z0,x+dx*s+.03,y+dy*s+.03,z1,black);
              box(decor,x-s-.05,y-s-.05,z1-.08,x+s+.05,y+s+.05,z1,black);box(decor,x-s-.05,y-s-.05,z0,x+s+.05,y+s+.05,z0+.06,black);
              box(glass,x-s,y-s,z0+.06,x+s,y+s,z1-.08,'#ffffff');
              for(let i=0;i<4;i++){const a=i/4*tau+.785;cyl(lamps,x+Math.cos(a)*.18,y+Math.sin(a)*.18,z0+.3,z0+.75,.05,glow,6);}
            }
            break;}
          case 'vanity3':case 'vanity2':{
            const n=L.kind==='vanity3'?3:2,len=n===3?2.1:1.4,face=L.wall,alongY=face==='E'||face==='W';
            const sgn=face==='E'||face==='S'?1:-1,depth=.45;
            const at=(u,v)=>alongY?[x+sgn*v,y+u]:[x+u,y+sgn*v];
            const [a0,b0]=at(-len/2,0),[a1,b1]=at(len/2,.12);
            box(decor,Math.min(a0,a1),Math.min(b0,b1),cz-.1,Math.max(a0,a1),Math.max(b0,b1),cz+.1,'#c3c4c0');
            for(let i=0;i<n;i++){const u=-len/2+len*(i+.5)/n,[cx,cy]=at(u,depth);
              const [ax,ay]=at(u-.03,.1),[bx2,by2]=at(u+.03,depth);
              box(decor,Math.min(ax,bx2),Math.min(ay,by2),cz-.03,Math.max(ax,bx2),Math.max(ay,by2),cz+.03,'#c3c4c0');
              cyl(lamps,cx,cy,cz-.05,cz+.45,.2,'#f8f1e2',10);}
            break;}
        }
      }
    }

    // things that move or run when used: fridge, dishwasher, hood, burners, taps
    let fixtureMaterials=[];
    if(HI&&design?.movers&&typeof HouseFixtures!=='undefined')
      fixtureMaterials=HouseFixtures.build({T,P,Batch,box,cylBox,levelZ:LEVEL_Z,HI,group,defs:design.movers,solid:materials.solid,newLampMaterial}).materials;

    // assemble
    const solidMesh=solid.mesh(T,materials.solid),decorMesh=decor.mesh(T,materials.solid),lampMesh=lamps.mesh(T,materials.lamp),wellMesh=wells.mesh(T,materials.well);
    for(const m of [solidMesh,decorMesh,lampMesh,wellMesh])if(m){m.frustumCulled=false;group.add(m);}
    for(const sw of switches){const m=sw.batch.mesh(T,sw.material);if(m){m.frustumCulled=false;group.add(m);}sw.batch=null;}
    const skinMesh=skin.mesh(T,materials.solid),glassMesh=glass.mesh(T,materials.glass);
    for(const m of [skinMesh,glassMesh])if(m){m.frustumCulled=false;skinGroup.add(m);}
    glassMesh&&(glassMesh.renderOrder=2);
    let bd=null;
    if(BD){
      const groups={shell:new T.Group(),ceilingAsBuilt:new T.Group(),roomAsBuilt:new T.Group()};
      const pane=lower.glass.mesh(T,materials.glass);if(pane){pane.frustumCulled=false;pane.renderOrder=2;groups.shell.add(pane);}
      const ball=(batch,x,y,z,r,c)=>{const n=8,C=col(c),p=(i,j)=>{const a=i/n*tau,e=(j/5-.5)*Math.PI;return P(x+Math.cos(a)*Math.cos(e)*r,y+Math.sin(a)*Math.cos(e)*r,z+Math.sin(e)*r);};
        for(let i=0;i<n;i++)for(let j=0;j<5;j++)batch.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),C);};
      bd=BD.build({T,P,Batch,box,cyl,cylBox,rod,beam,ball,col,fA,frames:baseFrames,windowsOn:f=>BS.windows.map(w=>onFrame(f,w,.3)).filter(Boolean),
        group,skinGroup,groups,baseZ:BASE_Z,ceil:BASE_CEIL,plan:BS,stair:{...BST,riser:BST.riser},shared:lower.shell,ceilingAsBuilt:lower.ceiling,
        batches:{shell:lower.shell,ceilingAsBuilt:lower.ceiling,roomAsBuilt:lower.posts,ceiling:lower.black,unfinished:lower.unfinished},glassMaterial:materials.glass,newLampMaterial,keep:[wellMesh]});
    }
    group.visible=skinGroup.visible=false;
    host.scene.add(group,skinGroup);
    const triangles=[solid,decor,lamps,wells,skin,glass].reduce((n,b)=>n+b.pos.length/9,0)+(bd?.triangles||0)+switches.reduce((n,sw)=>n+(group.children.find(m=>m.material===sw.material)?.geometry.attributes.position.count/3||0),0);
    return {host,scene:host.scene,group,skinGroup,materials,switches,doorRuntime,datum,triangles,lampMaterial:materials.lamp,wellMaterial:materials.well,solidMaterial:materials.solid,glassMaterial:materials.glass,
      dispose(){host.scene.remove(group,skinGroup);for(const g of [group,skinGroup])g.traverse(m=>{if(m.isMesh)m.geometry.dispose();});for(const m of Object.values(materials))m.dispose();for(const sw of switches)sw.material.dispose();for(const m of fixtureMaterials)m.dispose();bd?.dispose();HI?.clear();}};
  }

  // ------------------------------------------------------------------ lighting hooks
  function lighting(){
    if(state.lighting)return state.lighting;
    // The weather/day-night module (WorldEnv) is the better source: lamps follow its night level.
    if(typeof WorldEnv!=='undefined'&&WorldEnv.get&&!window.houseInteriorLighting){
      try{const e=WorldEnv.get();if(e&&typeof e.day==='number')return {lamps:Math.max(e.lightsOn?1:0,Math.min(1,(e.night??0)*1.2)),daylight:e.day*(1-.5*(e.cloud||0))};}catch(err){}
    }
    const hour=typeof neighborhoodHour==='function'?neighborhoodHour():12;
    const custom=window.houseInteriorLighting;
    if(typeof custom==='function'){try{const v=custom(hour);if(v)return v;}catch(e){console.warn('houseInteriorLighting failed',e);}}
    // default curve: lamps on from 18:30 to 6:30, window light follows a simple daylight arc
    const day=Math.max(0,Math.sin((hour-6)/12*Math.PI));
    const lamps=hour<6.5||hour>=18.5?1:(hour<7.5?(7.5-hour):hour>17.5?(hour-17.5):0)*(hour<7.5||hour>17.5?1:0);
    return {lamps:Math.max(0,Math.min(1,lamps)),daylight:day};
  }
  // A lamp's on/off: what the visitor set, or the time of day until they touch it.
  const autoOn=l=>(l||state.lastLighting||{lamps:0}).lamps>.5||state.level==='basement';
  const switchOn=id=>{const v=typeof HouseInteractives!=='undefined'?HouseInteractives.get(id):undefined;return v===undefined?autoOn():!!v;};
  function applyLighting(b){
    const l=lighting();
    // lamps glow warm; walls take a warm fill at night (and in the windowless basement) so rooms stay readable
    const lampLevel=.35+.65*l.lamps,below=state.level==='basement'?1:0;
    const autoLevel=Math.max(lampLevel,below*.9);
    b.lampMaterial.color.setScalar(autoLevel);
    // switchable lamps and room lights: follow the hour until the visitor flips them, then stay as set (fading over a moment)
    const now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-(state.litTime||now)));state.litTime=now;
    let fading=false;
    for(const sw of b.switches){
      const v=typeof HouseInteractives!=='undefined'?HouseInteractives.get(sw.id):undefined,goal=v===undefined?autoLevel:(v?1:.3);
      sw.level=sw.level===null?goal:Math.sign(goal-sw.level)*Math.min(Math.abs(goal-sw.level),4*dt)+sw.level;
      if(sw.level!==goal)fading=true;
      sw.material.color.setScalar(sw.level);
    }
    state.fading=fading;
    const warm=Math.max(l.lamps,below*.8),fill=.2*Math.min(1,l.daylight*1.5);
    b.solidMaterial.emissive.setRGB(fill+.42*warm,fill+.36*warm,fill+.27*warm);
    b.wellMaterial.color.setScalar(.2+.8*l.daylight);   // daylight bouncing down the window wells
    b.glassMaterial.opacity=.26+.2*(1-l.daylight);
    b.glassMaterial.color.set(l.daylight>.2?'#c5dde6':'#f5d9a8');
    state.lastLighting=l;
  }

  // ------------------------------------------------------------------ per-frame sync with the shared WebGL scene
  function setShell(host,hidden){
    if(state.shellHidden===hidden&&state.shellScene===host.scene)return;
    state.shellScene=host.scene;state.shellHidden=hidden;
    for(const child of host.scene.children)if(child.userData?.houseShell)child.visible=!hidden;
  }
  // Below grade the outside world (ground, trees, neighbours) would cut through the room: hide it until the visitor
  // comes back up. The egress windows look into their wells.
  function setBelowGrade(host,b,below){
    if(below){
      for(const c of host.scene.children){
        if(c===b.group||c===b.skinGroup||c.isLight||!c.visible)continue;
        c.visible=false;state.hidden.add(c);
      }
    }else if(state.hidden.size){
      for(const c of state.hidden)c.visible=true;
      state.hidden.clear();state.shellHidden=null;
    }
  }
  function ensureBadge(){
    if(state.badge)return state.badge;
    const el=document.createElement('div');
    el.id='interiorBadge';el.className='interior-badge';el.hidden=true;el.setAttribute('role','status');
    el.innerHTML='<button type="button" class="ib-head" aria-expanded="false" title="Show room details"><strong class="ib-room"></strong><span class="ib-level"></span><span class="ib-more" aria-hidden="true">i</span></button><div class="ib-detail"><span class="ib-note"></span><span class="ib-prov"></span></div>';
    // compact by default: just the room name; tap it for finishes and sources (remembered between visits)
    let open=false;try{open=localStorage.getItem('ohInteriorBadgeOpen')==='1';}catch(e){}
    const head=el.querySelector('.ib-head');
    const setOpen=v=>{open=v;el.classList.toggle('open',v);head.setAttribute('aria-expanded',String(v));head.title=v?'Hide room details':'Show room details';try{localStorage.setItem('ohInteriorBadgeOpen',v?'1':'0');}catch(e){}};
    setOpen(open);
    head.addEventListener('click',e=>{e.stopPropagation();setOpen(!open);});
    for(const t of ['pointerdown','mousedown','touchstart'])el.addEventListener(t,e=>e.stopPropagation());
    (document.getElementById('walkCrosshair')?.parentElement||document.body).appendChild(el);state.badge=el;return el;
  }
  const levelLabel={main:'First floor',upper:'Second floor',basement:'Basement'};
  // Parts of the first floor's open traced records, named as the plan names them.
  const areas=model?.areas||[],openRecord=new RegExp(model?.openRecord||'^$');
  const areaName=(level,x,y,room)=>{
    if(level!=='main'||!room)return room?.names?.[0];
    const a=areas.find(r=>rectHas(r,x,y));
    return a&&(room.names.length>1||openRecord.test(room.names[0]))?a[4]:room.names[0];
  };
  function updateBadge(room,show,level,area){
    const el=ensureBadge();
    el.hidden=!show;
    if(!show){state.badgeKey='';return;}
    const name=area||room?.names?.[0]||site.name;
    const key=level+'|'+name;
    if(key===state.badgeKey)return;
    state.badgeKey=key;
    state.area=name;
    el.querySelector('.ib-room').textContent=name;
    el.querySelector('.ib-level').textContent=levelLabel[level];
    const notes=design?.roomNotes||{},record=room?.names?.[0];
    el.querySelector('.ib-note').textContent=(level==='upper'?notes[name+' ']:level==='basement'?BD?.note(name):null)||notes[name]||notes[record]||'';
    const sheet=(model.sheets||{})[level];
    el.querySelector('.ib-prov').innerHTML=srcBadge('traced','Walls: plan '+sheet)+' '+
      (design?srcBadge('traced','Finishes, cabinets: your selections')+' '+srcBadge('illus','Furniture: proposal'):srcBadge('illus','Furniture, finishes: illustrative'));
  }
  function sync(host,T,terrain){
    if(!data||!enabled()){if(state.built)deactivate();return;}
    const player=walkView.active?walkView.point:null;
    const nearHouse=player&&near(player)&&dist(player,planToWorld(...site.center))<95;
    if(!nearHouse){if(state.active)deactivate();return;}
    // build on first approach (within the padded bounds) and rebuild when the scene was replaced
    if(!state.built||state.built.host!==host||state.built.scene!==host.scene){
      state.built?.dispose();state.hidden.clear();
      state.built=build(host,T,terrain);
    }
    const b=state.built;
    const [x,y]=worldToPlan(player);
    const z=state.z??0,level=levelOf(z);
    const inFoot=inside([x,y],outline)||(level==='upper'&&UP&&inside([x,y],UP.outline));
    // within a few feet of an exterior door counts as inside, so the doorway shows the see-through shell
    let atDoor=false;
    for(const c of extDoors){
      const dp=[(c.door.orient==='h'?(c.door.a+c.door.b)/2:c.door.line),(c.door.orient==='h'?c.door.line:(c.door.a+c.door.b)/2)];
      if(Math.hypot(x-dp[0],y-dp[1])<(c.door.kind==='overhead'?7:4))atDoor=true;
    }
    const wantInterior=inFoot||atDoor;
    b.group.visible=wantInterior;b.skinGroup.visible=wantInterior;
    state.level=wantInterior?level:'main';
    // at the basement door the stair drops below the lawn, so the ground would show through the stairwell: hold it back there too
    const bz=model.basementStairZone,atBasementStair=wantInterior&&level==='main'&&!!bz&&x>bz[0]&&x<bz[2]&&y>bz[1]&&y<bz[3];
    setBelowGrade(host,b,wantInterior&&(level==='basement'||z<-.8||atBasementStair)); // also on the basement stair, where the eye is already below the lawn
    setShell(host,wantInterior);
    state.active=wantInterior;
    const room=wantInterior?(level==='main'?(roomAt(x,y)||nearestRoom(x,y)):roomAtLevel(level,x,y)):null;
    state.room=room;
    state.sheltered=inFoot?(room?.kind==='garage'?.55:1):0;
    // the yard's grass blades would stand up through the floors (garage slab, great room, ...) or the below-grade stairwell: hold them back while the visitor is inside the footprint
    if(host.verge&&!host.verge.interiorWrapped){const update=host.verge.update;host.verge.update=(x,y,v)=>update(x,y,v&&!state.hideGrass);host.verge.interiorWrapped=true;}
    state.hideGrass=inFoot||(wantInterior&&(level==='basement'||z<-.8||atBasementStair));
    updateBadge(room,wantInterior&&inFoot,level,level==='basement'&&BD?.areaAt(x,y)||areaName(level,x,y,room));
    applyLighting(b);
    BD?.sync({b,level,near:wantInterior&&inFoot,daylight:state.lastLighting?.daylight??1});
    animateDoors(b,[x,y],z);
    if(typeof HouseInteractives!=='undefined')HouseInteractives.update({active:wantInterior&&inFoot&&!walkView.air,x,y,z:z+walkView.height,floor:z,yaw:walkView.yaw,pitch:walkView.pitch});
    return wantInterior;
  }
  function deactivate(){
    if(state.built){setBelowGrade(state.built.host,state.built,false);setShell(state.built.host,false);state.built.group.visible=false;state.built.skinGroup.visible=false;}
    BD?.leave();
    state.active=false;state.sheltered=0;state.hideGrass=false;state.shellHidden=false;state.level='main';updateBadge(null,false);
    if(typeof HouseInteractives!=='undefined')HouseInteractives.update(null);
  }
  function animateDoors(b,p,z){
    const now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-(state.time||now)));state.time=now;
    let moving=false;
    for(const rt of b.doorRuntime){
      const dc=rt.center||[0,0],d=Math.hypot(p[0]-dc[0],p[1]-dc[1]);
      const reach=rt.kind==='overhead'?9:rt.kind==='slider'?5.5:3.8;
      const want=!rt.locked&&d<reach&&Math.abs(z-rt.z)<4.5?1:0;
      // choose the swing side when the door starts to open: away from the visitor
      if(want&&rt.open<.02&&rt.kind==='door'){
        const dd=rt.door;const side=dd.orient==='h'?(p[1]-dd.line):(p[0]-dd.line);rt.sign=side>=0?-1:1;
      }
      const rate=rt.kind==='overhead'?.55:rt.kind==='slider'?.9:2.8;
      const next=rt.open+Math.sign(want-rt.open)*Math.min(Math.abs(want-rt.open),rate*dt);
      if(next!==rt.open)moving=true;
      rt.open=next;
      const e=rt.open*rt.open*(3-2*rt.open);
      if(rt.kind==='overhead'){rt.pivot.position.y=b.datum+garageZ()+e*(rt.lift-.2);continue;}
      rt.leaves.forEach((piv,i)=>{
        const base=piv.userData.baseAngle;
        if(rt.slide){
          // slide along the wall by up to a leaf width (patio door, closet bypass) or into the wall (pocket door)
          piv.rotation.y=base;
          piv.userData.slide=e*(rt.width*(rt.kind==='slider'?.92:.95));
          const along=piv.userData.dir,offX=rt.horiz?along*piv.userData.slide:0,offZ=rt.horiz?0:along*piv.userData.slide;
          if(piv.userData.px0===undefined){piv.userData.px0=piv.position.x;piv.userData.pz0=piv.position.z;}
          const o=rt.kind==='slider'?.18*e:0;
          piv.position.x=piv.userData.px0+offX+(rt.horiz?0:o);piv.position.z=piv.userData.pz0+offZ+(rt.horiz?o:0);
        }else{
          piv.rotation.y=base+rt.sign*(piv.userData.dir>0?1:-1)*e*1.75*(rt.door.hinge&&/[-]/.test(rt.door.hinge)?-1:1)*(rt.leaves.length>1&&i===1?-1:1)*(rt.door.orient==='h'?-1:1);
        }
      });
    }
    state.animating=moving;
  }
  const needsFrame=()=>state.animating===true||state.fading===true||(typeof HouseInteractives!=='undefined'&&HouseInteractives.moving());

  // ------------------------------------------------------------------ named spots (check mode, tests): [x, y, z, look x, look y]
  // The model's spots name a level instead of a height; resolve to heights here.
  const spotZ={main:()=>0,upper:()=>SECOND,basement:()=>BASE_Z,garage:()=>garageZ()};
  const spots=model?.spots||{};
  function goTo(name){
    if(name.startsWith('basement-')&&BD)return typeof walkView!=='undefined'&&BD.view(name.slice(9));   // basement-overview, -couch, ...
    const s=spots[name];if(!s||typeof walkView==='undefined')return false;
    BD?.leave();
    const [x,y,level,lx,ly]=s;
    return standAt(x,y,level,lx,ly,s[5]);
  }
  function standAt(x,y,level,lx,ly,pitch){
    const z=spotZ[level]();
    state.z=z;
    const point=planToWorld(x,y);
    walkView.point=point;walkView.air=null;
    walkView.yaw=Math.atan2(lx-x,ly-y);walkView.pitch=pitch??.04;
    walkView.ground=walkFloor(point);
    return true;
  }

  // Current room name for the visitor (also used by the test page).
  const roomNameAt=point=>{if(!data)return null;const [x,y]=worldToPlan(point);const r=roomAtLevel(levelOf(state.z??0),x,y);return r?r.names.join(' + '):null;};

  return {data,levels,enabled,near,canWalk,floorAt,sync,needsFrame,planToWorld,worldToPlan,roomNameAt,roomAt:(x,y)=>data?roomAt(x,y):null,
    roomAtLevel,surfaces,houseDatum,planBlocked,spots,goTo,standAt,refreshSolids:()=>{solids=null;},sheltered:()=>state.sheltered||0,
    solidsAt:(x,y,z=0)=>{prepareCollision();return solids.filter(s=>s[4]<z+5.5&&s[5]>z+.5&&distToRect(s,x,y)<RADIUS);},
    state:()=>({built:!!state.built,active:state.active,shellHidden:state.shellHidden,level:state.level,z:state.z,room:state.area??state.room?.names?.[0]??null,
      lighting:state.lastLighting??null,triangles:state.built?.triangles??0}),
    setLighting:v=>{state.lighting=v;},lighting,setZ:z=>{state.z=z;},
    doors:()=>state.built?state.built.doorRuntime:[],
    extDoorSpans:()=>extDoors.map(c=>({id:c.door.id,u0:c.u0,u1:c.u1,edge:c.frame.key}))};
  }
  // HouseInterior is the instance for Lot 251; create() makes another from any registered (or test) model package.
  const instance=create(typeof InteriorRegistry!=='undefined'?InteriorRegistry.forLot(251):null);
  instance.create=create;
  return instance;
})();
