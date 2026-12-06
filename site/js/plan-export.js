/* Olde Highlander Explorer: plan-export.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// One-page PDF with the map embedded as a JPEG at its original pixel dimensions.
function mapPDF(jpeg,w,h,remaining){
 const enc=new TextEncoder(),chunks=[],offsets=[0];let size=0;
 const push=part=>{let b=typeof part==='string'?enc.encode(part):part;chunks.push(b);size+=b.length};
 const begin=n=>{offsets[n]=size;push(n+' 0 obj\n')},end=()=>push('\nendobj\n');
 const wide=w>h,pw=wide?792:612,ph=wide?612:792,k=Math.min((pw-42)/w,(ph-94)/h),iw=w*k,ih=h*k;
 const caption='Olde Highlander / Birchwood  |  Proposed placement  |  Open rear band approx. '+Math.round(remaining)+' sq ft';
 const content='q '+iw.toFixed(3)+' 0 0 '+ih.toFixed(3)+' '+((pw-iw)/2).toFixed(3)+' '+(30+(ph-94-ih)/2).toFixed(3)+' cm /Map Do Q\nBT /F 16 Tf 22 '+(ph-28)+' Td (Lot 251 - Property plan) Tj /F 9 Tf 0 -16 Td ('+caption+') Tj ET';
 push('%PDF-1.4\n');begin(1);push('<< /Type /Catalog /Pages 2 0 R >>');end();begin(2);push('<< /Type /Pages /Count 1 /Kids [3 0 R] >>');end();
 begin(3);push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Resources << /Font << /F 6 0 R >> /XObject << /Map 4 0 R >> >> /Contents 5 0 R >>');end();
 begin(4);push('<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');push(jpeg);push('\nendstream');end();
 begin(5);push('<< /Length '+enc.encode(content).length+' >>\nstream\n'+content+'\nendstream');end();begin(6);push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');end();
 const xref=size;push('xref\n0 7\n0000000000 65535 f \n');for(let i=1;i<=6;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 push('trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');return new Blob(chunks,{type:'application/pdf'})
}
function showReport(){modal("<h2>Model notes &amp; quick guide</h2><p>Use 2D for measurements and layout edits. In 3D, drag with one finger to pan. Pinch to zoom, twist two fingers to rotate, or slide two fingers up or down together to tilt. With a mouse, scroll to zoom and use Orbit to rotate. Whole neighborhood shows trails and parcel lines. Zoom in for lot numbers. Older areas with unconfirmed lot IDs show boundary lines only.</p><p>Solid pond paths follow visible aerial pavement. Muted green trail segments show approximate concept connections. The trail behind Lot 251 follows the detailed grading plan.</p><p>Lot dimensions derive from proposed plans. House placement, finished grades, vegetation and amenities include estimates. Use Dimension check for the modeled clearances.</p><p>The neighborhood’s rear patios are illustrative and follow the modeled placements. Layouts save to this browser. Export project JSON to back up a layout or move it to another device.</p>")}
document.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||$('dialog').open)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();(e.shiftKey?$('redo'):$('undo')).click()}if(e.key==='Escape'){changeMode('Move')}});
function openEdges(points){
  return points.slice(1).map((p,i)=>[points[i],p]).filter(([a,b])=>dist(a,b)>1e-5);
}
function nearestOnEdges(point,segments){
  let best=null;
  for(const [a,b] of segments){
    const hit=projectSeg(point,a,b),length=dist(point,hit);
    if(!best||length<best.length)best={a,b,hit,length};
  }
  return best;
}
function shortestBetween(a,b){
  let best=null;
  const consider=(p,q)=>{
    const length=dist(p,q);
    if(!best||length<best.length)best={points:[p,q],length};
  };
  for(const [p,q] of a)for(const [u,v] of b){
    if(hit(p,q,u,v)){const i=intersectLine(p,q,u,v);return {points:[i,i],length:0}}
    consider(p,projectSeg(p,u,v));consider(q,projectSeg(q,u,v));
    consider(projectSeg(u,p,q),u);consider(projectSeg(v,p,q),v);
  }
  return best;
}
function dimensionRows(){
  const rows=[];
  const add=(name,points,source,text)=>rows.push({name,points,source,text:text||fmt(dist(...points))});
  const rear=[G.lot[1],G.lot[2]],front=[G.lot[4],G.lot[0]],trail=openEdges(G.nearSample);
  const h=G.house,g=G.garage,p=frontPaving3D();
  const across=(point,opposite)=>[point,nearestOnEdges(point,openEdges(opposite)).hit];
  add('Lot area on TRIO plot',null,'Printed parcel area','12,854 ft²');
  add('Lot area from model outline',null,'Measured from plan geometry',G.validation.interpolatedLotArea.toLocaleString('en-US',{maximumFractionDigits:2})+' ft²');
  add('Rear lot line',rear,'TRIO plot label','100.21 ft');
  add('West lot line',[G.lot[0],G.lot[1]],'TRIO plot label','140.36 ft');
  add('East lot line',[G.lot[2],G.lot[3]],'TRIO plot label','134.87 ft');
  add('Front straight segment',front,'TRIO plot label','79.78 ft');
  add('Curved front segment',null,'TRIO arc length','7.84 ft');
  add('House overall width',[[g[0][0],h[6][1]],[h[6][0],h[6][1]]],'A-2.00 stud faces');
  add('House overall depth',[[g[2][0],h[0][1]],g[2]],'A-2.00 stud faces');
  add('Garage total width',[g[0],g[1]],'A-2.00 stud faces');
  add('Single garage bay width',[g[5],g[4]],'A-2.00 stud faces');
  add('Double garage bay width',[g[3],g[2]],'A-2.00 stud faces');
  add('Double-bay projection',[g[2],[g[2][0],h[11][1]]],'A-2.00 stud faces');
  add('Single-bay recess',[g[4],[g[4][0],g[3][1]]],'A-2.00 stud faces');
  add('Rear wall to rear line',shortestBetween([[h[0],h[1]]],[rear]).points,'Estimated position · nearest');
  add('Garage to front line',shortestBetween(edges(g),[front]).points,'Estimated position · perpendicular');
  add('House to west lot line',shortestBetween(edges(h),[[G.lot[0],G.lot[1]]]).points,'Estimated position · nearest');
  add('House to east lot line',shortestBetween(edges(h),[[G.lot[2],G.lot[3]]]).points,'Estimated position · nearest');
  add('Backyard band behind rear wall',null,'Estimated position · private land',num(G.yardArea)+' ft²');
  add('House to near trail edge',shortestBetween(edges(h),trail).points,'Estimated position · nearest');
  const centerX=(rear[0][0]+rear[1][0])/2;
  add('House to trail at lot center',[[centerX,h[0][1]],[centerX,trailY(centerX)]],'Estimated position · north–south');
  add('Rear line to near trail edge',shortestBetween([rear],trail).points,'Plotted linework · nearest');
  const plottedRearY=x=>rear[0][1]+(x-rear[0][0])*(rear[1][1]-rear[0][1])/(rear[1][0]-rear[0][0]);
  for(const [label,x] of [['West',rear[0][0]],['Center',centerX],['East',rear[1][0]]]){
    add(label+' rear line to trail',[[x,plottedRearY(x)],[x,trailY(x)]],'Plotted linework · north–south');
  }
  for(const x of [0,50,100]){
    const p=[x,trailY(x)],q=[x,trailY(x,G.farSample)];
    add('Trail width at '+x+' ft east',[p,q],'Plotted linework · north–south');
  }
  add('Trail width near lot center',across([centerX,trailY(centerX)],G.farSample),'Plotted linework · perpendicular');
  const sidewalkPoint=projectSeg([50,135],...G.sidewalk[1].slice(0,2));
  add('Sidewalk width near lot center',across(sidewalkPoint,G.sidewalk[0]),'TRIO vectors · perpendicular');
  for(const [index,label,point] of [[0,'Alasdair Drive pavement',[centerX,151]],[1,'Olde Highlander Drive pavement',[60,515]]]){
    const [near,far]=neighborhood.roads[index].sides;
    add(label,across(nearestOnEdges(point,openEdges(near)).hit,far),'Grading-sheet vectors · edge to edge');
  }
  const section=(rings,axis,station,min,max)=>rings.flatMap(ring=>edges(ring)).flatMap(([a,b])=>{
    if((a[axis]<station)===(b[axis]<station))return [];
    const t=(station-a[axis])/(b[axis]-a[axis]);
    const point=a.map((coordinate,i)=>coordinate+(b[i]-coordinate)*t);
    return point[1-axis]>min&&point[1-axis]<max?[point]:[];
  }).sort((a,b)=>a[1-axis]-b[1-axis]);
  const mac=section(neighborhood.pavement[0].rings,1,(760-69.60-132.24)/1.8,-800,-550);
  const glasgow=section(neighborhood.pavement[2].rings,0,(1500-325.20)/1.8,70,125);
  if(mac.length===2)add('MacGregor Road pavement',mac,'C1.01M vectors · transverse sample');
  if(glasgow.length===2)add('Glasgow Road north arm pavement',glasgow,'C1.02M vectors · transverse sample');
  add('Front porch bay width',[G.porch[0],G.porch[1]],'A-2.00 stud faces','6′ 10½″');
  add('Front porch bay depth',[G.porch[1],G.porch[2]],'A-2.00 plan outline');
  add('Entry walk width',p.widthMark,'R-1.5 nominal · estimated routing');
  add('Entry walk length',null,'Estimated centerline around bend',fmt(p.walkLength));
  const driveX=(g[2][0]+g[3][0])/2;
  const threshold=[driveX,g[2][1]],outer=nearestOnEdges(threshold,openEdges(G.streetCurb)).hit;
  add('Double garage to curb',[threshold,outer],'Estimated placement · perpendicular');
  return rows;
}

function showDimensions(){
  const rows=dimensionRows();
  const items=rows.map((row,i)=>'<tr><th scope="row">'+esc(row.name)+'</th><td>'+
    (row.points?'<button data-dimension="'+i+'">'+esc(row.text)+'</button>':esc(row.text))+
    '</td><td class="note">'+esc(row.source)+'</td></tr>').join('');
  modal('<h2>Dimension check</h2><p>Lengths are horizontal plan distances in feet and inches. Tap a value to show its endpoints. Plot labels use the printed values.</p><table><thead><tr><th>Measure</th><th>Length</th><th>Basis</th></tr></thead><tbody>'+items+'</tbody></table>');
  $('modal').onclick=e=>{
    const value=e.target.closest('[data-dimension]')?.dataset.dimension;
    if(value===undefined)return;
    const row=rows[Number(value)];
    if(!row?.points)return;
    $('dialog').close();if(view3D)toggle3D(false);
    mode='Distance';tab='Plan';draft=row.points;
    if(draft.some(p=>{const [x,y]=project(p);return x<24||x>W-24||y<48||y>H-50})){
      [cx,cy]=mid(...draft);
      s=Math.max(.15,Math.min(s,(W-48)/Math.max(1,Math.abs(draft[0][0]-draft[1][0])),
        (H-100)/Math.max(1,Math.abs(draft[0][1]-draft[1][1]))));
      fitMode=false;
    }
    status(row.name+' · '+row.text);
    ui();$('markname').value=measurementName=row.name;draw();
  };
}

