/* Olde Highlander Explorer: interior-model-birchwood.js. Loaded after interior-design.js and before house-interior.js; classic script.
   The Birchwood (Lot 251) model package for InteriorRegistry (see interior-registry.js for the shape).

   This file is hand-written and holds everything house-interior.js used to hard-code for this one house:
   where the plan sits on the site model, the corrections the builder set settles on top of the traced data, the sloped
   ceilings, the named parts of the open living area, and the check-mode camera spots. The generated plan data stays
   exactly as traced (data/interior-birchwood.js, data/interior-birchwood-levels.js). */
'use strict';
InteriorRegistry.register({
  id:'Birchwood',
  lots:[251],
  plan:typeof OH_INTERIORS!=='undefined'?OH_INTERIORS.Birchwood:null,
  levels:typeof OH_INTERIOR_LEVELS!=='undefined'?OH_INTERIOR_LEVELS.Birchwood:null,
  design:typeof InteriorDesign!=='undefined'?InteriorDesign:null,
  basementDesign:typeof BasementDesign!=='undefined'?BasementDesign:null,   // "Our design" for the basement (data/basement-design.js)

  site:{
    origin:()=>[G.house[16][0],G.house[0][1]],     // plan (0,0): north-west corner of the first-floor bounding box
    datumKey:()=>G.house[0].join(),
    datumRing:()=>{const garage=G.garage;return [...G.house.slice(0,12),garage[1],G.house.at(-1),...garage];},
    center:[34,30],
    name:'Lot 251 interior'
  },
  sheets:{main:'A-101',upper:'A-102',basement:'A-1.00'},

  // Parts of the first floor's open traced records, named as the plan names them.
  areas:[[32.5,37,43.6,48.6,'Flex room'],[28.2,27,43.8,36.7,'Rear foyer'],[30.25,0.5,44,14,'Dinette'],[30.25,14,44,26.8,'Kitchen'],
    [44,8.4,62,26.6,'Great room'],[44,26.6,62,43.7,'Foyer and stair']],
  openRecord:'^Open living',
  basementStairZone:[48.3,29.5,58,36.4],

  corrections:{
    // Corrections from the builder set that the first-floor trace does not carry (see the levels data source note):
    //  the island's 34 1/4" half wall, the flex room's cased opening (DWO on A-101), the study's single-lite glass double
    //  doors, the basement door (now leads to the modeled basement stair) and no gate at the top of the stairs.
    // Added to the traced walls: the wall between the primary water closet and the walk-in beyond it (A-101), and the
    // pocket-door opening between the primary bedroom and bath widened to a 30" door (the trace left a 21" gap).
    walls:{
      set:[{match:[37.875,14,38.75,20.625],h:2.85},
        {match:[12.5,14,18.25,14.375],to:[12.5,14,18,14.375]},
        {match:[20,14,26.125,14.375],to:[20.5,14,26.125,14.375]}],
      remove:[[12.5,20.125,15.75,20.5],[15.25,19.5,15.75,20.125]],   // the vanity's second sink outline, traced as a wall
      add:[[12.5,29.75,18.25,30.125,9],
        [36,27,36.375,27.43,9],[36,29.77,36.375,30.375,9]]   // pantry wall either side of the 28" door
    },
    doors:{
      patch:[
        {id:'flex-french',set:{kind:'cased',label:'Cased opening (DWO), flex room'}},
        {id:'bath-pocket',set:{a:18,b:20.5,label:'30/68 pocket door to primary bath'}},
        {id:'wc-door',set:{label:'24/68 closet door, primary bath'}},
        {id:'flex-foyer',set:{kind:'cased',label:'Cased opening, flex room to rear foyer'}},
        {id:'basement',when:'levels',set:{locked:false,label:'28/68 door to the basement stair'}}
      ],
      add:[
        {door:{id:'pantry',orient:'v',line:36.125,a:27.43,b:29.77,t:.375,kind:'door',hinge:'y0+',label:'28" pantry door',prov:'traced',ext:false,locked:false,h:6.67}},
        {when:'levels',door:{id:'study',orient:'v',line:51.125,a:37.875,b:43,t:.5,kind:'double',glass:true,hinge:'',label:'Single-lite glass double doors, study',prov:'traced',ext:false,locked:false,h:6.67}}
      ]
    },
    // sloped ceilings (A-2.00, A-2.50, D-1.60; construction set 11/19/2026)
    //  study: vaulted, 3:12 each side of a north-south ridgeline
    //  great room: flat at the 18 ft ceiling (18'-2 3/4" on D-1.60) south of the sloped/flat line (y 20.9), then 4:12
    //  down toward the north wall (about 13.9 ft there, just over the 13'-6 1/4" window headers)
    ceilings:{
      cathedralExclude:[26.1,9.7,29.8,13.4],   // the hall between the primary bedroom and the dinette stays flat
      cathedralRun:4,
      slopes:[
        {kind:'rampY',box:[44.1,8.5,61.5,20.9],flatZ:18,lineY:20.9,run:3},
        {kind:'gableX',box:[51.5,35,62,48.5],run:4}
      ]
    },
    upper:{
      // gable ends of the vault: the outer wall to the north, the bath wall to the south
      vaultGables:[{y0:0,y1:null,inner:'plaster',outer:'siding'},{y0:13.625,y1:14.125,inner:'plaster',outer:'plaster'}]
    },
    basement:{stairEnclosure:[50.25,26.54,61.336,34.53]}   // the slab also runs inside the stair enclosure (the foot of the stair)
  },

  // Camera spots for check mode and tests: [x, y, level, look x, look y, pitch?]
  spots:{
    pantry:[36.6,27.9,'main',42,30.6,0.45],
    pantryDoor:[33.4,28.6,'main',40,29,0.25],
    foyer:[47.5,41.2,'main',47.5,20],
    great:[46.5,24.5,'main',61,16.5],
    greatStone:[50,24,'main',61,17,-0.5],
    greatSide:[46,23,'main',62,13,-0.25],
    fireSouth:[59.5,24.5,'main',61,20,-0.05],
    fireNorth:[58.6,11.6,'main',61.3,15.5,-0.05],
    greatWest:[60,22,'main',44,12,-0.25],
    greatNorth:[53,25,'main',53,8.5,-0.45],
    greatSouth:[52,10,'main',52,26,-0.45],
    kitchen:[41.8,23,'main',30.5,17],
    fridge:[42.2,18.2,'main',42.2,26.5],
    island:[34,24.5,'main',40,15],
    dinette:[40.5,12.5,'main',33,3],
    primary:[28.5,9,'main',13,7],
    primaryBath:[17,18.5,'main',12.6,16.5],
    closet:[23,22,'main',29,18],
    laundry:[24.5,33.5,'main',22,28],
    lockers:[22,29.9,'main',24,35.5,0.18],
    rearFoyer:[33,30.5,'main',30,28],
    powder:[37.1,35.9,'main',41,31.8],
    flex:[42.6,38.6,'main',34,46],
    study:[53,40,'main',62,45,-0.3],
    stairs:[48,28.4,'main',58,28.4],
    garage:[24,52,'garage',8,38],
    loft:[41,33.6,'upper',56,25,0.12],
    landing:[46,32.6,'upper',56,18,0.12],
    suite:[39.5,12,'upper',36,0.5],
    suiteBath:[31.4,22.6,'upper',39.7,17],suiteCloset:[34.95,21.2,'upper',34.95,28.6],
    hallBath:[25.3,24.6,'upper',29.8,21.5],
    bedroom2:[22.5,25,'upper',12,19],
    bedroom3:[15,29.5,'upper',22,34],
    bedroom4:[38,39,'upper',38,49],office:[40.6,40.0,'upper',37.6,47.4,.22],
    upperLaundry:[28,33,'upper',31,35.5],
    basement:[40,22,'basement',56,22],
    mechanical:[31.9,29.8,'basement',24,31],
    basementSouth:[37,45.5,'basement',48,36.5],
    sump:[55,41.5,'basement',61.2,46.8],
    bathRoughIn:[42,37.6,'basement',35.5,44.5],
    basementStair:[47.5,28.6,'basement',57,28.6]
  }
});
