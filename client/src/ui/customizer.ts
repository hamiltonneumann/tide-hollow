/* The character creator (hamilton 2026-12-21). A new world opens straight into it, and the menu's "Customize
   character" opens it again later. Your islander stands on the left (drag to spin them), the dice in the corner
   rolls a random one, and the menu on the right has two sides: body (Body, Ears or Hair, Eyes, Mouth, Pattern,
   Palette) and outfit (the clothes you own and 3 starting colour palettes). Palettes are fixed strips of 3
   colours: more unlock as you play. */
import * as THREE from 'three';
import { game } from '../core/state';
import { buildChar, animChar } from '../entities/character';
import { addOutline, OL } from '../render/materials';
import { fixApp, HAIRS, SKIN, HAIRC, WEAR_DEF, WEAR, wearOf, randomApp, outfitPalOf, wearPal } from '../entities/appearance';
import { RACES, raceOf, EYES, OUTFIT_PALS, OUTFIT_START, BODY_START, HEIGHT } from '../entities/species';
import { buildHead, headKey, hiGeo } from '../entities/heads';
import { $, cap, esc } from '../core/util';
import { store } from '../save/store';
import { NET } from '../net/room';
import { startPlay, hideGameUI } from '../flow/flow';
import { save } from '../save/profile';
import { DB } from '../save/db';
import { wearIcon } from '../entities/emotes';
import { renderHUD } from '../net/party';
import { gp } from '../core/keys';
import { makeMe } from '../entities/player';
import { toast } from '../entities/critters';
import { tapSound } from '../audio/sound';

export let cFirst=false;
game.cTab=0;
game.cYaw=0;
game.A=null;
let side: 'body'|'outfit'='body';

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
function clay(g: THREE.Object3D){g.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl)return;o.material=clayOf(o.material,o.castShadow===false);const h=hiGeo(o.geometry);if(h)o.geometry=h})}
/** How big the menu's pictures are drawn: sharp on a retina screen, and never upscaled. */
const picSize=()=>Math.min(512,Math.round(192*Math.min(2.6,Math.max(1,devicePixelRatio||1)))/16)*16;
export function portrait(a: any,frame: Frame='cell',size=128,model=true){a=fixApp({...(a||{})});const key=headKey(a)+'|'+frame+size+(model?'m':'');if(PIC[key])return PIC[key];
 if(!HIR){HIR={r:new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),sc:new THREE.Scene(),cam:new THREE.PerspectiveCamera(30,1,.1,10)};HIR.r.setClearColor(0,0);
  /* the name plates' flat light */const toon=new THREE.Group();toon.add(new THREE.HemisphereLight('#ffffff','#d8cdbd',.62));const d=new THREE.DirectionalLight('#fffaf0',.42);d.position.set(1.5,2,3);toon.add(d);
  /* the menu's studio light: a warm key from the upper left, a cool fill, and a rim behind to lift the edges off the card */
  const studio=new THREE.Group();studio.add(new THREE.HemisphereLight('#ffffff','#a89fb4',.5));
  for(const[c,i,x,y,z]of[['#fff1e0',.68,-1.7,2.3,2.6],['#dfe6ff',.16,2.6,.2,1.6],['#ffffff',.42,.6,1.6,-3]]as[string,number,number,number,number][]){const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);studio.add(l)}
  HIR.sc.add(toon,studio);HIR.toon=toon;HIR.studio=studio}
 HIR.toon.visible=!model;HIR.studio.visible=model;
 const R=raceOf(a.race),tall=['rabbit','horse','mouse'].includes(R.k)||(R.k==='cat'&&a.ears===1);
 const g=new THREE.Group(),{shape,fm}=buildHead(a,{hi:model});g.add(shape);fm('n');if(model)clay(g);addOutline(g);g.rotation.y=frame==='face'?.08:.18;HIR.sc.add(g);
 const cam=HIR.cam as THREE.PerspectiveCamera;
 if(frame==='head'){cam.position.set(.22,.14,2.2);cam.lookAt(0,.02,0)}
 else if(frame==='face'){cam.position.set(.12,0,2.05);cam.lookAt(0,-.06,0)}
 else{const up=tall?.26:.1,d=tall?3.3:2.7;cam.position.set(.35,up+.12,d);cam.lookAt(0,up,0)}
 const w0=OL.w.value,a0=OL.asp.value;HIR.r.setSize(size,size);OL.w.value=frame==='head'?.045:model?.019:.03;OL.asp.value=1;
 HIR.r.render(HIR.sc,cam);const url=HIR.r.domElement.toDataURL();HIR.sc.remove(g);OL.w.value=w0;OL.asp.value=a0;return PIC[key]=url}
/* the menu's pictures are drawn a few at a time after the tab opens, so switching tabs never stalls */
const PQ: {id: string; run: ()=>string}[]=[],PID: Record<string, string>={};let pqOn=false,pidN=0;
const BLANK='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function lazyPic(a: any,frame: Frame){const S=picSize(),key=headKey(fixApp({...a}))+'|'+frame+S+'m';if(PIC[key])return`src="${PIC[key]}"`;
 const id=PID[key]||(PID[key]='p'+(++pidN));if(!PQ.some(q=>q.id===id))PQ.push({id,run:()=>portrait(a,frame,S,true)});
 if(!pqOn){pqOn=true;requestAnimationFrame(pump)}return`src="${BLANK}" data-pk="${id}"`}
function pump(){const t0=performance.now();while(PQ.length&&performance.now()-t0<14){const q=PQ.shift()!,url=q.run();document.querySelectorAll<HTMLImageElement>(`img[data-pk="${q.id}"]`).forEach(im=>{im.src=url;im.removeAttribute('data-pk')})}
 if(PQ.length)requestAnimationFrame(pump);else pqOn=false}
/** Name plates show a little portrait of the player's real head. */
export const headPic=(a: any)=>portrait(a,'head',128,false);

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
 const w0=OL.w.value,a0=OL.asp.value;OL.w.value=.0045;OL.asp.value=PV.asp||1;PV.r.render(PV.sc,PV.cam);OL.w.value=w0;OL.asp.value=a0}
{const cv=$('#cprev');let lx=0,lt=0;cv.addEventListener('pointerdown',e=>{PV.drag=true;lx=gp(e).x;lt=performance.now();PV.vel=0;cv.setPointerCapture(e.pointerId)});
 cv.addEventListener('pointermove',e=>{if(!PV.drag)return;const x=gp(e).x,n=performance.now(),dy=(x-lx)*.012;PV.yaw+=dy;PV.vel=dy/Math.max(.008,(n-lt)/1000);lx=x;lt=n});
 const up=()=>{if(!PV.drag)return;PV.drag=false;if(performance.now()-lt>90)PV.vel=0};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)}
addEventListener('resize',()=>{if(PV.on)pvSize()});

/* ---------- icons ---------- */
const sv=(b: string)=>`<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
const IC: Record<string, string>={
 body:sv('<circle cx="12" cy="8.5" r="4.5"/><path d="M4 21c.8-4.6 3.8-7 8-7s7.2 2.4 8 7"/>'),
 ears:sv('<path d="M5 20.5V9.5L6.5 3l4 4.2h3L17.5 3 19 9.5v11z"/><circle cx="9.5" cy="13" r=".9" fill="#3a2342"/><circle cx="14.5" cy="13" r=".9" fill="#3a2342"/>'),
 hair:sv('<path d="M5 15.5C4 9 7 4 12 4s8 5 7 11.5c-1.6-1.4-2.6-3.6-3-5.4-2.6 1.9-6.6 2.6-9.4 1.5-.3 1.6-.9 2.9-1.6 3.9z"/><path d="M7 15.5c.6 3 2.6 5 5 5s4.4-2 5-5"/>'),
 eyes:sv('<path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3" fill="#3a2342"/>'),
 mouth:sv('<circle cx="12" cy="12" r="9"/><path d="M7.5 13c1.2 2.3 2.8 3.4 4.5 3.4s3.3-1.1 4.5-3.4"/><path d="M10.6 9.2h2.8l-1.4 1.6z" fill="#3a2342"/>'),
 pattern:sv('<circle cx="12" cy="15.5" r="4" fill="#3a2342"/><circle cx="6" cy="10" r="2" fill="#3a2342"/><circle cx="9.5" cy="6" r="2" fill="#3a2342"/><circle cx="14.5" cy="6" r="2" fill="#3a2342"/><circle cx="18" cy="10" r="2" fill="#3a2342"/>'),
 palette:sv('<path d="M12 3a9 9 0 1 0 0 18c1.6 0 2.2-1 2.2-2s-1-1.6-1-2.6 1-2 2.5-2H18a3 3 0 0 0 3-3C21 6.8 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.3" fill="#ff6b5b"/><circle cx="10" cy="7" r="1.3" fill="#ffc93c"/><circle cx="14.5" cy="7" r="1.3" fill="#4d9bff"/>'),
 shirt:sv('<path d="M8.5 3.5 3 6.5l2 5 3-1.2V20.5h8V10.3l3 1.2 2-5-5.5-3c-.8 1.8-2 2.8-3.5 2.8s-2.7-1-3.5-2.8z"/>'),
 pants:sv('<path d="M6.5 3.5h11l1 17h-4.3L12 10.5l-2.2 10H5.5z"/>'),
 shoes:sv('<path d="M3 16V9.5h4.5l2 3 5.5 1c4 .6 6 2 6 3.8V18H3z"/><path d="M3 15.5h18"/>'),
 hat:sv('<path d="M5 16c0-6.2 3-9.5 7-9.5s7 3.3 7 9.5"/><path d="M2.5 16.5h19"/>'),
 face:sv('<circle cx="12" cy="12.5" r="8.5"/><path d="M5.6 6.8 5 2.8l4 2.2M18.4 6.8l.6-4-4 2.2"/><circle cx="9" cy="12" r="1" fill="#3a2342"/><circle cx="15" cy="12" r="1" fill="#3a2342"/><path d="M10 15.5c1.2 1 2.8 1 4 0"/>'),
 dice:'<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4" fill="#fff"/><g fill="#3a2342" stroke="none"><circle cx="8.6" cy="8.6" r="1.6"/><circle cx="15.4" cy="8.6" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="8.6" cy="15.4" r="1.6"/><circle cx="15.4" cy="15.4" r="1.6"/></g></svg>',
 lock:sv('<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/>')};
$('#cRand').innerHTML=IC.dice;$('#cmBody').innerHTML=IC.face;$('#cmOutfit').innerHTML=IC.shirt;

/* ---------- the menu ---------- */
interface Tab { k: string; n: string; icon: string }
function tabs(): Tab[]{const human=raceOf(game.A!.race).k==='human';
 if(side==='outfit')return[{k:'shirt',n:'Tops',icon:'shirt'},{k:'pants',n:'Bottoms',icon:'pants'},{k:'shoes',n:'Shoes',icon:'shoes'},{k:'hat',n:'Hats',icon:'hat'},{k:'ocol',n:'Colours',icon:'palette'}];
 return[{k:'race',n:'Body',icon:'body'},human?{k:'hair',n:'Hair',icon:'hair'}:{k:'ears',n:raceOf(game.A!.race).k==='chicken'?'Comb':'Ears',icon:'ears'},{k:'eyes',n:'Eyes',icon:'eyes'},{k:'mouth',n:human?'Mouth':'Nose & mouth',icon:'mouth'},
  ...(human?[]:[{k:'pattern',n:'Pattern',icon:'pattern'}]),{k:'pal',n:'Palette',icon:'palette'}]}
const strip=(p: string[],on: boolean,attrs: string)=>`<button class="pal3 ${on?'on':''}" ${attrs}>${p.map(c=>`<i style="background:${c}"></i>`).join('')}</button>`;
const locked=(n: number,cls='')=>`<i class="ccell lock ${cls}" title="Unlocks as you play">${IC.lock}</i>`.repeat(n);
const cell=(img: string,label: string,on: boolean,k: string,v: string|number)=>`<button class="ccell ${on?'on':''}" data-k="${k}" data-v="${v}" aria-label="${esc(label)}"><i class="cpic"><img alt="" ${img}></i><span>${esc(label)}</span></button>`;
function renderCustom(){const A=game.A!,R=raceOf(A.race),T=tabs();if(game.cTab>=T.length)game.cTab=0;const tab=T[game.cTab];
 $('#cmBody').classList.toggle('on',side==='body');$('#cmOutfit').classList.toggle('on',side==='outfit');
 $('#ctabs').innerHTML=T.map((t,i)=>`<button class="ctab ${i===game.cTab?'on':''}" data-tab="${i}" aria-label="${t.n}" title="${t.n}">${IC[t.icon]}${t.k in WEAR&&side==='outfit'&&game.P.wNew.some(w=>w.startsWith(t.k+':'))?'<i class="nb"></i>':''}</button>`).join('');
 $('#cname').textContent=tab.n;let h='';const set=(k: string,i: number)=>({...A,[k]:i});
 if(tab.k==='race')h=`<div class="cgrid g5">${RACES.map(r=>cell(lazyPic({...A,race:r.k,ears:0,pattern:0,pal:0},'cell'),r.n,A.race===r.k,'race',r.k)).join('')}</div>`;
 else if(tab.k==='ears')h=`<div class="cgrid g3">${R.ears.map((n,i)=>cell(lazyPic(set('ears',i),'cell'),n,A.ears===i,'ears',i)).join('')}</div>`;
 else if(tab.k==='hair')h=`<div class="cgrid g4">${HAIRS.map(o=>cell(lazyPic({...A,hair:o},'cell'),o==='none'?'No hair':cap(o),A.hair===o,'hair',o)).join('')}</div>`;
 else if(tab.k==='eyes')h=`<div class="cgrid g5">${EYES.map((n,i)=>cell(lazyPic(set('eyes',i),'face'),n,A.eyes===i,'eyes',i)).join('')}</div>`;
 else if(tab.k==='mouth')h=`<div class="cgrid g3">${R.mouths.map((n,i)=>cell(lazyPic(set('mouth',i),'face'),n,A.mouth===i,'mouth',i)).join('')}</div>`;
 else if(tab.k==='pattern')h=`<div class="cgrid g3">${R.patterns.map((p,i)=>cell(lazyPic(set('pattern',i),'cell'),p.n,A.pattern===i,'pattern',i)).join('')}</div>`;
 else if(tab.k==='pal'){if(R.k==='human')h=`<div class="crow"><span>Skin tone</span><div class="sws">${SKIN.map(c=>`<button class="sw ${A.skin===c?'on':''}" style="background:${c}" data-k="skin" data-v="${c}" aria-label="Skin tone ${c}"></button>`).join('')}</div></div>`+
   `<div class="crow"><span>Hair colour</span><div class="sws">${HAIRC.map(c=>`<button class="sw ${A.hairC===c?'on':''}" style="background:${c}" data-k="hairC" data-v="${c}" aria-label="Hair colour ${c}"></button>`).join('')}</div></div>`;
  else h=`<div class="pals">${R.pals.slice(0,BODY_START).map((p,i)=>strip(p,A.pal===i,`data-k="pal" data-v="${i}" aria-label="Palette ${i+1}"`)).join('')}${locked(3,'pal3')}</div><p class="cnote">Your main colour, markings and accent. More palettes unlock as you play.</p>`}
 else if(tab.k==='ocol'){const cur=outfitPalOf(A);h=`<div class="pals">${OUTFIT_PALS.slice(0,OUTFIT_START).map((p,i)=>strip(p,cur===i,`data-k="opal" data-v="${i}" aria-label="Outfit colours ${i+1}"`)).join('')}${locked(3,'pal3')}</div><p class="cnote">Top, bottoms and shoes. More palettes unlock as you play.</p>`}
 else{const k=tab.k,own=(game.P.ward[k]||[WEAR_DEF[k]]).filter(o=>WEAR[k][o]),cur=wearOf(A,k),col=(k==='shirt'?A.topC:k==='pants'?A.botC:k==='shoes'?A.shoeC:'')||'#fbf6ec';
  h=`<div class="cgrid g4">${own.map(o=>`<button class="ccell wc ${cur===o?'on':''}" data-k="${k}" data-v="${o}" aria-label="${WEAR[k][o]}">${wearIcon(k,o,col)}<span>${WEAR[k][o]}</span>${game.P.wNew.includes(k+':'+o)?'<i class="nb"></i>':''}</button>`).join('')}${locked(Math.max(2,8-own.length))}</div><p class="cnote">You start with the basics. Find more clothes as you play.</p>`}
 $('#crows').innerHTML=h;$('#crows').scrollTop=0;bar()}
/* the blue scroll bar: always there, so you can see when there's more below */
function bar(){const s=$('#crows'),t=$('#cthumb'),tr=$('#cbar'),H=tr.clientHeight,k=s.clientHeight/Math.max(1,s.scrollHeight),th=Math.max(28,H*Math.min(1,k));
 t.style.height=th+'px';t.style.transform=`translateY(${(s.scrollHeight>s.clientHeight?s.scrollTop/(s.scrollHeight-s.clientHeight):0)*(H-th)}px)`;tr.classList.toggle('full',k>=.999)}
$('#crows').addEventListener('scroll',bar,{passive:true});addEventListener('resize',()=>{if(game.mode==='custom')bar()});
{const t=$('#cthumb');let y0=0,s0=0;t.addEventListener('pointerdown',e=>{y0=gp(e).y;s0=$('#crows').scrollTop;t.setPointerCapture(e.pointerId);t.dataset.drag='1'});
 t.addEventListener('pointermove',e=>{if(!t.dataset.drag)return;const s=$('#crows'),H=$('#cbar').clientHeight-t.clientHeight;if(H>0)s.scrollTop=s0+(gp(e).y-y0)/H*(s.scrollHeight-s.clientHeight)});
 t.addEventListener('pointerup',()=>{delete t.dataset.drag})}
$('#ctabs').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-tab]');if(b){game.cTab=+b.dataset.tab!;tapSound();renderCustom()}});
const goSide=(s: 'body'|'outfit')=>{if(side===s)return;side=s;game.cTab=0;tapSound();renderCustom()};
$('#cmBody').onclick=()=>goSide('body');$('#cmOutfit').onclick=()=>goSide('outfit');
$('#crows').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-k][data-v]');if(!b)return;const A=game.A!,k=b.dataset.k!,v=b.dataset.v!;
 if(k==='race'){if(A.race===v)return;A.race=v;A.ears=0;A.pattern=0;A.pal=0}/* a new animal starts from its first ears, pattern and palette */
 else if(k==='opal')wearPal(A,+v);
 else if(['ears','eyes','mouth','pattern','pal'].includes(k))A[k]=+v;else A[k]=v;
 {const j=game.P.wNew.indexOf(k+':'+v);if(j>=0){game.P.wNew.splice(j,1);store.set('th_player',game.P);renderHUD()}}
 tapSound();applyA();const st=$('#crows').scrollTop;renderCustom();$('#crows').scrollTop=st;bar()});
/** Puts the look being made on your islander, here and out on the island. */
export function applyA(){const A=game.A!;fixApp(A);const{username,...app}=A;app.pack=game.P.pack||null;game.P.app=app;const keep=game.P.username;game.P.username=username!.trim()||' ';makeMe();game.P.username=keep;if(game.me!.c.tag)game.me!.c.tag.visible=!!username!.trim();pvBuild()}
$('#cRand').onclick=()=>{const A=game.A!,keep: any={};for(const k of Object.keys(WEAR_DEF))keep[k]=A[k];game.A={...randomApp(),...keep,username:A.username};
 const d=$('#cRand');d.classList.remove('roll');void d.offsetWidth;d.classList.add('roll');PV.vel=9;tapSound();applyA();renderCustom()};
$('#cDone').onclick=()=>{const u=(game.A!.username||'').trim()||game.P.username||'Islander';
 const{username,...app}=fixApp(game.A!);game.P.app=app;game.P.username=u;NET.saveSess();makeMe();save('customize',true);DB.op('Customization','upsert',{player_id:game.P.id,...app});
 closeCustom();NET.send({t:'look',app:game.P.app,name:game.P.username});if(cFirst)NET.send({t:'intro_done'});if(game.me!.c.tag)game.me!.c.tag.visible=true;
 if(cFirst){game.P.visited[game.island!.code]=true;save('first visit',true);toast('Welcome to '+game.island!.name+', '+u+'!');setTimeout(()=>toast(game.touchMode||matchMedia('(pointer:coarse)').matches?'Left thumb walks. Tap to act, the arrow button jumps':'WASD to walk, E to act, Space to jump'),1200)}
 startPlay()};
function closeCustom(){$('#custom').classList.add('hide');PV.on=false;if(PV.c){PV.sc.remove(PV.c.g);PV.c=null}}
export function openCustom(first: boolean){cFirst=first;game.mode='custom';game.A={...fixApp({...game.P.app}),height:HEIGHT,username:game.P.username||''};
 side=!first&&game.P.wNew.length?'outfit':'body';game.cTab=0;game.cYaw=0;game.me!.c.g.rotation.y=0;
 $('#custom').classList.remove('hide');hideGameUI();pvInit();pvSize();PV.yaw=-.35;PV.vel=0;pvBuild();renderCustom();if(!PV.on){PV.on=true;pvLast=0;requestAnimationFrame(pvLoop)}}
/* the drifting palm trees behind it all */
{const leaf='M0 0q10-13 27-9q4 1 6 4q-17-3-33 5z',palm=(x: number,y: number,s: number)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 38q-4-19 4-36l5 1.5q-7 17-3.5 34.5z"/>${[-160,-120,-70,-25,15].map(r=>`<path transform="translate(2 3) rotate(${r})" d="${leaf}"/>`).join('')}<circle cx="0" cy="6" r="2.6"/><circle cx="4.5" cy="6.5" r="2.4"/></g>`;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><g fill="#c4dcbb">${palm(38,40,1)}${palm(118,118,.85)}</g></svg>`;
 $('#custom').style.setProperty('--palms',`url("data:image/svg+xml,${encodeURIComponent(svg)}")`)}
