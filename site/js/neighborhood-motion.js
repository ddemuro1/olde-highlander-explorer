/* Olde Highlander Explorer: neighborhood-motion.js. Loaded in order by index.html; classic script sharing global scope. */
/* Neighborhood motion uses the same mapped centerlines and feet as the plan. */
const NeighborhoodMotion=(()=>{
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const settle=(value,target,seconds,rate)=>target+(value-target)*Math.exp(-rate*seconds);
  function groundStep(value,grade,seconds,bike){
    const delta=grade-value;
    if(Math.abs(delta)<.004)return grade;
    // Keep the eye stable across small grade breaks without lagging behind a sustained climb.
    const rate=(bike?7.5:10.5)+Math.min(14,Math.max(0,Math.abs(delta)-.24)*9);
    return settle(value,grade,seconds,rate);
  }
  function bikeSpeed(speed,{pedal,brake,sprint},grade,roughness,seconds){
    const cap=sprint?34:26;
    const effort=pedal*(sprint?9.2:6.7)*clamp((cap-speed)/9,0,1);
    const gravity=clamp(-grade*19,-3.5,3.5);
    const drag=.38+roughness+speed*.018+speed*speed*.0014;
    const braking=brake*(11+Math.min(7,speed*.27));
    const next=speed+((brake?0:effort)+gravity-drag-braking)*seconds;
    return !pedal&&speed<.16?0:clamp(next,0,42);
  }

  const wrap=(n,length)=>((n%length)+length)%length;
  const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function makeTrack(path,loop=false){
    const points=path.filter((p,i)=>!i||Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1])>.03);
    const stations=[0];
    for(let i=1;i<points.length;i++)stations.push(stations.at(-1)+Math.hypot(
      points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    const length=stations.at(-1);
    function at(s){
      s=loop?wrap(s,length):clamp(s,0,length);
      let lo=0,hi=stations.length-1;
      while(hi-lo>1){const m=(lo+hi)>>1;if(stations[m]<=s)lo=m;else hi=m;}
      const t=(s-stations[lo])/(stations[hi]-stations[lo]||1);
      return points[lo].map((v,i)=>v+(points[hi][i]-v)*t);
    }
    return {length,sample(distance,offset=0,direction=1){
      const p=at(distance),a=at(distance-2.8),b=at(distance+2.8);
      const yaw=Math.atan2(b[0]-a[0],b[1]-a[1])+(direction<0?Math.PI:0);
      return {x:p[0]-Math.cos(yaw)*offset,y:p[1]+Math.sin(yaw)*offset,yaw};
    }};
  }

  /* ---------- Traffic and pedestrians ----------
     Stateful, so people can wait, yield and pass. Positions are seeded from the saved
     neighborhood clock, then stepped forward; a long gap in time just reseeds them. */
  const hash=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;};
  const gapBetween=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

  // The stretch of a mapped line between the points nearest `from` and `to`, in travel order.
  function slicePath(path,from,to){
    const stations=[0];
    for(let i=1;i<path.length;i++)stations.push(stations[i-1]+gapBetween(path[i-1],path[i]));
    function locate(p){
      let best={d:Infinity};
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1];
        const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
        const point=[a[0]+dx*t,a[1]+dy*t],d=gapBetween(p,point);
        if(d<best.d)best={d,point,s:stations[i-1]+t*(stations[i]-stations[i-1])};
      }
      return best;
    }
    const a=from?locate(from):{s:0,point:path[0]},b=to?locate(to):{s:stations.at(-1),point:path.at(-1)};
    const low=Math.min(a.s,b.s),high=Math.max(a.s,b.s);
    const cut=[(a.s<=b.s?a:b).point,...path.filter((p,i)=>stations[i]>low&&stations[i]<high),(a.s<=b.s?b:a).point];
    return a.s<=b.s?cut:cut.reverse();
  }

  // One direction of travel: joins road pieces, rounds the joints and shifts into the right-hand lane.
  function driveRoute(parts,lane,crossings=[],pinch=[]){
    const line=[],limits=[];
    for(const {path,speed} of parts){
      const track=makeTrack(path);
      for(let d=0;;d+=4){
        const end=d>=track.length,{x,y}=track.sample(end?track.length:d);
        if(!line.length||Math.hypot(x-line.at(-1)[0],y-line.at(-1)[1])>1.5){line.push([x,y]);limits.push(speed);}
        if(end)break;
      }
    }
    let smooth=line;
    for(let pass=0;pass<3;pass++)smooth=smooth.map((p,i)=>{
      const reach=Math.min(4,i,smooth.length-1-i);
      let x=0,y=0;
      for(let j=i-reach;j<=i+reach;j++){x+=smooth[j][0];y+=smooth[j][1];}
      return [x/(reach*2+1),y/(reach*2+1)];
    });
    const center=makeTrack(smooth);
    const lanePoints=[],laneLimits=[],stations=[];
    for(let d=0;;d+=5){
      const end=d>=center.length,at=end?center.length:d,middle=center.sample(at);
      // Where two mapped road pieces meet narrowly, drivers ease toward the middle.
      const keep=pinch.reduce((value,[px,py])=>Math.min(value,
        lane-(lane-2.5)*clamp((80-Math.hypot(middle.x-px,middle.y-py))/40,0,1)),lane);
      const {x,y}=center.sample(at,keep);
      if(lanePoints.length)stations.push(stations.at(-1)+gapBetween(lanePoints.at(-1),[x,y]));
      else stations.push(0);
      lanePoints.push([x,y]);
      laneLimits.push(limits[Math.min(limits.length-1,Math.round(at/center.length*(limits.length-1)))]);
      if(end)break;
    }
    const track=makeTrack(lanePoints);
    const count=Math.ceil(track.length/10),spacing=track.length/count;
    let j=0;
    const speeds=Array.from({length:count+1},(_,i)=>{
      const d=i*spacing,a=track.sample(d-14),p=track.sample(d),b=track.sample(d+14);
      while(j<stations.length-1&&stations[j+1]<=d)j++;
      const base=laneLimits[j];
      let limit=clamp(base/(1+1.7*Math.abs(angleDelta(a.yaw,b.yaw))),Math.min(10,base),base);
      for(const [x,y] of crossings){
        const distance=Math.hypot(p.x-x,p.y-y);
        if(distance<52)limit=Math.min(limit,19+distance*.32);
      }
      return limit;
    });
    // Brake before bends and speed up gently after them.
    for(let i=count-1;i>=0;i--)speeds[i]=Math.min(speeds[i],Math.sqrt(speeds[i+1]**2+2*spacing*6));
    for(let i=1;i<=count;i++)speeds[i]=Math.min(speeds[i],Math.sqrt(speeds[i-1]**2+2*spacing*4));
    const times=[0];
    for(let i=0;i<count;i++)times.push(times[i]+2*spacing/(speeds[i]+speeds[i+1]));
    const between=(values,i,t)=>values[i]+(values[i+1]-values[i])*t;
    return {track,duration:times[count],
      limit(s){const u=clamp(s/spacing,0,count-.001),i=Math.floor(u);return between(speeds,i,u-i);},
      distanceAt(time){
        let i=0;while(i<count-1&&times[i+1]<=time)i++;
        return Math.min(track.length,(i+clamp((time-times[i])/(times[i+1]-times[i]),0,1))*spacing);
      },
      stationNear(point){
        // lanePoints are 5 ft apart; project onto the closest piece instead of resampling the track.
        let best={d:Infinity,s:0};
        for(let i=1;i<lanePoints.length;i++){
          const [ax,ay]=lanePoints[i-1],[bx,by]=lanePoints[i],dx=bx-ax,dy=by-ay;
          const t=clamp(((point[0]-ax)*dx+(point[1]-ay)*dy)/(dx*dx+dy*dy||1),0,1);
          const d=Math.hypot(ax+dx*t-point[0],ay+dy*t-point[1]);
          if(d<best.d)best={d,s:stations[i-1]+t*(stations[i]-stations[i-1])};
        }
        return best;
      }};
  }

  // Parts of a footpath that cross pavement, as station ranges.
  function pathCrossings(track,onStreet){
    const found=[];
    let start=null;
    for(let s=0;s<=track.length+2;s+=2){
      const p=track.sample(s),paved=s<=track.length&&onStreet([p.x,p.y]);
      if(paved&&start===null)start=s;
      if(!paved&&start!==null){
        if(s-start>=8&&s-start<=80){
          const middle=track.sample((start+s)/2);
          found.push({a:Math.max(0,start-1),b:s,center:[middle.x,middle.y]});
        }
        start=null;
      }
    }
    return found;
  }

  // Half the body length in feet for each vehicle shape (before its own size scale).
  const halfLength={compact:6.4,sedan:7.15,wagon:7.15,crossover:7.55,minivan:8,suv:8.2};
  const bodyHalf=look=>(halfLength[look.variant]||7.15)*(look.scale||1);

  function createWorld({routes,walkers,junctions=[],onStreet=()=>false,slowAt=[],pinch=[],homes=[]}){
    const paved=new Map(); // several people share a path, so find its street crossings once
    const groups=walkers.map((def,index)=>{
      const track=makeTrack(def.path,def.loop);
      if(!paved.has(def.path))paved.set(def.path,pathCrossings(track,onStreet));
      const people=def.people||[{}];
      const wide=people.length>1?Math.max(...people.map(p=>Math.abs(p.offset||0)))*2+1.2:def.kind==='bike'?1.5:1.6;
      return {...def,id:'w'+index,index,track,people,wide,crossings:paved.get(def.path).map(c=>({...c})),
        rank:def.rank??(index+.5)/walkers.length*.5,walker:true};
    });
    const crossingList=[];
    for(const group of groups)for(const crossing of group.crossings){
      let shared=crossingList.find(other=>gapBetween(other.center,crossing.center)<14);
      if(!shared){shared={key:crossingList.length,center:crossing.center,half:(crossing.b-crossing.a)/2};crossingList.push(shared);}
      crossing.key=shared.key;
    }
    const cars=[],roadInfos=[];
    routes.forEach((def,index)=>{
      const road=driveRoute(def.parts,def.lane,slowAt,pinch);
      const crossings=crossingList.flatMap(({key,center,half})=>{
        const near=road.stationNear(center);
        return near.d<half+5?[{key,s:near.s}]:[];
      });
      const stops=junctions.flatMap((junction,key)=>{
        const near=road.stationNear(junction.at);
        if(near.d>32||near.s<40||near.s>road.track.length-10)return [];
        const before=road.track.sample(near.s-55);
        return [{key,s:near.s,stop:(junction.stop||[]).some(p=>Math.hypot(p[0]-before.x,p[1]-before.y)<34)}];
      });
      if(def.kind!=='bike')roadInfos.push({road,crossings,stops});
      const count=Math.ceil(def.flow*road.duration/3600)+(def.kind==='bike'?0:1);
      const gap=Math.max(4,count*3600/def.flow-road.duration);
      for(let k=0;k<count;k++){
        const id=(def.id||'r'+index)+'-'+k,seed=hash(id);
        const look=def.kind==='bike'?def.looks[(index+k)%def.looks.length]:def.looks[Math.floor(hash(id+'look')*def.looks.length)];
        cars.push({id,seed,k,count,gap,road,crossings,stops,kind:def.kind||'car',profile:def.profile||'local',
          rank:(k+.5)/count,hl:def.kind==='bike'?2.4:bodyHalf(look),
          temper:.93+seed*.13,look,phase:(k+hash('r'+index))/count});
      }
    });

    let last=null,crossingState=[];
    const place=(car,s)=>{const p=car.road.track.sample(s);car.x=p.x;car.y=p.y;car.yaw=p.yaw;};
    function reset(time,env0={}){
      for(const car of cars){
        if(car.home)continue;
        const cycle=car.road.duration+car.gap,t=wrap(time+car.phase*cycle,cycle);
        Object.assign(car,{active:t<car.road.duration,timer:cycle-t,s:0,v:0,wait:0,cleared:null,blocker:null,
          cause:null,stuck:0,ghost:0,trip:0});
        if(car.active){car.s=car.road.distanceAt(t);car.v=car.road.limit(car.s)*car.temper;}
        place(car,car.s);
      }
      // Quiet hours and small budgets start with fewer vehicles, the least important ones first.
      {
        const scale=env0.carScale,cap=env0.cap??Infinity;
        let live=cars.filter(c=>c.active).length;
        for(const car of cars.slice().sort((a,b)=>b.rank-a.rank)){
          if(!car.active||car.home)continue;
          if(car.rank>(scale?.[car.profile]??1)||live>cap){car.active=false;car.timer=car.gap*(.3+.7*hash(car.id+":q"));live--;}
        }
      }
      for(const g of groups){
        const margin=g.people.length>1?6:1,length=g.track.length,rest=g.rest||0;
        const walk=(length-2*margin)/g.speed,span=walk+rest,elapsed=time+(g.phase||0);
        const t=wrap(elapsed,span),slot=Math.floor(elapsed/span);
        const dir=g.loop||slot%2===0?1:-1;
        const d=margin+Math.min(t,walk)*g.speed;
        const resting=!g.loop&&t>walk;
        Object.assign(g,{margin,dir:resting?-dir:dir,v:resting?0:g.speed,pause:resting?span-t:0,shift:0,
          committed:null,waiting:null,stuck:0,ignore:0,blocked:0,walked:wrap(d,1000),atHome:false,
          s:g.loop?wrap(elapsed*g.speed,length):dir===1?d:length-d});
        if(g.homeRest>0){
          // Out from the door, a pause at the far end, back, then a long stay indoors.
          const cycle=2*walk+rest+g.homeRest,u=wrap(elapsed,cycle);
          if(u<walk)Object.assign(g,{dir:1,s:margin+u*g.speed,v:g.speed,pause:0});
          else if(u<walk+rest)Object.assign(g,{dir:-1,s:length-margin,v:0,pause:walk+rest-u});
          else if(u<2*walk+rest)Object.assign(g,{dir:-1,s:length-margin-(u-walk-rest)*g.speed,v:g.speed,pause:0});
          else Object.assign(g,{dir:1,s:margin,v:0,pause:cycle-u,atHome:true});
          g.walked=wrap(g.s,1000);
        }
        // Nobody starts in the middle of a street.
        const c=g.crossings.find(({a,b})=>g.s>a-3&&g.s<b+3);
        if(c)g.s=g.dir>0?Math.max(0,c.a-3):Math.min(length,c.b+3);
        locate(g);
      }
      crossingState=crossingList.map(()=>({committed:false,waiting:false}));
      resetHouseholds(time);
      last=time;
    }
    function locate(g){
      const p=g.track.sample(g.s,keepSide(g)+g.shift,g.dir);
      g.x=p.x;g.y=p.y;g.yaw=p.yaw;
    }
    // Walkers keep right; at a turnaround they drift across as they turn.
    function keepSide(g){
      const keep=g.offset??1.1;
      if(g.loop||!g.pause)return keep;
      const back=clamp(g.pause/2,0,1);
      return keep*(1-back)-keep*back;
    }

    function stepGroups(dt,env,shown){
      const solid=groups.filter(g=>shown(g)&&!env.held.has(g.id));
      for(const g of solid){
        const length=g.track.length;
        if(env.paused.has(g.id)){g.v=0;continue;}
        let top=g.speed;
        g.waiting=null;
        if(g.pause>0){
          const boost=g.atHome&&env.focus&&Math.hypot(env.focus.x-g.x,env.focus.y-g.y)<430?2.2:1;
          g.pause=Math.max(0,g.pause-dt*boost);top=0;g.v=0;
          if(!g.pause)g.atHome=false;
        }else{
          const here=g.crossings.find(c=>{
            const ahead=g.dir>0?c.a-g.s:g.s-c.b;
            return (g.s>=c.a&&g.s<=c.b)||(ahead>=0&&ahead<3);
          });
          if(!here)g.committed=null;
          else if(g.committed!==here.key){
            const inside=g.s>here.a+1&&g.s<here.b-1;
            if(inside||carsAllow(here.key,shown))g.committed=here.key;
            else{g.waiting=here.key;top=0;g.v=0;}
          }
        }
        // Pass, follow or step aside for whoever is just ahead.
        const fx=Math.sin(g.yaw),fy=Math.cos(g.yaw),rx=-fy,ry=fx;
        let aim=0,crowded=false,nearPlayer=false;
        const consider=(x,y,yaw,speed,width,player)=>{
          const dx=x-g.x,dy=y-g.y;
          if(Math.abs(dx)>20||Math.abs(dy)>20)return;
          const ahead=dx*fx+dy*fy,lat=dx*rx+dy*ry,sep=(g.wide+width)/2+(player?.9:.35);
          if(ahead<-2.5||ahead>(player?11:16)||Math.abs(lat)>=sep)return;
          if(player){
            aim=g.shift+(lat>0?lat-sep:lat+sep);
            if(ahead>0&&ahead<4.2&&Math.abs(lat)<sep-.5){top=0;crowded=true;}
            nearPlayer=true;
            return;
          }
          const along=Math.cos(yaw-g.yaw);
          if(along<-.3&&speed>.3)aim=g.shift+Math.max(0,lat+sep);
          else if(speed<g.speed-.15||along<-.3){
            aim=g.shift-Math.max(0,sep-lat);
            if(ahead>0&&ahead<5.5&&Math.abs(lat)<sep-.7&&!g.ignore)top=Math.min(top,Math.max(speed*along,.9));
          }else if(ahead>0&&ahead<5&&!g.ignore)top=Math.min(top,speed*.9);
        };
        for(const o of solid)if(o!==g&&!o.atHome)consider(o.x,o.y,o.yaw,o.v,o.wide,false);
        // Vehicles on a driveway are part of the scene too: walk around them, not through them.
        for(const c of cars)if(c.home&&c.mode==='path'&&c.active&&!c.hidden)consider(c.x,c.y,c.yaw,c.v,7,false);
        if(env.player)consider(env.player.x,env.player.y,0,0,1.6,true);
        // After a polite pause, go around someone who is standing in the way, onto the grass if needed.
        g.blocked=crowded?g.blocked+dt:nearPlayer?g.blocked:0;
        const detour=g.blocked>3.5?3.2:0;
        const room=(g.half??3.5)+1.4+detour-Math.min(g.wide,3)/2,keep=g.offset??1.1;
        aim=clamp(aim,Math.min(0,-room-keep),Math.max(0,room-keep));
        if(g.committed!==null&&!crowded)top=Math.max(top,g.speed);
        g.shift+=clamp(aim-g.shift,-2.6*dt,2.6*dt);
        g.ignore=Math.max(0,g.ignore-dt);
        g.stuck=!g.pause&&g.waiting===null&&!crowded&&g.v<.2?g.stuck+dt:0;
        if(g.stuck>5){g.ignore=4;g.stuck=0;}
        if(!g.pause&&g.waiting===null){
          g.v+=clamp(top-g.v,-(g.kind==='bike'?18:14)*dt,(g.kind==='bike'?5:6)*dt);
          g.s+=g.v*dt*g.dir;g.walked+=g.v*dt;
          if(g.loop)g.s=wrap(g.s,length);
          else if(g.dir>0?g.s>=length-g.margin:g.s<=g.margin){
            g.s=clamp(g.s,g.margin,length-g.margin);g.dir=-g.dir;g.pause=g.rest||2;g.v=0;g.committed=null;
            // Back at the door, stay indoors for a long while.
            if(g.homeRest>0&&g.dir>0){g.pause=g.homeRest*(.7+.6*hash(g.id+':'+(g.trips=(g.trips||0)+1)));g.atHome=true;}
          }
        }
        locate(g);
      }
      crossingState=crossingList.map(()=>({committed:false,waiting:false}));
      for(const g of solid){
        if(g.committed!==null)crossingState[g.committed].committed=true;
        if(g.waiting!==null)crossingState[g.waiting].waiting=true;
      }
    }
    // A walker steps out only when no driver is too close to stop comfortably.
    function carsAllow(key,shown){
      return !cars.some(car=>car.active&&shown(car)&&car.crossings.some(c=>{
        if(c.key!==key)return false;
        const ahead=c.s-car.s;
        return ahead>-13&&(car.v>1?ahead-13<car.v*car.v/20+3:ahead<11);
      }));
    }

    function junctionClear(car,stop,shown){
      if(car.wait>16)return true;
      return !cars.some(other=>{
        if(other===car||!other.active||!shown(other))return false;
        const theirs=other.stops.find(s=>s.key===stop.key);
        if(!theirs)return false;
        const ahead=theirs.s-other.s;
        if(other.cleared===stop.key&&ahead>-34)return true;
        if(!theirs.stop)return ahead>-30&&ahead<other.v*3.5+24;
        return ahead<32&&ahead>0&&(other.wait>car.wait||(other.wait===car.wait&&other.id<car.id&&car.wait>0));
      });
    }
    function stepCars(dt,env,shown){
      const solid=cars.filter(car=>car.active&&!car.hidden&&shown(car)&&!env.held.has(car.id));
      const cap=env.cap??Infinity,scale=env.carScale;
      for(const car of cars){
        if(car.home){if(!car.active||car.mode!=='lane')continue;}
        else if(!car.active){
          car.timer-=dt;
          if(car.timer>0)continue;
          // Quieter hours and phone budgets thin the through traffic: higher-ranked vehicles stay parked.
          if(car.rank>(scale?.[car.profile]??1)||solid.length>=cap)continue;
          const start=car.road.track.sample(0);
          if(solid.some(o=>Math.hypot(o.x-start.x,o.y-start.y)<70)||
            (env.player&&Math.hypot(env.player.x-start.x,env.player.y-start.y)<220))continue;
          Object.assign(car,{active:true,s:0,wait:0,cleared:null,blocker:null,cause:null,stuck:0,ghost:0,
            v:car.road.limit(0)*car.temper});
          car.trip++;place(car,0);solid.push(car);
          continue;
        }
        if(!shown(car))continue;
        if(env.held.has(car.id)){car.v=0;continue;}
        const bike=car.kind==='bike';
        let top=car.road.limit(car.s)*car.temper,blocker=null,cause=null;
        const holdBefore=(gap,rate)=>Math.sqrt(2*rate*Math.max(0,gap));
        // Crosswalks: yield to anyone crossing, and to anyone waiting if there is room to stop.
        for(const c of car.crossings){
          const stopAt=c.s-car.s-13,state=crossingState[c.key];
          if(stopAt<-3||stopAt>160||!(state.committed||(state.waiting&&stopAt>=car.v*car.v/24)))continue;
          const allowed=holdBefore(stopAt,8);
          if(allowed<top){top=allowed;cause='crossing';}
        }
        // Stop signs on side streets.
        for(const stop of car.stops){
          if(!stop.stop)continue;
          if(car.cleared===stop.key){if(car.s>stop.s+34)car.cleared=null;continue;}
          const gap=stop.s-25-car.s;
          if(gap<-7||gap>170)continue;
          const allowed=holdBefore(gap-.4,6);
          if(allowed<top){top=allowed;cause='sign';}
          if(gap<2.5&&car.v<.8){
            car.wait+=dt;
            if(car.wait>1.1&&junctionClear(car,stop,shown)){car.cleared=stop.key;car.wait=0;}
          }
        }
        // Whatever is in the lane ahead: another vehicle or the player.
        const look=Math.max(34,car.v*car.v/13+30),fx=Math.sin(car.yaw),fy=Math.cos(car.yaw);
        const near=[];
        const consider=(x,y,item)=>{
          const dx=x-car.x,dy=y-car.y;
          if(Math.abs(dx)<look+12&&Math.abs(dy)<look+12&&dx*fx+dy*fy>1)near.push({x,y,...item});
        };
        if(!car.ghost)for(const o of solid){
          if(o===car||Math.cos(o.yaw-car.yaw)<-.45||(o.blocker===car.id&&car.id<o.id))continue;
          const slim=o.kind==='bike'||bike;
          // Longer, wider vehicles ask for a little more room.
          consider(o.x,o.y,{reach:slim?4.4:o.mode==='path'?9.5:5.4+(o.hl||7.15)*.1,room:slim?13:4.7+(o.hl||7.15)+(car.hl||7.15),
            speed:o.v*Math.max(0,Math.cos(o.yaw-car.yaw)),car:o});
        }
        if(env.player)consider(env.player.x,env.player.y,{reach:bike?4:6.4,room:bike?9:14,speed:0});
        if(near.length)for(let d=2;d<=look;d+=4){
          if(car.s+d>car.road.track.length)break;
          const p=car.road.track.sample(car.s+d);
          for(const o of near){
            if(o.hit||Math.hypot(p.x-o.x,p.y-o.y)>o.reach)continue;
            o.hit=true;
            const gap=d-o.room-car.v*.35;
            const allowed=gap>0?Math.sqrt(o.speed*o.speed+14*gap):o.speed*Math.max(0,1+gap/7);
            if(allowed<top){top=allowed;blocker=o.car?o.car.id:null;cause=o.car?(o.car.cause||'car'):'player';}
          }
        }
        // A driver heading for a driveway slows to a crawl before the turn.
        if(car.turnAt!==undefined){
          const allowed=Math.sqrt(64+2*5*Math.max(0,car.turnAt-car.s));
          if(allowed<top){top=allowed;cause=cause||'turn';}
        }
        car.blocker=blocker;car.cause=cause;
        car.ghost=Math.max(0,car.ghost-dt);
        // Untangle a rare standoff between drivers; never drive through a person.
        car.stuck=blocker&&car.v<.5&&(cause==='car'||cause==='sign')?car.stuck+dt:0;
        if(car.stuck>22){car.ghost=3;car.stuck=0;}
        if(top<.35)top=0;
        car.v+=clamp(top-car.v,-(bike?18:24)*dt,(bike?4:6)*dt);
        car.s+=car.v*dt;
        if(car.home){
          car.odo+=car.v*dt;
          if(car.turnAt!==undefined&&car.s>=car.turnAt){beginDrive(car);continue;}
          if(car.s>=car.road.track.length){finishLane(car);continue;}
          place(car,car.s);
          continue;
        }
        if(car.s>=car.road.track.length){
          car.active=false;car.cleared=null;car.blocker=null;car.trip++;
          car.timer=car.gap*(.55+.9*hash(car.id+':'+car.trip));
        }else place(car,car.s);
      }
    }

    /* ---------- Households: garage doors, driveways and visitors ----------
       Each home with a mapped driveway next to a modeled lane gets one household vehicle. Residents
       leave through the garage door, pull out when the lane is clear and drive off the map; later a
       vehicle comes back along the same street, slows, turns in, pauses, the door opens and it pulls
       in before the door closes. Visitors pull up the driveway, park and back out again. All timings
       are estimates. */
    const households=[];
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
    const unitVec=(a,b)=>{const l=gapBetween(a,b)||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];};
    const nudge=(p,v,d)=>[p[0]+v[0]*d,p[1]+v[1]*d];
    const rightOf=yaw=>[-Math.cos(yaw),Math.sin(yaw)];
    function round(points,passes=3){
      let pts=points;
      for(let k=0;k<passes;k++){
        const out=[pts[0]];
        for(let i=0;i<pts.length-1;i++){
          const p=pts[i],q=pts[i+1];
          out.push([p[0]*.75+q[0]*.25,p[1]*.75+q[1]*.25],[p[0]*.25+q[0]*.75,p[1]*.25+q[1]*.75]);
        }
        out.push(pts.at(-1));pts=out;
      }
      return pts;
    }
    const nearestStation=(track,point)=>{
      let best=0,gap=Infinity;
      for(let d=0;d<=track.length;d+=.75){const p=track.sample(d),g=Math.hypot(p.x-point[0],p.y-point[1]);if(g<gap){gap=g;best=d;}}
      return best;
    };
    homes.forEach((def,index)=>{
      const D=def.door,S=def.out,ahead=def.ahead;
      let best=null;
      for(const info of roadInfos){const near=info.road.stationNear(S);if(!best||near.d<best.near.d)best={info,near};}
      if(!best||best.near.d>16)return;
      const {info,near}=best,{road}=info,s0=near.s;
      if(s0<100||s0>road.track.length-80)return;
      const len=gapBetween(D,S),dir=unitVec(D,S);
      if(len<22||dot(ahead,dir)<.9)return;
      const L0=road.track.sample(s0),right=rightOf(L0.yaw);
      const mS=dot([S[0]-L0.x,S[1]-L0.y],right);
      if(mS<-1.5)return;
      const lane=ds=>{const p=road.track.sample(s0+ds);return [p.x,p.y];};
      const lat=(ds,share)=>nudge(lane(ds),right,mS*share);
      const G=nudge(D,ahead,-11),Pw=nudge(D,ahead,15),Pw2=nudge(D,ahead,25),Pk=nudge(D,dir,clamp(len*.55,11,len-9));
      const approach=[lane(-48),lane(-34),lat(-22,.02),lat(-14,.14),lat(-7,.44),lat(-2,.77)];
      const leave=[lat(2,.77),lat(7,.44),lat(14,.14),lat(22,.02),lane(34),lane(46)];
      const h={id:def.id??index,index,door:D,out:S,ahead,dir,len,road,info,s0,L0,right,mS,looks:def.looks,
        doorColor:def.doorColor,A:nudge(D,[-ahead[1],ahead[0]],8),B:nudge(D,[-ahead[1],ahead[0]],-8),
        inRes:makeTrack(round([...approach,S,...(len>32?[Pw2]:[]),Pw])),inVis:makeTrack(round([...approach,S,Pk])),
        enter:makeTrack([Pw,D,G]),out2:makeTrack(round([G,D,nudge(D,ahead,10),S,...leave])),
        turnAt:s0-48,visitShare:def.visitShare??.11,base:def.base??2100,
        state:'home',timer:0,t:0,st:0,prev:'',n:0,open:0,doorTo:0,role:'resident',blocked:0};
      h.uS={out:nearestStation(h.out2,S),inVis:nearestStation(h.inVis,S),inRes:nearestStation(h.inRes,S),enter:-99};
      h.holdOut=h.uS.out-9;h.holdBack=h.uS.inVis-8.5;
      const look=h.looks[Math.floor(hash(h.id+':rl')*h.looks.length)];
      h.car={id:'h'+h.id,home:h,kind:'car',look,hl:bodyHalf(look),size:bodyHalf(look)/7.15,seed:hash('h'+h.id),
        temper:.92+.1*hash('t'+h.id),active:false,hidden:true,mode:'idle',road,s:0,v:0,u:0,odo:0,x:D[0],y:D[1],yaw:0,
        crossings:info.crossings,stops:info.stops,wait:0,cleared:null,blocker:null,cause:null,stuck:0,ghost:0,
        profile:'local',track:h.out2,uS:0,reverse:false,cruise:6.5};
      cars.push(h.car);households.push(h);
    });
    const homeDelay=h=>h.base*(.35+1.3*hash(h.id+':d'+h.n));
    const awayDelay=h=>240+1100*hash(h.id+':a'+h.n);
    const alongDoor=(h,car)=>(car.x-h.door[0])*h.ahead[0]+(car.y-h.door[1])*h.ahead[1];
    function setLook(car,h,visit){
      const look=h.looks[Math.floor(hash(h.id+(visit?':vl'+h.n:':rl'))*h.looks.length)];
      car.look=look;car.hl=bodyHalf(look);car.size=car.hl/7.15;
    }
    function putOnTrack(car,u){
      const p=car.track.sample(u);
      car.u=u;car.x=p.x;car.y=p.y;car.yaw=p.yaw;
    }
    function sleepHousehold(h){
      const car=h.car;
      Object.assign(car,{active:false,hidden:true,mode:'idle',v:0,turnAt:undefined});
      Object.assign(h,{state:'home',doorTo:0,timer:homeDelay(h),t:0,blocked:0});
    }
    function resetHouseholds(){
      for(const h of households){
        sleepHousehold(h);h.open=0;h.n=0;h.prev='';
        const r=hash(h.id+':init'),r2=hash(h.id+':init2');
        if(r<.1){h.state='away';h.timer=r2*180;h.role='resident';}
        else if(r<.14){
          // A visitor already parked in the driveway.
          h.role='visit';h.state='parked';h.timer=40+r2*320;
          setLook(h.car,h,true);
          Object.assign(h.car,{active:true,hidden:false,mode:'path',track:h.inVis,uS:h.uS.inVis,reverse:false,v:0});
          putOnTrack(h.car,h.inVis.length);
        }else h.timer=r2*h.base;
      }
    }
    // The stretch of lane in front of a driveway must be free of traffic for a safe turn.
    function laneClear(h,car,solid,env,exiting){
      const L=h.L0,tx=Math.sin(L.yaw),ty=Math.cos(L.yaw),r=h.right;
      const limit=h.road.limit(h.s0),behind=45+limit*(exiting?3.4:4.4),front=exiting?22:36;
      for(const o of solid){
        if(o===car)continue;
        const dx=o.x-L.x,dy=o.y-L.y;
        if(Math.abs(dx)>280||Math.abs(dy)>280)continue;
        const a=dx*tx+dy*ty,l=Math.abs(dx*r[0]+dy*r[1]);
        if(l<11&&a>-behind&&a<front&&(Math.cos(o.yaw-L.yaw)>0||o.v<.3))return false;
      }
      return !(env.player&&gapBetween([env.player.x,env.player.y],[L.x,L.y])<32);
    }
    // Obstacles in front of a vehicle on a driveway: the explorer, people on foot, other vehicles.
    function pathBlocked(car,sign,solid,env,shown){
      const fx=Math.sin(car.yaw)*sign,fy=Math.cos(car.yaw)*sign,rx=-fy,ry=fx;
      const reach=car.hl+2.2+car.v*1.1,wide=car.size*3.5+.9;
      const hit=(x,y,rad)=>{
        const dx=x-car.x,dy=y-car.y;
        if(Math.abs(dx)>40||Math.abs(dy)>40)return false;
        const a=dx*fx+dy*fy;
        return a>0&&a<reach+rad&&Math.abs(dx*rx+dy*ry)<wide+rad;
      };
      if(env.player&&hit(env.player.x,env.player.y,1.5))return 'player';
      for(const g of groups)if(!g.atHome&&shown(g)&&hit(g.x,g.y,1.4+(g.people.length>1?1.1:0)))return 'walker';
      for(const o of solid)if(o!==car&&o.mode==='path'&&hit(o.x,o.y,2.8))return 'vehicle';
      return '';
    }
    function driveStep(car,h,dt,env,solid,shown,goal){
      const sign=car.reverse?-1:1;
      const remain=Math.max(0,(goal-car.u)*sign);
      let top=Math.min(car.reverse?3.6:car.cruise,Math.sqrt(2*2.2*remain)+.15);
      if(Math.abs(car.u-car.uS)<13)top=Math.min(top,car.reverse?3:4.4);
      const why=pathBlocked(car,sign,solid,env,shown);
      if(why){top=0;if(why==='player'||why==='walker')h.st=0;}
      car.v+=clamp(top-car.v,-8*dt,2.6*dt);
      if(remain<.05)car.v=0;
      const move=Math.min(car.v*dt,remain);
      car.u+=sign*move;car.odo+=sign*move;
      const p=car.track.sample(car.u);
      car.x=p.x;car.y=p.y;car.yaw=p.yaw;
      return remain-move<.12&&car.v<.3;
    }
    function toLane(car,h,s,v){
      Object.assign(car,{mode:'lane',road:h.road,crossings:h.info.crossings,stops:h.info.stops,s,v,reverse:false,
        wait:0,cleared:null,blocker:null,cause:null,stuck:0,ghost:0});
      place(car,s);
    }
    // Called by the lane code when a returning vehicle reaches its driveway.
    function beginDrive(car){
      const h=car.home;
      Object.assign(car,{mode:'path',track:h.role==='visit'?h.inVis:h.inRes,uS:h.role==='visit'?h.uS.inVis:h.uS.inRes,
        reverse:false,cruise:7.5,turnAt:undefined,v:Math.min(car.v,8)});
      putOnTrack(car,0);
      h.state='in-drive';
    }
    // Called by the lane code when a departing vehicle drives off the end of the mapped street.
    function finishLane(car){
      const h=car.home;
      car.active=false;car.mode='idle';car.hidden=true;
      if(h.state==='out-road'){
        if(h.role==='visit'){h.state='home';h.timer=homeDelay(h)*.8;}
        else{h.state='away';h.timer=awayDelay(h);}
      }else sleepHousehold(h);
    }
    function stepHouseholds(dt,env,shown){
      const solid=cars.filter(c=>c.active&&!c.hidden&&shown(c)&&!env.held.has(c.id));
      const cap=env.cap??Infinity,rate=env.trips??1;
      let live=solid.length;
      for(const h of households){
        const car=h.car;
        h.open+=clamp(h.doorTo-h.open,-dt/1.7,dt/1.9);
        if(h.state!==h.prev){h.prev=h.state;h.st=0;}else h.st+=dt;
        const boost=env.focus&&gapBetween([env.focus.x,env.focus.y],h.door)<430?2.2:1;
        if(h.st>({'exit-drive':170,'in-drive':170,enter:80,backing:150,'in-road':420,'open-out':25,'wait-door':25,
          'out-road':420,'close-in':25})[h.state]){sleepHousehold(h);continue;}
        if(env.held.has(car.id)){car.v=0;continue;}
        switch(h.state){
          case 'home':
            h.timer-=dt*rate*boost;
            if(h.timer>0||live>=cap)break;
            if(env.player&&gapBetween([env.player.x,env.player.y],h.door)<10)break;
            h.n++;
            if(hash(h.id+':v'+h.n)<h.visitShare){h.role='visit';h.state='pending';}
            else{h.role='resident';h.state='open-out';h.doorTo=1;}
            break;
          case 'open-out':
            if(h.open<.97||live>=cap)break;
            setLook(car,h,false);
            Object.assign(car,{active:true,hidden:true,mode:'path',track:h.out2,uS:h.uS.out,reverse:false,cruise:6.5,v:0,odo:0});
            putOnTrack(car,0);h.state='exit-drive';live++;
            break;
          case 'exit-drive':{
            const clear=laneClear(h,car,solid,env,true);
            const goal=car.u<h.holdOut+.3&&!clear?h.holdOut:car.track.length;
            const done=driveStep(car,h,dt,env,solid,shown,goal);
            car.hidden=alongDoor(h,car)<-9;
            if(!car.hidden&&alongDoor(h,car)>9)h.doorTo=0;
            const near=car.u>car.track.length-16?h.road.stationNear([car.x,car.y]):null;
            if(done&&goal===car.track.length||near&&near.d<1.6){
              h.doorTo=0;h.state='out-road';
              toLane(car,h,near?near.s:h.s0+46,Math.max(car.v,2));
            }
            break;}
          case 'away':
            h.timer-=dt*rate*boost;
            if(h.timer<=0){h.role='resident';h.state='pending';}
            break;
          case 'pending':{
            const ss=Math.max(0,h.s0-340),sp=h.road.track.sample(ss);
            if(live<cap&&!solid.some(o=>Math.hypot(o.x-sp.x,o.y-sp.y)<60)&&
              !(env.player&&Math.hypot(env.player.x-sp.x,env.player.y-sp.y)<230)){
              h.t=0;
              setLook(car,h,h.role==='visit');
              Object.assign(car,{active:true,hidden:false,odo:0,turnAt:h.turnAt});
              toLane(car,h,ss,h.road.limit(ss)*.9);
              h.state='in-road';live++;
            }else{h.t+=dt;if(h.t>240)sleepHousehold(h);}
            break;}
          case 'in-drive':
            if(driveStep(car,h,dt,env,solid,shown,car.track.length)){
              if(h.role==='visit'){h.state='parked';h.timer=60+300*hash(h.id+':s'+h.n);}
              else{h.state='wait-door';h.t=0;}
            }
            break;
          case 'wait-door':
            h.t+=dt;
            if(h.t>.7)h.doorTo=1;
            if(h.open>=.97){Object.assign(car,{track:h.enter,uS:h.uS.enter,cruise:4.2});putOnTrack(car,0);h.state='enter';}
            break;
          case 'enter':
            driveStep(car,h,dt,env,solid,shown,car.track.length);
            if(alongDoor(h,car)<-9){
              Object.assign(car,{active:false,hidden:true,mode:'idle',v:0});
              h.doorTo=0;h.state='close-in';
            }
            break;
          case 'close-in':
            if(h.open<=.03){h.state='home';h.timer=homeDelay(h);}
            break;
          case 'parked':
            h.timer-=dt*boost;
            if(h.timer<=0&&laneClear(h,car,solid,env,false))Object.assign(car,{reverse:true}),h.state='backing';
            break;
          case 'backing':{
            const clear=laneClear(h,car,solid,env,false);
            const goal=car.u>h.holdBack-.3&&!clear?h.holdBack:0;
            driveStep(car,h,dt,env,solid,shown,goal);
            const near=car.u<h.holdBack-3?h.road.stationNear([car.x,car.y]):null;
            if(near&&near.d<.9){h.state='out-road';toLane(car,h,near.s,0);}
            break;}
        }
      }
    }
    function doors(){
      return households.filter(h=>h.open>.01).map(h=>({id:h.id,a:h.A,b:h.B,out:h.ahead,open:h.open,color:h.doorColor}));
    }

    const none=new Set();
    function advance(dt,env,shown){stepGroups(dt,env,shown);stepCars(dt,env,shown);stepHouseholds(dt,env,shown);}
    /* Optional `density` scales the scene: carScale per street type (0 to 1), walkerScale (0 to 1),
       trips (1 is the busiest hour), cap (most vehicles at once), hour (0 to 24, for lights) and
       focus ({x,y}: where the viewer is, so nearby homes are a little livelier). Omitted, it is the
       busy-hour scene with no cap. */
    function sample(time,layers,{player=null,held=none,paused=none,density={}}={}){
      const walkerScale=(density.walkerScale??1)*.75;
      clockNow=time;
      const shown=item=>Boolean(layers[item.layer||'streets'])&&!(item.walker&&item.rank>walkerScale);
      const env0={held,paused,carScale:density.carScale,cap:density.cap,trips:density.trips,focus:density.focus};
      if(last===null||time<last-.01||time-last>3){
        const from=Math.max(0,time-(time?8:0));
        reset(from,env0);
        for(let t=from;t<time-1e-9;t+=.1)advance(Math.min(.1,time-t),{...env0,player:null,held:none,paused:none},shown);
        last=time;
      }else if(time>last){
        const steps=Math.ceil((time-last)/.1),dt=(time-last)/steps;
        for(let i=0;i<steps;i++)advance(dt,{...env0,player},shown);
        last=time;
      }
      // Headlights follow the shared sky (world-env.js): on after dark and in heavy rain or fog, so the lamps
      // on the car bodies agree with the glows and road beams drawn by world-env3d.js.
      const env=typeof WorldEnv!=='undefined'?WorldEnv.get():null;
      const actors=[],night=env?Boolean(env.headlights):density.hour!==undefined&&(density.hour<6.5||density.hour>=19.5);
      for(const car of cars){
        if(!car.active||car.hidden||!shown(car))continue;
        actors.push({x:car.x,y:car.y,yaw:car.yaw,kind:car.kind,...car.look,speed:car.v,moving:Math.abs(car.v)>.3,
          id:car.id,group:car.id,lights:night&&car.kind==='car',braking:car.kind==='car'&&braking(car),drive:Boolean(car.home&&car.mode==='path'),
          step:(car.home?car.odo:car.s)*(car.kind==='bike'?1.35:1)});
      }
      for(const g of groups){
        if(!shown(g)||g.atHome)continue;
        const turning=g.pause&&!g.loop?clamp(g.pause/2,0,1)*Math.PI:0;
        const side=keepSide(g)+g.shift,limit=(g.half??3.5)+(g.blocked>3.5?4.8:1.6);
        g.people.forEach((person,i)=>{
          const {offset=0,along=0}=person;
          const at=g.s+along*g.dir;
          const state=g.track.sample(g.loop?wrap(at,g.track.length):at,clamp(side+offset,-limit,limit),g.dir);
          actors.push({...state,yaw:state.yaw+turning,kind:g.kind,color:g.color,variant:g.variant,...person,
            dog:i===0&&g.kind==='walk'&&g.people.length===1&&hh(g.id+'dog')<.2,
            id:g.id+'-'+i,group:g.id,speed:g.v,moving:g.v>.25,step:g.walked*(g.kind==='bike'?1.35:2.7)+i*1.8});
        });
      }
      return actors;
    }
    return {sample,cars,groups,households,doors,crossings:crossingList,get crossingState(){return crossingState;}};
  }

  // Brake lights: stopped or creeping (stop signs, driveways), or clearly slower than a moment ago.
  function braking(car){
    const v=Math.abs(car.v),seen=car.vSeen??v;
    car.vSeen=seen+(v-seen)*.12;
    return v<1.5||v<seen-.8;
  }
  // world-env3d.js listens here for the lamps of each lit car as it is drawn (positions in plan feet, z up).
  let lampSink=null;
  function setLampSink(fn){lampSink=fn}
  // Small stable hash (0 to 1) of a name, for per-person looks and blink timing; `clockNow` is the activity clock.
  const hh=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;};
  let clockNow=0;
  const dogCoats=[['#c9a25f','#a8823f','#e3c88e'],['#7a5638','#5a3d27','#a58364'],['#38322f','#25211f','#6b625b'],['#e4ddd0','#c4b9a6','#f4efe6'],['#9a6a3c','#7b5128','#d6b07a']];
  function drawActor(actor,put,terrain,reduced){
    const {x,y,yaw,kind,color,step,scale=1,variant,far=false}=actor;
    // Poses used by the hill and rooftop folk (hill-folk.js): sit, ride, cheer, climb, balance, toss, putt, drink.
    // `dz` lowers the body (seated figures); `clock` is the activity time in seconds.
    const pose=actor.pose,clock=actor.clock??clockNow;
    let dz=0;
    const s=Math.sin(yaw),c=Math.cos(yaw),z0=terrain(x,y)+(actor.bumpLift||0);
    const tilt=actor.bumpTilt||0,tiltSin=Math.sin(tilt),tiltCos=Math.cos(tilt);
    const pivot=kind==='car'?2.3:2.8;
    function face(points,tint){
      put(points.map(([r,f,zz])=>{
        const z=zz+dz;
        const forward=tilt?f*tiltCos-(z-pivot)*tiltSin:f;
        const height=tilt?pivot+f*tiltSin+(z-pivot)*tiltCos:z;
        return [x+(-r*c+forward*s)*scale,y+(r*s+forward*c)*scale,z0+height*scale];
      }),tint);
    }
    function box(r,f,w,d,lo,hi,tint){
      const a=[r-w/2,f-d/2],b=[r+w/2,f-d/2],e=[r+w/2,f+d/2],g=[r-w/2,f+d/2];
      const ring=[a,b,e,g];
      for(const [i,p] of ring.entries()){
        const q=ring[(i+1)%4];
        face([[...p,lo],[...q,lo],[...q,hi],[...p,hi]],i%2?tint[0]:tint[1]);
      }
      face(ring.map(p=>[...p,hi]),tint[0]);
    }
    function segment(a,b,r,tint){
      const [x,y,z]=a,[u,v,h]=b;
      face([[x-r,y,z],[x+r,y,z],[u+r,v,h],[u-r,v,h]],tint);
      face([[x,y-r,z],[x,y+r,z],[u,v+r,h],[u,v-r,h]],tint);
    }
    if(kind==='car'){
      const sedan=variant==='sedan',wagon=variant==='wagon';
      // Larger shapes: tall SUVs, mid-size crossovers and minivans (feet, before the vehicle's own scale).
      const big={suv:{w:3.4,l:8.2,belt:3.95,roof:6.1,rear:-4.9,front:2.9},
        crossover:{w:3.22,l:7.55,belt:3.7,roof:5.7,rear:-4.4,front:2.5},
        minivan:{w:3.3,l:8,belt:3.85,roof:5.95,rear:-5.1,front:3.5}}[variant];
      const w=big?big.w:sedan?2.96:3.14,l=big?big.l:variant==='compact'?6.4:7.15;
      const belt=big?big.belt:sedan?2.93:3.44,roof=big?big.roof:sedan?4.45:wagon?5.45:4.95;
      const rear=big?big.rear:sedan?-2.1:-3.9,front=big?big.front:sedan?1.86:2.1;
      const stretch=big?l-7.15:0,glassRear=-4.75-stretch,glassFront=4.4+stretch;
      const glass=far?'#607681':'#536b78',outer=w-.22,inner=w-.64;
      box(0,0,w*2,l*2,.8,belt,[color,color]);
      face([[-outer,glassRear,belt],[outer,glassRear,belt],[inner,rear,roof],[-inner,rear,roof]],glass);
      face([[-outer,glassFront,belt],[outer,glassFront,belt],[inner,front,roof],[-inner,front,roof]],glass);
      for(const side of [-1,1]){
        face([[side*outer,glassRear,belt],[side*outer,glassFront,belt],[side*inner,front,roof],[side*inner,rear,roof]],glass);
        if(far)continue;
        for(const f of [-4.45-stretch*.85,4.4+stretch*.85]){
          wheel(side*(w+.016),f,1.03);
          const a=step*1.17;
          segment([side*(w+.024),f,1.07],
            [side*(w+.024),f+Math.sin(a)*.65,1.07+Math.cos(a)*.65],.035,'#a7adad');
        }
        const lamp=actor.lights?'#fff6c4':'#eae6ca',tail=actor.lights?'#ff5a4a':'#b24237';
        box(side*(w-.73),l+.015,1.14,.12,belt-.75,belt-.47,[lamp,lamp]);
        if(actor.lights)box(side*(w-.73),l+.2,.9,.18,belt-.7,belt-.5,['#fffbe0','#fffbe0']);
        box(side*(w-.72),-l-.015,1.07,.12,belt-.72,belt-.42,[tail,tail]);
      }
      face([[-inner,rear,roof],[inner,rear,roof],[inner,front,roof],[-inner,front,roof]],color);
      if(actor.lights&&lampSink){
        const at=(r,f,z)=>{
          const forward=tilt?f*tiltCos-(z-pivot)*tiltSin:f,height=tilt?pivot+f*tiltSin+(z-pivot)*tiltCos:z;
          return [x+(-r*c+forward*s)*scale,y+(r*s+forward*c)*scale,z0+height*scale];
        };
        lampSink({x,y,fx:s,fy:c,scale,braking:Boolean(actor.braking),
          heads:[-1,1].map(side=>at(side*(w-.73),l+.32,belt-.6)),tails:[-1,1].map(side=>at(side*(w-.72),-l-.12,belt-.57))});
      }
      return;
    }
    function wheel(side,f,radius){
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
        face([[side,f+Math.cos(a)*radius,radius+.04+Math.sin(a)*radius],
          [side,f+Math.cos(b)*radius,radius+.04+Math.sin(b)*radius],
          [side,f+Math.cos(b)*radius*.84,radius+.04+Math.sin(b)*radius*.84],
          [side,f+Math.cos(a)*radius*.84,radius+.04+Math.sin(a)*radius*.84]],'#323b3b');
      }
    }
    const parked=kind==='parked',cycling=kind==='bike'||parked;
    const swing=reduced||actor.moving===false?0:Math.sin(step),shift=cycling?.58:0;
    const shirt=[color,color],pants=actor.pants||'#384550',skin=actor.skin||'#c39879';
    const seated=pose==='sit'||pose==='ride';
    if(pose==='sit')dz=(actor.seat??2)-2.79;
    else if(pose==='ride')dz=-1.9;
    if(pose==='ride'){
      const keep=dz,tube=actor.tube||'#e9795a';
      dz=0;
      for(const [r,f,w,d] of [[0,-1.2,2.8,.8],[0,1.2,2.8,.8],[-1.2,0,.8,1.6],[1.2,0,.8,1.6]])box(r,f,w,d,0,.85,[tube,tube]);
      dz=keep;
    }
    if(far&&!cycling){
      if(seated){
        const keep=dz,S=pose==='sit'?actor.seat??2:1.1;
        dz=0;box(0,.7,.73,1.5,S-.1,S+.3,[pants,pants]);
        if(pose==='sit')box(0,1.3,.6,.5,.1,S,[pants,pants]);
        dz=keep;
      }else box(0,0,.73,.54,.15,2.95,[pants,pants]);
      box(0,0,1.02,.62,2.9,4.66,shirt);
      box(0,0,.56,.54,4.65,5.55,[skin,skin]);
      return;
    }
    if(cycling){
      wheel(0,-1.75,1.03);wheel(0,1.85,1.03);
      for(const [a,b] of [[[-.02,-1.75,1.08],[0,-.52,2.96]],[[0,-.52,2.96],[0,.07,1.07]],
        [[0,.07,1.07],[0,-1.75,1.08]],[[0,.07,1.07],[0,1.38,2.87]],
        [[0,1.38,2.87],[0,1.85,1.08]],[[0,1.38,2.87],[0,1.68,3.42]]])segment(a,b,.058,'#59766b');
      segment([-.68,1.62,3.43],[.68,1.62,3.43],.063,'#414949');
      box(0,-.52,.60,.67,2.94,3.06,['#333c3b','#333c3b']);
    }
    if(parked)return;
    box(0,shift*.4,.94,.61,cycling?2.92:2.83,cycling?4.31:4.72,shirt);
    box(0,shift,.56,.53,cycling?4.30:4.67,cycling?4.91:5.49,[skin,'#ab8168']);
    const hair=actor.hair||'#473a35',hairTint=[hair,actor.hair||'#3b3432'],style=cycling?-1:Math.floor(hh(actor.id+'hs')*8);
    if(cycling)box(0,shift,.61,.57,4.75,5.08,['#9a995f','#807c52']);
    else if(style===2)box(0,shift,.58,.55,5.43,5.55,hairTint);
    else if(style===6){
      const hat=actor.pants||'#384550';
      box(0,shift,.64,.6,5.33,5.64,[hat,hat]);box(0,shift+.42,.6,.36,5.33,5.4,[hat,hat]);
    }else if(style===7)box(0,shift,.84,.78,5.15,5.85,hairTint);
    else box(0,shift,.61,.57,5.36,5.61,hairTint);
    // A friendly Mii-like face on the front of the head: big dark eyes with a glint, rosy cheeks, a smile.
    {
      const h0=cycling?4.30:4.67,h1=cycling?4.91:5.49,H=h1-h0,fy=shift+.272;
      const quad=(r,z,w,h,tint,o=0)=>face([[r-w/2,fy+o,z],[r+w/2,fy+o,z],[r+w/2,fy+o,z+h],[r-w/2,fy+o,z+h]],tint);
      const ink='#2a2220',glint='#f4eee6',blush=actor.blush||'#e79a8c';
      if(style===0||style===1||style===3||style===4||style===5)box(0,shift+.2,.60,.2,h1-.17*H-.06,h1-.02,hairTint);
      if(style===3){segment([0,shift-.3,5.3],[0,shift-.78,4.55],.12,hair);box(0,shift-.3,.16,.1,5.2,5.4,['#d65b7a','#d65b7a']);}
      if(style===4){box(0,shift-.22,.62,.16,4.35,5.4,hairTint);for(const sd of [-1,1])box(sd*.3,shift-.02,.1,.5,4.7,5.4,hairTint);}
      if(style===5){box(0,shift-.26,.62,.1,4.85,5.4,hairTint);for(const sd of [-1,1])box(sd*.3,shift,.1,.54,4.85,5.4,hairTint);}
      const blink=(clockNow+hh(actor.id+'b')*9)%3.8<.15,specs=hh(actor.id+'g')<.3,rim=hh(actor.id+'r')<.5?'#3b3f4a':'#a8493c';
      const eyeZ=h0+H*.50,eyeH=.13*H+.03,o=specs?.014:.002;
      if(specs){
        for(const side of [-1,1]){quad(side*.145,eyeZ-.02,.16,eyeH+.07,rim,.004);quad(side*.145,eyeZ-.005,.125,eyeH+.04,'#c4dde6',.008);}
        quad(0,eyeZ+.06,.08,.03,rim,.008);
      }
      for(const side of [-1,1]){
        if(blink)quad(side*.145,eyeZ+eyeH*.35,.095,.025,ink,o);
        else{quad(side*.145,eyeZ,.095,eyeH,ink,o);quad(side*.145+.018,eyeZ+eyeH*.5+.015,.04,.04,glint,o+.002);}
        quad(side*.215,h0+H*.27,.095,.10*H,blush);
        quad(side*.105,h0+H*.235,.035,.05,ink);
      }
      quad(0,h0+H*.19,.14,.035,ink);
    }
    if(actor.dog&&!cycling){
      const [coat,dark,snout]=dogCoats[Math.floor(hh(actor.id+'dc')*dogCoats.length)],ink='#2a2220';
      const R=-1.6,F=.9,sw=reduced||actor.moving===false?0:Math.sin(step*1.7),tint=[coat,dark];
      box(R,F,.62,1.5,1.05,1.75,tint);
      for(const sx of [-1,1])for(const sy of [-1,1]){
        const l=(sx*sy>0?1:-1)*sw;
        segment([R+sx*.2,F+sy*.5,1.1],[R+sx*.2,F+sy*.5+l*.38,.05],.09,dark);
      }
      box(R,F+1.0,.5,.55,1.55,2.15,tint);box(R,F+1.38,.28,.32,1.56,1.84,[snout,snout]);
      box(R,F+1.55,.13,.05,1.74,1.84,[ink,ink]);
      for(const sd of [-1,1]){
        box(R+sd*.13,F+1.28,.07,.04,1.9,1.99,[ink,ink]);
        box(R+sd*.3,F+.95,.1,.3,1.68,2.18,[dark,dark]);
      }
      segment([R,F-.75,1.7],[R+Math.sin(step*3.3+1)*.22,F-1.12,2.25],.07,coat);
      segment([-.61,swing*.46,3.3],[R,F+.5,1.75],.03,'#a03a2f');
    }
    // A bent arm from the shoulder to a hand position (person-local feet), plus a held cup when asked.
    function armTo(side,hand,bend=.2){
      const sh=[side*.52,0,4.55],el=[(sh[0]+hand[0])/2+side*.14,(sh[1]+hand[1])/2-.08,(sh[2]+hand[2])/2-bend];
      segment(sh,el,.12,color);segment(el,hand,.105,skin);
      box(hand[0],hand[1],.2,.2,hand[2]-.1,hand[2]+.1,[skin,skin]);
    }
    const cup=h=>{const t=actor.cup||'#d9a441';box(h[0],h[1]+.05,.21,.21,h[2]-.02,h[2]+.3,[t,t]);};
    const sipping=period=>{const p=((clock+hh(actor.id+'sip')*period)%period)/1.7;return p<1?Math.sin(Math.PI*p):0;};
    function posedArm(side){
      const ph=hh(actor.id+'arm')*20;
      switch(pose){
        case 'cheer':case 'ride':{
          const w=Math.sin(clock*(pose==='ride'?5:8)+ph+side*1.7)*.25;
          armTo(side,[side*.66+w*.5,.15,6.0+w*.6],.2);return true;
        }
        case 'climb':{
          const k=Math.sin(step*.5+(side>0?0:Math.PI));
          armTo(side,[side*.42,.8,5.0+.9*k],.1);return true;
        }
        case 'balance':armTo(side,[side*2.0,0,4.5+Math.sin(clock*1.6+ph+side)*.15],0);return true;
        case 'putt':{
          armTo(side,[side*.1,.7,3.3],.1);
          if(side===1){
            const a=actor.aim??.05,head=[.1+Math.sin(a)*3.1,.7,3.3-Math.cos(a)*3.1];
            segment([.1,.7,3.3],head,.035,'#b9bdbd');
            box(head[0],head[1],.55,.25,Math.max(.04,head[2]-.08),head[2]+.1,['#7f8686','#6f7676']);
          }
          return true;
        }
        case 'toss':{
          if(side!==1){armTo(side,[-.5,.4,3.7],.2);return true;}
          const p=actor.aim??0;
          const hand=p<.55?[.45+.05*p,.5-.9*p/.55,3.4+1.5*p/.55]:p<.72?[.45,-.4+1.7*(p-.55)/.17,4.9-.3*(p-.55)/.17]
            :[.45,1.3-.9*(p-.72)/.28,4.6-1.2*(p-.72)/.28];
          armTo(side,hand,.1);
          if(p<.72){const b=actor.bag||'#c8443c';box(hand[0],hand[1]+.1,.38,.38,hand[2]+.05,hand[2]+.22,[b,b]);}
          return true;
        }
        case 'drink':{
          if(side!==1)return false;
          const k=sipping(10),hand=[.4-.15*k,.55+.1*k,3.4+1.5*k];
          armTo(side,hand,.15);cup(hand);return true;
        }
      }
      return false;
    }
    for(const side of [-1,1]){
      const gait=swing*side;
      if(seated){
        const keep=dz;
        dz=0;
        if(pose==='sit'){
          const S=actor.seat??2,hip=S+.19,reach=1.25+Math.max(0,hip-1.6)*.5;
          segment([side*.23,0,hip],[side*.24,1.25,hip],.19,pants);
          segment([side*.24,1.25,hip],[side*.24,reach,.2],.125,pants);
          box(side*.24,reach+.1,.30,.54,.04,.22,['#3e4342','#303634']);
        }else{
          segment([side*.23,0,1.0],[side*.23,2.6,1.25],.17,pants);
          box(side*.23,2.75,.30,.54,1.1,1.4,['#3e4342','#303634']);
        }
        dz=keep;
        if(pose==='sit'){
          // Hands rest on the table; the right hand lifts a cup now and then.
          const rest=(actor.table??3)+.12-dz,k=side===1?sipping(9):0;
          const hand=[side*.34-k*.1,1.15-.65*k,rest+k*1.5];
          armTo(side,hand,.25);
          if(side===1)cup(hand);
        }else posedArm(side);
        continue;
      }
      if(cycling){
        const ankle=[side*.40,gait*.38,1.12+Math.cos(step+(side===1?0:Math.PI))*.38];
        const knee=[side*.39,.48+gait*.33,2.12+gait*.29];
        segment([side*.29,-.14,3.12],knee,.18,pants);
        segment(knee,ankle,.125,pants);
        if(side===1&&actor.waving>0){
          const palm=[.85+Math.sin(actor.waving*19)*.13,.92,4.68];
          segment([.43,.22,4.12],[.79,.56,4.15],.12,color);
          segment([.79,.56,4.15],palm,.10,skin);
        }else segment([side*.44,.22,4.12],[side*.60,1.54,3.38],.125,color);
      }else{
        const foot=[side*.235,gait*.75,.08+Math.max(0,gait)*.26];
        const knee=[side*.24,gait*.49,1.5+Math.max(0,gait)*.18];
        segment([side*.23,0,2.98],knee,.19,pants);
        segment(knee,foot,.125,pants);
        box(foot[0],foot[1]+.105,.30,.54,foot[2]-.04,foot[2]+.18,['#3e4342','#303634']);
        if(side===1&&actor.waving>0){
          const palm=[.90+Math.sin(actor.waving*22)*.19,.27,5.32];
          segment([.51,0,4.56],[.84,.14,4.7],.13,color);
          segment([.84,.14,4.7],palm,.105,skin);
          box(palm[0],palm[1],.20,.16,5.24,5.53,[skin,skin]);
          continue;
        }
        if(pose&&posedArm(side))continue;
        segment([side*.52,0,4.55],[side*.61,-gait*.46,3.29],.12,color);
        box(side*.61,-gait*.46,.20,.20,3.12,3.37,[skin,skin]);
      }
    }
    // A ball on the green, for the putter.
    if(pose==='putt'&&actor.ball!==false)box(.55,.7,.2,.2,0,.2,['#f2f0e6','#f2f0e6']);
  }
  function webGL(T){
    const geometry=new T.BufferGeometry();
    const buffers=['position','color'].map(name=>{
      const attribute=new T.BufferAttribute(new Float32Array(600000),3).setUsage(T.DynamicDrawUsage);
      geometry.setAttribute(name,attribute);return attribute;
    });
    // Lamp lenses (lit headlights and taillights) keep their full color at night: the night dimming in
    // world-env3d.js is skipped for them, so they read as lights rather than painted plastic.
    const lampTints=new Set(['#fff6c4','#fffbe0','#ff5a4a','#d9c486']);
    const lamp=new T.BufferAttribute(new Float32Array(buffers[0].count),1).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('aLamp',lamp);
    const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('void main() {','attribute float aLamp;\nvarying float vLamp;\nvoid main() {\n  vLamp=aLamp;');
      shader.fragmentShader=shader.fragmentShader.replace('void main() {','varying float vLamp;\nvoid main() {')
        .replace('outgoingLight*=vec3(envB.x,envB.y,envB.z);','outgoingLight*=mix(vec3(envB.x,envB.y,envB.z),vec3(1.25),vLamp);');
    };
    material.customProgramCacheKey=()=>'activity-lamps';
    const mesh=new T.Mesh(geometry,material);
    mesh.frustumCulled=false;
    const colors=new Map();
    return {mesh,update(draw){
      let count=0;
      draw((ring,tint)=>{
        if(!colors.has(tint))colors.set(tint,new T.Color(tint));
        const glow=lampTints.has(tint)?1:0;
        let {r,g,b}=colors.get(tint);
        // The material is unlit, so shade each face by which way it points: tops brightest, sides a
        // little darker (east-facing a touch lighter), so cars and people read as solid shapes.
        if(!glow&&ring.length>2){
          const [a,p,q]=ring,ux=p[0]-a[0],uy=p[1]-a[1],uz=p[2]-a[2],vx=q[0]-a[0],vy=q[1]-a[1],vz=q[2]-a[2];
          const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);
          if(len>1e-9){const k=.74+.26*Math.abs(nz)/len+.06*Math.abs(nx)/len;r*=k;g*=k;b*=k;}
        }
        for(let i=1;i+1<ring.length;i++)for(const [x,y,z] of [ring[0],ring[i],ring[i+1]]){
          if(count>=buffers[0].count)break;
          lamp.setX(count,glow);
          buffers[0].setXYZ(count,x,z,y);
          buffers[1].setXYZ(count++,r,g,b);
        }
      });
      geometry.setDrawRange(0,count);
      if(count)for(const buffer of [...buffers,lamp]){
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0,count*buffer.itemSize);
        buffer.needsUpdate=true;
      }
    }};
  }
  return {settle,groundStep,bikeSpeed,makeTrack,slicePath,driveRoute,createWorld,drawActor,webGL,setLampSink};
})();
