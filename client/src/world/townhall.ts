/* The town hall building and the sand-path mesh (phase 2 split from main.ts, code moved verbatim). */
import { inFront } from '../core/plot';
import * as THREE from 'three';
import { detailed, nightMat, LAMPLIGHT } from '../render/night';
import { game } from '../core/state';
import { tm, mesh, addOutline } from '../render/materials';
import { feltify } from '../render/felt';
import { roleOf, myId } from '../town/roles';

/* ---------- town hall + sand paths (hamilton, 2026-12-06) ----------
   The mayor's first build is the town hall (8 x 4 cells), handed over by Thomas before the house. Meetings happen out front.
   Islanders use it for Building Permits: a sand path permit lays 1 m tiles on the grid, free and without asking; it never runs out.
   Saved by the island's room server (its own storage), so everyone sees the same town. */
game.pathMesh=null;
game.pathSet=new Set();
game.townhall=null;
game.civic={th:null,thReady:false};
export const PATH_MAX=3000,isIslander=()=>['mayor','co_mayor','islander'].includes(roleOf(myId()));
/** On its steps, close enough to go in. */
export const atHallDoor=(p: {x: number;z: number})=>{const d=game.townhall&&inFront(game.townhall,2.7);return!!d&&Math.hypot(d.x-p.x,d.z-p.z)<2.8};
export function townhallMesh(ghost?: boolean){const g=new THREE.Group(),M=(c: string)=>{const m=tm(c);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};
 const W=7.2,D=3.0,H=3.4,cream='#fff1d0';
 const base=mesh(new THREE.BoxGeometry(7.7,.3,3.7),M('#e6d3ad'));base.position.set(0,.15,0);g.add(base);
 const wall=mesh(new THREE.BoxGeometry(W,H,D),ghost?M(cream):detailed(cream,'planks',3,2.5));wall.position.set(0,.3+H/2,-.2);g.add(wall);
 const rs=new THREE.Shape();rs.moveTo(-1.95,0);rs.lineTo(1.95,0);rs.lineTo(0,1.3);rs.closePath();const rg=new THREE.ExtrudeGeometry(rs,{depth:W+.5,bevelEnabled:false});rg.translate(0,0,-(W+.5)/2);rg.rotateY(Math.PI/2);/* a proper gable: ridge on top, running the length of the hall */
 const roof=mesh(rg,ghost?M('#5b8def'):detailed('#5b8def','tiles',.62,.62));roof.position.set(0,.3+H,-.2);g.add(roof);
 const ent=mesh(new THREE.BoxGeometry(5.6,.35,.9),M(cream));ent.position.set(0,.3+H-.05,1.55);g.add(ent);/* the beam over the porch */
 const pb=.3+H+.125,sh=new THREE.Shape();sh.moveTo(-2.95,0);sh.lineTo(2.95,0);sh.lineTo(0,1.15);sh.closePath();/* the pediment: a flat triangle sitting ON the porch beam (it used to poke down through it) */
 const ped=mesh(new THREE.ExtrudeGeometry(sh,{depth:.55,bevelEnabled:false}),M('#5b8def'));ped.position.set(0,pb,1.27);g.add(ped);
 const clock=mesh(new THREE.CylinderGeometry(.3,.3,.06,20),M('#ffffff'));clock.rotation.x=Math.PI/2;clock.position.set(0,pb+.42,1.85);g.add(clock);
 for(const[r,l]of[[0,.22],[1.9,.16]]){const hnd=mesh(new THREE.BoxGeometry(.045,l,.03),M('#3a2342'),false);hnd.position.set(Math.sin(r)*l/2,pb+.42+Math.cos(r)*l/2,1.9);hnd.rotation.z=-r;g.add(hnd)}
 for(const x of[-2.5,-.95,.95,2.5]){const c=mesh(new THREE.CylinderGeometry(.2,.24,H-.3,12),M('#ffffff'));c.position.set(x,.3+(H-.3)/2,1.6);g.add(c)}
 for(const e of[-1,1]){const door=mesh(new THREE.BoxGeometry(.75,2.3,.08),M('#8b5a3c')),split=mesh(new THREE.BoxGeometry(.025,2.3,.1),M('#5e3a24'),false);door.position.set(e*.375,.3+1.15,1.32);split.position.set(e*.0125,.3+1.15,1.37);door.name=split.name=e<0?'leafL':'leafR';g.add(door,split)}
 for(const x of[-2.6,-1.6,1.6,2.6]){const w=mesh(new THREE.BoxGeometry(.6,1.1,.06),ghost?M('#7fd3e6'):nightMat('#7fd3e6',LAMPLIGHT));w.position.set(x,.3+1.9,1.31);g.add(w)}
 for(const[i,z]of[[0,2.05],[1,2.4]]){const st=mesh(new THREE.BoxGeometry(2.4-i*.4,.15,.4),M('#d9b779'));st.position.set(0,.3-.15*(i+1)+.075,z);g.add(st)}
 const pole=mesh(new THREE.CylinderGeometry(.04,.04,1.6,8),M('#8b5a3c'));pole.position.set(2.9,.3+H+1.3,-.2);g.add(pole);
 const flag=mesh(new THREE.BoxGeometry(.7,.42,.04),M('#ff7a6b'));flag.position.set(3.27,.3+H+1.85,-.2);g.add(flag);
 if(!ghost){feltify(g);addOutline(g)}return g}
