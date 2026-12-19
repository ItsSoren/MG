import assert from 'node:assert/strict';
import {dodgeDuration,EnemyCorrections,newer} from '../src/game/coopProtocol.ts';
import {CoopTurboWarpSession,encodeCoopPlayerPacket,decodeCoopPlayerPacket,encodeCoopHostPacket,decodeCoopHostPacket} from '../src/game/turbowarpCloud.ts';
import {SpatialHashGrid} from '../src/game/spatialGrid.ts';
import {MonolithEngine} from '../src/game/monolithEngine.ts';
import {buildRunConfig,createRng,WEAPON_ORDER,PASSIVE_ORDER} from '../src/game/catalog.ts';
import {gameAudio} from '../src/game/sound.ts';
import {encodeRtcSignalDigits,decodeRtcSignalDigits,encodeBinaryPlayerState,decodeBinaryPlayerState,encodeBinaryHostSync,decodeBinaryHostSync} from '../src/game/coopRtcBridge.ts';
import {AutoQualityController,evaluateGpuBenchmark} from '../src/game/graphicsQuality.ts';
for(const k of Object.getOwnPropertyNames(Object.getPrototypeOf(gameAudio)))if(k.startsWith('play'))gameAudio[k]=()=>{};
assert.deepEqual([1,2,3,4,5,6].map(dodgeDuration),[1,1.3,1.6,1.9,2.2,2.5]);
assert.ok(newer(0,999,1000)&&!newer(999,0,1000));
const c=new EnemyCorrections();
const enemies=Array.from({length:12},(_,i)=>({kind:'tetra_dart',syncId:800000+i,x:i,z:0,hp:3}));
const host=encodeCoopHostPacket({runState:'in_game',arenaId:'base',seed:42,elapsedSec:1,enemies:c.sample(enemies,8)});
assert.equal(host.length,242);
const snapshots=decodeCoopHostPacket(host).enemies;
assert.equal(snapshots.length,8);
assert.equal(c.sample(enemies,8)[0].syncId,800008);
c.accept(snapshots);enemies[1].x=4;c.apply(enemies);assert.equal(enemies[1].netDx,-3);
const receiver=new CoopTurboWarpSession({roomCode:'test',twChannelId:'local',localSlot:1,userTag:'local'});
const shots=[],dmg=[];
receiver.setCallbacks({onRemoteFire:e=>shots.push(e),onRemoteBossDamage:(id,n)=>dmg.push([id,n])});
const events=['prism_array','hyperfold','guillotine','vortex'].map((weaponId,i)=>({weaponId,seq:i+1,angle:0,targetDist:5,rank:1,tier:0,radius:2}));
for(const seq of [0,4,4,3,5]){
 const p=encodeCoopPlayerPacket({slot:2,pseudo:'Alice',x:0,z:0,vx:0,vz:0,heading:0,level:1,hpPct:99,status:'alive',ghostRemainSec:0,
 tesseractColorId:'cobalt_steel',energyColorId:'cyan_flux',lastWeaponId:'vortex',lastWeaponRank:1,lastWeaponTier:0,fireSeq:seq,fireAngle:0,
 fireTargetDist:5,killSeq:0,killX:0,killZ:0,killTier:1,events:seq?events:[],shiftSeconds:1.25,bossDmgSeq:seq,bossDmgTargetSyncId:800001,bossDmgDelta:seq===4?120:seq===5?50:0});
 assert.equal(p.length,255);
 assert.equal(decodeCoopPlayerPacket(p.slice(0,169),2,1,1).fireSeq,seq);
 receiver.ingestRoomVar('☁ P2',String(1000000+seq)+p.slice(7));
}
assert.deepEqual(dmg,[[800001,120],[800001,50]]);
assert.equal(shots.length,4);
const e=new MonolithEngine(buildRunConfig('QUARTZ','lance','chaos',undefined,{arenaId:'base'}));
for(const shot of shots)e.spawnRemoteWeaponVisual(shot);
assert.ok(e.zones.every(z=>z.isVisualOnly&&z.damagePerTick===0));
assert.ok(e.focus.shots.every(p=>p.visual));
e.coopRemotesScratch=receiver.getRemotePlayers();
e.coopSession=receiver;e.step(1/60);
assert.equal(e.networkSpeed,1);assert.equal(e.shiftSeconds,0);
e.coopRemotesScratch[0].lastPacketAtMs-=3000;e.step(1/60);assert.equal(e.networkSpeed,1);
const grid=new SpatialHashGrid(),rng=createRng('grid');
const list=Array.from({length:500},(_,id)=>({id,x:rng()*100-50,z:rng()*100-50,hp:1}));
list.forEach(t=>grid.insert(t));
for(let i=0;i<500;i++){
 const x=rng()*90-45,z=rng()*90-45,r=1+rng()*30;
 let best=null,min=r*r;
 for(const t of list){const d=(x-t.x)**2+(z-t.z)**2;if(d<min){best=t;min=d}}
 assert.equal(grid.queryNearest(x,z,r),best);
}
const sigDigits=encodeRtcSignalDigits({f:1,t:2,k:'o',i:7,s:'v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\na=ice-ufrag:test'});
assert.match(sigDigits,/^[0-9]+$/);
const sigOut=decodeRtcSignalDigits(sigDigits);
assert.equal(sigOut.f,1);assert.equal(sigOut.t,2);assert.equal(sigOut.k,'o');assert.ok(sigOut.s.includes('ice-ufrag:test'));
const binPlayer=encodeBinaryPlayerState({slot:3,pseudo:'Nova',x:12.5,z:-4.25,vx:3.5,vz:-1.5,heading:1.2,level:9,hpPct:84,status:'alive',ghostRemainSec:0,tesseractColorId:'obsidian',energyColorId:'cyan_flux',lastWeaponId:'kaleideod',lastWeaponRank:4,lastWeaponTier:1,fireSeq:17,fireAngle:0.5,fireTargetDist:9.5,inLobby:false,lobbyReady:false,killSeq:2,killX:5,killZ:-2,killTier:2,packetStamp:4444,shiftSeconds:1.5,events:[events[0]],bossDmgSeq:3,bossDmgDelta:90,bossDmgTargetSyncId:800001},true);
const decPlayer=decodeBinaryPlayerState(binPlayer,1000);
assert.equal(decPlayer.slot,3);assert.equal(decPlayer.pseudo,'Nova');assert.ok(Math.abs(decPlayer.x-12.5)<0.01);assert.equal(decPlayer.shiftSeconds,1.5);assert.equal(decPlayer.events.length,1);assert.equal(decPlayer.bossDmgTotal,90);
const manyEnemies=Array.from({length:24},(_,i)=>({syncId:900000+i,kind:'octa_drone',x:i*1.5,z:-i}));
const binHost=encodeBinaryHostSync({runState:'in_game',seed:99,arenaId:'fog_desert',elapsedSec:42.5,tsModMs:5555,enemies:manyEnemies,bosses:[{syncId:1234,kind:'boss_architect',x:4,z:-8,hpPermille:620,phase:2,attackKind:1,attackSeq:4,invuln:true,dirRad:0.75}]});
const decHost=decodeBinaryHostSync(binHost);
assert.equal(decHost.arenaId,'fog_desert');assert.equal(decHost.enemies.length,24);assert.equal(decHost.bosses.length,1);assert.equal(decHost.bosses[0].hpPermille,620);
assert.equal(evaluateGpuBenchmark({avgFrameMs:6.5,p90FrameMs:9,isSoftwareGl:false,isMobile:false}),'high');
assert.equal(evaluateGpuBenchmark({avgFrameMs:13.5,p90FrameMs:18,isSoftwareGl:false,isMobile:false}),'medium');
assert.equal(evaluateGpuBenchmark({avgFrameMs:22,p90FrameMs:28,isSoftwareGl:false,isMobile:false}),'low');
assert.equal(evaluateGpuBenchmark({avgFrameMs:36,p90FrameMs:48,isSoftwareGl:false,isMobile:false}),'ultra_low');
const aqc=new AutoQualityController();aqc.reset('high','high');
let scale=1.0,preset='high',downSeen=false;
for(let s=0;s<90;s++){
  const res=aqc.feedFrame(42,preset,scale);
  if(res.nextDynamicScale!==null)scale=res.nextDynamicScale;
  if(res.nextPreset){preset=res.nextPreset;downSeen=true;break;}
}
assert.ok(scale<1.0);
for(let s=0;s<600&&!downSeen;s++){
  const res=aqc.feedFrame(42,preset,scale);
  if(res.nextDynamicScale!==null)scale=res.nextDynamicScale;
  if(res.nextPreset){preset=res.nextPreset;downSeen=true;}
}
assert.ok(downSeen&&preset==='medium');

// Verify coop remote weapon visuals deal zero local damage/slow and never lock local cooldowns,
// plus full WEAPON_ORDER / PASSIVE_ORDER compatibility in coop mode.
{
  const coopCfg = buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, {
    arenaId: 'base',
    coop: {
      roomCode: 'compat-test',
      twChannelId: 'local',
      slot: 1,
      pseudo: 'Host',
      isHost: true,
      seed: 12345,
      initialPlayerCount: 2,
    },
  });
  const ce = new MonolithEngine(coopCfg);
  const remotePlayer = receiver.getRemotePlayers()[0];
  remotePlayer.renderX = 0;
  remotePlayer.renderZ = 0;
  ce.enemies.push({
    id: 999901,
    syncId: 999901,
    kind: 'cube_heavy',
    x: 4,
    z: 0,
    vx: 0,
    vz: 0,
    radius: 0.9,
    hp: 500,
    maxHp: 500,
    speed: 3,
    xpValue: 5,
    flashTimer: 0,
  });
  for (const wId of ['solar_beam', 'kaleideod', 'barrier_3d', 'cube_volley', 'whip']) {
    ce.spawnRemoteWeaponVisual({
      player: remotePlayer,
      weaponId: wId,
      rank: 3,
      tier: 1,
      angle: 0,
      targetDist: 4,
      radius: 2,
    });
  }
  assert.ok(ce.solarBeam.beams.every((b) => b.isVisualOnly));
  assert.ok(ce.kaleideod.shards.every((s) => s.isVisualOnly));
  assert.ok(ce.barrier3d.walls.every((w) => w.isVisualOnly));
  ce.weaponCooldowns.lance = 999;
  for (let t = 0; t < 180; t++) ce.step(1 / 60);
  const testEnemy = ce.enemies.find((en) => en.id === 999901);
  assert.ok(testEnemy);
  assert.equal(testEnemy.hp, testEnemy.maxHp);
  assert.equal(testEnemy.slowRecoverTimer ?? 0, 0);
  // Grant all passives in coop and confirm ghost cannot vampirism-heal
  for (const pid of PASSIVE_ORDER) ce.debugGrantPassive(pid);
  ce.hp = 0;
  ce.coopStatus = 'ghost';
  ce.coopGhostTimer = 10;
  ce.passiveRanks.passive_vampirism = 5;
  for (let k = 0; k < 25; k++) ce.applyRemoteEnemyKills(999901, 0);
  assert.equal(ce.hp, 0);
  // Every weapon ID roundtrips through binary coop packet
  for (const wId of WEAPON_ORDER) {
    const pkt = encodeBinaryPlayerState({
      slot: 2, pseudo: 'P2', x: 1, z: 2, vx: 0, vz: 0, heading: 0, level: 5, hpPct: 90,
      status: 'alive', ghostRemainSec: 0, tesseractColorId: 'obsidian', energyColorId: 'cyan_flux',
      lastWeaponId: wId, lastWeaponRank: 3, lastWeaponTier: 1, fireSeq: 7, fireAngle: 0.25,
      fireTargetDist: 6, inLobby: false, lobbyReady: false, killSeq: 0, killX: 0, killZ: 0, killTier: 1, packetStamp: 1,
    }, false);
    assert.equal(decodeBinaryPlayerState(pkt, 1000).lastWeaponId, wId);
  }
}

// Verify 3 simultaneous bosses + exact modifier roundtrip (binary & TurboWarp relay),
// Guest authoritative boss sync + pruning, full skin metadata, and remote Prism/Pylon simulation.
{
  const threeBosses = [
    { syncId: 1001, kind: 'boss_architect', x: 5, z: -6, hpPermille: 820, phase: 2, attackKind: 1, attackSeq: 2, invuln: false, dirRad: 0.4, modifier: 'glitch' },
    { syncId: 1002, kind: 'boss_seraph', x: -9, z: 4, hpPermille: 540, phase: 1, attackKind: 3, attackSeq: 5, invuln: true, dirRad: -1.1, modifier: 'aegis' },
    { syncId: 1003, kind: 'boss_leviathan', x: 14, z: 11, hpPermille: 310, phase: 3, attackKind: 2, attackSeq: 7, invuln: false, dirRad: 2.0, modifier: 'volatile' },
  ];
  const bin3 = encodeBinaryHostSync({ runState: 'in_game', seed: 77, arenaId: 'base', elapsedSec: 120, tsModMs: 1234, bosses: threeBosses, enemies: [] });
  const decBin3 = decodeBinaryHostSync(bin3);
  assert.equal(decBin3.bosses.length, 3);
  assert.deepEqual(decBin3.bosses.map((b) => [b.kind, b.modifier]), [
    ['boss_architect', 'glitch'],
    ['boss_seraph', 'aegis'],
    ['boss_leviathan', 'volatile'],
  ]);
  const relay3 = encodeCoopHostPacket({ runState: 'in_game', seed: 77, arenaId: 'base', elapsedSec: 120, bosses: threeBosses, enemies: [] });
  const decRelay3 = decodeCoopHostPacket(relay3);
  assert.equal(decRelay3.bosses.length, 3);
  assert.deepEqual(decRelay3.bosses.map((b) => [b.kind, b.modifier]), [
    ['boss_architect', 'glitch'],
    ['boss_seraph', 'aegis'],
    ['boss_leviathan', 'volatile'],
  ]);

  // Guest reconciles exact 3 bosses + modifiers and prunes any phantom boss absent for 2 consecutive host ticks
  const guest = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, {
    arenaId: 'base',
    coop: { roomCode: 'boss-sync', twChannelId: 'local', slot: 2, pseudo: 'Guest', isHost: false, seed: 77, initialPlayerCount: 2 },
  }));
  guest.reconcileHostSignalAsGuest({ runState: 'in_game', seed: 77, arenaId: 'base', elapsedSec: 120, bosses: threeBosses });
  const syncedBosses = guest.enemies.filter((en) => en.isBoss && !en.isDecoy);
  assert.equal(syncedBosses.length, 3);
  assert.deepEqual(syncedBosses.map((b) => [b.kind, b.modifier]), [
    ['boss_architect', 'glitch'],
    ['boss_seraph', 'aegis'],
    ['boss_leviathan', 'volatile'],
  ]);
  // Drop boss #3 from Host list: survives 1 missed tick, pruned on 2nd consecutive missed tick
  guest.reconcileHostSignalAsGuest({ runState: 'in_game', seed: 77, arenaId: 'base', elapsedSec: 121, bosses: threeBosses.slice(0, 2) });
  assert.equal(guest.enemies.filter((en) => en.isBoss && !en.isDecoy).length, 3);
  guest.reconcileHostSignalAsGuest({ runState: 'in_game', seed: 77, arenaId: 'base', elapsedSec: 122, bosses: threeBosses.slice(0, 2) });
  assert.equal(guest.enemies.filter((en) => en.isBoss && !en.isDecoy).length, 2);

  // Full remote skin metadata roundtrip (material + enchant enabled + enchant color)
  const skinBin = encodeBinaryPlayerState({
    slot: 2, pseudo: 'Glint', x: 0, z: 0, vx: 0, vz: 0, heading: 0, level: 10, hpPct: 100,
    status: 'alive', ghostRemainSec: 0, tesseractColorId: 'obsidian', energyColorId: 'prism_classic',
    tesseractMaterialId: 'holographic_glass', enchantEnabled: true, enchantColorId: 'prism_rainbow',
    lastWeaponId: 'lance', lastWeaponRank: 3, lastWeaponTier: 1, fireSeq: 1, fireAngle: 0, fireTargetDist: 8,
    inLobby: true, lobbyReady: true, killSeq: 0, killX: 0, killZ: 0, killTier: 1, packetStamp: 12,
  }, true);
  const decSkin = decodeBinaryPlayerState(skinBin, 1000);
  assert.equal(decSkin.tesseractMaterialId, 'holographic_glass');
  assert.equal(decSkin.enchantEnabled, true);
  assert.equal(decSkin.enchantColorId, 'prism_rainbow');

  // Remote prism_node runs full 5-phase descent -> charge -> Bifröst with ZERO damage to local enemies
  const sim = new MonolithEngine(buildRunConfig('QUARTZ', 'lance', 'chaos', undefined, { arenaId: 'base' }));
  const dummy = { id: 77701, kind: 'cube_heavy', x: 5, z: 0, vx: 0, vz: 0, radius: 0.9, hp: 1000, maxHp: 1000, speed: 0, xpValue: 5, flashTimer: 0 };
  sim.enemies = [dummy];
  sim.grid.insert(dummy);
  sim.spawnRemoteWeaponVisual({
    player: { ...receiver.getRemotePlayers()[0], renderX: 0, renderZ: 0 },
    weaponId: 'prism_array', rank: 4, tier: 1, angle: 0, targetDist: 5, radius: 1.5,
  });
  const remotePrism = sim.zones.find((z) => z.kind === 'prism_node' && z.isVisualOnly);
  assert.ok(remotePrism);
  for (let s = 0; s < 220; s++) sim.updateZones(1 / 60);
  assert.equal(remotePrism.bifrostTriggered, true, 'Remote Prism must animate through Bifröst trigger');
  assert.equal(dummy.hp, 1000, 'Remote Prism must inflict zero local damage');

  // Verify all new faction enemies and bosses roundtrip cleanly across relay & binary host packets
  const factionSamples = [
    { syncId: 910001, kind: 'cube_artillery', x: 5, z: -3 },
    { syncId: 910002, kind: 'tetra_archer', x: -7, z: 4 },
    { syncId: 910003, kind: 'torus_sentinel', x: 9, z: 8 },
    { syncId: 910004, kind: 'octa_prism', x: -11, z: -6 },
    { syncId: 910005, kind: 'pylon_warden', x: 3, z: 12 },
  ];
  const factionBosses = [
    { syncId: 920001, kind: 'boss_architect', x: 10, z: 0, hpPermille: 900, phase: 1, attackKind: 0, attackSeq: 1, invuln: false, dirRad: 0 },
    { syncId: 920002, kind: 'boss_null_hydra', x: -10, z: 0, hpPermille: 750, phase: 2, attackKind: 2, attackSeq: 3, invuln: false, dirRad: 1.5 },
    { syncId: 920003, kind: 'boss_architrave', x: 0, z: 10, hpPermille: 500, phase: 3, attackKind: 4, attackSeq: 5, invuln: true, dirRad: -1.2 },
  ];
  const fBin = encodeBinaryHostSync({ runState: 'in_game', seed: 123, arenaId: 'columns_zone', elapsedSec: 80, tsModMs: 500, enemies: factionSamples, bosses: factionBosses });
  const fDec = decodeBinaryHostSync(fBin);
  assert.deepEqual(fDec.enemies.map((e) => e.kind), factionSamples.map((e) => e.kind));
  assert.deepEqual(fDec.bosses.map((b) => b.kind), factionBosses.map((b) => b.kind));
}

console.log('Coop clocks, casts, deduplication, damage, corrections, WebRTC binary codecs, 3-boss+modifier sync, faction roster roundtrip, AutoQualityController, weapon/passive coop compat OK');

