// temporary: explain why some traced townhome doors block the walk-in check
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
  const rep=[];
  for(const lot of [201,202,203,207,208,204]){
   const d=TracedInteriors.doorPoints(lot);
   const dx=d.inn[0]-d.out[0],dy=d.inn[1]-d.out[1],n=40;
   for(let i=0;i<=n;i++){const t=i/n,p=[d.out[0]+dx*t,d.out[1]+dy*t];
    if(!canWalkTo(p)){
     const ind=[HouseInterior.canWalk(p),ClubhouseInterior.canWalk(p),TracedInteriors.canWalk(p)];
     const hits=walkView.solids.filter(s=>p[0]>=s.left&&p[0]<=s.right&&p[1]>=s.top&&p[1]<=s.bottom&&(inside(p,s.ring)||s.walls.some(([a,b])=>dist(p,projectSeg(p,a,b))<s.clearance)))
       .map(s=>({house:s.house,n:s.ring.length,box:[s.left,s.top,s.right,s.bottom].map(v=>+v.toFixed(1)),attached:neighborhoodCatalog.attached.some(h=>h.outline===s.ring),ids:(neighborhoodCatalog.attached.find(h=>h.outline===s.ring)||{}).ids,ctx:contextBuildings.some(h=>h.outline===s.ring)}));
     rep.push({lot,t:+t.toFixed(2),p:p.map(v=>+v.toFixed(1)),out:d.out.map(v=>+v.toFixed(1)),inn:d.inn.map(v=>+v.toFixed(1)),ind,hits});break;}
   }
  }
  return rep;});
 console.log(JSON.stringify(out,null,1));console.log('errors',errs);
 await b.close();srv.kill();
})();
