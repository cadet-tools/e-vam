// E-VAM saziņas serveris. Ielīmē visu failu jaunā Apps Script projektā.

// WebApp.gs
function doGet(){
  return ContentService.createTextOutput(JSON.stringify({ok:true,service:'E-VAM communications'}))
    .setMimeType(ContentService.MimeType.JSON);
}

function installEvamPushTrigger(){
  const properties=PropertiesService.getScriptProperties();
  for(const key of ['EVAM_CORE_URL','COMMUNICATIONS_SHEET_ID','PUSH_RELAY_URL','PUSH_RELAY_SECRET']){
    if(!properties.getProperty(key))throw Error('Trūkst Script Property '+key);
  }
  SpreadsheetApp.openById(properties.getProperty('COMMUNICATIONS_SHEET_ID'));
  if(!ScriptApp.getProjectTriggers().some(trigger=>trigger.getHandlerFunction()==='deliverDeviceNotifications')){
    ScriptApp.newTrigger('deliverDeviceNotifications').timeBased().everyMinutes(1).create();
  }
}

function doPost(event) {
  const reply = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  try {
    const body=event.postData?.contents||'';
    if(!body||body.length>48000)return reply({ok:false,error:'Nederīgs pieprasījums.'});
    const request=JSON.parse(body);
    if(request.action!=='planSave'&&body.length>20000)return reply({ok:false,error:'Nederīgs pieprasījums.'});
    const properties=PropertiesService.getScriptProperties();
    const endpoint=properties.getProperty('EVAM_CORE_URL');
    const spreadsheetId=properties.getProperty('COMMUNICATIONS_SHEET_ID');
    if(!endpoint||!spreadsheetId||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint)) {
      return reply({ok:false,error:'Saziņas serveris vēl nav konfigurēts.'});
    }
    if(typeof request.token!=='string'||!request.token||request.token.length>512)return reply({ok:false,code:'AUTH',error:'Pieslēdzies vēlreiz.'});
    const auth=UrlFetchApp.fetch(endpoint,{method:'post',contentType:'text/plain;charset=UTF-8',muteHttpExceptions:true,
      payload:JSON.stringify({action:'bootstrap',token:request.token})});
    const session=JSON.parse(auth.getContentText());
    if(!session.ok||session.user?.id==null||!Array.isArray(session.users))return reply({ok:false,code:'AUTH',error:'Pieslēdzies vēlreiz.'});
    session.planEditors=(properties.getProperty('EVAM_PLAN_EDITOR_IDS')||'').split(',').map(id=>id.trim()).filter(Boolean);
    if(['deviceSubscribe','deviceTest'].includes(request.action)&&(!/^https:\/\//.test(properties.getProperty('PUSH_RELAY_URL')||'')||!properties.getProperty('PUSH_RELAY_SECRET'))){
      return reply({ok:false,error:'Web Push serveris vēl nav pieslēgts.'});
    }
    const lock=LockService.getScriptLock();
    if(!lock.tryLock(5000))return reply({ok:false,error:'Serveris ir aizņemts. Mēģini vēlreiz.'});
    try {
      const store=communicationsStore(SpreadsheetApp.openById(spreadsheetId));
      const result=handleCommunications(request,session,store,new Date().toISOString());
      SpreadsheetApp.flush();
      return reply(result);
    } finally {lock.releaseLock()}
  } catch(error) {
    return reply({ok:false,error:'Saziņas serveris nav pieejams. Mēģini vēlreiz.'});
  }
}

function communicationsStore(book){
  const collections=new Map();
  function collection(type,partition){
    const name=type==='chat-messages'?'chat-'+Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(partition))).slice(0,32):type;
    if(collections.has(name))return collections.get(name);
    const sheet=book.getSheetByName(name)||book.insertSheet(name);
    const size=sheet.getLastRow();
    const items=new Map();
    if(size)sheet.getRange(1,1,size,2).getValues().forEach(([key,json],index)=>items.set(String(key),{row:index+1,value:JSON.parse(json)}));
    const result={sheet,items};
    collections.set(name,result);
    return result;
  }
  return {
    get(type,key,partition){return collection(type,partition).items.get(key)?.value},
    list(type,partition){return Array.from(collection(type,partition).items.values(),entry=>entry.value)},
    set(type,key,value,partition){
      const {sheet,items}=collection(type,partition);
      const row=items.get(key)?.row||items.size+1;
      if(row>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),500);
      sheet.getRange(row,1,1,2).setValues([[key,JSON.stringify(value)]]);
      items.set(key,{row,value});
    }
  };
}

// Communications.gs
// Called with an authenticated E-VAM workspace response and a private store.
function handleCommunications(request, session, store, now) {
  if(request.action==='planRead'||request.action==='planSave')return handleCoursePlan(request,session,store,now);
  const account = String(session.user.id);
  const users = new Map(session.users.map(user => [String(user.id), user.name]));
  const reject = error => ({ok: false, error});
  const receiptKey = id => JSON.stringify([account, id]);
  const membersOnly = id => {
    const conversation = store.get('chats', String(id || ''));
    return conversation && conversation.members.includes(account) ? conversation : null;
  };
  const notifications = () => {
    const read = new Set(store.list('notices-read').filter(item => item.account === account).map(item => item.notice));
    return store.list('notices').filter(item => item.account === account).slice(-100).reverse()
      .map(item => ({id:item.id,received:item.received,changes:item.changes,read:read.has(item.id)}));
  };
  const conversations = () => store.list('chats').filter(chat => chat.members.includes(account))
    .map(chat => ({id:chat.id,title:chat.title,members:chat.members,updated:chat.updated,last:chat.last,lastMessage:chat.lastMessage,lastSender:chat.lastSender}))
    .sort((a,b) => b.updated.localeCompare(a.updated));

  if(request.action==='deviceSubscribe'||request.action==='deviceUnsubscribe'){
    return handleDeviceSubscription(request,account,store);
  }
  if(request.action==='deviceTest')return queueDeviceTest(request,account,store,now);
  if (request.action === 'communicationsSync') {
    const plan=typeof currentCoursePlan==='function'?currentCoursePlan(store):null;
    syncScheduleChanges(plan?{...session,course:plan.course}:session, store, now);
    const acknowledged=[];
    for (const id of Array.isArray(request.read) ? request.read.slice(0,100) : []) {
      const message = typeof id === 'string' && store.get('notices', id);
      if (message && message.account === account) {
        const key = receiptKey(id);
        if (!store.get('notices-read', key)) store.set('notices-read', key, {account,notice:id});
        acknowledged.push(id);
      }
    }
    return {ok:true,notifications:notifications(),conversations:conversations(),acknowledged,planRevision:plan?.revision||''};
  }
  if (request.action === 'chatCreate') {
    const members = [...new Set([account,...(Array.isArray(request.members) ? request.members.map(String) : [])])].sort();
    const title = typeof request.title === 'string' ? request.title.trim() : '';
    if (members.length<2 || members.length>30 || members.some(id=>!users.has(id)) || title.length>80 || (members.length>2&&!title)) {
      return reject('Pārbaudi sarunas nosaukumu un dalībniekus.');
    }
    const direct = !title && members.length===2;
    const requestId = typeof request.requestId==='string'&&/^[a-z0-9-]{16,80}$/i.test(request.requestId) ? request.requestId : '';
    if (!requestId) return reject('Neizdevās sākt sarunu. Mēģini vēlreiz.');
    const id = direct ? 'direct:'+JSON.stringify(members) : 'group:'+account+':'+requestId;
    if (!store.get('chats',id)) store.set('chats',id,{id,title,members,updated:now,last:''});
    return {ok:true,id,conversations:conversations()};
  }
  if (request.action === 'chatRead' || request.action === 'chatSend') {
    const chat = membersOnly(request.conversation);
    if (!chat) return reject('Saruna nav pieejama.');
    if (request.action === 'chatSend') {
      const body = typeof request.text === 'string' ? request.text.trim() : '';
      const requestId = typeof request.requestId === 'string' && /^[a-z0-9-]{16,80}$/i.test(request.requestId) ? request.requestId : '';
      if (!body||body.length>2000||!requestId) return reject('Ziņai jābūt no 1 līdz 2000 rakstzīmēm.');
      const id = JSON.stringify([chat.id,account,requestId]);
      const existing = store.get('chat-messages',id,chat.id);
      if (!existing) store.set('chat-messages',id,{id,conversation:chat.id,account,name:users.get(account),body,at:now},chat.id);
      // A retry also repairs the conversation preview if the message saved before a timeout.
      if ((existing?.at||now)>=chat.updated) store.set('chats',chat.id,{...chat,last:existing?.body||body,updated:existing?.at||now,lastMessage:id,lastSender:account});
      queueDeviceNotice(store,id,chat.members.filter(member=>member!==account),'chat',now);
    }
    const all = store.list('chat-messages',chat.id);
    const before = request.before ? all.findIndex(message=>message.id===request.before) : all.length;
    const end = before<0 ? all.length : before;
    return {ok:true,messages:all.slice(Math.max(0,end-50),end),more:end>50};
  }
  return reject('Darbība nav pieejama.');
}

function syncScheduleChanges(session, store, now) {
  const rev=Number(session.rev);
  const previous=store.get('schedule-scan','current');
  if (!Number.isFinite(rev)||!Array.isArray(session.state?.slots)||(previous&&rev<=previous.rev)) return;
  const entries=new Map();
  const next=Object.create(null);
  const accounts=new Map(session.users.map(user=>[user.name,String(user.id)]));
  const rows=new Map((session.course?.rows||[]).map(row=>[String(row.id),row]));
  const topics=new Map(Object.values(session.course?.blocks||{}).flatMap(block=>block.topics.map(topic=>[topic.id,topic.name])));
  for(const slot of session.state.slots){
    if(!slot.original||slot.original===slot.person)continue;
    const id=String(slot.id), signature=JSON.stringify([slot.original,slot.person]);
    next[id]=signature;
    if(previous?.assignments[id]===signature)continue;
    const row=rows.get(String(slot.lesson));
    const blockId=String(slot.lesson).match(/^block:([\d.]+)$/)?.[1];
    const block=blockId?session.course?.blocks?.[blockId]:null;
    const topicIds=session.state.rowTopics?.[slot.lesson]??row?.topics??[];
    const change={id,date:slot.date?String(slot.date).replace('T',' '):'Datums nav noteikts',
      topic:block?`${blockId}. ${block.name}`:(topicIds.map(topic=>topics.get(topic)||topic).join(' / ')||'Temats nav izvēlēts'),
      from:slot.original,to:slot.person,status:slot.status};
    for(const name of new Set([slot.original,slot.person])){
      const account=accounts.get(name);
      if(!account)continue;
      if(!entries.has(account))entries.set(account,[]);
      entries.get(account).push(change);
    }
  }
  for(const [account,changes] of entries){
    // A fixed key prevents duplicate delivery if the scan stops before its revision is saved.
    for(let offset=0;offset<changes.length;offset+=20){
      const id=JSON.stringify([rev,account,offset]);
      if(!store.get('notices',id))store.set('notices',id,{id,account,received:now,changes:changes.slice(offset,offset+20)});
      if(previous)queueDeviceNotice(store,id,[account],'notifications',now);
    }
  }
  store.set('schedule-scan','current',{rev,assignments:next});
}

// DevicePush.gs
function webPushEndpoint(value){
  return typeof value==='string' && value.length<=2048 &&
    /^https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*web\.push\.apple\.com|(?:[a-z0-9-]+\.)+notify\.windows\.com)(?:\/[^\s#]*)$/i.test(value);
}

function handleDeviceSubscription(request,account,store){
  if(request.action==='deviceUnsubscribe'){
    const endpoint=request.endpoint;
    if(webPushEndpoint(endpoint)&&store.get('push-devices',endpoint)?.account===account){
      store.set('push-devices',endpoint,{account,active:false});
    }
    return {ok:true};
  }
  const subscription=request.subscription;
  if(!webPushEndpoint(subscription?.endpoint)||
    !/^[A-Za-z0-9_-]{80,100}$/.test(subscription.keys?.p256dh||'')||
    !/^[A-Za-z0-9_-]{20,30}$/.test(subscription.keys?.auth||'')){
    return {ok:false,error:'Šīs ierīces Web Push abonements nav derīgs.'};
  }
  const {endpoint,keys}=subscription;
  store.set('push-devices',endpoint,{account,active:true,subscription:{endpoint,keys:{p256dh:keys.p256dh,auth:keys.auth}}});
  return {ok:true};
}

function queueDeviceTest(request,account,store,now){
  const endpoint=request.endpoint;
  const device=webPushEndpoint(endpoint)&&store.get('push-devices',endpoint);
  if(!device?.active||device.account!==account)return {ok:false,error:'Vispirms ieslēdz paziņojumus šajā ierīcē.'};
  const previous=store.get('push-test',endpoint);
  if(previous?.account===account&&Date.parse(now)-Date.parse(previous.at)<60000){
    return {ok:false,error:'Nākamo testa paziņojumu var nosūtīt pēc minūtes.'};
  }
  const tag='evam-test:'+now;
  const key=JSON.stringify([tag,endpoint]);
  store.set('push-outbox',key,{key,endpoint,account,kind:'test',tag,attempts:0,due:now});
  store.set('push-test',endpoint,{at:now,account});
  return {ok:true};
}

function queueDeviceNotice(store,id,accounts,kind,now){
  const recipients=new Set(accounts);
  for(const device of store.list('push-devices')){
    if(!device.active||!recipients.has(device.account))continue;
    const endpoint=device.subscription.endpoint;
    const key=JSON.stringify([id,endpoint]);
    if(!store.get('push-outbox',key))store.set('push-outbox',key,{key,endpoint,account:device.account,kind,tag:id,attempts:0,due:now});
  }
}

// Run from a one-minute Apps Script time-driven trigger.
function deliverDeviceNotifications(){
  const properties=PropertiesService.getScriptProperties();
  const gateway=properties.getProperty('PUSH_RELAY_URL');
  const secret=properties.getProperty('PUSH_RELAY_SECRET');
  if(!/^https:\/\//.test(gateway||'')||!secret)return;
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return;
  try{
    const store=communicationsStore(SpreadsheetApp.openById(properties.getProperty('COMMUNICATIONS_SHEET_ID')));
    const now=new Date().toISOString();
    const batch=store.list('push-outbox').filter(item=>!item.done && item.due<=now).slice(0,10);
    const calls=[];
    const outgoing=[];
    for(const item of batch){
      const device=store.get('push-devices',item.endpoint);
      if(!device?.active||device.account!==item.account){
        store.set('push-outbox',item.key,{...item,done:true});
        continue;
      }
      outgoing.push(item);
      calls.push({url:gateway,method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+secret},
        followRedirects:false,muteHttpExceptions:true,payload:JSON.stringify({subscription:device.subscription,
          alert:{account:item.account,kind:item.kind,tag:item.tag}})});
    }
    if(!calls.length){SpreadsheetApp.flush();return}
    let results=[];
    try{results=UrlFetchApp.fetchAll(calls)}catch{}
    outgoing.forEach((item,index)=>{
      const status=results[index]?.getResponseCode();
      const gone=status===404||status===410;
      if(gone)store.set('push-devices',item.endpoint,{account:item.account,active:false});
      const attempts=item.attempts+1;
      const done=gone||(status>=200&&status<300)||attempts>=6;
      store.set('push-outbox',item.key,{...item,attempts,done,due:new Date(Date.now()+60000*2**attempts).toISOString()});
    });
    SpreadsheetApp.flush();
  }finally{lock.releaseLock()}
}

// Plan.gs
function currentCoursePlan(store){
  return store.get('course-plan','current');
}

function handleCoursePlan(request,session,store,now){
  const current=currentCoursePlan(store);
  const revision=current?.revision||'';
  const account=String(session.user.id);
  const canEdit=(session.planEditors||[]).includes(account);
  if(request.action==='planRead')return {ok:true,revision,canEdit,course:current?.course||null};
  if(!canEdit)return {ok:false,error:'Šim kontam nav gada plāna rediģēšanas tiesību.'};
  if(request.revision!==revision)return {ok:false,error:'Plāns pa to laiku ir mainīts. Atver jaunāko plānu un atkārto labojumus.'};
  try{
    const course=evamNormalizeCourse(request.course);
    const previous=current?.course||session.course;
    validateCourseReferences(session.state||{},course,previous);
    // Keep the plan and its version in one record so readers always get a matching pair.
    const next={revision:now+'-'+(Number(current?.sequence||0)+1),sequence:Number(current?.sequence||0)+1,account,course};
    if(current)store.set('course-plan-history',revision,current);
    store.set('course-plan','current',next);
    return {ok:true,revision:next.revision,canEdit,course};
  }catch(error){
    return {ok:false,error:error.message};
  }
}

function validateCourseReferences(state,course,previous){
  const blocks=new Set(Object.keys(course.blocks));
  const topics=new Set(Object.values(course.blocks).flatMap(block=>block.topics.map(topic=>topic.id)));
  const rows=new Map(course.rows.map(row=>[String(row.id),row]));
  const previousRows=new Map((previous?.rows||[]).map(row=>[String(row.id),row]));
  const check=(set,code,label)=>{
    if(!set.has(String(code)))throw Error(`Plānā jāsaglabā ${label} ${code}, jo to izmanto darba vidē.`);
  };
  const checkRow=id=>{
    check(rows,id,'stunda ar ID');
    if(previousRows.has(id)&&previousRows.get(id).block!==rows.get(id).block){
      throw Error(`Stundu ar ID ${id} izmanto darba vidē. Tās bloku nevar mainīt.`);
    }
  };
  for(const code of Object.keys(state.owners||{}).concat(Object.keys(state.blockNotes||{})))check(blocks,code,'bloks');
  for(const code of Object.keys(state.topicOwners||{}).concat(Object.keys(state.topicStates||{})))check(topics,code,'apakštēma');
  for(const id of Object.keys(state.lessons||{}))checkRow(id);
  for(const [id,selected] of Object.entries(state.rowTopics||{})){
    checkRow(id);
    const allowed=new Set(course.blocks[rows.get(id).block].topics.map(topic=>topic.id));
    for(const code of selected)check(allowed,code,'apakštēma');
  }
  for(const record of Object.values(state.recordLibrary||{})){
    for(const code of record.topics||[])check(topics,code,'apakštēma');
    for(const id of record.origins||[])if(previousRows.has(String(id)))checkRow(String(id));
  }
  for(const slot of state.slots||[]){
    const id=String(slot.lesson||'');
    if(id.startsWith('block:'))check(blocks,id.slice(6),'bloks');
    else if(previousRows.has(id))checkRow(id);
  }
}

// Plāna pārbaude

const evamPlanMonths = ['Septembris','Oktobris','Novembris','Decembris','Janvāris','Februāris','Marts','Aprīlis','Maijs','Jūnijs','Jūlijs','Augusts'];
const evamPlanKinds = {T:'Teorija / ieraksts',P:'Prakse',PS:'Prakse + paškontrole',K:'Konsultācija + pārbaudes darbs',ALL:'Prakse + paškontrole + konsultācija + pārbaude'};
const evamPlanColumns = ['ID','Mēnesis','Stunda','Bloka kods','Bloka nosaukums','Apakštēmas kods','Apakštēmas nosaukums','Nodarbības veids'];
const evamPlanCode = /^\d{1,3}(?:\.\d{1,3}){0,3}$/;

function evamNormalizeCourse(course){
  if(!course?.blocks||typeof course.blocks!=='object'||Array.isArray(course.blocks)||!Array.isArray(course.rows)){
    throw Error('Failā jābūt mācību blokiem, apakštēmām un stundām.');
  }
  const blocks={};
  const topicIds=new Set();
  const label=(value,where)=>{
    const text=typeof value==='string'?value.trim():'';
    if(!text||text.length>220)throw Error(`Pārbaudi nosaukumu (${where}).`);
    return text;
  };
  for(const [code,block] of Object.entries(course.blocks)){
    if(!evamPlanCode.test(code)||!Array.isArray(block?.topics))throw Error(`Pārbaudi bloka kodu ${code}.`);
    blocks[code]={name:label(block.name,code),topics:block.topics.map(topic=>{
      const id=String(topic.id??'').trim();
      if(!evamPlanCode.test(id)||!id.startsWith(code+'.')||topicIds.has(id))throw Error(`Pārbaudi apakštēmas kodu ${id||'bez koda'} blokā ${code}.`);
      topicIds.add(id);
      return {id,name:label(topic.name,id)};
    })};
  }
  const rowIds=new Set(), positions=new Set();
  const rows=course.rows.map(row=>{
    const id=Number(row.id),number=Number(row.number),block=String(row.block??'').trim(),month=String(row.month??'').trim();
    const kind=String(row.kind??'').trim();
    const position=`${month} · ${number}. stunda`;
    if(!Number.isSafeInteger(id)||id<1||rowIds.has(id))throw Error(`Stundas ID ${row.id??'nav norādīts'} jābūt unikālam pozitīvam skaitlim.`);
    if(!evamPlanMonths.includes(month)||!Number.isSafeInteger(number)||number<1||positions.has(position))throw Error(`Pārbaudi mēnesi un stundas numuru (${position}).`);
    if(!Object.hasOwn(blocks,block)||!Object.hasOwn(evamPlanKinds,kind))throw Error(`Pārbaudi bloku un nodarbības veidu (${position}).`);
    const allowed=new Set(blocks[block].topics.map(topic=>topic.id));
    if(!Array.isArray(row.topics))throw Error(`Pārbaudi apakštēmu sarakstu (${position}).`);
    const topics=[...new Set(row.topics.map(topic=>String(topic).trim()))];
    if(topics.some(topic=>!allowed.has(topic)))throw Error(`Stundas apakštēmai jābūt izvēlētajā blokā (${position}).`);
    rowIds.add(id);positions.add(position);
    return {id,number,block,month,kind,topics};
  }).sort((a,b)=>evamPlanMonths.indexOf(a.month)-evamPlanMonths.indexOf(b.month)||a.number-b.number);
  if(!Object.keys(blocks).length||!rows.length)throw Error('Plānā jābūt vismaz vienam blokam un vienai stundai.');
  const months=evamPlanMonths.filter(month=>rows.some(row=>row.month===month));
  const result={months,blocks,rows};
  if(JSON.stringify(result).length>42000)throw Error('Importētais plāns pārsniedz glabātuves apjomu.');
  return result;
}

function evamPlanCSV(course){
  const lines=[evamPlanColumns];
  const usedTopics=new Set();
  const usedBlocks=new Set();
  for(const row of course.rows){
    const block=course.blocks[row.block];
    usedBlocks.add(row.block);
    const topics=row.topics.length?row.topics:[''];
    for(const id of topics){
      usedTopics.add(id);
      lines.push([row.id,row.month,row.number,row.block,block.name,id,block.topics.find(topic=>topic.id===id)?.name||'',row.kind]);
    }
  }
  for(const [code,block] of Object.entries(course.blocks)){
    const unused=block.topics.filter(topic=>!usedTopics.has(topic.id));
    for(const topic of unused)lines.push(['','','',code,block.name,topic.id,topic.name,'']);
    if(!usedBlocks.has(code)&&!block.topics.length)lines.push(['','','',code,block.name,'','','']);
  }
  return '\ufeff'+lines.map(line=>line.map(value=>{
    const text=String(value);
    const safe=/^[=+@-]/.test(text)?"'"+text:text;
    return '"'+safe.replace(/"/g,'""')+'"';
  }).join(';')).join('\r\n');
}

function evamImportCourse(text){
  const input=text.replace(/^\ufeff/,'').trim();
  if(!input)throw Error('Fails ir tukšs.');
  if(input.startsWith('{')){
    let data;
    try{data=JSON.parse(input)}
    catch{throw Error('JSON fails nav derīgs.')}
    return evamNormalizeCourse(data);
  }
  const delimiter=input.split('\n',1)[0].includes(';')?';':',';
  const entries=[];
  let row=[],value='',quoted=false;
  for(let i=0;i<input.length;i++){
    const char=input[i];
    if(char==='"'){
      if(quoted&&input[i+1]==='"'){value+='"';i++}
      else quoted=!quoted;
    }else if(!quoted&&char===delimiter){row.push(value);value=''}
    else if(!quoted&&(char==='\n'||char==='\r')){
      if(char==='\r'&&input[i+1]==='\n')i++;
      row.push(value);entries.push(row);row=[];value='';
    }else value+=char;
  }
  if(quoted)throw Error('Pārbaudi pēdiņas CSV failā.');
  row.push(value);entries.push(row);
  const columns=entries.shift();
  if(columns.length!==evamPlanColumns.length||columns.some((name,i)=>name.trim()!==evamPlanColumns[i])){
    throw Error('CSV kolonnu nosaukumi neatbilst gada plāna veidnei.');
  }
  const blocks={};
  const rows=new Map();
  for(const line of entries){
    if(line.every(cell=>!cell.trim()))continue;
    if(line.length!==evamPlanColumns.length)throw Error('Kādā CSV rindā trūkst kolonnas.');
    const [id,month,number,block,blockName,topicId,topicName,kind]=line.map(cell=>cell.trim().replace(/^'(?=[=+@-])/ ,''));
    if(!evamPlanCode.test(block))throw Error(`Nederīgs bloka kods: ${block}.`);
    const item=blocks[block]??={name:blockName,topics:[]};
    if(item.name!==blockName)throw Error(`Blokam ${block} failā ir vairāki nosaukumi.`);
    if(topicId){
      const topic=item.topics.find(entry=>entry.id===topicId);
      if(topic&&topic.name!==topicName)throw Error(`Apakštēmai ${topicId} failā ir vairāki nosaukumi.`);
      if(!topic)item.topics.push({id:topicId,name:topicName});
    }
    if(!id&&!month&&!number&&!kind)continue;
    const record=rows.get(id)??{id,month,number,block,kind,topics:[]};
    if(record.month!==month||record.number!==number||record.block!==block||record.kind!==kind)throw Error(`Pārbaudi atkārtoto stundas ID ${id}.`);
    if(topicId)record.topics.push(topicId);
    rows.set(id,record);
  }
  return evamNormalizeCourse({blocks,rows:[...rows.values()]});
}

if(typeof window!=='undefined')window.EVAM_coursePlan={months:evamPlanMonths,kinds:evamPlanKinds,normalize:evamNormalizeCourse,importFile:evamImportCourse,toCSV:evamPlanCSV};
