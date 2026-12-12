/* Olde Highlander Explorer: house-interactives.js. Loaded before house-interior.js; classic script sharing global scope.
   Things in the Lot 251 house the visitor can use: lamps, ceiling lights, taps, showers, toilets, TVs, the fridges and more.

   HouseInterior registers one definition per thing when it builds the rooms, and calls update() once per frame:
     HouseInteractives.register({id, label, x, y, z, reach, cone, text(), use(), tick(dt)})
       x,y,z      plan feet, z measured from the first-floor surface (the same space the interior is drawn in)
       reach      how far away (feet) the visitor can use it; cone is the aim tolerance in degrees (default 24)
       text()     the prompt verb, e.g. "Turn on lamp"; return '' to hide the prompt
       use()      the action; tick(dt) animates and returns true while something is still moving
   say(name, line) shows a speech bubble (people in the house use it when the visitor talks to them).
   The visitor aims the view at a thing and presses F (or clicks while the pointer is locked, or taps the prompt).
   State (lamps on or off, doors open) is kept in localStorage so the house stays as it was left; "Tidy house" clears it. */
'use strict';
const HouseInteractives=(()=>{
  const STORE='oh-house-state-v1';
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(STORE)||'{}')||{};}catch{saved={};}
  const defs=new Map();
  const state={target:null,moving:false,time:0,promptKey:'',el:null,label:null};
  const persist=()=>{try{localStorage.setItem(STORE,JSON.stringify(saved));}catch{}};

  // ---- saved state, by id. Undefined means "never touched" (lamps then follow the time of day).
  const get=id=>saved[id];
  const set=(id,value)=>{if(value===undefined)delete saved[id];else saved[id]=value;persist();};
  const reset=()=>{saved={};persist();for(const d of defs.values())d.reset?.();};

  // ---- easing toward a goal at a fixed rate per second; returns the new value
  const approach=(cur,goal,rate,dt)=>cur+Math.sign(goal-cur)*Math.min(Math.abs(goal-cur),rate*dt);
  const smooth=t=>t*t*(3-2*t);

  // ---- small synthesized sounds (no files): click, thunk, chime, soft whoosh
  let audio=null;
  function ctx(){
    if(audio)return audio.state==='closed'?null:audio;
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
    try{audio=new C();}catch{audio=null;}
    return audio;
  }
  function tone(freq,dur,{type='sine',gain=.12,slide=0,delay=0}={}){
    const a=ctx();if(!a)return;
    if(a.state==='suspended')a.resume?.();
    const t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq+slide),t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g).connect(a.destination);o.start(t);o.stop(t+dur+.02);
  }
  function noise(dur,{gain=.08,freq=1800,q=.8,delay=0}={}){
    const a=ctx();if(!a)return;
    if(a.state==='suspended')a.resume?.();
    const n=Math.max(1,Math.floor(a.sampleRate*dur)),buf=a.createBuffer(1,n,a.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
    const t=a.currentTime+delay,src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
    src.buffer=buf;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    src.connect(f).connect(g).connect(a.destination);src.start(t);
  }
  const sfx={
    click:()=>{tone(1900,.03,{type:'square',gain:.05});tone(1200,.05,{type:'square',gain:.04,delay:.025});},
    thunk:()=>{tone(130,.14,{type:'sine',gain:.2,slide:-60});noise(.06,{gain:.05,freq:500});},
    chime:()=>{tone(784,.9,{gain:.1});tone(659,1.1,{gain:.1,delay:.35});},
    whoosh:()=>noise(.5,{gain:.05,freq:900,q:.5}),
    flush:()=>{noise(1.3,{gain:.16,freq:520,q:.5});noise(1.8,{gain:.08,freq:1400,q:.7,delay:.35});tone(70,.5,{gain:.12,slide:-25,delay:.1});}
  };

  // ---- steady sounds (running water, fan, simmer, dishwasher): looped noise through a filter, volume set from outside
  const LOOPS={water:['bandpass',2600,.35],fan:['lowpass',650,.7],sizzle:['highpass',5200,.5],wash:['bandpass',850,.5],
    shower:['bandpass',4200,.3],crowd:['bandpass',1100,.45],show:['bandpass',700,.5]};
  const loops=new Map();
  function loopSet(kind,gain){
    const a=ctx();if(!a||!LOOPS[kind])return;
    let l=loops.get(kind);
    if(!l){
      if(gain<=.001)return;
      const [type,freq,q]=LOOPS[kind],n=a.sampleRate*2,buf=a.createBuffer(1,n,a.sampleRate),d=buf.getChannelData(0);
      for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
      const src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
      src.buffer=buf;src.loop=true;f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0;
      src.connect(f).connect(g).connect(a.destination);src.start();
      l={g};loops.set(kind,l);
    }
    if(a.state==='suspended')a.resume?.();
    l.g.gain.setTargetAtTime(Math.max(0,gain),a.currentTime,.1);
  }
  const silence=()=>{for(const k of loops.keys())loopSet(k,0);};
  // 0..1 by how near the visitor is to a point (and on the same level), for steady sounds
  function proximity(x,y,z){
    const v=state.view;if(!v)return 0;
    if(Math.abs(z-v.floor)>7)return 0;
    const r=Math.hypot(x-v.x,y-v.y,z-v.z);
    return Math.pow(Math.max(0,Math.min(1,1-(r-2)/20)),1.5);
  }
  // while something steady is on, its volume follows the visitor even when no frame is drawing
  const ambients=new Map();let ambientTimer=0;
  function ambient(id,fn){
    if(fn)ambients.set(id,fn);else ambients.delete(id);
    if(ambients.size&&!ambientTimer)ambientTimer=setInterval(()=>{for(const f of ambients.values())f();},250);
    else if(!ambients.size&&ambientTimer){clearInterval(ambientTimer);ambientTimer=0;}
  }

  // ---- registry
  function register(def){defs.set(def.id,def);return def;}
  function clear(){for(const d of defs.values())d.dispose?.();defs.clear();ambients.clear();if(ambientTimer){clearInterval(ambientTimer);ambientTimer=0;}silence();state.target=null;state.view=null;state.promptKey='';hidePrompt();}

  // ---- prompt chip, above the room badge. It is a button so a tap works on touch screens.
  function promptEl(){
    if(state.el)return state.el;
    const style=document.createElement('style');
    style.textContent='.use-prompt{position:fixed;left:50%;bottom:calc(122px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:13;display:flex;gap:8px;align-items:center;'+
      'padding:8px 14px;border:0;border-radius:999px;background:rgba(24,59,49,.92);color:#fff;font:600 14px/1.2 system-ui,sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.3);cursor:pointer;touch-action:manipulation}'+
      '.use-prompt[hidden]{display:none}.use-prompt kbd{font:700 12px/1 system-ui,sans-serif;padding:3px 7px;border-radius:5px;background:#fff;color:#183b31}'+
      '@media(pointer:coarse){.use-prompt kbd{display:none}}';
    document.head.appendChild(style);
    const el=document.createElement('button');
    el.type='button';el.className='use-prompt';el.id='usePrompt';el.hidden=true;
    el.innerHTML='<kbd>F</kbd><span class="up-label"></span>';
    el.addEventListener('pointerdown',e=>e.stopPropagation());
    el.addEventListener('click',e=>{e.preventDefault();use();});
    document.body.appendChild(el);
    state.el=el;state.label=el.querySelector('.up-label');
    return el;
  }
  function hidePrompt(){if(state.el)state.el.hidden=true;state.promptKey='';}
  function showPrompt(text){
    const el=promptEl();
    if(state.promptKey!==text){state.promptKey=text;state.label.textContent=text;}
    el.hidden=false;
  }

  // ---- a speech bubble above the prompt: say(name, line) shows "name: line" for a few seconds
  let bubble=null,bubbleTimer=0;
  function say(name,line){
    if(!bubble){
      const style=document.createElement('style');
      style.textContent='.say-bubble{position:fixed;left:50%;bottom:calc(172px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:13;max-width:min(80vw,420px);'+
        'padding:10px 16px;border-radius:16px;background:#fffdf7;color:#1d2a26;font:500 15px/1.35 system-ui,sans-serif;box-shadow:0 3px 14px rgba(0,0,0,.3);text-align:center;pointer-events:none}'+
        '.say-bubble::after{content:"";position:absolute;left:50%;bottom:-8px;margin-left:-8px;border:8px solid transparent;border-bottom:0;border-top-color:#fffdf7}'+
        '.say-bubble b{color:#183b31}.say-bubble[hidden]{display:none}';
      document.head.appendChild(style);
      bubble=document.createElement('div');bubble.className='say-bubble';bubble.id='sayBubble';bubble.setAttribute('role','status');bubble.hidden=true;
      document.body.appendChild(bubble);
    }
    bubble.innerHTML='';
    const b=document.createElement('b');b.textContent=name+': ';
    bubble.append(b,document.createTextNode(line));bubble.hidden=false;
    tone(520,.12,{type:'triangle',gain:.06});tone(440,.16,{type:'triangle',gain:.05,delay:.11});   // a short "mm-hm"
    clearTimeout(bubbleTimer);bubbleTimer=setTimeout(()=>{bubble.hidden=true;},4000);
  }
  const hush=()=>{if(bubble)bubble.hidden=true;clearTimeout(bubbleTimer);};

  // ---- aiming: the thing closest to the line of sight, within reach and the aim cone
  // v: {active, x, y, z (eye height, plan feet), yaw, pitch, level z}. pitch is positive when looking down.
  function aim(v){
    const fx=Math.sin(v.yaw)*Math.cos(v.pitch),fy=Math.cos(v.yaw)*Math.cos(v.pitch),fz=-Math.sin(v.pitch);
    let best=null,bestScore=Infinity;
    for(const d of defs.values()){
      if(Math.abs(d.z-v.floor)>7)continue;            // another level
      const dx=d.x-v.x,dy=d.y-v.y,dz=d.z-v.z,r=Math.hypot(dx,dy,dz);
      if(r>(d.reach??4.5))continue;
      const cos=r<.01?1:(dx*fx+dy*fy+dz*fz)/r;
      const ang=Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI;
      // a thing that is close fills more of the view: allow a wider cone the nearer it is
      const cone=(d.cone??24)+Math.max(0,3-r)*6;
      if(ang>cone)continue;
      const score=ang+r*1.5;
      if(score<bestScore&&(d.text?.()||'')!==''){bestScore=score;best=d;}
    }
    return best;
  }

  // per frame (from HouseInterior.sync). Returns true while something is animating, so the renderer keeps drawing.
  function update(v){
    const now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-(state.time||now)));state.time=now;
    let moving=false;
    for(const d of defs.values())if(d.tick&&d.tick(dt))moving=true;
    state.moving=moving;
    const had=state.view;state.view=v&&v.active?v:null;
    if(!v||!v.active){
      state.target=null;hidePrompt();
      if(had){silence();hush();for(const d of defs.values())d.leave?.();}   // left the house: taps and burners switch off
      return moving;
    }
    const t=aim(v);
    state.target=t;
    if(t)showPrompt(t.text());else hidePrompt();
    return moving;
  }

  function use(){
    const t=state.target;if(!t)return false;
    t.use();
    // refresh the prompt wording straight away ("Turn on" becomes "Turn off")
    if(state.el&&!state.el.hidden)state.label.textContent=state.promptKey=t.text()||'';
    if(!t.text?.())hidePrompt();
    return true;
  }

  return {register,clear,update,use,say,get,set,reset,approach,smooth,sfx,tone,noise,loopSet,proximity,ambient,
    target:()=>state.target?state.target.id:null,
    moving:()=>state.moving,
    list:()=>[...defs.values()].map(d=>({id:d.id,label:d.label||d.id,x:d.x,y:d.y,z:d.z,text:d.text?.()||''})),
    // check mode and tests: use a thing by id from anywhere
    useById:id=>{const d=defs.get(id);if(!d)return false;d.use();return true;}};
})();
