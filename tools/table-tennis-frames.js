#!/usr/bin/env node
/* Frame strips of the table tennis players, for reviewing changes to site/js/table-tennis-figure.js by eye: each scenario is a row,
   seen from behind (the person's side) and from the front. Software WebGL, about 20 s.
   Prints how far (ft) the middle of the racket is from the ball at contact, per stroke.
   node tools/table-tennis-frames.js [--only top,lunge] [--view back|front|side|both] [--out shots/table-tennis-frames.png] */
const path=require('path'),fs=require('fs'),{chromium}=require('playwright'),root=path.join(__dirname,'..');
const args=process.argv.slice(2),opt=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1];};
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300));});
  await page.setContent('<canvas id="sheet"></canvas>');
  for(const f of ['three.js','js/table-tennis.js','js/table-tennis-figure.js'])await page.addScriptTag({content:fs.readFileSync(path.join(root,'site',f),'utf8')+(f==='three.js'?'':'\n;window.TT=window.TT||TableTennis;')});
  const info=await page.evaluate(({only,view})=>{
    const T=THREE,FW=230,FH=250,stroke=(kind,contact,more={})=>({...more,at:.45,setup(s,p){p.x=0;p.y=-7.3;},tick(s,p,t){
        const c=[p.x+contact[0],p.y+contact[1],contact[2]],hand=contact[0]<0?-1:1;s.phase='rally';
        s.ball={x:c[0]+(t<.45?0:contact[0]*-.3*(t-.45)*9),y:c[1]+Math.abs(t-.45)*22,z:c[2]+.3*Math.sin(t*3),hitter:t<.45?1:0,at:t<.45?-.3:.45,dead:false,kind};
        s.held=t<.45&&!more.late?{kind,charge:Math.min(1,t/.35)}:null;p.plan=t<.45?{t:.45,x:c[0],y:c[1],z:c[2],hand}:null;
        if(t>=.45&&!p.stroke)p.stroke={at:.45,contact:c,hand,kind,power:more.soft?.25:1,balance:1,smash:!!more.smash,soft:!!more.soft};},soft:more.soft});
    const walk=(vx,vy)=>({setup(s,p){p.x=-vx*.4;p.y=-7.5-vy*.4;},tick(s,p,t,dt){s.phase='rally';s.ball={x:0,y:3,z:3.4,hitter:1,at:-1,dead:false,kind:'top'};p.vx=vx;p.vy=vy;p.x+=vx*dt;p.y+=vy*dt;}});
    const react=(winner,score,rally=4)=>({seconds:1.45,setup(s,p){p.x=0;p.y=-7.3;s.score=score;},tick(s,p,t){s.phase='point';s.rally=rally;s.result={winner};s.after=1.5-t;}});
    const all={
      ready:{setup(s,p){p.x=0;p.y=-7.3;},tick(s,p,t){s.phase='rally';s.ball={x:0,y:4-t*8,z:3.5,hitter:1,at:.1,dead:false,kind:'top'};if(t<.1){s.ball.hitter=0;s.ball.at=-1;}}},
      top:stroke('top',[1.45,1.2,3.1]),topback:stroke('top',[-.75,1.2,3.1]),back:stroke('back',[1.45,1.2,3.3]),backback:stroke('back',[-.75,1.2,3.3]),left:stroke('left',[1.45,1.2,3.2]),right:stroke('right',[1.45,1.2,3.2]),
      soft:stroke('back',[1.45,1.2,3.1],{soft:true}),smash:stroke('top',[1.2,1.1,5],{smash:true}),
      serve:{seconds:1.3,setup(s,p){p.x=0;p.y=-7.3;s.server=0;s.phase='serve';},tick(s,p,t){if(t>.1&&t<1){s.toss??={at:.1,kind:'top',charge:1,aim:[0,3]};}else if(t>=1&&s.toss){const b=engine.tossBall();s.toss=null;p.stroke={at:t,contact:b,hand:1,kind:'top',power:.8,balance:1,serve:true};s.phase='rally';s.ball={x:0,y:0,z:4,hitter:0,at:t,dead:false,kind:'top'};}}},
      lunge:{seconds:1.3,setup(s,p){p.x=0;p.y=-7.3;},tick(s,p,t){lunge(s,p,t,1,1);}},lungeback:{seconds:1.3,setup(s,p){p.x=0;p.y=-7.3;},tick(s,p,t){lunge(s,p,t,-1,-1);}},
      run:walk(4.6,0),shuffle:walk(-2.2,0),backoff:walk(0,-2.5),
      pump:react(0,[4,0]),arms:react(0,[1,1],12),free:react(0,[2,2]),sad:react(1,[3,0]),hips:react(1,[1,1]),headhand:react(1,[2,2]),
      towel:{seconds:1.3,setup(s,p){p.x=0;p.y=-7.3;s.server=1;s.tired=12;s.servedAt=0;},tick(s){s.phase='serve';}}};
    function lunge(s,p,t,side,hand){
      s.phase='rally';const at=.18,hit=.45,to=side*1.45,c=[to+side*2.35,-6.1,2.9];p.lunge=t>=at&&t<hit+TT.lungeUp?{at,t:hit,from:[0,-7.3],to:[to,-7.2],side}:null;
      const u=Math.max(0,Math.min(1,(t-at)/(hit-at))),x=to*(1-(1-u)**2);p.vx=(x-p.x)*60;p.x=x;s.held={kind:'top',charge:.5};
      s.ball={x:c[0],y:c[1]+Math.abs(t-hit)*20,z:3,hitter:t<hit?1:0,at:t<hit?-.3:hit,dead:false,kind:'top'};p.plan=t<hit?{t:hit,x:c[0],y:c[1],z:c[2],hand}:null;
      if(t>=hit&&!p.stroke)p.stroke={at:hit,contact:c,hand,kind:'top',power:.5,balance:.3,lunge:true};
    }
    const names=Object.keys(all).filter(n=>!only||only.includes(n)),views=view==='both'?['back','front']:[view],N=9;
    const sheet=document.getElementById('sheet');sheet.width=FW*N;sheet.height=FH*names.length*views.length;const g=sheet.getContext('2d');
    const r=new T.WebGLRenderer({antialias:true});r.setSize(FW,FH);
    const material=o=>new T.MeshLambertMaterial({side:T.DoubleSide,...o});let engine,tri=0;const contact={};let build=0;const t0=performance.now();
    names.forEach((name,row)=>{
      const sc=all[name],scene=new T.Scene();scene.background=new T.Color('#cfc8bb');scene.add(new T.HemisphereLight('#ffffff','#8a7f70',2.1));const sun=new T.DirectionalLight('#fff4e0',1.6);sun.position.set(3,8,4);scene.add(sun);
      const floor=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:'#a39a8a'}));scene.add(floor);
      const group=new T.Group();scene.add(group);
      const p={i:0,dir:1,x:0,y:-7.3,vx:0,vy:0,plan:null,stroke:null,intent:null,lunge:null,focus:0},s={phase:'rally',clock:0,players:[p,{x:0,y:7.3}],ball:null,toss:null,held:null,server:0,score:[0,0],winner:null,result:null,after:0,rally:4,tired:0,servedAt:0};
      engine={state:s,input:{soft:!!sc.soft},tossTime:.9,tossBall(){const u=s.toss?(s.clock-s.toss.at)/.9:0;return [p.x-.35+1.15*u,p.y+1.1+.25*u,3.3-.1*u+6.8*u*(1-u)];}};
      const look=row%2?{shirt:'#d1603f',trim:'#2b2d31',shorts:'#2b2d31',skin:'#8f5f43',hair:'#1d1613',shoe:'#d94f3a',band:'#f1f0ea',style:'curly',build:1.06}:{shirt:'#2f8f78',trim:'#16343a',shorts:'#22303c',skin:'#cf9873',hair:'#4a3122',shoe:'#3a6ea5',style:'short'};
      const made=performance.now(),fig=TableTennisFigure.make(T,group,material,look),feet=TableTennisFigure.newFeet(p),mem={};tri=fig.triangles;build=Math.max(build,performance.now()-made);
      const ball=new T.Mesh(new T.SphereGeometry(.09,12,8),new T.MeshBasicMaterial({color:'#ff2fd0'}));group.add(ball);
      sc.setup(s,p);for(const f of feet)f.x+=p.x;
      const total=sc.seconds||.95,dt=1/120;let shot=0;
      for(let t=-.5;t<total+1e-6;t+=dt){
        s.clock=t;if(t>=0)sc.tick(s,p,t,dt);TableTennisFigure.footwork(p,feet,dt,t,s);const had=mem.struck;const q=TableTennisFigure.pose(p,feet,engine,true,mem);if(p.stroke&&!had){mem.struck=true;const h=q.arms[1].h,c=p.stroke.contact;contact[name]=+Math.hypot(...[0,1,2].map(i=>h[i]+q.shaft[i]*.52-c[i])).toFixed(2);}
        if(t>=shot*total/(N-1)-1e-6&&t>=0&&shot<N){
          fig.set(q);const b=s.ball||(s.toss&&(a=>({x:a[0],y:a[1],z:a[2]}))(engine.tossBall()));ball.visible=!!b;if(b)ball.position.set(b.x,b.z,-b.y);
          views.forEach((v,k)=>{const cam=new T.PerspectiveCamera(34,FW/FH,.1,100),cx=p.x;
            cam.position.set(cx+(v==='side'?11:v==='back'?1.5:3),v==='back'?7:4.6,(-p.y)+(v==='side'?0:v==='back'?10:-10));cam.lookAt(cx,3.1,-p.y);scene.updateMatrixWorld(true);r.render(scene,cam);
            const y=(row*views.length+k)*FH;g.drawImage(r.domElement,shot*FW,y);if(!shot){g.fillStyle='#111';g.font='700 17px sans-serif';g.fillText(name,8,y+20);}g.fillStyle='#111';g.font='12px sans-serif';g.fillText(t.toFixed(2),shot*FW+8,y+FH-8);});
          shot++;
        }
      }
      fig.dispose();
    });
    return {offTheBall:contact,buildMs:Math.round(build),rows:names.length,triangles:tri,seconds:((performance.now()-t0)/1000).toFixed(1)};
  },{only:opt('only','')?opt('only').split(','):null,view:opt('view','both')});
  const out=path.resolve(root,opt('out','shots/table-tennis-frames.png'));fs.mkdirSync(path.dirname(out),{recursive:true});
  await (await page.$('#sheet')).screenshot({path:out}).catch(async()=>{});
  const data=await page.evaluate(()=>document.getElementById('sheet').toDataURL('image/png'));fs.writeFileSync(out,Buffer.from(data.split(',')[1],'base64'));
  console.log(JSON.stringify(info),errors.slice(0,5).join(' | '));await browser.close();process.exit(errors.length?1:0);
})();
