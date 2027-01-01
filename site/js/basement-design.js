/* Olde Highlander Explorer: basement-design.js. Loaded after data/basement-design.js and house-interactives.js, before house-interior.js.
   Draws the semi-finished basement ("Our design") over the plan's shell, and runs the basement's switches and views:
     As built / Our design    Play (ceiling lights) / Movie (lamps and TV backlight)    Overview, Couch, Ping pong, Stairs
   All dimensions, colors and positions are in data/basement-design.js. Plan data (walls, posts, lights, ...) is passed in.

   HouseInterior calls: solids(), areaAt(), note() (no 3D needed), build(ctx) once per scene, sync(frame) every frame, leave().
   The camera (walk.js, camera3d.js) asks overview(), aim() and orbit().

   Lighting: the basement has its own material. It ignores the sun (no daylight comes through a floor) and adds up a short list of
   lamps per pixel, so the two lighting modes cost the same as any other surface and need no shadow maps. */
'use strict';
const BasementDesign=(()=>{
  const D=typeof OH_BASEMENT_DESIGN!=='undefined'?OH_BASEMENT_DESIGN:null,C=D?.colors;
  const HI=typeof HouseInteractives!=='undefined'?HouseInteractives:null;
  const mem={};                                          // used when house-interactives.js is missing
  const get=k=>HI?HI.get(k):mem[k],set=(k,v)=>HI?HI.set(k,v):(mem[k]=v);
  const ours=()=>!!D&&get('basement:design')!=='asbuilt';
  const movie=()=>ours()&&get('basement:light')==='movie';
  const lightsOn=()=>ours()?!movie():get('basement:bulbs')!==false;
  const gateOpen=()=>get('basement:gate')===true;
  const state={built:null,overview:false,yaw:0,pitch:1.1,seated:false,ui:null,uiKey:'',shown:false,hidden:new Set()};
  const redraw=()=>{if(typeof draw==='function')draw();};

  // ------------------------------------------------------------------ layout helpers (plain numbers, no 3D)
  const has=(r,x,y)=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3];
  const centered=(x,y,w,d)=>[x-w/2,y-d/2,x+w/2,y+d/2];
  const couchRect=()=>{const c=D.couch;return [c.x-c.w/2,c.backY,c.x+c.w/2,c.backY+c.d];};
  const storageRects=()=>{const s=D.storage;return [[s.x-s.d,s.y-s.w/2,s.x,s.y+s.w/2],[s.x,s.y-s.w/2,s.x+s.d,s.y+s.w/2]];};
  const consoleRect=()=>{const c=D.console;return [c.x-c.w/2,D.tv.wallY-c.d,c.x+c.w/2,D.tv.wallY];};
  const gateRect=open=>{const g=D.screen.gate,t=D.screen.thick;return open?[g.x,g.y1-t,g.x+(g.y1-g.y0),g.y1+t]:[g.x-t,g.y0,g.x+t,g.y1];};
  // Things that stop a visitor: [x0,y0,x1,y1,z0,z1], z above the basement floor. Empty for "As built".
  function solids(){
    if(!ours())return [];
    const t=.12,pp=D.pingpong,out=[];
    const add=(r,h,z=0)=>out.push([...r,z,h]);
    add(couchRect(),D.couch.back);add(centered(D.ottoman.x,D.ottoman.y,D.ottoman.w,D.ottoman.d),D.ottoman.h);add(consoleRect(),D.console.h);
    for(const r of storageRects())add(r,D.storage.h);
    add(pp.rect,pp.height);add(D.playCouch.rect,D.playCouch.h);
    for(const [x,y] of D.lamps)add([x-.35,y-.35,x+.35,y+.35],D.lampHeight);
    for(const [x0,y0,x1,y1] of D.screen.runs)add([x0-(x0===x1?t:0),y0-(y0===y1?t:0),x1+(x0===x1?t:0),y1+(y0===y1?t:0)],D.screen.h);
    add(gateRect(gateOpen()),D.screen.h);
    for(const s of D.shelves)add(s.rect,D.shelfHeight);
    {const g=D.gym;add(centered(g.bench.x,g.bench.y,g.bench.w,g.bench.d),1.42);add(g.rack.rect,g.rack.h);add(centered(g.bike.x,g.bike.y,1.5,3.1),3.9);}
    return out;
  }
  const areaAt=(x,y)=>state.overview?'Basement overview':!ours()?null:(D.areas.find(r=>has(r,x,y))||[])[4]||'Basement';
  const note=name=>!ours()?'':D.notes[name]||'Our semi-finished design, over the 12/1/2026 plans';

  // ------------------------------------------------------------------ the lit material
  const MAX=18;
  function litMaterial(T,uniforms){
    const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
    m.defines={ENV_EXEMPT:''};
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 bdO;varying vec3 bdP;varying vec3 bdN;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nbdP=position-bdO;bdN=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 bdO;uniform vec3 bdAmb;uniform vec4 bdL[${MAX}];uniform vec3 bdC[${MAX}];uniform int bdCount;varying vec3 bdP;varying vec3 bdN;`)
        .replace('#include <color_fragment>',`#include <color_fragment>
{
  vec3 n=normalize(bdN),eye=cameraPosition-bdO-bdP;if(dot(n,eye)<0.)n=-n;
  vec3 sum=bdAmb*(.82+.18*n.y);
  for(int i=0;i<${MAX};i++){
    if(i>=bdCount)break;
    vec3 d=bdL[i].xyz-bdP;float r=length(d);
    sum+=bdC[i]*clamp((dot(n,d)/max(r,.01)+.3)/1.3,0.,1.)/(1.+pow(r/bdL[i].w,2.));
  }
  // carpet and concrete grain underfoot, faded out with distance
  if(n.y>.9&&bdP.y<.14){vec2 g=floor(bdP.xz*26.);float h=fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453);sum*=1.+(h-.5)*.16*clamp(1.-length(eye)/16.,0.,1.);}
  diffuseColor.rgb*=sum;
  diffuseColor.rgb=diffuseColor.rgb/(1.+.22*diffuseColor.rgb);
}`);
    };
    m.customProgramCacheKey=()=>'basement-lit';
    return m;
  }

  // ------------------------------------------------------------------ drawing
  function build(ctx){
    const {T,P,Batch,box:boxAbs,cyl:cylAbs,rod:rodAbs,beam,col,fA,frames,group,skinGroup,baseZ,ceil,plan,stair,shared,newLampMaterial}=ctx;
    const o=P(0,0,baseZ),uniforms={bdO:{value:new T.Vector3(...o)},bdAmb:{value:new T.Color(1,1,1)},
      bdL:{value:Array.from({length:MAX},()=>new T.Vector4(0,0,0,1))},bdC:{value:Array.from({length:MAX},()=>new T.Color(0,0,0))},bdCount:{value:0}};
    const lit=litMaterial(T,uniforms),b={ceiling:ctx.batches.ceiling,room:new Batch(),gateShut:new Batch(),gateOpen:new Batch()};
    const room=b.room,H=ceil-baseZ;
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
    const sh={pos:[],col:[]};
    function shade(r,alpha=.42,s=.45,z=.085){
      const [x0,y0,x1,y1]=r,i=.12,X=[x0-s,x0+i,x1-i,x1+s],Y=[y0-s,y0+i,y1-i,y1+s],A=(a,b2)=>a>0&&a<3&&b2>0&&b2<3?alpha:0;
      for(let a=0;a<3;a++)for(let b2=0;b2<3;b2++){
        // split each corner along the diagonal that keeps the fade round
        const q=[[a,b2],[a,b2+1],[a+1,b2+1],[a+1,b2]],k=a===b2?[0,1,2,0,2,3]:[1,2,3,1,3,0];
        for(const n of k){const [u,v]=q[n];sh.pos.push(...P(X[u],Y[v],baseZ+z));sh.col.push(0,0,0,A(u,v));}
      }
    }

    // --- walls: foil-faced foam between the floor and the top of the foundation, 4 ft panels with taped seams.
    // The plan's 2 in foam is on the wall either way, so it is part of the shared shell ("As built" shows it too).
    for(const f of frames){
      const wins=ctx.windowsOn(f),t=plan.wallT+plan.foamT,w0=plan.wallT,A=(u,s,z)=>fA(f,u,s,z),skin=shared;
      const face=(u0,u1,z0,z1,s,c)=>{if(u1-u0>.01&&z1-z0>.01)skin.quad(A(u0,s,z0),A(u0,s,z1),A(u1,s,z1),A(u1,s,z0),col(c));};
      const spans=(u0,u1)=>{   // the vertical stretches of wall at u0..u1, less any window
        const w=wins.find(q=>q.u0<u1-.01&&q.u1>u0+.01);return w?[[baseZ,w.z0],[w.z1,ceil]]:[[baseZ,ceil]];};
      const marks=new Set([0,f.L]);for(let u=D.foam.panel;u<f.L;u+=D.foam.panel)marks.add(u);for(const w of wins){marks.add(w.u0);marks.add(w.u1);}
      const us=[...marks].sort((p,q)=>p-q);
      for(let k=0;k<us.length-1;k++)for(const [z0,z1] of spans(us[k],us[k+1]))face(us[k],us[k+1],z0,z1,t,Math.floor((us[k]+.01)/D.foam.panel)%2?C.foilAlt:C.foil);
      const h=D.foam.tape/2;
      for(let u=D.foam.panel;u<f.L-.5;u+=D.foam.panel)for(const [z0,z1] of spans(u-h,u+h)){face(u-h-.02,u+h+.02,z0,z1,t+.006,C.tapeEdge);face(u-h,u+h,z0,z1,t+.011,C.tape);}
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
      for(const [q,c] of [[ctx.ceilingAsBuilt,'joist'],[b.ceiling,C.ceiling]])boxAbs(q,r[0],r[1],ceil,r[2],r[3],-.06,c);
      const h=D.foam.tape,q=.012;   // a tape wrapped round the edge
      const ex=x2,ey=y2,sx=Math.sign(x-x2),sy=Math.sign(y-y2);
      boxAbs(shared,Math.min(ex-sx*q,ex+sx*h),Math.min(ey-sy*q,ey+sy*h),baseZ,Math.max(ex-sx*q,ex+sx*h),Math.max(ey-sy*q,ey+sy*h),ceil,C.tape);
    });
    // pipes and branch ducts, drawn for both versions
    for(const [t,black] of [[b.ceiling,true],[ctx.ceilingAsBuilt,false]]){
      for(const p of D.pipes)rodAbs(t,[p.from[0],p.from[1],baseZ+p.from[2]],[p.to[0],p.to[1],baseZ+p.to[2]],p.th,black?C.ceiling:p.kind==='pvc'?'#ecebe6':'#b87333');
      for(const [x,y0] of D.branches)ctx.cylBox(t,x-.25,y0,ceil+.35,.5,20.7-y0,.5,black?C.ceiling:'#b9bdc0','y',10,true);
    }

    // --- posts: black, with foam pads
    const near=(list,x,y)=>list.some(p=>Math.hypot(p[0]-x,p[1]-y)<.5);
    for(const [x,y,kind] of plan.posts){
      const r=kind==='wood'?.23:.146,top=H-.9;
      if(kind==='wood')box(x-.23,y-.23,0,x+.23,y+.23,top,C.post);else{cyl(x,y,0,top,r,C.post,10);box(x-.3,y-.3,0,x+.3,y+.3,.05,C.post);}
      const pad=near([...D.pads.tv,...D.pads.south],x,y)?C.padTV:near(D.pads.play,x,y)?C.padPlay:null;
      if(!pad)continue;
      const R=r+D.pads.thick+(kind==='wood'?.06:0);
      cyl(x,y,.06,D.pads.height-.04,R,pad,16);cyl(x,y,D.pads.height-.04,D.pads.height,R-.05,pad,16);
      shade([x-R,y-R,x+R,y+R],.4,.3);
    }

    // --- floors
    const {size,origin,thick}=D.tile,L=D.loop,tt=thick;
    for(const r of D.tileAreas)for(let i=Math.floor((r[0]-origin[0])/size);origin[0]+i*size<r[2]-.001;i++)for(let j=Math.floor((r[1]-origin[1])/size);origin[1]+j*size<r[3]-.001;j++){
      const q=[Math.max(r[0],origin[0]+i*size),Math.max(r[1],origin[1]+j*size),Math.min(r[2],origin[0]+(i+1)*size),Math.min(r[3],origin[1]+(j+1)*size)];
      if(q[2]-q[0]<.01||q[3]-q[1]<.01)continue;
      const cx=origin[0]+(i+.5)*size,cy=origin[1]+(j+.5)*size,odd=(i+j)&1,lane=has(L.outer,cx,cy)&&!has(L.hole,cx,cy);
      flat(q,tt,lane?(odd?C.loopDark:C.loopLight):odd?C.tileDark:C.tileLight);
    }
    const tv=D.tvCarpet,[cx0,cy0,cx1,cy1]=tv.rect,s=tv.strip;
    flat(tv.rect,tv.thick,C.plush);
    box(cx0-s/2,cy0,0,cx0+s/2,cy1,tv.thick+.02,C.strip);box(cx0,cy1-s,0,plan.walls[0][0],cy1,tv.thick+.02,C.strip);           // west edge, and the gap by the stairs
    for(const [x0,y0,x1,y1] of D.screen.runs)box(x0-(x0===x1?.07:0),y0-(y0===y1?.07:0),0,x1+(x0===x1?.07:0),y1+(y0===y1?.07:0),tt+.02,C.strip);
    {const g=D.screen.gate;box(g.x-.07,g.y0,0,g.x+.07,g.y1,tt+.02,C.strip);}
    for(const r of D.strips)box(r[0],r[1],0,r[2],r[3],tt+.02,C.strip);
    {const q=D.rubber,[x0,y0,x1,y1]=q.rect;flat(q.rect,q.thick,C.rubber);for(let x=x0+q.roll;x<x1-1;x+=q.roll)flat([x-.02,y0,x+.02,y1],q.thick+.004,C.rubberSeam);}

    // --- TV zone
    {
      const t=D.tv,w=t.inches*.8716/12,h=t.inches*.4903/12,x0=t.x-w/2,x1=t.x+w/2,y=t.wallY,z0=t.bottom,z1=z0+h;
      box(t.x-1.2,y-.16,z0+h*.3,t.x+1.2,y,z0+h*.7,C.lampMetal);                          // wall mount, across the studs
      box(x0,y-.32,z0,x1,y-.16,z1,C.tv);
      const c=D.console,[a0,b0,a1,b1]=consoleRect();
      box(a0,b0+.05,.3,a1,b1-.02,c.h,C.console);for(const x of [a0+.15,a1-.3])for(const yy of [b0+.1,b1-.25])box(x,yy,.07,x+.15,yy+.15,.3,C.lampMetal);
      for(let i=1;i<3;i++)box(a0+c.w*i/3-.015,b0+.035,.38,a0+c.w*i/3+.015,b0+.05,c.h-.08,C.lampMetal);
      shade([a0,b0,a1,b1],.45,.4);
      const k=D.couch,[x,yb,xe,yf]=couchRect(),arm=.62,n=3,iw=(xe-x-2*arm)/n;
      box(x+.25,yb+.2,.07,xe-.25,yf-.3,.35,C.lampMetal);
      soft(x+.05,yb+.05,.3,xe-.05,yf-.1,k.seat-.45,C.sofa,.08);
      soft(x,yb,.3,x+arm,yf,k.seat+.6,C.sofa,.16);soft(xe-arm,yb,.3,xe,yf,k.seat+.6,C.sofa,.16);
      soft(x+arm-.1,yb,.3,xe-arm+.1,yb+.55,k.back,C.sofa,.14);
      for(let i=0;i<n;i++){const u=x+arm+i*iw;soft(u+.02,yb+.5,k.seat-.5,u+iw-.02,yf-.02,k.seat,C.sofaLight,.13);soft(u+.04,yb+.4,k.seat-.04,u+iw-.04,yb+1.05,k.back+.1,C.sofaLight,.18);}
      soft(x+arm+.05,yb+1.0,k.seat-.02,x+arm+1.25,yb+1.4,k.seat+1.05,C.pillow,.18);soft(xe-arm-1.25,yb+1.0,k.seat-.02,xe-arm-.05,yb+1.4,k.seat+1.05,C.pillow,.18);
      shade(couchRect(),.5,.5);
      const q=D.ottoman,r=centered(q.x,q.y,q.w,q.d);soft(r[0],r[1],.07,r[2],r[3],q.h,C.ottoman,.2);shade(r,.45,.4);
      for(const [lx,ly] of D.lamps){cyl(lx,ly,.07,.14,.46,C.lampMetal,18);cyl(lx,ly,.14,D.lampHeight-.5,.035,C.lampMetal,8);shade([lx-.4,ly-.4,lx+.4,ly+.4],.35,.3);}
    }
    // --- ping pong
    {
      const p=D.pingpong,[x0,y0,x1,y1]=p.rect,h=p.height,m=(x0+x1)/2,my=(y0+y1)/2,z=h+.004;
      box(x0,y0,h-.09,x1,y1,h,C.table);box(x0+.3,y0+.25,h-.3,x1-.3,y1-.25,h-.09,C.tableFrame);
      for(const r of [[x0,y0,x1,y0+.065],[x0,y1-.065,x1,y1],[x0,y0,x0+.065,y1],[x1-.065,y0,x1,y1],[x0,my-.016,x1,my+.016]])flat(r,z,C.tableLine);
      for(const x of [x0+.9,x1-1.05,m-1.3,m+1.15])for(const y of [y0+.5,y1-.65])box(x,y,tt,x+.15,y+.15,h-.2,C.tableFrame);
      for(const x of [x0+.9,x1-1.05])box(x+.03,y0+.5,.7,x+.12,y1-.5,.82,C.tableFrame);
      for(const y of [y0-.5,y1+.46])box(m-.03,y,h-.12,m+.03,y+.04,h+.5,C.tableFrame);
      box(m-.008,y0-.48,h+.46,m+.008,y1+.48,h+.5,C.tableLine);
      for(let y=y0-.44;y<y1+.44;y+=.13)box(m-.006,y,h+.02,m+.006,y+.018,h+.46,C.net);
      for(let k=1;k<6;k++)box(m-.006,y0-.48,h+.02+k*.073,m+.006,y1+.48,h+.032+k*.073,C.net);
      for(const [x,y,c,d] of [[x0+.9,y0+1.5,'#b5352f',1],[x1-.9,y1-1.5,'#2b2b2e',-1]]){cyl(x,y,h+.005,h+.05,.25,c,14);box(Math.min(x+d*.2,x+d*.58),y-.045,h+.005,Math.max(x+d*.2,x+d*.58),y+.045,h+.06,C.wood);}
      ctx.ball(room,x0+1.6,y0+2.3,baseZ+h+.066,.066,'#f6f3ea');
      shade([x0+.5,y0+.4,x1-.5,y1-.4],.3,1.1);
    }
    // --- play zone
    {
      const w=D.ballWall,y=1.0,m=(w.x0+w.x1)/2;
      box(w.x0,y,.1,w.x1,y+.07,.1+w.h,{all:C.plywood,w:C.plywoodEdge,e:C.plywoodEdge,t:C.plywoodEdge});
      box(m-.012,y+.07,.1,m+.012,y+.074,.1+w.h,C.plywoodEdge);
      for(const x of [w.x0+.15,m-.15,m+.15,w.x1-.15])for(let z=.5;z<w.h;z+=1.25)box(x-.02,y+.07,z-.02,x+.02,y+.076,z+.02,'#6f6a60');
      for(const [x,yy,r,c] of D.balls){ctx.ball(room,x,yy,baseZ+tt+r,r,c);shade([x-r*.5,yy-r*.5,x+r*.5,yy+r*.5],.4,r*.6);}
      const k=D.playCouch,[x0,y0,x1,y1]=k.rect,half=(y0+y1)/2;
      soft(x0,y0,tt,x1,half-.02,k.h*.5,C.foamA,.1);soft(x0,half+.02,tt,x1,y1,k.h*.5,C.foamA,.1);
      soft(x0,y0,k.h*.5,x1,half-.02,k.h,C.foamB,.1);soft(x0,half+.02,k.h*.5,x1,y1,k.h,C.foamB,.1);
      soft(x1-.7,y0+.05,k.h,x1,half-.04,k.back,C.foamC,.16);soft(x1-.7,half+.04,k.h,x1,y1-.05,k.back,C.foamC,.16);
      shade(k.rect,.45,.4);
      // toy storage: two open units, back to back; the west one faces the play zone, the east one the TV
      storageRects().forEach(([a,c0,b2,c1],i)=>{
        const h=D.storage.h,p=.06,z0=.08,f=i?b2:a,d=i?-1:1,cols=3;
        box(a,c0,h-p,b2,c1,h,C.storage);box(a,c0,z0,b2,c1,z0+p,C.storage);box(a,c0,z0,b2,c0+p,h,C.storage);box(a,c1-p,z0,b2,c1,h,C.storage);
        box(i?a:b2-p,c0,z0,i?a+p:b2,c1,h,C.storageInside);
        const in0=i?a+p:a+.02,in1=i?b2-.02:b2-p,mid=(h+z0)/2,cw=(c1-c0-p)/cols;
        box(in0,c0,mid-p/2,in1,c1,mid+p/2,C.storage);
        for(let j=1;j<cols;j++)box(in0,c0+j*cw,z0,in1,c0+j*cw+p,h,C.storage);
        for(let j=0;j<cols;j++)for(let r=0;r<2;r++){
          if((j+r*2+i)%5===4)continue;
          const y0=c0+j*cw+p+.06,y1=c0+(j+1)*cw-.06,zz=r?mid+p/2:z0+p,bx0=Math.min(f+d*.08,f+d*1.05),bx1=Math.max(f+d*.08,f+d*1.05);
          box(bx0,y0,zz,bx1,y1,zz+(h-z0)*.33,C.bins[(j+r+i*2)%C.bins.length]);
          box(Math.min(f+d*.07,f+d*.08),(y0+y1)/2-.16,zz+.33,Math.max(f+d*.07,f+d*.08),(y0+y1)/2+.16,zz+.4,C.storage);
        }
      });
      const S=storageRects();shade([S[0][0],S[0][1],S[1][2],S[1][3]],.45,.4);
    }
    // --- south areas: shelving with lidded totes, and the exercise area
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
    {
      const q=D.gym,z=D.rubber.thick,{x,y,w,d}=q.bench;
      soft(x-w/2,y-d/2,1.15,x+w/2,y+d/2,1.42,C.bench,.08);for(const v of [y-d/2+.35,y+d/2-.45]){box(x-.06,v,z,x+.06,v+.12,1.18,C.iron);box(x-.75,v,z,x+.75,v+.12,z+.1,C.iron);}
      box(x-.05,y-d/2+.4,.55,x+.05,y+d/2-.4,.67,C.iron);shade([x-w/2,y-d/2,x+w/2,y+d/2],.35,.4);
      // dumbbells lie across two sloped rails, heads to the front and back
      const [a,b0,c,e]=q.rack.rect,rh=q.rack.h,mx=(a+c)/2;
      for(const v of [b0,e-.12]){box(a+.1,v,z,c,v+.12,z+.1,C.iron);box(mx+.2,v,z,mx+.34,v+.12,rh,C.iron);for(const t of [1.05,2.35])box(a+.2,v,t-.12,c-.15,v+.12,t,C.iron);}
      for(const t of [1.05,2.35]){
        for(const u of [mx-.3,mx+.25])box(u,b0,t,u+.08,e,t+.07,C.iron);
        for(let k=0;k<6;k++){
          const v=b0+.42+k*(e-b0-.84)/5,r=(t<2?.2:.14)+k*.009,zc=t+.07+r;
          box(mx-.34,v-.045,zc-.045,mx+.36,v+.045,zc+.045,'#9da3a8');
          for(const u of [mx-.62,mx+.33])box(u,v-r,zc-r,u+.3,v+r,zc+r,C.iron);
        }
      }
      shade(q.rack.rect,.45,.35);
      // exercise bike, facing south
      const B=q.bike,X=B.x,Y=B.y,tube=(y0,z0,y1,z1,r=.1,cc=C.bench)=>rodAbs(room,[X,Y+y0,baseZ+z0],[X,Y+y1,baseZ+z1],r*2,cc);
      for(const v of [-1.5,1.5])box(X-.85,Y+v-.09,z,X+.85,Y+v+.09,z+.16,C.iron);
      box(X-.08,Y-1.5,z+.1,X+.08,Y+1.5,z+.24,C.bench);tube(-.55,.25,-.95,2.75);tube(1.15,.25,.95,3.4);tube(-.7,1.3,1.05,1.5,.08);
      ctx.cylBox(room,X-.06,Y+.55,baseZ+.35,.12,1.3,1.3,C.iron,'x',20);ctx.cylBox(room,X-.07,Y+1.0,baseZ+.8,.14,.4,.4,'#9da3a8','x',14);
      soft(X-.36,Y-1.45,2.78,X+.36,Y-.6,3.0,C.iron,.1);
      box(X-.75,Y+.9,3.4,X+.75,Y+1.02,3.52,C.iron);for(const v of [-.75,.66])box(X+v,Y+.45,3.42,X+v+.1,Y+1.02,3.52,C.iron);
      box(X-.32,Y+1.0,3.5,X+.32,Y+1.08,3.95,C.tv);
      ctx.cylBox(room,X-.16,Y-.3,baseZ+.75,.32,.45,.45,'#9da3a8','x',12);box(X-.55,Y-.25,.45,X-.16,Y+.1,.53,C.iron);box(X+.16,Y-.25,1.35,X+.55,Y+.1,1.43,C.iron);
      shade([X-.7,Y-1.5,X+.7,Y+1.5],.35,.4);
      for(const [i,cc] of [[0,C.foamA],[1,C.foamB]])cyl(q.mats.x+i*.05,q.mats.y+i*.55,z,z+2.05,.22,cc,16);   // rolled mats
      shade([q.mats.x-.2,q.mats.y-.2,q.mats.x+.25,q.mats.y+.75],.35,.25);
    }
    // --- utility screen: upright slats on two rails, and the gate
    {
      const q=D.screen,t=q.thick,step=q.slat+q.gap;
      const run=(x0,y0,x1,y1,target)=>{
        const alongX=Math.abs(x1-x0)>Math.abs(y1-y0),len=alongX?x1-x0:y1-y0,n=Math.max(1,Math.round(len/step)),st=len/n,sl=st*q.slat/step;
        const piece=(u0,u1,v0,v1,z0,z1,c)=>alongX?box(x0+u0,y0+v0,z0,x0+u1,y0+v1,z1,c,target):box(x0+v0,y0+u0,z0,x0+v1,y0+u1,z1,c,target);
        const padHit=u=>plan.posts.some(([px,py])=>Math.hypot((alongX?x0+u:x0)-px,(alongX?y0:y0+u)-py)<.46);
        for(let i=0;i<n;i++){const u=i*st+(st-sl)/2;if(!padHit(u+sl/2))piece(u,u+sl,-t/2,t/2,.15,q.h,i%3?C.wood:C.woodDark);}
        for(const z of [.55,q.h-.7])piece(0,len,t/2,t/2+.09,z,z+.28,C.woodDark);
        return piece;
      };
      for(const r of q.runs)run(...r,room);
      for(const [x,y] of [[13.1,26.77],[19.2,26.77],[25.7,26.77],[25.7,20.8],[29.6,20.8],[33.52,20.8],[q.gate.x,q.gate.y0-.06],[q.gate.x,q.gate.y1+.06],[33.52,35.06]])box(x-.09,y-.09,.05,x+.09,y+.09,q.h+.06,C.woodDark);
      const g=q.gate,w=g.y1-g.y0;
      run(g.x,g.y0+.05,g.x,g.y1-.05,b.gateShut);
      box(g.x+.05,g.y0+.12,3.35,g.x+.16,g.y0+.32,3.75,C.lampMetal,b.gateShut);box(g.x-.02,g.y0-.1,3.5,g.x+.14,g.y0+.3,3.6,C.lampMetal,b.gateShut);
      run(g.x+.1,g.y1,g.x+w-.05,g.y1,b.gateOpen);
      box(g.x+w-.35,g.y1-.14,3.35,g.x+w-.15,g.y1-.03,3.75,C.lampMetal,b.gateOpen);
    }
    // --- stairs: runner and a low rail for children
    {
      const R=stair.riser,rw=D.stair.runner/2,e=.025;
      for(const run of [stair.run1,stair.run2]){
        const n=run.risers,tr=(run.x1-run.x0)/n,down=run.z1<run.z0,m=(run.y0+run.y1)/2,y0=m-rw,y1=m+rw;
        for(let k=1;k<=n;k++){
          const x0=run.x0+(k-1)*tr,x1=run.x0+k*tr,z=(down?run.z0-k*R:run.z0+k*R)-baseZ;
          flat([x0,y0,x1,y1],z+e,C.runner);
          const x=down?x0+e:x0-e,za=down?z:z-R,zb=down?Math.min(z+R,-baseZ):z;
          quad([x,y0,za+e],[x,y1,za+e],[x,y1,zb+e],[x,y0,zb+e],C.runner);
        }
        // below the 3 ft rail, on the same wall; clear of it by a hand
        const yr=run===stair.run1?run.y1-.2:run.y0+.12,rh=D.stair.childRail;
        beam(room,run.x0,run.x1,yr,yr+.1,run.z0+rh,run.z1+rh,.1,C.rail);
        for(const f of [.12,.5,.88]){const x=run.x0+(run.x1-run.x0)*f,z=run.z0+(run.z1-run.z0)*f+rh-baseZ;box(x-.03,Math.min(yr,run===stair.run1?run.y1:run.y0),z-.16,x+.03,Math.max(yr+.1,run===stair.run1?run.y1:run.y0),z-.08,C.lampMetal);}
      }
      const l=stair.landing,z=l.z-baseZ+e,mx=(l.x0+l.x1)/2,m1=(stair.run1.y0+stair.run1.y1)/2,m2=(stair.run2.y0+stair.run2.y1)/2;
      flat([l.x0,m2-rw,mx+rw,m1+rw],z,C.runner);
    }

    // --- lights: LED discs on the open-area fixtures, the plan's keyless bulbs elsewhere (and everywhere "As built")
    const glow={discs:new Batch(),bulbs:new Batch(),bulbsOurs:new Batch(),lamps:new Batch(),picture:new Batch()},spots=[];
    for(const [x,y,area] of plan.lights){
      const under=plan.soffits.find(r=>has([r[0]-.3,r[1]-.3,r[2]+.3,r[3]+.3],x,y)),z=under?under[4]-baseZ:H,open=D.light.discAreas.includes(area);
      // a fixture on a duct trunk sits on its underside, a few inches in from the edge
      const yy=under?Math.min(Math.max(y,under[1]+.45),under[3]-.45):y,r=D.light.disc.radius,h=D.light.disc.thick;
      const bulb=(t,fix)=>{cylAbs(fix,x,yy,ceil-(H-z)-.3,ceil-(H-z),.12,'#e8e4da',8);cylAbs(t,x,yy,ceil-(H-z)-.55,ceil-(H-z)-.3,.1,'#fff1cf',8);};
      bulb(glow.bulbs,ctx.ceilingAsBuilt);
      if(open){cyl(x,yy,z-h*.6,z,r,C.disc,20,b.ceiling);cylAbs(glow.discs,x,yy,baseZ+z-h,baseZ+z-h*.6,r*.86,'#fffaf0',20);}else bulb(glow.bulbsOurs,b.ceiling);
      spots.push({x,y:yy,z:z-.45,open});
      HI?.register({id:'basement-light:'+spots.length,label:'Basement lights',x,y:yy,z:baseZ+z-.1,reach:9,cone:30,
        text:()=>lightsOn()?(ours()?'Movie mode: lights off':'Turn off basement lights'):'Turn on basement lights',
        use(){if(ours())set('basement:light',movie()?'play':'movie');else set('basement:bulbs',!lightsOn());HI.sfx.click();redraw();}});
    }
    for(const [x,y] of D.lamps)cylAbs(glow.lamps,x,y,baseZ+D.lampHeight-.95,baseZ+D.lampHeight,.5,C.lampShade,18);
    // TV picture (a plain landscape) and the halo of the backlight on the wall behind
    const t=D.tv,tw=t.inches*.8716/12,th=t.inches*.4903/12,ty=t.wallY-.325,tx0=t.x-tw/2+.05,tx1=t.x+tw/2-.05,tz0=t.bottom+.05,tz1=t.bottom+th-.05;
    box(tx0,ty-.002,tz0,tx1,ty,tz1,C.screenOff);
    {
      const u=f=>tx1-(tx1-tx0)*f,v=f=>tz0+(tz1-tz0)*f,yy=ty-.01,p=glow.picture,poly=(pts,c)=>{for(let i=1;i<pts.length-1;i++)quad([u(pts[0][0]),yy,v(pts[0][1])],[u(pts[i][0]),yy,v(pts[i][1])],[u(pts[i+1][0]),yy,v(pts[i+1][1])],[u(pts[0][0]),yy,v(pts[0][1])],c,p);};
      const bands=['#2c3f73','#4a568c','#8a6d9a','#d08f86','#f0b67c'];
      bands.forEach((c,i)=>poly([[0,1-i*.13],[1,1-i*.13],[1,1-(i+1)*.13],[0,1-(i+1)*.13]],c));
      poly([[0,0],[1,0],[1,.36],[0,.36]],'#26344f');
      const yd=.004,hill=(pts,c,k)=>{for(let i=1;i<pts.length-1;i++)quad([u(pts[0][0]),yy-yd*k,v(pts[0][1])],[u(pts[i][0]),yy-yd*k,v(pts[i][1])],[u(pts[i+1][0]),yy-yd*k,v(pts[i+1][1])],[u(pts[0][0]),yy-yd*k,v(pts[0][1])],c,p);};
      hill([[.02,.34],[.3,.72],[.58,.34]],'#5a4f78',1);hill([[.4,.34],[.7,.64],[.99,.34]],'#47426b',2);hill([[0,.3],[1,.34],[1,.24],[0,.2]],'#1c2a3d',3);
    }
    const halo={pos:[],col:[]},haloColor=new T.Color(D.light.back.color);
    {
      const e=1.25,X=[t.x-tw/2-e,t.x-tw/2+.1,t.x+tw/2-.1,t.x+tw/2+e],Z=[t.bottom-e*.8,t.bottom+.1,t.bottom+th-.1,t.bottom+th+e*.9];
      for(let a=0;a<3;a++)for(let c=0;c<3;c++){const q=[[a,c],[a,c+1],[a+1,c+1],[a+1,c]];for(const n of a===c?[0,1,2,0,2,3]:[1,2,3,1,3,0]){const [i,j]=q[n];halo.pos.push(...P(X[i],t.wallY-.02,baseZ+Z[j]));halo.col.push(haloColor.r,haloColor.g,haloColor.b,i>0&&i<3&&j>0&&j<3?.5:0);}}
    }

    // --- assemble
    const g={shell:ctx.groups.shell,ceilingAsBuilt:ctx.groups.ceilingAsBuilt,roomAsBuilt:ctx.groups.roomAsBuilt,ceiling:new T.Group(),room:new T.Group()};
    const extra=[],add=(batch,mat,to)=>{const m=batch.mesh(T,mat);if(m){m.frustumCulled=false;to.add(m);}return m;};
    add(ctx.batches.shell,lit,g.shell);add(ctx.batches.ceilingAsBuilt,lit,g.ceilingAsBuilt);add(ctx.batches.roomAsBuilt,lit,g.roomAsBuilt);
    add(b.ceiling,lit,g.ceiling);add(b.room,lit,g.room);
    const shut=add(b.gateShut,lit,g.room),open=add(b.gateOpen,lit,g.room);
    const mats={discs:newLampMaterial(),bulbs:newLampMaterial(),lamps:newLampMaterial(),picture:newLampMaterial()};
    add(glow.discs,mats.discs,g.ceiling);add(glow.bulbs,mats.bulbs,g.ceilingAsBuilt);add(glow.bulbsOurs,mats.bulbs,g.ceiling);add(glow.lamps,mats.lamps,g.room);
    const picture=add(glow.picture,mats.picture,g.room);
    const alphaMesh=(src,opt)=>{const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(src.pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(src.col,4));
      const m=Object.assign(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,...opt}),{defines:{ENV_EXEMPT:''}}),mesh=new T.Mesh(geo,m);
      extra.push(m);mesh.frustumCulled=false;mesh.renderOrder=1;g.room.add(mesh);return mesh;};
    alphaMesh(sh,{});const haloMesh=alphaMesh(halo,{blending:T.AdditiveBlending});
    for(const q of Object.values(g))group.add(q);

    HI?.register({id:'basement-tv',label:'TV',x:t.x,y:t.wallY-.3,z:baseZ+t.bottom+th/2,reach:16,cone:16,
      text:()=>!ours()?'':movie()?'Turn off TV, lights on':'Movie mode: turn on TV',use(){set('basement:light',movie()?'play':'movie');HI.sfx.click();redraw();}});
    {const q=D.screen.gate;HI?.register({id:'basement-gate',label:'Utility gate',x:q.x,y:(q.y0+q.y1)/2,z:baseZ+3.6,reach:5.5,cone:32,
      text:()=>!ours()?'':gateOpen()?'Close and latch gate':'Open gate',use(){set('basement:gate',!gateOpen());HouseInterior.refreshSolids();HI.sfx.thunk();redraw();}});}

    const where=(x,y,z)=>[x,z,y];
    function applyLight(daylight){
      const L=D.light,play=lightsOn(),mv=movie(),list=[];
      const c=(hex,k)=>new T.Color(hex).multiplyScalar(k);
      if(play)for(const s of spots)list.push([where(s.x,s.y,s.z),L.play.reach,c(L.play.color,L.play.power*(ours()&&!s.open?.6:1))]);
      if(mv){
        for(const [x,y] of D.lamps)list.push([where(x,y+.1,D.lampHeight-.4),L.lamp.reach,c(L.lamp.color,L.lamp.power)]);
        for(const f of [-.42,0,.42])list.push([where(t.x+tw*f,t.wallY-.45,t.bottom+th*.9),L.back.reach,c(L.back.color,L.back.power)]);
        list.push([where(t.x,t.wallY-2.2,t.bottom+th/2),L.screen.reach,c(L.screen.color,L.screen.power)]);
      }
      if(daylight>.02)for(const w of plan.windows){const inw=w[0]<30?1.6:-1.6;list.push([where(w[0]+inw,(w[1]+w[3])/2,(w[4]+w[5])/2-baseZ),4.5,c('#dfeaf5',L.daylight*daylight*(mv?.45:1))]);}
      uniforms.bdCount.value=Math.min(MAX,list.length);
      list.slice(0,MAX).forEach(([p,r,k],i)=>{uniforms.bdL.value[i].set(p[0],p[1],p[2],r);uniforms.bdC.value[i].copy(k);});
      uniforms.bdAmb.value.set(play?'#fff8ef':'#b9c4dc').multiplyScalar(play?L.play.ambient:L.movieAmbient+(mv?0:.12));
      mats.discs.color.setScalar(play?1:.13);mats.bulbs.color.setScalar(play?1:.2);mats.lamps.color.setScalar(mv?1:.74);mats.picture.color.setScalar(1);
      picture.visible=mv;haloMesh.visible=mv;
      shut.visible=!gateOpen();open.visible=gateOpen();
    }
    const triangles=[g.shell,g.ceilingAsBuilt,g.roomAsBuilt,g.ceiling,g.room].reduce((n,q)=>{q.traverse(m=>{if(m.isMesh)n+=m.geometry.attributes.position.count/3;});return n;},0);
    state.built={group,skinGroup,g,keep:new Set([...Object.values(g),...(ctx.keep||[])]),applyLight,triangles,
      dispose(){lit.dispose();for(const m of [...Object.values(mats),...extra])m.dispose();}};
    return state.built;
  }

  // ------------------------------------------------------------------ every frame
  function sync({b,level,near,daylight}){
    const B=state.built;if(!B)return;
    const shown=level==='basement'&&near;
    if(!shown&&state.overview)state.overview=false;
    const our=ours(),over=state.overview;
    B.g.room.visible=our;B.g.ceiling.visible=our&&!over;B.g.roomAsBuilt.visible=!our;B.g.ceilingAsBuilt.visible=!our&&!over;
    // the overview looks down through where the house would be
    if(over)for(const q of [...B.group.children,...B.skinGroup.children])if(!B.keep.has(q)&&q.visible){q.visible=false;state.hidden.add(q);}
    if(!over&&state.hidden.size){for(const q of state.hidden)q.visible=true;state.hidden.clear();}
    B.applyLight(daylight);
    if(state.seated){
      const [x,y]=HouseInterior.worldToPlan(walkView.point),r=couchRect();
      if(!shown||!our||!has([r[0]-.3,r[1],r[2]+.3,r[3]+.3],x,y)){state.seated=false;walkView.crouch=false;syncWalkActions();}
    }
    panel(shown);
  }
  function leave(){state.overview=false;state.seated=false;if(state.hidden.size){for(const q of state.hidden)q.visible=true;state.hidden.clear();}panel(false);}

  // ------------------------------------------------------------------ the overview camera
  const overview=()=>state.overview&&walkView.active;
  function aim(camera){
    const tall=H>W,wide=Math.max((tall?62:55)/(W*.94),(47*Math.sin(state.pitch)+9)/(H*.86)),d=wide*focal(),[x,y]=HouseInterior.planToWorld(37.6,tall?8:24.5);
    const datum=HouseInterior.houseDatum(),z=datum+HouseInterior.levels.basement.z+2;
    const ex=x-d*Math.cos(state.pitch)*Math.sin(Math.PI+state.yaw),ey=y-d*Math.cos(state.pitch)*Math.cos(Math.PI+state.yaw);
    Object.assign(camera,{x,y,distance:d,azimuth:Math.PI+state.yaw,pitch:state.pitch,z:z-walkTerrain([ex,ey])});
  }
  const focal=()=>Math.max(W*1.0,H*.9);
  function orbit(dx,dy){state.yaw-=dx*.005;state.pitch=Math.max(.5,Math.min(1.5,state.pitch+dy*.004));}

  // ------------------------------------------------------------------ views and switches
  function view(name){
    const v=D?.views[name];if(!v)return false;
    clearWalkInput();
    state.seated=false;
    if(name==='overview'){
      if(HouseInterior.state().level!=='basement'||HouseInterior.state().z>-9)place(D.views.stairs.at);
      state.overview=true;state.yaw=v.yaw;state.pitch=v.pitch;
    }else{state.overview=false;place(v.at);if(v.seated&&ours()){state.seated=true;walkView.crouch=true;walkView.height=3.75;syncWalkActions();}}
    syncWalkCamera();redraw();return true;
  }
  const place=([x,y,lx,ly,pitch])=>HouseInterior.standAt(x,y,'basement',lx,ly,pitch);
  function setDesign(v){set('basement:design',v);HouseInterior.refreshSolids();redraw();}
  function setLight(v){set('basement:light',v);redraw();}
  function panel(show){
    if(!D||!show&&!state.ui)return;
    if(!state.ui){
      const css=document.createElement('style');
      css.textContent='.bd-panel{position:absolute;left:16px;top:66px;z-index:12;display:grid;gap:6px;width:214px;padding:8px;border-radius:14px;background:rgba(255,255,255,.9);box-shadow:0 2px 10px rgba(0,0,0,.25);font:600 12.5px/1.2 system-ui,sans-serif;color:#213c32}'+
        '.bd-panel[hidden]{display:none}.bd-row{display:flex;gap:4px}.bd-panel button{flex:1;min-height:34px;padding:4px 6px;border:0;border-radius:9px;background:#e6ebe2;color:#213c32;font:inherit;cursor:pointer;touch-action:manipulation}'+
        '.bd-panel button[aria-pressed=true]{background:#1f4a3a;color:#fff}.bd-panel .bd-head{display:flex;justify-content:space-between;align-items:center;background:transparent;text-align:left;min-height:26px;padding:0 4px}.bd-views{display:grid;grid-template-columns:1fr 1fr;gap:4px}'+
        '.bd-panel.shut{width:auto}.bd-panel.shut>:not(.bd-head){display:none}.bd-panel [hidden]{display:none}'+
        'body.bd-over #walkCrosshair,body.bd-over #walkStick,body.bd-over #walkActions,body.bd-over #gameCallBike{visibility:hidden}'+
        '@media(max-width:520px){.bd-panel{left:8px;top:94px;width:184px;padding:6px;font-size:12px}}';
      document.head.appendChild(css);
      const el=state.ui=document.createElement('div');el.className='bd-panel';el.id='basementPanel';el.setAttribute('role','group');el.setAttribute('aria-label','Basement design');
      el.innerHTML='<button type="button" class="bd-head" aria-expanded="true"><span>Basement</span><span aria-hidden="true">–</span></button>'+
        '<div class="bd-row"><button type="button" data-design="asbuilt">As built</button><button type="button" data-design="ours">Our design</button></div>'+
        '<div class="bd-row bd-light"><button type="button" data-light="play">Play</button><button type="button" data-light="movie">Movie</button></div>'+
        '<div class="bd-views">'+Object.entries(D.views).map(([k,v])=>'<button type="button" data-view="'+k+'">'+v.label+'</button>').join('')+'</div>';
      el.addEventListener('click',e=>{
        const q=e.target.closest('button');if(!q)return;e.stopPropagation();
        if(q.classList.contains('bd-head')){const shut=el.classList.toggle('shut');q.setAttribute('aria-expanded',String(!shut));q.lastElementChild.textContent=shut?'+':'–';}
        else if(q.dataset.design)setDesign(q.dataset.design);
        else if(q.dataset.light)setLight(q.dataset.light);
        else if(q.dataset.view==='overview'&&state.overview)view('stairs');
        else view(q.dataset.view);
        if(!('ontouchstart' in window))document.getElementById('map')?.focus({preventScroll:true});
      });
      for(const t of ['pointerdown','mousedown','touchstart','wheel'])el.addEventListener(t,e=>e.stopPropagation(),{passive:true});
      (document.getElementById('walkCrosshair')?.parentElement||document.body).appendChild(el);
    }
    const key=[show,ours(),movie(),state.overview].join();if(key===state.uiKey)return;state.uiKey=key;
    state.ui.hidden=!show;document.body.classList.toggle('bd-over',show&&state.overview);
    const press=(s,on)=>state.ui.querySelector(s).setAttribute('aria-pressed',String(on));
    press('[data-design=ours]',ours());press('[data-design=asbuilt]',!ours());press('[data-light=play]',!movie());press('[data-light=movie]',movie());press('[data-view=overview]',state.overview);
    state.ui.querySelector('.bd-light').hidden=!ours();
  }

  return {config:D,ours,movie,lightsOn,solids,areaAt,note,build,sync,leave,overview,aim,orbit,focal,view,setDesign,setLight,
    stats:()=>({design:ours()?'ours':'asbuilt',light:movie()?'movie':'play',overview:state.overview,triangles:state.built?.triangles})};
})();
