/* Olde Highlander Explorer: basement-bar.js (data). "Bar + rec": the other layout for a finished Lot 251 basement.
   A bar between the two posts of the front beam, stools looking north over the couch to the TV; ping pong beside them along the north
   wall; sink and fridge in a shallow recess behind the bar; the kids get the square room on the east.
   Loaded after basement-finished.js. The shell it shares with that design (south rooms, drywall ceilings, colors) is taken from there.
   Units and shared values: basement-shared.js. */
'use strict';
{
const F=OH_BASEMENT.designs.full,MECH_BACK=22.57;       // the recess wall stands in the gap between the two duct runs
OH_BASEMENT.designs.bar={
  ...F,
  colors:{...F.colors,rug:'#7c8a86',kidsRug:'#8fa9a1',kitchen:'#dfe3d6',board:'#33403c',popcorn:'#9c4a3c',glass:'#3a4147'},
  note:'Alternate concept over the 12/1/2026 plans; sizes approximate, not for construction',
  lining:F.lining.map(q=>q[0]==='y'&&q[1]===13.17?['y',13.17,1,MECH_BACK,1]:q),
  walls:[
    {rect:[25.2,20.05,33.71,20.43]},                    // mechanical, north (insulated), beside the furnace
    {rect:[25.2,20.43,25.58,22.92]},                    // the recess: its side
    {rect:[13,MECH_BACK,25.2,22.92]},                   // and its back
    ...F.walls.slice(3)],
  rooms:[[11,22.75,33.52,36.6],...F.rooms.slice(1,4),[25.39,20.24,33.52,22.75,0]],
  floors:[{rect:[13,1,43.93,20.05],kind:'plank',thick:.04},{rect:[13,20.05,25.3,22.6],kind:'plank',thick:.04},{rect:[15,3.3,24.2,12.7],kind:'carpet',color:'rug',thick:.07},
    {rect:[43.93,9,61,26.54],kind:'carpet',color:'carpet',thick:.06},{rect:[47.2,14.6,52.4,21.6],kind:'carpet',color:'kidsRug',thick:.09},...F.floors.slice(3)],
  strips:[[43.88,14.5,43.98,26.54],...F.strips.slice(2)],
  // --- posts: the bar's two in oak, two slim and painted by the landing; no padded ones, nobody runs here
  pads:{height:5.5,thick:.17,list:[]},
  wraps:{size:.52,slim:.38,list:[[21.44,14.23],[30.18,14.23],[39.46,26.77,'slim'],[43.93,26.77,'slim']]},
  hiddenPosts:F.hiddenPosts.filter(p=>p[0]!==23.1),     // that one is out in the mechanical room now
  lights:{...F.lights,
    tracks:[[15.5,4.6,23.5,4.6],[29.4,7.1,38,7.1],[32,16.8,42,16.8]],
    cylinders:[[15.5,21.3],[19.2,21.3],[22.9,21.3],[41.7,31.8],[47.2,24.5],[47.2,39.8],[47,31.8]],
    pendants:[[23.4,14.55],[25.8,14.55],[28.2,14.55],[37.4,23.4]],pendantZ:6.75,   // above the sightline from a stool to the TV
    lamp:[[19.5,5.5],[33.7,7.1],[25.8,14.6,6.7],[19.2,21.3],[37,16.8],[37.4,23.4,6.7],[41.7,31.8],[47.2,39.8],[48.5,13.4],[57,13.6],[49,22.6],[57,22.6],[36,42],[41.1,42],[55,38],[58.5,44]]},
  // --- rec: TV on the north wall, couch facing it, the bar right behind. side 'n': they face the other way from the other designs.
  tv:{x:19.6,wallY:1.17,inches:85,bottom:2.35,side:'n'},
  console:{x:19.6,w:6.2,d:1.25,h:1.35},
  couch:{x:19.6,backY:12.2,w:8,d:3.25,seat:1.45,back:2.75},
  ottoman:{x:19.6,y:6.6,w:3.6,d:2.0,h:1.35},
  lamps:[[14.7,11.6],[14.2,2.6]],lampHeight:5.1,
  pingpong:{rect:[29.2,4.6,38.2,9.6],height:2.5},
  balls:[[50.6,20.6,.36,'#c08457'],[54.9,16.3,.3,'#55615d']],
  // --- the bar: counter between the posts (dry: power only), cabinets on the couch side, knees on the south
  island:{rect:[21.72,13.0,29.9,15.7],body:[13.15,14.6],h:3.5,stools:[[22.9,16.15],[24.9,16.15],[26.8,16.15],[28.8,16.15]]},
  backBar:{rect:[13.17,20.45,25.2,MECH_BACK],h:3,sink:17.1,fridge:[21.2,23.2],popcorn:23.9},
  bench:{rect:[33.71,26.9,35.15,30.7],h:1.55},          // games and shoes, by the stairs
  gameTable:{x:37.4,y:23.4,r:1.75,h:2.45,chairs:[[35.1,23.4],[39.7,23.4],[37.4,21.1],[37.4,25.7]]},
  // --- kids: couch blocks, building table, toy cubbies south of the window, play kitchen, chalkboard
  playCouch:{rect:[46.4,9.35,52.6,12],h:1.1,back:2.3},
  nook:{table:[53.5,18.4,57.3,21],h:1.6,stools:[[52.7,19.7],[58,19.7],[55.4,17.6]],shelf:[59.58,17.4,60.83,25.6],shelfH:2.4},
  kids:{kitchen:[44.12,10.3,45.4,13.9],board:[51.8,58,1.4,5]},
  snackBar:null,bar:null,
  views:{couch:{at:[18,10.6,20.3,1.2,0.03],seated:true},pingpong:{at:[42.4,12.2,24,5.6,0.1]},stairs:{at:[49.1,28.7,33,14.2,0.05]},snackbar:{at:[33.2,18.9,20.6,14.4,0.12]}},
  areas:[[44,9,61,26.54,'Kids\' room'],[13,16.8,25.3,22.6,'Back bar'],[20.5,12.9,31,17.6,'Bar'],[13,1,26,13,'TV lounge'],[26,1,43.93,13.6,'Ping pong'],[33.52,20.1,41.2,26.8,'Game table'],[13,1,43.93,20.24,'Rec room'],[13,20.24,33.52,36,'Mechanical + storage'],
    [50.28,30.6,61.1,34.3,'Under-stair fort'],[32,36.85,39.17,49,'Full bath'],[39.17,36.85,42.94,49,'Closet'],[51.42,34.5,64,49,'Closed room'],[33.52,20,62,43.2,'Landing zone']],
  notes:{...F.notes,'Kids\' room':'Open to the landing and in view of the bar · egress window kept clear','Bar':'Built between the two posts · four stools look over the couch to the TV','Back bar':'Sink, fridge and shelves in a 2½ ft recess · the mechanical room is right behind it',
    'TV lounge':'TV on the north wall, about 10 ft from the couch','Ping pong':'About 4½ ft at each end: fine for family games, tight for hard play','Game table':'Cards and puzzles, between the stairs and the bar','Rec room':'Plank floor, black open joists'},
  labels:[
    [19.6,3.9,'TV lounge','12 × 12 ft'],[33.7,2.6,'Ping pong','17 × 12 ft'],[25.8,17.8,'Bar','4 stools'],[18.6,21.6,'Back bar','12 × 2½ ft',4],[37.4,23.4,'Game table','',3],[49.8,18.1,'Kids\' room','17 × 17 ft'],[22.5,30,'Mechanical + storage','about 245 sq ft'],
    [46.8,37,'Landing zone',''],[55.8,32.3,'Under-stair fort','',4.5],[36.1,45.4,'Full bath','6 × 11 ft'],[41.1,39.6,'Closet','3 × 11 ft'],[57,44.6,'Closed room','10 × 13 ft']]
};
}
