/* Olde Highlander Explorer: data/neighbor-traits.js. Loaded in order by index.html; classic script sharing global scope.
   Every walker without a hand-written persona (data/neighbors.js) gets one made from these lists, picked by a hash of
   its walker group, so the same person has the same name and personality each visit. All made up: first names only,
   no real residents. makeNeighbor() returns the same shape as a hand-written persona, so js/neighbors.js voices both. */
'use strict';
const neighborTraits={
  names:['Linda','Tom','Maria','Jamal','Kenji','Sofia','Erik','Greta','Raj','Aisha','Ben','Carol','Diego','Hannah','Ingrid',
    'Jake','Kayla','Luis','Mei','Nate','Olga','Pete','Rosa','Sam','Tanya','Wes','Yolanda','Zach','Barb','Dale','Deb','Gary',
    'Joan','Kurt','Lori','Marv','Nancy','Rick','Sue','Ahmed','Fatima','Tou','Mai','Ana','Omar','Elena','Noah','Chloe','Owen',
    'Leah','Marcus','Brianna','Ruth','Hector','Ivy','Gunnar','Bev','Darnell','Nadia','Arjun','Colleen','Shawn','Lupe','Walt'],
  kids:['Max','Ella','Leo','Ava','Finn','Mia','Ollie','Zoe','Theo','Ruby','Eli','Nora','Jonah','Lily','Mateo','Hazel'],
  ages:['in their twenties','in their thirties','in their thirties','in their forties','in their forties','in their fifties',
    'in their sixties','retired','retired'],
  jobs:[
    ['nurse','I’m a nurse at the hospital. Twelve-hour shifts, but I wouldn’t trade it.'],
    ['high-school chemistry teacher','I teach chemistry at the high school. Yes, I’ve set off the smoke alarm. Twice.'],
    ['physical therapist','Physical therapist. I notice everyone’s posture, sorry. Yours is fine. Mostly.'],
    ['software developer','I write software from my spare bedroom. My commute is eleven steps.'],
    ['landscaper','I run a little landscaping crew. Spring is chaos, winter is snowplowing. Never a dull week.'],
    ['firefighter','Firefighter. Mostly it’s smoke detectors and kittens, and I’m okay with that.'],
    ['librarian','Children’s librarian. Story time is the most intense twenty minutes of my week.'],
    ['accountant','Accountant. Ask me again in April and I will cry.'],
    ['stay-at-home parent','Full-time parent. The pay is terrible, the hours are worse, ten out of ten would do it again.'],
    ['mail carrier','I deliver mail on the other side of town. Rain, snow, dogs: seen it all.'],
    ['bakery owner','I own a little bakery downtown. I’ve been up since 3:30, so forgive me if I yawn.'],
    ['pharmacist','Pharmacist. Every flu season I become a very popular person.'],
    ['engineer at a manufacturer','Mechanical engineer at a plant nearby. I design parts for machines that make other parts.'],
    ['school bus driver','I drive a school bus. Forty kids, one mirror, nerves of steel.'],
    ['hairstylist','Hairstylist. I know all the gossip, but my lips are sealed. Mostly.'],
    ['veterinary tech','Vet tech. I have been bitten by a chihuahua more times than by anything else.'],
    ['dental hygienist','Dental hygienist. Yes, I can tell you haven’t been flossing. I’m kidding! Probably.'],
    ['insurance agent','Insurance agent. I’m who you call after a hailstorm.'],
    ['piano teacher','I teach piano lessons from my living room. Lots of “Heart and Soul” in my life.'],
    ['college student home on break','College student, home on break. My mom is very excited to do my laundry. I mean, I’m doing it.']],
  retiredJobs:[
    ['retired machinist','Retired machinist. Thirty-eight years. Now I machine perfect lawn stripes.'],
    ['retired dairy farmer','Grew up milking cows. Retired now, but I still wake up at 4:30 for no reason.'],
    ['retired teacher','Taught fourth grade for thirty years. I still use my teacher voice on the squirrels.'],
    ['retired nurse','Retired nurse. I still check on everybody, can’t help it.'],
    ['retired trucker','Drove truck for thirty years. Now I drive my spouse to the grocery store, which is harder.'],
    ['retired banker','Retired from the bank. Now I count birds instead of money.']],
  hobbies:[
    ['ice fishing','Ice fishing. Sitting on a bucket in a shack in January is my happy place. Don’t ask why.'],
    ['gardening','Gardening. My tomatoes last summer were the size of softballs. I have pictures.'],
    ['the Packers','The Packers. Sundays are sacred. My blood pressure is not.'],
    ['baking kringle','Baking kringle. I’ve got a pecan one that will change your life.'],
    ['woodworking','Woodworking. I made our kitchen table. It wobbles a little. It has character.'],
    ['kayaking the lakes','Kayaking. You haven’t seen Lake Country until you’ve seen it at 6 AM from the water.'],
    ['curling','Curling! It’s like shuffleboard on ice, with brooms and yelling.'],
    ['polka dancing','Polka dancing. Don’t laugh, it’s a workout.'],
    ['jigsaw puzzles','Jigsaw puzzles. I’m on a 2,000-piece lighthouse. It’s all sky. It’s mocking me.'],
    ['cross-country skiing','Cross-country skiing. When the trails are groomed, you can’t keep me inside.'],
    ['golf','Golf. Badly, but with great enthusiasm.'],
    ['model trains','Model trains. My basement is a tiny Wisconsin with a tiny cheese factory.'],
    ['supper clubs','Supper clubs. Relish trays, Friday fish fry, the works. I’m on a mission to try them all.'],
    ['pickleball','Pickleball. I’m at the courts most mornings. Fair warning, I trash-talk.'],
    ['bowling league','Bowling league, Thursday nights. Our team name is a pun I won’t repeat.'],
    ['beekeeping','Beekeeping. Two hives. The honey is amazing; the bee stings, less so.'],
    ['birdwatching','Birdwatching. There’s a pair of sandhill cranes I’m pretty sure know my name.'],
    ['sourdough','Sourdough. My starter is named Doughlores. She’s doing great, thanks for asking.'],
    ['trail running','Trail running. Mud is just nature’s way of saying you’re doing it right.'],
    ['knitting','Knitting. Everyone I love gets a scarf whether they want one or not.']],
  temperaments:[
    'a cheerful chatterbox who could talk to a fence post','dry and deadpan, with a wicked sense of humor',
    'a little shy at first, then warm and sweet','bubbly and enthusiastic about absolutely everything',
    'folksy and down-to-earth, full of Wisconsin-isms like "oh, for cute"','friendly and a tiny bit nosy',
    'thoughtful and a bit philosophical','an incurable punster','a cheerful worrier who always mentions the forecast',
    'competitive about everything, in a good-natured way'],
  quirks:[
    ['rates every snowfall on a scale of one to ten','I rate every snowfall, one to ten. Last week’s was a solid six. Good packing snow.'],
    ['is convinced a fox lives behind the pond','I swear there’s a fox living back by the pond. Nobody believes me. I’ve named him Gerald.'],
    ['names every squirrel in the yard','The squirrels in my yard all have names. The fat one is Mayor Nutley.'],
    ['keeps a weather station in the backyard','I have a weather station in my backyard. Wind gusted to 31 yesterday. Nobody asked, but there you go.'],
    ['is training a new puppy, who stayed home today','We just got a puppy. He ate a shoe this morning, so he’s grounded.'],
    ['knows every dog in the neighborhood by name','I know every dog around here by name. The people? Working on it.'],
    ['refuses to wear a real coat until it drops below 20°F','I don’t wear a real coat until it’s under twenty. It’s a Wisconsin thing.'],
    ['is planning the perfect vegetable garden','I’m planning next year’s garden already. Graph paper and everything.'],
    ['collects snow globes','I collect snow globes. Two hundred and twelve. My spouse says that’s plenty. My spouse is wrong.'],
    ['is learning the bagpipes, to the neighbors’ dismay','I’m learning the bagpipes. Fitting, with the Scottish street names! The neighbors disagree.'],
    ['has strong opinions about cheese curds','Cheese curds have to squeak. If they don’t squeak, I don’t want them.'],
    ['is trying to walk 10,000 steps a day, every day','I’m on a 10,000-steps-a-day streak. Day 214. Can’t stop now.'],
    ['just finished their first marathon','I ran my first marathon this fall. I still walk down stairs backwards.'],
    ['is redoing their basement, slowly','We’re finishing the basement. It’s been “almost done” since spring.']],
  greetings:['{hello} Oh, hi there!','{hello} Hey, how’s it going?','{hello} Well hi! Beautiful day to be out, huh?',
    '{hello} Hi! Don’t think we’ve met. I’m {name}.','Oh! Hello! You startled me. I’m {name}.','{hello} Howdy, neighbor!'],
  byes:['Nice chatting! See you around.','Well, I’ll let you get on with your walk. Take care!','Good to meet you! Stay warm.',
    'Okay, gotta keep moving. Bye now!','See ya later! Holler if you need anything.'],
  doing:{
    trail:['taking a walk on the trails behind the homes','out stretching their legs on the trail'],
    walk:['out for a stroll on the sidewalk','walking around the block'],
    home:['just stepped out of the house for a walk','walking down the driveway and around the block'],
    amenities:['walking by the pool and the clubhouse'],
    social:['walking up to The Social on the hill']}
};
/* seed: any stable text for this walker group. info: {adults, kids, running, setting} where setting is a key of
   neighborTraits.doing. Same seed, same neighbor. */
function makeNeighbor(seed,{adults=1,kids=0,running=false,setting='walk'}={}){
  const T=neighborTraits;
  let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);
  const next=()=>{h=Math.imul(h^(h>>>15),2246822507)>>>0;h=Math.imul(h^(h>>>13),3266489909)>>>0;h^=h>>>16;return (h>>>0)/4294967296;};
  const pick=list=>list[Math.floor(next()*list.length)];
  const pickOther=(list,not)=>{let v;do v=pick(list);while(v===not&&list.length>1);return v;};
  const name=pick(T.names);
  const age=kids?pick(['in their thirties','in their forties']):running?pick(T.ages.slice(0,6)):pick(T.ages);
  const job=age==='retired'?pick(T.retiredJobs):pick(T.jobs);
  const shownAge=job[0].startsWith('college')?'about twenty':age;
  const hobby=pick(T.hobbies),quirk=pick(T.quirks),temperament=pick(T.temperaments);
  const partner=adults>1?pickOther(T.names,name):null,kid=kids?pick(T.kids):null;
  const other=partner||kid;
  const display=other?name+' & '+other:name;
  const pair=Boolean(other);
  const tag=s=>pair?name+': '+s:s;
  let bio=name+', '+(job[0].startsWith('retired')?'retired':shownAge)+'. Job: '+job[0]+'. Loves '+hobby[0]+'. Quirk: '+quirk[0]+'.';
  if(partner)bio+=' Walking with '+partner+', their partner or friend, who has their own opinions and chimes in.';
  if(kid)bio+=' Walking with '+kid+', their kid (about seven), who is blunt, curious and interrupts.';
  let voice='Personality: '+temperament+'.';
  if(running)voice+=' Out for a run, so a little out of breath, jogging in place while talking.';
  if(pair)voice+=' Two voices: mark who speaks, like "'+name+': ..." then "'+other+': ..." on its own line.';
  const doingList=T.doing[setting]||T.doing.walk;
  const greet=pick(T.greetings).replace('{name}',name);
  const invite=hobby[0]==='pickleball'?{kind:'rally',label:'Play pickleball with '+name,line:tag('Courts by the pool. First to ten returns. You in?')}:
    hobby[0]==='golf'?{kind:'putting',label:'Play mini golf',line:tag('There’s a nine-hole mini golf course at The Social. My handicap is… emotional.')}:
    kid?{kind:'slide',label:'Race '+kid+' down the slide',line:kid+': Race me down the blue slide! I always win!'}:null;
  return {
    speakers:[name,...(other?[other]:[])],kidSpeakers:kid?[kid]:[],running,
    name:display,role:job[0][0].toUpperCase()+job[0].slice(1)+' · into '+hobby[0],pair,generated:true,bio,voice,
    doing:running?'out for a run':pick(doingList),
    greet:[pair&&kid?tag(greet)+' — '+kid+': Hi! Who are you?':tag(greet)],
    again:[tag('Hey, you again! How’s the exploring going?')],
    topics:[['What do you do?',tag(job[1])],['What do you do for fun?',tag(hobby[1])],['Anything new with you?',tag(quirk[1])]],
    ...(invite?{invite}:{}),
    bye:[tag(pick(T.byes))]
  };
}
