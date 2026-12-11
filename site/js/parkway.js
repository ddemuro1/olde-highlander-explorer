'use strict';
// Oconomowoc Parkway as the divided road it is. The plan data has one 52-foot road with a double
// yellow line; the mapped road (OpenStreetMap) and the aerial photos show two carriageways with a
// planted median, openings for the cross streets and driveways, and a tree screen along the
// warehouse. This keeps the plan's centerline (the traffic and the walking colliders follow it)
// and widens it to hold the median, then adds the median, curbs, lane lines, the turn-in at
// Snyder Way and the trees as ground marks (render3d.js) and tree entries (surroundings.js).
// Illustrative: lane layout, corner radii, planting.

// Widths follow the mapped road beyond the model: two 34-foot carriageways 43 feet apart.
const PARKWAY={width:77,medianHalf:4.5,laneHalf:5,
  // Where the median opens: Snyder Way's connection, then the driveways the mapped road shows.
  openings:[1082,1538,1782,2042,2301,2422,2988,3149],openHalf:26};
// The mapped road's west end: both carriageways stop at x -1925, where a crossover joins them and a
// service drive leaves to the north (OpenStreetMap). The pavement stops just past the drive.
const PARKWAY_WEST={cross:-1925,end:-1970,drive:-1941,driveHalf:11};

// The mapped carriageways (OpenStreetMap, registered to the model). The plan's centerline is a
// straight line at y 3422; the real road drifts about 30 feet either way, so past the plan's
// own detail the centerline follows the middle of these two.
const PARKWAY_A=[[-1925,3384],[-1285,3397],[761,3427],[1358,3441],[3149,3470],[3342,3473]];
const PARKWAY_B=[[-1925,3355],[-1286,3358],[34,3375],[3406,3433]];
function parkwayMid(x){
  const at=(line,x)=>{
    let i=1;while(i<line.length-1&&x>line[i][0])i++;
    const [a,b]=[line[i-1],line[i]];
    return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
  };
  return (at(PARKWAY_A,x)+at(PARKWAY_B,x))/2;
}

// Called once the plan is loaded, before anything measures the roads.
function parkwayRefine(community){
  const road=community.roads.find(r=>r.name==='Oconomowoc Parkway');
  if(!road)return;
  road.width=PARKWAY.width;
  const xs=[PARKWAY_WEST.end,-1925,-1285,-600,34,761,1358,1538,2038,2577,3149,3199,3330];
  road.path=xs.map(x=>[x,+parkwayMid(x).toFixed(1)]);
}

let parkwayCache=null;
function parkwayModel(){
  if(parkwayCache)return parkwayCache;
  const road=community.roads.find(r=>r.name==='Oconomowoc Parkway');
  if(!road)return parkwayCache={marks:[],trees:[]};
  const path=road.path,half=road.width/2,step=8,samples=[];
  for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/step);
    const u=[(b[0]-a[0])/len,(b[1]-a[1])/len];
    for(let k=i>1?1:0;k<=n;k++)samples.push({p:[a[0]+u[0]*len*k/n,a[1]+u[1]*len*k/n],n:[-u[1],u[0]],u});
  }
  const at=(s,o)=>[s.p[0]+s.n[0]*o,s.p[1]+s.n[1]*o];
  // West of the nose the median stops: the crossover, then the dead end where the drive turns off.
  const nose=PARKWAY_WEST.cross+PARKWAY.openHalf;
  const open=x=>x<nose||PARKWAY.openings.some(o=>Math.abs(x-o)<PARKWAY.openHalf);
  // Rings for each stretch of samples where `keep` holds: a band from offset o0 to o1.
  const bands=(o0,o1,keep)=>{
    const rings=[];let run=[];
    const flush=()=>{
      if(run.length>1)rings.push([...run.map(s=>at(s,o1)),...run.map(s=>at(s,o0)).reverse()]);
      run=[];
    };
    for(const s of samples){if(keep(s))run.push(s);else flush()}
    flush();
    return rings;
  };
  const marks=[],tx=crossingPaint;
  const m=PARKWAY.medianHalf;
  // Median: curb, then planted ground.
  // A rounded nose where the median ends at the crossover.
  const first=samples.find(s=>!open(s.p[0])),cap=r=>Array.from({length:13},(_,k)=>{
    const t=k/12*Math.PI;
    return [first.p[0]-first.u[0]*r*Math.sin(t)+first.n[0]*r*Math.cos(t),first.p[1]-first.u[1]*r*Math.sin(t)+first.n[1]*r*Math.cos(t)];
  });
  marks.push([[...bands(-m-1.6,m+1.6,s=>!open(s.p[0])),cap(m+1.6)],'#aeaca3','concrete']);
  marks.push([[...bands(-m,m,s=>!open(s.p[0])),cap(m)],'#6f8f55','turf']);
  // Edge lines and lane lines, broken at the openings.
  const free=s=>!open(s.p[0]);
  // Edge lines run on past the crossover: the south one to the dead end, the north one to the drive.
  const edgeFree=side=>s=>s.p[0]>PARKWAY_WEST.end+6&&(side>0||s.p[0]>PARKWAY_WEST.drive+PARKWAY_WEST.driveHalf+22)&&
    !PARKWAY.openings.some(o=>Math.abs(s.p[0]-o)<PARKWAY.openHalf);
  for(const side of [-1,1])marks.push([bands(side*(half-3.6),side*(half-3.1),edgeFree(side)),tx,'paint']);
  for(const side of [-1,1])marks.push([bands(side*(m+1.6+.3),side*(m+1.6+.8),free),'#d5ae3c','paint']);
  // Dashed lane lines: 10 ft of paint every 40 ft.
  const dashes=[];
  for(const side of [-1,1]){
    const o=side*(m+1.6+(half-3.6-m-1.6)/2);
    let carry=0;
    for(let i=1;i<samples.length;i++){
      carry+=step;
      if(carry<40)continue;
      carry=0;
      const s0=samples[i-1],s1=samples[Math.min(samples.length-1,i+1)];
      if(open(s0.p[0]))continue;
      dashes.push([at(s0,o-.25),at(s1,o-.25),at(s1,o+.25),at(s0,o+.25)]);
    }
  }
  marks.push([dashes,tx,'paint']);
  // Snyder Way's mouth: flared corners and a crosswalk with a stop bar.
  const snyder=community.roads.filter(r=>r.name==='Snyder Way').map(r=>r.path.at(-1)).sort((a,b)=>b[1]-a[1])[0];
  const fillets=[],bars=[];
  // Flared corners where a road meets the Parkway's north edge; returns that edge's y.
  const mouth=(sx,hw,R)=>{
    const edge=samples.reduce((best,s)=>Math.abs(s.p[0]-sx)<Math.abs(best.p[0]-sx)?s:best),ey=edge.p[1]-half;
    for(const side of [-1,1]){
      const cx=sx+side*hw,ring=[[cx,ey+1],[cx,ey-R]];
      for(let k=1;k<=10;k++){
        const f=k/10*Math.PI/2;
        ring.push([cx+side*R-side*R*Math.cos(f),ey-R+R*Math.sin(f)]);
      }
      // The arc above runs from the road edge out to the Parkway's edge; close it along the edge.
      ring.push([cx+side*R,ey+1]);
      fillets.push(ring);
    }
    return ey;
  };
  if(snyder){
    const [sx]=snyder,ey=mouth(sx,19,26),hw=19;
    for(let i=0;i<9;i++){
      const x=sx-hw+3+i*3.8;
      bars.push([[x,ey-12],[x+1.7,ey-12],[x+1.7,ey-20],[x,ey-20]]);
    }
    bars.push([[sx-hw,ey-24],[sx,ey-24],[sx,ey-25.6],[sx-hw,ey-25.6]]);
  }
  // The service drive at the west end, paved up to where the mapped drive is drawn (surroundings.js).
  {
    const {drive:dx,driveHalf:dh}=PARKWAY_WEST,ey=mouth(dx,dh,16);
    fillets.push([[dx-dh,ey+1],[dx+dh,ey+1],[dx+dh,ey-70],[dx-dh,ey-70]]);
    bars.push([[dx,ey-14],[dx+dh-1,ey-14],[dx+dh-1,ey-15.6],[dx,ey-15.6]]);
  }
  marks.push([fillets,streetColor,undefined]);
  marks.push([bars,tx,'paint']);

  // Trees: small ones in the median, a screen of spruce along the south side, and scattered shade trees.
  const hash=typeof surroundingsHash==='function'?surroundingsHash:(a,b)=>((Math.sin(a*12.9898+b*78.233)*43758.5453)%1+1)%1;
  const trees=[];
  const clear=x=>PARKWAY.openings.every(o=>Math.abs(x-o)>(o===1538?58:40));
  for(let i=0;i<samples.length;i+=8){
    const s=samples[i],x=s.p[0];
    if(x<-300||x>3190||!clear(x))continue;
    if(hash(x,3)>.2){const p=at(s,0);trees.push([p[0],p[1],13+hash(x,5)*5,16+hash(x,7)*6,'deciduous'])}
  }
  for(let i=0;i<samples.length;i+=5){
    const s=samples[i],x=s.p[0];
    if(x<1000||x>3190||!clear(x))continue;
    // South side, in front of the warehouse: a spruce screen.
    if(x>1230&&hash(x,11)>.12){const p=at(s,half+26+hash(x,2)*8);trees.push([p[0],p[1],15+hash(x,4)*5,30+hash(x,6)*12,'spruce'])}
    // North side, in front of the retail: shade trees with gaps for the entrances.
    if(hash(x,13)>.55){const p=at(s,-(half+20+hash(x,9)*10));trees.push([p[0],p[1],24+hash(x,8)*8,28+hash(x,10)*8,'deciduous'])}
  }
  return parkwayCache={marks,trees};
}
function parkwayMarks(){return parkwayModel().marks}
function parkwayTrees(){return parkwayModel().trees}
