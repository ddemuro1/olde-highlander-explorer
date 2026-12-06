/* Illustrative backyard paving in site feet. House placement remains independent. */
function placeRearPatios({homes,catalog,context,streets,noBuild,parcels,parcelLines,frontage}){
  const seed=(value,salt)=>(Math.imul((value||0)+salt,1597334677)>>>0)%101;
  const bounds=ring=>[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),
    Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))];
  const fitsIn=(small,large)=>small.every(p=>inside(p,large))&&!ringContact(small,large);
  const grid=new Map(),cellSize=48;
  function cellKeys([left,top,right,bottom]){
    const keys=[];
    for(let i=Math.floor(left/cellSize);i<=Math.floor(right/cellSize);i++)
      for(let j=Math.floor(top/cellSize);j<=Math.floor(bottom/cellSize);j++)keys.push(i+'/'+j);
    return keys;
  }
  function insert(ring,holes=[],isLine=false){
    if(!ring||ring.length<(isLine?2:3))return;
    const extent=bounds(ring),entry={ring,extent,holes,isLine};
    for(const key of cellKeys(extent)){
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(entry);
    }
  }
  function intersects(ring){
    const box=bounds(ring),tested=new Set(),sides=edges(ring);
    for(const key of cellKeys(box))for(const entry of grid.get(key)||[]){
      if(tested.has(entry))continue;
      tested.add(entry);
      const {ring:block,extent,holes,isLine}=entry;
      if(box[2]<extent[0]||box[0]>extent[2]||box[3]<extent[1]||box[1]>extent[3])continue;
      if(isLine){
        if(inside(block[0],ring)||sides.some(([a,b])=>hit(a,b,...block)))return true;
      }else if((inside(ring[0],block)||inside(block[0],ring)||ringContact(ring,block))&&
        !holes.some(hole=>fitsIn(ring,hole)))return true;
    }
    return false;
  }
  for(const [ring,...holes] of streets)insert(ring,holes);
  for(const ring of [...noBuild,...homes.flatMap(home=>[home.ring,home.drive]),
    ...catalog.detached.map(home=>home.outline),...catalog.attached.flatMap(home=>[home.outline,...home.drives]),
    ...context.map(home=>home.outline)])insert(ring);
  for(const line of parcelLines)for(const edge of openEdges(line))insert(edge,[],true);
  const patios=[],unplaced=[];
  const specs={
    detached:[[17,12],[15,10],[13,9],[11,8],[9,7],[7,6],[5,5]],
    condo:[[13,9],[11,8],[9,7],[7,6],[5,5]],
    townhome:[[11,8],[9,7],[7,6],[5,5],[5,4]]
  };
  function add({id,key,kind,layer,walls,cornerWalls=[],parcel}){
    const sizes=specs[kind];
    const options=[...sizes.flatMap(size=>walls.map(wall=>[size,wall])),
      ...sizes.slice(1).flatMap(size=>cornerWalls.map(wall=>[size,wall]))];
    for(const [[nominal,depth],wall] of options){
      const {world,left,right,rear}=wall,span=dist(world(left,rear),world(right,rear));
      if(span<nominal+1)continue;
      const depthScale=dist(world(left,rear),world(left,rear+1));
      const width=nominal*(right-left)/span,gap=.25/depthScale,actualDepth=depth/depthScale;
      const low=left+.5*(right-left)/span+width/2,high=right-.5*(right-left)/span-width/2;
      const center=low+(high-low)*(.2+seed(key,47)/169);
      // Search along the same rear wall before narrowing the patio.
      const candidates=[center,(low+high)/2,low,high,...Array.from({length:7},(_,i)=>low+(high-low)*i/6)];
      for(const x of candidates){
        const a=x-width/2,b=x+width/2,y=rear+gap,z=y+actualDepth;
        const ring=[[a,y],[b,y],[b,z],[a,z]].map(p=>world(...p));
        if(parcel&&!fitsIn(ring,parcel)||intersects(ring))continue;
        const joints=depth>=9?[[world(a,(y+z)/2),world(b,(y+z)/2)],[world(x,y),world(x,z)]]:[];
        patios.push({id,kind,layer,ring,joints,width:nominal,depth,tone:seed(key,19)%3,
          center:mid(ring[0],ring[2])});
        insert(ring);
        return;
      }
    }
    unplaced.push({id,key,kind,layer});
  }
  function detached(home,id,layer='neighborHomes'){
    const {world,profile,mirror}=home;
    const wallSegments=edges(neighborFootprint(profile,mirror)).filter(([a,b])=>
      Math.abs(a[1]-b[1])<.001&&a[1]>=profile.d-5.01&&Math.abs(a[0]-b[0])>3)
      .sort(([a,b],[c,d])=>dist(c,d)-dist(a,b));
    const walls=wallSegments.map(([a,b])=>({world,left:Math.min(a[0],b[0]),right:Math.max(a[0],b[0]),rear:a[1]}));
    add({id,key:id,kind:'detached',layer,walls,parcel:parcels.get(id)});
  }
  for(const home of homes)detached(home,home.lot.number);
  for(const home of catalog.detached)detached(home,home.id);
  for(const {ids,kind,world,width,depth} of catalog.attached){
    for(const [unit,id] of ids.entries()){
      const half=width/2,left=unit*half,right=left+half;
      const walls=[{world,left:left+1,right:right-1,rear:depth}];
      // Use the outer rear quarter when the driveway fills the space behind the garage.
      const cornerWalls=kind==='townhome'?[0,1.5].map(rear=>({
        world:(u,v)=>world(unit?width+v:-v,u),left:depth-12,right:depth+8,rear
      })):[];
      add({id,key:id+400,kind,layer:'neighborHomes',walls,cornerWalls,
        parcel:kind==='townhome'?parcels.get(id):undefined});
    }
  }
  for(const home of context){
    const {outline,center,index}=home;
    if(home.home){detached(home.home,home.home.id,'communityBuildings');continue;}
    const street=nearestOnEdges(center,frontage);
    const rear=edges(outline).filter(([a,b])=>dist(a,b)>8).sort((u,v)=>
      dist(mid(...v),street?.hit||center)-dist(mid(...u),street?.hit||center))[0];
    if(!rear||!street){unplaced.push({id:null,key:index,kind:'detached',layer:'communityBuildings'});continue;}
    const [a,b]=rear,edge=dist(a,b),midpoint=mid(a,b),away=dist(center,midpoint);
    const world=(x,y)=>a.map((v,i)=>v+(b[i]-v)*x/edge+(midpoint[i]-center[i])*y/away);
    add({id:home.lots?.[0]??null,key:index,kind:'detached',layer:'communityBuildings',
      walls:[{world,left:0,right:edge,rear:0}],cornerWalls:[
        ...[-1,1].flatMap(side=>[0,1.7].map(offset=>({
          world:(u,v)=>world(side<0?-v:edge+v,u),left:-12,right:4,rear:offset
        })))
      ]});
  }
  return {patios,unplaced};
}

const rearPatioColors=['#d1c5ab','#ccc6b6','#d7cbb4'];
