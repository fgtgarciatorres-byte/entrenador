const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../league.js');
const raw=require('../data/league.json');
const d=engine.validate(raw);
const v=()=>structuredClone(raw);
test('fuente oficial a fecha de corte: partido, jornada y clasificación',()=>{
 const w=engine.derive(d,'2026-12-11');
 assert.equal(w.opponent,'Nuryana');assert.equal(w.next.date,'2026-12-12');assert.equal(w.next.time,'16:00');
 assert.equal(w.lastRound,10);assert.equal(w.roundResults.length,6);
 assert.deepEqual(w.own,{played:10,wins:9,losses:1,pf:731,pa:432});
 assert.deepEqual(w.rival,{played:10,wins:7,losses:3,pf:681,pa:472});
 assert.equal(w.ownFinals[0].homeScore,83);assert.equal(w.ownFinals[0].awayScore,33);
});
test('reconcilia clasificación con los 12 equipos y 132 partidos',()=>{
 assert.equal(d.matches.length,132);assert.equal(d.matches.filter(m=>m.status==='final').length,59);
 for(const t of d.leagueTable){
  const ff=d.matches.filter(m=>m.status==='final'&&(m.homeId===t.teamId||m.awayId===t.teamId));
  const fa=ff.map(m=>m.homeId===t.teamId?[m.homeScore,m.awayScore]:[m.awayScore,m.homeScore]);
  assert.deepEqual([ff.length,fa.filter(([f,a])=>f>a).length,fa.reduce((n,[f])=>n+f,0),fa.reduce((n,[,a])=>n+a,0)],[t.played,t.wins,t.pf,t.pa]);
 }
});
test('al pasar la fecha, cambia la ficha de rival y queda el marcador no publicado como pendiente',()=>{
 const w=engine.derive(d,'2026-12-14');assert.equal(w.opponent,'Tenerife Central Alteza');
 assert.equal(w.own.played,10);assert.equal(w.unresolved,1);assert.equal(w.lastRound,10);
 assert(w.opponentFinals.every(m=>[m.home,m.away].includes(w.opponent)));
});
test('corrección de acta y cambio de jornada recalculan sin duplicados',()=>{
 const f=v(), round=f.matches.filter(m=>m.round===11);
 for(const m of round){m.status='final';m.homeScore=50;m.awayScore=60;}
 f.checkedOn='2026-12-14';f.closedRounds.push(11);
 const w=engine.derive(engine.validate(f),'2026-12-14');assert.equal(w.lastRound,11);
 assert.deepEqual(w.own,{played:11,wins:10,losses:1,pf:791,pa:482});
 assert.equal(w.opponent,'Tenerife Central Alteza');
});
test('rechaza cierre con aplazado, duplicados, fechas falsas y marcador provisional',()=>{
 const f=v();f.closedRounds.push(8);assert.throws(()=>engine.validate(f),/cerrada/);
 const m=v();m.matches.push(m.matches[0]);assert.throws(()=>engine.validate(m),/repetido/);
 const t=v();t.matches[0].date='2026-02-31';assert.throws(()=>engine.validate(t),/Fecha/);
 const x=v();x.matches.find(m=>m.round===11).homeScore=55;assert.throws(()=>engine.validate(x),/marcador/);
});
test('exportación normalizada no conserva campos de un jugador',()=>{
 const f=v();f.matches[0].notes='No debe salir';f.player='No debe salir';
 assert(!JSON.stringify(engine.validate(f)).includes('No debe salir'));
});
