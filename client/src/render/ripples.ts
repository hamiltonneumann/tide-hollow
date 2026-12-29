/* Rings of moving water around swimmers (phase 2 split from main.ts, code moved verbatim). */
import * as THREE from 'three';
import { game } from '../core/state';
import { scene } from './scene';
import { AREA, waterAt } from '../area/state';
import { applyFace } from '../entities/character';
import { splash } from '../entities/critters';
import { wakesTick } from './wakes';

/* ---------- rings of moving water around swimmers ---------- */
export const ringGeo=new THREE.RingGeometry(.42,.52,40);
ringGeo.rotateX(-Math.PI/2);
export const ringOwners=new Set<any>();
export function updateSwimFx(dt: number){wakesTick(dt);const live=new Set([game.me,...game.bots].filter(Boolean).map(o=>o!.c));for(const c of ringOwners)if(!live.has(c)){c.wr.forEach((m: any)=>{scene.remove(m);m.material.dispose()});c.wr=null;ringOwners.delete(c)}
 for(const o of[game.me,...game.bots]){if(!o||!o.c)continue;const c=o.c,on=!!c.swim&&!!c.g.parent;
 if(!c.wr){if(!on)continue;c.wr=[0,1].map(()=>{const m=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));m.renderOrder=2;scene.add(m);return m});ringOwners.add(c)}
 c.wr.forEach((m: any,k: number)=>{m.visible=on;if(!on)return;const ph=(game.T*(c.swimMove?1.1:.6)+k*.5)%1;m.position.set(o.pos.x,(AREA.on?waterAt(o.pos.x,o.pos.z):-.45)+.02,o.pos.z);m.scale.setScalar(.8+ph*(c.swimMove?1.6:1.1));c.ringW=(c.ringW??1)+((c.swimMove?0:1)-(c.ringW??1))*Math.min(1,dt*3);m.material.opacity=(1-ph)*.55*c.ringW/* only while treading water: on the move they leave a wake */});
 if(on&&!c.swimMove){c.drip=(c.drip||0)-dt;if(c.drip<=0){c.drip=.7+Math.random()*.9;splash(o.pos.x+(Math.random()-.5)*.6,o.pos.z+(Math.random()-.5)*.6,2)}}}}
/* ---------- camera: look through the viewfinder and take photos ---------- */
game.snapQ=false;
game.snapCD=0;
export function setSmile(c: any,on: boolean){if(c.faceSet){c.smiling=on;applyFace(c);return}if(!c.smileParts||c.smiling===on)return;c.smiling=on;c.smileParts.forEach((m: any)=>m.visible=on);c.mouthParts.forEach((m: any)=>m.visible=!on)}
