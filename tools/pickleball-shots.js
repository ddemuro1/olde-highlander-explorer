#!/usr/bin/env node
/* Scenario checks for site/js/pickleball.js: spin flight and bounce, net clearance with spin, and the
   special shots (third-shot drop, reset block, around the post, Erne). Exits non-zero on a failure.
   node tools/pickleball-shots.js [--verbose] */
const fs=require('fs'),path=require('path'),vm=require('vm');
const verbose=process.argv.includes('--verbose');
const file=path.join(__dirname,'..','site','js','pickleball.js');
const context={console,Math,Number,Object,Set,Map,Array,Infinity,NaN,isFinite};
vm.createContext(context);
vm.runInContext(fs.readFileSync(file,'utf8')+'\n;globalThis.Pickleball=Pickleball;globalThis.PickleballPose=PickleballPose;',context,{filename:file});
const {Pickleball,PickleballPose}=context;
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
let failures=0;
function check(name,ok,detail){
  if(!ok)failures++;
  console.log((ok?'ok   ':'FAIL ')+name+(detail&&(verbose||!ok)?'  ('+detail+')':''));
}
const step=1/120;

// Fly a ball to its first bounce (or the net plane), returning the bounce spot and the peak height.
function fly(engine,until='bounce'){
  const b=engine.state.ball,{advance,bounce,radius}=engine.physics;
  let peak=b.z,crossed=null,landed=null,after=null;
  for(let i=0;i<600;i++){
    const oldY=b.y,oldZ=b.z;advance(b,step);
    peak=Math.max(peak,b.z);
    if((oldY<0)!==(b.y<0)&&!crossed)crossed={x:b.x,z:oldZ+(b.z-oldZ)*(-oldY/(b.y-oldY))};
    if(b.z<=radius&&b.vz<0){
      if(landed){after={x:b.x,y:b.y};break;}
      landed={x:b.x,y:b.y,vx:b.vx,vy:b.vy};bounce(b);
      landed.up=b.vz;landed.speed=Math.hypot(b.vx,b.vy);
      if(until==='bounce')break;
    }
  }
  return {peak,crossed,landed,after};
}
function engineAt(seed=3){
  const engine=Pickleball.match('match',rng(seed),{assist:'full',level:'club'});
  engine.state.phase='rally';
  return engine;
}

// 1. Spin flight lands on target and changes the arc and the bounce.
{
  const results={};
  for(const [name,spin] of [['topspin',.5],['flat',0],['slice',-.36]]){
    const engine=engineAt();
    engine.physics.launch(0,{x:0,y:-20,z:2.4},[3,18],{label:'Drive',speed:37,depth:18,flight:.78,spin},.8,3,1.0);
    results[name]=fly(engine,'second');
  }
  for(const [name,r] of Object.entries(results))
    check(name+' drive lands where aimed',Math.abs(r.landed.x-3)<.25&&Math.abs(r.landed.y-18)<.4,
      `landed ${r.landed.x.toFixed(2)},${r.landed.y.toFixed(2)}`);
  check('topspin flies a higher, dipping arc than slice for the same flight time',results.topspin.peak>results.slice.peak+.5,
    `peaks ${results.topspin.peak.toFixed(2)} vs ${results.slice.peak.toFixed(2)}`);
  check('topspin kicks up and forward off the bounce',results.topspin.landed.up>results.flat.landed.up&&
    results.topspin.landed.speed>results.flat.landed.speed,`up ${results.topspin.landed.up.toFixed(1)} vs ${results.flat.landed.up.toFixed(1)}`);
  check('slice stays low and checks up',results.slice.landed.up<results.flat.landed.up&&results.slice.landed.speed<results.flat.landed.speed,
    `up ${results.slice.landed.up.toFixed(1)}, speed ${results.slice.landed.speed.toFixed(1)}`);
}

// 2. safeFlight clears the tape by its margin for every spin.
{
  let worst=Infinity,detail='';
  for(const spin of [-.4,-.2,0,.2,.4,.55])for(const [fx,fy,fz,tx,ty] of [[0,-20,2.2,4,18],[3,-8,1.6,-5,6],[-6,-21,1.2,7,4.5]]){
    const engine=engineAt(),{safeFlight,launch,netHeight,radius}=engine.physics;
    const from={x:fx,y:fy,z:fz},margin=.2,t=safeFlight(from,tx,ty,margin,spin);
    if(!t)continue;
    launch(0,from,[tx,ty],{label:'Drive',speed:30,depth:ty,flight:.5,spin},.7,3,t);
    const r=fly(engine);
    const gap=r.crossed.z-radius-netHeight(r.crossed.x)-margin;
    if(gap<worst){worst=gap;detail=`spin ${spin}, from ${fx},${fy}`;}
  }
  check('safeFlight clears the net by its margin with spin',worst>-.03,`worst ${worst.toFixed(3)} ft at ${detail}`);
}

// Drive a full exchange: the opponent's ball comes in, the player presses a shot and releases at contact.
function play(setup,{shot='drive',release=0,dive=null,ticks=400,when=null}={}){
  const engine=engineAt(setup.seed??5),{state}=engine;
  Object.assign(state.players[0],setup.player,{vx:0,vy:0});
  Object.assign(state.players[1],setup.cpu??{x:0,y:12},{vx:0,vy:0});
  engine.physics.launch(1,setup.from,setup.target,setup.shotType,setup.power??.6,setup.stroke??3,setup.flight);
  if(setup.mark)Object.assign(state.ball,setup.mark);
  state.shot=shot;
  let pressed=false,swing=null,feedback='';
  for(let i=0;i<ticks;i++){
    const b=state.ball;
    if(dive&&dive(state)&&!pressed){engine.dive();pressed=true;}
    if(!dive&&!pressed&&b.hitter===1&&(!when||when(state))){engine.hitDown();pressed=true;}
    if(!dive&&pressed&&state.preparePose&&state.meter?.armed&&state.preparePose.secondsLeft<=release)engine.hitUp();
    const before=b.hitter;
    engine.tick(step);
    if(state.feedback)feedback=state.feedback;
    if(before===1&&state.ball.hitter===0&&!swing){swing={ball:state.ball,feedback:state.feedback,message:state.message};break;}
    if(state.phase!=='rally')break;
  }
  if(!swing)return {swing:null,message:state.message,feedback:state.message};
  // Follow the player's shot to its first bounce on the far side, watching for the net.
  const b=swing.ball,{advance,netHeight,radius}=engine.physics;
  let net=false,land=null,lowest=Infinity;
  for(let i=0;i<500;i++){
    const oldY=b.y,oldZ=b.z;advance(b,step);
    if((oldY<0)!==(b.y<0)){
      const z=oldZ+(b.z-oldZ)*(-oldY/(b.y-oldY)),x=b.x;
      lowest=z-netHeight(x);
      if(Math.abs(x)<=11.3&&z-radius<netHeight(x))net=true;
      swing.crossX=x;
    }
    if(b.z<=radius&&b.vz<0){land={x:b.x,y:b.y};break;}
  }
  return {...swing,net,land,lowest};
}
const cpuDrive={label:'Drive',speed:37,depth:18,flight:.78,spin:.36},cpuDink={label:'Dink',speed:17,depth:4.15,flight:.88,spin:.04};

// 3. Third-shot drop from the baseline lands in the kitchen.
{
  const r=play({player:{x:1,y:-21},from:{x:-1,y:19,z:2.2},target:[1.3,19.2],shotType:cpuDrive,flight:1.15,stroke:1},{shot:'dink'});
  check('third-shot drop is played from deep',r.ball&&r.ball.special==='drop',r.feedback||r.message);
  check('drop clears the net and lands in the kitchen',r.land&&!r.net&&r.land.y>0&&r.land.y<7,
    r.land?`landed ${r.land.x.toFixed(1)},${r.land.y.toFixed(1)}`:'no landing');
}
// 4. Reset block on a hard volley.
{
  const r=play({player:{x:0,y:-9.5},from:{x:1,y:9,z:3.2},target:[0,17],shotType:cpuDrive,flight:.62,stroke:4},{shot:'dink'});
  check('dink on a hard volley becomes a reset',r.ball&&r.ball.special==='reset',r.feedback||r.message);
  check('reset drops into the kitchen',r.land&&!r.net&&r.land.y>0&&r.land.y<7,r.land?`landed ${r.land.y.toFixed(1)}`:'no landing');
}
// 5. Around the post on a wide angled dink.
{
  const r=play({player:{x:11.6,y:-8.6},cpu:{x:-2,y:7.5},from:{x:-2,y:7.5,z:1.6},target:[9.4,4.2],shotType:cpuDink,flight:1.0,stroke:4},{shot:'drive'});
  check('drive on a ball wide of the post goes around it',r.ball&&r.ball.special==='atp',r.feedback||r.message);
  check('around-the-post shot passes outside the post and lands in',r.land&&!r.net&&Math.abs(r.crossX)>11.3&&
    Math.abs(r.land.x)<=10.12&&r.land.y>0&&r.land.y<=22.12,r.land?`crossed at x ${r.crossX?.toFixed(2)}, landed ${r.land.x.toFixed(2)},${r.land.y.toFixed(1)}`:'no landing');
}
// 6. Erne: leap around the kitchen corner to volley a wide ball.
{
  const r=play({player:{x:8.4,y:-7.7},cpu:{x:-3,y:8},from:{x:-3,y:8,z:2.6},target:[13.5,7.5],shotType:cpuDrive,flight:.95,stroke:4},
    {dive:state=>state.ball.y<4});
  check('Q at the kitchen line on a wide volley plays an Erne',r.ball&&r.ball.special==='erne',r.feedback||r.message);
  check('Erne lands in the opponent court',r.land&&!r.net&&Math.abs(r.land.x)<=10.12&&r.land.y>0&&r.land.y<=22.12,
    r.land?`landed ${r.land.x.toFixed(1)},${r.land.y.toFixed(1)}`:'no landing');
}
// 6a. The adaptive opponent: it reads a habit, leans on it, and changes a losing game plan.
{
  const engine=engineAt(5),{state}=engine,sc=engine.scouting;
  state.mode='match';state.level='pro';
  for(let i=0;i<12;i++)sc.shot(6,i%3?'drive':'lob',false);
  const h=sc.habits();
  check('the opponent reads a habit after a few shots',h.known&&h.side>.8&&h.lob>.25,JSON.stringify(h));
  check('it watches for the habitual lob',sc.playStyle(1).lobWatch>.3,sc.playStyle(1).lobWatch);
  const before=state.aiPlan.id;
  for(let i=0;i<8&&state.aiPlan.id===before;i++)sc.review(true);
  check('a losing game plan is changed',state.aiPlan.id!==before&&state.aiNote&&/Opponent/.test(state.aiNote.text),state.aiPlan.id+' · '+state.aiNote?.text);
  check('the plan shapes its play',JSON.stringify(sc.playStyle(1))!==JSON.stringify(sc.playStyle(0)),state.aiPlan.id);
}
// 6b. Gets: sprinting back on a lob over your head plays a flick or tweener facing the back fence; a short angle
// a stride out of reach is lunged for; after the point the ball keeps bouncing; a ball into the net shakes it.
{
  const lob={label:'Lob',speed:22,depth:20,flight:1.5,spin:-.12},results=[];
  for(const [depth,px,flight,sprint] of [[19,0,1.4,true],[18,-2,1.3,true],[19,0,1.4,false],[13.5,0,1.4,false]]){
    const engine=engineAt(5),{state}=engine;
    Object.assign(state.players[0],{x:px,y:-8.5,vx:0,vy:0});Object.assign(state.players[1],{x:0,y:12});
    engine.physics.launch(1,{x:0,y:8,z:2},[1,depth],lob,.6,4,flight);
    state.shot='drive';engine.down.add('s');if(sprint)engine.down.add('shift');
    let pressed=false,special=null,turn=0;
    for(let i=0;i<500;i++){
      if(!pressed&&state.ball.bounces){engine.hitDown();pressed=true;}
      if(state.preparePose)engine.down.delete('s');
      if(pressed&&state.preparePose&&state.meter?.armed&&state.preparePose.secondsLeft<=0)engine.hitUp();
      engine.tick(step);
      if(state.ball.hitter===0){special=state.ball.special;turn=Math.abs(state.players[0].anim.turn);break;}
      if(state.phase!=='rally')break;
    }
    results.push({special,turn,land:state.ball.land});
  }
  check('sprinting back on a lob over your head plays a flick or a tweener, facing the back fence',
    results.slice(0,2).every(r=>/flick|tweener/.test(r.special)&&r.turn>2.6),results.map(r=>r.special+' turn '+r.turn.toFixed(2)).join(', '));
  check('the flick or tweener goes back deep into the opponent court',results.slice(0,2).every(r=>r.land[1]>8&&r.land[1]<22&&Math.abs(r.land[0])<10),
    results.map(r=>r.land.map(v=>v.toFixed(1)).join(',')).join(' · '));
  check('running back without sprinting plays one too',/flick|tweener/.test(results[2].special??''),results[2].special);
  check('a lob that does not get over your head is an ordinary shot',!/flick|tweener/.test(results[3].special??''),results[3].special);
}
{
  // A short dink angled away from a player at the kitchen line, a stride beyond a set stance.
  const r=play({player:{x:-2,y:-8.5},cpu:{x:2,y:8},from:{x:2,y:8,z:1.6},target:[8,3.6],shotType:cpuDink,flight:.9,stroke:4},{shot:'dink'});
  check('a short angle a stride out of reach is lunged for',r.message&&/Lunge|lunge/.test(r.message+r.feedback),r.feedback+' | '+r.message);
}
// 6b2. Volleying at the kitchen line, no foot (shoe tip included) touches the kitchen, in the footwork or the drawn pose.
{
  let worst=Infinity,poseWorst=Infinity,volleyed=false;
  for(const x of [-2,0,2.5]){
    const engine=engineAt(9),{state}=engine;
    Object.assign(state.players[0],{x,y:-7.45,vx:0,vy:0});Object.assign(state.players[1],{x:0,y:8,vx:0,vy:0});
    engine.physics.launch(1,{x:0,y:8,z:3},[x+1.4,15],cpuDrive,.8,4,.75);
    state.shot='drive';engine.hitDown();
    for(let i=0;i<150&&state.phase==='rally';i++){
      if(state.preparePose&&state.meter?.armed&&state.preparePose.secondsLeft<=.015)engine.hitUp();
      engine.tick(step);
      const p=state.players[0];
      if(state.ball.hitter===0&&!state.ball.bounces)volleyed=true;
      if(p.anim?.guard){
        for(const f of p.anim.feet)worst=Math.min(worst,-f.y);
        const pose=PickleballPose.sample(p,1,state.clock,state.preparePose);
        for(const [,,foot] of pose.legs)poseWorst=Math.min(poseWorst,-p.y-foot[1]-pose.toe[1]*1.05);
      }
    }
  }
  check('volleying at the kitchen line keeps both feet behind it (footwork)',volleyed&&worst>=7.4,'closest foot '+worst.toFixed(2)+' ft from the net');
  check('and the drawn shoe tips stay off the line (7.08 ft)',poseWorst>=7.08,'closest toe '+poseWorst.toFixed(2)+' ft');
}
// 6b3. Lobbing a player at the net: a perfect lob mostly gets over (they let it bounce), a poor one is smashed.
{
  const lob=(level,quality)=>{
    let air=0;
    for(let seed=1;seed<=40;seed++){
      const engine=Pickleball.match('match',rng(seed),{assist:'full',level}),{state}=engine;
      state.phase='rally';
      Object.assign(state.players[0],{x:0,y:-8.5,vx:0,vy:0});Object.assign(state.players[1],{x:(seed%3-1)*2,y:8,vx:0,vy:0});
      state.players[1].plan.net=true;
      engine.physics.launch(0,{x:0,y:-8,z:2.4},[(seed%5-2)*2,18.5+(seed%4)*.6],Pickleball.shots.lob,.75,4);
      state.ball.lobQuality=quality;
      let bounced=null;
      for(let i=0;i<600&&state.phase==='rally'&&state.ball.hitter===0;i++){const b=state.ball;engine.tick(step);if(state.ball.hitter===1)bounced=b.bounces;}
      if(bounced===0)air++;
    }
    return air/40;
  };
  const perfectClub=lob('club',1),perfectPro=lob('pro',1),poorClub=lob('club',.15),goodElite=lob('elite',.55);
  check('a perfect lob over a club or pro player at the net mostly gets over (they let it bounce)',perfectClub<.15&&perfectPro<.4,
    'taken in the air: club '+perfectClub.toFixed(2)+', pro '+perfectPro.toFixed(2));
  check('a poor lob is smashed, and an elite player handles a good one',poorClub>.7&&goodElite>.75,'poor vs club '+poorClub.toFixed(2)+', good vs elite '+goodElite.toFixed(2));
}
// 6b4. A sharp angle that carries wide of the post: the assist takes the player out there for an around-the-post shot.
{
  const results=[4,6.5,8].map(x=>{
    const engine=engineAt(5),{state}=engine;
    Object.assign(state.players[0],{x,y:-8.5,vx:0,vy:0});Object.assign(state.players[1],{x:-3,y:8,vx:0,vy:0});
    engine.physics.launch(1,{x:-3,y:8,z:1.5},[9.4,4.8],cpuDink,.4,4,.95);
    const b0=state.ball;state.shot='dink';engine.hitDown();
    for(let i=0;i<300&&state.ball===b0&&state.phase==='rally';i++){if(state.preparePose&&state.meter?.armed&&state.preparePose.secondsLeft<=.01)engine.hitUp();engine.tick(step);}
    return state.ball.special+' from x '+x;
  });
  check('a sharp angle running wide of the post is played around the post',results.every(r=>r.startsWith('atp')),results.join(', '));
}
// 6c. Heavy balls and sitters: a perfect shot owes a weak reply unless it is matched; a sitter can be put away.
{
  const rally={player:{x:1,y:-19},from:{x:-1,y:19,z:2.2},target:[1.3,19.2],shotType:cpuDrive,flight:1.15,stroke:3};
  const sitter=play({...rally,mark:{sitter:true}},{shot:'drive'});
  check('a clean drive on a sitter is a put-away that lands in',sitter.ball?.special==='putaway'&&sitter.ball.replyQuality==='putaway'&&sitter.land&&!sitter.net&&
    sitter.land.y>0&&sitter.land.y<=22&&Math.abs(sitter.land.x)<=10,sitter.feedback+' | '+(sitter.land&&sitter.land.y.toFixed(1)));
  const matched=play({...rally,mark:{heavy:.75}},{shot:'drive',release:.015});
  check('a perfect reply to a heavy ball turns it around (weak reply owed, "Matched")',matched.ball?.replyQuality==='weak'&&/Matched/.test(matched.feedback),matched.feedback);
  const pressed=play({...rally,mark:{heavy:.75}},{shot:'drive',release:.08});
  check('a good but not perfect reply to a heavy ball is no longer a strong one',pressed.ball&&pressed.ball.replyQuality!=='strong'&&pressed.ball.replyQuality!=='weak',
    pressed.feedback+' · reply '+pressed.ball?.replyQuality);
  const plain=play(rally,{shot:'drive',release:.08});
  check('the same good reply to an ordinary ball is a strong one',plain.ball?.replyQuality==='strong',plain.feedback+' · reply '+plain.ball?.replyQuality);
  // The opponent answering a perfect drive: mostly a floating sitter, sometimes matched with a heavy ball.
  let sitters=0,heavies=0,tries=0;
  for(let seed=1;seed<=120;seed++){
    const engine=Pickleball.match('match',rng(seed),{assist:'full',level:'club'}),{state}=engine;
    state.phase='rally';
    Object.assign(state.players[0],{x:0,y:-18,vx:0,vy:0});Object.assign(state.players[1],{x:0,y:19,vx:0,vy:0});
    engine.physics.launch(0,{x:0,y:-18,z:2.2},[(seed%5-2)*1.5,18],cpuDrive,.7,3,1.1);
    state.ball.replyQuality='weak';
    for(let i=0;i<500&&state.phase==='rally'&&state.ball.hitter===0;i++)engine.tick(step);
    if(state.ball.hitter===1){tries++;if(state.ball.sitter)sitters++;if(state.ball.heavy)heavies++;}
  }
  check('a club opponent answers a perfect shot mostly with a sitter, sometimes matching it with a heavy ball',
    tries>80&&sitters/tries>.4&&heavies/tries>.1&&heavies<sitters,sitters+' sitters, '+heavies+' heavy of '+tries);
}
{
  const engine=engineAt(5),{state}=engine;
  Object.assign(state.players[1],{x:2,y:14});
  engine.physics.launch(0,{x:-2,y:-12,z:1.8},[1,15],{label:'Drive',speed:40,depth:15,flight:.5,spin:0},.9,4,.42);
  for(let i=0;i<120&&state.phase==='rally';i++)engine.tick(step);
  const at=[state.ball.x,state.ball.y,state.ball.z];
  for(let i=0;i<60;i++)engine.tick(step);
  check('a ball into the net shakes it and drops back on the hitter\'s side',state.netHit&&state.netHit.dir===1&&state.ball.y<0&&state.ball.y>-6,
    state.netHit?`ball at ${state.ball.y.toFixed(2)}`:'no net hit');
  check('after the point the ball keeps moving',Math.hypot(state.ball.x-at[0],state.ball.y-at[1],state.ball.z-at[2])>.2);
  for(let i=0;i<1200;i++)engine.tick(step);
  check('and comes to rest on the court',state.ball.rest&&state.ball.z<.2,`z ${state.ball.z.toFixed(2)}`);
  state.after=1;engine.hitDown();
  check('the next point starts with the old ball picked up',state.phase==='ready'&&!state.ball&&!state.netHit);
}
// 7. Scoring: decide rallies by having the loser hit the ball out, and check the score, the serve and the court.
function decide(engine,winner){
  const {state}=engine,loser=1-winner;
  if(state.phase==='point'){state.after=1;engine.hitDown();}
  if(state.phase==='ready'){
    // Serve side check: the server stands right (their right) on even scores, left on odd ones.
    const server=state.players[state.server],even=state.score[state.server]%2===0;
    const right=state.server===0?server.x>0:server.x<0;
    if(right!==even)serveSideErrors++;
    state.serveMeter=null;
  }
  state.phase='rally';
  const p=state.players[loser],side=loser===0?1:-1;
  engine.physics.launch(loser,{x:p.x,y:p.y+side,z:2.4},[16,12],{label:'Drive',speed:37,depth:12,flight:.78,spin:0},.7,3,.9);
  for(let i=0;i<400&&state.phase==='rally';i++)engine.tick(step);
}
let serveSideErrors=0;
{
  const engine=Pickleball.match('match',rng(9),{scoring:'sideout11'}),{state}=engine;
  state.phase='point';state.after=1;
  decide(engine,1);
  check('side-out: losing your serve passes it without a point',state.score.join('-')==='0-0'&&state.server===1);
  decide(engine,1);
  check('side-out: the server scores',state.score.join('-')==='0-1'&&state.server===1);
  for(let i=0;i<12;i++)decide(engine,0);
  check('side-out: a game to 11 ends the match',state.phase==='done'&&state.score[0]===11,`score ${state.score.join('-')}, phase ${state.phase}`);
}
{
  const engine=Pickleball.match('match',rng(9),{scoring:'rally15'}),{state}=engine;
  state.phase='point';state.after=1;
  decide(engine,1);
  check('rally scoring: every rally scores, and the winner takes the serve',state.score.join('-')==='0-1'&&state.server===1);
  decide(engine,0);
  check('rally scoring: the receiver can score',state.score.join('-')==='1-1'&&state.server===0);
  for(let i=0;i<13;i++){decide(engine,0);decide(engine,1);}
  check('rally scoring: win by two (14-14 plays on)',state.phase!=='done'&&state.score.join('-')==='14-14',state.score.join('-'));
  decide(engine,0);decide(engine,0);
  check('rally scoring: 16-14 wins the game to 15',state.phase==='done'&&state.score.join('-')==='16-14',state.score.join('-'));
}
{
  const engine=Pickleball.match('match',rng(9),{scoring:'rally15',length:'three'}),{state}=engine;
  state.phase='point';state.after=1;
  for(let i=0;i<15;i++)decide(engine,0);
  check('best of 3: winning the first game starts the second',state.phase!=='done'&&state.games.join('-')==='1-0'&&state.score.join('-')==='0-0'&&state.server===1,
    `games ${state.games.join('-')}, score ${state.score.join('-')}, server ${state.server}`);
  for(let i=0;i<15;i++)decide(engine,1);
  for(let i=0;i<15;i++)decide(engine,0);
  check('best of 3: two games win the match',state.phase==='done'&&state.games.join('-')==='2-1',state.games.join('-'));
}
check('the server always starts from the correct side (right on even scores)',serveSideErrors===0,`${serveSideErrors} wrong`);
// 7b. Doubles: 0-0-2 start, second server, side outs, the serving team swapping courts, the receiver diagonal.
{
  const engine=Pickleball.match('match',rng(9),{scoring:'sideout11',format:'doubles'}),{state}=engine;
  const call=()=>state.score[state.server]+'-'+state.score[1-state.server]+'-'+state.serverNumber;
  let placement=0;
  const decideD=winner=>{
    decide(engine,winner);
    state.after=1;engine.hitDown();
    // Server in its own court; the receiver diagonally across at the baseline, the receiver's partner at the kitchen.
    const server=state.players[state.serverPlayer],receivers=state.players.filter(o=>o.team!==state.server);
    const receiver=receivers.find(o=>Math.sign(o.x)===-Math.sign(server.x)),other=receivers.find(o=>o!==receiver);
    if(!receiver||Math.abs(receiver.y)<20||Math.abs(other.y)>9||Math.abs(server.y)<20)placement++;
    state.phase='point';state.after=1;
  };
  state.phase='point';state.after=1;
  check('doubles: four players, and a game starts at 0-0-2 with you serving',state.players.length===4&&call()==='0-0-2'&&state.serverPlayer===0,call());
  decideD(0);
  check('doubles: the serving team scores and swaps courts',call()==='1-0-2'&&state.serverPlayer===0&&state.right[0]===2,call());
  decideD(1);
  check('doubles: at 0-0-2 a lost rally is a side out to the opponents\' right-court player',
    state.server===1&&call()==='0-1-1'&&state.serverPlayer===state.right[1],call()+' server '+state.serverPlayer);
  const first=state.serverPlayer;
  decideD(0);
  check('doubles: losing with the first server passes the serve to the partner',state.server===1&&call()==='0-1-2'&&state.serverPlayer===(first===1?3:1),call());
  decideD(0);
  check('doubles: losing with the second server is a side out (your partner, now on the right, serves)',
    state.server===0&&call()==='1-0-1'&&state.serverPlayer===2,call()+' server '+state.serverPlayer);
  for(let i=0;i<6;i++)decideD(i%3?0:1);
  check('doubles: the server and receiver stand in the right places every point',placement===0,`${placement} wrong`);
}
{
  // Down the middle the player with the forehand there takes it; otherwise whoever covers that half.
  const engine=Pickleball.match('match',rng(9),{format:'doubles'}),{state}=engine;
  const owner=x=>{
    Object.assign(state.players[0],{x:4.5,y:-16,vx:0,vy:0});Object.assign(state.players[2],{x:-4.5,y:-16,vx:0,vy:0});
    state.phase='rally';
    engine.physics.launch(1,{x:0,y:16,z:2.5},[x,15],{label:'Drive',speed:30,depth:15,flight:.9,spin:0},.6,3,1.1);
    return state.ball.owner;
  };
  check('doubles: a ball down the middle goes to the forehand there (the left player)',owner(0)===2,'owner '+owner(0));
  check('doubles: a ball to either half goes to the player covering it',owner(-7)===2&&owner(7)===0,`left ${owner(-7)}, right ${owner(7)}`);
}
// 7c. Doubles phase 3: calls, hand battles, who is a woman, and the feet planted under the body at each serve.
{
  const engine=Pickleball.match('match',rng(9),{format:'doubles'}),{state}=engine;
  check('doubles: one man and one woman on each team',state.players.map(p=>p.figure).join('')==='mmff');
  const set=()=>{
    Object.assign(state.players[0],{x:4.5,y:-16,vx:0,vy:0});Object.assign(state.players[2],{x:-4.5,y:-16,vx:0,vy:0});
    state.phase='rally';
  };
  set();engine.physics.launch(1,{x:0,y:16,z:2.5},[-7,15],{label:'Drive',speed:30,depth:15,flight:.9,spin:0},.6,3,1.1);
  const before=state.ball.owner;engine.callBall();
  check('doubles: calling "Mine!" takes a ball the partner would play',before===2&&state.ball.owner===0&&state.calls.some(c=>c.player===0&&c.text==='Mine!'));
  engine.callBall();
  check('doubles: calling "Yours!" leaves it to the partner',state.ball.owner===2&&state.calls.some(c=>c.player===0&&c.text==='Yours!'));
  set();engine.physics.launch(1,{x:0,y:16,z:2.5},[4.5,20],{label:'Lob',speed:22,depth:20,flight:1.5,spin:-.12},.6,3,1.5);
  Object.assign(state.players[0],{y:-8});Object.assign(state.players[2],{y:-8});state.ball.owner=0;engine.callBall();
  check('doubles: "Yours!" on a lob over your head is a switch',state.ball.owner===2&&state.calls.some(c=>c.player===0&&c.text==='Switch!'));
  // A hard drive between two players at the kitchen line starts a hand battle; a hard volley back continues it.
  for(const [i,[x,y]] of [[0,[3,-8]],[1,[-3,8]],[2,[-3,-8]],[3,[3,8]]])Object.assign(state.players[i],{x,y});
  state.phase='rally';
  engine.physics.launch(1,{x:-3,y:8,z:3,bounces:1},[3,8],{label:'Drive',speed:37,depth:8,flight:.78,spin:.36},.95,4,.5,1);
  const first=state.ball.battle;
  engine.physics.launch(0,{...state.ball,x:3,y:-8,z:3},[-3,8],{label:'Drive',speed:37,depth:8,flight:.78,spin:.36},.9,5,.45,0);
  check('doubles: a hard drive at the net starts a hand battle and a hard volley back continues it',first===1&&state.ball.battle===2,`battle ${first}, then ${state.ball.battle}`);
  engine.physics.launch(1,{...state.ball,x:-3,y:8,z:2},[3,4],{label:'Dink',speed:17,depth:4,flight:.88,spin:0},.3,6,.9,1);
  check('doubles: a soft block ends the hand battle',!state.ball.battle);
}
{
  const engine=Pickleball.match('match',rng(9),{format:'doubles'}),{state}=engine;
  state.phase='point';state.after=1;
  decide(engine,0);
  // The walk back has not arrived and the bodies are still turned the way they walked.
  for(const pl of state.players){pl.x+=1.6;pl.anim.turn=1.4;}
  state.after=1;engine.hitDown();
  for(let i=0;i<2;i++)engine.tick(1/120);
  const worst=Math.max(...state.players.flatMap(pl=>pl.anim.feet.map(f=>Math.hypot(f.x-pl.x,f.y-pl.y))));
  check('each point starts with the feet planted under the body (no stretched legs after the walk back)',
    state.phase==='ready'&&worst<.8&&state.players.every(pl=>Math.abs(pl.anim.turn)<.05),`phase ${state.phase}, foot ${worst.toFixed(2)} ft from the body`);
}
// 8. Momentum: perfect shots fill it, a lost rally knocks it back.
{
  const engine=Pickleball.match('match',rng(9),{scoring:'rally21'}),{state}=engine;
  state.phase='point';state.after=1;
  for(let i=0;i<13;i++)decide(engine,0);
  check('winning rallies fills momentum and enters the zone',state.zone&&state.momentum===1,`momentum ${state.momentum.toFixed(2)}`);
  decide(engine,1);decide(engine,1);
  check('losing rallies ends the zone',!state.zone&&state.momentum<.55,`momentum ${state.momentum.toFixed(2)}`);
}
// 9. The early read: the meter runs from the opponent's hit, before any key, and holding from its gold mark
// gives full power at contact.
{
  const engine=engineAt(5),{state}=engine;
  Object.assign(state.players[0],{x:1,y:-23,vx:0,vy:0});
  engine.physics.launch(1,{x:0,y:20,z:2.4},[2,19],{label:'Drive',speed:37,depth:19,flight:.78,spin:.36},.6,3,1.15);
  state.shot='drive';
  let ghost=null,pressedAt=null,power=null,ringLand=null;
  for(let i=0;i<400;i++){
    const m=state.meter;
    if(m?.ghost&&!ghost){ghost={...m};ringLand=state.read?.land;}
    if(!pressedAt&&m?.ghost&&m.marker>=m.pressBy){engine.hitDown();pressedAt=state.clock;}
    if(pressedAt&&state.preparePose&&state.meter?.armed&&state.preparePose.secondsLeft<=0)engine.hitUp();
    const before=state.ball.hitter;
    engine.tick(step);
    if(before===1&&state.ball.hitter===0){power=state.power;break;}
    if(state.phase!=='rally')break;
  }
  check('the meter shows the incoming ball before a key is pressed',Boolean(ghost)&&ghost.marker<.1&&ghost.pressBy>0,
    ghost?`marker ${ghost.marker.toFixed(2)}, gold mark ${ghost.pressBy.toFixed(2)}`:'no meter');
  check('the bounce ring is on the near court',ringLand&&ringLand[1]<-12&&ringLand[1]>-22.5,ringLand&&ringLand.map(v=>v.toFixed(1)).join(','));
  check('holding from the gold mark gives full power',power!==null&&power>.97,`power ${power?.toFixed(2)}`);
}
// 10. Footwork for the animation: planted feet stay put, feet keep up on a sprint, a shuffle never crosses
// the feet, and the receiver split-steps when the ball is struck.
{
  const run=(path,seconds)=>{
    const engine=engineAt(5),{state}=engine,p=state.players[0];
    Object.assign(state,{phase:'point',ball:null});state.players[1].x=40;
    [p.x,p.y]=path(0);p.anim=null;
    for(let i=0;i<30;i++)engine.tick(step);
    const r={slide:0,far:0,steps:0,crossed:0};
    let before=p.anim.feet.map(f=>({...f}));
    for(let t=0;t<=seconds;t+=step){
      [p.x,p.y]=path(t);engine.tick(step);
      const feet=p.anim.feet;
      for(const [i,f] of feet.entries()){
        const was=before[i];
        if(was.t<0&&f.t<0)r.slide=Math.max(r.slide,Math.hypot(f.x-was.x,f.y-was.y));
        if(was.t<0&&f.t>=0)r.steps++;
        r.far=Math.max(r.far,Math.hypot(f.x-p.x,f.y-p.y));
      }
      if(feet[0].x>feet[1].x+.01)r.crossed++;
      before=feet.map(f=>({...f}));
    }
    return r;
  };
  const sprint=run(t=>[6-14*Math.min(1,t/.9),-21],1.2);
  check('planted feet do not slide on a sprint',sprint.slide<.02,`max slide ${sprint.slide.toFixed(3)} ft`);
  check('the feet keep up with a sprint (steps, legs within reach)',sprint.steps>=6&&sprint.far<=2.21,`${sprint.steps} steps, farthest foot ${sprint.far.toFixed(2)} ft`);
  const shuffle=run(t=>[-3+6*Math.min(1,t/.8),-20],1);
  check('a sideways shuffle steps without crossing the feet',shuffle.steps>=3&&shuffle.crossed===0&&shuffle.slide<.02,
    `${shuffle.steps} steps, crossed ${shuffle.crossed} ticks`);
  const still=run(()=>[1,-9],1);
  check('standing still takes no steps',still.steps===0,`${still.steps} steps`);
  const engine=engineAt(5),{state}=engine;
  Object.assign(state.players[0],{x:0,y:-20});
  engine.physics.launch(1,{x:0,y:20,z:2.4},[0,18],{label:'Drive',speed:37,depth:18,flight:.78,spin:.36},.6,3,1.1);
  check('the receiver split-steps as the opponent strikes',state.players[0].splitAt===state.clock);
}
console.log(failures?`\n${failures} failed`:'\nall passed');
process.exit(failures?1:0);
