/* Olde Highlander Explorer: neighbor-interior.js. Loaded in order by index.html; classic script sharing global scope.
   Walkable interiors for the detached neighborhood homes (the ones context-homes.js draws with drawNeighborHome).
   There are no floor plans for these models, so the rooms are generated from each model's footprint and style
   (ranch, two-story, first-floor primary): garage, entry, great room, kitchen, bedrooms and baths in plausible
   places, with placeholder furniture and fixtures in each. Illustrative, not the builder's plan.
   The exterior's faces are tagged with a home key (render3d.js records their vertex ranges); while the visitor is inside,
   those ranges are collapsed (the shell, roof included) and this module's own walls, windows and ceiling show instead.
   Everything is laid out in the home's own feet (x across the front, y front to back, garage at x=0), the same frame
   drawNeighborHome uses before mirroring. Check mode: view=inside:nb-<n>[-<room type>] (n counts from the home nearest Lot 251).
   API (same shape as ClubhouseInterior): enabled, canWalk, floorAt, sync, needsFrame, sheltered, goTo, plan, homes. */
'use strict';
const NeighborInterior=(()=>{
  const CEIL=9,STAIR_CEIL=18,SKIRT=1.5,WALL=.35,XWALL=.5,RAD=.62;
  const state={built:null,active:false,key:null,badge:null,badgeKey:'',hidden:null,hiddenScene:null,sheltered:0,wrapped:false,room:null};
  const keys=new WeakMap();let counter=0;
  const keyOf=home=>{let k=keys.get(home);if(k==null){k='nh'+(counter++);keys.set(home,k);}return k;};
  const enabled=()=>typeof THREE!=='undefined'&&layers.neighborHomes&&$('graphics').value!=='classic'&&!gpuFailed;
  const hash=(a,b=0)=>{const h=Math.sin(a*127.1+b*311.7+.7)*43758.5453;return h-Math.floor(h);};
  const colors={
    wall:'#e6e1d6',trim:'#f4f0e8',ceiling:'#f3f0ea',carpet:'#b2a99a',lvp:'#b69c7c',tile:'#cfcac0',concrete:'#9d9d99',
    wood:'#7a5a3e',darkWood:'#4b3a2c',white:'#f2f2ef',steel:'#b9bcbe',black:'#2a2a2c',cab:'#5c6770',cabLight:'#d9d4c8',counter:'#e9e7e1',
    sofa:'#7d8a8f',sofa2:'#a58f78',fabric:'#c9c2b4',bedding:'#e9e5dc',blanket:'#6f8590',rug:'#b9a894',rug2:'#8f9a9e',
    car:'#6d7378',carGlass:'#35454d',metal:'#7e8184',plant:'#5f8a55',pot:'#8d6a4c',screen:'#18191b',glass:'#bcd5de',
    glow:'#fff1cf',tread:'#b89a72',rail:'#3d3a37',door:'#6e4a33'
  };
  const NAMES={foyer:'Entry',vest:'Entry',study:'Study',dining:'Dining room',great:'Great room',kitchen:'Kitchen',nook:'Breakfast nook',stair:'Stair',
    garage:'Garage',mud:'Laundry & mud room',flex:'Flex room',bedroom:'Bedroom',primary:'Primary bedroom',bath:'Primary bath',wic:'Walk-in closet',bedroom3:'Bedroom'};
  const FLOOR={foyer:'tile',vest:'tile',mud:'tile',bath:'tile',kitchen:'lvp',nook:'lvp',great:'lvp',dining:'lvp',study:'lvp',flex:'carpet',
    bedroom:'carpet',primary:'carpet',wic:'carpet',stair:'carpet',garage:'concrete',bedroom3:'carpet'};

  // ------------------------------------------------------------------ the layout
  // Rectangles in the home's own feet. y=0 is the street side. Returns rooms (rect + type) and the door rules.
  function layout(p,ring){
    const {w,d,step,garage:g}=p,ref=p.reference,style=p.style||'Ranch';
    const ranch=style==='Ranch',primaryDown=style==='First-floor primary';
    const entryY=step-4,porch=Math.min(w-8,g+13);
    const notch=ref==='Alpine'?{x0:g,x1:w-11,y0:step-5}:ref==='Maple'?{x0:g,x1:porch,y0:step-8}:{x0:g,x1:porch,y0:entryY};
    const Yr=d-(ref==='Maple'?5:0);
    const hasGd=p.garageDepth!=null,gd=hasGd?p.garageDepth:Math.min(23,d-14);
    const rooms=[],rd=v=>Math.round(v*2)/2;
    const add=(id,type,x0,y0,x1,y1)=>{rooms.push({id,type,x0:rd(x0),y0:rd(y0),x1:rd(x1),y1:rd(y1)});};
    const bw=w-g,bd=Yr-step;
    const r1=Math.max(10,Math.min(14,bd*.26)),r2=Math.max(12,Math.min(16,bd*.34));
    const y1=step+r1,y2=y1+r2;
    // garage and what sits behind it
    add('garage','garage',0,0,g,gd);
    if(!hasGd){
      if(d-gd>=17){add('mud','mud',0,gd,g,gd+7);add('bed-back',ranch||primaryDown?'bedroom':'flex',0,gd+7,g,d);}
      else add('mud','mud',0,gd,g,d);
    }
    // entry: the vestibule in the notch, the foyer behind it
    add('vest','vest',notch.x0,notch.y0,notch.x1,step);
    add('foyer','foyer',g,step,notch.x1,y1);
    const frontRight=w-notch.x1>=8;
    if(frontRight)add('front-right',ranch?'study':'dining',notch.x1,step,w,y1);
    else rooms.find(r=>r.id==='foyer').x1=w;
    let xk=g+bw*.5;if(w-xk<12)xk=w-12;
    if(ranch){
      add('great','great',g,y1,w,y2);
      add('kitchen','kitchen',g,y2,xk,Yr);
      suite(xk,y2,w,Yr);
    }else{
      add('stair','stair',g,y1,g+5.5,y2);
      add('great','great',g+5.5,y1,w,y2);
      add('kitchen','kitchen',g,y2,xk,Yr);
      if(primaryDown)suite(xk,y2,w,Yr);else add('nook','nook',xk,y2,w,Yr);
    }
    if(ref==='Maple')add('bay','nook',w-22,Yr,w-6,d);
    if(!ranch&&!hasGd&&!rooms.some(r=>r.id==='bed-back')){/* the mud room already fills the column */}
    function suite(x0,ya,x1,yb){
      const bedD=Math.round((yb-ya)*.62),sx=x0+Math.round((x1-x0)*.55);
      add('primary','primary',x0,ya,x1,ya+bedD);add('bath','bath',x0,ya+bedD,sx,yb);add('wic','wic',sx,ya+bedD,x1,yb);
    }
    return {rooms,notch,Yr,gd,hasGd,ranch,stairHeight:ranch?0:1};
  }

  // Which pairs of touching rooms are joined, and how: 'open' (no wall) or 'door'.
  const OPEN=new Set(['vest|foyer','foyer|great','great|kitchen','kitchen|nook','nook|nook','great|nook','stair|foyer','stair|great','great|dining','kitchen|dining','foyer|dining','foyer|study']);
  const DOORS=[['garage','mud'],['garage','kitchen'],['garage','foyer'],['garage','flex'],['mud','kitchen'],['mud','bedroom'],['mud','flex'],['foyer','study'],['foyer','dining'],
    ['great','primary'],['primary','bath'],['primary','wic'],['great','bedroom'],['foyer','bedroom'],['kitchen','primary'],['great','study'],['foyer','flex'],['kitchen','flex'],['great','bath'],['great','mud'],['kitchen','bedroom']];
  const key2=(a,b)=>a<b?a+'|'+b:b+'|'+a;
  function openPair(a,b){return OPEN.has(a.type+'|'+b.type)||OPEN.has(b.type+'|'+a.type)||(a.type==='nook'&&b.type==='nook');}
  function doorPair(a,b){return DOORS.some(([x,y])=>(a.type===x&&b.type===y)||(a.type===y&&b.type===x));}

  // Walls from room edges: merge shared edges, classify (exterior / interior / open), and cut openings.
  function walls(rooms,ring){
    const segs=[];
    const raw={};
    for(const r of rooms){
      for(const [o,c,a,b,side] of [['h',r.y0,r.x0,r.x1,1],['h',r.y1,r.x0,r.x1,-1],['v',r.x0,r.y0,r.y1,1],['v',r.x1,r.y0,r.y1,-1]]){
        const k=o+c.toFixed(2);(raw[k]=raw[k]||{o,c,list:[]}).list.push({a,b,r,side});
      }
    }
    for(const g of Object.values(raw)){
      const pts=[...new Set(g.list.flatMap(e=>[e.a,e.b]))].sort((x,y)=>x-y);
      for(let i=0;i<pts.length-1;i++){
        const a=pts[i],b=pts[i+1],m=(a+b)/2;
        const on=g.list.filter(e=>e.a<=m&&e.b>=m);
        if(!on.length||b-a<.05)continue;
        const sides=on.map(e=>({room:e.r,side:e.side}));
        const last=segs.at(-1);
        const rs=sides.map(s=>s.room.id).sort().join('|');
        if(last&&last.o===g.o&&last.c===g.c&&Math.abs(last.b-a)<.01&&last.key===rs){last.b=b;continue;}
        segs.push({o:g.o,c:g.c,a,b,key:rs,sides,ext:sides.length===1,openings:[]});
      }
    }
    for(const s of segs){
      if(s.ext)s.in=s.sides[0].side;
      else{
        const [x,y]=s.sides.map(v=>v.room);
        s.open=openPair(x,y);s.rooms=[x,y];
      }
    }
    return segs;
  }

  // Cut doors and windows into the walls; returns the final segments.
  function openings(segs,rooms,info,p){
    const byId=Object.fromEntries(rooms.map(r=>[r.id,r]));
    const interior=segs.filter(s=>!s.ext&&!s.open);
    // one door per door-pair: the longest shared wall piece
    const done=new Set();
    const pairs=interior.filter(s=>doorPair(s.rooms[0],s.rooms[1])).sort((x,y)=>(y.b-y.a)-(x.b-x.a));
    // garage prefers the mud room, then the kitchen, foyer, flex
    for(const s of pairs){
      const [a,b]=s.rooms,k=key2(a.id,b.id);
      if(done.has(k)||s.b-s.a<3.9)continue;
      if(a.type==='garage'||b.type==='garage'){
        if([...done].some(d=>d.includes('garage')))continue;
      }
      done.add(k);
      const w=a.type==='garage'||b.type==='garage'?3:3;
      const at=Math.min(s.b-w/2-.6,Math.max(s.a+w/2+.6,(s.a+s.b)/2));
      s.openings.push({u0:at-w/2,u1:at+w/2,kind:'door',sill:0,head:6.8});
    }
    // exterior openings
    let rear=null;
    for(const s of segs){
      if(!s.ext)continue;
      const r=s.sides[0].room,len=s.b-s.a;
      const front=s.o==='h'&&s.in===1&&s.c<=p.step+.01&&(r.type==='vest'||r.type==='garage');
      const back=s.o==='h'&&s.in===-1&&s.c>=info.Yr-.01;
      if(r.type==='vest'&&front&&s.c<=info.notch.y0+.01){
        s.openings.push({u0:(s.a+s.b)/2-1.5,u1:(s.a+s.b)/2+1.5,kind:'front',sill:0,head:6.9});s.frontDoor=true;continue;
      }
      if(r.type==='garage'){
        if(s.o==='h'&&s.in===1&&s.c<.01){const w=Math.min(len-1.5,16),m=(s.a+s.b)/2;s.openings.push({u0:m-w/2,u1:m+w/2,kind:'garage',sill:0,head:7.1});}
        continue;
      }
      if(back&&(r.type==='kitchen'||r.type==='nook'||r.type==='primary')){
        if((r.type==='kitchen'&&info.ranch)||(r.type==='nook')||(r.type==='kitchen'&&!rooms.some(q=>q.type==='nook'))){
          if(!rear&&len>=7){const m=(s.a+s.b)/2;s.openings.push({u0:m-3,u1:m+3,kind:'slider',sill:0,head:6.8});rear=s;s.rearDoor=true;continue;}
        }
      }
      if(r.type==='mud'||r.type==='wic'||r.type==='stair'||(r.type==='vest'&&!front))continue;
      const bath=r.type==='bath',ww=bath?2.5:r.type==='kitchen'?3.5:4.5;
      const sill=bath?4.6:r.type==='kitchen'?3.4:r.type==='primary'||r.type==='bedroom'?2.6:2.2;
      const n=Math.max(1,Math.min(3,Math.floor((len-1)/8)));
      if(len<ww+1.4)continue;
      for(let i=0;i<n;i++){
        const m=s.a+len*(i+.5)/n;
        if(s.openings.some(o=>Math.abs((o.u0+o.u1)/2-m)<ww))continue;
        s.openings.push({u0:m-ww/2,u1:m+ww/2,kind:'window',sill,head:6.8});
      }
    }
    for(const s of segs)s.openings.sort((x,y)=>x.u0-y.u0);
    return segs;
  }

  // ------------------------------------------------------------------ furniture (placeholder)
  const overlap=(a,b,e=0)=>a[0]<b[2]+e&&a[2]>b[0]-e&&a[1]<b[3]+e&&a[3]>b[1]-e;
  // A furniture frame: rect against a wall (N=y0, S=y1, W=x0, E=x1), u along the wall, v out from it.
  function mkFrame(wall,x,y,len,dep){
    // returns map from (u,v) to plan (x,y) plus the rect
    let m,rect;
    if(wall==='N'){m=(u,v)=>[x+u,y+v];rect=[x,y,x+len,y+dep];}
    else if(wall==='S'){m=(u,v)=>[x+len-u,y+dep-v];rect=[x,y,x+len,y+dep];}
    else if(wall==='W'){m=(u,v)=>[x+v,y+u];rect=[x,y,x+dep,y+len];}
    else{m=(u,v)=>[x+dep-v,y+len-u];rect=[x,y,x+dep,y+len];}
    return {m,rect,len,dep};
  }

  function furnish(rooms,segs,info,p){
    const items=[];   // {rect, draw(ctx), solid, id}
    const keepouts=new Map(),winKeep=new Map();
    for(const r of rooms){keepouts.set(r.id,[]);winKeep.set(r.id,[]);}
    // keep doorways and open edges clear
    for(const s of segs){
      const rs=s.ext?[s.sides[0].room]:s.rooms;
      for(const room of rs){
        const side=s.ext?s.in:s.sides.find(v=>v.room===room).side;
        const list=keepouts.get(room.id);
        const strip=(u0,u1,deep)=>{
          const t=s.o==='h'?[u0,s.c+(side>0?0:-deep),u1,s.c+(side>0?deep:0)]:[s.c+(side>0?0:-deep),u0,s.c+(side>0?deep:0),u1];
          list.push(t);
        };
        for(const o of s.openings)if(o.kind!=='window')strip(o.u0-.5,o.u1+.5,o.kind==='garage'?4:3.4);
        for(const o of s.openings)if(o.kind==='window'){const w=winKeep.get(room.id),u0=o.u0-.3,u1=o.u1+.3;w.push(s.o==='h'?[u0,s.c-1.2,u1,s.c+1.2]:[s.c-1.2,u0,s.c+1.2,u1]);}
        if(s.open)strip(s.a+.3,s.b-.3,2.6);
      }
    }
    const out=[];
    for(const room of rooms){
      const placed=[],keep=keepouts.get(room.id),wk=winKeep.get(room.id);
      const x0=room.x0+.55,y0=room.y0+.55,x1=room.x1-.55,y1=room.y1-.55;
      const W=x1-x0,D=y1-y0;
      const free=rect=>rect[0]>=x0-.01&&rect[1]>=y0-.01&&rect[2]<=x1+.01&&rect[3]<=y1+.01&&!keep.some(k=>overlap(k,rect))&&!placed.some(q=>overlap(q,rect,-.05));
      const TALL=new Set(['tv','bookcase','fridge','cabs','cabinet','hang','shelf','range','heater','night','plant']);
      const put=(kind,rect,fr,extra={})=>{if(!free(rect)||(TALL.has(kind)&&wk.some(k=>overlap(k,rect))))return false;placed.push(rect);out.push({room,kind,rect,fr,...extra});return true;};
      // an item against a wall at fraction t along it (0..1) or centered
      const wallRect=(wall,len,dep,t)=>{
        const horiz=wall==='N'||wall==='S',span=horiz?W:D;
        const u=Math.max(0,Math.min(span-len,(span-len)*t));
        const x=horiz?x0+u:wall==='W'?x0:x1-dep,y=horiz?(wall==='N'?y0:y1-dep):y0+u;
        return mkFrame(wall,x,y,len,dep);
      };
      const against=(kind,len,dep,walls=['N','S','W','E'],ts=[.5,.15,.85,0,1],extra={})=>{
        for(const wl of walls)for(const t of ts){const fr=wallRect(wl,len,dep,t);if(put(kind,fr.rect,fr,{wall:wl,...extra}))return fr;}
        return null;
      };
      const center=(kind,len,dep,cx,cy,extra={})=>{
        const fr=mkFrame('N',cx-len/2,cy-dep/2,len,dep);return put(kind,fr.rect,fr,{wall:'N',...extra})?fr:null;
      };
      const cx=(x0+x1)/2,cy=(y0+y1)/2,long=W>=D?'x':'y';
      const rug=(len,dep,c)=>{center('rug',len,dep,cx,cy,{color:c,flat:true});};
      switch(room.type){
        case 'garage':{
          const fr=center('car',Math.min(7,W-8),Math.min(16,D-5),W>14?x0+W*.38:cx,Math.min(cy+1,y0+D*.5));
          against('bench',Math.min(8,W*.4),2.2,['S','W'],[.5,.2]);
          against('shelf',Math.min(7,W*.3),1.6,['E','S'],[.2,.8,.5]);
          against('heater',2,2,['S','E'],[1,0]);
          break;}
        case 'vest':case 'foyer':
          against('bench',Math.min(4,W),1.4,['W','E','S'],[.5,.1,.9]);
          against('console',3.2,1.1,['E','W','N'],[.5,.2,.8]);
          if(room.type==='foyer'&&W>6&&D>6)center('rug',Math.min(6,W-1),Math.min(5,D-2),cx,cy,{color:colors.rug2,flat:true});
          against('plant',1.5,1.5,['N','E','W'],[0,1]);
          break;
        case 'study':case 'flex':
          against('desk',5,2.3,['N','S','W','E'],[.5,.2]);against('bookcase',Math.min(4,Math.max(3,W*.35)),1,['E','W','S','N'],[.5,.1,.9]);
          if(room.type==='flex'){against('sofa',6.5,3,['N','S'],[.8,.2]);}
          rug(Math.min(8,W-2),Math.min(6,D-2),colors.rug2);
          break;
        case 'dining':
          if(W>9&&D>8){center('table',Math.min(7,W-4),Math.min(3.8,D-4),cx,cy,{chairs:true});}
          against('cabinet',4.5,1.4,['S','E','W','N'],[.5,.2,.8]);
          break;
        case 'great':{
          const tvWall=long==='x'?'S':'W';
          const tv=against('tv',Math.min(6,W*.45),1.6,[tvWall,'N','E','W'],[.5]);
          const sofaLen=Math.min(8,Math.max(6,Math.min(W,D)*.5));
          const tvWallActual=tv?out[out.length-1].wall:tvWall;
          const away=({N:'S',S:'N',W:'E',E:'W'})[tvWallActual];
          const sw=wallRect(away,sofaLen,3.1,.5);
          // pull the sofa in from its wall to make a conversation group
          const gap=Math.min(5.5,((away==='N'||away==='S')?D:W)*.38);
          const sx=away==='N'||away==='S'?sw.rect[0]:(away==='W'?x0+gap:x1-gap-3.1);
          const sy=away==='N'?y0+gap:away==='S'?y1-gap-3.1:sw.rect[1];
          const sf=mkFrame(away,sx,sy,sofaLen,3.1);
          if(!put('sofa',sf.rect,sf,{wall:away}))against('sofa',sofaLen,3.1,[away],[.5]);
          const table=center('coffee',3.6,2,(sf.rect[0]+sf.rect[2])/2+(away==='W'?3.4:away==='E'?-3.4:0),(sf.rect[1]+sf.rect[3])/2+(away==='N'?3.4:away==='S'?-3.4:0));
          against('chair',2.8,2.8,['E','W','N','S'],[.1,.9]);
          against('plant',1.5,1.5,['N','E','W','S'],[0,1]);
          putRug(Math.min(10,W-3),Math.min(8,D-3),colors.rug,sf);
          break;}
        case 'kitchen':{
          // perimeter cabinets along two walls, a range and fridge, an island or table when it fits
          const nWall=segs.find(s=>s.ext&&s.sides[0].room===room&&s.o==='h'&&s.in===-1);
          against('fridge',3,2.6,['W','E','N'],[1,0]);
          against('range',2.6,2.3,['S','N','W'],[.5,.3,.7]);
          against('sink',3,2.2,['S','N','E','W'],[.5,.8,.2]);
          against('cabs',Math.min(8,W*.7),2.1,['N','S','W','E'],[.1,.9,.5]);
          if(W>=12&&D>=11)center('island',Math.min(7,W-8),3.1,cx,cy+.5,{stools:true});
          else if(W>=9&&D>=9)center('table',4,3,cx,y1-3.2,{chairs:true});
          break;}
        case 'nook':
          center('table',Math.min(5,W-3),Math.min(3.5,D-3),cx,cy,{chairs:true});
          against('plant',1.5,1.5,['E','W','N','S'],[0,1]);
          break;
        case 'primary':{
          const bw=W>=14?6.5:5.2;
          // headboard against the wall opposite the nearest door, else the longest wall
          let bed=null;
          for(const wl of long==='x'?['N','S','W','E']:['W','E','N','S']){const fr=wallRect(wl,bw,7.2,.5);if(put('bed',fr.rect,fr,{wall:wl,king:bw>6})){bed=fr;break;}}
          against('night',1.7,1.5,['N','S','W','E'],[0,1,.1,.9]);
          against('night',1.7,1.5,['N','S','W','E'],[1,0,.9,.1]);
          against('dresser',Math.min(5.5,W*.4),1.7,['S','N','E','W'],[.5,.2,.8]);
          against('chair',2.6,2.6,['E','W','S','N'],[1,0]);
          center('rug',Math.min(9,W-2),Math.min(7,D-2),cx,cy,{color:colors.rug2,flat:true});
          break;}
        case 'bedroom':case 'bedroom3':{
          const bw=W>=11?5:3.5;
          for(const wl of long==='x'?['N','S','W','E']:['W','E','N','S']){const fr=wallRect(wl,bw,6.8,.5);if(put('bed',fr.rect,fr,{wall:wl,king:false,twin:bw<4})){break;}}
          against('night',1.6,1.4,['N','S','W','E'],[0,1,.1,.9]);
          against('dresser',Math.min(4.5,W*.4),1.6,['S','N','E','W'],[.5,.2,.8]);
          against('desk',4,2,['E','W','N','S'],[.8,.2,.5]);
          center('rug',Math.min(7,W-2),Math.min(6,D-2),cx,cy,{color:colors.rug,flat:true});
          break;}
        case 'bath':
          against('vanity',Math.min(5,W-2),1.9,['N','S','E','W'],[.5,.2,.8]);
          against('toilet',1.6,2.4,['E','W','N','S'],[1,0,.5]);
          against('tub',Math.min(5,W-1),2.6,['S','N','E','W'],[.5,.2,.8]);
          break;
        case 'wic':
          against('hang',W-.2,1.4,['N','S'],[.5]);against('hang',D-.2,1.4,['W','E'],[.5]);
          break;
        case 'mud':
          against('washer',2.4,2.4,['N','S','W','E'],[0,.2]);against('washer',2.4,2.4,['N','S','W','E'],[.4,.6,.8]);
          against('cabs',Math.min(6,W-1),1.3,['S','N','E','W'],[.5,.9,.1]);
          against('bench',4,1.4,['E','W','S','N'],[.5,.9,.1]);
          break;
        case 'stair':break;
      }
      function putRug(len,dep,c,sf){
        if(len<4||dep<4)return;
        center('rug',len,dep,cx,cy,{color:c,flat:true,under:true});
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ plan (cached per home)
  const plans=new Map();
  const planSig=h=>[h.name,h.mirror?1:0,h.profile.w,h.profile.d,h.profile.step,h.profile.garage,...h.world(0,0).map(v=>Math.round(v*10)),...h.world(h.profile.w,h.profile.d).map(v=>Math.round(v*10))].join('/');
  function frameOf(home){
    const {w}=home.profile,m=!!home.mirror;
    const Lw=(x,y)=>home.world(m?w-x:x,y);
    const o=Lw(0,0),a=Lw(1,0),b=Lw(0,1);
    const ex=[a[0]-o[0],a[1]-o[1]],ey=[b[0]-o[0],b[1]-o[1]],det=ex[0]*ey[1]-ex[1]*ey[0]||1;
    const toLocal=q=>{const dx=q[0]-o[0],dy=q[1]-o[1];return [(dx*ey[1]-dy*ey[0])/det,(ex[0]*dy-ex[1]*dx)/det];};
    return {Lw,toLocal};
  }
  const insideRing=(pt,ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;};

  function planFor(home){
    const key=keyOf(home),sig=planSig(home);
    let pl=plans.get(key);
    if(pl&&pl.sig===sig)return pl;
    const p=home.profile,ring=neighborFootprint(p,false);
    const info=layout(p,ring);
    const segs=openings(walls(info.rooms,ring),info.rooms,info,p);
    const furniture=furnish(info.rooms,segs,info,p);
    pl={key,sig,home,profile:p,ring,rooms:info.rooms,info,segs,furniture,frame:frameOf(home),solids:null,entries:null,datum:null};
    // collision boxes: wall pieces between openings, furniture
    const solids=[];
    for(const s of segs){
      if(s.open)continue;
      const t=s.ext?XWALL:WALL,lo=s.ext?(s.in>0?s.c:s.c-t):s.c-t/2,hi=lo+t;
      let a=s.a;
      for(const o of [...s.openings.filter(o=>o.kind!=='window'),{u0:s.b,u1:s.b}]){
        if(o.u0>a+.02)solids.push(s.o==='h'?[a,lo,o.u0,hi]:[lo,a,hi,o.u0]);
        a=Math.max(a,o.u1);
      }
    }
    for(const f of furniture)if(!f.flat)solids.push(f.rect);
    pl.solids=solids;
    // entries: where the visitor can step in from outside (front door, rear door)
    pl.entries=[];
    for(const s of segs)for(const o of s.openings)if(o.kind==='front'||o.kind==='slider'){
      const m=(o.u0+o.u1)/2,out=-s.in;
      pl.entries.push({kind:o.kind,x:s.o==='h'?m:s.c,y:s.o==='h'?s.c:m,out:s.o==='h'?[0,out]:[out,0],w:o.u1-o.u0});
    }
    plans.set(key,pl);return pl;
  }
  const roomAt=(pl,x,y)=>pl.rooms.find(r=>x>=r.x0&&x<=r.x1&&y>=r.y0&&y<=r.y1)||null;
  const blockedAt=(pl,x,y)=>pl.solids.some(r=>Math.hypot(Math.max(r[0]-x,0,x-r[2]),Math.max(r[1]-y,0,y-r[3]))<RAD);
  function stripAt(pl,x,y){
    for(const e of pl.entries){
      const along=(x-e.x)*e.out[0]+(y-e.y)*e.out[1],across=Math.abs((x-e.x)*e.out[1]-(y-e.y)*e.out[0]);
      if(along>=-.01&&along<3.2&&across<e.w/2-.15)return {e,along};
    }
    return null;
  }

  // Which home (if any) the point is in or at the door of.
  let locCache={pt:null,res:null,stamp:-1};
  function locate(point,pad=0){
    if(typeof walkView!=='undefined'&&locCache.pt===point&&locCache.stamp===walkView.stride&&locCache.x===point[0]&&locCache.y===point[1])return locCache.res;
    let res=null;
    for(const home of homes()){
      const {w,d}=home.profile,c=home.world(w/2,d/2);
      if(Math.hypot(point[0]-c[0],point[1]-c[1])>Math.hypot(w,d)/2+8)continue;
      const pl=planFor(home),[x,y]=pl.frame.toLocal(point);
      if(insideRing([x,y],pl.ring)){res={pl,x,y,inside:true};break;}
      const st=stripAt(pl,x,y);if(st){res={pl,x,y,inside:false,strip:st};break;}
      if(!res&&x>-pad&&x<w+pad&&y>-pad&&y<d+pad)res={pl,x,y,inside:false,near:true};
    }
    locCache={pt:point,res,stamp:walkView.stride,x:point[0],y:point[1]};
    return res;
  }
  let homeList=null,homeRev=-1;
  function homes(){
    const rev=typeof neighborRevision!=='undefined'?neighborRevision:0;
    if(homeList&&homeRev===rev)return homeList;
    const list=[];
    if(typeof neighborHomes!=='undefined')list.push(...neighborHomes);
    if(typeof neighborhoodCatalog!=='undefined')list.push(...neighborhoodCatalog.detached);
    if(typeof contextBuildings!=='undefined')for(const b of contextBuildings)if(b.home)list.push(b.home);
    homeList=list.filter(h=>h&&h.profile&&h.world&&h.profile.w);homeRev=rev;
    return homeList;
  }

  // ------------------------------------------------------------------ walking
  const datumOf=pl=>{
    const sig=(layers.terrain?'t':'f')+(typeof routeLook!=='undefined'&&routeLook.detail?'d':'n');
    if(pl.datum?.sig===sig)return pl.datum.value;
    const v=Math.max(...pl.ring.map(([x,y])=>walkTerrain(pl.frame.Lw(x,y))))+.08;
    pl.datum={sig,value:v};return v;
  };
  function canWalk(point){
    if(!enabled())return null;
    const res=locate(point);if(!res)return null;
    if(res.inside)return !blockedAt(res.pl,res.x,res.y);
    if(res.strip)return true;
    return null;
  }
  function floorAt(point){
    if(!enabled())return null;
    const res=locate(point);if(!res)return null;
    const datum=datumOf(res.pl);
    if(res.inside)return datum;
    if(res.strip){const t=1-res.strip.along/3.2,ground=walkTerrain(point);return ground+(datum-ground)*t*t*(3-2*t);}
    return null;
  }

  // ------------------------------------------------------------------ geometry
  class Batch{
    constructor(){this.pos=[];this.nor=[];this.col=[];}
    quad(a,b,c,d,color){
      const u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-b[0],d[1]-b[1],d[2]-b[2]];
      let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const l=Math.hypot(...n)||1;n=n.map(q=>q/l);
      for(const p of [a,b,c,a,c,d]){this.pos.push(...p);this.nor.push(...n);this.col.push(color.r,color.g,color.b);}
    }
    mesh(T,material){
      if(!this.pos.length)return null;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3));
      g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
      g.computeBoundingSphere();
      return new T.Mesh(g,material);
    }
  }

  function build(host,T,pl){
    const datum=datumOf(pl),Lw=pl.frame.Lw,cache=new Map();
    const col=name=>{if(name&&name.isColor)return name;let c=cache.get(name);if(!c){c=new T.Color(colors[name]||name);cache.set(name,c);}return c;};
    const P=(x,y,z)=>{const q=Lw(x,y);return [q[0],datum+z,q[1]];};
    const solid=new Batch(),glass=new Batch(),lamps=new Batch();
    const materials={
      solid:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
      glass:new T.MeshStandardMaterial({color:'#bcd5de',transparent:true,opacity:.26,roughness:.08,metalness:.1,depthWrite:false,side:T.DoubleSide}),
      lamp:Object.assign(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),{defines:{ENV_EXEMPT:''}})
    };
    materials.solid.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;','vec3 totalEmissiveRadiance = emissive * vColor;');};
    function box(batch,x0,y0,z0,x1,y1,z1,c){
      const C=typeof c==='string'||c.isColor?{all:col(c)}:c;
      const side=k=>col(C[k]||C.all);
      const q=(a,b,c2,d,k)=>batch.quad(P(...a),P(...b),P(...c2),P(...d),side(k));
      q([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],'w');
      q([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],'e');
      q([x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0],'n');
      q([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],'s');
      q([x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],'t');
      q([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],'b');
    }
    const flat=(batch,x0,y0,x1,y1,z,c,up=true)=>{
      const a=P(x0,y0,z),b=P(x1,y0,z),c2=P(x1,y1,z),d=P(x0,y1,z);
      if(up)batch.quad(a,d,c2,b,col(c));else batch.quad(a,b,c2,d,col(c));
    };
    const tau=Math.PI*2;
    function cyl(batch,cx,cy,z0,z1,r,c,seg=10){
      const C=col(c),pts=[];
      for(let i=0;i<seg;i++){const t=i/seg*tau;pts.push([cx+Math.cos(t)*r,cy+Math.sin(t)*r]);}
      for(let i=0;i<seg;i++){
        const p=pts[i],q=pts[(i+1)%seg];
        batch.quad(P(...p,z0),P(...q,z0),P(...q,z1),P(...p,z1),C);
        batch.quad(P(cx,cy,z1),P(...p,z1),P(...q,z1),P(cx,cy,z1),C);
      }
    }
    const siding=pl.profile.finish||'#8a8f88';

    // floors and ceilings
    for(const r of pl.rooms){
      flat(solid,r.x0,r.y0,r.x1,r.y1,0,colors[FLOOR[r.type]||'lvp']);
      const h=r.type==='stair'?STAIR_CEIL:CEIL;
      flat(solid,r.x0,r.y0,r.x1,r.y1,h,colors.ceiling,false);
    }
    // under-floor skirt so the lawn never shows through at the edges
    // walls
    for(const s of pl.segs){
      if(s.open)continue;
      const t=s.ext?XWALL:WALL,lo=s.ext?(s.in>0?s.c:s.c-t):s.c-t/2,hi=lo+t;
      const z0=s.ext?-SKIRT:0;
      let top=CEIL;
      if(!s.ext&&s.rooms.some(r=>r.type==='stair'))top=STAIR_CEIL;
      if(s.ext&&s.sides[0].room.type==='stair')top=STAIR_CEIL;
      const out=s.ext?(s.o==='h'?(s.in>0?'n':'s'):(s.in>0?'w':'e')):null;
      const paint=s.ext?{all:col(colors.wall),[out]:col(siding)}:{all:col(colors.wall)};
      const piece=(a,b,za,zb)=>{if(b-a<.02||zb-za<.02)return;
        if(s.o==='h')box(solid,a,lo,za,b,hi,zb,paint);else box(solid,lo,a,za,hi,b,zb,paint);};
      const trim=(a,b,za,zb,inset)=>{ // baseboard / casing proud of the wall on the room side(s)
        const sides=s.ext?[s.in]:[1,-1];
        for(const sd of sides){
          const edge=sd>0?hi:lo,o2=sd>0?hi+.05:lo-.05,l=Math.min(edge,o2),h2=Math.max(edge,o2);
          if(s.o==='h')box(solid,a,l,za,b,h2,zb,colors.trim);else box(solid,l,a,za,h2,b,zb,colors.trim);
        }
      };
      let a=s.a;
      const base=(u0,u1)=>{if(u1-u0>.2)trim(u0,u1,0,.45);};
      for(const o of s.openings){
        piece(a,o.u0,z0,top);base(a,o.u0);
        if(o.sill>0){piece(o.u0,o.u1,z0,o.sill);}
        else if(z0<0)piece(o.u0,o.u1,z0,0);
        piece(o.u0,o.u1,o.head,top);
        // casing and glass
        const cw=.12;
        if(o.kind==='window'||o.kind==='front'||o.kind==='slider'){
          const g0=o.sill+(o.kind==='window'?.12:0),g1=o.head-(o.kind==='window'?.12:0);
          const mid=(lo+hi)/2;
          if(s.o==='h')box(glass,o.u0+.1,mid-.02,g0,o.u1-.1,mid+.02,g1,'#ffffff');else box(glass,mid-.02,o.u0+.1,g0,mid+.02,o.u1-.1,g1,'#ffffff');
          if(o.kind==='window'){trim(o.u0,o.u1,o.sill-.1,o.sill+.1);}
        }
        if(o.kind==='garage'){
          const mid=(lo+hi)/2;
          // panelled overhead door, closed
          const door={all:col('#d4d0c6')};
          if(s.o==='h')box(solid,o.u0,mid-.1,0,o.u1,mid+.1,o.head,door);
          for(let i=1;i<4;i++){const z=o.head*i/4;if(s.o==='h')box(solid,o.u0,mid-.14,z-.03,o.u1,mid+.14,z+.03,'#bdb9ae');}
        }
        if(o.kind==='front'){ // open front door leaf swung back against the wall
          const sd=s.in,y=sd>0?hi:lo;
          if(s.o==='h')box(solid,o.u0,y,0,o.u0+.18,y+sd*2.8,6.8,colors.door);
        }
        // jambs and head
        const jamb=(u)=>{if(s.o==='h')box(solid,u,lo-.04,0,u+cw,hi+.04,o.head,colors.trim);else box(solid,lo-.04,u,0,hi+.04,u+cw,o.head,colors.trim);};
        if(o.kind==='door'||o.kind==='front'||o.kind==='slider'){
          jamb(o.u0);jamb(o.u1-cw);
          if(s.o==='h')box(solid,o.u0,lo-.04,o.head-.15,o.u1,hi+.04,o.head,colors.trim);else box(solid,lo-.04,o.u0,o.head-.15,hi+.04,o.u1,o.head,colors.trim);
        }
        a=o.u1;
      }
      piece(a,s.b,z0,top);base(a,s.b);
    }

    // furniture
    for(const f of pl.furniture)draw(f);
    // ceiling lights
    for(const r of pl.rooms){
      if(r.type==='stair'||r.type==='wic')continue;
      const n=(r.x1-r.x0)*(r.y1-r.y0)>260?2:1,cx=(r.x0+r.x1)/2,cy=(r.y0+r.y1)/2;
      const long=(r.x1-r.x0)>=(r.y1-r.y0);
      for(let i=0;i<n;i++){
        const off=n===1?0:(i?.25:-.25),x=long?cx+off*(r.x1-r.x0):cx,y=long?cy:cy+off*(r.y1-r.y0);
        box(lamps,x-.7,y-.7,CEIL-.08,x+.7,y+.7,CEIL-.01,colors.glow);
      }
    }
    // stairs: treads rising along y, with a rail
    for(const r of pl.rooms.filter(q=>q.type==='stair')){
      const run=r.y1-r.y0-1.2,n=Math.round(run/.83),tw=3.5,x0=r.x0+.6,y0=r.y0+.4;
      for(let i=0;i<n;i++){
        const z1=.62*(i+1)*(10.4/ (n*.62));
        box(solid,x0,y0+i*(run/n),0,x0+tw,y0+(i+1)*(run/n),Math.min(z1,10.3),{all:col(colors.tread),w:col(colors.trim),e:col(colors.trim)});
      }
      box(solid,x0+tw,y0,0,x0+tw+.12,y0+run,3,colors.rail);
      for(let i=0;i<=n;i+=3){const yy=y0+i*(run/n);box(solid,x0+tw,yy,0,x0+tw+.12,yy+.12,3.3,colors.rail);}
      // landing slab at the top so the stairwell reads as continuing up
      flat(solid,r.x0,r.y1-1.4,r.x1,r.y1,10.4,colors.carpet);
      box(solid,r.x0,r.y1-1.4,10.4,r.x1,r.y1,10.5,colors.trim);
    }
    function draw(f){
      const r=f.rect,fr=f.fr,m=fr.m,len=fr.len,dep=fr.dep;
      // oriented box in the furniture's own (u,v) frame
      const B=(batch,u0,v0,z0,u1,v1,z1,c)=>{
        const [ax,ay]=m(u0,v0),[bx,by]=m(u1,v1);
        box(batch,Math.min(ax,bx),Math.min(ay,by),z0,Math.max(ax,bx),Math.max(ay,by),z1,c);
      };
      const S=(...a)=>B(solid,...a),L=(...a)=>B(lamps,...a);
      const Cy=(u,v,z0,z1,rad,c)=>{const [x,y]=m(u,v);cyl(solid,x,y,z0,z1,rad,c);};
      switch(f.kind){
        case 'rug':if(f.flat)box(solid,r[0],r[1],.01,r[2],r[3],.06,f.color);break;
        case 'car':{
          S(.3,1,.7,len-.3,dep-1,2.2,colors.car);S(.8,4.5,2.2,len-.8,dep-4.5,3.7,colors.car);
          S(1,4.3,2.3,len-1,4.5,3.5,colors.carGlass);S(1,dep-4.5,2.3,len-1,dep-4.3,3.5,colors.carGlass);
          for(const u of [.3,len-.6])for(const v of [2.4,dep-4.1])S(u,v,0,u+.3,v+1.7,1.7,colors.black);
          break;}
        case 'bench':S(0,0,0,len,dep,2.9,colors.wood);S(0,0,2.9,len,dep,3.05,colors.darkWood);S(0,.1,4.2,len,.4,4.4,colors.metal);break;
        case 'shelf':S(0,0,0,len,dep,6,colors.metal);for(let i=1;i<5;i++)S(.1,.1,i*1.2,len-.1,dep,i*1.2+.06,colors.steel);break;
        case 'heater':Cy(len/2,dep/2,0,4.5,.95,colors.white);break;
        case 'console':S(0,0,.4,len,dep,2.6,colors.darkWood);S(.15,.1,2.6,len*.3,dep*.6,3.4,colors.pot);break;
        case 'plant':Cy(len/2,dep/2,0,.9,.5,colors.pot);Cy(len/2,dep/2,.9,3.6,.35,colors.plant);Cy(len/2,dep/2,2.3,4.6,.55,colors.plant);break;
        case 'desk':
          S(0,0,2.3,len,dep,2.5,colors.wood);S(.1,.1,0,.3,dep-.1,2.3,colors.darkWood);S(len-.3,.1,0,len-.1,dep-.1,2.3,colors.darkWood);
          S(len*.3,dep+.2,0,len*.3+1.6,dep+1.8,1.5,colors.black);S(len*.3,dep+.2,1.5,len*.3+1.6,dep+.4,3.4,colors.black);
          S(len*.35,.4,2.5,len*.65,.5,3.6,colors.screen);break;
        case 'bookcase':S(0,0,0,len,dep,6.3,colors.wood);for(let i=0;i<6;i++){S(.12,.1,.3+i*1,len-.12,dep-.05,.9+i*1,colors.cabLight);}
          for(let i=0;i<5;i++)S(.2+(i*.3)%1,.2,.3+i*1,.2+(i*.3)%1+.6,dep*.7,1.2+i*1,[colors.blanket,colors.sofa2,colors.rug,colors.sofa,colors.pot][i]);break;
        case 'sofa':
          S(0,0,0,len,dep,1.5,colors.sofa);S(0,0,1.5,len,dep*.3,3.1,colors.sofa);S(0,0,.9,.7,dep,2.4,colors.sofa);S(len-.7,0,.9,len,dep,2.4,colors.sofa);
          S(.7,dep*.3,1.5,len/2-.1,dep-.1,1.9,colors.fabric);S(len/2+.1,dep*.3,1.5,len-.7,dep-.1,1.9,colors.fabric);
          S(.9,dep*.3,1.9,2.1,dep*.3+.7,2.8,colors.sofa2);S(len-2.1,dep*.3,1.9,len-.9,dep*.3+.7,2.8,colors.blanket);break;
        case 'tv':
          S(0,0,0,len,dep,1.8,colors.darkWood);S(len*.12,dep*.45,1.8,len*.88,dep*.55,4.4,colors.screen);S(len*.45,dep*.35,1.8,len*.55,dep*.6,2,colors.black);break;
        case 'coffee':S(0,0,1.2,len,dep,1.4,colors.wood);for(const [u,v] of [[.1,.1],[len-.3,.1],[.1,dep-.3],[len-.3,dep-.3]])S(u,v,0,u+.2,v+.2,1.2,colors.darkWood);break;
        case 'chair':S(.2,.2,0,len-.2,dep-.2,1.5,colors.sofa2);S(.2,.2,1.5,len-.2,.9,3.1,colors.sofa2);S(.1,.2,1,.7,dep-.2,2.2,colors.sofa2);S(len-.7,.2,1,len-.1,dep-.2,2.2,colors.sofa2);break;
        case 'table':{
          S(0,0,2.45,len,dep,2.65,colors.wood);for(const [u,v] of [[.2,.2],[len-.45,.2],[.2,dep-.45],[len-.45,dep-.45]])S(u,v,0,u+.25,v+.25,2.45,colors.darkWood);
          if(f.chairs){
            const n=Math.max(2,Math.round(len/2.3));
            for(let i=0;i<n;i++){const u=len*(i+.5)/n-.7;for(const v of [-1.6,dep+.1]){S(u,v,0,u+1.4,v+1.5,1.5,colors.fabric);S(u,v<0?v:v+1.2,1.5,u+1.4,v<0?v+.3:v+1.5,3,colors.fabric);}}
          }
          break;}
        case 'island':
          S(0,0,0,len,dep,3,colors.cab);S(-.2,-.2,3,len+.2,dep+.2,3.15,colors.counter);
          if(f.stools)for(let i=0;i<3;i++){const u=len*(i+.5)/3;Cy(u,dep+1.1,0,2.2,.6,colors.black);Cy(u,dep+1.1,2.2,2.4,.75,colors.fabric);}
          break;
        case 'cabs':
          S(0,0,0,len,dep,3,colors.cab);S(-.05,-.05,3,len+.05,dep+.05,3.15,colors.counter);
          S(0,0,5,len,dep*.55,7.4,colors.cab);for(let i=1;i<Math.floor(len/1.5);i++)S(i*1.5,dep*.55,5.3,i*1.5+.05,dep*.55+.05,7.2,colors.black);break;
        case 'cabinet':S(0,0,0,len,dep,3.2,colors.cab);S(-.05,-.05,3.2,len+.05,dep+.05,3.35,colors.counter);S(0,0,4.2,len,dep*.6,6.6,colors.cab);break;
        case 'fridge':S(0,0,0,len,dep,6,colors.steel);S(len*.48,dep,2,len*.52,dep+.15,5.5,colors.black);S(len*.05,dep,.2,len*.95,dep+.05,3.5,colors.metal);break;
        case 'range':
          S(0,0,0,len,dep,3,colors.steel);S(.2,.3,3,len-.2,dep-.3,3.08,colors.black);for(const [u,v] of [[.7,.7],[len-.7,.7],[.7,dep-.7],[len-.7,dep-.7]])Cy(u,v,3.08,3.12,.32,colors.metal);
          S(0,0,5.2,len,dep*.5,7.2,colors.steel);break;
        case 'sink':
          S(0,0,0,len,dep,3,colors.cab);S(-.05,-.05,3,len+.05,dep+.05,3.15,colors.counter);S(len*.2,dep*.2,3.15,len*.8,dep*.85,3.17,colors.steel);
          Cy(len/2,.3,3.15,4.3,.1,colors.steel);S(0,0,5,len,dep*.55,7.4,colors.cab);break;
        case 'bed':{
          const k=f.king;
          S(0,0,0,len,dep,1.1,colors.darkWood);S(0,0,1.1,len,.3,k?4:3.7,colors.darkWood);
          S(.1,.4,1.1,len-.1,dep-.1,1.9,colors.bedding);S(.1,dep*.45,1.9,len-.1,dep-.1,2.05,colors.blanket);
          const np=f.twin?1:2;for(let i=0;i<np;i++){const w2=(len-.5)/np;S(.2+i*(w2+.1),.5,1.9,.2+i*(w2+.1)+w2-.1,1.6,2.4,colors.white);}
          break;}
        case 'night':S(0,0,0,len,dep,1.9,colors.wood);Cy(len/2,dep/2,1.9,2.6,.12,colors.black);box(lamps,...(()=>{const [x,y]=m(len/2,dep/2);return [x-.4,y-.4,2.6,x+.4,y+.4,3.4,colors.glow];})());break;
        case 'dresser':S(0,0,0,len,dep,3.1,colors.wood);for(let i=1;i<4;i++)S(.15,dep,i*.75-.05,len-.15,dep+.05,i*.75+.04,colors.darkWood);break;
        case 'vanity':S(0,0,0,len,dep,2.8,colors.cabLight);S(-.05,-.05,2.8,len+.05,dep+.05,2.95,colors.counter);
          for(let i=0;i<(len>4?2:1);i++){const u=len*(i+.5)/(len>4?2:1);S(u-.6,dep*.2,2.95,u+.6,dep*.8,2.97,colors.white);Cy(u,.3,2.95,3.5,.08,colors.steel);}
          S(.3,-.02,3.6,len-.3,.03,6.6,'#aebfc6');break;
        case 'toilet':S(.5,.1,0,len-.5,.9,2.5,colors.white);S(.3,.9,0,len-.3,dep-.2,1.3,colors.white);break;
        case 'tub':S(0,0,0,len,dep,1.8,colors.white);S(.3,.3,1.4,len-.3,dep-.3,1.82,'#cfe0e6');S(0,0,1.8,len,.1,6.8,'#cfd8dc');break;
        case 'hang':S(0,0,5.2,len,.1,5.3,colors.metal);S(0,0,2.6,len,dep,2.7,colors.wood);S(0,0,6.4,len,dep,6.5,colors.wood);for(let i=0;i<len*1.6;i++)S(i*.62+.2,.3,3.2,i*.62+.4,1,5.1,[colors.blanket,colors.sofa2,colors.fabric,colors.sofa][i%4]);break;
        case 'washer':S(0,0,0,len,dep,3,colors.white);Cy(len/2,dep,1.4,1.6,.7,colors.black);Cy(len/2,dep,1.2,1.65,.6,colors.carGlass);break;
      }
    }

    // assemble
    const group=new T.Group();group.name='neighborInterior:'+pl.key;
    const solidMesh=solid.mesh(T,materials.solid),lampMesh=lamps.mesh(T,materials.lamp),glassMesh=glass.mesh(T,materials.glass);
    for(const m of [solidMesh,lampMesh,glassMesh])if(m){m.frustumCulled=false;group.add(m);}
    glassMesh&&(glassMesh.renderOrder=2);
    group.visible=false;host.scene.add(group);
    return {host,scene:host.scene,key:pl.key,sig:pl.sig,group,materials,datum,triangles:[solid,glass,lamps].reduce((n,b)=>n+b.pos.length/9,0),
      dispose(){host.scene.remove(group);group.traverse(m=>{if(m.isMesh)m.geometry.dispose();});for(const m of Object.values(materials))m.dispose();}};
  }

  // ------------------------------------------------------------------ the exterior shell
  // render3d.js records each tagged home's vertex ranges on its meshes (userData.homeRanges); collapsing them hides the home.
  function setShell(host,key){
    if(state.hidden&&(state.hiddenKey!==key||state.hiddenScene!==host.scene)){
      for(const {attr,start,copy} of state.hidden){attr.array.set(copy,start*3);attr.needsUpdate=true;}
      state.hidden=null;host.sun&&(host.sun.shadow.needsUpdate=true);
    }
    if(!key||state.hidden)return;
    const saved=[];
    host.scene.traverse(o=>{
      const r=o.userData?.homeRanges?.get(key);if(!r||!o.geometry)return;
      const attr=o.geometry.attributes.position;
      for(const [a,b] of r){saved.push({attr,start:a,copy:attr.array.slice(a*3,b*3)});attr.array.fill(0,a*3,b*3);attr.needsUpdate=true;}
    });
    state.hidden=saved;state.hiddenKey=key;state.hiddenScene=host.scene;host.sun&&(host.sun.shadow.needsUpdate=true);
  }

  // ------------------------------------------------------------------ badge, lighting, sync
  function ensureBadge(){
    if(state.badge)return state.badge;
    const el=document.createElement('div');
    el.id='neighborInteriorBadge';el.className='interior-badge';el.hidden=true;el.setAttribute('role','status');
    el.innerHTML='<span class="ib-head"><strong class="ib-room"></strong><span class="ib-level"></span></span>';
    (document.getElementById('walkCrosshair')?.parentElement||document.body).appendChild(el);state.badge=el;return el;
  }
  function updateBadge(show,name){
    const el=ensureBadge();el.hidden=!show;
    if(!show){state.badgeKey='';return;}
    if(name===state.badgeKey)return;
    state.badgeKey=name;
    el.querySelector('.ib-room').textContent=name;
    el.querySelector('.ib-level').textContent='Illustrative layout and furniture';
  }
  function applyLighting(b){
    const l=typeof HouseInterior!=='undefined'?HouseInterior.lighting():{lamps:.5,daylight:.5};
    b.materials.lamp.color.setScalar(.35+.65*l.lamps);
    const fill=.2*Math.min(1,l.daylight*1.5);
    b.materials.solid.emissive.setRGB(fill+.42*l.lamps,fill+.36*l.lamps,fill+.27*l.lamps);
    b.materials.glass.opacity=.26+.2*(1-l.daylight);
    b.materials.glass.color.set(l.daylight>.2?'#c5dde6':'#f5d9a8');
  }
  function sync(host,T,terrain){
    if(!enabled()){if(state.built||state.active)deactivate();return;}
    const player=walkView.active?walkView.point:null;
    if(!player){if(state.active||state.built)deactivate();return;}
    const res=locate(player,14);
    if(!res){if(state.active)deactivate();return;}
    const pl=res.pl;
    if(!state.built||state.built.key!==pl.key||state.built.sig!==pl.sig||state.built.host!==host||state.built.scene!==host.scene){
      state.built?.dispose();state.built=null;setShell(host,null);
      state.built=build(host,T,pl);
    }
    const b=state.built;
    if(Math.abs(b.datum-datumOf(pl))>.001){b.dispose();state.built=build(host,T,pl);}
    const want=res.inside;
    state.built.group.visible=want;
    setShell(host,want?pl.key:null);
    if(host.verge&&!host.verge.nbWrapped){const update=host.verge.update;host.verge.update=(x,y,v)=>update(x,y,v&&!state.hideGrass);host.verge.nbWrapped=true;}
    state.hideGrass=want;state.active=want;state.sheltered=want?1:0;
    const room=want?roomAt(pl,res.x,res.y):null;
    state.room=room;
    updateBadge(want,room?NAMES[room.type]||'Room':'');
    if(want)applyLighting(state.built);
    return want;
  }
  function deactivate(){
    if(state.built){state.built.group.visible=false;if(state.hiddenScene)setShell(state.built.host,null);}
    state.active=false;state.sheltered=0;state.hideGrass=false;updateBadge(false,'');
  }

  // ------------------------------------------------------------------ check mode / tests
  // n counts from the home nearest Lot 251; type picks a room ('great', 'kitchen', 'primary', ...), default the great room.
  function nearestHomes(){
    const c=typeof gameHome==='function'?gameHome().point:[0,0];
    return homes().map(h=>({h,d:Math.hypot(...h.world(h.profile.w/2,h.profile.d/2).map((v,i)=>v-c[i]))})).sort((a,b)=>a.d-b.d).map(v=>v.h);
  }
  function goTo(name){
    const m=/^nb-(\d+)(?:-(\w+))?$/.exec(name||'');if(!m||typeof walkView==='undefined')return false;
    const home=nearestHomes()[+m[1]];if(!home)return false;
    const pl=planFor(home),type=m[2]||'great';
    const room=pl.rooms.find(r=>r.type===type)||pl.rooms.find(r=>r.type==='great')||pl.rooms[0];
    const W=room.x1-room.x0,D=room.y1-room.y0;
    let x,y,lx,ly;
    if(W>=D){x=room.x0+1.6;y=(room.y0+room.y1)/2;lx=room.x1;ly=y;}else{x=(room.x0+room.x1)/2;y=room.y0+1.6;lx=x;ly=room.y1;}
    const point=pl.frame.Lw(x,y),look=pl.frame.Lw(lx,ly);
    walkView.point=point;walkView.air=null;
    walkView.yaw=Math.atan2(look[0]-point[0],look[1]-point[1]);walkView.pitch=.05;
    walkView.ground=walkFloor(point);
    return true;
  }
  return {enabled,canWalk,floorAt,sync,needsFrame:()=>false,sheltered:()=>state.sheltered||0,goTo,keyOf,homes,plan:planFor,layout,state:()=>({active:state.active,room:state.room?.type??null,built:!!state.built,triangles:state.built?.triangles??0})};
})();
