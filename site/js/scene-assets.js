/* Olde Highlander Explorer: scene-assets.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// Affine texture mapping within each short terrain cell or planar facet.
// Close facets whose near plane is clipped retain their base color.
function textureSurface(screen,points,name,axis){
  if(area(screen)<10)return;
  const pattern=surfacePattern(name);
  if(!pattern||screen.length!==points.length||points.length<3)return;
  const s=surfaces3D[name],horizontal=(axis==='yz'||axis==='yx')?1:0;
  const uv=points.map(p=>[p[horizontal]*256/s.u,p[axis==='xz'||axis==='yz'?2:1-horizontal]*256/s.v]);
  const [a,b]=uv;
  const ax=b[0]-a[0],ay=b[1]-a[1];
  const i=uv.findIndex((c,j)=>j>1&&Math.abs(ax*(c[1]-a[1])-ay*(c[0]-a[0]))>.01);
  if(i<2)return;
  const c=uv[i],bx=c[0]-a[0],by=c[1]-a[1],det=ax*by-ay*bx;
  const [pa,pb]=screen,pc=screen[i];
  const dx=pb[0]-pa[0],dy=pb[1]-pa[1],ex=pc[0]-pa[0],ey=pc[1]-pa[1];
  const A=(dx*by-ex*ay)/det,B=(dy*by-ey*ay)/det,C=(ex*ax-dx*bx)/det,D=(ey*ax-dy*bx)/det;
  if(Math.abs(A*D-B*C)<.0000003||Math.max(Math.abs(A),Math.abs(B),Math.abs(C),Math.abs(D))>32)return;
  ctx.save();
  ctx.beginPath();ctx.moveTo(...pa);
  for(const p of screen.slice(1))ctx.lineTo(...p);
  ctx.closePath();ctx.clip();
  ctx.transform(A,B,C,D,pa[0]-A*a[0]-C*a[1],pa[1]-B*a[0]-D*a[1]);
  ctx.globalAlpha=s.opacity;
  ctx.fillStyle=pattern;
  // Invert the affine map for all clipped corners. The fourth corner of
  // a perspective quad can lie outside the UV bounds of its affine basis.
  const matrixDet=A*D-B*C;
  const extents=screen.map(([u,v])=>{
    const x=u-pa[0],y=v-pa[1];
    return [a[0]+(D*x-C*y)/matrixDet,a[1]+(-B*x+A*y)/matrixDet];
  });
  const us=extents.map(p=>p[0]),vs=extents.map(p=>p[1]);
  const x=Math.min(...us),y=Math.min(...vs);
  ctx.fillRect(x-2,y-2,Math.max(...us)-x+4,Math.max(...vs)-y+4);
  ctx.restore();
}

// Photo-matched background in local feet, independent of the mapped symbols.
const rearStand3D = [
  [-43,-80,24,34,'deciduous'],[-22,-82,22,39,'evergreen'],
  [-10,-73,15,19,'shrub'],[1,-92,31,49,'bare'],
  [21,-99,28,39,'bare'],[29,-86,27,43,'evergreen'],
  [43,-103,21,34,'bare'],[54,-103,25,35,'bare'],
  [69,-87,34,46,'gold'],[57,-79,19,23,'evergreen'],
  [80,-75,24,24,'shrub'],[93,-88,20,43,'evergreen'],
  [104,-83,19,48,'evergreen'],[116,-83,17,54,'evergreen'],
  [130,-77,22,48,'evergreen'],[116,-65,19,20,'shrub']
];

const vegetationExclusions=[G.lot,...neighborhood.lots.map(lot=>lot.outline),
  ...neighborhoodTrailRibbons.map(pavementPolygon)];
const clearOfLotsAndTrail=point=>vegetationExclusions.every(outline=>!inside(point,outline));

// The drawing locates canopy symbols and group edges. Heights, crown types,
// and trees distributed inside those groups are illustrative.
const mappedTrees3D=mappedVegetation.flatMap(({kind,outline,closure,center,symbolSize,path})=>{
  if(kind==='canopy'){
    const type=path===36126?'spruce':'deciduous';
    const crownFactor=type==='spruce'?.7:.85;
    return [[...center,symbolSize[0]*crownFactor,type==='spruce'?41:39,type,symbolSize[1]*crownFactor]];
  }
  if(kind!=='group')return [];
  const ring=[...outline,...closure], xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
  const west=Math.max(Math.min(...xs),neighborhood.extent[0]-10),east=Math.max(...xs);
  const north=Math.min(...ys),south=Math.max(...ys);
  const result=[];
  for(let y=north+8;y<south-2;y+=15)for(let x=west+9;x<east-2;x+=17){
    const variation=(Math.sin(x*12.98+y*78.23)+1)/2;
    const point=[x+7*(variation-.5),y+5*(.5-variation)];
    if(!inside(point,ring)||!clearOfLotsAndTrail(point))continue;
    const type=path===36129?(variation<.23?'cedar':'spruce'):(variation<.55?'evergreen':'deciduous');
    result.push([...point,16+variation*12,28+variation*20,type]);
  }
  return result;
});

const eastBend3D = [
  [109,-35,16,16,'shrub'],[121,-33,21,35,'spruce'],[131,-26,12,14,'shrub'],
  [104,-12.2,10,14,'shrub'],[114,-9,13,24,'cedar'],
  [127,-4.5,12,13,'shrub'],[141,1,14,22,'cedar'],[154,4,10,11,'shrub']
].filter(([x,y])=>clearOfLotsAndTrail([x,y]));

// Match the dense lower canopy of mapped evergreens. Photo-only trees
// extend the illustration, but their unregistered positions are excluded.
const trailScreenTrees=mappedTrees3D.filter(([x,y,w,h,style])=>
  x>=-40&&x<=170&&y>=-62&&['spruce','cedar','evergreen'].includes(style));

function trailMiddle3D(x) {
  return (trailY(x)+trailY(x,G.farSample))/2;
}

function trailCamera3D(x) {
  const slope=(trailMiddle3D(x+1)-trailMiddle3D(x-1))/2;
  const azimuth=Math.atan2(1,slope);
  const distance=90;
  return {azimuth,pitch:0,distance,x:x+distance*Math.sin(azimuth),
    y:trailMiddle3D(x)+distance*Math.cos(azimuth),z:5.5};
}

// Lot 251 exterior. Dimensions are in feet relative to the first-floor datum.
// A-4.00 and A-4.50 openings are traced from the elevation view and resolved
// onto the matching plan wall. The roof mesh traces major forms from A-3.00.
const exterior3D={
  siding:['#867766','#726454'], sidingJoint:'#685b4d',
  roof:['#333437','#3e3f42','#2d2e30'], trim:'#2f2f30',
  stone:['#d3cab9','#ebe4d5','#c9bdab','#e0d5c4'],
  entry:'#865439', garage:'#624832',
  openings:{
    '0,1':[[5.3,1.7,9,6,3,'rear'],[19.9,1.7,9,6,3,'rear'],[19.9,11.9,9,6,3,'rear']],
    '2,3':[[3.0,1.7,8.3,6.2,3,'rear'],[3.0,9.6,8.3,4.0,3,'rear']],
    // A-2.00 shows the slider on the east-facing dinette return (1→2).
    '1,2':[[.68,0,6,6+8/12,2,'slider'],[.68,6.85,6,1.5,1,'transom']],
    '3,4':[[1.55,2.8,3.0,6,1,'side'],[1.55,10.4,3.0,4.2,1,'side'],[13.8,2.8,3.0,6,1,'side'],[13.8,10.4,3.0,4.2,1,'side'],[20.35,.35,2.75,4.0,1,'side'],[20.35,10.4,2.75,4.2,1,'side']],
    '5,6':[[2.1,4.1,2.9,3.1,1,'side'],[11.25,4.1,2.9,3.1,1,'side']],
    '6,7':[[3.2,2.8,5.75,5.4,2,'front']],
    '10,11':[[2.1,3,5.75,5.1,2,'front'],[2.1,12.9,5.75,4.9,2,'front']],
    '17,0':[// A-101 west wall, head 6'-11 3/8" (A-4.50 left elevation): two 2830 FX flank the primary bed, one 2020 AW between the bath sinks, one 2020 AW in the laundry
    [31.87,3.948,2.67,3.0,1,'side'],[21.67,3.948,2.67,3.0,1,'side'],[15.73,4.948,2.0,2.0,1,'side'],[5.68,4.948,2.0,2.0,1,'side'],[7.5,11.8,5.9,5.0,2,'side'],[19,11.8,5.9,5.0,2,'side']]
  },
  garageDoors:[8,18]
};

// A-3.00 roof plan coordinates, registered to A-2.00 exterior walls.
// Use A-4.00 and the builder's showroom render to constrain the vertical forms.
function birchwoodRoof(face, eye) {
  const C=exterior3D;
  const xy=(x,y)=>[G.house[0][0]+(x-382)/10.677,G.house[0][1]+(y-187)/10.677];
  const pt=([x,y,z])=>[...xy(x,y),z];
  const sheet=(pts,tone=0,axis='xy')=>{
    const item=face(pts.map(pt),C.roof[tone]);
    item.material='roof';item.axis=axis;
    return item;
  };
  const vertical=(pts,fill)=>{
    const world=pts.map(pt);
    const item=face(world,fill);
    if(fill===C.siding[0]){item.material='siding';item.axis='xz'}
    return item;
  };
  const fascia=(a,b)=>{
    const q=[b[0],b[1],b[2]-.29],p=[a[0],a[1],a[2]-.29];
    vertical([a,b,q,p],C.trim);
  };
  const top=G.heightReference,eave=18.18;
  const north=y=>eave+(top-eave)*(y-176)/275;
  const south=y=>top+(eave-top)*(y-451)/171;
  const n=(x,y)=>[x,y,north(y)],s=(x,y)=>[x,y,south(y)];

  // The wide rear ridge crosses the house, with a step at the east section.
  // The two north faces meet the rear cross gable at its valley lines.
  sheet([n(375,176),n(562,176),n(562,322),n(648,407),n(733,322),
    n(733,176),n(735,260),n(809,260),n(809,451),n(375,451)],0);
  const rearRidge=[648,176,23.65], rearTip=n(648,407);
  const rearLeft=[562,176,eave],rearRight=[733,176,eave];
  sheet([rearLeft,rearRidge,rearTip,n(562,322)],1,'yx');
  sheet([rearRidge,rearRight,n(733,322),rearTip],0,'yx');
  fascia(rearLeft,rearRidge);fascia(rearRidge,rearRight);
  if(buildingGPU||eye[1]<xy(648,176)[1])vertical([rearLeft,rearRidge,rearRight],C.siding[0]);

  if(buildingGPU||eye[1]>xy(375,622)[1]){
    vertical([[375,622,9.09],[809,622,9.09],[809,622,eave],[375,622,eave]],C.siding[0]);
    fascia([375,622,eave],[586,622,eave]);
  }

  const join=[699,463,top-.12],mainPeak=[699,661,top-.12];
  const mainLeft=s(586,622),mainRight=s(809,622);
  sheet([s(375,451),s(687,451),join,mainLeft,s(375,622)],1);
  sheet([join,s(709,451),s(809,451),mainRight],0);
  const eastRidge=25.65;
  const wing=(x,y)=>[x,y,eave+(eastRidge-eave)*(y<=427?(y-260)/167:(568-y)/141)];
  const wingNorth=wing(809,260),wingRidge=wing(809,427),wingSouth=wing(809,568);
  // Stop the wing at the main span, then fill the step along the shared edge.
  // The return and gable walls close the roof below its sloping surfaces.
  sheet([wingNorth,wing(923,260),wing(923,427),wingRidge],0);
  sheet([wingRidge,wing(923,427),wing(923,568),wingSouth],1);
  const ridgeBreak=wing(809,451);
  vertical([n(809,260),wingNorth,wingRidge,n(809,427)],C.siding[0]);
  vertical([n(809,427),wingRidge,ridgeBreak,s(809,451)],C.siding[0]);
  vertical([s(809,451),ridgeBreak,wingSouth,s(809,568)],C.siding[0]);
  vertical([s(809,568),[809,568,15.9],[809,622,14],s(809,622)],C.siding[0]);
  vertical([wing(923,260),wing(923,427),wing(923,568)],C.siding[0]);
  vertical([[809,568,15.7],[923,568,8.9],wing(923,568),wingSouth],C.siding[0]);
  fascia(wing(923,260),wing(923,427));fascia(wing(923,427),wing(923,568));
  vertical([n(375,176),n(375,451),s(375,622)],C.siding[0]);
  vertical([[375,554,9.09],[375,622,9.09],s(375,622),s(375,554)],C.siding[0]);

  // Opaque underlay stays below the eaves. It also closes narrow valleys
  // between separately traced roof planes when they are viewed from above.
  sheet([[375,176,17.9],[733,176,17.9],[735,260,17.9],[923,260,17.9],
    [923,567,17.9],[809,567,17.9],[809,621,17.9],[375,621,17.9]],0);

  // Higher centered front gable and a smaller, forward stone gable.
  const left=[586,621,eave],right=[809,621,eave];
  const endL=[586,661,eave],endR=[809,661,eave];
  sheet([left,join,mainPeak,endL],0,'yx');
  sheet([join,right,endR,mainPeak],1,'yx');
  fascia(endL,mainPeak);fascia(mainPeak,endR);
  if(buildingGPU||eye[1]>xy(699,661)[1]){
    vertical([endL,mainPeak,endR],C.siding[0]);
    const y=xy(699,661)[1]-.3;
    const a=xy(599,661)[0],b=xy(805,661)[0];
    const wall=face([[b,y,10.3],[a,y,10.3],[a,y,eave],[b,y,eave]],C.siding[0]);
    wall.material='siding';wall.axis='xz';
  }
  // Porch roof slopes outward across the flex room and entrance, and meets
  // the separate study gable at its east end.
  const porchRear=[585,615,14.0],porchFront=[608,772,8.75];
  const eastPorchRear=[811,615,14.0],eastPorchFront=[809,772,8.75];
  sheet([porchRear,eastPorchRear,eastPorchFront,porchFront],1);
  fascia(porchFront,eastPorchFront);

  const stoneL=[598,711,17.75],stoneR=[723,711,17.75],stonePeak=[660,711,22.75];
  const stoneRidge=[660,605,22.75];
  sheet([stoneL,stonePeak,stoneRidge,[598,641,17.75]],0,'yx');
  sheet([stonePeak,stoneR, [723,643,17.75],stoneRidge],1,'yx');
  vertical([[598,641,13.1],[598,711,10.7],stoneL,[598,641,17.75]],C.siding[0]);
  vertical([[723,643,13.1],[723,711,10.7],stoneR,[723,643,17.75]],C.siding[0]);
  fascia(stoneL,stonePeak);fascia(stonePeak,stoneR);
  if(buildingGPU||eye[1]>xy(660,711)[1]){
    const y=xy(660,711)[1]-.65;
    const a=xy(600,711)[0],b=xy(721,711)[0],m=xy(660,711)[0];
    const wall=face([[b,y,12.0],[a,y,12.0],[a,y,17.75],[m,y,22.55],[b,y,17.75]],C.stone[2]);
    wall.material='stone';wall.axis='xz';
    const patch=(x,z,w,h,color,depth)=>face([[x,y+.02,z],[x+w,y+.02,z],[x+w,y+.02,z+h],[x,y+.02,z+h]],color,'detail').depth=wall.depth-depth;
    patch(m-2.75,13.1,5.5,5.05,C.trim,.004);
    patch(m-2.49,13.36,4.98,4.53,'#849898',.006);
    for(const d of [-1.24,0,1.24])patch(m+d-.04,d===0?13.36:15.62,.08,d===0?4.53:2.27,C.trim,.008);
    patch(m-2.49,15.59,4.98,.09,C.trim,.009);
    // The neighboring upper sash is recessed under the larger gable.
    const upper=xy(751,694)[0],uy=xy(751,694)[1]+.025;
    const sash=face([[upper-3.0,uy-.022,11.7],[upper+3,uy-.022,11.7],
      [upper+3,uy-.022,17.85],[upper-3,uy-.022,17.85]],C.siding[0]);
    sash.material='siding';sash.axis='xz';
    const points=[[upper-1.3,uy,13.0],[upper+1.3,uy,13.0],[upper+1.3,uy,17.35],[upper-1.3,uy,17.35]];
    const glass=face(points,'#819892',C.trim);
    glass.depth=sash.depth-.002;
    face([[upper-.035,uy,13],[upper+.035,uy,13],[upper+.035,uy,17.35],[upper-.035,uy,17.35]],C.trim,'detail').depth=sash.depth-.004;
  }

  const studyL=[797,716,9.09],studyR=[940,716,9.09],studyPeak=[863,716,14.7];
  const studyRidge=[863,567,14.7], studyBackR=[940,567,9.09], studyBackL=[809,567,15.9];
  sheet([studyL,studyPeak,studyRidge,studyBackL],0,'yx');
  sheet([studyPeak,studyR,studyBackR,studyRidge],1,'yx');
  sheet([[923,555,10.32],[940,555,9.09],studyBackR,[923,567,10.32]],1);
  fascia(studyL,studyPeak);fascia(studyPeak,studyR);
  if(buildingGPU||eye[1]>xy(863,716)[1])vertical([studyL,studyPeak,studyR],C.siding[0]);

  // Garage roof: a side-to-side ridge over the single bay runs into the
  // long forward gable over the double bay. The shared valley is cut once.
  const westEave=9.09, garageRidge=19.3;
  const topJoin=[487,620,garageRidge],garagePeak=[487,856,garageRidge];
  const garageL=[361,856,westEave],garageR=[613,856,westEave];
  const singleMeet=[434,675,15.0];
  sheet([[247,554,westEave],[375,554,westEave],[375,622,westEave],singleMeet,[247,675,15]],0);
  sheet([[247,675,15],singleMeet,[361,799,westEave],[247,799,westEave]],1);
  sheet([[375,622,westEave],topJoin,garagePeak,garageL,[361,799,westEave],singleMeet],0,'yx');
  sheet([topJoin,[553,622,15.2],[613,771,westEave],garageR,garagePeak],1,'yx');
  sheet([[553,622,15.2],[586,622,eave],[608,772,8.75],[613,771,westEave]],1);
  vertical([[247,554,westEave],[247,675,15],[247,799,westEave]],C.siding[0]);
  vertical([[375,622,westEave],topJoin,[553,622,15.2],[586,622,eave],[586,622,westEave]],C.siding[0]);
  fascia(garageL,garagePeak);fascia(garagePeak,garageR);
  fascia([247,799,westEave],[361,799,westEave]);
  if(buildingGPU||eye[1]>xy(487,856)[1])vertical([garageL,garagePeak,garageR],C.siding[0]);

  function vent(px,py,peak,width,height){
    if(!buildingGPU&&eye[1]<=xy(px,py)[1])return;
    const [x,y]=xy(px,py);
    const peakZ=peak-.75;
    const pts=[[x,y+.055,peakZ],[x+width/2,y+.055,peakZ-height],[x-width/2,y+.055,peakZ-height]];
    const item=face(pts,'#45483e','detail');
    item.depth-=.012;
    for(let i=1;i<=4;i++){
      const v=i/5,z=peakZ-height*v,r=width*v/2;
      const seam=face([[x-r,y+.056,z],[x+r,y+.056,z],[x+r,y+.056,z-.031],[x-r,y+.056,z-.031]],'#6b6b5e','detail');
      seam.depth=item.depth-.001;
    }
  }
  vent(487,856,garageRidge,4.05,1.65);
  vent(863,716,14.7,3.55,1.50);
  vent(660,711,22.75,3.0,1.2);

  // Long visible eaves give the soffit a continuous black edge.
  fascia([375,176,eave],[562,176,eave]);
  fascia([733,176,eave],[735,260,eave]);
  fascia([735,260,eave],[923,260,eave]);
  fascia([923,260,eave],[923,568,eave]);
  fascia([375,176,eave],[375,622,eave]);
}

// Driveway and walk concept from the showroom image and R-1.5.
// The sidewalk and near curb follow the plot vectors.
function frontPaving3D(){
  const [left]=G.garage[0],right=G.garage[1][0],step=G.garage[3][0];
  const faceDouble=G.garage[2][1],faceSingle=G.garage[4][1];
  const lineAt=(points,x)=>{
    const q=points.slice().sort((a,b)=>a[0]-b[0]);
    for(let i=1;i<q.length;i++){
      const [a,b]=[q[i-1],q[i]];
      if(x>=a[0]&&x<=b[0])return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
    }
    return q.at(-1)[1];
  };
  const curb=x=>lineAt(G.streetCurb,x);
  const walk=x=>lineAt(G.sidewalk[1],x);
  const west=left-.6,east=right+1.25,curbWest=west-1.65,curbEast=east+1.3;
  const westEdge=[[west,faceSingle],[curbWest,curb(curbWest)]];
  const eastEdge=[[east,walk(east)-4],[curbEast,curb(curbEast)]];
  const crossing=(side,edge)=>openEdges(edge)
    .filter(([a,b])=>hit(...side,a,b))
    .map(([a,b])=>intersectLine(...side,a,b))[0];
  const crossingPoints=[crossing(westEdge,G.sidewalk[1]),crossing(eastEdge,G.sidewalk[1]),
    crossing(eastEdge,G.sidewalk[0]),crossing(westEdge,G.sidewalk[0])];
  const porchWest=right+.2,porchEast=G.porch[1][0],porchFront=G.porch[2][1];
  const middle=(G.porch[0][0]+porchEast)/2;
  // R-1.5 three-car reference, mirrored for the garage on the left.
  const walkWidth=4,turnRadius=3,turnY=porchFront+7;
  const turnX=middle-turnRadius;
  function bend(radius){
    return Array.from({length:17},(_,i)=>[turnX+radius*Math.cos(i*Math.PI/32),turnY+radius*Math.sin(i*Math.PI/32)]);
  }
  const outer=bend(turnRadius+walkWidth/2),inner=bend(turnRadius-walkWidth/2);
  const entryWalk=[[middle-walkWidth/2,porchFront],[middle+walkWidth/2,porchFront],...outer,
    [east,turnY+turnRadius+walkWidth/2],[east,turnY+turnRadius-walkWidth/2],...inner.reverse()];
  return {
    walkWidth,
    walkLength:turnY-porchFront+Math.PI*turnRadius/2+turnX-east,
    widthMark:[[middle-walkWidth/2,porchFront+3],[middle+walkWidth/2,porchFront+3]],
    join:[[east,turnY+turnRadius-walkWidth/2],[east,turnY+turnRadius+walkWidth/2]],
    driveway:[[west,faceSingle],[step,faceSingle],[step,faceDouble],[east,faceDouble],
      [east,walk(east)-4],[curbEast,curb(curbEast)],[curbWest,curb(curbWest)]],
    crossing:crossingPoints,
    porch:[[porchWest,G.house[10][1]],[G.porch[0][0],G.house[10][1]],G.porch[0],G.porch[1],
      [porchEast,porchFront],[porchWest,porchFront]],
    entryWalk
  };
}

// Procedural geometry in feet. Every asset fits its existing plan footprint.
function yardAsset3D(object, api) {
  const {face,volume,ground}=api;
  const w=object.w,d=object.h,a=rad(object.angle),c=Math.cos(a),s=Math.sin(a);
  const point=([x,y,z])=>[object.x+x*c-y*s,object.y+x*s+y*c,z];
  const panel=(pts,color)=>face(pts.map(point),color);
  const box=(x,y,z,width,depth,height,top,side='#695449')=>{
    if(width<=0||depth<=0||height<=0)return;
    const footprint=[[x,y],[x+width,y],[x+width,y+depth],[x,y+depth]].map(p=>point(p).slice(0,2));
    volume(footprint,z+height,top,[side,side],z);
  };
  const circle=(x,y,rx,ry)=>Array.from({length:24},(_,i)=>{
    const t=i*Math.PI/12;return [x+Math.cos(t)*rx,y+Math.sin(t)*ry];
  });
  const disk=(x,y,rx,ry,z,color)=>panel(circle(x,y,rx,ry).map(p=>[...p,z]),color);
  const x=-w/2,y=-d/2;
  const post=Math.min(.42,w*.055,d*.055);
  const legs=(z,h,color)=>{
    for(const u of [x,-x-post])for(const v of [y,-y-post])box(u,v,z,post,post,h,color,color);
  };
  switch(object.name){
    case 'Patio':
    case 'Walkway':
    case 'Driveway': {
      const tones=object.name==='Driveway'?['#b8b6ad','#b1afa6','#bdbbb2']:['#baa690','#b3a08b','#c2b09b','#bda993'];
      const cols=Math.max(1,Math.min(18,Math.ceil(w/3))),rows=Math.max(1,Math.min(16,Math.ceil(d/3)));
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const px=x+i*w/cols,py=y+j*d/rows;
        const cell=[[px,py],[px+w/cols,py],[px+w/cols,py+d/rows],[px,py+d/rows]];
        ground(cell.map(p=>point(p).slice(0,2)),tones[(i*27+j*17+i*j)%tones.length],'#958879');
      }
      return true;
    }
    case 'Pool': {
      const coping=Math.min(.65,w*.16,d*.16);
      box(x,y,0,w,d,.23,'#d7d0bd','#999888');
      box(x+coping,y+coping,.235,w-coping*2,d-coping*2,.025,'#579ba5','#579ba5');
      for(let i=1;i<7;i++){
        const v=y+coping+i*(d-coping*2)/7;
        panel([[x+coping,v,.265],[-x-coping,v+.12,.265],[-x-coping,v+.16,.265],[x+coping,v+.04,.265]],'#8dbdc3');
      }
      return true;
    }
    case 'Garden bed':
    case 'Sandbox': {
      const rim=Math.min(.35,w*.15,d*.15),garden=object.name==='Garden bed';
      box(x,y,0,w,d,garden?1.45:.65,'#9f8060','#7f654b');
      box(x+rim,y+rim,garden?1.455:.655,w-2*rim,d-2*rim,.013,garden?'#5f523e':'#dbc193');
      if(garden)for(let i=1;i<=5;i++)for(let j=1;j<=3;j++){
        const patchX=x+i*w/6,patchY=y+j*d/4;
        disk(patchX,patchY,w*.055,d*.075,1.57,'#7b9951');
      }
      return true;
    }
    case 'Pickleball lines':
    case 'Pickleball with runoff':
    case 'Pickleball practice':
    case 'Basketball half court': {
      const tennis=object.name!=='Basketball half court';
      const runoff=object.name==='Pickleball with runoff';
      const px=x*(runoff?44/60:1),py=y*(runoff?20/30:1);
      const stripe=Math.min(.14,w*.03,d*.03);
      const tile=(a,b,width,depth,color)=>ground([[a,b],[a+width,b],[a+width,b+depth],[a,b+depth]].map(q=>point(q).slice(0,2)),color);
      tile(x,y,w,d,'#648075');
      tile(px,py,-px*2,-py*2,'#779189');
      for(const v of [py,-py-stripe])tile(px,v,-px*2,stripe,'#e6e6d6');
      for(const u of [px,-px-stripe])tile(u,py,stripe,-py*2,'#e6e6d6');
      if(tennis){
        for(const u of [px*14/44,-px*14/44])tile(u,py,stripe,-py*2,'#e6e6d6');
        for(const [u,v] of [[px,px*14/44],[-px*14/44,-px]])tile(u,0,v-u,stripe,'#e6e6d6');
        panel([[0,py,.05],[0,-py,.05],[0,-py,2.9],[0,py,2.9]],'#374b44a0');
      }else{
        tile(px,py*.38,-px*.42,-py*.76,'#a7ac94');
        box(px,0,0,post,post,10,'#c7d3c5','#536052');
      }
      return true;
    }
    case 'Hot tub': {
      const rim=Math.min(.55,w*.16,d*.16);
      box(x,y,0,w,d,2.85,'#6e6861','#544b42');
      box(x,y,2.86,w,d,.12,'#d8d4c8','#918e84');
      box(x+rim,y+rim,2.99,w-rim*2,d-rim*2,.02,'#3f828b','#3f828b');
      for(let i=0;i<5;i++){
        const v=y+rim+(i+1)*(d-rim*2)/6;
        panel([[x+rim,v,3.02],[-x-rim,v+.16,3.02],[-x-rim,v+.21,3.02],[x+rim,v+.05,3.02]],'#91c1c1');
      }
      return true;
    }
    case 'Pergola': {
      legs(0,8.35,'#665244');
      const beam=Math.min(.45,d*.13);
      for(const v of [y,-y-beam])box(x,v,8,w,beam,.65,'#896d50','#634d3c');
      for(let i=0;i<9;i++)box(x+i*(w-post)/8,y,8.65,post,d,.32,'#9b7a56','#70573f');
      return true;
    }
    case 'Playset': {
      const u=x+w*.60,towerW=w*.40,towerD=d*.52,wood='#96704e';
      for(const px of [u,u+towerW-post])for(const py of [y,y+towerD-post])box(px,py,0,post,post,7,wood,wood);
      box(u,y,3.7,towerW,towerD,.24,'#b2895f',wood);
      const m=u+towerW/2;
      panel([[u,y,7],[m,y,9],[m,y+towerD,9],[u,y+towerD,7]],'#47705a');
      panel([[u+towerW,y,7],[m,y,9],[m,y+towerD,9],[u+towerW,y+towerD,7]],'#385543');
      panel([[x+w*.29,-y,.15],[x+w*.49,-y,.15],[x+w*.83,y+towerD,3.9],[x+w*.65,y+towerD,3.9]],'#7da249');
      box(x,y+.14*d,6.3,.64*w,post,.25,wood,wood);
      box(x,y+.14*d,0,post,post,6.3,wood,wood);
      for(const swing of [.20,.43]){
        const sx=x+w*swing, sy=y+.14*d;
        box(sx,sy,1.8,.13*w,Math.min(.7,d*.14),.15,'#333d37','#252f2a');
        for(const wire of [sx,sx+.13*w])box(wire,sy,1.95,.045,.045,4.35,'#c4bfb0','#aaa799');
      }
      return true;
    }
    case 'Dining table':
    case 'Lounge chair': {
      const lounge=object.name==='Lounge chair', z=lounge?1.15:2.42;
      const inset=lounge?0:.16;
      const deckW=w*(1-inset*2), deckD=d*(1-inset*2);
      const px=-deckW/2,py=-deckD/2;
      for(const u of [px,px+deckW-post])for(const v of [py,py+deckD-post])box(u,v,0,post,post,z,'#534e40','#554b3e');
      box(px,py,z,deckW,deckD,.12,lounge?'#ddd4bb':'#a47d56');
      if(lounge)panel([[x,y,1.27],[x+w*.35,y,1.27],[x+w*.35,-y,1.27],[x,-y,1.27]].map(([u,v,h],i)=>[u,v,h+(i===0||i===3?.88:0)]),'#f0dfc0');
      else for(const direction of [-1,1])for(const u of [-w*.3,w*.03]){
        const v=direction<0?y:-y-d*.20;
        box(u,v,.08,w*.24,d*.20,1.25,'#9c7957');
        box(u,direction<0?v:v+d*.16,1.32,w*.24,d*.04,1.35,'#8b6b50');
      }
      return true;
    }
    case 'Trampoline':
    case 'Fire circle': {
      const fire=object.name==='Fire circle', z=fire?.8:2.6;
      const rim=fire?[.24,.24]:[.5,.5];
      const ring=circle(0,0,w*rim[0],d*rim[1]).map(p=>point(p).slice(0,2));
      volume(ring,z,fire?'#aa9885':'#678173',fire?['#8f7b68','#746756']:['#485852','#485852'],fire?0:2.30);
      disk(0,0,w*rim[0]*.82,d*rim[1]*.82,z+.02,fire?'#493a31':'#283633');
      if(fire){
        for(const u of [-w*.43,w*.27])box(u,-d*.16,0,w*.16,d*.22,1.4,'#b49d7e');
      }else{
        for(const [u,v] of circle(0,0,w*.45,d*.45).filter((_,i)=>i%4===0))box(u-post/2,v-post/2,0,post,post,7,'#8d9186','#757d73');
      }
      return true;
    }
    case 'Fence':
      for(let i=0;i<Math.min(100,Math.ceil(w/1.1));i++){
        const count=Math.min(100,Math.ceil(w/1.1));
        box(x+i*w/count,y,0,w/count*.93,d,5.7+(i%3)*.1,'#a88a65','#856747');
      }
      return true;
    case 'Shed':
    case 'Playhouse': {
      const height=object.name==='Shed'?6.6:5.0;
      box(x,y,0,w,d,height,'#726b55','#9f8e73');
      panel([[x,y,height],[0,y,height+1.5],[0,-y,height+1.5],[x,-y,height]],'#414c46');
      panel([[-x,y,height],[0,y,height+1.5],[0,-y,height+1.5],[-x,-y,height]],'#526156');
      for(const v of [y,-y])panel([[x,v,height],[-x,v,height],[0,v,height+1.5]],'#a79879');
      return true;
    }
    default:return false;
  }
}

