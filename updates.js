'use strict';

(()=>{
  const banner=document.getElementById('updateBanner');
  const label=document.getElementById('updateVersionLabel');
  const blocker=document.getElementById('updateBlocker');
  const current=document.querySelector('meta[name="evam-release"]')?.content;
  let newerVersion='';
  let lastCheck=0;
  let dismissedVersion='';
  let checking;

  function report(message){
    const status=document.getElementById('updateCheckStatus');
    if(status)status.textContent=message;
  }

  function offer(){
    if(!newerVersion||dismissedVersion===newerVersion||banner.open||
      !document.getElementById('startup').hidden||document.querySelector('dialog[open]')||window.EVAM_loginBusy?.())return;
    blocker.textContent='';
    banner.showModal();
  }

  function postpone(){
    dismissedVersion=newerVersion;
    banner.close();
  }
  document.getElementById('laterUpdate').onclick=postpone;
  banner.addEventListener('cancel',event=>{
    event.preventDefault();
    postpone();
  });
  document.addEventListener('close',event=>{if(event.target!==banner)offer()},true);
  document.addEventListener('evam-session-ready',offer);

  function check(manual=false){
    if(manual){dismissedVersion='';report('Pārbauda atjauninājumus…')}
    if(window.EVAM_network.offline()){
      if(manual)report('Pārbaudei vajadzīgs interneta savienojums.');
      return;
    }
    if(!checking){
      if(!manual&&Date.now()-lastCheck<5000){offer();return}
      lastCheck=Date.now();
      const url=new URL('version.json',location.href);
      url.searchParams.set('check',String(lastCheck));
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),10000);
      checking=fetch(url,{cache:'no-store',signal:controller.signal})
        .then(response=>{
          if(!response.ok)throw Error('Atjauninājumu pārbaude neizdevās.');
          return response.json();
        })
        .then(({version})=>{
          if(typeof version!=='string'||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Nederīgs versijas numurs.');
          newerVersion=version.localeCompare(current,'en',{numeric:true})>0?version:'';
          if(newerVersion)label.textContent='Pieejama E-VAM '+newerVersion;
          if(newerVersion)offer();else if(banner.open)banner.close();
          return newerVersion;
        })
        .finally(()=>{
          clearTimeout(timeout);
          checking=null;
        });
    }
    checking.then(version=>{
      if(manual)report(version?'Pieejama versija '+version+'.':'Tev ir jaunākā versija.');
    }).catch(()=>{
      if(manual)report('Neizdevās pārbaudīt atjauninājumus. Mēģini vēlreiz.');
    });
  }

  document.addEventListener('click',event=>{
    if(event.target.closest('[data-check-updates]'))check(true);
  });

  document.getElementById('applyUpdate').onclick=()=>{
    if(!newerVersion)return;
    if(window.EVAM_network.offline()){
      blocker.textContent='Atjaunināšanai vajadzīgs interneta savienojums.';
      return;
    }
    if(window.EVAM_loginBusy?.()||window.EVAM_hasUnsavedWork?.()){
      blocker.textContent='Pabeidz iesākto un sagaidi sinhronizāciju, tad atjaunini lapu.';
      return;
    }
    const url=new URL(location.href);
    url.searchParams.set('evam-refresh',newerVersion);
    location.replace(url.href);
  };

  function checkVisible(){
    if(!document.hidden)check();
  }
  window.addEventListener('focus',checkVisible);
  window.addEventListener('pageshow',checkVisible);
  document.addEventListener('visibilitychange',checkVisible);
  window.EVAM_network.subscribe(offline=>{
    if(!offline){lastCheck=0;checkVisible()}
  });
  setInterval(checkVisible,5*60*1000);
  checkVisible();
})();
