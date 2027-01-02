/* Game controls use the Explorer's mapped geometry and its existing yard save. */
const game={screen:'welcome',bike:null,seat:null,pose:null,feedback:0,greeting:null,map3D:true,mapFrame:null};
const gameCatalog=['Patio','Dining table','Fire circle','Hot tub','Pergola','Playset','Playhouse','Trampoline',
  'Tree','Hedge','Raised bed','Fence','Lounge chair','Soccer goal','Pickleball court','Shed'];
const gameSymbols={
  walk:'<path d="M13 4h.01M9 21l3-7 3 2 2 5M7 12l3-4 4 1 2 3h4M10 8l2 6"/><circle cx="13" cy="4" r="1.5"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/>',
  yard:'<path d="M12 21v-8m0 3C6 16 4 13 4 8c5 0 8 3 8 8Zm0-2c0-5 3-8 8-8 0 5-3 8-8 8Z"/>',
  games:'<path d="M7 7h10a4 4 0 0 1 4 4l.8 4a2.5 2.5 0 0 1-4.1 2.3L15 15H9l-2.7 2.3A2.5 2.5 0 0 1 2.2 15l.8-4a4 4 0 0 1 4-4Zm0 3v4m-2-2h4m7 0h.01m3 1h.01"/>',
  sound:'<path d="M3 9v6h4l5 4V5L7 9Zm13 0a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11"/>',
  menu:'<path d="M5 7h14M5 12h14M5 17h14"/>',
  search:'<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5m0 13V21m9-9h-2.5m-13 0H3m15.4-6.4-1.8 1.8M7.4 16.6l-1.8 1.8m12.8 0-1.8-1.8M7.4 7.4 5.6 5.6"/>',
  full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  help:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8m0 3h.01"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5m0-9h.01"/>',
  plan:'<path d="M4 4h16v16H4zm0 6h7v10m0-6h9"/>',
  home:'<path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z"/>',
  bike:'<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="m6 16 4-7h5l3 7m-8-7-1.5-3H7m5 10 3-7"/>'
};
function gameIcon(icon){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+gameSymbols[icon]+'</svg>';
}
function gameAngle(a,b){return Math.atan2(b[0]-a[0],b[1]-a[1]);}
let gameHomeAnchor,gameSeatAnchors;
function gameHome(){
  if(gameHomeAnchor)return gameHomeAnchor;
  const paving=frontPaving3D();
  return gameHomeAnchor={point:mid(mid(paving.driveway[2],paving.driveway[3]),mid(paving.driveway[5],paving.driveway[6])),yaw:Math.PI/2};
}
function gameSpots(){
  if(gameSeatAnchors)return gameSeatAnchors;
  const pond=community.water.find(w=>w.name==='Pond').outline;
  const path=communityGreenway[1].path,trail=path[3],toward=centerOf(pond);
  const yaw=gameAngle(trail,toward);
  const pondSeat=[trail[0]+3.55*Math.sin(yaw),trail[1]+3.55*Math.cos(yaw)];
  return gameSeatAnchors=[
    {name:'Clubhouse bench',point:amenityModel.world(26.8,54.9),stand:amenityModel.world(26.8,52.8),look:amenityModel.world(27,47)},
    {name:'Pond bench',point:pondSeat,stand:trail,look:toward,model:true}
  ];
}
const gamePlaces=[
  ['home','Home',''],
  ['outlot','Backyard trail',''],
  ['clubhouse','The clubhouse',''],
  ['clubhouseRear','Clubhouse terrace',''],
  ['pondTrail','Pond trail',''],
  ['social','The Social','Planned']
];
function gameText(id,value){const el=$(id);if(el&&el.textContent!==value)el.textContent=value;}
function gameToast(message){
  game.feedback=performance.now()+3600;
  const el=$('gameFeedback');el.textContent=message;el.hidden=false;
}
function gamePlaceName(point){
  if(dist(point,gameHome().point)<100)return 'Lot 251 · Home';
  if(point[0]>-330&&point[0]<230&&point[1]<26&&point[1]>-90)return 'Backyard trail';
  if(dist(point,amenities.center)<205)return 'Clubhouse grounds';
  if(dist(point,gameSpots()[1].point)<315)return 'Pond trail';
  if(dist(point,social.hillCenter)<390)return 'The hillside';
  if(dist(point,social.center)<425)return 'The Social';
  return 'Olde Highlander';
}
function gamePose(){
  return {point:[...walkView.point],yaw:walkView.yaw,pitch:walkView.pitch,mode:walkView.mode,seat:game.seat};
}
function gameApplyPose(pose){
  gameSetTravel(pose.mode);
  walkView.point=[...pose.point];walkView.yaw=pose.yaw;walkView.pitch=pose.pitch;
  game.seat=pose.seat;walkView.ground=walkFloor(walkView.point);
  if(game.seat)walkView.height=game.seat.eye??3.85;
  audioViewChanged();gameHud();draw();
}
function gameSetTravel(value){
  if(walkView.mode===value)return;
  $('walkTravel').value=value;
  $('walkTravel').onchange();
}
function gameParkBike(){
  const {point,yaw}=walkView;
  game.bike={point:[...point],yaw};
  const candidates=[1,-1].map(side=>[point[0]+Math.cos(yaw)*2.3*side,point[1]-Math.sin(yaw)*2.3*side]);
  walkView.point=candidates.find(canWalkTo)||[...point];
  gameSetTravel('walk');
}
function gameToggleBike(){
  if(!walkView.active)return;
  if(walkView.mode==='bike'){
    if(walkView.speed>6){gameToast('Slow down to park your bike.');return;}
    gameParkBike();gameToast('Bike parked here.');
  }else if(game.bike&&dist(walkView.point,game.bike.point)<8){
    walkView.point=[...game.bike.point];walkView.yaw=game.bike.yaw;
    game.bike=null;gameSetTravel('bike');gameToast('You’re on the bike.');
  }else return;
  walkView.ground=walkFloor(walkView.point);gameHud();draw();
}
function gameGoTo(place){
  if(!walkView.active)gameView('explore');
  if(walkView.mode==='bike')gameParkBike();
  game.seat=null;clearWalkInput();
  $('walkStart').value=place;
  walkSpawn(place);C.focus({preventScroll:true});gameHud();
}
function gameFindBike(){
  if(walkView.mode==='bike'&&walkView.active||!game.bike){gameToast('You’re riding your bike.');return;}
  gameView('map');
  toggle3D(true,false);trailWalk3D=false;
  Object.assign(camera,{x:game.bike.point[0],y:game.bike.point[1],z:0,distance:140,pitch:.9});
  fitMode=false;gameSetChrome();draw();
}
let welcomeFrameSize='';
// The intro scene circles slowly over the clubhouse, pond, hill and The Social.
const welcomeOrbit={azimuth:-2.19,frame:null,last:0,drawn:0};
function gameWelcomeCamera(reset=false){
  if(!W||!H)return;
  const key=W+'x'+H;
  if(!reset&&key===welcomeFrameSize)return;
  welcomeFrameSize=key;
  const pitch=.62,focal=cameraFocal(),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const focusX=430,focusY=1080,radius=820;
  // Fit a circle around the core at every heading, so the orbit never crops it.
  let distance=0;
  for(let i=0;i<16;i++){
    const angle=i*Math.PI/8,dx=Math.cos(angle)*radius,dy=Math.sin(angle)*radius;
    for(const azimuth of [0,Math.PI/4,Math.PI/2,Math.PI*3/4]){
      const sin=Math.sin(azimuth),cos=Math.cos(azimuth),f=dx*sin+dy*cos;
      const across=dy*sin-dx*cos,up=f*sp;
      distance=Math.max(distance,Math.max(Math.abs(across)*focal/(W*.48),Math.abs(up)*focal/(H*.4))-f*cp);
    }
  }
  Object.assign(camera,{x:focusX,y:focusY,z:30,azimuth:welcomeOrbit.azimuth,pitch,distance:Math.max(1300,distance)});
}
// About five minutes per turn, drawn at up to 30 frames a second. Still for reduced motion,
// behind dialogs and in background tabs.
function welcomeSpin(){
  const spinning=()=>game.screen==='welcome'&&view3D&&!reducedMotion.matches&&!document.hidden&&!$('dialog').open;
  if(welcomeOrbit.frame!==null||!spinning())return;
  welcomeOrbit.last=0;
  const run=now=>{
    welcomeOrbit.frame=null;
    if(!spinning())return;
    const seconds=welcomeOrbit.last?Math.min(.1,(now-welcomeOrbit.last)/1000):0;
    welcomeOrbit.last=now;
    welcomeOrbit.azimuth=(welcomeOrbit.azimuth+seconds*.02)%(Math.PI*2);
    camera.azimuth=welcomeOrbit.azimuth;
    if(now-welcomeOrbit.drawn>=32){welcomeOrbit.drawn=now;draw();}
    welcomeOrbit.frame=requestAnimationFrame(run);
  };
  welcomeOrbit.frame=requestAnimationFrame(run);
}
// Keep the intro motion and music in step with the screen and any open activity.
function welcomeScene(){
  welcomeSpin();
  try{explorerAudio.setIntroMusic(game.screen==='welcome'&&!$('dialog').classList.contains('activity-dialog'));}catch{}
}
function gameSetChrome(){
  for(const state of ['welcome','explore','map','yard','planner'])document.body.classList.toggle('game-'+state,state===game.screen);
  for(const [id,state] of [['gameExplore','explore'],['gameMap','map'],['gameYard','yard']])
    $(id).setAttribute('aria-pressed',String(game.screen===state));
  $('gameWelcome').hidden=game.screen!=='welcome';
  $('welcomeViewCaption').hidden=game.screen!=='welcome';
  $('gameHud').hidden=game.screen!=='explore';
  $('gameMapTools').hidden=!['map','yard'].includes(game.screen);
  $('gameShowBike').hidden=game.screen!=='map'||!game.bike;
  $('gamePreviewYard').hidden=game.screen!=='yard';
  $('gamePreviewYard').textContent=view3D?'Edit in 2D':'3D preview';
  $('gamePlaceHint').hidden=game.screen!=='yard'||mode!=='Place';
  if(mode==='Place')gameText('gamePlaceHint','Tap the yard to place '+pendingType);
}
function gameView(next){
  if(game.screen===next)return;
  if(game.screen==='map')if(view3D)game.mapFrame={camera:{...camera}};
  if(hillRide)finishHillRide();
  if(typeof golfRound!=='undefined'&&golfRound)golfEnd();
  if(walkView.active&&game.screen==='explore'){
    game.pose=gamePose();exitWalk(false);
  }
  if(focusView)setFocusView(false);
  game.screen=next;
  if(next!=='yard'){mode='Move';draft=[];pendingType=null;}
  $('plannerControls').querySelector('h1').textContent=next==='yard'?'My yard':'Lot 251';
  panelHidden(false);gameSetChrome();resize();
  if(next==='welcome'){
    fitMode=false;trailWalk3D=false;
    toggle3D(true,false);gameWelcomeCamera(true);
    C.setAttribute('aria-label','3D neighborhood overview of Olde Highlander');
  }else if(next==='explore'){
    if(walkView.active)exitWalk(false);
    if(game.pose)gameSetTravel(game.pose.mode);
    enterWalk(game.pose);gameHud();
  }else if(next==='map'){
    toggle3D(true,false);
    if(!game.mapFrame?.camera)fitCommunity();
    else{
      fitMode=false;
      Object.assign(camera,game.mapFrame.camera);
    }
  }else if(next==='yard'){
    tab='Objects';studyTool='';changeMode('Move');toggle3D(false,false);fit();
    $('plannerControls').scrollTop=0;
  }else{
    tab='Plan';changeMode('Move');toggle3D(false,false);fit();
  }
  gameSetChrome();
  (next==='welcome'?$('welcomeGames'):C).focus({preventScroll:true});
  draw();
  welcomeScene();
}
function gameMenuItem(id,icon,title,detail,cls=''){
  return '<button id="'+id+'" class="menu-item'+(cls?' '+cls:'')+'"><span class="menu-icon">'+gameIcon(icon)+'</span><span class="menu-text"><strong>'+
    title+'</strong>'+(detail?'<small>'+detail+'</small>':'')+'</span></button>';
}
// A "Back to menu" button for dialogs opened from the menu.
function gameMenuBack(back){
  if(typeof back!=='function')return;
  $('modal').insertAdjacentHTML('beforeend','<div class="game-tools menu-back">'+btn('menuBack','← Back to menu')+'</div>');
  $('menuBack').onclick=back;
}
function gameControlsHelp(back){
  const keys=[['On foot','WASD or arrow keys move · drag to look · Shift runs · Space jumps'],
    ['On the bike','W pedals · A/D steer · S or Space brakes · release W to coast · F looks around'],
    ['Nearby','E uses the highlighted action (talk to neighbors, sit, play) · B rings the bell'],
    ['Anywhere','Esc opens this menu · H hides the screen controls (focus view)'],
    ['Touchscreens','Use the stick and the on-screen buttons; drag the view to look']];
  modal('<div class="game-modal"><h2>Controls</h2><dl class="menu-keys">'+keys.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl></div>');
  gameMenuBack(back);
}
function gameMenu(){
  if(game.screen==='welcome'){
    if($('dialog').open)$('dialog').close();
    $('welcomeGames').focus({preventScroll:true});
    return;
  }
  if(typeof golfRound!=='undefined'&&golfRound)golfEnd();
  if(hillRide)finishHillRide();
  if(document.pointerLockElement===C)document.exitPointerLock();
  const here=game.screen==='explore'&&walkView.active?gamePlaceName(walkView.point):'';
  let daily='';
  try{const t=Passport.today(passport(),passportDay());daily='Today: '+t.name+(t.done?' ✓':'');}catch{}
  const spots=gamePlaces.map(([place,name,detail])=>
    '<button data-game-place="'+place+'">'+name+(detail?' <small>'+detail+'</small>':'')+'</button>').join('')+
    (game.bike?'<button id="gameLocateBike" class="menu-bike">'+gameIcon('bike')+'Find my bike</button>':'');
  const sound=explorerAudio.isEnabled()?'On':'Muted';
  modal('<div class="game-modal game-main-menu"><h2>Menu</h2>'+(here?'<p class="menu-where">You’re at '+esc(here)+'</p>':'')+
    '<div class="menu-feature">'+
      gameMenuItem('gamePlay','games','Play games','Pickleball, table tennis, mini golf, slides'+(daily?' · '+esc(daily):''),'menu-primary')+
      gameMenuItem('gameLots','search','Find a lot &amp; tour','Look up any homesite and visit it')+
    '</div>'+
    '<h3>Go somewhere</h3><div class="game-menu-list">'+spots+'</div>'+
    '<h3>Settings</h3><div class="menu-grid">'+
      gameMenuItem('gameTime','clock','Time &amp; weather',esc(WorldEnv.label()))+
      gameMenuItem('gameSettings','gear','Graphics &amp; display','Quality, labels, animation')+
      gameMenuItem('gameSound','sound','Sound',sound)+
      gameMenuItem('gameFull','full','Full screen','')+
    '</div>'+
    '<h3>Help &amp; more</h3><div class="menu-grid">'+
      gameMenuItem('gameHelp','help','Controls','Keys and touch')+
      gameMenuItem('gameAbout','info','About &amp; sources','Accuracy, corrections')+
      gameMenuItem('gamePlanner','plan','Planning tools','Layouts, measurements, export')+
      gameMenuItem('gameWelcomeBack','home','Welcome screen','')+
    '</div></div>');
  $('modal').onclick=event=>{
    const place=event.target.closest('[data-game-place]')?.dataset.gamePlace;
    if(!place)return;
    $('dialog').close();gameGoTo(place);
  };
  $('gamePlay').onclick=activityMenu;
  $('gameSound').onclick=()=>openSound(gameMenu);
  $('gameLots').onclick=()=>lotFinder.open();
  $('gameHelp').onclick=()=>gameControlsHelp(gameMenu);
  $('gameAbout').onclick=()=>{showSources();gameMenuBack(gameMenu);};
  $('gameSettings').onclick=()=>openDisplay(gameMenu);
  $('gameTime').onclick=()=>openDisplay(gameMenu,'time');
  if(game.bike)$('gameLocateBike').onclick=()=>{$('dialog').close();gameFindBike()};
  $('gameWelcomeBack').onclick=()=>{$('dialog').close();gameView('welcome')};
  $('gamePlanner').onclick=()=>{$('dialog').close();gameView('planner')};
  $('gameFull').onclick=()=>{$('dialog').close();$('full').click()};
  $('gamePlay').focus({preventScroll:true});
}
function gameAction(){
  if(!walkView.active||game.screen!=='explore')return null;
  if(hillRide)return {type:'stop-ride',label:'Stop ride'};
  if(game.seat)return {type:'stand',label:'Stand up'};
  if(walkView.mode==='bike')return {type:'park',label:'Park bike'};
  if(Neighbors.active)return {type:'bye',label:'Say goodbye'};
  const p=walkView.point;
  const close=nearbyActivities(p);
  if(game.bike)close.push({type:'mount',label:'Ride bike',distance:dist(p,game.bike.point),range:8});
  if(layers.amenities||layers.green)for(const seat of gameSpots()){
    if(seat.model?!layers.green:!layers.amenities)continue;
    close.push({type:'sit',label:'Sit on the bench',distance:dist(p,seat.stand),range:7,seat});
  }
  if(displayPrefs.activity)for(const actor of liveActivity(neighborhoodTime(),layers)){
    if(actor.kind!=='walk'&&actor.kind!=='bike')continue;
    const distance=dist(p,[actor.x,actor.y]),relative=gameAngle(p,[actor.x,actor.y])-walkView.yaw;
    if(distance<5||Math.cos(relative)>.17)
      close.push(Neighbors.action(actor,distance)||{type:'wave',label:'Wave hello',distance,range:27,actor});
  }
  // A neighbor you can talk to wins over waving at a stranger who happens to be a step closer.
  const order=action=>action.distance-(action.type==='talk'?12:0);
  return close.filter(action=>action.type==='activity'||action.distance<=action.range).sort((a,b)=>order(a)-order(b))[0]||null;
}
function gameInteract(){
  const action=gameAction();
  if(!action)return;
  if(action.type==='activity'){startActivity(action.kind);return;}
  if(action.type==='bye'){Neighbors.bye();return;}
  if(action.type==='talk'){if(document.pointerLockElement===C)document.exitPointerLock();Neighbors.open(action.actor);return;}
  if(action.type==='stop-ride'){finishHillRide();return;}
  if(action.type==='mount'||action.type==='park'){gameToggleBike();return;}
  if(action.type==='wave'){
    game.greeting={id:action.actor.id,time:performance.now(),reply:performance.now()+560};
    gameToast('You wave hello.');
    setTimeout(()=>{
      if(game.screen==='explore'&&walkView.active)gameToast('They wave back!');
    },560);
  }else if(action.type==='sit'){
    game.seat=action.seat;
    clearWalkInput();walkView.point=[...game.seat.point];walkView.yaw=gameAngle(game.seat.point,game.seat.look);
    walkView.pitch=.065;walkView.height=3.85;walkView.ground=walkFloor(walkView.point);
    gameToast(game.seat.name);
  }else if(action.type==='stand'){
    walkView.point=[...game.seat.stand];game.seat=null;
    walkView.ground=walkFloor(walkView.point);requestWalkFrame();
  }
  C.focus({preventScroll:true});gameHud();draw();
}
function gameHud(){
  if(game.screen!=='explore'||!walkView.active)return;
  const action=gameAction(),button=$('gameInteract'),bike=walkView.mode==='bike';
  button.hidden=!action;
  if(action)gameText('gameInteractionText',action.label);
  $('gameBell').hidden=!bike;
  $('gameCallBike').hidden=bike||!game.bike||Boolean(hillRide||game.seat);
  $('gameSpeed').hidden=!bike;
  const speed=$('bikeSpeed').textContent;
  gameText('gameSpeed',speed);
  gameText('gamePlace',gamePlaceName(walkView.point));
  gameText('gameHint',BasementDesign.overview()?'Drag to turn · pick a view to go back in':hillRide?'Blue slide ride':game.seat?'Look around and take a minute.':
    bike?'W pedal · Release to coast · S brake · Esc menu':'WASD move · Drag to look · Esc menu');
  if(game.feedback<performance.now())$('gameFeedback').hidden=true;
}
// Whistle for the parked bike: it rolls riderless along the streets to you and stops alongside.
// The street graph is the road centerlines (community roads, and the neighborhood's own streets from their two curb sides),
// cut into ~10 ft pieces and joined where two roads meet. A dead end is also joined to another road when the straight gap
// between them is paved (the plan draws some short stretches only as pavement). When either end is far from a street, or the
// street route would be a long detour, the bike just rolls straight, as it always did.
let bikeCall=null,bikeStreets=null;
function bikeStreetGraph(){
  if(bikeStreets)return bikeStreets;
  const nodes=[],adj=[],road=[];
  const add=(p,r)=>{nodes.push(p);adj.push([]);road.push(r);return nodes.length-1;};
  const link=(i,j)=>{const w=dist(nodes[i],nodes[j]);adj[i].push([j,w]);adj[j].push([i,w]);};
  const resample=(path,n)=>{
    const st=[0];for(let i=1;i<path.length;i++)st.push(st[i-1]+dist(path[i-1],path[i]));
    const L=st.at(-1)||1;let k=1;
    return Array.from({length:n+1},(_,i)=>{const t=L*i/n;while(k<path.length-1&&st[k]<t)k++;
      const a=path[k-1],b=path[k],f=(t-st[k-1])/((st[k]-st[k-1])||1);return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];});
  };
  const centerlines=[...(typeof community!=='undefined'?community.roads:[]).map(r=>r.path),
    ...(typeof neighborhood!=='undefined'?neighborhood.roads:[]).map(({sides:[l,r]})=>{
      const len=p=>p.reduce((s,q,i)=>i?s+dist(p[i-1],q):0,0),n=Math.max(2,Math.ceil(Math.max(len(l),len(r))/10));
      const a=resample(l,n),b=resample(r,n);return a.map((p,i)=>[(p[0]+b[i][0])/2,(p[1]+b[i][1])/2]);
    })];
  const ends=[];
  centerlines.forEach((path,r)=>{
    if(!path||path.length<2)return;
    const len=path.reduce((s,q,i)=>i?s+dist(path[i-1],q):0,0),pts=resample(path,Math.max(1,Math.ceil(len/10)));
    let prev=null;for(const p of pts){const i=add(p,r);if(prev!==null)link(prev,i);prev=i;}
    ends.push(nodes.length-pts.length,nodes.length-1);
  });
  const cell=12,grid=new Map(),cellOf=p=>Math.floor(p[0]/cell)+','+Math.floor(p[1]/cell);
  nodes.forEach((p,i)=>{const k=cellOf(p);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);});
  const near=(p,reach)=>{const out=[],cx=Math.floor(p[0]/cell),cy=Math.floor(p[1]/cell),c=Math.ceil(reach/cell);
    for(let x=cx-c;x<=cx+c;x++)for(let y=cy-c;y<=cy+c;y++)for(const j of grid.get(x+','+y)||[])if(dist(nodes[j],p)<=reach)out.push(j);return out;};
  nodes.forEach((p,i)=>{for(const j of near(p,9))if(j>i&&road[j]!==road[i])link(i,j);});
  const paved=(a,b)=>{const n=Math.ceil(dist(a,b)/6);for(let k=1;k<n;k++){const q=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n];
    if(!streetSurfaces.some(([ring],m)=>{const bx=streetBoxes[m];return q[0]>=bx.minX&&q[0]<=bx.maxX&&q[1]>=bx.minY&&q[1]<=bx.maxY&&inside(q,ring);}))return false;}return true;};
  for(const i of ends){
    if(adj[i].length>1)continue;
    const options=near(nodes[i],400).filter(j=>road[j]!==road[i]).sort((a,b)=>dist(nodes[a],nodes[i])-dist(nodes[b],nodes[i]));
    const j=options.find(j=>dist(nodes[i],nodes[j])<25||typeof streetSurfaces!=='undefined'&&paved(nodes[i],nodes[j]));
    if(j!==undefined)link(i,j);
  }
  return bikeStreets={nodes,adj,near};
}
function bikeStreetRoute(from,to){
  const straight=dist(from,to);
  if(straight<70)return null;
  const g=bikeStreetGraph();
  const closest=p=>{let best=null,bd=Infinity;for(const j of g.near(p,120)){const d=dist(g.nodes[j],p);if(d<bd){bd=d;best=j;}}return best;};
  const s=closest(from),t=closest(to);
  if(s===null||t===null||s===t)return null;
  // A* over the street pieces
  const n=g.nodes.length,cost=new Float64Array(n).fill(Infinity),back=new Int32Array(n).fill(-1),open=[[dist(g.nodes[s],g.nodes[t]),s]];
  cost[s]=0;
  while(open.length){
    let m=0;for(let k=1;k<open.length;k++)if(open[k][0]<open[m][0])m=k;
    const [,i]=open[m];open[m]=open[open.length-1];open.pop();
    if(i===t)break;
    for(const [j,w] of g.adj[i]){const c=cost[i]+w;if(c<cost[j]){cost[j]=c;back[j]=i;open.push([c+dist(g.nodes[j],g.nodes[t]),j]);}}
  }
  if(!Number.isFinite(cost[t]))return null;
  const path=[];for(let i=t;i!==-1;i=back[i])path.push(g.nodes[i]);path.reverse();
  const total=dist(from,path[0])+cost[t]+dist(path.at(-1),to);
  return total>straight*2.6+150?null:[from,...path];
}
function gameCallBike(){
  if(!walkView.active||game.screen!=='explore'||walkView.mode==='bike')return;
  if(!game.bike){gameToast('You don’t have a bike out.');return;}
  if(bikeCall)return;
  if(dist(walkView.point,game.bike.point)<6){gameToast('Your bike is right here.');return;}
  explorerAudio.effect('bell');
  gameToast('Whistling for your bike…');
  let route=null;
  try{route=bikeStreetRoute(game.bike.point,walkView.point);}catch(err){route=null;}
  bikeCall={last:0,speed:0,route,leg:1,aim:walkView.point.slice()};
  const run=now=>{
    const b=game.bike;
    if(!bikeCall||!b||game.screen!=='explore'||!walkView.active||walkView.mode==='bike'){bikeCall=null;return;}
    const dt=bikeCall.last?Math.min(.1,(now-bikeCall.last)/1000):0;bikeCall.last=now;
    const p=walkView.point,d=dist(b.point,p);
    const stopAt=3.2;
    if(d<=stopAt+.4){
      bikeCall=null;b.yaw=gameAngle(b.point,p)+Math.PI/2;
      explorerAudio.effect('bell');gameToast('Your bike is here.');gameHud();draw();return;
    }
    // you walked off a long way from where the bike was headed: drop the street route and come straight
    if(bikeCall.route&&dist(p,bikeCall.aim)>60)bikeCall.route=null;
    const r=bikeCall.route;
    while(r&&bikeCall.leg<r.length&&dist(b.point,r[bikeCall.leg])<2)bikeCall.leg++;
    if(r&&bikeCall.leg>=r.length)bikeCall.route=null;
    const target=bikeCall.route?r[bikeCall.leg]:p;
    let left=dist(b.point,target)+(bikeCall.route?r.slice(bikeCall.leg).reduce((s,q,i,a)=>i?s+dist(a[i-1],q):s,0)+dist(r.at(-1),p):0);
    // Speeds up to a gallop, slows into the stop, and covers any distance in about eight seconds (a little longer by street).
    const top=Math.max(26,left/7);
    bikeCall.speed=Math.min(top,bikeCall.speed+top*1.4*dt,Math.max(5,(left-stopAt)*2.2));
    let step=Math.min(left-stopAt,bikeCall.speed*dt),yaw=gameAngle(b.point,target);
    while(step>0){
      const tgt=bikeCall.route?bikeCall.route[bikeCall.leg]:p,dd=dist(b.point,tgt);yaw=gameAngle(b.point,tgt);
      if(bikeCall.route&&dd<=step){b.point=tgt.slice();step-=dd;bikeCall.leg++;if(bikeCall.leg>=bikeCall.route.length)bikeCall.route=null;continue;}
      const go=Math.min(step,bikeCall.route?dd:Math.max(0,dd-stopAt));
      b.point=[b.point[0]+Math.sin(yaw)*go,b.point[1]+Math.cos(yaw)*go];step=0;
    }
    b.yaw=yaw;
    draw();
    requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}
function gameBell(){
  if(!walkView.active||walkView.mode!=='bike')return;
  explorerAudio.effect('bell');
  gameToast('Ring ring!');
  C.focus({preventScroll:true});
}
function gameKeys(event){
  if(game.screen!=='explore')return false;
  const key=event.key.toLowerCase();
  if(key==='escape'&&Neighbors.active){if(!Neighbors.escape())event.preventDefault();return true;}
  if(key==='escape'){
    if(!document.pointerLockElement)gameMenu();
    return true;
  }
  if(key==='e'||key==='b'||key==='v'){
    event.preventDefault();
    if(!event.repeat)(key==='e'?gameInteract:key==='b'?gameBell:gameCallBike)();
    return true;
  }
  if(game.seat&&['w','a','s','d',' ','arrowup','arrowdown'].includes(key)){
    event.preventDefault();
    if(!event.repeat)gameInteract();
    return true;
  }
  return false;
}
function gameRenderPlan(){
  if(game.screen!=='map')return;
  const player=game.pose?.point,bike=game.bike?.point;
  const together=player&&bike&&dist(player,bike)*s<13;
  const markers=[];
  if(player)markers.push([together?'You & bike':'You',player,'#28576b']);
  if(bike&&!together)markers.push(['Your bike',bike,'#8c5332']);
  if(displayPrefs.labels){
    markers.push(['Home',[49,76],'#496746']);
    if(layers.social&&s<.25)markers.push(['The Social',social.center,'#496746']);
  }
  const occupied=markers.map(([,point])=>{
    const [u,v]=project(point);
    return [u-7,v-7,u+7,v+7];
  });
  for(const [name,point,color] of markers){
    const [x,y]=point,[u,v]=project(point);
    if(u<0||u>W||v<0||v>H)continue;
    ctx.beginPath();ctx.arc(x,y,5/s,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    ctx.lineWidth=1.6/s;ctx.strokeStyle='#fff7da';ctx.stroke();
    ctx.font='500 '+12/s+'px system-ui';
    const half=ctx.measureText(name).width*s/2+3;
    const options=[[0,-16],[half+9,0],[-half-9,0],[0,16]];
    for(const [dx,dy] of options){
      const l=u+dx-half,t=v+dy-7,r=u+dx+half,b=v+dy+7;
      if(l<0||t<0||r>W||b>H||occupied.some(([a,c,d,e])=>l<d&&r>a&&t<e&&b>c))continue;
      label(name,x+dx/s,y+dy/s,12/s,color,true);
      occupied.push([l,t,r,b]);
      break;
    }
  }
}
function gameYardUI(panel){
  const picked=state.objects.find(o=>o.id===selection);
  panel.innerHTML='<div class="game-yard-actions">'+btn('gameUndo','Undo')+btn('gameRedo','Redo')+'</div>'+
    (yardRescued?'<div class="card"><p class="note">Your saved yard couldn’t be opened, so this is the starting layout. '+
      'A copy of the old save is kept in this browser.</p>'+btn('gameRescue','Download old save')+'</div>':'')+
    (picked?'<div class="card"><strong>'+esc(picked.name)+'</strong><div class="game-yard-actions">'+
      btn('rotate','Rotate')+btn('dup','Copy')+btn('del','Remove')+'</div>'+
      '<details><summary>Size</summary><div class="cols">'+[['w','Width (ft)'],['h','Depth (ft)']].map(([key,title])=>
      '<label>'+title+'<input type="number" data-edit="'+key+'" min=".25" max="500" step=".25" value="'+picked[key]+'"></label>').join('')+'</div></details></div>':
      '<p class="note">Pick something to place, or drag an object already in the yard.</p>')+
    '<div class="game-catalog">'+gameCatalog.filter(name=>cat[name]).map(name=>'<button data-add="'+esc(name)+
      '" aria-pressed="'+(pendingType===name)+'">'+esc(name)+'</button>').join('')+'</div>';
  $('gameUndo').disabled=!history.length;$('gameRedo').disabled=!future.length;
  $('gameUndo').onclick=()=>$('undo').click();$('gameRedo').onclick=()=>$('redo').click();
  if(yardRescued)$('gameRescue').onclick=downloadUnreadableSaves;
  if(picked){
    $('rotate').onclick=()=>{checkpoint();picked.angle=(picked.angle+90)%360;update()};
    $('dup').onclick=()=>{
      if(state.objects.length>=500)return;
      checkpoint();
      const copy={...obj(picked.name,picked.x+3,picked.y+3,picked.w,picked.h),angle:picked.angle};
      state.objects.push(copy);selection=copy.id;update();
    };
    $('del').onclick=()=>{checkpoint();state.objects=state.objects.filter(v=>v!==picked);selection=null;update()};
  }
  gameSetChrome();
}
function startGame(){
  const home=gameHome(),heading=gameAngle(home.point,[50,138]);
  const x=home.point[0]+Math.sin(heading)*5.4+Math.cos(heading)*1.35;
  const y=home.point[1]+Math.cos(heading)*5.4-Math.sin(heading)*1.35;
  game.bike={point:[x,y],yaw:heading};
  $('walkStart').value='home';
  $('gameExplore').innerHTML=gameIcon('walk')+'Explore';
  $('gameMap').innerHTML=gameIcon('map')+'Map';
  $('gameYard').innerHTML=gameIcon('yard')+'Yard';
  $('gameMenu').innerHTML=gameIcon('menu')+'Menu';
  $('gameExplore').onclick=()=>gameView('explore');
  $('gameMap').onclick=()=>gameView('map');
  $('gameYard').onclick=()=>gameView('yard');
  $('gameMenu').onclick=gameMenu;
  for(const [id,icon,action] of [
    ['welcomeGames','games',activityMenu],['welcomeExplore','walk',()=>gameView('explore')],
    ['welcomeMap','map',()=>gameView('map')],['welcomeYard','yard',()=>gameView('yard')],
    ['welcomeSound','sound',openSound]
  ]){
    $(id).querySelector('.welcome-icon').innerHTML=gameIcon(icon);
    $(id).onclick=action;
  }
  $('gameInteract').onclick=gameInteract;
  $('gameBell').onclick=gameBell;
  $('gameCallBike').onclick=()=>{gameCallBike();C.focus({preventScroll:true});};
  $('gameShowBike').onclick=gameFindBike;
  $('gamePreviewYard').onclick=()=>{
    if(view3D){toggle3D(false,false);fit();}
    else{changeMode('Move');toggle3D(true,false);preset3D('Backyard');}
    gameSetChrome();
  };
  // device.js has already applied the saved pick (or a default that suits the device) with any safety limit.
  const quality=read('fieldplan-game-graphics','balanced');
  if(typeof OHDevice==='undefined'&&['balanced','high','light','classic'].includes(quality))$('graphics').value=quality;
  gameSetChrome();
  fitMode=false;
  toggle3D(true,false);
  C.setAttribute('aria-label','3D neighborhood overview of Olde Highlander');
  resize();
  setInterval(gameHud,170);
}

function gameWave(id){
  const greeting=game.greeting;
  if(!greeting||id!==greeting.id)return 0;
  const seconds=(performance.now()-greeting.reply)/1000;
  return seconds>0&&seconds<1.65?seconds:0;
}
function gameSceneProps(eye,terrain,put,visible){
  if(hillRide&&($('graphics').value==='classic'||gpuFailed))SlideScene.classic(hillRide,put);
  if(game.bike&&dist(eye,game.bike.point)<350&&visible([...game.bike.point,2],5)){
    const {point:[x,y],yaw}=game.bike;
    NeighborhoodMotion.drawActor({x,y,yaw,kind:'parked',color:'#43756b',step:0},put,terrain,true);
  }
  if(!layers.green)return;
  const seat=gameSpots()[1];
  if(dist(eye,seat.point)>350||!visible([...seat.point,2],5))return;
  const yaw=gameAngle(seat.point,seat.look),[x,y]=seat.point;
  const sin=Math.sin(yaw),cos=Math.cos(yaw),base=terrain(x,y);
  function slab(r0,r1,f0,f1,z0,z1,color){
    const p=(r,f,z)=>[x-r*cos+f*sin,y+r*sin+f*cos,base+z];
    const box=[[r0,f0],[r1,f0],[r1,f1],[r0,f1]];
    put(box.map(([r,f])=>p(r,f,z1)),color);
    box.forEach(([r,f],i)=>{
      const [t,g]=box[(i+1)%4];
      put([p(r,f,z0),p(t,g,z0),p(t,g,z1),p(r,f,z1)],color);
    });
  }
  for(const r of [-2,1.75])slab(r,r+.24,-.61,.58,0,1.38,'#354e40');
  for(const f of [-.59,-.17,.25])slab(-2.49,2.49,f,f+.37,1.32,1.5,'#aa8255');
  for(const r of [-2,1.75])slab(r,r+.20,-.76,-.59,1.44,3.02,'#3e5143');
  for(const z of [1.85,2.29,2.73])slab(-2.49,2.49,-.78,-.61,z,z+.32,'#aa8255');
}
