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
  idle:{label:'Ready at the kitchen',seconds:.6,path:'t=>[1,-8.5]'},
  // Strokes: the shot is held from hold seconds before contact (at 0.45 s), with the ball at contact
  // [across, toward the net, height] from the player; power, timing and footwork as the engine records them.
  drive:{label:'Drive, full charge',seconds:.9,path:'t=>[0,-20]',stroke:{kind:'drive',contact:[1.5,1.2,2.6],power:1,hold:.8}},
  tap:{label:'Drive, tapped control shot',seconds:.9,path:'t=>[0,-20]',stroke:{kind:'drive',contact:[1.5,1.2,2.6],power:.42,hold:.12}},
  backhand:{label:'Backhand drive',seconds:.9,path:'t=>[0,-20]',stroke:{kind:'drive',backhand:true,contact:[-1.5,1.2,2.4],power:.8,hold:.6}},
  volley:{label:'Volley at the kitchen',seconds:.9,path:'t=>[0,-8.5]',stroke:{kind:'volley',contact:[1.2,1.4,3.6],power:.6,hold:.3}},
  dink:{label:'Dink',seconds:.9,path:'t=>[0,-8.5]',stroke:{kind:'dink',contact:[1,1.6,1.1],power:.4,hold:.4}},
  slice:{label:'Slice',seconds:.9,path:'t=>[0,-20]',stroke:{kind:'slice',contact:[1.6,1,2.2],power:.7,hold:.5}},
  lob:{label:'Lob',seconds:.9,path:'t=>[0,-20]',stroke:{kind:'lob',contact:[1.4,1,2],power:.7,hold:.5}},
  smash:{label:'Smash',seconds:.9,path:'t=>[0,-12]',stroke:{kind:'smash',contact:[.6,.8,6.6],power:1,hold:.6}},
  lunge:{label:'Stretched, off balance',seconds:.9,path:'t=>[0,-20]',stroke:{kind:'drive',contact:[3.9,1.3,1.7],power:.7,hold:.5,footwork:.45}},
  late:{label:'Late (jammed)',seconds:.9,path:'t=>[0,-20]',stroke:{kind:'drive',contact:[1.3,.2,2.6],power:.7,hold:.5,timing:'late'}},
  early:{label:'Early',seconds:.9,path:'t=>[0,-20]',stroke:{kind:'drive',contact:[1.5,2.3,2.6],power:.7,hold:.5,timing:'early'}},
  recovery:{label:'Drive, then recovery steps',seconds:1.5,every:.1,path:'t=>[0,-20]',stroke:{kind:'drive',contact:[1.6,1.2,2.6],power:.8,hold:.5}},
  // A path of null leaves the engine to move the player (dives). script runs every tick instead of the engine.
  dive:{label:'Dive, landing and getting up',seconds:1.5,every:.1,path:'t=>t<.01?[0,-20]:null',setup:'s=>{s.players[0].dive={age:0,x:1,y:0,saved:false,scale:1};}'},
  erne:{label:'Erne leap',seconds:1.2,every:.08,path:'t=>t<.01?[8.5,-8]:null',setup:'s=>{s.players[0].dive={age:0,x:1,y:.1,saved:false,erne:true,scale:1};}'},
  look:{label:'Head follows a ball passing left to right',seconds:1.2,every:.08,path:'t=>[0,-18]',
    script:`(t,s,p,start)=>{s.lookAt=[-14+t*24,-6-t*8,3+3*Math.sin(Math.PI*t/1.2)];OHDebug.pickleball.engine.tick(1/120);s.clock=start+t;}`},
  win:{label:'Point won: fist pump',seconds:1.3,every:.08,path:'t=>t<.01?[0,-12]:null',setup:'s=>{s.after=-9;s.players[0].react={kind:"win",at:s.clock};}'},
  lose:{label:'Point lost: head down, paddle hanging',seconds:1.6,every:.1,path:'t=>t<.01?[0,-12]:null',setup:'s=>{s.after=-9;s.players[0].react={kind:"lose",at:s.clock};}'},
  match:{label:'Match won: arms up',seconds:1,every:.1,path:'t=>t<.01?[0,-12]:null',setup:'s=>{s.after=-9;s.players[0].react={kind:"win",at:s.clock,final:true};}'},
  // Gets: a lunge for a short angled ball, and a lob run down facing the back fence (the body turns while chasing).
  lungeget:{label:'Lunge for a short angle',seconds:1.1,every:.07,path:'t=>[-1.8*Math.min(1,t/.4),-11]',stroke:{kind:'dink',contact:[4.4,2.1,1.1],power:.5,hold:.3}},
  tweener:{label:'Tweener: running down a lob, between the legs',seconds:1.1,every:.07,path:'t=>[0,-18-6*Math.min(1,t/.45)]',
    setup:'s=>{s.players[0].chaseUntil=1e9;}',stroke:{kind:'tweener',contact:[0,-.7,1.3],power:.7,hold:.35}},
  flick:{label:'Squash flick: running down a lob, back over the shoulder',seconds:1.1,every:.07,path:'t=>[0,-18-6*Math.min(1,t/.45)]',
    setup:'s=>{s.players[0].chaseUntil=1e9;}',stroke:{kind:'flick',contact:[-1.2,-.5,2.9],power:.7,hold:.35}},
  // The doubles women: visor, ponytail, skort, narrower shoulders (figure 'f').
  woman:{label:'Doubles woman: run in, then a drive',seconds:1.1,every:.08,path:'t=>[0,-20+9*Math.min(1,t/.6)]',setup:'s=>{s.players[0].figure="f";}',
    stroke:{kind:'drive',contact:[1.5,1.2,2.6],power:.8,hold:.4}},
  walk:{label:'Walking back between points',seconds:4,every:.25,path:'t=>t<.01?[3,-7]:null',setup:'s=>{s.after=1.2;s.players[0].react={kind:"win",at:s.clock-3};}'},
  serve:{label:'Serve: bounce, charge, drop and swing',seconds:1.7,every:.1,path:'t=>[4.5,-22.5]',script:`(t,s,p,start)=>{
    s.clock=start+t;s.server=0;s.phase=t<1.26?'ready':'point';
    if(t<.6){s.serveMeter=null;s.serveSwing=null;}
    else if(t<1.1){s.serveMeter={fill:(t-.6)/.95,ideal:[.7,.84],max:1.12,rate:1/.95,grade:''};s.serveSwing=null;}
    else if(t<1.26){if(!s.serveSwing)s.serveSwing={fill:.53,start:start+1.1,at:start+1.26,load:.63};s.serveMeter.released=true;}
    else{s.serveSwing=null;s.serveMeter=null;if(!p.strokePose)p.strokePose={at:start+1.26,kind:'serve',contact:[p.x,p.y+.38,2.15],power:.8};}
  }`}
};
const contactAt=.45;
const defaultEvery=.07,cell=[150,170];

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
        const frameEvery=sc.every??defaultEvery;
        const frames=await page.evaluate(({sc,camera,frameEvery,cell,contactAt})=>{
          const {engine,state,court,pause}=OHDebug.pickleball;
          pause(true);
          const p=state.players[0],where=eval(sc.path),dt=1/120;
          Object.assign(state,{phase:'point',ball:null,feedback:'',meter:null,landing:null,after:0});
          state.players[1].x=40;
          [p.x,p.y]=where(0);Object.assign(p,{anim:null,vx:0,vy:0,splitAt:-9,dive:null,getUpAt:-9,strokePose:null,swing:0,form:'forehand',react:null,walking:false,figure:'m',chaseUntil:-9,lungeUntil:-9});
          state.preparePose=null;state.lookAt=null;state.score=[0,0];state.server=0;state.serveMeter=null;state.serveSwing=null;
          for(let i=0;i<30;i++)engine.tick(dt); // settle into the stance
          if(sc.setup)eval(sc.setup)(state);
          const st=sc.stroke,start=state.clock,script=sc.script?eval(sc.script):null;
          const images=[],canvas=document.createElement('canvas');
          canvas.width=cell[0];canvas.height=cell[1];
          const g=canvas.getContext('2d'),source=document.getElementById('pickleCourt');
          let next=0;
          for(let t=0;t<=sc.seconds+1e-9;t+=dt){
            const at=where(t);
            if(at)[p.x,p.y]=at;
            if(script)script(t,state,p,start);else engine.tick(dt);
            if(st){
              // The engine steps the feet into a stroke's stance while a swing is set up or under way.
              p.swing=t>=contactAt-st.hold-.25&&t<contactAt+.44?1:0;p.form=st.backhand?'backhand':'forehand';
              const contact=[p.x+st.contact[0],p.y+st.contact[1],st.contact[2]],left=contactAt-t;
              if(left>0){
                const held=Math.max(0,st.hold-left);
                state.preparePose=left<=st.hold+.25?{kind:st.kind,backhand:Boolean(st.backhand),contact,
                  load:held>0?.3+.7*Math.min(1,held/.8):0,secondsLeft:left}:null;
                p.strokePose=null;
              }else{
                state.preparePose=null;
                if(!p.strokePose)p.strokePose={at:start+contactAt,kind:st.kind,backhand:Boolean(st.backhand),contact,
                  power:st.power,timing:st.timing??'',footwork:st.footwork??1};
              }
            }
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
        },{sc,camera,frameEvery,cell,contactAt});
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
