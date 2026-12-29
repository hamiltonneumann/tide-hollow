/* The felted wool look of the island (phase 2 split from main.ts, code moved verbatim). */
import { PAINT } from '../core/look';
import * as THREE from 'three';
import { game } from '../core/state';
import { feltCanvas, clearGroup } from './materials';
import { mulberry } from '../core/util';
import { shapeF, near, setGrid } from '../world/terrain';
import { GN, ISLE_N } from '../world/ground';
import { cellC } from '../entities/player';
import { buildMailbox } from '../world/rooms';
import { floraReset } from '../flora/flora';
import { AREA } from '../area/state';
import { buildArea } from '../area/build';
import { islandG, setDockPose, wake, water, WU } from '../world/island';
import { placeShip } from '../world/ship';
import { makeGrid, makeTerrain, buildDock, polar, tree, palm } from '../world/grid';

/* ---------- felted wool world (island only; characters stay plain) ---------- */
export const FM: Record<string, any>={};
// tm() materials are shared with characters, so felt goes on clones (one per colour and texture scale)
export function feltMat(m: any,rad: number){if(PAINT)return m;if(!m||!m.isMeshToonMaterial||m.map)return m;game.FELT=game.FELT||feltCanvas();const rep=Math.round(Math.max(1,Math.min(90,rad*1.4))),k=m.uuid+'|'+rep;if(FM[k])return FM[k];
 const n=m.clone(),t=new THREE.CanvasTexture(game.FELT);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;n.map=t;n.bumpMap=t;n.bumpScale=.03;n.color.offsetHSL(0,-.06,-.02);return FM[k]=n}
export function feltify(root: THREE.Object3D){root.updateMatrixWorld(true);const sc=new THREE.Vector3();root.traverse((o: any)=>{if(!o.isMesh||o.userData.noFelt)return;o.geometry.computeBoundingSphere();o.getWorldScale(sc);
 const rad=o.geometry.boundingSphere.radius*Math.max(sc.x,sc.y,sc.z);o.material=Array.isArray(o.material)?o.material.map((m: any,i: number)=>o.userData.keep===i?m:feltMat(m,rad)):feltMat(o.material,rad)})}
// Each island's layout comes from its seed: same island code = same trees for everyone.
export function buildIsland(seed: number){
 clearGroup(islandG);game.colliders=[];game.trees=[];game.drops=[];game.mark=null;for(const id in game.houses)game.houses[id].lab.remove();game.houses={};for(const id in game.npcHouses)game.npcHouses[id].lab.remove();game.npcHouses={};game.hall=null;if(game.townhall)game.townhall.lab.remove();game.townhall=null;game.pathMesh=null;game.pathSet=new Set();game.gOv=new Map();game.objList=[];game.objKey='';game.bridges=[];game.fenceMap=new Map();game.fenceG=null;game.fenceCols=[];game.treeEd={rm:[],add:[]};game.civic={th:null,thReady:false};
 setGrid(AREA.on&&AREA.doc?AREA.doc.n:ISLE_N);{const k=Math.max(1,(GN+(AREA.on&&!AREA.doc?.sea?224:364))/320);water.scale.set(k,1,k)}WU.uGN.value=GN;/* the sea reaches past the horizon, from a boat far out too */
 if(AREA.on){buildArea();return}water.visible=true;
 const r=mulberry(seed);game.S={a:r()*6.28,b:r()*6.28,c:r()*6.28};
 /* the old white foam disc is gone: it sat over the whole island and washed out ponds. The sea shader draws foam from the real depth now */
 makeGrid();islandG.add(makeTerrain());/* the ground is a 1 m grid now (grass, sand, path, sea), drawn as one painted mesh */
 // dock (east)
 const e=36*shapeF(0);game.DOCK0={x:e-6,z:0,rot:0};setDockPose(game.DOCK0);game.dockG=null;buildDock(true);placeShip(false,true);/* the starting dock, east, with the pirate ship at its end; civic.dock moves or lifts it */
 // trees on the grass, at random
 const keepClear=[{x:e-8,z:0,r:3}];const nT=16+Math.floor(r()*10);
 let tries=0;while(game.trees.length<nT&&tries++<800){const a=r()*6.28,d=Math.sqrt(r())*25.5;const[x,z]=polar(d,a);
  if(near(x,z,keepClear,2)||near(x,z,game.trees,2.6))continue;const t=tree(cellC(x),cellC(z),r);game.trees.push(t);game.colliders.push(t)}
 // palms on the sand, at random
 const nP=9+Math.floor(r()*8);let np=0;tries=0;while(np<nP&&tries++<400){const a=r()*6.28;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.22)continue;
  const[x,z]=polar(30.5+r()*4,a);if(near(x,z,game.colliders,1.8))continue;const t=palm(cellC(x),cellC(z),r);game.trees.push(t);game.colliders.push(t);np++}
 buildMailbox(e-6+1.7,-2.75);
 /* where you wake up: the same bit of beach on every island, or as near to it as there's clear sky (a palm's leaves reach over the camera looking down on you) */
 for(let i=0,best=0;i<24&&best<4;i++){const[x,z]=polar(32.5,Math.PI*.62+(i%2?1:-1)*Math.ceil(i/2)*.05),d=Math.min(...game.colliders.map(c=>Math.hypot(c.x-x,c.z-z)-(c.r||0)));if(d>best){best=d;[wake.x,wake.y]=[x,z]}}
 feltify(islandG);floraReset(seed);
}
