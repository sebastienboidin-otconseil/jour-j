// node --test tests/
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';fs.copyFileSync(new URL('../src/moteur/moteur.js',import.meta.url),'/tmp/moteur-test.mjs');
const M=await import('/tmp/moteur-test.mjs');
const joue=(L)=>{let g=0;while(M.nextSl(L)>=0&&g++<999){const n=M.nextSl(L);L.ms.filter(m=>m.sl===n).forEach(m=>{assert.notEqual(M.team(L,m,'h'),null);assert.notEqual(M.team(L,m,'a'),null);assert.notEqual(M.team(L,m,'h'),M.team(L,m,'a'));m.ps=m.ps.map(()=>[Math.floor(Math.random()*4),Math.floor(Math.random()*4)]);m.st='done';if(M.sum(m,0)===M.sum(m,1)&&M.needW(L,m))m.so='h'})}};
test('de 2 à 64 équipes, toutes les formules, 1 à 3 jours',()=>{let k=0;for(let n=2;n<=64;n+=n<20?1:7)for(const fm of['poule','poulecl','poulefin','elim'])for(const nd of[1,3]){
  const c=M.nettoyer({...M.defC('U11',n),fm},'U11',n,'2027-04-10',nd>1?'2027-04-12':'2027-04-10');M.synchro(c,n);
  const L=M.mk('X','',Array.from({length:n},(_,i)=>'Équipe '+(i+1)),c),ids=L.tl.flatMap(x=>x.k==='s'?x.m.filter(v=>v!=null):[]);
  assert.equal(new Set(ids).size,L.ms.length,`${n} ${fm}`);assert.equal(M.checkTL(L).ls.length,0,`${n} ${fm} ${nd} conflit`);joue(L);
  // aller-retour par la base : même programme
  const c2=M.nettoyer(JSON.parse(JSON.stringify(c)),'U11',n,'2027-04-10',nd>1?'2027-04-12':'2027-04-10');const L2=M.mk('X','',L.teams,c2);assert.deepEqual(L2.ms.map(m=>m.sl),L.ms.map(m=>m.sl));k++}
  console.log(k,'tournois joués')});
test('les données piégées sont neutralisées',()=>{const x='<img src=x onerror=alert(1)>',c=M.nettoyer({ice:x,fm:x,start:x,fn:[x],pt:{ty:'p',pw:x},hj:[{s:x}],dur:x,sg:x,tl:[{k:'b',t:x,l:x,d:x}]},'U11',4,'2027-04-10','2027-04-10');M.synchro(c,4);c.tl.splice(1,0,{k:'b',t:'pause',l:x,d:10});c.sg=M.sigC(M.norm(c,4),4);
  const L=M.mk(x,x,[x,x+2,x+3,x+4],c);M.etatPropre(L.ms[0],{st:'done',ps:[[x,1]],ev:[{t:x,s:x,no:x,min:x}],so:x});L.delay=0;L.ck={s:0,per:1};M.setLogos({[x]:'data:image/svg+xml,<svg onload=alert(1)>'});
  const h=M.prog(L)+M.stands(L)+M.brk(L)+M.boards(L)+M.rules(L)+M.evs(L,L.ms[0]);assert.ok(!h.includes('<img src=x'),'balise injectée');assert.ok(!h.includes('onload='))});
