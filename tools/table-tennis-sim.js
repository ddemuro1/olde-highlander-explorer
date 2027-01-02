#!/usr/bin/env node
/* Headless table tennis: checks the physics, then plays site/js/table-tennis.js with a scripted person and reports rally lengths,
   how points end and who wins. Deterministic for a given seed.
   node tools/table-tennis-sim.js [--points 300] [--seed 7] [--skill easy|normal|hard|all] [--cpu easy|normal|hard|all] [--spin top|back|left|right|read]
   node tools/table-tennis-sim.js --check     the physics and rules tests only (exit 1 on a failure)
   --style soft|power|plain: only soft shots, never any, or no timing, soft shots or focus at all. --time 0..1: how often its timing is perfect.
   --spin forces the person to use one spin all the time (no spin should win much more than half); read answers what comes. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const args=process.argv.slice(2),opt=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1];};
const file=path.join(__dirname,'..','site','js','table-tennis.js'),context={console,Math,Object,Infinity};
vm.createContext(context);vm.runInContext(fs.readFileSync(file,'utf8')+'\n;globalThis.TT=TableTennis;',context,{filename:file});
const TT=context.TT,rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

// ---------------------------------------------------------------- physics and rules
function check(){
  const {stepBall,solve,solveServe,spinVector,makeBall}=TT.test,{table,STEP,R}=TT;let bad=0;
  const ok=(name,pass,info='')=>{console.log((pass?'ok   ':'FAIL ')+name+(info?'  '+info:''));if(!pass)bad++;};
  const fly=(from,v,w,stop)=>{const b=Object.assign(makeBall(...from),{vx:v[0],vy:v[1],vz:v[2],wx:w[0],wy:w[1],wz:w[2]}),log=[];
    for(let t=0;t<2;t+=STEP){const h=stepBall(b,STEP);if(h){log.push({h,t,...b});if(stop(log))break;}if(b.z<0)break;}return {b,log};};
  let worst=0,shots=0,netted=0;
  for(const kind of TT.kinds)for(const k of [.3,.7,1])for(const x of [-3,0,3])for(const tx of [-2.3,0,2.3])for(const ty of [2,4.2])for(const z of [2.9,3.6])for(const T of [.34,.5]){
    const from=[x,-6,z],w=spinVector(kind,k,1),r=solve({x,y:-6,z},tx,ty,w,T),{log}=fly(from,r.v,w,l=>l.length);
    shots++;if(!log[0]||log[0].h!=='table'){netted++;continue;}worst=Math.max(worst,Math.hypot(log[0].x-tx,log[0].y-ty));
  }
  ok('shots land where they are aimed',worst<.25&&!netted,shots+' shots, worst miss '+worst.toFixed(3)+' ft, netted '+netted);
  let faults=0,serves=0,far=0;
  for(const kind of TT.kinds)for(const c of [0,.5,1])for(const tx of [-2.2,0,2.2])for(const d of [1.6,3,4.2])for(const dir of [1,-1]){
    const from=makeBall(.8*dir,-5.95*dir,3.2),w=spinVector(kind,.45+.5*c,dir),v=solveServe(from,tx,d,w,dir,c),{log}=fly([from.x,from.y,from.z],v,w,l=>l.length===2);
    serves++;if(log.length<2||log[0].h!=='table'||log[1].h!=='table'||log[0].y*dir>0||log[1].y*dir<0)faults++;else far=Math.max(far,Math.abs(log[1].x-tx));
  }
  ok('serves bounce on both sides',!faults,serves+' serves, faults '+faults+', worst sideways miss '+far.toFixed(2)+' ft');
  // the same flight with each spin: what it does in the air and off the table
  const after=kind=>{const w=spinVector(kind,.9,1),r=solve({x:0,y:-6,z:3.3},0,3.2,w,.42),{b}=fly([0,-6,3.3],r.v,w,l=>l.length);const s={x:b.x,y:b.y,vy:b.vy,vx:b.vx};
    let t=0;while(b.y<6.5&&t<.6&&b.z>1){stepBall(b,STEP);t+=STEP;}return {...s,x2:b.x,t,z2:b.z};};
  const a=Object.fromEntries(TT.kinds.map(k=>[k,after(k)]));
  ok('topspin leaves the table faster than backspin',a.top.vy>a.back.vy+3,a.top.vy.toFixed(1)+' vs '+a.back.vy.toFixed(1)+' ft/s');
  ok('side spins curve and kick their own way',a.left.x2<-.7&&a.right.x2>.7,'at the player: '+a.left.x2.toFixed(2)+' and '+a.right.x2.toFixed(2)+' ft');
  const mirror=dir=>{const w=spinVector('left',.9,dir),r=solve({x:0,y:-6*dir,z:3.3},0,3.2*dir,w,.42),b=Object.assign(makeBall(0,-6*dir,3.3),{vx:r.v[0],vy:r.v[1],vz:r.v[2],wx:w[0],wy:w[1],wz:w[2]});while(b.y*dir<6.5&&b.z>1)stepBall(b,STEP);return b.x;};
  ok('left spin goes to the same side of the screen both ways',Math.abs(mirror(1)-mirror(-1))<.01);
  ok('same seed, same game',JSON.stringify(play({points:40,seed:3}).won)===JSON.stringify(play({points:40,seed:3}).won));
  ok('game starts at 0-0 with the person serving',TT.match(rng(1)).state.server===0);
  const idle=TT.match(rng(5));let t=0;idle.pressSpin('top');while(idle.state.phase!=='done'&&t<900){idle.update(1/60);t+=1/60;if(idle.state.phase==='serve'&&idle.state.server===0&&!idle.state.toss){idle.releaseSpin('top');idle.pressSpin('top');}}
  ok('holding topspin and never aiming still finishes a game',idle.state.phase==='done',idle.state.score.join('-')+' in '+Math.round(t)+' s');
  // the new shots, each from the same quiet rally: what the person's next stroke does
  const shot=({soft=false,focus=0,off=null,high=false,kind='top'})=>{
    const m=TT.match(rng(11),{level:'easy'}),s=m.state,out={events:[]};m.pressSpin(kind);
    for(let i=0;i<240*60;i++){
      const b=s.ball,p=s.players[0];
      if(s.toss&&s.server===0&&s.toss.u>.85)m.releaseSpin(s.toss.kind);
      if(s.phase==='rally'&&b.hitter===1&&!b.dead){
        if(!out.set){out.set=b;if(focus){p.focus=focus;m.pressFocus();}m.input.soft=soft;
          if(high){const r=TT.test.solve(b,0,-3.3,[0,0,0],1);Object.assign(b,{vx:r.v[0],vy:r.v[1],vz:r.v[2],wx:0,wy:0,wz:0,serve:false,strength:.2,power:.1,at:s.clock});b.path=[];
            const c={...b};let n=0;for(let t=TT.STEP;t<2;t+=TT.STEP){if(TT.test.stepBall(c,TT.STEP)==='table'&&++n>1)break;if(n)b.path.push([s.clock+t,c.x,c.y,c.z,c.vz]);}}
          m.pressSpin(kind);}
        p.x=p.plan?p.plan.bx:p.x;p.y=p.plan?p.plan.by:p.y;
        if(off!==null&&p.plan&&p.plan.t-s.clock<off&&s.held)m.releaseSpin(kind);
      }
      m.tick(STEP);
      for(const e of s.events.splice(0)){if(e.type==='hit'&&e.by===0&&!e.serve&&!out.hit){out.hit=e;out.ball=s.ball;out.focus=p.focus;}
        else if(out.hit&&e.type==='table'){out.land=e;return out;}else if(out.hit&&e.type==='point')return out;}
    }
    return out;};
  const held=shot({}),timed=shot({off:.06}),early=shot({off:.3}),soft=shot({soft:true}),foc=shot({focus:.9}),poor=shot({focus:.1}),smash=shot({high:true});
  ok('letting go as the ball arrives is perfect, holding or letting go early is not',timed.hit.perfect&&!held.hit.perfect&&!early.hit.perfect);
  ok('a soft shot lands short',soft.hit.soft&&soft.land?.y>0&&soft.land.y<2.4&&held.land.y>soft.land.y,soft.land?.y.toFixed(2)+' vs '+held.land?.y.toFixed(2)+' ft past the net');
  ok('a focus shot costs meter and flies faster',foc.hit.focus&&foc.focus<.9-TT.focusCost+.1&&Math.abs(foc.ball.vy)>Math.abs(held.ball.vy),'');
  ok('no focus shot without enough meter',!poor.hit.focus);
  ok('a charged shot at a high ball is a smash',smash.hit.smash&&smash.hit.z>TT.smashZ,'met at '+smash.hit.z.toFixed(1)+' ft');
  const serve=u=>{const m=TT.match(rng(4));let n=0;m.pressSpin('top');while(!m.state.ball&&n++<999){if(m.state.toss&&m.state.toss.u>=u)m.releaseSpin('top');m.tick(STEP);}return m.state.ball;};
  const [a1,a2,a3]=[serve(.4),serve(.85),serve(2)];
  ok('a serve let go on the moment is the strongest',a2.power>a1.power&&a2.power>a3.power,[a1,a2,a3].map(b=>b.power.toFixed(2)).join(' / ')+' early / perfect / late');
  // lunges: park the person off the spot by a given distance just before the ball comes
  const reachOut=(far,pips=3)=>{const m=TT.match(rng(11),{level:'easy'}),s=m.state,p=s.players[0];m.pressSpin('top');p.lunges=pips;
    for(let i=0;i<240*30;i++){const b=s.ball;if(s.toss&&s.server===0&&s.toss.u>.85)m.releaseSpin('top');
      if(s.phase==='rally'&&b.hitter===1&&!b.dead){if(!s.held)m.pressSpin('top');if(p.plan&&!p.lunge&&p.plan.t-s.clock>.25){p.x=p.plan.bx+far;p.y=p.plan.by;}}
      m.tick(STEP);for(const e of s.events.splice(0)){if(e.by===0&&e.type==='whiff')return {miss:true,left:p.lunges};if(e.type==='hit'&&e.by===0&&!e.serve)return {...e,left:p.lunges,balance:e.balance};}}
    return {};};
  const near=reachOut(.9),out=reachOut(2),none=reachOut(2,0),gone=reachOut(3.4);
  ok('a ball just out of reach is saved with a lunge, which costs one',out.lunge&&out.left===2&&!near.lunge&&near.left===3);
  ok('no lunge without one left, or for a ball too far away',none.miss&&gone.miss&&gone.left===3);
  const three=TT.match(rng(6),{bestOf:3,level:'hard'});let overs=0,games=0;for(let i=0;i<240*6000&&!overs;i++){if(three.state.phase==='serve'&&three.state.server===0&&!three.state.toss)three.pressSpin('top');three.tick(STEP);for(const e of three.state.events.splice(0))if(e.type==='done'){games++;if(e.over)overs=1;else three.newGame();}}
  ok('best of three ends when someone has two games',overs===1&&Math.max(...three.state.games)===2&&games<=3,three.state.games.join('-'));
  return bad;
}

// ---------------------------------------------------------------- a scripted person
// react: seconds to see the spin and start the stroke; read: how often they see it right; wide: how far out they aim; jitter: aim error
const skills={easy:{react:.3,read:.4,wide:1.1,jitter:.35,away:.3,time:.1},normal:{react:.2,read:.7,wide:1.8,jitter:.22,away:.65,time:.35},hard:{react:.13,read:.92,wide:1.95,jitter:.12,away:.85,time:.65}};
function play({points=600,seed=7,skill='normal',cpu='normal',spin=null,style='',time=null}){
  const bot=rng(seed*31+5),m=TT.match(rng(seed),{level:cpu}),{state,input}=m,S={...skills[skill],...(time!==null?{time:+time}:style==='plain'?{time:0}:{})},out={won:0,points:0,rallies:[],gaps:[],seconds:0,games:0,gamesWon:0,kills:{}};
  let lastHit=null,dropAt=0,exact=false,letAt=0,seen=null,goal=null,ticks=0,last=0,held=null;const let_=k=>{if(held)m.releaseSpin(held);held=null;};
  while(out.points<points&&ticks++<points*240*60){
    const b=state.ball;
    if(state.phase==='serve'&&state.server===0&&!state.toss&&!held){held=spin&&spin!=='read'?spin:TT.kinds[Math.floor(bot()*4)];input.soft=false;m.pressSpin(held);goal=[(bot()*2-1)*S.wide,3];letAt=bot()<S.time+.2?.85:.4+.3*bot();}
    if(state.toss&&state.server===0&&held&&state.toss.u>=letAt)let_(held);
    if(state.phase==='rally'&&b&&b.hitter===1&&!b.dead){
      if(seen!==b){seen=b;goal=null;let_();}
      if(!goal&&state.clock-b.at>S.react){
        held=spin&&spin!=='read'?spin:spin==='read'||bot()<S.read?b.kind:TT.kinds[Math.floor(bot()*4)];m.pressSpin(held);
        const away=bot()<S.away,side=away?-Math.sign(state.players[1].x||1):bot()<.5?-1:1;
        goal=[side*S.wide*(.55+.45*bot())+(bot()-.5)*2*S.jitter,2.8+bot()*1.3];exact=bot()<S.time;
        const far=state.players[1].y>7.6;input.soft=style==='soft'||!style&&bot()<(far?.12:.04);
        if(!style&&!input.soft&&state.players[0].focus>=TT.focusCost&&!state.players[0].armed&&bot()<.5)m.pressFocus();
      }
    }
    if(dropAt&&state.clock>dropAt){dropAt=0;if(state.ball?.hitter===0)let_();}
    if(held&&exact&&b&&b.hitter===1&&state.players[0].plan&&state.players[0].plan.t-state.clock<.06)let_();
    const aim=state.toss&&state.server===0?state.toss.aim:[state.aim.x,state.aim.y],own=held&&goal;
    input.x=own?TT.clamp((goal[0]-aim[0])*8,-1,1):0;input.y=own?TT.clamp((goal[1]-aim[1])*8,-1,1):0;
    if(!held&&b&&b.hitter===1&&state.players[0].plan){const p=state.players[0];if(state.clock-b.at>S.react*.6){input.x=TT.clamp((p.plan.bx-p.x)*3,-1,1);input.y=TT.clamp((p.plan.by-p.y)*3,-1,1);}}
    m.tick(TT.STEP);
    for(const e of state.events.splice(0)){
      if(e.type==='hit'){if(last&&!e.serve)out.gaps.push(e.at-last);last=e.at;lastHit=e;if(e.by===0)dropAt=e.at+.12;}
      if(e.type==='point'){out.points++;out.rallies.push(e.rally);if(e.winner===0)out.won++;let_();last=0;dropAt=0;
        if(lastHit&&lastHit.by===e.winner)for(const k of ['smash','focus','soft','perfect'])if(lastHit[k])out.kills[k]=(out.kills[k]||0)+1;}
      if(e.type==='done'){out.games++;if(e.winner===0)out.gamesWon++;m.newGame();}
      if(e.type==='let')last=0;
    }
  }
  out.seconds=ticks*TT.STEP;out.stats=state.stats;return out;
}
if(args.includes('--check'))process.exit(check()?1:0);
if(!opt('cpu'))console.log(check()?'\nsome checks failed\n':'');
const list=(v,all)=>v==='all'?all:[v],lv=['easy','normal','hard'];
for(const cpu of list(opt('cpu','all'),lv))for(const skill of list(opt('skill',opt('cpu')?'normal':cpu),lv)){
  const r=play({points:+opt('points',300),seed:+opt('seed',7),skill,cpu,spin:opt('spin',null),style:opt('style',''),time:opt('time',null)}),s=[...r.rallies].sort((a,b)=>a-b),q=f=>s[Math.floor(f*(s.length-1))],g=[...r.gaps].sort((a,b)=>a-b),gq=f=>g[Math.floor(f*(g.length-1))]?.toFixed(2);
  console.log(`person ${skill} vs ${cpu}: won ${(100*r.won/r.points).toFixed(1)}% of ${r.points} points, games ${r.gamesWon}/${r.games}; rally hits median ${q(.5)}, mean ${(s.reduce((a,b)=>a+b,0)/s.length).toFixed(1)}, 90% ${q(.9)}, longest ${q(1)}; between hits ${gq(.1)}/${gq(.5)}/${gq(.9)} s`);
  console.log('   ends',JSON.stringify(r.stats.endings),' matched',r.stats.matched.map((m,i)=>Math.round(100*m/r.stats.strokes[i])+'%').join(' / '),' whiffs',r.stats.whiffs.join(' / '),' perfect',r.stats.perfect.join(' / '),' soft',r.stats.soft.join(' / '),' smash',r.stats.smash.join(' / '),' focus',r.stats.focus.join(' / '),' lunges',r.stats.lunge.join(' / '),' unreturned',JSON.stringify(r.kills));
}
