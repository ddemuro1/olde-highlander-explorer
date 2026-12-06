/* Lot finder and guided tour. Unofficial, not a survey: every position and distance here is an
   estimate read from plan sheets, and each result says whether the place was traced or estimated. */
'use strict';
const lotFinder=(()=>{
  const N=G.neighborhood,CM=G.community;
  const centroid=ring=>{const n=ring.length;return [ring.reduce((a,p)=>a+p[0],0)/n,ring.reduce((a,p)=>a+p[1],0)/n];};
  const flat=list=>{const out=[];(function walk(v){if(typeof v[0]==='number')out.push(v);else v.forEach(walk);})(list);return out;};
  // lot number -> {point, traced, basis}
  const lots=new Map();
  const put=(id,point,traced,basis)=>{if(!lots.has(id))lots.set(id,{id,point,traced,basis});};
  put(251,[54.933,66.711],true,'Traced from the July 24 2026 plot plan (the detailed lot).');
  for(const lot of N.lots)put(Number(lot.number),lot.label||centroid(lot.outline),true,'Outline traced from the Phase 4 grading sheets.');
  for(const pad of N.phasePads)for(const id of pad.lots)put(Number(id),pad.center||centroid(pad.outline),true,'House pad traced from the Phase 4 grading sheets.');
  for(const key of ['originalPlatLots','addition1Lots','addition2Lots','addition3Lots'])
    for(const lot of CM[key])put(Number(lot.number),lot.label,false,'Position estimated from the coarse master plan (about 1 inch = 400 ft); allow roughly 30 ft or more.');
  const ids=[...lots.keys()].filter(Number.isFinite).sort((a,b)=>a-b);

  const clubhouse=centroid(amenities.clubhouse||amenities.grounds);
  const courts=amenities.courts.map(centroid);
  const nearestOf=(point,points)=>points.reduce((best,p)=>dist(point,p)<dist(point,best)?p:best,points[0]);
  const ponds=CM.water.filter(w=>/pond|basin/i.test(w.name)&&!/golf/i.test(w.name)).map(w=>({name:w.name,points:w.outline}));
  const trailPoints=[...CM.trails.flatMap(t=>t.path),...flat(N.trails||[])];
  const landmarks=[
    {key:'clubhouse',name:'Clubhouse & pools',points:()=>[clubhouse],traced:false,basis:'estimated from site photos and anchors'},
    {key:'hill',name:'Adventure Hill',points:()=>[social.hillCenter],traced:true,basis:'traced from City exhibit EHA1.1'},
    {key:'social',name:'The Social',points:()=>[social.center],traced:true,basis:'placed from the City plan sheets (preliminary)'},
    {key:'pickle',name:'Pickleball courts',points:()=>courts,traced:false,basis:'estimated from site photos'},
    {key:'pond',name:'Nearest pond or basin',points:()=>ponds.flatMap(p=>p.points),traced:false,basis:'traced for three ponds; others estimated from aerials'},
    {key:'trail',name:'Nearest trail',points:()=>trailPoints,traced:false,basis:'aligned to aerial imagery; some trails are planned'}
  ];
  const round=ft=>ft<1000?Math.max(25,Math.round(ft/25)*25)+' ft':(Math.round(ft/50)*50).toLocaleString('en-US')+' ft (~'+(ft/5280).toFixed(1)+' mi)';
  function nearby(point){
    return landmarks.map(l=>{
      const pts=l.points(),best=nearestOf(point,pts);
      return {name:l.name,feet:dist(point,best),text:'about '+round(dist(point,best)),traced:l.traced,basis:l.basis,key:l.key,point:best};
    });
  }

  // ---------- moving the camera ----------
  function canShow(){return typeof game!=='undefined';}
  function findWalkable(point){
    if(canWalkTo(point))return point;
    for(let r=6;r<=90;r+=6)for(let a=0;a<12;a++){
      const p=[point[0]+Math.cos(a*Math.PI/6)*r,point[1]+Math.sin(a*Math.PI/6)*r];
      if(canWalkTo(p))return p;
    }
    return point;
  }
  function look(point,{look:toward,distance=260,pitch=.9,azimuth,preset,mode}={}){
    if(['welcome','yard','planner'].includes(game.screen))gameView(mode==='walk'?'explore':'map');
    else if(mode==='walk'&&game.screen!=='explore')gameView('explore');
    else if(mode==='map'&&game.screen==='explore')gameView('map');
    if(document.pointerLockElement)document.exitPointerLock();
    if(walkView.active&&game.screen==='explore'){
      if(walkView.mode==='bike')gameParkBike();
      const p=findWalkable(point);
      clearWalkInput();game.seat=null;
      walkView.point=[...p];walkView.yaw=gameAngle(p,toward||point);walkView.pitch=0;walkView.ground=walkFloor(p);
      audioViewChanged();gameHud();draw();return;
    }
    if(game.screen==='map'&&mode==='3d'&&!view3D){game.map3D=true;toggle3D(true,false);}
    if(game.screen==='map'&&mode==='2d'&&view3D){game.map3D=false;toggle3D(false,false);}
    if(view3D){
      if(preset)preset3D(preset,true);
      else{
        preset3D('Community',true);
        Object.assign(camera,{x:point[0],y:point[1],distance,pitch,azimuth:azimuth??Math.PI-.3});
        finish3DMotion(false);draw();
      }
    }else{
      [cx,cy]=point;s=Math.min((W-24)/(distance*1.1),(H-62)/(distance*1.1));fitMode=false;draw();
    }
    if(typeof gameSetChrome==='function')gameSetChrome();
  }

  // ---------- lot marker on the 2D map ----------
  let marker=null;
  function drawMarker(){
    if(!marker||view3D)return;
    const [x,y]=marker,r=Math.max(9,18/s*.8);
    ctx.save();ctx.lineWidth=Math.max(1.5/s,.6);ctx.strokeStyle='#d6502a';ctx.fillStyle='#d6502a33';
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,r*.28,0,2*Math.PI);ctx.fillStyle='#d6502a';ctx.fill();ctx.restore();
  }

  // ---------- finder dialog ----------
  const esc2=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function resultHtml(lot){
    const rows=nearby(lot.point).map(r=>'<tr><th scope="row">'+esc2(r.name)+'</th><td>'+r.text+' <span class="lf-tag '+(r.traced?'traced':'est')+'">'+
      (r.traced?'traced':'estimated')+'</span></td></tr>').join('');
    return '<h3>Lot '+lot.id+'</h3><p class="note"><span class="lf-tag '+(lot.traced?'traced':'est')+'">'+(lot.traced?'traced':'estimated')+'</span> '+esc2(lot.basis)+'</p>'+
      '<div class="row">'+btn('lfMap','Show on map')+btn('lf3D','Show in 3D')+btn('lfWalk','Walk there')+'</div>'+
      '<table class="lf-near"><caption>Near this lot (straight-line estimates)</caption><tbody>'+rows+'</tbody></table>'+
      '<p class="note">Distances are straight-line estimates between map points, rounded to the nearest 25 to 50 ft. They are not walking routes.</p>';
  }
  function show(id){
    const lot=lots.get(id);
    if(!lot)return null;
    marker=lot.point;
    return lot;
  }
  function open(initial){
    modal('<div class="game-modal lf"><h2>Find a lot</h2>'+
      '<form id="lfForm"><label for="lfInput">Lot number</label><div class="row"><input id="lfInput" inputmode="numeric" autocomplete="off" placeholder="e.g. 251" value="'+(initial??'')+'" aria-describedby="lfMsg">'+
      '<button type="submit" class="primary">Find</button></div></form><p id="lfMsg" class="note" role="status"></p><div id="lfResult"></div>'+
      '<div class="row">'+btn('lfTour','Take the guided tour')+'</div>'+
      '<p class="note">Unofficial neighborhood project, not a survey. Lot positions and distances are approximate and are not for property decisions. Check the plat or the developer for official lot lines.</p></div>');
    $('lfTour').onclick=()=>{$('dialog').close();startTour();};
    const run=value=>{
      const msg=$('lfMsg'),out=$('lfResult');
      const id=Number(String(value).replace(/\D/g,''));
      if(!String(value).trim()){msg.textContent='Type a lot number.';out.innerHTML='';return;}
      const lot=lots.get(id);
      if(!lot){msg.textContent='Lot '+value+' is not on this map. Lots run from '+ids[0]+' to '+ids.at(-1)+'.';out.innerHTML='';marker=null;draw();return;}
      msg.textContent='';show(id);out.innerHTML=resultHtml(lot);
      const go=mode=>{$('dialog').close();
        look(lot.point,{mode,look:lot.point,distance:mode==='2d'?150:220,pitch:.8});};
      $('lfMap').onclick=()=>go('2d');$('lf3D').onclick=()=>go('3d');$('lfWalk').onclick=()=>go('walk');
      draw();
    };
    $('lfForm').onsubmit=e=>{e.preventDefault();run($('lfInput').value);};
    if(initial)run(initial);
    $('lfInput').focus();
  }

  // ---------- guided tour ----------
  const stops=[
    {name:'Lot 251 and the lane',point:[54.9,66.7],cam:{distance:210,pitch:.76,azimuth:-.38},preset:'Overview',
      text:'Start at Lot 251, the one detailed lot, with the Outlot 28 trail behind it. Traced from the July plot plan.'},
    {name:'Clubhouse & pools',spawn:'clubhouse',point:clubhouse,preset:'Amenities',look:clubhouse,
      text:'The clubhouse, pools and courts sit southwest of the homes. Layout is estimated from site photos.'},
    {name:'Pond trail',spawn:'pondTrail',point:()=>gameSpots()[1].point,cam:{distance:330,pitch:.8,azimuth:Math.PI-.3},
      text:'Walks wind around the ponds. Three ponds are traced from the grading plans; other trail details follow aerial photos.'},
    {name:'Adventure Hill',point:social.hillCenter,preset:'SocialHill',look:social.hillCenter,
      text:'The planned hillside has slides, climbing and a fenced play area. Traced from City exhibit EHA1.1 (preliminary); heights are estimated.'},
    {name:'The Social',spawn:'social',point:social.center,preset:'Social',look:social.center,
      text:'The Social is the planned rooftop venue and parking area. From City sheets (preliminary); turf and furnishings are illustrative.'}
  ];
  let tourAt=-1,bar=null;
  const stopPoint=s=>typeof s.point==='function'?s.point():s.point;
  function goStop(i){
    tourAt=Math.max(0,Math.min(stops.length-1,i));
    const st=stops[tourAt],point=stopPoint(st);
    marker=null;
    if(st.spawn&&game.screen==='explore'&&walkView.active){
      if(document.pointerLockElement)document.exitPointerLock();
      gameGoTo(st.spawn);render();return;
    }
    // In Explore, stand on a walkable spot beside the place and face it. Otherwise move the 3D or 2D map camera.
    look(point,{look:point,mode:game.screen==='explore'?'walk':undefined,preset:st.preset,...st.cam});
    render();
  }
  function render(){
    if(!bar)return;
    const st=stops[tourAt];
    bar.innerHTML='<div class="lf-count">Stop '+(tourAt+1)+' of '+stops.length+' · '+esc2(st.name)+'</div><p>'+esc2(st.text)+'</p>'+
      '<div class="lf-btns"><button id="tourBack"'+(tourAt?'':' disabled')+'>Back</button><button id="tourNext" class="primary">'+(tourAt===stops.length-1?'Finish':'Next')+'</button><button id="tourEnd">End tour</button></div>'+
      '<div class="lf-fine">Unofficial, not a survey. Positions are estimates.</div>';
    $('tourBack').onclick=()=>goStop(tourAt-1);
    $('tourNext').onclick=()=>tourAt===stops.length-1?endTour():goStop(tourAt+1);
    $('tourEnd').onclick=endTour;
  }
  function startTour(){
    if(!bar){bar=document.createElement('section');bar.id='tourBar';bar.setAttribute('role','region');bar.setAttribute('aria-label','Guided tour');document.body.append(bar);}
    bar.hidden=false;
    goStop(0);
  }
  function endTour(){if(bar)bar.hidden=true;tourAt=-1;}

  const style=document.createElement('style');
  style.textContent='#tourBar{position:fixed;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));z-index:30;width:min(440px,calc(100vw - 20px));box-sizing:border-box;'+
    'background:#f8f7e9f2;color:#244833;border:1px solid #839f71;border-radius:10px;padding:10px 12px;box-shadow:0 4px 18px #0004;font:14px/1.35 system-ui}'+
    '#tourBar[hidden]{display:none}@media (max-width:700px){#tourBar{top:96px;bottom:auto;padding:8px 10px;font-size:13px}#tourBar .lf-btns button{min-height:44px}}#tourBar p{margin:4px 0 8px}#tourBar .lf-count{font-weight:700}#tourBar .lf-btns{display:flex;gap:6px;flex-wrap:wrap}'+
    '#tourBar .lf-btns button{min-height:40px;padding:6px 14px}#tourBar .lf-fine{margin-top:6px;font-size:11px;opacity:.75}'+
    '.lf-tag{display:inline-block;font-size:11px;padding:0 6px;border-radius:8px;border:1px solid}.lf-tag.traced{color:#1f6b3d;border-color:#1f6b3d}.lf-tag.est{color:#9a5a12;border-color:#9a5a12}'+
    '.lf-near{width:100%;border-collapse:collapse;margin:8px 0}.lf-near th,.lf-near td{text-align:left;padding:4px 6px;border-bottom:1px solid #0001;font-weight:400}.lf-near th{font-weight:600}.lf-near caption{text-align:left;font-weight:700;padding:4px 0}'+
    '.lf input{font-size:16px;min-height:40px;flex:1;min-width:0}';
  document.head.append(style);

  const api={open,show,lots,ids,nearby,startTour,endTour,goStop,stops,drawMarker,isTouring:()=>tourAt>=0,
    clear(){marker=null;draw();},marker:()=>marker};
  return api;
})();
