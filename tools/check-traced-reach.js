// Floods each traced interior from just outside its front door and reports how much of the ground floor and which rooms can be reached.
// A house with a low share has a sealed room or no usable front door. Usage: node tools/check-traced-reach.js
const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{
 const port=24000+Math.floor(Math.random()*9000);
 const srv=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',require('path').join(__dirname,'..','site')],{stdio:'ignore'});
 await new Promise(r=>setTimeout(r,1500));
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://127.0.0.1:${port}/index.html?check&hour=13&graphics=high&t=150`);
 await pg.waitForFunction(()=>typeof TracedInteriors!=='undefined'&&TracedInteriors.lots().length>0,null,{timeout:90000});
 const out=await pg.evaluate(()=>TracedInteriors.lots().map(l=>TracedInteriors.reach(l)));
 for(const r of out)console.log(JSON.stringify(r));
 console.log('errors',errs);
 await b.close();srv.kill();
})();
