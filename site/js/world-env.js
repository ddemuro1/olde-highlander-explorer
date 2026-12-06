/* Olde Highlander Explorer: world-env.js. Loaded in order by index.html; classic script sharing global scope.
   Shared time-of-day and weather state. Other code reads it with WorldEnv.get() and never needs to know
   how it is chosen. Fields of the snapshot (all numbers unless noted):
     hour        0-24 clock hour being shown (local time unless set or running)
     sunAlt/sunAz  degrees above the horizon / compass bearing (0 = north, 90 = east); same for moonAlt/moonAz
     day         0 (night) to 1 (full daylight)       night   0 (day) to 1 (full dark)
     dusk        0-1, strongest at sunrise and sunset
     weather     'clear' | 'cloudy' | 'rain' | 'fog' | 'snow' (the one in effect; 'auto' is resolved)
     cloud, rain, snow, fog   0-1 amounts (they ease toward the new weather over a few seconds)
     wet, snowCover           0-1 ground wetness and snow cover
     lightsOn    true when streetlights, window lights and headlights should be on
     headlights  true when vehicles should show headlights (also in heavy rain or fog by day)
     reduced     true when the reduced-effects option or the system's reduced-motion setting is on
   The sun and moon follow a real solar calculation for the neighborhood's latitude and the current date.
   Saved in this browser under fieldplan-world-env-v1; the key is new, so older saves are untouched. */
'use strict';
const WorldEnv=(()=>{
  const key='fieldplan-world-env-v1';
  const latitude=43.01,longitude=-88.49; // Oconomowoc, Wisconsin area
  const kinds=['clear','cloudy','rain','fog','snow'];
  const clocks=['live','fixed','run'];
  const hoursPerSecond=1/12; // "let it run": one clock hour every 12 seconds
  const rad=Math.PI/180,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
  // Target amounts per weather; the snapshot eases toward them.
  const targets={
    clear:{cloud:.04,rain:0,snow:0,fog:0,wet:0,cover:0},
    cloudy:{cloud:.8,rain:0,snow:0,fog:.1,wet:0,cover:0},
    rain:{cloud:1,rain:1,snow:0,fog:.35,wet:1,cover:0},
    fog:{cloud:.6,rain:0,snow:0,fog:1,wet:.25,cover:0},
    snow:{cloud:.9,rain:0,snow:1,fog:.45,wet:.1,cover:1}
  };
  let prefs={clock:'live',hour:12,weather:'clear',reduced:false,runFrom:12,runAt:0};
  const listeners=new Set();
  let cache=null,cacheStamp=-1,eased={...targets.clear},easedStamp=0,easedWeather='clear';

  function load(){
    let saved=null;
    try{saved=JSON.parse(localStorage.getItem(key))}catch{}
    if(saved&&typeof saved==='object'){
      if(clocks.includes(saved.clock))prefs.clock=saved.clock;
      if(Number.isFinite(saved.hour))prefs.hour=((saved.hour%24)+24)%24;
      if(saved.weather==='auto'||kinds.includes(saved.weather))prefs.weather=saved.weather;
      prefs.reduced=saved.reduced===true;
      prefs.runFrom=prefs.hour;
    }
    // ?time=21:30&weather=snow previews a look without saving it (handy for sharing a link or checking a state).
    try{
      const query=new URLSearchParams(location.search),time=/^(\d{1,2})(?::(\d{2}))?$/.exec(query.get('time')||'');
      if(time&&+time[1]<24){prefs.clock='fixed';prefs.hour=+time[1]+(+time[2]||0)/60}
      const weather=query.get('weather');
      if(weather==='auto'||kinds.includes(weather))prefs.weather=weather;
      if(query.get('reduced')==='1')prefs.reduced=true;
    }catch{}
    // A saved "run" restarts from the saved hour rather than guessing how long the page was closed.
    prefs.runAt=Date.now();
    const start=resolveWeather(new Date());
    eased={...targets[start]};easedWeather=start;
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify({v:1,clock:prefs.clock,hour:Math.round(prefs.hour*60)/60,
      weather:prefs.weather,reduced:prefs.reduced}))}catch{}
  }

  // ---- solar position (NOAA-style approximation, good to about a degree) ----
  function dayOfYear(date){return Math.floor((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,0))/864e5)}
  function sunAt(hour,date){
    const n=dayOfYear(date),g=2*Math.PI/365*(n-1+(hour-12)/24);
    const decl=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
    const angle=(hour-12)*15*rad,lat=latitude*rad;
    const sinAlt=Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(angle);
    const alt=Math.asin(clamp(sinAlt,-1,1));
    const cosAz=(Math.sin(decl)-Math.sin(alt)*Math.sin(lat))/(Math.cos(alt)*Math.cos(lat)||1e-6);
    let az=Math.acos(clamp(cosAz,-1,1))/rad;
    if(angle>0)az=360-az; // afternoon: west of south
    az=(az+360)%360; // measured from north, clockwise
    return {alt:alt/rad,az};
  }
  // Moon: roughly opposite the sun at full moon, beside it at new moon; phase from the date.
  function moonPhase(date){
    const synodic=29.530588,known=Date.UTC(2000,0,6,18,14);
    return (((date.getTime()-known)/864e5)%synodic+synodic)%synodic/synodic; // 0 new, .5 full
  }
  function moonAt(hour,date){
    const phase=moonPhase(date),sun=sunAt(hour,date);
    const offset=phase*360; // degrees the moon trails the sun in the sky
    const h=hour-offset/15;
    const opposite=sunAt(((h%24)+24)%24,date);
    return {alt:opposite.alt,az:opposite.az,phase,lit:.5-.5*Math.cos(phase*2*Math.PI)};
  }
  // Sunrise and sunset hours for a date, by scanning the day.
  function sunTimes(date=new Date()){
    let rise=null,set=null,previous=sunAt(0,date).alt;
    for(let m=1;m<=1440;m++){
      const alt=sunAt(m/60%24,date).alt;
      if(previous<0&&alt>=0&&rise===null)rise=m/60;
      if(previous>=0&&alt<0&&set===null)set=m/60;
      previous=alt;
    }
    return {rise:rise??6,set:set??18};
  }

  // ---- weather: "auto" picks by season, the same all day, so a visit does not flicker ----
  // Wisconsin: snow is likely December-February and possible in March and November; rain from April to
  // October; fog most often in spring and fall mornings. These odds are illustrative, not climate data.
  function resolveWeather(date){
    if(prefs.weather!=='auto')return prefs.weather;
    const month=date.getMonth()+1,day=dayOfYear(date);
    let seed=(day*2654435761+date.getFullYear()*40503)>>>0;
    seed=(seed^(seed>>>15))*2246822519>>>0;seed=(seed^(seed>>>13))>>>0;
    const roll=(seed%1000)/1000;
    const odds=month===12||month<=2?{snow:.3,cloudy:.3,fog:.06,rain:0}
      :month===3||month===11?{snow:.12,rain:.2,cloudy:.3,fog:.08}
      :month===4||month===10?{rain:.28,cloudy:.25,fog:.1,snow:0}
      :{rain:.2,cloudy:.2,fog:.04,snow:0};
    let sum=0;
    for(const kind of ['snow','rain','fog','cloudy']){sum+=odds[kind];if(roll<sum)return kind}
    return 'clear';
  }
  const wisconsinWinter=date=>{const m=date.getMonth()+1;return m===12||m<=2};

  function currentHour(now){
    if(prefs.clock==='fixed')return prefs.hour;
    if(prefs.clock==='run')return (((prefs.runFrom+(now-prefs.runAt)/1000*hoursPerSecond)%24)+24)%24;
    const d=new Date(now);return d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;
  }
  const systemReduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};

  function compute(now){
    const date=new Date(now),hour=currentHour(now);
    const kind=resolveWeather(date);
    // Ease the amounts toward the target (about 3 seconds); snow cover builds and melts more slowly.
    const dt=clamp((now-easedStamp)/1000,0,1);easedStamp=now;
    const goal={...targets[kind]};
    // In Wisconsin winter, old snow stays on the ground under auto weather even on a clear day.
    if(prefs.weather==='auto'&&wisconsinWinter(date)&&kind!=='rain')goal.cover=Math.max(goal.cover,.85);
    for(const name of Object.keys(goal)){
      const rate=name==='cover'?.35:name==='wet'?.5:1.1;
      const delta=goal[name]-eased[name],step=rate*dt;
      eased[name]=Math.abs(delta)<=step?goal[name]:eased[name]+Math.sign(delta)*step;
    }
    easedWeather=kind;
    const sun=sunAt(hour,date),moon=moonAt(hour,date);
    const cloud=eased.cloud,dim=1-.62*cloud-.12*eased.fog;
    const day=smooth(-5,9,sun.alt),night=1-smooth(-17,-3,sun.alt);
    const dusk=Math.max(0,1-Math.abs(sun.alt-1)/9)*(1-.6*cloud);
    const lightsOn=night>.4||(day<.35&&sun.alt<2);
    const reduced=prefs.reduced||systemReduced.matches;
    return {hour,date:now,sunAlt:sun.alt,sunAz:sun.az,moonAlt:moon.alt,moonAz:moon.az,moonLit:moon.lit,
      day,night,dusk,dim,weather:kind,cloud,rain:eased.rain,snow:eased.snow,fog:eased.fog,
      wet:Math.max(eased.wet,eased.rain),snowCover:eased.cover,lightsOn,
      headlights:night>.3||(eased.rain>.5||eased.fog>.6)&&day<.9||day<.25,
      clock:prefs.clock,mode:prefs.weather,reduced,season:wisconsinWinter(date)?'winter':'other'};
  }
  function get(){
    const now=Date.now();
    if(!cache||now-cacheStamp>=120){cache=compute(now);cacheStamp=now}
    return cache;
  }
  function invalidate(){cache=null;cacheStamp=-1}
  function set(patch,quiet){
    const next={...prefs};
    if(patch.clock&&clocks.includes(patch.clock)){
      next.clock=patch.clock;
      if(patch.clock==='run'){next.runFrom=Number.isFinite(patch.hour)?patch.hour:currentHour(Date.now());next.runAt=Date.now()}
      if(patch.clock==='fixed'&&!Number.isFinite(patch.hour))next.hour=currentHour(Date.now());
    }
    if(Number.isFinite(patch.hour)){
      next.hour=((patch.hour%24)+24)%24;
      if(next.clock==='run'){next.runFrom=next.hour;next.runAt=Date.now()}
    }
    if(patch.weather==='auto'||kinds.includes(patch.weather))next.weather=patch.weather;
    if(typeof patch.reduced==='boolean')next.reduced=patch.reduced;
    prefs=next;
    // Easing from a fresh weather choice starts at once, so the control feels responsive.
    invalidate();
    if(!quiet){save();for(const fn of listeners)try{fn(get())}catch{}}
    return get();
  }
  function subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}
  // True while something visible changes without user input, so the 3D view should keep redrawing.
  function animating(){
    const s=get();
    return !s.reduced&&(prefs.clock==='run'||s.rain>.02||s.snow>.02);
  }
  // Effect budget 0-1 for particles: phones and Balanced graphics get fewer; Classic gets few.
  function quality(){
    const s=get();
    if(s.reduced)return .3;
    const g=typeof document!=='undefined'?document.getElementById('graphics')?.value:'balanced';
    const small=typeof innerWidth==='number'&&Math.min(innerWidth,innerHeight||innerWidth)<700;
    return (g==='high'?1:g==='classic'?.35:.65)*(small?.6:1);
  }
  const pad=n=>String(n).padStart(2,'0');
  function clockText(hour=get().hour){
    const total=Math.round(hour*60)%1440,h=Math.floor(total/60),m=total%60;
    return ((h+11)%12+1)+':'+pad(m)+' '+(h<12?'AM':'PM');
  }
  const weatherNames={clear:'Clear',cloudy:'Cloudy',rain:'Rain',fog:'Fog',snow:'Snow',auto:'Auto (by season)'};
  const weatherIcons={clear:'☀',cloudy:'☁',rain:'☂',fog:'≋',snow:'❄'};
  function label(){
    const s=get();
    return (s.night>.5?'☾':s.dusk>.35?'◐':weatherIcons[s.weather])+' '+clockText(s.hour)+' · '+weatherNames[s.weather];
  }

  // ---- colors shared by every renderer ----
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const hex=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255];
  const css=c=>'#'+c.map(v=>pad(Math.round(clamp(v,0,1)*255).toString(16))).join('');
  const nightSky=hex(0x0b1630),nightHorizon=hex(0x1e2c4d),duskTop=hex(0x41567f),duskHorizon=hex(0xe9a073);
  const grey=hex(0x9aa3aa),snowSky=hex(0xc9ced4),nightFog=hex(0x151f38);
  // Sky and fog colors from the base daytime palette (hex numbers or css strings).
  function skyColors(topCss,horizonCss,fogHex){
    const s=get(),parse=c=>typeof c==='string'?hex(parseInt(c.slice(1,7),16)):hex(c);
    let top=parse(topCss),horizon=parse(horizonCss),fog=parse(fogHex);
    const overcast=Math.max(s.cloud*.75,s.rain*.3,s.snow*.4),greyTop=s.snow>.3?snowSky:grey;
    top=mix(top,greyTop,overcast);horizon=mix(horizon,mix(greyTop,hex(0xd6dadb),.5),overcast*.8);
    fog=mix(fog,s.snow>.2?snowSky:hex(0xb9c3c9),Math.max(s.cloud*.5,s.fog*.7));
    // Twilight and night.
    const dark=s.night;
    top=mix(top,mix(duskTop,nightSky,smooth(.3,1,dark)),clamp(dark*1.4+s.dusk*.5,0,1)*(1-s.day*.0));
    horizon=mix(horizon,mix(duskHorizon,nightHorizon,smooth(.45,1,dark)),clamp(dark*1.2+s.dusk*.85,0,1)*(1-.45*s.cloud));
    fog=mix(fog,nightFog,smooth(0,.9,dark)*.92);
    fog=mix(fog,mix(fog,duskHorizon,.28),s.dusk*(1-.5*s.cloud)*(1-dark));
    return {top:css(top),horizon:css(horizon),fog:css(fog),fogHex:(Math.round(fog[0]*255)<<16)|(Math.round(fog[1]*255)<<8)|Math.round(fog[2]*255),
      fogRgb:fog,topRgb:top,horizonRgb:horizon};
  }
  // Light for the 3D scene, from a base palette {sun,sky,ground,intensity,ambient,fog}.
  function lighting(base){
    const s=get();
    const sunRgb=hex(base.sun),skyRgb=hex(base.sky),groundRgb=hex(base.ground);
    const warm=hex(0xffb36b),moonRgb=hex(0x9db6ff);
    const low=smooth(28,3,s.sunAlt)*(1-s.cloud*.7); // golden hour
    let sun=mix(sunRgb,warm,low*.8);
    const dayLight=s.day*s.dim,moonLight=s.night*(.25+.75*s.moonLit)*Math.max(0,s.moonAlt>0?1:0)*(1-.55*s.cloud);
    // The light that casts shadows is the sun by day and the moon at night (whichever is up).
    const useSun=s.sunAlt>-4;
    const altitude=useSun?Math.max(s.sunAlt,7):Math.max(s.moonAlt,14);
    const azimuth=useSun?s.sunAz:s.moonAz;
    const color=useSun?sun:moonRgb;
    const intensity=useSun?base.intensity*1.36*dayLight*(1-.4*s.snow*0):.62*moonLight*base.ambient;
    const ambientDay=(.42+.58*s.day)*(1-.18*s.cloud)+.0;
    const nightSkyFill=mix(hex(0x34467a),hex(0x4a5c90),s.moonLit);
    let skyFill=mix(skyRgb,hex(0xcbd2d8),s.cloud*.5);
    skyFill=mix(nightSkyFill,skyFill,s.day);
    skyFill=mix(skyFill,mix(hex(0xf1b184),skyFill,.5),s.dusk*.5*(1-s.night));
    const ground=mix(mix(hex(0x1d241f),groundRgb,s.day),hex(0xeff3f7),s.snowCover*.5*s.day);
    const ambient=base.ambient*.7*(s.day*(.55+.45*(1-s.cloud*.4))+(1-s.day)*(.42+.22*s.moonLit))*(1+.08*s.snowCover);
    return {sunColor:css(color),intensity:Math.max(0,intensity),altitude,azimuth,skyColor:css(skyFill),groundColor:css(ground),
      ambient,ambientDay,// ambientDay is also what unlit materials multiply by
      dir:[Math.cos(altitude*rad)*Math.sin(azimuth*rad),Math.sin(altitude*rad),-Math.cos(altitude*rad)*Math.cos(azimuth*rad)],useSun};
  }
  // Multiplier for unlit (basic) materials such as people, vehicles and foliage cards: 1 by day.
  function unlit(){
    const s=get();
    const dayRgb=[1,1,1],nightRgb=mix(hex(0x46568a),hex(0x5a6a9c),s.moonLit);
    let rgb=mix(nightRgb,dayRgb,smooth(0,1,s.day));
    rgb=mix(rgb,[rgb[0]*.9,rgb[1]*.93,rgb[2]*.97],s.cloud*.6);
    rgb=mix(rgb,[rgb[0]*1.0,rgb[1]*.78,rgb[2]*.6],s.dusk*.4*(1-s.night));
    return rgb;
  }
  // Fog density multiplier and added density for weather.
  function fogDensity(base,distance=0){
    const s=get(),near=Math.min(1,380/Math.max(distance,380)); // overview cameras keep the map readable
    return base*(1+(s.cloud*.4+s.rain*2.2+s.snow*3)*near)+near*s.fog*.0012*(s.fog>.5?1:.6);
  }

  // ---- 2D tint for the Map, Yard, Classic 3D and activity canvases ----
  // Multiplies the whole canvas toward night blue, cools it for overcast, and brightens it for snow.
  function tint2D(g,w,h,strength=1){
    const s=get();
    const night=s.night*strength;
    if(night>.02){
      g.save();g.globalCompositeOperation='multiply';
      const c=mix([1,1,1],mix(hex(0x6f7fb0),hex(0x8493c2),s.moonLit),night*.9);
      g.fillStyle=css(c);g.fillRect(0,0,w,h);g.restore();
    }
    const dusk=s.dusk*(1-s.night)*strength;
    if(dusk>.04){g.save();g.globalCompositeOperation='multiply';g.fillStyle='rgba(255,196,140,'+(dusk*.28).toFixed(3)+')';g.fillRect(0,0,w,h);g.restore()}
    const grey=Math.max(s.cloud*.5,s.rain*.6,s.fog*.4)*strength*(1-s.night);
    if(grey>.03){g.save();g.fillStyle='rgba(176,188,196,'+(grey*.2).toFixed(3)+')';g.fillRect(0,0,w,h);g.restore()}
    if(s.fog>.1){g.save();g.fillStyle='rgba('+(s.night>.5?'30,40,64':'205,214,218')+','+(s.fog*.22*strength).toFixed(3)+')';g.fillRect(0,0,w,h);g.restore()}
  }
  // One multiply color for a CSS overlay (Map, Yard and Classic views).
  function tintColor(){
    const s=get();
    let rgb=mix([1,1,1],mix(hex(0x6f7fb0),hex(0x8493c2),s.moonLit),s.night*.9);
    rgb=mix(rgb,[rgb[0],rgb[1]*.82,rgb[2]*.62],s.dusk*(1-s.night)*.6);
    const grey=Math.max(s.cloud*.5,s.rain*.6,s.fog*.4)*(1-s.night);
    rgb=mix(rgb,[rgb[0]*.8,rgb[1]*.86,rgb[2]*.9],grey);
    rgb=mix(rgb,[rgb[0]*.95,rgb[1]*.98,rgb[2]],s.snow*.5);
    return css(rgb);
  }
  // Few, cheap streaks or flakes over a 2D canvas (activities and Classic view). time in seconds.
  function particles2D(g,w,h,time){
    const s=get(),amount=Math.max(s.rain,s.snow);
    if(amount<.05)return;
    const count=Math.round((s.rain>s.snow?120:90)*amount*quality()*Math.min(1.5,w*h/(900*600)));
    g.save();
    if(s.rain>=s.snow){
      g.strokeStyle='rgba(200,220,240,.38)';g.lineWidth=1;g.beginPath();
      for(let i=0;i<count;i++){
        const x=(i*83.17+time*55)%(w+40)-20,y=(i*47.3+time*(s.reduced?0:900)+i*i)%(h+30)-15;
        g.moveTo(x,y);g.lineTo(x-4,y+13);
      }
      g.stroke();
    }else{
      g.fillStyle='rgba(255,255,255,.8)';
      for(let i=0;i<count;i++){
        const x=((i*83.17+time*(s.reduced?0:22)+Math.sin(time*.8+i)*14)%(w+20)+w+20)%(w+20)-10,y=(i*47.3+time*(s.reduced?0:60)+i*i)%(h+10);
        g.fillRect(x,y,2,2);
      }
    }
    g.restore();
  }
  // Audio mix hints: 0-1 amounts for ambience layers.
  function audio(){
    const s=get(),calm=1-Math.max(s.rain*.8,s.snow*.5);
    return {rain:s.rain,wind:clamp(.15*s.cloud+.5*s.rain+.25*s.snow+.15*s.fog,0,1),
      birds:clamp(calm*(1-s.night)*(s.snowCover>.6?.35:1)*(.45+.55*Math.max(s.dusk*1.4,smooth(8,25,s.sunAlt)*(s.sunAlt<55?1:.7))),0,1)*(s.fog>.7?.7:1),
      crickets:clamp(s.night*calm*(s.snowCover>.4||s.season==='winter'&&s.mode==='auto'?0:1)*(1-.7*s.fog),0,1),
      hush:clamp(s.snow*.6+s.snowCover*.2,0,1),night:s.night};
  }

  // ---- Display menu ----
  function menuHtml(){
    const s=get(),minutes=Math.round(s.hour*60)%1440;
    const opts=Object.entries(weatherNames).map(([k,v])=>'<option value="'+k+'"'+(prefs.weather===k?' selected':'')+'>'+v+'</option>').join('');
    return '<h3>Time and weather</h3>'+
      '<label for="envClock">Time of day</label><select id="envClock">'+
        [['live','Follow my local time'],['fixed','Set a time'],['run','Let time run']].map(([k,v])=>'<option value="'+k+'"'+(prefs.clock===k?' selected':'')+'>'+v+'</option>').join('')+'</select>'+
      '<label class="sound-slider"><span>Time</span><output id="envHourText">'+clockText(s.hour)+'</output>'+
        '<input type="range" id="envHour" aria-label="Time of day" min="0" max="1439" step="5" value="'+minutes+'"></label>'+
      '<div class="row"><button type="button" data-env-time="sunrise">Sunrise</button><button type="button" data-env-time="noon">Noon</button>'+
        '<button type="button" data-env-time="sunset">Sunset</button><button type="button" data-env-time="night">Night</button></div>'+
      '<label for="envWeather">Weather</label><select id="envWeather">'+opts+'</select>'+
      '<label class="display-option"><input type="checkbox" id="envReduced"'+(prefs.reduced?' checked':'')+'> Reduced effects (fewer particles, no moving rain or snow)</label>'+
      '<p class="note">Sun, moon and sky follow the real date for this neighborhood. Weather is a visual setting, not a forecast. Saved in this browser.</p>';
  }
  function bindMenu(root){
    const q=sel=>root.querySelector(sel);
    const clock=q('#envClock'),hour=q('#envHour'),text=q('#envHourText'),weather=q('#envWeather'),reduced=q('#envReduced');
    if(!clock)return;
    const refresh=()=>{const s=get();text.textContent=clockText(s.hour);hour.value=Math.round(s.hour*60)%1440;clock.value=prefs.clock};
    clock.onchange=()=>{set({clock:clock.value});refresh();redraw()};
    hour.oninput=()=>{set({clock:prefs.clock==='live'?'fixed':prefs.clock,hour:Number(hour.value)/60});clock.value=prefs.clock;text.textContent=clockText(Number(hour.value)/60);redraw()};
    weather.onchange=()=>{set({weather:weather.value});redraw()};
    reduced.onchange=()=>{set({reduced:reduced.checked});redraw()};
    for(const button of root.querySelectorAll('[data-env-time]'))button.onclick=()=>{
      const times=sunTimes(new Date()),which=button.dataset.envTime;
      const at=which==='sunrise'?times.rise+.25:which==='noon'?12.5:which==='sunset'?times.set-.1:23;
      set({clock:'fixed',hour:at});refresh();redraw();
    };
    if(prefs.clock==='run'){
      const timer=setInterval(()=>{if(!root.isConnected||!q('#envHour')){clearInterval(timer);return}refresh()},500);
    }
  }
  function redraw(){if(typeof draw==='function')draw()}
  load();
  // Traffic lights, garage lights and people's hours follow the same clock (see neighborhoodHour in residents.js).
  window.neighborhoodHourSource=()=>get().hour;
  return {get,set,subscribe,animating,quality,clockText,label,sunTimes,sunAt,moonAt,moonPhase,skyColors,lighting,unlit,fogDensity,
    tint2D,tintColor,particles2D,audio,menuHtml,bindMenu,weatherNames,weatherIcons,kinds,
    prefs:()=>({...prefs}),invalidate,resolveWeather,_reload:load,key};
})();
