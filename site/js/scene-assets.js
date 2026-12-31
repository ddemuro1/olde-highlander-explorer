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
// onto the matching plan wall. Openings: [u along the wall from its first corner, sill z, width, height, panes, style].
const exterior3D={
  siding:['#867766','#726454'], sidingJoint:'#685b4d',
  roof:['#333437','#3e3f42','#2d2e30'], trim:'#2f2f30',
  // Pale, warm white ashlar in mixed course heights, as selected and as drawn on A-4.00.
  stone:['#dcd6ca','#ebe7de','#d0c8b9','#e3ded3','#d6d0c3'], stoneMortar:'#bdb6a8', stoneSill:'#cfc9bc',
  // Stone veneer and sill per A-4.00: wainscot on the front walls and garage piers, 1'-0" returns on the sides.
  stoneHeight:2.67,
  entry:'#865439', garage:'#624832',
  // Positions from the window tags on A-2.00/A-2.50 (11/19/2026) and heights from A-4.00/A-4.50:
  // first-floor heads 6'-11 3/8" (7'-11 3/8" in the primary bedroom), second-floor heads 17'-1".
  openings:{
    // Rear: primary 2660 SH / 3060 FX / 2660 SH; dinette 2860 / 3860 / 2860; second primary 2850 / 3850 / 2850.
    '0,1':[[2.83,1.95,7.94,6,3,'rear'],[20.12,1.7,9,6,3,'rear'],[20.43,12.1,9,5,3,'rear']],
    // Great room rear: 2860 / 3860 / 2860 below, 2840 / 3840 / 2840 above.
    '2,3':[[4.04,1.7,9,6.2,3,'rear'],[4.07,9.6,9,4.0,3,'rear']],
    // A-2.00 shows the slider on the east-facing dinette return (1→2).
    '1,2':[[.68,0,6,6+8/12,2,'slider'],[.68,6.85,6,1.5,1,'transom']],
    // Great room east (A-4.50): tall windows below the 2840 FX upper row; the 2840 at the stair.
    '3,4':[[2.34,1.8,2.67,6,1,'side'],[2.34,9.2,2.67,4,1,'side'],[14.72,1.8,2.67,6,1,'side'],[14.72,9.2,2.67,4,1,'side'],[22.0,.35,2.67,4,1,'side'],[22.0,9.2,2.67,4,1,'side']],
    // Study east: two 2830 FX.
    '5,6':[[1.26,4.0,2.67,3,1,'side'],[11.1,4.0,2.67,3,1,'side']],
    // Study front: TW 2850 SH.
    '6,7':[[3.47,1.95,5.46,5,2,'front']],
    // Dining TW 2850 and bedroom 4 above it in the stone gable.
    '10,11':[[3.1,1.95,5.46,5,2,'front'],[3.1,12.1,5.46,5,2,'front']],
    // West wall, north from the garage corner. First floor from A-101, head 6'-11 3/8" (A-4.50 left elevation): one 2020 AW in the
    // laundry, one between the bath sinks, two 2830 FX flanking the primary bed. Second floor: bedrooms 3 and 2 TW 2850 (A-2.50).
    '17,0':[[5.68,4.948,2.0,2.0,1,'side'],[15.73,4.948,2.0,2.0,1,'side'],[21.67,3.948,2.67,3.0,1,'side'],[31.87,3.948,2.67,3.0,1,'side'],[1.08,12.03,5.25,5.0,2,'side'],[12.58,12.03,5.125,5.0,2,'side']],
    // Foyer 2840 in the upper wall behind the porch.
    'foyer':[[2.58,13.03,2.67,4.0,1,'front']]
  },
  garageDoors:[8,18]
};

// Roof and wall massing from the 11/19/2026 construction set: A-3.00 roof plan, A-4.00/A-4.50 elevations,
// T.O. roof 27'-8 3/4". Plan feet: x east, y south, origin at the flex-room west wall and the rear wall
// (world G.house[16][0], G.house[0][1]). Each block is a gable (or the porch's shed with a hip): rect is
// the roof outline with its overhangs, body is the enclosed volume under it. The roof is the highest block
// at each point; a one-storey block (lower rank) stays visible under a taller block's overhang.
// The porch roof is 3/12 and 2 ft deeper per Change Order #6.
const birchwoodMassing=(()=>{
  const p8=8/12,p10=10/12,p3=3/12;
  const alongX=(r,z,p)=>[[0,p,z-p*r],[0,-p,z+p*r]]; // ridge runs east-west at y=r
  const alongY=(r,z,p)=>[[p,0,z-p*r],[-p,0,z+p*r]]; // ridge runs north-south at x=r
  const blocks=[
    {name:'main',rank:3,rect:[11.34,-.92,44,40.92],body:[11.875,0,44,40.125],planes:alongX(26.86,27.73,p8),open:'NWS'},
    {name:'mainEast',rank:3,rect:[44,7.08,52,40.92],body:[44,8,52,40.125],planes:alongX(26.86,27.73,p8),open:'NES'},
    {name:'rear',rank:3,rect:[28.92,-.67,44.92,20.8],body:[29.75,0,44,20.8],planes:alongY(36.92,23.69,p8),open:'NWE'},
    {name:'great',rank:3,rect:[52,7.08,62.67,35.92],body:[52,8,62,35.125],planes:alongX(24.36,26.07,p8),open:'NES'},
    {name:'front',rank:3,rect:[31.08,27.68,52.25,44.67],body:[31.875,27.68,51.375,44.125],planes:alongY(41.67,27.18,p10),open:'WES'},
    {name:'stone',rank:2,rect:[31.08,44.125,45,49.67],body:[31.875,44.125,44,49.125],planes:alongY(38.04,24.16,p10),open:'WES',vent:[38.04,49.125]},
    {name:'study',rank:1,rect:[50.2,35.125,64,49.67],body:[50.88,34.54,63.33,49],planes:alongY(57.1,15.06,p10),open:'WES',vent:[57.1,49]},
    {name:'garage',rank:1,rect:[-.66,34.42,21.84,57.42],body:[0,35.33,21.84,56.5],planes:alongX(45.92,16.77,p8),open:'NWS'},
    {name:'garageFront',rank:1,rect:[10.34,40,33.34,62.67],body:[11,40.125,32.67,62],planes:alongY(21.84,18.68,p10),open:'WES',vent:[21.84,62]},
    {name:'porch',rank:1,rect:[32.67,43.63,51.88,56.92],body:[32.67,43.63,50.88,55.67],planes:[[0,-p3,9+56.92*p3],[-p3,0,9+51.88*p3]],open:'SE'}
  ];
  const named=Object.fromEntries(blocks.map(b=>[b.name,b]));
  // Second-floor walls that stand back from the first-floor outline, oriented with the outside on the left
  // (y down): from the roof below them up to the roof above.
  const upper=[
    {a:[11.875,40.125],b:[11.875,35.33],below:['garage','garageFront'],above:['main']},
    {a:[31.875,40.125],b:[11.875,40.125],below:['garage','garageFront'],above:['main']},
    {a:[31.875,49.125],b:[31.875,40.125],below:['garageFront','porch'],above:['stone','front']},
    {a:[32.67,49.125],b:[31.875,49.125],below:['garageFront','porch'],above:['stone']},
    {a:[51.375,44.125],b:[31.875,44.125],below:['stone','porch','study'],above:['front'],openings:'foyer'},
    {a:[51.375,35.125],b:[51.375,44.125],below:['study'],above:['front']},
    {a:[62,35.125],b:[51.375,35.125],below:['study'],above:['great','mainEast','front']},
    {a:[52,7.08],b:[52,35.92],below:['great'],above:['mainEast']},
    {a:[29.75,14],b:[29.75,0],below:['main'],above:['rear']}
  ];
  const at=([A,B,C],x,y)=>A*x+B*y+C;
  const surf=(b,x,y)=>Math.min(...b.planes.map(q=>at(q,x,y)));
  const inRect=(r,x,y,t=.01)=>x>=r[0]-t&&x<=r[2]+t&&y>=r[1]-t&&y<=r[3]+t;
  const top=(list,key,x,y)=>{let z=-Infinity;for(const b of list)if(inRect(b[key],x,y))z=Math.max(z,surf(b,x,y));return z;};
  // Sutherland-Hodgman against a*x+b*y+c>=0.
  const clip=(poly,[a,b,c])=>{
    const out=[];
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],fp=a*p[0]+b*p[1]+c,fq=a*q[0]+b*q[1]+c;
      if(fp>=0)out.push(p);
      if((fp>=0)!==(fq>=0)){const t=fp/(fp-fq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
    }
    return out;
  };
  const area=poly=>Math.abs(poly.reduce((s,p,i)=>{const q=poly[(i+1)%poly.length];return s+p[0]*q[1]-p[1]*q[0];},0))/2;
  const halves=([x0,y0,x1,y1])=>[[1,0,-x0],[-1,0,x1],[0,1,-y0],[0,-1,y1]];
  // poly minus the convex region where every half-plane holds: convex, disjoint pieces.
  const subtract=(poly,region)=>{
    const out=[];let rest=poly;
    for(const h of region){
      const outside=clip(rest,h.map(v=>-v));
      if(outside.length>2&&area(outside)>1e-4)out.push(outside);
      rest=clip(rest,h);
      if(rest.length<3||area(rest)<1e-6)return out;
    }
    return out;
  };
  let cache=null;
  function pieces(){
    if(cache)return cache;
    cache=[];
    blocks.forEach((b,i)=>b.planes.forEach((P,k)=>{
      let poly=halves(b.rect).reduce((p,h)=>clip(p,h),[[b.rect[0],b.rect[1]],[b.rect[2],b.rect[1]],[b.rect[2],b.rect[3]],[b.rect[0],b.rect[3]]]);
      b.planes.forEach((Q,m)=>{if(m!==k)poly=clip(poly,[Q[0]-P[0],Q[1]-P[1],Q[2]-P[2]]);});
      let parts=poly.length>2&&area(poly)>1e-4?[poly]:[];
      blocks.forEach((o,j)=>{
        if(j===i||!parts.length)return;
        const eps=j<i?-1e-3:1e-3;
        const region=[...halves(b.rank<o.rank?o.body:o.rect),...o.planes.map(Q=>[Q[0]-P[0],Q[1]-P[1],Q[2]-P[2]-eps])];
        parts=parts.flatMap(p=>subtract(p,region));
      });
      for(const p of parts)cache.push({block:b,plane:P,tone:(i+k)%3,poly:p,axis:Math.abs(P[0])>Math.abs(P[1])?'yx':'xy'});
    }));
    return cache;
  }
  // Fascia runs along every piece edge that lies on an open side of its block's outline.
  function eaves(){
    const out=[];
    for(const piece of pieces()){
      const r=piece.block.rect,open=piece.block.open,poly=piece.poly;
      for(let i=0;i<poly.length;i++){
        const p=poly[i],q=poly[(i+1)%poly.length];
        if(Math.hypot(q[0]-p[0],q[1]-p[1])<.05)continue;
        const on=(v,w)=>Math.abs(v-w)<1e-3;
        const side=on(p[1],r[1])&&on(q[1],r[1])?'N':on(p[1],r[3])&&on(q[1],r[3])?'S':on(p[0],r[0])&&on(q[0],r[0])?'W':on(p[0],r[2])&&on(q[0],r[2])?'E':'';
        if(side&&open.includes(side))out.push([[...p,at(piece.plane,...p)],[...q,at(piece.plane,...q)]]);
      }
    }
    return out;
  }
  const origin=()=>[G.house[16][0],G.house[0][1]];
  const world=([x,y,...z])=>{const o=origin();return [x+o[0],y+o[1],...z];};
  const plan=([x,y])=>{const o=origin();return [x-o[0],y-o[1]];};
  // Height of the roof over a first-floor wall: the tallest block whose body holds the point.
  const wallTop=(x,y)=>{const [u,v]=plan([x,y]),z=top(blocks,'body',u,v);return Number.isFinite(z)?z:9.09;};
  // Profile [[u,z]...] of f along a->b (world), sampled finely and simplified.
  function profile(a,b,f,step=.1){
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.ceil(L/step)),pts=[];
    for(let i=0;i<=n;i++){
      const u=Math.min(Math.max(L*i/n,.02),L-.02),t=u/L;
      pts.push([L*i/n,f(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)]);
    }
    const keep=[pts[0]];
    for(let i=1;i<pts.length-1;i++){
      const p=keep.at(-1),q=pts[i],r=pts[i+1];
      const z=p[1]+(r[1]-p[1])*(q[0]-p[0])/(r[0]-p[0]);
      if(Math.abs(z-q[1])>.004||!Number.isFinite(q[1])!==!Number.isFinite(p[1]))keep.push(q);
    }
    keep.push(pts.at(-1));
    return keep;
  }
  function upperWalls(){
    return upper.map(w=>{
      const a=world(w.a),b=world(w.b);
      const lo=(x,y)=>{const [u,v]=plan([x,y]),z=top(w.below.map(n=>named[n]),'rect',u,v);return Number.isFinite(z)?z:0;};
      const hi=(x,y)=>{const [u,v]=plan([x,y]);return top(w.above.map(n=>named[n]),'rect',u,v);};
      return {a,b,bottom:profile(a,b,lo),top:profile(a,b,(x,y)=>Math.max(hi(x,y),lo(x,y))),openings:w.openings};
    });
  }
  const vents=()=>blocks.filter(b=>b.vent).map(b=>{const [x,y]=b.vent;return {at:world([x,y]),peak:surf(b,x,y)};});
  return {blocks,pieces,eaves,world,plan,wallTop,profile,upperWalls,vents,peak:27.73};
})();

// Roof surfaces, fascia and gable vents. Walls are drawn by render3d.js from the same blocks.
function birchwoodRoof(face) {
  const C=exterior3D,M=birchwoodMassing;
  for(const piece of M.pieces()){
    const item=face(piece.poly.map(([x,y])=>M.world([x,y,piece.plane[0]*x+piece.plane[1]*y+piece.plane[2]])),C.roof[piece.tone]);
    item.material='roof';item.axis=piece.axis;
  }
  for(const [p,q] of M.eaves()){
    const a=M.world(p),b=M.world(q);
    face([a,b,[b[0],b[1],b[2]-.29],[a[0],a[1],a[2]-.29]],C.trim);
  }
  for(const {at:[x,y0],peak} of M.vents()){
    const y=y0+.07,peakZ=peak-1.1,width=3.4,height=1.4;
    face([[x,y,peakZ],[x+width/2,y,peakZ-height],[x-width/2,y,peakZ-height]],'#1b1c1d','detail');
    for(let i=1;i<=4;i++){
      const v=i/5,z=peakZ-height*v,r=width*v/2;
      face([[x-r,y+.003,z],[x+r,y+.003,z],[x+r,y+.003,z-.031],[x-r,y+.003,z-.031]],'#4b4c4d','detail');
    }
  }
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

