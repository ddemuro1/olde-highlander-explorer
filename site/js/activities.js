/* Olde Highlander Explorer: activities.js. Loaded in order by index.html; classic script sharing global scope. */
// Mini golf lives in minigolf.js; the slide ride rules and looks in slide-ride.js and slide-scene.js.
let activeActivity=null,activityFrame=0,hillRide=null;
const activityNames={rally:'Pickleball',table:'Table tennis',putting:'Mini golf',slide:'Blue slide ride'};
const activitySaveKey='fieldplan-activity-bests-v1';
const savedActivityBests=readActivityBests();
function readActivityBests(){
  try{
    const data=JSON.parse(localStorage.getItem(activitySaveKey));
    return {rally:Number.isInteger(data?.rally)&&data.rally>0?data.rally:0,
      putting:Number.isInteger(data?.putting)&&data.putting>=3?data.putting:0,
      // The nine-hole best is separate from the old three-hole one, which stays saved.
      ...(Number.isInteger(data?.golf9)&&data.golf9>=9?{golf9:data.golf9}:{})};
  }catch{return {rally:0,putting:0};}
}
function activityBest(kind,value){
  const old=savedActivityBests[kind];
  if(!value||(kind==='rally'?value<=old:old&&value>=old))return;
  savedActivityBests[kind]=value;
  write(activitySaveKey,savedActivityBests);
}
// ---- Neighborhood passport (data rules are in passport.js; saved as fieldplan-passport-v1) ----
let passportData=null;
function readSlideBestLap(){const data=read('fieldplan-slide-best-v1',null);return Number.isInteger(data?.lap)&&data.lap>0?data.lap:0;}
function passport(){
  if(passportData)return passportData;
  const saved=read(Passport.key,null);
  passportData=Passport.migrate(saved,{rally:savedActivityBests.rally,golf9:savedActivityBests.golf9,slide:readSlideBestLap()});
  if(!saved)write(Passport.key,passportData);
  return passportData;
}
function passportDay(){return Passport.dateKey();}
function passportStampNames(ids){return ids.map(id=>Passport.stamps.find(s=>s[0]===id)[1]);}
function passportNote(gained,dailyDone){
  const lines=[];
  if(dailyDone)lines.push('Daily challenge done!');
  if(gained.length)lines.push('New stamp: '+passportStampNames(gained).join(', '));
  if(lines.length&&typeof gameToast==='function')gameToast(lines.join(' · '));
}
function passportResult(kind,value,extras){
  const data=passport(),before=JSON.stringify(data);
  const result=Passport.record(data,kind,value,passportDay(),extras);
  if(JSON.stringify(data)!==before)write(Passport.key,data);
  passportNote(result.gained,result.dailyDone);
  return result;
}
function passportCollect(tokens,golden){
  const data=passport(),gained=Passport.collect(data,{tokens,golden},passportDay());
  write(Passport.key,data);
  passportNote(gained,false);
}
function passportPlayed(kind){
  const id=kind==='putting'?'golf9':kind;
  const data=passport();Passport.played(data,id);write(Passport.key,data);
}
const passportKind={rally:'rally',putting:'golf9',slide:'slide'};
function copyPassportText(text){
  const done=ok=>{$('passportCopyNote').textContent=ok?'Copied. Paste it anywhere.':'Select the text above and copy it.';};
  if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(()=>done(true),()=>done(false));return;}
  const box=$('passportShare');box.focus();box.select();
  try{done(document.execCommand('copy'));}catch{done(false);}
}
function passportMenu(){
  if(document.pointerLockElement===C)document.exitPointerLock();
  const data=passport(),day=passportDay(),t=Passport.today(data,day),text=Passport.shareText(data,day);
  const esc=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const bests=Passport.kinds.map(kind=>'<li><span>'+Passport.names[kind]+'</span><strong>'+
    (data.bests[kind]?data.bests[kind]+Passport.unit[kind]:'—')+'</strong></li>').join('');
  const stamps=Passport.stamps.map(([id,name,how])=>'<li class="'+(data.stamps[id]?'earned':'')+'" title="'+esc(how)+'"><strong>'+
    (data.stamps[id]?'★ ':'')+esc(name)+'</strong><small>'+esc(how)+'</small></li>').join('');
  modal('<div class="game-modal passport"><h2>Neighborhood passport</h2>'+
    '<div class="passport-daily'+(t.done?' done':'')+'"><small>Today\'s challenge'+(t.streak?' · '+t.streak+'-day streak':'')+'</small>'+
    '<strong>'+t.name+(t.done?' ✓':'')+'</strong><span>'+t.goal+'</span>'+
    (t.score?'<span>Today\'s best: '+t.score+Passport.unit[t.kind]+'</span>':'')+
    '<button id="passportPlay" class="primary">'+(t.done?'Play again':'Play today\'s challenge')+'</button></div>'+
    '<h3>Best results</h3><ul class="passport-bests">'+bests+'</ul>'+
    '<p class="passport-count">Thistle tokens collected: <strong>'+data.tokens+'</strong> · golden: <strong>'+data.golden+'</strong></p>'+
    '<h3>Stamps</h3><ul class="passport-stamps">'+stamps+'</ul>'+
    '<h3>Share</h3><textarea id="passportShare" readonly rows="5" aria-label="Shareable result">'+esc(text)+'</textarea>'+
    '<div class="game-tools">'+btn('passportCopy','Copy result')+(navigator.share?btn('passportSend','Share…'):'')+btn('activityBack','Back')+'</div>'+
    '<p id="passportCopyNote" class="passport-note" role="status"></p></div>');
  $('modal').onclick=null;
  $('passportPlay').onclick=()=>startActivity(Object.keys(passportKind).find(k=>passportKind[k]===t.kind),true);
  $('passportCopy').onclick=()=>copyPassportText(text);
  if($('passportSend'))$('passportSend').onclick=()=>navigator.share({title:'Neighborhood passport',text}).catch(()=>{});
  $('activityBack').onclick=activityMenu;
}
let activityAnchors;
function playSpots(){
  if(activityAnchors)return activityAnchors;
  const courts=amenityModel.courts;
  const court=mid(centerOf(courts[0]),centerOf(courts[1]));
  const golf=MiniGolf.holes[0].tee;
  const lane=social.slides[1];
  return activityAnchors={
    rally:{point:court,look:mid(courts[0][0],courts[1][1]),range:33,layer:'amenities'},
    putting:{point:golf,look:MiniGolf.holes[0].cup,range:30,layer:'social'},
    slide:{point:lane[0],look:lane[1],range:31,layer:'social'}
  };
}
function nearbyActivities(point){
  return Object.entries(playSpots()).flatMap(([kind,spot])=>{
    if(!layers[spot.layer])return [];
    const distance=dist(point,spot.point);
    return distance<=spot.range?[{type:'activity',kind,label:activityNames[kind],distance}]:[];
  });
}
function activityMenu(){
  if(document.pointerLockElement===C)document.exitPointerLock();
  const daily=Passport.today(passport(),passportDay());
  modal('<div class="game-modal"><h2>Play</h2><button id="passportOpen" class="passport-open"><small>Today\'s challenge'+(daily.done?' · done ✓':'')+
    '</small><strong>'+daily.name+'</strong><span>Open your neighborhood passport</span></button><div class="play-list">'+
    [['rally','Clubhouse courts','Play a singles match or practice drives, dinks, lobs, and slices.'],
      ['table','Lot 251 basement','Rally at the ping pong table with four spins. Answer a spin with the same one.'],
      ['putting','The Social hillside · Planned','Play nine holes in 3D on the course planned beside the slides.'],
      ['slide','The Social hillside · Planned','Ride the blue slides, jump between lanes, grab thistle tokens and take the carpet back up.']]
      .map(([kind,location,description])=>'<button data-activity="'+kind+'"><small>'+location+'</small><strong>'+
        activityNames[kind]+'</strong><span>'+description+'</span></button>').join('')+
    '</div><div class="game-tools">'+btn('activityBack','Back to menu')+'</div></div>');
  $('activityBack').onclick=gameMenu;
  $('passportOpen').onclick=passportMenu;
  $('modal').onclick=event=>{
    const kind=event.target.closest('[data-activity]')?.dataset.activity;
    if(kind)startActivity(kind,true);
  };
}
// Table tennis is played in the Lot 251 basement: go there, give it a table if it has none ("As built"), and open the match.
function startTableTennis(){
  if($('graphics').value==='classic'||gpuFailed){
    $('dialog').close();
    gameToast('Table tennis needs 3D graphics. Pick Light or higher under Graphics.');
    return;
  }
  stopActivity();
  $('dialog').close();
  if(!walkView.active||game.screen!=='explore')gameView('explore');
  if(walkView.mode==='bike')gameParkBike();
  game.seat=null;
  clearWalkInput();
  if(!layers.house){layers.house=true;walkView.layerSignature=null;}
  if(BasementDesign.mode()==='asbuilt')BasementDesign.setDesign(BasementDesign.config.defaultMode);
  HouseInterior.goTo('basement-pingpong');gameHud();
  // The house is built by the first frame that shows it, which can take a moment on a slow device.
  const since=performance.now(),from=[...walkView.point];
  (function tryOpen(){
    if(game.screen!=='explore'||$('dialog').open||dist(walkView.point,from)>3||TableTennisGame.open())return;
    if(performance.now()-since>12000){gameToast('The match could not open. Walk up to the table and press F.');return;}
    draw();setTimeout(tryOpen,120);
  })();
}
function startActivity(kind,travel=false){
  if(kind==='table'){startTableTennis();return;}
  const spot=playSpots()[kind];
  if(!spot)return;
  passportPlayed(kind);
  if(!layers[spot.layer]){
    layers[spot.layer]=true;
    walkView.layerSignature=null;
  }
  if(travel){
    if(!walkView.active||game.screen!=='explore')gameView('explore');
    if(walkView.mode==='bike')gameParkBike();
    game.seat=null;
    clearWalkInput();
    const point=canWalkTo(spot.point)?spot.point:walkView.point;
    gameApplyPose({point,yaw:gameAngle(point,spot.look),pitch:.13,mode:'walk',seat:null});
  }
  if(kind==='slide'){beginHillRide();return;}
  stopActivity();
  clearWalkInput();
  if(kind==='rally'){startPickleball();return;}
  golfStart();
}
function stopActivity(){
  closePickleball?.();
  if(!activeActivity)return;
  clearTimeout(activityFrame);
  activeActivity=null;
  $('dialog').classList.remove('activity-dialog');
}
function activitySound(name,level,pan,nearness){
  if(explorerAudio.isEnabled())explorerAudio.effect(name,level,pan,nearness);
}
const slideSaveKey='fieldplan-slide-best-v1';
function readSlideBest(){
  const data=read(slideSaveKey,null);
  return {lap:Number.isInteger(data?.lap)&&data.lap>0?data.lap:0};
}
// The slide ride: lap after lap until the rider stops. Rules are in slide-ride.js, looks in slide-scene.js.
function beginHillRide(){
  if(hillRide)return;
  if(document.pointerLockElement===C)document.exitPointerLock();
  $('dialog').close();
  clearWalkInput();
  const world=SlideScene.world();
  if(reducedMotion.matches){
    const end=world.point(1,world.length);
    gameApplyPose({point:[end.x,end.y],yaw:end.yaw,pitch:.12,mode:'walk',seat:null});
    gameToast('At the bottom of the blue slide.');
    return;
  }
  const session={engine:SlideRide.engine({length:world.length}),origin:gamePose(),frame:null,last:null,carry:0,
    look:{yaw:0,pitch:0},bursts:[],best:readSlideBest().lap,flash:0,phase:null};
  session.pose=SlideScene.pose(session);
  session.heading=session.pose.yaw;session.pitch=.18;
  hillRide=session;
  $('mapwrap').classList.add('slide-riding');
  $('slideHud').hidden=false;
  $('gameFeedback').hidden=true;
  activitySound('slide');
  // Closing a dialog hands focus back to its opener, so take it for the ride afterwards.
  setTimeout(()=>{if(hillRide===session)C.focus({preventScroll:true});});
  renderSlideHud();gameHud();
  session.frame=requestAnimationFrame(runHillRide);
}
function runHillRide(now){
  const session=hillRide;
  if(!session)return;
  session.frame=requestAnimationFrame(runHillRide);
  if(document.hidden||$('dialog').open){session.last=null;return;}
  const seconds=session.last===null?0:Math.min(.05,Math.max(0,(now-session.last)/1000));
  session.last=now;
  advanceHillRide(seconds);
}
function advanceHillRide(seconds){
  const session=hillRide,{engine}=session,state=engine.state;
  for(session.carry+=seconds;session.carry>=1/120;session.carry-=1/120)engine.tick(1/120);
  const here=session.pose=SlideScene.pose(session);
  for(const event of state.events.splice(0))slideEvent(event);
  const turn=Math.atan2(Math.sin(here.yaw-session.heading),Math.cos(here.yaw-session.heading));
  session.heading+=turn*Math.min(1,seconds*(state.phase==='lift'?4.5:9));
  // Positive pitch looks down: follow the slope of the slide ahead.
  const slope=state.phase==='lift'?.1+Math.max(-.3,Math.min(.2,here.grade*.6)):
    .17+Math.min(.36,Math.max(0,here.grade)*.55);
  session.pitch+=(slope-session.pitch)*Math.min(1,seconds*4);
  session.flash=Math.max(0,session.flash-seconds);
  const shake=state.stumble?Math.sin(state.stumble*47)*state.stumble*.16:0;
  walkView.point=[here.x,here.y];walkView.air=null;
  walkView.yaw=session.heading+session.look.yaw;
  walkView.pitch=Math.max(-1.2,Math.min(1.2,session.pitch+session.look.pitch));
  walkView.ground=here.floor;walkView.height=SlideScene.eyeHeight+state.height+shake;
  renderSlideHud();
  draw3D(true);
}
function slideEvent(event){
  const session=hillRide,{state}=session.engine,here=session.pose;
  const burst=(color,amount,power,forward=2,up=1.4)=>session.bursts.push({color,amount,power,
    position:[here.x+Math.sin(here.yaw)*forward,here.floor+state.height+up,here.y+Math.cos(here.yaw)*forward]});
  if(event.type==='token'){
    activitySound('clink');
    passportCollect(1,event.coin.golden?1:0);
    burst(event.coin.golden?[1,.82,.25]:[.86,.66,1],event.coin.golden?34:12,event.coin.golden?7:4,3.5);
  }else if(event.type==='bump'){
    activitySound('boing');session.flash=.45;burst([.9,.97,1],45,8,6,.6);
  }else if(event.type==='finish'){
    activitySound('splash');burst([.82,.95,1],110,11,7,.2);
    if(event.tokens>session.best){session.best=event.tokens;write(slideSaveKey,{lap:event.tokens});}
    passportResult('slide',event.tokens);
  }else if(event.type==='lap'){
    activitySound('slide');session.look={yaw:0,pitch:0};
  }
}
function renderSlideHud(){
  const session=hillRide,{state}=session.engine,length=SlideScene.world().length;
  const lift=state.phase==='lift';
  gameText('slideTokens',String(state.tokens));
  gameText('slideLap','Lap '+state.lap+(session.best?' · Best lap '+session.best:''));
  gameText('slideMessage',state.message);
  $('slideBar').style.width=Math.round(100*(lift?state.lift:state.s/length))+'%';
  $('slideHud').classList.toggle('lifting',lift);
  $('slideLeft').hidden=$('slideHop').hidden=$('slideRight').hidden=lift;
  $('slideSkip').hidden=!lift;
  $('slideLeft').disabled=state.phase!=='down'||state.lane===0;
  $('slideRight').disabled=state.phase!=='down'||state.lane===SlideRide.lanes-1;
  $('slideHop').disabled=state.phase!=='down';
  $('slideFace').hidden=Math.abs(session.look.yaw)<.3&&Math.abs(session.look.pitch)<.3;
  const rush=state.phase==='down'?Math.max(0,Math.min(1,(state.speed-15)/13)):0;
  $('slideRush').style.opacity=(rush*.7*Math.max(0,1-Math.abs(session.look.yaw))).toFixed(2);
  $('slideFlash').style.opacity=session.flash.toFixed(2);
}
// Drag or mouse look while riding: the view turns freely and the slide keeps steering itself.
function lookHillRide(dx,dy){
  const {look,pitch}=hillRide;
  look.yaw=Math.atan2(Math.sin(look.yaw-dx*.0042),Math.cos(look.yaw-dx*.0042));
  look.pitch=Math.max(-1.2-pitch,Math.min(1.2-pitch,look.pitch+dy*.0042));
}
function hillRideAction(name){
  if(!hillRide)return;
  const {engine}=hillRide;
  if(name==='left')engine.move(-1);
  else if(name==='right')engine.move(1);
  else if(name==='hop')engine.hop();
  else if(name==='skip')engine.skip();
  else if(name==='face')hillRide.look={yaw:0,pitch:0};
  else if(name==='stop'){finishHillRide();return;}
  C.focus({preventScroll:true});
}
function finishHillRide(){
  if(!hillRide)return;
  const ride=hillRide,{state}=ride.engine;
  cancelAnimationFrame(ride.frame);
  hillRide=null;
  $('mapwrap').classList.remove('slide-riding');
  $('slideHud').hidden=true;
  walkView.height=standingEye;
  // Stopping before the first splash puts the rider back where they started.
  if(!state.lapsDone){gameApplyPose(ride.origin);return;}
  const world=SlideScene.world(),end=world.point(1,world.length+SlideRide.runoutFeet+5);
  const landing=[end.x,end.y];
  gameApplyPose({point:canWalkTo(landing)?landing:ride.origin.point,yaw:end.yaw,pitch:0,mode:'walk',seat:null});
  gameToast(state.tokens+' thistle token'+(state.tokens===1?'':'s')+' in '+state.lapsDone+' lap'+(state.lapsDone===1?'':'s')+'.');
  requestWalkFrame();
}

for(const [id,name] of [['slideLeft','left'],['slideRight','right'],['slideHop','hop'],['slideSkip','skip'],['slideFace','face'],['slideStop','stop']])
  document.addEventListener('DOMContentLoaded',()=>{
    // Act on press for quick jumps; keyboard activation arrives as a click with no pointer.
    const press=name!=='stop'&&name!=='skip';
    $(id).onpointerdown=event=>{event.preventDefault();if(press&&event.button===0)hillRideAction(name);};
    $(id).onclick=event=>{if(!press||event.detail===0)hillRideAction(name);};
  });
document.addEventListener('keydown',event=>{
  if(!hillRide||$('dialog').open||event.metaKey||event.ctrlKey||event.altKey)return;
  const key=event.key.toLowerCase();
  if((key===' '||key==='enter')&&event.target.tagName==='BUTTON'&&event.target.closest('#slideHud'))return;
  const action={a:'left',arrowleft:'left',d:'right',arrowright:'right',w:'hop',arrowup:'hop',' ':'hop',
    c:'face',enter:'skip',escape:'stop',e:'stop'}[key];
  if(!action&&!walkKeys.has(key))return;
  event.preventDefault();event.stopPropagation();
  if(action&&!event.repeat)hillRideAction(action);
},true);
