/* Load the existing game shell first. All selectors that combine multiple
   subjects share the same validated, ordered bank set. Old sessions always
   use the original release adapters, including all historical versions. */
(function(root){
 'use strict';
 // Inline images remain the fallback for older browsers and offline files.
 function watchPhotos(){
  if(!root.IntersectionObserver||location.protocol==='file:')return;
  const observer=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){
    e.target.removeAttribute('data-offscreen');
    observer.unobserve(e.target);
   }
  },{rootMargin:'220px 0px'});
  const photos=document.querySelectorAll('.gamecard .photo');
  for(const photo of photos){
   if(photo.closest('[data-category="boards"]'))continue;
   photo.setAttribute('data-offscreen','');
   observer.observe(photo);
  }
 }
 watchPhotos();
 const source=Array.from(document.querySelector('#lessonSources').content.querySelectorAll('script[src]'));
 const urls=new Map(source.map(tag=>[tag.getAttribute('src').split('?')[0],tag.getAttribute('src')]));
 const loader=root.PlayLoader={started:false};
 let failed=false;
 const onError=()=>{failed=true};
 function scripts(keys){
  return Promise.all(keys.map(key=>new Promise((resolve,reject)=>{
   const el=document.createElement('script');
   el.async=false;el.onload=resolve;el.onerror=()=>reject(new Error(key));el.src=urls.get(key);
   document.body.append(el);
  }))).then(()=>{if(failed)throw new Error('Laden van een spelonderdeel mislukt.')});
 }
 const names=[...urls.keys()];
 if(location.protocol==='file:')names.splice(names.indexOf('smooth-dice-renderer.js'),0,'dice-textures.js');
 urls.set('dice-textures.js','dice-textures.js');
 const originalHash=location.hash;
 const between=(first,last)=>names.slice(names.indexOf(first),names.indexOf(last)+1);
 const opening=[...between('release-policy.js','data-bundle.js'),...between('game-engine-registry.js','route-architecture.js'),
  'grammar-catalog.js',...between('data/c1-between-lines.js','new-activities.js').filter(key=>key!=='quick-lesson-guidance.js'),'lesson-storage-adapter.js'];
 const intent=['[data-practice-open]','[data-practice-engine]','[data-main]:not([data-main="play"])','[data-open-main]',
  '[data-category="cards"]','[data-category="words"]','[data-category="workforms"]','[data-board]','[data-dicegame]',
  '[data-dice-preparation]','[data-cardgame]','[data-activity]',
  '[data-nav-resume]','[data-menu-resume]','#resumeBtn','#collectionResume','[data-library-board]'].join(',');
 const data=new Map();
 function read(url,priority="auto"){
  if(!data.has(url))data.set(url,fetch(url,{priority}).then(response=>{
   if(!response.ok)throw new Error(url);
   return response.json();
  }).catch(error=>{data.delete(url);throw error}));
  return data.get(url);
 }
 const manifest=root.PlayManifest;
 // A hint only starts the relevant family. Never infer intent from a
 // disabled card or download other subjects on pointer movement.
 const preferred={boards:'quick',dice:'conversation',words:'grammar',cards:'conversation',workforms:'quick'};
 function warm(group){
  const family=preferred[group];
  if(!family||navigator.connection?.saveData)return;
  read(manifest.groups[family],'high').catch(()=>{});
 }
 const lessonScripts=['quick-lesson-guidance.js','content-runtime.js','data/content-catalog.js','content-bank-adapters.js','lesson-storage.js',
   'data/lesson-guidance.js','content-guidance.js','content-ui.js','content-overview.js','content-lessons.js'];
 // Fetch before execution. The original, ordered registration still runs
 // only after the current data and any saved session have been checked.
 const hints=new Set();
 function preload(keys){
  for(const key of keys){
   if(hints.has(key)||!urls.has(key))continue;
   const link=document.createElement('link');
   link.rel='preload';link.as='script';link.href=urls.get(key);
   document.head.append(link);hints.add(key);
  }
 }
 function prepareBoard(){
  if(navigator.connection?.saveData)return;
  warm('boards');
  // Only after entering the board picker. The next screen also offers
  // cross-family mixes and needs the full, ordered choice index.
  const background=()=>{
   if(loading||root.LessonUI||!document.querySelector('#screen-boards.active'))return;
   for(const url of [manifest.catalog,manifest.guidance,...Object.values(manifest.groups)])
    read(url,'low').catch(()=>{});
  };
  if(root.requestIdleCallback)root.requestIdleCallback(background,{timeout:350});
  else setTimeout(background,80);
 }
 // Never substitute a current item for an older revision. This test uses
 // the same bank key as the runtime. Only the runtime can validate a session.
 function historical(config){
  if(!config)return false;
  const refs=config.selected_content_refs;
  return !Array.isArray(refs)||!refs.length||refs.some(ref=>{
   const prefix=manifest.identities[ref.content_bank_id];
   return !prefix||!ref.immutable_version_ref?.startsWith(prefix);
  });
 }
 async function previousLessons(){
  try{
   if(!root.indexedDB)return false;
   const db=root.LessonStorageAdapters.createIndexedDBAdapter(root.indexedDB);
   const recent=await db.list('recent_session');
   return recent.some(item=>historical(item.session_config_snapshot));
  }catch{return true}
 }
 let loading;
 function lessons(){
  if(root.LessonUI)return Promise.resolve();
  if(loading)return loading;
  loading=(async()=>{
   if(await previousLessons()){
    await scripts(names.filter(name=>!opening.includes(name)&&name!=='app-navigation.js'));
    if(!root.ContentUI||!root.LessonUI)throw new Error('Controleer de opgeslagen les.');
    return;
   }
   preload(lessonScripts);
   const [catalog,guidance,...sets]=await Promise.all([manifest.catalog,manifest.guidance,...Object.values(manifest.groups)].map(url=>read(url)));
   const entries=sets.flat().sort((a,b)=>a.order-b.order);
   for(const {bank} of entries)if(Object.hasOwn(root.E1Release.banks,bank.bank_id))root.E1Release.banks[bank.bank_id]=bank;
   root.PreparedPlay={catalog,entries};
   root.DIGIBORD_CONTENT_GUIDANCE=guidance;
   root.addEventListener('error',onError,true);
   try{
    await scripts(lessonScripts);
    if(!root.ContentUI||!root.LessonUI)throw new Error('Les niet beschikbaar.');
   }finally{root.removeEventListener('error',onError,true)}
  })();
  return loading;
 }
 let last=0;
 function onClick(event){
  const category=event.target.closest('[data-category]')?.dataset.category;
  if(root.LessonUI)return;
  if(!loading&&category==='boards')prepareBoard();
  else if(!loading&&category)warm(category);
  const target=event.target.closest(intent);
  if(!target||target.disabled){last++;return}
  event.preventDefault();event.stopImmediatePropagation();
  const id=++last;
  target.setAttribute('aria-busy','true');
  const notify=setTimeout(()=>{if(id===last)toast('Oefeningen laden…')},220);
  lessons().then(()=>{
   if(id===last&&target.isConnected)target.click();
  }).catch(()=>{
   if(!root.PreparedPlay)loading=null;
   toast('Oefeningen niet geladen. Probeer opnieuw of vernieuw de pagina.');
  }).finally(()=>{clearTimeout(notify);target.removeAttribute('aria-busy')});
 }
 function classic(){
  if(root.DigiBordArchiveReview||!root.PlayManifest||location.protocol==='file:')return true;
  try{
   const state=JSON.parse(localStorage.getItem('taalroute-digibord-v020')||'{}');
   return historical(state.contentSessionConfig);
  }catch{return true}
 }
 async function start(){
  root.addEventListener('error',onError,true);
  try{
   if(classic()){
    await scripts(names);
    if(!root.ContentUI||!root.ContentRuntime)throw new Error('Les niet hersteld.');
   }else{
    preload(['app-navigation.js']);
    await scripts(opening);
    if(APP.contentSessionConfig||APP.last||!['','#/spelen','#/speelborden','#/dobbelspellen'].includes(location.hash))await lessons();
    else{
     window.addEventListener('popstate',()=>{last++});
     document.addEventListener('click',onClick,true);
     for(const event of ['pointerover','focusin'])document.addEventListener(event,e=>{
      const category=e.target.closest('[data-category]')?.dataset.category;
      if(category&&!loading&&navigator.connection?.saveData!==true)warm(category);
     },true);
    }
    await scripts(['app-navigation.js']);
   }
   await root.AppNavigation.ready;
   if(['#kaartenkast','#kaartspellen'].includes(originalHash))goScreen('cards');
   loader.started=true;
  }finally{root.removeEventListener('error',onError,true)}
 }
 loader.lessons=lessons;
 loader.ready=start();
})(globalThis);
