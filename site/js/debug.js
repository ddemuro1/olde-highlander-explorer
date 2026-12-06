/* Olde Highlander Explorer: debug.js. Loaded first by index.html; classic script.
   Does nothing unless the page URL has ?debug=1. Then it exposes window.OHDebug for
   dev/tests.html and for manual checks in the browser console:
     OHDebug.errors                 page errors since load (load-time errors included)
     OHDebug.goto('explore')        welcome | explore | map | yard | planner | games | pickleball | golf
     await OHDebug.holdKey('w',800) press, hold, release a key on the focused element
     OHDebug.snapshot()             screen, walker, yard layout, audio, bests, display
     OHDebug.modules()              { Pickleball, MiniGolf } simulation modules
   Other app scripts never call it, so normal pages behave the same with or without it. */
'use strict';
(()=>{
  if(!/[?&]debug=1(?:&|$)/.test(location.search))return;
  const errors=[];
  addEventListener('error',event=>errors.push(String(event.error?.stack||event.message)));
  addEventListener('unhandledrejection',event=>errors.push('Unhandled rejection: '+String(event.reason?.stack||event.reason)));
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const keyInit=key=>({key,code:key.length===1?(/[a-z]/i.test(key)?'Key'+key.toUpperCase():key===' '?'Space':''):key,
    bubbles:true,cancelable:true});
  const target=()=>document.activeElement&&document.activeElement!==document.body?document.activeElement:document.body;
  window.OHDebug={
    errors,
    goto(screen){
      if($('dialog').open)$('dialog').close();
      if(screen==='games'){activityMenu();return;}
      if(screen==='pickleball'){startActivity('rally');return;}
      if(screen==='golf'){startActivity('putting',true);return;}
      gameView(screen);
    },
    async holdKey(key,ms=300){
      const el=target();
      el.dispatchEvent(new KeyboardEvent('keydown',keyInit(key)));
      await wait(ms);
      el.dispatchEvent(new KeyboardEvent('keyup',keyInit(key)));
    },
    async tap(key){return this.holdKey(key,40);},
    snapshot(){
      return {
        screen:game.screen,
        dialog:$('dialog').open,
        walk:{active:walkView.active,mode:walkView.mode,point:[...walkView.point],yaw:walkView.yaw},
        yard:structuredClone(state),
        audio:{volume:{...audioVolume},enabled:explorerAudio.isEnabled()},
        bests:{...savedActivityBests},
        passport:structuredClone(passport()),
        display:{...displayPrefs}
      };
    },
    modules(){return {Pickleball,MiniGolf,Passport};}
  };
  addEventListener('DOMContentLoaded',()=>{
    const badge=document.createElement('div');
    badge.textContent='debug';
    badge.setAttribute('aria-hidden','true');
    badge.style.cssText='position:fixed;left:6px;bottom:6px;z-index:9999;font:600 10px system-ui;'+
      'padding:2px 6px;border-radius:6px;background:#b33;color:#fff;opacity:.75;pointer-events:none';
    document.body.append(badge);
  });
})();
