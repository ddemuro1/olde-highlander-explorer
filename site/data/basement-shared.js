/* Olde Highlander Explorer: basement-shared.js (data). Loaded before basement-light.js, basement-finished.js and js/basement-design.js.
   What every Lot 251 basement design shares: the camera views, the lighting modes, base colors and the duct-height placeholder.
   Each design has a file of its own (basement-light.js, basement-finished.js, basement-bar.js) and registers itself in OH_BASEMENT.designs.

   Units: feet. x runs east and y runs south from the plan's north-west corner, which is 12 ft west of the basement's own corner
   (basement x + 12 = plan x; y is the same). z is height above the basement floor. Walls, posts, stairs, windows, beams, duct runs,
   mechanicals and light positions are the plan's (data/interior-birchwood-levels.js, from A-1.00 and E-1.00 of the 12/1/2026 set). */
'use strict';
const OH_BASEMENT={
  // height under the dropped ducts, worked out from D-1.50: 9'-0" from the footing to the top of the wall, less the 3 in slab, plus a
  // 1 1/2 in sill = 8'-10 1/2" to the joists; less an 8 to 10 in trunk (assumed) = about 8 ft. A-1.00 leaves the duct height to be checked on site.
  ductClear:8,
  // GFCI outlets on the foundation walls (E-1.00), each in conduit: [x, y, wall it is on]. Height is a guess. The last one is the sump's.
  outlets:[[27.5,1,'n'],[61,18.2,'e'],[13,31.1,'w'],[62.3,41.6,'e'],[62.3,46.7,'e']],outletZ:3.5,
  modes:{asbuilt:'As built',light:'Lightly finished',bar:'Fully finished',full:'Alternate finish'},
  defaultMode:'light',
  designs:{},
  colors:{
    ceiling:'#1b1b1d',ceilingDeep:'#0f0f10',foil:'#dfe3e5',foilAlt:'#d4d9dc',tape:'#ffffff',tapeEdge:'#8f979c',concrete:'#9b9b97',stud:'#d0b184',
    post:'#1c1c1e',black:'#26262a',iron:'#1d1e21',steel:'#9da3a8',strip:'#c2c4c5',
    wood:'#c79a63',woodDark:'#a87d4b',plywood:'#d6b27c',plywoodEdge:'#b98f58',
    sofa:'#5c6570',sofaLight:'#6b7581',pillow:'#c9a15a',ottoman:'#7d858e',console:'#3a3330',tv:'#0c0d0f',screenOff:'#15171b',lampShade:'#fff0d2',
    foamA:'#6f93a8',foamB:'#8fb0a0',foamC:'#e0b46a',storage:'#eceae4',storageInside:'#cfccc4',bins:['#6f93a8','#e0b46a','#8fb0a0','#d9825b'],
    shelf:'#2b2d31',shelfBoard:'#c79a63',totes:['#8d979e','#6f93a8','#b9bdbb','#c9a77a'],
    table:'#1f5f8b',tableLine:'#f4f6f7',tableFrame:'#2b2d31',net:'#e7eaec',runner:'#74787d',rail:'#c79a63',disc:'#f5f5f2'
  },
  light:{
    play:{color:'#fffaf1',power:.72,reach:10,ambient:.30},   // about 4000K
    lamp:{color:'#ffc27a',power:.95,reach:5.5},         // floor lamps (Movie)
    back:{color:'#9db2ff',power:.5,reach:2.6},          // TV backlight (Movie)
    screen:{color:'#9fc0e8',power:.35,reach:6},         // glow of the picture (Movie)
    movieAmbient:.085,daylight:.75
  },
  foam:{panel:4,tape:.25},                              // the builder's foil-faced foam: 4 ft panels, 3 in tape
  stair:{runner:2.35,childRail:2.0},                    // runner width; low rail height above the steps
  // small services under the joists: typical, not drawn on the plans
  pipes:[{from:[13,19.5,8.55],to:[43,19.5,8.55],th:.28,kind:'pvc'},{from:[13,20.0,8.68],to:[43.6,20.0,8.68],th:.08,kind:'copper'},{from:[13,20.22,8.68],to:[43.6,20.22,8.68],th:.08,kind:'copper'}],
  branches:[[16.66,3.2],[24.66,3.2],[32.66,3.2],[40.66,3.2],[48.66,10.5],[56.66,10.5]],   // round ducts in the joist bays: [x, north end y]
  // the same cameras in every mode: [x, y, look x, look y, pitch]
  views:{
    overview:{label:'Overview',yaw:0,pitch:1.08},
    couch:{label:'Couch',at:[52.6,11.0,56.6,26.5,0.03],seated:true},
    pingpong:{label:'Ping pong',at:[41.0,11.6,15,4.6,0.13]},
    stairs:{label:'Stairs',at:[49.1,28.7,38.5,14.5,0.06]},
    snackbar:{label:'Snack bar',at:[47.2,33.0,35.5,26.6,0.1]}
  },
  asbuiltLabels:[[28,10,'Unfinished basement','1,884 sq ft'],[52,18,'Open area',''],[23,30,'Mechanicals',''],[36,43,'Bath rough-in',''],[57,41,'Sump, sewer and water','']]
};
