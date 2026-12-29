/* Olde Highlander Explorer: house-fixtures.js. Loaded after house-interactives.js, before house-interior.js; classic script.
   Builds the things in the Lot 251 house that move or run when used, from the `movers` list in interior-design.js:
     swing   fridge doors, dishwasher door      slide   freezer drawer, dishwasher rack
     toggle  hood light, burners, fridge light, TVs   water   running taps, and showers (spray: cone radius at the floor)
     flush   toilets: a flush and refill sound for `run` seconds, nothing moves
   HouseInterior.build() calls HouseFixtures.build(ctx) with its own drawing helpers; each mover becomes a small mesh on a
   pivot (so only it moves, the merged static house is untouched) and registers with HouseInteractives. */
'use strict';
const HouseFixtures=(()=>{
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  // steady sounds from several things can share one kind (two taps): the loudest wins
  const contrib=new Map();
  function pushLoop(HI,kind,id,gain){
    let m=contrib.get(kind);if(!m){m=new Map();contrib.set(kind,m);}
    if(gain>0)m.set(id,gain);else m.delete(id);
    HI.loopSet(kind,Math.max(0,...m.values()));
  }

  function build(ctx){
    const {T,P,Batch,box,cylBox,levelZ,HI,group,defs,solid,newLampMaterial}=ctx;
    const materials=[],rts=new Map();
    contrib.clear();
    const now=()=>performance.now()/1000;

    function drawParts(batch,parts,lz){
      for(const [x,y,z,w,d,h,c,s] of parts){
        if(s==='cyl')cylBox(batch,x,y,lz+z,w,d,h,c,null,10);
        else if(s==='lampcyl')cylBox(batch,x,y,lz+z,w,d,h,c,'z',12);
        else box(batch,x,y,lz+z,x+w,y+d,lz+z+h,c);
      }
    }
    function waterMaterial(opacity){
      const m=Object.assign(new T.MeshBasicMaterial({color:'#bfe6ff',transparent:true,opacity,depthWrite:false,side:T.DoubleSide}),{defines:{ENV_EXEMPT:''}});
      materials.push(m);return m;
    }

    for(const d of defs){
      const lz=levelZ[d.level]??0;
      const rt={d,open:0,goal:0,runEnd:0,t:0,onFor:0,pv:null,glow:null,glowMat:null};
      rts.set(d.id,rt);
      let apply=()=>{};

      if(d.kind==='water'){
        // a stream from the spout to the basin, falling drops, and a ring that pulses where it lands
        const top=P(d.spout[0],d.spout[1],lz+d.spout[2]),len=d.spout[2]-d.floor;
        const wg=new T.Group();wg.position.set(...top);wg.visible=false;
        const spray=d.spray||0;
        const stream=spray?new T.Mesh(new T.CylinderGeometry(.06,spray,len,18,1,true),waterMaterial(.22)):new T.Mesh(new T.CylinderGeometry(.026,.036,len,8),waterMaterial(.5));
        const dropMat=waterMaterial(.85),drops=[];
        for(let i=0;i<(spray?24:10);i++){const m=new T.Mesh(new T.SphereGeometry(.022,5,4),dropMat);drops.push(m);wg.add(m);}
        const ring=new T.Mesh(spray?new T.RingGeometry(spray*.5,spray*1.05,24):new T.RingGeometry(.06,.13,16),waterMaterial(spray?.35:.5));
        ring.rotation.x=-Math.PI/2;ring.position.y=-len+.012;
        wg.add(stream,ring);
        for(const m of [stream,ring,...drops])m.frustumCulled=false;
        group.add(wg);rt.pv=wg;
        apply=dt=>{
          const e=HI.smooth(rt.open);rt.t+=dt;wg.visible=rt.open>.01;
          stream.scale.set(1+.12*Math.sin(rt.t*37),e,1+.12*Math.cos(rt.t*31));stream.position.y=-len*e/2;
          drops.forEach((m,i)=>{const ph=(rt.t*(spray?3.4:2.6)+i/drops.length)%1,r=spray?(.06+(spray-.06)*ph)*(.55+.45*((i*7)%5)/4):.03;
            m.visible=e>.6;m.position.set(Math.sin(i*2.4)*r,-ph*len*e,Math.cos(i*2.4)*r);});
          const s=1+(spray?.08:.35)*Math.abs(Math.sin(rt.t*16));ring.scale.set(s,s,s);ring.visible=e>.85;
        };
      }else{
        const pv=new T.Group();
        const H=d.hinge?P(d.hinge[0],d.hinge[1],lz+d.hinge[2]):[0,0,0];
        pv.position.set(...H);
        const b=new Batch();drawParts(b,d.parts,lz);
        const m=b.mesh(T,solid);
        if(m){m.position.set(-H[0],-H[1],-H[2]);m.frustumCulled=false;pv.add(m);}
        if(d.glow){
          const gb=new Batch();drawParts(gb,d.glow,lz);
          rt.glowMat=newLampMaterial();materials.push(rt.glowMat);
          const gm=gb.mesh(T,rt.glowMat);
          if(gm){gm.position.set(-H[0],-H[1],-H[2]);gm.frustumCulled=false;pv.add(gm);rt.glow=gm;}
        }
        group.add(pv);rt.pv=pv;
        apply=()=>{
          const e=HI.smooth(rt.open);
          if(d.kind==='swing'){
            const a=e*d.angle;
            if(d.axis==='y')pv.rotation.z=a;else if(d.axis==='x')pv.rotation.x=a;else pv.rotation.y=a;
          }else if(d.kind==='slide'){
            pv.position.set(e*d.delta[0],e*d.delta[2],e*d.delta[1]);   // plan (x, y, up) to THREE (east, up, south)
          }
          if(rt.glow){rt.glowMat.color.setScalar(d.hideOff?1:.4+.6*e);rt.glow.visible=!d.hideOff||e>.02;}
        };
        if(rt.glow&&d.hideOff)rt.glow.visible=false;
      }

      // ---- steady sound: follows the visitor's distance, also when no frame is being drawn
      const ax=d.at?.[0],ay=d.at?.[1],az=(d.at?.[2]??0)+lz;
      const loopKind=d.loop?.kind,loopGain=d.loop?.gain??.5;
      const sound=()=>{
        let g=0;
        const running=d.runLoop&&now()<rt.runEnd;
        if(loopKind)g+=loopGain*clamp(rt.open*(d.kind==='toggle'?1:1.2))*HI.proximity(ax,ay,az);
        if(loopKind)pushLoop(HI,loopKind,d.id,g);
        if(d.runLoop)pushLoop(HI,d.runLoop,d.id,running?(d.runGain??.07)*HI.proximity(ax,ay,az):0);
        const busy=(loopKind&&(rt.goal||rt.open>.01))||running;
        if(!busy){if(loopKind)pushLoop(HI,loopKind,d.id,0);HI.ambient(d.id,null);}
      };
      const wake=()=>HI.ambient(d.id,sound);

      const rate=d.kind==='toggle'?4:d.kind==='slide'?1.7:d.kind==='water'?6:2.2;
      const tick=dt=>{
        const prev=rt.open;
        if(d.follow){
          let m=0;for(const id of d.follow.ids)m=Math.max(m,rts.get(id)?.open||0);
          rt.open=clamp((m-d.follow.from)/(1-d.follow.from));
        }else rt.open=HI.approach(rt.open,rt.goal,rate,dt);
        if(d.kind==='water'&&rt.goal&&!window.OHCheck){rt.onFor+=dt;if(rt.onFor>30){rt.goal=0;wake();}}   // auto-off after 30 s, except in check mode (slow screenshots)
        apply(dt);
        // a running tap keeps animating; everything else only while it moves
        return d.kind==='water'?(rt.open>.001||rt.goal===1):(rt.open!==prev||(!d.follow&&rt.open!==rt.goal));
      };
      const flush=()=>{
        if(now()<rt.runEnd)return;
        rt.runEnd=now()+(d.run||5);HI.sfx.flush?.();wake();
      };
      const toggle=()=>{
        rt.goal=rt.goal?0:1;rt.onFor=0;
        (HI.sfx[rt.goal?d.sfxOn:d.sfxOff]||HI.sfx.click)();
        if(d.run){rt.runEnd=rt.goal?0:now()+d.run;}
        if(loopKind||d.runLoop)wake();
      };
      const leave=()=>{
        if(d.kind==='water'||d.hazard){rt.goal=0;rt.open=0;apply(0);sound();}
      };
      HI.register({id:d.id,label:d.noun||d.id,x:ax??0,y:ay??0,z:az,reach:d.reach??5,cone:d.cone??30,
        text:d.noUse?()=>'':d.kind==='flush'?()=>now()<rt.runEnd?d.off:d.on:()=>rt.goal?d.off:d.on,
        use:d.noUse?()=>{}:d.kind==='flush'?flush:toggle,tick,leave});
    }
    return {materials};
  }
  return {build};
})();
