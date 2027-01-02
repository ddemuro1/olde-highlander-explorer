/* Olde Highlander Explorer: table-tennis-figure.js. Loaded before table-tennis-game.js; classic script sharing global scope. */
/* The table tennis players. Three parts:
   pose()      numbers only: where every joint is, from the engine's state (no effect on play)
   footwork()  feet that stay planted and step, cross over, hop (the split step) and lunge
   make()      one smooth skinned body per player: every part is a distance function (capsules and ellipsoids blended together),
               turned into a mesh once when the match opens, and bent by 16 bones that follow the joints
   Game space: x to the person's right, y away from the person, z up, feet. A player's own frame: u right, v ahead, z up.
   Look at tools/table-tennis-frames.js after changing any of it. */
'use strict';
const TableTennisFigure=(()=>{
  const TT=TableTennis,{clamp,mix}=TT,ease=v=>{v=clamp(v);return v*v*(3-2*v);},out=v=>1-(1-clamp(v))**2.2,bump=v=>Math.sin(Math.PI*clamp(v));
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),len=a=>Math.hypot(a[0],a[1],a[2]);
  const unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];},lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const flat=(a,n)=>unit(add(a,n,-dot(a,n)));             // a, less its part along n
  const ARM=1,LEG=1.44,TORSO=1.5;
  // the middle joint of a two-part limb, bent toward `bias`
  function joint(a,b,part,bias){
    const d=sub(b,a),l=clamp(len(d),.05,2*part-.006),n=unit(d);
    return add(add(a,n,l/2),flat(bias,n),Math.sqrt(Math.max(0,part*part-l*l/4)));
  }

  // ------------------------------------------------------------------ strokes, for a forehand; a backhand mirrors u about the body
  // load: the hand before the swing; under: a point it passes on the way in; finish: after the hit; turn: how far the body coils
  const strokes={
    top:{load:[1.5,-.5,2.1],under:[1.45,.25,2.2],finish:[-.42,1.5,4.3],shaft:[-.7,.55,.35],face:[.12,.9,-.35],turn:.95,rise:.2},
    back:{load:[1.05,.1,4.6],under:[1.2,.5,4.1],finish:[.7,1.8,2.7],shaft:[.5,.85,-.1],face:[0,.85,.5],turn:.6,rise:-.1},
    left:{load:[1.75,-.1,3.35],under:[1.6,.5,3.1],finish:[-.75,1.5,3.55],shaft:[-.9,.4,.1],face:[-.35,.9,.05],turn:.85,rise:0},
    right:{load:[.7,-.1,3.2],under:[.8,.5,3],finish:[1.85,1.45,3.6],shaft:[.9,.45,.1],face:[.45,.85,.05],turn:.55,rise:0},
    smash:{load:[1,-.75,5.5],under:[1,-.1,6],finish:[-.55,1.3,2.3],shaft:[-.3,.5,-.85],face:[.05,.9,-.45],turn:1.15,rise:-.25},
    soft:{load:[.85,.5,3.4],under:[.9,.8,3.2],finish:[.6,1.75,3.3],shaft:[.3,.9,.2],face:[0,.9,.4],turn:.25,rise:0}
  };
  const readyHand=[.48,1.2,3.25],readyShaft=[-.12,.8,.6],readyOff=[-.62,1.08,3.3];
  const flip=(q,side)=>side>0?q:[-.15-q[0]*.72,q[1]+.3,q[2]];

  const newFeet=p=>[-1,1].map(k=>({x:p.x+k*.85*p.dir,y:p.y,z:0,at:null,from:null,pitch:0,turn:0}));
  // Feet stay planted and step when the body has moved off them; fast runs cross over, a lunge throws the near foot out.
  function footwork(p,feet,dt,clock,state){
    const L=p.lunge,flying=L&&clock<L.t+.02,low=L&&clock<L.t+TT.lungeUp*.6,speed=Math.hypot(p.vx,p.vy),run=low?0:clamp((speed-2.6)/2.4);
    const b=state?.ball,split=b&&!b.dead&&b.hitter!==p.i&&state.phase==='rally'?bump((clock-b.at+.05)/.24):0;
    for(const [i,f] of feet.entries()){
      const k=i?1:-1,lead=low&&L.side===k;
      let tx=p.x+k*mix(.85,.5,run)*p.dir+p.vx*mix(.13,.2,run),ty=p.y+(i?-.14:.14)*p.dir+p.vy*mix(.13,.2,run),quick=mix(.17,.13,run);
      if(low){tx=p.x+k*(lead?1.55:-.0)*p.dir+(lead?0:-L.side*1.15*p.dir);ty=p.y+(lead?.55:-.35)*p.dir;quick=flying?.16:.2;}
      const far=Math.hypot(tx-f.x,ty-f.y),other=feet[1-i];
      if(f.at===null&&far>(low?.25:mix(.3,.42,run))&&(other.at===null||clock-other.at>(run>.5?.075:.11)||lead&&flying)){f.at=clock;f.from=[f.x,f.y];f.quick=quick;f.size=Math.min(1,far);}
      if(f.at!==null){
        const u=clamp((clock-f.at)/f.quick),e=ease(u);f.x=mix(f.from[0],tx,e);f.y=mix(f.from[1],ty,e);
        f.z=(.1+.2*f.size)*bump(u);f.pitch=.55*f.size*Math.sin(Math.PI*2*u)*-1;if(u>=1){f.at=null;f.z=f.pitch=0;}
      }else f.z=.11*split;
      const aim=run>.3?clamp(p.vx*p.dir*.18,-.9,.9)*run:0;f.turn+=((low?(lead?L.side*.7:-L.side*.1):aim+k*.28)-f.turn)*(1-Math.exp(-dt*14));
    }
  }

  // Everything a figure needs for one frame, in game space.
  function pose(p,feet,engine,person,mem){
    const {state}=engine,s=p.dir,clock=state.clock,toOwn=q=>[(q[0]-p.x)*s,(q[1]-p.y)*s,q[2]],G=q=>[p.x+q[0]*s,p.y+q[1]*s,q[2]],D=q=>[q[0]*s,q[1]*s,q[2]];
    const st=p.stroke,age=st?clock-st.at:9,hitting=age<.57,plan=p.plan,ball=state.ball;
    const chosen=person?state.held&&{kind:state.held.kind,charge:state.held.charge}:p.intent,soft=person?engine.input.soft:p.intent?.soft;
    const serving=state.toss&&state.server===p.i,tossed=serving?(clock-state.toss.at)/engine.tossTime:0;
    let hand=readyHand,shaft=readyShaft,face=[0,1,0],hips=0,chestTurn=0,drop=0,shift=0,ahead=0,off=readyOff,headDown=0,lookUp=0,tilt=0;
    const meet=(c,side)=>{const f=unit([side*.86,.42,c[2]>3.2?.2:-.18]);return {palm:add(c,f,-.52),shaft:f};};   // the grip that puts the blade on the ball
    const swing=(a,b,c,k)=>lerp(lerp(a,b,k),lerp(b,c,k),k);
    const low=p.lunge?ease((clock-p.lunge.at)/Math.max(.05,p.lunge.t-p.lunge.at))*(1-ease((clock-p.lunge.t-.18)/(TT.lungeUp-.18))):0,side=p.lunge?.side||1;
    if(hitting){
      const K=strokes[st.smash?'smash':st.soft?'soft':st.kind],c=meet(toOwn(st.contact),st.hand),size=st.lunge?.55:(st.soft?.45:.5)+.5*Math.min(1,st.power),h=st.hand;
      const a=ease(age/.26)*.35+out(age/.24)*.65,b=ease((age-.27)/.3),end=st.lunge?add(c.palm,[-h*.55,.45,.35]):lerp(c.palm,flip(K.finish,h),size),via=add(lerp(c.palm,end,.5),[0,.35*size,0]);
      hand=lerp(swing(c.palm,via,end,a),readyHand,b);shaft=unit(lerp(lerp(c.shaft,[K.shaft[0]*h,K.shaft[1],K.shaft[2]],ease(age/.15)*size),readyShaft,b));face=K.face;
      const t=K.turn*size;hips=h*mix(mix(.3,.55,a)*t,0,b);chestTurn=h*mix(mix(.12,.85,a)*t,0,b);
      shift=-h*.2*size*(1-b)*a;ahead=(.12+.3*size*a)*(1-b);drop=(.2-K.rise*a)*(1-b);tilt=-h*.12*size*a*(1-b);
      off=lerp(lerp([-.7,.75,3.6],[-1.15,-.15,3.45],a*size),readyOff,b);
    }else if(serving){
      const k=ease((tossed-.74)/.26)**1.3,K=strokes[state.toss.kind],c=meet(toOwn(engine.tossBall()),1),w=ease(tossed/.5);
      hand=lerp(lerp(readyHand,K.load,w),c.palm,k);shaft=unit(lerp(lerp(readyShaft,[.85,-.1,.4],w),c.shaft,k));face=K.face;
      chestTurn=mix(-.6*w,.12,k);hips=mix(-.35*w,.2,k);drop=.28*w*(1-k*.6);shift=.1*w*(1-k);
      off=lerp([-.35,1.05,3.2],lerp([-.5,.95,4.75],[-.95,.3,3.5],ease((tossed-.45)/.35)),ease(tossed*2.2));lookUp=.5*bump(tossed);
    }else if(plan&&(chosen||plan.t-clock<.4)){
      const left=plan.t-clock,h=plan.hand,K=strokes[chosen&&plan.z>TT.smashZ?'smash':chosen&&soft?'soft':chosen?.kind||'top'],load=flip(K.load,h),c=meet(toOwn([plan.x,plan.y,plan.z]),h);
      const w=chosen?ease(.3+chosen.charge*.9):.3,S=.16,k=chosen?clamp(1-left/S)**1.5:0,kh=chosen?ease(1-(left-.03)/(S+.04)):0,ks=chosen?clamp(1-left/S)**2.3:0;
      const from=lerp(readyHand,load,w);hand=swing(from,lerp(lerp(from,c.palm,.5),flip(K.under,h),w*.8),c.palm,k);
      shaft=unit(lerp(lerp(readyShaft,[h*.8,-.45,.3],w),c.shaft,ks));face=K.face;                       // the wrist lags behind the arm
      const t=K.turn*w;chestTurn=h*mix(-.95*t,.12*t,k);hips=h*mix(-.55*t,.3*t,kh);drop=mix(.12,.34,w)*(1-.4*kh);shift=h*mix(.22*w,-.05,kh);ahead=mix(-.05*w,.12,kh);tilt=h*.1*w*(1-kh);
      off=lerp(readyOff,h>0?[-.25,1.35,3.75]:[-.95,.55,3.4],w);                                       // the free arm points at the ball, then pulls round
    }
    if(mem){                                              // no snapping when a plan or a shot changes
      const dt=clamp(clock-(mem.at??clock),0,.1),f=dt?1-Math.exp(-dt*(hitting||serving?60:26)):1,near=plan&&plan.t-clock<.09;mem.at=clock;
      if(mem.hand&&!near&&!(hitting&&age<.03)){hand=lerp(mem.hand,hand,f);shaft=unit(lerp(mem.shaft,shaft,f));}
      const slow=mem.hand?1-Math.exp(-dt*22):1;for(const [n,v] of [['hips',hips],['chestTurn',chestTurn],['drop',drop],['shift',shift],['ahead',ahead],['tilt',tilt]])mem[n]=mix(mem[n]??v,v,slow);
      mem.off=mem.off?lerp(mem.off,off,1-Math.exp(-dt*18)):off;
      mem.hand=hand;mem.shaft=shaft;({hips,chestTurn,drop,shift,ahead,tilt,off}=mem);
    }
    const speed=Math.hypot(p.vx,p.vy),run=clamp(speed/4),ru=p.vx*s,rv=p.vy*s;
    const wait=!hitting&&!serving&&state.phase==='rally'&&ball&&!ball.dead,toMe=wait&&ball.hitter!==p.i;
    const split=toMe?bump((clock-ball.at+.05)/.24)*.13-.1*bump((clock-ball.at-.19)/.22):0,bounce=wait&&!toMe?.03*Math.sin(clock*13):.018*Math.sin(clock*3.2);
    let hipZ=2.5-drop+split+bounce-.05*run+.05*run*Math.abs(Math.sin(clock*15))-low*.72;

    // ---- between points: how they take it
    let wipe=0;
    if((state.phase==='point'||state.phase==='done')&&state.result&&state.result.winner!==null&&!hitting){
      const since=(state.winner===null?1.5:2.4)-state.after,w=ease((since-.25)/.3)*(state.winner===null?ease((state.after-.02)/.28):1),won=state.result.winner===p.i,big=state.winner!==null||state.rally>9,n=(state.score[0]*3+state.score[1]+p.i)%3,pump=bump(((since-.45)%.5)/.34)*(since>.45&&since<1.5?1:0);
      let H,O,Sh,z=0;
      if(won){
        if(big||n===1){H=[.75,.35,5.9];O=[-.85,.35,5.7];Sh=[0,.1,1];z=.34+.1*Math.abs(Math.sin(since*9));lookUp=w*.5;ahead=mix(ahead,-.12,w);}            // both arms up
        else if(n===0){H=[.55,1,3.2+.55*pump];O=[-.5,.95,3.1];Sh=[0,.5,.85];z=.1-.14*pump;drop+=.05;}                                                    // a fist pump, racket in hand
        else{H=[.95,.25,2.75];O=[-.6,.95,3.5+.7*pump];Sh=[.3,.8,-.3];z=.24-.12*pump;}                                                                    // the free fist
      }else if(n===0){H=[.85,.1,2.55];O=[-.85,.1,2.55];Sh=[.1,.7,-.7];z=.34;headDown=.9*w;ahead+=.12*w;}                                                  // head down, arms hanging
      else if(n===1){H=[.72,.02,3.35];O=[-.72,.02,3.35];Sh=[.2,.75,-.6];z=.38;headDown=.45*w;}                                                           // hands on hips
      else{H=[.9,.1,2.6];O=[-.1,.45,5.55];Sh=[.1,.7,-.7];z=.36;lookUp=.8*w;}                                                                             // a hand to the head
      hand=lerp(hand,H,w);off=lerp(off,O,w);shaft=unit(lerp(shaft,Sh,w));hipZ+=z*w;
    }else if(state.phase==='serve'&&!state.toss){
      const since=clock-(state.servedAt??clock);
      if(state.server===p.i)off=lerp([-.35,1.05,3.18],off,clamp(1-since*6));
      if(state.tired>7&&state.server!==p.i){wipe=ease((since-.05)/.25)*(1-ease((since-.72)/.22));off=lerp(off,[.12+.16*Math.sin(since*11),.52,5.35],wipe);headDown=.3*wipe;hipZ+=.25*wipe;}   // a towel after a long one
    }

    // ---- the body
    const lu=ru*.05+shift*.5+low*side*.95,lv=.5+ahead*.9+rv*.03+low*.35;
    let hip=[shift+low*side*.15,-.28+ahead*.35-low*.05,hipZ],spine=unit([lu+tilt,lv*(hipZ>2.66?.45:1),1.42]),chest=add(hip,spine,TORSO);
    const aside=t=>[Math.cos(t),Math.sin(t),0],sit=t=>flat(aside(t),spine);
    const shoulders=()=>{const a=sit(chestTurn);return [-1,1].map(k=>add(chest,a,k*.58));};
    let sh=shoulders();const need=len(sub(hand,sh[1]))-1.97;
    if(need>0){                                           // out of arm's length: the body goes with it
      const d=unit(sub(hand,sh[1])),m=Math.min(need,1.1);hip=add(hip,[d[0]*m*.5,d[1]*m*.5,-m*.18]);spine=unit(add(spine,[d[0]*m*.42,d[1]*m*.42,d[2]*m*.1]));chest=add(hip,spine,TORSO);sh=shoulders();
    }
    const keep=(from,to,l)=>{const d=sub(to,from),q=len(d);return q>l?add(from,d,l/q):to;};
    hand=keep(sh[1],hand,1.985);off=keep(sh[0],off,1.96);
    if(low>.02)off=keep(sh[0],lerp(off,[-side*1.5,-.35,3.1],low*.8),1.94);
    const ha=sit(hips),hj=[-1,1].map(k=>add(hip,ha,k*.3));
    const legs=[0,1].map(i=>{
      const k=i?1:-1,f=feet[i];let foot=toOwn([f.x,f.y,f.z+.2]);
      if(Math.abs(f.pitch)>.01)foot=add(foot,[0,0,Math.max(0,f.pitch)*.2]);
      const a=hj[i];foot=keep(a,foot,2*LEG-.02);return {a,foot,knee:joint(a,foot,LEG,[k*.3+Math.sin(f.turn)*.5,1,.1]),heading:[Math.sin(f.turn),Math.cos(f.turn),0],pitch:f.pitch};});
    const elbow=(a,h,k)=>joint(a,h,ARM,[k*mix(.75,.35,clamp(h[1]-a[1])),-.45,-1+clamp((h[2]-a[2]-.3)*.9,0,.9)]);
    const arms=[{a:sh[0],e:elbow(sh[0],off,-1),h:off},{a:sh[1],e:elbow(sh[1],hand,1),h:hand}];
    // ---- the head follows the ball
    const head=add(add(chest,spine,.34),[0,.07,.07]),at=ball&&!ball.dead?[ball.x,ball.y,ball.z]:serving?engine.tossBall():G([0,9,4.2]),g=unit(sub(toOwn(at),head));
    let look=unit([clamp(g[0],-.7,.7),Math.max(.7,g[1]),clamp(g[2],-.45,.5)-headDown*.9+lookUp*.7]);
    if(mem){look=mem.look?unit(lerp(mem.look,look,.25)):look;mem.look=look;}
    const fwd=unit(cross([0,0,1],sit(chestTurn))),grip=flat(sub(arms[1].h,arms[1].e),shaft);
    return {hip:G(hip),chest:G(chest),head:G(head),up:D(spine),headUp:D(unit(lerp(spine,[0,0,1],.7))),look:D(look),hipSide:D(ha),chestSide:D(sit(chestTurn)),
      arms:arms.map(q=>({a:G(q.a),e:G(q.e),h:G(q.h)})),legs:legs.map(q=>({a:G(q.a),e:G(q.knee),h:G(q.foot),heading:D(q.heading),pitch:q.pitch})),
      shaft:D(shaft),face:D(face),offShaft:D(fwd),grip:D(grip),wipe};
  }

  // ------------------------------------------------------------------ bones: a frame (origin, direction, bend) for each, from the joints
  // 0 pelvis, 1 chest, 2 head, 3 4 upper arms (left, right), 5 6 forearms, 7 8 hands, 9 10 thighs, 11 12 shins, 13 14 feet, 15 racket
  function frames(q){
    const bend=(a,e,h,alt)=>{const n=unit(sub(h,a)),d=sub(e,a),w=add(d,n,-dot(d,n));return len(w)>.004?unit(w):alt;};
    const F=new Array(16);F[0]=[q.hip,q.up,flat(cross(q.up,q.hipSide),q.up)];F[1]=[q.chest,q.up,flat(cross(q.up,q.chestSide),q.up)];F[2]=[q.head,flat(q.headUp,q.look),q.look];
    q.arms.forEach((l,i)=>{const b=bend(l.a,l.e,l.h,[0,0,-1]),f=unit(sub(l.h,l.e)),s=i?q.shaft:q.offShaft;const u=unit(sub(l.e,l.a));F[3+i]=[l.a,u,flat(b,u)];F[5+i]=[l.e,f,flat(b,f)];F[7+i]=[l.h,s,flat(f,s)];});
    q.legs.forEach((l,i)=>{const b=bend(l.a,l.e,l.h,l.heading),up=[0,0,1],h=unit(add(l.heading,up,-Math.sin(l.pitch||0)));const t=unit(sub(l.e,l.a)),c=unit(sub(l.h,l.e));F[9+i]=[l.a,t,flat(b,t)];F[11+i]=[l.e,c,flat(b,c)];F[13+i]=[l.h,h,flat(up,h)];});
    F[15]=[q.arms[1].h,q.shaft,flat(q.face,q.shaft)];
    return F;
  }
  // the pose the body is sculpted in: standing, arms out and down
  const A=Math.SQRT1_2,rest=(()=>{
    const sh=k=>[k*.58,0,4.58],el=k=>[k*(.58+A),-.05,4.58-A],hd=k=>[k*(.58+2*A),0,4.58-2*A];
    return {hip:[0,0,3.08],chest:[0,0,4.58],head:[0,.02,5.1],up:[0,0,1],headUp:[0,0,1],look:[0,1,0],hipSide:[1,0,0],chestSide:[1,0,0],shaft:[0,1,0],offShaft:[0,1,0],face:[1,0,0],
      arms:[-1,1].map(k=>({a:sh(k),e:el(k),h:hd(k)})),legs:[-1,1].map(k=>({a:[k*.3,0,3.08],e:[k*.32,.05,1.64],h:[k*.34,0,.2],heading:[0,1,0],pitch:0}))};
  })();

  // ------------------------------------------------------------------ sculpting: distance functions, blended, then meshed ("surface nets")
  const seg=(x,y,z,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],t=clamp(((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/(dx*dx+dy*dy+dz*dz));return [Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t,z-a[2]-dz*t),t];};
  const cap=(a,b,r0,r1=r0)=>(x,y,z)=>{const [d,t]=seg(x,y,z,a,b);return d-(r0+(r1-r0)*t);};
  const ell=(c,r)=>(x,y,z)=>{const X=(x-c[0])/r[0],Y=(y-c[1])/r[1],Z=(z-c[2])/r[2],k=Math.hypot(X,Y,Z),g=Math.hypot(X/r[0],Y/r[1],Z/r[2]);return g<1e-6?-Math.min(...r):k*(k-1)/g;};
  const smin=(a,b,k)=>{const h=Math.max(0,k-Math.abs(a-b))/k;return Math.min(a,b)-h*h*k*.25;};
  const join=(k,...f)=>(x,y,z)=>{let d=f[0](x,y,z);for(let i=1;i<f.length;i++)d=smin(d,f[i](x,y,z),k);return d;};
  const ss=(a,b,v)=>ease((v-a)/(b-a));
  function sculpt(into,f,box,h,color,bones){
    const [x0,y0,z0,x1,y1,z1]=box,nx=Math.ceil((x1-x0)/h)+1,ny=Math.ceil((y1-y0)/h)+1,nz=Math.ceil((z1-z0)/h)+1,v=new Float32Array(nx*ny*nz),id=new Int32Array(nx*ny*nz).fill(-1),I=(i,j,k)=>i+nx*(j+ny*k);
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)v[I(i,j,k)]=f(x0+i*h,y0+j*h,z0+k*h);
    for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      let n=0,sx=0,sy=0,sz=0;
      for(let c=0;c<8;c++)for(const b of [1,2,4]){
        if(c&b)continue;const d=c|b,va=v[I(i+(c&1),j+(c>>1&1),k+(c>>2))],vb=v[I(i+(d&1),j+(d>>1&1),k+(d>>2))];if(va<0===vb<0)continue;
        const t=va/(va-vb);sx+=(c&1)+(b===1?t:0);sy+=(c>>1&1)+(b===2?t:0);sz+=(c>>2)+(b===4?t:0);n++;
      }
      if(!n)continue;
      const x=x0+(i+sx/n)*h,y=y0+(j+sy/n)*h,z=z0+(k+sz/n)*h,e=h*.6,N=unit([f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)]);
      id[I(i,j,k)]=into.pos.length/3;into.pos.push(x,z,-y);into.nor.push(N[0],N[2],-N[1]);into.col.push(...color(x,y,z,N));weigh(into,x,y,z,bones);
    }
    for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const a=v[I(i,j,k)]<0;
      for(const [q,u,w] of [[[1,0,0],[0,1,0],[0,0,1]],[[0,1,0],[0,0,1],[1,0,0]],[[0,0,1],[1,0,0],[0,1,0]]]){
        if(a===v[I(i+q[0],j+q[1],k+q[2])]<0)continue;
        const A0=id[I(i,j,k)],B0=id[I(i-u[0],j-u[1],k-u[2])],C0=id[I(i-u[0]-w[0],j-u[1]-w[1],k-u[2]-w[2])],D0=id[I(i-w[0],j-w[1],k-w[2])];
        if(a)into.index.push(A0,B0,C0,A0,C0,D0);else into.index.push(A0,C0,B0,A0,D0,C0);
      }
    }
  }
  // How much each bone moves a point: by distance to the bone, kept from leaking across the armpit, the groin and the two sides.
  const limbBone=(list,i)=>list[i],R=rest,spans={0:[[0,0,2.95],[0,0,3.45],.3],1:[[0,0,3.95],[0,0,4.6],.34],2:[[0,.08,5.3],[0,.1,5.7],.28]};
  for(const i of [0,1]){const a=limbBone(R.arms,i),l=limbBone(R.legs,i);spans[3+i]=[a.a,a.e,.12];spans[5+i]=[a.e,lerp(a.e,a.h,.84),.1];spans[7+i]=[lerp(a.e,a.h,.9),a.h,.08];spans[9+i]=[l.a,l.e,.17];spans[11+i]=[l.e,l.h,.1];spans[13+i]=[[l.h[0],-.1,.1],[l.h[0],.3,.08],.1];}
  function weigh(into,x,y,z,bones){
    let list=[];
    if(bones.length===1)list=[[bones[0],1]];
    else{
      for(const b of bones){
        const [a,c,r]=spans[b],d=Math.max(0,seg(x,y,z,a,c)[0]-r),side=b>2&&b<15?(b%2?-1:1):0;let w=1/(d+.035)**4;
        if(b===2)w*=ss(4.86,5.12,z);if(b===3||b===4)w*=ss(.4,.68,x*side);else if(b===1)w*=1-.985*ss(.52,.78,Math.abs(x));
        if(side)w*=ss(-.05,.05,x*side);if(b===9||b===10)w*=ss(3.2,2.72,z);if(b===0)w*=ss(2.45,2.85,z);
        list.push([b,w]);
      }
      list.sort((p,q)=>q[1]-p[1]);list=list.slice(0,4);
    }
    const sum=list.reduce((t,q)=>t+q[1],0)||1;for(let i=0;i<4;i++){into.si.push(list[i]?.[0]??0);into.sw.push(list[i]?list[i][1]/sum:i?0:1);}
  }

  // look: {skin, shirt, trim, shorts, hair, shoe, band, style:'short'|'curly', build}
  const sculpted={};
  function body(T,look){
    const key=JSON.stringify(look);if(sculpted[key])return sculpted[key];
    const into={pos:[],nor:[],col:[],si:[],sw:[],index:[]},rgb=c=>{const q=new T.Color(c);return [q.r,q.g,q.b];},flatColor=c=>{const q=rgb(c);return ()=>q;},by=f=>(...a)=>f(...a);
    const W=look.build||1,skin=rgb(look.skin),shade=rgb(look.skin).map(v=>v*.72),shirt=rgb(look.shirt),trim=rgb(look.trim),shorts=rgb(look.shorts),white=rgb('#f1f0ea'),hair=rgb(look.hair),shoe=rgb(look.shoe);
    // head and neck
    const skull=join(.13,ell([0,.06,5.63],[.295,.36,.33]),ell([0,.15,5.37],[.205,.235,.235])),front=(x,z)=>{let y=.7;for(let i=0;i<40;i++){const d=skull(x,y,z);if(d<.002)break;y-=d*.8;}return y;};
    const face=join(.045,skull,cap([0,front(0,5.52)-.015,5.53],[0,front(0,5.43)+.035,5.42],.03,.045),...[-1,1].map(k=>ell([k*.298,.05,5.5],[.035,.07,.1])),...[-1,1].map(k=>cap([k*.05,front(k*.05,5.62)-.012,5.615],[k*.16,front(k*.16,5.63)-.012,5.625],.02)));
    sculpt(into,join(.1,face,cap([0,.06,5.25],[0,.02,4.66],.182,.2)),[-.42,-.42,4.45,.42,.7,6.05],.036,(x,y,z,n)=>z<5.24&&n[2]<-.2?shade:skin,[1,2]);
    const dab=(c,r,color,h=.014)=>sculpt(into,ell(c,r),[c[0]-r[0]-h*2,c[1]-r[1]-h*2,c[2]-r[2]-h*2,c[0]+r[0]+h*2,c[1]+r[1]+h*2,c[2]+r[2]+h*2],h,flatColor(color),[2]);
    for(const k of [-1,1]){const ex=k*.108,ey=front(ex,5.535);dab([ex,ey-.012,5.535],[.05,.028,.025],'#f4f2ee');dab([ex-k*.004,ey+.012,5.533],[.024,.014,.027],'#2a1c14',.009);
      const bx=k*.112,by2=front(bx,5.625);dab([bx,by2+.006,5.632],[.066,.018,.016],look.hair,.011);}
    dab([0,front(0,5.285)-.002,5.285],[.075,.016,.014],'#8d4a3c',.01);
    // hair: a cap cut along the hairline, rough or curly
    const curly=look.style==='curly',crown=ell([0,.035,5.68],curly?[.36,.41,.36]:[.325,.392,.33]),cut=(y,z)=>(5.79+.78*(y-.36)-z)/1.27;
    const mop=(x,y,z)=>{const rough=curly?.02*Math.sin(x*31+y*7)*Math.sin(y*29)*Math.sin(z*33):.008*Math.sin(x*46+Math.sin(z*9)*2);
      const tuft=curly?9:ell([.05,.27,5.93],[.2,.16,.07])(x,y,z);return Math.max(smin(crown(x,y,z),tuft,.09)+rough,cut(y,z));};
    sculpt(into,mop,[-.46,-.52,5.05,.46,.56,6.2],.034,(x,y,z,n)=>{const g=.82+.3*Math.max(0,n[2])+.08*Math.sin(x*60);return hair.map(v=>v*g);},[2]);
    if(look.band){const ring=ell([0,.05,5.66],[.335,.405,.37]);sculpt(into,(x,y,z)=>Math.max(ring(x,y,z),Math.abs(z-5.73-.12*(y-.05))-.045),[-.4,-.42,5.55,.4,.52,5.9],.024,flatColor(look.band),[2]);}
    // shirt
    const arm=i=>R.arms[i],mid=(i,t)=>lerp(arm(i).a,arm(i).e,t),torso=join(.16,ell([0,-.01,4.2],[.54*W,.31,.5]),ell([0,0,3.6],[.47*W,.285,.6]),cap([-.24*W,0,3.35],[.24*W,0,3.35],.285),cap([-.27*W,0,2.9],[.27*W,0,2.9],.315),cap([-.5*W,-.01,4.53],[.5*W,-.01,4.53],.165),
      cap([-.48,-.04,4.56],[0,-.05,4.9],.13),cap([.48,-.04,4.56],[0,-.05,4.9],.13),...[-1,1].map(k=>ell([k*.2*W,.17,4.3],[.21,.13,.17])));
    
    const along=(i,x,y,z)=>{const a=arm(i).a,d=unit(sub(arm(i).e,a));return (x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2];};
    const sleeves=[0,1].map(i=>{const f=cap(lerp(arm(i).a,[0,0,4.5],.12),mid(i,.75),.225*Math.sqrt(W),.215);return (x,y,z)=>Math.max(f(x,y,z),along(i,x,y,z)-.6);});
    const neckHole=cap([0,.05,5.4],[0,.1,4.99],.245,.235),shirtF=(x,y,z)=>{
      let d=smin(torso(x,y,z),smin(sleeves[0](x,y,z),sleeves[1](x,y,z),.01),.11)-.022;
      d+=.011*Math.sin(z*17+x*7+y*5)*ss(4.15,3.5,z)*ss(2.9,3.2,z)+.008*Math.sin((x+z)*26)*ss(.55,.9,Math.abs(x));       // creases at the waist and the sleeves
      d-=.045*ss(3.35,2.8,z);return Math.max(d,2.76-z,-neckHole(x,y,z));};
    sculpt(into,shirtF,[-1.34,-.46,2.66,1.34,.48,5.12],.04,(x,y,z)=>{const a=Math.abs(x)>.62&&z>3.4?along(x>0?1:0,x,y,z):0;
      if(a>.535||neckHole(x,y,z)<.045||z<2.82)return trim;const st=z-3.96;return Math.abs(x)<.6&&st>0&&st<.13?trim:Math.abs(x)<.6&&st>.17&&st<.22?white:shirt;},[0,1,3,4]);
    // shorts
    const leg=i=>R.legs[i],shortsF=(x,y,z)=>{const i=x>0?1:0,l=leg(i),t=3.08-z;
      let d=smin(ell([0,0,3.05],[.42*W,.28,.28])(x,y,z),smin(cap([-.25,0,2.95],lerp(leg(0).a,leg(0).e,.72),.235,.25)(x,y,z),cap([.25,0,2.95],lerp(leg(1).a,leg(1).e,.72),.235,.25)(x,y,z),.02),.12)-.02;
      d+=.012*Math.sin(x*23+z*9)*ss(.2,.7,t);return Math.max(d,z-3.1,t-.92);};
    sculpt(into,shortsF,[-.72,-.46,2.02,.72,.46,3.36],.05,(x,y,z)=>Math.abs(x)>.5&&Math.abs(y)<.07||z<2.2?trim:shorts,[0,9,10]);
    // arms, with a wristband, and hands closed round a grip
    for(const i of [0,1]){
      const k=i?1:-1,a=arm(i),wrist=lerp(a.e,a.h,.86),f=unit(sub(a.h,a.e)),pn=[-k*A,0,-A],at=(q,b,c)=>[a.h[0]+f[0]*q+pn[0]*c,a.h[1]+b,a.h[2]+f[2]*q+pn[2]*c];
      const box=(list,m)=>{const q=[0,1,2].map(j=>Math.min(...list.map(p=>p[j]))-m),w=[0,1,2].map(j=>Math.max(...list.map(p=>p[j]))+m);return [...q,...w];};
      sculpt(into,join(.08,cap(mid(i,.35),a.e,.17,.138),cap(a.e,wrist,.142,.092),cap(lerp(a.e,wrist,.15),lerp(a.e,wrist,.48),.158,.125),ell(add(mid(i,.55),[0,.05,0]),[.16,.16,.18])),box([mid(i,.35),wrist,a.e],.24),.04,()=>skin,[3+i,5+i]);
      const b0=lerp(a.e,a.h,.74),b1=lerp(a.e,a.h,.82);if(i||look.band)sculpt(into,(x,y,z)=>Math.max(cap(a.e,a.h,.122)(x,y,z),Math.abs((x-b0[0])*f[0]+(z-b0[2])*f[2]+(y-b0[1])*f[1]-.045)-.055),box([b0,b1],.16),.03,flatColor(look.band||'#f1f0ea'),[5+i]);
      const fingers=[];for(let n=0;n<4;n++){const b=-.1+n*.066,r=.036-Math.abs(n-1.6)*.002;fingers.push(cap(at(.05,b,-.075),at(.135,b,-.035),r),cap(at(.135,b,-.035),at(.13,b,.055),r),cap(at(.13,b,.055),at(.04,b,.085),r*.92));}
      sculpt(into,join(.022,join(.06,ell(at(-.02,0,-.055),[.115,.135,.075].map(v=>v*1.02)),cap(at(-.18,0,-.005),at(-.04,0,-.03),.075,.085)),...fingers,cap(at(-.05,.09,-.03),at(.0,.16,.03),.042,.036),cap(at(.0,.16,.03),at(.07,.17,.06),.036,.03)),box([at(0,0,0)],.3),.024,()=>skin,[5+i,7+i]);
      // legs, socks, shoes
      const l=leg(i),x=l.h[0];
      sculpt(into,join(.1,cap(lerp(l.a,l.e,.45),l.e,.235,.18),cap(l.e,l.h,.17,.1),ell([l.e[0],l.e[1]-.07,1.22],[.175,.19,.38]),ell(add(l.e,[0,.07,0]),[.12,.1,.14])),[x-.34,-.36,.14,x+.34,.38,2.62],.046,()=>skin,[9+i,11+i]);
      sculpt(into,(X,Y,Z)=>Math.max(join(.08,cap(l.e,l.h,.18,.118),ell([l.e[0],l.e[1]-.07,1.22],[.188,.203,.39]))(X,Y,Z),Z-.66),[x-.26,-.3,.1,x+.26,.28,.74],.036,(X,Y,Z)=>Z>.53&&Z<.59?trim:white,[11+i,13+i]);
      const sole=(X,Y,Z)=>X-x-.03*k*ss(0,.3,Y);
      sculpt(into,(X,Y,Z)=>{const q=sole(X,Y,Z);return Math.max(join(.1,cap([0,-.13,.12],[0,.3,.095],.118,.118),cap([0,-.05,.14],[0,-.01,.25],.118,.105),ell([0,.2,.13],[.135,.25,.1]))(q,Y,Z),.004-Z);},[x-.24,-.34,-.04,x+.24,.54,.4],.03,
        (X,Y,Z)=>Z<.055?white:Y>-.02&&Y<.16&&Math.abs(Y-.05-(Z-.1)*.7)<.035?trim:shoe,[13+i]);
    }
    // the racket: red in front, black behind, a wooden edge and grip
    const g=R.arms[1].h,disc=(x,y,z)=>{const Y=y-g[1]-.53,r=Math.hypot(Y*.96,z-g[2]);return Math.max(r-.265,Math.abs(x-g[0])-.02);};
    sculpt(into,disc,[g[0]-.06,g[1]+.2,g[2]-.33,g[0]+.06,g[1]+.86,g[2]+.33],.0199,(x,y,z,n)=>Math.abs(n[0])<.75?rgb('#caa26a'):n[0]>0?rgb('#c8352f'):rgb('#1f2024'),[15]);
    sculpt(into,join(.05,cap([g[0],g[1]-.17,g[2]],[g[0],g[1]+.2,g[2]],.05,.042),ell([g[0],g[1]+.24,g[2]],[.03,.1,.09])),[g[0]-.12,g[1]-.28,g[2]-.15,g[0]+.12,g[1]+.4,g[2]+.15],.025,flatColor('#b98a55'),[15]);
    return sculpted[key]=Object.fromEntries(Object.entries({pos:Float32Array,nor:Float32Array,col:Float32Array,si:Uint16Array,sw:Float32Array,index:Uint32Array}).map(([n,Kind])=>[n,new Kind(into[n])]));
  }

  // material(options) makes a lit material for moving things
  function make(T,group,material,look){
    const B=body(T,look),geo=new T.BufferGeometry(),mat=material({vertexColors:true,transparent:!!look.fades}),meshes=[];
    for(const [n,a,k] of [['position',B.pos,3],['normal',B.nor,3],['color',B.col,3],['skinIndex',B.si,4],['skinWeight',B.sw,4]])geo.setAttribute(n,new T.BufferAttribute(a,k));
    geo.setIndex(new T.BufferAttribute(B.index,1));
    const M=([o,n,b])=>{const c=cross(b,n),v=q=>new T.Vector3(q[0],q[2],-q[1]);return new T.Matrix4().makeBasis(v(c),v(n),v(b)).setPosition(v(o));};
    const bones=Array.from({length:16},()=>Object.assign(new T.Bone(),{matrixAutoUpdate:false})),skeleton=new T.Skeleton(bones,frames(rest).map(f=>M(f).invert()));
    const skinned=(m,order)=>{const q=new T.SkinnedMesh(geo,m);q.frustumCulled=false;q.renderOrder=order;if(!meshes.length)for(const b of bones)q.add(b);group.add(q);q.bind(skeleton,new T.Matrix4());meshes.push(q);return q;};
    // drawn first when see-through, so the body doesn't show its insides
    const depth=look.fades?new T.MeshBasicMaterial({colorWrite:false,transparent:true}):null;if(depth)skinned(depth,10);skinned(mat,depth?11:0);
    const cloth=new T.BoxGeometry(.34,.5,.07),towel=new T.Mesh(cloth,material({color:'#f3f3ee'}));towel.frustumCulled=false;group.add(towel);
    return {triangles:B.index.length/3,opacity(v){mat.opacity=v;},set(q){
      const F=frames(q);for(let i=0;i<16;i++){bones[i].matrix.copy(M(F[i]));bones[i].matrixWorldNeedsUpdate=true;}
      towel.visible=q.wipe>.05;if(towel.visible){const h=q.arms[0].h;towel.position.set(h[0],h[2]-.1,-h[1]);towel.scale.setScalar(Math.min(1,q.wipe*1.4));}
    },dispose(){geo.dispose();mat.dispose();depth?.dispose();cloth.dispose();towel.material.dispose();skeleton.dispose();for(const m of meshes)group.remove(m);group.remove(towel);}};
  }
  return {pose,footwork,newFeet,make,frames,rest,body};
})();
