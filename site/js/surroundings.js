'use strict';
// The surroundings beyond the modeled neighborhood, seen in the distance from the 3D view.
// Mapped: streets, lakes, woods, fields, golf course and building footprints from
// OpenStreetMap (© OpenStreetMap contributors, ODbL), and ground heights from public
// terrain tiles (USGS 3DEP and other sources). Illustrative: building heights and roofs,
// tree placement, and the grain painted into fields and woods.
// Data: data/surroundings.js, written by scripts/build_backdrop.py. It loads after the
// page; until it arrives the 3D view builds without it.

const surroundingsReady=()=>typeof SURROUNDINGS!=='undefined';
let surroundingsModel=null;
const surroundingsArt={};

const surroundingsPalette={
  base:'#a3ae8f',
  farm:['#b4a06c','#a48f5d','#8f9a5e','#c0ab78','#9b9563','#ad9465','#8c9259'],
  meadow:'#a39a6a',wetland:'#7a7758',wood:'#4c6036',residential:'#8e9c69',commercial:'#a9a698',lawn:'#8da56a',
  construction:'#b49b74',park:'#8aa062',parking:'#8a8c87',golf:'#7d9d56',fairway:'#86ab5b',
  green:'#79ae57',bunker:'#dccfa3',water:'#3f6c79'
};
const surroundingsRoadWidth={motorway:76,trunk:38,primary:50,secondary:42,tertiary:34,
  motorway_link:30,trunk_link:22,primary_link:28,secondary_link:26,tertiary_link:26,
  residential:28,unclassified:26,living_street:22,service:15,cycleway:9,path:6,footway:6};
// Painted bottom to top.
const surroundingsLayers=['farm','meadow','park','golf','residential','commercial','lawn','construction',
  'wetland','wood','fairway','green','bunker','parking','water'];

function surroundingsHash(a,b){
  let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263);
  h=Math.imul(h^h>>>13,1274126177);
  return ((h^h>>>16)>>>0)/4294967296;
}
function surroundingsBox(rings){
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  for(const ring of rings)for(const [x,y] of ring){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y)}
  return [l,t,r,b];
}
function surroundingsRing(flat){
  const ring=[];
  for(let i=0;i<flat.length;i+=2)ring.push([flat[i],flat[i+1]]);
  return ring;
}
function surroundingsArea(ring){
  let a=0;
  for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length];a+=p[0]*q[1]-q[0]*p[1]}
  return a/2;
}

// Read the data once and drop what the model already shows: streets near its
// streets, buildings on its homes, and anything inside its own grounds.
function surroundings(){
  if(surroundingsModel||!surroundingsReady())return surroundingsModel;
  const S=SURROUNDINGS;
  const lines=[...community.roads,...community.trails].map(r=>({path:r.path,half:(r.width||12)/2}));
  const cell=80,near=new Map();
  for(const {path,half} of lines)for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]],n=Math.max(1,Math.ceil(dist(a,b)/20));
    for(let k=0;k<=n;k++){
      const x=a[0]+(b[0]-a[0])*k/n,y=a[1]+(b[1]-a[1])*k/n,key=Math.floor(x/cell)+','+Math.floor(y/cell);
      if(!near.has(key))near.set(key,[]);
      near.get(key).push([x,y,half]);
    }
  }
  const nearStreet=(x,y,extra)=>{
    const i=Math.floor(x/cell),j=Math.floor(y/cell);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const [u,v,h] of near.get((i+a)+','+(j+b))||[])
      if((u-x)**2+(v-y)**2<(h+extra)**2)return true;
    return false;
  };
  const masks=[...community.landscape.map(l=>l.outline),social.plan.site,...community.water.map(w=>w.outline)]
    .map(ring=>({ring,box:surroundingsBox([ring])}));
  const inMask=([x,y])=>masks.some(({ring,box:[l,t,r,b]})=>x>=l&&x<=r&&y>=t&&y<=b&&inside([x,y],ring));
  const homes=[...community.massing,...contextBuildings.map(b=>b.outline),...neighborHomes.map(h=>h.lot.outline)]
    .map(ring=>surroundingsBox([ring]));
  const [west,north,east,south]=community.extent;
  const modeled=([x,y])=>x>west&&x<east&&y>north&&y<south;

  const areas=[];
  for(const kind of surroundingsLayers)for(const rings of S.areas[kind]||[]){
    const shapes=rings.map(surroundingsRing),box=surroundingsBox(shapes);
    // Today's earthworks and fields inside the model would contradict its planned neighborhood.
    if(['construction','farm'].includes(kind)&&box[0]<east&&box[2]>west&&box[1]<south&&box[3]>north)continue;
    // The commercial strip north of the neighborhood is painted lawn here, under its own paving (summit-strip.js).
    const lawn=kind==='commercial'&&stripContains([(box[0]+box[2])/2,(box[1]+box[3])/2]);
    areas.push({kind:lawn?'lawn':kind,rings:shapes,box,
      tone:surroundingsHash(shapes[0][0][0],shapes[0][0][1])});
  }
  const roads=[];
  for(const [kind,...flat] of S.roads){
    const points=surroundingsRing(flat),w=surroundingsRoadWidth[kind]||12;
    let run=[],mine=false;
    const finish=()=>{if(run.length>1)roads.push({kind,w,path:run,box:surroundingsBox([run]),strip:mine});run=[]};
    points.forEach((p,i)=>{
      const q=i?points[i-1]:p,n=i?Math.max(1,Math.ceil(dist(q,p)/30)):1;
      for(let k=i?1:0;k<=n;k++){
        const s=i?[q[0]+(p[0]-q[0])*k/n,q[1]+(p[1]-q[1])*k/n]:p;
        if(modeled(s)&&(nearStreet(s[0],s[1],45)||inMask(s))){finish();continue}
        // Runs stay wholly inside or outside the strip, which draws its own roads.
        const here=stripContains(s);
        if(run.length&&here!==mine){const last=run.at(-1);finish();run=[last]}
        if(run.length<=1)mine=here;
        run.push(s);
      }
    });
    finish();
  }
  const lineSet=list=>list.map(([w,...flat])=>({w,path:surroundingsRing(flat)}));
  const streams=lineSet(S.streams),rails=S.rails.map(flat=>({w:10,path:surroundingsRing(flat)}));
  for(const l of [...streams,...rails])l.box=surroundingsBox([l.path]);
  const buildings=[];
  for(const [height,...flat] of S.buildings){
    const ring=surroundingsRing(flat),box=surroundingsBox([ring]),center=[(box[0]+box[2])/2,(box[1]+box[3])/2];
    if(modeled(center)){
      if(inMask(center)||nearStreet(center[0],center[1],8))continue;
      if(homes.some(m=>m[0]-30<box[2]&&m[2]+30>box[0]&&m[1]-30<box[3]&&m[3]+30>box[1]))continue;
    }
    buildings.push({ring,box,center,height,area:Math.abs(surroundingsArea(ring))});
  }
  // Buildings of the commercial strip are drawn by summit-strip.js, from the same footprints.
  const claimed=[...stripClaims(buildings)];
  for(const [b] of claimed)buildings.splice(buildings.indexOf(b),1);
  // Ground heights in feet above sea level, sampled every `step` feet.
  const {origin,step,n,feet}=S.terrain;
  const sea=(x,y)=>{
    const u=Math.max(0,Math.min(n-1.001,(x-origin[0])/step)),v=Math.max(0,Math.min(n-1.001,(y-origin[1])/step));
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*n+i;
    return (feet[k]*(1-a)+feet[k+1]*a)*(1-b)+(feet[k+n]*(1-a)+feet[k+n+1]*a)*b;
  };
  const lakes=areas.filter(a=>a.kind==='water');
  // Name each larger lake near the middle of its widest open water.
  const labels=S.labels.filter(([,x,y])=>Math.hypot(x-S.center[0],y-S.center[1])<17000).map(([name,x,y])=>{
    const lake=lakes.filter(a=>a.box[0]<=x&&a.box[2]>=x&&a.box[1]<=y&&a.box[3]>=y)
      .sort((a,b)=>(b.box[2]-b.box[0])*(b.box[3]-b.box[1])-(a.box[2]-a.box[0])*(a.box[3]-a.box[1]))[0];
    let best=[x,y],room=-1;
    if(lake){
      const [l,t,r,b]=lake.box,edges=lake.rings.flatMap(ring=>ring);
      for(let i=1;i<24;i++)for(let j=1;j<24;j++){
        const p=[l+(r-l)*i/24,t+(b-t)*j/24];
        if(!lake.rings.some(ring=>inside(p,ring)))continue;
        let d=Infinity;for(const q of edges)d=Math.min(d,(q[0]-p[0])**2+(q[1]-p[1])**2);
        if(d>room){room=d;best=p}
      }
    }
    return {name,point:best};
  });
  // True where the model itself has a street, building, yard or water: nothing of the surroundings goes there.
  const homeBoxes=[...homes,...neighborhoodCatalog.detached.map(h=>surroundingsBox([h.outline])),...neighborhoodCatalog.attached.map(h=>surroundingsBox([h.outline]))];
  const modelHas=(x,y,m)=>nearStreet(x,y,m)||inMask([x,y])||homeBoxes.some(h=>x>h[0]-m&&x<h[2]+m&&y>h[1]-m&&y<h[3]+m);
  surroundingsModel={...S,areas,roads,streams,rails,buildings,claimed,masks,lakes,labels,sea,inMask,nearStreet,modeled,modelHas};
  return surroundingsModel;
}

// World-anchored patches of drier and greener grass, so open ground is not one flat color.
function paintGroundMottle(g,[l,t,r,b],ftPerPx){
  const cell=560,tones=['#a19d6b','#7c9160','#a8a274','#869960','#97935f','#7e8b5a'];
  for(let i=Math.floor((l-420)/cell);i<=Math.floor((r+420)/cell);i++)for(let j=Math.floor((t-420)/cell);j<=Math.floor((b+420)/cell);j++){
    for(let k=0;k<2;k++){
      const h=surroundingsHash(i*7+k,j*13-k);
      const x=(i+surroundingsHash(i,j+k*31))*cell,y=(j+surroundingsHash(j-k*17,i))*cell;
      const rx=150+h*270,ry=rx*(.45+surroundingsHash(i+k,j-3)*.5);
      g.globalAlpha=.17;g.fillStyle=tones[Math.floor(h*tones.length)];
      g.beginPath();g.ellipse(x,y,rx,ry,h*6.28,0,7);g.fill();
    }
  }
  g.globalAlpha=1;
}

function tracePath(g,path,close){
  path.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  if(close)g.closePath();
}

// Repeating grain tiles: tree crowns in woods, tussocks in wetland and meadow, lawn
// trees in yards and parks, crop rows in fields. Each tile spans `feet` of ground.
const surroundingsGrainTiles={};
function surroundingsGrain(g,kind,tone){
  const spec={wood:[22,['#3a4f2b','#61763f','#2f4326','#71834a'],.9],wetland:[30,['#6e6553','#857d5a','#5f6b45','#7a6a66'],.55],
    meadow:[34,['#b4a875','#8e9561','#a99a66'],.4],residential:[48,['#55703f','#4a6337','#6b8048'],.45],
    golf:[60,['#4f6a39','#5a7440'],.25],park:[54,['#55703f','#6b8048'],.3]}[kind];
  const name=kind==='farm'?'farm'+(tone>.5?1:0):kind;
  if(!spec&&kind!=='farm')return null;
  const feet=kind==='farm'?72:360;
  let tile=surroundingsGrainTiles[name];
  if(!tile){
    const px=256,c=document.createElement('canvas');c.width=c.height=px;
    const h=c.getContext('2d');h.scale(px/feet,px/feet);
    if(kind==='farm'){
      h.fillStyle=tone>.5?'#6f6a4426':'#f4e8c02b';
      for(let y=0;y<feet;y+=18)h.fillRect(0,y,feet,7);
    }else{
      const [spacing,colors,alpha]=spec,count=Math.round(feet*feet/(spacing*spacing));
      h.globalAlpha=alpha;
      for(let i=0;i<count;i++){
        const x=surroundingsHash(i,11)*feet,y=surroundingsHash(29,i)*feet,r=spacing*.36*(.6+.6*surroundingsHash(i,3));
        h.fillStyle=colors[i%colors.length];
        // Repeat across the tile edges so the pattern joins without seams.
        for(const dx of [-feet,0,feet])for(const dy of [-feet,0,feet]){h.beginPath();h.arc(x+dx,y+dy,r,0,7);h.fill()}
      }
    }
    tile=surroundingsGrainTiles[name]=c;
  }
  const pattern=g.createPattern(tile,'repeat');
  pattern.setTransform(new DOMMatrix().rotate(kind==='farm'?tone*180:0).scale(feet/256));
  return pattern;
}
// Paint the surroundings into a canvas already transformed to world feet.
// region is [left,top,right,bottom]; ftPerPx sets how much grain is worth drawing.
// With mask, the model's own grounds are left in the neighborhood's base color.
function paintSurroundings(g,region,ftPerPx,{mask=false,mottle=true}={}){
  const D=surroundings();
  if(!D)return false;
  const [l,t,r,b]=region,hit=box=>box[0]<=r&&box[2]>=l&&box[1]<=b&&box[3]>=t;
  g.save();g.lineJoin=g.lineCap='round';
  g.fillStyle=surroundingsPalette.base;g.fillRect(l,t,r-l,b-t);
  if(mottle)paintGroundMottle(g,region,ftPerPx);
  for(const a of D.areas){
    if(!hit(a.box))continue;
    g.beginPath();for(const ring of a.rings)tracePath(g,ring,true);
    const color=a.kind==='farm'?surroundingsPalette.farm[Math.floor(a.tone*surroundingsPalette.farm.length)]:surroundingsPalette[a.kind];
    g.fillStyle=color;g.fill('evenodd');
    if(a.kind==='water'){
      g.strokeStyle='#6d9a86';g.globalAlpha=.55;g.lineWidth=Math.max(9,ftPerPx*1.4);g.stroke();g.globalAlpha=1;
      continue;
    }
    // Grain from small repeating tiles anchored to the ground: one fill per area.
    const grain=surroundingsGrain(g,a.kind,a.tone);
    if(grain){g.fillStyle=grain;g.fill('evenodd')}
  }  for(const {w,path,box} of D.streams){if(!hit(box))continue;g.beginPath();tracePath(g,path);g.strokeStyle='#4b7680';g.lineWidth=Math.max(w,ftPerPx*1.2);g.stroke()}
  for(const {path,box} of D.rails){if(!hit(box))continue;g.beginPath();tracePath(g,path);g.strokeStyle='#857a69';g.lineWidth=16;g.stroke();g.strokeStyle='#5d564d';g.lineWidth=7;g.stroke()}
  // Minor roads first so highways draw over their ramps and crossings.
  const minimum=ftPerPx*1.15;
  for(const pass of [0,1])for(const road of D.roads){
    if(!hit(road.box)||road.strip)continue;
    const trail=['cycleway','path','footway'].includes(road.kind);
    if(trail&&ftPerPx>8)continue;
    g.beginPath();tracePath(g,road.path);
    if(pass===0){
      if(trail)continue;
      g.strokeStyle=road.w>=50?'#b7b09d':'#a9a594';g.lineWidth=Math.max(road.w+8,minimum+2);g.stroke();
    }else{
      g.strokeStyle=trail?'#cbbf9f':road.w>=50?'#606260':road.w>=34?'#656764':'#6d6f6b';
      g.lineWidth=Math.max(road.w,trail?ftPerPx*.7:minimum);g.stroke();
    }
  }
  paintStrip(g,region,ftPerPx,D);
  // Soft footprints under the buildings ground them at a distance.
  g.fillStyle='#4d524a';g.globalAlpha=.55;
  for(const {ring,box} of D.buildings){if(!hit(box))continue;g.beginPath();tracePath(g,ring.map(([x,y])=>[x+4,y+5]),true);g.fill()}
  g.globalAlpha=1;
  if(mask){
    g.fillStyle=surroundingsPalette.base;
    for(const {ring,box} of D.masks.slice(0,community.landscape.length+1)){if(!hit(box))continue;g.beginPath();tracePath(g,ring,true);g.fill()}
  }
  g.restore();
  return true;
}

// Ground height for the backdrop: the model's own terrain at the edge of its tiles,
// easing into the mapped terrain over the first 1,600 feet beyond them.
function surroundingsHeight(x,y,terrain,[X0,Y0,X1,Y1]){
  const D=surroundings(),cx=Math.max(X0,Math.min(X1,x)),cy=Math.max(Y0,Math.min(Y1,y));
  const d=Math.hypot(x-cx,y-cy);
  if(!d||!D)return terrain(cx,cy);
  const t=Math.min(1,d/1600),w=t*t*(3-2*t);
  return terrain(cx,cy)*(1-w)+(D.sea(x,y)-gradeDatum)*w;
}

// Fade toward the haze near the edge of the backdrop, so it never ends in a hard line.
function horizonFade(T,material,center,half){
  const previous=material.onBeforeCompile;
  material.onBeforeCompile=(s,r)=>{
    previous?.call(material,s,r);
    s.uniforms.fadeCenter={value:new T.Vector2(...center)};s.uniforms.fadeHalf={value:half};
    s.vertexShader='varying vec3 farWorld;\n'+s.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
      #ifdef USE_INSTANCING
      farWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
      farWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif`);
    s.fragmentShader='uniform vec2 fadeCenter; uniform float fadeHalf; varying vec3 farWorld;\n'+s.fragmentShader.replace('#include <fog_fragment>',
      `#include <fog_fragment>
      #ifdef USE_FOG
      float rim=max(abs(farWorld.x-fadeCenter.x),abs(farWorld.z-fadeCenter.y))/fadeHalf;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(.6,.96,rim));
      #endif`);
  };
  material.customProgramCacheKey=()=>'horizon-fade'+(material.userData.grain?'-grain':'');
  return material;
}

// Painted ground canvases and tree spots depend only on the data and the detail
// setting, so they are made once and reused by every rebuild.
function surroundingsArtwork(high,inner,light=false){
  const key=[high,light,...inner].join('/');
  if(surroundingsArt[key])return surroundingsArt[key];
  const D=surroundings(),[X0,Y0,X1,Y1]=inner,pad=6400;
  const paint=(region,size)=>{
    const [l,t,r,b]=region,w=r-l,h=b-t,sx=Math.round(size*Math.min(1,w/h)),sy=Math.round(size*Math.min(1,h/w));
    const canvas=document.createElement('canvas');canvas.width=sx;canvas.height=sy;
    const g=canvas.getContext('2d');g.fillStyle=surroundingsPalette.base;g.fillRect(0,0,sx,sy);
    g.setTransform(sx/w,0,0,sy/h,-l*sx/w,-t*sy/h);
    paintSurroundings(g,region,w/sx);
    return {canvas,region};
  };
  const near=paint([X0-pad,Y0-pad,X1+pad,Y1+pad],high?4096:light?1024:2048);
  const far=paint([D.center[0]-D.half,D.center[1]-D.half,D.center[0]+D.half,D.center[1]+D.half],high?4096:light?1024:2048);
  // Tree spots: dense in mapped woods, scattered in yards, parks and field edges.
  const [l,t,r,b]=near.region,size=512,density=document.createElement('canvas');
  density.width=density.height=size;
  const g=density.getContext('2d',{willReadFrequently:true});
  g.fillStyle='#0c0c0c';g.fillRect(0,0,size,size);g.setTransform(size/(r-l),0,0,size/(b-t),-l*size/(r-l),-t*size/(b-t));
  const weight={wood:255,wetland:40,residential:46,park:34,golf:26,meadow:16,farm:0,commercial:6,lawn:0,construction:0,parking:0,water:0,fairway:0,green:0,bunker:0};
  for(const a of D.areas){
    const v=weight[a.kind];
    g.beginPath();for(const ring of a.rings)tracePath(g,ring,true);
    g.fillStyle='rgb('+v+','+v+','+v+')';g.fill('evenodd');
  }
  g.strokeStyle='#000';
  for(const road of D.roads){g.beginPath();tracePath(g,road.path);g.lineWidth=road.w+24;g.stroke()}
  g.fillStyle='#000';
  for(const {ring} of D.buildings){g.beginPath();tracePath(g,ring,true);g.fill()}
  const pixels=g.getImageData(0,0,size,size).data;
  const [west,north,east,south]=community.extent;
  const spots=[],limit=high?12000:light?2500:5000;
  // Farther out, fewer and larger trees: [spacing, from, to (feet beyond the tiles), scale].
  for(const [spacing,from,to,grow] of [[38,0,2600,1],[64,2600,6200,1.2],[110,6200,9600,1.45]]){
    for(let x=l;x<r;x+=spacing)for(let y=t;y<b;y+=spacing){
      const out=Math.hypot(x-Math.max(X0,Math.min(X1,x)),y-Math.max(Y0,Math.min(Y1,y)));
      if(out<from||out>=to)continue;
      const px=x+spacing*surroundingsHash(x,y),py=y+spacing*surroundingsHash(y+3,x);
      if(px>west-80&&px<east+80&&py>north-80&&py<south+80)continue;
      const i=Math.floor((px-l)/(r-l)*size),j=Math.floor((py-t)/(b-t)*size);
      if(i<0||j<0||i>=size||j>=size)continue;
      if(surroundingsHash(px*3,py*5)*255>=pixels[(j*size+i)*4])continue;
      if(D.inMask([px,py]))continue;
      spots.push([px,py,grow,surroundingsHash(px,py*7),out]);
    }
  }
  // Keep the nearest when there are more spots than the budget.
  if(spots.length>limit){
    const c=[(X0+X1)/2,(Y0+Y1)/2];
    spots.sort((p,q)=>Math.hypot(p[0]-c[0],p[1]-c[1])-Math.hypot(q[0]-c[0],q[1]-c[1]));
    spots.length=limit;
  }
  return surroundingsArt[key]={near,far,spots};
}

// Trees in the margin of the detailed ground, drawn like the model's own trees
// ([x, y, width, height, style]), since they are seen up close.
function surroundingsCardTrees(high,inner,light=false){
  if(!surroundings())return [];
  return [...surroundingsArtwork(high,inner,light).spots.filter(s=>s[4]===0).map(([x,y,,r])=>{
    const fir=r<.2,w=fir?16+r*40:22+r*20;
    return [x,y,w,w*(fir?1.6:1.15)+r*8,fir?'spruce':'deciduous'];
  }),...stripTrees(high,light),...parkwayTrees()];
}

// Ground, lakes, buildings and trees around the neighborhood, as one group. It depends
// only on the detail setting, the tile edge and the terrain, so rebuilds for other
// changes (layers, the yard, textures arriving) keep the same group.
let surroundingsBuilt=null;
function surroundingsGroup(T,{terrain,high,light,inner,anisotropy}){
  const D=surroundings();
  if(!D)return null;
  const lawn=materialImages.turf?.naturalWidth?materialImages.turf:null;
  const key=[high,light,...inner,terrain.name,elevationMode,!!lawn].join('/');
  if(surroundingsBuilt?.key===key)return surroundingsBuilt;
  if(surroundingsBuilt){
    surroundingsBuilt.group.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});
    for(const texture of surroundingsBuilt.textures)texture.dispose();
  }
  const art=surroundingsArtwork(high,inner,light),[X0,Y0,X1,Y1]=inner,pad=6400;
  const group=new T.Group(),textures=[];
  const height=(x,y)=>x>=X0&&x<=X1&&y>=Y0&&y<=Y1?terrain(x,y):surroundingsHeight(x,y,terrain,inner);
  const [cx,cy]=D.center,half=D.half;
  // Fine near the neighborhood, coarse toward the horizon.
  const axis=(lo,hi,c)=>{
    const values=new Set([c-half,c+half]);
    for(let v=lo-pad;v<=hi+pad;v+=320)values.add(v);
    for(let v=lo-pad;v>c-half;v-=1280)values.add(v);
    for(let v=hi+pad;v<c+half;v+=1280)values.add(v);
    return [...values].sort((a,b)=>a-b);
  };
  const xs=axis(X0,X1,cx),ys=axis(Y0,Y1,cy);
  const pieces={near:{pos:[],uv:[],index:[],map:new Map(),art:art.near},far:{pos:[],uv:[],index:[],map:new Map(),art:art.far}};
  const vertex=(piece,i,j)=>{
    const key=i*4096+j;
    if(piece.map.has(key))return piece.map.get(key);
    const x=xs[i],y=ys[j],inside=x>X0&&x<X1&&y>Y0&&y<Y1;
    // Just under the detailed tiles at their edge, to close any seam.
    const z=inside?terrain(x,y)-4:height(x,y),[l,t,r,b]=piece.art.region;
    piece.pos.push(x,z,y);piece.uv.push((x-l)/(r-l),(y-t)/(b-t));
    piece.map.set(key,piece.pos.length/3-1);
    return piece.pos.length/3-1;
  };
  for(let i=0;i+1<xs.length;i++)for(let j=0;j+1<ys.length;j++){
    const x=xs[i],y=ys[j],x2=xs[i+1],y2=ys[j+1];
    const within=x>=X0&&x2<=X1&&y>=Y0&&y2<=Y1;
    if(within&&!(x===X0||x2===X1||y===Y0||y2===Y1))continue;
    const mx=(x+x2)/2,my=(y+y2)/2;
    const piece=mx>X0-pad&&mx<X1+pad&&my>Y0-pad&&my<Y1+pad?pieces.near:pieces.far;
    const a=vertex(piece,i,j),b=vertex(piece,i+1,j),c=vertex(piece,i+1,j+1),d=vertex(piece,i,j+1);
    piece.index.push(a,d,c,a,c,b);
  }
  for(const [name,piece] of Object.entries(pieces)){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(piece.pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(piece.uv,2));
    geo.setIndex(piece.index);geo.computeVertexNormals();
    const map=new T.CanvasTexture(piece.art.canvas);map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=anisotropy;
    textures.push(map);
    const material=new T.MeshStandardMaterial({map,roughness:1});
    if(lawn){
      // The same grass shading as the detailed ground tiles, so the two meet without a seam.
      const grain=new T.Texture(lawn);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.colorSpace=T.SRGBColorSpace;grain.needsUpdate=true;
      textures.push(grain);material.userData.grain=true;
      material.onBeforeCompile=s=>{
        s.uniforms.grain={value:grain};
        s.vertexShader='varying vec2 landUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlandUV=position.xz;');
        s.fragmentShader='uniform sampler2D grain; varying vec2 landUV;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nvec3 grainColor=texture2D(grain,landUV/8.).rgb; float grass=smoothstep(.003,.047,diffuseColor.g-diffuseColor.r); diffuseColor.rgb*=mix(vec3(.96)+grainColor*.14,vec3(.74, .90,.64)+grainColor*.87,grass);');
      };
    }
    const mesh=new T.Mesh(geo,horizonFade(T,material,D.center,half));
    mesh.receiveShadow=name==='near';mesh.name='surroundings-'+name;group.add(mesh);
  }
  // Beyond the mapped square, haze out to the true horizon, so the land never ends in an edge.
  {
    const rim=[];
    for(let i=0;i<=40;i++){const s=-half+2*half*i/40;rim.push(D.sea(cx+s,cy-half),D.sea(cx+s,cy+half),D.sea(cx-half,cy+s),D.sea(cx+half,cy+s))}
    const level=rim.reduce((a,b)=>a+b,0)/rim.length-gradeDatum,inset=half*.97,far=half*12;
    const pos=[],square=r=>[[cx-r,cy-r],[cx+r,cy-r],[cx+r,cy+r],[cx-r,cy+r]];
    const a=square(inset),b=square(far);
    for(let i=0;i<4;i++){
      const [p,q,s,t]=[a[i],a[(i+1)%4],b[(i+1)%4],b[i]];
      for(const v of [p,s,q,p,t,s])pos.push(v[0],level-6,v[1]);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    const haze=new T.MeshBasicMaterial({color:'#c9dce0',fog:false,side:T.DoubleSide});
    const apron=new T.Mesh(geo,haze);apron.name='surroundings-haze';
    apron.onBeforeRender=(renderer,scene)=>{if(scene.fog)haze.color.copy(scene.fog.color)};
    group.add(apron);
  }
  // Open water catches the sun.
  const water=horizonFade(T,new T.MeshStandardMaterial({color:'#4c7884',roughness:.16,metalness:.05,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),D.center,half);
  const lakeGeometry=[];
  for(const lake of D.lakes){
    const [l,t,r,b]=lake.box;
    if((r-l)*(b-t)<160000||(l<X1+200&&r>X0-200&&t<Y1+200&&b>Y0-200))continue;
    const rings=[...lake.rings].sort((p,q)=>Math.abs(surroundingsArea(q))-Math.abs(surroundingsArea(p)));
    const outer=rings[0],holes=rings.slice(1).filter(ring=>inside(ring[0],outer));
    const samples=[];
    for(let i=1;i<8;i++)for(let j=1;j<8;j++){const p=[l+(r-l)*i/8,t+(b-t)*j/8];if(inside(p,outer))samples.push(height(...p))}
    if(!samples.length)continue;
    samples.sort((p,q)=>p-q);
    const level=samples[Math.floor(samples.length/2)]+1.2;
    const contour=outer.map(([x,y])=>new T.Vector2(x,y)),gaps=holes.map(ring=>ring.map(([x,y])=>new T.Vector2(x,y)));
    const all=[...contour,...gaps.flat()];
    for(const tri of T.ShapeUtils.triangulateShape(contour,gaps))for(const k of tri)lakeGeometry.push(all[k].x,level,all[k].y);
  }
  if(lakeGeometry.length){
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(lakeGeometry,3));geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,water);mesh.name='surroundings-lakes';group.add(mesh);
  }
  group.add(...surroundingsBuildings(T,D,height,inner,high));
  group.add(...stripMeshes(T,height,{high,light}));
  group.add(...surroundingsTrees(T,art.spots.filter(s=>s[4]>0),height,D.center,half));
  // The ground exactly as this mesh draws it (its two triangles per cell), so things placed on the backdrop,
  // like the regional traffic, neither float above nor sink into a coarse cell.
  const cellOf=(axis,v)=>{let lo=0,hi=axis.length-1;if(v<=axis[0])return 0;if(v>=axis[hi])return hi-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(axis[m]<=v)lo=m;else hi=m;}return lo;};
  const surface=(x,y)=>{
    if(x>X0&&x<X1&&y>Y0&&y<Y1)return terrain(x,y);
    const i=cellOf(xs,x),j=cellOf(ys,y),x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1];
    const u=Math.min(1,Math.max(0,(x-x0)/(x1-x0))),v=Math.min(1,Math.max(0,(y-y0)/(y1-y0)));
    const corner=(a,b)=>{const px=a?x1:x0,py=b?y1:y0;return px>X0&&px<X1&&py>Y0&&py<Y1?terrain(px,py)-4:height(px,py);};
    const za=corner(0,0),zc=corner(1,1);
    if(v>u){const zd=corner(0,1);return za+(zc-zd)*u+(zd-za)*v;}
    const zb=corner(1,0);return za+(zb-za)*u+(zc-zb)*v;
  };
  return surroundingsBuilt={key,group,textures,surface};
}

// Apartment and townhome blocks: long and narrow, so a gable along the long side, not a flat slab.
function lowRise(b){
  const [l,t,r,bt]=b.box,w=Math.min(r-l,bt-t),len=Math.max(r-l,bt-t);
  return w<=66&&len/w<5.5;
}
// Footprints are mapped; heights and roofs are illustrative. Small footprints get a
// gabled roof along their long side, larger ones a flat roof.
function surroundingsBuildings(T,D,height,inner,high){
  const chunks=new Map(),walls=['#e6e4dc','#d8d1c0','#bcc0c1','#8c979f','#56718c','#c3b29a','#9aa690','#a8836d','#6a6e73','#e2ddd0'];
  const roofs=['#56585d','#66615a','#43464b','#76706a','#6e5a4e'],flatRoofs=['#b6b5ad','#a3a49f','#c2c0b6'];
  const reach=high?16000:11000,[X0,Y0,X1,Y1]=inner,mid=[(X0+X1)/2,(Y0+Y1)/2];
  for(const b of D.buildings){
    if(Math.hypot(b.center[0]-mid[0],b.center[1]-mid[1])>reach)continue;
    const key=Math.floor(b.center[0]/2400)+','+Math.floor(b.center[1]/2400);
    if(!chunks.has(key))chunks.set(key,{pos:[],rgb:[]});
    const out=chunks.get(key),tone=surroundingsHash(b.center[0],b.center[1]);
    const color=c=>new T.Color(c);
    const quad=(points,c)=>{for(const k of [0,1,2,0,2,3]){out.pos.push(...points[k]);out.rgb.push(c.r,c.g,c.b)}};
    const tri=(points,c)=>{for(const p of points){out.pos.push(...p);out.rgb.push(c.r,c.g,c.b)}};
    const base=Math.min(...b.ring.map(p=>height(...p)))-.6;
    const area=b.area;
    if(!b.height&&b.ring.length<=12&&(area<4200&&b.ring.length<=8||area>=4200&&area<9500&&lowRise(b))){
      // Oriented rectangle with a gable along the long side.
      let best=null;
      for(let i=0;i<b.ring.length;i++){
        const p=b.ring[i],q=b.ring[(i+1)%b.ring.length],len=dist(p,q);if(len<1)continue;
        const u=[(q[0]-p[0])/len,(q[1]-p[1])/len],v=[-u[1],u[0]];
        const su=b.ring.map(([x,y])=>x*u[0]+y*u[1]),sv=b.ring.map(([x,y])=>x*v[0]+y*v[1]);
        const fit={u,v,a:Math.min(...su),b:Math.max(...su),c:Math.min(...sv),d:Math.max(...sv)};
        fit.area=(fit.b-fit.a)*(fit.d-fit.c);
        if(!best||fit.area<best.area)best=fit;
      }
      if(!best)continue;
      let {u,v,a,b:bb,c,d}=best;
      if(bb-a<d-c){[u,v]=[v,u];[a,bb,c,d]=[c,d,a,bb]}
      const at=(s,t,z)=>[u[0]*s+v[0]*t,base+z,u[1]*s+v[1]*t];
      const eave=area>4200?19:area>2300?14:10,ridge=eave+Math.min(d-c,60)*.36,mt=(c+d)/2;
      const wall=color(walls[Math.floor(tone*walls.length)]),roof=color(roofs[Math.floor(tone*7)%roofs.length]);
      quad([at(a,c,0),at(bb,c,0),at(bb,c,eave),at(a,c,eave)],wall);
      quad([at(bb,d,0),at(a,d,0),at(a,d,eave),at(bb,d,eave)],wall);
      for(const [s,flip] of [[a,false],[bb,true]]){
        const w=[at(s,c,0),at(s,d,0),at(s,d,eave),at(s,c,eave)];
        quad(flip?w:[w[1],w[0],w[3],w[2]],wall);
        tri(flip?[at(s,c,eave),at(s,d,eave),at(s,mt,ridge)]:[at(s,d,eave),at(s,c,eave),at(s,mt,ridge)],wall);
      }
      const o=1.5;
      quad([at(a-o,c-o,eave-.5),at(bb+o,c-o,eave-.5),at(bb+o,mt,ridge),at(a-o,mt,ridge)],roof);
      quad([at(bb+o,d+o,eave-.5),at(a-o,d+o,eave-.5),at(a-o,mt,ridge),at(bb+o,mt,ridge)],roof);
      continue;
    }
    const tall=b.height||(area<9000?24:area<30000?28:area<90000?32:38)+Math.round(tone*4);
    const wall=color(area>30000?['#d6d3ca','#b9bcbc','#d8d0bd'][Math.floor(tone*3)]:walls[Math.floor(tone*walls.length)]);
    const roof=color(area>9000?flatRoofs[Math.floor(tone*3)]:roofs[Math.floor(tone*5)]);
    const ring=surroundingsArea(b.ring)>0?b.ring:[...b.ring].reverse();
    for(let i=0;i<ring.length;i++){
      const [x,y]=ring[i],[x2,y2]=ring[(i+1)%ring.length];
      quad([[x2,base,y2],[x,base,y],[x,base+tall,y],[x2,base+tall,y2]],wall);
    }
    const contour=ring.map(([x,y])=>new T.Vector2(x,y));
    for(const t of T.ShapeUtils.triangulateShape(contour,[]))tri([t[0],t[2],t[1]].map(k=>[contour[k].x,base+tall,contour[k].y]),roof);
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide});
  return [...chunks.values()].map(({pos,rgb})=>{
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,material);mesh.castShadow=mesh.receiveShadow=true;mesh.name='surroundings-buildings';
    return mesh;
  });
}

// Simple trees: a rounded crown or a cone on a short trunk, tinted per tree.
function surroundingsTrees(T,spots,height,center,half){
  // Crowns are shaded as if round (normals point out from the crown's middle) and darken
  // toward the bottom, so few faces still read as foliage rather than facets.
  const shape=(crown,middle,lean)=>{
    const trunk=new T.CylinderGeometry(.05,.07,.34,4,1,true).translate(0,.17,0).toNonIndexed();
    trunk.computeVertexNormals();
    const top=crown.toNonIndexed(),tp=top.attributes.position.array;
    const pos=[...trunk.attributes.position.array,...tp],normal=[...trunk.attributes.normal.array],rgb=[];
    for(let i=0;i<trunk.attributes.position.count;i++)rgb.push(.42,.33,.26);
    for(let i=0;i<tp.length;i+=3){
      const n=new T.Vector3(tp[i],(tp[i+1]-middle)*lean,tp[i+2]).normalize();
      normal.push(n.x,n.y,n.z);
      const shade=.72+.4*Math.min(1,Math.max(0,(tp[i+1]-.2)/.8));
      rgb.push(shade,shade,shade);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    return geo;
  };
  const kinds={
    leafy:{geo:shape(new T.IcosahedronGeometry(.5,0).scale(1,.78,1).translate(0,.6,0),.6,1.3),greens:['#5b7340','#6a7f45','#4f6638','#76884b','#62703e']},
    fir:{geo:shape(new T.ConeGeometry(.42,.86,6,1,true).translate(0,.57,0),.3,.6),greens:['#3f5538','#4a5f3e','#37493a']}
  };
  const material=horizonFade(T,new T.MeshLambertMaterial({vertexColors:true}),center,half);
  const chunks=new Map();
  for(const [x,y,grow,r] of spots){
    const kind=r<.2?'fir':'leafy',key=kind+Math.floor(x/4000)+','+Math.floor(y/4000);
    if(!chunks.has(key))chunks.set(key,{kind,list:[]});
    chunks.get(key).list.push([x,y,grow,r]);
  }
  const m=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3(),p=new T.Vector3(),up=new T.Vector3(0,1,0),c=new T.Color();
  return [...chunks.values()].map(({kind,list})=>{
    const {geo,greens}=kinds[kind],mesh=new T.InstancedMesh(geo,material,list.length);
    list.forEach(([x,y,grow,r],i)=>{
      const w=(kind==='fir'?18+r*40:24+r*22)*grow,h=(kind==='fir'?36+r*60:30+r*26)*grow;
      q.setFromAxisAngle(up,r*40);s.set(w,h,w);p.set(x,height(x,y)-.5,y);
      mesh.setMatrixAt(i,m.compose(p,q,s));
      mesh.setColorAt(i,c.set(greens[Math.floor(r*997)%greens.length]));
    });
    mesh.computeBoundingSphere();mesh.name='surroundings-trees';
    return mesh;
  });
}

// Called by the data script's onload: rebuild the 3D view with the surroundings.
function surroundingsArrived(){if(typeof view3D!=='undefined'&&view3D&&typeof draw==='function')draw()}

// Lake names drawn faintly in the distance.
function drawSurroundingLabels(worldToCamera,toScreen){
  const D=surroundings();
  if(!D||!surroundingsShown()||walkView.active)return;
  ctx.save();ctx.font='italic 600 '+(W<500?10:11)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin='round';
  // Nearer labels first; a label that would overlap one already drawn is left out.
  const placed=[];
  const shown=D.labels.map(({name,point})=>({name,p:worldToCamera([...point,D.sea(...point)-gradeDatum+8])}))
    .filter(l=>l.p[2]>=60).sort((a,b)=>a.p[2]-b.p[2]);
  for(const {name,p} of shown){
    const [x,y]=toScreen(p);
    if(x<30||x>W-30||y<40||y>H-20)continue;
    const half=ctx.measureText(name).width/2+6;
    if(placed.some(b=>Math.abs(b.x-x)<b.half+half&&Math.abs(b.y-y)<16))continue;
    placed.push({x,y,half});
    ctx.globalAlpha=Math.max(.35,Math.min(.92,1.25-p[2]/16000));
    ctx.strokeStyle='#1d3a40b8';ctx.lineWidth=3;ctx.strokeText(name,x,y);
    ctx.fillStyle='#f2f7f4';ctx.fillText(name,x,y);
  }
  ctx.restore();
}
