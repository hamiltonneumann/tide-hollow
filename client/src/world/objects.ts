/* Outdoor objects (phase 2 split from main.ts, code moved verbatim): the arched bridge, round fountain and lamp posts, placing and picking them up. */
import { onPlot } from '../core/plot';
import * as THREE from 'three';
import { game } from '../core/state';
import { tm, mesh, addOutline } from '../render/materials';
import { bridgeDeck, DOCK_L, landY, groundY, isPond, isSwim, shapeF, SWIM_AT, SWIM_MAX } from './terrain';
import { SEA_Y } from '../area/state';
import { BOATS } from '../area/boatkinds';
import { boats } from '../area/boats';
import { PROPS, propMesh } from '../area/props';
import { myId, allHomes } from '../town/roles';
import { placeSound, tapSound } from '../audio/sound';
import { replanThomas } from './permits';
import { clamp, lerp, $ } from '../core/util';
import { makePlot } from '../render/plot';
import { faceCam, renderRot } from './houses';
import { fenceBarShow } from './fence';
import { mailbox } from './rooms';
import { scene } from '../render/scene';
import { store } from '../save/store';
import { ICON, INAME, WORLD_ICON } from '../ui/icons';
import { flagCloth } from './flag';
import { dummyMesh } from './dummy';
import { plotMesh } from './plot';
import { caveMesh } from './cavemesh';
import { CAVE } from '../core/cave';
import { PLOT_MAX } from '../core/farm';
import { statueLook } from '../core/rewards';
import { buildChar } from '../entities/character';
import { dropChar, slimChar } from '../entities/slim';
import { fixApp } from '../entities/appearance';
import { islandG } from './island';
import { walkable, nearDock } from './grid';
import { feltify } from '../render/felt';
import { toggleBag } from '../ui/inventory';
import { hostMinutes, WX } from './sky';
import { puff, toast } from '../entities/critters';

/* ---------- outdoor objects (hamilton 2026-12-08): arched bridge, round fountain, lamp posts ----------
   Islanders pick one from a construction permit's list, place and turn it like the dock, pick its colour on the confirm card; Dig up, on either permit, lifts it.
   Saved by the island server in civic.objs [{id,k,x,z,rot,c,by}]. Bridges are walkable (bridgeY feeds groundY), even over water. */
export const OBJ_MAX=60,OBJ_COL=['#d9443b','#ff9f43','#ffc93c','#7bd389','#2ec4b6','#5b8def','#9b6bd6','#ff8fc7','#fffaf0','#a8703f','#8d939e','#3a2342'];
export const OBJS: Record<string, any>={bridge:{name:'Arched bridge',sub:'Walk right over the water',c:'#d9443b',L:7,W:2,H:1.15},fountain:{name:'Round fountain',sub:'A splash for a square or a garden',c:'#e8dcc6',R:1.7},lamp:{name:'Lamp post',sub:'Lights up at dusk',c:'#3a2342'},flagpole:{name:'Flagpole',sub:'Flies the flag you painted, up high',c:'#fffaf0'},statue:{name:'Statue of you',sub:'You in gold, for reaching level 30. One each',c:'#e8b53c'},flag:{name:'Small flag',sub:'Your flag, for a path or a garden',c:'#a8703f'},fishdock:{name:'Fishing dock',sub:'Better fish than from the beach. The pirate ship leaves it alone',c:'#c98d5a',L:14,W:2.4,H:0},rowboat:{name:'Rowboat',sub:'Row out to the deep sea and fish. Room for 2',c:'#e8705b',boat:true},sailboat:{name:'Sailboat',sub:'Room for 3',c:'#4d9bff',boat:true},motorboat:{name:'Motorboat',sub:'The quick way out to the deep sea. Room for 4',c:'#2ec4b6',boat:true},dummy:{name:'Scarecrow dummy',sub:'Try your weapons and abilities on it. It\'s back 5 seconds after you beat it',c:'#5b8def'},plot:{name:'Garden bed',sub:'Plant seeds in it, water them, and pick what grows',c:'#b9804d'},campfire:{name:'Campfire',sub:'Cook your fish, fruit and harvest on it',c:'#a59b95'},cave:{name:'Dungeon cave',sub:'The way down to The Shifting Dungeon, with a chest for what you find. One for the island',c:'#94877f'}};
export const OBJ_IDS=Object.keys(OBJS),OBJ_OF=(k: string | undefined)=>typeof k==='string'&&k.startsWith('o_')&&OBJS[k.slice(2)]?k.slice(2):null;
game.objKey='';
game.objList=[];
game.bridges=[];
export const objCS=(o: any)=>({c:Math.cos(o.rot||0),s:Math.sin(o.rot||0)});
export function bridgeEnds(x: number,z: number,rot: number,k='bridge'){const c=Math.cos(rot),s=Math.sin(rot),L=OBJS[k].L/2;return[{x:x-L*c,z:z+L*s},{x:x+L*c,z:z-L*s}]}
export function objAt(x: number,z: number){for(const o of game.objList){const q=o.d,dx=x-q.x,dz=z-q.z;if(q.k==='bridge'){const{c,s}=objCS(q),u=dx*c-dz*s,v=dx*s+dz*c;if(Math.abs(u)<OBJS.bridge.L/2&&Math.abs(v)<1.2)return q}else if(q.k==='fishdock'){const{c,s}=objCS(q),u=dx*c-dz*s,v=dx*s+dz*c;if(Math.abs(u)<OBJS.fishdock.L/2&&Math.abs(v)<1.4)return q}else if(q.k==='cave'){const{c,s}=objCS(q);if(Math.abs(dx*c-dz*s)<CAVE.W/2&&Math.abs(dx*s+dz*c)<CAVE.D/2)return q}else if(OBJS[q.k]?.boat){if(Math.hypot(dx,dz)<1.6)return q}else if(Math.hypot(dx,dz)<(q.k==='fountain'?OBJS.fountain.R+.2:.75))return q}/* small things stand where four squares meet, .71 from the middle of each, and have to be found from any of them */return null}
export function objMats(c: any,ghost: boolean){const M=(col: any)=>{const m=tm(col);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};return M}
export function bridgeMesh(o: any,ghost: boolean){const g=new THREE.Group(),M=objMats(o.c,ghost),B=OBJS.bridge,b={L:B.L,W:B.W,H:B.H,y0:o.y0||0,y1:o.y1||0},wd=M('#c98d5a'),wd2=M('#a8703f'),col=M(o.c),dk=M('#'+new THREE.Color(o.c).multiplyScalar(.75).getHexString());
 const n=18,du=B.L/n;for(let i=0;i<n;i++){const u0=-B.L/2+i*du,u1=u0+du,y0=bridgeDeck(b,u0),y1=bridgeDeck(b,u1),len=Math.hypot(du,y1-y0);const pk=mesh(new THREE.BoxGeometry(len+.02,.1,B.W),i%2?wd:wd2);pk.position.set((u0+u1)/2,(y0+y1)/2-.05,0);pk.rotation.z=Math.atan2(y1-y0,du);g.add(pk)}
 for(const sd of[-1,1]){const v=sd*(B.W/2-.06),top=[],arc=[];for(let i=0;i<=12;i++){const u=-B.L/2+.15+i*(B.L-.3)/12,y=bridgeDeck(b,u);top.push(new THREE.Vector3(u,y+.72,v));arc.push(new THREE.Vector3(u,y-.22,sd*(B.W/2-.02)))}
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top),40,.055,7,false),col));g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc),40,.09,7,false),dk));
  for(let i=0;i<=7;i++){const u=-B.L/2+.15+i*(B.L-.3)/7,y=bridgeDeck(b,u),p=mesh(new THREE.CylinderGeometry(.06,.07,.76,8),col);p.position.set(u,y+.36,v);g.add(p);if(i===0||i===7){const k=mesh(new THREE.SphereGeometry(.1,10,8),col);k.position.set(u,y+.8,v);g.add(k)}}}
 if(!ghost){feltify(g);addOutline(g)}return g}
export function fountainMesh(o: any,ghost: boolean){const g=new THREE.Group(),M=objMats(o.c,ghost),R=OBJS.fountain.R,st=M(o.c),dk=M('#'+new THREE.Color(o.c).multiplyScalar(.82).getHexString());
 const rim=mesh(new THREE.TorusGeometry(R-.12,.16,10,36),st);rim.rotation.x=Math.PI/2;rim.position.y=.5;g.add(rim);
 const wall=mesh(new THREE.CylinderGeometry(R-.02,R+.04,.5,36,1,true),st);wall.material=(wall.material as THREE.Material).clone();(wall.material as THREE.Material).side=THREE.DoubleSide;wall.position.y=.25;g.add(wall);
 const bed=mesh(new THREE.CylinderGeometry(R-.1,R-.1,.1,36),dk);bed.position.y=.05;g.add(bed);
 const wm=new THREE.MeshToonMaterial({color:0x6fd0e6,transparent:true,opacity:ghost?.3:.82});const w=new THREE.Mesh(new THREE.CircleGeometry(R-.14,36),wm);w.rotation.x=-Math.PI/2;w.position.y=.38;g.add(w);
 const ped=mesh(new THREE.CylinderGeometry(.16,.24,1.1,14),st);ped.position.y=.6;g.add(ped);
 const bowl=mesh(new THREE.CylinderGeometry(.62,.28,.22,22),st);bowl.position.y=1.2;g.add(bowl);const bw=new THREE.Mesh(new THREE.CircleGeometry(.54,22),wm);bw.rotation.x=-Math.PI/2;bw.position.y=1.3;g.add(bw);
 const tip=mesh(new THREE.CylinderGeometry(.05,.09,.38,10),st);tip.position.y=1.48;g.add(tip);
 const jm=new THREE.MeshBasicMaterial({color:0xe8fbff,transparent:true,opacity:ghost?.2:.6,depthWrite:false}),jet=new THREE.Mesh(new THREE.ConeGeometry(.07,.55,10,1,true),jm);jet.position.y=1.9;jet.rotation.x=Math.PI;g.add(jet);
 const fall=new THREE.Mesh(new THREE.CylinderGeometry(.6,.5,.85,24,1,true),jm.clone());fall.material.opacity=ghost?.1:.32;fall.position.y=.83;g.add(fall);
 const rings=[0,1,2].map(i=>{const r=new THREE.Mesh(new THREE.RingGeometry(.5,.56,30),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false}));r.rotation.x=-Math.PI/2;r.position.y=.395;g.add(r);return r});
 g.userData.fx={jet,fall,rings};if(!ghost){feltify(g);addOutline(g)}return g}
/** A fishing dock: planks on posts, low over the water, with a bucket, a rack for a pole and a life ring at its end. +x is out to sea. */
export function pierMesh(o: any,ghost: boolean){const g=new THREE.Group(),M=objMats(o.c,ghost),B=OBJS.fishdock,wd=M(o.c),wd2=M('#'+new THREE.Color(o.c).multiplyScalar(.86).getHexString()),post=M('#8b5a3c'),rope=M('#e3c07a'),b={L:B.L,H:0,y0:o.y0||0,y1:PIER_Y};
 const n=28,du=B.L/n;for(let i=0;i<n;i++){const u=-B.L/2+(i+.5)*du,p=mesh(new THREE.BoxGeometry(du-.035,.1,B.W+(i%3===1?.12:0)),i%2?wd:wd2);p.position.set(u,bridgeDeck(b,u)-.05,0);g.add(p)}
 for(const sd of[-1,1]){const v=sd*(B.W/2-.12),rail=mesh(new THREE.BoxGeometry(B.L*.8,.14,.12),post);rail.position.set(B.L*.1,PIER_Y-.02,v);g.add(rail);
  for(const u of[-2.4,.6,3.6,6.75]){const p=mesh(new THREE.CylinderGeometry(.11,.13,2.4,10),post);p.position.set(u,-.45,sd*(B.W/2+.02));g.add(p);const r=mesh(new THREE.TorusGeometry(.13,.035,6,14),rope);r.rotation.x=Math.PI/2;r.position.set(u,.55,sd*(B.W/2+.02));g.add(r)}}
 const y=PIER_Y+.14,bucket=mesh(new THREE.CylinderGeometry(.2,.15,.34,16),M('#8fb4d9'));bucket.position.set(B.L/2-1.3,y+.17,B.W/2-.35);g.add(bucket);const wet=mesh(new THREE.CylinderGeometry(.17,.17,.03,16),M('#4fb8e0'));wet.position.set(B.L/2-1.3,y+.31,B.W/2-.35);g.add(wet);
 {const p=mesh(new THREE.CylinderGeometry(.06,.07,1.3,10),post);p.position.set(B.L/2-3.2,y+.65,-B.W/2+.1);g.add(p);for(let i=0;i<8;i++){const r=mesh(new THREE.TorusGeometry(.24,.065,8,6,Math.PI/4),M(i%2?'#fffaf0':'#e8505b'));r.position.set(B.L/2-3.2,y+.95,-B.W/2+.2);r.rotation.z=i*Math.PI/4;g.add(r)}}
 if(!ghost){feltify(g);addOutline(g)}return g}
/** How high a fishing dock's planks are over the water end (bridgeDeck adds .14). */
const PIER_Y=.28;
/** A boat or a campfire, as the world maker has it. */
function boatMesh(o: any,ghost: boolean){const g=propMesh({i:o.id||'boat',k:o.k,x:0,z:0,c:o.c} as any)!;if(ghost)g.traverse((q: any)=>{if(!q.isMesh||q.userData.isOl)return;const f=(m: any)=>{m=m.clone();m.transparent=true;m.opacity=.6;return m};q.material=Array.isArray(q.material)?q.material.map(f):f(q.material)});return g}
export function lampMesh(o: any,ghost: boolean){const g=new THREE.Group(),M=objMats(o.c,ghost),c=M(o.c);
 const base=mesh(new THREE.CylinderGeometry(.2,.26,.3,12),c);base.position.y=.15;g.add(base);const pole=mesh(new THREE.CylinderGeometry(.06,.075,2.5,10),c);pole.position.y=1.5;g.add(pole);
 const ring=mesh(new THREE.TorusGeometry(.1,.03,6,14),c);ring.rotation.x=Math.PI/2;ring.position.y=2.75;g.add(ring);
 const cage=mesh(new THREE.CylinderGeometry(.22,.16,.08,6),c);cage.position.y=2.78;g.add(cage);const cap=mesh(new THREE.ConeGeometry(.3,.26,6),c);cap.position.y=3.32;g.add(cap);const fin=mesh(new THREE.SphereGeometry(.06,8,6),c);fin.position.y=3.5;g.add(fin);
 const glass=new THREE.Mesh(new THREE.CylinderGeometry(.24,.18,.4,6),new THREE.MeshBasicMaterial({color:0xfff4cf,transparent:true,opacity:ghost?.3:.9}));glass.position.y=3.02;glass.userData.shine=!ghost;g.add(glass);
 for(let i=0;i<6;i++){const a=i/6*Math.PI*2,bar=mesh(new THREE.BoxGeometry(.03,.42,.03),c);bar.position.set(Math.cos(a)*.22,3.02,Math.sin(a)*.22);g.add(bar)}
 if(!ghost){const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0xffd98a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));glow.scale.setScalar(2.4);glow.position.y=3.02;g.add(glow);g.userData.lit={glass,glow}}/* the light on the ground is world/lamplight.ts */
 if(!ghost){feltify(g);addOutline(g)}return g}
/* the island's own flag on a pole: a tall one, or a small one */
export function flagMesh(o: any,ghost: boolean){const g=new THREE.Group(),c=objMats(o.c,ghost)(o.c),big=o.k==='flagpole',H=big?4.6:1.55,r=big?.07:.035;
 const base=mesh(new THREE.CylinderGeometry(r*2.6,r*3.8,big?.35:.14,14),big?objMats(o.c,ghost)('#b9b3ab'):c);base.position.y=big?.17:.07;g.add(base);const pole=mesh(new THREE.CylinderGeometry(r*.8,r,H,10),c);pole.position.y=H/2;g.add(pole);const ball=mesh(new THREE.SphereGeometry(r*1.9,12,10),objMats(o.c,ghost)('#ffc93c'));ball.position.y=H+r;g.add(ball);
 const f=flagCloth(big?2.1:.84,big?1.4:.56);f.position.set(r,H-(big?.12:.05),0);if(ghost)f.traverse((q: any)=>{q.material=q.material.clone();q.material.transparent=true;q.material.opacity=.6;q.material.depthWrite=false});g.add(f);
 if(!ghost){feltify(g);addOutline(g)}return g}
/** A golden you on a stone block (a level reward, core/rewards.ts), looking just as you did the day you put it up. o.look and o.who come from the island server. */
export function statueMesh(o: any,ghost: boolean){const g=new THREE.Group(),M=objMats(o.c,ghost),st=M('#cfc6bb');
 const b0=mesh(new THREE.BoxGeometry(1.1,.16,1.1),M('#b5aca1'));b0.position.y=.08;g.add(b0);const b1=mesh(new THREE.BoxGeometry(.86,.5,.86),st);b1.position.y=.41;g.add(b1);const b2=mesh(new THREE.BoxGeometry(.98,.1,.98),M('#b5aca1'));b2.position.y=.7;g.add(b2);
 if(!ghost){feltify(g);addOutline(g)}
 const cv=document.createElement('canvas');cv.width=256;cv.height=80;const x=cv.getContext('2d')!;x.fillStyle='#ffd84a';x.fillRect(0,0,256,80);x.strokeStyle='#3a2342';x.lineWidth=9;x.strokeRect(0,0,256,80);x.fillStyle='#3a2342';x.textAlign='center';x.textBaseline='middle';const nm=String(o.who||'');x.font='800 '+Math.min(42,390/Math.max(1,nm.length))+'px "Baloo 2",sans-serif';x.fillText(nm,128,43);
 const pl=new THREE.Mesh(new THREE.PlaneGeometry(.68,.21),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:ghost,opacity:ghost?.55:1}));pl.position.set(0,.42,.436);g.add(pl);
 const c=buildChar({...fixApp({...(o.look||{})}),pack:null,sword:false,dual:false}) as any,gold=M(o.c),dk=M('#'+new THREE.Color(o.c).multiplyScalar(.8).getHexString());
 c.arms[1].rotation.z=2.5;c.arms[0].rotation.z=-.75;c.arms[0].rotation.x=.25;c.g.traverse((q: any)=>{if(!q.isMesh||q.userData.isOl||!q.material||(q.material.map&&q.material.transparent))return;/* the drawn face stays */const h={h:0,s:0,l:0};q.material.color?.getHSL(h);q.material=h.l<.35?dk:gold});
 if(ghost)c.g.traverse((q: any)=>{if(q.isMesh&&q.userData.isOl)q.visible=false});c.g.position.y=.75;c.g.scale.setScalar(1.12);if(!ghost){slimChar(c);g.userData.who=c}g.add(c.g);return g}
export let GLOWT: THREE.CanvasTexture|null=null;
export function glowTex(){if(GLOWT)return GLOWT;const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d')!,gr=x.createRadialGradient(64,64,0,64,64,64);for(let i=0;i<=10;i++){const u=i/10;gr.addColorStop(u,'rgba(255,255,255,'+(Math.pow(1-u,2.4)).toFixed(3)+')')}x.fillStyle=gr;x.fillRect(0,0,128,128);/* soft falloff, no hard ring (hamilton: glow was too much) */return GLOWT=new THREE.CanvasTexture(cv)}
export function objMesh(o: any,ghost: boolean){return o.k==='bridge'?bridgeMesh(o,ghost):o.k==='fishdock'?pierMesh(o,ghost):OBJS[o.k].boat||o.k==='campfire'?boatMesh(o,ghost):o.k==='plot'?plotMesh(o,ghost):o.k==='cave'?caveMesh(ghost):o.k==='fountain'?fountainMesh(o,ghost):o.k==='lamp'?lampMesh(o,ghost):o.k==='statue'?statueMesh(o,ghost):o.k==='dummy'?dummyMesh(o,ghost):flagMesh(o,ghost)}
export function objPrep(o: any){if(o.k==='bridge'){const[a,b]=bridgeEnds(o.x,o.z,o.rot||0);o.y0=Math.max(0,landY(a.x,a.z));o.y1=Math.max(0,landY(b.x,b.z))}if(o.k==='fishdock'){const[a]=bridgeEnds(o.x,o.z,o.rot||0,'fishdock');o.y0=Math.max(-.1,landY(a.x,a.z)-.08);o.y1=PIER_Y}return o}
/** What you can jump up onto (tops.ts): a fountain's rim with the water inside it, a statue's block, a garden bed. Not a fire, a pole or the scarecrow you fight. */
const TOP: Record<string, any>={fountain:{rise:.66,stand:1.78,dip:{r:1.4,y:.39}},statue:{rise:.76,stand:.6},plot:{rise:.28,stand:.74}};
/** Where an object stands: ones with a deck are built from the water up, and a boat floats. */
const baseOf=(d: any)=>d.k==='bridge'||d.k==='fishdock'?0:OBJS[d.k]?.boat?SEA_Y:groundY(d.x,d.z);
export function renderObjs(pop: boolean){const list=game.civic.objs||[],key=JSON.stringify(list);if(key===game.objKey)return;game.objKey=key;game.mapV++;
 const old=new Map(game.objList.map(e=>[e.d.id,e]));game.objList=[];game.bridges=[];
 for(const d0 of list){const d=objPrep({...d0}),k2=JSON.stringify({...d0,crop:undefined/* entities/farm.ts draws that */}),e=old.get(d.id);if(e&&e.k2===k2){old.delete(d.id);e.d=d;game.objList.push(e);if(e.b)game.bridges.push(e.b);continue}
  const g=objMesh(d,false),y=baseOf(d);g.position.set(d.x,y,d.z);g.rotation.y=d.rot||0;islandG.add(g);const cols=[];
  let b=null;if(d.k==='bridge'){const B=OBJS.bridge,{c,s}=objCS(d);b={x:d.x,z:d.z,c,s,L:B.L,W:B.W,H:B.H,y0:d.y0,y1:d.y1};game.bridges.push(b);for(const sd of[-1,1])for(let u=-B.L/2+.2;u<=B.L/2-.2;u+=.55){const v=sd*(B.W/2+.05);cols.push({x:d.x+u*c+v*s,z:d.z-u*s+v*c,r:.16,obj:true})}}
  else if(d.k==='fishdock'){const B=OBJS.fishdock,{c,s}=objCS(d);b={x:d.x,z:d.z,c,s,L:B.L,W:B.W+.24,H:0,y0:d.y0,y1:d.y1,pier:true};game.bridges.push(b);const u=B.L/2-3.2,v=-B.W/2+.1;cols.push({x:d.x+u*c+v*s,z:d.z-u*s+v*c,r:.12,obj:true})}
  else if(d.k==='cave'){const{c,s}=objCS(d),at=(u: number,v: number,r: number,more={})=>cols.push({x:d.x+u*c+v*s,z:d.z-u*s+v*c,r,obj:true,...more});const q=CAVE.mound;at(q.x,q.z,q.r);at(q.x-1.5,.1,1);at(q.x+1.5,.1,1);at(CAVE.chest.x,CAVE.chest.z,.55,{rise:.84,stand:.5})}
  else if(OBJS[d.k]?.boat){/* it moves: area/boats.ts */}
  else cols.push({x:d.x,z:d.z,r:d.k==='fountain'?OBJS.fountain.R+.1:d.k==='statue'?.62:d.k==='plot'?.68:d.k==='campfire'?.5:.3,obj:true,...TOP[d.k]});/* what stands up in the middle of it */if(d.k==='fountain')cols.push({x:d.x,z:d.z,r:.5,obj:true,rise:1.31,stand:.62});if(d.k==='statue')cols.push({x:d.x,z:d.z,r:.08,obj:true});game.colliders.push(...cols);
  game.objList.push({d,k2,g,cols,b});if(pop&&d.by!==myId()){placeSound('build');puff(d.x,d.z,'#ffffff',12)}else if(pop)puff(d.x,d.z,'#ffc93c',16)}
 for(const e of old.values()){islandG.remove(e.g);if(e.g.userData.who)dropChar(e.g.userData.who);for(const c of e.cols){const i=game.colliders.indexOf(c);if(i>=0)game.colliders.splice(i,1)}}
 if(game.thomas&&game.island)replanThomas()}
/* every frame: fountains splash, lamps glow after dusk (and on dark rainy days) */
export function objTick(dt: number){if(!game.objList.length||game.indoor)return;const m=hostMinutes(),dark=clamp(Math.max((m<400?(400-m)/40:m>1080?(m-1080)/40:0),WX.k.c*.6+WX.k.s*.5-.2),0,1);
 for(const e of game.objList){const u=e.g.userData;if(e.d.k==='campfire')PROPS.campfire.tick?.(e.g,game.T);if(u.fx){const f=u.fx,t=game.T*2.4+e.d.x;f.jet.scale.set(1,1+Math.sin(t*3)*.12,1);f.fall.material.opacity=.26+Math.sin(t*2)*.06;f.rings.forEach((r: any,i: number)=>{const k=((game.T*.5+i/3)%1);r.scale.setScalar(.9+k*1.9);r.material.opacity=.5*(1-k)})}
  if(u.lit){const l=u.lit,ph=e.d.x*1.7+e.d.z*2.3,f=.82+.12*Math.sin(game.T*1.6+ph)+.06*Math.sin(game.T*7.3+ph*2)*Math.sin(game.T*2.9+ph);/* a soft breathing glow with a little candle flicker, each lamp in its own rhythm */l.glow.material.opacity=dark*.45*f;l.glow.scale.setScalar(1.5+.2*f);l.glass.material.color.setRGB(1,lerp(.96,.84+.06*f,dark),lerp(.81,.42+.12*f,dark))}}}
/* placing one: like the dock, plus a colour on the confirm card */
export const hlObj: Record<string, THREE.Group>={bridge:makePlot(OBJS.bridge.L+.4,OBJS.bridge.W+.6,0),fountain:makePlot(4,4),lamp:makePlot(1,1,6),flagpole:makePlot(1,1,6),flag:makePlot(1,1,6),statue:makePlot(1.4,1.4,6),dummy:makePlot(1.4,1.4,6),plot:makePlot(1.7,1.5,6),campfire:makePlot(1.4,1.4,6),cave:makePlot(CAVE.W,CAVE.D,0),fishdock:makePlot(OBJS.fishdock.L,OBJS.fishdock.W+.4,0),rowboat:makePlot(1.6,3.2,0),sailboat:makePlot(2.2,4.8,0),motorboat:makePlot(2.2,4.8,0)};
export function objPlaceStart(k: any,quiet=false){const fx=Math.sin(game.me!.yaw),fz=Math.cos(game.me!.yaw),far=k==='fishdock'?7:k==='bridge'||k==='cave'||OBJS[k].boat?5:3,out=Math.round(-Math.atan2(game.me!.pos.z,game.me!.pos.x)/(Math.PI/4))*(Math.PI/4);/* out to sea from where you are */game.hp={kind:'o_'+k,obj:k,c:game.P.objC&&game.P.objC[k]||OBJS[k].c,hl:hlObj[k],g:null,gk:'',x:0,z:0,rot:k==='bridge'?Math.round(game.me!.yaw/(Math.PI/4))*(Math.PI/4)-Math.PI/2:k==='fishdock'?out:OBJS[k].boat?out+Math.PI/2:faceCam()/* a statue faces the camera, like you do */,ok:false,W:k==='fountain'?4:k==='cave'?CAVE.W:1,D:k==='fountain'?4:k==='cave'?CAVE.D:1,tx:game.me!.pos.x+fx*far,tz:game.me!.pos.z+fz*far};
 game.hp.hl.visible=true;toggleBag(false);renderRot();$('#cbList').dataset.k='';fenceBarShow();$('#mHouse h2').textContent='Build the '+OBJS[k].name.toLowerCase()+' here?';$('#hsYes').textContent='Build it here';
 if(!quiet)toast(`Drag the ${OBJS[k].name.toLowerCase()} where you want it, then tap it to build`)}
export function objWhy(k: string,x: number,z: number,rot: number){const dry=(px: number,pz: number)=>!isSwim(px,pz)&&landY(px,pz)>-.05&&walkable(px,pz)&&game.gOv.get(Math.floor(px)+','+Math.floor(pz))!=='water';
 if(OBJS[k].boat)return boatWhy(x,z,rot,k);if(k==='fishdock')return pierWhy(x,z,rot);if(k==='plot'&&game.objList.filter(o=>o.d.k==='plot').length>=PLOT_MAX)return`An island has room for ${PLOT_MAX} garden beds`;if(k==='cave'&&game.objList.some(o=>o.d.k==='cave'))return'This island has a dungeon cave already';
 let pts;if(k==='bridge'){const[a,b]=bridgeEnds(x,z,rot);if(!dry(a.x,a.z)||!dry(b.x,b.z))return'Both ends of a bridge need dry land';const c=Math.cos(rot),s=Math.sin(rot);pts=[];for(let u=-3.5;u<=3.5;u+=.5)for(const v of[-1,0,1])pts.push([x+u*c+v*s,z-u*s+v*c])}
 else if(k==='cave'){const c=Math.cos(rot),s=Math.sin(rot);pts=[];for(let u=-3;u<=3;u++)for(let v=-2.5;v<=3.5;v++)pts.push([x+u*c+v*s,z-u*s+v*c]);/* and room to stand in front of it */if(pts.some(([px,pz])=>!dry(px,pz)))return'It needs more dry land'}
 else{const R=k==='fountain'?OBJS.fountain.R:k==='statue'||k==='campfire'?.6:k==='plot'?.75:.3;pts=[[x,z]];if(k==='fountain'||k==='statue'||k==='plot'||k==='campfire')for(let i=0;i<8;i++)pts.push([x+Math.cos(i/8*6.283)*R,z+Math.sin(i/8*6.283)*R]);if(pts.some(([px,pz])=>!dry(px,pz)))return'It needs dry land'}
 for(const[px,pz]of pts){if(nearDock(px,pz,.9,.9))return'Too close to the dock';if(allHomes().some(h=>Math.abs(h.x-px)<2.2&&Math.abs(h.z-pz)<2.2))return'A house is in the way';if(game.civic.th&&onPlot(game.civic.th,px,pz,4.6,2.8))return'The town hall is in the way';
  if(game.colliders.some(c=>!c.house&&!c.townhall&&c!==mailbox&&Math.hypot(c.x-px,c.z-pz)<(c.r||0)+.25))return'Something is in the way';if(objAt(px,pz))return'Something is in the way'}
 if(game.thomas&&pts.some(([px,pz])=>Math.hypot(game.thomas!.pos.x-px,game.thomas!.pos.z-pz)<.8))return'Thomas is in the way';return''}
/** Metres the pirate ship needs to itself round its place at the dock's end, and on its way out. */
function shipsWay(px: number,pz: number){const d=game.dock;if(!d)return false;const dx=px-d.x,dz=pz-d.z,u=dx*d.c-dz*d.s,v=dx*d.s+dz*d.c;return u>DOCK_L-2&&Math.abs(v)<11}
/** A fishing dock starts on the beach and ends over the sea, clear of the pirate ship. x, z is its middle. */
function pierWhy(x: number,z: number,rot: number){const[a,b]=bridgeEnds(x,z,rot,'fishdock'),c=Math.cos(rot),s=Math.sin(rot),B=OBJS.fishdock;
 if(isSwim(a.x,a.z)||landY(a.x,a.z)<-.25||landY(a.x,a.z)>.2||game.gOv.get(Math.floor(a.x)+','+Math.floor(a.z))==='water')return'Start the fishing dock on the beach';
 if(Math.hypot(b.x,b.z)<(SWIM_AT+2)*shapeF(Math.atan2(b.z,b.x)))return'The fishing dock needs to reach out over the sea';
 for(let u=-B.L/2;u<=B.L/2;u+=.5)for(const v of[-1.2,0,1.2]){const px=x+u*c+v*s,pz=z-u*s+v*c;if(shipsWay(px,pz))return'Too close to the pirate ship';const w=blocked(px,pz,2);if(w)return w}return''}
/** A boat is moored in the sea, near the shore. */
function boatWhy(x: number,z: number,rot: number,k: string,dock=1){const c=Math.cos(rot),s=Math.sin(rot),q=BOATS[k];
 for(const u of[-1,0,1])for(const v of[-1,0,1]){const px=x+v*q.wide*c+u*q.len*s,pz=z-v*q.wide*s+u*q.len*c;if(!isSwim(px,pz)||isPond(px,pz)||landY(px,pz)>SEA_Y-.35)return'Boats go in the sea';if(Math.hypot(px,pz)>(SWIM_MAX+3)*shapeF(Math.atan2(pz,px)))return'Closer to the shore';if(shipsWay(px,pz))return'Too close to the pirate ship';const w=blocked(px,pz,dock);if(w)return w}return''}
/** Somewhere to tie up a new boat, alongside the island's own dock or else a fishing dock. where: what to call that. */
export function moorSpot(k: string): {x: number;z: number;rot: number;where: string}|null{const q=BOATS[k],half=(v: number)=>Math.round(v*2)/2,docks=[...(game.dock?[{x:game.dock.x,z:game.dock.z,rot:game.dock.rot||0,from:3,to:DOCK_L-2.2-q.len,w:1.55,where:'the dock'}]:[]),...game.objList.filter(o=>o.d.k==='fishdock').map(o=>({x:o.d.x,z:o.d.z,rot:o.d.rot||0,from:-3,to:OBJS.fishdock.L/2-q.len,w:1.35,where:'the fishing dock'}))];
 for(const d of docks){const c=Math.cos(d.rot),s=Math.sin(d.rot);for(let u=d.to;u>=d.from;u-=.5)for(let gap=.7;gap<=1.9;gap+=.3)for(const e of[1,-1]){const v=e*(d.w+gap+q.wide),x=half(d.x+u*c+v*s),z=half(d.z-u*s+v*c),rot=d.rot+Math.PI/2;if(!boatWhy(x,z,rot,k,.4)&&!boatAt(x,z,q.len+.4))return{x,z,rot,where:d.where}}}return null}
/** Is a boat lying there now, wherever it's kept? */
const boatAt=(x: number,z: number,r: number)=>[...boats.values()].some(b=>Math.hypot(b.x-x,b.z-z)<r);
function blocked(px: number,pz: number,dock: number){if(nearDock(px,pz,dock,dock))return'Too close to the dock';if(allHomes().some(h=>Math.abs(h.x-px)<2.2&&Math.abs(h.z-pz)<2.2))return'A house is in the way';if(game.civic.th&&onPlot(game.civic.th,px,pz,4.6,2.8))return'The town hall is in the way';
 if(game.colliders.some(c=>!c.house&&!c.townhall&&!c.cat&&c!==mailbox&&Math.hypot(c.x-px,c.z-pz)<(c.r||0)+.25)||objAt(px,pz))return'Something is in the way';return''}
export function objPlaceUpdate(){const k=game.hp.obj,x=Math.round(game.hp.tx),z=Math.round(game.hp.tz),rot=game.hp.rot||0,why=objWhy(k,x,z,rot);game.hp.x=x;game.hp.z=z;game.hp.ok=!why;game.hp.why=why;
 const gk=[x,z,rot,game.hp.c].join();if(gk!==game.hp.gk){game.hp.gk=gk;if(game.hp.g)scene.remove(game.hp.g);game.hp.g=objMesh(objPrep({k,x,z,rot,c:game.hp.c,...(k==='statue'?{look:statueLook(game.P.app),who:game.P.username}:{})}),true);game.hp.g.position.set(x,baseOf({k,x,z}),z);game.hp.g.rotation.y=rot;scene.add(game.hp.g)}
 const y=k==='fishdock'?.45:OBJS[k].boat?SEA_Y+.05:k==='bridge'?Math.max(.1,groundY(x,z)):groundY(x,z);game.hp.hl.position.set(x,y+.05,z);game.hp.hl.rotation.y=rot;game.hp.hl.children.slice(0,4).forEach((b: any)=>b.material.color.set(game.hp.ok?0x111111:0xd63a2c));game.hp.hl.userData.fill.material.color.set(game.hp.ok?0x111111:0xd63a2c)}
export function objModal(){$('#hsCol').classList.add('hide');$('#hsSub').textContent='You can dig it up again later with either permit.'}
$('#hsCol').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-oc]');if(!b||!game.hp||!game.hp.obj)return;game.hp.c=b.dataset.oc;game.P.objC=game.P.objC||{};game.P.objC[game.hp.obj]=game.hp.c;store.set('th_player',game.P);objPlaceUpdate();objModal();tapSound()});
ICON.o_bridge='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 18v-6.5M16 13V6.5M28 18v-6.5" stroke="#8660cc" stroke-width="2.6"/><path d="M4 11.5C9 10.5 11 6.5 16 6.5s7 4 12 5" fill="none" stroke="#8660cc" stroke-width="2.6"/><path d="M3 18c6-.5 8-4.5 13-4.5s7 4 13 4.5v7.5h-6.5a6.5 5.5 0 0 0-13 0H3z" fill="#c9b0f5" stroke="#8660cc"/></svg>';
ICON.o_fountain='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M16 20V4.5" stroke="#2f9fa6" stroke-width="4"/><path d="M5.5 18.5v-3a4.5 4.5 0 0 1 4.5-4.5h12a4.5 4.5 0 0 1 4.5 4.5v3" fill="none" stroke="#6fcfd0" stroke-width="2.8"/><rect x="9.5" y="8" width="13" height="5.5" rx="2.5" fill="#a5e6e4" stroke="#2f9fa6"/><rect x="2.5" y="20.5" width="27" height="8" rx="3.5" fill="#a5e6e4" stroke="#2f9fa6"/></svg>';
ICON.o_lamp=ICON.lamp;
ICON.o_cave=WORLD_ICON.delve;
ICON.o_flagpole='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M9 25V6" stroke="#55a344" stroke-width="3"/><circle cx="9" cy="4.2" r="2" fill="#a6e08f" stroke="#55a344"/><path d="M9 8c5-2.5 8 2 13 .8 2-.5 3.5-1 5.5-1.3v9.5c-2 .3-3.5.8-5.5 1.3-5 1.2-8-3.3-13-.8z" fill="#a6e08f" stroke="#55a344"/><rect x="3" y="24.5" width="12" height="4.5" rx="1.8" fill="#a6e08f" stroke="#55a344"/></svg>';
ICON.o_flag='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M11 23V6" stroke="#cf5fa3" stroke-width="3"/><path d="M11 6.5h15.5L22.5 11l4 4.5H11z" fill="#f9b0dc" stroke="#cf5fa3"/><path d="M3.5 28.5c0-7.5 15-7.5 15 0z" fill="#f9b0dc" stroke="#cf5fa3"/></svg>';
ICON.o_statue='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M10.5 21v-4.5a5.5 5.5 0 0 1 11 0V21z" fill="#ffd977" stroke="#d39a2a"/><circle cx="16" cy="6.8" r="3.9" fill="#ffd977" stroke="#d39a2a"/><rect x="7.5" y="20" width="17" height="5" rx="1.5" fill="#ffd977" stroke="#d39a2a"/><rect x="4" y="24.5" width="24" height="4.5" rx="1.5" fill="#ffd977" stroke="#d39a2a"/></svg>';
ICON.o_dummy='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M16 29v-5M3.5 15.5h25" stroke="#d39a2a" stroke-width="3"/><path d="M9 13h14l1 11.5H8z" fill="#ffd977" stroke="#d39a2a"/><circle cx="16" cy="18.8" r="4.2" fill="#fffaf0" stroke="#e0584f"/><circle cx="16" cy="18.8" r="1.1" fill="#e0584f" stroke="#e0584f"/><circle cx="16" cy="8.6" r="4" fill="#ffeab8" stroke="#d39a2a"/><path d="M8.5 6.8h15M12 6.5l1.5-4h5l1.5 4z" fill="#ffd977" stroke="#d39a2a"/></svg>';
ICON.o_plot='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M9.500 19v-7M16 19V8M22.500 19v-7" stroke="#55a344" stroke-width="2.600"/><path d="M9.500 13c-4 0-5-2-5-4.500 3.500 0 5 1.500 5 4.500zM16 9.500c0-4 2-6 5.500-6 0 4-2 6-5.500 6zM22.500 13c0-3 1.500-4.500 5-4.500 0 2.500-1 4.500-5 4.500z" fill="#a6e08f" stroke="#55a344"/><rect x="3" y="18.500" width="26" height="10" rx="2.500" fill="#e0ad78" stroke="#a5713f"/><path d="M7.500 23.500h17" stroke="#fff"/></svg>';
ICON.o_campfire='<svg viewBox="0 0 32 32" fill="#ffb877" stroke="#dd7f2e" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M5 28.500 27 23M5 23l22 5.500" stroke="#a5713f" stroke-width="4"/><path d="M16 3c1 5 8 8 8 14.500a8 8 0 0 1-16 .5c0-3.500 2-5 3-7.500 1 1 1.700 2 2 3.500C15 11 16.500 7.500 16 3z"/><path d="M16 15c.5 2.500 3 3.500 3 6a3 3 0 0 1-6 0c0-2.500 2.500-3.500 3-6z" fill="#fff" stroke="none"/></svg>';
ICON.o_fishdock='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M7 18v9M16 18v9M25 18v9" stroke="#b5713a" stroke-width="3"/><rect x="2.500" y="14" width="27" height="5.500" rx="2" fill="#f0c08a" stroke="#b5713a"/><path d="M12 13.500 22.500 3.500" stroke="#b5713a" stroke-width="2.600"/><path d="M22.500 3.500c4 2 5 5 5 8" fill="none" stroke="#b5713a" stroke-width="1.600"/><path d="M2 28.500c3-2 5-2 7.500 0s5 2 7.500 0 5-2 7.500 0 3.500 1.500 5.500 0" fill="none" stroke="#3f9fd6"/></svg>';
ICON.o_rowboat='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M9 7l9 13M7.500 4.500l3.500 4.500" stroke="#b5713a" stroke-width="2.800"/><path d="M2.500 14.500h27c-.5 6-4 10-8.500 10H11c-4.500 0-8-4-8.500-10z" fill="#ff9d8a" stroke="#d2553f"/><path d="M4 18.500h24" stroke="#fff" stroke-width="2"/><path d="M2 28.500c3-2 5-2 7.500 0s5 2 7.500 0 5-2 7.500 0 3.500 1.500 5.500 0" fill="none" stroke="#3f9fd6"/></svg>';
ICON.o_motorboat='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M13 14l3.500-7H22" fill="none" stroke="#3f9fd6" stroke-width="2.600"/><rect x="2.500" y="9.500" width="5" height="9" rx="1.800" fill="#8d939e" stroke="#5b5f68"/><path d="M5 14h25c-2 7-6 10.500-10.500 10.500H8c-2 0-3-4-3-10.500z" fill="#8fe6da" stroke="#2a9d92"/><path d="M6 18.500h21" stroke="#fff" stroke-width="2"/><path d="M2 28.500c3-2 5-2 7.500 0s5 2 7.500 0 5-2 7.500 0 3.500 1.500 5.500 0" fill="none" stroke="#3f9fd6"/></svg>';
ICON.o_sailboat='<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M15 20V2.500" stroke="#b5713a" stroke-width="2.600"/><path d="M12.500 4.500v13H4c1-5.500 4-10 8.500-13z" fill="#fff" stroke="#4a65c4"/><path d="M17.500 5.500c5 3 8 7 9 12h-9z" fill="#9db4f7" stroke="#4a65c4"/><path d="M3 20h26c-1.500 4-4 5.500-7.500 5.500h-11C7 25.500 4.500 24 3 20z" fill="#9db4f7" stroke="#4a65c4"/><path d="M2 28.500c3-2 5-2 7.500 0s5 2 7.500 0 5-2 7.500 0 3.500 1.500 5.500 0" fill="none" stroke="#3f9fd6"/></svg>';
for(const k of['fishdock','rowboat','sailboat','motorboat','bridge','fountain','flagpole','flag','statue','dummy','plot','campfire','cave'])INAME['o_'+k]=OBJS[k].name;
