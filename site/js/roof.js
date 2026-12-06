/* Olde Highlander Explorer: roof.js. Loaded in order by index.html; classic script sharing global scope. */
/* The Social's rooftop. Positions are feet from sheet A1.4 (April 15, 2026, preliminary), read
   by eye from the drawing: allow a few feet. Heights are estimates from the elevations. The turf,
   stripes, tables, seating and games are illustrative; sheet note 31 specifies no turf. */
const roofPlanSheet='https://www.oconomowoc-wi.gov/AgendaCenter/ViewFile/Agenda/_05062026-2714#page=39';
const roofColors={membrane:'#b7b9b1',turf:'#5f9a55',turfAlt:'#69a55d',stripe:'#e8ecdf',wall:'#3d4346',
  cap:'#6a706d',door:'#9aa4a3',rail:'#2f3536',wood:'#9a7449',woodLight:'#bd986a',stage:'#6d5a45',
  canopy:'#2f3638',unit:'#aeb4b3',cushion:'#d8d2c0',red:'#c8443c',blue:'#2f67b4'};
const roofPlanLayout={
  stripes:[26,56,118,148,178,208,238],
  rails:[[[.2,1.5],[32,1.5]],[[32,1.5],[68.5,1.5]],[[102,6.5],[273.5,6.5]],[[273.5,6.5],[273.5,115]],[[273.5,115],[177,115]]],
  rooms:{block:[5,120,113.4,140],storage:[68.5,0,102,9],stairTower:[158,120,177,146],stairBox:[218,119.5,228,130]},
  barCanopy:[68,105,113.4,120],ramp:[32,1.5,68.5,7],stairs:[58,7,68.5,16],
  units:[[7,145,15.7,152],[30.6,145,40.7,152],[68.5,140,72,158],[74.5,143,81.4,153],[92.6,143,99.8,153],[132,153,142,160],[143,143,153,150]],
  tables:[],lounges:[[16,40],[16,68],[16,96],[40,54],[40,82]],games:[[256,30],[256,52],[256,74],[256,96]]
};
for(let u=116;u<=240;u+=17.5)for(const v of [24,43,62,81,100])roofPlanLayout.tables.push([u,v]);
for(const u of [77,91,105])roofPlanLayout.tables.push([u,96]);

function drawRoofPlan(){
  const plan=roofPlanLayout,box=(r,fill,edge,width=.4)=>poly(roofRect(...r),fill,edge,width);
  poly(roofDeck,roofColors.turf,'#f4edda',.5);
  for(const u of plan.stripes)box([u,6.5,u+1,115],roofColors.stripe);
  for(const [a,b] of plan.rails)line([rooftopPoint(...a),rooftopPoint(...b)],roofColors.rail,.8);
  for(const r of [plan.ramp,plan.stairs])box(r,roofColors.woodLight,roofColors.rail);
  poly(eventPlatform,roofColors.stage,'#f4edda',.5);
  for(const r of Object.values(plan.rooms))box(r,roofColors.wall,'#d9d5c6');
  box(plan.barCanopy,'#2f363888','#2f3638');
  for(const r of plan.units)box(r,roofColors.unit,'#6a706d');
  for(const [u,v] of plan.tables)box([u-1.5,v-3,u+1.5,v+3],roofColors.woodLight,'#6f5536',.3);
  for(const [u,v] of plan.lounges)box([u-4,v-4,u+4,v+4],roofColors.cushion,'#6f6a5a',.3);
  for(const [u,v] of plan.games)box([u-3,v-1,u+3,v+1],roofColors.woodLight,'#6f5536',.3);
  if(!displayPrefs.labels)return;
  const text=(value,u,v,size=9)=>label(value,...rooftopPoint(u,v),size/s,'#25372d',true);
  text('Rooftop biergarten',150,52,11);
  if(s<1.6)return;
  text('Future stage',85,20);
  text('Restrooms · storage',32,130,8);
  text('Food & drink',92,130,8);
  text('Stair & elevator',167,134,8);
}

// face and setHeight come from drawSocialFeatures; heights below are feet above the roof.
// Returns the flat finishes, which the Classic renderer paints before the fixtures.
function drawRoofDeck(face,setHeight,roof){
  const plan=roofPlanLayout;
  const at=(u,v,z=0)=>setHeight(rooftopPoint(u,v),roof+z);
  const add=(points,color)=>face(points.map(p=>at(...p)),color,'detail');
  const flatRect=(u,v,u2,v2,z,color)=>add([[u,v,z],[u2,v,z],[u2,v2,z],[u,v2,z]],color);
  const flats=[add([[0,0,.15],[281.8,0,.15],[281.8,119,.15],[4.1,119,.15]],roofColors.membrane),
    face(roofDeck.map(p=>setHeight(p,roof+.35)),roofColors.turf,'detail')];
  for(let u=11;u<273;u+=30)flats.push(flatRect(u,6.5,Math.min(u+15,273.5),115,.43,roofColors.turfAlt));
  for(const u of plan.stripes)flats.push(flatRect(u,6.5,u+1,115,.52,roofColors.stripe));
  const box=(u,v,u2,v2,bottom,top,wall,cap)=>{
    const ring=[[u,v],[u2,v],[u2,v2],[u,v2]];
    for(const [a,b] of edges(ring))add([[...a,bottom],[...b,bottom],[...b,top],[...a,top]],wall);
    flatRect(u,v,u2,v2,top,cap);
  };
  const post=(u,v,from,to,size,color)=>box(u-size,v-size,u+size,v+size,from,to,color,color);
  const bar=(a,b,z,depth,color)=>add([[...a,z],[...b,z],[...b,z+depth],[...a,z+depth]],color);
  // Guard rails: dark balusters, a cable and a wood-grain cap.
  for(const [i,[a,b]] of plan.rails.entries()){
    const height=i<2?3.5:3,count=Math.max(1,Math.round(dist(a,b)/8));
    for(let j=0;j<count;j++){
      const p=hillLerp(a,b,j/count),q=hillLerp(a,b,(j+1)/count);
      bar(p,hillLerp(a,b,(j+.06)/count),.3,height,roofColors.rail);
      bar(p,q,1.7,.12,roofColors.rail);
      bar(p,q,height+.2,.35,roofColors.wood);
    }
  }
  // Future stage: 24 in. platform, storage behind and a roof that rises toward the audience.
  const canopyZ=v=>16+(v+1.5)*10/33;
  box(68.5,9,102,29.5,.3,2.4,'#4e4132',roofColors.stage);
  const wall=(a,b,bottom=.3)=>add([[...a,bottom],[...b,bottom],[...b,canopyZ(b[1])],[...a,canopyZ(a[1])]],roofColors.wall);
  wall([68.5,0],[102,0]);wall([68.5,9],[102,9],2.4);
  wall([68.5,0],[68.5,9]);wall([68.5,16],[68.5,22]);wall([102,0],[102,22]);
  for(const u of [71,94])add([[u,9.2,2.4],[u+5.5,9.2,2.4],[u+5.5,9.2,9.4],[u,9.2,9.4]],roofColors.door);
  add([[66.5,-1.5,canopyZ(-1.5)+.4],[104,-1.5,canopyZ(-1.5)+.4],[104,31.5,canopyZ(31.5)+.4],[66.5,31.5,canopyZ(31.5)+.4]],roofColors.canopy);
  for(const u of [69,101.5])post(u,29,2.4,canopyZ(29),.3,roofColors.rail);
  // Ramp up to a landing, and four steps, on the south side of the stage.
  add([[32,1.7,.4],[60,1.7,2.4],[60,6.8,2.4],[32,6.8,.4]],roofColors.woodLight);
  box(60,1.7,68.5,7,.3,2.4,'#4e4132',roofColors.woodLight);
  for(let i=0;i<4;i++)box(58+i*2.6,7,58+(i+1)*2.6,16,.3,.8+i*.5,'#4e4132',roofColors.woodLight);
  for(const [a,b] of [[[32,6.8],[60,6.8]],[[58,16],[68.5,16]]]){
    add([[...a,3.4],[...b,5.2],[...b,5.5],[...a,3.7]],roofColors.rail);
    post(...a,.4,3.6,.12,roofColors.rail);post(...b,.4,5.4,.12,roofColors.rail);
  }
  // Rooms along the southeast side, in short sections so the Classic renderer sorts them well.
  const {block,stairTower,stairBox}=plan.rooms;
  for(let u=block[0];u<block[2]-1;u+=(block[2]-block[0])/6)box(u,block[1],u+(block[2]-block[0])/6,block[3],.2,13,roofColors.wall,roofColors.cap);
  const front=(u,u2,z,color,v=119.8)=>add([[u,v,.4],[u2,v,.4],[u2,v,z],[u,v,z]],color);
  for(const u of [8,34,49,52.5,61])front(u,u+3,7.4,roofColors.door);
  front(79,89,6.4,'#c9a15f');front(95,101,6.4,'#c9a15f');
  const [cu,cv,cu2,cv2]=plan.barCanopy;
  flatRect(cu,cv,cu2,cv2,10.4,roofColors.canopy);
  for(let i=0;i<4;i++)post(cu+1+i*(cu2-cu-2)/3,cv+1,.3,10.4,.25,roofColors.rail);
  box(...stairTower,.2,20,roofColors.wall,roofColors.cap);
  front(163,169,7.4,roofColors.door);
  box(...stairBox,.2,3.5,roofColors.wall,roofColors.cap);
  for(const r of plan.units){
    box(...r,.2,4,'#8e9493',roofColors.unit);
    flatRect(r[0]+1,r[1]+1,r[2]-1,r[3]-1,4.1,'#5c6363');
  }
  // Illustrative furnishings. They show the use, not the stated seat count.
  for(const [u,v] of plan.tables){
    box(u-1.5,v-3,u+1.5,v+3,2.7,3,'#765940',roofColors.woodLight);
    for(const d of [-3.4,2.4])box(u+d,v-3,u+d+1,v+3,1.8,2,'#685744','#a98863');
    post(u,v,.4,2.7,.35,'#4d4338');
  }
  for(const [u,v] of plan.lounges){
    box(u-4,v-4,u-2,v+4,.4,2.8,'#8b8474',roofColors.cushion);
    for(const side of [-4,2])box(u-2,v+side,u+3,v+side+2,.4,1.8,'#8b8474',roofColors.cushion);
    box(u,v-1,u+2,v+1,.4,1.4,'#5f4a35',roofColors.woodLight);
  }
  for(const [i,[u,v]] of plan.games.entries())for(const side of [-8,6]){
    add([[u+side,v-1,.5],[u+side+2.5,v-1,1.4],[u+side+2.5,v+1,1.4],[u+side,v+1,.5]],i%2?roofColors.blue:roofColors.red);
  }
  // String lights over the table area.
  for(const u of [111,155,199,248]){
    for(const v of [14,110])post(u,v,.4,12,.2,roofColors.rail);
    for(let i=0;i<8;i++){
      const v=14+i*12,sag=k=>12-1.6*Math.sin(Math.PI*k/8);
      add([[u,v,sag(i)],[u,v+12,sag(i+1)],[u,v+12,sag(i+1)+.12],[u,v,sag(i)+.12]],roofColors.rail);
      add([[u-.4,v+6,sag(i+.5)-.8],[u+.4,v+6,sag(i+.5)-.8],[u+.4,v+6,sag(i+.5)],[u-.4,v+6,sag(i+.5)]],'#f6e7ac');
    }
  }
  return flats;
}
