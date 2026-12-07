// Prepares a publish of site/ to the artifact, and records one afterwards.
//
//   node tools/release.js          stamp versions, then list the files that differ from what is live
//   node tools/release.js --mark   after publishing: move the `live` git tag to HEAD (commit first)
//
// Stamping: every script and stylesheet that site/index.html loads gets ?v=<first 8 hex of its content
// hash>, so a changed file always gets a new URL (browsers fetch it fresh) and an unchanged one keeps its
// URL (browsers keep their cached copy). Nothing to remember by hand.
//
// What is live: the `live` tag marks the commit that was last published. Files under site/ that changed
// since then (committed or not, plus new ones) are listed with the JSON `files` argument for publish_files
// in patch mode. Deleted files are listed separately, for its `remove` argument.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),site=path.join(root,'site'),index=path.join(site,'index.html');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();

if(process.argv.includes('--mark')){
  if(git('status','--porcelain','--','site'))
    {console.error('site/ has uncommitted changes: commit what was published, then mark.');process.exit(1)}
  git('tag','-f','live','HEAD');
  console.log('live -> '+git('rev-parse','--short','HEAD')+'. Push the tag with: git push -f origin live');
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
let base;try{base=git('rev-parse','--verify','-q','live^{commit}')}catch{}
if(!base){console.error('No `live` tag: tag the commit that is published now (git tag live <commit>).');process.exit(1)}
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
