/* Olde Highlander Explorer: table-tennis-game.js. Loaded after table-tennis.js; classic script sharing global scope. */
/* The table tennis match in the Lot 251 basement: drawing, sound, controls and the loop. The rules are in table-tennis.js.
   It draws the real room (gpuCache.scene, which the basement already trims to itself) with a camera of its own, and while it is open
   draw3D() does nothing, so the neighborhood costs nothing. Everything it adds hangs on one group, laid over the
   table: group x = game x, group y = game z (up), group -z = game y (away from the person).
   PROTOTYPE: the players are plain jointed figures. TableTennisGame.step(seconds) advances by hand (screenshots, tests). */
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
  // the middle joint of a two-part limb, bent toward `bias`
  function joint(a,b,upper,lower,bias){
    const d=sub(b,a),l=clamp(len(d),.05,upper+lower-.002),n=unit(d),along=(upper*upper+l*l-lower*lower)/(2*l);
    return add(add(a,n,along),unit(add(bias,n,-dot(n,bias))),Math.sqrt(Math.max(0,upper*upper-along*along)));
  }

  // ------------------------------------------------------------------ a player: pose (numbers only), then the meshes
  // In the player's own frame: u to their right, v ahead, z up. Loads are for a forehand; a backhand mirrors u about the body.
  const strokes={
    top:{load:[1.55,-.35,2.35],finish:[-.55,1.35,4.75],face:[.15,.9,-.35]},
    back:{load:[1.15,.15,4.35],finish:[.75,1.85,2.75],face:[0,.85,.5]},
    left:{load:[1.75,.1,3.3],finish:[-.75,1.6,3.5],face:[-.35,.9,.05]},
    right:{load:[.75,.05,3.2],finish:[1.75,1.55,3.5],face:[.45,.85,.05]}
  };
  const readyHand=[.5,1.15,3.3],readyShaft=[-.1,.8,.6];
  function pose(p,feet,engine,person){
    const {state}=engine,s=p.dir,clock=state.clock,toOwn=q=>[(q[0]-p.x)*s,(q[1]-p.y)*s,q[2]],toGame=q=>[p.x+q[0]*s,p.y+q[1]*s,q[2]];
    const st=p.stroke,age=st?clock-st.at:9,hitting=age<.42;
    const chosen=person?state.held&&{kind:state.held.kind,charge:state.held.charge}:p.intent,plan=p.plan;
    const serving=state.toss&&state.server===p.i,tossed=serving?(clock-state.toss.at)/engine.tossTime:0;
    let hand=readyHand,shaft=readyShaft,face=[0,1,0],twist=0,lean=[0,0],drop=0;
    const flip=(q,side)=>side>0?q:[-.15-q[0]*.72,q[1]+.25,q[2]];
    const meet=(c,side)=>{                               // the grip that puts the blade on the ball
      const f=unit([side*.86,.42,c[2]>3.2?.2:-.18]);return {palm:add(c,f,-.52),shaft:f};};
    if(hitting){
      const K=strokes[st.kind],c=meet(toOwn(st.contact),st.hand),size=.55+.45*st.power;
      const a=ease(age/.15),b=ease((age-.17)/.25),end=lerp(c.palm,flip(K.finish,st.hand),size);
      hand=lerp(lerp(c.palm,end,a),readyHand,b);shaft=unit(lerp(lerp(c.shaft,[-st.hand*.5,.75,.55],a*size),readyShaft,b));face=K.face;
      twist=st.hand*mix(mix(.1,.75*size,a),0,b);lean=[0,.25*(1-b)];drop=.12*(1-b);
    }else if(serving){
      const k=ease((tossed-.72)/.28)**1.3,K=strokes[state.toss.kind],[bx,by,bz]=engine.tossBall(),c=meet(toOwn([bx,by,bz]),1),w=ease(tossed/.5);
      hand=lerp(lerp(readyHand,K.load,w),c.palm,k);shaft=unit(lerp(lerp(readyShaft,[.85,-.1,.4],w),c.shaft,k));face=K.face;twist=mix(-.55*w,.1,k);
    }else if(plan&&(chosen||plan.t-clock<.4)){
      const left=plan.t-clock,K=strokes[chosen?.kind||'top'],load=flip(K.load,plan.hand),c=meet(toOwn([plan.x,plan.y,plan.z]),plan.hand);
      const w=chosen?ease(.35+chosen.charge):.3,k=chosen?clamp(1-left/.13)**1.7:0;
      hand=lerp(lerp(readyHand,load,w),c.palm,k);shaft=unit(lerp(lerp(readyShaft,[plan.hand*.85,-.15,.35],w),c.shaft,k));face=K.face;
      twist=plan.hand*mix(-.75*w,.1,k);drop=.15*w;lean=[0,.1*w];
    }
    const won=state.phase==='point'&&state.result?.winner===p.i?ease((1.5-Math.min(1.5,state.after))*3):0;
    if(won&&!hitting){hand=lerp(hand,[.6,.5,4.9],won);shaft=unit(lerp(shaft,[0,.2,1],won));}
    const speed=Math.hypot(p.vx,p.vy),breathe=speed<.5&&!hitting?.025*Math.sin(clock*4.5):0;
    const hipZ=2.5-drop-breathe-.03*Math.min(4,speed)+won*.18;
    // the body leans into the run and toward a ball that is far away
    let hip=[lean[0]*.5,-.18+lean[1]*.5,hipZ],chest=[lean[0]+p.vx*s*.025,.34+lean[1]+p.vy*s*.02-won*.25,hipZ+1.5];
    const shoulders=c=>[-1,1].map(k=>[c[0]+k*.6*Math.cos(twist),c[1]+k*.6*Math.sin(twist),c[2]]);
    let sh=shoulders(chest);const far=len(sub(hand,sh[1]))-1.98;
    if(far>0){const d=unit(sub(hand,sh[1])),m=Math.min(far,.95);chest=add(chest,[d[0]*m,d[1]*m,d[2]*m*.5]);hip=add(hip,[d[0]*m*.45,d[1]*m*.45,-m*.15]);sh=shoulders(chest);}
    const reach=sub(hand,sh[1]),l=len(reach);if(l>2.02)hand=add(sh[1],reach,2.02/l);
    let off=serving?lerp([-.35,1.05,3.2],[-.5,.9,4.6],ease(tossed*2)*(1-ease((tossed-.6)/.3))):state.phase==='serve'&&state.server===p.i?[-.35,1.05,3.18]:hitting?[-.95,.3,3.5]:[-.75,.95,3.35];
    if(won)off=lerp(off,[-.75,.5,3.3],won);
    const ol=len(sub(off,sh[0]));if(ol>1.95)off=add(sh[0],sub(off,sh[0]),1.95/ol);
    const hips=[-1,1].map(k=>[hip[0]+k*.3*Math.cos(twist*.5),hip[1]+k*.3*Math.sin(twist*.5),hip[2]]);
    const legs=[0,1].map(i=>{const k=i?1:-1;let f=toOwn([feet[i].x,feet[i].y,feet[i].z+.2]);
      const d=sub(f,hips[i]),q=len(d);if(q>2.86)f=add(hips[i],d,2.86/q);return [hips[i],joint(hips[i],f,1.44,1.44,[k*.35,1,0]),f];});
    const arms=[[sh[0],joint(sh[0],off,1,1,[-.5,-.45,-1]),off],[sh[1],joint(sh[1],hand,1,1,[.6,-.5,-1]),hand]];
    // the head follows the ball
    const head=add(chest,[0,.2,.95]),b=state.ball&&!state.ball.dead?[state.ball.x,state.ball.y,state.ball.z]:[0,0,3.4],g=unit(sub(toOwn(b),head));
    const look=unit([clamp(g[0],-.75,.75),Math.max(.35,g[1]),clamp(g[2],-.6,.5)]);
    const G=toGame,dir=q=>[q[0]*s,q[1]*s,q[2]];
    return {hip:G(hip),chest:G(chest),hips:hips.map(G),sh:sh.map(G),head:G(head),look:dir(look),legs:legs.map(a=>a.map(G)),arms:arms.map(a=>a.map(G)),
      shaft:dir(shaft),face:dir(face),across:dir([Math.cos(twist),Math.sin(twist),0])};
  }
  // Feet stay planted and step when the body has moved off them.
  function footwork(p,feet,dt,clock){
    for(const [i,f] of feet.entries()){
      const k=i?1:-1,tx=p.x+k*.82*p.dir+p.vx*.11,ty=p.y+(i?-.12:.12)*p.dir+p.vy*.11,far=Math.hypot(tx-f.x,ty-f.y),other=feet[1-i];
      if(f.at===null&&far>.34&&(other.at===null||clock-other.at>.11)){f.at=clock;f.from=[f.x,f.y];}
      if(f.at!==null){const u=clamp((clock-f.at)/.17),e=ease(u);f.x=mix(f.from[0],tx,e);f.y=mix(f.from[1],ty,e);f.z=.24*Math.sin(Math.PI*u)*Math.min(1,far+.4);if(u>=1){f.at=null;f.z=0;}}
    }
  }
  function makeFigure(T,group,material,look){
    const mats={},mat=c=>mats[c]??=material({color:c,transparent:!!look.fades}),meshes=[],M=new T.Matrix4(),vec=q=>new T.Vector3(q[0],q[2],-q[1]);
    const depth=look.fades?new T.MeshBasicMaterial({colorWrite:false,transparent:true}):null;      // drawn first, so a see-through body doesn't show its insides
    const mesh=(geo,c)=>{const m=new T.Mesh(geo,mat(c));m.matrixAutoUpdate=false;m.frustumCulled=false;group.add(m);meshes.push(m);
      if(depth){m.renderOrder=11;const d=new T.Mesh(geo,depth);d.renderOrder=10;d.frustumCulled=false;m.add(d);}return m;};
    const limb=(r0,r1,c)=>mesh(new T.CylinderGeometry(r1,r0,1,14),c),knob=(r,c)=>mesh(new T.SphereGeometry(r,16,12),c);
    // a mesh whose own y runs from a to b; x lies along `side`
    const span=(m,a,b,side=[1,0,0],sx=1,sz=1)=>{const y=sub(b,a),l=len(y)||.001,n=unit(y),x=unit(add(side,n,-dot(n,side))),z=cross(x,n),c=lerp(a,b,.5);
      M.makeBasis(vec(x).multiplyScalar(sx),vec(n).multiplyScalar(l),vec(z).multiplyScalar(sz));M.setPosition(vec(c));m.matrix.copy(M);};
    const at=(m,q,y=[0,0,1],x=[1,0,0],s=[1,1,1])=>{const n=unit(y),a=unit(add(x,n,-dot(n,x))),z=cross(a,n);M.makeBasis(vec(a).multiplyScalar(s[0]),vec(n).multiplyScalar(s[1]),vec(z).multiplyScalar(s[2]));M.setPosition(vec(q));m.matrix.copy(M);};
    const {shirt,shorts,skin,hair,shoe,rubber}=look;
    const torso=mesh(new T.CylinderGeometry(.62,.46,1,20),shirt),yoke=knob(1,shirt),pelvis=knob(1,shorts),neck=limb(.17,.16,skin),head=knob(1,skin),cap=mesh(new T.SphereGeometry(1,18,10,0,Math.PI*2,0,Math.PI*.56),hair),nose=knob(.07,skin);
    const legs=[0,1].map(()=>({thigh:limb(.25,.34,shorts),knee:knob(.215,skin),shin:limb(.13,.21,skin),sock:limb(.145,.15,'#f2f2ee'),shoe:knob(1,shoe)}));
    const arms=[0,1].map(()=>({cap:knob(.23,shirt),sleeve:limb(.19,.23,shirt),upper:limb(.14,.16,skin),elbow:knob(.14,skin),fore:limb(.095,.14,skin),hand:knob(.15,skin)}));
    const blade=mesh(new T.CylinderGeometry(.27,.27,.035,24),rubber),rim=mesh(new T.CylinderGeometry(.285,.285,.02,24),'#caa26a'),grip=limb(.055,.05,'#b98a55');
    return {mats,set(q){
      const up=unit(sub(q.chest,q.hip));
      span(torso,add(q.hip,up,.1),add(q.chest,up,.05),q.across,1,.62);at(yoke,add(q.chest,up,.05),up,q.across,[.63,.24,.38]);at(pelvis,q.hip,up,q.across,[.5,.36,.38]);
      span(neck,add(q.chest,up,.1),add(q.head,[0,0,-.15]));
      const side=unit(cross(q.look,[0,0,1]));at(head,q.head,[0,0,1],side,[.34,.43,.38]);
      at(cap,add(add(q.head,q.look,-.05),[0,0,.05]),unit(add([0,0,1],q.look,-.5)),side,[.375,.43,.42]);at(nose,add(add(q.head,q.look,.38),[0,0,-.03]));
      q.legs.forEach(([h,k,f],i)=>{const g=legs[i],low=lerp(h,k,.74);span(g.thigh,add(h,[0,0,.1]),low);at(g.knee,lerp(h,k,.97));span(g.shin,f,lerp(h,k,.75));span(g.sock,f,lerp(f,k,.28));
        at(g.shoe,add(f,[q.look[0]*.12,Math.sign(q.look[1])*.16,-.06]),[0,0,1],[1,0,0],[.17,.14,.44]);});
      q.arms.forEach(([a,e,h],i)=>{const g=arms[i],m=lerp(a,e,.55);at(g.cap,a);span(g.sleeve,m,a);span(g.upper,e,m);at(g.elbow,e);span(g.fore,h,e);at(g.hand,h);});
      const h=q.arms[1][2],c=add(h,q.shaft,.5);span(grip,add(h,q.shaft,-.14),add(h,q.shaft,.3));at(blade,c,unit(add(q.face,q.shaft,-dot(q.face,q.shaft))),q.shaft);at(rim,c,unit(add(q.face,q.shaft,-dot(q.face,q.shaft))),q.shaft);
    },dispose(){for(const m of meshes)m.geometry.dispose();for(const m of Object.values(mats))m.dispose();depth?.dispose();}};
  }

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

    const figures=[makeFigure(T,group,room.material,{shirt:'#2f7f6b',shorts:'#22303c',skin:'#c68f6a',hair:'#3b2a20',shoe:'#eef0ee',rubber:'#b5352f',fades:true}),
      makeFigure(T,group,room.material,{shirt:'#d1603f',shorts:'#2b2d31',skin:'#9a6a4c',hair:'#231a16',shoe:'#e8e4da',rubber:'#24242a'})];
    const feet=engine.state.players.map(p=>[-1,1].map(k=>({x:p.x+k*.82*p.dir,y:p.y,z:0,at:null,from:null})));
    const camera=new T.PerspectiveCamera(42,1,4.2,120),eye=[0,-14.4,7.25],aimAt=[0,.6,2.6];group.add(camera);
    let shakeAt=-9,shakeX=0,fadeNow=1,last=0;

    function shakeNet(now){
      const k=(now-shakeAt)*1,amp=k<.9?.16*Math.exp(-k*5)*Math.sin(k*34):0;
      for(const [m,src,lift] of [[net,rest,1],[tape,tapeRest,1]]){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++){const x=src[i*3],near=Math.exp(-((x-shakeX)**2)/2.2)*(1-(x/3)**2);a.array[i*3+2]=src[i*3+2]+amp*near*lift;}a.needsUpdate=true;}
    }
    function event(e){
      if(e.type==='table'){const m=marks[mark++%3];m.position.copy(v3(e.x,e.y,h+.012));m.born=e.at;}
      if(e.type==='net'||e.type==='cord'){shakeAt=e.at;shakeX=e.x;}
      if(e.type==='hit')trail.length=0;
    }
    function update(dt,showAim){
      const {state}=engine,now=state.clock,b=state.ball;
      state.players.forEach((p,i)=>{footwork(p,feet[i],now-last,now);figures[i].set(pose(p,feet[i],engine,i===0));blobs[i].position.copy(v3(p.x,p.y+.1*p.dir,.11+i*.002));});last=now;
      // camera: behind the person and above, drifting with them but less, so the table stays readable
      // (the near plane leaves out the booth and its pendants, which stand between the camera and the person in one design)
      const me=state.players[0],k=1-Math.exp(-dt*3.2),want=[me.x*(camera.aspect<.8?.6:.42),-14.4,7.25];
      for(let i=0;i<3;i++)eye[i]+=(want[i]-eye[i])*k;
      const look=[(b&&!b.dead?clamp(b.x,-4,4)*.16:0)+me.x*.16,0,2.75];for(let i=0;i<3;i++)aimAt[i]+=(look[i]-aimAt[i])*k;
      camera.position.copy(v3(...eye));camera.fov=Math.min(88,2*Math.atan(Math.max(.385,.6/camera.aspect))*180/Math.PI);camera.updateProjectionMatrix();
      group.updateMatrixWorld(true);camera.lookAt(group.localToWorld(v3(...aimAt)));
      // the ball
      const at=b?[b.x,b.y,b.z]:engine.tossBall();
      ball.visible=aura.visible=ballShadow.visible=!!at;
      if(at){
        const kind=b?b.kind:state.toss?.kind,color=kind?spins[kind].color:'#ffffff',power=b?.5+.5*b.strength:state.toss?.35+.5*state.toss.charge:0,dead=b?.dead?.25:1;
        ball.position.copy(v3(...at));aura.position.copy(ball.position);aura.material.color.set(color);aura.material.opacity=(b?.85:state.toss?.6:0)*dead;aura.scale.setScalar(.42+.34*power);
        const over=Math.abs(at[0])<hw&&Math.abs(at[1])<hl&&at[2]>h,base=over?h+.01:.115,up=at[2]-base,w=.26+up*.09;
        ballShadow.position.copy(v3(at[0],at[1],base));ballShadow.scale.set(w,1,w);ballShadow.material.opacity=.75/(1+up*.35);
        if(b){if(trail[0]?.[3]!==now)trail.unshift([...at,now]);while(trail.length>TRAIL||trail.length&&now-trail[trail.length-1][3]>.2)trail.pop();}else trail.length=0;
        const pos=ribbon.attributes.position.array,col=ribbon.attributes.color.array,c=new T.Color(color),cam=eye;
        for(let i=0;i<TRAIL;i++){
          const q=trail[Math.min(i,trail.length-1)]||at,n=trail[Math.min(i+1,trail.length-1)]||at,d=sub(q,n),side=len(d)>1e-4?unit(cross(d,sub(cam,q))):[0,0,0],f=i<trail.length?1-(now-q[3])/.2:0,w=.085*f*(.6+.6*power);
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
      shakeNet(now);
      // the person turns see-through when the ball would be behind them
      let hide=false;
      if(at&&at[1]>me.y-.3){const f=(me.y-eye[1])/(at[1]-eye[1]),x=mix(eye[0],at[0],f),z=mix(eye[2],at[2],f);hide=f>0&&Math.abs(x-me.x)<.95&&z<5.5;}
      fadeNow+=((hide?.38:1)-fadeNow)*(1-Math.exp(-dt*9));for(const m of Object.values(figures[0].mats))m.opacity=fadeNow;
    }
    return {group,camera,update,event,dispose(){scene.remove(group);for(const f of figures)f.dispose();for(const o of extras)o.dispose();}};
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
      if(e.type==='hit'){knock(880+e.power*260,(.22+.3*e.power)*far,.07,1.1,pan);knock(330,(.1+.25*e.power)*far,.06,.2,pan);if(e.matched&&e.by===0)knock(1760,.07,.16,0,pan,1.02);}
      else if(e.type==='table')knock(1500,clamp(e.speed/14)*.34*far,.05,.6,pan,.94);
      else if(e.type==='net'||e.type==='cord')knock(190,.16,.1,1.6,pan);
      else if(e.type==='floor')knock(1050,clamp(e.speed/14)*.16,.045,.5,pan);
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
.tt-rally{position:absolute;top:calc(68px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);font-size:14px;opacity:.9;text-shadow:0 1px 4px #000}
.tt-top{z-index:2;position:absolute;top:calc(12px + env(safe-area-inset-top));right:12px;display:flex;gap:6px}.tt-top button,.tt-card button{margin:0;min-height:40px;padding:6px 13px;border:0;border-radius:10px;background:rgba(12,16,18,.72)}
.tt-call{position:absolute;top:24%;left:50%;transform:translateX(-50%);font-size:26px;font-weight:800;text-align:center;text-shadow:0 2px 10px #000;white-space:nowrap}.tt-call small{display:block;color:#fff;font-size:15px;font-weight:600;opacity:.9}
.tt-grade{position:absolute;bottom:128px;left:50%;transform:translateX(-50%);font-size:18px;font-weight:800;text-shadow:0 1px 6px #000}
.tt-bar{position:absolute;bottom:calc(18px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:flex-end}
.tt-spin{--c:#fff;position:relative;width:86px;height:50px;padding:0;border:2px solid var(--c);border-radius:12px;background:rgba(12,16,18,.72);overflow:hidden;text-align:center;font-size:12.5px!important}
.tt-spin i{position:absolute;left:0;bottom:0;height:100%;width:100%;transform:scaleX(0);transform-origin:left;background:var(--c);opacity:.55}.tt-spin span,.tt-spin kbd{position:relative;display:block;font:inherit}.tt-spin kbd{font-size:15px;font-weight:800}
.tt-spin.in{box-shadow:0 0 0 3px #fff,0 0 20px 4px var(--c)}.tt-spin.held{background:color-mix(in srgb,var(--c) 35%,#101416)}
.tt-card{position:absolute;inset:0;display:grid;place-items:center;background:rgba(8,10,12,.55)}.tt-card>div{width:min(560px,92vw);max-height:92vh;overflow:auto;padding:22px;border-radius:16px;background:#14191c;font-weight:500}.tt-card h2{margin:0 0 8px;font:800 22px/1.2 system-ui,sans-serif;color:#fff}.tt-card p{margin:0 0 10px}.tt-card ul{margin:0 0 14px;padding-left:20px}.tt-card li{margin:3px 0}
.tt-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}.tt-card button{background:#2a3338}#ttDialog .tt-card button[aria-pressed=true]{background:#e9efe9;color:#14191c}#ttDialog .tt-card .tt-go{background:#37c871;color:#08130c;font-weight:800;padding:8px 20px}
.tt-dot{display:inline-block;width:.75em;height:.75em;border-radius:50%;margin-right:.35em}.tt-stick{position:absolute;left:0;bottom:0;width:50%;height:62%;display:none}.tt-stick i{position:absolute;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid rgba(255,255,255,.45)}.tt-stick i::after{content:"";position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;background:rgba(255,255,255,.5);transform:translate(var(--x,0),var(--y,0))}
#ttDialog.touch .tt-stick{display:block}#ttDialog.touch .tt-bar{left:auto;right:14px;transform:none;display:grid;grid-template:"a i b" 58px "j a2 l" 58px "c k d" 58px/58px 58px 58px;gap:5px}#ttDialog.touch .tt-spin{width:58px;height:58px;border-radius:50%;font-size:10px!important}#ttDialog.touch .tt-spin kbd{display:none}#ttDialog.touch .tt-spin span{line-height:54px}
#ttDialog.touch [data-spin=back]{grid-area:i}#ttDialog.touch [data-spin=left]{grid-area:j}#ttDialog.touch [data-spin=right]{grid-area:l}#ttDialog.touch [data-spin=top]{grid-area:k}#ttDialog.touch .tt-grade{bottom:230px}
@media(max-width:620px){.tt-score{top:calc(60px + env(safe-area-inset-top))}.tt-rally{top:calc(108px + env(safe-area-inset-top))}.tt-score span{font-size:12px}.tt-score b{font-size:22px}.tt-top button{padding:6px 9px;font-size:13px}.tt-call{white-space:normal;width:90vw;font-size:22px}}`;

  function open(){
    if(game)return true;
    const usable=typeof THREE!=='undefined'&&typeof gpuCache!=='undefined'&&gpuCache?.scene&&gpuDevice&&!gpuFailed&&$('graphics').value!=='classic';
    const room=usable?BasementDesign.matchRoom():null;
    if(!room)return false;
    if(document.pointerLockElement)document.exitPointerLock();
    clearWalkInput();
    const level=TT.levels[store.get('level','normal')]?store.get('level','normal'):'normal',engine=TT.match(Math.random,{level}),{state,input}=engine;
    if(!document.getElementById('ttStyle'))document.head.appendChild(Object.assign(document.createElement('style'),{id:'ttStyle',textContent:css}));
    const el=document.createElement('dialog');el.id='ttDialog';el.setAttribute('aria-label','Table tennis');
    const spinButton=(k,key)=>`<button type="button" class="tt-spin" data-spin="${k}" style="--c:${spins[k].color}" tabindex="-1"><i></i><kbd>${key}</kbd><span>${spins[k].label.replace(' spin','')}</span></button>`;
    el.innerHTML=`<canvas aria-hidden="true"></canvas><div class="tt-score" role="status"><span>You</span><b>0</b><b>0</b><span>Opponent</span></div><div class="tt-rally"></div><div class="tt-call" role="status"></div><div class="tt-grade"></div>
<div class="tt-stick"><i hidden></i></div><div class="tt-bar">${spinButton('left','J')}${spinButton('top','K')}${spinButton('right','L')}${spinButton('back','I')}</div>
<div class="tt-top"><button type="button" data-do="sound"></button><button type="button" data-do="pause">Pause</button><button type="button" data-do="exit">Leave</button></div>
<div class="tt-card"><div><h2>Table tennis</h2><p>Hold a spin as the ball comes, steer where it lands, and the swing meets the ball by itself.</p>
<ul><li><b>Move and aim:</b> WASD or arrows, or the left stick. Before you pick a spin it moves you; while you hold one it aims.</li>
<li><b>Hold longer</b> for more pace and spin, but your feet slow down. Get to the ball first if it’s wide.</li>
<li><b>Match the color:</b> answering a spin with the same one (<span class="tt-dot" style="background:${spins.left.color}"></span>J <span class="tt-dot" style="background:${spins.top.color}"></span>K <span class="tt-dot" style="background:${spins.right.color}"></span>L <span class="tt-dot" style="background:${spins.back.color}"></span>I) gives a stronger, safer shot.</li>
<li><b>Don’t aim too wide:</b> the marker turns orange near the edge and red past it.</li><li><b>Controller:</b> X, A, B and Y are the same four spins.</li></ul>
<div class="tt-row" role="group" aria-label="Opponent level">${Object.entries(TT.levels).map(([k,v])=>`<button type="button" data-level="${k}">${v.label}</button>`).join('')}</div>
<div class="tt-row"><button type="button" class="tt-go" data-do="play">Play</button><button type="button" data-do="aim"></button><button type="button" data-do="new" hidden>New game</button></div></div></div>`;
    document.body.appendChild(el);
    const q=s=>el.querySelector(s),canvas=q('canvas'),pen=canvas.getContext('2d',{alpha:false}),card=q('.tt-card'),spinEls=Object.fromEntries(TT.kinds.map(k=>[k,q('[data-spin='+k+']')]));
    const stage=makeStage(THREE,gpuCache.scene,room,engine),keys=new Set();
    let paused=true,frame=0,lastTime=null,stick=[0,0],stickId=null,stickFrom=null,gradeUntil=0,callUntil=0,padSeen=[],padLive=false,cost=12,scale=Math.min(devicePixelRatio||1,$('graphics').value==='high'?2:1.5),rumbleAt=0;
    const g=game={engine,stage,el};

    const showAim=()=>store.get('aim','on')!=='off';
    function labels(){q('[data-do=sound]').textContent=store.get('sound','on')==='off'?'Sound off':'Sound on';q('[data-do=aim]').textContent='Aim marker: '+(showAim()?'on':'off');
      for(const b of el.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',String(b.dataset.level===state.level));}
    function setPaused(on){paused=on;card.hidden=!on;lastTime=null;if(on){letGo();q('.tt-go').textContent=state.clock>0?'Resume':'Play';q('[data-do=new]').hidden=state.clock===0;}else sound.start();}
    function letGo(){keys.clear();engine.dropHeld();stick=[0,0];input.x=input.y=0;padSeen=[];}
    function press(kind){if(paused)return;if(state.phase==='done'){engine.newGame();call('');return;}engine.pressSpin(kind);}
    function call(text,small='',seconds=1.4){const c=q('.tt-call');c.textContent=text;if(small)c.append(Object.assign(document.createElement('small'),{textContent:small}));callUntil=seconds===Infinity?Infinity:performance.now()+seconds*1000;}

    // keys go to the game alone, never to the walk controls behind it
    const moves={w:[0,1],arrowup:[0,1],s:[0,-1],arrowdown:[0,-1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]};
    const down=e=>{const k=e.key.toLowerCase();
      if(k==='escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)setPaused(!paused);return;}
      e.stopImmediatePropagation();if(e.ctrlKey||e.metaKey||e.altKey)return;
      if(paused){if(k==='p')setPaused(false);return;}
      if(k==='p'){setPaused(true);return;}
      if(moves[k]){e.preventDefault();keys.add(k);}else if(keyKind[k]){e.preventDefault();if(!e.repeat)press(keyKind[k]);}};
    const up=e=>{const k=e.key.toLowerCase();e.stopImmediatePropagation();keys.delete(k);if(keyKind[k])engine.releaseSpin(keyKind[k]);};
    const blur=()=>{if(!paused)setPaused(true);},hidden=()=>{if(document.hidden)blur();};
    addEventListener('keydown',down,true);addEventListener('keyup',up,true);addEventListener('blur',blur);document.addEventListener('visibilitychange',hidden);
    el.addEventListener('cancel',e=>e.preventDefault());
    el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.level){engine.setLevel(b.dataset.level);store.set('level',b.dataset.level);labels();}
      const d=b.dataset.do;if(d==='play')setPaused(false);else if(d==='pause')setPaused(true);else if(d==='exit')close();else if(d==='new'){engine.newGame();call('');setPaused(false);}
      else if(d==='sound'){store.set('sound',store.get('sound','on')==='off'?'on':'off');labels();}else if(d==='aim'){store.set('aim',showAim()?'off':'on');labels();}});
    // touch: a stick that appears under the left thumb, and the four spins under the right
    for(const [k,b] of Object.entries(spinEls)){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);});for(const t of ['pointerup','pointercancel'])b.addEventListener(t,()=>engine.releaseSpin(k));}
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
        const start=!!pad.buttons[9]?.pressed;if(start&&!padSeen[9])setPaused(!paused);padSeen[9]=start;
        // the closer to the edge the aim is, the harder it shakes
        const a=state.toss&&state.server===0?state.toss.aim[0]:state.held?state.aim.x:0,edge=clamp((Math.abs(a)-TT.aimWarn+.3)/.75);
        if(edge>0&&!paused&&now-rumbleAt>70){rumbleAt=now;pad.vibrationActuator?.playEffect?.('dual-rumble',{duration:90,strongMagnitude:edge*.5,weakMagnitude:edge*.9})?.catch?.(()=>{});}
      }
      input.x=x;input.y=y;
    }
    function events(now){
      for(const e of state.events.splice(0)){
        sound.play(e);stage.event(e);
        if(e.type==='hit'&&e.by===0&&e.grade){q('.tt-grade').textContent=e.grade;q('.tt-grade').style.color=e.grade==='Countered'?spins[e.kind].color:e.grade==='Full power'?'#fff':'#ffb9a8';gradeUntil=now+750;}
        if(e.type==='whiff'&&e.by===0){q('.tt-grade').textContent=e.late?'Hold a spin to swing':'Out of reach';q('.tt-grade').style.color='#ffb9a8';gradeUntil=now+1100;}
        if(e.type==='point'&&!e.game)call(e.winner===0?'Your point':'Opponent’s point',e.reason+(e.rally>5?' · '+e.rally+' hits':''));
        if(e.type==='let')call('Let','The serve clipped the net. Serve again.');
        if(e.type==='done')call(e.winner===0?'You win '+state.score.join('–'):'Opponent wins '+[...state.score].reverse().join('–'),'Longest rally '+state.longest+' hits · press any spin for another game',Infinity);
      }
    }
    let hudKey='';
    function hud(now){
      const server=state.phase==='serve'&&state.server===0&&!state.toss;
      const key=[...state.score,state.server,state.rally,state.phase].join();
      if(key!==hudKey){hudKey=key;const [a,sa,sb,b]=q('.tt-score').children;sa.textContent=state.score[0];sb.textContent=state.score[1];a.classList.toggle('on',state.server===0);b.classList.toggle('on',state.server===1);q('.tt-rally').textContent=state.rally>3?state.rally+' hits':'';}
      if(server&&now>callUntil)call('Your serve','Hold a spin, aim, and it hits at the top of the toss',.3);
      if(now>callUntil)q('.tt-call').textContent='';
      if(now>gradeUntil)q('.tt-grade').textContent='';
      const inKind=state.phase==='rally'&&state.ball&&!state.ball.dead&&state.ball.hitter===1?state.ball.kind:null,held=state.toss&&state.server===0?state.toss:state.held;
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
      if(!paused)engine.update(dt);
      events(now);hud(now);paint(dt);
      // a picture that can't keep up gets coarser
      if(!paused&&gap<250){cost+=(gap-cost)*.04;if(cost>21&&scale>.7){scale=Math.max(.7,scale*.86);cost=15;}}
    }
    g.step=(seconds=0)=>{if(keys.size)readInput(performance.now());for(let t=0;t<seconds-1e-9;t+=1/60){engine.update(1/60);stage.update(1/60,showAim());events(performance.now());}hud(performance.now());paint(0);};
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
  return {open,close,active,step:s=>game?.step(s),begin:()=>game?.begin(),engine:()=>game?.engine};
})();
