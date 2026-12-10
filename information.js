'use strict';

(()=>{
  const titles={'par-riku':'Par rīku',privatums:'Privātuma politika'};
  const template=document.getElementById('infoContent');
  const loginInfo=document.getElementById('loginInfo');
  const loginCard=document.querySelector('#loginScreen .login-card');

  function content(id,includeBack=true){
    const section=template.content.querySelector('[data-info-section="'+id+'"]');
    return `<div class="info-panel panel">${includeBack?'<button class="ghost" type="button" data-info-back>← Atpakaļ</button>':''}${section.outerHTML}</div>`;
  }

  function show(id){
    if(!Object.hasOwn(titles,id))return;
    if(document.getElementById('appShell').hidden){
      document.body.dataset.loginInfo='open';
      loginCard.hidden=true;
      loginInfo.innerHTML=content(id);
      loginInfo.hidden=false;
      loginInfo.querySelector('[data-info-back]').focus();
      window.scrollTo(0,0);
    }else{
      window.EVAM_openInfo(id);
    }
  }

  document.addEventListener('click',event=>{
    const link=event.target.closest('[data-info-link]');
    if(link){
      event.preventDefault();
      show(link.dataset.infoLink);
    }else if(event.target.closest('[data-info-back]')){
      if(document.getElementById('appShell').hidden){
        loginInfo.hidden=true;
        loginCard.hidden=false;
        delete document.body.dataset.loginInfo;
      }else{
        window.EVAM_closeInfo();
      }
      window.scrollTo(0,0);
      const screen=document.getElementById('appShell').hidden?'loginScreen':'appShell';
      document.querySelector('#'+screen+' [data-info-link]')?.focus({preventScroll:true});
    }
  });

  window.EVAM_information={titles,content};
  const linkedSection=location.hash.slice(1);
  if(Object.hasOwn(titles,linkedSection)){
    const openLinked=()=>{
      history.replaceState(null,'',location.pathname+location.search);
      show(linkedSection);
    };
    if(document.documentElement.dataset.sessionRestore){
      document.addEventListener('evam-session-ready',openLinked,{once:true});
    }else{
      openLinked();
    }
  }
})();
