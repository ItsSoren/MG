import { WEAPON_ORDER, WEAPON_DEFS } from './catalog';
import type { Enemy, WeaponId, UltimateVariantId, StandardEnemyKind } from './types';

export const dodgeDuration = (rank:number) => rank > 0 ? Number((0.5 + (rank-1)*0.15).toFixed(2)) : 0;
export type FireSample = {
  seq:number; weaponId:WeaponId; rank:number; tier:0|1|2;
  angle:number; targetDist:number; radius:number; variant?:UltimateVariantId;
};
export type EnemySample = {syncId:number;kind:StandardEnemyKind;x:number;z:number};
const kinds: StandardEnemyKind[] = [
  'tetra_dart', 'octa_drone', 'cube_heavy', 'prism_turret',
  'orb_caster', 'spike_star', 'dodeca_guard', 'obelisk_colossus',
  'torus_weaver', 'chrono_sentinel',
  'cube_scout', 'cube_artillery', 'tetra_archer', 'torus_disc',
  'torus_sentinel', 'octa_prism', 'pylon_spark', 'pylon_warden',
];
function digits(v:number,n:number) {
  return String(Math.min(10**n-1,Math.max(0,Math.round(v)||0))).padStart(n,'0');
}
export function newer(value:number,prev:number,mod:number) {
  const d=(value-prev+mod)%mod;
  return d>0 && d<mod/2;
}
// Append-only. Keep the 169 legacy digits readable by old clients.
export const PLAYER_DIGITS=169+3+7+4*19;
export function encodeExtension(shift=0,boss=0,events:FireSample[]=[]){
  let out=digits(shift*100,3)+digits(boss,7);
  for(const e of events.slice(-4)){
    const ult=WEAPON_DEFS[e.weaponId].ultimates.findIndex(u=>u.id===e.variant)+1;
    out+=digits(e.seq,3)+digits(WEAPON_ORDER.indexOf(e.weaponId),2)+digits(e.rank,2)+
      digits(e.tier,1)+digits(((e.angle*180/Math.PI)%360+360)%360,3)+digits(e.targetDist*10,3)+
      digits(e.radius*10,3)+digits(ult,2);
  }
  return out.padEnd(PLAYER_DIGITS-169,'0');
}
export function decodeExtension(s:string){
  const events:FireSample[]=[];
  if(s.length<PLAYER_DIGITS)return {};
  for(let i=179;i+19<=PLAYER_DIGITS;i+=19){
    const read=(a:number,b:number)=>Number(s.slice(i+a,i+b));
    const weaponId=WEAPON_ORDER[read(3,5)], rank=read(5,7);
    if(!weaponId||rank<1)continue;
    events.push({seq:read(0,3),weaponId,rank:Math.min(rank,WEAPON_DEFS[weaponId].maxRank),
      tier:Math.min(2,read(7,8)) as 0|1|2,angle:read(8,11)*Math.PI/180,
      targetDist:read(11,14)/10,radius:read(14,17)/10,
      variant:WEAPON_DEFS[weaponId].ultimates[read(17,19)-1]?.id});
  }
  return {shiftSeconds:Math.min(5,Number(s.slice(169,172))/100),events,
    bossDmgTargetSyncId:Number(s.slice(172,179))};
}
// Host packet: 90 legacy digits (or 123 when 3 simultaneous bosses) plus 19-digit enemy corrections.
export function encodeEnemies(samples:EnemySample[]=[], maxCount = 8){
  let out='';
  for(const e of samples.slice(0,maxCount))out+=digits(e.syncId,7)+digits(Math.max(0,kinds.indexOf(e.kind)),2)+
    digits((e.x+1000)*20,5)+digits((e.z+1000)*20,5);
  return out;
}
export function decodeEnemies(packet:string, startOffset = 90){
  const out:EnemySample[]=[];
  for(let i=startOffset;i+19<=Math.min(packet.length,256);i+=19){
    const syncId=Number(packet.slice(i,i+7)),kind=kinds[Number(packet.slice(i+7,i+9))];
    if(syncId&&kind)out.push({syncId,kind,x:Number(packet.slice(i+9,i+14))/20-1000,
      z:Number(packet.slice(i+14,i+19))/20-1000});
  }
  return out;
}
export class EnemyCorrections {
  private cursor=0;
  private pending=new Map<number,EnemySample>();
  sample(enemies:Enemy[], maxCount = 9) {
    const out:EnemySample[]=[];
    const cap = Math.max(1, maxCount);
    for(let i=0;i<enemies.length && out.length<cap;i++){
      const e=enemies[this.cursor++%enemies.length];
      if(!e.isBoss && e.hp>0 && e.syncId)out.push({syncId:e.syncId,kind:e.kind as StandardEnemyKind,x:e.x,z:e.z});
    }
    return out;
  }
  accept(samples:EnemySample[]){
    for(const s of samples)this.pending.set(s.syncId,s);
  }
  apply(enemies:Enemy[]){
    if(!this.pending.size)return;
    for(const e of enemies){
      const s=e.syncId && this.pending.get(e.syncId);
      if(!s||s.kind!==e.kind||e.hp<=0)continue;
      e.netDx=s.x-e.x; e.netDz=s.z-e.z;
    }
    this.pending.clear();
  }
}
