/* Olde Highlander Explorer: hill.js. Loaded in order by index.html; classic script sharing global scope. */
/* Adventure Hill scenery. Positions are traced from the City's Hillside Activities Exhibit
   (EHA1.1, preliminary, about 8 ft). Heights are estimates. Colors, ropes, nets, play pieces
   and furnishings are illustrative. social.activities.basis records which is which. */
const hillSite=social.activities;
const hillColors={turf:'#8fb571',golf:'#89b073',gravel:'#c9c2ae',slideTurf:'#5e9c5a',deck:'#c4a674',
  wood:'#8a6a48',woodDark:'#5f4a35',rope:'#d8c7a0',steel:'#565f61',red:'#c8443c',blue:'#2f67b4'};
// The "General Walking Corridor" routes on exhibit EHA1.1 (dashed bands on natural grass, not a paved surface):
// down the east side of the aerial trek, along the lane between the bounce pillows and the games, and around the
// toddler area. Centerlines traced by eye from the sheet and checked against it in the same registration as the
// rest of the hill (within a few feet); the 14 ft width and the worn stone-dust finish are illustrative (the sheet shows natural grass; the tint only makes the routes readable).
const hillCorridorWidth=14;
const hillCorridors=[
  [[863.8,1261.1],[871.6,1287.8],[880.3,1314.4],[888,1334.6],[893.8,1350.2]],
  [[893.8,1350.2],[959.5,1357.9],[1023.2,1362.1],[1049.1,1365.4],[1089.8,1369.4]],
  [[896.7,1359.9],[967,1365.2]],[[967,1365.2],[964.5,1411.9]],
  [[904,1414.1],[964.6,1418.4]],[[896.7,1359.9],[904.4,1414.1]]
];
// A straight run as a rectangle, reaching half a width past each end so runs that meet at a corner overlap.
function hillStrip([a,b],width){
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/length,uy=(b[1]-a[1])/length,h=width/2;
  const start=[a[0]-ux*h,a[1]-uy*h],end=[b[0]+ux*h,b[1]+uy*h];
  return [[start[0]-uy*h,start[1]+ux*h],[end[0]-uy*h,end[1]+ux*h],[end[0]+uy*h,end[1]-ux*h],[start[0]+uy*h,start[1]-ux*h]];
}
const hillWalkStrips=hillCorridors.flatMap(path=>path.slice(1).map((p,i)=>hillStrip([path[i],p],hillCorridorWidth)));
// Getting up to the slides. EHA1.1 draws no steps or ramp (the start platforms sit at grade, about half a foot up), so this is an
// inferred route: in from the west walking corridor at the park's west fence, up along the west edge of the lanes to the first
// start platform, then on up the west side of the park to the second. Width and finish are illustrative.
const hillSlideAccess=[
  [[964.6,1418.4],[979,1422],[980,1450],[980.5,1480],[985,1490]],
  [[985,1490],[999,1512],[1006,1540],[1008,1590],[1019,1607]]
];
const hillSlideStrips=hillSlideAccess.flatMap(path=>path.slice(1).map((p,i)=>hillStrip([path[i],p],5.5)));
const hillSlideEdges=hillSlideAccess.flatMap(path=>path.slice(1).map((p,i)=>hillStrip([path[i],p],7.6)));
hillColors.walkway='#dbd0ae';hillColors.walkwayEdge='#a59a78';
const hillWalkEdges=hillCorridors.flatMap(path=>path.slice(1).map((p,i)=>hillStrip([path[i],p],hillCorridorWidth+2.4)));
// Ground finishes, back to front. The 2D map and both 3D renderers share this list.
const hillSurfaces=[
  [hillSite.fence,hillColors.turf],[hillSite.golfArea,hillColors.golf],
  ...hillWalkEdges.map(strip=>[strip,hillColors.walkwayEdge]),
  ...hillWalkStrips.map(strip=>[strip,hillColors.walkway]),
  [hillSite.slidePark,hillColors.slideTurf],[hillSite.checkIn.turf,hillColors.slideTurf],
  ...hillSlideEdges.map(strip=>[strip,hillColors.walkwayEdge]),
  ...hillSlideStrips.map(strip=>[strip,hillColors.walkway]),
  [hillSite.trek.pad,hillColors.gravel],[hillSite.climb.pad,hillColors.gravel],
  [hillSite.toddler,hillColors.gravel],[hillSite.bounce.gravel,hillColors.gravel]
];
const hillLerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
// A point inside a four-cornered shape listed in order around its edge.
const hillQuad=(q,u,v)=>hillLerp(hillLerp(q[0],q[1],u),hillLerp(q[3],q[2],u),v);
const hillAround=([x,y],radius,count,turn=0)=>Array.from({length:count},(_,i)=>{
  const a=turn+i*Math.PI*2/count;
  return [x+Math.cos(a)*radius,y+Math.sin(a)*radius];
});
const hillBayCentre=bay=>centerOf(bay.map(i=>hillSite.trek.posts[i]));
// Nets sit under the north bays and low ropes under the bays just south of them (page 97 labels).
const hillNetBays=hillSite.trek.bays.filter(bay=>dist(hillBayCentre(bay),[806,1262])<48);
const hillLowBays=hillSite.trek.bays.filter(bay=>!hillNetBays.includes(bay)&&dist(hillBayCentre(bay),[823,1363])<48);
const hillEnclosed=new Map(hillSite.enclosed);
const hillSolids=[hillSite.checkIn.ticket,hillSite.checkIn.iceCream,hillSite.storage.gear,hillSite.storage.tubes];

// Ground canvas for the enhanced renderer, 2 px per foot.
let hillGroundCache=null;
function hillGround(){
  if(hillGroundCache)return hillGroundCache;
  const xs=hillSite.fence.map(p=>p[0]),ys=hillSite.fence.map(p=>p[1]);
  const west=Math.min(...xs),north=Math.min(...ys),scale=2;
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil((Math.max(...xs)-west)*scale);canvas.height=Math.ceil((Math.max(...ys)-north)*scale);
  const g=canvas.getContext('2d');
  g.setTransform(scale,0,0,scale,-west*scale,-north*scale);
  for(const [ring,color] of hillSurfaces){
    g.beginPath();ring.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();
    g.fillStyle=color;g.fill();
  }
  const matrix=[1/scale,0,0,1/scale,west,north];
  const corners=[[0,0],[canvas.width,0],[canvas.width,canvas.height],[0,canvas.height]]
    .map(([u,v])=>[west+u/scale,north+v/scale]);
  return hillGroundCache={canvas,matrix,corners};
}

// ---------- 2D map ----------
function drawHillPlan(){
  for(const [ring,color] of hillSurfaces)poly(ring,color);
  line(hillSite.fence,'#6e5a3e',1.2,[5,3],true);
  line(hillSite.slidePark,'#6e5a3e',.8,[3,3],true);
  const {posts,bays}=hillSite.trek;
  for(const bay of bays){
    const ring=bay.map(i=>posts[i]);
    poly(ring,'#a98f6838','#6f5536',1);
    line([ring[0],ring[2]],'#6f5536',.5);line([ring[1],ring[3]],'#6f5536',.5);
  }
  const dot=(p,r,color)=>poly(hillAround(p,r,8),color);
  for(const p of posts)dot(p,2,hillColors.woodDark);
  const {playground}=hillSite;
  line([playground.tower,playground.slideEnd],'#d9a13b',3);
  poly(hillAround(playground.tower,playground.towerRadius,8),'#b98d55','#6f5536',1);
  poly(hillAround(playground.spider,playground.spiderRadius,5,-Math.PI/2),'#00000000','#4f5a5c',1);
  for(const p of hillAround(playground.spider,playground.spiderRadius,5,-Math.PI/2))line([playground.spider,p],'#4f5a5c',.6);
  const climb=hillSite.climb.posts;
  for(const [row,column] of [[1,0],[1,2],[2,1]])line([climb[row][column],climb[row][column+1]],'#8d5b45',3);
  for(const p of climb.flat())dot(p,1.8,hillColors.woodDark);
  const net=hillSite.hillClimb.net;
  poly(net,'#00000000',hillColors.woodDark,.8);
  for(let i=1;i<14;i++)line([hillLerp(net[0],net[3],i/14),hillLerp(net[1],net[2],i/14)],hillColors.woodDark,.5);
  for(const p of hillSite.hillClimb.rings)poly(hillAround(p,hillSite.hillClimb.ringRadius,16),'#00000000',hillColors.woodDark,1);
  for(const pillow of hillSite.bounce.pillows)for(let i=0;i<6;i++){
    poly([hillQuad(pillow,i/6,0),hillQuad(pillow,(i+1)/6,0),hillQuad(pillow,(i+1)/6,1),hillQuad(pillow,i/6,1)],
      i%2?hillColors.blue:hillColors.red);
  }
  for(const strip of hillSite.games)poly(strip,'#b08a5b','#5f4a35',.7);
  const {ticket,iceCream}=hillSite.checkIn;
  for(const ring of [ticket,iceCream])poly(ring,'#34383a','#d9d5c6',.7);
  for(const ring of Object.values(hillSite.storage))poly(ring,'#8c9293','#4b5254',.7);
  for(const ring of hillSite.platforms)poly(ring,hillColors.deck,hillColors.woodDark,.8);
  for(const p of hillSite.tables){poly(hillAround(p,4.5,4,.1),'#e8dcc0','#7b6a4f',.6);}
  for(const [index,lane] of social.slides.entries()){
    line(lane,slideBlue,3.5);
    const share=hillEnclosed.get(index);
    if(share){
      const [a,,b]=lane;
      line([a,hillLerp(a,b,share)],'#15466f',3.5);
    }
  }
  for(const ring of [hillSite.roofWalk.lawn,...hillSite.roofWalk.walks])
    poly(ring,ring===hillSite.roofWalk.lawn?hillColors.slideTurf:hillColors.gravel,'#9d9c8e',.3);
  for(const p of hillSite.poles.points)dot(p,1.6,'#343c3e');
}
function drawHillLabels(){
  const {checkIn,bounce,climb,trek}=hillSite;
  const text=(value,p,size=9)=>label(value,...p,size/s,'#1f3527',true);
  text('Aerial trek & net park',hillBayCentre(trek.bays[2]),10);
  text('TUBE SLIDES',mid(social.slides[2][1],social.slides[2][2]),10);
  text('Mini golf',[1180,1470],10);
  text('Climbing walls',centerOf(climb.pad),10);
  text('Bounce pillows',centerOf(bounce.gravel),10);
  if(s<1)return;
  text('Playground',[868,1352]);
  text('Low ropes below',hillBayCentre(hillLowBays[0]||trek.bays[4]));
  text('Toddler area',centerOf(hillSite.toddler));
  text('Walking corridor',hillLerp(hillCorridors[1][1],hillCorridors[1][2],.5),8);
  text('Hill climbing',[936,1486]);
  text('Games',centerOf(hillSite.games[3]));
  text('Tickets & ice cream',centerOf(checkIn.ticket));
  text('Picnic turf',centerOf(checkIn.turf));
  text('Gear & tube storage',[940,1555]);
}

// ---------- 3D ----------
// face takes points as [x, y, height above the ground under that point].
function hillKit(face,terrain){
  const add=(points,color)=>face(points,color,'detail');
  const ground=p=>terrain(p[0],p[1]);
  const level=(p,z)=>[p[0],p[1],z-ground(p)];           // z is an absolute scene height
  const over=(p,h)=>[p[0],p[1],h];                      // h is above the local ground
  // An upright strip between two 3D points, `depth` tall.
  const rail=(a,b,depth,color)=>add([a,b,[b[0],b[1],b[2]+depth],[a[0],a[1],a[2]+depth]],color);
  const post=(p,from,to,width,color)=>{
    const ring=hillAround(p,width,4,Math.PI/4),base=ground(p);
    for(const [a,b] of edges(ring))add([level(a,base+from),level(b,base+from),level(b,base+to),level(a,base+to)],color);
  };
  const box=(ring,height,wall,cap,lift=0)=>{
    const top=Math.max(...ring.map(ground))+height+lift;
    for(const [a,b] of edges(ring))add([over(a,lift),over(b,lift),level(b,top),level(a,top)],wall);
    add(ring.map(p=>level(p,top)),cap);
  };
  // A line laid along the slope.
  const follow=(a,b,h,depth,color,step=9)=>{
    const n=Math.max(1,Math.ceil(dist(a,b)/step));
    for(let i=0;i<n;i++)rail(over(hillLerp(a,b,i/n),h),over(hillLerp(a,b,(i+1)/n),h),depth,color);
  };
  return {add,ground,level,over,rail,post,box,follow};
}

function drawHillSlides(face,terrain){
  const kit=hillKit(face,terrain);
  for(const [index,lane] of social.slides.entries()){
    const share=hillEnclosed.get(index)||0,dark=index%2;
    const blues=dark?['#175487','#1d649f','#2f7ab4','#256ba6','#1b5d95','#144a7a']:
      ['#3a8ccc','#4a9ed9','#6bb7e6','#58a6da','#4594cc','#357fb8'];
    for(const [segment,[a,b]] of openEdges(lane).entries()){
      const pieces=Math.ceil(dist(a,b)/8);
      const dx=(b[1]-a[1])/dist(a,b)*1.9,dy=(a[0]-b[0])/dist(a,b)*1.9;
      const vertex=(t,side,z)=>[a[0]+(b[0]-a[0])*t+side*dx,a[1]+(b[1]-a[1])*t+side*dy,z];
      for(let k=0;k<pieces;k++){
        const t=k/pieces,u=(k+1)/pieces;
        kit.add([vertex(t,-1,.7),vertex(u,-1,.7),vertex(u,1,.7),vertex(t,1,.7)],dark?'#1f6aa8':'#3592d4');
        if((segment+(t+u)/2)/(lane.length-1)<share){
          for(let panel=0;panel<6;panel++){
            const arch=(v,n)=>vertex(v,Math.cos(n*Math.PI/6),1.54+2*Math.sin(n*Math.PI/6));
            const piece=kit.add([arch(t,panel),arch(u,panel),arch(u,panel+1),arch(t,panel+1)],blues[panel]);
            // The slide ride opens its own lanes up while it runs.
            if(typeof SlideScene!=='undefined'&&SlideScene.mapLanes.includes(index))piece.material='ridetube';
          }
        }
        for(const side of [-1,1])kit.add([vertex(t,side,.7),vertex(u,side,.7),vertex(u,side,1.55),vertex(t,side,1.55)],
          side<0?'#123f69':dark?'#2b7fc0':'#55ace3');
      }
    }
  }
  // Start platforms sit just uphill of each bank.
  for(const ring of hillSite.platforms){
    for(let i=0;i<8;i++){
      const quad=[hillQuad(ring,i/8,0),hillQuad(ring,(i+1)/8,0),hillQuad(ring,(i+1)/8,1),hillQuad(ring,i/8,1)];
      kit.add(quad.map(p=>kit.over(p,.55)),i%2?hillColors.deck:'#b89a69');
    }
    const back=[ring[3],ring[2]];
    for(let i=0;i<=6;i++)kit.post(hillLerp(...back,i/6),0,4,.25,hillColors.woodDark);
    for(const h of [2.4,3.8])kit.follow(...back,h,.25,hillColors.wood);
  }
}

function drawHillTrek(kit){
  const {posts,bays,levels,height}=hillSite.trek;
  for(const p of posts){
    kit.post(p,0,height,.85,hillColors.wood);
    kit.post(p,height,height+.5,1.05,hillColors.woodDark);
  }
  // Neighboring bays share sides, so each side is drawn once.
  const drawn=new Set();
  for(const [index,bay] of bays.entries()){
    const ring=bay.map(i=>posts[i]);
    const base=ring.reduce((sum,p)=>sum+kit.ground(p),0)/4;
    for(const [tier,rise] of levels.entries()){
      const z=base+rise;
      for(const [i,[a,b]] of edges(ring).entries()){
        const key=[bay[i],bay[(i+1)%4]].sort().join('-')+'/'+tier;
        if(drawn.has(key))continue;
        drawn.add(key);
        kit.rail(kit.level(a,z),kit.level(b,z),.8,hillColors.woodDark);
        kit.rail(kit.level(a,z+5),kit.level(b,z+5),.18,hillColors.steel);
      }
      // One illustrative element crosses each bay on each level.
      const turn=(index+tier)%4;
      const from=hillLerp(ring[turn],ring[(turn+1)%4],.5),to=hillLerp(ring[(turn+2)%4],ring[(turn+3)%4],.5);
      const side=[(from[1]-to[1])/dist(from,to)*1.4,(to[0]-from[0])/dist(from,to)*1.4];
      const at=(t,k)=>kit.level(hillLerp(from,to,t).map((v,j)=>v+side[j]*k),z+.6);
      const kind=(index*2+tier)%3;
      if(kind===0)for(let j=0;j<9;j++)kit.add([at(j/9,-1),at((j+.65)/9,-1),at((j+.65)/9,1),at(j/9,1)],hillColors.deck);
      else if(kind===1)for(const k of [-.7,.7])kit.add([at(0,k-.25),at(1,k-.25),at(1,k+.25),at(0,k+.25)],hillColors.wood);
      else for(let j=1;j<7;j++)kit.add(hillAround(hillLerp(from,to,j/7),1.15,6).map(p=>kit.level(p,z+.6)),j%2?'#d8923f':hillColors.deck);
      for(const k of [-1,1])kit.rail(at(0,k),at(1,k),.15,hillColors.rope);
    }
  }
  // Net park: raised, walkable nets in two areas, lower for the youngest.
  for(const bay of hillNetBays){
    const ring=bay.map(i=>posts[i]),centre=centerOf(ring);
    const base=ring.reduce((sum,p)=>sum+kit.ground(p),0)/4;
    const young=centre[1]<1250,z=base+(young?4.5:7);
    for(let j=0;j<=5;j++){
      for(const [a,b] of [[hillQuad(ring,j/5,0),hillQuad(ring,j/5,1)],[hillQuad(ring,0,j/5),hillQuad(ring,1,j/5)]]){
        kit.rail(kit.level(a,z),kit.level(b,z),.2,young?'#e5b34c':'#55778c');
      }
    }
    for(const [a,b] of edges(ring)){
      kit.rail(kit.level(a,z),kit.level(b,z),.5,young?'#c9812f':'#3d5f75');
      kit.rail(kit.level(a,z+4),kit.level(b,z+4),.2,hillColors.rope);
      for(let j=1;j<6;j++){
        const p=hillLerp(a,b,j/6);
        kit.rail(kit.level(p,z),kit.level(hillLerp(a,b,j/6+.025),z),4,hillColors.rope);
      }
    }
  }
  // Low ropes: short posts and lines close to the ground.
  for(const bay of hillLowBays){
    const ring=bay.map(i=>posts[i]);
    const stops=[hillQuad(ring,.2,.25),hillQuad(ring,.8,.3),hillQuad(ring,.7,.75),hillQuad(ring,.25,.72)];
    for(const p of stops)kit.post(p,0,3.2,.45,hillColors.wood);
    for(const [a,b] of edges(stops)){
      kit.follow(a,b,1.3,.35,hillColors.wood);
      kit.follow(a,b,3,.15,hillColors.rope);
    }
  }
}

function drawHillClimbing(kit){
  const {posts,height}=hillSite.climb;
  const base=Math.max(...posts.flat().map(kit.ground));
  const top=base+height;
  for(const p of posts.flat())kit.post(p,0,top-kit.ground(p),.7,hillColors.wood);
  for(const [r,row] of posts.entries())for(let i=0;i<3;i++){
    kit.rail(kit.level(row[i],top-.8),kit.level(row[i+1],top-.8),.8,hillColors.woodDark);
    if(r<2)kit.rail(kit.level(row[i],top-.8),kit.level(posts[r+1][i],top-.8),.8,hillColors.woodDark);
  }
  for(const [panel,[row,column]] of [[1,0],[1,2],[2,1]].entries()){
    const a=hillLerp(posts[row][column],posts[row][column+1],.06),b=hillLerp(posts[row][column],posts[row][column+1],.94);
    const wall=top-2.5;
    kit.add([kit.over(a,0),kit.over(b,0),kit.level(b,wall),kit.level(a,wall)],['#a9876a','#8e9294','#b57a58'][panel]);
    const normal=[(a[1]-b[1])/dist(a,b),(b[0]-a[0])/dist(a,b)];
    for(const side of [-.3,.3])for(let j=0;j<22;j++){
      const t=.08+(j*.618034%1)*.84,rise=2+(j+.5)*(height-6)/22;
      const p=hillLerp(a,b,t).map((v,k)=>v+normal[k]*side),q=hillLerp(a,b,t+.035).map((v,k)=>v+normal[k]*side);
      const z=(kit.ground(a)+kit.ground(b))/2+rise;
      kit.rail(kit.level(p,z),kit.level(q,z),.7,['#e5b23d','#d3503f','#3f8bc4','#59a05a'][(j+panel)%4]);
    }
  }
  // Hill climb: a rope net laid on the slope beside three rope rings.
  const {net,rings,ringRadius}=hillSite.hillClimb;
  const length=14;
  for(let i=0;i<=length;i++)kit.rail(kit.over(hillLerp(net[0],net[3],i/length),1.2),
    kit.over(hillLerp(net[1],net[2],i/length),1.2),.3,hillColors.woodDark);
  for(let j=0;j<=4;j++)kit.follow(hillLerp(net[0],net[1],j/4),hillLerp(net[3],net[2],j/4),1.2,.2,hillColors.rope,4);
  for(const centre of rings){
    for(const [a,b] of edges(hillAround(centre,ringRadius,14)))kit.rail(kit.over(a,1.8),kit.over(b,1.8),.55,hillColors.wood);
    for(const p of hillAround(centre,ringRadius,4))kit.post(p,0,2.2,.3,hillColors.woodDark);
  }
}

function drawHillPlay(kit){
  const {tower,towerRadius,slideEnd,spider,spiderRadius}=hillSite.playground;
  const deck=kit.ground(tower)+8,ring=hillAround(tower,towerRadius,8);
  kit.add(ring.map(p=>kit.level(p,deck)),hillColors.deck);
  const peak=kit.level(tower,deck+14);
  for(const [i,[a,b]] of edges(ring).entries()){
    kit.post(a,0,deck+8-kit.ground(a),.4,hillColors.wood);
    kit.rail(kit.level(a,deck+3),kit.level(b,deck+3),.35,hillColors.woodDark);
    kit.add([kit.level(a,deck+8),kit.level(b,deck+8),peak],i%2?'#b8493f':'#d06a4c');
  }
  const dx=slideEnd[0]-tower[0],dy=slideEnd[1]-tower[1],reach=Math.hypot(dx,dy);
  const side=[-dy/reach*1.5,dx/reach*1.5];
  const chute=(t,k)=>{
    const p=hillLerp(tower,slideEnd,.4+t*.6).map((v,j)=>v+side[j]*k);
    return kit.level(p,deck+(kit.ground(slideEnd)+1-deck)*t);
  };
  for(let i=0;i<5;i++){
    kit.add([chute(i/5,-1),chute((i+1)/5,-1),chute((i+1)/5,1),chute(i/5,1)],'#e3a93d');
    for(const k of [-1,1])kit.rail(chute(i/5,k),chute((i+1)/5,k),1,'#c8862c');
  }
  const mast=kit.ground(spider)+17,feet=hillAround(spider,spiderRadius,10,-Math.PI/2);
  kit.post(spider,0,17.5,.45,hillColors.steel);
  for(const p of feet){
    kit.rail(kit.level(spider,mast),kit.over(p,.6),.22,'#b8483c');
    kit.post(p,0,1,.35,hillColors.steel);
  }
  for(const t of [.35,.68])for(const [a,b] of edges(feet)){
    const at=p=>{const q=hillLerp(spider,p,t);return kit.level(q,mast+(kit.ground(p)+.6-mast)*t);};
    kit.rail(at(a),at(b),.22,'#b8483c');
  }
  // Toddler area: soft blocks and a small climbing mound.
  const middle=centerOf(hillSite.toddler);
  for(const [i,[x,y,size]] of [[-7,-8,2.4],[6,-6,1.8],[-5,9,1.6],[7,8,2.1]].entries()){
    kit.box(hillAround([middle[0]+x,middle[1]+y],size,4,Math.PI/4),1.4+i%2,['#d8784c','#4f93b8','#e3b443','#72a864'][i],'#efe3c4');
  }
  const mound=hillAround(middle,5,10);
  for(const [i,[a,b]] of edges(mound).entries())kit.add([kit.over(a,.2),kit.over(b,.2),kit.over(middle,3.2)],i%2?'#7fb069':'#94c07a');
}

function drawHillBounce(kit){
  for(const pillow of hillSite.bounce.pillows){
    const top=(u,v)=>kit.over(hillQuad(pillow,u,v),.35+3.4*Math.pow(Math.sin(Math.PI*(.04+u*.92))*Math.sin(Math.PI*(.04+v*.92)),.4));
    for(let i=0;i<12;i++)for(let j=0;j<6;j++){
      kit.add([top(i/12,j/6),top((i+1)/12,j/6),top((i+1)/12,(j+1)/6),top(i/12,(j+1)/6)],i%4<2?hillColors.red:hillColors.blue);
    }
    for(let i=0;i<12;i++)for(const v of [0,1]){
      kit.add([kit.over(hillQuad(pillow,i/12,v),0),kit.over(hillQuad(pillow,(i+1)/12,v),0),top((i+1)/12,v),top(i/12,v)],'#3d4447');
    }
    for(let j=0;j<6;j++)for(const u of [0,1]){
      kit.add([kit.over(hillQuad(pillow,u,j/6),0),kit.over(hillQuad(pillow,u,(j+1)/6),0),top(u,(j+1)/6),top(u,j/6)],'#3d4447');
    }
  }
}

function drawHillFurnishings(kit){
  // Play-it-yourself games: cornhole, giant checkers, a gaga pit and giant blocks.
  const [west,middle,east,south]=hillSite.games;
  const cell=(strip,u,v,du,dv)=>[hillQuad(strip,u,v),hillQuad(strip,u+du,v),hillQuad(strip,u+du,v+dv),hillQuad(strip,u,v+dv)];
  for(const strip of [middle,south])for(const u of [.08,.34,.72]){
    const board=cell(strip,u,.25,.12,.5);
    kit.add(board.map((p,i)=>kit.over(p,i===1||i===2?1.3:.35)),'#c99a5e');
    kit.add(hillAround(hillQuad(strip,u+.085,.5),.55,8).map(p=>kit.over(p,1.18)),'#3c3a34');
  }
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    kit.add(cell(south,.46+i*.025,.08+j*.105,.025,.105).map(p=>kit.over(p,.3)),(i+j)%2?'#343b3c':'#e9e2cd');
  }
  const pit=hillAround(centerOf(east),6.5,8,Math.PI/8);
  for(const [a,b] of edges(pit))kit.rail(kit.over(a,.2),kit.over(b,.2),2.4,'#9b7346');
  for(const u of [.12,.5,.88])for(let level=0;level<4;level++){
    kit.box(hillAround(hillQuad(west,.5,u),1.5-level*.22,4,Math.PI/4+level*.3),.95,'#b98d55','#d4ac74',level);
  }
  // Check-in and ice cream containers, with service windows facing out.
  const {ticket,iceCream}=hillSite.checkIn;
  for(const [ring,front] of [[ticket,[ticket[0],ticket[1]]],[iceCream,[iceCream[3],iceCream[2]]]]){
    kit.box(ring,8.5,'#2f3335','#45494b');
    const middleOf=centerOf(ring);
    const out=p=>p.map((v,k)=>v+(mid(...front)[k]-middleOf[k])*.04);
    for(const u of [.1,.4,.7]){
      const a=out(hillLerp(...front,u)),b=out(hillLerp(...front,u+.2));
      kit.rail(kit.over(a,3.4),kit.over(b,3.4),3.2,'#c8dbd9');
      kit.rail(kit.over(a,7),kit.over(b,7),.8,'#c98a45');
    }
  }
  for(const ring of Object.values(hillSite.storage))kit.box(ring,8.5,'#8b9294','#a4aaab');
  for(const [i,p] of hillSite.tables.entries()){
    const shade=['#e9ddbd','#4e7a68','#b9584a'][i%3],base=kit.ground(p);
    kit.post(p,0,8.2,.18,hillColors.steel);
    const corners=hillAround(p,5,4,.1+i*.4),tip=kit.level(p,base+9.2);
    for(const [a,b] of edges(corners))kit.add([kit.level(a,base+7.6),kit.level(b,base+7.6),tip],shade);
    kit.add(hillAround(p,1.9,8).map(q=>kit.level(q,base+2.6)),hillColors.deck);
    for(const q of hillAround(p,3.2,4,.9+i*.4))kit.add(hillAround(q,.75,6).map(r=>kit.level(r,base+1.6)),hillColors.wood);
  }
}

function drawHillEdges(kit){
  // Wood posts with two cables, after the packet's sample photo.
  const run=(ring,height,spacing)=>{
    for(const [a,b] of edges(ring)){
      const n=Math.max(1,Math.round(dist(a,b)/spacing));
      for(let i=0;i<n;i++){
        const p=hillLerp(a,b,i/n),q=hillLerp(a,b,(i+1)/n);
        kit.post(p,0,height,.28,hillColors.wood);
        for(const h of [height*.55,height*.9])kit.rail(kit.over(p,h),kit.over(q,h),.14,hillColors.steel);
      }
    }
  };
  run(hillSite.fence,4,9);
  run(hillSite.slidePark,3,12);
  const {points,height}=hillSite.poles;
  for(const p of points){
    const base=kit.ground(p);
    kit.post(p,0,3,.9,'#a9a89e');
    kit.post(p,3,height,.35,hillColors.steel);
    for(const q of hillAround(p,2.3,4)){
      kit.rail(kit.level(p,base+height-.5),kit.level(q,base+height-.5),.2,hillColors.steel);
      kit.add(hillAround(q,.75,6).map(r=>kit.level(r,base+height-.65)),'#f1e9c6');
    }
  }
}

function drawHillLights(kit){
  const head=(p,z,size)=>kit.add(hillAround(p,size,6).map(q=>kit.level(q,z)),'#f1e9c6');
  // Fixtures on the trek and climbing posts and along the two slide platforms.
  const {posts,height}=hillSite.trek;
  for(const p of posts)head([p[0]+1.5,p[1]],kit.ground(p)+height-.4,.7);
  const climb=hillSite.climb.posts,top=Math.max(...climb.flat().map(kit.ground))+hillSite.climb.height;
  for(const p of [climb[0][0],climb[0][3],climb[2][0],climb[2][3]])head([p[0]+1.4,p[1]],top-.5,.7);
  for(const ring of hillSite.platforms)for(const u of [.04,.35,.65,.96]){
    const p=hillQuad(ring,u,.95);
    kit.post(p,0,9,.2,hillColors.steel);
    head(p,kit.ground(p)+9.1,.8);
  }
}

// The walk off the rooftop onto the hill, with its lawn strip.
function drawHillRoofWalk(kit,roof){
  const {lawn,walks}=hillSite.roofWalk;
  for(const [ring,color] of [[lawn,hillColors.slideTurf],...walks.map(walk=>[walk,hillColors.gravel])]){
    const [a,b,c,d]=ring;
    const high=[kit.level(a,roof),kit.level(b,roof)],low=[kit.over(c,.3),kit.over(d,.3)];
    kit.add([...high,...low],color);
    kit.add([high[0],low[1],kit.over(d,0),kit.over(a,0)],'#8f8c80');
    kit.add([high[1],low[0],kit.over(c,0),kit.over(b,0)],'#8f8c80');
  }
}

function drawHillFeatures(face,terrain,roof){
  const kit=hillKit(face,terrain);
  drawHillRoofWalk(kit,roof);
  drawHillLights(kit);
  drawHillTrek(kit);
  drawHillClimbing(kit);
  drawHillPlay(kit);
  drawHillBounce(kit);
  drawHillFurnishings(kit);
  drawHillEdges(kit);
}
