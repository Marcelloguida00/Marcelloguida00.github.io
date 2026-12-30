{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fermo=matchMedia('(prefers-reduced-motion: reduce)').matches;
const N=47;
const sbloccata=()=>document.documentElement.classList.contains('libera');

// Carica una sequenza di fotogrammi Blender e la tiene gia decodificata, alla misura che serve
// I fotogrammi pari sono nella serie intera (hero_00), i dispari in quella intermedia (h_01)
const due=n=>String(n).padStart(2,'0');
const carica=(nome,quanti,cv,dove=[])=>{
  const largo=Math.round(Math.min(cv.width,Math.max(480,cv.clientWidth*Math.min(devicePixelRatio,1.5))));
  return Promise.all(Array.from({length:quanti},async(_,i)=>{
    const im=new Image();im.src=i%2?`f/${nome[0]}_${due(i)}.webp`:`f/${nome}_${due(i/2)}.webp`;
    try{await im.decode()}catch{return}
    try{dove[i]=await createImageBitmap(im,{resizeWidth:largo,resizeQuality:'high'})}catch{dove[i]=im}
  })).then(()=>dove);
};
const disegna=(cv,im)=>{if(!im)return;const c=cv.getContext('2d');c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,cv.width,cv.height);c.drawImage(im,0,0,cv.width,cv.height)};
// Posizione con la virgola: fonde i due fotogrammi vicini, cosi non si vede lo scatto
const sfuma=(cv,fr,x)=>{
  const i=Math.floor(x),q=x-i,a=fr[i],b=fr[i+1];
  if(q<.01||!a||!b)return disegna(cv,a||b);
  const c=cv.getContext('2d'),w=cv.width,h=cv.height;
  c.globalCompositeOperation='copy';c.globalAlpha=1-q;c.drawImage(a,0,0,w,h);
  c.globalCompositeOperation='lighter';c.globalAlpha=q;c.drawImage(b,0,0,w,h);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
};
// Insegue il valore richiesto e rallenta arrivando, alla stessa velocita su ogni schermo
const molla=(fai,rapida)=>{
  let ora=null,meta=0,id=0,t0=0;
  const passo=t=>{
    const dt=Math.min(.05,Math.max(0,(t-t0)/1000));t0=t;
    ora+=(meta-ora)*(1-Math.exp(-dt*rapida));if(Math.abs(meta-ora)<.01)ora=meta;
    fai(ora);id=ora===meta?0:requestAnimationFrame(passo);
  };
  return(v,subito)=>{
    meta=v;
    if(ora===null||subito||fermo){ora=v;fai(v)}
    else if(!id&&ora!==meta){t0=performance.now();id=requestAnimationFrame(passo)}
  };
};

// 1. Apertura: la sirena si gira e accende la supernova, poi segue il mouse (sul telefono, lo scorrimento)
{
  const cv=$('#sirena'),M=33,centro=16;
  const finale=new Image();finale.src='sirena.webp';
  const pronta=finale.decode().catch(()=>{});
  const fine=()=>pronta.then(()=>{cv.width=cv.height=1400;disegna(cv,finale)});
  // 33 angoli, da quasi di taglio a frontale come nel marchio; quello centrale e il fotogramma migliore
  const segui=gira=>{
    gira[centro]=finale;
    const vai=molla(x=>sfuma(cv,gira,x),4.5);vai(centro,true);
    const verso=v=>vai(Math.min(M-1,Math.max(0,v)));
    if(matchMedia('(hover:hover) and (pointer:fine)').matches){
      const s=$('.hero');
      s.addEventListener('pointermove',e=>verso((1-e.clientX/innerWidth)*(M-1)));
      s.addEventListener('pointerleave',()=>verso(centro));
    }else addEventListener('scroll',()=>{if(scrollY<innerHeight)verso(centro+scrollY/innerHeight*1.4*(M-1-centro))},{passive:true});
  };
  if(fermo)fine();
  else{
    // parte appena arrivano i primi fotogrammi e non supera mai quelli gia pronti
    const fr=[];let x=0,t0=0,tutti=false;carica('hero',N,cv,fr).then(()=>{tutti=true});
    const passo=t=>{
      const dt=t0?Math.min(.05,(t-t0)/1000):0;t0=t;
      let pronti=0;while(fr[pronti])pronti++;
      if(pronti>7||tutti){x=Math.min(x+dt*(N-1)/1.9,Math.max(0,pronti-1));sfuma(cv,fr,x)}
      if(x<N-1&&!(tutti&&x>=pronti-1))requestAnimationFrame(passo);
      else fine().then(()=>{fr.forEach(f=>f?.close?.());return carica('gira',M,cv)}).then(segui);
    };
    requestAnimationFrame(passo);
  }
}

// 2. Servizi: testo e oggetto sono fermi insieme e cambiano insieme, seguendo lo scorrimento
const servizi=(()=>{
  const sez=$('.servizi'),righe=$$('#lista li'),corsa=$('.corsa'),U=righe.length-1;
  const vai=molla(x=>{
    // ogni voce resta ferma per meta del suo tratto, poi lascia il posto alla successiva
    const k=Math.round(x),f=x-k,q=Math.min(1,Math.max(0,(Math.abs(f)-.24)/.26)),pos=k+Math.sign(f)*q*q*(3-2*q)*.5;
    righe.forEach((r,i)=>{
      const d=Math.max(-1,Math.min(1,i-pos));
      r.style.setProperty('--o',Math.max(0,1-2*Math.abs(d)).toFixed(3));
      r.style.setProperty('--y',(d*22).toFixed(2)+'svh');
      r.style.setProperty('--s',(1-Math.abs(d)*.12).toFixed(3));
    });
    corsa.style.setProperty('--p',((x+.5)/(U+1)).toFixed(4));
  },10);
  return()=>{
    if(sbloccata())return;
    const r=sez.getBoundingClientRect();
    // sei tratti uguali, uno per voce
    vai(Math.min(U,Math.max(0,-r.top/(r.height-innerHeight)*(U+1)-.5)));
  };
})();

// 3. Strati: lo scorrimento separa il modello
const strati=(()=>{
  const sez=$('.strati'),cv=$('#strati'),voci=$$('.modello li');let fr=null;
  const vai=molla(x=>sfuma(cv,fr,x),9);
  const aggiorna=()=>{
    const r=sez.getBoundingClientRect(),corsa=r.height-innerHeight;
    const p=fermo||sbloccata()?1:Math.min(1,Math.max(0,-r.top/corsa));
    if(fr)vai(Math.min(1,p/.8)*(N-1));
    // le etichette non dipendono dalle immagini; dal basso verso l'alto, come si costruisce
    voci.forEach((v,i)=>v.classList.toggle('on',p>=.38+(3-i)*.12));
  };
  const oss=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){oss.disconnect();carica('strati',N,cv).then(x=>{fr=x;aggiorna()})}},{rootMargin:'150% 0px'});
  oss.observe(sez);
  return aggiorna;
})();

// 4. Vesuvio: le lastre si posano mentre scorri, il cratere si accende alla fine
const vesuvio=(()=>{
  const sez=$('.napoli'),cv=$('#vesuvio');let fr=null;
  const vai=molla(x=>sfuma(cv,fr,x),9);
  const aggiorna=()=>{
    if(!fr)return;
    const r=sez.getBoundingClientRect(),corsa=r.height-innerHeight;
    // parte gia mentre la sezione entra, cosi non si vede mai il piano vuoto
    const p=fermo||sbloccata()?1:Math.min(1,Math.max(0,(innerHeight*.7-r.top)/(innerHeight*.7+corsa*.8)));
    vai(p*(N-1));
  };
  const oss=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){oss.disconnect();carica('ves',N,cv).then(x=>{
    fr=x;aggiorna();
    const g=new Image();g.src='vesuvio.webp';g.decode().then(()=>{cv.width=1800;cv.height=1350;fr[N-1]=g;const r=sez.getBoundingClientRect();vai(fermo||sbloccata()?N-1:Math.min(1,Math.max(0,(innerHeight*.7-r.top)/(innerHeight*.7+(r.height-innerHeight)*.8)))*(N-1),true)}).catch(()=>{});
  })}},{rootMargin:'150% 0px'});
  oss.observe(sez);
  return aggiorna;
})();

// 5. La testata prende il colore della sezione che ha sotto
const testata=(()=>{
  const h=$('header'),sez=$$('section, footer');
  return()=>{
    const s=sez.find(x=>{const r=x.getBoundingClientRect();return r.top<=40&&r.bottom>40})||sez[0];
    const bg=getComputedStyle(s).backgroundColor;
    h.classList.toggle('pieno',scrollY>20);h.classList.toggle('via',$('footer').getBoundingClientRect().top<innerHeight*.35);h.style.setProperty('--sfondo',bg==='rgba(0, 0, 0, 0)'?'var(--ink)':bg);
  };
})();

// Se il contenuto dei pannelli bloccati non sta nello schermo (telefono in orizzontale, testo ingrandito) li sblocca
const adatta=()=>{
  const d=document.documentElement;d.classList.remove('libera');
  const box=e=>e.getBoundingClientRect(),v=$$('.modello li').map(box),colonna=v[1].left===v[0].left;
  const pin=$('.pin'),t=box(pin).top;
  const no=innerHeight<=560||fermo
    ||$$('#lista li').some(x=>{const d=x.firstElementChild;return x.offsetTop+d.offsetTop+d.offsetHeight>innerHeight-40})
    ||$$('.pin .intro, .pin li').some(x=>box(x).bottom-t>innerHeight-8||box(x).top-t<56)
    ||(colonna&&v.some((x,i)=>i>0&&x.top<v[i-1].bottom))
    ||box($('.fisso div')).height>innerHeight*.5;
  d.classList.toggle('libera',no);
};
{
  let l=innerWidth;
  addEventListener('resize',()=>{if(innerWidth!==l||innerHeight<=560){l=innerWidth;adatta()}});
  adatta();document.fonts?.ready.then(()=>{adatta();chiedi()});
}

// Menu su telefono: si apre dal basso, a portata di pollice
{
  const m=$('#menu');
  $('.apri').addEventListener('click',()=>m.showModal());
  m.addEventListener('click',e=>{if(e.target===m||e.target.closest('a,button'))m.close()});
  matchMedia('(min-width:50.01em)').addEventListener('change',()=>{if(m.open)m.close()});
}

// Footer: la supernova sta sul palmo della sirena e illumina il tratto. Col mouse la porti in giro tu
{
  const f=$('footer'),n=$('.nova'),faro=$('.faro'),accese=$$('.accesa'),lente=.13;
  let x=0,y=0,g=1,tx=0,ty=0,tg=1,palmo={x:0,y:0},id=0,mia=false,visto=false,base=90;
  const misura=()=>{
    const F=f.getBoundingClientRect(),G=$('.grande').getBoundingClientRect();
    f.style.setProperty('--orlo',F.bottom-G.top+'px');
    const S=faro.getBoundingClientRect();
    base=S.width*.1028;f.style.setProperty('--d',base+'px');
    palmo={x:S.left-F.left+S.width*.874,y:S.top-F.top+S.height*.2326};
    if(!mia){tx=palmo.x;ty=palmo.y;tg=1}
  };
  const posa=()=>{
    const F=f.getBoundingClientRect();
    n.style.transform=`translate(${x}px,${y}px) scale(${g})`;
    accese.forEach(e=>{const r=e.getBoundingClientRect();e.style.setProperty('--x',x-(r.left-F.left)+'px');e.style.setProperty('--y',y-(r.top-F.top)+'px')});
  };
  const passo=()=>{
    x+=(tx-x)*lente;y+=(ty-y)*lente;g+=(tg-g)*lente;
    const fermata=Math.abs(tx-x)+Math.abs(ty-y)<.4&&Math.abs(tg-g)<.004;
    if(fermata){x=tx;y=ty;g=tg}
    posa();id=fermata?0:requestAnimationFrame(passo);
  };
  const muovi=()=>{if(!id)id=requestAnimationFrame(passo)};
  const subito=()=>{misura();if(!mia){x=tx;y=ty;g=tg}posa()};
  // prima volta: arriva da sinistra, attraversa il logo e si ferma sul palmo
  new IntersectionObserver((es,o)=>{if(!es.some(e=>e.isIntersecting))return;o.disconnect();visto=true;subito();
    if(!fermo){x=0;y=f.offsetHeight-60;g=.2;muovi()}n.classList.add('pronta')},{threshold:.35}).observe($('.grande'));
  if(!fermo&&matchMedia('(hover:hover) and (pointer:fine)').matches){
    f.addEventListener('pointermove',e=>{if(!visto)return;const F=f.getBoundingClientRect();mia=true;tx=e.clientX-F.left;ty=e.clientY-F.top;tg=12/base;muovi()});
    f.addEventListener('pointerleave',()=>{mia=false;misura();muovi()});
  }
  new ResizeObserver(()=>{if(id)misura();else subito()}).observe(f);
}

let attesa=false;
const giro=()=>{attesa=false;servizi();strati();vesuvio();testata()};
const chiedi=()=>{if(!attesa){attesa=true;requestAnimationFrame(giro)}};
addEventListener('scroll',chiedi,{passive:true});addEventListener('resize',chiedi);giro();

// Curve di livello del Vesuvio: si disegnano a tratto quando arrivi ai contatti
{
  const c=$('.curve');[...c.children].forEach((p,i)=>p.style.setProperty('--i',i));
  new IntersectionObserver((es,o)=>es.forEach(e=>{if(e.isIntersecting){c.classList.add('on');o.disconnect()}}),{threshold:.2}).observe(c);
}

// 6. Contatti: controlla i campi, poi prepara un messaggio da spedire
{
  const f=$('#form'),es=$('#esito'),scelti=n=>$$(`[name=${n}]:checked`).map(x=>x.value);
  const val=id=>$('#'+id).value.trim();
  const regole={
    servizio:()=>scelti('servizio').length?'':'Scegli almeno una voce, va bene anche "Non lo so ancora".',
    fase:()=>scelti('fase').length?'':'Dicci a che punto sei.',
    brief:()=>val('brief')?'':'Scrivi due righe sul progetto.',
    'nome-c':()=>val('nome-c')?'':'Scrivi il tuo nome o quello dell\'azienda.',
    email:()=>!val('email')?'Ci serve la tua email per risponderti.':/^\S+@\S+\.\S+$/.test(val('email'))?'':'Controlla l\'indirizzo, sembra incompleto.',
    privacy:()=>$('#privacy').checked?'':'Serve il consenso per poterti rispondere.'
  };
  const campo=k=>$('#'+k)||$(`[name=${k}]`);
  const verifica=k=>{const m=regole[k]();$('#e-'+k).textContent=m;const c=document.getElementById(k);if(c)m?c.setAttribute('aria-invalid','true'):c.removeAttribute('aria-invalid');return !m};
  // l'errore compare all'invio o uscendo dal campo, e sparisce appena corretto
  f.addEventListener('focusout',e=>{const k=e.target.id;if(regole[k]&&k!=='privacy'&&e.target.value)verifica(k)});
  f.addEventListener('input',e=>{const k=regole[e.target.id]?e.target.id:e.target.name;if(regole[k]&&$('#e-'+k).textContent)verifica(k)});
  // quattro passaggi: si va avanti solo quando quello aperto e completo
  const passi=$$('.passo'),chiavi=[['servizio'],['fase'],['brief'],['nome-c','email','privacy']];let ora=0;
  const mostra=(n,fuoco=true)=>{
    f.classList.toggle('torna',n<ora);ora=n;
    passi.forEach((p,i)=>p.classList.toggle('qui',i===n));
    $('#conta').textContent=`Passaggio ${n+1} di ${passi.length}`;f.style.setProperty('--p',(n+1)/passi.length);
    $('#indietro').hidden=n===0;$('#avanti').textContent=n<passi.length-1?'Avanti':'Prepara il messaggio';
    if(fuoco){(passi[n].querySelector('input:checked')||passi[n].querySelector('input,textarea')).focus({preventScroll:true});if(f.getBoundingClientRect().top<72)f.scrollIntoView()}
  };
  f.classList.add('apassi');$('.avanza').hidden=false;mostra(0,false);
  $('#indietro').addEventListener('click',()=>mostra(ora-1));
  f.addEventListener('submit',e=>{
    e.preventDefault();
    const no=chiavi[ora].filter(k=>!verifica(k));
    if(no.length){campo(no[0]).focus();return}
    if(ora<passi.length-1){mostra(ora+1);return}
    const righe=[`Mi serve: ${scelti('servizio').join(', ')}`,`A che punto sono: ${scelti('fase')[0]}`,'',val('brief'),'',val('nome-c'),val('email')];
    if(val('tel'))righe.push(val('tel'));
    const t=righe.join('\n');
    $('#testo').textContent=t;$('#stato').textContent='';
    $('#apri').href='mailto:hello.parthenova@gmail.com?subject='+encodeURIComponent('Nuovo progetto: '+val('nome-c'))+'&body='+encodeURIComponent(t);
    f.hidden=true;es.hidden=false;es.focus({preventScroll:true});es.scrollIntoView({block:'center'});
  });
  $('#copia').addEventListener('click',()=>navigator.clipboard.writeText($('#testo').textContent).then(()=>$('#stato').textContent='Testo copiato.',()=>$('#stato').textContent='Copia non riuscita: seleziona il testo a mano.'));
  $('#modifica').addEventListener('click',()=>{es.hidden=true;f.hidden=false;mostra(0)});
}
}
