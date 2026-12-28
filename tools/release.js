// Prepares a publish of site/ to the artifact, and records one afterwards.
//
//   node tools/release.js          stamp versions, then list the files that differ from what is live
//   node tools/release.js --mark   after publishing: push HEAD to `live` and `main` (commit first)
//
// Stamping: every script and stylesheet that site/index.html loads gets ?v=<first 8 hex of its content
// hash>, so a changed file always gets a new URL (browsers fetch it fresh) and an unchanged one keeps its
// URL (browsers keep their cached copy). Nothing to remember by hand.
//
// What is live: origin's `live` branch marks the commit that was last published, and `main` follows it.
// Both steps refuse to run unless HEAD contains origin/live and origin/main, so a checkout that is behind
// cannot publish over newer work; nothing is ever force-pushed. Files under site/ that differ from
// origin/live (committed or not, plus new ones) are listed with the JSON `files` argument for publish_files
// in patch mode. Deleted files are listed separately, for its `remove` argument.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),site=path.join(root,'site'),index=path.join(site,'index.html');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();

const fail=msg=>{console.error(msg);process.exit(1)};

// The guard for both steps: read what origin has now and require HEAD to contain it.
try{git('fetch','-q','origin','+refs/heads/live:refs/remotes/origin/live','+refs/heads/main:refs/remotes/origin/main')}
catch{fail('Could not fetch `live` and `main` from origin, so it is unknown what is published. Nothing done.')}
const missing=['live','main'].filter(b=>{
  try{git('merge-base','--is-ancestor','origin/'+b,'HEAD');return false}catch{return true}
});
if(missing.length){
  const shallow=git('rev-parse','--is-shallow-repository')==='true';
  fail('Refusing: this checkout lacks commits that are on '+missing.map(b=>'origin/'+b).join(' and ')+'.\n'+
    (shallow?'This clone is shallow; run `git fetch --unshallow origin` first. Then ':'Run ')+
    missing.map(b=>'`git merge origin/'+b+'`').join(' and ')+', check the result, and start again at step 1.');
}

if(process.argv.includes('--mark')){
  if(git('status','--porcelain','--','site'))fail('site/ has uncommitted changes: commit what was published, then mark.');
  // No force: if someone else marked a publish since the guard ran, both branches are left as they are.
  try{git('push','--atomic','origin','HEAD:refs/heads/live','HEAD:refs/heads/main')}
  catch{fail('Push rejected; `live` and `main` are unchanged. If someone else published meanwhile, merge '+
    'origin/live, then publish again from step 1 so the artifact has both changes.')}
  console.log('live and main -> '+git('rev-parse','--short','HEAD')+', pushed to GitHub.');
  process.exit(0);
}

// 1. Stamp content versions into index.html.
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0,8);
let html=fs.readFileSync(index,'utf8');const stamped=[];
html=html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=")([^"?#:]+\.(?:js|css))(?:\?v=([^"#]*))?"/g,(all,head,file,old)=>{
  const abs=path.join(site,file);
  if(!fs.existsSync(abs)){console.error('index.html loads a missing file: '+file);process.exitCode=1;return all}
  const v=hash(abs);if(v!==old)stamped.push(file);
  return head+file+'?v='+v+'"';
});
if(stamped.length){fs.writeFileSync(index,html);console.log('Stamped new versions: '+stamped.join(', '))}

// 2. Files that differ from the live commit.
const base=git('rev-parse','--verify','origin/live');
const lines=s=>s?s.split('\n'):[];
const changed=new Set([...lines(git('diff','--name-only',base,'--','site')),
  ...lines(git('ls-files','--others','--exclude-standard','--','site'))]);
const files=[],removed=[];
for(const f of [...changed].sort()){
  const rel=f.replace(/^site\//,'');
  if(fs.existsSync(path.join(root,f)))files.push({as:rel,path:path.join(root,f)});else removed.push(rel);
}
if(!files.length&&!removed.length){console.log('Nothing differs from live ('+base.slice(0,7)+').');process.exit(process.exitCode||0)}
console.log('Differs from live ('+base.slice(0,7)+'): '+files.length+' to publish'+(removed.length?', '+removed.length+' to remove':''));
console.log('files='+JSON.stringify(files));
if(removed.length)console.log('remove='+JSON.stringify(removed));
