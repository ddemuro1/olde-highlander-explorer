/* Olde Highlander Explorer: pool-life.js. Loaded in order by index.html; classic script sharing global scope.
   (The playground's swing and slide kids are here too: PoolLife.playground, at the end.)
   People at the clubhouse pool: lap swimmers, neighbors chatting in the shallow end, a game of shoot-around at
   each pool hoop, kids under the splash-pad shower and down the slide, someone doing cannonballs, people on the
   lounge chairs and at the tables, and the splash-pad water running (the shower head and pulsing floor jets).
   There is no lifeguard at this pool. Drawn into the same unlit activity mesh as the walkers
   (drawNeighborhoodActivity in residents.js calls PoolLife.draw), so they show in the 3D view and behind the
   pickleball court. Everything is a function of the activity clock, so a scene is the same for a given time.
   The pool is busiest on warm-looking afternoons: nobody after dark, in rain or snow, or with snow on the ground
   (WorldEnv), and the crowd thins on cloudy days and in the morning and evening. Placement comes from
   amenityModel (amenities.js): pool rings, poolProps (hoops, ladders, slide, spray), chairs and tables. */
'use strict';
const PoolLife=(()=>{
  // A stable 0-1 hash of a name, with a final mix so names differing only in the last letter spread out.
  const hh=text=>{
    let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);
    h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;h=Math.imul(h,3266489909);h^=h>>>16;
    return (h>>>0)/4294967296;
  };
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
  const pick=(list,key)=>list[Math.floor(hh(key)*list.length)%list.length];
  const skins=['#f1c8a6','#e0ac85','#c68b62','#a86f4a','#7c4f33','#5b3a26','#eabd99'];
  const suits=['#d9434d','#2a6fb5','#f2b630','#2f9b8a','#7a4fb0','#e86e9a','#1f3d66','#f07c36','#45a04a','#111a24'];
  const hairs=['#2a211c','#4a3426','#8a5a32','#c9a35b','#6b6157','#1b1715','#a0482c'];
  const caps=['#f4f1e8','#2a6fb5','#d9434d','#f2b630','#111a24'];
  const shirts=['#ecebe4','#5c87b8','#e2a24a','#7aa58a','#c76f6a','#3e4f63'];
  const shade=(hex,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');
  const look=key=>{
    const female=hh(key+'f')<.5,suit=pick(suits,'suit:'+key);
    return {female,skin:pick(skins,key+'k'),suit,top:female?(hh(key+'1')<.3?pick(suits,key+'t'):suit):null,
      hair:pick(hairs,key+'h'),long:female&&hh(key+'l')<.75,cap:hh(key+'c')<.35?pick(caps,key+'cc'):null,
      shades:hh(key+'g')<.4,shirt:pick(shirts,key+'sh')};
  };

  let layout=null;
  function build(){
    const m=amenityModel,{main,mainShallow,splash,splashShelf,peninsula}=m,{hoops,ladders,slide,spray}=m.poolProps;
    const inMain=p=>inside(p,main),inSplash=p=>inside(p,splash)&&!inside(p,peninsula);
    const wet=p=>inMain(p)||inSplash(p);
    // Lap lanes run the long way (north-south) through the deep side of the main pool, short of the hoop.
    const lanes=[-320.5,-315.5,-310.5].map(x=>{
      let a=null,b=null;
      for(let y=1030;y<1084;y+=.5){const ok=inMain([x,y])&&inMain([x-1.5,y])&&inMain([x+1.5,y]);if(ok){if(a===null)a=y;b=y;}}
      return a===null?null:{x,a:a+2.5,b:b-2.5};
    }).filter(Boolean);
    const hoopGames=hoops.map(([hx,hy],i)=>{
      const rim=[hx+.65,hy],dir=wet([hx+6,hy])?1:-1;
      const spots=[[7.5,-2.4],[10.5,1.6]].map(([d,o])=>[rim[0]+dir*d,rim[1]+o]).filter(wet);
      return {rim,dir,spots,key:'hoop'+i};
    }).filter(g=>g.spots.length===2);
    const inward=([x,y])=>{for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]])if(wet([x+dx*4,y+dy*4]))return [dx,dy];return [0,1];};
    const [lx,ly]=ladders[3]||ladders[0],[ix,iy]=inward([lx,ly]);
    const cannon={from:[lx-ix*1.2+iy*3.5,ly-iy*1.2+ix*3.5],to:[lx+ix*6+iy*4,ly+iy*6+ix*4],ladder:[lx+ix*.9,ly+iy*.9],out:[lx-ix*1.2,ly-iy*1.2]};
    if(!wet(cannon.to))cannon.to=[lx+ix*6,ly+iy*6];
    return {wet,inMain,lanes,hoopGames,cannon,slide,spray,
      chairs:m.chairs,tables:m.tables,center:amenities.center,
      waders:[
        {at:[-292.5,1050],n:2,key:'wa'},{at:[-296,1068],n:3,key:'wb'},{at:[-371,1046],n:2,key:'wc'},{at:[-300.5,1088],n:2,key:'wd'}
      ].filter(g=>wet(g.at)),
      floats:[{at:[-366,1083],r:3.2,key:'fa'},{at:[-305,1061],r:2.4,key:'fb'}].filter(f=>wet(f.at)),
      kids:[{at:[-362.6,1052.3],key:'ka'},{at:[-358,1047],key:'kb'},{at:[-369,1056],key:'kc'},{at:[-374,1050],key:'kd'}].filter(k=>inside(k.at,splashShelf)||wet(k.at)),
      // Floor jets on the splash shelf (their spots are a guess; the photos show sprays, not where they stand).
      jets:[[-361,1044.5],[-366.5,1047],[-371.5,1045],[-376,1053],[-370,1058.5]].filter(p=>inside(p,splashShelf))};
  }

  // How busy the pool is, 0 (closed) to 1. Prefers the shared sky; without it, a fair afternoon.
  function busy(){
    const env=typeof WorldEnv!=='undefined'?WorldEnv.get():null;
    const hour=env?env.hour:(typeof neighborhoodHour==='function'?neighborhoodHour():14);
    const open=smooth(9.25,10,hour)*(1-smooth(19.75,20.5,hour));
    if(!env)return open*.8;
    const weather=(1-env.rain)*(1-env.snow)*(1-smooth(.15,.5,env.snowCover))*(1-.45*env.cloud)*(1-.5*env.fog);
    const daypart=.45+.55*smooth(10.5,13,hour)*(1-smooth(17.5,19.5,hour));
    return clamp(open*weather*daypart*(env.day>.2?1:0),0,1);
  }

  // Figure parts shared by the pool and the playground: local frames, heads and upright people.
  function kit(put,near,far){
    // Clip a polygon to the part above the water plane (bodies under water are hidden by the water surface).
    function clip(points,z){
      const out=[];
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length],ia=a[2]>=z,ib=b[2]>=z;
        if(ia)out.push(a);
        if(ia!==ib){const t=(z-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z]);}
      }
      return out;
    }
    // A local frame like drawActor's: r across, f forward (along yaw), z up, from (x,y,z0).
    function rig(x,y,z0,yaw,scale=1,cut=-Infinity){
      const s=Math.sin(yaw),c=Math.cos(yaw);
      return frame(([r,f,z])=>[x+(-r*c+f*s)*scale,y+(r*s+f*c)*scale,z0+z*scale],cut);
    }
    // The same parts through any mapping of local [r,f,z] to the world (a swinging seat, a slide).
    function frame(at,cut=-Infinity){
      function face(points,tint){
        let world=points.map(at);
        if(cut>-Infinity){
          if(world.every(p=>p[2]<cut))return;
          if(world.some(p=>p[2]<cut))world=clip(world,cut);
          if(world.length<3)return;
        }
        put(world,tint);
      }
      function box(r,f,w,d,lo,hi,tint){
        const ring=[[r-w/2,f-d/2],[r+w/2,f-d/2],[r+w/2,f+d/2],[r-w/2,f+d/2]],dark=shade(tint,.8);
        ring.forEach((p,i)=>{const q=ring[(i+1)%4];face([[...p,lo],[...q,lo],[...q,hi],[...p,hi]],i%2?tint:dark);});
        face(ring.map(p=>[...p,hi]),tint);
      }
      function seg(a,b,w,tint){
        const [x0,y0,z0_]=a,[x1,y1,z1]=b;
        face([[x0-w,y0,z0_],[x0+w,y0,z0_],[x1+w,y1,z1],[x1-w,y1,z1]],tint);
        face([[x0,y0-w,z0_],[x0,y0+w,z0_],[x1,y1+w,z1],[x1,y1-w,z1]],shade(tint,.85));
      }
      return {face,box,seg,at};
    }
    // Head with hair or a swim cap, sunglasses or eyes on the front.
    function head(R,p,f,z,key){
      R.box(0,f,.56,.53,z,z+.82,p.skin);
      if(far){R.box(0,f,.6,.56,z+.62,z+.9,p.cap||p.hair);return;}
      if(p.cap){R.box(0,f,.62,.59,z+.5,z+.88,p.cap);}
      else{
        R.box(0,f-.03,.61,.57,z+.69,z+.94,p.hair);
        R.box(0,f-.2,.6,.2,z+.55,z+.8,p.hair);
        if(p.long)R.box(0,f-.26,.58,.14,z-.15,z+.7,p.hair);
      }
      if(!near)return;
      const fy=f+.272,ez=z+.41;
      if(p.shades)R.face([[-.25,fy+.01,ez-.02],[.25,fy+.01,ez-.02],[.25,fy+.01,ez+.13],[-.25,fy+.01,ez+.13]],'#15181b');
      else for(const sd of [-1,1])R.face([[sd*.145-.05,fy,ez],[sd*.145+.05,fy,ez],[sd*.145+.05,fy,ez+.12],[sd*.145-.05,fy,ez+.12]],'#2a2220');
    }
    // Upright figure (standing, wading, kids). `arms` gives each hand [r,f,z] in the local frame.
    function upright(x,y,z0,yaw,p,{scale=1,cut=-Infinity,arms=null,key=''}={}){
      const R=rig(x,y,z0,yaw,scale,cut);
      const legs=p.legs||p.skin;
      if(far)R.box(0,0,.74,.32,0,2.4,legs);else for(const sd of [-1,1])R.box(sd*.22,0,.3,.32,0,2.4,legs);
      R.box(0,0,.94,.6,2.3,3.05,p.suit);
      R.box(0,0,.94,.6,3.0,4.72,p.top||p.skin);
      if(p.female&&!p.top)R.box(0,0,.95,.61,3.75,4.25,p.suit);
      head(R,p,0,4.67,key);
      if(far)return R;
      const hands=arms||[[-.62,.15,2.85],[.62,.15,2.85]];
      [-1,1].forEach((sd,i)=>{
        const sh=[sd*.58,0,4.5],hand=hands[i];
        const elbow=[(sh[0]+hand[0])/2+sd*.12,(sh[1]+hand[1])/2-.05,(sh[2]+hand[2])/2-.08];
        R.seg(sh,elbow,.12,p.sleeve||p.skin);R.seg(elbow,hand,.11,p.skin);
      });
      return R;
    }
    return {clip,rig,frame,head,upright};
  }

  function draw(time,eye,terrain,put,visible=()=>true){
    const level=busy();
    if(level<=.02)return;
    if(!layout)layout=build();
    const L=layout,gap=Math.hypot(eye[0]-L.center[0],eye[1]-L.center[1]),near=gap<160,far=gap>230;
    const water=(x,y)=>terrain(x,y)+.075;
    const {rig,head,upright}=kit(put,near,far);
    function splash(x,y,age,size=1){
      if(age<0||age>1.1||far&&size<.5)return;
      const z=water(x,y)+.09,r0=.4+age*2.6*size,r1=r0+.35*size*(1-age/1.1);
      const ring=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
      ring.forEach(([c,s],i)=>{
        const [c2,s2]=ring[(i+1)%12];
        put([[x+c*r0,y+s*r0,z],[x+c2*r0,y+s2*r0,z],[x+c2*r1,y+s2*r1,z],[x+c*r1,y+s*r1,z]],i%2?'#e9f7f8':'#cdeef2');
      });
      if(age<.7&&!far){
        const up=size*(2.8*age-3.6*age*age)*1.6+.15;
        for(let i=0;i<7;i++){
          const a=i*.9+size,r=.3+age*1.6*size,dx=Math.cos(a)*r,dy=Math.sin(a)*r,h=Math.max(.1,up*(.6+.4*Math.sin(i*2.3)));
          put([[x+dx-.1,y+dy,z],[x+dx+.1,y+dy,z],[x+dx*1.15+.06,y+dy*1.15,z+h],[x+dx*1.15-.06,y+dy*1.15,z+h]],'#f2fbfc');
        }
      }
    }
    function ball(x,y,z){
      const r=.24;
      for(const [a,b] of [[[0,0,r],[0,0,-r]]]){
        const ring=[[r,0],[0,r],[-r,0],[0,-r]];
        ring.forEach(([u,v],i)=>{
          const [u2,v2]=ring[(i+1)%4];
          for(const tip of [a,b])put([[x+u,y+v,z],[x+u2,y+v2,z],[x+tip[0],y+tip[1],z+tip[2]]],i%2?'#e2782e':'#c4601f');
        });
      }
    }
    const show=(key,rank=0)=>hh(key+'rank')*.85+rank<level;

    // Lap swimmers: freestyle or breaststroke, back and forth along a lane, with a turn at each wall.
    L.lanes.forEach((lane,i)=>{
      const key='lane'+i;
      if(!show(key))return;
      const p=look(key),speed=1.7+hh(key+'v')*.8,len=lane.b-lane.a,leg=len/speed+1.6,phase=hh(key+'p')*leg*2;
      const t=(time+phase)%(leg*2),back=t>=leg,u=back?t-leg:t;
      const s=clamp((u-.8)/(leg-1.6),0,1),y=back?lane.b-s*len:lane.a+s*len,yaw=back?Math.PI:0;
      const x=lane.x,w=water(x,y),turning=u<.8||u>leg-.8,breast=hh(key+'b')<.35;
      if(!visible([x,y,w],4))return;
      const R=rig(x,y,w,yaw,1,w-.01),cap=p.cap||pick(caps,key+'c2');
      const bob=breast?Math.max(0,Math.sin(time*3.2+i))*.35:0;
      R.box(0,.3,.56,.53,-.3+bob,.28+bob,p.skin);R.box(0,.28,.62,.59,.05+bob,.36+bob,cap);
      R.box(0,-.45,.95,.85,-.5,.05,p.skin);R.box(0,-1.5,.7,1.2,-.5,.015,shade(p.skin,.82));R.box(0,-2.5,.75,.6,-.5,.025,p.suit);
      if(turning){splash(x,y,(time*1.4)%1,.5);return;}
      if(breast){splash(x,y+(back?-.6:.6),(time*1.6+i*.3)%1.1,.35);return;}
      const a=time*2.9+i*1.7;
      for(const [sd,off] of [[-1,0],[1,Math.PI]]){
        const th=a+off,lift=Math.sin(th);
        if(lift>0){const sh=[sd*.55,-.2,0],hand=[sd*.62,-.2+Math.cos(th)*2.1,lift*1.25];R.seg(sh,hand,.11,p.skin);}
      }
      splash(...R.at([0,-4,0]).slice(0,2),(time*2.2+i*.4)%1,.3);
    });

    // Neighbors chatting in the water, facing the middle of their group, hands moving now and then.
    for(const g of L.waders){
      if(!show(g.key,.05))continue;
      const [cx,cy]=g.at,w=water(cx,cy);
      if(!visible([cx,cy,w+2],8))continue;
      for(let j=0;j<g.n;j++){
        const key=g.key+j,p=look(key),a=j*2*Math.PI/g.n+hh(g.key)*6,r=g.n===2?1.6:1.9;
        const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r,yaw=Math.atan2(cx-x,cy-y)+Math.sin(time*.4+j)*.25;
        const talk=Math.sin(time*.9+j*2.1)>.35,g1=talk?Math.sin(time*5+j)*.2:0;
        const depth=3.35+hh(key+'d')*.5;
        upright(x,y,w-depth,yaw,p,{cut:w-.01,key,arms:talk?[[-.55,1.05,3.65+g1],[.66,.25,2.6]]:[[-.66,.3,2.6],[.66,.3,2.6]]});
        splash(x,y,((time*.7+j*.37)%1.6),.18);
      }
    }

    // Floating on an inner tube, turning slowly.
    for(const f of L.floats){
      if(!show(f.key,.15))continue;
      const a=time*.06+hh(f.key)*6,x=f.at[0]+Math.cos(a)*f.r,y=f.at[1]+Math.sin(a)*f.r,w=water(x,y),yaw=a*1.7;
      if(!visible([x,y,w],5))continue;
      const tube=pick(['#e8473f','#f2b630','#e86e9a','#36a1d6'],f.key+'t');
      const ring=Array.from({length:10},(_,i)=>[Math.cos(i*Math.PI/5)*1.55,Math.sin(i*Math.PI/5)*1.55]);
      ring.forEach(([u,v],i)=>{
        const [u2,v2]=ring[(i+1)%10],k=i%2?tube:shade(tube,.86);
        put([[x+u,y+v,w+.32],[x+u2,y+v2,w+.32],[x+u2*.62,y+v2*.62,w+.32],[x+u*.62,y+v*.62,w+.32]],k);
        put([[x+u,y+v,w],[x+u2,y+v2,w],[x+u2,y+v2,w+.32],[x+u,y+v,w+.32]],shade(tube,.75));
      });
      const p=look(f.key);
      const R=upright(x,y,w-3.45+Math.sin(time*1.3)*.05,yaw,p,{cut:w+.3,key:f.key,arms:[[-1.25,.2,3.85],[1.25,.2,3.85]]});
      for(const sd of [-1,1])R.seg([sd*.2,.4,3.1],[sd*.25,2.0,3.8],.14,p.skin);
    }

    // Shoot-around at each pool hoop: two players take turns; a make drops through, a miss caroms off the
    // rim; the ball is lobbed back to whoever shoots next.
    for(const g of L.hoopGames){
      if(!show(g.key,.08))continue;
      const [rx,ry]=g.rim,rimZ=terrain(rx,ry)+4.3,T=5.2,k=Math.floor((time+hh(g.key)*T)/T),u=(time+hh(g.key)*T)-k*T;
      if(!visible([rx,ry,rimZ],14))continue;
      const shooter=k%2,next=(k+1)%2,make=hh(g.key+k)<.55,players=g.spots.map((s,j)=>({s,p:look(g.key+j)}));
      const hands=j=>{const [x,y]=players[j].s;return [x,y];};
      const yawTo=([x,y])=>Math.atan2(rx-x,ry-y);
      const launch=hands(shooter),lw=water(...launch),from=[...launch,lw+2.35];
      const missTo=[rx+g.dir*3.2,ry+(hh(g.key+k+'m')-.5)*4];
      const land=make?[rx,ry]:missTo,lz=water(...land);
      let bp=null,landedAt=make?2.75:2.95;
      if(u<1.05)bp=[...launch,lw+2.15];
      else if(u<1.35){const v=(u-1.05)/.3;bp=[launch[0],launch[1],lw+2.15+v*1.35];}
      else if(u<2.3){
        const v=(u-1.35)/.95,start=[launch[0],launch[1],lw+3.5];
        const end=make?[rx,ry,rimZ+.25]:[rx+g.dir*.45,ry+(hh(g.key+k+'e')-.5)*.5,rimZ+.12];
        bp=[start[0]+(end[0]-start[0])*v,start[1]+(end[1]-start[1])*v,start[2]+(end[2]-start[2])*v+4*v*(1-v)*2.6];
      }else if(u<landedAt){
        const v=(u-2.3)/(landedAt-2.3);
        bp=make?[rx,ry,rimZ+.25-(rimZ+.25-lz)*v*v]
          :[rx+g.dir*.45+(missTo[0]-rx-g.dir*.45)*v,ry+(missTo[1]-ry)*v,rimZ+.12+(lz+.1-rimZ-.12)*v+4*v*(1-v)*1.2];
      }else if(u<3.7)bp=[...land,lz+.1+Math.sin(u*9)*.04];
      else if(u<4.45){
        const v=(u-3.7)/.75,to=hands(next),tz=water(...to)+2.15;
        bp=[land[0]+(to[0]-land[0])*v,land[1]+(to[1]-land[1])*v,lz+.1+(tz-lz-.1)*v+4*v*(1-v)*2.2];
      }else bp=[...hands(next),water(...hands(next))+2.15];
      ball(...bp);
      splash(...land,u-landedAt,make?.45:.6);
      players.forEach(({s,p},j)=>{
        const [x,y]=s,w=water(x,y),yaw=yawTo(s);
        let arms=[[-.62,.35,2.85],[.62,.35,2.85]];
        const holding=(j===shooter&&u<1.35)||(j===next&&u>4.4);
        if(holding)arms=u<1.05||u>4.4?[[-.3,.75,2.7],[.3,.75,2.7]]:[[-.28,.45,6.0],[.28,.55,5.9]];
        else if(j===shooter&&u<1.8)arms=[[-.25,.7,6.1],[.3,.9,5.7]];
        else if(make&&j===shooter&&u>2.4&&u<3.4)arms=[[-.9,.1,6.0],[.9,.1,6.0]];
        else if(j===next&&u>3.9)arms=[[-.4,1.1,3.6],[.4,1.1,3.6]];
        const jump=j===shooter&&u>1.0&&u<1.6?Math.sin((u-1)/.6*Math.PI)*.7:0;
        upright(x,y,w-3.45+jump,yaw,p,{cut:w-.01,key:g.key+j,arms});
        if(jump>.1)splash(x,y,(u-1)/.6*.6,.3);
      });
    }

    // The splash pad: the shower head pours all the time, and the floor jets arc up in turn.
    // A stream is two crossed ribbons along a parabola, so it reads from any side.
    function stream(a,b,height,width,tint){
      let prev=null;
      for(let i=0;i<=6;i++){
        const v=i/6,x=a[0]+(b[0]-a[0])*v,y=a[1]+(b[1]-a[1])*v,z=a[2]+(b[2]-a[2])*v+4*v*(1-v)*height;
        if(prev){
          const [px,py,pz]=prev,w=width*(1-.5*v);
          put([[px-w,py,pz],[px+w,py,pz],[x+w,y,z],[x-w,y,z]],tint);
          put([[px,py-w,pz],[px,py+w,pz],[x,y+w,z],[x,y-w,z]],shade(tint,.92));
        }
        prev=[x,y,z];
      }
    }
    const [sx,sy]=L.spray,bx=sx+3.25,bz=water(bx,sy)+4.85,pour=time*1.7;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4+Math.sin(pour+i)*.15,r=.55+.12*Math.sin(pour*2+i*1.3);
      const top=[bx+Math.cos(a)*r*.6,sy+Math.sin(a)*r*.6,bz-.02],foot=[bx+Math.cos(a)*r*1.9,sy+Math.sin(a)*r*1.9,water(bx,sy)+.1];
      stream(top,foot,0,.05,i%2?'#e3f5f8':'#c9ebf1');
    }
    splash(bx,sy,(time*1.1)%1,.55);
    splash(bx+.6,sy-.4,(time*1.1+.5)%1,.45);
    const jetOn=[];
    L.jets.forEach(([jx,jy],i)=>{
      const cycle=(time*.55+i*.37)%2,on=cycle<1.3;
      jetOn.push(on);
      if(!on||!visible([jx,jy,water(jx,jy)+2],4))return;
      const rise=Math.min(1,cycle/.25)*Math.min(1,(1.3-cycle)/.25),wz=water(jx,jy),a=i*1.9+time*.2;
      const reach=2.4*rise,height=(3.4+i%2*1.2)*rise;
      const to=[jx+Math.cos(a)*reach,jy+Math.sin(a)*reach,wz+.1];
      stream([jx,jy,wz+.05],to,height,.07,i%2?'#e3f5f8':'#d2eff4');
      if(i%2===0)stream([jx,jy,wz+.05],[jx,jy,wz+.1],height*.9,.06,'#eaf8fa');
      splash(to[0],to[1],(time*1.5+i*.3)%1,.35);
    });
    L.kids.forEach((kid,i)=>{
      if(!show(kid.key,.1))return;
      const p=look(kid.key),run=time*.5+i*1.7,x=kid.at[0]+Math.sin(run)*1.6,y=kid.at[1]+Math.cos(run*1.3)*1.2,w=water(x,y);
      const hop=Math.max(0,Math.sin(time*5.5+i*1.9))*.9,yaw=Math.atan2(bx-x,sy-y)+Math.sin(time+i)*.6;
      const cheer=Math.hypot(x-bx,y-sy)<2.6||L.jets.some(([jx,jy],j)=>jetOn[j]&&Math.hypot(x-jx,y-jy)<2.2);
      upright(x,y,w-.7+hop,yaw,{...p,cap:null},{scale:.6,cut:w-.01,key:kid.key,
        arms:cheer?[[-.9,.2,6.0],[.9,.2,6.0]]:[[-.85,.4,3.8+Math.sin(time*6+i)*.8],[.85,.4,3.8-Math.sin(time*6+i)*.8]]});
      splash(x,y,((time*1.3+i*.4)%1.2),.25);
    });
    {
      const key='slide',[px,py]=L.slide,period=7,u=(time+3)%period;
      if(show(key,.12)&&u<3.3){
        const p=look(key),top=2.35,len=6.4;
        const v=clamp((u-1.4)/.9,0,1),x=px-len*v,y=py+1.3*v*v,z=water(px,py)+.2+(top-.2)*(1-v)**1.8;
        if(u<2.3){
          const R=rig(x,y,z+.12,-Math.PI/2,.6);
          for(const sd of [-1,1])R.box(sd*.22,.9,.3,1.6,0,.35,p.skin);
          R.box(0,0,.94,.6,0,.7,p.suit);R.box(0,-.1,.94,.6,.6,2.4,p.top||p.skin);
          head(R,{...p,cap:null},-.1,2.35,key);
          for(const sd of [-1,1])R.seg([sd*.58,-.1,2.2],[sd*.9,.3,u>1.4?3.6:1.0],.11,p.skin);
        }else splash(px-len-.8,py+1.6,u-2.3,.7);
      }
    }

    // Cannonballs: wait at the edge, jump tucked, splash, swim to the ladder and climb out.
    {
      const C=L.cannon,key='cannon',period=11,u=(time+5)%period;
      if(show(key,.1)){
        const p=look(key),[fx,fy]=C.from,[tx,ty]=C.to;
        const deck=terrain(fx,fy),wt=water(tx,ty);
        const face=Math.atan2(tx-fx,ty-fy);
        if(u<2.4)upright(fx,fy,deck,face+Math.sin(u*2)*.1,p,{key,arms:[[-.7,.2,2.9+Math.sin(u*4)*.1],[.7,.2,2.9]]});
        else if(u<3.25){
          const v=(u-2.4)/.85,x=fx+(tx-fx)*v,y=fy+(ty-fy)*v,z=deck+(wt-deck-1.2)*v+4*v*(1-v)*3.2;
          const R=rig(x,y,z,face+v*.6,1,wt-.01);
          R.box(0,.35,.9,.95,.3,1.5,p.skin);R.box(0,-.15,.94,.7,.6,2.0,p.suit);R.box(0,0,.94,.7,1.7,3.2,p.top||p.skin);
          head(R,p,.15,3.0,key);
          for(const sd of [-1,1])R.seg([sd*.55,.2,2.9],[sd*.35,.75,1.4],.12,p.skin);
        }else{
          splash(tx,ty,u-3.25,1.3);
          const [lx,ly]=C.ladder;
          if(u<3.8){}
          else if(u<9.2){
            const v=(u-3.8)/5.4,x=tx+(lx-tx)*v,y=ty+(ly-ty)*v,w=water(x,y);
            upright(x,y,w-4.55+Math.sin(u*3)*.08,Math.atan2(lx-tx,ly-ty),p,{cut:w-.01,key,arms:[[-.9,1,4.2+Math.sin(u*5)*.3],[.9,1,4.2-Math.sin(u*5)*.3]]});
            splash(x,y,(u*1.5)%1,.3);
          }else{
            const v=(u-9.2)/1.8,[ox,oy]=C.out,up=clamp(v*1.6,0,1);
            const x=v<.6?lx:lx+(ox-lx)*(v-.6)/.4,y=v<.6?ly:ly+(oy-ly)*(v-.6)/.4;
            const w=water(lx,ly);
            upright(x,y,w-4.4+(deck-w+4.4)*up,Math.atan2(ox-lx,oy-ly)+Math.PI,p,{cut:up<1?w-.01:-Infinity,key,arms:[[-.75,.5,4.6],[.75,.5,4.6]]});
          }
        }
      }
    }

    // Loungers on the chairs (lying back, some reading, some with hands behind the head) and towels left on others.
    L.chairs.forEach(([x,y,angle],i)=>{
      const key='chair'+i,taken=show(key,.02),towel=!taken&&hh(key+'tw')<.4&&level>.25;
      if(!taken&&!towel)return;
      if(!visible([x,y,terrain(x,y)+1],5))return;
      const R=rig(x,y,terrain(x,y),Math.PI/2-angle),p=look(key);
      if(towel){R.face([[-.7,0,.9],[.7,0,.9],[.7,3.4,.9],[-.7,3.4,.9]],pick(suits,key+'tc'));return;}
      R.face([[-.75,-.95,1.55],[.75,-.95,1.55],[.75,3.2,.9],[-.75,3.2,.9]].map(([r,f,z])=>[r,f,f>0?.89:z]),pick(suits,key+'tc'));
      for(const sd of [-1,1])R.box(sd*.22,1.85,.32,2.9,.92,1.24,p.skin);
      R.box(0,.1,.94,.7,.9,1.38,p.suit);
      // Torso and head follow the chair back, which rises 1.63 ft over 1.12 ft behind the seat: d runs up the
      // back, t out from it.
      const torso=(r,w,d0,d1,t0,t1,tint)=>{
        const pt=(rr,d,t)=>[rr,-d*.566+t*.824,.9+d*.824+t*.566];
        const c=[[r-w/2,d0,t0],[r+w/2,d0,t0],[r+w/2,d1,t0],[r-w/2,d1,t0],[r-w/2,d0,t1],[r+w/2,d0,t1],[r+w/2,d1,t1],[r-w/2,d1,t1]].map(([a,b,cc])=>pt(a,b,cc));
        for(const q of [[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]])R.face(q.map(n=>c[n]),q[0]===4?tint:shade(tint,.85));
      };
      torso(0,.94,.1,1.85,.1,.62,p.top||p.skin);
      if(p.female&&!p.top)torso(0,.95,.7,1.15,.12,.64,p.suit);
      const hp=[0,-1.05,2.6];
      R.box(0,hp[1],.56,.6,hp[2],hp[2]+.75,p.skin);
      if(p.cap)R.box(0,hp[1],.62,.64,hp[2]+.5,hp[2]+.85,p.cap);else R.box(0,hp[1]-.05,.6,.62,hp[2]+.58,hp[2]+.86,p.hair);
      if(near&&p.shades)R.face([[-.25,hp[1]+.31,hp[2]+.38],[.25,hp[1]+.31,hp[2]+.38],[.25,hp[1]+.31,hp[2]+.5],[-.25,hp[1]+.31,hp[2]+.5]],'#15181b');
      const style=hh(key+'st');
      for(const sd of [-1,1]){
        const sh=[sd*.55,-.45,2.4];
        if(style<.35){R.seg(sh,[sd*.78,-.95,3.25],.11,p.skin);R.seg([sd*.78,-.95,3.25],[sd*.15,-1.3,3.05],.1,p.skin);}
        else if(style<.7){R.seg(sh,[sd*.45,-.1,2.25],.11,p.skin);R.seg([sd*.45,-.1,2.25],[sd*.18,.45,2.75],.1,p.skin);}
        else{R.seg(sh,[sd*.68,.1,1.45],.11,p.skin);R.seg([sd*.68,.1,1.45],[sd*.62,.9,1.3],.1,p.skin);}
      }
      if(style>=.35&&style<.7)R.box(0,.5,.75,.12,2.55,3.1,pick(['#c8453b','#2f5d8a','#e7d8a8','#3c7d5a'],key+'bk'));
    });

    // Tables: a few people sitting around with drinks.
    L.tables.forEach(([tx,ty],i)=>{
      for(const [j,a] of [0,2.08,4.16].entries()){
        const key='table'+i+'-'+j;
        if(!show(key,.12))continue;
        const x=tx+2.35*Math.cos(a),y=ty+2.35*Math.sin(a),z=terrain(x,y);
        if(!visible([x,y,z+2],4))continue;
        const p=look(key),R=rig(x,y,z,Math.atan2(tx-x,ty-y));
        const shirt=hh(key+'w')<.55;
        for(const sd of [-1,1]){R.box(sd*.22,.55,.3,1.2,.92,1.25,p.skin);R.box(sd*.22,1.1,.28,.3,0,1.0,p.skin);}
        R.box(0,-.15,.94,.6,.88,1.5,p.suit);
        R.box(0,-.2,.94,.6,1.45,3.1,shirt?p.shirt:p.top||p.skin);
        head(R,p,-.2,3.05,key);
        const talk=Math.sin(time*.8+i*1.3+j*2)>.5;
        for(const sd of [-1,1]){
          const hand=sd===1&&talk?[.55,.9,3.4+Math.sin(time*4+j)*.15]:[sd*.32,1.05,2.62];
          R.seg([sd*.58,-.2,2.9],[sd*.62,.4,2.4],.12,shirt?p.shirt:p.skin);R.seg([sd*.62,.4,2.4],hand,.11,p.skin);
        }
        R.box(-.3,1.35,.2,.2,2.55,2.95,pick(['#d9493c','#f0c04a','#6db3d6','#f3f0e6'],key+'cup'));
      }
    });

  }

  // ---- the playground: a kid on the belt swing with a parent pushing, and a kid on a slide loop ----
  // The belt swing is drawn here, not in amenities.js, so it can move; with nobody on it, it hangs still.
  function playLevel(){
    const env=typeof WorldEnv!=='undefined'?WorldEnv.get():null;
    if(!env)return 1;
    const open=smooth(8.5,9.25,env.hour)*(1-smooth(19.25,20,env.hour));
    return clamp(open*(1-env.rain)*(1-env.snow)*(env.day>.2?1:0),0,1);
  }
  function playground(time,eye,terrain,put,visible=()=>true,active=true){
    const m=amenityModel,{swing,towers}=m.playFeatures,[wx,wy]=swing;
    const gap=Math.hypot(eye[0]-wx,eye[1]-wy);
    if(gap>390||!visible([wx,wy-3.2,4],8))return;
    const {frame,rig,head,upright}=kit(put,gap<140,gap>230);
    const env=typeof WorldEnv!=='undefined'?WorldEnv.get():null;
    const cold=env&&env.snowCover>.3;
    const dress=(key,adult)=>{
      const p=look(key),coat=pick(['#2f4f7a','#a8433b','#3e6b4f','#5a4a7a','#c9803a'],key+'coat');
      if(cold)return {...p,top:coat,sleeve:coat,suit:'#2f3640',legs:'#2f3640',cap:pick(['#c8453b','#e3d9c4','#2a6fb5'],key+'hat'),shades:false};
      const shirt=adult?p.shirt:pick(['#e8473f','#f2b630','#36a1d6','#7ac05a','#e86e9a','#f4f1e8'],key+'tee');
      return {...p,top:shirt,sleeve:shirt,suit:adult?'#3b4a63':pick(['#2a4f7a','#4a4f57','#c8a76a'],key+'shorts'),legs:adult?'#3b4a63':p.skin,cap:null,shades:adult&&p.shades};
    };
    const on=active&&playLevel()>.1;
    // Swing: a pendulum from the top beam (5.65 ft of chain, about 2.6 s a swing), along +x.
    const sy=wy-3.2,ground=terrain(wx,sy),pivot=ground+7.1,L=5.65,w=2*Math.PI/2.63;
    const th=on?.5*Math.sin(w*time):0,dth=Math.cos(w*time),c=Math.cos(th),sn=Math.sin(th);
    const seat=([r,f,z])=>{const h=-L+z;return [wx+f*c-h*sn,sy+r,pivot+f*sn+h*c];};
    const S=frame(seat);
    S.box(0,0,1.45,.6,-.06,.06,'#434844');
    for(const sd of [-1,1])S.seg([sd*.66,0,0],[sd*.66,0,L],.035,'#726e60');
    if(on){
      const kid=dress('swing-kid',false),K=frame(([r,f,z])=>seat([r*.6,f*.6,.06+z*.6]));
      const pump=dth>0;
      for(const sd of [-1,1]){
        K.box(sd*.22,.55,.3,1.1,0,.35,kid.legs);
        K.seg([sd*.22,1.05,.17],pump?[sd*.22,2.4,-.35]:[sd*.22,1.25,-2.1],.14,kid.legs);
      }
      K.box(0,-.05,.94,.6,0,.7,kid.suit);
      K.box(0,pump?-.25:0,.94,.6,.6,2.3,kid.top);
      head(K,kid,pump?-.35:0,2.25,'swing-kid');
      for(const sd of [-1,1]){
        K.seg([sd*.58,pump?-.2:0,2.1],[sd*.9,.15,1.6],.12,kid.sleeve);
        K.seg([sd*.9,.15,1.6],[sd*1.1,0,2.7],.11,kid.skin);
      }
      // The parent stands behind and pushes as the seat comes back to them.
      const parent=dress('swing-parent',true),px=wx-L*Math.sin(.5)-1.35,[sx]=seat([0,-.35,.9]);
      const reach=clamp(sx-px-.25,.55,1.75),push=dth<0&&th<-.3;
      const hz=push?3.55:3.2;
      upright(px,sy,ground,Math.PI/2+Math.sin(time*.3)*.05,parent,{key:'swing-parent',arms:[[-.35,reach,hz],[.35,reach,hz]]});
    }

    // Slide loop: down the slide, round to the ladder, up, across the bridge, sit, and down again (8 s).
    if(!on)return;
    const kid=dress('slide-kid',false),[ax,ay]=towers[0],[bx,by]=towers[1],T=8,u=((time+2.7)%T+T)%T;
    const zt=(x,y,z)=>terrain(x,y)+z;
    const seated=(R,lean=0)=>{
      for(const sd of [-1,1]){R.box(sd*.22,.6,.3,1.25,0,.35,kid.legs);R.box(sd*.22,1.3,.3,.35,-.05,.4,'#e9e6dc');}
      R.box(0,-.05,.94,.6,0,.7,kid.suit);R.box(0,-lean,.94,.6,.6,2.3,kid.top);
      head(R,kid,-lean*1.2,2.25,'slide-kid');
      for(const sd of [-1,1])R.seg([sd*.58,-lean,2.1],[sd*.85,.6,u<1.3?2.9:1.0],.11,kid.sleeve);
    };
    const walk=(a,b,v,z0,z1,yawAdd=0)=>{
      const x=a[0]+(b[0]-a[0])*v,y=a[1]+(b[1]-a[1])*v,bob=Math.abs(Math.sin(time*9))*.18;
      const swingArm=Math.sin(time*9)*.5;
      upright(x,y,zt(x,y,z0+(z1-z0)*v)+bob,Math.atan2(b[0]-a[0],b[1]-a[1])+yawAdd,kid,
        {scale:.6,key:'slide-kid',arms:[[-.62,swingArm,2.85],[.62,-swingArm,2.85]]});
    };
    const bottom=[ax-6.6,ay+1.4],corner=[bx-3.6,by],foot=[bx,by+5.3],top=[bx,by+1.2],seatAt=[ax-.4,ay];
    if(u<1.3){
      const v=(u/1.3)**1.6,x=ax-.4-5.8*v,y=ay+1.3*v*v,z=.2+(3.15-.2)*(1-v)**1.8;
      seated(rig(x,y,zt(x,y,z+.05),-Math.PI/2,.6),.25);
    }else if(u<1.7){
      const x=bottom[0],y=bottom[1];
      upright(x,y,zt(x,y,0),Math.PI*.9,kid,{scale:.6,key:'slide-kid',arms:[[-.9,.2,5.8],[.9,.2,5.8]]});
    }else if(u<2.7)walk(bottom,corner,(u-1.7)/1,0,0);
    else if(u<3.7)walk(corner,foot,(u-2.7)/1,0,0);
    else if(u<5.9){
      const v=(u-3.7)/2.2,y=foot[1]+(top[1]-foot[1])*v,z=3.76*v,step=Math.sin(v*Math.PI*10)*.35;
      upright(bx,y,zt(bx,y,z),Math.PI,kid,{scale:.6,key:'slide-kid',arms:[[-.55,.55,5.4+step],[.55,.55,5.4-step]]});
    }else if(u<7.5)walk(top,seatAt,(u-5.9)/1.6,3.8,3.15);
    else seated(rig(...seatAt,zt(...seatAt,3.2),-Math.PI/2,.6),-.1);
  }

  // ---- a doubles game of pickleball between neighbors on the second court ----
  // The game is a timeline of points made from a seeded random stream, so any moment of the activity clock
  // shows the same thing. Court frame: u across (0-20 ft), v along (0-44 ft), net at v=22, kitchen lines at
  // 15 and 29. Team 0 (players 0, 1) plays the v<22 half, team 1 (players 2, 3) the far half.
  const NET=22,KITCHEN=[15,29],BASE=[-.8,44.8];
  let courtPoints=null,courtCycle=0;
  function rand(seed){let a=Math.floor(seed*4294967296)>>>0;return ()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
  function buildPoints(){
    const points=[];let last=null,clock=0;
    for(let k=0;k<48;k++){
      const R=rand(hh('pickle-point'+k)),team=R()<.5?0:1,other=1-team;
      const toward=t=>t===0?1:-1;           // the direction a team hits toward (+v for team 0)
      const deep=t=>t===0?1.6:42.4,line=t=>t===0?KITCHEN[0]-.7:KITCHEN[1]+.7;
      const side=[0,0,0,0],flip=R()<.5;
      side[0]=flip?15:5;side[1]=20-side[0];side[2]=R()<.5?15:5;side[3]=20-side[2];
      const server=team*2+(R()<.5?0:1),serverU=side[server];
      // Diagonal: team 0's right is +u, team 1's right is -u, so the receiver stands at 20-serverU.
      const receiver=other*2+(side[other*2]===20-serverU?0:1);
      const pos=[0,1,2,3].map(i=>{
        const t=i>>1;
        return [side[i],i===server||i===receiver||t===team?(t===0?BASE[0]+.4:BASE[1]-.4):line(t)];
      });
      const gap=4.6,hold=.8,shots=[];
      let t=gap+hold,hitter=server,from=[pos[server][0],pos[server][1]+.9*toward(team),1.6];
      // Who is up at the kitchen line: the receiver's partner from the start, the receivers after the return, the
      // servers after the third-shot drop.
      const atNet=[0,1,2,3].map(i=>i>>1===other&&i!==receiver);
      const keys=[{t:0,pos:last||pos.map(p=>p.slice())},{t:gap,pos:pos.map(p=>p.slice())}];
      let n=0,mode='serve',end=null;
      while(!end){
        const ht=hitter>>1,rt=1-ht,dir=toward(ht),opp=[rt*2,rt*2+1];
        // Where it lands, how long it flies, and who takes it.
        let land,fly,after,height,bounce=true,volley=false;
        if(mode==='serve'){land=[20-pos[hitter][0]+(R()-.5)*3,ht===0?37+R()*5:7-R()*5];fly=1.15;after=.45;height=2.4;}
        else if(mode==='return'){land=[3+R()*14,ht===0?36+R()*6:8-R()*6];fly=1.05;after=.45;height=2.4;}
        else if(mode==='drop'){land=[3+R()*14,ht===0?24.5+R()*4:19.5-R()*4];fly=1.3;after=.4;height=1.2;}
        else if(mode==='dink'){land=[2.5+R()*15,ht===0?24+R()*4.5:20-R()*4.5];fly=1.05;after=.35;height=1.1;}
        else{land=[3+R()*14,ht===0?28+R()*3:16-R()*3];fly=.42;after=0;height=3.3;bounce=false;volley=true;}
        // Errors and winners end the point; speed-ups start a hands battle.
        if(n>=2&&mode!=='speed'&&R()<.075)end=R()<.55?'net':'out';
        else if(mode==='speed'&&n>=3&&R()<.36)end='winner';
        else if(n>=16)end='winner';
        const take=opp.reduce((a,b)=>Math.abs(pos[a][0]-land[0])<=Math.abs(pos[b][0]-land[0])?a:b);
        let to,dead=null,tb=t+fly;
        if(end==='net'){
          const nu=clamp(land[0],1,19);
          to=[nu,NET-dir*.25,1.7];fly*=.55;tb=t+fly;dead=[[nu,NET-dir*.9,0,.35],[nu+.4,NET-dir*1.6,0,.3]];bounce=false;
        }else if(end==='out'){
          const oob=R()<.6?[land[0],ht===0?BASE[1]+1.2+R()*2:BASE[0]-1.2-R()*2]:[land[0]<10?-1.4:21.4,land[1]];
          to=[oob[0],oob[1],0];bounce=false;fly=mode==='dink'||mode==='drop'?1.2:1;tb=t+fly;
          dead=[[oob[0]+(oob[0]-from[0])*.12,oob[1]+dir*3,0,.45],[oob[0]+(oob[0]-from[0])*.18,oob[1]+dir*5,0,.35]];
        }else if(end==='winner'){
          const wl=volley?[land[0],ht===0?33+R()*6:11-R()*6]:land;
          to=[wl[0],wl[1],0];bounce=false;tb=t+(volley?.6:fly);fly=tb-t;
          dead=[[wl[0]+(wl[0]-from[0])*.2,wl[1]+dir*6,0,.5],[wl[0]+(wl[0]-from[0])*.3,wl[1]+dir*9.5,0,.4],[wl[0]+(wl[0]-from[0])*.34,wl[1]+dir*11,0,.25]];
        }else if(volley){
          to=[pos[take][0]-.9*dir,line(rt),2.9+R()*.6];
        }else{
          const reach=mode==='serve'||mode==='return'?3.2:1.2;
          to=[land[0],land[1]+dir*reach,mode==='dink'||mode==='drop'?.9:2.3];
        }
        const shot={t0:t,tb,from,land:bounce?land:null,to,height,hitter,take:end?-1:take,end,dead,mode,
          t1:bounce?tb+after:tb};
        // The net has to be cleared: raise the arc until the ball is above 3.2 ft where it crosses.
        if(!end||end!=='net'){
          const target=bounce?land:to,sv=(NET-from[1])/(target[1]-from[1]);
          if(sv>0&&sv<1){const z0=from[2],z1=bounce?0:to[2];const need=3.25-(z0+(z1-z0)*sv);shot.apex=Math.max(height,need/(4*sv*(1-sv)));}
          else shot.apex=height;
        }else shot.apex=.6;
        shots.push(shot);
        // Where everyone is at the next contact (or when the ball dies).
        const next=pos.map(p=>p.slice()),ballU=(bounce?land:to)[0];
        if(mode==='return'||mode==='drop')atNet[hitter]=atNet[hitter^1]=true;
        for(let i=0;i<4;i++){
          const ti=i>>1,lane=side[i]+(ballU-10)*.3;
          next[i]=[clamp(lane,1,19),atNet[i]?line(ti):deep(ti)];
        }
        // The taker stands just behind the contact point, so the paddle meets the ball.
        // Nobody but the taker covers more than 11 ft a second: a player moving up gets there over a shot or two.
        for(let i=0;i<4;i++){
          if(i===take&&!end)continue;
          const du=next[i][0]-pos[i][0],dv=next[i][1]-pos[i][1],far_=Math.hypot(du,dv),most=11*(shot.t1-keys[keys.length-1].t);
          if(far_>most){next[i]=[pos[i][0]+du*most/far_,pos[i][1]+dv*most/far_];}
        }
        if(!end)next[take]=[to[0],to[1]+dir*.9];
        if(end==='winner'||end==='out'){const chase=opp.reduce((a,b)=>Math.abs(pos[a][0]-to[0])<=Math.abs(pos[b][0]-to[0])?a:b);next[chase]=[pos[chase][0]+(to[0]-pos[chase][0])*.45,pos[chase][1]+dir*1.2];}
        keys.push({t:shot.t1,pos:next});
        for(let i=0;i<4;i++)pos[i]=next[i];
        n++;t=shot.t1;
        if(end)break;
        from=[to[0],to[1],to[2]];hitter=take;
        mode=mode==='serve'?'return':mode==='return'?'drop':mode==='speed'?'speed':R()<.18?'speed':'dink';
      }
      const last_=shots[shots.length-1],deadEnd=last_.t1+(last_.dead?last_.dead.length*.5:0)+1.2;
      const point={start:clock,dur:deadEnd,shots,keys,server,team};
      points.push(point);clock+=deadEnd;last=pos.map(p=>p.slice());
    }
    // Close the loop: the first point walks in from where the last one ended.
    points[0].keys[0].pos=last;
    courtPoints=points;courtCycle=clock;
  }
  function arc(a,b,s,apex){return [a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s,a[2]+(b[2]-a[2])*s+4*s*(1-s)*apex];}
  function ballAt(point,t){
    const {shots}=point;
    if(t<shots[0].t0)return null;
    for(const sh of shots){
      if(t>sh.t1&&!(sh.end&&sh.dead))continue;
      if(t<sh.t0)return null;
      if(sh.land){
        const l=[...sh.land,0];
        if(t<=sh.tb)return arc(sh.from,l,(t-sh.t0)/(sh.tb-sh.t0),sh.apex);
        if(t<=sh.t1)return arc(l,sh.to,(t-sh.tb)/(sh.t1-sh.tb),Math.max(.6,sh.to[2]*.6));
        continue;
      }
      if(t<=sh.tb)return arc(sh.from,sh.to,(t-sh.t0)/(sh.tb-sh.t0),sh.apex);
      if(!sh.dead)continue;
      let at=sh.tb,prev=sh.to;
      for(const [u,v,z,dt] of sh.dead){
        if(t<=at+dt)return arc(prev,[u,v,z],(t-at)/dt,prev===sh.to&&sh.end==='net'?.1:dt*1.8);
        at+=dt;prev=[u,v,z];
      }
      return t<at+1.2?prev:null;
    }
    return null;
  }
  function playersAt(point,t){
    const {keys}=point;
    let i=0;while(i<keys.length-2&&t>keys[i+1].t)i++;
    const a=keys[i],b=keys[i+1],sp=clamp((t-a.t)/Math.max(.01,b.t-a.t),0,1),e=sp*sp*(3-2*sp);
    return a.pos.map((p,j)=>[p[0]+(b.pos[j][0]-p[0])*e,p[1]+(b.pos[j][1]-p[1])*e,Math.hypot(b.pos[j][0]-p[0],b.pos[j][1]-p[1])/Math.max(.3,b.t-a.t)]);
  }
  function courtGame(time,eye,terrain,put,visible=()=>true){
    // Not while the pickleball game renders its background: one game at a time at the courts.
    if(typeof hideCourtShell!=='undefined'&&hideCourtShell>=1)return;
    const env=typeof WorldEnv!=='undefined'?WorldEnv.get():null;
    if(env&&(playLevel()<.1||env.snowCover>.3))return;
    const court=amenityModel.courts[1];
    if(!court)return;
    const [a,b,c,d]=court;
    const at=(u,v)=>{const s=u/20,t=v/44;return [0,1].map(i=>(1-t)*(a[i]+(b[i]-a[i])*s)+t*(d[i]+(c[i]-d[i])*s));};
    const mid=at(10,22),gap=Math.hypot(eye[0]-mid[0],eye[1]-mid[1]);
    if(gap>520||!visible([mid[0],mid[1],3],26))return;
    if(!courtPoints)buildPoints();
    const {upright}=kit(put,gap<150,gap>260);
    const along=[at(10,44),at(10,0)].reduce((p,q)=>[p[0]-q[0],p[1]-q[1]]),yaw0=Math.atan2(along[0],along[1]);
    const cyc=((time%courtCycle)+courtCycle)%courtCycle;
    let point=courtPoints[0];
    for(const p of courtPoints)if(cyc>=p.start)point=p;
    const t=cyc-point.start;
    const ground=(u,v)=>{const [x,y]=at(u,v);return [x,y,terrain(x,y)];};
    const players=playersAt(point,t);
    const kits=[['#f4f1e8','#2a4f7a'],['#2a6fb5','#f4f1e8'],['#d9433b','#3a3f47'],['#f2b630','#3a3f47']];
    const paddles=['#1f5fa8','#e0682e','#2f9b6a','#7a4fb0'];
    players.forEach(([u,v,speed],i)=>{
      const team=i>>1,key='pickler'+i,base=look(key);
      const p={...base,top:kits[i][0],sleeve:kits[i][0],suit:kits[i][1],legs:base.skin,cap:i%2?null:pick(['#f4f1e8','#2a2a2a','#2a6fb5'],key+'cap'),shades:false};
      // Swings: the contact nearest in time for this player (shots they hit).
      let k=Infinity,kind='dink';
      for(const sh of point.shots)if(sh.hitter===i&&Math.abs(t-sh.t0)<Math.abs(k)){k=t-sh.t0;kind=sh.mode;}
      const serving=i===point.server&&t<point.shots[0].t0+.3&&t>point.keys[1].t;
      const [x,y,z]=ground(u,v);
      const ball=ballAt(point,t);
      let yaw=yaw0+(team?Math.PI:0);
      if(ball){const [bx,by]=at(ball[0],ball[1]);const look_=Math.atan2(bx-x,by-y);let dlt=((look_-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;yaw+=clamp(dlt,-1.1,1.1)*.6;}
      const bob=speed>1.5?Math.abs(Math.sin(time*8+i))*.2:0;
      let hand=[.5,.95,3.45],other=[-.4,.8,3.2];
      const big=kind==='serve'||kind==='return'||kind==='speed'||kind==='drop';
      if(Math.abs(k)<.38){
        const s=clamp((k+.38)/.76,0,1),r=big?1:.55;
        hand=[.75-.3*s,-1.0*r+(2.4*r)*s,kind==='dink'||kind==='drop'?2.2+s*.9:3.0+s*.6];
      }else if(serving){hand=[.8,-.6,2.6];other=[-.1,1.0,3.2];}
      const R=upright(x,y,z+bob,yaw,p,{key,arms:[other,hand]});
      // Paddle: a face just beyond the hand, along the forearm.
      const [hr,hf,hz]=hand;
      R.face([[hr-.04,hf+.05,hz],[hr+.04,hf+.05,hz],[hr+.06,hf+.55,hz+.35],[hr-.06,hf+.55,hz+.35]],'#2a2a2a');
      R.face([[hr-.34,hf+.45,hz+.2],[hr+.34,hf+.45,hz+.2],[hr+.34,hf+1.1,hz+.75],[hr-.34,hf+1.1,hz+.75]],paddles[i]);
      if(serving&&!point.shots.some(sh=>t>=sh.t0)){
        const hold=R.at([other[0],other[1]+.15,other[2]+.15]);
        drawBall(hold);
      }
    });
    function drawBall([x,y,z]){
      const r=.16,ring=[[r,0],[0,r],[-r,0],[0,-r]];
      ring.forEach(([u,v],j)=>{
        const [u2,v2]=ring[(j+1)%4];
        for(const tip of [r,-r])put([[x+u,y+v,z],[x+u2,y+v2,z],[x,y,z+tip]],j%2?'#e6ef4a':'#c9d43a');
      });
    }
    const ball=ballAt(point,t);
    if(ball){const [x,y,z]=ground(ball[0],ball[1]);drawBall([x,y,z+ball[2]+.16]);}
  }
  return {draw,busy,playground,courtGame,get courtPoints(){if(!courtPoints)buildPoints();return courtPoints;},get layout(){return layout||(layout=build());}};
})();
