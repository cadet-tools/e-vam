'use strict';

(()=>{
  const defaults={mode:'dark',accent:'',blockColor:'',background:'plain',density:'standard'};
  const choices={
    mode:[['dark','Tumšs'],['light','Gaišs'],['system','Pēc ierīces']],
    background:[['plain','Vienkrāsains'],['gradient','Gradients'],['grid','Režģis']],
    density:[['standard','Standarta'],['compact','Kompakts']]
  };
  const colorKeys=['accent','blockColor'];
  const legacyAccents={blue:'#8fbbff',violet:'#cbb0ff',amber:'#f2bf75'};
  const validColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
  const rgb=color=>color.slice(1).match(/../g).map(channel=>parseInt(channel,16));
  const luminance=color=>rgb(color).reduce((sum,channel,i)=>{
    const value=channel/255;
    const linear=value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4;
    return sum+linear*[0.2126,0.7152,0.0722][i];
  },0);
  const contrast=(a,b)=>{
    const x=luminance(a)+0.05,y=luminance(b)+0.05;
    return Math.max(x,y)/Math.min(x,y);
  };
  function blend(from,to,amount){
    const target=rgb(to);
    return '#'+rgb(from).map((value,i)=>Math.round(value+(target[i]-value)*amount).toString(16).padStart(2,'0')).join('');
  }

  function readableAccent(color,backgrounds,dark){
    const target=dark?'#ffffff':'#000000';
    for(let step=0;step<20;step++){
      const tone=blend(color,target,step/20);
      if(backgrounds.every(background=>contrast(tone,background)>=4.5))return tone;
    }
    return target;
  }

  const key='evam-appearance';
  const themeMedia=matchMedia('(prefers-color-scheme: dark)');
  const settings={...defaults};
  try{
    const stored=JSON.parse(localStorage.getItem(key)||'null');
    const legacyMode=localStorage.getItem('evam-theme');
    if(legacyMode==='light'||legacyMode==='dark')settings.mode=legacyMode;
    for(const [name,options] of Object.entries(choices)){
      const value=stored?.[name];
      if(options.some(([option])=>option===value))settings[name]=value;
    }
    for(const name of colorKeys){
      const value=stored?.[name];
      if(validColor(value))settings[name]=value.toLowerCase();
    }
    if(typeof stored?.accent==='string'&&Object.hasOwn(legacyAccents,stored.accent)){
      settings.accent=legacyAccents[stored.accent];
    }
  }catch{}

  function apply(){
    const root=document.documentElement;
    const dark=settings.mode==='system'?themeMedia.matches:settings.mode==='dark';
    root.dataset.theme=dark?'dark':'light';
    root.dataset.background=settings.background;
    root.dataset.density=settings.density;
    const styles=getComputedStyle(root);
    const base=styles.getPropertyValue('--panel-base').trim();
    const fallbackAccent=styles.getPropertyValue('--accent-base').trim();
    const panel=settings.blockColor?blend(base,settings.blockColor,dark?0.14:0.09):base;
    root.style.setProperty('--panel',panel);
    root.toggleAttribute('data-custom-block-color',Boolean(settings.blockColor));
    if(settings.accent){
      const backgrounds=['--bg','--panel2','--side'].map(property=>styles.getPropertyValue(property).trim());
      const accent=readableAccent(settings.accent,[panel,...backgrounds],dark);
      root.style.setProperty('--accent',accent);
      root.style.setProperty('--accentink',contrast(accent,'#ffffff')>=contrast(accent,'#000000')?'#ffffff':'#000000');
      root.style.setProperty('--accentbg','color-mix(in srgb, var(--accent) 15%, var(--bg))');
    }else{
      for(const property of ['--accent','--accentink','--accentbg'])root.style.removeProperty(property);
    }
    document.querySelectorAll('input[data-appearance-color]').forEach(input=>{
      const key=input.dataset.appearanceColor;
      const value=settings[key]||(key==='accent'?fallbackAccent:base);
      if(input.value!==value)input.value=value;
      input.nextElementSibling.textContent=value.toUpperCase();
    });

    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#101a27':'#f3f6fb');
    document.querySelectorAll('[data-theme-choice]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.themeChoice===root.dataset.theme));
    });
    document.querySelectorAll('[data-appearance-key]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.appearanceValue===settings[button.dataset.appearanceKey]));
    });
  }

  function save(){
    try{localStorage.setItem(key,JSON.stringify(settings))}catch{}
    apply();
  }

  document.addEventListener('input',event=>{
    const input=event.target;
    const name=input.dataset?.appearanceColor;
    if(colorKeys.includes(name)&&validColor(input.value)){
      settings[name]=input.value.toLowerCase();
      apply();
    }
  });

  document.addEventListener('change',event=>{
    if(colorKeys.includes(event.target.dataset?.appearanceColor))save();
  });

  document.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {themeChoice,appearanceKey,appearanceValue}=button.dataset;
    if(button.id==='resetAppearance'){
      Object.assign(settings,defaults);
      save();
    }else if(themeChoice==='light'||themeChoice==='dark'){
      settings.mode=themeChoice;
      save();
    }else if(Object.hasOwn(choices,appearanceKey)&&choices[appearanceKey].some(([value])=>value===appearanceValue)){
      settings[appearanceKey]=appearanceValue;
      save();
    }
  });
  themeMedia.addEventListener('change',()=>{if(settings.mode==='system')apply()});
  window.EVAM_appearance={choices,apply};
  apply();
})();
