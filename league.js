/* One collective-only competition snapshot drives the weekly review. */
(function(root){
  'use strict';
  const sourceURL='https://gesdeportiva.fcbaloncesto.es/competiciones-6/FederacionCanaria';
  const key='canchaLeague-v1';
  const statuses=['programado','final','aplazado','cancelado'];
  const dateOK=x=>typeof x==='string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10)===x;
  const word=(x,n=160)=>typeof x==='string'&&x.trim()&&x.length<=n;
  const score=x=>Number.isSafeInteger(x)&&x>=0&&x<=300;
  function must(ok,msg){if(!ok)throw new Error(msg);}
  function safeLink(x){try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
  function validate(d){
    must(d&&d.version===1&&/^\d{4}\/\d{2}$/.test(d.season)&&word(d.competition)&&word(d.group)&&word(d.teamId,64)&&word(d.team), 'Falta identificar temporada, competición, grupo y equipo.');
    must(dateOK(d.checkedOn)&&word(d.source)&&safeLink(d.url),'Fecha de consulta y fuente HTTPS obligatorias.');
    must(['oficial','contrastado','historico','ejemplo'].includes(d.provenance),'Indica la procedencia de los datos.');
    must(Array.isArray(d.matches)&&d.matches.length<=2000,'Partidos no válidos.');
    const ids=new Set(),names=new Map([[d.teamId,d.team]]);
    const matches=d.matches.map(m=>{
      must(m&&word(m.id,80)&&!ids.has(m.id),'ID de partido ausente o repetido.');ids.add(m.id);
      must(Number.isSafeInteger(m.round)&&m.round>0&&m.round<200&&statuses.includes(m.status),'Jornada o estado no válido.');
      must(m.date==null ? ['aplazado','cancelado'].includes(m.status) : dateOK(m.date),'Fecha del partido no válida.');
      for(const [id,name] of [[m.homeId,m.home],[m.awayId,m.away]]){
        must(word(id,64)&&word(name)&&(!names.has(id)||names.get(id)===name),'ID y nombre de equipo incoherentes.');
        names.set(id,name);
      }
      must(m.homeId!==m.awayId,'Un equipo no puede jugar contra sí mismo.');
      must(m.time==null||/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time),'Hora no válida.');
      must(m.venue==null||word(m.venue),'Pabellón no válido.');
      const final=m.status==='final';
      must(final ? score(m.homeScore)&&score(m.awayScore)&&m.homeScore!==m.awayScore&&m.date<=d.checkedOn : m.homeScore==null&&m.awayScore==null,'El marcador solo se admite en final válido y ya celebrado.');
      return {id:m.id,round:m.round,date:m.date??null,time:m.time??null,venue:m.venue??null,homeId:m.homeId,home:m.home,awayId:m.awayId,away:m.away,status:m.status,homeScore:m.homeScore??null,awayScore:m.awayScore??null};
    });
    const all=d.closedRounds??[];
    must(Array.isArray(all)&&new Set(all).size===all.length,'Jornadas cerradas no válidas.');
    for(const n of all){
      const inRound=matches.filter(m=>m.round===n);
      must(inRound.some(m=>m.status==='final')&&inRound.every(m=>m.status==='final'||m.status==='cancelado'),'Jornada cerrada sin actas finales o con partidos pendientes.');
    }
    const a=d.standings??null;
    let standings=null;
    if(a){
      must(a.teamId===d.teamId&&dateOK(a.asOf)&&a.asOf<=d.checkedOn&&[a.played,a.wins,a.losses].every(n=>Number.isSafeInteger(n)&&n>=0)&&a.wins+a.losses===a.played,'Acumulado incompatible con el equipo o la fecha.');
      must(a.rank==null||Number.isSafeInteger(a.rank)&&a.rank>0,'Puesto de clasificación no válido.');
      standings={teamId:a.teamId,asOf:a.asOf,rank:a.rank??null,played:a.played,wins:a.wins,losses:a.losses};
    }
    const table=d.leagueTable??[];
    must(Array.isArray(table)&&table.length<=100,'Clasificación de grupo no válida.');
    const uniqueTeams=new Set();
    const leagueTable=table.map(t=>{
      must(t&&word(t.teamId,64)&&word(t.team)&&(!names.has(t.teamId)||names.get(t.teamId)===t.team)&&!uniqueTeams.has(t.teamId),'Equipo repetido o incompatible en la clasificación.');
      uniqueTeams.add(t.teamId);
      must([t.rank,t.played,t.wins,t.losses,t.pf,t.pa,t.points].every(n=>Number.isSafeInteger(n)&&n>=0)&&t.rank>0&&t.wins+t.losses===t.played,'Fila de clasificación no válida.');
      return {teamId:t.teamId,team:t.team,rank:t.rank,played:t.played,wins:t.wins,losses:t.losses,pf:t.pf,pa:t.pa,points:t.points};
    });
    return {version:1,season:d.season,competition:d.competition,group:d.group,teamId:d.teamId,team:d.team,checkedOn:d.checkedOn,source:d.source,url:d.url,provenance:d.provenance,closedRounds:all.slice(),matches,standings,leagueTable};
  }
  function aggregate(finals,id){
    let won=0,pf=0,pa=0;
    for(const m of finals){const home=m.homeId===id, f=home?m.homeScore:m.awayScore, a=home?m.awayScore:m.homeScore; won+=Number(f>a);pf+=f;pa+=a;}
    return {played:finals.length,wins:won,losses:finals.length-won,pf,pa};
  }
  function derive(d,today){
    const own=m=>m.homeId===d.teamId||m.awayId===d.teamId;
    const dateOrder=(a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||'')||a.id.localeCompare(b.id);
    const finals=d.matches.filter(m=>m.status==='final'&&m.date<=today);
    const ownFinals=finals.filter(own).sort(dateOrder).reverse();
    const next=d.matches.filter(m=>own(m)&&m.status==='programado'&&m.date>=today).sort(dateOrder)[0]??null;
    const lastRound=d.closedRounds.filter(n=>!d.matches.some(m=>m.round===n&&m.status==='final'&&m.date>today)).sort((a,b)=>b-a)[0]??null;
    const opponentId=next?(next.homeId===d.teamId?next.awayId:next.homeId):null;
    const opponent=next?(next.homeId===d.teamId?next.away:next.home):null;
    const opponentFinals=opponentId?finals.filter(m=>m.homeId===opponentId||m.awayId===opponentId).sort(dateOrder).reverse():[];
    const unresolved=d.matches.filter(m=>own(m)&&(m.status==='aplazado'||m.status==='programado'&&m.date<today)).length;
    return {next,lastRound,roundResults:finals.filter(m=>m.round===lastRound).sort(dateOrder),ownFinals,opponent,opponentFinals,own:aggregate(ownFinals,d.teamId),rival:opponentId?aggregate(opponentFinals,opponentId):null,unresolved};
  }
  function canaryToday(){
    const a=new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary',year:'numeric',month:'2-digit',day:'2-digit'});return a.format(new Date());
  }
  function prepare(model){
    if(!model)return 'Sin datos de liga verificados. Consulta el calendario antes de fijar rival. Trabaja fundamentos transferibles.';
    if(!model.next)return 'Sin próximo partido confirmado en la copia disponible. Trabaja fundamentos; revisa los partidos pendientes.';
    if(!model.opponentFinals.length)return 'Rival identificado, pero sin resultados propios en la muestra. No se asigna un estilo. Trabaja recepción, balance y comunicación.';
    return 'Usa los resultados como contexto, no como prueba de estilo. Verifica una conducta colectiva con acta detallada, observación o vídeo autorizado antes de adaptar la sesión.';
  }
  const api={validate,derive,prepare,canaryToday,sourceURL,key};
  if(typeof module==='object')module.exports=api;
  else root.CanchaLeague=api;
})(globalThis);
