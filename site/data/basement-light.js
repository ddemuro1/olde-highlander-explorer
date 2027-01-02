/* Olde Highlander Explorer: basement-light.js (data). The "Lightly finished" Lot 251 basement: the "Bar + rec" layout on a small budget.
   No framed walls, drywall or plumbing: the builder's foam stays exposed and the ceiling is sprayed black. One solid carpet color. Two plain
   painted panels: one in line with the two posts by the stairs, with storage behind it, and one behind the drinks station. A low
   baby-gate rail keeps children out of the mechanicals, and a curtain inside it hides them from the bar and the stairs. A dry bar stands between the two front posts. Units and shared values: basement-shared.js. */
'use strict';
OH_BASEMENT.designs.light={
  colors:{carpetTile:'#9d9992',plush:'#9d9992',rug:'#66756f',rubber:'#4a4d50',mat:'#7f9a93',
    wall:'#dcdad2',green:'#55675d',curtain:'#cfc6b6',curtainDark:'#bdb3a2',wallCap:'#55615d',oak:'#c79a63',oakDark:'#a87d4b',trim:'#eceae4',cabinet:'#3c4744',cabinetLight:'#dfe3d6',accent:'#55615d',counterTop:'#c79a63',grout:'#8f8b84',
    fridge:'#232427',glass:'#3a4147',porcelain:'#f6f5f1',popcorn:'#9c4a3c',cushion:'#7f9a93',mirror:'#b9c6c9',board:'#33403c',
    sofa:'#77716a',sofaLight:'#857f77',pillow:'#c9a15a',ottoman:'#6c5b4a',console:'#a87d4b',foamA:'#7f9a93',foamC:'#c9805c',table:'#2f6b57',stone:'#e9e6df',sink:'#8f9599'},
  note:'The Bar + rec layout on a small budget, over the 12/1/2026 plans; not for construction',
  // --- floors: foam-backed carpet tile in one solid color, a rug under the lounge, rubber mats in the workout corner
  floors:[
    ...[[13,1,43,9],[13,9,43.93,20.3],[13,20.3,22,22.6],[33.52,20.3,43.93,26.77],[43.93,26.54,50.5,26.77],[33.52,26.77,50.28,34.3],[33,35.06,38.77,36.9],[38.77,35.06,51.42,43.17],[33.52,34.3,51.42,35.06],[38.77,43.17,43.17,48]].map(rect=>({rect,kind:'carpet',color:'carpetTile',thick:.05})),
    {rect:[43.93,9,61,26.54],kind:'carpet',color:'plush',thick:.05},{rect:[15.8,2.6,30.2,12.6],kind:'carpet',color:'rug',thick:.08},{rect:[51.48,34.9,62.2,47.9],kind:'carpet',color:'rubber',thick:.05}],
  strips:[[33,36.84,38.77,36.96],[38.71,36.9,38.83,48],[51.36,34.53,51.48,43.17]],
  // --- posts: boxed in wood at the bar and at the two by the landing; the rest painted black
  pads:{height:5.5,thick:.17,list:[]},
  wraps:{size:.52,slim:.38,list:[[21.44,14.23],[30.18,14.23],[39.46,26.77],[43.93,26.77]]},
  // --- plain painted panels: up to the beam by the stairs, lower behind the drinks; the empty lists are what the finished designs have here
  walls:[{rect:[33.6,26.67,43.7,26.87],top:7.9},{rect:[42.2,26.87,42.4,29.5],top:7.9},{rect:[13.1,22.5,22,22.7],top:7,color:'green'}],lining:[],ceilings:[],soffits:[],
  // --- a low rail with a gate round the mechanicals: thin black bars, like a wide baby gate
  screen:{style:'rail',h:3,slat:.05,gap:.25,thick:.05,
    runs:[[22,20.3,33.52,20.3],[33.52,20.3,33.52,26.67],[33.52,26.87,33.52,29.9],[33.52,32.9,33.52,35.06],[33,35.06,33.52,35.06]],
    posts:[[22.05,20.3],[27.8,20.3],[33.52,20.3],[33.52,29.84],[33.52,32.96],[33.52,35.06]]},
  curtain:{runs:[[22.1,20.55,33.3,20.55],[33.3,20.55,33.3,35]],z0:.1,z1:7.75},      // one track just inside the rail, round the corner to the gate; 3 ft clear of the furnace; cloth, so it doesn't block walking
  doors:[{id:'gate',label:'utility gate',kind:'gate',hinge:[33.52,32.9],shut:[0,-1],open:[1,0],w:3,h:3}],
  // --- lights: LED discs on the plan's fixtures, plug-in pendants over the bar
  lights:{color:'#ffe8cb',discAreas:['open','hall','south'],disc:{radius:.28,thick:.07},cans:[],tracks:[],cylinders:[],lamp:[[25.8,15.1,6.7]],roomPower:1,
    pendants:[[23.4,15.1],[25.8,15.1],[28.2,15.1]],pendantZ:6.75},
  // --- TV lounge on the north wall
  tv:{x:22.6,wallY:1.08,inches:85,bottom:2.35,side:'n'},tvPanel:[18.6,26.6,8.1],
  console:{x:22.6,w:6.2,d:1.25,h:1.35},
  couch:{x:22.1,backY:13.6,w:11,d:3.25,seat:1.45,back:2.75,chaise:[16.6,7.5,19.9]},
  ottoman:{x:23.6,y:7.7,w:3.8,d:2.2,h:1.35},
  lamps:[[30.3,2.5],[14.2,2.6]],lampHeight:5.1,
  // --- dry bar between the posts, drinks station behind it
  island:{rect:[21.72,13.95,29.9,16.35],body:[13.97,15.4],h:3.5,stools:[[22.9,16.8],[24.9,16.8],[26.8,16.8],[28.8,16.8]]},
  drinks:{fridge:[13.2,20.1,15.7,22.45],fridgeH:5.5,rect:[15.9,20.5,21.9,22.5],h:3,popcorn:16.8},
  pingpong:{rect:[34.8,5.6,39.8,14.6],height:2.5},
  // --- shelves behind the panel, and the cabinet with art on its end, facing the stairs
  storageRoom:{shelves:[33.8,27,42,28.94],levels:4,h:6.2},
  niche:{rect:[42.38,26.96,43.9,29.4],h:2.92,canopy:[42.38,26.96,44.2,33.1],canopyZ:7.9,boxed:false},
  shelves:[{rect:[41.65,43.35,43.15,47.85],face:'w'}],shelfHeight:6,closetRod:false,
  // --- kids, in the square room by the stairs
  playCouch:{rect:[47.6,9.35,53.8,12],h:1.1,back:2.3},
  balls:[[50.6,20.6,.36,'#c9805c'],[54.9,16.3,.3,'#55615d']],
  storage:{x:45.4,y:12.2,w:39/12,d:17/12,h:22/12},     // two units back to back, marking the edge of the room
  nook:{table:[53.5,18.4,57.3,21],h:1.6,stools:[[52.7,19.7],[58,19.7],[55.4,17.6]],shelf:[59.58,17.4,60.83,25.6],shelfH:2.4},
  kids:{panel:[51.3,59.3],board:[52.3,58.3,1.4,5]},
  // --- workout corner on rubber mats; sump, shutoff and cleanout stay clear
  gym:{bike:[53.6,36.2,57.6,38.2],weights:[60.75,39.6,62.12,42],mirror:[37.4,44.4],bench:[56.9,40.6,58,44.6],mat:[52.5,41.9,54.6,47.6]},
  views:{couch:{at:[23.4,12,22.8,1.2,0.03],seated:true},pingpong:{at:[42.2,17.6,25,5.5,0.1]},stairs:{at:[50.2,29.4,38,27.4,0.05]},snackbar:{at:[22.4,17.9,15.6,21.6,0.1]}},
  areas:[[44,9,61,26.54,"Kids' zone"],[13,17.6,25.3,22.6,'Drinks station'],[20.5,13.9,31.5,18.3,'Bar'],[13,1,31.5,13.9,'TV lounge'],[31.5,1,43.93,18.5,'Ping pong'],[33.52,26.7,42.3,32.8,'Storage wall'],[13,1,43.93,20.3,'Rec room'],[33.52,20.3,43.93,26.7,'Rec room'],[13,20.3,33.52,35.2,'Utility area'],
    [32,36.9,38.77,49,'Future bath'],[51.42,34.5,64,49,'Workout corner'],[32,32.8,51.42,49,'South hall'],[33.52,20.3,62,34.5,'Bottom of the stairs']],
  notes:{'TV lounge':'Sectional about 11 ft from the TV · the TV hangs on plywood over the foam','Bar':'A dry bar between the two posts, boxed in wood · power only, no plumbing','Drinks station':'Plug-in fridge, two stock cabinets and a shelf · no sink','Ping pong':'About 4½ ft at the north end and 5 ft at the south · a folding table rolls away for parties','Rec room':'Carpet tile in one solid color · black open ceiling · the builder\'s insulation left exposed',
    'Storage wall':'About a dozen large totes behind a plain painted panel · the two posts by the stairs are part of it','Utility area':'A low rail with a gate, and a curtain round both open sides that slides back · bare concrete · 3 ft clear at the panel and furnace',"Kids' zone":'Plush carpet · plywood and a chalkboard on the stair studs · in view of the bar · egress window kept clear',
    'Bottom of the stairs':'A cabinet and art face the last step','Future bath':'Rough-in left clear on bare concrete','Workout corner':'Exercise bike, a small dumbbell rack, a bench and a mat on rubber flooring · sump, sewer and water lines stay clear'},
  labels:[[22.6,3.9,'TV lounge','18 × 12 ft'],[37.3,2.9,'Ping pong','11 × 18 ft'],[27.2,18.4,'Bar','4 stools'],[18,21.6,'Drinks station','',4],[37.9,30.9,'Storage wall','8 ft of shelves'],[49.8,18.1,"Kids' zone",'17 × 17 ft'],[22.5,30,'Utility area','20 × 14 ft'],[46.8,37,'Hall',''],[36,42.5,'Future bath',''],[57,44.6,'Workout corner','10 × 13 ft']]
};
