// Fingerprints the Lot 251 interior of a served site so a refactor can be proven to change nothing:
//   every geometry buffer the build creates (hashed, in order), the collision/surface grid on three levels, the room
//   lookup grid, all door definitions, and the camera each named spot resolves to.
//   node tools/interior-fingerprint.js <url of index.html> <out.json>
// Run it on the commit before and the commit after, then `cmp` the two files (identical = no change). Needs the
// check-mode page and software WebGL, like tools/check.js; a run takes about a minute. It is deterministic.
const {chromium}=require('playwright');
const fs=require('fs');
(async()=>{
  const [url,out]=process.argv.slice(2);
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:640,height:400}});
  const errors=[];
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,200));});
  // hash every geometry attribute as it is created, in order
  await page.addInitScript(()=>{
    window.__geo=[];
    const hashArr=a=>{let h=2166136261>>>0;for(let i=0;i<a.length;i++){const v=Math.round(a[i]*1e5);h=Math.imul(h^(v&0xffffffff),16777619)>>>0;}return h.toString(16)+':'+a.length;};
    const hook=proto=>{if(!proto||proto.__hooked)return;const orig=proto.setAttribute;proto.__hooked=true;
      proto.setAttribute=function(name,attr){try{if(attr&&attr.array&&attr.array.length>30)window.__geo.push(name+'='+hashArr(attr.array));}catch(e){}return orig.call(this,name,attr);};};
    let T;
    Object.defineProperty(window,'THREE',{configurable:true,get(){return T;},set(v){
      T=v;
      if(v&&!v.BufferGeometry){let bg;Object.defineProperty(v,'BufferGeometry',{configurable:true,enumerable:true,get(){return bg;},set(c){bg=c;hook(c&&c.prototype);}});}
      else if(v)hook(v.BufferGeometry.prototype);
    }});
  });
  await page.goto(url+'?check&hour=13&view=inside:great&graphics=high&t=150');
  await page.waitForFunction(()=>window.OHCheck&&window.OHCheck.ready,null,{timeout:240000,polling:500});
  await page.waitForTimeout(2500);
  const fp=await page.evaluate(()=>{
    const H=HouseInterior,res={};
    const r5=n=>Math.round(n*1e5)/1e5;
    res.geoCount=window.__geo.length;
    res.geoOrdered=window.__geo.join('|');
    res.geoSorted=[...window.__geo].sort().join('|');
    res.state=H.state();
    res.doors=H.doors().map(d=>JSON.stringify({door:d.door,kind:d.kind,leaves:(d.leaves||[]).length}));
    res.extDoorSpans=H.extDoorSpans();
    // collision / surfaces / rooms on a grid
    const g=[];
    for(const lz of [0,H.data?.secondFloorZ??10.08,-10]){
      for(let y=-3;y<=66;y+=.5)for(let x=-3;x<=67;x+=.5){
        const b=H.planBlocked(x,y,lz);
        const s=H.surfaces(x,y).map(r5).sort((a,b)=>a-b).join(',');
        g.push((b?1:0)+'/'+s);
      }
    }
    res.gridHash=(()=>{let h=2166136261>>>0;const s=g.join(';');for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return h.toString(16)+':'+s.length;})();
    const rooms=[];
    for(const lv of ['main','upper','basement'])for(let y=-1;y<=64;y+=1)for(let x=-1;x<=66;x+=1){const r=H.roomAtLevel(lv,x,y);rooms.push(lv+x+','+y+(r?r.names.join('+'):'-'));}
    res.roomsHash=(()=>{let h=2166136261>>>0;const s=rooms.join(';');for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return h.toString(16)+':'+s.length;})();
    // spots
    res.spotNames=Object.keys(H.spots).sort();
    res.spotCams={};
    for(const n of res.spotNames){
      H.goTo(n);
      res.spotCams[n]={pt:walkView.point.map(r5),yaw:r5(walkView.yaw),pitch:r5(walkView.pitch),ground:r5(walkView.ground),z:r5(H.state().z),room:H.roomNameAt(walkView.point)};
    }
    res.collisionNearSpots=res.spotNames.map(n=>{H.goTo(n);const [x,y]=H.worldToPlan(walkView.point);return H.solidsAt(x,y,H.state().z||0).length;}).join(',');
    res.garageFloor=H.floorAt?r5(H.floorAt(walkView.point)??-99):null;
    res.dataKeys=Object.keys(H.data||{}).sort().join(',');
    return res;
  });
  fp.errors=errors;
  fs.writeFileSync(out,JSON.stringify(fp,null,1));
  console.log('wrote',out,'geo',fp.geoCount,'spots',fp.spotNames.length,'errors',errors.length);
  await browser.close();
})();
