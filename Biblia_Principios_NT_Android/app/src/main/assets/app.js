const BOOK_NAMES=window.BOOK_NAMES, NT_START=40, NT_END=66;
const ENCOURAGING_REFS=[[40,4,4],[40,5,6],[40,6,33],[40,7,7],[40,11,28],[40,22,37],[41,9,23],[42,1,37],[42,11,28],[42,15,20],[43,3,16],[43,5,39],[43,6,35],[43,8,12],[43,8,31],[43,8,32],[43,10,10],[43,14,6],[43,14,27],[43,15,5],[43,16,33],[43,17,17],[44,1,8],[44,17,11],[45,5,1],[45,8,1],[45,8,28],[45,8,38],[45,10,17],[45,12,2],[45,15,4],[46,10,13],[46,13,13],[47,5,17],[47,12,9],[48,5,22],[48,5,23],[49,2,10],[49,3,20],[49,6,10],[50,4,6],[50,4,7],[50,4,8],[50,4,13],[51,3,16],[51,3,23],[52,5,16],[52,5,18],[53,3,13],[55,1,7],[55,3,16],[55,3,17],[58,4,12],[58,10,24],[58,11,1],[58,12,2],[59,1,5],[59,1,22],[60,5,7],[61,1,5],[62,4,19],[62,5,14],[66,21,4],[66,22,20]];
const state={bible:null,progress:{books:{},completions:[],lastRead:null,daily:{}},book:40,chapter:1,verse:null,dailyRef:null};
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
function localDate(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function fmtDate(x){if(!x)return'';const [y,m,d]=x.split('-');return `${d}/${m}/${y}`}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2300)}
async function fetchJSON(url,opts={}){const r=await fetch(url,opts);if(!r.ok)throw new Error(`${r.status}`);return r.json()}
function openBibleDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('BibliaPrincipiosNT',1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('data'))db.createObjectStore('data')};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function idbGet(key){const db=await openBibleDB();return new Promise((resolve,reject)=>{const tx=db.transaction('data','readonly');const req=tx.objectStore('data').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function idbSet(key,val){const db=await openBibleDB();return new Promise((resolve,reject)=>{const tx=db.transaction('data','readwrite');tx.objectStore('data').put(val,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}
async function loadBible(){
  if(window.EMBEDDED_BIBLE?.books){
    state.bible=window.EMBEDDED_BIBLE;
    $('#bibleStatus').textContent='✓ RVR1960 incluida';
    $('#bibleStatus').classList.add('ok');
    return true;
  }
  $('#bibleStatus').textContent='No se pudo cargar la Biblia';
  return false;
}
async function loadProgress(){try{const raw=localStorage.getItem('biblia_principios_nt_progress_v1');state.progress=raw?JSON.parse(raw):{books:{},completions:[],lastRead:null,daily:{}}}catch(e){state.progress={books:{},completions:[],lastRead:null,daily:{}}}state.progress.books||={};state.progress.completions||=[];state.progress.daily||={};if(state.progress.lastRead?.book<NT_START)state.progress.lastRead=null}
async function saveProgress(){try{localStorage.setItem('biblia_principios_nt_progress_v1',JSON.stringify(state.progress))}catch(e){}if(state.bible){renderHome();renderProgress();updateChapterProgress()}}
function showSetup(){ $('#setupModal').classList.remove('hidden') }
function hideSetup(){ $('#setupModal').classList.add('hidden') }
async function importBibleFile(){const f=$('#bibleFileInput').files?.[0];const m=$('#setupMessage');if(!f){m.textContent='Selecciona primero el archivo rv1960.json.';return}try{m.textContent='Cargando Biblia…';const txt=await f.text();const b=JSON.parse(txt);if(!b?.books)throw new Error('Formato no reconocido');state.bible=b;await idbSet('bible',b);$('#bibleStatus').textContent='✓ RVR1960 cargada';$('#bibleStatus').classList.add('ok');hideSetup();await finishStart();toast('Biblia guardada en este teléfono')}catch(e){m.textContent='No pude leer ese archivo. Selecciona el rv1960.json correcto.'}}
function bookState(b){if(!state.progress.books[b])state.progress.books[b]={read:{},cycle:1,started:localDate()};return state.progress.books[b]}
function chapterVerses(){return state.bible?.books?.[state.book]?.[state.chapter]||[]}
function getVerse(b,c,v){return (state.bible?.books?.[b]?.[c]||[]).find(x=>+x.verse===+v)}
function ntStats(){let total=0,read=0,booksDone=0;for(let b=NT_START;b<=NT_END;b++){const chapters=state.bible?.books?.[b];if(!chapters)continue;const t=Object.keys(chapters).length;const r=Object.keys(state.progress.books?.[b]?.read||{}).filter(k=>chapters[k]).length;total+=t;read+=Math.min(t,r);if(t&&r===t)booksDone++}return{total,read,booksDone,percent:total?Math.round(read/total*100):0}}
function initControls(){const b=$('#bookSelect');b.innerHTML='';for(let i=NT_START;i<=NT_END;i++){if(!state.bible?.books?.[i])continue;const o=document.createElement('option');o.value=i;o.textContent=BOOK_NAMES[i-1];b.appendChild(o)}if(state.book<NT_START||state.book>NT_END||!state.bible?.books?.[state.book])state.book=40;b.value=state.book;fillChapters()}
function fillChapters(){const s=$('#chapterSelect');s.innerHTML='';const chapters=state.bible?.books?.[state.book]||{};for(const n of Object.keys(chapters).sort((a,b)=>+a-+b)){const o=document.createElement('option');o.value=n;o.textContent=`Capítulo ${n}`;s.appendChild(o)}if(!chapters[state.chapter])state.chapter=+s.options[0]?.value||1;s.value=state.chapter}
function renderChapter(){
 $('#chapterTitle').textContent=`${BOOK_NAMES[state.book-1]} ${state.chapter}`;
 const box=$('#verses');box.innerHTML='';
 for(const v of chapterVerses()){
   const arr=window.getVersePrinciples(state.book,state.chapter,v),has=arr.length>0;
   const d=document.createElement('div');d.className=`verse${state.verse===v.verse?' selected':''}${has?' has-principle':''}`;d.dataset.verse=v.verse;
   d.innerHTML=`<span class="verse-num">${v.verse}</span><span>${esc(v.text)}</span>${has?`<span class="principle-badge">${arr.length}</span>`:''}`;
   d.onclick=()=>{state.verse=(state.verse===v.verse?null:v.verse);renderVerseSelection();renderPrinciples()};box.appendChild(d);
 }
 updateChapterProgress();renderPrinciples();
}
function renderVerseSelection(){$$('.verse').forEach(x=>x.classList.toggle('selected',+x.dataset.verse===+state.verse))}
function renderPrinciples(){
 const c=$('#principleContent');c.innerHTML='';let arr=[];
 if(state.verse){const v=getVerse(state.book,state.chapter,state.verse);arr=window.getVersePrinciples(state.book,state.chapter,v);$('#principleTitle').textContent=`Principios del versículo (${arr.length})`;$('#principleRef').textContent=`${BOOK_NAMES[state.book-1]} ${state.chapter}:${state.verse}`;if(!arr.length){c.innerHTML='<div class="empty">Sin principio destacado en este versículo. Continúa leyendo el pasaje completo.</div>';return}}
 else{arr=window.getChapterPrinciples(state.book,state.chapter,chapterVerses());$('#principleTitle').textContent=`Principios del capítulo (${arr.length})`;$('#principleRef').textContent=`${BOOK_NAMES[state.book-1]} ${state.chapter}`;if(!arr.length){c.innerHTML='<div class="empty">No se encontró un principio suficientemente claro para destacar.</div>';return}}
 for(const p of arr)c.appendChild(principleNode(p));
}
function principleNode(p){const d=document.createElement('div');d.className='principle-item';d.innerHTML=`<h3>${esc(p.title)}</h3><p>${esc(p.text)}</p><span class="source">${(p.refs||[]).map(esc).join(' • ')}</span>`;return d}
function markChapter(read=true){const bs=bookState(state.book),k=String(state.chapter);if(read)bs.read[k]=localDate();else delete bs.read[k];state.progress.lastRead={book:state.book,chapter:state.chapter,date:localDate()};const t=Object.keys(state.bible.books[state.book]).length,r=Object.keys(bs.read).filter(k=>state.bible.books[state.book][k]).length;if(read&&r===t){const exists=state.progress.completions.some(x=>x.book===state.book&&x.cycle===bs.cycle);if(!exists){state.progress.completions.push({book:state.book,cycle:bs.cycle,date:localDate(),started:bs.started||null});toast(`¡${BOOK_NAMES[state.book-1]} terminado! Fecha guardada.`)}}saveProgress();renderChapter()}
function restartBook(b){const bs=bookState(b);bs.cycle=(bs.cycle||1)+1;bs.read={};bs.started=localDate();state.progress.lastRead={book:b,chapter:1,date:localDate()};saveProgress();toast(`Nueva lectura de ${BOOK_NAMES[b-1]} iniciada`)}
function updateChapterProgress(){if(!state.bible)return;const bs=bookState(state.book),chapters=state.bible.books[state.book],t=Object.keys(chapters).length,r=Object.keys(bs.read||{}).filter(k=>chapters[k]).length,when=bs.read?.[String(state.chapter)];$('#chapterProgressMini').innerHTML=`Lectura ${bs.cycle||1}<br>${r} de ${t} capítulos (${Math.round(r/t*100)}%).<br>${when?`✓ Este capítulo: ${fmtDate(when)}`:'Este capítulo aún no está marcado.'}`}
function ntCompletions(){return state.progress.completions.filter(x=>x.book>=NT_START&&x.book<=NT_END)}
function renderHome(){if(!state.bible)return;const s=ntStats();$('#homePercent').textContent=s.percent;$('#homeProgressBar').style.width=s.percent+'%';$('#homeChaptersDone').textContent=s.read;$('#homeBooksDone').textContent=s.booksDone;$('#homeCompletions').textContent=ntCompletions().length;
 const p=state.progress;if(p.lastRead&&p.lastRead.book>=NT_START){const b=p.lastRead.book,chapters=state.bible.books[b],bs=bookState(b),total=Object.keys(chapters).length;let next=1;for(let i=1;i<=total;i++){if(!bs.read?.[String(i)]){next=i;break}else next=Math.min(total,i)}$('#continueTitle').textContent=`${BOOK_NAMES[b-1]} ${next}`;$('#continueSubtitle').textContent=`Lectura ${bs.cycle||1} • ${Object.keys(bs.read).filter(k=>chapters[k]).length}/${total} capítulos leídos.`;$('#continueBtn').disabled=false;$('#continueBtn').onclick=()=>goToBible(b,next)}else{$('#continueBtn').disabled=true}
 const recent=[...ntCompletions()].reverse().slice(0,7);$('#recentCompletions').innerHTML=recent.length?recent.map(x=>`<div class="row"><span>${BOOK_NAMES[x.book-1]} <small>lectura ${x.cycle}</small></span><strong>${fmtDate(x.date)}</strong></div>`).join(''):'<div class="empty">Aún no hay libros terminados.</div>';
}
function renderProgress(){if(!state.bible)return;const s=ntStats();$('#readingPercent').textContent=s.percent+'%';$('#readingCount').textContent=`${s.read}/${s.total} capítulos`;$('#readingBooks').textContent=`${s.booksDone}/27`;$('#readingCompletions').textContent=ntCompletions().length;
 const box=$('#booksProgress');box.innerHTML='';for(let b=NT_START;b<=NT_END;b++){if(!state.bible.books[b])continue;const chapters=state.bible.books[b],t=Object.keys(chapters).length,bs=bookState(b),r=Object.keys(bs.read||{}).filter(k=>chapters[k]).length,pct=Math.round(r/t*100),hist=ntCompletions().filter(x=>x.book===b);const d=document.createElement('div');d.className='book-progress-card';d.innerHTML=`<div class="book-title-row"><h3>${BOOK_NAMES[b-1]}</h3><strong>${pct}%</strong></div><div class="book-meta">Lectura ${bs.cycle||1} • ${r}/${t} capítulos${hist.length?` • terminado ${hist.length} ${hist.length===1?'vez':'veces'}`:''}</div><div class="tiny-progress"><div style="width:${pct}%"></div></div><div class="book-actions"><button class="btn ghost" data-open="${b}">Abrir</button>${r===t?`<button class="btn primary" data-restart="${b}">Nueva lectura</button>`:''}${hist.length?`<button class="btn ghost" data-history="${b}">Historial</button>`:''}</div>`;box.appendChild(d)}
 $$('[data-open]').forEach(x=>x.onclick=()=>goToBible(+x.dataset.open,1));$$('[data-restart]').forEach(x=>x.onclick=()=>restartBook(+x.dataset.restart));$$('[data-history]').forEach(x=>x.onclick=()=>showHistory(+x.dataset.history));
}
function showHistory(b){const a=ntCompletions().filter(x=>x.book===b);showModal(`<div class="eyebrow">HISTORIAL DE LECTURAS</div><h2>${BOOK_NAMES[b-1]}</h2>${a.map(x=>`<div class="history-row"><strong>Lectura ${x.cycle}</strong><div>Inicio: ${x.started?fmtDate(x.started):'No registrado'}</div><div>Terminado: ${fmtDate(x.date)}</div></div>`).join('')}`)}
function showModal(html){$('#modalContent').innerHTML=html;$('#modal').classList.remove('hidden')}
function closeModal(){$('#modal').classList.add('hidden')}
async function ensureDaily(force=false){const d=state.progress.daily||{};if(!force&&d.date===localDate()&&d.ref&&d.ref.book>=NT_START){state.dailyRef=d.ref;return renderDaily()}let pool=ENCOURAGING_REFS.filter(r=>getVerse(...r));if(!pool.length)return;const used=new Set(d.history||[]);let choices=pool.filter(r=>!used.has(r.join(':')));if(!choices.length){choices=pool;d.history=[]}const pick=choices[Math.floor(Math.random()*choices.length)],v=getVerse(...pick),ref={book:pick[0],chapter:pick[1],verse:pick[2],text:v.text};d.date=localDate();d.ref=ref;d.history=[...(d.history||[]),pick.join(':')].slice(-200);state.progress.daily=d;state.dailyRef=ref;await saveProgress();renderDaily()}
function renderDaily(){const r=state.dailyRef||state.progress.daily?.ref;if(!r)return;$('#dailyVerseText').textContent='“'+r.text+'”';$('#dailyVerseRef').textContent=`${BOOK_NAMES[r.book-1]} ${r.chapter}:${r.verse}`;$('#goDailyVerseBtn').onclick=()=>goToBible(r.book,r.chapter,r.verse)}
function goToBible(b,c,v=null){state.book=Math.max(NT_START,Math.min(NT_END,b));state.chapter=c;state.verse=v;showView('biblia');initControls();renderChapter();setTimeout(()=>{if(v)document.querySelector(`[data-verse="${v}"]`)?.scrollIntoView({behavior:'smooth',block:'center'})},120)}
function showView(name){$$('.view').forEach(v=>v.classList.remove('active'));$(`#view-${name}`).classList.add('active');$$('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===name));if(name==='inicio')renderHome();if(name==='lectura')renderProgress()}
function changeChapter(delta){const list=Object.keys(state.bible.books[state.book]).map(Number).sort((a,b)=>a-b);let i=list.indexOf(state.chapter)+delta;if(i<0){if(state.book===NT_START)return;state.book--;state.chapter=Math.max(...Object.keys(state.bible.books[state.book]).map(Number))}else if(i>=list.length){if(state.book===NT_END||!state.bible.books[state.book+1])return;state.book++;state.chapter=1}else state.chapter=list[i];state.verse=null;initControls();renderChapter();window.scrollTo({top:0,behavior:'smooth'})}
function doSearch(){const q=$('#searchInput').value.trim().toLowerCase();const box=$('#searchResults');if(!q){box.classList.add('hidden');return}const hits=[];for(let b=NT_START;b<=NT_END;b++){for(const [c,vs] of Object.entries(state.bible.books?.[b]||{})){for(const v of vs){if(v.text.toLowerCase().includes(q)){hits.push({b,c:+c,v:v.verse,text:v.text});if(hits.length>=100)break}}if(hits.length>=100)break}if(hits.length>=100)break}box.classList.remove('hidden');box.innerHTML=hits.length?hits.map((x,i)=>`<div class="search-hit" data-i="${i}"><strong>${BOOK_NAMES[x.b-1]} ${x.c}:${x.v}</strong> — ${esc(x.text)}</div>`).join(''):'<div class="empty">No se encontraron resultados.</div>';$$('.search-hit').forEach(x=>x.onclick=()=>{const h=hits[+x.dataset.i];goToBible(h.b,h.c,h.v);box.classList.add('hidden')})}
let deferredInstallPrompt=null;
function bind(){
 $$('.tab').forEach(x=>x.onclick=()=>showView(x.dataset.view));
 $('#bookSelect').onchange=e=>{state.book=+e.target.value;state.chapter=1;state.verse=null;fillChapters();renderChapter()};
 $('#chapterSelect').onchange=e=>{state.chapter=+e.target.value;state.verse=null;renderChapter()};
 $('#prevChapterBtn').onclick=()=>changeChapter(-1);$('#nextChapterBtn').onclick=()=>changeChapter(1);$('#markChapterBtn').onclick=()=>markChapter(true);$('#unmarkChapterBtn').onclick=()=>markChapter(false);
 $('#searchBtn').onclick=doSearch;$('#searchInput').addEventListener('keydown',e=>{if(e.key==='Enter')doSearch()});$('#anotherVerseBtn').onclick=()=>ensureDaily(true);$$('[data-close-modal]').forEach(x=>x.onclick=closeModal);
 $('#loadBibleFileBtn').onclick=importBibleFile;$('#changeBibleBtn').onclick=showSetup;
 $('#installAppBtn').onclick=async()=>{if(!deferredInstallPrompt){toast('En Chrome abre el menú ⋮ y toca “Instalar aplicación” o “Agregar a pantalla principal”.');return}deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;$('#installAppBtn').classList.add('hidden')};
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;$('#installAppBtn').classList.remove('hidden')});
 window.addEventListener('appinstalled',()=>{$('#installAppBtn').classList.add('hidden');toast('Aplicación instalada')});
}
async function finishStart(){if(!state.bible)return;initControls();await ensureDaily(false);renderDaily();renderHome();renderProgress();renderChapter()}
async function start(){bind();await loadProgress();const ok=await loadBible();if(ok)await finishStart()}
start();
