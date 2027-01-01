/* Olde Highlander Explorer: basement-design.js (data). Loaded before js/basement-design.js; classic script.
   "Our design" for the Lot 251 basement: every dimension, color and furniture position in one place. Change a number here and
   reload; js/basement-design.js draws from it, and walking collisions and camera views follow.

   Units: feet. x runs east and y runs south from the plan's north-west corner (north is the back of the house), z is height above the
   basement floor. Walls, posts, stairs, windows, beams, ducts, mechanicals and light positions are NOT here: they are the plan's
   (data/interior-birchwood-levels.js, from A-1.00 and E-1.00 of the 12/1/2026 set). */
'use strict';
const OH_BASEMENT_DESIGN={
  colors:{
    ceiling:'#1b1b1d',ceilingDeep:'#0f0f10',            // exposed joists, ducts, pipes: flat black
    foil:'#dfe3e5',foilAlt:'#d4d9dc',tape:'#ffffff',tapeEdge:'#8f979c',   // white foil-faced insulation, taped seams
    tileLight:'#a3a6a9',tileDark:'#6d7175',loopLight:'#484c52',loopDark:'#3b3f45',
    plush:'#8b8d91',strip:'#c2c4c5',concrete:'#9b9b97',
    post:'#1c1c1e',padTV:'#232326',padPlay:'#f28c28',
    wood:'#c79a63',woodDark:'#a87d4b',plywood:'#d6b27c',plywoodEdge:'#b98f58',stud:'#d0b184',
    sofa:'#5c6570',sofaLight:'#6b7581',pillow:'#c9a15a',ottoman:'#7d858e',console:'#3a3330',
    tv:'#0c0d0f',screenOff:'#15171b',lampMetal:'#26262a',lampShade:'#fff0d2',
    foamA:'#6f93a8',foamB:'#8fb0a0',foamC:'#e0b46a',
    storage:'#eceae4',storageInside:'#cfccc4',bins:['#6f93a8','#e0b46a','#8fb0a0','#d9825b'],
    table:'#1f5f8b',tableLine:'#f4f6f7',tableFrame:'#2b2d31',net:'#e7eaec',
    rubber:'#33363a',rubberSeam:'#26282b',shelf:'#2b2d31',shelfBoard:'#c79a63',totes:['#8d979e','#6f93a8','#b9bdbb','#c9a77a'],bench:'#3c4147',iron:'#1d1e21',
    runner:'#74787d',rail:'#c79a63',disc:'#f5f5f2'
  },
  light:{
    discAreas:['open','hall','south'],                  // plan fixtures that get an LED disc; the rest keep their keyless bulb
    disc:{radius:.28,thick:.07},                        // 6-7 in round LED discs on the open-area fixtures
    play:{color:'#fffaf1',power:.72,reach:10,ambient:.30},     // about 4000K
    lamp:{color:'#ffc27a',power:.95,reach:5.5},         // floor lamps (Movie)
    back:{color:'#9db2ff',power:.5,reach:2.6},          // TV backlight (Movie)
    screen:{color:'#9fc0e8',power:.35,reach:6},         // glow of the picture (Movie)
    movieAmbient:.085,daylight:.75
  },

  // --- shell
  foam:{panel:4,tape:.25},                              // 4 ft panels, 3 in tape
  // pad: 'tv' (black), 'play' (bright) or none, by plan post position; height of the pads
  pads:{height:5.5,thick:.17,tv:[[43.93,14.23],[43.93,26.77],[50.66,26.77]],south:[[41.68,36.85],[51.42,36.81]],play:[[21.44,14.23],[30.18,14.23],[23.1,26.77],[33.52,26.77],[39.46,26.77]]},

  // --- floor
  tile:{size:2,origin:[20.8,13.9],thick:.05},           // 2x2 ft foam-backed carpet tiles; origin is a grid corner
  tileAreas:[[13,1,43,9],[13,9,43.93,20.8],[13,20.8,25.7,26.77],[33.52,20.8,43.93,26.77],[43.93,26.54,50.5,26.77],[33.52,26.77,50.28,34.3],
    [33,35.06,38.77,36.9],[38.77,35.06,51.42,43.17],[33.52,34.3,51.42,35.06],[38.77,43.17,43.17,48]],
  strips:[[33,36.84,38.77,36.96],[38.71,36.9,38.83,48],[51.36,34.53,51.48,43.17],[51.88,44.74,62.34,44.86]],   // where tiles or rubber meet something else
  // running loop: a ring of darker tiles round the two west posts of the north beam. outer and hole are tile edges.
  loop:{outer:[16.8,9.9,34.8,19.9],hole:[20.8,13.9,30.8,15.9]},
  tvCarpet:{rect:[43.93,9,61,26.54],thick:.07,strip:.14},

  // --- 1. TV zone
  tv:{x:55.5,wallY:26.54,inches:85,bottom:2.35},        // on the stair wall, facing north to the couch
  console:{x:55.5,w:5.6,d:1.25,h:1.35},
  couch:{x:55.5,backY:9.25,w:8.6,d:3.25,seat:1.45,back:2.75},   // back to the north wall, facing south
  ottoman:{x:55.5,y:15.0,w:3.6,d:2.0,h:1.35},
  lamps:[[50.4,10.3],[60.45,10.25]],lampHeight:5.1,

  // --- 2. ping pong: table long side east-west
  pingpong:{rect:[18,4,27,9],height:2.5,clearEnds:5,clearSides:3},

  // --- 3. play zone
  ballWall:{x0:32.1,x1:40.1,h:8},                       // plywood panel (two 4x8 sheets) on the north wall
  playCouch:{rect:[40.2,2.6,42.95,8.1],h:1.1,back:2.35},   // foam, back to the east jog wall, facing west
  balls:[[34.2,3.4,.38,'#d9534f'],[36.9,2.3,.3,'#4f86c6'],[38.6,4.9,.42,'#e8b93c']],
  storage:{x:43.93,y:18.2,w:39/12,d:17/12,h:22/12},     // two units back to back on the TV/play line; w runs north-south

  // --- south areas: storage along the porch walls, exercise area; concrete stays bare at the bath rough-in and the sump, sewer and water lines
  shelves:[{rect:[44.3,41.65,50.75,43.15],face:'n'},{rect:[41.65,43.35,43.15,47.85],face:'w'}],shelfHeight:6,
  rubber:{rect:[51.42,34.53,62.336,44.8],thick:.05,roll:4},
  gym:{bench:{x:57.3,y:39.4,w:1,d:4},rack:{rect:[60.75,36.6,62.25,40.9],h:2.9},bike:{x:53.7,y:40.4},mats:{x:61.7,y:42.6}},

  // --- 4. utility area: slatted screen [x0,y0,x1,y1] runs, and the gate (on the east run)
  screen:{h:5.5,slat:.21,gap:.1,thick:.07,
    runs:[[13,26.77,25.7,26.77],[25.7,20.8,25.7,26.77],[25.7,20.8,33.52,20.8],[33.52,20.8,33.52,29.9],[33.52,32.9,33.52,35.06],[33,35.06,33.52,35.06]],
    gate:{x:33.52,y0:29.9,y1:32.9}},
  clear:{panel:3,furnace:3},

  // --- stairs
  stair:{runner:2.35,childRail:2.0},                    // runner width; low rail height above the steps

  // --- exposed services under the joists (positions estimated; the plan draws only the trunks)
  pipes:[{from:[13,19.5,8.55],to:[43,19.5,8.55],th:.28,kind:'pvc'},{from:[13,20.0,8.68],to:[58.5,20.0,8.68],th:.08,kind:'copper'},{from:[13,20.22,8.68],to:[58.5,20.22,8.68],th:.08,kind:'copper'}],
  branches:[[16.66,3.2],[24.66,3.2],[32.66,3.2],[40.66,3.2],[48.66,10.5],[56.66,10.5]],   // round supply ducts in the joist bays: [x, north end y]

  // --- camera views: [x, y, look x, look y, pitch]
  views:{
    overview:{label:'Overview',yaw:0,pitch:1.08},
    couch:{label:'Couch',at:[53.3,11.0,58.3,26.5,0.03],seated:true},
    pingpong:{label:'Ping pong',at:[14.2,2.3,33,13.2,0.1]},
    stairs:{label:'Stairs',at:[49.1,28.7,38.5,14.5,0.06]},
    exercise:{label:'Exercise',at:[52.6,35.9,58.4,42.6,0.3]},
    storage:{label:'Storage',at:[40.2,31.2,46.3,42,0.08]}
  },
  // room badge: [x0,y0,x1,y1,name]; the first match wins
  areas:[[43.93,9,61,26.54,'TV zone'],[13,1,32,12,'Ping pong'],[13,20.8,25.7,26.77,'Play zone'],[25.7,20.8,33.52,26.77,'Utility area'],[13,26.77,33.52,35.2,'Utility area'],[13,1,43.93,26.77,'Play zone'],[33.52,26.54,62,34.5,'Bottom of the stairs'],[32,36.9,38.77,49,'Future bath'],[32,34.5,51.42,49,'Storage'],[51.42,34.5,64,49,'Exercise area']],
  notes:{
    'Bottom of the stairs':'Gray runner, with a low handrail for children',
    'Future bath':'Rough-in left clear on bare concrete: vanity, toilet and shower drain',
    'Storage':'Two runs of 6 ft shelving along the porch walls',
    'Exercise area':'Rubber flooring, bench, dumbbell rack and bike · bare concrete at the sump, sewer and water lines',
    'TV zone':'85" TV on the stair wall · plush carpet · two floor lamps and a TV backlight',
    'Ping pong':'9x5 ft table · 5 ft clear at the ends, 3 ft at the sides (the running lane shares part of the south side)',
    'Play zone':'2x2 ft carpet tiles · ball wall, foam couch, running loop round the two west posts',
    'Utility area':'Slatted screen with a latching gate · bare concrete · 3 ft clear at the panel and furnace'
  }
};
