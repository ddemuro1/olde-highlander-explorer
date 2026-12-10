/* Olde Highlander Explorer: pickleball.js. Loaded in order by index.html; classic script sharing global scope. */
/* Singles and doubles pickleball. World coordinates and motion are in feet. */
const Pickleball=(()=>{
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const gravity=32.2,radius=.12,reach=3.85,swingTime=.44,diveTime=.92;
  // Spin in flight: topspin (positive) pulls the ball down harder, slice (negative) holds it up. The effective
  // downward acceleration grows with spin times horizontal speed, so a fast topspin drive dips the most.
  const magnus=.42,lift=(spin,speed)=>clamp(gravity+magnus*spin*speed,16,52);
  const gOf=b=>lift(b.spin||0,Math.hypot(b.vx,b.vy));
  const shots={
    drive:{label:'Drive',speed:37,depth:18,flight:.78,spin:.36},
    dink:{label:'Dink',speed:17,depth:4.15,flight:.88,spin:.04},
    lob:{label:'Lob',speed:22,depth:19,flight:1.52,spin:-.12},
    slice:{label:'Slice',speed:28,depth:14,flight:.94,spin:-.36}
  };
  const kitchenLine=7,kitchenStop=7.38,kitchenFaultDepth=6.72;
  const smash={label:'Smash',speed:54,depth:17.5,flight:.53,spin:.39};
  const meterLead=.50,meterTail=.16,perfectWindow=.049,goodWindow=.132,overholdWindow=.147;
  // The timing meter shows the whole approach from the opponent's hit: the first meterSplit of the track covers
  // the flight up to meterLead before contact, the rest covers the last meterLead and meterTail at a fixed scale.
  const meterSplit=.3,meterScale=(1-meterSplit)/(meterLead+meterTail);
  const meterAt=(time,contactAt,start)=>{
    const t=time-contactAt;
    if(t>=-meterLead)return meterSplit+meterScale*Math.min(t+meterLead,meterLead+meterTail);
    return meterSplit*clamp((time-start)/Math.max(.05,contactAt-meterLead-start),0,1);
  };
  // Holding a shot builds power for chargeTime seconds from the press; the release is judged against contact.
  const chargeTime=.8,powerOf=charge=>.41+.59*clamp(charge/chargeTime,0,1);
  // Serve meter: the fill runs 0 to 1 in serveFillTime seconds and keeps going into overcharge until serveMax.
  const serveFillTime=.95,serveMax=1.12,serveIdeal=[.70,.84],serveTap=.1;
  // Footwork assistance once a shot is armed. Full walks you to the strike spot, partial helps part of the way,
  // off leaves all movement to you (then WASD keeps moving, and arrows, the right stick or dragging aim).
  // Footwork assist: once a shot is held and the ball is within reach (feet) of a strike spot the player could get to
  // in time, the game finishes the positioning at speed (ft/s) and movement input switches to aiming.
  const assists={full:{reach:6.5,speed:16.5,lunge:1.6},partial:{reach:4.8,speed:12,lunge:.9},off:null};
  // How much further a lunge reaches than a set stance (feet): a long last step and the arm out.
  // lungeArm is the extra contact reach of the stretch itself.
  const lungeReach=1.6,lungeArm=.6;
  // Opponent levels. react: seconds before it reads a shot; run: top speed (ft/s); reach: extra contact range;
  // spread: aim scatter (ft) at no pressure; width: how close to the sidelines it aims; error: base chance of
  // an outright miss per shot, raised by pressure; serve: range of its serve meter release; match: chance of answering a
  // perfect shot or a heavy ball with a perfect one of its own (it also strikes a heavy ball unprompted at about 40% of that).
  const levels={
    rookie:{label:'Rookie',react:.33,run:10.3,reach:-.62,spread:2.6,width:5.2,deep:.4,error:.09,read:.1,serve:[.36,.86],match:.1},
    club:{label:'Club',react:.25,run:11.4,reach:-.46,spread:1.9,width:6.4,deep:1.5,error:.045,read:.35,serve:[.5,.86],match:.34},
    pro:{label:'Pro',react:.18,run:12.45,reach:-.32,spread:1.3,width:7.45,deep:2.6,error:.023,read:.6,serve:[.6,.86],match:.42},
    elite:{label:'Elite',react:.13,run:13.2,reach:-.2,spread:.9,width:8.25,deep:3.2,error:.0135,read:.85,serve:[.66,.86],match:.56}
  };
  // Styles shape shot choice and court position: dink and drive weight short and deep choices, lob is
  // the lob rate, net how keen it is to take the kitchen line, speedup how often it attacks a high ball.
  // Scoring formats. sideout: only the server scores, and a lost rally passes the serve. rally: every rally
  // scores, and the rally winner serves next. Games are won by two.
  const scorings={
    sideout11:{label:'Side-out to 11',rally:false,to:11},
    sideout15:{label:'Side-out to 15',rally:false,to:15},
    rally15:{label:'Rally to 15',rally:true,to:15},
    rally21:{label:'Rally to 21',rally:true,to:21}
  };
  // Unforced errors by the AI in doubles, relative to singles: [partner, opponents]. Two players cover the court, so
  // doubles points are mostly lost by mistakes rather than won outright, and the person rarely misses a routine
  // shot. The opponents are steadier than the partner, which sets the balance at about half the points.
  // Rookies keep more of their mistakes, so a rookie pair is not a wall.
  // A floor on the chance of a miss keeps rallies between strong players from running on for dozens of shots.
  const doublesError=[.7,.45],rookieDoublesError=.62,doublesErrorFloor=[.028,.022];
  // Extra paddle reach for the AI in doubles: each player covers only half the court, so passing shots are rarer.
  const doublesReach=.15;
  // In doubles a perfect shot is matched more often: two players cover the court, so the receiver is better set.
  const doublesMatch=1.6;
  const lengths={one:{label:'One game',games:1},three:{label:'Best of 3',games:2}};
  const styles={
    allcourt:{label:'All-court',dink:1,drive:1,lob:1,slice:.23,net:.55,speedup:.55},
    banger:{label:'Banger',dink:.55,drive:1.5,lob:.6,slice:.12,net:.3,speedup:.95},
    dinker:{label:'Dinker',dink:1.5,drive:.7,lob:1.25,slice:.3,net:.95,speedup:.3}
  };
  // Game plans the opponent tries for itself, on top of its style: multipliers on the style's weights (dink, drive,
  // lob, net, speedup), how often it picks on the backhand, and how often it plays sharp angles. It keeps a record
  // of points won under each plan and changes plan when one is losing (sooner for better players, see adapt).
  const gamePlans={
    steady:{label:'Steady',note:'settling in, playing it steady'},
    pressure:{label:'Pressure',note:'turning up the pace',drive:1.35,speedup:1.5,net:1.25,dink:.8},
    soft:{label:'Soft game',note:'slowing it down with dinks',dink:1.5,drive:.75,speedup:.7,net:1.4},
    lobs:{label:'Lobs',note:'trying lobs over you',lob:2.2},
    backhand:{label:'Backhand',note:'picking on your backhand',backhand:.72},
    angles:{label:'Angles',note:'pulling you wide with angles',angle:2.6}
  };
  // How readily each level adapts: reading the person's habits and changing a losing plan.
  const adapt={rookie:.2,club:.5,pro:.75,elite:.92};
  function match(mode='match',random=Math.random,options={}){
    // Players by index: 0 is the person playing, 1 the opponent; in doubles 2 is the partner and 3 the second
    // opponent. team is index%2 (0 near, 1 far).
    // figure is for drawing only: in doubles each team has a man and a woman (the partner and the second opponent).
    const doubles=options.format==='doubles'&&mode!=='practice';
    const player=(x,y,index)=>({x,y,vx:0,vy:0,swing:0,form:'forehand',style:'drive',step:0,dive:null,strokePose:null,volleyUntil:0,stamina:1,
      index,team:index%2,plan:{net:false},figure:doubles&&index>=2?'f':'m'});
    const state={mode,format:doubles?'doubles':'singles',phase:'ready',score:[0,0],server:0,
      // Doubles: which player serves (serverPlayer), first or second server, and who stands in each team's
      // right-hand court (the serving team swaps when it scores). A game starts at 0-0-2: one server only.
      serverPlayer:0,serverNumber:doubles?2:1,right:[0,1],
      players:doubles?[player(4,-23,0),player(-4,23,1),player(-4,-23,2),player(4,23,3)]:[player(4,-23,0),player(-4,23,1)],
      ball:null,shot:'drive',power:0,charge:0,returns:0,streak:0,after:0,feedback:'',feedbackTime:0,
      message:'Serve to begin.',clock:0,events:[],calls:[],gets:{lunge:0,tweener:0,flick:0},shotPlay:{heavy:0,matched:0,sitters:0,putaways:0,putawayWon:0,lobsOver:0,angles:0,atp:0,tricks:0},teamPlay:{middle:0,feet:0,lobOver:0,poach:0,switch:0,battles:0,exchanges:0,battlesWon:0,battlesLost:0,walls:0,called:0,drops:0,earned:0},setup:'',target:null,meter:null,preparePose:null,result:null,
      assist:assists[options.assist]!==undefined?options.assist:'full',serveMeter:null,serveGrade:'',lastFootwork:1,
      level:levels[options.level]?options.level:'club',style:styles[options.style]?options.style:'allcourt',
      scoring:scorings[options.scoring]?options.scoring:'sideout11',length:lengths[options.length]?options.length:'one',
      games:[0,0],gameServer:0,momentum:0,zone:false,cpuRun:0,
      // What the opponent has noticed about the person's shots (decaying counts) and the game plan it is on.
      scout:{left:0,right:0,drive:0,dink:0,lob:0,slice:0,net:0,n:0},
      aiPlan:{id:'steady',points:0,recent:[],switches:0,record:Object.fromEntries(Object.keys(gamePlans).map(k=>[k,{plays:0,won:0}]))},
      aiNote:null,noted:{}};
    const mateOf=index=>state.players.find(o=>o.team===index%2&&o.index!==index)?.index??index;
    // Who on a team should take a ball arriving at x: each player covers their half; down the middle (within
    // about a foot of the gap between them) the player with the forehand there takes it.
    function ownerOf(team,x){
      const mates=state.players.filter(o=>o.team===team);
      if(mates.length===1)return mates[0].index;
      const [a,c]=mates,mid=(a.x+c.x)/2,right=team===0?1:-1;
      if(Math.abs(x-mid)<1.2)return (a.x-c.x)*right<0?a.index:c.index;
      return (x-mid)*(a.x-c.x)>0?a.index:c.index;
    }
    let intent=null,stance=null,shotClock=0,pointer=null,diveUntil=0;
    let aimX=0,aimDepth=0;
    // Analog input from a gamepad or touch stick, added to the keys. Values are -1 to 1, y toward the net.
    const stick={move:[0,0],aim:[0,0],sprint:false};
    const key=(a,b)=>Number(down.has(a))-Number(down.has(b));
    const unit=([x,y])=>{const m=Math.hypot(x,y);return m>1?[x/m,y/m]:[x,y];};
    // In assist off, WASD and the left stick keep moving the player while a shot is armed, so aiming moves
    // to the arrows and the right stick. Otherwise every direction input moves, then aims once a shot is set.
    function moveInput(){
      const off=state.assist==='off';
      return unit([key('d','a')+(off&&intent?0:key('arrowright','arrowleft'))+stick.move[0],
        key('w','s')+(off&&intent?0:key('arrowup','arrowdown'))+stick.move[1]]);
    }
    function aimInput(){
      if(state.assist==='off'&&state.phase==='rally')
        return unit([key('arrowright','arrowleft')+stick.aim[0],key('arrowup','arrowdown')+stick.aim[1]]);
      return unit([key('d','a')+key('arrowright','arrowleft')+stick.move[0]+stick.aim[0],
        key('w','s')+key('arrowup','arrowdown')+stick.move[1]+stick.aim[1]]);
    }
    // Tiredness narrows the perfect window by up to a fifth.
    // In a hand battle at the net every window is a quarter shorter: there is no time to wait on the ball. A heavy
    // ball from the opponents (a perfect shot) shortens them too; a sitter (a weak, floating reply) widens them.
    const quick=()=>{
      const b=state.ball;
      if(!b||state.phase!=='rally')return 1;
      return (b.battle?.75:1)*(b.hitter===1&&b.heavy?1-.3*b.heavy:1)*(b.hitter===1&&b.sitter?1:1);
    };
    const perfectNow=()=>perfectWindow*(.8+.2*state.players[0].stamina)*(state.zone?1.18:1)*quick();
    const goodNow=()=>goodWindow*quick(),overholdNow=()=>overholdWindow*quick();
    function clearShot(){
      const person=state.players[0];
      if(person.chaseUntil===Infinity)person.chaseUntil=state.clock+.25;
      intent=null;stance=null;aimX=0;aimDepth=0;
      state.charge=0;state.setup='';state.target=null;state.meter=null;state.preparePose=null;
    }
    const down=new Set();
    function signal(type){state.events.push(type);}
    // The server stands in their right-hand court on an even score and their left on an odd one. The near
    // player faces +y, so their right is +x; the far player faces -y, so theirs is -x. The receiver is
    // diagonally across, which puts both players on the same world side.
    // Doubles: each team's players stand in their right and left courts; the server serves from their own
    // court to the receiver diagonally across. The server's partner waits at the baseline, the receiver's at
    // the kitchen line.
    function servePositions(){
      if(state.players.length===2){
        const x=(state.score[state.server]%2?-1:1)*4.5;
        return [[x,-22.5],[-x,22.5]];
      }
      const T=state.server,sp=state.serverPlayer,serveCourt=sp===state.right[T]?1:-1,spots=[];
      for(const pl of state.players){
        const t=pl.team,court=pl.index===state.right[t]?1:-1,receiverPartner=t!==T&&court!==serveCourt;
        spots[pl.index]=[(t===0?court:-court)*(t===T&&pl.index!==sp?5:4.5),(t===0?-1:1)*(receiverPartner?7.7:22.5)];
      }
      return spots;
    }
    function placePlayers(){
      const spots=servePositions();
      const reset={vx:0,vy:0,swing:0,dive:null,strokePose:null,volleyUntil:0,walking:false,react:null,chaseUntil:-9,lungeUntil:-9};
      for(const pl of state.players){
        Object.assign(pl,{x:spots[pl.index][0],y:spots[pl.index][1],...reset});
        // The animation starts the point standing square to the net with both feet planted under the body, so a
        // short hop to the serving spot (when the walk back has not quite arrived) or a turn left over from the
        // walk does not leave the feet behind and stretch the legs. How relaxed it looks and where it looks carry over.
        const a=pl.anim;
        if(a){
          const f=pl.team?1:-1;
          Object.assign(a,{x:pl.x,y:pl.y,vx:0,vy:0,ax:0,ay:0,yaw:0,turn:0,speed:0,back:0});
          a.feet.forEach((foot,i)=>Object.assign(foot,{x:pl.x-f*(i?1:-1)*.5,y:pl.y,z:0,t:-1,vx:0,vy:0}));
        }
        // The opponent's plan for the point: whether it is heading to the kitchen line.
        pl.plan={net:Math.abs(pl.y)<11};
      }
      // The last point's ball is picked up.
      state.ball=null;state.netHit=null;
      pointer=null;diveUntil=0;aimX=0;aimDepth=0;state.serveMeter=null;state.serveSwing=null;state.target=null;state.calls=[];
      // A breather between points gives back some stamina.
      for(const pl of state.players)pl.stamina=Math.min(1,pl.stamina+.22);
    }
    // Stamina drains with hard running and sprinting, and slowly comes back while walking or standing.
    function tire(pl,dt,sprinting){
      const speed=Math.hypot(pl.vx,pl.vy);
      const drain=(sprinting&&speed>9?.075:0)+(speed>8.5?.022:0)+(pl.dive?.09:0);
      pl.stamina=clamp(pl.stamina-drain*dt+(speed<5&&!pl.dive?.035*dt:0),0,1);
    }
    // Points worth a replay: special shots, smash winners, diving saves, long rallies, line-clipping winners.
    // Momentum runs 0 to 1. Filling it puts the player in the zone; falling back below .55 ends the zone.
    // Returns true when this change starts the zone, so the caller can say so.
    function shiftMomentum(amount){
      state.momentum=clamp(state.momentum+amount,0,1);
      if(!state.zone&&state.momentum>=1){state.zone=true;signal('zone');return true;}
      if(state.zone&&state.momentum<.55)state.zone=false;
      return false;
    }
    function highlightOf(playerWon){
      const b=state.ball,shots=b?b.stroke+1:0;
      if(!b)return null;
      const label=playerWon?(b.hitter===0&&b.special==='erne'?'Erne':state.rallyTrick==='tweener'?'Tweener':state.rallyTrick==='flick'?'Squash flick':b.hitter===0&&b.special==='atp'?'Around the post':
          b.hitter===0&&b.kind==='smash'?'Smash winner':b.battle>=2?'Hands battle':state.rallyDive==='player'?'Diving save':shots>=12?'Long rally':
          b.hitter===0&&state.landing?.close&&state.landing.in?'On the line':''):
        state.rallyDive==='cpu'?'Opponent diving save':shots>=14?'Long rally':b.hitter===1&&b.special==='erne'?'Opponent Erne':'';
      return label?{label,shots}:null;
    }
    // Scouting: each of the person's shots adds to decaying counts (about the last dozen shots count).
    function scoutShot(x,kind,atNet){
      const sc=state.scout;
      for(const key in sc)if(key!=='n')sc[key]*=.92;
      sc[x<0?'left':'right']++;sc[kind]=(sc[kind]??0)+1;if(atNet)sc.net++;sc.n=Math.min(40,sc.n+1);
    }
    // The person's habits as the opponent reads them; known once it has seen a few shots.
    function habits(){
      const sc=state.scout,sides=sc.left+sc.right||1,all=sc.drive+sc.dink+sc.lob+sc.slice||1;
      return {known:sc.n>=6&&state.mode==='match',side:(sc.right-sc.left)/sides,lob:sc.lob/all,dink:sc.dink/all,drive:sc.drive/all,net:sc.net/sides};
    }
    // The opponents' style with the current plan and what they have read applied (the partner plays its style).
    function playStyle(team){
      const base=styles[state.style];
      if(team!==1||state.mode!=='match')return base;
      const plan=gamePlans[state.aiPlan.id],h=habits(),read=adapt[state.level]??.5;
      const watch=(v,from,span)=>h.known?clamp((v-from)/span,0,1)*read:0;
      const m=key=>plan[key]??1;
      return {...base,dink:base.dink*m('dink')*(1+.4*watch(h.drive,.55,.3)),drive:base.drive*m('drive'),
        lob:base.lob*m('lob')*(1+.8*watch(h.net,.45,.4)),slice:base.slice,net:Math.min(.98,base.net*m('net')),
        speedup:base.speedup*m('speedup')*(1+.6*watch(h.dink,.35,.3)),backhand:plan.backhand??0,angle:plan.angle??1,
        lobWatch:watch(h.lob,.14,.16)};
    }
    // After each point: score the plan, and change it when it is losing (or now and then to test another).
    function reviewPlan(playerWon){
      if(state.mode!=='match')return;
      const ap=state.aiPlan,rate=adapt[state.level]??.5;
      ap.record[ap.id].plays++;if(!playerWon)ap.record[ap.id].won++;
      ap.points++;ap.recent.push(!playerWon);if(ap.recent.length>4)ap.recent.shift();
      const lost=ap.recent.filter(w=>!w).length;
      const losing=ap.points>=3&&lost>=3,restless=ap.points>=7&&random()<.25*rate;
      if((losing&&random()<.25+.75*rate)||restless){
        let next=ap.id,best=-Infinity;
        for(const [id,r] of Object.entries(ap.record)){
          if(id===ap.id)continue;
          const score=(r.won+1)/(r.plays+2)+random()*(.45-.25*rate);
          if(score>best){best=score;next=id;}
        }
        ap.id=next;ap.points=0;ap.recent=[];ap.switches++;
        state.aiNote={text:(state.players.length>2?'Opponents':'Opponent')+': '+gamePlans[next].note,at:state.clock};
        return;
      }
      // Otherwise, now and then, let the person know a habit has been noticed.
      const h=habits();
      if(!h.known||random()>rate)return;
      const note=Math.abs(h.side)>.45?(h.side>0?'right':'left'):h.lob>.24?'lob':h.dink>.6?'dink':h.drive>.72?'drive':'';
      if(note&&state.clock-(state.noted[note]??-99)>45){
        state.noted[note]=state.clock;
        const who=state.players.length>2?'Opponents are':'Opponent is';
        state.aiNote={text:who+' '+({right:'reading your shots to the right',left:'reading your shots to the left',lob:'watching for your lob',
          dink:'ready to attack your dinks',drive:'blocking back your drives'})[note],at:state.clock};
      }
    }
    function finish(winner,reason){
      if(state.phase!=='rally')return;
      state.highlight=highlightOf(winner===0);
      // A point decided by a bounce within 4 inches of a line (a winner that clipped it, or a ball just out) gets a line review.
      const land=state.landing,last=state.ball;
      state.lineCall=land?.close&&Math.abs(land.margin)<1/3&&last&&land.stroke===last.stroke&&land.hitter===last.hitter&&land.line!==2?{...land,winner}:null;
      if(winner===0&&state.ball?.special==='putaway')state.shotPlay.putawayWon++;
      state.lastRally=state.ball?state.ball.stroke+1:0;
      state.phase='point';state.streak=0;state.after=0;
      clearShot();
      // Reactions (drawing only): the winners pump a fist, the losers drop the head.
      for(const pl of state.players)pl.react={kind:pl.team===winner?'win':'lose',at:state.clock};
      if(state.ball?.battle)state.teamPlay[winner?'battlesLost':'battlesWon']++;

      const playerWon=winner===0,format=scorings[state.scoring];
      reviewPlan(playerWon);
      // Momentum: winning rallies builds it, losing one costs a lot. The opponent's run counts rallies won.
      let enteredZone=false;
      if(playerWon){state.cpuRun=0;enteredZone=shiftMomentum(.08);}
      else{state.cpuRun++;shiftMomentum(-.45);}
      const scored=state.mode==='match'&&(format.rally||winner===state.server);
      state.result={playerWon,scored};
      let gameOver=false,second=false;
      const doubles=state.players.length>2;
      if(state.mode==='match'){
        let sideOut=winner!==state.server;
        if(scored){
          state.score[winner]++;
          if(state.score[winner]>=format.to&&state.score[winner]-state.score[1-winner]>=2)gameOver=true;
        }
        if(doubles&&!format.rally&&sideOut&&state.serverNumber===1){
          // Doubles: the first server's partner serves before the serve passes to the other team.
          sideOut=false;second=true;state.serverNumber=2;state.serverPlayer=mateOf(state.serverPlayer);
        }
        // The serving team swaps courts each time it scores.
        if(doubles&&scored&&winner===state.server)state.right[winner]=mateOf(state.right[winner]);
        if(sideOut){state.server=winner;state.serverNumber=1;}
        if(gameOver){
          state.games[winner]++;
          if(state.games[winner]>=lengths[state.length].games)state.phase='done';
          else{
            // Next game: scores reset and the other player opens the serving.
            state.lastGame=[...state.score];state.score=[0,0];
            state.gameServer=1-state.gameServer;state.server=state.gameServer;state.serverNumber=doubles?2:1;
          }
        }
        // A new serving team starts from its right court (rally scoring: the court that matches its score).
        if(!doubles)state.serverPlayer=state.server;
        else if(sideOut||gameOver){
          const right=state.right[state.server];
          state.serverPlayer=format.rally&&state.score[state.server]%2?mateOf(right):right;
        }
        state.secondServer=second;
        state.feedback=state.phase==='done'?(playerWon?'Match won':'Opponent wins the match'):
          gameOver?(playerWon?'Game won':'Game to the opponent'):
          scored?(playerWon?'Point won · +1':'Opponent scores · +1')+(format.rally&&sideOut?' · serve':''):second?'Second server':'Side out';
      }else{
        state.server=0;
        state.feedback=playerWon?'Rally won':'Rally lost';
      }
      if(enteredZone)state.feedback+=' · In the zone';
      if(state.phase==='done')for(const pl of state.players)if(pl.team===winner)pl.react.final=true;
      const next=state.phase==='done'?'':state.mode==='practice'?' Serve again when ready.':
        (gameOver?' Game '+(state.games[0]+state.games[1]+1)+'.':'')+(state.serverPlayer===0?' Your serve.':state.serverPlayer===2?' Your partner serves.':
          doubles?' Opponents serve.':' Opponent serves next.');
      state.message=state.feedback+'. '+reason+'.'+next+(state.cpuRun===3&&state.mode==='match'&&!gameOver?' The opponent is on a run.':'');
      signal(playerWon?'clap':'point');
    }
    function flightTime(from,x,y,shot,power){
      return clamp(Math.hypot(x-from.x,y-from.y)/(shot.speed*(.82+.29*power)),shot.flight,2.12);
    }
    // hitter is the team that hits; by is the player (the same index in singles).
    function launch(hitter,from,target,shot,power,stroke,airTime,by=hitter){
      const side=hitter===0?1:-1,x=target[0],y=target[1]*side;
      const t=airTime??(stroke===0?1.3:flightTime(from,x,y,shot,power));
      const g=lift(shot.spin,Math.hypot(x-from.x,y-from.y)/t);
      state.ball={x:from.x,y:from.y,z:from.z,vx:(x-from.x)/t,vy:(y-from.y)/t,
        vz:(radius-from.z+.5*g*t*t)/t,hitter,by,stroke,bounces:0,land:[x,y],rot:0,
        spin:shot.spin,launchSpin:shot.spin,kind:shot.label.toLowerCase(),serveSide:Math.sign(from.x),trail:[]};
      const player=state.players[by];
      // Who should take it: the receiver diagonally across for a serve; in doubles whoever can reach it first
      // (the forehand down the middle when it is close), otherwise whoever covers where it lands.
      state.ball.owner=stroke===0||state.players.length===2?ownerOf(1-hitter,stroke===0?-from.x:x):firstToBall(1-hitter,state.ball);
      if(stroke>0)announce(state.ball);
      // A lob that lands well behind the person: one they would have to turn and run down.
      if(hitter===1&&shot.label==='Lob'&&y<state.players[0].y-1.5)state.ball.over=true;
      // The same for the AI: a lob landing well behind the player it is meant for goes over their head.
      const taker=state.players[state.ball.owner];
      if(hitter!==1&&shot.label==='Lob'&&taker&&y>taker.y+3)state.ball.over=true;
      // Doubles hand battle: a hard ball struck from the kitchen line at a player who is also up at the net, and
      // every hard volley back. battle counts the hard shots in the exchange; the timing windows shrink while it lasts.
      const receiver=state.players[state.ball.owner];
      if(state.players.length>2&&stroke>=2&&(shot.label==='Drive'||shot===smash)&&power>=.74&&Math.abs(from.y)<11.5&&Math.abs(receiver.y)<11.5){
        state.ball.battle=(from.battle??0)+1;
        if(state.ball.battle===1)state.teamPlay.battles++;else state.teamPlay.exchanges++;
      }
      // The other side split-steps as the ball is struck: a small hop that lands balanced and ready.
      for(const o of state.players)if(o.team!==hitter)o.splitAt=state.clock;
      if(stroke>1&&!from.bounces)player.volleyUntil=state.clock+swingTime;
      player.swing=swingTime;
      player.form=stroke===0?'serve':(from.x-player.x)*side<0?'backhand':'forehand';
      player.style=shot.label.toLowerCase();
      const kind=shot===smash?'smash':stroke===0?'serve':!from.bounces&&from.y!==0&&Math.abs(from.y)<13.5?'volley':player.style;
      player.strokePose={at:state.clock,kind,backhand:kind!=='smash'&&player.form==='backhand',contact:[from.x,from.y,from.z],power};
      state.ball.hitAt=state.clock;
      state.phase='rally';
      shotClock=0;
      if(stroke===0){state.rallyDive='';state.rallyTrick='';state.landing=null;}
      signal(stroke===0?'serve':player.style);
    }
    // Serve types follow the selected shot: drive is a flat serve, slice a low skidding spin serve,
    // lob a high deep serve and dink a soft, safe placement.
    const serveTypes={
      drive:{label:'Flat serve',speed:42,flight:.86,spin:.3,margin:.32,spread:1},
      slice:{label:'Spin serve',speed:34,flight:.98,spin:-.34,margin:.42,spread:.85},
      lob:{label:'Lob serve',speed:21,flight:1.62,spin:-.1,margin:1.6,spread:.8},
      dink:{label:'Soft serve',speed:26,flight:1.14,spin:0,margin:.8,spread:.55}
    };
    // The receiver's diagonal box, as [x,depth] for the hitter's side. aimX runs across it, aimDepth along it.
    function serveTarget(p,fill=.77){
      const across=-Math.sign(p.x||1),deep=fill>1?1.4:fill>serveIdeal[1]?(fill-serveIdeal[1])*6:fill<.45?-(.45-fill)*9:0;
      return [across*clamp(5+aimX*across*4.1,.7,9.4),clamp(15.2+aimDepth*5.5+deep,8,21.5)];
    }
    function serveGrade(fill){
      return fill<serveTap?'Safe serve':fill<.45?'Soft serve':fill<serveIdeal[0]?'Good serve':
        fill<=serveIdeal[1]?'Perfect serve':fill<=1?'Big serve':'Overcharged';
    }
    function serve(fill=serveTap*.5){
      if(state.phase!=='ready')return;
      const hitter=state.server,p=state.players[state.serverPlayer],side=hitter===0?1:-1,mine=state.serverPlayer===0;
      const type=serveTypes[mine?state.shot:'drive']??serveTypes.drive,grade=serveGrade(fill);
      state.serveSwing=null;
      const from={x:p.x,y:p.y+side*.38,z:2.15};
      let [x,y]=serveTarget(p,fill);
      const safe=grade==='Safe serve',perfect=grade==='Perfect serve',over=grade==='Overcharged';
      if(safe){x=x*.7+Math.sign(x)*1.5;y=y*.7+14*.3;}
      // Errors grow with distance from the sweet spot; a perfect serve lands close to where it was aimed.
      const miss=perfect?.5:safe?1.1:grade==='Good serve'?1.7:grade==='Soft serve'?2.4:3.1;
      x+=(random()-.5)*miss*type.spread*1.6;y+=(random()-.5)*miss*type.spread*2.2;
      if(over)y=Math.max(y,22.9+random()*1.6);
      const power=safe?.5:clamp(.45+Math.min(fill,1)*.55,.45,1);
      const speed=type.speed*(perfect?1.08:1)*(.8+.3*power);
      const natural=clamp(Math.hypot(x-from.x,y*side-from.y)/speed,type.flight*(perfect?.94:1),2.2);
      let flight=Math.max(natural,safeFlight(from,x,y,type.margin,type.spin));
      state.feedback='';state.result=null;state.message='Let the serve and return bounce.';
      launch(hitter,from,[x,y],{label:'serve',speed,depth:y,flight:type.flight,spin:type.spin},power,0,flight,p.index);
      if(grade==='Soft serve'&&fill<.25&&random()<.55){
        // Barely charged: the serve dies into the net.
        const b=state.ball,fraction=-from.y/(b.land[1]-from.y),time=flight*fraction;
        b.vz=(netHeight(from.x+(x-from.x)*fraction)-.5-from.z+.5*gOf(b)*time*time)/time;
      }
      state.ball.serveType=type.label;
      if(mine){
        // A well-struck serve draws a weaker return; a soft one invites the opponent to attack.
        state.ball.replyQuality=perfect||grade==='Big serve'?'weak':safe||grade==='Soft serve'?'strong':undefined;
        state.serveGrade=grade;state.feedback=grade==='Safe serve'?type.label:grade;state.feedbackTime=state.clock+1.1;
        if(perfect)signal('perfect');
      }
      state.serveMeter=null;state.target=null;aimX=0;aimDepth=0;
    }
    // The serve is struck a moment after the release: the ball drops from the free hand while the paddle swings
    // through low to high. Placement is fixed at the release; only the animation fills the gap.
    const serveSwingTime=.16;
    function queueServe(fill){
      if(state.phase!=='ready'||state.serveSwing)return;
      state.serveSwing={fill,start:state.clock,at:state.clock+serveSwingTime,load:.3+.7*clamp(fill/serveMax,0,1)};
      if(state.serveMeter)state.serveMeter.released=true;
    }
    function startServeCharge(){
      if(state.phase!=='ready'||state.serverPlayer!==0||state.serveMeter||state.serveSwing)return;
      state.serveMeter={fill:0,ideal:serveIdeal,max:serveMax,rate:1/serveFillTime,grade:''};
      state.message='Release in the gold.';
    }
    function move(p,x,y,dt,limit,side,brake=false){
      const protect=brake||p.volleyUntil>state.clock;
      if(protect&&side*p.y>=kitchenLine&&Math.min(Math.abs(x),Math.abs(p.x))<=10.34){
        y=side*Math.max(side*y,kitchenStop);
      }
      const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
      if(state.clock-(p.getUpAt??-9)<.3)limit*=.6;
      if(state.clock<(p.lungeUntil??-9))limit*=.45;
      const speed=Math.min(limit,d*5);
      const reversing=p.vx*dx+p.vy*dy<-.35;
      const blend=1-Math.exp(-dt*(reversing?4.85:10.5));
      p.vx+=(dx*speed/(d||1)-p.vx)*blend;
      p.vy+=(dy*speed/(d||1)-p.vy)*blend;
      moveOnCourt(p,dt,side,protect);
      if((p.x===-13&&p.vx<0)||(p.x===13&&p.vx>0))p.vx=0;
      if((side*p.y===2&&side*p.vy<0)||(side*p.y===26.5&&side*p.vy>0))p.vy=0;
      p.step+=Math.hypot(p.vx,p.vy)*dt*1.18;
      p.swing=Math.max(0,p.swing-dt);
    }
    function moveOnCourt(p,dt,side,brake=false){
      const x=clamp(p.x+p.vx*dt,-13,13);
      let depth=side*(p.y+p.vy*dt);
      if(brake&&side*p.y>=kitchenLine&&Math.min(Math.abs(x),Math.abs(p.x))<=10.34&&
        side*p.vy<0&&depth<kitchenStop){
        depth=Math.max(depth,Math.min(side*p.y,kitchenStop));
        p.vy=0;
      }
      p.x=x;
      p.y=side*clamp(depth,2,26.5);
    }
    function netHeight(x){
      return 2.833+Math.min(1,Math.abs(x)/10)*.167;
    }
    // The shortest flight time that clears the tape by margin. Spin changes the arc, and the arc depends on
    // the speed, which depends on the time, so refine the answer a few times.
    function safeFlight(from,x,y,margin,spin=0){
      const f=Math.abs(from.y)/(Math.abs(from.y)+y);
      const netX=from.x+(x-from.x)*f;
      if(f<=0||Math.abs(netX)>11.3)return 0;
      const rise=netHeight(netX)+radius+margin-from.z*(1-f)-radius*f;
      if(rise<=0)return 0;
      const distance=Math.hypot(x-from.x,Math.abs(from.y)+y);
      let t=Math.sqrt(rise/(.5*gravity*f*(1-f)));
      for(let i=0;i<4&&spin;i++)t=Math.sqrt(rise/(.5*lift(spin,distance/t)*f*(1-f)));
      return t;
    }
    function contact(p,b,side,extra){
      if(side*b.y<.25||b.z<.35||b.z>4.85)return 0;
      const distance=Math.hypot(b.x-p.x,(b.y-p.y)*1.08);
      if(distance>reach+extra)return 0;
      return clamp(1-.20*Math.abs(b.z-2.38)-.12*distance,.12,1);
    }
    function shotContact(p,b,side,shot,extra=.4){
      if(shot==='drive'&&b.kind==='lob'&&b.vz<=.45&&b.z>=4.20&&b.z<=6.9&&side*b.y>.25){
        const distance=Math.hypot(b.x-p.x,(b.y-p.y)*1.14);
        if(distance<=2.65)return {quality:clamp(.92-distance*.16,.45,.92),overhead:true};
      }
      const quality=contact(p,b,side,extra);
      return quality?{quality,overhead:false}:null;
    }
    function kitchenFault(p,side){
      // Allow a small margin at the painted line for the character's foot animation.
      return side*p.y<kitchenFaultDepth&&Math.abs(p.x)<=10;
    }
    function isLegalLanding(b){
      const side=b.hitter===0?1:-1;
      return Math.abs(b.x)<=10+radius&&b.y*side>0&&b.y*side<=22+radius&&
        (b.stroke!==0||b.y*side>7+radius&&b.x*b.serveSide<=0);
    }
    // Topspin kicks up and forward off the court; slice stays low and checks up. Most spin is used up.
    function bounce(b){
      b.bounces=1;b.z=radius;b.bounceAt=state.clock;b.vz=Math.min(20,-b.vz*(.61+b.spin*.25));
      const rebound=.77+b.spin*.2;
      b.vx*=rebound;b.vy*=rebound;b.spin*=.3;
    }
    function advance(b,dt){
      const g=gOf(b);
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt-.5*g*dt*dt;b.vz-=g*dt;
      b.rot=(b.rot||0)+(b.spin||0)*dt*70;
    }
    // Standing outside the sideline with a drive chosen means waiting for the ball to run wide of the post.
    const wideIntent=p=>intent?.shot==='drive'&&Math.abs(p.x)>10.4;
    // A contact wide enough to go around the post: a drive from there to a normal depth (12 ft) passes outside the post
    // (11.5 ft) and still lands half a foot inside the sideline.
    const aroundPost=b=>{
      const side=Math.sign(b.x),f=-b.y/(-b.y+12);
      return Math.abs(b.x)>11.6&&side*(b.x+(side*11.5-b.x)/f)<=9.5;
    };
    const wideReach=2.5;
    const widePoint=(p,b)=>Math.sign(b.x)===Math.sign(p.x)&&-b.y<12&&b.z<4.2&&aroundPost(b);
    // Whether the ball, after its legal bounce, carries out wide of the post on the player's side at a playable height
    // in reach of the footwork assist.
    function runsWide(p,ball,help){
      const b={...ball},step=1/60;
      for(let t=0;t<1.7;t+=step){
        advance(b,step);
        if(b.z<=radius&&b.vz<0){if(b.bounces||!isLegalLanding(b))return false;bounce(b);}
        if(b.bounces&&widePoint(p,b)&&b.z>.38){
          const d=Math.hypot(b.x-Math.sign(b.x)*1.28-p.x,b.y-.8-p.y);
          return d<=help.reach+wideReach&&d<=(t+.09)*help.speed;
        }
      }
      return false;
    }
    function findStance(p,ball,{help=assists[state.assist]??assists.full,horizon=.95}={}){
      // Predict a legal strike within a few steps. Getting into range is still manual.
      const hand=ball.x<p.x?-1:1;
      // A ball that will run wide of the post (a sharp angle) is taken out there for an around-the-post shot, with
      // any shot but a lob, once the player is on that side; standing outside the sideline with Drive still waits for one.
      const waitWide=wideIntent(p)||intent.shot!=='lob'&&runsWide(p,ball,help);
      const immediate=shotContact(p,ball,-1,intent.shot);
      // Already running back after a lob that went over: keep running with it for the tweener or flick.
      const runningBack=ball.over&&ball.kind==='lob'&&Boolean(ball.bounces)&&ball.vy<-2&&p.vy<-3;
      if((ball.bounces||ball.stroke>=2)&&immediate&&!runningBack&&(immediate.quality>.40||!ball.bounces)&&(!waitWide||widePoint(p,ball)))
        return {x:p.x,y:p.y,hand,wide:waitWide};
      const b={...ball};
      let best=null,cost=Infinity,wide=null,wideCost=Infinity,last=-1,chase=null,chaseCost=Infinity;
      const lunges=[];
      const step=1/60;
      // Waiting for a ball to run wide of the post keeps the short look-ahead, so the wide contact is the one chosen.
      const ahead=waitWide?Math.min(horizon,.72):horizon;
      for(let t=0;t<=ahead;t+=step){
        const overhead=intent.shot==='drive'&&b.kind==='lob'&&b.vz<=.45&&b.z>=4.2&&b.z<=6.9;
        if((b.bounces||b.stroke>=2)&&b.y<-.65&&b.z>.38&&(b.z<4.85||overhead)){
          const x=clamp(b.x-hand*(overhead?.62:1.28),-13,13);
          // Assistance cannot carry a player who is outside the kitchen across its line for a volley.
          const boundary=!b.bounces&&-p.y>=kitchenLine?-kitchenStop:-2;
          const y=clamp(b.y-.8,-26.5,boundary);
          const d=Math.hypot(x-p.x,y-p.y);
          const value=d+t*2+Math.abs(b.z-(overhead?5.8:2.38))*.65-(overhead?1.25:0);
          // A ball running wide of the post is slow and easy to read: the run out to it gets a little extra reach.
          if(waitWide&&!overhead&&widePoint(p,b)&&d<=help.reach+wideReach&&d<=(t+.09)*help.speed&&value<wideCost){wide={x,y,hand,wide:true};wideCost=value;}
          if(d<=help.reach&&d<=(t+.09)*help.speed){
            last=t;
            if(value<cost){best={x,y,hand};cost=value;}
          }else if(!overhead&&b.z<3.4){
            // A lunge: a ball a stride too far (a short angle, a low ball out wide) is reached by stopping short and
            // stretching for it, a long last step with the paddle out.
            const short=d-(help.lunge??lungeReach);
            // At the player's own running pace: the assist does not carry a player into a lunge.
            if(short>0&&short<=help.reach+.5&&short<=(t+.09)*Math.min(help.speed,12.55))
              lunges.push({t,value,spot:{x:p.x+(x-p.x)*short/d,y:p.y+(y-p.y)*short/d,hand,lunge:true}});
          }
        }
        // Chasing a lob that has bounced behind the player: run back with the ball, net behind you, and play it
        // facing the back fence. Low, it goes between the legs (a tweener); higher, a wrist flick over the shoulder.
        if(!waitWide&&b.kind==='lob'&&b.bounces&&b.vy<-2&&b.y<-11&&b.z>.45&&b.z<4.5){
          const flick=b.z>=2.3,x=clamp(b.x+(flick?hand*1.15:0),-13,13),y=clamp(b.y+(flick?.45:.6),-26.5,-2);
          const d=Math.hypot(x-p.x,y-p.y),value=d+t*2;
          if(d<=help.reach+3.5&&d<=(t+.09)*help.speed*1.1&&value<chaseCost){chase={x,y,hand,chase:true};chaseCost=value;}
        }
        advance(b,step);
        if(b.z<=radius&&b.vz<0){
          if(b.bounces||!isLegalLanding(b))break;
          bounce(b);
        }
      }
      // A lunge only when no set stance is in time. It stays provisional: each tick looks again, and a set stance
      // replaces it as soon as the player has run close enough.
      let lunge=null;
      for(const l of lunges)if(!lunge||l.value<lunge.value)lunge=l;
      lunge=lunge?.spot??null;
      // Waiting for an around-the-post ball: keep waiting unless an ordinary contact is about to be the last.
      if(waitWide)return wide??(last<.3?best:null);
      // Running back after a lob over your head plays the tweener or flick: when sprinting, when already running
      // back, when no set stance is in time, or when the set stance would mean backing up five feet or more.
      if(chase&&ball.over&&(down.has('shift')||stick.sprint||runningBack||!best||best.y<p.y-5))return chase;
      return best??lunge;
    }
    function strikeTime(player,ball,position,speed=15,horizon=.84){
      const p={...player},b={...ball},step=1/120;
      let best=-Infinity,when=0,last=0,contactPosition=[ball.x,ball.y,ball.z],volley=!ball.bounces,overhead=false;
      for(let t=0;t<horizon;t+=step){
        const hit=(b.bounces||b.stroke>=2)&&(!position.wide||widePoint(player,b))&&shotContact(p,b,-1,intent.shot,position.lunge?.4+lungeArm:.4);
        if(hit){
          if(b.bounces&&volley&&best>-Infinity)break; // An available volley takes priority over waiting for a bounce.
          last=t;
          const grade=hit.quality-t*.22+(hit.overhead?.54:0);
          if(grade>best){
            best=grade;when=t;
            contactPosition=[b.x,b.y,b.z];volley=!b.bounces;overhead=hit.overhead;
          }
        }
        move(p,position.x,position.y,step,speed,-1,!b.bounces&&b.stroke>=2);
        advance(b,step);
        if(b.z<=radius&&b.vz<0){
          if(b.bounces||!isLegalLanding(b))break;
          bounce(b);
        }
      }
      return {at:state.clock+when,last:state.clock+last,contact:contactPosition,volley,overhead,found:best>-Infinity};
    }
    // The read: from the opponent's hit, predict where the ball bounces and when the player can meet it,
    // so the timing meter and a bounce ring show the whole approach before a shot key is pressed.
    function readIncoming(){
      const p=state.players[0],b=state.ball;
      if(!b||b.hitter!==1)return;
      const saved=intent;
      intent=intent??{shot:state.shot};
      try{
        const run={reach:40,speed:12.55};
        const spot=findStance(p,b,{help:run,horizon:2.4})??{x:p.x,y:p.y,hand:b.x<p.x?-1:1};
        const strike=strikeTime(p,b,spot,run.speed,2.4);
        const read=state.read?.ball===b?state.read:{ball:b,start:state.clock};
        if(!read.land&&!b.bounces){
          const c={...b,trail:[]},step=1/120;
          for(let t=0;t<3;t+=step){
            advance(c,step);
            if(c.z<=radius&&c.vz<0){read.land=[c.x,c.y];read.landAt=state.clock+t;read.out=!isLegalLanding(c);break;}
          }
        }
        Object.assign(read,{contactAt:strike.found?strike.at:read.contactAt,found:strike.found||read.found,
          volley:strike.volley,checked:state.clock});
        state.read=read;
      }finally{intent=saved;}
    }
    // Meter fields for the incoming ball at a given clock; power is 0 to 1.
    function meterFields(contactAt,time,power,extra){
      const start=state.read?.ball===state.ball?state.read.start:Math.min(state.clock,contactAt-meterLead);
      const pressBy=contactAt-chargeTime>start+.02?meterAt(contactAt-chargeTime,contactAt,start):0;
      return {marker:meterAt(time,contactAt,start),center:meterSplit+meterScale*meterLead,
        window:perfectNow()*meterScale,good:goodNow()*meterScale,pressBy,power,
        perfect:Math.abs(time-contactAt)<=perfectNow(),grade:'',until:Infinity,...extra};
    }
    function shotTarget(p,shot,power){
      const x=aimX*8.75;
      let y=shot.depth+(power-.55)*(shot===shots.dink?4:7.2)+aimDepth*(shot===shots.dink?2.3:5);
      return [x,clamp(y,2,21.5)];
    }
    function respond(){
      const p=state.players[0],b=state.ball;
      if(state.phase!=='rally'||b.hitter===0)return false;
      if(!b.bounces&&b.stroke<2)return false;
      const hit=shotContact(p,b,-1,intent.shot,stance?.lunge?.4+lungeArm:.4);
      if(!hit)return false;
      if(!b.bounces&&kitchenFault(p,-1)){
        finish(1,'Kitchen volley fault. You were inside the line before the volley');return true;
      }
      const quality=hit.quality,shot=hit.overhead?smash:shots[intent.shot];
      // Balance at contact: how far the player still was from the strike spot, and how fast they were moving.
      const off=stance&&!stance.manual?Math.hypot(p.x-stance.x,p.y-stance.y):0;
      // A lunge is a stretch: a little less balance and control (but nothing like a dive).
      const footwork=clamp(1-Math.max(0,off-.4)*.32-Math.max(0,Math.hypot(p.vx,p.vy)-4)*.055,.3,stance.lunge?.74:1);
      state.lastFootwork=footwork;
      state.power=Math.min(1,powerOf(intent.releasePower??state.charge)*(.86+.14*footwork)*(state.zone?1.04:1)*(stance.lunge?.82:1));
      const offset=(intent.releasedAt??state.clock)-stance.contactAt;
      // Still holding when the swing comes after the green window closes counts as overheld.
      // The swing can be forced before overholdWindow when the ball is about to leave reach.
      const holding=intent.releasedAt===null;
      const perfectWindow=perfectNow();
      const overheld=offset>=overholdNow()||holding&&offset>perfectWindow;
      const perfect=intent.releasedAt!==null&&Math.abs(offset)<=perfectWindow;
      // A fast volley can leave reach right at contact, forcing the swing while the button is still held.
      // Holding into the window then counts as good timing rather than a late release.
      const good=intent.releasedAt!==null?Math.abs(offset)<=goodNow():offset<=perfectWindow&&offset>=-goodNow();
      const early=offset<-goodNow();
      const grade=overheld?'Overheld':perfect?'Perfect timing':good?'Good timing':early?'Early release':'Late release';
      let [x,y]=shotTarget(p,shot,state.power);
      const error=(random()-.5)*((1-quality)*(perfect?1.6:good?4.2:5.9)*(.7+state.power)+(1-footwork)*3.4);
      x+=error;
      if(perfect){
        x=clamp(x,-9.45,9.45);
        if(shot===shots.dink)y=Math.max(2.4,y-.6);
        if(shot===shots.lob)y=Math.min(21.5,y+1.4);
      }
      if(early){
        x=clamp(x*.62,-7.5,7.5);
        y=shot===shots.dink?Math.max(5.75,y):Math.max(10.5,y-2.45);
      }
      const volleys=!b.bounces;
      if(overheld){
        x=clamp(x,-9.2,9.2);
        if(shot!==shots.dink)y=25.75;
      }
      let spin=shot.spin;
      if(perfect&&shot===shots.drive)spin+=.15;
      if(perfect&&shot===shots.dink)spin=-.14;
      const natural=flightTime(b,x,y,shot,state.power);
      let flight=natural;
      if(overheld&&shot!==shots.dink)flight=Math.max(natural,safeFlight(b,x,y,.35,spin));
      else if(perfect)flight=Math.max(natural*(shot===shots.lob?.91:.82),safeFlight(b,x,y,.19,spin));
      else if(early)flight=Math.max(natural*1.11,safeFlight(b,x,y,.45,spin));
      if(hit.overhead)flight=Math.max(safeFlight(b,x,y,.24,spin),flight);
      let reply=perfect?'weak':early?'attack':'strong',special='';
      const clean=perfect||good;
      // Against a heavy ball only a perfect reply turns the pressure around: a good one is neutral, anything less is attacked.
      if(b.heavy&&!perfect&&!early)reply=good?undefined:'attack';
      // Around the post: a ball wide of the post can be driven back outside it, below net height.
      const side=Math.sign(b.x),wide=Math.abs(b.x)>11.4&&-b.y<12&&b.z<4.2;
      if(wide&&!overheld&&!hit.overhead&&shot!==shots.lob){
        const depth=clamp(10+aimDepth*4+(state.power-.55)*5,6.5,17),f=-b.y/(-b.y+depth);
        // The furthest-inside landing that still passes the post line by half a foot.
        const inside=side*(b.x+(side*11.5-b.x)/f);
        if(inside<=9.75){
          x=side*clamp(Math.max(inside+.15,8.2+(1-quality)*(random()-.5)),inside+.05,9.75);y=depth;
          spin=shots.drive.spin;flight=Math.max(.42,flightTime(b,x,y,shots.drive,state.power)*.9);
          special='atp';reply=clean?'weak':'strong';state.shotPlay.atp++;
        }
      }
      // Reset block: a dink played on a hard volley soaks up the pace and drops into the kitchen.
      const incoming=Math.hypot(b.vx,b.vy);
      if(!special&&shot===shots.dink&&volleys&&incoming>27&&p.y>-15&&!overheld){
        special='reset';
        x=clamp(aimX*6+error*.5,-8.5,8.5);
        if(clean){y=clamp(3.4+aimDepth*1.1,2.3,5.6);spin=-.1;flight=Math.max(.72,safeFlight(b,x,y,perfect?.24:.5,spin));}
        else{y=7.6;spin=-.05;flight=Math.max(1.05,safeFlight(b,x,y,2.1,spin));}
        reply=perfect?'weak':clean?undefined:'attack';
      }
      // Running down a lob: a tweener (between the legs) or a squash-style flick back over the shoulder. It goes up
      // high and deep to buy time; only a clean one keeps the opponents from attacking it.
      // A lunge is a stretched, defensive get that hands the opponent a ball to attack. With partial assist, where
      // lunges are part of ordinary footwork, a clean one is only a little weaker.
      if(stance.lunge&&!special)reply=state.assist==='partial'?(perfect?undefined:good?'strong':'attack'):perfect?'strong':'attack';
      if(!special&&stance.chase&&b.y<p.y+.4&&!overheld){
        special=b.z>=2.3?'flick':'tweener';
        x=clamp(aimX*6.5+error*.7,-8.5,8.5);
        y=clamp(15.5+aimDepth*3.5+(state.power-.55)*4-(perfect?0:1.5),9,20);
        spin=-.06;
        flight=Math.max(1.35,safeFlight(b,x,y,perfect?1:1.5,spin),flightTime(b,x,y,shots.lob,state.power));
        reply=perfect?undefined:good?'strong':'attack';
      }
      // Third-shot drop: a dink from deep is a soft arc meant to land in the kitchen.
      if(!special&&shot===shots.dink&&p.y<-13.5&&!overheld){
        special='drop';
        x=clamp(aimX*7+error*.6,-9,9);
        y=early?8.6:clamp(4.6+aimDepth*1.2+(state.power-.55)*1.5-(perfect?.4:0),3,6.6);
        spin=-.08;
        flight=Math.max(natural*.85,safeFlight(b,x,y,perfect?.32:good?.6:1.15,spin));
        reply=perfect?'weak':good?undefined:'attack';
      }
      // A sitter punished: a clean drive, volley or smash on a weak, floating reply is a put-away, fast and hard to return.
      if(!special&&b.sitter&&clean&&!overheld&&!stance.lunge&&(hit.overhead||shot===shots.drive||shot===shots.slice)){
        special='putaway';
        flight=Math.max(flight*.88,safeFlight(b,x,y,.15,spin));
        reply='putaway';
        state.shotPlay.putaways++;
      }
      if(special==='drop'&&state.players.length>2&&b.stroke===1)state.teamPlay.drops++;
      const lunged=stance.lunge&&!special;
      scoutShot(x,shot===shots.dink?'dink':shot===shots.lob||special==='tweener'||special==='flick'?'lob':shot===shots.slice?'slice':'drive',p.y>-10);
      launch(0,b,[x,y],special==='tweener'||special==='flick'?{...shots.lob,spin}:spin===shot.spin?shot:{...shot,spin},state.power,b.stroke+1,flight);
      if(special==='tweener'||special==='flick'){p.strokePose.kind=special;state.rallyTrick=special;p.chaseUntil=state.clock+swingTime+.15;
        state.trick={by:p.index??0,kind:special,at:state.clock,clean};signal('trick');}
      // After a lunge the player needs a moment to push back up off the long step.
      if(lunged)p.lungeUntil=state.clock+.55;
      if(lunged||special==='tweener'||special==='flick')state.gets[lunged?'lunge':special]++;
      // For the animation: how the timing and balance looked at contact.
      Object.assign(p.strokePose,{timing:early?'early':overheld||grade==='Late release'?'late':'',footwork});
      state.ball.replyQuality=reply;
      state.ball.special=special;
      // A lob's disguise: a perfect one catches the net player leaning in (it turns later and backpedals slower).
      if(shot===shots.lob&&!special)state.ball.lobQuality=perfect?1:good?.55:.15;
      // A perfect drive or smash is a heavy ball (drawn with a bolder trail).
      if(special==='putaway'||perfect&&(hit.overhead||shot===shots.drive||shot===shots.slice))state.ball.heavy=special==='putaway'?1:.8;
      const enteredZone=shiftMomentum(overheld||early||grade==='Late release'?-.3:perfect?(special?.16:.09):good?0:0);
      if(footwork<.55)shiftMomentum(-.1);
      if(overheld){
        state.ball.overheld=true;
        if(shot===shots.dink){
          // A late dink arrives below the tape. Leave the usual collision to call the fault.
          const fraction=-b.y/(y-b.y),time=flight*fraction;
          const height=netHeight(b.x+(x-b.x)*fraction)-.42;
          state.ball.vz=(height-b.z+.5*gOf(state.ball)*time*time)/time;
        }
      }
      const meter=state.meter;
      clearShot();
      state.meter={...meter,grade,armed:false,until:state.clock+.78};
      pointer=null;
      if(!overheld){state.returns++;state.streak++;}
      state.feedbackTime=state.clock+1.12;
      const balance=lunged?'':footwork<.55?' · Off balance':footwork<.8?' · Stretched':'';
      const named={atp:'Around the post',reset:'Reset',drop:'Drop',tweener:'Tweener',flick:'Squash flick',putaway:'Put-away'}[special]??(lunged?'Lunge':'');
      state.feedback=grade+(named?' · '+named:'')+(b.heavy&&perfect?' · Matched':b.heavy&&!early?' · Under pressure':'')+balance+(enteredZone?' · In the zone':'');
      state.message=special==='tweener'?(clean?'Tweener! Between the legs and back in play. Get back in position.':'Tweener floated short. Get ready.'):
        special==='flick'?(clean?'Squash flick! Back over your shoulder and deep.':'Flick floated short. Get ready.'):
        lunged&&!overheld?(clean?'Lunge get. Push back up and recover.':'Stretched lunge. Recover fast.'):
        special==='atp'?'Around the post! Low and outside the net post.':
        special==='putaway'?'Put-away! The sitter is punished.':
        b.heavy&&perfect?'Matched their heavy ball. The pressure is back on them.':
        b.heavy&&!early&&!overheld?'Heavy ball: only a perfect reply turns it around. Get ready.':
        special==='reset'?(clean?'Reset. Pace soaked up into the kitchen.':'Reset popped up. Get ready.'):
        special==='drop'?(perfect?'Perfect drop. Follow it in to the kitchen.':good?'Drop shot. Move up.':'Drop floated. Expect an attack.'):
        footwork<.55&&!overheld?'Off balance. Set your feet earlier for a cleaner shot.':overheld?(shot===shots.dink?'Held too long. Dink stayed low.':'Held too long. Shot is sailing long.'):
        hit.overhead?grade+' · Overhead smash.':perfect?'Perfect timing. Extra pace and control.':
        early?'Early release. Get ready for an attacking reply.':grade+(volleys?' · Volley played.':' · Recover for the next ball.');
      if(perfect)signal('perfect');
      return true;
    }
    function dive(){
      if(state.phase==='rally'&&state.ball.hitter===1&&!state.players[0].dive){
        diveUntil=state.clock+.45;
      }
    }
    function startDive(p,b,side,manual,targetX,targetY,runSpeed){
      const behind=side*(b.y-p.y)>=-.55;
      const escaping=(b.x-p.x)*b.vx+(b.y-p.y)*b.vy>0;
      if(b.diveAttempted||(!manual&&(!b.bounces||(!behind&&!escaping))))return false;
      const ball={...b},step=1/60;
      const runner={...p};
      let option=null;
      for(let t=0;t<=.30;t+=step){
        const dx=ball.x-p.x,dy=ball.y-p.y,d=Math.hypot(dx,dy);
        const legal=ball.bounces||ball.stroke>=2&&!kitchenFault(p,side)&&side*ball.y>7.35;
        const nearEdge=manual||d>reach+.35;
        if(!manual&&legal&&contact(runner,ball,side,.4))return false;
        // The lunge covers extra ground, but needs time to extend before the second bounce.
        if(!option&&legal&&nearEdge&&ball.z>=.25&&ball.z<=3.8&&side*ball.y>2&&d>=2.4&&d<=Math.min(7.7,5.25+t*15))
          option={age:0,x:dx/d,y:dy/d,saved:false};
        if(!manual&&t>0)move(runner,targetX,targetY,step,runSpeed,side);
        advance(ball,step);
        if(ball.z<=radius&&ball.vz<0){
          if(ball.bounces||!isLegalLanding(ball))break;
          bounce(ball);
        }
      }
      if(!option)return false;
      b.diveAttempted=true;
      p.dive=option;p.swing=0;state.diveAt=state.clock;
      if(p===state.players[0]){
        pointer=null;diveUntil=0;clearShot();
        state.message='Diving for the ball…';
      }else state.message=p.team===0?'Your partner dives for the ball…':'Opponent dives for the ball…';
      signal('dive');
      return true;
    }
    // Erne: from near the kitchen line, leap around the kitchen corner to volley a wide ball from outside
    // the sideline, where the kitchen rule does not apply. Looks ahead for a ball passing the corner area.
    function startErne(p,b){
      if(b.hitter!==1||b.bounces||b.stroke<2||-p.y>kitchenLine+2.4||Math.abs(p.x)<6)return false;
      const ball={...b},step=1/60,s=Math.sign(p.x);
      for(let t=0;t<=.62;t+=step){
        advance(ball,step);
        if(ball.z<=radius)break;
        const across=ball.x*s;
        if(across>=9.9&&across<=12.8&&ball.y<-1&&ball.y>-6.6&&ball.z>=1.1&&ball.z<=4.6){
          // Land a little short of the ball, outside the sideline.
          const tx=s*Math.max(10.45,across-.9),ty=Math.min(-1.6,ball.y-.7);
          const dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy);
          if(d>6.4||d<.8)return false;
          b.diveAttempted=true;
          p.dive={age:0,x:dx/d,y:dy/d,saved:false,erne:true,scale:clamp(d/4.05,.6,1.6)};p.swing=0;state.diveAt=state.clock;
          pointer=null;diveUntil=0;clearShot();
          state.message='Erne! Leaping around the kitchen…';
          signal('dive');
          return true;
        }
      }
      return false;
    }
    function diveStep(p,dt,side){
      const dive=p.dive,before=dive.age;
      dive.age+=dt;
      // The body hits the court (drawing and sound only: 'diveLand').
      const touch=dive.erne?.55:.42;
      if(before<touch&&dive.age>=touch)signal('diveLand');
      const speed=19*(dive.scale??1)*Math.max(0,1-dive.age/.49)**1.3;
      p.vx=dive.x*speed;p.vy=dive.y*speed;
      moveOnCourt(p,dt,side,p.volleyUntil>state.clock);
      // Getting up off the court takes a moment, with slower feet for it.
      if(dive.age>=diveTime){p.dive=null;p.getUpAt=state.clock;}
    }
    function diveSave(p,b,side){
      const hitter=side===-1?0:1;
      if(p.dive.saved||p.dive.age>(p.dive.erne?diveTime-.08:.45)||b.hitter===hitter||b.z<.23||b.z>3.95||b.y*side<=.5||
        (!b.bounces&&(b.stroke<2||kitchenFault(p,side)))||Math.hypot(b.x-p.x,b.y-p.y)>4.65)return false;
      if(p.dive.erne){
        // Erne put-away: hard and angled, from outside the post. Aim steers it along the line or across.
        const s=Math.sign(p.x),x=clamp(s*(6.4+aimX*s*2.4)+(random()-.5)*1.2,-9.3,9.3),y=clamp(9.5+aimDepth*3+random()*1.5,7,15);
        const flight=Math.max(.42,safeFlight(b,x,y,.12,shots.drive.spin),flightTime(b,x,y,shots.drive,1)*.8);
        launch(hitter,b,[x,y],shots.drive,1,b.stroke+1,flight,p.index);
        state.ball.replyQuality='weak';state.ball.special='erne';
        p.dive.saved=true;state.diveSavedAt=state.clock;state.diveSavedBy=hitter;
        state.trick={by:p.index,kind:'erne',at:state.clock,clean:true};signal('diveSave');
        state.returns++;state.streak++;
        state.feedback='Erne!';state.feedbackTime=state.clock+1.3;
        state.message='Erne! Put away from outside the post.';
        signal('perfect');
        return true;
      }
      // A diving save pops up somewhere random in the far court, from the kitchen's edge to deep.
      const x=(random()*2-1)*8,y=8.5+random()*11.5;
      const flight=Math.max(flightTime(b,x,-side*y,shots.lob,.40),safeFlight(b,x,y,1.25,shots.lob.spin));
      launch(hitter,b,[x,y],shots.lob,.40,b.stroke+1,flight,p.index);
      if(hitter===0)state.ball.replyQuality='attack';
      p.dive.saved=true;state.rallyDive=hitter===0?'player':'cpu';
      state.diveSavedAt=state.clock;state.diveSavedBy=hitter;
      // Drawn like a trick shot: flash, swoosh and the name over the player (state.trick is drawing only).
      state.trick={by:p.index,kind:'dive',at:state.clock,clean:true};signal('diveSave');
      if(hitter===0){state.returns++;state.streak++;}
      state.feedback=hitter===0?'Diving save':'Opponent diving save';state.feedbackTime=state.clock+1.25;
      state.message=hitter===0?'Lob saved. Recover for an attacking reply.':'Opponent saves it with a lob.';
      return true;
    }
    function hitDown(){
      if(state.phase==='done')return;
      if(state.phase==='point'){
        if(state.after<.47)return;
        // This press only moves on to the next point; the serve starts with the next press, so tapping
        // through the point summary never fires a serve by accident.
        state.phase='ready';state.after=0;state.result=null;state.feedback='';placePlayers();
        state.message=state.serverPlayer===0?'Your serve. Aim, then hold a shot key to charge.':
          state.serverPlayer===2?'Your partner serves.':'Receive from the baseline.';
        return;
      }
      if(state.phase==='ready'){
        if(state.serverPlayer===0)startServeCharge();
        return;
      }
      if(state.ball?.hitter===1&&!stance&&!state.players[0].dive){
        intent={shot:state.shot,releasePower:null,releasedAt:null};
        state.setup='approach';
      }
    }
    function hitUp(){
      if(state.serveMeter&&state.phase==='ready'){queueServe(state.serveMeter.fill);return;}
      if(intent&&intent.releasedAt===null){
        intent.releasePower=state.charge;
        intent.releasedAt=state.clock;
      }
    }
    // Footwork for the animation: each foot stays planted on the court until the body has moved a stride away,
    // then steps to a spot ahead of the movement. Short sideways moves are a shuffle (the feet never cross),
    // fast runs turn the hips toward the run, and moving back is a quicker, shorter backpedal. Only drawing
    // reads this; it never changes play. side is the engine's (-1 near); f is the way the player faces.
    function footwork(p,side,dt,setting,opponent){
      const f=-side;
      let a=p.anim;
      if(!a||Math.hypot(p.x-a.x,p.y-a.y)>3){
        a=p.anim={x:p.x,y:p.y,vx:0,vy:0,ax:0,ay:0,yaw:0,turn:0,relax:0,gaze:[p.x,p.y+f*20,3],speed:0,back:0,
          feet:[-1,1].map(s=>({x:p.x+f*s*.5,y:p.y,z:0,t:-1,sx:0,sy:0,tx:0,ty:0,vx:0,vy:0,dur:.2,lift:.2}))};
      }
      const rawX=(p.x-a.x)/dt,rawY=(p.y-a.y)/dt;a.x=p.x;a.y=p.y;
      const k=1-Math.exp(-dt*32),vx=a.vx+(rawX-a.vx)*k,vy=a.vy+(rawY-a.vy)*k;
      const ka=1-Math.exp(-dt*9);
      a.ax+=((vx-a.vx)/dt-a.ax)*ka;a.ay+=((vy-a.vy)/dt-a.ay)*ka;
      a.vx=vx;a.vy=vy;
      const speed=Math.hypot(vx,vy),lu=f*vx,lv=f*vy;a.speed=speed;
      const backpedal=lv<-2&&Math.abs(lv)>Math.abs(lu)*.8;
      a.back+=((backpedal?1:0)-a.back)*k;
      // Hips turn toward a fast run; strokes, shuffles and backpedals keep facing the net.
      const turn=!setting&&!p.dive&&speed>9.5&&!backpedal?clamp(Math.atan2(lu,Math.max(.5,lv)),-1.15,1.15):0;
      a.yaw+=(turn-a.yaw)*(1-Math.exp(-dt*7));
      // Walking between points the whole body turns to face the way it walks, and back to the net on arrival.
      // Chasing a lob it turns to face the back fence, and back to the net once the shot is played.
      const chasing=state.clock<(p.chaseUntil??-9);
      const walk=chasing?(a.turn<0?-Math.PI:Math.PI):p.walking&&speed>1.2?Math.atan2(lu,lv):0;
      let spin=walk-a.turn;spin=Math.atan2(Math.sin(spin),Math.cos(spin));
      a.turn+=spin*(1-Math.exp(-dt*(chasing?10:6)));
      const between=(state.phase==='point'||state.phase==='done')&&Boolean(p.react);
      a.relax+=((between&&!p.dive?1:0)-a.relax)*(1-Math.exp(-dt*4));
      // The eyes follow the ball in play; between points they look where the player walks, at the opponent,
      // or down after losing the point. state.lookAt (set only by tools) overrides it.
      const b=state.ball,react=p.react,age=state.clock-(react?.at??-9);
      // While a volley is on (the ball in the air), a player at the kitchen line keeps both feet behind it: the
      // shoe's toe reaches about 0.3 ft past the foot point, so the foot stays 0.42 ft back from the line.
      a.guard=state.phase==='rally'&&Boolean(b)&&!b.bounces&&side*p.y>=kitchenLine-.05&&Math.abs(p.x)<=10.5;
      const keepOut=y=>a.guard?side*Math.max(side*y,kitchenLine+.42):y;
      const look=state.lookAt?state.lookAt:state.phase==='rally'&&b?[b.x,b.y,b.z]:
        react?.kind==='lose'&&age<1.5?[p.x+Math.sin(a.turn)*f*2.5,p.y+Math.cos(a.turn)*f*2.5,0]:
        p.walking&&speed>1.2?[p.x+vx*3,p.y+vy*3,4.5]:[opponent.x,opponent.y,4.8];
      const kg=1-Math.exp(-dt*(state.phase==='rally'?16:5));
      for(let j=0;j<3;j++)a.gaze[j]+=(look[j]-a.gaze[j])*kg;
      const cos=Math.cos(a.yaw+a.turn),sin=Math.sin(a.yaw+a.turn);
      // Where a foot sits under the body, plus a lead in seconds of the current velocity.
      // Braking shortens the lead (a stop plants the feet near the body, not where the run was heading).
      // Setting up for a stroke steps into its stance: front foot forward (the left for a forehand), back foot
      // back. When the swing is over the homes return under the body and the feet step back: recovery steps.
      const hand=p.form==='backhand'?-1:1;
      const home=(s,lead=0)=>{
        const u=s*(.5+(setting?.12:0)),v=setting?(s===-hand?.7:-.42):0;
        let px=vx+a.ax*lead*.6,py=vy+a.ay*lead*.6;
        if(px*vx+py*vy<0){px=0;py=0;}
        return [p.x+f*(u*cos+v*sin)+px*lead,keepOut(p.y+f*(v*cos-u*sin)+py*lead)];
      };
      const local=foot=>[f*(foot.x-p.x),f*(foot.y-p.y)];
      if(p.dive){
        // Mid-dive the feet travel with the body; they plant again when the player is up.
        for(const [i,foot] of a.feet.entries()){[foot.x,foot.y]=home(i?1:-1);foot.z=0;foot.t=-1;}
        return;
      }
      for(const [i,foot] of a.feet.entries()){
        if(foot.t<0)continue;
        // A foot in the air corrects its landing as the body speeds up or slows down.
        const left=(1-foot.t)*foot.dur+foot.dur*.5;
        foot.tx+=(vx-foot.vx)*left;foot.ty=keepOut(foot.ty+(vy-foot.vy)*left);foot.vx=vx;foot.vy=vy;
        foot.t=Math.min(1,foot.t+dt/foot.dur);
        const e=foot.t*foot.t*(3-2*foot.t);
        foot.x=foot.sx+(foot.tx-foot.sx)*e;foot.y=foot.sy+(foot.ty-foot.sy)*e;foot.z=Math.sin(Math.PI*foot.t)*foot.lift;
        if(foot.t>=1){foot.t=-1;foot.z=0;}
      }
      // A planted foot that ended up over the line slides back behind it.
      if(a.guard)for(const foot of a.feet)if(foot.t<0)foot.y=keepOut(foot.y);
      // A foot left far behind (a sudden burst) is dragged along rather than stretching the leg.
      for(const [i,foot] of a.feet.entries()){
        const dx=foot.x-p.x,dy=foot.y-p.y,d=Math.hypot(dx,dy);
        if(d>2.2){foot.x=p.x+dx*2.2/d;foot.y=p.y+dy*2.2/d;if(foot.t>=0){foot.sx=foot.x;foot.sy=foot.y;}}
      }
      // The next step may start once the other foot is most of the way down, which keeps a run's cadence up.
      if(a.feet.some(foot=>foot.t>=0&&foot.t<.7))return;
      // Step with whichever foot is furthest from where it belongs, once it is a stride out.
      const errors=a.feet.map((foot,i)=>{const [hx,hy]=home(i?1:-1,.05);return Math.hypot(foot.x-hx,foot.y-hy);});
      const i=errors[0]>errors[1]?0:1,s=i?1:-1;
      const stride=speed<1.5?.42:.3+Math.min(.5,speed*.03)*(backpedal?.6:1);
      if(errors[i]<stride)return;
      const foot=a.feet[i],other=a.feet[1-i];
      if(foot.t>=0)return;
      const dur=clamp(.25-speed*.0085,.12,.25)*(backpedal?.85:1);
      // Land half a stride ahead of where the body will be when the foot comes down, so a planted foot passes
      // from in front of the body to behind it evenly.
      let [tx,ty]=home(s,dur*1.5);
      // Shuffle: the stepping foot never crosses over the planted one (unless the hips have turned to run, or
      // the player has stopped and the feet are just settling).
      if(Math.abs(a.yaw)<.5&&Math.abs(a.turn)<.3&&speed>2&&speed<8.5){
        const [ou]=local(other),tu=f*(tx-p.x),gap=.42;
        if(s*(tu-ou)<gap)tx=p.x+f*(ou+s*gap);
      }
      Object.assign(foot,{t:0,sx:foot.x,sy:foot.y,tx,ty,dur,vx,vy,lift:clamp(.16+speed*.016,.16,.46)*(backpedal?.7:1)});
    }
    // After the point the ball carries on: it bounces, rolls to a stop, drops off the net or bounces off the fence.
    // Only drawing and sounds see this.
    function deadBall(b,dt){
      if(!b||b.rest)return;
      const oldY=b.y,oldZ=b.z;
      b.vz-=gravity*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.rot=(b.rot||0)+(b.spin||0)*dt*70;
      if((oldY<0)!==(b.y<0)&&Math.abs(b.x)<=11.3){
        const t=-oldY/(b.y-oldY),z=oldZ+(b.z-oldZ)*t;
        if(z-radius<netHeight(b.x))netCatch(b,oldY,z);
      }
      if(b.z<=radius&&b.vz<0){
        b.z=radius;
        if(b.vz<-3.5)signal('bounce');
        b.vz=-b.vz*.56;b.vx*=.8;b.vy*=.8;b.spin*=.3;
        if(b.vz<1.3)b.vz=0;
      }
      if(b.vz===0&&b.z<=radius){
        // Rolling: friction slows it to a stop.
        const k=Math.max(0,1-dt*1.5);b.vx*=k;b.vy*=k;
        if(Math.hypot(b.vx,b.vy)<.25){b.vx=b.vy=0;b.rest=true;}
      }
      // The fences: behind each baseline and along the sides.
      if(Math.abs(b.y)>29){b.y=Math.sign(b.y)*29;if(Math.abs(b.vy)>2)signal('fence');b.vy*=-.25;b.vx*=.6;b.vz*=.6;}
      if(Math.abs(b.x)>16){b.x=Math.sign(b.x)*16;if(Math.abs(b.vx)>2)signal('fence');b.vx*=-.25;b.vy*=.6;}
      if(state.clock-(b.trail.at(-1)?.time??-9)>.023){b.trail.push({x:b.x,y:b.y,z:b.z,time:state.clock});if(b.trail.length>8)b.trail.shift();}
    }
    // A ball into the net: the mesh gives and swings back (drawn from state.netHit), and the ball drops on the
    // hitter's side with most of its pace taken out.
    function netCatch(b,oldY,z){
      const speed=Math.hypot(b.vx,b.vy);
      state.netHit={x:b.x,z,at:state.clock,dir:Math.sign(b.vy)||1,strength:clamp(speed/40,.2,1)};
      b.y=Math.sign(oldY)*.18;b.vy*=-.1;b.vx*=.35;b.vz=Math.min(b.vz,0)*.25;b.spin=0;
    }
    // Between points both players walk to where the next point starts, so it does not begin with a jump.
    // Only drawing sees this: the next point places them exactly.
    function walkBack(dt){
      for(const [i,[x,y]] of servePositions().entries()){
        const pl=state.players[i];
        if(!pl.react||pl.dive||state.clock-(pl.getUpAt??-9)<.4)continue;
        if(Math.hypot(x-pl.x,y-pl.y)>.25){move(pl,x,y,dt,4.6,pl.team?1:-1);pl.walking=true;}
        else{pl.vx=pl.vy=0;pl.walking=false;}
      }
    }
    // Where to meet the ball: the first point on its path, in the air or after the bounce, at a playable height
    // that the player can run to in time (volleys only from outside the kitchen and once the two bounces are
    // played). Returns [x, depth] or null.
    function interceptAt(pl,b,s,speed,extra){
      const c={...b},step=1/60;
      for(let t=step;t<1.6;t+=step){
        advance(c,step);
        if(c.z<=radius&&c.vz<0){
          if(c.bounces||!isLegalLanding(c))return null;
          bounce(c);
        }
        const depth=s*c.y,volley=!c.bounces;
        if(depth<2||c.z<.7||c.z>4.5||volley&&(b.stroke<2||depth<kitchenStop))continue;
        // The paddle reaches the last few feet: run only as far as needed to bring the ball within reach.
        const d=Math.hypot(c.x-pl.x,(c.y-pl.y)*1.08),arm=Math.max(1,reach+extra-.6);
        if(d-arm<=speed*t){
          const k=d>arm?(d-arm)/d:0;
          return [clamp(pl.x+(c.x-pl.x)*k,-12,12),clamp(s*(pl.y+(c.y-pl.y)*k),volley?kitchenStop:2,26),t,c.x];
        }
      }
      return null;
    }
    // margin: how much sooner (seconds) the other player must get there to take over from the current owner.
    function firstToBall(team,b,current=-1,margin=.12){
      const s=team?1:-1,level=levels[state.level];
      const meets=state.players.filter(o=>o.team===team).map(o=>({o,meet:interceptAt(o,b,s,(o.index===0?12.55:level.run)*.9,o.index===0?0:level.reach+doublesReach)}));
      const [a,c]=meets;
      if(!a.meet&&!c.meet)return current>=0?current:ownerOf(team,b.land[0]);
      if(!a.meet||!c.meet)return (a.meet?a:c).o.index;
      // A lob straight over one player's head goes to the partner, who can run across and behind for it
      // instead of backpedalling (the switch).
      if(b.kind==='lob'){
        const under=o=>Math.abs(b.land[0]-o.x)<3&&s*(b.land[1]-o.y)>7;
        if(under(a.o)!==under(c.o))return (under(a.o)?c:a).o.index;
      }
      const gap=a.meet[2]-c.meet[2];
      if(current>=0)return gap<-margin?a.o.index:gap>margin?c.o.index:current;
      if(Math.abs(gap)>.12)return (gap<0?a:c).o.index;
      return ownerOf(team,(a.meet[3]+c.meet[3])/2);
    }
    // Doubles calls: a short word over a player's head ("Mine!", "Yours!", "Switch!"), drawn for a moment.
    function call(index,text){
      state.calls=state.calls.filter(c=>c.player!==index&&state.clock-c.at<1);
      state.calls.push({player:index,text,at:state.clock});
    }
    // Who calls the ball: the AI that takes a ball down the middle says so; a lob over one player that the
    // partner chases is a switch; when the person has a middle ball, the partner leaves it ("Yours!").
    function announce(b){
      if(state.players.length<3)return;
      const owner=state.players[b.owner],mate=state.players[mateOf(b.owner)];
      const mid=(owner.x+mate.x)/2,x=b.land[0],middle=Math.abs(x-mid)<2.2;
      const crossing=b.kind==='lob'&&(x-mid)*(owner.x-mate.x)<0&&!middle;
      if(crossing){state.teamPlay.switch++;if(owner.index!==0)call(owner.index,'Switch!');else call(mate.index,'Switch!');}
      else if(middle){if(owner.index!==0)call(owner.index,'Mine!');else call(mate.index,'Yours!');}
    }
    // The person's call on a ball coming to their team: "Mine!" takes it from the partner, "Yours!" leaves it
    // (on a lob over the person the partner crosses behind: a switch). Not on the serve, which the receiver must play.
    function callBall(){
      const b=state.ball;
      if(state.players.length<3||state.phase!=='rally'||!b||b.hitter===0||b.stroke===0||b.bounces)return;
      // The partner's own call on this ball no longer stands.
      state.calls=state.calls.filter(c=>c.player!==2);
      if(b.owner!==0){b.owner=0;b.called='mine';call(0,'Mine!');}
      else{
        b.owner=2;b.called='yours';
        const over=b.kind==='lob'&&Math.abs(b.land[0]-state.players[0].x)<3.5;
        if(over)state.teamPlay.switch++;
        call(0,over?'Switch!':'Yours!');
        clearShot();if(state.meter?.ghost)state.meter=null;
      }
      state.teamPlay.called++;
      signal('call');
    }
    // Poach: a player at the net steps across to volley a high, slow-enough ball meant for its partner. Better
    // players poach more often. Decided once per ball; the person's partner never takes a ball they are playing.
    function poach(b){
      const owner=state.players[b.owner],pl=state.players[mateOf(b.owner)],team=pl.team,s=team?1:-1,level=levels[state.level];
      b.poachChecked=true;
      if(pl.index===0||b.called||b.bounces||b.stroke<2||s*pl.y>10||b.kind==='lob'||team===0&&(intent||stance))return;
      const meet=interceptAt(pl,b,s,level.run*.9,level.reach+doublesReach);
      if(!meet||meet[2]>.55)return;
      // Only a ball that sits up (chest height or more where it is met) is worth crossing for.
      const c={...b};for(let t=0;t<meet[2];t+=1/60)advance(c,1/60);
      if(c.z<2.6)return;
      if(random()<.12+.55*level.read){b.owner=pl.index;b.poach=true;state.teamPlay.poach++;call(pl.index,'Mine!');}
    }
    // An AI player's turn: the opponent in singles; both opponents and the partner in doubles. s is its side
    // (+1 far, -1 near); depths are measured from the net on its own side. Returns true when it hit the ball.
    function aiTurn(pl,dt){
      const b=state.ball,team=pl.team,s=team?1:-1,plan=pl.plan;
      const practice=state.mode==='practice',level=levels[state.level],style=playStyle(team);
      const receiving=b.hitter!==team;
      // A partner gives way when the player has a shot under way.
      const takes=receiving&&b.owner===pl.index&&!(team===0&&(intent||stance));
      // The opponent it plays against: whoever hit the ball to it, or whoever the ball is going to.
      const p=state.players[receiving?b.by:b.owner];
      const mate=state.players.length>2?state.players[mateOf(pl.index)]:null;
      // The person's partner moves up and back with them, so the pair stays level.
      if(mate&&team===0&&!practice)plan.net=-mate.y<12.5;
      // A lob is read sooner in doubles (the high toss is easy to see), since both players are often at the net.
      // At the kitchen line in doubles, hands are up and ready: a quicker reaction to a ball driven at the net.
      const atNet=mate&&s*pl.y<10.5;
      // How error-prone it is relative to singles (doubles only).
      const sloppy=mate&&!practice?Math.max(level.error*(team&&state.level==='rookie'?rookieDoublesError:doublesError[team]),doublesErrorFloor[team])/level.error:1;
      // A lob over its head: turning to chase it takes a moment longer (in singles; in doubles the partner reads it too).
      const overHead=receiving&&b.over&&!b.bounces&&!practice;
      const reacting=receiving&&(practice||shotClock>level.react*(mate&&b.kind==='lob'?.5:atNet?.6:1)+(overHead&&!mate?.18*(1-.6*(style.lobWatch??0)):0));
      // Between shots it recovers to the baseline area, or to the kitchen line when its plan says so.
      // In doubles a player not heading to the net stays near the baseline rather than in mid-court.
      const recoveryDepth=practice?14.5:plan.net?7.75+1.5*(style.lobWatch??0):mate?clamp(s*pl.y,16,19.5):clamp(s*pl.y,11.5,17);
      const incomingDepth=reacting&&takes?clamp(s*b.land[1]+1.55,3.2,25):recoveryDepth;
      // Anticipation: as the player winds up, the opponent leans and steps toward the side it reads from the
      // aim. Better players read it right more often; a wrong guess leaves the other side open.
      if(!practice&&team===1&&b.hitter===1&&b.owner===0&&stance&&state.target&&stance.contactAt-state.clock<.42&&plan.guessFor!==b){
        plan.guessFor=b;
        const toward=Math.sign(state.target[0]-clamp(p.x*.23,-2.4,2.4))||1;
        // A wrong read leans the wrong way, unless it has noticed a habit: then it leans the way the person usually goes.
        const h=habits(),habit=h.known&&Math.abs(h.side)>.3&&random()<.3+.7*(adapt[state.level]??.5)?Math.sign(h.side):0;
        plan.guess=(random()<.35+level.read*.55?toward:habit||-toward)*(.55+.75*level.read);
      }
      if(reacting)plan.guess=0;
      // In doubles each player covers its half (the side of its partner it stands on). The pair moves together,
      // as if on a rope: both slide toward the side where the ball will be played.
      const lane=mate?Math.sign(pl.x-mate.x)||1:0;
      const center=mate?clamp((receiving?b.x:b.land[0])*.3,-3.2,3.2):0;
      // A partner pulled wide is never left with a gap down the middle: stay within about 8.5 ft of them.
      const homeX=mate?clamp(clamp(center+lane*4.4+(plan.guess||0)*.5,mate.x-8.5,mate.x+8.5),-9.5,9.5):clamp(p.x*.23+(plan.guess||0),-3.6,3.6);
      let incomingX=reacting&&takes?clamp(b.land[0]+b.vx*.09,-11.8,11.8):homeX;
      let chaseDepth=incomingDepth;
      // A lob over its head: if it can get under the ball before it drops to smash height (turning and running back
      // at its backpedal pace), it goes there for an overhead; otherwise it retreats behind the bounce. Decided once.
      if(overHead&&takes){
        if(b.smashSpot===undefined){
          const q=b.lobQuality??.4,c={...b},pace=(practice?15.4:level.run)*.72*.9*(1-.25*q);
          const delay=Math.max(0,level.react*(mate?.5:1)+(mate?0:.06)+.25*q-shotClock);
          b.smashSpot=null;
          for(let t=1/60;t<2.2;t+=1/60){
            advance(c,1/60);
            if(c.z<=radius)break;
            if(c.vz<=.45&&c.z<=6.9&&c.z>=4.2&&s*c.y>.25){
              const d=Math.hypot(c.x-pl.x,c.y-pl.y)-1.1;
              if(d<=Math.max(0,t-delay)*pace){b.smashSpot=[c.x,s*c.y-.3];break;}
            }
          }
        }
        if(reacting&&b.smashSpot){incomingX=b.smashSpot[0];chaseDepth=b.smashSpot[1];}
      }
      // Doubles: run to the first point where the ball can be met in time, in the air or after the bounce.
      if(mate&&reacting&&takes&&!b.smashSpot){
        const meet=interceptAt(pl,b,s,(practice?15.4:level.run)*.9,level.reach+doublesReach);
        if(meet){incomingX=meet[0];chaseDepth=meet[1];}
      }
      // A lob that got over it and bounced away: run back with the ball, facing the back fence, to play a tweener or
      // a flick (or a scrambled lob) just after it passes.
      if(!practice&&b.over&&b.bounces&&takes&&reacting&&s*b.vy>2&&!pl.dive&&!b.overheld){
        incomingX=clamp(b.x+b.vx*.1,-11.8,11.8);chaseDepth=clamp(s*b.y+.5,3,26.5);pl.chaseUntil=state.clock+.3;
      }
      // Running back for a lob over its head is slower than running forward or across.
      const runLimit=(practice?15.4:level.run)*(.85+.15*pl.stamina)*(overHead&&s*pl.vy>0?.66:1);
      if(!practice)tire(pl,dt,false);
      if(!pl.dive&&reacting&&takes&&!b.overheld&&!contact(pl,b,s,.12))
        startDive(pl,b,s,false,incomingX,s*chaseDepth,runLimit);
      if(pl.dive){
        diveStep(pl,dt,s);
        if(pl.dive&&diveSave(pl,b,s))return true;
      }else{
        move(pl,incomingX,s*chaseDepth,dt,runLimit,s,reacting&&!b.bounces&&b.stroke>=2&&s*b.y>-3);
      }
      // A sitter from the other team is there to be attacked; a put-away is hard to get to at all.
      const attack=b.replyQuality==='attack'||Boolean(b.sitter),putaway=b.replyQuality==='putaway';
      const rushed=overHead&&Math.hypot(pl.vx,pl.vy)>5.5;
      let cpuHit=!pl.dive&&takes&&!b.overheld&&shotClock>(atNet?Math.max(.18,level.react*.6+.06):Math.max(.30,level.react+.1))+(putaway?.1:0)&&
        (b.bounces||b.stroke>=2&&!kitchenFault(pl,s))
        ? shotContact(pl,b,s,attack||b.kind==='lob'&&!practice?'drive':null,attack?.38:practice?.20:level.reach+(mate?doublesReach:0)-(putaway?.2:0)):null;
      // Still running back under a lob, it can smash it but not volley it: it has to let it bounce.
      // A smash on the run needs to be right under the ball, and only if it went for one (not after giving up on it
      // to retreat behind the bounce).
      if(cpuHit&&rushed&&(!b.smashSpot||!cpuHit.overhead||Math.hypot(b.x-pl.x,(b.y-pl.y)*1.14)>1.7))cpuHit=null;
      if(cpuHit){
        // Doubles: a drive from the back into a player at the kitchen line is easy to volley. Even a well-struck
        // one is blocked soft into the kitchen or punched back at the deep hitter's feet.
        const hitter=state.players[b.by],wall=mate&&!practice&&!b.bounces&&b.kind==='drive'&&s*pl.y<11.5&&-s*hitter.y>13&&!cpuHit.overhead&&!b.battle;
        // Heat: a perfect shot from the other side (a 'weak' reply is owed) or a heavy ball. The receiver may match it
        // with a perfect shot of its own; if not, a perfect shot forces a weak, floating reply (a sitter) and a heavy ball
        // costs accuracy. A perfect topspin drive that dips at the feet of a player at the back is harder to match.
        const dipping=Boolean(b.bounces)&&b.launchSpin>=.45&&b.z<1.75&&s*pl.y>13;
        const heat=b.replyQuality==='weak'&&!wall?1:b.heavy||0;
        const matched=heat>0&&!practice&&!cpuHit.overhead&&!putaway&&random()<level.match*(mate?doublesMatch:1)*(dipping?.5:1)*(cpuHit.quality>.6?1:.6);
        if(matched&&team===1)state.shotPlay.matched++;
        // Scrambling back for a lob that went over its head: a defensive lob back or a weak, floating reply.
        const scrambling=!practice&&b.over&&Boolean(b.bounces)&&!cpuHit.overhead;
        // Turned and running with the ball, it plays a tweener (low) or a squash flick (higher) back high and deep.
        const trick=scrambling&&state.clock<(pl.chaseUntil??-9)&&s*b.y>s*pl.y-.8&&b.z<4.5&&random()<.55+.35*level.read?(b.z>=2.3?'flick':'tweener'):'';
        const lobBack=scrambling&&(Boolean(trick)||random()<.5);
        if(scrambling&&team===1)state.shotPlay.lobsOver++;
        const weak=(b.replyQuality==='weak'&&!wall&&!matched)||scrambling&&!lobBack,strong=b.replyQuality==='strong'&&!scrambling;
        // fore: the direction of the target player's forehand in court x (near players face +y).
        const fore=p.team===0?1:-1;
        const short=s*b.y<8.5,attackDrive=attack&&!short,deepCpu=s*pl.y>13,playerUp=s*p.y>-12;
        // Hand battle: at the net against a hard volley, either counter hard at the hitter's body or block it
        // soft into the kitchen to end the exchange. Bangers counter more, dinkers block more.
        const battle=mate&&!practice&&b.battle&&!b.bounces&&s*pl.y<11.5&&!cpuHit.overhead;
        const battleShot=wall?(random()<.6?'block':'punch'):!battle?'':random()<clamp(.22+.38*level.read+.45*(style.speedup-.55),.1,.8)?'counter':'block';
        // A ball that sits up near the kitchen gets sped up at the player instead of dinked back.
        const speedup=!practice&&!battle&&short&&b.z>3.05&&!cpuHit.overhead&&random()<style.speedup*(.4+level.read*.6)*(mate?1.5:1);
        // From the back against a player at the net: a drop (third-shot style) or a drive at the feet.
        // In doubles the third shot is the serving team's way to the net, so it is a drop more often.
        const drop=!practice&&!battle&&!short&&deepCpu&&playerUp&&!attack&&random()<(mate&&b.stroke===1?.62:.42)*style.dink;
        // Lobbing over a team at the net is riskier in doubles (two players to cover the smash), so half as often.
        const lob=!battle&&!attack&&!speedup&&short&&playerUp&&random()<(strong?.23:.10)*style.lob*(mate?.5:1);
        // Running back under a lob, the overhead is a controlled drive rather than a full smash.
        let spin=cpuHit.overhead?(overHead?shots.drive:smash):lobBack?shots.lob:battleShot==='counter'||battleShot==='punch'?shots.drive:battleShot==='block'?shots.dink:lob?shots.lob:speedup?shots.drive:short||drop?shots.dink:practice||attackDrive?shots.drive:
          !strong&&s*p.y<-14&&random()<.35*style.dink?shots.dink:random()<style.slice?shots.slice:shots.drive;
        const side=p.x>0?-1:1;
        // Reading the player: aim at the backhand rather than simply away.
        const backhand=!practice&&random()<Math.max(level.read*.4,(style.backhand??0)*(.5+.5*level.read));
        let aim=battleShot==='punch'?clamp(hitter.x+(random()-.5)*2,-8.5,8.5):battleShot==='counter'?clamp(p.x+.4*fore,-8,8):battleShot==='block'?clamp((random()-.5)*6,-6,6):speedup?clamp(p.x+.9*fore,-8,8):attack?side*(practice?6:Math.min(8.5,level.width+1))+(random()-.5)*.65:
          weak?clamp(p.x*.62+(random()-.5)*3,-5.8,5.8):
          strong?(practice?side*4.2:side*level.width)+(random()-.5)*1.6:
          practice?(random()-.5)*9:backhand?clamp(p.x-3.2*fore,-level.width,level.width):
          clamp(-p.x*.67+(random()-.5)*8,-level.width-.8,level.width+.8);
        let depth=battleShot==='punch'?clamp(-s*hitter.y-2.5,12,19):battleShot==='counter'?clamp(-s*p.y+1.2,8,14):battleShot==='block'?3+random()*2.5:speedup?clamp(-s*p.y+2.2,9,21):drop?clamp(5.2+random()*1.6,4.4,7):attack?(spin===shots.dink?2.8:s*p.y<-16?13.6:20.5):
          spin===shots.lob?spin.depth:weak?(short?5.25:14.3):
          strong?(short?3.4:practice?16.2:Math.min(21,spin.depth+level.deep)):practice?15.2:Math.min(21,spin.depth+level.deep*.5);
        // Doubles targeting, more often for better players: the feet of a player caught in mid-court, a lob over
        // a pair crowding the net, otherwise down the middle between them.
        let tactic='';
        if(wall)state.teamPlay.walls++;
        // A sharp angle: a short dink crosscourt to the sideline that carries on wide of the net post after the bounce,
        // pulling the player off the court (and opening an around-the-post shot for one who gets out there).
        if(!practice&&!battle&&!wall&&!attack&&!speedup&&!lob&&!weak&&!cpuHit.overhead&&spin===shots.dink&&short&&s*p.y<11&&
          random()<(.1+.16*level.read)*(style.angle??1)){
          const wing=Math.abs(pl.x)>1.5?-Math.sign(pl.x):random()<.5?-1:1;
          aim=wing*9.4;depth=4.3+random()*1.2;tactic='angle';
          if(team===1)state.shotPlay.angles++;
        }
        if(mate&&!tactic&&!practice&&!battle&&!wall&&!cpuHit.overhead&&!attack&&!speedup&&random()<.25+.5*level.read){
          const foes=state.players.filter(o=>o.team!==team),fd=o=>-s*o.y;
          const caught=foes.find(o=>fd(o)>10&&fd(o)<18.5),crowding=foes.every(o=>fd(o)<8.6);
          if(caught&&spin!==shots.lob){tactic='feet';aim=clamp(caught.x+(random()-.5),-8.5,8.5);if(spin!==shots.dink)depth=clamp(fd(caught)-1.5,8.5,19);}
          else if(crowding&&!short&&random()<.3*style.lob){
            // Over one player's head, so the partner has to cross behind to chase it.
            tactic='lobOver';spin=shots.lob;depth=19.5;aim=clamp(foes[random()<.5?0:1].x*1.05+(random()-.5)*1.5,-8,8);}
          else{tactic='middle';aim=(foes[0].x+foes[1].x)/2+(random()-.5)*1.2;}
          state.teamPlay[tactic]++;
        }
        // A heavy ball of its own: answering heat with a perfect shot, or now and then from a neutral ball.
        const heavy=matched?.75:!practice&&!weak&&!battle&&!attack&&!cpuHit.overhead&&(spin===shots.drive||spin===shots.slice)&&
          random()<level.match*1?.55:0;
        if(heavy&&team===1)state.shotPlay.heavy++;
        // Pressure: a hard or well-placed ball, a stretched contact, running and fatigue all cost accuracy, and so do an
        // unanswered heavy ball, a dipping topspin drive and (most of all) a put-away.
        // A smash after running back under a lob is not a set smash: it costs accuracy.
        const pressure=practice?0:clamp((1-cpuHit.quality)*.9+(weak?.45:0)+Math.hypot(pl.vx,pl.vy)/runLimit*.35+
          (1-pl.stamina)*.5+(cpuHit.overhead?-.2:0)+(heat&&!matched&&!weak?.35*heat:0)+(dipping&&!matched?.2:0)+(putaway?.3:0)+(scrambling?.3:0)+(cpuHit.overhead&&overHead?.45:0),0,1.9);
        const scatter=level.spread*(.35+pressure)*(spin===shots.dink?.55:1);
        aim+=(random()-.5)*2*scatter;depth+=(random()-.5)*1.8*scatter;
        // Outright mistakes, more likely under pressure: into the net, long, wide, or a pop-up for the player.
        // On a run of three or more rallies the opponent gets careful: fewer outright misses.
        const careful=team===1&&state.cpuRun>=3?.7:1;
        // Doubles rallies are mostly short exchanges, so outright errors are scaled down to keep the balance.
        let mistake=practice||heavy||cpuHit.overhead&&pressure<.4?'':random()<level.error*careful*sloppy*(battle?1+.3*b.battle:1)*(putaway?1.6:1)*(.5+pressure*1.7)?
          ['net','net','long','wide','popup'][Math.floor(random()*5)]:'';
        if(mistake==='long')depth=22.6+random()*2.2;
        if(mistake==='wide')aim=Math.sign(aim||1)*(10.5+random()*1.5);
        let shotType=heavy&&spin===shots.drive?{...shots.drive,spin:shots.drive.spin+.12}:spin;
        if(mistake==='popup'){shotType=shots.lob;depth=8+random()*4;aim=clamp(aim*.5,-5,5);}
        depth=clamp(depth,2,26);
        // A low kitchen contact needs enough loft to clear the tape.
        const clear=safeFlight(b,aim,depth,weak?.64:.30,shotType.spin);
        if(clear<=2.02||!short||mistake){
          // A dink played too fine catches the tape.
          const tight=!mistake&&short&&!attack&&!practice&&random()<(weak?.09:strong?.023:cpuHit.quality<.5?.08:.042)*Math.min(1.5,level.error/.036)*sloppy;
          const power=mistake==='popup'?.3:battleShot==='punch'?.7:battleShot==='counter'?.95:battleShot==='block'?.32:speedup||attack?.96:drop?.3:weak?.28:strong?.81:.42;
          const natural=flightTime(b,aim,-s*depth,shotType,power)*(attack||speedup||battleShot==='counter'?.82:weak?1.16:drop?1.16:strong||heavy?.9:1);
          const flight=mistake==='net'?Math.max(.24,safeFlight(b,aim,depth,-.55,shotType.spin)):tight?Math.max(.24,safeFlight(b,aim,depth,-.32,shotType.spin)):
            Math.max(natural,clear);
          launch(team,b,[aim,depth],shotType,power,b.stroke+1,flight,pl.index);
          if(mistake==='popup')state.ball.kind='lob';
          if(trick){
            pl.strokePose.kind=trick;pl.chaseUntil=state.clock+.4;state.shotPlay.tricks++;
            state.trick={by:pl.index,kind:trick,at:state.clock,clean:!mistake};signal('trick');
            if(team===0&&!mistake)state.rallyTrick=trick;
          }
          if(heavy&&!mistake)state.ball.heavy=heavy;
          // A weak reply floats up: a sitter for the other side to put away.
          if(weak&&!mistake&&!tight){state.ball.sitter=true;if(team===1)state.shotPlay.sitters++;}
          if(tactic)state.ball.tactic=tactic;
          // After a drop or a soft shot from the back, follow it in; a deep lob from the player sends it back.
          if(!practice){
            if((drop||spin===shots.dink)&&random()<style.net+.2)plan.net=true;
            else if(spin===shots.drive&&random()<style.net*.5)plan.net=true;
            if(spin===shots.lob&&!short)plan.net=false;
            // Doubles: the returning team moves up to the kitchen line behind its return, and partners keep the
            // same plan (both up or both back).
            if(mate&&b.stroke===0)plan.net=true;
            // The serving team earns the kitchen line: a good drop on the third (or fifth) shot lets it walk up;
            // after a drive or a weak shot it stays back for another try.
            if(mate&&(b.stroke===1||b.stroke===3)&&!plan.net){
              const good=!mistake&&(drop||spin===shots.dink)&&!weak;
              plan.net=good?random()<.9:spin===shots.drive&&strong&&random()<style.net*.4;
              if(good&&b.stroke===1)state.teamPlay.drops++;
              if(plan.net)state.teamPlay.earned++;
            }
            if(mate&&team===1)mate.plan.net=plan.net;
          }
          return true;
        }
      }
      if(receiving&&plan.net&&b.kind==='lob'&&s*b.land[1]>11)plan.net=false;
      return false;
    }
    function tick(dt){
      update(dt);
      for(const pl of state.players)
        footwork(pl,pl.team?1:-1,dt,pl.index===0?Boolean(stance)||pl.swing>0:pl.swing>0,state.players[1-pl.team]);
    }
    function update(dt){
      state.clock+=dt;
      const p=state.players[0];
      if(state.phase==='point'||state.phase==='done'){
        for(const pl of state.players)if(pl.dive)diveStep(pl,dt,pl.team?1:-1);
        state.after+=dt;
        deadBall(state.ball,dt);
        if(state.phase==='point'&&state.after>1.1)walkBack(dt);
        return;
      }
      if(state.phase==='ready'){
        if(state.serveSwing){
          if(state.clock>=state.serveSwing.at)serve(state.serveSwing.fill);
          return;
        }
        if(state.serverPlayer!==0){
          state.after+=dt;
          if(state.after>1.25){
            // The opponent varies placement and pace but stays out of overcharge.
            aimX=(random()-.5)*1.5;aimDepth=(random()-.35)*1.1;
            const [low,high]=levels[state.level].serve;
            // Rookies sometimes overcharge; everyone else stays inside their range.
            const fill=state.level==='rookie'&&random()<.06?1.05:low+random()*(high-low);
            queueServe(state.mode==='practice'?serveTap*.5:fill);
          }
        }else{
          const [ax,ay]=aimInput();
          aimX=clamp(aimX+ax*dt*2.4,-1,1);aimDepth=clamp(aimDepth+ay*dt*2.4,-1,1);
          const m=state.serveMeter;
          if(m){
            m.fill+=dt*m.rate;
            m.grade=serveGrade(m.fill);
            if(m.fill>=serveMax){queueServe(m.fill);return;}
          }
          state.target=serveTarget(p,m?.fill??.77);
        }
        return;
      }
      if(state.feedback&&state.clock>=state.feedbackTime)state.feedback='';
      if(state.meter?.until<=state.clock)state.meter=null;
      const b=state.ball,receiving=b.hitter===0,help=assists[state.assist];
      if(b.hitter===1&&(b.owner===0||intent)&&!stance&&(state.read?.ball!==b||state.clock-state.read.checked>.09)&&state.clock<(state.read?.contactAt??Infinity)-.04)readIncoming();
      if(b.hitter===0&&state.read){state.read=null;if(state.meter?.ghost)state.meter=null;}
      const [dx,dy]=moveInput(),[ax,ay]=aimInput();
      const volleyApproach=!receiving&&Boolean(intent)&&!b.bounces&&b.stroke>=2&&b.y<3;
      if(!p.dive&&!receiving&&diveUntil>state.clock&&!startErne(p,b))startDive(p,b,-1,true);
      if(intent&&intent.releasedAt===null)state.charge=Math.min(chargeTime,state.charge+dt);
      const prepare=strike=>{
        state.preparePose={kind:stance.chase?(strike.contact[2]>=2.3?'flick':'tweener'):strike.overhead?'smash':strike.volley&&Math.abs(strike.contact[1])<13.5?'volley':intent.shot,
          backhand:!strike.overhead&&stance.hand<0,contact:strike.contact,load:0,secondsLeft:strike.at-state.clock};
        state.setup='aim';
        p.form=stance.hand<0?'backhand':'forehand';
        p.style=intent.shot;
      };
      if(intent&&!help&&!p.dive&&(b.bounces||b.stroke>=2)&&(!stance||stance.contactAt-state.clock>.12)){
        // No assistance: predict contact from where the player is heading, every tick until it is close.
        const strike=strikeTime(p,b,{x:clamp(p.x+p.vx*.12,-13,13),y:clamp(p.y+p.vy*.12,-26.5,-2)});
        if(strike.found){
          const hand=strike.contact[0]<p.x?-1:1;
          if(!stance)stance={manual:true};
          Object.assign(stance,{x:p.x,y:p.y,hand,contactAt:strike.at,lastAt:strike.last});
          // Running back after a lob over your head, with the contact behind you: a tweener or a flick.
          const [,cy,cz]=strike.contact;
          stance.chase=Boolean(b.over&&b.kind==='lob'&&b.bounces&&b.vy<-2&&p.vy<-3&&!strike.overhead&&cy<-11&&cz>.45&&cz<4.5);
          if(stance.chase)p.chaseUntil=Infinity;
          prepare(strike);
        }
      }else if(intent&&help&&stance?.lunge&&state.clock<stance.contactAt-.45){
        const better=findStance(p,b);
        if(better&&!better.lunge){stance=null;state.preparePose=null;}
      }
      if(intent&&help&&!stance){
        stance=findStance(p,b);
        if(stance){
          const strike=stance.lunge?strikeTime(p,b,stance,Math.min(help.speed,12.55),1.3):strikeTime(p,b,stance,help.speed);
          // Without a predicted contact the timing meter would be meaningless: look again next tick.
          if(!strike.found)stance=null;
          else{
            stance.contactAt=strike.at;stance.lastAt=strike.last;
            if(stance.chase)p.chaseUntil=Infinity;
            prepare(strike);
            pointer=null;
          }
        }
      }
      const manualX=dx?p.x+dx*3:pointer?.x??p.x,manualY=dy?p.y+dy*3:pointer?.y??p.y;
      const sprinting=down.has('shift')||stick.sprint;
      const runSpeed=(sprinting?16:12.55)*(.8+.2*p.stamina);
      tire(p,dt,sprinting);
      if(!p.dive&&!receiving&&(b.owner===0||intent)&&(!stance||state.clock>stance.contactAt+meterTail)&&!contact(p,b,-1,.4)){
        startDive(p,b,-1,false,manualX,manualY,runSpeed);
      }
      if(p.dive){
        diveStep(p,dt,-1);
        if(p.dive&&diveSave(p,b,-1))return;
      }else if(stance){
        // The backswing grows with the charge; even a tap shows a compact one.
        state.preparePose.load=.3+.7*Math.min(1,state.charge/chargeTime);
        state.preparePose.secondsLeft=stance.contactAt-state.clock;
        // Aim works like a stick: the direction held sets it at once when the feet are set, then follows within
        // a few hundredths of a second, so a tapped control shot still goes where it is pointed. A full key or
        // stick reaches the corner; with nothing held the last aim (or a drag on the court) stays.
        if(ax||ay){
          const reach=Math.min(1,Math.hypot(ax,ay))/Math.max(Math.abs(ax),Math.abs(ay));
          const k=stance.aimed?Math.min(1,dt*20):1;
          aimX=clamp(aimX+(ax*reach-aimX)*k,-1,1);aimDepth=clamp(aimDepth+(ay*reach-aimDepth)*k,-1,1);
          stance.aimed=true;
        }
        if(stance.manual)move(p,manualX,manualY,dt,runSpeed,-1,volleyApproach);
        else move(p,stance.x,stance.y,dt,stance.lunge?Math.min(help.speed,runSpeed):help.speed,-1,volleyApproach);
        const power=powerOf(intent.releasePower??state.charge);
        state.target=shotTarget(p,shots[intent.shot],power);
        const release=intent.releasedAt;
        const time=(release??state.clock)-stance.contactAt;
        if(state.read?.ball===b)state.read.contactAt=stance.contactAt;
        state.meter=meterFields(stance.contactAt,release??state.clock,(power-.41)/.59,{armed:release===null});
        const hit=(b.bounces||b.stroke>=2)&&shotContact(p,b,-1,intent.shot,stance.lunge?.4+lungeArm:.4);
        const lastChance=Math.max(stance.contactAt,stance.lastAt-2*dt);
        const due=release===null?Math.min(stance.contactAt+overholdNow(),lastChance):stance.contactAt-.023;
        if(hit&&(state.clock>=due||release!==null&&!b.bounces&&state.clock+dt>=lastChance)&&respond())return;
      }else{
        const read=state.read?.ball===b&&state.read.found?state.read:null;
        if(intent){
          // Charging before the feet are set: power builds and the marker follows the read of the ball.
          const power=powerOf(intent.releasePower??state.charge);
          state.meter=read?meterFields(read.contactAt,state.clock,(power-.41)/.59,{armed:intent.releasedAt===null,waiting:true,perfect:false}):
            {marker:0,center:meterSplit+meterScale*meterLead,window:perfectNow()*meterScale,good:goodNow()*meterScale,
              power:(power-.41)/.59,armed:intent.releasedAt===null,waiting:true,perfect:false,grade:'',until:Infinity};
        }else if(read&&!b.overheld&&!p.dive&&!state.meter?.grade&&state.clock<read.contactAt+meterTail){
          // Before any key is pressed: a faint meter that already runs toward contact.
          state.meter=meterFields(read.contactAt,state.clock,0,{armed:false,ghost:true,perfect:false});
        }else if(state.meter?.ghost)state.meter=null;
        move(p,manualX,manualY,dt,runSpeed,-1,volleyApproach);
      }
      // Doubles opponents keep checking who gets there first while the ball is in the air.
      if(state.players.length>2&&b.hitter===0&&b.stroke>0&&state.clock-(b.ownerChecked??-9)>.06){
        b.ownerChecked=state.clock;
        const before=b.owner;
        if(!b.poach)b.owner=firstToBall(1,b,b.owner,.15);
        if(b.owner!==before){
          // Taking over a lob that went over the partner's side is a switch.
          const was=state.players[before],now=state.players[b.owner],mid=(was.x+now.x)/2;
          const lobSwitch=b.kind==='lob'&&Math.abs(b.land[0]-mid)>=2.2&&Math.sign(b.land[0]-mid)===Math.sign(was.x-now.x);
          if(lobSwitch)state.teamPlay.switch++;
          call(b.owner,lobSwitch?'Switch!':'Mine!');
        }
      }
      // A poach is decided a moment after the hit, once the ball's line is clear (for the partner: when the
      // person has not started a shot).
      if(state.players.length>2&&b.stroke>=2&&!b.poachChecked&&shotClock>.12)poach(b);
      // The AI players: the opponent, or in doubles both opponents and the partner.
      for(const pl of state.players)if(pl.index!==0&&aiTurn(pl,dt))return;
      shotClock+=dt;
      const oldY=b.y,oldZ=b.z;
      advance(b,dt);
      if((oldY<0)!==(b.y<0)){
        const t=-oldY/(b.y-oldY),z=oldZ+(b.z-oldZ)*t;
        if(Math.abs(b.x)<=11.3&&z-radius<netHeight(b.x)){
          netCatch(b,oldY,z);
          signal('net');finish(1-b.hitter,b.overheld?'Held too long and dinked into the net':'Into the net');return;
        }
      }
      if(b.z<=radius&&b.vz<0){
        const targetSide=b.hitter===0?1:-1;
        if(!b.bounces){
          const inside=Math.abs(b.x)<=10+radius&&b.y*targetSide>0&&b.y*targetSide<=22+radius;
          const legalServe=b.stroke!==0||(b.y*targetSide>7+radius&&b.x*b.serveSide<=0);
          // How far inside (positive) or outside (negative) the nearest relevant line the ball landed.
          const along=b.y*targetSide,gaps=[10+radius-Math.abs(b.x),22+radius-along,along];
          if(b.stroke===0)gaps.push(along-7-radius,-b.x*b.serveSide);
          const good=inside&&legalServe,margin=good?Math.min(...gaps):Math.min(...gaps.filter(v=>v<0));
          // line: which gap decided it (0 sideline, 1 baseline, 2 net, 3 kitchen line on a serve, 4 center line on a serve).
          state.landing={x:b.x,y:b.y,in:good,close:Math.abs(margin)<.55,at:state.clock,margin,line:gaps.indexOf(margin),
            stroke:b.stroke,hitter:b.hitter,side:targetSide};
          if(!inside||!legalServe){
            finish(1-b.hitter,b.overheld?'Held too long and hit past the baseline':!inside?'Ball out':'Serve missed the diagonal box');
            return;
          }
          bounce(b);
          // Follow the bounce, including balls projected to carry beyond the baseline.
          b.land=[b.x+b.vx*.23,b.y+b.vy*.23];
          signal('bounce');
        }else{finish(b.hitter,b.hitter===0&&b.stroke>0?'Winner':'Second bounce');return;}
      }
      if(Math.abs(b.y)>37||Math.abs(b.x)>27)finish(b.bounces?b.hitter:1-b.hitter,'Ball out of reach');
      if(state.phase==='rally'&&(b.trail.length===0||state.clock-b.trail.at(-1).time>.023)){
        b.trail.push({x:b.x,y:b.y,z:b.z,time:state.clock});
        if(b.trail.length>8)b.trail.shift();
      }
    }
    placePlayers();
    return {state,down,stick,tick,hitDown,hitUp,dive,callBall,aim:(x,y)=>{
      // Dragging on the far court aims; on the near court it moves the player (or aims once a shot is set).
      if(state.phase==='ready'&&state.serverPlayer===0){
        const p=state.players[0],across=-Math.sign(p.x||1);
        aimX=clamp((x*across-5)/4.1*across,-1,1);aimDepth=clamp((y-15.2)/5.5,-1,1);
      }else if(stance||intent&&state.assist==='off'&&y>0){aimX=clamp(x/8.25,-1,1);aimDepth=clamp((y-11)/10,-1,1);}
      else pointer={x:clamp(x,-13,13),y:clamp(y,-26.5,-2)};
    },setAssist:name=>{if(assists[name]!==undefined)state.assist=name;},
    setLevel:name=>{if(levels[name])state.level=name;},
    // A fresh match with the current settings (the dialog restarts instead; the simulator uses this).
    newMatch:()=>{Object.assign(state,{score:[0,0],games:[0,0],server:0,gameServer:0,phase:'point',after:1,momentum:0,zone:false,cpuRun:0,
      serverPlayer:0,serverNumber:state.players.length>2?2:1,right:[0,1]});},
    // For tools/pickleball-shots.js: the flight model, so tests can launch balls and check the physics.
    // For tools/pickleball-shots.js: the opponent's scouting and game plans.
    scouting:{shot:scoutShot,habits,review:reviewPlan,playStyle},
    physics:{launch,advance,bounce,safeFlight,netHeight,gOf,radius},setStyle:name=>{if(styles[name])state.style=name;},
    release:()=>{down.clear();clearShot();pointer=null;diveUntil=0;state.serveMeter=null;
      stick.move[0]=stick.move[1]=stick.aim[0]=stick.aim[1]=0;stick.sprint=false;},shots};
  }
  return {match,shots,clamp,kitchenLine,swingTime,diveTime,chargeTime,assists:Object.keys(assists),levels,styles,scorings,lengths};
})();
// The court's surroundings as Explore draws them: the 3D map seen from the game camera's own spot, looking down the
// real court (from its south baseline toward the clubhouse, the pond and Adventure Hill). It is rendered again a few
// times a second while play goes on, so walkers, cyclists and cars keep passing on the trails and streets.
function pickleballScenery(){
  const court=amenityModel.courts[0];
  const center=[0,1].map(i=>court.reduce((n,p)=>n+p[i],0)/4);
  // Court feet to map feet: +y runs from the near baseline to the far one, +x is to the right on screen.
  const run=[court[3][0]-court[0][0],court[3][1]-court[0][1]],length=Math.hypot(...run);
  const V=[run[0]/length,run[1]/length],U=[-V[1],V[0]];
  const toMap=(x,y)=>[center[0]+x*U[0]+y*V[0],center[1]+x*U[1]+y*V[1]];
  const views=new Map();
  let shells=null,shellScene=null,cost=0,renders=0,previous=null;
  // The court fence and the nets (flagged courtShell in amenities.js): the game draws its own.
  function courtShells(){
    const scene=typeof gpuCache!=='undefined'?gpuCache?.scene:null;
    if(!scene)return [];
    if(scene!==shellScene||!shells.every(m=>m.parent)){
      shellScene=scene;shells=[];
      scene.traverse(o=>{if(o.userData?.courtShell)shells.push(o);});
    }
    return shells;
  }
  // The court's surface as the 3D view draws it: the map lays the court on the slope (about 2 ft lower at the clubhouse
  // end), so the scenery is rendered in the frame of that plane, where the game's flat court lies over it exactly.
  // Fitted once per scene by dropping rays on the court's four quarters: height = h0 + sx*x + sy*y in court feet.
  let plane=null,planeScene=null;
  function courtPlane(ground){
    const scene=typeof gpuCache!=='undefined'?gpuCache?.scene:null;
    if(plane&&scene===planeScene)return plane;
    planeScene=scene;
    const spots=[[8,20],[-8,20],[-8,-20],[8,-20]];
    const heights=spots.map(([x,y])=>{
      const spot=toMap(x,y),guess=ground(...spot);
      if(!scene||typeof THREE==='undefined')return guess;
      scene.updateMatrixWorld();
      const ray=new THREE.Raycaster(new THREE.Vector3(spot[0],guess+300,spot[1]),new THREE.Vector3(0,-1,0),0,600);
      const hit=ray.intersectObjects(scene.children,true).find(h=>h.object.isMesh&&h.object.visible&&!h.object.userData.courtShell);
      return hit&&Math.abs(hit.point.y-guess)<12?hit.point.y:guess;
    });
    plane={h0:heights.reduce((n,h)=>n+h,0)/4,
      sx:spots.reduce((n,[x],i)=>n+x*heights[i],0)/(4*64),sy:spots.reduce((n,[,y],i)=>n+y*heights[i],0)/(4*400)};
    return plane;
  }
  // width: the background's width in court-canvas pixels; cam: the game camera (court feet, radians, focal in those pixels).
  function render(name,cam,width){
    if(!(W>0&&H>0))throw Error('The 3D view has no size');
    const started=performance.now();
    const savedCamera={...camera},wasWalking=walkView.active,wasFocused=focusView;
    const savedLayers={social:layers.social,terrain:layers.terrain},focalOf=cameraFocal;
    // What Explore showed, put back afterwards (one canvas kept for every refresh).
    previous??=document.createElement('canvas');
    if(previous.width!==C.width||previous.height!==C.height){previous.width=C.width;previous.height=C.height;}
    const saved=previous.getContext('2d');saved.clearRect(0,0,C.width,C.height);saved.drawImage(C,0,0);
    // The sideline camera stands on the second court, so its net goes too.
    const hide=cam.yaw?2:1,hidden=courtShells().filter(m=>m.visible&&m.userData.courtShell<=hide);
    try{
      walkView.active=false;focusView=true;layers.social=true;layers.terrain=true;
      const ground=routeLook.detail?routeElevation:neighborhoodTerrain,{h0,sx,sy}=courtPlane(ground);
      // The plane's axes in the 3D view's space (x east, y up, z north): across, along and up from the court.
      const unit=v=>{const l=Math.hypot(...v);return v.map(n=>n/l);};
      const across=unit([U[0],sx,U[1]]),along=unit([V[0],sy,V[1]]);
      const up=unit([across[1]*along[2]-across[2]*along[1],across[2]*along[0]-across[0]*along[2],across[0]*along[1]-across[1]*along[0]]);
      if(up[1]<0)up.forEach((n,i)=>up[i]=-n);
      const point=(x,y,z)=>[0,1,2].map(i=>[center[0],h0,center[1]][i]+x*across[i]+y*along[i]+z*up[i]);
      const eye=point(cam.x,cam.y,cam.z);
      const flat=[0,1,2].map(i=>Math.sin(cam.yaw)*across[i]+Math.cos(cam.yaw)*along[i]);
      const look=[0,1,2].map(i=>flat[i]*Math.cos(cam.pitch)-up[i]*Math.sin(cam.pitch));
      const azimuth=Math.atan2(look[0],look[2]),pitch=Math.asin(-look[1]),level=Math.hypot(look[0],look[2]);
      // Same lens as the game: the canvas width spans the background's width.
      const focal=W*cam.focal/width;
      cameraFocal=()=>focal;
      Object.assign(camera,{azimuth,pitch,distance:1,z:eye[1]-ground(eye[0],eye[2])-Math.sin(pitch),
        x:eye[0]+look[0]/level*Math.cos(pitch),y:eye[2]+look[2]/level*Math.cos(pitch)});
      // Roll with the court too (three.js keeps the camera's up when it aims it).
      if(gpuCache?.cam)gpuCache.cam.up.set(...up);
      for(const m of hidden)m.visible=false;
      hideCourtShell=hide;
      draw3D(false);
      let view=views.get(name);
      if(!view||view.image.width!==C.width||view.image.height!==C.height){
        const image=document.createElement('canvas');
        image.width=C.width;image.height=C.height;
        view={image};views.set(name,view);
      }
      const c=view.image.getContext('2d');
      c.clearRect(0,0,C.width,C.height);c.drawImage(C,0,0);
      // Court-canvas pixels per image pixel; the image center is the game camera's line of sight.
      view.scale=cam.focal/(focal*C.width/W);view.at=performance.now();renders++;
      return view;
    }finally{
      for(const m of hidden)m.visible=true;
      hideCourtShell=0;
      if(typeof gpuCache!=='undefined'&&gpuCache?.cam)gpuCache.cam.up.set(0,1,0);
      cameraFocal=focalOf;
      Object.assign(camera,savedCamera);Object.assign(layers,savedLayers);
      walkView.active=wasWalking;focusView=wasFocused;
      if(C.width!==previous.width||C.height!==previous.height){C.width=previous.width;C.height=previous.height;}
      ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(previous,0,0);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      cost=cost?cost*.7+(performance.now()-started)*.3:performance.now()-started;
    }
  }
  return {
    // The view for this camera, rendered again when it is older than the interval its cost allows
    // (about a tenth of the time goes to it: 8 a second on a quick device, slower on a slow one).
    view(name,cam,width,now=performance.now(),calm=true){
      const view=views.get(name);
      if(view&&view.width===width&&!this.due(name,now,calm))return view;
      const fresh=render(name,cam,width);fresh.width=width;
      return fresh;
    },
    // Each refresh holds up a frame for its cost, so during a rally it waits for the ball to be travelling away
    // from the person (calm false: no refresh) and comes about once a second; between points it is about 3 a second.
    due(name,now=performance.now(),calm=true){
      const view=views.get(name);
      if(!view)return true;
      if(calm==='never')return false;
      return now-view.at>=Math.min(4000,Math.max(calm?300:1000,cost*12));
    },
    get cost(){return cost;},
    get renders(){return renders;}
  };
}

/* Perspective court and joint-driven players, drawn over a cached outdoor backdrop. */
// Local coordinates face down the court. The same right-handed rig is mirrored for the far player.
const PickleballPose=(()=>{
  const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
  const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const plus=(a,b,scale=1)=>a.map((v,i)=>v+b[i]*scale);
  const magnitude=a=>Math.hypot(...a);
  const direction=a=>{
    const length=magnitude(a)||1;
    return a.map(v=>v/length);
  };
  const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
  const across=(axis,bias)=>direction(plus(bias,axis,-dot(axis,bias)));
  const strokes={
    drive:{turn:.81,spread:1.05,sink:.36,step:.81,load:[1.67,-1.02,2.37],finish:[-1.08,1.14,4.48],grip:[.79,-.54,.30],end:[-.79,.41,.47],follow:.20},
    dink:{turn:.18,spread:.87,sink:.52,step:.22,load:[1.02,.32,1.85],finish:[.58,1.42,2.72],grip:[.58,.73,-.34],end:[.46,.80,.39],follow:.16},
    lob:{turn:.49,spread:.94,sink:.51,step:.56,load:[1.28,-.39,1.79],finish:[.30,1.13,5.17],grip:[.73,.31,-.56],end:[-.26,.27,.93],follow:.22},
    slice:{turn:.58,spread:.90,sink:.39,step:.53,load:[1.29,-.44,4.15],finish:[.68,1.53,2.16],grip:[.84,-.43,.33],end:[.71,.68,-.16],follow:.19},
    smash:{turn:.62,spread:1.02,sink:.03,step:.72,load:[1.10,-.46,5.72],finish:[-1.22,1.16,2.83],grip:[.20,-.47,.85],end:[-.83,.48,-.20],follow:.23},
    volley:{turn:.16,spread:.83,sink:.30,step:.26,load:[.95,.45,3.15],finish:[.7,1.85,3.1],grip:[.58,.34,.74],end:[.51,.46,.72],follow:.12},
    // Facing the back fence after a lob: between the legs from front to back, or a flick up over the shoulder.
    tweener:{turn:.05,spread:1.3,sink:.55,step:.1,load:[.3,.95,2.5],finish:[.05,-.85,1.45],grip:[.1,.55,.8],end:[0,-.45,-.89],follow:.15},
    flick:{turn:.32,spread:.95,sink:.34,step:.3,load:[1.05,.7,2.4],finish:[.75,-.55,4.5],grip:[.55,.45,-.7],end:[.25,-.55,.8],follow:.17},
    serve:{turn:.53,spread:.85,sink:.28,step:.79,load:[1.30,-1.04,1.99],finish:[-.72,1.35,4.14],grip:[.63,-.65,-.43],end:[-.39,.55,.74],follow:.23}
  };
  // Seconds of forward swing before contact: long for groundstrokes, a short punch for volleys.
  const forward={drive:.2,dink:.14,lob:.18,slice:.18,smash:.2,volley:.1,serve:.22,tweener:.14,flick:.12};
  function bendJoint(a,b,upper,lower,bias){
    const vector=plus(b,a,-1),axis=direction(vector);
    const length=clamp(magnitude(vector),.05,upper+lower-.002);
    const along=(upper*upper+length*length-lower*lower)/(2*length);
    const bend=across(axis,bias);
    return plus(plus(a,axis,along),bend,Math.sqrt(Math.max(0,upper*upper-along*along)));
  }
  function sample(p,side,clock,prep){
    // Ready position: paddle up in front at the kitchen line, a little lower from the back of the court.
    const kitchen=Math.abs(p.y)<11.5;
    const readyHand=kitchen?[.46,.9,3.5]:[.49,.82,3.13],readyPaddle=kitchen?[.36,.3,.9]:[.47,.28,.84];
    const anim=p.anim,speed=anim?.speed??0;
    const stroke=p.strokePose,elapsed=stroke?clock-stroke.at:Infinity;
    const active=elapsed>=0&&elapsed<Pickleball.swingTime;
    const swing=active?stroke:prep;
    const ph=strokes[swing?.kind]??strokes.drive;
    const handSide=swing?.backhand?-1:1;
    const contact=swing?.contact??[p.x,p.y+side,2.65];
    const ballZ=contact[2],low=clamp((2.9-ballZ)/2.45);
    const charge=swing?.load??0;
    const wind=active?0:ease(charge);
    // The forward swing speeds up into contact (slow start, fastest at the ball).
    const accelerate=!active&&prep?.secondsLeft!==undefined?clamp(1-prep.secondsLeft/(forward[swing?.kind]??.18))**1.7:0;
    const follow=active?ease(elapsed/ph.follow):0;
    const recover=active?ease((elapsed-ph.follow)/(Pickleball.swingTime-ph.follow)):0;
    const weight=active?1-recover:Math.max(wind,accelerate);
    // Power sets the size of the finish: a tapped control shot is compact, a full charge wraps around.
    const size=active?.45+.55*clamp(stroke.power??.7):1;
    // Timing shows: an early hit rotates through ahead of the ball, a late one is jammed and under-rotated.
    const timing=active?stroke.timing:'',timed=active?follow*(1-recover):0;
    const coil=ph.turn*handSide*(active?mix(-.32,.73*size,follow)*(1-recover):mix(-wind,-.32,accelerate))+
      handSide*(timing==='early'?.35:timing==='late'?-.42:0)*timed;
    // Reach: a ball far from the body draws a lunge (hips down, lead foot toward the ball, body following).
    // In the body's own frame (it may be turned, as when chasing a lob facing the back fence).
    const turned=p.dive?0:anim?.turn??0,ct=Math.cos(turned),st=Math.sin(turned),bu=side*(contact[0]-p.x),bv=side*(contact[1]-p.y);
    const desiredBall=[bu*ct-bv*st,bv*ct+bu*st,ballZ];
    const reachDistance=Math.hypot(desiredBall[0],desiredBall[1]),toBall=[desiredBall[0]/(reachDistance||1),desiredBall[1]/(reachDistance||1)];
    const lunge=swing?clamp((reachDistance-2.5)/1.5)*weight:0;
    const offBalance=active?clamp((.65-(stroke.footwork??1))/.35)*timed:0;
    // A high smash is played in the air.
    const smashPhase=active?elapsed:prep?.secondsLeft!==undefined?-prep.secondsLeft:-1;
    const air=swing?.kind==='smash'&&ballZ>5.4?clamp((ballZ-5.4)/1.2)*.6*Math.sin(Math.PI*clamp((smashPhase+.2)/.5)):0;
    // Split-step: a hop as the opponent strikes, landing wide with the knees bent.
    const splitAge=clock-(p.splitAt??-9),splitting=splitAge>0&&splitAge<.36&&!p.dive?1-weight:0;
    const splitHop=splitting*.42*Math.sin(Math.PI*clamp(splitAge/.22));
    const splitWide=splitting*.26*Math.sin(Math.PI*clamp(splitAge/.36));
    const settle=splitting*.32*Math.sin(Math.PI*clamp((splitAge-.16)/.2));
    const idle=speed<1.2&&!active&&!prep?.026*(1+Math.sin(clock*5.6)):0;
    // Whole-body turn (walking between points), how relaxed the carry is, and the reaction to the last point.
    const T=p.dive?0:anim?.turn??0,cosT=Math.cos(T),sinT=Math.sin(T);
    const rot=(v,s=1)=>[v[0]*cosT+s*v[1]*sinT,v[1]*cosT-s*v[0]*sinT,v[2]];
    const calm=active||prep?0:anim?.relax??0;
    const react=p.react,reactAge=clock-(react?.at??-9);
    const envelope=(age,hold)=>age<0?0:ease(age/.12)*(1-ease((age-hold)/.35));
    const won=!active&&!prep&&react?.kind==='win'?envelope(reactAge,react.final?3:1):0;
    const lost=!active&&!prep&&react?.kind==='lose'?envelope(reactAge,1.5):0;
    const hop=won*.32*Math.sin(Math.PI*clamp((reactAge-.04)/.3));
    // Back on the feet after a dive: a deep crouch that straightens over 0.4 s.
    const getUp=p.dive?0:(1-clamp((clock-(p.getUpAt??-9))/.4))**1.5;
    // An Erne is a leap: the feet tuck up under the body in the air.
    const tuck=p.dive?.erne?Math.sin(Math.PI*clamp(p.dive.age/.55)):0;
    const bend=.18+idle*(1-calm)+settle+lunge*.5+getUp*.75+lost*.14-calm*.08+(ph.sink+low*.85)*weight*(active?1-follow*(swing.kind==='dink'?.19:.69):1);
    const stride=ph.step*weight;
    // The body rises as a foot swings through, more on a run.
    const feet=anim?.feet??[{x:p.x-side*.5,y:p.y,z:0},{x:p.x+side*.5,y:p.y,z:0}];
    const bob=Math.max(feet[0].z,feet[1].z)*.32;
    const shift=[handSide*stride*(active?mix(.13,-.22,follow):mix(.20,.13,accelerate))+toBall[0]*.45*lunge,
      stride*(active?mix(.12,.85,follow):mix(-.16,.12,accelerate))+toBall[1]*.45*lunge,2.84-bend+bob+splitHop+air+hop];
    // Lean: into the run, and against hard starts and stops (in the body's own frame).
    const free=1-weight,[lu,lv]=rot([side*(anim?.vx??0),side*(anim?.vy??0),0],-1),[au,av]=rot([side*(anim?.ax??0),side*(anim?.ay??0),0],-1);
    const lean=[free*clamp(lu*.011+au*.0022,-.2,.2),
      free*(clamp(lv*.018,-.06,.24)+clamp(av*.0025,-.15,.15)-(anim?.back??0)*.05)];
    const upperCenter=[shift[0]+handSide*.10*weight+lean[0]+toBall[0]*.35*offBalance,
      shift[1]+.09+bend*.26+lean[1]+toBall[1]*.35*offBalance+getUp*.35+lost*.1,shift[2]+(p.figure==='f'?1.5:1.58)-offBalance*.12-lost*.05];
    // The head turns toward what the eyes follow (the ball in play), up to a little past the shoulder; free
    // shoulders turn a little with it.
    const headAt=plus(upperCenter,[0,.035,.72]);
    const gaze=anim?.gaze?rot([side*(anim.gaze[0]-p.x)-headAt[0],side*(anim.gaze[1]-p.y)-headAt[1],anim.gaze[2]-headAt[2]],-1):[0,1,0];
    const headTurn=p.dive?0:clamp(Math.atan2(gaze[0],gaze[1]),-1.35,1.35);
    const headPitch=p.dive?0:clamp(Math.atan2(gaze[2],Math.hypot(gaze[0],gaze[1])),-.9,.75);
    const hip=pivot(shift,.84);
    const shoulder=pivot(upperCenter,1);
    function pivot(center,factor){
      const w=factor===1?(p.figure==='f'?.54:.63):(p.figure==='f'?.43:.41),turn=coil*factor-(anim?.yaw??0)*free*(factor===1?.8:1)-(factor===1?headTurn*.2*free:0);
      return [-1,1].map(s=>[center[0]+s*w*Math.cos(turn),center[1]+s*w*Math.sin(turn),center[2]]);
    }
    const legs=[-1,1].map((s,i)=>{
      const lead=s===-handSide?1:-.63;
      // Planted feet come from the court (footwork in the engine); a stroke draws them into its stance.
      const ground=rot([side*(feet[i].x-p.x),side*(feet[i].y-p.y),0],-1);
      const planted=[ground[0]+s*(splitWide+tuck*.25),ground[1]-tuck*.3,.12+feet[i].z+splitHop*.85+air*.9+tuck*1.1+hop*.85];
      // The engine steps the feet into the stroke's stance, so a stroke only nudges them (more on a lunge).
      let stance=[s*(.47+ph.spread*.25*weight),lead*stride,.12+air*.9];
      if(lunge>0&&lead>0)stance=blend(stance,[toBall[0]*1.9+s*.2,toBall[1]*1.9,.12],lunge/Math.max(weight,.01));
      let foot=blend(planted,stance,weight*(lunge>0&&lead>0?1:.35));
      // A foot never sits further from the hip than the leg reaches: one left behind is drawn in under the body.
      const out=plus(foot,hip[i],-1),far=magnitude(out),most=2.84;
      if(far>most)foot=plus(hip[i],out,most/far);
      // Volleying at the kitchen line the feet stay behind it (the engine sets anim.guard); depth from the net is -side*p.y-v.
      if(anim?.guard&&Math.abs(T)<.3)foot=[foot[0],Math.min(foot[1],-side*p.y-(Pickleball.kitchenLine+.42)),foot[2]];
      const knee=bendJoint(hip[i],foot,1.46,1.42,[s*.27,1,0]);
      return [hip[i],knee,foot];
    });
    const mirror=v=>[v[0]*handSide,v[1],v[2]];
    const open=swing?.kind==='lob'||swing?.kind==='dink'||swing?.kind==='slice';
    const shaftAtContact=direction(mirror(swing?.kind==='smash'?[.26,.07,.96]:swing?.kind==='tweener'?[.05,-.3,-.95]:
      swing?.kind==='flick'?[.8,.3,-.5]:open?[.77,.63,-.20]:[.78,.44,.46]));
    const loaded=mirror(ph.load);
    loaded[2]-=low*(swing?.kind==='slice'?.44:.68);
    const finished=mirror(ph.finish);
    finished[2]-=low*(swing?.kind==='dink'?.80:.32);
    const contactHand=plus(desiredBall,shaftAtContact,-.76);
    let shaft=blend(blend(readyPaddle,mirror(ph.grip),wind),shaftAtContact,accelerate);
    let palm=blend(blend(readyHand,loaded,wind),contactHand,accelerate);
    if(active){
      shaft=blend(blend(shaftAtContact,blend(shaftAtContact,mirror(ph.end),size),follow),readyPaddle,recover);
      palm=blend(blend(contactHand,blend(contactHand,finished,size),follow),readyHand,recover);
      // Jammed: a late ball is met with the elbow tucked, the hand pulled in toward the shoulder.
      if(timing==='late')palm=blend(palm,plus(shoulder[1],[handSide*.2,.6,-.9]),.3*timed);
    }
    // Between points: the paddle carried low; after the point a fist pump, or the paddle hanging after a loss.
    if(calm||won||lost){
      shaft=blend(shaft,[.12,.35,-.93],calm*(1-won));
      palm=blend(palm,[.62,.15,2.35],calm*(1-won));
      const pump=react?.final?5.55:4.55+.32*Math.sin(clamp(reactAge,0,.8)*13);
      shaft=blend(shaft,[.1,.15,1],won);palm=blend(palm,[.48,.42,pump],won);
      shaft=blend(shaft,[.05,.15,-1],lost);palm=blend(palm,[.52,.05,2.2],lost);
    }
    if(p.dive){
      const dot=[side*p.dive.x,side*p.dive.y];
      palm=[dot[0]*1.65,dot[1]*1.39,3.65];
      shaft=[dot[0],dot[1],.24];
    }
    const towards=plus(palm,shoulder[1],-1);
    palm=plus(shoulder[1],direction(towards),Math.min(magnitude(towards),2.49));
    // On a smash the free arm points up at the ball until the swing pulls it down.
    const pointAt=plus(shoulder[0],direction(plus(desiredBall,shoulder[0],-1)),2.3);
    const serving=swing?.kind==='serve';
    let support=blend([-.76,.57,3.37],
      swing?.kind==='smash'?blend(pointAt,[-.64,.73,3.4],follow):serving?[-.42,1.08,2.38]:[-.93,handSide===1?.82:-.39,3.58-bend*.43],
      serving&&!active?1:weight);
    // Mid-dive both arms stretch out ahead, superman style.
    if(p.dive&&!p.dive.erne){const d=[side*p.dive.x,side*p.dive.y];support=[d[0]*1.5-.35,d[1]*1.3,3.55];}
    if(calm||won||lost){
      support=blend(support,[-.66,.05,2.45],calm*(1-won)*(1-lost));
      support=blend(support,react?.final?[-.55,.3,5.5]:[-.82,.45,3.2],won);
      support=blend(support,[-.68,-.1,2.95],lost);
    }
    const arms=[
      [shoulder[0],bendJoint(shoulder[0],support,1.28,1.25,[-1,.14,-.52]),support],
      [shoulder[1],bendJoint(shoulder[1],palm,1.28,1.25,[.71,-.26,-1]),palm]
    ];
    shaft=direction(shaft);
    const paddle=plus(palm,shaft,.76);
    const paddleWidth=across(shaft,[shaft[1]+(open?.32:.64),-shaft[0],open?.52:.10]);
    const look=[Math.sin(headTurn)*Math.cos(headPitch),Math.cos(headTurn)*Math.cos(headPitch),Math.sin(headPitch)];
    if(!T)return {legs,arms,hip,shoulder,head:headAt,look,toe:[0,.29,0],paddle,shaft,paddleWidth};
    const all=list=>list.map(v=>rot(v));
    return {legs:legs.map(all),arms:arms.map(all),hip:all(hip),shoulder:all(shoulder),head:rot(headAt),look:rot(look),
      toe:rot([0,.29,0]),paddle:rot(paddle),shaft:rot(shaft),paddleWidth:rot(paddleWidth)};
  }
  return {sample};
})();
const serveLabel=shot=>({drive:'Flat serve',slice:'Spin serve',lob:'Lob serve',dink:'Soft serve'})[shot]??'Serve';
// Camera presets. Position in feet, yaw about the vertical (0 looks down the court from the near end),
// pitch down from level, focal length in canvas pixels. follow: how far the view pans after the action.
const pickleCameras={
  classic:{label:'Classic',x:0,y:-43,z:12.3,yaw:0,pitch:.237,focal:790,follow:0},
  broadcast:{label:'Broadcast',x:0,y:-50,z:24,yaw:0,pitch:.43,focal:840,follow:0},
  tv:{label:'TV',x:0,y:-37.5,z:8,yaw:0,pitch:.16,focal:640,follow:.55},
  side:{label:'Sideline',x:-36,y:0,z:10,yaw:Math.PI/2,pitch:.15,focal:560,follow:0}
};
function pickleballCourt(canvas,scenery){
  const clamp=Pickleball.clamp;
  // The background is drawn margin pixels wider on each side so the follow can slide it (a lens shift).
  const W=900,H=550,margin=130,hy=H*.435;
  let cam=pickleCameras.classic,camName='classic',hx=W/2,pan=0,pixelRatio=0,bg=null;
  const backgrounds=new Map();
  let sin=Math.sin(cam.pitch),cos=Math.cos(cam.pitch),yawSin=0,yawCos=1;
  // name: a preset, or a camera object (the bullet-time orbit, drawn as 'orbit').
  function useCamera(name){
    const custom=typeof name==='object';
    cam=custom?name:pickleCameras[name]??pickleCameras.classic;camName=custom?'orbit':name;
    sin=Math.sin(cam.pitch);cos=Math.cos(cam.pitch);yawSin=Math.sin(cam.yaw);yawCos=Math.cos(cam.yaw);
  }
  // Distance in front of the camera, used to paint far things first.
  const depth=(x,y)=>(x-cam.x)*yawSin+(y-cam.y)*yawCos;
  const project=(x,y,z=0)=>{
    const dx=x-cam.x,dy=y-cam.y,right=dx*yawCos-dy*yawSin,ahead=dx*yawSin+dy*yawCos;
    const d=ahead*cos-(z-cam.z)*sin,up=ahead*sin+(z-cam.z)*cos;
    return [hx+right*cam.focal/d,hy-up*cam.focal/d,cam.focal/d];
  };
  // Screen to court, for dragging (end-on cameras only; replays take no input).
  function groundPoint(x,y){
    const slope=(hy-y)/cam.focal,dy=cam.z*(cos-slope*sin)/(sin-slope*cos);
    const worldY=Number.isFinite(dy)&&dy>0?cam.y+dy:-2;
    return [cam.x+((x-hx)/cam.focal)*(dy*cos+cam.z*sin),worldY];
  }
  const g=canvas.getContext('2d');
  WorldEnv3D.attach(canvas);
  const rand=i=>{const n=Math.sin(i*91.347+4.2)*24672.445;return n-Math.floor(n);};
  function ellipse(c,x,y,rx,ry,color,angle=0){
    if(rx<=0||ry<=0)return;
    c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  const shape=(c,ps,color)=>{
    c.beginPath();
    ps.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.closePath();c.fillStyle=color;c.fill();
  };
  function line(c,a,b,color,width=1){
    c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  // Clipped to just in front of the camera (the orbit camera can stand on the paving inside the court's pad).
  function courtQuad(c,x0,y0,x1,y1,color){
    const corners=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],near=.6,out=[];
    corners.forEach((a,i)=>{
      const b=corners[(i+1)%4],da=depth(...a),db=depth(...b);
      if(da>=near)out.push(a);
      if((da>=near)!==(db>=near)){const t=(near-da)/(db-da);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
    });
    if(out.length>2)shape(c,out.map(([x,y])=>project(x,y)),color);
  }
  function drawBackground(canvas){
    const c=canvas.getContext('2d'),BW=W+2*margin;
    c.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    // With the 3D scenery behind it, this layer is only the court and its fences; otherwise it paints a stand-in.
    if(!scenery||sceneryFailed||camName==='orbit'){
      const sky=c.createLinearGradient(0,0,0,260);
      sky.addColorStop(0,'#81acd0');sky.addColorStop(.64,'#c4dde6');sky.addColorStop(1,'#eff0d9');
      c.fillStyle=sky;c.fillRect(0,0,BW,H);
      for(let i=0;i<9;i++){
        const x=rand(i+81)*BW,y=18+rand(i+37)*78;
        const cloud=c.createRadialGradient(x,y,0,x,y,75);
        cloud.addColorStop(0,'#fffdf5a0');cloud.addColorStop(1,'#fffdf500');
        ellipse(c,x,y,110,24,cloud);
      }
      const horizon=project(cam.x+yawSin*600,cam.y+yawCos*600)[1];
      c.fillStyle='#8caa72';c.fillRect(0,horizon,BW,H-horizon);
      for(let j=0;j<3;j++){
        for(let i=0;i<57;i++){
          const x=i*21+rand(i+j*400)*25-15, r=(14+rand(i+14+j*50)*22)*(j*.27+.62);
          const base=horizon+j*12+rand(i+13)*5;
          const tone=['#8aab80','#648a69','#476e55'][j];
          for(let k=0;k<7;k++){
            const px=x+(rand(i*19+k+j*100)-.5)*r*.93;
            const ry=r*(.65+rand(i*2+k)*.5);
            ellipse(c,px,base-ry*.65,r*.40,ry*.62,tone);
          }
        }
      }
      courtQuad(c,...pad,'#748d78');
      // The bullet-time orbit paints this stand-in even with the 3D scenery: after dark, a night sky over it.
      const night=camName==='orbit'?WorldEnv.get().night:0;
      if(night>.05){c.fillStyle='rgba(12,22,44,'+(.55*night).toFixed(3)+')';c.fillRect(0,0,BW,H);}
    }
    // With the scenery, the paving around the court is the 3D map's own; this court lies over its twin there.
    const acrylic=c.createLinearGradient(0,172,0,H);
    acrylic.addColorStop(0,'#54879c');acrylic.addColorStop(.54,'#377a91');acrylic.addColorStop(1,'#256479');
    courtQuad(c,-10,-22,10,22,acrylic);
    const kitchen=c.createLinearGradient(0,190,0,413);
    kitchen.addColorStop(0,'#8caf8c');kitchen.addColorStop(1,'#668f79');
    courtQuad(c,-10,-7,10,7,kitchen);
    for(let i=0;i<3900;i++){
      const x=rand(i*2+101)*33-16.5,y=rand(i*2+102)*57-29;
      if(depth(x,y)<.6)continue;
      const [px,py,d]=project(x,y);
      c.fillStyle=i%4===0?'#112d3c24':'#f5fff41f';
      c.fillRect(px,py,Math.max(.4,d*.030),Math.max(.35,d*.018));
    }
    for(const x of [-10,10])courtQuad(c,x-.08,-22,x+.08,22,'#f3f2e4');
    for(const y of [-22,-7,7,22])courtQuad(c,-10,y-.079,10,y+.079,'#f3f2e4');
    courtQuad(c,-.075,-22,.075,-7,'#f3f2e4');courtQuad(c,-.075,7,.075,22,'#f3f2e4');
    // The back fence leaves out the boxes where fans stand behind it; draw() puts it back over them.
    c.save();c.beginPath();c.rect(0,0,BW,H);
    for(const [x,y,w,h] of fanBoxes())c.rect(x,y,w,h);
    c.clip('evenodd');fence(c,...farFence);c.restore();
    fence(c,[sideFence,4],[sideFence,farFence[1][1]]);
  }
  // The fenced pad around both clubhouse courts, in this court's feet (amenities.js fenceCourts): the far fence spans
  // both courts, the near-side fence runs on the right, and the second court lies open to the left.
  const pad=[-46.6,-27.6,20.6,28],farFence=[[-46.6,28],[20.6,28]],sideFence=20.6;
  function fence(c,a,b){
    // Only the part well in front of the camera (the long far fence passes beside the sideline camera).
    const near=6,da=depth(...a),db=depth(...b);
    if(da<near&&db<near)return;
    if(da<near||db<near){
      const t=(near-da)/(db-da),cut=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      if(da<near)a=cut;else b=cut;
    }
    const at=(t,z)=>project(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z);
    // Spacing in feet: chain-link diamonds about 0.4 ft apart, posts about every 5.4 ft.
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),mesh=.384/length,span=4*mesh,posts=Math.max(1,Math.round(length/5.4));
    shape(c,[at(0,0),at(1,0),at(1,7.8),at(0,7.8)],'#1b342119');
    for(let t=0;t<1;t+=mesh){
      line(c,at(t,0),at(Math.min(1,t+span),7.8),'#23423357',.55);
      line(c,at(t,7.8),at(Math.min(1,t+span),0),'#23423347',.55);
    }
    for(const z of [0,3.8,7.8])line(c,at(0,z),at(1,z),'#36594a',1.35);
    for(let i=0;i<=posts;i++)line(c,at(i/posts,0),at(i/posts,8.05),'#3c5e4d',2);
  }
  function net(){
    // A ball into the net pushes the mesh out around where it hit; it springs back and settles in about a second.
    const hit=lastState?.netHit,age=hit?lastState.clock-hit.at:9;
    const swing=hit&&age>=0&&age<1.4?hit.dir*hit.strength*1.5*Math.exp(-age*4.2)*Math.cos(age*24-.35):0;
    const give=(x,z)=>swing?swing*Math.exp(-(((x-hit.x)/2.6)**2))*(Math.sin(Math.PI*clamp(z/2.95,0,1))*.8+.2*z/2.95)*
      Math.exp(-(((z-hit.z)/1.6)**2)*.5):0;
    // The tape dips where the ball pulled the mesh and springs back up (the part a camera behind the court sees).
    const dip=hit&&age>=0&&age<1.4?hit.strength*Math.exp(-age*4.2)*(.55+.45*Math.cos(age*24)):0;
    const sag=x=>dip?dip*.5*Math.exp(-(((x-hit.x)/3.2)**2)):0;
    const at=(x,z)=>project(x,give(x,z),z);
    const top=x=>2.833+Math.min(1,Math.abs(x)/10)*.167-sag(x);
    const tape=[];for(let i=0;i<=24;i++){const x=-10.85+i*21.7/24;tape.push(at(x,top(x)));}
    shape(g,[at(-10.8,.16),at(10.8,.16),...tape.slice().reverse()],'#172e30ab');
    const pieces=swing||dip?6:1;
    for(let i=0;i<=61;i++){
      const x=-10.8+i*21.6/61;
      for(let j=0;j<pieces;j++){const z0=.16+(top(x)-.16)*j/pieces,z1=.16+(top(x)-.16)*(j+1)/pieces;line(g,at(x,z0),at(x,z1),'#adcec673',.51);}
    }
    for(let z=.18;z<2.8;z+=.21){
      if(!swing&&!dip){line(g,at(-10.8,z),at(10.8,z),'#b9ccbd66',.59);continue;}
      for(let i=0;i<24;i++){const x0=-10.8+i*.9,x1=x0+.9;line(g,at(x0,Math.min(z,top(x0))),at(x1,Math.min(z,top(x1))),'#b9ccbd66',.59);}
    }
    for(let i=0;i<24;i++)line(g,tape[i],tape[i+1],'#eae9d9',2.7);
    for(const x of [-10.95,10.95]){
      line(g,at(x,0),at(x,3.16),'#253d3e',4.4);
      line(g,at(x+.06,.06),at(x+.06,3.12),'#9cb4a7',1);
    }
  }
  const plus3=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  // Kits by player: you, the opponent, your partner, the second opponent.
  const kits=[['#eff7f0','#92cabc','#183e3a'],['#f0a282','#be624f','#452e31'],['#b9d3f4','#5a8bd0','#1c3352'],['#f3cf86','#c9973f','#4a3523']];
  const hairs=['#3b2a20','#2a1d18','#6e3f22','#c49a52'];
  const paddleColors=['#2f6a5f','#7a3b34','#2f4f86','#8a6a2a'];
  // A colour mixed toward white (amount > 0) or black (amount < 0), cached.
  const tints=new Map();
  function tint(hex,amount){
    const key=hex+amount;
    if(!tints.has(key)){
      const n=parseInt(hex.slice(1,7),16),c=[n>>16,n>>8&255,n&255].map(v=>Math.round(amount>0?v+(255-v)*amount:v*(1+amount)));
      tints.set(key,'rgb('+c.join(',')+')');
    }
    return tints.get(key);
  }
  const skins=[['#bf8761','#955f45'],['#98674e','#744c3d'],['#8a5a3c','#6b432c'],['#d3a07c','#a8775a']];
  // ghost: an afterimage of a diving player (no shadow, dust or speed lines).
  function athlete(p,near,clock,prep,ghost=false){
    const {x,y,dive}=p,side=near?1:-1,index=p.index??(near?0:1);
    const pose=PickleballPose.sample(p,side,clock,prep);
    const lean=dive?Math.min(1,dive.age/.17,Math.max(0,(Pickleball.diveTime-dive.age)/.31)):0;
    const angle=lean*(dive?.erne?.38:1.48),tip=Math.sin(angle),upright=Math.cos(angle);
    // A dive flies until the body touches down, then skips once off the court before it slides.
    const touch=dive?.erne?.55:.42,landed=dive?dive.age-touch:-1;
    const lift=dive?Math.sin(Math.PI*Math.min(1,dive.age/touch))*(dive.erne?2.1:1.6)+
      (landed>0&&landed<.18&&!dive.erne?Math.sin(Math.PI*landed/.18)*.3:0):0;
    function world([u,v,z]){
      if(!dive)return [x+side*u,y+side*v,z];
      const along=z-2.65,shift=along*tip;
      return [x+side*u+dive.x*shift,y+side*v+dive.y*shift,Math.max(.12,2.65+along*upright-lean*(dive.erne?.4:1.88)+lift)];
    }
    const point=q=>project(...world(q));
    const [px,py,k]=project(x,y,0);
    const kit=kits[index],[skin,skinShade]=skins[index];
    if(!ghost){
      // A soft shadow: a wide faint one and a darker core under the feet.
      ellipse(g,px+k*.57,py+k*.14,k*(1.2+lean*.7),k*.27,'#12363e2e',-.14);
      ellipse(g,px+k*.35,py+k*.08,k*(.78+lean*.6),k*.16,'#12363e4a',-.14);
    }
    if(dive&&!ghost){
      // Speed lines trail the body while it flies.
      if(landed<0&&dive.age>.06){
        const fade=Math.min(1,(dive.age-.06)/.08)*Math.min(1,-landed/.08);
        for(const [i,z] of [1.1,1.9,2.7,3.5].entries()){
          const a=world([(i%2?.25:-.25),0,z]),len=1.6+i%2*.9;
          const b=[a[0]-dive.x*len,a[1]-dive.y*len,a[2]];
          const pa=project(a[0]-dive.x*.7,a[1]-dive.y*.7,a[2]),pb=project(...b);
          line(g,pa,pb,'rgba(255,255,255,'+(.55*fade)+')',Math.max(1,pa[2]*.07));
        }
      }
      // Touchdown: a burst of court dust behind the sliding body, and grit spraying ahead of it.
      if(landed>0&&landed<.7){
        const fade=1-landed/.7,grow=.5+landed*3;
        for(const [i,[ox,oy]] of [[-.7,-.3],[.6,-.5],[-.2,-.9],[.9,.1],[-1,.4],[1.1,-.2],[.1,.8]].entries()){
          const [dx,dy,dk]=project(x-dive.x*(.4+i*.22)+ox*grow*.7,y-dive.y*(.4+i*.22)+oy*grow*.5,.1+landed*.5*(i%3));
          ellipse(g,dx,dy,dk*.38*grow,dk*.17*grow,'rgba(222,214,190,'+(.5*fade)+')');
        }
        if(landed<.4)for(let i=0;i<9;i++){
          const a=(i/9-.5)*1.4,cx=Math.cos(a),sx=Math.sin(a),run=2.2+landed*9*(1+i%3*.25);
          const fx=dive.x*cx-dive.y*sx,fy=dive.y*cx+dive.x*sx,h=landed*(4.2+i%4)-16*landed*landed;
          if(h<0)continue;
          const [gx,gy,gk]=project(x+fx*run,y+fy*run,h+.1);
          ellipse(g,gx,gy,gk*.06,gk*.05,'rgba(240,234,214,'+(1-landed/.4)+')');
        }
      }
    }
    const woman=p.figure==='f',hair=hairs[index]??'#2a1d18';
    const ink='rgba(24,40,41,.72)',inkWidth=Math.max(.7,k*.045);
    const mid3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
    // How far a pose point is from the camera, for drawing the parts back to front.
    const far=([u,v])=>depth(x+side*u,y+side*v);
    // A tapered capsule between two pose points: outline, fill, and a soft highlight on the side facing the light
    // (up and to the left on screen).
    // mode 'ink' draws only the outline (a slightly larger dark shape), 'fill' only the fill, so a chain of capsules
    // drawn ink first and fill second reads as one limb without lines across the joints.
    function capsule(a3,b3,wa,wb,fill,light=.22,mode='both'){
      const a=point(a3),b=point(b3),dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1e-6;
      const ra=wa*k/2,rb=wb*k/2,ang=Math.atan2(dx,-dy);
      const path=(sa,sb,ox=0,oy=0)=>{g.beginPath();g.arc(a[0]+ox,a[1]+oy,sa,ang,ang+Math.PI);g.arc(b[0]+ox,b[1]+oy,sb,ang+Math.PI,ang+2*Math.PI);g.closePath();};
      if(mode!=='fill'){path(ra+inkWidth*.6,rb+inkWidth*.6);g.fillStyle=ink;g.fill();}
      if(mode==='ink')return;
      path(ra,rb);g.fillStyle=fill;g.fill();
      if(light&&len>1){
        // The lit side: the normal that points most toward the light.
        const nx=-dy/len,ny=dx/len,s=(nx*-.5+ny*-.85)>=0?1:-1;
        path(ra*.34,rb*.34,nx*s*ra*.42,ny*s*rb*.42);g.fillStyle=tint(fill,light);g.fill();
      }
    }
    function dot(p3,r,fill){const [sx,sy]=point(p3);g.beginPath();g.arc(sx,sy,r*k,0,Math.PI*2);g.fillStyle=fill;g.fill();g.lineWidth=inkWidth;g.strokeStyle=ink;g.stroke();}
    function outlined(ps3,fill){
      const ps=ps3.map(point);g.beginPath();ps.forEach(([sx,sy],i)=>i?g.lineTo(sx,sy):g.moveTo(sx,sy));g.closePath();
      g.fillStyle=fill;g.fill();g.lineWidth=inkWidth;g.strokeStyle=ink;g.lineJoin='round';g.stroke();
    }
    // Legs: thigh and calf with a knee between, shorts (men) over the thigh, a sock and a shoe with its sole.
    const chain=parts=>{for(const c of parts)capsule(...c,'ink');for(const c of parts)capsule(...c,'fill');};
    function drawLeg([hip,knee,foot]){
      const calf=mid3(knee,foot,.3),ankle=plus3(foot,[0,0,.16]);
      const toe=pose.toe,heel=plus3(foot,[-toe[0]*.5,-toe[1]*.5,-.04]),tip=plus3(foot,[toe[0]*1.05,toe[1]*1.05,-.06]);
      chain([
        [hip,knee,woman?.44:.5,woman?.32:.36,skin,.2],
        [knee,calf,woman?.31:.35,woman?.34:.38,skinShade,.18],
        [calf,ankle,woman?.34:.38,.2,skinShade,.18],
        [ankle,mid3(ankle,knee,.2),.23,.24,'#f1f0e6',.1],
        ...(woman?[]:[[hip,mid3(hip,knee,.55),.6,.52,kit[2],.14]]),
        [plus3(heel,[0,0,-.06]),plus3(tip,[0,0,-.06]),.27,.23,'#5e6b67',0],
        [heel,tip,.26,.22,'#f4f2ea',.1]
      ]);
      const [hs,ts]=[point(mid3(heel,tip,.2)),point(mid3(heel,tip,.75))];line(g,hs,ts,kit[1],Math.max(1,k*.055));
    }
    // Arms: a short sleeve, the forearm, a hand; a wristband on the paddle arm.
    function drawArm([shoulder,elbow,hand],paddleArm){
      chain([
        [shoulder,elbow,.33,.26,skin,.2],
        [elbow,hand,.26,.19,skin,.2],
        [shoulder,mid3(shoulder,elbow,.45),.44,.37,kit[0],.16],
        ...(paddleArm?[[mid3(elbow,hand,.74),mid3(elbow,hand,.88),.25,.23,kit[1],.15]]:[])
      ]);
      dot(hand,.11,skin);
    }
    const offset=(v,t,w,of=pose)=>v.map((n,i)=>n+of.shaft[i]*t+of.paddleWidth[i]*w);
    const paddleOutline=[[-.43,-.23],[-.36,-.34],[.31,-.34],[.45,-.22],[.45,.22],[.31,.34],[-.36,.34],[-.43,.23]];
    const paddleFace=(scale,color,of=pose)=>shape(g,paddleOutline.map(([along,width])=>point(offset(of.paddle,along*scale,width*scale,of))),color);
    const stroke=p.strokePose,since=stroke?clock-stroke.at:Infinity;
    const fast=stroke&&/drive|smash|serve/.test(stroke.kind)&&(stroke.power??0)>.5;
    function drawPaddle(){
      // Swing trail: faint copies of the paddle a few hundredths of a second back on fast swings.
      if(!dive&&(fast&&since>=0&&since<.16||prep?.secondsLeft!==undefined&&prep.secondsLeft<.09&&/drive|smash/.test(prep.kind))){
        for(let i=3;i>=1;i--){
          const back=clock-i*.018;
          const earlier=back>=(stroke?.at??Infinity)?PickleballPose.sample(p,side,back,null):
            prep?PickleballPose.sample(p,side,back,{...prep,secondsLeft:prep.secondsLeft+i*.018}):null;
          if(earlier)paddleFace(1,'rgba(226,246,212,'+(.32-i*.08)+')',earlier);
        }
      }
      // Tweener or flick: a glowing swoosh along the paddle's path through the swing and follow-through.
      // The paddle's real path (a dive carries the whole body, so earlier poses alone would miss it).
      if(!ghost){
        let hist=paddleHist.get(index);
        if(!hist||clock<(hist.at(-1)?.t??-9))paddleHist.set(index,hist=[]);
        if(hist.at(-1)?.t!==clock)hist.push({t:clock,a:world(offset(pose.paddle,.5,0)),b:world(offset(pose.paddle,-.42,0))});
        while(hist.length&&hist[0].t<clock-.3)hist.shift();
      }
      const savedAt=lastState?.diveSavedAt??-9,diveSwing=!ghost&&dive?.saved&&clock-savedAt>=0&&clock-savedAt<.42;
      if(diveSwing){
        const hist=paddleHist.get(index).filter(h=>h.t>=savedAt-.12),fade=clamp(1-(clock-savedAt-.2)/.22,0,1);
        g.save();g.globalCompositeOperation='lighter';
        for(let i=1;i<hist.length;i++){
          const w=i/hist.length,[a0,a1,b0,b1]=[hist[i-1].a,hist[i-1].b,hist[i].a,hist[i].b].map(q=>project(...q));
          g.fillStyle='rgba(255,214,96,'+(.72*w*fade).toFixed(3)+')';
          g.beginPath();g.moveTo(a0[0],a0[1]);g.lineTo(b0[0],b0[1]);g.lineTo(b1[0],b1[1]);g.lineTo(a1[0],a1[1]);g.closePath();g.fill();
          line(g,a0,b0,'rgba(255,250,224,'+(.95*w*fade).toFixed(3)+')',Math.max(1.2,k*.1*w));
        }
        g.restore();
      }
      const trickSwing=stroke&&(stroke.kind==='tweener'||stroke.kind==='flick')&&since>=0&&since<.42&&!ghost;
      const trickPrep=!ghost&&(prep?.kind==='tweener'||prep?.kind==='flick')&&prep.secondsLeft!==undefined&&prep.secondsLeft<.2;
      if(trickSwing||trickPrep){
        const tips=[];
        for(let i=0;i<=14;i++){
          const back=clock-i*.02;
          const earlier=trickSwing&&back>=stroke.at?(i?PickleballPose.sample(p,side,back,null):pose):
            prep?PickleballPose.sample(p,side,back,{...prep,secondsLeft:prep.secondsLeft+i*.02}):null;
          if(!earlier)break;
          tips.push([point(offset(earlier.paddle,.5,0,earlier)),point(offset(earlier.paddle,-.42,0,earlier))]);
        }
        const fade=trickSwing?clamp(1-(since-.22)/.2,0,1):1-prep.secondsLeft/.2;
        g.save();g.globalCompositeOperation='lighter';
        for(let i=tips.length-1;i>0;i--){
          const [a0,a1]=tips[i],[b0,b1]=tips[i-1],w=1-i/tips.length;
          g.fillStyle='rgba(255,214,96,'+(.72*w*fade).toFixed(3)+')';
          g.beginPath();g.moveTo(a0[0],a0[1]);g.lineTo(b0[0],b0[1]);g.lineTo(b1[0],b1[1]);g.lineTo(a1[0],a1[1]);g.closePath();g.fill();
          line(g,a0,b0,'rgba(255,250,224,'+(.95*w*fade).toFixed(3)+')',Math.max(1.2,k*.1*w));
        }
        g.restore();
      }
      // The grip, wrapped in the team colour, then the face inside a dark edge guard with a lighter sweet spot.
      capsule(pose.arms[1][2],offset(pose.paddle,-.46,0),.1,.09,kit[2],.2);
      paddleFace(1.05,'#16252499');
      paddleFace(1,'#1f2d2c');
      paddleFace(.92,paddleColors[index]??'#2f6a5f');
      const spot=point(offset(pose.paddle,.06,0)),[ex,ey]=point(offset(pose.paddle,.06,.2));
      g.globalAlpha=.35;ellipse(g,spot[0],spot[1],Math.max(1.5,Math.hypot(ex-spot[0],ey-spot[1])),Math.max(1.2,Math.hypot(ex-spot[0],ey-spot[1])*.8),'#e9f4d6');g.globalAlpha=1;
    }
    // The torso: shoulders rounded off, a little narrower at the waist, the shirt lit from the left, with a collar.
    const [s0,s1]=pose.shoulder,[h0,h1]=pose.hip;
    const across=[(s1[0]-s0[0])/2,(s1[1]-s0[1])/2,0],neck=mid3(s0,s1,.5);
    const torsoAt=(t,w,side3)=>{const c=mid3(mid3(s0,s1,.5),mid3(h0,h1,.5),t);return [c[0]+across[0]*w*side3,c[1]+across[1]*w*side3,c[2]];};
    function drawTorso(){
      if(woman){
        // A skort: flared a little from the hips to the upper thigh.
        const out=[(h1[0]-h0[0])*.32,(h1[1]-h0[1])*.32,0];
        const hem=(h,sign)=>[h[0]+out[0]*sign,h[1]+out[1]*sign+.05,h[2]-.8];
        outlined([plus3(h0,[0,0,.12]),plus3(h1,[0,0,.12]),hem(h1,1),hem(h0,-1)],kit[2]);
      }else outlined([plus3(h0,[0,0,.1]),plus3(h1,[0,0,.1]),plus3(h1,[0,0,-.42]),mid3(plus3(h0,[0,0,-.3]),plus3(h1,[0,0,-.3]),.5),plus3(h0,[0,0,-.42])],kit[2]);
      const narrow=woman?.82:.9;
      const outline=[torsoAt(0,1.12,-1),torsoAt(-.04,.42,-1),torsoAt(-.04,.42,1),torsoAt(0,1.12,1),torsoAt(.3,1.02,1),torsoAt(.66,narrow,1),
        plus3(h1,[0,0,-.04]),plus3(h0,[0,0,-.04]),torsoAt(.66,narrow,-1),torsoAt(.3,1.02,-1)];
      const ps=outline.map(point),top=point(neck),bottom=point(mid3(h0,h1,.5));
      const cloth=g.createLinearGradient(ps[0][0],top[1],ps[3][0],bottom[1]);
      cloth.addColorStop(0,tint(kit[0],.12));cloth.addColorStop(.55,kit[0]);cloth.addColorStop(1,kit[1]);
      g.beginPath();ps.forEach(([sx,sy],i)=>i?g.lineTo(sx,sy):g.moveTo(sx,sy));g.closePath();
      g.fillStyle=cloth;g.fill();g.lineWidth=inkWidth;g.strokeStyle=ink;g.lineJoin='round';g.stroke();
      // A side panel in the team's second colour and the collar.
      line(g,point(torsoAt(.32,.98,1)),point(torsoAt(.95,.86,1)),tint(kit[1],-.05),Math.max(1,k*.07));
      line(g,point(torsoAt(.32,.98,-1)),point(torsoAt(.95,.86,-1)),tint(kit[1],-.05),Math.max(1,k*.07));
      const c0=point(torsoAt(-.03,.42,-1)),c1=point(torsoAt(-.03,.42,1)),cv=point(torsoAt(.13,0,1));
      g.beginPath();g.moveTo(c0[0],c0[1]);g.lineTo(cv[0],cv[1]);g.lineTo(c1[0],c1[1]);g.strokeStyle=kit[2];g.lineWidth=Math.max(1,k*.06);g.stroke();
    }
    // Head: neck, a shaded head, a face that shows which way it looks, and a domed cap (men) or a visor (women).
    const headC=pose.head,[lu,lv,lz]=pose.look,flat=Math.hypot(lu,lv)||1;
    const headAt=(along,acr,up)=>[headC[0]+lu/flat*along+lv/flat*acr,headC[1]+lv/flat*along-lu/flat*acr,headC[2]+up];
    const brimAt=(along,acr,up)=>point(headAt(along,acr,.16+up));
    function drawHead(){
      capsule(plus3(neck,[0,0,-.05]),plus3(headC,[0,0,-.22]),.2,.19,skinShade,.12);
      const head=point(headC),tilt=lz*.14;
      const brim=[brimAt(.05,-.27,0),brimAt(.47,-.19,tilt),brimAt(.56,0,tilt),brimAt(.47,.19,tilt),brimAt(.05,.27,0)];
      const away=brimAt(.4,0,tilt)[2]<head[2];
      // Seen from in front the face is toward the camera: depth of a point ahead of the face vs the head.
      const faceOut=far(headAt(.3,0,0))<far(headC);
      const hairAt=brimAt(-.15,0,-.24);
      const swingTail=Math.sin(clock*9)*Math.min(1,(p.anim?.speed??0)/8)*.12;
      const tail=[brimAt(-.4,swingTail,-.3),brimAt(-.52,swingTail*1.6,-.62)];
      const drawHair=()=>{
        ellipse(g,hairAt[0],hairAt[1],.23*k,.27*k,hair);
        if(woman){line(g,hairAt,tail[0],hair,.2*k);ellipse(g,tail[0][0],tail[0][1],.13*k,.2*k,hair);ellipse(g,tail[1][0],tail[1][1],.09*k,.17*k,hair);
          ellipse(g,tail[0][0],tail[0][1],.05*k,.06*k,kit[1]);}
      };
      if(away)shape(g,brim,tint(kit[woman?1:0],-.08));
      if(!away)drawHair();
      // Ears on either side, then the head with a soft shade away from the light.
      for(const s of [-1,1]){const e=point(headAt(-.02,s*.27,-.05));ellipse(g,e[0],e[1],.07*k,.1*k,skinShade);}
      const shade=g.createRadialGradient(head[0]-k*.1,head[1]-k*.12,k*.05,head[0],head[1],k*.38);
      shade.addColorStop(0,tint(skin,.1));shade.addColorStop(.7,skin);shade.addColorStop(1,skinShade);
      g.beginPath();g.ellipse(head[0],head[1],.28*k,.34*k,0,0,Math.PI*2);g.fillStyle=shade;g.fill();g.lineWidth=inkWidth;g.strokeStyle=ink;g.stroke();
      if(away)drawHair();
      if(faceOut&&k>14){
        // Eyes, the brows' shadow under the brim and a nose, only where they face the camera.
        for(const s of [-1,1]){const e=point(headAt(.25,s*.1,-.02));ellipse(g,e[0],e[1],.032*k,.038*k,'#1d1714');}
        const n=point(headAt(.3,0,-.12));ellipse(g,n[0],n[1],.035*k,.03*k,skinShade);
        const m=point(headAt(.26,0,-.22));line(g,[m[0]-k*.05,m[1]],[m[0]+k*.05,m[1]],tint(skinShade,-.15),Math.max(.8,k*.025));
      }
      const crown=brimAt(-.04,0,.03);
      if(woman){
        ellipse(g,crown[0],crown[1],.3*k,.17*k,hair);
        line(g,brimAt(.02,-.28,0),brimAt(.02,.28,0),kit[1],.1*k);
      }else{
        // A domed cap: the crown, a lighter top and the button.
        g.beginPath();g.ellipse(crown[0],crown[1]-k*.03,.32*k,.2*k,0,0,Math.PI*2);g.fillStyle=kit[2];g.fill();g.lineWidth=inkWidth;g.strokeStyle=ink;g.stroke();
        ellipse(g,crown[0]-k*.07,crown[1]-k*.08,.15*k,.07*k,tint(kit[2],.18));
        ellipse(g,crown[0],crown[1]-k*.18,.035*k,.03*k,tint(kit[2],.3));
      }
      if(!away){shape(g,brim,woman?kit[1]:tint(kit[0],-.05));g.beginPath();brim.forEach(([sx,sy],i)=>i?g.lineTo(sx,sy):g.moveTo(sx,sy));g.lineWidth=inkWidth;g.strokeStyle=ink;g.stroke();}
    }
    // Back to front: the legs, the arms behind the body (with the paddle), the torso and head, the arms in front.
    const body=far(mid3(neck,mid3(h0,h1,.5),.5));
    const legs=pose.legs.map(leg=>({d:far(mid3(leg[0],leg[2],.5)),draw:()=>drawLeg(leg)})).sort((a,c)=>c.d-a.d);
    for(const l of legs)l.draw();
    const arms=pose.arms.map((arm,i)=>({d:Math.min(far(arm[1]),far(arm[2]),i===1?far(pose.paddle):Infinity),i,arm}));
    const behind=a=>a.d>body+.12;
    for(const a of arms)if(behind(a)){drawArm(a.arm,a.i===1);if(a.i===1)drawPaddle();}
    drawTorso();
    drawHead();
    for(const a of arms.filter(a=>!behind(a)).sort((a,c)=>c.d-a.d)){drawArm(a.arm,a.i===1);if(a.i===1)drawPaddle();}
  }
  // The crowd (drawing only): neighbors on benches beside the net posts and standing behind the far fence.
  // Heads follow the ball, and after a point they react from what the state says: they stand and cheer a
  // highlight, applaud a won point, groan when a long rally is lost, and "ooh" at a ball on the line.
  // Everything comes from state and state.clock, so replays and the frame tool draw them the same way.
  const fanShirts=['#d9644f','#3f7fb5','#f2c14e','#6c9a5b','#ece6d4','#8a5fa0','#2f4858','#f08a5d','#9cc3d8','#b5523b','#5f8f86'];
  const fanPants=['#2e3a4a','#c7b48f','#3d3d3d','#5a6b7d','#7b5e43'];
  const fanSkins=['#c99271','#8d5d42','#e3b896','#6f4a35','#b07a57'];
  const fanHair=['#2a1d18','#5a3a26','#b8925a','#d9d4c8','#1b1512','#7a4a2a'];
  const fans=(()=>{
    const list=[],seeded=i=>rand(i*7.31+2.9);
    const add=(x,y,face,seat,i)=>list.push({x,y,fx:Math.sin(face),fy:Math.cos(face),seat,seed:seeded(i),
      shirt:fanShirts[i%fanShirts.length],pants:fanPants[(i*3)%fanPants.length],skin:fanSkins[(i*2)%fanSkins.length],
      hair:fanHair[(i*5)%fanHair.length],hat:i%4===1?'cap':i%5===3?'sun':'',long:i%3===2,wide:.9+seeded(i+40)*.25});
    // Benches beside the net posts, facing the court; a row standing behind the far fence.
    [[-3.4,0],[-1.5,1],[2.3,2]].forEach(([y,i])=>add(14.7,y,-Math.PI/2,true,i));
    [[-2.6,3],[1.2,4],[3.1,5]].forEach(([y,i])=>add(-14.7,y,Math.PI/2,true,i));
    [[-11.2,6],[-6.4,7],[-1.8,8],[3.6,9],[8.7,10]].forEach(([x,i])=>add(x,31.3,Math.PI,false,i));
    return list;
  })();
  const benches=[[14.95,-4.6,3.4],[-14.95,-3.8,4.2]];
  // Screen boxes around the fans behind the far fence: the background leaves its fence out of them and the fence
  // is drawn there again over the fans, so they stand behind it.
  function fanBoxes(){
    if(cam.yaw||camName==='orbit')return [];
    return fans.filter(f=>!f.seat).map(f=>{
      const a=project(f.x-1.6,f.y,-.2),b=project(f.x+1.6,f.y,7.9);
      return [Math.floor(Math.min(a[0],b[0])),Math.floor(Math.min(a[1],b[1])),Math.ceil(Math.abs(b[0]-a[0]))+1,Math.ceil(Math.abs(a[1]-b[1]))+1];
    });
  }
  // What the crowd is doing: kind, seconds since it started, and how long it lasts.
  function crowdMood(state){
    const r=state.result,at=state.players[0]?.react?.at,since=at==null?9:state.clock-at;
    if((state.phase==='point'||state.phase==='done')&&r&&since>=0){
      const highlight=state.highlight,long=(state.lastRally??0)>=9,done=state.phase==='done';
      if(r.playerWon&&(highlight||done))return {kind:'cheer',since,span:done?6:3.4};
      if(highlight)return {kind:'clap',since,span:2.2};
      if(!r.playerWon&&long)return {kind:'groan',since,span:2.4};
      if(r.playerWon)return {kind:'clap',since,span:long?2.6:1.5,some:!long};
    }
    // Dives: everyone leans in with hands to their faces, then jumps up for a diving save by the near team.
    const saved=state.clock-(state.diveSavedAt??-9);
    if(state.phase==='rally'&&saved>=0&&saved<1.8)return state.diveSavedBy===0?{kind:'cheer',since:saved,span:1.8}:{kind:'clap',since:saved,span:1.5};
    // A tweener or flick: "ooh" as it is played, then a cheer (near team) or applause if it was clean.
    const tricked=state.clock-(state.trick?.at??-9);
    if(state.phase==='rally'&&tricked>=0&&tricked<1.6)
      return !state.trick.clean||tricked<.35?{kind:'ooh',since:tricked,span:1.6}:state.trick.by%2===0?{kind:'cheer',since:tricked-.35,span:1.25}:{kind:'clap',since:tricked-.35,span:1.25};
    const diving=state.clock-(state.diveAt??-9);
    if(state.phase==='rally'&&diving>=0&&diving<1.1)return {kind:'ooh',since:diving,span:1.1};
    const land=state.landing;
    if(state.phase==='rally'&&land?.close&&state.clock-land.at<1.2)return {kind:'ooh',since:state.clock-land.at,span:1.2};
    if(state.phase==='rally'&&(state.ball?.stroke??0)>=10)return {kind:'tense',since:9,span:99};
    return {kind:'idle',since:0,span:0};
  }
  // True while the crowd is still moving after a point, so the dialog keeps drawing.
  function crowdBusy(state){
    const mood=crowdMood(state);
    return mood.kind!=='idle'&&mood.kind!=='tense'&&mood.since<mood.span+.4;
  }
  function bench([x,y0,y1]){
    const s=Math.sign(x),plank=(u,z)=>[project(x-s*u,y0,z),project(x-s*u,y1,z)];
    const [a,b]=plank(-.45,1.45),[c,d]=plank(.45,1.45),[e,f]=plank(.45,1.25);
    for(const y of [y0+.4,y1-.4])for(const u of [-.35,.35])line(g,project(x-s*u,y,0),project(x-s*u,y,1.4),'#4b4136',Math.max(1,project(x,y,0)[2]*.1));
    shape(g,[c,d,f,e],'#6d5640');
    shape(g,[a,b,d,c],'#9a7a55');
    const [p,q]=plank(-.5,3.1),[m,n]=plank(-.5,2.6);
    for(const y of [y0+.4,y1-.4])line(g,project(x+s*.45,y,1.4),project(x+s*.5,y,3.1),'#4b4136',Math.max(1,project(x,y,0)[2]*.09));
    shape(g,[m,n,q,p],'#8a6c4a');
  }
  function fan(f,state,mood,watch){
    const clock=state.clock,t=clock+f.seed*40;
    // Each fan reacts a moment after the others, and in a "some" reaction only about half join in.
    const delay=f.seed*.32,local=mood.since-delay;
    const joins=mood.kind!=='idle'&&(!mood.some||f.seed<.55);
    const env=joins?mood.kind==='tense'?1:clamp(local/.18,0,1)*clamp((mood.span-local)/.45,0,1):0;
    const kind=env>0?mood.kind:'idle';
    // Local frame: u to the fan's right, v forward (toward the court), z up.
    const rx=f.fy,ry=-f.fx;
    const at=([u,v,z])=>project(f.x+u*rx+v*f.fx,f.y+u*ry+v*f.fy,z);
    const up=f.seat?(kind==='cheer'?env:0):1;
    const bob=kind==='cheer'?Math.abs(Math.sin(t*7.5))*.22*env:0;
    const lean=(kind==='tense'?.32:kind==='ooh'?.38*env:kind==='groan'?-.22*env:0)*(1-up*.6)+Math.sin(t*.6)*.04;
    const hipZ=1.55+(2.95-1.55)*up+bob,hipV=.45*up;
    const shoulderZ=hipZ+1.72*Math.cos(lean),shoulderV=hipV+1.72*Math.sin(lean);
    const headZ=shoulderZ+.62,headV=shoulderV+.1+lean*.25;
    const w=.7*f.wide,hipW=.47*f.wide;
    const kneeZ=1.6*(1-up)+1.5*up+bob*.6,kneeV=1.05*(1-up)+.55*up;
    const footV=1.15*(1-up)+.45*up;
    // Arms: hands rest on the knees (seated) or hang (standing), then blend toward the reaction.
    const rest=f.seat&&up<.5?side=>[side*.36,kneeV-.1,kneeZ+.18]:side=>[side*(w+.08),hipV+.1,hipZ-.3];
    let hand=rest;
    if(kind==='clap'){
      const open=Math.abs(Math.sin(t*9.5));
      hand=side=>[side*(.05+.16*open),shoulderV+.75,shoulderZ-.32+.04*side];
    }else if(kind==='cheer'){
      const wave=Math.sin(t*8+f.seed*5);
      hand=side=>[side*(w+.35)+wave*.18,shoulderV+.1,shoulderZ+1.75+bob*.3+(side>0?wave:-wave)*.12];
    }else if(kind==='groan')hand=side=>[side*.42,headV-.05,headZ+.32];
    else if(kind==='ooh')hand=side=>[side*.16,headV+.42,headZ-.22];
    else if(kind==='tense')hand=side=>[side*.14,shoulderV+.62,shoulderZ-.55];
    const handAt=side=>{
      const a=rest(side),b=hand(side),e=kind==='idle'?0:env;
      return [a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*e,a[2]+(b[2]-a[2])*e];
    };
    const ink='rgba(28,38,40,.6)';
    const [,,k]=at([0,0,0]);
    const strokes=[];
    const seg=(a,b,width,color)=>strokes.push([at(a),at(b),width*k,color]);
    // Legs and shoes.
    for(const side of [-1,1]){
      const hip=[side*hipW*.5,hipV,hipZ],knee=[side*.34,kneeV,kneeZ],foot=[side*.36,footV,.12];
      seg(hip,knee,.42,f.pants);seg(knee,foot,.33,f.long?f.pants:f.skin);
      seg(foot,[side*.37,footV+.28,.08],.2,'#e9e5da');
    }
    // Torso: a tapered shape from the hips to the shoulders.
    const torso=[[-hipW,hipV,hipZ],[hipW,hipV,hipZ],[w,shoulderV,shoulderZ],[-w,shoulderV,shoulderZ]].map(at);
    // Arms, the far one first.
    const arms=[-1,1].map(side=>{
      const s=[side*w*.92,shoulderV,shoulderZ-.12],h=handAt(side);
      const m=[(s[0]+h[0])/2+side*.22,(s[1]+h[1])/2-.05,(s[2]+h[2])/2-.12];
      return {s,m,h,d:depth(f.x+side*rx*.6,f.y+side*ry*.6)};
    });
    const sleeve=tint(f.shirt,-.08);
    const drawStrokes=(list,pass)=>{
      g.lineCap='round';
      for(const [a,b,width,color] of list){
        g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);
        g.strokeStyle=pass?color:ink;g.lineWidth=pass?width:width+Math.max(1,k*.08);g.stroke();
      }
    };
    const armStrokes=a=>[[at(a.s),at(a.m),.3*k,sleeve],[at(a.m),at(a.h),.23*k,f.skin]];
    const [back,front]=arms[0].d>arms[1].d?[arms[0],arms[1]]:[arms[1],arms[0]];
    // Shadow under the fan.
    const [sx,sy]=at([0,.5,0]);
    ellipse(g,sx+k*.25,sy+k*.06,k*.95,k*.2,'#12363e33',-.1);
    drawStrokes(strokes,0);drawStrokes(strokes,1);
    drawStrokes(armStrokes(back),0);drawStrokes(armStrokes(back),1);
    g.lineJoin='round';
    shape(g,torso,f.shirt);
    g.strokeStyle=ink;g.lineWidth=Math.max(.8,k*.06);g.stroke();
    // Head: turned toward what they are watching (clamped to what a neck allows).
    const [hx0,hy0,hk]=at([0,headV,headZ]);
    const gx=watch[0]-f.x,gy=watch[1]-f.y;
    const along=gx*f.fx+gy*f.fy,across=gx*rx+gy*ry;
    const turn=clamp(Math.atan2(across,Math.max(.1,along)),-1.25,1.25)+Math.sin(t*.37)*.08;
    const look=[Math.sin(turn),Math.cos(turn)];
    const r=.38*hk;
    ellipse(g,hx0,hy0,r,r*1.1,f.skin);
    g.strokeStyle=ink;g.lineWidth=Math.max(.7,hk*.05);g.beginPath();g.ellipse(hx0,hy0,r,r*1.1,0,0,Math.PI*2);g.stroke();
    // Hair on the back and top of the head: offset away from where the face points.
    const behind=at([-look[0]*.16,headV-look[1]*.16,headZ+.1]);
    g.save();g.beginPath();g.ellipse(hx0,hy0,r,r*1.1,0,0,Math.PI*2);g.clip();
    ellipse(g,behind[0],behind[1],r*1.02,r*1.0,f.hair);
    g.restore();
    if(f.long)ellipse(g,behind[0],behind[1]+r*.75,r*.55,r*.6,f.hair);
    if(f.hat==='cap'){
      const brim=at([look[0]*.28,headV+look[1]*.28,headZ+.2]);
      ellipse(g,hx0,hy0-r*.45,r*1.02,r*.62,f.pants);
      ellipse(g,brim[0],brim[1]-r*.2,r*.62,r*.22,tint(f.pants,-.2));
    }else if(f.hat==='sun'){
      ellipse(g,hx0,hy0-r*.55,r*1.55,r*.42,'#e7d7a6');
      ellipse(g,hx0,hy0-r*.8,r*.82,r*.5,'#d8c48c');
    }
    drawStrokes(armStrokes(front),0);drawStrokes(armStrokes(front),1);
  }
  // The fans behind the far fence (painted first, then the fence over them) and the benches and seated fans for the depth sort.
  function crowd(state){
    const b=state.ball,mood=crowdMood(state);
    const watch=b&&(state.phase==='rally'||state.phase==='point')?[b.x,b.y]:[state.players[0].x*.5,state.players[0].y*.5];
    const items=[],far=[];
    for(const f of fans){
      if(cam.yaw&&(!f.seat||depth(f.x,f.y)<26))continue;
      if(f.seat)items.push({d:depth(f.x,f.y),draw:()=>fan(f,state,mood,watch)});
      else far.push(()=>fan(f,state,mood,watch));
    }
    for(const bn of benches){
      if(cam.yaw&&depth(bn[0],0)<26)continue;
      items.push({d:Math.max(depth(bn[0],bn[1]),depth(bn[0],bn[2]))+.2,draw:()=>bench(bn)});
    }
    return {items,far};
  }
  function ball(b){
    if(!b)return;
    // The trail shows the spin: warm for topspin, cool for slice, pale yellow for flat shots.
    const spin=b.spin||0,tint=spin>.15?'255,178,96':spin<-.15?'140,206,255':'244,239,161';
    // A heavy ball (a perfect shot) leaves a wider, brighter trail; a sitter floats with a gold one.
    const heavy=b.heavy?1+.6*b.heavy:1,trail=b.sitter?'255,226,110':tint;
    for(const [i,t] of b.trail.entries()){
      const [x,y,k]=project(t.x,t.y,t.z);
      ellipse(g,x,y,.096*k*heavy,.096*k*heavy,'rgba('+trail+','+Math.min(.7,(i+1)*(Math.abs(spin)>.15||b.sitter?.055:.041)*(b.heavy?1.5:1))+')');
    }
    const [x,y,k]=project(b.x,b.y,b.z);
    // The ball squashes for an instant on the court and on the paddle.
    const clock=lastState?.clock??0,flat=Math.max(clock-(b.bounceAt??-9)<.05?1:0,clock-(b.hitAt??-9)<.035?.7:0);
    ellipse(g,x,y,k*.133*(1+.28*flat),k*.133*(1-.3*flat),'#e6e673');
    ellipse(g,x-k*.033,y-k*.045,k*.054,k*.054,'#fff8c8');
    // Holes turn over the top of the ball (forward for topspin, backward for slice).
    const turn=b.rot||0;
    for(const [phase,dx] of [[0,.036],[2.1,-.047],[4.2,.061]]){
      const a=turn+phase,front=Math.cos(a);
      if(front<-.2)continue;
      ellipse(g,x+dx*k,y+Math.sin(a)*.07*k,Math.max(.5,k*.017),Math.max(.5,k*.017*(.4+.6*front)),'#7b852c');
    }
  }
  let displayedWidth=900;
  const resizeCourt=new ResizeObserver(([entry])=>{
    displayedWidth=entry.contentRect.width;
    if(lastState)draw(lastState,{...lastView,snap:true});
  });
  resizeCourt.observe(canvas);
  let lastState=null,lastView={};
  // view: {camera, shake:[x,y], replay:{label}}. The camera's follow pans toward the near player and ball.
  // The 3D scenery for the current camera (pickleballScenery), or null to keep the painted stand-in.
  let sceneryFailed=false;
  // How free the scenery is to refresh now (scenery.due): freely between points, now and then during a rally while
  // the ball travels away from the person, never while it is coming at them.
  const sceneryCalm=state=>!state||state.phase!=='rally'?true:state.ball?.hitter===0?false:'never';
  function sceneryView(now,calm=true){
    if(!scenery||sceneryFailed)return null;
    try{return scenery.view(camName,cam,W+2*margin,now,calm);}
    catch(error){console.warn('Court scenery unavailable',error);sceneryFailed=true;backgrounds.clear();return null;}
  }
  const diveFx={trail:new Map(),skids:[],clock:-1},trickTrail=new Map(),paddleHist=new Map();
  let orbitBg=null;
  // Bullet time: a camera that circles a player frozen at a trick shot or a diving save, from behind them round
  // toward the sideline they are nearer, pushing in as it goes. o: {by, u (0 to 1), low (a dive: aim lower)}.
  // It never stands where any corner of the court would be behind it, so the court always draws whole.
  function orbitCamera(state,o){
    const p=state.players[o.by],team=p.team??o.by%2,back=team===0?-1:1,turn=Math.sign(p.x)||(team===0?1:-1);
    const e=clamp(o.u,0,1),ease=e*e*(3-2*e),theta=(-.3+1.6*ease)*turn;
    const dir=[Math.sin(theta),back*Math.cos(theta)],h=6.8-2.6*ease,fz=o.low?1.4:2.9;
    const corners=[[-10.7,-22.7],[10.7,-22.7],[-10.7,22.7],[10.7,22.7]];
    let R=17-4.5*ease,cx=0,cy=0;
    for(let i=0;i<80;i++){
      cx=p.x+dir[0]*R;cy=p.y+dir[1]*R;
      if(corners.every(([x,y])=>(cx-x)*dir[0]+(cy-y)*dir[1]>1.5))break;
      R+=.5;
    }
    const dist=Math.hypot(p.x-cx,p.y-cy);
    return {x:cx,y:cy,z:h,yaw:Math.atan2(p.x-cx,p.y-cy),pitch:Math.atan2(h-fz,dist),focal:600+220*ease,follow:0};
  }
  const trickKind=k=>k==='tweener'||k==='flick';
  function draw(state,view={}){
    lastState=state;lastView=view;
    const orbit=view.orbit&&state.players[view.orbit.by]?view.orbit:null;
    useCamera(orbit?orbitCamera(state,orbit):view.camera??'classic');
    const scale=Math.min(2,Math.max(1,Math.round(displayedWidth/900*(window.devicePixelRatio||1)*4)/4));
    if(pixelRatio!==scale){
      pixelRatio=scale;backgrounds.clear();
      canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
    }
    if(orbit){
      // The orbit moves every frame: repaint its background (the painted stand-in, since the 3D scenery is
      // rendered only from the game cameras).
      if(!orbitBg||orbitBg.height!==canvas.height){orbitBg=document.createElement('canvas');orbitBg.width=Math.round((W+2*margin)*scale);orbitBg.height=canvas.height;}
      orbitBg.getContext('2d').setTransform(1,0,0,1,0,0);orbitBg.getContext('2d').clearRect(0,0,orbitBg.width,orbitBg.height);
      hx=W/2+margin;drawBackground(orbitBg);bg=orbitBg;
    }else bg=backgrounds.get(camName);
    if(!bg){
      bg=document.createElement('canvas');bg.width=Math.round((W+2*margin)*scale);bg.height=canvas.height;
      hx=W/2+margin;drawBackground(bg);backgrounds.set(camName,bg);
    }
    const b=state.ball,nearPlayer=state.players[0],serverPlayer=state.serverPlayer??state.server;
    hx=W/2;
    const goal=cam.follow?clamp((project(nearPlayer.x*.65+(b&&state.phase==='rally'?b.x*.35:0),nearPlayer.y)[0]-W/2)*cam.follow,-margin,margin):0;
    pan=view.snap?goal:pan+(goal-pan)*.08;
    hx=W/2-pan;
    const [shakeX,shakeY]=view.shake??[0,0];
    // A slow-motion zoom toward the action (a dive, a tweener or a flick): the whole court scales about that point.
    let zk=1,zx=0,zy=0;
    if(!orbit&&view.zoom&&view.zoom.k>1.002){
      const [fx,fy]=project(...view.zoom.at);
      zk=view.zoom.k;zx=clamp(fx,60,W-60)*(1-zk);zy=clamp(fy,60,H-60)*(1-zk);
    }
    g.setTransform(scale*zk,0,0,scale*zk,(shakeX+zx)*scale,(shakeY+zy)*scale);
    const far=orbit?null:sceneryView(view.now,view.replay?'never':sceneryCalm(state));
    if(far){
      g.fillStyle='#8caa72';g.fillRect(-margin,0,W+2*margin,H);
      const {image}=far,k=far.scale,x=W/2-pan-image.width*k/2,y=hy-image.height*k/2;
      g.drawImage(image,x,y,image.width*k,image.height*k);
      // The court canvas is dimmed at night as a whole (WorldEnv3D.attach); the 3D view already is, so lift it back.
      const lift=1/WorldEnv3D.canvasBrightness()-1;
      if(lift>.02){
        g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,lift);
        g.drawImage(image,x,y,image.width*k,image.height*k);g.restore();
      }
      // After dark the court lights wash the paving around this court, fading toward the fence.
      const night=WorldEnv.get().night;
      if(night>.05){
        const [cx,cy]=project(0,0),reach=Math.abs(project(0,-22)[1]-project(0,22)[1])*1.25;
        const glow=g.createRadialGradient(cx,cy,reach*.2,cx,cy,reach);
        glow.addColorStop(0,'rgba(150,154,146,'+(.85*night).toFixed(3)+')');glow.addColorStop(1,'rgba(150,154,146,0)');
        g.save();g.beginPath();
        [project(pad[0],pad[1]),project(pad[2],pad[1]),project(pad[2],pad[3]),project(pad[0],pad[3])].forEach(([px,py],i)=>i?g.lineTo(px,py):g.moveTo(px,py));
        g.closePath();g.clip();g.fillStyle=glow;g.fillRect(-margin,0,W+2*margin,H);g.restore();
      }
    }
    g.drawImage(bg,-margin-pan,0,W+2*margin,H);
    // Dives leave afterimages in the air and scuff marks on the court (drawing only; a replay rewinds the clock,
    // which clears them).
    if(state.clock<diveFx.clock-.01){diveFx.trail.clear();diveFx.skids.length=0;}
    diveFx.clock=state.clock;
    state.players.forEach((p,i)=>{
      const trail=diveFx.trail.get(i)||[];
      if(p.dive){
        trail.push({t:state.clock,x:p.x,y:p.y,age:p.dive.age});
        while(trail.length&&trail[0].t<state.clock-.3)trail.shift();
        if(!p.dive.erne&&p.dive.age>=.42){
          let skid=diveFx.skids.find(m=>m.player===i&&m.live);
          if(!skid){skid={player:i,live:true,dx:p.dive.x,dy:p.dive.y,a:[p.x+p.dive.x*.3,p.y+p.dive.y*.3]};diveFx.skids.push(skid);}
          skid.b=[p.x+p.dive.x*1.7,p.y+p.dive.y*1.7];skid.end=state.clock;
        }
      }else{trail.length=0;for(const m of diveFx.skids)if(m.player===i)m.live=false;}
      diveFx.trail.set(i,trail);
    });
    diveFx.skids=diveFx.skids.filter(m=>state.clock-m.end<3.6);
    for(const m of diveFx.skids){
      const fade=1-clamp((state.clock-m.end-.6)/3,0,1);
      for(const [sd,w] of [[-1,.2],[0,.3],[1,.2]]){
        const ox=-m.dy*.32*sd,oy=m.dx*.32*sd,a=project(m.a[0]+ox,m.a[1]+oy,.02),e=project(m.b[0]+ox,m.b[1]+oy,.02);
        line(g,a,e,'rgba(232,226,204,'+(.5*fade).toFixed(3)+')',Math.max(1,a[2]*w));
      }
    }
    const fansNow=orbit?{far:[],items:[]}:crowd(state);
    if(fansNow.far.length){
      for(const drawFan of fansNow.far)drawFan();
      g.save();g.beginPath();
      for(const [x,y,w,h] of fanBoxes())g.rect(x,y,w,h);
      g.clip();fence(g,...farFence);g.restore();
    }
    if(state.target){
      const [x,y,k]=project(...state.target);
      ellipse(g,x,y,k*.56,k*.22,'#f3e88666');
      g.strokeStyle='#fff0a0';g.lineWidth=2;
      g.beginPath();g.ellipse(x,y,k*.57,k*.23,0,0,Math.PI*2);g.stroke();
    }
    if(b&&(state.phase==='rally'||state.phase==='point'||state.phase==='done')){
      const [x,y,k]=project(b.x+.14,b.y+.2,0);
      ellipse(g,x,y,.19*k,.052*k,'#132d3b5e');
      const read=state.read?.ball===b?state.read:null;
      if(state.phase==='rally'&&b.hitter===1&&b.bounces===0&&!view.replay&&read?.land){
        // Where the incoming ball will bounce: the ring fills as the bounce nears, and turns red when it is going out.
        const [bx,by,br]=project(...read.land),left=Math.max(0,read.landAt-state.clock);
        const fill=clamp(1-left/Math.max(.3,read.landAt-read.start),0,1),rgb=read.out?'255,150,128':'243,239,188';
        const rx=Math.max(6,br*.62),ry=Math.max(3,br*.22);
        g.fillStyle='rgba('+rgb+','+(.1+.3*fill)+')';
        g.beginPath();g.ellipse(bx,by,rx*(.35+.65*fill),ry*(.35+.65*fill),0,0,Math.PI*2);g.fill();
        g.strokeStyle='rgba('+rgb+',.9)';g.lineWidth=2;
        g.beginPath();g.ellipse(bx,by,rx,ry,0,0,Math.PI*2);g.stroke();
      }
    }
    landingMark(state);
    if(state.zone&&!view.replay){
      const p=nearPlayer,[x,y,k]=project(p.x,p.y,0),pulse=.75+.25*Math.sin(state.clock*6);
      const glow=g.createRadialGradient(x,y,0,x,y,k*1.6);
      glow.addColorStop(0,'rgba(255,214,110,'+(.42*pulse)+')');glow.addColorStop(1,'rgba(255,214,110,0)');
      g.fillStyle=glow;g.beginPath();g.ellipse(x,y,k*1.6,k*.55,0,0,Math.PI*2);g.fill();
    }
    const prepFor=(p,player,side)=>{
      if(state.phase==='ready'&&serverPlayer===player){
        // The serve: a pre-serve routine, the backswing growing with the charge, then the swing through.
        const swing=state.serveSwing,meter=state.serveMeter;
        const load=swing?swing.load:player===0?(meter?.3+.7*clamp(meter.fill/1.12,0,1):.15):.15+.6*clamp((state.after-.7)/.55,0,1);
        return {kind:'serve',contact:[p.x,p.y+side*.38,2.15],load,secondsLeft:swing?Math.max(0,swing.at-state.clock):undefined};
      }
      if(player===0)return state.preparePose;
      // The AI players wind up as the ball they will take comes toward them.
      const team=p.team??player%2,s=team?1:-1;
      if(state.phase!=='rally'||!b||b.hitter===team||b.stroke<2&&!b.bounces||(b.owner??player)!==player)return null;
      const distance=Math.hypot(b.x-p.x,b.y-p.y);
      if(distance>11||s*b.y<=0)return null;
      const kind=s*b.y<8.5?'dink':b.bounces?'drive':'volley';
      return {kind,backhand:(b.x-p.x)*s>0,contact:[b.x,b.y,b.z],load:Math.max(0,1-distance/11)};
    };
    // Paint far to near: the players, the ball and the net, ordered by distance from the camera.
    const items=[
      ...state.players.map((p,i)=>{const team=p.team??i%2;
        return {d:depth(p.x,p.y),draw:()=>athlete(p,team===0,state.clock,prepFor(p,i,team===0?1:-1))};}),
      {d:depth(0,0)+(cam.yaw?0:.01),draw:net},
      ...fansNow.items
    ];
    // Afterimages of a flying dive: fading copies where the body was a moment ago.
    state.players.forEach((p,i)=>{
      if(!p.dive||p.dive.age>(p.dive.erne?.6:.47))return;
      const team=p.team??i%2,trail=diveFx.trail.get(i)||[];
      for(const [lag,alpha] of [[.05,.3],[.1,.19],[.15,.1]]){
        const h=trail.find(e=>e.t>=state.clock-lag-.008);
        if(!h||h.t>state.clock-lag+.02)continue;
        const ghost={...p,x:h.x,y:h.y,dive:{...p.dive,age:h.age}};
        items.push({d:depth(h.x,h.y)+.002,draw:()=>{g.save();g.globalAlpha=alpha;athlete(ghost,team===0,h.t,null,true);g.restore();}});
      }
    });
    // A tweener or flick: afterimages of the body through the run and the swing.
    if(!view.replay&&!orbit)state.players.forEach((p,i)=>{
      const trail=trickTrail.get(i)||[],stroke=p.strokePose;
      const active=state.clock<(p.chaseUntil??-9)||trickKind(stroke?.kind)&&state.clock-stroke.at<.3;
      if(!active||state.clock<(trail.at(-1)?.t??-9)){trail.length=0;}
      if(active&&!(trail.at(-1)?.t===state.clock))trail.push({t:state.clock,x:p.x,y:p.y});
      while(trail.length&&trail[0].t<state.clock-.25)trail.shift();
      trickTrail.set(i,trail);
    });
    state.players.forEach((p,i)=>{
      const stroke=p.strokePose,since=stroke?state.clock-stroke.at:9;
      if(!trickKind(stroke?.kind)||since<-.01||since>.3)return;
      const team=p.team??i%2,trail=trickTrail.get(i)||[];
      for(const [lag,alpha] of [[.06,.28],[.12,.17],[.18,.09]]){
        const h=trail.find(e=>e.t>=state.clock-lag-.01);
        if(!h||h.t>state.clock-lag+.02)continue;
        items.push({d:depth(h.x,h.y)+.002,draw:()=>{g.save();g.globalAlpha=alpha;athlete({...p,x:h.x,y:h.y},team===0,h.t,null,true);g.restore();}});
      }
    });
    if(b)items.push({d:depth(b.x,b.y)-.3,draw:()=>ball(b)});
    if(state.phase==='ready'){
      const p=state.players[serverPlayer],f=state.server===0?1:-1,swing=state.serveSwing;
      const charging=swing||(serverPlayer===0?state.serveMeter:state.after>.7);
      // In the free hand, bounced on the court while the server gets ready, then dropped into the swing.
      const hand=[p.x-f*.42,p.y+f*1.08],held=2.52;
      let at=[...hand,held];
      if(swing){
        const t=clamp((state.clock-swing.start)/(swing.at-swing.start),0,1);
        at=[hand[0]+(p.x-hand[0])*t,hand[1]+(p.y+f*.38-hand[1])*t,held-(held-2.15)*t*t];
      }else if(!charging){
        const u=(state.clock%1.25)/1.25,w=u/.5;
        if(u<.5)at[2]=.14+(held-.14)*(2*w-1)**2;
      }
      items.push({d:depth(p.x,p.y)-.5,draw:()=>ball({x:at[0],y:at[1],z:at[2],trail:[]})});
    }
    // The orbit camera stands on the court: leave out anything beside or behind it.
    (orbit?items.filter(item=>item.d>1.2):items).sort((a,c)=>c.d-a.d).forEach(item=>item.draw());
    trickFx(state,Boolean(view.replay),Boolean(orbit));
    if(orbit){
      g.setTransform(scale,0,0,scale,0,0);
      animeFx(state,true,1,0,0);
      // Letterbox, a vignette, and a white flash at the cut in and out.
      const vignette=g.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.62);
      vignette.addColorStop(0,'rgba(8,14,18,0)');vignette.addColorStop(1,'rgba(8,14,18,.55)');
      g.fillStyle=vignette;g.fillRect(0,0,W,H);
      const bar=H*.085*clamp(Math.min(orbit.u,1-orbit.u)/.08,0,1);
      g.fillStyle='#05090b';g.fillRect(0,0,W,bar);g.fillRect(0,H-bar,W,bar);
      const flash=Math.max(1-orbit.u/.07,1-(1-orbit.u)/.05,0);
      if(flash>0){g.fillStyle='rgba(255,252,236,'+(.55*flash).toFixed(3)+')';g.fillRect(0,0,W,H);}
      return;
    }
    if(!view.replay)for(const c of state.calls??[])callBubble(state,c);
    if(b&&state.phase==='rally'&&b.hitter===1&&!view.replay)shotName(state,b);
    g.setTransform(scale,0,0,scale,0,0);
    animeFx(state,false,zk,zx,zy);
    if(view.replay){replayBadge(view.replay);return;}
    for(const p of state.players)if(p.stamina<.97)staminaBar(p);
    if(state.momentum!==undefined&&(state.momentum>0||state.zone))momentumBar(state);
    const meter=state.meter,serving=state.phase==='ready'&&serverPlayer===0;
    if(state.feedback){
      g.font='700 17px system-ui';g.textAlign='center';g.textBaseline='middle';
      const width=g.measureText(state.feedback).width+33;
      g.fillStyle='#172e2de6';g.beginPath();g.roundRect((W-width)/2,25,width,33,16);g.fill();
      g.fillStyle='#f6f3db';g.fillText(state.feedback,W/2,42);
    }
    if(state.aiNote)aiNote(state);
    if(meter||serving)hud(state,meter,serving);
    if(view.paused)pausedBanner(view.paused);
  }
  // Anime-style action for a trick shot, a diving save and a dive in flight: focus lines rushing in from the edges
  // toward the player (redrawn at random each frame, so they flicker), and on the hit itself one inverted impact
  // frame. Screen space; zk, zx, zy are the slow-motion zoom, so the lines meet on the player as drawn.
  function animeFx(state,frozen,zk,zx,zy){
    const t=state.trick,age=t?state.clock-t.at:9;
    let who=null,power=0;
    if(t&&state.players[t.by]&&age>=0&&age<.6){who=state.players[t.by];power=frozen?1:1-age/.6;}
    for(const p of state.players)if(p.dive&&!p.dive.saved&&p.dive.age<(p.dive.erne?.55:.42)&&p.dive.age>.04&&power<.55){who=p;power=.55;}
    // Running down a lob for a trick, as the ball arrives: lighter lines that build up.
    const b=state.ball;
    if(b&&state.phase==='rally'&&power<.45)for(const p of state.players){
      if(state.clock>=(p.chaseUntil??-9)||!b.bounces||b.hitter===(p.team??p.index%2))continue;
      const d=Math.hypot(b.x-p.x,b.y-p.y),near=.45*clamp((4.5-d)/2.5,0,1);
      if(near>power){who=p;power=near;}
    }
    if(!who||power<=.02)return;
    const low=who.dive?1.3:2.4,[px,py]=project(who.x,who.y,low);
    const cx=clamp(px*zk+zx,40,W-40),cy=clamp(py*zk+zy,40,H-40);
    const outer=Math.hypot(W,H),lines=frozen?84:64;
    g.save();
    for(let i=0;i<lines;i++){
      const a=(i+Math.random()*.8)/lines*Math.PI*2,inner=H*(.2+Math.random()*.24)*(frozen?1.15:1),half=(.004+Math.random()*.011);
      const ca=Math.cos(a),sa=Math.sin(a);
      g.fillStyle=i%5===0?'rgba(20,28,34,'+(.35*power).toFixed(3)+')':'rgba(255,255,255,'+((.35+Math.random()*.4)*power).toFixed(3)+')';
      g.beginPath();g.moveTo(cx+ca*inner,cy+sa*inner);
      g.lineTo(cx+Math.cos(a-half)*outer,cy+Math.sin(a-half)*outer);g.lineTo(cx+Math.cos(a+half)*outer,cy+Math.sin(a+half)*outer);
      g.closePath();g.fill();
    }
    // The impact frame: colours inverted for an instant at the contact.
    if(!frozen&&age>=0&&age<.03&&t.clean){g.globalCompositeOperation='difference';g.fillStyle='#ffffff';g.fillRect(0,0,W,H);}
    g.restore();
  }
  // A tweener or flick: a gold flash and sparks at the contact, and the shot's name popping up over the player.
  function trickFx(state,replaying,frozen){
    const t=state.trick,p=t&&state.players[t.by];
    if(!p)return;
    const age=state.clock-t.at,stroke=p.strokePose;
    if(age<-.01||age>1.4)return;
    if(stroke&&Math.abs(stroke.at-t.at)<.01&&age<.42){
      const [x,y,k]=project(...stroke.contact),grow=.4+age*5,fade=(1-age/.42)*(frozen?.45:1);
      g.save();g.globalCompositeOperation='lighter';
      const glow=g.createRadialGradient(x,y,0,x,y,k*grow*.9);
      glow.addColorStop(0,'rgba(255,240,170,'+(.85*fade).toFixed(3)+')');glow.addColorStop(1,'rgba(255,190,70,0)');
      g.fillStyle=glow;g.beginPath();g.arc(x,y,k*grow*.9,0,Math.PI*2);g.fill();
      g.strokeStyle='rgba(255,236,160,'+(.9*fade).toFixed(3)+')';g.lineWidth=Math.max(1,k*.06*fade+.5);
      g.beginPath();g.ellipse(x,y,k*grow,k*grow*.55,0,0,Math.PI*2);g.stroke();
      for(let i=0;i<12;i++){
        const a=i/12*Math.PI*2+t.at*7,r0=k*(.3+age*3.2),r1=r0+k*(.35+(i%3)*.18)*fade;
        line(g,[x+Math.cos(a)*r0,y+Math.sin(a)*r0*.7],[x+Math.cos(a)*r1,y+Math.sin(a)*r1*.7],'rgba(255,226,120,'+fade.toFixed(3)+')',Math.max(1,k*.05));
      }
      g.restore();
    }
    if(replaying)return;
    const [x,y0,k]=project(p.x,p.y,7.4),team=p.team??t.by%2,y=Math.max(y0,frozen?H*.2:46);
    const pop=age<.12?1.7-.7*age/.12:1+.04*Math.sin(age*9)*Math.max(0,1-age),fade=clamp((1.4-age)/.3,0,1);
    const size=Math.round(clamp(k*(t.clean?.62:.44),16,t.clean?34:22)*pop);
    const label=({tweener:'Tweener',flick:'Squash flick',dive:'Diving save',erne:'Erne'}[t.kind]??'')+(t.clean?'!':'');
    g.save();g.globalAlpha=fade;g.translate(x,y-age*k*.5);g.rotate(-.07);
    g.font='900 italic '+size+'px system-ui';g.textAlign='center';g.textBaseline='middle';
    if(t.clean){
      // A manga burst behind the name: a spiky star, white with an ink outline, jittering a little.
      const tw=g.measureText(label.toUpperCase()).width,rx=tw*.66+size*.5,ry=size*1.15,spikes=18;
      g.beginPath();
      for(let i=0;i<spikes*2;i++){
        const a=i/(spikes*2)*Math.PI*2,r=i%2?.78:1.08+.12*Math.sin(i*7.3+t.at*13+Math.floor(age*14));
        const px=Math.cos(a)*rx*r,py=Math.sin(a)*ry*r;i?g.lineTo(px,py):g.moveTo(px,py);
      }
      g.closePath();g.fillStyle=team===0?'#fffdf0':'#fff1ea';g.fill();
      g.lineWidth=Math.max(2,size*.1);g.strokeStyle='#172225';g.stroke();
    }
    g.lineJoin='round';g.lineWidth=Math.max(3,size*.2);g.strokeStyle='#172225';g.strokeText(label.toUpperCase(),0,0);
    const fill=g.createLinearGradient(0,-size/2,0,size/2);
    if(team===0){fill.addColorStop(0,'#fff6c4');fill.addColorStop(1,'#ffbe3c');}else{fill.addColorStop(0,'#ffe2d6');fill.addColorStop(1,'#ff8a64');}
    g.fillStyle=t.clean?fill:'#e8eee4';g.fillText(label.toUpperCase(),0,0);
    g.restore();
  }
  // The opponent's thinking: a change of game plan, or a habit of yours it has noticed. Slides in under the top
  // edge for a few seconds.
  function aiNote(state){
    const age=state.clock-state.aiNote.at;
    if(age<0||age>4.2)return;
    const slide=Math.min(1,age/.25,(4.2-age)/.35);
    g.save();g.globalAlpha=clamp(slide,0,1);
    g.font='700 14px system-ui';g.textAlign='left';g.textBaseline='middle';
    const text=state.aiNote.text,w=g.measureText(text).width+46,x=(W-w)/2,y=70-12*(1-slide);
    g.fillStyle='#3a1f1ae6';g.beginPath();g.roundRect(x,y,w,28,14);g.fill();
    g.fillStyle='#ff9f7a';g.beginPath();g.arc(x+17,y+14,5,0,Math.PI*2);g.fill();
    g.fillStyle='#ffe9de';g.fillText(text,x+30,y+15);
    g.restore();
  }
  // A doubles call over a player's head: "Mine!", "Yours!", "Switch!". Your partner's are brighter.
  function callBubble(state,c){
    const age=state.clock-c.at,p=state.players[c.player];
    if(!p||age<0||age>.95)return;
    const [x,y,k]=project(p.x,p.y,6.6);
    const size=Math.round(clamp(k*.42,12,17));
    g.globalAlpha=Math.min(1,(.95-age)/.25,age/.06);
    g.font='800 '+size+'px system-ui';g.textAlign='center';g.textBaseline='middle';
    const w=g.measureText(c.text).width+size*1.1,h=size*1.6,lift=Math.min(1,age/.12)*size*.4;
    const partner=c.player===2,bubble=partner?'#f4f0c8':p.team===0?'#e8f2ea':'#f6dcd0';
    g.fillStyle=bubble;g.beginPath();g.roundRect(x-w/2,y-h-lift,w,h,h/2);g.fill();
    g.beginPath();g.moveTo(x-size*.3,y-lift-1);g.lineTo(x,y-lift+size*.45);g.lineTo(x+size*.3,y-lift-1);g.fill();
    g.fillStyle='#1d2f2c';g.fillText(c.text,x,y-h/2-lift);
    g.globalAlpha=1;
  }
  // The opponent's shot, named beside the ball for a moment after their hit.
  const shotNames={drive:'Topspin drive',slice:'Slice',dink:'Dink',lob:'Lob',smash:'Smash',serve:'Serve'};
  function shotName(state,b){
    const hitter=state.players[b.by??1],age=state.clock-(hitter.strokePose?.at??-9);
    if(age<0||age>.95)return;
    const read=state.read?.ball===b?state.read:null;
    let name=shotNames[b.kind]??'';
    if(b.kind==='dink'&&read?.land&&read.land[1]<-12)name='Drop shot';
    if(b.kind==='serve')name=b.spin>.2?'Flat serve':b.spin<-.2?'Spin serve':'Serve';
    // A hand battle at the net: quick hands, a shorter green window.
    if(b.battle)name=b.battle>1?'Counter · hands battle':'Speed-up · hands battle';
    // Pressure on the ball: a sitter to put away, or a heavy ball that only a perfect reply turns around.
    if(b.tactic==='angle')name='Sharp angle';
    const trickPose=hitter.strokePose?.kind;
    if(trickPose==='tweener'||trickPose==='flick')name=trickPose==='tweener'?'Tweener!':'Squash flick!';
    if(b.sitter)name='Sitter · put it away';
    else if(b.heavy&&name)name='Heavy '+name.charAt(0).toLowerCase()+name.slice(1);
    if(!name)return;
    const [x,y,k]=project(b.x,b.y,b.z);
    g.globalAlpha=Math.min(1,(.95-age)/.25);
    g.font='800 '+Math.round(clamp(k*.4,12,16))+'px system-ui';g.textAlign='center';g.textBaseline='middle';
    const w=g.measureText(name).width+16;
    g.fillStyle='#132a2bd0';g.beginPath();g.roundRect(x-w/2,y-k*.5-24,w,21,7);g.fill();
    g.fillStyle=b.sitter?'#ffe46e':b.heavy?'#ff9f7a':b.spin>.15?'#ffd2a2':b.spin<-.15?'#bfe4ff':'#f2f0d8';g.fillText(name,x,y-k*.5-13);
    g.globalAlpha=1;
  }
  function pausedBanner(hint){
    g.fillStyle='#0b1c1d8c';g.fillRect(0,0,W,H);
    g.textAlign='center';g.textBaseline='middle';
    g.font='800 30px system-ui';g.fillStyle='#f6f3db';g.fillText('Paused',W/2,H/2-12);
    g.font='600 15px system-ui';g.fillStyle='#cfe0d4';g.fillText(hint,W/2,H/2+20);
  }
  // Where the ball landed: a ring that pops outward, and an IN or OUT call when it was close to a line.
  function landingMark(state){
    const mark=state.landing;
    if(!mark)return;
    const age=state.clock-mark.at;
    if(age<0||age>1.15)return;
    const [x,y,k]=project(mark.x,mark.y,0);
    if(age<.5){
      const grow=.25+age*2.2,fade=1-age/.5;
      g.strokeStyle=(mark.in?'rgba(236,250,200,':'rgba(255,170,150,')+(.85*fade)+')';g.lineWidth=2.2*fade+.6;
      g.beginPath();g.ellipse(x,y,k*grow,k*grow*.36,0,0,Math.PI*2);g.stroke();
    }
    if(mark.close){
      const fade=Math.min(1,(1.15-age)/.3),rise=Math.min(1,age/.12);
      g.globalAlpha=fade;
      g.font='800 '+Math.round(clamp(k*.62,15,26))+'px system-ui';g.textAlign='center';g.textBaseline='middle';
      const label=mark.in?'IN':'OUT',w=g.measureText(label).width+18,ty=y-k*(1.05+rise*.25);
      g.fillStyle=mark.in?'#1d4b2ee8':'#5a2620e8';g.beginPath();g.roundRect(x-w/2,ty-14,w,28,9);g.fill();
      g.fillStyle=mark.in?'#d9ffb8':'#ffd4c8';g.fillText(label,x,ty+1);
      g.globalAlpha=1;
    }
  }
  // The line review: a ball-tracking graphic for a point decided by a bounce close to a line. It flies from an
  // overview of the shot down to the bounce, leaves the ball's mark beside the line and calls it IN or OUT.
  // r: {t: seconds in, path: [{t,x,y,z}] of the deciding shot, land: state.landing, radius, hint}.
  const reviewTimes={arrive:2.3,verdict:2.9,end:5.2};
  function review(r){
    const scale=Math.min(2,Math.max(1,Math.round(displayedWidth/900*(window.devicePixelRatio||1)*4)/4));
    if(pixelRatio!==scale){pixelRatio=scale;backgrounds.clear();canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);}
    g.setTransform(scale,0,0,scale,0,0);
    const {t,path,land,radius:rad}=r,side=land.side,ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
    const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    // The deciding line: its outward normal (from in toward out) and the way along it.
    const sx=Math.sign(land.x)||1;
    const n=land.line===0?[sx,0,0]:land.line===1?[0,side,0]:land.line===3?[0,-side,0]:[land.in?-sx:sx,0,0];
    // The close-up stands past the mark and looks back up the court, so the flight comes in from the distance.
    const along=n[0]?[0,side,0]:[-(Math.sign(land.x)||1),0,0];
    const mark=[land.x,land.y,0];
    // Camera: an overview from behind the hitter, then a swoop down beside the mark, looking along the line.
    const e=ease((t-1.2)/1.2);
    const eye0=[land.x*.25,-side*30,26],aim0=[land.x*.5,side*6,0];
    const eye1=add(add(add(mark,n,1.1),along,2.2),[0,0,1.35]),aim1=mark;
    const eye=add(eye0.map((v,i)=>v+(eye1[i]-v)*e),[0,0,1],Math.sin(Math.PI*e)*4),aim=aim0.map((v,i)=>v+(aim1[i]-v)*e);
    const F=620+(1050-620)*e*e;
    const f=norm(sub(aim,eye)),rt=norm(cross(f,[0,0,1])),up=cross(rt,f);
    const toCam=p=>{const d=sub(p,eye);return [dot(d,rt),dot(d,up),dot(d,f)];};
    const near=.05,screen=([x,y,z])=>[W/2+F*x/z,H/2-F*y/z];
    // Polygons are clipped to the near plane, since the camera ends up a foot above the court.
    function clipped(points){
      const cam=points.map(toCam),out=[];
      cam.forEach((a,i)=>{
        const b=cam[(i+1)%cam.length],ain=a[2]>=near,bin=b[2]>=near;
        if(ain)out.push(a);
        if(ain!==bin){const k=(near-a[2])/(b[2]-a[2]);out.push(a.map((v,j)=>v+(b[j]-v)*k));}
      });
      return out.map(screen);
    }
    function fill(points,color){
      const ps=clipped(points);if(ps.length<3)return;
      g.beginPath();ps.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=color;g.fill();
    }
    const rect=(x0,y0,x1,y1,z=0)=>[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];
    const sky=g.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#071520');sky.addColorStop(.55,'#0d2633');sky.addColorStop(1,'#10303a');
    g.fillStyle=sky;g.fillRect(0,0,W,H);
    fill(rect(-40,-60,40,60),'#173a35');
    fill(rect(-10,-22,10,22),'#2b6886');
    fill(rect(-10,-7,10,7),'#3b7c66');
    // A one-foot grid around the mark, for scale in the close-up.
    g.globalAlpha=.16*e;
    for(let k=-6;k<=6;k++){
      fill(rect(Math.round(land.x)+k-.01,land.y-6,Math.round(land.x)+k+.01,land.y+6),'#d8f0ff');
      fill(rect(land.x-6,Math.round(land.y)+k-.01,land.x+6,Math.round(land.y)+k+.01),'#d8f0ff');
    }
    g.globalAlpha=1;
    // Lines are two inches wide and belong to the area they bound: their outer edges are the limits.
    const w=1/6,white='#f4f6ef';
    for(const x of [-1,1])fill(rect(x*(10-w),-22,x*10,22),white);
    for(const y of [-1,1]){fill(rect(-10,y*(22-w),10,y*22),white);fill(rect(-10,y*(7-w),10,y*7),white);fill(rect(-w/2,y*7,w/2,y*22),white);}
    // The net, see-through.
    fill([[-11,0,0],[11,0,0],[11,0,2.95],[-11,0,2.95]],'#0a1a2259');
    fill([[-11,0,2.82],[11,0,2.82],[11,0,2.95],[-11,0,2.95]],'#e8ecdfcc');
    // The ball's flight: slowed to arrive at the mark at reviewTimes.arrive, then a little of its bounce.
    const t0=path[0].t,flight=Math.max(.2,land.at-t0),v=clamp((t-.35)/(reviewTimes.arrive-.35),0,1);
    const now=t<reviewTimes.arrive?t0+flight*(1-(1-v)**2):Math.min(path.at(-1).t,land.at+(t-reviewTimes.arrive)*.35);
    const at=time=>{
      let i=0;while(i<path.length-2&&path[i+1].t<time)i++;
      const a=path[i],b=path[i+1]??a,k=b.t>a.t?clamp((time-a.t)/(b.t-a.t),0,1):0;
      return [a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.z+(b.z-a.z)*k];
    };
    const trail=[];for(const p of path){if(p.t>=now)break;trail.push([p.x,p.y,p.z]);}
    trail.push(at(now));
    const segment=(a,b,color,width)=>{
      let A=toCam(a),B=toCam(b);
      if(A[2]<near&&B[2]<near)return;
      if(A[2]<near)A=A.map((v,j)=>v+(B[j]-v)*(near-A[2])/(B[2]-A[2]));
      if(B[2]<near)B=B.map((v,j)=>v+(A[j]-v)*(near-B[2])/(A[2]-B[2]));
      const [x0,y0]=screen(A),[x1,y1]=screen(B);
      g.strokeStyle=color;g.lineWidth=typeof width==='function'?width((A[2]+B[2])/2):width;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
    };
    g.lineCap='round';
    // A ribbon thinner than the ball, so it stays a line even where it passes close to the camera.
    const ribbon=(k,most)=>d=>clamp(F*rad*k/d,1.2,most);
    for(let i=1;i<trail.length;i++)segment([trail[i-1][0],trail[i-1][1],0],[trail[i][0],trail[i][1],0],'#02090d55',ribbon(.6,6));
    for(const [color,k,most] of [['#f2ff7a30',1.3,16],['#eef65ae6',.5,6]])
      for(let i=1;i<trail.length;i++)segment(trail[i-1],trail[i],color,ribbon(k,most));
    // The mark: exactly a ball's radius across the line's direction, longer along the skid.
    if(t>=reviewTimes.arrive-.05){
      const grow=ease((t-reviewTimes.arrive+.05)/.25),tan=[n[1],-n[0],0],ring=[];
      for(let a=0;a<24;a++){const q=a/24*Math.PI*2;ring.push(add(add(mark,n,rad*Math.cos(q)*grow),tan,rad*1.7*Math.sin(q)*grow));}
      fill(ring,'#1d2a12');
      const inner=ring.map(p=>add(mark,sub(p,mark),.86));
      fill(inner,'#e8f25ce6');
    }
    // The ball itself.
    if(t<reviewTimes.arrive+.6){
      const c=toCam(at(now));
      if(c[2]>near){
        const [x,y]=screen(c),size=Math.max(2,F*rad/c[2]);
        const ball=g.createRadialGradient(x-size*.35,y-size*.35,size*.1,x,y,size);
        ball.addColorStop(0,'#fbffd0');ball.addColorStop(1,'#c9d433');
        g.globalAlpha=t<reviewTimes.arrive?1:1-clamp((t-reviewTimes.arrive)/.6,0,1);
        g.fillStyle=ball;g.beginPath();g.arc(x,y,size,0,Math.PI*2);g.fill();g.globalAlpha=1;
      }
    }
    // Badge and the call.
    g.font='800 15px system-ui';g.textAlign='left';g.textBaseline='middle';
    const title='LINE REVIEW',tw=g.measureText(title).width+44;
    g.fillStyle='#14465fe8';g.beginPath();g.roundRect(16,16,tw,32,8);g.fill();
    g.strokeStyle='#bfe8ff';g.lineWidth=2;g.beginPath();g.arc(32,32,5,0,Math.PI*2);g.stroke();
    g.fillStyle='#e8f6ff';g.fillText(title,44,33);
    g.font='600 13px system-ui';g.textAlign='right';
    const hint=r.hint??'Press a shot to skip',hw=g.measureText(hint).width+20;
    g.fillStyle='#071520b8';g.beginPath();g.roundRect(W-8-hw,H-32,hw,26,7);g.fill();
    g.fillStyle='#e3eef2e0';g.fillText(hint,W-18,H-18);
    if(t>=reviewTimes.verdict){
      const pop=ease((t-reviewTimes.verdict)/.22),inches=Math.abs(land.margin)*12;
      // In: did any of the ball touch the two-inch line? Out: by how much it missed.
      const onLine=land.margin<=2*rad+w;
      const detail=land.in?(onLine?'Touched the line':'In by '+Math.max(.1,(land.margin-2*rad-w)*12).toFixed(1)+' in'):'Out by '+Math.max(.1,inches).toFixed(1)+' in';
      const cx=W/2,cy=H-78,bw=210,bh=74*pop;
      g.globalAlpha=pop;
      g.fillStyle=land.in?'#174c2ef0':'#5c2219f0';g.beginPath();g.roundRect(cx-bw/2,cy-bh/2,bw,bh,14);g.fill();
      g.textAlign='center';g.fillStyle=land.in?'#d6ffb6':'#ffd0c4';g.font='900 36px system-ui';g.fillText(land.in?'IN':'OUT',cx,cy-10);
      g.font='600 14px system-ui';g.fillStyle='#f3f6ecd8';g.fillText(detail,cx,cy+21);
      g.globalAlpha=1;
    }
    // Fade in from the court.
    if(t<.3){g.fillStyle='rgba(7,21,32,'+(1-t/.3).toFixed(3)+')';g.fillRect(0,0,W,H);}
  }
  function replayBadge(replay){
    g.font='800 15px system-ui';g.textAlign='left';g.textBaseline='middle';
    const text='REPLAY'+(replay.label?'  ·  '+replay.label:''),w=g.measureText(text).width+44;
    g.fillStyle='#8e2f2be8';g.beginPath();g.roundRect(16,16,w,32,8);g.fill();
    g.fillStyle='#ffffffd8';g.beginPath();g.arc(32,32,4.5,0,Math.PI*2);g.fill();
    g.fillStyle='#fff3ea';g.fillText(text,44,33);
    g.font='600 13px system-ui';g.textAlign='right';g.fillStyle='#f3f6e8d8';
    g.fillText(replay.hint??'Press a shot to skip',W-18,H-18);
  }
  // Momentum, top left: fills with perfect shots and won rallies; gold while in the zone.
  function momentumBar(state){
    const x=16,y=16,w=150;
    g.fillStyle='#142c2dd9';g.beginPath();g.roundRect(x,y,w+20,34,9);g.fill();
    g.font='800 10px system-ui';g.textAlign='left';g.textBaseline='middle';
    g.fillStyle=state.zone?'#ffe08a':'#a9c4b8';g.fillText(state.zone?'IN THE ZONE':'MOMENTUM',x+10,y+11);
    g.fillStyle='#34504d';g.beginPath();g.roundRect(x+10,y+19,w,7,3.5);g.fill();
    g.fillStyle=state.zone?'#ffd36e':'#9fd4a8';
    g.beginPath();g.roundRect(x+10,y+19,Math.max(4,w*state.momentum),7,3.5);g.fill();
  }
  // A small stamina bar at each tired player's feet: green, then amber, then red.
  function staminaBar(p){
    const [x,y,k]=project(p.x,p.y,0),width=Math.max(22,k*1.7),height=Math.max(3,k*.13);
    g.fillStyle='#0f2526b0';g.beginPath();g.roundRect(x-width/2-1.5,y+k*.42-1.5,width+3,height+3,3);g.fill();
    g.fillStyle=p.stamina>.6?'#a8dd7d':p.stamina>.3?'#f2c45a':'#e5745e';
    g.beginPath();g.roundRect(x-width/2,y+k*.42,Math.max(2,width*p.stamina),height,2);g.fill();
  }
  // Shot and serve meters ride beside the near player, where the eye already is.
  // The meter eases after the player instead of jumping with every step, so it stays easy to read.
  let hudAt=null,hudSide=1,hudBall=null;
  function hud(state,meter,serving){
    const p=state.players[0];
    if(serving){
      const [sx,sy]=project(p.x,p.y,6.5),width=244,height=52;
      const x=Math.round(clamp(sx-width/2,8,W-width-8)),y=Math.round(clamp(sy-height,8,H-height-8));
      const track=width-24,left=x+12;
      hudAt=null;
      g.fillStyle='#142c2def';g.beginPath();g.roundRect(x,y,width,height,10);g.fill();
      g.font='700 14px system-ui';g.textAlign='center';g.textBaseline='middle';
      const m=state.serveMeter,scale=v=>left+track*v/1.12;
      const label=m?m.grade:(serveLabel(state.shot)+' · hold to charge');
      g.fillStyle=m?.grade==='Perfect serve'?'#ffe28a':m?.grade==='Overcharged'?'#ffb4a2':'#f2f7e9';
      g.fillText(label,x+width/2,y+15);
      const zones=[[0,.1,'#4d6464'],[.1,.45,'#6f8781'],[.45,.7,'#8fbf7d'],[.7,.84,'#f4cf5a'],[.84,1,'#e59d5b'],[1,1.12,'#c9604f']];
      for(const [a,b,color] of zones){g.fillStyle=color;g.fillRect(scale(a),y+29,scale(b)-scale(a),12);}
      g.strokeStyle='#0e2223';g.lineWidth=1;g.strokeRect(left+.5,y+29.5,track-1,11);
      if(m){
        const at=scale(Math.min(m.fill,1.12));
        g.fillStyle='#ffffff40';g.fillRect(left,y+29,at-left,12);
        g.fillStyle='#fff';g.beginPath();g.roundRect(at-2.5,y+25,5,20,2.5);g.fill();
      }
      return;
    }
    shotMeter(state,meter,p);
  }
  // The shot meter: a slim vertical bar beside the player, on the side away from the ball, so it never
  // covers the incoming shot. The marker climbs toward the contact line; green is perfect, pale green good.
  // The gold notch is where to start holding for full power; the thin bar outside fills with power.
  const gradeWords={'Perfect timing':'PERFECT','Good timing':'GOOD','Early release':'EARLY','Late release':'LATE','Overheld':'LATE'};
  function shotMeter(state,meter,p){
    const [px,py,k]=project(p.x,p.y,0);
    if(state.ball!==hudBall){
      hudBall=state.ball;
      const contact=state.preparePose?.contact?.[0]??state.read?.land?.[0]??state.ball?.x??p.x;
      hudSide=contact>p.x?-1:1;
    }
    const height=Math.round(clamp(k*4.6,76,120)),width=12;
    const goal=[clamp(px+hudSide*(k*1.6+14)-width/2,10,W-width-26),clamp(py-k*.15-height,8,H-height-24)];
    if(!hudAt||Math.hypot(goal[0]-hudAt[0],goal[1]-hudAt[1])>140)hudAt=goal;
    else{hudAt[0]+=(goal[0]-hudAt[0])*.12;hudAt[1]+=(goal[1]-hudAt[1])*.12;}
    const x=Math.round(hudAt[0]),top=Math.round(hudAt[1]),bottom=top+height;
    const at=v=>bottom-height*clamp(v,0,1);
    const perfect=meter.grade==='Perfect timing'||meter.armed&&meter.perfect;
    g.globalAlpha=meter.ghost?.55:1;
    g.fillStyle='#0f2324d9';g.beginPath();g.roundRect(x-4,top-4,width+16,height+8,7);g.fill();
    g.fillStyle='#4f6866';g.beginPath();g.roundRect(x,top,width,height,5);g.fill();
    g.fillStyle='#7e9f78';g.fillRect(x,at(meter.center+meter.good),width,height*meter.good*2);
    g.fillStyle=perfect?'#d4ff9a':'#a8dd7d';g.fillRect(x,at(meter.center+meter.window),width,height*meter.window*2);
    g.fillStyle='#1f402f';g.fillRect(x,Math.round(at(meter.center))-.5,width,1);
    if(meter.pressBy>.01){
      const y=at(meter.pressBy);
      g.fillStyle='#f4cf5a';
      g.beginPath();g.moveTo(x-1,y);g.lineTo(x-6,y-4);g.lineTo(x-6,y+4);g.closePath();g.fill();
    }
    if(!meter.waiting||meter.marker>0){
      const y=at(meter.marker);
      g.fillStyle=perfect?'#fbffcc':'#fff';
      g.beginPath();g.roundRect(x-3,y-2,width+6,4,2);g.fill();
    }
    const power=meter.ghost?0:clamp(meter.power??0,0,1);
    g.fillStyle='#2c4442';g.fillRect(x+width+3,top,4,height);
    if(power>0){g.fillStyle=power>.92?'#ffd36e':'#e9f1c4';g.fillRect(x+width+3,at(power),4,height*power);}
    g.globalAlpha=1;
    const word=gradeWords[meter.grade];
    if(word){
      g.font='800 12px system-ui';g.textAlign='center';g.textBaseline='middle';
      const cx=x+width/2+2,w=g.measureText(word).width+12;
      g.fillStyle='#0f2324e0';g.beginPath();g.roundRect(cx-w/2,top-24,w,17,6);g.fill();
      g.fillStyle=word==='PERFECT'?'#dcffae':word==='GOOD'?'#eef5df':'#ffbaa7';g.fillText(word,cx,top-15);
    }
  }
  return {draw,review,reviewTimes,groundPoint,crowdBusy,scenery,project:(x,y,z,camera='classic')=>{useCamera(camera);hx=W/2-pan;return project(x,y,z);},dispose:()=>resizeCourt.disconnect()};
}
let closePickleball=null,pickleExpanded=true;
// Pace slows the whole game clock (ball, players, timing windows and the opponent alike), so balance holds.
const picklePaces={relaxed:{label:'Relaxed',scale:.75},standard:{label:'Standard',scale:.85},arcade:{label:'Arcade',scale:1}};
const pickleAssistLabels={full:'Footwork: full assist',partial:'Footwork: partial',off:'Footwork: manual'};
// Standard-mapping gamepad: A drive, B slice, X dink, Y lob, LB dive, RT sprint, Start plays again.
const picklePadShots={0:'drive',1:'slice',2:'dink',3:'lob'},picklePadNames={drive:'A',slice:'B',dink:'X',lob:'Y'};
function startPickleball(mode='match'){
  stopActivity();
  const assist=read('oh-pickle-assist','full'),level=read('oh-pickle-level','club'),style=read('oh-pickle-style','allcourt');
  const scoring=read('oh-pickle-scoring','sideout11'),length=read('oh-pickle-length','one');
  // mode is match (singles), doubles or practice; doubles is a match with four players.
  const engine=Pickleball.match(mode==='doubles'?'match':mode,Math.random,{assist,level,style,scoring,length,format:mode==='doubles'?'doubles':'singles'}),{state}=engine;
  const shotKeys={j:'drive',k:'dink',l:'lob',i:'slice'};
  let heldShot=null;
  modal('<section class="pickleball"><div class="pickle-title"><div><p>Clubhouse courts</p><h2>Pickleball</h2></div>'+
    '<div class="pickle-modes" aria-label="Game mode"><button id="pickleMatch">Singles</button><button id="pickleDoubles">Doubles</button>'+
    '<button id="picklePractice">Practice</button><button id="pickleSettings" aria-expanded="false" aria-controls="pickleSettingsPanel">Settings</button>'+
    '<button id="pickleSound">Sound</button><button id="pickleExpand">Expand court</button></div></div>'+
    '<div class="pickle-settings" id="pickleSettingsPanel" hidden aria-label="Game settings"><button id="pickleLevel" title="Opponent level"></button>'+
    '<button id="pickleStyle" title="Opponent play style"></button><button id="pickleAssist" title="How much the game moves your player once a shot is set"></button>'+
    '<button id="pickleCamera" title="Camera view"></button><button id="pickleScoring" title="Scoring (starts a new match)"></button>'+
    '<button id="pickleLength" title="Match length (starts a new match)"></button><button id="picklePace" title="Game speed"></button></div>'+
    '<div class="pickle-board" id="pickleScore" aria-label="Score"></div>'+
    '<div class="pickle-stage">'+
    '<canvas id="pickleCourt" tabindex="0" aria-label="Pickleball court. Move with WASD, arrow keys, a gamepad or by dragging. Hold J to drive, K to dink, L to lob, I to slice, or Space for the selected shot, and release as the ball reaches you. While a shot is set, movement controls aim it. Hold to charge a serve and release in the gold. Press Q to dive.'+(mode==='doubles'?' Press C to call the ball.':'')+'"></canvas>'+
    '<div class="pickle-touch" id="pickleTouch" hidden><div class="pickle-stick-zone" id="pickleStickZone" aria-hidden="true">'+
    '<div class="pickle-stick" id="pickleStick"><span></span></div></div><div class="pickle-touch-shots">'+
    ['drive','dink','lob','slice'].map(name=>'<button data-touch-shot="'+name+'">'+engine.shots[name].label+'</button>').join('')+
    '<button data-touch-dive>Dive</button>'+(mode==='doubles'?'<button data-touch-call>Call</button>':'')+'</div><button class="pickle-touch-pause" data-touch-pause aria-label="Pause">II</button></div></div>'+

    '<p id="pickleMessage" class="pickle-message" role="status"></p>'+
    '<div class="pickle-inputs"><div class="pickle-shots" aria-label="Shot selection">'+
    Object.entries(shotKeys).map(([key,name],i)=>'<button data-shot="'+name+'" aria-keyshortcuts="'+key.toUpperCase()+' '+(i+1)+'">'+
      engine.shots[name].label+' <kbd data-key="'+key.toUpperCase()+'">'+key.toUpperCase()+'</kbd></button>').join('')+
    '</div><div class="pickle-shots"><button id="pickleDive" aria-keyshortcuts="Q">Dive <kbd data-key="Q">Q</kbd></button>'+
    (mode==='doubles'?'<button id="pickleCall" aria-keyshortcuts="C" title="Call the ball: Mine or Yours">Call <kbd data-key="C">C</kbd></button>':'')+
    '<button id="picklePause" aria-keyshortcuts="P">Pause <kbd data-key="P">P</kbd></button>'+
    '<button id="pickleHit" class="primary">Serve</button></div></div>'+
    '<details class="pickle-guide" id="pickleGuideBox"><summary>How to play</summary><ul id="pickleGuide"></ul></details>'+
    '<footer class="pickle-footer"><button id="pickleBack">All activities</button>'+
    '<button id="pickleRestart">Restart</button></footer></section>');
  const dialog=$('dialog'),field=$('pickleCourt'),hit=$('pickleHit'),sound=$('pickleSound'),assistButton=$('pickleAssist');
  const court=pickleballCourt(field,pickleballScenery()),scoreboard=$('pickleScore');
  const shotSounds=new Set(['serve','drive','dink','lob','slice','swing','bounce','net','point','dive','perfect','clap','smash','fence']);
  // Paddle sounds get louder with the ball's pace, and every ball sound sits where the ball is (left-right, near-far).
  const paddleSounds=new Set(['serve','drive','dink','lob','slice','smash']),placedSounds=new Set([...paddleSounds,'bounce','net','fence']);
  explorerAudio.setCourtMusic(true);
  $('pickleDive').onclick=()=>{engine.dive();field.focus({preventScroll:true});};
  if($('pickleCall'))$('pickleCall').onclick=()=>{engine.callBall();field.focus({preventScroll:true});};
  function syncSound(){
    const on=explorerAudio.isEnabled();
    sound.textContent=on?'Sound on':'Sound off';
    sound.setAttribute('aria-pressed',String(on));
  }
  sound.onclick=async ()=>{
    await toggleExplorerSound();
    syncSound();
    field.focus({preventScroll:true});
  };
  syncSound();
  let padConnected=false;
  // The guide: a few short lines (the panel beside the court keeps its size, so it never pushes the court around).
  const tricks=(dive,sprint,callKey)=>[
    'Pressure: a perfect shot forces a floating Sitter (gold trail) unless they match it, which sends back a Heavy ball that only a perfect reply turns around. Drive or smash a sitter for a Put-away.',
    'Shots: drive is topspin and dips, slice stays low, a dink from deep is a third-shot drop, a dink on a hard volley is a reset.',
    'The opponent learns: keep hitting the same shot or side and it reads you, so mix it up. It also tries game plans of its own (pace, dinks, lobs, your backhand, angles) and drops the ones that lose.',
    'Specials: a sharp angle wide of the post takes you out for an around-the-post shot; a perfect lob gets over a player at the net; on a lob over you, run back (or sprint, '+sprint+') for a tweener or flick; '+dive+' on a wide volley at the kitchen line is an Erne.',
    ...(mode==='doubles'?['Doubles: the forehand takes the middle. '+callKey+' calls "Mine!" or "Yours!". Serving, earn the net with a good third-shot drop; at the net a hard ball starts a hands battle with shorter windows.']:[])
  ];
  function syncGuide(){
    const manual=state.assist==='off',pad=padConnected;
    const lines=pad?[
      'Controls: left stick moves'+(manual?', right stick aims':' (and aims once your feet are set)')+' · A drive · X dink · Y lob · B slice · LB dive · RT sprint · Start pause'+(mode==='doubles'?' · RB call':''),
      'Timing: the meter appears when they hit. Start holding by the gold notch for full power and let go in the green. Serve: hold, let go in the gold.',
      'Rules: no volleys from inside the kitchen. The ring shows where their ball will bounce, red if it is going out. Sprinting tires you.',
      ...tricks('LB','RT','RB')
    ]:[
      'Controls: WASD moves'+(manual?', arrows aim':' (and aims once your feet are set)')+' · J drive · K dink · L lob · I slice · Q dive · Shift sprint · P pause'+(mode==='doubles'?' · C call':''),
      'Timing: the meter appears when they hit. Start holding by the gold notch for full power and let go in the green. Serve: hold, let go in the gold (a tap is a safe serve).',
      'Rules: no volleys from inside the kitchen. The ring shows where their ball will bounce, red if it is going out. Sprinting tires you.',
      ...tricks('Q','Shift','C')
    ];
    const list=$('pickleGuide'),text=lines.join('\n');
    if(list.dataset.text!==text){
      list.dataset.text=text;
      list.replaceChildren(...lines.map(line=>{const item=document.createElement('li');item.textContent=line;return item;}));
    }
  }
  function syncAssist(){
    assistButton.textContent=pickleAssistLabels[state.assist];
    assistButton.setAttribute('aria-label','Footwork assist: '+state.assist+'. Change');
    syncGuide();
  }
  assistButton.onclick=()=>{
    const order=Pickleball.assists,next=order[(order.indexOf(state.assist)+1)%order.length];
    engine.setAssist(next);write('oh-pickle-assist',next);syncAssist();
    field.focus({preventScroll:true});
  };
  syncAssist();
  // The guide starts open where there is room for it.
  if(matchMedia('(min-height:700px) and (min-width:700px)').matches)$('pickleGuideBox').open=true;
  const settingsButton=$('pickleSettings'),settingsPanel=$('pickleSettingsPanel');
  settingsButton.onclick=()=>{
    settingsPanel.hidden=!settingsPanel.hidden;
    settingsButton.setAttribute('aria-expanded',String(!settingsPanel.hidden));
    settingsButton.setAttribute('aria-pressed',String(!settingsPanel.hidden));
  };
  // Opponent level and style apply straight away and are remembered for next time.
  const cycle=(id,key,list,current,set,label)=>{
    const button=$(id);
    const sync=()=>{button.textContent=label(state[current]);};
    button.onclick=()=>{
      const names=Object.keys(list),next=names[(names.indexOf(state[current])+1)%names.length];
      set(next);write(key,next);sync();field.focus({preventScroll:true});
    };
    sync();
    if(mode==='practice')button.hidden=true;
  };
  cycle('pickleLevel','oh-pickle-level',Pickleball.levels,'level',engine.setLevel,name=>'Opponent: '+Pickleball.levels[name].label);
  cycle('pickleStyle','oh-pickle-style',Pickleball.styles,'style',engine.setStyle,name=>'Style: '+Pickleball.styles[name].label);
  // Scoring and match length start a new match, keeping the settings panel open.
  for(const [id,key,list,current] of [['pickleScoring','oh-pickle-scoring',Pickleball.scorings,'scoring'],['pickleLength','oh-pickle-length',Pickleball.lengths,'length']]){
    const button=$(id),names=Object.keys(list);
    button.textContent=list[state[current]].label;
    button.hidden=mode==='practice';
    button.onclick=()=>{
      write(key,names[(names.indexOf(state[current])+1)%names.length]);
      startPickleball(mode);$('pickleSettingsPanel').hidden=false;$('pickleSettings').setAttribute('aria-expanded','true');
      $('pickleSettings').setAttribute('aria-pressed','true');
    };
  }
  // Camera: classic, broadcast (high, whole court) or TV (low behind the baseline, following play).
  const cameraNames=['classic','broadcast','tv'],cameraButton=$('pickleCamera');
  let camera=cameraNames.includes(read('oh-pickle-camera','classic'))?read('oh-pickle-camera','classic'):'classic';
  const syncCamera=()=>{cameraButton.textContent='Camera: '+pickleCameras[camera].label;};
  cameraButton.onclick=()=>{
    camera=cameraNames[(cameraNames.indexOf(camera)+1)%cameraNames.length];
    write('oh-pickle-camera',camera);syncCamera();court.draw(state,{camera,snap:true});field.focus({preventScroll:true});
  };
  syncCamera();
  let pace=Object.hasOwn(picklePaces,read('oh-pickle-pace','relaxed'))?read('oh-pickle-pace','relaxed'):'relaxed';
  const paceButton=$('picklePace'),syncPace=()=>{paceButton.textContent='Pace: '+picklePaces[pace].label;};
  paceButton.onclick=()=>{
    const names=Object.keys(picklePaces);pace=names[(names.indexOf(pace)+1)%names.length];
    write('oh-pickle-pace',pace);syncPace();field.focus({preventScroll:true});
  };
  syncPace();
  // Pause: P, the pause button, Start or Back on a gamepad, or leaving the window mid-point. Any shot resumes.
  let paused=false;
  const pauseButton=$('picklePause');
  function setPaused(on){
    if(on&&(state.phase==='done'||paused))return;
    if(!on&&!paused)return;
    paused=on;
    pauseButton.firstChild.textContent=on?'Resume ':'Pause ';
    pauseButton.setAttribute('aria-pressed',String(on));
    if(on){heldShot=null;engine.release();}
    court.draw(state,{camera,paused:on?(padConnected?'Press Start or a shot button to play on':
      !touch.hidden?'Tap a shot or II to play on':'Press P or a shot key to play on'):null});
  }
  pauseButton.onclick=()=>{setPaused(!paused);field.focus({preventScroll:true});};
  dialog.classList.add('activity-dialog','pickleball-dialog');
  const expand=$('pickleExpand');
  function syncCourtSize(){
    dialog.classList.toggle('pickle-expanded',pickleExpanded);
    expand.textContent=pickleExpanded?'Shrink court':'Expand court';
    expand.setAttribute('aria-pressed',String(pickleExpanded));
  }
  expand.onclick=()=>{
    pickleExpanded=!pickleExpanded;
    syncCourtSize();
    field.focus({preventScroll:true});
  };
  syncCourtSize();
  $('pickleMatch').setAttribute('aria-pressed',String(mode==='match'));
  $('pickleDoubles').setAttribute('aria-pressed',String(mode==='doubles'));
  $('picklePractice').setAttribute('aria-pressed',String(mode==='practice'));
  const buttons=[...dialog.querySelectorAll('[data-shot]')];
  function pick(name,focus=true){
    state.shot=name;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.shot===name));
    if(focus)field.focus({preventScroll:true});
  }
  for(const b of buttons)b.onclick=()=>pick(b.dataset.shot);
  pick('drive');
  $('pickleMatch').onclick=()=>{if(mode!=='match')startPickleball('match');};
  $('pickleDoubles').onclick=()=>{if(mode!=='doubles')startPickleball('doubles');};
  $('picklePractice').onclick=()=>{if(mode!=='practice')startPickleball('practice');};
  $('pickleRestart').onclick=()=>startPickleball(mode);
  $('pickleBack').onclick=()=>{stopActivity();activityMenu();};
  const move=event=>{
    const rect=field.getBoundingClientRect();
    engine.aim(...court.groundPoint((event.clientX-rect.left)*900/rect.width,(event.clientY-rect.top)*550/rect.height));
  };
  field.onpointerdown=event=>{field.setPointerCapture(event.pointerId);move(event);};
  field.onpointermove=event=>{if(field.hasPointerCapture(event.pointerId))move(event);};
  // Keys, gamepad buttons and the on-screen button share one press: the first source to press owns the swing.
  function pressShot(source,name){
    if(paused){setPaused(false);return;}
    if(replay){stopReplay();return;}
    pendingReplay=null;
    if(heldShot)return;
    if(state.phase==='done'){startPickleball(mode);return;}
    if(name)pick(name,source!=='pad');
    heldShot=source;
    engine.hitDown();
  }
  function releaseShot(source){
    if(heldShot!==source)return;
    heldShot=null;
    engine.hitUp();
  }
  hit.onpointerdown=event=>{hit.setPointerCapture(event.pointerId);pressShot('button');};
  hit.onpointerup=()=>{releaseShot('button');field.focus({preventScroll:true});};
  hit.onpointercancel=()=>{heldShot=null;engine.release();};
  hit.onclick=event=>{
    if(state.phase==='done'){startPickleball(mode);return;}
    if(event.detail===0){pressShot('button');releaseShot('button');}
  };
  const movement=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift']);
  function keyDown(event){
    if(event.metaKey||event.ctrlKey||event.altKey)return;
    const key=event.key.toLowerCase();
    if(key===' '&&event.target.closest('button'))return;
    if(movement.has(key)){event.preventDefault();engine.down.add(key);}
    else if(key==='q'){event.preventDefault();if(!event.repeat&&!paused)engine.dive();}
    else if(key==='c'&&mode==='doubles'){event.preventDefault();if(!event.repeat&&!paused)engine.callBall();}
    else if(key==='p'){event.preventDefault();if(!event.repeat)setPaused(!paused);}
    else if(key===' '||Object.hasOwn(shotKeys,key)){
      event.preventDefault();
      if(event.repeat)return;
      pressShot('key:'+key,shotKeys[key]);
    }else if(/^[1-4]$/.test(key)){event.preventDefault();pick(buttons[Number(key)-1].dataset.shot);}
  }
  function keyUp(event){
    const key=event.key.toLowerCase();
    engine.down.delete(key);
    if(heldShot==='key:'+key){event.preventDefault();releaseShot(heldShot);}
  }
  function releaseKeys(){heldShot=null;engine.release();if(state.phase==='rally'||state.phase==='ready')setPaused(true);}
  // Gamepad: polled each frame. Sticks get a radial dead zone; y is flipped so up is toward the net.
  let padButtons=[],rumbleUntil=0;
  const deadZone=(x,y)=>{
    const m=Math.hypot(x,y);
    if(m<.18)return [0,0];
    const k=Math.min(1,(m-.18)/.77)/m;
    return [x*k,-y*k];
  };
  function readPad(){
    const pads=navigator.getGamepads?[...navigator.getGamepads()].filter(p=>p&&p.connected):[];
    const pad=pads.find(p=>p.mapping==='standard')??pads[0];
    if(Boolean(pad)!==padConnected){padConnected=Boolean(pad);syncPrompts();}
    if(!pad){padButtons=[];return null;}
    const pressed=i=>Boolean(pad.buttons[i]?.pressed);
    const [mx,my]=deadZone(pad.axes[0]??0,pad.axes[1]??0),[ax,ay]=deadZone(pad.axes[2]??0,pad.axes[3]??0);
    const dpadX=Number(pressed(15))-Number(pressed(14)),dpadY=Number(pressed(12))-Number(pressed(13));
    engine.stick.move[0]=Pickleball.clamp(mx+dpadX,-1,1);engine.stick.move[1]=Pickleball.clamp(my+dpadY,-1,1);
    engine.stick.aim[0]=ax;engine.stick.aim[1]=ay;
    engine.stick.sprint=(pad.buttons[7]?.value??0)>.4||pressed(10);
    const now=pad.buttons.map((b,i)=>pressed(i));
    const edge=i=>now[i]&&!padButtons[i],lift=i=>!now[i]&&padButtons[i];
    for(const [i,name] of Object.entries(picklePadShots)){
      if(edge(i))pressShot('pad:'+i,name);
      if(lift(i))releaseShot('pad:'+i);
    }
    // RB dives in singles and calls the ball in doubles.
    if((edge(4)||edge(5)&&mode!=='doubles')&&!paused)engine.dive();
    if(edge(5)&&mode==='doubles'&&!paused)engine.callBall();
    if(edge(9)&&state.phase==='done')startPickleball(mode);
    else if(edge(9)||edge(8))setPaused(!paused);
    padButtons=now;
    return pad;
  }
  function rumble(pad,strong,weak,duration){
    const actuator=pad?.vibrationActuator;
    if(!actuator?.playEffect||performance.now()<rumbleUntil)return;
    rumbleUntil=performance.now()+duration*.6;
    actuator.playEffect('dual-rumble',{duration,strongMagnitude:strong,weakMagnitude:weak}).catch(()=>{});
  }
  function syncPrompts(){
    for(const b of buttons){
      const kbd=b.querySelector('kbd');
      kbd.textContent=padConnected?picklePadNames[b.dataset.shot]:kbd.dataset.key;
    }
    $('pickleDive').querySelector('kbd').textContent=padConnected?'LB':'Q';
    if($('pickleCall'))$('pickleCall').querySelector('kbd').textContent=padConnected?'RB':'C';
    syncGuide();
  }
  // Touch: a floating stick on the left of the court and press-and-hold shot buttons on the right. They show
  // on touch screens, or as soon as the court is touched.
  const touch=$('pickleTouch'),stickZone=$('pickleStickZone'),stickBase=$('pickleStick'),stickKnob=stickBase.firstElementChild;
  const showTouch=()=>{if(touch.hidden){touch.hidden=false;}};
  if(matchMedia('(pointer: coarse)').matches)showTouch();
  field.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')showTouch();});
  let stickPointer=null,stickOrigin=[0,0];
  const stickRadius=46;
  function stickAt(event){
    const zone=stickZone.getBoundingClientRect();
    return [event.clientX-zone.left,event.clientY-zone.top];
  }
  stickZone.onpointerdown=event=>{
    if(stickPointer!==null)return;
    stickPointer=event.pointerId;stickOrigin=stickAt(event);
    try{stickZone.setPointerCapture(event.pointerId);}catch{}
    stickBase.style.left=stickOrigin[0]+'px';stickBase.style.top=stickOrigin[1]+'px';
    stickBase.classList.add('active');
  };
  stickZone.onpointermove=event=>{
    if(event.pointerId!==stickPointer)return;
    const [x,y]=stickAt(event);
    let dx=(x-stickOrigin[0])/stickRadius,dy=(y-stickOrigin[1])/stickRadius;
    const m=Math.hypot(dx,dy);
    if(m>1){dx/=m;dy/=m;}
    stickKnob.style.transform='translate('+dx*stickRadius*.62+'px,'+dy*stickRadius*.62+'px)';
    const live=m<.14?0:1;
    engine.stick.move[0]=dx*live;engine.stick.move[1]=-dy*live;
    engine.stick.sprint=m>1.6;
  };
  const stickUp=event=>{
    if(event.pointerId!==stickPointer)return;
    stickPointer=null;engine.stick.move[0]=engine.stick.move[1]=0;engine.stick.sprint=false;
    stickKnob.style.transform='';stickBase.classList.remove('active');
  };
  stickZone.onpointerup=stickUp;stickZone.onpointercancel=stickUp;
  for(const button of touch.querySelectorAll('[data-touch-shot]')){
    const source='touch:'+button.dataset.touchShot;
    button.onpointerdown=event=>{
      event.preventDefault();try{button.setPointerCapture(event.pointerId);}catch{}button.classList.add('held');
      pressShot(source,button.dataset.touchShot);
    };
    const up=()=>{button.classList.remove('held');releaseShot(source);};
    button.onpointerup=up;button.onpointercancel=up;
    button.oncontextmenu=event=>event.preventDefault();
  }
  touch.querySelector('[data-touch-dive]').onpointerdown=event=>{event.preventDefault();if(paused)setPaused(false);else if(replay)stopReplay();else engine.dive();};
  touch.querySelector('[data-touch-call]')?.addEventListener('pointerdown',event=>{event.preventDefault();if(!paused&&!replay)engine.callBall();});
  touch.querySelector('[data-touch-pause]').onpointerdown=event=>{event.preventDefault();setPaused(!paused);};
  // Replays: the last few seconds of every rally are kept; a highlight point is replayed in slow motion
  // from the sideline camera. Any shot input skips it.
  const frames=[],replaySpan=3.4,replaySpeed=.45;
  let replay=null,pendingReplay=null,serveClock=0;
  const copyBall=b=>b&&{...b,trail:b.trail.map(t=>({...t}))};
  function record(){
    if(state.phase!=='rally'&&state.phase!=='point')return;
    if(frames.length&&state.clock-frames.at(-1).clock<1/70)return;
    frames.push({clock:state.clock,ball:copyBall(state.ball),landing:state.landing,preparePose:state.preparePose&&{...state.preparePose},
      players:state.players.map(p=>({...p,dive:p.dive&&{...p.dive},anim:p.anim&&{...p.anim,feet:p.anim.feet.map(f=>({...f}))}}))});
    while(frames.length&&frames[0].clock<state.clock-replaySpan-1.2)frames.shift();
  }
  function startReplay(label,end){
    const from=Math.max(frames[0]?.clock??end,end-replaySpan,serveClock-.25);
    // The deciding shot: the last hit in the kept frames. Play slows right down around it.
    let keyAt=null;
    for(let i=frames.length-1;i>0;i--){
      const a=frames[i].ball,b=frames[i-1].ball;
      if(frames[i].clock<from)break;
      if(a&&b&&a.stroke!==b.stroke){keyAt=frames[i].clock;break;}
    }
    // A dive in the replay slows down too, through the flight and the landing.
    const dived=frames.find(f=>f.clock>=from&&f.players.some(p=>p.dive&&p.dive.age<.05));
    replay={label,clock:from,end:end+.45,index:0,first:true,keyAt,diveAt:dived?dived.clock+.25:null};
    hit.classList.remove('pickle-timed');
  }
  // The line review (court.review) replays the deciding shot's flight from the kept frames.
  function startReview(call){
    const path=[];
    for(const f of frames){
      const b=f.ball;
      if(!b||b.stroke!==call.stroke||b.hitter!==call.hitter||f.clock>call.at+.6)continue;
      path.push({t:f.clock,x:b.x,y:b.y,z:b.z});
    }
    path.push({t:call.at,x:call.x,y:call.y,z:engine.physics.radius});
    path.sort((a,b)=>a.t-b.t);
    if(path.length<4||path[0].t>=call.at)return;
    replay={kind:'review',t:0,call,path,first:true};
    hit.classList.remove('pickle-timed');
  }
  function stopReplay(){replay=null;pendingReplay=null;court.draw(state,{camera,snap:true});}
  function drawReplay(dt){
    if(replay.kind==='review'){
      const times=court.reviewTimes,before=replay.t;
      replay.t+=dt;
      if(replay.t>=times.end){stopReplay();return;}
      if(before<times.arrive&&replay.t>=times.arrive)activitySound('court-crowd',.3);
      if(before<times.verdict&&replay.t>=times.verdict)activitySound(replay.call.winner===0?'court-clap':'court-groan',.32);
      court.review({t:replay.t,path:replay.path,land:replay.call,radius:engine.physics.radius,
        hint:padConnected?'Press A to skip':touch.hidden?'Press a shot key to skip':'Tap a shot to skip'});
      return;
    }
    const near=Math.max(replay.keyAt===null?0:Math.exp(-(((replay.clock-replay.keyAt)/.32)**2)),
      replay.diveAt===null?0:Math.exp(-(((replay.clock-replay.diveAt)/.4)**2)));
    replay.clock+=dt*replaySpeed*(1-.6*near);
    while(replay.index<frames.length-1&&frames[replay.index+1].clock<=replay.clock)replay.index++;
    const shot=frames[replay.index];
    if(!shot||replay.clock>=replay.end){stopReplay();return;}
    court.draw({...shot,phase:shot.ball?'rally':'point',target:null,meter:null,feedback:'',serveMeter:null,server:state.server,serverPlayer:state.serverPlayer},
      {camera:'side',replay:{label:replay.label,hint:padConnected?'Press A to skip':touch.hidden?'Press a shot key to skip':'Tap a shot to skip'},snap:replay.first});
    replay.first=false;
  }
  // Live slow motion while anyone is flying through a dive: down to 38% speed in the air, back to full as the body
  // slides to a stop. Like the Pace setting it only scales the clock fed to the engine.
  const clamp=Pickleball.clamp;
  // A tweener or flick slows too: as a player running down a lob reaches the ball, and just after the contact.
  function trickSlowMotion(){
    let slow=1;
    const b=state.ball,t=state.trick;
    if(t){const a=state.clock-t.at;if(a>=0&&a<.6)slow=a<.2?.34:.34+.66*(a-.2)/.4;}
    if(b&&state.phase==='rally')state.players.forEach((p,i)=>{
      if(state.clock>=(p.chaseUntil??-9)||b.hitter===(p.team??i%2)||!b.bounces)return;
      const d=Math.hypot(b.x-p.x,b.y-p.y);
      if(d<4.5)slow=Math.min(slow,.4+.6*clamp((d-1.5)/3,0,1));
    });
    return slow;
  }
  // Who the slow motion is about: a diving player, or the one playing a trick shot.
  function slowSubject(){
    const diver=state.players.find(p=>p.dive);
    if(diver)return [diver.x,diver.y,1.4];
    const t=state.trick,b=state.ball;
    if(t&&state.clock-t.at<.6&&state.clock>=t.at){const p=state.players[t.by];return [p.x,p.y,2.2];}
    const chaser=b&&state.players.find(p=>state.clock<(p.chaseUntil??-9)&&Math.hypot(b.x-p.x,b.y-p.y)<4.5);
    return chaser?[chaser.x,chaser.y,2.2]:null;
  }
  const zoom={k:1,at:[0,0,2]};
  // Bullet time: at a clean tweener or flick, or a diving save, play freezes while the camera circles the player.
  // Once a rally at most, and not in practice.
  const spinTime=1.7;
  let spin=null,spinServe=-1;
  function startSpin(by,low){
    if(spinServe===serveClock||state.mode==='practice'||!state.players[by])return;
    // Play runs on a moment first, so the freeze catches the swing's follow-through (or the body in the air).
    spinServe=serveClock;spin={by,low,t:0,from:state.clock+(low?.05:.1)};
  }
  function diveSlowMotion(){
    let slow=1;
    for(const p of state.players){
      if(!p.dive)continue;
      const a=p.dive.age,touch=p.dive.erne?.55:.42;
      slow=Math.min(slow,a<.06?1-.62*a/.06:a<touch+.04?.38:a<touch+.3?.38+.62*(a-touch-.04)/.26:1);
    }
    return slow;
  }
  // Hit-stop and shake give perfect shots and smashes some weight.
  let hitStop=0,shake=0,shakeTime=0,lastLanding=null,lastLineCall=null;
  let frame=0,last=null,carry=0,maxRally=0,lastGets=0;
  function cleanup(){
    cancelAnimationFrame(frame);
    court.dispose();
    explorerAudio.setCourtMusic(false);
    document.removeEventListener('keydown',keyDown);
    document.removeEventListener('keyup',keyUp);
    document.removeEventListener('visibilitychange',releaseKeys);
    window.removeEventListener('blur',releaseKeys);
    dialog.removeEventListener('close',cleanup);
    dialog.classList.remove('activity-dialog','pickleball-dialog','pickle-expanded');
    closePickleball=null;
  }
  closePickleball=cleanup;
  dialog.addEventListener('close',cleanup);
  document.addEventListener('keydown',keyDown);
  document.addEventListener('keyup',keyUp);
  document.addEventListener('visibilitychange',releaseKeys);
  window.addEventListener('blur',releaseKeys);
  function render(now){
    if(!dialog.open){cleanup();return;}
    if(!document.hidden){
      const pad=readPad();
      if(!dialog.open||closePickleball!==cleanup)return; // Start on the pad restarted the game.
      const elapsed=last===null?0:Math.min(.11,Math.max(0,(now-last)/1000));
      if(paused){last=now;frame=requestAnimationFrame(render);return;}
      const slow=Math.min(diveSlowMotion(),trickSlowMotion());
      const spinning=spin&&state.clock>=spin.from;
      if(spin&&state.phase!=='rally'&&!spinning)spin=null;
      if(spinning){spin.t+=elapsed;if(spin.t>=spinTime)spin=null;}
      else if(hitStop>0)hitStop=Math.max(0,hitStop-elapsed);
      else carry+=elapsed*picklePaces[pace].scale*slow;
      // Zoom toward the action while it plays slowly, easing back out after.
      const subject=slow<.97?slowSubject():null;
      const zoomTo=subject?1+.42*clamp((1-slow)/.62,0,1):1,ease=1-Math.exp(-elapsed*(subject?5:3.5));
      zoom.k+=(zoomTo-zoom.k)*ease;
      if(subject)zoom.at=zoom.at.map((v,i)=>v+(subject[i]-v)*Math.min(1,ease*2));
      const step=1/120;
      while(carry>=step){engine.tick(step);carry-=step;}
      if(!replay)record();
      const gets=state.gets.lunge+state.gets.tweener+state.gets.flick;
      if(gets>lastGets)activitySound('court-gasp',.34);
      lastGets=gets;
      for(const event of state.events.splice(0)){
        if(event==='serve')serveClock=state.clock;
        if(event==='zone'){activitySound('court-perfect');if(pad)rumble(pad,.4,.9,220);continue;}
        if(event==='perfect'||event==='smash'){
          hitStop=event==='smash'?.085:.06;shake=event==='smash'?6:3;shakeTime=0;
        }
        if(event==='clap'||event==='point'){
          // The crowd: a cheer for a highlight, an "ooh" for a long rally, applause when the player wins.
          if(state.highlight){activitySound('court-cheer');pendingReplay={label:state.highlight.label,end:state.clock,at:now+700};}
          // A point decided on a line gets the line review in place of the replay.
          if(state.lineCall&&state.lineCall!==lastLineCall){lastLineCall=state.lineCall;pendingReplay={review:state.lineCall,end:state.clock,at:now+550};}
          else if((state.lastRally??0)>=9)activitySound(event==='point'?'court-groan':'court-crowd');
          if(event==='clap'&&state.highlight)continue;
        }
        if(event==='dive')activitySound('court-gasp',.3);
        // The body hits the court: a jolt and a thud; a save gets the crowd going.
        if(event==='diveLand'){hitStop=.05;shake=5.5;shakeTime=0;activitySound('court-bounce',.5);if(pad)rumble(pad,.8,.5,200);continue;}
        if(event==='diveSave'){
          activitySound(state.diveSavedBy===0?'court-cheer':'court-crowd',.28);
          const saver=state.players.findIndex(p=>p.dive?.saved);
          if(saver>=0)startSpin(saver,true);
          continue;
        }
        if(event==='trick'){
          activitySound('court-gasp',.34);if(state.trick?.clean)activitySound('court-perfect',.5);
          if(pad)rumble(pad,.5,.7,160);
          if(state.trick?.clean)startSpin(state.trick.by,false);
          continue;
        }
        if(placedSounds.has(event)&&state.ball){
          const b=state.ball,speed=Math.hypot(b.vx,b.vy);
          const clamp=Pickleball.clamp,level=paddleSounds.has(event)?.43*clamp(.62+speed/70,.62,1.2):.43;
          activitySound('court-'+event,level,clamp(b.x/15,-.75,.75),clamp(1-(b.y+22)/80,.55,1));
        }else if(shotSounds.has(event))activitySound('court-'+event);
        if(!pad)continue;
        if(event==='perfect')rumble(pad,.55,.8,140);
        else if(event==='point')rumble(pad,.7,.4,260);
        else if(event==='dive')rumble(pad,.6,.3,180);
        else if(event!=='bounce'&&event!=='clap'&&state.ball?.hitter===0)rumble(pad,.15,.45,60);
      }
      if(state.streak>maxRally){maxRally=state.streak;activityBest('rally',maxRally);passportResult('rally',maxRally);}
      const resultStyle=state.result?(state.result.playerWon?'win':'loss'):'';
      if(scoreboard.dataset.result!==resultStyle)scoreboard.dataset.result=resultStyle;
      // The call, as the server says it: server's score first; in side-out doubles also which server (0-0-2 to start).
      const doubles=mode==='doubles',sideOutCall=doubles&&!Pickleball.scorings[state.scoring].rally;
      const call=(state.server===0?state.score[0]+'–'+state.score[1]:state.score[1]+'–'+state.score[0])+(sideOutCall?'–'+state.serverNumber:'');
      const bestOf=Pickleball.lengths[state.length].games>1;
      const serving=state.serverPlayer===0?'Your serve':state.serverPlayer===2?'Partner serves':doubles?'Opponents serve':'Opponent serves';
      gameText('pickleScore',mode!=='practice'?
        (doubles?'You & partner ':'You ')+state.score[0]+'   ·   '+state.score[1]+' '+Pickleball.levels[state.level].label+' '+Pickleball.styles[state.style].label.toLowerCase()+
        (bestOf?'   ·   Games '+state.games[0]+'–'+state.games[1]:'')+
        '     |     '+serving+' · '+call+(state.cpuRun>=3?'   ·   Opponent'+(doubles?'s':'')+' on a run':''):
        'Returns '+state.returns+'   ·   Rally '+state.streak+'   ·   Best '+savedActivityBests.rally);
      const releaseNow=Boolean(state.meter?.armed&&state.meter.perfect);
      const serveMeter=state.serveMeter,myServe=state.phase==='ready'&&state.serverPlayer===0;
      const onTouch=!touch.hidden&&!padConnected;
      const aimWith=padConnected?(state.assist==='off'?'the right stick':'the stick'):onTouch?(state.assist==='off'?'a drag on the court':'the stick or a drag'):
        state.assist==='off'?'the arrows or drag':'WASD or drag';
      gameText('pickleMessage',myServe?(serveMeter?'Release in the gold. '+serveMeter.grade+'.':
          serveLabel(state.shot)+'. Aim with '+(padConnected||onTouch?'the stick':'WASD or drag')+', then hold to charge.'):
        state.setup==='aim'?(releaseNow?'Release now.':'Feet set · Aim with '+aimWith+'.'):
        state.setup==='approach'?(state.assist==='off'?'Charging · Move to the ball.':'Shot ready · Move into range.'):
        state.meter?.ghost?(state.read?.out?'Looks out · you can let it go.':'Ball coming · hold a shot by the gold notch.'):state.message);
      gameText('pickleHit',state.phase==='done'?'Play again':state.phase==='point'?
        state.serverPlayer===0?'Serve next':state.serverPlayer===2?'Partner serves':'Receive next':myServe?(serveMeter?'Release':'Serve'):
        state.phase==='ready'?(state.serverPlayer===2?'Partner serving':'Receiving'):
        state.setup==='aim'?(releaseNow?'Release now':'Aiming…'):state.setup==='approach'?'Shot ready':'Swing');
      hit.classList.toggle('pickle-timed',releaseNow||serveMeter?.grade==='Perfect serve');
      if(state.landing&&state.landing!==lastLanding){
        lastLanding=state.landing;
        if(state.landing.close)activitySound('court-crowd');
      }
      if(pendingReplay&&now>=pendingReplay.at&&(state.phase==='point'||state.phase==='done')){
        if(pendingReplay.review)startReview(pendingReplay.review);
        else if(frames.length>20)startReplay(pendingReplay.label,pendingReplay.end);
        pendingReplay=null;
      }
      if(state.phase==='rally'&&replay)stopReplay();
      shakeTime+=elapsed;
      const shaking=shake*Math.max(0,1-shakeTime/.28);
      const view={camera,shake:shaking?[(Math.random()-.5)*2*shaking,(Math.random()-.5)*2*shaking]:[0,0],
        zoom:zoom.k>1.002?{k:zoom.k,at:zoom.at}:null,orbit:spin&&state.clock>=spin.from?{by:spin.by,low:spin.low,u:spin.t/spinTime}:null};
      // Every frame is drawn: players walk back, the crowd reacts and the scenery moves between points too.
      if(replay)drawReplay(elapsed);
      else court.draw(state,view);
    }else carry=0;
    last=document.hidden?null:now;
    frame=requestAnimationFrame(render);
  }
  syncPrompts();
  // ?debug=1: the engine, state and court, plus pause (tools/pickleball-frames.js freezes play and draws frames itself).
  if(window.OHDebug)OHDebug.pickleball={engine,state,court,pause:setPaused,frames,review:startReview};
  frame=requestAnimationFrame(render);
}
/* Small, replayable games with their own coordinates. Site geometry stays in feet. */
