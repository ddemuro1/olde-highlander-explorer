/* Olde Highlander Explorer: basement-light.js (data). The "Lightly finished" Lot 251 basement: our under-$10k version, no new walls.
   Units and shared values: basement-shared.js. */
'use strict';
OH_BASEMENT.designs.light={
  colors:{tileLight:'#a3a6a9',tileDark:'#6d7175',loopLight:'#484c52',loopDark:'#3b3f45',plush:'#8b8d91',padTV:'#232326',padPlay:'#f28c28'},
  note:'Our under-$10k version, over the 12/1/2026 plans',
  // --- materials
  // kind 'checker' is 2x2 ft foam-backed carpet tile (loop: darker tiles marking the running loop)
  tile:{size:2,origin:[20.8,13.9],thick:.05},
  loop:{outer:[14.8,9.9,26.8,19.9],hole:[18.8,13.9,22.8,15.9]},   // 4 ft lanes round the west post; round both posts it would run under the table
  floors:[
    ...[[13,1,43,9],[13,9,43.93,20.3],[33.52,20.3,43.93,26.77],[43.93,26.54,50.5,26.77],[33.52,26.77,50.28,34.3],[33,35.06,38.77,36.9],[38.77,35.06,51.42,43.17],[33.52,34.3,51.42,35.06],[38.77,43.17,43.17,48]].map(rect=>({rect,kind:'checker'})),
    {rect:[43.93,9,61,26.54],kind:'carpet',color:'plush',thick:.07}],
  strips:[[43.86,9,44,26.54],[43.93,26.4,50.5,26.54],[33,36.84,38.77,36.96],[38.71,36.9,38.83,48],[51.36,34.53,51.48,43.17]],   // where two floors meet
  // pads by plan post position; the other posts are painted black
  pads:{height:5.5,thick:.17,list:[[21.44,14.23,'padPlay'],[30.18,14.23,'padPlay'],[39.46,26.77,'padPlay'],[43.93,14.23,'padTV'],[43.93,26.77,'padTV']]},
  // --- lights: LED discs on the plan's fixtures in these areas, the builder's keyless bulbs elsewhere
  lights:{discAreas:['open','hall','south'],disc:{radius:.28,thick:.07}},
  // --- utility screen: slatted wood, [x0,y0,x1,y1] runs, and a latching gate
  screen:{h:5.5,slat:.21,gap:.1,thick:.07,
    runs:[[13,20.3,33.52,20.3],[33.52,20.3,33.52,26.57],[33.52,26.97,33.52,29.9],[33.52,32.9,33.52,35.06],[33,35.06,33.52,35.06]],
    posts:[[13.1,20.3],[19.9,20.3],[26.7,20.3],[33.52,20.3],[33.52,29.84],[33.52,32.96],[33.52,35.06]]},
  doors:[{id:'gate',label:'utility gate',kind:'gate',hinge:[33.52,32.9],shut:[0,-1],open:[1,0],w:3,h:5.5}],
  // --- furniture
  tv:{x:54.6,wallY:26.54,inches:85,bottom:2.35},
  console:{x:54.6,w:5.6,d:1.25,h:1.35},
  couch:{x:54.6,backY:9.25,w:8.6,d:3.25,seat:1.45,back:2.75},
  ottoman:{x:54.6,y:15.0,w:3.6,d:2.0,h:1.35},
  lamps:[[49.6,10.3],[60.25,10.2]],lampHeight:5.1,
  pingpong:{rect:[29.5,5.5,38.5,10.5],height:2.5},
  playCouch:{rect:[16.4,1.15,22.6,3.8],h:1.1,back:2.3},
  balls:[[24.6,4.6,.38,'#d9534f'],[15.2,5.9,.3,'#4f86c6'],[25.9,2.3,.42,'#e8b93c']],
  ballWall:{rect:[13,10.6,13.07,18.6],h:8},             // two 4x8 plywood sheets on the west wall, clear of the window
  storage:{x:43.93,y:11.6,w:39/12,d:17/12,h:22/12},     // two units back to back, dividing play from TV
  shelves:[{rect:[60.8,36.6,62.3,43.6],face:'w'},{rect:[51.9,43.35,53.4,47.85],face:'w'},{rect:[41.65,43.35,43.15,47.85],face:'w'}],shelfHeight:6,
  // --- names: badge areas (first match wins) and overview labels [x, y, name, size]
  areas:[[43.93,9,61,26.54,'TV zone'],[26.5,1,43.93,13.6,'Ping pong'],[13,1,24,13,'Play corner'],[13,20.3,33.52,35.2,'Utility area'],[13,1,43.93,20.3,'Play zone'],[33.52,20.3,62,34.5,'Bottom of the stairs'],
    [32,36.9,38.77,49,'Future bath'],[32,34.5,51.42,49,'South hall'],[51.42,34.5,64,49,'Storage room']],
  notes:{'TV zone':'85" TV on the stair wall · plush carpet · two floor lamps and a TV backlight','Ping pong':'9x5 ft table, about 4½ ft clear at the east end','Play zone':'2x2 ft carpet tiles, ball wall, running loop round the west post',
    'Utility area':'Slatted screen with a latching gate · bare concrete · 3 ft clear at the panel and furnace','Bottom of the stairs':'Gray runner, with a low handrail for children',
    'Future bath':'Rough-in left clear on bare concrete','Storage room':'Shelving on bare concrete · sump, sewer and water lines stay clear'},
  labels:[[18.5,7,'Play corner','11 × 12 ft'],[34,2.4,'Ping pong','9 × 5 ft table'],[36,17.2,'Play zone','30 × 19 ft'],[54.5,19.5,'TV zone','17 × 17 ft'],[21.5,29.5,'Utility area','20 × 14 ft'],[41.8,31,'Hall',''],[36,42.5,'Future bath',''],[56.8,40,'Storage room','10 × 13 ft']]
};
