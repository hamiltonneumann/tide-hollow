/* Signs (phase 2 split from main.ts, code moved verbatim): the first placeable item. */
import * as THREE from 'three';
import { scene } from '../render/scene';
import { game } from '../core/state';
import { groundY, onDock, shapeF } from './terrain';
import { mesh, tm, clearGroup } from '../render/materials';
import { puff, toast } from '../entities/critters';
import { NET } from '../net/room';
import { $ } from '../core/util';
import { equip } from '../ui/inventory';
import { openModal, closeModals } from '../ui/modals';
import { DB } from '../save/db';
import { walkable } from './grid';
import { feltify } from '../render/felt';

/* ---------- signs (first placeable item: tests world saving) ---------- */
export const signG=new THREE.Group();
scene.add(signG);
export let signs: any[]=[];
game.signEdit=null;
game.placing=null;
export const hl=(()=>{const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0x111111});
 for(const[x,z,w,d]of[[0,-.5,1.1,.1],[0,.5,1.1,.1],[-.5,0,.1,1.1],[.5,0,.1,1.1]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,.03,d),m);b.position.set(x,0,z);g.add(b)}
 const fill=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0x111111,transparent:true,opacity:.12,depthWrite:false}));fill.rotation.x=-Math.PI/2;g.add(fill);g.userData.fill=fill;g.visible=false;scene.add(g);return g})();
export function signTex(text: string){const c=document.createElement('canvas');c.width=320;c.height=192;const x=c.getContext('2d')!;
 x.fillStyle='#e9c48a';x.fillRect(0,0,320,192);x.strokeStyle='#c99a5e';x.lineWidth=3;for(let y=40;y<192;y+=44){x.beginPath();x.moveTo(0,y);x.lineTo(320,y);x.stroke()}
 x.fillStyle='#3a2342';x.textAlign='center';x.textBaseline='middle';let fs=34;const words=String(text).split(/\s+/);let lines;
 do{x.font='800 '+fs+'px "Baloo 2",sans-serif';lines=[];let cur='';for(const w of words){const t=cur?cur+' '+w:w;if(x.measureText(t).width>290&&cur){lines.push(cur);cur=w}else cur=t}if(cur)lines.push(cur);fs-=2}while((lines.length*fs*1.1>170||lines.some(l=>x.measureText(l).width>300))&&fs>14);
 lines.forEach((l,i)=>x.fillText(l,160,96+(i-(lines.length-1)/2)*fs*1.12,300));const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
export function signMesh(it: any){const g=new THREE.Group();g.position.set(it.x,groundY(it.x,it.z),it.z);g.rotation.y=it.rot||0;
 const post=mesh(new THREE.BoxGeometry(.14,1.1,.14),tm('#8b5a3c'));post.position.y=.55;g.add(post);
 const wood=tm('#c98d5a'),face=new THREE.MeshToonMaterial({map:signTex(it.text)});
 const board=mesh(new THREE.BoxGeometry(1.1,.66,.1),[wood,wood,wood,wood,face,wood]);board.position.set(0,1.12,.06);board.userData.keep=4;g.add(board);feltify(g);g.userData.face=face;return g}
export function addSign(it: any,pop?: boolean){const s={...it,sign:true};s.g=signMesh(s);signG.add(s.g);s.col={x:s.x,z:s.z,r:.38};game.colliders.push(s.col);signs.push(s);if(pop)puff(s.x,s.z,'#ffc93c',10);return s}
export function dropSign(s: any){signG.remove(s.g);const i=game.colliders.indexOf(s.col);if(i>=0)game.colliders.splice(i,1);signs.splice(signs.indexOf(s),1);puff(s.x,s.z,'#ffffff',10)}
export function retextSign(s: any,text: any){s.text=text;const f=s.g.userData.face;if(f.map)f.map.dispose();f.map=signTex(text);f.needsUpdate=true}
export const SIGNS_ON=false;
/* building is paused: placed signs stay saved but aren't shown */
export function loadSigns(items: any[] | undefined){clearGroup(signG);signs=[];if(!SIGNS_ON)return;for(const it of items||[])if(it.k==='sign')addSign(it)}
export function signItems(){return signs.map(s=>({id:s.id,k:'sign',x:s.x,z:s.z,rot:s.rot,text:s.text,by:s.by}))}
export function persistSigns(){if(NET.on||!game.island)return;game.island.items=signItems();DB.putIsland(game.island)}
// offline demo saves in this browser
export function startPlacing(quiet?: boolean){game.placing={x:0,z:0,rot:0,ok:false};hl.visible=true;$('#cancelPlace').textContent='Put sign away';$('#cancelPlace').classList.remove('hide');if(game.me)updatePlacing();if(!quiet)toast(game.touchMode?'Walk to a spot, then tap to put up a sign':'Walk to a spot, then press E to put up a sign')}
export function cancelPlacing(){game.placing=null;hl.visible=false;$('#cancelPlace').classList.add('hide')}
export function updatePlacing(){const fx=Math.sin(game.me!.yaw),fz=Math.cos(game.me!.yaw),x=Math.round(game.me!.pos.x+fx*2.1),z=Math.round(game.me!.pos.z+fz*2.1);
 const ok=walkable(x,z)&&!onDock(x,z)&&Math.hypot(x,z)<34*shapeF(Math.atan2(z,x))&&!game.colliders.some(c=>!c.sign&&Math.hypot(c.x-x,c.z-z)<(c.r||0)+.55)&&!signs.some(s=>s.x===x&&s.z===z);
 game.placing.x=x;game.placing.z=z;game.placing.ok=ok;game.placing.rot=0;// signs face the camera so they are always readable
 hl.position.set(x,groundY(x,z)+.04,z);hl.children.slice(0,4).forEach((b: any)=>b.material.color.set(ok?0x111111:0xd63a2c));hl.userData.fill.material.color.set(ok?0x111111:0xd63a2c)}
$('#cancelPlace').onclick=()=>equip(null);
export function openSignText(text: string){$('#sgTitle').textContent=game.signEdit&&game.signEdit.sign?'Edit your sign':'Write your sign';$<HTMLInputElement>('#sgText').value=text;$('#sgCount').textContent=text.length+' / 80';openModal('mSign');setTimeout(()=>$('#sgText').focus(),60)}
$('#sgText').addEventListener('input',e=>{const ta=e.target as HTMLTextAreaElement,v=ta.value.replace(/[\r\n]+/g,' ');if(v!==ta.value)ta.value=v;$('#sgCount').textContent=v.length+' / 80'});
$('#sgText').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#sgSave').click()}});
$('#sgSave').onclick=()=>{const text=$<HTMLInputElement>('#sgText').value.replace(/\s+/g,' ').trim().slice(0,80);if(!text){$('#sgText').focus();return}
 const se=game.signEdit;game.signEdit=null;closeModals();$('#sgText').blur();if(!se)return;
 if(se.sign){if(signs.includes(se.sign)){retextSign(se.sign,text);NET.send({t:'sign',op:'edit',id:se.sign.id,text});persistSigns();toast('Sign updated')}}
 else{const it={id:'s_'+Math.random().toString(36).slice(2,10),k:'sign',x:se.x,z:se.z,rot:se.rot,text,by:NET.pid||game.P.id};addSign(it,true);NET.send({t:'sign',op:'add',item:it});persistSigns();toast('Sign put up!')}};
$('#soEdit').onclick=()=>{const s=game.signEdit&&game.signEdit.sign;if(!s)return;openSignText(s.text)};
$('#soRemove').onclick=()=>{const s=game.signEdit&&game.signEdit.sign;game.signEdit=null;closeModals();if(!s||!signs.includes(s))return;dropSign(s);NET.send({t:'sign',op:'remove',id:s.id});persistSigns();toast('Sign taken down')};
