#!/usr/bin/env node
/* Frame strips of the pickleball player animation, for reviewing changes by eye.
   Serves site/, opens the game in headless Chromium with ?debug=1, pauses play and moves the near player along
   scripted paths, ticking the engine and drawing the court itself. Each scenario becomes one row of frames,
   from the classic camera and the sideline camera. Writes shots/pickleball-frames.png.
   node tools/pickleball-frames.js [--only shuffle,sprint] [--out shots/pickleball-frames.png] */
const path=require('path'),fs=require('fs'),{spawn}=require('child_process');
const {chromium}=require('playwright');
const args=process.argv.slice(2),opt=(name,fallback)=>{const i=args.indexOf('--'+name);return i<0?fallback:args[i+1];};
const root=path.join(__dirname,'..'),out=path.resolve(root,opt('out','shots/pickleball-frames.png'));
const only=opt('only','')?opt('only','').split(','):null;

// Each scenario: a path for the near player as a function of time (seconds), how long to run, and an optional
// setup run in the page before it starts. Positions are court feet (near baseline y=-22, net y=0).
const scenarios={
  shuffle:{label:'Shuffle right 6 ft',seconds:.9,path:'t=>[-3+6*Math.min(1,t/.8),-20]'},
  sprint:{label:'Sprint left 14 ft',seconds:1,path:'t=>[6-14*Math.min(1,(t/.95)**1.4),-21]'},
  forward:{label:'Run in to the kitchen',seconds:1.1,path:'t=>[0,-22+13*Math.min(1,t/1.05)]'},
  backpedal:{label:'Backpedal for a lob',seconds:1,path:'t=>[0,-9-7*Math.min(1,t/.95)]'},
  stop:{label:'Run right, stop hard',seconds:1,path:'t=>[-5+Math.min(8,t*16),-20]'},
  split:{label:'Split-step as the opponent hits',seconds:.5,path:'t=>[0,-9]',setup:'s=>{s.players[0].splitAt=s.clock+.05;}'},
  idle:{label:'Ready at the kitchen',seconds:.6,path:'t=>[1,-8.5]'}
};
const frameEvery=.07,cell=[150,170];

(async()=>{
  const port=28500+Math.floor(Math.random()*300);
  const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:path.join(root,'site'),stdio:'ignore'});
  await new Promise(r=>setTimeout(r,900));
  const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/index.html?debug=1&hour=13`);
    await page.waitForTimeout(3500);
    await page.click('#welcomeGames');await page.waitForTimeout(600);
    await page.click('[data-activity="rally"]');await page.waitForSelector('#pickleCourt');await page.waitForTimeout(800);
    const rows=[];
    for(const [name,sc] of Object.entries(scenarios)){
      if(only&&!only.includes(name))continue;
      for(const camera of ['classic','side']){
        const frames=await page.evaluate(({sc,camera,frameEvery,cell})=>{
          const {engine,state,court,pause}=OHDebug.pickleball;
          pause(true);
          const p=state.players[0],where=eval(sc.path),dt=1/120;
          Object.assign(state,{phase:'point',ball:null,feedback:'',meter:null,landing:null,after:0});
          state.players[1].x=40;
          [p.x,p.y]=where(0);p.anim=null;p.vx=p.vy=0;p.splitAt=-9;
          for(let i=0;i<30;i++)engine.tick(dt); // settle into the stance
          if(sc.setup)eval(sc.setup)(state);
          const images=[],canvas=document.createElement('canvas');
          canvas.width=cell[0];canvas.height=cell[1];
          const g=canvas.getContext('2d'),source=document.getElementById('pickleCourt');
          let next=0;
          for(let t=0;t<=sc.seconds+1e-9;t+=dt){
            [p.x,p.y]=where(t);
            engine.tick(dt);
            if(t+1e-9>=next){
              next+=frameEvery;
              court.draw(state,{camera,snap:true});
              const [x,y,k]=court.project(p.x,p.y,3,camera);
              const scale=source.width/900,w=k*7.5,h=w*cell[1]/cell[0];
              g.fillStyle='#223';g.fillRect(0,0,cell[0],cell[1]);
              g.drawImage(source,(x-w/2)*scale,(y-h*.55)*scale,w*scale,h*scale,0,0,cell[0],cell[1]);
              images.push(canvas.toDataURL('image/png'));
            }
          }
          return images;
        },{sc,camera,frameEvery,cell});
        rows.push({label:sc.label+' · '+camera,frames});
      }
    }
    // Compose the sheet in the page: one labelled row per scenario and camera.
    const sheet=await page.evaluate(async({rows,cell})=>{
      const columns=Math.max(...rows.map(r=>r.frames.length)),label=22;
      const c=document.createElement('canvas');c.width=columns*cell[0];c.height=rows.length*(cell[1]+label);
      const g=c.getContext('2d');g.fillStyle='#111';g.fillRect(0,0,c.width,c.height);
      for(const [r,row] of rows.entries()){
        const y=r*(cell[1]+label);
        g.fillStyle='#eee';g.font='600 14px system-ui';g.fillText(row.label,6,y+16);
        for(const [i,src] of row.frames.entries()){
          const img=new Image();img.src=src;await img.decode();
          g.drawImage(img,i*cell[0],y+label);
        }
      }
      return c.toDataURL('image/png');
    },{rows,cell});
    fs.mkdirSync(path.dirname(out),{recursive:true});
    fs.writeFileSync(out,Buffer.from(sheet.split(',')[1],'base64'));
    console.log(`${rows.length} rows written to ${path.relative(root,out)}`+(errors.length?`\nerrors: ${errors.join('; ')}`:''));
    if(errors.length)process.exitCode=1;
  }finally{await browser.close();server.kill();}
})();
