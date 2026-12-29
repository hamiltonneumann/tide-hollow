/* The character creator (hamilton 2026-12-21). A new world opens straight into it, and the menu's "Customize
   character" opens it again later. Your islander stands on the left (drag to spin them), the dice in the corner
   rolls a random one, and the menu on the right has three sides: body (Body, Ears or Hair, Eyes, Mouth, Pattern,
   Palette), outfit (the clothes you own and 3 starting colour palettes) and passport (the picture behind you there). Palettes are fixed strips of 3
   colours: more unlock as you play. */
import * as THREE from 'three';
import { game } from '../core/state';
import { buildChar, animChar } from '../entities/character';
import { addOutline, OL } from '../render/materials';
import { ALL_STRIPES, stripeHow, stripeOf } from '../core/stripes';
import { haveStripe } from '../save/stripes';
import { BGS, BG_IDS, bgHow, bgOf } from '../core/passbg';
import { haveBg } from '../save/passbg';
import { bgPic, setBg } from './passart';
import { PADLOCK } from './icons';
import { COATS, COAT0, RODS, SHOVELS, unlockedIds, type Reward } from '../core/bankrewards';
import { itemMesh } from '../entities/character';
import { closet, fixApp, HAIRS, SKIN, HAIRC, WEAR_DEF, WEAR, wearOf, randomApp, outfitPalOf, wearPal } from '../entities/appearance';
import { RACES, raceOf, EYES, OUTFIT_PALS, OUTFIT_START, BODY_START, HEIGHT } from '../entities/species';
import { buildHead, headKey, hiGeo } from '../entities/heads';
import { $, cap, esc } from '../core/util';
import { store } from '../save/store';
import { NET } from '../net/room';
import { startPlay, hideGameUI } from '../flow/flow';
import { save } from '../save/profile';
import { DB } from '../save/db';
import { renderHUD } from '../net/party';
import { gp } from '../core/keys';
import { makeMe } from '../entities/player';
import { toast } from '../entities/critters';
import { tapSound } from '../audio/sound';

export let cFirst=false;
game.cTab=0;
game.cYaw=0;
game.A=null;
type Side='body'|'outfit'|'pass';let side: Side='body';

/* ---------- little head portraits: the menu's pictures and the name plates ---------- */
export let HIR: any=null;
const PIC: Record<string, string>={};
type Frame='head'|'cell'|'face';
/** A picture of a look's head. 'head' is the name-plate crop, 'cell' fits tall ears, 'face' is close on the eyes and mouth. */
/* the menu's pictures are an unfinished model of your islander (hamilton): plain clay, with just the face drawn on,
   so the colours stay a surprise for the one on the left. Markings show as soft shades of the clay. */
const CLAY=new THREE.Color('#e4e1e9'),CM: Record<string, THREE.Material>={},GT: Record<string, THREE.Texture>={};
const lumOf=(c: THREE.Color)=>c.r*.3+c.g*.59+c.b*.11;
function clayOf(m: any,detail: boolean): THREE.Material{if(!m||!m.isMeshToonMaterial||m.transparent)return m;/* the printed face stays as it is */
 const smooth=(o: THREE.MeshStandardMaterialParameters)=>new THREE.MeshStandardMaterial({roughness:.78,metalness:0,...o});/* soft, smooth shading like a sculpted model, not the game's flat bands */
 if(m.map){const k='t'+m.map.uuid;if(CM[k])return CM[k];const src=m.map.image as HTMLCanvasElement,cv=document.createElement('canvas');cv.width=src.width;cv.height=src.height;const x=cv.getContext('2d')!;x.drawImage(src,0,0);
  const d=x.getImageData(0,0,cv.width,cv.height),q=d.data;for(let i=0;i<q.length;i+=4){const L=(q[i]*.3+q[i+1]*.59+q[i+2]*.11)/255,v=.8+.2*L;q[i]=CLAY.r*255*v;q[i+1]=CLAY.g*255*v;q[i+2]=CLAY.b*255*v}x.putImageData(d,0,0);
  const t=GT[k]=new THREE.CanvasTexture(cv);t.anisotropy=4;return CM[k]=smooth({map:t})}
 const L=lumOf(m.color);if(detail&&L<.3){const k='d'+m.color.getHexString();return CM[k]||(CM[k]=smooth({color:m.color,roughness:.5}))}/* noses and mouth lines stay dark */
 const k='c'+L.toFixed(2);return CM[k]||(CM[k]=smooth({color:CLAY.clone().multiplyScalar(.8+.2*L)}))}
function clay(g: THREE.Object3D){g.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl)return;o.material=clayOf(o.material,o.castShadow===false);const h=LITE?null:hiGeo(o.geometry);if(h)o.geometry=h})}
/** How big the menu's pictures are drawn: sharp on a retina screen, and never upscaled. */
const picSize=()=>LITE?128:Math.min(512,Math.round(192*Math.min(2.6,Math.max(1,devicePixelRatio||1)))/16)*16;
/** On a slow device (each picture taking over ~120ms) the pictures drop to plain geometry at a smaller size, so the menu stays quick to tap. */
let LITE=false,picMs=0,picN=0;
export function portrait(a: any,frame: Frame='cell',size=128,model=true,kind='n'){a=fixApp({...(a||{})});const key=headKey(a)+'|'+frame+size+(model?'m':'')+(kind==='n'?'':kind);if(PIC[key])return PIC[key];
 if(!HIR){HIR={r:new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),sc:new THREE.Scene(),cam:new THREE.PerspectiveCamera(30,1,.1,10)};HIR.r.setClearColor(0,0);
  /* the name plates' flat light */const toon=new THREE.Group();toon.add(new THREE.HemisphereLight('#ffffff','#d8cdbd',.62));const d=new THREE.DirectionalLight('#fffaf0',.42);d.position.set(1.5,2,3);toon.add(d);
  /* the menu's studio light: a warm key from the upper left, a cool fill, and a rim behind to lift the edges off the card */
  const studio=new THREE.Group();studio.add(new THREE.HemisphereLight('#ffffff','#a89fb4',.5));
  for(const[c,i,x,y,z]of[['#fff1e0',.68,-1.7,2.3,2.6],['#dfe6ff',.16,2.6,.2,1.6],['#ffffff',.42,.6,1.6,-3]]as[string,number,number,number,number][]){const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);studio.add(l)}
  HIR.sc.add(toon,studio);HIR.toon=toon;HIR.studio=studio}
 HIR.toon.visible=!model;HIR.studio.visible=model;
 const R=raceOf(a.race),tall=['rabbit','horse','mouse'].includes(R.k)||(R.k==='cat'&&a.ears===1);
 const g=new THREE.Group(),{shape,fm}=buildHead(a,{hi:model&&!LITE});g.add(shape);fm(kind);if(model)clay(g);addOutline(g);g.rotation.y=frame==='face'?.08:.18;HIR.sc.add(g);
 const cam=HIR.cam as THREE.PerspectiveCamera;
 if(frame==='head'){const near=kind==='n'||R.k==='frog'?1:.9;/* a face it's making is seen closer, or it's too small to read */cam.position.set(.22*near,.14*near,2.2*near);cam.lookAt(0,near<1?.01:.02,0)}
 else if(frame==='face'){cam.position.set(.12,0,2.05);cam.lookAt(0,-.06,0)}
 else{const up=tall?.26:.1,d=tall?3.3:2.7;cam.position.set(.35,up+.12,d);cam.lookAt(0,up,0)}
 const w0=OL.w.value,a0=OL.asp.value;HIR.r.setSize(size,size);OL.w.value=frame==='head'?.045:model?.019:.03;OL.asp.value=1;
 HIR.r.render(HIR.sc,cam);const url=HIR.r.domElement.toDataURL();HIR.sc.remove(g);OL.w.value=w0;OL.asp.value=a0;return PIC[key]=url}
/* the outfit's pictures: your islander as an unfinished clay model, close on the piece of clothing. The clothes are
   painted a marker colour while building, so the clay can tell them (white) from the body (a darker clay). */
const MARK='#ff00ff',isMark=(c: THREE.Color)=>c.r>.3&&c.b>.6*c.r&&c.g<.3*c.r;
const BODY_CLAY=new THREE.Color('#b9b4c0'),WM: Record<string, THREE.Material>={};
function clayWear(g: THREE.Object3D){g.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl)return;const m=o.material;if(!m||!m.color||m.transparent)return;
 const garment=isMark(m.color),k=garment?'g':'b'+(lumOf(m.color)<.2&&o.castShadow===false?'d':'');
 o.material=WM[k]||(WM[k]=new THREE.MeshStandardMaterial({roughness:.78,metalness:0,color:garment?CLAY.clone().multiplyScalar(1.06):k==='bd'?new THREE.Color('#3a3040'):BODY_CLAY}));const h=LITE?null:hiGeo(o.geometry);if(h)o.geometry=h})}
const SLOT_VIEW: Record<string, [number, number, number]>={hat:[.8,.46,.3],shirt:[.47,.34,.35],pants:[.22,.32,.35],shoes:[.06,.2,.6]};/* centre and span (as parts of the height), and the turn */
function wearPortrait(a: any,k: string,o: string,size: number){const key='w|'+headKey(a)+'|'+k+o+size;if(PIC[key])return PIC[key];portrait(a,'head',8,true);/* sets up the renderer */
 const{username,...app}=a,G='#b9b4c0',c=buildChar({...app,[k]:o,topC:k==='shirt'?MARK:G,botC:k==='pants'?MARK:G,shoeC:k==='shoes'?MARK:G,pack:null},'');/* only this slot's piece is painted the marker */
 /* frame the piece itself: the clothes for tops, bottoms and shoes (the head hidden so it can't block the view), the head for hats */
 const b=new THREE.Box3(),hat=k==='hat';c.g.updateMatrixWorld(true);if(!hat)c.head.visible=false;
 c.g.traverse((m: any)=>{if(!m.isMesh||m.userData.isOl)return;let inHead=false;for(let p=m;p;p=p.parent)if(p===c.head)inHead=true;
  if(hat?inHead:(!inHead&&m.material&&m.material.color&&isMark(m.material.color)))b.expandByObject(m)});
 clayWear(c.g);const turn=(SLOT_VIEW[k]||[0,0,.3])[2];c.g.rotation.y=turn;c.g.updateMatrixWorld(true);HIR.sc.add(c.g);HIR.toon.visible=false;HIR.studio.visible=true;
 const ctr=b.getCenter(new THREE.Vector3()),sz=b.getSize(new THREE.Vector3()),span=Math.max(sz.x,sz.y,sz.z)*({pants:1.75,shoes:1.9} as Record<string, number>)[k]||Math.max(sz.x,sz.y,sz.z)*1.25,cam=HIR.cam as THREE.PerspectiveCamera,d=span*.5/Math.tan(THREE.MathUtils.degToRad(15));
 cam.position.set(d*.15,ctr.y+span*.18,d);cam.lookAt(0,ctr.y,0);const w0=OL.w.value,a0=OL.asp.value;HIR.r.setSize(size,size);OL.w.value=.012;OL.asp.value=1;
 HIR.r.render(HIR.sc,cam);const url=HIR.r.domElement.toDataURL();HIR.sc.remove(c.g);OL.w.value=w0;OL.asp.value=a0;return PIC[key]=url}
function lazyWear(a: any,k: string,o: string){const S=picSize(),key='w|'+headKey(fixApp({...a}))+'|'+k+o+S;if(PIC[key])return`src="${PIC[key]}"`;
 const id=PID[key]||(PID[key]='p'+(++pidN));if(!PQ.some(q=>q.id===id))PQ.push({id,run:()=>wearPortrait(fixApp({...a}),k,o,S)});
 if(!pqOn){pqOn=true;requestAnimationFrame(pump)}return`src="${BLANK}" data-pk="${id}"`}
/** A picture of something from the bank, in its real colours: your islander wearing it, up close, or the tool by itself. Empty until it's drawn. */
export function lazyReward(a: any,r: Reward){const S=picSize(),key='r|'+(r.kind==='shovel'||r.kind==='pole'?r.kind+r.id:JSON.stringify([r,headKey(a),a.topC,a.botC,a.shoeC,a.shirt,a.pants,a.shoes,a.hat]))+S;return lazy(key,()=>rewardPic(a,r,S,key))}
function rewardPic(a: any,r: Reward,size: number,key: string){if(PIC[key])return PIC[key];portrait(a,'head',8,true);/* sets up the renderer */
 const g=new THREE.Group(),cam=HIR.cam as THREE.PerspectiveCamera,D=1/Math.tan(THREE.MathUtils.degToRad(15))/2;let c=[0,0,0],span=1;
 if(r.kind==='shovel'||r.kind==='pole'){const it=itemMesh(r.kind==='shovel'?'shovel':'finepole',r.id);it.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(it),m=b.getCenter(new THREE.Vector3());it.position.sub(m);const t=new THREE.Group();t.add(it);t.rotation.set(-Math.PI/2+.5,0,0);const u=new THREE.Group();u.add(t);u.rotation.z=-.65;g.add(u);span=b.getSize(new THREE.Vector3()).z*(r.kind==='pole'?.5:.86);if(r.kind==='pole')u.position.set(.33,.4,0)}
 else{const{username,...app}=a,ch=buildChar({...app,pack:null},''),top=new THREE.Box3().setFromObject(ch.g).max.y,k=r.kind==='wear'?r.wear.length>1?'legs':r.wear[0][0]:r.kind==='coat'?'hat':'all',[y,w]=({hat:[.76,.62],shirt:[.335,.42],legs:[.17,.4],all:[.5,1.06]} as Record<string,[number,number]>)[k];ch.g.rotation.y=.35;g.add(ch.g);c=[0,top*y,0];span=top*w}
 addOutline(g);HIR.sc.add(g);HIR.toon.visible=true;HIR.studio.visible=false;cam.position.set(c[0],c[1]+span*.12,span*D*1.02);cam.lookAt(c[0],c[1],c[2]);const w0=OL.w.value,a0=OL.asp.value;HIR.r.setSize(size,size);OL.w.value=.018;OL.asp.value=1;
 HIR.r.render(HIR.sc,cam);const url=HIR.r.domElement.toDataURL();HIR.sc.remove(g);OL.w.value=w0;OL.asp.value=a0;return PIC[key]=url}
function lazy(key: string,run: ()=>string){if(PIC[key])return`src="${PIC[key]}"`;const id=PID[key]||(PID[key]='p'+(++pidN));if(!PQ.some(q=>q.id===id))PQ.push({id,run});if(!pqOn){pqOn=true;requestAnimationFrame(pump)}return`src="${BLANK}" data-pk="${id}"`}
/* the menu's pictures are drawn a few at a time after the tab opens, so switching tabs never stalls */
const PQ: {id: string; run: ()=>string}[]=[],PID: Record<string, string>={};let pqOn=false,pidN=0;
const BLANK='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function lazyPic(a: any,frame: Frame){const S=picSize(),key=headKey(fixApp({...a}))+'|'+frame+S+'m';if(PIC[key])return`src="${PIC[key]}"`;
 const id=PID[key]||(PID[key]='p'+(++pidN));if(!PQ.some(q=>q.id===id))PQ.push({id,run:()=>portrait(a,frame,S,true)});
 if(!pqOn){pqOn=true;requestAnimationFrame(pump)}return`src="${BLANK}" data-pk="${id}"`}
/* the menu pictures render a few at a time between frames, leaving the page free to answer taps (slow machines render one in hundreds of ms) */
function pump(){if($('#custom').classList.contains('hide')&&!document.querySelector('#mBank:not(.hide)')){PQ.length=0;pqOn=false;return}const t0=performance.now();while(PQ.length&&performance.now()-t0<10){const q=PQ.shift()!,ims=document.querySelectorAll<HTMLImageElement>(`img[data-pk="${q.id}"]`);if(!ims.length)continue;/* its tab was left: skip it */const q0=performance.now(),url=q.run();picMs+=performance.now()-q0;if(++picN>=3&&!LITE&&picMs/picN>120){LITE=true;console.info("[creator] slow pictures ("+Math.round(picMs/picN)+"ms each): drawing them lighter")}ims.forEach(im=>{im.src=url;im.removeAttribute('data-pk')})}
 if(PQ.length)setTimeout(pump,Math.min(250,Math.max(30,(performance.now()-t0)*1.5)));else pqOn=false}
/** Name plates show a little portrait of the player's real head, making any of the faces in heads.ts. */
export const headPic=(a: any,kind='n')=>portrait(a,'head',128,false,kind);
/** Your own face, if it has been drawn before (this visit, or kept on the phone from the last one), or ''. The main menu asks for
    it this way because drawing one starts a second renderer, which held up signing in by many seconds on a slow machine. */
export function knownFace(a: any): string{const key=headKey(fixApp({...(a||{})}))+'|head128',kept=store.get<any>('th_face',null),url=PIC[key];
 if(!url)return kept&&kept.k===key?kept.url:'';if(!kept||kept.k!==key)store.set('th_face',{k:key,url});return url}

/* ---------- the live preview: your islander on the left, on their own little stage ---------- */
const PV: any={on:false,yaw:0,vel:0,c:null};
function pvInit(){if(PV.r)return;const cv=$<HTMLCanvasElement>('#cprev');
 PV.r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});PV.r.setClearColor(0,0);PV.sc=new THREE.Scene();PV.cam=new THREE.PerspectiveCamera(28,1,.1,30);
 PV.sc.add(new THREE.HemisphereLight('#ffffff','#c9d8bf',.62));const d=new THREE.DirectionalLight('#fffaf0',.45);d.position.set(1.5,3,4);PV.sc.add(d);
 const sh=new THREE.Mesh(new THREE.CircleGeometry(.5,32),new THREE.MeshBasicMaterial({color:'#5f8a5a',transparent:true,opacity:.22,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.scale.set(1,.7,1);sh.position.y=.002;PV.sc.add(sh)}
function pvSize(){const cv=$<HTMLCanvasElement>('#cprev'),w=Math.max(1,cv.clientWidth),h=Math.max(1,cv.clientHeight);PV.r.setPixelRatio(Math.min(2,devicePixelRatio||1));PV.r.setSize(w,h,false);
 const asp=w/h;PV.cam.aspect=asp;const dist=asp<.62?6*.62/asp:6;PV.cam.position.set(0,1.05,dist);PV.cam.lookAt(0,.82,0);PV.cam.updateProjectionMatrix();PV.asp=asp}
function pvBuild(){if(!PV.r)return;if(PV.c)PV.sc.remove(PV.c.g);const{username,...app}=game.A!;PV.c=buildChar({...app,pack:game.P.pack||null},'');PV.sc.add(PV.c.g);PV.c.g.rotation.y=PV.yaw}
let pvLast=0;
function pvLoop(t: number){if(!PV.on)return;requestAnimationFrame(pvLoop);const dt=Math.min(.05,(t-(pvLast||t))/1000);pvLast=t;
 if(!PV.drag){PV.yaw+=PV.vel*dt;PV.vel*=Math.pow(.04,dt)}if(PV.c){PV.c.g.rotation.y=PV.yaw;animChar(PV.c,dt,false)}
 const w0=OL.w.value,a0=OL.asp.value;OL.w.value=.009;OL.asp.value=PV.asp||1;PV.r.render(PV.sc,PV.cam);OL.w.value=w0;OL.asp.value=a0}
{const cv=$('#cprev');let lx=0,lt=0;cv.addEventListener('pointerdown',e=>{PV.drag=true;lx=gp(e).x;lt=performance.now();PV.vel=0;cv.setPointerCapture(e.pointerId)});
 cv.addEventListener('pointermove',e=>{if(!PV.drag)return;const x=gp(e).x,n=performance.now(),dy=(x-lx)*.012;PV.yaw+=dy;PV.vel=dy/Math.max(.008,(n-lt)/1000);lx=x;lt=n});
 const up=()=>{if(!PV.drag)return;PV.drag=false;if(performance.now()-lt>90)PV.vel=0};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)}
addEventListener('resize',()=>{if(PV.on)pvSize()});

/* ---------- icons ---------- */
/* filled shapes for the wooden tokens: f is the cream carving, d and ds (a line) the dark details */
const sv=(b: string)=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${b}</svg>`;
const PAL_IC='<path class="f" d="M12 2.8c5.6 0 10 3.9 10 8.6 0 2.7-2.1 4.4-4.6 4.4h-1.9c-1 0-1.7.8-1.7 1.7 0 .5.2.9.5 1.3s.5.8.5 1.3c0 1.1-.9 1.9-2.2 1.9C6.8 22 2 17.6 2 12.2 2 7 6.5 2.8 12 2.8z"/><circle cx="6.9" cy="12.6" r="1.9" fill="#ff6b5b"/><circle cx="8.4" cy="7.6" r="1.9" fill="#ffc93c"/><circle cx="13.2" cy="6.1" r="1.9" fill="#4d9bff"/><circle cx="17.4" cy="8.9" r="1.9" fill="#5fcf52"/>';
const TEE='<path class="f" d="M8.6 3.5 3.4 6.2a1.2 1.2 0 0 0-.5 1.5l1.5 3.4a1 1 0 0 0 1.3.5l1.4-.6v8.4c0 .8.6 1.4 1.4 1.4h7c.8 0 1.4-.6 1.4-1.4V11l1.4.6a1 1 0 0 0 1.3-.5l1.5-3.4a1.2 1.2 0 0 0-.5-1.5l-5.2-2.7c-.6 1.6-1.9 2.6-3.4 2.6S9.2 5.1 8.6 3.5z"/>';
const IC: Record<string, string>={
 body:sv('<circle class="f" cx="7.4" cy="4.6" r="2.2"/><circle class="f" cx="16.6" cy="4.6" r="2.2"/><circle class="f" cx="12" cy="8.6" r="5.4"/><path class="f" d="M4.6 21.2c0-4.3 3.2-7 7.4-7s7.4 2.7 7.4 7z"/><circle class="d" cx="9.9" cy="8.9" r="1"/><circle class="d" cx="14.1" cy="8.9" r="1"/>'),
 ears:sv('<path class="f" d="M7.4 14.6C5.6 11.2 5.2 6.3 6.6 3.4c.4-.8 1.5-.9 2-.1 1.7 2.7 2.5 6.6 2.1 10.2zM16.6 14.6c1.8-3.4 2.2-8.3.8-11.2-.4-.8-1.5-.9-2-.1-1.7 2.7-2.5 6.6-2.1 10.2z"/><path class="d" d="M8 11.9c-.9-2.3-1-5-.4-6.9.9 1.8 1.4 4.2 1.3 6.6zM16 11.9c.9-2.3 1-5 .4-6.9-.9 1.8-1.4 4.2-1.3 6.6z"/><path class="f" d="M3.4 21.4c0-4.9 3.8-8.3 8.6-8.3s8.6 3.4 8.6 8.3z"/><circle class="d" cx="9.4" cy="18.3" r="1.05"/><circle class="d" cx="14.6" cy="18.3" r="1.05"/>'),
 hair:sv('<circle class="f" cx="12" cy="13" r="8.2"/><path class="d" d="M3.9 12.4C4.1 7.5 7.6 4.3 12 4.3s7.9 3.2 8.1 8.1c-2.5-.3-4.7-1.6-6.2-3.6-2 2.2-5.4 3.5-10 3.6z"/><circle class="d" cx="9" cy="15.2" r="1.05"/><circle class="d" cx="15" cy="15.2" r="1.05"/>'),
 eyes:sv('<path class="f" d="M1.6 12.1C3.9 7.9 7.7 5.6 12 5.6s8.1 2.3 10.4 6.5C20.1 16.2 16.3 18.4 12 18.4s-8.1-2.2-10.4-6.3z"/><circle class="d" cx="12" cy="12" r="4.4"/><circle class="f" cx="13.7" cy="10.3" r="1.5"/><circle class="f" cx="10.6" cy="13.7" r=".7"/>'),
 mouth:sv('<ellipse class="f" cx="12" cy="12.6" rx="9.6" ry="7.6"/><path class="d" d="M8.9 9.3c0-1 1.4-1.6 3.1-1.6s3.1.6 3.1 1.6c0 1.1-1.6 2.5-3.1 2.5S8.9 10.4 8.9 9.3z"/><path class="ds" d="M12 11.8v1.7c0 1.3-1 2.2-2.2 2.2-1.1 0-2-.7-2.2-1.7M12 13.5c0 1.3 1 2.2 2.2 2.2 1.1 0 2-.7 2.2-1.7"/>'),
 pattern:sv('<circle class="f" cx="12" cy="12" r="9.6"/><path class="d" d="M7 6.8c1.7-.6 3.5.2 3.5 1.8s-1.5 3-3.1 2.9c-1.5-.1-2.5-1-2.3-2.3.1-1 .8-2 1.9-2.4zM13 13.1c2-.7 4.6-.1 5 1.7.4 1.6-1.5 3.5-3.7 3.7-2 .2-3.2-.8-3.2-2.3 0-1.2.7-2.6 1.9-3.1z"/><circle class="d" cx="15.9" cy="8.4" r="1.9"/><circle class="d" cx="7.6" cy="15.8" r="1.5"/>'),
 palette:sv(PAL_IC),
 shirt:sv(TEE+'<path class="ds" d="M10 4.9c.5.8 1.2 1.2 2 1.2s1.5-.4 2-1.2"/>'),
 pants:sv('<path class="f" d="M6.2 3h11.6c.5 0 .9.4.9.9l1.1 16.2c0 .5-.3.9-.8.9h-4.1c-.4 0-.8-.3-.9-.7L12 11.8l-2 8.5c-.1.4-.5.7-.9.7H5c-.5 0-.9-.4-.8-.9L5.3 3.9c0-.5.4-.9.9-.9z"/><path class="ds" d="M5.7 6.5h12.6"/>'),
 shoes:sv('<path class="f" d="M2.5 17.6V9.4c0-.7.5-1.2 1.2-1.2h3.2c.5 0 .9.3 1.1.7l1.1 2.4c.3.6.9 1 1.6 1.1l5.3.8c3 .5 5.5 2.4 5.5 4.6v.2c0 .7-.5 1.2-1.2 1.2H3.7c-.7 0-1.2-.5-1.2-1.2z"/><path class="d" d="M2.5 16.3H22v1.5c0 .7-.5 1.2-1.2 1.2H3.7c-.7 0-1.2-.5-1.2-1.2z"/><path class="ds" d="M10.6 12.7l1.1-1.5M13.3 13.1l1.1-1.5"/>'),
 hat:sv('<path class="f" d="M5.5 14.6c0-5.4 2.9-8.6 6.5-8.6s6.5 3.2 6.5 8.6z"/><path class="f" d="M1.8 15.7c0-.8.7-1.4 1.5-1.4h17.4c.8 0 1.5.6 1.5 1.4 0 1.7-4.4 3.1-10.2 3.1S1.8 17.4 1.8 15.7z"/><path class="d" d="M5.8 12.2h12.4c.2.7.3 1.5.3 2.4h-13c0-.9.1-1.7.3-2.4z"/>'),
 face:sv('<path class="f" d="M5.2 4.1c1.6-.4 3.5.8 4.4 2.3.8-.2 1.6-.3 2.4-.3s1.6.1 2.4.3c.9-1.5 2.8-2.7 4.4-2.3.9 1.6.7 3.9-.1 5.4.9 1.2 1.4 2.6 1.4 4.1 0 4.2-3.6 6.9-8.1 6.9s-8.1-2.7-8.1-6.9c0-1.5.5-2.9 1.4-4.1-.8-1.5-1-3.8-.1-5.4z"/><circle class="d" cx="9" cy="13" r="1.35"/><circle class="d" cx="15" cy="13" r="1.35"/><path class="d" d="M10.8 15.5h2.4L12 16.9z"/>'),
 dice:sv('<g transform="rotate(-12 12 12)"><rect class="f" x="3.8" y="3.8" width="16.4" height="16.4" rx="4.6"/><g class="d"><circle cx="8.5" cy="8.5" r="1.75"/><circle cx="15.5" cy="8.5" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="8.5" cy="15.5" r="1.75"/><circle cx="15.5" cy="15.5" r="1.75"/></g></g>'),
 tools:sv('<path class="f" d="M18.9 2.2l2.9 2.900-2.200.600-6.300 6.300 1.700 1.700-5.200 6.300c-2 2-4.900 1.900-6.200.6s-1.400-4.200.6-6.200l6.300-5.200 1.700 1.700 6.300-6.300z"/>'),
 pass:sv('<rect class="f" x="2.2" y="3.6" width="19.6" height="16.8" rx="3"/><circle class="d" cx="16.4" cy="8.6" r="1.9"/><path class="d" d="M4.6 17.8l4.900-7.600 3.500 4.700 2.200-2.700 4.200 5.600z"/>'),
 lock:sv('<path class="ds" d="M8 10.5V8.2a4 4 0 0 1 8 0v2.3"/><rect class="f" x="5" y="10" width="14" height="10.5" rx="2.6"/><circle class="d" cx="12" cy="14.6" r="1.6"/>')};
$('#cRand').innerHTML=IC.dice;$('#cmBody').innerHTML=IC.face;$('#cmOutfit').innerHTML=IC.shirt;$('#cmPass').innerHTML=IC.pass;

/* ---------- the menu ---------- */
const mine=(k: 'cloth'|'coat'|'shovel'|'pole')=>unlockedIds(game.P.won||[],k);/* what the bank has given you */
interface Tab { k: string; n: string; icon: string }
function tabs(): Tab[]{if(side==='pass')return[{k:'bg',n:'Passport background',icon:'pass'}];const human=raceOf(game.A!.race).k==='human';
 if(side==='outfit')return[{k:'shirt',n:'Tops',icon:'shirt'},{k:'pants',n:'Bottoms',icon:'pants'},{k:'shoes',n:'Shoes',icon:'shoes'},{k:'hat',n:'Hats',icon:'hat'},{k:'ocol',n:'Colours',icon:'palette'},...(mine('shovel').length+mine('pole').length?[{k:'tools',n:'Tools',icon:'tools'}]:[])];
 return[{k:'race',n:'Body',icon:'body'},human?{k:'hair',n:'Hair',icon:'hair'}:{k:'ears',n:raceOf(game.A!.race).k==='chicken'?'Comb':'Ears',icon:'ears'},{k:'eyes',n:'Eyes',icon:'eyes'},{k:'mouth',n:human?'Mouth':'Nose & mouth',icon:'mouth'},
  ...(human?[]:[{k:'pattern',n:'Pattern',icon:'pattern'}]),{k:'pal',n:'Palette',icon:'palette'}]}
const strip=(p: string[],on: boolean,attrs: string,more='')=>`<button class="pal3 ${on?'on':''}" ${attrs}>${p.map(c=>`<i style="background:${c}"></i>`).join('')}${more}</button>`;
/** The colour stripes you've unlocked, newest marked, and then the ones you haven't: greyed out, and a tap says how to get them. A new player only sees what's theirs. */
function stripes(){const A=game.A!,own=ALL_STRIPES.filter(haveStripe);return own.map(id=>{const{n,c}=stripeOf(id)!;return strip(c,A.topC===c[0]&&A.botC===c[1]&&A.shoeC===c[2],`data-k="bpal" data-v="${id}" aria-label="${n}"`,game.P.wNew.includes('bpal:'+id)?'<b class="nb"></b>':'')}).join('')+
 (cFirst?'':ALL_STRIPES.filter(id=>!own.includes(id)).map(id=>{const{n,c}=stripeOf(id)!;return strip(c,false,`data-how="${id}" data-lock aria-label="${n}, locked. ${stripeHow(id)}"`,`<b class="plk">${PADLOCK}</b>`)}).join(''))}
/** The passport backgrounds: yours, then the ones you haven't unlocked, greyed out, and a tap says how to get them. */
function bgs(){const cur=bgOf(game.A),own=BG_IDS.filter(haveBg),leg=(id: string)=>BGS[id].leg?'<b class="bgl" aria-hidden="true">★</b>':'',say=(id: string)=>BGS[id].n+(BGS[id].leg?', legendary':'');return'<div class="cgrid g5 bgs">'+own.map(id=>`<button class="ccell ${cur===id?'on':''}" data-k="bg" data-v="${id}" aria-pressed="${cur===id}" aria-label="${esc(say(id))}"><i class="cpic"><img alt="" src="${bgPic(id)}">${leg(id)}</i><span>${esc(BGS[id].n)}</span>${game.P.wNew.includes('bg:'+id)?'<i class="nb"></i>':''}</button>`).join('')+
 (cFirst?'':BG_IDS.filter(id=>!own.includes(id)).map(id=>`<button class="ccell" data-bghow="${id}" data-lock aria-label="${esc(say(id))}, locked. ${esc(bgHow(id))}"><i class="cpic"><img alt="" src="${bgPic(id)}">${leg(id)}<b class="plk">${PADLOCK}</b></i><span>${esc(BGS[id].n)}</span></button>`).join(''))+'</div>'}
const cell=(img: string,label: string,on: boolean,k: string,v: string|number)=>`<button class="ccell ${on?'on':''}" data-k="${k}" data-v="${v}" aria-label="${esc(label)}"><i class="cpic"><img alt="" ${img}></i><span>${esc(label)}</span></button>`;
function renderCustom(){const A=game.A!,R=raceOf(A.race),T=tabs();if(game.cTab>=T.length)game.cTab=0;const tab=T[game.cTab];
 $('#cmBody').classList.toggle('on',side==='body');$('#cmOutfit').classList.toggle('on',side==='outfit');$('#cmPass').classList.toggle('on',side==='pass');{const b=$('#cmPass'),n=game.P.wNew.some(w=>w.startsWith('bg:'));b.querySelector('.nb')?.remove();if(n)b.insertAdjacentHTML('beforeend','<i class="nb"></i>')}
 $('#custom').classList.toggle('pass',side==='pass');if(side==='pass')setBg($('#cbg'),bgOf(A));
 $('#ctabs').innerHTML=T.map((t,i)=>`<button class="ctab ${i===game.cTab?'on':''}" data-tab="${i}" aria-label="${t.n}" title="${t.n}">${IC[t.icon]}${side==='outfit'&&(t.k in WEAR||t.k==='ocol')&&game.P.wNew.some(w=>w.startsWith((t.k==='ocol'?'bpal':t.k)+':'))?'<i class="nb"></i>':''}</button>`).join('');
 $('#cname').textContent=tab.n;let h='';const set=(k: string,i: number)=>({...A,[k]:i});
 if(tab.k==='race')h=`<div class="cgrid g5">${RACES.map(r=>cell(lazyPic({...A,race:r.k,ears:0,pattern:0,pal:0},'cell'),r.n,A.race===r.k,'race',r.k)).join('')}</div>`;
 else if(tab.k==='ears')h=`<div class="cgrid g3">${R.ears.map((n,i)=>cell(lazyPic(set('ears',i),'cell'),n,A.ears===i,'ears',i)).join('')}</div>`;
 else if(tab.k==='hair')h=`<div class="cgrid g4">${HAIRS.map(o=>cell(lazyPic({...A,hair:o},'cell'),o==='none'?'No hair':cap(o),A.hair===o,'hair',o)).join('')}</div>`;
 else if(tab.k==='eyes')h=`<div class="cgrid g5">${EYES.map((n,i)=>cell(lazyPic(set('eyes',i),'face'),n,A.eyes===i,'eyes',i)).join('')}</div>`;
 else if(tab.k==='mouth')h=`<div class="cgrid g3">${R.mouths.map((n,i)=>cell(lazyPic(set('mouth',i),'face'),n,A.mouth===i,'mouth',i)).join('')}</div>`;
 else if(tab.k==='pattern')h=`<div class="cgrid g3">${R.patterns.map((p,i)=>cell(lazyPic(set('pattern',i),'cell'),p.n,A.pattern===i,'pattern',i)).join('')}</div>`;
 else if(tab.k==='pal'){if(R.k==='human')h=`<div class="crow"><span>Skin tone</span><div class="sws">${SKIN.map(c=>`<button class="sw ${A.skin===c?'on':''}" style="background:${c}" data-k="skin" data-v="${c}" aria-label="Skin tone ${c}"></button>`).join('')}</div></div>`+
   `<div class="crow"><span>Hair colour</span><div class="sws">${[...HAIRC,...COATS.filter(c=>mine('coat').includes(c.id)).map(c=>c.hair)].map(c=>`<button class="sw ${A.hairC===c?'on':''}" style="background:${c}" data-k="hairC" data-v="${c}" aria-label="Hair colour ${c}"></button>`).join('')}</div></div>`;
  else h=`<div class="pals">${R.pals.slice(0,BODY_START).map((p,i)=>strip(p,A.pal===i,`data-k="pal" data-v="${i}" aria-label="Palette ${i+1}"`)).join('')}${COATS.map((c,i)=>mine('coat').includes(c.id)?strip(c.c,A.pal===COAT0+i,`data-k="pal" data-v="${COAT0+i}" aria-label="${c.n}"`):'').join('')}</div>`}
 else if(tab.k==='bg')h=bgs();
 else if(tab.k==='ocol'){const cur=outfitPalOf(A);h=`<div class="pals">${OUTFIT_PALS.slice(0,OUTFIT_START).map((p,i)=>strip(p,cur===i,`data-k="opal" data-v="${i}" aria-label="Outfit colours ${i+1}"`)).join('')}${stripes()}</div>`}
 else if(tab.k==='tools')h=(['shovel','pole'] as const).filter(k=>mine(k).length).map(k=>{const f=k==='shovel'?'shovel':'rod',L: Record<string,{n: string}>=k==='shovel'?SHOVELS:RODS;return`<div class="cgrid g4">${['',...mine(k)].map(id=>cell(lazyReward(A,{kind:k,id}),id?L[id].n:k==='shovel'?'Plain shovel':'Plain pole',(A[f]||'')===id,f,id)).join('')}</div>`}).join('')
 else{const k=tab.k,own=closet(game.P,k).filter(o=>WEAR[k][o]),cur=wearOf(A,k);
  h=`<div class="cgrid g4">${own.map(o=>`<button class="ccell wc ${cur===o?'on':''}" data-k="${k}" data-v="${o}" aria-label="${WEAR[k][o]}"><i class="cpic"><img alt="" ${lazyWear(A,k,o)}></i><span>${WEAR[k][o]}</span>${game.P.wNew.includes(k+':'+o)?'<i class="nb"></i>':''}</button>`).join('')}</div>`}
 $('#crows').innerHTML=h;$('#crows').scrollTop=0;fitGrid();bar()}
/** Sizes the picture tiles so a whole set fits the panel without scrolling (hamilton): it tries each column count and keeps the one that gives the biggest tiles (up to 104px, at least 56px), preferring even rows. */
function fitGrid(){const s=$('#crows'),g=s.querySelector<HTMLElement>('.cgrid');if(!g)return;const n=g.children.length,cs=getComputedStyle(s),W=s.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-14,H=s.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)-4;if(W<=0||H<=0||!n)return;
 const gx=W<480?8:12,gy=gx+6;let best={c:0,w:0,e:99};
 /* how much taller than wide a tile is (its label and margins), measured on a small tile */g.classList.add('tiny');g.style.gridTemplateColumns=`repeat(${n},76px)`;const lab=Math.max(...[...g.children].map(e=>(e as HTMLElement).offsetHeight))-76+2;
 for(let c=1;c<=Math.min(8,n);c++){const rows=Math.ceil(n/c),byW=(W-gx*(c-1))/c,byH=(H-gy*(rows-1))/rows-lab-(byW>=84?8:0)/* a bigger tile has a bigger label */,w=Math.min(104,byW,byH),e=rows*c-n;
  if(w<56)continue;if(w>best.w+10||(Math.abs(w-best.w)<=10&&e<best.e))best={c,w,e}}
 if(!best.c){const c=Math.max(1,Math.min(n,Math.floor((W+gx)/(64+gx))));best={c,w:Math.min(104,(W-gx*(c-1))/c),e:99}}/* too many to fit: the smallest tiles that are still easy to tap, and it scrolls */
 let w=Math.floor(best.w);const put=()=>{g.style.gridTemplateColumns=`repeat(${best.c},${w}px)`;g.classList.toggle('tiny',w<84)};g.style.justifyContent='center';g.style.gap=`${gy}px ${gx}px`;put();
 if(best.e<99)for(let i=0;i<12&&w>56&&s.scrollHeight>s.clientHeight+1;i++){w-=3;put()}/* a label that wrapped to two lines: trim the tiles until it all fits */}
/* the blue scroll bar: always there, so you can see when there's more below */
function bar(){const s=$('#crows'),t=$('#cthumb'),tr=$('#cbar'),H=tr.clientHeight,k=s.clientHeight/Math.max(1,s.scrollHeight),th=Math.max(28,H*Math.min(1,k));
 t.style.height=th+'px';t.style.transform=`translateY(${(s.scrollHeight>s.clientHeight?s.scrollTop/(s.scrollHeight-s.clientHeight):0)*(H-th)}px)`;tr.classList.toggle('full',k>=.999)}
$('#crows').addEventListener('scroll',bar,{passive:true});addEventListener('resize',()=>{if(game.mode==='custom'){fitGrid();bar()}});
{const t=$('#cthumb');let y0=0,s0=0;t.addEventListener('pointerdown',e=>{y0=gp(e).y;s0=$('#crows').scrollTop;t.setPointerCapture(e.pointerId);t.dataset.drag='1'});
 t.addEventListener('pointermove',e=>{if(!t.dataset.drag)return;const s=$('#crows'),H=$('#cbar').clientHeight-t.clientHeight;if(H>0)s.scrollTop=s0+(gp(e).y-y0)/H*(s.scrollHeight-s.clientHeight)});
 t.addEventListener('pointerup',()=>{delete t.dataset.drag})}
$('#ctabs').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-tab]');if(b){game.cTab=+b.dataset.tab!;tapSound();renderCustom()}});
const goSide=(s: Side)=>{if(side===s)return;side=s;game.cTab=0;tapSound();renderCustom()};
$('#cmBody').onclick=()=>goSide('body');$('#cmOutfit').onclick=()=>goSide('outfit');$('#cmPass').onclick=()=>goSide('pass');
$('#crows').addEventListener('click',e=>{const how=(e.target as Element).closest<HTMLElement>('[data-how]')?.dataset.how;if(how){tapSound();toast(stripeOf(how)!.n+': '+stripeHow(how).replace(/^./,q=>q.toLowerCase()));return}
 const bg=(e.target as Element).closest<HTMLElement>('[data-bghow]')?.dataset.bghow;if(bg){tapSound();toast(BGS[bg].n+': '+bgHow(bg).replace(/^./,q=>q.toLowerCase()));return}
 const b=(e.target as Element).closest<HTMLElement>('[data-k][data-v]');if(!b)return;const A=game.A!,k=b.dataset.k!,v=b.dataset.v!;
 if(k==='race'){if(A.race===v)return;A.race=v;A.ears=0;A.pattern=0;A.pal=0}/* a new animal starts from its first ears, pattern and palette */
 else if(k==='opal')wearPal(A,+v);else if(k==='bpal')[A.topC,A.botC,A.shoeC]=stripeOf(v)!.c;
 else if(['ears','eyes','mouth','pattern','pal'].includes(k))A[k]=+v;else A[k]=v;
 {const j=game.P.wNew.indexOf(k+':'+v);if(j>=0){game.P.wNew.splice(j,1);store.set('th_player',game.P);renderHUD()}}
 tapSound();applyA();const st=$('#crows').scrollTop;renderCustom();$('#crows').scrollTop=st;bar()});
/** Puts the look being made on your islander, here and out on the island. */
export function applyA(){const A=game.A!;fixApp(A);const{username,...app}=A;app.pack=game.P.pack||null;game.P.app=app;const keep=game.P.username;game.P.username=username!.trim()||' ';makeMe();game.P.username=keep;if(game.me!.c.tag)game.me!.c.tag.visible=!!username!.trim();pvBuild()}
$('#cRand').onclick=()=>{const A=game.A!,keep: any={};for(const k of[...Object.keys(WEAR_DEF),'shovel','rod','cape','trail','plate','bg'])if(A[k]!==undefined)keep[k]=A[k];game.A={...randomApp(),...keep,username:A.username};
 const d=$('#cRand');d.classList.remove('roll');void d.offsetWidth;d.classList.add('roll');PV.vel=9;tapSound();applyA();renderCustom()};
$('#cDone').onclick=()=>{const u=(game.A!.username||'').trim()||game.P.username||'Islander';
 const{username,...app}=fixApp(game.A!);game.P.app=app;game.P.username=u;NET.saveSess();makeMe();save('customize',true);DB.op('Customization','upsert',{player_id:game.P.id,...app});
 closeCustom();NET.send({t:'look',app:game.P.app,name:game.P.username});if(cFirst)NET.send({t:'intro_done'});if(game.me!.c.tag)game.me!.c.tag.visible=true;
 if(cFirst){game.P.visited[game.island!.code]=true;save('first visit',true);toast('Welcome to '+game.island!.name+', '+u+'!');setTimeout(()=>toast(game.touchMode||matchMedia('(pointer:coarse)').matches?'Left thumb walks. Tap to act, the arrow button jumps':'WASD to walk, E to act, Space to jump'),1200);if(!game.P.metThomas)setTimeout(()=>{if(game.mode==='play'&&!game.P.metThomas)toast('There\'s a cat wandering about. Go and say hello!')},6500)}
 startPlay()};
function closeCustom(){$('#custom').classList.add('hide');PV.on=false;if(PV.c){PV.sc.remove(PV.c.g);PV.c=null}}
export function openCustom(first: boolean){cFirst=first;game.mode='custom';game.A={...fixApp({...game.P.app}),height:HEIGHT,username:game.P.username||''};
 side=first||!game.P.wNew.length?'body':game.P.wNew.some(w=>!w.startsWith('bg:'))?'outfit':'pass';game.cTab=0;game.cYaw=0;game.me!.c.g.rotation.y=0;
 $('#custom').classList.remove('hide');hideGameUI();pvInit();pvSize();PV.yaw=-.35;PV.vel=0;pvBuild();renderCustom();if(!PV.on){PV.on=true;pvLast=0;requestAnimationFrame(pvLoop)}}
