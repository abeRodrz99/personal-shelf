import {configured,client,emptyLibrary,rowsFor,loadLibrary,saveDiff,searchBooks,metadataAvailable} from './cloud.js';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',books:'<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 3 15-4 1z"/>',note:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',vocab:'<path d="M3 5h6m-3 0v14M3 19h6M12 19l4-14 5 14M14 14h5"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 4 2 2v3l3 2 1 3h5l1-3 3-1 2-4-2-2V8l-3-2-1-3z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z"/>',audio:'<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 14a2 2 0 0 1 2-2h3v7H5a2 2 0 0 1-2-2zm18 0a2 2 0 0 0-2-2h-3v7h3a2 2 0 0 0 2-2z"/>',book:'<path d="M12 5C9 3 5 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-1-9 1zm0 0v15"/>',check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',back:'<path d="m15 5-7 7 7 7"/>'};
icons.speaker='<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>';
icons.settings='<path d="M10 2h4l.5 2.3 1.8.8 2-1.2 2.8 2.8-1.2 2 .8 1.8 2.3.5v4l-2.3.5-.8 1.8 1.2 2-2.8 2.8-2-1.2-1.8.8L14 24h-4l-.5-2.3-1.8-.8-2 1.2-2.8-2.8 1.2-2-.8-1.8L1 15v-4l2.3-.5.8-1.8-1.2-2 2.8-2.8 2 1.2 1.8-.8z" transform="translate(1 0) scale(.92)"/><circle cx="12" cy="12" r="3"/>';
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+(icons[n]||icons.book)+'</svg>';
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
const seed={books:[
{id:'b1',title:'The Creative Act',author:'Rick Rubin',format:'Physical',total:432,progress:184,status:'Reading',isbn:'9780593652886',color:'#a89a80'},
{id:'b2',title:'Project Hail Mary',author:'Andy Weir',format:'Audiobook',total:970,progress:393,status:'Reading',isbn:'9780593135204',color:'#2d4b5c'},
{id:'b3',title:'The Psychology of Money',author:'Morgan Housel',format:'Physical',total:256,progress:0,status:'Want to read',isbn:'9780857197689',color:'#7b5545'},
{id:'b4',title:'The Midnight Library',author:'Matt Haig',format:'Physical',total:304,progress:304,status:'Finished',isbn:'9780525559474',color:'#353f6c'},
{id:'b5',title:'Atomic Habits',author:'James Clear',format:'Audiobook',total:335,progress:335,status:'Finished',isbn:'9780735211292',color:'#b4a38b'},
{id:'b6',title:'The Anthropocene Reviewed',author:'John Green',format:'Physical',total:304,progress:0,status:'Want to read',isbn:'9780525555216',color:'#427d6f'},
{id:'b7',title:'Tomorrow, and Tomorrow, and Tomorrow',author:'Gabrielle Zevin',format:'Physical',total:416,progress:0,status:'Want to read',isbn:'9780593321201',color:'#c59077'}],
notes:[{id:'n1',bookId:'b1',text:'Pay attention to the process, not just the outcome. Creativity can be a practice rather than a destination.',location:'Page 84',date:'2026-12-28'},{id:'n2',bookId:'b2',text:'Really enjoying how the story reveals its puzzles gradually.',location:'3h 12m',date:'2026-12-27'}],
words:[{id:'w1',bookId:'b1',word:'Ephemeral',definition:'Lasting for a very short time.',context:'',date:'2026-12-28'},{id:'w2',bookId:'b4',word:'Liminal',definition:'Relating to a transitional or initial stage.',context:'',date:'2026-12-26'}]};
const localDate=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=localDate();
let data=emptyLibrary();
let libraryList=null,libraryExpanded=false;

let historyMonth=null,historyDate=null;

let vocabTerm='',activeSpeech=null;
let page='home',filter='All books',formatFilter='All formats',term='',selected=null,searchResults=[],pendingSearch=0,toastTimer;
const pages=[['home','Overview'],['books','My books'],['note','Notes'],['vocab','Vocabulary'],['settings','Settings']];
const persist=()=>{for(const list of data.lists)list.bookIds=list.bookIds.filter(id=>data.books.some(b=>b.id===id));queueSync()};
const timeInput=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const parseTime=s=>{const v=String(s).trim();let m=v.match(/^(\d+):([0-5]\d)$/);if(m)return Number(m[1])*60+Number(m[2]);m=v.match(/^(\d+)\s*h(?:\s*([0-5]?\d)\s*m?)?$/i);return m?Number(m[1])*60+Number(m[2]||0):NaN};
const formatTime=n=>Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'m';
const amount=(b,n)=>b.format==='Audiobook'?formatTime(n):n+' pages';
const pct=b=>b.total?Math.round(100*b.progress/b.total):0;
const fmt=b=>'<span class="format">'+icon(b.format==='Audiobook'?'audio':'book')+esc(b.format)+'</span>';
const cover=b=>'<div class="cover" style="--book:'+esc(/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#4a6766')+'"><div class="cover-fallback"><small>'+esc(b.author)+'</small><b>'+esc(b.title)+'</b><small>Shelf</small></div>'+((b.image||(b.isbn&&b.coverSource!=='custom'))?'<img loading="lazy" alt="" src="'+esc(b.image||'https://covers.openlibrary.org/b/isbn/'+encodeURIComponent(b.isbn)+'-M.jpg?default=false')+'" onerror="this.remove()">':'')+'</div>';
const progress=b=>'<div class="progress-label"><span>'+esc(b.format==='Audiobook'?formatTime(b.progress)+' of '+formatTime(b.total):'Page '+b.progress+' of '+b.total)+'</span><b>'+pct(b)+'%</b></div><div class="bar" data-progress-key="'+esc(b.id)+'" role="progressbar" aria-valuenow="'+pct(b)+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+pct(b)+'%"></i></div>';
const shelf=b=>'<button class="shelf-item" data-detail="'+esc(b.id)+'">'+cover(b)+'<h3>'+esc(b.title)+'</h3><div class="author">'+esc(b.author)+'</div>'+fmt(b)+'</button>';
const progressInput=(b,value=b.progress)=>b.format==='Audiobook'?'<input name="position" type="text" inputmode="text" placeholder="6:33" aria-label="Current hours and minutes listened (HH:MM)" required value="'+esc(timeInput(value))+'">':'<input name="position" type="number" inputmode="numeric" min="0" max="'+b.total+'" step="1" required aria-label="Current page" value="'+value+'">';
const current=b=>{let audio=b.format==='Audiobook';return '<article class="current reading-row"><button class="reading-cover" data-detail="'+esc(b.id)+'" aria-label="Open '+esc(b.title)+'">'+cover(b)+'</button><div class="bookbody"><div class="reading-meta">'+fmt(b)+loanBadge(b)+'</div><button class="reading-title" data-detail="'+esc(b.id)+'"><h3>'+esc(b.title)+'</h3></button><div class="author">'+esc(b.author)+'</div><div class="reading-progress">'+progress(b)+'</div><form class="inline-progress" data-inline-progress="'+esc(b.id)+'"><div class="inline-fields"><button type="button" class="step-position" data-step-position="-1" aria-label="'+(audio?'Subtract one minute':'Previous page')+'">−</button>'+progressInput(b)+'<button type="button" class="step-position" data-step-position="1" aria-label="'+(audio?'Add one minute':'Next page')+'">+</button><button type="submit" class="primary">'+(audio?'Log listening':'Log reading')+'</button><button type="button" class="secondary row-extra" data-book-entry="note" data-book-id="'+esc(b.id)+'">Add note</button><button type="button" class="secondary row-extra" data-book-entry="vocab" data-book-id="'+esc(b.id)+'">Look up word</button></div><p class="inline-error danger" role="alert"></p></form></div></article>'};
const header=(title,sub,act='')=>'<div class="page-heading"><div>'+(sub?'<p class="dashboard-date">'+sub+'</p>':'')+'<h1>'+title+'</h1></div>'+act+'</div>';
const section=(title,body,action='')=>'<section class="section"><div class="section-head"><h2>'+title+'</h2>'+action+'</div>'+body+'</section>';
const empty=(s,action='')=>'<div class="empty">'+s+(action?'<br>'+action:'')+'</div>';
const btn=(page,label)=>'<button class="textbtn" data-page="'+page+'">'+label+'</button>';
const bookName=id=>data.books.find(b=>b.id===id)?.title||'General';
const dateText=d=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});
function speakerButton(word){return '<button type="button" class="iconbtn speak-word" data-speak-word="'+esc(word)+'" title="Pronounce '+esc(word)+'" aria-label="Pronounce '+esc(word)+'">'+icon('speaker')+'</button>'}
const dictionaryCache=new Map(), dictionaryPending=new Map();let vocabLookup={key:'',status:'idle',entry:null},vocabLookupTimer,formLookupTimer;
const dictKey=word=>String(word||'').trim().toLowerCase();
async function lookupDictionary(word){const key=dictKey(word);if(!key)throw Error('empty');if(dictionaryCache.has(key))return dictionaryCache.get(key);if(dictionaryPending.has(key))return dictionaryPending.get(key);
 const promise=(async()=>{const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);try{const response=await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(key),{signal:controller.signal});if(response.status===404)throw Error('notfound');if(!response.ok)throw Error('network');const entries=await response.json();if(!Array.isArray(entries))throw Error('notfound');let meanings=[];for(const entry of entries){for(const sense of entry.meanings||[]){for(const definition of sense.definitions||[]){const text=String(definition.definition||'').trim();if(text&&!meanings.some(d=>d.definition===text))meanings.push({partOfSpeech:sense.partOfSpeech||'',definition:text,example:definition.example||''})}}}
 if(/ed$/.test(key)&&meanings.some(d=>d.partOfSpeech==='adjective'))meanings=[...meanings.filter(d=>d.partOfSpeech==='adjective'),...meanings.filter(d=>d.partOfSpeech!=='adjective')];
 if(!meanings.length)throw Error('notfound');
 const result={word:entries[0].word||word,phonetic:entries.find(x=>x.phonetic)?.phonetic||entries.flatMap(x=>x.phonetics||[]).find(x=>x.text)?.text||'',meanings:meanings.slice(0,12),audio:pickDictionaryAudio(entries)};dictionaryCache.set(key,result);return result}finally{clearTimeout(timeout)}})();
 dictionaryPending.set(key,promise);try{return await promise}finally{dictionaryPending.delete(key)}}
function lookupMessage(err){return err?.message==='notfound'?'No dictionary definition found. Check the spelling.':'Dictionary is unavailable right now. Try again.'}
function vocabResults(){let q=dictKey(vocabTerm),arr=data.words.filter(w=>!q||(w.word+' '+w.definition+' '+(w.context||'')).toLowerCase().includes(q));const exact=arr.some(w=>dictKey(w.word)===q);let help='';if(q&&!exact){let lookup=vocabLookup.key===q?vocabLookup:{status:'loading'},entry=lookup.entry;let details=lookup.status==='ready'&&entry?'<div class="dict-senses">'+entry.meanings.map(d=>'<div class="dict-sense">'+(d.partOfSpeech?'<span class="dict-pos">'+esc(d.partOfSpeech)+'</span>':'')+'<p>'+esc(d.definition)+'</p>'+(d.example?'<p class="dict-example">'+esc(d.example)+'</p>':'')+'</div>').join('')+'</div><small class="dict-source muted">Dictionary definition · Free Dictionary API</small>':lookup.status==='error'?'<p class="muted" role="status">'+esc(lookup.message)+'</p><button class="textbtn" data-retry-lookup>Try again</button>':'<p class="muted" role="status">Looking up definition…</p>';
 help='<article class="panel dictionary-card"><div class="dictionary-heading"><div><div class="word-title"><h2>'+esc(vocabTerm.trim())+'</h2>'+speakerButton(vocabTerm.trim())+'</div>'+(entry?.phonetic?'<p class="muted">'+esc(entry.phonetic)+'</p>':'')+'</div><button class="secondary" data-save-query '+(lookup.status!=='ready'?'disabled':'')+'>Add word</button></div>'+details+'</article>'}return help+(arr.length?'<div class="note-list">'+arr.map(x=>'<article class="note-card"><div class="note-top"><span class="tag">'+esc(bookName(x.bookId)+(x.page?' · Page '+x.page:''))+'</span><button class="textbtn" data-edit-entry="'+esc(x.id)+'" data-entry-type="vocab">Edit</button></div><div class="word-title"><h2>'+esc(x.word)+'</h2>'+speakerButton(x.word)+'</div><p>'+esc(x.definition)+'</p>'+(x.context?'<p class="muted">'+esc(x.context)+'</p>':'')+'<small class="muted">'+esc(dateText(x.date))+'</small></article>').join('')+'</div>':q?'':empty('No vocabulary yet.'))}
function scheduleVocabLookup(immediate=false){clearTimeout(vocabLookupTimer);let word=vocabTerm.trim(),key=dictKey(word);if(!key||data.words.some(w=>dictKey(w.word)===key)){vocabLookup={key,status:'idle'};if($('#vocabResults'))$('#vocabResults').innerHTML=vocabResults();return}
 if(vocabLookup.key===key&&vocabLookup.status==='ready'){if($('#vocabResults'))$('#vocabResults').innerHTML=vocabResults();return}vocabLookup={key,status:'loading'};if($('#vocabResults'))$('#vocabResults').innerHTML=vocabResults();vocabLookupTimer=setTimeout(async()=>{try{let entry=await lookupDictionary(word);if(dictKey(vocabTerm)!==key||page!=='vocab')return;vocabLookup={key,status:'ready',entry}}catch(error){if(dictKey(vocabTerm)!==key||page!=='vocab')return;vocabLookup={key,status:'error',message:lookupMessage(error)}}if($('#vocabResults'))$('#vocabResults').innerHTML=vocabResults()},immediate?0:320)}
function setupWordLookup(form,existing=false){
 const word=form.elements.word,definition=form.elements.definition,status=form.querySelector('#definitionLookupStatus'),choices=form.querySelector('#definitionChoices'),save=form.querySelector('button.primary');
 if(existing){status.textContent='Saved dictionary definition';return}
 let request=0;
 const setReady=ready=>{save.disabled=!ready};
 function setChoices(entry){
  choices.innerHTML='';const selected=Math.max(0,entry.meanings.findIndex(m=>m.definition===definition.value));definition.value=entry.meanings[selected].definition;
  const list=document.createElement('div');list.className='meaning-list';list.setAttribute('role','radiogroup');list.setAttribute('aria-label','Choose a dictionary meaning');
  entry.meanings.forEach((meaning,i)=>{const label=document.createElement('label');label.className='meaning-choice';const radio=document.createElement('input');radio.type='radio';radio.name='dictionaryMeaning';radio.value=String(i);radio.checked=i===selected;const body=document.createElement('span');body.innerHTML=(meaning.partOfSpeech?'<span class="dict-pos">'+esc(meaning.partOfSpeech)+'</span>':'')+'<span class="meaning-text">'+esc(meaning.definition)+'</span>'+(meaning.example?'<span class="dict-example">'+esc(meaning.example)+'</span>':'');radio.onchange=()=>{if(radio.checked)definition.value=meaning.definition};label.append(radio,body);list.append(label)});
  choices.append(list);setReady(true);
 }
 async function run(){const key=dictKey(word.value),id=++request;if(!key)return;status.textContent='Looking up definition…';try{const entry=await lookupDictionary(word.value);if(!form.isConnected||$('#overlay').hidden||id!==request||dictKey(word.value)!==key)return;status.textContent=(entry.phonetic?entry.phonetic+' · ':'')+'Choose a meaning';setChoices(entry)}catch(error){if(!form.isConnected||$('#overlay').hidden||id!==request||dictKey(word.value)!==key)return;status.textContent=lookupMessage(error);setReady(false)}}
 function schedule(now=false){clearTimeout(formLookupTimer);request++;definition.value='';choices.innerHTML='';setReady(false);const key=dictKey(word.value);status.textContent=key?'Looking up definition…':'Enter a word to look up its definition.';if(key)formLookupTimer=setTimeout(run,now?0:350)}
 word.addEventListener('input',()=>schedule());form.querySelector('[data-lookup-word]').addEventListener('click',()=>schedule(true));schedule(true)
}
function pickDictionaryAudio(entries){const recordings=(Array.isArray(entries)?entries:[]).flatMap(x=>x.phonetics||[]).map(p=>p.audio).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.startsWith('//')?'https:'+x:x).filter(x=>/^https:\/\//i.test(x));return recordings.find(x=>/[-_]us[-_.]/i.test(x))||recordings[0]||''}
function endPronunciation(state){clearTimeout(state.timer);if(activeSpeech!==state)return;state.button?.classList.remove('speaking','loading-speech');state.button?.removeAttribute('aria-busy');activeSpeech=null}
function stopPronunciation(){document.querySelector('#recordingFallback')?.remove();if(!activeSpeech)return;const old=activeSpeech;endPronunciation(old);if(old.audio){old.audio.pause();old.audio.removeAttribute('src');old.audio.load()}if(old.utterance&&'speechSynthesis' in window)window.speechSynthesis.cancel()}
function showVoiceFallback(state,word){if(activeSpeech!==state)return;endPronunciation(state);const box=document.createElement('div');box.id='recordingFallback';box.className='recording-fallback';const label=document.createElement('span');label.textContent='Audio could not play.';const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.textContent='Use device voice';btn.onclick=()=>speakWord(word,state.button,true);box.append(label,btn);const anchor=state.button?.closest('.word-input,.vocab-search,.word-title');if(anchor)anchor.insertAdjacentElement('afterend',box);else $('#content').prepend(box)}
function speakWord(word,button,deviceVoice=false){
 word=String(word||'').trim();if(!word){toast('Enter a word to pronounce');return}
 stopPronunciation();const state={button};activeSpeech=state;button?.classList.add('loading-speech');button?.setAttribute('aria-busy','true');
 const started=()=>{if(activeSpeech===state){clearTimeout(state.timer);button?.classList.remove('loading-speech');button?.classList.add('speaking')}};
 const failed=()=>{if(activeSpeech===state){state.audio?.pause();showVoiceFallback(state,word)}};
 if(deviceVoice){
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){endPronunciation(state);toast('Device voice is unavailable.');return}
  const synth=window.speechSynthesis,utterance=new SpeechSynthesisUtterance(word);state.utterance=utterance;utterance.lang='en-US';utterance.rate=.9;const voice=synth.getVoices().find(v=>v.lang==='en-US'&&v.localService)||synth.getVoices().find(v=>v.lang==='en-US');if(voice)utterance.voice=voice;
  utterance.onstart=started;utterance.onend=()=>endPronunciation(state);utterance.onerror=()=>{if(activeSpeech===state){endPronunciation(state);toast('Device voice could not play.')}};state.timer=setTimeout(()=>{if(activeSpeech===state){endPronunciation(state);synth.cancel();toast('Device voice could not start.')}},5000);try{synth.speak(utterance)}catch{endPronunciation(state);toast('Device voice could not play.')}return
 }
 // Call play synchronously within the tap handler, including when the recording must be resolved by the server.
 const url='/api/pronunciation?v=2&word='+encodeURIComponent(dictKey(word));
 const audio=new Audio();state.audio=audio;audio.preload='auto';audio.setAttribute('playsinline','');audio.src=url;audio.onplaying=started;audio.onended=()=>endPronunciation(state);audio.onerror=failed;state.timer=setTimeout(failed,14000);try{audio.play().catch(failed)}catch{failed()}
}
const motionOK=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
function positionNav(){
 const nav=$('#topnav'),pill=nav.querySelector('.nav-indicator'),active=nav.querySelector('.toplink.active');
 if(!pill)return;
 if(!active){pill.classList.remove('visible');return}
 const rect=active.getBoundingClientRect(),outer=nav.getBoundingClientRect();
 pill.style.setProperty('--pill-x',(rect.left-outer.left-nav.clientLeft)+'px');
 pill.style.setProperty('--pill-y',(rect.top-outer.top-nav.clientTop)+'px');
 pill.style.setProperty('--pill-width',rect.width+'px');pill.style.setProperty('--pill-height',rect.height+'px');
 if(!nav.classList.contains('motion-ready')){nav.classList.add('motion-ready');pill.classList.add('visible');requestAnimationFrame(()=>requestAnimationFrame(()=>nav.classList.add('motion-live')))}
 else pill.classList.add('visible');
}
function nav(){
 const nav=$('#topnav');
 if(!nav.querySelector('.nav-indicator')){
 nav.innerHTML='<span class="nav-indicator" aria-hidden="true"></span>'+pages.filter(([id])=>id!=='settings').map(([id,label])=>'<button class="toplink" data-page="'+id+'">'+esc(id==='home'?'Today':id==='books'?'Library':label)+'</button>').join('');
 $('#settingsNav').innerHTML=icon('settings');
 $('#themeBtn').innerHTML='<span class="theme-glyph moon-glyph">'+icon('moon')+'</span><span class="theme-glyph sun-glyph">'+icon('sun')+'</span>';
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(positionNav);observer.observe(nav);nav.querySelectorAll('.toplink').forEach(b=>observer.observe(b))}
 }
 for(const b of nav.querySelectorAll('.toplink')){const id=b.dataset.page,active=page===id||(page==='history'&&id==='home');b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
 $('#settingsNav').classList.toggle('selected',page==='settings');$('#settingsNav').setAttribute('aria-current',page==='settings'?'page':'false');
 positionNav();
}
window.addEventListener('resize',positionNav);
function animateElement(el,frames,options){if(el&&motionOK()&&typeof el.animate==='function')return el.animate(frames,options)}
function motionBefore(){
 const content=$('#content'),old=content.dataset.page,oldCollection=content.dataset.collection||'';
 const progress=new Map([...content.querySelectorAll('[data-progress-key]')].map(el=>[el.dataset.progressKey,Number(el.getAttribute('aria-valuenow'))]));
 const tabs=content.querySelector('.library-tabs'),active=tabs?.querySelector('.library-tab.active');
 const tab=active?{key:active.dataset.filter,x:active.getBoundingClientRect().left-tabs.getBoundingClientRect().left+tabs.scrollLeft-tabs.clientLeft,width:active.getBoundingClientRect().width}:null;
 return {old,oldCollection,progress,tab};
}
function motionAfter(before){
 if(!motionOK())return;
 const content=$('#content');
 const changed=before.old&&(before.old!==page||before.oldCollection!==(content.dataset.collection||''));
 if(changed)animateElement(content,[{opacity:.82,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'cubic-bezier(.2,.7,.2,1)'});
 else for(const el of content.querySelectorAll('[data-progress-key]')){const from=before.progress.get(el.dataset.progressKey),to=Number(el.getAttribute('aria-valuenow'));if(Number.isFinite(from)&&from!==to)animateElement(el.querySelector('i'),[{width:from+'%'},{width:to+'%'}],{duration:420,easing:'cubic-bezier(.2,.75,.2,1)'})}
 const tabs=content.querySelector('.library-tabs'),active=tabs?.querySelector('.library-tab.active');
 if(!changed&&before.tab&&active&&before.tab.key!==active.dataset.filter){
 const pill=tabs.querySelector('.library-indicator'),rect=active.getBoundingClientRect(),out=tabs.getBoundingClientRect();
 if(pill){const x=rect.left-out.left+tabs.scrollLeft-tabs.clientLeft;animateElement(pill,[{transform:'translateX('+before.tab.x+'px)',width:before.tab.width+'px'},{transform:'translateX('+x+'px)',width:rect.width+'px'}],{duration:240,easing:'cubic-bezier(.22,.75,.25,1)'})}
 }
}
function positionLibraryPill(){const tabs=$('.library-tabs'),active=tabs?.querySelector('.library-tab.active'),pill=tabs?.querySelector('.library-indicator');if(!active||!pill)return;const rect=active.getBoundingClientRect(),outer=tabs.getBoundingClientRect();pill.style.width=rect.width+'px';pill.style.height='2px';pill.style.transform='translateX('+(rect.left-outer.left+tabs.scrollLeft-tabs.clientLeft)+'px)';pill.style.top=(rect.bottom-outer.top-tabs.clientTop-2)+'px';}
window.addEventListener('resize',positionLibraryPill);

// Each column is a Sunday–Saturday week, with the current week at the right.
function rollingHeatmap(counts,weeks,now=new Date(),daily={}){
 const end=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
 const start=new Date(end);start.setDate(start.getDate()-start.getDay()-(weeks-1)*7);
 const last=localDate(end);let used=0,cols='',months='',d=new Date(start);
 for(let week=0;week<weeks;week++){
  let cells='',label='';
  for(let day=0;day<7;day++){
   const date=localDate(d),count=counts[date]||0;
   if(date<=last){
    if(d.getDate()===1)label=d.toLocaleDateString(undefined,{month:'short'});
    if(count>0)used++;
    const description=d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'})+'\n'+(daily[date]?.join('\n')||(count?count+' reading update'+(count===1?'':'s'):'No reading logged'));
    cells+='<button class="heat-cell level-'+Math.min(count,4)+(date===last?' heat-today':'')+'" data-heat-date="'+date+'" data-heat-label="'+esc(description)+'" aria-label="'+esc(description)+'"'+(date===last?' aria-current="date"':'')+'></button>';
   }else cells+='<span class="heat-cell invisible" aria-hidden="true"></span>';
   d.setDate(d.getDate()+1);
  }
  // Identify an initial partial month only when the next month label has enough room.
  if(week===0&&!label&&new Date(start.getFullYear(),start.getMonth()+1,1,12)>=new Date(start.getFullYear(),start.getMonth(),start.getDate()+14,12))label=start.toLocaleDateString(undefined,{month:'short'});
  months+='<span>'+esc(label)+'</span>';cols+='<div class="heat-week">'+cells+'</div>';
 }
 const summary=used+' '+(used===1?'day':'days')+' read in the last '+weeks+' weeks';
 return '<div class="heatmap-window heatmap-'+(weeks===20?'mobile':'desktop')+'"><div class="heat-inner" style="--weeks:'+weeks+'"><div class="heat-months"><span></span>'+months+'</div><div class="heat-calendar"><div class="heat-days" aria-hidden="true"><span></span><span>M</span><span></span><span>W</span><span></span><span>F</span><span></span></div><div class="heat-weeks">'+cols+'</div></div></div><div class="activity-bottom"><button class="activity-summary" data-history>'+summary+'</button><div class="heat-legend"><span>Less</span>'+[0,1,2,3,4].map(n=>'<i class="heat-cell level-'+n+'"></i>').join('')+'<span>More</span></div></div></div>';
}
function readingCalendar(){
 const counts={},byDay={},daily={};for(const u of data.updates){counts[u.date]=(counts[u.date]||0)+1;const key=u.bookId+'|'+u.format,group=byDay[u.date]??=new Map(),previous=group.get(key);if(!previous||u.createdAt>=previous.createdAt)group.set(key,u)}
 for(const [date,group] of Object.entries(byDay))daily[date]=[...group.values()].map(u=>bookName(u.bookId)+' · '+(u.format==='Audiobook'?formatTime(u.progress)+' listened':'Page '+u.progress));
 return '<section class="section activity-section"><div class="activity-panel panel"><div class="activity-top"><h2>Reading activity</h2><div class="activity-actions"><button class="textbtn" data-history>View history</button></div></div>'+rollingHeatmap(counts,52,new Date(),daily)+rollingHeatmap(counts,20,new Date(),daily)+'</div></section>';
}
function hideHeatTooltip(){document.querySelector('#heatTooltip')?.remove()}
function showHeatTooltip(cell){hideHeatTooltip();if(!cell?.isConnected)return;const lines=cell.dataset.heatLabel.split('\n'),tip=document.createElement('div');tip.id='heatTooltip';tip.className='heat-tooltip';tip.setAttribute('role','tooltip');const heading=document.createElement('strong');heading.textContent=lines.shift();tip.append(heading);for(const line of lines){const p=document.createElement('div');p.textContent=line;tip.append(p)}document.body.append(tip);const r=cell.getBoundingClientRect(),t=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-t.width-8,r.left+r.width/2-t.width/2))+'px';tip.style.top=(r.top-t.height-9>=8?r.top-t.height-9:Math.min(innerHeight-t.height-8,r.bottom+9))+'px'}
document.addEventListener('pointerover',e=>{const cell=e.target.closest?.('[data-heat-label]');if(cell&&e.pointerType!=='touch')showHeatTooltip(cell)});
document.addEventListener('pointerout',e=>{if(e.target.closest?.('[data-heat-label]'))hideHeatTooltip()});
document.addEventListener('focusin',e=>{const cell=e.target.closest?.('[data-heat-label]');if(cell&&cell.matches(':focus-visible'))showHeatTooltip(cell)});
document.addEventListener('focusout',e=>{if(e.target.closest?.('[data-heat-label]'))hideHeatTooltip()});
document.addEventListener('click',hideHeatTooltip);window.addEventListener('scroll',hideHeatTooltip,true);window.addEventListener('resize',hideHeatTooltip);
function historyPage(){let groups={};for(const u of [...data.updates].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt)){let yr=u.date.slice(0,4),mo=u.date.slice(0,7);(groups[yr]??={})[mo]??=[];groups[yr][mo].push(u)}let keys=Object.keys(groups).sort().reverse();let topMonth=keys[0]?Object.keys(groups[keys[0]])[0]:'';let html=header('Reading history','Manage your previous page and audiobook progress updates.','<button class="primary" data-new-history>＋ Add update</button>')+'<button class="textbtn history-back" data-page="home">Back to reading</button>';if(!keys.length)return html+empty('No reading updates yet.','<button class="secondary" data-new-history>Add an update</button>');if(historyMonth&&!Object.values(groups).some(y=>y[historyMonth]))html+='<div class="panel history-empty"><p>No updates in '+new Date(historyMonth+'-01T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'})+'.</p><button class="textbtn" data-new-history>Add past progress</button></div>';for(const yr of keys){html+='<section class="history-year"><h2>'+yr+'</h2>';for(const [mo,items] of Object.entries(groups[yr])){html+='<details class="history-month" '+(mo===(historyMonth||topMonth)?'open':'')+'><summary><span>'+new Date(mo+'-01T12:00:00').toLocaleDateString(undefined,{month:'long'})+'</span><span class="month-count">'+items.length+' '+(items.length===1?'update':'updates')+'</span></summary><div class="history-entries">'+items.map(u=>'<div class="history-row '+(historyDate===u.date?'highlight-day':'')+'"><div class="history-day">'+new Date(u.date+'T12:00:00').toLocaleDateString(undefined,{day:'numeric'})+'<small>'+new Date(u.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})+'</small></div><div class="history-book"><strong>'+esc(bookName(u.bookId))+'</strong><span>'+icon(u.format==='Audiobook'?'audio':'book')+' '+esc(u.format==='Audiobook'?formatTime(u.progress)+' listened':'Page '+u.progress)+'</span></div><button class="secondary" data-edit-history="'+esc(u.id)+'">Edit</button></div>').join('')+'</div></details>'}html+='</section>'}return html}
function recompute(b){let updates=data.updates.filter(u=>u.bookId===b.id&&u.format===b.format).sort((a,z)=>z.date.localeCompare(a.date)||z.createdAt-a.createdAt);let latest=updates[0];let base=data.baselines[b.id];if(base?.format!==b.format)base=null;if(latest&&(!base||latest.date>=base.date)){b.progress=Math.min(latest.progress,b.total);b.status=b.progress===b.total?'Finished':'Reading'}else if(base){b.progress=Math.min(base.progress,b.total);b.status=base.status}else{b.progress=0;b.status='Want to read'}}
function positionValue(b,raw){return b.format==='Audiobook'?parseTime(raw):(/^\d+$/.test(String(raw).trim())?Number(raw):NaN)}
function saveUpdate(b,position,date=localDate(),old=null){const record={id:old?.id||uid(),bookId:b.id,date,progress:position,format:b.format,createdAt:old?.createdAt??Date.now(),demo:old?.demo||false};if(old){data.updates=data.updates.map(u=>u.id===old.id?record:u);if(old.bookId!==b.id){let prev=data.books.find(x=>x.id===old.bookId);if(prev)recompute(prev)}}else data.updates.push(record);recompute(b);persist()}
function historyForm(old=null,book=null){if(!data.books.length){toast('Add a book first.');return}const b=book||data.books.find(x=>x.id===old?.bookId)||data.books.find(x=>x.status==='Reading')||data.books[0];modal(old?'Edit reading update':'Add reading update','<form id="historyForm"><label class="field-label">Book</label><select name="bookId" '+(book?'disabled':'')+'>'+data.books.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===b.id?'selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select><label class="field-label" for="historyDateInput">Date</label><input id="historyDateInput" name="date" type="date" required max="'+localDate()+'" value="'+esc(old?.date||historyDate||(historyMonth?historyMonth+'-01':localDate()))+'"><div id="historyPosition"></div><p class="danger" id="historyError" role="alert"></p><div class="modal-actions">'+(old?'<button type="button" class="secondary danger" data-delete-history="'+esc(old.id)+'">Delete</button>':'')+'<button type="button" class="secondary" data-close>Cancel</button><button class="primary">Save update</button></div></form>');const form=$('#historyForm');let chosen=b;const paint=(v)=>{$('#historyPosition').innerHTML='<label class="field-label">'+(chosen.format==='Audiobook'?'Current hours and minutes listened (HH:MM)':'Current page (of '+chosen.total+')')+'</label>'+progressInput(chosen,v)+'<p class="muted" style="font-size:13px;margin-top:6px">'+(chosen.format==='Audiobook'?'Total: '+formatTime(chosen.total):'')+'</p>'};paint(old?.progress??b.progress);form.elements.bookId.onchange=()=>{chosen=data.books.find(x=>x.id===form.elements.bookId.value);paint(chosen.progress)};form.onsubmit=e=>{e.preventDefault();const n=positionValue(chosen,form.elements.position.value);if(!Number.isInteger(n)||n<0||n>chosen.total){$('#historyError').textContent=chosen.format==='Audiobook'?'Enter a valid HH:MM position within the total duration.':'Enter a page within the book length.';return}let date=form.elements.date.value;if(!date||date>localDate()){$('#historyError').textContent='Choose a date no later than today.';return}form.elements.position.blur();saveUpdate(chosen,n,date,old);historyDate=date;historyMonth=date.slice(0,7);close();render();toast('Reading update updated')}}
function dashboardStats(){
 const now=new Date(),day=localDate(now),days=new Set(data.updates.map(u=>u.date));let cursor=new Date(now);if(!days.has(day))cursor.setDate(cursor.getDate()-1);let streak=0;while(days.has(localDate(cursor))){streak++;cursor.setDate(cursor.getDate()-1)}
 const monday=new Date(now);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);const start=localDate(monday);let pages=0,minutes=0;
 for(const book of data.books){let records=data.updates.filter(u=>u.bookId===book.id&&u.format===book.format).sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt-b.createdAt);let base=data.baselines[book.id],last=base?.format===book.format?null:0;for(let u of records){if(base&&base.format===book.format&&u.date>=base.date&&last===null)last=base.progress;const change=last===null?0:Math.max(0,u.progress-last);if(u.date>=start&&u.date<=day){if(book.format==='Audiobook')minutes+=change;else pages+=change}last=u.progress}}
 return '<div class="stats dashboard-stats">'+[['Reading streak',streak+' '+(streak===1?'day':'days'),''],['Read this week',pages+' '+(pages===1?'page':'pages'),formatTime(minutes)+' listened'],['Books finished',data.books.filter(b=>b.status==='Finished').length,''],['Books in library',data.books.length,'']].map(([label,value,extra],i)=>'<div class="stat '+(i===0?'streak-stat':'')+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong>'+(extra?'<span class="stat-detail">'+esc(extra)+'</span>':'')+'</div>').join('')+'</div>'
}
function dashboardEntries(){let entries=[...data.notes.map(n=>({...n,type:'note'})),...data.words.map(w=>({...w,type:'vocab'}))].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,4);return entries.length?entries.map(x=>'<button class="journal-entry" data-edit-entry="'+esc(x.id)+'" data-entry-type="'+x.type+'"><small>'+(x.type==='vocab'?'Word':'Note')+' · '+esc(bookName(x.bookId))+' · '+esc(dateText(x.date))+(x.location?' · '+esc(x.location):'')+'</small><p>'+(x.type==='vocab'?'<b>'+esc(x.word)+'</b> '+esc(x.definition):esc(x.text))+'</p></button>').join(''):'<p class="muted dashboard-empty">No notes or vocabulary yet.</p>'}
function dashboardShelf(){let list=data.books.filter(b=>b.status==='Want to read').slice(0,4);return list.length?list.map(b=>'<button class="queue-book" data-detail="'+esc(b.id)+'">'+cover(b)+'<div><small>'+esc(b.format)+'</small><h3>'+esc(b.title)+'</h3><p>'+esc(b.author)+'</p></div></button>').join(''):'<p class="muted dashboard-empty">No books queued.</p>'}
function dashboard(){const now=new Date(),hour=now.getHours(),greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';let reading=data.books.filter(b=>b.status==='Reading');return '<div class="dashboard-heading"><div><p class="dashboard-date">'+esc(now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}))+'</p><h1>'+greeting+'</h1></div><div class="dashboard-actions"><button class="secondary" data-page="vocab">Look up a word</button><button class="primary" data-log-today>＋ Log progress</button></div></div>'+dashboardStats()+readingCalendar()+'<div class="dashboard-columns"><section class="dashboard-card panel reading-list"><div class="dashboard-card-head"><h2>Continue reading <span class="count">'+reading.length+'</span></h2>'+btn('books','View library')+'</div>'+(reading.length?'<div class="reading-rows">'+reading.map(current).join('')+'</div>':empty('No books in progress yet.','<button class="primary" data-add>Add a book</button>'))+'</section><div class="dashboard-aside"><section class="dashboard-card panel journal-card"><div class="dashboard-card-head"><h2>Recent entries</h2>'+btn('note','Notes')+'</div><div class="journal-list">'+dashboardEntries()+'</div><div class="journal-footer">'+btn('vocab','All vocabulary')+'</div></section><section class="dashboard-card panel queue-card"><div class="dashboard-card-head"><h2>Up next</h2>'+btn('books','View all')+'</div><div class="queue-list">'+dashboardShelf()+'</div></section></div></div>'}

function libraryRow(b){
 const percent=Math.max(0,Math.min(100,pct(b)));
 const date=b.addedAt&&/^\d{4}-\d{2}-\d{2}$/.test(b.addedAt)?dateText(b.addedAt):'—';
 return '<button class="library-row" data-detail="'+esc(b.id)+'"><div class="library-title-cell">'+cover(b)+'<div class="library-book-info"><h3>'+esc(b.title)+'</h3><p>'+esc(b.author)+'</p><small>'+fmt(b)+'</small>'+loanBadge(b)+'</div></div><div class="library-status"><span class="library-status-pill">'+esc(b.status==='Finished'?'Read':b.status)+'</span></div><div class="library-progress">'+(b.status==='Want to read'?'<span class="library-no-progress">—</span>':'<div class="bar" data-progress-key="'+esc(b.id)+'" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent+'"><i style="width:'+percent+'%"></i></div><span>'+percent+'%</span>')+'</div><div class="library-added">'+esc(date)+'</div><span class="library-chevron" aria-hidden="true">›</span></button>'
}
function collectionCard(list){
 const books=list.bookIds.map(id=>data.books.find(b=>b.id===id)).filter(Boolean);
 return '<article class="collection-card"><button class="collection-open" data-open-list="'+esc(list.id)+'"><div class="collection-preview">'+Array.from({length:4},(_,i)=>books[i]?cover(books[i]):'<div class="collection-slot"></div>').join('')+'</div><div class="collection-name"><h3>'+esc(list.name)+'</h3><p>'+books.length+' '+(books.length===1?'book':'books')+'</p></div></button><button class="collection-edit iconbtn" data-edit-list="'+esc(list.id)+'" aria-label="Edit '+esc(list.name)+'" title="Edit list">⋯</button></article>'
}
function libraryPage(){
 const active=data.lists.find(l=>l.id===libraryList),base=active?data.books.filter(b=>active.bookIds.includes(b.id)):data.books;
 const visible=base.filter(b=>(filter==='All books'||(filter==='Library loans'?b.isLibrary:b.status===filter))&&(formatFilter==='All formats'||b.format===formatFilter)&&(!term||(b.title+' '+b.author).toLowerCase().includes(term.toLowerCase()))).sort((a,b)=>(b.addedAt||'').localeCompare(a.addedAt||''));
 const showing=libraryExpanded?visible:visible.slice(0,10);
 const tabs=[['All books','All'],['Reading','Reading'],['Want to read','To read'],['Finished','Read'],['Library loans','Loans']].map(([f,label])=>{const count=base.filter(b=>f==='All books'||(f==='Library loans'?b.isLibrary:b.status===f)).length;return '<button class="library-tab '+(f===filter?'active':'')+'" aria-pressed="'+(f===filter)+'" aria-label="'+esc(f==='Finished'?'Read':f)+', '+count+' '+(count===1?'book':'books')+'" data-filter="'+f+'">'+label+' <span aria-hidden="true">'+count+'</span></button>'}).join('');
 return '<div class="library-heading"><div><p class="dashboard-date">'+base.length+' '+(base.length===1?'book':'books')+(active?' in this list':' on your shelf')+'</p><h1>'+esc(active?active.name:'Library')+'</h1></div>'+'<div class="library-heading-actions">'+(active?'<button class="secondary" data-clear-list>All books</button><button class="secondary" data-edit-list="'+esc(active.id)+'">Edit list</button>':'')+'<button class="primary" data-add>＋ Add a book</button></div></div><div class="library-toolbar"><div class="library-tabs" role="group" aria-label="Filter books"><span class="library-indicator" aria-hidden="true"></span>'+tabs+'</div></div><div class="library-search-row"><input type="search" id="librarySearch" placeholder="Search your library" value="'+esc(term)+'" aria-label="Search your library"><select id="formatFilter" aria-label="Filter format">'+['All formats','Physical','Audiobook'].map(f=>'<option '+(f===formatFilter?'selected':'')+'>'+f+'</option>').join('')+'</select></div><section class="library-table panel" aria-label="Books"><div class="library-table-head"><span>Title</span><span>Status</span><span>Progress</span><span>Added</span><span></span></div>'+(showing.length?'<div class="library-rows">'+showing.map(libraryRow).join('')+'</div>':empty('No matching books.',active?'<button class="secondary" data-edit-list="'+esc(active.id)+'">Manage books</button>':''))+(visible.length>10?'<div class="library-table-footer"><button class="secondary" data-expand-library>'+(libraryExpanded?'Show fewer books':'View all '+visible.length+' books')+'</button></div>':'')+'</section><section class="collections-section"><div class="collections-heading"><h2>Lists</h2><button class="primary" data-new-list>＋ New list</button></div>'+(data.lists.length?'<div class="collections-grid">'+data.lists.map(collectionCard).join('')+'</div>':empty('Create a list to organize your books.','<button class="secondary" data-new-list>New list</button>'))+'</section>'
}
function listForm(list){
 const editing=!!list,items=list?.bookIds||[];
 modal(editing?'Edit list':'New list','<form id="listForm"><label class="field-label" for="listName">Name</label><input id="listName" name="name" required maxlength="80" placeholder="e.g. Summer reading" value="'+esc(list?.name||'')+'"><label class="field-label">Books in this list</label><div class="list-picker">'+(data.books.length?data.books.map(b=>'<label class="list-pick-row"><input type="checkbox" name="books" value="'+esc(b.id)+'" '+(items.includes(b.id)?'checked':'')+'>'+cover(b)+'<span><strong>'+esc(b.title)+'</strong><small>'+esc(b.author)+'</small></span></label>').join(''):'<p class="muted">Add books to your library first.</p>')+'</div>'+(editing?'<div class="list-order-controls"><span class="muted">List order</span><button class="secondary" type="button" data-move-list="-1" data-list-id="'+esc(list.id)+'" '+(data.lists.indexOf(list)===0?'disabled':'')+'>Move earlier</button><button class="secondary" type="button" data-move-list="1" data-list-id="'+esc(list.id)+'" '+(data.lists.indexOf(list)===data.lists.length-1?'disabled':'')+'>Move later</button></div>':'')+'<div class="modal-actions">'+(editing?'<button type="button" class="secondary danger" data-delete-list="'+esc(list.id)+'">Delete list</button>':'')+'<button type="button" class="secondary" data-close>Cancel</button><button class="primary">Save list</button></div></form>');
 $('#listForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),name=String(f.get('name')||'').trim();if(!name)return;const next={id:list?.id||uid(),name,bookIds:f.getAll('books')};if(editing)data.lists=data.lists.map(l=>l.id===next.id?next:l);else data.lists.push(next);persist();close();render();toast(editing?'List updated':'List created')}
}
function resetLibraryFilters(){filter='All books';formatFilter='All formats';term='';libraryExpanded=false}
function bookDetails(id){
 const b=data.books.find(x=>x.id===id);if(!b){close();return}
 selected=b.id;
 const notes=data.notes.filter(x=>x.bookId===b.id),words=data.words.filter(x=>x.bookId===b.id);
 const loc=b.format==='Audiobook'?formatTime(b.progress):'Page '+b.progress;
 const body='<div class="book-modal-hero">'+cover(b)+'<div class="bookbody">'+fmt(b)+'<p class="book-modal-author">'+esc(b.author)+'</p><p class="book-modal-status">'+esc(b.status)+'</p>'+loanBadge(b)+progress(b)+'<div class="detail-actions"><button class="primary" data-progress="'+esc(b.id)+'">Update progress</button><button class="secondary" data-edit-book="'+esc(b.id)+'">Edit book</button></div></div></div>'+
 '<section class="book-modal-section"><div class="section-head"><h3>Description '+(b.descriptionSource?'<small class="muted">'+esc(sourceName(b.descriptionSource))+'</small>':'')+'</h3><button class="textbtn" data-correct-metadata="'+esc(b.id)+'">Wrong cover or description</button></div>'+(b.description?'<p class="book-description">'+esc(b.description)+'</p>':'<p class="muted">No description available.</p>')+'</section>'+'<section class="book-modal-section"><div class="section-head"><h3>Notes <span class="muted">'+notes.length+'</span></h3><button class="textbtn" data-book-entry="note" data-book-id="'+esc(b.id)+'">＋ Add note</button></div>'+(notes.length?'<div class="book-modal-entries">'+notes.map(n=>'<button class="entry" data-edit-entry="'+esc(n.id)+'" data-entry-type="note"><small>'+esc(n.location||dateText(n.date))+'</small><p>'+esc(n.text)+'</p></button>').join('')+'</div>':'<p class="muted book-modal-empty">No notes for this book.</p>')+'</section>'+
 '<section class="book-modal-section"><div class="section-head"><h3>Vocabulary <span class="muted">'+words.length+'</span></h3>'+(b.status==='Reading'?'<button class="textbtn" data-book-entry="vocab" data-book-id="'+esc(b.id)+'">＋ Add word</button>':'')+'</div>'+(words.length?'<div class="book-modal-entries">'+words.map(w=>'<button class="entry" data-edit-entry="'+esc(w.id)+'" data-entry-type="vocab"><h3>'+esc(w.word)+'</h3>'+(w.page?'<small>Page '+esc(w.page)+'</small>':'')+'<p>'+esc(w.definition)+'</p></button>').join('')+'</div>':'<p class="muted book-modal-empty">No words collected for this book.</p>')+'</section>';
 modal(b.title,body,{kind:'book'});
}
function dismissModal(){if(selected&&$('#modal').dataset.kind!=='book'&&data.books.some(b=>b.id===selected)){bookDetails(selected);return}close()}
function finishBookAction(){const id=selected;render();if(id&&data.books.some(b=>b.id===id))bookDetails(id);else close()}
function render(){hideHeatTooltip();const before=motionBefore();nav();let html='';let books=data.books;let reading=books.filter(b=>b.status==='Reading');let finished=books.filter(b=>b.status==='Finished');if(page==='home'){html=dashboard()}
else if(page==='history'){html=historyPage()}
else if(page==='books'){html=libraryPage()}
else if(page==='note'){html=header('Notes','Thoughts, highlights, and reflections.','<button class="primary" data-new-entry="note">＋ Note</button>')+(data.notes.length?'<div class="note-list">'+data.notes.map(x=>'<article class="note-card"><div class="note-top"><span class="tag">'+esc(bookName(x.bookId))+'</span><button class="textbtn" data-edit-entry="'+esc(x.id)+'">Edit</button></div><p>'+esc(x.text)+'</p><small class="muted">'+esc((x.location?x.location+' · ':'')+dateText(x.date))+'</small></article>').join('')+'</div>':empty('No notes yet.'))}
else if(page==='vocab'){html=header('Vocabulary','Words worth remembering.','<button class="primary" data-new-entry="vocab">＋ Word</button>')+'<div class="vocab-search"><div class="vocab-search-field"><input type="search" id="vocabSearch" placeholder="Search vocabulary or type a word" aria-label="Search vocabulary or type a word" value="'+esc(vocabTerm)+'"><button class="secondary speak-search" type="button" data-speak-search '+(!vocabTerm.trim()?'disabled':'')+' title="Hear pronunciation" aria-label="Pronounce searched word">'+icon('speaker')+'<span>Pronounce</span></button></div></div><div id="vocabResults">'+vocabResults()+'</div>'}
else if(page==='settings'){html=header('Settings','Personalize and manage your library.')+'<div class="panel"><div class="settings-row"><div><h3>Account</h3><p>'+esc(cloudUser?.email||'')+'</p></div><button class="secondary" id="signOut">Sign out</button></div><div class="settings-row"><div><h3>Import library</h3><p>Import a Shelf JSON export into an empty account.</p></div><button class="secondary" id="importLibrary">Import</button><input id="importFile" type="file" accept="application/json,.json" hidden></div><div class="settings-row"><div><h3>Appearance</h3><p>Switch between light and dark.</p></div><button class="secondary" id="settingsTheme">Toggle theme</button></div><div class="settings-row"><div><h3>Accent color</h3><p>Personalize buttons, progress bars and reading activity.</p></div><div class="accent-control"><input type="color" id="accentPicker" aria-label="Custom accent color" value="'+esc(localStorage.getItem('chapter:accent')||'#5357b6')+'"><button class="secondary" id="resetAccent">Reset</button></div></div><div class="settings-row"><div><h3>Export library</h3><p>Download your books, lists, reading history, notes and vocabulary as JSON.</p></div><button class="secondary" id="export">Export</button></div><div class="settings-row"><div><h3>Demo data</h3><p>Remove sample books, reading updates and journal entries to start fresh.</p></div><button class="secondary danger" id="clearDemo">Remove samples</button></div><div class="settings-row"><div><h3>Storage</h3><p>Your library is stored in your Neon account.</p></div></div></div>'}

$('#content').dataset.page=page;$('#content').dataset.collection=page==='books'?(libraryList||''):'';$('#content').innerHTML=html;positionLibraryPill();motionAfter(before);if(page==='vocab'&&vocabTerm.trim())scheduleVocabLookup();}
function go(p){if(p==='books'){libraryList=null;resetLibraryFilters()}page=p;selected=null;render();window.scrollTo(0,0)}
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2500)}
// Keep the native date picker interactive while sizing the visible control ourselves.
// Mobile WebKit's intrinsic date-control size can otherwise exceed its CSS dimensions.
function compactDateFields(root){
 for(const input of root.querySelectorAll('input[type="date"]')){
  if(input.parentElement?.classList.contains('compact-date'))continue;
  const control=document.createElement('div');control.className='compact-date';
  const display=document.createElement('span');display.className='compact-date-value';display.setAttribute('aria-hidden','true');
  const glyph=document.createElement('span');glyph.className='compact-date-icon';glyph.setAttribute('aria-hidden','true');
  glyph.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>';
  input.before(control);control.append(display,glyph,input);
  const update=()=>{const value=input.value;display.textContent=value?new Date(value+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'Select date';control.classList.toggle('empty',!value)};
  input.addEventListener('input',update);input.addEventListener('change',update);update();
 }
}
let modalCloseTimer,modalFocusTimer,modalOrigin=null;
function modal(title,body,{kind='form'}={}){
 clearTimeout(modalCloseTimer);clearTimeout(modalFocusTimer);
 const overlay=$('#overlay'),panel=$('#modal'),wasOpen=!overlay.hidden&&!overlay.classList.contains('closing');
 if(!wasOpen){modalOrigin=document.activeElement} overlay.getAnimations?.().forEach(a=>a.cancel());panel.getAnimations?.().forEach(a=>a.cancel());overlay.classList.remove('closing');panel.dataset.kind=kind;panel.setAttribute('aria-labelledby','modalTitle');
 panel.innerHTML='<div class="modal-top"><h2 id="modalTitle">'+esc(title)+'</h2><button class="iconbtn" data-close aria-label="Close">'+icon('close')+'</button></div>'+body;
 compactDateFields(panel);
 overlay.hidden=false;panel.scrollTop=0;document.body.style.overflow='hidden';$('main').inert=true;
 if(!wasOpen){animateElement(overlay,[{opacity:0},{opacity:1}],{duration:160,easing:'ease-out'});animateElement(panel,[{transform:'translateY(10px) scale(.985)'},{transform:'translateY(0) scale(1)'}],{duration:220,easing:'cubic-bezier(.2,.75,.2,1)'})}
 modalFocusTimer=setTimeout(()=>{if(!overlay.hidden&&!overlay.classList.contains('closing'))(kind==='search'?panel.querySelector('#catalogQuery'):kind==='book'||kind==='preview'||matchMedia('(max-width:760px)').matches?panel.querySelector('[data-close]'):panel.querySelector('input,textarea,select')||panel.querySelector('[data-close]'))?.focus({preventScroll:true})},80);
}
function close(){
 stopSearch();previewBook=null;clearTimeout(modalCloseTimer);clearTimeout(modalFocusTimer);
 const overlay=$('#overlay');if(overlay.hidden)return;if(overlay.classList.contains('closing')){overlay.hidden=true;overlay.classList.remove('closing');overlay.getAnimations?.().forEach(a=>a.cancel());document.body.style.overflow='';$('main').inert=false;selected=null;modalOrigin=null;return}
 const formerId=selected;selected=null;const finish=()=>{overlay.hidden=true;overlay.classList.remove('closing');document.body.style.overflow='';$('main').inert=false;const target=modalOrigin?.isConnected?modalOrigin:(formerId?[...document.querySelectorAll('[data-detail]')].find(el=>el.dataset.detail===formerId):null);target?.focus({preventScroll:true});modalOrigin=null};
 if(!motionOK()){finish();return}
 overlay.classList.add('closing');animateElement(overlay,[{opacity:1},{opacity:0}],{duration:140,easing:'ease-in',fill:'forwards'});
 animateElement($('#modal'),[{transform:'translateY(0) scale(1)'},{transform:'translateY(5px) scale(.99)'}],{duration:140,easing:'ease-in'});
 modalCloseTimer=setTimeout(()=>{finish();overlay.getAnimations().forEach(a=>a.cancel())},140);
}

function applyAccent(){let raw=localStorage.getItem('chapter:accent');if(!raw||!/^#[0-9a-f]{6}$/i.test(raw)){for(const k of ['--accent','--soft','--on-accent','--heat-accent'])document.body.style.removeProperty(k);return}let rgb=[1,3,5].map(i=>parseInt(raw.slice(i,i+2),16));let dark=document.body.classList.contains('dark');let lum=a=>a.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);let bg=dark?[33,37,43]:[255,255,255],ratio=a=>(Math.max(lum(a),lum(bg))+.05)/(Math.min(lum(a),lum(bg))+.05);let chosen=rgb.slice();for(let i=0;i<35&&ratio(chosen)<4.5;i++)chosen=chosen.map(v=>Math.round(v*.9+(dark?255:0)*.1));let color='rgb('+chosen.join(',')+')';document.body.style.setProperty('--accent',color);document.body.style.setProperty('--heat-accent',color);document.body.style.setProperty('--soft','rgb('+rgb.map((v,i)=>Math.round(v*.15+bg[i]*.85)).join(',')+')');document.body.style.setProperty('--on-accent',lum(chosen)>.18?'#14201e':'white')}
function toggleTheme(){document.body.classList.toggle('dark');localStorage.setItem('chapter:theme',document.body.classList.contains('dark')?'dark':'light');applyAccent();nav();queueSync()}
if(localStorage.getItem('chapter:theme')==='dark'||(!localStorage.getItem('chapter:theme')&&matchMedia('(prefers-color-scheme: dark)').matches))document.body.classList.add('dark');
applyAccent();

const sourceName=s=>({hardcover:'Hardcover',google:'Google Books',custom:'Custom'})[s]||'';
function loanBadge(b){if(!b.isLibrary)return '';const late=b.returnDate&&b.returnDate<localDate();return '<span class="loan-badge'+(late?' overdue':'')+'">Library'+(b.returnDate?' · '+(late?'Overdue: ':'Due ')+esc(dateText(b.returnDate)):'')+'</span>'}
function plainDescription(s){const doc=new DOMParser().parseFromString(String(s||''),'text/html');doc.querySelectorAll('script,style').forEach(n=>n.remove());doc.querySelectorAll('p,br,li,div').forEach(n=>n.append('\n'));return (doc.body.textContent||'').trim().slice(0,30000)}
async function catalog(source,q,signal){const r=await searchBooks(q,source,signal);if(!r.ok)throw Error(sourceName(source)+' search unavailable');const res=await r.json();return (res.items||[]).map(i=>{const v=i.volumeInfo||{};const b=source==='hardcover'?{...i}:{title:v.title,author:v.authors?.join(', ')||'Unknown author',total:v.pageCount||0,image:v.imageLinks?.thumbnail||'',description:v.description||'',googleId:i.id,isbn:v.industryIdentifiers?.find(x=>x.type==='ISBN_13')?.identifier};return {...b,image:/^https?:\/\//i.test(b.image||'')?b.image.replace(/^http:/,'https:'):'',description:plainDescription(b.description),coverSource:b.image?source:'',descriptionSource:b.description?source:'',color:'#385e60'}}).filter(b=>b.title)}
let searchTimer,searchController,searchQuery='',searchState='idle',searchNotice='',previewBook=null;
const bookCache=new Map();
function stopSearch(){clearTimeout(searchTimer);searchController?.abort();pendingSearch++}
function openSearch(restore=false){
 stopSearch();selected=null;previewBook=null;
 if(!restore){searchResults=[];searchQuery='';searchState='idle';searchNotice=''}
 modal('Add a book','<form id="bookSearch" class="live-book-search"><div class="catalog-query"><input type="search" name="q" id="catalogQuery" aria-label="Search title author or ISBN" placeholder="Title, author or ISBN" autocomplete="off" maxlength="200" value="'+esc(searchQuery)+'"></div></form><div id="results" aria-live="polite"></div><div class="modal-actions"><button type="button" class="secondary" data-manual>Enter manually</button></div>',{kind:'search'});
 paintSearch();const form=$('#bookSearch');form.elements.q.addEventListener('input',()=>scheduleSearch());
 if(restore&&(searchState==='loading'||searchState==='partial'))scheduleSearch(true);
}
function paintSearch(){
 const el=$('#results');if(!el)return;
 const state=searchState;
 const list=searchResults.map((b,i)=>'<button type="button" class="catalog-result" data-result="'+i+'">'+cover(b)+'<div class="result-body"><h3>'+esc(b.title)+'</h3><p>'+esc(b.author)+'</p>'+(b.total?'<small class="muted">'+esc(b.total)+' pages</small>':'')+'</div><span class="catalog-chevron" aria-hidden="true">›</span></button>').join('');
 el.innerHTML=state==='idle'?'<p class="search-hint muted">Start typing to find a book.</p>':state==='error'?'<p class="search-hint muted">'+esc(searchNotice)+'</p><button type="button" class="secondary" data-retry-books>Try again</button>':list?list+(state==='partial'?'<p class="search-hint muted">Finding more results…</p>':''):state==='loading'||state==='partial'?'<p class="search-hint muted">Searching…</p>':'<p class="search-hint muted">No matches found. Try another title, author or ISBN.</p>';
}
function scheduleSearch(immediate=false){
 const form=$('#bookSearch');if(!form)return;stopSearch();
 searchQuery=form.elements.q.value;const q=searchQuery.trim();
 searchResults=[];searchNotice='';searchState=q.length<2?'idle':'loading';paintSearch();
 if(q.length>=2)searchTimer=setTimeout(()=>search(q),immediate?0:500);
}
async function cachedCatalog(source,q,signal){
 const key=source+':'+q.trim().toLowerCase();if(bookCache.has(key))return bookCache.get(key);
 const result=await catalog(source,q,signal);if(!signal?.aborted){if(bookCache.size>=60)bookCache.delete(bookCache.keys().next().value);bookCache.set(key,result)}return result;
}
// Both providers are queried automatically. Merge equivalent works while retaining the
// preferred Hardcover description and the identifiers needed to compare metadata later.
const catalogNorm=x=>String(x||'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
function sameCatalogBook(a,b){
 return Boolean((a.isbn&&b.isbn&&a.isbn===b.isbn)||(catalogNorm(a.title)&&catalogNorm(a.title)===catalogNorm(b.title)&&a.author&&b.author&&a.author!=='Unknown author'&&catalogNorm(a.author)===catalogNorm(b.author)));
}
function mergeCatalogResults(hardcover=[],google=[]){
 const merged=[];
 for(let i=0;i<Math.max(hardcover.length,google.length);i++){
  for(const incoming of [hardcover[i],google[i]]){
   if(!incoming)continue;
   const index=merged.findIndex(b=>sameCatalogBook(b,incoming));
   if(index<0){merged.push({...incoming});continue}
   const existing=merged[index],preferred=existing.hardcoverId?existing:incoming.hardcoverId?incoming:existing,other=preferred===existing?incoming:existing;
   merged[index]={...preferred,
    image:preferred.image||other.image,coverSource:preferred.image?preferred.coverSource:other.coverSource,
    description:preferred.description||other.description,descriptionSource:preferred.description?preferred.descriptionSource:other.descriptionSource,
    googleId:preferred.googleId||other.googleId,hardcoverId:preferred.hardcoverId||other.hardcoverId,
    isbn:preferred.isbn||other.isbn,total:preferred.total||other.total};
  }
 }
 return merged;
}
async function search(q){
 if(!$('#bookSearch'))return;const token=++pendingSearch;searchController?.abort();const controller=new AbortController();searchController=controller;
 const results={hardcover:[],google:[]};let finished=0,failed=0;
 const isCurrent=()=>token===pendingSearch&&!controller.signal.aborted&&$('#bookSearch');
 const run=async source=>{
  try{results[source]=await cachedCatalog(source,q,controller.signal)}catch(e){failed++}
  finally{
   finished++;
   if(isCurrent()){
    searchResults=mergeCatalogResults(results.hardcover,results.google);
    searchState=finished<2?'partial':failed===2?'error':'ready';
    searchNotice=failed===2?'Book search is unavailable. Try again or enter manually.':'';
    paintSearch();
   }
  }
 };
 await Promise.allSettled([run('hardcover'),run('google')]);
}
function catalogPreview(b){
 if(!b)return;stopSearch();previewBook=b;
 const draw=()=>{if(previewBook!==b)return;$('#modal').querySelector('#catalogPreviewDescription').innerHTML=b.description?'<p class="book-description">'+esc(b.description)+'</p><small class="muted">'+esc(sourceName(b.descriptionSource))+'</small>':'<p class="muted">No description available.</p>'};
 modal('Book details','<div class="catalog-preview-hero">'+cover(b)+'<div><h3>'+esc(b.title)+'</h3><p class="muted">'+esc(b.author)+'</p><p class="catalog-preview-meta">'+(b.total?esc(b.total)+' pages':'')+(b.isbn?' · ISBN '+esc(b.isbn):'')+'</p></div></div><section class="book-modal-section"><h3>Description</h3><div id="catalogPreviewDescription"></div></section><div class="modal-actions"><button class="secondary" data-back-search>Back to search</button><button class="primary" data-add-preview>Add to library</button></div>',{kind:'preview'});draw();
 if(b.googleId&&b.descriptionSource!=='hardcover'){
 const output=$('#catalogPreviewDescription');cachedCatalog('hardcover',b.isbn||b.title+' '+b.author).then(items=>{if(previewBook!==b||!output.isConnected)return;const match=items.find(x=>x.description&&sameCatalogBook(b,x));if(match){Object.assign(b,{description:match.description,descriptionSource:'hardcover',hardcoverId:match.hardcoverId});draw()}}).catch(()=>{})
 }
}
function encodeCover(blob){return new Promise((resolve,reject)=>{if(!blob||!blob.type.startsWith('image/')||blob.size>25*1024*1024){reject(Error('Choose an image smaller than 25 MB.'));return}const url=URL.createObjectURL(blob),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);try{const scale=Math.min(1,640/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);let result=c.toDataURL('image/jpeg',.84);if(result.length>250000)result=c.toDataURL('image/jpeg',.5);if(result.length>250000)throw Error('Image is too large.');resolve(result)}catch(e){reject(e)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('This image could not be opened.'))};img.src=url})}
// Book settings never render or submit catalog metadata. Corrections are a separate workflow.
function bookForm(b={},edit=false){
 const manual=!edit&&!b.title;
 const identity=manual?'<label class="field-label" for="title">Title</label><input id="title" name="title" required><label class="field-label" for="author">Author</label><input id="author" name="author" required>':'<p class="book-settings-name">'+esc(b.title)+(b.author?'<span>'+esc(b.author)+'</span>':'')+'</p>';
 modal(edit?'Edit book':'Add book','<form id="bookForm">'+identity+'<div class="form-grid"><div><label class="field-label" for="bookFormat">Format</label><select name="format" id="bookFormat"><option '+(b.format!=='Audiobook'?'selected':'')+'>Physical</option><option '+(b.format==='Audiobook'?'selected':'')+'>Audiobook</option></select></div><div><label class="field-label" for="bookStatus">Status</label><select name="status" id="bookStatus">'+['Want to read','Reading','Finished'].map(s=>'<option '+(s===(b.status||'Want to read')?'selected':'')+'>'+s+'</option>').join('')+'</select></div></div><label class="field-label" id="totalLabel" for="bookTotal">'+(b.format==='Audiobook'?'Total duration (minutes)':'Total pages')+'</label><input id="bookTotal" name="total" type="number" min="1" step="1" required value="'+esc(b.total||'')+'"><section class="book-loan-settings"><label class="loan-check"><input type="checkbox" name="isLibrary" '+(b.isLibrary?'checked':'')+' '+(!metadataAvailable?'disabled':'')+'> Library book</label><div id="returnField" '+(b.isLibrary?'':'hidden')+'><label class="field-label" for="returnDate">Return date</label><input type="date" id="returnDate" name="returnDate" value="'+esc(b.returnDate||'')+'"></div></section><div class="modal-actions book-settings-actions">'+(edit?'<button type="button" class="textbtn danger book-delete" data-delete-book="'+esc(b.id)+'">Delete book</button>':'')+'<button type="button" class="secondary" data-close>Cancel</button><button class="primary">'+(edit?'Save changes':'Add book')+'</button></div></form>',{kind:'book-settings'});
 const form=$('#bookForm'),save=form.querySelector('button.primary');
 const syncLoan=()=>{form.querySelector('#returnField').hidden=!form.elements.isLibrary.checked;form.elements.returnDate.disabled=!metadataAvailable||!form.elements.isLibrary.checked};
 form.elements.isLibrary.onchange=syncLoan;syncLoan();
 form.elements.format.onchange=e=>{form.querySelector('#totalLabel').textContent=e.target.value==='Audiobook'?'Total duration (minutes)':'Total pages';form.elements.total.value=e.target.value===b.format?b.total||'':''};
 let initial={...b};
 // Keep Hardcover the preferred summary for newly added catalog books.
 if(!edit&&metadataAvailable&&b.googleId&&b.descriptionSource!=='hardcover'){
  save.disabled=true;cachedCatalog('hardcover',b.isbn||b.title+' '+b.author).then(items=>{const match=items.find(x=>sameCatalogBook(b,x)&&x.description);if(match)initial={...initial,description:match.description,descriptionSource:'hardcover',hardcoverId:match.hardcoverId}}).catch(()=>{}).finally(()=>{if(form.isConnected)save.disabled=false});
 }
 form.onsubmit=e=>{
  e.preventDefault();if(save.disabled)return;
  const f=new FormData(form),total=Number(f.get('total')),status=f.get('status'),format=f.get('format');
  const original=edit?data.books.find(x=>x.id===b.id):initial;if(!original)return;
  const title=manual?String(f.get('title')||'').trim():original.title,author=manual?String(f.get('author')||'').trim():original.author;if(!title||!author){toast('Enter a title and author.');return}
  const next={...original,id:original.id||uid(),title,author,format,total,status,progress:status==='Finished'?total:status==='Want to read'?0:Math.min(format===original.format?original.progress||0:0,total),color:original.color||'#385e60'};
  if(metadataAvailable){next.isLibrary=form.elements.isLibrary.checked;next.returnDate=next.isLibrary?form.elements.returnDate.value||null:null}
  if(edit){data.books=data.books.map(x=>x.id===original.id?next:x);if(next.format!==original.format||next.status!==original.status||next.progress!==original.progress)data.baselines[next.id]={date:today,progress:next.progress,status:next.status,format:next.format}}
  else{next.addedAt=localDate();data.books.unshift(next);const list=page==='books'&&data.lists.find(l=>l.id===libraryList);if(list)list.bookIds.push(next.id);if(next.progress>0)data.baselines[next.id]={date:today,progress:next.progress,status:next.status,format:next.format}}
  persist();render();bookDetails(next.id);toast(edit?'Book updated':'Book added')
 };
}
function correctionChoices(book,results){
 const match=(item,source)=>sameCatalogBook(book,item)||(source==='hardcover'&&book.hardcoverId&&item.hardcoverId===book.hardcoverId)||(source==='google'&&book.googleId&&item.googleId===book.googleId);
 const sets={cover:[{value:book.image||'',source:book.coverSource||'',item:null}],description:[{value:book.description||'',source:book.descriptionSource||'',item:null}]};
 for(const {source,items} of results){for(const item of items.filter(x=>match(x,source))){for(const [type,field] of [['cover','image'],['description','description']]){const value=item[field];if(value&&!sets[type].some(c=>c.value===value))sets[type].push({value,source,item})}}}
 return sets;
}
function applyCorrection(book,coverChoice,descriptionChoice){
 const next={...book};
 if(coverChoice){next.image=coverChoice.value;next.coverSource=coverChoice.source;if(coverChoice.item?.googleId)next.googleId=coverChoice.item.googleId;if(coverChoice.item?.hardcoverId)next.hardcoverId=coverChoice.item.hardcoverId}
 if(descriptionChoice){next.description=descriptionChoice.value;next.descriptionSource=descriptionChoice.source;if(descriptionChoice.item?.googleId)next.googleId=descriptionChoice.item.googleId;if(descriptionChoice.item?.hardcoverId)next.hardcoverId=descriptionChoice.item.hardcoverId}
 return next;
}
function correctBookMetadata(b){
 selected=b.id;
 modal('Wrong cover or description','<p class="book-settings-name">'+esc(b.title)+'</p><div class="correction-tabs" role="group" aria-label="Metadata to correct"><button type="button" class="active" data-correction-tab="cover" aria-pressed="true">Cover</button><button type="button" data-correction-tab="description" aria-pressed="false">Description</button></div><div class="correction-content"><div id="correctionPreview"></div><div class="correction-controls"><button class="secondary" type="button" id="correctionPrev" aria-label="Previous option">‹ Previous</button><span id="correctionCounter" class="muted" aria-live="polite"></span><button class="secondary" type="button" id="correctionNext" aria-label="Next option">Next ›</button></div><p id="correctionStatus" class="muted" role="status"></p><div id="customCoverTools"><div class="correction-custom"><button type="button" class="secondary" id="pasteCover">Paste image</button><label class="secondary metadata-file">Upload image<input type="file" id="coverFile" accept="image/*"></label><button type="button" class="textbtn" id="removeCover">Remove</button></div><div id="pasteBox" hidden><textarea id="pasteTarget" rows="1" placeholder="Paste image here" aria-label="Paste cover image here"></textarea></div><p id="coverMessage" class="muted" role="status"></p></div></div><div class="modal-actions"><button class="secondary" data-close>Cancel</button><button class="primary" id="saveCorrection" disabled>Save changes</button></div>',{kind:'book-correction'});
 const panel=$('#modal'),preview=$('#correctionPreview'),status=$('#correctionStatus'),msg=$('#coverMessage'),save=$('#saveCorrection'),pasteTarget=$('#pasteTarget'),tools=$('#customCoverTools');
 let tab='cover',sets=correctionChoices(b,[]),index={cover:0,description:0},loading=true,failed=false,uploading=false,revision=0;
 const isOpen=()=>preview.isConnected;
 const draw=()=>{
  if(!isOpen())return;
  const choices=sets[tab],choice=choices[index[tab]];
  for(const t of panel.querySelectorAll('[data-correction-tab]')){const active=t.dataset.correctionTab===tab;t.classList.toggle('active',active);t.setAttribute('aria-pressed',String(active))}
  tools.hidden=tab!=='cover';
  preview.innerHTML=tab==='cover'?'<div class="correction-cover">'+cover({...b,image:choice.value,coverSource:choice.source})+'</div>':'<div class="correction-description">'+esc(choice.value||'No description available.')+'</div>';
  const source=document.createElement('p');source.className='correction-source';source.textContent=[sourceName(choice.source)||'Current source',index[tab]===0?'Currently saved':'Alternative'].join(' · ');preview.append(source);
  $('#correctionCounter').textContent=(index[tab]+1)+' of '+choices.length;
  $('#correctionPrev').disabled=$('#correctionNext').disabled=choices.length<2||(tab==='description'&&!metadataAvailable);
  status.textContent=loading?'Finding alternatives…':tab==='description'&&!metadataAvailable?'Saving descriptions requires the metadata migration.':choices.length<2?(failed?'Could not load alternate sources.':'No alternatives found for this book.'):'';
  save.disabled=uploading||!(index.cover||index.description);
 };
 const step=n=>{index[tab]=(index[tab]+n+sets[tab].length)%sets[tab].length;draw()};
 panel.querySelectorAll('[data-correction-tab]').forEach(t=>t.onclick=()=>{tab=t.dataset.correctionTab;draw()});
 $('#correctionPrev').onclick=()=>step(-1);$('#correctionNext').onclick=()=>step(1);
 function chooseCustom(value){let i=sets.cover.findIndex(x=>x.value===value&&x.source==='custom');if(i<0){sets.cover.push({value,source:'custom',item:null});i=sets.cover.length-1}index.cover=i;tab='cover';draw()}
 async function setImage(blob){const n=++revision;uploading=true;msg.textContent='Preparing image…';draw();try{const value=await encodeCover(blob);if(!isOpen()||n!==revision)return;chooseCustom(value);msg.textContent='Image ready to save.'}catch(e){if(isOpen()&&n===revision)msg.textContent=e.message||'Unable to open image.'}finally{if(isOpen()&&n===revision){uploading=false;draw()}}}
 $('#coverFile').onchange=e=>{if(e.target.files[0])setImage(e.target.files[0])};
 pasteTarget.onpaste=e=>{const blob=Array.from(e.clipboardData?.items||[]).find(x=>x.type.startsWith('image/'))?.getAsFile();e.preventDefault();if(blob)setImage(blob);else msg.textContent='Copy the image, not its link.'};
 $('#pasteCover').onclick=async()=>{try{if(!navigator.clipboard?.read)throw Error();const items=await navigator.clipboard.read();if(!isOpen())return;for(const item of items){const type=item.types.find(t=>t.startsWith('image/'));if(type){await setImage(await item.getType(type));return}}msg.textContent='No image on the clipboard.'}catch{if(!isOpen())return;$('#pasteBox').hidden=false;pasteTarget.focus();msg.textContent='Paste into the box (long press on mobile or Ctrl/⌘ + V).'}};
 $('#removeCover').onclick=()=>{revision++;uploading=false;chooseCustom('');msg.textContent='Cover removed. Save changes to apply.'};
 save.onclick=()=>{const original=data.books.find(x=>x.id===b.id);if(!original||save.disabled)return;const next=applyCorrection(original,index.cover?sets.cover[index.cover]:null,metadataAvailable&&index.description?sets.description[index.description]:null);data.books=data.books.map(x=>x.id===b.id?next:x);persist();render();bookDetails(next.id);toast('Book details updated')};
 draw();
 Promise.allSettled(['hardcover','google'].map(source=>cachedCatalog(source,b.title+' '+b.author))).then(all=>{
  if(!isOpen())return;const sources=['hardcover','google'];failed=all.some(r=>r.status==='rejected');const fetched=correctionChoices(b,all.flatMap((r,i)=>r.status==='fulfilled'?[{source:sources[i],items:r.value}]:[]));
  // Preserve custom choices made while requests were pending.
  for(const type of ['cover','description']){const chosen=sets[type][index[type]];for(const option of sets[type].slice(1))if(!fetched[type].some(x=>x.value===option.value&&x.source===option.source))fetched[type].push(option);index[type]=Math.max(0,fetched[type].findIndex(x=>x.value===chosen.value&&x.source===chosen.source))}
  sets=fetched;loading=false;draw();
 });
}
function progressForm(b){modal('Update progress','<p class="muted">'+esc(b.title)+'</p><form id="progressForm"><label class="field-label">'+(b.format==='Audiobook'?'Current hours and minutes listened (HH:MM)':'Current page (of '+b.total+')')+'</label>'+progressInput(b)+'<p class="muted" style="font-size:13px;margin-top:7px">'+(b.format==='Audiobook'?'Total: '+formatTime(b.total):'')+'</p><label style="display:flex;align-items:center;gap:9px;margin-top:18px;font-size:14px"><input type="checkbox" name="finished" style="width:auto">Mark as finished</label><p id="progressError" class="danger"></p><div class="modal-actions"><button type="button" class="secondary" data-close>Cancel</button><button class="primary">Save progress</button></div></form>');$('#progressForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);let n=f.get('finished')?b.total:positionValue(b,f.get('position'));if(!Number.isInteger(n)||n<0||n>b.total){$('#progressError').textContent='Enter a valid position within the book’s total length.';return}e.target.elements.position.blur();saveUpdate(b,n);finishBookAction();toast('Progress updated')}}
function entryForm(type,x={}){let notes=type==='note',arr=notes?data.notes:data.words;
const chosenId=x.bookId??selected??'',eligibleBooks=notes?data.books:data.books.filter(b=>b.status==='Reading'||(x.id&&b.id===x.bookId));
const chosen=eligibleBooks.find(b=>b.id===chosenId),pageValue=x.page||(!x.id&&chosen?.format==='Physical'?(/^Page ([1-9][0-9]*)$/.exec(x.location||'')?.[1]||''):'');
modal(x.id?'Edit '+(notes?'note':'word'):'New '+(notes?'note':'word'),'<form id="entryForm"><label class="field-label">Book</label><select name="bookId"><option value="">General</option>'+eligibleBooks.map(b=>'<option value="'+esc(b.id)+'" '+(chosen?.id===b.id?'selected':'')+'>'+esc(b.title+(!notes&&b.status!=='Reading'?' (previously linked)':''))+'</option>').join('')+'</select>'+(notes?'<label class="field-label">Location (optional)</label><input name="location" placeholder="Page 84 or 2h 13m" value="'+esc(x.location)+'"><label class="field-label">Note</label><textarea name="text" required placeholder="Write your thoughts…">'+esc(x.text)+'</textarea>':'<div id="vocabPageField" '+(chosen?.format==='Physical'?'':'hidden')+'><label class="field-label" for="vocabPageInput">Page (optional)</label><input id="vocabPageInput" name="page" type="number" inputmode="numeric" min="1" step="1" placeholder="Page number" value="'+esc(pageValue)+'" '+(chosen?.format==='Physical'?'':'disabled')+'></div><label class="field-label" for="vocabWordInput">Word</label><div class="word-input"><input id="vocabWordInput" name="word" required '+(x.id?'readonly':'')+' value="'+esc(x.word)+'"><button type="button" class="iconbtn" aria-label="Pronounce word" title="Pronounce word" data-speak-input>'+icon('speaker')+'</button></div><div class="definition-heading"><label class="field-label" for="definitionInput">Definition</label>'+(x.id?'':'<button type="button" class="textbtn" data-lookup-word>Look up</button>')+'</div><p class="dict-status" id="definitionLookupStatus" role="status">Enter a word to look up its definition.</p>'+(x.id?'<div class="saved-definition">'+esc(x.definition)+'</div>':'')+'<input type="hidden" id="definitionInput" name="definition" value="'+esc(x.definition)+'"><div id="definitionChoices"></div><label class="field-label">Context (optional)</label><textarea name="context">'+esc(x.context)+'</textarea>')+'<div class="modal-actions">'+(x.id?'<button class="secondary danger" type="button" data-delete-entry="'+x.id+'" data-entry-type="'+type+'">Delete</button>':'')+'<button type="button" class="secondary" data-close>Cancel</button><button class="primary">Save</button></div></form>');if(!notes){const form=$('#entryForm'),pageField=$('#vocabPageField'),pageInput=$('#vocabPageInput');form.elements.bookId.addEventListener('change',()=>{const b=eligibleBooks.find(b=>b.id===form.elements.bookId.value);const show=b?.format==='Physical';pageField.hidden=!show;pageInput.disabled=!show;pageInput.value='';});setupWordLookup(form,!!x.id);}$('#entryForm').onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));delete f.dictionaryMeaning;if(!notes){const b=data.books.find(b=>b.id===f.bookId);if(f.bookId&&(!b||(b.status!=='Reading'&&!(x.id&&x.bookId===b.id)))){toast('Choose a book you are currently reading, or General.');return}if(b?.format==='Physical'&&f.page){const n=Number(f.page);if(!Number.isSafeInteger(n)||n<1){toast('Enter a valid page number.');return}f.page=n}else delete f.page;if(x.id){f.word=x.word;f.definition=x.definition}else if(!f.definition||!dictionaryCache.get(dictKey(f.word))?.meanings.some(m=>m.definition===f.definition)){toast('Choose a dictionary definition first.');return}}const y={...f,id:x.id||uid(),date:x.date||localDate()};if(x.id){arr.splice(arr.findIndex(a=>a.id===x.id),1,y)}else arr.unshift(y);if(!notes&&!x.id&&page==='vocab')vocabTerm='';persist();finishBookAction();toast(notes?'Note saved':'Word saved')}}
document.addEventListener('click',e=>{let t=e.target.closest('button');if(!t){if(e.target===$('#overlay'))dismissModal();return}let d=t.dataset;if(t.id==='settingsNav'){go(page==='settings'?'home':'settings');return}if('newList'in d)listForm();else if(d.editList){const l=data.lists.find(x=>x.id===d.editList);if(l)listForm(l)}else if(d.openList){libraryList=d.openList;resetLibraryFilters();page='books';render();window.scrollTo(0,0)}else if('clearList'in d){libraryList=null;resetLibraryFilters();render();window.scrollTo(0,0)}else if('expandLibrary'in d){libraryExpanded=!libraryExpanded;render()}else if(d.deleteList){if(confirm('Delete this list? The books will remain in your library.')){data.lists=data.lists.filter(l=>l.id!==d.deleteList);if(libraryList===d.deleteList)libraryList=null;persist();close();render();toast('List deleted')}}else if(d.moveList){const i=data.lists.findIndex(l=>l.id===d.listId),j=i+Number(d.moveList);if(i>=0&&j>=0&&j<data.lists.length){const draft=new FormData($('#listForm'));[data.lists[i],data.lists[j]]=[data.lists[j],data.lists[i]];persist();render();listForm(data.lists[j]);$('#listName').value=draft.get('name');for(const box of $('#listForm').querySelectorAll('input[name=books]'))box.checked=draft.getAll('books').includes(box.value);toast('List moved')}}else if(d.stepPosition){const form=t.closest('.inline-progress'),b=data.books.find(x=>x.id===form?.dataset.inlineProgress);if(b){let n=positionValue(b,form.elements.position.value);if(!Number.isInteger(n))n=b.progress;n=Math.max(0,Math.min(b.total,n+Number(d.stepPosition)));form.elements.position.value=b.format==='Audiobook'?timeInput(n):n}}else if(d.bookEntry){const b=data.books.find(x=>x.id===d.bookId);if(b)entryForm(d.bookEntry,{bookId:b.id,location:b.format==='Audiobook'?formatTime(b.progress):'Page '+b.progress})}else if('logToday'in d){historyMonth=null;historyDate=null;historyForm()}else if('speakWord'in d){speakWord(d.speakWord,t)}else if('speakSearch'in d){speakWord($('#vocabSearch')?.value,t)}else if('speakInput'in d){speakWord($('#entryForm')?.elements.word?.value,t)}else if('retryLookup'in d){scheduleVocabLookup(true)}else if('saveQuery'in d){let def=vocabLookup.key===dictKey(vocabTerm)?vocabLookup.entry?.meanings[0]?.definition:'';entryForm('vocab',{word:vocabTerm.trim(),definition:def||'',dictionaryPrefill:!!def})}else if(d.page){historyMonth=null;historyDate=null;go(d.page)}else if('history'in d||d.heatDate){historyDate=d.heatDate||null;historyMonth=historyDate?.slice(0,7)||null;page='history';render();window.scrollTo(0,0)}else if('newHistory'in d)historyForm();else if(d.editHistory){historyForm(data.updates.find(u=>u.id===d.editHistory))}else if(d.deleteHistory){if(confirm('Delete this reading update?')){let old=data.updates.find(u=>u.id===d.deleteHistory);data.updates=data.updates.filter(u=>u.id!==d.deleteHistory);let b=data.books.find(b=>b.id===old.bookId);if(b)recompute(b);persist();close();render();toast('Reading update deleted')}}else if(t.id==='resetAccent'){localStorage.removeItem('chapter:accent');applyAccent();render();queueSync();toast('Accent reset')}else if(t.id==='addBtn'||'add'in d)openSearch();else if(t.id==='themeBtn'||t.id==='settingsTheme')toggleTheme();else if('close'in d)dismissModal();else if(d.filter){filter=d.filter;libraryExpanded=false;render()}else if(d.detail){bookDetails(d.detail)}else if('manual'in d){stopSearch();bookForm()}else if('result'in d)catalogPreview(searchResults[Number(d.result)]);else if('backSearch'in d)openSearch(true);else if('addPreview'in d&&previewBook){const b=previewBook;previewBook=null;bookForm(b)}else if('retryBooks'in d)scheduleSearch(true);else if(d.progress)progressForm(data.books.find(b=>b.id===d.progress));else if(d.correctMetadata){const b=data.books.find(x=>x.id===d.correctMetadata);if(b)correctBookMetadata(b)}else if(d.editBook)bookForm(data.books.find(b=>b.id===d.editBook),true);else if(d.newEntry)entryForm(d.newEntry);else if(d.editEntry){let type=d.entryType||page;entryForm(type,(type==='note'?data.notes:data.words).find(x=>x.id===d.editEntry))}else if(d.deleteEntry){if(confirm('Delete this entry?')){let key=d.entryType==='note'?'notes':'words';data[key]=data[key].filter(x=>x.id!==d.deleteEntry);persist();finishBookAction();toast('Entry deleted')}}else if(d.deleteBook){if(confirm('Delete this book and its notes and vocabulary?')){data.books=data.books.filter(b=>b.id!==d.deleteBook);data.updates=data.updates.filter(u=>u.bookId!==d.deleteBook);delete data.baselines[d.deleteBook];data.notes=data.notes.filter(b=>b.bookId!==d.deleteBook);data.words=data.words.filter(b=>b.bookId!==d.deleteBook);persist();close();render();toast('Book deleted')}}else if(t.id==='clearDemo'){if(confirm('Remove all sample books and sample entries? Your own additions will stay.')){data.books=data.books.filter(x=>!seed.books.some(b=>b.id===x.id));data.updates=data.updates.filter(u=>data.books.some(b=>b.id===u.bookId)&&!u.demo);for(let id of Object.keys(data.baselines))if(!data.books.some(b=>b.id===id))delete data.baselines[id];data.notes=data.notes.filter(x=>!seed.notes.some(n=>n.id===x.id));data.words=data.words.filter(x=>!seed.words.some(w=>w.id===x.id));persist();render();toast('Samples removed')}}else if(t.id==='export'){downloadLibrary()}else if(t.id==='signOut'){void signOutCloud()}else if(t.id==='importLibrary'){$('#importFile').click()}});
document.addEventListener('submit',e=>{if(e.target.matches('.inline-progress')){e.preventDefault();let b=data.books.find(x=>x.id===e.target.dataset.inlineProgress),n=positionValue(b,e.target.elements.position.value);if(!Number.isInteger(n)||n<0||n>b.total){e.target.querySelector('.inline-error').textContent=b.format==='Audiobook'?'Use HH:MM, no more than the total duration.':'Enter a valid page number.';return}if(n===b.progress){toast('Progress is unchanged');return}e.target.elements.position.blur();saveUpdate(b,n);render();toast('Progress updated');return}if(e.target.id==='bookSearch'){e.preventDefault();scheduleSearch(true)}});
document.addEventListener('input',e=>{if(e.target.id==='vocabSearch'){vocabTerm=e.target.value;$('[data-speak-search]').disabled=!vocabTerm.trim();scheduleVocabLookup()}if(e.target.id==='accentPicker'){localStorage.setItem('chapter:accent',e.target.value);applyAccent()}if(e.target.id==='librarySearch'){let p=e.target.selectionStart;term=e.target.value;libraryExpanded=false;render();$('#librarySearch').focus();$('#librarySearch').setSelectionRange(p,p)}});
document.addEventListener('change',e=>{if(e.target.id==='importFile'){void importLibrary(e.target.files?.[0]);e.target.value=''}if(e.target.id==='accentPicker')queueSync();if(e.target.id==='formatFilter'){formatFilter=e.target.value;libraryExpanded=false;render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#overlay').hidden)dismissModal()});

// Account and synchronization controls. The existing journal UI renders only after authentication.
let cloudUser=null,cloudBaseline=null,cloudBusy=false,cloudDirty=false,cloudError='',cloudVersion=0;
const pref=()=>({theme:localStorage.getItem('chapter:theme')||'system',accent:localStorage.getItem('chapter:accent')});
const accountScreen=$('#accountScreen'),journal=$('main'),syncBar=$('#syncBar');
function showSync(){
  syncBar.hidden=!cloudUser||!cloudError;
  syncBar.querySelector('span').textContent=cloudError?'Not synced: '+cloudError:'';
  syncBar.querySelector('button').hidden=!cloudError;
}
function queueSync(){
  if(!cloudUser)return;
  cloudVersion++;cloudDirty=true;showSync();
  if(!cloudBusy)void flushSync();
}
async function flushSync(){
  if(!cloudUser||cloudBusy)return;
  cloudBusy=true;cloudError='';showSync();
  try{
    while(cloudDirty){
      const version=cloudVersion,user=cloudUser.id;
      const session=(await client.auth.getSession()).data;
      if(session?.user?.id!==user)throw new Error('Session expired. Export your changes before signing in again.');
      const target=rowsFor(data,pref(),user);
      await saveDiff(user,cloudBaseline,target);
      if(cloudUser?.id!==user)throw new Error('Account changed');
      cloudBaseline=target;
      if(cloudVersion===version)cloudDirty=false;
    }
  }catch(e){cloudError=e.message||'Please try again';}
  finally{cloudBusy=false;showSync();}
}
function setPrefs(settings){
  if(settings.theme==='system')localStorage.removeItem('chapter:theme');else localStorage.setItem('chapter:theme',settings.theme);
  if(settings.accent)localStorage.setItem('chapter:accent',settings.accent);else localStorage.removeItem('chapter:accent');
  document.body.classList.toggle('dark',settings.theme==='dark'||(settings.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches));applyAccent();
}
function downloadLibrary(source=data){
  const url=URL.createObjectURL(new Blob([JSON.stringify({...source,settings:pref()},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='shelf-library.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function showAccount(message='',mode='signin'){
  journal.hidden=true;syncBar.hidden=true;accountScreen.hidden=false;
  if(!configured){
    accountScreen.innerHTML='<div class="account-card"><h1>Shelf</h1><p>Connect Neon in Vercel to continue.</p><p class="muted">Set VITE_NEON_AUTH_URL and VITE_NEON_DATA_API_URL, then redeploy.</p><button class="secondary" id="legacyExport">Export existing browser library</button></div>';
    $('#legacyExport').onclick=exportLegacy;return;
  }
  const signup=mode==='signup';
  accountScreen.innerHTML='<div class="account-card"><span class="shelf-mark" aria-hidden="true"><i></i><i></i><i></i><b></b></span><h1>'+(signup?'Create your Shelf':'Welcome to Shelf')+'</h1><p class="muted">Your personal reading journal.</p><form id="accountForm">'+(signup?'<label class="field-label" for="accountName">Name</label><input id="accountName" name="name" required autocomplete="name">':'')+'<label class="field-label" for="accountEmail">Email</label><input id="accountEmail" name="email" type="email" required autocomplete="email"><label class="field-label" for="accountPassword">Password</label><input id="accountPassword" name="password" type="password" minlength="8" required autocomplete="'+(signup?'new-password':'current-password')+'"><p role="status" id="accountMessage" class="muted">'+esc(message)+'</p><button class="primary account-submit">'+(signup?'Create account':'Sign in')+'</button></form><button class="textbtn" id="accountSwitch">'+(signup?'Already have an account? Sign in':'Create account')+'</button><button class="textbtn" id="legacyExport">Export existing browser library</button></div>';
  $('#legacyExport').onclick=exportLegacy;
  $('#accountSwitch').onclick=()=>showAccount('',signup?'signin':'signup');
  $('#accountForm').onsubmit=async e=>{
    e.preventDefault();const form=e.target,fields=Object.fromEntries(new FormData(form)),btn=form.querySelector('button');btn.disabled=true;$('#accountMessage').textContent='Please wait…';
    try{
      if(signup)await client.auth.signUp.email({...fields,callbackURL:location.origin});
      else await client.auth.signIn.email(fields);
      const session=(await client.auth.getSession()).data;
      if(!session?.user){showAccount('Check your email to verify your account, then sign in.');return;}
      await enterCloud(session.user);
    }catch(error){$('#accountMessage').textContent=error.message||'Unable to sign in';btn.disabled=false;}
  };
}
function exportLegacy(){try{const raw=localStorage.getItem('chapter:v1');if(!raw){alert('No existing browser library found. Export from your original Shelf site if needed.');return;}downloadLibrary(JSON.parse(raw));}catch{alert('Unable to read the existing library.');}}
async function enterCloud(user){
  const remote=await loadLibrary(user.id);
  cloudUser=user;data=remote.data;cloudBaseline=remote.baseline;
  if(!remote.hasSettings)cloudBaseline.user_settings=[];
  setPrefs(remote.settings);
  page='home';selected=null;libraryList=null;accountScreen.hidden=true;journal.hidden=false;render();showSync();
}
async function startCloud(){
  if(!configured){showAccount();return;}
  accountScreen.innerHTML='<div class="account-card"><h1>Shelf</h1><p>Opening your library…</p></div>';
  try{const session=(await client.auth.getSession()).data;if(session?.user)await enterCloud(session.user);else showAccount();}
  catch(e){showAccount('Could not load your library: '+(e.message||'Check your Neon configuration.'));}
}
async function signOutCloud(){
  if(cloudDirty||cloudBusy){toast('Wait for changes to finish saving, or retry if a sync error appears, before signing out.');return;}
  try{await client.auth.signOut();location.reload();}catch(e){toast(e.message||'Sign out failed');}
}
function validateImport(raw){
  // An import is intentional, and only allowed into an empty account.
  const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v);
  const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v));
  const str=v=>typeof v==='string'&&v.trim().length>0;
  const num=v=>Number.isInteger(v)&&v>=0&&v<=2147483647;
  const fmt=v=>['Physical','Audiobook'].includes(v),state=v=>['Want to read','Reading','Finished'].includes(v);
  if(!raw||!Array.isArray(raw.books)||!Array.isArray(raw.notes)||!Array.isArray(raw.words))throw Error('Invalid Shelf export.');
  const d={books:raw.books,notes:raw.notes,words:raw.words,updates:raw.updates||[],lists:raw.lists||[],baselines:raw.baselines||{}};
  for(const arr of [d.books,d.notes,d.words,d.updates,d.lists]){
    if(!Array.isArray(arr)||arr.some(x=>!x||!validId(x.id))||new Set(arr.map(x=>x.id)).size!==arr.length)throw Error('Invalid or duplicate item IDs.');
  }
  const ids=new Set(d.books.map(b=>b.id)),linked=x=>!x.bookId||ids.has(x.bookId);
  if(d.books.some(b=>!str(b.title)||!str(b.author)||!fmt(b.format)||!state(b.status)||!num(b.total)||b.total<1||!num(b.progress)||b.progress>b.total||(b.color&&!/^#[0-9a-f]{6}$/i.test(b.color))||(b.returnDate&&!validDate(b.returnDate))))throw Error('Invalid book details.');
  if(d.updates.some(u=>!ids.has(u.bookId)||!fmt(u.format)||!num(u.progress)||!validDate(u.date)))throw Error('Invalid reading update.');
  if(d.notes.some(n=>!linked(n)||!str(n.text)||!validDate(n.date))||d.words.some(w=>!linked(w)||!str(w.word)||!str(w.definition)||!validDate(w.date)||(w.page!=null&&w.page!==''&&(!Number.isSafeInteger(Number(w.page))||Number(w.page)<1))))throw Error('Invalid notes or vocabulary.');
  if(d.lists.some(l=>!str(l.name)||l.name.trim().length>80||!Array.isArray(l.bookIds)||l.bookIds.some(id=>!ids.has(id))||new Set(l.bookIds).size!==l.bookIds.length))throw Error('Invalid collection.');
  for(const [id,b] of Object.entries(d.baselines))if(!ids.has(id)||!b||!validDate(b.date)||!num(b.progress)||!state(b.status)||!fmt(b.format))throw Error('Invalid progress baseline.');
  if(!raw.updates)for(const b of d.books)if(b.progress>0)d.baselines[b.id]={date:localDate(),progress:b.progress,status:b.status,format:b.format};
  return d;
}
async function importLibrary(file){
  if(!file||!cloudUser)return;
  if(cloudBusy||cloudDirty||data.books.length||data.notes.length||data.words.length||data.updates.length||data.lists.length){toast('Import requires an empty, synced library.');return;}
  try{
    const raw=JSON.parse(await file.text()),next=validateImport(raw);
    if(!confirm('Import '+next.books.length+' books and their reading history, notes, words and lists into your account?'))return;
    data=next;
    if(raw.settings&&['system','light','dark'].includes(raw.settings.theme)&&(!raw.settings.accent||/^#[0-9a-f]{6}$/i.test(raw.settings.accent)))setPrefs(raw.settings);
    persist();render();toast('Library imported; syncing to Neon.');
  }catch(e){toast(e.message||'Import failed');}
}
window.addEventListener('beforeunload',e=>{if(cloudDirty||cloudBusy){e.preventDefault();e.returnValue='';}});
window.addEventListener('online',()=>{if(cloudDirty&&!cloudBusy)void flushSync()});
window.addEventListener('focus',()=>{if(cloudDirty&&!cloudBusy&&!cloudError)void flushSync()});
$('#retrySync').onclick=()=>void flushSync();
void startCloud();
