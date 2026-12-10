#!/usr/bin/env node
/* Headless pickleball: plays the engine in site/js/pickleball.js against a scripted player and reports
   rally lengths, timing grades, serve results and how points end. Deterministic for a given seed.
   node tools/pickleball-sim.js [--points 400] [--seed 7] [--assist full|partial|off|all] [--skill pro|club|rookie]
   [--scoring sideout11|sideout15|rally15|rally21] [--length one|three] [--cpu rookie|club|pro|elite|all] [--style allcourt|banger|dinker] [--mode match|practice] [--format singles|doubles] [--json]
   In doubles the scripted player has an AI partner at the opponent's level and plays only the balls it owns. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const args=process.argv.slice(2),opt=(name,fallback)=>{const i=args.indexOf('--'+name);return i<0?fallback:args[i+1];};
const pointsWanted=Number(opt('points',400)),seed=Number(opt('seed',7)),mode=opt('mode','match');
const skill=opt('skill','pro'),asJson=args.includes('--json'),style=opt('style','allcourt');
const scoring=opt('scoring','sideout11'),length=opt('length','one'),format=opt('format','singles');
const cpus=opt('cpu','club')==='all'?['rookie','club','pro','elite']:[opt('cpu','club')];
const assists=opt('assist','all')==='all'?['full','partial','off']:[opt('assist','full')];

function load(){
  const file=path.join(__dirname,'..','site','js','pickleball.js');
  const code=fs.readFileSync(file,'utf8')+'\n;globalThis.Pickleball=Pickleball;';
  const context={console,Math,Number,Object,Set,Map,Array,Infinity,NaN,isFinite,localStorage:undefined};
  vm.createContext(context);
  vm.runInContext(code,context,{filename:file});
  return context.Pickleball;
}
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

// How precisely the scripted player times releases (seconds of spread) and how well it reads the ball.
const skills={pro:{jitter:.035,serveJitter:.04,read:.9},club:{jitter:.08,serveJitter:.09,read:.75},rookie:{jitter:.15,serveJitter:.16,read:.55}};

function run(Pickleball,assist,level){
  const engineRandom=rng(seed),botRandom=rng(seed*31+5),sk=skills[skill];
  const engine=Pickleball.match(mode,engineRandom,{assist,level,style,scoring,length,format});
  const {state}=engine,step=1/120;
  const stats={assist,level,matches:0,matchesWon:0,points:0,won:0,rallies:[],grades:{},endings:{},serves:{attempts:0,faults:0},serveGrades:{},
    footwork:{sum:0,count:0},ticks:0,reads:[],teamShots:{0:0,2:0},serversSeen:{},lineCalls:[0,0]};
  let readBall=null,readFirst=null;
  let rallyStrokes=0,pressed=false,releaseAt=null,shot='drive',lastStroke=-1,phaseTime=0,lastPhase=state.phase;
  const count=(table,key)=>{table[key]=(table[key]||0)+1;};
  const setStick=(x,y)=>{if(engine.stick){engine.stick.move[0]=x;engine.stick.move[1]=y;}};
  while(stats.points<pointsWanted&&stats.ticks<pointsWanted*120*400){
    stats.ticks++;
    if(state.phase!==lastPhase){
      phaseTime=0;lastPhase=state.phase;
      // Points that end with a line review: [winners on the line, balls just out].
      if(state.phase==='point'&&state.lineCall)stats.lineCalls[state.lineCall.in?0:1]++;
    }else phaseTime+=step;
    const b=state.ball,p=state.players[0];
    if(state.phase==='done'){
      // Keep playing: start a fresh match on the same engine settings.
      stats.matches++;if(state.games[0]>state.games[1])stats.matchesWon++;
      engine.newMatch();
    }
    if(state.phase==='point'){
      setStick(0,0);
      if(phaseTime>.6){engine.hitDown();pressed=state.phase==='ready'&&state.serverPlayer===0&&Boolean(state.serveMeter);
        if(state.phase==='ready')count(stats.serversSeen,state.serverPlayer+'·'+state.serverNumber);}
    }else if(state.phase==='ready'&&state.serverPlayer===0){
      // Aim at a random spot in the box, then charge and release near the sweet spot.
      if(state.serveSwing){/* the serve is being struck */}
      else if(!pressed&&phaseTime>.2){
        setStick((botRandom()-.5)*1.2,(botRandom()-.3)*.8);
        engine.hitDown();pressed=true;releaseAt=null;
        if(state.phase==='rally'){pressed=false;stats.serves.attempts++;} // engine without a serve meter
      }else if(pressed&&state.serveMeter&&!state.serveMeter.released){
        const m=state.serveMeter,target=(m.ideal[0]+m.ideal[1])/2+(botRandom()-.5)*sk.serveJitter*2*m.rate;
        if(releaseAt===null)releaseAt=target;
        if(m.fill>=releaseAt){setStick(0,0);engine.hitUp();pressed=false;stats.serves.attempts++;}
      }
    }else if(state.phase==='rally'&&b){
      if(b.stroke!==lastStroke){
        lastStroke=b.stroke;rallyStrokes=Math.max(rallyStrokes,b.stroke+1);
        if(b.hitter===0&&state.meter?.grade)count(stats.grades,state.meter.grade);
        // How well the early read (shown on the meter from the opponent's hit) predicted this contact.
        if(b.hitter===0&&b.stroke>=2&&readFirst)stats.reads.push({error:state.clock-readFirst.contactAt,lead:state.clock-readFirst.start});
        readFirst=null;
        if(b.hitter===0&&b.by!==undefined)stats.teamShots[b.by]=(stats.teamShots[b.by]||0)+1;
        if(b.hitter===0){stats.shots=(stats.shots||0)+1;if(state.zone)stats.zoneShots=(stats.zoneShots||0)+1;}
        if(b.hitter===0&&state.lastFootwork!==undefined){stats.footwork.sum+=state.lastFootwork;stats.footwork.count++;}
        if(b.hitter===0&&b.stroke===0&&state.serveGrade)count(stats.serveGrades,state.serveGrade);
        pressed=false;releaseAt=null;
      }
      if(b.hitter===1&&readBall!==b&&state.read?.ball===b&&state.read.found){readBall=b;readFirst={...state.read};}
      if(b.hitter===1&&b.owner!==0){
        // Doubles: the partner's ball. Hold this half of the court, shifted a little toward the play.
        const mate=state.players[2],lane=Math.sign(p.x-mate.x)||1,gx=lane*4.6+b.x*.22,dx=gx-p.x;
        setStick(Math.abs(dx)>.3?Math.max(-1,Math.min(1,dx/2)):0,0);
      }else if(b.hitter===1){
        // Move behind and beside where the ball will land, or meet it in the air near the kitchen.
        const [lx,ly]=b.land,forehand=lx<p.x?-1:1;
        const kitchen=p.y>-10;
        const gx=lx-forehand*1.25,gy=kitchen&&!b.bounces&&b.stroke>=2?Math.min(-7.5,ly):Math.max(-26,ly-(b.bounces?1.5:3.2));
        const dx=gx-p.x,dy=gy-p.y,d=Math.hypot(dx,dy);
        const armed=state.setup==='aim';
        if(assist==='off'||!armed){
          if(engine.stick){setStick(d>.3?dx/Math.max(d,1.2):0,d>.3?dy/Math.max(d,1.2):0);}
          else engine.aim(gx,gy);
        }else setStick((botRandom()-.5)*.6,0);
        if(!pressed&&(b.stroke>=2||b.bounces)){
          const short=b.land[1]>-9;
          shot=short?'dink':botRandom()<.12?'lob':botRandom()<.2?'slice':'drive';
          state.shot=shot;engine.hitDown();pressed=true;
          releaseAt=(botRandom()-.5)*2*sk.jitter;
        }
        if(pressed&&state.preparePose&&state.meter?.armed&&state.preparePose.secondsLeft<=releaseAt)engine.hitUp();
      }else setStick(0,0);
    }
    engine.tick(step);
    for(const e of state.events.splice(0)){
      if(e==='point'||e==='clap'){
        stats.points++;if(e==='clap')stats.won++;
        stats.rallies.push(rallyStrokes);rallyStrokes=0;
        const reason=(state.message.split('. ')[1]||state.message).replace(/\..*$/,'');
        count(stats.endings,(e==='clap'?'won: ':'lost: ')+reason);
        if(/Serve missed|Serve into|serve/i.test(reason)&&state.result&&!state.result.playerWon)stats.serves.faults++;
        lastStroke=-1;pressed=false;releaseAt=null;
      }
    }
  }
  stats.teamPlay=state.teamPlay;stats.gets=state.gets;stats.shotPlay=state.shotPlay;stats.aiPlan=state.aiPlan;
  return stats;
}

const Pickleball=load(),results=assists.flatMap(a=>cpus.map(c=>run(Pickleball,a,c)));
if(asJson){console.log(JSON.stringify(results,null,1));process.exit(0);}
for(const r of results){
  const rallies=r.rallies.slice().sort((a,b)=>a-b),mean=rallies.reduce((n,v)=>n+v,0)/(rallies.length||1);
  const pct=(n,d)=>(100*n/(d||1)).toFixed(1)+'%';
  console.log(`\n== ${format==='doubles'?'doubles · ':''}assist ${r.assist} · ${skill} player vs ${r.level} ${style} · ${r.points} points (${(r.ticks/120/60).toFixed(1)} min simulated)`);
  if(format==='doubles'){
    const t=r.teamShots,all=(t[0]||0)+(t[2]||0);
    if(r.teamPlay)console.log('team play (both teams): '+Object.entries(r.teamPlay).map(([k,v])=>k+' '+v).join(', ')+
      ` · per point ${(Object.values(r.teamPlay).reduce((n,v)=>n+v,0)/(r.points||1)).toFixed(2)}`);
    console.log(`team shots: you ${pct(t[0]||0,all)}, partner ${pct(t[2]||0,all)} · servers (player·number): `+
      Object.entries(r.serversSeen).sort().map(([k,v])=>k+' '+v).join(', '));
  }
  console.log(`points won ${pct(r.won,r.points)} · rally strokes mean ${mean.toFixed(2)}, median ${rallies[rallies.length>>1]??0}, max ${rallies.at(-1)??0}`);
  if(r.lineCalls)console.log('line reviews (winners on the line, balls just out): '+r.lineCalls.join(', ')+' in '+r.points+' points');
  if(r.shotPlay)console.log('shot play (opponent heavy, matched your perfect, sitters given, your put-aways, won, lobs over the opponent, opponent angles, your around-the-post, AI tweeners and flicks): '+
    Object.values(r.shotPlay).join(', '));
  if(r.aiPlan)console.log(`opponent plans (points won/played), ${r.aiPlan.switches} changes: `+Object.entries(r.aiPlan.record).map(([k,v])=>k+' '+v.won+'/'+v.plays).join(', '));
  if(r.gets)console.log('gets (lunges and lob chases): '+Object.entries(r.gets).map(([k,v])=>k+' '+v).join(', '));
  if(r.matches)console.log(`matches won ${r.matchesWon} of ${r.matches} (${scoring}, ${length==='three'?'best of 3':'one game'})`);
  if(r.shots)console.log(`in the zone for ${(100*(r.zoneShots||0)/r.shots).toFixed(1)}% of shots`);
  if(r.reads.length){
    const errors=r.reads.map(x=>Math.abs(x.error)).sort((a,b)=>a-b),leads=r.reads.map(x=>x.lead).sort((a,b)=>a-b);
    const q=(a,f)=>a[Math.floor(a.length*f)].toFixed(2);
    console.log(`read: contact predicted at the opponent's hit within ${q(errors,.5)} s (median), ${q(errors,.9)} s (90%); `+
      `time from their hit to contact ${q(leads,.1)}-${q(leads,.9)} s game time, median ${q(leads,.5)}`);
  }
  if(r.footwork.count)console.log(`footwork at contact ${(r.footwork.sum/r.footwork.count).toFixed(2)}`);
  const gradeTotal=Object.values(r.grades).reduce((n,v)=>n+v,0);
  console.log('timing: '+Object.entries(r.grades).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+pct(v,gradeTotal)).join(', '));
  if(Object.keys(r.serveGrades).length)console.log('serves: '+Object.entries(r.serveGrades).map(([k,v])=>k+' '+v).join(', ')+` of ${r.serves.attempts}`);
  console.log('endings:');
  for(const [k,v] of Object.entries(r.endings).sort((a,b)=>b[1]-a[1]).slice(0,10))console.log('  '+pct(v,r.points).padStart(6)+'  '+k);
}
