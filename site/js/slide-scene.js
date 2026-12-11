/* Olde Highlander Explorer: slide-scene.js. Loaded in order by index.html; classic script sharing global scope. */
/* What the slide ride looks like: four of the long blue slides, the magic carpet beside them,
   obstacles, thistle tokens and the rider's tube. The lanes follow the mapped slide lines; every
   finish and prop is illustrative. */
const SlideScene=(()=>{
  // Three open long slides and the first enclosed one, which opens up for the ride. The
  // magic carpet runs east of the whole bank.
  const mapLanes=[0,1,2,3],carpetOffset=20,floorHeight=.9,eyeHeight=2.35;
  const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const accents=['#f2c14e','#e9795a','#8fcf86','#bd98dc'];
  let cache=null;

  // Heights follow the baked slide faces (8 ft chords), so the new troughs never sink into them.
  function world(){
    const key=[layers.terrain,elevationMode,routeLook.detail].join('/');
    if(cache?.key===key)return cache;
    const tracks=mapLanes.map(i=>NeighborhoodMotion.makeTrack(social.slides[i]));
    const length=tracks.reduce((sum,t)=>sum+t.length,0)/tracks.length;
    const bases=mapLanes.map(index=>{
      const path=social.slides[index],spans=[];
      for(const [a,b] of openEdges(path))spans.push({a,b,d:dist(a,b)});
      const total=spans.reduce((sum,span)=>sum+span.d,0),step=2,count=Math.ceil(total/step);
      const rows=Array.from({length:count+1},(_,n)=>{
        let s=Math.min(total,n*step),span=spans[0];
        for(const next of spans){span=next;if(s<=next.d)break;s-=next.d;}
        const {a,b,d}=span,pieces=Math.ceil(d/8),t=clamp(s/d,0,1),k=Math.min(pieces-1,Math.floor(t*pieces));
        return [-1.9,0,1.9].map(offset=>{
          const right=[-(b[1]-a[1])/d,(b[0]-a[0])/d];
          const at=u=>walkTerrain([mix(a[0],b[0],u)+right[0]*offset,mix(a[1],b[1],u)+right[1]*offset]);
          return Math.max(at(t),mix(at(k/pieces),at((k+1)/pieces),t*pieces-k));
        });
      });
      return {rows,step,total};
    });
    function base(lane,s,offset=0){
      const {rows,step,total}=bases[lane];
      const u=clamp(s/length*total/step,0,rows.length-1.001),i=Math.floor(u),t=u-i;
      const o=clamp(offset/1.9,-1,1),side=o<0?0:2;
      const at=row=>mix(row[1],row[side],Math.abs(o));
      return mix(at(rows[i]),at(rows[Math.min(rows.length-1,i+1)]),t);
    }
    // A point beside a lane; distances past either end carry on in a straight line.
    function point(lane,s,offset=0){
      const track=tracks[lane],inside=clamp(s,0,length);
      const p=track.sample(inside/length*track.length,offset),over=s-inside;
      return {x:p.x+Math.sin(p.yaw)*over,y:p.y+Math.cos(p.yaw)*over,yaw:p.yaw};
    }
    // Between lanes (pos 1.5 is halfway from the second to the third).
    function frame(pos,s){
      const a=clamp(Math.floor(pos),0,mapLanes.length-1),b=Math.min(mapLanes.length-1,a+1),t=clamp(pos-a,0,1);
      const p=point(a,s),q=point(b,s);
      return {x:mix(p.x,q.x,t),y:mix(p.y,q.y,t),yaw:p.yaw,base:mix(base(a,s),base(b,s),t)};
    }
    const last=mapLanes.length-1;
    const carpet=(s,offset=0)=>point(last,s,carpetOffset+offset);
    const carpetHeight=p=>walkTerrain([p.x,p.y])+.75;
    const lifts=mapLanes.map((_,lane)=>{
      const end=point(lane,length+SlideRide.runoutFeet),path=[[end.x,end.y]];
      const add=p=>path.push([p.x,p.y]);
      add(carpet(length+9));
      for(let s=length;s>0;s-=12)add(carpet(s));
      add(carpet(0));add(carpet(-6));add(point(last,-6));add(point(last,0));
      return NeighborhoodMotion.makeTrack(path);
    });
    return cache={key,length,base,point,frame,carpet,carpetHeight,lifts};
  }

  // Where the rider is: ground point, heading, floor height and the downhill grade ahead.
  function pose(session){
    const w=world(),{state}=session.engine;
    if(state.phase==='lift'){
      const lane=clamp(Math.round(state.pos),0,3),track=w.lifts[lane];
      const t=state.lift,d=track.length*(t*.75+t*t*(3-2*t)*.25);
      const p=track.sample(d),ahead=track.sample(d+8);
      const height=q=>w.carpetHeight(q);
      let floor=height(p);
      const start=w.base(lane,w.length)+floorHeight,top=w.base(3,0)+floorHeight;
      if(d<10)floor=mix(start,floor,d/10);
      if(track.length-d<10)floor=mix(top,floor,(track.length-d)/10);
      return {x:p.x,y:p.y,yaw:p.yaw,floor,grade:(floor-height(ahead))/8};
    }
    const f=w.frame(state.pos,Math.min(w.length,state.s));
    if(state.phase==='runout'){
      const lane=clamp(Math.round(state.pos),0,3),p=w.point(lane,w.length+state.out);
      const t=state.out/SlideRide.runoutFeet;
      return {x:p.x,y:p.y,yaw:p.yaw,floor:mix(f.base+floorHeight,w.carpetHeight(p),t),grade:0};
    }
    const ahead=w.frame(state.pos,Math.min(w.length,state.s+10));
    return {x:f.x,y:f.y,yaw:f.yaw,floor:f.base+floorHeight,grade:(f.base-ahead.base)/10};
  }

  // ---------- WebGL ----------
  function canvasTexture(T,width,height,paint,repeat=false){
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    paint(canvas.getContext('2d'),width,height);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    if(repeat)texture.wrapS=texture.wrapT=T.RepeatWrapping;
    return texture;
  }
  function paintTartan(g,w,h){
    g.fillStyle='#8f2f35';g.fillRect(0,0,w,h);
    for(const [at,size,color] of [[.08,.2,'#1f4a3a'],[.55,.2,'#1f4a3a'],[.38,.05,'#e8d9a8'],[.86,.04,'#263a63']]){
      g.fillStyle=color+'cc';g.fillRect(at*w,0,size*w,h);g.fillRect(0,at*h,w,size*h);
    }
  }
  function paintThistle(g,size,golden){
    const c=size/2,disc=g.createRadialGradient(c*.7,c*.6,2,c,c,c);
    disc.addColorStop(0,golden?'#fff3b0':'#ffffff');disc.addColorStop(1,golden?'#e3a62f':'#b9c8c4');
    g.fillStyle=disc;g.beginPath();g.arc(c,c,c-1,0,Math.PI*2);g.fill();
    g.strokeStyle=golden?'#9c6a14':'#5f7771';g.lineWidth=size*.06;g.beginPath();g.arc(c,c,c*.84,0,Math.PI*2);g.stroke();
    g.strokeStyle='#2f6b43';g.lineWidth=size*.055;g.lineCap='round';
    g.beginPath();g.moveTo(c,size*.8);g.lineTo(c,size*.56);g.stroke();
    g.fillStyle='#3f8452';
    for(const side of [-1,1]){
      g.beginPath();g.moveTo(c,size*.74);g.quadraticCurveTo(c+side*size*.28,size*.7,c+side*size*.27,size*.52);
      g.quadraticCurveTo(c+side*size*.12,size*.58,c,size*.74);g.fill();
    }
    g.strokeStyle=golden?'#7a2f86':'#8a46a8';g.lineWidth=size*.035;
    for(let i=-4;i<=4;i++){
      g.beginPath();g.moveTo(c+i*size*.012,size*.48);g.lineTo(c+i*size*.06,size*(.2+Math.abs(i)*.016));g.stroke();
    }
    g.fillStyle='#4f8a55';g.beginPath();g.ellipse(c,size*.53,size*.13,size*.1,0,0,Math.PI*2);g.fill();
  }
  function paintBanner(text){
    return (g,w,h)=>{
      const tile=document.createElement('canvas');tile.width=tile.height=64;paintTartan(tile.getContext('2d'),64,64);
      g.fillStyle=g.createPattern(tile,'repeat');g.fillRect(0,0,w,h);
      g.fillStyle='#17352a';g.fillRect(14,14,w-28,h-28);
      g.fillStyle='#fff2c9';g.font='700 62px Georgia,serif';g.textAlign='center';g.textBaseline='middle';
      g.fillText(text,w/2,h/2+3,w-56);
    };
  }

  function build(T){
    const w=world(),group=new T.Group(),L=w.length;
    const textures=[];
    const keep=texture=>{textures.push(texture);return texture;};
    const solid=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.7,side:T.DoubleSide,...options});
    function add(geometry,material,parent=group){
      const mesh=new T.Mesh(geometry,material);mesh.receiveShadow=true;parent.add(mesh);return mesh;
    }
    // Sweep a cross-section along a path. section(s) returns [x,height,y] points; uv runs along s.
    function loft(from,to,step,section,colors,material,vStep=1){
      const count=Math.ceil((to-from)/step),pos=[],rgb=[],uv=[],index=[];
      let width=0;
      for(let i=0;i<=count;i++){
        const s=mix(from,to,i/count),points=section(s);width=points.length;
        points.forEach((p,j)=>{
          pos.push(...p);uv.push(j/(width-1),s/vStep);
          if(colors){const c=new T.Color(colors[j]);rgb.push(c.r,c.g,c.b);}
        });
        if(i)for(let j=0;j<width-1;j++){
          const a=(i-1)*width+j,b=i*width+j;index.push(a,b,b+1,a,b+1,a+1);
        }
      }
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      if(colors)geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geometry.setIndex(index);geometry.computeVertexNormals();
      return add(geometry,material);
    }
    const profile=[[-2.28,.4],[-2.34,1.58],[-2.14,1.84],[-1.9,1.8],[-1.83,1.62],[-1.72,1.22],[-1.38,.97],[-.7,.89],[0,.87],
      [.7,.89],[1.38,.97],[1.72,1.22],[1.83,1.62],[1.9,1.8],[2.14,1.84],[2.34,1.58],[2.28,.4]];
    const shell=solid('#ffffff',{vertexColors:true,roughness:.26,metalness:.04});
    const waterMap=keep(canvasTexture(T,64,256,(g,width,height)=>{
      g.fillStyle='#8fdcf230';g.fillRect(0,0,width,height);
      for(let i=0;i<95;i++){
        const x=(i*.618034%1)*width,y=(i*.414214%1)*height,len=12+(i*.7321%1)*38;
        g.fillStyle=i%3?'#ffffff8c':'#d4f6ff66';
        for(const shift of [0,-height])g.fillRect(x,y+shift,1+i%2,len);
      }
    },true));
    const water=new T.MeshBasicMaterial({map:waterMap,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide});
    const place=(p,height)=>[p.x,height,p.y];
    for(let lane=0;lane<4;lane++){
      const colors=profile.map(([o],j)=>j===0||j===16?'#12508a':j===1||j===15?'#1a6aae':j===2||j===3||j===13||j===14?accents[lane]:
        j===4||j===12?'#1c74bd':j===5||j===11?'#2589d0':j===6||j===10?'#319bdd':'#47afe8');
      loft(0,L,2.5,s=>profile.map(([o,z])=>place(w.point(lane,s,o),w.base(lane,s,o)+z)),colors,shell);
      loft(0,L,2.5,s=>[-1.3,-.65,0,.65,1.3].map(o=>place(w.point(lane,s,o),w.base(lane,s,o)+.945+(Math.abs(o)>1?.04:0))),null,water,18);
      // Splash apron where each slide runs out.
      loft(L-.5,L+SlideRide.runoutFeet+3,2,s=>[-2.3,0,2.3].map(o=>{
        const p=w.point(lane,s,o),t=clamp((s-L)/6,0,1);
        return place(p,mix(w.base(lane,L,o)+.9,walkTerrain([p.x,p.y])+.3,t));
      }),['#7fd0ea','#a8e6f5','#7fd0ea'],shell);
    }

    // Magic carpet: a ribbed belt that scrolls uphill, with rails, hoops and posts.
    const beltMap=keep(canvasTexture(T,128,128,(g,width,height)=>{
      g.fillStyle='#343b3c';g.fillRect(0,0,width,height);
      g.fillStyle='#252b2c';for(let y=0;y<height;y+=16)g.fillRect(0,y,width,5);
      g.strokeStyle='#e9c660';g.lineWidth=7;g.beginPath();g.moveTo(34,46);g.lineTo(64,70);g.lineTo(94,46);g.stroke();
    },true));
    const belt=new T.MeshStandardMaterial({map:beltMap,roughness:.92,side:T.DoubleSide});
    const carpetPoint=(s,o,z)=>{const p=w.carpet(s,o);return place(p,w.carpetHeight(w.carpet(s))+z);};
    loft(-4,L+8,3,s=>[1.75,0,-1.75].map(o=>carpetPoint(s,o,0)),null,belt,3.5);
    const skirt=solid('#2c4a3b'),rail=solid('#eec45a',{roughness:.4,metalness:.25});
    for(const side of [-1,1]){
      loft(-4,L+8,3,s=>[carpetPoint(s,side*1.78,.12),carpetPoint(s,side*2.05,.12),carpetPoint(s,side*2.05,-1.3)],null,skirt);
      loft(-4,L+8,3,s=>[carpetPoint(s,side*1.96,1.5),carpetPoint(s,side*2.08,1.66),carpetPoint(s,side*2.2,1.5)],null,rail);
    }
    const unitBox=new T.BoxGeometry(1,1,1),unitCylinder=new T.CylinderGeometry(1,1,1,14),ball=new T.SphereGeometry(1,16,12);
    const up=new T.Vector3(0,1,0);
    function rod(a,b,radius,material,parent=group){
      const from=new T.Vector3(...a),axis=new T.Vector3(...b).sub(from),mesh=add(unitCylinder,material,parent);
      mesh.position.copy(from).addScaledVector(axis,.5);mesh.scale.set(radius,axis.length(),radius);
      mesh.quaternion.setFromUnitVectors(up,axis.normalize());return mesh;
    }
    const post=solid('#6d5238'),hoop=solid('#2f6a52',{roughness:.45});
    const tartanMap=keep(canvasTexture(T,128,128,paintTartan,true));
    const tartan=new T.MeshStandardMaterial({map:tartanMap,roughness:.62,side:T.DoubleSide});
    for(let s=2;s<L+6;s+=9)for(const side of [-1,1])rod(carpetPoint(s,side*2.08,-1),carpetPoint(s,side*2.08,1.55),.09,post);
    for(let s=14;s<L;s+=34){
      const arc=Array.from({length:9},(_,i)=>{const a=Math.PI*i/8;return carpetPoint(s,Math.cos(a)*2.15,1.5+Math.sin(a)*5.4);});
      for(let i=1;i<arc.length;i++)rod(arc[i-1],arc[i],.12,hoop);
      const flag=add(unitBox,tartan);flag.position.set(...carpetPoint(s,0,6.55));flag.scale.set(1.5,.55,.08);
      flag.rotation.y=w.carpet(s).yaw;
    }
    // Pennants along the open outer edge of the first and last lanes.
    const pennant=[0,1,2,3].map(i=>solid(accents[i]));
    for(const [lane,offset] of [[0,-2.55],[3,2.7]])for(let s=20,n=0;s<L-8;s+=17,n++){
      const p=w.point(lane,s,offset),z=w.base(lane,s,Math.sign(offset)*1.9);
      rod([p.x,z,p.y],[p.x,z+4.2,p.y],.07,post);
      const q=w.point(lane,s+1.5,offset),shape=new T.BufferGeometry();
      shape.setAttribute('position',new T.Float32BufferAttribute([p.x,z+4.2,p.y,p.x,z+3.25,p.y,q.x,z+3.72,q.y],3));
      shape.computeVertexNormals();add(shape,pennant[n%4]);
    }
    function arch(s,text){
      const left=w.point(0,s,-2.6),right=w.point(3,s,2.75);
      const low=w.base(0,s),high=w.base(3,s),top=Math.max(low,high)+9.6;
      rod([left.x,low,left.y],[left.x,top+.4,left.y],.3,post);
      rod([right.x,high,right.y],[right.x,top+.4,right.y],.3,post);
      const map=keep(canvasTexture(T,1024,128,paintBanner(text)));
      const sign=add(new T.PlaneGeometry(Math.hypot(right.x-left.x,right.y-left.y),2.5),new T.MeshBasicMaterial({map,side:T.FrontSide}));
      sign.position.set((left.x+right.x)/2,top-.9,(left.y+right.y)/2);
      const yaw=w.point(1,s).yaw;
      // Two one-sided faces, so the lettering reads correctly from uphill and downhill.
      sign.rotation.y=yaw+Math.PI;
      const back=add(sign.geometry,sign.material);back.position.copy(sign.position);back.rotation.y=yaw;
      for(const face of [sign,back])face.translateZ(.05);
    }
    arch(13,'THISTLE RUN');
    arch(L-7,'SPLASH FINISH');

    // Rider: a tartan tube, legs and shoes, seen when looking down.
    const rider=new T.Group();group.add(rider);
    const ring=add(new T.TorusGeometry(1.2,.42,16,40),tartan,rider);
    ring.rotation.x=Math.PI/2;ring.position.set(0,.4,.15);
    const handle=solid('#22302c'),pants=solid('#355069'),shoes=solid('#e8e4d8',{roughness:.5}),soles=solid('#c2543f');
    for(const side of [-1,1]){
      rod([side*1.2,.78,.05],[side*1.2,.78,.75],.07,handle,rider);
      rod([side*.27,.52,.45],[side*.38,.76,1.95],.17,pants,rider);
      rod([side*.38,.76,1.95],[side*.36,.5,3.35],.135,pants,rider);
      const shoe=add(ball,shoes,rider);shoe.position.set(side*.36,.58,3.54);shoe.scale.set(.17,.21,.28);
      const sole=add(ball,soles,rider);sole.position.set(side*.36,.53,3.66);sole.scale.set(.18,.14,.14);
    }

    // Obstacle models, built once and cloned each lap.
    const oak=solid('#9a6537'),oakDark=solid('#7b4c28'),iron=solid('#3e4446',{metalness:.5,roughness:.42});
    const bark=solid('#6f4c31',{roughness:.95}),wood=solid('#d4aa72'),straw=solid('#dfbd5c',{roughness:1}),twine=solid('#8d5b2b');
    const duckYellow=solid('#ffd23e',{roughness:.34}),beak=solid('#ee7b30',{roughness:.4}),eye=solid('#1c2426');
    function part(parent,geometry,material,position,scale,rotation){
      const mesh=add(geometry,material,parent);mesh.position.set(...position);mesh.scale.set(...scale);
      if(rotation)mesh.rotation.set(...rotation);return mesh;
    }
    const models={
      log(g){
        part(g,unitCylinder,bark,[0,.52,0],[.5,3.35,.5],[0,0,Math.PI/2]);
        for(const side of [-1,1])part(g,unitCylinder,wood,[side*1.69,.52,0],[.41,.04,.41],[0,0,Math.PI/2]);
        part(g,unitCylinder,bark,[.7,1.05,0],[.14,.45,.14],[0,0,-.5]);
      },
      bale(g){
        part(g,unitBox,straw,[0,.58,0],[2.9,1.12,1.35]);
        for(const side of [-1,1])part(g,unitBox,twine,[side*.75,.58,0],[.13,1.17,1.4]);
      },
      barrel(g){
        part(g,unitCylinder,oakDark,[0,.55,0],[.82,1.1,.82]);
        part(g,unitCylinder,oak,[0,1.45,0],[1.02,.85,1.02]);
        part(g,unitCylinder,oakDark,[0,2.35,0],[.82,1.1,.82]);
        for(const y of [.18,.98,1.92,2.72])part(g,unitCylinder,iron,[0,y,0],[y>.5&&y<2.4?1.06:.86,.14,y>.5&&y<2.4?1.06:.86]);
      },
      duck(g){
        part(g,ball,duckYellow,[0,.95,0],[1.35,.95,1.45]);
        part(g,ball,duckYellow,[0,2.2,-.45],[.82,.8,.82]);
        part(g,ball,duckYellow,[0,1.35,1.2],[.4,.45,.5]);
        part(g,ball,beak,[0,2.05,-1.25],[.46,.17,.42]);
        for(const side of [-1,1]){
          part(g,ball,eye,[side*.34,2.43,-1.12],[.11,.13,.09]);
          part(g,ball,duckYellow,[side*1.22,1.05,.1],[.28,.5,.85]);
        }
      }
    };
    const prototypes=Object.fromEntries(Object.entries(models).map(([type,make])=>{const g=new T.Group();make(g);return [type,g];}));
    const coinFace=new T.CircleGeometry(1,28),coinEdge=new T.CylinderGeometry(1,1,.24,28,1,true);
    const coinLooks=[false,true].map(golden=>({
      face:new T.MeshBasicMaterial({map:keep(canvasTexture(T,128,128,(g,size)=>paintThistle(g,size,golden)))}),
      edge:solid(golden?'#d39a27':'#9fb2ad',{metalness:.55,roughness:.3,emissive:golden?'#6b4a08':'#2b3b38'})
    }));
    const glowMap=keep(canvasTexture(T,64,64,g=>{
      const glow=g.createRadialGradient(32,32,2,32,32,32);glow.addColorStop(0,'#ffe27acc');glow.addColorStop(1,'#ffe27a00');
      g.fillStyle=glow;g.fillRect(0,0,64,64);
    }));
    const glow=new T.SpriteMaterial({map:glowMap,transparent:true,depthWrite:false});
    function coinModel(golden){
      const g=new T.Group(),look=coinLooks[Number(golden)],radius=golden?.82:.56;
      const edge=add(coinEdge,look.edge,g);edge.rotation.x=Math.PI/2;
      for(const side of [1,-1]){const face=add(coinFace,look.face,g);face.position.z=side*.125;face.rotation.y=side<0?Math.PI:0;}
      g.scale.setScalar(radius);
      if(golden){const halo=new T.Sprite(glow);halo.scale.set(3.6,3.6,1);g.add(halo);}
      return g;
    }
    let items=new T.Group(),itemKey=null,placed=[];
    group.add(items);
    function stock(state){
      if(itemKey===state.obstacles)return;
      itemKey=state.obstacles;
      group.remove(items);items=new T.Group();group.add(items);placed=[];
      for(const item of state.obstacles){
        const model=prototypes[item.type].clone(),p=w.point(item.lane,item.s);
        const home=[p.x,w.base(item.lane,item.s)+floorHeight,p.y];
        model.position.set(...home);model.rotation.y=p.yaw;items.add(model);
        placed.push({item,model,home,yaw:p.yaw,knocked:0});
      }
      for(const coin of state.coins){
        const model=coinModel(coin.golden),p=w.point(coin.lane,coin.s);
        const home=[p.x,w.base(coin.lane,coin.s)+floorHeight+(coin.golden?3.25:1.3),p.y];
        model.position.set(...home);items.add(model);
        placed.push({item:coin,model,home,yaw:p.yaw,coin:true});
      }
    }

    // Spray off the tube, and bursts for tokens and bumps.
    const count=260,sprayPos=new Float32Array(count*3).fill(-9999),sprayColor=new Float32Array(count*3);
    const drops=Array.from({length:count},()=>({life:0,velocity:[0,0,0]}));
    const sprayGeometry=new T.BufferGeometry();
    sprayGeometry.setAttribute('position',new T.BufferAttribute(sprayPos,3).setUsage(T.DynamicDrawUsage));
    sprayGeometry.setAttribute('color',new T.BufferAttribute(sprayColor,3).setUsage(T.DynamicDrawUsage));
    const dropMap=keep(canvasTexture(T,32,32,g=>{
      const dot=g.createRadialGradient(16,16,2,16,16,15);dot.addColorStop(0,'#ffffff');dot.addColorStop(.6,'#ffffffd0');dot.addColorStop(1,'#ffffff00');
      g.fillStyle=dot;g.fillRect(0,0,32,32);
    }));
    const spray=new T.Points(sprayGeometry,new T.PointsMaterial({size:.16,map:dropMap,vertexColors:true,transparent:true,opacity:.82,depthWrite:false}));
    spray.frustumCulled=false;group.add(spray);
    let next=0,last=null,carry=0;
    function emit(position,velocity,color,life){
      const i=next++%count;
      sprayPos.set(position,i*3);sprayColor.set(color,i*3);drops[i]={life,velocity};
    }
    function burst({position,color,amount,power}){
      for(let i=0;i<amount;i++){
        const a=Math.random()*Math.PI*2,r=Math.random()*power;
        emit(position,[Math.cos(a)*r,Math.random()*power*1.2,Math.sin(a)*r],color,.45+Math.random()*.4);
      }
    }

    function update(session,time){
      const {state}=session.engine,here=session.pose,seconds=last===null?0:clamp(time-last,0,.1);
      last=time;
      stock(state);
      waterMap.offset.y=-(time*1.15)%1;beltMap.offset.y=(time*5)%1;
      rider.position.set(here.x,here.floor+state.height-.02,here.y);
      rider.rotation.set(0,session.heading,state.stumble?Math.sin(state.stumble*34)*state.stumble*.28:0,'YXZ');
      for(const entry of placed){
        const {item,model,home,yaw}=entry;
        if(entry.coin){
          model.visible=!item.taken;
          model.rotation.y=time*2.6+item.s*.4;
          model.position.y=home[1]+Math.sin(time*3+item.s)*.13;
        }else if(item.hit){
          // A bumped obstacle tumbles out of the way.
          const t=entry.knocked+=seconds,side=item.lane<2?-1:1;
          model.visible=t<1.1;
          model.position.set(home[0]+Math.cos(yaw)*side*-t*11,home[1]+t*13-t*t*14,home[2]+Math.sin(yaw)*side*t*11);
          model.rotation.set(t*7,yaw,side*t*5);
        }else if(item.type==='duck')model.position.y=home[1]+Math.sin(time*2.4+item.s)*.08;
      }
      if(state.phase==='down'&&!state.height&&seconds){
        carry+=seconds*state.speed*3.2;
        const sin=Math.sin(session.heading),cos=Math.cos(session.heading);
        for(;carry>=1;carry--){
          const side=Math.random()<.5?-1:1,out=1.25+Math.random()*.35;
          emit([here.x-cos*side*out,here.floor+.25,here.y+sin*side*out],
            [-cos*side*(1+Math.random()*3)-sin*2,2+Math.random()*4,sin*side*(1+Math.random()*3)-cos*2],[.9,.98,1],.3+Math.random()*.3);
        }
      }
      for(const request of session.bursts.splice(0))burst(request);
      for(let i=0;i<count;i++){
        const drop=drops[i];
        if(drop.life<=0)continue;
        drop.life-=seconds;drop.velocity[1]-=18*seconds;
        for(let k=0;k<3;k++)sprayPos[i*3+k]+=drop.velocity[k]*seconds;
        if(drop.life<=0)sprayPos[i*3+1]=-9999;
      }
      sprayGeometry.attributes.position.needsUpdate=sprayGeometry.attributes.color.needsUpdate=true;
    }
    function dispose(){
      group.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
      for(const model of Object.values(prototypes))model.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
      for(const texture of textures)texture.dispose();
      for(const look of coinLooks){look.face.dispose();look.edge.dispose();}
      for(const geometry of [coinFace,coinEdge,unitBox,unitCylinder,ball])geometry.dispose();
      glow.dispose();
    }
    return {group,update,dispose};
  }

  // Add, animate or remove the ride's models in the shared WebGL scene.
  function sync(host,T,time){
    if(host.slide&&(!hillRide||host.slide.ride!==hillRide||host.slide.key!==world().key)){
      host.scene.remove(host.slide.group);host.slide.dispose();host.slide=null;
    }
    host.scene.traverse(part=>{if(part.name==='ridetube')part.visible=!hillRide;});
    if(!hillRide)return;
    if(!host.slide){
      host.slide={...build(T),ride:hillRide,key:world().key};
      host.scene.add(host.slide.group);
    }
    host.slide.update(hillRide,time);
  }

  // ---------- Classic renderer: flat stand-ins for the things you steer around and collect ----------
  function classic(session,put){
    const w=world(),{state}=session.engine,L=w.length;
    const prism=(lane,s,width,depth,bottom,top,color,shade)=>{
      const z=w.base(lane,s)+floorHeight;
      const corners=[[-width,-depth],[width,-depth],[width,depth],[-width,depth]].map(([o,f])=>w.point(lane,s+f,o));
      put(corners.map(p=>[p.x,p.y,z+top]),color);
      corners.forEach((p,i)=>{
        const q=corners[(i+1)%4];
        put([[p.x,p.y,z+bottom],[q.x,q.y,z+bottom],[q.x,q.y,z+top],[p.x,p.y,z+top]],shade);
      });
    };
    const near=s=>state.phase==='down'&&s>state.s+.8&&s<state.s+130;
    const looks={log:[1.65,.45,1,'#8a6240','#6f4c31'],bale:[1.45,.65,1.15,'#e8ca70','#c9a548'],
      barrel:[.9,.9,2.8,'#b07a47','#8a5a31'],duck:[1.2,1.2,2.7,'#ffdc55','#eeba2c']};
    for(const item of state.obstacles){
      if(item.hit||!near(item.s))continue;
      const [width,depth,height,color,shade]=looks[item.type];
      prism(item.lane,item.s,width,depth,0,height,color,shade);
    }
    for(const coin of state.coins){
      if(coin.taken||!near(coin.s))continue;
      const z=w.base(coin.lane,coin.s)+floorHeight+(coin.golden?3.25:1.3),radius=coin.golden?.8:.52;
      for(const [size,color] of [[1,coin.golden?'#f1b93a':'#e6eeea'],[.48,'#8a46a8']])
        put(Array.from({length:8},(_,i)=>{
          const a=i*Math.PI/4,p=w.point(coin.lane,coin.s-(1-size)*.2,Math.cos(a)*radius*size);
          return [p.x,p.y,z+Math.sin(a)*radius*size];
        }),color);
    }
    const here=session.pose;
    for(let s=0;s<L;s+=8){
      const p=w.carpet(s+4);
      if(Math.hypot(p.x-here.x,p.y-here.y)>150)continue;
      const corner=(u,o)=>{const q=w.carpet(u,o);return [q.x,q.y,w.carpetHeight(w.carpet(u))];};
      put([corner(s,-1.7),corner(s,1.7),corner(s+7.4,1.7),corner(s+7.4,-1.7)],'#414a4b');
    }
  }
  // For the kids shown on the hill (hill-folk.js): a point s feet down a lane (negative is the top platform) with the
  // slide floor under it, and a point t (0 to 1) of the way up the magic carpet that returns riders to the top.
  function laneAt(lane,s){
    const w=world(),p=w.point(lane,s);
    return {x:p.x,y:p.y,yaw:p.yaw,floor:w.base(lane,clamp(s,0,w.length))+floorHeight,length:w.length};
  }
  function liftAt(lane,t){
    const w=world(),track=w.lifts[lane],p=track.sample(track.length*clamp(t,0,1));
    return {x:p.x,y:p.y,yaw:p.yaw,floor:w.carpetHeight(p),total:track.length};
  }
  return {world,pose,sync,classic,eyeHeight,mapLanes,laneAt,liftAt};
})();
