'use strict';
const app = document.querySelector('#app');
const key = 'quemSou.v1';
const historyKey = 'quemSou.history.v1';
let results = [], lastGame;
const finished = () => match.turn >= match.teams.length * match.cycles;
const art = {animais:'🦁',comidas:'🍕',filmes:'🍿',esportes:'⚽',profissoes:'👨‍🚀',lugares:'🌎',objetos:'⏰',acoes:'🎭',personagens:'📺'};
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const backLink = '<a class="back" href="../" aria-label="Voltar para RedBox Games" title="RedBox Games"><img src="../redbox.svg" alt=""></a>';
const trophy = icon('M6 4h12v5a6 6 0 0 1-12 0z M6 6H2q0 6 5 6 M18 6h4q0 6-5 6 M12 15v5 M7 21h10');
const question = icon('M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17v.1');
const arrow = icon('M4 12h16m-7-7 7 7-7 7');
const escapeHTML = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let themes, selected, match, round, timer, screenName, storageWarning = '';
let kids=false, quick=false, quickSeconds=60;
const durations=[30,45,60,90,120];
const kidsThemes=['animais','objetos'];
async function loadPictures(words){
  const files=await json('imagens');
  const pictures=new Map();
  await Promise.all(words.map(async word=>{
    if(!files[word]) throw Error('Imagem ausente');
    const img=new Image();
    img.alt='';
    img.src='./imagens/'+files[word]+'.svg';
    await img.decode();
    pictures.set(word,img);
  }));
  return pictures;
}
const landscape = matchMedia('(orientation: landscape)');
const team = () => match.teams[match.turn % match.teams.length];
const title = () => themes.find(t => t.id === selected);
const button = (label,action,style='') => `<button class="${style}" data-do="${action}">${label}</button>`;
function show(name,html){
  screenName = name;
  app.className = name === 'play' ? 'play' : '';
  app.innerHTML = html;
  if(['between','done','review','error'].includes(name)){
    app.insertAdjacentHTML('beforeend','<a class="back full" href="../">‹ RedBox Games</a>');
  }
  window.scrollTo(0,0);
}
function save(){
  try {
    if(match) localStorage.setItem(key,JSON.stringify(match));
    else localStorage.removeItem(key);
  } catch { storageWarning = 'Armazenamento indisponível. Mantenha esta aba aberta.'; }
}
async function json(file){
  const response = await fetch('./temas/'+file+'.json?v=8');
  if(!response.ok) throw Error('Falha ao ler tema');
  return response.json();
}
async function init(){
  try {
    themes = await json('index');
    selected = themes[0].id;
    try {
      const list=JSON.parse(localStorage.getItem(historyKey));
      if(Array.isArray(list)) results=list;
    } catch { storageWarning='Histórico local indisponível.'; }
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if(saved?.teams?.length && themes.some(t=>t.id===saved.theme)){
        match = saved;
        selected = saved.theme; kids=!!saved.kids;
      }
    } catch { storageWarning = 'Não foi possível recuperar a partida.'; }
    if(match?.review) review();
    else if(match && finished()){completeGame(true);home();}
    else if(match) nextTurn();
    else home();
  } catch { show('error','<p>Não foi possível abrir os temas. Confira sua conexão.</p>'+button('Tentar de novo','retry')); }
}
function home(){
  const visible=themes.filter(t=>!kids||kidsThemes.includes(t.id));
  if(!visible.some(t=>t.id===selected)) selected=visible[0].id;
  show('home',`<header>${backLink}${button(question+' Como jogar','help')}${button(trophy+' Histórico','history')}</header>
    <h1 class="logo">Quem <b>Sou?</b></h1>
    <div class="modes" role="group" aria-label="Modo de jogo">
      <button data-do="teams" aria-pressed="${!quick}">Equipe</button>
      <button data-do="quick" aria-pressed="${quick}">Rápido</button>
    </div>
    <button class="kids-switch" role="switch" aria-checked="${kids}" data-do="kids">Modo Kids <span></span></button>
    ${quick?`<label class="duration">Tempo <select id="seconds">${options(durations,quickSeconds,' s')}</select></label><p class="hint">Sem equipes e sem pontuação</p>`:''}
    ${kids?'<h3>Escolha um tema com imagens</h3>':`
    <div class="theme-nav">
      <button aria-label="Temas anteriores" aria-controls="themes" data-step="-1">‹</button>
      <h3>Escolha um tema</h3>
      <button aria-label="Próximos temas" aria-controls="themes" data-step="1">›</button>
    </div>`}
    <div id="themes" role="group" aria-label="Temas" class="grid ${kids?'kids-grid':'track'}">${visible.map(t=>`<button class="card" data-theme="${t.id}" style="--c:${t.color}" aria-pressed="${selected===t.id}"><span class="art" aria-hidden="true">${art[t.id]||'🎲'}</span>${escapeHTML(t.name)}<span class="tick" aria-hidden="true" ${selected===t.id?'':'hidden'}>✓</span></button>`).join('')}</div>
    ${quick?button('Jogar agora '+arrow,'prepare','primary'):button((match?'Continuar partida':'Jogar')+arrow,match?'continue':'setup','primary')}`);
  if(!kids) setupTrack();
  if(quick) document.querySelector('#seconds').onchange=e=>quickSeconds=Number(e.target.value);
}
function setupTrack(){
  const track=app.querySelector('.track');
  const rows=2;
  const arrows=app.querySelectorAll('[data-step]');
  function sync(){
    arrows[0].disabled=track.scrollLeft<=1;
    arrows[1].disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-1;
  }
  arrows.forEach(arrow=>arrow.onclick=()=>{
    if(track.children.length<=rows)return;
    const step=track.children[rows].offsetLeft-track.children[0].offsetLeft;
    const page=Math.max(1,Math.round(track.clientWidth/step));
    track.scrollBy({left:Number(arrow.dataset.step)*page*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
  track.onscroll=sync;
  const chosen=track.querySelector('[aria-pressed=true]');
  track.scrollLeft=chosen.offsetLeft-track.firstElementChild.offsetLeft;
  sync();
  track.onkeydown=e=>{
    const index=Array.from(track.children).indexOf(e.target);
    const row=index%rows;
    const delta={ArrowLeft:-rows,ArrowRight:rows,ArrowUp:row?-1:0,ArrowDown:row===rows-1?0:1}[e.key];
    if(delta===undefined||index<0)return;
    e.preventDefault();
    track.children[index+delta]?.focus();
  };
}
window.addEventListener('resize',()=>{
  if(screenName==='home'&&!kids) app.querySelector('.track')?.onscroll?.();
});
const options = (list,initial,suffix='') => list.map(n=>`<option value="${n}" ${n===initial?'selected':''}>${n}${suffix}</option>`).join('');
function setup(){
  show('setup',`<section class="stack">
    <div class="row">${button('‹ Voltar','home','sub')}${button(question+' Como jogar','help','sub')}</div>
    <h2>${art[selected]||'🎲'} ${escapeHTML(title().name)}</h2>
    <label class="row">Equipes<select id="count">${options([2,3,4],2)}</select></label>
    <div class="fields">${[1,2,3,4].map(i=>`<input aria-label="Equipe ${i}" maxlength="18" placeholder="Equipe ${i}" ${i>2?'hidden':''}>`).join('')}</div>
    <label class="row">Tempo por turno<select id="seconds">${options(durations,60,' s')}</select></label>
    <label class="row">Turnos por equipe<select id="cycles">${options([1,2,3,4,5,10],3)}</select></label>
    <small>O histórico fica só neste navegador.</small>
    ${button('Criar partida '+arrow,'create','primary')}</section>`);
  document.querySelector('#count').onchange = e => app.querySelectorAll('input').forEach((el,i)=>el.hidden=i>=Number(e.target.value));
}
function create(){
  const teams = [...app.querySelectorAll('input:not([hidden])')].map(el=>({name:el.value.trim()||el.placeholder,points:0}));
  if(new Set(teams.map(t=>t.name.toLowerCase())).size!==teams.length) return alert('Escolha nomes diferentes para as equipes.');
  match = {teams,kids,seconds:+document.querySelector('#seconds').value,cycles:+document.querySelector('#cycles').value,turn:0,theme:selected,deck:[]};
  save();
  nextTurn();
}
function nextTurn(){
  quick=false;
  selected=match.theme;
  kids=!!match.kids;
  const total=match.teams.length;
  show('between',`<section class="stack">
    <p>Rodada ${1+Math.floor(match.turn/total)} de ${match.cycles} · ${match.seconds} s por turno</p>
    <h2 class="accent">Vez de ${escapeHTML(team().name)}</h2>
    ${button((art[selected]||'🎲')+' '+escapeHTML(title().name)+(kids?' · Kids':'')+' · Trocar tema','home','sub')}
    <p>Coloque o celular na horizontal. Permita o uso dos sensores para jogar por inclinação.</p>
    ${storageWarning?'<small>'+storageWarning+'</small>':''}
    ${button('Preparar turno '+arrow,'prepare','primary')}
    ${button('Jogar no modo rápido','quick','sub')}
    ${button('Encerrar partida','reset','sub')}</section>`);
}
function resultCard(entry){
  const best=Math.max(...entry.teams.map(t=>t.points));
  const tied=entry.teams.filter(t=>t.points===best).length>1;
  const date=entry.date?new Date(entry.date).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Partida anterior';
  return `<article class="result"><small>${date}</small>
    ${entry.teams.map(t=>{
      const status=t.points<best?'Derrota':tied?'Empate':'Vitória';
      return `<div class="row"><strong>${escapeHTML(t.name)}</strong><span class="${t.points===best?'accent':''}">${status} · ${t.points} ${t.points===1?'pt':'pts'}</span></div>`;
    }).join('')}</article>`;
}
function completeGame(legacy=false){
  const entry={date:legacy?null:Date.now(),teams:match.teams.map(({name,points})=>({name,points}))};
  results.unshift(entry);
  try { localStorage.setItem(historyKey,JSON.stringify(results)); }
  catch { storageWarning='O resultado só ficará disponível nesta aba.'; }
  lastGame=match;
  match=null;
  save();
  if(!legacy) show('done',`<section class="stack"><h2>Fim da partida</h2>
    ${resultCard(entry)}<small>${storageWarning||'Resultado salvo neste navegador.'}</small>
    ${button('Jogar novamente','rematch','primary')}
    ${button('Histórico','history','sub')}${button('Voltar ao início','home','sub')}</section>`);
}
function showHistory(){
  show('history',`<section class="stack">
    <div class="row">${button('‹ Início','home','sub')}<h2>Histórico</h2></div>
    <small>${storageWarning||'Partidas de equipe concluídas neste navegador.'}</small>
    ${results.length?results.map(resultCard).join('')+button('Limpar histórico','clearHistory','sub'):'<p>Nenhuma partida concluída.</p>'}
    </section>`);
}
function fullscreen(){
  try { if(!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(()=>{}); } catch {}
}
function exitFullscreen(){
  if(document.fullscreenElement) document.exitFullscreen().catch(()=>{});
}
async function prepare(){
  show('loading','<section class="center"><h2>Preparando…</h2></section>');
  let permission;
  try { permission = window.DeviceOrientationEvent?.requestPermission?.(); } catch { permission = 'denied'; }
  fullscreen();
  try {
    const [words,access] = await Promise.all([json(kids?'kids/'+selected:selected),Promise.resolve(permission).catch(()=>'denied')]);
    if(!Array.isArray(words)||!words.length||!words.every(w=>typeof w==='string'&&w.trim())) throw Error();
    const deck=quick||match.deck.some(w=>!words.includes(w))?[]:[...match.deck];
    const seconds=quick?quickSeconds:match.seconds;
    const pictures=kids?await loadPictures(words):null;
    round={words,pictures,deck,log:quick?null:[],remaining:seconds*1000,armed:false,neutral:false};
    if(access!=='denied') window.addEventListener('deviceorientation',orient);
    ready();
  } catch {
    exitFullscreen();
    show('error','<section class="center"><p>Não foi possível carregar todas as cartas ou imagens. Verifique a conexão ou escolha outro tema.</p>'+button('Voltar',quick?'home':'nextTurn')+'</section>');
  }
}
function ready(){
  show('ready',`<section class="center">${landscape.matches?`
    <h2>${escapeHTML(quick?title().name:team().name)}</h2><p>Celular na testa, tela para os colegas.</p>
    <strong>↓ Frente = acerto &nbsp; ↑ Trás = erro</strong>
    <small id="sensor">${round.detected?'Sensor ativo · volte ao centro entre cartas':'Você também pode usar os botões na tela.'}</small>
    ${button(round.started?'Retomar':'Começar em 3 s','start','primary')}`:
    '<span class="turn">⟳</span><h2>Gire o celular</h2><p>Deixe a tela na horizontal e desbloqueie a rotação.</p>'}
    ${button('Cancelar turno','cancel','sub')}</section>`);
}
function start(){
  if(!landscape.matches||document.hidden) return;
  fullscreen();
  let n=3;
  show('count','<section class="center"><h1 class="word accent">3</h1></section>');
  timer=setInterval(()=>{
    n--;
    if(n) app.querySelector('h1').textContent=n;
    else {clearInterval(timer); play();}
  },1000);
}
function draw(){
  if(!round.deck.length){
    round.deck=[...round.words];
    for(let i=round.deck.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [round.deck[i],round.deck[j]]=[round.deck[j],round.deck[i]];
    }
    if(round.deck.length>1 && round.deck.at(-1)===round.current) round.deck.unshift(round.deck.pop());
  }
  round.current=round.deck.pop();
}
function play(){
  if(!landscape.matches||document.hidden) return ready();
  round.started=true;
  round.armed=round.neutral;
  round.end=performance.now()+round.remaining;
  if(!round.current) draw();
  show('play',`<div class="hud"><span>${escapeHTML(quick?title().name:team().name)}</span><b id="clock"></b>${button('Ⅱ Pausar','pause','sub')}</div>
    <div class="clue ${round.pictures?'illustrated':''}"><h1 class="word" aria-live="polite"></h1></div>
    <div class="row"><button class="pass" data-do="pass" aria-label="Errei">✕</button><button class="good" data-do="hit" aria-label="Acertei">✓</button></div>`);
  fit();
  tick();
  timer=setInterval(tick,80);
}
function fit(){
  if(screenName!=='play') return;
  const el=app.querySelector('.word');
  if(round.pictures){
    const img=round.pictures.get(round.current);
    if(el.previousElementSibling!==img) el.parentElement.replaceChildren(img,el);
  }
  el.textContent=round.current;
  el.style.fontSize='';
  const height=el.parentElement.clientHeight;
  let size=parseFloat(getComputedStyle(el).fontSize);
  while((el.offsetHeight>height||el.scrollWidth>el.clientWidth)&&size>20){
    size-=3; el.style.fontSize=size+'px';
  }
}
function tick(){
  const left=Math.ceil((round.end-performance.now())/1000);
  if(left<=0) return finish();
  document.querySelector('#clock').textContent=left+' s'+(quick?'':' · '+round.log.filter(x=>x.hit).length+' pts');
}
function mark(hit){
  if(screenName!=='play'||performance.now()<round.lockUntil) return;
  if(performance.now()>=round.end) return finish();
  round.lockUntil=performance.now()+400;
  round.armed=false;
  round.log?.push({word:round.current,hit});
  draw();
  fit();
  tick();
  app.animate?.([{backgroundColor:hit?'#168363':'#ac435e'},{backgroundColor:'transparent'}],400);
  navigator.vibrate?.(hit?80:[35,40,35]);
}
// A projeção do eixo normal à tela dispensa distinguir paisagem à esquerda e à direita.
function orient({beta,gamma}){
  if(!round||!Number.isFinite(beta)||!Number.isFinite(gamma)) return;
  const rad=Math.PI/180;
  const z=Math.cos(beta*rad)*Math.cos(gamma*rad);
  if(!round.detected){
    round.detected=true;
    const label=document.querySelector('#sensor');
    if(label) label.textContent='Sensor ativo · volte ao centro entre cartas';
  }
  round.neutral=Math.abs(z)<0.26;
  if(round.neutral) round.armed=true;
  if(screenName==='play'&&round.armed&&Math.abs(z)>0.57) mark(z<0);
}
function pause(){
  if(!['count','play'].includes(screenName)) return;
  clearInterval(timer);
  if(screenName==='play'){
    round.remaining=round.end-performance.now();
    if(round.remaining<=0) return finish();
  }
  ready();
}
function clean(){
  clearInterval(timer);
  window.removeEventListener('deviceorientation',orient);
  round=null;
  exitFullscreen();
}
function finish(){
  if(quick){
    clean();
    show('done',`<section class="center"><h2>Tempo esgotado!</h2>
      <h3>${escapeHTML(title().name)} · ${quickSeconds} s</h3>
      ${button('Jogar novamente','prepare','primary')}
      ${button('Escolher tema e tempo','home','sub')}</section>`);
    return;
  }
  match.review=round.log;
  match.deck=round.deck;
  save();
  clean();
  review();
}
function review(){
  show('review',`<section class="stack"><h2>Tempo esgotado!</h2><h3>${escapeHTML(quick?title().name:team().name)} · <span class="accent" id="points"></span></h3>
    <small>${match.review.length?'Toque em uma carta para corrigir o resultado.':'Nenhuma carta marcada.'}</small>
    <div class="review">${match.review.map((x,i)=>`<button data-index="${i}"></button>`).join('')}</div>
    ${button('Confirmar pontos '+arrow,'confirm','primary')}</section>`);
  updateReview();
}
function updateReview(){
  app.querySelector('#points').textContent='+'+match.review.filter(x=>x.hit).length+' pts';
  app.querySelectorAll('[data-index]').forEach((el,i)=>{
    const x=match.review[i];
    el.className=x.hit?'good':'pass';
    el.textContent=(x.hit?'✓ Acerto · ':'✕ Erro · ')+x.word;
  });
}
const actions={
  teams:()=>{quick=false;home();},
  quick:()=>{quick=true;home();},
  kids:()=>{kids=!kids;home();app.querySelector('.kids-switch').focus({preventScroll:true});},
  home,setup,create,nextTurn,history:showHistory,prepare,start,pause,retry:init,
  help:()=>document.querySelector('#help').showModal(),
  continue:()=>{if(match.theme!==selected||!!match.kids!==kids) match.deck=[]; match.theme=selected;match.kids=kids;save();nextTurn();},
  hit:()=>mark(true),pass:()=>mark(false),
  cancel:()=>{if(!round.started||confirm('Descartar este turno?')){clean();if(quick) home();else nextTurn();}},
  confirm:()=>{team().points+=match.review.filter(x=>x.hit).length;delete match.review;match.turn++;if(finished()) completeGame();else {save();nextTurn();}},
  reset:()=>{if(confirm('Encerrar sem salvar esta partida no histórico?')){match=null;save();home();}},
  clearHistory:()=>{
    if(!confirm('Apagar todo o histórico deste navegador?')) return;
    try {localStorage.removeItem(historyKey);}
    catch {storageWarning='Não foi possível apagar o histórico no navegador.';}
    results=[];showHistory();
  },
  rematch:()=>{match=lastGame;match.turn=0;match.teams.forEach(t=>t.points=0);save();nextTurn();}
};
app.addEventListener('click',e=>{
  const el=e.target.closest('button');
  if(!el) return;
  if(el.dataset.step) return;
  if(el.dataset.theme){
    selected=el.dataset.theme;
    app.querySelectorAll('.card').forEach(card=>{
      card.setAttribute('aria-pressed',card===el);
      card.querySelector('.tick').hidden=card!==el;
    });
  } else if(el.dataset.index!==undefined){
    const item=match.review[el.dataset.index];
    item.hit=!item.hit;
    save();updateReview();
  } else actions[el.dataset.do]?.();
});
landscape.addEventListener('change',()=>{
  if(screenName==='ready') ready();
  else if(!landscape.matches) pause();
});
window.addEventListener('resize',fit);
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
document.addEventListener('keydown',e=>{
  if(screenName!=='play'||e.repeat) return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();mark(e.key==='ArrowDown');}
  if(e.key==='Escape') pause();
});
init();
