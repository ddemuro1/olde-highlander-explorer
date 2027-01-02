/* Olde Highlander Explorer: check-mode.js. Loaded last by index.html; classic script.
   Does nothing unless the page URL has ?check. Then it jumps straight to a scene and shows a small
   status badge, so a look (a person's screenshot or an automated one) tells what is working.
     ?check                  night at Lot 251's driveway, on foot
     &hour=21.5              clock hour 0-24 (default 22)
     &weather=rain           clear | cloudy | rain | fog | snow (default clear)
     &view=walk:home         walk:<start> uses a Walk start point (home, yard, patio, outlot, cross,
                             clubhouse, clubhouseRear, pondTrail, social, socialHillAudio);
                             orbit:<button id> uses a 3D viewpoint button (orbitNeighborhood, orbitOverview,
                             orbitCommunity, orbitAmenities, orbitSocial, orbitBackyard, orbitTrail, ...);
                             car: on foot at the roadside, facing a car that is driving toward you
                             region:<n> overview camera close beside a highway vehicle of the regional traffic
                             (region-traffic.js), the n-th nearest; region:truck:<n> a truck, region:walker:<n> a person,
                             region:signal:<n> behind the stop line of the n-th nearest traffic signal approach (signal:queue the
                             approach with the longest queue)
     &cam=x,y,d,az,pitch     orbit: then place the camera freely (target x,y in plan feet, distance, azimuth and
                             pitch in degrees), e.g. cam=2600,-400,2400,140,22 looks over Highway 16
                             inside:<spot> stands inside the Lot 251 house at one of HouseInterior.spots (foyer, great,
                             talk:<persona> stands in front of a neighbor from data/neighbors.js (any one if no
                             persona is named) and opens the conversation, with the written lines (never Claude)
                             inside:<spot> stands inside the Lot 251 house at one of HouseInterior.spots (foyer, great, greatStone, greatSide, greatWest, greatNorth, greatSouth,
                             kitchen, fridge, island, dinette, primary, primaryBath, study, flex, stairs, garage, loft, landing,
                             suite, suiteBath, suiteCloset, hallBath, bedroom2, bedroom3, bedroom4, office, basement, mechanical, basementSouth, sump, bathRoughIn,
                             basementStair; basement-overview (ceiling off), basement-couch, basement-pingpong, basement-stairs,
                             basement-snackbar)
                             or inside the clubhouse at one of ClubhouseInterior.spots (club-entry, club-lounge, club-arcade,
                             club-tables, club-kitchen, club-island, club-fire, club-pool, club-golf, club-hall, club-rest)
     &at=x,y                 on foot: stand at these plan feet instead of the start point (no collision check)
     &yaw=90                 on foot: compass heading to face, degrees (0 north, 90 east)
     &pitch=-25              on foot: look down (+) or up (-), degrees
     &graphics=high          balanced | high | light | classic
     &basement=full,movie    the Lot 251 basement: asbuilt | light | full | bar, then movie for lamps and TV only and nolabels
                             to hide the overview's room labels (default: light, ceiling lights on)
     &freeze                 hold people and cars still a few seconds in (view=car always does)
     &t=120                  pin the neighborhood clock (seconds of activity) from the start, so people
                             and cars stand in the same places every run (for screenshot comparisons)
     &fov=natural            interior lens: natural | wide | max (default wide; not saved)
     &pitch=-20              on foot: look up/down, degrees (positive looks down)
     &look=lamp              inside: aim at the first usable thing whose id contains this (lamp, lights:main|Kitchen, ...)
     &from=38,21             with look=: stand at this plan position (feet) first
     &dist=6                 with look=: how many feet from the thing to stand (default 3.4)
     &use=lamp,fridge        inside: use things (comma list of id parts) after aiming, as a visitor pressing F would
     &cam=x,y,dist,az,pitch  orbit views: put the camera at plan feet x,y, this many feet away, azimuth and pitch in degrees
                             (az and pitch optional; the viewpoint button's own values otherwise)
     &badge=0                hide the badge (for clean screenshots)
   The time and weather are not saved, so the visitor's own Display settings are untouched.
   window.OHCheck: { ready, errors, stats() } for automated checks. */
'use strict';
(()=>{
  const q=new URLSearchParams(location.search);
  if(!q.has('check'))return;
  const errors=[],shaderErrors=[];
  addEventListener('error',event=>errors.push(String(event.error?.stack||event.message).slice(0,400)));
  addEventListener('unhandledrejection',event=>errors.push('Unhandled rejection: '+String(event.reason?.stack||event.reason).slice(0,400)));
  const original=console.error;
  console.error=function(...args){
    errors.push(args.map(a=>a?.stack||String(a)).join(' ').slice(0,400));
    return original.apply(this,args);
  };
  const hour=Number.isFinite(parseFloat(q.get('hour')))?parseFloat(q.get('hour')):22;
  const weather=q.get('weather')||'clear';
  const view=q.get('view')||'walk:home';
  const yaw=parseFloat(q.get('yaw')),pitch=parseFloat(q.get('pitch'));
  const graphics=q.get('graphics');
  const fovPref=q.get('fov');
  let frames=0,fps=0,lastCount=performance.now(),ready=false,setupDone=false;

  // Count rendered 3D frames and record shader compile failures (the app turns those into the Classic fallback).
  function hookRenderer(){
    if(typeof gpuDevice==='undefined'||!gpuDevice||gpuDevice.checkHooked)return;
    gpuDevice.checkHooked=true;
    const render=gpuDevice.render.bind(gpuDevice);
    gpuDevice.render=(...args)=>{frames++;return render(...args)};
    const onError=gpuDevice.debug.onShaderError;
    gpuDevice.debug.onShaderError=(gl,program,vs,fs)=>{
      const log=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].filter(Boolean).join(' | ');
      shaderErrors.push(log.slice(0,600));
      return onError?onError(gl,program,vs,fs):undefined;
    };
  }
  function renderer(){
    if(typeof view3D==='undefined'||!view3D)return '2D plan';
    if(typeof gpuFailed!=='undefined'&&gpuFailed)return 'Classic (WebGL failed)';
    if(document.getElementById('graphics').value==='classic')return 'Classic';
    return typeof gpuDevice!=='undefined'&&gpuDevice?'WebGL':'starting';
  }
  function stats(){
    const env=typeof WorldEnv3D!=='undefined'&&WorldEnv3D.stats?WorldEnv3D.stats():{};
    const region=typeof gpuCache!=='undefined'&&gpuCache?.region?gpuCache.region.stats():{};
    return {ready,renderer:renderer(),graphics:document.getElementById('graphics')?.value,fps,
      screen:typeof game!=='undefined'?game.screen:null,view,weather:WorldEnv.get().weather,...env,...region,
      interior:typeof HouseInterior!=='undefined'?HouseInterior.state():null,
      basement:typeof BasementDesign!=='undefined'?BasementDesign.stats():null,
      fov:typeof W==='number'&&typeof cameraFocal==='function'?{h:Math.round(360/Math.PI*Math.atan(W/(2*cameraFocal()))),v:Math.round(360/Math.PI*Math.atan(H/(2*cameraFocal()))),pref:interiorFovPref()}:null,
      usable:typeof HouseInteractives!=='undefined'?HouseInteractives.list().length:0,aimedAt:typeof HouseInteractives!=='undefined'?HouseInteractives.target():null,
      clubhouse:typeof ClubhouseInterior!=='undefined'?ClubhouseInterior.state():null,
      traced:typeof TracedInteriors!=='undefined'?TracedInteriors.state():null,
      errors:errors.length,shaderErrors:shaderErrors.length};
  }

  function setup(){
    if(graphics)document.getElementById('graphics').value=graphics;
    if(fovPref&&typeof setInteriorFov==='function')setInteriorFov(fovPref);
    if(typeof gpuFailed!=='undefined')gpuFailed=false;
    WorldEnv.set({clock:'fixed',hour,weather},true);
    const pinned=parseFloat(q.get('t'));
    if(pinned>=0)freeze(pinned);
    const [kind,target]=view.split(':');
    const basement=q.get('basement')?.split(',');
    if(basement){
      BasementDesign.setDesign(['asbuilt','light','full','bar'].find(k=>basement.includes(k))||'light');
      BasementDesign.setLight(basement.includes('movie')?'movie':'play');BasementDesign.setLabels(!basement.includes('nolabels'));
    }
    try{
      if(document.getElementById('dialog').open)document.getElementById('dialog').close();
      if(kind==='car'){
        gameView('explore');
        meetCar(Date.now());
        setupDone=true;draw();
        return;
      }
      if(kind==='talk'){
        gameView('explore');
        meetNeighbor(target,Date.now());
        setupDone=true;draw();
        return;
      }
      if(kind==='region'){
        gameView('map');toggle3D(true);
        document.getElementById('orbitNeighborhood')?.click();
        setupDone=true;draw();
        meetRegion(Date.now(),view.split(':').slice(1));
        return;
      }
      if(kind==='inside'){
        gameView('explore');
        const goInside=t=>HouseInterior.goTo(t)||(typeof ClubhouseInterior!=='undefined'&&ClubhouseInterior.goTo(t))||TracedInteriors.goTo(t);
        if(!goInside(target||'foyer'))errors.push('check: no interior spot '+target);
        if(Number.isFinite(yaw))walkView.yaw=yaw*Math.PI/180;if(Number.isFinite(pitch))walkView.pitch=pitch*Math.PI/180;
        setupDone=true;draw();
        const aimAt=part=>{
          const d=HouseInteractives.list().find(i=>i.id.includes(part));
          if(!d){errors.push('check: nothing to use matching '+part);return null;}
          const from=(q.get('from')||'').split(',').map(parseFloat);
          if(from.length===2&&from.every(Number.isFinite)){walkView.point=HouseInterior.planToWorld(from[0],from[1]);walkView.ground=walkFloor(walkView.point);}
          let [px,py]=HouseInterior.worldToPlan(walkView.point),dx=d.x-px,dy=d.y-py;
          const far=Math.hypot(dx,dy);
          const stand=parseFloat(q.get('dist'))||3.4;
          if(Math.abs(far-stand)>.4){   // step up to (or back from) the thing
            px=d.x-dx/far*stand;py=d.y-dy/far*stand;dx=d.x-px;dy=d.y-py;
            walkView.point=HouseInterior.planToWorld(px,py);walkView.ground=walkFloor(walkView.point);
          }
          walkView.yaw=Math.atan2(dx,dy);
          walkView.pitch=-Math.atan2(d.z-(HouseInterior.state().z+walkView.height),Math.hypot(dx,dy));
          return d;
        };
        setTimeout(()=>{
          goInside(target||'foyer');if(Number.isFinite(yaw))walkView.yaw=yaw*Math.PI/180;
          if(Number.isFinite(pitch))walkView.pitch=pitch*Math.PI/180;
          draw();
          setTimeout(()=>{
            const look=q.get('look');if(look)aimAt(look);
            for(const part of (q.get('use')||'').split(',').filter(Boolean)){if(aimAt(part)){draw();HouseInteractives.useById(HouseInteractives.list().find(i=>i.id.includes(part)).id);}}
            if(look&&!q.get('use'))aimAt(look);
            draw();
          },800);
        },1500);
        setTimeout(()=>{ready=true;draw()},6000);
        return;
      }
      if(kind==='orbit'){
        gameView('map');
        toggle3D(true);
        document.getElementById(target||'orbitNeighborhood')?.click();
        const cam=(q.get('cam')||'').split(',').map(parseFloat);
        if(cam.length>=3&&cam.slice(0,3).every(Number.isFinite)){
          Object.assign(camera,{x:cam[0],y:cam[1],distance:cam[2]});
          if(Number.isFinite(cam[3]))camera.azimuth=cam[3]*Math.PI/180;
          if(Number.isFinite(cam[4]))camera.pitch=cam[4]*Math.PI/180;
        }
      }else{
        gameView('explore');
        if(target&&target!=='home'){
          const start=document.getElementById('walkStart');
          start.value=target;walkSpawn(target);
        }
        const stand=(q.get('at')||'').split(',').map(parseFloat);
        if(stand.length===2&&stand.every(Number.isFinite)){walkView.point=stand;walkView.ground=walkFloor(stand)}
        if(Number.isFinite(yaw))walkView.yaw=yaw*Math.PI/180;if(Number.isFinite(pitch))walkView.pitch=pitch*Math.PI/180;
      }
    }catch(error){errors.push('check setup: '+String(error?.stack||error).slice(0,400))}
    setupDone=true;
    if(q.has('freeze'))setTimeout(freeze,3000);
    draw();
    if(kind==='car')return;
    // Settle: weather eases in over a few seconds and the scene builds once.
    setTimeout(()=>{ready=true;draw()},5000);
  }

  // Holds people and cars where they are (view=car always; any view with &freeze), so a slow renderer
  // still catches a scene as it was set up.
  function freeze(at){
    if(typeof neighborhoodTime!=='function'||neighborhoodTime.frozen)return;
    if(!(at>=0))at=neighborhoodTime();
    const still=()=>at;still.frozen=true;
    neighborhoodTime=still;
  }
  // Hover beside a highway vehicle of the regional traffic, with the clock held so it stays in frame.
  function meetRegion(started,args){
    const region=typeof gpuCache!=='undefined'&&gpuCache?.region;
    if(!region){
      if(Date.now()-started<60000)setTimeout(()=>meetRegion(started,args),500);
      else{errors.push('check: regional traffic never built');ready=true}
      return;
    }
    freeze();
    if(args[0]==='signal'){
      const [w,n,e,s]=community.extent,list=region.signals().map(h=>({...h,d:Math.hypot(h.x-(w+e)/2,h.y-(n+s)/2)}))
        .sort((a,b)=>a.d-b.d);
      // region:signal:queue picks the approach with the longest queue.
      const at=args[1]==='queue'?list.reduce((a,b)=>b.queue>a.queue?b:a,list[0]):list[parseInt(args[1])||0];
      if(!at){errors.push('check: no traffic signal found');ready=true;return}
      // Looking along the approach at the light, from over the queue.
      Object.assign(camera,{x:at.x-Math.sin(at.yaw)*55,y:at.y-Math.cos(at.yaw)*55,distance:170,azimuth:at.yaw,pitch:.36});
      const d=camera.distance*Math.cos(camera.pitch),ground=layers.terrain?(routeLook.detail?routeElevation:neighborhoodTerrain):flatTerrain;
      camera.z=(surroundingsBuilt?.surface||ground)(camera.x,camera.y)-ground(camera.x-d*Math.sin(camera.azimuth),camera.y-d*Math.cos(camera.azimuth));
      draw();setTimeout(()=>{ready=true;draw()},4000);
      return;
    }
    const truck=args[0]==='truck',walker=args[0]==='walker',want=parseInt(args.at(-1))||0,time=neighborhoodTime();
    // The n-th nearest to the neighborhood, so the scene is the same each run and close to home.
    const [w,n,e,s]=community.extent,list=[];
    for(let i=0;i<(walker?region.walkers:region.size);i++){
      const at=region.locate(i,time,walker);
      if((walker||at.group===0&&at.truck===truck)&&at.shown)list.push({...at,d:Math.hypot(at.x-(w+e)/2,at.y-(n+s)/2)});
    }
    const found=list.sort((a,b)=>a.d-b.d)[want];
    if(!found){errors.push('check: no regional vehicle found');ready=true;return}
    Object.assign(camera,{x:found.x,y:found.y,distance:walker?24:62,azimuth:found.yaw+2.3,pitch:walker?.2:.32});
    // The camera's height is taken from the neighborhood terrain under it; out here the ground is the backdrop's.
    const d=camera.distance*Math.cos(camera.pitch);
    const ground=layers.terrain?(routeLook.detail?routeElevation:neighborhoodTerrain):flatTerrain;
    camera.z=found.z-ground(found.x-d*Math.sin(camera.azimuth),found.y-d*Math.cos(camera.azimuth));
    draw();
    setTimeout(()=>{ready=true;draw()},4000);
  }
  // Stand beside the road some way ahead of a moving car, looking back at it.
  function meetCar(started){
    const list=typeof neighborhoodWorld!=='undefined'&&neighborhoodWorld?.cars||[];
    const car=list.find(c=>c.kind==='car'&&c.active&&!c.hidden&&Math.abs(c.v)>4&&(c.mode==='lane'||!c.home));
    if(!car){
      if(Date.now()-started<40000)setTimeout(()=>meetCar(started),400);
      else{errors.push('check: no moving car found');ready=true}
      return;
    }
    freeze();
    const fx=Math.sin(car.yaw),fy=Math.cos(car.yaw),ahead=80,side=31;
    const point=[car.x+fx*ahead-fy*side,car.y+fy*ahead+fx*side];
    walkView.point=point;walkView.ground=walkFloor(point);walkView.air=null;
    walkView.yaw=Math.atan2(car.x-point[0],car.y-point[1]);walkView.pitch=-.02;
    draw();
    setTimeout(()=>{ready=true;draw()},2600);
  }

  // Stand a few feet in front of a neighbor, facing them, and start talking.
  function meetNeighbor(persona,started){
    const actor=liveActivity(neighborhoodTime(),layers).find(a=>{
      const p=Neighbors.personaOf(a);return p&&(!persona||p.id===persona);
    });
    if(!actor){
      if(Date.now()-started<40000)setTimeout(()=>meetNeighbor(persona,started),400);
      else{errors.push('check: no neighbor '+(persona||'')+' in view');ready=true}
      return;
    }
    freeze();
    const fx=Math.sin(actor.yaw),fy=Math.cos(actor.yaw),point=[actor.x+fx*12,actor.y+fy*12];
    walkView.point=point;walkView.ground=walkFloor(point);walkView.air=null;
    walkView.yaw=Math.atan2(actor.x-point[0],actor.y-point[1]);walkView.pitch=-.06;
    if(!Neighbors.open(actor))errors.push('check: could not talk to '+actor.group);
    draw();
    setTimeout(()=>{ready=true;draw()},3500);
  }
  // The badge.
  let badge=null;
  function paint(){
    hookRenderer();
    const now=performance.now();
    if(now-lastCount>=1000){fps=Math.round(frames*1000/(now-lastCount));frames=0;lastCount=now}
    if(!badge)return;
    const s=stats(),ok=s.renderer==='WebGL'&&!s.errors&&!s.shaderErrors;
    const row=(k,v)=>'<div><span>'+k+'</span><b>'+v+'</b></div>';
    badge.className=ok?'ok':'bad';
    badge.innerHTML='<strong>'+(ok?'✓ Check: OK':'⚠ Check: problem')+(ready?'':' · settling')+'</strong>'+
      row('Renderer',s.renderer+(s.graphics?' · '+s.graphics:''))+
      row('Frames/s',s.fps)+
      (s.fov?row('FOV h×v',s.fov.h+'°×'+s.fov.v+'° ('+s.fov.pref+')'):'')+
      row('Time',WorldEnv.clockText(s.hour??hour)+' · '+s.weather+(s.night!==undefined?' · night '+s.night:''))+
      row('Windows lit',(s.windowsLit??'–')+' of '+(s.windows??'–')+' homes’ panes')+
      row('Cars with lights',s.carsLit??'–')+
      row('Spotlights on',(s.spotlights??'–')+' of '+(s.spotlightSlots??'–'))+
      row('Beams · haze · spills',[s.beams,s.haze,s.spills].map(v=>v??'–').join(' · '))+
      row('Streetlamps lit',s.streetlamps??'–')+
      row('Porch / garage lights',s.fixturesLit??'–')+
      row('Regional traffic',s.regionBuilt!==undefined?s.regionVehicles+' vehicles · '+s.regionWalkers+' people':'–')+
      row('Signals · simulated · waiting',s.regionSignals!==undefined?s.regionSignals+' · '+s.regionSimulated+' · '+s.regionQueued:'–')+
      (s.interior?.active?row('Interior',s.interior.level+' · '+(s.interior.room||'–')+' · '+Math.round(s.interior.triangles/1000)+'k tris'):'')+
      (s.clubhouse?.active?row('Clubhouse',(s.clubhouse.area||'–')+' · '+Math.round(s.clubhouse.triangles/1000)+'k tris'):'')+
      row('Errors',s.errors+' page · '+s.shaderErrors+' shader')+
      (errors.length||shaderErrors.length?'<p>'+[...shaderErrors,...errors].slice(-2).map(e=>e.replace(/[<&]/g,c=>c==='<'?'&lt;':'&amp;')).join('<br>')+'</p>':'');
  }
  function start(){
    if(q.get('badge')!=='0'){
      const style=document.createElement('style');
      style.textContent='#ohCheck{position:fixed;top:8px;right:8px;z-index:9999;pointer-events:none;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;'+
        'background:rgba(12,18,24,.86);color:#e8eee9;padding:8px 10px;border-radius:8px;min-width:250px;max-width:380px;border:2px solid #5a6}'+
        '#ohCheck.bad{border-color:#d55}#ohCheck strong{display:block;margin-bottom:4px;font-size:12px}'+
        '#ohCheck div{display:flex;justify-content:space-between;gap:12px}#ohCheck span{opacity:.7}#ohCheck p{margin:6px 0 0;color:#f9b;white-space:pre-wrap;word-break:break-word}';
      document.head.append(style);
      badge=document.createElement('div');badge.id='ohCheck';badge.setAttribute('aria-hidden','true');document.body.append(badge);
    }
    setTimeout(setup,600);
    setInterval(paint,500);
  }
  window.OHCheck={get ready(){return ready&&setupDone},errors,shaderErrors,stats};
  if(document.readyState==='complete')start();else addEventListener('load',start);
})();
