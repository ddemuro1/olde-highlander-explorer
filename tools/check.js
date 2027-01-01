// Screenshots the Explorer's 3D view in ?check mode, with software WebGL, and prints its status badge figures.
// Usually run through tools/check.sh, which serves site/ first. Direct use:
//   CHECK_URL=http://127.0.0.1:8765/index.html node tools/check.js <name> "<query>"
// Optional: CHECK_DIR (where PNGs go, default shots/), CHECK_WAIT (ms after ready, default 3000),
// CHECK_VIEWPORT (e.g. 390x844, default 1280x800), CHECK_BEFORE / CHECK_EVAL (a JS expression to run in the page before / after the screenshot).
// The page's clock starts at a fixed date in Central time (CHECK_DATE, default below), so the sun, moon, season and
// neighborhood calendar are the same on every run.
// Baselines: the comparison uses a second screenshot of the 3D picture alone (shots/<name>.3d.png, 640x400, interface
// and map text hidden), because fonts differ between machines. When tools/baselines/<name>.png exists the two are compared
// (shrunk to 80x50 grey blocks): baseline.score is the mean difference (0-255) and baseline.changedBlocks counts
// blocks that changed by more than 12, which catches a small object (one car) changing. Over either limit
// (CHECK_DIFF_LIMIT, default 1.5; CHECK_BLOCK_LIMIT, default 6) the run fails, or only warns with CHECK_DIFF=warn.
// Frames before the screenshots are not painted, and the redraw loop is paused while they are taken (CHECK_HOLD=0: neither).
// CHECK_GPU=1 uses the graphics card (see below); it never updates baselines.
// CHECK_UPDATE=1 saves the 3D screenshot as the new baseline instead. CHECK_TIMEOUT: ms for each wait (default 90000).
const path=require('path');
const {chromium}=require('playwright');
(async()=>{
  const [name='check',query='']=process.argv.slice(2);
  const base=process.env.CHECK_URL||'http://127.0.0.1:8765/index.html';
  const dir=process.env.CHECK_DIR||path.join(__dirname,'..','shots');
  require('fs').mkdirSync(dir,{recursive:true});
  // Every wait (page load, scene ready, screenshot) gets this long; GitHub's shared machines render the
  // software WebGL several times slower than a desktop, so the workflow raises it.
  const limit=+(process.env.CHECK_TIMEOUT||90000);
  const logs=[],timing={},t0=Date.now(),mark=k=>timing[k]=Math.round((Date.now()-t0)/1000);
  const say=(level,text)=>process.env.GITHUB_ACTIONS&&
    console.log('::'+level+' title=check '+name+'::'+String(text).replace(/\r?\n/g,' ').slice(0,900));
  let browser;
  try{
    // SwiftShader gives real WebGL without a GPU; the app then picks Light graphics unless graphics= is set.
    // CHECK_GPU=1 draws with this computer's graphics card instead: much faster, but its pictures differ slightly
    // from the SwiftShader baselines, so differences only warn. The new headless mode is the one that uses the card.
    const gpu=!!process.env.CHECK_GPU;
    const angle={win32:'d3d11',darwin:'metal'}[process.platform]||'gl';
    browser=await chromium.launch(gpu?{channel:'chromium',args:['--use-angle='+angle,'--enable-gpu','--ignore-gpu-blocklist']}
      :{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
    const [vw,vh]=(process.env.CHECK_VIEWPORT||'1280x800').split('x').map(Number);
    const page=await browser.newPage({viewport:{width:vw||1280,height:vh||800},deviceScaleFactor:1,timezoneId:'America/Chicago'});
    // Shift the page's clock to the pinned date; it still runs, so timers and animations behave normally.
    await page.addInitScript(start=>{
      const Real=Date,offset=start-Real.now();
      window.Date=class extends Real{
        constructor(...a){super(...(a.length?a:[Real.now()+offset]))}
        static now(){return Real.now()+offset}
      };
    },Date.parse(process.env.CHECK_DATE||'2026-10-10T12:00:00-05:00'));
    // Software WebGL needs a second or more to paint one frame, and a scene runs through dozens before it has settled. Until
    // the pictures are taken, frames run in full (scene, shaders, shadow maps) except for painting them on the screen.
    // OHHold.on=true then pauses the page's own redraw loop, which would starve the screenshots.
    if(process.env.CHECK_HOLD!=='0')await page.addInitScript(()=>{
      const native=window.requestAnimationFrame.bind(window),waiting=[];let on=false;
      window.requestAnimationFrame=f=>on?(waiting.push(f),-waiting.length):native(f);
      window.OHHold={native,paint:false,skipped:0,get on(){return on},set on(v){on=v;if(!v)for(const f of waiting.splice(0))native(f)}};
      for(const type of [window.WebGL2RenderingContext,window.WebGLRenderingContext])if(type){
        const offscreen=new WeakMap(),bind=type.prototype.bindFramebuffer;
        type.prototype.bindFramebuffer=function(target,buffer){
          if(target!==this.READ_FRAMEBUFFER)offscreen.set(this,!!buffer);
          return bind.call(this,target,buffer);
        };
        for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']){
          const real=type.prototype[name];
          if(real)type.prototype[name]=function(...a){if(OHHold.paint||offscreen.get(this))return real.apply(this,a);OHHold.skipped++;};
        }
      }
    });
    page.setDefaultTimeout(limit);page.setDefaultNavigationTimeout(limit);
    page.on('pageerror',e=>logs.push('pageerror: '+e.message));
    page.on('console',m=>{if(m.type()==='error')logs.push('console: '+m.text().slice(0,300))});
    await page.goto(base+'?check&'+query);mark('loaded');
    try{await page.waitForFunction(()=>window.OHCheck&&window.OHCheck.ready,null,{timeout:limit,polling:500})}
    catch{logs.push('timed out waiting for the check to be ready')}
    mark('ready');
    await page.waitForTimeout(+(process.env.CHECK_WAIT||3000));
    const before=process.env.CHECK_BEFORE?await page.evaluate(process.env.CHECK_BEFORE).catch(e=>'error: '+e.message):undefined;
    await page.evaluate(async()=>{
      if(!window.OHHold)return;
      OHHold.on=true;OHHold.paint=true;
      if(typeof draw==='function')draw();
      await new Promise(done=>OHHold.native(()=>OHHold.native(done)));
    });
    const out=path.join(dir,name+'.png');
    await page.screenshot({path:out,timeout:limit});mark('shot');
    const stats=await page.evaluate(()=>window.OHCheck?{...window.OHCheck.stats(),
      errorList:window.OHCheck.errors.slice(-5),shaderList:window.OHCheck.shaderErrors.slice(-3)}:null);
    const evaluated=process.env.CHECK_EVAL?await page.evaluate(process.env.CHECK_EVAL).catch(e=>'error: '+e.message):undefined;
    const scene=path.join(dir,name+'.3d.png');
    await shoot3d(page,scene,limit);
    if(gpu)delete process.env.CHECK_UPDATE;
    const baseline=await compare(page,scene,name);
    const drawnBy=await page.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl'),i=g&&g.getExtension('WEBGL_debug_renderer_info');return i?g.getParameter(i.UNMASKED_RENDERER_WEBGL):'unknown'});
    console.log(JSON.stringify({drawnBy,shot:out,stats,baseline,timing,before,evaluated,logs:logs.slice(-8)},null,1));
    const ok=stats&&stats.renderer==='WebGL'&&!stats.errors&&!stats.shaderErrors&&!logs.length;
    const drifted=baseline&&baseline.over&&process.env.CHECK_DIFF!=='warn'&&!gpu;
    if(baseline&&baseline.over)console.log((drifted?'DIFFERS':'warning: differs')+' from tools/baselines/'+name+'.png: '+
      baseline.score+' mean, '+baseline.changedBlocks+' blocks changed (limits '+baseline.limit+', '+baseline.blockLimit+'). If the change is intended: CHECK_UPDATE=1 tools/check.sh');
    process.exitCode=ok&&!drifted?0:1;
    // On GitHub Actions, put the results on the run page as annotations, readable without opening logs.
    const secs='(loaded '+timing.loaded+'s, ready '+timing.ready+'s, shot '+timing.shot+'s)';
    if(!ok)say('error',JSON.stringify({renderer:stats?.renderer,errors:stats?.errorList,shader:stats?.shaderList,logs})+' '+secs);
    if(baseline?.over)say(drifted?'error':'warning','differs from baseline: '+baseline.score+' mean, '+baseline.changedBlocks+' blocks '+secs);
    else if(ok)say('notice','ok'+(baseline?', baseline '+baseline.score+' mean, '+baseline.changedBlocks+' blocks':'')+' '+secs);
  }catch(error){
    // A crash (browser, timeout) still reports what happened and how far it got.
    process.exitCode=1;
    const text='crashed: '+String(error?.message||error).split('\n')[0]+' '+JSON.stringify({timing,logs:logs.slice(-4)});
    console.log(text);say('error',text);
  }finally{
    await browser?.close().catch(()=>{});
  }
})();

// The 3D picture alone, at 640x400 to keep the committed baselines small. Text drawn on the map (lot numbers,
// credits) is left out: fonts differ between machines.
async function shoot3d(page,file,timeout){
  await page.evaluate(async()=>{
    CanvasRenderingContext2D.prototype.fillText=CanvasRenderingContext2D.prototype.strokeText=()=>{};
    if(typeof draw==='function')draw();
    const next=window.OHHold?OHHold.native:requestAnimationFrame;
    await new Promise(done=>next(()=>next(done)));
  });
  await page.addStyleTag({content:'body *{visibility:hidden!important}canvas,#envTint{visibility:visible!important}dialog{display:none!important}'});
  const full='data:image/png;base64,'+(await page.screenshot({timeout})).toString('base64');
  const small=await page.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode();
    const c=document.createElement('canvas');c.width=640;c.height=Math.round(640*img.height/img.width);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return c.toDataURL('image/png').split(',')[1];
  },full);
  require('fs').writeFileSync(file,Buffer.from(small,'base64'));
}

// Mean per-block grey difference between a screenshot and its baseline, decoded and shrunk in the
// browser so no image library is needed.
async function compare(page,shot,name){
  const fs=require('fs'),file=path.join(__dirname,'baselines',name+'.png');
  if(process.env.CHECK_UPDATE==='1'){
    fs.mkdirSync(path.dirname(file),{recursive:true});fs.copyFileSync(shot,file);return {updated:file};
  }
  if(!fs.existsSync(file))return null;
  const url=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
  const limit=+(process.env.CHECK_DIFF_LIMIT||1.5);
  const score=await page.evaluate(async([a,b])=>{
    const grey=async src=>{
      const img=new Image();img.src=src;await img.decode();
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      const g=c.getContext('2d');g.drawImage(img,0,0);
      // Average each block ourselves: the canvas's own shrinking samples a few pixels and varies by machine.
      const d=g.getImageData(0,0,c.width,c.height).data,sum=new Array(4000).fill(0),n=new Array(4000).fill(0);
      for(let y=0,i=0;y<c.height;y++)for(let x=0;x<c.width;x++,i+=4){
        const k=Math.floor(y*50/c.height)*80+Math.floor(x*80/c.width);
        sum[k]+=.299*d[i]+.587*d[i+1]+.114*d[i+2];n[k]++;
      }
      const out=sum.map((v,k)=>v/n[k]);
      return out;
    };
    const [x,y]=await Promise.all([grey(a),grey(b)]);
    let sum=0,blocks=0;
    x.forEach((v,i)=>{const d=Math.abs(v-y[i]);sum+=d;if(d>12)blocks++});
    return {mean:sum/x.length,blocks};
  },[url(shot),url(file)]);
  const blockLimit=+(process.env.CHECK_BLOCK_LIMIT||6);
  return {score:+score.mean.toFixed(2),limit,changedBlocks:score.blocks,blockLimit,
    over:score.mean>limit||score.blocks>blockLimit};
}
