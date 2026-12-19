
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const STORE='taalroute-digibord-v020', SETTINGS_STORE='taalroute-poc0141-settings';
let APP={last:null,level:'A2',boardStates:{rotterdam:{},zwolle:{}},turn:{mode:'individual',active:0},sound:true,storyCount:3};
try{APP={...APP,...JSON.parse(localStorage.getItem(STORE)||'{}')}}catch{}
APP=DigiRoutes.migrateApp(APP,window.DIGIBORD_DATA);
function publicRoute(){return DigiRoutes.resolve(APP.level)}
function routeLabel(value=APP.level){return DigiRoutes.label(value)}
function save(){if(globalThis.DigiStorageBackupError)return;globalThis.AppNavigation?.captureCard();APP.displayRoute=publicRoute();try{localStorage.setItem(STORE,JSON.stringify(APP));window.LessonUI?.checkpoint();globalThis.AppNavigation?.schedule()}catch{toast('Bewaren is niet beschikbaar in deze browser.')}}
function esc(value){return (globalThis.AppWording?.text(value)??String(value??'')).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function safeColor(value){return /^#[0-9a-f]{3,8}$/i.test(value)?value:'#2389e8'}
function lessonText(value){return globalThis.AppWording?.text(value)??String(value??'')}
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),1700)}
function settingsState(){try{return JSON.parse(localStorage.getItem(SETTINGS_STORE)||'{}')}catch{return {}}}
function participants(){
 const s=settingsState(), defs=['Cursist 1','Cursist 2','Cursist 3','Cursist 4'];
 return Array.isArray(s.participants)?s.participants.filter(p=>p.present!==false):defs.map((name,i)=>({id:'p'+i,name,color:['#2389e8','#cf4d42','#4a8d69','#8165c7','#df9829','#269f9b','#d65d91','#426f9d'][i]}))
}
// Five complete turns, retaining individual actions within each turn.
let undoHistory=[];
function gameIsBusy(){if(APP.last?.data?.kind==='content-dice')return contentDiceBusy;return APP.last?.type==='board'?boardBusy:APP.last?.type==='taalworp'?languageBusy:APP.last?.type==='story'?storyBusy:APP.last?.type==='card'?cardBusy:APP.last?.type==='word'?wordBusy:APP.last?.type==='activity'?!!window.DigiActivities?.isBusy():false}
try{undoHistory=JSON.parse(localStorage.getItem(STORE+'-undo')||'[]')}catch{}
function storeUndo(){if(globalThis.DigiStorageBackupError)return;try{localStorage.setItem(STORE+'-undo',JSON.stringify(undoHistory))}catch{}updateUndo()}
function updateUndo(){const b=$('#undoAction');if(!b)return;const step=undoHistory.at(-1)?.steps.at(-1);b.disabled=!step||gameIsBusy();b.title=step?'Laatste spelactie herstellen: '+step.label:'Nog geen spelactie';b.querySelector('span').textContent='Laatste spelactie herstellen';globalThis.AppNavigation?.schedule();}
function rememberAction(label){
 if(!APP.last||gameIsBusy())return;
 const word=APP.last.type==='word'?{round:structuredClone(wordRound)}:null;
 const app=structuredClone(APP);delete app.navigation;
 const snap={label,app,dice:structuredClone(twDiceState),mode:currentMode(),word,support:$('#cardSupport')?.classList.contains('open'),supportSection:$('#cardSupport')?.dataset.section};
 const context=APP.last.type+'-'+JSON.stringify(APP.last.data)+'-'+currentMode();
 if(!undoHistory.length||undoHistory.at(-1).closed||undoHistory.at(-1).context!==context)undoHistory.push({steps:[],context,closed:false});
 undoHistory.at(-1).steps.push(snap);undoHistory.at(-1).closed=['beurt afronden','volgende kaart','volgende ronde'].includes(label);undoHistory=undoHistory.slice(-5);storeUndo();
}
function undoLastAction(){
 if(gameIsBusy())return toast('De beweging wordt eerst afgerond.');
 const group=undoHistory.at(-1),snap=group?.steps.pop();if(!snap)return;
 if(!group.steps.length)undoHistory.pop();else group.closed=false;APP={...structuredClone(snap.app),navigation:APP.navigation};twDiceState=structuredClone(snap.dice);
 settingsPatch({pawnMode:snap.mode,route:selectedTaskRoute().label});syncLevelSelect();
 resumeLast(true);
 if(snap.word){wordRound=validWZRound(snap.word.round)?structuredClone(snap.word.round):snap.word.round?.version===3&&Array.isArray(snap.word.round.selected)?structuredClone(snap.word.round):newSentenceRound();startWords(wordRound.version===4?'wz':'build')}
 if($('#cardSupport')){const box=$('#cardSupport');box.classList.toggle('open',!!snap.support);box.dataset.section=snap.supportSection||'help';$('#cardHelp')?.setAttribute('aria-expanded',!!snap.support&&box.dataset.section==='help');$('#cardExample')?.setAttribute('aria-expanded',!!snap.support&&box.dataset.section==='example')}
 save();storeUndo();toast('Hersteld: '+snap.label);
}
function rememberPrimary(){
 const type=APP.last?.type;if(type==='activity'||type==='card'&&APP.cardKind!=='story')return;if(type==='board')rememberAction($('#taskDrawer').classList.contains('open')?'beurt afronden':'worp',!$('#taskDrawer').classList.contains('open'));
 else if(type==='word')rememberAction('volgende kaart');
 else rememberAction(type==='taalworp'||type==='story'?'worp':type==='card'?'volgende kaart':'antwoord',['taalworp','story'].includes(type)||type==='card'&&APP.cardKind==='story');
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.id==='undoAction'){undoLastAction();return}
 if(b.id==='primaryGame'){if(APP.last?.type==='board'&&!$('#taxiChoice').hidden)return;rememberPrimary();return}
 const actions={taskDone:['beurt afronden',false],takeTaxi:['watertaxi',false],stayOnRoad:['hoofdweg kiezen',false],twFinish:['beurt afronden',false],storyFinish:['beurt afronden',false],drawVerb:['kaart trekken',true],wordNext:['volgende ronde',true]};
 if(actions[b.id])rememberAction(...actions[b.id]);
},true);
function currentMode(){const s=settingsState();return ['class','groups','pairs','individual'].includes(s.pawnMode)?s.pawnMode:(['class','groups','pairs','individual'].includes(APP.turn.mode)?APP.turn.mode:'individual')}
function teamMode(mode){return mode==='groups'||mode==='pairs'}
function teamInfo(mode,ppl=participants()){
 if(mode==='pairs')return{count:Math.max(1,Math.ceil(ppl.length/2)),prefix:'d',label:'Duo'};
 return{count:settingsState().groupCount||4,prefix:'g',label:'Groep'};
}
function goScreen(id,cardPreview=null){
 if(globalThis.AppNavigation?.beforeScreen(id)===false)return;
 if(globalThis.ReleasePolicy?.enabled&&['words','workforms','activities','collection','curriculum'].includes(id)&&!(id==='collection'&&(ReleasePolicy.cardAllowed(cardPreview)||cardPreview==='c1-between-lines'))){
  if(!globalThis.ContentUI)return;
  return ContentUI.open({...(id==='words'?{family:GrammarCatalog.familyId}:{}),engine:({workforms:'WHEEL',activities:'WHEEL'})[id]});
 }
 stopTongueAudio();
 if(id==='cards'){if(!globalThis.ReleasePolicy?.enabled)return startCards(APP.cardKind||'conversation');renderCardMenu()}
 setBoardMenu(false);
 BoardViewport.disconnect();
 if(id==='collection')renderCollection();
 if(id==='mycollection')updateResume();
 $$('.screen').forEach(x=>x.classList.remove('active'));$('#screen-'+id)?.classList.add('active');
 $$('.navitem').forEach(n=>n.classList.toggle('active',(id==='play'||['boards','dice','cards','words','workforms','activities','game','collection'].includes(id))?n.dataset.main==='play':n.dataset.main===id));
 syncLevelSelect(id==='game'&&APP.last?.type==='card');SmoothDice.mount();globalThis.AppNavigation?.afterScreen(id);
}
function home(){goScreen('play');updateResume()}
function setBoardMenu(open){
 if(open)$('#boardOptions')?.classList.remove('open');
 $('#appHeader').classList.toggle('board-menu-open',open);
 $('#boardMenuToggle').setAttribute('aria-expanded',String(open));
 $('#boardMenuToggle').textContent=open?'Sluit menu':'Menu';
}
$('#boardMenuToggle').onclick=()=>setBoardMenu($('#boardMenuToggle').getAttribute('aria-expanded')!=='true');
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#boardMenuToggle').getAttribute('aria-expanded')==='true'){setBoardMenu(false);$('#boardMenuToggle').focus()}});
$('#collectionResume').onclick=()=>APP.last?resumeLast():home();
$('#collectionStorySets').onclick=()=>openCabinet('story');
$$('[data-home]').forEach(b=>b.onclick=home);$$('[data-category]').forEach(b=>b.onclick=()=>goScreen(b.dataset.category));$$('[data-open-main]').forEach(b=>b.onclick=()=>goScreen(b.dataset.openMain));$$('.navitem').forEach(b=>b.onclick=()=>goScreen(b.dataset.main==='play'?'play':b.dataset.main));

let settingsRouteAtOpen,settingsOpener;
function openSettings(page){settingsOpener=document.activeElement;globalThis.AppNavigation?.settingsOpened();if(globalThis.DigiStorageBackupError)return toast('Maak eerst ruimte vrij voor de reservekopie.');settingsPatch({route:routeLabel(),...(['tasks','didactic'].includes(page)?{page}:{})});settingsRouteAtOpen=settingsState().route;const frame=$('#settingsOverlay iframe');frame.onload=()=>{const dialog=$('#settingsOverlay');if(!dialog.open)dialog.showModal();dialog.classList.add('open');try{frame.contentDocument.querySelector('.back-btn')?.focus()}catch{frame.focus()}};frame.src='settings/index.html'}
function closeSettings(){$('#settingsOverlay iframe').onload=null;const selected=settingsState().route;if(selected&&selected!==settingsRouteAtOpen)selectLevel(DigiRoutes.resolve(selected));$('#settingsOverlay').classList.remove('open');$('#settingsOverlay').close();if($('#screen-practice').classList.contains('active'))globalThis.ContentUI?.applyLayout();refreshCurrentGame();globalThis.AppNavigation?.settingsClosed();const opener=settingsOpener?.isConnected&&settingsOpener.checkVisibility()?settingsOpener:$('#appHeader .hdr001-menu-trigger');opener?.focus()}
$('#settingsOverlay').addEventListener('cancel',e=>{e.preventDefault();closeSettings()});
function syncFullscreen(){
 const active=!!document.fullscreenElement,button=$('#fullscreenBtn');
 button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',active?'Volledig scherm verlaten':'Volledig scherm');button.title=button.getAttribute('aria-label');
}
$('#fullscreenBtn').onclick=async e=>{
 // Pointer activation returns Space to the game; keyboard activation keeps button focus.
 if(e.detail>0)$('#fullscreenBtn').blur();
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{toast('Volledig scherm is niet beschikbaar in deze browser. Gebruik de fullscreenfunctie van je browser.')}
 syncFullscreen();
};
document.addEventListener('fullscreenchange',syncFullscreen);syncFullscreen();
$('#settingsBtn').innerHTML=gameIcon('settings');$('#settingsBtn').onclick=openSettings;$$('[data-open-settings]').forEach(b=>b.onclick=()=>openSettings(b.dataset.settingsPage));
function settingsContext(){const lesson=!!$('#screen-game.active')&&!!APP.last,session=lesson?globalThis.ContentRuntime?.activeSession():null;return {lesson,board:lesson&&APP.last.type==='board',mode:currentMode(),route:session?.display_routes?.length===1?DigiRoutes.label(session.display_routes[0]):routeLabel()}}
window.addEventListener('message',async e=>{
 if(e.source!==$('#settingsOverlay iframe').contentWindow||e.origin!==location.origin)return;
 if(e.data?.type==='taalroute-close-settings'){closeSettings();toast('Instellingen bijgewerkt.');return}
 if(e.data?.type!=='taalroute-settings-action')return;
 if(e.data.action==='finish'&&settingsContext().lesson){closeSettings();globalThis.AppNavigation?.finish();return}
 const target={'Dobbelspellen':'dice','Kaartspellen':'cards','Grammatica en zinsbouw':'practice'}[e.data.family];
 if(e.data.action==='family'&&['practice','cards','dice'].includes(target)){
  if(!window.ContentUI&&window.PlayLoader){
   try{await window.PlayLoader.lessons()}catch{return toast('Oefeningen niet geladen. Probeer opnieuw.')}
   if(!$('#settingsOverlay').classList.contains('open'))return;
  }
  const level=DigiRoutes.resolve(settingsContext().route);closeSettings();if(target==='practice')ContentUI.open({family:GrammarCatalog.familyId,level,keepLevel:true});else goScreen(target)}
});

function setLast(type,label,data={}){globalThis.AppNavigation?.enterGame(type,data);APP.last={type,label,data};save();updateResume()}
function updateResume(){
 const blocked=globalThis.ReleasePolicy?.enabled&&!['story','taalworp'].includes(APP.last?.type)&&!(APP.last?.type==='card'&&ReleasePolicy.cardAllowed(APP.last.data?.kind))&&!ReleasePolicy.sessionAllowed(APP.contentSessionConfig);
 const message=!APP.last?'Nog geen spel gestart':blocked?'Je les is bewaard · nu niet beschikbaar':APP.last.label;
 for(const id of ['resumeBtn','collectionResume']){const button=$('#'+id);button.hidden=false;button.style.display='';button.disabled=!APP.last||!!blocked;}
 $('#resumeText').textContent=message;
 $('#collectionResume').previousElementSibling.textContent=message;
}
$('#resumeBtn').onclick=()=>{if(!APP.last)return toast('Start eerst een spel.');resumeLast()};
function resumeLast(fromMemory=false){
 if(globalThis.ReleasePolicy?.enabled&&APP.last?.type==='card'&&ReleasePolicy.cardAllowed(APP.last.data?.kind))return startCards(APP.last.data.kind);
 if(APP.last?.type==='taalworp')return startTaalworp(APP.last.data.setIds||APP.last.data.setId||'SET_A2_BASIS',{resume:true});
 if(APP.last?.type==='story')return startStory(APP.last.data.collections||APP.last.data.collection||'basis');
 if(globalThis.ReleasePolicy?.enabled&&!ReleasePolicy.sessionAllowed(APP.contentSessionConfig))return toast(ReleasePolicy.message);
 if(fromMemory){if(APP.contentSessionConfig)globalThis.ContentRuntime?.restoreSession(APP.contentSessionConfig);else globalThis.ContentRuntime?.clearSession();}
 if(window.contentRestoreError&&APP.contentSessionConfig)return toast('De oorspronkelijke inhoud is niet beschikbaar. Open Mijn lessen om je opties te bekijken.');
 if(APP.contentSessionConfig&&ContentRuntime.activeSession()?.selected_game_engine)return fromMemory?ContentUI.launch(ContentRuntime.activeSession(),{resume:true}):window.LessonUI?.resumeActive();
 const l=APP.last;if(!l)return;
 if(l.type==='board')startBoard(l.data.board); if(l.type==='taalworp')startTaalworp(l.data.setIds||l.data.setId||'SET_A2_BASIS'); if(l.type==='story')startStory(l.data.collections||l.data.collection||'basis'); if(l.type==='card')startCards(l.data.kind||'conversation'); if(l.type==='word')startWords(l.data.kind||'build'); if(l.type==='activity')DigiActivities.start(l.data.kind);
}
updateResume();

const RUNTIME = window.DIGIBORD_DATA || {};
let taskBank = RUNTIME.taskBank || null;
const directBank = RUNTIME.directBank || {cards:[],shapes:[]};
let tw = (RUNTIME.taalworpManifest && RUNTIME.taalworpSets)
  ? {manifest:RUNTIME.taalworpManifest,sets:RUNTIME.taalworpSets}
  : null;
let story = RUNTIME.storydice || null;
let routeCache = {...(RUNTIME.routes || {})};
function runtimeReady(kind){
 if(kind==='board') return !!(routeCache.rotterdam && routeCache.zwolle);
 if(kind==='taalworp') return !!tw;
 if(kind==='story') return !!story;
 return true;
}


function gameIcon(name){
 const paths={sequence:'<path d="M10 6h11M10 12h11M10 18h11M3 4h1v4M3 11c0-2 3-2 3 0 0 1-3 2-3 3h3M3 17h2l-1 2c3-1 3 3-1 2"/>',sort:'<path d="M3 5h18M6 10h12M9 15h6M11 20h2"/>',memory:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',library:'<path d="M3 3v18M7 3v18M11 3v18M15 3l6 18"/>',layers:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',tag:'<path d="M3 3h7l11 11-7 7L3 10z"/><circle cx="7" cy="7" r="1"/>',chart:'<path d="M4 20V16M10 20V11M16 20V6M22 20V2"/>',notebook:'<rect x="5" y="3" width="16" height="18" rx="2"/><path d="M3 7h4M3 12h4M3 17h4M10 7h7M10 11h7"/>',tree:'<path d="M5 3v12a4 4 0 0 0 4 4h5M5 7h9"/><rect x="14" y="4" width="7" height="6" rx="1"/><rect x="14" y="16" width="7" height="6" rx="1"/>',gauge:'<path d="M4 19a10 10 0 1 1 16 0ZM12 13l4-5"/><circle cx="12" cy="13" r="1"/>',clipboard:'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="2" width="6" height="5" rx="1"/><path d="M9 12h6M9 16h4"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',shuffle:'<path d="m18 2 4 4-4 4M18 14l4 4-4 4M2 18h3c6 0 8-12 14-12h3M2 6h3c2 0 3 1 4 3M15 15c1 2 2 3 4 3h3"/>',clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',play:'<path d="m8 5 12 7-12 7z"/>',save:'<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',board:'<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18"/>',wheel:'<circle cx="12" cy="12" r="10"/><path d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5"/>',dice:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',"verbs": "<path d=\"M13 5h8\" />\n  <path d=\"M13 12h8\" />\n  <path d=\"M13 19h8\" />\n  <path d=\"m3 17 2 2 4-4\" />\n  <path d=\"m3 7 2 2 4-4\" />", "spelling": "<path d=\"M13 21h8\" />\n  <path d=\"m15 5 4 4\" />\n  <path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" />", "puzzles": "<path d=\"M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z\" />", "tongue": "<path d=\"M12 19v3\" />\n  <path d=\"M19 10v2a7 7 0 0 1-14 0v-2\" />\n  <rect x=\"9\" y=\"2\" width=\"6\" height=\"13\" rx=\"3\" />", "idioms": "<path d=\"M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z\" />\n  <path d=\"M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z\" />", "conversation": "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\" />", "mission": "<circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <circle cx=\"12\" cy=\"12\" r=\"6\" />\n  <circle cx=\"12\" cy=\"12\" r=\"2\" />", "story": "<path d=\"M12 5v16\" />\n  <path d=\"M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z\" />", "bulb": "<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\" />\n  <path d=\"M9 18h6\" />\n  <path d=\"M10 22h4\" />", "eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\" />\n  <circle cx=\"12\" cy=\"12\" r=\"3\" />", "more": "<circle cx=\"12\" cy=\"12\" r=\"1\" />\n  <circle cx=\"19\" cy=\"12\" r=\"1\" />\n  <circle cx=\"5\" cy=\"12\" r=\"1\" />", "cards": "<path d=\"M7 2h10\" />\n  <path d=\"M5 6h14\" />\n  <rect width=\"18\" height=\"12\" x=\"3\" y=\"10\" rx=\"2\" />", "people": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" />\n  <path d=\"M16 3.128a4 4 0 0 1 0 7.744\" />\n  <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" />\n  <circle cx=\"9\" cy=\"7\" r=\"4\" />", "help": "<circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\" />\n  <path d=\"M12 17h.01\" />", "rules": "<path d=\"M12 5v16\" />\n  <path d=\"M16 13h2\" />\n  <path d=\"M16 9h2\" />\n  <path d=\"M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z\" />\n  <path d=\"M6 13h2\" />\n  <path d=\"M6 9h2\" />", "options": "<path d=\"M10 5H3\" />\n  <path d=\"M12 19H3\" />\n  <path d=\"M14 3v4\" />\n  <path d=\"M16 17v4\" />\n  <path d=\"M21 12h-9\" />\n  <path d=\"M21 19h-5\" />\n  <path d=\"M21 5h-7\" />\n  <path d=\"M8 10v4\" />\n  <path d=\"M8 12H3\" />", "undo": "<path d=\"M9 14 4 9l5-5\" />\n  <path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\" />", "settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" />\n  <circle cx=\"12\" cy=\"12\" r=\"3\" />", "lock": "<circle cx=\"12\" cy=\"16\" r=\"1\" />\n  <rect x=\"3\" y=\"10\" width=\"18\" height=\"12\" rx=\"2\" />\n  <path d=\"M7 10V7a5 5 0 0 1 10 0v3\" />", "unlock": "<circle cx=\"12\" cy=\"16\" r=\"1\" />\n  <rect width=\"18\" height=\"12\" x=\"3\" y=\"10\" rx=\"2\" />\n  <path d=\"M7 10V7a5 5 0 0 1 9.33-2.5\" />"};
 return `<svg class="game-icon lucide-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||''}</svg>`;
}
function pawnShape(color){const c=safeColor(color),id='pawn-shade-'+(pawnShape.serial=(pawnShape.serial||0)+1);return `<g><defs><radialGradient id="${id}" cx="30%" cy="22%" r="80%"><stop offset="0" stop-color="white" stop-opacity=".5"/><stop offset=".45" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="#082950" stop-opacity=".38"/></radialGradient></defs><ellipse cx="0" cy="2" rx="14" ry="3.5" fill="#102c45" opacity=".2"/><path d="M0-19C-8-19-13-11-13-4C-13 3 13 3 13-4C13-11 8-19 0-19Z" fill="${c}" stroke="#102c45" stroke-opacity=".3" stroke-width="1.5"/><path d="M-10-4Q0 1 10-4" fill="none" stroke="#102c45" stroke-opacity=".15" stroke-width="3"/><ellipse cy="-27" rx="9.5" ry="10" fill="${c}" stroke="#102c45" stroke-opacity=".3" stroke-width="1.5"/><path d="M0-19C-8-19-13-11-13-4C-13 3 13 3 13-4C13-11 8-19 0-19Z" fill="url(#${id})"/><ellipse cy="-27" rx="9.5" ry="10" fill="url(#${id})"/><path d="M-8-8Q-7-14-3-15" fill="none" stroke="white" stroke-opacity=".3" stroke-width="3" stroke-linecap="round"/></g>`}
function playerPawn(color){return `<svg class="player-pawn" viewBox="-17 -41 34 48" aria-hidden="true">${pawnShape(color)}</svg>`}
function cardFan(){return `<svg class="game-icon card-fan-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="15" height="21" rx="2.5" transform="rotate(-15 11.5 18.5)"/><rect x="14" y="5" width="15" height="21" rx="2.5" transform="rotate(15 21.5 15.5)"/><rect x="9" y="3" width="15" height="23" rx="2.5" fill="currentColor" fill-opacity=".22"/></svg>`}
function gameBar(primaryHtml,board=false){
 const ppl=participants(),mode=currentMode();let actorHtml='';
 if(mode==='class')actorHtml=board?'<div class="chip active">Klassikaal</div>':'';
 else if(teamMode(mode)){
   const info=teamInfo(mode,ppl),teams=Array.from({length:info.count},(_,i)=>{
    if(mode==='pairs'){const names=ppl.slice(i*2,i*2+2).map(p=>p.name);return names.length?`${info.label} ${i+1} · ${names.join(' + ')}`:`${info.label} ${i+1}`}
    return `${info.label} ${i+1}`
   });
   const active=APP.turn.active%Math.max(1,teams.length),ordered=teams.slice(active).concat(teams.slice(0,active));
   actorHtml=ordered.slice(0,4).map((g,i)=>`<div class="chip ${i===0?'active':''}">${esc(g)}</div>`).join('');
 }else{
   if(APP.turn.active>=ppl.length)APP.turn.active=0;
   const ordered=ppl.slice(APP.turn.active).concat(ppl.slice(0,APP.turn.active));
   actorHtml=ordered.slice(0,4).map((p,i)=>`<div class="chip ${i===0?'active':''}">${playerPawn(p.color)}${esc(p.name)}</div>`).join('')+(ppl.length>4?`<div class="chip">+${ppl.length-4}</div>`:'');
 }
 const tongue=APP.last?.type==='card'&&APP.cardKind==='tongue';
 const undo=`<button class="game-action undo-action" id="undoAction" ${undoHistory.length?'':'disabled'} aria-label="Laatste spelactie herstellen">${gameIcon('undo')}<span>Laatste spelactie herstellen</span></button>`;
 const modeSelect='<label class="game-turn-label" for="modeSelect">Spelbeurten</label><select class="mode-select" id="modeSelect" aria-label="Spelbeurten"><option value="individual">Individueel</option><option value="class">Klassikaal</option><option value="groups">Groepen</option><option value="pairs">Duo\'s</option></select>';
 const footer=`<footer class="gamebar">${board?`<div class="board-players"><div class="board-players-heading"><span>${mode==='groups'?'Groepen':mode==='pairs'?"Duo's":mode==='class'?'Samen spelen':'Spelers'}</span>${undo}</div><div class="turnzone">${actorHtml}</div></div>`:`<div class="turnzone">${modeSelect}${actorHtml}</div>`}<div class="primary-slot">${primaryHtml}</div><div class="right-actions">${board?'':undo}${tongue?'':`<button class="game-action" data-ghelp aria-label="${contentVertSession()?'Lesuitleg':'Spelhulp'}" title="${contentVertSession()?'Uitleg bij deze les':'Hulp bij het spel'}">${gameIcon('help')}<span>${contentVertSession()?'Lesuitleg':'Spelhulp'}</span></button><button class="game-action" data-grules>${gameIcon('rules')}<span>Spelregels</span></button>`}<button class="game-action" data-goptions>${gameIcon('options')}<span>${board?'Bordopties':'Opties'}</span></button></div></footer>`;
 if(board)return footer;
 const split=footer.indexOf('<div class="primary-slot">'),tools=footer.indexOf('<div class="right-actions">');
 return '<footer class="gamebar">'+footer.slice(split,tools)+'<details class="game-tools"><summary>'+gameIcon('options')+'Bediening</summary><div class="game-tools-body">'+footer.slice('<footer class="gamebar">'.length,split)+footer.slice(tools,-'</footer>'.length)+'</div></details></footer>';

}
const compactGameTools=matchMedia('(max-width:900px), (max-height:650px)');
function syncGameTools(){
 const tools=$('.game-tools');if(!tools)return;
 const footer=tools.closest('.gamebar'),body=tools.querySelector('.game-tools-body'),turns=footer.querySelector('.turnzone'),actions=footer.querySelector('.right-actions');
 tools.open=false;tools.hidden=!compactGameTools.matches;
 if(compactGameTools.matches){body.prepend(turns);body.append(actions)}else{footer.prepend(turns);footer.append(actions)}
}
compactGameTools.addEventListener('change',()=>{syncGameTools();globalThis.AppNavigation?.schedule()});
document.addEventListener('pointerdown',e=>{const tools=$('.game-tools[open]');if(tools&&!tools.contains(e.target))tools.open=false});
function bindGameBar(primaryHandler){
 const tools=$('.game-tools');
 if(tools){syncGameTools();tools.addEventListener('keydown',e=>{if(e.key==='Escape'&&tools.open&&compactGameTools.matches){e.preventDefault();e.stopPropagation();tools.open=false;tools.querySelector('summary').focus()}});tools.querySelector('.game-tools-body').addEventListener('click',e=>{if(compactGameTools.matches&&e.target.closest('button:not(:disabled)')){tools.open=false;tools.querySelector('summary').focus()}},true)}

 const sel=$('#modeSelect');
 if(sel){
  sel.value=currentMode();
  sel.onchange=()=>{
   APP.turn.mode=sel.value;
   const st=settingsState();st.pawnMode=sel.value;
   if(!globalThis.DigiStorageBackupError)localStorage.setItem(SETTINGS_STORE,JSON.stringify(st));
   save();toast('Spelmodus gewijzigd.');
   refreshCurrentGame();
  }
 }
 $$('[data-ghelp]').forEach(b=>b.onclick=()=>{
  const session=contentVertSession();
  if(session&&globalThis.ContentGuidance)return ContentGuidance.open(session.selected_item_ids.map(id=>ContentRuntime.itemForSession(id)),'erk',b);
  openGameDialog('Spelhulp',`<p>${esc(levelInstruction())}</p><p>Lees zo nodig voor. Geef eerst ruimte voor een eigen antwoord; bekijk daarna samen het voorbeeld.</p>`);
 });
 $$('[data-grules]').forEach(b=>b.onclick=()=>openGameDialog('Spelregels',`<ol class="game-rules">${currentGameRules().split(/(?<=[.!?])\s+/).map(rule=>`<li>${esc(rule)}</li>`).join('')}</ol>`));
 $$('[data-goptions]').forEach(b=>b.onclick=()=>{
  const panel=$('#boardOptions');if(panel){setBoardMenu(false);panel.classList.toggle('open');return}
  const historyButton=APP.last?.type==='card'?'':`<div class="navigation-dialog-actions"><button class="smallbtn" data-game-history>${['taalworp','story'].includes(APP.last?.type)?'Vorige worpen':'Bekeken opdrachten'}</button></div>`;
  openGameDialog('Spelopties',`${historyButton}<label class="option-row">Minder beweging <input id="gameMotion" type="checkbox" ${settingsState().reducedMotion?'checked':''}></label><label class="option-row">Geluid <input id="gameSound" type="checkbox" ${settingsState().soundEnabled!==false?'checked':''}></label><p>${APP.last?.type==='word'&&APP.last.data.kind==='wz'?'De moeilijkheid kies je bij het taaldoel.':'Het taalniveau kies je via Menu → Taalniveau.'} De beschikbare sets en aantallen staan bij het spel.</p>`,()=>{$('[data-game-history]')?.addEventListener('click',()=>AppNavigation.showHistory());$('#gameMotion').onchange=e=>settingsPatch({reducedMotion:e.target.checked});$('#gameSound').onchange=e=>settingsPatch({soundEnabled:e.target.checked})});
 });
 if(primaryHandler)$('#primaryGame')?.addEventListener('click',primaryHandler);
}
function completeTurn(){
 const mode=currentMode(),ppl=participants();
 if(mode==='individual'&&ppl.length)APP.turn.active=(APP.turn.active+1)%ppl.length;
 if(teamMode(mode)){const info=teamInfo(mode,ppl);APP.turn.active=(APP.turn.active+1)%Math.max(1,info.count)}
 save();
}
function wait(ms){return new Promise(r=>setTimeout(r,ms))}
let appAudio=null,appAudioCtx=null;const appOriginalBuffers=new WeakMap();
async function playDiceSound(){
 const st=settingsState(),enabled=st.soundEnabled!==false;if(!enabled)return;
 const id=st.diceSound||'original',volume=(Number(st.volume??72))/100;
 try{
  if(appAudio){appAudio.pause?.();appAudio=null}
  if(id==='original'){
   appAudioCtx ||= new (window.AudioContext||window.webkitAudioContext)();
   if(appAudioCtx.state!=='running')await appAudioCtx.resume();
   if(settingsState().soundEnabled===false)return;
   const source=appAudioCtx.createBufferSource(),gain=appAudioCtx.createGain();source.buffer=appOriginalDiceBuffer(appAudioCtx);gain.gain.value=volume*.62;source.connect(gain);gain.connect(appAudioCtx.destination);source.start();appAudio={pause:()=>source.stop()};
  }else{
   const a=new Audio('assets/sounds/'+id+'.mp3');a.volume=volume;appAudio=a;await a.play();
  }
 }catch(e){console.warn('sound',e)}
}
function appOriginalDiceBuffer(ctx){
 if(appOriginalBuffers.has(ctx))return appOriginalBuffers.get(ctx);
 const duration=1.045,buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),samples=buffer.getChannelData(0),hits=[[.012,.80],[.066,.58],[.131,.85],[.207,.67],[.287,.73],[.386,.57],[.487,.48],[.603,.39],[.730,.29],[.855,.20],[.970,.12]];
 let seed=73241;const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1};
 hits.forEach(([when,level],hit)=>{const start=Math.floor(when*ctx.sampleRate),pitch=1+(hit%4-.8)*.085;let low=0;for(let j=0;j<Math.min(Math.ceil(.072*ctx.sampleRate),samples.length-start);j++){const t=j/ctx.sampleRate,n=noise();low+=.38*(n-low);const attack=1-Math.exp(-t/.00045),body=Math.sin(2*Math.PI*620*pitch*t)*.44+Math.sin(2*Math.PI*1280*pitch*t)*.21+Math.sin(2*Math.PI*2240*pitch*t)*.08;samples[start+j]+=level*attack*(low*.55*Math.exp(-t/.0055)+body*Math.exp(-t/.012))*1.05}});
 appOriginalBuffers.set(ctx,buffer);return buffer
}
function boardTaskMode(){return ['direct','conversation','mixed'].includes(APP.questionMode)?APP.questionMode:'direct'}
function boardTaskCards(){return boardTaskMode()==='direct'?directBank.cards:boardTaskMode()==='mixed'?[...taskBank.cards,...directBank.cards]:taskBank.cards}
function contentVertSession(){return window.ContentRuntime?.activeSession?.()||null}
function contentVertHistory(engine,session){APP.contentVert001Used??={};const key=session.session_id+':'+engine;APP.contentVert001Used[key]??=[];return APP.contentVert001Used[key]}
function contentSessionLabel(session,item,includeLevel=true){
 const topic=session?.topic||item?.topic||'GRAMMATICA',level=session?.cefr_level||item?.cefr_level||APP.level;
 const label=window.GrammarCatalog?.label(topic,window.DIGIBORD_CONTENT_CATALOG?.families.flatMap(f=>f.topics).find(t=>t.id===topic)?.label)||'Oefening';
 return (topic==='MODAAL'?'Modale werkwoorden':(session?.content_family==='grammar'?'Grammatica ':'')+label)+(includeLevel?' · '+(session?.display_routes?.map(routeLabel).join(' + ')||routeLabel(level)):'');
}
function contentBoardTask(item){
 const session=contentVertSession(),projection=ContentRuntime.project('BOARD',item),choices=item.options.length?'Keuzes: '+item.options.join(' · '):item.context||'Geef een passend antwoord.',label=contentSessionLabel(session,item);
 return {id:item.content_item_id,contentItemId:item.content_item_id,routeId:selectedTaskRoute().id,shape:'circle',title:label,instruction:projection.prompt,input:choices,support:item.feedback_incorrect,model:item.model_answer,criterion:item.learning_goal,partner:projection.answerPolicy.modelIsExample?'Luister naar het antwoord. Een andere natuurlijke formulering kan ook goed zijn.':'Controleer samen de grammaticale vorm.',retry:'Probeer opnieuw met een andere passende formulering.',teacher:item.explanation,exerciseMode:item.domain==='QUICK'&&item.exercise_type!=='snelvraag'?'conversation':'direct',definition:item.learning_goal,answerPolicy:projection.answerPolicy}
}
function nextContentBoardTask(){
 const session=contentVertSession();if(!session)return null;const used=contentVertHistory('BOARD',session),pool=ContentRuntime.enginePool('BOARD',session);if(pool.every(i=>used.includes(i.content_item_id)))used.length=0;const item=ContentRuntime.nextItem('BOARD',session,used);if(!item)return null;used.push(item.content_item_id);save();return contentBoardTask(item)
}
function routeTask(pos,route){
 const contentTask=nextContentBoardTask();if(contentTask)return contentTask;
 if(!taskBank)return {shape:'circle',title:'Vertel',instruction:'Vertel iets over deze situatie.',input:'Gebruik taal die bij je niveau past.',support:'Begin met één korte zin.',model:'Ik ben hier vandaag.'};
 const r=selectedTaskRoute();
 const wanted=route?.nodes?.[pos]?.shape;
 let cards=boardTaskCards().filter(c=>c.routeId===r.id&&(wanted?c.shape===wanted:true));
 if(!cards.length)cards=boardTaskCards().filter(c=>c.routeId===r.id);
 // ponytail: shared classroom history; use per-group histories if separate classes share this browser.
 const key=r.id+'/'+(wanted||'all')+'/'+boardTaskMode();
 APP.boardTaskUsed??={};
 const used=Array.isArray(APP.boardTaskUsed[key])?APP.boardTaskUsed[key]:[];
 let fresh=cards.filter(c=>!used.includes(c.id));
 if(!fresh.length){fresh=cards;APP.boardTaskUsed[key]=[]}
 const card=fresh[Math.floor(Math.random()*fresh.length)];
 APP.boardTaskUsed[key]=[...(APP.boardTaskUsed[key]||[]),card.id];
 return {...card}
}
function shapeMeta(shape){return (taskBank?.shapes||[]).find(x=>x.id===shape)||{symbol:'○',task:'Vertel',color:'#176b9a'}}

/* Speelborden */
$$('[data-board]').forEach(b=>b.onclick=()=>startBoard(b.dataset.board));
async function getRoute(id){return routeCache[id] || null}
function settingsPatch(patch){let s;try{s=JSON.parse(localStorage.getItem(SETTINGS_STORE)||'{}');if(!s||typeof s!=='object'||Array.isArray(s))throw Error()}catch{return {}}if(globalThis.DigiStorageBackupError)return s;Object.assign(s,patch);localStorage.setItem(SETTINGS_STORE,JSON.stringify(s));const board=$('.board-game');if(board){board.dataset.reducedMotion=String(!!s.reducedMotion);board.dataset.dark=String(!!s.boardDark)}if(patch.soundEnabled===false){appAudio?.pause?.();appAudio=null}return s}
function boardState(board,route){
 const ppl=participants(),s=APP.boardStates[board]||{};
 s.positions??={};s.finished??={};s.groupPositions??={};s.groupFinished??={};s.round??=1;
 ppl.forEach(p=>{if(s.positions[p.id]==null)s.positions[p.id]=0});
 s.classPos??=0;APP.boardStates[board]=s;return s
}
function diceFaceHtml(n){
 const map={1:[5],2:[1,9],3:[1,5,9],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,3,4,6,7,9]};
 return Array.from({length:9},(_,i)=>`<span class="pip ${map[n]?.includes(i+1)?'on':''}"></span>`).join('')
}
function boardActors(board){
 const s=APP.boardStates[board],ppl=participants(),mode=currentMode();
 if(mode==='class')return[{id:'class',name:'Klassikaal',color:'#0b87f3',pos:s.classPos||0,finished:false}];
 if(teamMode(mode)){
   const info=teamInfo(mode,ppl),colors=['#2389e8','#cf4d42','#4a8d69','#8165c7','#df9829','#269f9b'];
   return Array.from({length:info.count},(_,i)=>{const id=info.prefix+(i+1);if(s.groupPositions[id]==null)s.groupPositions[id]=0;return{id,name:info.label+' '+(i+1),color:colors[i%colors.length],pos:s.groupPositions[id],finished:!!s.groupFinished[id]}})
 }
 return ppl.map(p=>({id:p.id,name:p.name,color:p.color||'#2389e8',pos:s.positions[p.id]||0,finished:!!s.finished[p.id]}))
}
function boardActiveActor(board){
 const s=APP.boardStates[board],mode=currentMode(),ppl=participants();
 if(mode==='class')return{id:'class',name:'Klassikaal',pos:s.classPos||0};
 if(teamMode(mode)){
  const info=teamInfo(mode,ppl);
  for(let step=0;step<info.count;step++){const idx=(APP.turn.active+step)%info.count,id=info.prefix+(idx+1);if(!s.groupFinished[id]){APP.turn.active=idx;return{id,name:info.label+' '+(idx+1),pos:s.groupPositions[id]||0}}}
  const first=info.prefix+'1';return{id:first,name:info.label+' 1',pos:s.groupPositions[first]||0}
 }
 if(!ppl.length)return null;
 for(let step=0;step<ppl.length;step++){const idx=(APP.turn.active+step)%ppl.length,p=ppl[idx];if(!s.finished[p.id]){APP.turn.active=idx;return{id:p.id,name:p.name,pos:s.positions[p.id]||0}}}
 return{id:ppl[0].id,name:ppl[0].name,pos:s.positions[ppl[0].id]||0}
}
function boardRouteSvg(board,route){
 const numbers=settingsState().showNumbers!==false;
 if(route.overlayMode==='painted')return route.nodes.map(n=>`<text class="painted-number" x="${n.x}" y="${n.y}" ${numbers&&n.showNumber!==false?'':'visibility="hidden"'}>${n.id}</text>`).join('');
 return route.nodes.map(n=>`<g transform="translate(${n.x} ${n.y})"><circle r="15" fill="${shapeMeta(n.shape).color}" stroke="white" stroke-width="2"/><text class="painted-number" y="1">${numbers?n.id:shapeMeta(n.shape).symbol}</text></g>`).join('');
}
function boardOcclusionSvg(route,img){
 const masks=route.occlusionPolygons||[];
 return `<defs>${masks.map((o,i)=>`<clipPath id="occ${i}"><polygon points="${o.points.map(p=>p.join(',')).join(' ')}"/></clipPath>`).join('')}</defs><g class="bridge-front">${masks.map((o,i)=>`<image href="${img}" width="${route.sourceWidth}" height="${route.sourceHeight}" preserveAspectRatio="xMidYMid meet" clip-path="url(#occ${i})"/>`).join('')}</g>`;
}
function diePips(n){
 const points={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
 return `<span class="die-pips">${Array.from({length:9},(_,i)=>`<i class="${points[n]?.includes(i)?'pip':''}"></i>`).join('')}</span>`;
}
function softDie({color='#fffefa',word='',image='',value=null,words=[],images=[],topIcon='',front=true}={}){
 if(typeof SmoothDice!=='undefined')return SmoothDice.markup({color,word,image,value,words,images,topIcon,front});
 const top=[1,2,3,4,5,6].find(n=>n!==value&&n!==7-value),side=[1,2,3,4,5,6].find(n=>![value,7-value,top,7-top].includes(n));
 const values=[value,side,7-value,7-side,top,7-top];
 const labels=[word,...words.filter(x=>x!==word)],pictures=[image,...images.filter(x=>x!==image)];
 return `<span class="die-scene" style="--die-color:${safeColor(color)};--die-ink:${color==='#fffefa'?'#21384c':'#fff'}" aria-hidden="true"><span class="die-cube"><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*0.08),calc(var(--die-edge)*0),calc(var(--die-edge)*-0.42)) matrix3d(1,0,0,0,0,0.7071068,-0.7071068,0,-0,0.7071068,0.7071068,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),white 20%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*0.08),calc(var(--die-edge)*0),calc(var(--die-edge)*0.42)) matrix3d(1,0,0,0,-0,0.7071068,0.7071068,0,0,-0.7071068,0.7071068,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),white 20%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*0.08),calc(var(--die-edge)*1),calc(var(--die-edge)*-0.42)) matrix3d(1,0,0,0,0,-0.7071068,-0.7071068,0,0,0.7071068,-0.7071068,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*0.08),calc(var(--die-edge)*1),calc(var(--die-edge)*0.42)) matrix3d(1,0,0,0,0,-0.7071068,0.7071068,0,0,-0.7071068,-0.7071068,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*0),calc(var(--die-edge)*0.08),calc(var(--die-edge)*-0.42)) matrix3d(0,1,0,0,0.7071068,0,-0.7071068,0,-0.7071068,0,-0.7071068,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*0),calc(var(--die-edge)*0.08),calc(var(--die-edge)*0.42)) matrix3d(0,1,0,0,0.7071068,-0,0.7071068,0,0.7071068,0,-0.7071068,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*1),calc(var(--die-edge)*0.08),calc(var(--die-edge)*-0.42)) matrix3d(0,1,0,0,-0.7071068,0,-0.7071068,0,-0.7071068,0,0.7071068,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*1),calc(var(--die-edge)*0.08),calc(var(--die-edge)*0.42)) matrix3d(0,1,0,0,-0.7071068,0,0.7071068,0,0.7071068,-0,0.7071068,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*0),calc(var(--die-edge)*0.08),calc(var(--die-edge)*-0.42)) matrix3d(0,0,1,0,0.7071068,-0.7071068,0,0,0.7071068,0.7071068,-0,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),white 20%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*0),calc(var(--die-edge)*0.92),calc(var(--die-edge)*-0.42)) matrix3d(0,0,1,0,0.7071068,0.7071068,-0,0,-0.7071068,0.7071068,0,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*1),calc(var(--die-edge)*0.08),calc(var(--die-edge)*-0.42)) matrix3d(0,0,1,0,-0.7071068,-0.7071068,0,0,0.7071068,-0.7071068,0,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),white 20%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,84% 0%,84% 11.3137085%,0% 11.3137085%);transform:translate3d(calc(var(--die-edge)*1),calc(var(--die-edge)*0.92),calc(var(--die-edge)*-0.42)) matrix3d(0,0,1,0,-0.7071068,0.7071068,0,0,-0.7071068,-0.7071068,0,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,11.3137085% 0%,5.6568542% 9.797959%);transform:translate3d(calc(var(--die-edge)*0),calc(var(--die-edge)*0.08),calc(var(--die-edge)*-0.42)) matrix3d(0.7071068,-0.7071068,0,0,0.4082483,0.4082483,-0.8164966,0,0.5773503,0.5773503,0.5773503,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),white 20%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,11.3137085% 0%,5.6568542% 9.797959%);transform:translate3d(calc(var(--die-edge)*0),calc(var(--die-edge)*0.08),calc(var(--die-edge)*0.42)) matrix3d(0.7071068,-0.7071068,0,0,0.4082483,0.4082483,0.8164966,0,-0.5773503,-0.5773503,0.5773503,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),white 20%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,11.3137085% 0%,5.6568542% 9.797959%);transform:translate3d(calc(var(--die-edge)*0),calc(var(--die-edge)*0.92),calc(var(--die-edge)*-0.42)) matrix3d(0.7071068,0.7071068,0,0,0.4082483,-0.4082483,-0.8164966,0,-0.5773503,0.5773503,-0.5773503,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,11.3137085% 0%,5.6568542% 9.797959%);transform:translate3d(calc(var(--die-edge)*0),calc(var(--die-edge)*0.92),calc(var(--die-edge)*0.42)) matrix3d(0.7071068,0.7071068,0,0,0.4082483,-0.4082483,0.8164966,0,0.5773503,-0.5773503,-0.5773503,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,11.3137085% 0%,5.6568542% 9.797959%);transform:translate3d(calc(var(--die-edge)*1),calc(var(--die-edge)*0.08),calc(var(--die-edge)*-0.42)) matrix3d(-0.7071068,-0.7071068,0,0,-0.4082483,0.4082483,-0.8164966,0,0.5773503,-0.5773503,-0.5773503,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),white 20%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,11.3137085% 0%,5.6568542% 9.797959%);transform:translate3d(calc(var(--die-edge)*1),calc(var(--die-edge)*0.08),calc(var(--die-edge)*0.42)) matrix3d(-0.7071068,-0.7071068,0,0,-0.4082483,0.4082483,0.8164966,0,-0.5773503,0.5773503,-0.5773503,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),white 20%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,11.3137085% 0%,5.6568542% 9.797959%);transform:translate3d(calc(var(--die-edge)*1),calc(var(--die-edge)*0.92),calc(var(--die-edge)*-0.42)) matrix3d(-0.7071068,0.7071068,0,0,-0.4082483,-0.4082483,-0.8164966,0,-0.5773503,-0.5773503,0.5773503,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i><i class="die-bevel" style="clip-path:polygon(0% 0%,11.3137085% 0%,5.6568542% 9.797959%);transform:translate3d(calc(var(--die-edge)*1),calc(var(--die-edge)*0.92),calc(var(--die-edge)*0.42)) matrix3d(-0.7071068,0.7071068,0,0,-0.4082483,-0.4082483,0.8164966,0,0.5773503,0.5773503,0.5773503,0,0,0,0,1);background:color-mix(in srgb,var(--die-color),black 10%)"></i>${Array.from({length:6},(_,i)=>`<span class="die-face die-face-${i}">${value?diePips(values[i]):i===4&&topIcon?topIcon:image?`<img src="${esc(pictures[i%pictures.length])}" alt="">`:`<span class="die-word ${(labels[i%labels.length]||'').length>7?'long-word':''}">${esc(labels[i%labels.length])}</span>`}</span>`).join('')}</span></span>`;
}
function cardBack(title='Kaarten',family=''){return `<img class="card-brand" src="assets/brand/taalroute-white.svg" alt="Taalroute"><span class="card-set-title">${esc(title)}</span>${family?`<span class="card-family">${esc(family)}</span>`:''}`}
function physicalDie(n=5){return `<div class="dice-cradle"><div class="dice-float"><div id="moveDie" class="physical-die sculpted-board-die" aria-label="Dobbelsteen ${n}">${softDie({value:n,front:false})}</div></div></div>`}
function boardOptionInfo(label,description){
 return `<span class="context-tool board-info" data-tip-label="${esc(label)}" data-tip="${esc(description)}"><button type="button" aria-label="Uitleg: ${esc(label)}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.01"/></svg></button></span>`;
}
function boardOptionTitle(id,label,description){return `<span class="board-option-title"><label for="${id}">${label}</label>${boardOptionInfo(label,description)}</span>`}
function startBoard(board){
 if(globalThis.ReleasePolicy?.enabled&&!ContentRuntime.activeSession())return ContentUI.open({engine:'BOARD',variant:board});
 const route=routeCache[board];if(!route)return toast('Dit bord is niet beschikbaar.');
 const img=route.sourceAsset||`assets/boards/${board}.png`,s=boardState(board,route);boardBusy=false;
 boardActiveActor(board);setLast('board',`${route.label||board[0].toUpperCase()+board.slice(1)} · Speelbord`,{board});
 const taxi=route.alternativeRoutes?.[0];
 $('#gameMount').innerHTML=`<div class="game-shell board-game" data-dark="${!!settingsState().boardDark}" data-board-fit="${settingsState().boardFit==='adaptive'?'adaptive':'fixed'}" data-reduced-motion="${!!settingsState().reducedMotion}" data-footer="${settingsState().boardFooter==='red'?'red':'blue'}"><div class="game-work"><div class="board-view" id="boardView">
 <div id="boardViewport"><svg id="boardMap" viewBox="0 0 1920 900" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Speelbord ${board}, ${route.nodes.length} posities"><g id="boardLayers"><image id="boardBackground" href="${img}" width="${route.sourceWidth}" height="${route.sourceHeight}" preserveAspectRatio="xMidYMid meet"/><g id="boardRoute">${boardRouteSvg(board,route)}</g><ellipse id="activeFieldMarker" rx="20" ry="8"/><g id="pawnLayer"></g>${taxi?'<g id="boardTaxi"><image href="assets/boards/watertaxi.png" x="-45" y="-43" width="90" height="60"/></g>':''}${boardOcclusionSvg(route,img)}</g></svg></div>
 <div class="board-hud"><strong>${esc(route.label||board[0].toUpperCase()+board.slice(1))}</strong><span>Ronde <b id="roundValue">${s.round}</b></span><span id="boardStatus">Spatie om te gooien</span></div>
 <aside class="board-options" id="boardOptions"><div class="board-options-head"><strong>Bordopties</strong><button id="closeBoardOptions" aria-label="Sluit bordopties">×</button></div>
 <button class="smallbtn" id="boardHistory">Bekeken opdrachten</button><h3 class="board-settings-heading">Spelen</h3>
 <div class="board-option-row board-exercise-choice">${boardOptionTitle('questionMode','Oefening',`Snelvragen: geef zelf antwoord op een korte vraag. Met gesprekspartner: voer samen een gesprek. Mix: beide soorten door elkaar. Voor het gekozen niveau zijn ${directBank.cards.filter(c=>c.routeId===selectedTaskRoute().id).length} snelvragen beschikbaar; de aangesloten snelvraagbank bevat ${directBank.cards.length} vragen in totaal.`)}<select class="mode-select" id="questionMode"><option value="direct">Snelvragen</option><option value="conversation">Met gesprekspartner</option><option value="mixed">Mix van beide</option></select></div>
 <div class="board-option-row">${boardOptionTitle('modeSelect','Speelmodus','Klassikaal: de hele klas speelt met één pion. Individueel: iedere deelnemer heeft een eigen pion en beurt. Duo’s: telkens twee deelnemers spelen samen. Groepen: iedere groep speelt met één pion. Deelnemers en groepen stel je in via Menu → Instellingen.')}<select class="mode-select" id="modeSelect"><option value="individual">Individueel</option><option value="class">Klassikaal</option><option value="groups">Groepen</option><option value="pairs">Duo's</option></select></div>
 <div class="board-option-row"><button class="smallbtn" id="nextBoardTask">Andere opdracht</button>${boardOptionInfo('Andere opdracht','Toon een andere opdracht voor het huidige vak, niveau en de gekozen oefening. De pion blijft staan.')}</div>
 <fieldset class="footer-choices"><legend>Bordweergave</legend>${[['fixed','Groot houden','Het bord blijft groot als je een opdracht of de bordopties opent. Het paneel kan een deel van het bord bedekken.'],['adaptive','Alles zichtbaar','Het bord wordt kleiner als je een opdracht of de bordopties opent. Zo blijven het hele bord en het paneel naast elkaar zichtbaar.']].map(([value,label,tip])=>`<div class="board-choice-row"><label class="footer-choice"><input type="radio" name="boardFit" value="${value}" ${(settingsState().boardFit==='adaptive'?'adaptive':'fixed')===value?'checked':''}><span>${label}</span></label>${boardOptionInfo(label,tip)}</div>`).join('')}</fieldset>
 <fieldset class="footer-choices"><legend>Gooiknop ${boardOptionInfo('Gooiknop','Kies de blauwe knop met dobbelsteen of de rode ronde knop. Beide gebruiken dezelfde worpen en spelregels.')}</legend>${[['blue','Blauw · dobbelsteen'],['red','Rood · ronde knop']].map(([value,label])=>`<label class="footer-choice"><input type="radio" name="boardFooter" value="${value}" ${(settingsState().boardFooter==='red'?'red':'blue')===value?'checked':''}><span class="footer-swatch ${value}" aria-hidden="true">⚄</span><span>${label}</span></label>`).join('')}</fieldset>
 <h3 class="board-settings-heading">Beeld en geluid</h3>
 <div class="board-option-row">${boardOptionTitle('optNumbers','Vaknummers','Toon of verberg de nummers van de vakken op het speelbord. De route en de opdrachten blijven hetzelfde.')}<input type="checkbox" id="optNumbers" ${settingsState().showNumbers!==false?'checked':''}></div>
 ${taxi?`<div class="board-option-row">${boardOptionTitle('optConnections','Watertaxi','Bied bij de steiger de keuze om de watertaxi als kortere route te nemen. Zet dit uit om alleen de hoofdweg te gebruiken.')}<input type="checkbox" id="optConnections" ${settingsState().showConnections!==false?'checked':''}></div>`:''}
 <div class="board-option-row">${boardOptionTitle('optMotion','Minder beweging','Beperk de animaties van de dobbelsteen en pionnen. De worp en de spelregels blijven hetzelfde.')}<input type="checkbox" id="optMotion" ${settingsState().reducedMotion?'checked':''}></div>
 <div class="board-option-row">${boardOptionTitle('optSound','Geluid','Zet de geluidseffecten van het spel aan of uit. Het gekozen geluid en het volume stel je in via Menu → Instellingen → Geluid.')}<input type="checkbox" id="optSound" ${settingsState().soundEnabled!==false?'checked':''}></div>
 <div class="board-option-row">${boardOptionTitle('optDark','Donkere modus','Maak de achtergrond, knoppen en tekstpanelen rond het speelbord donkerder. De kleuren van de bordafbeelding blijven behouden.')}<input type="checkbox" id="optDark" ${settingsState().boardDark?'checked':''}></div>
 <div class="board-option-row">${boardOptionTitle('fixedRoll','Bepaal de worp','Willekeurig: de dobbelsteen kiest een getal van 1 tot en met 6. Kies een vast getal om elke keer dat aantal stappen te zetten, bijvoorbeeld voor een demonstratie.')}<select id="fixedRoll"><option value="0">Willekeurig</option>${[1,2,3,4,5,6].map(n=>`<option value="${n}">${n}</option>`).join('')}</select></div>
 <h3 class="board-settings-heading">Nieuwe ronde</h3>
 <div class="board-option-row"><button class="smallbtn" id="newQuickBoard">Nieuwe Snelvragenles</button></div>
 <div class="board-option-row"><button class="smallbtn" id="restartBoard">Opnieuw beginnen</button>${boardOptionInfo('Opnieuw beginnen',!contentVertSession()&&boardTaskMode()==='direct'?'Stel een nieuwe Snelvragenles samen. Je huidige spel blijft bewaard totdat je de nieuwe les start.':'Zet alle pionnen op dit bord terug naar de start. Je krijgt eerst een bevestigingsvraag.')}</div></aside>
 <div class="taxi-choice" id="taxiChoice" hidden><strong>Neem je de watertaxi?</strong><p>${taxi?`Wandel naar de steiger en vaar door naar vak ${taxi.toPosition}.`:''}</p><button class="primary" id="takeTaxi">Neem de watertaxi</button><button class="smallbtn" id="stayOnRoad">Blijf op de hoofdweg</button></div>
 <div class="task-drawer" id="taskDrawer"><div><div class="task-meta" id="taskMeta"></div><h2 id="taskTitle"></h2><div id="taskInput"></div><div id="contentBoardActions" hidden><button class="smallbtn" id="contentBoardAnswer">Bekijk een mogelijk antwoord</button><button class="smallbtn" id="contentBoardNext">Andere opdracht</button></div>${contextTools('task')}</div><button class="donebtn" id="taskDone" aria-label="Verder en gooien" aria-keyshortcuts="Space"><span class="continue-label">${gameIcon('dice')}<span>Verder en gooien</span></span><kbd aria-hidden="true">Spatie</kbd></button></div>
 </div></div>${gameBar(`<div class="board-dice-control">${physicalDie(s.lastRoll||5)}<button class="primary" id="primaryGame" title="Gooien · spatie">GOOIEN</button></div>`,true)}</div>`;
 goScreen('game');BoardViewport.connect($('#boardView'),route);bindGameBar(()=>boardAction(board,route));renderBoardPawns(board,route);setTaxiPoint(route,s.taxiArrived);
 $('#taskDone').onclick=()=>boardAction(board,route);
 for(const [id,key] of [['Help','support'],['Example','model'],['Goals','goals'],['Partner','partner'],['More','more']])$('#task'+id).onclick=()=>showBoardSupport(key);
 $('#boardHistory').onclick=()=>{AppNavigation.showHistory();$('#boardOptions').classList.remove('open')};
 $('#closeBoardOptions').onclick=()=>$('#boardOptions').classList.remove('open');
 $('#questionMode').value=boardTaskMode();$('#questionMode').onchange=e=>{if(boardBusy||!$('#taxiChoice').hidden){e.target.value=boardTaskMode();return}rememberAction('oefening kiezen');APP.questionMode=e.target.value;if(s.pending)delete s.pending.task;save();startBoard(board)};
 $('#contentBoardAnswer').onclick=()=>showBoardSupport('model');
 $('#contentBoardNext').onclick=$('#nextBoardTask').onclick=()=>{if(boardBusy||!$('#taxiChoice').hidden)return;rememberAction('andere opdracht');if(s.pending)delete s.pending.task;showBoardTask(board,route);$('#boardOptions').classList.remove('open')};
 $$('[name=boardFooter]').forEach(input=>input.onchange=()=>{settingsPatch({boardFooter:input.value});$('.board-game').dataset.footer=input.value});
 $$('[name=boardFit]').forEach(input=>input.onchange=()=>{settingsPatch({boardFit:input.value});$('.board-game').dataset.boardFit=input.value});
 $('#optNumbers').onchange=e=>{settingsPatch({showNumbers:e.target.checked});$('#boardRoute').innerHTML=boardRouteSvg(board,route)};
 $('#optConnections')?.addEventListener('change',e=>settingsPatch({showConnections:e.target.checked}));
 $('#optMotion').onchange=e=>settingsPatch({reducedMotion:e.target.checked});
 $('#optSound').onchange=e=>settingsPatch({soundEnabled:e.target.checked});
 $('#optDark').onchange=e=>settingsPatch({boardDark:e.target.checked});
 $('#fixedRoll').value=String(APP.fixedRoll||0);$('#fixedRoll').onchange=e=>{APP.fixedRoll=Number(e.target.value);save()};
 $('#newQuickBoard').onclick=()=>{if(!boardBusy&&$('#taxiChoice').hidden)ContentUI.openQuickBoard(board)};
 $('#restartBoard').onclick=()=>{if(!contentVertSession()&&boardTaskMode()==='direct')return ContentUI.openQuickBoard(board);return openGameDialog('Opnieuw beginnen',`<p>Alle pionnen op dit bord gaan terug naar het eerste vak.</p><button class="primary" id="confirmRestart">Begin opnieuw</button>`,()=>{$('#confirmRestart').onclick=()=>{APP.boardStates[board]={};APP.turn.active=0;save();$('#gameDialog').close();startBoard(board)}})};
 $('#stayOnRoad').onclick=()=>resolveTaxi(board,route,false);$('#takeTaxi').onclick=()=>resolveTaxi(board,route,true);
 const actor=boardActiveActor(board);
 if(s.pending?.mode===currentMode()&&s.pending.actorId===actor?.id){if(s.pending.choice)$('#taxiChoice').hidden=false;else showBoardTask(board,route)}
}
function coverPoint(route,node){return{x:node.x,y:node.y}}
function renderBoardPawns(board,route,override){
 const layer=$('#pawnLayer');if(!layer)return;
 const actors=boardActors(board),active=boardActiveActor(board),groups={};
 actors.forEach(a=>(groups[a.pos]??=[]).push(a));
 layer.innerHTML=Object.values(groups).flatMap(arr=>arr.map((a,j)=>{
  const at=override&&a.id===active?.id?override:route.nodes[Math.min(route.finishPosition,a.pos)];
  const offset=override&&a.id===active?.id?0:(j-(arr.length-1)/2)*9;
  const scale=.58+.5*at.y/route.sourceHeight;
  return `<g data-actor="${esc(a.id)}" class="map-pawn ${a.id===active?.id?'active':''}" transform="translate(${at.x+offset} ${at.y}) scale(${scale})" ${(override?.onWater||override?.underground)&&a.id===active?.id?'visibility="hidden"':''}><title>${esc(a.name)}, vak ${a.pos}</title>${pawnShape(a.color)}</g>`;
 })).join('');
 if(active){const at=override||route.nodes[Math.min(route.finishPosition,active.pos)];$('#activeFieldMarker').setAttribute('cx',at.x);$('#activeFieldMarker').setAttribute('cy',at.y);$('#activeFieldMarker').style.visibility=override?.onWater||override?.underground?'hidden':'visible'}
 if($('#roundValue'))$('#roundValue').textContent=APP.boardStates[board].round;
}
function setTaxiPoint(route,arrived=false,point){
 const el=$('#boardTaxi'),trip=route.alternativeRoutes?.[0];if(!el||!trip)return;
 const ps=trip.segments.find(s=>s.mode==='boat').points,p=point||(arrived?ps.at(-1):ps[0]);el.setAttribute('transform',`translate(${p[0]} ${p[1]})`);
}
let boardBusy=false;
function boardAction(board,route){
 if(boardBusy||!$('#taxiChoice').hidden)return;
 if($('#taskDrawer').classList.contains('open')){
  const s=APP.boardStates[board];delete s.pending;completeBoardTurn(board,route);startBoard(board);
 }
 return rollBoard(board,route);
}
function showBoardSupport(key){
 const task=APP.boardStates[APP.last.data.board].pending.task;
 if(key==='model'&&task.contentItemId){const item=ContentRuntime.itemForSession(task.contentItemId);return openGameDialog(contentAnswerLabel(item),`<div class="content-support">${contentAnswerText(item,ContentRuntime.answerPolicy(item))}</div>`)}
 const sections={support:[['Hulp',task.support]],model:[['Mogelijk voorbeeld',task.model],['Waar let je op?',task.criterion]],goals:[['Doel',task.definition||task.instruction],['Waar let je op?',task.criterion],['Rollen',task.exerciseMode==='direct'?'De voorlezer stelt de vraag; de cursist geeft een eigen antwoord.':'De speler voert de opdracht uit; de gesprekspartner luistert en reageert.']],partner:[[task.exerciseMode==='direct'?'Voor de voorlezer':'Voor de gesprekspartner',task.partner]],more:[['Nog een keer',task.retry],['Voor de docent',task.teacher]]}[key];
 openGameDialog({support:'Hulp bij deze opdracht',model:task.model?'Mogelijk voorbeeld':'Bespreek samen',goals:'Doel en rollen',partner:task.exerciseMode==='direct'?'Voor de voorlezer':'Voor de gesprekspartner',more:'Meer bij deze opdracht'}[key],`<div class="${task.contentItemId?'content-support':''}">${sections.filter(([,text])=>text).map(([label,text])=>`<section><h3>${esc(label)}</h3><p>${esc(text)}</p></section>`).join('')}</div>`);
}
function showBoardTask(board,route){
 const s=APP.boardStates[board],actor=boardActiveActor(board),pos=actor.pos;
 const session=contentVertSession(),pendingItem=session&&s.pending?.task?.contentItemId?ContentRuntime.itemForSession(s.pending.task.contentItemId):null;
 const task=session?(pendingItem?contentBoardTask(pendingItem):routeTask(pos,route)):(boardTaskCards().find(c=>c.id===s.pending?.task?.id&&c.routeId===selectedTaskRoute().id)||routeTask(pos,route)),sm=((task.exerciseMode==='direct'?directBank.shapes:taskBank.shapes).find(sh=>sh.id===task.shape)||shapeMeta(task.shape));
 s.pending={mode:currentMode(),actorId:actor.id,task,position:pos,choice:false};save();
 $('#taskMeta').textContent=task.contentItemId?`${contentSessionLabel(session,pendingItem,false)} · VAK ${pos}`:`${sm.symbol} ${sm.task.toUpperCase()} · ${task.exerciseMode==='direct'?'SNELVRAAG':'GESPREK'} · VAK ${pos} · ${routeLabel()}`;
 $('#taskDrawer').dataset.taskId=task.id;$('#taskDrawer').dataset.questionMode=task.exerciseMode==='direct'?'direct':'conversation';
 const partnerButton=$('#taskPartner');
 if(partnerButton){const direct=task.exerciseMode==='direct',label=direct?'Voor de voorlezer':'Voor de gesprekspartner';const visibleLabel=direct?'Voorlezer':'Rol partner';partnerButton.setAttribute('aria-label',visibleLabel);partnerButton.querySelector('.context-label').textContent=visibleLabel;const tool=partnerButton.closest('.context-tool');tool.dataset.tipLabel=label;tool.dataset.tip=direct?'Lees de vraag voor en luister naar het antwoord.':'Bekijk hoe je meedoet, luistert en reageert.'}
 $('#taskTitle').textContent=lessonText(pos===route.finishPosition?`${actor.name} is aangekomen!`:task.instruction);
 $('#taskInput').textContent=lessonText(pos===route.finishPosition?'Rond je laatste taalopdracht af: '+task.instruction:task.input);
 const contentItem=task.contentItemId?ContentRuntime.itemForSession(task.contentItemId):null;
 $('#contentBoardAnswer').textContent=contentItem?contentAnswerLabel(contentItem):'Bekijk een mogelijk antwoord';
 if($('#taskExample'))$('#taskExample').closest('.context-tool').hidden=!!contentItem&&!contentItem.model_answer;
 $('#taskTitle').hidden=!!contentItem?.reasoning;$('#contentBoardAnswer').hidden=!!contentItem?.reasoning;$('#taskDrawer .context-tools').hidden=!!contentItem?.reasoning;$('#taskDrawer').classList.toggle('content-board-task',!!contentItem);$('#contentBoardActions').hidden=!contentItem;
 if(contentItem){
  const pool=ContentRuntime.enginePool('BOARD',session),number=pool.findIndex(i=>i.content_item_id===contentItem.content_item_id)+1;
  $('#taskMeta').textContent=`${contentSessionLabel(session,contentItem,false)} · Opdracht ${number} van ${pool.length} · Vak ${pos}`;
  $('#taskTitle').innerHTML=contentPromptHtml(contentItem.prompt);$('#taskInput').innerHTML=contentSituation(contentItem)+(contentItem.options.length?`<ul>${contentItem.options.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'');$('#taskTitle').after($('#taskInput'));if(contentItem.reasoning)$('#taskInput').innerHTML=contentTaskText(contentItem);
 }
 $('#taskDrawer').classList.add('open');$('.board-game').classList.add('task-open');$('#primaryGame').textContent='VERDER';$('#primaryGame').title='Beurt afronden en opnieuw gooien · spatie';
 $('#boardStatus').textContent='Spatie: opdracht sluiten en volgende worp.';
}
function boardWalkPoints(route,from,to){
 return route.nodes.slice(from,to+1).flatMap((n,i)=>[...(i?route.nodes[from+i-1].pathToNext||[]:[]),[n.x,n.y]]);
}
async function animateBoardPath(board,route,points,onWater=false,taxiOnly=false){
 const mount=$('#boardMap'),reduced=settingsState().reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced){if(!mount?.isConnected)return false;const p=points.at(-1);if(!taxiOnly)renderBoardPawns(board,route,{x:p[0],y:p[1],onWater});if(onWater)setTaxiPoint(route,false,p);return true}
 for(let i=1;i<points.length;i++){
  // A third coordinate marks the hidden journey between two tunnel portals.
  const a=points[i-1],b=points[i],underground=b[2]===true,duration=underground?600:Math.max(100,Math.hypot(b[0]-a[0],b[1]-a[1])/220*1000);let started;
  const alive=await new Promise(resolve=>{function frame(now){
   if(!mount.isConnected||!$('#screen-game').classList.contains('active'))return resolve(false);
   started??=now;const t=Math.min(1,(now-started)/duration),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
   if(!taxiOnly)renderBoardPawns(board,route,{x:p[0],y:p[1],onWater,underground});if(onWater)setTaxiPoint(route,false,p);
   if(t<1)requestAnimationFrame(frame);else resolve(true)
  }requestAnimationFrame(frame)});if(!alive)return false;
 }return true;
}
async function rollBoard(board,route){
 if(boardBusy)return;const s=APP.boardStates[board],actor=boardActiveActor(board),mode=currentMode(),mount=$('#boardMap');if(!actor)return toast('Zet een deelnemer op aanwezig.');
 boardBusy=true;$('#primaryGame').disabled=true;updateUndo();
 try{
  playDiceSound();const value=APP.fixedRoll||1+Math.floor(Math.random()*6);s.lastRoll=value;
  const die=$('#moveDie');die.innerHTML=softDie({value,front:false});die.setAttribute('aria-label','Dobbelsteen '+value);die.classList.add('roll');
  SmoothDice.mount();if(!settingsState().reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)await SmoothDice.roll(die.querySelector('.smooth-die-host'),780);else await wait(30);if(!mount.isConnected||!$('#screen-game').classList.contains('active'))return;die.classList.remove('roll');
  const target=Math.min(route.finishPosition,actor.pos+value),points=boardWalkPoints(route,actor.pos,target);
  $('#boardStatus').textContent=`${actor.name} gooit ${value}`;
  if(!await animateBoardPath(board,route,points))return;
  setBoardPos(s,mode,actor.id,target);s.pending={mode,actorId:actor.id,position:target};save();renderBoardPawns(board,route);
  const taxi=route.alternativeRoutes?.find(t=>t.fromPosition===target);
  if(taxi&&settingsState().showConnections!==false){s.pending.choice=true;save();$('#taxiChoice').hidden=false;$('#boardStatus').textContent='Kies de hoofdweg of de watertaxi.'}
  else showBoardTask(board,route);
 }finally{if(mount.isConnected){boardBusy=false;$('#primaryGame').disabled=false;updateUndo();window.LessonUI?.checkpoint()}}
}
async function resolveTaxi(board,route,take){
 if(boardBusy)return;$('#taxiChoice').hidden=true;
 const s=APP.boardStates[board],actor=boardActiveActor(board),trip=route.alternativeRoutes[0],mount=$('#boardMap');
 if(!take){showBoardTask(board,route);return}
 boardBusy=true;$('#primaryGame').disabled=true;updateUndo();
 try{
  for(const leg of trip.segments){
   if(leg.mode==='boat'&&s.taxiArrived){$('#boardStatus').textContent='De watertaxi komt je ophalen…';if(!await animateBoardPath(board,route,[...leg.points].reverse(),true,true))return;s.taxiArrived=false}
$('#boardStatus').textContent=leg.mode==='boat'?'Varen naar de overkant…':'Wandelen langs de waterkant…';if(!await animateBoardPath(board,route,leg.points,leg.mode==='boat'))return;if(leg.mode==='boat'){s.taxiArrived=true;setTaxiPoint(route,true)}}
  setBoardPos(s,currentMode(),actor.id,trip.toPosition);delete s.pending.task;renderBoardPawns(board,route);showBoardTask(board,route);
 }finally{if(mount.isConnected){boardBusy=false;$('#primaryGame').disabled=false;updateUndo();window.LessonUI?.checkpoint()}}
}

function setBoardPos(s,mode,id,p){if(mode==='class')s.classPos=p;else if(teamMode(mode))s.groupPositions[id]=p;else s.positions[id]=p}
function completeBoardTurn(board,route){
 const s=APP.boardStates[board],mode=currentMode(),ppl=participants(),actor=boardActiveActor(board);
 if(mode==='class'){
  if(s.classPos>=route.finishPosition){s.round=(s.round||1)+1;s.classPos=0;toast(`Ronde ${s.round} gestart.`)}
  save();return
 }
 if(teamMode(mode)){
  const info=teamInfo(mode,ppl),current=Number(actor.id.replace(/\D/g,''))-1;
  if((s.groupPositions[actor.id]||0)>=route.finishPosition)s.groupFinished[actor.id]=true;
  const open=[];for(let i=0;i<info.count;i++){const id=info.prefix+(i+1);if(!s.groupFinished[id])open.push(i)}
  if(!open.length){
   s.round=(s.round||1)+1;s.groupFinished={};for(let i=0;i<info.count;i++)s.groupPositions[info.prefix+(i+1)]=0;APP.turn.active=0;toast(`Alle ${mode==='pairs'?'duo\'s':'groepen'} zijn binnen. Ronde ${s.round} start bij START.`)
  }else{
   let next=open.find(i=>i>current);if(next==null)next=open[0];APP.turn.active=next
  }
  save();return
 }
 if(!ppl.length)return;
 const currentIndex=ppl.findIndex(p=>p.id===actor.id);
 if((s.positions[actor.id]||0)>=route.finishPosition)s.finished[actor.id]=true;
 const open=ppl.map((p,i)=>({p,i})).filter(x=>!s.finished[x.p.id]);
 if(!open.length){
  s.round=(s.round||1)+1;s.finished={};ppl.forEach(p=>s.positions[p.id]=0);APP.turn.active=0;toast(`Iedereen is binnen. Ronde ${s.round} start bij START.`)
 }else{
  let next=open.find(x=>x.i>currentIndex);if(!next)next=open[0];APP.turn.active=next.i
 }
 save()
}


/* Dobbelspellen */
document.addEventListener('click',e=>{const b=e.target.closest('[data-dicegame]');if(!b||b.disabled||gameIsBusy())return;b.dataset.dicegame==='taalworp'?startTaalworp(APP.taalworpSets||APP.taalworpSet||'SET_A2_BASIS'):startStory(APP.storyCollections||APP.storyCollection||'basis')});
let twDiceState=APP.taalworpDice||{};
const TW_DICE_IDS=['WHO','TENSE','SENTENCE_TYPE','CONNECT_1','CONNECT_2','VERB_FORM'];
document.addEventListener('click',e=>{if(e.target.closest('[data-dice-preparation]')&&!gameIsBusy()){ContentUI.clearEditing();ContentUI.open({engine:'DICE'})}});
if(!globalThis.ReleasePolicy?.enabled)$('#screen-dice [data-dice-preparation]').hidden=true;
function diceSidebar(kind,controls){return `<aside class="cardtypes dice-sidebar"><h3>Dobbelspellen</h3><nav aria-label="Kies een dobbelspel"><button class="typebtn ${kind==='taalworp'?'active':''}" data-dicegame="taalworp" aria-pressed="${kind==='taalworp'}">${gameIcon('verbs')}<span>Zinnen bouwen</span></button><button class="typebtn ${kind==='story'?'active':''}" data-dicegame="story" aria-pressed="${kind==='story'}">${gameIcon('story')}<span>Verhaal maken</span></button>${globalThis.ReleasePolicy?.enabled?`<button class="typebtn" data-dice-preparation>${gameIcon('dice')}<span>Dobbelen met opdrachten</span></button>`:''}</nav><div class="dice-set-controls">${controls}</div></aside>`}
function verbSetMenu(sets,selected){
 const groups=[['basis','Basis','#176b9a'],['taalvorm','Taalvorm','#6953a3'],['themas',"Thema’s",'#237e85']];
 const groupOf=s=>s.groupId==='SETGRP_START'?'basis':s.groupId==='SETGRP_GRAMMAR'?'taalvorm':'themas';
 const label=sets.filter(s=>selected.includes(s.id)).map(s=>s.label).join(' + ');
 return `<span class="dice-set-label">Werkwoordsets mengen</span><details class="story-set-picker" id="verbSetPicker"><summary>${esc(label)}<small>${selected.length} ${selected.length===1?'set':'sets'} · ${currentVerbPool().length} unieke werkwoorden</small></summary><div class="verb-set-options">${groups.map(([id,label,color])=>`<details class="verb-set-group" style="--set-color:${color}"><summary>${label}<small>${sets.filter(s=>groupOf(s)===id).length} sets</small></summary><fieldset data-verbgroup="${id}"><legend class="sr-only">${label}</legend>${sets.filter(s=>groupOf(s)===id).map(s=>`<label><input type="checkbox" data-verbset value="${s.id}" ${selected.includes(s.id)?'checked':''}><span>${esc(s.label)}<small>${s.recordIds.length} werkwoorden</small></span></label>`).join('')}</fieldset></details>`).join('')}</div><button class="smallbtn" id="applyVerbSets">Selectie toepassen</button></details>`;
}
async function startTaalworp(setId,{resume=false}={}){
 if(contentVertSession()){await window.LessonUI?.flush();ContentRuntime.clearSession()}
 languageBusy=false;
 if(!tw){toast('Taalworp-data ontbreekt in deze distributie.');return;}
 if(!DigiRoutes.executionLevel(APP.level))return toast('Kies eerst een route.');
 if(resume&&APP.currentVerb&&!tw.manifest.verbs[APP.currentVerb])return toast('Deze bewaarde werkwoordkaart is niet beschikbaar.');
 const sets=Object.values(tw.sets.sets).filter(x=>x.availabilityStatus==='ready'),requested=[].concat(setId);
 const selected=sets.filter(s=>requested.includes(s.id)).map(s=>s.id);if(!selected.length)selected.push('SET_A2_BASIS');
 const changed=JSON.stringify(APP.taalworpSets||[APP.taalworpSet])!==JSON.stringify(selected);
 initTwDice();APP.taalworpDice=twDiceState;APP.taalworpSets=selected;APP.taalworpSet=selected[0];if(changed&&!resume&&!APP.verbLocked)drawVerb();if(changed&&!resume)normalizeLanguageDice();
 const label=sets.filter(s=>selected.includes(s.id)).map(s=>s.label).join(' + ');
 setLast('taalworp',`Zinnen bouwen · ${label}`,{setIds:selected});
 $('#gameMount').innerHTML=`<div class="game-shell card-table-shell dice-table-shell taalworp-shell"><div class="game-work card-work">
  <div class="card-activity-heading"><div><h1>Zinnen bouwen <span>${esc(routeLabel())}</span></h1><p>Maak samen een zin. Gooi, denk, spreek!</p></div></div>
  <div class="dice-table-stage"><div class="dice-page taalworp-page"><div class="tw-tabletop"><div class="table-playfield"><section class="language-tray"><div class="card-ribbon" style="--ribbon:#176b9a">${gameIcon('verbs')}<strong>Jouw worp</strong></div><div class="language-tray-heading"><p>Gooi de stenen. Gebruik de uitkomsten in je zin.</p></div><div class="language-stage" id="languageStage"></div></section>
  <div class="verbcard">
   
   <div class="verbmain" id="activeVerbCard" role="region" aria-label="Werkwoordkaart" aria-live="polite">
    <div class="verb-front"><div class="card-ribbon" style="--ribbon:#176b9a"><strong>Maak een zin</strong><span class="card-counter" id="verbCounter"></span><button class="card-hold" id="verbLock" aria-label="Werkwoordkaart vastzetten" aria-pressed="false">${gameIcon('unlock')}</button></div><div class="verb-assignment" tabindex="0" aria-label="Werkwoord en opdracht"><h2>Gebruik het werkwoord</h2><strong id="verbValue">werken</strong><span id="verbHint"></span><div class="tw-result" id="twResult"></div><p class="say-it">Zeg je zin hardop.</p></div><div class="round-actions" aria-label="Kaartbediening">${contextTools('tw',{Help:{tip:'Stap voor stap hulp bij het werkwoord en de actieve taalstenen.'},Example:{tip:'Een mogelijk voorbeeld bij het huidige werkwoord en deze worp.'}})}<button class="smallbtn" id="twFinish">Beurt afronden</button></div></div>
    <div class="verb-back card-back-design" aria-hidden="true">${cardBack(label,'Werkwoordkaarten')}</div>
   </div>
   <span id="deckCaption" class="sr-only">Trek een kaart van de stapel</span>

   <p id="twExampleText" class="example-text" role="button" tabindex="0" hidden></p>
  </div>
 </div></div></div>
 ${diceSidebar('taalworp',`${verbSetMenu(sets,selected)}<label class="tw-both-links"><input id="twBothLinks" type="checkbox" ${APP.taalworpBothLinks?'checked':''}> Beide verbindingen oefenen</label><button class="smallbtn" id="drawVerb">Nieuwe werkwoordkaart</button><button class="smallbtn" id="viewVerbStack">Werkwoorden in deze selectie</button><div class="dice-table-tip"><strong>Zo speel je</strong><p>Kies één of meer sets en pas je selectie toe. Vastgezette kaarten en stenen blijven staan, ook als je andere sets kiest.</p></div>`)}
 </div></div>

 ${gameBar(`<button class="primary card-next-primary table-roll" id="primaryGame"><span class="roll-button-die">${softDie({value:5,front:false})}</span><span>GOOIEN</span></button>`)}</div>`;
 goScreen('game');bindGameBar(rollTaalworp);
 $('#verbSetPicker').onchange=()=>{$('#applyVerbSets').disabled=!$$('[data-verbset]:checked').length};
 $('#applyVerbSets').onclick=()=>{if(languageBusy)return;const ids=$$('[data-verbset]:checked').map(x=>x.value);if(!ids.length)return;rememberAction('werkwoordsets wijzigen');startTaalworp(ids);$('#verbSetPicker summary').focus()};
 $('#viewVerbStack').onclick=()=>openGameDialog('Werkwoorden in deze selectie',`<p>${esc(label)} · ${currentVerbPool().length} unieke werkwoorden.</p><div class="detail-words">${currentVerbPool().map(v=>`<span>${esc(v.lemma)}</span>`).join('')}</div>`);
 $('#twBothLinks').onchange=e=>{rememberAction('verbindingen kiezen');APP.taalworpBothLinks=e.target.checked;if(!APP.taalworpBothLinks&&twDiceState.CONNECT_1.active&&twDiceState.CONNECT_2.active){twDiceState.CONNECT_2.active=false;twDiceState.CONNECT_2.locked=false}normalizeLanguageDice();renderLanguageDice();renderVerbCard();save()};
 renderLanguageDice();renderVerbCard(resume);$('#drawVerb').onclick=()=>playTaalworp(true);$('#verbLock').onclick=()=>{APP.verbLocked=!APP.verbLocked;save();renderVerbCard()};$('#twFinish').onclick=()=>{completeTurn();startTaalworp(APP.taalworpSets)};for(const key of ['Help','Example','Goals','Partner','More'])$('#tw'+key).onclick=()=>showDiceContext('taalworp',key);$('#twExampleText').onclick=()=>{$('#twExampleText').hidden=true};$('#twExampleText').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();$('#twExampleText').hidden=true}}
}
function languageDieLabel(id,value){return TaalworpChoices.label(id,value)}
function languageChoices(id,verb=tw.manifest.verbs[APP.currentVerb]||currentVerbPool()[0]){return TaalworpChoices.values(tw.manifest,id,DigiRoutes.executionLevel(APP.level),verb,twDiceState)}
function languageValuesFit(verb,keepAll=false){
 return ['WHO','SENTENCE_TYPE'].every(id=>{const st=twDiceState[id];if(!st?.active||(!keepAll&&!st.locked))return true;return id==='WHO'?TaalworpChoices.subjectFits(st.value,verb):languageChoices(id,verb).some(v=>v.id===st.value.id)});
}
function normalizeLanguageDice(){
 const verb=tw.manifest.verbs[APP.currentVerb];if(!verb)return;
 for(const id of TW_DICE_IDS){const st=twDiceState[id],choices=languageChoices(id,verb);if(!st||st.locked)continue;
  if(!choices.length){st.active=false;continue}
  if(!choices.some(v=>v.id===st.value?.id))st.value=choices[0];
 }
}
function languageDieIcon(i){
 const icons=['<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>','<circle cx="12" cy="12" r="9"/><path d="M12 6v6l5 2"/>','<path d="M8 7a4 4 0 1 1 7 3c-2 1-3 2-3 5M12 19v1"/>','<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>','<circle cx="4" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="20" cy="12" r="1"/>','<path d="M4 7h16M4 17h16M8 3v8M16 13v8"/>'];
 return `<svg class="die-family-icon" viewBox="0 0 24 24" aria-hidden="true">${icons[i]}</svg>`;
}
function renderLanguageDice(){
 const fam=tw.manifest.diceFamilies;
 $('#languageStage').innerHTML=TW_DICE_IDS.map((id,i)=>{
  const st=twDiceState[id],f=fam[id],label=languageDieLabel(id,st.value),choices=languageChoices(id),name=TaalworpChoices.labels[id];
  return `<div class="langdie" style="--accent:${['#058fe1','#e43735','#1ba25c','#df9f08','#a34de2','#fffefa'][i]}">
   <div class="langlabel">${id.startsWith('CONNECT')?'<small>Verbindingswoorden</small>'+(id==='CONNECT_1'?'Hoofdzin':'Bijzin'):esc(name)}</div>
   <div class="die-control"><button class="tw-cube ${st.active?'':'inactive'}" data-die="${id}" ${!choices.length&&!st.active?'disabled':''} aria-pressed="${st.active}" aria-label="${esc(name+': '+(st.active?label:'uit')+'. Klik om '+(st.active?'uit':'aan')+' te zetten.')}">
    <span class="tw-cube-body" aria-hidden="true">${softDie({color:['#058fe1','#e43735','#1ba25c','#df9f08','#a34de2','#fffefa'][i],word:st.active?label:'Uit',words:st.active?(choices.length?choices:f.values).map(v=>languageDieLabel(id,v)):['Uit'],topIcon:languageDieIcon(i)})}</span>
   </button>
   <button class="lockbtn corner-lock ${st.locked?'locked':''}" data-lock="${id}" aria-pressed="${st.locked}" aria-label="${esc(name)} ${st.locked?'vrijgeven':'vastzetten'}" title="${st.locked?'Vast — vrijgeven':'Vrij — vastzetten'}" ${st.active?'':'hidden'}>${gameIcon(st.locked?'lock':'unlock')}</button></div>
  </div>`;
 }).join('');
 SmoothDice.mount();
 $$('[data-die]').forEach(b=>b.onclick=()=>{if(languageBusy)return;const id=b.dataset.die,s=twDiceState[id];if(b.disabled)return;rememberAction('taalsteen kiezen');s.active=!s.active;s.locked=false;if(s.active&&twDiceState.SENTENCE_TYPE.active&&twDiceState.SENTENCE_TYPE.locked&&((['WHO','TENSE','CONNECT_1','CONNECT_2'].includes(id)&&twDiceState.SENTENCE_TYPE.value?.recipe==='imperative')||(id.startsWith('CONNECT')&&['yes_no_question','wh_question'].includes(twDiceState.SENTENCE_TYPE.value?.recipe)))){s.active=false;toast('Geef eerst de steen Maak een zin vrij.');return}if(s.active&&id.startsWith('CONNECT')&&!APP.taalworpBothLinks){const other=twDiceState[id==='CONNECT_1'?'CONNECT_2':'CONNECT_1'];other.active=false;other.locked=false}normalizeLanguageDice();renderLanguageDice();renderVerbCard();save()});
 $$('[data-lock]').forEach(b=>b.onclick=()=>{if(languageBusy)return;const s=twDiceState[b.dataset.lock];if(!s.active)return;s.locked=!s.locked;renderLanguageDice();renderVerbCard();save()});
}
function currentVerbPool(){const ids=APP.taalworpSets||[APP.taalworpSet||'SET_A2_BASIS'];return [...new Set(ids.flatMap(id=>tw.sets.sets[id]?.recordIds||[]))].map(id=>tw.manifest.verbs[id]).filter(Boolean)}
function taalworpExample(v,values){
 const rawWho=values.WHO,who=rawWho?.kind==='joker'||!rawWho?{label:'ik',agreementClass:'firstSingular',id:'TW_A2_WIE_IK'}:rawWho;
 const subject=who.label,person=who.agreementClass,plural=person==='plural',tense=values.TENSE?.code||'present',recipe=values.SENTENCE_TYPE?.recipe||'declarative';
 const inverted=['yes_no_question','wh_question','fronted_time_or_place','fronted_place'].includes(recipe);
 const forms=v.forms,features=v.features||{},nonhuman=['animal','object'].includes(who.kind),baseComplement=who.complements?.[v.id]??v.defaultComplement??'';
 let finite=tense==='past'?(plural?forms.past.plural:forms.past.singular):(forms.present[person]||forms.present.secondThirdSingular),tail='';
 const motion=['rijden','lopen','vliegen','zwemmen','fietsen','reizen'].includes(forms.infinitive);
 const aux=motion?(/\b(naar|tot|richting)\b/.test(baseComplement)?'zijn':'hebben'):(features.perfectAuxiliary==='zijn'?'zijn':'hebben');
 const auxiliary=(base,past=false)=>past?(base==='zijn'?(plural?'waren':'was'):(plural?'hadden':'had')):base==='zijn'?(plural?'zijn':person==='firstSingular'?'ben':person==='secondSingular'||person==='formalSingular'?'bent':'is'):(plural?'hebben':person==='firstSingular'?'heb':person==='secondSingular'||person==='formalSingular'?'hebt':'heeft');
 if(tense==='perfect'){finite=auxiliary(aux);tail=forms.participle}
 else if(features.separable){tail=features.particle||'';if(tail&&finite.startsWith(tail))finite=finite.slice(tail.length)}
 if(inverted&&person==='secondSingular'&&tense==='present')finite=forms.present.firstSingular;
 if(inverted&&person==='secondSingular'&&tense==='perfect')finite=aux==='zijn'?'ben':'heb';
 const reflexive=features.reflexiveType&&features.reflexiveType!=='none'?({ik:'me',jij:'je',hij:'zich',zij:'zich',u:'zich',wij:'ons',jullie:'je'}[subject]||'zich'):'';
 let complement=[v.expressionObject||(v.lemma.includes('zorgen maken')?'zorgen':''),baseComplement].filter(Boolean).join(' ');
 complement=complement.replace(/\bmijn\b/g,({ik:'mijn',jij:'jouw',hij:'zijn',zij:plural?'hun':'haar',u:'uw',wij:'onze',jullie:'jullie'})[subject]||who.possessive||'zijn');
 if(subject==='wij')complement=complement.replace(/\bonze kind\b/g,'ons kind');
 let words=inverted?[finite,subject,reflexive,complement,tail]:[subject,finite,reflexive,complement,tail];
 if(recipe==='wh_question')words.unshift(values.SENTENCE_TYPE?.questionWord||'waarom');
 if(recipe==='fronted_time_or_place')words.unshift(tense==='present'?'op dit moment':tense==='past'?'destijds':'inmiddels');
 if(recipe==='fronted_place'){words=inverted?[finite,subject,reflexive,complement.replace(/\b(?:in|op|bij|naar|uit|van)\s+[^,]+$/, '').trim(),tail]:words;words.unshift('hier')}
 if(recipe==='imperative'){finite=forms.present.firstSingular;tail=features.separable?features.particle||'':'';if(tail&&finite.startsWith(tail))finite=finite.slice(tail.length);if(forms.infinitive==='zijn')finite='wees';words=[finite,reflexive?'je':'',complement.replace(/\bmijn\b/g,'je'),tail]}
 let sentence=words.filter(Boolean).join(' ');
 if(values.CONNECT_1){
  const link=values.CONNECT_1.label,find=plural?'vinden':subject==='ik'?'vind':'vindt',doForm=plural?'doen':subject==='ik'?'doe':'doet',tell=plural?'vertellen':subject==='ik'?'vertel':'vertelt';
  const clauses={en:`${subject} ${tell} erover`,maar:`${subject} ${auxiliary('hebben')} weinig tijd`,want:`${subject} ${find} dat belangrijk`,of:`${subject} ${doForm} iets anders`,dus:`${subject} ${tell} erover`};
  const other={en:'ik kijk toe',maar:'dat gebeurt niet vaak',want:'dat is nodig',of:'dat gebeurt later',dus:'ik wacht even'};
  sentence+=`, ${link} ${nonhuman?other[link]||other.en:clauses[link]||clauses.en}`;
 }
 if(values.CONNECT_2){const link=values.CONNECT_2.label,clauses={omdat:nonhuman?'dat nodig is':`${subject} dat belangrijk ${plural?'vinden':subject==='ik'?'vind':'vindt'}`,als:'er genoeg tijd is',terwijl:tense==='present'?'ik even wacht':'ik even wachtte',voordat:tense==='present'?'de les begint':'de les begon',nadat:tense==='present'?'de pauze is afgelopen':'de pauze was afgelopen',hoewel:tense==='present'?'het al laat is':'het al laat was',tenzij:'er iets tussenkomt',zodra:'het kan'};sentence+=`, ${link} ${clauses[link]||clauses.omdat}`}
 sentence=sentence[0].toUpperCase()+sentence.slice(1)+(['yes_no_question','wh_question'].includes(recipe)?'?':'.');
 const form=values.VERB_FORM?.code;
 return sentence+(form?`\nGevraagde vorm: ${form==='infinitive'?forms.infinitive:form==='participle'?forms.participle:finite}.`:'');
}
let languageBusy=false;
function initTwDice(){
 if(!tw)return;const level=DigiRoutes.executionLevel(APP.level)||'',low=level.startsWith('Alpha')||['A0','A1','A1+'].includes(level),high=['B1','B2','C1','C2'].includes(level);if(APP.taalworpBothLinks===undefined)APP.taalworpBothLinks=!!(twDiceState.CONNECT_1?.active&&twDiceState.CONNECT_2?.active);
 TW_DICE_IDS.forEach(id=>{if(!twDiceState[id])twDiceState[id]={active:id==='WHO'||(!low&&id==='TENSE')||(high&&['SENTENCE_TYPE','CONNECT_1'].includes(id)),locked:false,value:tw.manifest.diceFamilies[id].values[0]}})
}
function rollTaalworp(){return playTaalworp(false)}
async function playTaalworp(cardOnly=false){
 const stage=$('#languageStage');if(languageBusy||!stage||(cardOnly&&APP.verbLocked))return;
 languageBusy=true;updateUndo();
 const page=stage.closest('.taalworp-page'),primary=$('#primaryGame');
 try{
  const reduced=settingsState().reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moving=cardOnly?[]:TW_DICE_IDS.filter(id=>twDiceState[id].active&&!twDiceState[id].locked);
  const newCard=(!APP.verbLocked||!tw.manifest.verbs[APP.currentVerb])&&drawVerb(cardOnly);
  normalizeLanguageDice();
  moving.forEach(id=>{const vals=languageChoices(id);if(vals.length)twDiceState[id].value=vals[Math.floor(Math.random()*vals.length)]});
  normalizeLanguageDice();
  renderLanguageDice();renderVerbCard();
  page.setAttribute('aria-busy','true');page.querySelectorAll('button').forEach(b=>b.disabled=true);primary.disabled=true;
  const animations=[];
  if(!reduced){
   moving.forEach((id,i)=>{
    const cube=stage.querySelector(`[data-die="${id}"] .smooth-die-host`);
    animations.push({finished:SmoothDice.roll(cube,700,i*35)});
   });
   if(newCard){
    animations.push(animateCard($('#activeVerbCard'),$('#drawVerb')));
   }
  }
  if(moving.length)playDiceSound();
  await Promise.all(animations.map(a=>a.finished.catch(()=>{})));
 }finally{
  if(stage.isConnected){languageBusy=false;save();updateUndo()}
  if(stage.isConnected){page.removeAttribute('aria-busy');page.querySelectorAll('button').forEach(b=>b.disabled=false);primary.disabled=false;renderLanguageDice();renderVerbCard();}
 }
}
function drawVerb(keepAll=false){const pool=currentVerbPool().filter(v=>languageValuesFit(v,keepAll)),choices=pool.filter(v=>v.id!==APP.currentVerb),available=choices.length?choices:pool;if(!available.length)return false;const previous=APP.currentVerb;APP.currentVerb=available[Math.floor(Math.random()*available.length)].id;save();return previous!==APP.currentVerb}
function languageCardInstruction(id,value){
 const quote=text=>'‘'+text+'’';
 if(id==='WHO')return value?.kind==='joker'?'Kies zelf wie of wat.':`Gebruik ${quote(value?.label||'ik')}${value?.disambiguation?' ('+(value.agreementClass==='plural'?'meer personen':'één persoon')+')':''}.`;
 if(id==='TENSE')return {present:'Vertel wat er ‘nu’ gebeurt.',past:'Vertel wat er ‘vroeger’ gebeurde.',perfect:'Vertel wat er ‘is gebeurd’.'}[value?.code]||'Kies zelf wanneer.';
 if(id==='SENTENCE_TYPE')return {declarative:'Maak een ‘vertelzin’.',yes_no_question:'Stel een ‘ja/nee-vraag’.',wh_question:`Begin met ${quote(value?.questionWord||'waarom')}.`,fronted_time_or_place:'Zet de ‘tijd’ voorop.',fronted_place:'Zet de ‘plaats’ voorop.',imperative:'Geef een ‘opdracht’.'}[value?.recipe]||'Kies zelf de soort zin.';
 if(id==='CONNECT_1')return `Verbind twee zinnen met ${quote(value?.label||'en')}.`;
 if(id==='CONNECT_2')return `Maak een bijzin met ${quote(value?.label||'omdat')}.`;
 return {finite:'Noem de ‘persoonsvorm’ in je zin.',infinitive:'Noem het ‘hele werkwoord’.',participle:'Noem het ‘voltooid deelwoord’.'}[value?.code]||'Noem de werkwoordsvorm.';
}
function languageInstruction(id,value){
 const label=value?.label||'Kies zelf';
 if(id==='WHO')return {title:'Wie/wat',text:value?.kind==='joker'?'Kies zelf een persoon, dier of ding dat bij het werkwoord past.':`Gebruik “${label}”${value?.disambiguation?' ('+value.disambiguation+')':''}.`};
 if(id==='TENSE')return {title:'Wanneer?',text:({present:'Vertel wat er nu gebeurt. Gebruik de tegenwoordige tijd.',past:'Vertel wat er vroeger gebeurde. Gebruik de verleden tijd.',perfect:'Vertel wat er is gebeurd. Gebruik hebben of zijn + voltooid deelwoord.'})[value?.code]||label};
 if(id==='SENTENCE_TYPE')return {title:'Welke zin?',text:({declarative:'Maak een vertelzin.',yes_no_question:'Maak een vraag waarop je ja of nee kunt antwoorden.',wh_question:'Begin met '+(value?.questionWord||'waarom')+'.',fronted_time_or_place:'Begin met een tijd, bijvoorbeeld vandaag of gisteren.',fronted_place:'Begin met een plaats, bijvoorbeeld hier.',imperative:'Geef iemand een opdracht. Bijvoorbeeld: Werk rustig.'})[value?.recipe]||'Kies zelf welke soort zin je maakt.'};
 if(id==='CONNECT_1'||id==='CONNECT_2')return {title:TaalworpChoices.labels[id],text:id==='CONNECT_1'?`Verbind twee hoofdzinnen met “${label}”.`:`Maak een bijzin met “${label}”. Zet de werkwoorden achteraan in die bijzin.`};
 return {title:'Zoek de vorm',text:value?.code==='finite'?'Extra vraag: noem de persoonsvorm in je zin.':`Extra vraag: noem ${value?.code==='infinitive'?'het hele werkwoord':'het voltooid deelwoord'} van de kaart.`};
}
function renderVerbCard(preserveCurrent=false){
 if(!tw.manifest.verbs[APP.currentVerb]||(!preserveCurrent&&!APP.verbLocked&&!currentVerbPool().some(v=>v.id===APP.currentVerb)))drawVerb(true);
 const verb=tw.manifest.verbs[APP.currentVerb]||currentVerbPool()[0];APP.currentVerb=verb.id;
 $('#verbCounter').textContent=currentVerbPool().some(v=>v.id===verb.id)?`${currentVerbPool().findIndex(v=>v.id===verb.id)+1} van ${currentVerbPool().length}`:'Vastgezet bij je keuze';$('#verbValue').textContent=verb.lemma;$('#verbHint').textContent=(twDiceState.WHO?.active?twDiceState.WHO.value?.complements?.[verb.id]:null)??verb.primarySense?.gloss??verb.defaultComplement??'';
 $('#twResult').innerHTML=`<dl class="sentence-choices">${TW_DICE_IDS.map(id=>{const st=twDiceState[id],title=id==='CONNECT_1'?'Hoofdzin':id==='CONNECT_2'?'Bijzin':TaalworpChoices.labels[id];return `<div class="sentence-choice recipe-${id} ${st.active?'':'is-off'}"><dt>${id.startsWith('CONNECT')?'<small>Verbindingswoorden</small>':''}${esc(title)}</dt><dd>${st.active?contentPromptHtml(languageCardInstruction(id,st.value)):'Uit'}</dd></div>`}).join('')}</dl>`;
 $('#verbLock').innerHTML=gameIcon(APP.verbLocked?'lock':'unlock');$('#verbLock').setAttribute('aria-label',APP.verbLocked?'Werkwoordkaart vrijgeven':'Werkwoordkaart vastzetten');$('#verbLock').title=APP.verbLocked?'Vast — vrijgeven':'Vrij — vastzetten';$('#verbLock').setAttribute('aria-pressed',String(!!APP.verbLocked));
 $('#twExampleText').hidden=true;const canDraw=currentVerbPool().some(v=>v.id!==APP.currentVerb&&languageValuesFit(v,true));$('#drawVerb').disabled=!!APP.verbLocked||!canDraw;$('#drawVerb').title=APP.verbLocked?'Geef eerst de werkwoordkaart vrij.':canDraw?'Trek een andere passende werkwoordkaart.':'Geen andere passende kaart. Geef een steen vrij of kies een andere set.';$('#deckCaption').textContent=APP.verbLocked?'Kaart vast · blijft liggen':'Trek een kaart van de stapel';
}
function showTwExample(){
 const v=tw.manifest.verbs[APP.currentVerb]||currentVerbPool()[0],values=Object.fromEntries(TW_DICE_IDS.filter(id=>twDiceState[id].active).map(id=>[id,twDiceState[id].value]));
 $('#twExampleText').textContent=lessonText(taalworpExample(v,values));$('#twExampleText').hidden=false;
}
function showDiceContext(type,key){
 const titles={Help:'Hulp',Example:'Mogelijk voorbeeld',Goals:'Doel en rollen',Partner:'Voor de gesprekspartner',More:'Meer bij deze worp'};
 let sections;
 if(type==='taalworp'){
  const v=tw.manifest.verbs[APP.currentVerb]||currentVerbPool()[0],values=Object.fromEntries(TW_DICE_IDS.filter(id=>twDiceState[id].active).map(id=>[id,twDiceState[id].value]));
  const rules=Object.entries(values).map(([id,value])=>languageInstruction(id,value).text).join(' ');
  sections={Help:[['Werkwoord',v.lemma+' · '+(v.primarySense?.gloss||v.defaultComplement||'')],['Zo bouw je je zin',rules||'Kies zelf wie en wanneer.']],Example:[['Bij jullie worp',taalworpExample(v,values)],['Bespreek','Dit is een mogelijk voorbeeld. Andere passende zinnen mogen ook.']],Goals:[['Doel',`Maak een zin met “${v.lemma}”. ${rules}`],['Rollen','Eén deelnemer maakt de zin. De gesprekspartner luistert en controleert samen met de spreker de voorwaarden. Wissel daarna.']],Partner:[['Luister naar de zin',`Wordt “${v.lemma}” gebruikt? ${rules}`],['Reageer','Vertel wat je begrijpt. Bespreek samen één mogelijke verbetering en laat de spreker de zin opnieuw zeggen.']],More:[['Nog een zin',`Gebruik “${v.lemma}” in een situatie uit je eigen leven.`],['Variëren','Zet een steen vast en gooi de andere stenen opnieuw. Vertel wat er in je zin verandert.']]}[key];
 }else{
  const labels=(APP.storyRoll||[]).filter((_,i)=>APP.storyEnabled?.[i]!==false).map(id=>story.icons.find(x=>x.id===id)?.label).filter(Boolean);
  const words=labels.join(' · ');
  sections={Help:[['Jullie beelden',words||'Zet eerst een beeldsteen aan.'],['Vertel in stappen','Begin: wie en waar? Daarna: wat gebeurt er? Tot slot: hoe loopt het af?']],Example:[['Vertelopzet bij jullie beelden',words||'Zet eerst een beeldsteen aan.'],['Een mogelijke opzet',labels.length?`Begin met “${labels[0]}”. ${labels.length>2?'Verbind daarna '+labels.slice(1,-1).map(x=>'“'+x+'”').join(', ')+'. ':''}${labels.length>1?'Laat “'+labels.at(-1)+'” in het einde terugkomen.':''}`:'Gooi de stenen om een vertelopzet te krijgen.'],['Eigen verhaal','Deze opzet geeft geen vast antwoord. Bedenk zelf wie er iets doet, waarom en hoe het afloopt.']],Goals:[['Doel','Verbind alle actieve beelden tot één samenhangend verhaal: '+words],['Rollen','Eén deelnemer begint. De gesprekspartner luistert, stelt een vraag en voegt iets toe. Geef het verhaal samen een einde.']],Partner:[['Let op deze beelden',words||'Zet eerst een beeldsteen aan.'],['Vraag door','Wat gebeurt er daarna? Waarom gebeurt dat? Welk beeld kan nog in het verhaal? Laat de verteller eerst uitspreken.']],More:[['Een ander einde','Vertel met dezelfde beelden een ander einde.'],['Samen verder','Iedere deelnemer voegt één zin toe. Houd de beelden vast die je wilt bewaren en gooi de andere opnieuw.']]}[key];
 }
 openGameDialog(titles[key],sections.map(([title,text])=>`<h3>${esc(title)}</h3><p>${esc(text)}</p>`).join(''));
}

/* Verhaalworp */
function storyIcons(collection=APP.storyCollections||APP.storyCollection){const ids=[].concat(collection),extra=story.collections.filter(s=>ids.includes(s.id)).flatMap(s=>s.includeNumbers||[]);return story.icons.filter(x=>ids.includes(x.collection)||extra.includes(x.number))}
function storyCounts(collection,held=[]){return [3,6,9].filter(n=>n<=new Set([...storyIcons(collection).map(x=>x.id),...held]).size)}
function heldStoryIds(){return (APP.storyRoll||[]).filter((id,i)=>APP.storyLocks?.[i]&&story.icons.some(x=>x.id===id))}
async function startStory(collection){
 if(contentVertSession()){await window.LessonUI?.flush();ContentRuntime.clearSession()}
 // Keep the previous lesson snapshot and stored progress available in Mijn lessen.
 storyBusy=false;
 if(!story){toast('Verhaalworp-data ontbreekt in deze distributie.');return;}
 const sets=story.collections.filter(s=>s.status==='ready'),requested=[].concat(collection);
 collection=sets.filter(s=>requested.includes(s.id)).map(s=>s.id);if(!collection.length)collection=[sets[0].id];
 const changed=JSON.stringify(APP.storyCollections||[APP.storyCollection])!==JSON.stringify(collection);
 const held=heldStoryIds();
 const counts=storyCounts(collection,held),count=counts.filter(n=>n<=(APP.storyCount||3)).at(-1)||3;
 if(APP.storyCount!==count){APP.storyRoll=held;APP.storyLocks=Object.fromEntries(held.map((_,i)=>[i,true]));APP.storyEnabled={}}
 if(changed)APP.storyEnabled={};
 APP.storyCount=count;
 APP.storyCollections=collection;APP.storyCollection=collection[0];APP.storyLocks??={};APP.storyEnabled??={};
 const label=sets.filter(s=>collection.includes(s.id)).map(s=>s.label).join(' + ');
 setLast('story',`Verhaal maken · ${label}`,{collections:collection});
 $('#gameMount').innerHTML=`<div class="game-shell card-table-shell dice-table-shell story-table-shell"><div class="game-work card-work">
 <div class="card-activity-heading"><div><h1>Verhaal maken <span>${esc(routeLabel())}</span></h1><p>Gooi beeldstenen en vertel samen een verhaal.</p></div></div>
 <div class="dice-table-stage"><section class="story-stage"><header class="story-prompt"><div class="card-ribbon" style="--ribbon:#176b9a">${gameIcon('story')}<strong>Vertel een verhaal</strong><span class="card-counter" id="storyCounter"></span></div><div class="story-prompt-body"><p id="storyPromptCount">Gebruik de beelden op de voorkant van de stenen.</p></div></header><div class="storygrid count-${APP.storyCount}" id="storyGrid"></div><div class="storyhelp">${contextTools('story',{Help:{tip:'Hulp bij het verbinden van de actieve beelden.'},Example:{tip:'Een vertelopzet met jullie huidige beelden.'}})}<button class="smallbtn" id="storyFinish">Beurt afronden</button></div></section>
 ${diceSidebar('story',`<span class="dice-set-label">Aantal stenen</span><div class="story-count-choices" role="group" aria-label="Aantal stenen">${[3,6,9].map(n=>`<button class="smallbtn ${APP.storyCount===n?'active':''}" data-storycount="${n}" aria-label="${n} stenen" aria-pressed="${APP.storyCount===n}" ${counts.includes(n)?'':'disabled aria-describedby="storyCountHelp"'}>${n}</button>`).join('')}</div>${counts.includes(9)?'':'<p id="storyCountHelp" class="story-count-help">Wil je 9 stenen? Kies er een beeldset bij.</p>'}<span class="dice-set-label">Beeldsets mengen</span><details class="story-set-picker" id="storySet"><summary>${esc(label)}<small>${collection.length} ${collection.length===1?'set':'sets'} · ${storyIcons().length} beelden</small></summary><fieldset><legend>Kies één of meer sets</legend>${sets.map(({id,label,count})=>`<label><input type="checkbox" data-storyset value="${id}" ${collection.includes(id)?'checked':''}><span>${esc(label)}<small>${count} beelden</small></span></label>`).join('')}</fieldset><button class="smallbtn" id="applyStorySets">Selectie toepassen</button></details><button class="smallbtn" id="storySets">Over de beeldsets</button><div class="dice-table-tip"><strong>Zo speel je</strong><p>Het woord staat onder de steen. Grijze stenen doen niet mee. Vastgezette beelden blijven staan als je andere sets kiest.</p></div>`)}
 </div></div>${gameBar(`<button class="primary card-next-primary" id="primaryGame"><span class="roll-button-die">${softDie({value:5,front:false})}</span><span>GOOIEN</span></button>`)}</div>`;
 goScreen('game');bindGameBar(()=>rollStory(true));
 for(const key of ['Help','Example','Goals','Partner','More'])$('#story'+key).onclick=()=>showDiceContext('story',key);
 $('#storySet').onchange=()=>{$('#applyStorySets').disabled=!$$('[data-storyset]:checked').length};
 $('#applyStorySets').onclick=()=>{if(storyBusy)return;const selected=$$('[data-storyset]:checked').map(x=>x.value);if(!selected.length)return;rememberAction('beeldsets wijzigen');startStory(selected);$('#storySet summary').focus()};
 $$('[data-storycount]').forEach(b=>b.onclick=()=>{if(storyBusy||b.disabled)return;APP.storyCount=Number(b.dataset.storycount);APP.storyRoll=[];APP.storyLocks={};APP.storyEnabled={};save();startStory(collection)});
 $('#storySets').onclick=()=>openGameDialog('Beeldsets',`<p>Vink één of meer beeldsets aan en kies Selectie toepassen. De vrije stenen gebruiken samen alle beelden uit je selectie. Vastgezette beelden blijven staan, ook als je hun set uitvinkt. Er zijn ${story.icons.length} unieke beelden verdeeld over ${story.collections.filter(s=>s.status==='ready').length} sets. Hand en oor vind je zowel bij Dagelijks leven als bij Lichaamsdelen. Met alleen Familie zijn er zes beelden; combineer met een andere set voor negen stenen.</p>`);$('#storyFinish').onclick=()=>{if(storyBusy)return;completeTurn();APP.storyLocks={};APP.storyRoll=[];save();startStory(APP.storyCollections)};
 if(changed||!APP.storyRoll?.length||APP.storyRoll.length!==APP.storyCount||APP.storyRoll.some((id,i)=>!(APP.storyLocks[i]?story.icons:storyIcons()).some(x=>x.id===id)))rollStory(false);else renderStory()
}
function storyPool(){return storyIcons()}
function renderStory(){
 const pool=storyPool(),byId=Object.fromEntries(story.icons.map(x=>[x.id,x])),roll=(APP.storyRoll||[]).map(id=>byId[id]).filter(Boolean),g=$('#storyGrid');if(!g)return;
 g.className=`storygrid count-${APP.storyCount||3}`;
 const active=roll.filter((_,i)=>APP.storyEnabled?.[i]!==false).length;
 $('#storyCounter').textContent=`${active} beelden`;$('#storyPromptCount').textContent=active?`Gebruik ${active===1?'dit beeld':`alle ${active} beelden`} in je verhaal. ${levelInstruction()}`:'Zet een steen aan om een verhaal te maken.';
 g.innerHTML=roll.map((x,i)=>`<div class="story-tile"><div class="die-control"><button class="storydie ${APP.storyLocks?.[i]?'locked':''} ${APP.storyEnabled?.[i]===false?'inactive':''}" data-storydie="${i}" aria-pressed="${APP.storyEnabled?.[i]!==false}" aria-label="${esc(x.label)} · ${APP.storyEnabled?.[i]===false?'uit':'aan'}">${softDie({image:x.file,images:Array.from({length:5},(_,j)=>pool[(pool.indexOf(x)+j+1)%pool.length].file)})}</button><button class="lockbtn corner-lock ${APP.storyLocks?.[i]?'locked':''}" data-storylock="${i}" aria-label="${esc(x.label)} ${APP.storyLocks?.[i]?'vrijgeven':'vastzetten'}" title="${APP.storyLocks?.[i]?'Vast — vrijgeven':'Vrij — vastzetten'}" aria-pressed="${!!APP.storyLocks?.[i]}" ${APP.storyEnabled?.[i]===false?'hidden':''}>${gameIcon(APP.storyLocks?.[i]?'lock':'unlock')}</button></div><span class="story-word">${esc(x.label)}</span></div>`).join('');
 SmoothDice.mount();
 $$('[data-storydie]').forEach(b=>b.onclick=()=>{if(storyBusy)return;const i=Number(b.dataset.storydie);APP.storyEnabled[i]=APP.storyEnabled[i]===false;APP.storyLocks[i]=false;save();renderStory()});
 $$('[data-storylock]').forEach(b=>b.onclick=()=>{if(storyBusy)return;const i=Number(b.dataset.storylock);if(APP.storyEnabled[i]===false)return;APP.storyLocks[i]=!APP.storyLocks[i];save();renderStory()});
}
let storyBusy=false;
async function rollStory(animate=true){
 if(storyBusy)return;
 if(APP.storyCount>storyCounts(APP.storyCollections,heldStoryIds()).at(-1)){startStory(APP.storyCollections);return}
 storyBusy=true;updateUndo();const mount=$('#storyGrid');try{
 if(animate)playDiceSound();const g=$('#storyGrid');
 if(!mount?.isConnected)return;
 const pool=storyPool(),n=APP.storyCount||3,current=APP.storyRoll||[],locks=APP.storyLocks||{},used=new Set(),next=Array(n).fill(null);
 for(let i=0;i<n;i++){if((locks[i]?story.icons:APP.storyEnabled?.[i]===false?pool:[]).some(x=>x.id===current[i])&&!used.has(current[i])){next[i]=current[i];used.add(current[i])}}
 const available=pool.filter(x=>!used.has(x.id)).sort(()=>Math.random()-.5);
 let k=0;for(let i=0;i<n;i++){if(!next[i])next[i]=available[k++]?.id}
 APP.storyRoll=next;save();renderStory();if(animate&&!settingsState().reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){g.classList.add('rolling');await Promise.all([...g.querySelectorAll('.storydie:not(.locked):not(.inactive) .smooth-die-host')].map((host,i)=>SmoothDice.roll(host,600,i*30)))}g?.classList.remove('rolling');
 }finally{if(mount?.isConnected){storyBusy=false;updateUndo()}}
}

/* Kaartspellen */
const CARD_GAMES=[...RUNTIME.cardGames.families,{...RUNTIME.c1BetweenLines,description:'B1 · B2 · 50 kaarten in vijf onderdelen.'}];
const CARD_ROUTES=RUNTIME.cardGames.routeDefinitions;
// Keep the selected record when a content import changes its position in the deck.
if(APP.cardBankRevision!==RUNTIME.cardGames.source){
 const id=APP.cardRound?.id,list=cardsFor(APP.cardKind),index=list.findIndex(c=>c.id===id);
 if(index>=0)APP.cardIndex=index;
 delete APP.cardRound;APP.cardBankRevision=RUNTIME.cardGames.source;save();
}
// One deck per standalone family; prepared lessons keep their frozen selection.
function cardShuffleScope(kind=APP.cardKind,session=contentVertSession()){
 if(kind!=='content-vert001')return kind;
 return session?.selected_content_refs?.every(ref=>ref.content_bank_id==='CB-BETWEEN-LINES-012')?'between-lines':'session:'+session.session_id;
}
function cardShuffleOptions(kind,list){
 const content=kind==='content-vert001',family=cardShuffleScope(kind),session=content?contentVertSession():null;
 const key=c=>content?c.content_item_id:c.id;
 const known=content?(family==='between-lines'?ContentRuntime.items().filter(c=>c.content_bank_id==='CB-BETWEEN-LINES-012'):list):cardsFor(kind,true);
 const migrating=!APP.cardShuffles?.[family]&&APP.last?.type==='card'&&APP.last.data.kind===kind;
 return {family,route:content?(session.display_routes||session.cefr_levels||[]).join('+'):publicRoute(),eligibleIds:list.map(key),knownIds:known.map(key),preferredId:migrating?key(list[((APP.cardIndex||0)%list.length+list.length)%list.length]||{}):null};
}
function selectShuffledCard(kind,list,action='resume'){
 const options=cardShuffleOptions(kind,list);
 if(!APP.cardShuffles||typeof APP.cardShuffles!=='object'||Array.isArray(APP.cardShuffles))APP.cardShuffles={};
 const deck=CardShuffle.transition(APP.cardShuffles[options.family],options,action);
 APP.cardShuffles[options.family]=deck;
 APP.cardIndex=Math.max(0,list.findIndex(c=>(c.content_item_id||c.id)===deck.currentCardId));
 return deck;
}
function cardShuffleResetButton(){return '<button class="smallbtn card-order-reset" id="cardOrderReset" aria-label="Kaarten opnieuw beginnen" title="Kaarten opnieuw beginnen">'+gameIcon('shuffle')+'<span class="card-shuffle-label">Kaarten opnieuw beginnen</span></button>'}
// Keep long cards readable and reachable with the keyboard instead of shrinking them.
let stopCardReading=()=>{};
function arrangeMobileChoices(content){
 if(!content.closest('.card-viewport'))return ()=>{};
 const root=content.querySelector('.card-reading-main')||content;
 const form=content.querySelector('#closedChoice'),options=root.querySelector('.content-options'),stimulus=root.querySelector('.content-stimulus');
 const material=form||options||((stimulus?.querySelectorAll('.card-word-choice').length>1)?stimulus:null);
 const task=root.querySelector(':scope > .card-actions,:scope > .content-prompt');
 if(!material||!task)return ()=>{};
 const mobile=matchMedia('(max-width:600px)'),places=[];
 const move=(node,place)=>{const mark=document.createComment('');node.before(mark);places.push([mark,node]);place(node)};
 let later=null;
 const title=content.querySelector(':scope > h2');
 function reset(){for(const [mark,node] of places.reverse())mark.replaceWith(node);places.length=0;later?.remove();later=null;content.classList.remove('choice-first','choice-tight','choice-page')}
 function layout(){
  reset();if(!mobile.matches)return;
  content.classList.add('choice-first');
  if(form){move(form,node=>content.prepend(node));return}
  move(material,node=>task.after(node));
  const steps=task.querySelector('.card-instruction,.card-action-lines');
  if(steps?.children.length>1){
   later=task.cloneNode(false);later.classList.add('choice-followup');
   const label=document.createElement('h3');label.textContent='Daarna';const list=steps.cloneNode(false);
   if(list.tagName==='OL')list.start=2;
   later.append(label,list);material.after(later);
   for(const step of Array.from(steps.children).slice(1))move(step,node=>list.append(node));
  }
  const end=material.getBoundingClientRect().bottom;
  if(end>Math.min(innerHeight,content.getBoundingClientRect().bottom)-8){
   content.classList.add('choice-tight');
   if(title)move(title,node=>material.after(node));
   if(material.getBoundingClientRect().bottom>innerHeight-4)content.classList.add('choice-page');
  }
 }
 if(mobile.matches){content.closest('#gameMount').scrollTop=0;content.scrollTop=0}
 layout();let frame=requestAnimationFrame(layout);
 const resize=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(layout)};
 window.addEventListener('resize',resize);
 return ()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);reset()};
}
function prepareCardReading(){
 stopCardReading();
 const content=$('#gameMount .active-card .card-content');if(!content)return;
 const resetChoices=arrangeMobileChoices(content);
 content.tabIndex=0;content.setAttribute('role','region');content.setAttribute('aria-label','Kaartinhoud');
 const hint=document.createElement('p');hint.className='card-scroll-hint';hint.textContent='↓ Meer hieronder';hint.setAttribute('aria-hidden','true');hint.hidden=true;content.parentElement.append(hint);
 const update=()=>{
  if(!content.isConnected)return;
  // Ignore the hint's own height when deciding whether this card needs scrolling.
  const overflow=content.scrollHeight>content.clientHeight+hint.getBoundingClientRect().height+2;
  hint.hidden=!overflow;hint.style.visibility=overflow&&content.scrollHeight-content.clientHeight-content.scrollTop>3?'visible':'hidden';
 };
 const observer=new ResizeObserver(update);observer.observe(content);for(const child of content.children)observer.observe(child);
 content.addEventListener('scroll',update,{passive:true});content.addEventListener('load',update,true);
 stopCardReading=()=>{observer.disconnect();resetChoices();content.removeEventListener('scroll',update);content.removeEventListener('load',update,true);hint.remove()};
 requestAnimationFrame(update);document.fonts.ready.then(update);
}
function bindCardShuffleReset(){
 const button=$('#cardOrderReset');if(!button)return;
 button.onclick=()=>{if(cardBusy)return;openGameDialog('Kaarten opnieuw beginnen','<p>Begin opnieuw met de kaarten van dit kaartspel. De volgorde van je andere kaartspellen blijft bewaard.</p><button class="smallbtn" id="confirmCardOrderReset">Opnieuw beginnen</button>',()=>{
  $('#confirmCardOrderReset').onclick=()=>{rememberAction('kaartvolgorde opnieuw beginnen');const kind=APP.cardKind,list=kind==='content-vert001'?contentSessionCards():cardsFor(kind);selectShuffledCard(kind,list,'reset');globalThis.AppNavigation?.resetCards();delete APP.cardRound;$('#gameDialog').close();startCards(kind);save()};
 })};
}
function defaultCardRoute(level=APP.level){return DigiRoutes.resolve(level)}
function activeCardRoute(){return defaultCardRoute()}
function cardsFor(kind,all=false,level=APP.level,difficulty=APP.tongueDifficulty){
 if(globalThis.E1Release&&globalThis.ReleasePolicy?.enabled){
  if(!ReleasePolicy.cardAllowed(kind)&&kind!=='c1-between-lines')return [];
  if(kind!=='c1-between-lines'){const records=kind==='tongue'?RUNTIME.tongueBank.cards:CARD_GAMES.find(f=>f.id===kind)?.cards||[];return records.filter(c=>(all||DigiRoutes.resolve(c.finalRoute||c.route)===DigiRoutes.resolve(level))&&(all||c.freePlayGate!=='GUIDED'||APP.cardGuided===true)&&(kind!=='tongue'||!difficulty||({easy:c.difficulty<=2,medium:c.difficulty===3,hard:c.difficulty>=4}[difficulty]??true)));}
 }
 const legacy=APP.legacyCardPool;
 if(!all&&legacy&&legacy.kind===kind&&legacy.sourceLevel===level){const records=kind==='tongue'?RUNTIME.tongueBank.cards:CARD_GAMES.find(f=>f.id===kind)?.cards||[];return legacy.ids.map(id=>records.find(c=>c.id===id)).filter(c=>c&&(kind!=='tongue'||!difficulty||({easy:c.difficulty<=2,medium:c.difficulty===3,hard:c.difficulty>=4}[difficulty]??true)))}
 if(kind==='c1-between-lines')return RUNTIME.c1BetweenLines.cards.filter(c=>all||!APP.c1Domain||c.domainId===Number(APP.c1Domain));
 if(kind==='tongue'){const bank=RUNTIME.tongueBank;return bank.cards.filter(c=>c.type==='tongbreker'&&(all||(DigiRoutes.resolve(level)!=='ALPHA_AC'&&(bank.levels.indexOf(c.entryLevel)<=bank.levels.indexOf(tongueLevel(level))&&(!difficulty||({easy:c.difficulty<=2,medium:c.difficulty===3,hard:c.difficulty>=4}[difficulty]??true))))))}
 const list=CARD_GAMES.find(x=>x.id===kind)?.cards||[],route=level===APP.level?activeCardRoute():defaultCardRoute(level);return all||route==='all'?list:list.filter(c=>DigiRoutes.resolve(c.route)===route);
}
function tongueLevel(level=APP.level){level=DigiRoutes.routes.find(r=>r.id===level)?.executionLevel||level;return RUNTIME.tongueBank.levels.includes(level)?level:level==='A1+'?'A1':'A0'}
function cardCount(kind,level=APP.level){return kind==='c1-between-lines'?(ContentRuntime.filterSource({bank_ids:['CB-BETWEEN-LINES-012'],levels:[DigiRoutes.resolve(level)]}).length):cardsFor(kind,false,level,'').length}
function cardAvailability(kind){const n=cardCount(kind);return n?`${n} kaarten`:'Niet beschikbaar op dit niveau'}
function cardRouteLabel(){return routeLabel()}
function tongueFilters(){return `<label class="card-filter">Moeilijkheid<select id="tongueDifficulty">${[['','Alles'],['easy','Makkelijk'],['medium','Gemiddeld'],['hard','Lastig']].map(([v,label])=>{const n=cardsFor('tongue',false,APP.level,v).length;return `<option value="${v}" ${(APP.tongueDifficulty||'')===v?'selected':''} ${n?'':'disabled'}>${label} · ${n}</option>`}).join('')}</select></label>`}
let tongueAudio=null;
function stopTongueAudio(){
 const previous=tongueAudio;tongueAudio=null;
 if(previous){previous.pause();previous.currentTime=0}
}
function tongueRecording(c){return window.TONGUE_RECORDINGS?.[c?.id]?.[APP.tongueTempo==='normaal'?'normaal':'rustig']}
async function readTongue(c,button){
 stopTongueAudio();
 const src=tongueRecording(c);if(!src)return;
 const audio=new Audio(src);tongueAudio=audio;
 const failed=()=>{if(tongueAudio===audio){stopTongueAudio();if(button.isConnected){button.textContent='Voorlezen';toast('De opname kan niet worden afgespeeld. Probeer het opnieuw.')}}};
 audio.onerror=failed;
 try{await audio.play();if(tongueAudio===audio&&button.isConnected)button.textContent='Nog een keer'}catch{failed()}
}
function startTongue(){
 if(globalThis.ReleasePolicy?.enabled&&!ReleasePolicy.cardAllowed('tongue'))return toast(ReleasePolicy.message);
 if(globalThis.ReleasePolicy?.enabled)ContentRuntime.clearSession();
 stopTongueAudio();
 if(!cardsFor('tongue').length&&cardsFor('tongue',false,APP.level,'').length)APP.tongueDifficulty='';
 const list=cardsFor('tongue');
 if(APP.tongueBankVersion!==RUNTIME.tongueBank.version){
  const previous=(RUNTIME.tonguePreviousCards||[]).filter(c=>RUNTIME.tongueBank.levels.indexOf(c.entryLevel)<=RUNTIME.tongueBank.levels.indexOf(tongueLevel())&&(!APP.tongueDifficulty||({easy:c.difficulty<=2,medium:c.difficulty===3,hard:c.difficulty>=4}[APP.tongueDifficulty]??true)));
  const oldId=APP.tongueCardId||(APP.last?.data?.kind==='tongue'?previous[APP.cardIndex||0]?.id:null);
  const restored=list.findIndex(c=>c.id===oldId);
  APP.cardIndex=Math.max(0,restored);APP.tongueBankVersion=RUNTIME.tongueBank.version;
  if(oldId&&restored<0)toast('Tongbrekers is bijgewerkt. Je vorige kaart valt buiten deze selectie; je begint bij de eerste kaart.');
 }
 APP.cardKind='tongue';APP.cardIndex=list.length?((APP.cardIndex||0)%list.length+list.length)%list.length:0;
 const deck=selectShuffledCard('tongue',list);
 APP.tongueCardId=list[APP.cardIndex]?.id||null;
 const c=list[APP.cardIndex],counter=list.length?`${deck.cursor+1} van ${list.length}`:'0 kaarten';
 setLast('card','Tongbrekers',{kind:'tongue'});
 renderCardTable('tongue',counter,`<div class="card-ribbon" style="--ribbon:#b95979"><strong>Tongbrekers</strong><span class="card-counter">${counter}</span></div><div class="card-content tongue-content" aria-live="polite" ${c?`data-card-id="${c.id}"`:''}><p class="tongue-text">${esc(c?.text||'Geen tongbrekers bij deze filters.')}</p></div>`);
}
function c1Filters(){return `<div class="card-control-row"><label class="card-filter">Domein<select id="c1Domain"><option value="">Alle vijf domeinen</option>${RUNTIME.c1BetweenLines.domains.map(d=>`<option value="${d.id}" ${String(d.id)===APP.c1Domain?'selected':''}>${esc(d.title)}</option>`).join('')}</select></label><button class="smallbtn card-control-icon" id="c1Previous" aria-label="Vorige kaart" title="Vorige kaart">${gameIcon('undo')}</button><button class="smallbtn card-control-icon" id="c1ViewSet" aria-label="Bekijk alle 50 kaarten" title="Bekijk alle 50 kaarten">${gameIcon('cards')}</button></div>`}
function c1Feedback(c,choice){return choice?`<strong>${choice===c.correct?'Goed':'Fout'}</strong><p><strong>Juiste antwoord:</strong> ${esc(c.correct)}. ${esc(c.options.find(o=>o.id===c.correct).text)}</p><h3>Uitleg</h3><p>${esc(c.explanation)}</p><h3>Let op</h3><p>${esc(c.attention)}</p>`:''}
function startC1(){
 if(globalThis.ReleasePolicy?.enabled)return ContentUI.openBetweenLines();
 const bank=RUNTIME.c1BetweenLines;
 if(!bank.domains.some(d=>String(d.id)===APP.c1Domain))APP.c1Domain='';
 const list=cardsFor(bank.id);APP.cardKind=bank.id;APP.cardIndex=((APP.cardIndex||0)%list.length+list.length)%list.length;
 const c=list[APP.cardIndex],state=cardRound(c),counter=`${APP.cardIndex+1} van ${list.length}`;
 setLast('card',bank.title+' · C1',{kind:bank.id});
 renderCardTable(bank.id,counter,`<div class="card-ribbon" style="--ribbon:${bank.color}"><strong>${esc(bank.title)}</strong><span class="card-counter">${counter}</span></div><div class="card-content c1-content" data-card-id="${esc(c.id)}"><div class="c1-context"><h2>${esc(c.expression)}</h2><div class="card-situation"><div><strong>Situatie</strong><p>${esc(c.situation)}</p></div></div><button class="smallbtn c1-review" id="c1Review" ${state.choice?'':'hidden'}>Bekijk vraag</button></div><div class="c1-answer"><div class="c1-choices" role="group" aria-labelledby="c1Question"><h3 id="c1Question">${esc(c.question)}</h3>${c.options.map(o=>`<button class="smallbtn" data-c1-choice="${o.id}" aria-pressed="${state.choice===o.id}" ${state.choice?'disabled':''}>${o.id}. ${esc(o.text)}</button>`).join('')}</div><section id="c1Feedback" tabindex="-1" role="status" aria-live="polite" aria-atomic="true">${c1Feedback(c,state.choice)}</section></div></div>`);
}
function currentCard(){return cardsFor(APP.cardKind)[APP.cardIndex||0]}
function cardRound(c){globalThis.AppNavigation?.restoreRound(c);if(APP.cardRound?.id!==c.id||APP.cardRound?.bankRevision!==RUNTIME.cardGames.source)APP.cardRound={id:c.id,bankRevision:RUNTIME.cardGames.source,attempted:false,predictionReady:false,revealed:false};return APP.cardRound}
$$('[data-cardgame]').forEach(b=>b.onclick=()=>prepareCards(b.dataset.cardgame));
function cardModeControl(){return globalThis.E1Release?`<label class="card-filter">Oefenen<select id="cardGuidedMode"><option value="free" ${APP.cardGuided?'':'selected'}>Vrij oefenen</option><option value="guided" ${APP.cardGuided?'selected':''}>Met begeleiding</option></select></label>`:'';}
function cardFamilyAvailable(id,level){const family=id==='grammar'?GrammarCatalog.familyId:id;return ContentUI.teacherEntries().some(e=>e.family.id===family&&e.rows.some(i=>DigiRoutes.classification(i).displayRoute===DigiRoutes.resolve(level)&&ContentRuntime.compatibility(i,'CARDS').compatible))}
function renderCardMenu(){
 const canResume=APP.last?.type==='card'&&(ReleasePolicy.cardAllowed(APP.last.data.kind)||ReleasePolicy.sessionAllowed(APP.contentSessionConfig));
 const available=DIGIBORD_CONTENT_CATALOG.families.filter(f=>['grammar','conversation','quick'].includes(f.id));
 const labels={mission:'Spreekmissies',story:'Verhalen vertellen'};
 $('#screen-cards').innerHTML=`<div class="card-menu-shell"><div class="category-head"><h1>Kaartspellen</h1><button class="smallbtn" id="cardMenuHome">${gameIcon('undo')}<span>Spelen</span></button></div>${canResume?`<button class="smallbtn card-menu-resume" id="cardMenuResume">${gameIcon('cards')}<span>Verder met je kaarten</span></button>`:''}<h2>Kies je kaarten</h2><nav class="card-menu-list" aria-label="Beschikbare kaartspellen">${available.map(f=>`<button class="card-menu-choice" data-card-family="${esc(f.id)}" ${cardFamilyAvailable(f.id,publicRoute())?'':'disabled'}>${gameIcon(f.id==='grammar'?'notebook':'bulb')}<span><strong>${esc(f.label)}</strong><small>${cardFamilyAvailable(f.id,publicRoute())?'Kies je les · '+esc(routeLabel(publicRoute())):'Niet beschikbaar op '+esc(routeLabel(publicRoute()))}</small></span><b aria-hidden="true">›</b></button>`).join('')}</nav><h2>Meer kaartspellen</h2><p class="practice-note">Deze kaartspellen openen direct. Bij Nederlands tussen de regels kies je eerst je les.</p>${cardModeControl()}<div class="card-menu-list">${CARD_GAMES.map(item=>`<button class="card-menu-choice" data-cardgame="${esc(item.id)}" ${cardCount(item.id)?'':'disabled'}>${gameIcon(item.icon)}<span><strong>${esc(labels[item.id]||item.title)}</strong><small>${item.id==='c1-between-lines'?(globalThis.E1Release?'A2 → B1 · B1 → B2':'B1 → B2 · B2 → C1'):esc(cardRouteLabel(item.id))} · ${item.id==='c1-between-lines'?'Kies eerst je les':'Direct starten'}</small></span><small class="card-menu-count">${esc(cardAvailability(item.id))}</small></button>`).join('')}</div></div>`;
 $$('#screen-cards [data-cardgame]').forEach(b=>b.onclick=()=>prepareCards(b.dataset.cardgame));
 $('#cardMenuHome').onclick=home;
 if($('#cardGuidedMode'))$('#cardGuidedMode').onchange=e=>{APP.cardGuided=e.target.value==='guided';save();renderCardMenu()};
 if(canResume)$('#cardMenuResume').onclick=()=>resumeLast(true);
 $$('#screen-cards [data-card-family]').forEach(b=>b.onclick=()=>{ContentUI.clearEditing();ContentUI.open({family:b.dataset.cardFamily==='grammar'?GrammarCatalog.familyId:b.dataset.cardFamily,engine:'CARDS',level:publicRoute(),keepLevel:true})});
}
function cardActivityHeader(kind){const item=CARD_GAMES.find(x=>x.id===kind);return `<div class="card-activity-heading"><h1>${esc(item.title)} <span>${cardsFor(kind).length} kaarten</span></h1><button class="smallbtn card-menu-open" id="cardMenuOpen" aria-label="Kaartspellen" title="Kaartspellen">${gameIcon('cards')}<span>Kaartspellen</span></button></div>`}
function cardMenuLevel(){const routes=APP.cardKind==='content-vert001'?contentVertSession()?.display_routes:null;return routes?.length===1?routes[0]:publicRoute()}
function cardTypeChoices(kind,dialog=false){
 const session=kind==='content-vert001'?contentVertSession():null,between=session?.topic==='tussen-de-regels';
 const family=between?'':['words',GrammarCatalog.familyId].includes(session?.content_family)?'grammar':session?.content_family;
 const level=cardMenuLevel(),labels={mission:'Spreekmissies',story:'Verhalen vertellen'};
 const families=DIGIBORD_CONTENT_CATALOG.families.filter(f=>['grammar','conversation','quick'].includes(f.id));
 return `<aside class="cardtypes card-menu-sidebar${dialog?' card-menu-dialog':''}">${dialog?'':'<h3>Kaartspellen</h3>'}<nav aria-label="Kies een kaartspel"><p class="card-menu-group">Leskaarten · ${esc(routeLabel(level))}</p>${session&&!between&&!families.some(f=>f.id===family)?'<button class="typebtn active" data-ctype="content-vert001" aria-pressed="true"><span>Jouw les<small>Deze les</small></span></button>':''}${families.map(f=>`<button class="typebtn ${family===f.id?'active':''}" data-card-family="${esc(f.id)}" aria-pressed="${family===f.id}" ${cardFamilyAvailable(f.id,level)?'':'disabled'}><span>${esc(f.id==='grammar'?'Grammatica en zinsbouw':f.label)}<small>${cardFamilyAvailable(f.id,level)?family===f.id?'Deze les':'Kies je les':'Niet op dit niveau'}</small></span></button>`).join('')}<p class="card-menu-group">Losse kaarten · ${esc(routeLabel(level))}</p>${CARD_GAMES.map(item=>{const selected=kind===item.id||between&&item.id==='c1-between-lines',count=cardCount(item.id,level);return `<button class="typebtn ${selected?'active':''}" data-ctype="${esc(item.id)}" aria-pressed="${selected}" ${globalThis.ReleasePolicy?.enabled&&!count?'disabled':''}><span>${esc(labels[item.id]||item.title)}<small>${count?`${count} ${count===1?'kaart':'kaarten'}`:'Niet op dit niveau'}</small></span></button>`}).join('')}</nav></aside>`;
}
function revealCurrentCardType(){
 const panel=$('#gameMount .card-menu-sidebar');if(!panel)return;
 if(!panel.checkVisibility()){delete panel.dataset.menuSize;return}
 const size=panel.clientWidth+':'+panel.clientHeight;if(panel.dataset.menuSize===size)return;panel.dataset.menuSize=size;
 const selected=panel.querySelector('[aria-pressed=true]');if(!selected)return;
 const item=selected.getBoundingClientRect(),area=panel.getBoundingClientRect(),top=item.top-area.top-(panel.querySelector('h3')?.offsetHeight||0)-16,bottom=item.bottom-area.bottom+12;
 if(top<0)panel.scrollTop+=top;else if(bottom>0)panel.scrollTop+=bottom;
}
function bindCardTypeChoices(kind,scope=$('#gameMount')){
 revealCurrentCardType();
 scope.querySelectorAll('[data-ctype],[data-card-family]').forEach(button=>button.onclick=async()=>{
  if(gameIsBusy())return;
  const next=button.dataset.ctype,level=cardMenuLevel();
  if(next===kind){$('#gameDialog').close();return}
  globalThis.AppNavigation?.captureCard();await window.LessonUI?.flush();save();$('#gameDialog').close();
  if(next){
   if(contentVertSession()&&next!=='c1-between-lines')ContentRuntime.clearSession();
   APP.level=DigiRoutes.routes.find(r=>r.id===level)?.executionLevel||level;
   return prepareCards(next);
  }
  ContentUI.clearEditing();ContentUI.open({family:button.dataset.cardFamily==='grammar'?GrammarCatalog.familyId:button.dataset.cardFamily,engine:'CARDS',level,keepLevel:true});
 });
 const menu=scope.querySelector('.card-menu-open');if(menu)menu.onclick=()=>{
  if(gameIsBusy())return;
  openGameDialog('Kaartspellen',cardTypeChoices(kind,true),()=>{bindCardTypeChoices(kind,$('#dialogBody'));$('#dialogBody [aria-pressed=true]:not(:disabled)')?.focus()});
 };
}

function playCardBack(title,family,icon,counter,color){return `<span class="play-card-back" style="--deck-color:${color}"><img class="card-brand" src="assets/brand/taalroute-white.svg" alt="Taalroute">${gameIcon(icon)}<strong>${esc(title)}</strong><span class="card-family">${esc(family)}</span><span class="deck-count">${esc(counter)}</span></span>`}
function cardDeck(kind,counter){const item=collectionItems().find(x=>x.type==='cards'&&x.id===kind);return `<div class="deckpanel"><button class="card-deck-button" id="cardDeck" aria-label="Volgende kaart trekken">${playCardBack(item.title,'Kaartspel',CARD_GAMES.find(x=>x.id===kind).icon,counter,item.color)}</button></div>`}
function rebusImage(c){return c.visualRebus?`<img class="rebus-image" src="${esc(c.visualRebus.src)}" alt="${esc(c.visualRebus.alt)}">`:''}
function cardAnswerProtected(c){return !!c.visualRebus||['spelling','verbs','puzzles','idioms'].includes(c.family)}
function cardHelpItems(c,attempted){
 if(c.visualRebus)return ['Benoem elk plaatje afzonderlijk. Pas daarna de letteraanwijzingen toe en lees van links naar rechts.'];
 if(!attempted&&cardAnswerProtected(c)){
  if(c.family==='verbs')return ['Zoek wie iets doet. Kijk of de zin over nu of vroeger gaat.'];
  if(c.family==='spelling'){
   const task=CardPresentation.standalone(c)?.steps.join(' ')||c.instruction;
   if(/verkleinwoord/.test(task))return ['Zeg het kleine woord hardop. Kijk daarna welke letters nodig zijn.'];
   if(/meervoud/.test(task))return ['Bedenk hoe je het woord schrijft als het om meer dan één gaat.'];
   if(/Kies|schrijfwijze/.test(task))return ['Kijk naar de verschillen tussen de keuzes. Let op letters, spaties en tekens.'];
   return ['Lees de woorden en zinnen rustig. Controleer de letters en de spaties.'];
  }
  return c.family==='puzzles'?['Lees de gegevens één voor één. Welke horen bij elkaar?']:['Kijk naar de situatie. Wat probeert de spreker duidelijk te maken?'];
 }
 return c.help.items;
}
function unlockCardHelp(c){
 unlockContextTool('cardExample');unlockContextTool('cardHelp');
 if(cardAnswerProtected(c))for(const id of ['cardGoals','cardPartner','cardSetInfo'])unlockContextTool(id);
 $('#cardSupport [data-support="help"] ul').innerHTML=cardHelpItems(c,true).map(t=>`<li>${esc(t)}</li>`).join('');
}
function cardTools(){const c=currentCard();if(APP.cardKind==='tongue')return `<div class="card-control-row">${tongueFilters()}<label class="card-filter">Tempo<select id="tongueTempo"><option value="rustig" ${APP.tongueTempo!=='normaal'?'selected':''}>Rustig</option><option value="normaal" ${APP.tongueTempo==='normaal'?'selected':''}>Normaal</option></select></label><button class="smallbtn" id="tongueRead" ${tongueRecording(c)?'':'disabled'}>Voorlezen</button></div>`;if(APP.cardKind==='c1-between-lines')return c1Filters();if(!c)return '';const state=cardRound(c),practice=!c.visualRebus&&c.model.showWhen==='before_during_after_attempt';return `<button class="smallbtn card-attempt" id="cardAttempt" aria-label="Poging gedaan" title="Bevestig dat de cursist zelf heeft geprobeerd" aria-describedby="cardAttemptHint" aria-pressed="${state.attempted}" ${c.prediction&&!state.predictionReady?'disabled':''}><span aria-hidden="true">✓</span> <span>Poging gedaan</span></button>`+contextTools('card',{
 Help:{controls:'cardSupport',disabled:!c.help.availableBeforeAttempt&&!state.attempted,tip:'Aanwijzingen bij deze kaart. '+(c.help.availableBeforeAttempt?'Je mag ze vóór je poging bekijken.':'Klik na je eigen poging op Poging gedaan.')},
 Example:{controls:'cardSupport',disabled:!state.attempted&&!practice,label:c.answerType==='hybrid'?'Oplossing':'Voorbeeld',tip:practice?'De docent mag deze oefentekst eerst voordoen.':'Geef eerst je eigen antwoord. Klik op Poging gedaan als je antwoord klaar is; daarna kun je het voorbeeld bekijken.'},
 Goals:{controls:'cardSupport',disabled:cardAnswerProtected(c)&&!state.attempted,tip:'Het doel van deze kaart en de verdeling van de rollen.'},
 Partner:{controls:'cardSupport',disabled:cardAnswerProtected(c)&&!state.attempted,count:c.participants.min,tip:`${c.participants.min} deelnemers. ${c.prediction?'Leg eerst ieder je eigen keuze op papier vast.':c.partnerMode==='guided_reveal'?'Bekijk wanneer de partnerreactie onthuld mag worden.':'Bekijk de opdracht voor je gesprekspartner.'}`},
 More:{id:'cardSetInfo',disabled:cardAnswerProtected(c)&&!state.attempted,tip:'Vervolgopdracht, succescriterium en informatie voor de docent.'}
})+`<p class="card-attempt-hint" id="cardAttemptHint" role="status">${state.attempted?'Je kunt nu het antwoord of voorbeeld bekijken.':c.prediction&&!state.predictionReady?'Kies eerst allebei een antwoord bij Rol partner.':practice?'Je mag het voorbeeld vooraf bekijken. Klik na het oefenen op Poging gedaan.':'Eerst proberen. Daarna: Poging gedaan.'}</p>`}
function renderCardTable(kind,counter,front){const item=collectionItems().find(x=>x.type==='cards'&&x.id===kind);$('#gameMount').innerHTML=`<div class="game-shell card-table-shell card-viewport${kind==='tongue'?' tongue-table':kind==='c1-between-lines'?' c1-table':''}"><div class="game-work card-work">${cardActivityHeader(kind)}<div class="cards-stage">${cardDeck(kind,counter)}<div class="game-card-motion"><article class="active-card">${front}<div class="card-controls">${cardTools()}</div></article><div class="game-card-back card-back-design" style="--deck-color:${item.color}" aria-hidden="true">${cardBack(item.title,'Kaartspel')}</div></div>${cardTypeChoices(kind)}</div></div>${gameBar(`<button class="primary card-next-primary" id="primaryGame">${cardFan()}<span>VOLGENDE KAART</span></button>${APP.cardKind==='c1-between-lines'?'':cardShuffleResetButton()}`)}</div>`;bindCards(kind)}
function bindCards(kind){
 goScreen('game');bindGameBar(nextCard);bindCardShuffleReset();prepareCardReading();const c=currentCard();
 bindCardTypeChoices(kind);
 $('#cardDeck').onclick=nextCard;
 if(kind==='c1-between-lines'){
  $('#c1ViewSet').onclick=()=>openCabinetSet('cards',kind);
  $('#c1Domain').onchange=e=>{rememberAction('domein kiezen');APP.c1Domain=e.target.value;APP.cardIndex=0;delete APP.cardRound;save();startCards(kind)};
  $('#c1Previous').onclick=()=>{if(cardBusy)return;rememberAction('vorige kaart');nextCard(-1)};
  $('#c1Review').onclick=()=>{const show=$('.c1-content').classList.toggle('review-question');$('#c1Review').textContent=show?'Bekijk uitleg':'Bekijk vraag'};
  const state=cardRound(c);
  $$('[data-c1-choice]').forEach(button=>button.onclick=()=>{
   if(state.choice||cardBusy)return;
   rememberAction('antwoord kiezen');state.choice=button.dataset.c1Choice;save();
   $$('[data-c1-choice]').forEach(b=>{b.disabled=true;b.setAttribute('aria-pressed',String(b===button))});
   $('#c1Feedback').innerHTML=c1Feedback(c,state.choice);$('#c1Review').hidden=false;$('#c1Feedback').focus({preventScroll:true});

  });
  return;
 }
 if(kind==='tongue'){
  $('#primaryGame').disabled=$('#cardDeck').disabled=!c;
  $('#tongueDifficulty').onchange=e=>{rememberAction('tongbrekerfilter kiezen');APP.tongueDifficulty=e.target.value;APP.cardIndex=0;delete APP.cardRound;save();startTongue()};
  const read=$('#tongueRead');read.disabled=!tongueRecording(c);
  read.onclick=()=>readTongue(c,read);
  $('#tongueTempo').onchange=e=>{stopTongueAudio();APP.tongueTempo=e.target.value;save();read.textContent='Voorlezen';read.disabled=!tongueRecording(c)};
  return;
 }
 const state=cardRound(c);
 $('#cardSetInfo').onclick=()=>openGameDialog('Meer bij deze kaart',`${cardAnswerProtected(c)?`<h3>Opdracht bij de oplossing</h3><p>${esc(c.instruction)}</p><p>${esc(c.situation)}</p><ul>${c.taskData.filter(t=>t!==c.situation).map(t=>`<li>${esc(t)}</li>`).join('')}</ul><h3>Hulp bij de opdracht</h3><ul>${c.help.items.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}<h3>Vervolg</h3><p>${esc(c.followUp.instruction)}</p><h3>Waar let je op?</h3><p>${esc(c.criterion)}</p><h3>Voor de docent</h3><p>${esc(c.teacherNote)}</p><details><summary>Voorlezen</summary><p>${esc(c.visualRebus?c.visualRebus.alt+' '+c.visualRebus.instruction:CardPresentation.readAloud(c))}</p><p>${esc(c.mediaRequirements.fallback)}</p></details><p>${c.participants.min} deelnemers · ${esc(routeLabel(c.route))} · ${esc(c.difficultyWithinRoute)}</p><button class="smallbtn" id="cardViewSet">Bekijk alle ${cardsFor(kind,true).length} kaarten</button>`,()=>{$('#cardViewSet').onclick=()=>{$('#gameDialog').close();openCabinetSet('cards',kind)}});
 for(const [id,section] of [['cardHelp','help'],['cardExample','example'],['cardGoals','goals'],['cardPartner','partner']])$('#'+id).onclick=()=>{const box=$('#cardSupport'),open=!(box.classList.contains('open')&&box.dataset.section===section);box.dataset.section=section;box.classList.toggle('open',open);for(const [name,key] of [['Help','help'],['Example','example'],['Goals','goals'],['Partner','partner']])$('#card'+name).setAttribute('aria-expanded',String(open&&section===key));if(open){const helpers=$('#'+id).closest('.card-teacher-tools');if(helpers&&matchMedia('(max-width:600px)').matches)closeTeacherTools(helpers);box.tabIndex=-1;box.focus({preventScroll:true});box.scrollIntoView({block:'nearest'})}};
 $('#cardSupport').onkeydown=e=>{if(e.key!=='Escape')return;e.stopPropagation();const button=$('.card-controls .context-tool button[aria-expanded=true]');$('#cardSupport').classList.remove('open');button?.setAttribute('aria-expanded','false');(button?.checkVisibility()?button:$('.card-teacher-toggle'))?.focus({preventScroll:true})};
 $('#cardAttempt').onclick=()=>{rememberAction('eigen poging afronden');state.attempted=true;save();unlockCardHelp(c);$('#cardAttempt').setAttribute('aria-pressed','true');$('#cardAttemptHint').textContent='Je kunt nu het antwoord of voorbeeld bekijken.'};
 if($('#predictionReady'))$('#predictionReady').onclick=()=>{rememberAction('voorspelling vastleggen');state.predictionReady=true;save();$('#predictionDiscussion').hidden=false;$('#predictionReady').textContent='Beiden hebben gekozen ✓';$('#predictionReady').setAttribute('aria-pressed','true');$('#cardAttempt').disabled=false;$('#cardAttemptHint').textContent='Bespreek jullie keuzes. Klik daarna op Poging gedaan om het voorbeeld te bekijken.'};
 if($('#cardReveal'))$('#cardReveal').onclick=()=>{rememberAction('reactie onthullen');state.revealed=true;save();$('#cardRevealed').hidden=false;$('#cardReveal').setAttribute('aria-expanded','true')};
 if($('#closedChoice'))$('#closedChoice').onsubmit=e=>{e.preventDefault();const selected=new FormData(e.currentTarget).get('choice');if(!selected)return;rememberAction('keuze controleren');state.choice=selected;state.attempted=true;save();$('#closedFeedback').textContent=lessonText((c.closedStep.acceptedOptionIds.includes(selected)?'Deze keuze past. ':'Bekijk de tijden nog eens. ')+c.closedStep.explanation);unlockCardHelp(c);$('#cardAttempt').setAttribute('aria-pressed','true');$('#cardAttemptHint').textContent='Je kunt nu het antwoord of voorbeeld bekijken.'};
 if(c.prediction){$('#cardSupport').dataset.section='partner';$('#cardSupport').classList.add('open');$('#cardPartner').setAttribute('aria-expanded','true')}
 else if(!c.visualRebus&&c.help.defaultVisible&&(c.help.availableBeforeAttempt||state.attempted)){$('#cardSupport').classList.add('open');$('#cardHelp').setAttribute('aria-expanded','true')}
 if(c.visualRebus)$('#cardRebus').onclick=()=>openGameDialog('Bekijk de rebus',`<div class="rebus-enlarged">${rebusImage(c)}</div>`);
 $('#cardDeck').onclick=nextCard;
}
function contentSituation(item){return item.context?`<section class="content-situation"><h3>De situatie</h3>${item.context.split('\n').map(t=>`<p>${esc(t)}</p>`).join('')}</section>`:''}
function contentPromptHtml(prompt){
 const text=lessonText(String(prompt||''));
 // Match instructions, not words in the situation or hidden example answer.
 const strong=words=>words.split(/(‘[^’]*’|\s+(?:en|of)\s+|\s*\/\s*)/).filter(Boolean).map(part=>!part.trim()||/^(?:\s+(?:en|of)\s+|\s*\/\s*)$/.test(part)?esc(part):`<strong>${esc(part)}</strong>`).join('');
 return (text.match(/(?:‘[^’]*’|[^.!?\n])+[.!?]?|[.!?\n]/g)||[]).map(sentence=>{
  const parts=sentence.match(/^(\s*)((?:‘[^’]*’|[^:])*?)(:([\s\S]*))?$/);
  const [,space,head,tail='',after='']=parts;
  const punctuation=head.match(/[.!?]$/)?.[0]||'',body=punctuation?head.slice(0,-1):head;
  let match,html,suffix='';
  if(/^(?:Gebruik|Kies)$/.test(body)&&tail){
   const words=after.match(/^(\s*)([\s\S]*?)([.!?]?)$/);
   html=esc(body+':'+words[1])+strong(words[2])+esc(words[3]);
  }else if((match=body.match(/^(Gebruik |Begin met |Reageer met |Antwoord met |Geef antwoord met |Zeg hetzelfde met |Vertel dit met |Herschrijf met |Maak (?:de zin volledig|hiervan een vraag|het verzoek beleefd|de conclusie minder zeker|de zin voorzichtiger) met )(.+)$/))&&!/^(?:jij|je|de informatie)\b/.test(match[2])){
   const chunks=match[2].split(/( en (?:gebruik|eindig met) | en noem [\s\S]*)/);
   suffix=tail?esc(after):'';
   html=esc(match[1])+chunks.map((chunk,i)=>{
    if(i%2)return esc(chunk);
    const form=chunk.match(/^((?:een|de juiste) vorm van )(.+)$/);
    return form?esc(form[1])+strong(form[2]):strong(chunk);
   }).join('')+esc(punctuation+(tail?':':''));
  }else if((match=body.match(/^(Vul )(?:(een vorm van |de juiste vorm van ))?(.+)( in)$/))){
   suffix=tail?esc(after):'';
   html=esc(match[1]+(match[2]||''))+strong(match[3])+esc(match[4]+punctuation+(tail?':':''));
  }else if((match=body.match(/^(Vervang )(.+)( door )(.+)$/))){
   suffix=tail?esc(after):'';
   html=esc(match[1])+strong(match[2])+esc(match[3])+strong(match[4])+esc(punctuation+(tail?':':''));
  }
  if(!html&&!tail&&(match=body.match(/^((?:Maak|Formuleer)(?: zelf)? (?:een|één) (?:korte )?zin met )(.+?)((?: plus| en) een tweede werkwoord)?$/))){html=esc(match[1])+strong(match[2])+esc(match[3]||'')+esc(punctuation);}
  if(html)return esc(space)+`<span class="content-required">${html}</span>${suffix}`;
  // In a question, keep the sentence together and only mark its named language form.
  const question=sentence.trimStart().match(/^(Welke hele zin (?:met |begint met ))(er|zullen|zouden|Er)([\s\S]*)$/);
  if(question)return esc(space+question[1])+strong(question[2])+esc(question[3]);
  if(!tail&&!body.startsWith('‘'))return sentence.split(/(‘[^’]+’)/).map(part=>part.startsWith('‘')?strong(part):esc(part)).join('');
  return esc(sentence);
 }).join('');
}
function contentExerciseHtml(parts){
 if(!parts?.stimulus)return '';
 const text=parts.target?esc(parts.stimulus.slice(0,parts.stimulus.lastIndexOf(parts.target)))+'<u>'+esc(parts.target)+'</u>'+esc(parts.stimulus.slice(parts.stimulus.lastIndexOf(parts.target)+parts.target.length)):esc(parts.stimulus);
 return `<section class="content-stimulus"><h3>${parts.words?'Woorden':'Lees dit'}</h3>${parts.words?`<div class="card-word-list">${parts.words.map(w=>`<span class="card-word-choice">${esc(w)}</span>`).join('')}</div>`:`<p>${text}</p>`}</section>`;
}
function contentTaskText(item,options){
 const help=globalThis.QuickLessonGuidance?.lesson(item)?.help||item.help;if(item.reasoning)return ReasoningTasks.render(item,options);
 const parts=globalThis.CardPresentation?.shared(item,ContentRuntime.displayPrompt(item)),prompt=parts?.instruction||ContentRuntime.displayPrompt(item),task=options?.card?cardActionSteps(prompt).map(t=>`<span class="card-action-line"><span>${contentPromptHtml(t)}</span></span>`).join(' '):contentPromptHtml(prompt);
 const instruction=`<section class="content-prompt"><h3>${options?.card?'Wat doe je?':'De opdracht'}</h3><h2${options?.card?' class="card-action-lines"':''}>${task}</h2></section>`;
 return `${instruction}${contentSituation(parts?{context:parts.situation}:item)}${contentExerciseHtml(parts)}${item.options?.length&&!options?.interactiveOptions?`<section class="content-options"><h3>${options?.card?'Zeg je keuze':'Kies uit'}</h3><ul>${item.options.map(option=>`<li>${esc(CardPresentation.learnerText(item,option))}</li>`).join('')}</ul></section>`:''}${help?`<details class="content-help"><summary>Hulp</summary><p>${esc(help)}</p></details>`:''}`;
}
function contentAnswerLabel(item){return !item.model_answer?'Bespreek samen':ContentRuntime.answerPolicy(item).modelIsExample?'Bekijk een mogelijk antwoord':'Bekijk het antwoord'}
function contentAnswerText(item,policy){const lesson=globalThis.QuickLessonGuidance?.lesson(item);return `${policy.modelAnswer?`<section><h3>${policy.modelIsExample?'Een mogelijk antwoord':'Antwoord'}</h3><p>${esc(CardPresentation.learnerText(item,policy.modelAnswer))}</p></section>`:''}<section><h3>Bespreek samen</h3><p>${esc(CardPresentation.learnerText(item,lesson?.discussion||item.explanation||item.learning_goal))}</p></section>${item.e1_canonical&&item.feedback_correct&&item.feedback_correct!==item.explanation?`<section><h3>Feedback</h3><p>${esc(CardPresentation.learnerText(item,item.feedback_correct))}</p></section>`:''}${item.e1_canonical&&item.feedback_incorrect&&item.feedback_incorrect!==item.feedback_correct?`<section><h3>Bij een ander antwoord</h3><p>${esc(CardPresentation.learnerText(item,item.feedback_incorrect))}</p></section>`:''}`}
let contentDiceBusy=false;
function contentSessionDice(){const session=contentVertSession();return session?ContentRuntime.enginePool('DICE',session):[]}
function startContentDice(){
 const session=contentVertSession();if(!session)return toast('Kies eerst de inhoud voor je les.');
 const list=contentSessionDice();if(!list.length)return toast('Deze les bevat geen dobbelopdrachten.');
 APP.contentDiceIndex=((APP.contentDiceIndex||0)%list.length+list.length)%list.length;
 const item=list[APP.contentDiceIndex],policy=ContentRuntime.project('DICE',item).answerPolicy,label=contentSessionLabel(session,item),counter=`${APP.contentDiceIndex+1} van ${list.length}`;
 setLast('activity',label,{kind:'content-dice',contentItemId:item.content_item_id});
 $('#gameMount').innerHTML=`<div class="game-shell card-table-shell content-engine-dice"><div class="game-work card-work"><div class="card-activity-heading"><h1>${esc(contentSessionLabel(session,item,false))}</h1></div><div class="content-dice-stage"><section class="content-dice-tray" aria-label="Dobbelsteen"><button id="contentDie" aria-label="${APP.contentDiceLastRoll?'Dobbelsteen '+APP.contentDiceLastRoll+'. ':''}Gooi de dobbelsteen">${softDie({value:APP.contentDiceLastRoll||1,front:false})}</button><p id="contentDiceRoll" role="status">${APP.contentDiceLastRoll?'Nieuwe opdracht.':'Gooi voor een opdracht.'}</p></section><article class="active-card"><div class="card-ribbon" style="--ribbon:#087ff5"><strong>Dobbelspel</strong><span class="card-counter">${counter}</span></div><div class="card-content content-reading" tabindex="0" role="region" aria-label="Opdracht en antwoord" data-content-item-id="${esc(item.content_item_id)}">${contentTaskText(item)}<button class="smallbtn content-reveal" id="contentDiceReveal" aria-expanded="false" aria-controls="contentDiceAnswer">${contentAnswerLabel(item)}</button><div id="contentDiceAnswer" class="content-answer" hidden>${contentAnswerText(item,policy)}</div></div></article></div></div>${gameBar('<button class="primary card-next-primary table-roll" id="primaryGame">GOOIEN</button>')}</div>`;
 goScreen('game');bindGameBar(rollContentDice);prepareCardReading();$('#contentDie').onclick=rollContentDice;SmoothDice.mount();$('#contentDiceReveal').onclick=()=>{const box=$('#contentDiceAnswer'),open=box.hidden;box.hidden=!open;$('#contentDiceReveal').setAttribute('aria-expanded',String(open));if(open)box.scrollIntoView({block:'nearest'})};
}
async function rollContentDice(){
 const list=contentSessionDice(),mount=$('#contentDie');if(contentDiceBusy||!list.length||!mount)return;
 rememberAction('dobbelsteen gooien');contentDiceBusy=true;$('#primaryGame').disabled=mount.disabled=true;updateUndo();
 try{
  const roll=1+Math.floor(Math.random()*6);mount.innerHTML=softDie({value:roll,front:false});SmoothDice.mount();playDiceSound();
  if(!settingsState().reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)await SmoothDice.roll(mount.querySelector('.smooth-die-host'),780);
  if(!mount.isConnected||!$('#screen-game').classList.contains('active'))return;
  const index=APP.contentDiceIndex||0;let next=(index+roll)%list.length;if(list.length>1&&next===index)next=(next+1)%list.length;
  APP.contentDiceLastRoll=roll;APP.contentDiceIndex=next;completeTurn();save();startContentDice();
 }finally{contentDiceBusy=false;if(mount.isConnected){mount.disabled=false;$('#primaryGame').disabled=false}updateUndo()}
}
function contentSessionCards(){const session=contentVertSession();return session?ContentRuntime.enginePool('CARDS',session):[]}
function startContentCards(){
 const session=contentVertSession();if(!session)return toast('Kies eerst de inhoud voor je les.');
 const list=contentSessionCards();if(!list.length)return toast('Deze contentsessie bevat geen kaarten.');
 APP.cardKind='content-vert001';const deck=selectShuffledCard('content-vert001',list);
 const item=list[APP.cardIndex],projection=ContentRuntime.project('CARDS',item),policy=projection.answerPolicy,counter=`${deck.cursor+1} van ${list.length}`,label=contentSessionLabel(session,item);
 setLast('card',label,{kind:'content-vert001',contentItemId:item.content_item_id});
 $('#gameMount').innerHTML=`<div class="game-shell card-table-shell card-viewport content-vert001-cards${item.reasoning?' reasoning-cards':''}"><div class="game-work card-work"><div class="card-activity-heading"><h1>${esc(contentSessionLabel(session,item,false))}</h1><button class="smallbtn card-menu-open" id="contentCardMenu">${gameIcon('cards')}<span>Kaartspellen</span></button></div><div class="cards-stage"><div class="deckpanel"><button class="card-deck-button" id="contentCardDeck" aria-label="Volgende kaart trekken"><span class="play-card-back" style="--deck-color:#176b9a"><img class="card-brand" src="assets/brand/taalroute-white.svg" alt="Taalroute">${gameIcon('cards')}<span class="card-family">Volgende kaart</span></span></button></div><div class="game-card-motion"><article class="active-card"><div class="card-ribbon" style="--ribbon:#176b9a"><strong>${esc(CardPresentation.heading(item))}</strong><span class="card-counter">${counter}</span></div><div class="card-content content-reading" data-content-item-id="${esc(item.content_item_id)}">${contentTaskText(item,{card:true})}${item.reasoning?'':`<button class="smallbtn content-reveal" id="contentCardReveal" aria-expanded="false" aria-controls="contentCardAnswer">${contentAnswerLabel(item)}</button><div id="contentCardAnswer" class="content-answer" hidden>${contentAnswerText(item,policy)}</div>`}</div></article><div class="game-card-back card-back-design" style="--deck-color:#176b9a" aria-hidden="true">${cardBack(contentSessionLabel(session,item,false),'Kaartspel')}</div></div>${cardTypeChoices('content-vert001')}</div></div>${gameBar(`<button class="primary card-next-primary" id="primaryGame">${cardFan()}<span>VOLGENDE KAART</span></button>${APP.cardKind==='c1-between-lines'?'':cardShuffleResetButton()}`)}</div>`;
 goScreen('game');bindCardShuffleReset();prepareCardReading();bindCardTypeChoices('content-vert001');bindGameBar(()=>nextCard(1));$('#contentCardDeck').onclick=()=>nextCard(1);if($('#contentCardReveal'))$('#contentCardReveal').onclick=()=>{const box=$('#contentCardAnswer'),open=box.hidden;box.hidden=!open;$('#contentCardReveal').setAttribute('aria-expanded',String(open));if(open)box.scrollIntoView({block:'nearest'})};
}
let cardBusy=false;
async function nextCard(direction=1){
 direction=direction===-1?-1:1;
 if(APP.cardKind==='content-vert001'&&!contentSessionCards().length)return;
 if(cardBusy)return;
 const previous=APP.cardShuffles?.[cardShuffleScope()];
 if(direction===-1&&(!previous||previous.cursor===0))return;
 if(direction===1&&previous&&previous.cursor===previous.history.length-1&&!previous.queue.length){globalThis.AppNavigation?.endCards();return;}
 const newCard=direction===1&&(!previous||previous.cursor===previous.history.length-1);
 globalThis.AppNavigation?.captureCard();if(newCard)rememberAction('volgende kaart');
 cardBusy=true;
 try{
  const kind=APP.cardKind;
  const list=kind==='content-vert001'?contentSessionCards():cardsFor(kind);
  if(!list.length)return;
  // The retired C1 archive retains its original browsing; public between-lines uses the prepared lesson engine.
  if(kind==='c1-between-lines')APP.cardIndex=(APP.cardIndex||0)+(direction===-1?-1:1);
  else selectShuffledCard(kind,list,direction===-1?'previous':'next');
  delete APP.cardRound;
  if(newCard)completeTurn();startCards(kind);save();
  const card=$('.game-card-motion'),shell=card.closest('.game-shell');
  shell.setAttribute('aria-busy','true');const controls=[...shell.querySelectorAll('button,select')].map(b=>[b,b.disabled]);controls.forEach(([b])=>b.disabled=true);updateUndo();
  // The next turn can be reloaded immediately after the controls unlock.
  // Wait for this lesson's checkpoint in parallel with the card animation.
  try{await Promise.all([animateCard(card,$('#contentCardDeck')||$('#cardDeck')).finished.catch(()=>{}),
   kind==='content-vert001'?window.LessonUI?.flush():undefined])}
  finally{if(shell.isConnected){controls.forEach(([b,disabled])=>b.disabled=disabled);shell.removeAttribute('aria-busy')}}
 }finally{cardBusy=false;updateUndo();queueMicrotask(()=>$(direction===-1?'#previousCard':'#primaryGame')?.focus({preventScroll:true}))}
}
async function prepareCards(kind){
 if(globalThis.ReleasePolicy?.enabled&&!cardCount(kind,publicRoute()))return toast('Niet beschikbaar op dit niveau. Kies een ander niveau.');
 if(APP.legacyCardPool){delete APP.legacyCardPool;APP.cardIndex=0;delete APP.cardRound}
 if(kind==='c1-between-lines')return ContentUI.openBetweenLines(APP.level);
 if(contentVertSession()){await window.LessonUI?.flush();ContentRuntime.clearSession()}
 if(APP.cardKind!==kind){APP.cardIndex=0;delete APP.cardRound}
 return startCards(kind);
}
// Card presentation stays separate from source records, answers and saved progress.
// These short instructions were reviewed against their original situation and partner script.
const CARD_READING_EDITS={
 'TR-FSM-P001-010-R3':{situation:['Je wilt zaterdag met een boormachine werken.','Je wilt die lenen bij het buurthuis.','Je kunt vrijdag tussen 15.00 en 17.00 uur langskomen.'],steps:['Vraag hoe je de boormachine kunt lenen.','Vraag wanneer je hem kunt ophalen en terugbrengen.','Vraag of je moet betalen.']},
 'TR-CONVERSATION-P001-011-R3':{steps:['Bedenk samen één verbetering.','Leg uit welk probleem je daarmee oplost.','Vraag wat lastig kan zijn aan jullie plan.']},
 'TR-VERBS-P001-011-R3':{title:'De trein is weg',steps:['Kies het woord dat past.','Vertel de ander waarom je wacht.']},
 'TR-SPELLING-P001-011-R3':{steps:['Kies hoe je het woord schrijft.','Leg uit wat voor formulier het is.']},
 'TR-PUZZLES-P001-011-R3':{title:'Zoek een woord',situation:[],steps:['Zoek een woord van drie letters dat je kunt laten rinkelen. De letters staan naast elkaar.','Wijs de eerste en de laatste letter aan. Zeg het woord.']},
 'TR-STORY-P001-014-R3':{steps:['Vertel hoe de groep weer bij elkaar komt.','Laat iedereen om de beurt iets toevoegen aan het verhaal.']},
 'TR-IDIOMS-P002-010-R3':{title:'Maak één woord',steps:['Zet de drie delen aan elkaar. Zeg het woord.','Bel de klantenservice. Spreek af wanneer zij jou kunnen bellen.']}
};
function cardActionSteps(text){
 if(globalThis.CardPresentation?.steps)return CardPresentation.steps(text);
 // Split only before a new explicit action. Keep quoted options, times and conditions together.
 return String(text||'').trim().split(/(?<=[.!?])\s+(?=(?:Vraag|Kies|Zeg|Vertel|Leg|Bespreek|Vergelijk|Maak|Noem|Wijs|Lees|Schrijf|Reageer|Controleer|Gebruik|Geef|Laat|Stel|Vat|Speel|Bekijk|Los|Herschrijf|Onderzoek|Voorspel|Zet|Benoem|Bedenk|Herhaal|Erken|Breng|Herstel|Regel|Verhelder|Beoordeel|Luister)\b)/u).filter(Boolean);
}
function cardStepsHtml(steps,followup=false){steps=steps.map(step=>CardPresentation.clearInstruction(step));return `<section class="card-actions${followup?' choice-followup':''}"><h3>${followup?'Daarna':'Wat doe je?'}</h3><ol class="card-instruction"${followup?' start="2"':''}>${steps.map(t=>`<li><span>${contentPromptHtml(t)}</span></li>`).join('')}</ol></section>`}
function cardRolesHtml(c,kind){
 if(!['mission','conversation'].includes(kind))return '';
 const leader=c.participants.roles[0]==='gespreksleider',other=lessonText(c.conversationPartner).replace(/; de docent kan deze rol overnemen\.$/,'');
 return `<dl class="card-roles"><div><dt>Jij</dt><dd>${leader?'Je leidt het gesprek.':'Je begint het gesprek.'}</dd></div><div><dt>${c.participants.max>2?'De anderen':'De ander'}</dt><dd>${esc(other)}</dd></div></dl>`;
}

function cardReadingParts(c,kind){
 let situation=c.situation,focus='',words=[];
 if(kind==='story'){
  const match=situation.match(/^Verhaalwoorden:\s*([^.]+)\.\s*/u);
  if(match){words=match[1].split(/\s*[,–]\s*/u);situation=situation.slice(match[0].length)}
 }else if(['verbs','spelling'].includes(kind)){
  const match=situation.match(/(?:Kies[^.!?:]*:|Vul[^.!?:]*:|(?:Op de kaart|Op een kaartje|In een bericht|Op een uitnodiging) staat:|De zin (?:is|luidt):)\s*/u);
  if(match){focus=situation.slice(match.index);situation=situation.slice(0,match.index).trim()}
 }
 if(kind==='puzzles'){
  const quote=c.taskData.find(t=>t.length>20&&situation.endsWith(t));
  if(quote){focus=quote;situation=situation.slice(0,-quote.length).replace(/(?:In een bericht staat|Op een kaartje staat|De zin is):\s*$/,'').trim()}
  const match=situation.match(/^(?:De letters staan achter elkaar: |Letters: )([^.!?]+)[.]\s*/u);
  if(match){focus=match[1];situation=situation.slice(match[0].length)}
 }
 if(kind==='idioms'&&situation.startsWith('Tekstrebus: ')){
  const match=situation.match(/^Tekstrebus: ([^.]+)\.\s*/u);
  if(match){focus=match[1];situation=situation.slice(match[0].length)}
 }
 if(!focus&&!words.length&&!['mission','conversation','story'].includes(kind)){
  const quote=situation.match(/^(.*?(?:staat|luidt|schrijft|zegt|leest):)\s*([\s\S]+)$/);
  if(quote){situation=quote[1];focus=quote[2];}
 }
 const sameText=t=>lessonText(t).toLowerCase().replace(/[‘’“”"']/g,'').replace(/\b([a-c]):/g,'$1').replace(/[.]$/,'').replace(/\s+/g,' ').trim();
 const extra=c.taskData.filter((t,i,all)=>!all.slice(0,i).some(x=>sameText(x)===sameText(t))&&!sameText(c.situation).includes(sameText(t))&&!c.situation.includes(t)&&t!==c.situation&&t!==situation&&!focus.includes(t)&&!(words.length&&t.replace(/\s+/g,' ').trim()===c.situation.slice(0,c.situation.indexOf('.')+1)));
 return {situation,focus,words,extra};
}
function cardWordPicture(word){
 const picture=story.icons.find(i=>i.label.toLowerCase()===word.toLowerCase());
 if(picture)return `<img src="${esc(picture.file)}" alt="" loading="lazy">`;
 const icons={
  gieter:'<path d="M6 10h10v9H6zM16 11h2a3 3 0 0 1 0 6h-2M6 13 2 8M2 8l4-2M4 7l3 4M8 10V6h5v4"/>',
  sjaal:'<path d="M6 3h12v5H6zM8 8v13h5V8M15 8v9h4V8M8 18h5M15 14h4"/>',
  lift:'<rect x="4" y="7" width="16" height="14" rx="1"/><path d="M12 7v14M6 4l2-2 2 2M14 2l2 2 2-2"/>',
  café:'<path d="M4 9h13v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM17 10h2a3 3 0 0 1 0 6h-2M7 3v3M11 2v4M15 3v3"/>',
  buurthuis:'<path d="m3 10 9-7 9 7v11H3zM9 21v-7h6v7M6 10h2M16 10h2"/>',
  buurttuin:'<path d="M12 21v-9M12 15C4 15 3 10 3 6c6 0 9 3 9 9ZM12 11c0-6 4-9 9-9 0 6-3 9-9 9ZM4 21h16"/>',
  stoep:'<path d="M2 7h20M2 15h20M2 22h20M8 7v8M16 7v8M5 15v7M13 15v7M21 15v7"/>'
 };
 const path=icons[word];
 return path?`<svg class="game-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`:word==='slot'?gameIcon('lock'):word==='sleutelbos'?`<img src="assets/storydice/basis/31-sleutel.png" alt="" loading="lazy">`:gameIcon('people');
}
function cardReadingHtml(c,kind){
 const presentation=globalThis.CardPresentation?.standalone(c);
 if(presentation){
  const {steps}=presentation;
  const material=presentation.stimuli.length?`<section class="content-stimulus"><h3>Lees dit</h3><div class="card-word-list">${presentation.stimuli.map(t=>`<p class="card-word-choice">${presentation.target?esc(t).replace(presentation.target,'<u>'+esc(presentation.target)+'</u>'):esc(t)}</p>`).join('')}</div></section>` :'';
  const context=presentation.situation?`<section class="card-situation"><div><h3>De situatie</h3><p>${esc(presentation.situation)}</p></div></section>` :'';
  if(/^Verbeter\b/.test(steps[0])&&material)return `<div class="card-reading-main">${cardStepsHtml(steps.slice(0,1))}${material}${steps.length>1?cardStepsHtml(steps.slice(1),true):''}${context}${cardRolesHtml(c,kind)}</div>`;
  return `<div class="card-reading-main">${cardStepsHtml(steps)}${cardRolesHtml(c,kind)}${context}${material}</div>`;
 }
 const {situation,focus,words,extra}=cardReadingParts(c,kind);
 // Slash choices remain an oral task, not new answer buttons or an automatic score.
 let exercise=contentPromptHtml(focus);
 if(kind==='verbs'){
  const pair=focus.match(/^(.*?)([\p{L}’'-]+) \/ ([\p{L}’'-]+)(.*)$/u);
  if(pair)exercise=`${esc(pair[1])}<span class="card-word-choice">${esc(pair[2])}</span> / <span class="card-word-choice">${esc(pair[3])}</span>${esc(pair[4])}`;
 }
 if(kind==='spelling'&&focus.includes(' / ')){
  const at=focus.indexOf(':')+1;
  exercise=esc(focus.slice(0,at))+' '+focus.slice(at).trim().split(' / ').map(t=>`<span class="card-word-choice">${esc(t)}</span>`).join(' / ');
 }
 const parts=situation?[situation]:[];
 const edit=c.e1_canonical?null:CARD_READING_EDITS[c.id],lines=edit?.situation||[...parts,...extra];
 const situationHtml=lines.length?`<section class="card-situation"><div><h3>${c.practiceText?'Oefentekst':!focus&&kind==='puzzles'?'Lees dit':'De situatie'}</h3>${lines.length===1?`<p>${contentPromptHtml(lines[0])}</p>`:`<ul>${lines.map(t=>`<li>${contentPromptHtml(t)}</li>`).join('')}</ul>`}</div></section>`:'';
 const focusHtml=focus?`<section class="content-stimulus"><h3>Lees dit</h3><p class="card-focus">${exercise}</p></section>`:'';
 return `<div class="card-reading-main">${cardStepsHtml(edit?.steps||cardActionSteps(c.instruction))}${cardRolesHtml(c,kind)}${words.length?`<div class="card-story-words" aria-label="Verhaalwoorden">${words.map(w=>`<div>${cardWordPicture(w)}<strong>${esc(w)}</strong></div>`).join('')}</div>`:''}${situationHtml}${focusHtml}</div>`;
}
function startCards(kind){
 if(globalThis.ReleasePolicy?.enabled&&kind!=='content-vert001'&&!ReleasePolicy.cardAllowed(kind))return kind==='c1-between-lines'?ContentUI.openBetweenLines():toast(ReleasePolicy.message);
 if(globalThis.ReleasePolicy?.enabled&&kind!=='content-vert001')ContentRuntime.clearSession();
 stopTongueAudio();
 if(kind==='content-vert001')return startContentCards();
 if(kind==='tongue')return startTongue();
 if(kind==='c1-between-lines')return startC1();
 const family=CARD_GAMES.find(x=>x.id===kind);if(!family)return toast('Dit kaartspel is niet beschikbaar.');
 const list=cardsFor(kind);if(APP.routeCardMigration!==1.1&&APP.cardRound?.id){const i=list.findIndex(c=>c.id===APP.cardRound.id);if(i>=0)APP.cardIndex=i;APP.routeCardMigration=1.1}if(!list.length)return toast('Deze route bevat geen kaarten.');APP.cardKind=kind;APP.cardIndex=((APP.cardIndex||0)%list.length+list.length)%list.length;
 const deck=selectShuffledCard(kind,list),c=list[APP.cardIndex],state=cardRound(c),sm=shapeMeta(c.primaryShape),counter=`${deck.cursor+1} van ${list.length}`;
 setLast('card',`${family.title} · ${c.route}`,{kind});
 const rebus=c.visualRebus,extra=rebus?rebus.context:c.taskData.filter(t=>t!==c.situation);
 const media=c.mediaRequirements.items.map(m=>`<table class="card-input-table"><caption>${esc(m.title)}</caption><thead><tr>${m.headers.map(t=>`<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>${m.rows.map(row=>`<tr>${row.map(t=>`<td>${esc(t)}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('');
 const delayed=c.partnerMode==='guided_reveal',reveal=c.reveal||(delayed?{label:'Toon de partnerreactie',text:c.partnerPrompt,after:c.partnerDelivery.revealAt}:null);
 const partner=c.prediction?`<div class="card-step"><strong>Eerst ieder een eigen keuze</strong><p>${esc(c.prediction.instruction)}</p><button class="smallbtn" id="predictionReady" aria-pressed="${state.predictionReady}">${state.predictionReady?'Beiden hebben gekozen ✓':'Beiden hebben hun keuze vastgelegd'}</button><div id="predictionDiscussion" ${state.predictionReady?'':'hidden'}><p>${esc(c.partnerPrompt)}</p></div></div>`:!delayed?`<div class="card-step"><strong>Wat doet de ander?</strong><p>${esc(c.partnerPrompt)}</p></div>`:'';
 const revealHtml=reveal?`<div class="card-step"><p>Onthullen: ${esc(c.reveal?'na '+reveal.after:reveal.after)}. De onthulling is zichtbaar voor iedereen.</p><button class="smallbtn" id="cardReveal" aria-expanded="${state.revealed}" aria-controls="cardRevealed">${esc(reveal.label)}</button><p id="cardRevealed" ${state.revealed?'':'hidden'}>${esc(reveal.text)}</p></div>`:'';
 const closed=c.closedStep.enabled?`<form id="closedChoice" class="card-step"><fieldset><legend>${esc(c.closedStep.prompt)}</legend>${c.closedStep.options.map(o=>`<label><input type="radio" name="choice" value="${esc(o.id)}" required ${state.choice===o.id?'checked':''}> ${esc(o.label)}</label>`).join('')}<button class="smallbtn" type="submit">Controleer deze keuze</button></fieldset><p id="closedFeedback" role="status">${state.choice?esc(c.closedStep.explanation):''}</p></form>`:'';
 renderCardTable(kind,counter,`<div class="card-ribbon" style="--ribbon:${sm.color}"><span class="card-shape" aria-hidden="true">${esc(sm.symbol)}</span><strong>${esc(/^Verbeter\b/.test(globalThis.CardPresentation?.standalone(c)?.steps[0]||'')?'Verbeter':sm.task)}</strong><span class="card-counter">${esc(routeLabel(c.route))} · ${counter}</span></div><div class="card-content card-readable" data-card-id="${esc(c.id)}"><h2 style="color:${sm.color}">${esc(rebus?rebus.title:(globalThis.CardPresentation?.standalone(c)?.title||(c.e1_canonical?c.title:(CARD_READING_EDITS[c.id]?.title||c.title))))}</h2>${rebus?`<button class="rebus-preview" id="cardRebus" aria-label="Vergroot de rebus">${rebusImage(c)}<span>Vergroot de rebus</span></button>`:''}${rebus?`${cardStepsHtml(['Los de rebus op.'])}<div class="card-situation"><div><strong>Kijk en puzzel</strong><p>${esc('Benoem de plaatjes. Voer de letteraanwijzingen uit. Lees van links naar rechts.')}</p>${extra.length?`<ul>${extra.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}</div></div>`:cardReadingHtml(c,kind)}${media}${closed}<div class="supportbox" id="cardSupport" data-section="help" aria-live="polite"><div data-support="goals"><strong>Doel en rollen</strong><p>${esc(c.goal)}</p><p>Met: ${esc(c.conversationPartner)}</p><p>${c.participants.min} deelnemers: ${c.participants.roles.map(esc).join(', ')}</p></div><div data-support="partner">${partner}${revealHtml}</div><div data-support="help"><strong>Hulp</strong><ul>${cardHelpItems(c,state.attempted).map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${c.practiceText?'<p>De docent mag eerst voordoen. Verstaanbaarheid gaat voor snelheid.</p>':''}</div><div data-support="example"><strong>${c.answerType==='hybrid'?'Oplossing en uitleg':'Mogelijk voorbeeld'}</strong>${rebus?`<p>${esc(rebus.explanation)}</p>`:''}<p>${esc(c.model.text)}</p><p class="card-feedback-note">${esc(c.criterion)}</p></div></div></div>`);
}

/* Woorden en zinnen */
renderWordGoals();
$$('[data-wordgame]').forEach(b=>b.onclick=()=>startWords(b.dataset.wordgame));
/* Lessen */
$('[data-start-work]').onclick=()=>{if(!tw)return toast('Taalworp wordt geladen.');startTaalworp('SET_A2_WERK')};

/* The cards cabinet uses real set data and CSS covers, not a flattened mockup. */
function collectionItems(){
 const cardItems=CARD_GAMES.map(({id,title,description,color,pilot})=>({id,type:'cards',title,description,symbol:'◌',color,meta:cardsFor(id,true).length+(id==='c1-between-lines'?' kaarten · B1/B2 · 5 onderdelen':id==='tongue'?' tongbrekers · A0 → C1':' kaarten · vijf taalroutes')}));
 const images=story.collections.filter(s=>s.status==='ready').map(({id,label,count})=>({id,type:'story',title:label,description:`Kies ${storyCounts(id).join(', ').replace(/, ([^,]*)$/, ' of $1')} beeldstenen voor je verhaal.`,symbol:'✦',color:'#237e85',meta:count+' beelden',image:storyIcons(id)[0]?.file}));
 const verbs=Object.values(tw.sets.sets).filter(x=>x.availabilityStatus==='ready').map((x,i)=>({id:x.id,type:'verbs',title:x.label,description:x.description,symbol:['✦','Aa','↗','◌'][i%4],color:'#187bbb',meta:x.recordIds.length+' kaarten · '+x.level}));
 return [...cardItems,...images,...verbs,...(window.DIGIBORD_DATA.cardCatalog||[])];
}
function cabinetSetInfo(type,id){
 const item=collectionItems().find(x=>x.type===type&&x.id===id);if(!item)return null;
 if(type==='verbs'){const set=tw.sets.sets[id],records=set.recordIds.map(key=>tw.manifest.verbs[key]).filter(Boolean);return {...item,records,activity:'Taalworp',format:'Werkwoorden op tekstkaarten',how:'Een kaart geeft het werkwoord. De gekleurde dobbelstenen bepalen wie, tijd en zinsvorm. Samen maak je een passende zin.',samples:Array.from({length:Math.min(6,records.length)},(_,i)=>records[Math.floor(i*(records.length-1)/5)].lemma)}}
 if(type==='story'){const records=storyIcons(id);return {...item,records,activity:'Verhaalworp',format:'Afbeeldingen op beeldstenen',how:'Gooi de beeldstenen en vertel een verhaal met de actieve beelden. Je kunt stenen uitzetten of vasthouden.',samples:records.slice(0,6)}}

 const records=cardsFor(id,true);if(id==='c1-between-lines'){const reviewed=ContentRuntime.items().filter(i=>i.topic==='tussen-de-regels').map(i=>({id:i.content_item_id,level:i.cefr_level,expression:i.title,question:i.prompt}));return {...item,records:reviewed,activity:item.title,format:globalThis.E1Release?'A2 → B1 · B1 → B2':'B1 → B2 · B2 → C1',how:'Kies een niveau en een spel. Bespreek de betekenis en bekijk daarna de uitleg.',samples:reviewed};}if(id==='tongue')return {...item,description:records.length+' tongbrekers',records,activity:item.title,format:'Tongbrekers',how:'',samples:records};return {...item,records,activity:item.title,format:'Tekstkaarten met hulp en een voorbeeldantwoord',how:id==='mission'?'Je krijgt een praktische taalopdracht. Speel de situatie met een ander en bekijk zo nodig het voorbeeld.':'Gebruik de vraag of opdracht om een gesprek te beginnen. Vertel, vraag door en laat anderen reageren.',samples:records.slice(0,3)};
}
function openCabinetSet(type,id){
 if(globalThis.ReleasePolicy?.enabled&&!(type==='cards'&&(ReleasePolicy.cardAllowed(id)||id==='c1-between-lines')))return toast(ReleasePolicy.message);
 if(type==='source'){
  const item=collectionItems().find(x=>x.type===type&&x.id===id);if(!item)return;
  openGameDialog(item.title,`<p><b>${esc(item.meta)}</b></p><p>${esc(item.description)}</p>${item.samples.length?`<h3>In deze bron</h3><ul>${item.samples.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`:''}<p>${item.cardGameId?'Deze kaarten kun je spelen via de kaartenkast.':'Dit materiaal staat op Google Drive en is nog niet aangesloten als speelbare set.'}</p><a class="primary" href="${item.url}" target="_blank" rel="noopener">Bekijk bron op Google Drive ↗</a>`);return;
 }

 const info=cabinetSetInfo(type,id);if(!info?.records.length)return toast('Deze set bevat op dit niveau nog geen kaarten.');
 goScreen('collection',type==='cards'?id:null);const section=$('#screen-collection');
 const pictures=type==='story';
 const preview=type==='verbs'?`<div class="detail-words">${info.samples.map(w=>`<span>${esc(w)}</span>`).join('')}</div><details class="set-all-records"><summary>Bekijk alle ${info.records.length} werkwoorden</summary><div class="detail-words">${info.records.map(v=>`<span>${esc(v.lemma)}</span>`).join('')}</div></details>`:pictures?`<div class="detail-pictures">${info.samples.map(x=>`<figure><img src="${x.file}" alt="${esc(x.label)}"><figcaption>${esc(x.label)}</figcaption></figure>`).join('')}</div>`:`<div class="detail-text-cards">${info.records.map(c=>{const reading=CardPresentation.standalone(c);return `<article><small>${esc(c.level||c.entryLevel||c.route)}</small><h3>${esc(c.expression||c.text||c.visualRebus?.title||reading?.title||c.title)}</h3>${rebusImage(c)}${reading?`<p><strong>Lees dit</strong><br>${esc([reading.situation,...reading.stimuli].filter(Boolean).join(' '))}</p><strong>Wat doe je?</strong><ol>${reading.steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol>`:`<p>${esc(c.text?'':c.question||c.visualRebus?.instruction||c.instruction)}</p>`}</article>`}).join('')}</div>`;
 section.innerHTML=`<button class="smallbtn" id="backToCabinet">← Terug naar de kaartenkast</button><div class="set-detail"><aside class="set-detail-cover">${cabinetCover(info)}<span>${esc(info.meta)}</span></aside><div class="set-detail-main"><span class="eyebrow">${esc(info.format)}</span><h1 tabindex="-1" id="setDetailTitle">${esc(info.title)}</h1><p class="set-detail-description">${esc(info.description)}</p><p>${esc(info.how)}</p><div class="set-start-row"><button class="primary" id="startCabinetActivity">Start ${esc(info.activity)}</button>${type==='story'?`<label>Aantal stenen <select id="setStoryCount">${storyCounts(id).map(n=>`<option value="${n}">${n} stenen</option>`).join('')}</select></label>`:''}<span>${type==='cards'?(id==='c1-between-lines'?(globalThis.E1Release?'A2 → B1 · B1 → B2':'B1 → B2 · B2 → C1'):id==='tongue'?'A0 → C1':'Vijf taalroutes'):'Niveau: '+esc(APP.level)}</span></div><div class="set-preview"><h2>Dit zit in deze set</h2>${preview}</div></div></div>`;
 $('#backToCabinet').onclick=()=>goScreen(globalThis.ReleasePolicy?.enabled?'cards':'collection');$('#startCabinetActivity').onclick=()=>startCabinetActivity(info,Number($('#setStoryCount')?.value||3));section.scrollTop=0;$('#setDetailTitle').focus();
}
window.CONTENT_VERT001={
 start(options={}){if(!window.ContentRuntime)throw new Error('ContentRuntime ontbreekt.');const session=ContentRuntime.activateSession(options);APP.contentSessionConfig=JSON.parse(JSON.stringify(session));APP.contentVert001Used={};save();return session},
 restore(){if(!APP.contentSessionConfig)return null;const session=ContentRuntime.restoreSession(APP.contentSessionConfig);APP.contentVert001Used??={};return session},
 stop(){if(APP.contentBoardBaseline){for(const [board,state] of Object.entries(APP.contentBoardBaseline))APP.boardStates[board]=state;delete APP.contentBoardBaseline;}ContentRuntime?.clearSession?.();delete window.contentRestoreError;delete APP.contentSessionConfig;delete APP.contentVert001Used;save()},
 session(){return ContentRuntime?.activeSession?.()||null},
 board(id='rotterdam'){if(!this.session())this.start();startBoard(id)},
 wheel(){if(!this.session())this.start();if(!window.DigiActivities)return toast('Draaiwiel is nog niet geladen.');window.DigiActivities.start('draaiwiel')},
 cards(){if(!this.session())this.start();APP.cardIndex=0;startCards('content-vert001')},
 dice(){if(!this.session())this.start();APP.contentDiceIndex=0;APP.contentDiceLastRoll=0;startContentDice()},
 quiz(){if(!this.session())this.start();if(!window.DigiActivities)return toast('Categorieënquiz is nog niet geladen.');window.DigiActivities.start('categorieenquiz')},
 sequence(){if(!this.session())this.start();if(!window.DigiActivities)return toast('Rangschikken is nog niet geladen.');window.DigiActivities.start('rangschikken')}
};
function startCabinetActivity(info,count=3){
 if(globalThis.ReleasePolicy?.enabled&&!(info.type==='cards'&&(ReleasePolicy.cardAllowed(info.id)||info.id==='c1-between-lines')))return toast(ReleasePolicy.message);
 if(info.type==='verbs'){twDiceState={};APP.verbLocked=false;APP.taalworpSet=null;startTaalworp(info.id)}
 else if(info.type==='story'){APP.storyRoll=[];APP.storyLocks={};APP.storyEnabled={};APP.storyCount=[3,6,9].includes(count)?count:3;startStory(info.id)}
 else{APP.cardIndex=0;delete APP.storyCardIds;prepareCards(info.id)}
}
function cardEffect(){const effect=settingsState().cardAnimation;return ['draw','slide','turn'].includes(effect)?effect:'draw'}
function cabinetMotion(effect,dx=-3,dy=3){
 if(effect==='slide')return {duration:650,origin:'center',frames:[{transform:`translate(${dx}px,${dy}px) rotate(-4deg)`,opacity:0},{transform:'translate(18px,-5px) rotate(4deg)',opacity:1,offset:.7},{transform:'none',opacity:1}]};
 if(effect==='turn')return {duration:800,origin:'left center',frames:[{transform:'rotateY(-180deg)'},{transform:'rotateY(12deg)',offset:.85},{transform:'none'}]};
 return {duration:950,origin:'center',frames:[{transform:`translate(${dx}px,${dy}px) rotateY(-180deg) rotate(-3deg)`},{transform:`translate(${dx*.82}px,${dy-28}px) rotateY(-160deg) rotate(-9deg)`,offset:.25},{transform:`translate(${dx*.3+22}px,${dy*.3-18}px) rotateY(-65deg) rotate(6deg)`,offset:.65},{transform:'translate(3px,2px) rotate(2deg)',offset:.9},{transform:'none'}]};
}
function animateCard(card,deck,preview=false){
 if(settingsState().reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches)return {finished:Promise.resolve()};
 const to=card.getBoundingClientRect(),from=deck?.getBoundingClientRect();
 const dx=preview?-3:from?.width?from.left+from.width/2-to.left-to.width/2:-Math.min(to.width*.35,100),dy=preview?3:from?.width?from.top+(from.height||0)/2-to.top-(to.height||0)/2:8;
 const effect=cardEffect(),motion=cabinetMotion(effect,dx,dy);
 if(!preview&&from?.width&&effect!=='turn'){const scale=Math.min(1,from.width/to.width);motion.frames[0].transform+=` scale(${scale})`;motion.frames[1].transform+=` scale(${(1+scale)/2})`;if(effect==='draw')motion.frames[2].transform+=' scale(.85)'}
 card.style.transformOrigin=motion.origin;
 const animation=card.animate(motion.frames,{duration:motion.duration,easing:'cubic-bezier(.25,.6,.3,1)'});
 card.classList.add('card-animating');
 for(const event of ['finish','cancel'])animation.addEventListener(event,()=>card.classList.remove('card-animating'),{once:true});
 return animation;
}
function playCabinetEffect(deck,info){
 if(!deck)return;deck.previewAnimation?.cancel?.();deck.querySelector('.cabinet-reveal')?.remove();
 const sample=info?.samples?.[0],pictures=info?.type==='story';
 const content=pictures?`<img src="${sample.file}" alt="${esc(sample.label)}"><strong>${esc(sample.label)}</strong>`:info?.type==='verbs'?`<small>WERKWOORDKAART</small><strong>${esc(sample||'werken')}</strong><span>Maak een passende zin.</span>`:sample?.visualRebus?rebusImage(sample):`<small>OPDRACHT</small><strong>${esc(sample?.expression||sample?.title||'Naam')}</strong><span>${esc((sample?.question||sample?.instruction||'Hoe heet jij?').slice(0,90))}${sample?.instruction?.length>90?'…':''}</span>`;
 const reveal=document.createElement('span');reveal.className='cabinet-reveal';reveal.setAttribute('aria-hidden','true');reveal.innerHTML=`<span class="preview-front">${content}</span><span class="preview-back">${cardBack(info?.title||'Kaarten')}</span>`;deck.appendChild(reveal);
 deck.previewAnimation=animateCard(reveal,deck,true);
}
function cabinetCover(item){return `<span class="cabinet-deck" style="--deck-color:${item.color}" aria-hidden="true"><span class="cabinet-cover">${cardBack(item.title,{cards:'Kaartspel',story:'Beeldset',verbs:'Taalworp',source:item.status}[item.type])}</span></span>`}
function openCabinet(type='all'){cabinetType=type;cabinetQuery='';goScreen('collection')}

let cabinetType='all',cabinetQuery='';
function renderCollection(){
 const items=collectionItems(),section=$('#screen-collection');
 section.innerHTML=`<div class="cabinet-heading"><div><span class="eyebrow">SPELEN / KAARTENKAST</span><h1>Kaartspellen</h1><p>Alle kaartensets op één plek. Kies een spel of bekijk het materiaal op Drive.</p></div><button class="smallbtn" id="cabinetBackToPlay">← Spel kiezen</button></div>
 <p class="cabinet-motion-note">Klik op een stapel om een kaart af te pakken. De kaartbeweging kies je bij <button class="smallbtn" id="cabinetMotionSettings">Instellingen</button>.</p><div class="cabinet-filters" role="group" aria-label="Soort materiaal"><button class="cabinet-filter active" data-cabinet="all" aria-pressed="true">Alles <b>${items.length}</b></button><button class="cabinet-filter" data-cabinet="cards" aria-pressed="false">Kaartspellen <b>${items.filter(x=>x.type==='cards').length}</b></button><button class="cabinet-filter" data-cabinet="verbs" aria-pressed="false">Werkwoordkaarten <b>23</b></button><button class="cabinet-filter" data-cabinet="story" aria-pressed="false">Beeldsets <b>${items.filter(x=>x.type==='story').length}</b></button><button class="cabinet-filter" data-cabinet="source" aria-pressed="false">Op Drive <b>${items.filter(x=>x.type==='source').length}</b></button><label class="cabinet-search"><span class="sr-only">Zoek een set</span><input id="cabinetSearch" type="search" placeholder="Zoek een set…"></label></div>
 <div class="cabinet-note"><span id="cabinetCount" aria-live="polite"></span><span>Niveau voor opdrachten: <b>${esc(routeLabel())}</b> · kies bovenaan</span></div><div class="cabinet-grid" id="cabinetGrid"></div>`;
 let type=cabinetType;$('#cabinetSearch').value=cabinetQuery;function filter(){const query=$('#cabinetSearch').value.toLocaleLowerCase('nl'),shown=items.filter(x=>(type==='all'||x.type===type)&&(x.title+' '+x.description).toLocaleLowerCase('nl').includes(query));$('#cabinetCount').textContent=shown.length+' items · '+shown.filter(x=>x.type!=='source').length+' speelbaar';$('#cabinetGrid').innerHTML=shown.length?shown.map(x=>`<article class="cabinet-item"><button class="cabinet-cover-trigger" data-preview-id="${x.id}" data-preview-type="${x.type}" aria-label="${x.type==='source'?'Bekijk bron voor':'Speel kaartbeweging af voor'} ${esc(x.title)}">${cabinetCover(x)}</button><span class="cabinet-copy"><small>${{cards:'SPEELBAAR · KAARTSPEL',story:'SPEELBAAR · BEELDSET',verbs:'SPEELBAAR · TAALWORP',source:'OP DRIVE'}[x.type]}</small><strong>${esc(x.title)}</strong><span>${esc(x.meta)}</span><span class="cabinet-description">${esc(x.description)}</span></span><button class="cabinet-open" data-cabinet-id="${x.id}" data-cabinet-type="${x.type}">${x.type==='source'?'Bekijk bron':'Bekijk inhoud'} <b aria-hidden="true">↗</b></button></article>`).join(''):'<p class="cabinet-empty">Geen set gevonden. Probeer een andere naam of kies Alle sets.</p>';
 section.querySelectorAll('[data-preview-id]').forEach(b=>b.onclick=()=>b.dataset.previewType==='source'?openCabinetSet('source',b.dataset.previewId):playCabinetEffect(b.querySelector('.cabinet-deck'),cabinetSetInfo(b.dataset.previewType,b.dataset.previewId)));
 section.querySelectorAll('[data-cabinet-id]').forEach(b=>b.onclick=()=>openCabinetSet(b.dataset.cabinetType,b.dataset.cabinetId));}
 $('#cabinetMotionSettings').onclick=openSettings;$('#cabinetBackToPlay').onclick=home;
 section.querySelectorAll('[data-cabinet]').forEach(b=>b.onclick=()=>{type=b.dataset.cabinet;cabinetType=type;section.querySelectorAll('[data-cabinet]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});filter()});$('#cabinetSearch').oninput=()=>{cabinetQuery=$('#cabinetSearch').value;filter()};section.querySelectorAll('[data-cabinet]').forEach(x=>{x.classList.toggle('active',x.dataset.cabinet===type);x.setAttribute('aria-pressed',String(x.dataset.cabinet===type))});filter();
}
/* Shared classroom controls */
const LEVELS=['Alpha A','Alpha B','Alpha C','A0','A1','A1+','A2','B1','B2','C1','C2'];
function selectedTaskRoute(){const level=DigiRoutes.executionLevel(APP.level)||'';return taskBank.routes[level.startsWith('Alpha')||level==='A0'?0:level==='A1'?1:['A1+','A2'].includes(level)?2:3]}
function levelInstruction(){const session=globalThis.ContentRuntime?.activeSession?.();if(session?.selected_game_engine)return 'Volg de opdracht op de kaart. Bespreek het antwoord samen en gebruik zo nodig het voorbeeld.';const level=DigiRoutes.executionLevel(APP.level);if(!level)return 'Kies eerst een route.';return level.startsWith('Alpha')?'Wijs aan en zeg het woord. De docent kan voorlezen.':level==='A0'?'Gebruik een woord of een korte vaste zin.':level==='A1'?'Maak een korte zin.':level==='A1+'?'Maak enkele korte zinnen en voeg een detail toe.':level==='A2'?'Vertel in enkele zinnen en geef een reden.':level==='B1'?'Leg je antwoord uit en stel een vervolgvraag.':level==='B2'?'Onderbouw je antwoord en bespreek een tegenargument.':level==='C1'?'Nuanceer je standpunt en pas je register aan je gesprekspartner aan.':'Formuleer precies, bespreek impliciete aannames en herformuleer voor een ander publiek.'}
function adaptTask(c){return{...c,input:[c.input,levelInstruction()].filter(Boolean).join(' ')}}
function openGameDialog(title,body,bind){
 const dlg=$('#gameDialog');$('#dialogTitle').textContent=lessonText(title);$('#dialogBody').innerHTML=body;
 const alreadyOpen=dlg.open;if(!alreadyOpen){gameDialogFocusBefore=document.activeElement;dlg.showModal()}bind?.();
 if(alreadyOpen)dlg.querySelector('#dialogBody button:not(:disabled),#dialogBody summary,#dialogClose')?.focus();
}
function currentGameRules(){
 const type=APP.last?.type;
 if(type==='activity'&&APP.last.data.kind==='content-dice')return 'Gooi de dobbelsteen voor een andere opdracht. Lees de kaart en geef antwoord. Bespreek daarna samen het antwoord. Met Terug herstel je je vorige worp.';
 if(type==='word'&&APP.last.data.kind==='wz')return 'Kies eerst het taaldoel, daarna moeilijkheid en oefenvorm. Bouw met de aangeboden delen, kies een antwoord of schrijf een gewijzigde zin. Controleren vergelijkt gesloten antwoorden met het model. Andere formuleringen bespreek je met de docent. Spreek, Transfer en Raad krijgen geen automatische score. Bij Raad toon je aanwijzingen één voor één; met het oog onthul je het woord. Volgende kaart wisselt de beurt.';
 if(type==='board')return 'Gooi en volg de weg. Voer de opdracht bij je aankomstvak uit. Hulp en Voorbeeld ondersteunen de docent. De eerste spatie gooit en opent de opdracht. De volgende spatie sluit de opdracht, rondt de beurt af en gooit meteen voor de volgende speler. Terug herstelt de vorige opdracht en pionstanden. Bij de steiger mag je kiezen voor de watertaxi. Wie aankomt bij het laatste vak, rondt nog één opdracht af. Als iedereen binnen is, begint een nieuwe ronde.';
 if(type==='taalworp')return 'Trek een werkwoordkaart en gooi de taalstenen. Maak een zin die aan de actieve voorwaarden voldoet. Klik op een steen om hem aan of uit te zetten. Met het slotje zet je een waarde vast of geef je deze vrij. Het voorbeeld gebruikt de huidige worp. Rond de beurt af voordat de volgende speler speelt.';
 if(type==='story')return 'Gooi drie, zes of negen beeldstenen. Vertel een samenhangend verhaal met alle beelden. Klik op een steen om hem aan of uit te zetten. Uitgeschakelde stenen zijn grijs en rollen niet mee. Gebruik het slotje om een actief beeld vast te houden of vrij te geven. Rond je beurt af met de knop onder de beelden.';
 if(type==='card'&&APP.cardKind==='c1-between-lines')return 'Kies zelfstandig één antwoord. Je ziet direct goed of fout, het juiste antwoord, uitleg en Let op. Gebruik het domeinfilter of blader met Vorige kaart en Volgende kaart.';
 if(type==='card'&&CARD_GAMES.find(x=>x.id===APP.cardKind)?.pilot)return APP.cardKind==='tongue'?'Laat de docent voordoen en oefen op je eigen tempo. Hulp deelt de tekst op. Gebruik de vervolgopdracht onder Extra uitleg. Volgende kaart wisselt de beurt.':'Geef eerst samen of mondeling een antwoord. Hulp geeft een aanwijzing; Oplossing toont het antwoord met uitleg. Bespreek hoe je het vond en doe de vervolgopdracht onder Extra uitleg. Volgende kaart wisselt de beurt.';
 if(type==='card')return 'Lees de kaart of laat de docent voorlezen. Geef je antwoord, laat een ander reageren en bekijk zo nodig de hulp. Volgende kaart rondt je beurt af en geeft de volgende speler een nieuwe kaart.';
 return 'Overleg met je maatje en maak met alle woorden een zin. Eén zegt de zin, de ander luistert en helpt. Voorbeeld toont een mogelijke uitwerking. Leg de zin opent woordtegels om zelf te tikken of slepen; controleren kan daar op de kaart. Volgende kaart geeft een nieuwe opdracht aan de volgende deelnemer.';
}
function refreshCurrentGame(){if($('#screen-game').classList.contains('active'))resumeLast(true)}
function syncLevelSelect(cards=$('#screen-game').classList.contains('active')&&APP.last?.type==='card'){
 const select=$('#levelSelect'),session=$('#screen-game.active')&&globalThis.ContentRuntime?.activeSession?.();
 if(session){select.disabled=true;select.setAttribute('aria-label','Route van deze les');select.innerHTML=`<option>${esc(DigiRoutes.ordered(session.display_routes||session.cefr_levels||[session.cefr_level]).map(routeLabel).join(' + '))}</option>`;return}
 select.disabled=false;select.dataset.tongue=select.dataset.routes='false';select.setAttribute('aria-label','Route');
 select.innerHTML=DigiRoutes.routes.map(r=>`<option value="${r.id}">${esc(r.label)}</option>`).join('');
 if(cards&&globalThis.ReleasePolicy?.cardAllowed(APP.cardKind))for(const option of select.options){const n=option.value===publicRoute()&&APP.legacyCardPool?.kind===APP.cardKind?cardsFor(APP.cardKind).length:cardCount(APP.cardKind,option.value);option.disabled=!n;option.textContent+=' · '+n+' kaarten'}
 select.value=publicRoute();
}
function resetLevelContent(){
 delete APP.legacyCardPool;
 delete APP.cardRoute;delete APP.tongueLevel;APP.cardIndex=0;delete APP.cardRound;twDiceState={};
 for(const state of Object.values(APP.boardStates))if(state.pending)delete state.pending.task;
}
function selectLevel(level){
 const route=DigiRoutes.resolve(level);if(route===DigiRoutes.REVIEW)return;
 const executionLevel=DigiRoutes.routes.find(r=>r.id===level)?.executionLevel||level;
 if($('#screen-game.active')&&APP.last?.type==='card'&&globalThis.ReleasePolicy?.cardAllowed(APP.cardKind)&&!cardCount(APP.cardKind,level))return;
 if(APP.level!==executionLevel){APP.level=executionLevel;APP.displayRoute=route;resetLevelContent()}
 settingsPatch({route:routeLabel()});save();syncLevelSelect();refreshCurrentGame();
 if($('#screen-collection').classList.contains('active'))renderCollection();
 if($('#screen-cards').classList.contains('active'))renderCardMenu();
}
if(APP.levelPreferenceVersion!==1){
 const route=['A0','A1','A1+','A2','B1','B2','C1'][CARD_ROUTES.findIndex(r=>r.id===APP.cardRoute)];
 if(APP.last?.data?.kind==='tongue'&&LEVELS.includes(APP.tongueLevel))APP.level=APP.tongueLevel;
 else if(route)APP.level=route;
 APP.levelPreferenceVersion=1;save();
}
syncLevelSelect(false);
$('#levelSelect').onchange=e=>selectLevel(e.target.value);
// Safari does not focus a clicked button, so remember the actual dialog opener.
let gameDialogOpener,gameDialogFocusBefore;
document.addEventListener('click',event=>{
 if($('#gameDialog').open&&!event.target.closest('#gameDialog'))gameDialogOpener=event.target.closest('button,a,summary,[tabindex]');
});
$('#gameDialog').addEventListener('close',()=>{
 if($('#gameDialog').open)return;
 const opener=gameDialogOpener;gameDialogOpener=null;
 if(opener?.isConnected&&opener.checkVisibility()&&(document.activeElement===gameDialogFocusBefore||document.activeElement===document.body||$('#gameDialog').contains(document.activeElement)))opener.focus({preventScroll:true});
 gameDialogFocusBefore=null;
});
$('#dialogClose').onclick=()=>$('#gameDialog').close();

window.addEventListener('keydown',e=>{
 if(e.code!=='Space'||e.repeat||e.target.closest('#curriculumContext')||$('#curriculumPanel').matches(':popover-open')||e.target.closest('input,textarea,select,[contenteditable=true],.content-engine-dice .content-reading')||e.target.closest('button,summary,.context-tool')||$('#settingsOverlay').classList.contains('open')||$('#gameDialog').open||!$('#screen-game').classList.contains('active'))return;
 e.preventDefault();if(APP.last?.type==='board'){if(!boardBusy&&$('#taxiChoice').hidden)rememberPrimary();boardAction(APP.last.data.board,routeCache[APP.last.data.board])}else $('#primaryGame')?.click();
});

if(location.hash==='#kaartenkast'||location.hash==='#kaartspellen')window.addEventListener('DOMContentLoaded',()=>goScreen('cards'),{once:true});

installContextTooltips();
