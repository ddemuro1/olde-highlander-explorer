// Walks a straight line from 5 ft outside each traced house's front door to 4 ft inside it, using the game's own canWalkTo and the solids
// walk.js builds at spawn. A house that fails cannot be entered on foot (check-traced-reach.js starts inside the door, so it cannot see that).
// Usage: node tools/check-traced-enter.js
const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{
 const port=26000+Math.floor(Math.random()*9000);
 const srv=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',require('path').join(__dirname,'..','site')],{stdio:'ignore'});
 await new Promise(r=>setTimeout(r,1500));
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://127.0.0.1:${port}/index.html?check&hour=13&view=walk:home&graphics=high&t=150`);
 await pg.waitForFunction(()=>window.OHCheck&&window.OHCheck.ready&&typeof TracedInteriors!=='undefined',null,{timeout:120000,polling:500});
 await pg.waitForTimeout(1500);
 const out=await pg.evaluate(()=>{
  walkView.solids=walkSolids();
  const bad=[];let ok=0;
  for(const lot of TracedInteriors.lots()){
   const d=TracedInteriors.doorPoints(lot);if(!d){bad.push([lot,'no door']);continue;}
   // a person steers: try the straight line and lines 0.8 ft to either side, and pass if one gets in
   const dx=d.inn[0]-d.out[0],dy=d.inn[1]-d.out[1],len=Math.hypot(dx,dy),n=Math.ceil(len/.25),nx=-dy/len,ny=dx/len;
   let blockedAt=Infinity;
   for(const off of [0,.8,-.8]){
    let stop=null;
    for(let i=0;i<=n;i++){const t=i/n,p=[d.out[0]+dx*t+nx*off,d.out[1]+dy*t+ny*off];if(!canWalkTo(p)){stop=+(t*9).toFixed(1);break;}}
    if(stop==null){blockedAt=null;break;}blockedAt=Math.min(blockedAt,stop);
   }
   blockedAt==null?ok++:bad.push([lot,'blocked '+blockedAt+' ft in']);
  }
  return {ok,bad};});
 console.log(JSON.stringify(out));console.log('errors',errs);
 await b.close();srv.kill();process.exit(out.bad.length?1:0);
})();
