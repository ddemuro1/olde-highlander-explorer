/* Olde Highlander Explorer: amenities.js. Loaded in order by index.html; classic script sharing global scope. */
/* Visible clubhouse details traced from the supplied photos, registered to
   existing plan anchors in site feet. Vertical dimensions are illustrative. */
function buildAmenityModel(site, basinLink) {
  const {clubhouse,courts,play,walks,screening}=site;
  const [origin]=clubhouse;
  const span=Math.hypot(clubhouse[5][0]-origin[0],clubhouse[5][1]-origin[1]);
  const axis=origin.map((value,i)=>(clubhouse[5][i]-value)/span);
  const world=(u,v)=>[origin[0]+axis[0]*u+axis[1]*v,origin[1]+axis[1]*u-axis[0]*v];
  const box=(x,y,w,d)=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]];
  const circle=(x,y,r,n=18)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);
  function smooth(points,closed=true) {
    const last=points.length-1;
    const get=i=>points[closed?(i+points.length)%points.length:Math.max(0,Math.min(last,i))];
    const curve=points.slice(0,closed?undefined:-1).flatMap((b,i)=>{
      const a=get(i-1),c=get(i+1),d=get(i+2);
      return [0,.25,.5,.75].map(t=>b.map((v,k)=>.5*(2*v+(-a[k]+c[k])*t+
        (2*a[k]-5*v+4*c[k]-d[k])*t*t+(-a[k]+3*v-3*c[k]+d[k])*t*t*t)));
    });
    return closed?curve:[...curve,points[last]];
  }
  // Project features on the deck plane from the street-side aerial. The
  // registration uses four fence corners. Other site planes use plan anchors.
  function deckPoint([x,y]){
    const divisor=1-.0006084876*x-.0043415970*y;
    const depth=(.244347573*x+2.24877406*y-694.979056)/divisor;
    const across=(-1.01123390*x-4.38598020*y+1217.99376)/divisor;
    // Keep coping and circulation inside the fence despite the oblique view.
    return [depth,1059+(across-1059)*.86];
  }
  const deckTrace=points=>smooth(points).map(deckPoint);
  const deck=[[-398,1012],[-279,1012],[-276,1106],[-397,1106]];
  const mainOutline=[[576,384],[587,371],[617,362],[657,361],[700,367],[739,365],[767,364],[791,373],
    [801,386],[798,397],[778,404],[740,406],[698,405],[659,404],[619,404],[590,398]];
  const mainEdge=[[604,402],[607,381],[644,372],[687,378],[723,378],[748,369],[767,364]];
  const mainShallow=deckTrace([...mainOutline.slice(0,7),...mainEdge.slice(0,-1).reverse()]);
  const main=deckTrace(mainOutline);
  const splash=deckTrace([[616,473],[631,452],[659,445],[684,449],[707,458],[725,447],[760,440],
    [800,441],[844,446],[884,460],[904,475],[912,486],[902,498],[867,507],[833,507],
    [810,510],[765,518],[722,516],[677,508],[634,490]]);
  const splashShelf=deckTrace([[616,473],[632,451],[659,446],[685,449],[706,461],[731,492],[750,500],
    [772,499],[767,505],[748,512],[721,515],[677,508],[634,490]]);
  const peninsula=deckTrace([[680,435],[733,434],[747,442],[750,459],[765,477],[772,491],[766,499],
    [748,501],[731,496],[724,486],[716,469],[701,454],[687,447]]);
  const deckFence=[deck[0],[-350,1012],[-344,1012],deck[1],deck[2],deck[3]]
    .flatMap((point,i,ring)=>i===1?[]:[[point,ring[(i+1)%ring.length]]]);
  const parking=[[-430,1114],[-273,1114],[-247,1121],[-247,1147],[-411,1147],[-435,1137]];
  const frontWalk=smooth([walks[0][0],[-407,964],world(10,-15),world(11,-8),world(12,0)],false);
  const fenceCourts=[[-291,890],[-224,895],[-229,951],[-296,945]];
  const [north,,southEast,southWest]=fenceCourts;
  const westEdge=t=>southWest.map((v,i)=>v+(north[i]-v)*t);
  const halfGate=3.5/Math.hypot(north[0]-southWest[0],north[1]-southWest[1]);
  const courtGate=westEdge(.5);
  const courtFence=[[north,fenceCourts[1]],[fenceCourts[1],southEast],[southEast,southWest],
    [southWest,westEdge(.5-halfGate)],[westEdge(.5+halfGate),north]];
  const courtWalk=smooth([frontWalk[8],[-389,953],[-385,938],[-369,926],[-343,919],
    [-319,918],[-306,917.5],courtGate,[courtGate[0]+2.4,courtGate[1]+.1]],false);
  // The route leaves the terrace and rounds the outside of the pool fence.
  const rearWalk=smooth([world(27,57),[-311,1006],[-292,1006],[-275,1006],[-268,1015],
    [-267,1037],[-267,1063],[-257,1082],[-242,1091],[-226,1089],[-214,1083],basinLink],false);
  const playSpur=[[-242,1091],[-241,1080],[-239,1076]];
  const paths=[{path:frontWalk,width:7},{path:courtWalk,width:6},
    {path:rearWalk,width:8,asphalt:true},{path:playSpur,width:5,asphalt:true}];
  const porch=box(3,-10,17,11).map(p=>world(...p));
  const patio=box(13,46,32,14).map(p=>world(...p));
  const dining=box(34,47,10,13).map(p=>world(...p));
  const fireplace=[27,47];
  const fireCenter=world(27,68);
  const firePad=circle(...fireCenter,8.2,28);
  const fireLink=box(24.5,59,5,9).map(p=>world(...p));
  const apron=[[-427,995],[-405,995],[-404,1012],[-426,1011]];
  const planting=[
    [[-398,1107],[-279,1107],[-273,1112],[-398,1112]],
    [[-401,1013],[-401,1106],[-405,1108],[-406,1016]],
    smooth([[-427,980],[-416,981],[-405,990],[-405,994],[-426,994]]),
    smooth([[0,-3],[2,-11],[5,-13],[8,-12],[7,-9],[6,-3]].map(p=>world(...p))),
    smooth([[17,-3],[18,-10],[21,-12],[28,-6],[42,-4],[42,-.4],[19,-.4]].map(p=>world(...p))),
    smooth([[14,63],[20,60],[35,60],[41,66],[39,77],[23,80],[15,74]].map(p=>world(...p)))
  ];
  const chairs=[
    ...[[551,355],[559,354],[568,350],[579,347],[685,343],[693,343],[710,344],[717,345]]
      .map(p=>[...deckPoint(p),Math.PI]),
    ...[[878,418],[868,412],[860,406],[934,451],[946,459],[956,466],[967,474]]
      .map(p=>[...deckPoint(p),-Math.PI/2])
  ];
  const tables=[[573,396],[655,413],[755,536],[959,535],[648,343]].map(deckPoint);
  const umbrellas=[[746,472],[674,406]].map(deckPoint);
  const poolProps={
    slide:deckPoint([663,463]),spray:deckPoint([677,476]),
    ladders:[[741,438],[915,483],[788,384],[609,392]].map(deckPoint),
    hoops:[[908,495],[792,397]].map(deckPoint)
  };
  const playBed=smooth(play);
  const playFeatures={swing:[-240,1062],towers:[[-229,1046],[-232,1052]],climber:[-221,1051],bench:[-247,1046]};
  const signs={clubhouse:world(6,-25),cabinet:[-423,1084],utilities:[-424,1043]};
  return {world,box,circle,smooth,main,mainShallow,splash,splashShelf,peninsula,deck,deckFence,parking,
    paths,frontWalk,porch,patio,dining,fireplace,fireCenter,firePad,fireLink,apron,planting,chairs,
    tables,umbrellas,poolProps,playBed,playFeatures,fenceCourts,courtFence,signs,courts,screening,clubhouse};
}

function amenityGround(model,ground,mark,includeWater=true) {
  const {parking,deck,playBed,porch,patio,dining,firePad,fireLink,apron,planting,courts,fenceCourts}=model;
  ground(parking,'#626564');
  for(let x=-411;x<=-256;x+=9.5)ground(mark([x,1115],[x,1131],.29),'#dccc86');
  ground(deck,'#e4e1d8');
  const deckAt=(u,v)=>deck[0].map((value,i)=>
    (1-v)*(value+(deck[1][i]-value)*u)+v*(deck[3][i]+(deck[2][i]-deck[3][i])*u));
  for(const u of [.14,.28,.42,.56,.70,.84])ground(mark(deckAt(u,0),deckAt(u,1),.07),'#c8c5b9');
  for(const v of [.20,.40,.60,.80])ground(mark(deckAt(0,v),deckAt(1,v),.07),'#c8c5b9');
  ground(fenceCourts,'#dadbd2');
  for(const court of courts){
    const [a,b,c,d]=court;
    const at=(u,v)=>a.map((value,i)=>(1-v)*(value+(b[i]-value)*u)+v*(d[i]+(c[i]-d[i])*u));
    ground(court,'#47749b');
    ground([at(0,15/44),at(1,15/44),at(1,29/44),at(0,29/44)],'#659582');
    for(const [p,q] of [...court.map((p,i)=>[p,court[(i+1)%4]]),
      [at(0,15/44),at(1,15/44)],[at(0,29/44),at(1,29/44)],
      [at(.5,0),at(.5,15/44)],[at(.5,29/44),at(.5,1)]])ground(mark(p,q,.16),'#f8f6ec');
  }
  for(const bed of planting)ground(bed,'#9d886d');
  for(const pad of [porch,patio,dining,firePad,fireLink,apron])ground(pad,'#ddd9cc');
  for(let x=-425;x<-407;x+=3.8)ground(mark([x,996],[Math.min(x+7,-405),1006],.2),'#d7bb65');
  const approach=model.frontWalk[0];
  ground(model.box(approach[0]-.7,approach[1]-2.2,1.3,4.4),'#ae765b');
  ground(playBed,'#514f45');
  const center=playBed.reduce(([x,y],[u,v])=>[x+u/playBed.length,y+v/playBed.length],[0,0]);
  ground(playBed.map(p=>p.map((v,i)=>center[i]+(v-center[i])*.978)),'#c6ad87');
  if(includeWater){
    for(const outline of [model.main,model.splash])ground(outline,'#3baec8','#f3eee0',.8);
    for(const shelf of [model.mainShallow,model.splashShelf])ground(shelf,'#a0dce4');
    ground(model.peninsula,'#dfdacf');
  }
}

function drawAmenityStructures(model,face,terrain,detail=true,distant=false){
  const {world,box,circle,fireCenter,fireplace,signs}=model;
  const dark='#42433f',siding='#a7aba8',stone='#b4b2a9',roof='#847c70',glass='#68858b';
  const level=terrain(...world(22,20));
  // The walls, roofs and glass of the building are flagged clubShell: the 3D view hides them while the visitor is
  // inside (clubhouse-interior.js draws the rooms). The entry portico, the terrace canopy and site fixtures stay.
  let shell=true;
  const emit=(points,color,material,parent)=>{
    const shape=face(points,color,parent?'detail':undefined);
    if(shell==='court'||shell==='court2')shape.courtShell=shell==='court'?1:2;else shape.clubShell=shell;
    if(material)shape.material=material;
    if(parent)shape.depth=parent.depth-.003;
    return shape;
  };
  const local=(u,v,z)=>{
    const p=world(u,v);
    return [...p,z+level-terrain(...p)];
  };
  const fixed=(points,color,material,parent)=>emit(points.map(p=>local(...p)),color,material,parent);
  const plane=(a,b,bottom,top,color,material)=>fixed([[...a,bottom],[...b,bottom],[...b,top],[...a,top]],color,material);
  function block(ring,bottom,top,color,material){
    ring.forEach((a,i)=>plane(a,ring[(i+1)%ring.length],bottom,top,color,material));
    fixed(ring.map(p=>[...p,top]),color,material);
  }
  // A gable roof. oh pushes the eaves out past the given edges along the roof's own slope, rk pushes the rakes out past the
  // ends; both get a flat soffit and a fascia board, so the roof reads as thin boards over the walls rather than a box lid.
  // Close up, the gable ends carry board-and-batten.
  const trimWhite='#e3dfd4',soffit='#d4d0c5',batten='#575950';
  function gable(left,right,front,back,eave,peak,cross=false,oh=0,rk=0){
    const convert=(u,v,z)=>cross?[v,u,z]:[u,v,z];
    const draw=(pts,color,material)=>fixed(pts.map(p=>convert(...p)),color,material);
    const mid=(left+right)/2,slope=(peak-eave)/(mid-left),f=front-rk,b=back+rk;
    for(const end of [front,back])
      draw([[left,end,eave],[right,end,eave],[mid,end,peak]],dark,'siding');
    if(detail&&!distant)for(const [end,out] of [[front,-.05],[back,.05]])
      for(let x=left+.9;x<right-.5;x+=1.35){
        const top=peak-slope*Math.abs(x-mid)-.2;
        if(top>eave+.3)draw([[x-.07,end+out,eave+.05],[x+.07,end+out,eave+.05],[x+.07,end+out,top],[x-.07,end+out,top]],batten);
      }
    for(const [edge,tint,dir] of [[left,roof,-1],[right,'#766f65',1]]){
      const e=edge+dir*oh,ze=eave-slope*oh;
      draw([[e,f,ze],[mid,f,peak],[mid,b,peak],[e,b,ze]],tint,'roof');
      draw([[e,f,ze-.4],[e,b,ze-.4],[e,b,ze],[e,f,ze]],trimWhite);
      if(oh>0)draw([[e,f,ze-.4],[edge,f,ze-.4],[edge,b,ze-.4],[e,b,ze-.4]],soffit);
      for(const end of [f,b])
        draw([[e,end,ze],[mid,end,peak],[mid,end,peak-.4],[e,end,ze-.4]],trimWhite);
    }
  }
  // Two connected wings, a nested pair of street-facing gables, and a rear
  // clerestory above the independent, shallow terrace canopy.
  const front=plane([0,0],[44.4,0],-.55,10.8,siding,'siding');
  const left=plane([0,0],[0,28.8],-.55,10.8,'#a1a4a1','siding');
  plane([0,28.8],[16.4,28.8],-.55,10.8,siding,'siding');
  const rear=plane([16.4,46.5],[43,46.5],-.55,10.8,dark,'siding');
  plane([16.4,28.8],[16.4,46.5],-.55,10.8,siding,'siding');
  const right=plane([44.4,0],[43,46.5],-.55,10.8,siding,'siding');
  gable(-.85,30,-.8,45,10.8,22,true,.7,.5);
  gable(28,47.4,15.8,43.7,10.8,17.6,true,.6,.4);
  gable(1,24,-1.6,12.5,13.2,24,false,.5,.6);
  plane([1,-1.5],[24,-1.5],10.2,13.2,dark,'siding');
  // stone wainscot below the windows on the street and side walls, white corner boards and a frieze under the eaves
  const wainscot=(a,b,t0,t1,top,n)=>{const at=t=>a.map((p,i)=>p+(b[i]-p)*t+n[i]);
    fixed([[...at(t0),-.55],[...at(t1),-.55],[...at(t1),top],[...at(t0),top]],stone,'stone');
    fixed([[...at(t0),top],[...at(t1),top],[...at(t1),top+.22],[...at(t0),top+.22]],'#c9c4b6');};
  for(const [t0,t1] of [[0,.1486],[.448,1]])wainscot([0,0],[44.4,0],t0,t1,2.15,[0,-.12]);
  wainscot([0,0],[0,28.8],0,1,2.15,[-.12,0]);
  wainscot([44.4,0],[43,46.5],0,1,2.15,[.12,0]);
  wainscot([0,28.8],[16.4,28.8],0,1,2.15,[0,.12]);
  for(const [u,v] of [[0,0],[44.4,0],[0,28.8],[16.4,28.8],[43,46.5],[16.4,46.5]])
    block(box(u-.28,v-.28,.56,.56),2.37,10.5,trimWhite);
  for(const [a,b,n] of [[[0,0],[44.4,0],[0,-.08]],[[0,0],[0,28.8],[-.08,0]],[[44.4,0],[43,46.5],[.08,0]]])
    fixed([[a[0]+n[0],a[1]+n[1],9.95],[b[0]+n[0],b[1]+n[1],9.95],[b[0]+n[0],b[1]+n[1],10.8],[a[0]+n[0],a[1]+n[1],10.8]],trimWhite);
  shell=false;
  gable(2,21,-11,.3,9.1,17,false,.35,.3);
  plane([2,-10.95],[21,-10.95],8.95,9.55,dark);
  for(const u of [3,18.9])block(box(u,-10.6,2.15,2.2),-.65,9.15,stone,'stone');

  const canopy=[[12,46,10.45],[45,46,10.45],[45,61,9.6],[12,61,9.6]];
  fixed(canopy,'#646561','roof');
  fixed(canopy.map(([u,v,z])=>[u,v,z-.39]),'#6a6c62');
  canopy.forEach(([u,v,z],i)=>{
    const [p,q,h]=canopy[(i+1)%4];
    fixed([[u,v,z],[p,q,h],[p,q,h-.42],[u,v,z-.42]],dark);
  });
  for(const u of [13,21,32,43])block(box(u,59,.9,1),-.5,9.55,'#c3c3b9');
  block(box(fireplace[0]-2.6,fireplace[1]-.25,5.2,1.25),-.35,7.1,stone,'stone');
  plane([25.2,48.02],[28.8,48.02],.75,3.6,'#242a29');
  shell=true;
  gable(16,39,38,47.8,14.9,23.5,false,.4,.3);
  plane([16,47.72],[39,47.72],10.6,14.95,dark,'siding');

  function panels(a,b,offset,ranges,parent){
    const along=t=>a.map((p,i)=>p+(b[i]-p)*t+offset[i]);
    for(const [t0,t1,z0,z1,color,material] of ranges){
      const p=along(t0),q=along(t1);
      fixed([[...p,z0],[...q,z0],[...q,z1],[...p,z1]],color,material,parent);
    }
  }
  const panes=(from,to,bottom,top,n=1)=>[[from,to,bottom,top,dark],
    ...Array.from({length:n},(_,i)=>{
      const width=(to-from)/n;
      return [from+i*width+.006,from+(i+1)*width-.007,bottom+.16,top-.15,glass,'glass'];
    })];
  panels([0,0],[44.4,0],[0,-.065],[
    ...panes(.02,.13,2.5,8.5,2),...panes(.1486,.2928,0,8.3,2),
    // entry: a pair of glass doors (6 ft) with a transom, kick plates and pull bars, and a sidelight each side
    [.2928,.4279,0,8.3,dark],[.2988,.3564,1.1,7.0,glass,'glass'],[.3644,.4219,1.1,7.0,glass,'glass'],[.2988,.4219,7.2,8.15,glass,'glass'],
    [.3534,.3574,2.6,4.8,'#d9d6cc'],[.3634,.3674,2.6,4.8,'#d9d6cc'],
    ...panes(.4279,.448,0,8.3,1),
    ...panes(.47,.59,2.4,8.1,2),...panes(.60,.975,7.3,9.1,6)
  ],front);
  panels([0,0],[0,28.8],[-.065,0],panes(.58,.94,7.5,9.2,4),left);
  // Windows follow the interior (clubhouse-interior.js): high restroom windows and a pool-room window on the south
  // wall, glass either side of the fireplace and the patio door with sidelights on the rear wall, kitchen windows.
  panels([44.4,0],[43,46.5],[.06,0],[
    ...panes(.108,.172,6.6,8.6,1),...panes(.69,.76,2.4,7.4,2)
  ],right);
  panels([16.4,46.5],[43,46.5],[0,.065],[
    ...panes(.049,.263,0,8.3,3),...panes(.526,.669,0,8.3,2),...panes(.752,.948,0,9.2,4)
  ],rear);
  panels([16.4,28.8],[16.4,46.5],[-.065,0],[...panes(.226,.395,3.7,8.3,2),...panes(.655,.814,3.5,9.0,2)],{depth:front.depth});
  for(const [a,b,z1,z2] of [[18,21.5,15.6,17.9],[22.2,25.5,18.2,18.2],
    [29.3,32.6,18.2,18.2],[33.3,36.8,17.9,15.6]]){
    fixed([[a,47.85,12],[b,47.85,12],[b,47.85,z2],[a,47.85,z1]],glass,'glass');
    plane([a,47.9],[b,47.9],13.1,13.38,dark);
  }
  if(distant)return;
  if(detail){
    for(const [u,v,h] of [[28,12,22.7],[29.4,11.8,22.3],[29.9,13,22.1],[8,22,17.6]])
      block(box(u,v,.32,.32),h-3,h,'#615e53');
    shell=false;
    plane([10.8,-11.06],[12.2,-11.06],12.5,14.2,'#72746c');
    for(let h=12.58;h<14.14;h+=.16)plane([10.83,-11.09],[12.17,-11.09],h,h+.055,dark);
  }
  shell=false;
  // Fixtures sit on the terrain. The building and canopy share one datum.
  const tint='#444a45';
  const beam=(a,b,z0,z1,r,color)=>{
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<.001){
      const [x,y]=a;
      fixtureBox(x,y,r*2,r*2,z0,z1,color);
      return;
    }
    const nx=(b[1]-a[1])*r/length,ny=(a[0]-b[0])*r/length;
    emit([[a[0]+nx,a[1]+ny,z0],[b[0]+nx,b[1]+ny,z1],
      [b[0]-nx,b[1]-ny,z1],[a[0]-nx,a[1]-ny,z0]],color);
    emit([[...a,z0-r],[...b,z1-r],[...b,z1+r],[...a,z0+r]],color);
  };
  function fixture(ring,z0,z1,color,material){
    for(const [i,a] of ring.entries()){
      const b=ring[(i+1)%ring.length];
      emit([[...a,z0],[...b,z0],[...b,z1],[...a,z1]],color,material);
    }
    emit(ring.map(p=>[...p,z1]),color,material);
  }
  function fixtureBox(x,y,w,d,z0,z1,color,material){
    fixture(box(x-w/2,y-d/2,w,d),z0,z1,color,material);
  }
  const [fx,fy]=fireCenter, fireColor='#aaa59a';
  fixture(circle(fx,fy,2.55,18),0,1.6,fireColor,'stone');
  fixture(circle(fx,fy,2.69,18),1.58,1.86,'#d8d4c7');
  emit(circle(fx,fy,1.85,16).map(p=>[...p,1.89]),'#3f4038');
  function seat(x,y,angle,long=false){
    const pos=(u,v,z)=>[x+u*Math.cos(angle)-v*Math.sin(angle),y+u*Math.sin(angle)+v*Math.cos(angle),z];
    const front=long?3.7:1.35,w=long?.93:1.03,c=long?'#e8e3d4':'#555e65';
    const panel=(a,b,c,d,tint)=>emit([pos(...a),pos(...b),pos(...c),pos(...d)],tint);
    panel([0,-w,.87],[front,-w,.87],[front,w,.87],[0,w,.87],c);
    panel([0,-w,.87],[0,w,.87],[-1.12,w,2.5],[-1.12,-w,2.5],c);
    for(const u of [.1,front-.15])for(const v of [-w+.1,w-.1]){
      const p=pos(u,v,0);
      beam(p,p,0,.91,.07,tint);
    }
  }
  for(const angle of [0,1.13,2.25,3.45,4.6,5.42])
    seat(fx+5.55*Math.cos(angle),fy+5.55*Math.sin(angle),angle+Math.PI);
  for(const v of [52,58.2]){
    const [x,y]=world(39,v);
    table(x,y);
    if(detail)for(const angle of [0,1.57,3.14,4.71])
      seat(x+2.35*Math.cos(angle),y+2.35*Math.sin(angle),angle+Math.PI);
  }
  block(box(23.5,54.6,7.1,2.1),.35,1.7,'#a99779');
  block(box(23.5,55.9,7.1,.36),1.55,3.05,'#ad9a7a');
  block(box(23.72,54.65,6.66,1.09),1.69,1.98,'#c6c0b0');

  function fence(segments,height,chain=false){
    for(const [a,b] of segments){
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const at=t=>a.map((value,k)=>value+(b[k]-value)*t);
      beam(a,b,height,height,.083,tint);
      beam(a,b,.32,.32,.055,tint);
      const spans=Math.ceil(len/(chain?8:6));
      for(let k=0;k<spans;k++){
        const p=at(k/spans);
        beam(p,p,0,height+.13,.079,tint);
      }
      if(!detail)continue;
      const slats=Math.ceil(len/(chain?2.1:.8));
      for(let k=1;k<slats;k++){
        const p=at(k/slats);
        if(chain){
          beam(p,at(Math.min(1,(k+3)/slats)),.4,height-.12,.012,'#67736c');
          beam(p,at(Math.min(1,(k+3)/slats)),height-.12,.4,.012,'#67736c');
        }else{
          const q=[p[0]+.075,p[1]+.075];
          emit([[...p,.35],[...q,.35],[...q,height],[...p,height]],tint,'detail');
        }
      }
    }
  }
  fence(model.deckFence,4.35);
  for(const x of [-350,-344])fixtureBox(x,1012,.23,.23,0,4.52,tint);
  beam([-350,1012],[-350,1008.2],4.15,4.15,.075,tint);
  beam([-350,1012],[-350,1008.2],.45,.45,.075,tint);
  // The court fence and the first court's net are flagged courtShell 1: the pickleball game's 3D scenery
  // (pickleballScenery) hides them, since the game draws its own. The second court's net is 2, hidden from the
  // sideline camera, which stands on that court.
  shell='court';
  fence(model.courtFence,7,true);
  for(const court of model.courts){
    shell=court===model.courts[0]?'court':'court2';
    const [a,b,c,d]=court,mid=(p,q)=>p.map((value,i)=>(value+q[i])/2);
    const p=mid(a,d),q=mid(b,c);
    emit([[...p,.25],[...q,.25],[...q,2.85],[...p,2.85]],'#566159');
    beam(p,q,2.88,2.88,.047,'#e9e8dd');
    for(const point of [p,q])beam(point,point,0,3,.085,tint);
  }
  shell=false;
  if(detail)for(const [x,y,angle] of model.chairs)seat(x,y,angle,true);
  function table(x,y){
    fixtureBox(x,y,.28,.28,0,2.45,tint);
    fixture(circle(x,y,1.55,10),2.37,2.55,'#626963');
  }
  for(const [x,y] of model.tables){
    table(x,y);
    if(detail)for(const angle of [0,2.08,4.16])
      seat(x+2.35*Math.cos(angle),y+2.35*Math.sin(angle),angle+Math.PI);
  }
  for(const [x,y] of model.umbrellas){
    fixtureBox(x,y,.2,.2,0,6.25,tint);
    for(const [i,p] of circle(x,y,.85,7).entries()){
      const q=circle(x,y,.85,7)[(i+1)%7];
      emit([[...p,3.75],[...q,3.75],[x,y,6.9]],i%2?'#174279':'#245a9f');
    }
  }
  function slide(x,y,z,length,width,color,direction=1){
    const sections=Array.from({length:9},(_,i)=>{
      const t=i/8,h=.2+(z-.2)*(1-t)**1.8;
      return [x+direction*length*t,y+1.3*t*t,h];
    });
    for(let i=1;i<sections.length;i++){
      const [a,b]=sections.slice(i-1,i+1);
      emit([[a[0],a[1]-width/2,a[2]],[b[0],b[1]-width/2,b[2]],
        [b[0],b[1]+width/2,b[2]],[a[0],a[1]+width/2,a[2]]],color);
      for(const side of [-1,1])beam([a[0],a[1]+side*width/2],[b[0],b[1]+side*width/2],a[2]+.22,b[2]+.22,.13,color);
    }
  }
  const {slide:slidePoint,spray,ladders,hoops}=model.poolProps;
  slide(...slidePoint,2.35,6.4,2.15,'#2c88bf',-1);
  const [sx,sy]=spray;
  beam(spray,spray,0,4.7,.125,'#318b62');
  const stem=[[sx,sy,4.7],[sx+.5,sy,5.62],[sx+1.4,sy,6.15],[sx+2.55,sy,6],[sx+3.25,sy,5.15]];
  for(let i=1;i<stem.length;i++)beam(stem[i-1],stem[i],stem[i-1][2],stem[i][2],.12,'#318b62');
  fixture(circle(sx+3.25,sy,.62,10),4.85,5.19,'#d56743');
  for(const [x,y] of ladders)for(const dx of [-1,1]){
    beam([x+dx,y],[x+dx,y],.2,2.35,.09,'#b9c3be');
    beam([x+dx,y],[x+dx,y+1.4],2.32,1.2,.085,'#b9c3be');
  }
  for(const [x,y] of hoops){
    beam([x,y],[x,y],0,5.2,.13,tint);
    emit([[x,y-.9,4.15],[x,y+.9,4.15],[x,y+.9,5.4],[x,y-.9,5.4]],'#c1d4d4');
    const ring=circle(x+.65,y,.53,10);
    ring.forEach((a,i)=>beam(a,ring[(i+1)%ring.length],4.3,4.3,.055,'#a3734e'));
  }

  const {swing,towers,climber,bench}=model.playFeatures,orange='#a9653c',green='#668c56';
  const [wx,wy]=swing;
  for(const y of [wy-7,wy+.5,wy+7])fixtureBox(wx,y,.36,.36,0,7.3,orange);
  beam([wx,wy-7],[wx,wy+7],7.15,7.15,.12,'#d3ccab');
  // The belt swing at wy-3.2 is drawn by PoolLife.playground (pool-life.js), so it can swing.
  for(const [y,width,color] of [[wy+3.9,1.75,green]]){
    fixture(circle(wx,y,width,12),1.35,1.53,color);
    for(const dx of [-width*.7,width*.7])
      beam([wx+dx,y],[wx,y+dx],1.49,7.1,.035,'#726e60');
  }
  for(const [i,[x,y]] of towers.entries()){
    for(const u of [-1.8,1.8])for(const v of [-1.8,1.8])
      fixtureBox(x+u,y+v,.34,.34,0,7.2+i*.48,orange);
    fixtureBox(x,y,3.75,3.65,2.9+i*.65,3.15+i*.65,'#676d59');
    for(const dx of [-1.65,1.65])beam([x+dx,y-1.65],[x+dx,y+1.65],5.3,5.3,.09,'#d8ad73');
  }
  slide(...towers[0],3.15,6,2.15,green,-1);
  beam(towers[0],towers[1],3.12,3.76,.77,'#777c62');
  const [tx,ty]=towers[1];
  for(const x of [tx-.75,tx+.75])beam([x,ty+4.75],[x,ty+1.9],.12,3.76,.08,orange);
  for(let i=1;i<=5;i++){
    const y=ty+4.75-i*.44;
    beam([tx-.75,y],[tx+.75,y],i*.58,i*.58,.068,'#ba9a71');
  }
  const [hx,hy]=towers[0];
  for(const y of [hy-1,hy+1])beam([hx+1.7,y],[hx+6.6,y],6.6,6.6,.085,orange);
  for(let i=0;i<6;i++){
    const x=hx+1.8+i*.85;
    beam([x,hy-1],[x,hy+1],6.58,6.58,.048,'#d9bc87');
  }
  fixtureBox(...climber,.35,.35,0,6.35,orange);
  const [cx,cy]=climber;
  for(let i=0;i<8;i++){
    const h=j=>3.1+Math.sin(j*1.7)*.65;
    beam([cx-i*.85,cy],[cx-(i+1)*.85,cy],h(i),h(i+1),.07,'#77755f');
  }
  fixtureBox(...bench,1.65,5,1.05,1.35,'#353d38');
  fixtureBox(bench[0]-.73,bench[1],.25,5,1.33,2.56,'#353d38');
  for(const dy of [-1.75,1.75])fixtureBox(bench[0],bench[1]+dy,.26,.26,0,1.1,tint);
  if(detail){
    for(const [x,y] of [world(2,-18),world(34,-13),[-407,1043],[-408,1080]]){
      fixtureBox(x,y,.24,.24,0,2.05,'#484c43');
      fixtureBox(x,y,.25,.25,1.91,2.02,'#d8d7bb');
    }
    const [x,y]=signs.clubhouse;
    for(const dy of [-2.2,2.2])fixtureBox(x,y+dy,.32,.32,0,3.6,'#303733');
    emit([[x,y-2.15,1.22],[x,y+2.15,1.22],[x,y+2.15,3.25],[x,y-2.15,3.25]],'#303733');
    emit([[x-.014,y-1.85,2.73],[x-.014,y,3.37],[x-.014,y+1.85,2.73]],'#e3ddc7');
    beam([x-.018,y-1.3],[x-.018,y+1.3],2.36,2.36,.06,'#e3ddc7');
    for(const dx of [0,2.2])for(const dy of [-2,0,2])
      fixtureBox(signs.cabinet[0]+dx,signs.cabinet[1]+dy,1.05,1.1,.12,3,'#393d39');
    for(const [i,offset] of [-2,0,2].entries())
      fixtureBox(signs.utilities[0]+i*.5,signs.utilities[1]+offset,1,1,0,1.5+i*.27,'#70867a');
  }
}
