'use strict';
const evamAppRelease='5.1.32';
const evamPageRelease=document.querySelector('meta[name="evam-release"]')?.content;
if(evamPageRelease!==evamAppRelease){
  const recovery=new URL(location.href);
  if(!evamPageRelease||evamPageRelease.localeCompare(evamAppRelease,'en',{numeric:true})<0){
    recovery.searchParams.set('evam-refresh',evamAppRelease);
    if(location.href!==recovery.href)location.replace(recovery.href);
  }
}else{
const C=window.EVAM_BOOT.course, PEOPLE=window.EVAM_BOOT.users.map(u=>u.name), K={T:'Teorija / ieraksts',P:'Prakse',PS:'Prakse + paškontrole',K:'Konsultācija + pārbaudes darbs',ALL:'Prakse + paškontrole + konsultācija + pārbaude'}, STATES=['Nav sākts','Procesā','Ieraksts gatavs','Pabeigts'], $=id=>document.getElementById(id), E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), blockKeys=Object.keys(C.blocks), rowBy=id=>C.rows.find(x=>x.id===Number(id)), theories=C.rows.filter(r=>r.kind==='T'), endpoint=window.EVAM_CONFIG.url.trim();
const boot=window.EVAM_BOOT;
let S=boot.state, rev=boot.rev, auth=boot.user, online=true,busy=false,reading=false,page='overview',filterMonth='',filterBlock='',recordBlock='',filterPerson='',filterKind='',query='',calendarMonth='Decembris',calendarPerson='',personalMonth='',profilePerson='',filterTopic='';
const users=boot.users;
const rowTopics=r=>S.rowTopics?.[r.id]??r.topics;
const allTopics=blockKeys.flatMap(b=>C.blocks[b].topics.map(t=>({...t,block:b})));
const library=()=>Object.entries(S.recordLibrary||{}).map(([id,v])=>({...v,id}));
const recordsFor=t=>library().filter(a=>a.topics.includes(t));
const tStatus=t=>S.topicStates?.[t]||(recordsFor(t).length?'Ieraksts gatavs':'Nav sākts');
const tDone=t=>['Ieraksts gatavs','Pabeigts'].includes(tStatus(t));
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const schedMonths=['Septembris','Oktobris','Novembris','Decembris','Janvāris','Februāris','Marts','Aprīlis','Maijs','Jūnijs','Jūlijs','Augusts'];
const planMonths=schedMonths;
const monthNow=new Date().toLocaleString('lv-LV',{month:'long'});const defaultMonth=C.months.find(m=>m.toLocaleLowerCase('lv-LV')===monthNow.toLocaleLowerCase('lv-LV'))||C.months[0]||planMonths[0];filterMonth=defaultMonth;personalMonth=defaultMonth;calendarMonth=defaultMonth;
const monthOf=d=>['Janvāris','Februāris','Marts','Aprīlis','Maijs','Jūnijs','Jūlijs','Augusts','Septembris','Oktobris','Novembris','Decembris'][Number(d.slice(5,7))-1];
const updated=(key)=>{const a=S.meta?.[key];return a?`<small class="updated">${E(a.person)} · ${E(new Date(a.at).toLocaleString('lv-LV'))}</small>`:''};
const names=r=>rowTopics(r).map(id=>{const t=C.blocks[r.block].topics.find(t=>t.id===id);return t?`${id}. ${t.name}`:id}).join(' / ')||C.blocks[r.block].name;
const label=r=>`${r.block}. ${names(r)} — ${K[r.kind]}`;
const topicPeople=(b,t)=>S.topicOwners?.[t]??(S.owners[b]?[S.owners[b]]:[]);
const rowPeople=r=>rowTopics(r).length?[...new Set(rowTopics(r).flatMap(t=>topicPeople(r.block,t)))]:[...new Set(C.blocks[r.block].topics.flatMap(t=>topicPeople(r.block,t.id)))];
const owner=r=>rowPeople(r).join(', ');
const blockPeople=b=>[...new Set(C.blocks[b].topics.flatMap(t=>topicPeople(b,t.id)))];
const recs=r=>library().filter(a=>rowTopics(r).some(t=>a.topics.includes(t))||(!rowTopics(r).length&&a.origins?.includes(String(r.id))));
const topicsFor=r=>rowTopics(r).length?rowTopics(r):C.blocks[r.block].topics.map(t=>t.id);
const topicTitle=t=>Object.values(C.blocks).flatMap(b=>b.topics).find(a=>a.id===t)?.name||t;
const topicRecords=(r,t)=>recordsFor(t);
const scheduleDate=s=>{if(!s.date)return 'Datums un laiks nav noteikts';const d=new Date(s.date+'Z');return Number.isNaN(d.getTime())?s.date:d.toLocaleString('lv-LV',{timeZone:'UTC',day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})};
function instructorChecks(selected,className){
  const checks=PEOPLE.map(n=>`<label class="checkline"><input type="checkbox" class="${className}" value="${E(n)}" ${selected.includes(n)?'checked':''}> ${E(n)}</label>`).join('');
  return `${PEOPLE.length>1?'<label class="checkline"><input type="checkbox" data-all-instructors> Visi instruktori</label>':''}<div class="checks">${checks}</div>`;
}
function bindAllInstructors(form,className){
  const all=form.querySelector('[data-all-instructors]');
  if(!all)return;
  const checks=[...form.querySelectorAll('.'+className)];
  function update(){
    all.checked=checks.every(input=>input.checked);
    all.indeterminate=!all.checked&&checks.some(input=>input.checked);
  }
  all.onchange=()=>{
    for(const input of checks)input.checked=all.checked;
    update();
  };
  checks.forEach(input=>input.addEventListener('change',update));
  update();
}
const instructorChips=ps=>ps.length?`<div class="personchips">${ps.map(n=>`<span class="personchip">${E(n)}</span>`).join('')}</div>`:'<small class="unassigned">Instruktors nav noteikts</small>';
const effective=s=>s.external||s.person;
const recLinks=r=>recordLinks(recs(r),{removable:true});
function recordLinks(items,{editable=false,removable=false}={}){
  return items.map((record,index)=>{
    const open=safeLink(record.url)?`<a class="button ghost recording-link" href="${E(record.url)}" target="_blank" rel="noopener noreferrer" aria-label="Atvērt ierakstu ${index+1}: ${E(record.title)}">▶ Atvērt ↗</a>`:'';
    const edit=editable?`<button type="button" class="ghost" data-record-edit="${E(record.id)}" aria-label="Labot ierakstu: ${E(record.title)}">Labot</button>`:'';
    const remove=removable?`<button type="button" class="ghost" data-record-delete="${E(record.id)}" aria-label="Dzēst ierakstu: ${E(record.title)}">Dzēst</button>`:'';
    return `<div class="recordlink"><div class="grow"><b>${E(record.title)}</b>
      <small>Nodarbību vadīja: ${E(record.people.join(', ')||'nav norādīts')}</small>
      ${record.topics?.length?`<small>Apakštēmas: ${E(record.topics.join(', '))}</small>`:''}
      ${record.review?'<small>Jāpārbauda apakštēmu piesaiste</small>':''}</div>
      ${open||edit||remove?`<div class="record-actions">${open}${edit}${remove}</div>`:''}</div>`;
  }).join('');
}
const status=r=>S.lessons[r.id]?.status||'Nav sākts';
const isDone=r=>['Ieraksts gatavs','Pabeigts'].includes(status(r));
const opts=(items,v,placeholder='')=>`${placeholder?`<option value="">${E(placeholder)}</option>`:''}${items.map(x=>{let [val,txt]=Array.isArray(x)?x:[x,x];return `<option value="${E(val)}" ${String(v)===String(val)?'selected':''}>${E(txt)}</option>`}).join('')}`;
const icon=(d)=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const pages=[['overview','Pārskats','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],['mine','Mans grafiks','M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16 M8 15l2 2 4-4'],['tasks','Mani uzdevumi','M4 6l2 2 4-4 M12 6h8 M4 12l2 2 4-4 M12 12h8 M4 18l2 2 4-4 M12 18h8'],['calendar','Nodarbību grafiks','M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16'],['plan','Tematiskais plāns','M4 5h16v15H4z M4 10h16 M9 5v15 M15 5v15'],['blocks','Tēmas un instruktori','M3 5h7l2 2h9v13H3z'],['users','Lietotāji','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8 M17 11a4 4 0 0 0 0-8'],['log','Izmaiņu vēsture','M3 12a9 9 0 1 0 3-7 M3 4v6h6 M12 7v5l4 2'],['settings','Iestatījumi','M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4']];
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('show'),4000)}
const toolDialog=$('toolDialog');
function openTool(title,body){
  $('toolTitle').textContent=title;
  $('toolBody').innerHTML=body;
  toolDialog.returnValue='';
  toolDialog.showModal();
}
toolDialog.addEventListener('close',()=>{if(renderPending)safeRender()});

function confirmRemoval(title,message){
  openTool(title,`<p class="tool-description">${E(message)}</p>
    <div class="slide-confirm">
      <span aria-hidden="true">Velc līdz galam, lai apstiprinātu</span>
      <input id="confirmSlider" type="range" min="0" max="100" step="1" value="0"
        aria-label="Apstiprināt dzēšanu" aria-describedby="slideHelp">
      <span id="slideHelp" class="visually-hidden">Ar tastatūru nospied End vai virzi slīdni līdz galam ar bultiņām.</span>
    </div>
    <button class="ghost tool-cancel" type="button" id="cancelRemoval" autofocus>Atcelt</button>`);
  const slider=$('confirmSlider');
  slider.addEventListener('pointerdown',event=>{
    const rect=slider.getBoundingClientRect();
    const thumb=rect.left+22+(rect.width-44)*Number(slider.value)/100;
    if(Math.abs(event.clientX-thumb)>24)event.preventDefault();
  });
  slider.addEventListener('change',()=>{
    if(slider.value===slider.max)toolDialog.close('confirmed');
  });
  slider.addEventListener('pointerup',()=>requestAnimationFrame(()=>{
    if(toolDialog.open&&slider.isConnected&&slider.value!==slider.max)slider.value=slider.min;
  }));
  $('cancelRemoval').onclick=()=>toolDialog.close();
  return new Promise(resolve=>toolDialog.addEventListener('close',()=>resolve(toolDialog.returnValue==='confirmed'),{once:true}));
}

function styleSelects(root){
  for(const select of root.querySelectorAll('select:not([multiple])')){
    if(select.hidden)continue;
    const label=select.getAttribute('aria-label')||[...select.labels].map(el=>
      [...el.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).map(node=>node.textContent.trim()).join(' ')
    ).join(' ').trim()||'Izvēlies vērtību';
    const button=document.createElement('button');
    button.type='button';
    button.className='tool-select';
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls','toolDialog');
    const sync=()=>{
      button.textContent=select.selectedOptions[0]?.textContent||'Izvēlies';
      button.setAttribute('aria-label',`${label}: ${button.textContent}`);
      button.disabled=select.disabled;
    };
    select.hidden=true;
    select.after(button);
    select.addEventListener('change',sync);
    sync();
    button.onclick=()=>{
      let index=0;
      const foldGroups=select.hasAttribute('data-option-fold');
      const options=[...select.children].map(node=>{
        const option=el=>{
          const i=index++;
          return `<button type="button" class="tool-option" data-option="${i}" aria-pressed="${el.selected}"
            ${el.disabled||node.disabled?'disabled':''}>${E(el.textContent)}</button>`;
        };
        if(node.tagName!=='OPTGROUP')return option(node);
        const items=[...node.children].map(option).join('');
        if(foldGroups)return `<details class="tool-option-group tool-block-options" aria-label="${E(node.label)}">
          <summary class="fold-summary">${E(node.label)}</summary><div class="tool-block-items">${items}</div></details>`;
        return `<div class="tool-option-group" role="group" aria-label="${E(node.label)}"><small>${E(node.label)}</small>${items}</div>`;
      }).join('');
      const searchLabel=select.dataset.optionSearch;
      openTool(label,`${searchLabel?`<input type="search" class="tool-option-search" aria-label="${E(searchLabel)}" placeholder="${E(searchLabel)}">`:''}
        <div class="tool-options">${options}</div>${searchLabel?'<p class="tool-option-empty" hidden>Temats nav atrasts.</p>':''}
        <button type="button" class="ghost tool-cancel">Atcelt</button>`);
      const body=$('toolBody');
      const choices=[...body.querySelectorAll('button[data-option]:enabled')];
      const groups=[...body.querySelectorAll('.tool-option-group')];
      const visibleChoices=()=>choices.filter(choice=>!choice.hidden&&!choice.closest('[hidden], details:not([open])'));
      const selected=choices.find(item=>Number(item.dataset.option)===select.selectedIndex);
      const search=body.querySelector('.tool-option-search');
      (search||selected||choices[0])?.focus();
      if(search){
        let openBeforeSearch;
        search.oninput=()=>{
          const query=searchable(search.value.trim());
          const terms=query.split(/\s+/).filter(Boolean);
          if(query&&!openBeforeSearch)openBeforeSearch=groups.map(group=>group.open);
          for(const choice of choices){
            const group=choice.closest('.tool-option-group');
            const label=group?.getAttribute('aria-label')||'';
            const searchableText=searchable(`${label} ${choice.textContent.trim()}`);
            choice.hidden=!terms.every(term=>searchableText.includes(term));
          }
          groups.forEach((group,i)=>{
            group.hidden=!group.querySelector('button:not([hidden])');
            if(foldGroups&&query)group.open=!group.hidden;
            else if(foldGroups&&openBeforeSearch)group.open=openBeforeSearch[i];
          });
          if(!query)openBeforeSearch=undefined;
          body.querySelector('.tool-option-empty').hidden=choices.some(choice=>!choice.hidden);
        };
        search.onkeydown=event=>{
          if(event.key!=='ArrowDown')return;
          event.preventDefault();
          visibleChoices()[0]?.focus();
        };
      }
      for(const choice of choices)choice.onclick=()=>{
        const next=Number(choice.dataset.option);
        toolDialog.close();
        if(next===select.selectedIndex)return;
        select.selectedIndex=next;
        select.dispatchEvent(new Event('change',{bubbles:true}));
      };
      body.querySelector('.tool-options').onkeydown=event=>{
        const visible=visibleChoices();
        const current=visible.indexOf(document.activeElement);
        if(current<0)return;
        const next={ArrowDown:current+1,ArrowUp:current-1,Home:0,End:visible.length-1}[event.key];
        if(next===undefined)return;
        event.preventDefault();
        visible[Math.max(0,Math.min(next,visible.length-1))]?.focus();
      };
      $('toolBody').querySelector('.tool-cancel').onclick=()=>toolDialog.close();
    };
  }
}

function modal(title,body){$('modalTitle').textContent=title;$('modalBody').innerHTML=body;styleSelects($('modalBody'));if(!$('modal').open)$('modal').showModal()}
function closeModal(){if($('modal').open)$('modal').close()}
async function api(action,extra={}){return window.EVAM_request(action,extra)}
let confirmed=JSON.parse(JSON.stringify(S)),queue=[],paused='',retryTimer=null;
const queuePrefix='evam-pending-v1:'+encodeURIComponent(endpoint)+':'+encodeURIComponent(auth.id||auth.email)+':';
const storageError='Neizdevās piekļūt šīs ierīces izmaiņu krātuvei.';
const concurrentEdit='Kolēģis ir mainījis to pašu informāciju. Pārskati datus; nesaglabātās izmaiņas netiks pārrakstītas automātiski.';
let lastOrder=0;

function readQueue(){
  const entries=[];
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(!key?.startsWith(queuePrefix))continue;
    const value=localStorage.getItem(key);
    if(value===null)continue;
    const entry=JSON.parse(value);
    if(!entry||key!==queuePrefix+entry.id||!Number.isFinite(entry.order)||!Array.isArray(entry.changes))throw Error(storageError);
    entries.push(entry);
  }
  entries.sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
  lastOrder=Math.max(lastOrder,entries.at(-1)?.order||0);
  return entries;
}

function removeQueued(id){
  localStorage.removeItem(queuePrefix+id);
}

function withQueueLock(task){
  return navigator.locks?.request(queuePrefix,task)??task();
}

const clone=x=>JSON.parse(JSON.stringify(x));
const norm=v=>Array.isArray(v)?v.map(norm):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,norm(v[k])])):v;
const eq=(a,b)=>JSON.stringify(norm(a))===JSON.stringify(norm(b));
const mapFields=['owners','topicOwners','blockNotes','lessons','recordLibrary','topicStates','rowTopics'];
function diff(a,b){const changes=[];for(const f of [...mapFields,'slots']){const aa=f==='slots'?Object.fromEntries(a.slots.map(v=>[v.id,v])):a[f]||{},bb=f==='slots'?Object.fromEntries(b.slots.map(v=>[v.id,v])):b[f]||{};for(const k of new Set([...Object.keys(aa),...Object.keys(bb)])){if(!eq(aa[k],bb[k]))changes.push({f,k,before:aa[k],after:bb[k]})}}return changes}
function apply(base,changes,strict=false){const d=clone(base);for(const {f,k,before,after} of changes){const actual=f==='slots'?d.slots.find(v=>v.id===k):d[f]?.[k];if(strict&&!eq(actual,before)&&!eq(actual,after))return null;if(f==='slots'){const i=d.slots.findIndex(v=>v.id===k);if(after===undefined){if(i>=0)d.slots.splice(i,1)}else if(i>=0)d.slots[i]=clone(after);else d.slots.push(clone(after));}else{d[f]??={};if(after===undefined)delete d[f][k];else d[f][k]=clone(after)}}return d}
function paintSync(){
  const el=$('connection');
  const offline=window.EVAM_network.offline();
  const status=offline?'offline':!online&&!reading?'unavailable':paused||queue.length||reading?'pending':'online';
  el.closest('header').dataset.connection=status;
  $('mobileConnectionLine').dataset.connection=status;
  el.textContent=offline?'Bezsaistē':paused?'Nav apstiprināts':queue.length?('Gaida sinhronizāciju ('+queue.length+')'):!online?(reading?'Savienojas…':'Serveris nav sasniedzams'):'Sinhronizēts';
  el.classList.toggle('online',status==='online');
  const banner=$('banner');
  banner.innerHTML=paused?`<div class="notice sync-notice"><b>Izmaiņas vēl nav apstiprinātas serverī.</b> ${E(paused)}
    <div class="actions"><button id="retrySync">Mēģināt vēlreiz</button>
    ${queue.length?'<button class="ghost" id="discardSync">Atmest nesaglabātās izmaiņas</button>':''}</div></div>`
    :queue.length?'<div class="notice sync-notice">Izmaiņas saglabātas šajā ierīcē. Tās tiks nosūtītas, kad E-VAM būs atvērta un pieejams internets.</div>'
    :(!online||offline)?'<div class="notice">Nav savienojuma. Vari turpināt darbu šajā ierīcē.</div>':'';
  if($('retrySync'))$('retrySync').onclick=()=>{
    paused='';
    if(!syncQueue())return;
    if(queue.length)flush();else {paintSync();refresh(true)}
  };
  if($('discardSync'))$('discardSync').onclick=async()=>{
    if(busy)return;
    const discardIds=queue.map(entry=>entry.id);
    if(!await confirmRemoval('Atmest izmaiņas?','Serverī vēl nesaglabātās izmaiņas tiks atmestas.')||busy)return;
    try{
      await withQueueLock(()=>{
        for(const id of discardIds)removeQueued(id);
      });
      paused='';
      if(syncQueue()){
        safeRender();
        if(queue.length)flush();else refresh();
      }
    }catch{
      paused=storageError;
      paintSync();
    }
  };
}
function rebuild(){S=queue.reduce((d,entry)=>apply(d,entry.changes),clone(confirmed));}
function syncQueue(){
  try{
    queue=readQueue();
    rebuild();
    return true;
  }catch{
    paused=storageError;
    paintSync();
    return false;
  }
}
let renderPending=false;
function safeRender(){
  if(editing()){
    renderPending=true;
    paintSync();
  }else render();
}
$('modal').addEventListener('close',()=>{if(renderPending)safeRender()});
$('installGuide').addEventListener('close',()=>{if(renderPending)safeRender()});
document.addEventListener('focusout',()=>{
  if(renderPending)setTimeout(()=>{if(renderPending&&!editing())render()},200);
});
const editing=()=>$('modal').open||toolDialog.open||$('installGuide').open||$('profilePassword')?.open||document.activeElement?.matches('input,textarea,select');
window.EVAM_hasUnsavedWork=()=>busy||$('modal').open||toolDialog.open||$('profilePassword')?.open||
  [...document.querySelectorAll('textarea[data-note]')].some(note=>note.value!==note.defaultValue);

async function refresh(silent=false){if(!auth||busy||queue.length||reading||editing()||(document.hidden&&!deviceNotifications.needsPolling())||window.EVAM_network.offline())return;reading=true;if(!online)paintSync();try{const x=await api('read',{schema:5,rev});if(x.code==='AUTH'){window.EVAM_expire();return}if(!x.ok)throw Error(x.error);online=true;if(!busy&&!queue.length&&!editing()&&x.state&&x.rev>rev){confirmed=x.state;rev=x.rev;rebuild();safeRender()}else paintSync()}catch(e){online=false;paintSync();if(!silent)toast('Sinhronizācija neizdevās: '+e.message)}finally{reading=false;paintSync();if(queue.length)flush()}}
function change(mut,msg){
  try{
    const draft=clone(S);
    mut(draft);
    const changes=diff(S,draft);
    if(!changes.length)return true;
    const entry={id:uid(),order:Math.max(Date.now(),lastOrder+1),changes};
    try{localStorage.setItem(queuePrefix+entry.id,JSON.stringify(entry))}
    catch{throw Error('Izmaiņas šajā ierīcē neizdevās saglabāt. Pārbaudi pārlūka krātuvi un mēģini vēlreiz.')}
    lastOrder=entry.order;
    queue.push(entry);
    S=draft;
    render();
    toast('Saglabāts šajā ierīcē · gaida serveri');
    flush();
    return true;
  }catch(error){toast(error.message);return false}
}

async function flush(){
  if(busy||reading||paused||!queue.length||window.EVAM_network.offline())return;
  busy=true;
  clearTimeout(retryTimer);
  let retry=false;
  try{
    await withQueueLock(async()=>{
      if(!syncQueue())return;
      let attempts=0,checkedServer=false;
      while(queue.length&&!window.EVAM_network.offline()){
        const {id,changes}=queue[0];
        let draft=apply(confirmed,changes,true);
        if(!draft&&!checkedServer){
          const latest=await api('read',{schema:5,rev});
          if(latest.code==='AUTH'){window.EVAM_expire();return}
          if(!latest.ok)throw Error(latest.error);
          if(latest.state&&latest.rev>=rev){confirmed=latest.state;rev=latest.rev}
          checkedServer=true;
          draft=apply(confirmed,changes,true);
        }
        if(!draft){
          paused=concurrentEdit;
          break;
        }
        if(!eq(draft,confirmed)){
          delete draft.log;
          delete draft.meta;
          const result=await api('save',{schema:5,rev,state:draft});
          if(result.code==='AUTH'){window.EVAM_expire();return}
          if(result.code==='BUSY')throw Error(result.error);
          if(result.conflict){
            confirmed=result.state;
            rev=result.rev;
            rebuild();
            if(++attempts>=5){paused='Vienlaikus notiek citas izmaiņas. Mēģini vēlreiz.';break}
            continue;
          }
          if(!result.ok){paused=result.error||'Serveris noraidīja izmaiņas.';break}
          confirmed=result.state;
          rev=result.rev;
        }
        try{removeQueued(id)}
        catch{paused=storageError;break}
        if(!syncQueue())break;
        online=true;
        attempts=0;
        checkedServer=false;
      }
    });
    if(!queue.length&&!paused){toast('Saglabāts visiem instruktoriem');syncPushSchedule()}
  }catch{
    online=false;
    retry=true;
    paused='Savienojums neizdevās. Automātiski mēģinās vēlreiz.';
  }finally{
    busy=false;
    safeRender();
    if(retry)retryTimer=setTimeout(()=>{
      if(paused.startsWith('Savienojums')){
        paused='';
        paintSync();
        flush();
      }
    },5000);
  }
}

window.addEventListener('beforeunload',event=>{
  if([...document.querySelectorAll('textarea[data-note]')].some(note=>note.value!==note.defaultValue)){
    event.preventDefault();
    event.returnValue='';
  }
});
window.addEventListener('storage',event=>{
  if(event.key!==null&&!event.key.startsWith(queuePrefix))return;
  if(busy||!syncQueue())return;
  safeRender();
  if(queue.length)flush();else refresh(true);
});
window.EVAM_network.subscribe(offline=>{
  if(offline){
    online=false;
    paintSync();
    return;
  }
  if(paused.startsWith('Savienojums'))paused='';
  if(!syncQueue())return;
  paintSync();
  if(queue.length)flush();else refresh(true);
});
function accountSettings(){
  return `<section class="panel account-panel">
    <div class="sectionhead">
      <div class="user-card-head">
        <span class="user-avatar" aria-hidden="true">${E(initials(auth.name))}</span>
        <div><h2>${E(auth.name)}</h2><p>${E(auth.email)}</p></div>
      </div>
      <div class="actions">
        <button type="button" class="ghost" data-page="mine">Mans grafiks</button>
        <button type="button" class="ghost" id="logout">Izrakstīties</button>
      </div>
    </div>
    <details id="profilePassword" class="fold-section">
      <summary class="fold-summary">Mainīt paroli</summary>
      <form id="profilePasswordForm">
        <label class="field">Pašreizējā parole<input id="oldProfilePassword" type="password" autocomplete="current-password" maxlength="200" required></label>
        <label class="field">Jaunā parole<input id="newProfilePassword" type="password" autocomplete="new-password" minlength="14" maxlength="128" required></label>
        <label class="field">Atkārto jauno paroli<input id="confirmProfilePassword" type="password" autocomplete="new-password" minlength="14" maxlength="128" required></label>
        <p class="auth-hint">Vismaz 14 rakstzīmes. Pēc maiņas visas sesijas tiks slēgtas.</p>
        <p id="profilePasswordMessage" role="status" class="auth-hint"></p>
        <div class="actions"><button id="profilePasswordSubmit" class="primary" type="submit">Saglabāt jauno paroli</button>
        <button id="cancelPassword" class="ghost" type="button">Atcelt</button></div>
      </form>
    </details>
  </section>`;
}

function bindAccountSettings(){
  const form=$('profilePasswordForm');
  if(!form)return;
  const details=$('profilePassword');
  const submit=$('profilePasswordSubmit');
  const cancel=$('cancelPassword');
  const message=$('profilePasswordMessage');
  $('logout').onclick=async event=>{
    if(queue.length){
      toast('Vispirms pabeidz sinhronizāciju vai apstiprini nesaglabāto izmaiņu atmešanu.');
      return;
    }
    if(busy)return;
    event.currentTarget.disabled=true;
    await window.EVAM_logout();
  };
  cancel.onclick=()=>{
    form.reset();
    message.textContent='';
    details.open=false;
    details.querySelector('summary').focus();
  };
  details.addEventListener('toggle',()=>{if(!details.open&&renderPending)safeRender()});
  form.onsubmit=async event=>{
    event.preventDefault();
    if(queue.length){
      message.textContent='Vispirms pabeidz datu sinhronizāciju.';
      return;
    }
    if(busy)return;
    const newPassword=$('newProfilePassword').value;
    if(newPassword!==$('confirmProfilePassword').value){
      message.textContent='Paroles nesakrīt.';
      return;
    }
    message.textContent='';
    busy=true;
    submit.disabled=cancel.disabled=true;
    try{
      const result=await api('changeSelf',{password:$('oldProfilePassword').value,newPassword});
      if(result.code==='AUTH'){window.EVAM_expire();return}
      if(!result.ok)throw Error(result.error);
      window.EVAM_expire('Parole nomainīta. Pieslēdzies ar jauno paroli.');
    }catch(error){
      message.textContent=error.message;
    }finally{
      busy=false;
      submit.disabled=cancel.disabled=false;
      if(queue.length)flush();
    }
  };
}

$('account').onclick=()=>navigate('settings');
const navCollapse=$('collapseNav');
function setCompactNavigation(compact){
  $('appShell').classList.toggle('compact-nav',compact);
  navCollapse.setAttribute('aria-expanded',String(!compact));
  const label=compact?'Izvērst navigāciju':'Sakļaut navigāciju';
  navCollapse.setAttribute('aria-label',label);
  navCollapse.title=label;
}
try{setCompactNavigation(localStorage.getItem('evam-compact-nav')==='true')}catch{}
navCollapse.onclick=()=>{
  const compact=navCollapse.getAttribute('aria-expanded')==='true';
  setCompactNavigation(compact);
  try{localStorage.setItem('evam-compact-nav',String(compact))}catch{}
};

function settings(){
  const titles={mode:'Dizaina režīms',background:'Fona raksts',density:'Izkārtojums'};
  const options=key=>`<fieldset><legend>${titles[key]}</legend><div class="appearance-options">
    ${window.EVAM_appearance.choices[key].map(([value,label])=>`<button class="ghost" type="button" aria-pressed="false"
      data-appearance-key="${key}" data-appearance-value="${value}">${label}</button>`).join('')}
    </div></fieldset>`;
  return `<div class="settings-layout">${accountSettings()}<div class="panel appearance-panel">
    <div class="sectionhead"><div><h2>Izskats</h2><p>Izvēles saglabājas šajā pārlūkā.</p></div>
    <button class="ghost" id="resetAppearance">Atjaunot noklusējumu</button></div>
    <div class="appearance-grid">
      ${options('mode')}
      <fieldset><legend>Krāsas</legend><div class="appearance-colors">
        <label for="accentColor">Akcenta krāsa</label>
        <div class="appearance-color"><input id="accentColor" type="color" data-appearance-color="accent"><output for="accentColor"></output></div>
        <label for="blockColor">Bloku fona tonis</label>
        <div class="appearance-color"><input id="blockColor" type="color" data-appearance-color="blockColor"><output for="blockColor"></output></div>
      </div></fieldset>
      ${options('background')}
      ${options('density')}
    </div>
  </div>
    <section class="panel install-settings">
      <div><h2>Ierīces paziņojumi</h2>
        <label class="device-notification-switch"><input id="enableDeviceNotifications" type="checkbox" role="switch"> Atļaut paziņojumus ierīcē</label>
        <p id="deviceNotificationStatus" role="status"></p></div>
      <button type="button" class="ghost" id="testDeviceNotification" disabled>Nosūtīt testa paziņojumu</button>
    </section>
    <section class="panel install-settings">
      <div><h2>E-VAM lietotne</h2><p>Pievieno sākuma ekrānam vai lietotņu izvēlnei.</p></div>
      <button type="button" class="ghost" data-install-instructions>Instalēšanas instrukcija</button>
    </section>
    <section class="panel install-settings">
      <div><h2>Atjauninājumi</h2><p id="updateCheckStatus" role="status"></p></div>
      <button type="button" class="ghost" data-check-updates>Pārbaudīt atjauninājumus</button>
    </section>
  </div>`;
}

function closeNav(){document.querySelector('.sidebar').classList.remove('nav-open');$('navToggle').setAttribute('aria-expanded','false')}
let infoSection='par-riku';
const pageHistory=[];
function rememberPage(){
  const view={page,filterMonth,filterBlock,recordBlock,filterPerson,filterKind,query,calendarMonth,calendarPerson,
    personalMonth,profilePerson,filterTopic,infoSection,selectedNotification,scroll:window.scrollY};
  pageHistory.push(view);
  if(pageHistory.length>40)pageHistory.shift();
}
function goBack(){
  const previous=pageHistory.pop();
  if(!previous)return;
  closeNav();
  closeNotificationDropdown();
  ({page,filterMonth,filterBlock,recordBlock,filterPerson,filterKind,query,calendarMonth,calendarPerson,
    personalMonth,profilePerson,filterTopic,infoSection,selectedNotification}=previous);
  render();
  $('heading').focus({preventScroll:true});
  window.scrollTo({top:previous.scroll,behavior:'instant'});
}
$('pageBack').onclick=goBack;
window.EVAM_openInfo=id=>{
  if(page==='info'&&infoSection===id)return;
  navigate('info',()=>{infoSection=id});
  $('heading').focus({preventScroll:true});
};
window.EVAM_closeInfo=goBack;

function navigate(p,prepare,remember=true){
  closeNav();
  closeNotificationDropdown();
  if(remember&&(page!==p||prepare||(p==='mine'&&profilePerson&&profilePerson!==auth.name)))rememberPage();
  if(p==='mine')profilePerson=auth.name;
  prepare?.();
  page=p;
  render();
  window.scrollTo({top:0,behavior:'instant'});
}
function openProfileSchedule(n){
  navigate('mine',()=>{
    profilePerson=n;
    personalMonth=matchMedia('(max-width:760px)').matches?filterMonth:'';
  });
}
$('navToggle').onclick=()=>{const open=document.querySelector('.sidebar').classList.toggle('nav-open');$('navToggle').setAttribute('aria-expanded',String(open))};document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNav()});
const narrowLayout=matchMedia('(max-width:760px)');
const foldStates={mobile:new Map(),desktop:new Map()};
let foldLayout=narrowLayout.matches?'mobile':'desktop';

function rememberFolds(){
  for(const section of $('view').querySelectorAll('details[data-fold]')){
    foldStates[foldLayout].set(section.dataset.fold,section.open);
  }
}

function foldIsOpen(id,mobileOpen,desktopOpen){
  return foldStates[foldLayout].get(id)??(foldLayout==='desktop'?desktopOpen:mobileOpen);
}

function folded(id,classes,summary,content,{mobileOpen=false,desktopOpen=true,block=''}={}){
  return `<details class="fold-section ${classes}" data-fold="${E(id)}" data-mobile-open="${mobileOpen}" data-desktop-open="${desktopOpen}"
    ${block?`data-block-color="${E(block.replace('.','-'))}"`:''} ${foldIsOpen(id,mobileOpen,desktopOpen)?'open':''}>
    <summary class="fold-summary">${summary}</summary>${content}</details>`;
}

narrowLayout.addEventListener('change',event=>{
  rememberFolds();
  foldLayout=event.matches?'mobile':'desktop';
  for(const section of $('view').querySelectorAll('details[data-fold]')){
    section.open=foldIsOpen(section.dataset.fold,section.dataset.mobileOpen==='true',section.dataset.desktopOpen==='true');
  }
});

function initials(name){
  const words=name.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  const names=words.length>1?[words[0],words.at(-1)]:words;
  return names.map(word=>word.match(/\p{L}/u)?.[0]||'').join('').toLocaleUpperCase('lv')||'?';
}

function render(){rememberFolds();renderPending=false;syncScheduleNotifications();$('pageBackBar').hidden=!pageHistory.length;document.body.dataset.page=page;const pageTitle=page==='info'?'Informācija':page==='notifications'?'Paziņojumi':pages.find(x=>x[0]===page)[1];$('navCurrent').textContent=pageTitle;$('nav').innerHTML=pages.map(([id,n,d])=>`<button data-page="${id}" title="${E(n)}" aria-label="${E(n)}" ${page===id?'aria-current="page"':''} class="${page===id?'active':''}">${icon(d)}<span>${n}</span></button>`).join('');$('heading').textContent=page==='mine'&&profilePerson&&profilePerson!==auth.name?'Instruktora grafiks':pageTitle;$('account').textContent=initials(auth.name);$('account').title=auth.name;$('account').setAttribute('aria-label','Mans profils: '+auth.name);paintSync();
$('view').innerHTML=page==='info'?window.EVAM_information.content(infoSection,false):({overview,plan,blocks,calendar,tasks,settings,mine:personalSchedule,log,users:usersPage,notifications:notificationPage})[page]();document.querySelectorAll('button[data-page]').forEach(x=>x.onclick=()=>navigate(x.dataset.page));bind();bindAccountSettings();deviceNotifications.bind();styleSelects($('view'));window.EVAM_appearance.apply();setTimeout(showOutcomeReminder,0)}
function openTopic(id){
  navigate('blocks',()=>{
    filterTopic=id;
    recordBlock='';
    filterPerson='';
    query='';
  });
  const group=$('view').querySelector('.record-group');
  if(group)group.open=true;
}

const searchable=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('lv');

function openSearch(){
  const entries=[
    ...allTopics.map(t=>({
      title:`${t.id}. ${t.name}`,type:'Apakštēma',
      keywords:topicPeople(t.block,t.id).join(' '),open:()=>openTopic(t.id)
    })),
    ...C.rows.map(r=>({
      title:names(r),type:'Mācību stunda',
      detail:`${r.month} · ${r.number}. stunda`,
      keywords:`${r.block} ${rowTopics(r).join(' ')} ${owner(r)} ${K[r.kind]}`,
      open:()=>{
        navigate('plan',()=>{
          filterMonth=r.month;
          filterBlock='';
          filterKind='';
        });
        edit(r.id);
      }
    })),
    ...library().map(a=>({
      title:a.title,type:'Ieraksts',detail:a.topics.join(', '),
      keywords:[...a.people,...a.topics.map(topicTitle)].join(' '),
      open:()=>{openTopic(a.topics.find(id=>allTopics.some(t=>t.id===id))||'');editRecord(a.id)}
    })),
    ...users.map(u=>({
      title:u.name,type:'Instruktors',
      open:()=>openProfileSchedule(u.name)
    }))
  ].map(item=>({...item,terms:searchable([item.title,item.detail,item.keywords].join(' '))}));
  openTool('Meklēt E-VAM',`<label class="field">Meklē pēc tēmas, ieraksta vai instruktora
    <input id="globalQuery" type="search" autocomplete="off" placeholder="Piemēram, 3.1.2" autofocus></label>
    <div id="searchCount" role="status"></div><div class="tool-options" id="searchResults"></div>
    <button type="button" class="ghost tool-cancel">Aizvērt</button>`);
  const input=$('globalQuery');
  const results=$('searchResults');
  let matches=[];
  input.oninput=()=>{
    const terms=searchable(input.value).trim().split(/\s+/).filter(Boolean);
    matches=terms.length?entries.filter(item=>terms.every(term=>item.terms.includes(term))):[];
    $('searchCount').textContent=terms.length?(matches.length?`Atrasti ${matches.length}`:'Rezultātu nav.'):'';
    results.innerHTML=matches.slice(0,40).map((item,i)=>`<button type="button" class="tool-option search-result" data-result="${i}">
      <b>${E(item.title)}</b><small>${E([item.type,item.detail].filter(Boolean).join(' · '))}</small></button>`).join('');
  };
  results.onclick=event=>{
    const button=event.target.closest('button[data-result]');
    if(!button)return;
    const item=matches[Number(button.dataset.result)];
    toolDialog.close();
    item.open();
  };
  input.onkeydown=event=>{
    if(event.key==='ArrowDown'&&results.firstElementChild){
      event.preventDefault();
      results.firstElementChild.focus();
    }
  };
  $('toolBody').querySelector('.tool-cancel').onclick=()=>toolDialog.close();
  input.focus();
}
$('openSearch').onclick=openSearch;

function tasks(){
  const now=new Date().toLocaleString('sv-SE',{timeZone:'Europe/Riga',hourCycle:'h23'}).replace(' ','T');
  const planned=S.slots.filter(s=>s.status==='Plānots');
  const own=planned.filter(s=>s.person===auth.name&&!s.external);
  const next=own.filter(s=>s.date&&s.date>=now).sort(orderSlots)[0];
  const incomplete=own.filter(s=>!s.date||(!slotBlock(s.lesson)&&!rowBy(s.lesson)&&s.date>=now)).sort(orderSlots);
  const theoryTopics=new Set(theories.flatMap(rowTopics));
  const missing=allTopics.filter(t=>theoryTopics.has(t.id)&&topicPeople(t.block,t.id).includes(auth.name)
    &&!tDone(t.id)&&!recordsFor(t.id).length);
  const related=planned.filter(s=>(s.person===auth.name||s.original===auth.name)&&(!s.date||s.date>=now));
  const changes=related.filter(s=>s.external||s.person!==s.original||S.meta?.['slot:'+s.id]).sort(orderSlots);
  const slotTitle=s=>slotBlock(s.lesson)||rowBy(s.lesson)?slotTopic(s):`${s.month} · ${s.number}. reize`;
  const slotItem=(s,detail,action)=>`<div class="task-item"><div>
    <b>${E(slotTitle(s))}</b><small>${E(detail)}</small></div>
    <button class="ghost" ${s.person===auth.name?'data-slot':'data-task-schedule'}="${E(s.person===auth.name?s.id:s.month)}">${action}</button></div>`;
  return `<div class="task-grid">
    <section class="panel"><h2>Nākamā nodarbība</h2>
      ${next?slotItem(next,scheduleDate(next),'Atvērt'):'<p class="task-empty">Nav gaidāmu nodarbību ar noteiktu datumu.</p>'}
    </section>
    <section class="panel"><h2>Jāpabeidz</h2>
      ${incomplete.map(s=>slotItem(s,!s.date?'Nav datuma':scheduleDate(s),!s.date?'Norādīt datumu':'Norādīt tematu')).join('')}
      ${missing.map(t=>`<div class="task-item"><div><b>${E(t.id)}. ${E(t.name)}</b><small>Nav ieraksta</small></div>
        <button class="ghost" data-topic-records="${E(t.id)}">Atvērt apakštēmu</button></div>`).join('')}
      ${!incomplete.length&&!missing.length?'<p class="task-empty">Nav nepabeigtu uzdevumu.</p>':''}
    </section>
    <section class="panel"><h2>Izmaiņas manā grafikā</h2>
      ${changes.map(s=>slotItem(s,s.external||s.person!==s.original
        ?`${scheduleDate(s)} · Vadīs ${effective(s)}`
        :`${scheduleDate(s)} · Grafiks labots`,'Skatīt')).join('')||'<p class="task-empty">Nav reģistrētu izmaiņu gaidāmajās nodarbībās.</p>'}
    </section>
  </div>`;
}

function overview(){
  const done=allTopics.filter(t=>tDone(t.id)).length;
  const assignedBlocks=blockKeys.filter(b=>b.startsWith('3.')&&C.blocks[b].topics.every(t=>topicPeople(b,t.id).length)).length;
  const stats=[
    ['Mācību stundas',C.rows.length,'Sākotnējais apjoms'],
    ['Apakštēmas',allTopics.length,'Unikāli temati'],
    ['Temati ar gatavības atzīmi',done+' / '+allTopics.length,'Ierakstu gatavība'],
    ['Sadalītie 3. moduļa bloki',assignedBlocks+' / 6','Visas apakštēmas sadalītas']
  ];
  const blockCards=blockKeys.map(b=>{
    const block=C.blocks[b];
    const total=block.topics.length;
    const complete=block.topics.filter(t=>tDone(t.id)).length;
    const heading=`<span class="overview-topic-summary">
      <span class="overview-card-title"><span class="blockcode">${E(b)}.</span><strong>${E(block.name)}</strong></span>
      <small>${E(blockPeople(b).join(', ')||'Atbildīgie nav noteikti')}</small>
      <span class="overview-card-progress"><small>${complete}/${total} apakštēmas</small>
        <span class="progress" aria-hidden="true"><i style="width:${total?100*complete/total:0}%"></i></span></span>
    </span>`;
    const topics=`<ul class="overview-topic-list">${block.topics.map(topic=>`<li><button class="ghost" type="button" data-topic-records="${E(topic.id)}">
      <span><b>${E(topic.id)}.</b> ${E(topic.name)}</span><small>${E(topicPeople(b,topic.id).join(', ')||'Instruktors nav noteikts')} · ${E(tStatus(topic.id))}</small>
    </button></li>`).join('')}</ul>`;
    return folded('overview-topic:'+b,'overview-card overview-topic-card',heading,topics,{block:b,desktopOpen:false});
  }).join('');
  const instructorCards=PEOPLE.map(person=>{
    const assigned=allTopics.filter(t=>topicPeople(t.block,t.id).includes(person)).length;
    const blocks=blockKeys.filter(b=>blockPeople(b).includes(person));
    return `<article class="overview-card">
      <h3>${E(person)}</h3>
      <small>${blocks.length?'Bloki: '+E(blocks.join(', ')):'Nav piešķirtu bloku'}</small>
      <div class="overview-card-progress"><small>${assigned} apakšt.</small>
        <div class="progress" aria-hidden="true"><i style="width:${allTopics.length?100*assigned/allTopics.length:0}%"></i></div></div>
    </article>`;
  }).join('');
  return `<div class="hero"><div><div class="eyebrow">KOPĪGS PLĀNS · VIENS SATURS</div><h2>E-VAM mācību procesa koordinēšana</h2><p>Tematu atbildība, nodarbību ieraksti un aizvietošana vienuviet.</p></div><div class="actions overview-actions">
    <button class="primary" type="button" data-add-slot="planned">＋ Pievienot nodarbību</button>
    <button class="ghost" type="button" data-page="plan">Atvērt plānu →</button>
  </div></div>
    <div class="stats">${stats.map(([label,value,description])=>`<div class="stat"><small>${label}</small><div class="value">${value}</div><small>${description}</small></div>`).join('')}</div>
    <div class="layout overview-layout">
      ${folded('overview-blocks','panel','<span class="fold-heading">Mācību bloku pārskats</span>',
        `<div class="fold-actions"><button class="ghost" data-page="blocks">Sadalīt blokus</button></div><div class="overview-block-list">${blockCards}</div>`)}
      ${folded('overview-workload','panel','<span class="fold-heading">Instruktoru noslodze</span>',
        `<div class="overview-cards">${instructorCards}</div>`)}
    </div>`;
}
function monthHeading(month){
  const count=C.rows.filter(r=>!month||r.month===month).length;
  const hours=`${count} mācību ${count===1?'stunda':'stundas'}`;
  if(!filterMonth&&month)return `<div class="month-title"><b>${E(month)}</b><small>${hours}</small></div>`;
  const index=planMonths.indexOf(month);
  return `<div class="month-title month-picker">
    <select id="fm" aria-label="Plāna mēnesis">${opts(planMonths,month,'Visi mēneši')}</select>
    <small>${hours}</small>
    <div class="month-arrows">
      <button class="ghost month-arrow" id="prevMonth" ${index<=0?'disabled':''} aria-label="Iepriekšējais mēnesis">‹</button>
      <button class="ghost month-arrow" id="nextMonth" ${index===planMonths.length-1?'disabled':''} aria-label="Nākamais mēnesis">›</button>
    </div>
  </div>`;
}
function plan(){const ms=planMonths.filter(m=>!filterMonth||m===filterMonth);return `<div class="panel"><div class="sectionhead"><div><h2>Kalendārais tematiskais plāns</h2><p>${C.rows.length} stundas · apakštēmas, vadītāji, statuss un ieraksti vienuviet.</p></div><button id="csv">↓ Eksportēt CSV</button></div><div class="toolbar"><select id="fb" aria-label="Mācību bloks">${opts(blockKeys.map(b=>[b,`${b}. ${C.blocks[b].name}`]),filterBlock,'Visi bloki')}</select><select id="fk">${opts(Object.entries(K),filterKind,'Visi nodarbību veidi')}</select></div><div class="plan-legend"><span><i class="legend-dot theory"></i> Teorija / ieraksts</span><span><i class="legend-dot practice"></i> Prakse</span><span><i class="legend-dot check"></i> Pārbaude / konsultācija</span><span><i class="legend-dot completed"></i> Pabeigts</span></div><div class="plan-scroll" tabindex="0" aria-label="Tematiskā plāna mēneši"><div class="plan-months">${filterMonth?'':monthHeading('')}${ms.map(m=>{const cells=C.rows.filter(r=>r.month===m).sort((a,b)=>a.number-b.number).map(r=>{if((filterBlock&&r.block!==filterBlock)||(filterKind&&r.kind!==filterKind))return `<div class="plan-cell muted-cell"><small>${r.number}. stunda · Filtrēts</small></div>`;return `<article class="plan-cell ${isDone(r)?'done-cell':''}" data-block-color="${r.block.replace('.','-')}" data-kind="${r.kind}"><div class="cell-top"><span class="blockcode">${r.block}.</span><small>${r.number}. stunda</small></div><div class="cell-topics">${rowTopics(r).length?rowTopics(r).map(t=>{const a=C.blocks[r.block].topics.find(x=>x.id===t);return `<div class="topic-line"><span><b>${E(t)}.</b> ${E(a?.name||t)}</span><div class="topic-instructors">${instructorChips(topicPeople(r.block,t))}</div></div>`}).join(''):`<div class="topic-line"><b>${E(C.blocks[r.block].name)}</b><div class="topic-instructors">${instructorChips(rowPeople(r))}</div></div>`}</div><div class="cell-bottom"><span class="pill lesson-kind" data-kind="${r.kind}">${E(K[r.kind])}</span><div class="cell-state"><span class="status-dot ${isDone(r)?'done':''}"></span>${E(status(r))}</div>${recs(r).length?`<details class="plan-records"><summary>Saistītie ieraksti (${recs(r).length})</summary>${recLinks(r)}</details>`:''}${updated('lesson:'+r.id)}<button class="ghost" data-edit="${r.id}">Labot stundu / tematus</button></div></article>`}).join('');
    const scheduled=S.slots.filter(slot=>slot.month===m).length;
    const schedule=scheduled?`<div class="plan-month-empty"><button class="ghost" type="button" data-task-schedule="${E(m)}">Skatīt nodarbības grafikā (${scheduled})</button></div>`:'';
    const content=(cells||'<p class="plan-month-empty">Šajā mēnesī tematiskajā plānā nav ievadītu stundu.</p>')+schedule;
    if(filterMonth)return `<section class="plan-month">${monthHeading(m)}${content}</section>`;
    return folded('plan:'+m,'plan-month-section',
      `<span class="fold-heading">${E(m)}</span><small>${C.rows.filter(r=>r.month===m).length} st.${scheduled?` · ${scheduled} grafikā`:''}</small>`,
      `<div class="plan-month">${content}</div>`,{desktopOpen:Boolean(cells)});
  }).join('')}</div></div></div>`}
function editTopic(b,id){const t=C.blocks[b].topics.find(x=>x.id===id);modal('Apakštēmas instruktori',`<p><b>${E(id)}. ${E(t.name)}</b></p><form id="topicForm">${instructorChecks(topicPeople(b,id),'topic-person')}<small>Tukša izvēle atstāj apakštēmu bez atbildīgā.</small><div class="actions"><button class="primary">Saglabāt</button><button type="button" class="ghost" id="inheritTopic">Izmantot bloka noklusējumu</button></div></form>`);bindAllInstructors($('topicForm'),'topic-person');$('topicForm').onsubmit=async e=>{e.preventDefault();const a=[...$('topicForm').querySelectorAll('.topic-person:checked')].map(x=>x.value);if(await change(d=>{d.topicOwners[id]=a}))closeModal()};$('inheritTopic').onclick=async()=>{if(await change(d=>{delete d.topicOwners[id]}))closeModal()}}
const moodleActivity='https://moodle.1skola.lv/mod/bigbluebuttonbn/view.php?id=177797';

function moodleRecordingURL(input){
  try{
    const url=new URL(input);
    if(url.origin==='https://online.talmacibas.lv'&&!url.username&&!url.password&&
      /^\/playback\/presentation\/\d+\.\d+\/[0-9a-f]{40}-\d+\/?$/i.test(url.pathname)){
      return url.origin+url.pathname.replace(/\/$/,'');
    }
  }catch{}
  return '';
}

function blockSettings(block){
  return folded('topic-settings:'+block,'block-settings','Bloka iestatījumi',`<div class="block-settings-fields">
      <label class="field">Bloka noklusējuma instruktors<select data-owner="${E(block)}">${opts(PEOPLE,S.owners[block],'Nav noteikts')}</select>${updated('owner:'+block)}</label>
      <div><label class="field">Bloka piezīme<textarea data-note="${E(block)}" maxlength="500">${E(S.blockNotes[block]||'')}</textarea>${updated('note:'+block)}</label>
      <button class="ghost" data-save-note="${E(block)}">Saglabāt piezīmi</button></div>
    </div>`,{desktopOpen:false});
}

function blocks(){
  const entries=library();
  const topics=allTopics.filter(t=>{
    if((filterTopic&&t.id!==filterTopic)||(recordBlock&&t.block!==recordBlock))return false;
    const topicEntries=entries.filter(a=>a.topics.includes(t.id));
    if(filterPerson&&!topicPeople(t.block,t.id).includes(filterPerson)&&!topicEntries.some(a=>a.people.includes(filterPerson)))return false;
    const text=[t.id,t.name,...topicEntries.map(a=>[a.title,...a.people].join(' '))].join(' ');
    return !query||searchable(text).includes(searchable(query));
  });
  const blocks=blockKeys.filter(b=>topics.some(t=>t.block===b));
  return `<div class="topics-workspace">
    <form class="toolbar records-toolbar" id="recordSearch">
      <select id="recordBlock" aria-label="Mācību bloks">${opts(blockKeys.map(b=>[b,`${b}. ${C.blocks[b].name}`]),recordBlock,'Visi bloki')}</select>
      <select id="fp" aria-label="Instruktors">${opts([...new Set([...PEOPLE,...entries.flatMap(a=>a.people)])],filterPerson,'Visi instruktori')}</select>
      <select id="ft" aria-label="Apakštēma">${opts(allTopics.map(t=>[t.id,t.id+'. '+t.name]),filterTopic,'Visas apakštēmas')}</select>
      <div class="record-search"><input id="search" aria-label="Meklēt apakštēmu vai ierakstu" value="${E(query)}" placeholder="Meklēt apakštēmu vai ierakstu"><button>Meklēt</button></div>
    </form>
    <div class="record-groups">${blocks.map(b=>{
      const blockTopics=topics.filter(t=>t.block===b);
      const ids=new Set(blockTopics.map(t=>t.id));
      const count=entries.filter(a=>a.topics.some(id=>ids.has(id))).length;
      const focused=Boolean(filterTopic||recordBlock||query||filterPerson);
      const assigned=blockTopics.filter(t=>topicPeople(b,t.id).length).length;
      return folded(`topics:${b}:${filterTopic||recordBlock||(focused?'filtered':'all')}`,'record-group',
        `<span class="record-group-head"><span class="blockcode">${E(b)}.</span><span class="grow">
          <span class="fold-heading">${E(C.blocks[b].name)}</span><small>${assigned}/${blockTopics.length} apakštēmām ir instruktors · Ieraksti: ${count}</small>
        </span></span>`,
        `<div class="record-list">${blockTopics.map(t=>topicWorkRow(t,entries.filter(a=>a.topics.includes(t.id)))).join('')}</div>${blockSettings(b)}`,
        {block:b,mobileOpen:focused,desktopOpen:focused});
    }).join('')||'<div class="empty">Nav atbilstošu tematu</div>'}</div>
  </div>`;
}

function topicWorkRow(t,entries){
  const block=t.block;
  const hours=C.rows.filter(r=>rowTopics(r).includes(t.id)).length;
  return `<article class="record-card" data-block-color="${E(block.replace('.','-'))}">
    <div class="topic-work-row">
      <div class="record-header"><span class="blockcode">${E(t.id)}.</span>
        <div class="grow"><h3>${E(t.name)}</h3><small>Saistītās stundas: ${hours}</small></div>
      </div>
      <div class="record-assignees"><small>Atbildīgie instruktori</small>
        ${instructorChips(topicPeople(block,t.id))}
        <button class="ghost" data-topic="${E(t.id)}" data-block="${E(block)}">Mainīt instruktorus</button>
      </div>
      <label class="field">Temata gatavība<select data-topic-state="${E(t.id)}">${opts(STATES,tStatus(t.id))}</select></label>
      <button class="primary" data-new-record="${E(t.id)}">＋ Pievienot ierakstu</button>
    </div>
    ${entries.length?`<div class="record-links"><b>Ieraksti (${entries.length})</b>${recordLinks(entries,{editable:true})}</div>`:''}
    ${updated('topic:'+t.id)}${updated('topicState:'+t.id)}
  </article>`;
}
function scheduleCard(s,editable=true){const r=rowBy(s.lesson),block=slotBlock(s.lesson),date=s.date?s.date.split('T'):[],actualMonth=s.date?new Date(s.date+'Z').toLocaleString('lv-LV',{timeZone:'UTC',month:'short'}):'';return `<article class="slot calendar-card" data-person-color="${PEOPLE.indexOf(s.person)}"><div class="cell-top"><div class="date-tile"><b>${date[0]?E(date[0].slice(8)):'—'}</b><small>${E(actualMonth||s.month)}</small></div><div class="grow"><span class="pill ${s.status==='Novadīts'?'good':''}">${E(slotStatus(s))}</span><small>${s.number}. reize · ${E(scheduleDate(s))}</small></div></div><div class="slot-person"><small>${s.status==='Novadīts'?'Nodarbību vadīja':'Plānotais vadītājs'}</small><h3>${E(effective(s))}</h3>${s.external?`<span class="pill warn">Ārējais aizvietotājs</span><small>Plānotais: ${E(s.person)}</small>`:s.original&&s.person!==s.original?`<span class="pill warn">Aizvietots</span><small>Pirms maiņas: ${E(s.original)}</small>`:''}</div><div class="slot-topic"><small>Temats</small><h3>${E(slotTopic(s))}</h3>${block?slotBlockTopics(block):`<small>${r?E(K[r.kind])+' · '+E(r.month):'Izvēlies tematiskā plāna pozīciju'}</small>`}${s.note?`<p class="slot-note">${E(s.note)}</p>`:''}</div>${updated('slot:'+s.id)}${editable?`<div class="actions">${s.person===auth.name&&needsOutcome(s)?`<button class="primary" data-slot-outcome="${E(s.id)}">Atzīmēt norisi</button>`:''}<button data-slot="${E(s.id)}">Labot grafiku</button><button class="ghost" data-swap="${E(s.id)}" ${s.status!=='Plānots'?'disabled':''}>⇄ Aizvietot</button></div>`:''}</article>`}
const orderSlots=(a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.id.localeCompare(b.id);
function scheduleMonth(month,slots,{scope,selected,editable=true,personal=false}){
  if(selected&&month!==selected)return '';
  const items=slots.filter(s=>s.month===month).sort(orderSlots);
  const dated=items.filter(s=>s.date).length;
  return folded(`schedule:${scope}:${month}:${selected?'selected':'all'}`,'schedule-month',
    `<span class="fold-heading">${E(month)}</span><small>${dated}/${items.length} datumi noteikti</small>`,
    `<div class="calendargrid ${personal?'personal-grid':''}">${items.map(s=>scheduleCard(s,editable)).join('')||
      '<div class="empty">Šajā mēnesī nav nodarbību.</div>'}</div>`,
    {mobileOpen:Boolean(selected)});
}
function calendar(){const ss=S.slots.filter(s=>(!calendarMonth||s.month===calendarMonth)&&(!calendarPerson||s.person===calendarPerson)).sort(orderSlots);return `<div class="panel"><div class="sectionhead"><div><h2>Tiešsaistes nodarbību grafiks</h2><p>Kopīgo grafiku redz visi E-VAM instruktori.</p></div><div class="actions"><button class="primary" data-add-slot="1">＋ Pievienot nodarbību</button><button class="ghost" data-profile-schedule="${E(auth.name)}">Mans grafiks →</button></div></div><div class="toolbar"><select id="cm" aria-label="Grafika mēnesis">${opts(schedMonths,calendarMonth,'Visi mēneši')}</select><select id="cp" aria-label="Instruktors">${opts(PEOPLE,calendarPerson,'Visi instruktori')}</select></div><div class="schedule-months">${schedMonths.map(m=>scheduleMonth(m,ss,{scope:'calendar',selected:calendarMonth})).join('')}</div></div>`}
function personalSchedule(){const person=profilePerson||auth.name,own=person===auth.name,all=S.slots.filter(s=>s.person===person),visible=all.filter(s=>!personalMonth||s.month===personalMonth),assigned=allTopics.filter(t=>topicPeople(t.block,t.id).includes(person));return `<div class="panel"><div class="sectionhead"><div><div class="eyebrow">${own?'MANS PROFILS':'INSTRUKTORA PROFILS'}</div><h2>${E(person)} — grafiks</h2><p>${own?'Izvēlies savas nodarbību reizes, datumus, laikus un tematus. Izmaiņas redz arī kolēģi.':'Kolēģa grafiks no kopīgās datubāzes. Rediģēšana pieejama kopīgajā grafikā.'}</p></div><div class="actions">${own?'<button class="primary" data-add-slot="1">＋ Pievienot nodarbību</button>':''}<button class="ghost" data-page="calendar">Kopīgais grafiks</button></div></div><div class="profile-stats"><div class="stat"><small>Plānotās reizes</small><div class="value">${all.length}</div></div><div class="stat"><small>Datumi noteikti</small><div class="value">${all.filter(s=>s.date).length}</div></div><div class="stat"><small>Novadīts</small><div class="value">${all.filter(s=>s.status==='Novadīts').length}</div></div><div class="stat"><small>Piešķirtās apakštēmas</small><div class="value">${assigned.length}</div></div></div><div class="toolbar"><select id="pm" aria-label="Grafika mēnesis">${opts(schedMonths,personalMonth,'Visi mēneši')}</select></div><div class="schedule-months">${schedMonths.map(m=>scheduleMonth(m,visible,{scope:person,selected:personalMonth,editable:own,personal:true})).join('')}</div></div>${personalTopics(person,all,assigned)}`}

function personalTopics(person,slots,assigned){
  const topicSlots=new Map();
  for(const slot of slots.filter(s=>!s.external&&['Plānots','Novadīts'].includes(s.status)).sort(orderSlots)){
    for(const id of slotTopicIds(slot.lesson)){
      if(!topicSlots.has(id))topicSlots.set(id,[]);
      topicSlots.get(id).push(slot);
    }
  }
  const topics=allTopics.filter(t=>assigned.some(a=>a.id===t.id)||topicSlots.has(t.id));
  const groups={planned:[],done:[],available:[]};
  for(const topic of topics){
    const schedule=topicSlots.get(topic.id)||[];
    const planned=schedule.filter(s=>s.status==='Plānots');
    const done=schedule.filter(s=>s.status==='Novadīts');
    const state=tStatus(topic.id);
    const recordings=recordsFor(topic.id).filter(r=>safeLink(r.url)).length;
    const group=planned.length?'planned':(done.length||tDone(topic.id))?'done':'available';
    groups[group].push(`<article class="personal-topic-card" data-block-color="${E(topic.block.replace('.','-'))}">
      <div class="personal-topic-header"><span class="blockcode">${E(topic.id)}.</span><h4>${E(topic.name)}</h4></div>
      <div class="personal-topic-status"><span class="pill ${tDone(topic.id)?'good':''}">${E(state)}</span>
        <span class="pill ${recordings?'good':''}">${recordings?`Pieejami ieraksti: ${recordings}`:'Ieraksta nav'}</span></div>
      ${schedule.length?`<ul class="personal-topic-dates">${[...planned,...done].map(slot=>`<li><b>${E(slot.status)}</b> · ${E(scheduleDate(slot))}</li>`).join('')}</ul>`:''}
      <button class="ghost" data-topic-records="${E(topic.id)}">Atvērt apakštēmu</button>
    </article>`);
  }
  const sections=[['planned','Plānots vadīt','Nav ieplānotu apakštēmu.'],['done','Padarīts','Vēl nav pabeigtu apakštēmu.'],['available','Pieejams plānošanai','Nav citu atbildībā esošu apakštēmu.']];
  return folded('assigned:'+person,'panel personal-topics-panel',
    `<span class="fold-heading">Atbildībā esošās apakštēmas</span><small>${topics.length}</small>`,
    `<div class="personal-topic-groups">${sections.map(([key,title,empty])=>`<section class="personal-topic-group" data-topic-group="${key}">
      <h3>${title} <small>(${groups[key].length})</small></h3>
      ${groups[key].length?`<div class="personal-topic-grid">${groups[key].join('')}</div>`:`<p><small>${empty}</small></p>`}
    </section>`).join('')}</div>`,{mobileOpen:true});
}
function usersPage(){return `<div class="panel"><div class="sectionhead"><div><h2>Instruktoru konti</h2></div></div><div class="cards user-cards">${users.map(u=>{const events=S.log.filter(l=>l.person===u.name),last=events[0];return `<article class="blockcard" data-person-color="${PEOPLE.indexOf(u.name)}"><div class="user-card-head"><span class="user-avatar" aria-hidden="true">${E(initials(u.name))}</span><div><h3>${E(u.name)}</h3>${u.id===auth.id?'<small>Mans konts</small>':''}</div></div><p>Atbildīgie bloki: ${E(blockKeys.filter(b=>blockPeople(b).includes(u.name)).join(', ')||'Nav piešķirti')}</p><p>Izmaiņas vēsturē: <b>${events.length}</b></p><small>Pēdējā darbība: ${last?E(new Date(last.at).toLocaleString('lv-LV')):'Vēl nav'}</small>${last?`<p>${E(last.text)}</p>`:''}<div class="actions"><button class="ghost" data-profile-schedule="${E(u.name)}">${u.id===auth.id?'Mans grafiks':'Skatīt grafiku'} →</button></div></article>`}).join('')}</div></div>`}
function log(){return `<div class="panel"><div class="sectionhead"><h2>Izmaiņu vēsture</h2><small>Pēdējās 500 izmaiņas</small></div>${S.log.map(l=>`<div class="logitem"><b>${E(l.person)}</b> <small>${E(new Date(l.at).toLocaleString('lv-LV'))}</small><p>${E(l.text)}</p></div>`).join('')||'<div class="empty">Izmaiņu vēl nav.</div>'}</div>`}
function safeLink(s){try{return ['https:','http:'].includes(new URL(s).protocol)}catch{return false}}
function edit(id){const r=rowBy(id),v=S.lessons[id]||{};modal('Mācību stundas informācija',`<p><b>${E(C.blocks[r.block].name)}</b></p><small>${E(r.month)} · ${r.number}. stunda · ${E(K[r.kind])}</small><form id="editForm"><label class="field">Stundas statuss<select id="ls">${opts(STATES.filter(x=>x!=='Ieraksts gatavs'),v.status==='Ieraksts gatavs'?'Procesā':v.status||'Nav sākts')}</select></label><b>Stundai piesaistītās apakštēmas</b><div class="checks">${C.blocks[r.block].topics.map(t=>`<label class="checkline"><input type="checkbox" class="row-topic" value="${E(t.id)}" ${rowTopics(r).includes(t.id)?'checked':''}> ${E(t.id)}. ${E(t.name)}</label>`).join('')}</div><label class="field">Piezīme<textarea id="ln" maxlength="500">${E(v.note||'')}</textarea></label><div class="actions"><button class="primary">Saglabāt stundu</button></div></form><div class="actions">${topicsFor(r).map(t=>`<button class="ghost" data-hour-topic="${E(t)}">${E(t)}. Atvērt apakštēmu</button>`).join('')}</div>${recs(r).length?`<div class="record-links">${recLinks(r)}</div>`:''}`);$('modalBody').querySelectorAll('[data-hour-topic]').forEach(button=>button.onclick=()=>{closeModal();openTopic(button.dataset.hourTopic)});$('editForm').onsubmit=async e=>{e.preventDefault();const st=$('ls').value,note=$('ln').value,topics=[...document.querySelectorAll('.row-topic:checked')].map(e=>e.value);if(await change(d=>{d.lessons[id]={status:st,note};d.rowTopics[id]=topics}))closeModal()}}
const rigaDateTime=new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'
});

const rigaNow=()=>rigaDateTime.format(new Date()).replace(' ','T');
const needsOutcome=slot=>slot.status==='Plānots'&&Boolean(slot.date)&&slot.date<=rigaNow();
const blockSlotPrefix='block:';
function slotBlock(value){
  if(typeof value!=='string'||!value.startsWith(blockSlotPrefix))return '';
  const key=value.slice(blockSlotPrefix.length);
  return Object.prototype.hasOwnProperty.call(C.blocks,key)?key:'';
}
function slotTopicIds(value,state=S){
  const block=slotBlock(value);
  if(block)return C.blocks[block].topics.map(topic=>topic.id);
  const row=rowBy(value);
  return row?(state.rowTopics?.[row.id]??row.topics):[];
}
function slotTopic(slot){
  const block=slotBlock(slot.lesson);
  if(block)return `${block}. ${C.blocks[block].name}`;
  const row=rowBy(slot.lesson);
  return row?names(row):'Temats nav izvēlēts';
}
function slotBlockTopics(block){
  const topics=C.blocks[block].topics;
  return `<details class="slot-block-topics"><summary>Apakštēmas (${topics.length})</summary>
    <ul>${topics.map(topic=>`<li><b>${E(topic.id)}.</b> ${E(topic.name)}
      <small>${E(topicPeople(block,topic.id).join(', ')||'Instruktors nav noteikts')}</small></li>`).join('')}</ul></details>`;
}
const slotStatus=slot=>slot.status==='Atcelts'&&slot.date&&slot.date<=rigaNow()?'Nav novadīts':slot.status;

function editRecord(id='',topics=[]){
  const a=S.recordLibrary[id]||{title:topicTitle(topics[0])||'',url:'',people:[],topics,origins:[],aliases:[],review:false};
  modal(id?'Labot ierakstu':'Pievienot ierakstu',`<form id="recordForm">
    ${id?'':`<a class="button ghost" href="${moodleActivity}" target="_blank" rel="noopener noreferrer">Atvērt Moodle ierakstus ↗</a>`}
    <label class="field">Ieraksta nosaukums<input id="rt" maxlength="120" required value="${E(a.title)}"></label>
    <label class="field">Ieraksta atskaņošanas saite<input id="ru" type="url" maxlength="600" required value="${E(a.url)}" placeholder="https://…"></label>
    ${id?'':'<details class="record-options"><summary class="fold-summary">Vadītāji un papildu apakštēmas</summary>'}
    <b>Nodarbību vadīja</b>${instructorChecks(a.people,'rec-person')}
    <label class="field">Citi vadītāji (atdala ar semikolu)<input id="re" value="${E(a.people.filter(n=>!PEOPLE.includes(n)).join('; '))}"></label>
    <b>Apakštēmas, kuras aptver ieraksts</b><div class="checks">${allTopics.map(t=>`<label class="checkline"><input class="rec-topic" type="checkbox" value="${E(t.id)}" ${a.topics.includes(t.id)?'checked':''}> ${E(t.id)}. ${E(t.name)}</label>`).join('')}</div>
    ${id?'':'</details>'}${a.review?'<div class="notice">Migrēts ieraksts: pārbaudi saistītās apakštēmas.</div>':''}
    <div class="actions"><button class="primary">Saglabāt ierakstu</button>${id?'<button type="button" class="ghost" id="deleteRecord">Dzēst ierakstu</button>':''}</div>
  </form>`);
  const form=$('recordForm');
  const selectedTopics=()=>Array.from(form.querySelectorAll('.rec-topic:checked'),input=>input.value);
  bindAllInstructors(form,'rec-person');
  form.onsubmit=async event=>{
    event.preventDefault();
    const title=$('rt').value.trim(),enteredURL=$('ru').value.trim();
    const url=moodleRecordingURL(enteredURL)||enteredURL;
    const ts=selectedTopics();
    const people=[...new Set(Array.from(form.querySelectorAll('.rec-person:checked'),input=>input.value)
      .concat($('re').value.split(';').map(name=>name.trim()).filter(Boolean)))];
    if(url===moodleActivity){toast('Ielīmē konkrētā ieraksta atskaņošanas saiti.');return}
    if(!title||!safeLink(url)||!ts.length||people.length>30||people.some(n=>n.length>100)){
      toast('Pārbaudi nosaukumu, saiti, vadītājus un apakštēmas.');return;
    }
    if(library().some(v=>v.id!==id&&(v.url===url||moodleRecordingURL(v.url)===url))){
      toast('Šī saite jau ir katalogā. Papildini esošā ieraksta apakštēmas.');return;
    }
    const key=id||uid();
    const saved=await change(d=>{
      d.recordLibrary[key]={title,url,topics:ts,people,origins:a.origins||[],aliases:a.aliases||[],review:false};
      for(const topic of ts){
        if((!id||!a.topics.includes(topic))&&['Nav sākts','Procesā'].includes(d.topicStates?.[topic]))delete d.topicStates[topic];
      }
    });
    if(saved)closeModal();
  };
  if($('deleteRecord'))$('deleteRecord').onclick=async()=>{
    if(await removeRecord(id))closeModal();
  };
}

async function removeRecord(id){
  const record=Object.hasOwn(S.recordLibrary,id)?S.recordLibrary[id]:null;
  if(!record)return false;
  const approved=await confirmRemoval('Dzēst ierakstu?',`“${record.title}” tiks noņemts no E-VAM un visām saistītajām stundām un apakštēmām. Video Moodle paliks pieejams.`);
  return approved&&change(d=>{
    const current=d.recordLibrary[id];
    if(!current)return;
    if(!eq(record,current))throw Error('Ieraksts ir mainījies. Atver to vēlreiz.');
    delete d.recordLibrary[id];
  });
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-record-delete]');
  if(!button)return;
  const card=button.closest('.recordlink');
  const list=card.closest('#modalBody .record-links');
  if(!await removeRecord(button.dataset.recordDelete))return;
  if(list?.isConnected){
    const focusTarget=card.nextElementSibling?.querySelector('[data-record-delete]')||
      card.previousElementSibling?.querySelector('[data-record-delete]')||
      $('editForm')?.querySelector('button[type="submit"],button:not([type])');
    card.remove();
    if(!list.children.length)list.remove();
    focusTarget?.focus({preventScroll:true});
  }
});
function openPlannedSlot(){
  const now=rigaNow();
  const distance=slot=>slot.date?Math.abs(Date.parse(slot.date+'Z')-Date.parse(now+'Z')):Infinity;
  const choices=S.slots.filter(slot=>slot.status==='Plānots'&&slot.person===auth.name&&!slot.external)
    .sort((a,b)=>(distance(a)-distance(b))||orderSlots(a,b));
  editSlot(choices[0]?.id||'',choices);
}

function editSlot(id,planned=[],recordingDraft=''){
  const existing=S.slots.find(slot=>slot.id===id);
  if(id&&!existing)return;
  const creating=!existing;
  const slot=existing||{id:uid(),person:auth.name,original:auth.name,number:1,
    month:page==='calendar'?(calendarMonth||defaultMonth):page==='mine'?(personalMonth||defaultMonth):defaultMonth,
    date:'',lesson:'',status:'Plānots',note:'',external:''};
  const [slotDate='',slotTime='']=String(slot.date||'').split('T');
  const position=row=>[row.id,`${row.month} #${row.number} · ${names(row)} (${K[row.kind]})`];
  const blockOptions=blockKeys.map(block=>{
    const rows=C.rows.filter(row=>row.block===block);
    const topicCount=C.blocks[block].topics.length;
    if(!rows.length&&!topicCount)return '';
    const own=row=>rowPeople(row).includes(slot.person);
    rows.sort((a,b)=>Number(own(b))-Number(own(a)));
    const choices=rows.map(position);
    if(topicCount)choices.unshift([blockSlotPrefix+block,`Viss bloks · ${C.blocks[block].name} (${topicCount} apakštēmas)`]);
    return `<optgroup label="${E(block+'. '+C.blocks[block].name)}">${opts(choices,slot.lesson)}</optgroup>`;
  }).join('');
  modal('Nodarbības reize',`<p><b>${E(effective(slot))}</b>${creating?'':` · ${slot.number}. reize`}</p><form id="slotForm">
    ${planned.length?`<label class="field">Ieplānotā nodarbība<select id="slotSource">${opts(planned.map(item=>[item.id,`${scheduleDate(item)} · ${slotTopic(item)}`]),id,'＋ Jauna nodarbība')}</select></label>`:''}
    <fieldset class="slot-date-time"><legend>Datums un laiks (Latvijas laiks)</legend><div class="slot-date-time-fields">
      <label class="field">Datums<input type="date" id="sd" ${creating?'required':''} value="${E(slotDate)}"></label>
      <label class="field">Laiks<input type="time" id="st" ${creating?'required':''} value="${E(slotTime.slice(0,5))}"></label>
    </div></fieldset>
    <label class="field">Temats<select id="sl" data-option-search="Meklēt tematu" data-option-fold><option value="">Nav izvēlēts</option>${blockOptions}</select></label>
    <div id="slotSelectedBlock"></div>
    <label class="field">Statuss<select id="ss">${opts([['Plānots','Plānots'],['Novadīts','Novadīts'],['Atcelts',slot.date&&slot.date<=rigaNow()?'Nav novadīts':'Atcelts']],slot.status)}</select></label>
    <label class="field">Moodle ieraksta saite <small>Nav obligāta</small><input type="url" id="slotRecording" maxlength="600" placeholder="https://…" value="${E(recordingDraft)}"></label>
    <label class="field">Piezīme<textarea id="sn" maxlength="500" placeholder="Papildu informācija par nodarbību">${E(slot.note||'')}</textarea></label>
    <div class="actions"><button class="primary">Saglabāt grafiku</button>${creating?'':'<button type="button" class="ghost" id="deleteSlot">Dzēst nodarbību</button>'}</div>
  </form>`);
  if($('slotSource'))$('slotSource').onchange=event=>editSlot(event.target.value,planned,$('slotRecording').value);
  const paintBlock=()=>{
    const block=slotBlock($('sl').value);
    $('slotSelectedBlock').innerHTML=block?slotBlockTopics(block):'';
  };
  $('sl').addEventListener('change',paintBlock);
  paintBlock();
  $('slotForm').onsubmit=event=>{
    event.preventDefault();
    const day=$('sd').value,time=$('st').value;
    if(Boolean(day)!==Boolean(time)){
      toast('Norādi gan nodarbības datumu, gan laiku.');
      (day?$('st'):$('sd')).focus();
      return;
    }
    const enteredDate=day&&time?`${day}T${time}`:'';
    const date=enteredDate&&slot.date?.slice(0,16)===enteredDate?slot.date:enteredDate;
    const values={date,lesson:$('sl').value,status:$('ss').value,note:$('sn').value.trim()};
    if(values.date)values.month=monthOf(values.date);
    if(creating&&!values.date)return;
    const enteredURL=$('slotRecording').value.trim();
    const url=moodleRecordingURL(enteredURL)||enteredURL;
    const lesson=rowBy(values.lesson);
    if(url&&(!safeLink(url)||url===moodleActivity)){
      toast('Ielīmē konkrētā ieraksta atskaņošanas saiti.');return;
    }
    if(url&&!slotTopicIds(values.lesson).length){
      toast('Izvēlies tematu ar piesaistītu apakštēmu, lai saglabātu ierakstu.');return;
    }
    const recordId=uid();
    if(change(d=>{
      if(creating){
        const number=1+Math.max(0,...d.slots.filter(item=>item.person===slot.person&&item.month===values.month).map(item=>item.number));
        d.slots.push({...slot,...values,number});
      }else{
        const current=d.slots.find(item=>item.id===id);
        if(!eq(slot,current))throw Error('Grafiks ir mainījies. Atver nodarbību vēlreiz.');
        Object.assign(current,values);
      }
      if(url){
        const topicIds=slotTopicIds(values.lesson,d);
        const origins=lesson?[String(lesson.id)]:[];
        const title=slotBlock(values.lesson)?slotTopic(values):topicIds.map(topicTitle).join(' / ');
        d.recordLibrary??={};
        const found=Object.entries(d.recordLibrary).find(([,record])=>record.url===url||moodleRecordingURL(record.url)===url);
        if(found){
          const [,record]=found;
          record.topics=[...new Set([...record.topics,...topicIds])];
          record.origins=[...new Set([...(record.origins||[]),...origins])];
        }else{
          d.recordLibrary[recordId]={title:title.slice(0,120),url,
            people:[effective(slot)],topics:topicIds,origins,aliases:[],review:false};
        }
        for(const topic of topicIds){if(['Nav sākts','Procesā'].includes(d.topicStates?.[topic]))delete d.topicStates[topic]}
      }
    })){
      if(values.month&&page==='mine')personalMonth=values.month;
      if(values.month&&page==='calendar')calendarMonth=values.month;
      closeModal();render();
    }
  };
  if($('deleteSlot'))$('deleteSlot').onclick=async()=>{
    if(await confirmRemoval('Dzēst nodarbību?',scheduleDate(slot)+' · Nodarbība tiks noņemta no kopīgā grafika.')&&
      await change(d=>{d.slots=d.slots.filter(item=>item.id!==id)}))closeModal();
  };
}

function resolveSlot(id,status){
  if(change(d=>{
    const slot=d.slots.find(s=>s.id===id);
    if(!slot||slot.status!=='Plānots')throw Error('Nodarbības statuss jau ir mainīts.');
    slot.status=status;
  }))closeModal();
}

function slotOutcome(id){
  const slot=S.slots.find(s=>s.id===id);
  if(!slot||!needsOutcome(slot))return;
  modal('Vai nodarbība notika?',`<p><b>${E(slotTopic(slot))}</b></p>
    <p>${E(scheduleDate(slot))} · ${E(effective(slot))}</p>
    <div class="actions"><button class="primary" id="outcomeDone">Novadīts</button>
      <button class="ghost" id="outcomeMissed">Nav novadīts</button>
      <button class="ghost" id="outcomeSwap">Aizvietots</button>
      <button class="ghost" id="outcomeLater">Vēlāk</button></div>`);
  $('outcomeDone').onclick=()=>resolveSlot(id,'Novadīts');
  $('outcomeMissed').onclick=()=>resolveSlot(id,'Atcelts');
  $('outcomeSwap').onclick=()=>swap(id,true);
  $('outcomeLater').onclick=()=>{deferOutcomes=true;closeModal()};
}

function swap(id,held=false){
  const slot=S.slots.find(s=>s.id===id);
  if(!slot||slot.status!=='Plānots')return;
  modal('Aizvietošana',`<p><b>${E(slotTopic(slot))}</b></p><p>${E(scheduleDate(slot))} · ${E(effective(slot))}</p>
    <div class="swap-options"><button class="ghost" id="internalSwap">Izvēlēties instruktoru</button>
      <button class="ghost" id="externalSwap">Norādīt aizvietotāju bez E-VAM konta</button>
      ${slot.external?'<button class="ghost" id="restoreSwap">Atjaunot plānoto instruktoru</button>':''}</div>`);
  $('internalSwap').onclick=()=>swapInternal(slot,held);
  $('externalSwap').onclick=()=>{
    modal('Ārējais aizvietotājs',`<form id="extForm">
      <label class="field">Aizvietotāja vārds un uzvārds<input id="extName" maxlength="100" required value="${E(slot.external||'')}"></label>
      <div class="actions"><button class="primary">Apstiprināt aizvietošanu</button></div></form>`);
    $('extForm').onsubmit=event=>{
      event.preventDefault();
      const name=$('extName').value.trim();
      if(!name)return;
      if(change(d=>{
        const current=d.slots.find(s=>s.id===id);
        if(!eq(slot,current))throw Error('Grafiks ir mainījies. Atver nodarbību vēlreiz.');
        current.external=name;
        if(held)current.status='Novadīts';
      }))closeModal();
    };
  };
  if($('restoreSwap'))$('restoreSwap').onclick=async()=>{
    if(await confirmRemoval('Noņemt aizvietotāju?',slot.person+' atkal būs nodarbības vadītājs.')&&
      change(d=>{
        const current=d.slots.find(s=>s.id===id);
        if(!eq(slot,current))throw Error('Grafiks ir mainījies. Atver nodarbību vēlreiz.');
        current.external='';
      }))closeModal();
  };
}

function swapInternal(slot,held){
  const instructors=PEOPLE.filter(person=>person!==slot.person);
  modal('Aizvietošana un rotācija',`<form id="swapForm">
    <p><b>${E(slotTopic(slot))}</b> · ${E(scheduleDate(slot))}</p>
    <label class="field">Aizvietotājs<select id="swapPerson">${opts(instructors,'','Izvēlies instruktoru')}</select></label>
    <div id="rotationTarget"></div>
    <div class="swapbox"><p><b>Veikt rotāciju.</b> Aizvietotājs pārņem šo nodarbību. ${E(slot.person)} pārņem izvēlēto aizvietotāja nodarbību. Abu nodarbību datumi un temati paliek savās vietās.</p>
      <p><b>Neveikt rotāciju.</b> Aizvietotājs pārņem tikai šo nodarbību. Otra nodarbība paliek viņa grafikā.</p></div>
    <div class="actions"><button type="button" class="primary" id="rotate">Veikt rotāciju</button>
      <button type="button" class="ghost" id="coverOnly">Neveikt rotāciju</button>
      <button type="button" class="ghost" id="cancelRotation">Atcelt</button></div>
  </form>`);
  const eligible=(s,person)=>s.id!==slot.id&&s.person===person&&!s.external&&s.status==='Plānots'&&Boolean(s.date)&&s.date>rigaNow()&&s.date!==slot.date;
  let choices=[];
  const update=()=>{
    const person=$('swapPerson').value;
    choices=person?S.slots.filter(s=>eligible(s,person)).sort(orderSlots):[];
    $('rotationTarget').innerHTML=choices.length?`<label class="field">Nodarbība, ko pārņems ${E(slot.person)}<select id="swapTarget">${opts(choices.map(s=>[s.id,`${scheduleDate(s)} · ${slotTopic(s)}`]),choices.length===1?choices[0].id:'','Izvēlies nodarbību')}</select></label>`:
      (person?'<p><small>Aizvietotājam nav ieplānotas nākamās nodarbības rotācijai.</small></p>':'');
    styleSelects($('rotationTarget'));
    const sync=()=>{$('rotate').disabled=!$('swapTarget')?.value;$('coverOnly').disabled=!person};
    if($('swapTarget'))$('swapTarget').onchange=sync;
    sync();
  };
  const confirm=rotate=>{
    const person=$('swapPerson').value;
    const other=rotate?choices.find(s=>s.id===$('swapTarget')?.value):null;
    if(!instructors.includes(person)||(rotate&&!other))return;
    modal(rotate?'Apstiprināt rotāciju?':'Apstiprināt aizvietošanu?',`<div class="swapbox">
      <p>${E(scheduleDate(slot))} · ${E(slotTopic(slot))}<br><b>${E(slot.person)} → ${E(person)}</b></p>
      ${other?`<p>${E(scheduleDate(other))} · ${E(slotTopic(other))}<br><b>${E(person)} → ${E(slot.person)}</b></p>`:''}</div>
      <div class="actions"><button class="primary" id="confirmRotation">Apstiprināt</button>
        <button class="ghost" id="backRotation">Atgriezties</button></div>`);
    $('backRotation').onclick=()=>swapInternal(slot,held);
    $('confirmRotation').onclick=()=>{
      if(change(d=>{
        const current=d.slots.find(s=>s.id===slot.id);
        const next=other?d.slots.find(s=>s.id===other.id):null;
        if(!eq(slot,current)||(other&&(!eq(other,next)||!eligible(next,person)))){
          throw Error('Grafiks ir mainījies. Atver nodarbību vēlreiz.');
        }
        current.original=current.person;
        current.person=person;
        current.external='';
        if(held)current.status='Novadīts';
        if(next){next.original=next.person;next.person=slot.person;}
      }))closeModal();
    };
  };
  $('swapForm').onsubmit=event=>event.preventDefault();
  $('swapPerson').onchange=update;
  $('rotate').onclick=()=>confirm(true);
  $('coverOnly').onclick=()=>confirm(false);
  $('cancelRotation').onclick=closeModal;
  update();
}


const deviceNotifications=window.EVAM_deviceNotifications.create(String(auth.id),()=>openNotification());
let disconnectDevice, pushSyncPending=false;
window.EVAM_suspendDeviceNotifications=()=>disconnectDevice??=deviceNotifications.disconnect(true);

async function syncPushSchedule(){
  if(!window.EVAM_communications||!window.EVAM_CONFIG.pushPublicKey||pushSyncPending||window.EVAM_network.offline())return;
  pushSyncPending=true;
  try{await window.EVAM_communications('communicationsSync')}
  catch{}finally{pushSyncPending=false}
}

const notificationKey='evam-notifications:'+auth.id;
const legacyScheduleKey='evam-schedule-notices:'+auth.id;
let notificationMessages=[];
let notificationAssignments=new Map();
let selectedNotification='';
let deferOutcomes=false;
const promptedOutcomes=new Set();
try{
  const saved=JSON.parse(localStorage.getItem(notificationKey)||'null');
  if(saved&&Array.isArray(saved.messages)&&Array.isArray(saved.assignments)){
    notificationMessages=saved.messages;
    notificationAssignments=new Map(saved.assignments);
  }
}catch{}

function saveNotifications(){
  try{localStorage.setItem(notificationKey,JSON.stringify({messages:notificationMessages,assignments:[...notificationAssignments]}))}catch{}
}

function syncScheduleNotifications(){
  const assignments=new Map();
  const changes=[];
  for(const slot of confirmed.slots){
    if(!slot.original||slot.original===slot.person||![slot.original,slot.person].includes(auth.name))continue;
    const signature=JSON.stringify([slot.original,slot.person]);
    assignments.set(slot.id,signature);
    if(notificationAssignments.get(slot.id)===signature)continue;
    changes.push({id:slot.id,date:scheduleDate(slot),topic:slotTopic(slot),from:slot.original,to:slot.person,status:slotStatus(slot)});
  }
  if(changes.length){
    let legacy=new Map();
    try{legacy=new Map(JSON.parse(localStorage.getItem(legacyScheduleKey)||'[]'));localStorage.removeItem(legacyScheduleKey)}catch{}
    const read=changes.every(change=>legacy.get(change.id)===assignments.get(change.id));
    const notice={id:uid(),read,received:new Date().toISOString(),changes};
    notificationMessages.unshift(notice);
    if(!read)deviceNotifications.notify('notifications',notice.id);
    notificationMessages=notificationMessages.slice(0,100);
  }
  if(changes.length||!eq([...assignments],[...notificationAssignments])){
    notificationAssignments=assignments;
    saveNotifications();
  }
  paintNotificationBell();
}

const notificationDate=message=>new Date(message.received).toLocaleString('lv-LV',{
  dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Riga'
});

function notificationList(messages){
  if(!messages.length)return '<p class="notification-empty">Nav paziņojumu.</p>';
  return `<ul class="notification-list">${messages.map(message=>`<li><button type="button" class="ghost notification-item" data-notification="${E(message.id)}">
    ${message.read?'':'<span class="notification-dot" aria-label="Nelasīts"></span>'}
    <span><b>Mainīts nodarbību grafiks</b><small>${E(message.changes.map(change=>change.topic).join(' · '))}</small></span>
    <small>${E(notificationDate(message))}</small>
  </button></li>`).join('')}</ul>`;
}

function paintNotificationBell(){
  const unread=notificationMessages.filter(message=>!message.read).length;
  const counter=$('notificationCount');
  counter.hidden=!unread;
  counter.textContent=unread>99?'99+':String(unread);
  $('notificationBell').setAttribute('aria-label',unread?`Paziņojumi, nelasīti: ${unread}`:'Paziņojumi');
  const dropdown=$('notificationDropdown');
  if(!dropdown.hidden){
    const focus=document.activeElement;
    const focusId=focus?.dataset.notification;
    const allFocused=focus?.id==='allNotifications';
    dropdown.innerHTML=`<div class="notification-dropdown-title"><strong>Paziņojumi</strong><small>Nelasīti: ${unread}</small></div>
      ${notificationList(notificationMessages.slice(0,5))}<button type="button" id="allNotifications" class="ghost">Visi paziņojumi</button>`;
    if(focusId)Array.from(dropdown.querySelectorAll('[data-notification]')).find(el=>el.dataset.notification===focusId)?.focus();
    if(allFocused)$('allNotifications').focus();
  }
}

function closeNotificationDropdown(){
  $('notificationDropdown').hidden=true;
  $('notificationBell').setAttribute('aria-expanded','false');
}

function openNotification(id=''){
  const last=pageHistory.at(-1);
  if(!id&&page==='notifications'&&selectedNotification&&last?.page==='notifications'&&!last.selectedNotification){goBack();return}
  const message=notificationMessages.find(entry=>entry.id===id);
  if(message&&!message.read){message.read=true;saveNotifications()}
  if(page!=='notifications'||selectedNotification!==id)navigate('notifications',()=>{selectedNotification=id});
  ($('notificationDetailTitle')||$('heading')).focus();
}

function notificationPage(){
  const message=notificationMessages.find(entry=>entry.id===selectedNotification);
  if(!message)return `<section class="panel notification-page">${notificationList(notificationMessages)}</section>`;
  return `<article class="panel notification-page">
    <button class="ghost" type="button" data-notification="">← Visi paziņojumi</button>
    <h2 id="notificationDetailTitle" tabindex="-1">Mainīts nodarbību grafiks</h2>
    <p><small>Saņemts ${E(notificationDate(message))}</small></p>
    <div class="notification-details">${message.changes.map(change=>`<section class="notification-change">
      <h3>${E(change.topic)}</h3><p>${E(change.date)}</p>
      <dl><div><dt>Iepriekšējais vadītājs</dt><dd>${E(change.from)}</dd></div>
        <div><dt>Vadītājs pēc maiņas</dt><dd>${E(change.to)}</dd></div>
        <div><dt>Statuss maiņas brīdī</dt><dd>${E(change.status)}</dd></div></dl>
    </section>`).join('')}</div>
    <button class="ghost" type="button" id="notificationCalendar">Atvērt nodarbību grafiku</button>
  </article>`;
}

function showOutcomeReminder(){
  if(deferOutcomes||page==='notifications'||!$('notificationDropdown').hidden||document.hidden||document.querySelector('dialog[open]')||editing())return;
  const pending=S.slots.filter(s=>s.person===auth.name&&needsOutcome(s)&&!promptedOutcomes.has(s.id)).sort(orderSlots)[0];
  if(pending){
    promptedOutcomes.add(pending.id);
    slotOutcome(pending.id);
  }
}

$('notificationBell').onclick=()=>{
  if(!$('notificationDropdown').hidden){closeNotificationDropdown();return}
  $('notificationDropdown').hidden=false;
  $('notificationBell').setAttribute('aria-expanded','true');
  paintNotificationBell();
};
document.addEventListener('click',event=>{
  const item=event.target.closest('button[data-notification]');
  if(item)openNotification(item.dataset.notification);
  else if(event.target.closest('#allNotifications'))openNotification();
  else if(event.target.closest('#notificationCalendar'))navigate('calendar',()=>{calendarMonth='';calendarPerson=''})
  else if(!event.target.closest('#notificationControl'))closeNotificationDropdown();
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!$('notificationDropdown').hidden){closeNotificationDropdown();$('notificationBell').focus()}
});

function exportCSV(){let rows=[['Mēnesis','Nr.','Bloks','Temats','Veids','Instruktors','Statuss'],...C.rows.map(r=>[r.month,r.number,r.block,names(r),K[r.kind],owner(r),status(r)])];const csv='\ufeff'+rows.map(r=>r.map(s=>'"'+String(s).replace(/"/g,'""')+'"').join(';')).join('\r\n'),u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));let a=document.createElement('a');a.href=u;a.download='eVAM-tematiskais-plans.csv';a.click();URL.revokeObjectURL(u)}
function bind(){document.querySelectorAll('[data-slot-outcome]').forEach(button=>button.onclick=()=>slotOutcome(button.dataset.slotOutcome));document.querySelectorAll('[data-task-schedule]').forEach(button=>button.onclick=()=>navigate('calendar',()=>{calendarMonth=button.dataset.taskSchedule;calendarPerson=''}));document.querySelectorAll('[data-new-record]').forEach(e=>e.onclick=()=>editRecord('',[e.dataset.newRecord]));document.querySelectorAll('[data-record-edit]').forEach(e=>e.onclick=()=>editRecord(e.dataset.recordEdit));document.querySelectorAll('[data-topic-state]').forEach(e=>e.onchange=()=>{const t=e.dataset.topicState,v=e.value;change(d=>{d.topicStates[t]=v})});document.querySelectorAll('[data-add-slot]').forEach(e=>e.onclick=()=>e.dataset.addSlot==='planned'?openPlannedSlot():editSlot(''));const goMonth=(month,focusId)=>{
  filterMonth=month;
  render();
  const control=$(focusId);
  (control.disabled?$('fm').nextElementSibling:focusId==='fm'?control.nextElementSibling:control).focus({preventScroll:true});
};if($('fm'))$('fm').onchange=e=>goMonth(e.target.value,'fm');if($('prevMonth'))$('prevMonth').onclick=()=>goMonth(planMonths[planMonths.indexOf(filterMonth)-1],'prevMonth');if($('nextMonth'))$('nextMonth').onclick=()=>goMonth(planMonths[planMonths.indexOf(filterMonth)+1],'nextMonth');for(const [id,set] of [['fb',v=>filterBlock=v],['recordBlock',v=>{recordBlock=v;filterTopic=''}],['fp',v=>filterPerson=v],['fk',v=>filterKind=v],['cm',v=>calendarMonth=v],['cp',v=>calendarPerson=v],['pm',v=>personalMonth=v],['ft',v=>{filterTopic=v;recordBlock=''}]])if($(id))$(id).onchange=e=>{set(e.target.value);render()};if($('recordSearch'))$('recordSearch').onsubmit=e=>{e.preventDefault();query=$('search').value.trim();render()};if($('csv'))$('csv').onclick=exportCSV;document.querySelectorAll('[data-profile-schedule]').forEach(e=>e.onclick=()=>openProfileSchedule(e.dataset.profileSchedule));document.querySelectorAll('[data-topic-records]').forEach(e=>e.onclick=()=>openTopic(e.dataset.topicRecords));document.querySelectorAll('[data-topic]').forEach(e=>e.onclick=()=>editTopic(e.dataset.block,e.dataset.topic));document.querySelectorAll('[data-owner]').forEach(e=>e.onchange=()=>{let b=e.dataset.owner,v=e.value;change(d=>{if(v)d.owners[b]=v;else delete d.owners[b]},`${b}. bloks — ${v||'atbildīgais noņemts'}`)});document.querySelectorAll('[data-save-note]').forEach(e=>e.onclick=async()=>{let b=e.dataset.saveNote,v=document.querySelector(`[data-note="${b}"]`).value;if(!v.trim()&&S.blockNotes[b]&&!await confirmRemoval('Dzēst piezīmi?',C.blocks[b].name))return;change(d=>{if(v.trim())d.blockNotes[b]=v;else delete d.blockNotes[b]},`${b}. bloka piezīme aktualizēta`)});document.querySelectorAll('[data-edit]').forEach(e=>e.onclick=()=>edit(Number(e.dataset.edit)));document.querySelectorAll('[data-slot]').forEach(e=>e.onclick=()=>editSlot(e.dataset.slot));document.querySelectorAll('[data-swap]').forEach(e=>e.onclick=()=>swap(e.dataset.swap))}
$('modal').addEventListener('close',()=>setTimeout(showOutcomeReminder,0));
syncQueue();render();window.EVAM_BOOT.ready=true;
const deviceNotice=new URL(location.href);
if(deviceNotice.searchParams.has('deviceNotice')){
  deviceNotice.searchParams.delete('deviceNotice');
  history.replaceState(history.state,'',deviceNotice);
  openNotification();
}
syncPushSchedule();
if(window.EVAM_communications&&window.EVAM_CONFIG.pushPublicKey){
  setInterval(()=>{if(!document.hidden)syncPushSchedule()},30000);
  window.EVAM_network.subscribe(offline=>{if(!offline)syncPushSchedule()});
}
setTimeout(showOutcomeReminder,0);setInterval(showOutcomeReminder,15000);setTimeout(()=>{if(queue.length)flush()},0);setInterval(()=>{if(queue.length)flush();else refresh(true)},30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true)});window.addEventListener('focus',()=>refresh(true));

}
