/* Public catalog references. Dimensions are approximate exterior envelopes in feet.
   Keep placements and finishes separate from the builder's plan identification. */
const estatesCatalog='https://www.timobrienhomes.com/new-homes/wi/milwaukee/oconomowoc/olde-highlander/';
const harborCatalog='https://harborhomeswi.com/communities/wi/oconomowoc/olde-highlander/plan/';
const harborBrochure='https://anewgocdn.us/V3/anewgo/app/harborhomes/media/Olde_Highlander_Brochure_102226_TXZEzqb0sA4y4VPu';
const detachedCatalog={
  Maple:{style:'Two-story',w:56,d:57,step:10,garage:22,garageDepth:24,eave:19,rise:8.5,reference:'Maple',finish:'#737a7a',roof:'#474643'},
  Alpine:{style:'First-floor primary',w:51,d:56,step:8,garage:22,eave:17.5,rise:8,reference:'Alpine',finish:'#73838b',roof:'#4c5050'},
  Kendall:{style:'Ranch',w:55,d:59,step:17,garage:22,eave:10,rise:8,hip:6,accent:'#aaa18d',finish:'#909382',roof:'#53504b'},
  Mulberry:{style:'Two-story',w:51,d:48,step:7,garage:22,garageDepth:23,eave:18.5,rise:7,crossGable:true,accent:'#d8d7cb',finish:'#7b877b',roof:'#514d46'},
  Wingra:{style:'Ranch',w:45,d:53,step:8,garage:21,eave:9.8,rise:6.4,crossGable:true,accent:'#a6a087',finish:'#7b8784',roof:'#514f49'},
  Caspian:{style:'Ranch',w:43,d:55,step:7,garage:21,eave:9.8,rise:6.5,hip:5,accent:'#c9bda9',finish:'#a39780',roof:'#595450'},
  Bradford:{style:'Two-story',w:44,d:54,step:5,garage:21,eave:18,rise:6.8,crossGable:true,accent:'#c7c2b2',finish:'#7f8976',roof:'#525552'},
  Catalina:{style:'Two-story',w:46,d:54,step:8,garage:21,eave:18.5,rise:7.5,crossGable:true,accent:'#aaa599',finish:'#a6a5a1',roof:'#4e5155'}
};

/* Exterior color schemes for homes other than Lot 251 and its two next-door references.
   Illustrative: the mix follows an aerial photo of the neighborhood (whites, navy and slate
   blues, grays, sage, greige), not any particular lot's real colors. */
const houseColorways=[
  // wall, gable accent, roof, garage door
  ['#e8e6df','#c3c6c6','#686c73','#4f5256'], // white
  ['#3d5674','#dedcd4','#74767c','#e2dfd6'], // navy
  ['#b9bec0','#e6e4dd','#6c6e74','#e4e2da'], // light gray
  ['#c3b49b','#e5dfd0','#7d6d61','#e0d9c9'], // greige
  ['#66839a','#e2e0d8','#63676e','#e4e2da'], // slate blue
  ['#dcd6c8','#a9a292','#7b756f','#8a7a66'], // warm white
  ['#55595f','#d6d4cc','#797b80','#dcdad2'], // charcoal
  ['#9aa88f','#e3e0d3','#6c675f','#e1ded2'], // sage
  ['#8e9498','#e4e2db','#5c6067','#e3e1da'], // mid gray
  ['#e4e3de','#8f9ea8','#53565c','#e0ded8'], // white, dark roof
  ['#46607c','#c9ccc9','#62666d','#dedbd2'], // deep blue
  ['#9d8973','#ddd3c0','#726255','#d8cfbd'], // taupe
  ['#93a6b4','#e6e4dd','#74767b','#e4e2da'], // pale blue
  ['#68755f','#dbd7c8','#66615a','#d9d5c7']  // deep green
].map(([finish,accent,roof,garageColor])=>({finish,accent,roof,garageColor}));
// Consecutive lot numbers never share a scheme.
function houseColorway(id){return houseColorways[(id*5+Math.floor(id/7)*3)%houseColorways.length];}
function coloredHouseProfile(base,id){
  const {accent,...scheme}=houseColorway(id);
  return {...base,...scheme,...(base.accent||base.reference?{accent}:{})};
}
function shadeColor(hex,k){
  return '#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('');
}

function drawAttachedCatalogHome(home,face,terrain,detail){
  const {world,width,depth,kind,plans}=home, condo=kind==='condo';
  const z0=terrain(...world(width/2,depth/2));
  const plate=condo?9.3:17.8, peak=plate+(condo?7.6:6.4);
  // One scheme per building.
  const scheme=houseColorway((home.seed??home.ids[0])+(condo?3:0));
  const roof=scheme.roof,trim='#e7e1d6',glass='#506d74';
  // a building whose two units are walkable (js/traced-interiors.js) hides its whole shell while a visitor is inside either unit
  const shell=typeof TracedInteriors!=='undefined'&&TracedInteriors.shellFor(home)||0;
  const facet=(points,color,parent,order=1)=>{
    const surface=face(points.map(([x,y,z])=>{
      const p=world(x,y);
      return [...p,z+z0-terrain(...p)];
    }),color,'detail');
    surface.paint=true;if(shell)surface.homeShell=shell;
    if(parent)surface.depth=parent.depth-order*.002;
    return surface;
  };
  const panel=(x0,x1,y,z0,z1,color,parent,order)=>facet(
    [[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],color,parent,order);
  function gable(left,right,front,back,eave,ridge,color){
    const center=(left+right)/2;
    for(const [a,b,y] of [[left,right,front],[right,left,back]])
      facet([[a,y,eave],[b,y,eave],[center,y,ridge]],color);
    facet([[left,front,eave],[center,front,ridge],[center,back,ridge],[left,back,eave]],roof);
    facet([[center,front,ridge],[right,front,eave],[right,back,eave],[center,back,ridge]],roof);
  }
  const front=condo?6:3,rear=condo?depth-3:depth-9;
  const half=width/2;
  // One shared roof and no duplicate party wall. Facades are drawn per unit.
  const ridge=(front+rear)/2;
  for(const x of [0,width]){
    facet([[x,front,0],[x,rear,0],[x,rear,plate],[x,front,plate]],shadeColor(scheme.finish,.94));
    facet([[x,front,plate],[x,rear,plate],[x,ridge,peak]],scheme.finish);
  }
  facet([[0,front,plate],[width,front,plate],[width,ridge,peak],[0,ridge,peak]],roof);
  facet([[0,ridge,peak],[width,ridge,peak],[width,rear,plate],[0,rear,plate]],roof);
  for(let unit=0;unit<2;unit++){
    const a=unit*half,b=a+half, name=plans[unit];
    const color=scheme.finish;
    const frontWall=panel(a,b,front,0,plate,color);
    const rearWall=panel(a,b,rear,0,plate,color);
    const stone=condo?'#bbb5a9':'#b8b1a6';
    const garageLeft=condo?(unit?a:a+half*.41):a+1;
    const garageRight=condo?(unit?b-half*.41:b):b-1;
    const gy=condo?0:depth;
    const attach=condo?front:rear, garageEave=8.7;
    const near=Math.min(gy,attach),far=Math.max(gy,attach);
    const garageFace=panel(garageLeft,garageRight,gy,0,garageEave,color);
    for(const x of [garageLeft,garageRight])
      facet([[x,near,0],[x,far,0],[x,far,garageEave],[x,near,garageEave]],color);
    if(condo)gable(garageLeft,garageRight,near,far,garageEave,name==='Violet'?13.2:14.2,trim);
    else facet([[garageLeft,near,9.4],[garageRight,near,9.4],
      [garageRight,far,garageEave],[garageLeft,far,garageEave]],roof);
    const offset=condo?-.035:.035;
    panel(garageLeft+.85,garageRight-.85,gy+offset,.15,7.25,scheme.garageColor,garageFace);
    if(!detail)continue;
    for(const z of [1.9,3.6,5.4])
      panel(garageLeft+1,garageRight-1,gy+offset*2,z,z+.08,'#b4b0a5',garageFace,2);
    const window=(x,y,z,w,h,parent)=>{
      panel(x,x+w,y,z,z+h,trim,parent,2);
      const pane=panel(x+.16,x+w-.16,y+Math.sign(y-front||-1)*.018,z+.15,z+h-.15,glass,parent,3);
      if(typeof WorldEnv3D!=='undefined')WorldEnv3D.markWindow(pane,{house:'unit-'+(home.ids?.[unit]??(home.seed??0)+'-'+unit),
        upper:z>8,center:world((a+b)/2,(front+rear)/2)});
      panel(x+w/2-.06,x+w/2+.06,y+Math.sign(y-front||-1)*.03,z+.12,z+h-.12,trim,parent,4);
    };
    panel(a,b,front-.03,0,2.4,stone,frontWall);
    const entry=condo?(unit?b-5:a+2):a+2;
    panel(entry,entry+3,front-.055,.2,7,'#6b6254',frontWall,3);
    if(!condo){
      facet([[a+.6,0,7.9],[b-.6,0,7.9],[b-.6,front,8.8],[a+.6,front,8.8]],roof);
      panel(a+1,a+1.3,.25,0,7.9,trim);
      panel(b-1.3,b-1,.25,0,7.9,trim);
      const wide=['Wesley','Alexander','Donovan'].includes(name);
      for(const z of [2.8,11.6])window(a+half*.52,front-.07,z,half*(wide?.39:.27),4.3,frontWall);
      window(a+half*.13,front-.07,11.6,half*.22,4.3,frontWall);
      if(['Mitchell','Everett','Donovan'].includes(name))
        gable(a+half*.13,b-half*.1,front-.1,ridge-3,plate,plate+4.3,trim);
    }else if(name==='Violet'){
      window(unit?b-13:a+2,front-.07,2.65,6,4.5,frontWall);
    }else{
      window(unit?b-10:a+5,front-.07,2.7,4.8,4.2,frontWall);
    }
    for(const x of [a+2,a+half*.53]){
      window(x,rear+.06,2.6,half*.24,4.4,rearWall);
      if(!condo)window(x,rear+.06,11.8,half*.24,4.1,rearWall);
    }
  }
}

function drawCatalogSilhouette(home,face,terrain){
  const {profile,world,mirror}=home;
  const {w,d,step,garage,eave,rise,finish,roof}=profile;
  const base=terrain(...world(w/2,d/2));
  function volume(x0,x1,y0,y1,height,peak){
    const a=[x0,y0],b=[x1,y0],c=[x1,y1],d=[x0,y1],ridge=(y0+y1)/2;
    const surface=(points,color)=>{face(points.map(([x,y,z])=>{
      const p=world(mirror?w-x:x,y);
      return [...p,z+base-terrain(...p)];
    }),color,'detail').paint=true;};
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])
      surface([[...p,0],[...q,0],[...q,height],[...p,height]],finish);
    surface([[x0,y0,height],[x0,y1,height],[x0,ridge,peak]],finish);
    surface([[x1,y0,height],[x1,y1,height],[x1,ridge,peak]],finish);
    surface([[...a,height],[...b,height],[x1,ridge,peak],[x0,ridge,peak]],roof);
    surface([[...d,height],[...c,height],[x1,ridge,peak],[x0,ridge,peak]],roof);
  }
  const wing=profile.garageDepth;
  volume(wing?garage:0,w,step,d,eave,eave+rise);
  volume(0,garage,0,wing??step,9.2,14.1);
}
