#!/usr/bin/env node
/* Opens the table tennis match in the real basement (software WebGL), drives it with real key presses and saves pictures to shots/.
   node tools/table-tennis-shots.js [--design light|bar|full] [--size 1280x800] [--shots 4] [--touch] [--name tt]
   Checks along the way: the table's prompt opens it, the page's redraw loop rests meanwhile, keys reach the game and not the walk
   controls, Leave puts the room back, no errors. Exit 1 when one fails. About 30 s; run designs side by side. */
const path=require('path'),fs=require('fs'),http=require('http'),{chromium}=require('playwright');
const args=process.argv.slice(2),opt=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1];};
const design=opt('design','light'),name=opt('name','tt-'+design),[w,h]=opt('size','1280x800').split('x').map(Number),site=path.join(__dirname,'..','site'),out=path.join(__dirname,'..','shots');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const server=http.createServer((q,r)=>{const f=path.join(site,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d);});}).listen(0,'127.0.0.1');
  await new Promise(d=>server.once('listening',d));
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  let bad=0;const ok=(n,p,i='')=>{console.log((p?'ok   ':'FAIL ')+n+(i!==''?'  '+i:''));if(!p)bad++;},errors=[];
  try{
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:args.includes('--touch')});page.setDefaultTimeout(90000);
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300));});
    // painting is skipped until a picture is wanted: software WebGL needs about a second a frame
    await page.addInitScript(()=>{window.OHPaint=false;for(const type of [WebGL2RenderingContext])for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']){const real=type.prototype[n];type.prototype[n]=function(...a){if(window.OHPaint)return real.apply(this,a);};}});
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html?check&badge=0&view=inside:basement-pingpong&basement=${design}&graphics=high&t=150&hour=20`);
    await page.waitForFunction(()=>window.OHCheck?.ready,null,{polling:300});
    const id=await page.evaluate(()=>{const t=HouseInteractives.list().find(i=>i.text==='Play table tennis');return t?.id||null;});
    ok('the table offers a match',!!id,id);
    await page.evaluate(id=>HouseInteractives.useById(id),id);
    ok('it opens',await page.evaluate(()=>TableTennisGame.active()));
    await page.evaluate(()=>{window.OHPaint=true;TableTennisGame.step(0);window.OHPaint=false;});
    await page.screenshot({path:path.join(out,name+'-start.png')});
    // the real loop, painting skipped: time runs, Esc pauses, Play resumes
    const clock=()=>page.evaluate(()=>TableTennisGame.engine().state.clock);
    await page.click('#ttDialog [data-do=play]');await page.waitForTimeout(900);const ran=await clock();
    await page.keyboard.press('Escape');await page.waitForTimeout(150);const held=await clock();await page.waitForTimeout(400);
    ok('the clock runs, and Esc pauses it',ran>.3&&await clock()===held&&await page.evaluate(()=>!document.querySelector('.tt-card').hidden),ran.toFixed(2)+' s in .9 s');
    // focus and soft on real keys: Space arms only with enough meter, Shift is soft while it is down
    await page.evaluate(()=>{TableTennisGame.begin();TableTennisGame.engine().state.players[0].focus=.1;});
    const armed=()=>page.evaluate(()=>TableTennisGame.engine().state.players[0].armed),soft=()=>page.evaluate(()=>TableTennisGame.engine().input.soft);
    await page.keyboard.press('Space');const empty=await armed();await page.evaluate(()=>{TableTennisGame.engine().state.players[0].focus=.9;});
    await page.keyboard.press('Space');const full=await armed();await page.keyboard.press('Space');const off=await armed();
    await page.keyboard.down('Shift');await page.waitForTimeout(200);const on=await soft();await page.keyboard.up('Shift');await page.waitForTimeout(200);
    ok('Space arms a focus shot only with enough meter, Shift is soft while held',!empty&&full&&!off&&on&&!await soft(),[empty,full,off,on].join());
    // from here frames only come from step(), so the pictures are of chosen moments
    await page.evaluate(()=>{window.realFrame=window.requestAnimationFrame;window.requestAnimationFrame=()=>0;TableTennisGame.begin();});
    const before=await page.evaluate(()=>[...walkView.point]);
    await page.keyboard.down('k');await page.keyboard.down('d');
    const tossing=await page.evaluate(()=>{TableTennisGame.step(.4);const t=TableTennisGame.engine().state.toss;return t&&[t.kind,+t.charge.toFixed(2),+t.aim[0].toFixed(2)];});
    ok('holding K and D tosses, charges and aims right',tossing&&tossing[0]==='top'&&tossing[1]>.25&&tossing[2]>.5,JSON.stringify(tossing));
    const shoot=async n=>{await page.evaluate(()=>{window.OHPaint=true;TableTennisGame.step(0);window.OHPaint=false;});await page.screenshot({path:path.join(out,name+'-'+n+'.png')});};
    await shoot('serve');
    await page.keyboard.up('d');await page.evaluate(()=>TableTennisGame.step(.35));await page.keyboard.up('k');
    const info=[];
    for(let i=0;i<+opt('shots',4);i++){
      // play on with an easy helper: answer every ball with its own spin, aim a little to alternating sides, stop at a chosen moment
      info.push(await page.evaluate(i=>{const e=TableTennisGame.engine(),s=e.state,want=['hit0','in','swing0','point'][i%4];let n=0;
        for(;n<2400;n++){const b=s.ball;
          if(s.phase==='serve'&&s.server===0&&!s.toss){e.dropHeld();e.pressSpin('left');}
          if(s.phase==='rally'&&b&&!b.dead&&b.hitter===1&&!s.held&&s.clock-b.at>.15)e.pressSpin(b.kind);
          e.input.x=s.held&&s.phase==='rally'?(s.rally%4<2?.5:-.5):0;
          TableTennisGame.step(1/60);
          const me=s.players[0];
          if(s.rally>3&&(want==='hit0'&&b?.hitter===0&&s.clock-b.at>.1&&s.clock-b.at<.15||want==='in'&&b?.hitter===1&&!b.dead&&s.clock-b.at>.3&&s.held||want==='swing0'&&me.plan&&b?.hitter===1&&me.plan.t-s.clock<.03)||want==='point'&&s.phase==='point'&&n>200)break;
        }
        return {want,rally:s.rally,score:s.score.join('-'),me:[me0(s.players[0].x),me0(s.players[0].y)],ball:s.ball&&[me0(s.ball.x),me0(s.ball.y),me0(s.ball.z)],kind:s.ball?.kind};
        function me0(v){return +v.toFixed(2);}
      },i));
      await shoot(i+1);
    }
    console.log(JSON.stringify(info));
    // how much of an incoming ball's flight the person's body stands in front of
    const cover=await page.evaluate(()=>{const e=TableTennisGame.engine(),s=e.state;let n=0,hid=0;
      for(let i=0;i<60*40;i++){const b=s.ball;
        if(s.phase==='serve'&&s.server===0&&!s.toss){e.dropHeld();e.pressSpin('top');}
        if(s.toss&&s.server===0&&s.toss.u>.8)e.releaseSpin('top');
        if(s.phase==='done')e.newGame();
        if(s.phase==='rally'&&b&&!b.dead&&b.hitter===1&&!s.held&&s.clock-b.at>.15)e.pressSpin(b.kind);
        TableTennisGame.step(1/60);if(s.ball&&!s.ball.dead&&s.ball.hitter===1){n++;if(TableTennisGame.hidden())hid++;}}
      return [hid/n,n];});
    console.log('ball behind the person for '+(100*cover[0]).toFixed(1)+'% of incoming flight ('+cover[1]+' frames); it is drawn through them then');
    ok('the visitor did not walk meanwhile',await page.evaluate(b=>Math.hypot(walkView.point[0]-b[0],walkView.point[1]-b[1])<.001,before));
    // what one frame asks of the computer (drawing skipped): triangles and the CPU side
    console.log('frame',JSON.stringify(await page.evaluate(()=>{window.OHPaint=false;const t=performance.now();for(let i=0;i<60;i++)TableTennisGame.step(1/60);const ms=(performance.now()-t)/60/2;return {cpuMs:+ms.toFixed(2),triangles:gpuDevice.info.render.triangles,calls:gpuDevice.info.render.calls};})));
    await page.evaluate(()=>{window.requestAnimationFrame=window.realFrame;document.querySelector('#ttDialog [data-do=exit]').click();window.OHPaint=true;draw();window.OHPaint=false;});
    ok('leaving closes it and the table is back',await page.evaluate(()=>!TableTennisGame.active()&&!document.getElementById('ttDialog')&&HouseInteractives.list().some(i=>i.text==='Play table tennis')));
    await page.screenshot({path:path.join(out,name+'-after.png')});
    ok('no errors',!errors.length,errors.slice(0,4).join(' | '));
  }catch(e){ok('ran to the end',false,e.message.split('\n')[0]+' '+errors.join(' | '));}
  finally{await browser.close();server.close();}
  process.exit(bad?1:0);
})();
