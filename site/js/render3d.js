/* Olde Highlander Explorer: render3d.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// Rider and walker share a body-relative view model in both graphics modes.
let gpuRiderDrawn=false;
function drawFirstPersonBody(){
  if(!walkView.active||BasementDesign.overview()||gpuRiderDrawn||hillRide||typeof golfRound!=='undefined'&&golfRound)return;
  const {mode,viewYaw,stride,pedalAngle,wheelAngle,steer,walkBlend}=walkView;
  const bike=mode==='bike', pitch=camera.pitch, yaw=bike?viewYaw:0;
  const focal=cameraFocal(),sin=Math.sin(pitch),cos=Math.cos(pitch);
  const cy=Math.cos(yaw),sy=Math.sin(yaw);
  // feet stand where the camera's ground is: the same floor-above-terrain offset syncWalkCamera uses (indoors, on stairs and in the basement the floor is far from the terrain)
  const bodyShift=bike?0:(walkView.air?.height??walkView.ground)-walkTerrain(walkView.point);
  const kneeBend=bike?0:Math.max(0,standingEye-walkView.height);
  const viewPoint=([r,f,z])=>{
    const across=r*cy+f*sy,forward=f*cy-r*sy,up=z+bodyShift-camera.z-Math.sin(pitch);
    return [across,forward*sin+up*cos,forward*cos-up*sin];
  };
  const pieces=[],near=.13;
  const project=([x,y,d])=>[W/2+x*focal/d,H/2-y*focal/d];
  function rod(a,b,width,light,dark=light){
    let p=viewPoint(a),q=viewPoint(b);
    if(p[2]<near&&q[2]<near)return;
    if(q[2]<near)[p,q]=[q,p];
    if(p[2]<near)p=p.map((v,i)=>v+(q[i]-v)*(near-p[2])/(q[2]-p[2]));
    const ap=project(p),bp=project(q),depth=(p[2]+q[2])/2,radius=width*focal/depth;
    const margin=radius+3;
    if(Math.max(ap[0],bp[0])<-margin||Math.min(ap[0],bp[0])>W+margin||
      Math.max(ap[1],bp[1])<-margin||Math.min(ap[1],bp[1])>H+margin)return;
    pieces.push({ap,bp,width:radius,light,dark,depth});
  }
  const legColor=['#546c7c','#293e51'], sole=['#d6d2ca','#7e8280'], shoe=['#41474a','#20282e'];
  for(const side of [-1,1]){
    const phase=side===1?Math.PI:0;
    const swing=stride*1.13+phase;
    const crank=pedalAngle+phase;
    const lateral=side*(bike?.47:.37);
    const hip=[lateral,bike?.06+walkView.sprintBlend*.24:-.16,bike?3.12+walkView.sprintBlend*.41:2.91-kneeBend*.78];
    const ankle=bike?[side*.57,1.03+Math.cos(crank)*.54,1.01+Math.sin(crank)*.54]:
      [lateral,.19+Math.sin(swing)*.84*walkBlend,.16+Math.max(0,Math.cos(swing))*.32*walkBlend];
    const knee=[lateral, bike?1.04+Math.cos(crank)*.37 :.36+Math.sin(swing)*.53*walkBlend+kneeBend*.20,
      bike?2.25+Math.sin(crank)*.31:1.51+Math.max(0,Math.cos(swing))*.19*walkBlend-kneeBend*.23];
    rod(hip,knee,.58,...legColor);
    rod(knee,ankle,.43,...legColor);
    const toe=[ankle[0],ankle[1]+.66,ankle[2]-.018];
    rod([ankle[0],ankle[1]-.12,ankle[2]-.11],[toe[0],toe[1],toe[2]-.11],.35,...sole);
    rod([ankle[0],ankle[1]-.13,ankle[2]],[toe[0],toe[1],toe[2]],.37,...shoe);
    rod([ankle[0]-.11,ankle[1]+.32,ankle[2]+.13],[ankle[0]+.11,ankle[1]+.32,ankle[2]+.13],.04,'#77858b');
    if(bike){
      rod([0,1.03,1.01],[side*.57,ankle[1],ankle[2]-.12],.10,'#a0a6a3','#515b5b');
      rod([ankle[0]-.16,ankle[1],ankle[2]-.17],[ankle[0]+.16,ankle[1],ankle[2]-.17],.15,'#747d7c','#2e3837');
    }
  }
  if(bike){
    const angle=steer*.25,turn=(r,f,z)=>[r*Math.cos(angle)+f*Math.sin(angle),2.22+f*Math.cos(angle)-r*Math.sin(angle),z];
    const axle=turn(0,.64,1.12);
    const wheel=t=>turn(0,.64+Math.cos(t)*1.1,1.12+Math.sin(t)*1.1);
    for(let i=0;i<28;i++){
      const a=i*Math.PI/14,b=(i+1)*Math.PI/14;
      rod(wheel(a),wheel(b),.136,'#343c3c','#202729');
      rod(turn(0,.64+Math.cos(a)*1.02,1.12+Math.sin(a)*1.02),
        turn(0,.64+Math.cos(b)*1.02,1.12+Math.sin(b)*1.02),.033,'#a2aba6','#515e5a');
    }
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7+wheelAngle;
      rod(axle,turn(0,.64+Math.cos(a)*1.01,1.12+Math.sin(a)*1.01),.012,'#bbc3be80');
    }
    const head=[0,2.23,3.35],seat=[0,.26,3.08],crank=[0,1.03,1.01];
    rod(seat,head,.19,'#39958e','#145651');
    rod(head,crank,.21,'#3ba497','#176160');
    rod(crank,seat,.16,'#2c8e82','#1b625a');
    const stem=turn(0,.27,3.84);
    rod(head,stem,.17,'#626e6c','#2a3536');
    for(const side of [-1,1]){
      rod(turn(side*.16,.1,2.8),turn(side*.16,.64,1.12),.115,'#424d4b','#252f2e');
      const curve=turn(side*.65,.25,3.87),grip=turn(side*1.13,.07,3.91);
      rod(stem,curve,.106,'#727c78','#35403f');
      rod(curve,grip,.128,'#596562','#283432');
      rod(turn(side*.88,.08,3.93),turn(side*1.25,.058,3.93),.197,'#4a5554','#202928');
      const hand=turn(side*1.06,.035,4.0),elbow=[side*.95,.37+walkView.sprintBlend*.19,3.88+walkView.sprintBlend*.14];
      rod([side*.72,-.26+walkView.sprintBlend*.44,4.26+walkView.sprintBlend*.44],elbow,.38,'#56615e','#273936');
      rod(elbow,hand,.284,'#b88a6e','#87614b');
      rod(turn(side*.95,.047,4.025),turn(side*1.17,.04,4.025),.22,'#5a635d','#283634');
      rod(turn(side*.7,.31,3.79),turn(side*.99,.51,3.76),.052,'#78837e','#303b38');
    }
  }
  ctx.save();
  pieces.sort((a,b)=>b.depth-a.depth);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const {ap,bp,width,light,dark} of pieces){
    if(width<.45)continue;
    const dx=bp[0]-ap[0],dy=bp[1]-ap[1],length=Math.hypot(dx,dy)||1;
    const u=dy/length*width*.5,v=-dx/length*width*.5;
    ctx.strokeStyle=dark;
    if(light!==dark){
      const g=ctx.createLinearGradient(ap[0]-u,ap[1]-v,ap[0]+u,ap[1]+v);
      g.addColorStop(0,dark);g.addColorStop(.42,light);g.addColorStop(1,dark);
      ctx.strokeStyle=g;
    }
    ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...ap);ctx.lineTo(...bp);ctx.stroke();
  }
  ctx.restore();
}

// The plan remains authoritative. Cache world meshes independently of the camera.
let gpuDevice, gpuCache, buildingGPU=false, gpuFailed=false;
// Set by the pickleball game while it renders its scenery: Classic graphics then leaves out the court fence and net
// (faces flagged courtShell up to this number; see drawAmenityStructures).
let hideCourtShell=0;
let routeDetailCache,socialFaceCache;
function classicSocialFaces(terrain,base){
  const mode=elevationMode;
  if(socialFaceCache?.terrain!==terrain||socialFaceCache?.mode!==mode||socialFaceCache?.base!==base){
    const facets=[];
    drawSocialFeatures((points,color,border)=>{
      const vertices=points.map(([x,y,z])=>[x,y,z+terrain(x,y)]);
      const facet={vertices,color,border};
      facets.push(facet);
      return facet;
    },terrain,base,(roof,...flat)=>{roof.decorations=facets.splice(facets.indexOf(flat[0]));roof.flat=flat.length;});
    socialFaceCache={terrain,mode,base,facets};
  }
  return socialFaceCache.facets;
}
function drawRouteDetails(ground,face){
  const key=[layers.walk,layers.streets,neighborRevision].join('/');
  if(routeDetailCache?.key!==key){
    const surfaces=[],facets=[];
    routePavementDetails((...args)=>surfaces.push(args),(...args)=>facets.push(args));
    routeDetailCache={key,surfaces,facets};
  }
  for(const args of routeDetailCache.surfaces)ground(...args);
  for(const args of routeDetailCache.facets)face(...args);
}
function draw3D(preview=moving3D){
  // A table tennis match draws the basement itself, with the same renderer: the neighborhood rests until it ends.
  if(typeof TableTennisGame!=='undefined'&&TableTennisGame.active())return;
  try { drawScene(preview); }
  catch(error){
    if(!gpuDevice&&!buildingGPU&&$('graphics').value==='classic')throw error;
    console.error('Enhanced view unavailable',error);
    OHDevice.fallback('draw error',error);
    gpuFailed=true;buildingGPU=false;
    $('graphics').value='classic';
    $('graphics').title='Enhanced graphics unavailable on this device';
    drawScene(preview);
  }
}
// True while the WebGL view is in use and its scene includes the surroundings.
const surroundingsShown=()=>!!gpuCache?.surroundings&&!gpuFailed&&$('graphics').value!=='classic';
const texturesWaitUntil=performance.now()+4000;
setTimeout(()=>{if(!gpuCache&&view3D)draw()},4100);
function graphicsFrame(terrain,quick,display,visible){
  if($('graphics').value==='classic'||gpuFailed)return null;
  const T=THREE,high=$('graphics').value==='high',light=$('graphics').value==='light';
  if(!gpuDevice){
    gpuDevice=new T.WebGLRenderer({alpha:true,antialias:!light&&!OHDevice.profile.phone,powerPreference:'high-performance'});
    gpuDevice.debug.onShaderError=()=>{throw Error('GPU shader compilation failed')};
    gpuDevice.shadowMap.enabled=true;
    gpuDevice.shadowMap.type=T.PCFSoftShadowMap;
    gpuDevice.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();gpuFailed=true;$('graphics').value='classic';OHDevice.contextLost();draw()});
    gpuDevice.domElement.addEventListener('webglcontextrestored',()=>{gpuFailed=false;gpuCache=null;draw()});
  }
  // The neighborhood and the planned yard rebuild separately: editing the yard leaves the rest alone.
  const r=gpuDevice,key=JSON.stringify([layers,elevationMode,high,light,neighborRevision,routeLook.detail,routeLook.season,displayPrefs.crossings,Object.values(materialImages).filter(i=>i.naturalWidth).length,surroundingsReady()]);
  const yardKey=JSON.stringify([state.objects,state.year,selection]);
  // Sharper ground and walls at grazing angles, within what the GPU offers.
  const anisotropy=Math.min(high?16:8,r.capabilities.getMaxAnisotropy());
  function show(){
    const {scene,sun,cam,hemisphere,ride,verge,activity,foliageClock}=gpuCache,d=camera.distance,a=camera.azimuth,p=camera.pitch;
    const x=camera.x-d*Math.cos(p)*Math.sin(a),y=camera.y-d*Math.cos(p)*Math.cos(a),z=camera.z+terrain(x,y);
    cam.position.set(x,z+d*Math.sin(p),y);cam.lookAt(camera.x,z,camera.y);
    updateInteriorFov(performance.now());
    const aspect=W/H,fov=360/Math.PI*Math.atan(H/(2*cameraFocal()));
    const near=walkView.active?.22:Math.max(.35,d*.002);
    // Overview cameras see the distant haze out to the horizon; on foot the fog hides it sooner.
    const far=walkView.active?60000:Math.max(60000,d*45);
    if(cam.aspect!==aspect||cam.fov!==fov||cam.near!==near||cam.far!==far){
      Object.assign(cam,{aspect,fov,near,far});
      cam.updateProjectionMatrix();
    }
    // Shadow coverage around the camera: on foot it reaches the houses across the street.
    const span=walkView.active?(high?460:400):d>900?1600:d>300?680:300,step=span/4;
    const u=Math.round(camera.x/step)*step,v=Math.round(camera.y/step)*step;
    const afternoon=routeLook.detail&&routeLook.afternoon;
    const palette=routeLook.detail?routePalette(afternoon):
      {sun:0xffedcf,sky:0xe3f0ff,ground:0xc4bd99,position:[-1100,1700,820],fog:0xc9dce0,intensity:2.12,ambient:1.85};
    // Time of day and weather (world-env.js) move the sun or moon and set the light and haze colors.
    const world=WorldEnv.lighting(palette),haze=WorldEnv.skyColors('#76a8d1','#cadddf',palette.fog);
    const target=[u,v,span,afternoon,Math.round(world.altitude*2),Math.round(world.azimuth*2),world.useSun].join();
    if(target!==gpuCache.target){
      gpuCache.target=target;
      sun.target.position.set(u,0,v);
      const [dx,dy,dz]=world.dir;
      sun.position.set(u+dx*2200,dy*2200,v+dz*2200);
      Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:5400});
      sun.shadow.camera.updateProjectionMatrix();sun.shadow.needsUpdate=true;
    }
    // More sun and less sky fill than the shared palette, so shadows and sunlit walls read.
    // (route-detail.js keeps its values for the standalone trails page.)
    sun.color.set(world.sunColor);sun.intensity=world.intensity;
    hemisphere.color.set(world.skyColor);hemisphere.groundColor.set(world.groundColor);hemisphere.intensity=world.ambient;
    scene.fog.color.set(haze.fogHex);
    // Thin the haze for overview cameras so the whole neighborhood stays crisp.
    scene.fog.density=WorldEnv.fogDensity(.00013*Math.min(1,1100/d),d);
    const motionScale=walkView.active?(gpuCache.motionScale??1):1;
    // Phones pack 3 pixels to a point on a small canvas, so they can afford (and need) a finer picture.
    const phone=Math.min(W,H)<600&&(devicePixelRatio||1)>=2;
    const scale=Math.min(light?1:devicePixelRatio||1,walkView.active?(phone?(high?1.75:1.5):high?1.5:1.18):quick?(high?1.35:1):high?2:phone?1.75:1.5,
      Math.sqrt((high?5200000:2600000)/(W*H)))*motionScale;
    const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
    if(r.domElement.width!==w||r.domElement.height!==h)r.setSize(w,h,false);
    $('graphics').title='Balanced saves memory. High detail sharpens surfaces and shadows.';
    const time=neighborhoodTime();
    foliageClock.value=time;
    activity.update(put=>drawNeighborhoodActivity(time,[x,y],terrain,put,visible));
    if(!gpuCache.region&&gpuCache.surroundings&&RegionTraffic.ready()){
      gpuCache.region=RegionTraffic.build(T,{height:gpuCache.regionHeight,budget:gpuCache.regionBudget,key:gpuCache.regionKey})||false;
      if(gpuCache.region)scene.add(gpuCache.region.group);
    }
    if(gpuCache.region)gpuCache.region.update(time,regionLevels(),WorldEnv.get().headlights,displayPrefs.activity);
    WorldEnv3D.sync(gpuCache,r,cam,terrain,[x,y],walkView.active,performance.now()/1000,d);
    ride?.update(walkView);
    SlideScene.sync(gpuCache,T,performance.now()/1000);
    HouseInterior.sync(gpuCache,T,terrain);
    ClubhouseInterior.sync(gpuCache,T,terrain);
    TracedInteriors.sync(gpuCache,T,terrain);
    if(HouseInterior.needsFrame()||ClubhouseInterior.needsFrame())requestAnimationFrame(()=>draw());
    verge?.update(x,y,walkView.active||d<68);
    // The sharp ground patch sits a little ahead of the camera's target, where the eye is.
    const lead=walkView.active?55:Math.min(40,d*.16);
    gpuCache.finish.update(camera.x+Math.sin(a)*lead,camera.y+Math.cos(a)*lead,walkView.active||d<430,
      (g,X,Y,span,size)=>{
        const active=[...gpuCache.worldMarks,...gpuCache.yardMarks].filter(m=>overlaps(m,X,Y,span));
        paintGround(g,X,Y,span,size,active,gpuCache.water);
        return {active:active.filter(m=>!m.fine),water:gpuCache.water};
      });
    gpuRiderDrawn=ride?.group.visible===true;
    const renderStart=performance.now();
    r.render(scene,cam);ctx.drawImage(r.domElement,0,0,W,H);display(layers.social);
    if(quick&&walkView.active){
      const elapsed=performance.now()-renderStart;
      gpuCache.frameCost=(gpuCache.frameCost??elapsed)*.88+elapsed*.12;
      gpuCache.sampleCount=(gpuCache.sampleCount??0)+1;
      if(gpuCache.sampleCount%18===0){
        if(gpuCache.frameCost>27)gpuCache.motionScale=Math.max(.68,motionScale-.12);
        else if(gpuCache.frameCost<14)gpuCache.motionScale=Math.min(1,motionScale+.08);
      }
    }
  }
  if(gpuCache?.key===key&&gpuCache.yardKey===yardKey){show();return true}
  // Build once with every texture rather than once before and again after they arrive.
  // Each texture's onload redraws; a stalled download stops holding the build after a few seconds.
  if(!gpuCache&&performance.now()<texturesWaitUntil&&(!surroundingsReady()||!Object.values(materialImages).every(i=>i.complete)))return true;
  const yardOnly=gpuCache?.key===key;
  const marks=[],trees=[],water=[],S=640;
  let yardStart=null;
  function add(rings,fill,stroke,open=false,material,extra){
    let l=Infinity,t=Infinity,b=-Infinity,h=-Infinity;
    for(const ring of rings)for(const [x,y] of ring){l=Math.min(l,x);t=Math.min(t,y);b=Math.max(b,x);h=Math.max(h,y)}
    marks.push({rings,fill:fill&&groundTone(fill),stroke:stroke&&groundTone(stroke),open,l,t,b,h,
      surface:groundClass(fill,material),...extra});
  }
  // A smooth painted image (the hill's grass), placed by a canvas transform.
  function image(canvas,matrix,corners){
    const [l,t,b,h]=surroundingsBox([corners]);
    marks.push({rings:[corners],image:canvas,matrix,l,t,b,h,surface:null});
  }
  // Everything captured after this call belongs to the planned yard.
  function markYard(faceCount){yardStart={marks:marks.length,trees:trees.length,faces:faceCount}}
  function overlaps(m,X,Y,size=S){return m.l<=X+size+2&&m.b>=X-2&&m.t<=Y+size+2&&m.h>=Y-2}
  function texture(maps,name){
    if(!materialImages[name]?.naturalWidth)return null;
    if(!maps[name]){
      const m=maps[name]=new T.Texture(materialImages[name]);m.colorSpace=T.SRGBColorSpace;
      m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=anisotropy;m.needsUpdate=true;
    }
    return maps[name];
  }
  // Paint a square of ground: the marks in order, then water. The ground shader adds the grain.
  // Fine marks (joints, edge lines) only appear where a pixel is small enough to hold them.
  function paintGround(g,X,Y,S,n,active,waterList){
    g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;
    g.fillStyle='#889b6d';g.fillRect(0,0,n,n);g.scale(n/S,n/S);g.translate(-X,-Y);
    // The mapped surroundings first; the model's own grounds keep the neighborhood's base color.
    paintSurroundings(g,[X,Y,X+S,Y+S],S/n,{mask:true});
    g.lineJoin='round';g.lineWidth=Math.max(.26,S/n*.8);
    const base=g.lineWidth,fine=S/n<.2;
    for(const m of active){
      if(m.fine&&!fine)continue;
      g.lineWidth=m.width||base;
      if(m.image){g.save();g.transform(...m.matrix);g.imageSmoothingQuality='high';g.drawImage(m.image,0,0);g.restore();continue}
      g.beginPath();for(const ring of m.rings){ring.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));if(!m.open)g.closePath()}
      if(m.fill){g.fillStyle=m.fill;g.fill('evenodd');if(!m.stroke&&!m.open){g.strokeStyle=m.fill;g.stroke()}}
      if(m.stroke){g.strokeStyle=m.stroke;g.stroke()}
    }
    for(const {outline,colors,finishes} of waterList){
      const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),t=Math.min(...ys),h=Math.max(...ys);
      if(a>X+S||b<X||t>Y+S||h<Y)continue;
      g.save();g.beginPath();outline.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
      const wash=g.createLinearGradient(a,t,b,h);colors.forEach((v,i)=>wash.addColorStop(i/(colors.length-1),v));
      g.fillStyle=wash;g.fillRect(a,t,b-a,h-t);
      for(let i=0;i<700;i++){
        g.fillStyle=i%3?'#ffffff24':'#123b5119';
        g.fillRect(a+(b-a)*(i*.618034%1),t+(h-t)*(i*.414214%1),.45+(b-a)*.023,.23);
      }
      g.restore();
      for(const [ring,tint] of finishes){
        g.beginPath();ring.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
        g.closePath();g.fillStyle=tint;g.fill();
      }
    }
  }
  function paintTile(tile,yardMarks,waterList,vergeMasks){
    const {X,Y,n,canvas:c}=tile;
    const active=[...tile.active,...yardMarks.filter(m=>overlaps(m,X,Y))];
    paintGround(c.getContext('2d'),X,Y,S,n,active,waterList);
    if(tile.map)tile.map.needsUpdate=true;
    if(tile.maskSize){
      tile.mask=surfaceCanvasMask(T,active.filter(m=>!m.fine),waterList,X,Y,S,tile.maskSize,tile.mask);
      vergeMasks.set([X,Y].join('/'),tile.mask);
    }
  }
  // Batch faces and tree cards by material into meshes under parent.
  function meshBatches(faces,treeList,maps,foliageClock,parent){
    const batches=new Map();
    const windows=[];
    function polygon(points,color,name,leaf=false,uvs=null,detail=false,shell=false,win=null){
      if(points.length<3||!points.every(p=>p.every(Number.isFinite)))return;
      const [x,z,y]=points[0],key=[Math.floor(x/450),Math.floor(y/450),name,leaf,detail,shell].join('/');
      if(!batches.has(key))batches.set(key,{pos:[],uv:[],rgb:[],win:[],name,leaf,detail,shell});
      const b=batches.get(key),v=points.map(p=>new T.Vector3(...p)),normal=new T.Vector3();
      v.forEach((a,i)=>normal.add(new T.Vector3().crossVectors(a,v[(i+1)%v.length])));
      const [nx,ny,nz]=normal.toArray().map(Math.abs),plane=points.map(([x,z,y])=>ny>=nx&&ny>=nz?[x,-y]:nx>nz?[y,z]:[x,z]);
      const tris=points.length===4?[[0,1,2],[0,2,3]]:T.ShapeUtils.triangulateShape(plane.map(p=>new T.Vector2(...p)),[]);
      const tint=new T.Color(typeof color==='string'?color.replace(/^(#[a-f0-9]{6})[a-f0-9]{2}$/i,'$1'):'#869fa3'),s=surfaces3D[name];
      if(s&&texture(maps,name))tint.lerp(new T.Color(1,1,1),.76);
      // Window panes: the seeds the glass shader uses to decide which are lit tonight (world-env3d.js).
      const pane=name==='glass'?win||WorldEnv3D.defaultWindow(x,y,z):null;
      if(win)windows.push(win);
      for(const tri of tris)for(const i of tri){
        if(pane)b.win.push(pane.seed,pane.upper,pane.house,pane.kind);
        b.pos.push(...points[i]);b.rgb.push(tint.r,tint.g,tint.b);
        b.uv.push(...(uvs?.[i]||[plane[i][0]/(s?.u||1),plane[i][1]/(s?.v||1)]));
      }
    }
    for(const f of faces)if(f.points)polygon(f.points.map(([x,y,z])=>[x,z+terrain(x,y),y]),f.color,f.material??(f.paint?'paint':undefined),false,null,f.border==='detail',f.clubShell?'club':f.courtShell?'court'+f.courtShell:f.homeShell?'home:'+f.homeShell:!!f.houseShell,f.material==='glass'?f.win:null);
    WorldEnv3D.registerWindows(parent,windows);
    WorldEnv3D.registerFixtures(parent,faces.filter(f=>f.points&&f.material==='lamp'&&f.fixture).map(f=>f.fixture));
    treeList.forEach(([x,y,w,h,style,depth=w],i)=>{
      if(routeLook.detail&&x>=-190&&x<=190&&y>=-145&&y<25){
        routeTree([x,y,w,h,style,depth],i,terrain,polygon,routeLook.season);
        return;
      }
      const fir=['spruce','cedar','evergreen'].includes(style),name=(fir?'fir':style==='gold'?'amber':'oak')+i%3;
      const z=terrain(x,y)-.1,uv=[[0,0],[1,0],[1,1],[0,1]];
      for(let j=0;j<4;j++){
        const a=i*2.4+j*Math.PI/4,u=Math.cos(a)*w/2,v=Math.sin(a)*depth/2;
        polygon([[x-u,z,y-v],[x+u,z,y+v],[x+u,z+h,y+v],[x-u,z+h,y-v]],'#ffffff',name,true,uv);
      }
      for(let j=0;j<4;j++){
        const a=i+j*1.57,u=Math.cos(a),v=Math.sin(a),r=w*(fir?.24:.31),cx=x+u*w*.15,cy=y+v*depth*.15,k=z+h*(fir?.51:.71);
        polygon([[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[cx+r*(a*u-b*v),k+r*b*.42,cy+r*(a*v+b*u)]),'#ffffff',fir?'pine':style==='gold'?'gold':'leaves',true,uv);
      }
    });
    for(const b of batches.values()){
      if(!b.pos.length)continue;
      const geo=new T.BufferGeometry();
      for(const [name,data,size] of [['position',b.pos,3],['color',b.rgb,3],['uv',b.uv,2],['aWin',b.win,4]])if(data.length)geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
      geo.computeVertexNormals();
      const opts={map:texture(maps,b.name),vertexColors:true,side:T.DoubleSide};
      const mat=b.leaf?new T.MeshBasicMaterial({...opts,alphaTest:.34,alphaToCoverage:true}):new T.MeshStandardMaterial({...opts,roughness:.82,polygonOffset:b.detail,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
      if(b.leaf){
        mat.onBeforeCompile=shader=>{
          shader.uniforms.foliageTime=foliageClock;
          shader.vertexShader='uniform float foliageTime;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>',`#include <begin_vertex>
              float gust = sin(foliageTime*1.11 + position.x*.071 + position.z*.059)
                         - sin(position.x*.071 + position.z*.059);
              transformed.x += gust * uv.y * .13;
              transformed.z += gust * uv.y * .072;`);
        };
      }
      const rideTube=b.name==='ridetube';
      if(b.name==='lamp'){
        // Light fixture lenses: lit from dusk to dawn with the streetlights (envA.z), warm and bright.
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
              totalEmissiveRadiance += vec3(1.,.74,.42) * 1.6 * envA.z;`);
        };
        mat.customProgramCacheKey=()=>'fixture-lamp';
      }
      if(b.name!=='paint'&&b.name!=='glass'&&!b.leaf&&!mat.onBeforeCompile.toString().includes('shader')){
        // Every other built surface (Lot 251's siding, stone, trim and roof, the clubhouse, The Social, decks):
        // the same faint fill neighbor homes' paint keeps at night (paint below), so buildings read as dark
        // buildings rather than black cutouts. Negligible by day.
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
              totalEmissiveRadiance += diffuseColor.rgb * .035;`);
        };
        mat.customProgramCacheKey=()=>'shell-fill';
      }
      if(b.name==='paint'){
        // A little fill light on house paint, so light colors still read on shaded walls.
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
              totalEmissiveRadiance += diffuseColor.rgb * .2 * envA.w;`);
        };
      }
      if(b.name==='glass'){
        mat.roughness=.19;
        // Panes sit in the plane of their frames: always draw the glass in front, so lit windows don't stripe.
        mat.polygonOffset=true;mat.polygonOffsetFactor=-2;mat.polygonOffsetUnits=-6;
        mat.onBeforeCompile=shader=>{
          shader.uniforms.envW={value:WorldEnv3D.envW};
          shader.vertexShader=shader.vertexShader.replace('void main() {','attribute vec4 aWin;\nvarying vec4 vWin;\nvoid main() {\n  vWin=aWin;');
          shader.fragmentShader=shader.fragmentShader.replace('void main() {','uniform vec4 envW;\nvarying vec4 vWin;\nvoid main() {').replace('#include <opaque_fragment>',`
            vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float skyline=.035*sin(ray.x*43.)+.018*sin(ray.z*91.);
            vec3 reflection=mix(vec3(.055,.093,.071),vec3(.36,.53,.65),smoothstep(skyline-.02,skyline+.035,ray.y));
            outgoingLight=mix(outgoingLight,reflection,.51);
            // Lit windows at night. Each pane is on or off as a whole, decided per household and room
            // by the clock (WorldEnv3D.envW): x households up, y ground floor, z upstairs, w public.
            float paneOn=vWin.w>.5?step(vWin.x,envW.w):step(vWin.z,envW.x)*step(vWin.x,mix(envW.y,envW.z,vWin.y));
            float tone=fract(vWin.x*7.31+vWin.z*3.17);
            vec3 room=tone<.68?vec3(1.,.71,.38):tone<.92?vec3(1.,.86,.64):vec3(.07,.13,.4);
            float level=(.78+.4*fract(vWin.x*13.7+vWin.z*5.1))*(tone<.92?1.:.7);
            outgoingLight=mix(outgoingLight,room*level,envA.z*paneOn*.94);
            #include <opaque_fragment>
          `);
        };
        mat.customProgramCacheKey=()=>'lit-windows';
      }
      const mesh=new T.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=!b.leaf;mesh.renderOrder=b.detail?1:0;if(rideTube)mesh.name='ridetube';if(b.shell===true)mesh.userData.houseShell=true;if(b.shell==='club')mesh.userData.clubShell=true;if(b.shell==='court1'||b.shell==='court2')mesh.userData.courtShell=b.shell==='court1'?1:2;if(typeof b.shell==='string'&&b.shell.startsWith('home:'))mesh.userData.homeShell=+b.shell.slice(5);parent.add(mesh);
    }
  }
  // Swap in a new yard layer and repaint only the ground tiles the old or new yard touches.
  function buildYard(faces){
    const c=gpuCache;
    c.yard.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});
    c.scene.remove(c.yard);
    c.yard=new T.Group();c.scene.add(c.yard);
    meshBatches(faces,trees,c.maps,c.foliageClock,c.yard);
    const touched=[...c.yardMarks,...marks];
    for(const tile of c.tiles)if(touched.some(m=>overlaps(m,tile.X,tile.Y)))paintTile(tile,marks,c.water,c.vergeMasks);
    c.yardMarks=marks;c.yardKey=yardKey;
    c.finish.invalidate();
    c.verge?.refresh();c.sun.shadow.needsUpdate=true;
  }
  function build(faces){
    if(yardOnly)return buildYard(faces);
    if(gpuCache){
      // The surroundings group outlives the scene; surroundingsGroup disposes it when it changes.
      if(surroundingsBuilt)gpuCache.scene.remove(surroundingsBuilt.group);
      gpuCache.scene.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()});
      for(const texture of Object.values(gpuCache.maps))texture.dispose();
      for(const texture of gpuCache.groundTextures)texture.dispose();
      gpuCache.verge?.mesh.dispose();gpuCache.sun.shadow.dispose();gpuCache=null;
    }
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,1,.35,42000);
    scene.fog=new T.FogExp2(0xc9dce0,.00013);
    const sun=new T.DirectionalLight(0xffedcf,2.12);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(high?2048:light?512:1024);
    sun.shadow.normalBias=.14;sun.shadow.bias=-.000055;sun.shadow.autoUpdate=false;
    const hemisphere=new T.HemisphereLight(0xe3f0ff,0xc4bd99,1.85);
    scene.add(sun,sun.target,hemisphere);
    const ride=routeLook.detail?createRideModel(T):null;
    if(ride)scene.add(ride.group);
    const activity=NeighborhoodMotion.webGL(T);
    scene.add(activity.mesh);
    const foliageClock={value:0};
    const maps={},vergeMasks=new Map(),groundTextures=[],tiles=[];
    const finish=createGroundFinish(T,{high,light,anisotropy});
    groundTextures.push(...finish.textures);
    const split=yardStart||{marks:marks.length,trees:trees.length,faces:faces.length};
    const worldMarks=marks.slice(0,split.marks),yardMarks=marks.slice(split.marks);
    // Paint all paving into the grade surface. Adjacent tiles share sampling positions.
    const [west,north,east,south]=community.extent;
    for(let X=Math.floor((west-450)/S)*S;X<east+450;X+=S)for(let Y=Math.floor((north-450)/S)*S;Y<south+450;Y+=S){
      const active=worldMarks.filter(m=>overlaps(m,X,Y));
      const near=X>=-640&&X<=0&&Y>=-640&&Y<=0;
      const venue=[amenities.center,social.center,[1030,1091]].some(([x,y])=>x>=X-120&&x<=X+S+120&&y>=Y-130&&y<=Y+S+130);
      const routeTile=routeLook.detail&&X>=-640&&X<=0&&Y>=-640&&Y<=640;
      const strip=surroundingsReady()&&stripTouches(X,Y,S);
      const n=near||venue||routeTile?(high?2048:light?512:1024):strip?(high?1536:light?384:1024):active.length>12?(high?1024:light?256:512):light?64:128;
      const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
      const tile={X,Y,n,canvas,active,maskSize:routeTile?(high?1024:768):n>=512?512:0};
      paintTile(tile,yardMarks,water,vergeMasks);
      const map=tile.map=new T.CanvasTexture(canvas);map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=anisotropy;
      groundTextures.push(map);
      const xs=terrainAxes(X,S,'x',routeLook.detail),ys=terrainAxes(Y,S,'y',routeLook.detail),pos=[],uv=[],idx=[];
      ys.forEach((y,j)=>xs.forEach((x,i)=>{
        let k=pos.length/3;pos.push(x,terrain(x,y),y);uv.push((x-X)/S,(y-Y)/S);
        if(i&&j)idx.push(k-xs.length-1,k-1,k,k-xs.length-1,k,k-xs.length);
      }));
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
      const mat=new T.MeshStandardMaterial({map,roughness:1,side:T.DoubleSide});
      if(tile.mask)groundTextures.push(tile.mask.texture);
      applyGroundFinish(mat,finish,tile.mask?.texture);
      tiles.push(tile);
      const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh);
    }
    // Distant surroundings beyond the tiles: mapped ground, lakes, buildings and trees.
    let X1=Math.floor((west-450)/S)*S,Y1=Math.floor((north-450)/S)*S;
    const inner=[X1,Y1];while(X1<east+450)X1+=S;while(Y1<south+450)Y1+=S;inner.push(X1,Y1);
    const around=surroundingsGroup(T,{terrain,high,light,inner,anisotropy});
    if(around)scene.add(around.group);
    // Regional traffic sits on the backdrop as drawn; built on the first frame its data is ready (show()).
    const regionHeight=(x,y)=>(surroundingsBuilt?.surface||terrain)(x,y)+.15;
    const regionKey=[high,light,OHDevice.profile.phone,elevationMode,inner.join()].join('/');
    const margin=surroundingsCardTrees(high,inner,light);
    trees.splice(split.trees,0,...margin);split.trees+=margin.length;
    meshBatches(faces.slice(0,split.faces),trees.slice(0,split.trees),maps,foliageClock,scene);
    const yard=new T.Group();scene.add(yard);
    meshBatches(faces.slice(split.faces),trees.slice(split.trees),maps,foliageClock,yard);
    const verge=routeLook.detail?createGrassVerge(T,vergeMasks,terrain,high):null;
    if(verge)scene.add(verge.mesh);
    gpuCache={key,yardKey,finish,worldMarks,scene,cam,sun,hemisphere,ride,verge,activity,foliageClock,groundTextures,maps,tiles,yard,yardMarks,water,vergeMasks,surroundings:!!around,
      region:null,regionHeight,regionKey,regionBudget:RegionTraffic.budgetFor(high?'high':light?'light':'balanced',OHDevice.profile.phone)};
  }
  return {add,image,trees,water,build,markYard,yardOnly};
}

function drawScene(preview=moving3D) {
  gpuRiderDrawn=false;
  if(walkView.active){
    const signature=[layers.terrain,layers.house,layers.social,layers.amenities,layers.neighborHomes,
      layers.communityBuildings,layers.green,elevationMode,routeLook.detail,neighborRevision].join('/');
    if(walkView.layerSignature!==signature){
      walkView.layerSignature=signature;
      walkView.solids=walkSolids();
      walkView.ground=walkFloor(walkView.point);
    }
    syncWalkCamera();
    if(typeof golfRound!=='undefined'&&golfRound)golfApplyCamera();
  }
  $('northNeedle').style.transform='rotate('+((camera.azimuth-Math.PI)*180/Math.PI)+'deg)';
  const animationTime=neighborhoodTime();
  const renderRatio=preview?Math.min(1.25,ratio):ratio;
  canvasResolution(renderRatio);
  ctx.setTransform(renderRatio,0,0,renderRatio,0,0);
  const sky = ctx.createLinearGradient(0,0,0,H);
  const late=routeLook.detail&&routeLook.afternoon,daylight=routePalette(late);
  const world=WorldEnv.get(),skyPaint=WorldEnv.skyColors(routeLook.detail?daylight.skyTop:'#75a7cf',routeLook.detail?daylight.skyHorizon:'#c7dfed',routeLook.detail?daylight.fog:0xc9dce0);
  sky.addColorStop(0,skyPaint.top);sky.addColorStop(.50,skyPaint.horizon);sky.addColorStop(1,WorldEnv.skyColors('#e5eedf','#e5eedf',0).top);
  ctx.fillStyle = sky;ctx.fillRect(0,0,W,H);
  const ca = Math.cos(camera.azimuth), sa = Math.sin(camera.azimuth);
  const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
  const focal = cameraFocal(), horizon = H*.50;
  // Wrap the cloud panorama at the compass seam and pin its base to the horizon.
  const skyline=horizon-focal*Math.tan(camera.pitch), panorama=materialImages.sky;
  const cloudsVisible=world.day*(1-.55*world.cloud)*(1-.6*world.fog);
  if(!late&&skyline>0&&panorama.complete&&panorama.naturalWidth&&cloudsVisible>.03){
    const span=Math.max(W,2*Math.PI*focal), height=Math.max(H*.9,focal*1.15);
    const offset=((camera.azimuth*span/(2*Math.PI)+W*.5)%span+span)%span;
    ctx.save();ctx.globalAlpha=cloudsVisible;
    ctx.fillStyle=WorldEnv.skyColors('#5797c5','#5797c5',0).top;ctx.fillRect(0,0,W,Math.max(0,skyline-height));
    for(let x=offset-span;x<W;x+=span)ctx.drawImage(panorama,x,skyline-height,span+.5,height+1);
    ctx.restore();
  }
  // Sun, moon and stars sit behind the model; the camera faces the compass bearing pi minus its azimuth.
  WorldEnv3D.paintSky(ctx,W,H,focal,skyline,Math.PI-camera.azimuth,performance.now()/1000);
  // Haze at the true horizon, where the distant surroundings fade out.
  if(surroundingsShown()&&skyline>0){
    const fog=skyPaint.fog;
    const band=Math.max(24,H*.1),haze=ctx.createLinearGradient(0,skyline-band,0,skyline);
    haze.addColorStop(0,fog+'00');haze.addColorStop(1,fog);
    ctx.fillStyle=haze;ctx.fillRect(0,skyline-band,W,band);
    ctx.fillStyle=fog;ctx.fillRect(0,skyline,W,Math.max(0,H-skyline));
  }
  const terrain=layers.terrain?(routeLook.detail?routeElevation:neighborhoodTerrain):flatTerrain;
  const cameraGround=terrain(camera.x-camera.distance*cp*sa,camera.y-camera.distance*cp*ca);
  const horizontal=W/(2*focal),vertical=H/(2*focal);
  function toCamera(x,y,height){
    const dx=x-camera.x,dy=y-camera.y,dz=height-camera.z-cameraGround;
    const forward=dx*sa+dy*ca;
    return [dy*sa-dx*ca,forward*sp+dz*cp,camera.distance+forward*cp-dz*sp];
  }
  const worldToCamera=([x,y,z])=>toCamera(x,y,z+terrain(x,y));
  const toScreen=([x,y,d])=>[W/2+x*focal/d,horizon-y*focal/d];
  const horizontalRadius=Math.hypot(1,horizontal),verticalRadius=Math.hypot(1,vertical);
  function sphereOnScreen(center,radius){
    const [x,y,depth]=worldToCamera(center);
    return depth+radius>=2&&Math.abs(x)<=depth*horizontal+radius*horizontalRadius&&
      Math.abs(y)<=depth*vertical+radius*verticalRadius;
  }
  const capture=graphicsFrame(terrain,preview,drawLabels,sphereOnScreen);if(capture===true)return;if(capture){buildingGPU=true;OHDevice.buildStart();preview=false}
  function cameraClip(points) {
    const near=walkView.active?.48:2;
    if(points.every(p=>p[2]>=near))return points;
    if(points.every(p=>p[2]<near))return [];
    const result = [];
    for (const [a,b] of edges(points)) {
      if (a[2]>=near) result.push(a);
      if ((a[2]>=near)!==(b[2]>=near)) {
        const t=(near-a[2])/(b[2]-a[2]);
        result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),near]);
      }
    }
    return result;
  }
  // Reject polygons wholly outside a view plane before clipping and allocating screen vertices.
  function outsideView(points,padding=0){
    let outside=31;
    const near=walkView.active?.48:2;
    const hPad=horizontal+padding/focal,vPad=vertical+padding/focal;
    for(const [x,y,z] of points){
      const h=z*hPad,v=z*vPad;
      const code=(z<near?16:0)|(x<-h?1:0)|(x>h?2:0)|(y<-v?4:0)|(y>v?8:0);
      outside&=code;
      if(!outside)return false;
    }
    return outside!==0;
  }
  function projectPolygon(points,padding=0){
    if(outsideView(points,padding))return null;
    const clipped=cameraClip(points);
    return clipped.length>=3?clipped.map(toScreen):null;
  }
  function projectGround(ring){
    const heights=groundVertexHeights(ring,terrain);
    return projectPolygon(ring.map(([x,y],i)=>toCamera(x,y,heights[i])));
  }
  function paint(pts,fill,stroke,material,worldPoints,axis){
    const screen=projectPolygon(pts);
    if(!screen)return;
    poly(screen,fill,stroke,.7);
    if(!preview&&material&&pts.every(p=>p[2]>2))textureSurface(screen,worldPoints,material,axis);
  }
  const atHeight=(pts,z=0)=>pts.map(([x,y])=>[x,y,z]);
  function ground(pts,color,stroke,material){
    if(capture)return capture.add([pts],color,stroke,false,material);
    const heights=groundVertexHeights(pts,terrain);
    const vertices=pts.map(([x,y],i)=>toCamera(x,y,heights[i]));
    const screen=projectPolygon(vertices);
    if(!screen)return;
    poly(screen,color,stroke,.7);
    if(!preview&&material&&vertices.every(p=>p[2]>2))textureSurface(screen,pts,material,'xy');
  }
  function waterSurface(outline,colors,edge,finishes=[]){if(capture){
      ground(outline,colors[1],edge);
      capture.water.push({outline,colors,finishes});return;
    }
    const projected=cameraClip(atHeight(outline).map(worldToCamera)).map(toScreen);
    if(projected.length<3||projected.every(([x])=>x<0)||projected.every(([x])=>x>W)||
      projected.every(([,y])=>y<0)||projected.every(([,y])=>y>H))return;
    if(preview){poly(projected,colors[1],edge,.7);for(const [ring,tint] of finishes)ground(ring,tint);return;}
    const ys=projected.map(p=>p[1]);
    const upper=Math.min(...ys),lower=Math.max(...ys);
    const surface=ctx.createLinearGradient(0,upper,0,Math.max(upper+1,lower));
    colors.forEach((color,i)=>surface.addColorStop(i/(colors.length-1),color));
    poly(projected,surface,edge,1);
    for(const [ring,tint] of finishes)ground(ring,tint);
    const xs=projected.map(p=>p[0]),left=Math.max(0,Math.min(...xs)),right=Math.min(W,Math.max(...xs));
    if(right-left<20||lower-upper<8)return;
    ctx.save();ctx.clip();ctx.beginPath();
    for(let i=0;i<85;i++){
      const u=left+(right-left)*((i*.61803399)%1),v=upper+(lower-upper)*((i*.41421356)%1);
      const length=(right-left)*(.008+.025*(.5+.5*Math.sin(i*21)));
      ctx.moveTo(u,v);ctx.quadraticCurveTo(u+length*.4,v-.55,u+length,v);
    }
    ctx.lineWidth=.8;ctx.strokeStyle='#e1f4e842';ctx.stroke();ctx.restore();
  }
  const faces=[],shadowFaces=[];
  // A yard edit only needs the yard's pieces; the cached neighborhood stays as built.
  if(capture?.yardOnly){drawYardObjects();capture.build(faces);buildingGPU=false;return drawScene(moving3D)}
  const [west,north,east,south]=community.extent;
  // With the mapped surroundings, the GPU ground tiles paint their own base (paintTile).
  if(!capture||!surroundingsReady())ground([[west-500,north-500],[east+500,north-500],[east+500,south+500],[west-500,south+500]],'#a3ae8f');
  if(!capture&&layers.terrain)drawElevationGround(projectGround,worldToCamera,preview);
  if(layers.green)for(const {name,outline} of community.water){
    if(name==='Stormwater basin'){
      const center=centerOf(outline);
      ground(outline,'#85945e','#73824e');
      ground(outline.map(p=>p.map((v,i)=>center[i]+(v-center[i])*.84)),'#a7ae78');
    }else{
      waterSurface(outline,['#688f98','#4c7f8b','#3d6871'],'#52736e');
    }
  }
  const socialVisible=layers.social&&visibleSphere([...social.center,30],650);
  if(socialVisible){
    if(capture){
      // Prairie grass over the hill, fading into the surrounding ground at its foot.
      const prairie=socialPrairie();
      capture.image(prairie.canvas,prairie.matrix,prairie.corners);
      const finish=hillGround();
      capture.image(finish.canvas,finish.matrix,finish.corners);
    }else if(layers.terrain&&elevationMode===elevationModes[0]){
      const mesh=socialMeshes[preview||camera.distance>1400?2:camera.distance>730?1:0];
      const finishes=socialTileFinishes(mesh);
      const tiles=mesh.map(tile=>({tile,depth:worldToCamera([...tile.center,0])[2]})).sort((a,b)=>b.depth-a.depth);
      for(const {tile,depth} of tiles){
        if(!tile.occludes){ground(tile.ring,tile.color);continue;}
        const points=atHeight(tile.ring);
        // Draw opaque hillside patches in the same depth order as scenery.
        // The far corner leaves surface details visible on their own patch.
        const pts=points.map(worldToCamera);
        if(outsideView(pts))continue;
        for(const indices of [[0,1,2],[0,2,3]]){
          const triangle=indices.map(i=>pts[i]);
          const triangleWorld=indices.map(i=>tile.ring[i]);
          const [a,b,c]=triangleWorld;
          const determinant=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
          const projectFinish=p=>{
            const x=p[0]-a[0],y=p[1]-a[1];
            const u=(x*(c[1]-a[1])-y*(c[0]-a[0]))/determinant;
            const v=((b[0]-a[0])*y-(b[1]-a[1])*x)/determinant;
            return triangle[0].map((value,k)=>value+(triangle[1][k]-value)*u+(triangle[2][k]-value)*v);
          };
          const overlays=(finishes.get(tile)||[]).filter(({visibility})=>
            visibility==='markings'?!preview&&camera.distance<1800:!visibility||layers[visibility]
          ).map(({points,color})=>({pts:points.map(projectFinish),color}));
          faces.push({pts:triangle,color:tile.color,border:tile.color,overlays,clipOverlays:true,
            depth:Math.max(depth,...triangle.map(p=>p[2]))+.1});
        }
      }
    }else{
      ground(social.plan.site,'#a1b583');
      for(const [outline,color] of hillSurfaces)ground(outline,color);
    }
  }
  if(layers.green)ground(neighborhood.outlot28,'#94ae7d');
  if(layers.neighbors){
    for(const [i,lot] of neighborhood.lots.entries())ground(lot.outline,i%2?'#b3bd9a':'#bbc4a1','#7e8c75');
  }
  function drawPavement(tiles,color) {if(capture){for(const tile of tiles)ground(tile,color);return}
    ctx.beginPath();
    for(const tile of tiles){
      const ps=projectGround(tile);
      if(!ps)continue;
      let winding=0;
      for(let i=0;i<ps.length;i++){
        const a=ps[i],b=ps[(i+1)%ps.length];
        winding+=a[0]*b[1]-b[0]*a[1];
      }
      if(winding<0)ps.reverse();
      ctx.moveTo(...ps[0]);
      for(const p of ps.slice(1))ctx.lineTo(...p);
      ctx.closePath();
    }
    ctx.fillStyle=color;
    ctx.fill();
  }
  if(layers.streets){
    if(capture){
      const {gutters,seams}=streetFinish();
      for(const tile of gutters)capture.add([tile],'#aeaca3',undefined,false,'concrete');
      for(const tile of seams)capture.add([tile],'#6f7069',undefined,false,'concrete',{fine:true});
    }
    drawPavement(communityRoadTiles,streetColor);
    for(const {rings} of neighborhood.pavement)capture?capture.add(rings,streetColor):pavementPath(rings,
      ring=>cameraClip(atHeight(ring).map(worldToCamera)).map(toScreen));
    drawPavement(neighborhoodTiles.curbs,'#a1a59a');
    drawPavement(neighborhoodTiles.streets,streetColor);
  }
  if(capture&&layers.streets)for(const ring of streetFinish().lines)capture.add([ring],'#d5ae3c',undefined,false,'paint');
  if(capture&&layers.streets)for(const [rings,fill,material] of parkwayMarks())for(const ring of rings)capture.add([ring],fill,undefined,false,material);
  if(layers.walk)drawPavement(neighborhoodTiles.walk,walkColor);
  if(capture&&layers.walk){
    const {joints,borders}=sidewalkFinish();
    for(const edge of borders)capture.add([edge],undefined,'#4d4f3a55',true,undefined,{fine:true,width:.28});
    for(const ring of joints)capture.add([ring],'#979489',undefined,false,'concrete',{fine:true});
  }
  if(routeLook.detail&&(capture||!preview&&camera.distance<480))drawRouteDetails(ground,face);
  if(socialVisible){
    ground(frontageBed,'#73925a');
    for(const ring of socialParking.buffers)ground(ring,'#7e9c67');
    for(const ring of parkingSurfaces)ground(ring,parkingPaint,parkingEdge);
    ground(socialBank,'#7e9c67');
    if(layers.streets)drawPavement(socialParkingTiles.entrances,parkingPaint);
    drawPavement(socialParkingTiles.service,parkingPaint);
    drawPavement(socialParkingTiles.dropoff,'#8f9390');
    for(const ring of socialConcrete)ground(ring,'#d9d4c7','#aaa493');
    for(const ring of socialParking.islands)ground(ring,plantBed,parkingEdge);
    for(const ring of socialParking.accessible)ground(ring,'#506f85');
    if(capture||!preview&&camera.distance<1800)drawPavement(socialParkingTiles.markings,'#f5f2df');
    drawPavement(socialParkingTiles.future,'#64764d');
  }
  if(layers.neighbors&&camera.pitch>.46){
    ctx.beginPath();
    for(const path of [...contextParcelPaths,...detailedParcelRings.map(ring=>[...ring,ring[0]])]){
      for(const [a,b] of openEdges(path)){
        const segment=atHeight([a,b],.04).map(worldToCamera);
        if(segment.some(p=>p[2]<3))continue;
        const [start,end]=segment.map(toScreen);
        ctx.moveTo(...start);ctx.lineTo(...end);
      }
    }
    ctx.lineWidth=.75;ctx.strokeStyle='#4d654c99';ctx.stroke();
  }
  if(layers.amenities){
    const model=amenityModel;
    ground(amenities.grounds,'#8eb276');
    drawPavement(amenityConcrete,'#e5ddc9');
    drawPavement(amenityAsphalt,'#797e78');
    amenityGround(model,ground,amenityMark,false);
    const finishes=[
      [model.mainShallow,'#a0dce4'],[model.splashShelf,'#a9e2e8'],[model.peninsula,'#dfdacf']
    ];
    waterSurface(model.main,['#89d7e6','#46b6d2','#339fbd'],'#f2eee2');
    waterSurface(model.splash,['#8ddae7','#55bfd6','#40a9c5'],'#f2eee2',finishes);
  }
  for(const patio of rearPatios().patios){
    if(!layers[patio.layer]||!visibleSphere([...patio.center,0],13))continue;
    ground(patio.ring,rearPatioColors[patio.tone],'#a89d88','concrete');
    if(capture||!preview&&camera.distance<700)
      for(const [a,b] of patio.joints)ground(amenityMark(a,b,.10),'#ada18b',undefined,'concrete');
  }
  if(layers.neighborHomes){
    for(const home of neighborHomes)ground(home.drive,'#c6c4b9');
    for(const drive of contextDrives)ground(drive,'#c6c4b9');
  }
  if(layers.communityBuildings)for(const drive of communityDrives)ground(drive,'#c6c4b9');
  if(layers.trail){
    drawPavement(communityTrailTiles,trailColor);
    drawPavement(greenwayTiles,'#d9d5bc');
    drawPavement(proposedGreenwayTiles,'#879182');
    drawPavement(layers.streets?crossNeighborhoodApproaches:crossNeighborhoodTiles,crossNeighborhoodColor);
    drawPavement(neighborhoodTiles.trail,trailColor);
    drawPavement(layers.streets?pondCrossingLandings:pondConnectorTiles,walkColor);
  }

  if(layers.trail) {
    // Blend grass texture down each shoulder without covering the plotted path.
    if(layers.green)for(let x=48;x<138;x+=6){
      const next=x+6, a=trailY(x),b=trailY(next),c=trailY(next,G.farSample),d=trailY(x,G.farSample);
      ground([[x,a],[next,b],[next,Math.min(0,b+18)],[x,Math.min(0,a+18)]],'#98ab73',undefined,'turf');
      ground([[x,d-14],[next,c-14],[next,c],[x,d]],'#94a273',undefined,'turf');
    }
    const xs=Array.from({length:189},(_,i)=>i-50);
    const trailPoint=(x,t)=>[x,trailY(x,G.farSample)*(1-t)+trailY(x)*t];
    if(!preview)for(let start=-50;start<138;start+=4){
      const end=Math.min(138,start+4);
      ground([trailPoint(start,.04),trailPoint(end,.04),trailPoint(end,.96),trailPoint(start,.96)],'#747873',undefined,'path');
    }
    // Sparse irregular aggregate specks add detail at walking height.
    if(!preview)for(let i=0;i<xs.length;i++){
      const x=xs[i]+.35*Math.sin(i*83.71);
      for(let j=0;j<4;j++){
        const y=trailY(x,G.farSample)+(.13+j*.21+.049*Math.cos(i*31+j*11))*(trailY(x)-trailY(x,G.farSample));
        const p=worldToCamera([x,y,.004]);
        if(p[2]<4||p[2]>155)continue;
        const [u,v]=toScreen(p),r=Math.min(1.45,.14*focal/p[2]);
        if(u<-2||u>W+2||v<0||v>H)continue;
        ctx.fillStyle=j%2?'#464a441f':'#f4eee629';ctx.fillRect(u,v,r,r*.49);
      }
    }
  }
  drawCrossings(ground);
  if(layers.terrain&&!capture){
    const plots=[];
    const material=camera.distance<80?'turf':'lawn';
    for(const pts of terrainCells){
      const heights=groundVertexHeights(pts,terrain);
      const projected=pts.map(([x,y],i)=>toCamera(x,y,heights[i]));
      const screen=projectPolygon(projected);
      if(!screen)continue;
      const depth=projected.reduce((sum,q)=>sum+q[2],0)/pts.length;
      const tone=Math.round(heights.reduce((sum,z)=>sum+z,0)*3/pts.length);
      plots.push({screen,pts,depth,textured:projected.every(p=>p[2]>2),
        color:'rgb('+(180+tone)+','+(204+tone)+','+(148+tone)+')'});
    }
    plots.sort((a,b)=>b.depth-a.depth);
    for(const {screen,color,pts,textured} of plots){
      poly(screen,color,undefined,.7);
      if(!preview&&textured)textureSurface(screen,pts,material,'xy');
    }
    if(layers.bounds){
      for(const [a,b] of edges(G.lotDisplay)){
        const count=Math.ceil(dist(a,b)/5);
        for(let i=0;i<count;i++){
          const p=a.map((x,j)=>x+(b[j]-x)*i/count),q=a.map((x,j)=>x+(b[j]-x)*(i+1)/count);
          const pp=worldToCamera([...p,.01]),qq=worldToCamera([...q,.01]);
          if(pp[2]>2&&qq[2]>2)line([toScreen(pp),toScreen(qq)],'#50714c',1);
        }
      }
    }
  }else ground(G.lotDisplay,'#aaba84',layers.bounds?'#50714c':undefined,'turf');
  const front=frontPaving3D();
  if(layers.frontPaving){
    ground(front.driveway,'#bebbb0');
    ground(front.entryWalk,'#c9c7bd');
  }
  if(layers.frontPaving)ground(front.crossing,'#bebbb0');
  if(layers.setbacks) ground(setbacks,undefined,'#966787');
  if(layers.easements) ground(eases,undefined,'#ae754c');
  if(layers.contours) {
    for(const contour of G.contours) for(let i=1;i<contour.length;i++){
      const a=contour[i-1],b=contour[i];
      ground([a,b,[b[0]+.12,b[1]+.12],[a[0]+.12,a[1]+.12]],'#806f4e');
    }
  }
  const grain = ['#748c53','#c2ce93','#a0b779','#b4c491','#8da267'];
  // Photo-inspired tufts along the bend's shoulders, outside the plotted trail.
  if(!preview&&layers.photoTrees&&layers.trail){
    for(let i=0;i<390;i++){
      const x=84+(i*.61803398875%1)*54;
      const side=i%2?1:-1, near=side>0?trailY(x):trailY(x,G.farSample);
      const y=near+side*(.24+(i*.41421356237%1)**2*13);
      const p=worldToCamera([x,y,0]);
      if(p[2]<3||p[2]>136)continue;
      const [u,v]=toScreen(p), scale=Math.min(14,focal/p[2]);
      if(u<-12||u>W+12||v<0||v>H)continue;
      ctx.fillStyle=['#879263','#908665','#697c51','#ac9866','#778657'][i%5];
      ctx.globalAlpha=.48;
      if(i%3===0){
        poly([[u-scale*.28,v],[u+scale*.48,v+scale*.09],[u+scale*.17,v-scale*.12]],ctx.fillStyle);
      }else{
        const height=scale*(.06+(i%6)*.025);
        poly([[u-scale*.08,v],[u+scale*.045,v],[u+scale*.11,v-height]],ctx.fillStyle);
      }
    }
    ctx.globalAlpha=1;
  }
  if(!preview)for(let j=0;j<36;j++)for(let i=0;i<26;i++){
    const x=-24+i*6.1+Math.sin(i*14.8+j*11.4)*2.7;
    const y=-90+j*7.1+Math.cos(i*8.7+j*5.7)*3.1;
    if(!inside([x,y],G.lotDisplay)||layers.frontPaving&&[front.driveway,front.entryWalk,front.porch].some(p=>inside([x,y],p)))continue;
    const [px,py,depth]=worldToCamera([x,y,.01]);
    if(depth<8)continue;
    const [u,v]=toScreen([px,py,depth]);
    if(u<0||u>W||v<0||v>H)continue;
    const size=Math.min(3,1.3*focal/depth);
    ctx.fillStyle=grain[(i*11+j*17)%grain.length];
    ctx.globalAlpha=.55;ctx.fillRect(u,v,size,size*.43);
  }
  ctx.globalAlpha=1;
  function visibleSphere(center,radius){return capture||sphereOnScreen(center,radius);}
  function face(points, color, border) {
    const pts=points.map(worldToCamera);
    faces.push({pts,points,color,border,depth:pts.reduce((a,p)=>a+p[2],0)/pts.length});
    if(!border && points.some(p=>p[2]>.4))shadowFaces.push(points);
    return faces.at(-1);
  }
  if(socialVisible){
    const base=layers.terrain&&elevationMode===elevationModes[0]?social.source.baseline-gradeDatum:terrain(...centerOf(social.plan.building));
    if(capture)drawSocialFeatures(face,terrain,base,()=>{});
    else{
      const projectFacet=({vertices,color,border})=>{
        const pts=vertices.map(([x,y,z])=>toCamera(x,y,z));
        return {pts,color,border,depth:pts.reduce((sum,p)=>sum+p[2],0)/pts.length};
      };
      for(const facet of classicSocialFaces(terrain,base)){
        if(hillRide&&facet.material==='ridetube')continue;
        const projected=projectFacet(facet);
        if(facet.decorations){
          // Flat roof finishes paint first, in order; fixtures then sort by depth.
          const all=facet.decorations.map(projectFacet),fixtures=all.slice(facet.flat);
          projected.overlays=[...all.slice(0,facet.flat),...fixtures.sort((a,b)=>b.depth-a.depth)];
        }
        faces.push(projected);
      }
    }
  }
  if(layers.communityBuildings)for(const {outline,index,center,radius,home} of contextBuildings){
    if(home){
      if(!visibleSphere([...home.center,13],home.radius+17))continue;
      const eye=[camera.x-camera.distance*cp*sa,camera.y-camera.distance*cp*ca];
      if(capture||dist(eye,home.center)<420)drawNeighborHome(home,face,terrain);
      else drawCatalogSilhouette(home,face,terrain);
      continue;
    }
    if(!visibleSphere([...center,11],radius+12))continue;
    const eave=10+(index%3)*2;
    const {finish,roof}=houseColorway(index*3+2);
    const palette=[finish,shadeColor(finish,.86),roof,shadeColor(roof,.9)];
    if(!capture&&!preview)ground(outline.map(([x,y])=>[x+eave*.56,y+eave*.42]),'#25322829');
    for(const [a,b] of edges(outline)){
      const wallColor=b[0]-a[0]+b[1]-a[1]>0?palette[0]:palette[1];
      face([[...a,0],[...b,0],[...b,eave],[...a,eave]],wallColor,'detail');
    }
    const [a,b,c,d]=outline, left=mid(a,d),right=mid(b,c),peak=eave+5;
    for(const [u,v,ridge] of [[a,d,left],[b,c,right]])face([[...u,eave],[...v,eave],[...ridge,peak]],palette[1],'detail');
    const roofA=face([[...a,eave],[...b,eave],[...right,peak],[...left,peak]],palette[2],'detail');
    const roofB=face([[...d,eave],[...c,eave],[...right,peak],[...left,peak]],palette[3],'detail');
    if(!capture&&!preview&&camera.distance<600){
      roofA.material=roofB.material='roof';
      roofA.axis=roofB.axis='xy';
    }
  }
  if(layers.neighborHomes)for(const home of neighborHomes){
    const center=home.world(home.profile.w/2,home.profile.d/2);
    if(!visibleSphere([...center,13],Math.hypot(home.profile.w,home.profile.d,28)/2+3))continue;
    drawNeighborHome(home,face,terrain);
  }
  if(layers.neighborHomes){
    const eye=[camera.x-camera.distance*cp*sa,camera.y-camera.distance*cp*ca];
    for(const home of neighborhoodCatalog.detached){
      if(!visibleSphere([...home.center,13],home.radius+17))continue;
      const detail=capture||dist(eye,home.center)<420;
      if(detail)drawNeighborHome(home,face,terrain);
      else drawCatalogSilhouette(home,face,terrain);
    }
    for(const home of neighborhoodCatalog.attached){
      const height=home.kind==='condo'?14:20;
      if(!visibleSphere([...home.center,height],home.radius+height))continue;
      const detail=capture||dist(eye,home.center)<400;
      drawAttachedCatalogHome(home,face,terrain,detail);
    }
  }
  function volume(pts,height,top,sides,base=0, wallDetail) {
    const perimeter=edges(pts);
    const clockwise=perimeter.reduce((sum,[a,b])=>sum+a[0]*b[1]-a[1]*b[0],0)>0;
    for (const [[ax,ay],[bx,by]] of perimeter) {
      const test=(bx-ax)*(camera.y-camera.distance*cp*ca-ay)-(by-ay)*(camera.x-camera.distance*cp*sa-ax);
      if (capture||(test<0)===clockwise) {
        const shade=Math.abs(bx-ax)>Math.abs(by-ay)?sides[0]:sides[1];
        const wallHeight=typeof height==='function'?height(ax,ay,bx,by):height;
        const wall=face([[ax,ay,base],[bx,by,base],[bx,by,wallHeight],[ax,ay,wallHeight]],shade);
        if(wallDetail){
          wall.material='siding';wall.axis=Math.abs(bx-ax)>Math.abs(by-ay)?'xz':'yz';
          wallDetail([ax,ay],[bx,by],wallHeight,wall.depth,shade);
        }
      }
    }
    if(top)face(atHeight(pts,height),top);
  }
  function rect(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}
  if(layers.amenities&&(capture||visibleSphere([...amenities.center,10],170))){
    const model=amenityModel;
    const amenityStart=faces.length;
    drawAmenityStructures(model,face,terrain,capture||camera.distance<430,!capture&&camera.distance>650);
    if(hideCourtShell&&!capture)for(let i=faces.length-1;i>=amenityStart;i--)if(faces[i].courtShell&&faces[i].courtShell<=hideCourtShell)faces.splice(i,1);
    for(const [i,[x,y]] of model.screening.entries())
      contextCrown(x,y,5+i%3,9+i%4,'deciduous');
    for(const [i,bed] of model.planting.entries()){
      const count=bed.length>5?Math.min(12,Math.floor(bed.length/2)):Math.round(dist(bed[0],bed[1])/5);
      const center=centerOf(bed);
      for(let j=0;j<count;j++){
        const p=bed[Math.floor(j*bed.length/count)];
        const [x,y]=p.map((v,k)=>v+(center[k]-v)*.17);
        contextCrown(x,y,1.8+(i+j)%3*.45,1.5+j%3*.36,'shrub');
      }
    }
    for(const [x,y,h] of [[-290,935,10],[-295,955,9],[-240,1083,7],[-258,1038,9],[-411,1058,8]])
      contextCrown(x,y,h*.55,h,'deciduous');
    for(const [x,y] of [[-310,977],[-302,960],[-283,950],[-257,1112]])
      contextCrown(x,y,4,8,'cedar');
  }
  const eye=[camera.x-camera.distance*cp*sa,camera.y-camera.distance*cp*ca];
  // Wall profiles are [[u,z]...] along the wall: prof.top follows the roof, prof.bottom the ground or a lower roof.
  const profAt=(pr,u)=>{
    if(u<=pr[0][0])return pr[0][1];
    for(let i=1;i<pr.length;i++)if(u<=pr[i][0]){const [u0,z0]=pr[i-1],[u1,z1]=pr[i];return u1>u0?z0+(z1-z0)*(u-u0)/(u1-u0):z1;}
    return pr.at(-1)[1];
  };
  // The part of the box u0..u1, z0..z1 that lies between the profiles, as polygons in (u,z).
  function clipBox(prof,u0,u1,z0,z1){
    const cuts=new Set([u0,u1]);
    for(const pr of [prof.top,prof.bottom])for(const [u] of pr)if(u>u0&&u<u1)cuts.add(u);
    const us=[...cuts].sort((a,b)=>a-b),T=u=>profAt(prof.top,u),B=u=>profAt(prof.bottom,u);
    const all=[us[0]];
    for(let i=0;i<us.length-1;i++){
      const a=us[i],b=us[i+1],extra=[];
      // top and bottom are straight between a and b: add where they cross each other or the box edges
      for(const f of [u=>T(u)-z1,u=>B(u)-z0,u=>T(u)-B(u),u=>T(u)-z0,u=>B(u)-z1]){
        const fa=f(a),fb=f(b);
        if(fa*fb<0)extra.push(a+(b-a)*fa/(fa-fb));
      }
      all.push(...extra.sort((p,q)=>p-q),b);
    }
    const lo=u=>Math.max(z0,B(u)),hi=u=>Math.min(z1,T(u)),polys=[];
    let run=[];
    const flush=()=>{
      if(run.length>1){
        const pts=[...run.map(u=>[u,hi(u)]),...run.slice().reverse().map(u=>[u,lo(u)])];
        const clean=pts.filter((q,i)=>{const p=pts[(i+pts.length-1)%pts.length],r=pts[(i+1)%pts.length];
          return Math.abs((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))>1e-7;});
        if(clean.length>2)polys.push(clean);
      }
      run=[];
    };
    for(let i=0;i<all.length;i++){
      const u=all[i],open=hi(u)-lo(u)>1e-4,next=i<all.length-1?(u+all[i+1])/2:null;
      if(open||next!==null&&hi(next)-lo(next)>1e-4){if(!run.length||run.at(-1)!==u)run.push(u);}
      if(next!==null&&!(hi(next)-lo(next)>1e-4)){run.push(u);flush();}
    }
    if(run.length)flush();
    return polys.map(poly=>poly.filter((q,i)=>i===0||q[0]!==poly[i-1][0]||q[1]!==poly[i-1][1]));
  }
  function facade(a,b,prof,depth,shade,opts={}) {
    const length=dist(a,b);
    if(length<.05)return;
    const wallX=(b[0]-a[0])/length,wallY=(b[1]-a[1])/length;
    const p=(u,z)=>[a[0]+u*wallX+wallY*.012,a[1]+u*wallY-wallX*.012,z];
    const patch=(u,z,w,h,color,order)=>clipBox(prof,u,u+w,z,z+h).map(poly=>{
      const item=face(poly.map(([u,z])=>p(u,z)).map(([x,y,h])=>capture?[x+wallY*order*.009,y-wallX*order*.009,h]:[x,y,h]),color,'detail');
      item.depth=depth-order*.0002;
      return item;
    });
    const {trim,stone,stoneMortar,stoneSill,sidingJoint,openings,stoneHeight}=exterior3D;
    const edge=G.house.findIndex(q=>q[0]===a[0]&&q[1]===a[1]);
    const next=G.house.findIndex(q=>q[0]===b[0]&&q[1]===b[1]);
    const garage=!!opts.garage,maxTop=Math.max(...prof.top.map(q=>q[1])),minTop=(u0,u1)=>Math.min(profAt(prof.top,u0),profAt(prof.top,u1),...prof.top.filter(q=>q[0]>u0&&q[0]<u1).map(q=>q[1]));
    // Stone (A-4.00): wainscot on walls facing the street, full height on the stone gable (edge 10),
    // and a 1'-0" return where a side wall meets the front.
    const frontEnd=Math.max(a[1],b[1]),returnAt=b[1]>a[1]?[length-1,length]:[0,1];
    let zones=opts.upper?[]:wallX<-.99?[[0,length,edge===10?maxTop:stoneHeight]]:
      Math.abs(wallX)<.01&&frontEnd>G.house[0][1]+37?[[Math.max(0,returnAt[0]),Math.min(length,returnAt[1]),stoneHeight]]:[];
    if(edge===8&&next===9)zones=[]; // the door wall is siding; the stone only returns 1' beside it (A-2.00)
    if(garage&&wallX<-.99){
      // Garage fronts: stone on the piers only, not behind the doors.
      const [left]=G.garage[0],right=G.garage[1][0],step=G.garage[3][0];
      const doors=[[(left+step)/2,exterior3D.garageDoors[0]],[(step+right)/2,exterior3D.garageDoors[1]]]
        .map(([mid,w])=>[a[0]-mid-w/2,a[0]-mid+w/2]).filter(([u0,u1])=>u1>0&&u0<length).sort((p,q)=>p[0]-q[0]);
      let u=0;const piers=[];
      for(const [u0,u1] of doors){if(u0>u)piers.push([u,u0,stoneHeight]);u=Math.max(u,u1);}
      if(u<length)piers.push([u,length,stoneHeight]);
      zones=piers;
    }else if(garage&&Math.abs(wallX)<.01&&a[0]===G.garage[3][0]&&b[0]===a[0]){
      zones=[[0,length,stoneHeight]]; // "stone returns to inside corner" beside the single door
    }
    if(!preview)for(let z=.35;z<maxTop;z+=.334)patch(0,z,length,.025,sidingJoint,1);
    for(const [start,end,top] of zones){
      if(preview){patch(start,.08,end-start,top-.08,stone[2],2);continue;}
      // Mortar behind the stones, so the joints don't show siding through; then courses of mixed height and length.
      patch(start,0,end-start,top,stoneMortar,2);
      const courses=[.42,.27,.36,.48,.30];
      for(let z=.05,row=0;z<top-.09;row++){
        const rowHeight=courses[row%courses.length];
        for(let u=start,n=0;u<end-.035;n++){
          const seed=Math.abs(Math.sin((u+a[0])*12.9898+(row+a[1])*78.233)*43758.5453)%1;
          let width=.45+seed*.95;
          if(end-u-width<.35)width=end-u;
          patch(u,z,width-.045,Math.min(rowHeight-.045,top-z),stone[(Math.floor(seed*97)+n)%stone.length],3);
          u+=width;
        }
        z+=rowHeight;
      }
      // Stone sill on a wainscot (not on the full-height gable).
      if(top<=stoneHeight)patch(start,top-.03,end-start,.17,stoneSill,4);
    }
    // Frieze board under the roof, following gables and slopes.
    const T=prof.top;
    for(let i=0;i<T.length-1;i++){
      const [u0,t0]=T[i],[u1,t1]=T[i+1];
      if(u1-u0<.01||t0-profAt(prof.bottom,u0)<.3&&t1-profAt(prof.bottom,u1)<.3)continue;
      const at=(u,z)=>{const [x,y,h]=p(u,z);return capture?[x+wallY*.027,y-wallX*.027,h]:[x,y,h];};
      face([at(u0,t0-.28),at(u1,t1-.28),at(u1,t1),at(u0,t0)],trim,'detail').depth=depth-.0006;
    }
    // Corner boards sit on the siding; where stone turns the corner they start above it.
    const stoneTop=u=>zones.reduce((z,[u0,u1,top])=>u>=u0-.01&&u<=u1+.01?Math.max(z,top+.14):z,-1e3);
    for(const u of [0,length-.3])patch(u,stoneTop(u+.15),.3,2e3,trim,4);
    if(!garage&&edge===1&&next===2){
      patch(length-.81,5.4,.46,1.4,trim,5);
      const lamp=patch(length-.73,5.64,.30,.91,'#ddc6a0',6)[0];
      if(capture&&lamp)WorldEnv3D.markLamp(lamp,{out:[wallY,-wallX]});
    }
    if(garage)return;
    for(const [u,z,width,h,panes,type] of openings[opts.key??(edge+','+next)]||[]){
      const w=Math.min(width,length-u-.12), tall=Math.min(h,minTop(u,u+w)-z-.1);
      if(w<=0||tall<=0)continue;
      const t=.45; // 6" trim board: sill, sides and header (A-4.00, typical)
      patch(u-t,z-t,w+2*t,tall+2*t,trim,5);
      const glazed=patch(u,z,w,tall,'#617a82',6)[0];
      if(!glazed)continue;
      if(capture)WorldEnv3D.markWindow(glazed,{house:'lot251',upper:z>8,out:[wallY,-wallX]});
      if(routeLook.detail&&capture){
        const offset=(u,z,n)=>p(u,z).map((value,i)=>i===0?value+wallY*n:i===1?value-wallX*n:value);
        const sill=z-t,cap=z+tall+t-.06;
        for(const [a,b] of [
          [[u-t,sill],[u+w+t,sill]],[[u-t,cap],[u+w+t,cap]],
          [[u-t,sill],[u-t,cap]],[[u+w+t,sill],[u+w+t,cap]]
        ])face([offset(...a,.052),offset(...b,.052),offset(...b,.18),offset(...a,.18)],'#383e3e','detail');
        face([offset(u-t-.03,sill,.18),offset(u+w+t+.03,sill,.18),
          offset(u+w+t+.03,sill-.09,.18),offset(u-t-.03,sill-.09,.18)],'#515957','detail');
      }
      const paneScreen=!preview&&glazed.pts.every(q=>q[2]>2)?glazed.pts.map(toScreen):null;
      if(!capture&&!preview&&paneScreen){
        const top=paneScreen[2][1],bottom=paneScreen[0][1];
        if(Math.abs(bottom-top)>1){
          const glass=ctx.createLinearGradient(0,top,0,bottom);
          glass.addColorStop(0,'#a7bcc1');glass.addColorStop(.39,'#7998a3');
          glass.addColorStop(.63,'#b1c1b6');glass.addColorStop(.67,'#546e69');
          glass.addColorStop(1,'#354c49');glazed.color=glass;
        }
      }
      patch(u,z,w,tall*.045,'#3e4e4c',7);
      const joints=panes===3&&w===9?[8/3,19/3]:Array.from({length:panes-1},(_,i)=>w*(i+1)/panes);
      for(const joint of joints)patch(u+joint-.06,z,.12,tall,trim,14); // well proud of the glass, which is drawn forward
      if(type==='front'){
        patch(u,z+tall*.51,w,.1,trim,14);
        for(let pane=0;pane<panes;pane++)patch(u+w*(pane+.5)/panes-.04,z+tall*.51,.08,tall*.49,trim,15);
      }else if(type==='rear')patch(u,z+tall*.51,w,.075,trim,14);
    }
  }
  if(layers.house) {
    const houseStart=faces.length;
    const garage=G.garage;
    const house=[...G.house.slice(0,12),garage[1],G.house.at(-1)];
    const {siding}=exterior3D;
    // Walls rise to the roof above them (birchwoodMassing in scene-assets.js), so gable ends and the
    // one-storey primary wing follow the construction set. G.house is the whole outline; edges 11-16 are the garage.
    const M=birchwoodMassing;
    const shellWall=(a,b,prof,opts)=>{
      if(!capture){
        const test=(b[0]-a[0])*(eye[1]-a[1])-(b[1]-a[1])*(eye[0]-a[0]);
        if(test>=0)return;
      }
      const length=dist(a,b),dx=(b[0]-a[0])/length,dy=(b[1]-a[1])/length;
      const shade=Math.abs(dx)>Math.abs(dy)?siding[0]:siding[1];
      let depth=null;
      for(const poly of clipBox(prof,0,length,-1e3,1e3)){
        const wall=face(poly.map(([u,z])=>[a[0]+u*dx,a[1]+u*dy,z]),shade);
        wall.material='siding';wall.axis=Math.abs(dx)>Math.abs(dy)?'xz':'yz';
        // painter order: sort a gable wall by its middle at door height, as doors and fixtures do
        if(!capture)wall.depth=worldToCamera([(a[0]+b[0])/2,(a[1]+b[1])/2,4.545])[2];
        depth??=wall.depth;
      }
      if(depth!==null)facade(a,b,prof,depth,shade,opts);
    };
    G.house.forEach((a,i)=>{
      const b=G.house[(i+1)%G.house.length],length=dist(a,b);
      shellWall(a,b,{top:M.profile(a,b,M.wallTop),bottom:[[0,0],[length,0]]},{garage:i>=11&&i<=16});
    });
    for(const w of M.upperWalls())shellWall(w.a,w.b,w,{upper:true,key:w.openings});
    const [left,back]=garage[0], right=garage[1][0], step=garage[3][0];
    const front=garage[2][1], shortFront=garage[4][1];
    birchwoodRoof(face);
    for (const [from,to,yDoor,bay] of [[left,step,shortFront,0],[step,right,front,1]]) {
      if(!buildingGPU&&eye[1]<=yDoor)continue;
      const width=exterior3D.garageDoors[bay], mid=(from+to)/2, a=mid-width/2, b=mid+width/2, z=8, y=yDoor+.045;
      // Draw door and panels with the same depth as their parent wall.
      const center=worldToCamera([(from+to)/2,yDoor,4.545])[2]-.025;
      face([[a,y,.2],[b,y,.2],[b,y,z],[a,y,z]],exterior3D.garage,'#41362f');
      faces.at(-1).depth=center;faces.at(-1).material='wood';faces.at(-1).axis='xz';
      // Long raised panels with a row of windows on top, inside 6" trim at the header and sides (A-4.00).
      const panes=bay?4:2, span=(b-a-.2)/panes;
      const flat=(u0,u1,h0,h1,color,lift,order)=>{
        face([[u0,y+lift,h0],[u1,y+lift,h0],[u1,y+lift,h1],[u0,y+lift,h1]],color,'detail').depth=center-order*.001;
      };
      for(const [u0,u1,h0,h1] of [[a-.5,a,0,z+.5],[b,b+.5,0,z+.5],[a,b,z,z+.5]])flat(u0,u1,h0,h1,exterior3D.trim,.03,3);
      for(let row=0;row<5;row++){
        const low=.2+row*1.56;
        if(row)flat(a,b,low-.02,low+.03,'#3f2d22',.008,1);
        for(let i=0;i<panes;i++){
          const u=a+.1+i*span+.17,v=a+.1+(i+1)*span-.17;
          if(row===4){
            flat(u,v,low+.3,low+1.3,'#2f2a27',.012,2);
            flat(u+.09,v-.09,low+.39,low+1.21,'#83999c',.018,3);
          }else{
            flat(u,v,low+.27,low+1.29,'#4a3426',.012,2);
            flat(u+.1,v-.1,low+.37,low+1.19,'#6b4f3a',.018,3);
          }
        }
      }
    }
    // Three garage fixtures per CO #003. Position is estimated from the elevation.
    for(const [x,yWall,center] of [[left+.65,shortFront,(left+step)/2],
      [step+.68,front,(step+right)/2],[right-.63,front,(step+right)/2]]){
      if(!buildingGPU&&eye[1]<=yWall)continue;
      const y=yWall+.08,z=6.0,depth=worldToCamera([center,yWall,4.545])[2]-.013;
      face([[x-.24,y,z],[x+.24,y,z],[x+.24,y,z+1.35],[x-.24,y,z+1.35]],'#282a29','detail').depth=depth;
      face([[x-.16,y,z+.25],[x+.16,y,z+.25],[x+.16,y,z+1.09],[x-.16,y,z+1.09]],'#d9c8a7','detail').depth=depth-.001;
      WorldEnv3D.markLamp(faces.at(-1),{out:[0,1]});
    }
    // A-4.00 rear service door and its second exterior fixture.
    if(buildingGPU||eye[1]<back){
      const x=left+3.25,y=back-.025,mid=(left+right)/2;
      const depth=worldToCamera([mid,back,4.545])[2]-.025;
      face([[x,y,0],[x+2.75,y,0],[x+2.75,y,6.67],[x,y,6.67]],'#292a29','detail').depth=depth;
      face([[x-.63,y,5.3],[x-.20,y,5.3],[x-.20,y,6.55],[x-.63,y,6.55]],'#282a29','detail').depth=depth;
      face([[x-.55,y,5.54],[x-.28,y,5.54],[x-.28,y,6.34],[x-.55,y,6.34]],'#d9c8a7','detail').depth=depth-.002;
      WorldEnv3D.markLamp(faces.at(-1),{out:[0,-1]});
    }
    const porchStart=faces.length;
    const form=layers.frontPaving?frontPaving3D().porch:G.porch;
    volume(form,.48,'#c9c6bb',['#a9a79a','#b7b5aa']);
    const [px,py]=G.porch[0], porchW=G.porch[1][0]-px, porchFront=G.porch[2][1];
    // Two 8" columns in line with the sides of the entry recess (A-2.00), with base and cap (D-1.70).
    for(const u of [G.house[9][0],G.house[8][0]].map(x=>x-.33)){
      volume(rect(u,porchFront-.6,.67,.67),8.76,'#242c2d',['#313938','#262d2d'],.48);
      for(const [low,high] of [[.48,1.2],[8.2,8.76]])volume(rect(u-.07,porchFront-.67,.81,.81),high,'#242c2d',['#313938','#262d2d'],low);
    }
    const porchEnd=faces.length;
    if(buildingGPU||eye[1]>py) {
      const wall=worldToCamera([px+porchW/2,py,9])[2];
      const x=px+porchW*.24,y=py+.035,w=porchW*.53;
      face([[x,y,.6],[x+w,y,.6],[x+w,y,7.4],[x,y,7.4]],exterior3D.entry,'detail').depth=wall-.004;
      for(const u of [x-.63,x+w+.17])face([[u,y,.75],[u+.46,y,.75],[u+.46,y,7.4],[u,y,7.4]],'#668286','detail').depth=wall-.005;
      face([[x+.45,y+.01,5],[x+w-.45,y+.01,5],[x+w-.45,y+.01,6.8],[x+.45,y+.01,6.8]],'#627b80','detail').depth=wall-.006;
      for(const u of [x+.45,x+w/2+.12])face([[u,y+.01,1.2],[u+w/2-.57,y+.01,1.2],[u+w/2-.57,y+.01,4.5],[u,y+.01,4.5]],'#6d412c','detail').depth=wall-.006;
      // 6" trim around the door and its sidelights.
      const l=x-.63,r=x+w+.63;
      for(const [u0,u1,h0,h1] of [[l-.45,l,.5,7.85],[r,r+.45,.5,7.85],[l,r,7.4,7.85]])
        face([[u0,y+.012,h0],[u1,y+.012,h0],[u1,y+.012,h1],[u0,y+.012,h1]],exterior3D.trim,'detail').depth=wall-.006;
    }
    if(capture){
      // A single building datum keeps ridges, trim and window heads level.
      const ring=[...house,...garage],datum=Math.max(...ring.map(p=>terrain(...p)))+.08;
      faces.forEach((item,index)=>{
        if(index<houseStart||!item.points)return;
        item.points=item.points.map(([x,y,z])=>[x,y,z+datum-terrain(x,y)]);
        // The walls, roof and doors are swapped for a see-through shell while the visitor is inside (house-interior.js); the porch stays.
        if(index<porchStart||index>=porchEnd)item.houseShell=true;
      });
      for(const footprint of [house,garage])for(const [a,b] of edges(footprint)){
        const top=p=>[...p,datum-terrain(...p)];
        face([[...a,-1],[...b,-1],top(b),top(a)],'#a49d90');
      }
    }
  }
  function contextCrown(x,y,width,height,style,depth=width) {if(capture){capture.trees.push([x,y,width,height,style,depth]);return}
    if(routeLook.detail&&x>=-190&&x<=190&&y>=-145&&y<25&&
      !['evergreen','spruce','cedar','shrub'].includes(style)){
      if(routeLook.season==='leaf-off')style='bare';
      else if(routeLook.season==='summer')style='deciduous';
    }
    if(!visibleSphere([x,y,height*.5],Math.hypot(width,depth,height)*.59))return;
    const breeze=treeBreeze(animationTime,x,y);
    const base=worldToCamera([x,y,.01]);
    if(!preview&&base[2]>3&&base[2]<200){
      const [u,v]=toScreen(base),size=Math.min(70,width*focal/base[2]*.37);
      if(u+size>0&&u-size<W&&v>0&&v<H){
        ctx.save();ctx.translate(u,v);ctx.scale(1,.24+sp*.6);
        const contact=ctx.createRadialGradient(0,0,0,0,0,Math.max(.01,size));
        contact.addColorStop(0,'#3c4c2d69');contact.addColorStop(1,'#3c4c2d00');
        ctx.fillStyle=contact;ctx.fillRect(-size,-size,2*size,2*size);ctx.restore();
      }
    }
    // At pedestrian height, use layered crown silhouettes to retain gaps
    // between branches. Overhead views retain the volumetric canopy.
    if(style!=='bare'&&camera.pitch<.62&&base[2]>4&&style!=='shrub'){
      const tip=worldToCamera([x+breeze,y+breeze*.52,height]);
      if(tip[2]>2){
        const variant=Math.abs(Math.round(x*13+y*7))%3;
        const kind=style==='gold'?'amber':['evergreen','spruce','cedar'].includes(style)?'fir':'oak';
        faces.push({depth:(base[2]+tip[2])/2,treeSprite:{top:toScreen(tip),base:toScreen(base),width:width*focal/base[2],key:kind+variant}});
        return;
      }
    }
    if(style==='bare') {
      function branch(base, tip, radius, color) {
        const [a,b,c]=base, [d,e,f]=tip;
        face([[a-radius,b,c],[a+radius,b,c],[d,e,f]],color);
        face([[a,b-radius,c],[a,b+radius,c],[d,e,f]],color);
      }
      const fork=[x,y,height*.37];
      branch([x,y,0],[x+.6,y,height*.92],.55,'#716b5d');
      for(let i=0;i<(preview?4:7);i++){
        const angle=i*2.399, dx=Math.cos(angle)*width/2,dy=Math.sin(angle)*width/2;
        const tip=[x+dx*.75,y+dy*.75,height*(.77+.035*i)];
        const elbow=[x+dx*.44,y+dy*.44,height*(.58+.024*i)];
        branch(fork,elbow,.32,'#7c7466');
        branch(elbow,tip,.18,'#857e6d');
        branch(elbow,[x+dx*.64+dy*.22,y+dy*.64-dx*.22,height*(.86+.026*i)],.16,'#938777');
      }
      return;
    }
    const evergreen=['evergreen','spruce','cedar'].includes(style);
    const colors=evergreen?['#3d583d','#466249','#49674b']:style==='gold'?['#ad7738','#b98137','#ac7336']:['#606f45','#6d7e4c','#657948'];
    const foliage=style==='spruce'?['#859b8c','#486558','#293f37']:style==='cedar'?['#75815a','#48563a','#283b2b']:evergreen?['#77916b','#4a684d','#334b38']:style==='gold'?['#d9ad57','#b8863f','#896334']:['#9baa6d','#728553','#4e623f'];
    volume(rect(x-.48,y-.48,.96,.96),height*.68,'#665641',['#66503b','#523d32']);
    let profile=style==='spruce'?[[.075,.59],[.15,.90],[.22,.60],[.28,1],[.35,.60],[.42,.84],[.48,.42],[.55,.68],[.61,.37],[.68,.52],[.74,.29],[.8,.34],[.89,.16],[1,.012]]:
      style==='cedar'?[[.135,.35],[.24,.81],[.38,1],[.54,.93],[.67,.62],[.78,.77],[.89,.49],[1,.055]]:style==='shrub'?[[.015,.57],[.19,.91],[.45,1],[.76,.77],[1,.18]]:evergreen?[[.18,.69],[.31,1],[.44,.70],[.51,.85],[.65,.49],[.72,.60],[.86,.27],[1,.025]]:[[.38,.20],[.48,.73],[.61,1],[.76,.94],[.91,.64],[1,.10]];
    const diameter=width*focal/Math.max(2,base[2]);
    const sides=preview?6:diameter<42?8:diameter<100?12:18;
    if(preview||diameter<42)profile=profile.filter((_,i)=>i%2===0||i===profile.length-1);
    const rings=profile.map(([z,r],j)=>Array.from({length:sides},(_,i)=>{
      const t=i*2*Math.PI/sides, radius=width*r*(.5+.095*Math.sin(i*9+j*4+x));
      return [x+breeze*z+Math.cos(t)*radius,y+breeze*z*.52+Math.sin(t)*radius*depth/width,(z+Math.sin(i*7+j*13+x)*.033*r)*height];
    }));
    for(let j=1;j<rings.length;j++){
      for(let i=0;i<sides;i++){
        const k=(i+1)%sides, ring=rings[j-1];
        const reduce=p=>[x+(p[0]-x)*.86,y+(p[1]-y)*.86,p[2]];
        const facet=face([ring[i],ring[k],rings[j][k],rings[j][i]].map(reduce),colors[(i+j)%3]);
        if(!preview&&diameter>=42&&style!=='gold'){
          facet.material=evergreen?'needles':'crown';
          facet.axis=Math.abs(ring[k][0]-ring[i][0])>Math.abs(ring[k][1]-ring[i][1])?'xz':'yz';
        }
      }
    }
    // Layer irregular groups of leaves on the crown. Positions remain fixed
    // in world space when the camera rotates.
    if(!preview&&diameter>=24)for(let j=1;j<rings.length-1;j++){
      for(let i=0;i<rings[j].length;i+=2){
        const center=rings[j][i], [u,v,d]=worldToCamera(center);
        if(d<10)continue;
        const noise=Math.sin(x*9+i*37+j*18);
        const size=Math.min(width,depth)*((style==='spruce'?.138:.15)+.025*noise)*Math.max(.46,profile[j][1]);
        faces.push({depth:d,leaves:{u,v,d,size,noise,foliage,evergreen,material:evergreen?'pine':style==='gold'?'gold':'leaves'}});
      }
    }
  }
  if(socialVisible)for(const tree of [...socialParking.planting,...frontageTrees])contextCrown(...tree);
  if(socialVisible&&layers.photoTrees)for(const tree of socialHillTrees)contextCrown(...tree);
  if(layers.tree)for(const tree of mappedTrees3D)contextCrown(...tree);
  if(layers.photoTrees) {
    for(const [i,tree] of perimeterTrees.entries()){if(capture){capture.trees.push(tree);continue}
      const [x,y,width,height,style]=tree;
      if(!visibleSphere([x,y,height*.5],height))continue;
      const [u,v,d]=worldToCamera([x,y,height*.67]);
      if(d<2)continue;
      if(width*focal/d>=40&&!preview){
        contextCrown(...tree);
      }else{
        const breeze=treeBreeze(animationTime,x,y);
        const tip=worldToCamera([x+breeze,y+breeze*.52,height]),base=worldToCamera([x,y,0]);
        if(base[2]>2&&tip[2]>2)faces.push({depth:d,treeSprite:{top:toScreen(tip),base:toScreen(base),width:Math.min(W,width*focal/d),key:(style==='spruce'?'fir':'oak')+(i%3)}});

      }
    }
    for(const tree of rearStand3D)contextCrown(...tree);
    for(const tree of eastBend3D)contextCrown(...tree);
  }
  drawYardObjects();
  function drawYardObjects(){
  capture?.markYard?.(faces.length);
  for (const object of state.objects) {
    const kind=cat[object.name][2], outline=foot(object);
    if(kind==='pave'&&!layers.hardscape) continue;
    if(kind==='tree') {
      const height={0:7,5:13,10:21,20:32}[state.year];
      const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
      contextCrown(object.x,object.y,Math.max(...xs)-Math.min(...xs),height,'deciduous',Math.max(...ys)-Math.min(...ys));
    } else if(kind==='human') {
      volume(outline.map(([x,y])=>[object.x+(x-object.x)*.6,object.y+(y-object.y)*.55]),5.1,'#af8158',['#a57455','#906143']);
      volume(rect(object.x-.35,object.y-.35,.7,.7),heights3D.Person,'#d5a378',['#d3a079','#bf8c66'],5.0);
    } else if(yardAsset3D(object,{face,volume,ground})) {
      continue;
    } else if(['pave','sport','court'].includes(kind)) {
      ground(outline,palette[kind],object.id===selection?'#ad551f':'#72846e');
    } else {
      const height=heights3D[object.name] || .2;
      volume(outline,height,palette[kind],['#9d9076','#847d68']);
    }
  }
  }
  if(capture){capture.build(faces);buildingGPU=false;OHDevice.buildDone();return drawScene(moving3D)}
  drawNeighborhoodActivity(animationTime,[camera.x-cp*sa*camera.distance,camera.y-cp*ca*camera.distance],terrain,
    (ring,color)=>{
      const pts=ring.map(([x,y,z])=>toCamera(x,y,z));
      faces.push({pts,color,border:'detail',depth:pts.reduce((a,p)=>a+p[2],0)/pts.length});
    },visibleSphere);
  // All projected silhouettes share a fill so adjacent pieces cast one shadow.
  ctx.beginPath();
  for(const shape of shadowFaces){
    const outline=projectPolygon(shape.map(([x,y,z])=>
      worldToCamera([x+z*(late?1.42:.53),y+z*(late?-.84:.38),.025])),32);
    if(!outline)continue;
    if(edges(outline).reduce((sum,[a,b])=>sum+a[0]*b[1]-b[0]*a[1],0)<0)outline.reverse();
    ctx.moveTo(...outline[0]);
    for(const pt of outline.slice(1))ctx.lineTo(...pt);
    ctx.closePath();
  }
  ctx.save();
  ctx.shadowColor='#2f3c2b35';ctx.shadowBlur=8*ratio;
  ctx.fillStyle='#26332338';ctx.fill();
  ctx.restore();
  const visibleFaces=faces.filter(f=>{
    if(f.treeSprite||f.leaves)return true;
    f.screen=projectPolygon(f.pts);
    return f.screen||f.overlays?.length;
  });
  visibleFaces.sort((a,b)=>b.depth-a.depth);
  for(const f of visibleFaces){
    if(f.treeSprite){
      const {top,base,width,key}=f.treeSprite,img=materialImages[key];
      const h=Math.max(width*.8,Math.hypot(top[0]-base[0],top[1]-base[1]));
      const u=(top[0]+base[0])/2,v=(top[1]+base[1])/2;
      if(img.complete&&img.naturalWidth)ctx.drawImage(img,u-width*.55,v-h*.5,width*1.1,h);
      else{ctx.beginPath();ctx.ellipse(u,v,width*.45,h*.43,0,0,Math.PI*2);ctx.fillStyle='#62815a';ctx.fill()}
      continue;
    }
    if(!f.leaves){
      if(f.screen){
        poly(f.screen,f.color,f.border==='detail'?undefined:f.border,.7);
        if(!preview&&f.material&&f.pts.every(p=>p[2]>2))
          textureSurface(f.screen,f.points,f.material,f.axis);
      }
      if(f.overlays?.length){
        if(f.clipOverlays){
          const outline=f.screen;
          if(!outline)continue;
          ctx.save();ctx.beginPath();ctx.moveTo(...outline[0]);
          for(const point of outline.slice(1))ctx.lineTo(...point);
          ctx.closePath();ctx.clip();
        }
        for(const overlay of f.overlays)paint(overlay.pts,overlay.color);
        if(f.clipOverlays)ctx.restore();
      }
      continue;
    }
    const {u,v,d,size,noise,foliage,evergreen,material}=f.leaves;
    const [x,y]=toScreen([u,v,d]);
    const r=Math.max(.6,Math.min(110,size*focal/d)), ry=r*(evergreen?.48:.86);
    if(x+r<0||x-r>W||y+ry<0||y-ry>H)continue;
    const sprite=materialImages[material];
    if(sprite?.complete&&sprite.naturalWidth&&r>2.8){
      ctx.save();ctx.translate(x,y);ctx.rotate(noise*.19);
      if(noise<0)ctx.scale(-1,1);
      ctx.drawImage(sprite,-r*1.13,-ry*1.38,r*2.26,ry*2.76);
      ctx.restore();
      continue;
    }
    ctx.beginPath();
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10, bump=1+.19*Math.sin(i*9+noise*15)+.075*Math.cos(i*15);
      const p=[x+Math.cos(a)*r*bump,y+Math.sin(a)*ry*bump];
      if(i===0)ctx.moveTo(...p);else ctx.lineTo(...p);
    }
    ctx.closePath();
    if(r>3){
      const tint=ctx.createLinearGradient(x-r*.5,y-ry,x+r*.4,y+ry);
      tint.addColorStop(0,foliage[0]);tint.addColorStop(.6,foliage[1]);tint.addColorStop(1,foliage[2]);
      ctx.fillStyle=tint;
    }else ctx.fillStyle=foliage[1];
    ctx.fill();
    if(r<4)continue;
    ctx.fillStyle='#f6eebf33';
    const detail=Math.min(24,Math.floor(r*1.3));
    for(let i=0;i<detail;i++){
      const a=i*2.4+noise*5;
      const spread=.87*Math.sqrt((i+.4)/detail);
      const u=x+Math.cos(a)*r*spread,v=y+Math.sin(a)*ry*spread;
      ctx.fillStyle=i%3===1?'#162c2043':'#f6eebf39';
      const w=Math.min(3.3,r*(evergreen?.14:.11)),h=Math.min(1.45,r*.071);
      ctx.fillRect(u,v,w,h);
    }
  }
  drawLabels(socialVisible);
  function drawLabels(socialVisible){
  if(typeof golfRound!=='undefined'&&golfRound)return;
  if(game.screen==='welcome'||!focusView&&displayPrefs.labels)drawSurroundingLabels(worldToCamera,toScreen);
  if(game.screen==='welcome'){
    if(surroundingsShown()){
      ctx.font='500 10px system-ui';ctx.textAlign='right';ctx.textBaseline='bottom';ctx.fillStyle='#ffffffb8';
      ctx.fillText('Map data © OpenStreetMap contributors',W-8,H-6);
    }
    ctx.font='650 '+(W<500?10:12)+'px system-ui';
    ctx.textAlign='center';ctx.textBaseline='middle';
    const stops=[
      ['The hill',social.hillCenter,10,layers.social],
      ['Clubhouse & pools',amenities.center,13,layers.amenities],
      ['Pond trails',gameSpots()[1].point,4,layers.green]
    ];
    const labels=[];
    for(const [name,point,height,enabled] of stops){
      if(!enabled)continue;
      const projected=worldToCamera([...point,height]);
      if(projected[2]<2)continue;
      const [x,y]=toScreen(projected),width=ctx.measureText(name).width+18;
      if(x<width/2+5||x>W-width/2-5||y<45||y>H-12)continue;
      const top=y-30;
      if(labels.some(([u,v,w])=>Math.abs(x-u)<(width+w)/2+3&&Math.abs(top-v)<24))continue;
      labels.push([x,top,width]);
      ctx.strokeStyle='#f2e7bc';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x,top+20);ctx.lineTo(x,y);ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle='#f2e7bc';ctx.fill();
      ctx.beginPath();ctx.roundRect(x-width/2,top,width,20,5);ctx.fillStyle='#18382de8';ctx.fill();
      ctx.fillStyle='#fff8e8';ctx.fillText(name,x,top+10);
    }
    return;
  }
  drawFirstPersonBody();
  if(focusView||!displayPrefs.labels)return;
  if(layers.neighbors&&camera.pitch>.7){
    ctx.font='600 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    const parcels=lotLabelsForView(point=>toScreen(worldToCamera([...point,.03])));
    const occupied=[];
    for(const lot of parcels){
      const p=worldToCamera([...lot.label,.03]);
      if(p[2]<30||p[2]>4200)continue;
      const [x,y]=toScreen(p);
      if(x<12||x>W-12||y<28||y>H-24||occupied.some(point=>dist(point,[x,y])<18))continue;
      occupied.push([x,y]);
      ctx.strokeStyle='#e3e8d9';ctx.lineWidth=2;ctx.fillStyle='#394c3b';
      drawLotNumber(lot,x,y);
    }
  }
  if(camera.distance>1150&&camera.pitch>.65){
    ctx.font='600 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    for(const {name,point,jumpOnly} of community.destinations){
      if(jumpOnly||name==='Outlot 28 trail')continue;
      const point3D=worldToCamera([...point,6]);
      if(point3D[2]<2)continue;
      const [x,y]=toScreen(point3D);
      if(x<20||x>W-20||y<28||y>H-24)continue;
      ctx.beginPath();ctx.arc(x,y,2.8,0,Math.PI*2);ctx.fillStyle='#2a5846';ctx.fill();
      ctx.strokeStyle='#eff2e7';ctx.lineWidth=3;ctx.strokeText(name,x,y+11);
      ctx.fillStyle='#244833';ctx.fillText(name,x,y+11);
    }
  }
  if(socialVisible&&camera.pitch>.49){
    const [u,v,d]=worldToCamera([...centerOf(social.plan.building),8]);
    if(d>2){
      const [x,y]=toScreen([u,v,d]);
      if(x>25&&x<W-25&&y>35&&y<H-40){
        ctx.textAlign='center';ctx.font='600 10px system-ui';
        ctx.strokeStyle='#f7f4e8';ctx.lineWidth=3;ctx.strokeText('THE SOCIAL',x,y);
        ctx.fillStyle='#274437';ctx.fillText('THE SOCIAL',x,y);
      }
    }
  }
  // On a phone the walking buttons (Run, Crouch, Jump) sit where these credits go, so lift them above.
  const lift=walkView.active&&(W<=520||matchMedia('(pointer: coarse)').matches)?115:0;
  // A pale outline keeps the credits readable over dark ground and roofs.
  const credit=(text,y)=>{ctx.strokeText(text,W-12,y);ctx.fillText(text,W-12,y)};
  ctx.textAlign='right';ctx.textBaseline='top';ctx.font='600 11px system-ui';ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle='#fbfcf7d9';
  ctx.fillStyle='#203529';credit(layers.terrain?'3D · Estimated grade and illustrative finishes':'3D · Level ground and illustrative finishes',H-63-lift);
  if(surroundingsShown()){ctx.font='500 11px system-ui';ctx.fillStyle='#203529';credit('Surroundings · map data © OpenStreetMap contributors',H-79-lift)}
  }
}

