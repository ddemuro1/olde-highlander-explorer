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
                             car: on foot at the roadside, facing a car that is driving toward you;
                             house:<spot> inside Lot 251's house (foyer, greatroom, kitchen, dinette, bedroom, bath,
                             closet, laundry, flex, study, garage, stairs, landing, stairtop), or
                             house:x,y,lookX,lookY[,pitch] in plan feet (house-interior.js; pitch > 0 looks down)
     &interior               run the interior test: walk the house from the front porch on a 0.25 ft grid with the
                             app's own collision and floor rules; every room and unlocked door must be reached, the
                             floor must never jump, and the stairs must reach the top landing (fails the check if not)
     &yaw=90                 on foot: compass heading to face, degrees (0 north, 90 east)
     &graphics=high          balanced | high | light | classic
     &freeze                 hold people and cars still a few seconds in (view=car always does)
     &t=120                  pin the neighborhood clock (seconds of activity) from the start, so people
                             and cars stand in the same places every run (for screenshot comparisons)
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
    return {ready,renderer:renderer(),graphics:document.getElementById('graphics')?.value,fps,
      screen:typeof game!=='undefined'?game.screen:null,view,weather:WorldEnv.get().weather,...env,
      ...(typeof HouseInterior!=='undefined'&&view.startsWith('house')?{house:HouseInterior.state().place,houseLevel:+HouseInterior.level().toFixed(2)}:{}),
      ...(interior?{interior}:{}),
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
      if(kind==='house'){
        gameView('explore');
        houseView(target||'foyer');
        setupDone=true;draw();
        setTimeout(()=>{
          if(q.has('interior'))try{interiorTest()}catch(error){errors.push('interior test: '+String(error?.stack||error).slice(0,400))}
          houseView(target||'foyer');
          setTimeout(()=>{ready=true;draw()},4000);
        },3000);
        return;
      }
      if(kind==='orbit'){
        gameView('map');
        toggle3D(true);
        document.getElementById(target||'orbitNeighborhood')?.click();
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

  // Stand inside Lot 251's house at a named spot (plan feet: from, look at, pitch).
  const spots={
    foyer:[[47.4,41],[47.4,20]],greatroom:[[47,30],[61,17]],kitchen:[[42.5,23],[31,18]],dinette:[[41,10],[33,4]],
    bedroom:[[27.5,4],[16,6]],bath:[[17.5,25.5],[15,16,.3]],closet:[[25.5,24.5],[25.5,15]],laundry:[[24,29],[20,34,.3]],
    flex:[[36,40],[36,48]],study:[[56,46],[56,36]],garage:[[22,52],[5,40]],stairs:[[50.5,28.6],[60,28.6]],
    landing:[[59.5,32],[52,33],[[49.5,28.6],[57.5,28.6],[59.5,30]]],
    stairtop:[[50.3,33.4],[47,18,.35],[[49.5,28.6],[57.5,28.6],[59.5,30],[59.5,33],[56,33],[52,33],[51.4,32.6]]]
  };
  function houseView(name){
    const nums=name.split(',').map(Number);
    const [from,look,climb]=nums.length>=4&&nums.every(Number.isFinite)?[[nums[0],nums[1]],[nums[2],nums[3],nums[4]]]:spots[name]||spots.foyer;
    // up the stairs, the level follows the flights from the floor (the interior keeps the level the visitor is on)
    HouseInterior.setLevel(0);
    if(climb){
      const path=[...climb,from];
      for(let k=1;k<path.length;k++){const [a,b]=[path[k-1],path[k]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.3);
        for(let t=1;t<=n;t++)HouseInterior.setLevel(HouseInterior.levelAt(a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n));}
    }
    const point=HouseInterior.planToWorld(...from),at=HouseInterior.planToWorld(look[0],look[1]);
    walkView.point=point;walkView.ground=walkFloor(point);walkView.air=null;
    walkView.yaw=Math.atan2(at[0]-point[0],at[1]-point[1]);walkView.pitch=look[2]??.02;
    syncWalkCamera();draw();
  }
  // Walks the house from the front porch over a 0.25 ft grid with canWalkTo and walkFloor, tracking the level.
  let interior=null;
  function interiorTest(){
    const H=HouseInterior,D=H.data,datum=H.houseDatum(),s=.25,x0=-6,y0=-6,nx=Math.round(78/s),ny=Math.round(76/s);
    const keep={point:walkView.point,ground:walkView.ground,level:H.level()};
    const top=D.stairs.topLanding.z,upper=z=>z>top-3?1:0;
    const seen=[new Uint8Array(nx*ny),new Uint8Array(nx*ny)],zs=new Float32Array(nx*ny*2);
    const at=(i,j)=>H.planToWorld(x0+i*s,y0+j*s),idx=(i,j)=>j*nx+i;
    const start=[Math.round((47.4-x0)/s),Math.round((52-y0)/s)],queue=[[...start,0]];
    seen[0][idx(...start)]=1;
    const jumps=[];let highest=0;
    while(queue.length){
      const [i,j,z]=queue.pop();
      for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const a=i+di,b=j+dj;if(a<0||b<0||a>=nx||b>=ny)continue;
        H.setLevel(z);
        const pt=at(a,b);walkView.point=pt;
        if(!canWalkTo(pt))continue;
        const zn=walkFloor(pt)-datum,lv=upper(zn);
        if(seen[lv][idx(a,b)])continue;
        if(Math.abs(zn-z)>.75&&D.outline&&H.near(pt))jumps.push([x0+a*s,y0+b*s,+(zn-z).toFixed(2)]);
        seen[lv][idx(a,b)]=1;highest=Math.max(highest,zn);queue.push([a,b,zn]);
      }
    }
    walkView.point=keep.point;walkView.ground=keep.ground;H.setLevel(keep.level);
    const reached=(x,y)=>{const i=Math.round((x-x0)/s),j=Math.round((y-y0)/s);return seen[0][idx(i,j)]||seen[1][idx(i,j)]};
    const area=(name,rects)=>{let free=0,got=0;
      for(const r of rects)for(let x=r[0]+.125;x<r[2];x+=s)for(let y=r[1]+.125;y<r[3];y+=s){
        if(H.planBlocked(x,y,H.levelAt(x,y,0)))continue;free++;if(reached(x,y))got++;}
      const sqft=rects.reduce((t,r)=>t+(r[2]-r[0])*(r[3]-r[1]),0);
      return {name,pct:free?Math.round(100*got/free):100,small:sqft<25};
    };
    const places=[...D.rooms.map(r=>area(r.names.join(' + '),r.rects)),...(D.labels||[]).map(l=>area(l.name,[l.rect]))];
    const doors=D.doors.filter(d=>!d.locked).map(d=>{
      // reached somewhere in the opening (a slider's fixed half is solid)
      let ok=false;
      for(let u=d.a+.25;u<d.b;u+=.25)for(let v=-.5;v<=.5;v+=.25)if(d.orient==='h'?reached(u,d.line+v):reached(d.line+v,u))ok=true;
      return {id:d.id,ok};
    });
    // most of each room must be reached; a room under 25 sq ft (water closet, closets) only has to be entered
    const low=places.filter(p=>p.small?p.pct===0:p.pct<80),shut=doors.filter(d=>!d.ok);
    interior={places:places.length,placesReached:places.length-low.length,low,doors:doors.length,doorsReached:doors.length-shut.length,
      shut:shut.map(d=>d.id),jumps:jumps.length,jumpList:jumps.slice(0,5),highest:+highest.toFixed(2),top};
    if(low.length)errors.push('interior: not reachable on foot: '+low.map(p=>p.name+' '+p.pct+'%').join(', '));
    if(shut.length)errors.push('interior: doors not reached: '+interior.shut.join(', '));
    if(jumps.length)errors.push('interior: floor jumps at '+JSON.stringify(interior.jumpList));
    if(highest<top-.1)errors.push('interior: stairs end at '+interior.highest+' ft, top landing is '+top+' ft');
    return interior;
  }

  // Holds people and cars where they are (view=car always; any view with &freeze), so a slow renderer
  // still catches a scene as it was set up.
  function freeze(at){
    if(typeof neighborhoodTime!=='function'||neighborhoodTime.frozen)return;
    if(!(at>=0))at=neighborhoodTime();
    const still=()=>at;still.frozen=true;
    neighborhoodTime=still;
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
      (s.house!==undefined?row('Inside',(s.house||'–')+' · level '+s.houseLevel+' ft'):'')+
      (interior?row('Interior test',interior.placesReached+'/'+interior.places+' rooms · '+interior.doorsReached+'/'+interior.doors+' doors · top '+interior.highest+' ft'):'')+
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
  window.OHCheck={get ready(){return ready&&setupDone},errors,shaderErrors,stats,interiorTest,houseView};
  if(document.readyState==='complete')start();else addEventListener('load',start);
})();
