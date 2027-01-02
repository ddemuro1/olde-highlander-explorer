#!/usr/bin/env node
/* Opens table tennis the way a visitor does, from the Games menu of the plain page (software WebGL, painting skipped):
   node tools/table-tennis-menu.js [--size 1280x800]   Saves shots/tt-menu-*.png. Exit 1 when a check fails. */
const path=require('path'),fs=require('fs'),http=require('http'),{chromium}=require('playwright');
const i=process.argv.indexOf('--size'),size=i<0?'1280x800':process.argv[i+1],[w,h]=size.split('x').map(Number),site=path.join(__dirname,'..','site'),out=path.join(__dirname,'..','shots');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp'};
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const server=http.createServer((q,r)=>{const f=path.join(site,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d);});}).listen(0,'127.0.0.1');
  await new Promise(d=>server.once('listening',d));
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  let bad=0;const ok=(n,p,i='')=>{console.log((p?'ok   ':'FAIL ')+n+(i!==''?'  '+i:''));if(!p)bad++;},errors=[];
  try{
    const page=await browser.newPage({viewport:{width:w,height:h}});page.setDefaultTimeout(30000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements'])WebGL2RenderingContext.prototype[n]=()=>{};});
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForSelector('#welcomeGames');
    const graphics=v=>page.evaluate(v=>{$('graphics').value=v;gpuFailed=false;},v);
    await graphics('light');
    await page.screenshot({path:path.join(out,`tt-menu-welcome-${size}.png`)});
    await page.click('#welcomeGames');await page.waitForSelector('[data-activity=table]');
    await page.screenshot({path:path.join(out,`tt-menu-games-${size}.png`)});
    await page.click('[data-activity=table]');await page.waitForFunction(()=>TableTennisGame.active());
    ok('the Games menu opens the match',true);
    await page.click('#ttDialog [data-do=exit]');
    ok('leaving puts the visitor by the table in the basement',await page.evaluate(()=>!TableTennisGame.active()&&walkView.active&&HouseInterior.state().level==='basement'&&HouseInteractives.list().some(t=>t.text==='Play table tennis')));
    // again from inside the walk, with the design that has no table
    await page.evaluate(()=>{BasementDesign.setDesign('asbuilt');activityMenu();});
    await page.click('[data-activity=table]');await page.waitForFunction(()=>TableTennisGame.active());
    ok('"As built" gets a furnished design',await page.evaluate(()=>BasementDesign.mode()!=='asbuilt'),await page.evaluate(()=>BasementDesign.mode()));
    await page.click('#ttDialog [data-do=exit]');
    await graphics('classic');await page.evaluate(()=>activityMenu());await page.click('[data-activity=table]');await page.waitForTimeout(400);
    ok('Classic graphics explains instead',await page.evaluate(()=>!TableTennisGame.active()&&!$('dialog').open&&/needs 3D graphics/.test(document.body.innerText)));
    ok('no errors',!errors.length,errors.slice(0,4).join(' | '));
  }catch(e){ok('ran to the end',false,e.message.split('\n')[0]+' '+errors.join(' | '));}
  finally{await browser.close();server.close();}
  process.exit(bad?1:0);
})();
