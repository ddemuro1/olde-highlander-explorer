/* Olde Highlander Explorer: audio-engine.js. Loaded in order by index.html; classic script sharing global scope. */
/* Synthesized sound cues and local stereo ambience. Coordinates are in feet. */
(() => {
  'use strict';
  const limit=(v,low,high)=>Math.max(low,Math.min(high,v));
  const between=(a,b,t)=>a.map((value,i)=>value+(b[i]-value)*t);
  const surfaceNames=['grass','concrete','asphalt','gravel','wood'];

  function createSurfaceLookup(rings,contains){
    const cells=new Map(),size=40;
    for(const {surface,layer,ring,holes=[]} of rings){
      if(ring.length<3)continue;
      const X=ring.map(p=>p[0]),Y=ring.map(p=>p[1]),entry={ring,layer,surface,holes};
      for(let x=Math.floor(Math.min(...X)/size);x<=Math.floor(Math.max(...X)/size);x++)
        for(let y=Math.floor(Math.min(...Y)/size);y<=Math.floor(Math.max(...Y)/size);y++){
          const key=x+'/'+y,items=cells.get(key)||[];
          items.push(entry);cells.set(key,items);
        }
    }
    return (point,layers)=>{
      const key=Math.floor(point[0]/size)+'/'+Math.floor(point[1]/size);
      const entries=cells.get(key)||[];
      for(let i=entries.length-1;i>=0;i--){
        const {ring,layer,surface,holes}=entries[i];
        if((!layer||layers[layer])&&contains(point,ring)&&!holes.some(hole=>contains(point,hole)))return surface;
      }
      return 'grass';
    };
  }

  function spatialMix(point,view,range){
    const dx=point[0]-view.point[0],dy=point[1]-view.point[1],distance=Math.hypot(dx,dy);
    const right=-Math.cos(view.yaw)*dx+Math.sin(view.yaw)*dy;
    const falloff=limit(1-distance/range,0,1);
    return {pan:limit(right/Math.max(9,distance)*.86,-.86,.86),strength:falloff*falloff};
  }

  function create({readScene,volume,onState,onArea=()=>{},initiallyEnabled=true}){
    let ctx=null,enabled=initiallyEnabled,active=false,interval=null,lastStep=0,cadence=0,rollingMode=null;
    let graph,noise,music,courtTrack,ouchSample,traffic=null,nextTraffic=0,surface='grass',activeArea='';
    let courtMusic=false;
    const cues=new Map(),loops=new Map(),nextCue=new Map(),playing=new Set(),venueLoops=new Map();
    let seed=0x624b8c39;
    function random(){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return (seed>>>0)/4294967296;
    }

    function ramp(param,value,time=.14){
      param.setTargetAtTime(value,ctx.currentTime,time);
    }
    function buffer(seconds,sample){
      const data=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);
      const channel=data.getChannelData(0);
      for(let i=0;i<channel.length;i++)channel[i]=sample(i/ctx.sampleRate,i);
      return data;
    }
    function noiseVoice(){
      let old=0,low=0,slow=0;
      return ()=>{
        const white=random()*2-1;
        low=low*.86+white*.14;
        slow=slow*.985+white*.015;
        const grit=white-old;old=white;
        return {white,low,slow,grit};
      };
    }
    function init(){
      const Ctor=window.AudioContext||window.webkitAudioContext;
      if(!Ctor)return false;
      ctx=new Ctor();
      const output=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-17;limiter.knee.value=9;limiter.ratio.value=5;
      output.gain.value=0;output.connect(limiter);limiter.connect(ctx.destination);
      const group=()=>{const gain=ctx.createGain();gain.connect(output);return gain};
      graph={output,motion:group(),nature:group(),places:group()};
      // A shared outdoor reverb. Each bus sends a fixed share; the wet level follows the
      // surroundings (more near walls and trees, less in open ground).
      const reverb=ctx.createConvolver();
      reverb.buffer=impulse(1.7);
      graph.wet=ctx.createGain();graph.wet.gain.value=0;
      reverb.connect(graph.wet);graph.wet.connect(output);
      for(const [bus,share] of [['motion',.07],['nature',.24],['places',.32]]){
        const send=ctx.createGain();send.gain.value=share;
        graph[bus].connect(send);send.connect(reverb);
      }
      setLevels(volume);
      const voice=noiseVoice();
      noise=buffer(3,(t)=>{const n=voice();return (n.white*.36+n.low*.59+n.slow*.33)*Math.min(1,t*40,(3-t)*40)});
      return true;
    }
    // Stereo impulse: a few early reflections, then a darkening, decaying noise tail.
    function impulse(seconds,context=ctx){
      const rate=context.sampleRate,length=Math.ceil(rate*seconds),data=context.createBuffer(2,length,rate);
      for(let c=0;c<2;c++){
        const channel=data.getChannelData(c);
        let low=0;
        for(let i=0;i<length;i++){
          const t=i/rate,white=random()*2-1;
          low+=(white-low)*(.6-.48*Math.min(1,t/seconds));
          channel[i]=low*Math.exp(-t*4.4)*Math.min(1,t*260)*.5;
        }
        for(const [at,gain] of [[.012,.42],[.024,.31],[.039,.22],[.057,.15]])
          channel[Math.round((at+c*.0034)*rate)]+=gain*(c?.88:1);
      }
      return data;
    }
    // Generate cue buffers in idle time so the first play doesn't stall a frame.
    const pendingCues=[];let idleCue=null;
    function precache(...names){
      for(const name of names)for(let variant=0;variant<3;variant++){
        const key=name+'/'+variant;
        if(!cues.has(key)&&!pendingCues.includes(key))pendingCues.push(key);
      }
      if(idleCue!==null||!pendingCues.length||!ctx)return;
      const run=deadline=>{
        idleCue=null;
        do{
          const key=pendingCues.shift(),[name,variant]=key.split('/');
          if(!cues.has(key))cues.set(key,makeCue(name,Number(variant)));
        }while(pendingCues.length&&deadline?.timeRemaining?.()>6);
        precache();
      };
      idleCue=window.requestIdleCallback?requestIdleCallback(run,{timeout:700}):setTimeout(run,40);
    }
    function makeCue(name,variant){
      const kind=name.replace(/^step-/,'');
      const duration={bird:1.32,splash:.9,wheel:.08,pedal:.12,boing:.42,grass:.27,asphalt:.19,concrete:.21,gravel:.25,wood:.22,clink:.34,play:.48,paddles:2.4,frogs:1.12,cricket:1.1,waterfowl:1.55,swing:1.26,voices:2.3,slide:1.45,leaves:1.15,bell:1.1,"court-hit":.23,"court-bounce":.11,"court-serve":.14,"court-drive":.15,"court-dink":.12,
        "court-lob":.17,"court-slice":.17,"court-swing":.16,"court-dive":.32,"court-perfect":.19,"court-net":.19,"court-point":.21,"court-clap":.96,"court-crowd":1.3,"court-cheer":1.75,"court-smash":.19,"court-groan":1.45,"court-gasp":.62,"court-fence":.42,"putt-hit":.16,"putt-cup":.42}[kind];
      const voice=noiseVoice(),tau=2*Math.PI;
      return buffer(duration,t=>{
        const n=voice(),attack=Math.min(t/.006,1),edge=Math.min(1,(duration-t)*140);
        if(kind==='court-bounce')
          return edge*attack*Math.exp(-t*53)*(.29*n.grit+.31*Math.sin(tau*t*245));
        if(kind==='court-perfect')
          return edge*attack*Math.exp(-t*20)*.19*(Math.sin(tau*t*784)+.44*Math.sin(tau*t*1174.66));
        if(kind==='court-dive')
          return edge*attack*(n.low*.30*Math.exp(-t*12)+n.grit*.20*Math.exp(-((t-.17)**2)*260));
        if(kind==='court-swing')
          return edge*Math.sin(Math.PI*t/duration)**1.8*(n.grit*.18+n.low*.19)*(1-t/duration);
        if(kind==='court-net')
          return edge*attack*Math.exp(-t*19)*(.29*n.grit+.25*n.low+.12*Math.sin(tau*t*117));
        if(kind==='court-clap'){
          let claps=0;
          for(const [i,at] of [.03,.14,.26,.39,.51,.64,.76,.86].entries()){
            const age=t-at-variant*(i%3)*.005;
            if(age>=0&&age<.092){
              const envelope=Math.min(1,age*1100)*Math.exp(-age*(i%2?53:69));
              claps+=envelope*(.39*n.grit+.21*n.low)*(1-i*.047);
            }
          }
          return edge*claps;
        }
        if(kind==='court-crowd'){
          // A crowd "ooh": murmured noise that swells and falls, with a little vowel colour.
          const swell=Math.sin(Math.PI*Math.min(1,t/duration))**1.6;
          return edge*swell*(.30*n.low+.10*n.grit+.05*Math.sin(tau*t*(210+variant*14)*(1+.06*Math.sin(t*7))));
        }
        if(kind==='court-cheer'){
          // Bigger applause for a highlight: dense, uneven claps over a rising and fading cheer.
          let claps=0;
          for(let i=0;i<26;i++){
            const age=t-(.02+i*.057+((i*37+variant*11)%9)*.006);
            if(age>=0&&age<.08)claps+=Math.min(1,age*1100)*Math.exp(-age*(i%2?55:70))*(.24*n.grit+.13*n.low);
          }
          const roar=Math.min(1,t/.22)*Math.exp(-Math.max(0,t-.5)*2.6);
          return edge*(claps*(1-t/duration*.5)+roar*(.17*n.low+.06*n.grit));
        }
        if(kind==='court-groan'){
          // A crowd "aww": a few voices sliding down together over murmured noise.
          const swell=Math.min(1,t/.16)*Math.exp(-Math.max(0,t-.4)*2.3);
          let voices=0;
          for(let i=0;i<5;i++){
            const f0=228+i*21+variant*8,glide=t<1.1?t-.127*t*t:1.1-.127*1.21+.72*(t-1.1);
            voices+=Math.sin(tau*f0*glide+i*1.9)*(.7+.3*Math.sin(tau*t*(2.6+i*.7)));
          }
          return edge*swell*(.26*n.low+.07*n.grit+.045*voices);
        }
        if(kind==='court-gasp'){
          // A sharp intake of breath from the benches: breathy noise that rises fast and fades.
          const rise=Math.min(1,t/.07),fall=Math.exp(-Math.max(0,t-.09)*7);
          return edge*rise*fall*(.26*n.grit+.2*n.low+.03*Math.sin(tau*t*(330+variant*20)*(1+t*.4)));
        }
        if(kind==='court-fence'){
          // A ball into the chain-link: a quick run of rattles and a thin metallic ring.
          let rattle=0;
          for(let i=0;i<7;i++){
            const age=t-i*.03-((variant+i)%3)*.006;
            if(age>=0&&age<.06)rattle+=Math.exp(-age*85)*(1-i*.11);
          }
          return edge*attack*(rattle*.3*n.grit+n.low*.16*Math.exp(-t*22)+
            Math.exp(-t*10)*(.07*Math.sin(tau*t*1240)+.05*Math.sin(tau*t*1873)+.04*Math.sin(tau*t*2710)));
        }
        if(kind==='court-smash')
          return edge*attack*Math.exp(-t*35)*(.45*n.grit+.46*Math.sin(tau*t*490)+.18*Math.sin(tau*t*1017));
        if(kind==='court-point'){
          const tone=t<.075?475:638,beat=t<.075?t:t-.075;
          return edge*Math.min(1,beat*250)*Math.exp(-beat*22)*.32*Math.sin(tau*beat*tone);
        }
        const paddlePitch={'court-serve':440,'court-drive':530,'court-dink':760,'court-lob':590,'court-slice':720}[kind];
        if(paddlePitch){
          const drive=kind==='court-drive'||kind==='court-serve',slice=kind==='court-slice';
          const buzz=Math.exp(-t*(drive?41:57)),pitch=paddlePitch+variant*12;
          return edge*attack*buzz*((drive?.34:.20)*n.grit+.39*Math.sin(tau*t*pitch)+
            .17*Math.sin(tau*t*pitch*2.14)+(slice?.14:0)*n.low);
        }
        if(kind==='court-hit'||kind==='putt-hit'){
          const court=kind==='court-hit',gain=Math.exp(-t*(court?54:77));
          return edge*attack*gain*(n.grit*.30+.36*Math.sin(tau*t*(court?630:890))+
            .11*Math.sin(tau*t*(court?1330:1590)));
        }
        if(kind==='putt-cup'){
          return edge*attack*(n.low*.32*Math.exp(-t*19)+.21*Math.sin(tau*t*490)*Math.exp(-t*24)+
            .19*Math.sin(tau*t*742)*Math.exp(-Math.abs(t-.14)*32));
        }
        if(kind==='boing'){
          const phase=tau*(t*625-83*(1-Math.exp(-t*10))/10+Math.sin(t*26)*.7);
          return edge*attack*Math.exp(-t*10)*(.42*Math.sin(phase)+.15*Math.sin(phase*2.05));
        }
        if(kind==='bell'){
          const strike=(u)=>u<0?0:Math.min(1,u*155)*Math.exp(-u*6.6)*(
            .47*Math.sin(tau*u*1290)+.28*Math.sin(tau*u*1730)+.13*Math.sin(tau*u*2631));
          return edge*(strike(t)+strike(t-.17)*.71);
        }
        if(kind==='bird'){
          let value=0;
          for(let j=0;j<(variant===1?3:4);j++){
            const local=t-(j*.18+j*j*.015);
            if(local<=0||local>.13)continue;
            const wave=local*(1400+variant*290+j*110)+Math.sin(local*19)*(17+j*2);
            const envelope=Math.sin(Math.PI*local/.13)**1.25;
            value+=(Math.sin(tau*wave)+.21*Math.sin(tau*wave*2.03))*envelope*.51;
          }
          return value*edge;
        }
        if(kind==='paddles'){
          const offsets=variant===1?[0,.50,1.13]:[0,.65,1.42,1.96];
          return edge*offsets.reduce((mix,offset,i)=>{
            const u=t-offset;
            if(u<0||u>.16)return mix;
            const tone=Math.sin(tau*u*(560+(i+variant)%3*112))
              +.34*Math.sin(tau*u*1383)+n.grit*.55;
            return mix+tone*Math.min(u/.004,1)*Math.exp(-u*81)*(.42-i*.035);
          },0);
        }
        if(kind==='frogs'||kind==='waterfowl'){
          const frog=kind==='frogs',count=frog?3:2,spacing=frog?.22:.44;
          let result=0;
          for(let i=0;i<count;i++){
            const u=t-i*spacing, length=frog?.19:.31;
            if(u<=0||u>=length)continue;
            const pitch=frog?215+variant*22+i*14:346-i*51+variant*26;
            const phase=tau*u*(pitch-u*(frog?134:231));
            const envelope=Math.sin(Math.PI*u/length)**1.4;
            const voice=Math.sin(phase)+.43*Math.sin(phase*2)+.24*Math.sin(phase*3);
            result+=envelope*(voice*(frog?.25:.17)+n.low*.38)*(.72+.28*Math.sin(u*126));
          }
          return result*edge;
        }
        if(kind==='swing'){
          const arc=Math.sin(tau*t/(duration*2))**2;
          const creak=Math.sin(tau*t*(295+variant*46+22*Math.sin(t*3)));
          return edge*arc*(creak*.12+n.grit*.24)*(.46+.54*Math.sin(t*35)**2);
        }
        if(kind==='voices'){
          // Indistinct crowd texture, with no speech or identifiable words.
          let result=0;
          for(let i=0;i<4;i++){
            const u=t-i*.35, length=.83;
            if(u<=0||u>=length)continue;
            const pitch=122+i*29+variant*16;
            const phase=tau*(u*pitch+1.23*Math.sin(u*7+i));
            const syllables=.24+.76*Math.sin(u*(14+i*2))**2;
            result+=Math.sin(Math.PI*u/length)**1.5*syllables*
              (.09*Math.sin(phase*2)+.055*Math.sin(phase*3)+.032*Math.sin(phase*5)+n.low*.18);
          }
          return result*edge;
        }
        if(kind==='cricket'){
          // Night insects: short trills of a high, slightly detuned chirp, three to a phrase.
          let result=0;
          for(let i=0;i<3;i++){
            const u=t-i*.34;if(u<0||u>.26)continue;
            const pulse=Math.max(0,Math.sin(u*tau*21))**1.5,pitch=4320+variant*95+i*30;
            result+=pulse*Math.min(1,u*90)*(Math.sin(tau*u*pitch)*.1+Math.sin(tau*u*pitch*2.01)*.03);
          }
          return result*edge;
        }
        if(kind==='leaves'){
          return attack*edge*(n.grit*.16+n.low*.38)*Math.sin(Math.PI*t/duration)**1.6*(.62+.38*Math.sin(t*30));
        }
        if(kind==='slide'){
          const glide=Math.sin(Math.PI*t/duration)**1.7*(.6+.4*Math.sin(t*29));
          return attack*edge*glide*(n.grit*.20+n.low*.20+.08*Math.sin(tau*t*(344-t*98)));
        }
        if(kind==='splash'){
          const spray=.48*Math.exp(-t*8)*(1+.48*Math.sin(t*53));
          const flow=Math.exp(-t*4.6)*.46;
          return attack*edge*(n.grit*spray+n.low*flow+.045*Math.sin(tau*t*(186-t*89))*Math.exp(-t*13));
        }
        if(kind==='clink'){
          const tap=Math.exp(-t*20);
          const tone=.34*Math.sin(tau*t*(861+variant*74))+.20*Math.sin(tau*t*1361)+.09*Math.sin(tau*t*1837);
          return attack*edge*(tone*tap+n.grit*.14*Math.exp(-t*90));
        }
        if(kind==='play'){
          const pop=Math.exp(-t*37),bounce=.45*Math.exp(-Math.abs(t-.14)*37);
          return attack*edge*((pop+bounce)*n.low*.55+.28*Math.sin(tau*t*(106+variant*9))*pop);
        }
        if(kind==='wheel')return attack*edge*(n.grit*.38+Math.sin(tau*t*2140)*.10)*Math.exp(-t*135);
        if(kind==='pedal')return attack*edge*(n.low*.58+Math.sin(tau*t*305)*.20)*Math.exp(-t*39);
        const hit=Math.exp(-t*27),toe=Math.exp(-Math.abs(t-.084)*36)*.35;
        const weight=Math.sin(tau*t*(61+variant*6))*Math.exp(-t*31)*.43;
        const layer={
          grass:n.grit*.24*(hit+toe)+n.low*.42*toe,
          concrete:n.grit*.38*Math.exp(-t*67)+n.low*.26*hit,
          asphalt:n.grit*.18*(hit+toe)+n.low*.52*hit,
          gravel:n.grit*.43*(hit+toe)*(.62+.38*Math.sin(t*246+variant)),
          wood:n.white*.26*Math.exp(-t*64)+.26*Math.sin(tau*t*(155+variant*11))*Math.exp(-t*51)
        }[kind];
        return attack*edge*(weight+layer);
      });
    }
    function audioPan(input){
      if(ctx.createStereoPanner){const stereo=ctx.createStereoPanner();input.connect(stereo);return stereo;}
      return null;
    }
    // nearness (0–1) is the venue's distance falloff: far sounds lose their highs, as in open air.
    function play(name,bus,level,pan=0,nearness=1){
      if(level<=.001||!volume[bus]||ctx.state!=='running')return;
      const variant=Math.floor(random()*3),key=name+'/'+variant;
      if(!cues.has(key))cues.set(key,makeCue(name,variant));
      playBuffer(cues.get(key),bus,level,pan,.92+random()*.17,nearness);
    }
    function playBuffer(sample,bus,level,pan,rate,nearness=1){
      const source=ctx.createBufferSource(),gain=ctx.createGain(),stereo=audioPan(gain);
      source.buffer=sample;source.playbackRate.value=rate;
      gain.gain.value=level;
      if(stereo){stereo.pan.value=pan;stereo.connect(graph[bus]);}
      else gain.connect(graph[bus]);
      let air=null;
      if(nearness<.97){
        air=ctx.createBiquadFilter();air.type='lowpass';
        air.frequency.value=650+16000*Math.max(0,nearness)**2;air.Q.value=.5;
        source.connect(air);air.connect(gain);
      }else source.connect(gain);
      playing.add(source);
      source.onended=()=>{playing.delete(source);source.disconnect();air?.disconnect();gain.disconnect();stereo?.disconnect()};
      source.start();
    }
    function musicBuffer(){
      const beat=.50,notes=[[48,55,60,64],[45,52,57,60],[41,48,53,57],[43,50,55,59]];
      const duration=notes.length*4*beat;
      return buffer(duration,t=>{
        const b=Math.floor(t/beat), subdivision=Math.floor(t/(beat/2));
        const local=t-b*beat, up=t-subdivision*beat/2,chord=notes[Math.min(notes.length-1,Math.floor(b/4))];
        const pitch=note=>440*2**((note-69)/12);
        const lo=Math.sin(2*Math.PI*pitch(chord[0]-12)*local)*Math.exp(-local*8)*Math.min(1,local*120);
        const note=chord[[1,2,3,2,1,3,2,3][subdivision%8]];
        const phase=2*Math.PI*pitch(note)*up;
        const pluck=(Math.sin(phase)+.25*Math.sin(phase*2)+.12*Math.sin(phase*3))*Math.exp(-up*12)*Math.min(1,up*95);
        const kick=b%2===0?Math.sin(2*Math.PI*local*(74-local*141))*Math.exp(-local*25)*Math.min(1,local*120):0;
        return (lo*.26+pluck*.28+kick*.16)*Math.min(1,t*100,(duration-t)*100);
      });
    }
    // Court music: a relaxed neo-soul groove at 94 bpm, 16 bars in stereo. Electric piano comps over a round
    // bass, swung hats, a kick that gently ducks the keys, a soft pad under the second half and a sparse lead
    // with an echo. Notes are rendered once per pitch and length, then placed, so building it stays quick.
    function courtMusicBuffer(){
      const beat=60/94,rate=ctx.sampleRate,bars=16,frames=Math.round(bars*4*beat*rate),tau=2*Math.PI;
      const keys=[new Float32Array(frames),new Float32Array(frames)],drums=[new Float32Array(frames),new Float32Array(frames)];
      const hz=midi=>440*2**((midi-69)/12),cache=new Map();
      const render=(key,seconds,voice)=>{
        if(cache.has(key))return cache.get(key);
        const n=Math.round(seconds*rate),out=new Float32Array(n);
        for(let i=0;i<n;i++){const t=i/rate;out[i]=voice(t)*Math.min(1,t*400,(seconds-t)*40);}
        cache.set(key,out);return out;
      };
      // Place a rendered sound; seconds cuts it short with a quick release (a key let go).
      const place=(bus,at,sound,level,pan=0,seconds=Infinity)=>{
        const start=Math.round(at*beat*rate),l=Math.cos((pan+1)*Math.PI/4)*level,r=Math.sin((pan+1)*Math.PI/4)*level;
        const stop=Math.min(sound.length,Math.round(seconds*rate)),fade=Math.round(.06*rate),n=Math.min(sound.length,stop+fade);
        for(let i=0;i<n;i++){
          const v=sound[i]*(i<stop?1:1-(i-stop)/fade),j=(start+i)%frames;
          bus[0][j]+=v*l;bus[1][j]+=v*r;
        }
      };
      // Swing: off-beat eighths land a little late.
      const swung=at=>{const f=at-Math.floor(at);return Math.floor(at)+(f===.5?.58:f===.25?.29:f===.75?.83:f);};
      const piano=midi=>{const w=tau*hz(midi);return render('ep'+midi,1.36,t=>{
        const env=Math.exp(-t*2.1);
        return env*(1+.1*Math.sin(tau*4.6*t))*(Math.sin(w*t+.55*Math.sin(w*t)*Math.exp(-t*4))+.2*Math.sin(w*7.02*t)*Math.exp(-t*24));
      });};
      const bassNote=midi=>{const w=tau*hz(midi);return render('b'+midi,.85,t=>
        Math.exp(-t*1.6)*(Math.sin(w*t)+.32*Math.sin(2*w*t)*Math.exp(-t*5)+.1*Math.sin(3*w*t)));};
      const padNote=midi=>{const w=tau*hz(midi);return render('p'+midi,beat*8,t=>{
        const swell=Math.min(1,t/.9)*Math.min(1,(beat*8-t)/1.2);
        return swell*(.5*Math.sin(w*t)+.5*Math.sin(w*1.0045*t+1.3)+.12*Math.sin(2*w*t));
      });};
      const leadNote=midi=>{const f=hz(midi);return render('l'+midi,1.6,t=>{
        const vibrato=f*.005/5.2*Math.min(1,t*2.2),phase=tau*f*t+vibrato*Math.sin(tau*5.2*t);
        return Math.min(1,t*35)*Math.exp(-t*.8)*(Math.sin(phase)+.16*Math.sin(3*phase));
      });};
      const noisy=(key,seconds,shape)=>render(key,seconds,(()=>{let prev=0,low=0;return t=>{
        const white=random()*2-1,high=white-prev;prev=white;low+=(white-low)*.35;return shape(t,high,low);};})());
      const kick=render('kick',.38,t=>Math.sin(tau*(48*t+3.1*(1-Math.exp(-t*30))))*Math.exp(-t*8.5));
      const snare=noisy('snare',.26,(t,high,low)=>.7*low*Math.exp(-t*15)+.4*high*Math.exp(-t*22)+.45*Math.sin(tau*188*t)*Math.exp(-t*20));
      const hats=[0,1,2,3].map(v=>noisy('hat'+v,.07,(t,high)=>high*Math.exp(-t*60)));
      const openHat=noisy('open',.32,(t,high)=>high*Math.exp(-t*9));
      const shaker=noisy('shake',.08,(t,high)=>high*Math.min(1,t*90)*Math.exp(-t*45));
      // Voicings (no roots; the bass has them) and bass roots, one or two chords a bar.
      const C={F:[57,60,64,67],Em:[55,59,62,64],A7:[55,61,64,66],Dm:[53,57,60,64],Gm:[58,62,65,69],C9:[58,62,64,67],
        Bb:[57,62,65,69],Am:[55,60,64,67],D9:[54,57,60,64],Csus:[58,60,65,67]};
      const R={F:41,Em:40,A7:45,Dm:38,Gm:43,C9:48,Bb:46,Am:45,D9:50,Csus:48};
      const song=[['F'],['Em','A7'],['Dm'],['Gm','C9'],['F'],['Em','A7'],['Dm'],['Gm','C9'],
        ['Bb'],['Am'],['Gm'],['C9'],['Bb'],['Am','D9'],['Gm'],['Csus','C9']];
      const lead=[[],[],[],[],
        [[.5,72,.35],[1,74,.35],[1.5,76,1.1]],[[2.5,79,.35],[3,76,.35],[3.5,73,.7]],[[.5,74,.45],[1,77,.35],[1.5,76,.35],[2,74,1.3]],[[2.5,70,.35],[3,72,.6]],
        [[0,74,.7],[1,77,.35],[1.5,81,1.1]],[[.5,79,.35],[1,76,.35],[1.5,72,1.3]],[[0,74,.35],[.5,77,.35],[1,81,.35],[1.5,79,.35],[2,77,1.1]],[[1,76,.35],[1.5,74,.35],[2,72,1.5]],
        [[.5,77,.35],[1,81,.35],[1.5,84,.9],[3,81,.45]],[[0,79,.7],[1.5,76,.35],[2.5,78,.35],[3,81,.7]],[[.5,82,.35],[1,81,.35],[1.5,77,.35],[2,74,1.3]],[[1.5,72,.35],[2,74,.35],[2.5,76,1.1]]];
      const kicks=[];
      for(const [bar,chords] of song.entries()){
        const at=bar*4,first=chords[0],second=chords[1]??first,next=song[(bar+1)%bars][0];
        // Keys: a syncopated comp, voices rolled slightly and spread across the stereo field.
        for(const [beatAt,length,level,name] of [[0,1.3,.07,first],[1.5,.4,.045,first],[2.5,.9,.06,second],[3.5,.35,.04,second]])
          C[name].forEach((midi,i)=>place(keys,at+swung(beatAt)+i*.018,piano(midi),level,-.35+i*.23,length));
        // Bass: root, fifth, the second root, and a pickup into the next bar.
        place(keys,at,bassNote(R[first]),.2,0,.8);
        place(keys,at+swung(1.5),bassNote(R[first]+7),.11,0,.3);
        place(keys,at+2.5,bassNote(R[second]),.17,0,.75);
        place(keys,at+swung(3.5),bassNote(R[next]+(R[next]>R[second]?-1:1)),.1,0,.25);
        if(bar>=8&&bar%2===0)C[first].forEach((midi,i)=>place(keys,at,padNote(midi),.022,i%2?.45:-.45));
        for(const [beatAt,midi,length] of lead[bar]){
          place(keys,at+swung(beatAt),leadNote(midi),.05,.12,length);
          place(keys,at+swung(beatAt)+.75,leadNote(midi),.018,-.4,length);
        }
        // Drums: kick on one and the and of three (plus a push on even bars), snare on two and four.
        for(const k of bar%2?[0,2.5]:[0,1.83,2.5]){place(drums,at+k,kick,.5);kicks.push(at+k);}
        place(drums,at+1,snare,.2,.05);place(drums,at+3,snare,.2,.05);
        place(drums,at+swung(2.75),snare,.045,.05);
        if(bar%4===3){place(drums,at+swung(3.25),snare,.06,.05);place(drums,at+swung(3.75),snare,.09,.05);}
        for(let e=0;e<8;e++){
          const beatAt=e/2;
          if(e===7&&bar%2)place(drums,at+swung(beatAt),openHat,.03,.3);
          else place(drums,at+swung(beatAt),hats[(bar+e)%4],e%2?.065:.04,.3);
        }
        if(bar>=8)for(let e=0;e<16;e++)place(drums,at+swung(e/4),shaker,e%2?.022:.012,-.35);
      }
      // The kick ducks the keys and bass a little, which keeps the groove breathing.
      const duck=new Float32Array(frames).fill(1);
      for(const k of kicks){
        const start=Math.round(k*beat*rate);
        for(let i=0;i<rate*.35;i++){const j=(start+i)%frames;duck[j]=Math.min(duck[j],1-.32*Math.exp(-i/rate*10));}
      }
      const track=ctx.createBuffer(2,frames,rate);
      // Level matched to the earlier court track (RMS about .05), so the music sits under the game sounds.
      let power=0;
      const out=[track.getChannelData(0),track.getChannelData(1)];
      for(let c=0;c<2;c++)for(let i=0;i<frames;i++){const v=keys[c][i]*duck[i]+drums[c][i];out[c][i]=v;power+=v*v;}
      const gain=.05/(Math.sqrt(power/(2*frames))||1);
      for(let c=0;c<2;c++)for(let i=0;i<frames;i++)out[c][i]*=gain;
      return track;
    }
    function loop(name,bus,type,frequency,Q=.35,track=false){
      if(loops.has(name))return loops.get(name);
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      source.buffer=track==='court'?(courtTrack??=courtMusicBuffer()):track?(music??=musicBuffer()):noise;
      source.loop=true;
      if(!track){source.loopStart=.055;source.loopEnd=2.945;}
      filter.type=type;filter.frequency.value=frequency;filter.Q.value=Q;gain.gain.value=0;
      source.connect(filter);filter.connect(gain);
      const stereo=audioPan(gain);
      if(stereo)stereo.connect(graph[bus]);else gain.connect(graph[bus]);
      source.start(0,track?0:.12+random()*2);
      const result={source,filter,gain,stereo};loops.set(name,result);return result;
    }
    function updateLoop(name,bus,type,frequency,level,pan=0,rate=1,track=false){
      if(!loops.has(name)&&level===0)return;
      const item=loop(name,bus,type,frequency,.35,track);
      ramp(item.filter.frequency,frequency,.22);
      ramp(item.gain.gain,level,.17);
      ramp(item.source.playbackRate,rate);
      if(item.stereo)ramp(item.stereo.pan,pan,.19);
    }
    function setCourtMusic(on){
      courtMusic=on;
      if(on)precache('court-hit','court-bounce','court-serve','court-drive','court-dink','court-lob','court-slice',
        'court-swing','court-perfect','court-net','court-point','court-smash','court-dive','court-clap','court-crowd','court-cheer',
        'court-groan','court-gasp','court-fence');
      if(!active||ctx?.state!=='running')return;
      // The track takes a few hundred milliseconds to build: do it just after the court has appeared.
      if(on)setTimeout(()=>{if(courtMusic&&active&&ctx?.state==='running')updateLoop('court-music','places','lowpass',9000,.3,0,1,'court');},60);
      else if(loops.has('court-music'))stopLoop('court-music',loops.get('court-music'));
    }
    function scatter(name,kind,bus,pan,strength,interval,level,now){
      if(!volume[bus]||strength<.035){
        nextCue.delete(name);return;
      }
      if(!nextCue.has(name)){
        nextCue.set(name,now+.42+random()*Math.min(2.2,interval*.32));
        precache(kind);
        return;
      }
      if(now>=nextCue.get(name)){
        nextCue.set(name,now+interval*(.7+random()*.85));
        play(kind,bus,level*strength,pan,strength);
      }
    }
    function setArea(name){
      if(activeArea===name)return;
      activeArea=name;onArea(name);
    }
    function carPoint(road,station){
      let i=1;
      while(i<road.stations.length-1&&station>road.stations[i])i++;
      return between(road.path[i-1],road.path[i],
        limit((station-road.stations[i-1])/(road.stations[i]-road.stations[i-1]||1),0,1));
    }
    function trafficAudio(state,now){
      if(state.movingCars){
        traffic=null;
        let pan=0,level=0;
        for(const car of state.movingCars){
          const mix=spatialMix([car.x,car.y],state,330);
          if(mix.strength*.55>level){level=mix.strength*.55;pan=mix.pan;}
        }
        level*=1-.97*shelter(state);
        updateLoop('car','places','lowpass',345+level*1660,level,pan,.91+level*.62);
        return;
      }
      if(state.traffic&&now>=nextTraffic&&!traffic){
        nextTraffic=now+22+random()*32;
        if(state.traffic.distance<280){
          const direction=random()<.5?1:-1,speed=28+random()*22;
          const length=state.traffic.road.stations.at(-1);
          const start=limit(state.traffic.station-direction*175,0,length);
          const end=limit(state.traffic.station+direction*210,0,length);
          if(Math.abs(end-start)>20)traffic={road:state.traffic.road,start,end,speed,direction,time:now};
        }
      }
      let pan=0,level=0;
      if(traffic&&state.traffic){
        const offset=(now-traffic.time)*traffic.speed;
        if(offset>Math.abs(traffic.end-traffic.start))traffic=null;
        else{
          const p=spatialMix(carPoint(traffic.road,traffic.start+traffic.direction*offset),state,400);
          pan=p.pan;
          level=p.strength*.33*Math.min(1,offset/48,(Math.abs(traffic.end-traffic.start)-offset)/70);
        }
      }else traffic=null;
      level*=1-.97*shelter(state);
      updateLoop('car','places','lowpass',360+level*1800,level,pan,.88+level*.8);
    }
    // Inside the house the outdoors drops to a faint, muffled bed: no cars, birds or crickets.
    // On the pickleball court the outdoors is muted too, so the music and the game are all that is heard.
    const shelter=state=>courtMusic?1:limit(state.sheltered??0,0,1);
    function tick(){
      if(!active||ctx?.state!=='running'||!volume.master)return;
      const state=readScene();
      if(!state)return;
      const now=ctx.currentTime;
      // Gusts from three slow, unrelated sines: stronger and brighter in open ground.
      const gust=limit(.5+.32*Math.sin(now*.21)+.2*Math.sin(now*.53+1.3)+.1*Math.sin(now*1.37+.4),0,1)**2;
      const open=limit(state.open??.5,0,1);
      // Time of day and weather (world-env.js): stronger wind and rain in storms, birds by day, crickets at night.
      const amb=state.ambience||{};
      const stormy=limit(amb.wind??0,0,1),inn=shelter(state);
      updateLoop('wind','nature','lowpass',(360+560*gust)*(1+.5*stormy)*(1-.35*(amb.hush||0)),(.026+.062*gust)*(.55+.45*open)*(1+2.2*stormy)*(1-.4*(amb.hush||0))*(1-.85*inn),.12*Math.sin(now*.17),.34+.1*gust+.12*stormy);
      if(amb.rain>.03){
        updateLoop('rain-hiss','nature','highpass',2300,.075*amb.rain*(1-.7*inn),0,1);
        updateLoop('rain-body','nature','bandpass',620,.09*amb.rain*(1-.4*inn),.05*Math.sin(now*.3),.9);
      }else for(const name of ['rain-hiss','rain-body'])if(loops.has(name))ramp(loops.get(name).gain.gain,0,.4);
      ramp(graph.wet.gain,.1+.5*limit(state.space??0,0,1),.6);
      const present=new Set(),seenCues=new Set();
      let nearby='',loudest=.10;
      for(const venue of state.venues){
        const bus=venue.bus||'places';
        const {pan,strength}=spatialMix(venue.point,state,venue.range);
        const gain=strength*(venue.gain??1)*(1-.95*inn);
        if(venue.bed){
          const {type,frequency,level,rate=1,track}=venue.bed;
          const swell=track?1:.82+.18*Math.sin(now*.9+venue.point[0]);
          const filter=frequency*(track?.35+.65*strength:.78+.22*strength);
          venueLoops.set(venue.name,now);present.add(venue.name);
          updateLoop(venue.name,bus,type,filter,volume[bus]?gain*level*swell:0,pan,rate,track);
        }
        const cueStrength=venue.cueRange?spatialMix(venue.point,state,venue.cueRange).strength:strength;
        for(const [i,{kind,interval,level}] of (venue.cues||[]).entries()){
          const key=venue.name+'/'+i;
          seenCues.add(key);scatter(key,kind,bus,pan,cueStrength*(venue.gain??1)*(1-.97*inn),interval,level,now);
        }
        if(volume[bus]&&venue.label&&gain>loudest){nearby=venue.label;loudest=gain;}
      }
      for(const [name,lastHeard] of venueLoops){
        if(present.has(name))continue;
        const item=loops.get(name);
        if(!item||now-lastHeard>1.25){
          if(item)stopLoop(name,item);
          venueLoops.delete(name);
        }else ramp(item.gain.gain,0,.17);
      }
      // Strong gusts stir the nearest trees.
      seenCues.add('amb-birds');seenCues.add('amb-crickets');
      scatter('amb-birds','bird','nature',(random()-.5)*1.4,(amb.birds??0)*(1-.98*inn),6.5,.21,now);
      scatter('amb-crickets','cricket','nature',(random()-.5)*1.4,(amb.crickets??0)*(1-.98*inn),2.3,.15,now);
      seenCues.add('gust-leaves');
      scatter('gust-leaves','leaves','nature',(random()-.5)*.8,gust>.55?limit(state.trees??0,0,1)*(1-inn):0,3.4,.15,now);
      for(const name of nextCue.keys())if(!seenCues.has(name))nextCue.delete(name);
      setArea(nearby);
      if(volume.places>0)trafficAudio(state,now);
      else if(loops.has('car'))ramp(loops.get('car').gain.gain,0,.15);
    }
    function setLevels(values){
      Object.assign(volume,values);
      if(!ctx)return;
      for(const bus of ['motion','nature','places'])ramp(graph[bus].gain,limit(volume[bus],0,1),.055);
      ramp(graph.output.gain,audible()?limit(volume.master,0,1)*1.06:0,.045);
    }
    // Sound plays while walking or riding, and for the intro music on the welcome screen.
    function audible(){return enabled&&!document.hidden&&(active||intro)}
    function stopLoop(name,item){
      item.source.stop();item.source.disconnect();item.filter.disconnect();
      item.gain.disconnect();item.stereo?.disconnect();
      loops.delete(name);
    }
    function stopLoops(){
      for(const [name,item] of loops)stopLoop(name,item);
      venueLoops.clear();setArea('');
      for(const source of playing)source.stop();
      playing.clear();traffic=null;nextCue.clear();nextTraffic=0;
    }
    function activate(on){
      active=Boolean(on&&enabled&&!document.hidden);
      clearInterval(interval);interval=null;
      if(!ctx)return;
      resetTravel();
      if(active){
        setLevels(volume);
        const resume=ctx.resume();
        interval=setInterval(tick,100);
        precache(...surfaceNames.map(name=>'step-'+name),'wheel','pedal');
        resume.then(()=>{tick();if(courtMusic)setCourtMusic(true);}).catch(()=>{});
      }else{
        stopLoops();
        if(!intro||!enabled||document.hidden){
          graph.output.gain.cancelScheduledValues(ctx.currentTime);
          graph.output.gain.setValueAtTime(0,ctx.currentTime);
          if(ctx.state!=='closed')ctx.suspend().catch(()=>{});
        }
      }
      syncIntro();
    }

    // ---------------- intro music ----------------
    // A calm 30-second loop, rendered once offline from oscillators, then looped with fades.
    let intro=false,introSource=null,introGain=null,introBuffer=null,introRender=null,introSuspend=null;
    function setIntroMusic(on){
      if(intro===Boolean(on))return;
      intro=Boolean(on);
      syncIntro();
    }
    function syncIntro(){
      if(!ctx)return;
      if(intro&&enabled&&!document.hidden){
        clearTimeout(introSuspend);
        if(ctx.state!=='running')ctx.resume().catch(()=>{});
        setLevels(volume);
        void startIntro();
      }else stopIntro();
    }
    async function startIntro(){
      if(introSource)return;
      introBuffer??=await (introRender??=renderIntro().catch(()=>null));
      if(!introBuffer||introSource||!intro||!enabled||document.hidden)return;
      introGain=ctx.createGain();introGain.gain.value=0;introGain.connect(graph.output);
      introSource=ctx.createBufferSource();
      introSource.buffer=introBuffer;introSource.loop=true;
      introSource.connect(introGain);introSource.start();
      introGain.gain.setTargetAtTime(.9,ctx.currentTime,1.4);
    }
    function stopIntro(){
      if(!introSource)return;
      const source=introSource,gain=introGain,now=ctx.currentTime;
      introSource=introGain=null;
      gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.4);
      source.stop(now+2);
      source.onended=()=>{source.disconnect();gain.disconnect()};
      // Let the fade finish before pausing the audio device.
      clearTimeout(introSuspend);
      introSuspend=setTimeout(()=>{
        if(!active&&!intro&&ctx.state==='running'){
          graph.output.gain.setValueAtTime(0,ctx.currentTime);ctx.suspend().catch(()=>{});
        }
      },2100);
    }
    function renderIntro(){
      const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
      if(!Offline)return Promise.resolve(null);
      const rate=44100,beat=60/64,bars=8,loop=bars*4*beat,tail=4.5;
      const off=new Offline(2,Math.ceil((loop+tail)*rate),rate);
      const hz=midi=>440*2**((midi-69)/12);
      const panner=value=>{
        if(!off.createStereoPanner)return off.createGain();
        const p=off.createStereoPanner();p.pan.value=value;return p;
      };
      const master=off.createGain(),verb=off.createConvolver(),wet=off.createGain();
      master.gain.value=.8;verb.buffer=impulse(3.4,off);wet.gain.value=.62;
      master.connect(off.destination);master.connect(verb);verb.connect(wet);wet.connect(off.destination);
      // D major: Dmaj9, Bm7, Gmaj7, A6sus. Each chord holds two bars.
      const chords=[[38,57,62,64,66,69],[35,54,57,61,62,66],[31,55,59,62,66,69],[33,52,57,62,64,66]];
      function voice(type,frequency,start,end,envelope,pan,filter){
        const osc=off.createOscillator(),gain=off.createGain(),out=panner(pan);
        osc.type=type;osc.frequency.value=frequency;
        gain.gain.value=0; // silent until its envelope begins, which may be after the oscillator starts
        let last=osc;
        if(filter){const f=off.createBiquadFilter();f.type='lowpass';f.frequency.value=filter;osc.connect(f);last=f;}
        last.connect(gain);gain.connect(out);out.connect(master);
        envelope(gain.gain);osc.start(start);osc.stop(end);
      }
      const swell=(peak,start,hold,release)=>g=>{
        g.setValueAtTime(0,start);g.linearRampToValueAtTime(peak,start+2.4);
        g.setValueAtTime(peak,start+hold);g.linearRampToValueAtTime(0,start+hold+release);
      };
      const pluck=(peak,start,decay)=>g=>{
        g.setValueAtTime(0,start);g.linearRampToValueAtTime(peak,start+.014);
        g.exponentialRampToValueAtTime(.0001,start+decay);
      };
      for(let bar=0;bar<bars;bar++){
        const [bass,...notes]=chords[Math.floor(bar/2)%chords.length],start=bar*4*beat;
        if(bar%2===0){
          const hold=8*beat-.6;
          voice('sine',hz(bass),start,start+hold+2.2,swell(.11,start,hold,2),0,0);
          notes.forEach((midi,i)=>{
            for(const detune of [-1,1]){
              voice(i%2?'triangle':'sine',hz(midi)*(1+detune*.0023),start,start+hold+2.4,
                swell(.022/(1+i*.12),start+.08*i,hold,2.2),detune*(.16+.1*i),1250);
            }
          });
        }
        // A soft bell arpeggio, sparser in the second bar of each chord.
        const pattern=bar%2?[0,null,3,null,2,null,4,null]:[0,2,null,3,1,null,4,2];
        pattern.forEach((step,i)=>{
          if(step===null)return;
          const midi=notes[Math.min(notes.length-1,step)]+12,at=start+i*beat/2;
          const level=(i===0?.07:.048)*(.85+.15*Math.sin(bar*2.1+i)),pan=Math.sin(bar*1.7+i*1.3)*.5;
          voice('sine',hz(midi),at,at+2.6,pluck(level,at,2.5),pan,0);
          voice('sine',hz(midi)*2.003,at,at+1.2,pluck(level*.22,at,1.1),pan,0);
        });
      }
      return off.startRendering().then(rendered=>{
        // Fold the tail past the loop point back onto the start so the loop is seamless.
        const length=Math.round(loop*rate),out=ctx.createBuffer(2,length,rate);
        for(let c=0;c<2;c++){
          const data=rendered.getChannelData(c),target=out.getChannelData(c);
          target.set(data.subarray(0,length));
          for(let i=length;i<data.length;i++)target[(i-length)%length]+=data[i];
        }
        return out;
      });
    }
    async function toggle(on){
      if(on&&!ctx){
        try{if(!init()){onState('unavailable');return false}}
        catch{onState('unavailable');return false}
      }
      enabled=on;
      if(on){
        // Resume inside the click gesture. Paused again if no first-person view is active.
        try{await ctx.resume();}
        catch{enabled=false;onState('unavailable');return false}
      }
      activate(Boolean(readScene()));
      onState(enabled?'on':'off');
      return enabled;
    }
    function resetTravel(){
      lastStep=0;cadence=0;rollingMode=null;
      if(loops.has('tire'))ramp(loops.get('tire').gain.gain,0,.075);
    }
    function travel(moved,nextSurface,mode,speed,pedaling,seconds){
      if(!active||ctx?.state!=='running'||!volume.master||!volume.motion)return;
      surface=surfaceNames.includes(nextSurface)?nextSurface:'grass';
      if(mode!==rollingMode){resetTravel();rollingMode=mode;}
      if(mode==='bike'){
        const roll=moved>.0001?limit(speed/24,0,1):0;
        const profile={grass:[460,.20],concrete:[920,.16],asphalt:[738,.22],gravel:[1360,.27],wood:[620,.2]}[surface];
        updateLoop('tire','motion','bandpass',profile[0]+roll*322,profile[1]*roll,0,.64+roll*.78);
        if(roll&&volume.motion>0){
          cadence+=seconds;
          const tickLength=pedaling?.29:Math.max(.072,.19-speed*.0045);
          if(cadence>=tickLength){
            cadence%=tickLength;play(pedaling?'pedal':'wheel','motion',pedaling?.064:.067+roll*.048);
          }
        }else cadence=0;
      }else if(moved>0&&volume.motion>0){
        lastStep+=moved;
        const spacing=speed>6?2.65:2.25;
        if(lastStep>=spacing){
          lastStep%=spacing;
          play('step-'+surface,'motion',speed>6?.30:.22,(random()-.5)*.18);
        }
      }
    }
    function land(nextSurface){
      lastStep=0;
      if(!active||ctx?.state!=='running'||!volume.master)return;
      const ground=surfaceNames.includes(nextSurface)?nextSurface:'grass';
      play('step-'+ground,'motion',.4);
    }
    async function effect(name,level=.43,pan=0,nearness=1){
      if(!enabled&&!(await toggle(true)))return;
      if(active&&ctx?.state==='running')play(name,'motion',level,pan,nearness);
    }
    async function cartoonOuch(rate,pan){
      if(!active||ctx?.state!=='running'||!volume.master||!volume.motion)return;
      play('boing','motion',.32,pan);
      // A short synthesized “Ow!” shares the game's existing mixer and mute.
      const sample=await (ouchSample??=ctx.decodeAudioData(
        Uint8Array.from(atob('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'),c=>c.charCodeAt(0)).buffer
      ).catch(()=>null));
      if(sample&&active&&ctx.state==='running')playBuffer(sample,'motion',.77,pan,rate);
    }
    function unlock(){
      if(enabled&&!ctx)void toggle(true);
    }
    return {toggle,unlock,activate,resetTravel,travel,land,setLevels,setCourtMusic,setIntroMusic,effect,cartoonOuch,
      isEnabled:()=>enabled,introPlaying:()=>Boolean(introSource)};
  }
  window.ExplorerAudio={create,createSurfaceLookup};
})();
