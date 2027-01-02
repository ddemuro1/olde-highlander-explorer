/* Olde Highlander Explorer: table-tennis.js. Loaded in order by index.html; classic script sharing global scope. */
/* Table tennis, the engine only (no drawing, no page): feet, seconds, radians per second. Deterministic given its `random`.
   Frame: the origin is on the floor under the middle of the net; x to the person's right, y away from the person (they stand at
   negative y), z up. Player 0 is the person, 1 the opponent.

   How a rally plays: pick a spin and hold it as the ball comes (longer = faster and spinnier, but slower feet), push the stick to
   aim, and the swing meets the ball by itself. The skill is reading the incoming spin (answer it with the same one), getting
   there early, and aiming wide without missing. Timing is a bonus, never a duty: letting go of the spin as the ball arrives is a
   "Perfect" hit; holding on through it is a normal one. A serve has the same moment at the racket, and holding past it costs.
   Soft shots drop short and pull the other player in. A weak reply floats up, and a charged shot at a high ball is a smash.
   Good play fills the focus meter; a focus shot spends some of it on a hard, heavy, accurate ball that ignores the incoming spin.

   Physics: real size and weight, air drag, Magnus curve and a friction bounce (sliding or gripping) for a hollow ball. Every shot is
   solved for "land there, with this spin, after this long", then flown by the same integrator, so predictions are exact. */
'use strict';
const TableTennis=(()=>{
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
  const table={hw:2.5,hl:4.5,h:2.5,net:.5,post:.5};      // half width, half length, height, net height, net overhang past the sides
  const R=.0656,G=32.2,STEP=1/240;                       // 40 mm ball
  const DRAG=.0384,MAGNUS=.0022;                         // 2.7 g ball in air, per foot and per (rad/s)
  const BOUNCE=.89,GRIP=.34;                             // restitution and friction of the table
  const SPIN=330;                                        // rad/s at full spin (about 50 turns a second)
  // The four spins. Sides are as the person sees them, whoever hits: a 'left' ball always curves to the left of the screen.
  const spins={
    top:{label:'Topspin',color:'#37c871',side:0},
    back:{label:'Backspin',color:'#ffcf3f',side:0},
    left:{label:'Left spin',color:'#4aa3ff',side:-1},
    right:{label:'Right spin',color:'#ff5a4f',side:1}
  };
  const kinds=Object.keys(spins);
  // spin vector for a shot of a kind and strength (0 to 1), hit toward +y (dir 1) or -y (dir -1)
  function spinVector(kind,k,dir){
    const w=SPIN*k;
    if(kind==='top')return [-dir*w,0,0];
    if(kind==='back')return [dir*w*.7,0,0];
    const s=spins[kind].side;                            // the curve, a little topspin, and a tilt that kicks sideways off the table
    return [-dir*w*.38,s*w*.6,-dir*s*w*.85];
  }
  const makeBall=(x,y,z)=>({x,y,z,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0});

  // One step of flight, then the net and the table. Returns what it touched: null, 'net', 'cord', 'table'.
  function stepBall(b,dt){
    const v=Math.hypot(b.vx,b.vy,b.vz),d=DRAG*v,oy=b.y;
    const ax=MAGNUS*(b.wy*b.vz-b.wz*b.vy)-d*b.vx,ay=MAGNUS*(b.wz*b.vx-b.wx*b.vz)-d*b.vy,az=MAGNUS*(b.wx*b.vy-b.wy*b.vx)-d*b.vz-G;
    b.x+=b.vx*dt+.5*ax*dt*dt;b.y+=b.vy*dt+.5*ay*dt*dt;b.z+=b.vz*dt+.5*az*dt*dt;
    b.vx+=ax*dt;b.vy+=ay*dt;b.vz+=az*dt;
    let hit=null;
    if(oy*b.y<=0&&oy!==b.y&&Math.abs(b.x)<table.hw+table.post){
      const top=table.h+table.net;
      if(b.z<top-R*.25&&b.z>table.h-.1){                 // into the net: it drops almost dead on the side it came from
        b.y=(Math.sign(oy)||-Math.sign(b.vy))*(R+.01);b.vy*=-.07;b.vx*=.2;b.vz*=.25;b.wx*=.2;b.wy*=.2;b.wz*=.2;hit='net';
      }else if(b.z<top+R&&b.z>=top-R*.25){               // clips the tape: pops up and loses pace
        b.z=top+R;b.vy*=.55;b.vx*=.8;b.vz=Math.max(2.2,Math.abs(b.vz)*.5);b.wx*=.5;b.wy*=.5;b.wz*=.5;hit='cord';
      }
    }
    if(b.vz<0&&b.z<table.h+R&&b.z>table.h-.35&&Math.abs(b.x)<=table.hw+R*.5&&Math.abs(b.y)<=table.hl+R*.5){
      b.z=table.h+R;bounceBall(b);hit='table';
    }
    return hit;
  }
  // Friction acts on the speed of the ball's underside: topspin there runs backward, so it grips and kicks on; backspin checks.
  function bounceBall(b){
    const ux=b.vx-R*b.wy,uy=b.vy+R*b.wx,u=Math.hypot(ux,uy),n=-b.vz*(1+BOUNCE);
    const slip=u?Math.min(GRIP*n,.4*u)/u:0,jx=-ux*slip,jy=-uy*slip,k=1.5/R;
    b.vz=-b.vz*BOUNCE;b.vx+=jx;b.vy+=jy;
    b.wx+=k*jy;b.wy-=k*jx;b.wz*=.92;
  }
  const clone=b=>({x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,wx:b.wx,wy:b.wy,wz:b.wz});

  // Velocity that puts a spinning ball on the table at (tx,ty) after T seconds, clearing the net; T grows until it does.
  function solve(from,tx,ty,w,T,margin=.1){
    let best=null;
    for(let tries=0;tries<26;tries++,T+=.022){
      const v=[(tx-from.x)/T,(ty-from.y)/T,(table.h+R-from.z)/T+.5*G*T];
      let netZ=9,low=9;
      for(let i=0;i<9;i++){
        const b={x:from.x,y:from.y,z:from.z,vx:v[0],vy:v[1],vz:v[2],wx:w[0],wy:w[1],wz:w[2]},n=Math.round(T/STEP);
        netZ=9;low=9;
        for(let k=0;k<n;k++){
          const oy=b.y,oz=b.z;flyOnly(b,STEP);
          if(oy*b.y<=0&&oy!==b.y)netZ=mix(oz,b.z,oy/(oy-b.y));
          if(k<n-4&&Math.abs(b.y)<table.hl&&Math.abs(b.x)<table.hw&&Math.sign(b.y)===Math.sign(from.y))low=Math.min(low,b.z);
        }
        const t=n*STEP,ex=tx-b.x,ey=ty-b.y,ez=table.h+R-b.z;
        v[0]+=ex/t;v[1]+=ey/t;v[2]+=ez/t;
        if(Math.abs(ex)+Math.abs(ey)+Math.abs(ez)<.004)break;
      }
      best={v,T};
      if(netZ>=table.h+table.net+R+margin&&low>table.h+R)break;
    }
    return best;
  }
  function flyOnly(b,dt){
    const d=DRAG*Math.hypot(b.vx,b.vy,b.vz);
    const ax=MAGNUS*(b.wy*b.vz-b.wz*b.vy)-d*b.vx,ay=MAGNUS*(b.wz*b.vx-b.wx*b.vz)-d*b.vy,az=MAGNUS*(b.wx*b.vy-b.wy*b.vx)-d*b.vz-G;
    b.x+=b.vx*dt+.5*ax*dt*dt;b.y+=b.vy*dt+.5*ay*dt*dt;b.z+=b.vz*dt+.5*az*dt*dt;
    b.vx+=ax*dt;b.vy+=ay*dt;b.vz+=az*dt;
  }
  // A serve: own side first, over the net, then (tx, depth) on the other side. dir is the hitting direction.
  function solveServe(from,tx,depth,w,dir,pace){
    let best=null,score=Infinity;
    for(let i=0;i<15;i++)for(let j=0;j<15;j++){
      const vy=mix(12,29,i/14),vz=mix(3,-11,j/14),b=Object.assign(clone(from),{vx:0,vy:vy*dir,vz,wx:w[0],wy:0,wz:0});      // straight down the middle first; the curve comes below
      let hits=0,ok=true,y2=0,t=0;
      for(;t<1.2;t+=STEP){
        const oy=b.y,h=stepBall(b,STEP);
        if(h==='net'||h==='cord'){ok=false;break;}
        if(oy*b.y<=0&&oy!==b.y&&b.z<table.h+table.net+R+.1){ok=false;break;}
        if(h==='table'){hits++;if(hits===1&&b.y*dir>-.5){ok=false;break;}if(hits===2){y2=b.y*dir;break;}}
        if(b.z<table.h-.4)break;
      }
      if(!ok||hits!==2||y2<.4)continue;
      const s=Math.abs(y2-depth)*1.5+Math.abs(vy-mix(15,24,pace))*.18;
      if(s<score){score=s;best=[0,vy*dir,vz];}
    }
    best??=[0,17*dir,-3];
    for(let k=0;k<5;k++){                                // sideways: shoot until the second bounce is on the spot
      const b=Object.assign(clone(from),{vx:best[0],vy:best[1],vz:best[2],wx:w[0],wy:w[1],wz:w[2]});let hits=0,t=0;
      for(;t<1.2&&hits<2;t+=STEP)if(stepBall(b,STEP)==='table')hits++;
      if(hits<2&&depth>1.6)return solveServe(from,tx*.95,depth-.4,w,dir,pace*.8);   // no room for it that deep: shorter and softer
      best[0]+=(tx-b.x)/Math.max(.2,t);
    }
    return best;
  }

  // ------------------------------------------------------------------ players
  // Reach: where the ball is best met relative to the body (to the racket side, and ahead), and how far off still works.
  const fore=1.45,back=-.7,ahead=1.2,stretch=1.15;       // everyone is right-handed
  const reachFor=b=>b.smash?.6:b.focus?.85:stretch;      // a smash or a focus shot has to be met nearly in place
  // A lunge saves a ball just out of reach: it starts by itself shortly before the ball arrives, for a player who has chosen a shot.
  // Three a game each; winning a rally of lungeRally hits gives one back. The reply is weak and getting up takes a moment.
  const lunges=3,lungeExtra=.95,lungeFrom=.27,lungeUp=.8,lungeRally=15;
  const depthNear=5.5,depthFar=9.8,sideMax=6,home=7.3;  // feet from the net the body may stand (the room ends at about 10.4)
  const chargeTime=.5;
  const speeds={run:5.2,assist:1.9,charging:1.3,recover:2.6};
  // Letting go of the spin this long before the ball arrives (or just after) is perfect; the serve's moment, as parts of the toss.
  const slowFrom=.55;                                    // seconds before contact that an armed focus shot slows time (the game's clock)
  const perfectBefore=.13,perfectAfter=.07,serveSweet=[.76,.94];
  const focusCost=.4,focusStart=.2,smashZ=4.2;
  // Aim: the landing spot slides while the stick is held, past the edge if held too long (keys ease off near the edge).
  const aimRate=6.2,aimWarn=2.05,aimMax=2.95;
  // react: seconds before it moves and picks a shot; read: how often it answers a spin with the same one; control: extra scatter (ft);
  // wide: how near the edges it aims; attack: how often it plays away from the person; run: its speed (ft/s); power: most charge; time: how often its timing is perfect; soft, focus: how readily it uses those shots.
  const levels={
    easy:{label:'Easy',react:.27,read:.26,control:.27,wide:1.85,attack:.55,run:2.15,power:.62,time:.1,soft:.05,focus:.25},
    normal:{label:'Normal',react:.2,read:.49,control:.187,wide:2,attack:.68,run:2.5,power:.85,time:.25,soft:.09,focus:.5},
    hard:{label:'Hard',react:.14,read:.7,control:.18,wide:2.1,attack:.72,run:2.7,power:1,time:.38,soft:.13,focus:.65}
  };

  function match(random=Math.random,options={}){
    const gauss=()=>(random()+random()+random()-1.5)*1.15;   // about a unit spread, never wild
    const player=i=>({i,dir:i?-1:1,x:0,y:i?home:-home,vx:0,vy:0,plan:null,stroke:null,intent:null,react:null,focus:focusStart,armed:false,lunges,lunge:null,wonAt:-9});
    const state={phase:'serve',score:[0,0],first:0,server:0,to:11,games:[0,0],bestOf:options.bestOf||1,clock:0,players:[player(0),player(1)],ball:null,rally:0,longest:0,
      events:[],level:levels[options.level]?options.level:'normal',result:null,after:0,toss:null,winner:null,
      aim:{x:0,y:3.3},held:null,message:'',stats:{strokes:[0,0],matched:[0,0],whiffs:[0,0],perfect:[0,0],soft:[0,0],smash:[0,0],focus:[0,0],lunge:[0,0],saved:[0,0],endings:{},spins:{}}};
    const input={x:0,y:0,keys:false,soft:false};
    const habit={};
    const signal=(type,more)=>state.events.push({type,at:state.clock,...more});
    const person=state.players[0],cpu=state.players[1];

    const earn=(p,v)=>{p.focus=clamp(p.focus+v);};
    function spend(p){if(p.focus<focusCost)return false;p.focus-=focusCost;state.stats.focus[p.i]++;return true;}
    // focus: arms (or disarms) the next shot; it is paid for when the racket meets the ball
    function pressFocus(){
      if(person.armed)person.armed=false;else if(person.focus>=focusCost)person.armed=true;else{signal('nofocus');return;}
      signal('armed',{on:person.armed});
    }

    // ---- where the incoming ball will go: every step until it is dead
    function predict(ball,hitter){
      const b=clone(ball),path=[],want=ball.serve?2:1;let bounces=0;
      for(let t=STEP;t<2;t+=STEP){
        const h=stepBall(b,STEP);
        if(h==='net')break;
        if(h==='table'&&++bounces>want)break;
        if(b.z<.9)break;
        if(bounces===want&&(1-hitter?b.y>0:b.y<0))path.push([state.clock+t,b.x,b.y,b.z,b.vz]);
      }
      return path;
    }
    // Where a player should meet it: soonest comfortable point within what their feet can manage.
    function planFor(p,speed){
      const b=state.ball;if(!b||!b.path.length)return null;
      const s=p.dir,peak=b.path.reduce((m,q)=>Math.max(m,q[3]),0),want=peak>smashZ+.25?Math.min(5.1,peak):3.35;let best=null,score=Infinity;
      for(let i=0;i<b.path.length;i+=2){
        const [t,x,y,z,vz]=b.path[i],left=t-state.clock;if(left<.02)continue;
        if(z<1.7||z>6.3)continue;
        const d=-y*s;                                    // how far from the net on this player's side
        if(d<.6)continue;
        for(const off of [fore,back]){
          // racket over the table: lean in rather than stand in it
          const bx=x-off*s,by=Math.max(depthNear,Math.min(depthFar,d+ahead)),lean=Math.max(0,by-d-ahead);
          if(Math.abs(bx)>sideMax||lean>2.6)continue;
          if(d<table.hl&&z<table.h+.18&&Math.abs(x)<table.hw)continue;
          const need=Math.hypot(bx-p.x,-by*s-p.y),over=Math.max(0,need-speed*left);
          const c=over*6+Math.abs(z-want)*(want>4?.8:.5)+lean*.35+Math.abs(by-home)*.3+(off===back?.25:0)+(vz>0?.15:0)+(p.plan&&p.plan.hand!==(off===fore?1:-1)?.3:0);
          if(c<score){score=c;best={t,x,y,z,bx,by:-by*s,hand:off===fore?1:-1,need,over};}
        }
      }
      return best;
    }
    function replan(p,speed){                            // 20 times a second is plenty
      if(p.plan&&(state.clock<p.replanAt||lunging(p)))return;
      p.plan=planFor(p,speed);p.replanAt=state.clock+.05;
    }
    const incoming=p=>state.phase==='rally'&&state.ball&&!state.ball.dead&&state.ball.hitter!==p.i;

    // Is this ball going to be just missed? Then throw the body at it.
    function tryLunge(p,speed){
      const plan=p.plan,b=state.ball;if(!plan||p.lunge||p.lunges<1)return;
      const left=plan.t-state.clock;if(left>lungeFrom||left<.07)return;
      const reach=reachFor(b),dx=plan.bx-p.x,dy=plan.by-p.y,off=Math.hypot(dx,dy),short=off-speed*left*.9;
      if(short<=reach-.02||short>reach+lungeExtra*(b.smash?.35:b.focus?.7:1))return;
      p.lunges--;state.stats.lunge[p.i]++;
      const go=Math.min(off,short-reach*.75+speed*left*.9);
      p.lunge={at:state.clock,t:plan.t,from:[p.x,p.y],to:[p.x+dx/off*go,p.y+dy/off*go],side:Math.sign(dx*p.dir)||1,x:plan.x,y:plan.y,z:plan.z};
      signal('lunge',{by:p.i,left:p.lunges,x:p.x,y:p.y});
    }
    const lunging=p=>p.lunge&&state.clock<p.lunge.t+.02,down=p=>p.lunge&&state.clock<p.lunge.t+lungeUp;
    function move(p,tx,ty,speed,dt,accel=70){
      if(p.lunge){
        const L=p.lunge;
        if(lunging(p)){                                    // in flight: a fixed slide, fastest at the start
          const u=clamp((state.clock-L.at)/(L.t-L.at)),e=1-(1-u)**2,x=mix(L.from[0],L.to[0],e),y=mix(L.from[1],L.to[1],e);
          p.vx=(x-p.x)/dt;p.vy=(y-p.y)/dt;p.x=x;p.y=y;return;
        }
        if(down(p)){speed=Math.min(speed,.9);p.vx*=1-Math.min(1,dt*14);p.vy*=1-Math.min(1,dt*14);}else p.lunge=null;
      }
      const dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy),v=Math.min(speed,Math.sqrt(2*accel*.5*d));
      const wx=d>.01?dx/d*v:0,wy=d>.01?dy/d*v:0,ax=wx-p.vx,ay=wy-p.vy,a=Math.hypot(ax,ay),k=a>accel*dt?accel*dt/a:1;
      p.vx+=ax*k;p.vy+=ay*k;p.x+=p.vx*dt;p.y+=p.vy*dt;
      p.x=clamp(p.x,-sideMax,sideMax);p.y=p.dir*-clamp(-p.y*p.dir,depthNear,depthFar);
    }

    // ---- a stroke
    // intent: {kind, charge 0..1, aim:[x, depth]}; extra: added scatter in feet
    function strike(p,intent,plan,extra=0){
      const b=state.ball,s=p.dir,off=Math.hypot(p.x-plan.bx,p.y-plan.by),balance=lunging(p)?intent.perfect?.46:.34:clamp(1-Math.max(0,off-.08)/(reachFor(b)-.08)),lunge=!!lunging(p);
      const {kind}=intent,charge=clamp(intent.charge),perfect=!!intent.perfect,soft=!!intent.soft,focus=!!intent.focus&&spend(p);
      const matched=kind===b.kind,read=matched||focus,sp=(b.serve?b.strength*.7:b.strength)*(b.focus?1.25:1);
      const smash=!soft&&!lunge&&plan.z>smashZ&&charge>.3&&balance>.35;
      let power=clamp((.15+.85*charge)*(.5+.5*balance)+(matched?.16:0)+(perfect?.1:0),0,1.1),strength=clamp(.34+.6*charge*(.5+.5*balance)+(matched?.12:0)+(perfect?.08:0));
      if(focus){power=1.22;strength=1;}
      if(smash){power=focus?1.45:1.3;strength=Math.min(strength,.7);}
      if(soft){power=.1;strength=Math.min(strength,.62);}
      const opposite=spins[kind].side&&spins[b.kind].side&&!matched;
      // what goes wrong: reaching, a misread spin, and hitting hard
      const pace=clamp((b.power-.35)/.65),rushed=pace*(b.smash?2:b.focus?1.35:1)*(read?.25:perfect?.75:1)*(.35+(1-balance));
      let scatter=.2+(1-balance)*1.15+(read?0:sp*.42)+charge*.12+rushed*.6+extra+clamp((state.rally-6)/20)*.8;   // long rallies wear on both
      if(perfect)scatter*=.76;if(focus)scatter*=.4;if(soft)scatter*=.75;if(smash)scatter*=.8;
      const depth=soft?clamp(.55+intent.aim[1]*.22,.9,1.6):intent.aim[1];
      let x=clamp(intent.aim[0],soft?-2.1:-9,soft?2.1:9)+gauss()*scatter,y=depth+gauss()*scatter*(soft?.35:.85),T=soft?.6:mix(.68,.41,power),sink=0,note='';
      if(!read&&!smash){
        if(spins[b.kind].side){x+=spins[b.kind].side*sp*(opposite?.75:.42)*(perfect?.6:1);note='drift';}           // the spin takes it its own way
        else if(b.kind==='back'){sink=sp*(kind==='top'?Math.max(0,.75-charge)*3.1:1.1)*(perfect?.5:1);note='low';}   // digs toward the net unless lifted hard
        else if(kind==='back'){T+=.1*sp;y+=.3*sp;note='high';}                                       // topspin climbs off an open racket
      }
      // a ball that beats the racket floats up, and the other player gets to smash it
      const beaten=(1-balance)*.9+(read||perfect?0:sp*.35)+(b.smash?.3:b.focus&&!read?.25:0)+(soft&&!read?pace*.4:0)+(lunge?perfect?.15:.35:0);
      const floats=!focus&&!smash&&beaten>.5&&random()<.35+beaten*.5;
      if(floats){T=Math.max(T,.66)+.16+.14*random();sink=0;y=Math.min(y,3.7);note='high';}
      if(b.soft&&p.step)T=Math.min(T,mix(T,.4,p.step));          // an expected soft ball gets put away
      const from={x:plan.x,y:plan.y,z:plan.z},w=spinVector(kind,strength,s),r=solve(from,x,y*s,w,T,.07);
      const nb=Object.assign(makeBall(from.x,from.y,from.z),{vx:r.v[0],vy:r.v[1],vz:r.v[2]-sink,wx:w[0],wy:w[1],wz:w[2]});
      const grade=lunge?perfect?'Great save!':'Saved!':smash?'Smash!':focus?'Focus shot':floats?'Floated':balance<.45?'Stretched':perfect?'Perfect':matched?'Countered':note==='drift'?'Spun away':note==='low'?'Dug out':note==='high'?'Floated':charge>.85?'Full power':'';
      // good play fills the meter: reading, timing, smashing, and daring near the lines
      earn(p,(focus?0:(matched?.04:0)+(perfect?.05:0)+(smash?.04:0))+(Math.abs(intent.aim[0])>1.8&&!soft?.02:0));
      release(p,nb,{kind,strength,power,grade,smash,focus,soft,high:floats,target:[x,y*s]});
      p.stroke={at:state.clock,contact:[from.x,from.y,from.z],hand:plan.hand,kind,power:soft?.25:power,balance,smash,focus,soft,lunge};if(lunge)state.stats.saved[p.i]++;
      const st=state.stats;st.strokes[p.i]++;if(matched)st.matched[p.i]++;if(perfect)st.perfect[p.i]++;if(soft)st.soft[p.i]++;if(smash)st.smash[p.i]++;
      if(p.i===0){for(const k of kinds)habit[k]=(habit[k]??.25)*.9+(k===kind?.1:0);habit.soft=(habit.soft||0)*.88+(soft?.12:0);}
      if(p.i===0)st.spins[kind]=(st.spins[kind]||0)+1;
      signal('hit',{by:p.i,kind,power,matched,balance,grade,smash,focus,soft,perfect,lunge,x:from.x,y:from.y,z:from.z});
    }
    function release(p,nb,info){
      state.ball=Object.assign(nb,{hitter:p.i,bounces:0,dead:false,at:state.clock,serve:false},info);
      state.ball.path=predict(state.ball,p.i);
      state.rally++;state.longest=Math.max(state.longest,state.rally);
      for(const q of state.players){q.plan=null;q.intent=null;q.react=null;}
      if(p.i===0){state.aim={x:0,y:3.3};if(state.held)state.held.since=null;person.armed=false;}
      state.phase='rally';
    }

    // ---- serving: hold a spin to toss, aim while the ball is in the air, let go as it comes down to the racket.
    // Early is safe but soft; on the moment is full pace and spin; never letting go is late: loose and not very fast.
    const tossTime=.9;
    function startServe(p,kind){
      if(state.phase!=='serve'||state.toss||state.server!==p.i)return;
      state.toss={at:state.clock,kind,charge:0,aim:[0,2.9],held:true,u:0,quality:'late'};signal('toss',{by:p.i});
    }
    function letGoServe(t){if(!t.held)return;t.held=false;t.quality=t.u<serveSweet[0]?'early':t.u<=serveSweet[1]?'perfect':'late';signal('served',{by:state.server,quality:t.quality});}
    const servePoint=p=>[p.x+.8*p.dir,p.y+1.35*p.dir,3.2];
    function hitServe(p){
      const t=state.toss,s=p.dir,[fx,fy,fz]=servePoint(p),perfect=t.quality==='perfect',late=t.quality==='late',focus=!!(p.i?t.focus:person.armed)&&spend(p),soft=!!t.soft;
      const c=focus?1:perfect?1:late?.45:t.charge*.8,k=(p.i?levels[state.level].control*.5:.1)+(focus||perfect?0:late?.4:.08);
      const strength=.45+.55*c,w=spinVector(t.kind,strength,s);
      const x=clamp(t.aim[0],-2.3,2.3)+gauss()*k,d=clamp((soft?1.5:t.aim[1])+gauss()*k,1.3,4.25),from=makeBall(fx,fy,fz),v=solveServe(from,x,d,w,s,soft?0:c);
      const nb=Object.assign(from,{vx:v[0],vy:v[1],vz:v[2],wx:w[0],wy:w[1],wz:w[2],serve:true}),power=.3+.42*c+(focus?.25:0),grade=focus?'Focus serve':perfect?'Perfect serve':'';
      if(perfect)earn(p,.05);
      state.toss=null;state.ball=nb;state.rally=0;
      release(p,nb,{kind:t.kind,strength,power,grade,serve:true,focus,target:[x,d*s]});
      p.stroke={at:state.clock,contact:[fx,fy,fz],hand:1,kind:t.kind,power:.4+.4*c,balance:1,serve:true,focus};
      signal('hit',{by:p.i,kind:t.kind,power,matched:false,balance:1,grade,focus,perfect,x:fx,y:fy,z:fz,serve:true});
    }

    // ---- scoring: first to 11, by two; two serves each, then one each from 10-10; a match is one game or the best of three
    function point(winner,reason){
      if(state.phase!=='rally')return;
      state.ball.dead=true;state.score[winner]++;state.phase='point';state.after=1.5;state.result={winner,reason,rally:state.rally};
      state.stats.endings[reason]=(state.stats.endings[reason]||0)+1;
      const [a,b]=state.score,total=a+b;
      if(Math.max(a,b)>=state.to&&Math.abs(a-b)>=2){state.winner=a>b?0:1;state.games[state.winner]++;state.after=2.4;}
      else state.server=(state.first+(a>=state.to-1&&b>=state.to-1?total:Math.floor(total/2)))%2;
      const won=state.players[winner];if(state.rally>=lungeRally&&won.lunges<lunges){won.lunges++;signal('regain',{by:winner});}
      earn(state.players[1-winner],.06);                  // whoever lost it gets a little back
      signal('point',{winner,reason,rally:state.rally,game:state.winner!==null});
    }
    function nextPoint(){
      if(state.winner!==null){state.phase='done';state.over=state.games[state.winner]>state.bestOf/2;signal('done',{winner:state.winner,over:state.over});return;}
      state.phase='serve';state.servedAt=state.clock;state.tired=state.rally;state.ball=null;state.toss=null;state.rally=0;state.result=null;state.aim={x:0,y:3.3};
      for(const p of state.players){p.plan=p.intent=p.react=null;p.armed=false;}
      cpu.wait=.9+random()*.5;
    }
    function newGame(fresh){
      if(fresh||state.over||state.winner===null){state.games=[0,0];state.over=false;for(const p of state.players)p.focus=focusStart;}
      for(const p of state.players)p.lunges=lunges;
      state.first=1-state.first;state.server=state.first;state.score=[0,0];state.winner=null;state.longest=0;nextPoint();}
    cpu.wait=1.2;

    // ---- the ball: bounces, the net, the floor
    function advanceBall(dt){
      const b=state.ball;if(!b)return;
      const h=stepBall(b,dt),other=1-b.hitter;
      if(b.z<R&&b.vz<0){b.z=R;b.vz*=-.72;b.vx*=.8;b.vy*=.8;if(Math.abs(b.vz)>1)signal('floor',{x:b.x,y:b.y,z:b.z,speed:-b.vz});if(!b.dead)settle('floor');return;}
      if(!h)return;
      signal(h,{x:b.x,y:b.y,z:b.z,speed:Math.abs(b.vz)});
      if(b.dead)return;
      if(h==='net'){b.netted=true;return;}
      if(h==='cord'){b.cord=true;b.path=predict(Object.assign(b,{serve:b.serve&&b.bounces<1}),b.hitter);for(const p of state.players)p.plan=null;return;}
      const side=b.y<0?0:1;b.bounces++;
      if(b.serve){
        if(b.bounces===1){if(side!==b.hitter)point(other,'Serve fault');return;}
        if(b.bounces===2){
          if(side===b.hitter){point(other,b.netted?'Serve into the net':'Serve fault');return;}
          if(b.cord){b.dead=true;state.phase='point';state.after=1;state.result={winner:null,reason:'Let, serve again',rally:0};signal('let');}
          return;
        }
        if(b.bounces>2)point(b.hitter,'Ace');
        return;
      }
      if(b.bounces===1){if(side===b.hitter)point(other,b.netted?'Into the net':'Short');return;}
      point(b.hitter,winnerName());
    }
    const winnerName=()=>state.rally<=1?'Ace':'Winner';
    function settle(){                                   // it reached the floor
      const b=state.ball,other=1-b.hitter,need=b.serve?2:1;
      if(b.bounces>=need)point(b.hitter,winnerName());
      else point(other,b.netted?'Into the net':b.serve?'Serve fault':Math.abs(b.x)>table.hw&&Math.abs(b.target[1])<table.hl?'Wide':'Long');
    }

    // ---- the person
    function pressSpin(kind){
      if(!spins[kind])return;
      if(state.phase==='serve'&&state.server===0){startServe(person,kind);state.held={kind,since:null,charge:0,down:true};return;}
      const h=state.held;
      // changing your mind mid-swing costs half the charge
      if(h&&h.kind!==kind&&h.charge)state.held={kind,since:state.clock,charge:h.charge*.5,down:true};
      else state.held={kind,since:null,charge:0,down:true};
    }
    function releaseSpin(kind){
      if(state.toss&&state.server===0&&state.toss.kind===kind)letGoServe(state.toss);
      const last=person.stroke;                          // just after the hit still counts as well timed, for the meter and the word
      if(last&&last.ours===kind&&!last.serve&&!last.perfect&&state.clock-last.at<=perfectAfter){last.perfect=true;last.ours=null;earn(person,.06);state.stats.perfect[0]++;signal('timed');}
      if(!state.held||state.held.kind!==kind)return;
      if(incoming(person)){if(state.held.down!==false)state.held.off=state.clock;state.held.down=false;}   // a tap still swings, with the charge it had
      else state.held=null;
    }
    function aimStep(aim,dt){
      const m=Math.hypot(input.x,input.y);if(m<.15)return aim;
      const ease=v=>input.keys&&Math.abs(v)>1.75?.28:1;
      let [x,y]=aim;
      if(Math.abs(input.x)>.15)x+=input.x*aimRate*dt*(Math.sign(input.x)===Math.sign(x)?ease(x):1);
      if(Math.abs(input.y)>.15)y+=input.y*4.2*dt*(input.keys&&input.y>0&&y>3.9?.2:1);
      return [clamp(x,-aimMax,aimMax),clamp(y,1.5,4.75)];
    }
    function personTurn(dt){
      const p=person,h=state.held,speed=Math.hypot(input.x,input.y);
      if(!incoming(p)){
        if(h)h.since=null;
        // between shots: the stick moves you, otherwise drift back to the middle
        if(state.phase==='serve'&&state.server===0){       // before the toss the stick picks where to serve from
          if(!state.toss&&Math.abs(input.x)>.2)move(p,clamp(p.x+input.x*2,-2.6,1),-home,3,dt);else move(p,clamp(p.x,-2.6,1),-home,state.toss?.1:3,dt);return;
        }
        if(speed>.2&&state.phase!=='serve')move(p,p.x+input.x*3,p.y+input.y*3,speeds.run*Math.min(1,speed),dt);
        else move(p,0,-home,state.phase==='rally'?speeds.recover*.6:speeds.recover,dt);
        return;
      }
      const committed=p.plan&&p.plan.t-state.clock<.13;
      if(!committed)replan(p,h?speeds.charging:speeds.run);
      const plan=p.plan;
      if(h){                                             // swinging: the feet finish the job, slowly, and the stick aims
        h.since??=state.clock;
        if(h.down!==false)h.charge=clamp(h.charge+dt/chargeTime);
        [state.aim.x,state.aim.y]=aimStep([state.aim.x,state.aim.y],dt);
        if(plan)move(p,plan.bx,plan.by,speeds.charging,dt);
      }else if(plan){
        // free feet: the assist walks you there; pushing the stick that way runs
        const dx=plan.bx-p.x,dy=plan.by-p.y,d=Math.hypot(dx,dy)||1,toward=(input.x*dx+input.y*dy)/d;
        if(speed>.2&&toward<.15&&d>.5)move(p,p.x+input.x*3,p.y+input.y*3,speeds.run*Math.min(1,speed),dt);
        else move(p,plan.bx,plan.by,speed>.2?speeds.run:speeds.assist,dt);
      }
      if(h)tryLunge(p,speeds.charging);
      contact(p,h&&{kind:h.kind,charge:h.charge,aim:[state.aim.x,state.aim.y],soft:input.soft,focus:p.armed,perfect:h.off&&h.charge>.2&&state.clock-h.off<=perfectBefore},0);
    }
    // the swing meets the ball when it reaches the planned spot, if a shot was chosen and it is within reach
    function contact(p,intent,extra){
      const plan=p.plan;if(!plan||state.clock+STEP*.5<plan.t||p.missed===state.ball)return;
      const off=Math.hypot(p.x-plan.bx,p.y-plan.by);
      if(!intent||!lunging(p)&&off>reachFor(state.ball)){
        p.missed=state.ball;state.stats.whiffs[p.i]++;
        if(intent)p.stroke={at:state.clock,contact:[plan.x,plan.y,plan.z],hand:plan.hand,kind:intent.kind,power:.6,balance:0,whiff:true};
        signal('whiff',{by:p.i,late:!intent});return;
      }
      // the ball itself, not the plan, in case the last step fell between two samples
      strike(p,intent,{...plan,x:state.ball.x,y:state.ball.y,z:state.ball.z},extra);
      if(p.i===0&&state.held?.down)p.stroke.ours=state.held.kind;
      if(p.i===0&&state.held&&state.held.down===false)state.held=null;
      else if(p.i===0&&state.held)Object.assign(state.held,{since:null,charge:0});
    }

    // ---- the opponent
    function cpuTurn(dt){
      const p=cpu,L=levels[state.level];
      if(state.phase==='serve'&&state.server===1&&!state.toss){
        move(p,0,home,speeds.recover,dt);p.wait-=dt;
        if(p.wait<=0){startServe(p,kinds[Math.floor(random()*4)]);state.toss.aim=[(random()*2-1)*L.wide,2.2+random()*1.9];Object.assign(state.toss,{end:random()<L.time+.15?.85:.35+.35*random(),soft:random()<L.soft*1.5,focus:random()<L.focus*.35});}
        return;
      }
      if(!incoming(p)){                                  // back to the middle, shaded toward a side spin it has learned to expect
        const shade=side=>clamp(((habit[side]||0)-.34)/.5)*1.1;
        move(p,shade('right')-shade('left'),home-1.2*clamp(((habit.soft||0)-.2)/.35),L.run*.66,dt);return;
      }
      const b=state.ball;
      if(state.clock-b.at<(b.smash?.09:0)+L.react*(1-.55*clamp(((habit[b.kind]||0)-.34)/.5))*(b.soft?1-.8*clamp(((habit.soft||0)-.2)/.35):1))return void move(p,p.x,p.y,1,dt);
      if(!(p.plan&&p.plan.t-state.clock<.13))replan(p,L.run);
      const plan=p.plan;if(!plan)return;
      if(!p.intent){
        // a spin the person leans on gets read, and waited for (habit: the share of their last shots, about a dozen)
        const lean=clamp(((habit[b.kind]||0)-.34)/.5);
        const short=b.soft?clamp(((habit.soft||0)-.2)/.35):0;   // soft shot after soft shot: it steps in and hits hard
        p.sharp=Math.max(lean,short);p.step=short;
        const kind=random()<L.read+(1-L.read)*.9*p.sharp?b.kind:kinds[Math.floor(random()*4)];
        const away=random()<L.attack,side=away?-Math.sign(person.x||random()-.5):random()<.5?-1:1;
        const d=-person.y,high=plan.z>smashZ,soft=!high&&random()<L.soft*(d>7.6?1.8:.5);
        p.intent={kind,charge:0,soft,perfect:random()<L.time,focus:!soft&&p.focus>=focusCost&&random()<L.focus*(high||p.focus>.8?1:.45),goal:mix(L.power*(.55+.45*random()),1,short),aim:[side*L.wide*(away?.6+.4*random():.8*random()),2.6+random()*1.5]};
      }
      p.intent.charge=Math.min(p.intent.goal,p.intent.charge+dt/chargeTime);
      move(p,plan.bx,plan.by,L.run,dt);
      tryLunge(p,L.run);
      contact(p,p.intent,L.control*(1-.5*(p.sharp||0)));
    }

    function tick(dt){
      state.clock+=dt;
      if(state.phase==='done')return;
      if(state.toss){
        const t=state.toss,p=state.players[state.server];
        t.u=(state.clock-t.at)/tossTime;if(t.held)t.charge=clamp(t.u/serveSweet[0]);
        if(p.i===0){t.aim=aimStep(t.aim,dt);t.soft=input.soft;}else if(t.u>=(t.end??.5))letGoServe(t);
        if(state.clock-t.at>=tossTime){hitServe(p);if(p.i===0)state.held=state.held&&t.held?{...state.held,since:null,charge:0,down:true}:null;}
      }
      advanceBall(dt);
      personTurn(dt);cpuTurn(dt);
      if(state.phase==='point'){state.after-=dt;if(state.after<=0)nextPoint();}
    }
    let carry=0;
    function update(dt){carry+=Math.min(.1,dt);while(carry>=STEP){carry-=STEP;tick(STEP);}}
    // the ball in the server's hand or in the air before the serve
    function tossBall(){
      if(state.phase!=='serve')return null;
      const p=state.players[state.server],[x,y,z]=servePoint(p),t=state.toss;
      if(!t)return [p.x-.35*p.dir,p.y+1.1*p.dir,3.3];
      const u=(state.clock-t.at)/tossTime;
      return [mix(p.x-.35*p.dir,x,u),mix(p.y+1.1*p.dir,y,u),mix(3.3,z,u)+4*1.7*u*(1-u)];
    }
    return {state,input,update,tick,pressSpin,releaseSpin,newGame,tossBall,tossTime,pressFocus,setLevel:v=>{if(levels[v])state.level=v;},
      dropHeld:()=>{state.held=null;if(state.toss&&state.server===0)letGoServe(state.toss);}};
  }
  return {match,table,spins,kinds,levels,STEP,R,chargeTime,aimWarn,focusCost,lunges,lungeUp,lungeRally,serveSweet,smashZ,perfectBefore,slowFrom,clamp,mix,
    test:{stepBall,solve,solveServe,spinVector,makeBall}};
})();
