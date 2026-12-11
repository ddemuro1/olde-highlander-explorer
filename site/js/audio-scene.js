/* Olde Highlander Explorer: audio-scene.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
const audioVolumeKey='fieldplan-audio-volumes-v1';
const audioEventsKey='fieldplan-social-event-audio';
const audioEnabledKey='fieldplan-audio-enabled';
let audioEvents=read(audioEventsKey,false)===true,audioNearby='';
const audioDefaults={master:.76,motion:.76,nature:.68,places:.72};
const storedAudioVolume=read(audioVolumeKey,{})||{};
const audioVolume=Object.fromEntries(Object.entries(audioDefaults).map(([key,value])=>
  [key,Number.isFinite(storedAudioVolume[key])?Math.max(0,Math.min(1,storedAudioVolume[key])):value]));
let audioSurfaceLookup,audioRoads,audioRoadCache=null,audioCurrentSurface=null;
function buildAudioSurfaces(){
  const surfaces=[];
  const add=(surface,layer,rings)=>rings.forEach(ring=>surfaces.push({surface,layer,ring}));
  for(const [ring,...holes] of streetSurfaces)surfaces.push({surface:'asphalt',layer:'streets',ring,holes});
  add('concrete','walk',neighborhoodTiles.walk);
  add('asphalt','trail',[...communityTrailTiles,...neighborhoodTiles.trail]);
  add('gravel','trail',[...greenwayTiles,...proposedGreenwayTiles,...crossNeighborhoodTiles]);
  add('concrete','trail',pondCrossingLandings);
  add('asphalt','social',[...parkingSurfaces,...socialParkingTiles.entrances,...socialParkingTiles.service]);
  add('concrete','social',socialConcrete);
  add('concrete','amenities',[amenityModel.deck,amenityModel.porch,amenityModel.patio,amenityModel.dining,
    amenityModel.firePad,amenityModel.fireLink,amenityModel.apron,...amenityConcrete]);
  add('asphalt','amenities',[amenityModel.parking,...amenityAsphalt]);
  add('gravel','amenities',[amenityModel.playBed]);
  add('concrete','neighborHomes',[...neighborHomes.map(h=>h.drive),...contextDrives,...communityDrives]);
  for(const patio of rearPatios().patios)add('concrete',patio.layer,[patio.ring]);
  const frontage=frontPaving3D();
  add('concrete','frontPaving',[frontage.driveway,frontage.entryWalk,frontage.crossing,frontage.porch]);
  return ExplorerAudio.createSurfaceLookup(surfaces,inside);
}
function audioSurface(point){
  if(layers.hardscape){
    for(const object of state.objects){
      if(cat[object.name][2]==='pave'&&inside(point,foot(object)))return 'concrete';
    }
  }
  audioSurfaceLookup??=buildAudioSurfaces();
  return audioSurfaceLookup(point,layers);
}
function nearestAudioRoad(point){
  if(audioRoadCache&&dist(audioRoadCache.point,point)<18)return audioRoadCache.road;
  audioRoads??=[
    ...community.roads.map(road=>road.path),
    ...neighborhood.roads.filter(road=>road.name!=='Junction').map(road=>{
      const tiles=pavementTiles(road.sides);
      return [mid(tiles[0][0],tiles[0][3]),...tiles.map(([,b,c])=>mid(b,c))];
    })
  ].filter(path=>path.length>=2).map(path=>{
    const stations=[0];
    for(let i=1;i<path.length;i++)stations.push(stations.at(-1)+dist(path[i-1],path[i]));
    return {path,stations};
  });
  let best=null;
  for(const road of audioRoads)for(let i=1;i<road.path.length;i++){
    const a=road.path[i-1],b=road.path[i],touch=projectSeg(point,a,b),distance=dist(point,touch);
    if(!best||distance<best.distance)best={road,distance,station:road.stations[i-1]+dist(a,touch)};
  }
  audioRoadCache={point:[...point],road:best};
  return best;
}
const audioPonds=community.water.filter(({name})=>name!=='Stormwater basin').map(({outline})=>edges(outline));
const audioWalls=[['amenities',edges(amenityModel.clubhouse)],['social',edges(social.plan.building)],
  ['house',[...edges(G.house),...edges(G.garage)]]];
const audioCue=(kind,interval,level)=>({kind,interval,level});
const audioBed=(type,frequency,level,rate)=>({type,frequency,level,rate});
const audioVenues={
  amenities:[
    {name:'main-pool',label:'Pool deck',point:centerOf(amenityModel.main),range:163,
      bed:audioBed('highpass',960,.14,.54),cues:[audioCue('splash',5.5,.29)]},
    {name:'splash-pool',label:'Splash pool',point:amenityModel.poolProps.spray,range:126,
      bed:audioBed('bandpass',1880,.28,.82),cues:[audioCue('splash',4,.24)]},
    ...amenities.courts.map((ring,i)=>({name:'court-'+i,label:'Pickleball courts',point:centerOf(ring),
      range:162,cueRange:148,cues:[audioCue('paddles',5.2+i,.31)]})),
    {name:'playground',label:'Playground',point:amenityModel.playFeatures.swing,range:116,
      cues:[audioCue('swing',8,.19),audioCue('play',9,.19),audioCue('voices',11,.26)]},
    {name:'terrace',label:'Clubhouse terrace',point:amenityModel.world(35,56),range:98,
      cues:[audioCue('clink',8,.17),audioCue('voices',11,.24)]}
  ],
  social:[
    {name:'biergarten',label:'The Social biergarten',point:centerOf(roofDeck),range:195,
      bed:audioBed('bandpass',660,.10,.59),cues:[audioCue('clink',7.3,.19),audioCue('voices',10,.31)]},
    {name:'social-entry',label:'The Social entrance',point:centerOf(socialConcrete[1]),range:100,
      cues:[audioCue('voices',12,.24)]},
    ...social.slides.filter((_,i)=>i%3===0).map((lane,i)=>({name:'slide-'+i,label:'Hillside slides',
      point:lane[Math.floor(lane.length/2)],range:128,cues:[audioCue('slide',7.6+i,.31),audioCue('voices',13,.22)]})),
    {name:'hill-play',label:'Hillside activities',point:centerOf(social.bouncePads),
      range:150,cues:[audioCue('play',7,.22),audioCue('voices',11,.28)]}
  ]
};
function woodlandAudio(points,cellSize){
  const clusters=new Map();
  for(const [x,y] of points){
    const id=Math.floor(x/cellSize)+'/'+Math.floor(y/cellSize);
    const cluster=clusters.get(id)||[0,0,0];
    cluster[0]+=x;cluster[1]+=y;cluster[2]++;
    clusters.set(id,cluster);
  }
  return [...clusters.values()].filter(([, ,count])=>count>=2).map(([x,y,count])=>[x/count,y/count]);
}
const woodlandSoundPoints={
  tree:woodlandAudio(mappedTrees3D,85),
  photoTrees:woodlandAudio(perimeterTrees,140),
  hill:woodlandAudio(socialHillTrees,110)
};
let audioHomeWalls=null;
function nearestWallDistance(point){
  // Neighbor plans can change from the house-plan dialog, which bumps neighborRevision.
  if(audioHomeWalls?.revision!==neighborRevision)audioHomeWalls={revision:neighborRevision,
    homes:neighborHomes.map(home=>({center:centerOf(home.ring),walls:edges(home.ring)}))};
  let best=Infinity;
  const check=walls=>{const near=nearestOnEdges(point,walls);if(near&&near.length<best)best=near.length};
  for(const [layer,walls] of audioWalls)if(layers[layer])check(walls);
  if(layers.neighborHomes)for(const home of audioHomeWalls.homes)if(dist(point,home.center)<110)check(home.walls);
  return best;
}
function readAudioScene(){
  if(!walkView.active||!view3D)return null;
  const point=walkView.point;
  const venues=[...(layers.amenities?audioVenues.amenities:[]),...(layers.social?audioVenues.social:[])];
  if(audioEvents&&layers.social){
    const stage=centerOf(eventPlatform),dx=point[0]-stage[0],dy=point[1]-stage[1];
    // The planned stage sits on the west side and projects east. Behind it,
    // retain some low-frequency spill at a much lower level.
    const [ahead,origin]=[rooftopPoint(0,1),rooftopPoint(0,0)];
    const facing=(dx*(ahead[0]-origin[0])+dy*(ahead[1]-origin[1]))/Math.max(1,Math.hypot(dx,dy));
    venues.push({name:'rooftop-event',label:'The Social rooftop music',point:stage,range:595,
      gain:.22+.78*Math.max(0,facing),bed:{type:'lowpass',frequency:2080,level:.92,track:true}});
  }
  const nearby=venues.filter(venue=>dist(point,venue.point)<venue.range).map(venue=>{
    const screened=audioWalls.some(([layer,walls])=>layers[layer]&&walls.some(([a,b])=>hit(point,venue.point,a,b)));
    return screened?{...venue,gain:(venue.gain??1)*.36,
      bed:venue.bed&&{...venue.bed,frequency:venue.bed.frequency*.7}}:venue;
  });
  if(layers.green){
    for(const [i,shore] of audioPonds.entries()){
      const nearest=nearestOnEdges(point,shore);
      if(!nearest||nearest.length>=190)continue;
      nearby.push({name:'shore-'+i,label:'Pond shoreline',bus:'nature',point:nearest.hit,range:190,
        bed:audioBed('bandpass',760,.18,.45),cues:[audioCue('frogs',10,.22),audioCue('waterfowl',20,.23)]});
    }
  }
  const woodland=[];
  for(const [layer,points] of Object.entries(woodlandSoundPoints)){
    if(layer==='hill'?!(layers.social&&layers.photoTrees):!layers[layer])continue;
    for(const [i,p] of points.entries()){
      const distance=dist(point,p);
      if(distance<185)woodland.push({name:'woods-'+layer+'-'+i,point:p,distance});
    }
  }
  woodland.sort((a,b)=>a.distance-b.distance);
  for(const tree of woodland.slice(0,2))nearby.push({...tree,label:'Wooded trail',bus:'nature',range:185,
    bed:audioBed('bandpass',1220,.16,.60),cues:[audioCue('bird',11,.2),audioCue('leaves',12,.13)]});
  // How enclosed the spot is: walls nearby add reflections, trees a softer echo.
  const wall=Math.max(0,1-nearestWallDistance(point)/70);
  const trees=woodland.length?Math.max(0,1-woodland[0].distance/185):0;
  const showTraffic=displayPrefs.activity&&!reducedMotion.matches;
  return {sheltered:Math.max(typeof HouseInterior!=='undefined'?HouseInterior.sheltered():0,typeof ClubhouseInterior!=='undefined'?ClubhouseInterior.sheltered():0,typeof NeighborInterior!=='undefined'?NeighborInterior.sheltered():0),ambience:WorldEnv.audio(),point,yaw:walkView.yaw+(walkView.mode==='bike'?walkView.viewYaw:0),venues:nearby,
    space:Math.max(wall*.9,trees*.55),open:1-Math.max(wall,trees*.8),trees,
    movingCars:showTraffic?liveActivity(neighborhoodTime(),layers).filter(actor=>actor.kind==='car'&&!actor.bumpLift):null,
    traffic:!showTraffic&&layers.streets&&audioVolume.places>0?nearestAudioRoad(point):null};
}
function setNearbyAudio(name){
  audioNearby=name;
  const status=$('soundNearby');
  if(status)status.textContent=name?'Nearby: '+name:
    explorerAudio.isEnabled()&&walkView.active?'General outdoor ambience':'';
}
function setAudioStatus(value){
  $('soundMenu').textContent=value==='on'?'Sound on':'Sound';
  gameText('welcomeSoundState',value==='on'?'On · Volume and ambience':
    value==='off'?'Muted · Volume and ambience':'Unavailable');
  const control=$('soundEnable'),status=$('soundStatus');
  if(control)control.textContent=value==='on'?'Mute sound':'Enable sound';
  if(status)status.textContent=value==='unavailable'?'Audio is unavailable in this browser.':
    value==='on'?(walkView.active?'Sound is on.':game.screen==='welcome'?
      'Sound is on. Intro music plays here; neighborhood sounds play when you walk or ride.':
      'Sound is on for your next walk or ride.'):'Sound is muted.';
}
const explorerAudio=ExplorerAudio.create({readScene:readAudioScene,volume:audioVolume,onState:setAudioStatus,
  onArea:setNearbyAudio,initiallyEnabled:read(audioEnabledKey,true)!==false});
setAudioStatus(explorerAudio.isEnabled()?'on':'off');
for(const type of ['pointerup','keydown'])document.addEventListener(type,explorerAudio.unlock,{capture:true,passive:true});
async function toggleExplorerSound(){
  const enabled=await explorerAudio.toggle(!explorerAudio.isEnabled());
  write(audioEnabledKey,enabled);
}
function audioTravel(before,input,seconds){
  if(!explorerAudio.isEnabled())return;
  const point=walkView.point,moved=dist(before,point);
  if(!audioCurrentSurface||dist(audioCurrentSurface.point,point)>.28||!moved)
    audioCurrentSurface={point:[...point],surface:audioSurface(point)};
  explorerAudio.travel(moved,audioCurrentSurface.surface,walkView.mode,
    walkView.mode==='bike'?walkView.speed:seconds>0?moved/seconds:0,input.pedal>0&&!input.brake,seconds);
}
function audioViewChanged(){
  audioCurrentSurface=null;
  explorerAudio.activate(walkView.active&&view3D);
}
function openSound(back){
  const controls=[['master','Master'],['motion','Walking and biking'],['nature','Nature'],['places','Neighborhood activity']];
  modal('<h2>Sound</h2><button id="soundEnable" class="primary"></button><p id="soundStatus" role="status"></p><p id="soundNearby"></p>'+
    controls.map(([key,label])=>'<label class="sound-slider"><span>'+label+'</span><output id="sound-'+key+'-value">'+
      Math.round(audioVolume[key]*100)+'%</output><input type="range" data-sound="'+key+
      '" aria-label="'+label+' volume" min="0" max="100" value="'+Math.round(audioVolume[key]*100)+'"></label>').join('')+
    '<label class="row"><input type="checkbox" id="socialEventSound"'+(audioEvents?' checked':'')+'> Preview rooftop event music at The Social</label>'+
    '<p class="note">Walk or ride near the pools, courts, playground, pond, or hillside. Sounds get quieter with distance and shift as you look around. Activity and music are simulated. Settings save in this browser.</p>');
  setNearbyAudio(audioNearby);
  $('socialEventSound').onchange=event=>{
    audioEvents=event.target.checked;
    write(audioEventsKey,audioEvents);
  };
  setAudioStatus(explorerAudio.isEnabled()?'on':'off');
  $('soundEnable').onclick=async event=>{
    const control=event.currentTarget;control.disabled=true;
    try{await toggleExplorerSound();}
    finally{control.disabled=false}
  };
  for(const input of $('modal').querySelectorAll('[data-sound]'))input.oninput=()=>{
    const key=input.dataset.sound,value=Number(input.value);
    audioVolume[key]=value/100;
    $('sound-'+key+'-value').textContent=value+'%';
    explorerAudio.setLevels(audioVolume);
    write(audioVolumeKey,audioVolume);
  };
  gameMenuBack(back);
}
$('soundMenu').onclick=()=>openSound();
document.addEventListener('visibilitychange',audioViewChanged);

resize();
new ResizeObserver(resize).observe(C);
addDefaultHomePatio();
persist();applyDisplay();
startGame();
// The welcome screen's slow orbit and intro music follow dialogs, tab visibility and motion settings.
new MutationObserver(welcomeScene).observe($('dialog'),{attributes:true,attributeFilter:['open','class']});
document.addEventListener('visibilitychange',welcomeScene);
reducedMotion.addEventListener?.('change',welcomeScene);
welcomeScene();
$('dialog').addEventListener('close',()=>{
  if(!$('dialog').open)stopActivity();
});

