/* The original pad and the actual plan identity are separate records.
   Published assignments are fixed. Other selections are deterministic. */
const publishedTownPlans={
  53:'Donovan',103:'Donovan',104:'Alexander',108:'Donovan',115:'Donovan',116:'Alexander',
  117:'Alexander',118:'Donovan',119:'Alexander',127:'Spencer',
  201:'Quentin',202:'Wesley',203:'Spencer',204:'Oliver',205:'Mitchell',206:'Oliver',
  207:'Quentin',208:'Wesley',209:'Mitchell',210:'Oliver',211:'Spencer',212:'Oliver',
  213:'Mitchell',214:'Oliver',215:'Quentin',216:'Wesley',217:'Mitchell',218:'Oliver',
  219:'Spencer',220:'Oliver',221:'Quentin',222:'Wesley',223:'Mitchell',224:'Oliver'
};
const publishedReservePlans={41:'Caroline',42:'Caroline',56:'Violet',57:'Caroline'};
const publishedContextPlans={2:'Mulberry',24:'McKinley',39:'Sheridan',40:'Wingra',41:'Hudson',44:'Catalina',
  146:'Bradford',147:'Windsor',148:'Harrington',157:'Charleston',159:'Wingra'};
const classicTownPlans=['Quentin','Spencer','Oliver','Wesley','Mitchell'];
const signatureTownPlans=['Alexander','Everett','Donovan'];
const brochureSignatureLots=new Set([53,103,104,108,109,111,112,113,114,115,116,117,118,119]);

Object.assign(detachedCatalog,{
  McKinley:{style:'Ranch',w:45,d:48,step:9,garage:21,eave:9.6,rise:6,hip:6,finish:'#a2a696',roof:'#4f5350'},
  Sheridan:{style:'Two-story',w:46,d:51,step:8,garage:21,eave:18,rise:7,crossGable:true,accent:'#c9c1b3',finish:'#9b927c',roof:'#53504a'},
  Hudson:{style:'Two-story',w:44,d:53,step:6,garage:20,eave:18,rise:7,hip:6,finish:'#83908f',roof:'#4e5657'},
  Windsor:{style:'Ranch',w:46,d:52,step:13,garage:22,eave:10,rise:6.5,crossGable:true,accent:'#bfb8a7',finish:'#8e9384',roof:'#514d47'},
  Harrington:{style:'Two-story',w:43,d:52,step:6,garage:20,eave:18,rise:7,crossGable:true,accent:'#ddd6c9',finish:'#7b8588',roof:'#505354'},
  Charleston:{style:'Ranch',w:48,d:54,step:10,garage:22,eave:10,rise:7,hip:5,finish:'#a39783',roof:'#55514c'}
});
function lotSeed(id,salt){
  const value=Math.imul(id ^ salt,0x45d9f3b);
  return (Math.imul(value^(value>>>16),0x45d9f3b)>>>0);
}
function chooseCatalogPlan(options,id,salt,selected){
  return options.includes(selected)?selected:options[lotSeed(id,salt)%options.length];
}
// Homes whose front looks onto Alasdair Drive across an east-west stretch of it.
function facesAlasdair(frame){
  const front=frame.world(frame.width/2,-25),a=frame.world(0,0),b=frame.world(frame.width,0);
  if(Math.abs(b[0]-a[0])<Math.abs(b[1]-a[1]))return false;
  const lines=[...community.roads.filter(r=>r.name==='Alasdair Drive').map(r=>r.path),
    ...neighborhood.roads.filter(r=>r.name==='Alasdair Drive').flatMap(r=>r.sides),
    // The traced MacGregor junction carries the middle stretch.
    ...neighborhood.pavement.filter(r=>r.name.startsWith('Alasdair')).flatMap(r=>r.rings.map(ring=>[...ring,ring[0]]))];
  return lines.some(path=>path.slice(1).some((q,i)=>dist(front,projectSeg(front,path[i],q))<45));
}
function contextDetachedHome(row,previous){
  const {id,ring,builder}=row;
  const frame=mappedHouseFrame(ring),models=builder==='Estates'?estatesPlans:villasPlans;
  const preferred=publishedContextPlans[id]??(models.includes(neighborOverrides[id])?neighborOverrides[id]:null);
  const candidates=models.map(name=>{
    const p=detachedCatalog[name];
    return {name,fit:Math.min(1,frame.width/p.w,frame.depth/p.d),seed:lotSeed(id,models.indexOf(name)+41)};
  }).sort((a,b)=>b.fit-a.fit||a.seed-b.seed);
  const acceptable=candidates.filter(c=>c.fit>=candidates[0].fit-.08);
  const name=preferred??(acceptable.find(c=>c.name!==previous)??acceptable[0]).name;
  const base=detachedCatalog[name];
  const profile=coloredHouseProfile(base,id);
  const scale=Math.min(1,frame.width/base.w,frame.depth/base.d);
  const world=(x,y)=>frame.world((frame.width-base.w*scale)/2+x*scale,(frame.depth-base.d*scale)/2+y*scale);
  // On Alasdair every garage is on the west side; elsewhere the side alternates.
  const mirror=facesAlasdair(frame)?world(1,0)[0]<world(0,0)[0]:id%2===0;
  const outline=neighborFootprint(profile,mirror).map(([x,y])=>world(x,y));
  return {...row,...frame,name,profile,world,mirror,outline,
    models,published:Boolean(publishedContextPlans[id]),padSized:scale<.99};
}
function contextAttachedHome(row,kind){
  const {ids,ring,building}=row;
  // Buildings the grading plan only labels (C4 to C10) have no unit numbers yet.
  const seed=building?200+Number(building.slice(1)):null;
  const condo=kind==='condo';
  const signature=!condo&&ids.some(id=>id>=225||brochureSignatureLots.has(id));
  const models=condo?['Caroline','Violet']:signature?signatureTownPlans:classicTownPlans;
  const named=condo?publishedReservePlans:publishedTownPlans;
  const plans=ids.map(id=>named[id]??chooseCatalogPlan(models,seed??id,condo?82:39,neighborOverrides[kind+'-'+id]));
  const category=condo?'Reserve':signature?'Towns · Signature':'Towns · Classic';
  return {...mappedHouseFrame(ring),kind,ids,building,seed,models,plans,published:ids.map(id=>Boolean(named[id])),category,drives:row.drives??[]};
}
function buildNeighborhoodCatalog(){
  const detached=[];
  for(const row of [...neighborhoodFootprints.detached].sort((a,b)=>a.id-b.id)){
    const previous=detached.at(-1);
    detached.push(contextDetachedHome(row,previous?.builder===row.builder&&previous.id===row.id-1?previous.name:null));
  }
  return {
    detached,
    attached:[...neighborhoodFootprints.towns.map(row=>contextAttachedHome(row,'townhome')),
      ...neighborhoodFootprints.condos.map(row=>contextAttachedHome(row,'condo'))]
  };
}

// Plans traced from the builder's floor-plan images (tools/build_traced_data.py) set the exterior's own proportions,
// so the shell and the walkable interior (js/traced-interiors.js) agree: width, depth, garage width and how far the garage stands forward.
if(typeof TracedPlans!=='undefined')for(const [slug,plan] of Object.entries(TracedPlans.plans)){
  const entry=detachedCatalog[slug[0].toUpperCase()+slug.slice(1)],p=plan.profile;
  if(entry&&p&&!entry.reference)Object.assign(entry,{w:p.w,d:p.d,step:p.step,garage:p.garage,door:p.door});
  else if(entry&&p)entry.door=p.door;     // the hand-drawn Maple and Alpine keep their own size, but their front door goes where the traced interior opens
}
