/* Olde Highlander Explorer: textures.js. Loaded in order by index.html; classic script sharing global scope. */
'use strict';
// Textures are WebP files in /assets/textures/. Each redraws the view once it decodes.
// Bump ?v= in index.html and here together when a texture changes.
let welcomeTextureRefresh;
function refreshForTexture(){
  if(game.screen!=='welcome'){draw();return;}
  clearTimeout(welcomeTextureRefresh);
  welcomeTextureRefresh=setTimeout(()=>{
    if(game.screen==='welcome'&&view3D)draw();
  },95);
}
const materialImages = {};
const materialPatterns = {};
for(const [name,url] of Object.entries({"crown": "assets/textures/crown.webp?v=90", "gold": "assets/textures/gold.webp?v=90", "leaves": "assets/textures/leaves.webp?v=90", "needles": "assets/textures/needles.webp?v=90", "path": "assets/textures/path.webp?v=90", "pine": "assets/textures/pine.webp?v=90", "roof": "assets/textures/roof.webp?v=90", "siding": "assets/textures/siding.webp?v=90", "stone": "assets/textures/stone.webp?v=90", "turf": "assets/textures/turf.webp?v=90", "wood": "assets/textures/wood.webp?v=90"})){
  const img=new Image();
  materialImages[name]=img;
  img.onload=()=>{if(view3D)refreshForTexture()};
  img.src=url;
}

const surfaces3D={
  turf:{u:5,v:5,opacity:.48},
  lawn:{u:36,v:36,opacity:.49},
  path:{u:3.4,v:3.4,opacity:.76},
  roof:{u:7.4,v:3.8,opacity:.76},
  siding:{u:6.5,v:4/3,opacity:.79},
  stone:{u:2,v:2,opacity:.45},
  wood:{u:3.5,v:1.5,opacity:.68},
  crown:{u:5.3,v:3.5,opacity:.64},
  needles:{u:4.5,v:3,opacity:.62}
};

// Shared, deterministic landscape materials. Image decoding occurs once.
for(const [name,url] of Object.entries({"sky":"assets/textures/sky.webp?v=90","lawn":"assets/textures/lawn.webp?v=90","oak0":"assets/textures/oak0.webp?v=90","oak1":"assets/textures/oak1.webp?v=90","oak2":"assets/textures/oak2.webp?v=90","fir0":"assets/textures/fir0.webp?v=90","fir1":"assets/textures/fir1.webp?v=90","fir2":"assets/textures/fir2.webp?v=90","amber0":"assets/textures/amber0.webp?v=90","amber1":"assets/textures/amber1.webp?v=90","amber2":"assets/textures/amber2.webp?v=90"})){
  const img=new Image();
  materialImages[name]=img;
  img.onload=()=>{if(W&&H)refreshForTexture()};
  img.src=url;
}
function planLawn(outline){
  if(s<.7)return;
  const pattern=surfacePattern('lawn');
  if(!pattern)return;
  ctx.save();
  ctx.beginPath();outline.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
  const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
  const feet=36/256;
  ctx.scale(feet,feet);ctx.fillStyle=pattern;ctx.globalAlpha=.44;
  ctx.fillRect(Math.min(...xs)/feet,Math.min(...ys)/feet,(Math.max(...xs)-Math.min(...xs))/feet,(Math.max(...ys)-Math.min(...ys))/feet);
  ctx.restore();
}
function surfacePattern(name){
  const img=materialImages[name];
  if(!img?.complete||!img.naturalWidth)return null;
  if(!materialPatterns[name])materialPatterns[name]=ctx.createPattern(img,'repeat');
  return materialPatterns[name];
}

