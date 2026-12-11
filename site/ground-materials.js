/* Ground materials are visual finishes. Survey and plan geometry remain in the map. */
function groundSurface(fill,material){
  if(material==='turf'||material==='lawn')return 'grass';
  if(material==='path')return 'asphalt';
  if(material==='concrete')return 'concrete';
  if(!fill)return null;
  if([streetColor,trailColor,parkingPaint,'#707475','#747873','#879182'].includes(fill))return 'asphalt';
  if([walkColor,crossNeighborhoodColor,'#d9d5bc','#c6c4b9','#bebbb0','#c9c7bd','#deddd5','#e0dfd7',
    '#e5d9bf','#d9d4c7','#cfcbbf','#d3cfc2','#9c998a','#a1a59a',palette.pave].includes(fill))return 'concrete';
  if(/^#[0-9a-f]{6}$/i.test(fill)){
    const [r,g,b]=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16));
    if(g>r+4&&g>b+12)return 'grass';
  }
  return 'other';
}

// Pass the previous mask to repaint it in place, keeping its texture bound to the ground material.
function surfaceCanvasMask(T,active,water,X,Y,span,size,previous=null,readable=true){
  const canvas=previous?.canvas||document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const colors={grass:'#f00',concrete:'#0f0',asphalt:'#00f',paint:'#fff',other:'#000'};
  ctx.fillStyle=colors.grass;
  ctx.fillRect(0,0,size,size);
  ctx.scale(size/span,size/span);ctx.translate(-X,-Y);
  function fill(rings,color){
    ctx.beginPath();
    for(const ring of rings){
      ring.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();
    }
    ctx.fillStyle=color;ctx.fill('evenodd');
  }
  for(const {rings,surface} of active)if(surface)fill(rings,colors[surface]);
  for(const {outline} of water)fill([outline],colors.other);
  // Reading pixels back is only needed where grass blades are placed.
  const data=readable?ctx.getImageData(0,0,size,size).data:null;
  let texture=previous?.texture;
  if(texture)texture.needsUpdate=true;
  else{
    texture=new T.CanvasTexture(canvas);
    texture.flipY=false;
    texture.anisotropy=4;
  }
  function isGrass(x,y){
    const u=Math.floor((x-X)*size/span),v=Math.floor((y-Y)*size/span);
    if(!data||u<0||v<0||u>=size||v>=size)return false;
    const i=(u+v*size)*4;
    return data[i]>245&&data[i+1]<8&&data[i+2]<8;
  }
  return {texture,isGrass,canvas};
}

function surfaceNoiseAtlas(T){
  const canvas=document.createElement('canvas'),size=256;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(size,size);
  let seed=0x7ae5628b;
  function random(){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    return (seed>>>0)/4294967296;
  }
  for(let i=0;i<pixels.data.length;i+=4){
    const grain=random();
    pixels.data[i]=56+164*random();
    pixels.data[i+1]=grain<.06?36:grain>.91?232:102+71*random();
    pixels.data[i+2]=grain<.22?39:grain>.8?205:79+105*random();
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

function applyGroundMaterials(material,mask,noise,lawn){
  material.customProgramCacheKey=()=>'typed-ground-materials-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.surfaceMask={value:mask};
    shader.uniforms.surfaceNoise={value:noise};
    shader.uniforms.grassPhoto={value:lawn||noise};
    shader.vertexShader='varying vec2 landUV; varying vec2 maskUV;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nlandUV=position.xz; maskUV=uv;');
    shader.fragmentShader=`uniform sampler2D surfaceMask;
uniform sampler2D surfaceNoise;
uniform sampler2D grassPhoto;
varying vec2 landUV;
varying vec2 maskUV;
float landHash(vec2 point){
  vec3 p=fract(vec3(point.xyx)*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float landVariation(vec2 point){
  vec2 cell=floor(point),f=fract(point);
  f=f*f*(3.-2.*f);
  return mix(mix(landHash(cell),landHash(cell+vec2(1.,0.)),f.x),
    mix(landHash(cell+vec2(0.,1.)),landHash(cell+vec2(1.,1.)),f.x),f.y);
}
`+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      vec3 surface=texture2D(surfaceMask,maskUV).rgb;
      vec3 fine=texture2D(surfaceNoise,landUV/1.47).rgb;
      float grassGrain=dot(texture2D(grassPhoto,landUV/6.7).rgb,vec3(.3,.59,.11));
      float patches=landVariation(landUV*.075);
      float tufts=landVariation(landUV*.47);
      float fadeFine=1.-smoothstep(.12,1.65,length(fwidth(landUV)));
      float lawnTone=(patches-.5)*.23+(tufts-.5)*.16+(grassGrain-.37)*.29+(fine.r-.53)*.15*fadeFine;
      vec3 lawnColor=vec3(lawnTone+.075*(tufts-.5),lawnTone,lawnTone-.083*patches);
      float concreteTone=(fine.g-.50)*.24*fadeFine+(patches-.5)*.085+(tufts-.5)*.025;
      float asphaltTone=(fine.b-.51)*.48*fadeFine+(tufts-.5)*.09;
      diffuseColor.rgb*=1.+surface.r*lawnColor+surface.g*concreteTone+surface.b*asphaltTone;
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.78,surface.g*.65);
      `);
  };
}

function createGrassVerge(T,vergeMasks,terrain,high){
  const radius=48,step=high?.72:1.0,max=high?3900:2300;
  const geom=new T.BufferGeometry();
  const pos=[],colors=[];
  // Cross two clusters of tapered blades. Dark bases blend into the terrain.
  for(let i=0;i<5;i++){
    const angle=i*2.39996,x=Math.cos(angle),z=Math.sin(angle);
    const offset=.055+(i%3)*.052,height=.28+(i%3)*.09;
    pos.push(x*offset-z*.026,0,z*offset+x*.026,x*offset+z*.026,0,z*offset-x*.026,
      x*(offset+.11),height,z*(offset+.11));
    colors.push(.41,.48,.33,.49,.53,.37,.93,.96,.80);
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geom.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float grassDistance=distance(cameraPosition.xz,instanceMatrix[3].xz);
      transformed*=1.-smoothstep(27.,45.,grassDistance);
    `);
  };
  const mesh=new T.InstancedMesh(geom,mat,max);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  mesh.count=0;
  let previous='';
  const transform=new T.Object3D(),color=new T.Color();
  const random=(x,y,offset)=>{
    const n=Math.sin(x*127.1+y*311.7+offset*17.13)*43758.5453;
    return n-Math.floor(n);
  };
  let houseBox=null;
  function underHouse(a,b){
    if(typeof G==='undefined'||!G.house||typeof layers==='undefined'||!layers.house)return false;
    if(!houseBox||houseBox.ring!==G.house){
      const pts=[...G.house,...G.garage],xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
      houseBox={ring:G.house,box:[Math.min(...xs)-.3,Math.min(...ys)-.3,Math.max(...xs)+.3,Math.max(...ys)+.3]};
    }
    const [x0,y0,x1,y1]=houseBox.box;
    if(a<x0||a>x1||b<y0||b>y1)return false;
    return inside([a,b],G.house)||inside([a,b],G.garage);
  }
  function update(x,y,visible){
    mesh.visible=visible&&x>-620&&x<605&&y>-290&&y<1280;
    if(!mesh.visible)return;
    const ix=Math.round(x/9),iy=Math.round(y/9),key=[ix,iy].join('/');
    if(key===previous)return;
    previous=key;
    let count=0;
    const cx=ix*9,cy=iy*9;
    for(let j=Math.floor((cy-radius)/step);j<=(cy+radius)/step&&count<max;j++){
      for(let i=Math.floor((cx-radius)/step);i<=(cx+radius)/step&&count<max;i++){
        const a=(i+random(i,j,1))*step,b=(j+random(i,j,2))*step;
        if(Math.hypot(a-cx,b-cy)>radius)continue;
        const mask=vergeMasks.get([Math.floor(a/640)*640,Math.floor(b/640)*640].join('/'));
        if(!mask||!mask.isGrass(a,b))continue;
        // None under Lot 251's house: its walkable interior floor sits just above the ground.
        if(underHouse(a,b))continue;
        const wild=b<0||a<-75;
        if(random(i,j,3)>(wild?.38:.25))continue;
        const scale=(.34+random(i,j,4)*.81)*(wild?1:.58);
        transform.position.set(a,terrain(a,b)+.006,b);
        transform.scale.setScalar(scale);
        transform.rotation.y=random(i,j,5)*Math.PI*2;
        transform.updateMatrix();
        color.setHSL(.233+random(i,j,6)*.071,.37+random(i,j,7)*.13,.29+random(i,j,8)*.21);
        mesh.setMatrixAt(count,transform.matrix);
        mesh.setColorAt(count,color);
        count++;
      }
    }
    mesh.count=count;
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  // Re-place blades on the next update, after a mask was repainted.
  function refresh(){previous=''}
  return {mesh,update,refresh};
}
