/* Olde Highlander Explorer: house-interior.js. Loaded in order by index.html; classic script sharing global scope.
   Walkable interior of the Lot 251 house (Birchwood). Data: data/interior-birchwood.js, traced from the builder's
   floor plan by scripts/build_interior_data.py. Everything is drawn into the shared WebGL scene only when the visitor
   is near the house, and the exterior shell is swapped for a see-through one (real windows and doors) while inside.

   Provenance (also shown in the app): walls, rooms, doors traced from the plan; stairs and ceilings estimated;
   furniture, fixtures and finishes illustrative.

   Hooks for the day-night system (see README "Interior"):
     window.houseInteriorLighting = hour => ({lamps:0..1, daylight:0..1})   // replace to drive interior lamps and window light
     neighborhoodHour() is used when it is not set (it follows window.neighborhoodHourSource).
     HouseInterior.setLighting({lamps, daylight})                           // direct override; null returns to the hour curve */
'use strict';
const HouseInterior=(()=>{
  const data=typeof OH_INTERIORS!=='undefined'?OH_INTERIORS.Birchwood:null;
  const FT=1,tau=Math.PI*2;
  const colors={
    plaster:'#e6e1d6',plasterDark:'#d9d3c6',trim:'#f2eee6',siding:'#867766',stone:'#d3cab9',foundation:'#a49d90',
    carpet:'#a69e91',lvt:'#b59d80',laminate:'#a98e6f',concrete:'#9b9b97',threshold:'#8d7d6a',ceiling:'#f1eee8',
    door:'#c9bca6',doorOuter:'#865439',garageDoor:'#624832',stairs:'#b89a72',stairsSide:'#e4ded2',rail:'#4a4540'
  };
  const state={built:null,active:false,shellHidden:false,lighting:null,room:null,badge:null,rooms:null,doorRuntime:[],time:0};
  // The level the visitor is on (feet above the first floor): picks the stair surface or the floor beneath it.
  const level={z:0};
  const STEP=1.5;

  // ------------------------------------------------------------------ registration with the app's geometry
  const outline=data?data.outline:[];
  const originOf=()=>[G.house[16][0],G.house[0][1]];   // plan (0,0): north-west corner of the first-floor bounding box
  const planToWorld=(x,y)=>{const o=originOf();return [o[0]+x,o[1]+y];};
  const worldToPlan=p=>{const o=originOf();return [p[0]-o[0],p[1]-o[1]];};
  const enabled=()=>!!data&&typeof THREE!=='undefined'&&layers.house&&$('graphics').value!=='classic'&&!gpuFailed;
  const inside=(pt,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;};
  const rectHas=(r,x,y)=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3];
  const distToRect=(r,x,y)=>Math.hypot(Math.max(r[0]-x,0,x-r[2]),Math.max(r[1]-y,0,y-r[3]));

  // ------------------------------------------------------------------ plan model helpers
  // Exterior wall bands along the outline, with the exterior doors cut out (windows stay solid).
  function edgeFrames(){
    const n=outline.length,frames=[];
    for(let i=0;i<n;i++){
      const a=outline[i],b=outline[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const e=[(b[0]-a[0])/L,(b[1]-a[1])/L];
      frames.push({i,key:i+','+((i+1)%n),a,b,L,e,inward:[-e[1],e[0]]});
    }
    return frames;
  }
  const frames=data?edgeFrames():[];
  const extDoors=data?data.doors.filter(d=>d.ext).map(d=>{
    // find the outline edge this door sits in and its distance range along that edge
    const horiz=d.orient==='h',mid=(d.a+d.b)/2;
    const f=frames.find(f=>{
      const fh=Math.abs(f.e[1])<.01;if(fh!==horiz)return false;
      const line=horiz?f.a[1]:f.a[0];
      if(Math.abs(line-(d.line+(horiz?(f.inward[1]):(f.inward[0]))*-.25))>.7)return false;
      const lo=horiz?Math.min(f.a[0],f.b[0]):Math.min(f.a[1],f.b[1]),hi=horiz?Math.max(f.a[0],f.b[0]):Math.max(f.a[1],f.b[1]);
      return mid>=lo-.01&&mid<=hi+.01;
    });
    if(!f)return null;
    const p0=horiz?d.a:d.a,p1=d.b,start=horiz?f.a[0]:f.a[1],dir=horiz?f.e[0]:f.e[1];
    const u0=Math.min((p0-start)*dir,(p1-start)*dir),u1=Math.max((p0-start)*dir,(p1-start)*dir);
    return {door:d,frame:f,u0,u1};
  }).filter(Boolean):[];

  function extWallRects(){
    // collision rectangles for the outer walls, minus exterior door spans
    const rects=[];const t=data.extT;
    for(const f of frames){
      const cuts=extDoors.filter(c=>c.frame===f).map(c=>[c.u0,c.u1]).sort((p,q)=>p[0]-q[0]);
      const spans=[];let at=0;
      for(const [u0,u1] of cuts){if(u0>at)spans.push([at,u0]);at=Math.max(at,u1);}
      if(at<f.L)spans.push([at,f.L]);
      for(const [u0,u1] of spans){
        const pa=[f.a[0]+f.e[0]*u0,f.a[1]+f.e[1]*u0],pb=[f.a[0]+f.e[0]*u1,f.a[1]+f.e[1]*u1];
        const qa=[pa[0]+f.inward[0]*t,pa[1]+f.inward[1]*t],qb=[pb[0]+f.inward[0]*t,pb[1]+f.inward[1]*t];
        rects.push([Math.min(pa[0],pb[0],qa[0],qb[0]),Math.min(pa[1],pb[1],qa[1],qb[1]),Math.max(pa[0],pb[0],qa[0],qb[0]),Math.max(pa[1],pb[1],qa[1],qb[1])]);
      }
    }
    return rects;
  }

  // ------------------------------------------------------------------ collision and floor height
  let solids=null,solidBuckets=null,levelRooms=null;
  const BUCKET=4,RADIUS=.62;
  // Solids are [x0,y0,x1,y1,zmin,zmax]: a solid blocks only a visitor whose level (feet above the first floor) is in range.
  const ALL=[-9,99];
  function prepareCollision(){
    if(solids||!data)return;
    solids=[...data.walls.map(w=>[w[0],w[1],w[2],w[3],...ALL]),...extWallRects().map(r=>[...r,...ALL])];
    const s=data.stairs,top=s.topLanding,g=s.gate,open=topLandingOpenEnd();
    // up on the top landing: the gate on its west edge and guards along its open sides
    solids.push([g.x-.1,g.y0-.2,g.x+.35,g.y1+.2,7,99]);
    solids.push([top.x0-.1,top.y0-.25,open,top.y0+.05,7,99],[top.x0-.1,top.y1-.05,open,top.y1+.25,7,99]);
    // down on the floor: the posts under the landing and the closed basement door (the landing passes over it)
    for(const y of [top.y0,top.y1-.35])solids.push([top.x0,y,top.x0+.35,y+.35,-9,9]);
    const bd=data.doors.find(d=>d.locked);if(bd)solids.push([bd.line-.2,bd.a,bd.line+.2,bd.b,-9,4]);
    // the fixed half of the patio slider
    for(const d of data.doors)if(d.kind==='slider'){const f=sliderFixedSpan(d);solids.push(d.orient==='h'?[f[0],d.line-.2,f[1],d.line+.2,...ALL]:[d.line-.2,f[0],d.line+.2,f[1],...ALL]);}
    // large furniture blocks the way (rugs do not); thin parts marked 'solid' (shower glass) do too
    for(const item of data.furniture)for(const [x,y,z,w,d,h,c,flag] of item.parts)
      if(h>1.2&&(w*d>1.2||/solid/.test(flag||'')))solids.push([x,y,x+w,y+d,-9,6]);
    for(const r of fixtureSolids())solids.push(r);
    solidBuckets=new Map();
    solids.forEach((r,i)=>{
      for(let bx=Math.floor((r[0]-RADIUS)/BUCKET);bx<=Math.floor((r[2]+RADIUS)/BUCKET);bx++)
        for(let by=Math.floor((r[1]-RADIUS)/BUCKET);by<=Math.floor((r[3]+RADIUS)/BUCKET);by++){
          const k=bx+','+by;if(!solidBuckets.has(k))solidBuckets.set(k,[]);solidBuckets.get(k).push(i);
        }
    });
    levelRooms=data.rooms;
  }
  const bounds=()=>{const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);return [Math.min(...xs)-5,Math.min(...ys)-5,Math.max(...xs)+5,Math.max(...ys)+5];};
  // True when a world point is close enough to the house for the interior rules to apply.
  const near=p=>{if(!data)return false;const q=worldToPlan(p),b=bounds();return rectHas(b,q[0],q[1]);};
  function planBlocked(x,y,z=0){
    prepareCollision();
    const list=solidBuckets.get(Math.floor(x/BUCKET)+','+Math.floor(y/BUCKET));
    if(!list)return false;
    for(const i of list){const r=solids[i];if(z>=r[4]&&z<=r[5]&&distToRect(r,x,y)<RADIUS)return true;}
    return false;
  }
  // World-point collision for the interior. Null means "not mine": the caller keeps its own rules.
  function canWalk(point){
    if(!enabled()||!near(point))return null;
    const [x,y]=worldToPlan(point);
    return !planBlocked(x,y,levelAt(x,y));
  }
  // The landing's open edge runs from its west end to the stair-hall wall.
  const topLandingOpenEnd=()=>50.875;
  // Fixed half of a sliding door: the half away from the moving leaf's resting place.
  const sliderFixedSpan=d=>{const m=(d.a+d.b)/2;return d.hinge&&/^[xy]1/.test(d.hinge)?[d.a,m]:[m,d.b];};
  // Collision for fixtures drawn in code (shower glass).
  const fixtureSolids=()=>[[18.6,21.75,18.78,24.2,...ALL]];
  const rampRoom=(x,y)=>{
    const s=data.stairs,A=s.flightA,B=s.flightB,L=s.landing;
    if(rectHas([A.x0,A.y0,A.x1,A.y1],x,y)){const t=(x-A.x0)/(A.x1-A.x0);return A.z0+(A.z1-A.z0)*t;}
    if(rectHas([L.x0,L.y0,L.x1,L.y1],x,y))return L.z;
    if(rectHas([B.x0,B.y0,B.x1,B.y1],x,y)){const t=(B.x1-x)/(B.x1-B.x0);return B.z1+(B.z0-B.z1)*t;}
    return null;
  };
  // Stair surfaces under a plan point besides the floor: a flight, the half landing or the top landing.
  function stairSurfaces(x,y){
    const out=[],r=rampRoom(x,y),top=data.stairs.topLanding;
    if(r!=null)out.push(r);
    if(rectHas([top.x0,top.y0,top.x1,top.y1],x,y))out.push(top.z);
    return out;
  }
  // Height of the walking surface at a plan point, for a visitor now at level `from`: a stair surface within a
  // step of it, else the floor. So the floor under the top landing and the landing above it are both walkable.
  function levelAt(x,y,from=level.z){
    let best=null;
    for(const z of stairSurfaces(x,y))if(Math.abs(z-from)<=STEP&&(best==null||Math.abs(z-from)<Math.abs(best-from)))best=z;
    if(best!=null)return best;
    const room=roomAt(x,y)||nearestRoom(x,y);
    return room?.floorZ??0;
  }
  function roomAt(x,y){
    for(const room of data.rooms)for(const r of room.rects)if(rectHas(r,x,y))return room;
    return null;
  }
  // Absolute ground height (what walkFloor returns) when the point is inside or at a door; null otherwise.
  function floorAt(point){
    if(!enabled()||!near(point))return null;
    const [x,y]=worldToPlan(point);
    const datum=houseDatum();if(datum==null)return null;
    // inside the footprint: the floor, or the stair surface the visitor is on
    if(roomAt(x,y)||stairSurfaces(x,y).length||inside([x,y],outline)){
      const z=levelAt(x,y);
      if(walkView.active&&point[0]===walkView.point[0]&&point[1]===walkView.point[1])level.z=z;
      return datum+z;
    }
    // just outside an exterior door: blend from the ground up to the sill
    let best=null;
    for(const c of extDoors){
      const f=c.frame,mid=(c.u0+c.u1)/2;
      const p=[f.a[0]+f.e[0]*mid,f.a[1]+f.e[1]*mid];
      const out=[-f.inward[0],-f.inward[1]];
      const dx=x-p[0],dy=y-p[1],along=dx*out[0]+dy*out[1],across=Math.abs(dx*f.e[0]+dy*f.e[1]);
      if(along>-.01&&along<3&&across<(c.u1-c.u0)/2+.3){
        const t=1-along/3,sill=datum+(c.door.id.startsWith('overhead')?GARAGE_FLOOR():0);
        const ground=walkTerrain(point),h=ground+(sill-ground)*t*t*(3-2*t);
        best=best==null?h:Math.max(best,h);
      }
    }
    return best;
  }
  const GARAGE_FLOOR=()=>data.garageFloor;
  function nearestRoom(x,y){
    let best=null,bd=Infinity;
    for(const room of data.rooms)for(const r of room.rects){const d=distToRect(r,x,y);if(d<bd){bd=d;best=room;}}
    return best;
  }
  let datumCache=null;
  function houseDatum(terrain=walkTerrain){
    if(!data)return null;
    const key=G.house[0].join()+(layers.terrain?'t':'f')+(routeLook.detail?'d':'n');
    if(datumCache?.key===key)return datumCache.value;
    const garage=G.garage,ring=[...G.house.slice(0,12),garage[1],G.house.at(-1),...garage];
    const value=Math.max(...ring.map(p=>terrain(p)))+.08;
    datumCache={key,value};return value;
  }

  // ------------------------------------------------------------------ interior shader
  /* One patch on the interior's Lambert material:
     - lamp light: at night the rooms are lit by their lamps, added as a fill in proportion to each surface's own
       colour (floors a little brighter than walls, ceilings a little darker), so colours and contrast stay readable.
       An emissive colour would add the same glow to every surface and flatten the room to one colour.
     - finishes: plank seams and grain on laminate and LVT, a fine nap on carpet, a mottle and control joints on
       the garage slab, grout on shower tile (vertex attribute 'finish', see FINISH).
     - the weather patch's snow cover and wet sheen (world-env3d.js) stay outdoors. */
  const fill={value:null};
  function interiorShader(material){
    fill.value=new THREE.Color(0,0,0);
    material.onBeforeCompile=shader=>{
      shader.uniforms.interiorFill=fill;
      shader.vertexShader='attribute float finish;\nvarying float vFinish;\nvarying vec3 vRoomPos;\n'+
        shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n  vFinish=finish;\n  vRoomPos=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader=`uniform vec3 interiorFill;
varying float vFinish;
varying vec3 vRoomPos;
float iHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float iNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(iHash(i),iHash(i+vec2(1.,0.)),f.x),mix(iHash(i+vec2(0.,1.)),iHash(i+1.),f.x),f.y);}
float iSeam(float u,float width,float line){float e=min(fract(u),1.-fract(u))*width;return mix(.8,1.,smoothstep(line*.4,line,e));}
float iPlanks(vec2 p,float width,float len){
  float row=floor(p.y/width),off=iHash(vec2(row,7.))*len,u=(p.x+off)/len,plank=iHash(vec2(row,floor(u)));
  float grain=iNoise(vec2(p.x*1.6,p.y*22.)+plank*31.);
  return (.93+.13*plank+.07*(grain-.5))*iSeam(p.y/width,width,.03)*iSeam(u,len,.03);
}
float interiorFinish(){
  vec2 p=vRoomPos.xz;
  if(vFinish<.5)return 1.;
  if(vFinish<1.5)return iPlanks(p,.42,4.);
  if(vFinish<2.5)return iPlanks(p.yx,.6,4.);
  if(vFinish<3.5)return .97+.08*(iNoise(p*13.)-.5)+.06*(iHash(floor(p*48.))-.5);
  if(vFinish<4.5)return (.97+.13*(iNoise(p*.7)-.5)+.05*(iNoise(p*8.)-.5))*iSeam(p.x/10.,10.,.05)*iSeam(p.y/10.,10.,.05);
  vec2 t=vec2(vRoomPos.x+vRoomPos.z,vRoomPos.y);
  return (.98+.04*iHash(floor(t/vec2(1.,.5))))*iSeam(t.x,1.,.02)*iSeam(t.y/.5,.5,.02);
}
`+shader.fragmentShader
        .replace('if(envA.x>.003||envA.y>.003){','if(false){')
        .replace('#include <color_fragment>','#include <color_fragment>\n  diffuseColor.rgb*=interiorFinish();')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  vec3 interiorUp=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
  totalEmissiveRadiance+=diffuseColor.rgb*interiorFill*(.82+.18*dot(normal,interiorUp));`);
    };
    material.customProgramCacheKey=()=>'houseInterior';
    return material;
  }

  // ------------------------------------------------------------------ geometry batches
  // Surface finishes, drawn as a light procedural pattern by the interior shader (see interiorShader).
  const FINISH={plain:0,laminate:1,lvt:2,carpet:3,concrete:4,tile:5};
  class Batch{
    constructor(){this.pos=[];this.nor=[];this.col=[];this.fin=[];this.finish=0;}
    // quad from four world points (THREE space); colour is a THREE.Color
    quad(a,b,c,d,color,finish=this.finish){
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
      let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const l=Math.hypot(...n)||1;n=n.map(q=>q/l);
      for(const p of [a,b,c,a,c,d]){this.pos.push(...p);this.nor.push(...n);this.col.push(color.r,color.g,color.b);this.fin.push(finish);}
    }
    mesh(T,material){
      if(!this.pos.length)return null;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3));
      g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
      g.setAttribute('finish',new T.Float32BufferAttribute(this.fin,1));
      g.computeBoundingSphere();
      return new T.Mesh(g,material);
    }
  }
  function build(host,T,terrain){
    const datum=houseDatum(terrain),[ox,oy]=originOf();
    const col=name=>new T.Color(colors[name]||name);
    // plan (x,y,z) -> THREE (east, up, south)
    const P=(x,y,z)=>[ox+x,datum+z,oy+y];
    const solid=new Batch(),skin=new Batch(),glass=new Batch(),lamps=new Batch(),decor=new Batch();
    const materials={
      solid:interiorShader(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})),
      glass:new T.MeshStandardMaterial({color:'#bcd5de',transparent:true,opacity:.26,roughness:.08,metalness:.1,depthWrite:false,side:T.DoubleSide}),
      lamp:Object.assign(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),{defines:{ENV_EXEMPT:''}}) // not dimmed at night (world-env3d.js)
    };
    const group=new T.Group(),skinGroup=new T.Group();
    group.name='houseInterior';skinGroup.name='houseInteriorSkin';
    // axis-aligned box in plan space; side colours may differ (west,east,north,south,bottom,top)
    function box(batch,x0,y0,z0,x1,y1,z1,c){
      const C=typeof c==='string'?{all:col(c)}:c.isColor?{all:c}:c;
      const side=k=>C[k]||C.sides||C.all;
      const q=(a,b,c2,d,k)=>batch.quad(P(...a),P(...b),P(...c2),P(...d),side(k));
      q([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],'w');
      q([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],'e');
      q([x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0],'n');
      q([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],'s');
      q([x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],'t');
      q([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],'b');
    }
    // round, flat, facing down (a ceiling fitting): a fan of triangles
    const disc=(batch,cx,cy,z,r,c,n=16)=>{
      const p0=P(cx,cy,z);
      for(let k=0;k<n;k++){const a0=k/n*tau,a1=(k+1)/n*tau,p2=P(cx+r*Math.cos(a1),cy+r*Math.sin(a1),z);
        batch.quad(p0,P(cx+r*Math.cos(a0),cy+r*Math.sin(a0),z),p2,p2,c);}
    };
    const flat=(batch,x0,y0,x1,y1,z,c,up=true)=>{
      const a=P(x0,y0,z),b=P(x1,y0,z),c2=P(x1,y1,z),d=P(x0,y1,z);
      if(up)batch.quad(a,d,c2,b,col(c));else batch.quad(a,b,c2,d,col(c));
    };

    // --- floors and ceilings per room (traced outlines; finishes from the plan's room schedule, colours illustrative)
    const ceilAt=(x,y)=>{for(const z of data.ceilZones)if(x>=z[0]&&x<=z[2]&&y>=z[1]&&y<=z[3])return z[4];return data.ceiling;};
    const cath=data.cathedral.box,hall=[26.1,9.7,29.8,13.4];
    const cathZ=y=>data.ceiling+Math.min(y-cath[1],cath[3]-y)/3;
    function clip(r,z){ // split rect r by rect z -> {in:rect|null, out:[rects]}
      const ix0=Math.max(r[0],z[0]),iy0=Math.max(r[1],z[1]),ix1=Math.min(r[2],z[2]),iy1=Math.min(r[3],z[3]);
      if(ix0>=ix1||iy0>=iy1)return {in:null,out:[r]};
      const out=[];
      if(r[1]<iy0)out.push([r[0],r[1],r[2],iy0]);
      if(r[3]>iy1)out.push([r[0],iy1,r[2],r[3]]);
      if(r[0]<ix0)out.push([r[0],iy0,ix0,iy1]);
      if(r[2]>ix1)out.push([ix1,iy0,r[2],iy1]);
      return {in:[ix0,iy0,ix1,iy1],out};
    }
    function ceilingPiece(r,z){flat(solid,r[0],r[1],r[2],r[3],z,'ceiling',false);}
    for(const room of data.rooms){
      const fz=room.floorZ??0,floor=colors[room.mat]?room.mat:'lvt';
      for(const r of room.rects){
        solid.finish=FINISH[floor]||0;
        flat(solid,r[0],r[1],r[2],r[3],fz+.01,floor);
        solid.finish=0;
        // ceilings: split by the tall zones and the cathedral box
        let pieces=[r],tall=[];
        for(const z of data.ceilZones){
          const next=[];
          for(const p of pieces){const c=clip(p,z);if(c.in)tall.push([c.in,z[4]]);next.push(...c.out);}
          pieces=next;
        }
        for(const [t,z] of tall)ceilingPiece(t,z);
        for(const p of pieces){
          const c1=clip(p,cath);
          const rest=[];
          if(c1.in){
            const c2=clip(c1.in,hall);
            const sloped=c2.out;
            if(c2.in)ceilingPiece(c2.in,data.ceiling);
            for(const s of sloped){
              const ridge=(cath[1]+cath[3])/2,parts=s[1]<ridge&&s[3]>ridge?[[s[0],s[1],s[2],ridge],[s[0],ridge,s[2],s[3]]]:[s];
              for(const q of parts){
                const za=cathZ(q[1]),zb=cathZ(q[3]);
                const a=P(q[0],q[1],za),b=P(q[2],q[1],za),c3=P(q[2],q[3],zb),d=P(q[0],q[3],zb);
                solid.quad(a,b,c3,d,col('ceiling'));
              }
            }
          }
          for(const q of c1.out)ceilingPiece(q,ceilAt((q[0]+q[2])/2,(q[1]+q[3])/2));
        }
      }
    }
    // --- a continuous floor under the room floors: the traced outlines stop at wall faces, and the slots between would
    // show the lawn below. Same grid as the ceiling below, with the garage's edges added.
    {
      const garage=data.rooms.find(r=>r.kind==='garage'),xs=new Set(),ys=new Set();
      for(const [x,y] of outline){xs.add(x);ys.add(y);}
      for(const q of garage.rects){xs.add(q[0]);xs.add(q[2]);ys.add(q[1]);ys.add(q[3]);}
      const X=[...xs].sort((p,q)=>p-q),Y=[...ys].sort((p,q)=>p-q);
      for(let i=0;i<X.length-1;i++)for(let j=0;j<Y.length-1;j++){
        const cx=(X[i]+X[i+1])/2,cy=(Y[j]+Y[j+1])/2;
        if(!inside([cx,cy],outline))continue;
        const inGarage=garage.rects.some(q=>rectHas(q,cx,cy)),room=inGarage?garage:roomAt(cx,cy)||nearestRoom(cx,cy);
        flat(solid,X[i],Y[j],X[i+1],Y[j+1],(inGarage?data.garageFloor:0)-.02,colors[room?.mat]?room.mat:'lvt');
      }
    }
    // --- a continuous ceiling over the whole footprint, just above the room ceilings. The traced room outlines stop at
    // wall faces and leave slivers, and the roof is hidden while inside, so without it the sky shows through.
    // Where the ceiling height steps (9 ft rooms beside the two-storey great room and foyer) a bulkhead closes the gap.
    {
      const xs=new Set(),ys=new Set();
      for(const [x,y] of outline){xs.add(x);ys.add(y);}
      for(const z of data.ceilZones){xs.add(z[0]);xs.add(z[2]);ys.add(z[1]);ys.add(z[3]);}
      xs.add(cath[0]);xs.add(cath[2]);ys.add(cath[1]);ys.add(cath[3]);
      const X=[...xs].sort((p,q)=>p-q),Y=[...ys].sort((p,q)=>p-q);
      const cell=(i,j)=>{
        if(i<0||j<0||i>=X.length-1||j>=Y.length-1)return null;
        const cx=(X[i]+X[i+1])/2,cy=(Y[j]+Y[j+1])/2;
        if(!inside([cx,cy],outline))return null;
        if(rectHas(cath,cx,cy))return {cath:true,z:cath[3]-cath[1]>0?data.ceiling+(cath[3]-cath[1])/6:data.ceiling};
        return {z:ceilAt(cx,cy)};
      };
      for(let i=0;i<X.length-1;i++)for(let j=0;j<Y.length-1;j++){
        const c=cell(i,j);if(!c)continue;
        // over the cathedral bedroom a flat lid above its ridge; elsewhere a layer 0.03 ft above the room ceiling
        ceilingPiece([X[i],Y[j],X[i+1],Y[j+1]],c.cath?c.z+.05:c.z+.03);
        for(const [ni,nj,vertical] of [[i+1,j,true],[i,j+1,false]]){
          const n=cell(ni,nj);if(!n||Math.abs(n.z-c.z)<.01)continue;
          const z0=Math.min(c.z,n.z),z1=Math.max(c.z,n.z)+.05,pl=()=>col('plaster');
          if(vertical){const x=X[i+1];solid.quad(P(x,Y[j],z0),P(x,Y[j+1],z0),P(x,Y[j+1],z1),P(x,Y[j],z1),pl());}
          else{const y=Y[j+1];solid.quad(P(X[i],y,z0),P(X[i+1],y,z0),P(X[i+1],y,z1),P(X[i],y,z1),pl());}
        }
      }
    }
    // door thresholds
    for(const d of data.doors){
      const th=d.ext?.2:d.t,fz=d.id.startsWith('overhead')||d.id==='garage-service'?data.garageFloor:0;
      if(d.orient==='h')flat(solid,d.a,d.line-th/2-(d.ext?.25:0),d.b,d.line+th/2+(d.ext?.25:0),(d.id==='garage-house'?0:fz)+.012,'threshold');
      else flat(solid,d.line-th/2-(d.ext?.25:0),d.a,d.line+th/2+(d.ext?.25:0),d.b,fz+.012,'threshold');
    }

    // --- interior walls
    const cathWall=r=>r[0]<cath[2]&&r[2]>cath[0]&&r[1]<cath[3]&&r[3]>cath[1];
    const wallColors={all:col('plaster'),t:col('plasterDark'),b:col('plasterDark')};
    for(const w of data.walls){
      const h=cathWall(w)?data.ceiling+(cath[3]-cath[1])/6:w[4];
      box(solid,w[0],w[1],data.garageFloor,w[2],w[3],h,wallColors);
    }
    // headers over doorways in interior walls
    for(const d of data.doors){
      if(d.ext)continue;
      const wallH=9.0,x0=d.orient==='h'?d.a:d.line-d.t/2,x1=d.orient==='h'?d.b:d.line+d.t/2,y0=d.orient==='h'?d.line-d.t/2:d.a,y1=d.orient==='h'?d.line+d.t/2:d.b;
      box(solid,x0,y0,d.h,x1,y1,wallH,wallColors);
    }

    // --- exterior skin (shown only while the visitor is inside; the plan-accurate shell's own walls are hidden then)
    const winTable=(typeof exterior3D!=='undefined'?exterior3D.openings:{});
    const tNorth=data.extT;
    for(const f of frames){
      const high=Math.min(f.a[1],f.b[1])<data.upperBreak-.001;
      // full height where a two-storey room lies behind the wall (the foyer's front wall, under the upper break)
      const mid=[(f.a[0]+f.b[0])/2+f.inward[0],(f.a[1]+f.b[1])/2+f.inward[1]];
      const tallBehind=data.ceilZones.some(z=>z[4]>data.ceiling+1&&rectHas(z,mid[0],mid[1]));
      const H=high||tallBehind?data.extHigh:data.extLow;
      const wins=(winTable[f.key]||[]).map(([u,z,w,h,panes,type])=>({u0:u,u1:Math.min(u+w,f.L-.1),z0:z,z1:z+h,panes,type}));
      const doors=extDoors.filter(c=>c.frame===f).map(c=>({u0:c.u0,u1:c.u1,z0:0,z1:c.door.h,door:c.door}));
      const cuts=[...wins,...doors];
      const faceSouth=f.inward[1]<-.9; // wall faces south (outer normal = -inward): front of the house
      const breaks=new Set([0,f.L]);
      cuts.forEach(c=>{breaks.add(c.u0);breaks.add(c.u1);});
      const us=[...breaks].filter(u=>u>=0&&u<=f.L).sort((p,q)=>p-q);
      const wallBox=(u0,u1,z0,z1,outerColor,reveal=false)=>{
        if(u1-u0<.005||z1-z0<.005)return;
        // wall-space box -> eight corner points -> six quads
        const A=(u,t,z)=>P(f.a[0]+f.e[0]*u+f.inward[0]*t,f.a[1]+f.e[1]*u+f.inward[1]*t,z);
        const q=(a,b,c,d,color,target=solid)=>target.quad(a,b,c,d,color);
        const inner=col('plaster'),trim=col('trim'),outer=outerColor;
        skin.quad(A(u0,0,z0),A(u1,0,z0),A(u1,0,z1),A(u0,0,z1),outer);
        skin.quad(A(u0,tNorth,z0),A(u0,tNorth,z1),A(u1,tNorth,z1),A(u1,tNorth,z0),inner);
        skin.quad(A(u0,0,z1),A(u1,0,z1),A(u1,tNorth,z1),A(u0,tNorth,z1),trim);
        skin.quad(A(u0,0,z0),A(u0,tNorth,z0),A(u1,tNorth,z0),A(u1,0,z0),trim);
        skin.quad(A(u0,0,z0),A(u0,0,z1),A(u0,tNorth,z1),A(u0,tNorth,z0),trim);
        skin.quad(A(u1,0,z0),A(u1,tNorth,z0),A(u1,tNorth,z1),A(u1,0,z1),trim);
      };
      for(let k=0;k<us.length-1;k++){
        const u0=us[k],u1=us[k+1],mid=(u0+u1)/2;
        const covering=cuts.filter(c=>c.u0<=mid&&c.u1>=mid).sort((p,q)=>p.z0-q.z0);
        let z=0;
        const bands=[];
        for(const c of covering){if(c.z0>z)bands.push([z,c.z0]);z=Math.max(z,c.z1);}
        if(z<H)bands.push([z,H]);
        for(const [z0,z1] of bands){
          // siding above the low stone belt on the front; the belt is stone
          if(faceSouth&&z0<2.05){
            wallBox(u0,u1,z0,Math.min(z1,2.05),col('stone'));
            if(z1>2.05)wallBox(u0,u1,2.05,z1,col('siding'));
          }else wallBox(u0,u1,z0,z1,col('siding'));
        }
      }
      // foundation band so the wall meets the ground on a sloping lot
      wallBox(0,f.L,-3,0,col('foundation'));
      // window glass and sashes
      for(const w of wins){
        const A=(u,t,z)=>P(f.a[0]+f.e[0]*u+f.inward[0]*t,f.a[1]+f.e[1]*u+f.inward[1]*t,z);
        const t=tNorth/2;
        glass.quad(A(w.u0,t,w.z0),A(w.u1,t,w.z0),A(w.u1,t,w.z1),A(w.u0,t,w.z1),col('#ffffff'));
        const bar=(u0,z0,u1,z1)=>skin.quad(A(u0,t+.02,z0),A(u1,t+.02,z0),A(u1,t+.02,z1),A(u0,t+.02,z1),col('trim'));
        bar(w.u0,w.z0,w.u1,w.z0+.12);bar(w.u0,w.z1-.12,w.u1,w.z1);bar(w.u0,w.z0,w.u0+.12,w.z1);bar(w.u1-.12,w.z0,w.u1,w.z1);
        const n=Math.max(1,w.panes||1);
        for(let j=1;j<n;j++){const u=w.u0+(w.u1-w.u0)*j/n;bar(u-.04,w.z0,u+.04,w.z1);}
        if(w.type==='front'||w.type==='rear')bar(w.u0,w.z0+(w.z1-w.z0)*.5-.04,w.u1,w.z0+(w.z1-w.z0)*.5+.04);
        // sill
        skin.quad(A(w.u0-.1,-.12,w.z0-.06),A(w.u1+.1,-.12,w.z0-.06),A(w.u1+.1,tNorth,w.z0-.06),A(w.u0-.1,tNorth,w.z0-.06),col('trim'));
        state.windows=(state.windows||0)+1;
      }
    }

    // --- doors: leaves with hinge pivots, animated by distance (see update)
    const doorRuntime=[];
    function leafMesh(width,height,t,color,panels=true){
      const b=new Batch();
      const C=col(color);
      const A=(x,y,z)=>[x,z,y];
      // leaf in local space: x along the width from the hinge, y thickness, z up (THREE: x,z,y order)
      const bx=(x0,y0,z0,x1,y1,z1,c)=>{
        b.quad(A(x0,y0,z0),A(x1,y0,z0),A(x1,y0,z1),A(x0,y0,z1),c);b.quad(A(x0,y1,z0),A(x0,y1,z1),A(x1,y1,z1),A(x1,y1,z0),c);
        b.quad(A(x0,y0,z1),A(x1,y0,z1),A(x1,y1,z1),A(x0,y1,z1),c);b.quad(A(x0,y0,z0),A(x0,y1,z0),A(x1,y1,z0),A(x1,y0,z0),c);
        b.quad(A(x0,y0,z0),A(x0,y0,z1),A(x0,y1,z1),A(x0,y1,z0),c);b.quad(A(x1,y0,z0),A(x1,y1,z0),A(x1,y1,z1),A(x1,y0,z1),c);
      };
      bx(0,-t/2,0,width,t/2,height,C);
      if(panels){const p=col('#b6a88f');bx(width*.14,-t/2-.01,height*.08,width*.86,t/2+.01,height*.46,p);bx(width*.14,-t/2-.01,height*.54,width*.86,t/2+.01,height*.92,p);}
      return b;
    }
    // a sliding glass door leaf: a narrow frame around a pane of glass
    function glassLeaf(width,height,t){
      const frame=new Batch(),pane=new Batch(),C=col('trim');
      const A=(x,y,z)=>[x,z,y];
      const bx=(x0,z0,x1,z1)=>{
        const y0=-t/2,y1=t/2;
        frame.quad(A(x0,y0,z0),A(x1,y0,z0),A(x1,y0,z1),A(x0,y0,z1),C);frame.quad(A(x0,y1,z0),A(x0,y1,z1),A(x1,y1,z1),A(x1,y1,z0),C);
        frame.quad(A(x0,y0,z1),A(x1,y0,z1),A(x1,y1,z1),A(x0,y1,z1),C);frame.quad(A(x0,y0,z0),A(x0,y1,z0),A(x1,y1,z0),A(x1,y0,z0),C);
        frame.quad(A(x0,y0,z0),A(x0,y0,z1),A(x0,y1,z1),A(x0,y1,z0),C);frame.quad(A(x1,y0,z0),A(x1,y1,z0),A(x1,y1,z1),A(x1,y0,z1),C);
      };
      const s=.2;
      bx(0,0,s,height);bx(width-s,0,width,height);bx(s,0,width-s,.3);bx(s,height-s,width-s,height);
      pane.quad(A(s,0,.3),A(width-s,0,.3),A(width-s,0,height-s),A(s,0,height-s),col('#ffffff'));
      return {object(){const g=new T.Group(),m=frame.mesh(T,materials.solid),q=pane.mesh(T,materials.glass);g.add(m);q.renderOrder=2;g.add(q);return g;}};
    }
    for(const d of data.doors){
      const width=d.b-d.a,h=d.h;
      const horiz=d.orient==='h',ext=d.ext;
      const fz=d.id.startsWith('overhead')||d.id==='garage-service'?data.garageFloor:0;
      // trim frames around openings
      const target=ext?skin:solid;
      const root=new T.Group();
      const base=d.id==='garage-house'?0:fz;
      let mesh;
      if(d.kind==='overhead'){
        // sectional door: a stack of panels, drawn in the skin group; slides up when someone is near
        const b=new Batch();
        const A=(u,z)=>[0,z,u];
        const rows=5,rh=h/rows;
        for(let r=0;r<rows;r++)for(const [x0,x1] of [[0,1]]){
          b.quad([0,r*rh,0],[0,r*rh,width],[0,(r+1)*rh-.04,width],[0,(r+1)*rh-.04,0],col('garageDoor'));
        }
        mesh=b.mesh(T,materials.solid);
        mesh.position.set(0,0,0);
        const piv=new T.Group();piv.add(mesh);
        const frame=data.garageFloor;
        // position at the wall: along the wall at its band center
        const f=frames.find(q=>q===extDoors.find(c=>c.door===d)?.frame);
        if(!f)continue;
        const c=extDoors.find(q=>q.door===d);
        const mid=f.e;const p=P(f.a[0]+f.e[0]*c.u0+f.inward[0]*.25,f.a[1]+f.e[1]*c.u0+f.inward[1]*.25,data.garageFloor);
        piv.position.set(p[0],p[1],p[2]);
        // local x = across wall (normal), local z = along the wall in plan y direction; rotate so local +z follows the edge direction
        piv.rotation.y=Math.atan2(f.e[0],f.e[1])-0;
        // mesh built with u along local +z; leaf lies in local x=0 plane
        skinGroup.add(piv);
        doorRuntime.push({door:d,kind:'overhead',pivot:piv,open:0,target:0,center:planCenter(d),lift:h});
        continue;
      }
      if(d.kind==='slider'||d.kind==='double'||d.kind==='door'||d.kind==='pocket'){
        const slider=d.kind==='slider',leaves=d.kind==='double'?2:1,w1=slider?width/2+.05:width/leaves-.05;
        const geo=slider?glassLeaf(w1,h-.1,.15):leafMesh(w1,h-.1,.14,ext&&d.id==='front'?'doorOuter':'door');
        const mats=materials.solid;
        const centerPlan=[horiz?(d.a+d.b)/2:d.line,horiz?d.line:(d.a+d.b)/2];
        const rt={door:d,kind:d.kind,leaves:[],open:0,target:0,sign:1,center:centerPlan,locked:!!d.locked};
        for(let li=0;li<leaves;li++){
          const m=slider?geo.object():geo.mesh(T,mats);
          const pivot=new T.Group();pivot.add(m);
          // hinge position in plan; leaf width extends along the wall direction (for the second double leaf mirrored)
          const alongLow=li===0;
          const hingeAlong=d.kind==='double'?(alongLow?d.a+.025:d.b-.025):(d.hinge&&d.hinge.startsWith('x1')||d.hinge&&d.hinge.startsWith('y1')?d.b-.025:d.a+.025);
          const dirAlong=d.kind==='double'?(alongLow?1:-1):(d.hinge&&(d.hinge.startsWith('x1')||d.hinge.startsWith('y1'))?-1:1);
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
        if(slider){
          // the fixed panel: the same frame and glass, standing in the other half of the opening
          const leaf=rt.leaves[0],f=sliderFixedSpan(d),fixed=new T.Group();fixed.add(geo.object());
          const start=leaf.userData.dir>0?f[0]-.05:f[1]+.05,hp=horiz?[start,d.line]:[d.line,start],wp=P(hp[0],hp[1],base);
          fixed.position.set(wp[0],wp[1],wp[2]);fixed.rotation.y=leaf.userData.baseAngle;
          skinGroup.add(fixed);
        }
      }
      // door frame casing
      const t2=d.t+.1,casing=col('trim');
      const post=(x0,y0,x1,y1,z1)=>box(target,x0,y0,0,x1,y1,z1,casing);
      if(horiz){post(d.a-.1,d.line-t2/2,d.a,d.line+t2/2,h+.1);post(d.b,d.line-t2/2,d.b+.1,d.line+t2/2,h+.1);box(target,d.a-.1,d.line-t2/2,h,d.b+.1,d.line+t2/2,h+.1,casing);}
      else{post(d.line-t2/2,d.a-.1,d.line+t2/2,d.a,h+.1);post(d.line-t2/2,d.b,d.line+t2/2,d.b+.1,h+.1);box(target,d.line-t2/2,d.a-.1,h,d.line+t2/2,d.b+.1,h+.1,casing);}
    }
    function planCenter(d){return [d.orient==='h'?(d.a+d.b)/2:d.line,d.orient==='h'?d.line:(d.a+d.b)/2];}

    // --- stairs (estimated geometry), landing, gate
    const s=data.stairs,stepColor=col('stairs'),side=col('stairsSide');
    {
      const A=s.flightA;const tread=(A.x1-A.x0)/(A.risers);
      for(let k=1;k<=A.risers;k++)box(solid,A.x0+(k-1)*tread,A.y0,0,A.x0+k*tread,A.y1,k*s.riser,{all:side,t:stepColor});
      const L=s.landing;box(solid,L.x0,L.y0,0,L.x1,L.y1,L.z,{all:side,t:stepColor});
      const B=s.flightB,tB=(B.x1-B.x0)/B.risers;
      for(let k=1;k<=B.risers;k++)box(solid,B.x1-k*tB,B.y0,L.z+(k-1)*s.riser-.3,B.x1-(k-1)*tB,B.y1,L.z+k*s.riser,{all:side,t:stepColor});
      // top landing: a framed floor with a trimmed edge, carried by two posts where it overhangs the foyer
      const top=s.topLanding,open=topLandingOpenEnd();
      box(solid,top.x0,top.y0,top.z-.95,top.x1,top.y1,top.z,{all:col('trim'),t:stepColor,b:col('ceiling')});
      for(const y of [top.y0,top.y1-.35])box(solid,top.x0,y,0,top.x0+.35,y+.35,top.z-.95,{all:col('trim')});
      // guards: a post every few feet and a top rail, following the treads
      const rail=col('rail');
      for(let k=0;k<=A.risers;k++)box(decor,A.x0+k*tread-.05,A.y0-.1,k*s.riser,A.x0+k*tread+.05,A.y0,k*s.riser+3.0,rail);
      for(let k=0;k<A.risers;k++){
        const z0=k*s.riser+3.0,z1=(k+1)*s.riser+3.0,x0=A.x0+k*tread,x1=x0+tread;
        decor.quad(P(x0,A.y0-.08,z0),P(x1,A.y0-.08,z1),P(x1,A.y0-.08,z1+.1),P(x0,A.y0-.08,z0+.1),rail);
      }
      box(decor,L.x0,L.y0-.1,L.z,L.x1,L.y0,L.z+3.0,{all:col('trim')});
      // guards: posts and a top rail with balusters along a straight run at height z
      const balustrade=(x0,y0,x1,y1,z,c)=>{
        const L2=Math.hypot(x1-x0,y1-y0),n=Math.max(2,Math.round(L2/.4)),ux=(x1-x0)/L2,uy=(y1-y0)/L2;
        for(let k=0;k<=n;k++){const px=x0+ux*L2*k/n,py=y0+uy*L2*k/n,r=k===0||k===n?.12:.035;box(decor,px-r,py-r,z,px+r,py+r,z+3.0,{all:c});}
        box(decor,Math.min(x0,x1)-.07,Math.min(y0,y1)-.07,z+2.85,Math.max(x0,x1)+.07,Math.max(y0,y1)+.07,z+3.05,{all:c});
        box(decor,Math.min(x0,x1)-.04,Math.min(y0,y1)-.04,z+.25,Math.max(x0,x1)+.04,Math.max(y0,y1)+.04,z+.35,{all:c});
      };
      balustrade(top.x0+.05,top.y0+.05,open,top.y0+.05,top.z,rail);
      balustrade(top.x0+.05,top.y1-.05,open,top.y1-.05,top.z,rail);
      // gate on the landing's west edge: the second floor is not modeled yet (the badge says so up here)
      const g=s.gate;balustrade(g.x+.12,g.y0+.1,g.x+.12,g.y1-.1,g.z,col('#8a6a47'));
    }

    // --- furniture and fixtures (illustrative)
    const simple=$('graphics').value==='light';
    if(!simple){
      for(const item of data.furniture)for(const [x,y,z,w,d,h,c] of item.parts)box(decor,x,y,z,x+w,y+d,z+h,{all:col(c)});
    }else{
      for(const item of data.furniture)if(item.parts[0][5]>2)for(const [x,y,z,w,d,h,c] of item.parts.slice(0,1))box(decor,x,y,z,x+w,y+d,z+h,{all:col(c)});
    }
    // ceiling lights: one disc per named room (hook: lamp brightness follows the lighting object)
    for(const room of data.rooms){
      const r=room.rects.reduce((best,q)=>(q[2]-q[0])*(q[3]-q[1])>(best[2]-best[0])*(best[3]-best[1])?q:best,room.rects[0]);
      if(room.area<8)continue;
      const cx=(r[0]+r[2])/2,cy=(r[1]+r[3])/2,z=ceilAt(cx,cy)-.04;
      const n=Math.max(1,Math.round(room.area/90));
      for(let i=0;i<n;i++){
        const fx=n===1?.5:(i+.5)/n,lx=r[0]+(r[2]-r[0])*fx,ly=cy;
        // a white flush-mount fitting; its glowing lens shows only while the lamps are on (applyLighting)
        disc(decor,lx,ly,z+.02,.62,col('#f4f2ec'));
        disc(lamps,lx,ly,z,.48,col('#fff1cf'));
      }
    }

    // --- baseboards along the walls of the finished rooms (not the garage)
    {
      const base=col('trim'),garage=data.rooms.find(r=>r.kind==='garage');
      const nearGarage=w=>garage.rects.some(q=>w[0]<q[2]+.3&&w[2]>q[0]-.3&&w[1]<q[3]+.3&&w[3]>q[1]-.3);
      for(const w of data.walls)if(!nearGarage(w))box(decor,w[0]-.035,w[1]-.035,0,w[2]+.035,w[3]+.035,.33,{all:base});
      for(const f of frames){
        const m=[(f.a[0]+f.b[0])/2+f.inward[0]*1.2,(f.a[1]+f.b[1])/2+f.inward[1]*1.2];
        if(roomAt(m[0],m[1])?.kind==='garage')continue;
        const cuts=extDoors.filter(c=>c.frame===f).map(c=>[c.u0,c.u1]).sort((p,q)=>p[0]-q[0]);
        const spans=[];let at=0;
        for(const [u0,u1] of cuts){if(u0>at)spans.push([at,u0]);at=Math.max(at,u1);}
        if(at<f.L)spans.push([at,f.L]);
        const A=(u,t,z)=>P(f.a[0]+f.e[0]*u+f.inward[0]*t,f.a[1]+f.e[1]*u+f.inward[1]*t,z),t=data.extT+.035;
        for(const [u0,u1] of spans){
          decor.quad(A(u0,t,0),A(u1,t,0),A(u1,t,.33),A(u0,t,.33),base);
          decor.quad(A(u0,t,.33),A(u1,t,.33),A(u1,t-.035,.33),A(u0,t-.035,.33),base);
        }
      }
    }

    // --- shower enclosure in the primary bath's shower alcove (illustrative): tile walls, a glass panel, a head
    {
      const tile=col('#e3e6e4'),chrome=col('#b8bcbf');
      solid.finish=FINISH.tile;
      box(solid,18.75,21.0,0,21.5,21.04,7.0,tile);
      box(solid,21.46,21.0,0,21.5,26.625,7.0,tile);
      box(solid,18.75,26.585,0,21.5,26.625,7.0,tile);
      solid.finish=0;
      const gx=18.68,y0=21.75,y1=24.2;
      glass.quad(P(gx,y0,.2),P(gx,y1,.2),P(gx,y1,6.6),P(gx,y0,6.6),col('#ffffff'));
      box(decor,gx-.04,y0,.2,gx+.04,y0+.06,6.6,chrome);box(decor,gx-.04,y1-.06,.2,gx+.04,y1,6.6,chrome);
      box(decor,gx-.04,y0,6.55,gx+.04,y1,6.62,chrome);
      box(decor,21.2,23.45,6.3,21.46,23.8,6.45,chrome);box(decor,21.38,23.55,4.0,21.46,23.7,6.3,chrome);
    }

    // assemble
    const solidMesh=solid.mesh(T,materials.solid),decorMesh=decor.mesh(T,materials.solid),lampMesh=lamps.mesh(T,materials.lamp);
    for(const m of [solidMesh,decorMesh,lampMesh])if(m){m.frustumCulled=false;group.add(m);}
    const skinMesh=skin.mesh(T,materials.solid),glassMesh=glass.mesh(T,materials.glass);
    for(const m of [skinMesh,glassMesh])if(m){m.frustumCulled=false;skinGroup.add(m);}
    glassMesh&&(glassMesh.renderOrder=2);
    group.visible=skinGroup.visible=false;
    host.scene.add(group,skinGroup);
    return {host,scene:host.scene,group,skinGroup,materials,doorRuntime,datum,terrainKey:terrain,lampMaterial:materials.lamp,lampMesh,solidMaterial:materials.solid,glassMaterial:materials.glass,
      dispose(){host.scene.remove(group,skinGroup);for(const g of [group,skinGroup])g.traverse(m=>{if(m.isMesh)m.geometry.dispose();});for(const m of Object.values(materials))m.dispose();}};
  }

  // ------------------------------------------------------------------ lighting hooks
  function lighting(){
    if(state.lighting)return state.lighting;
    // The weather/day-night module (WorldEnv, when it ships) is the better source: lamps follow its night level.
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
  function applyLighting(b){
    const l=lighting();
    // lamps glow warm; walls take a little warm fill at night so rooms stay readable when the sky light drops
    b.lampMaterial.color.setScalar(.55+.45*l.lamps);
    b.lampMesh&&(b.lampMesh.visible=l.lamps>.02);
    // lamp light as a share of each surface's own colour (interiorShader), warm, plus a little dusk fill
    fill.value.setRGB(1,.87,.7).multiplyScalar(.62*l.lamps+.06*(1-l.daylight));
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
  function ensureBadge(){
    if(state.badge)return state.badge;
    const el=document.createElement('div');
    el.id='interiorBadge';el.className='interior-badge';el.hidden=true;el.setAttribute('role','status');
    el.innerHTML='<strong class="ib-room"></strong><span class="ib-prov"></span>';
    document.body.appendChild(el);state.badge=el;return el;
  }
  function updateBadge(room,show){
    const el=ensureBadge();
    el.hidden=!show;
    if(!show)return;
    const label=state.place||room?.names?.[0]||'Lot 251 interior';
    el.querySelector('.ib-room').textContent=label;
    el.querySelector('.ib-prov').innerHTML=srcBadge('traced','Plan: traced')+' '+srcBadge('est','Stairs, ceilings: estimated')+' '+srcBadge('illus','Furniture, finishes: illustrative');
  }
  function sync(host,T,terrain){
    if(!data||!enabled()){if(state.built)deactivate();return;}
    const player=walkView.active?walkView.point:null;
    const nearHouse=player&&near(player)&&dist(player,planToWorld(34,30))<95;
    if(!nearHouse){level.z=0;if(state.active){deactivate();}return;}
    // build on first approach (within the padded bounds) and rebuild when the scene was replaced
    if(!state.built||state.built.host!==host||state.built.scene!==host.scene){
      state.built?.dispose();
      state.built=build(host,T,terrain);
      state.built.terrainKey=terrain;
    }
    const b=state.built;
    const [x,y]=worldToPlan(player);
    const inFoot=inside([x,y],outline)&&!(y>43.6&&x>44&&x<50.9&&y<49.01&&false);
    // within 3 ft of an exterior door counts as inside, so the doorway shows the see-through shell
    let atDoor=false;
    for(const c of extDoors){
      const dp=[(c.door.orient==='h'?(c.door.a+c.door.b)/2:c.door.line),(c.door.orient==='h'?c.door.line:(c.door.a+c.door.b)/2)];
      if(Math.hypot(x-dp[0],y-dp[1])<(c.door.kind==='overhead'?7:4))atDoor=true;
    }
    const wantInterior=inFoot||atDoor;
    b.group.visible=wantInterior;b.skinGroup.visible=wantInterior;
    setShell(host,wantInterior);
    state.active=wantInterior;
    const room=wantInterior?(roomAt(x,y)||nearestRoom(x,y)):null;
    if(room!==state.room)state.room=room;
    level.z=levelAt(x,y);
    state.place=wantInterior?placeName(x,y):null;
    updateBadge(room,wantInterior&&inFoot);
    applyLighting(b);
    animateDoors(b,[x,y]);
    return wantInterior;
  }
  // Name of the part of a room at a plan point (kitchen, flex room, shower...), from the data's labels.
  function placeName(x,y){
    if(level.z>data.stairs.topLanding.z-1&&stairSurfaces(x,y).includes(data.stairs.topLanding.z))return 'Top of the stairs · '+data.stairs.gate.label;
    for(const l of data.labels||[])if(rectHas(l.rect,x,y))return l.name;
    const room=roomAt(x,y)||nearestRoom(x,y);
    return room?.names?.[0]||null;
  }
  function deactivate(){
    if(state.built){setShell(state.built.host,false);state.built.group.visible=false;state.built.skinGroup.visible=false;}
    state.active=false;state.shellHidden=false;updateBadge(null,false);
  }
  function animateDoors(b,p){
    const now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-(state.time||now)));state.time=now;
    let moving=false;
    for(const rt of b.doorRuntime){
      const dc=rt.center||[0,0],d=Math.hypot(p[0]-dc[0],p[1]-dc[1]);
      const reach=rt.kind==='overhead'?9:rt.kind==='slider'?5.5:3.8;
      const want=!rt.locked&&d<reach?1:0;
      // choose the swing side when the door starts to open: away from the visitor
      if(want&&rt.open<.02&&rt.kind==='door'){
        const dd=rt.door;const side=dd.orient==='h'?(p[1]-dd.line):(p[0]-dd.line);rt.sign=side>=0?-1:1;
      }
      const rate=rt.kind==='overhead'?.55:rt.kind==='slider'?.9:2.8;
      const next=rt.open+Math.sign(want-rt.open)*Math.min(Math.abs(want-rt.open),rate*dt);
      if(next!==rt.open)moving=true;
      rt.open=next;
      const e=rt.open*rt.open*(3-2*rt.open);
      if(rt.kind==='overhead'){rt.pivot.position.y=b.datum+data.garageFloor+e*(rt.lift-.2);continue;}
      rt.leaves.forEach((piv,i)=>{
        const base=piv.userData.baseAngle;
        if(rt.slide){
          // slide along the wall by up to a leaf width (patio door) or into the wall (pocket door)
          const along=piv.userData.dir*(rt.kind==='slider'?1:1);
          piv.rotation.y=base;
          piv.userData.slide=e*(rt.width*(rt.kind==='slider'?.5:.95));
          const offX=rt.horiz?along*piv.userData.slide:0,offZ=rt.horiz?0:along*piv.userData.slide;
          const hp=rt.door;
          piv.position.x=piv.userData.px0!==undefined?piv.userData.px0+offX:(piv.userData.px0=piv.position.x,piv.position.x+offX);
          piv.position.z=piv.userData.pz0!==undefined?piv.userData.pz0+offZ:(piv.userData.pz0=piv.position.z,piv.position.z+offZ);
          // slide the leaf out of line with the wall: patio slider moves into the second track
          if(rt.kind==='slider'){const n=rt.door.orient==='h'?1:1;const o=.18*(e);piv.position.x=piv.userData.px0+offX+(rt.horiz?0:o);piv.position.z=piv.userData.pz0+offZ+(rt.horiz?o:0);}
        }else{
          piv.rotation.y=base+rt.sign*(piv.userData.dir>0?1:-1)*e*1.75*(rt.door.hinge&&/[-]/.test(rt.door.hinge)?-1:1)*(rt.leaves.length>1&&i===1?-1:1)*(rt.door.orient==='h'?-1:1);
        }
      });
    }
    if(moving)state.animating=true;else state.animating=false;
  }
  const needsFrame=()=>state.animating===true;

  // Current room name for the visitor (also used by the test page).
  const roomNameAt=point=>{if(!data)return null;const [x,y]=worldToPlan(point);return roomAt(x,y)||stairSurfaces(x,y).length?placeName(x,y):null;};

  return {data,enabled,near,canWalk,floorAt,sync,needsFrame,planToWorld,worldToPlan,roomNameAt,roomAt:(x,y)=>data?roomAt(x,y):null,
    houseDatum,planBlocked,levelAt,placeName:(x,y)=>data?placeName(x,y):null,
    // For tests: the level (feet above the first floor) the visitor is taken to be on.
    level:()=>level.z,setLevel:z=>{level.z=z;},
    state:()=>({built:!!state.built,active:state.active,shellHidden:state.shellHidden,room:state.room?.names?.[0]??null,place:state.place??null,level:level.z,lighting:state.lastLighting??null}),
    setLighting:v=>{state.lighting=v;},lighting,
    doors:()=>state.built?state.built.doorRuntime:[],
    extDoorSpans:()=>extDoors.map(c=>({id:c.door.id,u0:c.u0,u1:c.u1,edge:c.frame.key}))};
})();
