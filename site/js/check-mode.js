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
                             kitchen, island, dinette, primary, primaryBath, study, flex, stairs, garage, loft, landing,
                             suite, suiteBath, hallBath, bedroom2, bedroom3, bedroom4, basement, mechanical, basementStair)
     &yaw=90                 on foot: compass heading to face, degrees (0 north, 90 east)
     &graphics=high          balanced | high | light | classic
     &freeze                 hold people and cars still a few seconds in (view=car always does)
     &t=120                  pin the neighborhood clock (seconds of activity) from the start, so people
                             and cars stand in the same places every run (for screenshot comparisons)
     &interior               with view=inside:<spot>: walk the whole house before the screenshot (a flood fill over a
                             1/4 ft grid from the front porch, using the walker's own collision and floor rules on all
                             three floors) and report rooms reached, doors passed and floor jumps; failures count as errors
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
  const yaw=parseFloat(q.get('yaw'));
  const graphics=q.get('graphics');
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
      interior:typeof HouseInterior!=='undefined'?HouseInterior.state():null,reach,
      errors:errors.length,shaderErrors:shaderErrors.length};
  }

  function setup(){
    if(graphics)document.getElementById('graphics').value=graphics;
    if(typeof gpuFailed!=='undefined')gpuFailed=false;
    WorldEnv.set({clock:'fixed',hour,weather},true);
    const pinned=parseFloat(q.get('t'));
    if(pinned>=0)freeze(pinned);
    const [kind,target]=view.split(':');
    try{
      if(document.getElementById('dialog').open)document.getElementById('dialog').close();
      if(kind==='car'){
        gameView('explore');
        meetCar(Date.now());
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
        if(!HouseInterior.goTo(target||'foyer'))errors.push('check: no interior spot '+target);
        if(Number.isFinite(yaw))walkView.yaw=yaw*Math.PI/180;
        setupDone=true;draw();
        setTimeout(()=>{HouseInterior.goTo(target||'foyer');if(Number.isFinite(yaw))walkView.yaw=yaw*Math.PI/180;draw()},1500);
        setTimeout(()=>{if(q.has('interior'))reachTest();ready=true;draw()},6000);
        return;
      }
      if(kind==='orbit'){
        gameView('map');
        toggle3D(true);
        document.getElementById(target||'orbitNeighborhood')?.click();
        const at=(q.get('cam')||'').split(',').map(Number);
        if(at.length===5&&at.every(Number.isFinite))
          Object.assign(camera,{x:at[0],y:at[1],z:0,distance:at[2],azimuth:at[3]*Math.PI/180,pitch:at[4]*Math.PI/180});
      }else{
        gameView('explore');
        if(target&&target!=='home'){
          const start=document.getElementById('walkStart');
          start.value=target;walkSpawn(target);
        }
        if(Number.isFinite(yaw))walkView.yaw=yaw*Math.PI/180;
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

  // &interior: can a walker reach every room and pass every door of the Lot 251 house?
  // Rooms the traced plan closes off completely (no door on the sheet) are reported, not failed.
  const closedInPlan=['Basement - under study'];
  let reach=null;
  function reachTest(){
    const H=HouseInterior,D=H.data,L=H.levels,SECOND=D.secondFloorZ,BZ=L.basement.z,s=.25,x0=-6,y0=-6,nx=312,ny=304;
    // visited cells are kept per 2 ft height band, so flights that overlap in plan (the basement stair runs under
    // the main stair) do not hide each other; coverage is per level
    const band=z=>Math.max(0,Math.min(13,Math.floor((z+12)/2))),lvl=z=>z>SECOND-2.5?2:z<-3?0:1;
    const seen=[...Array(14)].map(()=>new Uint8Array(nx*ny)),lv=[0,1,2].map(()=>new Uint8Array(nx*ny));
    const idx=(i,j)=>j*nx+i,keep={point:walkView.point,ground:walkView.ground,z:H.state().z},t0=performance.now();
    const start=[Math.round((47.5-x0)/s),Math.round((53-y0)/s)],q=[[...start,null]],jumps=[];
    seen[band(0)][idx(...start)]=1;lv[1][idx(...start)]=1;
    try{
      while(q.length){
        const [i,j,z]=q.pop();
        for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const a=i+di,c=j+dj;if(a<0||c<0||a>=nx||c>=ny)continue;
          H.setZ(z);const pt=H.planToWorld(x0+a*s,y0+c*s);walkView.point=pt;if(!canWalkTo(pt))continue;
          walkFloor(pt);const zz=H.state().z,b=band(zz??0);
          if(seen[b][idx(a,c)])continue;seen[b][idx(a,c)]=1;lv[zz==null?1:lvl(zz)][idx(a,c)]=1;
          if(z!=null&&zz!=null&&Math.abs(zz-z)>.75)jumps.push((x0+a*s).toFixed(2)+','+(y0+c*s).toFixed(2));
          q.push([a,c,zz]);
        }
      }
    }finally{walkView.point=keep.point;walkView.ground=keep.ground;H.setZ(keep.z)}
    const got=(l,x,y)=>lv[l][idx(Math.round((x-x0)/s),Math.round((y-y0)/s))];
    const cover=(level,name,rects,l,z)=>{let free=0,n=0;
      for(const r of rects)for(let x=r[0]+.125;x<r[2];x+=s)for(let y=r[1]+.125;y<r[3];y+=s){if(H.planBlocked(x,y,z))continue;free++;if(got(l,x,y))n++}
      return {level,name,pct:free?Math.round(100*n/free):100}};
    const rooms=[...D.rooms.map(r=>cover('main',r.names.join(' + '),r.rects,1,r.floorZ??0)),
      ...L.upper.rooms.map(r=>cover('upper',r.names.join(' + '),r.rects,2,SECOND)),
      ...L.basement.rooms.map(r=>cover('basement',r.names.join(' + '),r.rects,0,BZ))];
    const doors=[...D.doors.map(d=>({...d,l:1})),...L.upper.doors.map(d=>({...d,l:2}))].filter(d=>!d.locked);
    const shut=doors.filter(d=>{for(let u=d.a+.25;u<d.b;u+=.25)for(let v=-.5;v<=.5;v+=.25)if(d.orient==='h'?got(d.l,u,d.line+v):got(d.l,d.line+v,u))return false;return true});
    const closed=rooms.filter(r=>closedInPlan.includes(r.name)),low=rooms.filter(r=>r.pct<60&&!closedInPlan.includes(r.name));
    reach={rooms:rooms.length,low:low.map(r=>r.level+': '+r.name+' '+r.pct+'%'),closed:closed.map(r=>r.name),
      doors:doors.length,shut:shut.map(d=>d.id),jumps:jumps.length,ms:Math.round(performance.now()-t0)};
    for(const r of reach.low)errors.push('interior: room barely reached, '+r);
    for(const id of reach.shut)errors.push('interior: door never passed, '+id);
    if(jumps.length)errors.push('interior: floor height jumps at '+jumps.slice(0,4).join(' '));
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
      (reach?row('Walk test',(reach.rooms-reach.low.length-reach.closed.length)+' of '+reach.rooms+' rooms · '+(reach.doors-reach.shut.length)+' of '+reach.doors+' doors · '+reach.jumps+' jumps')+
        (reach.closed.length?row('Closed in plan',reach.closed.join(', ')):''):'')+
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
