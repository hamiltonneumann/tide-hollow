// Fruit: the only way to get health back. Only a few trees bear fruit (the same trees every visit, picked from the
// island's code), one at a time, and it takes a long while to grow back. Knock it down by whacking or shaking the tree
// (hand, stick or sword), walk over it to pick it up, carry up to 5 in one slot, then hold it and press action to eat it.
import * as THREE from 'three';
import { game } from '../core/state';
import { hash } from '../core/util';
import { tm, mesh, SPH, addOutline } from '../render/materials';
import { groundY } from '../world/terrain';
import { scene } from '../render/scene';
import { toast, puff, floatAt } from './critters';
import { startAct } from './character';
import { freeSlot, renderBag, equip, spawnDrop } from '../ui/inventory';
import { store } from '../save/store';
import { healMe, hpFull } from './combat';
import { sfx, rr } from '../audio/sound';
import { tr } from '../ui/traits';

/** Numbers to play with. */
export const FRUIT={max:5,heal:30,odds:5/* one tree in this many bears fruit */,regrow:300/* seconds */,life:180/* seconds a fallen fruit lasts */,luck:.08/* chance of a second fruit per LUCK point */};
interface Fallen{g:THREE.Group;v:THREE.Vector3;t:number;landed:boolean}
const fallen: Fallen[]=[];
let lastWarn=0;

function fruitMesh(){const g=new THREE.Group(),ap=mesh(SPH,tm('#ff5d5d'));ap.scale.set(.15,.14,.15);g.add(ap);
 const st=mesh(new THREE.CylinderGeometry(.012,.015,.09,5),tm('#7a4a28'));st.position.y=.15;g.add(st);
 const lf=mesh(SPH,tm('#6bd968'));lf.scale.set(.06,.018,.035);lf.position.set(.05,.17,0);lf.rotation.z=-.5;g.add(lf);addOutline(g);return g}
/** Does this tree bear fruit at all? Decided once per tree, from the island and the tree's spot. */
function bears(t: any){if(t.bears===undefined)t.bears=!!t.leafy&&bearsAt(t.x,t.z);return t.bears}
export function bearsAt(x: number,z: number){return!!game.island&&hash(game.island.code+':'+x.toFixed(1)+','+z.toFixed(1))%FRUIT.odds===0}
function grow(t: any){const m=fruitMesh();m.position.copy(t.fruitAt);m.scale.setScalar(.01);t.leaves.add(m);t.fruitM=m;t.fruitGrow=0}
/** A whack or shake: a ripe fruit drops toward whoever hit the tree. */
export function knockFruit(t: any){if(!t.fruitM||t.fruitGrow<1)return;const m=t.fruitM as THREE.Object3D;m.updateMatrixWorld(true);const p=new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
 t.leaves.remove(m);t.fruitM=null;t.regrowAt=game.T+FRUIT.regrow;
 const n=Math.random()<FRUIT.luck*tr('luck')?2:1;/* LUCK: now and then a second one falls too */
 for(let k=0;k<n;k++){const g=fruitMesh();g.position.copy(p);scene.add(g);let ux=Math.random()-.5,uz=Math.random()-.5;if(game.me){ux=game.me.pos.x-t.x+(k?Math.random()-.5:0);uz=game.me.pos.z-t.z+(k?Math.random()-.5:0)}const d=Math.hypot(ux,uz)||1,s=1.4+Math.random()*.6+k*.5;
  fallen.push({g,v:new THREE.Vector3(ux/d*s,2,uz/d*s),t:0,landed:false})}}
/** Whether one more fits: on the stack you carry, or in a free place. */
export const fruitFits=()=>game.P.inv.includes('fruit')?(game.P.fruit||0)<FRUIT.max:freeSlot()>=0;
/** One more fruit in your bag. False, and a word about why, if it doesn't fit. */
export function gainFruit(at: {x: number;y: number;z: number}){const P=game.P,n=P.inv.includes('fruit')?P.fruit||0:0;
 if(n>=FRUIT.max){if(performance.now()-lastWarn>2500){lastWarn=performance.now();toast('You can only carry '+FRUIT.max+' fruit')}return false}
 if(!P.inv.includes('fruit')){const i=freeSlot();if(i<0){if(performance.now()-lastWarn>2500){lastWarn=performance.now();toast(P.pack?'Your backpack is full':'Your pockets are full')}return false}P.inv[i]='fruit'}
 P.fruit=n+1;store.set('th_player',P);renderBag();sfx('tap',1,rr(.05)*1.2);floatAt('+1',at.x,at.y+.6,at.z);return true}
/** Drop one fruit from the stack (dragging it out of the bag). Everyone sees it, like anything else you drop. */
export function dropFruit(i: number){const P=game.P,me=game.me;if(!me)return;P.fruit=Math.max(0,(P.fruit||1)-1);if(!P.fruit){if(P.eq==='fruit')equip(null);P.inv[i]=null}store.set('th_player',P);renderBag();spawnDrop('fruit')}
/** Action while holding fruit: eat one (hand to mouth, a few bites) and get some health back. */
export function eatFruit(){const me=game.me;if(!me||me.c.act)return;if(hpFull()){toast('Your health is already full');return}
 startAct(me.c,'eat',()=>{healMe(FRUIT.heal);sfx('munch',1,rr(.06));const P=game.P;P.fruit=Math.max(0,(P.fruit||1)-1);
  if(!P.fruit){const i=P.inv.indexOf('fruit');if(i>=0)P.inv[i]=null;equip(null)}store.set('th_player',P);renderBag();floatAt('+'+FRUIT.heal,me.pos.x,me.pos.y+2,me.pos.z)})}
export function clearFruit(){for(const f of fallen)scene.remove(f.g);fallen.length=0}
/** Fruit on the ground has the same faint glow as other things without a rarity (render/droplight.ts). */
export function fallenLight(light: (x: number,y: number,z: number,rank: number,age: number)=>void){for(const f of fallen)if(f.landed)light(f.g.position.x,f.g.position.y,f.g.position.z,0,Math.max(0,f.t+1.5))}
let islandOf: string|null=null;
export function fruitTick(dt: number){const code=game.island?game.island.code:null;if(code!==islandOf){islandOf=code;clearFruit()}if(!code)return;
 for(const t of game.trees){if(!bears(t))continue;if(!t.fruitM&&game.T>=(t.regrowAt||0))grow(t);if(t.fruitM&&t.fruitGrow<1){t.fruitGrow=Math.min(1,t.fruitGrow+dt*1.5);t.fruitM.scale.setScalar(Math.max(.01,t.fruitGrow))}}
 const me=game.me;for(let i=fallen.length-1;i>=0;i--){const f=fallen[i],g=f.g;f.t+=dt;
  if(!f.landed){f.v.y-=18*dt;g.position.addScaledVector(f.v,dt);const gy=groundY(g.position.x,g.position.z)+.15;if(g.position.y<=gy){g.position.y=gy;if(f.v.y<-2.5){f.v.y*=-.35;f.v.x*=.5;f.v.z*=.5}else{f.landed=true;puff(g.position.x,g.position.z,'#fff4dc',4)}}}
  else{g.rotation.y+=dt*1.5;g.position.y=groundY(g.position.x,g.position.z)+.15+Math.max(0,Math.sin(f.t*3))*.05}
  if(f.t>FRUIT.life){scene.remove(g);fallen.splice(i,1);continue}
  if(me&&f.landed&&f.t>0&&game.mode==='play'&&Math.hypot(me.pos.x-g.position.x,me.pos.z-g.position.z)<1&&gainFruit(g.position)){scene.remove(g);fallen.splice(i,1)}}/* walk over it to pick it up */
 if(me&&me.c.heldK==='fruit'&&me.c.held&&!me.c.act&&me.c.held.scale.x<1)me.c.held.scale.setScalar(1);/* the next one, back in hand after a bite */
}
