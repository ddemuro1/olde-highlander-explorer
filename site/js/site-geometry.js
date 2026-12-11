/* Olde Highlander Explorer: site-geometry.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
const social=G.social;
const socialHill=social.terrain;
const [hillA,hillB,hillC]=socialHill.corners;
const [hillU,hillV]=[hillB,hillC].map(p=>p.map((v,i)=>v-hillA[i]));
const hillDet=hillU[0]*hillV[1]-hillU[1]*hillV[0];

function socialGridPoint([x,y]){
  const dx=x-hillA[0],dy=y-hillA[1];
  const u=(dx*hillV[1]-dy*hillV[0])/hillDet,v=(hillU[0]*dy-hillU[1]*dx)/hillDet;
  return [u*(socialHill.nx-1),v*(socialHill.ny-1)];
}

function socialSample(x,y,heights){
  const [i,j]=socialGridPoint([x,y]);
  if(i<=0||i>=socialHill.nx-1||j<=0||j>=socialHill.ny-1)return 0;
  const a=Math.floor(i),b=Math.floor(j),fx=i-a,fy=j-b;
  return (heights[b][a]*(1-fx)+heights[b][a+1]*fx)*(1-fy)+
    (heights[b+1][a]*(1-fx)+heights[b+1][a+1]*fx)*fy;
}

function socialHeight(x,y){return socialSample(x,y,socialHill.height)}
function socialCoverage(x,y){return socialSample(x,y,socialHill.coverage)}

function socialVertex(i,j){
  const u=i/(socialHill.nx-1),v=j/(socialHill.ny-1);
  return hillA.map((base,k)=>base+u*hillU[k]+v*hillV[k]);
}

function socialTerrainTiles(stride){
  const tiles=[];
  for(let j=0;j<socialHill.ny-1;j+=stride)for(let i=0;i<socialHill.nx-1;i+=stride){
    const ii=Math.min(i+stride,socialHill.nx-1),jj=Math.min(j+stride,socialHill.ny-1);
    const corners=[[i,j],[ii,j],[ii,jj],[i,jj]], heights=corners.map(([x,y])=>socialHill.height[y][x]);
    if(Math.max(...heights)<.12)continue;
    const ring=corners.map(([x,y])=>socialVertex(x,y));
    const center=mid(ring[0],ring[2]);
    const avg=heights.reduce((a,b)=>a+b,0)/4;
    const [x,y]=center;
    const slopeX=(socialHeight(x+14,y)-socialHeight(x-14,y))/28;
    const slopeY=(socialHeight(x,y+14)-socialHeight(x,y-14))/28;
    const light=Math.max(-28,Math.min(22,38*slopeX+28*slopeY));
    // Prairie on the hill, easing into the site's lawn color toward its foot.
    const cover=Math.min(1,Math.max(0,(socialCoverage(x,y)-.05)/.6)),k=cover*cover*(3-2*cover);
    const color=prairieColor(x,y).map((v,i)=>Math.round([161,181,131][i]+(v-[161,181,131][i])*k+light*.8));
    const occludes=avg>2&&!['building','northParking','eastParking'].some(key=>inside(center,social.plan[key]));
    tiles.push({ring,center,occludes,cell:[i,j,stride],color:'rgb('+color.join(',')+')'});
  }
  return tiles;
}
const socialMeshes=[1,2,4].map(socialTerrainTiles);
// Unmown prairie, as in aerial photos: straw-colored grass with olive patches.
// light brightens sun-facing slopes where the view has no lighting of its own.
function prairieColor(x,y,light=0){
  const meadow=4*Math.sin(x*.044+y*.021)+3*Math.cos(y*.061-x*.012);
  const dry=Math.max(0,Math.min(1,.55+.32*Math.sin(x*.011+y*.007)*Math.cos(y*.013-x*.005)+.12*Math.sin(x*.031-y*.027)));
  const shade=light+meadow;
  return [128+36*dry+shade,138+18*dry+shade,94+15*dry+shade*.8].map(Math.round);
}
// The hill's grass as one smooth image, a pixel per hill grid point, fading out at its
// foot. matrix places the image in site feet (canvas transform order).
let socialPrairieCache=null;
function socialPrairie(){
  if(socialPrairieCache)return socialPrairieCache;
  const {nx,ny,coverage,height}=socialHill,canvas=document.createElement('canvas');
  canvas.width=nx;canvas.height=ny;
  const g=canvas.getContext('2d'),image=g.createImageData(nx,ny);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const [x,y]=socialVertex(i,j),k=(j*nx+i)*4;
    const t=Math.min(1,Math.max(0,(coverage[j][i]-.05)/.6))*Math.min(1,height[j][i]/.4);
    image.data.set([...prairieColor(x,y),Math.round(255*t*t*(3-2*t))],k);
  }
  g.putImageData(image,0,0);
  const su=1/(nx-1),sv=1/(ny-1);
  const matrix=[hillU[0]*su,hillU[1]*su,hillV[0]*sv,hillV[1]*sv,
    hillA[0]-.5*(hillU[0]*su+hillV[0]*sv),hillA[1]-.5*(hillU[1]*su+hillV[1]*sv)];
  const corners=[[0,0],[nx,0],[nx,ny],[0,ny]].map(([u,v])=>[matrix[0]*u+matrix[2]*v+matrix[4],matrix[1]*u+matrix[3]*v+matrix[5]]);
  return socialPrairieCache={canvas,matrix,corners};
}
// Approximate woodland distribution from the north and west aerial views.
function hillPlanting(){
  const trees=[];
  let seed=251;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const clearings=[social.activities.fence,social.plan.building,social.plan.northParking,social.plan.eastParking];
  for(let y=1260;y<1840;y+=25)for(let x=615;x<1460;x+=25){
    const px=x+random()*20,py=y+random()*20;
    const z=socialHeight(px,py);
    if(z<5||socialCoverage(px,py)<.6)continue;
    const westEdge=895+42*Math.sin(py*.012);
    const eastEdge=1185+37*Math.sin(py*.009);
    const wooded=px<westEdge||px>eastEdge||py>1690+23*Math.sin(px*.017);
    if(random()>(wooded?.81:.045))continue;
    if(dist([px,py],[819,1644])<20)continue;
    if(clearings.some(ring=>inside([px,py],ring)))continue;
    if(social.slides.some(lane=>openEdges(lane).some(([a,b])=>dist([px,py],projectSeg([px,py],a,b))<19)))continue;
    const width=16+random()*21;
    trees.push([px,py,width,width*(1.03+random()*.46),random()<.26?'spruce':'deciduous']);
  }
  return trees;
}
const socialHillTrees=hillPlanting();
const slideBlue='#237ac1';

const socialParking=social.parkingDetails;
const parkingPaint='#666f71',parkingEdge='#c4c5b5',plantBed='#72915d';
const parkingSurfaces=[social.plan.northParking,social.plan.eastParking];
// The grass bank between the two lots on C1.1 (a retaining wall on each side), painted over the lots' edges.
const socialBank=[[1138.9,1169.5],[1138.9,1106.2],[1171.7,1117.9],[1204.5,1129.6],[1237.4,1143.7],[1265.5,1160.0],[1296.0,1188.2],[1303.0,1199.9],[1274.9,1202.2],[1251.4,1190.5],[1223.3,1171.8],[1190.5,1160.1],[1150.6,1156.8]];
const siteMarkings=socialParking.markings.filter(points=>points.every(point=>
  parkingSurfaces.some(ring=>inside(point,ring))&&!socialParking.islands.some(ring=>inside(point,ring))&&!inside(point,socialBank)));
// Use the C1.1 driveway locations and tie the aprons into the
// coarser Snyder Way centerline in the neighborhood model.
const socialStreetEdges=G.community.roads.filter(road=>road.name==='Snyder Way').flatMap(road=>openEdges(road.path));
const socialEntrances=socialParking.entrances.map(start=>{
  const street=nearestOnEdges(start,socialStreetEdges).hit;
  return {path:[start,street],width:24};
});
// LSP1.2 traced at 1150 px sheet width. Three island centers register the
// planting outline to the same local feet used by both views.
const frontagePoint=([x,y])=>[702+(x-305)*.738+(y-689)*.002,803-(x-305)*.004+(y-689)*.78];
const frontageBed=[[119,365],[132,343],[174,327],[244,305],[323,273],[389,239],[452,193],[525,137],[580,104],[624,89],[653,98],[671,128],[681,169],[654,159],[629,143],[603,138],[581,145],[564,167],[537,182],[519,208],[485,222],[462,215],[445,233],[428,261],[410,289],[388,305],[348,314],[310,319],[272,314],[249,321],[213,326],[173,344],[152,368],[144,391],[125,394]].map(frontagePoint);
const frontageTrees=[[144,368,13],[166,342,9],[203,328,12],[246,313,16],[292,308,10],[337,311,11],[368,309,9],[395,297,11],[424,273,9],[444,230,15],[473,204,13],[500,210,15],[536,177,16],[559,136,13],[590,137,16],[621,140,13],[652,151,11]].map(([x,y,d],i)=>[...frontagePoint([x,y]),d,d*1.35,i%5===0?'spruce':'deciduous']);
// Rooftop positions in feet from City sheet A1.4 (April 15, 2026, preliminary):
// u runs north along the building's west edge from its south corner, v runs east.
const rooftopPoint=(u,v)=>{
  const [a,b]=social.plan.building,length=dist(a,b);
  const x=(b[0]-a[0])/length,y=(b[1]-a[1])/length;
  return [a[0]+x*u-y*v,a[1]+y*u+x*v];
};
const roofRect=(u,v,u2,v2)=>[rooftopPoint(u,v),rooftopPoint(u2,v),rooftopPoint(u2,v2),rooftopPoint(u,v2)];
// The turf finish is illustrative; sheet note 31 specifies a membrane roof with no turf.
// The mapped south wall leans about 4 ft north across the deck.
const roofDeck=[[.2,1.5],[68.5,1.5],[68.5,6.5],[273.5,6.5],[273.5,115],[176,115],[176,119.5],[4.3,119.5]]
  .map(p=>rooftopPoint(...p));
const eventPlatform=roofRect(68.5,9,102,29.5);
// Concrete pedestrian surfaces registered to the June 29 C1.1 site sheet.
const socialConcrete=[
  [[1096.49,1173.4],[1112.76,1047.2],[1122.86,1048.32],[1113.11,1167.91]],
  [[1107.73,1046],[1111.2,1013.48],[1102.48,1008.45],[1104.27,990.24],
    [1117.04,986.12],[1117.97,953.65],[1136.74,961.1],[1129.41,1040.41]],
  [[1068.32,963.63],[1067.91,933.79],[1044.29,918.64],[1042.24,901.8],
    [1079.83,915.4],[1084.82,962.04]],
  // Traced from the speckled concrete on C1.1, in the frame that fits the building outline (within about 5 ft):
  // the front plaza along the south face with its ADA stalls, the concrete patio, the walk along the north edge of the
  // west lot, and the two short walks from the service road to the building's west wall.
  [[1113.2,1205.9],[1106.1,1178.9],[1105.6,1161.3],[1115.8,1024.2],[1118.1,928.1],[1128.2,928.1],[1129.9,951.5],[1122.9,1005.4],[1138.8,1007.8],[1142.3,1033.5],[1141.7,1120.3],[1139.4,1195.3],[1134.3,1205.8]],
  [[1074.4,1024.2],[1070.8,962.1],[1082.5,960.9],[1114.2,975.0],[1115.4,1024.2]],
  [[1123.1,1291.4],[1113.2,1205.9],[1134.3,1205.8],[1136.6,1268.0],[1129.6,1293.8]],
  [[919.6,1275.1],[919.5,1237.6],[935.0,1237.6],[936.5,1275.1]],
  [[1025.5,1284.4],[1025.5,1244.6],[1041.4,1244.6],[1041.5,1284.4]]
];
const socialParkingTiles={
  entrances:communityTiles(socialEntrances),
  service:communityTiles([{path:socialParking.service,width:12}]),
  dropoff:communityTiles([{path:socialParking.dropoff,width:18}]),
  markings:communityTiles(siteMarkings.map(path=>({path,width:.55}))),
  future:communityTiles(socialParking.future.map(ring=>({path:[...ring,ring[0]],width:1.8}))),
};

function showSocialPlans(){
  const {packet,planPage,gradingPage,operationPage,outdoorPage,lightingPage,landscapePage}=social.source;
  const source=(title,page)=>'<li><a href="'+packet+'#page='+page+'" target="_blank" rel="noopener">'+title+'</a></li>';
  modal('<h2>The Social &amp; Adventure Hill</h2><p>1340 Snyder Way. The venue is on the former Olympia ski hill. The July City packet includes the overall site plan, hill contours and the proposed outdoor program.</p>'+
    '<div class="row">'+btn('showSocial','Open The Social')+btn('showSocialRoof','View rooftop in 3D')+btn('showSocialHill','Open Adventure Hill')+'</div>'+
    '<ul>'+source('Overall development plan · C1.1',planPage)+source('Hill grading plan · C2.0A',gradingPage)+
    source('Hillside activities and slide park',operationPage)+
    source('Hillside Activities Exhibit · EHA1.1 (preliminary)',outdoorPage)+source('Hillside lighting calculations',lightingPage)+source('Hillside landscape plan · LSP1.4',landscapePage)+'<li><a href="'+roofPlanSheet+'" target="_blank" rel="noopener">Rooftop floor plan · A1.4 (April 15, preliminary)</a></li>'+source('Rooftop operating plan and event-specific stage guidance',70)+source('Parking phasing and inventory',99)+source('Parking lot lighting layout',124)+
    source('Landscape plan and planting schedule · LSP1.2',133)+source('Detailed south grading · C2.2',147)+'</ul>'+
    '<p><a href="https://thesocialoconomowoc.com/" target="_blank" rel="noopener">The Social project website</a> lists the rooftop biergarten, event terrace and Adventure Hill program. Mini golf, the slides, aerial trek, net park, climbing walls, bounce pillows and family games are part of the proposal; only some are playable here.</p>'+
    '<p>July proposal: 282 on-site stalls, including 14 accessible stalls, plus 121 on-street spaces. The two outlined expansion areas account for 224 future stalls.</p>'+
    '<p class="note">LSP1.2 shows a planting strip along the road-facing north edge of the future lot. Its modeled outline follows the planting bed. A continuous raised berm and crest height there remain unverified. Lot lights and mix of open and enclosed blue slides illustrate the proposed uses. Larger-event stage placement is event-specific (packet p. 73).</p><p class="note">The driveway aprons tie into the approximate Snyder Way alignment. Parking stripes, planted islands and screening follow the July sheets. Individual plants, retaining-wall heights and materials are represented approximately. The grass knolls use proposed C2.0A contours.</p>'+
    '<p class="note"><b>Hill activities.</b> Traced from exhibit EHA1.1, a preliminary drawing (allow about 8 ft): the fence, the aerial trek bays and posts, playground, climbing pad and posts, hill climbing, toddler area, two bounce pillows, game strips, check-in and storage containers, shade tables, slide lanes with their enclosed lengths, platforms and light poles. The three “General Walking Corridor” routes (dashed bands on natural grass) are traced by eye from the same sheet, within a few feet; their width and the worn stone-dust finish (drawn so the routes read; the sheet shows natural grass) are illustrative. The path up the west side of the slide park to the two start platforms is inferred: the exhibit draws no steps or ramp, and the platforms sit about half a foot above grade. Estimated: heights and deck levels. Illustrative: colors, ropes, nets, climbing panels, play equipment, games and furnishings. The July minutes say the slide tubes will be two shades of blue and that smaller items may follow the main ones. The proposed kids’ zip line is not drawn, so it is not shown.</p><p class="note">The hill uses proposed contours up to 978 ft. Meadow colors and approximate woodland cover follow the north and west aerial views. Individual trees are illustrative. The small summit structure is illustrative. The slide ride’s obstacles, thistle tokens, arches and magic carpet are game additions. The purpose of the summit structure is unconfirmed. The Social footprint follows the city site plan. Façade and glazing use published concepts with approximate details.</p><p class="note"><b>Rooftop.</b> Placed from sheet A1.4 in the May 6, 2026 City packet, preliminary and not for construction: deck outline, guard rails, stage, ramp and stairs, restrooms, storage, food and drink room, canopy, stair tower and roof units. The sheet states about 17,906 sq ft of roof area and 1,193 people at tables and chairs; the July parking table lists 1,504 seats. Estimated: wall and canopy heights. Illustrative: the turf and its stripes, tables, seating and games. The sheet calls for a membrane roof with no turf, while the project website rendering shows turf. This view is separate from the HOA clubhouse and pool.</p>');
  $('showSocial').onclick=()=>{$('dialog').close();focusSocial(false);};
  $('showSocialRoof').onclick=()=>{$('dialog').close();layers.social=true;if(!view3D)toggle3D(true);preset3D('SocialRoof');};
  $('showSocialHill').onclick=()=>{$('dialog').close();focusSocial(true);};
}

function focusSocial(hill){
  layers.social=true;layers.roadAudit=false;
  if(view3D){preset3D(hill?'SocialHill':'Social');return;}
  if(hill){
    [cx,cy]=social.hillCenter;
    s=Math.min((W-22)/675,(H-55)/650);
  }else{
    const xs=social.plan.site.map(p=>p[0]),ys=social.plan.site.map(p=>p[1]);
    const [west,east,north,south]=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
    cx=(west+east)/2;cy=(north+south)/2;
    s=Math.min((W-35)/(east-west),(H-65)/(south-north));
  }
  fitMode=false;draw();ui();
}

// Ground finishes share the same terrain triangles and depth ordering.
const socialFinishes=new WeakMap();
function socialTileFinishes(tiles){
  if(socialFinishes.has(tiles))return socialFinishes.get(tiles);
  const layers=[
    ...hillSurfaces.map(([ring,color])=>[[ring],color]),
    [pondOutlines,'#4c7f8b','green'],
    [communityRoadTiles,streetColor,'streets'],
    [[frontageBed],'#73925a'],[socialParking.buffers,'#7e9c67'],
    [parkingSurfaces,parkingPaint],[[socialBank],'#7e9c67'],[socialParkingTiles.entrances,parkingPaint,'streets'],
    [socialParkingTiles.service,parkingPaint],[socialParkingTiles.dropoff,'#8f9390'],
    [socialParking.islands,plantBed],[socialParking.accessible,'#506f85'],
    [socialParkingTiles.markings,'#f5f2df','markings'],[socialParkingTiles.future,'#64764d'],
    [greenwayTiles,'#d9d5bc','trail'],[proposedGreenwayTiles,'#879182','trail']
  ];
  const polygons=layers.flatMap(([rings,color,visibility])=>rings.map(ring=>{
    const points=ring.map(socialGridPoint);
    const bounds=[0,1].map(k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))]);
    return {points,bounds,color,visibility};
  }));
  const result=new Map();
  for(const tile of tiles){
    if(!tile.occludes)continue;
    const [i,j,stride]=tile.cell;
    const parts=[];
    for(const {points,bounds,color,visibility} of polygons){
      if(bounds[0][1]<i||bounds[0][0]>i+stride||bounds[1][1]<j||bounds[1][0]>j+stride)continue;
      const clipped=clipGradeCell(points,i,j,stride);
      if(clipped.length>=3)parts.push({points:clipped.map(([u,v])=>socialVertex(u,v)),color,visibility});
    }
    if(parts.length)result.set(tile,parts);
  }
  socialFinishes.set(tiles,result);
  return result;
}

function drawSocialPlan(){
  const {plan}=social;
  poly(plan.site,'#9cb981','#718c60',1.1);
  for(const ring of socialParking.buffers)poly(ring,'#7e9c67');
  poly(frontageBed,'#73925a');
  for(const ring of socialParking.berms)poly(ring,'#91a66c','#7c945f',.7);
  for(const ring of parkingSurfaces)poly(ring,parkingPaint,parkingEdge,1.6);
  poly(socialBank,'#7e9c67');
  if(layers.streets)for(const {path,width} of socialEntrances)line(path,parkingPaint,width);
  line(socialParking.service,parkingPaint,12);
  line(socialParking.dropoff,'#8f9390',18);
  for(const ring of socialParking.islands)poly(ring,plantBed,parkingEdge,1.05);
  for(const ring of socialParking.accessible)poly(ring,'#506f85');
  if(s>.26)for(const mark of siteMarkings)line(mark,'#f5f2df',.45);
  for(const {path} of socialParking.walls)line(path,'#a89679',2.8);
  for(const [x,y,width] of [...socialParking.planting,...frontageTrees]){
    ctx.beginPath();ctx.arc(x,y,width/2,0,Math.PI*2);ctx.fillStyle='#597f4a';ctx.fill();
  }
  for(const ring of socialParking.future)line(ring,'#556947',1.5,[6,4],true);
  if(s>.48&&displayPrefs.labels){
    label('Roadside planting',...frontagePoint([466,210]),10/s,'#253f2a',true);
    label('East parking',...centerOf(parkingSurfaces[1]),10/s,'#f7f6eb',true);
    label('North parking · 177',...centerOf(parkingSurfaces[0]),10/s,'#f7f6eb',true);
    label('Drop-off',...socialParking.dropoff[2],10/s,'#263e33',true);
    for(const [i,ring] of socialParking.future.entries())label(i?'Future southeast · 45':'Future north · 179',...centerOf(ring),9/s,'#395237',true);
  }
  drawHillPlan();
  if(typeof drawGolfPlan==='function')drawGolfPlan();
  for(const ring of socialConcrete)poly(ring,'#cfcbbf','#9d9c8e',.3);
  poly(plan.building,'#656d69','#ece4d2',1.6);
  if(s<.25)return;
  if(s>1)drawRoofPlan();
  else if(displayPrefs.labels)label('THE SOCIAL',...centerOf(plan.building),13/s,'#fffbed');
  if(!displayPrefs.labels)return;
  drawHillLabels();
}

function drawSocialFeatures(face,terrain,buildingBase,groupRoof){
  const {plan,wallHeight}=social;
  const setHeight=(p,z)=>[...p,buildingBase+z-terrain(...p)];
  for(const {path,height,material} of socialParking.walls){
    const color={ledge:'#aa9b7c',block:'#aba59a',gravity:'#8c8a81'}[material];
    for(const [a,b] of openEdges(path))face([[...a,0],[...b,0],[...b,height],[...a,height]],color,'detail');
    // A capstone so the wall reads from above instead of as a hairline.
    for(const [a,b] of openEdges(path)){
      const length=dist(a,b)||1,nx=(b[1]-a[1])/length*.9,ny=(a[0]-b[0])/length*.9;
      face([[a[0]-nx,a[1]-ny,height],[b[0]-nx,b[1]-ny,height],[b[0]+nx,b[1]+ny,height],[a[0]+nx,a[1]+ny,height]],'#c2b9a4','detail');
    }
  }
  const roof=plan.building.map(p=>setHeight(p,wallHeight));
  const roofSurface=face(roof,'#666866','detail');
  const blend=(a,b,t)=>a.map((value,k)=>value+(b[k]-value)*t);
  const slab=(ring,bottom,top,wall,cap)=>{
    face(ring.map(p=>setHeight(p,top)),cap,'detail');
    for(const [a,b] of edges(ring)){
      face([setHeight(a,bottom),setHeight(b,bottom),setHeight(b,top),setHeight(a,top)],wall,'detail');
    }
  };
  const beam=(a,b,width,color)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    const offset=length?[dy/length*width,-dx/length*width,0]:[width,0,0];
    const edge=(p,side)=>p.map((value,k)=>value+offset[k]*side);
    face([edge(a,-1),edge(b,-1),edge(b,1),edge(a,1)],color,'detail');
  };
  for(const [i,[a,b]] of edges(plan.building).entries()){
    const length=dist(a,b);
    const normal=[(b[1]-a[1])/length,(a[0]-b[0])/length];
    const point=(t,offset)=>blend(a,b,t).map((value,k)=>value+normal[k]*offset);
    const wall=(start,end,bottom,top,color)=>{
      face([setHeight(point(start,0),bottom),setHeight(point(end,0),bottom),
        setHeight(point(end,0),top),setHeight(point(start,0),top)],color,'detail');
    };
    function reflectivePane(start,end,bottom,top,tint){
      face([setHeight(point(start,.035),bottom),setHeight(point(end,.035),bottom),
        setHeight(point(end,.035),top),setHeight(point(start,.035),top)],tint,'detail').material='glass';
    }
    const charcoal=i%2?'#4f5354':'#414647';
    const feature=i===4;
    const bays=length>45?Math.round(length/(feature?11:19)):1;
    for(let bay=0;bay<bays;bay++){
      const start=bay/bays,end=(bay+1)/bays;
      const left=start+.07/bays,right=end-.07/bays;
      const lower=point(start,0),upper=point(end,0);
      face([[...lower,-1.5],[...upper,-1.5],setHeight(upper,1),setHeight(lower,1)],charcoal,'detail');
      wall(start,end,1,feature?13:15,charcoal);
      wall(start,end,feature?32:26,wallHeight,charcoal);
      const glass=bays>1&&(feature||bay%3===1);
      const sill=feature?13:15,head=feature?32:26;
      wall(start,left,sill,head,charcoal);
      wall(right,end,sill,head,charcoal);
      const glazing=glass?(bay%2?'#5e777b':'#80969c'):charcoal;
      if(feature){
        wall(left,right,sill,22,glazing);
        if(buildingGPU&&routeLook.detail)reflectivePane(left,right,sill,22,glazing);
        wall(left,right,22,22.55,'#394445');
        wall(left,right,22.55,head,glazing);
        if(buildingGPU&&routeLook.detail)reflectivePane(left,right,22.55,head,glazing);
      }else{
        wall(left,right,sill,head,glazing);
        if(glass&&buildingGPU&&routeLook.detail)reflectivePane(left,right,sill,head,glazing);
      }
    }
    if(feature){
      const glazingBand=(bottom,top,offset,color)=>{
        face([setHeight(point(.055,offset),bottom),setHeight(point(.945,offset),bottom),
          setHeight(point(.945,offset),top),setHeight(point(.055,offset),top)],color,'detail');
      };
      glazingBand(32.1,33.55,.65,'#cdd1cb');
      glazingBand(10.8,11.35,.54,'#cdd1cb');
      for(let j=1;j<bays;j++){
        const t=j/bays,h=.11/length;
        face([setHeight(point(t-h,.43),13),setHeight(point(t+h,.43),13),
          setHeight(point(t+h,.43),32),setHeight(point(t-h,.43),32)],'#283539','detail');
      }
      const terraceRing=[point(.065,0),point(.94,0),point(.94,6),point(.065,6)];
      slab(terraceRing,11.6,13,'#e6e5db','#7b7b72');
      const entry=[point(.36,0),point(.88,0),point(.88,13),point(.36,13)];
      slab(entry,7.8,9,'#e5e5dd','#343e46');
      for(let j=0;j<4;j++){
        const t=.37+j*.118;
        const bottom=[...point(t,12),0];
        for(const direction of [-1,1])beam(bottom,setHeight(point(t+direction*.047,12),7.8),.39,'#e8e7df');
      }
      const fascia=[point(.36,0),point(.94,0),point(.94,3),point(.36,3)];
      slab(fascia,15,22,'#346e83','#dadfdc');
    }
  }
  const roofLayers=drawRoofDeck(face,setHeight,wallHeight);
  // Keep the roof and its fixtures together in the scene depth order. A
  // single roof centroid otherwise paints over fixtures on its far half.
  groupRoof(roofSurface,...roofLayers);
  for(const [x,y] of socialLamps){
    beam([x,y,0],[x,y,15],.28,'#454d4c');
    face([[x-.7,y-.6,15],[x+2.7,y-.6,15],[x+2.7,y+.8,15],[x-.7,y+.8,15]],'#434a49','detail');
  }
  drawHillSlides(face,terrain);
  if(typeof drawGolfCourse==='function')drawGolfCourse(face);
  drawHillFeatures(face,terrain,buildingBase+wallHeight);
  const summit=[[812,1638],[826,1638],[826,1650],[812,1650]];
  const summitRoof=Math.max(...summit.map(p=>terrain(...p)))+7;
  const summitTop=summit.map(p=>[...p,summitRoof-terrain(...p)]);
  face(summitTop,'#606663','detail');
  for(const [i,[a,b]] of edges(summit).entries()){
    face([[...a,0],[...b,0],summitTop[(i+1)%summit.length],summitTop[i]],'#a5aaa0','detail');
  }

}

const elevationGrid=G.elevation;
const elevationModes=['Proposed where mapped','USGS bare-earth baseline'];
let elevationMode=elevationModes[0];
const gradeSources=['USGS bare earth','Transition between sources','Phase 4 proposed','Alasdair block proposed','The Social proposed'];


// Each lot's plane is fitted once to the ground under it, with its slope capped at 3 percent (pavement drains but does not
// look like a hillside); the grade blends back into the surrounding ground over 16 ft outside the curb line.
const socialLotFit={busy:false,lots:null};
function socialLotAt(x,y){
  if(!socialLotFit.lots){
    socialLotFit.busy=true;
    socialLotFit.lots=parkingSurfaces.map(ring=>{
      const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
      const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
      let n=0,sx=0,sy=0,sz=0;const pts=[];
      for(let px=box[0];px<=box[2];px+=6)for(let py=box[1];py<=box[3];py+=6){
        if(!inside([px,py],ring))continue;
        const z=elevationAt(px,py);if(!Number.isFinite(z))continue;
        pts.push([px,py,z]);n++;sx+=px;sy+=py;sz+=z;
      }
      if(n<8)return null;
      const mx=sx/n,my=sy/n,mz=sz/n;
      let a=0,b=0,c=0,d=0,e=0;
      for(const [px,py,z] of pts){const dx=px-mx,dy=py-my,dz=z-mz;a+=dx*dx;b+=dx*dy;c+=dy*dy;d+=dx*dz;e+=dy*dz;}
      const det=a*c-b*b||1;
      let gx=(d*c-e*b)/det,gy=(e*a-d*b)/det;
      const g=Math.hypot(gx,gy);if(g>.03){gx*=.03/g;gy*=.03/g;}
      return {ring,box:[box[0]-16,box[1]-16,box[2]+16,box[3]+16],mx,my,mz,gx,gy};
    }).filter(Boolean);
    socialLotFit.busy=false;
  }
  for(const lot of socialLotFit.lots){
    const [x0,y0,x1,y1]=lot.box;
    if(x<x0||x>x1||y<y0||y>y1)continue;
    let weight=1;
    if(!inside([x,y],lot.ring)){
      let best=Infinity;
      for(const [a,b] of edges(lot.ring))best=Math.min(best,dist([x,y],projectSeg([x,y],a,b)));
      const t=Math.max(0,1-best/16);weight=t*t*(3-2*t);
    }
    if(weight>0)return {weight,z:lot.mz+lot.gx*(x-lot.mx)+lot.gy*(y-lot.my)};
  }
  return null;
}

function elevationAt(x,y,result){
  const {origin,step,nx,ny,existing,delta,weight}=elevationGrid;
  const u=(x-origin[0])/step, v=(y-origin[1])/step;
  if(u<0||v<0||u>=nx-1||v>=ny-1)return NaN;
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  const k=j*nx+i;
  const sample=values=>((1-a)*values[k]+a*values[k+1])*(1-b)+
    ((1-a)*values[k+nx]+a*values[k+nx+1])*b;
  let grade=800+sample(existing)/10, source=0;
  if(elevationMode===elevationModes[0]){
    grade+=sample(delta)/10;
    if(result){
      const phase=sample(weight);
      source=phase>=90?2:phase>1?1:0;
    }
    grade=alasdairSurface(x,y,grade,result);
    if(result?.localWeight>0)source=result.localWeight>=.99?3:1;
    const pad=padCoverage(x,y,grade);
    if(pad){
      grade+=pad.rise;
      if(result)source=pad.weight>.99?2:Math.max(source,1);
    }
    const hill=socialCoverage(x,y);
    if(hill){
      grade=grade*(1-hill)+social.source.baseline*hill+socialHeight(x,y);
      source=hill>.975?4:1;
    }
    // The two lots are graded to a plane (C1.1/C2.2 show terraced pavement), not draped over the old slope.
    if(!socialLotFit.busy){
      const lot=socialLotAt(x,y);
      if(lot&&lot.weight>0){grade=grade*(1-lot.weight)+lot.z*lot.weight;source=Math.max(source,lot.weight>.99?4:1);}
    }
  }
  if(result)result.source=gradeSources[source];
  return grade;
}

// A finer grid built from the actual contour lines, X marks and FG pads.
function alasdairSurface(x,y,baseline,result){
  const {origin,step,nx,ny,samples}=G.alasdairGrade;
  const u=(x-origin[0])/step,v=(y-origin[1])/step;
  if(u<=0||v<=0||u>=nx-1||v>=ny-1)return baseline;
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*nx+i;
  const p=samples[k],q=samples[k+1],r=samples[k+nx],s=samples[k+nx+1];
  const defined=(1-a)*(1-b)*(p>=0)+a*(1-b)*(q>=0)+(1-a)*b*(r>=0)+a*b*(s>=0);
  if(!defined)return baseline;
  const grade=890+((1-a)*(1-b)*Math.max(0,p)+a*(1-b)*Math.max(0,q)+
    (1-a)*b*Math.max(0,r)+a*b*Math.max(0,s))/(100*defined);
  const edge=Math.min(u,v,nx-1-u,ny-1-v)*step;
  const t=Math.min(1,edge/18)*defined;
  const weight=t*t*(3-2*t);
  if(result)result.localWeight=weight;
  return baseline*(1-weight)+grade*weight;
}

function neighborhoodTerrain(x,y){
  const z=elevationAt(x,y);
  if(Number.isFinite(z))return z-gradeDatum;
  const {origin,step,nx,ny}=elevationGrid;
  return elevationAt(Math.max(origin[0],Math.min(x,origin[0]+step*(nx-1)-.01)),
    Math.max(origin[1],Math.min(y,origin[1]+step*(ny-1)-.01)))-gradeDatum;
}

function elevationReading(point){
  const result={};
  const grade=elevationAt(...point,result);
  const display=Number.isFinite(grade)?grade.toFixed(result.source===gradeSources[3]?1:0)+' ft':'';
  return {grade,display,text:display?display+' · '+result.source:'Outside elevation coverage'};
}

function elevationMessage(points){
  if(!points.length)return 'Tap a point to read ground elevation.';
  const [a,b]=points.map(elevationReading);
  if(!b)return 'A · '+a.text;
  const length=dist(...points),rise=b.grade-a.grade;
  const label='A · '+a.text+'  |  B · '+b.text;
  if(!Number.isFinite(rise)||length<.01)return label;
  const signed=(n,digits)=>(Number(n.toFixed(digits))>0?'+':'')+Number(n.toFixed(digits));
  return label+'  |  '+signed(rise,1)+' ft change over '+fmt(length)+' · '+signed(rise/length*100,1)+'% average grade';
}

function drawElevationMarks(){
  const pins=draft.map((p,i)=>[p,elevationReading(p),i?'B':'A']);
  line(draft,'#365e76',2/s,[5/s,4/s]);
  for(const [point,value,name] of pins){
    ctx.beginPath();
    ctx.arc(...point,5/s,0,2*Math.PI);
    ctx.fillStyle='#365e76';
    ctx.fill();
    label(name+' · '+(value.display||'Outside coverage'),
      point[0],point[1]-12/s,12/s,'#264f70',true);
  }
}

let elevationPatchKey,elevationPatches=[];
function drawElevationGround(projectGround,worldToCamera,preview){
  const {origin,step,nx,ny}=elevationGrid;
  const radius=camera.distance*1.65+120;
  const stride=Math.max(1,Math.ceil(2*radius/(step*(preview?40:72))));
  const tile=step*stride;
  const start=origin.map((v,i)=>Math.max(0,Math.floor((([camera.x,camera.y][i]-radius)-v)/tile))*stride);
  const end=origin.map((v,i)=>Math.min([nx-1,ny-1][i],Math.ceil((([camera.x,camera.y][i]+radius)-v)/tile)*stride));
  const key=[elevationMode,stride,...start,...end].join('/');
  if(elevationPatchKey!==key){
    elevationPatchKey=key;
    elevationPatches=[];
    for(let j=start[1];j<end[1];j+=stride)for(let i=start[0];i<end[0];i+=stride){
      const x=origin[0]+i*step,y=origin[1]+j*step;
      const u=Math.min(origin[0]+end[0]*step,x+tile),v=Math.min(origin[1]+end[1]*step,y+tile);
      const center=[(x+u)/2,(y+v)/2,0];
      const slope=(neighborhoodTerrain(u,y)-neighborhoodTerrain(x,v))/Math.hypot(u-x,v-y);
      const shade=Math.round(Math.max(-9,Math.min(7,slope*36)));
      const meadow=Math.round(2*Math.sin(center[0]*.003+center[1]*.004)+Math.cos(center[1]*.006));
      const color='rgb('+[163+shade+meadow,177+shade+meadow,139+shade+Math.round(meadow*.6)].join(',')+')';
      elevationPatches.push({center,ring:[[x,y],[u,y],[u,v],[x,v]],color});
    }
  }
  const visible=[];
  for(const {center,ring,color} of elevationPatches){
    const screen=projectGround(ring);
    if(screen)visible.push({depth:worldToCamera(center)[2],screen,color});
  }
  visible.sort((a,b)=>b.depth-a.depth);
  for(const {screen,color} of visible)poly(screen,color,color,.7);
}

// Building pads take the finished yard grades printed on the grading sheets, and
// ease back into the mapped surface over the surrounding yard. The Lot 251 site
// and its two neighbors on each side already come from the finer Alasdair grid.
const padReach=22,padCell=64;
let padIndex;
function buildPadIndex(){
  padIndex=new Map();
  for(const pad of G.neighborhood.phasePads){
    const lot=pad.lots[0],held=G.alasdairGrade.pads[lot];
    const finish=G.neighborhood.padGrades[lot];
    if(finish===undefined&&!held)continue;
    const xs=pad.outline.map(p=>p[0]),ys=pad.outline.map(p=>p[1]);
    for(let i=Math.floor((Math.min(...xs)-padReach)/padCell);i<=Math.floor((Math.max(...xs)+padReach)/padCell);i++)
      for(let j=Math.floor((Math.min(...ys)-padReach)/padCell);j<=Math.floor((Math.max(...ys)+padReach)/padCell);j++){
        const key=i+','+j;
        if(!padIndex.has(key))padIndex.set(key,[]);
        padIndex.get(key).push({outline:pad.outline,finish});
      }
  }
}
function padDistance(x,y,ring){
  let within=false,best=Infinity;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,ay]=ring[j],[bx,by]=ring[i];
    if((ay>y)!==(by>y)&&x<ax+(y-ay)*(bx-ax)/(by-ay))within=!within;
    const ux=bx-ax,uy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*ux+(y-ay)*uy)/(ux*ux+uy*uy||1)));
    best=Math.min(best,Math.hypot(x-ax-t*ux,y-ay-t*uy));
  }
  return within?0:best;
}
function padCoverage(x,y,grade){
  if(!padIndex)buildPadIndex();
  const near=padIndex.get(Math.floor(x/padCell)+','+Math.floor(y/padCell));
  if(!near)return null;
  let weight=0,total=0,rise=0;
  for(const {outline,finish} of near){
    const gap=padDistance(x,y,outline);
    if(gap>=padReach)continue;
    const t=1-gap/padReach,w=t*t*(3-2*t),share=w/(gap*gap+1e-4);
    weight=Math.max(weight,w);total+=share;
    // A pad without a sheet grade here holds the surface as it is.
    rise+=share*(finish===undefined?0:finish-grade);
  }
  return total?{rise:rise/total*weight,weight}:null;
}
function elevationControls(){
  return '<label>Elevation surface<select data-elevation-surface>'+opt(elevationModes,elevationMode)+'</select></label>'+
    '<p class="note">Proposed grading covers the Lot 251 block, other mapped parts of Phase 4 and The Social. USGS bare earth fills gaps. Transition zones blend sources. Elevations are for planning.</p>';
}

function alasdairGradeNotes(){
  const rows=Object.entries(G.alasdairGrade.pads).reverse().map(([lot,pad])=>
    '<tr><th scope="row">'+lot+'</th><td>'+pad.finish.toFixed(2)+' ft</td></tr>').join('');
  return '<details><summary>Alasdair Drive plan grades</summary><p class="note">Proposed building-pad finish grades, ordered west to east. Source is TRIO sheet C1.02M.</p>'+
    '<table><thead><tr><th>Lot</th><th>Finish grade</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<p class="note">Front lot-line grades drop from 898.0 ft at the west side of Lot 252 to 897.1 ft between Lots 252 and 251, and 895.8 ft between Lots 251 and 250. The street surface follows the plotted contours.</p></details>';
}

// Round traced bends locally so paths stay near the source and landings stay fixed.
function smoothWalkLine(points, radius, anchors=new Set()){
  const closed=dist(points[0],points.at(-1))<1e-6;
  const path=closed?points.slice(0,-1):points;
  const lerp=(a,b,t)=>a.map((value,i)=>value+(b[i]-value)*t);
  const rounded=path.flatMap((b,i)=>{
    if((!closed&&(i===0||i===path.length-1))||anchors.has(b.join(',')))return [b];
    const a=path[(i+path.length-1)%path.length], c=path[(i+1)%path.length];
    const before=dist(a,b), after=dist(b,c);
    if(before<.01||after<.01)return [b];
    const straight=((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(before*after);
    if(straight>.998)return [b];
    const cut=Math.min(radius,before*.28,after*.28);
    const start=lerp(b,a,cut/before), end=lerp(b,c,cut/after);
    return Array.from({length:5},(_,j)=>{
      const t=j/4;
      return lerp(lerp(start,b,t),lerp(b,end,t),t);
    });
  });
  return closed?[...rounded,rounded[0]]:rounded;
}

// Both views use the curves traced from the proposed grading sheets.
const neighborhood=G.neighborhood;
const community=G.community;
parkwayRefine(community);
const pondOutlines=community.water.filter(({name})=>name!=='Stormwater basin').map(({outline})=>outline);
// Olde Highlander Drive edges traced from TRIO sheets C1.00M and C1.02M.
const highlanderWalkEdges={"westNorth":[[[-151.8666,505.81],[-153.87,506.17],[-158.62,507.11],[-163.36,508.11],[-168.09,509.19],[-172.8,510.33],[-177.49,511.55],[-182.17,512.84],[-186.82,514.19],[-191.46,515.62],[-196.08,517.12],[-200.68,518.69],[-205.26,520.33],[-209.81,522.03],[-214.35,523.81],[-218.89,525.67],[-223.4,527.6],[-227.87,529.59],[-232.31,531.65],[-236.71,533.77],[-241.07,535.95],[-245.39,538.2],[-249.67,540.51],[-253.91,542.88],[-258.12,545.31],[-262.28,547.8],[-266.4,550.35],[-270.48,552.96],[-274.51,555.63],[-278.51,558.36],[-282.46,561.15],[-286.36,563.99],[-290.22,566.89],[-294.04,569.84],[-297.8,572.85],[-301.53,575.92],[-305.2,579.04],[-308.83,582.21],[-312.4,585.43],[-315.93,588.71],[-319.41,592.04],[-322.84,595.42],[-326.22,598.85],[-329.55,602.33],[-332.83,605.86],[-336.05,609.44],[-339.22,613.07],[-342.34,616.75],[-345.4,620.47],[-348.41,624.24],[-351.36,628.06],[-354.26,631.92],[-357.1,635.82],[-359.89,639.77],[-362.61,643.77],[-365.28,647.8],[-367.89,651.88],[-370.44,656.0],[-372.93,660.17],[-375.36,664.37],[-377.73,668.61],[-380.04,672.9],[-382.28,677.22],[-384.46,681.58],[-386.58,685.98],[-388.64,690.42],[-390.63,694.89],[-392.55,699.4],[-394.41,703.95],[-416.93,760.58],[-394.27,703.91],[-417.18,760.36],[-418.99,764.9],[-420.77,769.44],[-422.53,774.0],[-424.26,778.57],[-425.97,783.14],[-427.66,787.72],[-429.33,792.31],[-430.97,796.91],[-432.59,801.51],[-434.19,806.13],[-435.76,810.75],[-437.31,815.38],[-438.84,820.02],[-440.34,824.67],[-441.83,829.32],[-443.28,833.98],[-444.7,838.6],[-446.1,843.23],[-447.47,847.86],[-448.82,852.5],[-450.15,857.15],[-451.45,861.8],[-452.73,866.46],[-453.99,871.12],[-455.23,875.79],[-456.44,880.47],[-457.63,885.15],[-458.79,889.84],[-459.93,894.54],[-461.05,899.24],[-462.15,903.94],[-463.22,908.65],[-464.26,913.37],[-465.29,918.09],[-466.29,922.82],[-467.27,927.55],[-468.22,932.28],[-469.15,937.03],[-470.06,941.77],[-470.95,946.52],[-471.81,951.28],[-472.93,959.24],[-480.27,1011.91],[-484.93,1064.58],[-486.93,1117.24],[-485.6,1170.58],[-468.27,1517.24]],[[-151.8666,500.39],[-154.85,500.93],[-159.69,501.88],[-164.5,502.9],[-169.31,504.0],[-174.1,505.16],[-178.87,506.4],[-183.62,507.7],[-188.36,509.08],[-193.07,510.54],[-197.77,512.06],[-202.44,513.65],[-207.09,515.32],[-211.72,517.05],[-216.33,518.86],[-220.87,520.72],[-225.37,522.64],[-229.83,524.62],[-234.26,526.67],[-238.65,528.78],[-243.01,530.96],[-247.33,533.19],[-251.61,535.49],[-255.85,537.84],[-260.05,540.26],[-264.21,542.73],[-268.33,545.27],[-272.41,547.86],[-276.45,550.51],[-280.45,553.22],[-284.4,555.98],[-288.31,558.8],[-292.18,561.68],[-296.0,564.61],[-299.78,567.59],[-303.51,570.63],[-307.19,573.72],[-310.83,576.87],[-314.42,580.06],[-317.97,583.31],[-321.46,586.61],[-324.91,589.96],[-328.31,593.36],[-331.66,596.81],[-334.95,600.3],[-338.2,603.85],[-341.4,607.44],[-344.54,611.08],[-347.63,614.77],[-350.66,618.5],[-353.65,622.28],[-356.58,626.1],[-359.45,629.97],[-362.27,633.88],[-365.03,637.84],[-367.74,641.83],[-370.38,645.87],[-372.98,649.95],[-375.51,654.07],[-377.98,658.24],[-380.4,662.44],[-382.75,666.68],[-385.05,670.96],[-387.28,675.28],[-389.45,679.64],[-391.56,684.03],[-393.61,688.46],[-395.59,692.93],[-397.51,697.43],[-399.36,701.96],[-421.6,758.58],[-398.93,701.91],[-421.6,758.58],[-435.6,795.24],[-447.6,832.58],[-448.38,832.4],[-449.84,837.17],[-451.28,841.94],[-452.69,846.71],[-454.08,851.5],[-455.45,856.29],[-456.79,861.09],[-458.11,865.89],[-459.4,870.7],[-460.67,875.52],[-461.91,880.34],[-463.13,885.17],[-464.32,890.01],[-465.49,894.85],[-466.64,899.7],[-467.76,904.55],[-468.85,909.41],[-469.92,914.28],[-470.97,919.15],[-471.99,924.02],[-472.99,928.9],[-473.96,933.79],[-474.9,938.68],[-475.83,943.58],[-476.72,948.48],[-477.59,953.38],[-478.44,958.3],[-478.27,958.58],[-485.6,1011.24],[-490.27,1063.91],[-491.6,1117.24],[-490.27,1170.58],[-473.6,1517.24]]],"westSouth":[[[-151.8666,554.75],[-154.82,555.39],[-159.53,556.5],[-164.23,557.69],[-168.91,558.97],[-173.56,560.33],[-178.2,561.77],[-182.81,563.3],[-187.4,564.91],[-191.96,566.59],[-196.49,568.36],[-201.03,570.23],[-205.53,572.18],[-209.98,574.2],[-214.4,576.29],[-218.76,578.46],[-223.09,580.7],[-227.36,583.02],[-231.59,585.41],[-235.78,587.87],[-239.91,590.4],[-244.0,593.0],[-248.03,595.67],[-252.02,598.41],[-255.95,601.21],[-259.83,604.08],[-263.66,607.02],[-267.43,610.02],[-271.15,613.09],[-274.81,616.22],[-278.42,619.41],[-281.97,622.67],[-285.46,625.98],[-288.9,629.36],[-292.27,632.79],[-295.58,636.28],[-298.84,639.84],[-302.03,643.44],[-305.16,647.11],[-308.22,650.83],[-311.22,654.6],[-314.16,658.43],[-317.03,662.31],[-319.83,666.25],[-322.57,670.23],[-325.24,674.27],[-327.83,678.36],[-330.36,682.49],[-332.82,686.68],[-335.21,690.91],[-337.52,695.18],[-339.76,699.51],[-341.93,703.88],[-344.03,708.29],[-346.04,712.75],[-347.99,717.25],[-349.85,721.79],[-349.6,721.91],[-372.27,778.58],[-372.62,778.2],[-374.45,782.8],[-376.25,787.4],[-378.03,792.02],[-379.78,796.64],[-381.51,801.28],[-383.21,805.92],[-384.89,810.58],[-386.54,815.24],[-388.17,819.91],[-389.77,824.59],[-391.35,829.27],[-392.9,833.97],[-394.43,838.67],[-395.93,843.39],[-397.41,848.11],[-396.93,847.91],[-412.27,903.24],[-424.27,959.91],[-425.6,967.24],[-432.93,1017.24],[-436.93,1067.24],[-438.93,1117.91],[-437.6,1167.91],[-420.27,1517.24]],[[-151.8666,559.52],[-153.79,559.94],[-158.42,561.03],[-163.04,562.2],[-167.64,563.46],[-172.22,564.8],[-176.77,566.22],[-181.31,567.72],[-185.81,569.3],[-190.3,570.96],[-194.75,572.7],[-199.22,574.53],[-203.64,576.44],[-208.02,578.43],[-212.36,580.49],[-216.65,582.62],[-220.9,584.83],[-225.11,587.1],[-229.26,589.45],[-233.38,591.87],[-237.44,594.36],[-241.46,596.91],[-245.42,599.54],[-249.34,602.23],[-253.21,604.99],[-257.02,607.81],[-260.78,610.7],[-264.49,613.65],[-268.15,616.66],[-271.75,619.74],[-275.3,622.88],[-278.79,626.08],[-282.22,629.34],[-285.6,632.66],[-288.91,636.03],[-292.17,639.47],[-295.37,642.96],[-298.51,646.51],[-301.58,650.11],[-304.59,653.76],[-307.54,657.48],[-310.43,661.24],[-313.25,665.06],[-316.01,668.92],[-318.7,672.84],[-321.32,676.81],[-323.87,680.83],[-326.36,684.89],[-328.78,689.0],[-331.12,693.16],[-333.4,697.37],[-335.6,701.62],[-337.73,705.91],[-339.79,710.25],[-341.78,714.63],[-343.69,719.06],[-345.52,723.52],[-344.93,723.91],[-367.6,779.91],[-368.29,779.93],[-370.11,784.51],[-371.9,789.09],[-373.67,793.68],[-375.41,798.29],[-377.13,802.9],[-378.82,807.52],[-380.49,812.15],[-382.14,816.78],[-383.76,821.43],[-385.35,826.09],[-386.92,830.75],[-388.47,835.42],[-389.99,840.1],[-391.48,844.79],[-392.95,849.49],[-393.93,852.65],[-394.89,855.82],[-395.84,858.99],[-396.78,862.17],[-398.99,869.8],[-400.32,874.51],[-401.63,879.23],[-402.91,883.95],[-404.16,888.68],[-405.39,893.42],[-406.59,898.16],[-407.77,902.91],[-408.92,907.67],[-410.05,912.43],[-411.15,917.2],[-412.23,921.97],[-413.28,926.75],[-414.31,931.53],[-415.31,936.32],[-416.28,941.12],[-417.23,945.92],[-418.15,950.73],[-419.05,955.54],[-419.93,960.35],[-421.3,968.27],[-422.1,973.06],[-422.88,977.86],[-423.63,982.67],[-424.35,987.47],[-425.05,992.28],[-425.72,997.1],[-426.37,1001.91],[-426.99,1006.73],[-427.59,1011.56],[-428.16,1016.38],[-428.71,1021.21],[-429.23,1026.04],[-429.72,1030.88],[-430.19,1035.71],[-430.64,1040.55],[-431.05,1045.39],[-431.45,1050.24],[-431.81,1055.08],[-432.16,1059.93],[-432.47,1064.78],[-432.76,1069.63],[-433.03,1074.49],[-433.27,1079.34],[-433.48,1084.2],[-433.67,1089.14],[-433.83,1094.04],[-433.97,1098.95],[-434.08,1103.85],[-434.17,1108.76],[-434.23,1113.66],[-434.26,1118.57],[-434.27,1123.48],[-434.25,1128.38],[-434.2,1133.29],[-434.13,1138.19],[-434.03,1143.1],[-433.91,1148.0],[-433.76,1152.91],[-433.58,1157.81],[-433.38,1162.71],[-433.15,1167.61],[-432.93,1167.91],[-415.6,1517.24]]],"eastNorth":[[[403.6,512.13],[428.4,512.4],[452.93,511.33],[477.73,509.2],[502.27,506.0],[526.53,502.0],[550.8,496.67],[574.53,490.53],[598.27,483.07],[621.47,474.8],[644.4,465.73],[667.07,455.33],[688.93,444.13],[710.53,432.13],[731.6,419.07],[752.13,405.2],[771.87,390.27],[791.07,374.53],[809.47,358.27],[827.07,340.93],[844.13,323.07],[860.4,304.4],[860.01,304.16],[863.12,300.58],[866.38,297.16],[869.77,293.88],[873.3,290.77],[876.96,287.81],[880.74,285.02],[884.63,282.39],[888.64,279.94],[892.75,277.66],[896.96,275.56],[901.26,273.64],[905.65,271.91],[910.13,270.37],[914.68,269.02]],[[403.6,507.33],[424.4,507.33],[445.2,506.8],[453.2,506.27],[477.47,504.13],[501.73,501.2],[526.0,496.93],[549.73,491.87],[573.47,485.47],[596.93,478.27],[620.13,470.27],[642.8,460.93],[664.93,450.8],[686.8,439.6],[708.13,427.6],[728.93,414.8],[749.2,400.93],[768.93,386.27],[787.87,370.8],[806.0,354.53],[823.6,337.47],[840.4,319.6],[856.4,301.2],[864.4,292.67],[872.93,284.93],[882.27,278.27],[892.13,272.67],[902.8,267.87],[913.73,264.4]]],"eastSouth":[[[-151.87,554.8],[-150.8,554.53],[-135.07,551.6],[-119.33,549.73],[-103.33,548.67],[-87.33,548.67],[227.33,556.13],[232.4,556.13],[273.47,557.2],[278.53,557.2],[402.53,560.13],[428.67,560.4],[455.07,559.33],[481.47,557.2],[507.6,553.73],[533.47,549.47],[559.33,544.13],[584.67,537.47],[610.0,530.0],[634.8,521.2],[659.33,511.6],[683.33,500.67],[707.07,488.93],[730.0,476.4],[752.67,462.53],[774.53,447.87],[795.87,432.4],[816.4,416.13],[836.13,398.8]],[[-151.87,559.87],[-142.0,557.73],[-123.87,555.33],[-105.73,553.73],[-87.33,553.73],[402.27,565.2],[427.33,565.2],[452.67,564.4],[460.4,563.87],[486.53,561.47],[512.67,558.0],[538.53,553.47],[564.13,547.87],[589.47,541.47],[614.53,533.73],[639.33,524.93],[663.6,515.07],[687.6,504.4],[711.07,492.67],[734.0,479.87],[756.4,466.27],[778.0,451.6],[799.33,436.13],[819.87,419.6],[839.6,402.53]]],"eastLanding":[[[910.27,354.53],[898.53,358.0],[887.33,362.53],[876.4,368.13],[866.0,374.27],[856.13,381.47],[846.8,389.2]],[[911.6,359.33],[900.4,362.8],[889.47,367.33],[878.8,372.4],[868.67,378.53],[859.07,385.47],[850.0,392.93]]]};
const oldeHighlanderRoad=community.roads.find(road=>road.name==='Olde Highlander Drive');
const {westNorth,westSouth,eastNorth,eastSouth,eastLanding}=highlanderWalkEdges;
westNorth[0][0]=neighborhood.sidewalks[1][0].at(-1);
westNorth[1][0]=neighborhood.sidewalks[1][1].at(-1);
eastNorth[0][0]=neighborhood.sidewalks[0][1].at(-1);
eastNorth[1][0]=neighborhood.sidewalks[0][0].at(-1);

function sidewalkAtY(path,y){
  for(const [a,b] of openEdges(path)){
    if(a[1]!==b[1]&&y>=Math.min(a[1],b[1])&&y<=Math.max(a[1],b[1]))
      return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);
  }
}
const modeledHighlanderTail=oldeHighlanderRoad.path.filter(([,y])=>y>1517.24);
const highlanderDetailCenter=Array.from({length:65},(_,i)=>{
  const y=556+(1517.24-556)*i/64;
  return [[...westNorth,...westSouth].reduce((x,path)=>x+sidewalkAtY(path,y)/4,0),y];
}).filter(([x])=>Number.isFinite(x));
// The detail sheet supersedes the coarser T1 centerline in this interval.
oldeHighlanderRoad.path=[oldeHighlanderRoad.path[0],...highlanderDetailCenter,...modeledHighlanderTail];
const highlanderTail=[highlanderDetailCenter.at(-1),...modeledHighlanderTail];
function highlanderTailEdge(anchor,offset){
  return [anchor,...highlanderTail.slice(1).map((p,i)=>{
    const a=highlanderTail[i],b=highlanderTail[i+2]||p;
    const length=dist(a,b);
    return [p[0]+(b[1]-a[1])*offset/length,p[1]-(b[0]-a[0])*offset/length];
  })];
}
const highlanderEstimate=[
  [highlanderTailEdge(westNorth[0].at(-1),-22),highlanderTailEdge(westNorth[1].at(-1),-27)],
  [highlanderTailEdge(westSouth[0].at(-1),22),highlanderTailEdge(westSouth[1].at(-1),27)]
];
// The east sidewalks bend around Glasgow Road and flank the pond trail crossing.
const eastWalks=[eastNorth,eastSouth,eastLanding].map(pair=>pair.map(edge=>smoothWalkLine(edge,5)));
const highlanderSidewalks=[westNorth,westSouth,...eastWalks,...highlanderEstimate];
const neighborhoodTrailRibbons=neighborhood.trails.map(pair=>pair.map(edge=>
  smoothWalkLine(edge,5,new Set(edge.filter(([x])=>x<270).map(point=>point.join(','))))));

const amenities=community.amenities;
const communityParcels=community.parcels??{paths:[],labels:neighborhood.lots};
// Original recorded plat (121682), sheets 1 and 6, supplies lots 45–65.
// Addition No. 2 (122282), August 19, 2025 council packet p. 51, supplies lots 95–138.
const earlierPlatLots=[
  ...(community.originalPlatLots??[]),
  ...(community.addition1Lots??[]),
  ...(community.addition2Lots??[]),
  ...(community.addition3Lots??[])
];
const numberedParcels=[...communityParcels.labels,...earlierPlatLots];
const parcelByNumber=new Map(numberedParcels.map(lot=>[lot.number,lot]));
const pairedLotLabels=neighborhood.phasePads.filter(pad=>pad.lots.length===2).map(pad=>
  ({lots:pad.lots,center:pad.center,positions:pad.lots.map(number=>parcelByNumber.get(number).label)}));

function lotLabelsForView(projectPoint){
  const merged=new Set(), labels=[];
  for(const {lots,center,positions} of pairedLotLabels){
    const [a,b]=positions.map(projectPoint);
    if(dist(a,b)>=23)continue;
    lots.forEach(number=>merged.add(number));
    labels.push({number:lots[0],secondNumber:lots[1],label:center});
  }
  return [...labels,...numberedParcels.filter(lot=>!merged.has(lot.number))];
}
function drawLotNumber(lot,x,y,scale=1){
  const paired=lot.secondNumber!==undefined;
  ctx.font='600 '+(paired?8:10)/scale+'px system-ui';
  const rows=paired?[[lot.number,y-4.6/scale],[lot.secondNumber,y+4.6/scale]]:[[lot.number,y]];
  for(const [number,baseline] of rows){
    ctx.strokeText(String(number),x,baseline);
    ctx.fillText(String(number),x,baseline);
  }
}
const detailedParcelRings=[G.lotDisplay,...neighborhood.lots.map(lot=>lot.outline)];
const contextParcelPaths=communityParcels.paths.filter(path=>
  !detailedParcelRings.some(ring=>inside(mid(path[0],path.at(-1)),ring)));

const pavementPolygon=([a,b])=>[...a,...b.slice().reverse()];
const streetColor='#687573', walkColor='#e6e0cf', trailColor='#747c72';
const mappedVegetation=neighborhood.vegetation;
const phasePadByLot=new Map(neighborhood.phasePads.flatMap(pad=>pad.lots.map(lot=>[lot,pad])));

function pavementPath(rings, projectRing=ring=>ring){
  ctx.beginPath();
  for(const ring of rings){
    const polygon=projectRing(ring);
    if(polygon.length<3)continue;
    ctx.moveTo(...polygon[0]);
    for(const point of polygon.slice(1))ctx.lineTo(...point);
    ctx.closePath();
  }
  ctx.fillStyle=streetColor;
  ctx.fill('evenodd');
}

// Approximate aerial-photo tree belts outside the registered development boundary.
const perimeterTrees=(()=>{
  const north=[[-1907,-98],[-1660,-110],[-1280,-92],[-840,-108],[-455,-96],[-96,-103],
    [146,-97],[410,-117],[744,-111],[769,-418]];
  const west=[[-1907,-98],[-1924,250],[-1903,568],[-1935,932],[-1928,1255],
    [-1910,1580],[-1942,1910],[-1900,2210]];
  const trees=[];
  const random=n=>{const value=Math.sin(n*73.71)*43758.5453;return value-Math.floor(value);};
  const exclusions=[...community.water.map(water=>water.outline),...neighborhood.lots.map(lot=>lot.outline)];
  for(const [side,path] of [north,west].entries()){
    for(const [segment,[a,b]] of openEdges(path).entries()){
      const length=dist(a,b),count=Math.ceil(length/22);
      for(let row=0;row<2;row++)for(let i=0;i<count;i++){
        const seed=side*10000+segment*200+row*80+i+1;
        const t=(i+.14+.72*random(seed))/count;
        const offset=row*26+18*(random(seed+19)-.5);
        const x=a[0]+(b[0]-a[0])*t-(side?offset:0);
        const y=a[1]+(b[1]-a[1])*t-(side?0:offset);
        if(exclusions.some(ring=>inside([x,y],ring)))continue;
        const width=19+20*random(seed+37);
        const style=random(seed+51)<.26?'spruce':'deciduous';
        trees.push([x,y,width,26+29*random(seed+61),style]);
      }
    }
  }
  return trees;
})();

function drawPerimeterTrees(){
  const [left,top]=world(0,0),[right,bottom]=world(W,H);
  for(const [x,y,width,,style] of perimeterTrees){
    if(x+width<left||x-width>right||y+width<top||y-width>bottom)continue;
    const spruce=style==='spruce',radius=width*.5;
    ctx.beginPath();ctx.ellipse(x+radius*.22,y+radius*.34,radius,radius*.84,0,0,Math.PI*2);
    ctx.fillStyle='#273e3024';ctx.fill();
    const light=ctx.createRadialGradient(x-radius*.35,y-radius*.38,0,x,y,radius*1.1);
    light.addColorStop(0,spruce?'#829b7a':'#a0b47d');light.addColorStop(.57,spruce?'#5a795f':'#78965c');light.addColorStop(1,spruce?'#3e604e':'#53724b');
    ctx.beginPath();
    for(let i=0;i<16;i++){const a=i*Math.PI/8,r=radius*(.94+.075*Math.sin(i*5+x+y));const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r*.86;if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v)}
    ctx.closePath();ctx.fillStyle=light;ctx.fill();
  }
}

function drawMappedVegetation(){
  for(const {kind,outline,closure,center} of mappedVegetation){
    if(kind==='group')poly([...outline,...closure],'#6e975a27');
    if(kind==='canopy')poly(outline,'#6e975a39');
    line(outline,'#436b43',Math.max(.32,.9/s));
    if(center){
      ctx.beginPath();ctx.arc(...center,Math.max(.75,1.5/s),0,Math.PI*2);
      ctx.fillStyle='#436b43';ctx.fill();
    }
  }
}

function fitNeighborhood(){
  if(view3D){preset3D('Neighborhood');return;}
  const [left,top,right,bottom]=neighborhood.extent;
  s=Math.max(.15,Math.min((W-22)/(right-left),(H-54)/(bottom-top)));
  cx=(left+right)/2;cy=(top+bottom)/2;fitMode='neighborhood';draw();
}

function fitCommunity(){
  if(view3D){preset3D('Community');return;}
  const [left,top,right,bottom]=community.extent;
  s=Math.min((W-24)/(right-left),(H-52)/(bottom-top));
  cx=(left+right)/2;cy=(top+bottom)/2;fitMode='community';draw();
}

function exploreCommunity(){
  modal('<h2>Explore Olde Highlander</h2><p>Explore the whole neighborhood or jump to a landmark. The local parcel drawings retain their finer detail around Lot 251.</p>'+
    '<div class="row">'+btn('communityAll','Whole neighborhood')+btn('communityNearby','Nearby blocks')+btn('communityAmenity','Amenities')+btn('communityAmenityRear','Clubhouse terrace')+btn('communitySocial','The Social plans')+btn('communityLots','Find a lot &amp; tour')+'</div>'+
    '<p class="note">The clubhouse, pools, courts and play area follow five site photos and the existing site anchors. The <a href="https://www.oconomowoc-wi.gov/AgendaCenter/ViewFile/Minutes/_11062024-2451#page=2" target="_blank" rel="noopener">City clubhouse review</a> provides context. Heights, minor fixtures and dimensions inferred from the photos are approximate.</p>'+
    '<p class="note">The northwest future lots and homes show the T1 concept. The <a href="https://www.oconomowoc-wi.gov/AgendaCenter/ViewFile/Agenda/_09152026-2783#page=45" target="_blank" rel="noopener">Addition No. 4 plat</a> shows this tract as Outlot 38 and stops numbering at 260.</p>'+
    '<p class="note">The planned cross-neighborhood trail follows the <a href="https://www.oconomowoc-wi.gov/AgendaCenter/ViewFile/Agenda/_09192023-2266#page=92" target="_blank" rel="noopener">city landscape plan</a> and is aligned to the newer lot gaps, street crossings and clubhouse walk. Its exact alignment is approximate.</p>'+
    '<p class="note">Crosswalk paint at trail and amenity connections is illustrative. Use Display options to hide the paint.</p>'+
    '<p class="note">Olde Highlander Drive sidewalks follow TRIO grading sheets C1.00M and C1.02M where shown. The continuation beyond C1.00M toward the southern Snyder Way junction follows sheet T1 with estimated 5 ft sidewalk widths and approximate street crossings.</p>'+
    '<label for="communityPlace">Go to a landmark</label><select id="communityPlace"><option value="">Choose a location</option>'+
    community.destinations.map(({name},index)=>'<option value="'+index+'">'+esc(name)+'</option>').join('')+'</select>'+
    '<p class="note">Phase 4 follows the detailed grading sheets. Wider-area streets and building locations follow the master plan at a coarser scale. Pond walks were aligned using aerial imagery. In the 3D view, the surroundings beyond the neighborhood come from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> (streets, lakes, land cover and building footprints) and public USGS-based terrain tiles; their building heights, roofs and trees are illustrative. The perimeter segments follow the published concept map. Wider lot lines follow T1. Phase 4 numbers follow the grading sheets. Lots 1–65 follow the original plat. Lot 45 is the parent parcel for The Reserve condos. Lots 66–167 follow the City plat packets for Additions 1–3. Zoom in to see more individual numbers where labels are close together. At wider zoom, numbers on a shared Phase 4 building pad are stacked. Muted green trail segments follow approximate concept alignments. Solid pond walks follow visible aerial pavement. Widths are approximate.</p>');
  $('communityAll').onclick=()=>{$('dialog').close();layers.roadAudit=false;fitCommunity();ui();};
  $('communityNearby').onclick=()=>{$('dialog').close();fitNeighborhood();};
  $('communityAmenity').onclick=()=>{$('dialog').close();focusAmenities();};
  $('communityAmenityRear').onclick=()=>{
    $('dialog').close();
    if(!view3D)toggle3D(true);
    preset3D('AmenitiesRear');
  };
  $('communityLots').onclick=()=>{$('dialog').close();lotFinder.open();};
  $('communitySocial').onclick=()=>{$('dialog').close();showSocialPlans();};
  const removedRoadAudit=()=>{
    $('dialog').close();
    if(view3D)toggle3D(false);
    layers.roadAudit=true;layers.masterPlan=false;layers.grade=false;
    fitCommunity();ui();
  };
  $('communityPlace').onchange=event=>{
    if(event.target.value==='')return;
    const {name,point,orbit}=community.destinations[Number(event.target.value)];
    $('dialog').close();
    if(name==='Lot 251'){if(view3D)preset3D('Overview');else fit();return;}
    if(name==='Community amenity area'){focusAmenities();return;}
    if(view3D){
      preset3D('Community',true);
      Object.assign(camera,{x:point[0],y:point[1],distance:480,pitch:1.04,...orbit});
      finish3DMotion(false);draw();
    }else{
      [cx,cy]=point;s=Math.min((W-24)/320,(H-62)/320);fitMode=false;draw();
    }
  };
}

function focusAmenities(){
  layers.roadAudit=false;
  if(view3D){preset3D('Amenities');return;}
  [cx,cy]=amenities.center;s=Math.min((W-24)/315,(H-65)/290);fitMode=false;draw();ui();
}

// Route picks follow the aerial pavement around the basin and pond, registered
// against the T1 basin outlines and the clubhouse walks on C1.00M.
const communityGreenway=(()=>{
  const origin=community.registration.originPt;
  const toFeet=([x,y])=>[(x+865-origin[0])/.18,(y+310-origin[1])/.18];
  const fromFeet=([x,y])=>[x*.18+origin[0]-865,y*.18+origin[1]-310];
  const basinWalkY=879;
  const basinWalkX=westSouth.reduce((total,edge)=>total+sidewalkAtY(edge,basinWalkY)/2,0);
  const basinWalkPick=[basinWalkX*.18+origin[0]-865,basinWalkY*.18+origin[1]-310];
  const routes=[
    [[428,360],[428,347],[432,339],[442,333],[456,331],[476,333],[493,331],
      [510,333],[520,338],[525,346],[526,361],[527,376],[523,385],[515,392],
      [499,394],[481,393],[467,390],[449,394],[432,395],[426,389],[426,377],[431,366],[428,360]],
    [[527,376],[530,389],[535,400],[546,405],[557,404],[564,398],[565,388],
      [562,375],[560,363],[560,350],[557,337],[552,328],[544,324],[534,325],[526,333],[520,338]],
    [[408,390],[412,390],[417,390],[426,389]],
    // Follow the common-space side of the lot boundary to the roadside walk.
    [basinWalkPick,[376,353],[386,352],[397,352],[408,350],[418,348],[428,347]],
    // Concept-map routes tied to the T1 streets and the existing Outlot trail.
    [[181,191.5],[163,192],[141,193],[126,200],[116,214],
      [113,241],[115,267],[121,288],[122.6,319.2],[119,350],[121,381],
      [129,414],[144,436],[169,459],[198,478],[231,497],[268,516],[296,523],[349,524]],
    // South of Olde Highlander Drive, the 8 ft trail past Lot 175 follows grading
    // sheet C1.02M and meets the pond loop.
    [...[[456.5,565],[459.7,586.7],[464.7,608.9],[469.6,628.9],[473.4,648],[474.6,668],
      [473.9,689.4],[471,709],[465.5,733]].map(fromFeet),[526,333]]
  ];
  // The 2023 city landscape plan L-4 shows the pedestrian corridor. Follow the
  // gaps and crossings on the newer T1 layout, registered to the clubhouse walk.
  const crossNeighborhoodTrail=[
    [122.6,319.2],[131.2,318],[144.8,321.6],[155.4,323.8],
    [164,325.2],[176.8,327.8],[192,331.6],[204.8,335.4],
    [218.6,338.4],[229.8,341.2],[239.2,344.4],[253.2,347.6],
    [266.6,350.4],[277.8,350.6],[292.4,354],[300,357],
    [311,358],[323.4,359.2],[336,361.6],[350.8,365.4]
  ].map(toFeet);
  crossNeighborhoodTrail.push(...amenities.crossing);
  // Keep forks attached at their original traced positions while rounding the bends.
  const endpoints=new Set(routes.flatMap(path=>[path[0],path.at(-1)]).map(point=>point.join(',')));
  return [
    ...routes.map((path,index)=>({width:7,
      path:(index===4?path:smoothWalkLine(path,index===5?2.2:3.9,endpoints)).map(toFeet),
      proposed:index>=4})),
    {name:'Cross-neighborhood trail',width:7,path:crossNeighborhoodTrail,proposed:true,crossNeighborhood:true}
  ];
})();

community.destinations.push({name:'Northwest future homesites',point:[-1400,20]});
const greenwaySurface=communityTiles(communityGreenway);
const crossNeighborhoodColor='#ded4b2';
const crossNeighborhood=communityGreenway.find(route=>route.crossNeighborhood);
const pondTrailNorthEnd=mid(...neighborhoodTrailRibbons[0].map(edge=>edge.at(-1)));
const pondTrailSouthEnd=communityGreenway[5].path[0];
const pondTrailConnector={
  width:7.5,
  path:smoothWalkLine([pondTrailNorthEnd,[449.5,525],[453,547],pondTrailSouthEnd],5)
};
community.destinations.push({
  name:crossNeighborhood.name+' (planned)',point:crossNeighborhood.path[4]
});

function planViewport(padding=12){
  const [left,top]=world(-padding,-padding),[right,bottom]=world(W+padding,H+padding);
  return [left,top,right,bottom];
}

function visiblePlanBounds(points,[left,top,right,bottom]){
  return points.some(([x])=>x>=left)&&points.some(([x])=>x<=right)&&
    points.some(([,y])=>y>=top)&&points.some(([,y])=>y<=bottom);
}

function drawContextParcelLines(viewport){
  ctx.beginPath();
  for(const path of contextParcelPaths){
    if(!visiblePlanBounds(path,viewport))continue;
    ctx.moveTo(...path[0]);
    for(const point of path.slice(1))ctx.lineTo(...point);
  }
  ctx.strokeStyle='#607759a8';
  ctx.lineWidth=.7/s;
  ctx.stroke();
}

function drawParcelNumbers(viewport){
  if(focusView||!displayPrefs.labels)return;
  if(!layers.clean||!layers.neighbors||s<.19)return;
  ctx.save();
  ctx.font='600 '+10/s+'px system-ui';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.strokeStyle='#f5f7eb';ctx.lineWidth=2.25/s;
  ctx.lineJoin='round';ctx.fillStyle='#34503c';
  const occupied=[];
  // Keep the home lot visible when labels are dense.
  const home=numberedParcels.find(lot=>lot.number===251);
  for(const lot of [home,...lotLabelsForView(project)]){
    if(!lot||!visiblePlanBounds([lot.label],viewport)||
       occupied.some(point=>dist(point,lot.label)*s<18))continue;
    drawLotNumber(lot,...lot.label,s);
    occupied.push(lot.label);
  }
  ctx.restore();
}

function drawCommunityPlan(viewport=planViewport()){
  if(layers.masterPlan){
    const opacity=layers.clean?(s<.45?.30:s<1.15?.23:.18):1;
    imageAt('community-master',...community.image,opacity);
  }
  if(!layers.clean)return;
  if(layers.green){
    for(const {outline,use} of community.landscape)poly(outline,use==='common'?'#83ab70':'#a8c88a88');
    for(const {name,outline} of community.water){
      const dry=name==='Stormwater basin';
      const [x,y]=centerOf(outline);
      const radius=Math.max(...outline.map(point=>dist(point,[x,y])));
      const fill=ctx.createRadialGradient(x,y,0,x,y,radius);
      fill.addColorStop(0,dry?'#b0b880':'#528ca2');
      fill.addColorStop(1,dry?'#87975f':'#8cb8b7');
      poly(outline,fill,dry?'#71834f':'#557e81',1.1);
      if(dry&&s>=.22)label('Dry detention basin',...centerOf(outline),10/s,'#34452d',true);
    }
  }
  if(layers.neighbors)drawContextParcelLines(viewport);
  ctx.lineCap='round';ctx.lineJoin='round';
  if(layers.streets){
    for(const {width,path} of community.roads)line(path,'#a3ad96',width+3);
    for(const {width,path} of community.roads)line(path,streetColor,width);
  }
  if(layers.trail)for(const {width,path} of community.trails)line(path,trailColor,Math.max(width,1.5/s));
  if(layers.trail){
    for(const {width,path,proposed,crossNeighborhood} of communityGreenway){
      if(!crossNeighborhood)line(path,proposed?'#879182':'#d9d5bc',Math.max(width,1.25/s));
    }
    for(const ring of (layers.streets?pondCrossingLandings:pondConnectorTiles))
      if(visiblePlanBounds(ring,viewport))poly(ring,walkColor);
    for(const ring of (layers.streets?crossNeighborhoodApproaches:crossNeighborhoodTiles))
      if(visiblePlanBounds(ring,viewport))poly(ring,crossNeighborhoodColor);
  }
  ctx.lineCap='butt';ctx.lineJoin='miter';
}

const amenityModel=buildAmenityModel(amenities,communityGreenway[2].path[0]);
const amenityConcrete=communityTiles(amenityModel.paths.filter(path=>!path.asphalt));
const amenityAsphalt=communityTiles(amenityModel.paths.filter(path=>path.asphalt));
function amenityMark(a,b,width){
  const length=dist(a,b),dx=(b[1]-a[1])*width/(2*length),dy=(a[0]-b[0])*width/(2*length);
  return [[a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy],[b[0]-dx,b[1]-dy],[a[0]-dx,a[1]-dy]];
}
function drawAmenityPlan(){
  const model=amenityModel;
  poly(amenities.grounds,'#8bb274');
  for(const ring of amenityConcrete)poly(ring,'#e5ddc9');
  for(const ring of amenityAsphalt)poly(ring,'#797e78');
  amenityGround(model,poly,amenityMark);
  for(const segment of model.courtFence)line(segment,'#42554a',.58);
  for(const path of model.deckFence)line(path,'#42554a',.58);
  poly(model.clubhouse,'#696860','#e1dac9',.9);
  poly(model.porch,'#76726a','#d6cfbf',.7);
  poly(model.patio,'#9e9a8c','#e1daca',.7);
  poly(model.circle(...model.fireCenter,2.55),'#a8a699','#595d50',.6);
  if(s>.53){
    for(const [x,y] of model.tables)poly(model.circle(x,y,1.4,10),'#686b62');
    for(const [x,y] of model.playFeatures.towers)poly(model.box(x-1.4,y-1.4,2.8,2.8),'#9a6b47');
    const [x,y]=model.playFeatures.swing;
    line([[x,y-7],[x,y+7]],'#9a6b47',.45);
    for(const [x,y] of model.screening)poly(model.circle(x,y,2.8,12),'#4f7d52bd');
  }
  if(s>.66){
    label('Clubhouse',...centerOf(model.clubhouse),2.5,'#fafff2');
    label('Pool',...centerOf(model.main),2.4,'#174957');
    label('Splash pool',...centerOf(model.splash),2.3,'#22505a');
    label('Playground',...centerOf(model.playBed),2.4,'#3f4232');
    const courtLabel=mid(centerOf(model.courts[0]),centerOf(model.courts[1]));
    label('Pickleball',courtLabel[0],courtLabel[1]-29,2.4,'#244633',true);
    label('Fire pit',model.fireCenter[0]+4,model.fireCenter[1]+9,2.15,'#244633',true);
  }
}

const centerOf=outline=>outline.reduce(([x,y],[u,v])=>[x+u/outline.length,y+v/outline.length],[0,0]);
const socialLamps=socialParking.islands.map(centerOf);

function drawRoadAudit(){
  if(!layers.roadAudit)return;
  imageAt('community-master',...community.image,.93);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const {path,width} of community.roads)line(path,'#ca8638b3',Math.max(.65/s,width*.1));
  ctx.lineCap='butt';ctx.lineJoin='miter';
  for(const road of neighborhood.roads)for(const side of road.sides)line(side,'#177992',Math.max(.55/s,.8));
  for(const {rings} of neighborhood.pavement)for(const ring of rings)line(ring,'#177992',Math.max(.55/s,.8));
}

function drawCommunityLabels(){
  if(focusView||!displayPrefs.labels)return;
  if(!layers.clean||s>=.67)return;
  for(const {name,point:[x,y],jumpOnly} of community.destinations){
    if(jumpOnly||name==='Outlot 28 trail'||name==='Lot 251'&&game.screen==='map')continue;
    if(layers.neighbors&&s>=.19&&
      (name==='Lot 251'||name===crossNeighborhood.name+' (planned)'))continue;
    ctx.beginPath();ctx.arc(x,y,3/s,0,2*Math.PI);ctx.fillStyle='#2a5846';ctx.fill();
    const size=11/s;
    ctx.font='600 '+size+'px system-ui';
    const width=ctx.measureText(name).width+9/s;
    ctx.fillStyle='#f8f7e9e8';ctx.fillRect(x-width/2,y+6/s,width,15/s);
    label(name,x,y+13.5/s,size,'#244833');
  }
}

function drawNeighborhoodPlan(viewport=planViewport()){
  if(layers.green)poly(neighborhood.outlot28,'#c6d8b7','#a8bd9f',.28);
  if(layers.neighbors){
    for(const lot of neighborhood.lots){poly(lot.outline,'#bfd29c','#839f71',.42);if(visiblePlanBounds(lot.outline,viewport))planLawn(lot.outline)}
  }
  if(layers.streets){
    for(const {rings} of neighborhood.pavement)pavementPath(rings);
    for(const curb of neighborhood.curbs)poly(pavementPolygon(curb),'#a1a59a');
    for(const road of neighborhood.roads)poly(pavementPolygon(road.sides),streetColor);
    for(const road of neighborhood.roads){
      if(road.name==='Junction')continue;
      for(const curb of road.sides)line(curb,'#a1a59a',.58);
    }
  }
  if(layers.walk){
    for(const ribbon of [...neighborhood.sidewalks,...highlanderSidewalks])
      poly(pavementPolygon(ribbon),walkColor,'#adb0a1',.18);
  }
  if(layers.trail)for(const ribbon of neighborhoodTrailRibbons)poly(pavementPolygon(ribbon),trailColor,'#616e64',.32);

  for(const patio of rearPatios().patios){
    if(!layers[patio.layer]||!visiblePlanBounds(patio.ring,viewport))continue;
    poly(patio.ring,rearPatioColors[patio.tone],'#988d78',.22);
    if(s>.65)for(const joint of patio.joints)line(joint,'#9d917b',.16);
  }
  if(layers.neighborHomes)for(const home of neighborHomes){
    poly(home.drive,'#c8c6b8');
    poly(home.ring,'#ccc9bd','#697771',.46);
  }
  if(layers.neighborHomes){
    if(layers.communityBuildings)for(const {outline,proposed,home} of contextBuildings)if(visiblePlanBounds(outline,viewport))
      poly(outline,home?'#ccc9bd':proposed?'#b9ad99':'#ac9e8b',home?'#697771':proposed?'#9b927b':'#827662',home?.46:.42);
    for(const drive of [...contextDrives,...(layers.communityBuildings?communityDrives:[])])if(visiblePlanBounds(drive,viewport))poly(drive,'#c8c6b8');
    for(const home of neighborhoodCatalog.detached)if(visiblePlanBounds(home.outline,viewport))
      poly(home.outline,'#ccc9bd','#697771',.46);
    for(const home of neighborhoodCatalog.attached)if(visiblePlanBounds(home.outline,viewport)){
      poly(home.outline,'#b8aea0','#756d62',.48);
      line([home.world(home.width/2,0),home.world(home.width/2,home.depth)],'#756d62',.35);
      if(home.kind==='condo'&&displayPrefs.labels&&s>=.67)
        label('Reserve '+(home.building??home.ids.join(' / ')),...home.center,9/s,'#3c4f3e',true);
    }
  }
  if(layers.phasePads&&s>=.18){
    for(const {lots,center,outline} of neighborhood.phasePads){
      line(outline,'#6c8670',Math.max(.35,.9/s),[2.2,.9],true);
      if(!layers.neighbors&&s>=.52&&!lots.some(n=>n===251||neighborhood.lots.some(lot=>lot.number===n)))
        label(lots.join(' / '),...center,2.4,'#42604c',true);
    }
  }
  if(layers.green&&s>=.42)label('OUTLOT 28 · COMMUNITY GREEN SPACE',41,-36,2.4,'#4c6a4d',true);
  if(layers.streets&&s>=.42){
    label('ALASDAIR DRIVE',50,166,2.8,'#f2f2e6');
    label('ALASDAIR DRIVE',-185,182,2.8,'#f2f2e6');
    label('OLDE HIGHLANDER DRIVE',35,531,2.8,'#f2f2e6');
  }
}

// Merge distance breakpoints so each 3D strip keeps both traced curb edges.
function pavementTiles([a,b]){
  function stations(ps){
    let lengths=[0];
    for(let i=1;i<ps.length;i++)lengths.push(lengths[i-1]+dist(ps[i-1],ps[i]));
    const total=lengths.at(-1);
    return lengths.map(distance=>distance/total);
  }
  const left=stations(a),right=stations(b);
  const stops=[...new Set([...left,...right])].sort((u,v)=>u-v);
  function point(ps,values,t){
    const i=values.findIndex(value=>value>=t);
    if(i<=0)return ps[i===0?0:ps.length-1];
    const f=(t-values[i-1])/(values[i]-values[i-1]||1);
    return ps[i-1].map((n,j)=>n+(ps[i][j]-n)*f);
  }
  const crossSections=stops.map(t=>[point(a,left,t),point(b,right,t)]);
  return crossSections.slice(1).map(([a1,b1],i)=>[crossSections[i][0],a1,b1,crossSections[i][1]]);
}

const neighborhoodTiles={
  curbs:neighborhood.curbs.flatMap(pavementTiles),
  streets:neighborhood.roads.flatMap(road=>pavementTiles(road.sides)),
  walk:[...neighborhood.sidewalks,...highlanderSidewalks].flatMap(pavementTiles),
  trail:neighborhoodTrailRibbons.flatMap(pavementTiles)
};

const localLotIds=new Set([251,...neighborhood.lots.map(lot=>lot.number)]);
function ringContact(a,b){
  const close=(p,q,r)=>dist(p,projectSeg(p,q,r))<.001;
  return openEdges([...a,a[0]]).some(([p,q])=>openEdges([...b,b[0]]).some(([r,s])=>
    (cross(p,q,r)*cross(p,q,s)<0&&cross(r,s,p)*cross(r,s,q)<0)||
    close(p,r,s)||close(q,r,s)||close(r,p,q)||close(s,p,q)));
}

const streetSurfaces=[
  ...communityTiles(community.roads).map(outer=>[outer]),
  ...neighborhoodTiles.streets.map(outer=>[outer]),
  ...neighborhood.pavement.map(({rings})=>rings)
];
// Bounding boxes, computed once, let the placement searches skip far-away tiles.
function ringBox(ring){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const [x,y] of ring){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}
  return {minX,minY,maxX,maxY};
}
const streetBoxes=streetSurfaces.map(([outer])=>ringBox(outer));
function occupiesStreet(outline){
  const {minX,maxX,minY,maxY}=ringBox(outline);
  return streetSurfaces.some(([outer,...holes],i)=>{
    const box=streetBoxes[i];
    if(box.maxX<minX||box.minX>maxX||box.maxY<minY||box.minY>maxY)return false;
    if(holes.some(hole=>outline.every(p=>inside(p,hole))&&!ringContact(outline,hole)))return false;
    return outline.some(p=>inside(p,outer))||outer.some(p=>inside(p,outline))||ringContact(outline,outer);
  });
}
const phaseBuildings=neighborhood.phasePads.filter(({lots})=>!lots.some(n=>localLotIds.has(n))).filter(({outline})=>!occupiesStreet(outline)).map((pad,index)=>({
  ...pad,index,radius:dist(pad.outline[0],pad.outline[2])/2
}));
const frontageSegments=[
  ...community.roads.flatMap(road=>openEdges(road.path)),
  ...neighborhood.roads.flatMap(road=>road.sides.flatMap(openEdges))
];
function alignConceptHouse(outline,center){
  let nearest=Infinity,angle=0;
  for(const [a,b] of frontageSegments){
    const distance=dist(center,projectSeg(center,a,b));
    if(distance>=nearest)continue;
    nearest=distance;angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
  }
  if(nearest>135)return null;
  const [a,b]=outline;
  const delta=angle-Math.atan2(b[1]-a[1],b[0]-a[0]);
  const turn=delta-Math.round(delta/(Math.PI/2))*Math.PI/2;
  const c=Math.cos(turn),s=Math.sin(turn);
  return outline.map(([x,y])=>[center[0]+(x-center[0])*c-(y-center[1])*s,
    center[1]+(x-center[0])*s+(y-center[1])*c]);
}
const greenwayBoxes=greenwaySurface.map(ringBox);
function occupiesGreenway(outline){
  // ringContact counts edges within .001 ft as touching, so pad the box test past that.
  const {minX,maxX,minY,maxY}=ringBox(outline),pad=.01;
  return greenwaySurface.some((tile,i)=>{
    const box=greenwayBoxes[i];
    if(box.maxX<minX-pad||box.minX>maxX+pad||box.maxY<minY-pad||box.minY>maxY+pad)return false;
    return ringContact(outline,tile)||tile.some(point=>inside(point,outline))||outline.some(point=>inside(point,tile));
  });
}
const communityBuildings=community.massing.map((outline,index)=>({outline,index,
  center:mid(outline[0],outline[2]),radius:dist(outline[0],outline[2])/2
})).filter(({outline,center})=>{
  const localParcels=[G.lot,...neighborhood.lots.map(lot=>lot.outline)];
  if(localParcels.some(parcel=>inside(center,parcel)))return false;
  if(neighborhood.phasePads.some(pad=>dist(pad.center,center)<48))return false;
  if(community.water.some(({outline:water})=>inside(center,water)))return false;
  return !occupiesStreet(outline);
}).flatMap(building=>{
  const aligned=alignConceptHouse(building.outline,building.center);
  if(!aligned)return [];
  const footprint=occupiesStreet(aligned)?building.outline:aligned;
  if(occupiesGreenway(footprint))return [];
  return [{...building,outline:footprint}];
});

for(const [index,outline] of community.northwestConceptPads.entries()){
  const center=mid(outline[0],outline[2]);
  // Keep the plan's placement and orientation. Leave clearance where the
  // approximate street surface is slightly wider than the traced road.
  const footprint=[1,.88,.76,.64].map(scale=>outline.map(point=>
    point.map((axis,i)=>center[i]+(axis-center[i])*scale)))
    .find(ring=>!occupiesStreet(ring)&&!occupiesGreenway(ring));
  if(!footprint)continue;
  communityBuildings.push({outline:footprint,center,index:community.massing.length+index,
    radius:dist(footprint[0],footprint[2])/2,proposed:true});
}

// Add representative massing on numbered earlier platted lots where the T1
// symbol extraction left a gap. Keep the documented lot label as the anchor.
for(const lot of earlierPlatLots){
  // The Reserve parent parcel and townhome sections use the mapped building symbols.
  if((lot.number>=45&&lot.number<=65)||(lot.number>=95&&lot.number<=138))continue;
  const center=lot.label;
  if([...communityBuildings,...phaseBuildings].some(b=>dist(b.center,center)<44))continue;
  const [x,y]=center;
  const box=[[x-18,y-16],[x+18,y-16],[x+18,y+16],[x-18,y+16]];
  const outline=alignConceptHouse(box,center);
  if(!outline||occupiesStreet(outline)||greenwaySurface.some(tile=>
    ringContact(tile,outline)||tile.some(point=>inside(point,outline))))continue;
  communityBuildings.push({outline,center,index:lot.number,radius:Math.hypot(18,16)});
}

function communityTiles(routes){
  return routes.flatMap(({width,path,capStart=true,capEnd=true})=>{
    const radius=width/2, disks=path.flatMap(([x,y],index)=>{
      if(index===0&&!capStart||index===path.length-1&&!capEnd)return [];
      return [Array.from({length:8},(_,i)=>[
        x+radius*Math.cos(i*Math.PI/4),y+radius*Math.sin(i*Math.PI/4)])];
    });
    return [...disks,...openEdges(path).map(([a,b])=>{
      const k=radius/dist(a,b),dx=(b[1]-a[1])*k,dy=(a[0]-b[0])*k;
      return [[a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy],[b[0]-dx,b[1]-dy],[a[0]-dx,a[1]-dy]];
    })];
  });
}

const neighborCurbEdges=neighborhood.roads.filter(r=>r.name!=='Junction').flatMap(r=>r.sides.flatMap(openEdges));
const estatesPlans=['Maple','Alpine','Kendall','Mulberry'];
const villasPlans=['Wingra','Caspian','Bradford','Catalina'];
const northSideLots=new Set([249,250,252,253,254]);
const southSideLots=new Set([182,183,184,185,186]);
const confirmedDetachedPlans={178:'Catalina'};
const defaultAdjacentPlans={250:'Maple',252:'Alpine'};
const harborCatalinaListing='https://harborhomeswi.com/available-homes/wi/oconomowoc/olde-highlander/2992';
const modelHomeListing=estatesCatalog+'mulberry/1448-olde-highlander-drive/';
const neighborOverrideKey='fieldplan-neighbor-plans-v1';
const storedNeighborOverrides=read(neighborOverrideKey,{});
const neighborOverrides=storedNeighborOverrides&&typeof storedNeighborOverrides==='object'&&!Array.isArray(storedNeighborOverrides)?
  storedNeighborOverrides:{};
let neighborRevision=0;

function lotCatalog(number){
  return number>=250?estatesPlans:villasPlans;
}
function planLink(name){
  return (estatesPlans.includes(name)?estatesCatalog:harborCatalog)+name.toLowerCase()+(estatesPlans.includes(name)?'/':'');
}

function neighborYards(lot){
  const n=lot.outline.length,id=lot.number;
  const setbacks=G.constraints.setbacksFeet;
  let front=[2,2],rear=0;
  if(id>=245&&id<=249){front=[0,n-4];rear=n-2;}
  if(id===250)front=[2,n-2];
  if(id>=183&&id<=186){front=[0,0];rear=2;}
  if(id===182){front=[0,n-3];rear=n-2;}
  return edges(lot.outline).map(([a,b],i)=>{
    if(i>=front[0]&&i<=front[1])return {a,b,type:'Front',feet:setbacks.front};
    if(i===rear)return {a,b,type:'Rear',feet:setbacks.rear};
    if(id===181&&i===1)return {a,b,type:'Street side',feet:setbacks.front};
    return {a,b,type:'Side',feet:setbacks.sides};
  });
}

function neighborFootprint(profile,mirror){
  const {w,d,step,garage}=profile;
  const porch=Math.min(w-8,garage+13), entryY=step-4;
  if(profile.reference==='Alpine'){
    const points=[[0,0],[garage,0],[garage,step-5],[w-11,step-5],[w-11,step],[w,step],[w,d],[0,d]];
    return mirror?points.map(([x,y])=>[w-x,y]).reverse():points;
  }
  if(profile.reference==='Maple'){
    const points=[[0,0],[garage,0],[garage,entryY-4],[porch,entryY-4],[porch,step],[w,step],
      [w,d-5],[w-6,d-5],[w-6,d],[w-22,d],[w-22,d-5],[garage,d-5],
      [garage,profile.garageDepth],[0,profile.garageDepth]];
    return mirror?points.map(([x,y])=>[w-x,y]).reverse():points;
  }
  const points=[[0,0],[garage,0],[garage,entryY],[porch,entryY],[porch,step],
    [w,step],[w,d]];
  if(profile.garageDepth)points.push([garage,d],[garage,profile.garageDepth],[0,profile.garageDepth]);
  else points.push([0,d]);
  return mirror?points.map(([x,y])=>[w-x,y]).reverse():points;
}

function neighborFit(lot,name,mirror){
  const profile=detachedCatalog[name];
  const {w,garage}=profile, outline=neighborFootprint(profile,mirror);
  const pad=phasePadByLot.get(lot.number);
  const yards=neighborYards(lot), frontage=yards.filter(yard=>yard.type==='Front');
  const lengths=frontage.map(({a,b})=>dist(a,b));
  const run=lengths.reduce((a,b)=>a+b,0);
  function station(distance){
    let i=0;
    while(i<lengths.length-1&&distance>lengths[i])distance-=lengths[i++];
    const {a,b}=frontage[i],t=Math.max(0,Math.min(1,distance/lengths[i]));
    return a.map((x,j)=>x+(b[j]-x)*t);
  }
  const targetFront=G.constraints.setbacksFeet.front+3;
  const fractions=Array.from({length:29},(_,i)=>.15+i*.025);
  const samples=fractions.map(fraction=>{
    const p=station(fraction*run),a=station(fraction*run-12),b=station(fraction*run+12);
    const u=a.map((x,j)=>(b[j]-x)/dist(a,b));
    let n=[-u[1],u[0]];
    if(n[0]*(lot.label[0]-p[0])+n[1]*(lot.label[1]-p[1])<0)n=n.map(value=>-value);
    return {p,n,u:[n[1],-n[0]],fraction};
  });
  const garageCenter=mirror?w-garage/2:garage/2;
  const westGarage=northSideLots.has(lot.number)||southSideLots.has(lot.number);
  let best=null,bestScore=Infinity;
  function consider(sample,depth,lateral=0){
    const {p,n,u,fraction}=sample;
    if(westGarage&&u[0]*(garageCenter-w/2)>=0)return;
    const world=(x,y)=>p.map((q,i)=>q+u[i]*(x-w/2+lateral)+n[i]*(y+depth));
    const ring=outline.map(([x,y])=>world(x,y));
    if(!ring.every(point=>inside(point,lot.outline)))return;
    const walls=edges(ring),clearances={},sides={};
    const center=world(w/2,profile.d/2);
    for(const {a,b,type,feet} of yards){
      const distance=shortestBetween(walls,[[a,b]]).length;
      if(distance<feet+1.25)return;
      clearances[type]=Math.min(clearances[type]??Infinity,distance);
      if(type==='Side'||type==='Street side'){
        const m=mid(a,b);
        const side=(m[0]-center[0])*u[0]+(m[1]-center[1])*u[1]>0?'Left':'Right';
        if(!sides[side]||distance-feet<sides[side].distance-sides[side].required)
          sides[side]={distance,required:feet,type};
      }
    }
    // Balance room remaining beyond each side setback. If the frontage
    // wraps around the lot, use its midstation as the lateral reference.
    const slack=side=>side.distance-side.required;
    const imbalance=sides.Left&&sides.Right?Math.abs(slack(sides.Left)-slack(sides.Right)):
      Math.abs((fraction-.5)*run+lateral);
    const frontError=Math.abs(clearances.Front-targetFront);
    const score=pad?dist(center,pad.center)+.22*imbalance+.08*frontError:imbalance+.26*frontError;
    if(score>=bestScore)return;

    function drivewayEdge(x){
      const start=world(x,0),end=world(x,-110);
      const crossing=yards.filter(({a,b})=>hit(start,end,a,b));
      if(crossing.length!==1||crossing[0].type!=='Front')return null;
      const curb=neighborCurbEdges.filter(e=>hit(start,end,...e))
        .map(e=>intersectLine(start,end,...e)).sort((a,b)=>dist(start,a)-dist(start,b))[0];
      return curb?[start,curb]:null;
    }
    const halfDrive=garage*.42;
    const a=drivewayEdge(garageCenter-halfDrive),b=drivewayEdge(garageCenter+halfDrive);
    if(!a||!b||occupiesStreet(ring)||occupiesGreenway(ring))return;
    const drive=[a[0],b[0],b[1],a[1]];
    if(occupiesGreenway(drive))return;
    best={lot,profile,name,mirror,world,ring,drive,clearances,sides,padOffset:pad?dist(center,pad.center):null,
      frontCenter:world(w/2,0),normal:n,sample,depth};
    bestScore=score;
  }
  for(let depth=27;depth<=54;depth++)for(const sample of samples)consider(sample,depth);
  if(best){
    const {sample,depth}=best;
    for(let offset=-2;offset<=2;offset+=.25)consider(sample,depth,offset);
  }
  return best;
}

const neighborFitCache=new Map();
function fitCatalogPlan(lot,name){
  const key=lot.number+':'+name;
  if(!neighborFitCache.has(key)){
    const mirror=northSideLots.has(lot.number)||(!southSideLots.has(lot.number)&&lot.number%2===0);
    neighborFitCache.set(key,neighborFit(lot,name,mirror));
  }
  return neighborFitCache.get(key);
}

function assignNeighborHomes(){
  const nearbyPlan=new Map();
  return neighborhood.lots.map((lot,index)=>{
    const id=lot.number, catalog=lotCatalog(id);
    const fixed=confirmedDetachedPlans[id];
    const override=catalog.includes(neighborOverrides[id])?neighborOverrides[id]:null;
    const first=defaultAdjacentPlans[id];
    // Stable ordering based on the lot number, with a preference for a different
    // design at the next frontage. The two next-door references get first try.
    const seed=(Math.imul(id,1597334677)>>>0)%catalog.length;
    const rotated=[...catalog.slice(seed),...catalog.slice(0,seed)];
    const previous=nearbyPlan.get(catalog);
    const nextAnchor=defaultAdjacentPlans[neighborhood.lots[index+1]?.number];
    const choices=[first,...rotated.filter(name=>name!==previous&&name!==nextAnchor),previous,nextAnchor].filter(Boolean);
    const candidates=fixed?[fixed]:[...new Set([override,...choices].filter(Boolean))];
    for(const name of candidates){
      const home=fitCatalogPlan(lot,name);
      if(!home)continue;
      nearbyPlan.set(catalog,name);
      // The next-door reference homes keep their own finishes.
      if(!defaultAdjacentPlans[id])home.profile=coloredHouseProfile(detachedCatalog[name],id);
      return home;
    }
    return null;
  }).filter(Boolean);
}
let neighborHomes=assignNeighborHomes();

function mappedHouseFrame(outline){
  const [a,b,c,d]=outline,width=dist(a,b),depth=dist(a,d);
  const world=(x,y)=>a.map((value,i)=>value+x/width*(b[i]-value)+y/depth*(d[i]-value));
  return {outline,width,depth,world,center:mid(a,c),radius:dist(a,c)/2};
}
const pairedTownPad=phasePadByLot.get(201);
const [townA,townD,townC,townB]=pairedTownPad.outline;
const pilotTownhome={...mappedHouseFrame([townA,townB,townC,townD]),kind:'townhome',plans:['Quentin','Wesley']};
// Reserve Building 21. The plan identity comes from the public builder site map;
// the outline is traced from the grading plans' cover sheet.
const pilotCondo={...mappedHouseFrame(community.condoPads.find(row=>row.ids[0]===41).ring),
  kind:'condo',plans:['Caroline','Caroline']};
const attachedPilotHomes=[pilotTownhome,pilotCondo].filter(home=>!occupiesStreet(home.outline)&&!occupiesGreenway(home.outline));
function mappedGarageDrives(home){
  const {width,depth,kind,world}=home, condo=kind==='condo';
  const y=condo?0:depth, half=width/2;
  const centers=condo?[half*.705,half*1.295]:[half*.5,half*1.5];
  const curbEdges=streetSurfaces.flatMap(rings=>rings.flatMap(edges));
  return centers.flatMap(center=>{
    const side=x=>{
      const a=world(x,y),b=world(x,y+(condo?-85:85));
      const curb=curbEdges.filter(edge=>hit(a,b,...edge)).map(edge=>intersectLine(a,b,...edge))
        .sort((p,q)=>dist(p,a)-dist(q,a))[0];
      return curb&&[a,curb];
    };
    const driveHalf=Math.min(8,half*.22);
    const left=side(center-driveHalf),right=side(center+driveHalf);
    if(!left||!right)return [];
    const drive=[left[0],right[0],right[1],left[1]];
    return occupiesGreenway(drive)?[]:[drive];
  });
}
