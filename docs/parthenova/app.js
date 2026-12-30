{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fermo=matchMedia('(prefers-reduced-motion: reduce)').matches;
// Telefoni e tablet hanno poca memoria per le immagini: fotogrammi piu piccoli e meta nell'apertura.
// Team e Vesuvio li usano tutti, se no nella dissolvenza si vedono due sagome
const leggero=matchMedia('(pointer:coarse)').matches||innerWidth<=1024;
const N=47;
const sciolta=s=>s.classList.contains('sciolta');
// Lingua: l'italiano e nella pagina, l'inglese negli attributi data-en. Resta solo nell'indirizzo (?lang=en), niente cookie
let lingua='it';
const dim=(it,en)=>lingua==='en'?en:it;

// Carica una sequenza di fotogrammi Blender e la tiene gia decodificata, alla misura che serve
// I fotogrammi pari sono nella serie intera (hero_00), i dispari in quella intermedia (h_01)
const due=n=>String(n).padStart(2,'0');
// Prima uno ogni otto, poi quelli in mezzo: l'animazione si muove subito e si affina mentre arriva il resto
const carica=(nome,quanti,cv,dove=[],arrivato=()=>{},inOrdine=false,P=1)=>{
  const largo=Math.round(Math.min(cv.width,leggero?(P>1?720:600):1e4,Math.max(480,cv.clientWidth*Math.min(devicePixelRatio,1.5))));
  const ordine=[];
  if(inOrdine)for(let i=0;i<quanti;i++)ordine.push(i);
  else for(const passo of[8,4,2,1])for(let i=0;i<quanti;i+=passo)if(!ordine.includes(i))ordine.push(i);
  if(!inOrdine&&!ordine.slice(0,7).includes(quanti-1))ordine.unshift(...ordine.splice(ordine.indexOf(quanti-1),1));
  const uno=async i=>{
    const im=new Image();const k=i*P;im.src=k%2?`f/${nome[0]}_${due(k)}.webp`:`f/${nome}_${due(k/2)}.webp`;
    try{await im.decode()}catch{return}
    let q=im;try{q=await createImageBitmap(im,{resizeWidth:i===quanti-1?Math.min(im.naturalWidth,cv.width):largo,resizeQuality:'high'})}catch{}
    if(!dove[i])dove[i]=q;
    arrivato();
  };
  return Promise.all(Array.from({length:6},async()=>{while(ordine.length)await uno(ordine.shift())})).then(()=>dove);
};
const vicino=(fr,i)=>{for(let d=0;d<60;d++){if(fr[i-d])return fr[i-d];if(fr[i+d])return fr[i+d]}};
const disegna=(cv,im)=>{if(!im)return;const c=cv.getContext('2d');c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,cv.width,cv.height);c.drawImage(im,0,0,cv.width,cv.height)};
// Posizione con la virgola: fonde i due fotogrammi vicini, cosi non si vede lo scatto
const sfuma=(cv,fr,x)=>{
  const i=Math.floor(x),q=x-i,a=fr[i],b=fr[i+1];
  if(q<.01||!a||!b)return disegna(cv,vicino(fr,Math.round(x)));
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
  const cv=$('#sirena'),P=leggero?2:1,N=leggero?24:47,M=leggero?17:33,centro=(M-1)/2;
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
  if(fermo)fine().then(()=>avvia());
  else{
    // parte appena arrivano i primi fotogrammi e non supera mai quelli gia pronti
    const fr=[];let x=0,t0=0,tutti=false;carica('hero',N,cv,fr,undefined,true,P).then(()=>{tutti=true});
    const passo=t=>{
      const dt=t0?Math.min(.05,(t-t0)/1000):0;t0=t;
      let pronti=0;while(fr[pronti])pronti++;
      if(pronti>7||tutti){x=Math.min(x+dt*(N-1)/1.9,Math.max(0,pronti-1));sfuma(cv,fr,x)}
      if(x<N-1&&!(tutti&&x>=pronti-1))requestAnimationFrame(passo);
      else fine().then(()=>{fr.forEach(f=>f?.close?.());avvia();return carica('gira',M,cv,[],undefined,false,P)}).then(segui);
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
    if(sciolta(sez))return;
    const r=sez.getBoundingClientRect();
    // sei tratti uguali, uno per voce
    vai(Math.min(U,Math.max(0,-r.top/(r.height-innerHeight)*(U+1)-.5)));
  };
})();

// 3 e 4. Team e Vesuvio: una sequenza che segue lo scorrimento, anche quando la sezione non e bloccata
const sequenza=(sez,corsia,cv,nome,avanza,extra)=>{
  const fr=[];let ultimo=0;
  const vai=molla(x=>{ultimo=x;if(fr.length)sfuma(cv,fr,x)},9);
  const aggiorna=()=>{
    const r=corsia.getBoundingClientRect(),c=cv.getBoundingClientRect(),H=innerHeight;
    // sciolta: parte quando il modello entra e finisce quando e tutto in vista
    const p=fermo?1:Math.min(1,Math.max(0,sciolta(sez)?(H-c.top)/(Math.min(H,c.height)+H*.25):avanza(r,H)));
    // da fermi si vede sempre un fotogramma intero, mai due sagome sovrapposte
    vai(Math.round(p*(N-1)));extra?.(p);
  };
  const parti=()=>carica(nome,N,cv,fr,()=>sfuma(cv,fr,ultimo));
  return{aggiorna,parti,fr,cv,ridisegna:()=>sfuma(cv,fr,ultimo)};
};
const voci=$$('.modello li');
const strati=sequenza($('.strati'),$('.corsia'),$('#strati'),'strati',(r,H)=>(H*.25-r.top)/((r.height-H)*.8+H*.25),
  // le etichette si accendono dal basso verso l'alto, come si costruisce
  p=>voci.forEach((v,i)=>v.classList.toggle('on',p>=.42+(3-i)*.14)));
// parte gia mentre la sezione entra, cosi non si vede mai il piano vuoto
const vesuvio=sequenza($('.napoli'),$('.napoli'),$('#vesuvio'),'ves',(r,H)=>(H*.7-r.top)/(H*.7+(r.height-H)*.8));
let avviate=false;
function avvia(){
  if(avviate)return;avviate=true;
  strati.parti().then(()=>vesuvio.parti()).then(()=>{
    const g=new Image();g.src='vesuvio.webp';
    return g.decode().then(()=>{vesuvio.cv.width=1800;vesuvio.cv.height=1350;vesuvio.fr[N-1]=g;vesuvio.ridisegna()});
  }).catch(()=>{});
}
// se l'apertura tarda, le altre sequenze partono comunque
setTimeout(avvia,3500);

// 5. La testata prende il colore della sezione che ha sotto
const testata=(()=>{
  const h=$('header'),sez=$$('section, footer');
  return()=>{
    const s=sez.find(x=>{const r=x.getBoundingClientRect();return r.top<=40&&r.bottom>40})||sez[0];
    const bg=getComputedStyle(s).backgroundColor;
    h.classList.toggle('pieno',scrollY>20);h.style.setProperty('--sfondo',bg==='rgba(0, 0, 0, 0)'?'var(--ink)':bg);
  };
})();

// Ogni sezione bloccata controlla da sola se ci sta; se no si scioglie, senza toccare le altre
const compatto=matchMedia('(max-width:64em),(max-aspect-ratio:1/1)');
const adatta=()=>{
  const S=$('.servizi'),T=$('.strati'),V=$('.napoli'),box=e=>e.getBoundingClientRect(),H=innerHeight;
  [S,T,V].forEach(s=>s.classList.remove('sciolta'));
  const fuori=(s,no)=>s.classList.toggle('sciolta',fermo||no);
  const no1=$$('#lista li').some(x=>{const d=x.firstElementChild,i=x.lastElementChild;return x.offsetTop+d.offsetTop+d.offsetHeight>H-40||x.offsetTop+d.offsetTop<60||i.offsetHeight<130});
  fuori(S,no1);
  const t=box($('.pin')).top,it=box($('.intro')),v=voci.map(box),W=document.documentElement.clientWidth;
  const no2=[it,...v].some(x=>x.bottom-t>H-8||x.top-t<56||x.right>W)||box($('#strati')).height<150
    ||v.some((a,i)=>v.some((b,k)=>k>i&&a.left<b.right&&b.left<a.right&&a.top<b.bottom-1&&b.top<a.bottom-1))
    ||v.some(a=>a.left<it.right&&a.top<it.bottom&&a.bottom>it.top);
  // il testo deve starci e al vulcano deve restare spazio per vedersi grande e intero
  const f=box($('.fisso')),d=$('.fisso p'),w=box($('#vesuvio')),largo=Math.min(w.width,w.height*4/3);
  const no3=box(d).bottom-f.top>H-12||largo<Math.min(300,innerWidth*.72);
  // su telefono e tablet il Vesuvio scorre in ordine
  fuori(T,no2);fuori(V,no3||compatto.matches);
};
{
  let l=innerWidth,a=innerHeight;
  // la barra degli indirizzi del telefono cambia l'altezza di poco: non conta
  addEventListener('resize',()=>{if(innerWidth!==l||Math.abs(innerHeight-a)>130){l=innerWidth;a=innerHeight;adatta()}});
  adatta();document.fonts?.ready.then(()=>{adatta();chiedi()});
}

// Menu su telefono: si apre dal basso, a portata di pollice
{
  const m=$('#menu');
  $('.apri').addEventListener('click',()=>m.showModal());
  m.addEventListener('click',e=>{if(e.target===m||e.target.closest('a,button'))m.close()});
  matchMedia('(min-width:64.01em)').addEventListener('change',()=>{if(m.open)m.close()});
}

let attesa=false;
const giro=()=>{attesa=false;servizi();strati.aggiorna();vesuvio.aggiorna();testata()};
const chiedi=()=>{if(!attesa){attesa=true;requestAnimationFrame(giro)}};
addEventListener('scroll',chiedi,{passive:true});addEventListener('resize',chiedi);giro();

// 6. Contatti: controlla i campi, poi prepara un messaggio da spedire
{
  const f=$('#form'),es=$('#esito'),scelti=n=>$$(`[name=${n}]:checked`).map(x=>x.nextElementSibling.textContent);
  const val=id=>$('#'+id).value.trim();
  const regole={
    servizio:()=>scelti('servizio').length?'':dim('Scegli almeno una voce, va bene anche "Non lo so ancora".','Choose at least one, "Not sure yet" is fine too.'),
    fase:()=>scelti('fase').length?'':dim('Dicci a che punto sei.','Tell us where you are at.'),
    brief:()=>val('brief')?'':dim('Scrivi due righe sul progetto.','Write a couple of lines about the project.'),
    'nome-c':()=>val('nome-c')?'':dim('Scrivi il tuo nome o quello dell\'azienda.','Write your name or your company name.'),
    email:()=>!val('email')?dim('Ci serve la tua email per risponderti.','We need your email to reply.'):/^\S+@\S+\.\S+$/.test(val('email'))?'':dim('Controlla l\'indirizzo, sembra incompleto.','Check the address, it looks incomplete.'),
    privacy:()=>$('#privacy').checked?'':dim('Conferma di aver letto la privacy policy.','Please confirm you have read the privacy policy.')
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
    $('#conta').textContent=dim(`Passaggio ${n+1} di ${passi.length}`,`Step ${n+1} of ${passi.length}`);f.style.setProperty('--p',(n+1)/passi.length);
    $('#indietro').hidden=n===0;$('#avanti').textContent=n<passi.length-1?dim('Avanti','Next'):dim('Prepara il messaggio','Prepare the message');
    if(fuoco){(passi[n].querySelector('input:checked')||passi[n].querySelector('input,textarea')).focus({preventScroll:true});if(f.getBoundingClientRect().top<72)f.scrollIntoView()}
  };
  f.classList.add('apassi');$('.avanza').hidden=false;mostra(0,false);
  // un pulsante puo aprire il modulo con una scelta gia fatta
  $$('[data-scelta]').forEach(a=>a.addEventListener('click',()=>{es.hidden=true;f.hidden=false;$('#'+a.dataset.scelta).checked=true;verifica('servizio');mostra(0,false)}));
  document.addEventListener('lingua',()=>{mostra(ora,false);Object.keys(regole).forEach(k=>{if($('#e-'+k).textContent)verifica(k)});if(!es.hidden){es.hidden=true;f.hidden=false}});
  $('#indietro').addEventListener('click',()=>mostra(ora-1));
  f.addEventListener('submit',e=>{
    e.preventDefault();
    const no=chiavi[ora].filter(k=>!verifica(k));
    if(no.length){campo(no[0]).focus();return}
    if(ora<passi.length-1){mostra(ora+1);return}
    const righe=[`${dim('Mi serve','I need')}: ${scelti('servizio').join(', ')}`,`${dim('A che punto sono','Where I am at')}: ${scelti('fase')[0]}`,'',val('brief'),'',val('nome-c'),val('email')];
    if(val('tel'))righe.push(val('tel'));
    const t=righe.join('\n');
    $('#testo').textContent=t;$('#stato').textContent='';
    $('#apri').href='mailto:hello.parthenova@gmail.com?subject='+encodeURIComponent(dim('Nuovo progetto: ','New project: ')+val('nome-c'))+'&body='+encodeURIComponent(t);
    f.hidden=true;es.hidden=false;es.focus({preventScroll:true});es.scrollIntoView({block:'center'});
  });
  $('#copia').addEventListener('click',()=>navigator.clipboard.writeText($('#testo').textContent).then(()=>$('#stato').textContent=dim('Testo copiato.','Text copied.'),()=>$('#stato').textContent=dim('Copia non riuscita: seleziona il testo a mano.','Copy failed: please select the text by hand.')));
  $('#modifica').addEventListener('click',()=>{es.hidden=true;f.hidden=false;mostra(0)});
}

// Italiano e inglese
{
  const testi=$$('[data-en]').map(e=>[e,e.innerHTML,e.dataset.en]),nomi=$$('[data-en-label]').map(e=>[e,e.getAttribute('aria-label'),e.dataset.enLabel]);
  const b=$('.lingua'),titolo=document.title;
  const metti=l=>{
    lingua=l;document.documentElement.lang=l;
    testi.forEach(([e,it,en])=>{e.innerHTML=dim(it,en)});nomi.forEach(([e,it,en])=>e.setAttribute('aria-label',dim(it,en)));
    document.title=dim(titolo,'Parthenova Development: custom software, Naples');
    b.textContent=dim('EN','IT');b.lang=dim('en','it');b.setAttribute('aria-label',dim('English version','Versione italiana'));
    $('.priv').href='https://www.parthenovadevelopment.com/privacy?lang='+l;
    document.dispatchEvent(new Event('lingua'));adatta();chiedi();
  };
  b.addEventListener('click',()=>{
    metti(dim('en','it'));
    try{const u=new URL(location.href);lingua==='en'?u.searchParams.set('lang','en'):u.searchParams.delete('lang');history.replaceState(null,'',u)}catch{}
  });
  metti(new URLSearchParams(location.search).get('lang')==='en'?'en':'it');
}
}
