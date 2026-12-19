// Execute the existing approved bank adapters at build time, not on every visit.
// Keep the original loader for archived lessons, comparison and recovery.
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const assert=require('node:assert/strict');
process.chdir(path.join(__dirname,'..'));
const html=fs.readFileSync('index.html','utf8');
const read=f=>fs.readFileSync(f,'utf8');
const sources=[...html.matchAll(/<script [^>]*?src="([^"?]+)[^"]*"/g)].map(m=>m[1]).filter(x=>!x.includes('taalroute-menu/')&&!x.startsWith('play-')&&!x.startsWith('data/play/'));
const ctx=vm.createContext({console,structuredClone,URLSearchParams,setTimeout,clearTimeout});
ctx.window=ctx;
for(const f of sources){
 if(['app.js','reasoning-tasks.js','new-activities.js','curriculum.js','words-activity.js','storage-migration.js','data/tongbrekers-migration.js','smooth-dice-renderer.js','smooth-dice.js','dice-textures.js','context-tools.js','board-viewport.js','lesson-storage-adapter.js','lesson-storage.js'].includes(f))continue;
 if(f==='content-ui.js'){
  const text=read(f);
  vm.runInContext(text.slice(0,text.indexOf(' const teacherFamilies='))+'})(globalThis);',ctx,{filename:f});
  break;
 }
 vm.runInContext(read(f),ctx,{filename:f});
}
const entries=ctx.ContentRuntime.banks();
console.log(entries.length,ctx.ContentRuntime.items().length,entries.reduce((s,e)=>s+e.previousVersions.length,0));
const guidance=ctx.DIGIBORD_CONTENT_GUIDANCE;
assert.equal(entries.length,35);assert.equal(ctx.ContentRuntime.items().length,12254);
const check=process.argv.includes('--check'),pkg='data/play/';
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
function emit(file,data){
 if(check){assert.equal(hash(fs.readFileSync(file)),hash(data),'Run node scripts/prepare-play.cjs: '+file)}
 else fs.writeFileSync(file,data);
}
if(!check)fs.mkdirSync(pkg,{recursive:true});
function payload(name,value){
 const data=JSON.stringify(value),file=pkg+name+'-'+hash(data).slice(0,16)+'.json';
 emit(file,data);return file;
}
const {banks,...core}=ctx.E1Release;
const manifest={};
const sets=new Map();
for(const [order,{bank,previousVersions,immutableKey,...meta}] of entries.entries()){
 const group=meta.familyId;
 if(!sets.has(group))sets.set(group,[]);
 sets.get(group).push({bank,meta,order,immutableKey});
}
const {historicalBindings,...current}=guidance;
const routes=ctx.DIGIBORD_CONTENT_CATALOG;
manifest.groups=Object.fromEntries([...sets].map(([key,items])=>[key,payload(key,items)]));
manifest.guidance=payload('guidance',current);
manifest.catalog=payload('catalog',routes);
const mini={...core,banks:Object.fromEntries(Object.entries(banks).map(([id,b])=>[id,{bank_id:id,source_version:b.source_version}]))};
const header='// Generated from the canonical release. See scripts/prepare-play.cjs.\n';
manifest.identities=Object.fromEntries(entries.map(e=>[e.bank.bank_id,e.bank.bank_id+'@'+e.immutableKey+'/']));
emit(pkg+'core.js',header+'if(!globalThis.DigiBordArchiveReview)globalThis.E1Release='+JSON.stringify(mini)+';\nglobalThis.PlayManifest='+JSON.stringify(manifest)+';\n');
