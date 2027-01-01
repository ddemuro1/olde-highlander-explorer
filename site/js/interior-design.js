/* Olde Highlander Explorer: interior-design.js. Loaded before house-interior.js; classic script.
   The furnished interior of the Lot 251 Birchwood: finishes, cabinetry, fixtures, lighting and a furnishing plan,
   drawn by house-interior.js on the traced walls (data/interior-birchwood.js, data/interior-birchwood-levels.js).

   Sources and provenance (shown in the app's room badge):
     selection  Final Selections Color Sheet 11/5/26 (Tim O'Brien Homes, job OH251) and the Combo Report of 11/5/26
     drawing    OH251 cabinet drawings rev. 12/3/26 (2020 Design), backsplash layout, lighting brochure rev. 11/5/26
                (Maxim, black / satin nickel), Tailored Closet laminate drawings 11/16/26: positions from the drawings,
                fitted to the traced walls
     design     furniture, rugs, art, plants and soft goods: a proposed furnishing plan, not builder scope
   Coordinates: plan feet (x east, y south, origin as the interior data); z above the item's level floor.
   Levels: 'main' (first floor), 'upper' (second floor), 'basement'. */
'use strict';
const InteriorDesign=(()=>{
  // ---------------------------------------------------------------- finishes (11/5/26 color sheet)
  // Colours are screen approximations of the named products.
  const C={
    wall:'#ece8de',          // Sherwin-Williams Alabaster SW7008, flat, walls and ceilings
    ceiling:'#f1eee6',
    trim:'#f4f3ee',          // Pure White SW7005: trim, doors, skirt boards
    door:'#efeee8',
    lvp:'#c4ab8a',           // Coretec Pro Enhanced LVP 7x48, Lucent Oak
    carpet:'#bdb2a2',        // Dwellings DW149 Profound I, 174 Cameo
    marble:'#e7e5e0',        // Shaw Cortec 12x24 LVT, Bianco Marble VV872
    grout:'#b9b7b1',
    hex:'#8d9091',           // Resilience 2" hex, Stamina Grey RL23 (primary shower floor)
    showerTile:'#f2f1ed',    // Elect 12x24 white, Rolling Fog grout
    concrete:'#a7a49d',
    briar:'#6f5643',         // Countryside maple, Briar stain: kitchen, island, drop zone, laundry
    briarDark:'#5d4738',
    pewter:'#8a8c89',        // 1st-floor primary bath vanity
    northPier:'#4d5d6b',     // 2nd-floor primary bath vanity
    peacock:'#2f5d63',       // hall bath vanity
    nautical:'#2c3a52',      // powder vanity
    izaro:'#efece6',         // Calacatta Izaro quartz (kitchen, island, drop zone, laundry)
    izaroVein:'#c9c2b6',
    carrara:'#e9e8e4',       // Carrara Pisa quartz (primary vanities)
    frost:'#f3f2ee',         // Frost White quartz (hall bath, powder)
    backsplash:'#dfe1de',    // Mesmerist 3x12, Spirit MM30, Ash grout, 50/50 horizontal
    stainless:'#b4b7b8', stainlessDark:'#8e9294', black:'#232324', nickel:'#c3c4c0',
    sinkGrey:'#6f7274',      // Neoroc 60/40, CM4 matte grey
    porcelain:'#f6f5f1',
    stone:'#cdb996', stone2:'#b6a17f', stone3:'#dccbae',   // Arizona Drystack (color sheet 11.5.26; Tim O'Brien gallery photo): warm sand-tan stacked ledge, one blend top to bottom
    cocoa:'#4a3427',         // Marsh Cocoa mantel; MS-Cocoa stair cap and breadloaf handrail
    iron:'#1f1f20',          // wrought iron balusters, satin black
    laminate:'#f2f1ec',      // Tailored Closet laminate, white
    mahogany:'#5b3526',      // front door, Brown Mahogany
    glass:'#ffffff',
    lampGlow:'#fff1cf', bulb:'#fff6dc'
  };
  // A sampler of soft colours for the furnishing plan (design proposal).
  const D={
    oatmeal:'#d8cfbf', linen:'#e7e1d4', cognac:'#8b5a3a', charcoal:'#3f4144', slate:'#59626b', sage:'#8e9b84',
    navy:'#2f3a4f', rust:'#a4593a', oak:'#b08a5e', walnut:'#6a4a33', ebony:'#2a2624', cream:'#f1ece1',
    blush:'#d6b4a6', olive:'#6f7452', denim:'#5b6f86', mustard:'#c49a45', greige:'#b6ad9f', leaf:'#5f7a4a',
    leaf2:'#4c6a3c', terracotta:'#b06b4a', white:'#f4f2ec', brass:'#b89a5a'
  };
  const D_=D;

  // Floor finish per room (first floor uses the traced room records; zones override within a record).
  const floorZones=[
    // [level, x0,y0,x1,y1, finish]
    ['main',32.5,37,43.5,48.6,'carpet'],          // flex room (carpet; the rear foyer and pantry in the same record are LVP)
    ['main',18.25,21,21.5,26.625,'hex'],          // primary tiled shower floor
    ['main',12.5,22.75,14.875,26.625,'marble'],   // water closet
    ['main',12.5,14.5,21.5,22.75,'marble'],       // primary bath
    ['upper',30.375,14.125,33.75,19.0,'marble'],  // 2nd primary shower (fiberglass pan, drawn as LVT)
  ];
  const floorByKind={laminate:'lvp',lvt:'lvp',carpet:'carpet',concrete:'concrete',marbleLvt:'marble',hex:'hex'};
  const roomFloor={'Primary bathroom':'marble','Laundry':'lvp','Powder':'lvp','Closet / alcove':'lvp'};
  function floorFinish(level,room,rect){
    const cx=(rect[0]+rect[2])/2,cy=(rect[1]+rect[3])/2;
    for(const [lv,x0,y0,x1,y1,f] of floorZones)if(lv===level&&cx>=x0&&cx<=x1&&cy>=y0&&cy<=y1)return f;
    const name=room?.names?.[0];
    if(roomFloor[name])return roomFloor[name];
    return floorByKind[room?.mat]||'lvp';
  }
  const floorLook={
    lvp:{base:C.lvp,plank:[4,7/12],vary:.07,label:'Coretec Pro Enhanced LVP 7x48, Lucent Oak'},
    carpet:{base:C.carpet,vary:.015,label:'Dwellings DW149 Profound I carpet, 174 Cameo'},
    marble:{base:C.marble,tile:[2,1],grout:C.grout,vary:.03,label:'Shaw Cortec 12x24 LVT, Bianco Marble (50/50)'},
    hex:{base:C.hex,tile:[.5,.5],grout:'#a9abab',vary:.04,label:'Resilience 2" hex mosaic, Stamina Grey'},
    concrete:{base:C.concrete,tile:[8,8],grid:true,gap:.05,grout:'#7d7d79',vary:.05,label:'Concrete slab with saw-cut control joints'}
  };

  // What the room badge says about each room.
  const roomNotes={
    'Open living area (kitchen, dinette, great room, foyer)':'Lucent Oak LVP · Briar maple cabinets · Calacatta Izaro quartz · Spirit 3x12 backsplash · Arizona Drystack fireplace',
    'Kitchen':'Briar maple cabinets, 51" stacked uppers · Calacatta Izaro quartz · Spirit 3x12 backsplash · Neoroc 60/40 sink',
    'Dinette':'Lucent Oak LVP · three-light orb pendant · sliding door to the patio',
    'Great room':'Two-storey, ceiling sloping down at the north end · Arizona Drystack stone to the ceiling · Marsh Cocoa mantel · six-light chandelier',
    'Foyer and stair':'Two-storey foyer · Cocoa cap and breadloaf rail, satin black balusters · carpeted treads',
    'Flex room':'Cameo carpet · cased openings to the rear foyer and the foyer · kids\' play room (proposal)',
    'Primary bedroom':'Cameo carpet · vaulted ceiling · Alabaster walls',
    'Primary bathroom':'Pewter raised vanity · Carrara Pisa quartz · tiled shower with bench · Bianco Marble LVT',
    'W.I.C. - primary':'Tailored Closet white laminate',
    'Laundry':'Washer and dryer on pedestals, cabinets above · coat and shoe lockers · Briar cabinets · Calacatta Izaro top · Lucent Oak LVP',
    'Powder':'Nautical vanity · Frost White quartz · Lucent Oak LVP',
    'Study':'Vaulted ceiling · Single-lite glass doors · Cameo carpet',
    'Rear foyer':'Briar drop zone · Calacatta Izaro top · Lucent Oak LVP',
    'Second primary bedroom':'Vaulted ceiling · Cameo carpet',
    'Second primary bath':'North Pier vanity · Carrara Pisa quartz · tiled shower, bi-pass door · Bianco Marble LVT',
    'Hall bath':'Peacock double vanity · Frost White quartz · 5 ft Sterling tub/shower · Bianco Marble LVT',
    'Laundry ':'Stacked washer/dryer · Bianco Marble LVT',
    'Bedroom 2':'Nursery (proposal) · crib, glider, changing dresser · Cameo carpet',
    'Bedroom 3':'Child\'s room (proposal) · twin bed, desk, bookcase · Cameo carpet',
    'Bedroom 4':'Home office at the top of the stairs: Allie at the desk under the window · bookcases, reading chair · Cameo carpet',
    'W.I.C. - second primary':'Tailored Closet white laminate · double hang either side of the door, long hang opposite',
    'Loft':'Cameo carpet · 36" open rail, Cocoa cap, satin black balusters',
    'Basement (unfinished)':'9 ft poured walls · 2 egress windows · future bath rough-in'
  };

  // ---------------------------------------------------------------- placement helpers
  const items=[];
  // Things that move or run when used (see house-fixtures.js). parts are plan-space [x,y,z,w,d,h,color,shape] like an item's, z from the level floor.
  //   kind 'swing'  hinge [x,y,z] and axis 'v' (vertical) | 'x' | 'y' (plan axes), angle in radians (open); the sign decides which way it swings
  //   kind 'slide'  delta [dx,dy,dz] feet when open
  //   kind 'toggle' nothing moves: a glow that fades up (hood light, burners)
  //   kind 'water'  a running tap: spout [x,y,z], floor z
  //   at [x,y,z] where the visitor aims; on/off are the prompt wording; follow {ids,from} copies another mover's opening
  const movers=[];
  // An item: parts [x,y,z,w,d,h,color,shape] in plan feet; shape: undefined (box) | 'cyl' | 'glass' | 'lamp' | 'flat'
  function add(level,room,label,prov,parts,opts={}){items.push({level,room,label,prov,parts,...opts});}
  // Furniture is written in local coordinates: u across the front (0..W), v from the back (0) to the front, z up.
  // place() puts its back-centre at (bx,by) with the front facing 'S' (+y), 'N', 'E' (+x) or 'W'.
  function place(bx,by,face,W,parts){
    return parts.map(([u,v,z,w,d,h,c,s])=>{
      let x,y,ww,dd;
      if(face==='S'){x=bx-W/2+u;y=by+v;ww=w;dd=d;}
      else if(face==='N'){x=bx+W/2-u-w;y=by-v-d;ww=w;dd=d;}
      else if(face==='E'){x=bx+v;y=by+W/2-u-w;ww=d;dd=w;}
      else {x=bx-v-d;y=by-W/2+u;ww=d;dd=w;}
      return [x,y,z,ww,dd,h,c,s];
    });
  }
  const put=(level,room,label,prov,bx,by,face,piece,opts)=>add(level,room,label,prov,place(bx,by,face,piece.W,piece.parts),{block:piece.block,...opts});

  // ---------------------------------------------------------------- furniture kit (design)
  function sofa(W,color,{D=3.2,legs=D_.ebony,cushion}={}){
    const p=[[0,0,.35,W,D,.75,color],[0,0,.35,W,.8,2.25,color],[0,0,.35,.55,D,1.6,color],[W-.55,0,.35,.55,D,1.6,color]];
    const n=Math.max(2,Math.round((W-1.1)/2.3)),cw=(W-1.1)/n;
    for(let i=0;i<n;i++){p.push([.55+i*cw+.03,.8,1.1,cw-.06,D-.85,.35,cushion||color]);p.push([.55+i*cw+.05,.75,1.45,cw-.1,.45,1.05,cushion||color]);}
    for(const [u,v] of [[.15,.15],[W-.3,.15],[.15,D-.3],[W-.3,D-.3]])p.push([u,v,0,.15,.15,.35,legs]);
    return {W,parts:p,block:true};
  }
  function sectional(W,L,color,{D=3.2,legs=D_.ebony}={}){
    // L-shape: main run across W, return of length L down the left side (u=0)
    const a=sofa(W,color,{D,legs}).parts;
    const r=[[0,D,.35,D,L-D,.75,color],[0,D,.35,.8,L-D,2.25,color],[.8,D,1.1,D-.85,L-D-.05,.35,color],[0,L-.55,.35,D,.55,1.6,color]];
    return {W,parts:[...a.filter(p=>!(p[0]===0&&p[3]===.55)),...r],block:true};
  }
  function armchair(color,{W=2.8,legs=D_.walnut}={}){
    return {W,block:true,parts:[[0,0,.4,W,2.9,.7,color],[0,0,.4,W,.6,2.0,color],[0,0,.4,.4,2.9,1.45,color],[W-.4,0,.4,.4,2.9,1.45,color],
      [.4,.6,1.1,W-.8,2.2,.3,color],[.1,.1,0,.15,.15,.4,legs],[W-.25,.1,0,.15,.15,.4,legs],[.1,2.65,0,.15,.15,.4,legs],[W-.25,2.65,0,.15,.15,.4,legs]]};
  }
  function bed(size,{frame=D_.walnut,duvet=D_.white,pillow=D_.linen,throwC=D_.sage,head}={}){
    const W={king:6.6,queen:5.2,full:4.6,twin:3.5}[size],L=7.0;
    const p=[[0,0,0,W,.35,4.2,head||frame],[.05,.35,.25,W-.1,L-.4,.85,frame],[.1,.35,1.1,W-.2,L-.45,.75,D_.cream],
      [.05,.6,1.8,W-.1,L-.6,.22,duvet],[.05,L-1.9,1.95,W-.1,1.4,.12,throwC]];
    const n=size==='twin'?1:2,pw=(W-.5)/n;
    for(let i=0;i<n;i++){p.push([.25+i*pw,.45,1.85,pw-.15,1.4,.5,pillow]);p.push([.35+i*pw,.85,2.25,pw-.35,.25,.65,D_.white]);}
    return {W,parts:p,block:true};
  }
  const nightstand=(color=D_.walnut)=>({W:2,block:false,parts:[[0,0,0,2,1.5,2.1,color],[.1,1.48,1.25,1.8,.04,.55,D_.ebony]]});
  function tableLamp(color='#d9d2c4',base=D_.ebony){return [[.25,.25,0,.5,.5,.9,base,'cyl'],[0,0,.9,1,1,.85,color,'lamp']];}
  const dresser=(W,color=D_.walnut,H=2.8)=>({W,block:true,parts:[[0,0,.3,W,1.6,H-.3,color],[.1,.1,0,.15,.15,.3,D_.ebony],[W-.25,.1,0,.15,.15,.3,D_.ebony],
    ...[0,1,2].map(i=>[.1,1.59,.5+i*.75,W-.2,.03,.6,i%2?color:'#7d5a40'])]});
  function rug(W,Dp,color,border){return {W,block:false,parts:[[0,0,0,W,Dp,.03,border||color,'flat'],...(border?[[.35,.35,.002,W-.7,Dp-.7,.03,color,'flat']]:[])]};}
  const coffeeTable=(W,Dp,top=D_.oak,legs=D_.ebony)=>({W,block:false,parts:[[0,0,1.2,W,Dp,.15,top],[.1,.1,0,.15,.15,1.2,legs],[W-.25,.1,0,.15,.15,1.2,legs],[.1,Dp-.25,0,.15,.15,1.2,legs],[W-.25,Dp-.25,0,.15,.15,1.2,legs],[.15,.15,.35,W-.3,Dp-.3,.08,top]]});
  const sideTable=(color=D_.ebony)=>({W:1.6,block:false,parts:[[0,0,1.85,1.6,1.6,.1,color,'cyl'],[.7,.7,0,.2,.2,1.85,color],[.3,.3,0,1,1,.08,color,'cyl']]});
  function diningTable(W,Dp,top=D_.oak,legs=D_.ebony){return {W,block:false,parts:[[0,0,2.35,W,Dp,.15,top],[.3,.3,0,.25,.25,2.35,legs],[W-.55,.3,0,.25,.25,2.35,legs],[.3,Dp-.55,0,.25,.25,2.35,legs],[W-.55,Dp-.55,0,.25,.25,2.35,legs]]};}
  const diningChair=(color=D_.cognac,frame=D_.ebony)=>({W:1.6,block:false,parts:[[0,0,1.45,1.6,1.5,.22,color],[0,0,1.45,1.6,.15,1.55,frame],[.05,.05,0,.12,.12,1.45,frame],[1.43,.05,0,.12,.12,1.45,frame],[.05,1.3,0,.12,.12,1.45,frame],[1.43,1.3,0,.12,.12,1.45,frame]]});
  const stool=(seat=D_.cognac,frame=D_.ebony)=>({W:1.3,block:false,parts:[[0,0,2.35,1.3,1.3,.18,seat],[.05,0,2.53,1.2,.12,.9,frame],[.1,.1,0,.1,.1,2.35,frame],[1.1,.1,0,.1,.1,2.35,frame],[.1,1.1,0,.1,.1,2.35,frame],[1.1,1.1,0,.1,.1,2.35,frame],[.1,.1,.8,1.1,1.1,.06,frame]]});
  const desk=(W,top=D_.oak,legs=D_.ebony,Dp=2.5)=>({W,block:true,parts:[[0,0,2.4,W,Dp,.12,top],[.1,.1,0,.12,Dp-.2,2.4,legs],[W-.22,.1,0,.12,Dp-.2,2.4,legs],[.2,.2,1.95,W*.4,Dp-.4,.45,top]]});
  const officeChair=(color=D_.charcoal)=>({W:2,block:false,parts:[[.2,.2,1.5,1.6,1.6,.3,color],[.2,1.65,1.8,1.6,.2,1.6,color],[.9,.9,.2,.2,.2,1.3,D_.ebony,'cyl'],[.2,.2,0,1.6,1.6,.15,D_.ebony,'cyl']]});
  function bookcase(W,H=6.5,color=D_.walnut){
    const p=[[0,0,0,W,1.2,.3,color],[0,0,0,.1,1.2,H,color],[W-.1,0,0,.1,1.2,H,color],[0,0,H-.1,W,1.2,.1,color],[0,0,0,W,.05,H,color]];
    const shelves=Math.round(H/1.25),books=[D_.navy,D_.rust,D_.cream,D_.sage,D_.mustard,D_.charcoal,D_.denim,D_.terracotta];
    for(let s=1;s<shelves;s++){
      const z=s*H/shelves;p.push([.1,0,z,W-.2,1.2,.06,color]);
      let u=.15,k=s*3;
      while(u<W-.5){const bw=.18+((k*37)%5)*.05,bh=.75+((k*13)%4)*.08;if((k*7)%9!==0)p.push([u,.15,z+.06,bw,.85,bh,books[k%books.length]]);u+=bw+.02;k++;}
    }
    return {W,parts:p,block:true};
  }
  const tvConsole=(W,color=D_.walnut)=>({W,block:true,parts:[[0,0,.35,W,1.5,1.6,color],[.1,.1,0,.12,.12,.35,D_.ebony],[W-.22,.1,0,.12,.12,.35,D_.ebony],[.1,1.48,.5,W/2-.15,.03,1.3,'#7d5a40'],[W/2+.05,1.48,.5,W/2-.15,.03,1.3,'#7d5a40']]});
  const tv=(W,z=4.2)=>({W,block:false,parts:[[0,0,z,W,.12,W*.57,'#141516'],[.08,.12,z+.08,W-.16,.01,W*.57-.16,'#232a33']]});
  // What a TV shows when it is turned on (glow parts just in front of the screen, local coordinates like tv()): 'game' is a
  // generic football broadcast (no real teams), 'nature' a mountain-lake documentary. Off, the TV keeps its own art or dark glass.
  function tvPicture(W,z,show,inset=.08){
    const x0=inset,sw=W-2*inset,z0=z+inset,sh=W*.57-2*inset,v=.16,p=[];
    const R=(u,zz,w,h,c,dv=0)=>p.push([x0+u*sw,v+dv,z0+zz*sh,w*sw,.006,h*sh,c,'lamp']);
    if(show==='game'){
      R(0,0,1,.78,'#3c8a37');
      for(let i=0;i<8;i++)R(i/8,0,1/16,.78,'#47a042',.001);
      R(0,.78,1,.22,'#2b3042',.001);
      const fans=['#c9a227','#d9d4c6','#7f2f35','#3d5d8f'];
      for(let r=0;r<3;r++)for(let i=0;i<30;i++)R(i/30+.005+(r%2)*.012,.81+r*.06,.014,.035,fans[(i*7+r*3)%4],.002);
      for(let i=0;i<9;i++)R(.06+i*.11,.1,.004,.66,'#f1f1ea',.002);
      R(.39,.1,.004,.66,'#f2d64b',.003);                                       // first-down line
      const team=(u,zz,c,h)=>{R(u,zz,.014,.07,c,.004);R(u+.002,zz+.07,.01,.025,h,.004);};
      [[.33,.40],[.34,.30],[.35,.50],[.36,.22],[.33,.58],[.30,.44],[.28,.33]].forEach(([u,zz])=>team(u,zz,'#1f3d7a','#d9dde3'));
      [[.41,.41],[.42,.31],[.42,.52],[.43,.24],[.41,.60],[.46,.45],[.49,.36]].forEach(([u,zz])=>team(u,zz,'#f0ede4','#b3282d'));
      R(.375,.45,.01,.012,'#7a4a24',.005);                                    // ball
      R(.03,.025,.56,.075,'#15171d',.004);                                      // score bar
      R(.04,.035,.09,.055,'#1f3d7a',.005);R(.14,.035,.05,.055,'#f4f4ee',.005);
      R(.21,.035,.09,.055,'#b3282d',.005);R(.31,.035,.05,.055,'#f4f4ee',.005);
      R(.39,.035,.08,.055,'#f2c14e',.005);R(.48,.035,.1,.055,'#9aa3ad',.005);
    }else{
      ['#9cc6e6','#a9cfe8','#bcd9ea','#d3e5ea'].forEach((c,i)=>R(0,.55+i*.1125,1,.1125+.002,c,.001*(4-i)));
      R(0,.5,1,.1,'#d9e7e6',.001);
      for(let i=0;i<10;i++){const h=.22+.18*Math.abs(Math.sin(i*1.7+.4));R(i/10,.3,.105,h,'#6f7f95',.002);if(h>.34)R(i/10+.03,.3+h-.05,.045,.05,'#f4f6f8',.003);}
      for(let i=0;i<14;i++){const h=.1+.08*Math.abs(Math.sin(i*2.3));R(i/14,.3,.075,h,'#3f5f4c',.004);}
      R(0,0,1,.3,'#4f7f99',.002);
      for(let i=0;i<6;i++)R(.08+i*.15,.12+.06*(i%2),.08,.006,'#cfe4ef',.003);  // ripples
      for(let i=0;i<5;i++){R(.6+i*.05,.3,.012,.12,'#2f4a3b',.005);R(.592+i*.05,.38,.028,.1,'#33553f',.005);}  // pines on the shore
    }
    return p;
  }
  function plant(size=1,pot=D_.terracotta){
    const s=size;return {W:1.6*s,block:false,parts:[[.4*s,.4*s,0,.8*s,.8*s,1*s,pot,'cyl'],[.1*s,.1*s,1*s,1.4*s,1.4*s,1.8*s,D_.leaf,'cyl'],[.35*s,.35*s,2.6*s,.9*s,.9*s,1.3*s,D_.leaf2,'cyl']]};
  }
  const floorLamp=(shade='#e8e0cf')=>({W:1.4,block:false,parts:[[.45,.45,0,.5,.5,.1,D_.ebony,'cyl'],[.65,.65,.1,.1,.1,4.6,D_.ebony],[.2,.2,4.6,1,1,1,shade,'lamp']]});
  const art=(W,H,color,frame=D_.ebony,z=4.6)=>({W,block:false,parts:[[0,0,z,W,.1,H,frame],[.1,.1,z+.1,W-.2,.02,H-.2,color]]});
  const mirror=(W,H,z=3.9,frame)=>({W,block:false,parts:[[0,0,z,W,.06,H,frame||'#cfd6d8'],[.05,.06,z+.05,W-.1,.01,H-.1,'#c3ced2']]});
  const bench=(W,seat=D_.oatmeal,legs=D_.walnut)=>({W,block:false,parts:[[0,0,1.25,W,1.4,.35,seat],[.1,.1,0,.15,.15,1.25,legs],[W-.25,.1,0,.15,.15,1.25,legs],[.1,1.15,0,.15,.15,1.25,legs],[W-.25,1.15,0,.15,.15,1.25,legs]]});
  const ottoman=(W,color)=>({W,block:false,parts:[[0,0,.25,W,W,1.2,color],[.1,.1,0,.12,.12,.25,D_.ebony]]});
  // nursery and kids' pieces
  function crib(color=D_.oak){
    // standard crib, 52" x 28" mattress; long side across u (the back against the wall), slatted all round
    const W=4.6,Dp=2.6,p=[];
    for(const [u,v] of [[0,0],[W-.18,0],[0,Dp-.18],[W-.18,Dp-.18]])p.push([u,v,0,.18,.18,3.4,color]);
    p.push([0,.18,.6,.1,Dp-.36,2.7,color],[W-.1,.18,.6,.1,Dp-.36,2.7,color]);                       // solid ends
    for(const v of [.03,Dp-.11]){p.push([.18,v,3.05,W-.36,.08,.15,color],[.18,v,.75,W-.36,.08,.12,color]);
      for(let u=.32;u<W-.3;u+=.21)p.push([u,v,.87,.06,.06,2.18,color]);}
    p.push([.12,.12,.9,W-.24,Dp-.24,.42,D_.white],[.12,.12,1.32,W-.24,Dp-.24,.02,'#cfdccb'],[3.1,.5,1.34,.45,.35,.45,D_.mustard]);
    return {W,parts:p,block:true};
  }
  const mobile=()=>({W:4.6,block:false,parts:[[2.28,1.28,5.3,.04,.04,2.7,'#d9d3c6'],[2.0,1.0,5.25,.6,.6,.05,D_.oak,'cyl'],
    ...[[1.9,.95,D_.mustard],[2.55,.95,D_.sage],[1.9,1.6,D_.blush],[2.55,1.6,D_.cream]].flatMap(([u,v,c])=>[[u+.06,v+.06,4.85,.02,.02,.4,'#d9d3c6'],[u,v,4.55,.17,.17,.3,c,'cyl']])]});
  const changingDresser=(W,color)=>({W,block:true,parts:[...dresser(W,color,3.0).parts,[.3,.15,3.0,2.0,1.3,.12,'#efe9dd'],[.3,.15,3.12,.12,1.3,.25,'#efe9dd'],[2.18,.15,3.12,.12,1.3,.25,'#efe9dd'],
    [2.6,.25,3.0,1.1,.8,.45,'#c4ae8a'],[2.75,.35,3.45,.3,.3,.25,D_.white,'cyl'],[3.15,.35,3.45,.35,.25,.15,D_.sage]]});
  const lowShelf=(W,color)=>({W,block:true,parts:[...bookcase(W,2.5,color).parts,[.15,.2,2.5,1.0,1.0,.7,'#c4ae8a'],[1.35,.2,2.5,1.0,1.0,.7,'#c4ae8a']]});
  const throwPillows=(W,colors)=>({W,block:false,parts:colors.map((c,i)=>[.7+i*(W-1.4)/Math.max(1,colors.length-1)-.5,.8,1.45,1,.35,1,c])});

  // ---------------------------------------------------------------- cabinetry kit (drawings)
  // A base run along a wall: back at the wall, front facing into the room; length W in local u.
  function baseRun(W,box,top,{Dp=2,h=2.88,topT=.1,over=.08,toe=.35,doors=true,pulls=true,height=null}={}){
    const H=height??h;
    const p=[[0,.15,0,W,Dp-.25,toe,C.black],[0,0,toe,W,Dp,H-toe,box],[-.02,0,H,W+.04,Dp+over,topT,top]];
    if(doors){const n=Math.max(1,Math.round(W/1.5)),dw=W/n;
      for(let i=0;i<n;i++){p.push([i*dw+.04,Dp,toe+.05,dw-.08,.04,H-toe-.6,box]);p.push([i*dw+.04,Dp,H-.5,dw-.08,.04,.4,box]);
        if(pulls){p.push([i*dw+dw/2-.25,Dp+.04,H-.33,.5,.04,.04,C.nickel]);}}}
    return p;
  }
  function upperRun(W,box,{Dp=1.05,z0=4.5,z1=8.75,crown=true,glassTop=false}={}){
    const p=[[0,0,z0,W,Dp,z1-z0,box]];
    const n=Math.max(1,Math.round(W/1.5)),dw=W/n;
    for(let i=0;i<n;i++){
      p.push([i*dw+.04,Dp,z0+.05,dw-.08,.04,(z1-z0)*.68-.08,box]);
      p.push([i*dw+.04,Dp,z0+(z1-z0)*.7,dw-.08,.04,(z1-z0)*.3-.06,glassTop?'#c7d2d4':box,glassTop?'glass':undefined]);
      p.push([i*dw+(i%2?.12:dw-.16),Dp+.04,z0+.2,.04,.04,.45,C.nickel]);
    }
    if(crown)p.push([-.05,0,z1,W+.1,Dp+.12,.25,box]);
    return p;
  }
  function closetRun(W,{H=8.6,double=true,shelf=true,clothes=true,seed=1}={}){
    // Tailored Closet white laminate: towers, double or single hang, top shelf; hanging clothes as soft blocks
    const p=[[0,0,0,.08,1.15,H-1.1,C.laminate],[W-.08,0,0,.08,1.15,H-1.1,C.laminate]];
    if(shelf)p.push([0,0,H-1.3,W,1.2,.07,C.laminate]);
    const rods=double?[3.4,6.8]:[5.6];
    const tones=[D_.navy,D_.cream,D_.greige,D_.charcoal,D_.denim,D_.blush,D_.olive,D_.white,D_.rust,D_.slate];
    for(const r of rods){
      p.push([.08,.5,r,W-.16,.05,.05,C.nickel]);
      if(clothes){let u=.15,k=seed*7+Math.round(r);while(u<W-.35){const w=.12+((k*11)%4)*.04,len=double?2.5+((k*5)%3)*.3:3.6+((k*5)%4)*.35;
        p.push([u,.15,Math.max(.2,r-len),w,.85,len-.08,tones[k%tones.length]]);u+=w+.04;k++;}}
    }
    if(shelf)for(let i=0;i<3;i++)p.push([.3+i*(W-.6)/3,.1,H-1.23,(W-.6)/3-.15,.9,.55,[D_.linen,D_.greige,D_.white][i%3]]);
    return {W,parts:p,block:false};
  }
  const LINENS=['#e9e4d8','#f1ece1','#d9d3c6','#cfc8b8','#dcd6c8'];
  function shelving(W,{H=7,Dp=1.2,n=5,color=C.laminate,stuff=true,seed=3,goods:goodsIn=null}={}){
    const p=[[0,0,0,.06,Dp,H,color],[W-.06,0,0,.06,Dp,H,color]];
    const goods=goodsIn||['#d9c9a8','#e9e4d8','#a4593a','#5f7a4a','#c49a45','#8d6e52','#f1ece1','#3f4e66'];
    for(let i=0;i<n;i++){const z=.6+i*(H-.8)/(n-1);p.push([0,0,z,W,Dp,.06,color]);
      if(stuff&&i<n-1){let u=.15,k=seed+i*5;while(u<W-.5){const w=.35+((k*7)%3)*.2,h=.45+((k*3)%4)*.15;if(k%4)p.push([u,.15,z+.06,w,Dp-.3,h,goods[k%goods.length]]);u+=w+.08;k++;}}}
    return {W,parts:p,block:false};
  }
  function vanity(W,box,top,{sinks=1,H=2.9,Dp=1.75,mid=null}={}){
    const p=[[0,0,0,W,Dp,.33,C.black],[0,0,.33,W,Dp,H-.33,box],[-.02,0,H,W+.04,Dp+.06,.1,top],[0,0,H+.1,W,.06,.33,top]];
    const sinkU=sinks===1?[W/2]:[W*.22,W*.78];
    for(const u of sinkU){p.push([u-.75,.45,H+.1,1.5,.95,.03,'#cfd3d2']);p.push([u-.6,.55,H+.13,1.2,.75,.015,'#8f989a']);p.push([u-.06,.12,H+.1,.12,.35,.45,C.nickel,'cyl']);p.push([u-.06,.2,H+.5,.12,.45,.06,C.nickel]);}
    const n=Math.max(1,Math.round(W/1.25)),dw=W/n;
    for(let i=0;i<n;i++){p.push([i*dw+.04,Dp,.4,dw-.08,.04,H-.5,box]);p.push([i*dw+dw/2-.2,Dp+.04,H-.4,.4,.04,.04,C.nickel]);}
    if(mid){for(let k=0;k<mid.count;k++){const u0=mid.u0+k*mid.w;for(let j=0;j<3;j++)p.push([u0+.04,Dp+.01,.45+j*(H-.55)/3,mid.w-.08,.04,(H-.55)/3-.06,box]);}}
    return {W,parts:p,block:true};
  }
  const toilet=()=>({W:1.6,block:true,parts:[[.4,.05,0,.8,1.5,.9,C.porcelain],[.3,.55,.9,1.0,1.7,.5,C.porcelain],[.32,.6,1.4,.96,1.6,.07,'#ecebe6'],
    [.2,0,.9,1.2,.7,1.6,C.porcelain],[.17,0,2.5,1.26,.74,.07,C.porcelain],[.65,.3,2.57,.3,.12,.05,C.nickel]]});
  // Running taps for a vanity placed with put(level, room, ..., bx, by, face, vanity(W, ...)): one 'water' mover per sink, the stream
  // falling from the spout tip (v .6, at the spout bar's height) into the basin; same sink positions as vanity() draws.
  function vanityTaps(level,id,noun,bx,by,face,W,{sinks=1,H=2.9}={}){
    const sinkU=sinks===1?[W/2]:[W*.22,W*.78];
    sinkU.forEach((u,i)=>{
      const [x,y]=place(bx,by,face,W,[[u,.6,0,0,0,0]])[0];
      const which=sinks===1?'':(i===0?' (left)':' (right)');
      movers.push({id:sinks===1?id:id+'-'+(i+1),kind:'water',noun,level,spout:[x,y,H+.5],floor:H+.13,at:[x,y,H+.35],reach:5,cone:30,
        on:'Turn on '+noun+which,off:'Turn off '+noun+which,parts:[],loop:{kind:'water',gain:.5}});
    });
  }
  // Flush for a toilet placed with put(..., bx, by, face, toilet()): aim at the tank lid; a flush and a refill, nothing moves.
  function toiletFlush(level,id,bx,by,face){
    const [x,y]=place(bx,by,face,1.6,[[.8,.4,0,0,0,0]])[0];
    movers.push({id,kind:'flush',noun:'toilet',level,at:[x,y,2.4],reach:4.5,cone:34,on:'Flush toilet',off:'Flushing...',parts:[],run:5,runLoop:'water',runGain:.3});
  }
  // A shower or tub spray: a cone of water from the head to the floor (or the tub's water line).
  const showerSpray=(level,id,noun,x,y,z,floor,spray=.42)=>movers.push({id,kind:'water',spray,noun,level,spout:[x,y,z],floor,at:[x,y,Math.min(z,5.2)],reach:7,cone:30,
    on:'Turn on '+noun,off:'Turn off '+noun,parts:[],loop:{kind:'shower',gain:.55}});
  const towelBar=(W,z=4)=>({W,block:false,parts:[[0,0,z,.08,.25,.08,C.nickel],[W-.08,0,z,.08,.25,.08,C.nickel],[0,.2,z,W,.06,.06,C.nickel],[.15,.22,z-1.5,W-.3,.12,1.5,D_.white]]});
  const washer=(stack=false,color='#eef0f0')=>({W:2.25,block:true,parts:[[0,0,0,2.25,2.4,3.1,color],[.45,2.4,.6,1.3,.03,1.3,'#5d666c','cyl'],[.1,2.38,2.65,2.05,.04,.35,'#cfd3d4'],
    ...(stack?[[0,0,3.15,2.25,2.4,3.0,color],[.45,2.4,3.75,1.3,.03,1.3,'#5d666c','cyl'],[.1,2.38,5.8,2.05,.04,.3,'#cfd3d4']]:[])]});

  // A front loader raised on a drawer pedestal.
  function onPedestal(piece,h=1.2,color='#e4e6e6'){
    const {W}=piece;
    return {W,block:true,parts:[[0,0,0,W,2.4,h-.02,color],[.08,2.4,.15,W-.16,.03,h-.35,color],[W/2-.45,2.43,h-.35,.9,.04,.06,C.nickel],
      ...piece.parts.map(([u,v,z,...rest])=>[u,v,z+h,...rest])]};
  }
  // Built-in lockers: shoe cubbies under a bench, hooks with coats and bags above it, a cubby across the top.
  function lockers(W,color,{n=4,Dp=1.5,H=7.5}={}){
    const w=W/n,p=[[0,0,0,W,.05,H,color],[0,0,0,W,Dp,.25,color],[0,0,.85,W,Dp,.06,color],[0,0,1.5,W,Dp+.1,.15,color],
      [0,0,6.0,W,Dp,.08,color],[0,0,H-.1,W,Dp,.1,color],[0,.05,4.9,W,.04,.35,color]];
    for(let i=0;i<=n;i++){const u=Math.min(Math.max(i*w-.04,0),W-.08);
      p.push([u,0,0,.08,Dp,1.5,color],[u,0,1.65,.08,Dp*.75,4.35,color],[u,0,6.08,.08,Dp,H-6.18,color]);}
    const coats=[D_.navy,D_.cognac,D_.sage,D_.charcoal,D_.rust,D_.denim],shoes=[D_.charcoal,'#e9e4d8',D_.walnut,D_.denim];
    for(let i=0;i<n;i++){
      const u=i*w;
      for(const f of [.3,.7])p.push([u+w*f-.04,.09,5.02,.08,.2,.08,C.black]);
      p.push([u+w*.18,.15,2.7+(i%3)*.2,w*.4,.45,2.35-(i%3)*.2,coats[i%coats.length]]);
      if(i%2===0)p.push([u+w*.62,.15,3.9,w*.24,.35,1.1,coats[(i+3)%coats.length]]);
      p.push([u+w*.15,.2,6.08,w*.7,Dp-.35,.8,i%2?'#c4ae8a':D_.linen]);
      for(const [z,k] of [[.25,0],[.91,1]])for(const f of [.16,.56])if((i+k+(f>.5))%4!==3)
        for(const d of [0,.14])p.push([u+w*f+d*w,.45,z,w*.11,.8,.25,shoes[(i*2+k+(f>.5))%shoes.length]]);
    }
    return {W,parts:p,block:true};
  }

  // ================================================================ FIRST FLOOR
  const M='main';
  // ---- Kitchen (cabinet drawings rev. 12/3/26, Select layout; run lengths fitted to the traced walls)
  {
    const W0=30.25,Y0=14.0,Y1=26.5,k=(Y1-Y0)/161;             // west wall run: 161" on the drawing over 12.5 ft traced
    const at=inch=>Y0+inch*k;
    // redlines 12/7: 36 in 3-drawer, then the 18 in moved next to the range, now a vertical baking sheet and cutting board cabinet with a wire divider
    const seg=[[0,3.5,'filler'],[3.5,39.5,'3DB36'],[39.5,57.5,'tray'],[57.5,87.5,'range'],[87.5,123.5,'3DB36'],[123.5,161,'corner 3DB36']];
    const parts=[];
    for(const [a,b,kind] of seg){
      const y0=at(a),y1=at(b),L=y1-y0;
      if(kind==='range'){
        parts.push(...place(W0,(y0+y1)/2,'E',L,[[0,0,0,L,2.1,3.0,C.stainless],[0,0,3.0,L,2.1,.08,C.black],[.1,2.08,.5,L-.2,.04,1.85,C.stainlessDark],[.1,2.12,2.55,L-.2,.04,.3,C.black],
          ...[.25,.5,.75].map(f=>[L*f-.12,2.12,2.6,.12,.05,.12,C.nickel,'cyl']),[0,0,3.08,L,.35,.5,C.stainless],[.1,.05,3.58,L-.2,.2,.12,C.black],...[[.25,.3],[.75,.3],[.25,.72],[.75,.72]].map(([fu,fv])=>[L*fu-.3,.3+fv*1.2,3.08,.6,.6,.04,C.black,'cyl'])]));
        continue;
      }
      if(kind==='tray'){
        // one full-height door, no drawer head; the pull sits on the range side
        parts.push(...place(W0,(y0+y1)/2,'E',L,[...baseRun(L,C.briar,C.izaro,{doors:false}),[.04,2.0,.4,L-.08,.04,2.43,C.briar],[.14,2.04,1.6,.05,.05,1.1,C.nickel]]));
        continue;
      }
      parts.push(...place(W0,(y0+y1)/2,'E',L,baseRun(L,C.briar,C.izaro,{doors:kind!=='filler'})));
    }
    add(M,'kitchen','Perimeter base cabinets, Briar maple, Calacatta Izaro quartz; 30" range, 18" vertical baking sheet cabinet with wire divider','drawing',parts,{block:true});
    // uppers: 51" stacked with traditional crown (CRWN3) to the 9 ft ceiling; hood over the range; microwave tower at the corner
    const up=[];
    for(const [a,b,kind] of seg){
      const y0=at(a),y1=at(b),L=y1-y0;
      if(kind==='range'){
        up.push(...place(W0,(y0+y1)/2,'E',L,[[.05,0,5.55,L-.1,1.75,.55,C.stainless],[L/2-.55,0,6.1,1.1,.9,2.9,C.stainless],[.1,1.74,5.56,L-.2,.02,.08,C.stainlessDark]]));
        continue;
      }
      if(kind==='corner 3DB36'){
        up.push(...place(W0,(y0+y1)/2,'E',L,[...upperRun(L,C.briar,{z0:4.5}),[.3,1.06,4.75,L-.6,.06,1.25,C.black],[.4,1.1,4.85,L-1.1,.02,1.0,'#20272c'],[L-.65,1.1,5.1,.3,.02,.5,'#3c4246']]));
        continue;
      }
      if(kind==='filler'){up.push(...place(W0,(y0+y1)/2,'E',L,[[0,0,4.5,L,1.05,4.25,C.briar],[-.05,0,8.75,L+.1,1.17,.25,C.briar]]));continue;}
      up.push(...place(W0,(y0+y1)/2,'E',L,upperRun(L,C.briar,{glassTop:true})));
    }
    add(M,'kitchen','Stacked 51" uppers with crown, chimney hood, microwave cabinet','drawing',up);
    // backsplash: Mesmerist 3x12 Spirit, 50/50 horizontal, under the uppers and to the ceiling at the hood
    const bs=[[W0,Y0,3.0,.04,Y1-Y0-2.1,1.5,C.backsplash],[W0,at(57.5),4.5,.04,at(87.5)-at(57.5),4.5,C.backsplash]];
    add(M,'kitchen','Backsplash, Mesmerist 3x12 Spirit (50/50, to the ceiling at the hood)','selection',bs);
    // hood light and cooktop burners (movers)
    {
      const yc=(at(57.5)+at(87.5))/2,L=at(87.5)-at(57.5);
      movers.push({id:'range-hood',kind:'toggle',noun:'range hood',level:M,at:[31.2,yc,5.4],reach:7,cone:34,on:'Turn on range hood',off:'Turn off range hood',sfxOn:'click',sfxOff:'click',parts:[],loop:{kind:'fan',gain:.5},
        glow:[[W0+.25,yc-L/2+.3,5.5,1.5,L-.6,.05,'#fff1cf','lamp']]});
      const burners=[];
      for(const fu of [.28,.72])for(const fv of [.24,.62])burners.push([W0+fv*2.1-.25,yc-L/2+fu*L-.25,3.08,.5,.5,.03,'#ff6a2a','lampcyl']);
      movers.push({id:'cooktop',kind:'toggle',noun:'cooktop',level:M,at:[31.3,yc,3.4],reach:5,cone:34,on:'Turn on cooktop',off:'Turn off cooktop',sfxOn:'click',sfxOff:'click',parts:[],loop:{kind:'sizzle',gain:.35},hazard:true,hideOff:true,glow:burners});
    }
    // under-cabinet LED strip
    add(M,'kitchen','LED under-cabinet lighting','selection',[[W0+.9,Y0+.3,4.45,.12,at(57.5)-Y0-.4,.03,C.lampGlow,'lamp'],[W0+.9,at(87.5)+.1,4.45,.12,at(123.5)-at(87.5)-.2,.03,C.lampGlow,'lamp']]);
    // south run: corner, 51" cased opening to the rear foyer, refrigerator with panels, bases to the pantry wall
    const S=26.5,sp=[];
    sp.push(...place(36.392+.06,S,'N',.12,[[0,0,0,.12,2.1,8.75,C.briar]]));                     // REP24 end panel
    // refrigerator: a hollow cabinet (shelves, crispers, food) with two French doors and a bottom freezer drawer that open (movers)
    {
      const WH='#eef1f1',GL='#cfe3e6',dark=C.stainlessDark,fb=37.992,FW=3.0,H=2.35;
      const food=[[.3,.6,3.45,.4,.4,.75,'#f4f4f0'],[.36,.66,4.2,.28,.28,.08,'#3a6ea5'],[.85,.6,3.45,.35,.35,.7,'#f0a830'],[1.35,.7,3.45,.3,.3,.45,'#b5472f','cyl'],[1.75,.7,3.45,.3,.3,.45,'#6e8f3f','cyl'],
        [2.15,.5,3.45,.6,.9,.35,'#d9e2e8'],[.4,.5,4.3,.9,.5,.3,'#e8dcc0'],[1.5,.8,4.3,.4,.25,.2,'#f1e08a'],[2.0,.5,4.3,.7,.7,.5,'#c8452b'],
        [.5,.6,5.1,.8,.7,.5,'#6aa84f'],[1.6,.8,5.1,.3,.3,.8,'#2d5a3a','cyl'],[2.1,.6,5.1,.5,.5,.3,'#8a2b5c']];
      sp.push(...place(fb,S,'N',FW,[[0,0,0,.1,H,6.0,WH],[2.9,0,0,.1,H,6.0,WH],[0,0,0,3,.1,6.0,WH],[0,0,5.92,3,H,.08,dark],[0,0,0,3,H,.3,dark],[0,0,2.5,3,2.25,.1,WH],
        ...[3.4,4.25,5.05].map(z=>[.1,.25,z,2.8,1.95,.05,GL]),[.15,.3,2.65,1.3,1.9,.3,'#d4e6e0'],[1.55,.3,2.65,1.3,1.9,.3,'#d4e6e0'],...food]));
      const lightParts=place(fb,S,'N',FW,[[.7,.4,5.84,1.6,.5,.07,'#fff6dc','lamp']]);
      const door=(id,u0,hingeX,angle,atX)=>{
        const w=1.48;
        return {id,kind:'swing',noun:'fridge door',level:M,hinge:[hingeX,S-H,0],axis:'v',angle,at:[atX,S-H-.05,4.3],reach:5.5,cone:32,on:'Open fridge door',off:'Close fridge door',sfxOn:'whoosh',sfxOff:'thunk',
          parts:place(fb,S,'N',FW,[[u0,H,2.6,w,.03,3.35,C.stainless],[u0,H-.1,2.6,w,.1,3.35,WH],
            [u0<1?1.38:1.56,H+.03,3.2,.06,.08,1.6,dark],
            [u0+.06,H-.25,3.3,w-.12,.25,.08,'#d4e6e0'],[u0+.06,H-.25,4.2,w-.12,.25,.08,'#d4e6e0'],[u0+.06,H-.25,5.0,w-.12,.25,.08,'#d4e6e0'],
            [u0+.2,H-.2,3.38,.3,.2,.7,'#e2b64c','cyl'],[u0+.7,H-.2,3.38,.28,.2,.55,'#a8412c','cyl'],[u0+.3,H-.2,4.28,.35,.2,.5,'#e8e2cf','cyl']])};
      };
      movers.push(door('fridge-door-e',.04,39.452,-1.75,38.792),door('fridge-door-w',1.5,36.532,1.75,37.192));
      movers.push({id:'freezer',kind:'slide',noun:'freezer drawer',level:M,delta:[0,-1.7,0],at:[37.992,S-2.4,1.4],reach:5.5,cone:32,on:'Open freezer drawer',off:'Close freezer drawer',sfxOn:'whoosh',sfxOff:'thunk',
        parts:place(fb,S,'N',FW,[[.04,H,.3,2.92,.03,2.2,C.stainless],[.6,H+.03,2.25,1.8,.08,.06,dark],[.12,.2,.45,2.76,2.1,.06,WH],[.12,.2,.5,.06,2.1,.9,WH],[2.82,.2,.5,.06,2.1,.9,WH],[.12,.2,.5,2.76,.06,.9,WH],[.12,2.25,.5,2.76,.1,.9,WH],
          [.3,.6,.55,.7,.5,.2,'#4f9a4c'],[1.2,.6,.55,.5,.5,.45,'#f1d7e0'],[1.9,.5,.55,.8,.9,.1,'#d9a44a'],[.4,1.3,.55,.6,.7,.3,'#e8c15a'],[1.3,1.4,.55,.9,.5,.25,'#9bbfe0']])});
      movers.push({id:'fridge-light',kind:'toggle',noUse:true,level:M,hideOff:true,follow:{ids:['fridge-door-e','fridge-door-w'],from:.05},parts:[],glow:lightParts});
    }
    sp.push(...place(36.392+1.62,S,'N',3.24,upperRun(3.24,C.briar,{Dp:2.0,z0:6.3})));            // RW3733B over the refrigerator
    // base run east of the refrigerator, from the signed cabinet drawings (OH251 CABINET DRAWINGS, printed 12/8/26, signed 12/9):
    // 1.5 in REP24 panel, B18R door and drawer cabinet, 24 in BAR.WINE beverage fridge, then a 3 in filler at the wall with a 1 in extended stile.
    // The run is laid out from the east wall, so the refrigerator sits 37 in + panels west of it (36.39-39.72).
    sp.push(...place(39.66,S,'N',.12,[[0,0,0,.12,2.1,8.75,C.briar]]));                            // REP24 panel between the refrigerator and the cabinet
    sp.push(...place(40.47,S,'N',1.5,baseRun(1.5,C.briar,C.izaro)));                               // B18R, one door and drawer, 39.72-41.22
    sp.push(...place(43.3475,S,'N',.255,baseRun(.255,C.briar,C.izaro,{doors:false})));            // 3 in filler against the wall
    {
      const W=2.0,bev=[[0,.15,0,W,1.75,.35,C.black],[0,0,.35,.05,2.0,2.5,C.stainless],[W-.05,0,.35,.05,2.0,2.5,C.stainless],[0,0,2.8,W,2.0,.08,C.stainless],
        [.05,0,.35,W-.1,.05,2.5,'#1c2326'],[.05,0,.35,W-.1,2.0,.05,'#1c2326'],                                  // back and floor of the cabinet
        [.1,2.0,.37,W-.2,.04,.08,C.black],[.2,.12,2.74,W-.4,.05,.03,'#f7f1dc','lamp'],
        [-.02,0,2.88,W+.04,2.08,.1,C.izaro]];
      const cans=['#b3292b','#c9ced0','#2e5f9e','#3d8a4f','#e0a82e','#25272a'];
      [.4,1.0,1.6,2.2].forEach((z,r)=>{
        bev.push([.05,.1,z,W-.1,1.85,.03,'#aeb6b8']);                                                        // wire shelf
        for(let j=0;j<2;j++)for(let i=0;i<7;i++)bev.push([.12+i*.25,.7+j*.5,z+.03,.21,.21,.4,cans[(i+j*2+r*3)%cans.length],'cyl']);
      });
      sp.push(...place(42.22,S,'N',W,bev));
      // glass door with its stainless frame and handle (handle on the east, wall-end side), hinged on the west edge (mover)
      movers.push({id:'beverage-fridge',kind:'swing',noun:'beverage fridge',level:M,hinge:[42.22-W/2,S-2.0,0],axis:'v',angle:1.6,at:[42.26,S-2.1,1.8],reach:5.5,cone:32,
        on:'Open beverage fridge',off:'Close beverage fridge',sfxOn:'whoosh',sfxOff:'thunk',
        parts:place(42.22,S,'N',W,[[.07,2.0,.5,W-.14,.03,2.2,'#2b3d44','glass'],
          [.03,2.0,.43,.07,.06,2.4,C.stainless],[W-.1,2.0,.43,.07,.06,2.4,C.stainless],[.03,2.0,.43,W-.06,.06,.08,C.stainless],[.03,2.0,2.75,W-.06,.06,.08,C.stainless],
          [.14,2.07,.8,.05,.07,1.5,C.nickel]])});
    }
    sp.push(...place(41.598,S,'N',3.755,upperRun(3.755,C.briar)));                               // W4436 plus its 1 in extended stile, 39.72 to the wall
    sp.push(...place(41.598,S,'N',3.755,[[0,0,3.0,3.755,.04,1.5,C.backsplash]]));
    add(M,'kitchen','South wall: 36" French-door refrigerator with Briar panels and RW3733B, B18R, 24" glass-door beverage fridge with cans, 3" filler, W4436','drawing',sp,{block:true});
    // island: DWEP3DISH, RSB36B (Neoroc 60/40, Kohler Bellera faucet), B18TB double trash; 34.25" half wall; 2 ft seating overhang
    const isl=[];
    isl.push(...place(37.875,17.31,'W',6.62,[[0,0,0,6.62,2,.35,C.black],[0,0,.35,2.0,2,2.53,C.briar],[2.0,0,.35,2.9,2,1.5,C.briar],[4.9,0,.35,1.72,2,2.53,C.briar],   // base cabinet, open under the bowls
      [.05,2,.4,1.9,.015,2.4,'#c9cfd1'],                                                         // dishwasher tub (north end; the door is a mover)
      [2.0,2,.4,2.9,.04,1.8,C.briar],[2.05,2,2.35,2.8,.04,.45,C.briar],                            // sink base
      [5.0,2,.4,1.55,.04,2.4,C.briar],[5.2,2.04,2.5,1.15,.04,.04,C.nickel]]));                    // trash pull-out
    // quartz top cut around the 60/40 bowls (x 36.35-37.8; 40 bowl y 16.1-17.25, 60 bowl y 17.35-18.8)
    isl.push([35.75,13.85,2.88,.6,7.0,.12,C.izaro],[37.8,13.85,2.88,2.95,7.0,.12,C.izaro],[36.35,13.85,2.88,1.45,2.25,.12,C.izaro],
             [36.35,18.8,2.88,1.45,2.05,.12,C.izaro],[36.35,17.25,2.88,1.45,.1,.12,C.izaro]);                                            // quartz top over cabinets, half wall and overhang
    // 60/40 undermount sink: two real basins, 14" deep (floor at z 1.85), steel walls, drains, lip around the cut
    const sinkTop=3.0,fl=1.85,wall='#9a9ea0',bowls=[[16.1,17.25],[17.35,18.8]];
    for(const [y0,y1] of bowls){
      isl.push([36.35,y0,fl,1.45,y1-y0,.02,'#3c3f41']);                                          // bowl floor
      isl.push([36.35,y0,fl,.04,y1-y0,sinkTop-fl-.12,wall],[37.76,y0,fl,.04,y1-y0,sinkTop-fl-.12,wall],
               [36.35,y0,fl,1.45,.04,sinkTop-fl-.12,wall],[36.35,y1-.04,fl,1.45,.04,sinkTop-fl-.12,wall]);  // bowl walls
      isl.push([37.0,(y0+y1)/2-.11,fl+.02,.22,.22,.012,'#1d1f20','cyl']);                          // drain
      isl.push([36.31,y0-.04,sinkTop,1.53,.04,.02,'#b3b7b9'],[36.31,y1,sinkTop,1.53,.04,.02,'#b3b7b9'],
               [36.31,y0,sinkTop,.04,y1-y0,.02,'#b3b7b9'],[37.8,y0,sinkTop,.04,y1-y0,.02,'#b3b7b9']);     // lip on the counter
    }
    isl.push([36.35,17.25,sinkTop-.05,1.45,.1,.07,'#b3b7b9']);                                    // divider cap
    isl.push([37.9,17.15,sinkTop,.3,.3,.06,C.stainless,'cyl']);                              // faucet base
    isl.push([37.99,17.24,sinkTop+.06,.12,.12,1.05,C.stainless,'cyl']);                           // neck
    isl.push([36.88,17.24,sinkTop+1.04,1.23,.12,.1,C.stainless]);                                   // arched spout reaching over the divider
    isl.push([36.86,17.22,sinkTop+.82,.16,.16,.22,C.stainlessDark,'cyl']);                         // spout head
    isl.push([38.2,17.55,sinkTop,.08,.08,.4,C.stainless,'cyl'],[37.98,17.55,sinkTop+.4,.3,.07,.07,C.stainless]); // side lever
    isl.push([38.05,16.5,sinkTop,.14,.14,.4,C.stainlessDark,'cyl']);                          // soap dispenser
    isl.push([38.05,16.25,sinkTop,.1,.1,.35,C.nickel,'cyl']);                                  // disposal air switch
    movers.push({id:'kitchen-sink',kind:'water',noun:'kitchen faucet',level:M,spout:[36.94,17.37,sinkTop+.82],floor:1.9,at:[37.4,17.3,3.95],reach:5.5,cone:34,on:'Turn on kitchen faucet',off:'Turn off kitchen faucet',parts:[],loop:{kind:'water',gain:.6}});
    isl.push([38.75,13.95,0,2.0,6.9,.02,C.izaroVein,'flat']);                                    // shadow line under the overhang
    isl.push([40.55,14.0,0,.12,.12,2.88,C.briar],[40.55,20.5,0,.12,.12,2.88,C.briar]);           // overhang corbel posts
    isl.push([38.75,14.0,0,.06,6.6,2.88,C.briar]);                                               // wood back panel (24WP9634.5)
    {
      const dw=parts=>place(37.875,17.31,'W',6.62,parts),WH='#dfe3e4';
      movers.push({id:'dishwasher',kind:'swing',noun:'dishwasher',level:M,hinge:[35.835,15.0,.4],axis:'y',angle:1.45,at:[35.8,15.0,2.0],reach:6.5,cone:34,on:'Open dishwasher',off:'Close dishwasher (starts a cycle)',sfxOn:'click',sfxOff:'thunk',run:16,runLoop:'wash',
        parts:dw([[.05,2.0,.4,1.9,.04,2.4,C.stainless],[.05,1.92,.4,1.9,.08,2.4,WH],[.15,2.05,2.5,1.6,.05,.07,C.stainlessDark],[.1,1.96,.45,1.8,.04,.3,'#b7bdbf']])});
      const rack=[[.2,.4,.55,1.6,1.5,.04,'#aab0b2'],[.2,.4,.55,.04,1.5,.5,'#aab0b2'],[1.76,.4,.55,.04,1.5,.5,'#aab0b2']];
      for(let i=0;i<6;i++)rack.push([.35+i*.24,.55,.65,.04,1.2,1.0,'#f2f2ee','cyl']);
      rack.push([.3,1.0,.6,.5,.5,.35,'#7da0b4','cyl'],[1.2,1.0,.6,.45,.45,.3,'#e9d9c0','cyl']);
      movers.push({id:'dishwasher-rack',kind:'slide',noUse:true,level:M,delta:[-1.3,0,0],follow:{ids:['dishwasher'],from:.4},parts:dw(rack)});
    }
    add(M,'kitchen','Island: dishwasher, 60/40 sink, double trash; Calacatta Izaro top, 2 ft overhang','drawing',isl,{block:true});
    for(const y of [14.4,16.35,18.3])put(M,'kitchen','Counter stool','design',41.75,y+.65,'W',stool(D_.cognac));
    put(M,'kitchen','Bowl of lemons','design',38.0,19.3,'S',{W:1.2,parts:[[0,0,3.0,1.2,1.2,.3,D_.white,'cyl'],[.2,.2,3.2,.8,.8,.2,'#e6c84c','cyl']]});
  }
  // ---- Dinette
  put(M,'dinette','Dining table, white oak','design',37.15,2.6,'S',diningTable(7,3.5));
  for(const x of [34.6,37.15,39.7]){put(M,'dinette','Dining chair','design',x,1.35,'S',diningChair(D_.oatmeal));put(M,'dinette','Dining chair','design',x,7.55,'N',diningChair(D_.oatmeal));}
  put(M,'dinette','Rug','design',37.15,.9,'S',rug(9.5,7.4,D_.greige,D_.linen));
  put(M,'dinette','Sideboard','design',30.25,4.3,'E',{W:5.5,block:true,parts:[[0,0,.4,5.5,1.5,2.4,D_.walnut],[.1,.1,0,.12,.12,.4,D_.ebony],[5.28,.1,0,.12,.12,.4,D_.ebony],[1.0,.3,2.8,.5,.5,1.2,D_.cream,'cyl'],[3.6,.2,2.8,.9,.9,.25,D_.oak,'cyl']]});
  put(M,'dinette','Art, abstract landscape','design',30.25,4.3,'E',art(4.5,3,'#9fa88f'));
  put(M,'dinette','Fiddle-leaf fig','design',31.7,1.0,'S',plant(1.15,D_.white));
  // ---- Great room: Dimplex Ignite XL, Arizona Drystack to the ceiling with returns, Marsh Cocoa floating beam mantel
  {
    // A-101: the fireplace bump-out is the plan's own chase, x 60.5 (its face) to 61.5 (the east wall), y 14.375 to 20.875.
    // Stone 2 1/8" thick goes on its face and wraps both sides back to the east wall; nothing projects past the plan.
    const fx=61.5,y0=14.375,y1=20.875,parts=[],T=.18,F=60.5-T;      // fx = east wall face, F = x of the stone face
    // stone, banded in three tones so it reads as stacked ledgestone: the face, then returns up both sides of the bump-out
    const tones=[C.stone,C.stone2,C.stone3],tn=(z,k)=>tones[k%3];
    const top=yy=>18-Math.max(0,20.9-yy)/3-.02;    // stone to the sloped ceiling (D-1.60): 16'-1 1/2" at the north edge, 18'-2 3/4" at the south
    for(let i=0,z=0;z<top(y1)+.04;i++){const h=.2+((i*7)%3)*.07;
      for(let j=0,y=y0-T;y<y1+T-.01;j++){const w=Math.min(y1+T-y,1.1+((i*5+j*3)%4)*.35),t=top(y+w)+.04;if(z<t)parts.push([F,y,z,T,w-.02,Math.min(h,t-z)-.02,tn(z,i+j)]);y+=w;}
      for(const [ys,tt] of [[y0-T,top(y0-T)],[y1,top(y1+T)]])for(let j=0,x=F+T;x<fx-.01;j++){const w=Math.min(fx-x,.7+((i*3+j*5)%3)*.25);if(z<tt+.04)parts.push([x,ys,z,w-.02,T,Math.min(h,tt+.04-z)-.02,tn(z,i+j+1)]);x+=w;}
      z+=h;}
    // D-1.60: Dimplex IgniteXL 60 unit 61 7/16" x 16 1/2", finish opening 60 5/16" x 15 13/16", raised so the TOP of the unit sits 31 15/16" above the floor (R.O. top; mantel about 16" higher); mantel top 4'-6" (54") approx.
    const yc=(y0+y1)/2,uw=61.4375/12,uh=16.5/12,zb=31.9375/12-uh;
    parts.push([F-.12,yc-uw/2,zb-.08,.14,uw,uh+.16,C.black]);                                 // firebox surround
    parts.push([F-.14,yc-uw/2+.2,zb,.03,uw-.4,uh-.08,'#2a2e33','glass']);
    parts.push([F-.16,yc-uw/2+.4,zb+.1,.02,uw-.8,.3,'#f08a3c','lamp']);                      // flame line
    // floating beam mantel, top at 4.5: 66" long, centered, stopping short of the corners so stone runs past both ends
    // (like the builder's Brighton Dr. model, where the beam is about 3/4 of the stone width); 8" deep, 5 1/2" thick
    const mw=66/12;parts.push([F-8/12,yc-mw/2,4.04,8/12,mw,.46,C.cocoa]);
    add(M,'great room','Fireplace: Dimplex Ignite XL, Arizona Drystack to ceiling, Marsh Cocoa mantel','selection',parts,{block:true,keep:true});   // keep: every stone piece is drawn in light graphics too (the return pieces are small)
    put(M,'great room','Television 75"','design',F,yc,'W',(()=>{
      // art-mode scene: dusk lake with layered ridges, lit like a Frame-style TV
      const W=75*.8716/12,H=W*.57,z=4.85,x0=.1,sw=W-.2,z0=z+.1,sh=H-.2,v=.125,parts=tv(W,z).parts.slice();
      const sky=['#f3c9a0','#efb78f','#e6a184','#cf8a82','#a87b88'];
      sky.forEach((c,i)=>parts.push([x0,v,z0+sh*(.38+.62*(1-(i+1)/5)),sw,.006,sh*.62/5+.002,c,'lamp']));
      parts.push([x0+sw*.62,v+.002,z0+sh*.66,.34,.006,.34,'#fff1d2','lamp']);               // low sun
      const ridges=[['#7d6a7c',.5,.14],['#5f5870',.4,.16],['#43435a',.3,.14],['#2d3347',.2,.1]];
      ridges.forEach(([c,h,a],k)=>{const n=14,w=sw/n;for(let i=0;i<n;i++){const hh=sh*(h+a*(.5+.5*Math.sin(i*1.3+k*2.1))*.8);parts.push([x0+i*w,v+.003*(k+1),z0+sh*.18,w+.002,.006,hh-sh*.18+.0,c,'lamp']);}});
      parts.push([x0,v+.02,z0,sw,.006,sh*.2,'#e9b58d','lamp']);                           // lake
      parts.push([x0+sw*.6,v+.022,z0+sh*.02,.3,.006,sh*.16,'#fff1d2','lamp']);             // sun glint
      return{W,block:false,parts};
    })());   // 75" 16:9, wall-mounted above the mantel
    {const W=75*.8716/12,z=4.85,H=W*.57;
     movers.push({id:'great-room-tv',kind:'toggle',noun:'TV',level:M,at:[F-.3,yc,z+H/2],reach:20,cone:12,on:'Turn on TV',off:'Turn off TV (back to art mode)',sfxOn:'click',sfxOff:'click',
       parts:[],loop:{kind:'crowd',gain:.32},hideOff:true,glow:place(F,yc,'W',W,tvPicture(W,z,'game',.1))});}
  }
  put(M,'great room','Sofa, oatmeal performance linen','design',49.6,17.55,'E',sofa(8.2,D_.oatmeal));
  put(M,'great room','Throw pillows','design',49.6,17.55,'E',throwPillows(8.2,[D_.rust,D_.sage,D_.navy]));
  put(M,'great room','Lounge chair, cognac leather','design',55.5,11.3,'S',armchair(D_.cognac));
  put(M,'great room','Lounge chair, cognac leather','design',55.5,23.8,'N',armchair(D_.cognac));
  put(M,'great room','Coffee table, white oak','design',55.1,15.9,'S',coffeeTable(2.6,3.3));
  put(M,'great room','Rug 9x12, wool','design',54.5,11.6,'S',rug(9.2,12,'#cdbfa8','#9c8b74'));
  put(M,'great room','Side table','design',50.4,12.0,'S',sideTable());
  put(M,'great room','Table lamp','design',50.6,12.3,'S',{W:1,parts:tableLamp()});
  put(M,'great room','Console behind sofa','design',49.0,17.55,'W',{W:6,block:true,parts:[[0,0,2.5,6,1.2,.12,D_.walnut],[.1,.1,0,.12,1,2.5,D_.walnut],[5.78,.1,0,.12,1,2.5,D_.walnut],[.4,.2,2.62,.7,.7,1.1,D_.cream,'cyl'],[4.6,.15,2.62,.9,.9,.2,D_.oak,'cyl']]});
  put(M,'great room','Floor lamp','design',58.9,23.4,'S',floorLamp());
  put(M,'great room','Olive tree','design',60.6,10.2,'S',plant(1.3,D_.charcoal));
  put(M,'great room','Floor outlet (selection: stainless, great room)','selection',53.2,15.4,'S',{W:.4,parts:[[0,0,0,.4,.4,.02,C.stainless,'flat']]});
  // ---- Primary bedroom (cathedral ceiling)
  put(M,'primary bedroom','King bed, upholstered','design',12.5,7.25,'E',bed('king',{frame:D_.greige,head:D_.oatmeal,throwC:D_.sage}));
  put(M,'primary bedroom','Nightstand','design',12.5,3.0,'E',nightstand());
  put(M,'primary bedroom','Nightstand','design',12.5,11.5,'E',nightstand());
  put(M,'primary bedroom','Table lamp','design',12.75,2.75,'E',{W:1,parts:tableLamp('#efe8da')});
  put(M,'primary bedroom','Table lamp','design',12.75,11.25,'E',{W:1,parts:tableLamp('#efe8da')});
  put(M,'primary bedroom','Bench at foot of bed','design',19.9,7.25,'E',bench(5));
  put(M,'primary bedroom','Rug 9x12','design',14.5,7.25,'E',rug(9.5,11.8,D_.linen,'#c9bfae'));
  put(M,'primary bedroom','Dresser, walnut','design',29.95,4.4,'W',dresser(4));
  put(M,'primary bedroom','Television','design',29.95,4.4,'W',tv(4.0,4.3));
  movers.push({id:'primary-bedroom-tv',kind:'toggle',noun:'TV',level:M,at:[29.7,4.4,5.45],reach:16,cone:12,on:'Turn on TV',off:'Turn off TV',sfxOn:'click',sfxOff:'click',
    parts:[],loop:{kind:'show',gain:.22},hideOff:true,glow:place(29.95,4.4,'W',4.0,tvPicture(4.0,4.3,'nature'))});
  put(M,'primary bedroom','Floor lamp','design',29.2,.7,'S',floorLamp());
  put(M,'primary bedroom','Art over bed','design',12.5,7.25,'E',art(5,2.6,'#c7b8a0',D_.walnut,5.3));
  // ---- Primary bath: Pewter raised-height vanity (two VSB3334B, drawer stacks between), Carrara Pisa; tiled shower w/ bench
  // A-101: 8'-3" raised vanity, sinks 16.3 and 20.9 ft from the north wall, one 2020 awning window between them (y 17.6-19.6).
  // Cabinet set RL 12/7: 33 in + two 15 in drawer cabinets + 34 in (98 in with fillers).
  put(M,'primary bath','Double vanity, Pewter, Carrara Pisa quartz, Kohler Caxton sinks','drawing',12.5,18.6,'E',
    vanity(8.17,C.pewter,C.carrara,{sinks:2,H:3.0,Dp:1.85,mid:{u0:2.83,w:1.25,count:2}}));
  for(const y of [16.3,20.9])put(M,'primary bath','Frameless mirror','selection',12.5,y,'E',mirror(2.5,3.2,4.0));
  vanityTaps(M,'primary-bath-sink','primary bath faucet',12.5,18.6,'E',8.17,{sinks:2,H:3.0});
  // Shower in plan coordinates (x 18.6-21.5, y 21-26.6): tile to the ceiling on the north, east and south walls, bench at the south end,
  // glass on the west side (fixed panel and door) where it opens to the bath
  add(M,'primary bath','Shower: Elect 12x24 white to ceiling, tiled bench, frameless glass door','selection',[
    [18.7,21.0,0,2.78,.05,8.95,C.showerTile],[21.45,21.05,0,.05,5.55,8.95,C.showerTile],[18.7,26.57,0,2.78,.05,8.95,C.showerTile],
    [19.8,24.9,0,1.65,1.67,1.5,C.showerTile],[19.8,24.9,1.5,1.65,1.67,.08,'#e4e2dc'],
    [18.45,21.75,0,.05,2.4,6.67,'#dfe8ea','glass'],[18.4,24.2,3.0,.1,.06,.5,C.nickel],[18.45,24.2,0,.05,2.3,.12,C.nickel],[18.45,24.2,6.55,.05,2.3,.12,C.nickel],
    [21.2,23.6,3.3,.25,.4,.6,C.nickel],[21.0,23.7,6.5,.45,.45,.05,C.nickel,'cyl']]);
  showerSpray(M,'primary-shower','shower',20.95,23.92,6.45,0);
  put(M,'primary bath','Toilet, Wellworth comfort height (water closet, south of the bath)','selection',12.5,28.6,'E',toilet());
  toiletFlush(M,'primary-toilet',12.5,28.6,'E');
  put(M,'primary bath','Linen closet shelves','drawing',12.5,24.8,'E',shelving(2.4,{H:7,Dp:1.0,n:6,seed:6}));
  put(M,'primary bath','Towel bar (Eva, brushed nickel)','selection',17.0,14.5,'S',towelBar(2.2,4.2));
  put(M,'primary bath','Bath rug','design',16.3,16.0,'S',rug(2.2,3.6,D_.linen));
  put(M,'primary bath','Plant','design',17.6,14.9,'S',plant(.55,D_.white));
  // ---- Primary walk-in closet (Tailored Closet, white laminate)
  put(M,'primary closet','Double hang, north wall','drawing',25.4,14.5,'S',closetRun(6.8,{seed:2}));
  put(M,'primary closet','Long hang and shelves, east wall','drawing',29.75,20.5,'W',closetRun(9.5,{double:false,seed:5}));
  put(M,'primary closet','Shoe shelves, south wall','drawing',25.2,26.625,'N',shelving(5.4,{H:7,Dp:1.1,n:7,seed:9}));
  put(M,'primary closet','Ottoman','design',25.2,19.6,'S',ottoman(2.2,D_.blush));
  // second walk-in off the primary bath (between bath and laundry)
  put(M,'primary closet','Double hang','drawing',12.5,32.8,'E',closetRun(5.2,{seed:4}));
  put(M,'primary closet','Shelves','drawing',15.4,35.5,'N',shelving(5.0,{n:6,seed:4}));
  // ---- Laundry (Briar RSB30B + B18R, W3030B uppers, Calacatta Izaro, Mustee drop-in, Simplice faucet)
  // Owners (1/1/27): washer and dryer on pedestals with cabinets above them; coat and shoe lockers across on the south wall.
  // Pedestal height, and the cabinet and locker sizes, count and finish, are estimates.
  put(M,'laundry','Front-load washer on pedestal','selection',20.0,27.25,'S',onPedestal(washer()));
  put(M,'laundry','Front-load steam dryer (water line added) on pedestal','selection',22.35,27.25,'S',onPedestal(washer()));
  put(M,'laundry','Cabinets above the washer and dryer, Briar','selection',21.2375,27.25,'S',{W:5.225,block:false,parts:upperRun(5.225,C.briar,{Dp:1.05,z0:5.0,z1:7.5,crown:false})});
  put(M,'laundry','Laundry cabinets RSB30B + B18R, Briar','drawing',25.85,27.25,'S',{W:4,block:true,parts:[
    ...baseRun(4,C.briar,C.izaro,{Dp:2.1}),[.3,.5,2.98,1.6,1.2,.04,'#c9ccca'],[.45,.62,3.02,1.3,.95,.015,'#8e9698'],[1.05,.15,3.07,.12,.35,.9,C.nickel,'cyl'],
    ...upperRun(4,C.briar,{Dp:1.05,z0:5.0,z1:7.5,crown:false}),[0,0,3.07,4,.04,1.9,C.backsplash]]});
  {const [x,y]=place(25.85,27.25,'S',4,[[1.11,.42,0,0,0,0]])[0];
   movers.push({id:'laundry-sink',kind:'water',noun:'laundry faucet',level:M,spout:[x,y,3.9],floor:3.02,at:[x,y,3.6],reach:5,cone:30,on:'Turn on laundry faucet',off:'Turn off laundry faucet',parts:[],loop:{kind:'water',gain:.5}});}
  put(M,'laundry','Coat and shoe lockers, south wall','selection',23.25,35.5,'N',lockers(8.4,C.briar,{n:4}));
  // ---- Rear foyer drop zone (VB3034B + W3036B, Calacatta Izaro, 4" splash)
  put(M,'rear foyer','Drop zone: VB3034B base, W3036B upper, Briar; quartz with 4" splash','drawing',31.45,27.0,'S',{W:2.6,block:true,parts:[
    ...baseRun(2.6,C.briar,C.izaro,{Dp:1.75}),[0,0,3.0,2.6,.06,.33,C.izaro],...upperRun(2.6,C.briar,{Dp:1.05,z0:4.6,z1:7.6})]});
  // (the east wall holds the pantry opening and the powder door, so the rail and bench go on the short wall beside the laundry hall)
  put(M,'rear foyer','Coat hooks and bench','design',29.2,29.3,'S',{W:1.8,block:false,parts:[[0,0,5.4,1.8,.08,.4,D_.walnut],...[.3,.9,1.5].map(u=>[u,.08,5.5,.08,.25,.08,C.black]),
    [.05,.05,1.25,1.7,.7,.35,D_.oatmeal],...[[.1,.1],[1.55,.1],[.1,.6],[1.55,.6]].map(([u,v])=>[u,v,0,.15,.15,1.25,C.black]),[.1,.1,4.2,.55,.45,1.3,D_.navy],[1.1,.1,4.0,.55,.45,1.4,D_.cognac]]});
  put(M,'rear foyer','Runner','design',32.1,29.9,'S',rug(2.6,5,D_.navy,'#3a3f4a'));
  // ---- Pantry (Tailored Closet drawings 11/16/26; room from the revised pantry plan, 6'-0" + 1'-4 1/2" by 4'-5")
  // Wall B (south, 72" from the door wall to the chase): door, four drawers, door. Wall A (east, 38 1/2"): double doors.
  // Both: 36" counter 15" deep, open 12" uppers from 58" to 85 1/8".
  {
    const W0=36.3125,S=31.375,E=43.75,N=27,inch=v=>v/12,top='#5a3a28',pull=C.nickel;
    const b=[],a=[];
    // wall B base: x runs east from the door wall, fronts face north
    const bx=v=>W0+inch(v),by=S-inch(14);
    b.push([W0,by,0,6,inch(14),inch(35.25),C.laminate],[W0,S-inch(15),inch(35.25),6,inch(15),inch(.75),top]);
    for(const [u,w] of [[1.4,22],[47.6,22]]){b.push([bx(u+.1),by-.04,inch(2.9),inch(w-.2),.04,inch(32),C.laminate]);}
    for(let k=0;k<4;k++){const z=inch(2.9+k*8.1);b.push([bx(24.6),by-.05,z,inch(22.8),.05,inch(7.8),C.laminate],[bx(30),by-.08,z+inch(6),inch(12),.03,inch(1),'#c9a876']);}
    for(const u of [21,49])b.push([bx(u),by-.08,inch(25),inch(.6),.04,inch(7),pull]);
    // wall A base: y runs south from the north wall, fronts face west
    const ax=E-inch(14),ay=v=>N+inch(v);
    a.push([ax,N,0,inch(14),inch(38.5),inch(35.25),C.laminate],[E-inch(15),N,inch(35.25),inch(15),inch(38.5),inch(.75),top]);
    for(const v of [1.75,19.35])a.push([ax-.04,ay(v),inch(2.9),.04,inch(17.4),inch(32),C.laminate]);
    for(const v of [17.5,20.4])a.push([ax-.08,ay(v),inch(25),.04,inch(.6),inch(7),pull]);
    // uppers: uprights, fixed bottom and top shelves, one adjustable shelf, a few goods
    const goods=['#d9c9a8','#e9e4d8','#a4593a','#5f7a4a','#c49a45','#8d6e52','#f1ece1','#3f4e66'];
    const z0=inch(58),z1=inch(85.125),t=inch(.75);
    let seed=12;
    const stock=(list,z,from,len,at)=>{for(let u=from+.12;u<from+len-.4;){const w=.3+(seed*7%3)*.12,h=.4+(seed*3%4)*.13;if(seed%4&&u+w<from+len)list.push(at(u,w,z+t,h,goods[seed%goods.length]));u+=w+.1;seed++;}};
    const backB=(u,w,z,h,c)=>[u,S-.8,z,w,.65,h,c],backA=(u,w,z,h,c)=>[E-.8,u,z,.65,w,h,c];
    for(const u of [.375,24.125,47.875,71.625])b.push([bx(u)-t/2,S-1,z0,t,1,z1-z0,C.laminate]);
    for(const z of [z0,inch(71.25),z1-t])b.push([W0,S-1,z,6,1,t,C.laminate]);
    for(const z of [z0,inch(71.25)])for(const u of [.375,24.125,47.875])stock(b,z,bx(u),inch(23.75),backB);
    for(const v of [.375,38.125])a.push([E-1,ay(v)-t/2,z0,1,t,z1-z0,C.laminate]);
    for(const z of [z0,inch(72.625),z1-t])a.push([E-1,N,z,1,inch(38.5),t,C.laminate]);
    for(const z of [z0,inch(72.625)])stock(a,z,N,inch(38.5),backA);
    add(M,'pantry','Pantry wall B: base cabinet with door, four drawers, door; 72" counter; open uppers','drawing',b,{block:true});
    add(M,'pantry','Pantry wall A: double-door base cabinet; 38 1/2" counter; open uppers','drawing',a,{block:true});
    // electrical from the pantry snippet; the two added outlets have no height marked (44" assumed)
    const plate=(x,y,z,face)=>face==='S'?[x-.12,y-.03,z,.24,.03,.38,'#fbfaf6']:[x-.03,y-.12,z,.03,.24,.38,'#fbfaf6'];
    add(M,'pantry','Pantry outlets (added) and data','estimated',[plate(39.45,S,inch(44),'S'),plate(40.7,S,inch(44),'S'),plate(E,28.85,inch(44),'E')]);
    add(M,'pantry','Pantry high outlet, 93" to the top of the box','drawing',[plate(41.45,S,inch(93)-.38,'S')]);
  }
  // ---- Powder room (Nautical VSB2731B, Frost White, Kohler Caxton oval, 2-light vanity light)
  // vanity and toilet side by side on the east wall (plan A-101); the door on the west wall swings clear
  put(M,'powder','Vanity VSB2731B, Nautical; Frost White quartz','drawing',41.125,32.9,'W',vanity(2.3,C.nautical,C.frost,{H:2.8,Dp:1.7}));
  put(M,'powder','Frameless mirror','selection',41.125,32.9,'W',mirror(2.1,2.8,3.9));
  put(M,'powder','Toilet, Wellworth elongated','selection',41.125,35.5,'W',toilet());
  vanityTaps(M,'powder-sink','powder room faucet',41.125,32.9,'W',2.3,{H:2.8});
  toiletFlush(M,'powder-toilet',41.125,35.5,'W');
  put(M,'powder','Art','design',38.8,36.7,'N',art(1.6,2.2,'#a6b59b',D_.brass,4.0));
  // ---- Flex room: kids' play room (design proposal). Keep the door from the rear foyer (x 33-35.6) and the cased opening east (y 38-43) clear.
  const kidTable=()=>({W:3.4,block:false,parts:[[0,0,1.6,3.4,2.4,.12,D_.oak],[.15,.15,0,.15,.15,1.6,D_.walnut],[3.1,.15,0,.15,.15,1.6,D_.walnut],[.15,2.1,0,.15,.15,1.6,D_.walnut],[3.1,2.1,0,.15,.15,1.6,D_.walnut]]});
  const kidChair=c=>({W:1,block:false,parts:[[0,0,1.0,1,1,.12,c],[0,0,1.0,1,.12,.9,c],[.08,.08,0,.1,.1,1.0,D_.walnut],[.82,.08,0,.1,.1,1.0,D_.walnut],[.08,.82,0,.1,.1,1.0,D_.walnut],[.82,.82,0,.1,.1,1.0,D_.walnut]]});
  const beanbag=c=>({W:2.2,block:false,parts:[[0,0,0,2.2,2.2,.9,c,'cyl'],[.25,.25,.9,1.7,1.7,.35,c,'cyl']]});
  const cubbies=(W,H=2.6)=>{const p=[[0,0,0,W,1.3,.15,D_.oak],[0,0,H-.12,W,1.3,.12,D_.oak]],cols=Math.round(W/1.3),cw=W/cols,bins=[D_.mustard,D_.denim,D_.sage,D_.rust,D_.blush,D_.leaf];
    for(let i=0;i<=cols;i++)p.push([Math.min(i*cw,W-.1),0,.15,.1,1.3,H-.27,D_.oak]);
    p.push([0,0,1.3,W,1.3,.1,D_.oak]);
    for(let i=0;i<cols;i++)for(let r=0;r<2;r++)if((i+r)%3!==1)p.push([i*cw+.2,.15,.2+r*1.15,cw-.3,1.0,.85,bins[(i*2+r)%bins.length]]);
    return {W,block:true,parts:p};};
  const playKitchen=()=>({W:3.2,block:true,parts:[[0,0,0,3.2,1.2,2.0,D_.white],[0,0,2.0,3.2,1.2,.1,D_.oak],[.3,.3,2.1,.6,.6,.05,C.black,'cyl'],[1.1,.3,2.1,.6,.6,.05,C.black,'cyl'],[.2,1.2,.3,1.5,.03,1.3,D_.denim],[1.9,1.2,.3,1.1,.03,1.3,D_.sage],[0,0,2.1,3.2,.1,1.5,D_.sage]]});
  put(M,'flex room','Kids rug 8x8','design',37.6,40.0,'S',rug(8,7.5,D_.cream,D_.denim));
  put(M,'flex room','Kids table','design',36.4,43.4,'S',kidTable());
  put(M,'flex room','Kids chairs','design',33.6,44.6,'E',kidChair(D_.mustard));
  put(M,'flex room','Kids chairs','design',39.2,44.6,'W',kidChair(D_.rust));
  put(M,'flex room','Kids chairs','design',36.4,42.3,'S',kidChair(D_.sage));
  put(M,'flex room','Kids chairs','design',36.4,46.9,'N',kidChair(D_.denim));
  put(M,'flex room','Toy cubbies','design',38.0,48.5,'N',cubbies(6.5));
  put(M,'flex room','Wall art (north wall; the south wall is all window)','design',39.6,37.2,'S',art(3.2,2.0,'#c9b99a',D_.walnut,4.4));
  put(M,'flex room','Low bookshelf','design',32.55,45.0,'E',bookcase(4,3.2,D_.oak));
  put(M,'flex room','Bean bags','design',41.0,41.8,'S',beanbag(D_.terracotta));
  put(M,'flex room','Bean bags','design',40.3,38.3,'S',beanbag(D_.denim));
  put(M,'flex room','Play kitchen','design',43.45,46.2,'W',playKitchen());
  put(M,'flex room','Toy bins','design',34.8,40.2,'S',{W:1.2,block:false,parts:[[0,0,0,1.2,.9,.8,D_.mustard],[1.6,.5,0,1,.9,.7,D_.leaf]]});
  // ---- Study (single-lite glass doors)
  put(M,'study','Writing desk facing the doors','design',60.6,42.0,'W',desk(5.4,D_.walnut,C.black));
  put(M,'study','Desk chair','design',61.75,42.0,'W',officeChair(D_.cognac));
  put(M,'study','Desk lamp','design',59.0,40.0,'S',{W:.6,parts:[[0,0,2.52,.5,.5,.08,C.black,'cyl'],[.2,.2,2.6,.08,.08,1.2,C.black],[0,0,3.6,.8,.6,.45,'#e9e0c8','lamp']]});
  put(M,'study','Built-in style bookcases','design',55.0,35.125,'S',bookcase(3.3,7.2,D_.oak));
  put(M,'study','Built-in style bookcases','design',58.4,35.125,'S',bookcase(3.3,7.2,D_.oak));
  put(M,'study','Reading chair','design',53.8,46.0,'N',armchair(D_.olive,{W:2.6}));
  put(M,'study','Floor lamp','design',52.3,47.7,'N',floorLamp());
  put(M,'study','Rug 6x9','design',57.6,39.0,'S',rug(6,8.4,'#b9a690',D_.navy));
  put(M,'study','Plant','design',62.4,47.0,'S',plant(.8,D_.white));
  // ---- Foyer
  put(M,'foyer','Round entry rug','design',47.45,37.6,'S',rug(4.6,4.6,'#a8a094','#8a6a4f'));
  put(M,'foyer','Bench on the west wall, north of the coat closet door','design',44.1,27.6,'E',bench(3.6,D_.cognac,C.black));
  put(M,'foyer','Mirror','design',44.0,27.6,'E',mirror(2.6,3.6,3.2,C.black));
  put(M,'foyer','Coat closet: hanging rod, shelf above, shoe shelf','design',41.6,34.25,'E',{W:4.7,block:false,parts:[[0,0,6.4,4.7,1.9,.06,C.laminate],[.1,.9,5.7,4.5,.06,.06,C.nickel],[0,0,.9,4.7,1.5,.05,C.laminate],[.3,.3,6.46,.9,1.2,.5,'#e9e4d8'],[1.5,.3,6.46,.8,1.2,.4,'#d9d3c6']]});
  // ---- Garage
  put(M,'garage','Workbench and pegboard','design',.5,44.5,'E',{W:7,block:true,parts:[[0,0,0,7,2,3.0,'#8d8b84'],[0,0,3.0,7,2.1,.15,D_.oak],[0,0,4.0,7,.06,3,'#c6b896'],[0,0,0,.1,.1,.1,'#000']]});
  put(M,'garage','Storage shelving','design',.5,51.5,'E',shelving(4.5,{H:7,Dp:1.6,n:5,color:'#9a9d9f',seed:20}));

  // ================================================================ SECOND FLOOR
  const U='upper';
  // ---- Second primary bedroom (vaulted)
  put(U,'second primary bedroom','King bed, wood frame','design',30.375,7.2,'E',bed('king',{frame:D_.oak,head:D_.oak,duvet:D_.white,throwC:D_.blush}));
  put(U,'second primary bedroom','Nightstand','design',30.375,2.95,'E',nightstand(D_.oak));
  put(U,'second primary bedroom','Nightstand','design',30.375,11.45,'E',nightstand(D_.oak));
  put(U,'second primary bedroom','Table lamp','design',30.6,2.7,'E',{W:1,parts:tableLamp('#f1ebdf',D_.brass)});
  put(U,'second primary bedroom','Table lamp','design',30.6,11.2,'E',{W:1,parts:tableLamp('#f1ebdf',D_.brass)});
  put(U,'second primary bedroom','Rug 8x10','design',32.4,7.2,'E',rug(8,9.4,D_.cream,D_.blush));
  put(U,'second primary bedroom','Dresser','design',43.5,7.0,'W',dresser(5.5,D_.oak));
  put(U,'second primary bedroom','Art','design',43.5,7.0,'W',art(3.4,2.4,'#d9b7a4',D_.brass,4.2));
  put(U,'second primary bedroom','Accent chair','design',41.8,1.0,'S',armchair(D_.blush,{W:2.5}));
  // ---- Second primary bath (North Pier VSB2734B, Carrara Pisa, 5 ft tiled shower with half-wall ledge, bi-pass door)
  put(U,'second primary bath','Double vanity, North Pier; Carrara Pisa quartz','drawing',39.75,17.6,'W',vanity(5.6,C.northPier,C.carrara,{sinks:2,H:3.0,Dp:1.75}));
  put(U,'second primary bath','Frameless mirrors','selection',39.75,17.6,'W',mirror(4.8,3.0,4.0));
  put(U,'second primary bath','Shower: Elect 12x24 white, Ash grout; 72" bi-pass glass','selection',32.06,14.125,'S',{W:3.4,block:true,parts:[
    [0,0,0,3.4,.06,8,C.showerTile],[3.3,.06,0,.1,1.4,3.6,C.showerTile],[3.32,1.45,0,.05,3.3,6,'#dfe8ea','glass'],[.1,.06,5.6,.4,.4,.05,C.nickel,'cyl'],[0,4.8,0,3.4,.05,.25,C.porcelain]]});
  put(U,'second primary bath','Toilet','selection',39.75,21.75,'W',toilet());
  vanityTaps(U,'second-bath-sink','bath faucet',39.75,17.6,'W',5.6,{sinks:2,H:3.0});
  toiletFlush(U,'second-toilet',39.75,21.75,'W');
  showerSpray(U,'second-shower','shower',30.66,14.6,5.55,0,.38);
  put(U,'second primary bath','Linen shelves','drawing',30.4,21.4,'E',shelving(3.8,{H:7.5,Dp:1.8,n:6,seed:30}));
  put(U,'second primary bath','Bath rug','design',36.7,17.8,'S',rug(2.2,3.4,D_.white));
  // ---- Second primary walk-in closet
  // The 24/68 door is on the north wall (x 33.875-36, hinged west, swinging in), so the double hang stops either side of it
  put(U,'second primary closet','Double hang, west of the door','drawing',32.06,23.75,'S',closetRun(3.25,{seed:7}));
  put(U,'second primary closet','Double hang, east of the door','drawing',37.9,23.75,'S',closetRun(3.6,{seed:9}));
  put(U,'second primary closet','Long hang','drawing',35.1,28.625,'N',closetRun(8.8,{double:false,seed:8}));
  // ---- Hall bath (Peacock double vanity, Frost White, 5 ft Sterling Medley tub/shower, curved rod)
  put(U,'hall bath','Double vanity VSB2731B x2, Peacock; Frost White quartz','drawing',29.875,22.875,'W',vanity(4.75,C.peacock,C.frost,{sinks:2,H:2.85,Dp:1.75}));
  put(U,'hall bath','Frameless mirror','selection',29.875,22.85,'W',mirror(4.2,2.9,3.95));
  put(U,'hall bath','Sterling Medley 5 ft tub/shower, curved rod','selection',27.36,14.5,'S',{W:4.95,block:true,parts:[
    [0,0,0,4.95,2.6,1.6,C.porcelain],[.2,.25,1.2,4.55,2.1,.42,'#e3e2dd'],[0,0,1.6,4.95,.08,5.4,C.porcelain],[0,0,1.6,.08,2.6,5.4,C.porcelain],[4.87,0,1.6,.08,2.6,5.4,C.porcelain],
    [0,2.75,6.6,4.95,.05,.05,C.nickel],[.15,2.6,2.4,1.5,.1,4.2,'#e8e0d0'],[3.2,.12,5.2,.35,.35,.05,C.nickel,'cyl']]});
  put(U,'hall bath','Toilet','selection',29.875,18.6,'W',toilet());
  vanityTaps(U,'hall-bath-sink','hall bath faucet',29.875,22.875,'W',4.75,{sinks:2,H:2.85});
  toiletFlush(U,'hall-toilet',29.875,18.6,'W');
  showerSpray(U,'hall-shower','tub shower',28.26,14.95,5.15,1.62,.36);
  put(U,'hall bath','Bath mat','design',27.3,17.3,'S',rug(2.8,1.9,'#b8cfd0'));
  // ---- Bedroom 2: nursery (design proposal). Crib on the inside of the north wall, away from the window; the entry (from the hall, y 22.6-25.3) and the bypass closet doors stay clear.
  put(U,'bedroom 2','Crib, white oak','design',18.6,14.5,'S',crib(D_.oak));
  put(U,'bedroom 2','Mobile over the crib','design',18.6,14.5,'S',mobile());
  put(U,'bedroom 2','Art over the crib, three prints','design',18.6,14.5,'S',{W:5.4,parts:[0,1,2].flatMap(i=>art(1.5,1.9,['#e3c9a8','#b9c6ae','#e8d9b0'][i],D_.oak,4.6).parts.map(q=>[q[0]+i*1.95,q[1],q[2],q[3],q[4],q[5],q[6],q[7]]))});
  put(U,'bedroom 2','Changing dresser with pad','design',24.0,18.4,'W',changingDresser(4.4,D_.white));
  put(U,'bedroom 2','Floating shelves with books','design',24.0,18.4,'W',{W:3.6,parts:[[0,0,4.9,3.6,.7,.08,D_.oak],[.2,.05,4.98,.5,.55,.7,D_.mustard],[.75,.05,4.98,.4,.55,.8,D_.sage],[1.2,.05,4.98,.45,.55,.65,D_.blush],[2.6,.1,4.98,.6,.5,.6,D_.cream,'cyl'],
    [0,0,6.0,3.6,.7,.08,D_.oak],[.4,.1,6.08,.6,.5,.5,'#c4ae8a','cyl'],[1.6,.05,6.08,.45,.55,.75,D_.denim],[2.1,.05,6.08,.45,.55,.7,D_.cream]]});
  put(U,'bedroom 2','Glider, cream boucle','design',12.5,15.9,'E',armchair(D_.cream,{W:2.6,legs:D_.oak}));
  put(U,'bedroom 2','Floor lamp','design',13.0,18.2,'E',floorLamp('#efe6d2'));
  put(U,'bedroom 2','Rug, sage','design',17.8,17.6,'S',rug(5.6,5,'#c9d2bd',D_.cream));
  put(U,'bedroom 2','Low bookshelf and toy baskets','design',12.5,24.2,'E',lowShelf(2.6,D_.white));
  put(U,'bedroom 2','Plush bear','design',21.6,22.0,'S',{W:1,parts:[[.2,.2,0,.6,.5,.55,'#b08a5e','cyl'],[.3,.3,.55,.4,.35,.35,'#b08a5e','cyl']]});
  // ---- Bedroom 3: a child's room (design proposal). Twin bed headed on the east wall; the entry (y 27.5-28.6) and the closet door (east wall, y 36.1-38.25) stay clear.
  put(U,'bedroom 3','Twin bed','design',23.5,31.6,'W',bed('twin',{frame:D_.white,head:D_.denim,duvet:'#8fb0cc',pillow:D_.cream,throwC:D_.mustard}));
  put(U,'bedroom 3','Nightstand','design',23.5,34.4,'W',nightstand(D_.white));
  put(U,'bedroom 3','Table lamp','design',23.25,34.15,'W',{W:1,parts:tableLamp('#f3dca0',D_.white)});
  put(U,'bedroom 3','Art over the bed, rocket and stars','design',23.5,31.6,'W',{W:3.2,parts:[...art(3.2,2.2,D_.navy,D_.white,4.6).parts,[1.4,.12,5.0,.4,.02,1.2,D_.cream],[1.45,.13,5.05,.3,.02,.3,D_.rust],[.5,.12,6.2,.15,.02,.15,D_.mustard],[2.4,.12,5.6,.15,.02,.15,D_.mustard],[.8,.12,5.2,.12,.02,.12,D_.cream]]});
  put(U,'bedroom 3','Desk','design',14.9,39.5,'N',desk(3.8,D_.white,D_.oak,2.2));
  put(U,'bedroom 3','Desk chair','design',14.9,36.6,'S',diningChair(D_.mustard,D_.white));
  put(U,'bedroom 3','Desk lamp','design',13.6,38.6,'S',{W:.6,parts:[[0,0,2.52,.5,.5,.08,D_.denim,'cyl'],[.2,.2,2.6,.08,.08,1.0,D_.denim],[0,0,3.4,.7,.55,.4,'#f3dca0','lamp']]});
  put(U,'bedroom 3','Bookcase','design',12.5,35.9,'E',bookcase(2.6,4.4,D_.white));
  put(U,'bedroom 3','Dresser','design',19.3,39.5,'N',dresser(3.5,D_.white,3.0));
  put(U,'bedroom 3','Rug, navy and mustard','design',18.0,30.0,'S',rug(5.6,7.2,D_.denim,D_.mustard));
  put(U,'bedroom 3','Bean bag','design',15.3,29.0,'S',{W:2.2,parts:[[0,0,0,2.2,2.2,1.1,D_.rust,'cyl'],[.2,.2,1.1,1.8,1.8,.3,D_.rust,'cyl']]});
  put(U,'bedroom 3','Toy chest','design',12.5,32.9,'E',{W:2.6,block:true,parts:[[0,0,0,2.6,1.5,1.5,D_.sage],[-.03,-.03,1.5,2.66,1.56,.12,D_.white]]});
  // ---- Bedroom 4: home office (design proposal). Desk under the south window, bookcases on the east wall; the door swing (y to 37.2) and the closet door (west wall, y 36.1-38.25) stay clear.
  put(U,'bedroom 4','Desk under the window, walnut','design',38.0,48.5,'N',{...desk(4.8,D_.walnut,C.black,2.5),parts:[...desk(4.8,D_.walnut,C.black,2.5).parts,
    [1.3,.35,2.52,.5,.4,.06,'#2b2b2d'],[1.5,.45,2.58,.1,.1,.6,'#2b2b2d'],[.8,.4,3.0,2.4,.12,1.3,'#141516'],[.88,.52,3.08,2.24,.01,1.14,'#26303a'],   // monitor
    [1.3,1.35,2.52,1.6,.5,.04,'#2b2b2d'],[3.2,1.45,2.52,.3,.45,.04,'#2b2b2d'],                                                                   // keyboard, mouse
    [3.9,.3,2.52,.5,.5,.08,C.black,'cyl'],[4.1,.5,2.6,.08,.08,1.2,C.black],[3.85,.3,3.6,.8,.6,.45,'#e9e0c8','lamp']]});                       // desk lamp
  // Allie at the desk, working: a seated figure with a blonde ponytail, glasses and a cardigan; a cat photo on the monitor.
  // Same local frame as the desk above (W 4.8, placed at 38.0,48.5 facing N): u across, v from the window wall, z up.
  // She faces the window, so from the door you see her back, the ponytail and the screen.
  function allieAtDesk(){
    const W=4.8,p=[],c=u=>2.45+u;              // c(): her centre line, a little west of the screen's so it shows past her
    const skin='#efc9ad',hair='#e6c77a',hairDark='#cfa95c',cardigan='#7d8f7a',blouse='#f4efe4',slacks='#2f3a4f',shoe='#3a2a22';
    // the screen: an orange tabby, drawn in pixels that glow like the TV in the great room (screen u .88-3.12, z 3.08-4.22)
    // left half of each row, mirrored: the cat's face and chest on a sky-blue wall, a cushion below
    const art=['.............','........o....','........oo...','........opo..','........ooodd','.......oooooo','.......ookkoo',
      '.......owkooo','.......ooooop','......kowwwwk','........wwwww','.......oowwww','......ooowwww','......oooowww'].map(h=>h+[...h].reverse().join(''));
    const pal={o:'#e08a3c',d:'#a85a22',w:'#fbf4e6',k:'#222020',p:'#f2a1a8'};
    const sx=.88,sw=2.24,sz=3.08,sh=1.14,px=sw/26,pz=sh/(art.length+.5),vs=.535;
    p.push([sx,vs,sz,sw,.004,sh,'#a9cbe0','lamp'],[sx,vs+.001,sz,sw,.004,sh*.28,'#e9dcc6','lamp'],[sx,vs+.002,sz,sw,.004,pz*.45,'#3b3f46','lamp']);
    art.forEach((row,r)=>{
      for(let i=0;i<row.length;){
        const ch=row[i];let j=i;while(j<row.length&&row[j]===ch)j++;
        if(pal[ch])p.push([sx+i*px,vs+.003,sz+sh-(r+1)*pz,(j-i)*px,.004,pz,pal[ch],'lamp']);
        i=j;
      }
    });
    // a teacher's desk: papers to grade with a red pen, an apple, a mug
    p.push([.08,.95,2.52,.66,1.0,.16,'#fbfaf5'],[.15,1.2,2.68,.5,.04,.03,'#c0392b'],
      [3.95,1.2,2.52,.38,.38,.36,'#b8262b','cyl'],[4.12,1.36,2.88,.04,.04,.12,'#5a3a22'],[3.4,.4,2.52,.32,.32,.42,'#f1ece1','cyl']);
    // task chair, back toward the room
    p.push([c(-.85),2.75,1.45,1.7,1.6,.22,'#2b2b2d'],[c(-.85),4.3,1.8,1.7,.18,1.7,'#2b2b2d'],[c(-.1),3.45,.2,.2,.2,1.25,C.black,'cyl'],[c(-.85),2.75,0,1.7,1.6,.15,C.black,'cyl']);
    // shoes and shins under the desk (clear of its drawer), thighs on the seat
    for(const s of [-1,1]){
      const u=c(s*.3-.24);
      p.push([u,1.95,0,.48,.75,.2,shoe],[u+.02,2.35,.2,.44,.42,1.45,slacks],[u,2.32,1.65,.48,1.45,.28,slacks]);
    }
    // torso: blouse under an open cardigan
    p.push([c(-.66),3.3,1.95,1.32,.85,1.85,cardigan],[c(-.3),3.26,2.4,.6,.06,1.35,blouse],[c(-.8),3.35,3.45,1.6,.75,.35,cardigan]);
    // upper arms at her sides, forearms out to the keyboard, hands on the keys
    for(const s of [-1,1]){
      const u=s<0?c(-.98):c(.7);
      p.push([u,3.4,2.75,.28,.5,.95,cardigan],[u+(s<0?.08:-.08),2.0,2.6,.28,1.85,.25,cardigan],[u+(s<0?.12:-.12),1.55,2.56,.26,.48,.14,skin]);
    }
    // neck and head, facing the screen (toward v=0)
    p.push([c(-.14),3.55,3.78,.28,.3,.25,skin],[c(-.36),3.25,3.98,.72,.82,.9,skin,'cyl']);
    // eyes, lips and glasses (tortoise frames, arms back to the ears)
    p.push([c(-.24),3.24,4.48,.12,.04,.07,'#3a4b5c'],[c(.12),3.24,4.48,.12,.04,.07,'#3a4b5c'],[c(-.08),3.2,4.08,.16,.04,.05,'#c46d6d'],
      [c(-.31),3.2,4.44,.27,.04,.16,'#5b3a24'],[c(.04),3.2,4.44,.27,.04,.16,'#5b3a24'],[c(-.04),3.2,4.52,.08,.04,.04,'#5b3a24'],
      [c(-.38),3.22,4.55,.03,.5,.04,'#5b3a24'],[c(.35),3.22,4.55,.03,.5,.04,'#5b3a24']);
    // blonde hair pulled back over the crown, sides and back into a high ponytail
    p.push([c(-.39),3.32,4.72,.78,.82,.24,hair],[c(-.4),3.45,4.2,.06,.66,.58,hair],[c(.34),3.45,4.2,.06,.66,.58,hair],
      [c(-.38),3.85,4.05,.76,.27,.85,hair],[c(-.36),3.28,4.82,.72,.5,.1,hairDark],
      [c(-.08),4.1,4.5,.16,.1,.14,'#c46a86'],                                                    // scrunchie
      [c(-.12),4.18,3.9,.24,.24,.62,hair,'cyl'],[c(-.08),4.22,3.62,.16,.18,.3,hairDark,'cyl']);  // ponytail
    return {W,block:false,parts:p};
  }
  put(U,'bedroom 4','Allie, working at the desk (cat photo on the monitor)','design',38.0,48.5,'N',allieAtDesk(),
    {keep:true,talk:{name:'Allie',line:"I'm busy, please return later.",at:place(38.0,48.5,'N',4.8,[[2.45,3.66,4.4,0,0,0]])[0]}});
  put(U,'bedroom 4','Bookcase','design',43.5,40.0,'W',bookcase(3,7,D_.oak));
  put(U,'bedroom 4','Bookcase','design',43.5,43.1,'W',bookcase(3,7,D_.oak));
  put(U,'bedroom 4','File credenza with printer','design',32.5,41.8,'E',{W:5,block:true,parts:[...tvConsole(5,D_.walnut).parts,[.6,.25,1.95,1.5,1.1,.55,'#2b2b2d'],[3.2,.3,1.95,.9,.9,.12,D_.cream],[3.25,.35,2.07,.8,.8,.1,D_.linen]]});
  put(U,'bedroom 4','Art over the credenza','design',32.5,41.8,'E',art(4,2.6,'#9fa88f',D_.ebony,4.4));
  put(U,'bedroom 4','Reading chair','design',33.95,48.45,'N',armchair(D_.cognac,{W:2.6}));
  put(U,'bedroom 4','Floor lamp','design',43.5,46.3,'W',floorLamp());
  put(U,'bedroom 4','Rug 6x8','design',38.0,38.6,'S',rug(6,7.6,'#b9a690',D_.navy));
  put(U,'bedroom 4','Plant','design',42.7,47.6,'S',plant(.8,D_.white));
  // ---- Loft (11'-6" x 5'-6" on A-102, open to the great room): a console nook that keeps the way to the bedrooms clear
  put(U,'loft','Console table, walnut','design',36.2,34.5,'N',{W:5.5,block:true,parts:[[0,0,2.5,5.5,1.25,.12,D_.walnut],[.1,.1,0,.15,.15,2.5,D_.walnut],[5.25,.1,0,.15,.15,2.5,D_.walnut],[.1,1.0,0,.15,.15,2.5,D_.walnut],[5.25,1.0,0,.15,.15,2.5,D_.walnut],[.15,.15,.5,5.2,1.0,.08,D_.walnut]]});
  put(U,'loft','Table lamps','design',34.2,34.4,'N',{W:1,parts:place(.5,0,'S',1,tableLamp('#e7dfcf')).map(p=>[p[0],p[1],p[2]+2.62,p[3],p[4],p[5],p[6],p[7]])});
  put(U,'loft','Table lamps','design',38.2,34.4,'N',{W:1,parts:place(.5,0,'S',1,tableLamp('#e7dfcf')).map(p=>[p[0],p[1],p[2]+2.62,p[3],p[4],p[5],p[6],p[7]])});
  put(U,'loft','Gallery art','design',36.2,34.5,'N',art(4.2,2.6,'#b9a98f',D_.ebony,4.4));
  put(U,'loft','Storage baskets','design',36.2,34.3,'N',{W:4,parts:[[.2,0,0,1.6,1.1,1.1,'#c4ae8a'],[2.2,0,0,1.6,1.1,1.1,'#c4ae8a']]});
  put(U,'loft','Runner','design',36.6,29.6,'S',rug(9,2.6,'#c9bca8',D_.charcoal));
  put(U,'loft','Fiddle-leaf fig','design',29.6,34.4,'N',plant(1.1,D_.cream));
  // ---- Second-floor laundry (stacked washer/dryer here per the redline, folding shelf)
  put(U,'laundry','Stacked washer/dryer (redline: stacked here, water line to dryer), centered on the south wall','selection',29.06,35.5,'N',washer(true));
  put(U,'laundry','Shelves west of the stack','design',26.98,35.5,'N',shelving(1.9,{H:7,Dp:1.3,n:5,seed:21,goods:LINENS}));
  put(U,'laundry','Shelf spanning over the stack','design',29.06,35.5,'N',{W:2.4,block:false,parts:[[0,0,6.45,2.4,1.3,.06,C.laminate],[0,.15,6.51,.7,1.0,.5,'#e9e4d8'],[.8,.15,6.51,.7,1.0,.5,'#d9d3c6'],[1.6,.15,6.51,.7,1.0,.5,'#f1ece1']]});
  put(U,'laundry','Shelves east of the stack','design',31.17,35.5,'N',shelving(1.9,{H:7,Dp:1.3,n:5,seed:23,goods:LINENS}));
  // ---- Bedroom closets (laminate shelf and rod)
  put(U,'bedroom 2 closet','Shelf and rod','drawing',15.44,28.25,'N',closetRun(5.7,{double:false,H:8,seed:11}));
  put(U,'bedroom 3 closet','Shelf and rod','drawing',27.875,37.75,'W',closetRun(3.3,{double:false,H:8,seed:12}));
  put(U,'bedroom 4 closet','Shelf and rod','drawing',28.25,37.75,'E',closetRun(3.3,{double:false,H:8,seed:13}));
  put(U,'linen closet','Linen shelves','drawing',24.8,32.5,'S',shelving(1.5,{H:7.4,Dp:3.3,n:6,seed:14}));

  // ================================================================ BASEMENT (unfinished: only what the builder set shows)
  // mechanicals, beams, posts, rough-in and windows come from data/interior-birchwood-levels.js.

  // ================================================================ LIGHT FIXTURES (lighting brochure rev. 11/5/26, Maxim)
  // kind: chandelier6 (25255CLBK), semiflush3 (25250CLBK), orb3 (25254CLBK), lantern4 (25253CLBK),
  //       vanity3 / vanity2 (satin nickel), can (recessed, estimated), bulb (basement keyless, E-1.00)
  const lights=[
    {level:M,x:53.2,y:17.6,kind:'chandelier6',drop:5.0,label:'Six-light chandelier, black (great room)',prov:'selection'},
    {level:M,x:47.5,y:39.2,kind:'chandelier6',drop:6.2,label:'Six-light chandelier, black (2-story foyer)',prov:'selection'},
    {level:M,x:47.6,y:32.6,kind:'semiflush3',label:'Semi-flush, black (foyer)',prov:'selection'},
    {level:M,x:38.0,y:42.6,kind:'semiflush3',label:'Semi-flush, black (flex)',prov:'selection'},
    {level:M,x:57.2,y:41.8,kind:'semiflush3',label:'Semi-flush, black (study)',prov:'selection'},
    {level:M,x:32.2,y:31.3,kind:'semiflush3',label:'Semi-flush, black (rear foyer)',prov:'selection'},
    {level:M,x:22.8,y:31.6,kind:'semiflush3',label:'Semi-flush, black (laundry)',prov:'selection'},
    {level:U,x:18.2,y:20.2,kind:'semiflush3',label:'Semi-flush, black (bedroom 2)',prov:'selection'},
    {level:U,x:18.0,y:34.0,kind:'semiflush3',label:'Semi-flush, black (bedroom 3)',prov:'selection'},
    {level:U,x:38.0,y:41.7,kind:'semiflush3',label:'Semi-flush, black (bedroom 4)',prov:'selection'},
    {level:U,x:36.2,y:31.8,kind:'semiflush3',label:'Semi-flush, black (loft)',prov:'selection'},
    {level:M,x:37.15,y:4.35,kind:'orb3',drop:3.0,label:'Three-light orb pendant, black (dinette)',prov:'selection'},
    {level:M,x:38.25,y:15.6,kind:'lantern4',drop:2.6,label:'Four-light lantern pendant, black (island)',prov:'selection'},
    {level:M,x:38.25,y:19.1,kind:'lantern4',drop:2.6,label:'Four-light lantern pendant, black (island)',prov:'selection'},
    {level:M,wall:'E',x:12.5,y:15.4,z:7.1,kind:'vanity3',label:'Three-light bath bar, satin nickel (1st-floor primary)',prov:'selection'},
    {level:M,wall:'E',x:12.5,y:20.5,z:7.1,kind:'vanity3',label:'Three-light bath bar, satin nickel (1st-floor primary)',prov:'selection'},
    {level:M,wall:'W',x:41.125,y:32.9,z:6.9,kind:'vanity2',label:'Two-light bath bar, satin nickel (powder)',prov:'selection'},
    {level:U,wall:'W',x:29.875,y:21.7,z:6.85,kind:'vanity3',label:'Three-light bath bar (hall bath)',prov:'selection'},
    {level:U,wall:'W',x:29.875,y:24.0,z:6.85,kind:'vanity3',label:'Three-light bath bar (hall bath)',prov:'selection'},
    {level:U,wall:'W',x:39.75,y:16.2,z:7.0,kind:'vanity3',label:'Three-light bath bar (2nd-floor primary)',prov:'selection'},
    {level:U,wall:'W',x:39.75,y:19.0,z:7.0,kind:'vanity3',label:'Three-light bath bar (2nd-floor primary)',prov:'selection'},
    ...[38.2,41.85].map(x=>({level:M,x,y:29.2,kind:'can',label:'Recessed light, 4" (pantry)',prov:'drawing'})),
    // recessed cans where the brochure lists none (builder standard; positions estimated)
    ...[[32.4,15.8],[32.4,22.6],[34.2,19.2],[41.8,22.6],[34.2,24.5]].map(([x,y])=>({level:M,x,y,kind:'can',label:'Recessed light (kitchen)',prov:'estimated'})),
    ...[[17,4],[24,4],[17,11],[24,11]].map(([x,y])=>({level:M,x,y,kind:'can',label:'Recessed light (primary bedroom)',prov:'estimated'})),
    ...[[17,18],[16.5,24.7],[19.9,23.8]].map(([x,y])=>({level:M,x,y,kind:'can',label:'Recessed light (primary bath)',prov:'estimated'})),
    ...[[25.8,20.5]].map(([x,y])=>({level:M,x,y,kind:'can',label:'Closet light',prov:'estimated'})),
    ...[[33.5,5.2],[40.5,5.2],[36.9,10.4]].map(([x,y])=>({level:U,x,y,kind:'can',label:'Recessed light (2nd primary)',prov:'estimated'})),
    ...[[35.0,16.6],[35.5,21.5],[27.0,19.0],[25.0,28.5],[41.8,24.5],[47.5,32.6],[35.1,26.2],[29.0,34.0]].map(([x,y])=>({level:U,x,y,kind:'can',label:'Recessed light',prov:'estimated'})),
// basement: the 11 keyless ceiling lights on E-1.00 (12/1/2026 set)
    ...(typeof OH_INTERIOR_LEVELS!=='undefined'?OH_INTERIOR_LEVELS.Birchwood.basement.lights||[]:[]).map(([x,y])=>({level:'basement',x,y,kind:'bulb',label:'Keyless lamp holder (basement)',prov:'drawing'})),
  ];

  return {C,D,floorFinish,floorLook,roomNotes,items:()=>items,movers,lights,
    provenance:{selection:'Final selections 11/5/26',drawing:'Cabinet, closet and lighting drawings',design:'Furnishing plan (proposal)',estimated:'Estimated'}};
})();
