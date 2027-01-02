/* Olde Highlander Explorer: basement-design.js. Loaded after data/basement-shared.js, basement-light.js, basement-finished.js, basement-bar.js and
   house-interactives.js, before house-interior.js.
   Draws the designs for the Lot 251 basement over the plan's shell, and runs the basement's switches and views:
     As built / Lightly finished / Fully finished (bar) / Alternate finish (full)    Play (ceiling lights) / Movie (lamps and TV backlight)
     Overview, Couch, Ping pong, Stairs, Snack bar (the same cameras in every mode) and the overview's room labels
   Dimensions, colors and positions are in the data files, one per design. Plan data (walls, posts, lights, ...) is passed in.

   HouseInterior calls: solids(), fort(), areaAt(), note() (no 3D needed), build(ctx) once per scene, sync(frame) every frame, leave().
   The camera (walk.js, camera3d.js) asks overview(), aim() and orbit().

   Lighting: the basement has its own material. It ignores the sun (no daylight comes through a floor) and adds up a short list of
   lamps per pixel, so the lighting modes cost the same as any other surface and need no shadow maps. A lamp in a closed room (the
   finished design's `rooms`) lights only that room. */
'use strict';
const BasementDesign=(()=>{
  const S=typeof OH_BASEMENT!=='undefined'?OH_BASEMENT:null;
  const HI=typeof HouseInteractives!=='undefined'?HouseInteractives:null;
  const mem={};                                          // used when house-interactives.js is missing
  const get=k=>HI?HI.get(k):mem[k],set=(k,v)=>HI?HI.set(k,v):(mem[k]=v);
  const mode=()=>{const m=get('basement:design');return !S||m==='asbuilt'?'asbuilt':S.designs[m]?m:S.defaultMode;};
  const design=()=>S?.designs[mode()]||null;             // null for "As built"
  const movie=()=>!!design()&&get('basement:light')==='movie';
  const lightsOn=()=>design()?!movie():get('basement:bulbs')!==false;
  const labelsOn=()=>get('basement:labels')!==false;
  const doorOpen=d=>get('basement:door:'+d.id)??!!d.start;
  const fort=()=>!!design()?.fort;
  const state={built:null,overview:false,yaw:0,pitch:1.1,seated:false,ui:null,uiKey:'',labels:null,labelKey:'',hidden:new Set()};
  const redraw=()=>{if(typeof draw==='function')draw();};
  // the one placeholder among the plan's fixed items: how low the duct runs hang
  const plan0=typeof OH_INTERIOR_LEVELS!=='undefined'?OH_INTERIOR_LEVELS.Birchwood.basement:null;
  if(S&&plan0)for(const r of plan0.soffits)r[4]=plan0.z+S.ductClear;

  // ------------------------------------------------------------------ layout helpers (plain numbers, no 3D)
  const has=(r,x,y)=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3];
  const centered=(x,y,w,d)=>[x-w/2,y-d/2,x+w/2,y+d/2];
  const north=D=>D.tv.side==='n';                        // TV on the north wall: the couch faces north, back to the south
  const couchRect=D=>{const c=D.couch,y=north(D)?c.backY-c.d:c.backY;return [c.x-c.w/2,y,c.x+c.w/2,y+c.d];};
  const storageRects=D=>{const s=D.storage;return [[s.x-s.d,s.y-s.w/2,s.x,s.y+s.w/2],[s.x,s.y-s.w/2,s.x+s.d,s.y+s.w/2]];};
  const consoleRect=D=>{const c=D.console,y=north(D)?D.tv.wallY:D.tv.wallY-c.d;return [c.x-c.w/2,y,c.x+c.w/2,y+c.d];};
  // a door leaf lying along direction d from its hinge, t thick each side
  const leaf=(q,d,t=.07)=>{const [x,y]=q.hinge,a=x+d[0]*q.w,b=y+d[1]*q.w;return d[0]?[Math.min(x,a),y-t,Math.max(x,a),y+t]:[x-t,Math.min(y,b),x+t,Math.max(y,b)];};
  const doorSpan=q=>{const r=leaf(q,q.shut,.05);return {r,alongX:!!q.shut[0],a:q.shut[0]?r[0]:r[1],b:q.shut[0]?r[2]:r[3]};};
  // the openings in a partition: doors that lie in it, and its own hole
  function openings(D,w){
    const r=w.rect,alongX=r[2]-r[0]>r[3]-r[1],out=w.hole?[w.hole]:[];
    for(const q of D.doors||[]){const s=doorSpan(q);if(q.kind!=='gate'&&!q.inHole&&s.alongX===alongX&&has(r,(s.r[0]+s.r[2])/2,(s.r[1]+s.r[3])/2))out.push({a:s.a,b:s.b,z0:0,z1:q.h});}
    return {alongX,holes:out.sort((p,q)=>p.a-q.a)};
  }
  // Things that stop a visitor: [x0,y0,x1,y1,z0,z1], z above the basement floor. Empty for "As built".
  function solids(){
    const D=design(),t=.12,out=[];if(!D)return out;
    const add=(r,h,z=0)=>out.push([r[0],r[1],r[2],r[3],z,h]);
    add(couchRect(D),D.couch.back);if(D.couch.chaise){const [x0,y0,x1]=D.couch.chaise;add([x0,y0,x1,couchRect(D)[1]],D.couch.back);}
    add(centered(D.ottoman.x,D.ottoman.y,D.ottoman.w,D.ottoman.d),D.ottoman.h);add(consoleRect(D),D.console.h);
    for(const [x,y] of D.lamps)add([x-.35,y-.35,x+.35,y+.35],D.lampHeight);
    add(D.pingpong.rect,D.pingpong.height);add(D.playCouch.rect,D.playCouch.h);
    if(D.storage)for(const r of storageRects(D))add(r,D.storage.h);
    for(const s of D.shelves)add(s.rect,D.shelfHeight);
    if(D.screen)for(const [x0,y0,x1,y1] of D.screen.runs)add([x0-(x0===x1?t:0),y0-(y0===y1?t:0),x1+(x0===x1?t:0),y1+(y0===y1?t:0)],D.screen.h);
    for(const q of D.doors)add(leaf(q,doorOpen(q)?q.open:q.shut),q.h);
    for(const w of D.walls||[]){
      const {alongX,holes}=openings(D,w),[x0,y0,x1,y1]=w.rect;let u=alongX?x0:y0;
      const piece=(a,b)=>{if(b-a>.01)add(alongX?[a,y0,b,y1]:[x0,a,x1,b],w.top||8.8);};
      for(const h of holes){piece(u,h.a);u=h.b;}piece(u,alongX?x1:y1);
    }
    for(const k of ['bench','snackBar','bar','island','backBar'])if(D[k])add(D[k].rect,D[k].h);
    if(D.backBar?.tall){const q=D.backBar;add([q.tall[0],q.tallY,q.tall[1],q.rect[3]],q.tallH);}
    if(D.booth){const q=D.booth;add(q.seat,q.back);add(q.table,q.tableH);for(const [x,y] of q.chairs)add(centered(x,y,1.3,1.3),2.8);}
    if(D.drinks){add(D.drinks.fridge,D.drinks.fridgeH);if(D.drinks.rect)add(D.drinks.rect,D.drinks.h);}
    if(D.barTable)add(D.barTable.rect,D.barTable.h);
    if(D.storageRoom)add(D.storageRoom.shelves,D.storageRoom.h);
    if(D.niche)add(D.niche.rect,D.niche.h);
    if(D.gym){const q=D.gym;if(q.treadmill)add(q.treadmill,4.5);if(q.bike)add(q.bike,4);if(q.tvStand){const t=q.tvStand;add([t.x-.9,t.y-t.w/2,t.x+.35,t.y+t.w/2],t.bottom+t.h);}add(q.weights,3);add(q.bench,1.5);if(q.ball){const [x,y,r]=q.ball;add([x-r*.8,y-r*.8,x+r*.8,y+r*.8],r*2);}}
    if(D.gear){add(D.gear.wall,D.gear.h);add(D.gear.far,D.gear.h);}
    if(D.kids?.kitchen)add(D.kids.kitchen,3);
    if(D.gameTable){const g=D.gameTable;add(centered(g.x,g.y,g.r*1.7,g.r*1.7),g.h);for(const [x,y] of g.chairs)add(centered(x,y,1.3,1.3),2.8);}
    for(const [x,y] of [...D.bar?.stools||[],...D.island?.stools||[],...D.barTable?.stools||[]])add([x-.4,y-.4,x+.4,y+.4],2);
    if(D.nook){add(D.nook.table,D.nook.h);add(D.nook.shelf,D.nook.shelfH);for(const [x,y] of D.nook.stools)add([x-.5,y-.5,x+.5,y+.5],1.1);}
    if(D.bath){add(D.bath.vanity,2.9);const [x,y]=D.bath.toilet;add([x-.7,y-.65,39,y+.65],2.5);}
    if(D.study){add(D.study.desk,2.5);add(D.study.bookcase,6);add(D.study.loveseat,2.6);const [x,y]=D.study.chair;add([x-.6,y-.6,x+.6,y+.6],3);}
    return out;
  }
  const areaAt=(x,y)=>{const D=design();return state.overview?'Basement overview':!D?null:(D.areas.find(r=>has(r,x,y))||[])[4]||'Basement';};
  const note=name=>{const D=design();return D?D.notes[name]||D.note:'';};

  // ------------------------------------------------------------------ the lit material
  const MAX=22,ROOMS=6;
  // moving: for things that move (the table tennis players): lit where they stand, colored by the material
  function litMaterial(T,uniforms,moving=null){
    const m=new T.MeshBasicMaterial({vertexColors:!moving,side:T.DoubleSide,fog:false,...moving});
    m.defines={ENV_EXEMPT:''};
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 bdO;varying vec3 bdP;varying vec3 bdN;')
        .replace('#include <'+(moving?'skinning':'begin')+'_vertex>',moving?`#include <skinning_vertex>
bdP=(modelMatrix*vec4(transformed,1.)).xyz-bdO;
#ifdef USE_SKINNING
bdN=mat3(modelMatrix)*objectNormal;
#else
bdN=mat3(modelMatrix)*normal;
#endif`:'#include <begin_vertex>\nbdP=position-bdO;bdN=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 bdO;uniform vec3 bdAmb;uniform vec4 bdL[${MAX}];uniform vec3 bdC[${MAX}];uniform int bdCount;uniform float bdZ[${MAX}];uniform vec4 bdR[${ROOMS}];uniform int bdRooms;uniform float bdRi[${ROOMS}];varying vec3 bdP;varying vec3 bdN;`)
        .replace('#include <color_fragment>',`#include <color_fragment>
{
  vec3 n=normalize(bdN),eye=cameraPosition-bdO-bdP;if(dot(n,eye)<0.)n=-n;
  vec3 sum=bdAmb*(.82+.18*n.y);
  float zone=0.;vec2 q=bdP.xz+n.xz*.08;   // the closed room this surface faces, 0 for the open basement
  for(int i=0;i<${ROOMS};i++){if(i>=bdRooms)break;if(all(greaterThan(q,bdR[i].xy))&&all(lessThan(q,bdR[i].zw)))zone=bdRi[i];}
  for(int i=0;i<${MAX};i++){
    if(i>=bdCount)break;
    if(abs(bdZ[i]-zone)>.5)continue;
    vec3 d=bdL[i].xyz-bdP;float r=length(d);
    sum+=bdC[i]*clamp((dot(n,d)/max(r,.01)+.3)/1.3,0.,1.)/(1.+pow(r/bdL[i].w,2.));
  }
  // carpet and concrete grain underfoot, faded out with distance
  if(n.y>.9&&bdP.y<.14){vec2 g=floor(bdP.xz*26.);float h=fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453);sum*=1.+(h-.5)*.16*clamp(1.-length(eye)/16.,0.,1.);}
  diffuseColor.rgb*=sum;
  diffuseColor.rgb=diffuseColor.rgb/(1.+.22*diffuseColor.rgb);
}`);
    };
    m.customProgramCacheKey=()=>'basement-lit-3'+(moving?'m':'');
    return m;
  }

  // ------------------------------------------------------------------ drawing
  function build(ctx){
    const {T,P,Batch,box:boxAbs,cyl:cylAbs,rod:rodAbs,beam,col,fA,frames,group,skinGroup,baseZ,ceil,plan,stair,shared,newLampMaterial}=ctx;
    const o=P(0,0,baseZ),uniforms={bdO:{value:new T.Vector3(...o)},bdAmb:{value:new T.Color(1,1,1)},
      bdL:{value:Array.from({length:MAX},()=>new T.Vector4(0,0,0,1))},bdC:{value:Array.from({length:MAX},()=>new T.Color(0,0,0))},bdCount:{value:0},
      bdZ:{value:new Array(MAX).fill(0)},bdR:{value:Array.from({length:ROOMS},()=>new T.Vector4())},bdRooms:{value:0},bdRi:{value:new Array(ROOMS).fill(0)}};
    const lit=litMaterial(T,uniforms),H=ceil-baseZ,boxCut=(r,holes,alongX,c,batch,z0=0,z1=H)=>{
      // an upright slab with rectangular openings: r in plan, holes along its length
      const at=(a,b,za,zb)=>{if(b-a>.005&&zb-za>.005)boxAbs(batch,alongX?a:r[0],alongX?r[1]:a,baseZ+za,alongX?b:r[2],alongX?r[3]:b,baseZ+zb,c);};
      let u=alongX?r[0]:r[1];
      for(const h of holes){at(u,h.a,z0,z1);at(h.a,h.b,z0,h.z0);at(h.a,h.b,h.z1,z1);u=h.b;}
      at(u,alongX?r[2]:r[3],z0,z1);
    };
    const glow0={bulbs:new Batch()};
    const C=S.colors;
    const fixtures=plan.lights.map(([x,y,area])=>{
      // a fixture on a duct run sits on its underside, a few inches in from the edge
      const u=under(x,y);return {x,y:u?Math.min(Math.max(y,u[1]+.45),u[3]-.45):y,z:u?u[4]-baseZ:H,area};});
    function under(x,y){return plan.soffits.find(r=>has([r[0]-.3,r[1]-.3,r[2]+.3,r[3]+.3],x,y));}
    function keyless(t,fix,f){cylAbs(fix,f.x,f.y,baseZ+f.z-.3,baseZ+f.z,.12,'#e8e4da',8);cylAbs(t,f.x,f.y,baseZ+f.z-.55,baseZ+f.z-.3,.1,'#fff1cf',8);}
    for(const f of fixtures)keyless(glow0.bulbs,ctx.ceilingAsBuilt,f);
    for(const p of S.pipes)rodAbs(ctx.ceilingAsBuilt,[p.from[0],p.from[1],baseZ+p.from[2]],[p.to[0],p.to[1],baseZ+p.to[2]],p.th,p.kind==='pvc'?'#ecebe6':'#b87333');
    for(const [x,y0] of S.branches)ctx.cylBox(ctx.ceilingAsBuilt,x-.25,y0,ceil+.35,.5,20.7-y0,.5,'#b9bdc0','y',10,true);
    // ---------------------------------------------------------------- one design, in batches of its own
    function make(key){
    const D=S.designs[key],C={...S.colors,...D.colors},part={key,D,C,ceiling:new Batch(),room:new Batch(),table:new Batch(),glass:new Batch(),doors:D.doors.map(()=>({shut:new Batch(),open:new Batch(),shutGlass:new Batch(),openGlass:new Batch()})),spots:[],
      glow:{fixtures:new Batch(),bulbs:new Batch(),lamps:new Batch(),picture:new Batch()}};
    const room=part.room,b=part,glow=part.glow,finished=!!D.walls;
    const box=(x0,y0,z0,x1,y1,z1,c,t=room)=>boxAbs(t,x0,y0,baseZ+z0,x1,y1,baseZ+z1,c);
    const cyl=(x,y,z0,z1,r,c,seg=12,t=room)=>cylAbs(t,x,y,baseZ+z0,baseZ+z1,r,c,seg);
    const quad=(a,b2,c2,d,c,t=room)=>t.quad(P(a[0],a[1],baseZ+a[2]),P(b2[0],b2[1],baseZ+b2[2]),P(c2[0],c2[1],baseZ+c2[2]),P(d[0],d[1],baseZ+d[2]),col(c));
    const flat=(r,z,c,t=room)=>quad([r[0],r[1],z],[r[0],r[3],z],[r[2],r[3],z],[r[2],r[1],z],c,t);
    // a soft block: clipped corners and a rounded-over top
    function soft(x0,y0,z0,x1,y1,z1,c,e=.12,t=room){
      const ring=(i,z)=>{const k=e*.8;return [[x0+i+k,y0+i,z],[x1-i-k,y0+i,z],[x1-i,y0+i+k,z],[x1-i,y1-i-k,z],[x1-i-k,y1-i,z],[x0+i+k,y1-i,z],[x0+i,y1-i-k,z],[x0+i,y0+i+k,z]];};
      const a=ring(0,z0),b2=ring(0,z1-e),c2=ring(e*.35,z1-e*.3),d=ring(e,z1);
      for(const [p,q] of [[a,b2],[b2,c2],[c2,d]])for(let i=0;i<8;i++){const j=(i+1)%8;quad(p[i],p[j],q[j],q[i],c,t);}
      for(let i=1;i<7;i++)quad(d[0],d[i],d[i+1],d[0],c,t);
    }
    // soft dark patches where things stand on the floor
    const sh={pos:[],col:[]},tableSh={pos:[],col:[]};
    function shade(r,alpha=.42,s=.45,z=.085,sh0=sh){
      const [x0,y0,x1,y1]=r,i=.12,X=[x0-s,x0+i,x1-i,x1+s],Y=[y0-s,y0+i,y1-i,y1+s],A=(a,b2)=>a>0&&a<3&&b2>0&&b2<3?alpha:0;
      for(let a=0;a<3;a++)for(let b2=0;b2<3;b2++){
        // split each corner along the diagonal that keeps the fade round
        const q=[[a,b2],[a,b2+1],[a+1,b2+1],[a+1,b2]],k=a===b2?[0,1,2,0,2,3]:[1,2,3,1,3,0];
        for(const n of k){const [u,v]=q[n];sh0.pos.push(...P(X[u],Y[v],baseZ+z));sh0.col.push(0,0,0,A(u,v));}
      }
    }

    if(!D.hidePipes)for(const p of S.pipes)rodAbs(part.ceiling,[p.from[0],p.from[1],baseZ+p.from[2]],[p.to[0],p.to[1],baseZ+p.to[2]],p.th,C.ceiling);
    for(const [x,y0] of S.branches)ctx.cylBox(part.ceiling,x-.25,y0,ceil+.35,.5,20.7-y0,.5,C.ceiling,'y',10,true);

    // --- posts: pads, oak wraps, the rest painted black
    const near=(list,x,y)=>(list||[]).find(p=>Math.hypot(p[0]-x,p[1]-y)<.5);
    for(const [x,y,kind] of plan.posts){
      if(near(D.hiddenPosts,x,y))continue;               // inside a wall
      const r=kind==='wood'?.23:.146,top=H-.9;
      const wrap=near(D.wraps?.list,x,y);
      if(wrap?.[2]==='slim'){const h=D.wraps.slim/2;box(x-h,y-h,0,x+h,y+h,top,C.wall);box(x-h-.03,y-h-.03,0,x+h+.03,y+h+.03,.38,C.trim);continue;}
      if(wrap){const h=D.wraps.size/2;box(x-h,y-h,0,x+h,y+h,top,C.oak);box(x-h-.04,y-h-.04,0,x+h+.04,y+h+.04,.4,C.oakDark);box(x-h-.04,y-h-.04,top-.25,x+h+.04,y+h+.04,top,C.oakDark);continue;}
      if(kind==='wood')box(x-.23,y-.23,0,x+.23,y+.23,top,C.post);else{cyl(x,y,0,top,r,C.post,10);box(x-.3,y-.3,0,x+.3,y+.3,.05,C.post);}
      const pad=near(D.pads.list,x,y);if(!pad)continue;
      const R=r+D.pads.thick,pc=C[pad[2]];
      cyl(x,y,.06,D.pads.height-.04,R,pc,16);cyl(x,y,D.pads.height-.04,D.pads.height,R-.05,pc,16);
      shade([x-R,y-R,x+R,y+R],.4,.3);
    }

    // --- floors
    const clip=(r,sx,sy,ox,oy,f)=>{for(let i=Math.floor((r[0]-ox)/sx);ox+i*sx<r[2]-.001;i++)for(let j=Math.floor((r[1]-oy)/sy);oy+j*sy<r[3]-.001;j++){
      const q=[Math.max(r[0],ox+i*sx),Math.max(r[1],oy+j*sy),Math.min(r[2],ox+(i+1)*sx),Math.min(r[3],oy+(j+1)*sy)];if(q[2]-q[0]>.01&&q[3]-q[1]>.01)f(q,i,j);}};
    const tt=D.tile?.thick||.05;
    for(const q of D.floors){
      const r=q.rect;
      if(q.kind==='checker'){
        const {size,origin}=D.tile,L=D.loop;
        clip(r,size,size,...origin,(c,i,j)=>{const cx=origin[0]+(i+.5)*size,cy=origin[1]+(j+.5)*size,odd=(i+j)&1,lane=has(L.outer,cx,cy)&&!has(L.hole,cx,cy);
          flat(c,tt,lane?(odd?C.loopDark:C.loopLight):odd?C.tileDark:C.tileLight);});
      }else if(q.kind==='plank'){
        flat(r,q.thick-.006,C.plankGap);                 // 7 in boards, 5 ft long, joints staggered by row
        for(let j=Math.floor(r[1]/.583);j*.583<r[3];j++)clip([r[0],Math.max(r[1],j*.583),r[2],Math.min(r[3],(j+1)*.583)],5,50,(j*1.9)%5,0,(c,i)=>{
          if(c[3]-c[1]>.03&&c[2]-c[0]>.03)flat([c[0]+.008,c[1]+.008,c[2]-.008,c[3]-.008],q.thick,C.plank[Math.abs(i*3+j*5+(i*j)%3)%C.plank.length]);});
      }else if(q.kind==='tile'){
        flat(r,q.thick-.006,C.grout);clip(r,1,2,33.2,37.05,(c,i,j)=>{if(c[3]-c[1]>.05&&c[2]-c[0]>.05)flat([c[0]+.015,c[1]+.015,c[2]-.015,c[3]-.015],q.thick,(i+j)&1?C.tileA:C.tileB);});
      }else flat(r,q.thick,C[q.color]);
    }
    for(const r of D.strips)box(r[0],r[1],0,r[2],r[3],.085,C.strip);
    if(D.screen&&D.screen.style!=='rail')for(const [x0,y0,x1,y1] of D.screen.runs)box(x0-(x0===x1?.07:0),y0-(y0===y1?.07:0),0,x1+(x0===x1?.07:0),y1+(y0===y1?.07:0),.07,C.strip);

    // --- finished walls, ceilings, doors
    if(finished){
      const wc={all:C.wall,t:C.wallCap},bh=.38,winHoles=(axis,at)=>axis==='y'?plan.windows.filter(w=>Math.abs(w[0]-at)<2).map(w=>({a:w[1],b:w[3],z0:w[4]-baseZ,z1:w[5]-baseZ})):[];
      for(const [axis,at,u0,u1,dir,high] of D.lining){
        const t=D.furring,lo=dir>0?at-t:at,hi=dir>0?at:at+t,r=axis==='x'?[u0,lo,u1,hi]:[lo,u0,hi,u1],holes=winHoles(axis,at).filter(h=>h.a>u0&&h.b<u1);
        boxCut(r,holes,axis==='x',wc,room,0,high||H);
        const s=dir*.05,bb=axis==='x'?[u0,Math.min(at,at+s),u1,Math.max(at,at+s)]:[Math.min(at,at+s),u0,Math.max(at,at+s),u1];
        box(bb[0],bb[1],.05,bb[2],bb[3],bh,C.trim);
        for(const h of holes){                            // oak casing and a deeper sill, and the returns back to the window
          const x=(a,b2)=>[Math.min(at+dir*a,at+dir*b2),Math.max(at+dir*a,at+dir*b2)],[c0,c1]=x(0,.06),[s0,s1]=x(-.2,.3);
          box(c0,h.a-.28,h.z0-.28,c1,h.a,h.z1+.28,C.oak);box(c0,h.b,h.z0-.28,c1,h.b+.28,h.z1+.28,C.oak);box(c0,h.a,h.z1,c1,h.b,h.z1+.28,C.oak);box(s0,h.a-.34,h.z0-.1,s1,h.b+.34,h.z0,C.oak);
        }
      }
      for(const w of D.walls){
        const r=w.rect,{alongX,holes}=openings(D,w);boxCut(r,holes,alongX,w.color?{all:C[w.color],t:C.wallCap}:wc,room,0,w.top||H);
        if(!w.top)boxAbs(part.ceiling,r[0],r[1],ceil,r[2],r[3],-.07,C.ceiling);      // on up between the joists
        boxCut([r[0]-(alongX?0:.05),r[1]-(alongX?.05:0),r[2]+(alongX?0:.05),r[3]+(alongX?.05:0)],holes.map(h=>({...h,a:h.a-.26,b:h.b+.26,z0:.05,z1:9})),alongX,C.trim,room,.05,bh);
        for(const h of holes)for(const s of [0,1]){         // oak casing on both faces
          const p=alongX?(s?r[3]:r[1]-.07):(s?r[2]:r[0]-.07),c=(a,b2,z0,z1)=>alongX?box(a,p,z0,b2,p+.07,z1,C.oak):box(p,a,z0,p+.07,b2,z1,C.oak);
          c(h.a-.27,h.a,.05,h.z1+.27);c(h.b,h.b+.27,.05,h.z1+.27);c(h.a,h.b,h.z1,h.z1+.27);
        }
      }
      const cz=H-.09;                                  // just under the framing
      for(const r of D.ceilings)box(r[0],r[1],cz,r[2],r[3],H,C.drywallCeiling,part.ceiling);
      if(D.soffits)for(const r of D.soffits)box(r[0],r[1],D.soffitZ,r[2],r[3],H,C.drywallCeiling,part.ceiling);
      else{
        const f=D.soffit,z=S.ductClear-f.drop;box(...f.rect.slice(0,2),z,...f.rect.slice(2),H,C.drywallCeiling,part.ceiling);
        box(f.rect[0]-.05,14.5,cz-.02,f.rect[0],f.rect[3],H+1.1,C.trim,part.ceiling);                 // the drywall's edge where the TV room is open
        box(f.rect[0]-.05,f.rect[1],z-.02,f.rect[0],f.rect[3],H,C.trim,part.ceiling);
      }
    }
    D.doors.forEach((q,i)=>{
      if(q.kind==='gate')return;
      for(const [dir,batch,pane] of [[q.shut,part.doors[i].shut,part.doors[i].shutGlass],[q.open,part.doors[i].open,part.doors[i].openGlass]]){
        const r=leaf(q,dir),ax=!!dir[0];
        if(q.glass){           // black frame round one clear pane, a bar handle on both faces
          const [hx,hy]=q.hinge,sg=dir[0]+dir[1],part2=(u0,u1,v,z0,z1,c,to)=>{const a=Math.min(sg*u0,sg*u1),b2=Math.max(sg*u0,sg*u1);ax?box(hx+a,hy-v,z0,hx+b2,hy+v,z1,c,to):box(hx-v,hy+a,z0,hx+v,hy+b2,z1,c,to);};
          part2(0,.3,.07,.07,q.h-.03,C.black,batch);part2(q.w-.3,q.w,.07,.07,q.h-.03,C.black,batch);part2(.3,q.w-.3,.07,.07,.5,C.black,batch);part2(.3,q.w-.3,.07,q.h-.35,q.h-.03,C.black,batch);
          part2(.3,q.w-.3,.015,.5,q.h-.35,'#dfe9ea',pane);part2(q.w-.2,q.w-.12,.17,2.7,4.1,C.steel,batch);continue;
        }
        box(r[0],r[1],.07,r[2],r[3],q.h-.03,C.door,batch);
        // two recessed-look panels and a black lever on both faces, away from the hinge
        const [hx,hy]=q.hinge,at=(u,v,w,h2,z0,z1,c)=>{const a=dir[0]+dir[1]>0?u:-u-w;ax?box(hx+a,hy+v,z0,hx+a+w,hy+v+h2,z1,c,batch):box(hx+v,hy+a,z0,hx+v+h2,hy+a+w,z1,c,batch);};
        for(const v of [-.085,.07]){for(const [z0,z1] of [[.5,2.9],[3.5,q.h-.5]])at(.4,v,q.w-.8,.015,z0,z1,C.trim);at(q.w-.55,v<0?-.16:.07,.4,.09,3.05,3.13,C.black);at(q.w-.26,v<0?-.1:.07,.14,.03,2.98,3.2,C.black);}
      }
    });

    // --- TV zone. Drawn as if the TV were on a south wall; for a north wall everything here is mirrored (y -> -y).
    const s=north(D)?-1:1,flip=r=>s>0?r:[r[0],-r[3],r[2],-r[1]];
    ((box,cyl,soft,shade,couchRect,consoleRect)=>{
      const t=D.tv,w=t.inches*.8716/12,h=t.inches*.4903/12,x0=t.x-w/2,x1=t.x+w/2,y=s*t.wallY,z0=t.bottom,z1=z0+h;
      if(t.stand)for(const u of [-1,1])box(t.x+u*w*.32-.06,y-.62,z0-.12,t.x+u*w*.32+.06,y,z0+.03,C.black);       // on its own feet, on the console
      else box(t.x-1.2,y-.16,z0+h*.3,t.x+1.2,y,z0+h*.7,C.black);                     // wall mount, across the studs
      box(x0,y-.32,z0,x1,y-.16,z1,C.tv);
      const c=D.console,[a0,b0,a1,b1]=consoleRect(D);
      box(a0,b0+.05,.3,a1,b1-.02,c.h,C.console);for(const x of [a0+.15,a1-.3])for(const yy of [b0+.1,b1-.25])box(x,yy,.07,x+.15,yy+.15,.3,C.black);
      for(let i=1;i<3;i++)box(a0+c.w*i/3-.015,b0+.035,.38,a0+c.w*i/3+.015,b0+.05,c.h-.08,C.black);
      shade([a0,b0,a1,b1],.45,.4);
      const k=D.couch,[x,yb,xe,yf]=couchRect(D),arm=.62,n=3,iw=(xe-x-2*arm)/n;
      box(x+.25,yb+.2,.07,xe-.25,yf-.3,.35,C.black);
      soft(x+.05,yb+.05,.3,xe-.05,yf-.1,k.seat-.45,C.sofa,.08);
      soft(x,yb,.3,x+arm,yf,k.seat+.6,C.sofa,.16);soft(xe-arm,yb,.3,xe,yf,k.seat+.6,C.sofa,.16);
      soft(x+arm-.1,yb,.3,xe-arm+.1,yb+.55,k.back,C.sofa,.14);
      for(let i=0;i<n;i++){const u=x+arm+i*iw;soft(u+.02,yb+.5,k.seat-.5,u+iw-.02,yf-.02,k.seat,C.sofaLight,.13);soft(u+.04,yb+.4,k.seat-.04,u+iw-.04,yb+1.05,k.back+.1,C.sofaLight,.18);}
      soft(x+arm+.05,yb+1.0,k.seat-.02,x+arm+1.25,yb+1.4,k.seat+1.05,C.pillow,.18);soft(xe-arm-1.25,yb+1.0,k.seat-.02,xe-arm-.05,yb+1.4,k.seat+1.05,C.pillow,.18);
      shade(couchRect(D),.5,.5);
      const q=D.ottoman,r=centered(q.x,s*q.y,q.w,q.d);soft(r[0],r[1],.07,r[2],r[3],q.h,C.ottoman,.2);shade(r,.45,.4);
      for(const [lx,y1] of D.lamps){const ly=s*y1;cyl(lx,ly,.07,.14,.46,C.black,18);cyl(lx,ly,.14,D.lampHeight-.5,.035,C.black,8);shade([lx-.4,ly-.4,lx+.4,ly+.4],.35,.3);}
    })(...(s>0?[box,cyl,soft,shade]:[(x0,y0,z0,x1,y1,z1,...q)=>box(x0,-y1,z0,x1,-y0,z1,...q),(x,y,...q)=>cyl(x,-y,...q),(x0,y0,z0,x1,y1,z1,...q)=>soft(x0,-y1,z0,x1,-y0,z1,...q),(r,...q)=>shade(flip(r),...q)]),D=>flip(couchRect(D)),D=>flip(consoleRect(D)));
    if(D.couch.chaise){   // the sectional's return: its back along the west side, an arm at the far end
      const k=D.couch,[x0,y0,x1]=k.chaise,y1=couchRect(D)[1]+.1,yb=couchRect(D)[3],m=(y0+.6+y1)/2;
      box(x0+.3,y0+.25,.07,x1-.25,y1,.35,C.black);soft(x0+.05,y0+.05,.3,x1-.05,y1+.1,k.seat-.45,C.sofa,.08);
      soft(x0,y0,.3,x1,y0+.62,k.seat+.6,C.sofa,.16);soft(x0,y0+.1,.3,x0+.58,yb,k.back,C.sofa,.14);
      for(const [a,c] of [[y0+.62,m],[m,y1]]){soft(x0+.5,a+.02,k.seat-.5,x1-.02,c-.02,k.seat,C.sofaLight,.13);soft(x0+.4,a+.04,k.seat-.04,x0+1.05,c-.04,k.back+.1,C.sofaLight,.18);}
      soft(x0+1,y0+.7,k.seat-.02,x0+1.4,y0+1.9,k.seat+1.05,C.cushion,.18);shade([x0,y0,x1,y1],.5,.5);
    }
    // --- ping pong. Drawn as if its long side ran east-west; for a table turned north-south x and y are swapped.
    const turned=D.pingpong.rect[3]-D.pingpong.rect[1]>D.pingpong.rect[2]-D.pingpong.rect[0],swap=r=>turned?[r[1],r[0],r[3],r[2]]:r;
    ((box,cyl,flat,shade,ball)=>{
      const p=D.pingpong,[x0,y0,x1,y1]=swap(p.rect),h=p.height,m=(x0+x1)/2,my=(y0+y1)/2,z=h+.004;
      box(x0,y0,h-.09,x1,y1,h,C.table);box(x0+.3,y0+.25,h-.3,x1-.3,y1-.25,h-.09,C.tableFrame);
      for(const r of [[x0,y0,x1,y0+.065],[x0,y1-.065,x1,y1],[x0,y0,x0+.065,y1],[x1-.065,y0,x1,y1],[x0,my-.016,x1,my+.016]])flat(r,z,C.tableLine);
      for(const x of [x0+.9,x1-1.05,m-1.3,m+1.15])for(const y of [y0+.5,y1-.65])box(x,y,tt,x+.15,y+.15,h-.2,C.tableFrame);
      for(const x of [x0+.9,x1-1.05])box(x+.03,y0+.5,.7,x+.12,y1-.5,.82,C.tableFrame);
      for(const y of [y0-.5,y1+.46])box(m-.03,y,h-.12,m+.03,y+.04,h+.5,C.tableFrame);
      box(m-.008,y0-.48,h+.46,m+.008,y1+.48,h+.5,C.tableLine);
      for(let y=y0-.44;y<y1+.44;y+=.13)box(m-.006,y,h+.02,m+.006,y+.018,h+.46,C.net);
      for(let k=1;k<6;k++)box(m-.006,y0-.48,h+.02+k*.073,m+.006,y1+.48,h+.032+k*.073,C.net);
      for(const [x,y,c,d] of [[x0+.9,y0+1.5,'#b5352f',1],[x1-.9,y1-1.5,'#2b2b2e',-1]]){cyl(x,y,h+.005,h+.05,.25,c,14);box(Math.min(x+d*.2,x+d*.58),y-.045,h+.005,Math.max(x+d*.2,x+d*.58),y+.045,h+.06,C.wood);}
      ball(x0+1.6,y0+2.3,baseZ+h+.066,.066,'#f6f3ea');
      shade([x0+.5,y0+.4,x1-.5,y1-.4],.3,1.1);
    })(...(([box,cyl,flat,shade,ball])=>turned?[(x0,y0,z0,x1,y1,z1,...q)=>box(y0,x0,z0,y1,x1,z1,...q),(x,y,...q)=>cyl(y,x,...q),(r,...q)=>flat(swap(r),...q),(r,...q)=>shade(swap(r),...q),(x,y,...q)=>ball(y,x,...q)]:[box,cyl,flat,shade,ball])(
      // a batch of its own, so a match (js/table-tennis-game.js) can take its place
      [(x0,y0,z0,x1,y1,z1,c)=>box(x0,y0,z0,x1,y1,z1,c,part.table),(x,y,z0,z1,r,c,seg)=>cyl(x,y,z0,z1,r,c,seg,part.table),(r,z,c)=>flat(r,z,c,part.table),(r,alpha,s)=>shade(r,alpha,s,.085,tableSh),(x,y,...q)=>ctx.ball(part.table,x,y,...q)]));
    // --- play
    {
      if(D.ballWall){
        const w=D.ballWall,[x0,y0,x1,y1]=w.rect,m=(y0+y1)/2;
        box(x0,y0,.1,x1,y1,.1+w.h,{all:C.plywood,n:C.plywoodEdge,s:C.plywoodEdge,t:C.plywoodEdge});box(x1,m-.012,.1,x1+.004,m+.012,.1+w.h,C.plywoodEdge);
        for(const y of [y0+.15,m-.15,m+.15,y1-.15])for(let z=.5;z<w.h;z+=1.25)box(x1,y-.02,z-.02,x1+.006,y+.02,z+.02,'#6f6a60');
      }
      for(const [x,yy,r,c] of D.balls){ctx.ball(room,x,yy,baseZ+tt+r,r,c);shade([x-r*.5,yy-r*.5,x+r*.5,yy+r*.5],.4,r*.6);}
      const k=D.playCouch,[x0,y0,x1,y1]=k.rect,half=(x0+x1)/2;      // foam blocks, back to the north wall
      soft(x0,y0,tt,half-.02,y1,k.h*.5,C.foamA,.1);soft(half+.02,y0,tt,x1,y1,k.h*.5,C.foamA,.1);
      soft(x0,y0,k.h*.5,half-.02,y1,k.h,C.foamB,.1);soft(half+.02,y0,k.h*.5,x1,y1,k.h,C.foamB,.1);
      soft(x0+.05,y0,k.h,half-.04,y0+.7,k.back,C.foamC,.16);soft(half+.04,y0,k.h,x1-.05,y0+.7,k.back,C.foamC,.16);
      shade(k.rect,.45,.4);
    }
    // open toy cubbies: rect in plan, `d` the way they face along x
    const cubbies=([a,c0,b2,c1],h,d,cols,rows,seed)=>{
      const p=.06,z0=.08,f=d<0?a:b2,cw=(c1-c0-p)/cols,rh=(h-z0)/rows,in0=d>0?a+p:a+.02,in1=d>0?b2-.02:b2-p;
      box(a,c0,h-p,b2,c1,h,C.storage);box(a,c0,z0,b2,c1,z0+p,C.storage);box(a,c0,z0,b2,c0+p,h,C.storage);box(a,c1-p,z0,b2,c1,h,C.storage);
      box(d>0?a:b2-p,c0,z0,d>0?a+p:b2,c1,h,C.storageInside);
      for(let r=1;r<rows;r++)box(in0,c0,z0+r*rh-p/2,in1,c1,z0+r*rh+p/2,C.storage);
      for(let j=1;j<cols;j++)box(in0,c0+j*cw,z0,in1,c0+j*cw+p,h,C.storage);
      for(let j=0;j<cols;j++)for(let r=0;r<rows;r++){
        if((j+r*2+seed)%5===4)continue;
        const y0=c0+j*cw+p+.06,y1=c0+(j+1)*cw-.06,zz=z0+r*rh+p,e=-d;
        box(Math.min(f+e*.08,f+e*1.05),y0,zz,Math.max(f+e*.08,f+e*1.05),y1,zz+rh*.66,C.bins[(j+r+seed*2)%C.bins.length]);
        box(Math.min(f+e*.07,f+e*.08),(y0+y1)/2-.16,zz+rh*.42,Math.max(f+e*.07,f+e*.08),(y0+y1)/2+.16,zz+rh*.5,C.tableLine);
      }
    };
    if(D.storage){storageRects(D).forEach((r,i)=>cubbies(r,D.storage.h,i?1:-1,3,2,i));const q=storageRects(D);shade([q[0][0],q[0][1],q[1][2],q[1][3]],.45,.4);}
    if(D.bench){const r=D.bench.rect,h=D.bench.h;cubbies(r,h-.25,1,6,1,1);const n=3,l=(r[3]-r[1])/n;for(let i=0;i<n;i++)soft(r[0],r[1]+i*l+.02,h-.25,r[2]+.04,r[1]+(i+1)*l-.02,h,C.cushion,.09);shade(r,.4,.35);}
    // --- shelving with lidded totes
    for(const {rect:[x0,y0,x1,y1],face} of D.shelves){
      const h=D.shelfHeight,alongX=face==='n',len=alongX?x1-x0:y1-y0,bays=Math.round(len/3.2),n=4,z0=tt;
      // a box at u along the run, v from the front edge back to the wall
      const at=(u0,u1,v0,v1,za,zb,c)=>alongX?box(x0+u0,y0+v0,za,x0+u1,y0+v1,zb,c):box(x0+v0,y0+u0,za,x0+v1,y0+u1,zb,c),dep=alongX?y1-y0:x1-x0;
      for(let i=0;i<=bays;i++)for(const v of [0,dep-.1]){const u=Math.min(len-.1,i*len/bays);at(u,u+.1,v,v+.1,z0,h,C.shelf);}
      for(let k=0;k<n;k++){
        const z=.35+k*(h-.45)/(n-1);at(0,len,.02,dep-.02,z-.06,z,C.shelfBoard);at(0,len,0,.03,z-.13,z+.01,C.shelf);
        if(k===n-1)continue;
        for(let i=0;i<bays;i++)for(let j=0;j<2;j++){
          const q=(i*3+j*2+k*5+(alongX?0:1))%7;if(q===6)continue;
          const w=len/bays,u0=i*w+.16+j*(w-.2)/2,u1=u0+(w-.2)/2-.14,hh=q%3===0?.85:1.12;
          at(u0+.04,u1-.04,.16,dep-.16,z,z+hh,C.totes[q%4]);at(u0,u1,.12,dep-.12,z+hh,z+hh+.09,q%2?C.storage:C.shelf);
        }
      }
      shade([x0,y0,x1,y1],.4,.35);
    }
    // --- utility screen: upright slats on two rails, and the gate
    if(D.screen){
      const q=D.screen,t=q.thick,step=q.slat+q.gap,rail=q.style==='rail';      // 'rail': thin black bars between two slim rails
      const run=(x0,y0,x1,y1,target)=>{
        const alongX=Math.abs(x1-x0)>Math.abs(y1-y0),len=alongX?x1-x0:y1-y0,n=Math.max(1,Math.round(len/step)),st=len/n,sl=st*q.slat/step;
        const piece=(u0,u1,v0,v1,z0,z1,c)=>alongX?box(x0+u0,y0+v0,z0,x0+u1,y0+v1,z1,c,target):box(x0+v0,y0+u0,z0,x0+v1,y0+u1,z1,c,target);
        const padHit=u=>plan.posts.some(([px,py])=>Math.hypot((alongX?x0+u:x0)-px,(alongX?y0:y0+u)-py)<.46);
        for(let i=0;i<n;i++){const u=i*st+(st-sl)/2;if(!padHit(u+sl/2))piece(u,u+sl,-t/2,t/2,.15,q.h,rail?C.black:i%3?C.wood:C.woodDark);}
        if(rail)for(const z of [.12,q.h-.07])piece(0,len,-.04,.04,z,z+.07,C.black);else for(const z of [.55,q.h-.7])piece(0,len,t/2,t/2+.09,z,z+.28,C.woodDark);
        return piece;
      };
      for(const r of q.runs)run(...r,room);
      for(const [x,y] of q.posts){const e=rail?.05:.09;box(x-e,y-e,.05,x+e,y+e,q.h+.06,rail?C.black:C.woodDark);}
      D.doors.forEach((g,i)=>{
        if(g.kind!=='gate')return;
        const {shut,open}=part.doors[i],a=leaf(g,g.shut,0),o=leaf(g,g.open,0),[hx]=g.hinge;
        const lz=Math.min(3.35,g.h-.55);run(a[0],a[1]+.05,a[2],a[3]-.05,shut);box(hx+.05,a[1]+.12,lz,hx+.16,a[1]+.32,lz+.4,C.black,shut);box(hx-.02,a[1]-.1,lz+.15,hx+.14,a[1]+.3,lz+.25,C.black,shut);
        run(o[0]+.1,o[1],o[2]-.05,o[3],open);box(o[2]-.35,o[1]-.14,lz,o[2]-.15,o[1]-.03,lz+.4,C.black,open);
      });
    }
    // --- the finished rooms' own things
    if(finished){
      const {snackBar:sb,bar,bath,study}=D,shelfLine=(r,z,c)=>box(r[0],r[1],z,r[2],r[3],z+.1,c);
      // a stool or chair: oak seat on black legs, `back` to one side (dx,dy) when given
      const stool=(x,y,z,back)=>{soft(x-.55,y-.55,z-.2,x+.55,y+.55,z,C.oak,.08);for(const u of [-.42,.34])for(const v of [-.42,.34])box(x+u,y+v,.05,x+u+.08,y+v+.08,z-.18,C.black);
        for(const v of [-.42,.34]){box(x-.4,y+v,z*.33,x+.4,y+v+.06,z*.33+.06,C.black);box(x+v,y-.4,z*.33,x+v+.06,y+.4,z*.33+.06,C.black);}
        if(back){const [dx,dy]=back,a=x+dx*.5,b2=y+dy*.5,w=dx?.06:.5,d=dx?.5:.06;box(a-w,b2-d,z+.55,a+w,b2+d,z+1.15,C.oak);for(const e of [-1,1]){const px=dx?a:a+e*.4,py=dx?b2+e*.4:b2;box(px-.04,py-.04,z-.1,px+.04,py+.04,z+.6,C.black);}}
        shade(centered(x,y,.9,.9),.3,.3);};
      if(sb){   // snack bar: cabinets with black pulls, sink, under-counter fridge, two oak shelves
        const [x0,y0,x1,y1]=sb.rect,f=x1;
        box(x0,y0,.35,f-.08,y1,sb.h-.12,C.cabinet);box(x0,y0,.04,f-.3,y1,.35,C.black);box(x0,y0-.06,sb.h-.12,f+.06,y1+.06,sb.h,C.counterTop);
        box(x0,y0-.06,sb.h,x0+.06,y1+.06,sb.h+.5,C.stone);
        const [a,b2]=sb.fridge;box(f-.08,a,.4,f-.01,b2,sb.h-.2,C.fridge);box(f-.01,a+.12,.55,f+.005,b2-.12,sb.h-.5,'#3a4147');box(f-.01,a+.1,sb.h-.38,f+.07,b2-.1,sb.h-.32,C.steel);
        const m=(y0+a)/2;for(const [u,v] of [[y0+.04,m-.02],[m+.02,a-.04]]){box(f-.08,u,.42,f-.02,v,sb.h-.2,C.cabinet);box(f-.02,u+.08,.55,f-.01,v-.08,sb.h-.34,C.cabinet);}
        for(const y of [m-.16,m+.1])box(f-.02,y,1.7,f+.04,y+.05,2.4,C.black);
        box(x0+.55,sb.sink-.65,sb.h-.01,f-.35,sb.sink+.65,sb.h+.012,C.sink);box(x0+.65,sb.sink-.55,sb.h+.012,f-.45,sb.sink+.55,sb.h+.016,'#62676b');
        cyl(x0+.38,sb.sink,sb.h,sb.h+1.1,.045,C.black,8);box(x0+.35,sb.sink-.04,sb.h+1.04,x0+.95,sb.sink+.04,sb.h+1.12,C.black);
        for(const z of [4.7,5.9]){shelfLine([x0,y0+.1,x0+.85,y1-.1],z,C.oak);for(const y of [y0+.5,y1-.6])box(x0,y,z-.3,x0+.06,y+.06,z,C.black);}
        for(let i=0;i<5;i++)cyl(x0+.42,y0+.45+i*.5,4.8,4.8+(i%2?.35:.5),.13,i%3?C.porcelain:C.cushion,10);for(let i=0;i<4;i++)cyl(x0+.42,y0+.5+i*.72,6,6.18+(i%2)*.25,.24,i%2?C.cabinet:C.porcelain,12);
        shade(sb.rect,.4,.35);
      }
      if(bar){   // the bar's other leg: from the wall to the first oak-wrapped post, stools on the play side
        const [x0,y0,x1,y1]=bar.rect,h=D.wraps.size/2+.04,a=x0,b2=D.wraps.list[0][0]-h;
        box(a,y0+.75,.05,b2,y1-.1,bar.h-.14,C.counter);for(let x=a+.35;x<b2-.1;x+=.5)box(x,y0+.735,.2,x+.03,y0+.75,bar.h-.3,C.grout);
        box(x0,y0,bar.h-.14,x1,y1,bar.h,C.counterTop);box(b2,y0+.3,.05,x1-.08,y1-.1,bar.h-.14,C.oakDark);
        shade([x0,y0+.5,x1,y1],.4,.35);
        for(const [x,y] of bar.stools)stool(x,y,2.15);
      }
      if(D.island){   // the bar between the two posts: paneled to the north, knee space and stools to the south
        const {rect:[x0,y0,x1,y1],body:[b0,b1],h,stools}=D.island;
        box(x0,b0,.3,x1,b1,h-.16,C.cabinet);box(x0,b0+.2,.04,x1,b1-.05,.3,C.black);box(x0,y0,h-.16,x1,y1,h,C.counterTop);
        for(let x=x0+.1;x<x1-.15;x+=.42)box(x,b1,.1,x+.34,b1+.05,h-.2,C.oakDark);                                     // slatted front under the overhang
        box(x0,b1+.35,.62,x1,b1+.42,.69,C.steel);for(const x of [x0+.5,(x0+x1)/2,x1-.5])box(x-.03,b1+.05,.62,x+.03,b1+.42,.69,C.steel);   // foot rail
        for(const x of [x0+.9,(x0+x1)/2,x1-.9])box(x-.05,b1+.05,h-.5,x+.05,y1-.2,h-.16,C.black);
        const n=5,w=(x1-x0-.1)/n;for(let i=0;i<n;i++){const a=x0+.05+i*w;box(a+.05,b0-.02,.42,a+w-.05,b0,h-.28,C.cabinet);}
        shade([x0,b0,x1,b1],.45,.4);for(const [x,y] of stools)stool(x,y,2.55,[0,1]);
        for(const [x,y,c] of [[22.6,.6,'porcelain'],[23,.8,'porcelain'],[29.1,.6,'popcorn']])cyl(x,y0+y,h,h+.42,.13,C[c],10);
      }
      if(D.backBar){  // sink, popcorn machine and a full-height fridge along the recess, oak shelves over them
        const {rect:[X0,y0,X1,y1],h,sink,tall:[f0,f1],tallY:fy,tallH:fh,popcorn:px}=D.backBar,west=f0-X0<1,x0=west?f1+.05:X0,x1=west?X1:f0-.05;   // the fridge stands at either end
        box(x0,y0+.08,.35,x1,y1,h-.12,C.cabinet);box(x0,y0+.3,.04,x1,y1,.35,C.black);box(x0,y0-.05,h-.12,x1,y1,h,C.counter);box(x0,y1-.05,h,x1,y1,h+1.5,C.stone);
        const n=4,dw=(x1-x0-.1)/n;for(let i=0;i<n;i++){const a=x0+.05+i*dw,b2=a+dw;box(a+.03,y0+.02,.42,b2-.03,y0+.08,h-.2,C.cabinet);box(a+dw/2-.01,y0+.01,.42,a+dw/2+.01,y0+.02,h-.2,C.black);for(const u of [-.16,.1])box(a+dw/2+u,y0-.04,1.7,a+dw/2+u+.06,y0+.02,2.4,C.black);}
        box(f0,fy+.12,.08,f1,y1,fh,C.fridge);box(f0+.02,fy,.25,f1-.02,fy+.1,2.05,C.glass);const fm=(f0+f1)/2;box(f0+.02,fy,2.1,fm-.015,fy+.1,fh-.02,C.glass);box(fm+.015,fy,2.1,f1-.02,fy+.1,fh-.02,C.glass);   // drawer and two doors
        for(const u of [-.16,.1])box(fm+u,fy-.1,2.7,fm+u+.06,fy-.02,4.7,C.steel);box(f0+.5,fy-.1,1.75,f1-.5,fy-.02,1.81,C.steel);shade([f0,fy,f1,y1],.4,.35);
        west?box(f1,fy+.3,.05,f1+.05,y1,7.5,C.oak):box(f0-.05,fy+.3,.05,f0,y1,7.5,C.oak);box(west?X0:f0,fy+.3,6.15,west?f1:X1,y1,7.5,C.cabinet);box(fm-.01,fy+.29,6.2,fm+.01,fy+.3,7.45,C.black);      // side panel and a cabinet over it
        box(sink-.75,y0+.45,h-.01,sink+.75,y1-.5,h+.012,C.sink);box(sink-.65,y0+.55,h+.012,sink+.65,y1-.6,h+.016,'#62676b');cyl(sink,y1-.3,h,h+1.1,.045,C.black,8);box(sink-.04,y1-.95,h+1.04,sink+.04,y1-.26,h+1.12,C.black);
        for(const z of [4.9,6.1]){shelfLine([x0+.5,y1-.85,x1-.5,y1],z,C.oak);for(const x of [x0+1.1,(x0+x1)/2,x1-1.1])box(x,y1-.06,z-.3,x+.06,y1,z,C.black);}
        for(let i=0;i<12;i++){const x=x0+.9+i*.64;cyl(x,y1-.42,5,5+(i%3?.38:.52),.13,i%4?C.porcelain:C.cushion,10);if(i%2)cyl(x,y1-.42,6.2,6.42+(i%3)*.18,.22,i%3?C.cabinet:C.porcelain,12);}
        box(px-.6,y0+.5,h,px+.6,y1-.5,h+.35,C.popcorn);box(px-.55,y0+.55,h+.35,px+.55,y1-.55,h+1.3,'#e9dfc0');box(px-.62,y0+.48,h+1.3,px+.62,y1-.48,h+1.6,C.popcorn);for(const u of [-.58,.52])for(const v of [y0+.52,y1-.58])box(px+u,v,h+.3,px+u+.06,v+.06,h+1.35,C.steel);
        shade(D.backBar.rect,.4,.35);
      }
      if(D.tvPanel){const [u,v,z]=D.tvPanel;box(u,1,.1,v,1.08,z,{all:C.plywood,e:C.plywoodEdge,w:C.plywoodEdge,t:C.plywoodEdge});for(let x=u+4;x<v-.1;x+=4)box(x-.012,1.08,.1,x+.012,1.085,z,C.plywoodEdge);}   // plywood through the foam to the concrete, to hang the TV on
      if(D.curtain){   // soft folds on one ceiling track; runs [x0,y0,x1,y1] along either axis
        const {runs,z0,z1}=D.curtain;
        for(const [x0,y0,x1,y1] of runs){
          const ax=y0===y1,len=ax?x1-x0:y1-y0,n=Math.round(len/.42),w=len/n,v=.1,at=(u,o,z)=>ax?[x0+u,y0+o,z]:[x0+o,y0+u,z];
          const slab=(u0,u1,e,za,zb,t)=>ax?box(x0+u0,y0-e,za,x0+u1,y0+e,zb,C.black,t):box(x0-e,y0+u0,za,x0+e,y0+u1,zb,C.black,t);
          slab(-.05,len+.05,.05,z1,z1+.07,part.ceiling);for(let i=0;i<4;i++){const u=.3+(len-.6)*i/3;slab(u-.02,u+.02,.02,z1+.07,H,part.ceiling);}
          for(let i=0;i<n;i++){const a=i*w,b2=a+w/2,c=a+w;quad(at(a,v,z0),at(b2,-v,z0),at(b2,-v,z1),at(a,v,z1),C.curtain);quad(at(b2,-v,z0),at(c,v,z0),at(c,v,z1),at(b2,-v,z1),C.curtainDark);}
          shade(ax?[x0,y0-.1,x1,y0+.1]:[x0-.1,y0,x0+.1,y1],.35,.3);
        }
      }
      if(D.drinks){   // no plumbing: a stand-alone fridge, two stock cabinets under a wood top, one shelf on the slats, popcorn
        const {fridge:[a,c,b2,d],fridgeH:fh,h,popcorn:px}=D.drinks;
        box(a,c+.1,.1,b2,d,fh,C.fridge);for(const [z0,z1] of [[.2,fh*.68],[fh*.7,fh-.03]]){box(a+.02,c,z0,b2-.02,c+.09,z1,C.glass);box(b2-.3,c-.08,z0+(z0<1?1.9:.25),b2-.24,c-.01,z1-.25,C.steel);}shade([a,c,b2,d],.4,.35);
        if(D.drinks.rect){const [x0,y0,x1,y1]=D.drinks.rect;
        box(x0,y0+.08,.35,x1,y1,h-.12,C.cabinet);box(x0,y0+.3,.04,x1,y1,.35,C.black);box(x0-.05,y0-.05,h-.12,x1+.05,y1,h,C.counterTop);
        const n=4,dw=(x1-x0)/n;for(let i=0;i<n;i++){const u=x0+i*dw;box(u+.03,y0+.02,.42,u+dw-.03,y0+.08,h-.2,C.cabinet);box(u+dw-.01,y0+.01,.42,u+dw+.01,y0+.08,h-.2,C.black);box(u+(i%2?.15:dw-.21),y0-.04,1.7,u+(i%2?.21:dw-.15),y0+.02,2.4,C.black);}
        shelfLine([x0+.1,y1-.8,x1-.1,y1-.05],4.9,C.oak);for(let i=0;i<8;i++)cyl(x0+.6+i*.72,y1-.42,5,5+(i%3?.38:.52),.13,i%4?C.porcelain:C.cushion,10);
        box(px-.6,y0+.4,h,px+.6,y1-.4,h+.35,C.popcorn);box(px-.55,y0+.45,h+.35,px+.55,y1-.45,h+1.2,'#e9dfc0');box(px-.62,y0+.38,h+1.2,px+.62,y1-.38,h+1.5,C.popcorn);
        shade([x0,y0,x1,y1],.4,.35);}
      }
      if(D.outlets)for(const [x,y,w] of S.outlets){   // the builder's outlets: a box on the foam, conduit up to the joists
        const z=S.outletZ,s=w==='n'||w==='w'?1:-1,ns=w==='n',put=(u,d,z0,z1,c)=>ns?box(x-u,y,z0,x+u,y+s*d,z1,c):box(Math.min(x,x+s*d),y-u,z0,Math.max(x,x+s*d),y+u,z1,c);
        put(.12,.16,z,z+.38,C.steel);put(.07,.18,z+.06,z+.32,C.porcelain);put(.03,.07,z+.38,H,C.steel);
      }
      if(D.barTable){   // a counter-height table behind the couch: wood top on a black frame, stools on the far side
        const {rect:[x0,y0,x1,y1],h,stools}=D.barTable;box(x0,y0,h-.14,x1,y1,h,C.counterTop);
        for(const x of [x0+.1,x1-.25]){for(const y of [y0+.1,y1-.25])box(x,y,.05,x+.15,y+.15,h-.14,C.black);box(x,y0+.2,.3,x+.15,y1-.2,.42,C.black);}box(x0+.2,(y0+y1)/2-.06,.3,x1-.2,(y0+y1)/2+.06,.42,C.black);
        shade([x0,y0,x1,y1],.35,.4);for(const [x,y] of stools)stool(x,y,2.15,[0,1]);
        for(const [x,y,c] of [[x0+1,y0+.6,'porcelain'],[x0+1.4,y0+.8,'porcelain']])cyl(x,y,h,h+.4,.13,C[c],10);
      }
      if(D.gameTable){
        const {x,y,r,h,chairs}=D.gameTable;cyl(x,y,h-.14,h,r,C.oak,28);cyl(x,y,.1,h-.14,.16,C.black,10);cyl(x,y,.05,.12,.85,C.black,20);shade(centered(x,y,r*1.6,r*1.6),.35,.6);
        for(const [a,b2] of chairs)stool(a,b2,1.5,[Math.sign(Math.round(a-x)),Math.sign(Math.round(b2-y))]);
        for(const [u,v,c] of [[-.6,-.2,0],[-.25,.3,2],[.35,-.35,0],[.6,.35,3],[.1,.05,1]])box(x+u-.13,y+v-.18,h,x+u+.13,y+v+.18,h+.03,C.bins[c]);
      }
      if(D.kids){     // play kitchen against the short wall, chalkboard on the stair wall
        if(D.kids.kitchen){
        const [a,c0,b2,c1]=D.kids.kitchen,m=(c0+c1)/2;
        box(a,c0,.06,b2,c1,1.75,C.kitchen);box(a,c0-.03,1.75,b2+.05,c1+.03,1.85,C.oak);box(a,c0,1.85,a+.35,c1,3,C.kitchen);box(a+.35,c0+.1,2.45,a+.65,c1-.1,2.52,C.oak);
        box(b2,c0+.15,.35,b2+.02,m-.1,1.5,C.fridge);box(b2+.02,c0+.3,1.3,b2+.07,m-.25,1.35,C.steel);for(const y of [m+.1,c1-.85])box(b2,y,.3,b2+.03,y+.72,1.55,C.cushion);
        for(const [u,v] of [[.6,.45],[.6,1.15]])cyl(a+u+.15,c0+v,1.85,1.87,.25,C.black,14);box(a+.55,m+.35,1.84,b2-.15,c1-.45,1.865,C.sink);shade(D.kids.kitchen,.35,.3);
        }
        if(D.kids.panel){const [u,v]=D.kids.panel,c={all:C.plywood,e:C.plywoodEdge,w:C.plywoodEdge,t:C.plywoodEdge};box(u,26.42,.1,v,26.54,8.1,c);for(let x=u+4;x<v-.1;x+=4)box(x-.012,26.415,.1,x+.012,26.42,8.1,C.plywoodEdge);}   // full sheets screwed to the studs
        const [u0,u1,z0,z1]=D.kids.board,w=26.42;box(u0-.12,w-.06,z0-.12,u1+.12,w,z1+.12,C.oak);box(u0,w-.08,z0,u1,w-.06,z1,C.board);box(u0,w-.3,z0-.14,u1,w-.06,z0-.06,C.oak);
        const line=(x0,z,x1,z2,c)=>box(Math.min(x0,x1),w-.09,Math.min(z,z2),Math.max(x0,x1),w-.08,Math.max(z,z2),c);      // a chalk house, sun and grass
        line(u0+1,z0+.5,u0+1.06,z0+1.8,'#f0ead8');line(u0+2.8,z0+.5,u0+2.86,z0+1.8,'#f0ead8');line(u0+1,z0+1.75,u0+2.86,z0+1.81,'#f0ead8');line(u0+1.7,z0+.5,u0+2.1,z0+1.2,'#c08457');line(u0+4.6,z0+2.4,u0+5.3,z0+3.05,'#e0c46a');line(u0+.5,z0+.42,u1-.5,z0+.5,'#7f9a93');
      }
      if(D.nook){   // building table with a studded board and blocks, poufs, toy cubbies on the return wall
        const {table:[a,c,b2,d],h,stools,shelf,shelfH}=D.nook;
        soft(a,c,h-.16,b2,d,h,C.oak,.06);for(const x of [a+.15,b2-.35])for(const y of [c+.15,d-.35])box(x,y,.05,x+.2,y+.2,h-.14,C.oakDark);shade([a,c,b2,d],.35,.35);
        box(a+.3,c+.3,h,a+2.1,d-.3,h+.04,C.cushion);
        for(let i=0;i<16;i++){const x=a+.4+(i*1.37)%3.1,y=c+.4+(i*.83)%1.6,z=h+(x<a+2?.04:0),w=i%3?.22:.34;box(x,y,z,x+w,y+.18,z+.12+(i%4)*.11,C.bins[i%C.bins.length]);}
        stools.forEach(([x,y],i)=>{soft(x-.5,y-.5,.06,x+.5,y+.5,1.05,C[['foamC','cushion','foamB'][i]],.14);shade(centered(x,y,1,1),.3,.25);});
        cubbies(shelf,shelfH,-1,4,2,2);shade(shelf,.4,.35);
      }
      if(bath){   // on the plan's rough-in
        const [x0,y0,x1,y1]=bath.vanity,m=(y0+y1)/2,hz=2.75;
        box(x0+.05,y0+.05,.45,x1,y1-.05,hz-.1,C.oak);box(x0+.3,y0+.15,.05,x1,y1-.15,.45,C.black);box(x0,y0,hz-.1,x1,y1,hz,C.stone);
        for(const y of [m-.2,m+.15])box(x0+.01,y,1.3,x0+.05,y+.05,1.9,C.black);box(x0+.045,m-.01,.55,x0+.05,m+.01,hz-.2,C.oakDark);
        box(x0+.35,m-.7,hz,x0+1.3,m+.7,hz+.02,C.porcelain);box(x0+.45,m-.6,hz+.02,x0+1.2,m+.6,hz+.025,'#d5d8d8');cyl(x1-.3,m,hz,hz+.75,.04,C.black,8);box(x1-.75,m-.035,hz+.68,x1-.26,m+.035,hz+.75,C.black);
        box(x1-.06,m-1.15,3.6,x1,m+1.15,6.5,C.black);box(x1-.065,m-1.09,3.66,x1-.06,m+1.09,6.44,C.mirror);
        const [tx,ty]=bath.toilet;box(x1-.65,ty-.72,1.35,x1-.02,ty+.72,2.55,C.porcelain);soft(tx-.55,ty-.55,1.0,x1-.6,ty+.55,1.42,C.porcelain,.12);box(tx-.05,ty-.32,.05,x1-.3,ty+.32,1.05,C.porcelain);shade([tx-.3,ty-.35,x1,ty+.35],.35,.3);
        const [a0,b0,a1,b1]=bath.shower,[dx,dy]=bath.drain;
        flat([a0,b0,a1,b1],.07,C.showerTile);box(a0,b0,.05,a1,b0+.3,.3,C.stone);cyl(dx,dy,.07,.085,.16,C.steel,12);
        box(a0,b1-.04,.07,a1,b1,7.4,C.showerTile);box(a0,b0,.07,a0+.04,b1,7.4,C.showerTile);box(a1-.04,b0,.07,a1,b1,7.4,C.showerTile);
        for(let z=1;z<7.4;z+=1)for(const r of [[a0,b1-.045,a1,b1-.04],[a0+.04,b0,a0+.045,b1],[a1-.045,b0,a1-.04,b1]])box(r[0],r[1],z,r[2],r[3],z+.02,C.grout);
        box(a1-.12,dy-.05,6.6,a1-.04,dy+.05,6.7,C.black);box(a1-1.1,dy-.04,6.62,a1-.1,dy+.04,6.68,C.black);cyl(a1-1.1,dy,6.5,6.62,.35,C.black,16);box(a1-.1,dy-.15,3.6,a1-.04,dy+.15,3.9,C.black);
        box(a0+2.6,b0+.1,.3,a1,b0+.14,6.8,'#dfe9ea',part.glass);box(a0+2.57,b0+.08,.3,a0+2.63,b0+.16,6.85,C.black);box(a0+2.57,b0+.08,6.8,a1,b0+.16,6.87,C.black);
        box(33.2,40.3,4.2,33.28,42.3,4.26,C.black);box(33.26,40.6,2.6,33.36,42,4.24,C.cushion);      // towel
      }
      if(D.closetRod!==false){   // closet rod opposite the shelves
        box(41.6,37.2,5.5,41.68,41.3,5.58,C.black);for(let i=0;i<7;i++){const y=37.9+i*.45;box(41.2,y,2.9,42.1,y+.12,5.4,[C.cabinet,C.cushion,C.porcelain,C.foamC][i%4]);}
      }
      if(study){   // closed room: desk, bookcase, loveseat; nothing at the sump or the water shutoff
        const [x0,y0,x1,y1]=study.desk;box(x0,y0,2.35,x1,y1,2.48,C.oak);for(const x of [x0+.1,x1-.2])for(const y of [y0+.1,y1-.2])box(x,y,.06,x+.1,y+.1,2.35,C.black);
        box(x0+1.4,y0+.25,2.95,x0+3.4,y0+.32,4.1,C.tv);box(x0+2.3,y0+.3,2.48,x0+2.5,y0+.4,3,C.black);box(x0+1.6,y0+.95,2.48,x0+3.1,y0+1.4,2.53,C.black);shade(study.desk,.3,.5);
        const [cx,cy]=study.chair;soft(cx-.75,cy-.7,1.35,cx+.75,cy+.7,1.6,C.cabinet,.1);soft(cx-.7,cy+.6,1.75,cx+.7,cy+.78,3.2,C.cabinet,.08);cyl(cx,cy,.2,1.36,.07,C.black,8);box(cx-.8,cy-.06,.1,cx+.8,cy+.06,.2,C.black);box(cx-.06,cy-.8,.1,cx+.06,cy+.8,.2,C.black);
        const [u0,v0,u1,v1]=study.bookcase;for(const y of [v0,v1-.07])box(u0,y,.06,u1,y+.07,6,C.oak);box(u1-.04,v0,.06,u1,v1,6,C.oakDark);
        for(let k=0;k<6;k++){const z=.15+k*1.17;box(u0,v0,z-.07,u1,v1,z,C.oak);if(k<5)for(let i=0;i<9;i++)if((i+k*2)%7!==6){const y=v0+.16+i*.41;box(u0+.18,y,z,u1-.08,y+.26,z+.62+((i*5+k)%4)*.08,C.bins[(i+k)%4]);}}
        const [l0,m0,l1,m1]=study.loveseat;soft(l0,m0,.25,l1,m1,1.35,C.cushion,.12);soft(l0,m0,1.3,l0+.75,m1,2.6,C.cushion,.16);soft(l0,m0,.25,l1,m0+.5,1.95,C.cushion,.14);soft(l0,m1-.5,.25,l1,m1,1.95,C.cushion,.14);soft(l0+.6,(m0+m1)/2-.02,1.3,l0+.62,(m0+m1)/2+.02,1.4,C.cushion,.01);shade(study.loveseat,.4,.4);
      }
      if(D.access){   // the closed room's access panel (water shutoff, cleanout) and the sump cover
        const [p0,p1,z0,z1]=D.access;box(p0,47.78,z0,p1,47.83,z1,C.trim);box(p0+.06,47.77,z0+.06,p1-.06,47.78,z1-.06,C.wall);box(p0+.9,47.74,z0+.7,p0+1.1,47.78,z0+.9,C.black);
        const sump=plan.mechanicals.find(m=>/sump/i.test(m.label)).cyl;cyl(sump[0],sump[1],.06,.14,sump[2]+.05,C.iron,20);box(sump[0]-.25,sump[1]-.04,.14,sump[0]+.25,sump[1]+.04,.2,C.steel);
      }
      if(D.booth){    // upholstered seat on the back of the storage wall, table on two legs, chairs on the open side
        const {seat:[x0,y0,x1,y1],h,back,table:[a,c,b2,d],tableH,chairs,art}=D.booth;
        box(x0,y0+.05,.05,x1,y1,h-.3,C.oak);soft(x0,y0,h-.3,x1,y1-.2,h,C.cushion,.08);soft(x0,y1-.32,h-.02,x1,y1,back,C.cushion,.08);
        box(a,c,tableH-.12,b2,d,tableH,C.oak);for(const x of [a+.9,b2-1.4]){box(x,(c+d)/2-.25,.12,x+.5,(c+d)/2+.25,tableH-.12,C.black);box(x-.15,c+.5,.05,x+.65,d-.5,.12,C.black);}
        shade([a,c,b2,y1],.4,.35);for(const [x,y] of chairs)stool(x,y,1.5,[0,-1]);
        art.forEach((x,i)=>{box(x,y1-.06,4.1,x+1.3,y1,5.9,C.oak);box(x+.07,y1-.07,4.17,x+1.23,y1-.06,5.83,C[['accent','foamB','sofa'][i%3]]);});
        for(const [u,v,q] of [[1.2,.9,0],[1.6,1.5,2],[3.4,.8,3],[3.7,1.6,1]])box(a+u-.13,c+v-.18,tableH,a+u+.13,c+v+.18,tableH+.03,C.bins[q]);
      }
      if(D.storageRoom){   // black uprights, five boards, lidded totes end to end; a rail with hooks across from them
        const {shelves:[x0,y0,x1,y1],levels:n,h,rail}=D.storageRoom,w=(x1-x0)/3,step=(h-.25)/n+.05;
        for(let i=0;i<=3;i++)for(const y of [y0,y1-.08]){const x=Math.min(x0+i*w,x1-.08);box(x,y,.04,x+.08,y+.08,h,C.black);}
        for(let k=0;k<n;k++){const z=.25+k*step;box(x0,y0,z,x1,y1,z+.07,C.wood);
          for(let i=0;i<3;i++){if((k*3+i)%8===7)continue;const x=x0+i*w+.17;box(x,y0+.14,z+.07,x+w-.3,y1-.12,z+1.06,C.totes[(k*2+i*3)%C.totes.length]);box(x-.04,y0+.1,z+1.02,x+w-.26,y1-.06,z+1.14,C.cabinet);}}
        shade([x0,y0,x1,y1],.4,.35);
        if(rail)box(rail[0],32.52,5.2,rail[1],32.62,5.45,C.wood);if(rail)for(let x=rail[0]+.3;x<rail[1];x+=.8)box(x,32.32,5.2,x+.06,32.52,5.27,C.black);
      }
      if(D.niche){    // painted back, cabinet with an oak top, art with a picture light; the duct over it boxed in, oak underneath
        const {rect:[x0,y0,x1,y1],h,canopy:[a,c,b2,d],canopyZ:cz2}=D.niche,m=(y0+y1)/2,f=x1-.08;
        if(D.niche.boxed!==false){box(a,c,cz2,b2,d,H,C.wall);box(a,c,cz2-.06,b2-.06,d-.06,cz2,C.oak);box(b2,26.5,.05,b2+.1,27.04,cz2,C.oak);}
        box(x0,y0,h-.02,x0+.03,y1,cz2-.06,C.accent);
        box(x0,y0+.04,.3,f,y1-.04,h-.12,C.cabinetLight);box(x0,y0+.1,.04,f-.12,y1-.1,.3,C.black);box(x0,y0+.01,h-.12,x1,y1,h,C.oak);
        box(f,m-.01,.34,f+.01,m+.01,h-.16,C.grout);for(const y of [m-.17,m+.12])box(f,y,1.5,f+.08,y+.05,2.2,C.black);
        const X=x0+.03,A=(y,z,y2,z2,c2,k)=>box(X,y,z,X+k,y2,z2,c2);
        A(m-.93,3.75,m+.93,6.45,C.oak,.08);A(m-.85,3.83,m+.85,6.37,C.trim,.09);A(m-.63,4.15,m+.27,5.2,C.foamC,.1);A(m-.08,4.5,m+.62,6,C.cushion,.105);A(m-.48,5.35,m+.12,6.05,C.foamB,.11);
        A(m-.33,6.72,m+.33,6.8,C.black,.34);boxAbs(glow.fixtures,X+.2,m-.28,baseZ+6.7,X+.32,m+.28,baseZ+6.72,'#ffe9c4');
        cyl(x0+.7,y0+.42,h,h+.6,.16,C.porcelain,14);for(const [u,v,z] of [[-.08,-.05,1.3],[.02,.04,1.55],[.09,-.03,1.2]])box(x0+.69+u,y0+.41+v,h+.55,x0+.72+u,y0+.44+v,h+z,C.cushion);
        box(x0+.45,y1-.85,h,x0+1.05,y1-.35,h+.1,C.sofa);box(x0+.5,y1-.8,h+.1,x0+1,y1-.4,h+.18,C.foamC);
        shade([x0,y0,x1,y1],.4,.35);
      }
      if(D.hallArt){const [x,y0,y1]=D.hallArt;box(x,y0,3.6,x+.07,y1,6,C.oak);box(x+.07,y0+.1,3.7,x+.08,y1-.1,5.9,C.trim);box(x+.08,y0+.45,4.1,x+.085,y1-.7,5.2,C.cushion);box(x+.085,y0+.9,4.5,x+.09,y1-.4,5.6,C.foamB);}
      if(D.gym){
        const {treadmill,bike,tv,tvStand,weights:[a,c,b2,d],mirror,bench:[e0,f0,e1,f1],mat,kettlebells,ball}=D.gym;
        if(bike){       // upright exercise bike, riding east: feet, flywheel, seat and bars on sloping posts
          const [x0,y0,x1,y1]=bike,m=(y0+y1)/2,X=f=>x0+(x1-x0)*f,rod=(a0,z0,a1,z1,w,c2)=>rodAbs(room,[a0,m,baseZ+z0],[a1,m,baseZ+z1],w,c2);
          for(const f of [.06,.92])box(X(f)-.08,y0+.1,.06,X(f)+.08,y1-.1,.2,C.black);box(X(.06),m-.07,.14,X(.92),m+.07,.3,C.fridge);
          ctx.cylBox(room,X(.74)-.72,m-.09,baseZ+.32,1.44,.18,1.44,C.iron,'y',22,true);ctx.cylBox(room,X(.74)-.2,m-.13,baseZ+.84,.4,.26,.4,C.steel,'y',14,true);
          rod(X(.5),.25,X(.27),3.05,.16,C.fridge);rod(X(.5),.9,X(.78),1.9,.18,C.fridge);rod(X(.68),.9,X(.8),3.55,.15,C.fridge);
          soft(X(.27)-.5,m-.33,3.02,X(.27)+.42,m+.33,3.28,C.black,.1);
          box(X(.8)-.1,m-.75,3.5,X(.8)+.02,m+.75,3.6,C.black);for(const v of [-.75,.65])box(X(.8)-.65,m+v,3.5,X(.8),m+v+.1,3.6,C.black);box(X(.8)+.02,m-.4,3.65,X(.8)+.12,m+.4,4.2,C.tv);
          for(const q of [-1,1]){box(X(.5)+q*.3-.04,m+q*.2-.03,.95+q*.25-.3,X(.5)+q*.3+.04,m+q*.2+.03,.95+q*.25+.05,C.steel);box(X(.5)+q*.3-.2,Math.min(m+q*.22,m+q*.55),.9+q*.25-.3,X(.5)+q*.3+.2,Math.max(m+q*.22,m+q*.55),.97+q*.25-.3,C.black);}
          shade(bike,.4,.35);
        }
        if(treadmill){
        const [x0,y0,x1,y1]=treadmill;
        box(x0+.5,y0+.1,.15,x1,y1-.1,.5,C.fridge);box(x0+1,y0+.55,.5,x1-.05,y1-.55,.54,C.iron);box(x0,y0+.3,.12,x0+1.1,y1-.3,.85,C.fridge);          // deck, belt, motor cover
        for(const y of [y0+.15,y1-.3]){box(x0+.75,y,.5,x0+.95,y+.15,4,C.steel);box(x0+.8,y,3,x0+2.6,y+.13,3.13,C.black);}
        box(x0+.55,y0+.25,3.6,x0+.85,y1-.25,4.5,C.fridge);box(x0+.85,y0+.7,3.75,x0+.87,y1-.7,4.35,C.glass);shade([x0,y0,x1,y1],.45,.4);
        }
        if(tv)box(51.61,tv[0],4.3,51.72,tv[1],5.75,C.tv);if(tv)box(51.72,tv[0]+.05,4.35,51.725,tv[1]-.05,5.7,C.screenOff);
        if(tvStand){    // on a floor stand against the east wall, facing the bike: nothing on the wall
          const {x,y,w,h,bottom:z}=tvStand;box(x-.9,y-1.1,.05,x+.35,y+1.1,.12,C.black);box(x,y-.12,.12,x+.14,y+.12,z+h*.7,C.black);
          box(x-.16,y-w/2,z,x,y+w/2,z+h,C.tv);box(x-.165,y-w/2+.05,z+.05,x-.16,y+w/2-.05,z+h-.05,C.screenOff);shade([x-.9,y-1.1,x+.35,y+1.1],.35,.3);
        }
        if(mirror)box(62.1,mirror[0],.9,62.17,mirror[1],7.1,C.black);if(mirror)box(62.09,mirror[0]+.05,.95,62.1,mirror[1]-.05,7.05,C.mirror);
        for(const y of [c,(c+d)/2-.05,d-.1]){box(a+.1,y,.05,b2-.1,y+.1,.15,C.black);box(b2-.3,y,.05,b2-.15,y+.1,2.7,C.black);}
        for(const [z,u] of [[1,a+.15],[2.1,a+.45]]){box(u,c,z-.08,b2-.15,d,z,C.black);
          for(let i=0;i<Math.floor((d-c-.14)/.57+.01);i++){const y=c+.14+i*.57,r2=(z>2?.13:.17)+i*.012,xm=(u+b2-.15)/2;for(const v of [u+.02,b2-.45])box(v,y,z,v+.26,y+r2*2,z+r2*2,C.iron);box(u+.25,y+r2-.04,z+r2-.04,b2-.4,y+r2+.04,z+r2+.04,C.steel);}}
        shade([a,c,b2,d],.4,.35);
        const em=(e0+e1)/2;for(const y of [f0+.5,f1-.7]){box(e0-.1,y,.05,e1+.1,y+.2,.15,C.black);box(em-.1,y,.15,em+.1,y+.2,1.15,C.black);}                    // flat bench
        soft(e0,f0,1.15,e1,f0+2.7,1.45,C.cabinet,.08);soft(e0,f0+2.78,1.15,e1,f1,1.45,C.cabinet,.08);shade([e0,f0,e1,f1],.35,.35);
        soft(mat[0],mat[1],.05,mat[2],mat[3],.09,C.mat,.03);
        if(kettlebells)for(let i=0;i<3;i++){const [kx,ky]=kettlebells,x=kx-.9+i*.6;cyl(x,ky,.05,.5+i*.05,.2+i*.02,[C.foamC,C.cushion,C.cabinet][i],12);box(x-.14,ky-.04,.5+i*.05,x-.09,ky+.04,.78+i*.05,C.iron);box(x+.09,ky-.04,.5+i*.05,x+.14,ky+.04,.78+i*.05,C.iron);box(x-.14,ky-.04,.74+i*.05,x+.14,ky+.04,.8+i*.05,C.iron);}
        if(ball){const [bx,by,br]=ball;ctx.ball(room,bx,by,baseZ+.05+br,br,C.foamB);shade(centered(bx,by,br,br),.35,br*.6);}
      }
      if(D.gear){     // five plain boards on black uprights with towels and bins; deeper shelves with totes in the far end
        const {wall:[x0,y0,x1,y1],h,far:[a,c,b2,d]}=D.gear,w=(y1-y0)/3;
        for(let i=0;i<=3;i++)for(const x of [x0,x1-.08]){const y=Math.min(y0+i*w,y1-.08);box(x,y,.05,x+.08,y+.08,h,C.black);}
        for(let k=0;k<5;k++){const z=.3+k*1.45;box(x0,y0,z,x1,y1,z+.07,C.wood);
          for(let i=0;i<3;i++)if((i+k)%3===0)for(let j=0;j<4;j++)ctx.cylBox(room,x0+.2,y0+i*w+.2+j*.47,baseZ+z+.07,1,.42,.42,[C.porcelain,C.cushion,C.foamB][(j+k)%3],'x',10,true);
            else if((i+k*2)%5)for(const u of [.16,1.12])box(x0+.1,y0+i*w+u,z+.07,x1-.05,y0+i*w+u+.86,z+.85,C.totes[(i+k*2+(u>1?1:0))%C.totes.length]);}
        shade([x0,y0,x1,y1],.4,.35);
        for(const x of [a,b2-.08])for(const y of [c,d-.08])box(x,y,.05,x+.08,y+.08,h-.4,C.black);
        for(let k=0;k<4;k++){const z=.25+k*1.75;box(a,c,z,b2,d,z+.07,C.wood);if(k<3)for(const u of [0,1])box(a+.15+u*1.6,c+.1,z+.07,a+1.6+u*1.6,d-.15,z+1.2+(k+u)%2*.2,C.totes[(k*2+u)%C.totes.length]);}
        shade([a,c,b2,d],.4,.35);
      }
      if(D.fort){   // under-stair fort: the stair's upper flight and landing with open space below, a mat, cushions and a string of lights
        const q=stair.run1,n=q.risers,tr=(q.x1-q.x0)/n,l=stair.landing,Rz=stair.riser;
        for(let k=1;k<=n;k++){const z=q.z0-k*Rz-baseZ;box(q.x0+(k-1)*tr,q.y0,z-.9,q.x0+k*tr,q.y1,z,{all:C.wall,t:'pine'});}
        box(l.x0,l.y0,l.z-baseZ-.85,l.x1,l.y1,l.z-baseZ,{all:C.wall,t:'pine'});
        const za=q.z0-baseZ-.95,zb=q.z1-baseZ-.95;quad([q.x0,q.y0,za],[q.x1,q.y0,zb],[q.x1,q.y1,zb],[q.x0,q.y1,za],C.wall);
        box(50.24,31.15,6,50.28,33.55,6.5,C.oak);
        for(const [x,y,r,c] of D.fortThings)soft(x-r,y-r*.8,.06,x+r,y+r*.8,.45,C[c],.14);
        for(let i=0;i<9;i++)cylAbs(glow.bulbs,51.4+i*.7,30.72,baseZ+za-.775*(i*.7+.1)-.32,baseZ+za-.775*(i*.7+.1)-.2,.05,'#ffe2a6',6);
      }
    }
    // --- stairs: runner and a low rail for children
    {
      const R=stair.riser,rw=S.stair.runner/2,e=.025;
      for(const run of [stair.run1,stair.run2]){
        const n=run.risers,tr=(run.x1-run.x0)/n,down=run.z1<run.z0,m=(run.y0+run.y1)/2,y0=m-rw,y1=m+rw;
        for(let k=1;k<=n;k++){
          const x0=run.x0+(k-1)*tr,x1=run.x0+k*tr,z=(down?run.z0-k*R:run.z0+k*R)-baseZ;
          flat([x0,y0,x1,y1],z+e,C.runner);
          const x=down?x0+e:x0-e,za=down?z:z-R,zb=down?Math.min(z+R,-baseZ):z;
          quad([x,y0,za+e],[x,y1,za+e],[x,y1,zb+e],[x,y0,zb+e],C.runner);
        }
        // below the 3 ft rail, on the same wall; clear of it by a hand
        const yr=run===stair.run1?run.y1-.2:run.y0+.12,rh=S.stair.childRail;
        beam(room,run.x0,run.x1,yr,yr+.1,run.z0+rh,run.z1+rh,.1,C.rail);
        for(const f of [.12,.5,.88]){const x=run.x0+(run.x1-run.x0)*f,z=run.z0+(run.z1-run.z0)*f+rh-baseZ;box(x-.03,Math.min(yr,run===stair.run1?run.y1:run.y0),z-.16,x+.03,Math.max(yr+.1,run===stair.run1?run.y1:run.y0),z-.08,C.black);}
      }
      const l=stair.landing,z=l.z-baseZ+e,mx=(l.x0+l.x1)/2,m1=(stair.run1.y0+stair.run1.y1)/2,m2=(stair.run2.y0+stair.run2.y1)/2;
      flat([l.x0,m2-rw,mx+rw,m1+rw],z,C.runner);
    }

    // --- lights
    const zoneOf=(x,y)=>{const i=(D.rooms||[]).findIndex(r=>has(r,x,y));return i<0?0:(D.rooms[i][4]??i)+1;},L=D.lights;
    for(const f of fixtures){
      const disc=L.discAreas.includes(f.area),bulb=!disc&&(!L.bulbAreas||L.bulbAreas.includes(f.area));
      if(disc){const r=L.disc.radius,h=L.disc.thick;cyl(f.x,f.y,f.z-h*.6,f.z,r,C.disc,20,part.ceiling);cylAbs(glow.fixtures,f.x,f.y,baseZ+f.z-h,baseZ+f.z-h*.6,r*.86,'#fffaf0',20);}
      if(bulb)keyless(glow.bulbs,part.ceiling,f);
      if(disc||bulb)part.spots.push({x:f.x,y:f.y,z:f.z-.45,k:disc?1:L.bulbPower||.6,zone:zoneOf(f.x,f.y)});
    }
    if(finished){
      const sz=D.soffits?D.soffitZ:S.ductClear-D.soffit.drop,low=D.soffits||[D.soffit.rect],top=(x,y)=>low.some(r=>has(r,x,y))?sz:H-.09;
      for(const [x,y] of L.cans){const z=top(x,y);cyl(x,y,z-.03,z,.3,C.trim,18,part.ceiling);cylAbs(glow.fixtures,x,y,baseZ+z-.045,baseZ+z-.03,.22,'#fff6e6',16);}
      for(const [x0,y0,x1,y1] of L.tracks){
        box(x0,y0-.06,H-.14,x1,y1+.06,H,C.black,part.ceiling);
        const n=Math.round((x1-x0)/2.6);for(let i=0;i<=n;i++){const x=x0+.3+(x1-x0-.6)*i/n;cyl(x,y0,H-.3,H-.14,.03,C.black,6,part.ceiling);cyl(x,y0,H-.75,H-.3,.16,C.black,12,part.ceiling);cylAbs(glow.fixtures,x,y0,baseZ+H-.77,baseZ+H-.74,.13,'#fff6e6',12);}
      }
      for(const [x,y] of L.cylinders){const z=fixtures.length&&under(x,y)?S.ductClear:H;cyl(x,y,z-.5,z,.22,C.black,14,part.ceiling);cylAbs(glow.fixtures,x,y,baseZ+z-.52,baseZ+z-.49,.18,'#fff6e6',14);}
      for(const [x,y] of L.pendants){const z=L.pendantZ;cyl(x,y,z+.55,H,.018,C.black,6);cyl(x,y,z+.45,z+.6,.1,C.black,10);
        for(let i=0;i<14;i++){const a=i/14*Math.PI*2,c=(i+1)/14*Math.PI*2,p=(t2,r,zz)=>[x+Math.cos(t2)*r,y+Math.sin(t2)*r,zz];quad(p(a,.12,z+.5),p(c,.12,z+.5),p(c,.42,z),p(a,.42,z),C.black);}
        cylAbs(glow.fixtures,x,y,baseZ+z+.02,baseZ+z+.24,.13,'#ffe9c4',10);}
      for(const [x,y,z] of L.lamp)part.spots.push({x,y,z:(z||top(x,y))-.5,k:zoneOf(x,y)?L.roomPower:1,zone:zoneOf(x,y)});
    }
    for(const [x,y] of D.lamps)cylAbs(glow.lamps,x,y,baseZ+D.lampHeight-.95,baseZ+D.lampHeight,.5,C.lampShade,18);
    // TV picture (a plain landscape) and the halo of the backlight on the wall behind
    const t=D.tv,tw=t.inches*.8716/12,th=t.inches*.4903/12,ty=t.wallY-s*.325,tx0=t.x-tw/2+.05,tx1=t.x+tw/2-.05,tz0=t.bottom+.05,tz1=t.bottom+th-.05;
    box(tx0,ty-.001,tz0,tx1,ty+.001,tz1,C.screenOff);
    {
      const u=f=>s>0?tx1-(tx1-tx0)*f:tx0+(tx1-tx0)*f,v=f=>tz0+(tz1-tz0)*f,yy=ty-s*.01,p=glow.picture,poly=(pts,c)=>{for(let i=1;i<pts.length-1;i++)quad([u(pts[0][0]),yy,v(pts[0][1])],[u(pts[i][0]),yy,v(pts[i][1])],[u(pts[i+1][0]),yy,v(pts[i+1][1])],[u(pts[0][0]),yy,v(pts[0][1])],c,p);};
      const bands=['#2c3f73','#4a568c','#8a6d9a','#d08f86','#f0b67c'];
      bands.forEach((c,i)=>poly([[0,1-i*.13],[1,1-i*.13],[1,1-(i+1)*.13],[0,1-(i+1)*.13]],c));
      poly([[0,0],[1,0],[1,.36],[0,.36]],'#26344f');
      const yd=s*.004,hill=(pts,c,k)=>{for(let i=1;i<pts.length-1;i++)quad([u(pts[0][0]),yy-yd*k,v(pts[0][1])],[u(pts[i][0]),yy-yd*k,v(pts[i][1])],[u(pts[i+1][0]),yy-yd*k,v(pts[i+1][1])],[u(pts[0][0]),yy-yd*k,v(pts[0][1])],c,p);};
      hill([[.02,.34],[.3,.72],[.58,.34]],'#5a4f78',1);hill([[.4,.34],[.7,.64],[.99,.34]],'#47426b',2);hill([[0,.3],[1,.34],[1,.24],[0,.2]],'#1c2a3d',3);
    }
    const halo={pos:[],col:[]},haloColor=new T.Color(S.light.back.color);
    {
      const e=1.25,X=[t.x-tw/2-e,t.x-tw/2+.1,t.x+tw/2-.1,t.x+tw/2+e],Z=[t.bottom-e*.8,t.bottom+.1,t.bottom+th-.1,t.bottom+th+e*.9];
      for(let a=0;a<3;a++)for(let c=0;c<3;c++){const q=[[a,c],[a,c+1],[a+1,c+1],[a+1,c]];for(const n of a===c?[0,1,2,0,2,3]:[1,2,3,1,3,0]){const [i,j]=q[n];halo.pos.push(...P(X[i],t.wallY-s*.02,baseZ+Z[j]));halo.col.push(haloColor.r,haloColor.g,haloColor.b,i>0&&i<3&&j>0&&j<3?.5:0);}}
    }

    part.sh=sh;part.tableSh=tableSh;part.halo=halo;part.screen={x:t.x,y:t.wallY,s,w:tw,h:th,z:t.bottom};
    return part;
    }
    const parts=Object.keys(S.designs).map(make);
    // the flat black joists, ducts and beams are the same in every design
    for(const q of parts)for(const k of ['pos','nor','col'])for(const v of ctx.batches.ceiling[k])q.ceiling[k].push(v);

    // --- walls: foil-faced foam between the floor and the top of the foundation, 4 ft panels with taped seams.
    // The plan's 2 in foam is on the wall either way, so it is part of the shared shell ("As built" shows it too).
    for(const f of frames){
      const wins=ctx.windowsOn(f),t=plan.wallT+plan.foamT,w0=plan.wallT,A=(u,s,z)=>fA(f,u,s,z),skin=shared;
      const face=(u0,u1,z0,z1,s,c)=>{if(u1-u0>.01&&z1-z0>.01)skin.quad(A(u0,s,z0),A(u0,s,z1),A(u1,s,z1),A(u1,s,z0),col(c));};
      const spans=(u0,u1)=>{   // the vertical stretches of wall at u0..u1, less any window
        const w=wins.find(q=>q.u0<u1-.01&&q.u1>u0+.01);return w?[[baseZ,w.z0],[w.z1,ceil]]:[[baseZ,ceil]];};
      const marks=new Set([0,f.L]);for(let u=S.foam.panel;u<f.L;u+=S.foam.panel)marks.add(u);for(const w of wins){marks.add(w.u0);marks.add(w.u1);}
      const us=[...marks].sort((p,q)=>p-q);
      for(let k=0;k<us.length-1;k++)for(const [z0,z1] of spans(us[k],us[k+1]))face(us[k],us[k+1],z0,z1,t,Math.floor((us[k]+.01)/S.foam.panel)%2?C.foilAlt:C.foil);
      const h=S.foam.tape/2;
      for(let u=S.foam.panel;u<f.L-.5;u+=S.foam.panel)for(const [z0,z1] of spans(u-h,u+h)){face(u-h-.02,u+h+.02,z0,z1,t+.006,C.tapeEdge);face(u-h,u+h,z0,z1,t+.011,C.tape);}
      for(const w of wins){   // the foam's edge round the window, and tape on it
        for(const [u0,u1,z0,z1] of [[w.u0-.17,w.u0,w.z0-.17,w.z1+.17],[w.u1,w.u1+.17,w.z0-.17,w.z1+.17],[w.u0,w.u1,w.z0-.17,w.z0],[w.u0,w.u1,w.z1,w.z1+.17]])face(u0,u1,z0,z1,t+.012,C.tape);
        skin.quad(A(w.u0,w0,w.z0),A(w.u1,w0,w.z0),A(w.u1,t,w.z0),A(w.u0,t,w.z0),col(C.foil));skin.quad(A(w.u0,w0,w.z1),A(w.u1,w0,w.z1),A(w.u1,t,w.z1),A(w.u0,t,w.z1),col(C.foil));
        for(const u of [w.u0,w.u1])skin.quad(A(u,w0,w.z0),A(u,t,w.z0),A(u,t,w.z1),A(u,w0,w.z1),col(C.foil));
      }
    }
    // corners that stand out into the room (by the couch, the utility area, the bath rough-in): the two walls meet round them
    frames.forEach((f,i)=>{
      const g=frames[(i+1)%frames.length];
      // f runs into g; the corner stands out when g turns away from the room
      if(f.e[0]*g.e[1]-f.e[1]*g.e[0]>0)return;
      const t=plan.wallT+plan.foamT,[x,y]=f.b,x2=x+(f.inward[0]+g.inward[0])*t,y2=y+(f.inward[1]+g.inward[1])*t,r=[Math.min(x,x2),Math.min(y,y2),Math.max(x,x2),Math.max(y,y2)];
      boxAbs(shared,r[0],r[1],baseZ,r[2],r[3],ceil,{all:C.foil,t:C.concrete});
      for(const [q,c] of [[ctx.ceilingAsBuilt,'joist'],...parts.map(p=>[p.ceiling,C.ceiling])])boxAbs(q,r[0],r[1],ceil,r[2],r[3],-.06,c);
      const h=S.foam.tape,q=.012;   // a tape wrapped round the edge
      const ex=x2,ey=y2,sx=Math.sign(x-x2),sy=Math.sign(y-y2);
      boxAbs(shared,Math.min(ex-sx*q,ex+sx*h),Math.min(ey-sy*q,ey+sy*h),baseZ,Math.max(ex-sx*q,ex+sx*h),Math.max(ey-sy*q,ey+sy*h),ceil,C.tape);
    });
    // --- assemble
    const g={shell:ctx.groups.shell,ceilingAsBuilt:ctx.groups.ceilingAsBuilt,roomAsBuilt:ctx.groups.roomAsBuilt,unfinished:new T.Group()};
    const extra=[],add=(batch,mat,to)=>{const m=batch.mesh(T,mat);if(m){m.frustumCulled=false;to.add(m);}return m;};
    const alphaMesh=(src,opt,to)=>{const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(src.pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(src.col,4));
      const m=Object.assign(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,...opt}),{defines:{ENV_EXEMPT:''}}),mesh=new T.Mesh(geo,m);
      extra.push(m);mesh.frustumCulled=false;mesh.renderOrder=1;to.add(mesh);return mesh;};
    const mats={fixtures:newLampMaterial(),bulbs:newLampMaterial(),lamps:newLampMaterial(),picture:newLampMaterial()};
    add(ctx.batches.shell,lit,g.shell);add(ctx.batches.ceilingAsBuilt,lit,g.ceilingAsBuilt);add(ctx.batches.roomAsBuilt,lit,g.roomAsBuilt);add(ctx.batches.unfinished,lit,g.unfinished);
    add(glow0.bulbs,mats.bulbs,g.ceilingAsBuilt);
    for(const p of parts){
      const c=g[p.key+'Ceiling']=new T.Group(),r=g[p.key]=new T.Group();
      add(p.ceiling,lit,c);add(p.room,lit,r);p.tableMeshes=[add(p.table,lit,r),alphaMesh(p.tableSh,{},r)];add(p.glow.fixtures,mats.fixtures,c);add(p.glow.bulbs,mats.bulbs,c);add(p.glow.lamps,mats.lamps,r);
      const pane=add(p.glass,ctx.glassMaterial,r);if(pane)pane.renderOrder=2;
      p.picture=add(p.glow.picture,mats.picture,r);alphaMesh(p.sh,{},r);p.haloMesh=alphaMesh(p.halo,{blending:T.AdditiveBlending},r);
      p.doorMeshes=p.doors.map(d=>{const q={shut:add(d.shut,lit,r),open:add(d.open,lit,r)};for(const k of ['shut','open']){const m=add(d[k+'Glass'],ctx.glassMaterial,q[k]);if(m)m.renderOrder=2;}return q;});
      p.meshes=[c,r];
    }
    for(const q of Object.values(g))group.add(q);

    const flip=()=>{if(design())set('basement:light',movie()?'play':'movie');else set('basement:bulbs',!lightsOn());HI.sfx.click();redraw();};
    fixtures.forEach((f,i)=>HI?.register({id:'basement-light:'+(i+1),label:'Basement lights',x:f.x,y:f.y,z:baseZ+f.z-.1,reach:9,cone:30,
      text:()=>lightsOn()?(design()?'Movie mode: lights off':'Turn off basement lights'):'Turn on basement lights',use:flip}));
    for(const p of parts)HI?.register({id:'basement-tv'+(p.key==='light'?'':'-'+p.key),label:'TV',x:p.screen.x,y:p.screen.y-.3*p.screen.s,z:baseZ+p.screen.z+p.screen.h/2,reach:16,cone:16,text:()=>design()!==p.D?'':movie()?'Turn off TV, lights on':'Movie mode: turn on TV',use:flip});
    for(const p of parts)for(const q of p.D.doors){
      if(q.pair)continue;                                // the other leaf works it
      const s=doorSpan(q).r;
      HI?.register({id:'basement-'+(p.key==='bar'?'bar-':'')+q.id,label:q.label,x:(s[0]+s[2])/2,y:(s[1]+s[3])/2,z:baseZ+3.6,reach:5.5,cone:32,text:()=>design()!==p.D?'':(doorOpen(q)?'Close ':'Open ')+q.label,
        use(){set('basement:door:'+q.id,!doorOpen(q));HouseInterior.refreshSolids();HI.sfx.thunk();redraw();}});
    }

    for(const p of parts){
      const [x0,y0,x1,y1]=p.D.pingpong.rect;
      HI?.register({id:'basement-'+p.key+'-pingpong',label:'Ping pong table',x:(x0+x1)/2,y:(y0+y1)/2,z:baseZ+2.6,reach:9,cone:30,
        text:()=>design()===p.D&&!state.overview&&typeof TableTennisGame!=='undefined'?'Play table tennis':'',use:()=>TableTennisGame.open()});
    }

    const where=(x,y,z)=>[x,z,y];
    function applyLight(daylight){
      const L=S.light,play=lightsOn(),mv=movie(),D=design(),p=parts.find(q=>q.D===D)||null,list=[],c=(hex,k)=>new T.Color(hex).multiplyScalar(k);
      const rooms=D?.rooms||[];uniforms.bdRooms.value=rooms.length;rooms.forEach((r,i)=>{uniforms.bdR.value[i].set(r[0],r[1],r[2],r[3]);uniforms.bdRi.value[i]=(r[4]??i)+1;});
      if(play)for(const s of p?p.spots:fixtures.map(f=>({x:f.x,y:f.y,z:f.z-.45,k:1,zone:0})))list.push([where(s.x,s.y,s.z),L.play.reach,c(D?.lights.color||L.play.color,(D?.lights.power||L.play.power)*s.k),s.zone]);
      if(mv){
        const t=p.screen;
        for(const [x,y] of D.lamps)list.push([where(x,y+.1*t.s,D.lampHeight-.4),L.lamp.reach,c(L.lamp.color,L.lamp.power),0]);
        for(const f of [-.42,0,.42])list.push([where(t.x+t.w*f,t.y-.45*t.s,t.z+t.h*.9),L.back.reach,c(L.back.color,L.back.power),0]);
        list.push([where(t.x,t.y-2.2*t.s,t.z+t.h/2),L.screen.reach,c(L.screen.color,L.screen.power),0]);
      }
      if(daylight>.02)for(const w of plan.windows){const inw=w[0]<30?1.6:-1.6;list.push([where(w[0]+inw,(w[1]+w[3])/2,(w[4]+w[5])/2-baseZ),4.5,c('#dfeaf5',L.daylight*daylight*(mv?.45:1)),0]);}
      uniforms.bdCount.value=Math.min(MAX,list.length);
      list.slice(0,MAX).forEach(([q,r,k,z],i)=>{uniforms.bdL.value[i].set(q[0],q[1],q[2],r);uniforms.bdC.value[i].copy(k);uniforms.bdZ.value[i]=z;});
      uniforms.bdAmb.value.set(play?'#fff8ef':'#b9c4dc').multiplyScalar(play?L.play.ambient:L.movieAmbient+(mv?0:.12));
      mats.fixtures.color.setScalar(play?1:.13);mats.bulbs.color.setScalar(play?1:.2);mats.lamps.color.setScalar(mv?1:.74);mats.picture.color.setScalar(1);
      if(p){p.picture.visible=p.haloMesh.visible=mv;p.D.doors.forEach((q,i)=>{const o=doorOpen(q);p.doorMeshes[i].shut.visible=!o;p.doorMeshes[i].open.visible=o;});}
    }
    let triangles=0;for(const q of Object.values(g))q.traverse(m=>{if(m.isMesh)triangles+=m.geometry.attributes.position.count/3;});
    state.built={group,skinGroup,g,parts,movingMaterial:opt=>litMaterial(T,uniforms,opt),keep:new Set([...Object.values(g),...(ctx.keep||[])]),applyLight,triangles,lampCount:()=>uniforms.bdCount.value,
      dispose(){lit.dispose();for(const m of [...Object.values(mats),...extra])m.dispose();}};
    return state.built;
  }

  // ------------------------------------------------------------------ every frame
  function sync({b,level,near,daylight}){
    const B=state.built;if(!B)return;
    const shown=level==='basement'&&near;
    if(!shown&&state.overview)state.overview=false;
    const m=mode(),over=state.overview,g=B.g;
    g.roomAsBuilt.visible=m==='asbuilt';g.ceilingAsBuilt.visible=m==='asbuilt'&&!over;g.unfinished.visible=!fort();
    for(const k of Object.keys(S.designs)){g[k].visible=m===k;g[k+'Ceiling'].visible=m===k&&!over;}
    // the overview looks down through where the house would be
    if(over)for(const q of [...B.group.children,...B.skinGroup.children])if(!B.keep.has(q)&&q.visible){q.visible=false;state.hidden.add(q);}
    if(!over&&state.hidden.size){for(const q of state.hidden)q.visible=true;state.hidden.clear();}
    B.applyLight(daylight);
    if(state.seated){
      const D=design(),[x,y]=HouseInterior.worldToPlan(walkView.point),r=D&&couchRect(D);
      if(!shown||!D||!has([r[0]-.3,r[1],r[2]+.3,r[3]+.3],x,y)){state.seated=false;walkView.crouch=false;syncWalkActions();}
    }
    panel(shown);labels(shown&&over&&labelsOn());
  }
  function leave(){state.overview=false;state.seated=false;if(state.hidden.size){for(const q of state.hidden)q.visible=true;state.hidden.clear();}panel(false);labels(false);}

  // ------------------------------------------------------------------ for a table tennis match in the room
  // Takes the furnished table, the ceiling (the camera looks down from above it) and the house above away; returns what the match needs, or null where there is no table.
  // Nothing else draws the room meanwhile (draw3D() waits), so done() is enough to put it all back.
  function matchRoom(){
    const B=state.built,D=design(),p=B?.parts.find(q=>q.D===D);if(!p)return null;
    const hidden=[...p.tableMeshes,p.meshes[0],...[...B.group.children,...B.skinGroup.children].filter(q=>!B.keep.has(q))].filter(q=>q?.visible);
    for(const q of hidden)q.visible=false;
    return {rect:D.pingpong.rect,shift:D.pingpong.match||[0,0],colors:p.C,material:B.movingMaterial,done(){for(const q of hidden)q.visible=true;}};
  }

  // ------------------------------------------------------------------ the overview camera
  const overview=()=>state.overview&&walkView.active;
  function aim(camera){
    const tall=H>W,wide=Math.max((tall?62:55)/(W*.94),(47*Math.sin(state.pitch)+9)/(H*.86)),d=wide*focal(),[x,y]=HouseInterior.planToWorld(37.6,tall?3:24.5);
    const datum=HouseInterior.houseDatum(),z=datum+HouseInterior.levels.basement.z+2;
    const ex=x-d*Math.cos(state.pitch)*Math.sin(Math.PI+state.yaw),ey=y-d*Math.cos(state.pitch)*Math.cos(Math.PI+state.yaw);
    aimed=[ex,ey,z+d*Math.sin(state.pitch)];
    Object.assign(camera,{x,y,distance:d,azimuth:Math.PI+state.yaw,pitch:state.pitch,z:z-walkTerrain([ex,ey])});
  }
  const focal=()=>Math.max(W*1.0,H*.9);
  // where a basement point lands on the screen in the overview (the same camera as aim), or null behind it
  function project(px,py,z){
    const wp=HouseInterior.planToWorld(px,py),c=aimed,a=Math.PI+state.yaw,p=state.pitch,f=[Math.sin(a)*Math.cos(p),Math.cos(a)*Math.cos(p),-Math.sin(p)];
    if(!c)return null;
    const rel=[wp[0]-c[0],wp[1]-c[1],HouseInterior.houseDatum()+HouseInterior.levels.basement.z+z-c[2]],d=rel[0]*f[0]+rel[1]*f[1]+rel[2]*f[2];if(d<1)return null;
    const right=-rel[0]*Math.cos(a)+rel[1]*Math.sin(a),up=rel[0]*Math.sin(a)*Math.sin(p)+rel[1]*Math.cos(a)*Math.sin(p)+rel[2]*Math.cos(p);
    return [W/2+right*focal()/d,H/2-up*focal()/d];
  }
  let aimed=null;
  function orbit(dx,dy){state.yaw-=dx*.005;state.pitch=Math.max(.5,Math.min(1.5,state.pitch+dy*.004));}

  // ------------------------------------------------------------------ views and switches
  function view(name){
    if(!S?.views[name])return false;
    const v={...S.views[name],...design()?.views?.[name]};   // a design may move a camera with its furniture
    clearWalkInput();
    state.seated=false;
    if(name==='overview'){
      if(HouseInterior.state().level!=='basement'||HouseInterior.state().z>-9)place(S.views.stairs.at);
      state.overview=true;state.yaw=v.yaw;state.pitch=v.pitch;
    }else{state.overview=false;place(v.at);if(v.seated&&design()){state.seated=true;walkView.crouch=true;walkView.height=3.75;syncWalkActions();}}
    syncWalkCamera();redraw();return true;
  }
  const place=([x,y,lx,ly,pitch])=>HouseInterior.standAt(x,y,'basement',lx,ly,pitch);
  function setDesign(v){set('basement:design',v);HouseInterior.refreshSolids();redraw();}
  function setLight(v){set('basement:light',v);redraw();}
  function setLabels(v){set('basement:labels',!!v);redraw();}
  function setDoors(v){for(const D of Object.values(S.designs))for(const q of D.doors)set('basement:door:'+q.id,!!v);HouseInterior.refreshSolids();redraw();}
  const host=()=>document.getElementById('walkCrosshair')?.parentElement||document.body;
  // room names and sizes over the overview
  function labels(show){
    if(!show){if(state.labels)state.labels.hidden=true;return;}
    const box=state.labels||=host().appendChild(Object.assign(document.createElement('div'),{className:'bd-labels',id:'basementLabels'}));box.hidden=false;
    const list=design()?.labels||S.asbuiltLabels,m=mode();
    if(state.labelKey!==m){state.labelKey=m;box.replaceChildren(...list.map(([,,name,size])=>{const e=document.createElement('div'),b=document.createElement('b');b.textContent=name;e.append(b);if(size){const i=document.createElement('span');i.textContent=size;e.append(i);}return e;}));}
    list.forEach(([x,y,,,z],i)=>{const q=project(x,y,z||.3),e=box.children[i];e.style.display=q?'':'none';if(q)e.style.transform='translate(-50%,-50%) translate('+q[0].toFixed(1)+'px,'+q[1].toFixed(1)+'px)';});
  }
  function panel(show){
    if(!S||!show&&!state.ui)return;
    if(!state.ui){
      const css=document.createElement('style');
      css.textContent='.bd-panel{position:absolute;left:16px;top:66px;z-index:12;display:grid;gap:6px;width:236px;padding:8px;border-radius:14px;background:rgba(255,255,255,.9);box-shadow:0 2px 10px rgba(0,0,0,.25);font:600 12.5px/1.2 system-ui,sans-serif;color:#213c32}'+
        '.bd-panel[hidden]{display:none}.bd-row{display:flex;gap:4px}.bd-panel button{flex:1;min-height:34px;padding:4px 6px;border:0;border-radius:9px;background:#e6ebe2;color:#213c32;font:inherit;cursor:pointer;touch-action:manipulation}'+
        '.bd-panel button[aria-pressed=true]{background:#1f4a3a;color:#fff}.bd-panel .bd-head{display:flex;justify-content:space-between;align-items:center;gap:12px;background:transparent;text-align:left;min-height:26px;padding:0 4px}.bd-views{display:grid;grid-template-columns:1fr 1fr;gap:4px}'+
        '.bd-panel.shut{width:auto}.bd-panel.shut>:not(.bd-head){display:none}.bd-panel [hidden]{display:none}'+
        'body.bd-over #walkCrosshair,body.bd-over #walkStick,body.bd-over #walkActions,body.bd-over #gameCallBike{visibility:hidden}'+
        '.bd-design{display:grid;grid-template-columns:1fr 1fr}.bd-design button{padding:4px 3px;font-size:12px}.bd-labels{position:absolute;inset:0;z-index:11;pointer-events:none;overflow:hidden}.bd-labels[hidden]{display:none}'+
        '.bd-labels div{position:absolute;left:0;top:0;padding:3px 7px;border-radius:8px;background:rgba(255,255,255,.88);color:#1d2a26;font:600 12px/1.2 system-ui,sans-serif;text-align:center;white-space:nowrap}.bd-labels b{display:block;font-weight:700}.bd-labels span{font-weight:500;font-size:11px}'+
        '@media(max-width:520px){.bd-labels div{padding:1px 4px;border-radius:5px;font-size:9px}.bd-labels span{font-size:8.5px}}'+
        '@media(max-width:520px){.bd-panel{left:8px;top:94px;width:196px;padding:6px;font-size:12px}}';
      document.head.appendChild(css);
      const el=state.ui=document.createElement('div');el.className='bd-panel';el.id='basementPanel';el.setAttribute('role','group');el.setAttribute('aria-label','Basement design');
      el.innerHTML='<button type="button" class="bd-head" aria-expanded="true"><span>Basement</span><span aria-hidden="true">–</span></button>'+
        '<div class="bd-row bd-design">'+Object.entries(S.modes).map(([k,v])=>'<button type="button" data-design="'+k+'">'+v+'</button>').join('')+'</div>'+
        '<div class="bd-row bd-light"><button type="button" data-light="play">Play</button><button type="button" data-light="movie">Movie</button></div>'+
        '<div class="bd-views">'+Object.entries(S.views).map(([k,v])=>'<button type="button" data-view="'+k+'">'+v.label+'</button>').join('')+'<button type="button" data-labels>Room labels</button></div>';
      el.addEventListener('click',e=>{
        const q=e.target.closest('button');if(!q)return;e.stopPropagation();
        if(q.classList.contains('bd-head')){const shut=el.classList.toggle('shut');q.setAttribute('aria-expanded',String(!shut));q.lastElementChild.textContent=shut?'+':'–';}
        else if(q.dataset.design)setDesign(q.dataset.design);
        else if(q.dataset.light)setLight(q.dataset.light);
        else if('labels' in q.dataset){setLabels(state.overview?!labelsOn():true);if(!state.overview)view('overview');}
        else if(q.dataset.view==='overview'&&state.overview)view('stairs');
        else view(q.dataset.view);
        if(!('ontouchstart' in window))document.getElementById('map')?.focus({preventScroll:true});
      });
      for(const t of ['pointerdown','mousedown','touchstart','wheel'])el.addEventListener(t,e=>e.stopPropagation(),{passive:true});
      host().appendChild(el);
    }
    const key=[show,mode(),movie(),state.overview,labelsOn()].join();if(key===state.uiKey)return;state.uiKey=key;
    state.ui.hidden=!show;document.body.classList.toggle('bd-over',show&&state.overview);
    const press=(s,on)=>state.ui.querySelector(s).setAttribute('aria-pressed',String(on));
    for(const k of Object.keys(S.modes))press('[data-design='+k+']',mode()===k);press('[data-labels]',state.overview&&labelsOn());press('[data-light=play]',!movie());press('[data-light=movie]',movie());press('[data-view=overview]',state.overview);
    state.ui.querySelector('.bd-light').hidden=!design();
  }

  return {config:S,matchRoom,mode,movie,lightsOn,fort,solids,areaAt,note,build,sync,leave,overview,aim,orbit,focal,view,setDesign,setLight,setLabels,setDoors,
    stats:()=>({design:mode(),light:movie()?'movie':'play',overview:state.overview,triangles:state.built?.triangles,lamps:state.built?.lampCount()})};
})();
