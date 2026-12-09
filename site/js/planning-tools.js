/* Olde Highlander Explorer: planning-tools.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// All comparisons use the same local plan coordinates, in feet.
const comparisonTemplates=['Open lawn','Compact northeast patio','Outdoor entertaining'];
const playWidth=20;
const planExtent=[-5,-12,110,75];

function addDefaultHomePatio(){
  const key='fieldplan251.rear-patio-seeded';
  if(read(key,false))return;
  if(state.objects.some(item=>item.name==='Patio')){write(key,true);return;}
  if(state.objects.length>=500)return;
  const placements=[[69,44.5,16,12],[66,41,14,11],[57,39,12,10],[43,40,12,10]];
  const patio=placements.map(([x,y,w,h])=>obj('Patio',x,y-northShift,w,h)).find(item=>{
    const ring=foot(item);
    return ring.every(point=>inside(point,G.yard))&&!ringContact(ring,G.house)&&
      !state.objects.some(other=>cat[other.name][2]!=='sport'&&
        (ringContact(ring,foot(other))||inside(ring[0],foot(other))||inside(foot(other)[0],ring)));
  });
  if(!patio)return;
  state.objects.push(patio);
  if(write(storeKey,state))write(key,true);
}

function sliderThreshold(){
  const [a,b]=G.house.slice(1,3);
  const [offset,,width]=exterior3D.openings['1,2'].find(opening=>opening[5]==='slider');
  const fraction=(offset+width/2)/dist(a,b);
  return a.map((coordinate,axis)=>coordinate+(b[axis]-coordinate)*fraction);
}

function comparisonGrid(door){
  const x0=Math.floor(Math.min(...G.yard.map(p=>p[0])));
  const y0=Math.floor(Math.min(...G.yard.map(p=>p[1])));
  const width=Math.ceil(Math.max(...G.yard.map(p=>p[0])))-x0;
  const height=Math.ceil(door[1]+5)-y0;
  return {x0,y0,width,height,point:i=>[x0+i%width+.5,y0+Math.floor(i/width)+.5]};
}

function cellCorners([x,y],half=.5){
  return [[x-half,y-half],[x+half,y-half],[x+half,y+half],[x-half,y+half]];
}

function layoutMasks(layout,grid){
  const {width,height,x0,y0,point}=grid;
  const size=width*height;
  const turf=new Uint8Array(size),walking=new Uint8Array(size),patio=new Uint8Array(size);
  const onParcel=p=>inside(p,G.lotDisplay);
  for(let i=0;i<size;i++){
    const corners=cellCorners(point(i),.499999);
    turf[i]=corners.every(p=>inside(p,G.yard));
    walking[i]=corners.every(onParcel);
  }
  const placed=layout.objects.map(o=>({name:o.name,kind:cat[o.name][2],points:footprint(o,layout.year)}));
  for(const item of [...placed,{kind:'wall',points:G.house}]){
    if(item.kind==='human'||item.kind==='sport')continue;
    const xs=item.points.map(p=>p[0]),ys=item.points.map(p=>p[1]);
    const left=Math.max(0,Math.floor(Math.min(...xs)-x0));
    const right=Math.min(width,Math.ceil(Math.max(...xs)-x0));
    const top=Math.max(0,Math.floor(Math.min(...ys)-y0));
    const bottom=Math.min(height,Math.ceil(Math.max(...ys)-y0));
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
      const i=y*width+x,center=point(i),centerInside=inside(center,item.points);
      if(centerInside&&item.name==='Patio')patio[i]=1;
      if(!centerInside&&!overlap(cellCorners(center,.499999),item.points))continue;
      turf[i]=0;
      if(item.kind!=='pave')walking[i]=0;
    }
  }
  return {turf,walking,patio,placed};
}

function neighbors(index,grid){
  const {width,height}=grid,y=Math.floor(index/width),x=index%width;
  return [x>0?index-1:-1,x+1<width?index+1:-1,y>0?index-width:-1,y+1<height?index+width:-1];
}

function largestLawn(turf,grid){
  const visited=new Uint8Array(turf.length);
  let largest=0;
  for(let i=0;i<turf.length;i++){
    if(!turf[i]||visited[i])continue;
    const region=[i];
    visited[i]=1;
    for(let j=0;j<region.length;j++)for(const next of neighbors(region[j],grid)){
      if(next<0||!turf[next]||visited[next])continue;
      visited[next]=1;
      region.push(next);
    }
    largest=Math.max(largest,region.length);
  }
  return largest;
}

function longestLane(turf,{width,height,x0,y0},laneWidth=playWidth){
  let best=null;
  for(const northSouth of [false,true]){
    const across=northSouth?width:height,along=northSouth?height:width;
    const clear=(a,b)=>turf[northSouth?b*width+a:a*width+b];
    for(let a=0;a+laneWidth<=across;a++){
      let start=0;
      for(let b=0;b<along;b++){
        let end=b+1;
        for(let k=a;k<a+laneWidth;k++)if(!clear(k,b)){end=b;break;}
        if(end===b){start=b+1;continue;}
        const length=end-start;
        if(length<=0||(best&&length<=best.length))continue;
        best={
          length,axis:northSouth?'north–south':'east–west',
          x:x0+(northSouth?a:start),y:y0+(northSouth?start:a),
          w:northSouth?laneWidth:length,h:northSouth?length:laneWidth
        };
      }
    }
  }
  return best;
}

function sliderRoutes(door,grid,{walking,patio,turf,placed}){
  // Start just east of the threshold and turn into the first full 1 ft cell.
  // The threshold itself lies on the modeled house polygon.
  const {width,height,x0,y0,point}=grid;
  const x=Math.ceil(door[0])-x0,y=Math.floor(door[1])-y0;
  const start=y*width+x;
  if(x<0||x>=width||y<0||y>=height||!walking[start])return {};
  const center=point(start),thresholdLeg=[center[0],door[1]];
  const blocked=placed.some(({kind,points})=>
    !['pave','sport','human'].includes(kind)&&
    (inside(door,points)||inside(thresholdLeg,points)||edges(points).some(edge=>hit(door,thresholdLeg,...edge))));
  if(blocked)return {};
  const parent=new Int32Array(walking.length).fill(-1);
  parent[start]=start;
  const queue=[start];
  let patioEnd=-1,lawnEnd=-1;
  for(let i=0;i<queue.length;i++){
    const here=queue[i];
    if(patio[here]&&patioEnd<0)patioEnd=here;
    if(turf[here]&&lawnEnd<0)lawnEnd=here;
    if(patioEnd>=0&&lawnEnd>=0)break;
    for(const next of neighbors(here,grid)){
      if(next<0||!walking[next]||parent[next]>=0)continue;
      parent[next]=here;
      queue.push(next);
    }
  }
  function route(end){
    if(end<0)return null;
    const points=[point(end)];
    while(end!==start){end=parent[end];points.push(point(end));}
    points.push(thresholdLeg,door);points.reverse();
    return {points,length:points.slice(1).reduce((total,p,i)=>total+dist(points[i],p),0)};
  }
  return {patio:route(patioEnd),lawn:route(lawnEnd)};
}

function compareLayout(layout,laneWidth=playWidth){
  const door=sliderThreshold(),grid=comparisonGrid(door),masks=layoutMasks(layout,grid);
  return {
    door,placed:masks.placed,total:lawn(layout),
    largest:largestLawn(masks.turf,grid),lane:longestLane(masks.turf,grid,laneWidth),
    routes:sliderRoutes(door,grid,masks)
  };
}

function comparisonMap(result){
  const coordinates=points=>points.map(point=>point.map(n=>n.toFixed(2)).join(',')).join(' ');
  const polygon=(points,fill,stroke='#8c9c86')=>'<polygon points="'+coordinates(points)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".45"/>';
  const route=(item,color,dash='')=>item?'<polyline points="'+coordinates(item.points)+'" fill="none" stroke="'+color+'" stroke-width="1.25" stroke-linejoin="round" stroke-linecap="round" '+dash+'/>':'';
  const {door,placed,lane,routes}=result;
  const trail=Array.from({length:12},(_,i)=>{const x=i*10-5;return [x,trailY(x)]});
  const play=lane?'<rect x="'+lane.x+'" y="'+lane.y+'" width="'+lane.w+'" height="'+lane.h+'" rx="1" fill="#6a9a67" fill-opacity=".48" stroke="#315d39" stroke-width=".6"/>':'';
  return '<svg class="compare-map" viewBox="'+planExtent.join(' ')+'" role="img" aria-label="Scaled rear yard plan with '+(lane?'longest clear lane and ':'')+'slider at the east dinette wall">'+
    '<polyline points="'+coordinates(trail)+'" fill="none" stroke="#a4a99c" stroke-width="3"/>'+
    polygon(G.lotDisplay,'#edf0e1')+polygon(G.yard,'#dce8ca')+
    placed.filter(item=>item.kind!=='sport'&&item.kind!=='human').map(item=>polygon(item.points,palette[item.kind])).join('')+
    polygon(G.house,'#fbfaf3','#657469')+play+route(routes.lawn,'#285b72','stroke-dasharray="1.7 1.45"')+
    route(routes.patio,'#285b72')+'<circle cx="'+door[0]+'" cy="'+door[1]+'" r="1.15" fill="#285b72" stroke="white" stroke-width=".45"/>'+
    '<path d="M2 58h10m-10-1v2m10-2v2" stroke="#586b5c" stroke-width=".45"/><text x="7" y="56" text-anchor="middle" fill="#44594c" font-size="2.7">10 ft</text></svg>';
}

function showLayoutComparison(){
  const choices=[
    {label:'Working · '+state.name,layout:state},
    ...Object.keys(scenarios).map(name=>({label:name,layout:make(name)})),
    ...library().map(layout=>({label:layout.name+' · saved',layout}))
  ];
  const results=new Map();
  const selected=comparisonTemplates.map(name=>name===state.template?0:choices.findIndex(choice=>choice.label===name));
  let laneWidth=playWidth;
  const options=choices.map((choice,i)=>'<option value="'+i+'">'+esc(choice.label)+'</option>').join('');
  modal('<section class="comparison"><h2>Compare backyard layouts</h2><p>See what fits on the same scale. Choose a preset, a saved layout, or your working layout in any column.</p>'+
    '<label class="compare-width" for="compareWidth">Clear lane width <select id="compareWidth">'+
    [6,10,20,30].map(width=>'<option value="'+width+'" '+(width===playWidth?'selected':'')+'>'+width+' ft</option>').join('')+'</select></label>'+
    '<p class="compare-mobile note">Swipe the cards to see all three layouts.</p>'+
    '<div class="compare-cards" aria-label="Layout comparison" tabindex="0">'+selected.map((i,slot)=>
      '<article class="compare-card"><label for="compareChoice'+slot+'">Layout '+(slot+1)+'</label>'+
      '<select id="compareChoice'+slot+'" data-compare-choice="'+slot+'">'+options+'</select><div id="compareResult'+slot+'"></div></article>'
    ).join('')+'</div><p class="note compare-legend"><span>■</span> Clear play lane <span>●</span> East slider · Solid route to patio · Dashed route to lawn</p>'+
    '<details><summary>How these estimates are calculated</summary><p class="note">Play lanes use a continuous strip at the selected width running east–west or north–south. Connected lawn and lanes use full 1 ft squares behind the rear wall and subtract objects, paving and modeled tree canopies at each layout’s selected age. Sports overlays and people leave turf open. Slider distances follow a path around obstacles to the first usable patio or lawn square. Routes can cross grass. These are horizontal planning estimates and exclude slope and equipment clearances.</p></details></section>');
  function render(slot){
    const index=selected[slot],choice=choices[index];
    const key=index+':'+laneWidth;
    if(!results.has(key))results.set(key,compareLayout(choice.layout,laneWidth));
    const result=results.get(key),{lane,routes}=result;
    const length=route=>route?'~'+Math.round(route.length)+' ft':'No clear route';
    const patioValue=result.placed.some(item=>item.name==='Patio')?length(routes.patio):'No patio';
    $('compareResult'+slot).innerHTML=comparisonMap(result)+
      '<div class="compare-lane"><strong>'+(lane?lane.length+' ft':'No lane found')+'</strong><div>Longest '+laneWidth+' ft wide lane'+(lane?' · '+lane.axis:'')+'</div></div>'+
      '<dl class="compare-stats"><div><dt>Largest connected lawn</dt><dd>~'+num(result.largest)+' ft²</dd></div>'+
      '<div><dt>Total open lawn</dt><dd>~'+num(result.total)+' ft²</dd></div>'+
      '<div><dt>Slider to patio edge</dt><dd>'+patioValue+'</dd></div>'+
      '<div><dt>Slider to open lawn</dt><dd>'+length(routes.lawn)+'</dd></div></dl>'+
      (index?'<button class="wide" data-compare-use="'+slot+'">Use this layout</button>':'<p class="note compare-current">Current working layout</p>');
  }
  selected.forEach((index,slot)=>{
    const select=$('compareChoice'+slot);
    select.value=String(index);
    select.onchange=()=>{selected[slot]=Number(select.value);render(slot);};
    render(slot);
  });
  $('compareWidth').onchange=e=>{laneWidth=Number(e.target.value);selected.forEach((_,slot)=>render(slot));};
  $('modal').onclick=e=>{
    const slot=e.target.closest('[data-compare-use]')?.dataset.compareUse;
    if(slot===undefined)return;
    checkpoint();
    state=structuredClone(choices[selected[Number(slot)]].layout);
    selection=null;draft=[];pendingType=null;mode='Move';tab='Plan';
    $('dialog').close();
    status('Layout applied · Undo restores the prior layout');
    update();
  };
}

// Revision studies leave the working layout and its local coordinates intact.
const revisionLabels={current:'Current modeled placement',august:'August registration',survey:'Imported survey'};
const surveyKey='fieldplan251.survey.v1';
let studyTool='', revisionView='current', revisionMeasure=null, gradeObject=null;
let surveyStatus='';
let surveyRevision=read(surveyKey,null);
if(!validSurveyRevision(surveyRevision))surveyRevision=null;

function validSurveyRevision(data){
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<500);
  const ring=(ps,min,max)=>Array.isArray(ps)&&ps.length>=min&&ps.length<=max&&ps.every(point)&&
    !polygonInvalid(ps)&&area(ps)>10;
  return !!data&&data.units==='ft'&&typeof data.source==='string'&&data.source.trim().length>0&&
    data.source.length<=160&&typeof data.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(data.date)&&
    ring(data.lot,4,80)&&ring(data.house,4,100)&&Array.isArray(data.rearWall)&&data.rearWall.length===2&&
    data.rearWall.every(point)&&dist(...data.rearWall)>1&&
    data.rearWall.every(p=>nearestOnEdges(p,edges(data.house)).length<.1)&&
    data.lot[1][1]<data.lot[0][1]&&data.lot[2][1]<data.lot[3][1]&&data.lot[1][0]<data.lot[2][0]&&
    data.house.every(p=>inside(p,data.lot)||nearestOnEdges(p,edges(data.lot)).length<.05);
}
function lotRevision(id){
  if(id==='survey'&&surveyRevision)return surveyRevision;
  const house=id==='august'?referenceHouse:G.house;
  return {lot:G.lotDisplay, corners:G.lot,house,rearWall:house.slice(0,2)};
}
function revisionStats(id){
  const {lot,corners=lot,house,rearWall}=lotRevision(id);
  const rear=[corners[1],corners[2]], front=edges(lot).slice(3);
  const signed=p=>cross(...rearWall,p)*(rearWall[1][0]>=rearWall[0][0]?-1:1);
  const band=edges(lot).flatMap(([a,b])=>{
    const u=signed(a),v=signed(b),points=u>=0?[a]:[];
    if((u<0)!==(v<0))points.push(a.map((x,k)=>x+(b[k]-x)*u/(u-v)));
    return points;
  });
  const depth=shortestBetween([rearWall],[rear]);
  return [
    ['Rear wall to rear lot line',depth],
    ['Front clearance',shortestBetween(edges(house),front)],
    ['West clearance',shortestBetween(edges(house),[[corners[0],corners[1]]])],
    ['East clearance',shortestBetween(edges(house),[[corners[2],corners[3]]])],
    ['Backyard area',{value:area(band),unit:'area',band}],
    ['Open lawn with current layout',{value:band.length>=3?lawn(state,band):0,unit:'area'}]
  ];
}
function showLotStudy(tool){
  if(view3D)toggle3D(false);
  studyTool=tool;tab='Study';mode='Move';draft=[];
  if(tool==='grade'){
    s=Math.max(.25,Math.min((W-24)/116,(H-65)/88));cx=50;cy=19;fitMode=false;
  }else fit();
  status(tool==='grade'?'Select a layout object to inspect its grade':'Select a dimension to locate it on the map');
  ui();draw();
}
function revisionPanel(){
  const ids=['current','august',...(surveyRevision?['survey']:[])];
  const stats=ids.map(revisionStats);
  const showValue=reading=>reading.unit==='area'?num(reading.value)+' ft²':fmt(reading.length);
  const delta=(entry,base)=>{
    const change=(entry.value??entry.length)-(base.value??base.length);
    const rounded=Math.round(Math.abs(change)*(entry.unit==='area'?1:12));
    if(!rounded)return '';
    return '<small> '+(change<0?'−':'+')+(entry.unit==='area'?num(Math.abs(change))+' ft²':fmt(Math.abs(change)))+'</small>';
  };
  return '<h2>Lot 251 revisions</h2><label>Show on the map<select id="lotRevision">'+
    ids.map(id=>'<option value="'+id+'"'+(id===revisionView?' selected':'')+'>'+revisionLabels[id]+'</option>').join('')+
    '</select></label><p class="note">Solid outline shows the selected footprint. Dashed outline shows the current model for comparison. Saved objects stay fixed.</p>'+
    '<div style="overflow-x:auto"><table><thead><tr><th>Measure</th><th>Current</th><th>August</th>'+(surveyRevision?'<th>Survey</th>':'')+
    '</tr></thead><tbody>'+stats[0].map(([name],i)=>'<tr><th scope="row">'+esc(name)+'</th>'+
    stats.map((rows,k)=>{const reading=rows[i][1];return '<td>'+
      (reading.points?'<button data-revision="'+ids[k]+'" data-revision-measure="'+i+'">'+showValue(reading)+'</button>':showValue(reading))+
      (k?delta(reading,stats[0][i][1]):'')+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div>'+
    '<p class="note">The plotted 53′ 2″ is the original August dimension. The table uses nearest geometric distances. August registration uses the September 18 A-2.00 study footprint anchored to the August lot-fit overlay. The current model shifts that footprint '+northShift.toFixed(1)+' ft north to reach the modeled 25 ft setback. Both placements are provisional.</p>'+
    '<details><summary>Survey or stakeout import</summary>'+
    (surveyRevision?'<p>'+esc(surveyRevision.date+' · '+surveyRevision.source)+'</p>'+btn('clearLotSurvey','Remove imported survey'):'<p>No survey or stakeout has been imported.</p>')+
    btn('surveyTemplate','Download coordinate template')+'<label>Survey geometry JSON<input type="file" id="lotSurvey" accept=".json,application/json"></label>'+
    '<p id="lotSurveyStatus" role="status">'+esc(surveyStatus)+'</p>'+
    '<p class="note">Register coordinates to the existing rear-west lot corner at (0, 0), with east and south positive in feet. Start lot points at front-west, then rear-west, rear-east and front-east before any closing frontage arc points. List the house perimeter once and supply the two rear-wall endpoints. Store the sheet name in source and its date as YYYY-MM-DD. The template contains the current model as a coordinate example. Replace those points with the registered survey coordinates. The imported file stays in this browser.</p>'+
    '<code>{ "units": "ft", "source": "Survey sheet name", "date": "YYYY-MM-DD", "lot": [[x,y], …], "house": [[x,y], …], "rearWall": [[x,y],[x,y]] }</code></details>';
}

const gradeBands=[
  {max:2,color:'#689652',label:'Under 2%'},
  {max:5,color:'#d1b951',label:'2–5%'},
  {max:10,color:'#d28b4d',label:'5–10%'},
  {max:Infinity,color:'#b4574f',label:'10% and up'}
];
const gradeSpacing=4, gradeMapCache=new Map();
function localSlope(x,y){
  const values=[[x-2,y],[x+2,y],[x,y-2],[x,y+2]].map(p=>elevationAt(...p));
  const dx=(values[1]-values[0])/4,dy=(values[3]-values[2])/4;
  return {dx,dy,percent:100*Math.hypot(dx,dy)};
}
function gradeMap(){
  if(gradeMapCache.has(elevationMode))return gradeMapCache.get(elevationMode);
  const cells=[];
  for(let x=0;x<104;x+=gradeSpacing)for(let y=-4;y<G.yard[2][1];y+=gradeSpacing){
    const ring=clipGradeCell(G.yard,x,y,gradeSpacing);
    if(ring.length<3||area(ring)<.01)continue;
    const point=centerOf(ring),result={};
    elevationAt(...point,result);
    const slope=localSlope(...point);
    const band=gradeBands.find(b=>slope.percent<b.max);
    cells.push({ring,point,slope,band,source:result.source});
  }
  gradeMapCache.set(elevationMode,cells);
  return cells;
}
function footprintGrade(object){
  const ring=foot(object);
  const onLot=ring.every(p=>inside(p,G.lotDisplay)||nearestOnEdges(p,edges(G.lotDisplay)).length<.01);
  if(!onLot)return 'Footprint crosses the lot boundary. Grade summary is limited to objects wholly on the modeled parcel.';
  if(overlap(ring,G.house)||overlap(ring,G.porch))return 'Footprint overlaps the modeled house or porch. Move it onto open ground to sample grade.';
  const samples=[...ring];
  for(const [a,b] of edges(ring)){
    const count=Math.min(150,Math.ceil(dist(a,b)/2));
    for(let i=1;i<count;i++)samples.push(a.map((v,k)=>v+(b[k]-v)*i/count));
  }
  const [left,top,right,bottom]=[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),
    Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))];
  for(let x=left;x<right;x+=2)for(let y=top;y<bottom;y+=2)if(inside([x,y],ring))samples.push([x,y]);
  const values=samples.map(p=>elevationAt(...p)).filter(Number.isFinite);
  if(values.length!==samples.length)return 'Part of this footprint falls outside modeled elevation coverage.';
  const low=Math.min(...values),high=Math.max(...values);
  const flags=[];
  if(!ring.every(p=>inside(p,eases)))flags.push('touches or enters a plotted utility band');
  if(!ring.every(p=>inside(p,setbacks)))flags.push('touches or extends outside the building setback envelope');
  return (high-low).toFixed(1)+' ft estimated high-to-low across the footprint ('+low.toFixed(1)+'–'+high.toFixed(1)+' ft).'+
    (flags.length?' Placement '+flags.join(' and ')+'. Verify which restrictions apply.':'')+
    (high-low>=.5?' Check the required leveling or stepped design.':'');
}
function gradePanel(){
  const selected=state.objects.find(o=>o.id===gradeObject);
  const flat=gradeMap().filter(c=>c.band===gradeBands[0]).reduce((sum,c)=>sum+area(c.ring),0);
  return '<h2>Backyard grading</h2>'+elevationControls()+
    '<p><strong>'+num(flat)+' ft²</strong> of the modeled backyard band samples below 2% grade, before subtracting objects or considering restrictions.</p>'+
    '<div class="row">'+gradeBands.map(b=>'<span><span aria-hidden="true" style="color:'+b.color+'">■</span> '+b.label+'</span>').join('')+'</div>'+
    '<p class="note">Purple dashes show building setbacks. Amber shading shows utility bands. Arrows point downhill on the modeled surface. This is a slope and placement study. Drainage can depend on final grading, swales, drains, and hardscape. The heatmap uses 4 ft display cells and interpolated elevations. Lighter cells mark transitions between elevation sources. Tap the map to see the source at a point.</p>'+
    '<label>Inspect a layout object<select id="gradeObject"><option value="">Select an object</option>'+
    state.objects.map((o,i)=>'<option value="'+esc(o.id)+'"'+(o===selected?' selected':'')+'>'+esc(o.name+' '+(i+1))+'</option>').join('')+
    '</select></label><p id="gradeObjectReading" aria-live="polite">'+esc(selected?footprintGrade(selected):'Select an object here or tap it on the plan.')+'</p>';
}
function drawStudyGrade(){
  for(const {ring,band,source} of gradeMap())if(band)poly(ring,band.color+
    (source==='Transition between sources'?'70':'b8'));
  if(s>=1.3)for(const {point:[x,y],slope:{dx,dy,percent}} of gradeMap()){
    if(Math.round(x/4)%3||Math.round(y/4)%3||percent<1)continue;
    const a=[x,y],b=[x-dx*280/percent,y-dy*280/percent];
    const angle=Math.atan2(b[1]-y,b[0]-x);
    line([a,b],'#283e36',1/s);
    for(const turn of [-.57,.57])line([b,[b[0]-Math.cos(angle+turn)*.95,b[1]-Math.sin(angle+turn)*.95]],'#283e36',1/s);
  }
}
function drawStudyRevision(){
  const chosen=lotRevision(revisionView);
  if(revisionView!=='current')line(G.house,'#5d6b66',1.4/s,[4/s,3/s],true);
  if(revisionView==='survey')line(chosen.lot,'#236685',2/s,[],true);
  poly(chosen.house,'#5b91ad48','#245875',2/s);
  line(chosen.rearWall,'#1f4559',2.5/s);
  if(revisionMeasure){
    const [,reading]=revisionStats(revisionView)[revisionMeasure];
    if(reading.points)dim(...reading.points,fmt(reading.length));
  }
}

function wireLotStudy(){
  if($('gradeObject'))$('gradeObject').onchange=event=>{
    gradeObject=event.target.value||null;
    selection=gradeObject;
    $('gradeObjectReading').textContent=gradeObject?
      footprintGrade(state.objects.find(o=>o.id===gradeObject)):'Select an object here or tap it on the plan.';
    draw();
  };
  if(!$('lotRevision'))return;
  const setRevision=(id,measure=null)=>{
    revisionView=id;revisionMeasure=measure;
    $('lotRevision').value=id;draw();
  };
  $('lotRevision').onchange=event=>setRevision(event.target.value);
  $('panel').querySelectorAll('[data-revision-measure]').forEach(button=>{
    button.onclick=()=>setRevision(button.dataset.revision,Number(button.dataset.revisionMeasure));
  });
  $('surveyTemplate').onclick=()=>{
    const {lot,house,rearWall}=lotRevision('current');
    const template={units:'ft',source:'',date:'',lot,house,rearWall};
    download('lot-251-survey-coordinate-template.json',new Blob([JSON.stringify(template,null,2)],{type:'application/json'}));
  };
  $('lotSurvey').onchange=async event=>{
    const file=event.target.files[0];
    if(!file)return;
    try{
      if(file.size>100000)throw Error('File is too large.');
      const data=JSON.parse(await file.text());
      if(!validSurveyRevision(data))throw Error('Check the coordinate format, date, source and polygon outlines.');
      if(!write(surveyKey,data))throw Error('Browser storage could not save the survey.');
      surveyRevision=data;
      revisionView='survey';revisionMeasure=null;surveyStatus='Survey loaded.';
      ui();draw();
    }catch(error){
      $('lotSurveyStatus').textContent='Import failed. '+error.message;
    }
  };
  if($('clearLotSurvey'))$('clearLotSurvey').onclick=()=>{
    if(!write(surveyKey,null)){
      $('lotSurveyStatus').textContent='Browser storage prevented removal.';
      return;
    }
    surveyRevision=null;revisionView='current';revisionMeasure=null;surveyStatus='';
    ui();draw();
  };
}

$('view3D').onclick=()=>toggle3D(!view3D);
for(const name of ['Overview','Community','Amenities','Social','Neighborhood','Backyard','Trail','Garage','East','Rear','Slider']) $('orbit'+name).onclick=()=>name==='Social'?focusSocial(false):preset3D(name);

const mobileCamera=$('mobileCamera');
for(const name of ['Overview','Community','Amenities','Social','Neighborhood','Backyard','Trail','Garage','East','Rear','Slider']){
  const option=document.createElement('option');
  option.value=name;option.textContent=$('orbit'+name).textContent;
  mobileCamera.append(option);
}
mobileCamera.onchange=()=>{const name=mobileCamera.value;if(name)$('orbit'+name).click();mobileCamera.value=''};
$('orbitPan').onclick=()=>setPan3D(!pan3D);
$('north3D').onclick=northUp3D;
$('trailPosition').oninput=event=>{
 trailPosition3D=Number(event.target.value);
 $('trailSection').textContent=trailPosition3D<76?'Open stretch':trailPosition3D<99?'Approaching bend':'Wooded bend';
 preset3D('East',true);
};

const displayOptions=[
  ['tools','Map and camera tools'],
  ['nav','Zoom and view buttons'],
  ['hints','Control hints'],
  ['labels','Lot and landmark labels'],
  ['activity','Neighborhood animation'],
  ['crossings','Illustrative crosswalks']
];
const displayKey='fieldplan-display-v1';
const savedDisplay=read(displayKey,{})||{};
const displayPrefs=Object.fromEntries(displayOptions.map(([key])=>[key,savedDisplay[key]!==false]));
let focusView=false,displayReturn=null;
function applyDisplay(){
  for(const [key] of displayOptions)document.body.classList.toggle('display-no-'+key,!displayPrefs[key]);
  document.body.classList.toggle('display-focus',focusView);
  $('endFocus').hidden=!focusView;
  draw();
}
function setFocusView(on){
  if(on===focusView)return;
  if(on)displayReturn=document.activeElement;
  focusView=on;
  applyDisplay();
  if(on&&walkView.active)C.focus({preventScroll:true});
  else if(on)$('endFocus').focus({preventScroll:true});
  else ($(displayReturn?.id)||$('displayMenu')).focus({preventScroll:true});
}
// One settings dialog for every screen: time and weather first, then graphics, then what shows on screen.
// back: a function to return to (the game menu); focus 'time' scrolls to time and weather.
const displayScreenKeys=['labels','tools','nav','hints'],displayGraphicsKeys=['activity','crossings'];
function openDisplay(back,focus){
  if(typeof back!=='function')back=null;
  const option=key=>'<label class="display-option"><input type="checkbox" data-display="'+key+'"'+
    (displayPrefs[key]?' checked':'')+'> '+displayOptions.find(([k])=>k===key)[1]+'</label>';
  modal('<div class="game-modal settings-panel"><h2>Settings</h2><div class="row settings-quick">'+btn('displayFull','Full screen')+
    btn('startFocus','Focus view')+btn('displaySound','Sound…')+'</div>'+
    '<section id="settingsTime">'+WorldEnv.menuHtml()+'</section>'+
    '<h3>Graphics</h3><label for="settingsQuality">3D quality</label><select id="settingsQuality">'+
      '<option value="balanced">Balanced</option><option value="high">High detail</option><option value="light">Light (phones, saves memory)</option><option value="classic">Classic</option></select>'+
    '<label for="settingsFov">Field of view inside the house</label><select id="settingsFov"><option value="wide">Wide (95°, default)</option><option value="max">Widest (100°)</option><option value="natural">Natural (82°, same as outdoors)</option></select>'+
    displayGraphicsKeys.map(option).join('')+
    '<h3>On screen</h3>'+displayScreenKeys.map(option).join('')+
    '<div class="row">'+btn('resetDisplay','Show everything')+'</div>'+
    '<p class="note">Focus view hides the header, sidebar and overlays. Press H or use Exit focus to return.</p>'+
    '<details><summary>Lot 251 3D appearance</summary><label for="sceneDetail">Scene detail</label><select id="sceneDetail"><option value="route">Eye-level detail</option><option value="original">Original</option></select>'+
    '<label for="routeSeason">Lot 251 tree cover</label><select id="routeSeason"><option value="photo">Photo reference</option><option value="summer">Summer</option><option value="leaf-off">Leaf-off</option></select>'+
    '<label for="routeLight">Lighting</label><select id="routeLight"><option value="day">Neutral daylight</option><option value="late">Late afternoon</option></select>'+
    '<p class="note">Tree sizes, individual locations, curb heights, and finishes are illustrative.</p></details></div>');
  for(const control of $('modal').querySelectorAll('[data-display]')){
    control.onchange=()=>{
      displayPrefs[control.dataset.display]=control.checked;
      write(displayKey,displayPrefs);
      applyDisplay();
    };
  }
  WorldEnv.bindMenu($('modal'));
  const quality=$('settingsQuality');
  quality.value=$('graphics').value;
  quality.onchange=()=>{
    $('graphics').value=quality.value;$('graphics').onchange();
    quality.value=$('graphics').value;write('fieldplan-game-graphics',$('graphics').value);
    if(typeof OHDevice!=='undefined')OHDevice.chose($('graphics').value);
  };
  $('settingsFov').value=interiorFovPref();
  $('settingsFov').onchange=()=>{$('settingsFov').value=setInteriorFov($('settingsFov').value);try{localStorage.setItem('fieldplan-interior-fov',interiorFovPref())}catch(e){}draw();};
  $('sceneDetail').value=routeLook.detail?'route':'original';
  $('routeSeason').value=routeLook.season;
  $('routeLight').value=routeLook.afternoon?'late':'day';
  function applyRouteLook(){
    write('fieldplan-route-look-v1',routeLook);
    draw();
  }
  $('sceneDetail').onchange=event=>{routeLook.detail=event.target.value==='route';applyRouteLook()};
  $('routeSeason').onchange=event=>{routeLook.season=event.target.value;routeLook.detail=true;$('sceneDetail').value='route';applyRouteLook()};
  $('routeLight').onchange=event=>{routeLook.afternoon=event.target.value==='late';routeLook.detail=true;$('sceneDetail').value='route';applyRouteLook()};
  $('startFocus').onclick=()=>{$('dialog').close();setFocusView(true)};
  $('displaySound').onclick=()=>openSound(()=>openDisplay(back));
  $('displayFull').onclick=()=>{$('dialog').close();$('full').click()};
  $('resetDisplay').onclick=()=>{
    for(const [key] of displayOptions)displayPrefs[key]=true;
    write(displayKey,displayPrefs);
    applyDisplay();
    for(const control of $('modal').querySelectorAll('[data-display]'))control.checked=true;
  };
  gameMenuBack(back);
  if(focus==='time')$('envClock')?.focus({preventScroll:true});
}
$('displayMenu').onclick=()=>openDisplay();
$('endFocus').onclick=()=>setFocusView(false);
document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||$('dialog').open||document.pointerLockElement||
    event.target.matches('input,select,textarea,[contenteditable]')||event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.key.toLowerCase()==='h'||focusView&&event.key==='Escape'){
    event.preventDefault();
    if(!event.repeat)setFocusView(!focusView);
  }
});

