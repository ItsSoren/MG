import * as v from '../src/game/v4Meta.ts';
import assert from 'node:assert/strict';
let s=v.createDefaultV4MetaStore(),c=v.getPrismConverterStatus(s),costs=[];
assert.equal(v.convertPolygonsToShards(s,262).ok,false);
for(let i=0;i<c.limit;i++){
 let t=v.getPrismConverterStatus(s);costs.push(t.nextPolygonCost);
 assert.equal(v.convertPolygonsToShards(s,t.nextPolygonCost-1).ok,false);
 let r=v.convertPolygonsToShards(s,t.nextPolygonCost);assert(r.ok);
 s=v.sanitizeV4MetaStore(JSON.parse(JSON.stringify(r.nextStore)));
 assert.equal(s.prismShards,(i+1)*4);assert.equal(v.getPrismConverterStatus(s).usedToday,i+1)
}
assert(!v.convertPolygonsToShards(s,100000).ok);assert.equal(v.getPrismConverterStatus(s,'next').remaining,5);
let core=v.synthesizeRandomCore(s,0,()=>.42);assert(core.ok);assert.equal(core.nextStore.prismShards,2);assert.equal(core.nextStore.cores.length,1);assert(!v.synthesizeRandomCore(core.nextStore,0).ok);
console.log('OK',costs,core.nextStore.cores.length,core.nextStore.prismShards)


const fresh=v.createDefaultV4MetaStore();
const day=fresh.contracts.cycleKey;
const task={...fresh.contracts.active[0], metric:'arena_kills',arenaId:'hourglass_sanctum',progress:1, target:240,claimed:false};
fresh.contracts.active=[task];
const fixed=v.playableContracts(fresh,0,day);
assert.equal(fixed.contracts.active[0].arenaId,'base');
assert.equal(fixed.contracts.active[0].progress,1);
assert.equal(v.playableContracts(fresh,5,day).contracts.active[0].arenaId,'hourglass_sanctum');
assert.equal(v.playableContracts(fresh,0,'2030-01-01').contracts.cycleKey,'2030-01-01');
console.log('Contracts OK');
