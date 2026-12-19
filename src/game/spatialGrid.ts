import type { Enemy } from './types';

export class SpatialHashGrid {
  private cellSize: number;
  private buckets = new Map<number, Enemy[]>();
  private pool: Enemy[][] = [];


  constructor(cellSize = 4) {
    this.cellSize = cellSize;
  }

  clear(): void {
    for (const arr of this.buckets.values()) {
      arr.length = 0;
      this.pool.push(arr);
    }
    this.buckets.clear();
  }

  private hashCell(cx: number, cz: number): number {
    return ((cx + 4096) << 13) ^ (cz + 4096);
  }

  insert(enemy: Enemy): void {
    const cx = Math.floor(enemy.x / this.cellSize);
    const cz = Math.floor(enemy.z / this.cellSize);
    const key = this.hashCell(cx, cz);
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = this.pool.pop() ?? [];
      this.buckets.set(key, bucket);
    }
    bucket.push(enemy);
  }

  queryRadius(x: number, z: number, radius: number, out: Enemy[] = []): Enemy[] {
    out.length = 0;
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCz = Math.floor((z - radius) / this.cellSize);
    const maxCz = Math.floor((z + radius) / this.cellSize);
    const rSq = radius * radius;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.buckets.get(this.hashCell(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          const dx = e.x - x;
          const dz = e.z - z;
          if (dx * dx + dz * dz <= rSq) {
            out.push(e);
          }
        }
      }
    }
    return out;
  }

  queryNearest(
    x: number,
    z: number,
    maxRadius: number,
    exclude?: Set<number>,
    outBuf?: Enemy[]
  ): Enemy | null {
    if (outBuf) outBuf.length=0;
    let best:Enemy|null=null;
    let min=maxRadius*maxRadius;
    const size=this.cellSize;
    const x0=Math.floor((x-maxRadius)/size), x1=Math.floor((x+maxRadius)/size);
    const z0=Math.floor((z-maxRadius)/size), z1=Math.floor((z+maxRadius)/size);
    for(let cx=x0;cx<=x1;cx++){
      const dx=Math.max(0,cx*size-x,x-(cx+1)*size);
      if(dx*dx>=min)continue;
      for(let cz=z0;cz<=z1;cz++){
        const dz=Math.max(0,cz*size-z,z-(cz+1)*size);
        if(dx*dx+dz*dz>=min)continue;
        const bucket=this.buckets.get(this.hashCell(cx,cz));
        if(!bucket)continue;
        for(const e of bucket){
          if(e.hp<=0 || exclude?.has(e.id))continue;
          const d=(e.x-x)**2+(e.z-z)**2;
          if(d<min){best=e;min=d;}
        }
      }
    }
    return best;
  }
}
