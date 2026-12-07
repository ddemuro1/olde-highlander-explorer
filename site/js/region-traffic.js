/* Olde Highlander Explorer: region-traffic.js. Loaded in order by index.html; classic script sharing global scope.
   Traffic and people on the mapped roads beyond the modeled neighborhood (data/traffic-network.js, built from
   OpenStreetMap by tools/build-traffic.js), the way a city-builder shows its region: thousands of vehicles
   for the cost of a few draw calls.

   How it stays cheap: each route (one direction of travel along a chain of mapped roads) is driven once, at
   load, with a speed profile (class limit, slower through bends and minor junctions, gentle acceleration),
   and its positions are stored at even time steps in one float texture. A vehicle is then just four numbers
   (route, starting offset, lane, rank); the vertex shader reads its position for the current clock from the
   texture. Nothing moves on the CPU per frame and nothing interacts: vehicles on a route keep their time
   spacing, so they bunch at slow spots and spread out on open road without overtaking.

   Volumes are estimated busiest-hour flows by road class, not traffic counts. The time of day thins them
   with the same daily curves as the neighborhood (activityProfile in residents.js): each vehicle has a rank
   and only ranks under the hour's level are drawn. Roads inside the modeled neighborhood are left to the
   detailed simulation (neighborhood-motion.js), cut exactly where the backdrop stops painting them. */
'use strict';
const RegionTraffic=(()=>{
  const W=4096; // texels per row of the route texture
  // Estimated busiest-hour vehicles per lane per hour, and which daily curve applies.
  const classes={
    motorway:{flow:1300,group:0},trunk:{flow:750,group:0},primary:{flow:500,group:0},
    motorway_link:{flow:280,group:0},trunk_link:{flow:220,group:0},primary_link:{flow:160,group:0},
    secondary:{flow:340,group:1},tertiary:{flow:200,group:1},secondary_link:{flow:120,group:1},tertiary_link:{flow:90,group:1},
    unclassified:{flow:60,group:2},residential:{flow:22,group:2},living_street:{flow:8,group:2}
  };
  const widths={motorway:76,trunk:62,primary:50,secondary:42,tertiary:34,residential:28,unclassified:26};
  const hash=(a,b=0)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;};
  // Radical inverse: ranks that keep a route's remaining vehicles evenly spaced as the level drops.
  const spread=k=>{let r=0,f=.5;for(;k;k>>=1,f/=2)if(k&1)r+=f;return r;};
  const paints=['#d8d5ca','#9fa6aa','#2f3436','#365568','#a54c45','#738979','#727481','#c2a680','#eeeeea',
    '#5b3e3a','#27435e','#8d8f8c','#3e5a49','#b79a6a','#1f2224','#f0efe9'];
  const shapes=[[1,1,1],[1.08,1.18,1.13],[.97,.9,1],[1.04,1.1,1.06],[.95,.95,.88],[1.06,1.16,1.1]];
  const shirts=['#57768b','#ad695b','#d6aa5d','#5f8a63','#79758f','#c05f4d','#40808c','#9a6f9c','#e2dccd','#33475e'];

  // ---- routes: cut where the neighborhood takes over, drive them, store positions by time ----
  function resample(flat,step){
    const out=[];
    for(let i=2;i<flat.length;i+=2){
      const ax=flat[i-2],ay=flat[i-1],bx=flat[i],by=flat[i+1],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/step));
      for(let k=i===2?0:1;k<=n;k++)out.push([ax+(bx-ax)*k/n,ay+(by-ay)*k/n]);
    }
    return out;
  }
  const stationsOf=pts=>{const s=[0];for(let i=1;i<pts.length;i++)s.push(s[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return s;};
  // Positions every `dt` seconds along a piece, after a speed profile.
  function drive(pts,top,{minor,junctions}){
    const s=stationsOf(pts),n=pts.length,v=new Float64Array(n);
    let j=0;
    for(let i=0;i<n;i++){
      const a=pts[Math.max(0,i-3)],p=pts[i],b=pts[Math.min(n-1,i+3)];
      const h1=Math.atan2(p[0]-a[0],p[1]-a[1]),h2=Math.atan2(b[0]-p[0],b[1]-p[1]);
      const bend=i>0&&i<n-1?Math.abs(Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1))):0;
      let limit=Math.max(Math.min(top,14),top/(1+2.2*bend));
      // Minor roads ease off through each junction.
      if(minor){
        while(j<junctions.length-1&&junctions[j+1]<=s[i])j++;
        for(const k of [j,j+1])if(k<junctions.length){const d=Math.abs(junctions[k]-s[i]);if(d<70)limit=Math.min(limit,16+d*.32);}
      }
      v[i]=limit;
    }
    for(let i=n-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+2*(s[i+1]-s[i])*7));
    for(let i=1;i<n;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]**2+2*(s[i]-s[i-1])*4.5));
    const t=[0];for(let i=1;i<n;i++)t.push(t[i-1]+2*(s[i]-s[i-1])/(v[i]+v[i-1]));
    return {t,duration:t[n-1]};
  }
  function timeSamples(pts,t,dt){
    const out=[],count=Math.max(2,Math.floor(t.at(-1)/dt)+1);
    let i=0;
    for(let k=0;k<count;k++){
      const time=Math.min(t.at(-1),k*dt);
      while(i<t.length-2&&t[i+1]<time)i++;
      const f=(time-t[i])/((t[i+1]-t[i])||1);
      out.push([pts[i][0]+(pts[i+1][0]-pts[i][0])*f,pts[i][1]+(pts[i+1][1]-pts[i][1])*f]);
    }
    return out;
  }
  // Splits a route where its samples fall inside the modeled neighborhood.
  function cut(pts,keep){
    const pieces=[];let run=[];
    for(const p of pts){if(keep(p))run.push(p);else{if(run.length>1)pieces.push(run);run=[];}}
    if(run.length>1)pieces.push(run);
    return pieces;
  }

  let prepared=null;
  function prepare(D,height,budget){
    const net=TRAFFIC_NETWORK;
    const [west,north,east,south]=community.extent;
    const cx=(west+east)/2,cy=(north+south)/2;
    const outside=([x,y])=>Math.max(0,west-x,x-east)+Math.max(0,north-y,y-south); // rough distance from the model
    // Exactly where the backdrop stops painting a road (surroundings()), so traffic follows the painted roads.
    // And only over the mapped ground: the backdrop gives way to haze near the edge of its square.
    const edge=D.half*.94,onMap=([x,y])=>Math.abs(x-D.center[0])<edge&&Math.abs(y-D.center[1])<edge;
    const keepRoad=p=>onMap(p)&&!(D.modeled(p)&&(D.nearStreet(p[0],p[1],45)||D.inMask(p)));
    const keepWalk=p=>!D.modeled(p)&&!D.inMask(p);
    const texels=[],cars=[],trucks=[],walkers=[];
    let wanted=0;
    const add=samples=>{const start=texels.length/4;for(const [x,y] of samples)texels.push(x,height(x,y),y,0);return start;};
    for(const route of net.drive){
      const kind=classes[route.c]?route.c:'residential',info=classes[kind],minor=info.group===2||kind.endsWith('_link');
      // Small streets far out are a pixel or two: leave them off.
      if(info.group===2&&Math.hypot(route.p[0]-cx,route.p[1]-cy)>11000&&Math.hypot(route.p.at(-2)-cx,route.p.at(-1)-cy)>11000)continue;
      const pts=resample(route.p,10),s=stationsOf(pts);
      // Map junction stations (along the whole route) onto each piece.
      const index=new Map(pts.map((p,i)=>[p,i]));
      for(const piece of cut(pts,keepRoad)){
        const s0=s[index.get(piece[0])],s1=s[index.get(piece.at(-1))];
        if(s1-s0<260)continue;
        const top=route.v*1.4667*(.97+.06*hash(route.p[0],route.p[1]));
        const {t,duration}=drive(piece,top,{minor,junctions:route.j.filter(x=>x>s0&&x<s1).map(x=>x-s0)});
        const dt=Math.min(1,Math.max(.4,30/top));
        const samples=timeSamples(piece,t,dt),start=add(samples);
        const lanes=route.n||1,width=widths[kind]||26;
        // Two-way roads: the right half; a one-way carriageway: its lanes about the centerline.
        const laneAt=i=>route.two?(lanes>1?width*.08+i*11:width*.24):(i-(lanes-1)/2)*11.5;
        const expected=info.flow*lanes*duration/3600;
        wanted+=expected;
        const seed=hash(start,samples.length);
        const count=Math.floor(expected)+(hash(start,7)<expected%1?1:0);
        for(let k=0;k<count;k++){
          const r=hash(start+k,11),truck=kind==='motorway'&&r<.14||kind==='trunk'&&r<.08;
          const car={start,count:samples.length,dt,group:info.group,
            phase:(k+.15+.7*hash(start,k))/count*duration,lane:laneAt(k%lanes),
            rank:(spread(k+1)+seed)%1,look:hash(start+k,23)};
          (truck?trucks:cars).push(car);
        }
      }
    }
    // People: footpaths and trails near the neighborhood, and the sidewalks of nearby streets.
    const commercial=D.areas.filter(a=>a.kind==='commercial'||a.kind==='park').map(a=>a.box);
    const busy=([x,y])=>commercial.some(([l,t,r,b])=>x>l-300&&x<r+300&&y>t-300&&y<b+300)?3:1;
    const walkRoutes=[...net.walk.map(w=>({p:w.p,side:1.5,rate:9})),
      ...net.drive.filter(r=>['residential','tertiary','unclassified','secondary'].includes(r.c))
        .map(r=>({p:r.p,side:(widths[r.c]||28)/2+5,rate:r.c==='residential'?3:2}))];
    for(const w of walkRoutes){
      const pts=resample(w.p,10);
      for(const piece of cut(pts,p=>keepWalk(p)&&outside(p)<2600)){
        const s=stationsOf(piece),L=s.at(-1);
        if(L<150)continue;
        const speed=4.3,t=s.map(x=>x/speed),dt=2.5;
        const samples=timeSamples(piece,t,dt),start=add(samples),duration=t.at(-1);
        const mid=piece[piece.length>>1];
        const expected=w.rate*busy(mid)*L/5280;
        const count=Math.floor(expected)+(hash(start,3)<expected%1?1:0),seed=hash(start,5);
        for(let k=0;k<count;k++)walkers.push({start,count:samples.length,dt,group:3,
          phase:(k+.5*hash(start,k))/count*duration,lane:w.side*(hash(start+k,9)<.5?1:-1),
          rank:(spread(k+1)+seed)%1,look:hash(start+k,29),speed:.9+.25*hash(start+k,31)});
      }
    }
    // Over the graphics budget: keep each route's lowest ranks (still evenly spaced).
    const trim=(list,cap)=>{
      if(list.length<=cap)return list;
      const cutoff=list.map(c=>c.rank).sort((a,b)=>a-b)[cap];
      return list.filter(c=>c.rank<cutoff);
    };
    const vehicles=cars.length+trucks.length,share=Math.min(1,budget.cars/Math.max(1,vehicles));
    return {texels:new Float32Array(texels),cars:trim(cars,Math.round(cars.length*share)),
      trucks:trim(trucks,Math.round(trucks.length*share)),walkers:trim(walkers,budget.walkers),
      wanted:Math.round(wanted),rows:Math.ceil(texels.length/4/W)};
  }

  // ---- geometry: local x to the right, y up, z forward, in feet ----
  function solid(){
    const pos=[],col=[],paint=[];
    const quad=(a,b,c,d,shade,painted)=>{for(const p of [a,b,c,a,c,d]){pos.push(...p);col.push(...shade);paint.push(painted);}};
    // A box from (x0,y0,z0) to (x1,y1,z1), with an optional narrower top (inset) for a cabin.
    function box([x0,y0,z0],[x1,y1,z1],tone,painted,inset=[0,0,0,0]){
      const [ix,izb,izf]=inset,tone3=k=>tone.map(c=>c*k);
      const A=[x0,y0,z0],B=[x1,y0,z0],C=[x1,y0,z1],Dd=[x0,y0,z1];
      const E=[x0+ix,y1,z0+izb],F=[x1-ix,y1,z0+izb],G=[x1-ix,y1,z1-izf],H=[x0+ix,y1,z1-izf];
      quad(E,F,G,H,tone3(1),painted);            // top
      quad(A,Dd,H,E,tone3(.8),painted);          // left
      quad(C,B,F,G,tone3(.86),painted);          // right
      quad(Dd,C,G,H,tone3(.74),painted);         // front
      quad(B,A,E,F,tone3(.7),painted);           // back
    }
    return {pos,col,paint,box};
  }
  function carGeometry(T){
    const g=solid(),w=[1,1,1],glass=[.33,.42,.47],tyre=[.16,.18,.18];
    g.box([-3.1,.75,-7.2],[3.1,3.35,7.2],w,1);
    g.box([-2.92,3.35,-4.6],[2.92,4.95,3.9],glass,0,[.42,1.35,1.9]);
    g.box([-2.45,4.94,-3.2],[2.45,5.02,2.0],w,1);
    for(const sx of [-1,1])for(const z of [-4.5,4.4])g.box([sx>0?3.0:-3.2,0,z-1.05],[sx>0?3.2:-3.0,2.05,z+1.05],tyre,0);
    return finish(T,g);
  }
  function truckGeometry(T){
    const g=solid(),w=[1,1,1],cab=[.82,.84,.86],glass=[.33,.42,.47],tyre=[.16,.18,.18];
    g.box([-4.1,3.6,-30],[4.1,13.4,9.5],[.94,.94,.92],0);   // trailer, painted light
    g.box([-4,1.2,10.5],[4,7.6,21.5],w,1);                 // cab, in the vehicle's color
    g.box([-3.9,7.6,15.5],[3.9,10.2,21.2],glass,0,[.2,0,.8]);
    g.box([-3.2,1.2,-30],[3.2,3.6,10.5],cab,0);
    for(const sx of [-1,1])for(const z of [-26,-21,4,18])g.box([sx>0?3.9:-4.2,0,z-1.6],[sx>0?4.2:-3.9,3.3,z+1.6],tyre,0);
    return finish(T,g);
  }
  function walkerGeometry(T){
    const g=solid();
    g.box([-.37,0,-.27],[.37,2.95,.27],[.24,.27,.31],0);
    g.box([-.51,2.9,-.31],[.51,4.66,.31],[1,1,1],1);
    g.box([-.28,4.65,-.27],[.28,5.55,.27],[.76,.6,.48],0);
    return finish(T,g);
  }
  function finish(T,g){
    const geo=new T.InstancedBufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(g.col,3));
    geo.setAttribute('paint',new T.Float32BufferAttribute(g.paint,1));
    return geo;
  }
  // Lamp sprites: a camera-facing quad per lamp, kind +1 headlight, -1 taillight.
  function lampGeometry(T,spots){
    const pos=[],corner=[],kind=[];
    for(const [x,y,z,k] of spots)for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      pos.push(x,y,z);corner.push(u,v);kind.push(k);
    }
    const geo=new T.InstancedBufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('corner',new T.Float32BufferAttribute(corner,2));
    geo.setAttribute('lampKind',new T.Float32BufferAttribute(kind,1));
    return geo;
  }

  // ---- shaders ----
  const common=`
    uniform highp sampler2D uPath;
    uniform float uTime;
    uniform vec4 uLevel;
    attribute vec4 aRoute;   // first texel, texel count, seconds per texel, daily-curve group
    attribute vec4 aCar;     // starting offset (s), lane offset (ft), rank, look
    attribute vec3 aSize;
    vec3 pathAt(float i){int k=int(i);return texelFetch(uPath,ivec2(k-(k/${W})*${W},k/${W}),0).xyz;}
    float rtFade;vec3 rtFwd;vec3 rtRight;
    vec3 routePoint(float pace){
      float last=aRoute.y-1.,duration=last*aRoute.z;
      float u=mod(uTime*pace+aCar.x,duration);
      float fi=u/aRoute.z,i0=min(floor(fi),last-1.);
      vec3 p=mix(pathAt(aRoute.x+i0),pathAt(aRoute.x+i0+1.),fi-i0);
      vec3 a=pathAt(aRoute.x+max(i0-1.,0.)),b=pathAt(aRoute.x+min(i0+2.,last));
      vec3 d=b-a;rtFwd=length(d)>.01?normalize(d):vec3(0.,0.,1.);
      rtRight=normalize(vec3(-rtFwd.z,0.,rtFwd.x));
      float level=aRoute.w<.5?uLevel.x:aRoute.w<1.5?uLevel.y:aRoute.w<2.5?uLevel.z:uLevel.w;
      rtFade=aCar.z<level?clamp(min(u,duration-u)/1.6,0.,1.):0.;
      return p+rtRight*aCar.y;
    }`;
  function bodyMaterial(T,uniforms,walker){
    const m=new T.MeshBasicMaterial({vertexColors:true,fog:true,side:T.DoubleSide});
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms);
      s.vertexShader=s.vertexShader.replace('void main() {',common+`
        attribute vec3 aTint;attribute float paint;
        void main() {`).replace('#include <begin_vertex>',`
        vec3 base=routePoint(${walker?'aSize.x':'1.'});
        vec3 local=position*vec3(aSize.y,aSize.z,aSize.y)*rtFade;
        ${walker?'local.y+=abs(sin((uTime*aSize.x+aCar.x)*5.2))*.18*rtFade;':''}
        vec3 transformed=base+rtRight*local.x+vec3(0.,local.y,0.)+rtFwd*local.z;`)
        .replace('#include <color_vertex>','#include <color_vertex>\n  vColor.rgb*=mix(vec3(1.),aTint,paint);');
    };
    m.customProgramCacheKey=()=>'region-'+(walker?'walker':'vehicle');
    return m;
  }
  function lampMaterial(T,uniforms){
    const m=new T.MeshBasicMaterial({vertexColors:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:true});
    m.defines={ENV_EXEMPT:''};
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms);
      s.vertexShader=s.vertexShader.replace('void main() {',common+`
        attribute vec2 corner;attribute float lampKind;varying vec3 vLamp;uniform float uLights;
        void main() {`).replace('#include <begin_vertex>',`
        vec3 base=routePoint(1.);
        vec3 local=position*vec3(aSize.y,aSize.z,aSize.y);
        vec3 transformed=base+rtRight*local.x+vec3(0.,local.y,0.)+rtFwd*local.z;
        vec3 toEye=normalize(cameraPosition-transformed);
        float facing=dot(rtFwd,toEye)*lampKind;
        float glow=rtFade*uLights*smoothstep(-.15,.45,facing);
        vLamp=(lampKind>0.?vec3(1.,.93,.74):vec3(1.,.16,.08))*glow*(lampKind>0.?1.:.8);`)
        .replace('#include <project_vertex>',`#include <project_vertex>
        // A minimum on-screen size, so streams of lights still read from far away.
        float size=max(.75,-mvPosition.z*.0016);
        mvPosition.xy+=corner*size*(glow>0.?1.:0.);
        gl_Position=projectionMatrix*mvPosition;`);
      s.fragmentShader=s.fragmentShader.replace('void main() {','varying vec3 vLamp;\nvoid main() {')
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( vLamp, 1. );');
    };
    m.customProgramCacheKey=()=>'region-lamps';
    return m;
  }
  function instances(T,geo,list,tint,size){
    const n=list.length,route=new Float32Array(n*4),car=new Float32Array(n*4),tints=new Float32Array(n*3),sizes=new Float32Array(n*3);
    const color=new T.Color();
    list.forEach((c,i)=>{
      route.set([c.start,c.count,c.dt,c.group],i*4);car.set([c.phase,c.lane,c.rank,c.look],i*4);
      color.set(tint(c));tints.set([color.r,color.g,color.b],i*3);sizes.set(size(c),i*3);
    });
    const attrs={aRoute:new T.InstancedBufferAttribute(route,4),aCar:new T.InstancedBufferAttribute(car,4),
      aTint:new T.InstancedBufferAttribute(tints,3),aSize:new T.InstancedBufferAttribute(sizes,3)};
    for(const [k,a] of Object.entries(attrs))geo.setAttribute(k,a);
    geo.instanceCount=n;
    return attrs;
  }
  const pick=(list,r)=>list[Math.floor(r*list.length)%list.length];
  // aSize: x walking pace (people) or 1, y horizontal scale, z vertical scale.
  const carSize=c=>{const [w,h,l]=pick(shapes,c.look);return [1,(w+l)/2,h];};

  // ---- public ----
  function ready(){return typeof TRAFFIC_NETWORK!=='undefined'&&typeof surroundingsReady==='function'&&surroundingsReady();}
  function build(T,{height,budget,key}){
    const D=surroundings();
    if(!D||!ready()||!budget.cars)return null;
    // An optional layer: a failure here is reported, never allowed to take the 3D view down with it.
    try{return assemble(T,D,height,budget,key);}catch(error){console.error('Regional traffic unavailable',error);return null;}
  }
  function assemble(T,D,height,budget,key){
    if(!prepared||prepared.key!==key){const t0=performance.now();prepared={key,...prepare(D,height,budget)};prepared.ms=Math.round(performance.now()-t0);}
    const P=prepared;
    const data=new Float32Array(W*P.rows*4);data.set(P.texels);
    const texture=new T.DataTexture(data,W,P.rows,T.RGBAFormat,T.FloatType);
    texture.minFilter=texture.magFilter=T.NearestFilter;texture.needsUpdate=true;
    const uniforms={uPath:{value:texture},uTime:{value:0},uLevel:{value:new T.Vector4(1,1,1,1)},uLights:{value:0}};
    const group=new T.Group();group.name='region-traffic';
    const meshes=[];
    function vehicles(geo,list,lamps,tint,size){
      if(!list.length)return;
      const attrs=instances(T,geo,list,tint,size);
      const body=new T.Mesh(geo,bodyMaterial(T,uniforms,false));
      const lampGeo=lampGeometry(T,lamps);
      for(const [k,a] of Object.entries(attrs))lampGeo.setAttribute(k,a);
      lampGeo.instanceCount=list.length;
      const glow=new T.Mesh(lampGeo,lampMaterial(T,uniforms));
      glow.renderOrder=2;
      for(const m of [body,glow]){m.frustumCulled=false;group.add(m);meshes.push(m);}
      return glow;
    }
    const glows=[
      vehicles(carGeometry(T),P.cars,[[-2.3,2.7,7.3,1],[2.3,2.7,7.3,1],[-2.3,2.8,-7.3,-1],[2.3,2.8,-7.3,-1]],
        c=>pick(paints,(c.look*7.31)%1),carSize),
      vehicles(truckGeometry(T),P.trucks,[[-3.2,3.2,21.7,1],[3.2,3.2,21.7,1],[-3.4,4.2,-30.2,-1],[3.4,4.2,-30.2,-1]],
        c=>pick(['#b33a2e','#2a4f7a','#e4e2dc','#3d6a46','#22272b','#c8a13b'],c.look),()=>[1,1,1])
    ].filter(Boolean);
    if(P.walkers.length){
      const geo=walkerGeometry(T);
      instances(T,geo,P.walkers,c=>pick(shirts,c.look),c=>[c.speed,.92+.16*((c.look*13.7)%1),.92+.16*((c.look*13.7)%1)]);
      const mesh=new T.Mesh(geo,bodyMaterial(T,uniforms,true));
      mesh.frustumCulled=false;group.add(mesh);meshes.push(mesh);
    }
    // gpuCache teardown disposes geometry and materials; the route texture goes with them.
    meshes[0]?.material.addEventListener('dispose',()=>texture.dispose());
    const counts={cars:P.cars.length,trucks:P.trucks.length,walkers:P.walkers.length};
    let shown={vehicles:0,walkers:0},level=[1,1,1,1];
    function visible(){
      const live=list=>list.filter(c=>c.rank<level[c.group]).length;
      return {vehicles:live(P.cars)+live(P.trucks),walkers:live(P.walkers)};
    }
    return {group,
      // time: neighborhood clock (s); levels: share of each daily curve [arterial, collector, local, walkers].
      update(time,levels,lights,on){
        group.visible=on;
        uniforms.uTime.value=time%86400;
        level=levels;uniforms.uLevel.value.set(...levels);
        uniforms.uLights.value=lights?1:0;
        for(const g of glows)g.visible=on&&lights;
      },
      // Where a regional vehicle is at a clock time, the way the shader places it (for checks and tests).
      locate(n,time,walkers=false){
        const list=walkers?P.walkers:[...P.cars,...P.trucks];n%=list.length;const c=list[n];
        const last=c.count-1,duration=last*c.dt,u=(((time%86400)*(c.speed||1)+c.phase)%duration+duration)%duration;
        const fi=u/c.dt,i0=Math.min(Math.floor(fi),last-1),at=i=>P.texels.slice((c.start+i)*4,(c.start+i)*4+3);
        const a=at(i0),b=at(i0+1),f=fi-i0,p=[0,1,2].map(k=>a[k]+(b[k]-a[k])*f);
        const q=at(Math.max(i0-1,0)),r=at(Math.min(i0+2,last)),h=Math.atan2(r[0]-q[0],r[2]-q[2]);
        return {x:p[0]-Math.cos(h)*c.lane,y:p[2]+Math.sin(h)*c.lane,z:p[1],yaw:h,group:c.group,truck:!walkers&&n>=P.cars.length,
          shown:c.rank<level[c.group]&&Math.min(u,duration-u)>1.6};
      },
      get size(){return P.cars.length+P.trucks.length;},
      get walkers(){return P.walkers.length;},
      stats(){shown=visible();return {regionVehicles:shown.vehicles,regionWalkers:shown.walkers,regionBuilt:counts.cars+counts.trucks,
        regionWanted:P.wanted,regionMs:P.ms};}};
  }
  // Most regional vehicles and people at once, by graphics setting (performance budgets, not claims).
  function budgetFor(level,phone){
    const b={high:{cars:4200,walkers:420},balanced:{cars:2200,walkers:260},light:{cars:650,walkers:90}}[level]||{cars:0,walkers:0};
    return phone?{cars:Math.round(b.cars*.5),walkers:Math.round(b.walkers*.5)}:b;
  }
  return {build,ready,budgetFor};
})();
