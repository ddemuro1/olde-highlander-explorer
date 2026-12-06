/* Olde Highlander Explorer: passport.js. Loaded in order by index.html; classic script sharing global scope. */
/* The neighborhood passport: one small, locally saved record shared by pickleball, mini golf and the
   slide ride. Pure data functions (no DOM, no storage), so the test page can exercise them.
   Saved under fieldplan-passport-v1. The older keys (fieldplan-activity-bests-v1 and
   fieldplan-slide-best-v1) are only ever read here to seed it, and keep being written as before. */
const Passport=(()=>{
  const key='fieldplan-passport-v1';
  const kinds=['rally','golf9','slide'];
  const names={rally:'Pickleball',golf9:'Mini golf',slide:'Slide ride'};
  // Golf counts strokes, so lower is better there. Challenge goals are friendly, not hard.
  const lowerIsBetter={golf9:true};
  const goals={rally:8,golf9:40,slide:15};
  const goalText={rally:'Keep a rally going for '+goals.rally+' returns',
    golf9:'Finish the nine holes in '+goals.golf9+' strokes or fewer',
    slide:'Collect '+goals.slide+' thistle tokens in one slide lap'};
  const unit={rally:' returns',golf9:' strokes',slide:' tokens'};
  const stamps=[
    ['first-rally','First rally','Play pickleball'],
    ['first-golf','First round','Finish nine holes'],
    ['first-slide','First splash','Finish a slide lap'],
    ['rally-10','Rally of 10','Ten returns in a row'],
    ['golf-35','Steady putter','Nine holes in 35 or fewer'],
    ['slide-25','Token trail','25 tokens in one lap'],
    ['golden','Golden thistle','Grab a golden token'],
    ['all-three','Neighborhood regular','Try all three activities'],
    ['daily-1','Daily done','Finish a daily challenge'],
    ['daily-3','Three-day streak','Daily challenges on three days in a row']
  ];
  const stampIds=stamps.map(s=>s[0]);
  const int=(v,min=0)=>Number.isInteger(v)&&v>=min?v:0;
  const dateKey=(date=new Date())=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
  const dayNumber=day=>{const [y,m,d]=day.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5);};
  function blank(){
    return {v:1,bests:{rally:0,golf9:0,slide:0},plays:{rally:0,golf9:0,slide:0},tokens:0,golden:0,
      stamps:{},daily:{date:'',kind:'',done:false,score:0},streak:{last:'',count:0},migrated:false};
  }
  const better=(kind,a,b)=>!a?b:!b?a:(lowerIsBetter[kind]?Math.min(a,b):Math.max(a,b));
  // Cleans whatever was saved (any shape) and folds in the older keys, which are never changed.
  function migrate(saved,legacy={}){
    const out=blank(),s=saved&&typeof saved==='object'?saved:{};
    for(const kind of kinds){
      out.bests[kind]=int(s.bests?.[kind],kind==='golf9'?9:1);
      out.plays[kind]=int(s.plays?.[kind]);
    }
    out.tokens=int(s.tokens);out.golden=int(s.golden);
    for(const id of stampIds)if(typeof s.stamps?.[id]==='string')out.stamps[id]=s.stamps[id];
    if(s.daily&&typeof s.daily==='object'&&typeof s.daily.date==='string'&&kinds.includes(s.daily.kind))
      out.daily={date:s.daily.date,kind:s.daily.kind,done:s.daily.done===true,score:int(s.daily.score)};
    if(s.streak&&typeof s.streak.last==='string')out.streak={last:s.streak.last,count:int(s.streak.count)};
    out.migrated=s.migrated===true||!saved;
    // Older bests can only improve a passport best, never lower it.
    out.bests.rally=better('rally',out.bests.rally,int(legacy.rally,1));
    out.bests.golf9=better('golf9',out.bests.golf9,int(legacy.golf9,9));
    out.bests.slide=better('slide',out.bests.slide,int(legacy.slide,1));
    // Anything already earned in an old save earns its stamp too.
    const since='earlier';
    const give=id=>{if(!out.stamps[id])out.stamps[id]=since;};
    if(out.bests.rally)give('first-rally');
    if(out.bests.golf9)give('first-golf');
    if(out.bests.slide)give('first-slide');
    if(out.bests.rally>=10)give('rally-10');
    if(out.bests.golf9&&out.bests.golf9<=35)give('golf-35');
    if(out.bests.slide>=25)give('slide-25');
    if(out.golden)give('golden');
    if(kinds.every(k=>out.bests[k]))give('all-three');
    return out;
  }
  // The same challenge for everyone on a given day, spread evenly over the three activities.
  function dailyKind(day){
    return kinds[((dayNumber(day)%3)+3)%3];
  }
  function award(data,id,day,gained){
    if(data.stamps[id])return;
    data.stamps[id]=day;gained.push(id);
  }
  // Record one result. Returns the new stamps and whether the daily challenge was just finished.
  function record(data,kind,value,day,{tokens=0,golden=0}={}){
    const gained=[],result={gained,newBest:false,dailyDone:false};
    if(!kinds.includes(kind)||!(value>0))return result;
    if(better(kind,data.bests[kind],value)===value&&value!==data.bests[kind]){data.bests[kind]=value;result.newBest=true;}
    if(kind==='rally')award(data,'first-rally',day,gained);
    if(kind==='golf9')award(data,'first-golf',day,gained);
    if(kind==='slide')award(data,'first-slide',day,gained);
    if(kind==='rally'&&value>=10)award(data,'rally-10',day,gained);
    if(kind==='golf9'&&value<=35)award(data,'golf-35',day,gained);
    if(kind==='slide'&&value>=25)award(data,'slide-25',day,gained);
    if(kinds.every(k=>data.bests[k]))award(data,'all-three',day,gained);
    if(data.daily.date!==day)data.daily={date:day,kind:dailyKind(day),done:false,score:0};
    if(kind===data.daily.kind){
      const hit=lowerIsBetter[kind]?value<=goals[kind]:value>=goals[kind];
      if(better(kind,data.daily.score,value)===value)data.daily.score=value;
      if(hit&&!data.daily.done){
        data.daily.done=true;result.dailyDone=true;
        const yesterday=data.streak.last&&dayNumber(day)-dayNumber(data.streak.last)===1;
        data.streak={last:day,count:yesterday?data.streak.count+1:data.streak.last===day?data.streak.count:1};
        award(data,'daily-1',day,gained);
        if(data.streak.count>=3)award(data,'daily-3',day,gained);
      }
    }
    return result;
  }
  function collect(data,{tokens=0,golden=0},day){
    data.tokens+=tokens;data.golden+=golden;
    const gained=[];
    if(golden)award(data,'golden',day,gained);
    return gained;
  }
  function played(data,kind){if(kinds.includes(kind))data.plays[kind]++;}
  // What the daily challenge looks like today (also tells a stale saved day apart from today's).
  function today(data,day){
    const kind=dailyKind(day),same=data.daily.date===day;
    return {kind,name:names[kind],goal:goalText[kind],done:same&&data.daily.done,score:same?data.daily.score:0,
      streak:data.streak.last&&dayNumber(day)-dayNumber(data.streak.last)<=1?data.streak.count:0};
  }
  const show=(kind,value)=>value?value+unit[kind]:'not yet';
  // Plain text for copying or sharing. Contains no names, places or other personal details.
  function shareText(data,day){
    const t=today(data,day),earned=stampIds.filter(id=>data.stamps[id]).length;
    return ['Olde Highlander Explorer · Neighborhood passport · '+day,
      'Daily: '+t.name+' — '+(t.done?'done ✓ ('+show(t.kind,t.score)+')':t.score?'in progress ('+show(t.kind,t.score)+')':'not yet')+
        (t.streak?' · '+t.streak+'-day streak':''),
      'Bests: Pickleball '+show('rally',data.bests.rally)+' · Mini golf '+show('golf9',data.bests.golf9)+' · Slide '+show('slide',data.bests.slide),
      'Thistle tokens '+data.tokens+' (golden '+data.golden+') · Stamps '+earned+'/'+stamps.length,
      'Can you beat it?'].join('\n');
  }
  return {key,kinds,names,goals,goalText,unit,stamps,lowerIsBetter,blank,migrate,dailyKind,record,collect,played,today,shareText,dateKey};
})();
