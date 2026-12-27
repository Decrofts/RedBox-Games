'use strict';
const $=s=>document.querySelector(s);
const app=$('#app'), modal=$('#modal');
const files='rock pop mpb sertanejo pagode samba forro axe funk rap gospel reggae eletronica infantil trilhas romanticas'.split(' ');
const modes={quick:'Rápido',teams:'Equipes',kids:'Kids'};
const labels={estilo:'Estilo',decada:'Década',origem:'Origem',idioma:'Idioma',dificuldade:'Dificuldade'};
const settingsKey='cantarola.settings.v1',historyKey='cantarola.history.v1';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(label,action,cls='')=>`<button type="button" class="${cls}" data-act="${action}">${label}</button>`;
const select=(field,list,value,suffix='')=>`<select id="${field}">${list.map(n=>`<option value="${n}" ${value===n?'selected':''}>${n}${suffix}</option>`).join('')}</select>`;
const clean=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
function write(key,item){
  try{localStorage.setItem(key,JSON.stringify(item));return true}catch{return false}
}
let prefs=read(settingsKey,{mode:'quick',seconds:30,cycles:3,total:2,names:['','','',''],filters:{},audio:false});
let results=read(historyKey,[]), songs=[], options={}, game, timer, currentUrl, view;
let db, linked=new Set(), target;
const videoKey='cantarola.youtube.v1';
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id);
const videos=Object.fromEntries(Object.entries(read(videoKey,{})).filter(([,id])=>validId(id)));
const videoFor=song=>validId(song.youtubeId)?song.youtubeId:videos[song.id];
const hasMedia=song=>linked.has(song.id)||!!videoFor(song);
const mediaCount=()=>songs.filter(s=>hasMedia(s)).length;
let observer;
function videoId(input){
  try{
    const url=new URL(input.trim());
    if(url.protocol!=='https:')return null;
    const [kind,code]=url.pathname.slice(1).split('/');
    let id;
    if(url.hostname==='youtu.be')id=kind;
    else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','www.youtube-nocookie.com'].includes(url.hostname)){
      if(kind==='watch')id=url.searchParams.get('v');
      if(['embed','shorts','live'].includes(kind))id=code;
    }
    return validId(id)?id:null;
  }catch{return null}
}
function openVideo(song,panel){
  const frame=document.createElement('iframe');
  frame.title='YouTube · '+song.nome+' — '+song.artista;
  frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.referrerPolicy='strict-origin-when-cross-origin';
  frame.allowFullscreen=true;
  panel.replaceChildren(frame);
  const note=document.createElement('small');
  note.textContent='Se não começar, toque em ▶ no YouTube.';
  panel.append(note);
  const editor=document.createElement('div');
  editor.innerHTML=(validId(song.youtubeId)?'':button('Editar vídeo','attach','small'))+(linked.has(song.id)?button('Usar áudio local','local','small'):'');
  if(editor.childElementCount)panel.append(editor);
  const load=auto=>{
    if(!frame.isConnected)return;
    frame.src='https://www.youtube-nocookie.com/embed/'+videoFor(song)+'?playsinline=1&autoplay='+(auto?'1':'0');
  };
  if(!('IntersectionObserver' in window))return load(false);
  observer=new IntersectionObserver(([entry],watcher)=>{
    if(entry.intersectionRatio<=0.5)return;
    watcher.disconnect();
    load(!document.hidden&&!modal.open);
  },{threshold:[0.51]});
  observer.observe(frame);
}
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('redbox.cantarola',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('audio');
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(Error());
    req.onsuccess=()=>resolve(req.result);
  });
}
function audioStore(method,...args){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('audio',method==='get'||method==='getAllKeys'?'readonly':'readwrite');
    const req=tx.objectStore('audio')[method](...args);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error);
  });
}
async function init(){
  try{
    const sets=await Promise.all(files.map(async name=>{
      const response=await fetch('./musicas/'+name+'.json?v=media2');
      if(!response.ok)throw Error();
      return response.json();
    }));
    songs=sets.flat().map(s=>({...s,decada:Math.floor(s.ano/10)*10+'',origem:s.pais==='Brasil'?'Nacional':'Internacional'}));
    for(const k in labels)options[k]=[...new Set(songs.map(s=>s[k]))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    try{db=await openDB();linked=new Set(await audioStore('getAllKeys'))}catch{db=null}
    if(!mediaCount())prefs.audio=false;
    home();
  }catch{app.innerHTML='<p>Falha ao carregar o catálogo. Verifique a conexão.</p>'+button('Tentar de novo','retry')}
}
function stop(){
  observer?.disconnect();observer=null;
  clearInterval(timer);
  $('audio')?.pause();
  if(currentUrl){URL.revokeObjectURL(currentUrl);currentUrl=null}
}
function show(name,html){
  stop();view=name;app.innerHTML=html;window.scrollTo(0,0);
}
function dialog(html){
  modal.innerHTML=`<section class="stack">${html}${button('Fechar','close','small')}</section>`;
  if(!modal.open)modal.showModal();
}
function filtered(){
  return songs.filter(s=>(prefs.mode!=='kids'||s.estilo==='Infantil')&&(!prefs.audio||hasMedia(s))&&
    (prefs.mode==='kids'||Object.entries(prefs.filters).every(([k,v])=>!v.length||v.includes(s[k]))));
}
function count(){
  const n=filtered().length;
  const short=prefs.mode==='teams'&&n<prefs.total*prefs.cycles;
  $('#count').textContent=!n?'Sem músicas para essa combinação. Revise os filtros.':short?n+' disponíveis. Selecione ao menos '+prefs.total*prefs.cycles+' músicas ou reduza as rodadas.':n+' '+(n===1?'música disponível':'músicas disponíveis');
  $('#begin').disabled=!n||short;
  const summary=$('summary span');
  if(summary)summary.textContent=Object.values(prefs.filters).flat().length+' selecionados';
  write(settingsKey,prefs);
}
function home(){
  game=null;
  const teams=prefs.mode==='teams',kids=prefs.mode==='kids';
  show('home',`<header><a href="../" aria-label="RedBox Games"><img src="../redbox.svg" alt=""></a>${button('Como jogar','help')}${button('Histórico','history')}</header>
  <div class="brand"><img src="mic.svg" alt=""><h1>Cantarola<span class="accent">!</span></h1></div>
  <nav aria-label="Modalidade" class="modes">${Object.entries(modes).map(([key,title])=>`<button data-mode="${key}" aria-pressed="${prefs.mode===key}">${title}</button>`).join('')}</nav>
  <section class="stack">
    <p>${kids?'Cantigas e sucessos infantis, sem placar.':teams?'Uma música por equipe a cada rodada.':'Uma pessoa cantarola, a turma adivinha.'}</p>
    <div class="panel stack"><label class="row">Tempo por música ${select('seconds',[15,30,45,60,90,120],prefs.seconds,' s')}</label>
    ${teams?`<label class="row">Equipes ${select('total',[2,3,4],prefs.total)}</label>
    ${prefs.names.slice(0,prefs.total).map((n,i)=>`<input data-team="${i}" maxlength="20" placeholder="Equipe ${i+1}" aria-label="Equipe ${i+1}" value="${esc(n)}">`).join('')}
    <label class="row">Rodadas ${select('cycles',[1,2,3,4,5,10],prefs.cycles)}</label>`:''}</div>
    ${kids?'':`<details><summary>Filtros <span></span></summary><div class="stack">
    <small>Combine as categorias. Deixe uma categoria vazia para aceitar todas as opções.</small>
    ${Object.entries(labels).map(([k,label])=>`<div><strong>${label}</strong><div class="chips">${options[k].map(v=>`<button data-filter="${k}" data-value="${v}" aria-pressed="${!!prefs.filters[k]?.includes(v)}">${v}</button>`).join('')}</div></div>`).join('')}
    ${button('Limpar filtros','resetFilters','small')}${button('Aplicar','apply')}</div></details>`}
    <div class="panel stack">${button('♫  Áudios e YouTube · '+mediaCount(),'library')}
    <label class="check"><input id="audioOnly" type="checkbox" ${prefs.audio?'checked':''} ${!mediaCount()?'disabled':''}>Só músicas com áudio ou vídeo</label>
    <small>${mediaCount()?'A reprodução começa após a resposta, quando permitida.':'Vincule vídeos próprios ou autorizados do YouTube ou arquivos locais.'}</small></div>
    <div id="count" aria-live="polite"></div>
    <button id="begin" class="primary" data-act="begin">Começar →</button>
  </section>`);
  count();
}
function shuffle(list){
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
function begin(){
  const teams=prefs.mode==='teams'?prefs.names.slice(0,prefs.total).map((n,i)=>({name:n.trim()||'Equipe '+(i+1),points:0})):[];
  if(new Set(teams.map(t=>t.name.toLowerCase())).size!==teams.length)return dialog('<p>Use nomes diferentes para as equipes.</p>');
  const deck=shuffle(filtered());
  if(!deck.length||deck.length<teams.length*prefs.cycles)return;
  game={teams,deck,turn:0,total:teams.length*prefs.cycles};
  handoff();
}
const team=()=>game.teams[game.turn%game.teams.length];
function turnHeader(){
  return game.teams.length?`<div class="kicker">Rodada ${Math.floor(game.turn/game.teams.length)+1} de ${prefs.cycles}</div><h2>${esc(team().name)}</h2>`:`<div class="kicker">Cantarola! · ${modes[prefs.mode]}</div>`;
}
function handoff(){
  if(!game.deck.length)return show('end',`<section class="stack center"><h2>Fim da seleção!</h2><p>Vocês passaram por todas as músicas.</p>${button('Embaralhar novamente','begin','primary')}${button('Início','home')}</section>`);
  game.skips=0;
  game.song=game.deck.pop();
  show('handoff',`<section class="stack center">${turnHeader()}<img class="hero" src="mic.svg" alt="">
  <h2>Só quem vai cantarolar pode olhar!</h2><p>Passe o celular e esconda a tela da turma.</p>
  ${button('Revelar música','reveal','primary')}${button('Sair','quit','small')}</section>`);
}
function card(){
  const s=game.song;
  return `<div class="song"><small>${esc(s.estilo)} · ${s.ano}</small><h2>${esc(s.nome)}</h2><strong>${esc(s.artista)}</strong></div>`;
}
function reveal(){
  const canSkip=game.deck.length>0&&(!game.total||(game.skips<3&&game.deck.length>=game.total-game.turn));
  show('reveal',`<section class="stack center">${turnHeader()}${card()}
    <p>Cantarole sem dizer a letra ou o título.</p>
    ${button('Iniciar tempo · '+prefs.seconds+' s','start','primary')}
    ${canSkip?button('Não conheço'+(game.total?' · '+(3-game.skips)+' trocas':''),'skip'):'<small>Sem trocas disponíveis nesta seleção.</small>'}
    ${button('Sair','quit','small')}</section>`);
}
function play(resuming=false){
  show('play',`<section class="stack center">
    <div class="row"><strong id="clock" class="big"></strong>${button('Ⅱ Pausar','pause','small')}</div>
    <progress max="${prefs.seconds*1000}" value="${prefs.seconds*1000}" aria-label="Tempo restante"></progress>
    ${card()}<div class="row answers">${button('✕ Errou','miss','bad')}${button('✓ Acertou','hit','good')}</div>
  </section>`);
  game.deadline=performance.now()+(resuming?game.remaining:prefs.seconds*1000);
  timer=setInterval(tick,80);tick();
}
function tick(){
  const ms=game.deadline-performance.now();
  if(ms<=0)return answer('timeout');
  $('#clock').textContent=Math.ceil(ms/1000)+' s';
  $('progress').value=ms;
  $('#clock').style.color=ms<5100?'var(--pink)':'var(--mint)';
}
function pause(){
  if(view!=='play')return;
  game.remaining=game.deadline-performance.now();
  if(game.remaining<=0)return answer('timeout');
  show('pause',`<section class="stack center"><h2>Pausa</h2>${button('Continuar','resume','primary')}${button('Sair','quit')}</section>`);
}
function answer(result){
  if(view!=='play')return;
  if(performance.now()>=game.deadline)result='timeout';
  game.result=result;
  resultScreen();
}
function resultScreen(){
  const s=game.song;
  const hit=game.result==='hit';
  show('answer',`<section class="stack center">
    <h2 class="accent">${hit?'Acertou!':game.result==='timeout'?'Tempo esgotado!':'Não foi dessa vez!'}</h2>
    ${card()}<small>${s.compositores.length?'Autoria · '+esc(s.compositores.join(', ')):'Autoria a confirmar'}</small>
    <div id="player"></div>
    ${game.total?`<p>${esc(team().name)} · ${hit?'+1 ponto':'0 pontos'}</p>`+button('Corrigir resultado','correct','small'):''}
    ${button(game.turn+1===game.total?'Ver resultado':game.total?'Próxima equipe →':'Próxima música →','next','primary')}
    ${button('Sair','quit','small')}</section>`);
  playback(s);
}
async function playback(song,local=false){
  const panel=$('#player');
  panel.hidden=false;
  if(videoFor(song)&&!local)return openVideo(song,panel);
  if(!linked.has(song.id)){
    panel.hidden=true;
    return;
  }
  try{
    const blob=await audioStore('get',song.id);
    if(!panel.isConnected)return;
    if(!blob)throw Error();
    currentUrl=URL.createObjectURL(blob);
    panel.innerHTML='<audio controls playsinline></audio><small></small>'+button('Editar mídia','attach','small');
    const player=panel.querySelector('audio');
    player.onerror=()=>{panel.querySelector('small').textContent='Arquivo incompatível. Troque o áudio em Áudios e YouTube.'};
    player.src=currentUrl;
    try{await player.play()}catch{if(!player.error)panel.querySelector('small').textContent='Toque em reproduzir para ouvir.'}
  }catch{panel.textContent='Não foi possível abrir o áudio.'}
}
function advance(){
  if(view!=='answer')return;
  if(game.total&&game.result==='hit')team().points++;
  game.turn++;
  if(game.turn!==game.total)return handoff();
  const entry={date:Date.now(),teams:game.teams};
  results.unshift(entry);
  const saved=write(historyKey,results);
  show('end',`<section class="stack center"><h2>Fim da partida</h2>${score(entry)}
    <small>${saved?'Resultado salvo neste navegador.':'Resultado disponível apenas nesta aba.'}</small>
    ${button('Jogar novamente','begin','primary')}${button('Início','home')}</section>`);
}
function score(entry){
  const best=Math.max(...entry.teams.map(t=>t.points));
  const tie=entry.teams.filter(t=>t.points===best).length>1;
  return `<div class="panel result"><small>${new Date(entry.date).toLocaleString('pt-BR')}</small>
  ${entry.teams.map(t=>`<div class="row"><strong>${esc(t.name)}</strong><b>${t.points===best?tie?'Empate':'Vitória':'Derrota'} · ${t.points}</b></div>`).join('')}</div>`;
}
function library(){

  dialog(`<h2>Áudios e YouTube</h2><p>Escolha uma música para vincular um vídeo autorizado do YouTube ou um arquivo local.</p>
  ${db?'':'<p>Somente vídeos disponíveis neste navegador.</p>'}
  <button data-act="bulk" class="small" ${db?'':'disabled'}>Importar vários arquivos</button>
  <small>Use arquivos com o nome da música ou “Artista - Música”. A importação em lote mantém os áudios já vinculados.</small>
  <input type="search" id="search" placeholder="Nome, artista ou compositor" aria-label="Buscar no catálogo">
  <label class="check"><input type="checkbox" id="linked">Só vinculadas</label>
  <small id="notice" role="status"></small><small id="libCount"></small><div id="list"></div>`);
  $('#search').oninput=listSongs;$('#linked').onchange=listSongs;listSongs();
}
function listSongs(){
  const q=clean($('#search').value);
  const matches=songs.filter(s=>(!$('#linked').checked||hasMedia(s))&&clean([s.nome,s.artista,...s.compositores].join(' ')).includes(q));
  $('#libCount').textContent=matches.length+' de '+songs.length+' músicas';
  $('#list').innerHTML=matches.map(s=>`<button data-song="${s.id}" class="${hasMedia(s)?'linked':''}">${videoFor(s)?'▶ YouTube · ':linked.has(s.id)?'♫ ':''}${esc(s.nome)}<small>${esc(s.artista)} · ${s.ano} · ${esc(s.estilo)}</small></button>`).join('');
}
function choose(song){
  target=song;
  const id=videos[song.id];
  if(view==='answer'){
    stop();
    $('#player').replaceChildren();
    modal.onclose=()=>{
      modal.onclose=null;
      if(view==='answer'&&game.song===song)playback(song);
    };
  }
  dialog(`<h3>${esc(song.nome)}</h3><p>${esc(song.artista)}</p>
    ${validId(song.youtubeId)?'<small>Vídeo incluído no catálogo. A reprodução usa internet.</small>':`
    <label for="videoUrl">Link do YouTube</label>
    <input type="url" id="videoUrl" autocomplete="off" placeholder="https://youtu.be/…" value="${id?'https://youtu.be/'+id:''}">
    <small>Use vídeos próprios ou autorizados. O vínculo fica neste navegador. A reprodução usa internet e depende da permissão de incorporação do vídeo.</small>
    ${button('Salvar vídeo','saveVideo','primary')}
    ${id?button('Desvincular vídeo','removeVideo','small'):''}`}
    <small id="videoError" role="alert"></small>
    ${db?button(linked.has(song.id)?'Substituir arquivo local':'Escolher áudio local','pick'):''}
    ${linked.has(song.id)?button('Desvincular e apagar áudio','unlink','bad'):''}
    ${view==='home'?button('Voltar à lista','library'):''}`);
}
function changeVideo(remove){
  const id=remove?null:videoId($('#videoUrl').value);
  const error=$('#videoError');
  if(!remove&&!id){error.textContent='Cole um link válido de vídeo do YouTube.';return}
  const next={...videos};
  if(remove)delete next[target.id];else next[target.id]=id;
  if(!write(videoKey,next)){error.textContent='Não foi possível salvar o vínculo neste navegador.';return}
  if(remove)delete videos[target.id];else videos[target.id]=id;
  fileStatus(remove?'Vídeo desvinculado.':'Vídeo salvo para '+target.nome+'.');
}
function fileStatus(msg){
  if(view==='home'){
    if(!mediaCount())prefs.audio=false;
    home();
    if(modal.open){
      const query=$('#search')?.value||'';
      library();$('#search').value=query;listSongs();$('#notice').textContent=msg;
    }
  }else if(view==='answer'){
    if(msg.startsWith('Não foi'))$('#videoError').textContent=msg;
    else modal.close();
  }
}
async function storeFile(file,id){
  const url=URL.createObjectURL(file);
  try{
    const probe=new Audio();
    await new Promise((ok,fail)=>{
      const timeout=setTimeout(fail,8000);
      probe.onloadedmetadata=()=>{clearTimeout(timeout);ok()};
      probe.onerror=()=>{clearTimeout(timeout);fail()};
      probe.preload='metadata';probe.src=url;
    });
    await audioStore('put',file,id);
    linked.add(id);
  }finally{URL.revokeObjectURL(url)}
}
$('#batch').onchange=async event=>{
  const selected=Array.from(event.target.files);
  event.target.value='';
  if(!selected.length)return;
  const queue=[], used=new Set(linked);
  for(const file of selected){
    const key=clean(file.name.replace(/\.[^.]+$/,''));
    const candidates=songs.filter(s=>[s.nome,s.artista+s.nome,s.nome+s.artista].some(v=>clean(v)===key));
    if(candidates.length!==1||used.has(candidates[0].id))continue;
    const id=candidates[0].id;
    queue.push({file,id});used.add(id);
  }
  if(!queue.length){$('#notice').textContent='Nenhum nome novo reconhecido. Escolha uma música da lista para vincular manualmente.';return}
  if(!confirm('Salvar '+queue.length+' áudio(s) neste navegador?'))return;
  dialog('<h3>Importando…</h3><p id="batchProgress"></p>');
  modal.querySelector('button').disabled=true;
  modal.oncancel=e=>e.preventDefault();
  let done=0;
  for(const [i,item] of queue.entries()){
    $('#batchProgress').textContent=(i+1)+' de '+queue.length;
    try{await storeFile(item.file,item.id);done++}catch{}
  }
  modal.oncancel=null;
  fileStatus(done+' salvo(s) · '+(selected.length-done)+' ignorado(s) ou incompatível(is).');
};
$('#file').onchange=async event=>{
  const file=event.target.files[0], song=target;
  event.target.value='';
  if(!file||!song)return;
  try{
    await storeFile(file,song.id);fileStatus('Áudio salvo para '+song.nome+'.');
  }catch{fileStatus('Não foi possível salvar. Confira o formato e o espaço disponível.')}
};
const actions={
 saveVideo:()=>changeVideo(false),removeVideo:()=>changeVideo(true),
 local:()=>{stop();$('#player').replaceChildren();playback(game.song,true)},
 bulk:()=>$('#batch').click(),retry:init,home,close:()=>modal.close(),library,
 help:()=>dialog(`<h2>Como jogar</h2><p>1. Escolha o modo e o tempo. Use os filtros para montar sua seleção.</p>
 <p>2. Passe o celular para uma pessoa. Só ela vê a música e pode trocar antes de começar.</p>
 <p>3. Inicie o tempo e cantarole sem usar palavras. A turma tenta acertar o título.</p>
 <p>4. Marque o resultado. O vídeo do YouTube ou áudio vinculado aparece após acerto, erro ou fim do tempo. Se houver ambos, o vídeo tem preferência.</p>
 <p>Em Equipes, cada acerto vale um ponto e cada equipe tem uma música por rodada. São até três trocas por turno, se houver músicas suficientes. Rápido e Kids não têm placar.</p>
 <small>O ano indica um lançamento de referência. Os créditos de composição podem ser parciais. O catálogo não inclui gravações.</small>`),
 history:()=>show('history',`<section class="stack">${button('‹ Início','home')}<h2>Histórico</h2><small>Partidas em equipe deste navegador</small>${results.length?results.map(score).join('')+button('Limpar histórico','clear'):'<p>Nenhuma partida concluída.</p>'}</section>`),
 clear:()=>{if(confirm('Apagar o histórico do Cantarola?')){results=[];if(!write(historyKey,[]))alert('Armazenamento local indisponível.');actions.history()}},
 quit:()=>{if(!game.total||confirm('Encerrar sem salvar o resultado?'))home()},
 resetFilters:()=>{prefs.filters={};home()},
 apply:()=>{$('details').open=false;$('#begin').scrollIntoView({block:'nearest'})},
 begin,reveal,start:()=>play(),pause,resume:()=>play(true),
 skip:()=>{game.skips++;game.song=game.deck.pop();reveal()},
 miss:()=>answer('miss'),hit:()=>answer('hit'),next:advance,
 correct:()=>{game.result=game.result==='hit'?'miss':'hit';resultScreen()},
 attach:()=>choose(game.song),pick:()=>$('#file').click(),
 unlink:async()=>{try{const id=target.id;await audioStore('delete',id);linked.delete(id);fileStatus('Áudio removido.')}catch{alert('Não foi possível remover o áudio.')}}
};
document.addEventListener('click',e=>{
  const el=e.target.closest('button');if(!el)return;
  const {mode,filter,value,act,song}=el.dataset;
  if(mode){prefs.mode=mode;home()}
  else if(filter){
    const list=prefs.filters[filter]??=[];
    if(list.includes(value))list.splice(list.indexOf(value),1);else list.push(value);
    el.setAttribute('aria-pressed',list.includes(value));count();
  }else if(song)choose(songs.find(s=>s.id===Number(song)));
  else actions[act]?.();
});
app.addEventListener('input',e=>{
  const i=e.target.dataset.team;
  if(i!==undefined){prefs.names[i]=e.target.value;write(settingsKey,prefs)}
});
app.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='audioOnly')prefs.audio=el.checked;
  else if(el.tagName==='SELECT')prefs[el.id]=Number(el.value);
  if(el.id==='total')home();else count();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();$('audio')?.pause()}});
init();
