/* Olde Highlander Explorer: ground-detail.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// Illustrative ground finishes for the WebGL view: grass, asphalt, concrete and road paint.
// Plan geometry comes from the marks render3d.js captures; nothing here moves it.

// Weathered colors for the 3D ground. The 2D map and Classic view keep the plan colors.
function groundTone(fill){
  return {
    [streetColor]:'#5c5e5f',[parkingPaint]:'#595c5e',[trailColor]:'#68685f','#747873':'#68685f',
    '#797e78':'#626465','#8f9390':'#77797a',
    [walkColor]:'#c2bfb4',[crossNeighborhoodColor]:'#c4bda6','#d9d5bc':'#bfbaa5','#c6c4b9':'#b3b1a8',
    '#e5ddc9':'#cbc4b3','#d9d4c7':'#c5c0b3',
    [crossingPaint]:'#e8e7de','#f5f2df':'#e8e7de'
  }[fill]||fill;
}
function groundClass(fill,material){
  if(fill===crossingPaint||fill==='#f5f2df')return 'paint';
  if(fill==='#e5ddc9')return 'concrete';
  if(fill==='#797e78'||fill==='#8f9390')return 'asphalt';
  return groundSurface(fill,material);
}

// Seamless grain textures, drawn once. Mid-gray (128) leaves the painted color unchanged.
let groundGrainCanvases;
function groundGrain(){
  if(groundGrainCanvases)return groundGrainCanvases;
  const size=512;
  let seed=0x2f6e2b1;
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
  function sheet(speckle,draw){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const g=canvas.getContext('2d',{willReadFrequently:true}),base=g.createImageData(size,size);
    for(let i=0;i<base.data.length;i+=4){
      const v=128+(random()+random()-1)*speckle;
      base.data[i]=base.data[i+1]=base.data[i+2]=v;base.data[i+3]=255;
    }
    g.putImageData(base,0,0);
    // Draw each mark again across any edge it reaches, so the sheet tiles without seams.
    const wrap=(x,y,reach,mark)=>{
      for(const dx of [-size,0,size])for(const dy of [-size,0,size])
        if(x+dx>-reach&&x+dx<size+reach&&y+dy>-reach&&y+dy<size+reach)mark(x+dx,y+dy);
    };
    draw(g,wrap);
    // Center each channel on mid-gray, so a surface keeps its color at every distance.
    const pixels=g.getImageData(0,0,size,size),d=pixels.data,mean=[0,0,0];
    for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)mean[k]+=d[i+k];
    for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)d[i+k]+=128-mean[k]/(size*size);
    g.putImageData(pixels,0,0);
    return canvas;
  }
  function dot(g,wrap,x,y,rx,ry,turn,style){
    wrap(x,y,Math.max(rx,ry)+1,(u,v)=>{g.fillStyle=style;g.beginPath();g.ellipse(u,v,rx,ry,turn,0,Math.PI*2);g.fill()});
  }
  const grass=sheet(34,(g,wrap)=>{
    for(let i=0;i<260;i++){
      const dark=random()<.55;
      dot(g,wrap,random()*size,random()*size,9+random()*22,7+random()*17,random()*3,dark?'#4a634026':'#c4c68a22');
    }
    const blades=['#3f5c31','#54743a','#6d8d47','#8aa856','#a9bf6c','#c3c487','#b3a272','#35502e','#78984c'];
    g.lineCap='round';
    for(let i=0;i<10500;i++){
      const x=random()*size,y=random()*size,angle=random()*Math.PI*2,length=5+random()*13;
      const dx=Math.cos(angle)*length,dy=Math.sin(angle)*length,bend=(random()-.5)*5;
      const color=blades[Math.floor(random()*blades.length)],width=.9+random()*1.5;
      wrap(x,y,length+5,(u,v)=>{
        g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(u,v);
        g.quadraticCurveTo(u+dx*.5-dy*bend*.05,v+dy*.5+dx*bend*.05,u+dx,v+dy);g.stroke();
      });
    }
    // Clover and broadleaf specks.
    for(let i=0;i<46;i++){
      const x=random()*size,y=random()*size;
      for(let j=0;j<7;j++)dot(g,wrap,x+(random()-.5)*22,y+(random()-.5)*22,2.2+random()*1.8,1.8+random(),random()*3,
        random()<.8?'#5f9a4acc':'#dfe6c4aa');
    }
  });
  const asphalt=sheet(46,(g,wrap)=>{
    const stones=['#c3c1ba','#a9a8a2','#d8d4c8','#94928d','#555654','#47494a','#636361','#a79b8c'];
    for(let i=0;i<6200;i++){
      const r=.8+random()*random()*3.6;
      dot(g,wrap,random()*size,random()*size,r,r*(.55+random()*.45),random()*3,stones[Math.floor(random()*stones.length)]);
    }
  });
  const concrete=sheet(22,(g,wrap)=>{
    for(let i=0;i<190;i++)
      dot(g,wrap,random()*size,random()*size,8+random()*34,6+random()*24,random()*3,random()<.5?'#62605818':'#e6e2d418');
    for(let i=0;i<1900;i++){
      const r=.6+random()*random()*2.2;
      dot(g,wrap,random()*size,random()*size,r,r*.8,random()*3,random()<.65?'#5e5b5370':'#e9e6dc80');
    }
  });
  return groundGrainCanvases={grass,asphalt,concrete};
}

// Shared by every ground tile: grain textures and the sharp patch that follows the camera.
function createGroundFinish(T,{high,light,anisotropy}){
  const span=high?184:170,size=high?1536:light?768:1280,maskSize=high?1024:light?512:768;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  // A canvas kept in memory uploads several times faster than a GPU-backed one, and this one repaints on the move.
  canvas.getContext('2d',{willReadFrequently:true});
  const color=new T.CanvasTexture(canvas);color.flipY=false;color.colorSpace=T.SRGBColorSpace;color.anisotropy=anisotropy;
  const blank=document.createElement('canvas');blank.width=blank.height=1;
  const blankContext=blank.getContext('2d');blankContext.fillStyle='#f00';blankContext.fillRect(0,0,1,1);
  const lawnOnly=new T.CanvasTexture(blank);
  let mask=surfaceCanvasMask(T,[],[],0,0,span,maskSize,null,false);
  const grain={};
  for(const [name,sheet] of Object.entries(groundGrain())){
    const map=grain[name]=new T.CanvasTexture(sheet);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=anisotropy;
  }
  const rect={value:new T.Vector4(0,0,span,0)};
  const uniforms={
    detailRect:rect,detailMap:{value:color},detailMask:{value:mask.texture},
    grassGrain:{value:grain.grass},asphaltGrain:{value:grain.asphalt},concreteGrain:{value:grain.concrete}
  };
  let center=null;
  // Repaint around (x,y) once it has drifted far enough; paint(g,X,Y,span,size) returns the marks drawn.
  function update(x,y,visible,paint){
    if(!visible){rect.value.w=0;return false}
    rect.value.w=1;
    if(center&&Math.hypot(x-center[0],y-center[1])<span*.17)return false;
    center=[x,y];
    // Whole feet keep the repainted texels aligned with the last ones.
    const X=Math.round(x-span/2),Y=Math.round(y-span/2);
    const {active,water}=paint(canvas.getContext('2d'),X,Y,span,size);
    color.needsUpdate=true;
    mask=surfaceCanvasMask(T,active,water,X,Y,span,maskSize,mask,false);
    rect.value.x=X;rect.value.y=Y;
    return true;
  }
  return {span,uniforms,lawnOnly,update,invalidate(){center=null},textures:[color,mask.texture,lawnOnly,...Object.values(grain)]};
}

function applyGroundFinish(material,finish,mask){
  material.customProgramCacheKey=()=>'ground-finish-v1';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,finish.uniforms,{surfaceMask:{value:mask||finish.lawnOnly}});
    shader.vertexShader='varying vec2 landUV; varying vec2 maskUV;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nlandUV=position.xz; maskUV=uv;');
    shader.fragmentShader=`uniform sampler2D surfaceMask,detailMap,detailMask,grassGrain,asphaltGrain,concreteGrain;
uniform vec4 detailRect;
varying vec2 landUV;
varying vec2 maskUV;
float landHash(vec2 point){
  vec3 p=fract(vec3(point.xyx)*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float landNoise(vec2 point){
  vec2 cell=floor(point),f=fract(point);
  f=f*f*(3.-2.*f);
  return mix(mix(landHash(cell),landHash(cell+vec2(1.,0.)),f.x),
    mix(landHash(cell+vec2(0.,1.)),landHash(cell+vec2(1.,1.)),f.x),f.y);
}
`+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec3 surface=texture2D(surfaceMask,maskUV).rgb;
      vec2 near=(landUV-detailRect.xy)/detailRect.z;
      float nearEdge=min(min(near.x,near.y),min(1.-near.x,1.-near.y));
      float nearWeight=smoothstep(0.,.09,nearEdge)*detailRect.w;
      vec3 nearColor=texture2D(detailMap,near).rgb;
      vec3 nearSurface=texture2D(detailMask,near).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,nearColor,nearWeight);
      surface=mix(surface,nearSurface,nearWeight);
      float footprint=length(fwidth(landUV));
      float paintAmount=min(surface.r,min(surface.g,surface.b));
      vec3 kind=clamp(surface-paintAmount,0.,1.);
      // Mapped water and fields share the grass mask, so grass also has to be painted green.
      float green=smoothstep(.004,.032,diffuseColor.g-diffuseColor.r)*smoothstep(.004,.032,diffuseColor.g-diffuseColor.b);
      float grass=kind.r*green,concrete=kind.g,asphalt=kind.b;
      mat2 turn=mat2(.8,.6,-.6,.8);
      float broad=landNoise(landUV*.034),patches=landNoise(turn*landUV*.115),tufts=landNoise(landUV*.55);

      vec3 bladeNear=texture2D(grassGrain,landUV/7.3).rgb*2.;
      vec3 bladeWide=texture2D(grassGrain,turn*landUV/29.).rgb*2.;
      vec3 bladeFar=texture2D(grassGrain,landUV.yx/113.).rgb*2.;
      vec3 turf=mix(vec3(1.),bladeNear,.72)*mix(vec3(1.),bladeWide,.34)*mix(vec3(1.),bladeFar,.3);
      turf*=1.+(broad-.5)*.2+(patches-.5)*.15+(tufts-.5)*.12*(1.-smoothstep(.3,1.6,footprint));
      // Sun-dried and well-watered patches, and faint mowing passes.
      turf*=mix(vec3(1.),vec3(1.12,1.035,.86),smoothstep(.55,.85,landNoise(landUV*.058+17.)));
      float pass=sin(dot(landUV,vec2(.83,.557))*.69);
      turf*=1.+clamp(pass*3.,-1.,1.)*.04*(1.-smoothstep(1.2,4.,footprint));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.7,.84,.55)*turf,grass);

      vec3 stone=texture2D(asphaltGrain,landUV/5.3).rgb*2.;
      float stoneWide=texture2D(asphaltGrain,turn*landUV/23.).g*2.;
      float road=mix(1.,stone.g,.8)*mix(1.,stoneWide,.34)*(1.+(patches-.5)*.2+(broad-.5)*.17);
      // Sealed cracks wander across older stretches of paving.
      float wander=landNoise(landUV*.105+41.)+.3*landNoise(landUV*.47)+.06*landNoise(landUV*2.1);
      float line=abs(wander-.69),soft=fwidth(wander);
      float crack=(1.-smoothstep(.004,.008+soft,line))*smoothstep(.58,.74,landNoise(landUV*.029+9.))
        *(1.-smoothstep(.22,.75,footprint));
      road*=1.-crack*.26;
      diffuseColor.rgb*=mix(vec3(1.),road*mix(vec3(1.),stone/max(stone.g,.01),.5),asphalt);

      float grit=texture2D(concreteGrain,landUV/4.6).g*2.;
      float stain=texture2D(concreteGrain,turn*landUV/19.).g*2.;
      float slab=mix(1.,grit,.66)*mix(1.,stain,.55)*(1.+(patches-.5)*.12+(broad-.5)*.09);
      diffuseColor.rgb*=mix(1.,slab,concrete);

      float worn=smoothstep(.5,.86,landNoise(landUV*1.35)*.55+landNoise(landUV*5.7)*.45);
      float coat=mix(1.,stone.g,.3)*(1.-worn*.34*(1.-smoothstep(.2,1.2,footprint)));
      diffuseColor.rgb*=mix(1.,coat,paintAmount);

      float relief=grass*bladeNear.g*.055+asphalt*(stone.g*.016-crack*.01)+concrete*grit*.007+paintAmount*stone.g*.006;
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.86,asphalt);
      roughnessFactor=mix(roughnessFactor,.83,concrete);
      roughnessFactor=mix(roughnessFactor,.66,paintAmount);
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {
        vec3 acrossX=dFdx(-vViewPosition),acrossY=dFdy(-vViewPosition);
        vec3 r1=cross(acrossY,normal),r2=cross(normal,acrossX);
        float area=dot(acrossX,r1);
        float height=relief*(1.-smoothstep(.08,.5,footprint));
        vec3 slope=sign(area)*(dFdx(height)*r1+dFdy(height)*r2);
        normal=normalize(abs(area)*normal-slope);
      }
      `);
  };
}

// Control joints and edge shading for sidewalks, painted only into the sharp patch.
let sidewalkFinishCache;
function sidewalkFinish(){
  if(sidewalkFinishCache?.revision===neighborRevision)return sidewalkFinishCache;
  const joints=[],borders=[];
  for(const edges of [...neighborhood.sidewalks,...highlanderSidewalks]){
    let run=0,next=5;
    for(const [a,b,c,d] of pavementTiles(edges)){
      const length=dist(mid(a,d),mid(b,c));
      if(length<.001)continue;
      while(next<=run+length){
        const t=(next-run)/length,tail=Math.min(1,t+.095/length);
        const at=(p,q,f)=>p.map((v,i)=>v+(q[i]-v)*f);
        joints.push([at(a,b,t),at(a,b,tail),at(d,c,tail),at(d,c,t)]);
        next+=5;
      }
      run+=length;
    }
    for(const edge of edges)borders.push(edge);
  }
  return sidewalkFinishCache={revision:neighborRevision,joints,borders};
}

// Curb-and-gutter strips under the community streets, and center lines on the two through roads.
let streetFinishCache;
function streetFinish(){
  if(streetFinishCache)return streetFinishCache;
  const gutters=communityTiles(community.roads.map(road=>({...road,width:road.width+2.8})));
  const seams=communityTiles(community.roads.map(road=>({...road,width:road.width+.5})));
  const lines=[];
  const marked=['Pabst Road'];   // the Parkway is divided: parkway.js paints its own lines
  for(const road of community.roads.filter(r=>marked.includes(r.name))){
    const others=community.roads.filter(r=>r.name!==road.name);
    // Stop the paint short of every street that meets this one.
    const clear=p=>others.every(other=>openEdges(other.path).every(([a,b])=>dist(p,projectSeg(p,a,b))>other.width/2+3));
    for(const [a,b] of openEdges(road.path)){
      const length=dist(a,b);
      if(length<.01)continue;
      const along=[(b[0]-a[0])/length,(b[1]-a[1])/length],across=[-along[1],along[0]];
      const count=Math.ceil(length/3);
      for(let i=0;i<count;i++){
        const from=length*i/count,to=length*(i+1)/count;
        const at=(s,o)=>[a[0]+along[0]*s+across[0]*o,a[1]+along[1]*s+across[1]*o];
        if(!clear(at((from+to)/2,0)))continue;
        for(const side of [-.55,.55])lines.push([at(from,side-.22),at(to+.05,side-.22),at(to+.05,side+.22),at(from,side+.22)]);
      }
    }
  }
  return streetFinishCache={gutters,seams,lines};
}
