/* Olde Highlander Explorer: basement-bar.js (data). "Bar + rec": the other layout for a finished Lot 251 basement.
   A bar between the two posts of the front beam, flush with them on the TV side, stools looking north over a sectional to the TV; ping pong
   beside it, turned north-south; sink and a full-height fridge in a shallow recess behind the bar; the kids get the square room on the east.
   South half: a storage room whose north wall hides the two posts by the stairs (game-table booth on its other side), a cabinet with art
   facing the bottom step, a hall to the bath, an exercise room, and a wide open gear wall across from it where the other design has a closet.
   Loaded after basement-finished.js. The shell it shares with that design (south rooms, drywall ceilings, colors) is taken from there.
   Units and shared values: basement-shared.js. */
'use strict';
{
const F=OH_BASEMENT.designs.full,MECH_BACK=22.57;       // the recess wall stands in the gap between the two duct runs
OH_BASEMENT.designs.bar={
  ...F,
  colors:{...F.colors,rug:'#7c8a86',kidsRug:'#8fa9a1',kitchen:'#dfe3d6',board:'#33403c',popcorn:'#9c4a3c',glass:'#3a4147',accent:'#55615d',cabinetLight:'#dfe3d6',rubber:'#4a4d50',mat:'#7f9a93',totes:['#b9c4c9','#8fb0a0','#d8dad6','#d9b98c','#9fb3c0']},
  note:'Alternate concept over the 12/1/2026 plans; sizes approximate, not for construction',
  lining:F.lining.map(q=>q[0]==='y'&&q[1]===13.17?['y',13.17,1,MECH_BACK,1]:q),
  walls:[
    {rect:[25.2,20.05,33.71,20.43]},                    // mechanical, north (insulated), beside the furnace
    {rect:[25.2,20.43,25.58,22.92]},                    // the recess: its side
    {rect:[13,MECH_BACK,25.2,22.92]},                   // and its back
    ...F.walls.slice(3,7),
    {rect:[42.75,37.05,43.13,43.05],hole:{a:37.6,b:42.5,z0:0,z1:7}},   // gear wall: a 5 ft opening across from the exercise room's door
    ...F.walls.slice(8),
    {rect:[33.71,26.58,44.2,26.96]},                    // storage, north: under the beam, hides the posts at (39.5,26.8) and (43.9,26.8)
    {rect:[42,26.96,42.38,33]},                         // storage, east: set back 8 ft from the bottom step
    {rect:[33.71,32.62,42.38,33]}],                     // storage, south: the other side is the hall to the bath
  // the mechanical room's door moves 1.4 ft north, in line with the storage room's: a straight way out for equipment
  doors:[{...F.doors[0],hinge:[33.52,29.6]},F.doors[1],F.doors[3],{id:'storage',label:'storage room door',hinge:[42.19,32.5],shut:[0,-1],open:[-1,0],w:2.9,h:6.8}],
  ceilings:[...F.ceilings,[33.6,32.81,42.19,36.85],[33.6,26.9,42.1,32.7]],
  rooms:[[11,22.75,33.52,36.6],...F.rooms.slice(1,4),[25.39,20.24,33.52,22.75,0],[33.52,26.77,42.19,32.81]],
  floors:[{rect:[13,1,43.93,20.05],kind:'plank',thick:.04},{rect:[13,20.05,25.3,22.6],kind:'plank',thick:.04},{rect:[17.6,2.9,28.2,11.2],kind:'carpet',color:'rug',thick:.07},
    {rect:[43.93,9,61,22.5],kind:'carpet',color:'carpet',thick:.06},{rect:[50.3,22.5,61,26.54],kind:'carpet',color:'carpet',thick:.06},{rect:[43.93,22.5,50.3,26.54],kind:'plank',thick:.04},{rect:[47.2,14.6,52.4,21.6],kind:'carpet',color:'kidsRug',thick:.09},{rect:[51.42,34.53,62.34,48],kind:'carpet',color:'rubber',thick:.05},{rect:[39.17,36.85,43.17,48],kind:'plank',thick:.04},...F.floors.slice(5)],
  strips:[[43.88,14.5,43.98,22.5],[43.93,22.45,50.35,22.55],[50.25,22.5,50.35,26.54],F.strips[3],F.strips[5]],
  // --- posts: the bar's two in oak, the two by the landing inside the storage wall; no padded ones, nobody runs here
  pads:{height:5.5,thick:.17,list:[]},
  wraps:{size:.52,slim:.38,list:[[21.44,14.23],[30.18,14.23]]},
  hiddenPosts:[...F.hiddenPosts.filter(p=>p[0]!==23.1),[39.46,26.77],[43.93,26.77]],     // that one is out in the mechanical room now
  lights:{...F.lights,cans:[...F.lights.cans,[36,34.8],[40.4,34.8]],
    tracks:[[17.4,4.6,27.6,4.6],[34.6,6.2,40,6.2],[34.6,13.2,40,13.2],[32,16.8,42,16.8]],
    cylinders:[[15.5,21.3],[19.2,21.3],[22.9,21.3],[38,30.6],[47.2,24.5],[47.2,39.8],[47,31.8]],
    pendants:[[23.4,15.1],[25.8,15.1],[28.2,15.1],[36.2,23.8],[38.6,23.8]],pendantZ:6.75,   // above the sightline from a stool to the TV
    lamp:[[21.5,5.5],[36.6,8.6],[25.8,15.1,6.7],[19.2,21.3],[37,16.8],[37.4,23.4,6.7],[38,30.6],[38.3,34.9],[47.2,39.8],[48.5,13.4],[57,13.6],[49,22.6],[57,22.6],[36,42],[41.1,42],[55,38],[58.5,44]]},
  // --- rec: TV on the north wall, couch facing it, the bar right behind. side 'n': they face the other way from the other designs.
  tv:{x:22.6,wallY:1.17,inches:85,bottom:2.35,side:'n'},
  console:{x:22.6,w:6.2,d:1.25,h:1.35},
  couch:{x:22.1,backY:13.6,w:11,d:3.25,seat:1.45,back:2.75,chaise:[16.6,7.5,19.9]},   // a sectional: its return runs north from the west end (x0, y0, x1), 3.4 ft off the egress window's wall
  ottoman:{x:23.6,y:7.7,w:3.8,d:2.2,h:1.35},
  lamps:[[30.3,2.5],[14.2,2.6]],lampHeight:5.1,
  pingpong:{rect:[34.8,5.6,39.8,14.6],height:2.5},      // long side north-south
  balls:[[50.6,20.6,.36,'#c08457'],[54.9,16.3,.3,'#55615d']],
  // --- the bar: counter between the posts (dry: power only), its TV side flush with the posts and paneled, the sectional right behind it; knees on the south
  island:{rect:[21.72,13.95,29.9,16.35],body:[13.97,15.4],h:3.5,stools:[[22.9,16.8],[24.9,16.8],[26.8,16.8],[28.8,16.8]]},
  backBar:{rect:[13.17,20.45,25.2,MECH_BACK],h:3,sink:17.1,tall:[22.1,25.05],tallY:20.1,tallH:5.9,popcorn:21.1},
  bench:null,gameTable:null,
  // --- game table: a booth on the back of the storage wall, two chairs on the open side
  booth:{seat:[33.75,24.97,41.2,26.58],h:1.5,back:2.9,table:[34.7,22.45,39.9,25.25],tableH:2.5,chairs:[[35.9,21.85],[38.6,21.85]],art:[34.8,36.8,38.8]},
  // --- storage: shelves for lidded totes along the north wall, 3.6 ft clear between the two doors
  storageRoom:{shelves:[33.8,27,41.95,28.94],levels:5,h:7.1,rail:[34.2,38.9]},
  // --- facing the stairs: cabinet with art over it, under the boxed-in duct
  niche:{rect:[42.38,26.96,43.9,29.4],h:2.92,canopy:[42.38,26.96,44.2,33.1],canopyZ:7.8},
  hallArt:[33.71,33.75,35.9],
  // --- exercise room: treadmill along the north wall, weights and mirror on the east, floor space between. Clear of the sump and shutoff.
  study:null,
  gym:{treadmill:[52.2,34.85,58.2,37.65],tv:[34.95,37.45],weights:[60.75,38.9,62.12,43.1],mirror:[37.4,44.4],bench:[56.9,40.6,58,44.6],mat:[52.5,41.9,54.6,47.6],kettlebells:[55.4,47.2],ball:[56.9,46.9,.9]},
  // --- gear wall, the former closet: cabinets and open shelves along the west side, deep shelves for bulky things in the far end
  shelves:[],closetRod:false,
  gear:{wall:[39.35,37.1,40.7,43.6],h:7.3,base:2.9,far:[39.4,46,42.8,47.8]},
  // --- kids: couch blocks, building table, toy cubbies south of the window, play kitchen, chalkboard
  playCouch:{rect:[46.4,9.35,52.6,12],h:1.1,back:2.3},
  nook:{table:[53.5,18.4,57.3,21],h:1.6,stools:[[52.7,19.7],[58,19.7],[55.4,17.6]],shelf:[59.58,17.4,60.83,25.6],shelfH:2.4},
  kids:{kitchen:[44.12,10.3,45.4,13.9],board:[51.8,58,1.4,5]},
  snackBar:null,bar:null,
  views:{couch:{at:[23.4,12,22.8,1.2,0.03],seated:true},pingpong:{at:[42.2,17.6,25,5.5,0.1]},stairs:{at:[50.2,29.4,38,27.4,0.05]},snackbar:{at:[14.4,15.9,23.6,19.9,0.1]}},
  areas:[[44,9,61,26.54,'Kids\' room'],[13,17.6,25.3,22.6,'Back bar'],[20.5,13.9,31.5,18.3,'Bar'],[13,1,31.5,13.9,'TV lounge'],[31.5,1,43.93,18.5,'Ping pong'],[33.52,20.1,41.2,26.8,'Game table'],[33.52,26.8,42.19,32.8,'Storage room'],[33.52,32.8,42.38,36.85,'Hall'],[13,1,43.93,20.24,'Rec room'],[13,20.24,33.52,36,'Mechanical + storage'],
    [50.28,30.6,61.1,34.3,'Under-stair fort'],[32,36.85,39.17,49,'Full bath'],[39.17,36.85,42.94,49,'Gear wall'],[51.42,34.5,64,49,'Exercise room'],[33.52,20,62,43.2,'Landing zone']],
  notes:{...F.notes,'Kids\' room':'Open to the landing and in view of the bar · egress window kept clear','Bar':'Built between the two posts · flush with them on the TV side · four stools look over the sectional to the TV','Back bar':'Sink, full-height fridge and shelves in a 2½ ft recess · the mechanical room is right behind it',
    'TV lounge':'Sectional about 11 ft from the TV · the way to the egress window stays open','Ping pong':'About 4½ ft at the north end and 5 ft at the south: fine for family games, tight for hard play','Game table':'A booth for cards and puzzles; its wall hides the two posts by the stairs','Storage room':'About 15 large totes · straight through to the mechanical room, so keep the aisle clear','Hall':'About 3½ ft wide · the bath door stays out of sight of the bar',
    'Exercise room':'Rubber floor, treadmill, weights and a mat · no window, so plan for supply and return air · sump and water shutoff stay reachable','Gear wall':'Towels, mats and small weights across from the exercise room · bulky things in the far end','Rec room':'Plank floor, black open joists'},
  labels:[
    [22.6,3.9,'TV lounge','18 × 12 ft'],[37.3,2.9,'Ping pong','11 × 18 ft'],[27.2,18.4,'Bar','4 stools'],[17.6,21.6,'Back bar','12 × 2½ ft',4],[37.4,23.4,'Game table','',3],[37.6,30.9,'Storage room','8 × 5½ ft'],[49.8,18.1,'Kids\' room','17 × 17 ft'],[22.5,30,'Mechanical + storage','about 245 sq ft'],
    [46.8,37,'Landing zone',''],[55.8,32.3,'Under-stair fort','',4.5],[36.1,45.4,'Full bath','6 × 11 ft'],[41.1,40.6,'Gear wall','3½ × 11 ft'],[57,44.6,'Exercise room','10 × 13 ft']]
};
}
