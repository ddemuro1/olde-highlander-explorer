// Screenshots the Explorer's 3D view in ?check mode, with software WebGL, and prints its status badge figures.
// Usually run through tools/check.sh, which serves site/ first. Direct use:
//   CHECK_URL=http://127.0.0.1:8765/index.html node tools/check.js <name> "<query>"
// Optional: CHECK_DIR (where PNGs go, default shots/), CHECK_WAIT (ms after ready, default 3000),
// CHECK_BEFORE / CHECK_EVAL (a JS expression to run in the page before / after the screenshot).
// Baselines: when tools/baselines/<name>.png exists, the screenshot is compared with it (shrunk to 80x50
// grey blocks, header and badge masked): baseline.score is the mean difference (0-255) and
// baseline.changedBlocks counts blocks that changed by more than 12, which catches a small object (one
// car) changing. Over either limit (CHECK_DIFF_LIMIT, default 1.5; CHECK_BLOCK_LIMIT, default 6) the run
// fails, or only warns with CHECK_DIFF=warn.
// CHECK_UPDATE=1 saves the screenshot as the new baseline instead.
const path=require('path');
const {chromium}=require('playwright');
(async()=>{
  const [name='check',query='']=process.argv.slice(2);
  const base=process.env.CHECK_URL||'http://127.0.0.1:8765/index.html';
  const dir=process.env.CHECK_DIR||path.join(__dirname,'..','shots');
  require('fs').mkdirSync(dir,{recursive:true});
  // SwiftShader gives real WebGL without a GPU; the app then picks Light graphics unless graphics= is set.
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
  const logs=[];
  page.on('pageerror',e=>logs.push('pageerror: '+e.message));
  page.on('console',m=>{if(m.type()==='error')logs.push('console: '+m.text().slice(0,300))});
  await page.goto(base+'?check&'+query);
  try{await page.waitForFunction(()=>window.OHCheck&&window.OHCheck.ready,null,{timeout:90000})}
  catch{logs.push('timed out waiting for the check to be ready')}
  await page.waitForTimeout(+(process.env.CHECK_WAIT||3000));
  const before=process.env.CHECK_BEFORE?await page.evaluate(process.env.CHECK_BEFORE).catch(e=>'error: '+e.message):undefined;
  const out=path.join(dir,name+'.png');
  await page.screenshot({path:out});
  const stats=await page.evaluate(()=>window.OHCheck?{...window.OHCheck.stats(),
    errorList:window.OHCheck.errors.slice(-5),shaderList:window.OHCheck.shaderErrors.slice(-3)}:null);
  const evaluated=process.env.CHECK_EVAL?await page.evaluate(process.env.CHECK_EVAL).catch(e=>'error: '+e.message):undefined;
  const baseline=await compare(page,out,name);
  console.log(JSON.stringify({shot:out,stats,baseline,before,evaluated,logs:logs.slice(-8)},null,1));
  await browser.close();
  const ok=stats&&stats.renderer==='WebGL'&&!stats.errors&&!stats.shaderErrors&&!logs.length;
  const drifted=baseline&&baseline.over&&process.env.CHECK_DIFF!=='warn';
  if(baseline&&baseline.over)console.log((drifted?'DIFFERS':'warning: differs')+' from tools/baselines/'+name+'.png: '+
    baseline.score+' mean, '+baseline.changedBlocks+' blocks changed (limits '+baseline.limit+', '+baseline.blockLimit+'). If the change is intended: CHECK_UPDATE=1 tools/check.sh');
  process.exitCode=ok&&!drifted?0:1;
  // On GitHub Actions, put the reasons on the run page as annotations, readable without opening logs.
  if(process.env.GITHUB_ACTIONS){
    const say=(level,text)=>console.log('::'+level+' title=check '+name+'::'+String(text).replace(/\r?\n/g,' ').slice(0,900));
    if(!ok)say('error',JSON.stringify({renderer:stats?.renderer,errors:stats?.errorList,shader:stats?.shaderList,logs}));
    if(baseline?.over)say(drifted?'error':'warning','differs from baseline: '+baseline.score+' mean, '+baseline.changedBlocks+' blocks');
    else if(baseline)say('notice','baseline ok: '+baseline.score+' mean, '+baseline.changedBlocks+' blocks');
  }
})();

// Mean per-block grey difference between a screenshot and its baseline, decoded and shrunk in the
// browser so no image library is needed. Moving pixels (fps figure, header) are masked out.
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
      const c=document.createElement('canvas');c.width=80;c.height=50;
      const g=c.getContext('2d');g.drawImage(img,0,0,80,50);
      const w=img.width,h=img.height;g.fillStyle='#000';
      g.fillRect(0,0,80,Math.ceil(70/h*50));g.fillRect(Math.floor(990/w*80),0,80,Math.ceil(200/h*50));
      const d=g.getImageData(0,0,80,50).data,out=[];
      for(let i=0;i<d.length;i+=4)out.push(.299*d[i]+.587*d[i+1]+.114*d[i+2]);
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
