/* Olde Highlander Explorer: walk.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
const standingEye=70/12,crouchingEye=3.75,seatedEye=5.44;
const walkView={active:false,mode:'walk',speed:0,freeLook:false,viewYaw:0,wheelAngle:0,pedalAngle:0,steer:0,walkBlend:0,point:[0,0],height:standingEye,crouch:false,run:false,sprintBlend:0,air:null,yaw:0,pitch:0,stride:0,ground:0,
  pace:[0,0],bikeGrade:0,keys:new Set(),look:null,stick:null,input:[0,0],frame:null,time:null,solids:[]};
const walkKeys=new Set(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright','q','e','shift',' ']);
const storedRouteLook=read('fieldplan-route-look-v1',{})||{};
const routeLook={detail:storedRouteLook.detail!==false,
  season:['photo','summer','leaf-off'].includes(storedRouteLook.season)?storedRouteLook.season:'photo',
  afternoon:storedRouteLook.afternoon===true};
const flatTerrain=()=>0;
let vertexElevationMode;
const vertexElevations=new Map();
function terrainVertex(x,y){
  if(vertexElevationMode!==elevationMode||vertexElevations.size>=65000){
    vertexElevations.clear();
    vertexElevationMode=elevationMode;
  }
  // The route mesh uses a four-foot lattice. The key is unique in the site's extent.
  const key=x*.25+(y*.25)*65536;
  let grade=vertexElevations.get(key);
  if(grade===undefined){
    grade=neighborhoodTerrain(x,y);
    vertexElevations.set(key,grade);
  }
  return grade;
}
const routeElevation=(x,y)=>meshElevation(x,y,terrainVertex,routeLook.detail);
let groundProjectionTerrain,groundProjectionMode;
let groundProjectionHeights=new WeakMap();
function groundVertexHeights(ring,terrain){
  if(groundProjectionTerrain!==terrain||groundProjectionMode!==elevationMode){
    groundProjectionTerrain=terrain;
    groundProjectionMode=elevationMode;
    groundProjectionHeights=new WeakMap();
  }
  let heights=groundProjectionHeights.get(ring);
  if(!heights){
    heights=ring.map(([x,y])=>terrain(x,y));
    groundProjectionHeights.set(ring,heights);
  }
  return heights;
}
const walkTerrain=([x,y])=>layers.terrain?(routeLook.detail?routeElevation(x,y):neighborhoodTerrain(x,y)):0;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let nearbyCurbs={point:[Infinity,Infinity],edges:[]};
function walkFloor(point){
  const base=walkTerrain(point);
  const [x,y]=point;
  const indoor=HouseInterior.floorAt(point)??ClubhouseInterior.floorAt(point)??TracedInteriors.floorAt(point);
  if(indoor!=null)return indoor;
  if(!routeLook.detail||!layers.streets||x< -530||x>240||y< -120||y>1220)return base;
  if(dist(point,nearbyCurbs.point)>6){
    const edges=neighborCurbEdges.filter(([a,b])=>x>=Math.min(a[0],b[0])-8&&x<=Math.max(a[0],b[0])+8&&
      y>=Math.min(a[1],b[1])-8&&y<=Math.max(a[1],b[1])+8);
    nearbyCurbs={point,edges};
  }
  const curb=nearbyCurbs.edges.length?nearestOnEdges(point,nearbyCurbs.edges):null;
  if(!curb||curb.length>1.2)return base;
  if(layers.frontPaving&&inside(point,frontPaving3D().crossing))return base;
  const t=1-curb.length/1.2;
  return base+.24*t*t*(3-2*t);
}

function walkSolids(){
  const rings=[
    ...(layers.house?[G.house,G.garage]:[]),
    ...(layers.social?[social.plan.building,...hillSolids]:[]),
    ...(layers.amenities?[amenityModel.clubhouse,amenityModel.main,amenityModel.splash,
      ...[...amenityModel.deckFence,...amenityModel.courtFence].map(([a,b])=>amenityMark(a,b,.25))]:[]),
    ...(layers.neighborHomes?neighborHomes.map(home=>home.ring):[]),
    ...(layers.communityBuildings?contextBuildings.map(home=>home.outline):[]),
    ...(layers.neighborHomes?[...neighborhoodCatalog.detached,...neighborhoodCatalog.attached].map(home=>home.outline):[])
  ];
  return [...rings.map(ring=>[ring,.85]),...pondOutlines.map(ring=>[ring,2.5])].map(([ring,clearance])=>{
    const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
    return {ring,clearance,house:ring===G.house||ring===G.garage||ring===amenityModel.clubhouse||TracedInteriors.ownsRing(ring),walls:edges(ring),left:Math.min(...xs)-clearance,right:Math.max(...xs)+clearance,
      top:Math.min(...ys)-clearance,bottom:Math.max(...ys)+clearance};
  });
}
function canWalkTo(point){
  const [x,y]=point,[left,top,right,bottom]=community.extent;
  if(x<left||x>right||y<top||y>bottom)return false;
  // The traced interior (house-interior.js) owns the house and garage while the visitor is near them: its walls and doors replace the solid footprint.
  const indoor=HouseInterior.canWalk(point)??ClubhouseInterior.canWalk(point)??TracedInteriors.canWalk(point);
  if(indoor===false)return false;
  return !walkView.solids.some(solid=>!(indoor&&solid.house)&&x>=solid.left&&x<=solid.right&&y>=solid.top&&y<=solid.bottom&&
    (inside(point,solid.ring)||solid.walls.some(([a,b])=>dist(point,projectSeg(point,a,b))<solid.clearance)));
}
function syncWalkCamera(){
  const {point,pitch,height,ground,stride,walkBlend}=walkView;
  const yaw=walkView.yaw+(walkView.mode==='bike'?walkView.viewYaw:0);
  const reduced=reducedMotion.matches;
  const bob=reduced||walkView.mode==='bike'||walkView.air?0:.031*Math.sin(stride*2.26)*walkBlend;
  const eyeBase=walkView.air?.height??ground;
  Object.assign(camera,{azimuth:yaw,pitch,distance:1,
    x:point[0]+Math.sin(yaw)*Math.cos(pitch), y:point[1]+Math.cos(yaw)*Math.cos(pitch),
    z:eyeBase-walkTerrain(point)+height+bob-Math.sin(pitch)});
  if(BasementDesign.overview())BasementDesign.aim(camera);
}
function walkSpawn(place){
  const lotTrail=[52,trailMiddle3D(52)];
  const pondJunction=communityGreenway[5].path.at(-1);
  const pondLoop=communityGreenway[1].path;
  const pondForward=pondLoop[pondLoop.findIndex(p=>dist(p,pondJunction)<.01)+1];
  const start={
    home:[gameHome().point,[50,138]],
    yard:[[49,24],[49,70]],
    patio:[[69,49],[71,-29]],
    outlot:[lotTrail,[53,trailMiddle3D(53)]],
    cross:[crossNeighborhood.path[12],crossNeighborhood.path[13]],
    clubhouse:[amenityModel.frontWalk[6],amenities.clubhouse[0]],
    clubhouseRear:[amenityModel.world(28,57.8),amenityModel.world(27,47)],
    pondTrail:[pondJunction,pondForward],
    socialHillAudio:[social.slides[0].at(-1),social.slides[0][0]],
    social:[centerOf(socialConcrete[1]),centerOf(social.plan.building)]
  }[place];
  walkView.solids=walkSolids();
  const [point,look]=start;
  walkView.point=point;
  if(!canWalkTo(point)){
    outer:for(let radius=2;radius<=36;radius+=2)for(let i=0;i<16;i++){
      const candidate=[point[0]+radius*Math.cos(i*Math.PI/8),point[1]+radius*Math.sin(i*Math.PI/8)];
      if(canWalkTo(candidate)){walkView.point=candidate;break outer}
    }
  }
  walkView.yaw=Math.atan2(look[0]-point[0],look[1]-point[1]);
  if(place==='home')walkView.yaw+=.3; // keep the streetlight off the crosshair; frame house, sidewalk and street
  walkView.pitch=walkView.mode==='bike'?bikeViewPitch():.035;
  walkView.stride=0;
  walkView.walkBlend=0;
  walkView.wheelAngle=0;
  walkView.pedalAngle=0;
  walkView.steer=0;
  walkView.viewYaw=0;
  walkView.ground=walkFloor(walkView.point);
  walkView.air=null;
  walkView.height=walkView.mode==='bike'?seatedEye:walkingCrouch()?crouchingEye:standingEye;
  syncWalkCamera();
  audioViewChanged();
  draw();
}
function clearWalkInput(){
  explorerAudio.resetTravel();
  walkView.keys.clear();
  walkView.crouch=false;
  walkView.run=false;
  walkView.air=null;
  walkView.sprintBlend=0;
  walkView.height=walkView.mode==='bike'?seatedEye:game.screen==='explore'&&game.seat?3.85:standingEye;
  syncWalkActions();
  walkView.speed=0;
  walkView.pace=[0,0];walkView.bikeGrade=0;
  walkView.steer=0;
  walkView.walkBlend=0;
  syncBikeReadout();
  walkView.input=[0,0];
  walkView.stick=walkView.look=null;
  $('walkThumb').style.transform='';
  walkView.time=null;
  if(walkView.frame!==null)cancelAnimationFrame(walkView.frame);
  walkView.frame=null;
}
function enterWalk(pose=null){
  const previous={...camera,trailWalk3D};
  if(!view3D)toggle3D(true,false);
  finish3DMotion(false);
  orbitTouches.clear();
  pinch3D=null;
  walkView.previous=previous;
  walkView.active=true;
  walkView.freeLook=walkView.mode==='bike';
  syncWalkActions();
  $('mapwrap').classList.add('walking');
  $('walkMode').textContent='Exit';
  $('walkTravel').hidden=false;
  syncBikeLook();
  $('walkMode').setAttribute('aria-pressed','true');
  $('walkStart').hidden=$('walkStick').hidden=$('walkCrosshair').hidden=false;
  $('trailWalk').hidden=true;
  C.setAttribute('aria-label','First-person neighborhood view');
  C.focus({preventScroll:true});
  status();
  if(pose){walkView.solids=walkSolids();gameApplyPose(pose);}
  else walkSpawn($('walkStart').value);
}
function exitWalk(restore=true){
  if(!walkView.active)return;
  walkView.active=false;
  audioViewChanged();
  clearWalkInput();
  finish3DMotion(false);
  if(document.pointerLockElement===C)document.exitPointerLock();
  $('mapwrap').classList.remove('walking');
  $('walkMode').textContent='Walk';
  $('walkTravel').hidden=true;
  walkView.freeLook=false;
  walkView.viewYaw=0;
  syncBikeLook();
  $('walkMode').setAttribute('aria-pressed','false');
  $('walkStart').hidden=$('walkStick').hidden=$('walkCrosshair').hidden=true;
  const {trailWalk3D:priorTrail,...priorCamera}=walkView.previous;
  if(restore)Object.assign(camera,priorCamera);
  trailWalk3D=priorTrail;
  $('trailWalk').hidden=!trailWalk3D;
  C.setAttribute('aria-label','Interactive 3D property model');
  status();
}
function walkingCrouch(){
  return walkView.mode==='walk'&&(walkView.crouch||walkView.keys.has('control'));
}
function syncWalkActions(){
  const bike=walkView.mode==='bike';
  $('walkActions').hidden=!walkView.active;
  $('walkCrouch').hidden=$('walkJump').hidden=bike;
  $('walkCrouch').setAttribute('aria-pressed',String(walkingCrouch()));
  $('walkRun').textContent=bike?'Sprint':'Run';
  $('walkRun').setAttribute('aria-pressed',String(walkView.run));
}
function jumpWalk(){
  if(!walkView.active||walkView.mode!=='walk'||walkView.air||walkingCrouch()||game.screen==='explore'&&game.seat)return;
  const terrain=walkFloor(walkView.point);
  walkView.air={height:terrain,velocity:10.9};
  requestWalkFrame();
}
function physicsHeight(ground,seconds){
  let landed=false,wasAirborne=Boolean(walkView.air);
  if(walkView.air){
    const air=walkView.air;
    air.height+=air.velocity*seconds-16.087*seconds*seconds;
    air.velocity-=32.174*seconds;
    if(seconds>0&&air.height<=ground){
      walkView.air=null;
      walkView.ground=ground;
      landed=air.velocity<0;
    }
  }
  const target=walkView.mode==='bike'?seatedEye+walkView.sprintBlend*.39:
    game.screen==='explore'&&game.seat?3.85:walkingCrouch()?crouchingEye:standingEye;
  const difference=target-walkView.height;
  walkView.height=Math.abs(difference)<.006?target:walkView.height+difference*(1-Math.exp(-14*seconds));
  return {landed,wasAirborne,changing:Boolean(walkView.air)||walkView.height!==target};
}
function bikeViewPitch(){
  return Math.max(.035,Math.min(.38,Math.atan2(1.65,2.38)-Math.atan(.40*H/cameraFocal())));
}
function syncBikeLook(){
  const show=walkView.active&&walkView.mode==='bike';
  const button=$('bikeLook');
  button.hidden=$('bikeSpeed').hidden=!show;
  button.setAttribute('aria-pressed',String(show&&walkView.freeLook));
  button.classList.toggle('on',show&&walkView.freeLook);
}
function toggleBikeLook(){
  if(!walkView.active||walkView.mode!=='bike')return;
  walkView.freeLook=!walkView.freeLook;
  if(!walkView.freeLook)walkView.viewYaw=0;
  syncBikeLook();
  C.focus({preventScroll:true});
  status();
  timed3DMotion();
}
function walkLook(dx,dy){
  if(hillRide){lookHillRide(dx,dy);return;}
  if(BasementDesign.overview()){BasementDesign.orbit(dx,dy);syncWalkCamera();timed3DMotion();return;}
  const delta=dx*.0037;
  if(walkView.mode==='bike'&&walkView.freeLook){
    walkView.viewYaw=Math.max(-1.88,Math.min(1.88,walkView.viewYaw-delta));
  }else{
    const yaw=walkView.yaw-delta;
    walkView.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
  }
  walkView.pitch=Math.max(-1.2,Math.min(1.27,walkView.pitch+dy*.0037));
  syncWalkCamera();
  timed3DMotion();
}
function walkInput(){
  if(game.screen==='explore'&&game.seat||BasementDesign.overview())return {side:0,forward:0,turn:0,run:false};
  const [stickSide,stickForward]=walkView.input;
  const held=(...keys)=>keys.some(key=>walkView.keys.has(key));
  const forward=Number(held('w','arrowup')),back=Number(held('s','arrowdown'));
  const strafe=Number(held('d'))-Number(held('a'));
  const turn=Number(held('arrowright','e'))-Number(held('arrowleft','q'));
  if(walkView.mode==='bike')return {
    pedal:Math.max(forward,stickForward,0),
    sprint:held('shift')||walkView.run,
    brake:Math.max(back,Number(held(' ')),-stickForward,0),
    turn:Math.max(-1,Math.min(1,turn+strafe+stickSide))
  };
  return {side:stickSide+strafe,forward:stickForward+forward-back,turn,run:held('shift')||walkView.run};
}
function advanceWalk(side,forward,slide){
  const sin=Math.sin(walkView.yaw),cos=Math.cos(walkView.yaw);
  const dx=forward*sin-side*cos,dy=forward*cos+side*sin;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.35));
  const origin=walkView.point;
  for(let step=0;step<steps;step++){
    const [x,y]=walkView.point;
    const next=[x+dx/steps,y+dy/steps];
    if(canWalkTo(next)){walkView.point=next;continue}
    if(!slide)return false;
    if(canWalkTo([next[0],y]))walkView.point=[next[0],y];
    else if(canWalkTo([x,next[1]]))walkView.point=[x,next[1]];
  }
  walkView.stride+=dist(origin,walkView.point);
  return true;
}
function syncBikeReadout(){
  const mph=Math.round(walkView.speed*3600/5280);
  const value=mph+' mph';
  if($('bikeSpeed').textContent!==value)$('bikeSpeed').textContent=value;
}
function updateBike(input,seconds){
  const {pedal,brake,turn}=input;
  const sprint=Boolean(input.sprint&&pedal&&!brake);
  const poseBefore=walkView.sprintBlend;
  walkView.sprintBlend+=((sprint?1:0)-poseBefore)*Math.min(1,seconds*8);
  const speed=walkView.speed,origin=walkView.point;
  const oldSteer=walkView.steer;
  walkView.steer=NeighborhoodMotion.settle(oldSteer,turn,seconds,12);
  const turningRadius=12+speed*.33;
  const turnRate=speed<1.5?1.15-.25*speed:Math.min(1.35,speed/turningRadius);
  walkView.yaw-=walkView.steer*turnRate*seconds;
  const sin=Math.sin(walkView.yaw),cos=Math.cos(walkView.yaw);
  const ahead=[origin[0]+sin*6,origin[1]+cos*6],behind=[origin[0]-sin*3,origin[1]-cos*3];
  const grade=(walkTerrain(ahead)-walkTerrain(behind))/9;
  walkView.bikeGrade=NeighborhoodMotion.settle(walkView.bikeGrade,grade,seconds,6);
  const surface=audioSurface(origin);
  const roughness=surface==='grass'?.76:surface==='gravel'?.39:0;
  walkView.speed=NeighborhoodMotion.bikeSpeed(speed,{pedal,brake,sprint},walkView.bikeGrade,roughness,seconds);
  if(walkView.speed&&!advanceWalk(0,(speed+walkView.speed)*seconds/2,false))walkView.speed=0;
  const traveled=dist(origin,walkView.point);
  if(traveled>.025&&Math.max(speed,walkView.speed)>3&&tryBikeBump(origin,walkView.point,seconds))
    walkView.speed*=.68;
  walkView.wheelAngle=(walkView.wheelAngle+traveled/1.1)%(2*Math.PI);
  if(pedal&&!brake&&traveled)walkView.pedalAngle=(walkView.pedalAngle+traveled*(sprint?.39:.35))%(2*Math.PI);
  syncBikeReadout();
  return Boolean(pedal||turn||speed||walkView.speed||Math.abs(oldSteer-walkView.steer)>.003||Math.abs(poseBefore-walkView.sprintBlend)>.002);
}
function updateWalk(time){
  walkView.frame=null;
  if(!walkView.active||hillRide||typeof golfRound!=='undefined'&&golfRound)return;
  const seconds=walkView.time===null?1/60:Math.max(0,Math.min(.12,(time-walkView.time)/1000));
  walkView.time=time;
  // Collision checks still use short spatial substeps, even when a Classic
  // frame takes longer than a typical display refresh.
  const input=walkInput(),before=walkView.point;
  let moving;
  if(walkView.mode==='bike'){
    moving=updateBike(input,seconds);
  }else{
    const {side,forward,turn}=input;
    walkView.yaw-=turn*1.8*seconds;
    const length=Math.hypot(side,forward),origin=walkView.point;
    const speed=walkingCrouch()?2.35:input.run?12:4.6;
    const pace=walkView.pace;
    const factor=speed/Math.max(length,1);
    walkView.pace=[side*factor,forward*factor].map((target,i)=>{
      const next=NeighborhoodMotion.settle(pace[i],target,seconds,length?17:21);
      return Math.abs(next)<.025?0:next;
    });
    if(walkView.pace.some(Boolean))advanceWalk(walkView.pace[0]*seconds,walkView.pace[1]*seconds,true);
    const actual=dist(origin,walkView.point);
    const target=walkView.air?0:seconds>0?Math.min(1,actual/(seconds*3.6)):walkView.walkBlend;
    walkView.walkBlend+=(target-walkView.walkBlend)*Math.min(1,seconds*15);
    moving=Boolean(length||turn||walkView.pace.some(Boolean)||walkView.walkBlend>.012);
  }
  const ground=walkFloor(walkView.point);
  const vertical=physicsHeight(ground,seconds);
  if(vertical.landed&&explorerAudio.isEnabled())explorerAudio.land(audioSurface(walkView.point));
  if(!vertical.wasAirborne)audioTravel(before,input,seconds);
  if(moving||vertical.changing||vertical.landed||Math.abs(ground-walkView.ground)>.01){
    walkView.ground=NeighborhoodMotion.groundStep(walkView.ground,ground,seconds,walkView.mode==='bike');
    syncWalkCamera();
    moving3D=true;
    draw();
    requestWalkFrame();
  }else{
    walkView.time=null;
    finish3DMotion();
  }
}
function requestWalkFrame(){
  if(walkView.frame===null)walkView.frame=requestAnimationFrame(updateWalk);
}
function walkingKey(event){
  const key=event.key.toLowerCase();
  if(event.metaKey||event.altKey)return;
  if(!event.ctrlKey&&gameKeys(event))return;
  if(walkView.mode==='walk'&&(key==='c'||key==='control'||key===' ')){
    if(event.ctrlKey&&key!=='control'&&key!==' ')return;
    event.preventDefault();
    if(key===' '&&!event.repeat)jumpWalk();
    if(key==='c'&&!event.repeat)walkView.crouch=!walkView.crouch;
    if(key==='control')walkView.keys.add(key);
    syncWalkActions();requestWalkFrame();return;
  }
  if(event.ctrlKey&&!(walkingCrouch()&&(key==='arrowup'||key==='arrowdown'||key==='arrowleft'||key==='arrowright')))return;
  if(key==='escape'&&document.pointerLockElement!==C&&!focusView){
    event.preventDefault();exitWalk();draw();return;
  }
  if(key==='f'&&walkView.mode==='walk'&&typeof HouseInteractives!=='undefined'){
    // F uses whatever the view is aimed at inside the house (lamp, light, tap, door...)
    if(HouseInteractives.target()){event.preventDefault();if(!event.repeat){HouseInteractives.use();draw()}return;}
  }
  if(key==='f'&&walkView.mode==='bike'){
    event.preventDefault();
    if(!event.repeat)toggleBikeLook();
    return;
  }
  if(!walkKeys.has(key)||(key===' '&&walkView.mode!=='bike'))return;
  event.preventDefault();
  walkView.keys.add(key);
  requestWalkFrame();
}
function walkPointerDown(event){
  // with the mouse captured, a click uses whatever is aimed at (the prompt shows what)
  if(event.button===0&&document.pointerLockElement===C&&typeof HouseInteractives!=='undefined'&&HouseInteractives.target()){HouseInteractives.use();draw();return;}
  if(walkView.look||event.button!==0||document.pointerLockElement===C)return;
  C.focus({preventScroll:true});
  C.setPointerCapture(event.pointerId);
  walkView.look={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
}
function walkPointerMove(event){
  const p=walkView.look;
  if(p?.id!==event.pointerId||document.pointerLockElement===C)return;
  const dx=event.clientX-p.x,dy=event.clientY-p.y;
  p.x=event.clientX;p.y=event.clientY;
  if(dx||dy){p.moved=true;walkLook(dx,dy)}
}
function walkPointerUp(event,cancel){
  const p=walkView.look;
  if(p?.id!==event.pointerId)return;
  walkView.look=null;
  if(!cancel&&!p.moved&&event.pointerType==='mouse'&&C.requestPointerLock){
    try{C.requestPointerLock()?.catch(()=>{})}catch{}
  }
}
function updateWalkStick(event){
  const stick=$('walkStick'),r=stick.getBoundingClientRect();
  const x=event.clientX-r.left-r.width/2,y=event.clientY-r.top-r.height/2;
  const radius=r.width*.34,scale=Math.max(1,Math.hypot(x,y)/radius);
  const dx=x/scale,dy=y/scale;
  $('walkThumb').style.transform='translate('+dx+'px,'+dy+'px)';
  walkView.input=[dx/radius,-dy/radius];
  requestWalkFrame();
}
$('walkMode').onclick=()=>{if(walkView.active){exitWalk();draw()}else enterWalk()};
$('bikeLook').onclick=toggleBikeLook;
$('walkRun').onclick=()=>{walkView.run=!walkView.run;syncWalkActions();C.focus({preventScroll:true});requestWalkFrame()};
$('walkCrouch').onclick=()=>{walkView.crouch=!walkView.crouch;syncWalkActions();C.focus({preventScroll:true});requestWalkFrame()};
$('walkJump').onclick=()=>{C.focus({preventScroll:true});jumpWalk()};
$('walkTravel').onchange=()=>{
  clearWalkInput();
  walkView.mode=$('walkTravel').value;
  if(walkView.mode==='bike'&&Math.abs(walkView.pitch)<.1)walkView.pitch=bikeViewPitch();
  walkView.freeLook=walkView.mode==='bike';
  walkView.viewYaw=0;
  walkView.height=walkView.mode==='bike'?seatedEye:standingEye;
  syncBikeLook();syncWalkActions();
  C.focus({preventScroll:true});
  status();
  draw();
};
$('walkStart').onchange=()=>{clearWalkInput();walkSpawn($('walkStart').value);C.focus({preventScroll:true})};
const walkStick=$('walkStick');
walkStick.onpointerdown=event=>{
  if(walkView.stick!==null||event.button!==0)return;
  event.preventDefault();
  walkStick.setPointerCapture(event.pointerId);
  walkView.stick=event.pointerId;
  updateWalkStick(event);
};
walkStick.onpointermove=event=>{if(walkView.stick===event.pointerId)updateWalkStick(event)};
walkStick.onpointerup=walkStick.onpointercancel=walkStick.onlostpointercapture=event=>{
  if(walkView.stick!==event.pointerId)return;
  walkView.stick=null;walkView.input=[0,0];$('walkThumb').style.transform='';
};
document.addEventListener('mousemove',event=>{
  if(walkView.active&&document.pointerLockElement===C)walkLook(event.movementX,event.movementY);
});
document.addEventListener('keyup',event=>{
  if(!walkView.keys.delete(event.key.toLowerCase()))return;
  if(walkView.active&&event.key==='Control'){syncWalkActions();requestWalkFrame();}
});
document.addEventListener('pointerlockchange',()=>{
  if(walkView.active){clearWalkInput();if(game.screen==='explore'&&game.seat)walkView.height=3.85;status();}
});
window.addEventListener('blur',()=>{if(walkView.active)clearWalkInput()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&walkView.active)clearWalkInput()});

