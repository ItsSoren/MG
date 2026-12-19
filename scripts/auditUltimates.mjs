import {MonolithEngine} from '../src/game/monolithEngine.ts';
import {WEAPON_DEFS,WEAPON_ORDER,buildRunConfig} from '../src/game/catalog.ts';
import {gameAudio} from '../src/game/sound.ts';
import assert from 'node:assert/strict';
for(const k of Object.getOwnPropertyNames(Object.getPrototypeOf(gameAudio))) if(k.startsWith('play'))gameAudio[k]=()=>{};
// Compare branches against the same max-rank weapon without an ultimate.
// Fixed high-HP targets measure sustained hits, not kill effects or survival.
function bench(id,rank,branch,ult,boss,seed){
 const e=new MonolithEngine(buildRunConfig('QUARTZ',id,'chaos',undefined,{arenaId:'base'}));
 if(seed!==undefined){
  e.rng=(() => { let s=seed>>>0; return () => { s=(s*1664525+1013904223)>>>0; return s/4294967296; }; })();
 }
 e.weaponRanks={[id]:rank};if(branch)e.weaponVariants[id]=branch;if(ult)e.weaponUltimates[id]=ult;
 e.godMode=true;e.enemies.length=0;
 const points=[];
 for(let i=0;i<(boss?1:24);i++){
  const a=i*2.4,r=boss?5:3+i%10;
  const x=r*Math.cos(a),z=r*Math.sin(a);
  e.spawnEnemyAt('tetra_dart',x,z,false,false);
  const target=e.enemies.at(-1);
  Object.assign(target,{hp:1e8,maxHp:1e8,isBoss:boss,radius:boss?1.4:0.6});
  points.push([target,x,z]);
 }
 let total=0,peak=0;
 const damage=e.damageEnemy.bind(e);
 e.damageEnemy=(t,...args)=>{const hp=t.hp;damage(t,...args);total+=hp-t.hp};
 for(let i=0;i<600;i++){
  e.enemies.length=points.length;
  for(const [t,x,z] of points){t.x=x;t.z=z}
  if(i%90===0){e.keys.clear();e.keys.add(['arrowright','arrowdown','arrowleft','arrowup'][Math.floor(i/90)%4])}
  e.step(1/30,16/9);
  for(const z of e.zones)peak=Math.max(peak,z.radius);
 }
 assert.ok(Number.isFinite(total+peak),id);
 return [Math.round(total/20),+peak.toFixed(2)];
}
const strict=process.argv.includes('--strict');
const seen=new Set();
for(const id of WEAPON_ORDER){
 const w=WEAPON_DEFS[id];
 for(const v of w.variants??[]){
  for(const u of [undefined,...v.ultimateIds]){
   if(u)seen.add(u);
   const [pack,r]=bench(id,w.maxRank,v.id,u,false);
   console.log(v.id,u??'base',pack,bench(id,w.maxRank,v.id,u,true)[0],r);
  }
 }
}

const missing=WEAPON_ORDER.flatMap(id=>WEAPON_DEFS[id].ultimates.map(u=>u.id)).filter(id=>!seen.has(id));
console.error('Unique ultimates',seen.size,'unused definitions',missing);
assert.equal(missing.length,0,'All ultimates must be reachable via branches');

if(strict){
 const avg=(id,rank,branch,ult,boss)=>Math.round((bench(id,rank,branch,ult,boss,111)[0]+bench(id,rank,branch,ult,boss,222)[0]+bench(id,rank,branch,ult,boss,333)[0])/3);
 const regs=[];
 for(const id of WEAPON_ORDER){
  const w=WEAPON_DEFS[id];
  for(const v of w.variants??[]){
   const baseP=avg(id,w.maxRank,v.id,undefined,false),baseB=avg(id,w.maxRank,v.id,undefined,true);
   for(const u of v.ultimateIds){
    const ultP=avg(id,w.maxRank,v.id,u,false),ultB=avg(id,w.maxRank,v.id,u,true);
    if(ultP<baseP)regs.push(`${v.id} -> ${u} pack ${ultP} < base ${baseP}`);
    if(ultB<baseB)regs.push(`${v.id} -> ${u} boss ${ultB} < base ${baseB}`);
   }
  }
 }
 assert.deepEqual(regs,[],'All 78 ultimates must strictly meet or beat max-rank branch DPS');
 console.error('Strict 3-seed audit OK: 0 regressions across',seen.size,'ultimates');
}

