/* Olde Highlander Explorer: residents.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// Residents use the same traced footpaths and street corridors as the map.
function pathCenters(pair){
  const tiles=pavementTiles(pair);
  return [mid(tiles[0][0],tiles[0][3]),...tiles.map(([,b,c])=>mid(b,c))];
}
const liveTrails=neighborhoodTrailRibbons.map(pathCenters);
const mainRearTrail=liveTrails.find(path=>path.some(([x,y])=>x>25&&x<100&&y<0))||liveTrails[0];
const basinLoop=communityGreenway[0].path,pondArc=communityGreenway[1].path;
const pondArcStart=basinLoop.findIndex(p=>dist(p,pondArc[0])<.01);
const pondArcEnd=basinLoop.findIndex(p=>dist(p,pondArc.at(-1))<.01);
const pondLoop=[...pondArc,...basinLoop.slice(pondArcEnd+1,pondArcStart+1)];
const streetSidewalk=pathCenters(neighborhood.sidewalks[0]);
const southSidewalk=pathCenters(neighborhood.sidewalks[1]);
const highlanderWalks=highlanderSidewalks.slice(0,4).map(pathCenters);
const pondApproach=[...pondTrailConnector.path,...communityGreenway[5].path.slice(1)];
const eastHighlanderOutline=neighborhood.pavement.find(({name})=>name==='Olde Highlander Drive east').rings[0];
const eastHighlanderEdges=edges(eastHighlanderOutline.map(([x,y])=>[y,x]));
const eastHighlanderCenter=Array.from({length:43},(_,i)=>{
  const x=406+10*i;
  const edgesY=eastHighlanderEdges.flatMap(([a,b])=>{const y=sidewalkAtY([a,b],x);return Number.isFinite(y)?[y]:[]});
  return [x,(Math.min(...edgesY)+Math.max(...edgesY))/2];
});
const stirling=community.roads.find(({name})=>name==='Stirling Drive').path;
const snyder=community.roads.filter(({name})=>name==='Snyder Way').map(({path})=>path);
const [alasdairWest,aberdeen,macGregor,wallace,pabst,glencoe,lagom,commerce,parkway]=
  ['Alasdair Drive','Aberdeen Place','MacGregor Road','Wallace Loop','Pabst Road','Glencoe Lane','Lagom Way',
    'Commerce Street','Oconomowoc Parkway'].map(name=>community.roads.find(road=>road.name===name).path);
const scotsland=community.roads.filter(({name})=>name==='Scotsland Lane').map(({path})=>path);
const olde=community.roads.filter(({name})=>name==='Olde Highlander Drive').map(({path})=>path);
const localHighlander=[1,3,2].flatMap(i=>pathCenters(neighborhood.roads[i].sides));
const localAlasdair=pathCenters(neighborhood.roads[0].sides);
// Speeds are in feet per second: 31 is about 21 mph, 36 is the 25 mph residential limit.
const leg=(path,speed,from,to)=>({path:NeighborhoodMotion.slicePath(path,from,to),speed});
const fromNorth=[leg(snyder[0],40,null,[983,294]),leg(olde[1],31,[983,283],[854,346]),
  leg(eastHighlanderCenter,34,[826,375],[406,536])];
const alasdairRun=[...fromNorth,leg(localHighlander,34,[403,536],[254,534]),leg(localAlasdair,29,[254,517],[-351,183]),
  leg([[-351,183],[-468,177],[-585,172]],29)];
const southExit=[leg(snyder[1],40,[1280,2392],null),leg(parkway,48,[1533,3425],null)];
const highlanderRun=[...fromNorth,leg(localHighlander,36,[403,536],[-152,530]),leg(olde[0],36,[-152,530],[1244,2406])];
const macGregorBend=[[-585,172],[-610,176],[-624,192],[-629,216],[-630,260],[-635,330],[-641,395],[-653,465],
  [-675,540],[-703,604]];
/* Vehicle mix for a Wisconsin suburb: about a third SUVs and minivans, a third crossovers and the rest
   sedans, wagons and compacts, in common paint colors, each a little bigger or smaller than the next. */
const paintColors=['#d8d5ca','#9fa6aa','#2f3436','#365568','#a54c45','#738979','#727481','#c2a680','#eeeeea',
  '#5b3e3a','#27435e','#8d8f8c','#3e5a49','#b79a6a'];
const shapeMix=['suv','sedan','crossover','suv','compact','crossover','sedan','minivan','suv','wagon','sedan','crossover'];
const sizeMix=[.97,1,1.03,.99,1.05,1.01,.96,1.02];
const driverLooks=Array.from({length:42},(_,i)=>({color:paintColors[(i*5+2)%paintColors.length],
  variant:shapeMix[(i*7+i%3)%shapeMix.length],scale:sizeMix[(i*3+1)%sizeMix.length]}));
const cyclistLooks=[{color:'#b9573f',pants:'#2f3a44'},{color:'#d0a43c',pants:'#3a3f3d'},{color:'#4d6f9a',pants:'#303236'}];
/* Estimated busiest-hour volumes, vehicles per hour in each direction, for a Wisconsin subdivision
   still building out; not traffic counts. `profile` names the daily curve in activityProfile(). */
const streetRoutes=[
  {id:'parkway',flow:160,lane:11,profile:'arterial',parts:[leg(parkway,51)]},
  {id:'snyder',flow:44,profile:'collector',parts:[leg(snyder[0],40),leg(snyder[1],40),leg(parkway,48,[1533,3425],[-2051,3356])]},
  {id:'highlander',flow:40,profile:'collector',parts:[...highlanderRun,...southExit]},
  {id:'pabst',flow:30,profile:'collector',parts:[leg(snyder[0],40),leg(pabst,44)]},
  {id:'commerce',flow:15,profile:'collector',parts:[leg(commerce,34,[2999,2561],[2377,1667]),leg(pabst,40,[2377,1667],[1577,1728]),
    leg(snyder[1],40),leg(parkway,48,[1533,3425],null)]},
  {id:'alasdair',flow:13,parts:[...alasdairRun,leg([[-585,172],[-693,165]],29),
    leg(alasdairWest,29,[-693,165],[-967,160]),leg(aberdeen,29,[-967,150],[-1184,1150]),
    leg(scotsland[0],29,[-1167,1250],[-1173,1428]),leg(scotsland[1],31),
    leg(olde[0],36,[-440,1633],[1244,2406]),...southExit]},
  {id:'condos',flow:9,parts:[...alasdairRun,leg(macGregorBend,29),leg(macGregor,31),
    leg(scotsland[1],31,[-834,1589],null),leg(stirling,27,[-440,1633],[190,1741]),leg(wallace,22),
    leg(stirling,27,[351,1820],[210,2150]),leg(olde[0],36,[210,2150],[1244,2406]),...southExit]},
  {id:'lagom',flow:6,parts:[leg(snyder[1],40,[1538,3411],[1280,2392]),leg(olde[0],34,[1244,2406],[1102,2459]),
    leg(lagom,27),leg(glencoe,27,[466,2367],[1033,2475]),leg(olde[0],34,[1033,2475],[1244,2406]),
    leg(snyder[1],40,[1280,2392],[1577,1728]),leg(pabst,44)]}
].flatMap(({id,flow,lane=6.4,profile='local',parts})=>[
  {id,flow,lane,profile,parts,looks:driverLooks},
  {id:id+'-back',flow,lane,profile,looks:driverLooks,
    parts:parts.slice().reverse().map(({path,speed})=>({path:path.slice().reverse(),speed}))}
]);
// A few road cyclists keep to the right of the car lane on the wider collector streets.
const cyclingParts=[...highlanderRun,leg(snyder[1],36,[1280,2392],null)];
const cyclingRoutes=[cyclingParts,cyclingParts.slice().reverse().map(({path,speed})=>({path:path.slice().reverse(),speed}))]
  .map((parts,i)=>({id:'road-bike'+i,kind:'bike',flow:5,lane:11.4,looks:cyclistLooks,
    parts:parts.map(({path})=>({path,speed:17}))}));
const walkingFamily=[
  {scale:1,color:'#57768b',pants:'#3f4647',skin:'#c99e80',hair:'#493830',offset:-1.1},
  {scale:.95,color:'#ad695b',pants:'#3d4c62',skin:'#966e52',hair:'#302922',offset:1.1,along:-.7},
  {scale:.68,color:'#d6aa5d',pants:'#49577e',skin:'#b88963',hair:'#513932',offset:.2,along:-3.2}
];
const solo=(color,skin,hair,scale=1)=>[{scale,color,skin,hair}];
const trail=(path,more)=>({kind:'walk',layer:'trail',path,speed:4.2,rest:10,half:3.5,offset:1.1,...more});
const walk=(path,more)=>({kind:'walk',layer:'walk',path,speed:4.3,rest:11,half:2.4,offset:.7,...more});
const pair=(a,b)=>[{...a,offset:-.8},{...b,offset:.8,along:-.5}];
/* `persona` names a neighbor you can talk to (data/neighbors.js, js/neighbors.js).
   Trails by the homes, pond and amenities are busiest; the planned northwest and
   cross-neighborhood trails get only a few people. All counts are estimates. */
const strollers=[
  trail(mainRearTrail,{speed:4.0,phase:101,rest:13,people:walkingFamily,persona:'brennans'}),
  trail(mainRearTrail,{speed:4.65,phase:184,people:solo('#b98a64','#8a6148','#2c2928',1.04)}),
  trail(mainRearTrail,{kind:'bike',speed:13,phase:36,color:'#507d7f'}),
  trail(basinLoop,{loop:true,speed:4.25,phase:33,people:walkingFamily.slice(0,2)}),
  trail(basinLoop,{loop:true,speed:8.6,phase:210,people:solo('#c05f4d','#c99e80','#6a4a31'),persona:'dev'}),
  trail(basinLoop,{loop:true,speed:4.4,phase:290,people:solo('#6d8fa5','#966e52','#302922')}),
  trail(pondLoop,{loop:true,speed:4.15,phase:86,people:solo('#79758f','#8f684f','#2f2a27',1.02),persona:'harriet'}),
  trail(pondLoop,{loop:true,speed:3.8,phase:240,people:pair(walkingFamily[1],walkingFamily[2])}),
  trail(pondApproach,{speed:4.3,phase:10,rest:8,people:solo('#86864c','#c39879','#473a35'),persona:'gus'}),
  trail(communityGreenway[4].path,{speed:4.4,phase:130,people:pair(walkingFamily[0],walkingFamily[1])}),
  trail(communityGreenway[4].path,{kind:'bike',speed:14,phase:470,color:'#8c5b86'}),
  trail(crossNeighborhood.path,{speed:4.5,phase:75,people:solo('#5f8a63','#b88963','#513932')}),
  walk(streetSidewalk,{speed:4.1,phase:102,rest:14,people:solo('#a86a62','#aa7758','#34302d',.98),persona:'priya'}),
  walk(streetSidewalk,{speed:4.45,phase:352,color:'#607a61'}),
  walk(southSidewalk,{speed:4.2,phase:188,people:solo('#d8b45f','#c99e80','#8a6a3e'),persona:'walt'}),
  walk(highlanderWalks[0],{speed:8.4,phase:41,people:solo('#40808c','#8a6148','#2c2928')}),
  walk(highlanderWalks[1],{speed:4.35,phase:265,color:'#9a6f9c'}),
  walk(highlanderWalks[3],{speed:4.1,phase:57,color:'#b5655a'}),
  {kind:'walk',layer:'amenities',path:amenityModel.paths.find(path=>path.asphalt).path,half:3,offset:.9,
    speed:3.9,phase:8,rest:9,people:pair(walkingFamily[1],walkingFamily[2]),persona:'jen-tasha'},
  {kind:'walk',layer:'amenities',path:amenityModel.paths[1].path,half:3,offset:.6,
    speed:4.45,phase:23,rest:10,color:'#768e7c'},
  {kind:'walk',layer:'social',path:[[1105,1156],[1117,1059],[1119,1048],[1119,1020],[1118,992],[1125,974]],
    half:3,offset:.4,speed:4.3,phase:16,rest:12,people:pair(walkingFamily[0],walkingFamily[1]),persona:'ron-mo'}
];
// Pavement pieces bucketed into 100 ft squares, so path checks only test nearby ones.
const pavementCells=new Map();
streetSurfaces.forEach((surface,i)=>{
  const {minX,maxX,minY,maxY}=streetBoxes[i];
  for(let x=Math.floor(minX/100);x<=Math.floor(maxX/100);x++)
    for(let y=Math.floor(minY/100);y<=Math.floor(maxY/100);y++){
      const key=x+','+y;
      if(!pavementCells.has(key))pavementCells.set(key,[]);
      pavementCells.get(key).push({surface,box:streetBoxes[i]});
    }
});
const onPavement=point=>(pavementCells.get(Math.floor(point[0]/100)+','+Math.floor(point[1]/100))||[])
  .some(({surface:[outer,...holes],box})=>point[0]>=box.minX&&point[0]<=box.maxX&&point[1]>=box.minY&&
    point[1]<=box.maxY&&inside(point,outer)&&!holes.some(hole=>inside(point,hole)));
// Side-street approaches that stop before joining the busier street (illustrative controls).
const stopJunctions=[
  {at:[983,288],stop:[[930,322]]},
  {at:[254,533],stop:[[251,478]]},
  {at:[-627,173],stop:[[-630,230]]},
  {at:[-825,1592],stop:[[-808,1537]]},
  {at:[-443,1633],stop:[[-498,1624],[-388,1634]]},
  {at:[210,2150],stop:[[255,2138]]},
  {at:[1577,1728],stop:[[1632,1734]]},
  {at:[1266,2398],stop:[[1214,2412]]},
  {at:[2377,1668],stop:[[2373,1723]]},
  {at:[1535,3424],stop:[[1538,3368]]}
];
/* More people out on the shared paths during busy hours (higher rank means they only appear when
   the hour and the device budget allow). Counts are estimates. */
const extraStrollers=[
  walk(streetSidewalk,{speed:4.3,phase:610,rest:12,people:solo('#5d7fa3','#c99e80','#46362f'),rank:.3}),
  walk(streetSidewalk,{speed:8.9,phase:777,people:solo('#c9574b','#8a6148','#2c2928'),rank:.36}),
  walk(southSidewalk,{speed:4.05,phase:430,rest:15,people:pair(walkingFamily[0],walkingFamily[2]),rank:.33}),
  walk(highlanderWalks[0],{speed:4.2,phase:690,people:solo('#6c8a5b','#b88963','#513932'),rank:.38}),
  walk(highlanderWalks[1],{speed:4.5,phase:150,people:solo('#9b7a52','#c39879','#473a35'),rank:.4}),
  walk(highlanderWalks[2],{speed:4.3,phase:320,people:solo('#7a6f93','#966e52','#302922'),rank:.42}),
  walk(highlanderWalks[3],{speed:4.25,phase:512,people:pair(walkingFamily[1],walkingFamily[2]),rank:.44}),
  trail(basinLoop,{loop:true,speed:4.3,phase:140,people:solo('#b86f55','#c99e80','#34302d'),rank:.34}),
  trail(basinLoop,{loop:true,speed:9.1,phase:380,people:solo('#3f7f8a','#8a6148','#2c2928'),rank:.46}),
  trail(pondLoop,{loop:true,speed:4.0,phase:12,people:walkingFamily.slice(0,2),rank:.37}),
  trail(mainRearTrail,{kind:'bike',speed:12.5,phase:260,color:'#b9573f',rank:.41}),
  trail(mainRearTrail,{speed:4.2,phase:420,rest:12,people:solo('#8a9a6b','#aa7758','#2f2a27'),rank:.39})
];
/* People who live on a street walk out through the garage or front door, down the driveway and along
   the sidewalk (or the curb, where there is none), then back inside for a long stay. */
const sidewalkNetwork=[streetSidewalk,southSidewalk,...highlanderWalks];
const sidewalkTracks=sidewalkNetwork.map(path=>NeighborhoodMotion.makeTrack(path));
const shirtColors=['#57768b','#ad695b','#6d8fa5','#79758f','#86864c','#c05f4d','#5f8a63','#d6aa5d','#8a7f9c','#40808c'];
const skinTones=['#c99e80','#966e52','#b88963','#8a6148','#c39879','#aa7758'];
const hairTones=['#493830','#302922','#513932','#2c2928','#6a4a31','#8a6a3e'];
const pickBy=(list,key)=>list[Math.floor(hashText(key)*list.length)];
function hashText(text){let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;}
function householdWalker(entry){
  const {drive,id}=entry,r=salt=>hashText(id+':'+salt);
  if(r('walks')>.42)return null;
  const toward=(a,b,d)=>{const l=dist(a,b)||1;return [a[0]+(b[0]-a[0])/l*d,a[1]+(b[1]-a[1])/l*d];};
  const middle=mid(entry.door,entry.out);
  // Down the left edge of the driveway as seen from the street, inside the paving.
  const start=toward(toward(drive[0],drive[3],2),middle,1.6),curb=toward(toward(drive[3],drive[0],2.4),middle,1.6);
  let path=[start,curb];
  let best=null;
  sidewalkTracks.forEach((track,k)=>{
    for(let d=0;d<=track.length;d+=4){
      const p=track.sample(d),gap=Math.hypot(p.x-curb[0],p.y-curb[1]);
      if(gap<30&&(!best||gap<best.gap))best={gap,k,d};
    }
  });
  const reach=90+130*r('reach');
  if(best){
    const track=sidewalkTracks[best.k],sign=r('way')<.5?1:-1;
    for(const way of [sign,-sign]){
      const stretch=[];
      for(let d=best.d;d>=0&&d<=track.length&&Math.abs(d-best.d)<=reach;d+=4*way){const p=track.sample(d);stretch.push([p.x,p.y]);}
      if(stretch.length>=6){path=[start,curb,...stretch];break;}
    }
  }
  if(path.length===2){
    // No sidewalk: a short walk to the mailbox and along the curb line.
    const side=[-(curb[1]-start[1]),curb[0]-start[0]],l=Math.hypot(...side)||1,way=r('way')<.5?1:-1;
    const far=[curb[0]+side[0]/l*way*26,curb[1]+side[1]/l*way*26];
    if(onPavement(far)||onPavement([curb[0]+side[0]/l*way*13,curb[1]+side[1]/l*way*13]))return null;
    path=[start,curb,far];
  }
  const person=(k,scale=1)=>({scale,color:pickBy(shirtColors,id+':c'+k),pants:pickBy(['#3f4647','#384550','#49577e','#3d4c62'],id+':p'+k),
    skin:pickBy(skinTones,id+':s'+k),hair:pickBy(hairTones,id+':h'+k)});
  const people=r('pair')<.22?[{...person(0),offset:-.8},{...person(1,.7),offset:.8,along:-.6}]:[person(0)];
  return {seed:id,kind:'walk',layer:'walk',path,speed:3.9+.9*r('speed'),rest:6+12*r('rest'),homeRest:240+900*r('home'),
    phase:r('phase')*4000,half:2.2,offset:.5,people,rank:.45+.55*r('rank')};
}
/* One entry per home with a mapped driveway: its garage door, the street end of the driveway and the
   direction the door faces. Which plan and colors a home has is illustrative, so these are too. */
function neighborhoodHomeEntries(){
  const homes=[...neighborhoodCatalog.detached,...contextBuildings.flatMap(b=>b.home??[])];
  return homes.filter(home=>home.drive).map((home,i)=>{
    const d=home.drive,door=mid(d[0],d[1]),out=mid(d[2],d[3]);
    let ahead=[-(d[1][1]-d[0][1]),d[1][0]-d[0][0]];
    const l=Math.hypot(...ahead)||1;ahead=ahead.map(v=>v/l);
    if(ahead[0]*(out[0]-door[0])+ahead[1]*(out[1]-door[1])<0)ahead=ahead.map(v=>-v);
    return {id:'u'+(home.id??i),door,out,ahead,drive:d,doorColor:home.profile?.garageColor??'#bdbab0',looks:driverLooks};
  });
}
function buildNeighborhoodWorld(){
  const entries=neighborhoodHomeEntries();
  return NeighborhoodMotion.createWorld({
    routes:[...streetRoutes,...cyclingRoutes],walkers:[...strollers,...extraStrollers,...entries.flatMap(e=>householdWalker(e)??[])],
    homes:entries,junctions:stopJunctions,onStreet:onPavement,pinch:[[852,366],[1262,2402]],
    slowAt:[...trailCrossings.crossings,...pondCrossing.crossings].map(({center})=>center)
  });
}
let neighborhoodWorld=buildNeighborhoodWorld();
// Changing a house plan moves its driveway and garage, so the households are rebuilt.
function refreshNeighborhoodWorld(){neighborhoodWorld=buildNeighborhoodWorld();}
const poolRipples=[amenityModel.main,amenityModel.splash].flatMap((ring,index)=>{
  const axes=[0,1].map(k=>ring.map(p=>p[k]));
  const low=axes.map(axis=>Math.min(...axis)),high=axes.map(axis=>Math.max(...axis));
  const glints=[];
  for(let i=0;i<130&&glints.length<19;i++){
    const x=low[0]+(high[0]-low[0])*((i*.618034+index*.14)%1);
    const y=low[1]+(high[1]-low[1])*((i*.414214)%1);
    const length=1.2+(i%4)*.48;
    const endpoints=[[x-1,y-.4],[x+length+1,y+.5]];
    if(endpoints.every(point=>inside(point,ring)&&!inside(point,amenityModel.peninsula)))
      glints.push({x,y,length,phase:i*2.07});
  }
  return glints;
});
const neighborhoodClockKey='fieldplan-neighborhood-clock';
const savedNeighborhoodClock=read(neighborhoodClockKey,0);
const neighborhoodStart=Number.isFinite(savedNeighborhoodClock)&&savedNeighborhoodClock>0&&savedNeighborhoodClock<=Date.now()
  ?savedNeighborhoodClock:Date.now();
if(neighborhoodStart!==savedNeighborhoodClock)write(neighborhoodClockKey,neighborhoodStart);
function neighborhoodTime(){
  return displayPrefs.activity&&!reducedMotion.matches?Math.max(0,(Date.now()-neighborhoodStart)/1000):0;
}
const bikeBumps=new Map();
let nextBikeBump=0;
// People and drivers react to the explorer only while they are out in the neighborhood.
function explorerObstacle(){
  if(!walkView.active||game.screen!=='explore'||game.seat||hillRide)return null;
  return {x:walkView.point[0],y:walkView.point[1]};
}
/* Estimated daily rhythm, 0 to 1 against the busiest hour on a weekday: [hour, share] pairs, blended
   in between. Through streets peak with the commute; side streets and walking peak around dinner. */
const activityCurves={
  arterial:[[0,.1],[5,.12],[6,.55],[7.5,1],[9,.7],[11,.55],[13,.6],[15,.8],[17,1],[19,.6],[21,.3],[24,.1]],
  collector:[[0,.07],[5,.1],[6.5,.5],[8,.95],[10,.5],[12,.55],[14,.55],[16,.9],[17.5,1],[19,.6],[21,.25],[24,.07]],
  local:[[0,.05],[5,.08],[7,.5],[8,.7],[10,.4],[12,.5],[15,.6],[17,1],[19,.7],[21,.3],[23,.1],[24,.05]],
  walkers:[[0,.05],[5,.1],[6.5,.45],[8,.5],[10,.45],[12,.5],[15,.6],[17,.9],[18.5,1],[20,.55],[21.5,.2],[24,.05]]
};
function activityProfile(name,hour){
  const curve=activityCurves[name];
  for(let i=1;i<curve.length;i++)if(hour<=curve[i][0]){
    const [h0,v0]=curve[i-1],[h1,v1]=curve[i],t=(hour-h0)/(h1-h0||1);
    return v0+(v1-v0)*t;
  }
  return curve.at(-1)[1];
}
/* Hour of the neighborhood's day, 0 to 24. The day-night system can replace this by assigning
   window.neighborhoodHourSource = () => hours; until then it follows the visitor's clock. */
function neighborhoodHour(){
  const source=window.neighborhoodHourSource;
  const hour=typeof source==='function'?source():NaN;
  if(Number.isFinite(hour))return ((hour%24)+24)%24;
  const now=new Date();
  return now.getHours()+now.getMinutes()/60;
}
/* Most vehicles on the map at once, and the share of walkers allowed, by graphics setting; phones get
   less. These are performance budgets, not claims about the neighborhood. */
function activityBudget(){
  const level=$('graphics')?.value||'balanced';
  const phone=window.OHDevice?.profile?.phone||window.innerWidth<=760;
  const budgets={high:{cap:52,walkers:1},balanced:{cap:38,walkers:.85},light:{cap:20,walkers:.55},classic:{cap:20,walkers:.5}};
  const base=budgets[level]||budgets.balanced;
  // Light and Classic are already the phone-sized budgets; Balanced and High get trimmed on a phone.
  return phone&&(level==='balanced'||level==='high')?{cap:Math.round(base.cap*.7),walkers:base.walkers*.7}:base;
}
let activityFocus=null;
function activityDensity(){
  const hour=neighborhoodHour(),budget=activityBudget();
  return {hour,cap:budget.cap,
    carScale:{arterial:activityProfile('arterial',hour),collector:activityProfile('collector',hour),local:activityProfile('local',hour)},
    walkerScale:Math.min(budget.walkers,activityProfile('walkers',hour)),
    trips:Math.max(.08,activityProfile('local',hour)),focus:activityFocus};
}
// Share of each regional route's busiest-hour traffic drawn now: highways, county roads, side streets, people.
function regionLevels(){
  const hour=neighborhoodHour();
  return [activityProfile('arterial',hour),activityProfile('collector',hour),activityProfile('local',hour),activityProfile('walkers',hour)];
}
function liveActivity(time,layers){
  const now=performance.now()/1000,held=new Set(),paused=new Set();
  for(const [id,flight] of bikeBumps){
    if(now>flight.start+flight.duration+1.25)bikeBumps.delete(id);
    else if(now<flight.start+flight.duration)held.add(flight.group);
  }
  const greeting=game.greeting;
  if(greeting&&performance.now()-greeting.time<2300)paused.add(greeting.id.replace(/-\d+$/,''));
  // A neighbor you are talking to stops and turns to face you (js/neighbors.js).
  const talking=typeof Neighbors!=='undefined'?Neighbors.group:null;
  if(talking)paused.add(talking);
  let actors=neighborhoodWorld.sample(time,layers,{player:explorerObstacle(),held,paused,density:activityDensity()});
  if(talking&&walkView.active){
    const [px,py]=walkView.point;
    actors=actors.map(a=>a.group===talking?{...a,yaw:Math.atan2(px-a.x,py-a.y)}:a);
  }
  if(!bikeBumps.size)return actors;
  return actors.map(actor=>{
    const flight=bikeBumps.get(actor.id);
    return flight&&now<flight.start+flight.duration?bouncingActor(actor,flight,now):actor;
  });
}
function bouncingActor(actor,flight,now){
  const age=Math.max(0,now-flight.start),main=flight.duration*.74;
  const u=Math.min(1,age/main),bounce=Math.max(0,(age-main)/(flight.duration-main));
  const arc=4*u*(1-u),hop=4*bounce*(1-bounce);
  const kick=flight.drift*arc*arc;
  return {...actor,x:actor.x+flight.dx*kick,y:actor.y+flight.dy*kick,
    yaw:actor.yaw+flight.spin*(u*u*(3-2*u)),
    bumpLift:flight.height*(arc+.13*hop),bumpTilt:flight.tilt*(Math.sin(u*Math.PI)*Math.cos(u*Math.PI*3)+hop*.12),
    moving:false,speed:0};
}
function bikeImpactFraction(start,end,actor,seconds){
  const sin=Math.sin(actor.yaw),cos=Math.cos(actor.yaw);
  const local=([x,y])=>[(y-actor.y)*sin-(x-actor.x)*cos,(x-actor.x)*sin+(y-actor.y)*cos];
  const a=local(start),b=local(end);
  a[1]+=Math.min(5.5,(actor.speed||0)*seconds);
  const car=actor.kind==='car',personScale=actor.scale||1;
  const bodyScale=actor.scale||1;
  const long={compact:7.05,suv:9,crossover:8.3,minivan:8.8}[actor.variant]||7.8;
  const half=[car?3.65*bodyScale+(actor.variant==='suv'||actor.variant==='minivan'?.2:0):.54*personScale+.45,car?long*bodyScale:
    actor.kind==='bike'?2.45:.45*personScale+.55];
  let near=0,far=1;
  for(let i=0;i<2;i++){
    const delta=b[i]-a[i];
    if(Math.abs(delta)<.0001){
      if(Math.abs(a[i])>half[i])return Infinity;
      continue;
    }
    const p=(-half[i]-a[i])/delta,q=(half[i]-a[i])/delta;
    near=Math.max(near,Math.min(p,q));far=Math.min(far,Math.max(p,q));
    if(near>far)return Infinity;
  }
  return near;
}
function tryBikeBump(start,end,seconds){
  if(game.screen!=='explore'||!displayPrefs.activity)return false;
  const now=performance.now()/1000;
  if(now<nextBikeBump)return false;
  const time=neighborhoodTime(),dx=Math.sin(walkView.yaw),dy=Math.cos(walkView.yaw);
  const nose=([x,y])=>[x+dx*1.15,y+dy*1.15];
  const a=nose(start),b=nose(end);
  let target=null,nearest=Infinity;
  for(const actor of liveActivity(time,layers)){
    if(bikeBumps.has(actor.id)||dist(b,[actor.x,actor.y])>18)continue;
    const contact=bikeImpactFraction(a,b,actor,seconds);
    if(contact<nearest){nearest=contact;target=actor;}
  }
  if(!target)return false;
  const car=target.kind==='car',quiet=reducedMotion.matches;
  const duration=quiet?1:car?2.1:1.82;
  bikeBumps.set(target.id,{start:now,duration,group:target.group,dx,dy,
    height:quiet?1.4:car?21:16,drift:quiet?0:car?4.5:3,
    spin:quiet?0:Math.PI*(car?2:4)*(target.x<end[0]?-1:1),tilt:quiet?0:car?.73:.48});
  nextBikeBump=now+.56;
  gameToast('Owww!');
  if(explorerAudio.isEnabled()){
    const side=-Math.cos(walkView.yaw)*(target.x-end[0])+Math.sin(walkView.yaw)*(target.y-end[1]);
    void explorerAudio.cartoonOuch(car?.79:target.scale<.85?1.42:1.11,Math.max(-.8,Math.min(.8,side*.16)));
  }
  return true;
}
function treeBreeze(time,x,y){
  const phase=x*.071+y*.059;
  return .25*(Math.sin(time*1.11+phase)-Math.sin(phase));
}
/* An opening garage door: a dark (or lit, after dusk) opening just in front of the painted door, with
   the door's panel rolling up from the bottom. Vehicles driving in disappear into the opening. */
function drawGarageDoor({a,b,out,open,color},put,terrain,lit){
  const z0=terrain((a[0]+b[0])/2,(a[1]+b[1])/2),low=.15,high=7.4;
  const at=(t,z,off)=>[a[0]+(b[0]-a[0])*t+out[0]*off,a[1]+(b[1]-a[1])*t+out[1]*off,z0+z];
  put([at(0,low,.14),at(1,low,.14),at(1,high,.14),at(0,high,.14)],lit?'#d9c486':'#1c1f22');
  const bottom=low+(high-low)*open*.97;
  put([at(0,bottom,.2),at(1,bottom,.2),at(1,high,.2),at(0,high,.2)],color||'#bdbab0');
  for(const z of [bottom+.1,bottom+(high-bottom)*.5])if(z<high-.4)
    put([at(0,z,.23),at(1,z,.23),at(1,z+.09,.23),at(0,z+.09,.23)],'#8d8a80');
}
function drawNeighborhoodActivity(time,eye,terrain,put,visible=()=>true){
  gameSceneProps(eye,terrain,put,visible);
  // The playground's belt swing is drawn here (it moves), so it is drawn even with activity off.
  if(layers.amenities)PoolLife.playground(time,eye,terrain,put,visible,displayPrefs.activity);
  if(!displayPrefs.activity)return;
  activityFocus={x:eye[0],y:eye[1]};
  // Garage lights follow the same sky as the windows and streetlights (world-env.js).
  const lit=typeof WorldEnv!=='undefined'?WorldEnv.get().lightsOn:(()=>{const hour=neighborhoodHour();return hour<6.5||hour>=18.5;})();
  for(const door of neighborhoodWorld.doors()){
    const cx=(door.a[0]+door.b[0])/2,cy=(door.a[1]+door.b[1])/2;
    if(dist(eye,[cx,cy])<420&&visible([cx,cy,4],12))drawGarageDoor(door,put,terrain,lit);
  }
  for(const actor of liveActivity(time,layers)){
    const car=actor.kind==='car',distance=dist(eye,[actor.x,actor.y]);
    if(distance<(car?1150:640)&&visible([actor.x,actor.y,3+(actor.bumpLift||0)],car?10:5))
      NeighborhoodMotion.drawActor({...actor,far:distance>(car?175:115),waving:gameWave(actor.id)},
        put,terrain,reducedMotion.matches);
  }
  // Families, kids and the biergarten crowd at The Social (hill-folk.js).
  if(layers.social&&dist(eye,social.center)<900)
    for(const actor of HillFolk.sample(time,eye,terrain,visible,activityBudget().walkers))
      NeighborhoodMotion.drawActor(actor,put,terrain,reducedMotion.matches);
  if(!layers.amenities||dist(eye,amenities.center)>390)return;
  PoolLife.draw(time,eye,terrain,put,visible);
  PoolLife.courtGame(time,eye,terrain,put,visible);
  for(const {x,y,length,phase} of poolRipples){
    const wave=Math.sin(time*1.8+phase),micro=Math.cos(time*.95+phase)*.47;
    const u=x+micro,v=y+wave*.28;
    const light=wave>.33?'#92d0d9':wave<-.40?'#52aabd':'#6bbcc9';
    put([[u,v],[u+length,v-.12],[u+length+.05,v-.045],[u,v+.058]].map(([a,b])=>[a,b,terrain(a,b)+.075]),light);
  }
}
function refreshNeighborhoodActivity(){
  const classic=$('graphics').value==='classic';
  // Zoomed out past the neighborhood, only the regional traffic moves: keep drawing, but less often.
  const regional=!classic&&displayPrefs.activity&&typeof gpuCache!=='undefined'&&gpuCache?.region;
  const far=camera.distance>950;
  if(document.hidden||hillRide||!view3D||(!displayPrefs.activity&&!WorldEnv.animating())||walkView.frame!==null||
    moving3D||$('dialog').open||far&&!regional)return;
  if(reducedMotion.matches&&!bikeBumps.size)return;
  const now=performance.now();
  if(now<nextActivityDraw)return;
  draw3D(false);
  const spent=performance.now()-now;
  nextActivityDraw=now+Math.max(classic?165:far?120:70,spent*(classic?3.2:far?3:2.4));
}
let nextActivityDraw=0;
setInterval(refreshNeighborhoodActivity,70);

