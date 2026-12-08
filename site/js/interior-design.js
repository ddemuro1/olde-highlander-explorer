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
    stone:'#9e8d76', stone2:'#8a7a66', stone3:'#b2a38c',   // Arizona Drystack fireplace face, to the ceiling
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
    concrete:{base:C.concrete,vary:.02,label:'Concrete slab'}
  };

  // What the room badge says about each room.
  const roomNotes={
    'Open living area (kitchen, dinette, great room, foyer)':'Lucent Oak LVP · Briar maple cabinets · Calacatta Izaro quartz · Spirit 3x12 backsplash · Arizona Drystack fireplace',
    'Kitchen':'Briar maple cabinets, 51" stacked uppers · Calacatta Izaro quartz · Spirit 3x12 backsplash · Neoroc 60/40 sink',
    'Dinette':'Lucent Oak LVP · three-light orb pendant · sliding door to the patio',
    'Great room':'Two-storey · Arizona Drystack stone to the ceiling · Marsh Cocoa mantel · six-light chandelier',
    'Foyer and stair':'Two-storey foyer · Cocoa cap and breadloaf rail, satin black balusters · carpeted treads',
    'Flex room':'Cameo carpet · cased opening (DWO) to the foyer',
    'Primary bedroom':'Cameo carpet · vaulted ceiling · Alabaster walls',
    'Primary bathroom':'Pewter raised vanity · Carrara Pisa quartz · tiled shower with bench · Bianco Marble LVT',
    'W.I.C. - primary':'Tailored Closet white laminate',
    'Laundry':'Briar cabinets · Calacatta Izaro top · Mustee drop-in sink · Lucent Oak LVP',
    'Powder':'Nautical vanity · Frost White quartz · Lucent Oak LVP',
    'Study':'Single-lite glass doors · Cameo carpet',
    'Rear foyer':'Briar drop zone · Calacatta Izaro top · Lucent Oak LVP',
    'Second primary bedroom':'Vaulted ceiling · Cameo carpet',
    'Second primary bath':'North Pier vanity · Carrara Pisa quartz · tiled shower, bi-pass door · Bianco Marble LVT',
    'Hall bath':'Peacock double vanity · Frost White quartz · 5 ft Sterling tub/shower · Bianco Marble LVT',
    'Laundry ':'Stacked washer/dryer · Bianco Marble LVT',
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
  function plant(size=1,pot=D_.terracotta){
    const s=size;return {W:1.6*s,block:false,parts:[[.4*s,.4*s,0,.8*s,.8*s,1*s,pot,'cyl'],[.1*s,.1*s,1*s,1.4*s,1.4*s,1.8*s,D_.leaf,'cyl'],[.35*s,.35*s,2.6*s,.9*s,.9*s,1.3*s,D_.leaf2,'cyl']]};
  }
  const floorLamp=(shade='#e8e0cf')=>({W:1.4,block:false,parts:[[.45,.45,0,.5,.5,.1,D_.ebony,'cyl'],[.65,.65,.1,.1,.1,4.6,D_.ebony],[.2,.2,4.6,1,1,1,shade,'lamp']]});
  const art=(W,H,color,frame=D_.ebony,z=4.6)=>({W,block:false,parts:[[0,0,z,W,.1,H,frame],[.1,.1,z+.1,W-.2,.02,H-.2,color]]});
  const mirror=(W,H,z=3.9,frame)=>({W,block:false,parts:[[0,0,z,W,.06,H,frame||'#cfd6d8'],[.05,.06,z+.05,W-.1,.01,H-.1,'#c3ced2']]});
  const bench=(W,seat=D_.oatmeal,legs=D_.walnut)=>({W,block:false,parts:[[0,0,1.25,W,1.4,.35,seat],[.1,.1,0,.15,.15,1.25,legs],[W-.25,.1,0,.15,.15,1.25,legs],[.1,1.15,0,.15,.15,1.25,legs],[W-.25,1.15,0,.15,.15,1.25,legs]]});
  const ottoman=(W,color)=>({W,block:false,parts:[[0,0,.25,W,W,1.2,color],[.1,.1,0,.12,.12,.25,D_.ebony]]});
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
  function shelving(W,{H=7,Dp=1.2,n=5,color=C.laminate,stuff=true,seed=3}={}){
    const p=[[0,0,0,.06,Dp,H,color],[W-.06,0,0,.06,Dp,H,color]];
    const goods=['#d9c9a8','#e9e4d8','#a4593a','#5f7a4a','#c49a45','#8d6e52','#f1ece1','#3f4e66'];
    for(let i=0;i<n;i++){const z=.6+i*(H-.8)/(n-1);p.push([0,0,z,W,Dp,.06,color]);
      if(stuff&&i<n-1){let u=.15,k=seed+i*5;while(u<W-.5){const w=.35+((k*7)%3)*.2,h=.45+((k*3)%4)*.15;if(k%4)p.push([u,.15,z+.06,w,Dp-.3,h,goods[k%goods.length]]);u+=w+.08;k++;}}}
    return {W,parts:p,block:false};
  }
  function vanity(W,box,top,{sinks=1,H=2.9,Dp=1.75,mid=null}={}){
    const p=[[0,0,0,W,Dp,.33,C.black],[0,0,.33,W,Dp,H-.33,box],[-.02,0,H,W+.04,Dp+.06,.1,top],[0,0,H+.1,W,.06,.33,top]];
    const sinkU=sinks===1?[W/2]:[W*.22,W*.78];
    for(const u of sinkU){p.push([u-.75,.45,H-.02,1.5,.95,.13,C.porcelain]);p.push([u-.06,.12,H+.1,.12,.35,.45,C.nickel,'cyl']);p.push([u-.06,.2,H+.5,.12,.45,.06,C.nickel]);}
    const n=Math.max(1,Math.round(W/1.25)),dw=W/n;
    for(let i=0;i<n;i++){p.push([i*dw+.04,Dp,.4,dw-.08,.04,H-.5,box]);p.push([i*dw+dw/2-.2,Dp+.04,H-.4,.4,.04,.04,C.nickel]);}
    if(mid){for(let k=0;k<mid.count;k++){const u0=mid.u0+k*mid.w;for(let j=0;j<3;j++)p.push([u0+.04,Dp+.01,.45+j*(H-.55)/3,mid.w-.08,.04,(H-.55)/3-.06,box]);}}
    return {W,parts:p,block:true};
  }
  const toilet=()=>({W:1.6,block:true,parts:[[.2,0,1.35,1.2,.65,1.15,C.porcelain],[.45,.55,0,.7,1.0,1.2,C.porcelain],[.3,.6,1.15,1,1.55,.25,C.porcelain],[.35,.7,1.4,.9,1.35,.06,'#ecebe6'],[.65,.05,2.45,.3,.08,.08,C.nickel]]});
  const towelBar=(W,z=4)=>({W,block:false,parts:[[0,0,z,.08,.25,.08,C.nickel],[W-.08,0,z,.08,.25,.08,C.nickel],[0,.2,z,W,.06,.06,C.nickel],[.15,.22,z-1.5,W-.3,.12,1.5,D_.white]]});
  const washer=(stack=false,color='#eef0f0')=>({W:2.25,block:true,parts:[[0,0,0,2.25,2.4,3.1,color],[.45,2.4,.6,1.3,.03,1.3,'#5d666c','cyl'],[.1,2.38,2.65,2.05,.04,.35,'#cfd3d4'],
    ...(stack?[[0,0,3.15,2.25,2.4,3.0,color],[.45,2.4,3.75,1.3,.03,1.3,'#5d666c','cyl'],[.1,2.38,5.8,2.05,.04,.3,'#cfd3d4']]:[])]});

  // ================================================================ FIRST FLOOR
  const M='main';
  // ---- Kitchen (cabinet drawings rev. 12/3/26, Select layout; run lengths fitted to the traced walls)
  {
    const W0=30.25,Y0=14.0,Y1=26.5,k=(Y1-Y0)/161;             // west wall run: 161" on the drawing over 12.5 ft traced
    const at=inch=>Y0+inch*k;
    const seg=[[0,3.5,'filler'],[3.5,21.5,'3DB18'],[21.5,57.5,'3DB36'],[57.5,87.5,'range'],[87.5,123.5,'3DB36'],[123.5,161,'corner 3DB36']];
    const parts=[];
    for(const [a,b,kind] of seg){
      const y0=at(a),y1=at(b),L=y1-y0;
      if(kind==='range'){
        parts.push(...place(W0,(y0+y1)/2,'E',L,[[0,0,0,L,2.1,3.0,C.stainless],[0,0,3.0,L,2.1,.08,C.black],[.1,2.08,.5,L-.2,.04,1.85,C.stainlessDark],[.1,2.12,2.55,L-.2,.04,.3,C.black],
          ...[.25,.5,.75].map(f=>[L*f-.12,2.12,2.6,.12,.05,.12,C.nickel,'cyl']),[0,1.65,3.08,L,.4,.45,C.stainless]]));
        continue;
      }
      parts.push(...place(W0,(y0+y1)/2,'E',L,baseRun(L,C.briar,C.izaro,{doors:kind!=='filler'})));
    }
    add(M,'kitchen','Perimeter base cabinets, Briar maple, Calacatta Izaro quartz; 30" range','drawing',parts,{block:true});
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
    sp.push(...place(36.0+.06,S,'N',.12,[[0,0,0,.12,2.1,8.75,C.briar]]));                       // REP24 end panel
    // refrigerator: a hollow cabinet (shelves, crispers, food) with two French doors and a freezer drawer that open (movers)
    {
      const WH='#eef1f1',GL='#cfe3e6',dark=C.stainlessDark,fb=37.6,FW=3.0;
      const food=[[.3,.6,4.1,.4,.4,.8,'#f4f4f0'],[.36,.66,4.9,.28,.28,.08,'#3a6ea5'],[.85,.6,4.1,.35,.35,.75,'#f0a830'],[1.35,.7,4.1,.3,.3,.45,'#b5472f','cyl'],[1.75,.7,4.1,.3,.3,.45,'#6e8f3f','cyl'],
        [2.15,.5,4.1,.6,.9,.35,'#d9e2e8'],[.4,.5,4.75,.9,.5,.3,'#e8dcc0'],[1.5,.8,4.75,.4,.25,.2,'#f1e08a'],[2.0,.5,4.75,.7,.7,.5,'#c8452b'],
        [.5,.6,5.35,.8,.7,.5,'#6aa84f'],[1.6,.8,5.35,.3,.3,.9,'#2d5a3a','cyl'],[2.1,.6,5.35,.5,.5,.3,'#8a2b5c']];
      sp.push(...place(fb,S,'N',FW,[[0,0,0,.1,2.35,6.0,WH],[2.9,0,0,.1,2.35,6.0,WH],[0,0,0,3,.1,6.0,WH],[0,0,5.92,3,2.35,.08,dark],[0,0,0,3,2.35,.3,dark],[0,0,3.5,3,2.25,.1,WH],
        ...[4.05,4.7,5.3].map(z=>[.1,.25,z,2.8,1.95,.05,GL]),[.15,.3,3.7,1.3,1.9,.3,'#d4e6e0'],[1.55,.3,3.7,1.3,1.9,.3,'#d4e6e0'],...food]));
      const lightParts=place(fb,S,'N',FW,[[.7,.4,5.84,1.6,.5,.07,'#fff6dc','lamp']]);
      const door=(id,u0,hingeX,angle,atX)=>{
        const w=1.48,H=2.35;
        return {id,kind:'swing',noun:'fridge door',level:M,hinge:[hingeX,S-H,0],axis:'v',angle,at:[atX,S-H-.05,4.7],reach:5.5,cone:32,on:'Open fridge door',off:'Close fridge door',sfxOn:'whoosh',sfxOff:'thunk',
          parts:place(fb,S,'N',FW,[[u0,H,3.6,w,.03,2.35,C.stainless],[u0,H-.1,3.6,w,.1,2.35,WH],
            [u0<1?1.38:1.56,H+.03,3.9,.06,.08,1.6,dark],
            [u0+.06,H-.25,4.1,w-.12,.25,.08,'#d4e6e0'],[u0+.06,H-.25,4.75,w-.12,.25,.08,'#d4e6e0'],[u0+.06,H-.25,5.4,w-.12,.25,.08,'#d4e6e0'],
            [u0+.2,H-.2,4.18,.3,.2,.7,'#e2b64c','cyl'],[u0+.7,H-.2,4.18,.28,.2,.55,'#a8412c','cyl'],[u0+.3,H-.2,4.83,.35,.2,.5,'#e8e2cf','cyl']])};
      };
      movers.push(door('fridge-door-e',.04,39.06,-1.75,38.4),door('fridge-door-w',1.5,36.14,1.75,36.8));
      movers.push({id:'freezer',kind:'slide',noun:'freezer drawer',level:M,delta:[0,-1.7,0],at:[37.6,S-2.4,2.0],reach:5.5,cone:32,on:'Open freezer drawer',off:'Close freezer drawer',sfxOn:'whoosh',sfxOff:'thunk',
        parts:place(fb,S,'N',FW,[[.04,2.35,.3,2.92,.03,3.2,C.stainless],[.6,2.38,3.0,1.8,.08,.06,dark],[.12,.2,.45,2.76,2.1,.06,WH],[.12,.2,.5,.06,2.1,.9,WH],[2.82,.2,.5,.06,2.1,.9,WH],[.12,.2,.5,2.76,.06,.9,WH],[.12,2.25,.5,2.76,.1,.9,WH],
          [.3,.6,.55,.7,.5,.2,'#4f9a4c'],[1.2,.6,.55,.5,.5,.45,'#f1d7e0'],[1.9,.5,.55,.8,.9,.1,'#d9a44a'],[.4,1.3,.55,.6,.7,.3,'#e8c15a'],[1.3,1.4,.55,.9,.5,.25,'#9bbfe0']])});
      movers.push({id:'fridge-light',kind:'toggle',noUse:true,level:M,hideOff:true,follow:{ids:['fridge-door-e','fridge-door-w'],from:.05},parts:[],glow:lightParts});
    }
    sp.push(...place(39.18,S,'N',.12,[[0,0,0,.12,2.1,8.75,C.briar]]));
    sp.push(...place(36.0+1.62,S,'N',3.24,upperRun(3.24,C.briar,{Dp:2.0,z0:6.3})));            // RW3733B over the refrigerator
    sp.push(...place(41.35,S,'N',4.25,baseRun(4.25,C.briar,C.izaro)));
    sp.push(...place(41.35,S,'N',4.25,upperRun(4.25,C.briar)));
    sp.push(...place(41.35,S,'N',4.25,[[0,0,3.0,4.25,.04,1.5,C.backsplash]]));
    add(M,'kitchen','South wall: 36" French-door refrigerator with Briar panels and RW3733B, base and uppers','drawing',sp,{block:true});
    // island: DWEP3DISH, RSB36B (Neoroc 60/40, Kohler Bellera faucet), B18TB double trash; 34.25" half wall; 2 ft seating overhang
    const isl=[];
    isl.push(...place(37.875,17.31,'W',6.62,[[0,0,0,6.62,2,.35,C.black],[0,0,.35,6.62,2,2.53,C.briar],
      [.05,2,.4,1.9,.015,2.4,'#c9cfd1'],                                                         // dishwasher tub (north end; the door is a mover)
      [2.0,2,.4,2.9,.04,1.8,C.briar],[2.05,2,2.35,2.8,.04,.45,C.briar],                            // sink base
      [5.0,2,.4,1.55,.04,2.4,C.briar],[5.2,2.04,2.5,1.15,.04,.04,C.nickel]]));                    // trash pull-out
    isl.push([35.75,13.85,2.88,5.0,7.0,.12,C.izaro]);                                            // quartz top over cabinets, half wall and overhang
    isl.push([36.15,16.0,2.84,1.7,1.25,.08,C.sinkGrey],[37.05,16.05,2.84,.8,1.15,.06,'#5d6062'],[36.25,16.0,2.84,.08,2.6,.01,C.sinkGrey]);
    isl.push([36.15,16.0,2.84,1.7,2.65,.05,C.sinkGrey]);                                         // 60/40 bowls (60 side to the right/south)
    isl.push([37.55,17.2,3.0,.14,.14,1.15,C.stainless,'cyl'],[37.0,17.22,4.1,.62,.1,.08,C.stainless]);
    isl.push([37.6,16.2,3.0,.1,.1,.35,C.nickel,'cyl']);                                          // disposal air switch
    movers.push({id:'kitchen-sink',kind:'water',noun:'kitchen faucet',level:M,spout:[37.05,17.27,4.05],floor:2.95,at:[37.3,17.27,3.9],reach:5.5,cone:34,on:'Turn on kitchen faucet',off:'Turn off kitchen faucet',parts:[],loop:{kind:'water',gain:.6}});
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
  put(M,'dinette','Fiddle-leaf fig','design',42.6,1.2,'S',plant(1.15,D_.white));
  // ---- Great room: Dimplex Ignite XL, Arizona Drystack to the ceiling with returns, Marsh Cocoa box mantel
  {
    const fx=60.375,y0=14.25,y1=20.875,parts=[];
    // stone face, banded in three tones so it reads as ledgestone
    const tones=[C.stone,C.stone2,C.stone3];
    for(let i=0,z=0;z<17.9;i++){const h=.32+((i*7)%3)*.09;for(let j=0,y=y0;y<y1-.01;j++){const w=Math.min(y1-y,1.1+((i*5+j*3)%4)*.35);parts.push([fx-.18,y,z,.18,w-.02,h-.02,tones[(i+j)%3]]);y+=w;}z+=h;}
    parts.push([fx-.3,y0+.9,1.4,.14,y1-y0-1.8,2.05,C.black]);                                 // firebox surround
    parts.push([fx-.32,y0+1.1,1.5,.03,y1-y0-2.2,1.85,'#2a2e33','glass']);
    parts.push([fx-.34,y0+1.3,1.6,.02,y1-y0-2.6,.35,'#f08a3c','lamp']);                       // flame line
    parts.push([fx-.95,y0-.2,4.7,.95,y1-y0+.4,.55,C.cocoa]);                                  // box mantel
    add(M,'great room','Fireplace: Dimplex Ignite XL, Arizona Drystack to ceiling, Marsh Cocoa mantel','selection',parts,{block:true});
    add(M,'great room','Mantel styling','design',[[fx-.7,y0+.6,5.25,.5,.5,1.3,D_.cream,'cyl'],[fx-.7,y1-1.0,5.25,.4,.4,.9,D_.ebony,'cyl'],[fx-.25,y0+2.2,5.25,.12,2.3,1.6,'#c9b48f']]);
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
  put(M,'primary bedroom','King bed, upholstered','design',12.5,7.75,'E',bed('king',{frame:D_.greige,head:D_.oatmeal,throwC:D_.sage}));
  put(M,'primary bedroom','Nightstand','design',12.5,3.5,'E',nightstand());
  put(M,'primary bedroom','Nightstand','design',12.5,12.0,'E',nightstand());
  put(M,'primary bedroom','Table lamp','design',12.75,3.25,'E',{W:1,parts:tableLamp('#efe8da')});
  put(M,'primary bedroom','Table lamp','design',12.75,11.75,'E',{W:1,parts:tableLamp('#efe8da')});
  put(M,'primary bedroom','Bench at foot of bed','design',19.9,7.75,'E',bench(5));
  put(M,'primary bedroom','Rug 9x12','design',14.5,7.75,'E',rug(9.5,11.8,D_.linen,'#c9bfae'));
  put(M,'primary bedroom','Dresser, walnut','design',24.0,14.0,'N',dresser(6));
  put(M,'primary bedroom','Television','design',24.0,14.0,'N',tv(4.6,4.3));
  put(M,'primary bedroom','Reading chair','design',27.3,.6,'S',armchair(D_.sage,{W:2.6}));
  put(M,'primary bedroom','Floor lamp','design',29.2,.7,'S',floorLamp());
  put(M,'primary bedroom','Art over bed','design',12.5,7.75,'E',art(5,2.6,'#c7b8a0',D_.walnut,5.3));
  // ---- Primary bath: Pewter raised-height vanity (two VSB3334B, drawer stacks between), Carrara Pisa; tiled shower w/ bench
  put(M,'primary bath','Double vanity, Pewter, Carrara Pisa quartz, Kohler Caxton sinks','drawing',12.5,17.95,'E',
    vanity(6.7,C.pewter,C.carrara,{sinks:2,H:3.0,Dp:1.85,mid:{u0:2.75,w:.6,count:2}}));
  for(const y of [15.4,20.5])put(M,'primary bath','Frameless mirror','selection',12.5,y,'E',mirror(2.6,3.2,4.0));
  put(M,'primary bath','Shower: Elect 12x24 white to ceiling, tiled bench and ledge, frameless door','selection',18.3,23.8,'E',{W:5.6,block:true,parts:[
    [3.12,0,0,.08,5.6,8.95,C.showerTile],[0,0,0,3.2,.08,8.95,C.showerTile],[0,0,0,3.2,1.25,1.55,C.showerTile],     // walls and bench
    [0,5.52,0,1.2,.08,3.6,C.showerTile],[1.2,5.52,0,1.95,.05,6.67,'#dfe8ea','glass'],[1.25,5.5,3.2,.05,.1,.5,C.nickel],
    [1.4,2.5,6.6,.5,.5,.05,C.nickel,'cyl'],[2.9,2.6,3.3,.25,.4,.6,C.nickel]]});
  put(M,'primary bath','Toilet, Wellworth comfort height','selection',13.73,22.95,'S',toilet());
  put(M,'primary bath','Towel bar (Eva, brushed nickel)','selection',17.0,14.5,'S',towelBar(2.2,4.2));
  put(M,'primary bath','Bath rug','design',16.3,16.0,'S',rug(2.2,3.6,D_.linen));
  put(M,'primary bath','Plant','design',17.6,14.9,'S',plant(.55,D_.white));
  // ---- Primary walk-in closet (Tailored Closet, white laminate)
  put(M,'primary closet','Double hang, north wall','drawing',25.4,14.5,'S',closetRun(6.8,{seed:2}));
  put(M,'primary closet','Long hang and shelves, east wall','drawing',29.75,20.5,'W',closetRun(9.5,{double:false,seed:5}));
  put(M,'primary closet','Shoe shelves, south wall','drawing',25.2,26.625,'N',shelving(5.4,{H:7,Dp:1.1,n:7,seed:9}));
  put(M,'primary closet','Ottoman','design',25.2,19.6,'S',ottoman(2.2,D_.blush));
  // second walk-in off the primary bath (between bath and laundry)
  put(M,'primary closet','Double hang','drawing',12.5,31.3,'E',closetRun(7.4,{seed:4}));
  put(M,'primary closet','Shelves','drawing',15.4,35.5,'N',shelving(5.0,{n:6,seed:4}));
  // ---- Laundry (Briar RSB30B + B18R, W3030B uppers, Calacatta Izaro, Mustee drop-in, Simplice faucet)
  put(M,'laundry','Front-load washer','design',20.0,27.25,'S',washer());
  put(M,'laundry','Front-load steam dryer (water line added)','selection',22.35,27.25,'S',washer());
  put(M,'laundry','Laundry cabinets RSB30B + B18R, Briar; quartz top over the dryer','drawing',25.85,27.25,'S',{W:4,block:true,parts:[
    ...baseRun(4,C.briar,C.izaro,{Dp:2.1}),[-3.55,0,3.15,3.55,2.4,.1,C.izaro],[.3,.5,2.97,1.6,1.2,.08,C.porcelain],[1.05,.15,3.07,.12,.35,.9,C.nickel,'cyl'],
    ...upperRun(4,C.briar,{Dp:1.05,z0:5.0,z1:7.5,crown:false}),[0,0,3.07,4,.04,1.9,C.backsplash]]});
  put(M,'laundry','Hamper baskets','design',25.0,35.5,'N',{W:3,parts:[[0,0,0,1.3,1.2,1.6,'#c4ae8a'],[1.6,0,0,1.3,1.2,1.6,'#c4ae8a']]});
  // ---- Rear foyer drop zone (VB3034B + W3036B, Calacatta Izaro, 4" splash)
  put(M,'rear foyer','Drop zone: VB3034B base, W3036B upper, Briar; quartz with 4" splash','drawing',31.45,27.0,'S',{W:2.6,block:true,parts:[
    ...baseRun(2.6,C.briar,C.izaro,{Dp:1.75}),[0,0,3.0,2.6,.06,.33,C.izaro],...upperRun(2.6,C.briar,{Dp:1.05,z0:4.6,z1:7.6})]});
  put(M,'rear foyer','Coat hooks and bench','design',35.9,31.0,'W',{W:4.5,block:false,parts:[[0,0,5.4,4.5,.08,.4,D_.walnut],...[.5,1.5,2.5,3.5,4.0].map(u=>[u,.08,5.5,.08,.25,.08,C.black]),
    ...bench(4.0,D_.oatmeal,C.black).parts.map(p=>[p[0]+.25,p[1]+.1,p[2],p[3],p[4],p[5],p[6]]),[.6,.3,5.0,.8,.5,1.2,D_.navy],[2.8,.3,4.6,.9,.5,1.5,D_.cognac]]});
  put(M,'rear foyer','Runner','design',32.1,29.9,'S',rug(2.6,5,D_.navy,'#3a3f4a'));
  // ---- Pantry (shelving)
  put(M,'pantry','Pantry shelving','drawing',41.1,26.75,'S',shelving(4.6,{H:7,Dp:1.3,n:6,color:C.laminate,seed:12}));
  // ---- Powder room (Nautical VSB2731B, Frost White, Kohler Caxton oval, 2-light vanity light)
  put(M,'powder','Vanity VSB2731B, Nautical; Frost White quartz','drawing',40.15,31.75,'S',vanity(2.3,C.nautical,C.frost,{H:2.8,Dp:1.7}));
  put(M,'powder','Frameless mirror','selection',40.15,31.75,'S',mirror(2.1,2.8,3.9));
  put(M,'powder','Toilet, Wellworth elongated','selection',38.55,36.75,'N',toilet());
  put(M,'powder','Art','design',41.1,34.7,'W',art(1.6,2.2,'#a6b59b',D_.brass,4.0));
  // ---- Flex room (den)
  put(M,'flex room','Sectional, slate','design',37.9,48.4,'N',sectional(9.6,6.8,D_.slate));
  put(M,'flex room','Throw pillows','design',37.9,48.4,'N',throwPillows(9.6,[D_.mustard,D_.cream,D_.rust,D_.cream]));
  put(M,'flex room','Media console','design',38.3,37.0,'S',tvConsole(6.5));
  put(M,'flex room','Television 65"','design',38.3,37.0,'S',tv(4.8,3.6));
  put(M,'flex room','Ottoman coffee table','design',38.2,41.3,'S',ottoman(3.2,D_.cognac));
  put(M,'flex room','Rug 8x10','design',38.5,39.6,'S',rug(8,7.8,D_.linen,D_.slate));
  put(M,'flex room','Bookcase','design',43.4,46.5,'W',bookcase(3.3,6.5,D_.oak));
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
  put(M,'foyer','Bench by the basement door','design',44.1,33.0,'E',bench(3.6,D_.cognac,C.black));
  put(M,'foyer','Mirror','design',44.0,33.0,'E',mirror(2.6,3.6,3.2,C.black));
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
  put(U,'second primary bath','Toilet','selection',35.0,23.375,'N',toilet());
  put(U,'second primary bath','Linen shelves','drawing',30.4,21.4,'E',shelving(3.8,{H:7.5,Dp:1.8,n:6,seed:30}));
  put(U,'second primary bath','Bath rug','design',36.7,17.8,'S',rug(2.2,3.4,D_.white));
  // ---- Second primary walk-in closet
  put(U,'second primary closet','Double hang','drawing',35.1,23.75,'S',closetRun(8.8,{seed:7}));
  put(U,'second primary closet','Long hang','drawing',35.1,28.625,'N',closetRun(8.8,{double:false,seed:8}));
  // ---- Hall bath (Peacock double vanity, Frost White, 5 ft Sterling Medley tub/shower, curved rod)
  put(U,'hall bath','Double vanity VSB2731B x2, Peacock; Frost White quartz','drawing',29.875,22.85,'W',vanity(4.6,C.peacock,C.frost,{sinks:2,H:2.85,Dp:1.75}));
  put(U,'hall bath','Frameless mirror','selection',29.875,22.85,'W',mirror(4.2,2.9,3.95));
  put(U,'hall bath','Sterling Medley 5 ft tub/shower, curved rod','selection',27.36,14.5,'S',{W:4.95,block:true,parts:[
    [0,0,0,4.95,2.6,1.6,C.porcelain],[.2,.25,1.2,4.55,2.1,.42,'#e3e2dd'],[0,0,1.6,4.95,.08,5.4,C.porcelain],[0,0,1.6,.08,2.6,5.4,C.porcelain],[4.87,0,1.6,.08,2.6,5.4,C.porcelain],
    [0,2.75,6.6,4.95,.05,.05,C.nickel],[.15,2.6,2.4,1.5,.1,4.2,'#e8e0d0'],[3.2,.12,5.2,.35,.35,.05,C.nickel,'cyl']]});
  put(U,'hall bath','Toilet','selection',25.75,19.95,'N',toilet());
  put(U,'hall bath','Bath mat','design',27.3,17.3,'S',rug(2.8,1.9,'#b8cfd0'));
  // ---- Bedroom 2 (nursery/guest)
  put(U,'bedroom 2','Queen bed','design',24.0,20.3,'W',bed('queen',{frame:D_.white,head:D_.white,duvet:D_.cream,throwC:D_.mustard}));
  put(U,'bedroom 2','Nightstand','design',24.0,16.65,'W',nightstand(D_.white));
  put(U,'bedroom 2','Table lamp','design',23.75,16.4,'W',{W:1,parts:tableLamp('#f1ebdf',D_.brass)});
  put(U,'bedroom 2','Desk under the window','design',12.5,20.2,'E',desk(4.4,D_.oak,D_.white,2.2));
  put(U,'bedroom 2','Desk chair','design',15.2,20.2,'W',diningChair(D_.denim,D_.oak));
  put(U,'bedroom 2','Rug','design',23.6,20.3,'W',rug(5,7.6,'#d6c6a8'));
  put(U,'bedroom 2','Dresser','design',16.6,14.5,'S',dresser(4,D_.white,3.2));
  // ---- Bedroom 3
  put(U,'bedroom 3','Queen bed','design',23.5,32.8,'W',bed('queen',{frame:D_.walnut,head:D_.navy,throwC:D_.rust}));
  put(U,'bedroom 3','Nightstand','design',23.5,29.15,'W',nightstand());
  put(U,'bedroom 3','Table lamp','design',23.25,28.9,'W',{W:1,parts:tableLamp()});
  put(U,'bedroom 3','Dresser','design',16.5,39.5,'N',dresser(5));
  put(U,'bedroom 3','Reading chair','design',12.5,37.2,'E',armchair(D_.mustard,{W:2.4}));
  put(U,'bedroom 3','Rug','design',23.1,32.8,'W',rug(5.2,7.8,D_.linen,D_.navy));
  // ---- Bedroom 4 (guest / office)
  put(U,'bedroom 4','Queen bed','design',32.5,42.6,'E',bed('queen',{frame:D_.greige,head:D_.sage,duvet:D_.white,throwC:D_.olive}));
  put(U,'bedroom 4','Nightstand','design',32.5,38.95,'E',nightstand(D_.oak));
  put(U,'bedroom 4','Nightstand','design',32.5,46.25,'E',nightstand(D_.oak));
  put(U,'bedroom 4','Table lamp','design',32.75,38.7,'E',{W:1,parts:tableLamp()});
  put(U,'bedroom 4','Dresser','design',43.5,42.5,'W',dresser(5,D_.oak));
  put(U,'bedroom 4','Rug','design',35.0,42.6,'E',rug(5.6,8,'#cfc3ad',D_.sage));
  put(U,'bedroom 4','Plant','design',41.6,47.4,'S',plant(.8,D_.white));
  // ---- Loft (11'-6" x 5'-6" on A-102, open to the great room): a console nook that keeps the way to the bedrooms clear
  put(U,'loft','Console table, walnut','design',36.2,34.5,'N',{W:5.5,block:true,parts:[[0,0,2.5,5.5,1.25,.12,D_.walnut],[.1,.1,0,.15,.15,2.5,D_.walnut],[5.25,.1,0,.15,.15,2.5,D_.walnut],[.1,1.0,0,.15,.15,2.5,D_.walnut],[5.25,1.0,0,.15,.15,2.5,D_.walnut],[.15,.15,.5,5.2,1.0,.08,D_.walnut]]});
  put(U,'loft','Table lamps','design',34.2,34.4,'N',{W:1,parts:place(.5,0,'S',1,tableLamp('#e7dfcf')).map(p=>[p[0],p[1],p[2]+2.62,p[3],p[4],p[5],p[6],p[7]])});
  put(U,'loft','Table lamps','design',38.2,34.4,'N',{W:1,parts:place(.5,0,'S',1,tableLamp('#e7dfcf')).map(p=>[p[0],p[1],p[2]+2.62,p[3],p[4],p[5],p[6],p[7]])});
  put(U,'loft','Gallery art','design',36.2,34.5,'N',art(4.2,2.6,'#b9a98f',D_.ebony,4.4));
  put(U,'loft','Storage baskets','design',36.2,34.3,'N',{W:4,parts:[[.2,0,0,1.6,1.1,1.1,'#c4ae8a'],[2.2,0,0,1.6,1.1,1.1,'#c4ae8a']]});
  put(U,'loft','Runner','design',36.6,29.6,'S',rug(9,2.6,'#c9bca8',D_.charcoal));
  put(U,'loft','Fiddle-leaf fig','design',42.3,34.4,'N',plant(1.1,D_.cream));
  // ---- Second-floor laundry (stacked washer/dryer here per the redline, folding shelf)
  put(U,'laundry','Stacked washer/dryer (redline: stacked here, water line to dryer)','selection',30.8,35.5,'N',washer(true));
  put(U,'laundry','Folding shelf and baskets','design',27.6,35.5,'N',{W:3,parts:[[0,0,3.0,3,1.8,.12,C.laminate],[0,0,5.0,3,1.2,.06,C.laminate],[.2,.2,0,1.2,1.4,1.6,'#c4ae8a'],[1.6,.2,0,1.2,1.4,1.6,'#c4ae8a']]});
  // ---- Bedroom closets (laminate shelf and rod)
  put(U,'bedroom 2 closet','Shelf and rod','drawing',15.44,28.25,'N',closetRun(5.7,{double:false,H:8,seed:11}));
  put(U,'bedroom 3 closet','Shelf and rod','drawing',27.875,37.75,'W',closetRun(3.3,{double:false,H:8,seed:12}));
  put(U,'bedroom 4 closet','Shelf and rod','drawing',28.25,37.75,'E',closetRun(3.3,{double:false,H:8,seed:13}));
  put(U,'linen closet','Linen shelves','drawing',24.8,32.5,'S',shelving(1.5,{H:7.4,Dp:3.3,n:6,seed:14}));

  // ================================================================ BASEMENT (unfinished: only what the builder set shows)
  // mechanicals, beams, posts, rough-in and windows come from data/interior-birchwood-levels.js.

  // ================================================================ LIGHT FIXTURES (lighting brochure rev. 11/5/26, Maxim)
  // kind: chandelier6 (25255CLBK), semiflush3 (25250CLBK), orb3 (25254CLBK), lantern4 (25253CLBK),
  //       vanity3 / vanity2 (satin nickel), can (recessed, estimated), bulb (basement keyless, estimated)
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
    {level:M,wall:'S',x:40.15,y:31.75,z:6.9,kind:'vanity2',label:'Two-light bath bar, satin nickel (powder)',prov:'selection'},
    {level:U,wall:'W',x:29.875,y:21.7,z:6.85,kind:'vanity3',label:'Three-light bath bar (hall bath)',prov:'selection'},
    {level:U,wall:'W',x:29.875,y:24.0,z:6.85,kind:'vanity3',label:'Three-light bath bar (hall bath)',prov:'selection'},
    {level:U,wall:'W',x:39.75,y:16.2,z:7.0,kind:'vanity3',label:'Three-light bath bar (2nd-floor primary)',prov:'selection'},
    {level:U,wall:'W',x:39.75,y:19.0,z:7.0,kind:'vanity3',label:'Three-light bath bar (2nd-floor primary)',prov:'selection'},
    // recessed cans where the brochure lists none (builder standard; positions estimated)
    ...[[32.4,15.8],[32.4,22.6],[34.2,19.2],[41.8,22.6],[34.2,24.5]].map(([x,y])=>({level:M,x,y,kind:'can',label:'Recessed light (kitchen)',prov:'estimated'})),
    ...[[17,4],[24,4],[17,11],[24,11]].map(([x,y])=>({level:M,x,y,kind:'can',label:'Recessed light (primary bedroom)',prov:'estimated'})),
    ...[[17,18],[16.5,24.7],[19.9,23.8]].map(([x,y])=>({level:M,x,y,kind:'can',label:'Recessed light (primary bath)',prov:'estimated'})),
    ...[[25.8,20.5]].map(([x,y])=>({level:M,x,y,kind:'can',label:'Closet light',prov:'estimated'})),
    ...[[33.5,5.2],[40.5,5.2],[36.9,10.4]].map(([x,y])=>({level:U,x,y,kind:'can',label:'Recessed light (2nd primary)',prov:'estimated'})),
    ...[[35.0,16.6],[35.5,21.5],[27.0,19.0],[25.0,28.5],[41.8,24.5],[47.5,32.6],[35.1,26.2],[29.0,34.0]].map(([x,y])=>({level:U,x,y,kind:'can',label:'Recessed light',prov:'estimated'})),
    ...[[20,7],[34,7],[20,18],[34,18],[48,17],[20,30],[38,30],[45,40],[56,40]].map(([x,y])=>({level:'basement',x,y,kind:'bulb',label:'Keyless lamp holder (unfinished basement)',prov:'estimated'})),
  ];

  return {C,D,floorFinish,floorLook,roomNotes,items:()=>items,movers,lights,
    provenance:{selection:'Final selections 11/5/26',drawing:'Cabinet, closet and lighting drawings',design:'Furnishing plan (proposal)',estimated:'Estimated'}};
})();
