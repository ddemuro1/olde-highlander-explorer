/* Olde Highlander Explorer: device.js. Loaded before app-core.js by index.html; classic script sharing global scope.
   Picks a graphics level that suits the device, explains a fall back to Classic, and keeps a few counters
   in this browser's localStorage (key fieldplan-health-v1) so load and fallback problems are visible.
   Nothing here is sent anywhere: no network calls, no identifiers, no third-party code.
   Open the report with ?perf=1 or the "Details" link on the notice. */
'use strict';
const OHDevice=(()=>{
  const KEY='fieldplan-health-v1',LEVELS=['high','balanced','light','classic'];
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){saved={}}
  const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved))}catch(e){}};
  const num=n=>Math.round(n*10)/10;
  const select=()=>document.getElementById('graphics');

  // What can this browser draw with? Probe once, then release the probe context.
  function probe(){
    const out={webgl:'none',renderer:''};
    try{
      const c=document.createElement('canvas');
      let gl=c.getContext('webgl2',{failIfMajorPerformanceCaveat:true})||c.getContext('webgl',{failIfMajorPerformanceCaveat:true});
      if(gl)out.webgl='ok';
      else{
        gl=document.createElement('canvas').getContext('webgl')||document.createElement('canvas').getContext('experimental-webgl');
        if(gl)out.webgl='software';
      }
      if(gl){
        const info=gl.getExtension('WEBGL_debug_renderer_info');
        out.renderer=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)).slice(0,60);
        out.maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    }catch(e){out.webgl='none'}
    return out;
  }
  const gpu=probe();
  const nav=navigator,conn=nav.connection||{};
  const phone=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=600;
  const profile={
    memoryGB:nav.deviceMemory||null,cores:nav.hardwareConcurrency||null,phone,
    dpr:devicePixelRatio||1,saveData:!!conn.saveData,webgl:gpu.webgl,renderer:gpu.renderer,
    viewport:innerWidth+'x'+innerHeight
  };
  const weak=gpu.webgl==='software'||profile.saveData||(profile.memoryGB&&profile.memoryGB<=4)||(profile.cores&&profile.cores<=4)||
    (phone&&!(profile.memoryGB>=8));
  // Phones that do not say how much memory they have (Safari) get Light too: Balanced holds about 200 MB of textures.
  const autoLevel=gpu.webgl==='none'?'classic':weak?'light':'balanced';

  // A previous load that never reached a first 3D frame (no pagehide) is treated as a crash: step down once.
  if(saved.building){
    saved.crashes=(saved.crashes||0)+1;
    const at=LEVELS.indexOf(saved.building.level);
    saved.cap=LEVELS[Math.min(LEVELS.length-1,Math.max(at,0)+1)];
    saved.crashNote=true;
    delete saved.building;
  }
  saved.loads=(saved.loads||0)+1;

  // The player's own pick lives in the existing key the Settings menu writes.
  let choice=null;
  try{choice=JSON.parse(localStorage.getItem('fieldplan-game-graphics'))}catch(e){}
  if(!LEVELS.includes(choice)||choice==='balanced'&&!localStorage.getItem('fieldplan-game-graphics'))choice=null;
  let level=choice||autoLevel;
  const capIdx=saved.cap?LEVELS.indexOf(saved.cap):-1;
  if(capIdx>LEVELS.indexOf(level))level=LEVELS[capIdx];
  if(gpu.webgl==='none')level='classic';
  store();

  const events=[];
  const log=(kind,detail)=>{
    const e={kind,detail:String(detail||'').slice(0,160),at:new Date().toISOString().slice(0,16).replace('T',' ')};
    events.push(e);
    (saved.events=(saved.events||[])).push(e);
    saved.events=saved.events.slice(-8);
    store();
  };

  // ---------- notice and report ----------
  let box,panel;
  function style(){
    if(document.getElementById('deviceStyle'))return;
    const s=document.createElement('style');s.id='deviceStyle';
    s.textContent='#gfxNotice{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 56px);z-index:60;max-width:460px;margin:0 auto;'+
      'padding:10px 12px;border-radius:12px;background:#fffbe9;color:#26302b;border:1px solid #b9a96a;font:14px/1.35 system-ui,sans-serif;box-shadow:0 6px 20px #0004}'+
      '#gfxNotice p{margin:0 0 8px}#gfxNotice .row{display:flex;gap:8px;flex-wrap:wrap}'+
      '#gfxNotice button,#gfxPanel button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #6b7d64;background:#fff;color:#183b31;font:600 14px system-ui,sans-serif}'+
      '#gfxPanel{position:fixed;inset:auto 8px 8px 8px;max-height:70vh;overflow:auto;z-index:61;max-width:520px;margin:0 auto;padding:12px;border-radius:12px;'+
      'background:#10201b;color:#e8f1ea;font:12px/1.4 ui-monospace,Consolas,monospace;box-shadow:0 6px 24px #0007}'+
      '#gfxPanel h2{margin:0 0 6px;font:700 14px system-ui,sans-serif}#gfxPanel pre{white-space:pre-wrap;margin:0 0 8px}'+
      '#gfxPanel .row{display:flex;gap:8px;flex-wrap:wrap}';
    document.head.append(s);
  }
  function notice(text,actions=[]){
    const show=()=>{
      style();box?.remove();
      box=document.createElement('div');box.id='gfxNotice';box.setAttribute('role','status');
      const p=document.createElement('p');p.textContent=text;box.append(p);
      const row=document.createElement('div');row.className='row';
      for(const [label,fn] of [...actions,['Details',()=>report(true)],['OK',()=>box.remove()]]){
        const b=document.createElement('button');b.type='button';b.textContent=label;
        b.onclick=()=>{fn();if(label!=='Details')box?.remove()};row.append(b);
      }
      box.append(row);document.body.append(box);
    };
    if(document.body)show();else addEventListener('DOMContentLoaded',show,{once:true});
  }
  function reportText(){
    const nv=performance.getEntriesByType('navigation')[0];
    return [
      'Everything here stays on this device.',
      'Graphics now: '+(select()?.value||level)+(saved.cap?' (limited to '+saved.cap+' after a problem)':'')+(choice?', your choice: '+choice:''),
      'Device: '+[profile.phone?'phone':'computer',profile.memoryGB?profile.memoryGB+' GB memory':'memory unknown',(profile.cores||'?')+' cores','pixel ratio '+num(profile.dpr),profile.viewport].join(', '),
      '3D: '+gpu.webgl+(gpu.renderer?' ('+gpu.renderer+')':''),
      'This load: page ready '+(nv?Math.round(nv.domContentLoadedEventEnd):'?')+' ms, 3D ready '+(this_.ready?Math.round(this_.ready)+' ms (build '+Math.round(this_.build)+' ms)':'not yet'),
      'Walking: '+(frames.n?num(1000/frames.median)+' fps typical, '+num(1000/frames.p95)+' fps slowest 5% ('+frames.n+' frames)':'not sampled yet'),
      'Last 3D ready times: '+((saved.ready||[]).join(', ')||'none')+' ms',
      'Loads '+saved.loads+', crashes '+(saved.crashes||0)+', fallbacks '+(saved.fallbacks||0)+', lost contexts '+(saved.lost||0)+', slow switches '+(saved.slow||0),
      'Recent events:',...(saved.events||[]).map(e=>' '+e.at+' '+e.kind+(e.detail?': '+e.detail:''))
    ].filter(Boolean).join('\n');
  }
  function report(open=true){
    panel?.remove();panel=null;
    if(!open)return;
    style();
    panel=document.createElement('div');panel.id='gfxPanel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Device report');
    const h=document.createElement('h2');h.textContent='Device report';
    const pre=document.createElement('pre');pre.textContent=reportText();
    const row=document.createElement('div');row.className='row';
    const add=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;row.append(b)};
    add('Copy',()=>navigator.clipboard?.writeText(pre.textContent).catch(()=>{}));
    add('Reset counters',()=>{saved={loads:1};store();pre.textContent=reportText()});
    add('Try full 3D again',()=>{delete saved.cap;delete saved.crashes;store();location.reload()});
    add('Close',()=>report(false));
    panel.append(h,pre,row);document.body.append(panel);
  }

  // ---------- build timing and failures ----------
  const this_={ready:0,build:0};
  let buildStarted=0;
  const frames={n:0,median:16.7,p95:16.7};
  const api={
    profile,gpu,get level(){return level},lightGfx:()=>select()?.value==='light',
    // True when the graphics Light level (or a software renderer) wants cheaper textures and fewer instances.
    buildStart(){
      buildStarted=performance.now();
      if(!saved.building){saved.building={level:select()?.value||level,at:Date.now()};store()}
    },
    buildDone(){
      const now=performance.now();
      this_.build=now-buildStarted;
      if(!this_.ready){
        this_.ready=now;
        saved.ready=[...(saved.ready||[]),Math.round(now)].slice(-8);
      }
      delete saved.building;store();
    },
    fallback(reason,error){
      saved.fallbacks=(saved.fallbacks||0)+1;
      log('fallback',reason+(error?': '+(error.message||error):''));
      delete saved.building;
      notice(gpu.webgl==='none'
        ?'This device can’t show the 3D view, so you’re seeing Classic, a lighter drawing of the same neighborhood. Everything still works.'
        :'The 3D view ran into a problem on this device, so you’re seeing Classic, a lighter drawing of the same neighborhood. Everything still works.',
        gpu.webgl==='none'?[]:[['Try 3D again',()=>{const s=select();s.value='light';s.onchange?.()}]]);
    },
    contextLost(){
      saved.lost=(saved.lost||0)+1;log('context-lost','');
      delete saved.building;
      notice('The phone paused the 3D view, which happens when memory runs short. Showing Classic for now.',
        [['Try 3D again',()=>{const s=select();s.value='light';s.onchange?.()}]]);
    },
    // The player picked a level: remember it, and lift any automatic limit if they went above it.
    chose(value){
      choice=value;
      try{localStorage.setItem('fieldplan-game-graphics',JSON.stringify(value))}catch(e){}
      if(saved.cap&&LEVELS.indexOf(value)<LEVELS.indexOf(saved.cap)){delete saved.cap;store()}
    },
    report
  };

  // Walking smoothness: sample frame gaps while the explorer is moving.
  const gaps=[];let lastT=0,slowRun=0,switched=false;
  function sample(t){
    requestAnimationFrame(sample);
    const dt=t-lastT;lastT=t;
    const walking=typeof walkView!=='undefined'&&walkView.active&&document.visibilityState==='visible';
    if(!walking||dt>1000||dt<=0){slowRun=0;return}
    gaps.push(dt);if(gaps.length>300)gaps.shift();
    if(gaps.length%30===0){
      const s=[...gaps].sort((a,b)=>a-b);
      frames.n=s.length;frames.median=s[s.length>>1];frames.p95=s[Math.floor(s.length*.95)];
    }
    // Two seconds below about 18 fps: move down one level, once per visit, and say so.
    slowRun=dt>55?slowRun+1:0;
    const now=select()?.value;
    if(!switched&&slowRun>=36&&(now==='high'||now==='balanced')){
      switched=true;saved.slow=(saved.slow||0)+1;
      const next=now==='high'?'balanced':'light';
      saved.cap=next;log('slow',now+' to '+next);
      const s=select();s.value=next;s.onchange?.();
      notice('The 3D view was running slowly, so we switched to '+(next==='light'?'Light':'Balanced')+' graphics. You can change this under Controls, 3D graphics.');
    }
  }
  requestAnimationFrame(sample);

  addEventListener('pagehide',()=>{if(saved.building){delete saved.building;store()}});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&saved.building){delete saved.building;store()}});
  addEventListener('error',e=>{log('error',e.message)});

  // Apply the chosen level as soon as the page has its menu, before the first draw.
  const apply=()=>{
    const s=select();if(!s)return;
    if(s.value!==level)s.value=level;
    s.addEventListener('change',()=>api.chose(s.value));
    if(saved.crashNote){
      delete saved.crashNote;store();
      notice('The 3D view didn’t finish loading last time, so we started with '+(level==='classic'?'Classic':level==='light'?'Light':'a lower')+' graphics to keep things steady.');
    }else if(gpu.webgl==='none')api.fallback('no WebGL');
    else if(gpu.webgl==='software')log('software-renderer',gpu.renderer);
    if(/[?&]perf=1(?:&|$)/.test(location.search))report(true);
  };
  if(document.getElementById('graphics'))apply();else addEventListener('DOMContentLoaded',apply,{once:true});
  return api;
})();
