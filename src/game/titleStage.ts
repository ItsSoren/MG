import * as T from 'three';

// A floor-mounted dial around the actual player model. No second canvas or scene.
export function createTitleStage(){
  const root = new T.Group();
  const ink = new T.MeshBasicMaterial({color:0x17181c});
  const paper = new T.MeshBasicMaterial({color:0xf6f5ef});
  const accent = new T.MeshBasicMaterial({color:0x246bff});
  const pointer = new T.Group();
  const box = new T.BoxGeometry(1,1,1);
  const geos:T.BufferGeometry[]=[box];
  function ring(a:number,b:number,y:number,mat:T.Material,span=Math.PI*2){
    const geom=new T.RingGeometry(a,b,100,1,0,span);
    geos.push(geom);
    const mesh=new T.Mesh(geom,mat);
    mesh.rotation.x=-Math.PI/2;mesh.position.y=y;root.add(mesh);return mesh;
  }
  ring(4.41,4.52,.04,ink);
  ring(4.08,4.40,.045,paper);
  ring(4.02,4.09,.05,ink);
  ring(3.2,3.24,.05,ink);
  const arc=ring(4.08,4.41,.066,accent,Math.PI*.56);
  const ticks=new T.InstancedMesh(box,ink,60);
  const stamp=new T.Object3D();
  for(let i=0;i<60;i++){
    const angle=i*Math.PI/30;
    stamp.rotation.y=angle;
    stamp.position.set(3.82*Math.sin(angle),.065,3.82*Math.cos(angle));
    stamp.scale.set(i%5?.033:.08,.024,i%5?.12:.34);
    stamp.updateMatrix();ticks.setMatrixAt(i,stamp.matrix);
  }
  root.add(ticks,pointer);
  const diamond=new T.OctahedronGeometry(.5),disc=new T.CylinderGeometry(.5,.5,.18,12);
  geos.push(diamond,disc);
  const shots=Array.from({length:3},()=> {
    const m=new T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>(box,accent);pointer.add(m);return m;
  });
  const slow=typeof matchMedia!=='undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.visible=false;
  return {root,update(time:number,weapon:string,colour:string,scale:number){
    const t=slow?1.38:time;
    root.visible=true;root.scale.setScalar(scale);
    accent.color.set(colour==='#18181B'?'#215ef5':colour);
    arc.rotation.z=t*.37;pointer.rotation.y=-.12;
    const orbit=weapon==='orbit'||weapon==='familiar'||weapon==='disc';
    const phase=(t*.46)%1;
    shots.forEach((m,i)=>{
      m.visible=orbit||weapon==='cube_volley'||i===1;
      if(!m.visible)return;
      const a=orbit?t*1.25+i*2*Math.PI/3:Math.PI*.25+(i-1)*.34;
      const radius=orbit?3.24:2.1+phase*2.7;
      m.position.set(Math.sin(a)*radius,1.08+Math.sin(t*2+i)*.15,Math.cos(a)*radius);
      m.geometry=weapon==='disc'?disc:weapon==='lance'||weapon==='familiar'?diamond:box;
      m.rotation.set(0,a,orbit?t*1.4:0);
      m.scale.setScalar(orbit?.55:.36);
      if(weapon==='laser')m.scale.set(.08,.08,2.4);
      if(weapon==='lance')m.scale.set(.34,.34,1.45);
      if(!orbit)m.scale.multiplyScalar(Math.min(1,phase*9,(1-phase)*9));
      m.material=i===1?accent:ink;
    });
  },dispose(){ticks.dispose();geos.forEach(g=>g.dispose());ink.dispose();accent.dispose();paper.dispose();}};
}
