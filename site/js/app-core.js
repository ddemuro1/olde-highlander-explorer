/* Olde Highlander Explorer: app-core.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
const $=id=>document.getElementById(id), G=OH_GEOMETRY, C=$('map'),ctx=C.getContext('2d');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>{let i=Math.round(n*12);return Math.floor(i/12)+'′ '+i%12+'″'}, num=n=>Math.round(n).toLocaleString('en-US');
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), rad=a=>a*Math.PI/180;
const cat={Patio:[20,16,'pave'],'Dining table':[7,3.5,'furniture'],'Fire circle':[16,16,'round'],'Hot tub':[7,7,'water'],Pergola:[14,12,'structure'],Playset:[18,15,'play'],Playhouse:[6,6,'structure'],Trampoline:[14,14,'round'],Sandbox:[6,6,'play'],'Soccer goal':[12,5,'sport'],'Catch lane':[65,14,'sport'],'Football practice':[75,22,'sport'],'Baseball practice':[55,12,'sport'],'Pickleball lines':[44,20,'court'],'Pickleball with runoff':[60,30,'court'],'Pickleball practice':[22,20,'court'],'Basketball half court':[47,50,'court'],Pool:[28,14,'water'],Shed:[10,8,'structure'],'Garden bed':[8,4,'garden'],Tree:[18,18,'tree'],Hedge:[16,4,'garden'],Fence:[16,.5,'structure'],'Outdoor kitchen':[10,3,'furniture'],'Lounge chair':[6.5,2.5,'furniture'],Person:[1.8,1.2,'human'],Driveway:[20,30,'pave'],Walkway:[4,16,'pave']};
const scenarios={
 'Open lawn': ['A long east–west catch lane preserves the center for running. Practice overlays reserve space without consuming turf.',[['Catch lane',48,29],['Soccer goal',18,13]]],
 'Patio & play':['A patio at the rear wall and a playset on the other side leave a continuous lawn between them.',[['Patio',41,44.5],['Dining table',40,45],['Playset',79,25]]],
 'Compact northeast patio':['A compact patio, hot tub and playset with a walk from the east dinette slider.',[['Patio',68,45.5,16,14],['Hot tub',71.5,44.5],['Walkway',62.6056,55.5,6,6],['Playset',81,18,14,12]]],
 'Outdoor entertaining':['A larger terrace, hot tub and fire circle use more of the rear band. Furniture on paving counts once.',[['Patio',43,42,28,21],['Hot tub',52,46],['Dining table',37,40],['Outdoor kitchen',37,49],['Fire circle',77,31]]],
 'Natural privacy':['A staggered screen near the trail retains the middle lawn. Change the growth year to compare canopy coverage.',[['Tree',17,14],['Hedge',32,12],['Tree',49,14],['Hedge',65,12],['Tree',83,14]]],
 'Balanced family yard':['A compact terrace, playset and two canopy trees leave room for play through the middle.',[['Patio',39,45,18,15],['Hot tub',44,46],['Playset',80,35,14,12],['Tree',18,12],['Tree',76,13]]]};
const palette={pave:'#d6bda0',furniture:'#ab8059',round:'#c2a787',water:'#84babe',structure:'#c5b394',play:'#d2ad78',sport:'#b0cca4',court:'#8bb7a1',garden:'#8da677',tree:'#8fb37b',human:'#d39a74'};
const obj=(name,x,y,w,h)=>({id:crypto.randomUUID?.()||String(Date.now()+Math.random()),name,x,y,w:w||cat[name][0],h:h||cat[name][1],angle:0});
const make=k=>({version:1,template:k,name:k,objects:scenarios[k][1].map(([name,x,y,w,h])=>obj(name,x,y-(['Patio','Dining table','Hot tub','Outdoor kitchen','Walkway'].includes(name)?northShift:0),w,h)),marks:[],year:10});
const storeKey='fieldplan251.v1',backupKey=storeKey+'.layouts';
let state,history=[],future=[],selection=null,tab='Plan',mode='Move',draft=[],pendingType=null;
let measurementName='',msg='',storageOK=true;function read(key,def){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}}
function write(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true}catch{storageOK=false;return false}}
const checkPt=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<10000);
function valid(s){return s&&s.version===1&&typeof s.name==='string'&&Object.hasOwn(scenarios,s.template)&&[0,5,10,20].includes(s.year)&&Array.isArray(s.objects)&&s.objects.length<=500&&new Set(s.objects.map(o=>o?.id)).size===s.objects.length&&s.objects.every(o=>o&&typeof o.id==='string'&&Object.hasOwn(cat,o.name)&&checkPt([o.x,o.y])&&[o.w,o.h].every(v=>Number.isFinite(v)&&v>=.25&&v<=500)&&Number.isFinite(o.angle))&&Array.isArray(s.marks)&&s.marks.length<=500&&s.marks.every(m=>m&&typeof m.label==='string'&&['Distance','Area','Clearance'].includes(m.type)&&Array.isArray(m.pts)&&m.pts.length>=(m.type==='Area'?3:2)&&m.pts.length<=1000&&m.pts.every(checkPt))}

function checkpoint(){history.push(JSON.stringify(state));if(history.length>60)history.shift();future=[]}
function persist(){write(storeKey,state);$('undo').disabled=!history.length;$('redo').disabled=!future.length}
function reverse(from,to){if(!from.length)return;to.push(JSON.stringify(state));state=JSON.parse(from.pop());selection=null;draft=[];update()}
$('undo').onclick=()=>reverse(history,future);$('redo').onclick=()=>reverse(future,history);
const layerLabels={terrain:'Terrain relief in 3D',referenceHouse:'Original house position comparison',clean:'Architectural site plan',bounds:'Property boundary',house:'House, porch & garage',walk:'Sidewalks',trail:'Asphalt trail',green:'Communal green space',neighbors:'Neighboring parcels',neighborHomes:'Representative neighboring homes',phasePads:'Numbered Phase 4 building pads',communityBuildings:'Wider neighborhood building massing in 3D',streets:'Neighborhood streets',oldDims:'August clearance & trail callouts',frontPaving:'Estimated driveway and entry walk',hardscape:'Design paving & walkways',contours:'Proposed finish contours',tree:'Trees and wooded edges traced from grading sheets',photoTrees:'Photo-based vegetation and perimeter woodland',setbacks:'Building setback envelope',easements:'Utility easements',dims:'Reference dimensions',compass:'North arrow',scale:'Scale bar',amenities:'Community amenities',social:'The Social & Adventure Hill',sun:'House shadow envelope',privacy:'Trail sightline experiment'};
const layers=Object.fromEntries(Object.keys(layerLabels).map(k=>[k,['terrain','clean','bounds','house','walk','frontPaving','hardscape','trail','green','neighbors','neighborHomes','phasePads','communityBuildings','streets','tree','photoTrees','amenities','social','dims','compass','scale'].includes(k)]));
let grid=0,snapMode='Features',sunDay=172,sunHour=12,viewer=50,s=1,cx=48,cy=57,W=0,H=0,ratio=1,fitMode=true;
const pics={};
function project(p){return [(p[0]-cx)*s+W/2,(p[1]-cy)*s+H/2]}function world(x,y){return [(x-W/2)/s+cx,(y-H/2)/s+cy]}
function fit(){s=Math.max(.5,Math.min((W-18)/143,(H-70)/188));cx=49;cy=59-(H<400?1:0);fitMode=true;draw()}
function zoom(k,x=W/2,y=H/2){let a=world(x,y);s=Math.max(.03,Math.min(70,s*k));cx=a[0]-(x-W/2)/s;cy=a[1]-(y-H/2)/s;fitMode=false;draw()}
function canvasResolution(scale){
  const width=Math.round(W*scale),height=Math.round(H*scale);
  if(C.width!==width)C.width=width;
  if(C.height!==height)C.height=height;
}
function resize(){let r=C.getBoundingClientRect();W=r.width;H=r.height;ratio=Math.min(devicePixelRatio||1,3);if(game.screen==='welcome'&&view3D){gameWelcomeCamera();draw();}else if(fitMode==='community'&&!view3D)fitCommunity();else if(fitMode==='neighborhood'&&!view3D)fitNeighborhood();else if(fitMode===true)fit();else draw()}
function line(ps,color,width=.3,dash=[],close=false,fill){if(!ps.length)return;ctx.beginPath();ctx.moveTo(...ps[0]);ps.slice(1).forEach(p=>ctx.lineTo(...p));if(close)ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(color){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}}
const poly=(ps,fill,stroke,width=.3)=>line(ps,stroke,width,[],true,fill);
function label(txt,x,y,size=2.1,color='#344c3c',halo=false){if(size<=4)size=Math.max(size,8/s);ctx.font='500 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';if(halo){ctx.strokeStyle='#f6f8e9';ctx.lineWidth=.7;ctx.lineJoin='round';ctx.strokeText(txt,x,y)}ctx.fillStyle=color;ctx.fillText(txt,x,y)}
function inside(p,ps){let c=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){let a=ps[i],b=ps[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const edges=ps=>ps.map((a,i)=>[a,ps[(i+1)%ps.length]]);
function hit(a,b,c,d){return cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0}
function overlap(a,b){return a.some(p=>inside(p,b))||b.some(p=>inside(p,a))||edges(a).some(e=>edges(b).some(f=>hit(...e,...f)))}
const foot=o=>footprint(o,state.year);
const footprint=(o,year)=>{const t=cat[o.name][2],round=['tree','round','human'].includes(t),factor=t==='tree'?({0:.22,5:.43,10:.68,20:1})[year]:1;let ps=round?Array.from({length:48},(_,i)=>[Math.cos(i*Math.PI/24)/2,Math.sin(i*Math.PI/24)/2]):[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];let a=rad(o.angle);return ps.map(([u,v])=>[o.x+factor*(u*o.w*Math.cos(a)-v*o.h*Math.sin(a)),o.y+factor*(u*o.w*Math.sin(a)+v*o.h*Math.cos(a))])};
function projectSeg(p,a,b){let x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return [a[0]+t*x,a[1]+t*y]}
function area(ps){return Math.abs(edges(ps).reduce((v,[a,b])=>v+a[0]*b[1]-b[0]*a[1],0))/2}
function intersectLine(a,b,c,d){let x=cross(c,d,a),y=cross(c,d,b),t=x/(x-y);return a.map((n,i)=>n+t*(b[i]-n))}
// Project the closest garage corner back to the 25 ft front setback.
// Translate north only so the recorded parcel and saved object positions stay fixed.
const referenceHouse=G.house.map(p=>p.slice());
const streetEdge=[G.lot[4],G.lot[0]];
const inwardDistance=p=>cross(...streetEdge,p)/dist(...streetEdge);
const nearestGarage=Math.min(...G.garage.map(inwardDistance));
const northShift=Math.max(0,(25-nearestGarage)/inwardNorthRate());
function inwardNorthRate(){return inwardDistance([0,-1])-inwardDistance([0,0])}
for(const key of ['house','garage','porch']){
  G[key]=G[key].map(([x,y])=>[x,y-northShift]);
}
for(let i=2;i<=3;i++){
  const side=i===2?[G.lot[2],G.lot[3]]:[G.lot[1],G.lot[0]];
  const [a,b]=side,y=G.house[0][1];
  G.yard[i]=[a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]),y];
}
G.yardArea=area(G.yard);

// 3D vertical origin. The Phase 4 plan labels this as Lot 251's finish grade.
const gradeDatum=G.alasdairGrade.pads[251].finish;
function polygonInvalid(points){
  const epsilon=1e-6;
  if(points.length<3)return true;
  if(points.some((p,i)=>points.slice(0,i).some(q=>dist(p,q)<epsilon)))return true;
  const onSegment=(p,a,b)=>dist(p,projectSeg(p,a,b))<epsilon;
  return edges(points).some(([a,b],i)=>edges(points).some(([c,d],j)=>{
    if(j<=i)return false;
    if(j===i+1)return onSegment(a,c,d)||onSegment(d,a,b);
    if(i===0&&j===points.length-1)return onSegment(b,c,d)||onSegment(c,a,b);
    return hit(a,b,c,d)||onSegment(a,c,d)||onSegment(b,c,d)||onSegment(c,a,b)||onSegment(d,a,b);
  }));
}


// Clip the parcel outline to each mesh cell so the surface follows the lot edges.
function clipGradeCell(polygon,x,y,size){
  for(const [axis,bound,sign] of [[0,x,1],[0,x+size,-1],[1,y,1],[1,y+size,-1]]){
    const clipped=[];
    for(const [a,b] of edges(polygon)){
      const da=(a[axis]-bound)*sign,db=(b[axis]-bound)*sign;
      if(da>=0)clipped.push(a);
      if((da<0)!==(db<0)){
        const t=da/(da-db);
        clipped.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
    }
    polygon=clipped;
  }
  return polygon;
}
const terrainCells=[];
for(let y=-8;y<144;y+=8)for(let x=0;x<104;x+=8){
  const pts=clipGradeCell(G.lotDisplay,x,y,8);
  if(pts.length>=3)terrainCells.push(pts);
}

function trailVisibility(x,b=G.house[1],includeProposed=true){
  const a=[x,trailMiddle3D(x)];
  const terrain=(x,y)=>layers.terrain?neighborhoodTerrain(x,y):0;
  const eye=5.5+terrain(...a),target=4+terrain(...b);
  const screens=(includeProposed?state.objects:[]).filter(o=>['Tree','Hedge','Fence'].includes(o.name))
    .map(o=>({object:o,plan:foot(o),base:terrain(o.x,o.y)}));
  const existing=layers.tree?trailScreenTrees.map(([x,y,width,height,style,depth=width])=>
    ({x,y,width,depth,height,base:terrain(x,y)})):[];
  const steps=Math.ceil(dist(a,b)*4);
  for(let i=1;i<steps;i++){
    const t=i/steps,point=a.map((v,j)=>v+t*(b[j]-v)),height=eye+t*(target-eye);
    if(height<terrain(...point))return {a,b,blocked:true,reason:'Estimated ground intersects'};
    for(const tree of existing){
      const h=height-tree.base;
      if(h<tree.height*.09||h>tree.height*.70)continue;
      const scale=h<tree.height*.16?.64:.85;
      if(Math.hypot((point[0]-tree.x)/(tree.width*scale/2),
                    (point[1]-tree.y)/(tree.depth*scale/2))<=1){
        return {a,b,blocked:true,reason:'Estimated existing evergreen screen'};
      }
    }
    for(const {object,plan,base} of screens){
      if(!inside(point,plan))continue;
      const h=height-base;
      if(object.name==='Tree'){
        const treeHeight={0:7,5:13,10:21,20:32}[state.year];
        if(h>=treeHeight*.38&&h<=treeHeight*.94)return {a,b,blocked:true,reason:'Modeled canopy intersects'};
      }else if(h>=0&&h<=(object.name==='Fence'?6:7)){
        return {a,b,blocked:true,reason:'Modeled screen intersects'};
      }
    }
  }
  return {a,b,blocked:false,reason:'No modeled obstruction'};
}

const trailScreenCache=new Map();
function trailScreenSummary(target){
  const key=JSON.stringify([target,layers.terrain,layers.tree,elevationMode]);
  if(trailScreenCache.has(key))return trailScreenCache.get(key);
  const west=G.lot[1][0],east=G.lot[2][0];
  let total=0,screened=0,treeScreened=0;
  const bands=[];
  for(let x=west;x<east;x+=2){
    const end=Math.min(x+2,east);
    const length=dist([x,trailMiddle3D(x)],[end,trailMiddle3D(end)]);
    const result=trailVisibility((x+end)/2,target,false);
    total+=length;
    if(!result.blocked)continue;
    screened+=length;
    if(result.reason==='Estimated existing evergreen screen'){
      treeScreened+=length;
      if(bands.at(-1)?.[1]===x)bands.at(-1)[1]=end;
      else bands.push([x,end]);
    }
  }
  const summary={total,screened,treeScreened,bands};
  trailScreenCache.set(key,summary);
  return summary;
}

const saved=read(storeKey,null);state=valid(saved)?saved:make('Open lawn');
// A save this version can't read is copied aside before the default layout replaces it.
const yardRescued=!valid(saved)&&keepUnreadable(storeKey);
function inset(ds){let ps=G.lot;let es=edges(ps).map(([a,b],i)=>{let len=dist(a,b),dx=-(b[1]-a[1])/len*ds[i],dy=(b[0]-a[0])/len*ds[i];return [a,b].map(([x,y])=>[x+dx,y+dy])});return es.map((e,i)=>intersectLine(...es[(i+es.length-1)%es.length],...e))}
const setbacks=inset([10,20,10,25,25]),eases=inset([7.5,7.5,7.5,10,10]);
function section(ps,y){let xs=[];for(let [a,b] of edges(ps))if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));return xs.sort((a,b)=>a-b)}
function lawn(st=state,yard=G.yard){let polys=st.objects.filter(o=>!['sport','human'].includes(cat[o.name][2])).map(o=>footprint(o,st.year)),total=0;let min=Math.min(...yard.map(p=>p[1])),max=Math.max(...yard.map(p=>p[1])),dy=(max-min)/360;
 for(let i=0;i<360;i++){let y=min+(i+.5)*dy,bd=section(yard,y);if(bd.length!==2)continue;let spans=[];for(let p of polys){let xs=section(p,y);for(let j=0;j<xs.length;j+=2)spans.push([Math.max(bd[0],xs[j]),Math.min(bd[1],xs[j+1])])}let end=bd[0],used=0;for(let [a,b] of spans.sort((a,b)=>a[0]-b[0])){used+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b)}total+=used*dy}return Math.max(0,area(yard)-total)}
function warnings(){let out=[],ps=state.objects.map(foot);state.objects.forEach((o,i)=>{let p=ps[i],t=cat[o.name][2];if(p.some(x=>!inside(x,G.lot)))out.push(o.name+' crosses the private parcel boundary.');if(overlap(p,G.lot)&&!p.every(x=>inside(x,eases)))out.push(o.name+' enters or spans a plotted utility band. Review access.');if(['structure','water'].includes(t)&&p.some(x=>!inside(x,setbacks)))out.push(o.name+' reaches outside the plotted building envelope. Applicability needs review.');if(overlap(p,G.house)||overlap(p,G.porch))out.push(o.name+' overlaps the assumed house or porch placement.');for(let j=0;j<i;j++)if(overlap(p,ps[j]))out.push(o.name+' overlaps '+state.objects[j].name+' (may be intentional).')});return out}
function trailY(x,list=G.nearSample){let j=list.findIndex(p=>p[0]>=x);if(j<=0)return list[j===0?0:list.length-1][1];let a=list[j-1],b=list[j];return a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]||1)}
function solar(){let g=2*Math.PI/365*(sunDay-1),d=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g),h=rad(15*(sunHour-12)),lat=rad(43.11),up=Math.sin(lat)*Math.sin(d)+Math.cos(lat)*Math.cos(d)*Math.cos(h);return {up,dx:G.heightReference*Math.cos(d)*Math.sin(h)/up,dy:G.heightReference*(Math.cos(lat)*Math.sin(d)-Math.sin(lat)*Math.cos(d)*Math.cos(h))/up}}
function getSight(){return trailVisibility(viewer)}
function drawObj(o){let p=foot(o),t=cat[o.name][2],sel=o.id===selection;ctx.save();if(t==='sport')ctx.globalAlpha=.64;poly(p,palette[t],sel?'#ad551f':'#5c735e',sel?.8:.35);ctx.translate(o.x,o.y);ctx.rotate(rad(o.angle));let w=o.w,h=o.h;
 if(t==='tree'){let f=({0:.22,5:.43,10:.68,20:1})[state.year];ctx.strokeStyle='#648862';ctx.lineWidth=.22;for(let i=0;i<9;i++){let a=i*.698;line([[0,0],[Math.cos(a)*w*.39*f,Math.sin(a)*h*.39*f]],'#648862',.19)}}
 if(t==='court'){let rw=o.name==='Pickleball with runoff'?w*44/60:w,rh=o.name==='Pickleball with runoff'?h*20/30:h;ctx.strokeStyle='white';ctx.lineWidth=.28;ctx.strokeRect(-rw/2+.2,-rh/2+.2,rw-.4,rh-.4);line([[0,-rh/2],[0,rh/2]],'#fff',.35);if(o.name.includes('Pickleball')&&!o.name.includes('practice'))for(let k of [-1,1]){line([[k*rw*7/44,-rh/2],[k*rw*7/44,rh/2]],'white',.25);line([[k*rw*7/44,0],[k*rw/2,0]],'white',.25)}}
 if(t==='pave'){ctx.strokeStyle='#b49e84';ctx.lineWidth=.16;for(let i=2;i<w;i+=3)line([[i-w/2,-h/2],[i-w/2,h/2]],'#b6a28c',.16)}
 if(o.name==='Playset'){poly([[-.40*w,-.32*h],[-.05*w,-.32*h],[-.05*w,.1*h],[-.40*w,.1*h]],'#ad8254','#866548',.18);line([[-.05*w,-.22*h],[.35*w,-.22*h],[.40*w,.11*h]],'#715743',.35);for(let k of [.09,.23])line([[k*w,-.22*h],[k*w,.03*h],[(k+.06)*w,.03*h]],'#755f4e',.19);line([[-.29*w,.10*h],[-.29*w,.33*h]],'#e3d2a2',1)}
 if(o.name==='Dining table'){for(let k of [-.31,0,.31])for(let v of [-1,1])poly([[k*w-.45,v*h*.5],[k*w+.45,v*h*.5],[k*w+.45,v*h*.33],[k*w-.45,v*h*.33]],'#efe1ca','#816a52',.1)}
 if(o.name==='Garden bed'||o.name==='Hedge'){for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse((i-2)*w*.17,0,w*.09,h*.36,0,0,Math.PI*2);ctx.fillStyle='#72965e';ctx.fill()}}
 if(o.name==='Person'){ctx.beginPath();ctx.arc(0,0,Math.min(w,h)*.29,0,7);ctx.fillStyle='#725e4b';ctx.fill()}
 if(o.name==='Fire circle'){ctx.beginPath();ctx.arc(0,0,Math.min(w,h)*.17,0,7);ctx.fillStyle='#936b4d';ctx.fill()}
 if(t==='water'){ctx.strokeStyle='#d3eeeb';ctx.lineWidth=.45;ctx.strokeRect(-w/2+.6,-h/2+.6,Math.max(0,w-1.2),Math.max(0,h-1.2))}
 if(t==='sport')line([[-w*.45,0],[w*.45,0]],'#537d52',.25,[1,.8]);
 if(s>=1.45&&o.w>4&&o.h>3&&t!=='tree')label(o.name,0,0,Math.min(1.9,w/(o.name.length*.58)),'#294638',true);ctx.restore()}
function dim(a,b,txt){line([a,b],'#4e705a',.27,[1,.55]);for(let p of [a,b]){ctx.beginPath();ctx.arc(...p,.54,0,Math.PI*2);ctx.fillStyle='#44634e';ctx.fill()}label(txt,(a[0]+b[0])/2,(a[1]+b[1])/2-1.6,2,'#33533f',true)}
function imageAt(k,x,y,w,h,alpha=1){if(pics[k]?.complete&&pics[k].naturalWidth){ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(pics[k],x,y,w,h);ctx.restore()}}
function draw(){if(!W||!H)return;if(typeof WorldEnv3D!=='undefined')WorldEnv3D.overlay();if(view3D){draw3D();return;}canvasResolution(ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle=layers.clean?'#d6e5ba':'#eceee5';ctx.fillRect(0,0,W,H);ctx.translate(W/2,H/2);ctx.scale(s,s);ctx.translate(-cx,-cy);
 const viewport=planViewport();
 drawCommunityPlan(viewport);
 if(layers.clean){drawNeighborhoodPlan(viewport);if(layers.amenities)drawAmenityPlan();if(layers.social)drawSocialPlan();drawCrossings((ring,color)=>{if(visiblePlanBounds(ring,viewport))poly(ring,color)});poly(G.lotDisplay,'#bed39a');planLawn(G.lotDisplay);
 if(layers.frontPaving){const p=frontPaving3D();poly(p.driveway,'#c5c1b5','#a49d90',.28);poly(p.entryWalk,'#c5c1b5','#a49d90',.28);poly(p.porch,'#c5c1b5','#a49d90',.28);}
 }
 if(layers.plot)imageAt('plot',(50-231.12)/3.6,(126-247.68)/3.6,679/3.6,734/3.6,.87);
 if(layers.grade)imageAt('neighborhood-grading',...neighborhood.sourceOverlay,.85);
 if(layers.contours)for(let [i,p] of G.contours.entries()){line(p,'#997d55',.32);let v=p[Math.floor(p.length*.55)];if(i===0)label('898 ft',...v,1.8,'#775c3b',true)}
 if(grid*s>=4){let [a,b]=world(0,0),[d,e]=world(W,H);ctx.beginPath();for(let x=Math.ceil(a/grid)*grid;x<=d;x+=grid){ctx.moveTo(x,b);ctx.lineTo(x,e)}for(let y=Math.ceil(b/grid)*grid;y<=e;y+=grid){ctx.moveTo(a,y);ctx.lineTo(d,y)}ctx.lineWidth=.6/s;ctx.strokeStyle='#70816c55';ctx.stroke()}
 if(tab==='Study'&&studyTool==='grade')drawStudyGrade();
 if(layers.easements||(tab==='Study'&&studyTool==='grade')){ctx.beginPath();for(let ps of [G.lot,eases]){ctx.moveTo(...ps[0]);ps.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath()}ctx.fillStyle='#d59c5450';ctx.fill('evenodd');line(eases,'#a26d33',.32,[2,.7,.4,.7],true)}
 if(layers.photoTrees)drawPerimeterTrees();
 if(layers.tree)drawMappedVegetation();
 if(layers.setbacks||(tab==='Study'&&studyTool==='grade'))line(setbacks,'#906687',.46,[1.6,1],true);
 if(layers.sun){let a=solar();if(a.up>.015){ctx.save();ctx.beginPath();let end=G.house.map(([x,y])=>[x+a.dx,y+a.dy]);ctx.fillStyle='#34485829';const path=ps=>{ctx.moveTo(...ps[0]);ps.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath()};path(end);for(let [u,v] of edges(G.house))if(cross(u,v,[u[0]+a.dx,u[1]+a.dy])<0)path([u,v,[v[0]+a.dx,v[1]+a.dy],[u[0]+a.dx,u[1]+a.dy]].reverse());ctx.fill();ctx.restore()}}
 if(layers.referenceHouse)line(referenceHouse,'#936a82',.53,[1.5,.8],true);
 if(layers.bounds)line(G.lotDisplay,'#3d5e45',.55,[],true);
 if(layers.house&&!(tab==='Study'&&studyTool==='revisions')){poly(G.house,'#eff0e9','#57655c',.55);poly(G.garage,'#d6d9d1','#788575',.33);if(!layers.frontPaving)poly(G.porch,'#ded7c7','#838977',.3);
 {ctx.save();ctx.beginPath();G.house.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.clip();imageAt('floor',G.house[0][0]+(648-864.64)/18,G.house[0][1]-.41/18,1142/18,1117/18,layers.floor?1:.18);ctx.restore()}if(!layers.floor&&s>=1.45){label('BIRCHWOOD',50,78,3.1);label('Proposed placement',50,82,1.9,'#708072');label('3-CAR GARAGE',32,103,2.1)}}

 if(tab==='Study'&&studyTool==='revisions')drawStudyRevision();
 if(layers.dims&&s>=1.45&&!(tab==='Study'&&studyTool==='revisions')){dim(G.lot[1],G.lot[2],'100.21 ft');const a=[G.house[0][0]+20,G.house[0][1]],b=projectSeg(a,G.lot[1],G.lot[2]);dim(a,b,fmt(dist(a,b))+' · est.');}
 if(layers.oldDims&&s>=1.45){for(let m of [...G.houseDims,...G.trailDims])dim(...m.pts,m.label)}
 for(let o of state.objects)if(layers.hardscape||cat[o.name][2]!=='pave')drawObj(o);
 if(layers.privacy){
   for(const [start,end] of trailScreenSummary(G.house[1]).bands){
     const count=Math.ceil((end-start)/2);
     const band=Array.from({length:count+1},(_,i)=>{
       const x=start+(end-start)*i/count;
       return [x,trailMiddle3D(x)];
     });
     line(band,'#a56d3b',3);
   }
   let v=getSight();line([v.a,v.b],v.blocked?'#a36c3e':'#526e91',.6,[2,1]);label(v.reason,viewer,v.a[1]-3,2,undefined,true)}
 if(layers.roadAudit)drawRoadAudit();else drawCommunityLabels();
 if(typeof lotFinder!=='undefined')lotFinder.drawMarker();
 if(game.screen!=='map')drawParcelNumbers(viewport);
 gameRenderPlan();
 for(let m of game.screen==='planner'?state.marks:[])drawMark(m);if(draft.length){if(mode==='Elevation')drawElevationMarks();else drawMark({pts:draft,type:mode,label:''});}
 ctx.setTransform(ratio,0,0,ratio,0,0);if(layers.compass){let x=W-26,y=70;poly([[x,y-9],[x-4,y+8],[x,y+5],[x+4,y+8]],'#3b5442');label('N',x,y-18,11)}if(layers.scale){let len=[1,2,5,10,20,50,100,200,500,1000].filter(n=>n*s<96).pop()||1;let x=W-23-len*s,y=H-69;line([[x,y-4],[x,y],[x+len*s,y],[x+len*s,y-4]],'#405544',1.6);label(len+' ft',x+len*s/2,y-10,11)}
}
function drawMark(m){let ps=m.pts;if(m.type==='Area'&&ps.length>=3){poly(ps,'#688ba536','#466b84',.36);label((m.label?m.label+' · ':'')+(polygonInvalid(ps)?'Invalid outline':num(area(ps))+' ft²'),...ps[0],2.1,'#264f70',true)}else if(ps.length===2)dim(...ps,(m.label?m.label+' · ':'')+fmt(dist(...ps)));for(let p of ps){ctx.beginPath();ctx.arc(...p,.55,0,7);ctx.fillStyle='#365e76';ctx.fill()}}
const opt=(arr,v)=>arr.map(k=>'<option '+(k===v?'selected':'')+'>'+esc(k)+'</option>').join('');
const btn=(id,t)=>'<button id="'+id+'">'+t+'</button>';
const hints={Move:'Drag objects or pan the plan',Distance:'Tap two points to measure',Area:'Tap corners, then finish the area',Clearance:'Tap a point, then the target edge',Elevation:'Tap ground for elevation · Tap twice for grade',Place:'Tap to place the object'};
function status(t){
  msg=t||'';
  if(view3D){
    const touch=globalThis.matchMedia?.('(pointer: coarse)')?.matches;
    if(walkView.active){
      if(walkView.mode==='bike'){
        if(walkView.freeLook)t=touch?'Stick steers and pedals · Drag to look · Sprint for more speed':'W pedal · Shift sprint · Space brake · ← → steer · F toggles free look';
        else t=touch?'Stick up to pedal · Down to brake · Release to coast':'Hold W to pedal · Release to coast · S or Space to brake · ← → steer · F for free look';
      }
      else t=touch?'Stick moves · Drag to look · Run, crouch or jump':'WASD move · Space jump · C crouch · Shift run · Drag to look';
    }else t=touch&&innerWidth<=400?'Pinch to zoom'
      :touch&&innerWidth<=520?(pan3D?'Drag to pan':'Drag to orbit')+' · Pinch to zoom'
      :touch?(pan3D?'Drag to pan':'Drag to orbit')+' · Pinch to zoom · Twist to rotate · Slide two fingers to tilt'
      :pan3D?'Drag to pan · Scroll to zoom · Shift or right-drag to orbit':'Drag to orbit · Scroll to zoom';
  }
  $('status').textContent=(storageOK?'':'Local save unavailable · ')+(t||hints[mode]);
}
function changeMode(k){measurementName='';mode=k;draft=[];pendingType=null;status();ui();draw()}
function update(){persist();ui();draw()}
function ui(){let p=$('panel');if(game.screen==='yard'){gameYardUI(p);status();return;}
 if(game.screen!=='planner'){status();return;}
 $('tabs').innerHTML=['Plan','Objects','Layers','Study'].map(k=>'<button data-tab="'+k+'" aria-pressed="'+(k===tab)+'" class="'+(k===tab?'on':'')+'">'+k+'</button>').join('');
 $('toolbar').innerHTML=['Move','Distance','Area','Clearance','Elevation'].map((k,i)=>'<button data-mode="'+k+'" aria-pressed="'+(mode===k)+'" class="'+(mode===k?'on':'')+'">'+['✥ ','↔ ','▱ ','⊥ ','↗ '][i]+k+'</button>').join('');
 let o=state.objects.find(v=>v.id===selection), box=warnings(),areaLeft=lawn();
 let metric='<div class="card metric"><div class="eyebrow">Open backyard estimate</div><b>'+num(areaLeft)+'</b> ft²<p>of '+num(G.yardArea)+' ft² behind the rear-wall plane</p></div>';
 let checks=box.length?'<details><summary>'+box.length+' placement note'+(box.length===1?'':'s')+'</summary>'+box.map(w=>'<div class="warn">'+esc(w)+'</div>').join('')+'</details>':'';
 let measuring=!view3D&&['Distance','Area','Clearance'].includes(mode);
 if(tab==='Plan'){p.innerHTML=metric+'<label for="scenario">Starting layout</label><select id="scenario">'+opt(Object.keys(scenarios),state.template)+'</select><p class="notice">'+scenarios[state.template][0]+'</p><div class="row"><button class="primary" id="compareLayouts">Compare layouts</button>'+btn('houseTrail','Measure house → trail')+btn('dimensionsAudit','Dimension check')+btn('lotRevisions','Lot revisions')+btn('backyardGrade','Backyard grading')+btn('addOpen','＋ Object')+btn('yardView','Backyard view')+btn('communityView','Explore neighborhood')+btn('neighborhoodView','Nearby blocks')+btn('neighborPlans','Neighbor home plans')+'</div>'+checks+'<div class="card"><div class="eyebrow">Site placement · provisional</div><p class="note">The planner shifts the September footprint about '+northShift.toFixed(1)+' ft north from the August overlay to reach the plotted 25 ft front setback. Enable Original house position comparison in Layers. Final staking may differ.</p></div><details><summary>How lawn area is counted</summary><p class="note">Private land behind the northernmost major wall. Coverage is clipped to this band. Overlapping items count once. Canopies reserve their displayed spread. Practice lanes, goals and people leave turf available. No slope or safety-zone deductions. Side-yard pockets lie outside the rear band.</p></details><details><summary>Plan sources &amp; accuracy</summary><p class="note">September architecture registered to the August lot fit. The footprint uses a provisional placement. Dimension check lists the basis for each distance.</p>'+btn('evidence','Model notes &amp; quick guide')+'</details>'}
 if(tab==='Objects'){p.innerHTML=(o?'<div class="card"><div class="eyebrow">Selected object</div><h2>'+esc(o.name)+'</h2><div class="cols">'+[['w',o.name==='Tree'?'Mature width (ft)':'Width (ft)'],['h',o.name==='Tree'?'Mature depth (ft)':'Depth (ft)'],['angle','Rotation (°)'],['x','Center east (ft)'],['y','Center south (ft)']].map(([k,l])=>'<label>'+l+'<input type="number" step="any" data-edit="'+k+'" value="'+Number(o[k].toFixed(3))+'"></label>').join('')+'</div><div class="row">'+btn('rotate','Rotate 90°')+btn('dup','Duplicate')+btn('del','Delete')+'</div></div>':'')+'<label for="objectList">Objects in this layout</label><select id="objectList"><option value="">Choose an object…</option>'+state.objects.map((v,i)=>'<option value="'+esc(v.id)+'" '+(selection===v.id?'selected':'')+'>'+esc(v.name)+' · '+(i+1)+'</option>').join('')+'</select>'+checks+'<h3>Add to the plan</h3><div class="items">'+Object.entries(cat).map(([k,v])=>'<button data-add="'+esc(k)+'">'+esc(k)+'<small>'+v[0]+' × '+v[1]+' ft</small></button>').join('')+'</div>'}
 if(tab==='Layers'){p.innerHTML='<h2>Map layers</h2>'+elevationControls()+'<div class="cols"><label>Grid spacing<select id="grid">'+opt(['Off','1 ft','5 ft','10 ft'],grid?grid+' ft':'Off')+'</select></label><label>Snap to<select id="snap">'+opt(['Features','Grid','Both','Off'],snapMode)+'</select></label></div><p class="note">Grid snapping uses 1 ft when the grid is hidden.</p><p class="note">Green outlines trace vegetation symbols on the grading sheets. A dot marks the approximate center of an individual symbol. 3D tree heights, species and positions within groups are estimated.</p><div class="list">'+Object.entries(layerLabels).map(([k,t])=>'<label><input data-layer="'+k+'" type="checkbox" '+(layers[k]?'checked':'')+'>'+t+'</label>').join('')+'</div>'}
 function trailScreenNote(){
   const dinette=trailScreenSummary(G.house[1]);
   const lawn=trailScreenSummary([50,25]);
   const feet=n=>Math.round(n/5)*5;
   return '<p class="note">Existing mapped evergreen estimate across the rear frontage. About '+feet(dinette.treeScreened)+' of '+feet(dinette.total)+' ft screened from the dinette and '+feet(lawn.treeScreened)+' ft from the middle lawn. The amber trail segment shows the dinette estimate. Photo-only vegetation is excluded.</p>';
 }
 if(tab==='Study'){let sr=solar(),sv=getSight();p.innerHTML='<h2>Landscape studies</h2><div class="card"><label>Tree growth assumption<select id="year">'+opt(['0','5','10','20'],String(state.year))+'</select></label><p class="note">Years after planting. Illustrative canopy diameter is 22%, 43%, 68% or 100% of the mature width. Edit mature dimensions per tree.</p></div><div class="card"><label><input id="sun" type="checkbox" '+(layers.sun?'checked':'')+'> House shadow envelope</label><label>Season<select id="day">'+[80,172,266,355].map((d,i)=>'<option value="'+d+'" '+(d===sunDay?'selected':'')+'>'+['March equinox','June solstice','September equinox','December solstice'][i]+'</option>').join('')+'</select></label><label>Local solar time · '+sunHour+':00<input id="hour" type="range" min="6" max="18" value="'+sunHour+'"></label><p class="note">'+(sr.up>0?'Solar altitude '+(Math.asin(sr.up)*180/Math.PI).toFixed(1)+'°.':'Sun below horizon.')+' Upper-envelope shadow at 27′ 2¼″ above first floor. Level ground, uniform full-height mass, approximate north. Solar noon differs from clock noon.</p></div><div class="card"><label><input id="privacy" type="checkbox" '+(layers.privacy?'checked':'')+'> Trail sightline</label><label>Walker position · '+viewer+' ft east<input id="viewer" type="range" min="0" max="100" value="'+viewer+'"></label><p class="note">'+sv.reason+'. The sightline runs from 5½ ft above the trail to 4 ft above ground at the dinette. Includes estimated grade, mapped evergreen screening when the trees layer is enabled, and your placed objects. Canopy density and seasonal gaps are approximate.</p>'+trailScreenNote()+'</div><button id="evidence">Model notes &amp; quick guide</button>'}
 if(tab==='Study'&&studyTool&&!view3D){
   p.innerHTML='<div class="row">'+btn('lotRevisions','Lot revisions')+btn('backyardGrade','Backyard grading')+
     btn('leaveLotStudy','Other studies')+'</div>'+(studyTool==='revisions'?revisionPanel():gradePanel());
   wireLotStudy();
 }
 if(mode==='Elevation'&&!view3D&&tab==='Plan'){
   p.insertAdjacentHTML('afterbegin','<div class="card"><div class="eyebrow">Ground elevation &amp; grade</div><p id="elevationInfo" aria-live="polite">'+elevationMessage(draft)+'</p>'+elevationControls()+btn('clearElevation','Clear points')+alasdairGradeNotes()+'</div>');
 }
 if(measuring){p.insertAdjacentHTML('afterbegin','<div class="card"><div class="eyebrow">'+mode+' tool</div><p>'+hints[mode]+'.</p><label>Measurement name<input id="markname" type="text" maxlength="70" value="'+esc(measurementName)+'" placeholder="e.g. Patio to rear boundary" ></label><div class="row">'+btn('finish',mode==='Area'?'Finish & save area':'Save measurement')+btn('cancelMark','Clear points')+'</div><p class="note" id="measureInfo"></p></div>');$('markname').oninput=e=>{measurementName=e.target.value};$('finish').onclick=saveMark;$('cancelMark').onclick=()=>{draft=[];draw();measureInfo()};measureInfo()}
 if(state.marks.length&&tab==='Plan'){p.insertAdjacentHTML('beforeend','<details open><summary>Saved measurements</summary>'+state.marks.map((m,i)=>'<div class="row"><span>'+esc(m.label)+' · '+(m.type==='Area'?(polygonInvalid(m.pts)?'Invalid outline':num(area(m.pts))+' ft²'):fmt(dist(...m.pts)))+'</span><button aria-label="Delete measurement" data-rm="'+i+'">×</button></div>').join('')+'</details>')}
 function on(id,ev,fn){if($(id))$(id)[ev]=fn}
 on('scenario','onchange',e=>{checkpoint();state=make(e.target.value);selection=null;draft=[];status('Starting layout applied · Undo restores the prior layout');update()});
 on('houseTrail','onclick',()=>{if(view3D)toggle3D(false);mode='Distance';let x=(G.lot[1][0]+G.lot[2][0])/2;draft=[[x,G.house[0][1]],[x,trailY(x)]];if(s*dist(...draft)<Math.min(H*.2,100)||draft.some(p=>{const [x,y]=project(p);return x<22||x>W-22||y<48||y>H-48}))fit();status('Rear wall at lot center → near trail edge');ui();$('markname').value=measurementName='Rear wall at lot center to trail';measureInfo();draw()});
 on('communityView','onclick',exploreCommunity);on('neighborhoodView','onclick',fitNeighborhood);on('neighborPlans','onclick',showNeighborHomes);on('yardView','onclick',()=>{if(view3D){preset3D('Backyard');return;}s=Math.min((W-28)/115,(H-70)/93);cx=50;cy=15;fitMode=false;draw()});on('addOpen','onclick',()=>{tab='Objects';ui()});on('evidence','onclick',showReport);on('dimensionsAudit','onclick',showDimensions);on('compareLayouts','onclick',showLayoutComparison);
 on('objectList','onchange',e=>{selection=e.target.value||null;ui();draw()});
 on('rotate','onclick',()=>{checkpoint();o.angle=(o.angle+90)%360;update()});on('dup','onclick',()=>{if(state.objects.length>=500){status('Layout limit reached. Remove an object before duplicating.');return}checkpoint();let copy={...obj(o.name,o.x+3,o.y+3,o.w,o.h),angle:o.angle};state.objects.push(copy);selection=copy.id;update()});on('del','onclick',()=>{checkpoint();state.objects=state.objects.filter(v=>v!==o);selection=null;update()});
 on('lotRevisions','onclick',()=>showLotStudy('revisions'));
 on('backyardGrade','onclick',()=>showLotStudy('grade'));
 on('leaveLotStudy','onclick',()=>{studyTool='';ui();draw();});
 on('clearElevation','onclick',()=>{draft=[];status();ui();draw()});
 on('grid','onchange',e=>{grid=parseInt(e.target.value)||0;draw()});on('snap','onchange',e=>snapMode=e.target.value);
 on('year','onchange',e=>{checkpoint();state.year=+e.target.value;update()});
 for(let id of ['sun','privacy'])on(id,'onchange',e=>{layers[id]=e.target.checked;ui();draw()});
 for(let id of ['day','hour','viewer'])on(id,'onchange',e=>{if(id==='day')sunDay=+e.target.value;if(id==='hour')sunHour=+e.target.value;if(id==='viewer')viewer=+e.target.value;ui();draw()});
 if(!msg)status();
}
function measureInfo(){if(!$('measureInfo'))return;let ready=mode==='Area'?draft.length>=3:draft.length===2;$('finish').disabled=!ready;$('measureInfo').textContent=ready?(mode==='Area'?(polygonInvalid(draft)?'Outline overlaps or repeats':num(area(draft))+' ft²'):fmt(dist(...draft))+' · '+dist(...draft).toFixed(2)+' ft'):draft.length+' point'+(draft.length===1?'':'s')+' selected'}
function selfCross(ps){return polygonInvalid(ps)}
function saveMark(){if(state.marks.length>=500){status('Layout limit reached. Remove a measurement before saving another.');return}if(mode==='Area'&&(selfCross(draft)||area(draft)<.001)){status('Draw a simple polygon with nonzero area');return}checkpoint();state.marks.push({label:$('markname').value.trim()||mode+' '+(state.marks.length+1),type:mode,pts:draft});draft=[];measurementName='';status('Measurement saved');update()}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let d=b.dataset;if(d.tab){tab=d.tab;ui();draw();$('tabs').querySelector('[data-tab="'+tab+'"]').focus({preventScroll:true})}if(d.mode){tab='Plan';changeMode(d.mode)}if(d.add){if(view3D)toggle3D(false);mode='Place';pendingType=d.add;draft=[];status('Tap the plan to place '+pendingType);ui()}if(d.rm!==undefined){checkpoint();state.marks.splice(+d.rm,1);update()}});
document.addEventListener('change',e=>{let d=e.target.dataset;if(d.elevationSurface!==undefined){elevationMode=e.target.value;if(mode==='Elevation'&&draft.length)status(elevationMessage(draft));ui();draw();return}if(d.layer){layers[d.layer]=e.target.checked;draw()}if(d.edit){let o=state.objects.find(v=>v.id===selection),v=e.target.valueAsNumber;if(!o||!Number.isFinite(v)||Math.abs(v)>9999||(['w','h'].includes(d.edit)&&(v<.25||v>500))){status('Enter a valid dimension from 0.25 to 500 ft or a valid coordinate');ui();return}checkpoint();o[d.edit]=v;update()}});
function measurementEdges(ignore=null){
  const polygons=[G.lotDisplay,...state.objects.filter(o=>o.id!==ignore).map(foot)];
  const lines=[];
  if(layers.house)polygons.push(G.house,G.porch);
  if(layers.frontPaving){const p=frontPaving3D();polygons.push(p.driveway,p.porch,p.entryWalk);lines.push(G.streetCurb)}
  if(layers.neighbors)polygons.push(...neighborhood.lots.map(lot=>lot.outline));
  if(layers.streets){
    for(const road of neighborhood.roads)if(road.name!=='Junction')lines.push(...road.sides);
    lines.push(...neighborhood.curbs.map(([back])=>back));
    polygons.push(...neighborhood.pavement.flatMap(({rings})=>rings));
  }
  if(layers.trail)lines.push(...neighborhoodTrailRibbons.flat());
  if(layers.walk)lines.push(...neighborhood.sidewalks.flat(),...highlanderSidewalks.flat());
  if(layers.setbacks)polygons.push(setbacks);
  if(layers.easements)polygons.push(eases);
  return [...polygons.flatMap(edges),...lines.flatMap(openEdges)].filter(([a,b])=>dist(a,b)>1e-5);
}
function closestFeature(p,edgeOnly=false,ignore=null){
  const corners=[...G.lot,...(layers.house?G.house:[])];
  const corner=corners.reduce((best,q)=>dist(p,q)<dist(p,best)?q:best,corners[0]);
  if(!edgeOnly&&dist(p,corner)*s<8)return corner;
  return nearestOnEdges(p,measurementEdges(ignore))?.hit;
}
function snap(p,ignore){let candidates=[];if(['Grid','Both'].includes(snapMode)){let step=grid||1;candidates.push(p.map(v=>Math.round(v/step)*step))}if(['Features','Both'].includes(snapMode)){let q=closestFeature(p,false,ignore);if(dist(p,q)*s<=10)candidates.push(q)}return candidates.sort((a,b)=>dist(p,a)-dist(p,b))[0]||p}
function tap(p){
 if(game.screen==='map')return;
 if(tab==='Study'&&studyTool==='grade'){
   gradeObject=[...state.objects].reverse().find(o=>inside(p,foot(o)))?.id||null;
   selection=gradeObject;
   ui();draw();
   const result=elevationReading(p);
   if(result.display)status(result.text+' · '+localSlope(...p).percent.toFixed(1)+'% modeled grade');
   return;
 }
 if(mode==='Elevation'){
   if(draft.length===2)draft=[];
   draft.push(p);
   const reading=elevationMessage(draft);
   if($('elevationInfo'))$('elevationInfo').textContent=reading;
   status(reading);draw();return;
 }
 if(mode==='Move'){let o=[...state.objects].reverse().find(o=>(layers.hardscape||cat[o.name][2]!=='pave')&&inside(p,foot(o)));selection=o?.id||null;if(o)tab='Objects';ui();draw();return}
 if(mode==='Place'&&pendingType){if(state.objects.length>=500){status('Layout limit reached. Remove an object before adding another.');return}checkpoint();let a=snap(p);let o=obj(pendingType,...a);state.objects.push(o);selection=o.id;mode='Move';pendingType=null;tab='Objects';status(o.name+' placed');update();return}
 if(mode==='Area'){
   const point=snap(p);
   if(draft.length>=3&&dist(point,draft[0])<1e-6){status('Use Finish & save area to close the outline');return}
   if(draft.length>=1000){status('Outline limit reached. Finish this area before starting another.');return}
   if(draft.some(q=>dist(q,point)<1e-6)){status('This corner has already been used');return}
   draft.push(point);
 }
 else if(mode==='Clearance'&&draft.length===1){
   const edge=nearestOnEdges(p,measurementEdges());
   if(!edge||edge.length*s>15){status('Tap close to the target edge');return}
   const {a,b}=edge,q=projectSeg(draft[0],a,b);
   draft.push(q);status(dist(q,a)<.001||dist(q,b)<.001?'Nearest point is the edge endpoint':'Perpendicular to selected edge');
 }
 else{if(draft.length===2)draft=[];draft.push(snap(p))}measureInfo();draw();if(draft.length===2&&mode!=='Area')status(fmt(dist(...draft))+' · '+(mode==='Clearance'?msg:'Distance'))}
let active=new Map,drag=null,pinch=null;
function local(e){let r=C.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function mid(a,b){return [(a[0]+b[0])/2,(a[1]+b[1])/2]}
C.onpointerdown=e=>{if(view3D&&walkView.active){walkPointerDown(e);return}if(view3D){if(e.button>=0&&e.button<=2){if(e.button!==0)e.preventDefault();orbitDown(e)}return}if(e.button!==0)return;let q=local(e),p=world(...q);C.setPointerCapture(e.pointerId);active.set(e.pointerId,q);if(active.size===2){if(drag?.o&&drag.moved)update();let [a,b]=active.values();pinch={start:dist(a,b),s,anchor:world(...mid(a,b))};drag=null;return}if(active.size>2)return;
 let o=mode==='Move'&&[...state.objects].reverse().find(v=>(layers.hardscape||cat[v.name][2]!=='pave')&&inside(p,foot(v)));drag={id:e.pointerId,start:q,cx,cy,o,x:o?.x,y:o?.y,moved:false};};
C.onpointermove=e=>{if(view3D&&walkView.active){walkPointerMove(e);return}if(view3D){orbitMove(e);return}if(!active.has(e.pointerId))return;let q=local(e);active.set(e.pointerId,q);if(active.size>=2&&pinch){let [a,b]=active.values(),m=mid(a,b);s=Math.max(.03,Math.min(70,pinch.s*dist(a,b)/Math.max(1,pinch.start)));cx=pinch.anchor[0]-(m[0]-W/2)/s;cy=pinch.anchor[1]-(m[1]-H/2)/s;fitMode=false;draw();return}
 if(!drag||drag.id!==e.pointerId||dist(drag.start,q)<3&&!drag.moved)return;if(!drag.moved&&drag.o){checkpoint();selection=drag.o.id}drag.moved=true;let dx=(q[0]-drag.start[0])/s,dy=(q[1]-drag.start[1])/s;if(drag.o){[drag.o.x,drag.o.y]=snap([drag.x+dx,drag.y+dy],drag.o.id)}else{cx=drag.cx-dx;cy=drag.cy-dy;fitMode=false}draw()};
function release(e,cancel){if(view3D&&walkView.active){walkPointerUp(e,cancel);return}if(view3D){orbitUp(e);return}if(!active.has(e.pointerId))return;let q=local(e);active.delete(e.pointerId);if(pinch){if(active.size<2)pinch=null;drag=null;return}if(drag?.o&&drag.moved){if(tab==='Study'&&studyTool==='grade')gradeObject=drag.o.id;else tab='Objects';update()}else if(drag&&!drag.moved&&!cancel)tap(world(...q));drag=null}
C.onpointerup=e=>release(e,false);
C.onpointercancel=e=>release(e,true);
C.onlostpointercapture=e=>{if(walkView.active)walkPointerUp(e,true);else if(view3D)orbitUp(e)};
C.oncontextmenu=e=>{if(view3D)e.preventDefault()};
C.ondblclick=e=>{if(view3D&&!walkView.active)zoom3D(1/1.65,local(e))};
C.onkeydown=e=>keyboard3D(e);
C.addEventListener('wheel',e=>{
  e.preventDefault();
  if(view3D){
    if(walkView.active)return;
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);
    zoom3D(Math.exp(Math.max(-.38,Math.min(.38,pixels*.002))),local(e));
  }else zoom(Math.exp(-Math.sign(e.deltaY)*.15),...local(e));
},{passive:false});
$('plus').onclick=()=>view3D?zoom3D(1/1.3):zoom(1.3);$('minus').onclick=()=>view3D?zoom3D(1.3):zoom(1/1.3);$('fit').onclick=()=>view3D?preset3D('Overview'):fit();function panelHidden(hidden){
  document.body.classList.toggle('hidepanel',hidden);
  $('panelToggle').setAttribute('aria-expanded',String(!hidden));
  $('panelToggle').textContent=hidden?'Show panel':'Hide panel';
}
$('panelToggle').onclick=()=>panelHidden(!document.body.classList.contains('hidepanel'));
let panelBeforeFullscreen=false;
document.addEventListener('fullscreenchange',()=>{
  panelHidden(document.fullscreenElement?true:panelBeforeFullscreen);
});
$('full').onclick=async()=>{
  if(document.fullscreenElement){await document.exitFullscreen();return}
  panelBeforeFullscreen=document.body.classList.contains('hidepanel');
  try{await document.documentElement.requestFullscreen()}catch{panelHidden(!panelBeforeFullscreen)}
};
function download(name,blob){let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function modal(html){$('modal').onclick=null;$('modal').innerHTML=html;if(!$('dialog').open)$('dialog').showModal()}$('close').onclick=()=>$('dialog').close();
const safeName=()=>state.name.replace(/[^a-z0-9 -]/gi,'').slice(0,65)||'Lot 251';
function library(){let db=read(backupKey,null);if(!Array.isArray(db)||!db.every(valid))keepUnreadable(backupKey);return Array.isArray(db)?db.filter(valid):[]}
// Unreadable saves are kept under <key>.unreadable (newest first, up to 3) so that writing a
// default never destroys them, for example a save from a newer version or a damaged write.
function keepUnreadable(key){
  try{
    const raw=localStorage.getItem(key);
    if(raw===null)return false;
    const spare=key+'.unreadable';
    let kept=[];try{kept=JSON.parse(localStorage.getItem(spare))||[]}catch{}
    if(!Array.isArray(kept))kept=[];
    if(!kept.some(entry=>entry?.data===raw)){
      kept.unshift({keptAt:new Date().toISOString(),data:raw});
      localStorage.setItem(spare,JSON.stringify(kept.slice(0,3)));
    }
    return true;
  }catch{return false}
}
function unreadableSaves(){
  return [storeKey,backupKey].flatMap(key=>{
    const kept=read(key+'.unreadable',[]);
    return Array.isArray(kept)?kept.map(entry=>({key,...entry})):[];
  });
}
function downloadUnreadableSaves(){
  download('olde-highlander-unreadable-saves.json',
    new Blob([JSON.stringify(unreadableSaves(),null,2)],{type:'application/json'}));
}
function fileMenu(){let db=library();modal('<h2>Layouts &amp; export</h2><p class="note">This browser autosaves your working layout. Export JSON for a backup or a different device.</p><label>Save a named copy<input id="saveName" type="text" maxlength="80" value="'+esc(state.name)+'"></label><button class="primary wide" id="saveCopy">Save layout</button><h3>Saved layouts</h3><div id="copies">'+(db.length?db.map((v,i)=>'<button data-load="'+i+'">'+esc(v.name)+'</button>').join(' '):'<p class="note">Your named layouts will appear here.</p>')+'</div>'+(unreadableSaves().length?'<h3>Unreadable saves</h3><p class="note">This browser kept a copy of a save this version couldn’t open.</p>'+btn('rescueSaves','Download unreadable saves'):'')+'<h3>Project files</h3><div class="row">'+btn('json','Export project JSON')+btn('import','Import JSON')+btn('geo','Geometry JSON')+'</div><h3>Current map view</h3><div class="row">'+btn('png','Save PNG')+btn('pdf','Save PDF')+'</div><p class="note">PNG and PDF use the current zoom, layers and objects.</p><h3>Documentation</h3>'+btn('report','Model notes &amp; quick guide')+'<p id="fileMsg" role="status"></p>');
 if($('rescueSaves'))$('rescueSaves').onclick=downloadUnreadableSaves;
 $('saveCopy').onclick=()=>{let n=$('saveName').value.trim();if(!n){$('fileMsg').textContent='Enter a name for this layout.';$('saveName').focus();return}let c=structuredClone(state);c.name=n;db.push(c);if(!write(backupKey,db)){db.pop();$('fileMsg').textContent='Browser storage unavailable. Export project JSON.';return}checkpoint();state.name=n;update();fileMenu();$('fileMsg').textContent='Saved '+n};
 $('copies').onclick=e=>{let idx=e.target.dataset.load;if(idx===undefined)return;checkpoint();state=structuredClone(db[idx]);selection=null;draft=[];mode='Move';status('Loaded '+state.name);$('dialog').close();update()};
 $('json').onclick=()=>download(safeName()+'.json',new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));$('geo').onclick=()=>download('lot251-geometry.json',new Blob([JSON.stringify(G,null,2)],{type:'application/json'}));$('import').onclick=()=>$('importer').click();
 $('png').onclick=()=>{if(view3D){finish3DMotion(false);draw();}C.toBlob(b=>{if(b)download(safeName()+'.png',b)})};$('pdf').onclick=()=>{if(view3D){finish3DMotion(false);draw();}let jpg=C.toDataURL('image/jpeg',.95).split(',')[1];let bytes=Uint8Array.from(atob(jpg),v=>v.charCodeAt(0));download(safeName()+'.pdf',mapPDF(bytes,C.width,C.height,lawn()))};$('report').onclick=showReport}
$('files').onclick=fileMenu;$('importer').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{if(f.size>5e6)throw Error();let v=JSON.parse(await f.text());if(!valid(v))throw Error();checkpoint();state=v;selection=null;draft=[];mode='Move';$('dialog').close();status('Project imported');update()}catch{$('fileMsg').textContent='Import failed. Choose a version 1 Explorer project JSON.'}e.target.value=''};
