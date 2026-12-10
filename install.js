'use strict';

(()=>{
  const dialog=document.getElementById('installGuide');
  const title=document.getElementById('installTitle');
  const intro=document.getElementById('installIntro');
  const steps=document.getElementById('installSteps');
  const invitationActions=document.getElementById('installInvitationActions');
  const guideActions=document.getElementById('installGuideActions');
  const seenKey='evam-install-invitation-seen';

  function deviceGuide(){
    const ua=navigator.userAgent;
    const platform=navigator.userAgentData?.platform||navigator.platform;
    if(/iPhone|iPad|iPod/i.test(ua)||(/Mac/i.test(platform)&&navigator.maxTouchPoints>1)){
      return {
        device:/iPad/i.test(ua)||/Mac/i.test(platform)?'iPad':'iPhone',
        steps:[
          'Atver E-VAM pārlūkā Safari.',
          'Pieskaries kopīgošanas ikonai un izvēlies “Pievienot sākuma ekrānam” (Add to Home Screen).',
          'Ja redzi “Atvērt kā tīmekļa lietotni” (Open as Web App), ieslēdz šo iespēju. Tad pieskaries “Pievienot” (Add).'
        ]
      };
    }
    if(/Android/i.test(ua)||platform==='Android'){
      return {
        device:'Android',
        steps:[
          'Atver E-VAM pārlūkā Chrome vai citā Android pārlūkā, kas atbalsta instalēšanu.',
          'Atver pārlūka izvēlni ⋮ un izvēlies “Pievienot sākuma ekrānam” vai “Instalēt lietotni” (Install app).',
          'Ja tiek piedāvāta izvēle, izvēlies instalēšanu. Atver E-VAM no ikonas sākuma ekrānā.'
        ]
      };
    }
    if(/Mac/i.test(platform)&&/Safari/.test(ua)&&!/Chrome|Chromium|Edg\//.test(ua)){
      return {
        device:'macOS · Safari',
        steps:[
          'Safari izvēlnē “Fails” (File) izvēlies “Pievienot Dock” (Add to Dock).',
          'Nospied “Pievienot” (Add). E-VAM ikona parādīsies Dock joslā.',
          'Ja šī iespēja nav pieejama, atver E-VAM pārlūkā Chrome vai Edge un izmanto tā instalēšanas izvēlni.'
        ]
      };
    }
    if(/Edg\//.test(ua)){
      return {
        device:'Dators · Microsoft Edge',
        steps:[
          'Atver pārlūka izvēlni ⋯ un izvēlies “Lietotnes” (Apps).',
          'Izvēlies “Instalēt šo vietni kā lietotni” (Install this site as an app) un apstiprini.'
        ]
      };
    }
    return {
      device:/Chrome|Chromium/.test(ua)?'Dators · Chrome':'Dators',
      steps:[
        'Atver E-VAM pārlūkā Chrome. Adreses joslā nospied instalēšanas ikonu, ja tā ir redzama.',
        'Instalēšanu vari atrast arī pārlūka izvēlnē ⋮ sadaļā “Apraidīt, saglabāt un kopīgot” (Cast, save and share). Izvēlies “Instalēt E-VAM”.',
        'Apstiprini instalēšanu un turpmāk atver E-VAM no lietotņu izvēlnes.'
      ]
    };
  }

  function installed(){
    return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  }

  function showInstructions(){
    const guide=deviceGuide();
    title.textContent='Instalēšana · '+guide.device;
    intro.textContent=installed()?'E-VAM jau ir atvērts kā lietotne.':'';
    intro.hidden=!intro.textContent;
    steps.replaceChildren(...guide.steps.map(text=>{
      const item=document.createElement('li');
      item.textContent=text;
      return item;
    }));
    steps.hidden=false;
    invitationActions.hidden=true;
    guideActions.hidden=false;
    if(!dialog.open)dialog.showModal();
    guideActions.querySelector('button').focus();
  }

  document.addEventListener('click',event=>{
    if(event.target.closest('[data-install-instructions]'))showInstructions();
  });

  function showInvitation(){
    if(installed()||document.body.dataset.loginInfo==='open'||document.body.dataset.page==='info')return;
    try{
      if(!localStorage.getItem(seenKey)){
        localStorage.setItem(seenKey,'1');
        dialog.showModal();
      }
    }catch{
      // The guide remains available in settings if browser storage is unavailable.
    }
  }

  if(!document.getElementById('startup').hidden){
    document.addEventListener('evam-session-ready',showInvitation,{once:true});
  }else{
    showInvitation();
  }
})();
