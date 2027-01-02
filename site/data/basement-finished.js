/* Olde Highlander Explorer: basement-finished.js (data). "Alternate finish", the first finished concept for the Lot 251 basement (key `full`): walls, rooms, ceilings, a bath.
   Units and shared values: basement-shared.js. Warm white drywall, white oak, black accents. */
'use strict';
OH_BASEMENT.designs.full={
  colors:{
    wall:'#ebe6dc',wallCap:'#33383a',trim:'#f4f1ea',drywallCeiling:'#f1eee7',oak:'#cdb08a',oakDark:'#b8986f',door:'#f2efe8',
    carpet:'#9c9a96',plank:['#c3a47c','#b99a72','#caad87','#bfa077'],plankGap:'#96795a',tileA:'#d9d6cf',tileB:'#cfccc4',grout:'#aeaaa2',showerTile:'#e6e4de',
    padPlay:'#b3a48f',post:'#8d8274',counter:'#ece8df',counterTop:'#cdb08a',cabinet:'#3c4744',stone:'#e9e6df',sink:'#8f9599',fridge:'#232427',porcelain:'#f6f5f1',mirror:'#b9c6c9',
    sofa:'#8a7f72',sofaLight:'#978c7f',pillow:'#3d4946',ottoman:'#6c5b4a',console:'#b8986f',storage:'#cdb08a',storageInside:'#a98b64',bins:['#e4ddd0','#55615d','#c08457','#a9b3a5'],
    foamA:'#7f9a93',foamB:'#c9b58c',foamC:'#b9805c',table:'#2f6b57',runner:'#8f8b85',rail:'#cdb08a',wood:'#cdb08a',shelfBoard:'#cdb08a',cushion:'#7f9a93',fort:'#dfe3d6'
  },
  note:'The earlier finished concept over the 12/1/2026 plans; sizes approximate, not for construction',
  fort:true,                                            // opens the space under the stair's upper flight
  // --- walls. Foundation walls get furring and drywall over the foam: `furring` ft in front of it.
  furring:.17,
  lining:[                                              // finished faces along the foundation: [axis, fixed coordinate, from, to, which way the room is (+1/-1), height if not full]
    ['x',1.17,13,43,1],['y',13.17,1,26.58,1],['y',42.83,1,9.17,-1],['x',9.17,42.83,61,1],['y',60.83,9,26.54,-1],
    ['y',33.17,36.85,48,1],['x',47.83,33,43.17,-1],['y',43,43,48,-1],['x',43,42.94,52.05,-1],['y',52.05,43,48,1],['x',47.83,51.88,62.34,-1],['y',62.17,35.54,48,-1],['x',35.7,60.9,62.34,1],['y',60.83,34.5,35.7,-1],['y',60.83,30.62,34.15,-1,4.1]],
  // partitions [x0,y0,x1,y1]; doors are cut where a door's opening crosses them
  walls:[
    {rect:[25.2,20.05,33.71,20.43]},                    // mechanical, north (insulated), beside the furnace
    {rect:[25.2,20.43,25.58,26.58]},                    // its return: 3.2 ft clear of the furnace
    {rect:[13,26.58,25.58,26.96]},                      // set back to the beam for the nook; hides the beam and the post at (23.1,26.8)
    {rect:[33.33,20.43,33.71,36.65]},                   // mechanical, east; hides the post at (33.5,26.8)
    {rect:[43.74,9.17,44.12,14.5]},                     // TV room, short wall; hides the post at (43.9,14.2)
    {rect:[33,36.65,43.13,37.05]},                      // bath and closet, north; under the front beam, hides the post at (41.7,36.9)
    {rect:[39,37.05,39.35,47.83]},                      // bath / closet
    {rect:[42.75,37.05,43.13,43.05]},                   // closet, east
    {rect:[51.23,34.62,51.61,43.05]},                   // closed room, west; hides the post at (51.4,36.8)
    {rect:[59.32,34.15,61,34.62]},                      // closes the closed room off from under the stair landing
    {rect:[50.28,34.53,59.32,34.62]},{rect:[50.9,26.42,61,26.54]},{rect:[50.38,26.42,50.9,27.06]},   // drywall on the stair walls, and round the wood post
    {rect:[50.28,30.62,50.48,34.06],hole:{a:31.3,b:33.4,z0:0,z1:6}},   // fort front
    {rect:[57.75,30.33,61.04,30.62],top:4.1}],
  // hinge, direction of the shut leaf, direction of the open leaf
  doors:[
    {id:'mech',label:'mechanical room door',hinge:[33.52,31.0],shut:[0,1],open:[-1,0],w:2.9,h:6.8},
    {id:'bath',label:'bath door',hinge:[33.95,36.85],shut:[1,0],open:[0,1],w:2.67,h:6.8,start:true},
    {id:'closet',label:'closet door',hinge:[42.94,40.8],shut:[0,-1],open:[1,0],w:2.7,h:6.8},
    {id:'room',label:'closed room door',hinge:[51.42,38.1],shut:[0,1],open:[1,0],w:2.9,h:6.8,start:true}],
  // rooms with a door: light stays inside them
  rooms:[[11,26.77,33.52,36.6],[32,36.85,39.17,49],[39.17,36.85,42.94,49],[51.42,34.58,64,49],[25.39,20.24,33.52,26.77,0]],   // a fifth number: part of that room
  // --- ceilings: black open joists stay over play, landing and mechanical; drywall here
  ceilings:[[43.74,9.1,61,20.4],[33,36.85,43.13,48],[51.3,34.55,62.34,48]],
  soffit:{rect:[43.74,20.35,61,26.5],drop:.1},          // boxes in both duct runs, drop ft below them
  // --- floors
  floors:[{rect:[13,1,43.93,20.05],kind:'carpet',color:'carpet',thick:.06},{rect:[13,20.05,25.3,26.6],kind:'carpet',color:'carpet',thick:.06},{rect:[43.93,9,61,26.54],kind:'carpet',color:'carpet',thick:.06},{rect:[51.42,34.53,62.34,48],kind:'carpet',color:'carpet',thick:.06},
    {rect:[39.17,36.85,43.17,48],kind:'carpet',color:'carpet',thick:.06},{rect:[50.4,30.62,61.04,34.06],kind:'carpet',color:'fort',thick:.06},
    {rect:[33.52,20.05,43.93,26.54],kind:'plank',thick:.04},{rect:[33.52,26.54,51.06,36.85],kind:'plank',thick:.04},{rect:[42.94,36.85,51.42,43.17],kind:'plank',thick:.04},
    {rect:[33,36.85,39.17,48],kind:'tile',thick:.04}],
  strips:[[33.71,20,43.93,20.1],[43.88,20.05,43.98,26.54],[43.93,26.49,50.4,26.59],[33.95,36.8,36.62,36.9],[42.9,38.1,42.98,40.8],[51.38,38.1,51.46,41]],
  // --- posts: 4 stay visible, two padded, one wrapped in oak at the bar, one boxed slim and painted; the other steel posts are inside walls or the mechanical room
  pads:{height:5.5,thick:.17,list:[[21.44,14.23,'padPlay'],[30.18,14.23,'padPlay']]},
  wraps:{size:.52,slim:.38,list:[[39.46,26.77],[43.93,26.77,'slim']]},   // oak at the bar; the free-standing one slim and painted like the walls
  hiddenPosts:[[23.1,26.77],[33.52,26.77],[43.93,14.23],[41.68,36.85],[51.42,36.81],[50.66,26.77]],
  // --- lights. kind: can (recessed), track (black, [x0,y0,x1,y1]), cylinder (black surface mount), pendant. `lamp` lists the spots that light the room.
  lights:{discAreas:[],bulbAreas:['utility','stair'],bulbPower:1.5,color:'#fff1de',power:.4,roomPower:1.6,
    cans:[[47.5,12.6],[54.6,13.6],[58.9,17.4],[47.5,17.8],[54.6,18.4],[47.5,23.4],[54.6,23.4],[58.9,23.4],[36,39.2],[36,46.2],[41.1,42],[54.5,38],[59,38],[54.5,44.5],[59,44.5]],
    tracks:[[28,8,37,8],[15.5,7.1,24,7.1],[17,17.2,38,17.2]],cylinders:[[17,25.75],[21.8,25.75],[37,23.6],[41.7,31.8],[47.2,24.5],[47.2,39.8],[47,31.8]],pendants:[[35.5,26.3],[37.6,26.3]],pendantZ:5.6,
    lamp:[[32.5,8],[19.4,25.4],[19.5,7.1],[22,17.2],[36,17.2],[48,14],[57,14.5],[48.5,23.4],[57.5,23.4],[36.6,26.3,5.5],[41.7,31.8],[47.2,39.8],[36,42],[41.1,42],[55,38],[58.5,44]]},
  // --- furniture
  tv:{x:54.2,wallY:26.42,inches:85,bottom:2.35},
  console:{x:54.2,w:6.2,d:1.25,h:1.35},
  couch:{x:54.2,backY:12.85,w:8.6,d:3.25,seat:1.45,back:2.75},
  ottoman:{x:54.2,y:18.9,w:3.6,d:2.0,h:1.35},
  lamps:[[49.5,10.5],[58.9,10.5]],lampHeight:5.1,
  pingpong:{rect:[28,5.5,37,10.5],height:2.5},
  playCouch:{rect:[16.4,1.25,22.6,3.9],h:1.1,back:2.3},
  balls:[[24.9,4.4,.36,'#c08457'],[16.4,8.3,.3,'#55615d']],
  bench:{rect:[13.17,10.6,14.85,19.6],h:1.55},          // toy storage under a cushion, west wall, south of the window
  snackBar:{rect:[33.71,27.45,35.7,30.6],h:3,sink:28.25,fridge:[29.05,30.55]},   // on the mechanical room's east wall; sink and fridge as y
  bar:{rect:[33.71,25.6,39.95,27.45],h:3,stools:[[35.5,24.95],[37.6,24.95]]},   // the L's other leg, from the wall to the first oak post
  nook:{table:[16.9,22.3,20.9,24.9],h:1.6,stools:[[16.1,23.6],[21.7,23.6],[18.9,21.5]],shelf:[23.95,20.6,25.2,25.9],shelfH:2.4},
  bath:{vanity:[37.15,37.45,39,40.35],toilet:[37.1,42.77],shower:[33.17,44.95,39,47.83],drain:[35.65,46.15]},   // toilet and drain on the plan's rough-in
  shelves:[{rect:[39.4,41.6,40.7,47.7],face:'e'}],shelfHeight:6,
  study:{desk:[53.6,34.75,58.4,36.75],chair:[56,37.6],bookcase:[61.1,38.2,62.17,42.2],loveseat:[52.1,43.3,54.7,47.5]},
  access:[58,60,1,2.6],                                 // water shutoff and sewer cleanout: panel on the south wall [x0,x1,z0,z1]
  fortThings:[[52.2,33.4,.55,'foamC'],[53.6,33.3,.5,'foamA'],[54.6,31.4,.5,'foamB']],
  views:{couch:{at:[51.9,14.5,55.6,26.5,0.03],seated:true}},   // the couch sits further forward here than in the lightly finished design
  areas:[[44,9,61,26.54,'TV room'],[13,20.24,25.3,26.7,'Nook'],[13,1,24,13.2,'Window corner'],[24,1,43.93,13.6,'Ping pong + games'],[13,1,43.93,20.24,'Open play run'],[13,20.24,33.52,36,'Mechanical + storage'],[33.52,26.9,37.5,31,'Snack bar'],
    [50.28,30.6,61.1,34.3,'Under-stair fort'],[32,36.85,39.17,49,'Full bath'],[39.17,36.85,42.94,49,'Closet'],[51.42,34.5,64,49,'Closed room'],[33.52,20,62,43.2,'Landing zone']],
  notes:{'Nook':'Lego and building table, toy cubbies · ducts overhead at about 8 ft','TV room':'Drywall ceiling with a soffit round the ducts · recessed cans · TV on the stair wall','Window corner':'Play now, gym or lounge later','Ping pong + games':'Table along the back wall, black track lights',
    'Open play run':'No walls inside · both play posts padded','Mechanical + storage':'Solid insulated walls · bare concrete · 3 ft clear at the furnace and panel','Snack bar':'L-shaped: sink and fridge on the wall, counter and stools out to the oak post',
    'Full bath':'Vanity, toilet and shower on the plan\'s rough-in','Closed room':'Teen, music or office. No window, so not a bedroom · sump and water shutoff stay reachable','Under-stair fort':'Kid space under the stairs','Landing zone':'Oak-look plank, kept open'},
  labels:[                                              // [x, y, name, size, height above the floor if not on it]
    [18.6,8.2,'Window corner','11 × 12 ft'],[32.5,2.6,'Ping pong + games','18½ × 13 ft'],[35,15.6,'Open play run','30 × 19 ft'],[19,18.2,'Nook','12 × 6½ ft',2.5],[54.2,21.2,'TV room','17 × 17 ft'],[21.5,31.4,'Mechanical + storage','200 sq ft'],[37.6,32.4,'Snack bar',''],
    [46.8,37,'Landing zone',''],[55.8,32.3,'Under-stair fort','',4.5],[36.1,45.4,'Full bath','6 × 11 ft'],[41.1,39.6,'Closet','3 × 11 ft'],[57,44.6,'Closed room','10 × 13 ft']]
};
