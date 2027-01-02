// Picks the check scenes that a change can affect, and splits them across machines. Used by .github/workflows/check.yml.
//   node tools/check-plan.js [base]      compares HEAD with base (default origin/live, the published version)
//   node tools/check-plan.js --all       every scene
// Prints why, then the machines as JSON (also written to $GITHUB_OUTPUT as `matrix`). Each entry goes in CHECK_ONLY for check.sh.
// A file listed below runs its own scenes plus `always`. Any other file, or a base that can't be compared, runs everything:
// when in doubt, leave a file off the list.
'use strict';
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8',maxBuffer:1<<28});
const names=[...fs.readFileSync(path.join(__dirname,'check.sh'),'utf8').matchAll(/^  run ([a-z0-9-]+) +"/gm)].map(m=>m[1]);
const always=['day','night-car'];                        // start-up, outdoors, day and night
const basement=/^(basement-|finished-|inside-basement|inside-great)/,none=/^$/;
const rules=[
  [/^site\/(data\/basement-[a-z]+|js\/basement-design)\.js$/,basement],
  [/^site\/js\/(house-interior|house-fixtures|house-interactives|interior-design|interior-model-birchwood|interior-registry)\.js$|^site\/data\/interior-birchwood(-levels)?\.js$/,/^(basement-|finished-|inside-|use-)/],
  [/^site\/js\/clubhouse-interior\.js$/,/^(inside-club-|club-)/],
  [/^site\/(js\/traced-interiors|data\/traced-plans)\.js$/,/^inside-(traced|town)/],
  [/^site\/(js\/region-traffic|data\/traffic-network)\.js$/,/^(region-|parkway-|night-overview|late-night)/],
  [/^site\/js\/neighbors\.js$|^site\/data\/(neighbors|neighbor-traits|local-calendar)\.js$/,/^talk-/],
  [/^site\/js\/(pickleball|minigolf|sources|plan-export|table-tennis|table-tennis-game)\.js$/,none],     // the pickleball and table tennis rules run in the `walking` job
  [/^(.*\.md|\.gitignore|plans\/.*|tools\/pickleball-.*|tools\/table-tennis-.*|tools\/check-traced-.*|tools\/release\.js)$/,none]
];
function pick(){
  if(process.argv[2]==='--all')return {why:'all scenes asked for',scenes:names};
  const base=process.argv[2]||'origin/live';let changed;
  try{changed=git('diff','--name-only','--no-renames',base,'HEAD').split('\n').filter(Boolean);}catch{return {why:'cannot compare with '+base,scenes:names};}
  const unstamped=ref=>git('show',ref+':site/index.html').replace(/\?v=[0-9a-f]+/g,'');
  const on=new Set(always),notes=[];
  for(const f of changed){
    if(f==='site/index.html'&&unstamped(base)===unstamped('HEAD'))continue;       // only the version stamps moved
    const picture=f.match(/^tools\/baselines\/(.+)\.png$/);
    if(picture){if(names.includes(picture[1]))on.add(picture[1]);continue;}
    const rule=rules.find(r=>r[0].test(f));
    if(!rule)return {why:f+' can affect any scene',scenes:names};
    notes.push(f);for(const n of names)if(rule[1].test(n))on.add(n);
  }
  return {why:'changed since '+base+': '+(notes.join(', ')||'nothing that is drawn'),scenes:names.filter(n=>on.has(n))};
}
const {why,scenes}=pick(),machines=Math.min(12,Math.ceil(scenes.length/2)),split=Array.from({length:machines},(_,i)=>scenes.filter((_,k)=>k%machines===i).join(','));
console.log(why+'\n'+scenes.length+' of '+names.length+' scenes on '+machines+' machines');
console.log(JSON.stringify(split,null,1));
if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'matrix='+JSON.stringify(split.map((only,i)=>({n:i+1,only})))+'\n');
