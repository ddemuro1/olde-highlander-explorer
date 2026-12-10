/* Olde Highlander Explorer: neighbors.js. Loaded after residents.js; classic script sharing global scope.
   Talking to the neighbors in data/neighbors.js. Walk up to one and press E: they stop, turn to you, and a talk
   panel opens. With the artifact's `sample` capability (the viewer's own Claude) they answer anything in character;
   without it (outside claude.ai, consent declined, rate limited, ?check mode) they use their written lines.
   Claude's words only ever reach the page as text (textContent), never as markup. */
'use strict';
const Neighbors=(()=>{
  const saveKey='fieldplan-neighbors-v1';
  const maxTurns=14,leaveDistance=26,talkRange=16;
  const checking=new URLSearchParams(location.search).has('check');
  let talk=null,panel=null,lookup=null,lookupWorld=null,watch=0;

  // ---- Claude (sample) ----
  // use() never prompts; the first sample() call asks for consent, so that happens only when someone talks.
  let sampler=null,aiOff=checking;
  if(!checking&&typeof window.claude?.use==='function')
    window.claude.use('sample').then(s=>{sampler=s||null}).catch(()=>{sampler=null});
  const aiReady=()=>!aiOff&&typeof sampler==='function';

  // ---- voices (tts): read aloud only when the visitor turns it on; the text always stays on screen ----
  const voiceKey='fieldplan-neighbors-voices',voiceNames=['buttery','airy','glassy','rounded'];
  let tts=null,voicesOn=read(voiceKey,false)===true,speaking=false;
  if(!checking&&typeof window.claude?.use==='function')
    window.claude.use('tts').then(t=>{
      tts=t||null;
      tts?.onState(({state,reason})=>{
        speaking=state!=='idle';
        if(reason==='not_granted'||reason==='unavailable')tts=null;
        voiceUi();
      });
      voiceUi();
    }).catch(()=>{tts=null;});
  function voiceFor(p,who){
    if(!p.pair)who=null;  // a solo neighbor has one voice, however the line is labelled
    const named=p.voices?.[who]||(!who||who===p.speakers?.[0]?p.voices?.default:null);
    if(named)return named;
    let h=0;for(const c of String(p.id))h=(h*31+c.charCodeAt(0))>>>0;
    const first=h%4;
    return voiceNames[!who||who===(p.speakers?.[0]??who)?first:(first+1+(h>>3)%3)%4];
  }
  function voice(text){
    if(!tts||!voicesOn||!talk)return;
    const p=talk.persona,lines=rowsOf(text).map(({who,words})=>({
      text:words.replace(/\*[^*]+\*/g,'').trim(),voice:voiceFor(p,who),language:'en',
      rate:p.kidSpeakers?.includes(who)?1.1:p.running?1.15:p.rate||1})).filter(l=>l.text);
    if(lines.length)tts.speak(lines).catch(e=>{if(e?.code==='not_granted'||e?.code==='unavailable'){tts=null;voiceUi();}});
  }
  function hush(){if(tts&&speaking)tts.stop().catch(()=>{});}
  function voiceUi(){
    if(!panel)return;
    const b=$('npcTalkVoice');
    b.hidden=!tts;
    b.textContent=voicesOn?'🔊 Voice on':'🔈 Voice off';
    b.setAttribute('aria-pressed',String(voicesOn));
    $('npcTalkStop').hidden=!(tts&&speaking);
  }
  function toggleVoices(){
    voicesOn=!voicesOn;write(voiceKey,voicesOn);
    if(voicesOn&&talk?.lastLine)voice(talk.lastLine);else hush();
    voiceUi();
  }

  // ---- saved acquaintance (this browser only) ----
  function memory(){
    const m=read(saveKey,null);
    return m&&typeof m==='object'&&m.met&&typeof m.met==='object'?m:{met:{},notes:{}};
  }
  function remember(id,note){
    const m=memory();m.notes=m.notes||{};
    if(note)m.notes[id]=String(note).slice(0,240);
    write(saveKey,m);
  }
  function countMeeting(id){
    const m=memory(),first=!m.met[id];
    m.met[id]=(m.met[id]|0)+1;write(saveKey,m);
    return {first,times:m.met[id],known:Object.keys(m.met).length};
  }

  // ---- who is who ----
  function personaOf(actor){
    if(!actor||typeof neighborhoodWorld==='undefined')return null;
    if(lookupWorld!==neighborhoodWorld){lookupWorld=neighborhoodWorld;lookup=new Map();}
    if(lookup.has(actor.group))return lookup.get(actor.group);
    const g=neighborhoodWorld.groups.find(g=>g.id===actor.group);
    let persona=null;
    if(g?.persona&&neighborPersonas[g.persona])persona={id:g.persona,...neighborPersonas[g.persona]};
    else if(g&&g.kind==='walk'&&typeof makeNeighbor==='function'){
      // Everyone else on foot: made up from their walker group, the same person every visit.
      const seed=g.seed||g.id,adults=g.people.filter(p=>(p.scale??1)>=.8).length||1;
      const setting=g.homeRest?'home':{trail:'trail',amenities:'amenities',social:'social'}[g.layer]||'walk';
      persona={id:'gen-'+seed,...makeNeighbor(seed,{adults,kids:g.people.length-Math.min(adults,g.people.length),running:g.speed>7,setting})};
    }
    lookup.set(actor.group,persona);
    return persona;
  }
  const pick=list=>list[checking?0:Math.floor(Math.random()*list.length)];
  function hello(){
    const h=WorldEnv.get().hour;
    return h>=4&&h<11.5?'Morning!':h<17?'Afternoon!':'Evening!';
  }
  function weatherWords(){
    const s=WorldEnv.get();
    const sky={clear:s.night>.5?'a clear night':'clear skies',cloudy:'cloudy',rain:'raining',fog:'foggy',snow:'snowing'}[s.weather]||s.weather;
    return WorldEnv.clockText(s.hour)+', '+sky+', '+new Date().toLocaleString('en-US',{month:'long'});
  }
  // Nearby places, as plain words with distance and a compass direction, so answers can point the way.
  function surroundings(point){
    const places=[['the pool and pickleball courts',playSpots().rally.point],['the mini golf course at The Social',playSpots().putting.point],
      ['the blue slide at The Social',playSpots().slide.point],['Lot 251 (the home tour start)',gameHome().point]];
    try{places.push(['the pond',communityGreenway[5].path.at(-1)],['the clubhouse',amenityModel.frontWalk[6]],
      ['The Social building',centerOf(social.plan.building)]);}catch{}
    const compass=['north','northeast','east','southeast','south','southwest','west','northwest'];
    return places.map(([name,p])=>{
      const d=dist(point,p),a=Math.atan2(p[0]-point[0],p[1]-point[1]);
      return name+': '+(d<60?'right here':Math.round(d/10)*10+' ft '+compass[Math.round(((a/(2*Math.PI))*8+8))%8]);
    }).join('; ');
  }

  // ---- time of year and town (data/local-calendar.js) ----
  const townLabel='What’s going on in town?';
  function townWords(){
    if(typeof localHappenings!=='function')return '';
    const h=localHappenings();
    return 'TIME OF YEAR AND TOWN (Oconomowoc, the nearby city): today is '+h.date+'. '+h.season+
      ' Around this time every year: '+h.usual.join('; ')+'. Coming in '+h.nextMonth+': '+h.usualNext.join('; ')+'.'+
      (h.dated.length?' Local news and events: '+h.dated.map(e=>'['+e.when+'] '+e.text).join('; ')+'.':'')+'\n';
  }
  // The written answer: the nearest dated item, else one of this month's usual events.
  function townNews(){
    if(typeof localHappenings!=='function')return 'Oh, the usual. Shoveling, mostly.';
    const h=localHappenings(),soon=h.dated.find(e=>e.when!=='just happened')||h.dated[0];
    if(soon)return (soon.when==='just happened'?'Did you catch it? ':soon.when==='happening now'?'Don’t miss it! ':'Have you heard? ')+
      soon.text+'.';
    return 'This time of year? '+h.usual[0]+'. '+h.season.split(':')[0]+', you know how it is.';
  }

  // ---- conversation ----
  function open(actor){
    const persona=personaOf(actor);
    if(!persona)return false;
    close(true);
    const meeting=countMeeting(persona.id);
    // "{hello} Kate: …" becomes "Kate: Evening! …", so the speaker label stays at the start of the line.
    const opener=(meeting.first?pick(persona.greet):pick(persona.again||persona.greet))
      .replace(/^\{hello\}\s*([A-Z][\w’']{1,14}:)\s*/,'$1 {hello} ').replace('{hello}',hello());
    talk={persona,group:actor.group,actor:actor.id,turns:[{role:'assistant',content:opener}],asked:0,
      used:new Set(),busy:null,meeting,started:performance.now(),place:gamePlaceName(walkView.point)};
    game.greeting={id:actor.id,time:performance.now(),reply:performance.now()+250};
    clearWalkInput();
    build();
    say(opener);
    offer(starterChips());
    if(meeting.first)gameToast('You met '+persona.name+' · '+meeting.known+(meeting.known===1?' neighbor':' neighbors')+' met so far');
    clearInterval(watch);watch=setInterval(check,300);
    draw();
    return true;
  }
  function starterChips(){
    const p=talk.persona,chips=p.topics.filter(([label])=>!talk.used.has(label)).map(([label])=>({label}));
    if(p.invite&&!talk.used.has('invite'))chips.splice(Math.min(2,chips.length),0,{label:p.invite.label,invite:true});
    if(!talk.used.has(townLabel))chips.splice(Math.min(3,chips.length),0,{label:townLabel,town:true});
    return chips.slice(0,4);
  }
  async function choose(chip){
    if(!talk||talk.busy||talk.ended)return;
    if(chip.play){play();return;}
    if(chip.bye){bye();return;}
    const words=chip.text||chip.label;
    talk.used.add(chip.invite?'invite':chip.label);
    talk.turns.push({role:'user',content:words});
    heard(words);
    if(aiReady()&&talk.asked<maxTurns){await answerWithClaude(chip);return;}
    answerFromScript(chip);
  }
  function answerFromScript(chip){
    const p=talk.persona;
    let line;
    if(chip.invite)line=p.invite.line;
    else if(chip.town)line=townNews();
    else line=(p.topics.find(([label])=>label===chip.label)||[])[1]||
      pick(['Ha! You lost me there. Ask me something else?','Hmm, couldn’t tell you. But it’s a nice day for a walk, isn’t it?']);
    talk.turns.push({role:'assistant',content:line});
    say(line);
    const next=starterChips();
    if(chip.invite)next.unshift({label:'Let’s go!',play:true});
    offer(next);
  }
  function prompt(){
    const {persona:p,meeting}=talk,note=memory().notes?.[p.id];
    const invite=p.invite?'If the player agrees to "'+p.invite.label+'", say something encouraging and end your line with [[play]]. '+
      'Suggest it yourself only if it fits naturally.':'';
    return 'You are voicing a made-up neighbor in "Olde Highlander Explorer", a cozy 3D walk-around of a new subdivision '+
      'near Oconomowoc, Wisconsin. The player is a visitor exploring on foot and has stopped to chat.\n\n'+
      'CHARACTER: '+p.name+' ('+p.role+'). '+p.bio+'\nSPEAKING STYLE: '+p.voice+'\n'+
      'RIGHT NOW: '+weatherWords()+'. You are '+p.doing+', near '+talk.place+'.\n'+
      townWords()+
      'NEARBY: '+surroundings(walkView.point)+'.\n'+
      'HISTORY: '+(meeting.first?'This is your first time meeting the player.':'You have met the player '+(meeting.times-1)+' time(s) before.'+
        (note?' Last time, the player said: "'+note+'"':''))+'\n'+
      'THINGS THE PLAYER CAN DO: walk or bike anywhere, play pickleball at the courts by the pool, nine-hole mini golf and the '+
      'blue slide at The Social on the hill, sit on benches, change the time and weather in the menu, and look up and tour '+
      'homesites with Menu → Find a lot & tour.\n\n'+
      'RULES: Stay in character: warm, funny, family-friendly. Keep each reply to 1-3 short sentences, under 55 words. '+
      'You are fictional: never present yourself as a real resident and never give real names, addresses, prices or facts about '+
      'real people or real homes (public events in the notes below are fine to mention); for those, say you only know neighborhood chatter and suggest the Find a lot menu. '+
      'Do not ask for personal information. Do not mention being an AI unless sincerely asked. If the player is rude, stay kind '+
      'and wrap up. Bring up the season or a local happening only when it fits, the way neighbors chat, and be casual about '+
      'details; never invent events, dates or news beyond the TIME OF YEAR AND TOWN notes. Stay away from politics. '+
      'When the conversation reaches a natural goodbye, end your line with [[bye]]. '+invite+'\n\n'+
      'FORMAT: your spoken line only, then a line containing just ---, then 2 or 3 short things the player might say next '+
      '(at most 6 words each), one per line, no numbering.';
  }
  async function answerWithClaude(chip){
    const t=talk,controller=new AbortController();
    t.busy=controller;t.asked++;
    busy(true);
    // The first user turn carries the instructions; the opener stays as the character's first line.
    const history=t.turns.slice(-12);
    const messages=[{role:'user',content:prompt()+'\n\n(The player walks up to you.)'},...history];
    if(messages[1]?.role==='user')messages.splice(1,0,{role:'assistant',content:t.turns[0].content});
    try{
      const result=await sampler(messages,{modelTier:'quick',cache:false,signal:controller.signal,
        onText:({text})=>{if(talk===t&&!t.ended)say(spoken(text),true);}});
      if(talk!==t||t.ended)return;
      const text=String(result?.text||'');
      const line=spoken(text)||'Hm! Lost my train of thought.';
      t.turns.push({role:'assistant',content:line});
      say(line);
      remember(t.persona.id,chip.text||chip.label);
      const chips=suggestions(text);
      if(/\[\[play\]\]/.test(text)&&t.persona.invite)chips.unshift({label:'Let’s go!',play:true});
      if(/\[\[bye\]\]/.test(text)){offer([{label:'Bye!',bye:true}]);setTimeout(()=>{if(talk===t)close();},6500);}
      else offer(chips.length?chips:starterChips());
    }catch(error){
      if(talk!==t||t.ended||controller.signal.aborted)return;
      if(error?.code==='not_granted'){aiOff=true;sampler=null;}
      if(error?.code==='rate_limited')aiOff=true;
      answerFromScript(chip);
    }finally{
      if(talk===t){t.busy=null;busy(false);}
    }
  }
  function spoken(text){
    return String(text).split(/\n\s*---/)[0].replace(/\[\[\w+\]\]/g,'').trim().slice(0,420);
  }
  function suggestions(text){
    const tail=String(text).split(/\n\s*---\s*\n?/)[1]||'';
    return tail.split('\n').map(s=>s.replace(/^[\s\-*\d.)]+/,'').replace(/\[\[\w+\]\]/g,'').trim()).filter(s=>s&&s.length<=60)
      .slice(0,3).map(s=>({label:s,text:s}));
  }
  function play(){
    const kind=talk?.persona.invite?.kind;
    close(true);
    if(kind)startActivity(kind,true);
  }
  function bye(){
    if(!talk)return;
    const t=talk,line=pick(t.persona.bye);
    if(t.ended)return;
    t.ended=true;
    say(line);offer([]);
    if(t.busy)t.busy.abort();
    $('npcTalkInput').disabled=true;
    setTimeout(()=>{if(talk===t)close();},1600);
  }
  function close(quiet){
    clearInterval(watch);
    if(!talk)return;
    talk.busy?.abort();
    if(!talk.ended)hush();
    talk=null;
    if(panel)panel.hidden=true;
    if(!quiet){C.focus({preventScroll:true});draw();}
  }
  // Walked away, the neighbor went out of view, or the screen changed.
  function check(){
    if(!talk||talk.ended)return;
    if(game.screen!=='explore'||!walkView.active||walkView.mode!=='walk'){close(true);return;}
    const actor=liveActivity(neighborhoodTime(),layers).find(a=>a.group===talk.group);
    if(!actor||dist(walkView.point,[actor.x,actor.y])>leaveDistance){
      const t=talk;
      t.ended=true;t.busy?.abort();
      say(pick(['Oh! Okay, see you around!','Bye then!','Ha, off you go!']));offer([]);
      setTimeout(()=>{if(talk===t)close(true);},1400);
    }
  }

  // ---- panel ----
  function build(){
    if(!panel){
      panel=document.createElement('section');
      panel.id='npcTalk';panel.setAttribute('aria-label','Conversation');
      panel.innerHTML='<div class="npc-head"><div><strong id="npcTalkName"></strong><small id="npcTalkRole"></small></div>'+
        '<div class="npc-buttons"><button id="npcTalkStop" type="button" hidden>■ Stop</button>'+
        '<button id="npcTalkVoice" type="button" aria-pressed="false" hidden></button>'+
        '<button id="npcTalkBye" type="button">Bye <kbd>Esc</kbd></button></div></div>'+
        '<p id="npcTalkHeard" hidden></p><div id="npcTalkLine" aria-live="polite"></div>'+
        '<div id="npcTalkChips"></div>'+
        '<form id="npcTalkForm" autocomplete="off"><input id="npcTalkInput" maxlength="160" placeholder="Say something…" '+
        'aria-label="Say something"><button type="submit">Say</button></form>'+
        '<p id="npcTalkNote"></p>';
      $('gameHud').append(panel);
      $('npcTalkBye').onclick=bye;
      $('npcTalkVoice').onclick=toggleVoices;
      $('npcTalkStop').onclick=hush;
      $('npcTalkChips').onclick=event=>{
        const b=event.target.closest('button');
        if(b&&b.chip)choose(b.chip);
      };
      $('npcTalkForm').onsubmit=event=>{
        event.preventDefault();
        const input=$('npcTalkInput'),text=input.value.trim();
        if(!text||!talk||talk.busy)return;
        input.value='';
        choose({label:text,text});
      };
      panel.addEventListener('keydown',event=>{
        // Escape while a neighbor is speaking is left to the page's reader, which stops it; otherwise it says goodbye.
        if(event.key==='Escape'){event.stopPropagation();if(!escape())event.preventDefault();}
        else event.stopPropagation();
      });
    }
    const p=talk.persona,ai=aiReady();
    panel.hidden=false;
    panel.classList.toggle('pair',Boolean(p.pair));
    $('npcTalkName').textContent=p.name;
    $('npcTalkRole').textContent=p.role;
    $('npcTalkHeard').hidden=true;
    $('npcTalkForm').hidden=!ai;
    $('npcTalkInput').disabled=false;
    voiceUi();
    $('npcTalkNote').textContent=ai?'Replies written by Claude, in character. Neighbors are fictional.':
      'Neighbors are fictional.'+(checking?'':' Open this on claude.ai to chat freely.');
  }
  // A pair's lines ("Kate: … — Maddie: …") show one speaker per row.
  function rowsOf(text){
    const rows=talk?.persona.pair?String(text).split(/\s+—\s+|\n+/):String(text).split(/\n+/);
    return rows.filter(r=>r.trim()).map(r=>{
      const m=r.match(/^\s*([A-Z][\w’']{1,14}):\s*(.*)$/);
      return m?{who:m[1],words:m[2]}:{who:null,words:r.trim()};
    });
  }
  // Streaming text is shown as it comes; a finished line is also read aloud when voices are on.
  function say(text,streaming){
    if(!panel)return;
    const box=$('npcTalkLine');
    box.replaceChildren(...rowsOf(text).map(({who,words})=>{
      const row=document.createElement('p');
      if(who){const b=document.createElement('b');b.textContent=who+': ';row.append(b,words);}
      else row.textContent=words;
      return row;
    }));
    box.classList.toggle('streaming',Boolean(streaming));
    if(!streaming&&talk){talk.lastLine=text;voice(text);}
  }
  function heard(text){
    const el=$('npcTalkHeard');el.textContent='You: '+text;el.hidden=false;
  }
  function offer(chips){
    if(!talk)return;
    if(chips.length&&!chips.some(c=>c.bye))chips=[...chips,{label:'See you around',bye:true}];
    $('npcTalkChips').replaceChildren(...chips.map(chip=>{
      const b=document.createElement('button');b.type='button';b.textContent=chip.label;b.chip=chip;
      if(chip.play)b.className='play';
      return b;
    }));
  }
  function busy(on){
    panel.classList.toggle('busy',on);
    if(on){$('npcTalkChips').replaceChildren();const box=$('npcTalkLine');
      if(!box.textContent.trim()||!box.classList.contains('streaming'))box.innerHTML='<p class="thinking">…</p>';}
  }

  // True when a reading was under way: it is stopped and the key is left alone; otherwise the neighbor says goodbye.
  function escape(){
    if(speaking){hush();return true;}
    bye();return false;
  }

  // ---- hooks used by cozy-game.js and residents.js ----
  return {
    personaOf,open,close,bye,escape,
    action(actor,distance){
      const p=personaOf(actor);
      return p&&!talk?{type:'talk',label:'Talk to '+p.name,distance,range:talkRange,actor}:null;
    },
    get active(){return Boolean(talk)},
    get group(){return talk?.group||null},
    get ai(){return aiReady()},
    persona(id){return neighborPersonas[id]||null}
  };
})();
