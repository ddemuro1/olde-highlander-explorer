/* Olde Highlander Explorer: hill-folk.js. Loaded in order by index.html; classic script sharing global scope.
   The people at The Social: families and kids on the hillside (slides and the magic carpet, bounce pillows,
   the aerial trek, the climbing net, the gaga pit, yard games, picnic tables, the ticket and ice cream
   windows, the toddler area), golfers on the mini golf course, and a crowd in the rooftop biergarten (at
   tables, lounges, the bar, the rails and the cornhole lanes).

   Who is where is illustrative: the places they stand come from the traced plans (hill.js, minigolf.js,
   roof.js, slide-scene.js) but the planned venue has no visitors yet. Nobody is random per frame: every person
   has a fixed look and a fixed rank, so a quiet hour shows the lowest ranks and a busy hour adds the rest, and
   every pose is a function of the activity clock, so a pinned clock (check mode `t`) always shows the same scene.
   HillFolk.sample() returns actors for NeighborhoodMotion.drawActor (poses are described there). */
'use strict';
const HillFolk=(()=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const wrap=(v,n)=>((v%n)+n)%n;
  const rnd=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;};
  const pick=(list,id)=>list[Math.floor(rnd(id)*list.length)];

  const shirts=['#c8553d','#3f7ea6','#e0b04a','#5d9c6b','#8a5ca8','#d9763a','#2f6f73','#b84a6b','#e6e0d0','#4a5d8c','#7aa84f','#d46a8a','#2b2f36','#9bbf5d'];
  const trousers=['#3f4647','#384550','#49577e','#3d4c62','#6b5a44','#2f3a35','#5a6b86','#8b7a5c'];
  const skins=['#f0c8a8','#d9a77f','#c39879','#a87c5a','#8a5d3e','#6b4630'];
  const hairs=['#2f2622','#473a35','#7a5638','#b58b4c','#d8b46a','#8c8c8c','#9a4a2a','#1f1b19'];
  const drinks=['#d9a441','#c98a2b','#e8e2d0','#b8452f','#e9b94e'];
  const tubes=['#f2c14e','#e9795a','#8fcf86','#bd98dc'];
  const sizes={adult:[.94,.1],teen:[.86,.08],kid:[.62,.18],tot:[.42,.06]};
  function look(id,kind='adult'){
    const [base,spread]=sizes[kind];
    return {color:pick(shirts,id+'c'),pants:pick(trousers,id+'p'),skin:pick(skins,id+'s'),hair:pick(hairs,id+'h'),
      cup:pick(drinks,id+'d'),scale:base+spread*rnd(id+'z')};
  }

  // Hours (0 to 24) against the share of the busiest hour. The rooftop keeps going into the evening; the hill is
  // a daytime place for kids and also needs daylight (see sample()).
  const roofCurve=[[0,0],[10.9,0],[11.5,.2],[13,.45],[15,.5],[16.5,.7],[18,1],[20.5,1],[22,.55],[23.2,.1],[24,0]];
  const hillCurve=[[0,0],[9.5,0],[10.5,.3],[12,.6],[14,.85],[16,1],[18,.9],[19.5,.65],[20.5,.3],[21.2,0],[24,0]];
  function curve(points,hour){
    for(let i=1;i<points.length;i++)if(hour<=points[i][0]){
      const [h0,v0]=points[i-1],[h1,v1]=points[i];
      return mix(v0,v1,smooth((hour-h0)/(h1-h0||1)));
    }
    return 0;
  }

  let spots=null;
  const add=spot=>spots.push(spot);
  // A person who stays where they are.
  const still=(id,zone,rank,kind,x,y,yaw,props)=>{
    const a={x,y,yaw,roof:zone==='roof',...props};
    add({id,zone,rank,look:look(id,kind),at:[x,y],eval:()=>a});
  };
  // Back and forth along a track, resting at each end.
  function shuttle(track,T,speed,rest,phase){
    const walk=track.length/speed,span=walk+rest,u=wrap(T+phase,2*span),leg=u<span?0:1,t=leg?u-span:u;
    const d=Math.min(t,walk)*speed;
    return {s:leg?track.length-d:d,dir:leg?-1:1,moving:t<walk,walked:d+leg*track.length};
  }
  // Pose clocks shared by a putter and the kid who cheers when it drops.
  function putterAngle(T,phase){
    const u=wrap(T+phase,12);
    if(u<6)return .04;
    if(u<7.4)return .04-.62*smooth((u-6)/1.4);
    if(u<7.8)return -.58+.88*smooth((u-7.4)/.4);
    if(u<8.6)return .3-.26*smooth((u-7.8)/.8);
    return .04;
  }
  const hop=(T,a,b)=>Math.abs(Math.sin(T*a+b));

  // ---------- The rooftop biergarten ----------
  function roofPeople(){
    const o=rooftopPoint(0,0),du=rooftopPoint(1,0),dv=rooftopPoint(0,1);
    const U=[du[0]-o[0],du[1]-o[1]],V=[dv[0]-o[0],dv[1]-o[1]];
    const P=(u,v)=>rooftopPoint(u,v);
    const face=(a,b)=>Math.atan2(a*U[0]+b*V[0],a*U[1]+b*V[1]); // yaw for looking along (a of u, b of v)
    const plan=roofPlanLayout;
    // Tables: a party of two to six on the benches, some with kids.
    plan.tables.forEach(([u,v],ti)=>{
      const party=rnd('tb'+ti),size=2+Math.floor(rnd('ts'+ti)*5);
      const kids=size>=4&&rnd('tk'+ti)<.5?1+Math.floor(rnd('tn'+ti)*2):0;
      const seats=[];
      for(const side of [-1,1])for(const dv of [-2,0,2])seats.push([u+side*2.9,v+dv,-side]);
      seats.sort((a,b)=>rnd('o'+ti+a)-rnd('o'+ti+b));
      for(let i=0;i<size;i++){
        const [su,sv,toward]=seats[i],id='rt'+ti+'-'+i,kid=i>=size-kids;
        const [x,y]=P(su,sv);
        still(id,'roof',party+i*.02,kid?'kid':'adult',x,y,face(toward,0),{pose:'sit',seat:2.0,table:3.0,z:.4});
      }
    });
    // Mingling in the open rows between the tables.
    for(let k=0;k<7;k++)for(const [j,v] of [33.5,52.5,71.5,90.5].entries()){
      const u=124.75+17.5*k,id='rm'+k+'-'+j,rank=rnd(id);
      if(rank>.55)continue;
      for(const side of [-1,1]){
        const [x,y]=P(u,v+side*1.15);
        still(id+(side>0?'b':'a'),'roof',rank+(side>0?.01:0),rnd(id+'k')<.18&&side>0?'kid':'adult',x,y,face(0,-side),
          {pose:'drink',z:.4});
      }
    }
    // The line at the food and drink counters, and people leaning at the rails.
    for(const [i,[u,v]] of [[80.5,116.6],[83.4,116.6],[86.3,116.6],[82,113.6],[85,113.6],[96.4,116.6],[99.3,116.6],[97.8,113.6]].entries()){
      const [x,y]=P(u,v);still('rq'+i,'roof',.05+i*.09,'adult',x,y,face(0,1),{pose:'drink',z:.4});
    }
    for(const [i,v] of [22,41,66,88,104].entries()){
      const [x,y]=P(271.3,v);still('rn'+i,'roof',.1+i*.12,i===2?'kid':'adult',x,y,face(1,0),{pose:'drink',z:.4});
    }
    for(const [i,u] of [188,212,236,258].entries()){
      const [x,y]=P(u,112.7);still('re'+i,'roof',.15+i*.12,'adult',x,y,face(0,1),{pose:'drink',z:.4});
    }
    // Lounge sofas: two on each side of the low table.
    plan.lounges.forEach(([u,v],li)=>{
      for(const [i,[du2,dv2,toward]] of [[-.3,-3,1],[2,-3,1],[-.3,3,-1],[2,3,-1]].entries()){
        const [x,y]=P(u+du2,v+dv2),id='rl'+li+'-'+i;
        still(id,'roof',rnd('lo'+li)*.6+i*.04,'adult',x,y,face(0,toward),{pose:'sit',seat:1.8,table:2.35,z:.4});
      }
    });
    // Cornhole: a pair throwing, one watching.
    plan.games.forEach(([u,v],gi)=>{
      const rank=.1+gi*.15;
      for(const [i,[du2,dv2,dir,off]] of [[-6.4,2.2,1,0],[4.4,-2.2,-1,.5]].entries()){
        const [x,y]=P(u+du2,v+dv2);
        add({id:'rc'+gi+'-'+i,zone:'roof',rank:rank+i*.02,look:look('rc'+gi+'-'+i),at:[x,y],
          eval:T=>({x,y,yaw:face(dir,0),roof:true,z:.4,pose:'toss',aim:wrap(T*.2+gi*.31+off,1),bag:gi%2?roofColors.blue:roofColors.red})});
      }
      const [x,y]=P(u-1,v+5.8);still('rcw'+gi,'roof',rank+.04,gi%2?'kid':'adult',x,y,face(0,-1),{pose:'drink',z:.4});
    });
    // Servers and guests going up and down the aisles with drinks.
    const lanes=[[[112,12],[250,12]],[[250,111],[112,111]],[[118,12],[200,12]],[[236,111],[130,111]]];
    lanes.forEach((line,li)=>{
      for(let k=0;k<2;k++){
        const id='rw'+li+'-'+k,track=NeighborhoodMotion.makeTrack(line.map(([u,v])=>P(u,v))),phase=rnd(id)*300;
        add({id,zone:'roof',rank:.12+li*.2+k*.05,look:look(id),at:P(...line[0]),
          eval:T=>{
            const m=shuttle(track,T,3.1,7+4*rnd(id+'r'),phase),p=track.sample(m.s-k*2.6*m.dir,k?-1.1:1.1,m.dir);
            return {x:p.x,y:p.y,yaw:p.yaw,roof:true,z:.4,pose:'drink',moving:m.moving,speed:m.moving?3.1:0,walk:m.walked};
          }});
      }
    });
  }

  // ---------- The hillside ----------
  const pillowTop=(u,v)=>.35+3.4*Math.pow(Math.sin(Math.PI*(.04+u*.92))*Math.sin(Math.PI*(.04+v*.92)),.4);
  function hillPeople(){
    const site=social.activities;
    const toward=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1]);
    // Ticket and ice cream windows.
    const {ticket,iceCream}=site.checkIn;
    [[1048,1330.2],[1060,1330.2],[1072,1330.2],[1060.4,1333.6],[1072.5,1333.6]].forEach(([x,y],i)=>
      still('hq'+i,'hill',.05+i*.1,i%3===1?'kid':'adult',x,y,Math.PI,{pose:'drink'}));
    [[1054,1301.5],[1066,1302.3],[1066.5,1298.6]].forEach(([x,y],i)=>
      still('ht'+i,'hill',.1+i*.12,i===2?'kid':'adult',x,y,0,{pose:'stand'}));
    // Bounce pillows: kids bouncing about, parents at the edge.
    site.bounce.pillows.forEach((pillow,pi)=>{
      const count=pi?4:5;
      for(let k=0;k<count;k++){
        const id='hb'+pi+'-'+k,a=rnd(id+'a')*6.28,b=rnd(id+'b')*6.28,c=rnd(id+'c')*6.28;
        const at=hillQuad(pillow,.5,.5);
        add({id,zone:'hill',rank:.05+k*.14+pi*.03,look:look(id,rnd(id+'t')<.25?'teen':'kid'),at,
          eval:T=>{
            const u=.5+.3*Math.sin(T*.37+a),v=.5+.3*Math.sin(T*.29+b),p=hillQuad(pillow,u,v);
            return {x:p[0],y:p[1],yaw:T*.45+c,pose:'cheer',over:pillowTop(u,v)+hop(T,3.3,c)*2.2};
          }});
      }
      for(const [k,u] of [.28,.68].entries()){
        const [x,y]=hillQuad(pillow,u,-.12);
        still('hp'+pi+'-'+k,'hill',.1+k*.2+pi*.07,'adult',x,y,toward([x,y],hillQuad(pillow,u,.5)),{pose:'drink'});
      }
    });
    // Yard games on the gravel: cornhole in the middle and south strips, giant checkers, the gaga pit, giant blocks.
    const [west,middle,east,south]=site.games;
    for(const [si,strip] of [middle,south].entries()){
      const spots2=si?[[.27,.5,.14],[.71,.5,.78]]:[[.3,.5,.14],[.62,.5,.78]];
      spots2.forEach(([u,v,target],i)=>{
        const [x,y]=hillQuad(strip,u,v),goal=hillQuad(strip,target,v),id='hg'+si+'-'+i;
        add({id,zone:'hill',rank:.12+si*.2+i*.06,look:look(id,i&&si?'teen':'adult'),at:[x,y],
          eval:T=>({x,y,yaw:toward([x,y],goal),pose:'toss',aim:wrap(T*.2+si*.37+i*.5,1),bag:si?'#3f7ea6':'#c8443c'})});
      });
    }
    for(const [i,v] of [-.15,1.15].entries()){
      const [x,y]=hillQuad(south,.56,v);
      still('hk'+i,'hill',.3+i*.2,i?'kid':'adult',x,y,toward([x,y],hillQuad(south,.56,.5)),{pose:i?'cheer':'drink'});
    }
    for(const [i,v] of [.31,.69].entries()){
      const [x,y]=hillQuad(west,.5,v);
      still('hw'+i,'hill',.2+i*.25,'kid',x,y,toward([x,y],hillQuad(west,.5,v>.5?.88:.12)),{pose:'cheer'});
    }
    const pit=centerOf(east);
    for(let k=0;k<5;k++){
      const id='hv'+k,phase=rnd(id)*6.28,radius=2.6+rnd(id+'r')*2.2,speed=(rnd(id+'d')<.5?-1:1)*(4.5+2*rnd(id+'s'));
      add({id,zone:'hill',rank:.08+k*.15,look:look(id,'kid'),at:pit,
        eval:T=>{
          const w=speed/radius,a=phase+T*w,x=pit[0]+Math.cos(a)*radius,y=pit[1]+Math.sin(a)*radius;
          return {x,y,yaw:Math.atan2(-Math.sin(a)*Math.sign(w),Math.cos(a)*Math.sign(w)),pose:'run',moving:true,speed:Math.abs(speed),walk:Math.abs(speed)*T};
        }});
    }
    // Picnic tables.
    site.tables.forEach((p,ti)=>{
      const party=rnd('pt'+ti),size=2+Math.floor(rnd('ps'+ti)*3),kids=rnd('pk'+ti)<.45?1:0;
      const seats=hillAround(p,3.2,4,.9+ti*.4);
      seats.sort((a,b)=>rnd('po'+ti+a[0])-rnd('po'+ti+b[0]));
      for(let i=0;i<size;i++){
        const [x,y]=seats[i];
        still('hs'+ti+'-'+i,'hill',party*.8+i*.02,i>=size-kids?'kid':'adult',x,y,toward([x,y],p),{pose:'sit',seat:1.6,table:2.6});
      }
    });
    // The toddler area.
    const play=centerOf(site.toddler);
    for(let k=0;k<2;k++){
      const id='hd'+k,phase=rnd(id)*6.28;
      add({id,zone:'hill',rank:.1+k*.2,look:look(id,'tot'),at:play,
        eval:T=>{
          const a=phase+T*.13*(k?-1:1),r=5.4*(.7+.3*Math.sin(T*.07+phase)),x=play[0]+Math.cos(a)*r,y=play[1]+Math.sin(a)*r;
          return {x,y,yaw:Math.atan2(-Math.sin(a)*(k?-1:1),Math.cos(a)*(k?-1:1)),pose:'stand',moving:true,speed:1.6,walk:1.6*T};
        }});
    }
    still('hdp','hill',.12,'adult',play[0]-9,play[1]+11,toward([play[0]-9,play[1]+11],play),{pose:'drink'});
    // The tower slide's runout.
    const end=site.playground.slideEnd;
    for(let k=0;k<2;k++){
      const x=end[0]+(k?4.5:-3.5),y=end[1]+4+k*2.5;
      still('hr'+k,'hill',.15+k*.25,'kid',x,y,toward([x,y],end),{pose:'cheer'});
    }
    // The aerial trek: a few teens and kids crossing the bays, harnessed in.
    const {posts,bays,levels}=site.trek,seen=new Set();
    for(let k=0;k<9;k++){
      const bay=Math.floor(rnd('xb'+k)*bays.length),tier=k%2,key=bay+'/'+tier;
      if(seen.has(key))continue;
      seen.add(key);
      const ring=bays[bay].map(i=>posts[i]),turn=(bay+tier)%4;
      const from=hillLerp(ring[turn],ring[(turn+1)%4],.5),to=hillLerp(ring[(turn+2)%4],ring[(turn+3)%4],.5);
      const track=NeighborhoodMotion.makeTrack([from,to]),id='hx'+k,phase=rnd(id)*200;
      add({id,zone:'hill',rank:.1+k*.09,look:look(id,rnd(id+'t')<.5?'teen':'kid'),at:from,
        eval:(T,terrain)=>{
          const m=shuttle(track,T,1.7,3+3*rnd(id+'r'),phase),p=track.sample(m.s,0,m.dir);
          const base=ring.reduce((sum,q)=>sum+terrain(...q),0)/4;
          return {x:p.x,y:p.y,yaw:p.yaw,pose:'balance',moving:m.moving,speed:1.7,walk:m.walked,abs:base+levels[tier]+.6};
        }});
    }
    // The climbing net on the slope.
    const net=site.hillClimb.net;
    let flip=null;
    for(let k=0;k<3;k++){
      const id='hn'+k,u=.28+k*.22,phase=rnd(id)*120;
      add({id,zone:'hill',rank:.12+k*.17,look:look(id,'kid'),at:hillQuad(net,u,.5),
        eval:(T,terrain)=>{
          if(flip===null)flip=terrain(...hillQuad(net,.5,0))>terrain(...hillQuad(net,.5,1));
          const a=hillQuad(net,u,flip?1:0),b=hillQuad(net,u,flip?0:1);
          const track=NeighborhoodMotion.makeTrack([a,b]),m=shuttle(track,T,1.0,4,phase),p=track.sample(m.s,0,m.dir);
          return {x:p.x,y:p.y,yaw:p.yaw,pose:'climb',moving:m.moving,speed:1,walk:m.walked,over:.5,tilt:m.dir>0?-.2:0};
        }});
    }
    // The slides and the magic carpet.
    for(let lane=0;lane<3;lane++)for(let k=0;k<4;k++){
      const id='hl'+lane+'-'+k,phase=rnd(id)*160,tube=tubes[lane];
      add({id,zone:'hill',rank:.05+(lane*4+k)*.065,look:look(id,'kid'),at:social.slides[lane][0],
        eval:()=>null,slide:{lane,phase,tube}});
    }
    // Families walking the corridors between the play areas (the dashed "General Walking Corridor" bands on the sheet).
    hillCorridors.slice(0,2).forEach((path,ci)=>{
      const track=NeighborhoodMotion.makeTrack(path);
      for(let g=0;g<2;g++)for(let k=0;k<2;k++){
        const id='hc'+ci+'-'+g+'-'+k,phase=rnd('hcp'+ci+g)*500;
        add({id,zone:'hill',rank:.08+g*.2+ci*.1+k*.02,look:look(id,k?'kid':'adult'),at:path[0],
          eval:T=>{
            const m=shuttle(track,T,k?3.4:3,6+8*rnd(id+'r'),phase),side=(g?-1:1)*2.2,p=track.sample(m.s-k*3.3*m.dir,side,m.dir);
            return {x:p.x,y:p.y,yaw:p.yaw,pose:'stand',moving:m.moving,speed:3,walk:m.walked,over:.1};
          }});
      }
    });
    // Families on the greens.
    miniGolfPeople();
  }

  // Ride (about 9 s), run-out, back up the carpet, a short walk to the lane, a wait in line.
  function slideKid(spot,T){
    const {lane,phase,tube}=spot.slide;
    if(typeof SlideScene==='undefined')return null;
    const ride=9.5,coast=1.2,shift=3,line=4,first=SlideScene.laneAt(lane,0),liftTime=SlideScene.liftAt(lane,0).total/4.2;
    const cycle=ride+coast+liftTime+shift+line,u=wrap(T+phase,cycle);
    if(u<ride){
      const t=u/ride,s=first.length*(t*.18+.82*t*t),p=SlideScene.laneAt(lane,s);
      return {x:p.x,y:p.y,yaw:p.yaw,pose:'ride',tube,abs:p.floor,over:null,tilt:0};
    }
    if(u<ride+coast){
      const t=(u-ride)/coast,p=SlideScene.laneAt(lane,first.length+8*t*(2-t));
      return {x:p.x,y:p.y,yaw:p.yaw,pose:'ride',tube,abs:p.floor};
    }
    if(u<ride+coast+liftTime){
      // The carpet itself is only drawn during the ride game, so on the hill they simply walk up beside the slides.
      const p=SlideScene.liftAt(lane,(u-ride-coast)/liftTime);
      return {x:p.x,y:p.y,yaw:p.yaw,pose:'stand',abs:p.floor-.75,moving:true,speed:4.2,walk:(u-ride-coast)*4.2};
    }
    const waited=u-ride-coast-liftTime,top=SlideScene.laneAt(lane,-2.5),end=SlideScene.liftAt(lane,1);
    if(waited<shift){
      const t=smooth(waited/shift);
      return {x:mix(end.x,top.x,t),y:mix(end.y,top.y,t),yaw:top.yaw,pose:'stand',abs:mix(end.floor-.75,top.floor,t),moving:true,speed:3,walk:waited*3};
    }
    return {x:top.x,y:top.y,yaw:top.yaw,pose:'stand',abs:top.floor};
  }

  // ---------- Mini golf ----------
  function miniGolfPeople(){
    const {holes}=MiniGolf;
    holes.forEach((hole,i)=>{
      const [tx,ty]=hole.tee,[cx,cy]=hole.cup,id='gf'+i,phase=rnd(id)*12;
      const along=Math.atan2(cx-tx,cy-ty);
      // The putting swing runs sideways to the player, toward the cup: turn the body a quarter.
      const yaw=Math.atan2(cy-ty,-(cx-tx));
      const over=(x,y,terrain)=>typeof golfSurface==='function'?golfSurface()(hole,x,y)-terrain(x,y):0;
      add({id,zone:'hill',rank:.04+i*.1,look:look(id,i%3===2?'teen':'adult'),at:[tx,ty],
        eval:(T,terrain)=>({x:tx,y:ty,yaw,pose:'putt',aim:putterAngle(T,phase),over:over(tx,ty,terrain)})});
      // Someone waiting their turn: a kid who cheers when the ball drops.
      const dx=Math.cos(along),dy=-Math.sin(along);
      for(const lateral of [2.1,-2.1,3.4,-3.4]){
        const x=tx+dx*lateral,y=ty+dy*lateral;
        if(!MiniGolf.inRing([x,y],hole.outline))continue;
        const kid='gk'+i;
        add({id:kid,zone:'hill',rank:.04+i*.1+.02,look:look(kid,'kid'),at:[x,y],
          eval:(T,terrain)=>{
            const u=wrap(T+phase,12);
            return {x,y,yaw:Math.atan2(tx-x,ty-y),pose:u>8.6&&u<10.6?'cheer':'stand',over:over(x,y,terrain)};
          }});
        break;
      }
    });
    // Families walking from each cup to the next tee.
    if(typeof golfWalks==='undefined')return;
    golfWalks.forEach((path,i)=>{
      const track=NeighborhoodMotion.makeTrack(path),phase=rnd('gw'+i)*400;
      for(let k=0;k<2;k++){
        const id='gw'+i+'-'+k;
        add({id,zone:'hill',rank:.1+i*.09+k*.03,look:look(id,k?'kid':'adult'),at:path[0],
          eval:T=>{
            const m=shuttle(track,T,k?3.3:2.9,8+6*rnd(id+'r'),phase),p=track.sample(m.s-k*3.1*m.dir,0,m.dir);
            return {x:p.x,y:p.y,yaw:p.yaw,pose:'stand',moving:m.moving,speed:3,walk:m.walked,over:.15};
          }});
      }
    });
  }

  function build(){
    spots=[];
    roofPeople();
    hillPeople();
  }

  /* People for one frame. `eye` is where the viewer is, `terrain` the ground height function, `visible` the
     renderer's cull test and `budget` the walker share the graphics setting allows (0 to 1). */
  function sample(T,eye,terrain,visible,budget=1){
    if(!spots)build();
    const env=typeof WorldEnv!=='undefined'?WorldEnv.get():null;
    const hour=neighborhoodHour();
    // Rain and snow clear the lawns and thin the rooftop; the hill also needs daylight.
    const weather=env?clamp(1-1.7*(env.rain||0)-1.7*(env.snow||0)-.3*(env.fog||0),0,1):1;
    const daylight=env?clamp((env.day-.1)/.4,0,1):1;
    const crowd={roof:curve(roofCurve,hour)*.6*weather*budget,hill:curve(hillCurve,hour)*.95*weather*daylight*budget};
    let roofZ=null;
    const found=[];
    for(const spot of spots){
      if(spot.rank>=crowd[spot.zone])continue;
      const d=Math.hypot(eye[0]-spot.at[0],eye[1]-spot.at[1]);
      if(d>520)continue;
      found.push([d,spot]);
    }
    found.sort((a,b)=>a[0]-b[0]);
    const actors=[];
    for(const [d,spot] of found){
      if(actors.length>=170)break;
      const a=spot.slide?slideKid(spot,T):spot.eval(T,terrain);
      if(!a)continue;
      const {scale}=spot.look,ground=terrain(a.x,a.y);
      let lift=0;
      if(a.roof){
        roofZ??=(layers.terrain&&elevationMode===elevationModes[0]?social.source.baseline-gradeDatum
          :terrain(...centerOf(social.plan.building)))+social.wallHeight;
        lift=roofZ+(a.z||0)-ground;
      }else if(a.abs!==undefined)lift=a.abs-ground;
      else lift=a.over||0;
      if(!visible([a.x,a.y,ground+lift+3],5))continue;
      const run=a.pose==='run';
      actors.push({id:spot.id,x:a.x,y:a.y,yaw:a.yaw,kind:'walk',...spot.look,pose:run?undefined:a.pose,
        seat:a.seat&&a.seat/scale,table:a.table&&a.table/scale,aim:a.aim,bag:a.bag,tube:a.tube,clock:T,
        bumpLift:lift,bumpTilt:a.tilt||0,moving:Boolean(a.moving),speed:a.speed||0,
        step:(a.walk||0)*(run?3.4:2.7)+(a.moving?0:rnd(spot.id+'st')*6),far:d>115});
    }
    return actors;
  }
  return {sample,curve,roofCurve,hillCurve,get count(){if(!spots)build();return spots.length;}};
})();
