'use strict';
(()=>{
const release='5.1.28';
const refreshParameter='evam-refresh';

function refreshRelease(){
  const url=new URL(location.href);
  const pageRelease=document.querySelector('meta[name="evam-release"]')?.content;
  const target=pageRelease&&pageRelease.localeCompare(release,'en',{numeric:true})>0?pageRelease:release;
  if(url.searchParams.get(refreshParameter)===target)return false;
  url.searchParams.set(refreshParameter,target);
  location.replace(url.href);
  return true;
}

if(document.querySelector('meta[name="evam-release"]')?.content!==release){
  if(!refreshRelease()){
    const splash=document.getElementById('startup');
    if(splash)splash.hidden=true;
    delete document.documentElement.dataset.sessionRestore;
    const output=document.getElementById('loginMessage');
    if(output)output.textContent='E-VAM faili vēl tiek atjaunoti. Pārlādē lapu pēc brīža.';
  }
  return;
}
const $=id=>document.getElementById(id), storageKey='evam-session-v3';
const url=String(window.EVAM_CONFIG?.url||'').trim();
const valid=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url);
let token='',challenge='',loading=false,mode='login',restoreController=null,restoreAfterReconnect=false;
window.EVAM_loginBusy=()=>!$('loginScreen').hidden&&(loading||
  [...$('authForm').querySelectorAll('input:not(:disabled)')].some(input=>input.value));
const message=(m,error=false)=>{$('loginMessage').textContent=m;$('loginMessage').classList.toggle('error',error)};
const startup=$('startup');
const startupMinimum=3000;
let startupShownAt=performance.now();
function showStartup(text){
  if(startup.hidden)startupShownAt=performance.now();
  $('startupStatus').textContent=text;
  startup.hidden=false;
}
async function hideStartup(){
  const elapsed=performance.now()-startupShownAt;
  if(!startup.hidden&&elapsed<startupMinimum){
    await new Promise(resolve=>setTimeout(resolve,startupMinimum-elapsed));
  }
  startup.hidden=true;
}

function revealPassword(button,visible){
  $(button.dataset.target).type=visible?'text':'password';
  button.textContent=visible?'Slēpt':'Rādīt';
  button.setAttribute('aria-label',visible?'Slēpt paroli':'Rādīt paroli');
}
document.querySelectorAll('.reveal').forEach(button=>{
  button.onclick=()=>revealPassword(button,$(button.dataset.target).type==='password');
});
async function request(action,extra={},externalSignal,target=url){if(window.EVAM_network?.offline()||navigator.onLine===false)throw Error('Nav interneta savienojuma.');if(!valid)throw Error('Nav konfigurēta Apps Script /exec adrese.');const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000),cancel=()=>controller.abort();externalSignal?.addEventListener('abort',cancel,{once:true});if(externalSignal?.aborted)cancel();try{const r=await fetch(target,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,...extra,...(token?{token}:{})}),redirect:'follow',credentials:'omit',cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('Servera HTTP kļūda '+r.status+'.');const data=await r.json();if(!data||typeof data.ok!=='boolean')throw Error('Serveris neatgrieza derīgu atbildi.');return data}catch(e){if(externalSignal?.aborted)throw Error('Atcelts.');if(e.name==='AbortError')throw Error('Serveris neatbildēja 30 sekundēs. Mēģini vēlreiz; parole nav jāatiestata.');if(e instanceof SyntaxError)throw Error('Darba vide šobrīd nav pieejama. Mēģini vēlreiz vēlāk.');if(e instanceof TypeError)throw Error('Neizdevās izveidot savienojumu. Mēģini vēlreiz.');throw e}finally{clearTimeout(timer);externalSignal?.removeEventListener('abort',cancel)}}
window.EVAM_request=(action,extra,signal)=>request(action,extra,signal);
const communicationsUrl=String(window.EVAM_CONFIG?.communicationsUrl||'').trim();
if(/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(communicationsUrl)){
  window.EVAM_communications=(action,extra)=>request(action,extra,undefined,communicationsUrl);
}
function erase(){token='';challenge='';try{sessionStorage.removeItem(storageKey);sessionStorage.removeItem('evam-session-v2')}catch{}}
const loginNoticeKey='evam-login-notice';
window.EVAM_expire=async(notice='',error=false)=>{
  try{await window.EVAM_suspendDeviceNotifications?.()}catch{}
  erase();
  if(notice)try{sessionStorage.setItem(loginNoticeKey,JSON.stringify({notice,error}))}catch{}
  $('appShell').hidden=true;
  location.reload();
};
window.EVAM_logout=async()=>{
  try{await window.EVAM_suspendDeviceNotifications?.()}catch{}
  try{
    const result=await request('logout');
    if(!result.ok&&result.code!=='AUTH')throw Error(result.error);
    window.EVAM_expire();
  }catch{
    window.EVAM_expire('Izrakstījies šajā ierīcē. Serverī sesija beigsies automātiski.',true);
  }
};
function loadApplication(){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='app.js?v='+release;
    const scriptURL=new URL(script.src);
    let initializationError;
    const capture=event=>{
      if(event.filename&&new URL(event.filename,location.href).pathname===scriptURL.pathname){
        initializationError=event.error||Error(event.message);
      }
    };
    window.addEventListener('error',capture);
    function done(error){
      window.removeEventListener('error',capture);
      if(error)reject(error);else resolve();
    }
    script.onload=()=>done(window.EVAM_BOOT?.ready?null:initializationError||Error('Darba vide nav gatava.'));
    script.onerror=()=>done(Error('Neizdevās ielādēt app.js.'));
    document.body.appendChild(script);
  });
}

async function enter(x){
  if(x.version!==5)throw Error('Serverim nepieciešama E-VAM V5 versija. Sazinies ar administratoru.');
  if(!x.ok||!x.course||!x.state||!x.user||!Array.isArray(x.users))throw Error(x.error||'Serveris neatgrieza nepieciešamos datus.');
  const sessionToken=x.token||token;
  if(!sessionToken)throw Error('Nav sesijas atslēgas.');
  token=sessionToken;
  try{sessionStorage.setItem(storageKey,token)}catch{}
  showStartup('Ielādē darba vidi…');
  window.EVAM_BOOT={course:x.course,state:x.state,rev:x.rev,user:x.user,users:x.users};
  try{
    await loadApplication();
  }catch(error){
    console.error('E-VAM darba vides inicializācija',error);
    if(refreshRelease())return;
    throw Error('Darba vidi neizdevās ielādēt (E-VAM '+release+'). Mēģini pārlādēt lapu.');
  }finally{
    delete window.EVAM_BOOT;
  }
  const url=new URL(location.href);
  if(url.searchParams.has(refreshParameter)){
    url.searchParams.delete(refreshParameter);
    history.replaceState(null,'',url.href);
  }
  $('loginScreen').hidden=true;
  $('appShell').hidden=false;
}

const views={login:['Pieslēgties','','Pieslēgties'],first:['Izveido savu paroli','Pirmā pieslēgšanās. Pirms piekļuves darba videi nomaini pagaidu paroli.','Saglabāt un pieslēgties'],change:['Mainīt paroli','Ievadi darba e-pastu, pašreizējo un jauno E-VAM paroli.','Mainīt paroli'],forgot:['Atjaunot paroli','Ievadi darba e-pastu. Uz reģistrēto adresi tiks nosūtīts vienreizējs kods.','Nosūtīt kodu'],recover:['Ievadi atjaunošanas kodu','Kods ir derīgs 15 minūtes. Pēc tam izveido jaunu paroli.','Atjaunot paroli']};
function field(wrap,ids,on){$(wrap).hidden=!on;ids.forEach(id=>{$(id).required=on;$(id).disabled=!on||loading})}
function display(){const v=views[mode];$('authTitle').textContent=v[0];$('authIntro').textContent=v[1];$('authIntro').hidden=mode==='login';$('loginSubmit').textContent=loading?'Notiek apstrāde…':v[2];$('loginSubmit').disabled=loading||!valid;
field('emailField',['username'],mode!=='first');field('currentField',['password'],['login','change'].includes(mode));field('codeField',['recoveryCode'],mode==='recover');field('newFields',['newPassword','confirmPassword'],['first','change','recover'].includes(mode));$('currentLabel').textContent=mode==='change'?'Pašreizējā parole':'Parole';$('loginLinks').hidden=mode!=='login';$('backLinks').hidden=mode==='login';$('recoveryLinks').hidden=mode!=='recover';document.querySelectorAll('.auth-link:not(#cancelRestore),.reveal').forEach(b=>b.disabled=loading)}
function lock(on){loading=on;display()}
function clearPasswords(){['password','newPassword','confirmPassword','recoveryCode'].forEach(id=>$(id).value='');document.querySelectorAll('.reveal').forEach(button=>revealPassword(button,false))}
function go(v,msg=''){if(v!=='first')challenge='';mode=v;clearPasswords();display();message(msg);}
$('forgotLink').onclick=()=>go('forgot');$('changeLink').onclick=()=>go('change');$('backLink').onclick=()=>go('login');$('resendLink').onclick=()=>go('forgot');
$('authForm').onsubmit=async e=>{e.preventDefault();if(loading||!valid)return;const username=$('username').value.trim().toLowerCase(),password=$('password').value,newPassword=$('newPassword').value,code=$('recoveryCode').value.trim();const m=mode;if(['first','change','recover'].includes(m)){if(newPassword!==$('confirmPassword').value){message('Jaunās paroles nesakrīt.',true);return}if(newPassword.length<14||newPassword.trim()!==newPassword){message('Jaunajai parolei jābūt vismaz 14 rakstzīmēm, bez atstarpēm sākumā vai beigās.',true);return}}
lock(true);message('Pārbauda…');const slow=setTimeout(()=>message('Serveris atbild lēnāk nekā parasti. Pārbaude vēl notiek…'),6000);try{let x;if(m==='login'){x=await request('login',{username,password});if(x.code==='BUSY'){message('Serveris aizņemts. Atkārto savienojumu…');await new Promise(r=>setTimeout(r,700));x=await request('login',{username,password});}if(!x.ok)throw Error(x.error);if(x.mustChange){if(!x.challenge)throw Error('Serveris neatgrieza paroles maiņas atļauju.');challenge=x.challenge;go('first');return}if(!x.user?.email)throw Error('Serveris neatgrieza lietotāja datus.');clearPasswords();await enter(x)}else if(m==='first'){x=await request('finishFirst',{challenge,newPassword});if(!x.ok)throw Error(x.error);challenge='';clearPasswords();await enter(x)}else if(m==='change'){x=await request('changeLogin',{username,password,newPassword});if(!x.ok)throw Error(x.error);go('login','Parole nomainīta. Pieslēdzies ar jauno paroli.')}else if(m==='forgot'){x=await request('requestRecovery',{username});if(!x.ok)throw Error(x.error);go('recover',x.message)}else if(m==='recover'){x=await request('recover',{username,code,newPassword});if(!x.ok)throw Error(x.error);go('login','Parole atjaunota. Pieslēdzies ar jauno paroli.')}}catch(err){message(err.message,true)}finally{clearTimeout(slow);lock(false);await hideStartup()}};
function finishRestore(){
  restoreController=null;
  $('cancelRestore').hidden=true;
  $('cancelStartupRestore').hidden=true;
  lock(false);
  delete document.documentElement.dataset.sessionRestore;
  hideStartup().then(()=>document.dispatchEvent(new Event('evam-session-ready')));
}

$('cancelRestore').onclick=$('cancelStartupRestore').onclick=()=>{
  restoreAfterReconnect=false;
  restoreController?.abort();
  erase();
  message('Ievadi e-pastu un paroli.');
  finishRestore();
  $('username').focus();
};

async function restoreSession(){
  restoreAfterReconnect=false;
  display();
  try{
    const savedNotice=sessionStorage.getItem(loginNoticeKey);
    sessionStorage.removeItem(loginNoticeKey);
    if(savedNotice){const {notice,error}=JSON.parse(savedNotice);message(notice,error)}
  }catch{}
  if(!valid){
    message('Lapa vēl nav savienota ar serveri. Administratoram jāiestata config.js.',true);
    finishRestore();
    return;
  }
  try{
    sessionStorage.removeItem('evam-session-v2');
    token=sessionStorage.getItem(storageKey)||'';
  }catch{}
  if(!token){
    finishRestore();
    return;
  }

  const controller=new AbortController();
  restoreController=controller;
  document.documentElement.dataset.sessionRestore='pending';
  lock(true);
  $('cancelRestore').hidden=false;
  $('cancelStartupRestore').hidden=false;
  showStartup('Atjauno sesiju…');
  const slow=setTimeout(()=>{if(restoreController===controller)showStartup('Serveris atbild lēnāk nekā parasti.')},6000);
  try{
    const result=await request('bootstrap',{},controller.signal);
    if(restoreController!==controller)return;
    if(!result.ok){
      if(result.code==='AUTH')erase();
      throw Error(result.error||'Sesiju neizdevās atjaunot.');
    }
    if(!result.user?.email)throw Error('Serveris neatgrieza lietotāja datus.');
    $('cancelRestore').hidden=true;
    $('cancelStartupRestore').hidden=true;
    await enter(result);
  }catch(error){
    if(restoreController!==controller)return;
    token='';
    restoreAfterReconnect=window.EVAM_network.offline();
    message(restoreAfterReconnect?'Esat bezsaistē. Sesiju atjaunosim, kad būs pieejams internets.':'Pieslēdzies vēlreiz. '+error.message,true);
  }finally{
    clearTimeout(slow);
    if(restoreController===controller)finishRestore();
  }
}
window.EVAM_network.subscribe(offline=>{
  if(!offline&&restoreAfterReconnect&&mode==='login'&&!window.EVAM_loginBusy())restoreSession();
});
restoreSession();
})();
