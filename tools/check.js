// Screenshots the Explorer's 3D view in ?check mode, with software WebGL, and prints its status badge figures.
// Usually run through tools/check.sh, which serves site/ first. Direct use:
//   CHECK_URL=http://127.0.0.1:8765/index.html node tools/check.js <name> "<query>"
// Optional: CHECK_DIR (where PNGs go, default shots/), CHECK_WAIT (ms after ready, default 3000),
// CHECK_BEFORE / CHECK_EVAL (a JS expression to run in the page before / after the screenshot).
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
  console.log(JSON.stringify({shot:out,stats,before,evaluated,logs:logs.slice(-8)},null,1));
  await browser.close();
  const ok=stats&&stats.renderer==='WebGL'&&!stats.errors&&!stats.shaderErrors&&!logs.length;
  process.exitCode=ok?0:1;
})();
