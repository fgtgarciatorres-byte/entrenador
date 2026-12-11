/* Cancha + Entrenador Suplente: club workflow and ChatGPT audio monitor. */
(() => {
  'use strict';
  window.canchaUnifiedActive = true;

  const KEY = 'canchaUnified-v1';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const stamp = () => new Date().toLocaleString('es-ES', {dateStyle:'short', timeStyle:'short'});
  const blankState = {team:'Canterbury School', category:'Cadete A Femenina · Competición Autonómica · FCB 2026/27', coach:'Entrenador/a', nextOpponent:'', nextMatchDate:'', reports:[], sessionNotes:[], escalations:[], players:{}, reviewedCourses:[]};
  let app = readState();
  let recognition = null;
  let capture = null;
  let audioContext = null;
  let animation = 0;
  let lastAnswer = null;

  function readState(){
    try { return {...blankState, ...(JSON.parse(localStorage.getItem(KEY) || 'null') || {})}; }
    catch { return {...blankState}; }
  }
  function persist(){ localStorage.setItem(KEY, JSON.stringify(app)); }
  function toastPlus(message){
    const node = $('#assistantHint');
    if (node) node.textContent = message;
  }
  function addVoiceControls(){
    const card = $('.voice-card');
    if (!card || $('#shareChatAudio')) return;
    card.insertAdjacentHTML('beforeend', `<details class="chat-audio-controls"><summary>Monitor externo de audio (opcional)</summary><div class="chat-audio-inner"><button class="outline-btn" id="shareChatAudio" type="button">Compartir audio de otra pestaña</button><button class="outline-btn" id="stopChatAudio" type="button" disabled>Detener audio</button><div class="audio-monitor" id="audioMonitor" aria-label="Indicador de nivel de audio"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><small id="chatAudioStatus">Solo se usa si ya tienes audio abierto en otra pestaña.</small></div></details>`);
    $('#shareChatAudio').onclick = startChatAudio;
    $('#stopChatAudio').onclick = stopChatAudio;
  }
  function mount(){
    if ($('#chatgptBtn')) { $('#chatgptBtn').textContent = 'Copiar contexto'; $('#chatgptBtn').title = 'Opcional: copiar los datos para usarlos en otro agente. No se abre otra página.'; }
    if ($('#copyPrompt')) $('#copyPrompt').textContent = 'Copiar contexto del equipo';
    if ($('#saveSessionNote')) $('#saveSessionNote').textContent = 'Guardar nota en Cancha';
    if ($('#notesMount h3')) $('#notesMount h3').textContent = 'Nota de sesión redactada por Cancha';
    if ($('#notesMount article p')) $('#notesMount article p').textContent = 'Cancha puede generar una propuesta desde la consulta y los datos locales. Revísala antes de guardarla o compartirla.';
    if ($('#copyNoteFormat')) $('#copyNoteFormat').textContent = 'Copiar plantilla (opcional)';
    $('#view-equipo .team-layout')?.insertAdjacentHTML('afterend', `<article class="panel player-fiche-panel"><div class="panel-title"><div><span class="eyebrow">SEGUIMIENTO INDIVIDUAL</span><h3>Ficha por dorsal</h3></div><span class="tag">Revisión del entrenador</span></div><div class="unified-form"><label>Dorsal <select id="ficheDorsal"><option value="">Selecciona dorsal</option></select></label><label>Objetivo individual <input id="ficheGoal" placeholder="Conducta o habilidad entrenable"></label><label class="wide">Dato u observación que lo sustenta <textarea id="ficheObservation" placeholder="Fecha, partido o situación observable"></textarea></label><label class="wide">Recomendación del agente revisada <textarea id="ficheRecommendation" placeholder="Tarea, conversación y cómo revisar si ayuda"></textarea></label><div class="wide form-actions"><button id="savePlayerFiche" class="primary-btn" type="button">Guardar ficha</button><button id="exportPlayerFiches" class="outline-btn" type="button">Exportar fichas</button></div></div><div id="playerFicheList" class="compact-list"></div></article>`);
    $('#view-analisis .section-head')?.insertAdjacentHTML('afterend', `<article id="leaguePanel" class="panel league-panel"><div class="panel-title"><div><span class="eyebrow">JORNADA Y TEMPORADA</span><h3>Seguimiento de liga</h3></div><a class="outline-btn" href="${league.sourceURL}" target="_blank" rel="noopener noreferrer">Abrir FCB</a></div><div id="leagueSnapshot"><p>Cargando copia oficial…</p></div><div class="form-actions"><label class="outline-btn file-label">Importar actualización JSON<input id="leagueImport" type="file" accept=".json,application/json"></label><button id="leagueExport" type="button" class="outline-btn">Exportar copia colectiva</button></div><p id="leagueStatus" aria-live="polite"></p></article>`);
    $('#view-analisis .table-panel')?.insertAdjacentHTML('afterend', `<article class="panel weekly-report-panel"><div class="panel-title"><div><span class="eyebrow">BORRADOR PARA REVISIÓN</span><h3>Preparación semanal</h3></div><button id="makeWeeklyReport" class="outline-btn" type="button">Actualizar informe</button></div><div id="weeklyReport" class="weekly-report-body"><p>Preparando el informe a partir de la liga…</p></div></article>`);
    $('#matchFormMount').innerHTML = `<div class="unified-grid"><article class="panel"><h3>Datos del encuentro</h3><div class="unified-form">
      <label>Fecha <input id="matchDate" type="date"></label><label>Rival <input id="matchOpponent" placeholder="Nombre del equipo rival"></label>
      <label>Competición y jornada <input id="matchCompetition" value="Cadete Femenina Autonómica"></label><label>Localía <select id="matchVenue"><option>Local</option><option>Visitante</option></select></label>
      <label>Marcador final <input id="matchScore" placeholder="Ej. 64-52"></label><label>Parciales <input id="matchQuarters" placeholder="Ej. 18-12 / 14-16 / …"></label>
      <label class="wide">Observaciones del partido <textarea id="matchObservation" placeholder="Hechos observables: defensa rival, pérdidas, rebote, decisiones que funcionaron…"></textarea></label>
      <label class="wide">Estadísticas del equipo <textarea id="matchTeamStats" placeholder="Tiros, pérdidas, rebotes, faltas u otros datos disponibles"></textarea></label>
      <label class="wide">Estadísticas o patrones del rival <textarea id="matchOpponentStats" placeholder="Indica la fuente o marca que son observaciones propias"></textarea></label>
      <label class="wide">Adjuntar CSV, texto o JSON <input id="matchFile" type="file" accept=".csv,.txt,.json,.md"></label>
      <div class="wide form-actions"><button class="primary-btn" id="saveMatchReport" type="button">Guardar parte</button><button class="outline-btn" id="exportMatchReports" type="button">Exportar partes</button></div>
    </div><p class="privacy-note">Se guardan en este navegador. No añadas nombres ni información familiar o clínica de menores.</p></article><article class="panel"><h3>Partes guardados</h3><div id="matchReportList" class="compact-list"></div></article></div>`;
    $('#notesMount').innerHTML = `<div class="unified-grid"><article class="panel"><h3>Nota redactada por ChatGPT</h3><p>Pide a ChatGPT una nota estructurada al terminar una consulta; pega el borrador aquí y revísalo antes de guardarlo.</p><div class="unified-form">
      <label>Título <input id="sessionTitle" placeholder="Situación o acuerdo"></label><label>Tipo <select id="sessionType"><option value="entrenamiento">Entrenamiento</option><option value="clima">Clima y convivencia</option><option value="formacion">Necesidad de formación</option><option value="proteccion">Protección y buen trato</option><option value="especialista">Valorar apoyo especializado</option><option value="familias">Comunicación con familias</option></select></label>
      <label>Prioridad <select id="sessionPriority"><option value="baja">Baja</option><option value="media">Media</option><option value="alta">Alta · revisión prioritaria</option></select></label>
      <label class="wide">Nota y siguiente acción <textarea id="sessionBody" placeholder="Hecho observable:\nPauta acordada:\nPróxima comprobación:\nFuente o base:"></textarea></label>
      <label class="wide check-row"><input id="escalateSession" type="checkbox"> Crear borrador local para coordinación</label>
      <div class="wide form-actions"><button class="primary-btn" id="saveSessionNote" type="button">Guardar nota revisada</button><button class="outline-btn" id="copyNoteFormat" type="button">Copiar formato para ChatGPT</button></div>
    </div></article><article class="panel"><h3>Historial de notas</h3><div id="sessionNoteList" class="compact-list"></div></article></div>`;
    $('#managerMount').innerHTML = `<div class="metrics-strip"><div class="metric"><span>Elevaciones abiertas</span><strong id="escalationCount">0</strong></div><div class="metric"><span>Formación solicitada</span><strong id="formationCount">0</strong></div><div class="metric"><span>Apoyo especializado a valorar</span><strong id="specialistCount">0</strong></div></div><article class="panel"><h3>Notas compartidas por el entrenador</h3><p>El registro ayuda a priorizar formación y apoyo. No diagnostica ni sustituye los protocolos del club.</p><div id="escalationList" class="compact-list"></div></article>`;
    $('#sourcesMount').innerHTML = `<div class="unified-grid"><article class="panel source-card"><h3>Competición y resultados</h3><p>Fuente estadística principal del piloto. Confirma categoría, grupo, fecha de consulta y si el acta está completa.</p><a href="https://gesdeportiva.fcbaloncesto.es/competiciones-6/FederacionCanaria" target="_blank" rel="noreferrer">Abrir Gesdeportiva FCB ↗</a><p class="source-state" id="gesdeportivaStatus">Seguimiento cargado desde una copia contrastada. La propia web no sincroniza Gesdeportiva directamente.</p></article><article class="panel source-card"><h3>Normativa FCB</h3><p>Verifica la temporada y la competición. Si el documento aplicable no está disponible, el agente debe indicarlo.</p><a href="https://fcbaloncesto.es/normativa-competicion/" target="_blank" rel="noreferrer">Normativa de competición ↗</a></article><article class="panel source-card"><h3>Metodología de baloncesto</h3><p>Usa principios WABC/FIBA como referencias de enseñanza. Ajusta las tareas a la edad y a lo entrenado.</p><a href="https://about.fiba.basketball/en/wabc-documents" target="_blank" rel="noreferrer">Documentos WABC/FIBA ↗</a></article><article class="panel source-card"><h3>Psicología y comunicación</h3><p>Orientación educativa, no terapia. Prioriza bienestar, pertenencia y buen trato; consulta a coordinación ante riesgos.</p><a href="https://bjsm.bmj.com/content/49/13/843" target="_blank" rel="noreferrer">COI: desarrollo deportivo juvenil ↗</a><a href="https://www.boe.es/buscar/act.php?id=BOE-A-2021-9347#a48" target="_blank" rel="noreferrer">Protocolo de protección: marco legal ↗</a></article></div><article class="panel"><h3>Criterios del agente</h3><ul class="criteria-list"><li>Separa dato registrado, patrón, hipótesis y recomendación.</li><li>Cita fuente, fecha y cobertura; no inventa resultados ni normativa.</li><li>Analiza equipos rivales con datos públicos y suficientes; no etiqueta menores.</li><li>Las estrategias se entrenan antes de recomendarlas para el partido.</li><li>Ofrece apoyo educativo y comunicación respetuosa; no diagnostica ni hace terapia.</li><li>Ante posible violencia, abuso, discriminación o riesgo, prioriza el protocolo de protección del club.</li></ul></article>`;
    $('#sourcesMount').insertAdjacentHTML('beforeend', `<article class="panel source-card"><h3>Dossieres y criterios integrados</h3><a href="https://about.fiba.basketball/es/wabc-documents" target="_blank" rel="noreferrer">Estrategia de baloncesto ↗</a><a href="https://fcbaloncesto.es/normativa-competicion/" target="_blank" rel="noreferrer">Normativa FCB ↗</a><a href="https://bjsm.bmj.com/content/49/13/843" target="_blank" rel="noreferrer">Psicología deportiva ↗</a><a href="https://www.boe.es/buscar/act.php?id=BOE-A-2021-9347#a48" target="_blank" rel="noreferrer">Comunicación con familias ↗</a><a href="./docs/SKILL_CANCHA_ENTRENADOR.md" target="_blank" rel="noreferrer">Instrucciones completas del agente ↗</a></article>`);
    const reportInput = $('#matchFile');
    $('#saveMatchReport').onclick = saveMatchReport;
    $('#exportMatchReports').onclick = exportReports;
    $('#saveSessionNote').onclick = saveSessionNote;
    $('#savePlayerFiche').onclick = savePlayerFiche;
    $('#exportPlayerFiches').onclick = exportPlayerFiches;
    $('#leagueImport').onchange=importLeague;
    $('#leagueExport').onclick=()=>season?download('seguimiento-liga.json',JSON.stringify(season,null,2),'application/json'):toastPlus('Aún no hay una copia de liga.');
    $('#makeWeeklyReport').textContent = 'Actualizar informe';
    $('#makeWeeklyReport').onclick = makeWeeklyReport;
    $('#copyNoteFormat').onclick = async () => { await copyText(noteTemplate()); toastPlus('Formato de nota copiado'); };
    $('#exportData').onclick = exportAll;
    $('#importData').onchange = importAll;
    $('#csvInput').closest('label').hidden=true;
    $('#resetData').hidden=true;
    $('#resetData').onclick = restoreBackup;
    if ($('#chatgptBtn')) $('#chatgptBtn').onclick = () => sendToChatGPT('');
    $('#copyPrompt').onclick = () => sendToChatGPT('');
    $('#sendPrompt').onclick = () => answerInApp($('#promptInput').value.trim());
    $('#promptInput').onkeydown = e => { if (e.key === 'Enter') answerInApp($('#promptInput').value.trim()); };
    $('#closeAssistantAnswer').onclick = () => { $('#assistantAnswer').hidden = true; };
    $('#saveAnswerNote').onclick = saveAnswerAsNote;
    $('#copyAnswerContext').onclick = () => sendToChatGPT($('#promptInput').value.trim());
    $('#voiceBtn').onclick = listenAndSend;
    $('#voiceBtn2').onclick = listenAndSend;
    $$('[data-prompt]').forEach(button => button.onclick = () => answerInApp(button.dataset.prompt));
    $$('[data-view-target]').forEach(button => button.onclick = () => navigatePlus(button.dataset.viewTarget));
    $$('[data-view]').forEach(button => button.onclick = () => navigatePlus(button.dataset.view));
    if (reportInput) reportInput.value = '';
    addVoiceControls();
    loadPilotData();
    renderAll();
  }
  const league=window.CanchaLeague;
  let season=null;
  let week=null;
  const fmt=(d)=>d?d.split('-').reverse().join('/'):'Fecha por confirmar';
  const tally=(a)=>a?.played?`${a.played} PJ · ${a.wins} V · ${a.losses} D`:'Sin resultados cargados';
  const resultLine=(m)=>`${m.home} ${m.homeScore}–${m.awayScore} ${m.away}`;
  function currentWeek(){return season?league.derive(season,league.canaryToday()):null;}
  function applyLeague(snapshot){
    season=snapshot; week=currentWeek();
    app.team=season?.team||blankState.team;
    app.category=season?`${season.competition} · ${season.group} · ${season.season}`:blankState.category;
    app.nextOpponent=week?.opponent||'';
    app.nextMatchDate=week?.next?.date||'';
    state.teamName=app.team;state.nextOpponent=app.nextOpponent;
    state.matches=(week?.ownFinals||[]).slice().reverse().map(m=>{
      const home=m.homeId===season.teamId,f=home?m.homeScore:m.awayScore,a=home?m.awayScore:m.homeScore;
      return {date:m.date,opponent:home?m.away:m.home,score:`${f}–${a}`,result:f>a?'win':'loss',read:`Jornada ${m.round} · marcador colectivo`};
    });
    renderMatches();renderRoster();renderAll();renderLeague();makeWeeklyReport();
  }
  async function loadPilotData(){
    let network=null, local=null;
    try{const r=await fetch('./data/league.json',{cache:'no-store'});if(r.ok)network=league.validate(await r.json());}catch{}
    try{const raw=localStorage.getItem(league.key);if(raw)local=league.validate(JSON.parse(raw));}catch{}
    const localWins=local&&(!network||local.provenance!=='ejemplo'&&local.checkedOn>=network.checkedOn);
    applyLeague(localWins?local:network);
    if(!network&&!local) $('#leagueStatus').textContent='No hay datos verificables disponibles. Importa una copia válida; no se usarán las fichas antiguas.';
  }
  function renderLeague(){
    const snap=$('#leagueSnapshot');if(!snap)return;
    const source=$('#dataSource');
    if(!season){snap.innerHTML='<p>Sin copia de liga. Abre la FCB o importa un archivo de seguimiento.</p>';if(source)source.textContent='Sin datos de liga';return;}
    const official=season.standings;
    const date=league.canaryToday();
    const days=(Date.parse(date)-Date.parse(season.checkedOn))/86400000;
    const status=season.provenance==='ejemplo'?'EJEMPLO, no son datos reales':season.provenance==='historico'?'Histórico':season.provenance==='oficial'?'Copia de la FCB':'Copia contrastada';
    const id=season.teamId;
    let summary=`${status} · consulta ${fmt(season.checkedOn)} · actualización no instantánea`;
    if(days>7)summary+=' · revisa la vigencia antes de entrenar';
    const last=week.ownFinals[0];
    const next=week.next;
    const ownNext=next?`${esc(week.opponent)} · J${next.round} · ${fmt(next.date)}${next.time?' · '+esc(next.time):''} · ${next.homeId===id?'Local':'Visitante'}${next.venue?' · '+esc(next.venue):''}`:'Sin partido futuro con fecha en la copia disponible';
    const todayText=next?.date===date?' (figura programado en la copia; confirma si ya se disputó)':'';
    const results=week.roundResults.map(m=>`<li>${esc(resultLine(m))}</li>`).join('');
    const nextRows=season.matches.filter(m=>(m.homeId===id||m.awayId===id)&&m.status==='programado'&&m.date>=date).sort((a,b)=>a.date.localeCompare(b.date)).map(m=>`<li>J${m.round} · ${fmt(m.date)} ${esc(m.time||'')} · ${esc(m.homeId===id?m.away+' (local)':m.home+' (visitante)')}</li>`).join('');
    const rows=season.leagueTable.map(t=>`<tr><th scope="row">${t.rank}. ${esc(t.team)}</th><td>${t.played}</td><td>${t.wins}</td><td>${t.losses}</td><td>${t.pf}</td><td>${t.pa}</td><td>${t.points}</td></tr>`).join('');
    snap.innerHTML=`<p><b>${esc(season.team)} · ${esc(season.competition)} · Grupo ${esc(season.group)} · ${esc(season.season)}</b></p>
      <p><a href="${esc(season.url)}" target="_blank" rel="noopener noreferrer">${esc(season.source)}</a> · ${esc(summary)}</p>
      <div class="league-grid">
      <div><h4>Próximo partido</h4><p>${ownNext}${todayText}</p></div>
      <div><h4>Última jornada cerrada</h4><p>${week.lastRound==null?'No consta cierre':`Jornada ${week.lastRound} · ${week.roundResults.length} resultados publicados`}</p><p><b>Último partido propio:</b> ${last?esc(resultLine(last))+' · '+fmt(last.date):'Sin marcador final publicado'}</p></div>
      <div><h4>Acumulado de liga</h4><p>${official?`${official.rank?official.rank+'º · ':''}${tally(official)} · corte ${fmt(official.asOf)}`:'Sin clasificación oficial importada'}</p><p>${week.own.played?`${week.own.pf} a favor · ${week.own.pa} en contra · ${tally(week.own)} en los marcadores cargados`:'Sin marcadores propios para calcular puntos'}</p></div></div>
      ${results?`<details><summary>Ver resultados de la jornada ${week.lastRound}</summary><ul>${results}</ul></details>`:''}
      ${rows?`<details><summary>Ver clasificación del grupo</summary><div class="league-scroll"><table><thead><tr><th scope="col">Equipo</th><th scope="col">PJ</th><th scope="col">V</th><th scope="col">D</th><th scope="col">PF</th><th scope="col">PC</th><th scope="col">Pts</th></tr></thead><tbody>${rows}</tbody></table></div></details>`:''}
      ${nextRows?`<details><summary>Ver calendario del equipo</summary><ul>${nextRows}</ul></details>`:''}
      ${week.unresolved?`<p>Partidos propios pendientes o sin marcador publicado después de su fecha: ${week.unresolved}.</p>`:''}`;
    if(source)source.textContent=summary;
  }
  async function importLeague(e){
    const f=e.target.files?.[0];if(!f)return;
    const message=$('#leagueStatus');
    try{
      if(f.size>1500000)throw new Error('El archivo supera 1,5 MB.');
      const next=league.validate(JSON.parse(await f.text()));
      if(next.checkedOn>league.canaryToday())throw new Error('La fecha de consulta no puede estar en el futuro.');
      if(season&&(next.season!==season.season||next.group!==season.group||next.competition!==season.competition||next.teamId!==season.teamId||next.team!==season.team))throw new Error('El archivo pertenece a otro equipo, fase, grupo o temporada.');
      if(season&&next.checkedOn<season.checkedOn)throw new Error('La copia es anterior a la activa.');
      if(season&&season.provenance!=='ejemplo'&&next.provenance==='ejemplo')throw new Error('Un ejemplo no puede sustituir resultados reales.');
      localStorage.setItem(league.key,JSON.stringify(next));applyLeague(next);message.textContent='Seguimiento validado, recalculado y guardado en este dispositivo.';
    }catch(error){message.textContent='Sin cambios. '+error.message;}
    finally{e.target.value='';}
  }
  function navigatePlus(view){
    $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
    const titles = {inicio:'Panel del entrenador',equipo:'Seguimiento por dorsal',analisis:'Evolución y preparación semanal',partido:'Parte de partido',notas:'Notas de sesión',gestor:'Coordinación del club',formacion:'Formación para entrenadores',fuentes:'Fuentes y criterios'};
    $('#pageTitle').textContent = titles[view] || titles.inicio;
    window.scrollTo({top:0,behavior:'smooth'});
    if (view === 'notas') renderNotes();
    if (view === 'gestor') renderManager();
    if (view === 'partido') renderReports();
  }
  function noteTemplate(){
    return `Al terminar esta consulta, devuelve una nota breve para guardar en Cancha. No incluyas nombres completos ni datos clínicos.\n\nNOTA DE SESIÓN\nTítulo: [situación]\nTipo: [entrenamiento | clima | formación | protección | especialista | familias]\nPrioridad: [baja | media | alta]\nHecho observable: [hecho, sin diagnóstico]\nPauta acordada: [acción]\nPróxima comprobación: [qué y cuándo]\nFuente o base: [dato, observación o recurso]\n\nSi aparece riesgo para un menor, indica que debe activarse el protocolo de protección del club.`;
  }
  function contextForChatGPT(question=''){
    const official=season?.standings;
    const next=week?.next;
    const latest=week?.ownFinals[0];
    return `Ayuda al entrenador de baloncesto formativo. Usa únicamente información colectiva. No infieras estilos ni diagnostiques.\nEquipo: ${app.team} · ${app.category}\nFuente: ${season?.url||'pendiente'} · corte ${season?.checkedOn||'pendiente'}\nPróximo: ${next?week.opponent+' · '+next.date+' · J'+next.round:'sin partido confirmado'}\nÚltimo resultado propio: ${latest?resultLine(latest):'pendiente'}\nAcumulado: ${official?tally(official):'sin clasificación oficial'}\nScout: ${league.prepare(week)}\nConsulta opcional: ${question||'Prepara dos objetivos de equipo para la próxima sesión.'}`;
  }
  const protection=q=>/acos|maltrat|abuso|violencia|autoles|suicid|amenaz|discrimin|agresi/i.test(q);
  async function copyText(text){
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const field = document.createElement('textarea'); field.value = text; field.style.position='fixed'; field.style.opacity='0'; document.body.appendChild(field); field.select();
      const ok = document.execCommand('copy'); field.remove(); return ok;
    }
  }
  async function sendToChatGPT(question=''){
    if(protection(question||$('#promptInput').value))return toastPlus('No se copian consultas de protección. Usa el protocolo del club.');
    const text = contextForChatGPT();
    const copied = await copyText(text);
    toastPlus(copied ? 'Contexto copiado. Esta acción no abre otra página.' : 'No se pudo copiar; revisa los permisos del portapapeles.');
  }
  function answerInApp(question=''){
    const q=question.trim();
    if(!q){toastPlus('Escribe una consulta para el equipo.');return;}
    $('#promptInput').value=q;
    const terms=q.toLocaleLowerCase('es');
    let title='Lectura de los datos del equipo',intro='';
    let plans=[];
    if(protection(terms)){
      title='Protección: revisión humana prioritaria';
      intro='No uses un plan táctico para resolver esta situación. Activa el protocolo de protección del club y consulta a su persona delegada. Si hay peligro inmediato, llama al 112. No copies el relato ni lo guardes en una nota deportiva.';
    }else if(/padre|madre|famil|minut|titular|queja/.test(terms)){
      title='Pauta para hablar con la familia';
      intro='Escucha, describe un hecho observable y acuerda una acción entrenable y una fecha para revisarla. No compares a menores ni prometas minutos.';
    }else if(/ansied|frustr|desmotiv|triste|psicol|nervios/.test(terms)){
      title='Pauta educativa para el entrenador';
      intro='Describe la conducta sin etiquetar. Pacta una acción controlable y revísala al acabar la sesión. Si el malestar persiste, busca orientación profesional a través del club.';
    }else{
      title=week?.opponent?`Preparación para ${week.opponent}`:'Preparación de fundamentos';
      intro=league.prepare(week);
      plans=[{title:'Recepción, apoyo y balance',duration:'18 min',evidence:'Propuesta transferible, no inferida del marcador.',blocks:['6 min: recepción y apoyo sin oposición','6 min: 3 contra 2 con presión gradual','6 min: juego reducido; contar salidas controladas sobre intentos']}];
    }
    const plansHtml=plans.map(p=>`<li><b>${esc(p.title)} · ${esc(p.duration)}:</b> ${esc(p.evidence)}<ul>${p.blocks.map(b=>`<li>${esc(b)}</li>`).join('')}</ul></li>`).join('');
    const limits='Orientación local; el marcador no prueba un estilo de juego.';
    $('#assistantAnswerBody').innerHTML=`<h3>${esc(title)}</h3><p>${esc(intro)}</p>${plansHtml?`<ul>${plansHtml}</ul>`:''}<p class="privacy-note">${esc(limits)}</p>`;
    $('#assistantAnswer').hidden=false;
    $('#saveAnswerNote').disabled=protection(terms);
    lastAnswer=protection(terms)?null:{title,body:`${intro}\n\n${plans.map(p=>p.blocks.join(' · ')).join('\n')}`,type:'entrenamiento'};
    toastPlus('Respuesta preparada dentro de Cancha.');
  }
  function saveAnswerAsNote(){
    if(!lastAnswer)return;
    app.sessionNotes.unshift({title:lastAnswer.title,type:lastAnswer.type,priority:'media',body:lastAnswer.body,date:stamp(),escalated:false,draftedBy:'Cancha · reglas y datos locales'});
    persist();renderNotes();renderManager();toastPlus('Nota guardada en este dispositivo.');
  }
  function listenAndSend(){
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { $('#voiceStatus').textContent='Este navegador no ofrece dictado. Escribe la consulta para recibir una respuesta aquí.'; return; }
    try {
      recognition?.abort(); recognition = new Recognition(); recognition.lang='es-ES'; recognition.interimResults=false; recognition.maxAlternatives=1;
      $('#voiceStatus').textContent='Escuchando tu consulta…';
      recognition.onresult = event => { const heard = event.results[0][0].transcript; $('#promptInput').value=heard; answerInApp(heard); };
      recognition.onerror = event => { $('#voiceStatus').textContent=`No se pudo dictar (${event.error}). Escribe la consulta; Cancha no abrirá otra página.`; };
      recognition.onend = () => { if ($('#voiceStatus').textContent === 'Escuchando tu consulta…') $('#voiceStatus').textContent='Dictado finalizado'; };
      recognition.start();
    } catch { toastPlus('No se pudo iniciar el micrófono. Revisa permiso y conexión segura (localhost/HTTPS).'); }
  }
  async function startChatAudio(){
    if (!navigator.mediaDevices?.getDisplayMedia) { $('#chatAudioStatus').textContent='Este navegador no admite compartir audio de pestaña o pantalla.'; return; }
    stopChatAudio();
    try {
      capture = await navigator.mediaDevices.getDisplayMedia({video:{frameRate:1},audio:true});
      const audioTracks = capture.getAudioTracks();
      capture.getVideoTracks().forEach(track => track.stop());
      if (!audioTracks.length) { capture.getTracks().forEach(track => track.stop()); capture=null; $('#chatAudioStatus').textContent='No llegó audio. Repite y activa «Compartir audio» en la pestaña de ChatGPT.'; return; }
      audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(new MediaStream(audioTracks));
      const analyser = audioContext.createAnalyser(); analyser.fftSize=64; source.connect(analyser);
      const values = new Uint8Array(analyser.frequencyBinCount); const bars=$$('#audioMonitor i');
      const draw = () => { analyser.getByteFrequencyData(values); bars.forEach((bar,i)=>bar.style.height=`${5+Math.round((values[i]||0)/255*27)}px`); animation=requestAnimationFrame(draw); };
      draw();
      $('#chatAudioStatus').textContent='Audio compartido. Mantén esta pestaña abierta mientras hablas con ChatGPT.';
      $('#shareChatAudio').disabled=true; $('#stopChatAudio').disabled=false;
      audioTracks[0].addEventListener('ended', stopChatAudio, {once:true});
    } catch (error) {
      capture?.getTracks().forEach(track=>track.stop()); capture=null;
      $('#chatAudioStatus').textContent = error?.name === 'NotAllowedError' ? 'No se concedió compartir audio.' : 'No se pudo iniciar el audio compartido.';
    }
  }
  function stopChatAudio(){
    cancelAnimationFrame(animation); animation=0;
    capture?.getTracks().forEach(track=>track.stop()); capture=null;
    if(audioContext){audioContext.close().catch(()=>{});audioContext=null;}
    $$('#audioMonitor i').forEach(bar=>bar.style.height='5px');
    const share=$('#shareChatAudio'); const stop=$('#stopChatAudio');
    if(share) share.disabled=false; if(stop) stop.disabled=true;
    const status=$('#chatAudioStatus'); if(status) status.textContent='Audio detenido. Pulsa para volver a compartirlo.';
  }
  function saveMatchReport(){
    const file=$('#matchFile').files?.[0];
    const save = text => {
      const item={date:$('#matchDate').value || 'fecha no indicada',opponent:$('#matchOpponent').value.trim(),competition:$('#matchCompetition').value.trim(),venue:$('#matchVenue').value,score:$('#matchScore').value.trim(),quarters:$('#matchQuarters').value.trim(),observation:$('#matchObservation').value.trim(),teamStats:$('#matchTeamStats').value.trim(),opponentStats:$('#matchOpponentStats').value.trim(),fileName:file?.name || '',fileText:text || '',source:file?'archivo del entrenador':'observación del entrenador',savedAt:stamp()};
      if(!item.opponent){toastPlus('Indica el rival antes de guardar');return;}
      app.reports.unshift(item); persist(); renderReports(); $('#matchOpponent').value=''; $('#matchScore').value=''; $('#matchQuarters').value=''; $('#matchObservation').value=''; $('#matchTeamStats').value=''; $('#matchOpponentStats').value=''; $('#matchFile').value=''; toastPlus('Parte guardado para la próxima revisión.');
    };
    if(file && /\.(csv|txt|json|md)$/i.test(file.name)) file.text().then(t=>save(t.slice(0,16000))).catch(()=>save('')); else save('');
  }
  function renderReports(){
    const box=$('#matchReportList'); if(!box)return;
    if(!app.reports.length){box.innerHTML='<p class="empty-state">Todavía no hay partes del entrenador.</p>';return;}
    box.innerHTML=app.reports.map((r,i)=>`<article class="saved-item"><div><strong>${esc(r.date)} · ${esc(r.opponent)}</strong><small>${esc(r.score||'Marcador pendiente')} · ${esc(r.competition)} · ${esc(r.source)}</small><p>${esc(r.observation||'Sin observaciones')}</p>${r.fileName?`<small>Adjunto: ${esc(r.fileName)}${r.fileText?' (texto leído)':' (no analizado automáticamente)'}</small>`:''}</div><button class="text-btn" data-remove-report="${i}" type="button">Quitar</button></article>`).join('');
    $$('[data-remove-report]').forEach(b=>b.onclick=()=>{app.reports.splice(Number(b.dataset.removeReport),1);persist();renderReports();});
  }
  function saveSessionNote(){
    const item={title:$('#sessionTitle').value.trim()||'Nota de sesión',type:$('#sessionType').value,priority:$('#sessionPriority').value,body:$('#sessionBody').value.trim(),date:stamp(),escalated:$('#escalateSession').checked};
    if(!item.body){toastPlus('Pega o escribe la nota antes de guardarla');return;}
    app.sessionNotes.unshift(item); if(item.escalated) app.escalations.unshift({title:'Borrador local para revisar',type:item.type,priority:item.priority,body:'Pendiente de redactar y compartir un resumen colectivo por el canal del club.',date:item.date});
    persist(); $('#sessionTitle').value=''; $('#sessionBody').value=''; $('#escalateSession').checked=false; renderNotes(); renderManager(); toastPlus(item.escalated?'Borrador guardado en este dispositivo. No se ha enviado a coordinación.':'Nota revisada y guardada.');
  }
  function renderNotes(){
    const box=$('#sessionNoteList'); if(!box)return;
    box.innerHTML=app.sessionNotes.length?app.sessionNotes.map(n=>`<article class="saved-item"><div><strong>${esc(n.title)}</strong><small>${esc(n.date)} · ${esc(n.type)} · prioridad ${esc(n.priority)}${n.escalated?' · borrador local':''}</small><p>${esc(n.body).replace(/\n/g,'<br>')}</p></div></article>`).join(''):'<p class="empty-state">Aún no hay notas guardadas.</p>';
  }
  function renderManager(){
    const box=$('#escalationList'); if(!box)return;
    const active=app.escalations.filter(n=>!n.reviewed);
    $('#escalationCount').textContent=String(active.length);
    $('#formationCount').textContent=String(active.filter(n=>n.type==='formacion').length);
    $('#specialistCount').textContent=String(active.filter(n=>n.type==='especialista').length);
    box.innerHTML=active.length?active.map((n,i)=>`<article class="saved-item"><div><strong>${esc(n.title)}</strong><small>${esc(n.date)} · ${esc(n.type)} · prioridad ${esc(n.priority)}</small><p>${esc(n.body).replace(/\n/g,'<br>')}</p></div><button class="text-btn" data-review-escalation="${i}" type="button">Marcar revisada</button></article>`).join(''):'<p class="empty-state">No hay notas compartidas pendientes.</p>';
    $$('[data-review-escalation]').forEach(b=>b.onclick=()=>{active[Number(b.dataset.reviewEscalation)].reviewed=true;persist();renderManager();});
  }
  function renderAll(){
    if(!app.team)app.team=blankState.team;
    const team=$('#teamLabel'); if(team)team.textContent=`${app.team} · ${app.category}`;
    const coach=$('.coach-card strong'); if(coach)coach.textContent=app.coach;
    renderReports(); renderNotes(); renderManager();
    const today=$('#matchDate'); if(today && !today.value)today.value=new Date().toISOString().slice(0,10);
    if($('#nextOpponent'))$('#nextOpponent').textContent=app.nextOpponent||'Por confirmar';
    if($('#opponentName'))$('#opponentName').textContent=app.nextOpponent||'Pendiente de confirmar';
    const latest=week?.ownFinals[0], official=season?.standings, next=week?.next;
    const read=$('#seasonRead');if(read)read.textContent=week?.lastRound==null?'Sin jornada cerrada':`Jornada ${week.lastRound} cerrada`;
    const rec=$('#recommendationTitle');if(rec) rec.textContent=next?`Preparar el partido contra ${week.opponent}`:'Preparar fundamentos';
    const recText=$('#recommendationText');if(recText)recText.textContent=league.prepare(week);
    const panel=$('.opponent-panel');
    if(panel){
      $('.opponent-score strong',panel).textContent=week?.rival?.played?tally(week.rival):'Sin muestra del rival';
      $('p',panel).textContent=league.prepare(week);
      $('button[data-prompt]',panel).dataset.prompt='Prepara la próxima sesión con el seguimiento de liga.';
    }
    const matchMetric=$('#matchCount');if(matchMetric)matchMetric.textContent=official?.played??week?.own.played??'—';
    const statLabels=$$('.stats-row .metric');
    if(statLabels[0]){ $('span',statLabels[0]).textContent='Partidos de liga'; $('small',statLabels[0]).textContent=official?'Clasificación importada':'Marcadores cargados'; }
    if($('#attendance'))$('#attendance').textContent='—';
    if(statLabels[1]){ $('span',statLabels[1]).textContent='Asistencia'; $('small',statLabels[1]).textContent='Sin datos cargados'; }
    if(statLabels[2]){ $('#streak').textContent=official?`${official.wins}–${official.losses}`:'—'; $('span',statLabels[2]).textContent='Balance de liga'; $('small',statLabels[2]).textContent='Corte de la copia'; }
    if($('#nextDate'))$('#nextDate').textContent=next?`${fmt(next.date)}${next.time?' · '+next.time:''}`:'Fecha por confirmar';
    const training=$('#trainingPlans');if(training)training.innerHTML='<p>Elige una conducta colectiva del último partido, una tarea para practicarla y un indicador para la siguiente jornada. El marcador por sí solo no identifica la causa.</p>';
    if($('#trainingScope'))$('#trainingScope').textContent=latest?`Último partido propio: ${fmt(latest.date)}`:'Sin acta cargada';
    const select=$('#ficheDorsal'); if(select){ const selected=select.value; select.innerHTML='<option value="">Selecciona dorsal</option>'+((state.players||[]).map(n=>`<option value="${Number(n)}">Dorsal #${Number(n)}</option>`).join('')); if(selected)select.value=selected; }
    renderPlayerFiches();
  }
  function exportAll(){
    const snapshot={version:1,team:app.team,category:app.category,coach:app.coach,nextOpponent:app.nextOpponent,nextMatchDate:app.nextMatchDate,reports:app.reports,sessionNotes:app.sessionNotes,escalations:app.escalations,players:app.players,reviewedCourses:app.reviewedCourses};
    download('cancha-copia.json',JSON.stringify(snapshot,null,2),'application/json'); toastPlus('Copia de seguridad descargada.');
  }
  function importAll(event){
    const file=event.target.files?.[0]; if(!file)return;
    file.text().then(text=>{try{const data=JSON.parse(text);app={...blankState,...data};persist();renderAll();toastPlus('Copia restaurada.');}catch{toastPlus('El archivo no es una copia válida.');}}).finally(()=>event.target.value='');
  }
  function restoreBackup(){
    if(!confirm('Se restaurarán los partidos de demostración de Cancha. Las notas y fichas guardadas se conservarán.'))return;
    applyLeague(season);
    toastPlus('Datos de resultados restaurados desde el archivo local.');
  }
  function exportReports(){
    if(!app.reports.length){toastPlus('No hay partes para exportar.');return;}
    download('partes_canterbury.json',JSON.stringify(app.reports,null,2),'application/json');
  }
  function savePlayerFiche(){
    const dorsal=$('#ficheDorsal').value; if(!dorsal){toastPlus('Selecciona un dorsal.');return;}
    app.players[dorsal]={goal:$('#ficheGoal').value.trim(),observation:$('#ficheObservation').value.trim(),recommendation:$('#ficheRecommendation').value.trim(),updated:stamp()};
    persist(); renderPlayerFiches(); toastPlus(`Ficha del dorsal #${dorsal} guardada.`);
  }
  function renderPlayerFiches(){
    const box=$('#playerFicheList'); if(!box)return;
    const entries=Object.entries(app.players);
    box.innerHTML=entries.length?entries.map(([d,p])=>`<article class="saved-item"><div><strong>Dorsal #${esc(d)}</strong><small>Actualizada ${esc(p.updated||'')}</small><p><b>Objetivo:</b> ${esc(p.goal||'pendiente')}<br><b>Dato:</b> ${esc(p.observation||'pendiente')}<br><b>Recomendación:</b> ${esc(p.recommendation||'pendiente')}</p></div><button class="text-btn" type="button" data-edit-fiche="${esc(d)}">Editar</button></article>`).join(''):'<p class="empty-state">Aún no hay fichas individuales.</p>';
    $$('[data-edit-fiche]').forEach(b=>b.onclick=()=>{const d=b.dataset.editFiche,p=app.players[d];$('#ficheDorsal').value=d;$('#ficheGoal').value=p.goal||'';$('#ficheObservation').value=p.observation||'';$('#ficheRecommendation').value=p.recommendation||'';});
  }
  function exportPlayerFiches(){
    if(!Object.keys(app.players).length){toastPlus('No hay fichas para exportar.');return;}
    download('seguimiento_por_dorsal_canterbury.json',JSON.stringify({team:app.team,category:app.category,players:app.players},null,2),'application/json');
  }
  function makeWeeklyReport(){
    const report=$('#weeklyReport');if(!report)return;
    week=currentWeek();
    if(!season||!week){report.innerHTML='<p>Sin datos de liga para generar el informe.</p>';return;}
    const n=week.next, last=week.ownFinals[0], a=season.standings;
    const r=week.opponentFinals[0];
    report.innerHTML=`<h4>${esc(season.team)} · ${esc(week.opponent||'rival sin confirmar')}${n?' · '+fmt(n.date):''}</h4>
    <p><b>Última jornada cerrada:</b> ${week.lastRound==null?'Sin cierre verificado':`J${week.lastRound} con ${week.roundResults.length} resultados`}.</p>
    <p><b>Último partido propio:</b> ${last?esc(resultLine(last))+' · '+fmt(last.date):'sin marcador disponible'}.</p>
    <p><b>Acumulado:</b> ${a?esc(tally(a))+' · corte '+fmt(a.asOf):'sin clasificación oficial'}.</p>
    <p><b>Rival:</b> ${r?`${esc(tally(week.rival))} en la copia; último partido: ${esc(resultLine(r))}.`:'No hay resultados identificados para el rival de este encuentro.'} ${esc(league.prepare(week))}</p>
    <p><b>Tarea de pista:</b> comprobar con una observación propia qué necesita el equipo. Si no hay evidencia táctica, usar 3 contra 2 y registrar salidas controladas por intento. Cerrar preguntando qué ayudó a tomar una buena decisión bajo presión.</p>
    <small>Fuente: ${esc(season.source)} · ${fmt(season.checkedOn)}. Solo estadísticas colectivas.</small>
    <div class="form-actions"><button class="outline-btn" type="button" id="copyWeeklyReport">Copiar informe colectivo</button></div>`;
    $('#copyWeeklyReport').onclick=async()=>{const copied=await copyText(report.innerText);toastPlus(copied?'Informe colectivo copiado.':'No se pudo copiar.');};
  }
  function download(name,content,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);}

  mount();
})();
