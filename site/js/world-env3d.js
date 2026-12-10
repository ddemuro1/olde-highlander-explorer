/* Olde Highlander Explorer: world-env3d.js. Loaded in order by index.html; classic script sharing global scope.
   The WebGL and canvas side of WorldEnv (world-env.js): a shader patch that adds snow cover, wet ground
   and night dimming to every material, streetlights, vehicle headlights, rain and snow particles, and
   the sun, moon and stars in the 2D sky behind the WebGL frame. Lamp positions are illustrative: they
   follow the traced street centerlines at a regular spacing, not a lighting plan. */
'use strict';
const WorldEnv3D=(()=>{
  const T=THREE;
  // ---- shader patch: shared uniforms, plain objects so every material cloned from ShaderLib sees them ----
  // envA: x snow cover, y wetness, z window glow, w fill-light scale.  envB: multiplier for unlit materials.
  const envA={x:0,y:0,z:0,w:1},envB={x:1,y:1,z:1};
  const declare='uniform vec4 envA;\nuniform vec3 envB;\nvoid main() {';
  // Skipped entirely (a uniform branch, the same for every pixel) when there is no snow and the ground is dry.
  const lit=`
    if(envA.x>.003||envA.y>.003){
      vec3 envUp=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
      float envFace=dot(normalize(normal),envUp);
      float envBase=max(dot(diffuseColor.rgb,vec3(.3333)),.14);
      float envLight=clamp(dot(outgoingLight,vec3(.3333))/envBase,0.,1.7);
      float envSnow=envA.x*smoothstep(.42,.86,envFace);
      outgoingLight=mix(outgoingLight,vec3(.92,.95,1.)*(envLight*.95+.1*envA.w),envSnow*.88);
      float envWet=envA.y*(.55+.45*smoothstep(.3,.9,envFace))*(1.-envSnow);
      float envEdge=pow(1.-clamp(dot(normalize(vViewPosition),normalize(normal)),0.,1.),3.);
      outgoingLight*=1.-.34*envWet;
      outgoingLight+=envWet*envEdge*.26*envLight*vec3(.55,.66,.78);
    }
    #include <opaque_fragment>`;
  // A material can opt out (lamps, lit signs) with material.defines={ENV_EXEMPT:''}.
  const unlit='\n    #ifndef ENV_EXEMPT\n    outgoingLight*=vec3(envB.x,envB.y,envB.z);\n    #endif\n    #include <opaque_fragment>';
  function patch(name,code,withNormal){
    const lib=T.ShaderLib[name];
    if(!lib||lib.envPatched||!lib.fragmentShader.includes('#include <opaque_fragment>')||!lib.fragmentShader.includes('void main() {'))return false;
    lib.fragmentShader=lib.fragmentShader.replace('void main() {',declare).replace('#include <opaque_fragment>',code);
    lib.uniforms.envA={value:envA};lib.uniforms.envB={value:envB};lib.envPatched=true;
    return true;
  }
  const patched=[patch('standard',lit),patch('physical',lit),patch('lambert',lit),patch('basic',unlit)];
  const patchedAll=patched.every(Boolean);

  // ---- vehicles seen this frame: drawActor reports each lit car's real lamp positions as it is drawn ----
  let cars=[];
  if(typeof NeighborhoodMotion!=='undefined'&&NeighborhoodMotion.setLampSink)
    NeighborhoodMotion.setLampSink(car=>{if(cars.length<80)cars.push(car)});

  // ---- lit windows ----
  /* Every window pane carries four numbers (a vertex attribute on the glass batches): its own seed,
     whether it is upstairs, its household's seed, and whether it belongs to a public building.
     envW holds tonight's thresholds, from the clock: x share of households still up, y share of
     ground-floor rooms lit in a household that is up, z the same upstairs, w share of public panes lit.
     A pane is lit when its seeds fall under the thresholds, so whole windows switch, each house keeps a
     believable pattern (downstairs in the evening, upstairs at bedtime, a few early risers), and as the
     night goes on windows go dark one by one rather than shuffling. */
  const envW={x:0,y:0,z:0,w:0};
  const curve=(table,h)=>{
    for(let i=0;i+1<table.length;i++){
      const [h0,v0]=table[i],[h1,v1]=table[i+1];
      if(h>=h0&&h<=h1)return v0+(v1-v0)*(h-h0)/Math.max(1e-6,h1-h0);
    }
    return table[0][1];
  };
  const awakeByHour=[[0,.34],[1,.16],[3,.07],[4.5,.08],[5.5,.38],[7,.85],[9,.5],[15,.6],[17,.9],[21,.92],[22,.78],[23,.55],[24,.34]];
  const groundByHour=[[0,.36],[1,.3],[4.5,.3],[5.5,.6],[7,.62],[9,.4],[15,.5],[17,.68],[21,.66],[22,.52],[23,.36],[24,.36]];
  const upperByHour=[[0,.6],[1,.5],[4.5,.4],[5.5,.42],[7,.4],[9,.15],[15,.15],[17,.22],[20,.3],[21.5,.55],[23,.62],[24,.6]];
  const publicByHour=[[0,.12],[6,.12],[6.5,.9],[21.5,.9],[22.5,.12],[24,.12]];
  function windowThresholds(hour){
    const h=((hour%24)+24)%24;
    envW.x=curve(awakeByHour,h);envW.y=curve(groundByHour,h);envW.z=curve(upperByHour,h);envW.w=curve(publicByHour,h);
  }
  const windowLit=w=>w.kind?w.seed<envW.w:w.house<envW.x&&w.seed<(w.upper?envW.z:envW.y);
  const fract=v=>v-Math.floor(v);
  const winHash=(x,y,z)=>fract(Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453);
  const keyHash=key=>{let h=2166136261;for(const ch of String(key)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0)/4294967296};
  /* Marks a glazing face drawn for the WebGL build as a window. house: any key shared by the panes of one
     home (they go dark together); upper: an upstairs room; kind 1 for a public building (clubhouse,
     The Social). center: a point inside the building, or out: the outward direction, so the spill of
     light lands outside. */
  function markWindow(surface,{house=null,upper=false,kind=0,center=null,out=null}={}){
    if(!surface||!surface.points||typeof buildingGPU==='undefined'||!buildingGPU)return surface;
    const pts=surface.points,n=pts.length;
    const c=pts.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n,a[2]+p[2]/n],[0,0,0]);
    const [a,b]=[pts[0],pts[1]],len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    let nx=(b[1]-a[1])/len,ny=-(b[0]-a[0])/len;
    if(center&&(c[0]-center[0])*nx+(c[1]-center[1])*ny<0){nx=-nx;ny=-ny}
    if(out&&out[0]*nx+out[1]*ny<0){nx=-nx;ny=-ny}
    surface.material='glass';
    surface.win={seed:winHash(c[0]*.31,c[1]*.29,c[2]*.7),upper:upper?1:0,
      house:keyHash(house??Math.round(c[0]/45)+','+Math.round(c[1]/45)),kind:kind?1:0,
      x:c[0],y:c[1],z:c[2],bottom:Math.min(...pts.map(p=>p[2])),nx,ny,width:len,out:Boolean(center||out)};
    return surface;
  }
  /* Marks a light fixture's lens (garage and porch lights) drawn for the WebGL build. out: the direction the
     wall faces. The lens glows from the glass shader's sibling ('lamp' batch in render3d.js) and gets a halo
     and a pool of light on the wall and ground below, on the same dusk-to-dawn switch as the streetlights. */
  function markLamp(surface,{out=[0,1]}={}){
    if(!surface||!surface.points||typeof buildingGPU==='undefined'||!buildingGPU)return surface;
    const pts=surface.points,n=pts.length;
    const c=pts.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n,a[2]+p[2]/n],[0,0,0]);
    const len=Math.hypot(out[0],out[1])||1;
    surface.material='lamp';
    surface.fixture={x:c[0],y:c[1],z:c[2],nx:out[0]/len,ny:out[1]/len};
    return surface;
  }
  const fixtureGroups=new Map();
  function registerFixtures(group,list){fixtureGroups.set(group,list)}
  function sceneFixtures(scene){
    const out=[];
    for(const [group,list] of fixtureGroups){
      let root=group;while(root.parent)root=root.parent;
      if(root!==scene){if(!group.parent)fixtureGroups.delete(group);continue}
      for(const f of list)out.push(f);
    }
    return out;
  }
  // Glass with no window marks (older faces): a public pane with a seed from its position.
  const defaultWindow=(x,y,z)=>({seed:winHash(x*.31,y*.29,z*.7),upper:0,house:.5,kind:1});
  // Window lists per mesh group, so the ground spill follows whichever groups are in the scene.
  const windowGroups=new Map();
  function registerWindows(group,list){windowGroups.set(group,list)}
  function sceneWindows(scene){
    const out=[];
    for(const [group,list] of windowGroups){
      let root=group;while(root.parent)root=root.parent;
      if(root!==scene){if(!group.parent)windowGroups.delete(group);continue}
      for(const w of list)out.push(w);
    }
    return out;
  }

  // ---- additive glow sprites (lamps, headlights) ----
  const glowVertex=`
    attribute float aSize;attribute vec3 aColor;varying vec3 vColor;uniform float uScale;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      float depth=max(-mv.z,1.);
      gl_PointSize=clamp(aSize*uScale/depth,1.5,72.);
      vColor=aColor*clamp(1.4-depth/2600.,.15,1.);
      gl_Position=projectionMatrix*mv;
    }`;
  const glowFragment=`
    varying vec3 vColor;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      float a=pow(clamp(1.-d,0.,1.),2.2);
      gl_FragColor=vec4(vColor*a,a);
    }`;
  // ---- ground light pools (round for lamps, a cone for headlights), flat instanced quads ----
  const poolVertex=`
    varying vec2 vUv;varying vec3 vColor;
    void main(){
      vUv=uv;
      #ifdef USE_INSTANCING_COLOR
        vColor=instanceColor;
      #else
        vColor=vec3(1.);
      #endif
      vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*viewMatrix*modelMatrix*p;
    }`;
  const poolFragment=(shape)=>`
    varying vec2 vUv;varying vec3 vColor;
    void main(){
      ${shape==='round'?`float a=pow(clamp(1.-length(vUv-.5)*2.,0.,1.),1.7);`:
      shape==='spill'?`float across=abs(vUv.x-.5)*2.,along=1.-vUv.y;
       float a=pow(clamp(1.-along,0.,1.),1.6)*pow(clamp(1.-across*(.75+along*.35),0.,1.),1.5);`:
      `float across=abs(vUv.x-.5)*2.,along=1.-vUv.y;
       float a=pow(clamp(1.-along,0.,1.),1.4)*pow(clamp(1.-across*(.55+along*.5),0.,1.),1.6)*smoothstep(0.,.04,along);`}
      gl_FragColor=vec4(vColor*a,a);
    }`;

  // ---- headlight haze: a faint cone of light in the air ahead of each car, stronger in rain and fog ----
  const hazeVertex=`
    varying float vAlong;varying vec3 vColor;varying float vEdge;
    void main(){
      vAlong=position.z;
      vColor=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
        vColor=instanceColor;
      #endif
      vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
      vec3 n=normalize(mat3(modelMatrix*instanceMatrix)*normal);
      vec3 view=normalize(cameraPosition-world.xyz);
      vEdge=abs(dot(n,view));
      gl_Position=projectionMatrix*viewMatrix*world;
    }`;
  const hazeFragment=`
    varying float vAlong;varying vec3 vColor;varying float vEdge;
    void main(){
      float a=pow(clamp(1.-vAlong,0.,1.),1.8)*smoothstep(0.,.06,vAlong)*smoothstep(.0,.6,vEdge);
      gl_FragColor=vec4(vColor*a,a);
    }`;

  // ---- rain and snow ----
  const rainVertex=`
    attribute vec4 aSeed;attribute float aEnd;
    uniform vec3 uCam;uniform float uTime,uBox,uHeight,uAmount,uCount;varying float vA;
    void main(){
      float S=uBox*2.;
      float wx=mod(aSeed.x*S-uCam.x,S)-uBox,wz=mod(aSeed.z*S-uCam.z,S)-uBox;
      float speed=92.+aSeed.w*30.;
      float wy=mod(aSeed.y*uHeight-uTime*speed,uHeight)-uHeight*.4;
      vec3 off=vec3(wx,wy,wz);
      vec3 vel=vec3(-9.,-speed,3.);
      off-=vel*.03*aEnd;
      vA=smoothstep(uBox,uBox*.55,length(vec2(wx,wz)))*step(aSeed.w*uCount,uAmount*uCount);
      gl_Position=projectionMatrix*viewMatrix*vec4(uCam+off,1.);
    }`;
  const rainFragment='varying float vA;void main(){gl_FragColor=vec4(.78,.86,.95,.46*vA);}';
  const snowVertex=`
    attribute vec4 aSeed;uniform vec3 uCam;uniform float uTime,uBox,uHeight,uAmount,uScale;varying float vA;
    void main(){
      float S=uBox*2.;
      float sway=sin(uTime*.9+aSeed.w*40.)*1.6;
      float wx=mod(aSeed.x*S-uCam.x+sway,S)-uBox,wz=mod(aSeed.z*S-uCam.z+cos(uTime*.7+aSeed.w*30.)*1.4,S)-uBox;
      float speed=5.+aSeed.w*4.;
      float wy=mod(aSeed.y*uHeight-uTime*speed,uHeight)-uHeight*.4;
      vec4 mv=viewMatrix*vec4(uCam+vec3(wx,wy,wz),1.);
      gl_PointSize=clamp(.3*uScale/max(-mv.z,1.),1.,9.);
      vA=smoothstep(uBox,uBox*.5,length(vec2(wx,wz)))*step(aSeed.w,uAmount);
      gl_Position=projectionMatrix*mv;
    }`;
  const snowFragment='varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,1.,1.,.85*vA*smoothstep(1.,.4,d));}';

  function seeds(count,withEnd){
    let s=0x9e3779b9;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296};
    const seed=new Float32Array(count*4*(withEnd?2:1)),end=withEnd?new Float32Array(count*2):null;
    for(let i=0;i<count;i++){
      const v=[rnd(),rnd(),rnd(),i/count];
      for(let k=0;k<(withEnd?2:1);k++){seed.set(v,(i*(withEnd?2:1)+k)*4);if(end)end[i*2+k]=k}
    }
    return {seed,end};
  }
  const RAIN_MAX=2800,SNOW_MAX=1800,LAMP_GLOWS=110,CAR_GLOWS=48,WINDOW_SPILL=90,FIXTURES=70;

  function build(cache,terrain){
    const group=new T.Group();group.name='world-env';group.frustumCulled=false;
    const env={group,builtFor:terrain};
    // Streetlamps along the traced streets.
    const lamps=[];
    // Driveways and front walks: a lamp never stands on one (it slides along the curb to a clear spot).
    const paved=[];
    try{for(const h of neighborHomes)if(h.drive)paved.push(h.drive)}catch{}
    try{paved.push(...contextDrives,...communityDrives)}catch{}
    try{const f=frontPaving3D();for(const ring of [f.driveway,f.entryWalk,f.crossing])if(ring)paved.push(ring)}catch{}
    const boxes=paved.filter(r=>Array.isArray(r)&&r.length>2).map(ring=>{
      const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
      return {ring,x0:Math.min(...xs)-11,x1:Math.max(...xs)+11,y0:Math.min(...ys)-11,y1:Math.max(...ys)+11};
    });
    const within=(x,y,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];
      if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
    // Clear of paving by about 10 ft (lamps go near lot lines, not at the mouth of a driveway).
    const blocked=(x,y)=>boxes.some(b=>x>b.x0&&x<b.x1&&y>b.y0&&y<b.y1&&
      [[0,0],[10,0],[-10,0],[0,10],[0,-10],[7,7],[-7,7],[7,-7],[-7,-7]].some(([u,v])=>within(x+u,y+v,b.ring)));
    try{
      const spacing=118;
      // The traced community roads, plus the neighborhood's own streets (centerline from their two curb lines).
      const streets=community.roads.map(road=>({path:road.path,half:(road.width||24)/2+8}));
      try{for(const road of neighborhood.roads)streets.push({path:pathCenters(road.sides),half:20})}catch{}
      for(const road of streets){
        const path=road.path;if(!path||path.length<2)continue;
        const half=road.half;let carried=spacing*.5,side=1;
        for(let i=0;i+1<path.length;i++){
          const [ax,ay]=path[i],[bx,by]=path[i+1],len=Math.hypot(bx-ax,by-ay);
          if(len<.5)continue;
          const nx=-(by-ay)/len,ny=(bx-ax)/len;
          while(carried<len){
            // Try the regular spot, then nudge up and down the curb, then the other side of the street.
            let spot=null;
            for(const s of [side,-side])for(const shift of [0,8,-8,16,-16,24,-24,32,-32]){
              if(spot)break;
              const t=(carried+shift)/len;if(t<0||t>1)continue;
              const x=ax+(bx-ax)*t+nx*half*s,y=ay+(by-ay)*t+ny*half*s;
              if(!blocked(x,y))spot=[x,y];
            }
            if(spot)lamps.push(spot);
            side=-side;carried+=spacing;
          }
          carried-=len;
        }
      }
    }catch{}
    env.lamps=lamps.map(([x,y])=>({x,y,z:terrain(x,y)}));
    if(env.lamps.length){
      const pole=new T.BoxGeometry(.7,23,.7);pole.translate(0,11.5,0);
      const arm=new T.BoxGeometry(3.4,.55,.8);arm.translate(1.6,23.1,0);
      const merged=mergeGeometries([pole,arm]);
      const mat=new T.MeshStandardMaterial({color:'#3a4046',roughness:.7,emissive:'#000000'});
      env.poleMaterial=mat;
      const poles=new T.InstancedMesh(merged,mat,env.lamps.length);
      const m=new T.Matrix4();
      env.lamps.forEach((l,i)=>{m.makeTranslation(l.x,l.z,l.y);poles.setMatrixAt(i,m)});
      poles.instanceMatrix.needsUpdate=true;poles.castShadow=true;poles.frustumCulled=false;
      group.add(poles);env.poles=poles;
    }
    // Glow sprites.
    const glowCount=LAMP_GLOWS+CAR_GLOWS*4+FIXTURES;
    const geo=new T.BufferGeometry();
    env.glowPos=new T.BufferAttribute(new Float32Array(glowCount*3),3).setUsage(T.DynamicDrawUsage);
    env.glowSize=new T.BufferAttribute(new Float32Array(glowCount),1).setUsage(T.DynamicDrawUsage);
    env.glowColor=new T.BufferAttribute(new Float32Array(glowCount*3),3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',env.glowPos);geo.setAttribute('aSize',env.glowSize);geo.setAttribute('aColor',env.glowColor);
    env.glowUniforms={uScale:{value:600}};
    const glow=new T.Points(geo,new T.ShaderMaterial({vertexShader:glowVertex,fragmentShader:glowFragment,uniforms:env.glowUniforms,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    glow.frustumCulled=false;glow.renderOrder=6;glow.visible=false;group.add(glow);env.glow=glow;
    // Pools.
    const flat=()=>{const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);return g};
    const poolMat=shape=>new T.ShaderMaterial({vertexShader:poolVertex,fragmentShader:poolFragment(shape),transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,fog:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
    env.pools=new T.InstancedMesh(flat(),poolMat('round'),LAMP_GLOWS+FIXTURES);
    env.beams=new T.InstancedMesh((()=>{const g=flat();g.translate(0,0,.5);return g})(),poolMat('cone'),CAR_GLOWS);
    // Lamplight from lit ground-floor windows, a soft patch on the lawn or patio below each one.
    env.spill=new T.InstancedMesh((()=>{const g=flat();g.translate(0,0,.5);return g})(),poolMat('spill'),WINDOW_SPILL);
    // Haze cones: apex at the lamps, opening forward along +z over one unit.
    const cone=new T.ConeGeometry(1,1,18,1,true);cone.translate(0,-.5,0);cone.rotateX(-Math.PI/2);
    env.haze=new T.InstancedMesh(cone,new T.ShaderMaterial({vertexShader:hazeVertex,fragmentShader:hazeFragment,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false}),CAR_GLOWS);
    for(const mesh of [env.pools,env.beams,env.spill,env.haze]){
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(mesh.count*3),3);
      mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=5;group.add(mesh);
    }
    env.haze.renderOrder=6;
    /* Real light from the nearest few cars: spotlights that light the road, curbs, houses and parked cars
       ahead of them. A fixed set is made once (more on High detail, none on Light or small screens) and
       idles at zero intensity, so lights never come and go from the scene (that would recompile shaders). */
    const graphics=document.getElementById('graphics')?.value||'balanced';
    const small=Math.min(innerWidth,innerHeight||innerWidth)<700;
    const spotCount=graphics==='high'?6:graphics==='balanced'&&!small?4:0;
    env.spots=[];
    for(let i=0;i<spotCount;i++){
      const spot=new T.SpotLight(0xfff1d6,0,200,.45,.75,2);
      spot.castShadow=false;group.add(spot,spot.target);env.spots.push(spot);
    }
    // Rain and snow.
    const rainSeeds=seeds(RAIN_MAX,true),rainGeo=new T.BufferGeometry();
    rainGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(RAIN_MAX*2*3),3));
    rainGeo.setAttribute('aSeed',new T.BufferAttribute(rainSeeds.seed,4));rainGeo.setAttribute('aEnd',new T.BufferAttribute(rainSeeds.end,1));
    env.rainUniforms={uCam:{value:new T.Vector3()},uTime:{value:0},uBox:{value:60},uHeight:{value:80},uAmount:{value:0},uCount:{value:1}};
    env.rain=new T.LineSegments(rainGeo,new T.ShaderMaterial({vertexShader:rainVertex,fragmentShader:rainFragment,uniforms:env.rainUniforms,transparent:true,depthWrite:false,fog:false}));
    const snowSeeds=seeds(SNOW_MAX,false),snowGeo=new T.BufferGeometry();
    snowGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(SNOW_MAX*3),3));snowGeo.setAttribute('aSeed',new T.BufferAttribute(snowSeeds.seed,4));
    env.snowUniforms={uCam:{value:new T.Vector3()},uTime:{value:0},uBox:{value:60},uHeight:{value:70},uAmount:{value:0},uScale:{value:600}};
    env.snow=new T.Points(snowGeo,new T.ShaderMaterial({vertexShader:snowVertex,fragmentShader:snowFragment,uniforms:env.snowUniforms,transparent:true,depthWrite:false,fog:false}));
    for(const p of [env.rain,env.snow]){p.frustumCulled=false;p.visible=false;p.renderOrder=7;group.add(p)}
    cache.scene.add(group);cache.env=env;
    return env;
  }
  function mergeGeometries(list){
    const pos=[],norm=[],index=[];let base=0;
    for(const g of list){
      const p=g.attributes.position,n=g.attributes.normal;
      for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i))}
      for(const i of g.index.array)index.push(i+base);base+=p.count;
    }
    const out=new T.BufferGeometry();
    out.setAttribute('position',new T.Float32BufferAttribute(pos,3));out.setAttribute('normal',new T.Float32BufferAttribute(norm,3));out.setIndex(index);
    return out;
  }

  const warm=[1.,.72,.38],white=[1.,.95,.84],red=[.95,.1,.06];
  // Figures for the ?check status badge (check-mode.js); gathered only when it asks.
  let stats=false;const lastStats={};
  // Called after the activity layer is drawn, once per 3D frame.
  function sync(cache,renderer,cam,terrain,eye,walking,time,eyeDistance){
    const s=WorldEnv.get(),u=WorldEnv.unlit();
    envA.x=s.snowCover;envA.y=s.wet;
    // Windows glow from late dusk; fill light on house paint fades with the day.
    envA.z=s.lightsOn?Math.min(1,s.night*1.3+(1-s.day)*.4):0;
    windowThresholds(s.hour);
    // Lamp poles: a little reflected light at night (their own lamp, the sky), so they read as painted metal.
    if(cache.env?.poleMaterial)cache.env.poleMaterial.emissive.setRGB(.016,.018,.022).multiplyScalar(Math.min(1,(1-s.day)*1.2));
    envA.w=.15+.85*s.day*s.dim;
    // unlit() gives display (sRGB) brightness; shaders multiply in linear light, so convert it, or
    // unlit things (cars, people, foliage cards) stay pale grey while lit houses go dark.
    const lin=v=>Math.pow(v,2.2);
    envB.x=lin(u[0]);envB.y=lin(u[1]);envB.z=lin(u[2]);
    const env=cache.env&&cache.env.builtFor===terrain?cache.env:build(cache,terrain);
    const quality=WorldEnv.quality();
    const height=renderer.domElement.height||600,fovTan=Math.tan((cam.fov||45)*Math.PI/360),scale=height/(2*fovTan);
    const near=cam.position;
        // Lights (lamps, headlights) only when it is dark enough, and only near the camera.
    const lightsOn=s.lightsOn;
    let glows=0,pools=0,beams=0,haze=0,spots=0;
    const gp=env.glowPos,gs=env.glowSize,gc=env.glowColor;
    const addGlow=(x,y,z,size,color,k=1)=>{
      if(glows>=gp.count)return;
      gp.setXYZ(glows,x,z,y);gs.setX(glows,size);gc.setXYZ(glows,color[0]*k,color[1]*k,color[2]*k);glows++;
    };
    const fade=Math.min(1,Math.max(.12,s.night*1.5+(1-s.day)*.5));
    if(lightsOn&&env.lamps.length){
      const R=walking?620:900,near2=R*R,picked=[];
      for(const l of env.lamps){const dx=l.x-eye[0],dy=l.y-eye[1],d2=dx*dx+dy*dy;if(d2<near2)picked.push([d2,l])}
      picked.sort((a,b)=>a[0]-b[0]);
      const m=new T.Matrix4(),col=new T.Color();
      const limit=Math.round(LAMP_GLOWS*Math.max(.45,quality));
      for(const [,l] of picked.slice(0,limit)){
        addGlow(l.x+1.8,l.y,l.z+22.6,34,warm,fade);
        if(pools<env.pools.instanceMatrix.count){
          m.makeScale(58,1,58);m.setPosition(l.x+1.2,l.z+.28,l.y);
          env.pools.setMatrixAt(pools,m);col.setRGB(.5*fade,.34*fade,.15*fade);env.pools.setColorAt(pools,col);pools++;
        }
      }
    }
    // Headlights and taillights at the lamps of each car drawn this frame (neighborhood-motion.js reports
    // them, so they follow the body's size, slope and bumps), with a beam on the road ahead.
    if(s.headlights&&cars.length){
      const m=new T.Matrix4(),q=new T.Quaternion(),pos=new T.Vector3(),sc=new T.Vector3(),col=new T.Color(),up=new T.Vector3(0,1,0);
      const strength=s.night>.2||s.day<.3?1:.55,reach=walking?620:950;
      const tilt=new T.Quaternion(),side=new T.Vector3(1,0,0);
      const byDistance=cars.map(c=>[(c.x-eye[0])**2+(c.y-eye[1])**2,c]).filter(([d2])=>d2<reach*reach).sort((a,b)=>a[0]-b[0]);
      for(const [d2,c] of byDistance.slice(0,CAR_GLOWS)){
        for(const [x,y,z] of c.heads)addGlow(x,y,z,13*c.scale,white,strength);
        for(const [x,y,z] of c.tails)addGlow(x,y,z,6.5*c.scale,red,(c.braking?1.15:.75)*strength);
        const dark=s.night>.15||s.rain>.5||s.fog>.5;
        const hx=(c.heads[0][0]+c.heads[1][0])/2,hy=(c.heads[0][1]+c.heads[1][1])/2,hz=(c.heads[0][2]+c.heads[1][2])/2;
        const yaw=Math.atan2(c.fx,c.fy);
        if(beams<env.beams.instanceMatrix.count&&d2<(walking?560:780)**2&&dark){
          // The pool of light on the road: wider and longer than the car, brightest a few lengths ahead.
          q.setFromAxisAngle(up,yaw);pos.set(hx+c.fx*.6,terrain(hx,hy)+.35,hy+c.fy*.6);sc.set(19*c.scale,1,64*c.scale);
          m.compose(pos,q,sc);env.beams.setMatrixAt(beams,m);
          col.setRGB(.78*strength,.72*strength,.52*strength);env.beams.setColorAt(beams,col);beams++;
        }
        if(haze<env.haze.instanceMatrix.count&&d2<(walking?420:600)**2&&dark){
          // Faint in clear air, plainly visible in rain, snow or fog.
          const k=strength*(.035+.2*Math.max(s.fog,s.rain*.8,s.snow*.7));
          tilt.setFromAxisAngle(side,.045);q.setFromAxisAngle(up,yaw).multiply(tilt);
          pos.set(hx,hz,hy);sc.set(8*c.scale,3.2*c.scale,52*c.scale);
          m.compose(pos,q,sc);env.haze.setMatrixAt(haze,m);
          col.setRGB(k,k*.95,k*.82);env.haze.setColorAt(haze,col);haze++;
        }
        if(spots<env.spots.length&&dark){
          const spot=env.spots[spots++];
          spot.position.set(hx+c.fx*.4,hz+.2,hy+c.fy*.4);
          const tx=hx+c.fx*55*c.scale,ty=hy+c.fy*55*c.scale;
          spot.target.position.set(tx,terrain(tx,ty)+.5,ty);spot.target.updateMatrixWorld();
          spot.intensity=1400*strength*Math.min(1,.4+s.night);
        }
      }
    }
    lastStats.carsLit=cars.length;
    // Garage and porch lights near the camera: a halo at the lens and a warm pool on the drive below.
    let fixturesLit=0;
    if(lightsOn){
      const R=walking?320:Math.max(320,Math.min(600,eyeDistance*1.2)),R2=R*R,picked=[];
      for(const f of sceneFixtures(cache.scene)){
        const d2=(f.x-eye[0])**2+(f.y-eye[1])**2;if(d2<R2)picked.push([d2,f]);
      }
      picked.sort((a,b)=>a[0]-b[0]);
      const m=new T.Matrix4(),col=new T.Color();
      for(const [,f] of picked.slice(0,FIXTURES)){
        const z=terrain(f.x,f.y);
        addGlow(f.x+f.nx*.35,f.y+f.ny*.35,z+f.z,7.5,warm,fade);
        if(pools<env.pools.instanceMatrix.count){
          m.makeScale(15,1,15);m.setPosition(f.x+f.nx*3.2,terrain(f.x+f.nx*3.2,f.y+f.ny*3.2)+.3,f.y+f.ny*3.2);
          env.pools.setMatrixAt(pools,m);col.setRGB(.42*fade,.29*fade,.13*fade);env.pools.setColorAt(pools,col);pools++;
        }
        fixturesLit++;
      }
    }
    lastStats.fixturesLit=fixturesLit;
    // Light falling from lit ground-floor windows near the camera (the panes themselves glow in the glass shader).
    let spills=0;
    if(lightsOn&&envA.z>.05){
      const R=walking?260:Math.max(260,Math.min(520,eyeDistance*1.1)),R2=R*R,picked=[];
      for(const w of sceneWindows(cache.scene)){
        if(w.upper||!w.out||w.bottom>8||!windowLit(w))continue;
        const d2=(w.x-eye[0])**2+(w.y-eye[1])**2;if(d2<R2)picked.push([d2,w]);
      }
      picked.sort((a,b)=>a[0]-b[0]);
      const m=new T.Matrix4(),q=new T.Quaternion(),pos=new T.Vector3(),sc=new T.Vector3(),col=new T.Color(),up=new T.Vector3(0,1,0);
      const k=envA.z*(.45+.55*s.night);
      for(const [,w] of picked.slice(0,Math.min(WINDOW_SPILL,Math.round(WINDOW_SPILL*Math.max(.5,quality))))){
        const x=w.x+w.nx*.4,y=w.y+w.ny*.4;
        q.setFromAxisAngle(up,Math.atan2(w.nx,w.ny));pos.set(x,terrain(x,y)+.3,y);sc.set(w.width*1.9+2,1,11);
        m.compose(pos,q,sc);env.spill.setMatrixAt(spills,m);
        col.setRGB(.34*k,.22*k,.1*k);env.spill.setColorAt(spills,col);spills++;
      }
    }
    cars=[];
    env.glow.visible=glows>0;
    env.glow.geometry.setDrawRange(0,glows);
    gp.needsUpdate=gs.needsUpdate=gc.needsUpdate=true;env.glowUniforms.uScale.value=scale;
    env.pools.count=pools;env.beams.count=beams;env.spill.count=spills;env.haze.count=haze;
    if(stats){
      const all=sceneWindows(cache.scene),homes=all.filter(w=>!w.kind);
      Object.assign(lastStats,{at:Date.now(),hour:+s.hour.toFixed(2),night:+s.night.toFixed(2),lightsOn:s.lightsOn,headlights:s.headlights,
        windowGlow:+envA.z.toFixed(2),windows:homes.length,windowsLit:envA.z>0?homes.filter(windowLit).length:0,
        streetlamps:pools,beams,haze,spills,spotlights:spots,spotlightSlots:env.spots.length,glows});
    }
    for(let i=spots;i<env.spots.length;i++)env.spots[i].intensity=0;
    for(const mesh of [env.pools,env.beams,env.spill,env.haze]){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
    // Precipitation: only close in, where individual drops read.
        const box=walking?95:Math.max(70,Math.min(260,eyeDistance*1.1));
    const near3D=walking||eyeDistance<340;
    const clock=time;
    const moving=!s.reduced;
    const rainOn=near3D&&s.rain>.04,snowOn=near3D&&s.snow>.04;
    env.rain.visible=rainOn;env.snow.visible=snowOn;
    const amount=Math.min(1,Math.max(.1,quality));
    if(rainOn){
      const un=env.rainUniforms;un.uCam.value.copy(near);un.uBox.value=box;un.uHeight.value=box*.9;
      un.uTime.value=moving?clock:0;un.uAmount.value=Math.min(1,s.rain*amount);
      env.rain.geometry.setDrawRange(0,RAIN_MAX*2);
    }
    if(snowOn){
      const un=env.snowUniforms;un.uCam.value.copy(near);un.uBox.value=box;un.uHeight.value=box*.8;
      un.uTime.value=moving?clock:0;un.uAmount.value=Math.min(1,s.snow*amount);un.uScale.value=scale;
      env.snow.geometry.setDrawRange(0,SNOW_MAX);
    }
  }

  // ---- 2D sky: stars, moon, sun and a grey veil, drawn over the sky gradient and cloud panorama ----
  let stars=null;
  function starField(){
    if(stars)return stars;
    let s=0x51ed270b;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296};
    stars=Array.from({length:150},()=>({az:rnd()*Math.PI*2,el:Math.asin(rnd()*.97)+.03,size:.5+rnd()*1.3,tw:rnd()*6.28}));
    return stars;
  }
  // facing: the compass bearing (radians, from north clockwise) the camera looks toward.
  function paintSky(g,W,H,focal,skyline,facing,time){
    const s=WorldEnv.get();
    if(skyline<=0)return;
    const rad=Math.PI/180;
    const project=(bearing,elevation)=>{
      let d=bearing-facing;d=Math.atan2(Math.sin(d),Math.cos(d));
      if(Math.abs(d)>1.4)return null;
      return [W/2+focal*Math.tan(d),skyline-focal*Math.tan(elevation)/Math.cos(d)];
    };
    g.save();
    g.beginPath();g.rect(0,0,W,skyline);g.clip();
    if(s.night>.05&&s.cloud<.95){
      const a=s.night*(1-s.cloud)*(1-.8*s.fog);
      g.fillStyle='#fff';
      for(const star of starField()){
        const p=project(star.az,star.el);if(!p)continue;
        g.globalAlpha=a*(.55+.45*(s.reduced?1:Math.sin(time*1.7+star.tw)));
        g.fillRect(p[0],p[1],star.size,star.size);
      }
      g.globalAlpha=1;
    }
    // Moon.
    if(s.moonAlt>-2&&s.night>.15){
      const p=project(s.moonAz*rad,Math.max(s.moonAlt,-1)*rad);
      if(p){
        const r=Math.max(7,focal*.012),veil=1-.75*s.cloud;
        const halo=g.createRadialGradient(p[0],p[1],r*.6,p[0],p[1],r*7);
        halo.addColorStop(0,'rgba(200,215,255,'+(.3*veil*s.night)+')');halo.addColorStop(1,'rgba(200,215,255,0)');
        g.fillStyle=halo;g.fillRect(p[0]-r*7,p[1]-r*7,r*14,r*14);
        g.globalAlpha=veil*s.night*(.45+.55*s.moonLit);g.fillStyle='#eef1e6';g.beginPath();g.arc(p[0],p[1],r,0,Math.PI*2);g.fill();
        g.globalAlpha=1;
      }
    }
    // Sun.
    if(s.sunAlt>-4&&s.cloud<.97){
      const p=project(s.sunAz*rad,s.sunAlt*rad);
      if(p){
        const r=Math.max(9,focal*.014),k=(1-s.cloud)*(1-s.fog*.5);
        const halo=g.createRadialGradient(p[0],p[1],r*.4,p[0],p[1],r*9);
        const c=s.dusk>.2?'255,190,120':'255,246,214';
        halo.addColorStop(0,'rgba('+c+','+(.7*k)+')');halo.addColorStop(.25,'rgba('+c+','+(.22*k)+')');halo.addColorStop(1,'rgba('+c+',0)');
        g.fillStyle=halo;g.fillRect(p[0]-r*9,p[1]-r*9,r*18,r*18);
      }
    }
    g.restore();
  }
  // Map, Yard and Classic views: one multiply tint over the canvas plus a small time-and-weather chip.
  let overlayKey='',chipKey='';
  function overlay(){
    const tint=document.getElementById('envTint'),chip=document.getElementById('envChip');
    if(!tint||!chip)return;
    const webgl=typeof view3D!=='undefined'&&view3D&&document.getElementById('graphics').value!=='classic'&&!(typeof gpuFailed!=='undefined'&&gpuFailed);
    const color=webgl?'#ffffff':WorldEnv.tintColor();
    if(color!==overlayKey){overlayKey=color;tint.style.background=color;tint.style.opacity=color==='#ffffff'?'0':'1'}
    const text=WorldEnv.label(),show=(typeof game==='undefined'||game.screen!=='welcome')&&!document.getElementById('dialog').open&&!(typeof golfRound!=='undefined'&&golfRound)&&!(typeof hillRide!=='undefined'&&hillRide);
    if(text!==chipKey){chipKey=text;chip.textContent=text}
    chip.hidden=!show;
    if(!chip.onclick)chip.onclick=()=>typeof openDisplay==='function'?openDisplay(null,'time'):document.getElementById('displayMenu').click();
  }
  // Activities drawn on their own 2D canvas (pickleball): CSS filter for the light, and an overlay canvas
  // with a few rain streaks or flakes. Cleans itself up when the canvas leaves the page.
  // How much attach() dims a game canvas for the night and the weather (its CSS brightness).
  function canvasBrightness(){
    const s=WorldEnv.get();
    return (1-.5*s.night*(1-.25*s.moonLit))*(1-.12*Math.max(s.cloud,s.rain)*(1-s.night));
  }
  function attach(target){
    if(!target||target.dataset.envAttached)return;
    target.dataset.envAttached='1';
    const layer=document.createElement('canvas');
    layer.setAttribute('aria-hidden','true');
    layer.style.cssText='position:absolute;pointer-events:none;z-index:2';
    const parent=target.parentElement;
    if(getComputedStyle(parent).position==='static')parent.style.position='relative';
    target.after(layer);
    let filterKey='';
    const tick=()=>{
      if(!target.isConnected){clearInterval(timer);layer.remove();return}
      const s=WorldEnv.get();
      const bright=canvasBrightness(),sat=1-.3*s.night-.15*s.cloud;
      const filter='brightness('+bright.toFixed(2)+') saturate('+sat.toFixed(2)+')'+(s.night>.2?' hue-rotate(-12deg)':'');
      if(filter!==filterKey){filterKey=filter;target.style.filter=filter}
      const w=target.offsetWidth,h=target.offsetHeight;
      if(!w||!h)return;
      if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
      layer.style.left=target.offsetLeft+'px';layer.style.top=target.offsetTop+'px';layer.style.width=w+'px';layer.style.height=h+'px';
      const g=layer.getContext('2d');g.clearRect(0,0,w,h);
      if(Math.max(s.rain,s.snow)>.04)WorldEnv.particles2D(g,w,h,performance.now()/1000);
      if(s.fog>.1){g.fillStyle='rgba('+(s.night>.5?'30,40,64':'210,218,222')+','+(s.fog*.25).toFixed(2)+')';g.fillRect(0,0,w,h)}
    };
    const timer=setInterval(tick,70);
    tick();
  }
  return {sync,paintSky,overlay,attach,canvasBrightness,envA,envB,envW,patchedAll,markWindow,defaultWindow,registerWindows,windowLit,markLamp,registerFixtures,
    stats:()=>(stats=true,{...lastStats}),
    carsSeen:()=>cars.length};
})();
