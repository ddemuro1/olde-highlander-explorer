/* Olde Highlander Explorer: camera3d.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// Geometry is shared with the plan. Only the vertical forms are illustrative.
const camera = {azimuth:-.38, pitch:.76, distance:200, x:49, y:54, z:0};
let view3D = false, pan3D = true;
let trailPosition3D=42;
let trailWalk3D=false;
let orbitTouches = new Map(), pinch3D = null;
let moving3D=false, frame3D=null, settle3D=null;
const communityRoadTiles=communityTiles(community.roads),communityTrailTiles=communityTiles(community.trails),greenwayTiles=communityTiles(communityGreenway.filter(route=>!route.proposed)),proposedGreenwayTiles=communityTiles(communityGreenway.filter(route=>route.proposed&&!route.crossNeighborhood));
// Illustrative markings follow the mapped approaches and stay on modeled asphalt.
function pedestrianCrossings(path, surfaces, {width=7, clear=[]}={}){
  const bounds=ring=>ring.reduce(([l,t,r,b],[x,y])=>
    [Math.min(x,l),Math.min(y,t),Math.max(x,r),Math.max(y,b)],
    [Infinity,Infinity,-Infinity,-Infinity]);
  const overlaps=([l,t,r,b],[x,y,u,v])=>l<=u&&r>=x&&t<=v&&b>=y;
  const pathBounds=bounds(path), margin=width/2+2;
  const nearby=surfaces.filter(([outer])=>overlaps(bounds(outer),
    pathBounds.map((value,i)=>value+(i<2?-margin:margin))));
  const paved=point=>nearby.some(([outer,...holes])=>
    inside(point,outer)&&!holes.some(hole=>inside(point,hole)))&&
    !clear.some(ring=>inside(point,ring));

  // Break the approach into exact pavement and path intervals, including road islands.
  const runs=[];
  for(const [a,b] of openEdges(path)){
    const length=dist(a,b);
    if(length<.001)continue;
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const point=t=>[a[0]+dx*t,a[1]+dy*t];
    const stops=[0,1], span=bounds([a,b]);
    for(const ring of [...nearby.flat(),...clear]){
      if(!overlaps(bounds(ring),span))continue;
      for(const [p,q] of openEdges([...ring,ring[0]])){
        const ex=q[0]-p[0],ey=q[1]-p[1],divisor=dx*ey-dy*ex;
        if(Math.abs(divisor)<1e-8)continue;
        const px=p[0]-a[0],py=p[1]-a[1];
        const t=(px*ey-py*ex)/divisor,u=(px*dy-py*dx)/divisor;
        if(t>0&&t<1&&u>=0&&u<=1)stops.push(t);
      }
    }
    stops.sort((p,q)=>p-q);
    for(let i=1;i<stops.length;i++){
      const from=stops[i-1],to=stops[i];
      if((to-from)*length<.001)continue;
      const onRoad=paved(point((from+to)/2));
      const previous=runs.at(-1);
      if(previous?.onRoad===onRoad)previous.path.push(point(to));
      else runs.push({onRoad,path:[point(from),point(to)]});
    }
  }

  const crossings=[];
  for(const run of runs){
    if(!run.onRoad)continue;
    const a=run.path[0],b=run.path.at(-1),length=dist(a,b);
    if(length<9||length>58)continue;
    const [dx,dy]=b.map((value,i)=>(value-a[i])/length);
    const count=Math.floor((length-2.4)/3);
    const ringAt=(along,across)=>[a[0]+dx*along-dy*across,a[1]+dy*along+dx*across];
    const bars=[];
    for(let i=0;i<count;i++){
      const along=length/2+(i-(count-1)/2)*3;
      // Test beyond the visible corners so paint stays clear of curbs even
      // when the trail approaches at an angle.
      const fits=[-.8,0,.8].every(t=>[-1,0,1].every(side=>
        paved(ringAt(along+t*1.55,side*(width/2+.35)))));
      if(fits)bars.push([ringAt(along-.8,-width/2),ringAt(along+.8,-width/2),
        ringAt(along+.8,width/2),ringAt(along-.8,width/2)]);
    }
    if(bars.length>=3)crossings.push({bars,center:mid(a,b)});
  }

  return {
    crossings,
    approaches:runs.flatMap(({onRoad,path},i)=>onRoad?[]:[
      {path,width,capStart:i===0,capEnd:i===runs.length-1}
    ])
  };
}

const crossNeighborhoodTiles=communityTiles([crossNeighborhood]);
const trailCrossings=pedestrianCrossings(crossNeighborhood.path,streetSurfaces,{width:crossNeighborhood.width});
const crossNeighborhoodApproaches=communityTiles(trailCrossings.approaches);
const socialCrossings=pedestrianCrossings([[1123,973],[1158,973]],
  [...socialParkingTiles.entrances,...socialParkingTiles.dropoff].map(ring=>[ring]),
  {width:6,clear:[...socialConcrete,...socialParking.islands]});
const pondCrossing=pedestrianCrossings(pondTrailConnector.path,streetSurfaces,pondTrailConnector);
const pondCrossingLandings=communityTiles(pondCrossing.approaches);
const pondConnectorTiles=communityTiles([pondTrailConnector]);
const crossingPaint='#f3eedb';
function drawCrossings(drawMark){
  if(!layers.streets||!displayPrefs.crossings)return;
  const groups=[
    ...(layers.trail?[trailCrossings.crossings,pondCrossing.crossings]:[]),
    layers.social?socialCrossings.crossings:[]
  ];
  for(const crossings of groups)for(const {bars} of crossings)
    for(const ring of bars)drawMark(ring,crossingPaint);
}

function queue3D(){
  if(frame3D!==null)return;
  frame3D=requestAnimationFrame(()=>{
    frame3D=null;
    if(view3D){updateTwoFingerCamera();draw();}
  });
}
function finish3DMotion(redraw=true){
  clearTimeout(settle3D);
  settle3D=null;
  if(!redraw&&frame3D!==null){
    cancelAnimationFrame(frame3D);
    frame3D=null;
  }
  const wasMoving=moving3D;
  moving3D=false;
  if(wasMoving&&redraw)queue3D();
}
function timed3DMotion(){
  moving3D=true;
  clearTimeout(settle3D);
  settle3D=setTimeout(finish3DMotion,140);
  queue3D();
}
const heights3D = {
 'Dining table':2.5, 'Fire circle':.65, 'Hot tub':3, Pergola:9, Playset:9,
 Playhouse:7, Trampoline:3, Sandbox:.65, 'Soccer goal':6, Pool:.15,
 Shed:8, 'Garden bed':1.5, Hedge:7, Fence:6, 'Outdoor kitchen':3,
 'Lounge chair':1.4, Person:5.75
};
function preset3D(preset,preview=false) {
  if(walkView.active)exitWalk(false);
  trailWalk3D=preset==='East';
  $('trailWalk').hidden=!trailWalk3D;
  const [left,top,right,bottom]=community.extent;
  Object.assign(camera, {
    Community:{azimuth:Math.PI,pitch:1.49,distance:Math.max((right-left)/W,(bottom-top)/H)*cameraFocal()*1.15,
      x:(left+right)/2,y:(top+bottom)/2,z:0},
    Amenities:{azimuth:1.48,pitch:.76,distance:Math.max(275,335*cameraFocal()/W),x:amenities.center[0],y:amenities.center[1],z:0},
    AmenitiesRear:{azimuth:-1.08,pitch:.4,distance:Math.max(140,160*cameraFocal()/W),
      x:amenities.center[0]-10,y:amenities.center[1]-18,z:5},
    Social:{azimuth:2.47,pitch:.96,distance:Math.max(1000,1410*cameraFocal()/W),x:social.center[0]-55,y:social.center[1]-190,z:16},
    SocialRoof:{azimuth:1.88,pitch:.79,distance:Math.max(345,430*cameraFocal()/W),x:1030,y:1091,z:36},
    SocialHill:{azimuth:2.43,pitch:.60,distance:Math.max(500,735*cameraFocal()/W),x:social.hillCenter[0],y:social.hillCenter[1]-42,z:37},
    Neighborhood:{azimuth:Math.PI-.14,pitch:1.26,distance:790,x:74,y:242,z:0},
    Overview:{azimuth:-.38,pitch:.76,distance:200,x:49,y:54,z:0},
    Backyard:{azimuth:-.18,pitch:.54,distance:105,x:49,y:34,z:2},
    Trail:{azimuth:0,pitch:0,distance:73,x:50,y:trailY(50)-4+73,z:5.5},
    Garage:{azimuth:Math.PI-.19,pitch:.30,distance:105,x:47,y:107,z:5.5},
    Slider:{azimuth:-1.08,pitch:.15,distance:35,x:G.house[1][0]+.5,y:G.house[1][1]+4,z:4.8},
    Rear:{azimuth:Math.PI,pitch:.025,distance:115,x:48,y:G.house[0][1]-3-115*Math.cos(.025),z:5.5-115*Math.sin(.025)},
    East:trailCamera3D(trailPosition3D)
  }[preset]);
  if(preview){timed3DMotion();return;}
  finish3DMotion(false);
  draw();
}
function toggle3D(on,redraw=true) {
  if(walkView.active)exitWalk();
  view3D = on;
  finish3DMotion(false);
  orbitTouches.clear();
  pinch3D = null;
  active.clear();
  drag = pinch = null;
  $('view3D').textContent = on ? '2D plan' : '3D view';
  $('view3D').setAttribute('aria-pressed', String(on));
  $('toolbar').hidden = on;
  $('orbitTools').hidden = !on;
  $('north3D').hidden = !on;
  $('trailWalk').hidden = !on || !trailWalk3D;
  C.setAttribute('aria-label', on ? 'Interactive 3D property model' : 'Scaled interactive property plan');
  ui();
  if(on)setPan3D(pan3D);
  else{C.style.cursor='';status();}
  if(redraw)draw();
}
// Inside the Lot 251 house the lens opens up (~95° across on a landscape screen) because rooms are seen from
// 3-10 ft and the outdoor lens (~82°) makes them feel like corridors. The blend eases over ~0.4 s and follows
// the same "inside" flag as the see-through shell, so stepping through a door does not pop.
const INTERIOR_FOV={natural:0,wide:95,max:100};
let interiorFov={pref:'wide',blend:0,stamp:0};
try{const v=localStorage.getItem('fieldplan-interior-fov');if(v in INTERIOR_FOV)interiorFov.pref=v;}catch(e){}
function setInteriorFov(v){if(!(v in INTERIOR_FOV))return interiorFov.pref;interiorFov.pref=v;return v;}
function interiorFovPref(){return interiorFov.pref;}
function outdoorFocal(){return Math.max(W*.58,H*.66);}
function interiorFocal(){
  const deg=INTERIOR_FOV[interiorFov.pref];if(!deg)return outdoorFocal();
  // landscape: the requested horizontal angle; portrait: let the vertical angle reach ~110° (about 70° across on a 390x844 phone, against 41° outdoors)
  const wanted=Math.max(W/2/Math.tan(deg*Math.PI/360),H*.354);
  return Math.min(outdoorFocal(),wanted);
}
// Called once per frame from the 3D renderer.
function updateInteriorFov(now){
  const inside=walkView.active&&walkView.mode!=='bike'&&typeof HouseInterior!=='undefined'&&HouseInterior.state().active;
  const dt=interiorFov.stamp?Math.min(1,(now-interiorFov.stamp)/1000):0;
  interiorFov.stamp=now;
  const step=reducedMotion.matches?1:dt/.4;
  interiorFov.blend=Math.max(0,Math.min(1,interiorFov.blend+(inside?step:-step)));
  return interiorFov.blend;
}
function cameraFocal(){
  if(walkView.active){
    if(BasementDesign.overview())return BasementDesign.focal();
    const b=interiorFov.blend,o=outdoorFocal();
    if(b<=0)return o;
    const e=b*b*(3-2*b);
    return o*Math.pow(interiorFocal()/o,e);
  }
  return Math.max(1,Math.min(W*.97,H*1.03));
}
function groundAnchor3D([x,y]){
  const {azimuth,pitch,distance,z}=camera;
  const sin=Math.sin(pitch),cos=Math.cos(pitch),focal=cameraFocal();
  const u=(x-W/2)/focal,v=(H/2-y)/focal;
  const denominator=sin-v*cos;
  if(denominator<=.035)return null;
  const depth=(z+distance*sin)/denominator;
  if(depth<2||depth>distance*3.5)return null;
  const forward=(depth-distance)*cos+v*depth*sin,across=u*depth;
  return [camera.x+forward*Math.sin(azimuth)-across*Math.cos(azimuth),
    camera.y+forward*Math.cos(azimuth)+across*Math.sin(azimuth)];
}
function shiftCamera3D(dx,dy){
  const [left,top,right,bottom]=community.extent;
  camera.x=Math.min(right+60,Math.max(left-60,camera.x+dx));
  camera.y=Math.min(bottom+60,Math.max(top-60,camera.y+dy));
}
function anchorCamera3D(anchor,point){
  const after=groundAnchor3D(point);
  if(!anchor||!after)return false;
  shiftCamera3D(anchor[0]-after[0],anchor[1]-after[1]);
  return true;
}
function zoom3D(factor,point=[W/2,H/2]){
  const anchor=groundAnchor3D(point);
  camera.distance=Math.max(28,Math.min(7200,camera.distance*factor));
  anchorCamera3D(anchor,point);
  timed3DMotion();
}
function northUp3D(){
  camera.azimuth=Math.PI;
  camera.pitch=1.49;
  camera.z=0;
  timed3DMotion();
}
function setPan3D(on){
  pan3D=on;
  $('orbitPan').classList.toggle('on',!on);
  $('orbitPan').setAttribute('aria-pressed',String(!on));
  C.style.cursor=on?'grab':'move';
  if(view3D)status();
}
function panCamera(before,next){
  if(anchorCamera3D(groundAnchor3D(before),next))return;
  // At eye level or over the sky, pan in camera-aligned ground directions.
  const scale=camera.distance/cameraFocal();
  const dx=next[0]-before[0],dy=next[1]-before[1];
  const forward=dy/Math.max(.30,Math.sin(camera.pitch));
  const ca=Math.cos(camera.azimuth),sa=Math.sin(camera.azimuth);
  shiftCamera3D(scale*(dx*ca+forward*sa),scale*(-dx*sa+forward*ca));
}
function rotateCamera3D(dx,dy){
  camera.azimuth-=dx*.009;
  camera.pitch=Math.max(-.12,Math.min(1.52,camera.pitch+dy*.008));
}
function twoFingerView(){
  const [first,second]=orbitTouches.values();
  const a=first.point,b=second.point;
  return {center:mid(a,b),span:Math.max(1,dist(a,b)),angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
}
function updateTwoFingerCamera(){
  const gesture=pinch3D;
  if(!gesture?.dirty)return;
  gesture.dirty=false;
  const next=twoFingerView(),previous=gesture.previous;
  const dx=next.center[0]-previous.center[0],dy=next.center[1]-previous.center[1];
  const angle=next.angle-previous.angle;
  const twist=Math.atan2(Math.sin(angle),Math.cos(angle));
  if(!gesture.mode){
    const deformation=Math.max(Math.abs(next.span-previous.span),Math.abs(twist)*previous.span/2);
    if(Math.max(Math.hypot(dx,dy),deformation)<8)return;
    const horizontalPair=Math.abs(Math.cos(previous.angle))>.65;
    gesture.mode=horizontalPair&&Math.abs(dy)>Math.abs(dx)*1.45&&Math.abs(dy)>deformation*1.6?'tilt':'transform';
  }
  const anchor=groundAnchor3D(previous.center);
  if(gesture.mode==='tilt'){
    rotateCamera3D(0,dy);
    anchorCamera3D(anchor,previous.center);
  }else{
    if(previous.span>12&&next.span>12){
      camera.distance=Math.max(28,Math.min(7200,camera.distance*previous.span/next.span));
      camera.azimuth+=twist;
    }
    if(!anchorCamera3D(anchor,next.center))panCamera(previous.center,next.center);
  }
  gesture.previous=next;
}
function orbitMove(event){
  const pointer=orbitTouches.get(event.pointerId);
  if(!pointer)return;
  const before=pointer.point,next=local(event);
  pointer.point=next;
  if(orbitTouches.size===2&&pinch3D){
    pinch3D.dirty=true;
    // Pair both pointer updates before classifying a touch gesture.
    if(!pinch3D.touch)updateTwoFingerCamera();
  }else if(orbitTouches.size===1){
    if(pointer.orbit||event.shiftKey||!pan3D)rotateCamera3D(next[0]-before[0],next[1]-before[1]);
    else panCamera(before,next);
  }
  clearTimeout(settle3D);
  settle3D=null;
  moving3D=true;
  queue3D();
}
function orbitDown(event){
  if(orbitTouches.size>=2)return;
  C.setPointerCapture(event.pointerId);
  C.focus({preventScroll:true});
  C.style.cursor='grabbing';
  orbitTouches.set(event.pointerId,{point:local(event),orbit:event.button!==0||event.shiftKey,touch:event.pointerType==='touch'});
  if(orbitTouches.size===2){
    const touch=[...orbitTouches.values()].every(pointer=>pointer.touch);
    pinch3D={touch,previous:twoFingerView(),mode:touch?null:'transform',dirty:false};
  }
}
function orbitUp(event){
  if(!orbitTouches.has(event.pointerId))return;
  if(event.type!=='pointercancel')updateTwoFingerCamera();
  orbitTouches.delete(event.pointerId);
  if(orbitTouches.size<2)pinch3D=null;
  if(!orbitTouches.size){
    C.style.cursor=pan3D?'grab':'move';
    finish3DMotion();
  }
}
function keyboard3D(event){
  if(walkView.active){walkingKey(event);return}
  if(!view3D||event.ctrlKey||event.metaKey||event.altKey)return;
  const step=30,arrow={ArrowLeft:[step,0],ArrowRight:[-step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[event.key];
  if(arrow){
    if(event.shiftKey)rotateCamera3D(...arrow);
    else panCamera([W/2,H/2],[W/2+arrow[0],H/2+arrow[1]]);
    timed3DMotion();
  }else if(event.key==='+'||event.key==='=')zoom3D(1/1.3);
  else if(event.key==='-')zoom3D(1.3);
  else if(event.key.toLowerCase()==='n')northUp3D();
  else return;
  event.preventDefault();
}
