/* Olde Highlander Explorer: clubhouse-interior.js. Loaded in order by index.html; classic script sharing global scope.
   Walkable interior of the Olde Highlander clubhouse, estimated from seven interior photos of the real building
   (there is no floor plan): a vaulted great room with a see-through fireplace and two-story glass at the far end, an
   arcade and dart bay, a kitchen and bar with an island, a pool table nook, a golf simulator room, restrooms and a hall.
   The restrooms, hall, utility closet and the exact depths are inferred, not seen in the photos.

   Everything is laid out in the exterior's own (u,v) feet, the frame amenities.js draws the building in:
   u runs along the front wall (north to south), v runs from the front (west) toward the terrace (east), z is up from the
   floor (the datum the exterior uses). The footprint is the same hexagon as the exterior walls. amenityModel.world(u,v)
   maps to site feet; that map mirrors the plane, which is harmless here because every surface is double sided.

   The exterior's walls, roofs and glass are flagged clubShell (amenities.js, render3d.js) and hidden while the visitor is
   inside, so the rooms are drawn with their own walls, windows, doors and ceilings. Outside they are not drawn at all.
   Night lighting follows HouseInterior.lighting() (WorldEnv). Check mode: view=inside:<spot> with ClubhouseInterior.spots. */
'use strict';
const ClubhouseInterior=(()=>{
  const tau=Math.PI*2;
  // ------------------------------------------------------------------ plan (u,v feet; inner faces of the outer walls)
  const FRONT=.5,REAR=46,NORTH=.5,KN=15.9,STEP=28.3;
  const SW=v=>44.4-1.4*v/46.5-.5;                       // inner face of the (slightly skewed) south wall
  const FOOT=[[NORTH,FRONT],[SW(FRONT),FRONT],[SW(REAR),REAR],[KN,REAR],[KN,STEP],[NORTH,STEP]];  // interior on the left of each edge
  const RIDGE=26.5,PEAK=20,SOFFIT=9.8;
  const vaultH=u=>u<=RIDGE?PEAK-(RIDGE-u)*.27:PEAK-(u-RIDGE)*.70;
  const P1=29.5,SIM_REAR=29.4,NOOK_U=34.5;              // TV wall, golf room's east wall, west edge of the pool nook
  const DOORS_OUT=[{u:16,v:FRONT,w:6,side:-1},{u:39.2,v:REAR,w:3.0,side:1}];
  const RADIUS=.55;

  const C={
    wall:'#dcd0bd',wallDim:'#d0c5b3',ceil:'#e9edf0',trim:'#f4f2ed',sage:'#aab8a9',shiplap:'#b8c4b7',floor:'#b5a189',floor2:'#a99781',
    stone:'#aaa7a0',stone2:'#8e8c86',mantel:'#46464c',cab:'#5b504b',cab2:'#4f4540',quartz:'#f3f1ed',steel:'#b9bcbe',steelDark:'#7e8184',
    tile:'#bab3a7',tileFloor:'#cfcbc3',black:'#17181a',screen:'#0e0f12',glassFrame:'#4c4a46',doorWood:'#cabd9f',
    stoolSlat:'#c6b79f',stoolFrame:'#6b7b91',pubTop:'#e7e1d4',pubBase:'#cfc6b3',arm:'#d8d3c8',armDark:'#bdb7ab',sofa:'#e6e2d8',stripe:'#a3a29c',
    rug:'#e7e2d6',rugDark:'#8b867c',wood:'#bfa98b',woodDark:'#8d7357',felt:'#6c7377',poolFrame:'#ada28f',turf:'#4d7b30',turfMat:'#6d9a3d',
    panel:'#2a2d31',screenWhite:'#f1f1ee',planter:'#eeeae1',trunk:'#7a6246',leaf:'#4f8a3c',leaf2:'#3f7632',white:'#f4f2ec',exit:'#ff3b2f'
  };

  // ------------------------------------------------------------------ frame: (u,v) <-> site feet
  let F=null;
  const frame=()=>{if(!F){const o=amenityModel.world(0,0),a=amenityModel.world(1,0);F={o,ax:a[0]-o[0],ay:a[1]-o[1]};}return F;};
  const toWorld=(u,v)=>amenityModel.world(u,v);
  const toLocal=p=>{const f=frame(),dx=p[0]-f.o[0],dy=p[1]-f.o[1];return [f.ax*dx+f.ay*dy,f.ay*dx-f.ax*dy];};
  const inside=(pt,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;};
  const enabled=()=>typeof amenityModel!=='undefined'&&typeof THREE!=='undefined'&&layers.amenities&&$('graphics').value!=='classic'&&!gpuFailed;
  const state={built:null,active:false,shellHidden:false,badge:null,badgeKey:'',time:0,shells:[],shellFrame:0,animating:false,area:null};
  // The floor sits just above the highest ground under the footprint, so grass and the terrain never show through it.
  let datumCache=null;
  function clubDatum(){
    const key=(layers.terrain?'t':'f')+(routeLook.detail?'d':'n');
    if(datumCache?.key===key)return datumCache.value;
    let top=walkTerrain(toWorld(22,20));
    for(let u=0;u<=45;u+=3)for(let v=-2;v<=48;v+=3)top=Math.max(top,walkTerrain(toWorld(u,v)));
    datumCache={key,value:top+.08};
    return datumCache.value;
  }

  // ------------------------------------------------------------------ collision (oriented boxes in u,v)
  const solids=[];
  const sol=(cu,cv,w,d,rot=0)=>solids.push({cu,cv,hw:w/2,hd:d/2,co:Math.cos(rot),si:Math.sin(rot)});
  const boxDist=(s,u,v)=>{
    const dx=u-s.cu,dy=v-s.cv,x=dx*s.co+dy*s.si,y=-dx*s.si+dy*s.co;
    return Math.hypot(Math.max(Math.abs(x)-s.hw,0),Math.max(Math.abs(y)-s.hd,0));
  };
  const blocked=(u,v)=>solids.some(s=>boxDist(s,u,v)<RADIUS);
  // The strip just outside an exterior door, where the visitor steps in.
  const doorStrip=(u,v)=>DOORS_OUT.some(d=>Math.abs(u-d.u)<d.w/2-.15&&(d.side<0?v<FRONT&&v>FRONT-3.2:v>REAR&&v<REAR+3.2));
  const near=p=>{const [u,v]=toLocal(p);return u>-8&&u<52&&v>-8&&v<56;};
  // close enough to see the rooms through the glass from outside
  const nearView=p=>{const [u,v]=toLocal(p);return u>-40&&u<85&&v>-40&&v<90;};
  function canWalk(point){
    if(!enabled()||!near(point))return null;
    ensureSolids();
    const [u,v]=toLocal(point);
    if(inside([u,v],FOOT))return !blocked(u,v);
    if(doorStrip(u,v))return true;
    return null;
  }
  function floorAt(point){
    const mine=typeof walkView!=='undefined'&&point===walkView.point;
    if(!enabled()||!near(point)){return null;}
    const [u,v]=toLocal(point),datum=clubDatum();
    if(inside([u,v],FOOT))return datum;
    for(const d of DOORS_OUT){
      if(Math.abs(u-d.u)>d.w/2+.4)continue;
      const along=d.side<0?FRONT-v:v-REAR;
      if(along>-.01&&along<3.2){
        const t=1-along/3.2,ground=walkTerrain(point);
        return ground+(datum-ground)*t*t*(3-2*t);
      }
    }
    return null;
  }

  // ------------------------------------------------------------------ geometry batches
  class Batch{
    constructor(datum=null){this.pos=[];this.nor=[];this.col=[];this.datum=datum;}
    // color: one color, or four (one per corner, blended across the face). Upright faces darken toward the floor
    // (a cheap stand-in for ambient occlusion where wall, furniture and floor meet) when the batch has a datum.
    quad(a,b,c,d,color){
      const u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-b[0],d[1]-b[1],d[2]-b[2]];
      let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const l=Math.hypot(...n)||1;n=n.map(q=>q/l);
      const corners=[a,b,c,d],colors=Array.isArray(color)?color:[color,color,color,color];
      const upright=this.datum!==null&&Math.abs(n[1])<.5;
      const at=i=>{
        const k=colors[i];
        if(!upright)return k;
        const h=Math.max(0,Math.min(1,(corners[i][1]-this.datum)/2.4)),f=.78+.22*Math.sqrt(h);
        return {r:k.r*f,g:k.g*f,b:k.b*f};
      };
      for(const i of [0,1,2,0,2,3]){const p=corners[i],k=at(i);this.pos.push(...p);this.nor.push(...n);this.col.push(k.r,k.g,k.b);}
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

  let built=false;
  function ensureSolids(){if(!built)layout(null);}

  // ------------------------------------------------------------------ the layout: builds geometry when `ctx` is given,
  // and always (re)fills the collision list once
  function layout(ctx){
    const collect=!built;
    if(collect)solids.length=0;
    const T=ctx?ctx.T:null,datum=ctx?ctx.datum:0,draw0=!!ctx;
    const cache=new Map();
    const col=name=>{
      if(name&&name.isColor)return name;
      let c=cache.get(name);
      if(!c){c=T?new T.Color(C[name]||name):{r:.5,g:.5,b:.5};cache.set(name,c);}
      return c;
    };
    const P=(u,v,z)=>{const w=toWorld(u,v);return [w[0],datum+z,w[1]];};
    const B={solid:new Batch(draw0?datum:null),decor:new Batch(draw0?datum:null),lamp:new Batch(),glass:new Batch(),plan:new Batch()};
    const draw=!!ctx;
    const qd=(b,a,b2,c,d,color)=>{if(draw)b.quad(P(...a),P(...b2),P(...c),P(...d),Array.isArray(color)?color.map(col):col(color));};
    // oriented box on the floor plan: centre, size, rotation about the vertical, z range, colour (or {t,s} top/sides)
    function rbox(b,cu,cv,w,d,z0,z1,rot,c,top=true){
      if(!draw)return;
      const co=Math.cos(rot||0),si=Math.sin(rot||0),hw=w/2,hd=d/2;
      const R=(x,y)=>[cu+x*co-y*si,cv+x*si+y*co];
      const p=[R(-hw,-hd),R(hw,-hd),R(hw,hd),R(-hw,hd)];
      const cs=typeof c==='object'&&!c.isColor?c.s:c,ct=typeof c==='object'&&!c.isColor?c.t:c;
      for(let i=0;i<4;i++){const a=p[i],e=p[(i+1)%4];qd(b,[a[0],a[1],z0],[e[0],e[1],z0],[e[0],e[1],z1],[a[0],a[1],z1],cs);}
      if(top)qd(b,[p[0][0],p[0][1],z1],[p[1][0],p[1][1],z1],[p[2][0],p[2][1],z1],[p[3][0],p[3][1],z1],ct);
    }
    const abox=(b,u0,v0,u1,v1,z0,z1,c,top=true)=>rbox(b,(u0+u1)/2,(v0+v1)/2,u1-u0,v1-v0,z0,z1,0,c,top);
    function cyl(b,cu,cv,r,z0,z1,c,seg=10,r1=r,caps=true){
      if(!draw)return;
      const ring=(rr,z)=>Array.from({length:seg},(_,i)=>[cu+rr*Math.cos(i/seg*tau),cv+rr*Math.sin(i/seg*tau),z]);
      const lo=ring(r,z0),hi=ring(r1,z1);
      for(let i=0;i<seg;i++){const k=(i+1)%seg;qd(b,lo[i],lo[k],hi[k],hi[i],c);}
      if(caps){const ct=[cu,cv,z1];for(let i=0;i<seg;i++){const k=(i+1)%seg;qd(b,ct,hi[i],hi[k],ct,c);}}
    }
    function ball(b,cu,cv,cz,r,c,lon=7,lat=5){
      if(!draw)return;
      const pt=(i,j)=>{const a=i/lon*tau,e=-Math.PI/2+j/lat*Math.PI;return [cu+r*Math.cos(e)*Math.cos(a),cv+r*Math.cos(e)*Math.sin(a),cz+r*Math.sin(e)];};
      for(let j=0;j<lat;j++)for(let i=0;i<lon;i++)qd(b,pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),c);
    }
    const flat=(b,u0,v0,u1,v1,z,c)=>qd(b,[u0,v0,z],[u1,v0,z],[u1,v1,z],[u0,v1,z],c);
    const disc=(b,u,v,z,r,c,seg=8,fn=null)=>{
      if(!draw)return;
      const ring=Array.from({length:seg},(_,i)=>[u+r*Math.cos(i/seg*tau),v+r*Math.sin(i/seg*tau)]);
      const hz=fn||(()=>z);
      for(let i=1;i<seg-1;i++)qd(b,[...ring[0],hz(ring[0][0])],[...ring[i],hz(ring[i][0])],[...ring[i+1],hz(ring[i+1][0])],[...ring[0],hz(ring[0][0])],c);
    };

    // ---- walls. a,b in (u,v); the wall's left side (+n) is the interior side for the outer walls.
    // o: top (number | fn(u,v)), t (thickness), inner (outer wall: face at 0, volume goes toward -n), cl/cr colours of the +n/-n faces,
    // openings [{s0,s1,z0,z1,kind:'window'|'glass'|'door'|'open', m (mullion spacing), h:[horizontal bars], transom}], breaks, base, solid
    function wall(a,b,o){
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),d=[dx/len,dy/len],n=[-d[1],d[0]];
      const t=o.t??.5,z0=o.z0??0,offL=o.inner?0:t/2,offR=o.inner?-t:-t/2;
      const topAt=s=>{const x=a[0]+d[0]*s,y=a[1]+d[1]*s;return typeof o.top==='function'?o.top(x,y):o.top;};
      const ops=(o.openings||[]).map(p=>({...p,s0:Math.max(0,p.s0),s1:Math.min(len,p.s1)})).sort((p,q)=>p.s0-q.s0);
      const cuts=new Set([0,len,...(o.breaks||[]).filter(s=>s>0&&s<len)]);
      for(const p of ops){cuts.add(p.s0);cuts.add(p.s1);}
      const xs=[...cuts].sort((p,q)=>p-q);
      const pt=(s,z,off)=>[a[0]+d[0]*s+n[0]*off,a[1]+d[1]*s+n[1]*off,z];
      const zOf=(p,s)=>typeof p.z1==='function'?p.z1(s):p.z1;
      if(draw){
        const faces=[[o.cl,offL],[o.cr,offR]].filter(f=>f[0]);
        for(let i=0;i<xs.length-1;i++){
          const c0=xs[i],c1=xs[i+1],mid=(c0+c1)/2;
          if(c1-c0<1e-4)continue;
          const op=ops.find(p=>mid>p.s0&&mid<p.s1),h0=topAt(c0),h1=topAt(c1);
          for(const [color,off] of faces){
            if(!op){qd(B.solid,pt(c0,z0,off),pt(c1,z0,off),pt(c1,h1,off),pt(c0,h0,off),color);continue;}
            if(op.z0>z0+.01)qd(B.solid,pt(c0,z0,off),pt(c1,z0,off),pt(c1,op.z0,off),pt(c0,op.z0,off),color);
            const e0=zOf(op,c0),e1=zOf(op,c1);
            if(e0<h0-.01||e1<h1-.01)qd(B.solid,pt(c0,e0,off),pt(c1,e1,off),pt(c1,h1,off),pt(c0,h0,off),color);
          }
          if(o.base&&!op)for(const [,off] of faces){
            const e=off===offL?.02:-.02;
            qd(B.decor,pt(c0,z0,off+e),pt(c1,z0,off+e),pt(c1,z0+.5,off+e),pt(c0,z0+.5,off+e),'trim');
          }
        }
        // reveals, glass and frames
        for(const op of ops){
          const zl=op.z0,mid=(op.s0+op.s1)/2,e0=zOf(op,op.s0),e1=zOf(op,op.s1),rev=Math.abs(offL-offR)>.05;
          if(rev){
            qd(B.decor,pt(op.s0,zl,offL),pt(op.s0,zl,offR),pt(op.s0,e0,offR),pt(op.s0,e0,offL),'trim');
            qd(B.decor,pt(op.s1,zl,offL),pt(op.s1,zl,offR),pt(op.s1,e1,offR),pt(op.s1,e1,offL),'trim');
            qd(B.decor,pt(op.s0,e0,offL),pt(op.s1,e1,offL),pt(op.s1,e1,offR),pt(op.s0,e0,offR),'trim');
            if(zl>z0+.01)qd(B.decor,pt(op.s0,zl,offL),pt(op.s1,zl,offL),pt(op.s1,zl,offR),pt(op.s0,zl,offR),'trim');
          }
          const planeOff=(offL+offR)/2;
          const bar=(sA,sB,zA,zB,zC,zD)=>{  // flat strip on each face
            for(const off of [offL-.025,offR+.025,...(rev?[]:[offL+.025])])
              qd(B.decor,pt(sA,zA,off),pt(sB,zB,off),pt(sB,zD,off),pt(sA,zC,off),o.frame||'trim');
          };
          if(op.kind==='window'||op.kind==='glass'||(op.kind==='door'&&op.transom)){
            const gz0=op.kind==='door'?op.transom:zl;
            // glass: one quad per mullion bay so a sloped head still fits
            const m=op.m||3,bays=Math.max(1,Math.round((op.s1-op.s0)/m));
            for(let k=0;k<bays;k++){
              const s0=op.s0+(op.s1-op.s0)*k/bays,s1=op.s0+(op.s1-op.s0)*(k+1)/bays;
              qd(B.glass,pt(s0,gz0,planeOff),pt(s1,gz0,planeOff),pt(s1,zOf(op,s1),planeOff),pt(s0,zOf(op,s0),planeOff),'#ffffff');
              if(k>0)bar(s0-.06,s0+.06,gz0,gz0,zOf(op,s0),zOf(op,s0));
            }
            bar(op.s0,op.s0+.13,zl,zl,e0,e0);bar(op.s1-.13,op.s1,zl,zl,e1,e1);
            bar(op.s0,op.s1,gz0,gz0,gz0+.12,gz0+.12);
            bar(op.s0,op.s1,e0-.12,e1-.12,e0,e1);
            for(const hz of op.h||[])bar(op.s0,op.s1,hz-.06,hz-.06,hz+.06,hz+.06);
          }else if(op.kind==='door'){
            bar(op.s0,op.s0+.14,zl,zl,e0,e0);bar(op.s1-.14,op.s1,zl,zl,e1,e1);
            bar(op.s0,op.s1,e0-.14,e1-.14,e0,e1);
          }
        }
      }
      // collision: the solid stretches of the wall (doors and open gaps excluded; windows block)
      if(collect&&o.solid!==false){
        const gaps=ops.filter(p=>p.kind==='door'||p.kind==='open');
        let s=0;
        const put=(s0,s1)=>{
          if(s1-s0<.05)return;
          const m=(s0+s1)/2,off=(offL+offR)/2,hd=Math.max(Math.abs(offL-offR),.3)/2;
          sol(a[0]+d[0]*m+n[0]*off,a[1]+d[1]*m+n[1]*off,s1-s0,hd*2,Math.atan2(d[1],d[0]));
        };
        for(const g of gaps){put(s,g.s0);s=g.s1;}
        put(s,len);
      }
    }

    // ---------------------------------------------------------------- shell: outer walls
    const Sw=v=>SW(v);
    const win=(s0,s1,z0,z1,extra={})=>({s0,s1,z0,z1,kind:'window',...extra});
    // front wall (v=FRONT), s = u - NORTH
    wall(FOOT[0],FOOT[1],{inner:true,t:.5,cl:'wall',base:true,breaks:[RIDGE-NORTH,P1-.26-NORTH,P1+.26-NORTH],
      top:(u)=>u<P1-.25?vaultH(u):9.6,
      openings:[
        win(1-NORTH,5.8-NORTH,2.5,8.5,{m:2.4}),
        win(6.6-NORTH,13-NORTH,.15,8.3,{kind:'glass',m:2.6,h:[7.1]}),
        {s0:13-NORTH,s1:19-NORTH,z0:0,z1:8.3,kind:'door',transom:7.1},
        win(19-NORTH,19.9-NORTH,.15,8.3,{kind:'glass',m:.4}),
        win(20.9-NORTH,26.2-NORTH,2.4,8.1,{m:2.6}),
        win(26.8-NORTH,29.0-NORTH,7.3,9.1,{m:1.1}),
        win(31.2-NORTH,34.4-NORTH,6.8,8.8,{m:1.6}),
        win(38.0-NORTH,41.2-NORTH,6.8,8.8,{m:1.6})
      ]});
    // south wall (toward the pool): high restroom windows, a low window in the pool nook
    wall(FOOT[1],FOOT[2],{inner:true,t:.5,cl:'wall',base:true,top:10.2,
      openings:[win(5-.5,8-.5,6.6,8.6,{m:1.5}),win(32.4-.5,35.6-.5,2.4,7.4,{m:1.6,h:[5]})]});
    // rear wall: kitchen-side glass, the fireplace, the right flank, and the patio door in the pool nook; s = SW(REAR) - u
    const rs=u=>Sw(REAR)-u;
    wall(FOOT[2],FOOT[3],{inner:true,t:.5,cl:'wall',base:true,breaks:[rs(RIDGE),rs(NOOK_U),rs(NOOK_U)-.02,rs(23.4),rs(30.4),rs(34.2)],
      top:u=>u<NOOK_U?vaultH(u):10.2,
      openings:[
        // patio door with sidelights and a transom
        {s0:rs(41.8),s1:rs(40.7),z0:0,z1:9.2,kind:'glass',m:1.2,h:[7.1]},
        {s0:rs(40.7),s1:rs(37.7),z0:0,z1:9.2,kind:'door',transom:7.1},
        {s0:rs(37.7),s1:rs(36.6),z0:0,z1:9.2,kind:'glass',m:1.2,h:[7.1]},
        // right flank, floor to the gable
        {s0:rs(34.2),s1:rs(30.4),z0:.15,z1:s=>vaultH(Sw(REAR)-s)-.7,kind:'glass',m:1.95,h:[4.2,8.4,12.4]},
        // left flank
        {s0:rs(23.4),s1:rs(17.7),z0:.15,z1:s=>vaultH(Sw(REAR)-s)-.7,kind:'glass',m:1.95,h:[4.2,8.4,12.4,15.8]}
      ]});
    // kitchen north wall (u=KN), s = REAR - v: two windows and the fridge run
    const ks=v=>REAR-v;
    wall(FOOT[3],FOOT[4],{inner:true,t:.5,cl:'wall',base:true,top:vaultH(KN),
      openings:[win(ks(43.2),ks(40.4),3.5,9.0,{m:1.4,h:[7.2]}),win(ks(35.8),ks(32.8),3.7,8.3,{m:1.5,h:[6.0]})]});
    // end wall of the arcade wing (v=STEP), s = KN - u
    wall(FOOT[4],FOOT[5],{inner:true,t:.5,cl:'wall',base:true,breaks:[KN-RIDGE].filter(x=>x>0),top:u=>vaultH(u),openings:[]});
    // north wall (u=NORTH), s = STEP - v: high windows over the arcade bay
    wall(FOOT[5],FOOT[0],{inner:true,t:.5,cl:'wall',base:true,top:vaultH(NORTH),
      openings:[win(STEP-27,STEP-16.7,7.5,9.2,{m:2.6})]});

    // ---------------------------------------------------------------- partitions
    const wallTop=(u,v)=>vaultH(Math.max(Math.min(u,34.5),0));
    // TV wall between the great room and the service rooms: opening to the restroom hall, a pass-through to the golf room
    wall([P1,FRONT],[P1,14.25],{t:.5,cl:'wall',cr:'tile',base:true,top:18.0});
    wall([P1,17.25],[P1,SIM_REAR],{t:.5,cl:'wall',cr:'sage',base:true,top:18.0,
      openings:[{s0:20.5-17.25,s1:27-17.25,z0:3.6,z1:7.3,kind:'window',m:6.5,frame:'woodDark'}]});
    // golf room east wall / pool nook front wall (v=SIM_REAR): greige toward the lounge, sage in the nook
    wall([P1-.25,SIM_REAR],[NOOK_U,SIM_REAR],{t:.5,cl:'wall',cr:'sage',base:true,top:u=>vaultH(u)});
    wall([NOOK_U,SIM_REAR],[Sw(SIM_REAR),SIM_REAR],{t:.5,cl:'sage',cr:'sage',base:true,top:10.0});
    // restroom hall and its doors
    wall([P1,14.0],[Sw(14),14.0],{t:.5,cl:'wall',cr:'tile',base:true,top:9.2,
      openings:[{s0:31.3-P1,s1:34.3-P1,z0:0,z1:6.9,kind:'door'},{s0:38.3-P1,s1:41.3-P1,z0:0,z1:6.9,kind:'door'}]});
    wall([P1,17.5],[Sw(17.5),17.5],{t:.5,cl:'sage',cr:'wall',base:true,top:9.6,
      openings:[{s0:32-P1,s1:35-P1,z0:0,z1:6.9,kind:'door'}]});
    wall([36.7,FRONT],[36.7,14.0],{t:.5,cl:'tile',cr:'tile',base:true,top:9.2});
    wall([41.3,14.25],[41.3,17.25],{t:.5,cl:'wall',cr:'wall',base:true,top:9.2,
      openings:[{s0:.25,s1:2.75,z0:0,z1:6.9,kind:'door'}]});

    // ---------------------------------------------------------------- floors
    if(draw){
      const strips=[[NORTH,KN,FRONT,STEP],[KN,42.35,FRONT,REAR]];
      for(const [u0,u1,v0,v1] of strips){
        const w=.58;let k=0;
        // each plank is cut along its length so the boards darken softly toward the walls
        const cuts=[0,.5,1.3,3,v1-v0-3,v1-v0-1.3,v1-v0-.5,v1-v0].filter((q,i,all)=>q>=0&&q<=v1-v0&&(i===0||q>all[i-1]+.01));
        const shade=(c,u,v)=>{
          const dv=Math.min(v-v0,v1-v),du=u0===NORTH?u-NORTH:9;
          const f=Math.max(.68,1-.24*Math.exp(-dv/1.2)-.24*Math.exp(-du/1.2));
          return new T.Color(c.r*f,c.g*f,c.b*f);
        };
        for(let u=u0;u<u1-.001;u+=w,k++){
          const e=Math.min(u+w,u1),hue=((k*7)%5)/5;
          const c=new T.Color(C.floor).lerp(new T.Color(C.floor2),hue*.55);
          for(let i=0;i<cuts.length-1;i++){
            const va=v0+cuts[i],vb=v0+cuts[i+1];
            qd(B.solid,[u,va,0],[e,va,0],[e,vb,0],[u,vb,0],[shade(c,u,va),shade(c,e,va),shade(c,e,vb),shade(c,u,vb)]);
          }
        }
      }
      qd(B.solid,[42.35,FRONT,0],[Sw(FRONT),FRONT,0],[Sw(REAR),REAR,0],[42.35,REAR,0],'floor');
      // the great room: rug-free LVP; restroom tile, hall tile, golf turf drawn just above the slab
      flat(B.decor,P1+.25,FRONT+.02,36.45,13.75,.03,'tileFloor');
      qd(B.decor,[36.95,FRONT+.02,.03],[Sw(FRONT)-.02,FRONT+.02,.03],[Sw(13.75),13.75,.03],[36.95,13.75,.03],'tileFloor');
      qd(B.decor,[P1+.25,14.25,.03],[Sw(14.25)-.02,14.25,.03],[Sw(17.25),17.25,.03],[P1+.25,17.25,.03],'tileFloor');
      qd(B.decor,[P1+.25,17.75,.03],[Sw(17.75)-.02,17.75,.03],[Sw(SIM_REAR-.25),SIM_REAR-.25,.03],[P1+.25,SIM_REAR-.25,.03],'turf');
      flat(B.decor,41.55,14.25,Sw(17.25)-.02,17.25,.03,'tileFloor');
    }

    // ---------------------------------------------------------------- ceilings, vault and dropped soffits
    if(draw){
      const slope=(u0,u1,v0,v1)=>qd(B.solid,[u0,v0,vaultH(u0)],[u0,v1,vaultH(u0)],[u1,v1,vaultH(u1)],[u1,v0,vaultH(u1)],'ceil');
      slope(NORTH,RIDGE,FRONT,STEP);slope(KN,RIDGE,STEP,REAR);
      slope(RIDGE,P1-.25,FRONT,SIM_REAR);slope(RIDGE,NOOK_U,SIM_REAR,REAR);
      // vault end wall above the fireplace wall is the rear wall itself (see wall()); the right end of the vault at the TV wall:
      const soffit=(pts,z,c='ceil')=>qd(B.solid,[...pts[0],z],[...pts[1],z],[...pts[2],z],[...pts[3],z],c);
      soffit([[NORTH,14.5],[9.5,14.5],[9.5,STEP],[NORTH,STEP]],SOFFIT);
      soffit([[KN,STEP],[24.8,STEP],[24.8,REAR],[KN,REAR]],SOFFIT);
      soffit([[NOOK_U,SIM_REAR+.25],[Sw(SIM_REAR),SIM_REAR+.25],[Sw(REAR),REAR],[NOOK_U,REAR]],SOFFIT);
      soffit([[P1+.25,FRONT],[36.45,FRONT],[36.45,13.75],[P1+.25,13.75]],9.0);
      soffit([[36.95,FRONT],[Sw(FRONT),FRONT],[Sw(13.75),13.75],[36.95,13.75]],9.0);
      soffit([[P1+.25,14.25],[Sw(14.25),14.25],[Sw(17.25),17.25],[P1+.25,17.25]],8.6);
      soffit([[P1+.25,17.75],[Sw(17.75),17.75],[Sw(SIM_REAR-.25),SIM_REAR-.25],[P1+.25,SIM_REAR-.25]],10.0);
      soffit([[41.55,14.25],[Sw(14.25),14.25],[Sw(17.25),17.25],[41.55,17.25]],9.0);
      // bulkhead faces under the vault
      const face=(a,b,z,tops,c='wall')=>qd(B.solid,[...a,z],[...b,z],[...b,tops[1]],[...a,tops[0]],c);
      face([9.5,14.5],[9.5,STEP],SOFFIT,[vaultH(9.5),vaultH(9.5)]);
      face([NORTH,14.5],[9.5,14.5],SOFFIT,[vaultH(NORTH),vaultH(9.5)]);
      face([24.8,STEP],[24.8,REAR],SOFFIT,[vaultH(24.8),vaultH(24.8)]);
      face([KN,STEP],[24.8,STEP],SOFFIT,[vaultH(KN),vaultH(24.8)]);
      face([NOOK_U,SIM_REAR+.25],[NOOK_U,REAR],SOFFIT,[vaultH(NOOK_U),vaultH(NOOK_U)]);
    }

    // ---------------------------------------------------------------- lighting: recessed cans, pendants, fans
    const cans=[];
    for(const u of [6,12,18.5,23.5])for(let v=4;v<46;v+=6.5){
      if(u<9.5&&v>14.5-1&&v<STEP+1)continue;
      if(u>=KN&&u<24.8&&v>STEP-.5)continue;
      if(u<KN&&v>STEP-1)continue;
      cans.push([u,v,'vault']);
    }
    for(let v=4;v<46;v+=6.5)cans.push([28,v,'vault']);
    for(let v=33;v<46;v+=6.5)cans.push([31.5,v,'vault']);
    for(const u of [3,7])for(const v of [17,21,25])cans.push([u,v,SOFFIT]);
    for(const u of [17.8,20.8,23.4])for(const v of [31,34.5,38,41.5,44.5])cans.push([u,v,SOFFIT]);
    for(const u of [36.5,40.5])for(const v of [32,36,40,44])cans.push([u,v,SOFFIT]);
    for(const [u,v] of [[33,7],[40,7],[33,11],[40,11]])cans.push([u,v,9.0]);
    for(const [u,v] of [[33,15.8],[38,15.8]])cans.push([u,v,8.6]);
    for(const [u,v] of [[32,20],[37,20],[42,20],[32,26],[37,26],[42,26]])cans.push([u,v,10.0]);
    if(draw)for(const [u,v,z] of cans){
      const fn=z==='vault'?(x=>vaultH(x)-.03):null;
      disc(B.lamp,u,v,typeof z==='number'?z-.03:0,.36,'#fff6e2',8,fn);
    }
    // pendants over the island
    if(draw)for(let i=0;i<6;i++){
      const v=31.9+i*1.75,u=22.4;
      cyl(B.decor,u,v,.025,5.6,SOFFIT,C.black,4,.025,false);
      cyl(B.decor,u,v,.16,5.4,5.6,C.black,8,.16);
      cyl(B.decor,u,v,.6,4.55,5.4,'#26272a',12,.16,false);
      cyl(B.decor,u,v,.62,4.5,4.56,'#b99a5a',12,.6,false);
      disc(B.lamp,u,v,4.52,.55,'#ffe6b5',12);
    }
    // ceiling fans (static)
    if(draw)for(const [u,v] of [[14,10],[21,25]]){
      const z=vaultH(u)-1.9;
      cyl(B.decor,u,v,.04,z,vaultH(u),C.mantel,4,.04,false);
      cyl(B.decor,u,v,.35,z-.3,z,'#4a3426',10,.3);
      for(let k=0;k<4;k++){const a=k*tau/4+.3;rbox(B.decor,u+Math.cos(a)*1.75,v+Math.sin(a)*1.75,3.2,.55,z-.2,z-.15,a,'#5a3a28');}
    }

    // ---------------------------------------------------------------- great room: fireplace wall (v = REAR)
    {
      const fu0=24.0,fu1=30.0,fz=REAR-.02;
      // shiplap panel up to the vault, stone surround, mantel, TV
      const topAtU=u=>vaultH(u)-.02;
      qd(B.solid,[23.4,fz,0],[30.4,fz,0],[30.4,fz,topAtU(30.4)],[23.4,fz,topAtU(23.4)],'shiplap');
      if(draw){
        for(let z=1;z<19;z+=.55)if(z<topAtU(23.4)-.2)qd(B.decor,[23.4,fz-.01,z],[30.4,fz-.01,z],[30.4,fz-.01,z+.04],[23.4,fz-.01,z+.04],'#9fae9f');
        abox(B.decor,fu0-.1,fz-.9,fu1+.1,fz,0,4.6,{s:'stone',t:'stone2'});
        // ledgestone: courses of stones in a few shades
        for(let r=0,z=.0;z<4.6;r++){
          const h=.42+.13*((r*5)%3)/2,top=Math.min(4.6,z+h);
          for(let u=fu0-.1;u<fu1+.1-.01;){
            const w=.9+((Math.floor(u*7)+r*3)%5)*.28,e=Math.min(fu1+.1,u+w),shade=['#b0ada5','#9a978f','#bdb9b0','#a3a099','#8c8a83'][(Math.floor(u*3)+r*2)%5];
            qd(B.decor,[u+.02,fz-.905,z+.02],[e-.02,fz-.905,z+.02],[e-.02,fz-.905,top-.02],[u+.02,fz-.905,top-.02],shade);
            u=e;
          }
          z=top;
        }
        abox(B.decor,25.2,fz-.93,28.8,fz-.9,.95,3.3,C.black);                  // firebox opening
        abox(B.decor,25.3,fz-.94,28.7,fz-.9,.95,1.25,'#2a1a14');
        for(const [u,w,h] of [[25.6,1.2,1.2],[26.9,1.3,1.6],[28,1.0,1.0]])abox(B.lamp,u,fz-.96,u+w,fz-.93,1.0,1.0+h,'#ff7a2a');
        abox(B.lamp,25.4,fz-.96,28.6,fz-.93,1.0,1.3,'#ffb347');
        for(let k=0;k<3;k++)rbox(B.decor,26+k*1.05,fz-.8,1.5,.22,1.0,1.28,.2*k,'#6a5a49');   // logs
        abox(B.decor,fu0-.4,fz-1.15,fu1+.4,fz,4.6,5.1,C.mantel);                  // mantel
        abox(B.decor,25.1,fz-.18,28.9,fz-.03,5.8,8.1,C.screen);                    // TV
        abox(B.lamp,25.2,fz-.185,28.8,fz-.17,5.9,8.0,'#15171c');
      }
      sol(27,REAR-.5,6.4,1.0,0);
    }

    // ---------------------------------------------------------------- furniture
    const stool=(u,v,rot,h=2.45)=>{
      if(draw){
        const co=Math.cos(rot),si=Math.sin(rot),R=(x,y)=>[u+x*co-y*si,v+x*si+y*co];
        for(const [x,y] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){const p=R(x,y);cyl(B.decor,p[0],p[1],.05,0,h,C.stoolFrame,5,.05,false);}
        rbox(B.decor,u,v,1.25,1.2,h,h+.14,rot,{s:C.stoolSlat,t:C.stoolSlat});
        rbox(B.decor,u,v,1.2,1.1,h*.45,h*.45+.05,rot,C.stoolFrame);
        const back=R(-.6,0);
        for(const dy of [-.5,.5]){const p=R(-.6,dy);cyl(B.decor,p[0],p[1],.05,h,h+1.55,C.stoolFrame,5,.05,false);}
        for(let k=0;k<3;k++)rbox(B.decor,back[0],back[1],.06,1.1,h+.35+k*.4,h+.65+k*.4,rot,C.stoolSlat);
      }
      sol(u,v,1.2,1.2,rot);
    };
    const pubTable=(u,v,r=1.55)=>{
      cyl(B.decor,u,v,r,3.35,3.5,C.pubTop,14);
      cyl(B.decor,u,v,.2,.3,3.35,C.pubBase,8,.2,false);
      cyl(B.decor,u,v,.9,.0,.3,C.pubBase,10,.9);
      sol(u,v,r*2-.3,r*2-.3,0);
      for(let k=0;k<4;k++){const a=k*tau/4+.6;stool(u+Math.cos(a)*(r+.95),v+Math.sin(a)*(r+.95),a+Math.PI);}
    };
    pubTable(13.4,18.6);pubTable(19.6,21.4);pubTable(14.6,25.2);pubTable(20.4,15.4);

    const armchair=(u,v,rot,c=C.arm)=>{
      rbox(B.decor,u,v,2.6,2.7,0,1.35,rot,c);
      const co=Math.cos(rot),si=Math.sin(rot);
      rbox(B.decor,u-co*1.15,v-si*1.15,.55,2.7,0,3.0,rot,c);
      for(const s of [-1,1])rbox(B.decor,u+si*s*1.2*-1,v+co*s*1.2,2.4,.35,0,2.0,rot,C.armDark);
      rbox(B.decor,u+co*.15,v+si*.15,1.9,2.0,1.35,1.75,rot,c);
      sol(u,v,2.7,2.7,rot);
    };
    const sofa=(u,v,rot,len=7,c=C.sofa,stripes=false)=>{
      rbox(B.decor,u,v,2.8,len,0,1.4,rot,c);
      const co=Math.cos(rot),si=Math.sin(rot);
      rbox(B.decor,u-co*1.2,v-si*1.2,.6,len,0,2.8,rot,c);
      for(const s of [-1,1])rbox(B.decor,u-si*s*(len/2-.2),v+co*s*(len/2-.2),2.8,.4,0,2.0,rot,C.armDark);
      if(stripes)for(let k=0;k<9;k++){const off=(k-4)*len/9.4;rbox(B.decor,u-si*off,v+co*off,2.82,.08,1.4,1.43,rot,C.stripe);}
      sol(u,v,2.8,len,rot);
    };
    const coffee=(u,v,rot,w=4.3,d=2.7)=>{
      rbox(B.decor,u,v,w,d,1.1,1.3,rot,C.wood);
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const co=Math.cos(rot),si=Math.sin(rot),px=x*(w/2-.25),py=y*(d/2-.25);
        rbox(B.decor,u+px*co-py*si,v+px*si+py*co,.22,.22,0,1.1,rot,C.woodDark);
      }
      sol(u,v,w,d,rot);
    };
    const rug=(u,v,w,d,rot=0)=>{
      rbox(B.decor,u,v,w,d,.03,.05,rot,C.rug);
      rbox(B.decor,u,v,w-1.2,d-1.2,.05,.065,rot,'#d9d3c6');
      for(let k=0;k<5;k++)rbox(B.decor,u,v-(d-2)/2+k*(d-2)/4,w-1.8,.2,.07,.075,rot,C.rugDark);
    };
    const tree=(u,v)=>{
      cyl(B.decor,u,v,1.15,0,1.9,C.planter,12,1.0,true);
      cyl(B.decor,u,v,.12,1.8,9.5,C.trunk,6,.07,false);
      const blobs=[[0,0,9.0,1.5],[.8,.3,8.0,1.3],[-.8,-.4,7.2,1.4],[.3,-.8,6.2,1.2],[-.5,.7,5.4,1.1],[.2,.2,10.0,1.0],[1.0,-.5,6.8,.9]];
      blobs.forEach(([a,b,z,r],i)=>ball(B.decor,u+a,v+b,z,r,i%2?C.leaf2:C.leaf,8,5));
      sol(u,v,2.3,2.3,0);
    };
    const framed=(u,v,z0,z1,w,at='v')=>{
      // picture on the north wall (u=NORTH): along v
      abox(B.decor,NORTH,v-w/2,NORTH+.12,v+w/2,z0,z1,'#2c2b29');
      abox(B.decor,NORTH+.12,v-w/2+.18,NORTH+.14,v+w/2-.18,z0+.18,z1-.18,'#b89b6c');
      abox(B.decor,NORTH+.14,v-w/2+.18,NORTH+.15,v+w/2-.18,z0+.18+(z1-z0)*.45,z1-.18,'#7fa6c4');
      abox(B.decor,NORTH+.14,v-w/2+.18,NORTH+.15,v+w/2-.18,z0+.18,z0+.18+(z1-z0)*.3,'#7a8f4c');
    };

    // ---- entry-end lounge (north-west corner)
    rug(6.2,7.4,8.2,6.0);
    sofa(2.2,7.0,0,7.4);                     // along the north wall, facing +u
    armchair(8.6,4.2,Math.PI,C.arm);armchair(8.6,10.4,Math.PI,C.arm);
    coffee(6.2,7.2,0);
    tree(11.2,2.7);
    framed(NORTH,7.4,4.2,7.2,3.6);
    // ---- arcade and darts along the north wall (under the soffit)
    {
      const arc=(v0,v1,body,screen,marq)=>{
        abox(B.decor,NORTH,v0,NORTH+2.4,v1,0,6.4,body);
        abox(B.lamp,NORTH+2.4,v0+.2,NORTH+2.45,v1-.2,3.7,5.5,screen);
        abox(B.lamp,NORTH+2.1,v0+.1,NORTH+2.4,v1-.1,5.6,6.3,marq);
        abox(B.decor,NORTH+1.9,v0+.1,NORTH+2.5,v1-.1,2.7,3.0,'#2a2d34');
        sol(NORTH+1.2,(v0+v1)/2,2.4,v1-v0,0);
      };
      arc(14.8,17.3,'#2b2740','#7a3fb8','#ff9a2a');
      arc(18.1,20.5,'#202431','#d8374f','#2f9ec9');
      arc(21.2,23.6,'#202431','#2f9ec9','#d8374f');
      for(const [v,cc] of [[19.3,'#e8e4da'],[22.4,'#e8e4da']]){
        [[.85,'#f2f2ee'],[.62,'#1c1c20'],[.42,'#d8374f'],[.2,'#f2f2ee']].forEach(([r,c2],k)=>{
          if(!draw)return;
          const ring=Array.from({length:14},(_,i)=>[NORTH+2.47+k*.012,v+r*Math.cos(i/14*tau),2.5+r*Math.sin(i/14*tau)]);
          for(let i=1;i<13;i++)qd(B.decor,ring[0],ring[i],ring[i+1],ring[0],c2);
        });
      }
      stool(4.3,16.6,Math.PI,2.45);stool(4.3,19.6,Math.PI,2.45);stool(4.3,22.8,Math.PI,2.45);
    }
    // ---- kitchen and bar along the north wall of the rear body (u = KN)
    {
      const u0=KN,depth=2.2;
      abox(B.decor,u0,28.7,u0+depth,42.4,0,2.95,{s:C.cab,t:C.cab});
      abox(B.decor,u0,28.7,u0+depth+.15,42.4,2.95,3.12,C.quartz);
      for(let v=29.5;v<42.2;v+=1.6)abox(B.decor,u0+depth,v,u0+depth+.02,v+.04,.2,2.7,C.cab2);
      for(let v=29.5;v<42.2;v+=1.6)abox(B.decor,u0+depth+.02,v+.7,u0+depth+.06,v+.9,2.2,2.5,C.steelDark);
      // backsplash
      qd(B.decor,[u0+.02,28.7,3.12],[u0+.02,42.4,3.12],[u0+.02,42.4,4.7],[u0+.02,28.7,4.7],'tile');
      // upper cabinets
      for(const [v0,v1] of [[28.7,32.4],[36.2,40.2]]){
        abox(B.decor,u0,v0,u0+1.45,v1,5.0,8.5,C.cab);
        for(let v=v0+(v1-v0)/2;v<v1-.1;v+=2)abox(B.decor,u0+1.45,v,u0+1.47,v+.04,5.1,8.4,C.cab2);
        abox(B.decor,u0+1.45,v0+.06,u0+1.5,v1-.06,5.05,8.45,C.cab);
        sol(u0+.7,(v0+v1)/2,1.4,v1-v0,0);
      }
      // sink
      abox(B.decor,u0+.35,33.6,u0+1.9,35.0,3.1,3.14,C.steelDark);
      cyl(B.decor,u0+.5,34.3,.04,3.1,3.9,C.steel,5,.04,false);
      // fridge: stainless French doors
      abox(B.decor,u0,42.6,u0+2.9,45.6,0,6.1,{s:C.steel,t:C.steel});
      abox(B.decor,u0+2.9,43.5,u0+2.93,43.55,.2,6.0,C.black);
      abox(B.decor,u0+2.92,43.0,u0+2.96,43.1,2.5,5.2,C.steelDark);abox(B.decor,u0+2.92,44.9,u0+2.96,45.0,2.5,5.2,C.steelDark);
      abox(B.decor,u0+2.92,43.15,u0+2.95,43.95,3.2,4.4,'#6e7478');
      abox(B.decor,u0,42.6,u0+1.4,45.6,6.1,8.5,C.cab);
      sol(u0+1.45,35.5,2.9,13.7,0);sol(u0+1.45,44.1,2.9,3.2,0);
      // island: two stepped slabs
      abox(B.decor,21.0,31.4,23.4,41.2,0,3.05,C.cab2);
      abox(B.decor,20.9,31.3,23.9,36.4,3.05,3.22,C.quartz);
      abox(B.decor,20.9,35.9,24.5,41.3,3.05,3.22,C.quartz);
      sol(22.7,36.3,3.6,10.0,0);
      for(const v of [33.0,35.4,37.8,40.2])stool(25.7,v,Math.PI,2.7);
      // bin
      cyl(B.decor,16.9,28.9,.55,0,1.9,'#b4b6b8',10);
    }
    // ---- bar-height tables are above; the fireside lounge
    // facing the fireplace (v = REAR), well back from the hearth and clear of the island and its stools (u <= 26.3)
    rug(30.2,38.0,8.0,9.4);
    sofa(30.2,32.6,Math.PI/2,6.4,C.sofa,true);
    coffee(30.2,36.6,0,4.3,2.7);
    armchair(28.0,39.8,0,C.arm);armchair(32.6,39.8,Math.PI,C.arm);

    // ---- TV on the TV wall
    abox(B.decor,P1-.28,4.4,P1-.12,8.7,3.8,6.4,C.screen);
    abox(B.lamp,P1-.285,4.45,P1-.275,8.65,3.85,6.35,'#101216');

    // ---- pool table nook
    {
      const u=39.0,v=37.2;
      rbox(B.decor,u,v,4.1,7.9,2.35,2.8,0,{s:C.poolFrame,t:C.woodDark});
      rbox(B.decor,u,v,3.2,6.9,2.8,2.84,0,C.felt);
      for(const [du,dv] of [[-1.2,-2.7],[1.2,-2.7],[-1.2,2.7],[1.2,2.7]])rbox(B.decor,u+du,v+dv,.7,.7,0,2.35,0,C.poolFrame);
      rbox(B.decor,u,v-2.7,.5,.5,0,2.35,0,C.poolFrame);
      const tri=[[0,0],[-.18,.31],[.18,.31],[-.36,.62],[0,.62],[.36,.62]];
      const cols=['#f1c40f','#2e6fd4','#d63b3b','#6b2f8a','#e07a1f','#2f8f4a'];
      tri.forEach(([a,b],i)=>ball(B.decor,u+a,v+1.6+b,2.9,.17,cols[i%6],6,4));
      ball(B.decor,u,v-1.8,2.9,.17,'#f4f2ee',6,4);
      rbox(B.decor,u-.5,v-.9,.05,4.8,2.95,3.0,.13,'#d9b88a');
      rbox(B.decor,u+.8,v-1.4,.05,4.6,2.95,3.0,-.07,'#d9b88a');
      sol(u,v,4.3,8.1,0);
      // sage wall: picture and cue rack on the golf room's east wall
      abox(B.decor,36.0,SIM_REAR+.25,38.2,SIM_REAR+.37,4.0,6.6,'#2c2b29');
      abox(B.decor,36.18,SIM_REAR+.37,38.02,SIM_REAR+.39,4.18,6.42,'#c9a46a');
      abox(B.decor,36.18,SIM_REAR+.37,38.02,SIM_REAR+.39,4.18,4.9,'#6f8d52');
      abox(B.decor,40.6,SIM_REAR+.25,42.4,SIM_REAR+.4,3.8,6.4,C.woodDark);
      for(const du of [41.0,41.5,42.0])cyl(B.decor,du,SIM_REAR+.5,.05,3.9,6.2,'#cfc2a4',5,.05,false);
    }
    // ---- exit signs
    abox(B.lamp,38.8,REAR-.3,39.6,REAR-.08,9.35,9.7,C.exit);

    // ---------------------------------------------------------------- golf simulator room
    {
      const v1=SIM_REAR-.27;
      abox(B.decor,30.0,v1-.5,Sw(v1)-.05,v1,0,9.8,C.panel);                      // padded impact wall
      abox(B.decor,31.9,v1-.52,41.6,v1-.5,1.4,8.6,C.screenWhite);                // screen
      abox(B.decor,31.7,v1-.56,41.8,v1-.5,1.2,1.4,'#1a1b1d');abox(B.decor,31.7,v1-.56,41.8,v1-.5,8.6,8.8,'#1a1b1d');
      abox(B.decor,31.7,v1-.56,31.9,v1-.5,1.4,8.6,'#1a1b1d');abox(B.decor,41.6,v1-.56,41.8,v1-.5,1.4,8.6,'#1a1b1d');
      for(let u=31;u<43;u+=3.0)abox(B.decor,u,v1-.51,u+.03,v1,0,9.8,'#3a3d42');
      rbox(B.decor,36.8,22.6,4.6,4.4,.03,.07,0,C.turfMat);
      ball(B.decor,36.8,22.6,.2,.12,'#e4f03a',6,4);
      cyl(B.decor,36.6,24.0,.35,9.55,9.95,'#d4d6d8',8,.3);abox(B.decor,35.9,23.7,37.4,24.3,9.8,10.0,'#3b3e43');
      // window ledge on the TV wall
      abox(B.decor,P1+.25,19.8,P1+1.1,27.3,3.45,3.62,C.woodDark);
      abox(B.decor,P1+.25,19.8,P1+.5,27.3,7.2,7.5,C.woodDark);
      sol(36.7,v1-.3,11.5,1,0);
    }
    // ---------------------------------------------------------------- restrooms (inferred)
    {
      const room=(u0,u1)=>{
        // vanity on the west wall near the door, two stalls at the far end
        abox(B.decor,u0,.9,u0+1.8,4.1,0,2.9,C.cab);abox(B.decor,u0,.9,u0+1.9,4.1,2.9,3.05,C.quartz);
        abox(B.decor,u0,1.0,u0+.07,4.0,3.5,6.4,'#aeb7b9');
        for(const v of [1.9,3.2])cyl(B.decor,u0+1.0,v,.42,2.95,3.0,'#f1f1ee',8);
        sol(u0+.95,2.5,1.9,3.2,0);
        for(const [v0,v1] of [[6.6,9.1],[9.1,11.6]]){
          abox(B.decor,u0+2.4,v1-.03,u1-.2,v1+.03,.9,6.3,'#b7b3a9');
          cyl(B.decor,u1-1.0,(v0+v1)/2,.65,0,1.25,'#f4f4f1',8,.45);
          abox(B.decor,u1-.55,(v0+v1)/2-.45,u1-.2,(v0+v1)/2+.45,0,1.9,'#f4f4f1');
          sol((u0+2.4+u1-.2)/2,v1,(u1-u0)-2.6,.4,0);
        }
      };
      room(P1+.25,36.45);room(36.95,Sw(8));
      abox(B.decor,41.55,14.3,41.95,17.2,0,.2,'#a39e92');
    }

    // ---------------------------------------------------------------- doors (animated groups)
    if(draw){
      const doors=[
        {id:'entry',kind:'slide',u:16.0,v:FRONT,w:3.2,dir:[-1,0],across:[0,1],reach:6,glass:true,center:[16,FRONT]},
        {id:'patio',kind:'slide',u:39.2,v:REAR,w:3.0,dir:[-1,0],across:[0,-1],reach:6,glass:true,center:[39.2,REAR]},
        {id:'restW',kind:'swing',hinge:[31.3,14.0],dir:[1,0],w:3.0,reach:3.8,center:[32.8,14.0]},
        {id:'restM',kind:'swing',hinge:[41.3,14.0],dir:[-1,0],w:3.0,reach:3.8,center:[39.8,14.0]},
        {id:'sim',kind:'swing',hinge:[32,17.5],dir:[1,0],w:3.0,reach:3.8,center:[33.5,17.5]},
        {id:'closet',kind:'swing',hinge:[41.3,14.5],dir:[0,1],w:2.5,reach:3.2,center:[41.3,15.75]}
      ];
      for(const door of doors){
        const grp=new T.Group(),leaf=new Batch(),gl=new Batch();
        grp.matrixAutoUpdate=false;
        const hx=door.kind==='slide'?door.u-door.dir[0]*door.w/2:door.hinge[0],hy=door.kind==='slide'?door.v-door.dir[1]*door.w/2:door.hinge[1];
        const base=[hx,hy];
        // leaf in hinge-local (u,v) offsets: build with quads using pseudo-world (offset) coordinates
        const rq=(a,b,c,d,color,target=leaf)=>target.quad(a,b,c,d,col(color));
        const along=(s)=>[door.dir[0]*s,door.dir[1]*s];
        const acr=door.dir[0]!==0?[0,1]:[1,0];
        const T0=.09;
        const slab=(s0,s1,z0,z1,color,tgt=leaf,off=0)=>{
          const p=(s,z,o)=>{const a=along(s);return [a[0]+acr[0]*o,a[1]+acr[1]*o,z];};
          for(const o of [off-T0,off+T0])rq(p(s0,z0,o),p(s1,z0,o),p(s1,z1,o),p(s0,z1,o),color,tgt);
          rq(p(s0,z1,off-T0),p(s1,z1,off-T0),p(s1,z1,off+T0),p(s0,z1,off+T0),color,tgt);
          rq(p(s1,z0,off-T0),p(s1,z0,off+T0),p(s1,z1,off+T0),p(s1,z1,off-T0),color,tgt);
          rq(p(s0,z0,off-T0),p(s0,z0,off+T0),p(s0,z1,off+T0),p(s0,z1,off-T0),color,tgt);
        };
        if(door.glass){
          slab(0,.22,0,7.1,'glassFrame');slab(door.w-.22,door.w,0,7.1,'glassFrame');
          slab(0,door.w,0,.4,'glassFrame');slab(0,door.w,6.7,7.1,'glassFrame');
          const p=(s,z)=>{const a=along(s);return [a[0],a[1],z];};
          gl.quad(p(.22,.4),p(door.w-.22,.4),p(door.w-.22,6.7),p(.22,6.7),col('#ffffff'));
          slab(.5,.62,3.0,3.2,'steelDark');
        }else{
          slab(0,door.w,0,6.85,'doorWood');
          slab(door.w-.45,door.w-.3,3.0,3.2,'steelDark');
        }
        const mesh=leaf.mesh(T,ctx.materials.solid),gmesh=gl.mesh(T,ctx.materials.glass);
        for(const m of [mesh,gmesh])if(m){m.frustumCulled=false;grp.add(m);}
        gmesh&&(gmesh.renderOrder=2);
        ctx.doorGroup.add(grp);
        // matrix: hinge-local (du,dv,z) -> THREE
        ctx.doors.push({...door,grp,base,open:0,sign:1,w:door.w});
      }
    }

    if(draw){
      for(const k of ['solid','decor','lamp','glass'])ctx.batches[k]=B[k];
    }
    if(collect)built=true;
  }

  // Pivot matrix: hinge-local (du,dv,z) -> THREE, with the leaf turned by angle about the hinge (in u,v) and slid by (su,sv).
  function setLeaf(T,door,datum,angle,su,sv){
    const f=frame();
    const w=toWorld(door.base[0]+su,door.base[1]+sv);
    const ca=Math.cos(angle),sa=Math.sin(angle);
    // local rotation then the frame map: x'=ax*du+ay*dv, z'=ay*du-ax*dv
    const A=new T.Matrix4().set(f.ax,f.ay,0,w[0], 0,0,1,datum, f.ay,-f.ax,0,w[1], 0,0,0,1);
    const R=new T.Matrix4().set(ca,-sa,0,0, sa,ca,0,0, 0,0,1,0, 0,0,0,1);
    door.grp.matrix.copy(A).multiply(R);
    door.grp.matrixWorldNeedsUpdate=true;
  }

  // ------------------------------------------------------------------ build and sync
  function build(host,T){
    const datum=clubDatum();
    const materials={
      solid:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
      glass:new T.MeshStandardMaterial({color:'#bcd5de',transparent:true,opacity:.26,roughness:.08,metalness:.1,depthWrite:false,side:T.DoubleSide}),
      lamp:Object.assign(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),{defines:{ENV_EXEMPT:''}})
    };
    materials.solid.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;','vec3 totalEmissiveRadiance = emissive * vColor;');};
    const group=new T.Group();group.name='clubhouseInterior';
    const doorGroup=new T.Group();
    const ctx={T,datum,materials,batches:{},doors:[],doorGroup};
    built=false;layout(ctx);
    const meshes={solid:ctx.batches.solid.mesh(T,materials.solid),decor:ctx.batches.decor.mesh(T,materials.solid),
      lamp:ctx.batches.lamp.mesh(T,materials.lamp),glass:ctx.batches.glass.mesh(T,materials.glass)};
    for(const [k,m] of Object.entries(meshes))if(m){m.frustumCulled=false;group.add(m);if(k==='glass')m.renderOrder=2;}
    group.add(doorGroup);
    for(const d of ctx.doors)setLeaf(T,d,datum,0,d.kind==='slide'?d.across[0]*.16:0,d.kind==='slide'?d.across[1]*.16:0);
    group.visible=false;host.scene.add(group);
    const triangles=Object.values(ctx.batches).reduce((n,b)=>n+b.pos.length/9,0);
    return {host,scene:host.scene,group,materials,datum,doors:ctx.doors,triangles,
      lampMaterial:materials.lamp,solidMaterial:materials.solid,glassMaterial:materials.glass,
      dispose(){host.scene.remove(group);group.traverse(m=>{if(m.isMesh)m.geometry.dispose();});for(const m of Object.values(materials))m.dispose();}};
  }

  function applyLighting(b){
    const l=HouseInterior.lighting();
    const lampLevel=.35+.65*l.lamps;
    b.lampMaterial.color.setScalar(lampLevel);
    const warm=l.lamps,fill=.13*Math.min(1,l.daylight*1.5);
    b.solidMaterial.emissive.setRGB(fill+.42*warm,fill+.36*warm,fill+.27*warm);
    b.glassMaterial.opacity=.26+.2*(1-l.daylight);
    b.glassMaterial.color.set(l.daylight>.2?'#c5dde6':'#f5d9a8');
    state.lastLighting=l;
  }

  function setShell(host,hidden){
    if(hidden||state.shellHidden){
      state.shellFrame=(state.shellFrame+1)%24;
      if(state.shellScene!==host.scene||state.shellFrame===0||state.shellHidden!==hidden){
        state.shells=[];host.scene.traverse(o=>{if(o.userData&&o.userData.clubShell)state.shells.push(o);});
        state.shellScene=host.scene;
      }
    }
    for(const m of state.shells)m.visible=!hidden;
    state.shellHidden=hidden;
  }

  const areas=[
    ['Restrooms',(u,v)=>u>P1&&v<14.2],['Restroom hall',(u,v)=>u>P1&&v>=14.2&&v<17.5],['Golf simulator',(u,v)=>u>P1&&v>=17.5&&v<SIM_REAR],
    ['Pool room',(u,v)=>u>=NOOK_U&&v>=SIM_REAR],['Kitchen & bar',(u,v)=>u>=KN&&u<25&&v>=STEP&&v<45],
    ['Fireside lounge',(u,v)=>u>=21&&u<NOOK_U&&v>=33],['Arcade & darts',(u,v)=>u<10&&v>=14&&v<STEP],
    ['Entry lounge',(u,v)=>u<12&&v<14],['Great room',()=>true]
  ];
  const areaAt=(u,v)=>areas.find(a=>a[1](u,v))[0];
  const notes={
    'Great room':'Vaulted ceiling, two fans, high-top tables. Layout estimated from interior photos.',
    'Fireside lounge':'See-through fireplace with a TV above it, two-story glass on both sides.',
    'Kitchen & bar':'Dark shaker cabinets, quartz island, stainless fridge, black pendants.',
    'Arcade & darts':'An arcade cabinet and two electronic dartboards.',
    'Pool room':'Pool table, with the patio door to the terrace.',
    'Golf simulator':'Impact screen, turf and a pass-through window to the great room.',
    'Restrooms':'Inferred: not shown in the photos.','Restroom hall':'Inferred: not shown in the photos.'
  };
  function ensureBadge(){
    if(state.badge)return state.badge;
    const el=document.createElement('div');
    el.id='clubhouseBadge';el.className='interior-badge';el.hidden=true;el.setAttribute('role','status');
    el.innerHTML='<button type="button" class="ib-head" aria-expanded="false" title="Show room details"><strong class="ib-room"></strong><span class="ib-level"></span><span class="ib-more" aria-hidden="true">i</span></button><div class="ib-detail"><span class="ib-note"></span><span class="ib-prov"></span></div>';
    let open=false;try{open=localStorage.getItem('ohInteriorBadgeOpen')==='1';}catch(e){}
    const head=el.querySelector('.ib-head');
    const setOpen=v=>{open=v;el.classList.toggle('open',v);head.setAttribute('aria-expanded',String(v));head.title=v?'Hide room details':'Show room details';try{localStorage.setItem('ohInteriorBadgeOpen',v?'1':'0');}catch(e){}};
    setOpen(open);
    head.addEventListener('click',e=>{e.stopPropagation();setOpen(!open);});
    for(const t of ['pointerdown','mousedown','touchstart'])el.addEventListener(t,e=>e.stopPropagation());
    (document.getElementById('walkCrosshair')?.parentElement||document.body).appendChild(el);state.badge=el;return el;
  }
  function updateBadge(show,name){
    const el=ensureBadge();
    el.hidden=!show;
    if(!show){state.badgeKey='';return;}
    if(name===state.badgeKey)return;
    state.badgeKey=name;state.area=name;
    el.querySelector('.ib-room').textContent=name;
    el.querySelector('.ib-level').textContent='Clubhouse';
    el.querySelector('.ib-note').textContent=notes[name]||'';
    el.querySelector('.ib-prov').innerHTML=typeof srcBadge==='function'?srcBadge('illus','Estimated from seven interior photos'):'';
  }

  function sync(host,T,terrain){
    if(!enabled()){if(state.built)deactivate();return;}
    const player=walkView.active?walkView.point:null;
    if(!player||!nearView(player)){if(state.active||state.built?.group.visible)deactivate();return;}
    if(!state.built||state.built.host!==host||state.built.scene!==host.scene){
      state.built?.dispose();
      state.built=build(host,T);
    }
    const datum=clubDatum();
    if(Math.abs(state.built.datum-datum)>.001){state.built.dispose();state.built=build(host,T);}
    const b=state.built;
    const [u,v]=toLocal(player);
    const wantInterior=inside([u,v],FOOT);
    b.group.visible=true;
    // the yard's grass blades would stand up through the floor
    if(host.verge&&!host.verge.clubWrapped){const update=host.verge.update;host.verge.update=(x,y,vis)=>update(x,y,vis&&!state.hideGrass);host.verge.clubWrapped=true;}
    state.hideGrass=wantInterior;
    setShell(host,wantInterior);
    state.active=wantInterior;
    // for the audio: indoors the outdoors is muffled, a little less while an outside door stands open
    state.sheltered=wantInterior?1-.45*Math.max(0,...b.doors.filter(d=>d.kind==='slide').map(d=>d.open)):0;
    applyLighting(b);
    animateDoors(b,[u,v],T);
    updateBadge(wantInterior,wantInterior?areaAt(u,v):'');
    return wantInterior;
  }
  function deactivate(){
    if(state.built){state.built.group.visible=false;setShell(state.built.host,false);}
    state.active=false;state.sheltered=0;updateBadge(false,'');
  }
  function animateDoors(b,p,T){
    const now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-(state.time||now)));state.time=now;
    let moving=false;
    for(const d of b.doors){
      const dist=Math.hypot(p[0]-d.center[0],p[1]-d.center[1]);
      const want=dist<d.reach?1:0;
      if(want&&d.open<.02&&d.kind==='swing'){
        // swing away from the visitor: choose the sense that points the open leaf away from them
        const away=[d.center[0]-p[0],d.center[1]-p[1]];
        const rot=a=>[d.dir[0]*Math.cos(a)-d.dir[1]*Math.sin(a),d.dir[0]*Math.sin(a)+d.dir[1]*Math.cos(a)];
        const plus=rot(Math.PI/2),minus=rot(-Math.PI/2);
        d.sign=(plus[0]*away[0]+plus[1]*away[1])>=(minus[0]*away[0]+minus[1]*away[1])?1:-1;
      }
      const rate=d.kind==='slide'?1.3:2.8;
      const next=d.open+Math.sign(want-d.open)*Math.min(Math.abs(want-d.open),rate*dt);
      if(next!==d.open)moving=true;
      d.open=next;
      const e=d.open*d.open*(3-2*d.open);
      if(d.kind==='slide')setLeaf(T,d,b.datum,0,d.dir[0]*e*(d.w-.1)+d.across[0]*.16,d.dir[1]*e*(d.w-.1)+d.across[1]*.16);
      else setLeaf(T,d,b.datum,d.sign*e*1.7,0,0);
    }
    state.animating=moving;
  }
  const needsFrame=()=>state.animating===true;

  // ------------------------------------------------------------------ named spots (check mode): [u, v, look u, look v]
  const spots={
    'club-entry':[15.8,1.6,27,46],'club-lounge':[14.5,7.5,3.5,8],'club-arcade':[9,14.5,1.5,21],'club-tables':[17,8,19,34],
    'club-kitchen':[19.7,45,3,17],'club-island':[26.5,31,21,40],'club-fire':[27,30,27,46],'club-pool':[35,31.2,41,45],
    'club-golf':[30.8,18.6,38,28.8],'club-hall':[30.5,15.8,43,15.8],'club-rest':[30.9,13.0,30.6,2.5],'club-door':[16,-9,16,10]
  };
  function goTo(name){
    const s=spots[name];if(!s||typeof walkView==='undefined')return false;
    const w=toWorld(s[0],s[1]),look=toWorld(s[2],s[3]);
    walkView.point=w;walkView.air=null;
    walkView.yaw=Math.atan2(look[0]-w[0],look[1]-w[1]);walkView.pitch=.04;
    ensureSolids();
    walkView.ground=walkFloor(w);
    return true;
  }

  return {enabled,near,canWalk,floorAt,sync,needsFrame,spots,goTo,areaAt,toLocal,toWorld,footprint:FOOT,vaultH,
    solidCount:()=>{ensureSolids();return solids.length;},solids:()=>{ensureSolids();return solids.map(s=>({...s}));},sheltered:()=>state.sheltered||0,
    state:()=>({built:!!state.built,active:state.active,shellHidden:state.shellHidden,area:state.area,lighting:state.lastLighting??null,
      triangles:state.built?.triangles??0,shellMeshes:state.shells.length})};
})();
