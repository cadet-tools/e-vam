'use strict';

(()=>{
  const simulator=window.parent!==window&&new URLSearchParams(location.search).get('simulator')==='phone';
  const listeners=new Set();
  let simulatedOffline=false;

  const offline=()=>simulatedOffline||navigator.onLine===false;
  function notify(){
    const heading=document.getElementById('loginConnection');
    const message=document.getElementById('loginOffline');
    if(heading)heading.dataset.connection=offline()?'offline':'online';
    if(message)message.hidden=!offline();
    for(const listener of listeners)listener(offline());
  }
  window.addEventListener('offline',notify);
  window.addEventListener('online',notify);
  if(simulator){
    for(const link of document.querySelectorAll('#homeBrand, .login-brand a')){
      link.href='./?simulator=phone';
    }
    window.addEventListener('message',event=>{
      if(event.origin!==location.origin||event.source!==window.parent||typeof event.data?.evamSimulatorOffline!=='boolean')return;
      simulatedOffline=event.data.evamSimulatorOffline;
      notify();
    });
  }
  window.EVAM_network={offline,subscribe(listener){listeners.add(listener)}};
  notify();
})();
