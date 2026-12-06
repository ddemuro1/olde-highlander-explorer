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
  function prepareCollision(){
    if(solids||!data)return;
    solids=[...data.walls.map(w=>[w[0],w[1],w[2],w[3]]),...extWallRects()];
    // the closed basement door and the gate at the top of the stairs
    const s=data.stairs;
    solids.push([s.gate.x-.1,s.gate.y0-.2,s.gate.x+.4,s.gate.y1+.2]);
    const bd=data.doors.find(d=>d.locked);if(bd)solids.push([bd.line-.2,bd.a,bd.line+.2,bd.b]);
    // large furniture blocks the way (rugs and thin items do not)
    for(const item of data.furniture)for(const [x,y,z,w,d,h] of item.parts)if(h>1.2&&w*d>1.2)solids.push([x,y,x+w,y+d]);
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
  function planBlocked(x,y){
    prepareCollision();
    const list=solidBuckets.get(Math.floor(x/BUCKET)+','+Math.floor(y/BUCKET));
    if(!list)return false;
    for(const i of list)if(distToRect(solids[i],x,y)<RADIUS)return true;
    return false;
  }
  // World-point collision for the interior. Null means "not mine": the caller keeps its own rules.
  function canWalk(point){
    if(!enabled()||!near(point))return null;
    const [x,y]=worldToPlan(point);
    // Stairs: the second-floor level is not modeled, so the stair hall keeps its rules through the walls.
    return !planBlocked(x,y);
  }
  const rampRoom=(x,y)=>{
    const s=data.stairs,A=s.flightA,B=s.flightB,L=s.landing;
    if(rectHas([A.x0,A.y0,A.x1,A.y1],x,y)){const t=(x-A.x0)/(A.x1-A.x0);return A.z0+(A.z1-A.z0)*t;}
    if(rectHas([L.x0,L.y0,L.x1,L.y1],x,y))return L.z;
    if(rectHas([B.x0,B.y0,B.x1,B.y1],x,y)){const t=(B.x1-x)/(B.x1-B.x0);return B.z1+(B.z0-B.z1)*t;}
    return null;
  };
  function roomAt(x,y){
    for(const room of data.rooms)for(const r of room.rects)if(rectHas(r,x,y))return room;
    return null;
  }
  // Absolute ground height (what walkFloor returns) when the point is inside or at a door; null otherwise.
  function floorAt(point){
    if(!enabled()||!near(point))return null;
    const [x,y]=worldToPlan(point);
    const datum=houseDatum();if(datum==null)return null;
    const ramp=rampRoom(x,y);
    if(ramp!=null)return datum+ramp;
    const room=roomAt(x,y);
    if(room)return datum+(room.floorZ??0);
    // inside the footprint but not in a room (a doorway or wall top): keep the floor level
    const inFoot=inside([x,y],outline);
    if(inFoot){const r=nearestRoom(x,y);return datum+(r?.floorZ??0);}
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

  // ------------------------------------------------------------------ geometry batches
  class Batch{
    constructor(){this.pos=[];this.nor=[];this.col=[];}
    // quad from four world points (THREE space); colour is a THREE.Color
    quad(a,b,c,d,color){
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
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
    const col=name=>new T.Color(colors[name]||name);
    // plan (x,y,z) -> THREE (east, up, south)
    const P=(x,y,z)=>[ox+x,datum+z,oy+y];
    const solid=new Batch(),skin=new Batch(),glass=new Batch(),lamps=new Batch(),decor=new Batch();
    const materials={
      solid:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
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
        flat(solid,r[0],r[1],r[2],r[3],fz+.01,floor);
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
      box(solid,w[0],w[1],0,w[2],w[3],h,wallColors);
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
      const H=high?data.extHigh:data.extLow;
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
        const leaves=d.kind==='double'?2:1,w1=width/leaves-.05;
        const geo=leafMesh(w1,h-.1,d.kind==='slider'?.15:.14,ext&&d.id==='front'?'doorOuter':'door');
        const mats=materials.solid;
        const centerPlan=[horiz?(d.a+d.b)/2:d.line,horiz?d.line:(d.a+d.b)/2];
        const rt={door:d,kind:d.kind,leaves:[],open:0,target:0,sign:1,center:centerPlan,locked:!!d.locked};
        for(let li=0;li<leaves;li++){
          const m=geo.mesh(T,mats);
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
      box(solid,s.topLanding.x0,s.topLanding.y0,s.topLanding.z-.4,s.topLanding.x1,s.topLanding.y1,s.topLanding.z,{all:side,t:stepColor});
      // guards: a post every few feet and a top rail, following the treads
      const rail=col('rail');
      for(let k=0;k<=A.risers;k++)box(decor,A.x0+k*tread-.05,A.y0-.1,k*s.riser,A.x0+k*tread+.05,A.y0,k*s.riser+3.0,rail);
      for(let k=0;k<A.risers;k++){
        const z0=k*s.riser+3.0,z1=(k+1)*s.riser+3.0,x0=A.x0+k*tread,x1=x0+tread;
        decor.quad(P(x0,A.y0-.08,z0),P(x1,A.y0-.08,z1),P(x1,A.y0-.08,z1+.1),P(x0,A.y0-.08,z0+.1),rail);
      }
      box(decor,L.x0,L.y0-.1,L.z,L.x1,L.y0,L.z+3.0,{all:col('trim')});
      // gate across the top of the second flight: the second floor is not modeled yet
      const g=s.gate;box(decor,g.x,g.y0,g.z,g.x+.25,g.y1,g.z+3.6,{all:col('#8a6a47')});
      box(decor,g.x,g.y0,g.z+3.6,g.x+.25,g.y1,g.z+9,{all:col('#cfc7b6')});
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
        const rad=.55;
        lamps.quad(P(lx-rad,ly-rad,z),P(lx+rad,ly-rad,z),P(lx+rad,ly+rad,z),P(lx-rad,ly+rad,z),col('#fff1cf'));
      }
    }

    // assemble
    const solidMesh=solid.mesh(T,materials.solid),decorMesh=decor.mesh(T,materials.solid),lampMesh=lamps.mesh(T,materials.lamp);
    for(const m of [solidMesh,decorMesh,lampMesh])if(m){m.frustumCulled=false;group.add(m);}
    const skinMesh=skin.mesh(T,materials.solid),glassMesh=glass.mesh(T,materials.glass);
    for(const m of [skinMesh,glassMesh])if(m){m.frustumCulled=false;skinGroup.add(m);}
    glassMesh&&(glassMesh.renderOrder=2);
    group.visible=skinGroup.visible=false;
    host.scene.add(group,skinGroup);
    return {host,scene:host.scene,group,skinGroup,materials,doorRuntime,datum,terrainKey:terrain,lampMaterial:materials.lamp,solidMaterial:materials.solid,glassMaterial:materials.glass,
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
    const lampLevel=.35+.65*l.lamps;
    b.lampMaterial.color.setScalar(lampLevel);
    b.solidMaterial.emissive.setRGB(.5*l.lamps*.2,.4*l.lamps*.2,.28*l.lamps*.2).addScalar(.06*(1-l.daylight));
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
    const name=room?.names?.[0]||'Lot 251 interior';
    const label=name+(room&&room.names.length>1?' …':'');
    el.querySelector('.ib-room').textContent=label;
    el.querySelector('.ib-prov').innerHTML=srcBadge('traced','Plan: traced')+' '+srcBadge('est','Stairs, ceilings: estimated')+' '+srcBadge('illus','Furniture, finishes: illustrative');
  }
  function sync(host,T,terrain){
    if(!data||!enabled()){if(state.built)deactivate();return;}
    const player=walkView.active?walkView.point:null;
    const nearHouse=player&&near(player)&&dist(player,planToWorld(34,30))<95;
    if(!nearHouse){if(state.active){deactivate();}return;}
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
    updateBadge(room,wantInterior&&inFoot);
    applyLighting(b);
    animateDoors(b,[x,y]);
    return wantInterior;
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
          piv.userData.slide=e*(rt.width*(rt.kind==='slider'?.92:.95));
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
  const roomNameAt=point=>{if(!data)return null;const [x,y]=worldToPlan(point);const r=roomAt(x,y);return r?r.names.join(' + '):null;};

  return {data,enabled,near,canWalk,floorAt,sync,needsFrame,planToWorld,worldToPlan,roomNameAt,roomAt:(x,y)=>data?roomAt(x,y):null,
    houseDatum,planBlocked,
    state:()=>({built:!!state.built,active:state.active,shellHidden:state.shellHidden,room:state.room?.names?.[0]??null,lighting:state.lastLighting??null}),
    setLighting:v=>{state.lighting=v;},lighting,
    doors:()=>state.built?state.built.doorRuntime:[],
    extDoorSpans:()=>extDoors.map(c=>({id:c.door.id,u0:c.u0,u1:c.u1,edge:c.frame.key}))};
})();
