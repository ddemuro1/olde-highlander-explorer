/* Olde Highlander Explorer: table-tennis-game.js. Loaded after table-tennis.js; classic script sharing global scope. */
/* The table tennis match in the Lot 251 basement: drawing, sound, controls and the loop. The rules are in table-tennis.js.
   It draws the real room (gpuCache.scene, which the basement already trims to itself) with a camera of its own, and while it is open
   draw3D() does nothing, so the neighborhood costs nothing. Everything it adds hangs on one group, laid over the
   table: group x = game x, group y = game z (up), group -z = game y (away from the person).
   The players are drawn by table-tennis-figure.js. TableTennisGame.step(seconds) advances by hand (screenshots, tests). */
'use strict';
const TableTennisGame=(()=>{
  const TT=TableTennis,{clamp,mix,spins,table}=TT,ease=v=>{v=clamp(v);return v*v*(3-2*v);};
  const store={get:(k,d)=>{try{return localStorage.getItem('oh-tt-'+k)??d;}catch{return d;}},set:(k,v)=>{try{localStorage.setItem('oh-tt-'+k,v);}catch{}}};
  let game=null;
  const active=()=>!!game;

  // ------------------------------------------------------------------ small vector helpers, game space [x, y, z]
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),len=a=>Math.hypot(...a);
  const unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];},lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  // ------------------------------------------------------------------ the stage: table, players, ball, camera
  function makeStage(T,scene,room,engine){
    const [x0,y0,x1,y1]=room.rect,eastWest=x1-x0>y1-y0,cx=(x0+x1)/2+room.shift[0],cy=(y0+y1)/2+room.shift[1],[wx,wy]=HouseInterior.planToWorld(cx,cy);
    const group=new T.Group();group.position.set(wx,HouseInterior.houseDatum()+HouseInterior.levels.basement.z,wy);
    if(eastWest)group.rotation.y=-Math.PI/2;             // the person stands at the west end, facing east
    scene.add(group);
    const extras=[],C=room.colors,v3=(x,y,z)=>new T.Vector3(x,z,-y);
    const keep=o=>{extras.push(o);return o;},lit=c=>keep(room.material({color:c})),glow=o=>keep(Object.assign(new T.MeshBasicMaterial({fog:false,transparent:true,depthWrite:false,...o}),{defines:{ENV_EXEMPT:''}}));
    const put=(geo,mat,x,y,z,order=0)=>{const m=new T.Mesh(keep(geo),mat);m.position.copy(v3(x,y,z));m.renderOrder=order;m.frustumCulled=false;group.add(m);return m;};
    const box=(w,d,h,mat,x,y,z)=>put(new T.BoxGeometry(w,h,d),mat,x,y,z);
    // the table
    const {hw,hl,h}=table,top=lit(C.table),line=lit(C.tableLine),frame=lit(C.tableFrame);
    box(hw*2,hl*2,.08,top,0,0,h-.04);box(hw*2-.5,hl*2-.5,.18,frame,0,0,h-.18);
    for(const k of [-1,1]){box(.065,hl*2,.004,line,k*(hw-.0325),0,h+.002);box(hw*2,.065,.004,line,0,k*(hl-.0325),h+.002);
      for(const e of [-1,1])box(.15,.15,h-.3,frame,k*(hw-.55),e*(hl-1),(h-.3)/2+.06);box(hw*2-1.1,.1,.1,frame,0,k*(hl-1),.8);}
    box(.01,hl*2,.004,line,0,0,h+.002);
    // the net: a mesh pattern on a cloth that can shake
    const cloth=document.createElement('canvas');cloth.width=cloth.height=32;const cg=cloth.getContext('2d');cg.strokeStyle='rgba(235,240,242,.9)';cg.lineWidth=3;cg.strokeRect(0,0,32,32);
    const weave=keep(new T.CanvasTexture(cloth));weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(70,6);weave.anisotropy=8;
    const netGeo=new T.PlaneGeometry((hw+table.post)*2,table.net-.03,24,1),net=put(netGeo,glow({map:weave,opacity:.62,side:T.DoubleSide}),0,0,h+table.net/2,2),rest=netGeo.attributes.position.array.slice();
    const tape=put(new T.BoxGeometry((hw+table.post)*2,.045,.025,24,1,1),lit('#f4f6f7'),0,0,h+table.net-.02),tapeRest=tape.geometry.attributes.position.array.slice();
    for(const k of [-1,1])box(.05,.06,table.net+.14,frame,k*(hw+table.post),0,h+table.net/2-.05);
    // soft shadows: round fades on the floor and the table
    const sc=document.createElement('canvas');sc.width=sc.height=64;const sg=sc.getContext('2d'),grad=sg.createRadialGradient(32,32,2,32,32,32);grad.addColorStop(0,'rgba(0,0,0,1)');grad.addColorStop(.45,'rgba(0,0,0,.6)');grad.addColorStop(1,'rgba(0,0,0,0)');sg.fillStyle=grad;sg.fillRect(0,0,64,64);
    const fade=keep(new T.CanvasTexture(sc)),flat=()=>{const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);return g;};
    const under=put(flat(),glow({map:fade,opacity:.55}),0,0,.1,1);under.scale.set(8,1,12.5);
    const blobs=[0,1].map(()=>{const m=put(flat(),glow({map:fade,opacity:.5}),0,0,.11,1);m.scale.set(3,1,2.4);return m;});
    const ballShadow=put(flat(),glow({map:fade,opacity:.6}),0,0,h+.01,3);
    // the ball, its glow in the color of its spin, and its trail
    const ball=put(new T.SphereGeometry(TT.R*1.2,18,14),keep(Object.assign(new T.MeshBasicMaterial({color:'#fffdf4',fog:false}),{defines:{ENV_EXEMPT:''}})),0,0,0,5);
    const lc=document.createElement('canvas');lc.width=lc.height=64;const lg=lc.getContext('2d'),halo=lg.createRadialGradient(32,32,3,32,32,32);halo.addColorStop(0,'rgba(255,255,255,1)');halo.addColorStop(.35,'rgba(255,255,255,.45)');halo.addColorStop(1,'rgba(255,255,255,0)');lg.fillStyle=halo;lg.fillRect(0,0,64,64);
    const light=keep(new T.CanvasTexture(lc)),aura=new T.Sprite(keep(Object.assign(new T.SpriteMaterial({map:light,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}),{defines:{ENV_EXEMPT:''}})));aura.renderOrder=4;group.add(aura);
    const TRAIL=26,trail=[],ribbon=keep(new T.BufferGeometry());ribbon.setAttribute('position',new T.BufferAttribute(new Float32Array(TRAIL*6),3));ribbon.setAttribute('color',new T.BufferAttribute(new Float32Array(TRAIL*8),4));
    {const index=[];for(let i=0;i<TRAIL-1;i++)index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);ribbon.setIndex(index);}
    const ribbonMesh=new T.Mesh(ribbon,glow({vertexColors:true,side:T.DoubleSide}));ribbonMesh.frustumCulled=false;ribbonMesh.renderOrder=4;group.add(ribbonMesh);
    // marks: where the ball bounced, and the person's aim
    const ring=()=>{const g=new T.RingGeometry(.72,1,28);g.rotateX(-Math.PI/2);return g;};
    const marks=[0,1,2].map(()=>{const m=put(ring(),glow({color:'#ffffff',opacity:0}),0,0,h+.012,3);m.born=-9;return m;});let mark=0;
    const aim=put(ring(),glow({color:'#ffffff',opacity:0}),0,0,h+.014,3),aimDot=put(new T.CircleGeometry(.3,18).rotateX(-Math.PI/2),glow({color:'#ffffff',opacity:0}),0,0,h+.014,3);

    // the ball again, drawn over the person whenever they stand in front of it
    const ghost=new T.Sprite(keep(Object.assign(new T.SpriteMaterial({map:light,transparent:true,depthWrite:false,depthTest:false,fog:false}),{defines:{ENV_EXEMPT:''}})));ghost.renderOrder=20;ghost.visible=false;group.add(ghost);
    // a ring that closes on the ball's meeting point: let go as it shuts
    const rc=document.createElement('canvas');rc.width=rc.height=128;const rg=rc.getContext('2d');rg.strokeStyle='#fff';rg.lineWidth=7;rg.beginPath();rg.arc(64,64,58,0,7);rg.stroke();
    const cue=new T.Sprite(keep(Object.assign(new T.SpriteMaterial({map:keep(new T.CanvasTexture(rc)),transparent:true,depthWrite:false,depthTest:false,fog:false}),{defines:{ENV_EXEMPT:''}})));cue.renderOrder=21;cue.visible=false;group.add(cue);

    const figures=[TableTennisFigure.make(T,group,room.material,{shirt:'#2f8f78',trim:'#16343a',shorts:'#22303c',skin:'#cf9873',hair:'#4a3122',shoe:'#3a6ea5',style:'short',fades:true}),
      TableTennisFigure.make(T,group,room.material,{shirt:'#d1603f',trim:'#2b2d31',shorts:'#2b2d31',skin:'#8f5f43',hair:'#1d1613',shoe:'#d94f3a',band:'#f1f0ea',style:'curly',build:1.06})],mems=[{},{}];
    const camZ=9;                                        // above the ceiling, which a match hides: just high enough to see over the person's head (lower than 8.5 they cover the ball a lot)
    const feet=engine.state.players.map(TableTennisFigure.newFeet);
    const camera=new T.PerspectiveCamera(42,1,4.2,120),eye=[0,-14,camZ],aimAt=[0,-.2,2.5];group.add(camera);
    let joltAt=-9,jolt=0,hidden=false;
    let shakeAt=-9,shakeX=0,fadeNow=1,last=0;

    function shakeNet(now){
      const k=(now-shakeAt)*1,amp=k<.9?.16*Math.exp(-k*5)*Math.sin(k*34):0;
      for(const [m,src,lift] of [[net,rest,1],[tape,tapeRest,1]]){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++){const x=src[i*3],near=Math.exp(-((x-shakeX)**2)/2.2)*(1-(x/3)**2);a.array[i*3+2]=src[i*3+2]+amp*near*lift;}a.needsUpdate=true;}
    }
    function event(e){
      if(e.type==='table'){const m=marks[mark++%3];m.position.copy(v3(e.x,e.y,h+.012));m.born=e.at;}
      if(e.type==='net'||e.type==='cord'){shakeAt=e.at;shakeX=e.x;}
      if(e.type==='hit'){trail.length=0;if(e.smash||e.focus){joltAt=e.at;jolt=e.smash?.13:.08;}}
    }
    function update(dt,showAim){
      const {state}=engine,now=state.clock,b=state.ball;
      state.players.forEach((p,i)=>{TableTennisFigure.footwork(p,feet[i],now-last,now,state);figures[i].set(TableTennisFigure.pose(p,feet[i],engine,i===0,mems[i]));blobs[i].position.copy(v3(p.x,p.y+.1*p.dir,.11+i*.002));});last=now;
      // camera: behind the person and above, drifting with them but less, so the table stays readable
      // (the near plane leaves out the booth and its pendants, which stand between the camera and the person in one design)
      const me=state.players[0],k=1-Math.exp(-dt*3.2),want=[me.x*(camera.aspect<.8?.6:.42),-14,camZ];
      for(let i=0;i<3;i++)eye[i]+=(want[i]-eye[i])*k;
      const look=[(b&&!b.dead?clamp(b.x,-4,4)*.16:0)+me.x*.16,-.2,2.5];for(let i=0;i<3;i++)aimAt[i]+=(look[i]-aimAt[i])*k;
      const js=now-joltAt<.22&&!reducedMotion.matches?jolt*(1-(now-joltAt)/.22):0;
      camera.position.copy(v3(eye[0]+js*Math.sin(now*95),eye[1],eye[2]+js*Math.cos(now*80)));camera.fov=Math.min(88,2*Math.atan(Math.max(.385,.6/camera.aspect))*180/Math.PI);camera.updateProjectionMatrix();
      group.updateMatrixWorld(true);camera.lookAt(group.localToWorld(v3(...aimAt)));
      // the ball
      const at=b?[b.x,b.y,b.z]:engine.tossBall();
      ball.visible=aura.visible=ballShadow.visible=!!at;
      if(at){
        const kind=b?b.kind:state.toss?.kind,color=kind?spins[kind].color:'#ffffff',power=b?.5+.5*b.strength:state.toss?.35+.5*state.toss.charge:0,dead=b?.dead?.25:1;
        ball.position.copy(v3(...at));aura.position.copy(ball.position);aura.material.color.set(color);aura.material.opacity=(b?.85:state.toss?.6:0)*dead;aura.scale.setScalar((.42+.34*power)*(b?.focus||b?.smash?1.9:1));
        const over=Math.abs(at[0])<hw&&Math.abs(at[1])<hl&&at[2]>h,base=over?h+.01:.115,up=at[2]-base,w=.26+up*.09;
        ballShadow.position.copy(v3(at[0],at[1],base));ballShadow.scale.set(w,1,w);ballShadow.material.opacity=.75/(1+up*.35);
        if(b){if(trail[0]?.[3]!==now)trail.unshift([...at,now]);while(trail.length>TRAIL||trail.length&&now-trail[trail.length-1][3]>.2)trail.pop();}else trail.length=0;
        const pos=ribbon.attributes.position.array,col=ribbon.attributes.color.array,c=new T.Color(color),cam=eye;
        for(let i=0;i<TRAIL;i++){
          const q=trail[Math.min(i,trail.length-1)]||at,n=trail[Math.min(i+1,trail.length-1)]||at,d=sub(q,n),side=len(d)>1e-4?unit(cross(d,sub(cam,q))):[0,0,0],f=i<trail.length?1-(now-q[3])/.2:0,w=.085*f*(.6+.6*power)*(b?.focus||b?.smash?2:1);
          for(const [j,s] of [[0,1],[1,-1]]){const o=(i*2+j)*3;pos[o]=q[0]+side[0]*w*s;pos[o+1]=q[2]+side[2]*w*s;pos[o+2]=-(q[1]+side[1]*w*s);col.set([c.r,c.g,c.b,Math.max(0,f)*.75*dead],(i*2+j)*4);}
        }
        ribbon.attributes.position.needsUpdate=ribbon.attributes.color.needsUpdate=true;
      }
      ribbonMesh.visible=trail.length>2;
      for(const m of marks){const a=now-m.born;m.visible=a>=0&&a<.5;m.scale.setScalar(.1+a*.55);m.material.opacity=.7*(1-a/.5);}
      // the aim, while a shot is held
      const t=state.toss,spot=t&&state.server===0?t.aim:state.held&&state.phase==='rally'&&b?.hitter===1?[state.aim.x,state.aim.y]:null;
      aim.visible=aimDot.visible=!!spot&&showAim;
      if(spot){const wide=Math.abs(spot[0])>hw||spot[1]>hl,edge=Math.abs(spot[0])>TT.aimWarn||spot[1]>4.1,c=wide?'#ff4a3a':edge?'#ffb13a':'#ffffff';
        for(const m of [aim,aimDot]){m.position.copy(v3(spot[0],spot[1],h+.016));m.material.color.set(c);m.scale.setScalar(.3);m.material.opacity=m===aim?.85:.4;}}
      // the timing ring: for a rally shot at the spot where the racket meets the ball, for a serve at the racket
      const plan=me.plan,hold=state.held,serveLeft=t&&state.server===0&&t.held?(t.at+engine.tossTime*(TT.serveSweet[0]+TT.serveSweet[1])/2)-now:null;
      const due=serveLeft!==null?serveLeft:state.phase==='rally'&&b?.hitter===1&&plan&&hold?.down?plan.t-TT.perfectBefore*.4-now:null;
      cue.visible=due!==null&&due<.5&&due>-.12;
      if(cue.visible){const on=serveLeft!==null?t.u>=TT.serveSweet[0]&&t.u<=TT.serveSweet[1]:plan.t-now<TT.perfectBefore;
        cue.position.copy(serveLeft!==null?ball.position:v3(plan.x,plan.y,plan.z));cue.scale.setScalar(.42+Math.max(0,due)*3.4);cue.material.color.set(on?'#ffe14d':'#ffffff');cue.material.opacity=on?1:.75*(1-due/.55);}
      shakeNet(now);
      // the person turns see-through when the ball would be behind them
      let hide=false;
      if(at&&at[1]>me.y-.3){const f=(me.y-eye[1])/(at[1]-eye[1]),x=mix(eye[0],at[0],f),z=mix(eye[2],at[2],f);hide=f>0&&Math.abs(x-me.x)<1&&z<5.75;}
      hidden=hide;ghost.visible=hide;if(hide){ghost.position.copy(ball.position);ghost.scale.setScalar(.34);ghost.material.color.copy(aura.material.color).lerp(new T.Color('#fff'),.55);}
      fadeNow+=((hide?.3:1)-fadeNow)*(1-Math.exp(-dt*14));figures[0].opacity(fadeNow);
    }
    return {group,camera,update,event,hidden:()=>hidden,dispose(){scene.remove(group);for(const f of figures)f.dispose();for(const o of extras)o.dispose();}};
  }

  // ------------------------------------------------------------------ sound, made on the spot (no files)
  const sound=(()=>{
    let ctx=null,noise=null;
    function start(){
      if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;try{ctx=new A({latencyHint:'interactive'});}catch{return null;}
        noise=ctx.createBuffer(1,ctx.sampleRate*.4,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
      if(ctx.state==='suspended')ctx.resume?.();return ctx;
    }
    function knock(freq,gain,decay,hiss,pan=0,drop=.8){
      const a=start();if(!a||store.get('sound','on')==='off')return;
      const t=a.currentTime,out=a.createGain(),p=a.createStereoPanner?.();out.gain.value=1;if(p){p.pan.value=clamp(pan,-1,1);out.connect(p).connect(a.destination);}else out.connect(a.destination);
      const o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*drop,t+decay);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+decay);o.connect(g).connect(out);o.start(t);o.stop(t+decay+.01);
      const n=a.createBufferSource(),f=a.createBiquadFilter(),h=a.createGain();n.buffer=noise;f.type='bandpass';f.frequency.value=freq*2.1;f.Q.value=1.4;h.gain.setValueAtTime(gain*hiss,t);h.gain.exponentialRampToValueAtTime(.0001,t+decay*.45);n.connect(f).connect(h).connect(out);n.start(t);n.stop(t+decay);
    }
    return {start,play(e){
      const pan=(e.x||0)/5,far=e.y>0?.7:1;
      if(e.type==='hit'){knock(880+e.power*260,(.22+.3*e.power)*far,.07,1.1,pan);knock(330,(.1+.25*e.power)*far,.06,.2,pan);if(e.matched&&e.by===0)knock(1760,.07,.16,0,pan,1.02);if(e.smash||e.focus){knock(150,.5*far,.16,1.4,pan,.5);knock(2300,.1*far,.12,1.5,pan,.6);}if(e.perfect&&e.by===0)knock(2350,.08,.2,0,pan,1.01);}
      else if(e.type==='timed')knock(2350,.08,.2,0,0,1.01);else if(e.type==='armed')knock(e.on?520:360,.09,.2,0,0,e.on?1.5:.7);
      else if(e.type==='table')knock(1500,clamp(e.speed/14)*.34*far,.05,.6,pan,.94);
      else if(e.type==='net'||e.type==='cord')knock(190,.16,.1,1.6,pan);
      else if(e.type==='floor')knock(1050,clamp(e.speed/14)*.16,.045,.5,pan);
      else if(e.type==='lunge'){knock(120,.3*(e.by?.6:1),.12,1.2,pan,.6);knock(2600,.03,.16,4,pan,.5);}   // shoes and a push off the floor
      else if(e.type==='whiff')knock(420,.05,.14,3,pan);
      else if(e.type==='point'){const up=e.winner===0;knock(up?660:392,.11,.16,0,0,1);setTimeout(()=>knock(up?880:330,.11,.24,0,0,1),110);}
    },stop(){ctx?.suspend?.();}};
  })();

  // ------------------------------------------------------------------ the dialog
  const keyKind={j:'left',k:'top',l:'right',i:'back'},padKind={0:'top',2:'left',1:'right',3:'back'};
  const css=`#ttDialog{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;box-shadow:none;background:#0c0e10;color:#fff;overflow:hidden;font:600 15px/1.3 system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}
#ttDialog canvas{position:absolute;inset:0;width:100%;height:100%;display:block}#ttDialog button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}#ttDialog [hidden]{display:none!important}
.tt-score{position:absolute;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:grid;grid-template-columns:1fr auto auto 1fr;gap:0 10px;align-items:center;padding:6px 14px;border-radius:12px;background:rgba(12,16,18,.88);font-variant-numeric:tabular-nums}
.tt-score b{font-size:28px;min-width:1.3em;text-align:center}.tt-score span{opacity:.85}.tt-score span:first-child{text-align:right}.tt-score span::after{opacity:0}.tt-score .on::after{opacity:1}.tt-score span::after{content:"";display:inline-block;width:8px;height:8px;margin-left:6px;border-radius:50%;background:#fff}
.tt-rally{position:absolute;top:calc(18px + env(safe-area-inset-top));left:18px;font-size:20px;font-weight:800;opacity:.9;text-shadow:0 1px 4px #000}
.tt-top{z-index:2;position:absolute;top:calc(12px + env(safe-area-inset-top));right:12px;display:flex;gap:6px}.tt-top button,.tt-card button{margin:0;min-height:40px;padding:6px 13px;border:0;border-radius:10px;background:rgba(12,16,18,.72)}
.tt-call{position:absolute;top:24%;left:50%;transform:translateX(-50%);font-size:26px;font-weight:800;text-align:center;text-shadow:0 2px 10px #000;white-space:nowrap}.tt-call small{display:block;color:#fff;font-size:15px;font-weight:600;opacity:.9}
.tt-lunges{grid-column:span 2;display:flex;gap:4px;justify-content:flex-end;margin:2px 0}.tt-lunges+.tt-lunges{justify-content:flex-start}.tt-lunges i{width:14px;height:5px;border-radius:3px;background:#30393e;transition:background .3s}.tt-lunges i.on{background:#ffc857}
/* focus */.tt-focus{grid-column:span 2;position:relative;height:7px;border-radius:4px;background:#30393e;overflow:hidden;margin:2px 0 3px}.tt-focus i{position:absolute;inset:0;transform:scaleX(0);transform-origin:right;background:#8fa3ad}.tt-focus+.tt-focus i{transform-origin:left}.tt-focus.ready i{background:#7be0ff}.tt-focus.armed{box-shadow:0 0 0 2px #fff,0 0 14px 3px #7be0ff}
#ttDialog::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .15s;box-shadow:inset 0 0 160px 50px rgba(70,190,255,.6)}#ttDialog.slow::after{opacity:1}
.tt-serve{position:absolute;bottom:160px;left:50%;transform:translateX(-50%);width:230px;height:14px;border-radius:8px;background:rgba(12,16,18,.85);overflow:hidden}.tt-serve b{position:absolute;top:0;bottom:0;background:#37c871}.tt-serve i{position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;background:#fff}
.tt-mod{width:86px;height:50px;padding:0;border:2px solid #9aa9b0;border-radius:12px;background:rgba(12,16,18,.72);font-size:12.5px!important;line-height:1.3}.tt-mod b{display:block;font-size:15px}.tt-mod.held{background:#4d5b62}.tt-mod[data-mod=focus]{opacity:.5}.tt-mod[data-mod=focus].ready{opacity:1;border-color:#7be0ff}.tt-mod[data-mod=focus].held{background:#1d6f8c;box-shadow:0 0 14px 3px #7be0ff}
.tt-grade{position:absolute;bottom:128px;left:50%;transform:translateX(-50%);font-size:18px;font-weight:800;text-shadow:0 1px 6px #000}
.tt-bar{position:absolute;bottom:calc(18px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:flex-end}
.tt-spin{--c:#fff;position:relative;width:86px;height:50px;padding:0;border:2px solid var(--c);border-radius:12px;background:rgba(12,16,18,.72);overflow:hidden;text-align:center;font-size:12.5px!important}
.tt-spin i{position:absolute;left:0;bottom:0;height:100%;width:100%;transform:scaleX(0);transform-origin:left;background:var(--c);opacity:.55}.tt-spin span,.tt-spin kbd{position:relative;display:block;font:inherit}.tt-spin kbd{font-size:15px;font-weight:800}
.tt-spin.in{box-shadow:0 0 0 3px #fff,0 0 20px 4px var(--c)}.tt-spin.held{background:color-mix(in srgb,var(--c) 35%,#101416)}
.tt-card{position:absolute;inset:0;display:grid;place-items:center;background:rgba(8,10,12,.55)}.tt-card>div{width:min(560px,92vw);max-height:92vh;overflow:auto;padding:22px;border-radius:16px;background:#14191c;font-weight:500}.tt-card h2{margin:0 0 8px;font:800 22px/1.2 system-ui,sans-serif;color:#fff}.tt-card p{margin:0 0 10px}.tt-card ul{margin:0 0 14px;padding-left:20px}.tt-card li{margin:3px 0}
.tt-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}.tt-card button{background:#2a3338}#ttDialog .tt-card button[aria-pressed=true]{background:#e9efe9;color:#14191c}#ttDialog .tt-card .tt-go{background:#37c871;color:#08130c;font-weight:800;padding:8px 20px}
.tt-dot{display:inline-block;width:.75em;height:.75em;border-radius:50%;margin-right:.35em}.tt-stick{position:absolute;left:0;bottom:0;width:50%;height:62%;display:none}.tt-stick i{position:absolute;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid rgba(255,255,255,.45)}.tt-stick i::after{content:"";position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;background:rgba(255,255,255,.5);transform:translate(var(--x,0),var(--y,0))}
#ttDialog.touch .tt-stick{display:block}#ttDialog.touch .tt-bar{left:auto;right:14px;transform:none;display:grid;grid-template:"a i b" 58px "j a2 l" 58px "c k d" 58px/58px 58px 58px;gap:5px}#ttDialog.touch .tt-spin{width:58px;height:58px;border-radius:50%;font-size:10px!important}#ttDialog.touch .tt-spin kbd{display:none}#ttDialog.touch .tt-spin span{line-height:54px}
#ttDialog.touch [data-spin=back]{grid-area:i}#ttDialog.touch [data-spin=left]{grid-area:j}#ttDialog.touch [data-spin=right]{grid-area:l}#ttDialog.touch [data-spin=top]{grid-area:k}#ttDialog.touch .tt-grade{bottom:230px}#ttDialog.touch .tt-serve{bottom:262px}#ttDialog.touch .tt-mod{width:58px;height:58px;border-radius:50%;font-size:10px!important}#ttDialog.touch .tt-mod b{display:none}#ttDialog.touch [data-mod=soft]{grid-area:a}#ttDialog.touch [data-mod=focus]{grid-area:b}
@media(max-width:620px){.tt-score{top:calc(60px + env(safe-area-inset-top))}.tt-score span{font-size:12px}.tt-score b{font-size:22px}.tt-top button{padding:6px 9px;font-size:13px}.tt-call{white-space:normal;width:90vw;font-size:22px}}`;

  function open(){
    if(game)return true;
    const usable=typeof THREE!=='undefined'&&typeof gpuCache!=='undefined'&&gpuCache?.scene&&gpuDevice&&!gpuFailed&&$('graphics').value!=='classic';
    const room=usable?BasementDesign.matchRoom():null;
    if(!room)return false;
    if(document.pointerLockElement)document.exitPointerLock();
    clearWalkInput();
    const level=TT.levels[store.get('level','normal')]?store.get('level','normal'):'normal',engine=TT.match(Math.random,{level,bestOf:store.get('length','1')==='3'?3:1}),{state,input}=engine;
    if(!document.getElementById('ttStyle'))document.head.appendChild(Object.assign(document.createElement('style'),{id:'ttStyle',textContent:css}));
    const el=document.createElement('dialog');el.id='ttDialog';el.setAttribute('aria-label','Table tennis');
    const spinButton=(k,key)=>`<button type="button" class="tt-spin" data-spin="${k}" style="--c:${spins[k].color}" tabindex="-1"><i></i><kbd>${key}</kbd><span>${spins[k].label.replace(' spin','')}</span></button>`;
    el.innerHTML=`<canvas aria-hidden="true"></canvas><div class="tt-score" role="status"><span>You</span><b>0</b><b>0</b><span>Opponent</span><div class="tt-focus" title="Your focus"><i></i></div><div class="tt-focus" title="Opponent’s focus"><i></i></div><div class="tt-lunges" title="Your lunges left"></div><div class="tt-lunges" title="Opponent’s lunges left"></div></div><div class="tt-rally"></div><div class="tt-call" role="status"></div><div class="tt-grade"></div>
<div class="tt-serve" hidden><b></b><i></i></div>
<div class="tt-stick"><i hidden></i></div><div class="tt-bar"><button type="button" class="tt-mod" data-mod="soft" tabindex="-1"><b>Shift</b>Soft</button>${spinButton('left','J')}${spinButton('top','K')}${spinButton('right','L')}${spinButton('back','I')}<button type="button" class="tt-mod" data-mod="focus" tabindex="-1"><b>Space</b>Focus</button></div>
<div class="tt-top"><button type="button" data-do="sound"></button><button type="button" data-do="pause">Pause</button><button type="button" data-do="exit">Leave</button></div>
<div class="tt-card"><div><h2>Table tennis</h2><p>Hold a spin as the ball comes, steer where it lands, and the swing meets the ball by itself.</p>
<ul><li><b>Move and aim:</b> WASD or arrows, or the left stick. Before you pick a spin it moves you; while you hold one it aims.</li>
<li><b>Hold longer</b> for more pace and spin, but your feet slow down. Get to the ball first if it’s wide.</li>
<li><b>Match the color:</b> answering a spin with the same one (<span class="tt-dot" style="background:${spins.left.color}"></span>J <span class="tt-dot" style="background:${spins.top.color}"></span>K <span class="tt-dot" style="background:${spins.right.color}"></span>L <span class="tt-dot" style="background:${spins.back.color}"></span>I) gives a stronger, safer shot.</li>
<li><b>Let go as the ring closes</b> on the ball for a perfect hit. Holding on still swings. Serves work the same way: let go in the green.</li>
<li><b>Soft shot:</b> Shift (or Q) with a spin drops it short. Use it when they stand back.</li>
<li><b>Smash:</b> charge up on a ball that floats high.</li>
<li><b>Focus:</b> good hits fill your blue meter. Space turns the next shot into a hard one that ignores their spin.</li>
<li><b>Lunge:</b> hold a spin and you dive for a ball just out of reach. You have three a game (the gold bars); winning a rally of ${TT.lungeRally} hits earns one back.</li>
<li><b>Don’t aim too wide:</b> the marker turns orange near the edge and red past it.</li><li><b>Controller:</b> X, A, B, Y are the spins, LT is soft, RT is focus.</li></ul>
<div class="tt-row" role="group" aria-label="Opponent level">${Object.entries(TT.levels).map(([k,v])=>`<button type="button" data-level="${k}">${v.label}</button>`).join('')}<button type="button" data-do="length"></button></div>
<div class="tt-row"><button type="button" class="tt-go" data-do="play">Play</button><button type="button" data-do="aim"></button><button type="button" data-do="new" hidden>New game</button></div></div></div>`;
    document.body.appendChild(el);
    const q=s=>el.querySelector(s),canvas=q('canvas'),pen=canvas.getContext('2d',{alpha:false}),card=q('.tt-card'),spinEls=Object.fromEntries(TT.kinds.map(k=>[k,q('[data-spin='+k+']')]));
    const stage=makeStage(THREE,gpuCache.scene,room,engine),keys=new Set();
    let paused=true,frame=0,lastTime=null,stick=[0,0],stickId=null,stickFrom=null,gradeUntil=0,callUntil=0,padSeen=[],padLive=false,cost=12,scale=Math.min(devicePixelRatio||1,$('graphics').value==='high'?2:1.5),rumbleAt=0;
    const g=game={engine,stage,el};

    let softKey=false,softPad=false,softTap=false,slow=1;
    const serveEl=q('.tt-serve'),focusEls=el.querySelectorAll('.tt-focus'),lungeEls=[...el.querySelectorAll('.tt-lunges')].map(d=>{d.innerHTML='<i></i>'.repeat(TT.lunges);return [...d.children];}),softEl=q('[data-mod=soft]'),focusEl=q('[data-mod=focus]');
    serveEl.firstElementChild.style.cssText=`left:${TT.serveSweet[0]*100}%;width:${(TT.serveSweet[1]-TT.serveSweet[0])*100}%`;
    const showAim=()=>store.get('aim','on')!=='off';
    function labels(){q('[data-do=sound]').textContent=store.get('sound','on')==='off'?'Sound off':'Sound on';q('[data-do=aim]').textContent='Aim marker: '+(showAim()?'on':'off');q('[data-do=length]').textContent=state.bestOf===3?'Best of 3':'One game';
      for(const b of el.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',String(b.dataset.level===state.level));}
    function setPaused(on){paused=on;card.hidden=!on;lastTime=null;if(on){letGo();q('.tt-go').textContent=state.clock>0?'Resume':'Play';q('[data-do=new]').hidden=state.clock===0;}else sound.start();}
    function letGo(){keys.clear();softKey=softPad=softTap=false;input.soft=false;engine.dropHeld();stick=[0,0];input.x=input.y=0;padSeen=[];}
    function press(kind){if(paused)return;if(state.phase==='done'){engine.newGame();call('');return;}engine.pressSpin(kind);}
    function call(text,small='',seconds=1.4){const c=q('.tt-call');c.textContent=text;if(small)c.append(Object.assign(document.createElement('small'),{textContent:small}));callUntil=seconds===Infinity?Infinity:performance.now()+seconds*1000;}

    // keys go to the game alone, never to the walk controls behind it
    const moves={w:[0,1],arrowup:[0,1],s:[0,-1],arrowdown:[0,-1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]};
    const down=e=>{const k=e.key.toLowerCase();
      if(k==='escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)setPaused(!paused);return;}
      e.stopImmediatePropagation();if(e.ctrlKey||e.metaKey||e.altKey)return;
      if(paused){if(k==='p')setPaused(false);return;}
      if(k==='p'){setPaused(true);return;}
      if(k===' '){e.preventDefault();if(!e.repeat)engine.pressFocus();return;}
      if(k==='shift'||k==='q'){softKey=true;return;}
      if(moves[k]){e.preventDefault();keys.add(k);}else if(keyKind[k]){e.preventDefault();if(!e.repeat)press(keyKind[k]);}};
    const up=e=>{const k=e.key.toLowerCase();e.stopImmediatePropagation();if(k===' '&&!paused)e.preventDefault();if(k==='shift'||k==='q')softKey=false;keys.delete(k);if(keyKind[k])engine.releaseSpin(keyKind[k]);};
    const blur=()=>{if(!paused)setPaused(true);},hidden=()=>{if(document.hidden)blur();};
    addEventListener('keydown',down,true);addEventListener('keyup',up,true);addEventListener('blur',blur);document.addEventListener('visibilitychange',hidden);
    el.addEventListener('cancel',e=>e.preventDefault());
    el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.level){engine.setLevel(b.dataset.level);store.set('level',b.dataset.level);labels();}
      const d=b.dataset.do;if(d==='play')setPaused(false);else if(d==='pause')setPaused(true);else if(d==='exit')close();else if(d==='length'){state.bestOf=state.bestOf===3?1:3;store.set('length',String(state.bestOf));labels();}else if(d==='new'){engine.newGame(true);call('');setPaused(false);}
      else if(d==='sound'){store.set('sound',store.get('sound','on')==='off'?'on':'off');labels();}else if(d==='aim'){store.set('aim',showAim()?'off':'on');labels();}});
    // touch: a stick that appears under the left thumb, and the four spins under the right
    for(const [k,b] of Object.entries(spinEls)){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);});for(const t of ['pointerup','pointercancel'])b.addEventListener(t,()=>engine.releaseSpin(k));}
    // on a touch screen Soft is a tap that arms the next shot
    softEl.addEventListener('pointerdown',e=>{e.preventDefault();softTap=!softTap;});focusEl.addEventListener('pointerdown',e=>{e.preventDefault();if(!paused)engine.pressFocus();});
    el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')el.classList.add('touch');},true);if(matchMedia('(pointer:coarse)').matches)el.classList.add('touch');
    const zone=q('.tt-stick'),knob=zone.firstElementChild;
    zone.addEventListener('pointerdown',e=>{stickId=e.pointerId;zone.setPointerCapture(stickId);const r=zone.getBoundingClientRect();stickFrom=[e.clientX,e.clientY];knob.hidden=false;knob.style.left=e.clientX-r.left+'px';knob.style.top=e.clientY-r.top+'px';knob.style.setProperty('--x','0px');knob.style.setProperty('--y','0px');});
    zone.addEventListener('pointermove',e=>{if(e.pointerId!==stickId)return;let x=(e.clientX-stickFrom[0])/50,y=(stickFrom[1]-e.clientY)/50;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}stick=[x,y];knob.style.setProperty('--x',x*36+'px');knob.style.setProperty('--y',-y*36+'px');});
    for(const t of ['pointerup','pointercancel'])zone.addEventListener(t,e=>{if(e.pointerId===stickId){stickId=null;stick=[0,0];knob.hidden=true;}});

    function readInput(now){
      let x=0,y=0;for(const k of keys){x+=moves[k][0];y+=moves[k][1];}
      input.keys=!!(x||y);let m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}
      if(stick[0]||stick[1])[x,y]=stick;
      const pad=[...(navigator.getGamepads?.()||[])].find(p=>p&&p.connected);
      if(pad){
        let [ax,ay]=[pad.axes[0]||0,-(pad.axes[1]||0)];const l=Math.hypot(ax,ay);
        if(l>.18){const k=Math.min(1,(l-.18)/.74)/l;x=ax*k;y=ay*k;input.keys=false;padLive=true;}
        for(const [i,kind] of Object.entries(padKind)){const on=!!pad.buttons[i]?.pressed;if(on&&!padSeen[i]){padLive=true;if(paused&&i==='0')setPaused(false);else press(kind);}if(!on&&padSeen[i])engine.releaseSpin(kind);padSeen[i]=on;}
        softPad=(pad.buttons[6]?.value||0)>.35;const rt=(pad.buttons[7]?.value||0)>.35;if(rt&&!padSeen[7]&&!paused)engine.pressFocus();padSeen[7]=rt;
        const start=!!pad.buttons[9]?.pressed;if(start&&!padSeen[9])setPaused(!paused);padSeen[9]=start;
        // the closer to the edge the aim is, the harder it shakes
        const a=state.toss&&state.server===0?state.toss.aim[0]:state.held?state.aim.x:0,edge=clamp((Math.abs(a)-TT.aimWarn+.3)/.75);
        if(edge>0&&!paused&&now-rumbleAt>70){rumbleAt=now;pad.vibrationActuator?.playEffect?.('dual-rumble',{duration:90,strongMagnitude:edge*.5,weakMagnitude:edge*.9})?.catch?.(()=>{});}
      }
      if(!pad)softPad=false;
      input.x=x;input.y=y;input.soft=softKey||softPad||softTap;
    }
    function events(now){
      for(const e of state.events.splice(0)){
        sound.play(e);stage.event(e);
        if(e.type==='hit'&&e.by===0||e.type==='point')softTap=false;
        const say=(text,color,ms=850)=>{q('.tt-grade').textContent=text;q('.tt-grade').style.color=color;gradeUntil=now+ms;};
        if(e.type==='hit'&&e.by===0&&e.grade){say(e.grade,e.grade==='Countered'?spins[e.kind].color:/^Focus/.test(e.grade)?'#7be0ff':/^Perfect|^Great|Smash/.test(e.grade)?'#ffe14d':e.grade==='Full power'?'#fff':'#ffb9a8');}
        if(e.type==='hit'&&e.by===1&&(e.smash||e.focus))say(e.smash?'They smash!':'Their focus shot','#ffb9a8');
        if(e.type==='regain'&&e.by===0)say('Lunge earned back','#ffc857',1300);
        if(e.type==='timed')say('Perfect','#ffe14d');
        if(e.type==='nofocus')say('Focus not ready','#cfd8dc');
        if(e.type==='served'&&e.by===0&&e.quality!=='perfect')say(e.quality==='early'?'Early':'Held too long','#ffb9a8');
        if(e.type==='whiff'&&e.by===0){q('.tt-grade').textContent=e.late?'Hold a spin to swing':state.players[0].lunges?'Out of reach':'Out of reach, no lunges left';q('.tt-grade').style.color='#ffb9a8';gradeUntil=now+1100;}
        if(e.type==='point'&&!e.game)call(e.winner===0?'Your point':'Opponent’s point',e.reason+(e.rally>5?' · '+e.rally+' hits':''));
        if(e.type==='let')call('Let','The serve clipped the net. Serve again.');
        if(e.type==='done')call(e.winner===0?'You win '+state.score.join('–'):'Opponent wins '+[...state.score].reverse().join('–'),(state.bestOf===3?'Games '+state.games.join('–')+(e.over?' · Match '+(e.winner===0?'won':'lost'):'')+' · ':'')+'Longest rally '+state.longest+' hits · press any spin for '+(state.bestOf===3?e.over?'another match':'the next game':'another game'),Infinity);
      }
    }
    let hudKey='';
    function hud(now){
      const server=state.phase==='serve'&&state.server===0&&!state.toss;
      const key=[...state.score,state.server,state.rally,state.phase].join();
      if(key!==hudKey){hudKey=key;const [a,sa,sb,b]=q('.tt-score').children;sa.textContent=state.score[0];sb.textContent=state.score[1];a.classList.toggle('on',state.server===0);b.classList.toggle('on',state.server===1);q('.tt-rally').textContent=state.rally>3?state.rally+' hits':'';}
      if(server&&now>callUntil)call('Your serve','Hold a spin, aim, and let go in the green',.3);
      if(now>callUntil)q('.tt-call').textContent='';
      if(now>gradeUntil)q('.tt-grade').textContent='';
      const inKind=state.phase==='rally'&&state.ball&&!state.ball.dead&&state.ball.hitter===1?state.ball.kind:null,held=state.toss&&state.server===0?state.toss:state.held;
      const toss=state.toss&&state.server===0?state.toss:null;serveEl.hidden=!toss;if(toss)serveEl.lastElementChild.style.left=clamp(toss.u)*100+'%';
      state.players.forEach((p,i)=>{const m=focusEls[i];m.firstElementChild.style.transform='scaleX('+p.focus.toFixed(3)+')';lungeEls[i].forEach((d,n)=>d.classList.toggle('on',i?n<p.lunges:n>=TT.lunges-p.lunges));m.classList.toggle('ready',p.focus>=TT.focusCost);m.classList.toggle('armed',p.armed||!!p.intent?.focus&&p.focus>=TT.focusCost);});
      softEl.classList.toggle('held',input.soft);focusEl.classList.toggle('ready',state.players[0].focus>=TT.focusCost);focusEl.classList.toggle('held',state.players[0].armed);el.classList.toggle('slow',slow<.95);
      for(const [k,b] of Object.entries(spinEls)){b.classList.toggle('in',k===inKind);b.classList.toggle('held',held?.kind===k);b.firstElementChild.style.transform='scaleX('+(held?.kind===k?held.charge:0).toFixed(3)+')';}
    }
    function paint(dt){
      const w=Math.max(1,Math.round(el.clientWidth*scale)),h=Math.max(1,Math.round(el.clientHeight*scale));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      if(gpuDevice.domElement.width!==w||gpuDevice.domElement.height!==h)gpuDevice.setSize(w,h,false);
      stage.camera.aspect=w/h;stage.update(dt,showAim());
      gpuDevice.render(gpuCache.scene,stage.camera);pen.drawImage(gpuDevice.domElement,0,0);
    }
    function loop(now){
      if(game!==g)return;
      frame=requestAnimationFrame(loop);
      if(gpuFailed||!gpuCache?.scene){close();return;}
      const gap=lastTime===null?16:now-lastTime,dt=Math.min(.05,gap/1000);lastTime=now;
      readInput(now);
      // an armed focus shot slows time as the ball arrives
      const me=state.players[0],near=me.armed&&state.phase==='rally'&&me.plan&&state.ball?.hitter===1&&!state.ball.dead&&me.plan.t-state.clock<TT.slowFrom;
      slow+=((near?.5:1)-slow)*Math.min(1,dt*14);
      if(!paused)engine.update(dt*slow);
      events(now);hud(now);paint(dt);
      // a picture that can't keep up gets coarser
      if(!paused&&gap<250){cost+=(gap-cost)*.04;if(cost>21&&scale>.7){scale=Math.max(.7,scale*.86);cost=15;}}
    }
    g.step=(seconds=0)=>{if(keys.size||softKey)readInput(performance.now());for(let t=0;t<seconds-1e-9;t+=1/60){engine.update(1/60);stage.update(1/60,showAim());events(performance.now());}hud(performance.now());paint(0);};
    g.begin=()=>setPaused(false);
    g.close=()=>{
      cancelAnimationFrame(frame);removeEventListener('keydown',down,true);removeEventListener('keyup',up,true);removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hidden);
      stage.dispose();room.done();sound.stop();el.close?.();el.remove();game=null;
      draw();if(!('ontouchstart' in window))C.focus({preventScroll:true});
    };
    labels();el.showModal();q('.tt-go').focus();frame=requestAnimationFrame(loop);
    return true;
  }
  const close=()=>game?.close();
  return {open,close,active,step:s=>game?.step(s),begin:()=>game?.begin(),engine:()=>game?.engine,hidden:()=>!!game?.stage.hidden()};
})();
