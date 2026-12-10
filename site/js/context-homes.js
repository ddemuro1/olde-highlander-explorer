/* Olde Highlander Explorer: context-homes.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// Context house inventory.
let neighborhoodCatalog=buildNeighborhoodCatalog();
const contextBuildings=[...communityBuildings.filter(b=>!neighborhoodFootprints.hideContext.some(p=>dist(p,b.center)<.01)),
  ...phaseBuildings.filter(b=>!b.lots.some(id=>neighborhoodFootprints.hidePads.includes(id)))];
/* House-lot placeholders (the northwest T1 pads and the full-size single lots beside modeled
   homes) become single-family houses from the same plan catalog. The pad positions come from
   the concept plan; which plan sits on each, and its colors, are illustrative. These aren't
   numbered lots, so they stay out of the house plan list. */
function fillConceptHomes(){
  const curbs=streetSurfaces.flatMap(rings=>rings.flatMap(edges));
  let previous=null;
  contextBuildings.forEach((building,i)=>{
    const ring=building.outline,sides=[dist(ring[0],ring[1]),dist(ring[1],ring[2])];
    const nearest=neighborhoodCatalog.detached.map(home=>({home,gap:dist(home.center,building.center)}))
      .sort((a,b)=>a.gap-b.gap)[0];
    const houseLot=building.proposed||Math.min(...sides)>=45&&Math.max(...sides)<=66&&nearest.gap<100;
    if(!houseLot||ring.length!==4)return;
    // The side nearest a street is the front.
    const gaps=edges(ring).map(([a,b])=>nearestOnEdges(mid(a,b),curbs).length);
    const front=gaps.indexOf(Math.min(...gaps));
    const home=contextDetachedHome({id:301+i,builder:nearest.home.builder,
      ring:[...ring.slice(front),...ring.slice(0,front)]},previous);
    previous=home.name;
    Object.assign(building,{home,outline:home.outline});
  });
}
fillConceptHomes();

/* Illustrative driveways from each garage to the street, for the homes that don't already have
   one: villas and estates on mapped pads, the odd townhome unit, and placeholder buildings. */
function buildContextDrives(){
  const curbs=streetSurfaces.flatMap(rings=>rings.flatMap(edges));
  const buildings=[...neighborHomes.map(h=>h.ring),...neighborhoodCatalog.detached.map(h=>h.outline),
    ...neighborhoodCatalog.attached.map(h=>h.outline),...contextBuildings.map(h=>h.outline),G.lotDisplay]
    .map(ring=>({ring,center:mid(ring[0],ring[2])}));
  const water=community.water.map(w=>w.outline);
  function clear(drive,own){
    const near=buildings.filter(b=>b.ring!==own&&dist(b.center,drive[0])<260);
    const crosses=ring=>ring.some(p=>inside(p,drive))||drive.some(p=>inside(p,ring))||
      edges(drive).some(([a,b])=>edges(ring).some(([c,d])=>hit(a,b,c,d)));
    return !occupiesGreenway(drive)&&!near.some(b=>crosses(b.ring))&&!water.some(crosses);
  }
  // a and b are the ends of the garage door, out is a point straight ahead of its middle.
  function toStreet(a,b,out,own){
    const middle=mid(a,b),length=dist(middle,out);
    const ahead=out.map((v,i)=>(v-middle[i])/length),half=dist(a,b)/2;
    const straight=[a,b].map(p=>{
      const end=p.map((v,i)=>v+ahead[i]*170);
      return curbs.filter(e=>hit(p,end,...e)).map(e=>intersectLine(p,end,...e))
        .sort((q,r)=>dist(p,q)-dist(p,r))[0];
    });
    if(straight[0]&&straight[1]){
      const drive=[a,b,straight[1],straight[0]];
      if(clear(drive,own))return drive;
    }
    // Otherwise angle across to the closest stretch of curb with a clear path.
    const side=[(b[0]-a[0])/(2*half),(b[1]-a[1])/(2*half)];
    const targets=curbs.flatMap(([p,q])=>[.5,0].map(t=>({p:mid(p,t?q:p),p0:p,q})))
      .filter(t=>dist(t.p,middle)<190).sort((m,n)=>dist(m.p,middle)-dist(n.p,middle));
    for(const {p,p0,q} of targets){
      const run=dist(p0,q)||1,along=[(q[0]-p0[0])/run,(q[1]-p0[1])/run];
      const sign=along[0]*side[0]+along[1]*side[1]<0?-1:1;
      const [left,right]=[-1,1].map(k=>p.map((v,i)=>v+along[i]*sign*k*half));
      const drive=[a,b,right,left];
      if(clear(drive,own))return drive;
    }
    return null;
  }
  const homes=[],placeholders=[];
  const conceptHomes=contextBuildings.flatMap(b=>b.home??[]);
  for(const home of [...neighborhoodCatalog.detached,...conceptHomes]){
    const {w,garage}=home.profile,center=home.mirror?w-garage/2:garage/2,half=garage*.42;
    home.drive=toStreet(home.world(center-half,0),home.world(center+half,0),home.world(center,-10),home.outline);
    if(home.drive&&!conceptHomes.includes(home))homes.push(home.drive);
  }
  for(const home of neighborhoodCatalog.attached){
    const {width,depth,world}=home,condo=home.kind==='condo',y=condo?0:depth,half=width/2;
    const drives=[...home.drives];
    for(const center of condo?[half*.705,half*1.295]:[half*.5,half*1.5]){
      const door=world(center,y),wide=Math.min(8,half*.22);
      if(drives.some(d=>dist(mid(d[0],d[1]),door)<4))continue;
      const drive=toStreet(world(center-wide,y),world(center+wide,y),world(center,y+(condo?-10:10)),home.outline);
      if(drive)drives.push(drive);
    }
    home.allDrives=drives;homes.push(...drives);
  }
  for(const building of contextBuildings){
    if(building.home){
      building.drives=[building.home.drive].filter(Boolean);
      placeholders.push(...building.drives);
      continue;
    }
    const middle=mid(building.outline[0],building.outline[2]);
    const sides=edges(building.outline).map(([p,q])=>({p,q,gap:nearestOnEdges(mid(p,q),curbs).length}))
      .sort((m,n)=>m.gap-n.gap);
    building.drives=[];
    for(const {p,q} of sides){
      const run=dist(p,q),along=[(q[0]-p[0])/run,(q[1]-p[1])/run],face=mid(p,q);
      let normal=[-along[1],along[0]];
      if(normal[0]*(face[0]-middle[0])+normal[1]*(face[1]-middle[1])<0)normal=normal.map(v=>-v);
      // Wider placeholders hold two households, so they get two drives.
      for(const t of run>=45?[.27,.73]:[.5]){
        const door=p.map((v,i)=>v+(q[i]-v)*t),half=Math.min(8,run*.22);
        const drive=toStreet(door.map((v,i)=>v-along[i]*half),door.map((v,i)=>v+along[i]*half),
          door.map((v,i)=>v+normal[i]*10),building.outline);
        if(drive)building.drives.push(drive);
      }
      if(building.drives.length)break;
    }
    placeholders.push(...building.drives);
  }
  return {homes,community:placeholders};
}
let contextDrives,communityDrives;
function refreshContextDrives(){({homes:contextDrives,community:communityDrives}=buildContextDrives());}
refreshContextDrives();
let rearPatioCache=null;
function rearPatios(){
  if(rearPatioCache)return rearPatioCache;
  return rearPatioCache=placeRearPatios({
    homes:neighborHomes,catalog:neighborhoodCatalog,context:contextBuildings,
    streets:streetSurfaces,frontage:frontageSegments,
    parcels:new Map(neighborhood.lots.map(lot=>[lot.number,lot.outline])),
    parcelLines:contextParcelPaths,
    noBuild:[G.lotDisplay,...greenwaySurface,...communityTrailTiles,...neighborhoodTiles.trail,
      ...neighborhoodTiles.walk,...community.water.map(water=>water.outline),amenities.grounds,social.plan.site]
  });
}
community.destinations.push(
  {name:'Harbor townhomes',point:pilotTownhome.center,jumpOnly:true,orbit:{distance:215,pitch:.55,azimuth:.55}},
  {name:'Reserve condos',point:pilotCondo.center,jumpOnly:true,orbit:{distance:205,pitch:.56,azimuth:.1}}
);

function housePlanRows(){
  const feet=value=>Number.isFinite(value)?value.toFixed(1)+' ft':'—';
  const local=neighborhood.lots.map(lot=>{
    const id=lot.number,home=neighborHomes.find(item=>item.lot.number===id);
    const fixed=Boolean(confirmedDetachedPlans[id]);
    return {id,home,nearby:true,name:home?.name??confirmedDetachedPlans[id],key:String(id),
      models:lotCatalog(id),category:id>=250?'Estates':'Villas',fixed,
      fit:home?
        'Front '+feet(home.clearances.Front)+' · Rear '+feet(home.clearances.Rear)+
        ' · Sides '+Object.values(home.sides).map(side=>feet(side.distance)).join(' / '):'No catalog fit'};
  });
  const detached=neighborhoodCatalog.detached.map(home=>({id:home.id,home,name:home.name,key:String(home.id),
    models:home.models,category:home.builder,fixed:home.published,fit:home.padSized?'Scaled to mapped pad':'Within mapped pad'}));
  const attached=neighborhoodCatalog.attached.flatMap(home=>home.ids.map((id,i)=>({
    id,home,name:home.plans[i],key:home.kind+'-'+id,models:home.models,
    category:home.kind==='condo'?'Reserve':'Towns',fixed:home.published[i],
    fit:home.kind==='condo'?'Modeled shared building':home.category.replace('Towns · ','')+' · modeled shared building'
  })));
  const ids=new Set([...local,...detached,...attached.filter(row=>row.category!=='Reserve')].map(row=>row.id));
  const unmatched=neighborhoodFootprints.missing.filter(id=>!ids.has(id)).map(id=>({id,category:
    (id>=46&&id<=65)||(id>=95&&id<=138)||(id>=201&&id<=244)?'Towns':
    id<=16||(id>=84&&id<=94)||(id>=139&&id<=145)||id>=250?'Estates':'Villas',fit:'No catalog placement'}));
  const missingCondos=neighborhoodFootprints.missingReserve.flatMap(id=>[id,id+1].map(unit=>
    ({id:unit,category:'Reserve',fit:'No catalog placement'})));
  return [...local,...detached,...attached,...unmatched,...missingCondos,
    {id:251,nearby:true,category:'Estates',name:'Customized Birchwood',fixed:true,fit:'Lot 251 site model'}
  ].sort((a,b)=>String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));
}
function showNeighborHomes(){
  modal('<h2>Neighborhood house plans</h2><p>See builder plans by lot or Reserve unit. Automatic selections stay stable, and plan overrides save in this browser.</p>'+
    '<div class="row"><label for="houseCollection">Collection</label><select id="houseCollection">'+
    ['Nearby','All lots','Estates','Villas','Towns','Reserve'].map(label=>'<option>'+label+'</option>').join('')+
    '</select><label for="houseNumber">Lot or unit</label><input id="houseNumber" type="text" inputmode="numeric" placeholder="e.g. 252" style="max-width:8rem"></div>'+
    '<p id="neighborPlanMessage" role="status"></p><div style="overflow-x:auto"><table><thead><tr><th>Lot / unit</th><th>Collection and plan</th><th>Assignment</th><th>Placement</th><th>Override</th></tr></thead><tbody id="housePlanRows"></tbody></table></div>'+
    '<p class="note">Nearby detached homes use the modeled parcel setbacks. Wider neighborhood models fit mapped pads and checked clearances from modeled roads and trails. Where the older drawings are coarse, some representations are scaled to fit. Published plan names are sourced from the builders’ listings and brochure. Footprints, elevations and finishes remain illustrative.</p>'+
    '<p class="note">The Reserve uses condo unit numbers; buildings C4 to C10 go by their grading-plan labels. The northwest concept homesites remain illustrative. For the older Towns blocks, collection assignments without a published plan are representative.</p>'+
    '<p><a href="'+estatesCatalog+'" target="_blank" rel="noopener">Tim O’Brien Estates catalog</a> · <a href="'+harborBrochure+'" target="_blank" rel="noopener">Harbor neighborhood brochure</a></p>');
  const filter=$('houseCollection'),search=$('houseNumber'),body=$('housePlanRows');
  let rows=[];
  function render(){
    const all=housePlanRows();
    const query=search.value.trim(),group=query&&filter.value==='Nearby'?'All lots':filter.value;
    rows=all.filter(row=>(group==='Nearby'?row.nearby:group==='All lots'?row.category!=='Reserve':row.category===group)&&
      (!query||String(row.id)===query));
    body.innerHTML=rows.map(row=>{
      const title=row.name??'Unassigned';
      const url=row.id===2&&row.category==='Estates'?modelHomeListing:
        row.id===178&&row.category==='Villas'?harborCatalinaListing:
        row.name&&row.id!==251?planLink(row.name):null;
      const plan=url?'<a href="'+url+'" target="_blank" rel="noopener">'+title+'</a>':title;
      const options=row.models&&!row.fixed?'<select aria-label="Plan for '+(row.category==='Reserve'?'unit ':'lot ')+row.id+
        '" data-house-key="'+row.key+'"><option value="">Automatic</option>'+row.models.map(name=>
          '<option'+(neighborOverrides[row.key]===name?' selected':'')+'>'+name+'</option>').join('')+'</select>':'';
      return '<tr><th scope="row">'+row.id+'</th><td>'+row.category+'<br>'+plan+'</td><td>'+
        (row.fixed?'Documented':row.home?'Illustrative':'—')+'</td><td>'+row.fit+'</td><td>'+options+'</td></tr>';
    }).join('')||'<tr><td colspan="5">No matching lots or units.</td></tr>';
  }
  filter.onchange=search.oninput=render;
  body.onchange=event=>{
    const input=event.target,row=rows.find(item=>item.key===input.dataset.houseKey);
    if(!row||row.fixed||input.value&&!row.models.includes(input.value))return;
    if(row.nearby&&input.value&&!fitCatalogPlan(neighborhood.lots.find(lot=>lot.number===row.id),input.value)){
      input.value=neighborOverrides[row.key]??'';
      $('neighborPlanMessage').textContent='This plan did not pass the modeled fit checks for Lot '+row.id+'.';
      return;
    }
    if(input.value)neighborOverrides[row.key]=input.value;
    else delete neighborOverrides[row.key];
    const persisted=write(neighborOverrideKey,neighborOverrides);
    neighborHomes=assignNeighborHomes();
    neighborhoodCatalog=buildNeighborhoodCatalog();
    refreshContextDrives();if(typeof refreshNeighborhoodWorld==="function")refreshNeighborhoodWorld();
    rearPatioCache=null;audioSurfaceLookup=null;audioCurrentSurface=null;
    neighborRevision++;
    draw();
    render();
    body.querySelector('[data-house-key="'+row.key+'"]')?.focus();
    $('neighborPlanMessage').textContent=persisted?'Plan updated.':'Plan updated for this visit. Browser storage is unavailable.';
  };
  render();
}

function drawAdjacentHome(profile,face,window){
  const {w,d,step,garage,garageDepth,reference,roof}=profile;
  const maple=reference==='Maple';
  const siding=profile.finish, trim='#dedbd0', stone='#b0a899';
  const gableCladding=profile.accent??(maple?'#d8d6ce':'#a6a9a7');
  const panel=(x,y,u,v,bottom,top,color,parent,layer)=>face(
    [[x,y,bottom],[u,v,bottom],[u,v,top],[x,y,top]],color,parent,layer);
  function box(left,right,front,back,bottom,top,color=siding){
    return {
      front:panel(left,front,right,front,bottom,top,color),
      right:panel(right,front,right,back,bottom,top,color),
      rear:panel(right,back,left,back,bottom,top,color),
      left:panel(left,back,left,front,bottom,top,color)
    };
  }
  function frontGable(left,right,front,back,eave,peak,cladding=siding){
    const middle=(left+right)/2;
    face([[left,front,eave],[right,front,eave],[middle,front,peak]],cladding);
    face([[right,back,eave],[left,back,eave],[middle,back,peak]],siding);
    face([[left-.55,front-.48,eave],[middle,front-.48,peak],[middle,back+.4,peak],[left-.55,back+.4,eave]],roof);
    face([[middle,front-.48,peak],[right+.55,front-.48,eave],[right+.55,back+.4,eave],[middle,back+.4,peak]],roof);
  }
  function sideGable(left,right,front,back,eave,peak){
    const middle=(front+back)/2;
    for(const x of [left,right])face([[x,front,eave],[x,back,eave],[x,middle,peak]],siding);
    face([[left-.5,front-.55,eave],[right+.5,front-.55,eave],[right+.5,middle,peak],[left-.5,middle,peak]],roof);
    face([[left-.5,middle,peak],[right+.5,middle,peak],[right+.5,back+.55,eave],[left-.5,back+.55,eave]],roof);
  }
  const refDoor=profile.door>garage+3?profile.door:garage+3.35;       // centre of the front door; follows the traced interior's opening (tools/build_traced_data.py)
  function porch(left,right,front,back,parent){
    face([[left,front,.22],[right,front,.22],[right,back,.22],[left,back,.22]],'#bbb9b1');
    face([[left-.2,front-.28,8.6],[right+.3,front-.28,8.6],[right+.3,back,10],[left-.2,back,10]],roof);
    for(const x of [left+.2,right-.55])box(x,x+.34,front+.18,front+.52,.22,8.6,trim);
    panel(refDoor-1.55,back-.025,refDoor+1.55,back-.025,.2,7.1,'#5a5348',parent);
  }
  function garageDoor(parent){
    const start=(garage-16)/2,end=start+16;
    panel(0,-.035,garage,-.035,0,2.7,stone,parent);
    panel(start-.18,-.065,end+.18,-.065,.15,7.65,trim,parent,2);
    panel(start,-.09,end,-.09,.17,7.42,profile.garageColor??(maple?'#55504a':'#c1c0b7'),parent,3);
    for(const z of [2,3.8,5.6])panel(start,-.12,end,-.12,z,z+.09,'#89847b',parent,4);
  }
  const garageEave=9.7;
  if(maple){
    const back=d-5, eave=19, front=step-4;
    const entry=Math.min(w-4,Math.max(garage+13,refDoor+5)), bayLeft=w-22, bayRight=w-6;
    const main=box(garage,w,step,back,0,eave);
    // The entry projects beneath the roof, while the rear dinette is a lower wing.
    const entryWall=box(garage,entry,front,step,0,10);
    face([[garage,front,10],[entry,front,10],[entry,step,10],[garage,step,10]],roof);
    porch(garage,entry,front-4,front,entryWall.front);
    sideGable(garage,w,step,back,eave,27.5);
    const gLeft=w-22,gRight=w-6,mid=(gLeft+gRight)/2,peak=eave+4.1,join=step+10.4;
    panel(gLeft,step-.03,gRight,step-.03,10.4,eave,gableCladding,main.front);
    face([[gLeft,step-.12,eave],[gRight,step-.12,eave],[mid,step-.12,peak]],gableCladding);
    face([[gLeft-.28,step-.5,eave],[mid,step-.5,peak],[mid,join,peak],[gLeft-.28,join,eave]],roof);
    face([[mid,step-.5,peak],[gRight+.28,step-.5,eave],[gRight+.28,join,eave],[mid,join,peak]],roof);
    window(gLeft+3,step-.16,12.1,5.2,4.8,main.front);
    window(w-5.2,step-.1,12.1,3.6,4.6,main.front);
    window(w-7,step-.12,3.1,4,4.6,main.front);
    const wing=box(0,garage,0,garageDepth,0,garageEave);
    frontGable(0,garage,0,garageDepth,garageEave,14.9);
    garageDoor(wing.front);
    const dinette=box(bayLeft,bayRight,back,d,0,9.2);
    face([[bayLeft-.35,back,11.35],[bayRight+.35,back,11.35],[bayRight+.35,d+.5,9.2],[bayLeft-.35,d+.5,9.2]],roof);
    window(bayLeft+2,d+.08,2.1,5,5.1,dinette.rear);
    window(bayRight-6,d+.08,2.1,4,5.1,dinette.rear);
    window(garage+1,back+.08,2.2,9,5.35,main.rear);
    for(const x of [garage+2,garage+13,w-6])window(x,back+.08,12,4.1,4.5,main.rear);
    window(garage-.08,garageDepth+6,3,4.1,4.7,main.left,1);
    window(garage-.08,garageDepth+8,12,3.4,4.4,main.left,1);
    window(w+.08,step+6,3,4.3,4.5,main.right,1);
  }else{
    const upperLeft=14,upperRight=w-5,upperFront=step+7,lowerEave=9.8;
    const lower=box(0,w,step,d,0,lowerEave);
    sideGable(0,w,step,d,lowerEave,14.2);
    const upper=box(upperLeft,upperRight,upperFront,d,lowerEave,17.6);
    frontGable(upperLeft,upperRight,upperFront,d,17.6,24.5,gableCladding);
    const wing=box(0,garage,0,step,0,garageEave);
    frontGable(0,garage,0,step+1,garageEave,15.1,gableCladding);
    garageDoor(wing.front);
    porch(garage,Math.max(w-11,refDoor+4),step-5,step,lower.front);
    panel(w-11,step-.045,w,step-.045,0,2.5,stone,lower.front);
    frontGable(w-12,w,step,step+9,lowerEave,14,gableCladding);
    window(w-8.4,step-.09,2.85,5.8,4.7,lower.front);
    window(w-12,upperFront-.08,11.2,4.4,4.8,upper.front);
    window(upperLeft+5,upperFront-.08,12.1,3.1,4,upper.front);
    for(const x of [4,16,w-12])window(x,d+.08,2.65,6,4.65,lower.rear);
    for(const x of [upperLeft+3,upperRight-9])window(x,d+.08,11.7,5.8,4.5,upper.rear);
    window(w+.08,step+6,2.5,5,4.7,lower.right,1);
    window(w+.08,d-13,2.6,6,4.7,lower.right,1);
    window(upperRight+.08,d-14,11.6,4.4,4.35,upper.right,1);
    window(-.08,d-13,2.6,5,4.5,lower.left,1);
  }
}

function drawNeighborHome(home,face,terrain){
  const {profile:{w,d,step,garage,garageDepth,eave,rise,finish,roof,reference},name,mirror,world}=home;
  const z0=terrain(...world(w/2,d/2));
  const vertex=(x,y,z)=>{
    const p=world(mirror?w-x:x,y);
    return [...p,z+z0-terrain(...p)];
  };
  // the exterior is hidden while the visitor is inside this lot's traced interior (traced-interiors.js)
  const shellLot=typeof TracedInteriors!=='undefined'&&TracedInteriors.lotFor(home)||0;
  const quad=(pts,color,parent,layer=1)=>{
    const surface=face(pts.map(p=>vertex(...p)),color,'detail');
    surface.paint=true;if(shellLot)surface.homeShell=shellLot;
    if(parent)surface.depth=parent.depth-layer*.002;
    return surface;
  };
  const trim='#d7d3c6',glass='#445b61',dark='#605749';
  const wall=(a,b,h,color)=>quad([[...a,0],[...b,0],[...b,h],[...a,h]],color);
  function window(x,y,z,width,height,parent,side=0){
    const loc=t=>side?[x,y+t]:[x+t,y];
    quad([[...loc(0),z],[...loc(width),z],[...loc(width),z+height],[...loc(0),z+height]],trim,parent);
    const pane=quad([[...loc(.22),z+.23],[...loc(width-.22),z+.23],[...loc(width-.22),z+height-.23],[...loc(.22),z+height-.23]],glass,parent,2);
    // One household per home: its panes light up and go dark on the same evening schedule.
    if(typeof WorldEnv3D!=='undefined')WorldEnv3D.markWindow(pane,{house:'home-'+(home.id??world(w/2,d/2).map(Math.round).join()),upper:z>8,center:world(w/2,d/2)});
    if(reference&&width>=4)quad([[...loc(width/2-.06),z+.23],[...loc(width/2+.06),z+.23],
      [...loc(width/2+.06),z+height-.23],[...loc(width/2-.06),z+height-.23]],trim,parent,3);
  }
  if(reference){
    drawAdjacentHome(home.profile,quad,window);
    return;
  }
  const peak=eave+rise, ridgeY=(step+d)/2, mainLeft=garageDepth?garage:0;
  const frontWall=wall([mainLeft,step],[w,step],eave,finish);
  const rearWall=wall([w,d],[mainLeft,d],eave,finish);
  const leftWall=wall([mainLeft,d],[mainLeft,step],eave,finish);
  const rightWall=wall([w,step],[w,d],eave,finish);
  const hip=home.profile.hip??0;
  const frontY=step-.7, backY=d+.7;
  if(!hip)for(const x of [mainLeft,w])quad([[x,step,eave],[x,d,eave],[x,ridgeY,peak]],finish);
  quad([[mainLeft-.65,frontY,eave],[w+.65,frontY,eave],[w+.65-hip,ridgeY,peak],[mainLeft-.65+hip,ridgeY,peak]],roof);
  quad([[mainLeft-.65+hip,ridgeY,peak],[w+.65-hip,ridgeY,peak],[w+.65,backY,eave],[mainLeft-.65,backY,eave]],roof);
  if(hip){
    quad([[mainLeft-.65,frontY,eave],[mainLeft-.65,backY,eave],[mainLeft-.65+hip,ridgeY,peak]],roof);
    quad([[w+.65,frontY,eave],[w+.65,backY,eave],[w+.65-hip,ridgeY,peak]],roof);
  }
  if(home.profile.crossGable){
    const left=mainLeft+2,width=Math.min(16,w-left-2);
    const right=left+width,mid=(left+right)/2,high=eave+5.5,join=ridgeY-4;
    const front=step-.94;
    quad([[left,front,eave],[right,front,eave],[mid,front,high]],home.profile.accent??finish);
    quad([[left-.35,front-.2,eave],[mid,front-.2,high],[mid,join,high],[left-.35,join,eave]],roof);
    quad([[mid,front-.2,high],[right+.35,front-.2,eave],[right+.35,join,eave],[mid,join,high]],roof);
  }
  const gh=9.7,gr=gh+5.2,mid=garage/2, garageBack=garageDepth??step;
  const garageWall=wall([0,0],[garage,0],gh,finish);
  wall([0,garageBack],[0,0],gh,finish);
  wall([garage,0],[garage,garageDepth?step:garageBack],gh,finish);
  if(garageDepth){
    wall([garage,garageBack],[0,garageBack],gh,finish);
    quad([[0,garageBack,gh],[garage,garageBack,gh],[mid,garageBack,gr]],finish);
  }
  quad([[0,0,gh],[garage,0,gh],[mid,0,gr]],finish);
  quad([[-.6,-.55,gh],[mid,-.55,gr],[mid,garageBack+.3,gr],[-.6,garageBack+.3,gh]],roof);
  quad([[mid,-.55,gr],[garage+.6,-.55,gh],[garage+.6,garageBack+.3,gh],[mid,garageBack+.3,gr]],roof);
  if(home.profile.accent)quad([[0,-.02,0],[garage,-.02,0],
    [garage,-.02,2.1],[0,-.02,2.1]],'#bdb5a4',garageWall);
  const doorL=(garage-16)/2,doorR=doorL+16;
  quad([[doorL,-.04,.15],[doorR,-.04,.15],[doorR,-.04,7.4],[doorL,-.04,7.4]],home.profile.garageColor??dark,garageWall,2);
  for(const z of [2.1,4,5.9])quad([[doorL,-.07,z],[doorR,-.07,z],[doorR,-.07,z+.08],[doorL,-.07,z+.08]],'#aaa69b',garageWall,3);
  const dc=home.profile.door>garage+3?home.profile.door:garage+4.5;      // front-door centre: where the traced interior opens (tools/build_traced_data.py), else beside the garage
  const porch=Math.min(w-4,Math.max(Math.min(w-8,garage+13),dc+6));
  quad([[garage,step-4,.2],[porch,step-4,.2],[porch,step,.2],[garage,step,.2]],'#bcb8aa');
  quad([[garage,step-4,8.6],[porch,step-4,8.6],[porch,step,9.7],[garage,step,9.7]],roof);
  const post=porch-.55;
  quad([[post,step-3.85,.2],[post+.4,step-3.85,.2],[post+.4,step-3.85,8.6],[post,step-3.85,8.6]],trim);
  quad([[dc-1.5,step-.065,0],[dc+1.5,step-.065,0],[dc+1.5,step-.065,7],[dc-1.5,step-.065,7]],dark,frontWall);
  // Porch light beside the front door: a dark backplate and a lens that lights from dusk to dawn.
  quad([[dc+1.85,step-.08,5.2],[dc+2.35,step-.08,5.2],[dc+2.35,step-.08,6.6],[dc+1.85,step-.08,6.6]],'#2b2d2c',frontWall,2);
  const porchLens=quad([[dc+1.95,step-.1,5.45],[dc+2.25,step-.1,5.45],[dc+2.25,step-.1,6.35],[dc+1.95,step-.1,6.35]],'#d9c8a7',frontWall,3);
  if(typeof WorldEnv3D!=='undefined'){
    const [fx,fy]=world(0,-1),[ox,oy]=world(0,0);
    WorldEnv3D.markLamp(porchLens,{out:[fx-ox,fy-oy]});
  }
  window(w-7,step-.09,2.7,4.5,4.2,frontWall);
  for(const x of [mainLeft+5,(w+mainLeft)/2-2,w-10]){
    window(x,d+.09,2.8,4.3,4.4,rearWall);
    if(eave>15)window(x,d+.09,11.8,4.3,4.3,rearWall);
  }
  if(eave>15)for(const x of [mainLeft+5,w-8])window(x,step-.09,11.8,4.3,4.3,frontWall);
  window(mainLeft-.09,ridgeY-2,2.8,4.3,4.3,leftWall,1);
  window(w+.09,ridgeY-2,2.8,4.3,4.3,rightWall,1);
}

