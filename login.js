'use strict';
(()=>{
const $=id=>document.getElementById(id), storageKey='evam-session-v2';
const url=String(window.EVAM_CONFIG?.url||'').trim();
const valid=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url);
let token='', loading=false;
const message=(m,error=false)=>{$('loginMessage').textContent=m;$('loginMessage').classList.toggle('error',error)};
function theme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('evam-theme',t)}catch{}$('loginTheme').textContent=t==='dark'?'☀ Gaišais režīms':'☾ Tumšais režīms'}
try{theme(localStorage.getItem('evam-theme')==='light'?'light':'dark')}catch{theme('dark')}
$('loginTheme').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
$('showPassword').onclick=()=>{const p=$('password');p.type=p.type==='password'?'text':'password';$('showPassword').textContent=p.type==='password'?'Rādīt':'Slēpt'};
async function request(action,extra={}){if(!valid)throw Error('Nav konfigurēta Apps Script /exec adrese.');const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),35000);try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,...extra,...(token?{token}:{})}),redirect:'follow',credentials:'omit',cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}catch(e){throw Error('Neizdevās sazināties ar Apps Script. Pārbaudi /exec adresi, izvietojumu un tīkla savienojumu.')}finally{clearTimeout(timer)}}
window.EVAM_request=request;
function erase(){token='';try{sessionStorage.removeItem(storageKey)}catch{}}
window.EVAM_expire=()=>{erase();$('appShell').hidden=true;location.reload()};
window.EVAM_logout=async()=>{try{const x=await request('logout');if(!x.ok&&x.code!=='AUTH')throw Error(x.error)}catch(e){alert('Lokālā sesija tiks slēgta, bet servera atsaukumu nevarēja apstiprināt. Sesija automātiski beigsies.') }finally{window.EVAM_expire()}};
async function enter(x){if(!x.ok||!x.course||!x.state||!x.user||!Array.isArray(x.users))throw Error(x.error||'Serveris neatgrieza nepieciešamos datus.');if(x.token)token=x.token;if(!token)throw Error('Nav sesijas atslēgas.');try{sessionStorage.setItem(storageKey,token)}catch{}window.EVAM_BOOT={course:x.course,state:x.state,rev:x.rev,user:x.user,users:x.users};await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='app.js';script.onload=resolve;script.onerror=()=>reject(Error('Neizdevās ielādēt app.js.'));document.body.appendChild(script)});$('loginScreen').hidden=true;$('appShell').hidden=false;delete window.EVAM_BOOT;}
function lock(on){loading=on;$('loginSubmit').disabled=on||!valid;$('username').disabled=on;$('password').disabled=on;$('loginSubmit').textContent=on?'Pieslēdzas…':'Pieslēgties'}
$('loginForm').onsubmit=async e=>{e.preventDefault();if(loading||!valid)return;const username=$('username').value.trim().toLowerCase(),password=$('password').value;lock(true);message('Pārbauda piekļuvi…');try{const x=await request('login',{username,password});if(!x.ok)throw Error(x.error);$('password').value='';await enter(x)}catch(err){erase();message(err.message,true)}finally{lock(false)}};
(async()=>{if(!valid){lock(false);message('Lapa vēl nav savienota ar serveri. Administratoram jāiestata config.js.',true);return}try{token=sessionStorage.getItem(storageKey)||''}catch{}if(!token)return;lock(true);message('Atjauno sesiju…');try{const x=await request('bootstrap');if(!x.ok)throw Error(x.error);await enter(x)}catch(e){erase();message('Pieslēdzies vēlreiz. '+e.message,true)}finally{lock(false)}})();
})();
