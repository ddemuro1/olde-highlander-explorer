/* Olde Highlander Explorer: slide-ride.js. Loaded in order by index.html; classic script sharing global scope. */
/* Rules and controls for the hillside slide ride. The engine is pure (feet and seconds), so the
   test page can ride it without the 3D view. Obstacles, tokens and the conveyor are game
   additions, not part of the venue plans. */
const SlideRide=(()=>{
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const lanes=4,liftSeconds=11,runoutSeconds=1.5,runoutFeet=8;
  // Low obstacles can be hopped; tall ones need a jump into another slide.
  const obstacleTypes={log:{low:true},bale:{low:true},barrel:{low:false},duck:{low:false}};
  const hopHeight=2.5,hopSeconds=.58,switchHeight=1.8,switchSeconds=.46,clearHeight=.85;
  const goldenHeight=2,goldenValue=5,cleanBonus=10;

  function layout(length,lap,random){
    const obstacles=[],coins=[],pick=n=>Math.floor(random()*n);
    let golden=0;
    const rows=[];
    for(let s=42;s<length-16;s+=23)rows.push(s);
    // A trail of tokens leads into a slide that stays open at the next obstacle row.
    const trail=(from,to,blocked)=>{
      const open=[...Array(lanes).keys()].filter(lane=>!blocked.includes(lane));
      const lane=open[pick(open.length)];
      for(let s=from;s<=to;s+=4.5)coins.push({s,lane,height:0,value:1,golden:false,taken:false});
    };
    const picked=rows.map(()=>{
      const count=random()<Math.min(.75,.25+.15*lap)?2:1,blocked=[];
      while(blocked.length<count){const lane=pick(lanes);if(!blocked.includes(lane))blocked.push(lane);}
      return blocked;
    });
    trail(17,28,picked[0]||[]);
    rows.forEach((s,row)=>{
      for(const lane of picked[row]){
        const type=['log','bale','barrel','duck'][pick(4)];
        obstacles.push({s,lane,type,hit:false});
        if(obstacleTypes[type].low&&golden<2&&(random()<.6||row>=rows.length-2&&!golden)){
          golden++;
          coins.push({s,lane,height:goldenHeight,value:goldenValue,golden:true,taken:false});
        }
      }
      const next=picked[row+1]||[];
      trail(s+8,Math.min(length-4,s+(row+1<rows.length?15:17)),next);
    });
    return {obstacles,coins};
  }

  function engine({length=194,random=Math.random}={}){
    const state={phase:'down',lap:1,s:0,out:0,speed:9,lane:1,pos:1,height:0,hop:null,shift:null,queued:0,
      phaseTime:0,lift:0,tokens:0,lapTokens:0,bumps:0,lapBumps:0,stumble:0,lapsDone:0,lastLap:0,bestLap:0,
      message:'Collect thistle tokens!',events:[],...layout(length,1,random)};
    const emit=(type,detail={})=>state.events.push({type,...detail});
    function startHop(peak,seconds){state.hop={time:0,peak,seconds};}
    function move(direction){
      if(state.phase!=='down')return false;
      const target=state.lane+direction;
      if(target<0||target>=lanes)return false;
      if(state.shift){state.queued=direction;return true;}
      state.shift={from:state.pos,to:target,time:0};
      state.lane=target;
      if(!state.hop)startHop(switchHeight,switchSeconds);
      emit('jump');
      return true;
    }
    function hop(){
      if(state.phase!=='down'||state.hop)return false;
      startHop(hopHeight,hopSeconds);emit('jump');
      return true;
    }
    function skip(){if(state.phase==='lift')nextLap();}
    function finishLap(){
      const clean=!state.lapBumps;
      if(clean){state.tokens+=cleanBonus;state.lapTokens+=cleanBonus;}
      state.lapsDone++;state.lastLap=state.lapTokens;state.bestLap=Math.max(state.bestLap,state.lapTokens);
      state.phase='runout';state.phaseTime=0;
      state.hop=state.shift=null;state.queued=0;state.height=0;state.pos=state.lane;
      state.message=(clean?'Clean run, +'+cleanBonus+'! ':'Splash down! ')+state.lapTokens+' tokens this lap.';
      emit('finish',{clean,tokens:state.lapTokens});
    }
    function nextLap(){
      Object.assign(state,{phase:'down',lap:state.lap+1,s:0,out:0,speed:9,lane:lanes-1,pos:lanes-1,height:0,
        hop:null,shift:null,queued:0,phaseTime:0,lift:0,lapTokens:0,lapBumps:0,stumble:0,
        message:'Lap '+(state.lap+1)+'. Here we go!'},layout(length,state.lap+1,random));
      emit('lap');
    }
    function tick(dt){
      state.stumble=Math.max(0,state.stumble-dt);
      if(state.phase==='runout'){
        state.phaseTime+=dt;
        const t=clamp(state.phaseTime/runoutSeconds,0,1);
        state.out=runoutFeet*t*(2-t);state.speed=2*runoutFeet*(1-t)/runoutSeconds;
        if(t===1){state.phase='lift';state.phaseTime=0;state.lift=0;state.message='Magic carpet back to the top.';emit('lift');}
        return;
      }
      if(state.phase==='lift'){
        state.phaseTime+=dt;state.lift=clamp(state.phaseTime/liftSeconds,0,1);
        if(state.lift===1)nextLap();
        return;
      }
      const cruise=Math.min(28,17+1.4*(state.lap-1)+8*state.s/length);
      state.speed+=(cruise-state.speed)*Math.min(1,dt*1.1);
      if(state.shift){
        const shift=state.shift;
        shift.time+=dt;
        const t=clamp(shift.time/(switchSeconds*.86),0,1);
        state.pos=shift.from+(shift.to-shift.from)*t*t*(3-2*t);
        if(t===1){
          state.shift=null;
          const queued=state.queued;state.queued=0;
          if(queued)move(queued);
        }
      }
      if(state.hop){
        const jump=state.hop;
        jump.time+=dt;
        const t=clamp(jump.time/jump.seconds,0,1);
        state.height=4*jump.peak*t*(1-t);
        if(t===1){state.hop=null;state.height=0;emit('land');}
      }
      const before=state.s;
      state.s=Math.min(length,before+state.speed*dt);
      const crossed=item=>item.s>before&&item.s<=state.s;
      for(const item of state.obstacles){
        if(item.hit||!crossed(item)||Math.abs(state.pos-item.lane)>=.5)continue;
        if(obstacleTypes[item.type].low&&state.height>=clearHeight)continue;
        item.hit=true;state.speed*=.45;state.stumble=.6;state.bumps++;state.lapBumps++;
        const lost=Math.min(2,state.lapTokens);
        state.tokens-=lost;state.lapTokens-=lost;
        state.message='Bumped the '+item.type+'!'+(lost?' −'+lost+' token'+(lost>1?'s':''):'');
        emit('bump',{item,lost});
      }
      for(const coin of state.coins){
        if(coin.taken||!crossed(coin)||Math.abs(state.pos-coin.lane)>=.6)continue;
        if(coin.golden?state.height<1:state.height>=2.1)continue;
        coin.taken=true;state.tokens+=coin.value;state.lapTokens+=coin.value;
        if(coin.golden)state.message='Golden thistle! +'+coin.value;
        emit('token',{coin});
      }
      if(state.s>=length)finishLap();
    }
    return {state,move,hop,skip,tick};
  }
  return {engine,layout,obstacleTypes,lanes,runoutFeet,liftSeconds,goldenHeight,cleanBonus,hopHeight};
})();
