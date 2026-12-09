// Tidehollow game client.
// Moved out of index.html in the TypeScript migration (phase 1). Shared helpers now live in core/ and save/.
// Type checking is off for this file until it is split into modules (phase 2);
// each new module under src/ is checked.
// @ts-nocheck
import * as THREE from 'three';
import { $, $$, clamp, lerp, esc, cap, mulberry, hash, pick, newCode, uid } from './core/util';
import { store } from './save/store';
import { game } from './core/state';
import { checkHealth, apiCall, ApiError, roomUrl } from './net/http';
import { OL, olMat, addOutline, tm, SPH, mesh, clearGroup, feltCanvas } from './render/materials';
import { initStage, stage } from './render/stage';
import { gW, gH } from './core/screen';
import { sticks } from './core/input';
import { MAPW, MAPH, MW, MH, MK, mapLook } from './ui/map';
import { GN, GO, unpackGround } from './world/ground';
import { ROOM, HALLR, dockW, shapeF, DOCK_L, dockUV, onDock, onRamp, G_SEA, G_SAND, G_GRASS, G_PATH, G_COBBLE, LV_Y, G, gIdx, gCell, GS, FN, FW, pondF, isPond, landY, groundY, near, SWIM_AT, SWIM_MAX, isSwim, bridgeDeck, bridgeY } from './world/terrain';
import { WX_T, wxNow as wxNowAt } from './world/weather';
import { encodeMove, encodeFx, decodeBinary, parseMessage, closeReasonText } from './net/protocol';
import { view } from './camera/view';
import { OPT, HAIRS, HAIR_OLD, SKIN, HAIRC, CLOTH, CUS, WEAR, WEAR_DEF, wearOf, fixApp, randomApp } from './entities/appearance';
import { charHooks, wrapBuilders, HR, TW, TH, TD, EXX, EXY, EXZ, sgn, toyGeo, TOYG, toyG, FACES, faceTex, EXPR, applyFace, FACEG, smh, prof, hairShell, hairPt, HAIRP, buildHair, buildChar, buildOld, animChar, EMOTES, REACTS, REACT_NAME, ITEM_ID, ID_ITEM, startAct, HQ0, HQ1, HQ2, HQI, HE, HV0, HV1, HV2, HUP, holdCamera, idleOff, idleOn, poseChar, itemMesh, BUILDS, heldOf, hardHat, setHat, setHeld, SIT_LIFT } from './entities/character';
import { camHooks, sm, V2, SH, shotClear, shotAt, shotsMake, titleCam, camF, CL, camT, camL, QM, V3, V4, fadeOn, FADE_LO, FADE_T, fadeStart, fadeEnd, fadeApply, objCands, inTheWay, updateFade, updateCam, dragging, seatCam, CM, camMods, roomCam, hallCam } from './camera/camera';
import { sndHooks, audio, SND, sndOn, RX, sndRender, sndBank, sfx, sfxFlush, groundKind, sfxVol, rr, stepSound, jumpSound, landSound, doorSound, shutterSound, tapSound, gibberish, placeSound, AMB, ambTick } from './audio/sound';
import { FB, FC, fPut, fGrain, fCanvas, FFM, furnMat, furnTexture, FURN, placeFurn } from './render/furniture';
import { PERMIT, PLACE_WALK, pmOn, pmDown, pm, pmUp, updatePathHL, isPermit, pathCell, permitAt, openTown, permitAct, permitHint, tGhost, civicGround, saveLocalCivic, renderGround, plantTree, treeAt, tKey, dropTree, replanThomas, applyTrees, PERMITS, pmMove, twView, renderPermits, renderCons } from './world/permits';
import { R, cam, scene, cv, hemi, sun, lamp, PR_MAX } from './render/scene';
import { makePlot } from './render/plot';
import { isIslander, townhallMesh } from './world/townhall';
import { haptic } from './ui/tactile';
import { localSrv } from './net/offline';
import { canRot, rotateBuild, hpDown, hpUp, hpConfirm, cancelHousePlace, startHousePlace, renderRot, vacantHome, updateHouses, houseMesh, decoMailbox, removeHouse, addHouse, placeMyMailbox, houseKey } from './world/houses';
import { roleOf, myId, ROLE_NAME, isAdminMe, mayorNeedsTH, srv, mayorSuit, mayorNeedsHouse, setRoles, onWorld, roles, allHomes, NPCS, upsertMember, nameOfId, renderNpcHomes, houseOk } from './town/roles';
import { buildMailbox, standUp, roomClamp, homeDoorNear, HALL_BOARD_Z, HALL_DESK, seatNear, mailbox, snap, openMailbox, enterHome, openBoard, sitAt, askEnter, openPhotos, roomOf, checkMail, botRoomVis, leaveHome, updateCamera, updateMailbox, roomTick, capturePhoto, buildHall, enterNow, renderBoard } from './world/rooms';
import { updateSwimFx } from './render/ripples';
import { intro, updateIntro } from './flow/intro';
import { leaveIsland, loadIsland, loadTitleTown, enter } from './flow/titletown';
import { startPlay, hideGameUI, showTitle } from './flow/flow';
import { NET } from './net/room';
import { headPic, openCustom } from './ui/customizer';
import { openModal, closeModals } from './ui/modals';
import { ICON } from './ui/icons';
import { pathHL, fenceBarShow } from './world/fence';
import { OBJ_OF, OBJS, objTick } from './world/objects';
import { hallBot, hallMe, hallThomas, updateHall } from './town/meeting';
import { mapMesh, mapTapAt, closeMap, mapTool, updateMap, updateMarker } from './ui/islandmap';
import { DESK } from './ui/icons';

Object.assign(charHooks,{jumpSound,landSound,stepSound,kickUp,spark,floatAt,mapMesh});Object.defineProperty(charHooks,'PERMIT',{get:()=>PERMIT});/* characters use these (entities/character.ts) */
const NAME1=['Coral','Sunny','Mango','Pebble','Breezy','Lagoon','Marigold','Driftwood','Cocoa','Seashell','Papaya','Honey'];
const NAME2=['Cove','Key','Isle','Atoll','Haven','Reef','Shore','Bay'];
export const FRIENDS=['Pipkin','Marlo','Tansy','Bex','Juno','Kit','Ollie','Wren','Moss','Indy','Fennel','Saffi'];
export const islandName=r=>pick(r,NAME1)+' '+pick(r,NAME2);

/* ---------- appearance options ---------- */

/* hamilton: one Clothes tab, each piece a picture grid like the hair, its colours right under it */
/* clothing (hamilton 2026-12-07): styles are unlocked by playing; what you own shows in the Wardrobe tab. Colours stay free */

// Everyone shares the same eyes, nose and smile now: only boy/girl, hair, height and colours are chosen. Older looks default to boy.

/* ---------- Sheets stub ---------- */
export const DB={log:store.get('th_log',[]),
 op(sheet,action,row){this.log.unshift({t:new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit',second:'2-digit'}),sheet,action,row});this.log.length=Math.min(this.log.length,40);store.set('th_log',this.log)},
 islands(){return store.get('th_islands',{})},
 putIsland(is){const all=this.islands();all[is.code]=is;store.set('th_islands',all)},
 dropIsland(code){const all=this.islands();delete all[code];store.set('th_islands',all);const tw=store.get('th_town',null);if(tw&&tw.code===code){store.set('th_town',null);if(game.island&&game.island.title&&game.island.code===code)game.island=null}},
 createIsland(name,owner){const code=newCode();const is={code,name,seed:hash(code),owner,created:Date.now(),items:[]};this.putIsland(is);this.op('Islands','append',{island_code:code,name,owner_id:owner,seed:is.seed});return is},
 getIsland(code){const all=this.islands();this.op('Islands','lookup',{island_code:code});return all[code]||null},
 saveIsland(is,why){this.putIsland(is);this.op('Islands','update',{island_code:is.code,items:is.items.length,why})},
 savePlayer(p,why){store.set('th_player',p);this.op('Players','upsert',{player_id:p.id,username:p.username,level:p.level,why})},
 session(code,action,who){this.op('Sessions',action,{island_code:code,player:who})}
};

/* ---------- player profile ---------- */
game.roomG=null;game.indoor=null;
/* the town hall's own room (hamilton 2026-12-07): bigger, taller, with a permit desk inside. RM is whichever room you're in */
game.hallCols=[];game.hallG=null;game.RM=ROOM;/* inside a home: see the room code below */
game.P=store.get('th_player',null);
if(!game.P||!game.P.app){game.P={id:uid(),username:'',app:randomApp(),level:1,xp:0,visited:{},created:Date.now()};store.set('th_player',game.P)}
delete game.P.bag;game.P.visited=game.P.visited||{};fixApp(game.P.app);game.P.ward=game.P.ward||{shirt:['tee'],pants:['pants'],shoes:['sneakers'],hat:['none']};game.P.wNew=game.P.wNew||[];
/* 2 pockets you always have, plus 4 backpack slots once you wear a backpack (P.pack). null = empty */
export const POCKETS=2,INV_N=6;
{const ok=k=>k==='axe'||k==='camera'||k==='map'||k==='backpack';let inv=Array.isArray(game.P.inv)?game.P.inv.slice(0,INV_N).map(k=>ok(k)?k:null):[];while(inv.length<INV_N)inv.push(null);
 if((game.P.invV|0)<4){/* 2026-12-06: everyone starts over with empty pockets and gets the starter backpack from Thomas */inv=inv.map(()=>null);game.P.pack=null;game.P.metThomas=false;game.P.gotKit=false;game.P.tipN=0;game.P.thomasQ=[];game.P.invV=4}game.P.inv=inv}
/* world reset (hamilton 2026-12-06): every island, kit and item starts over; your account, looks, level, friends and photos stay */
const WORLD_EPOCH=2;if(store.get('th_world',1)!==WORLD_EPOCH){store.set('th_islands',{});store.set('th_town',null);game.P.kits={};game.P.kitCode=null;game.P.inv=Array(INV_N).fill(null);game.P.pack=null;game.P.packInv=null;game.P.metThomas=false;game.P.gotKit=false;game.P.thomasQ=[];game.P.newI=[];game.P.tipN=0;game.P.visited={};store.set('th_player',game.P);store.set('th_world',WORLD_EPOCH)}
if(game.P.app)game.P.app.pack=game.P.pack||null;
game.P.eq=null;/* you always arrive on an island empty-handed */
export const need=l=>Math.round(30*Math.pow(l,1.35));
let lastSave=0;
export function save(why,force){NET.stats();const n=Date.now();if(force||n-lastSave>6000){DB.savePlayer(game.P,why);lastSave=n}else store.set('th_player',game.P)}
// Always sideways: a portrait touch screen turns the whole game 90 degrees, so it plays the same as landscape.
// iPhone home-screen app: iOS reports a viewport one status bar too short while the page is drawn from the very top,
// which left a blank strip and put the clock under the status bar. There the screen size is the truth.
const IOS_APP=navigator.standalone===true;game.VW=innerWidth;game.VH=innerHeight;
function measure(){let w=innerWidth,h=innerHeight;const v=window.visualViewport;if(v){w=Math.max(w,Math.round(v.width));h=Math.max(h,Math.round(v.height))}
 /* iOS Safari: the toolbars float over the page, so fill the large viewport (behind them) instead of leaving a bar */
 if(!IOS_APP){const L=document.getElementById('lvh');if(L){w=Math.max(w,L.offsetWidth);h=Math.max(h,L.offsetHeight)}}
 if(IOS_APP){const a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height);if(h>=w){w=Math.max(w,a);h=Math.max(h,b)}else{w=Math.max(w,b);h=Math.max(h,a)}}game.VW=w;game.VH=h}
view.baseFov=42;game.ROT=false;game.SAFE_T=0;
function resize(){const H=document.documentElement,st=H.style;
 measure();game.ROT=false;H.classList.toggle('portrait',game.VH>game.VW&&(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0));/* portrait phones get the Turn your phone card instead of a turned game */
 const cs=getComputedStyle($('#safe')),sa=[cs.paddingTop,cs.paddingRight,cs.paddingBottom,cs.paddingLeft];
 if(IOS_APP&&game.ROT)sa[0]=Math.max(parseFloat(sa[0])||0,54)+'px';// keep clear of the status bar (now on the game's left edge)
 const[t,r,b,l]=game.ROT?[sa[1],sa[2],sa[3],sa[0]]:sa;// game top/right/bottom/left = screen right/bottom/left/top when turned
 st.setProperty('--st',t);game.SAFE_T=parseFloat(t)||0;st.setProperty('--sr',r);st.setProperty('--sb',b);st.setProperty('--sl',l);
 st.setProperty('--sw',game.VW+'px');st.setProperty('--gw',gW()+'px');st.setProperty('--gh',gH()+'px');H.classList.toggle('short',gH()<=430);
 R.setSize(gW(),gH());OL.w.value=4/gH();OL.asp.value=gW()/gH();cam.aspect=gW()/gH();view.baseFov=cam.aspect<1.2?55:42;cam.fov=view.baseFov;cam.updateProjectionMatrix()}
addEventListener('resize',resize);window.visualViewport&&visualViewport.addEventListener('resize',resize);setInterval(()=>{const w=game.VW,h=game.VH;measure();if(w!==game.VW||h!==game.VH)resize()},1000);// iOS doesn't always fire resize after a turn
addEventListener('orientationchange',()=>setTimeout(resize,150));resize();
// iPhone: no double-tap zoom, pinch zoom, long-press callouts or text highlighting outside text boxes
const isField=t=>t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA');
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('dblclick',e=>e.preventDefault());
document.addEventListener('selectstart',e=>{if(!isField(e.target))e.preventDefault()});
document.addEventListener('contextmenu',e=>{if(!isField(e.target))e.preventDefault()});
document.addEventListener('touchstart',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
{let lastEnd=0;document.addEventListener('touchend',e=>{const n=e.timeStamp;if(n-lastEnd<350&&!isField(e.target)&&!e.target.closest('button,#crows'))e.preventDefault();lastEnd=n},{passive:false})}

/* ---------- character ---------- */

/* ---------- islander build (2026-12-06): soft toy head with a printed face, short sweater body, sneakers ---------- */

/* everyone shares the same eyes, nose and smile; girls add one lash at the outer corner of each eye */

/* printed faces: n normal, grin (camera), happy ^^ + grin, soft ^^ + smile, sleep closed + little o, meh half-lidded + flat mouth, oops squeezed > < + wobbly mouth, wow round eyes + o */

/* which face goes with which emote or town hall reaction */

/* ---------- hair (2026-12-06): every style is a shell around the toy head, cut to its own outline, plus a few extra pieces ---------- */

/* profile: how far down (theta, 0 = crown, 1.57 = eye line, 2.3 = chin) the hair reaches at each angle a round the head (0 = front, ±π = back) */

/* point on the hair surface at angle a round the head and height th */

/* ---------- poses: jumps, swings, emotes ---------- */

/* the raised camera sits level between both hands, just in front of the face, lens pointing ahead */

/* idle (hamilton: bigger idle in the arms and body): a slow breath that lifts the chest and swings the arms out a little, plus a lazy weight shift side to side. Added on top of the pose each frame and taken off again first, so nothing drifts */

/* ---------- held items ---------- */

/* builder mode (hamilton 2026-12-07): any permit or building in hand shows as a hammer (a shovel for the shovel permit) plus a yellow hard hat, so others can see you're building */

/* ---------- island ---------- */
export const islandG=new THREE.Group();scene.add(islandG);
export let wake=new THREE.Vector2();game.DOCK0=null;game.dockG=null;game.colliders=[];game.trees=[];game.S={a:0,b:0,c:0};game.dock=null;

function blob(r,h,mat){const geo=new THREE.CylinderGeometry(r,r*1.05,h,120,1);const p=geo.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);if(Math.hypot(x,z)>.01){const f=shapeF(Math.atan2(z,x));p.setX(i,x*f);p.setZ(i,z*f)}}geo.computeVertexNormals();return mesh(geo,mat,false)}
/* the sea (hamilton 2026-12-07: "make it feel like water, alive"): lighter over shallows, little drifting glints, a foam line that breathes where it meets land (ponds too) */
const WU={uT:{value:0},uH:{value:null},uOn:{value:0}};
const water=(()=>{const g=new THREE.PlaneGeometry(320,320,1,1);g.rotateX(-Math.PI/2);const mt=new THREE.MeshToonMaterial({color:0x26c6da});
 mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,WU);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vW;uniform float uT,uOn;uniform sampler2D uH;
float wh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 hu=(vW+${GO}.)/${GN}.;float eg=min(min(hu.x,1.-hu.x),min(hu.y,1.-hu.y));float inG=smoothstep(0.,.12,eg)*uOn;/* fades out toward the edge of the height map: no hard line in the open sea */
  float hg=texture2D(uH,(clamp(hu,0.,1.)*${FN}.+.5)/${FW}.).r*2.-1.5;float dep=mix(3.,-.45-hg,inG);
  float n1=wn(vW*.18+vec2(uT*.05,uT*.03)),n2=wn(vW*.55-vec2(uT*.11,-uT*.07));
  float sh=smoothstep(1.1,.0,dep);diffuseColor.rgb*=mix(vec3(.9+n1*.12),vec3(1.25,1.2,1.06),sh*.65);
  float gl=sin(vW.x*1.3+uT*1.4+n2*6.)*sin(vW.y*1.1-uT*1.1+n1*7.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),smoothstep(.9,.97,gl)*.45*(1.-sh*.5));
  float fl=.1+.07*sin(uT*1.25+n2*4.);float fo=smoothstep(.05,0.,abs(dep-fl))*.85+smoothstep(.06,.0,dep);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),clamp(fo,0.,1.)*inG*(.6+.4*n2));`)};
 const m=new THREE.Mesh(g,mt);m.position.y=-.45;m.receiveShadow=true;scene.add(m);return m})();
/* the dock (hamilton 2026-12-07: movable with the shovel): dock = {x,z} its land end, rot = which way it points out to sea. u runs along it, v across */

export function setDockPose(d){game.dock=d?{x:d.x,z:d.z,rot:d.rot||0,c:Math.cos(d.rot||0),s:Math.sin(d.rot||0)}:null}

/* ---------- the grid world (hamilton 2026-12-06: "more or less completely editable") ----------
   GN x GN cells of 1 m, cell (i,j) covers x in [i-GO, i-GO+1), z in [j-GO, j-GO+1).
   G.t = ground: 0 sea, 1 sand, 2 grass, 3 path. G.lv = level: -1 sea floor, 0 beach, 1 lawn (more later).
   Corner heights are the average of the cells around them, so slopes come for free and every slope cell is a real cell. */

export function gType(x,z){const k=gCell(x,z);return k<0?G_SEA:G.t[k]}
function makeGrid(){for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){const x=i-GO+.5,z=j-GO+.5,d=Math.hypot(x,z),f=shapeF(Math.atan2(z,x)),k=j*GN+i;
  const t=d<28*f?G_GRASS:d<37*f?G_SAND:G_SEA;G.t[k]=G.base[k]=t;G.lv[k]=t===G_GRASS?1:t===G_SAND?0:-1;
  /* untouched cells keep a soft edge value from the island's shape, so the coast and the lawn edge stay smooth curves instead of 1 m stairs */
  G.gs[k]=clamp(.5+(28*f-d)/1.4,0,1);(G.gs0=G.gs0||new Float32Array(GN*GN))[k]=G.gs[k];G.ss[k]=clamp(.5+(d-37*f)/1.6,0,1);G.y[k]=.25*G.gs[k]-1.1*G.ss[k]}G.ss0=G.ss.slice();G.y0=G.y.slice();G.lv0=G.lv.slice();G.wKey='';gHeights()}
/* an edited cell is hard-edged: its own type and level, no soft blend */
export function gSet(k,t,lv){G.t[k]=t;if(lv!=null)G.lv[k]=lv;G.gs[k]=t===G_GRASS?1:0;G.ss[k]=t===G_SEA?1:0;G.y[k]=LV_Y(G.lv[k])}

const isPondK=k=>G.t[k]===G_SEA&&G.base[k]!==G_SEA;
/* soft value noise, so pond shores wander instead of following the 1 m grid */
const vh=(i,j)=>{const n=Math.sin(i*127.1+j*311.7)*43758.5453;return n-Math.floor(n)};
function vnoise(x,z){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return lerp(lerp(vh(i,j),vh(i+1,j),a),lerp(vh(i,j+1),vh(i+1,j+1),a),b)}
/* pond field: a soft blob around every water cell, summed, so ponds come out as rounded shapes, not 1 m squares */
/* next to a pond the real sea counts too, so water painted on the beach joins the sea with no ridge left at the old coastline */
function gHeights(){const W=GN+1;let any=false;for(let k=0;k<GN*GN;k++){const p=isPondK(k);G.pd[k]=p?255:0;if(p)any=true}
 /* corner heights: the average of the land cells around them (a pond cell doesn't drag its banks down: the pond field below carves it) */
 for(let j=0;j<=GN;j++)for(let i=0;i<=GN;i++){let s=0,n=0,m=0,ms=0;for(const[a,b]of[[i-1,j-1],[i,j-1],[i-1,j],[i,j]]){const k=gIdx(a,b);const y=k<0?-1.1:G.y[k];if(k>=0&&isPondK(k)){m++;continue}s+=y;n++}G.hv[j*W+i]=n?s/n:-1.1}
 for(let j=0;j<=FN;j++)for(let i=0;i<=FN;i++){const x=i/GS-GO,z=j/GS-GO,fx=i/GS,fz=j/GS,a=Math.min(Math.floor(fx),GN-1),b=Math.min(Math.floor(fz),GN-1),u=fx-a,v=fz-b,h=G.hv;
  let y=lerp(lerp(h[b*W+a],h[b*W+a+1],u),lerp(h[(b+1)*W+a],h[(b+1)*W+a+1],u),v);
  if(any){const f=pondF(x,z);if(f>.02){const n=(vnoise(x*.9,z*.9)-.5)*.5+(vnoise(x*2.3+9.3,z*2.3+4.1)-.5)*.22,t=clamp((f+n-.04)/.95,0,1);
   /* a shelf: the bank eases down to just under the waterline, then drops to the pond floor */y=t<.4?lerp(y,-.3,sm(t/.4)):lerp(-.3,-1.3,sm((t-.4)/.6))}}
  G.hf[j*FW+i]=y}
 if(G.htex){const d=G.htex.image.data;for(let n=0;n<FW*FW;n++)d[n*4]=Math.round(clamp((G.hf[n]+1.5)/2,0,1)*255);G.htex.needsUpdate=true}
 if(G.ptex)G.ptex.needsUpdate=true}
/* painted water (hamilton 2026-12-07): those cells sink to the sea floor and the sea shows through; reshape the ground mesh when the set of water cells changes */
export function gReshape(){const geo=G.mesh&&G.mesh.geometry;gHeights();if(!geo)return;const ps=geo.attributes.position;for(let n=0;n<ps.count;n++){const i=Math.round((ps.getX(n)+GO)*GS),j=Math.round((ps.getZ(n)+GO)*GS);ps.setY(n,G.hf[j*FW+i])}ps.needsUpdate=true;geo.computeVertexNormals()}

/* the splat: one texel per cell, r = grass, g = path. Read with soft blending in the ground shader, so edges come out round, never blocky */
export function gPaint(){if(!G.splat)G.splat=new Uint8Array(GN*GN*4);const d=G.splat;for(let k=0;k<GN*GN;k++){const t=G.t[k];d[k*4]=Math.round(G.gs[k]*255);d[k*4+1]=t===G_PATH?255:0;d[k*4+2]=isPondK(k)?0:Math.round(G.ss[k]*255);d[k*4+3]=t===G_COBBLE?255:0}/* a path keeps the ground under it (grass or sand), so lifting it gives that back */
 if(G.tex)G.tex.needsUpdate=true}
const WXCS=Array.from({length:8},()=>new THREE.Vector3(0,0,.001));let WXU=null;
function makeTerrain(){gPaint();if(!G.htex){G.htex=new THREE.DataTexture(new Uint8Array(FW*FW*4),FW,FW,THREE.RGBAFormat);G.htex.magFilter=G.htex.minFilter=THREE.LinearFilter;WU.uH.value=G.htex;WU.uOn.value=1}gHeights();G.tex=new THREE.DataTexture(G.splat,GN,GN,THREE.RGBAFormat);G.tex.magFilter=G.tex.minFilter=THREE.LinearFilter;G.tex.needsUpdate=true;
 G.ptex=new THREE.DataTexture(G.pd,GN,GN,THREE.LuminanceFormat);G.ptex.magFilter=G.ptex.minFilter=THREE.LinearFilter;G.ptex.needsUpdate=true;
 const geo=new THREE.PlaneGeometry(GN,GN,FN,FN);geo.rotateX(-Math.PI/2);const ps=geo.attributes.position,uv=geo.attributes.uv;
 for(let n=0;n<ps.count;n++){const i=Math.round((ps.getX(n)+GO)*GS),j=Math.round((ps.getZ(n)+GO)*GS);ps.setY(n,G.hf[j*FW+i]);uv.setXY(n,i/FN,j/FN)}geo.computeVertexNormals();
 game.FELT=game.FELT||feltCanvas();const ft=new THREE.CanvasTexture(game.FELT);ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(26,26);ft.anisotropy=8;
 const m=new THREE.MeshToonMaterial({color:0xffffff,map:ft,bumpMap:ft,bumpScale:.03});const col=c=>{const q=new THREE.Color(c);q.offsetHSL(0,-.06,-.02);return q};
 const U={uPond:{value:G.ptex},uSplat:{value:G.tex},uGrass:{value:col('#6fd35b')},uSand:{value:col('#ffe1a0')},uPath:{value:col('#c9a070')},uRim:{value:col('#9a7346')},uStone:{value:col('#c4bcae')},uMortar:{value:col('#8f877a')},uWet:{value:col('#e6c27f')},uCS:{value:WXCS},uCK:{value:0}};WXU=U;
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vSp;varying float vY;varying vec2 vWp;').replace('#include <uv_vertex>','#include <uv_vertex>\nvSp=uv;vY=position.y;vWp=(modelMatrix*vec4(position,1.)).xz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSp;varying float vY;varying vec2 vWp;uniform vec3 uCS[8];uniform float uCK;uniform sampler2D uSplat,uPond;uniform vec3 uGrass,uSand,uPath,uRim,uWet,uStone,uMortar;')
   .replace('#include <map_fragment>',`vec4 tx=texture2D(map,vUv);vec4 tq=texture2D(map,vUv*3.7+.31);vec4 sp=texture2D(uSplat,vSp);float wob=(tx.r-.82)*.9+(tq.g-.82)*.5;
    float gw=smoothstep(.44,.56,sp.r+wob*.35);vec3 col=mix(uSand,uGrass,gw);col=mix(col,uWet,smoothstep(.2,.6,sp.b)*.7);
    /* pond banks: dry sand where the ground starts to dip, wet sand at the waterline. Follows the carved height, so the shore wanders */
    float pn=smoothstep(.0,.2,texture2D(uPond,vSp).r);col=mix(col,uSand,pn*smoothstep(.22,.1,vY+wob*.1));col=mix(col,uWet,pn*smoothstep(-.1,-.4,vY));
    float pv=sp.g+wob*.3,pw=smoothstep(.44,.54,pv),rim=clamp(smoothstep(.3,.44,pv)-pw,0.,1.);col=mix(col,uRim,rim*.85);
    col=mix(col,uPath*(.92+tq.r*.12),pw);
    /* cobblestones: rounded stones in offset rows, grey mortar between */
    vec2 wp=vSp*96.;vec2 q=wp*vec2(2.1,2.6);float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 cell=floor(q),f=fract(q)-.5;float hs=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
    float sd=length(max(abs(f)-vec2(.28,.24),0.))-.13;float stone=1.-smoothstep(-.02,.03,sd);vec3 sc=mix(uMortar,uStone*(.86+hs*.22),stone);
    float cv=sp.a+wob*.3,cw=smoothstep(.44,.54,cv),crim=clamp(smoothstep(.3,.44,cv)-cw,0.,1.);col=mix(col,uMortar,crim*.7);col=mix(col,sc,cw);
    float cs=0.;for(int i=0;i<8;i++){cs=max(cs,smoothstep(uCS[i].z,uCS[i].z*.35,distance(vWp,uCS[i].xy)));}col*=1.-cs*uCK;/* cloud shadows drifting over the island */
    diffuseColor.rgb*=col*mix(tx.rgb*1.04,vec3(.9+tx.r*.12),cw);`)};
 const t=new THREE.Mesh(geo,m);t.receiveShadow=true;t.userData.noFelt=true;G.mesh=t;return t}

/* where you arrive: the dock, or the town hall when there's no dock, else the middle of the island */
export function spawnPt(){if(game.dock){const p=dockW(2,0);return{x:p.x,z:p.z,y:.42,yaw:Math.atan2(-game.dock.c,game.dock.s)}}if(game.civic&&game.civic.th){const x=game.civic.th.x,z=game.civic.th.z+3.6;return{x,z,y:groundY(x,z),yaw:0}}return{x:0,z:0,y:groundY(0,0),yaw:0}}
export function toSpawn(){const s=spawnPt();game.me.pos.set(s.x,s.y,s.z);game.me.yaw=s.yaw;game.me.by=undefined}
/* does a W x D box centred at x,z (half sizes) touch the dock or its ramp? */
export function nearDock(x,z,hw,hd,d0=game.dock){if(!d0)return false;const c=Math.cos(d0.rot||0),s=Math.sin(d0.rot||0);for(let u=-1.6;u<=DOCK_L;u+=.5)for(const v of[-1.55,0,1.55]){const px=d0.x+u*c+v*s,pz=d0.z-u*s+v*c;if(Math.abs(px-x)<hw&&Math.abs(pz-z)<hd)return true}return false}
export function dockMesh(ghost){const dk=new THREE.Group(),M=c=>{const m=tm(c);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};
 const deck=mesh(new THREE.BoxGeometry(DOCK_L,.22,3),M('#c98d5a'));deck.position.set(DOCK_L/2,.3,0);dk.add(deck);
 for(let x=1;x<DOCK_L;x+=1.1){const pl=mesh(new THREE.BoxGeometry(.06,.24,3.02),M('#a8703f'),false);pl.position.set(x,.31,0);dk.add(pl)}
 for(let x=3;x<=DOCK_L;x+=3.2)for(const s of[-1,1]){const po=mesh(new THREE.CylinderGeometry(.16,.16,1.6,8),M('#8b5a3c'));po.position.set(x,-.1,s*1.55);dk.add(po)}
 {const rp=mesh(new THREE.BoxGeometry(1.42,.12,2.5),M('#c98d5a'));rp.position.set(-.7,.2,0);rp.rotation.z=Math.atan2(.42,1.3);dk.add(rp)}/* a short ramp up from the beach */
 return dk}
export function buildDock(raw){if(game.dockG){islandG.remove(game.dockG);game.dockG=null}game.mapV++;if(!game.dock)return;game.dockG=dockMesh(false);game.dockG.position.set(game.dock.x,0,game.dock.z);game.dockG.rotation.y=game.dock.rot;islandG.add(game.dockG);if(!raw)feltify(game.dockG)}
export const walkable=(x,z)=>Math.hypot(x,z)<36*shapeF(Math.atan2(z,x))||onDock(x,z);
function polar(r,a){return[Math.cos(a)*r*shapeF(a),Math.sin(a)*r*shapeF(a)]}

/* merge a group's meshes into one mesh with vertex colours (efficiency pass): same look, far fewer draw calls */
const TREE_M=new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true}),LEAF_M=new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true,flatShading:true});
function mergeInto(root,keep,mat){root.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),M=new THREE.Matrix4(),NM=new THREE.Matrix3(),pos=[],nor=[],uv=[],col=[],kill=[];
 root.traverse(o=>{if(!o.isMesh||o===keep)return;let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();M.multiplyMatrices(inv,o.matrixWorld);g.applyMatrix4(M);
  const c=o.material.color,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));u?uv.push(u.getX(i),u.getY(i)):uv.push(0,0);col.push(c.r,c.g,c.b)}g.dispose();kill.push(o)});
 for(const o of kill)o.parent.remove(o);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 const m=mesh(g,mat);root.add(m);return m}
function slimTree(t){const L=t.leaves;/* leaves stay their own group so they can still shake */
 t.g.remove(L);mergeInto(t.g,null,TREE_M);t.g.add(L);mergeInto(L,null,LEAF_M);return t}
export function tree(x,z,r){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);const s=.85+r()*.4;g.scale.setScalar(s);g.rotation.y=r()*6.28;
 const tr=mesh(new THREE.CylinderGeometry(.18,.26,1.5,8),tm('#9a6236'));tr.position.y=.75;g.add(tr);
 const greens=['#45c25a','#5cd66a','#3fb37a'];const leaves=new THREE.Group();g.add(leaves);
 for(let i=0;i<3;i++){const b=mesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshToonMaterial({color:pick(r,greens),flatShading:true}));b.position.set((i-1)*.45,1.9+(i%2)*.45,(r()-.5)*.4);b.scale.setScalar(.85+r()*.3);leaves.add(b)}
 islandG.add(g);return slimTree({x,z,r:.55*s,g,leaves,shake:0,rest:0})}
export function palm(x,z,r){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);g.rotation.y=r()*6.28;const lean=.12+r()*.1;
 let px=0,py=0;for(let i=0;i<6;i++){const seg=mesh(new THREE.CylinderGeometry(.16,.2,.6,8),tm(i%2?'#c89058':'#b07a48'));seg.position.set(px,py+.3,0);seg.rotation.z=-lean*i*.5;g.add(seg);px+=Math.sin(lean*i*.5)*.6;py+=.57}
 const leaves=new THREE.Group();leaves.position.set(px,py,0);g.add(leaves);
 for(let i=0;i<7;i++){const piv=new THREE.Group();piv.rotation.set(0,i/7*6.28,-.45);const l=mesh(new THREE.BoxGeometry(2,.06,.5),tm(i%2?'#3fbf5a':'#5cd66a'));l.position.x=1;piv.add(l);leaves.add(piv)}
 islandG.add(g);return slimTree({x,z,r:.4,g,leaves,shake:0,rest:0,palm:true})}

/* ---------- felted wool world (island only; characters stay plain) ---------- */
const FM={};
// tm() materials are shared with characters, so felt goes on clones (one per colour and texture scale)
function feltMat(m,rad){if(!m||!m.isMeshToonMaterial||m.map)return m;game.FELT=game.FELT||feltCanvas();const rep=Math.round(Math.max(1,Math.min(90,rad*1.4))),k=m.uuid+'|'+rep;if(FM[k])return FM[k];
 const n=m.clone(),t=new THREE.CanvasTexture(game.FELT);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;n.map=t;n.bumpMap=t;n.bumpScale=.03;n.color.offsetHSL(0,-.06,-.02);return FM[k]=n}
export function feltify(root){root.updateMatrixWorld(true);const sc=new THREE.Vector3();root.traverse(o=>{if(!o.isMesh||o.userData.noFelt)return;o.geometry.computeBoundingSphere();o.getWorldScale(sc);
 const rad=o.geometry.boundingSphere.radius*Math.max(sc.x,sc.y,sc.z);o.material=Array.isArray(o.material)?o.material.map((m,i)=>o.userData.keep===i?m:feltMat(m,rad)):feltMat(o.material,rad)})}

// Each island's layout comes from its seed: same island code = same trees for everyone.
export function buildIsland(seed){
 clearGroup(islandG);game.colliders=[];game.trees=[];game.drops=[];game.mark=null;for(const id in game.houses)game.houses[id].lab.remove();game.houses={};for(const id in game.npcHouses)game.npcHouses[id].lab.remove();game.npcHouses={};game.hall=null;if(game.townhall)game.townhall.lab.remove();game.townhall=null;game.pathMesh=null;game.pathSet=new Set();game.gOv=new Map();game.objList=[];game.objKey='';game.bridges=[];game.fenceMap=new Map();game.fenceG=null;game.fenceCols=[];game.treeEd={rm:[],add:[]};game.civic={th:null,thReady:false};
 const r=mulberry(seed);game.S={a:r()*6.28,b:r()*6.28,c:r()*6.28};
 /* the old white foam disc is gone: it sat over the whole island and washed out ponds. The sea shader draws foam from the real depth now */
 makeGrid();islandG.add(makeTerrain());/* the ground is a 1 m grid now (grass, sand, path, sea), drawn as one painted mesh */
 // dock (east)
 const e=36*shapeF(0);game.DOCK0={x:e-6,z:0,rot:0};setDockPose(game.DOCK0);game.dockG=null;buildDock(true);/* the starting dock, east; civic.dock moves or lifts it */
 // trees on the grass, at random
 const keepClear=[{x:e-8,z:0,r:3}];const nT=16+Math.floor(r()*10);
 let tries=0;while(game.trees.length<nT&&tries++<800){const a=r()*6.28,d=Math.sqrt(r())*25.5;const[x,z]=polar(d,a);
  if(near(x,z,keepClear,2)||near(x,z,game.trees,2.6))continue;const t=tree(cellC(x),cellC(z),r);game.trees.push(t);game.colliders.push(t)}
 // palms on the sand, at random
 const nP=9+Math.floor(r()*8);let np=0;tries=0;while(np<nP&&tries++<400){const a=r()*6.28;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.22)continue;
  const[x,z]=polar(30.5+r()*4,a);if(near(x,z,game.colliders,1.8))continue;const t=palm(cellC(x),cellC(z),r);game.trees.push(t);game.colliders.push(t);np++}
 buildMailbox(e-6+1.7,-2.75);
 const wa=Math.PI*.62;[wake.x,wake.y]=polar(32.5,wa);
 feltify(islandG);
}

/* ---------- party / multiplayer stub ---------- */
game.island=null;game.party=[];game.bots=[];game.me=null;game.T=0;
const crown='<svg width="18" height="18" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.6" fill="#9fe3d6" stroke="#3a2342" stroke-width="2"/><path d="M5.9 14V6.4l4.1 5.2 4.1-5.2V14" fill="none" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';/* the mayor's mark: a circle with an M (hamilton 2026-12-07) */
game.hostId=null;const star='<svg width="15" height="15" viewBox="0 0 16 16"><path d="M8 1.5l2 4.2 4.6.6-3.4 3.2.9 4.6L8 11.8 3.9 14l.9-4.6L1.4 6.3 6 5.7z" fill="#ffd9a0" stroke="#3a2342" stroke-width="1.5" stroke-linejoin="round"/></svg>';
export function hostOf(){return(game.hostId&&game.party.find(p=>p.id===game.hostId))||game.party[0]}
/* coins (hamilton 2026-12-07): the island currency, shown where the HP numbers were. Nothing earns or spends them yet */
const COIN_SVG='<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.4" fill="#ffcf4a" stroke="#3a2342" stroke-width="2"/><circle cx="10" cy="10" r="5.4" fill="none" stroke="#e0a325" stroke-width="1.4"/><path d="M12 7.6a3 3 0 1 0 0 4.8" fill="none" stroke="#a8701a" stroke-width="1.8" stroke-linecap="round"/></svg>';
const HP_BASE=100;/* health: everyone starts at 100/100 (no combat yet, so it stays full) */
export function renderHUD(){const seen=new Set([...document.querySelectorAll('#hud .pb')].map(e=>e.dataset.id));
 $('#hud').innerHTML=[...game.party].sort((a,b)=>(b.you?1:0)-(a.you?1:0)).map(p=>{const a=p.you?game.P.app:p.app,lv=p.you?game.P.level:p.level,xp=p.you?game.P.xp/need(game.P.level)*100:p.xp,hpMax=p.you?(game.P.hpMax||HP_BASE):(p.hpMax||HP_BASE),hp=Math.max(0,Math.min(hpMax,p.you?(game.P.hp??hpMax):(p.hp??hpMax)));
  if(!p.you)return`<div class="pb mini ${seen.has(p.id)?'seen':''}" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.name)}: open passport"><div class="av pic"><img alt="" src="${headPic(a)}"></div><div class="pn">${roleOf(p.id)==='mayor'?crown:roleOf(p.id)==='co_mayor'?star:''}<span>${esc(p.name)}</span></div></div>`;
  return`<div class="mecol"><div class="pb ${p.you?'me':''} ${seen.has(p.id)?'seen':''}" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.you?(game.P.username||'You'):p.name)}: open passport"><div class="av pic"><img alt="" src="${headPic(a)}"></div>${p.you&&game.P.wNew&&game.P.wNew.length?'<i class="nb"></i>':''}<div class="pi"><div class="pn">${roleOf(p.id)==='mayor'?crown:roleOf(p.id)==='co_mayor'?star:''}<span class="nm">${esc(p.you?(game.P.username||'You'):p.name)}</span><span class="lv">Lv ${lv}</span></div><div class="bar hp"><b style="width:${(hp/hpMax*100).toFixed(1)}%"></b><i>${hp}/${hpMax}</i></div><div class="bar"><b style="width:${xp.toFixed(1)}%"></b></div></div></div><div class="money" aria-label="${(game.P.coins||0)} coins">${COIN_SVG}<span>${(game.P.coins||0).toLocaleString()}</span></div></div>`}).join('');
 const fc=$('#fCount');if(fc)fc.textContent=game.party.length+' of 4';renderPassDot()}
export function addBot(name,app,host){if(game.party.length>=4){toast('This island is full (4 of 4)');return}
 const r=Math.random;const b={id:uid(),name:name||pick(r,FRIENDS.filter(n=>!game.party.some(p=>p.name===n))),home:islandName(r),app:app||randomApp(),level:1+Math.floor(r()*12),xp:r()*90,joined:Date.now()};
 b.c=buildChar(b.app,b.name);{const sp=game.dock?{...dockW(DOCK_L-1,0),y:.42}:spawnPt();b.pos=new THREE.Vector3(sp.x,sp.y,sp.z)}b.c.g.position.copy(b.pos);scene.add(b.c.g);b.tgt=null;b.wait=1;
 game.bots.push(b);game.party.push(b);DB.session(game.island.code,'join',b.name);if(!host)toast(b.name+' hopped off the boat!');renderHUD()}
export function removeBot(id){const i=game.party.findIndex(p=>p.id===id);if(i<0)return;const was=hostOf();const b=game.party[i];game.party.splice(i,1);
 const bi=game.bots.indexOf(b);if(bi>=0){scene.remove(b.c.g);game.bots.splice(bi,1)}DB.session(game.island.code,'leave',b.name);toast(b.name+' sailed home');
 const nh=hostOf();if(was!==nh&&nh){DB.session(game.island.code,'host_key',nh.you?game.P.username:nh.name)}renderHUD()}
function botGrab(b,d){if(!game.drops.includes(d))return;b.c.act=null;startAct(b.c,'whack',()=>{});removeDrop(d.id);if(d.k!=='map')setHeld(b.c,d.k);toast(b.name+' picked up '+(d.mine?'your ':'the ')+INAME[d.k].toLowerCase())}
function updateBots(dt){for(const b of game.bots){let moving=false;
 if(game.hall&&game.hall.phase==='meet'&&hallBot(b,dt))continue;/* everyone at the meeting sits, on every screen */
 if(b.net){const age=Math.min(.35,(performance.now()-b.t0)/1000),px=b.tx+b.vx*age,pz=b.tz+b.vz*age;// predict ahead from last velocity
  const dx=px-b.pos.x,dz=pz-b.pos.z,d=Math.hypot(dx,dz);if(d>6){b.pos.x=px;b.pos.z=pz}else{const k=Math.min(1,dt*14);b.pos.x+=dx*k;b.pos.z+=dz*k}
  moving=(b.vx||b.vz)&&d>.01||d>.08;let dy=b.tyaw-b.c.g.rotation.y;dy=Math.atan2(Math.sin(dy),Math.cos(dy));b.c.g.rotation.y+=dy*Math.min(1,dt*12);
  if(b.jy>0||b.vy>0){b.vy-=26*dt;b.jy=Math.max(0,b.jy+b.vy*dt);if(b.jy===0){b.vy=0;b.c.air=-1}}
  if(moving&&b.c.emote&&b.c.emote.k!=='wave')b.c.emote=null;
  b.c.swim=isSwim(b.pos.x,b.pos.z)&&!(b.jy>0);b.c.swimMove=moving;b.pos.y=baseY(b,dt)+(b.jy||0);b.c.g.position.copy(b.pos);animChar(b.c,dt,moving&&!(b.jy>0));continue}
 if(!b.tgt&&game.drops.length&&performance.now()>(b.lookT||0)){b.lookT=performance.now()+2000+Math.random()*3000;const d=game.drops.find(q=>performance.now()-q.born>5000&&!game.bots.some(o=>o.tgt&&o.tgt.drop===q));if(d)b.tgt={x:d.x,z:d.z,drop:d}}
 if(!b.tgt){b.wait-=dt;if(b.wait<=0){let x,z,k=0;do{const a=Math.random()*6.28,d=Math.random()*30;[x,z]=polar(d,a);k++}while((near(x,z,game.colliders,.8)||!walkable(x,z))&&k<20);b.tgt={x,z}}}
 else{const dx=b.tgt.x-b.pos.x,dz=b.tgt.z-b.pos.z,d=Math.hypot(dx,dz);if(d<.4){if(b.tgt.drop)botGrab(b,b.tgt.drop);b.tgt=null;b.wait=1+Math.random()*3}else{const sp=3.2*dt;let nx=b.pos.x+dx/d*sp,nz=b.pos.z+dz/d*sp;[nx,nz]=resolve(nx,nz,.45);
  if(Math.hypot(nx-b.pos.x,nz-b.pos.z)<sp*.3){b.stuck=(b.stuck||0)+dt;if(b.stuck>1){b.tgt=null;b.stuck=0}}b.pos.x=nx;b.pos.z=nz;moving=true;b.c.g.rotation.y=Math.atan2(dx,dz)}}
 b.pos.y=groundY(b.pos.x,b.pos.z);b.c.g.position.copy(b.pos);animChar(b.c,dt,moving,.8)}}

/* ---------- input ---------- */
const keys={};game.touchMode=false;if(matchMedia('(pointer:coarse)').matches)document.documentElement.classList.add('touch');

addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')return;keys[e.code]=true;if(game.mode!=='play'||game.paused)return;
 if(e.code==='Escape'&&game.placing){equip(null);return}
 if(e.code==='KeyR'&&canRot()){rotateBuild();return}
 if(e.code==='KeyI'){toggleBag();return}if(e.code==='KeyT'){toggleEmotes();return}if(e.code==='KeyQ'){equip(null);return}
 if(/^Digit[1-6]$/.test(e.code)){const k=game.P.inv[+e.code.slice(5)-1];if(k)equip(k);return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump()}if(e.code==='KeyE'||e.code==='Enter'){e.preventDefault();doAction()}if(e.code==='Escape')openMine()});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
// Screen -> game coordinates (the game turns itself sideways on a portrait screen)
export const gp=e=>game.ROT?{x:e.clientY,y:game.VW-e.clientX}:{x:e.clientX,y:e.clientY};
// taps: a tap or click is the action (never a jump)
function tap(){doAction()}/* a tap or click is always the action, right away; jumping is only Space or the jump button */
cv.addEventListener('pointerdown',e=>{if(game.mode!=='play')return;
 if(missionOn()){if(e.pointerType!=='mouse'){game.touchMode=true;document.documentElement.classList.add('touch')}if(e.pointerType!=='mouse'||e.button===0)talkThomas();return}/* tutorial talk: any tap turns the page */
 if(game.hp&&!game.paused&&!(e.pointerType!=='mouse'&&gp(e).x<gW()*PLACE_WALK&&!sticks.L)){try{cv.setPointerCapture(e.pointerId)}catch(x){}hpDown(e);return}/* placing: only a narrow strip on the far left walks you *//* placing a house: the screen moves the plot */
 if(pmOn()&&pmDown(e))return;/* path maker: taps lay or lift tiles */
 if(e.pointerType==='mouse'){if(e.button===0&&!mapTapAt(gp(e)))tap();return}
 game.touchMode=true;document.documentElement.classList.add('touch');try{cv.setPointerCapture(e.pointerId)}catch(x){}const g=gp(e);
 if(g.x<gW()*.5&&!sticks.L){sticks.L={id:e.pointerId,x0:g.x,y0:g.y,dx:0,dy:0,t0:performance.now()};const el=$('#stickL');el.style.left=g.x+'px';el.style.top=g.y+'px';el.classList.remove('hide');el.firstChild.style.transform='';return}
 /* phones: the right side acts the instant your finger lands, even mid-run */if(!mapTapAt(g))tap(true)});
const tapStart={};
cv.addEventListener('pointermove',e=>{const st=sticks.L;if(!st||st.id!==e.pointerId)return;const g=gp(e);let dx=g.x-st.x0,dy=g.y-st.y0;const d=Math.hypot(dx,dy);if(d>50){dx*=50/d;dy*=50/d}st.dx=dx;st.dy=dy;$('#stickL').firstChild.style.transform=`translate(${dx}px,${dy}px)`});
function endPtr(e){if(game.hp&&game.hp.drag){hpUp(e);return}if(pm.drag&&pm.drag.id===e.pointerId){pmUp(e);return}const st=sticks.L;if(st&&st.id===e.pointerId){sticks.L=null;$('#stickL').classList.add('hide');if(game.mapOpen&&e.type!=='pointercancel'&&Math.hypot(st.dx,st.dy)<10&&performance.now()-st.t0<350)mapTapAt({x:st.x0,y:st.y0});return}
 const t=tapStart[e.pointerId];delete tapStart[e.pointerId];if(!t||e.type==='pointercancel')return;const g=gp(e);if(Math.hypot(g.x-t.x,g.y-t.y)<24&&performance.now()-t.t<450&&!mapTapAt(g))tap(true)}
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);

/* ---------- player ---------- */
/* the world is a grid of 1 m cells: trees take a cell, a house takes 4 by 4 */
export const cellC=v=>Math.floor(v)+.5,HOUSE_CELLS=4;
export function makeMe(){if(game.me)scene.remove(game.me.c.g);const c=buildChar(game.P.app,game.P.username||' ');setHeld(c,game.P.eq);scene.add(c.g);game.me={c,pos:game.me?game.me.pos:new THREE.Vector3(),yaw:game.me?game.me.yaw:0,jy:0,vy:0,land:0};c.g.position.copy(game.me.pos);c.g.rotation.y=game.me.yaw;if(!game.P.username&&c.tag)c.tag.visible=false}
// how far out you can go: the usual swim limit, stretched around the dock so you can walk to its end and hop off into the water
function swimLimit(x,z){const R=SWIM_MAX*shapeF(Math.atan2(z,x)),d=dockUV(x,z);if(d&&d.u>0&&Math.abs(d.v)<5){const f=dockW(DOCK_L+2.2,d.v);return Math.max(R,Math.hypot(f.x,f.z))}return R}
function edge(x,z){if(x>ROOM.x-100)return[x,z];if(onDock(x,z)||bridgeY(x,z)!=null)return[x,z];const d=Math.hypot(x,z),R=swimLimit(x,z);if(d<=R)return[x,z];return[x*R/d,z*R/d]}
// Swimming: past the sand you can swim a short way out (about 5 m) before the soft edge holds you back

export function baseY(o,dt){const sw=o.c.swim,ty=sw?-.45-.85*o.c.h+.1+Math.sin(game.T*3+o.c.h*9)*.04:groundY(o.pos.x,o.pos.z);o.by=o.by===undefined?ty:lerp(o.by,ty,Math.min(1,dt*(sw?6:ty>o.by?16:12)));return o.by}
// First jump is a kick; jump again in the air for a double jump that flips
function jump(){if(!game.me||game.mode!=='play'||game.me.c.swim||game.P.eq==='camera'||game.hall||missionOn())return;if(game.me.sit){standUp();return}if(game.mapOpen){closeMap();return}
 if(game.me.jy>0){if(game.me.dbl)return;game.me.dbl=true;game.me.vy=8.2;game.me.c.air=0;game.me.c.jst='flip';NET.fx(1,1);return}
 game.me.vy=8.5;game.me.jy=.001;game.me.dbl=false;game.me.c.air=0;game.me.c.jst='kick';stopEmote();NET.fx(1,0)}
function resolve(x,z,r){for(const c of game.colliders){const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz),m=r+c.r;if(d<m&&d>1e-4){x=c.x+dx/d*m;z=c.z+dz/d*m}}return[x,z]}
function updateMe(dt){if(game.hall&&game.hall.phase==='meet'){hallMe(dt);return}let mx=0,mz=0;
 if(game.me.sit){/* seated (hamilton): the walk keys / stick swing the over-the-shoulder camera; only the action button or jump stands you up */
  {let ax=0,az=0;if(keys.KeyA||keys.ArrowLeft)ax-=1;if(keys.KeyD||keys.ArrowRight)ax+=1;if(keys.KeyW||keys.ArrowUp)az-=1;if(keys.KeyS||keys.ArrowDown)az+=1;if(sticks.L){ax+=sticks.L.dx/50;az+=sticks.L.dy/50}
   const sc=game.me.sc||(game.me.sc={a:0,p:0}),k=game.touchMode?1.3:1.7;sc.a=clamp(sc.a-ax*dt*k,-2.5,2.5);sc.p=clamp(sc.p-az*dt*k*.6,-.35,.5)}
  if(!game.me.sit.room.parent)standUp();else{const p=game.me.sit;game.me.pos.set(p.x,groundY(p.x,p.z),p.z);game.me.yaw=p.yaw;if(!game.me.c.emote||game.me.c.emote.k!=='sit')game.me.c.emote={k:'sit',t:0,seat:p.y,lie:!!p.lie};game.me.c.swim=false;game.me.c.g.position.copy(game.me.pos);game.me.c.g.rotation.y=game.me.yaw;animChar(game.me.c,dt,false,0);updateTarget();return}}
 if(keys.KeyW||keys.ArrowUp)mz-=1;if(keys.KeyS||keys.ArrowDown)mz+=1;if(keys.KeyA||keys.ArrowLeft)mx-=1;if(keys.KeyD||keys.ArrowRight)mx+=1;
 if(sticks.L){mx+=sticks.L.dx/50;mz+=sticks.L.dy/50}
 if(missionWas){mx=mz=0}/* a tutorial talk holds you in place until it's read */
 let len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len;len=1}
 const sp=6*(keys.ShiftLeft?1.5:1)*(game.me.c.swim?.55:1);{/* ease into and out of a run instead of starting at full speed */const ka=1-Math.exp(-dt*(len>.15?11:14));game.me.wx=lerp(game.me.wx||0,mx*sp,ka);game.me.wz=lerp(game.me.wz||0,mz*sp,ka)}let sx=game.me.wx*dt,sz=game.me.wz*dt;
 if(game.P.eq==='camera'){if(game.me.c.camT>1.2){const k=game.touchMode?.4:1;/* gentler on phones */game.me.yaw-=mx*dt*1.5*k;view.camPitch=clamp(view.camPitch-mz*dt*k,-.55,.5)}sx=sz=0;len=0;game.me.wx=game.me.wz=0}// camera out: you stand still; the stick pans and tilts
 // soft shoreline: walking outward slows down over the last stretch of sand, so you glide along the edge instead of hitting a wall
 {const x=game.me.pos.x,z=game.me.pos.z,d=Math.hypot(x,z);if(!game.indoor&&d>1&&!onDock(x+sx,z+sz)&&bridgeY(x+sx,z+sz)==null&&bridgeY(x,z)==null){const Re=swimLimit(x,z),soft=2.2,ux=x/d,uz=z/d,out=sx*ux+sz*uz;
  if(out>0&&d>Re-soft){let k=clamp((Re-d)/soft,0,1);k=k*k*(3-2*k);sx-=ux*out*(1-k);sz-=uz*out*(1-k)}}}
 let nx=game.me.pos.x+sx,nz=game.me.pos.z+sz;[nx,nz]=resolve(nx,nz,.42);
 [nx,nz]=edge(nx,nz);if(game.indoor)[nx,nz]=roomClamp(nx,nz);
 if(game.mapOpen){// the stick / arrow keys look around the map instead of walking
  if(len>.15){mapLook.on=true;mapLook.x=clamp(mapLook.x+mx*dt*1.1,-1,1);mapLook.y=clamp(mapLook.y+mz*dt*1.1,-1,1)}nx=game.me.pos.x;nz=game.me.pos.z;len=0;mx=mz=0;game.me.wx=game.me.wz=0}
 game.me.pos.x=nx;game.me.pos.z=nz;const moving=len>.15||Math.hypot(game.me.wx,game.me.wz)>1;if(moving&&game.me.c.emote)stopEmote();if(moving&&game.thomas&&game.thomas.talk>0&&game.thomas.talk<TALK-.4){game.thomas.talk=0;game.thomas.pages=null;$('#bubble').classList.add('hide')}
 if(!game.me.c.act&&game.me.comboQ){game.me.comboQ=false;swingAxe()}
 // jump
 if(game.me.jy>0||game.me.vy>0){game.me.vy-=26*dt;game.me.jy=Math.max(0,game.me.jy+game.me.vy*dt);if(game.me.jy===0){game.me.vy=0;game.me.land=.18;game.me.c.air=-1;game.me.dbl=false}}
 const sw=isSwim(nx,nz)&&!(game.me.jy>0);if(sw&&!game.me.c.swim){stopEmote();closeMap();splash(nx,nz,8)}if(!sw&&game.me.c.swim)splash(nx,nz,5);game.me.c.swim=sw;game.me.c.swimMove=moving;
 if(sw&&moving){game.me.spl=(game.me.spl||0)-dt;if(game.me.spl<=0){game.me.spl=.35;splash(nx,nz,3)}}
 game.me.pos.y=baseY(game.me,dt)+game.me.jy;
 // face where you walk
 if(game.mapOpen&&!moving){let dy=Math.PI-game.me.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));game.me.yaw+=dy*Math.min(1,dt*8)}
 if(len>.15&&game.P.eq!=='camera'){const ty=Math.atan2(mx,mz);/* only steer while you're pushing: easing to a stop keeps your facing */let dy=ty-game.me.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));game.me.yaw+=dy*Math.min(1,dt*14)}
 game.me.c.g.position.copy(game.me.pos);game.me.c.g.rotation.y=game.me.yaw;animChar(game.me.c,dt,moving&&game.me.jy===0,len);
 if(game.me.land>0){game.me.land-=dt;const k=Math.sin(game.me.land/.18*Math.PI)*.05;game.me.c.g.scale.set(1+k,1-k,1+k)}else game.me.c.g.scale.set(1,1,1);
 /* XP only comes from combat (not in the game yet), so walking gives none */
 updateTarget()}
let target=null;
function updateTarget(){target=null;updatePathHL();const act=$('#act'),k=game.touchMode?'Tap: ':'E: ';
 if(game.placing){updatePlacing();act.textContent=game.placing.ok?k+'put sign here':'Can\'t put a sign here';act.classList.remove('hide');return}
 if(!game.indoor&&!(isPermit(game.P.eq)&&!game.hp)){/* doors win over a chat (hamilton): no talking to Thomas by accident on the doorstep */
  if(game.townhall&&Math.hypot(game.townhall.x-game.me.pos.x,game.townhall.z+2.7-game.me.pos.z)<2.8){target=game.townhall;act.textContent=k+'enter town hall';act.classList.remove('hide');return}
  const d=homeDoorNear();if(d){target={door:true,h:d};act.textContent=k+'enter home';act.classList.remove('hide');return}}
 if(game.thomas&&!(game.thomas.flee>0)&&Math.hypot(game.thomas.pos.x-game.me.pos.x,game.thomas.pos.z-game.me.pos.z)<2.4){target=game.thomas;act.textContent=k+'talk to Thomas';act.classList.remove('hide');return}
 if(isPermit(game.P.eq)&&!game.hp){const q=PERMIT[game.P.eq],c=pathCell(),st=permitAt(q,c);target={pathTile:true,nohit:true,c,has:!!st.has,why:st.why||''};act.textContent=st.has?k+(q.sh?'dig up':'remove'):st.why?st.why:k+(q.tr?'plant':'place');act.classList.toggle('hide',game.touchMode);return}/* phones tap the ground itself */
 if(game.townhall&&Math.hypot(game.townhall.x-game.me.pos.x,game.townhall.z+2.7-game.me.pos.z)<2.8){target=game.townhall;act.textContent=k+'enter town hall';act.classList.remove('hide');return}
 if(game.indoor&&game.RM===HALLR&&Math.hypot(game.me.pos.x-(HALLR.x-HALLR.W/2+1.1),game.me.pos.z-(HALLR.z+HALL_BOARD_Z))<1.9){target={board:true,nohit:true};act.textContent=k+'notice board';act.classList.remove('hide');return}
 if(game.indoor&&game.RM===HALLR&&Math.hypot(game.me.pos.x-(HALLR.x+HALL_DESK.x),game.me.pos.z-(HALLR.z+HALL_DESK.z+1.2))<1.9){target={desk:true,nohit:true};act.textContent=k+'permit desk';act.classList.remove('hide');return}
 if(game.me.sit){target={stand:true,nohit:true};act.textContent=k+(game.me.sit.lie?'get up':'stand up');act.classList.remove('hide');return}
 {const p=seatNear();if(p){target={seat:p,nohit:true};act.textContent=k+(p.lie?'lie down':'sit down');act.classList.remove('hide');return}}
 if(game.indoor){target=null;act.classList.add('hide');return}
 {const d=homeDoorNear();if(d){target={door:true,h:d};act.textContent=k+'enter home';act.classList.remove('hide');return}}
 if(mailbox&&!mailbox.off&&Math.hypot(mailbox.x-game.me.pos.x,mailbox.z-game.me.pos.z)<2.3){target=mailbox;act.textContent=k+'check mail';act.classList.remove('hide');return}
 let best=null,bd=2.6;for(const g of signs){const d=Math.hypot(g.x-game.me.pos.x,g.z-game.me.pos.z);if(d<bd){bd=d;best=g}}
 if(!best){bd=2.6;for(const t of game.trees){const d=Math.hypot(t.x-game.me.pos.x,t.z-game.me.pos.z);if(d<bd){bd=d;best=t}}}
 target=best;if(best){act.textContent=k+(best.sign?'edit or remove sign':game.P.eq==='axe'?'whack tree':'shake tree');act.classList.remove('hide')}
 else if(game.P.eq==='axe'){act.textContent=k+'swing stick';act.classList.remove('hide')}else act.classList.add('hide')}
$('#act').addEventListener('click',()=>doAction());
export function shakeTree(t){t.shake=.6}
function doAction(){if(game.mode!=='play'||!game.me||game.paused)return;if(missionOn()){talkThomas();return}if(game.hall)return;if(game.hp){hpConfirm();return}if(game.mapOpen){closeMap();return}
 {const dp=nearDrop();if(dp&&!(game.P.eq==='camera'&&game.me.c.camT>2.1)){pickUp(dp);return}}/* camera held but not raised still picks things up */
 if(game.P.eq==='camera'){snap();return}
 if(target&&target.mail){openMailbox();return}
 if(target&&target.townhall){enterHome(game.townhall);return}
 if(target&&target.desk){openTown();return}
 if(target&&target.board){openBoard();return}
 if(target&&target.stand){standUp();return}
 if(target&&target.seat){sitAt(target.seat);return}
 if(target&&target.door){askEnter(target.h);return}
 if(target&&target.pathTile){permitAct(PERMIT[game.P.eq],target.c,target.has?'remove':'add');return}/* (Thomas has a .path of his own: his walking route) */
 if(target&&target.cat){talkThomas();return}
 if(game.placing){if(!game.placing.ok){toast('Can\'t put a sign there');return}game.signEdit={x:game.placing.x,z:game.placing.z,rot:game.placing.rot};openSignText('');return}
 if(target&&target.sign){game.signEdit={sign:target};$('#soText').textContent=target.text;openModal('mSignOpt');return}
 if(game.P.eq==='axe'){swingAxe();return}
 if(game.me.c.act)return;
 const t=target&&!target.sign&&!target.nohit?target:null;stopEmote();
 startAct(game.me.c,'whack',()=>{if(t)hitTree(t)});NET.fx(4)}
function hitTree(t){shakeTree(t);NET.fx(3,game.trees.indexOf(t));if(t.rest<=0){t.rest=20}}
// Axe: press again during a swing to chain a 3-hit combo (slash, spinning sweep, leap slam)
function swingAxe(){const a=game.me.c.act;if(a){if(a.k.startsWith('axe')&&a.t>a.dur*.45)game.me.comboQ=true;return}stopEmote();
 const chain=performance.now()-(game.me.c.lastEnd||0)<450&&game.me.lastAxe;const n=chain?game.me.lastAxe%3+1:1;game.me.lastAxe=n;
 const t=target&&!target.sign&&!target.cat&&!target.nohit?target:null;
 startAct(game.me.c,'axe'+n,()=>{if(t)hitTree(t);if(n===3)view.camShake=.35});NET.fx(5,n)}

/* ---------- signs (first placeable item: tests world saving) ---------- */
const signG=new THREE.Group();scene.add(signG);export let signs=[];game.signEdit=null;game.placing=null;
const hl=(()=>{const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0x111111});
 for(const[x,z,w,d]of[[0,-.5,1.1,.1],[0,.5,1.1,.1],[-.5,0,.1,1.1],[.5,0,.1,1.1]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,.03,d),m);b.position.set(x,0,z);g.add(b)}
 const fill=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0x111111,transparent:true,opacity:.12,depthWrite:false}));fill.rotation.x=-Math.PI/2;g.add(fill);g.userData.fill=fill;g.visible=false;scene.add(g);return g})();
function signTex(text){const c=document.createElement('canvas');c.width=320;c.height=192;const x=c.getContext('2d');
 x.fillStyle='#e9c48a';x.fillRect(0,0,320,192);x.strokeStyle='#c99a5e';x.lineWidth=3;for(let y=40;y<192;y+=44){x.beginPath();x.moveTo(0,y);x.lineTo(320,y);x.stroke()}
 x.fillStyle='#3a2342';x.textAlign='center';x.textBaseline='middle';let fs=34;const words=String(text).split(/\s+/);let lines;
 do{x.font='800 '+fs+'px "Baloo 2",sans-serif';lines=[];let cur='';for(const w of words){const t=cur?cur+' '+w:w;if(x.measureText(t).width>290&&cur){lines.push(cur);cur=w}else cur=t}if(cur)lines.push(cur);fs-=2}while((lines.length*fs*1.1>170||lines.some(l=>x.measureText(l).width>300))&&fs>14);
 lines.forEach((l,i)=>x.fillText(l,160,96+(i-(lines.length-1)/2)*fs*1.12,300));const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
function signMesh(it){const g=new THREE.Group();g.position.set(it.x,groundY(it.x,it.z),it.z);g.rotation.y=it.rot||0;
 const post=mesh(new THREE.BoxGeometry(.14,1.1,.14),tm('#8b5a3c'));post.position.y=.55;g.add(post);
 const wood=tm('#c98d5a'),face=new THREE.MeshToonMaterial({map:signTex(it.text)});
 const board=mesh(new THREE.BoxGeometry(1.1,.66,.1),[wood,wood,wood,wood,face,wood]);board.position.set(0,1.12,.06);board.userData.keep=4;g.add(board);feltify(g);g.userData.face=face;return g}
export function addSign(it,pop){const s={...it,sign:true};s.g=signMesh(s);signG.add(s.g);s.col={x:s.x,z:s.z,r:.38};game.colliders.push(s.col);signs.push(s);if(pop)puff(s.x,s.z,'#ffc93c',10);return s}
export function dropSign(s){signG.remove(s.g);const i=game.colliders.indexOf(s.col);if(i>=0)game.colliders.splice(i,1);signs.splice(signs.indexOf(s),1);puff(s.x,s.z,'#ffffff',10)}
export function retextSign(s,text){s.text=text;const f=s.g.userData.face;if(f.map)f.map.dispose();f.map=signTex(text);f.needsUpdate=true}
export const SIGNS_ON=false;/* building is paused: placed signs stay saved but aren't shown */
export function loadSigns(items){clearGroup(signG);signs=[];if(!SIGNS_ON)return;for(const it of items||[])if(it.k==='sign')addSign(it)}
function signItems(){return signs.map(s=>({id:s.id,k:'sign',x:s.x,z:s.z,rot:s.rot,text:s.text,by:s.by}))}
function persistSigns(){if(NET.on||!game.island)return;game.island.items=signItems();DB.putIsland(game.island)}// offline demo saves in this browser
export function startPlacing(quiet){game.placing={x:0,z:0,rot:0,ok:false};hl.visible=true;$('#cancelPlace').textContent='Put sign away';$('#cancelPlace').classList.remove('hide');if(game.me)updatePlacing();if(!quiet)toast(game.touchMode?'Walk to a spot, then tap to put up a sign':'Walk to a spot, then press E to put up a sign')}
export function cancelPlacing(){game.placing=null;hl.visible=false;$('#cancelPlace').classList.add('hide')}
function updatePlacing(){const fx=Math.sin(game.me.yaw),fz=Math.cos(game.me.yaw),x=Math.round(game.me.pos.x+fx*2.1),z=Math.round(game.me.pos.z+fz*2.1);
 const ok=walkable(x,z)&&!onDock(x,z)&&Math.hypot(x,z)<34*shapeF(Math.atan2(z,x))&&!game.colliders.some(c=>!c.sign&&Math.hypot(c.x-x,c.z-z)<(c.r||0)+.55)&&!signs.some(s=>s.x===x&&s.z===z);
 game.placing.x=x;game.placing.z=z;game.placing.ok=ok;game.placing.rot=0;// signs face the camera so they are always readable
 hl.position.set(x,groundY(x,z)+.04,z);hl.children.slice(0,4).forEach(b=>b.material.color.set(ok?0x111111:0xd63a2c));hl.userData.fill.material.color.set(ok?0x111111:0xd63a2c)}
$('#cancelPlace').onclick=()=>equip(null);
function openSignText(text){$('#sgTitle').textContent=game.signEdit&&game.signEdit.sign?'Edit your sign':'Write your sign';$('#sgText').value=text;$('#sgCount').textContent=text.length+' / 80';openModal('mSign');setTimeout(()=>$('#sgText').focus(),60)}
$('#sgText').addEventListener('input',e=>{const v=e.target.value.replace(/[\r\n]+/g,' ');if(v!==e.target.value)e.target.value=v;$('#sgCount').textContent=v.length+' / 80'});
$('#sgText').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#sgSave').click()}});
$('#sgSave').onclick=()=>{const text=$('#sgText').value.replace(/\s+/g,' ').trim().slice(0,80);if(!text){$('#sgText').focus();return}
 const se=game.signEdit;game.signEdit=null;closeModals();$('#sgText').blur();if(!se)return;
 if(se.sign){if(signs.includes(se.sign)){retextSign(se.sign,text);NET.send({t:'sign',op:'edit',id:se.sign.id,text});persistSigns();toast('Sign updated')}}
 else{const it={id:'s_'+Math.random().toString(36).slice(2,10),k:'sign',x:se.x,z:se.z,rot:se.rot,text,by:NET.pid||game.P.id};addSign(it,true);NET.send({t:'sign',op:'add',item:it});persistSigns();toast('Sign put up!')}};
$('#soEdit').onclick=()=>{const s=game.signEdit&&game.signEdit.sign;if(!s)return;openSignText(s.text)};
$('#soRemove').onclick=()=>{const s=game.signEdit&&game.signEdit.sign;game.signEdit=null;closeModals();if(!s||!signs.includes(s))return;dropSign(s);NET.send({t:'sign',op:'remove',id:s.id});persistSigns();toast('Sign taken down')};
function gainXP(n){game.P.xp+=n;NET.stats();let up=false;while(game.P.xp>=need(game.P.level)){game.P.xp-=need(game.P.level);game.P.level++;up=true}
 if(up){toast('Level up! You are now level '+game.P.level);puff(game.me.pos.x,game.me.pos.z,'#ffc93c',20);save('level up',true);renderHUD()}
 else{const b=$('#hud .me .bar b');if(b)b.style.width=(game.P.xp/need(game.P.level)*100).toFixed(1)+'%'}}
export const INAME={sign:'Sign',axe:'Stick',path:'Dirt path',cobble:'Cobblestone path',grass:'Grass',sand:'Sand',tree:'Tree',palm:'Palm tree',townhall:'Town hall',camera:'Camera',map:'Map',house:'House',npchome:'Thomas\'s home',backpack:'Starter backpack'};export let bagOpen=false,emOpen=false;
const slotOpen=i=>i<POCKETS||(!!game.P.pack&&i<INV_N);
export function freeSlot(){for(let i=0;i<INV_N;i++)if(slotOpen(i)&&!game.P.inv[i])return i;return-1}
/* the inventory button shows what you're holding, else your backpack, else nothing (an empty dashed box) */
/* new items (hamilton): a dot on the inventory button, and on the item itself while the inventory is open; seen once you close it, tap it or hold it */
game.invSnap=null;function invKnown(){const k=new Set([...game.P.inv,...(game.P.packInv||[])].filter(Boolean));if(game.P.pack)k.add('backpack');return k}
function noteInv(){const cur=invKnown();game.P.newI=(game.P.newI||[]).filter(k=>cur.has(k)&&k!==game.P.eq);if(game.invSnap)for(const k of cur)if(!game.invSnap.has(k)&&k!==game.P.eq&&!game.P.newI.includes(k))game.P.newI.push(k);game.invSnap=cur}
export function renderBagIcon(){noteInv();/* what you hold fills the button; else the worn pack; solid while the pack is on, dashed without it */const b=$('#bBag'),h=game.P.eq&&ICON[game.P.eq]?game.P.eq:null;b.innerHTML=h?ICON[h]:game.P.pack?ICON.backpack:'';b.classList.toggle('worn',!!game.P.pack);b.classList.toggle('nopack',!game.P.pack&&!h);b.setAttribute('aria-label','Inventory');b.title='Inventory';if(game.P.newI.length&&!bagOpen)b.insertAdjacentHTML('beforeend','<i class="nb" aria-hidden="true"></i>')}
export function renderBag(){noteInv();const cell=i=>{const k=game.P.inv[i];return k?`<button data-slot="${i}" class="slot full ${game.P.eq===k||(k==='map'&&game.mapOpen)?'on':''}" data-item="${k}" aria-label="${INAME[k]}${game.P.newI.includes(k)?', new':''}${game.P.eq===k?', holding: tap to put away':''}" title="${INAME[k]}">${ICON[k]}${game.P.newI.includes(k)?'<i class="nb" aria-hidden="true"></i>':''}</button>`:`<div class="slot" data-slot="${i}" aria-hidden="true"></div>`};
 $('#bag').innerHTML=cell(0)+cell(1)+(game.P.pack?'<div class="bsep" aria-hidden="true"></div>'+[2,3,4,5].map(cell).join(''):'');renderBagIcon()}
export function renderEq(){renderBagIcon();const c=$('#eqChip'),show=game.mode==='play'&&(!!game.P.eq||game.mapOpen)&&!bagOpen&&game.P.eq!=='sign'&&!game.hall;c.setAttribute('aria-label',game.mapOpen?'Put the map away':'Put away');c.classList.toggle('hide',!show);document.documentElement.classList.toggle('camon',game.P.eq==='camera');$('#bBag').classList.toggle('on',bagOpen)}
/* putting the backpack on: it leaves your pockets, shows on your back and opens 4 more slots */
function wearPack(ground){const i=game.P.inv.indexOf('backpack');if((i<0&&!ground)||game.P.pack)return;if(i>=0&&!ground)game.P.inv[i]=null;game.P.pack='brown';game.P.app.pack='brown';const pi=game.P.packInv||[];for(let n=0;n<4;n++)game.P.inv[POCKETS+n]=pi[n]||null;game.P.packInv=null;save('backpack on',true);
 if(game.me){makeMe();NET.send({t:'look',app:game.P.app,name:game.P.username})}renderBagIcon();renderBag();tapSound();const bb=$('#bBag');bb.classList.remove('boing');void bb.offsetWidth;bb.classList.add('boing');setTimeout(()=>bb.classList.remove('boing'),400);
 if(!bagOpen)toggleBag(true)}
function packOff(){/* shared by taking the backpack off and dropping it: what's inside goes with it */
 const inside=game.P.inv.slice(POCKETS,INV_N);if(BUILDS.some(k=>inside.includes(k))){toast(inside.includes('house')?'Take your house out of the backpack first':'Take the town hall out of the backpack first');renderBag();return null}
 if(game.P.eq&&inside.includes(game.P.eq))equip(null);if(game.mapOpen&&inside.includes('map'))closeMap();for(let n=POCKETS;n<INV_N;n++)game.P.inv[n]=null;game.P.pack=null;game.P.app.pack=null;
 if(game.me){makeMe();NET.send({t:'look',app:game.P.app,name:game.P.username})}return inside}
function unwearPack(j){const inside=packOff();if(!inside)return;game.P.inv[j]='backpack';game.P.packInv=inside;save('backpack off',true);renderBagIcon();renderBag();tapSound()}
function dropWornPack(){if(game.indoor){toast('Drop things outside');renderBag();return}const inside=packOff();if(!inside)return;save('backpack dropped',true);spawnDrops(['backpack',...inside.filter(Boolean)]);renderBagIcon();renderBag()}
export function toggleBag(v){const was=bagOpen;bagOpen=v===undefined?!bagOpen:v;if(was&&!bagOpen&&game.P.newI&&game.P.newI.length){game.P.newI=[];store.set('th_player',game.P)}if(bagOpen&&!$('#chatBar').classList.contains('hide'))closeChat();renderBag();$('#bag').classList.toggle('hide',!bagOpen);document.documentElement.classList.toggle('bagopen',bagOpen);renderEq();placeBag()}
/* the bag sits right next to the backpack button, and steps left past any other buttons out along the bottom (hamilton) */
function placeBag(){const bg=$('#bag');if(!bagOpen||bg.classList.contains('hide'))return;let left=innerWidth;for(const id of['#bBag','#eqChip','#bRot']){const e=$(id);if(!e||e.classList.contains('hide')||getComputedStyle(e).display==='none')continue;const r=e.getBoundingClientRect();if(r.width&&r.bottom>innerHeight-140)left=Math.min(left,r.left)}if(left<innerWidth){const rt=innerWidth-left+10;bg.style.right=rt+'px';bg.style.maxWidth=Math.max(160,innerWidth-rt-12)+'px'}}
addEventListener('resize',()=>placeBag())
export function equip(k){if(game.indoor&&k&&k!=='camera'&&k!==game.P.eq){toast('Only your camera works inside');return}/* indoors the bag is locked except the camera (hamilton) */if(k==='backpack'){wearPack();return}if(k&&!game.P.inv.includes(k))k=null;view.camZoom=1;if(BUILDS.includes(k)&&game.P.eq!==k){if(game.hall){toast('Not during a town meeting');return}if(game.indoor){toast('Build outside');return}}if(game.indoor&&isPermit(k)){toast('Permits work outside');return}cancelHousePlace();if(k==='map'){toggleBag(false);mapTool();return}/* the map is read, not held */if(k)closeMap();view.camPitch=0;if(k&&k===game.P.eq)k=null;game.P.eq=k||null;store.set('th_player',game.P);if(game.me)setHeld(game.me.c,game.P.eq);NET.fx(7,ITEM_ID[heldOf(game.P.eq)]||0);
 if(isPermit(game.P.eq)&&game.mode==='play')permitHint(game.P.eq);if(game.P.eq==='sign'&&game.mode==='play')startPlacing();else cancelPlacing();if(BUILDS.includes(game.P.eq)&&game.mode==='play')startHousePlace(game.P.eq);pathHL.visible=isPermit(game.P.eq)&&game.mode==='play';renderRot();if(!game.placing)$('#cancelPlace').classList.add('hide');/* the red X next to the bag puts the permit away */renderBag();renderEq()}
$('#bag').addEventListener('click',e=>{if(bagDrag.ate){bagDrag.ate=false;return}if(e.isTrusted&&bagDrag.tapT&&performance.now()-bagDrag.tapT<800){bagDrag.tapT=0;return}const b=e.target.closest('[data-item]');if(b)bagPick(b.dataset.item)});
/* drag an item: onto another slot to reorder, or out of the backpack to drop it on the ground */
const bagDrag={el:null,ate:false};
$('#bBag').addEventListener('pointerdown',e=>{if(game.hall)return;const hi=game.P.eq?game.P.inv.indexOf(game.P.eq):-1;if(hi<0&&!game.P.pack)return;const g=gp(e);bagDrag.el=null;bagDrag.src={i:hi>=0?hi:'pk',k:hi>=0?game.P.eq:'backpack',b:$('#bBag'),x:g.x,y:g.y,id:e.pointerId}});/* the worn backpack lives on the bag button: drag it off from there */
$('#bag').addEventListener('pointerdown',e=>{const b=e.target.closest('.slot.full');if(!b)return;const g=gp(e);bagDrag.el=null;bagDrag.src={i:+b.dataset.slot,k:b.dataset.item,b,x:g.x,y:g.y,id:e.pointerId}});
addEventListener('pointermove',e=>{const d=bagDrag.src;if(!d||d.id!==e.pointerId)return;const g=gp(e);
 if(!bagDrag.el){if(Math.hypot(g.x-d.x,g.y-d.y)<10)return;const el=document.createElement('div');el.className='bagghost';el.innerHTML=ICON[d.k];$('#app').appendChild(el);bagDrag.el=el;d.b.classList.add('lift');d.b.classList.remove('press');if(d.b.id==='bBag'&&!bagOpen)toggleBag(true)}
 bagDrag.el.style.left=g.x+'px';bagDrag.el.style.top=g.y+'px';
 const over=document.elementFromPoint(e.clientX,e.clientY),sl=over&&over.closest('#bag .slot'),onBox=!!(over&&over.closest('#bBag'));$$('#bag .slot').forEach(x=>x.classList.toggle('hover',x===sl&&x.dataset.slot!==String(d.i)));
 $('#bBag').classList.toggle('drop',onBox&&d.k==='backpack'&&d.i!=='pk');bagDrag.el.classList.toggle('out',!(over&&over.closest('#bag'))&&!onBox)});
function endBagDrag(e){const d=bagDrag.src;if(!d||d.id!==e.pointerId)return;bagDrag.src=null;$('#bBag').classList.remove('lift');if(!bagDrag.el){if(e.type==='pointerup'&&e.pointerType==='touch'&&d.b.id!=='bBag'){bagDrag.tapT=performance.now();bagPick(d.k)}return}
 bagDrag.el.remove();bagDrag.el=null;bagDrag.ate=true;setTimeout(()=>bagDrag.ate=false,0);if(e.type==='pointercancel'){$('#bBag').classList.remove('drop');renderBag();return}
 const over=document.elementFromPoint(e.clientX,e.clientY),sl=over&&over.closest('#bag .slot');$('#bBag').classList.remove('drop');
 if(d.i==='pk'){/* the worn backpack: into an empty pocket takes it off, out of the bar drops it with everything inside */
  const j=sl?+sl.dataset.slot:NaN;if(sl&&j<POCKETS&&!game.P.inv[j])unwearPack(j);else if(!(over&&(over.closest('#bag')||over.closest('#bBag'))))dropWornPack();else renderBag();return}
 if(over&&over.closest('#bBag')){if(d.k==='backpack')wearPack();else renderBag();return}
 if(sl&&d.k==='backpack'&&+sl.dataset.slot>=POCKETS){renderBag();return}/* no backpack inside the backpack */
 if(sl){const j=+sl.dataset.slot;if(j!==d.i){const t=game.P.inv[j];game.P.inv[j]=d.k;game.P.inv[d.i]=t;store.set('th_player',game.P)}renderBag();return}
 if(over&&over.closest('#bag')){renderBag();return}
 dropItem(d.i)}
addEventListener('pointerup',endBagDrag);addEventListener('pointercancel',endBagDrag);
game.drops=[];const DROP_LIFE=300e3;/* dropped items vanish after 5 minutes if nobody picks them up */
function dropItem(i){const k=game.P.inv[i];if(!k||!game.me)return renderBag();if(game.indoor){toast('Drop things outside');return renderBag()}if(k==='npchome'||k==='dock'||OBJ_OF(k)){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast((OBJ_OF(k)?OBJS[OBJ_OF(k)].name:k==='dock'?'The dock':'Thomas\'s house permit')+' went back to the town hall');return}if(k==='house'){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast('The house permit went back to the town hall');return}if(k==='townhall'){toast('The town hall can\'t be dropped. Hold it and press action to build it.');return renderBag()}
 if(isPermit(k)){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast('The '+INAME[k].toLowerCase()+' permit went back to the town hall');return}/* permits don't drop: they just go back */if(game.P.eq===k)equip(null);if(k==='map'&&game.mapOpen)closeMap();game.P.inv[i]=null;
 const ks=[k];if(k==='backpack'){ks.push(...(game.P.packInv||[]).filter(Boolean));game.P.packInv=null}store.set('th_player',game.P);spawnDrops(ks);renderBag()}
/* set items down in front of you, fanned out a little; everyone sees them and anyone can pick them up */
function spawnDrops(ks){if(!game.me)return;ks.forEach((k,n)=>{const a=game.me.yaw+(n?(n%2?1:-1)*Math.ceil(n/2)*.55:0),r=1.3+(n?.35:0);let x=game.me.pos.x+Math.sin(a)*r,z=game.me.pos.z+Math.cos(a)*r;for(let m=0;m<40&&isSwim(x,z);m++){x*=.97;z*=.97}
  const item={id:'d_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+n,k,x:Math.round(x*100)/100,z:Math.round(z*100)/100,by:NET.pid||game.P.id};const d=addDrop(item);if(d)d.mine=true;NET.send({t:'drop',...item})});
 toast(ks.length>1?'Backpack dropped, with everything in it':INAME[ks[0]]+' dropped. Anyone can pick it up with action.')}
/* dropped items are shared: everyone on the island sees them and the first to press action next to one gets it */
export function addDrop(item){if(game.drops.some(d=>d.id===item.id))return game.drops.find(d=>d.id===item.id);if(!ITEM_ID[item.k]&&item.k!=='map'&&item.k!=='backpack')return null;
 const g=new THREE.Group(),it=itemMesh(item.k);if(item.k==='axe')it.rotation.z=Math.PI/2;it.position.set(0,.14,-.3);g.add(it);addOutline(it);
 const sh=new THREE.Mesh(new THREE.CircleGeometry(.42,20),new THREE.MeshBasicMaterial({color:0x3a2342,transparent:true,opacity:.18,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.03;g.add(sh);
 g.scale.setScalar(1.35);g.position.set(item.x,groundY(item.x,item.z),item.z);islandG.add(g);const now=performance.now(),d={...item,g,it,t:0,born:now-(item.age||0),exp:now+DROP_LIFE-(item.age||0)};game.drops.push(d);return d}
export function removeDrop(id){const d=game.drops.find(q=>q.id===id);if(!d)return null;islandG.remove(d.g);game.drops.splice(game.drops.indexOf(d),1);return d}
function nearDrop(){if(!game.me)return null;let best=null,bd=1.9;for(const d of game.drops){if(d.pending)continue;const dd=Math.hypot(d.x-game.me.pos.x,d.z-game.me.pos.z);if(dd<bd){bd=dd;best=d}}return best}
export function grantItem(k,at){const i=at!=null?at:freeSlot();if(i<0)return false;if(k)game.P.inv[i]=k;store.set('th_player',game.P);renderBag();tapSound();const bb=$('#bBag');bb.classList.remove('boing');void bb.offsetWidth;bb.classList.add('boing');setTimeout(()=>bb.classList.remove('boing'),400);return true}
function packStraightOn(k){return k==='backpack'&&!game.P.pack&&freeSlot()<0}/* hamilton: full pockets + a backpack on the ground = wear it */
export function takeItem(k){if(packStraightOn(k)){wearPack(true);toast('Backpack on: more room!');return true}return grantItem(k)}
function pickUp(d){if(freeSlot()<0&&!packStraightOn(d.k)){toast(game.P.pack?'Your backpack is full':'Your pockets are full');return}
 /* reach down with a hand, same as a whack, so everyone sees the grab */stopEmote();game.me.yaw=Math.atan2(d.x-game.me.pos.x,d.z-game.me.pos.z);game.me.c.act=null;startAct(game.me.c,'whack',()=>{});NET.fx(4);
 if(NET.on&&NET.ws&&NET.ws.readyState===1){d.pending=true;NET.send({t:'pick',id:d.id});setTimeout(()=>{d.pending=false},3000);return}
 removeDrop(d.id);takeItem(d.k)}
function updateDrops(dt){const now=performance.now();for(const d of[...game.drops]){if(now>d.exp){removeDrop(d.id);puff&&puff(d.x,d.z,'#fff7e8',8);if(d.mine)toast('Your '+INAME[d.k].toLowerCase()+' washed away');continue}d.g.visible=d.exp-now>20e3||Math.floor(now/180)%2===0;d.t+=dt;d.it.position.y=.14+Math.max(0,Math.sin(d.t*2.2))*.06;d.g.rotation.y+=dt*.6}}
$('#bBag').onclick=()=>{if(bagDrag.ate){bagDrag.ate=false;return}toggleBag()};renderBagIcon();
$('#bJump').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();jump()});$('#eqChip').onclick=()=>{if(game.mapOpen){closeMap();return}equip(null)};$('#bRot').onclick=e=>{e.stopPropagation();rotateBuild()};/* the red X also folds the map away */

/* ---------- emotes ---------- */
ICON.npchome=ICON.house;
/* clothing pictures for the Clothes grid, drawn in the colour you picked */
export function wearIcon(k,id,c){const S='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">',dk='#'+new THREE.Color(c).multiplyScalar(.78).getHexString(),jc=new THREE.Color(c),tie=jc.r>.6&&jc.g<.45?'#f2b705':'#d9213b';
 if(k==='shirt'&&id==='buttonup')return S+`<path d="M11 5h10l7 5-3 7-3-2v13H10V15l-3 2-3-7z" fill="${c}"/><path d="M12.5 5l3.5 11 3.5-11z" fill="#fbf6ec"/><path d="M12.5 5l3.5 11-5-5.5zM19.5 5L16 16l5-5.5z" fill="${dk}"/><path d="M15 7.5h2l.9 3.5L16 18l-1.9-7z" fill="${tie}"/><circle cx="16" cy="21.5" r=".9" fill="#3a2342" stroke="none"/><circle cx="16" cy="24.5" r=".9" fill="#3a2342" stroke="none"/></svg>`;
 if(k==='shirt')return S+`<path d="M11 5c1 2 3 3 5 3s4-1 5-3l7 5-3 6-3-2v14H10V14l-3 2-3-6z" fill="${c}"/><path d="M12.5 5.6c1 1.6 2 2.4 3.5 2.4s2.5-.8 3.5-2.4" fill="none" stroke="${dk}" stroke-width="1.4"/></svg>`;
 if(k==='pants')return S+`<path d="M9 5h14l2 22h-6l-3-14-3 14H7z" fill="${c}"/><path d="M9 8.5h14" stroke="${dk}"/></svg>`;
 if(k==='shoes'&&id==='dress'){const sc=c==='#fbf6ec'?'#3b2a2e':c;return S+`<path d="M3 21c0-4 3-6 7-6 3 0 5-3 6-6h3c0 4 2 6 6 7 3 1 4 3 4 5v3H3z" fill="${sc}"/><path d="M3 24h26" stroke-width="2.4"/></svg>`}
 if(k==='shoes')return S+`<path d="M3 20c0-5 3-8 6-8 2 0 3 2 6 2l3-5h4c1 4 4 6 7 7 1 .5 1 2 1 4H3z" fill="${c}"/><path d="M3 20h27v3.5c0 1-1 1.5-2 1.5H5c-1 0-2-.5-2-1.5z" fill="#fbf6ec"/><path d="M17 12l2 2M19.5 10.5l2 2" stroke-width="1.4"/></svg>`;
 if(k==='hat'&&id==='none')return S+`<circle cx="16" cy="16" r="10" fill="none" stroke="rgba(58,35,66,.45)" stroke-width="2.4"/><path d="M9 23L23 9" stroke="rgba(58,35,66,.45)" stroke-width="2.4"/></svg>`;
 return S+`<rect x="6" y="6" width="20" height="20" rx="5" fill="${c}"/></svg>`}
ICON.w_buttonup=wearIcon('shirt','buttonup','#2b3a67');
ICON.w_dress=wearIcon('shoes','dress','#3b2a2e');
ICON.shovel='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-linejoin="round" stroke-linecap="round"><path d="M26 5 13 18" stroke-width="5"/><path d="M26 5 13 18" stroke="#a8743f" stroke-width="2.4"/><path d="M23 3l6 6" stroke-width="4.4"/><path d="M23 3l6 6" stroke="#a8743f" stroke-width="1.8"/><path d="M15 12l5 5-7 8c-2.4 2.4-5.6 2.4-7.4.6S4 20.4 6.6 18z" fill="#c9ced6" stroke-width="2.2"/></svg>';
ICON.water='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><rect x="5" y="5" width="22" height="22" rx="4" fill="#26c6da"/><path d="M9 13c2-2 3.5 2 5.5 0s3.5 2 5.5 0 3 2 3 0M9 20c2-2 3.5 2 5.5 0s3.5 2 5.5 0 3 2 3 0" fill="none" stroke="#e8fbff" stroke-width="1.8" stroke-linecap="round"/></svg>';
ICON.dock='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round"><rect x="3" y="20" width="26" height="9" rx="1" fill="#26c6da" stroke="none"/><rect x="4" y="11" width="24" height="8" rx="1.5" fill="#c98d5a"/><path d="M10 11v8M16 11v8M22 11v8" stroke-width="1.6"/><path d="M8 19v8M24 19v8" stroke="#8b5a3c" stroke-width="3"/></svg>';
Object.assign(INAME,{shovel:'Shovel',water:'Water',dock:'Dock'});
const EICON={wave:'<svg viewBox="0 0 24 24" fill="#ffd2a8" stroke="#3a2342" stroke-width="2" stroke-linejoin="round"><path d="M7 21c-3-3-4-6-4-9l2-1 3 3V4a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8c0 4-3 8-7 8z"/></svg>',
 dance:'<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linecap="round"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="3" fill="#ff7ac6"/><circle cx="17.5" cy="16" r="3" fill="#ff7ac6"/></svg>',
 sleep:'<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h7l-7 8h7M14 4h6l-6 7h6"/></svg>',
 sit:'<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v10h11v8M7 13v8M7 9h9"/></svg>'};
function renderEmotes(){const cur=game.me&&game.me.c.emote&&game.me.c.emote.k;$('#emotes').innerHTML=EMOTES.map(k=>`<button type="button" class="btn ghost ${cur===k?'on':''}" data-em="${k}">${EICON[k]}${cap(k)}</button>`).join('')}
// emotes sit in the chat panel now: T opens it without the keyboard
export function toggleEmotes(v){const open=!$('#chatBar').classList.contains('hide'),want=v===undefined?!open:v;if(want)openChat(true);else if(open)closeChat()}
function doEmote(k){if(!game.me||game.hall)return;closeMap();if(game.me.c.emote&&game.me.c.emote.k===k){stopEmote();return}game.me.c.act=null;game.me.c.emote={k,t:0};NET.fx(6,EMOTES.indexOf(k)+1)}
export function react(c,k){c.react={k,t:0,d:{clap:2.2,wave:2.4,shake:1.6,nod:1.6,facepalm:2.4,laugh:2.2}[k]||2}}
export function doReact(k){if(!game.me||!game.hall||game.hall.phase!=='meet')return;react(game.me.c,k);NET.fx(10,REACTS.indexOf(k)+1)}
export function stopEmote(){if(game.me&&game.me.c.emote){game.me.c.emote=null;NET.fx(6,0)}}
$('#emotes').addEventListener('click',e=>{const b=e.target.closest('[data-em]');if(!b)return;e.preventDefault();doEmote(b.dataset.em);closeChat()});

/* ---------- jump style ---------- */

/* ---------- chat: what you say floats above your head ---------- */
export const says=[];
/* the speaker's name sits on a pill at the bubble's top-left corner, in the colour of their top */
function namePill(name,col){const b=document.createElement('b');b.className='snm';b.textContent=name;col=col||'#ffc93c';b.style.background=col;
 const c=new THREE.Color(col),l=.2126*c.r+.7152*c.g+.0722*c.b;b.style.color=l>.45?'#3a2342':'#fff';return b}
function speakerName(who){return String((who===game.me?game.P.username:who.name||who.c.name)||'').trim()}
export function sayOver(who,text,max){text=String(text||'').replace(/\s+/g,' ').trim().slice(0,max||80);if(!text||!who||!who.c)return;if(who===game.thomas&&text!=='...')gibberish(text,who.pos.x,who.pos.z);
 for(let i=says.length-1;i>=0;i--)if(says[i].who===who){says[i].d.remove();says.splice(i,1)}
 if(game.hall&&game.hall.phase==='meet'&&(who===game.me?myId():who.id)===game.hall.floor)game.hall.talk=Math.min(6,2+text.length*.06);/* everyone nods along */
 const d=document.createElement('div');d.className='say';const nm=speakerName(who);if(nm){d.classList.add('named');d.append(namePill(nm,who===game.me?game.P.app.topC:(who.app&&who.app.topC)||who.c.shirt))}const tx=document.createElement('span');if(who===game.thomas)tx.append(thHL(text));else tx.textContent=text;d.append(tx);$('#says').appendChild(d);says.push({who,d,life:Math.min(9,3.5+text.length*.08)})}
function updateSays(dt){for(let i=says.length-1;i>=0;i--){const s=says[i];s.life-=dt;const c=s.who.c;
 if(s.life<=0||!c||!c.g.parent){s.d.remove();says.splice(i,1);continue}
 c.head.getWorldPosition(V2);V.set(V2.x,V2.y+1.05,V2.z).project(cam);s.d.style.left=(V.x*.5+.5)*gW()+'px';s.d.style.top=Math.max((-V.y*.5+.5)*gH(),s.d.offsetHeight+84)+'px';/* stays clear of the name boxes */s.d.style.opacity=Math.min(1,s.life*2);s.d.style.display=V.z>1?'none':''}}
function openChat(noKeys){if(game.mode!=='play')return;if(bagOpen)toggleBag(false);renderEmotes();$('#chatBar').classList.remove('hide');$('#bChat').classList.add('on');
 if(!noKeys&&!(game.touchMode||matchMedia('(pointer:coarse)').matches))setTimeout(()=>$('#chatIn').focus(),30)}/* on phones the keyboard waits for a tap on the text box, so the emotes stay in view */
function closeChat(){$('#chatIn').blur();$('#chatBar').classList.add('hide');$('#bChat').classList.remove('on')}
$('#bChat').onclick=()=>$('#chatBar').classList.contains('hide')?openChat():closeChat();
$('#chatX').onclick=closeChat;
$('#chatBar').addEventListener('submit',e=>{e.preventDefault();const t=$('#chatIn').value.replace(/\s+/g,' ').trim().slice(0,80);$('#chatIn').value='';if(t&&game.me){sayOver(game.me,t);NET.send({t:'chat',text:t});askThomas(t)}closeChat()});
/* talking to Thomas: say something near him and he answers (an AI on the server writes his lines); with other players close by, start with "Thomas" */
const TH_EAR=5.5;
/* "follow me": Thomas tags along behind whoever asked for about 15 s, then goes back to his day. Every client sees the chat, so each one runs the same follow. */
const FOLLOW_RX=/\bfollow me\b/i,FOL_YES=['Lead the way!','Right behind you!','Ooh, an adventure! Go on, go on!','Okay! But no running into the sea.','Where are we going? I love surprises!'],FOL_BYE=['Okay, I have cat things to do now!','That was fun! Back to my rounds.','My paws are tired. See you later!'];
export function wantsFollow(q,t){const th=game.thomas;if(!th||!q||!q.pos||!FOLLOW_RX.test(t)||th.flee>0)return false;const dd=o=>Math.hypot(o.pos.x-th.pos.x,o.pos.z-th.pos.z);if(dd(q)>TH_EAR)return false;
 const others=[game.me,...game.bots].filter(o=>o&&o!==q&&o.pos&&o.c&&o.c.g.parent&&dd(o)<TH_EAR+1.5);return !others.length||/^\s*thomas\b/i.test(t)}
export function startFollow(q){const th=game.thomas;th.fol={q,until:performance.now()/1000+15};th.c.emote=null;sayOver(th,FOL_YES[Math.floor(Math.random()*FOL_YES.length)]);th.listen=2.5}
function followStep(th,dt){const f=th.fol;if(!f)return false;const q=f.q;if(performance.now()/1000>f.until||!q||!q.c||!q.c.g.parent||Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z)>25){th.fol=null;if(q&&q.c&&q.c.g.parent)sayOver(th,FOL_BYE[Math.floor(Math.random()*FOL_BYE.length)]);return false}
 if(th.talk>0)return false;const dx=q.pos.x-th.pos.x,dz=q.pos.z-th.pos.z,d=Math.hypot(dx,dz);th.c.emote=null;th.folMv=false;th.folSp=.6;
 if(d>1.8){catStep(th,q.pos.x-dx/d*1.4,q.pos.z-dz/d*1.4,d>4?7.6:Math.max(2.2,d*1.9),dt);th.folMv=true;th.folSp=d>4?1.2:.7}th.yaw=turnTo(th.yaw,Math.atan2(dx,dz),dt*(th.folMv?10:6));return true}
function askThomas(t){const th=game.thomas;if(!th||!game.me||game.mode!=='play'||(game.hall&&game.hall.phase==='meet')||th.talk>0||th.flee>0)return;const dd=q=>Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z);if(dd(game.me)>TH_EAR)return;
 const crowd=game.bots.some(b=>b.pos&&b.c&&b.c.g.parent&&dd(b)<TH_EAR+1.5);if(crowd&&!/^\s*thomas\b/i.test(t))return;
 if(FOLLOW_RX.test(t)){if(wantsFollow(game.me,t))startFollow(game.me);return}/* handled on every client, no AI needed */
 if(NET.on){if(NET.ws&&NET.ws.readyState===1)NET.send({t:'thomas',text:t,ctx:thomasCtx()});return}
 thomasHear({op:'think',id:myId()});setTimeout(()=>thomasHear({op:'say',id:myId(),text:/\?/.test(t)&&Math.random()<.5?islandFact():smallTalk((game.P.username||'').trim()||'friend')}),1200)}/* offline demo: no AI, so he answers with his usual lines */
function thomasCtx(){const nT=game.trees.filter(t=>Math.hypot(t.x,t.z)<29).length;return{time:($('#clock .t')||{}).textContent||'',trees:nT,palms:game.trees.length-nT,players:[game.P.username,...game.bots.map(b=>b.name||(b.c&&b.c.name))].filter(Boolean).slice(0,6)}}
export function thomasHear(m){const th=game.thomas;if(!th)return;const q=m.id===myId()?game.me:game.party.find(p=>p.id===m.id&&!p.you);th.listenTo=q||th.listenTo;
 if(m.op==='think'){th.listen=15;th.c.emote=null;sayOver(th,'...');const sy=says[says.length-1];if(sy&&sy.who===th){sy.life=15;sy.d.classList.add('think')}return}
 if(m.op==='say'&&m.text){sayOver(th,m.text,170);th.listen=Math.min(9,2.5+m.text.length*.06)}}
$('#chatIn').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeChat()}});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||game.paused)return;if(e.code==='Enter'&&game.mode==='play'&&!game.placing&&!target){e.preventDefault();e.stopImmediatePropagation();openChat()}},true);

/* ---------- passport: tap a name at the top ---------- */
function myHomeIsland(){return Object.values(DB.islands()).filter(i=>i.owner===game.P.id||(NET.pid&&i.owner===NET.pid)).sort((a,b)=>(b.created||0)-(a.created||0))[0]||null}
export function myHome(){const mine=Object.values(DB.islands()).filter(i=>i.owner===game.P.id||(NET.pid&&i.owner===NET.pid)).sort((a,b)=>(b.created||0)-(a.created||0));return mine.length?mine[0].name:''}
const PS={r:null,scene:null,cam:null,c:null,yaw:0,drag:null,open:false};
function passScene(){if(PS.r)return;PS.r=new THREE.WebGLRenderer({antialias:true,alpha:true});PS.r.setPixelRatio(Math.min(devicePixelRatio,2));
 PS.scene=new THREE.Scene();PS.scene.add(new THREE.HemisphereLight(0xfff4e0,0x6fb6c8,.8));const d=new THREE.DirectionalLight(0xfff0d0,.75);d.position.set(2,4,5);PS.scene.add(d);
 PS.cam=new THREE.PerspectiveCamera(30,1,.1,50);
 const el=$('#pPhoto');el.prepend(PS.r.domElement);
 el.addEventListener('pointerdown',e=>{PS.drag=gp(e).x;el.setPointerCapture(e.pointerId)});
 el.addEventListener('pointermove',e=>{if(PS.drag===null)return;const x=gp(e).x;PS.yaw+=(x-PS.drag)*.014;PS.drag=x});
 el.addEventListener('pointerup',()=>PS.drag=null);el.addEventListener('pointercancel',()=>PS.drag=null)}
export const friends=()=>game.P.friends||(game.P.friends=[]),isFriend=id=>friends().some(f=>f.id===id);
export const fmtSeen=t=>{if(!t)return'A while ago';const d=new Date(t),n=new Date(),hm=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
 if(d.toDateString()===n.toDateString())return'Today, '+hm;const y=new Date(n-864e5);if(d.toDateString()===y.toDateString())return'Yesterday, '+hm;return d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+', '+hm};
function friendSnap(pl){return{id:pl.id,name:pl.name,app:pl.app,home:pl.home||'',level:pl.level||1,seen:Date.now()}}
// friends you're playing with keep their saved passport up to date
let fSync=0;function syncFriends(dt){fSync-=dt;if(fSync>0||!game.P||!game.P.friends||!game.P.friends.length)return;fSync=5;let ch=false;
 for(const pl of game.party){if(pl.you)continue;const i=game.P.friends.findIndex(f=>f.id===pl.id);if(i>=0){game.P.friends[i]={...game.P.friends[i],...friendSnap(pl)};ch=true}}if(ch)store.set('th_player',game.P)}
function renderFriendBtn(){const b=$('#pFriend'),id=PS.id,pl=PS.pl;b.classList.toggle('hide',!id||PS.you);if(!id||PS.you)return;
 const f=isFriend(id);b.className='btn '+(PS.unf?'':f?'ghost':'sun');b.textContent=PS.unf?'Remove friend?':f?'★ Friends':'+ Add Friend'}
$('#pFriend').onclick=()=>{const id=PS.id;if(!id)return;
 if(!isFriend(id)){const pl=game.party.find(p=>p.id===id);if(!pl)return;friends().push({...friendSnap(pl),added:Date.now()});save('friend');toast(pl.name+' is now your friend!');PS.unf=false}
 else if(!PS.unf){PS.unf=true;clearTimeout(PS.unfT);PS.unfT=setTimeout(()=>{PS.unf=false;renderFriendBtn()},3000)}
 else{const f=friends().find(f=>f.id===id);game.P.friends=friends().filter(f=>f.id!==id);save('friend');toast('Removed '+(f?f.name:'them')+' from friends');PS.unf=false;if(!$('#mFList').dataset.from)renderFList()}
 renderFriendBtn()};
export function renderFList(){const fl=friends(),el=$('#flist');$('#bSim').classList.toggle('hide',NET.on||!game.island||game.party.length>=4);
 if(!fl.length){el.innerHTML='<p class="fempty">No friends yet. Tap a player\'s name at the top of the screen to open their passport, then press Add Friend.</p>';return}
 el.innerHTML=fl.slice().sort((a,b)=>(game.party.some(p=>p.id===b.id)-game.party.some(p=>p.id===a.id))||a.name.localeCompare(b.name)).map(f=>{const a=fixApp({...(f.app||{})}),here=game.party.some(p=>p.id===f.id);
  return`<button class="btn ghost frow" data-fid="${esc(f.id)}"><div class="av pic"><img alt="" src="${headPic(a)}"></div><div class="fi"><span class="fn">${esc(f.name)}</span><span class="fh">${esc(f.home||'Home island not set')}</span></div>${here?'<span class="on">● Here now</span>':''}</button>`}).join('')}
$('#flist').addEventListener('click',e=>{const b=e.target.closest('[data-fid]');if(b)openPassport(b.dataset.fid)});
function openPassport(id){let pl=game.party.find(p=>p.id===id),off=null;if(!pl){off=friends().find(f=>f.id===id);if(!off)return;pl=off}passScene();
 const you=!!pl.you,app=you?game.P.app:pl.app,name=you?(game.P.username||'You'):pl.name,home=you?myHome():pl.home;PS.id=id;PS.you=you;PS.unf=false;
 if(PS.c)PS.scene.remove(PS.c.g);PS.c=buildChar(app||{});setHeld(PS.c,you?game.P.eq:pl.c&&pl.c.heldK);PS.scene.add(PS.c.g);PS.yaw=-.35;
 $('#pName').textContent=name;$('#pHome').textContent=home||'Not set yet';$('#pHomeEdit').classList.toggle('hide',!(you&&myHomeIsland()));$('#pHomeForm').classList.add('hide');$('#pHome').classList.remove('hide');$('#pLv').textContent=you?game.P.level:pl.level;
 $('#pSinceRow').classList.toggle('hide',!you);$('#pSince').textContent=you?new Date(game.P.created||Date.now()).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';
 $('#pSeen').textContent=off?fmtSeen(off.seen):'Online now';renderFriendBtn();{const rl=off?null:roleOf(id);$('#pRoleRow').classList.toggle('hide',!rl);if(rl)$('#pRole').textContent=ROLE_NAME[rl]}$('#bAdmin').classList.toggle('hide',!(you&&isAdminMe()&&!game.hall&&game.mode==='play'));$('#bSet').classList.toggle('hide',!you);
 ['#pCustom','#pEdit','#pActs'].forEach(q=>$(q).classList.toggle('hide',!you));$('#pNameForm').classList.add('hide');$('.pnrow').classList.remove('hide');$('#pStamp').textContent=home||(game.island&&game.island.name)||'Tidehollow';
 openModal('mPass');PS.open=true}
function renderPassport(dt){if(!PS.open||!PS.c)return;if($('#mPass').classList.contains('hide')){PS.open=false;return}
 const el=$('#pPhoto'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
 if(PS.w!==w||PS.h!==h){PS.w=w;PS.h=h;PS.r.setSize(w,h,false);PS.cam.aspect=w/h;PS.cam.updateProjectionMatrix()}
 const ch=PS.c.h,dist=w/h<.8?5.4:4.1;PS.cam.position.set(0,1.05*ch+.4,dist);PS.cam.lookAt(0,.78*ch+.2,0);
 PS.c.g.rotation.y=PS.yaw;animChar(PS.c,dt,false);
 const ow=OL.w.value,oa=OL.asp.value;OL.w.value=4/h;OL.asp.value=w/h;PS.r.render(PS.scene,PS.cam);OL.w.value=ow;OL.asp.value=oa}
/* settings (hamilton): sound on/off; keep the inventory open while picking items (off by default: it closes after a pick) */
game.P.set=Object.assign({sound:true,keepBag:false},game.P.set||{});
$('#bSet').onclick=()=>{$('#setSound').checked=game.P.set.sound!==false;$('#setBag').checked=!!game.P.set.keepBag;openModal('mSet')};
$('#setSound').onchange=e=>{game.P.set.sound=e.target.checked;store.set('th_player',game.P);if(game.P.set.sound)tapSound()};
$('#setBag').onchange=e=>{game.P.set.keepBag=e.target.checked;store.set('th_player',game.P)};
function bagPick(k){equip(k);if(!game.P.set.keepBag&&bagOpen)toggleBag(false)}
function openMine(){const m=game.party.find(p=>p.you);if(m&&game.mode==='play')openPassport(m.id)}
/* the mayor renames their home island */
$('#pHomeEdit').onclick=()=>{const h=myHomeIsland();if(!h)return;$('#pHome').classList.add('hide');$('#pHomeEdit').classList.add('hide');const f=$('#pHomeForm'),i=$('#pHomeIn');f.classList.remove('hide');i.value=h.name||'';i.focus();i.select()};
$('#pHomeForm').addEventListener('submit',async e=>{e.preventDefault();const h=myHomeIsland(),n=$('#pHomeIn').value.replace(/[^\w ]/g,'').replace(/\s+/g,' ').trim().slice(0,20),b=e.target.querySelector('button');if(!h||!n)return;
 const done=nm=>{h.name=nm;DB.putIsland(h);if(game.island&&game.island.code===h.code){game.island.name=nm;renderHUD()}$('#pHome').textContent=nm;$('#pStamp').textContent=nm;$('#pHomeForm').classList.add('hide');$('#pHome').classList.remove('hide');$('#pHomeEdit').classList.remove('hide');toast('Your island is now called '+nm)};
 if(n===h.name)return done(n);if(!NET.on)return done(n);b.disabled=true;
 try{const r=await NET.api('/api/island/'+encodeURIComponent(h.code)+'/rename',{token:NET.token,name:n});done(r.name)}catch(err){toast(err.message==='sheet_update_needed'?'Renaming islands isn\'t switched on yet':err.message==='not_mayor'?'Only the mayor can rename it':'Could not rename: '+err.message)}finally{b.disabled=false}});
$('#pEdit').onclick=()=>{$('.pnrow').classList.add('hide');const f=$('#pNameForm'),i=$('#pNameIn');f.classList.remove('hide');i.value=(game.P.username||'').trim();i.focus();i.select()};
$('#pNameIn').addEventListener('input',e=>{const v=e.target.value.replace(/[^\w ]/g,'').slice(0,14);if(v!==e.target.value)e.target.value=v});
$('#pNameIn').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();$('#pNameForm').classList.add('hide');$('.pnrow').classList.remove('hide')}});
$('#pNameForm').addEventListener('submit',async e=>{e.preventDefault();const u=$('#pNameIn').value.replace(/\s+/g,' ').trim(),b=e.target.querySelector('button');
 const done=()=>{$('#pNameForm').classList.add('hide');$('.pnrow').classList.remove('hide');$('#pNameIn').blur()};
 if(u===(game.P.username||'').trim()){done();return}if(u.length<2){toast('Names need at least 2 letters or numbers');return}
 b.disabled=true;try{if(NET.on&&NET.token)await NET.api('/api/profile',{token:NET.token,username:u,app:game.P.app});
  game.P.username=u;NET.saveSess();save('rename',true);const ps=game.me&&{pos:game.me.pos.clone(),yaw:game.me.yaw};makeMe();if(ps){game.me.pos.copy(ps.pos);game.me.yaw=ps.yaw}NET.send({t:'look',app:game.P.app,name:u});renderHUD();
  $('#pName').textContent=u;done();toast('You\'re now '+u)}catch(err){toast('Could not change your name: '+err.message)}finally{b.disabled=false}});
$('#mPass').addEventListener('pointerdown',e=>{if(!e.target.closest('.card'))closeModals()});
$('#hud').addEventListener('animationend',e=>{if(e.animationName==='pop'&&e.target.classList.contains('pb'))e.target.classList.add('seen')});
$('#hud').addEventListener('click',e=>{const b=e.target.closest('.pb');if(b&&game.mode==='play')openPassport(b.dataset.id)});

/* ---------- Thomas, the island cat ---------- */
view.camShake=0;game.thomas=null;
function buildCat(){const fur='#f4a04f',a={legacy:true,height:.86,head:'wide',skin:fur,hair:'none',brows:'soft',eyes:'dot',eyeC:'#2f9c5a',nose:'none',mouth:'none',wear:'none',top:'tee',topC:'#2ec4b6',botC:fur,shoeC:'#fff1e0'};
 const c=buildChar(a,'Thomas'),H=c.head,F=tm(fur),cream=tm('#fff1e0'),pink=tm('#ff9fb4'),dk=tm('#c8742c'),ink=tm('#2a1e2e');
 for(const o of[...H.children])if(o.isMesh&&o.scale.x===.07&&o.scale.y===.1)o.visible=false;// people ears off, cat ears on
 for(const s of[-1,1]){const e=mesh(new THREE.ConeGeometry(.16,.3,4),F);e.position.set(s*.28,.36,-.02);e.rotation.set(0,Math.PI/4,-s*.38);H.add(e);
  const i=mesh(new THREE.ConeGeometry(.08,.16,4),pink,false);i.position.set(s*.27,.35,.06);i.rotation.set(0,Math.PI/4,-s*.38);H.add(i)}
 const mz=mesh(SPH,cream);mz.scale.set(.17,.11,.09);mz.position.set(0,-.13,.34);H.add(mz);
 const ns=mesh(SPH,pink,false);ns.scale.set(.05,.035,.03);ns.position.set(0,-.08,.43);H.add(ns);
 for(const s of[-1,1]){const m=mesh(new THREE.TorusGeometry(.035,.01,5,10,Math.PI),ink,false);m.rotation.z=Math.PI;m.position.set(s*.035,-.14,.43);H.add(m);m.userData.fe='mouth';
  for(const k of[-1,1]){const w=mesh(new THREE.BoxGeometry(.24,.012,.012),ink,false);w.position.set(s*.27,-.11+k*.035,.3);w.rotation.set(0,-s*.35,s*k*.12);H.add(w)}}
 for(const x of[-.1,0,.1]){const st=mesh(new THREE.BoxGeometry(.05,.13,.03),dk,false);st.position.set(x,.27,.3);st.rotation.x=-.75;H.add(st)}
 const tail=new THREE.Group();tail.position.set(0,.5,-.3);c.lower.add(tail);
 for(let i=0;i<6;i++){const b=mesh(SPH,i===5?cream:F);b.scale.setScalar(.075-i*.003);b.position.set(0,i*i*.012,-.07-i*.08);tail.add(b)}
 addOutline(c.rig);c.tail=tail;catFace(c,H,ink);return c}
export function catPath(seed){const r=mulberry(seed^0x5eed);/* he roams the grass, the beach, the dock and a little way into the shallows */const ok=(x,z)=>(onDock(x,z)||onRamp(x,z)||Math.hypot(x,z)<Math.min(39.5*shapeF(Math.atan2(z,x)),swimLimit(x,z)-1.2))&&!game.colliders.some(c=>!c.cat&&c!==mailbox&&c.x<900&&Math.hypot(c.x-x,c.z-z)<(c.r||0)+.9);/* only things every player has (your own mailbox and rooms don't count) */
 const clear=(a,b)=>{const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.5);for(let i=1;i<=n;i++){const t=i/n;if(!ok(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}return true};
 let st=null;for(let k=0;k<200&&!st;k++){const[x,z]=polar(Math.sqrt(r())*18,r()*6.28);if(ok(x,z))st={x,z}}if(!st)st={x:0,z:0};{const hm=game.civic.npc&&game.civic.npc.thomas;if(hm){const d={x:hm.x+Math.sin(hm.rot||0)*3.1,z:hm.z+Math.cos(hm.rot||0)*3.1};if(ok(d.x,d.z))st=d}}/* with a home, every loop of his walk starts and ends at his door */
 /* paths players lay (hamilton): the more path the island has, the more of his walks follow it. Sorted, so every player works out the same route */
 const pk=[...game.pathSet].sort(),pw=Math.min(.8,pk.length/50),pc=k=>{const[x,z]=k.split(',').map(Number);return{x:x+.5,z:z+.5}};
 const onPath=last=>{const near_=pk.filter(k=>{const c=pc(k);return Math.hypot(c.x-last.x,c.z-last.z)<14});if(near_.length<3)return null;
  const s0=near_[Math.floor(r()*near_.length)],c0=pc(s0);if(!ok(c0.x,c0.z)||!clear(last,c0))return null;
  const prev=new Map([[s0,null]]),q=[s0],far=[];while(q.length&&prev.size<400){const k=q.shift(),[x,z]=k.split(',').map(Number),dd=(far.length,0);
   for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=(x+a)+','+(z+b);if(!prev.has(n)&&game.pathSet.has(n)){const c=pc(n);if(!ok(c.x,c.z))continue;prev.set(n,k);q.push(n);far.push(n)}}}
  const cand=far.slice(Math.floor(far.length*.4));if(!cand.length)return null;let k=cand[Math.floor(r()*cand.length)];const way=[];while(k){way.push(k);k=prev.get(k)}way.reverse();
  const out=[{...c0,go:true}];for(let i=2;i<way.length-1;i+=2)out.push({...pc(way[i]),go:true});out.push(pc(way[way.length-1]));return out};
 const pts=[st];for(let i=0;i<30;i++){const last=pts[pts.length-1];let nx=null;
  if(i%7===3){/* an outing: down to the shore and into the shallows, or along the dock */const toDock=r()<.35,va=(r()-.5)*.8,vb=(r()-.5)*1.4;
   if(toDock&&game.dock){const a=dockW(-1.6,va),b=dockW(DOCK_L-1.2,vb);if(clear(last,a)){pts.push(a,b,a);continue}}
   const ang=Math.atan2(last.z,last.x)+(r()-.5)*.6;for(const R of[37.8,36,33.5,31]){const c={x:Math.cos(ang)*R*shapeF(ang),z:Math.sin(ang)*R*shapeF(ang)};if(ok(c.x,c.z)&&clear(last,c)){nx=c;break}}}
  {const hm=game.civic.npc&&game.civic.npc.thomas;if(hm&&i%5===2){const door={x:hm.x+Math.sin(hm.rot||0)*3.1,z:hm.z+Math.cos(hm.rot||0)*3.1};if(ok(door.x,door.z)&&clear(last,door)){pts.push(door);continue}}}/* he pops home now and then */
  if(pk.length>=3&&r()<pw){const w=onPath(last);if(w){pts.push(...w);continue}}
  for(let k=0;k<40&&!nx;k++){const a=r()*6.28,d=3+r()*7,c={x:last.x+Math.cos(a)*d,z:last.z+Math.sin(a)*d};if(ok(c.x,c.z)&&Math.hypot(c.x,c.z)<27*shapeF(Math.atan2(c.z,c.x))&&clear(last,c))nx=c}if(!nx)break;pts.push(nx)}/* everyday wandering stays mostly on the grass */
 const route=pts.concat(pts.slice(0,-1).reverse()),legs=[];let t=0;
 for(let i=0;i<route.length-1;i++){const a=route[i],b=route[i+1],w=Math.hypot(b.x-a.x,b.z-a.z)/1.6,rest=b.go?0:1.5+r()*5;legs.push({a,b,t0:t,w,rest});t+=w+rest}
 return{legs,total:t||1,st}}
// Where Thomas is comes from the island seed and the clock, so every player sees him in the same spot without extra network traffic.
function catAt(pa,tm){let s=((tm%pa.total)+pa.total)%pa.total;for(const L of pa.legs)if(s<L.t0+L.w+L.rest){const u=clamp((s-L.t0)/L.w,0,1);return{x:L.a.x+(L.b.x-L.a.x)*u,z:L.a.z+(L.b.z-L.a.z)*u,yaw:Math.atan2(L.b.x-L.a.x,L.b.z-L.a.z),moving:u<1}}return{x:pa.st.x,z:pa.st.z,yaw:0,moving:false}}
/* Thomas in the same spot for everyone (hamilton): his route comes from the island and the clock, so phones must agree on both.
   The clock: the server's time from welcome (NET.skew). The island: whenever anything he walks around changes, every phone re-plans after the same pause */
const wNow=()=>Date.now()+(NET.skew||0);
let thSig='',thSigT=0;
function thomasSync(dt){if(!game.thomas||!game.island)return;thSigT-=dt;if(thSigT>0)return;thSigT=1;
 let n=0,sx=0;for(const c of game.colliders)if(!c.cat&&c!==mailbox&&c.x<900){n++;sx+=Math.round(c.x*10)+Math.round(c.z*7)}
 const sig=n+'|'+sx+'|'+game.pathSet.size+'|'+JSON.stringify(game.civic.npc||{})+'|'+(game.dock?[game.dock.x,game.dock.z,game.dock.rot].join():'-');
 if(sig!==thSig){thSig=sig;clearTimeout(thomasSync.t);thomasSync.t=setTimeout(()=>{if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},1500)}}
export function makeThomas(seed){thSig='';if(game.thomas)scene.remove(game.thomas.c.g);const c=buildCat(),path=catPath(seed),s=catAt(path,wNow()/1000);
 c.h=c.h||.9;game.thomas={c,path,pos:new THREE.Vector3(s.x,0,s.z),yaw:s.yaw,talk:0,flee:0,cat:true};game.thomas.col={x:s.x,z:s.z,r:.42,cat:true};game.colliders.push(game.thomas.col);scene.add(c.g)}
const turnTo=(a,b,k)=>{let d=b-a;d=Math.atan2(Math.sin(d),Math.cos(d));return a+d*Math.min(1,k)};
// someone close by holding the axe scares him off
function nearTh(th){let best=null,bd=th.nearQ?3.6:3;for(const q of[game.me,...game.bots]){if(!q||!q.c||!q.c.g.parent||(q===game.me&&game.mode!=='play'))continue;const d=Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z);if(d<bd){bd=d;best=q}}th.nearQ=best;return best}
function threatOf(th){for(const q of[game.me,...game.bots]){if(!q||!q.c||q.c.heldK!=='axe'||(q===game.me&&game.mode!=='play'))continue;if(Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z)<(th.scaredOf===q?14:7))return q}return null}// once he's running he keeps going until there's real space between you
function catStep(th,tx,tz,sp,dt){// move toward a point at a capped speed, sliding round trees and staying on land
 const dx=tx-th.pos.x,dz=tz-th.pos.z,d=Math.hypot(dx,dz);if(d<1e-4)return 0;const st=Math.min(d,sp*dt);let nx=th.pos.x+dx/d*st,nz=th.pos.z+dz/d*st;
 for(const c of game.colliders){if(c===th.col)continue;const ex=nx-c.x,ez=nz-c.z,e=Math.hypot(ex,ez),m=.42+(c.r||0);if(e<m&&e>1e-4){nx=c.x+ex/e*m;nz=c.z+ez/e*m}}
 if(!onDock(nx,nz)&&!onRamp(nx,nz)){const r=Math.hypot(nx,nz),R=swimLimit(nx,nz)-.8;if(r>R){nx*=R/r;nz*=R/r}}
 th.pos.x=nx;th.pos.z=nz;return st}
function photog(th){if(game.me&&game.mode==='play'&&game.P.eq==='camera'&&game.me.c.camT>.9&&Math.hypot(game.me.pos.x-th.pos.x,game.me.pos.z-th.pos.z)<12)return game.me;for(const b of game.bots)if(b.c&&b.c.heldK==='camera'&&Math.hypot(b.pos.x-th.pos.x,b.pos.z-th.pos.z)<12)return b;return null}
const YELLS=['Meow!!','!@%!#@','HISS HISS','MRRROWW!','Put that DOWN!','#$%&!!','Not the stick!!','Hsssss!','Leave me ALONE!','Mew?! MEW!!'];
function updateThomas(dt){const th=game.thomas;if(!th)return;if(game.hall&&game.hall.phase==='meet'&&hallThomas(th,dt))return;const s=catAt(th.path,wNow()/1000);let moving=false,spd=.5;
 const thr=threatOf(th);th.scaredOf=thr;if(thr&&thr===game.me)th.chasedMe=Date.now();
 if(thr){th.fol=null;// run away, fast
  if(th.talk>0){th.talk=0;th.pages=null;$('#bubble').classList.add('hide')}th.c.emote=null;th.mim=false;th.flee=1.5;
  let ax=th.pos.x-thr.pos.x,az=th.pos.z-thr.pos.z,l=Math.hypot(ax,az)||1;ax/=l;az/=l;
  const r=Math.hypot(th.pos.x,th.pos.z);if(r>20*shapeF(Math.atan2(th.pos.z,th.pos.x))){const ux=th.pos.x/r,uz=th.pos.z/r;if(ax*ux+az*uz>0){let tx=-uz,tz=ux;if(tx*ax+tz*az<0){tx=-tx;tz=-tz}ax=tx;az=tz}}// near the shore: run along it, not into the sea
  // and he lets you know what he thinks of it
  th.yell=(th.yell||0)-dt;if(th.yell<=0){th.yell=1.5+Math.random()*1.3;let l;do l=YELLS[Math.floor(Math.random()*YELLS.length)];while(l===th.lastYell&&YELLS.length>1);th.lastYell=l;sayOver(th,l);const sy=says[says.length-1];if(sy&&sy.who===th)sy.life=1.6}
  catStep(th,th.pos.x+ax*3,th.pos.z+az*3,8.6,dt);th.yaw=turnTo(th.yaw,Math.atan2(ax,az),dt*14);moving=true;spd=1.5}
 else if(th.fol&&followStep(th,dt)){th.yell=0;moving=th.folMv;spd=th.folSp}
 else{th.yell=0;
 if(th.flee>0){th.flee-=dt;if(th.flee>0&&game.me)th.yaw=turnTo(th.yaw,Math.atan2(game.me.pos.x-th.pos.x,game.me.pos.z-th.pos.z),dt*6)}// catches his breath, watching you
 // a friendly cat: when someone right next to him does an emote, he does it with them
 let src=null;const near_=q=>Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z)<4.5;
 if(th.flee<=0){if(game.me&&game.mode==='play'&&game.me.c.emote&&near_(game.me))src=game.me;else for(const b of game.bots)if(b.c.emote&&near_(b)){src=b;break}}
 if(src){th.mim=true}else if(th.mim){th.mim=false;th.c.emote=null}
 if(th.flee>0){}
 else if(th.mim&&th.talk<=0){// joins in: steps to your side with a little space, then faces the camera
  const side=th.pos.x>=src.pos.x?1:-1,tx=src.pos.x+side*1.7,tz=src.pos.z+.2,dd=Math.hypot(tx-th.pos.x,tz-th.pos.z);
  if(dd>.12){catStep(th,tx,tz,2.4,dt);th.yaw=turnTo(th.yaw,Math.atan2(tx-th.pos.x,tz-th.pos.z),dt*10);moving=true;spd=.6;th.c.emote=null}
  else{if(!th.c.emote||th.c.emote.k!==src.c.emote.k)th.c.emote={k:src.c.emote.k,t:0};if(th.c.emote.k!=='sleep')th.yaw=turnTo(th.yaw,Math.atan2(cam.position.x-th.pos.x,cam.position.z-th.pos.z),dt*6)}}
 else if(th.talk>0){th.talk-=dt;if((th.pages&&th.pages.length)||th.sticky)th.talk=Math.max(th.talk,1.2);/* tutorials and missions wait for you: action or walking away ends them */th.yaw=turnTo(th.yaw,th.talkYaw,dt*8);if(th.talk<=0)$('#bubble').classList.add('hide')}
 else if(th.listen>0){th.listen-=dt;const q=th.listenTo;if(q&&q.pos)th.yaw=turnTo(th.yaw,Math.atan2(q.pos.x-th.pos.x,q.pos.z-th.pos.z),dt*6)}/* stops and looks at whoever is talking to him */
 else if(photog(th)){const q=photog(th),lx=q===game.me?cam.position.x:q.pos.x,lz=q===game.me?cam.position.z:q.pos.z;th.yaw=turnTo(th.yaw,Math.atan2(lx-th.pos.x,lz-th.pos.z),dt*6)}// stops and looks into the lens
 else if(nearTh(th)){const q=th.nearQ;th.yaw=turnTo(th.yaw,Math.atan2(q.pos.x-th.pos.x,q.pos.z-th.pos.z),dt*6)}/* someone came close: he stops and looks at them until they leave */
 else{const dx=s.x-th.pos.x,dz=s.z-th.pos.z,d=Math.hypot(dx,dz);
  // follow his route smoothly; if he fell behind (after a chat, an emote or a scare) he trots to catch up instead of jumping
  const blocked=game.me&&game.mode==='play'&&Math.hypot(game.me.pos.x-th.pos.x,game.me.pos.z-th.pos.z)<.95&&((game.me.pos.x-th.pos.x)*dx+(game.me.pos.z-th.pos.z)*dz)>0;// you're in his way: he waits
  th.lagT=d>1.5?(th.lagT||0)+dt:0;if(d>14||th.lagT>8){th.pos.x=s.x;th.pos.z=s.z;th.lagT=0;th.by=undefined}/* fell well behind (stuck on a building, a long chat): he pops back onto his route, so every player sees him in the same spot */else if(!blocked&&d>.01){const sp=d>1.5?3.4:Math.max(1.7,d*4);catStep(th,s.x,s.z,sp,dt);spd=d>1.5?.9:.5}
  moving=!blocked&&(d>.08||s.moving);if(d>.15&&!blocked)th.yaw=turnTo(th.yaw,Math.atan2(dx,dz),dt*8);else if(!blocked&&s.moving)th.yaw=turnTo(th.yaw,s.yaw,dt*8)}}
 th.c.swim=isSwim(th.pos.x,th.pos.z);th.c.swimMove=moving;th.pos.y=baseY(th,dt);th.c.g.position.copy(th.pos);th.c.g.rotation.y=th.yaw;th.col.x=th.pos.x;th.col.z=th.pos.z;
 animChar(th.c,dt,moving,spd);if(thr){const A=th.c.arms,w=Math.sin(game.T*19);A[0].rotation.z=-2.5+w*.55;A[1].rotation.z=2.5+w*.55;A[0].rotation.x=A[1].rotation.x=Math.sin(game.T*11)*.3}/* arms flailing as he runs */if(th.talk>0){const k=Math.min(1,th.talk,TALK-th.talk);th.c.head.rotation.x=(Math.sin(game.T*6)*.035+.03)*k;th.c.head.rotation.z+=Math.sin(game.T*3)*.015*k/* a gentle nod, not a sway */}else th.c.head.rotation.x=0;th.c.tail.rotation.y=Math.sin(game.T*(thr?9:2.6))*.4;th.c.tail.rotation.x=(thr?-.9:-.15)+Math.sin(game.T*1.7)*.12;
 {const tk=th.talk>0;if(th.c.tag)th.c.tag.visible=!tk;if(game.me&&game.me.c.tag&&game.P.username)game.me.c.tag.visible=!tk}// name tags step aside for the close-up
 updateThBub();if(th.talk>0){V.set(th.pos.x,th.pos.y+1.6,th.pos.z).project(cam);const b=$('#bubble'),w=b.offsetWidth,hx=(V.x*.5+.5)*gW(),cx=clamp(hx,w/2+14,gW()-w/2-14);b.style.left=cx+'px';b.style.top=Math.max(game.SAFE_T+16+b.offsetHeight,(-V.y*.5+.5)*gH()-6)+'px';/* sits just over his head (hamilton: was floating too high) */b.style.setProperty('--tx',clamp(hx-(cx-w/2),26,w-26)+'px')}}/* talk shot: the bubble sits at the top, the HUD steps aside (hamilton) */
// Thomas knows his island: a random fact, built from the island itself
function islandFact(){const n=(game.island&&game.island.name)||'this island',nT=game.trees.filter(t=>Math.hypot(t.x,t.z)<29).length,nP=game.trees.length-nT,ns=signs.length,here=game.party.length;
 const F=[`${n} has ${nT} trees and ${nP} palm trees. I've napped under every one.`,
  `The dock on ${n} points east, so it catches every sunrise.`,
  `${n} is about ${Math.round(74*(1+.03))} steps from one beach to the other.`,
  `You can swim a little way out from ${n}, but the sea gets big fast. Stay close!`,
  `Friends can visit ${n} with the code ${(game.island&&game.island.code)||'on your menu'}.`,
  `It's ${TOD.last||'a lovely time'} on ${n}. Island time follows the host's clock.`,
  here>1?`There are ${here} islanders on ${n} right now. Busy day!`:`It's just us on ${n} right now. Peaceful, isn't it?`,
  `Once you have a house on ${n}, your own mailbox sits right out front. Send a photo sometime!`,
  `The sand on ${n} is warmest in the afternoon. Perfect for a nap.`];
 return F[Math.floor(Math.random()*F.length)]}
const CAREFUL=['Please be careful with that thing!','You nearly gave me a heart attack! Please be careful!','That stick is for trees, not cats!','Phew... I thought I was done for. Please be careful!'];
const TALK=6;
const TIPS=[
 'The map shows the whole island. Open it from your backpack, or press M.',
 'With the camera out, tap to snap a photo. Use + and − to zoom in and out.',
 'Your photos are kept in your passport. Tap your name at the top of the screen to open it.',
 'In your passport you can change your look, rename yourself, see your friends and share your island.',
 'Drag things around in your backpack to sort them. Drag one out to drop it on the ground.',
 'Anyone can pick up something that\'s been dropped. If nobody does, it washes away after a few minutes!',
 'The stick whacks at trees. Just please don\'t wave it at me!',
 'Tap a player\'s name at the top to see their passport and add them as a friend.',
 'Take my picture and send it to me from your Photos. I love getting mail!'];
function sayThomas(t){if(game.thomas)game.thomas.sticky=false;for(let i=says.length-1;i>=0;i--)if(says[i].who===game.thomas){says[i].d.remove();says.splice(i,1)}/* one bubble at a time */const b=$('#bubble');b.innerHTML='';b.classList.add('named');b.append(namePill('Thomas',game.thomas&&game.thomas.c.shirt),thHL(t));b.classList.remove('more');b.classList.remove('hide');game.thomas.talk=TALK;gibberish(t,game.thomas.pos.x,game.thomas.pos.z);if(NET.on&&NET.ws&&NET.ws.readyState===1)NET.send({t:'thsay',text:String(t).slice(0,170)})}/* everyone else sees what he says to you (hamilton) */
/* tutorial and mission talks play as one paged conversation (action shows the next page); random facts and tips stay one per chat */
/* Thomas's lines: places and items in red, player names in blue */
const TH_WORDS=['town hall','palm trees','palm tree','mailbox','backpack','pockets','camera','photos','photo','beach','house','dock','trees','tree','flag','map','stick','sand path','permits','sea'];
function thHL(text){const f=document.createDocumentFragment(),rx=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),names=[game.P.username,...game.party.map(p=>p.name)].map(n=>String(n||'').trim()).filter(n=>n.length>1),isl=game.island&&game.island.name?[game.island.name]:[];
 const all=[...isl,...TH_WORDS,...names].sort((a,b)=>b.length-a.length);if(!all.length){f.append(text);return f}
 const re=new RegExp('(^|[^\\w])('+all.map(rx).join('|')+')(?![\\w])','gi'),low=names.map(n=>n.toLowerCase());let last=0,m;text=String(text);
 while((m=re.exec(text))){const st=m.index+m[1].length;f.append(text.slice(last,st));const e=document.createElement('span');e.className=low.includes(m[2].toLowerCase())?'hlN':'hlP';e.textContent=m[2];f.append(e);last=st+m[2].length}
 f.append(text.slice(last));return f}
function sayPages(list){const pg=list[0],o=typeof pg==='string'?{t:pg}:pg;sayThomas(o.t);thFace(o.face||'n');if(o.give)giveThomas(o.give);if(o.fly)giveFly(o.fly);if(o.then)o.then();game.thomas.sticky=true;game.thomas.pages=list.slice(1);$('#bubble').classList.toggle('more',game.thomas.pages.length>0)}
function talkThomas(){if(game.thomas.talk>0&&!$('#bubble').classList.contains('hide')&&game.thomas.pages&&game.thomas.pages.length){sayPages(game.thomas.pages);return}
 if(game.thomas.talk>0&&!$('#bubble').classList.contains('hide')){game.thomas.talk=0;game.thomas.pages=null;$('#bubble').classList.add('hide');return}/* action again ends the chat */
 let sticky=false;const nm=(game.P.username||'').trim()||'friend',sorry=game.thomas.chasedMe&&Date.now()-game.thomas.chasedMe<300000,now=performance.now();let line;
 game.thomas.pages=null;stopEmote();thFace('n');game.me.yaw=Math.atan2(game.thomas.pos.x-game.me.pos.x,game.thomas.pos.z-game.me.pos.z);game.thomas.talkYaw=Math.atan2(game.me.pos.x-game.thomas.pos.x,game.me.pos.z-game.thomas.pos.z)+1.05;/* he faces the camera, with you just off to one side */
 if(sorry){line=CAREFUL[Math.floor(Math.random()*CAREFUL.length)];game.thomas.chasedMe=0}
 else if(!game.P.metThomas){game.P.metThomas=true;save('met thomas',true);return sayPages([{t:`Hi ${nm}! I'm Thomas. Welcome to ${(game.island&&game.island.name)||'the island'}!`,face:'happy'},{t:'You\'ll need somewhere to keep your things, so here\'s a starter backpack. I\'ll pop it in your pockets.',give:['backpack'],face:'wow'},{t:'Tap the empty box in the corner to see your pockets, then drag the backpack onto the box to wear it.',face:'think'},{t:'Come and find me once it\'s on. I have a few more things for you!',face:'wink'}])}
 else if(!game.P.pack){sticky=true;if(!game.P.inv.includes('backpack')&&!game.drops.some(d=>d.k==='backpack')){giveThomas(['backpack']);thFace('worry');line='Lost your backpack? Here, I had a spare. Drag it onto the empty box to put it on!'}else{thFace('think');line='Put your backpack on first! Open your pockets and drag it onto the empty box.'}}
 else if(!game.P.gotKit){return sayPages([{t:`That backpack suits you, ${nm}!`,face:'happy'},{t:'Now you have room for these: a stick, a camera and a map.',give:['axe','camera','map'],face:'wow',then:()=>{game.P.gotKit=true;game.P.thomasQ=[];save('thomas kit',true)}},{t:TIPS[0],face:'think'},{t:TIPS[1],face:'n'},{t:TIPS[2],face:'wink'},{t:TIPS[4],face:'think'},{t:TIPS[6],face:'n'},{t:'That\'s all for now. Come and talk to me any time!',face:'happy'}])}
 else if(mayorNeedsTH()){sticky=true;return sayPages([{t:`You're the mayor of ${game.island.name}! Every island needs a town hall before anything else.`,face:'wow'},{t:'Here it is, in your pockets. Hold it and pick a nice open spot: it\'s big, and once it\'s built it stays put.',fly:['townhall'],then:()=>srv({t:'thomas_th'}),face:'happy'},{t:'Islanders can visit the town hall for building permits and new constructions, and town meetings happen right out front.',face:'think'},{t:'Build it, then come and see me!',face:'wink'}])}
 else if(mayorSuit()){return sayPages([{t:`Mayor ${nm}! A mayor should look the part, don't you think?`,face:'happy'},{t:'Here: a proper suit: jacket, shirt and a bold tie, and some smart shoes to go with it.',fly:['w_buttonup','w_dress'],face:'wow',then:()=>{unlockWear('shirt','buttonup');unlockWear('shoes','dress');game.P.gotSuit=true;save('thomas suit',true)}},{t:'Clothes go in your wardrobe, not your pockets. Tap your name box, then Customize character, and look under Wardrobe.',face:'think'},{t:'Keep exploring and you\'ll find more things to wear!',face:'wink'}])}
 else if(roleOf(myId())==='mayor'&&game.civic.thReady&&!game.civic.th){sticky=true;thFace('think');line='Build the town hall first! Hold it from your pockets and find a big open spot. Then come back for your house.'}
 else if(mayorNeedsHouse()&&!game.P.inv.includes('house')){line=`Every mayor needs a home! Your house permit is waiting at the town hall: walk up to the door and open New Constructions.`}
 else if(game.P.thomasMail|0){const g=game.P.thomasMail|0;line=g>1?`Thank you for the ${g} photos, ${nm}! They're going straight on my fridge.`:`Thank you for the photo, ${nm}! It's going straight on my fridge.`;game.P.thomasMail=0;save('thomas mail')}
 else if(game.P.thomasQ&&game.P.thomasQ.length){const k=game.P.thomasQ.shift();store.set('th_player',game.P);line=k<0?'That\'s all for now. Come and talk to me any time for more tips!':TIPS[k];game.thomas.lastNew=now}
 else if(!game.thomas.lastNew||now-game.thomas.lastNew>60000){game.thomas.lastNew=now;line=`${Math.random()<.25?pick(Math.random,[`Hi ${nm}! `,`Oh, ${nm}! `,`Hey there, ${nm}! `]):''}${(game.P.tipN|0)%2?TIPS[[3,5,7,8,0,1,2,4,6][((game.P.tipN|0)>>1)%9]]:islandFact()}`;game.P.tipN=(game.P.tipN|0)+1;store.set('th_player',game.P)}
 else line=smallTalk(nm);/* no new tip yet: a bit of small talk that fits the moment */
 sayThomas(line);game.thomas.sticky=sticky}
const SMALL=['I was just counting the trees. I lost count.','Have you been down to the dock lately?','I found a perfect napping spot today. I\'m not telling where.','A butterfly landed on my nose earlier. Best moment of my week.','Do you ever just sit and listen to the waves? It\'s my favourite sound.','I tried to catch a fish off the dock once. The fish won.','My whiskers say the weather will stay nice. They\'re usually right.','Some days I walk the whole beach just to see what washed up.','I like it when the island is busy. More people to say hello to!','If you hear purring in the bushes, that\'s just me resting.','The best thing about an island? Every path leads back to the sea.','I keep every photo I\'m sent on my fridge. It\'s getting very full.','Shh... I think there\'s a crab under the dock. Or it\'s a shell.','The palm trees here sway like they\'re dancing. I join in sometimes.','Have you sent anyone a photo yet? The mailbox by the dock does it.','I like your style today, NAME!','Walking with you is nice. You don\'t step on my tail.'];
const SMALL_T={morning:['Good morning! The dew on the grass makes my paws all wet.','Mornings are for stretching. Big, long stretches.','The sun\'s just coming up over the dock. Best seat on the island!'],day:['Lovely day for a walk, isn\'t it?','It\'s warm today. Perfect for a nap in the sun.','The sand is nice and toasty right now. My favourite.','Busy afternoon! I\'ve already said hello to three butterflies.'],evening:['The sky goes all orange in the evening. It matches my fur!','Evening is my favourite time for a slow walk along the beach.','The waves get quieter around sunset. Can you hear it?'],night:['It\'s getting late! I can see so many stars from the dock.','Night walks are lovely, but don\'t wander too far in the dark.','Yawn... I should be curled up somewhere by now.']};
const SMALL_HELD={axe:['Careful where you swing that stick! Trees are my friends.','Shaking trees is fun, but give them a rest now and then.'],camera:['Ooh, the camera! Want me to pose? I have a good side. Both sides, really.','Take a photo of the sunset sometime. It\'s worth it.'],map:['Got your map out? Tap it to plant a flag where you want to go.']};
let smallLast=[];
function smallTalk(nm){const hr=TOD.hr!=null?TOD.hr:12,tk=hr<5||hr>=21?'night':hr<11?'morning':hr<17?'day':'evening',pool=[];
 for(let i=0;i<3;i++)pool.push(...SMALL_T[tk]);/* the time of day comes up often */
 {const W={rain:['Rain again! Good thing fur dries.','I like the sound of rain on the leaves. Very nap-friendly.'],storm:['Did you hear that thunder? I wasn\'t scared. You were scared.','Stormy! Maybe we should all stay near the town hall.'],fog:['Foggy morning! I can barely see my own tail.','The fog makes the island feel like a secret.'],cloudy:['Cloudy today. The sun is taking a nap too, I think.']}[WX.kind];if(W&&!game.indoor)for(let i=0;i<3;i++)pool.push(...W);if(WX.k.b>.5)pool.push('Look, a rainbow! Quick, take a picture!')}
 if(game.P.eq&&SMALL_HELD[game.P.eq])for(let i=0;i<2;i++)pool.push(...SMALL_HELD[game.P.eq]);
 const others=game.bots.map(b=>String(b.name||(b.c&&b.c.name)||'').trim()).filter(Boolean);if(others.length){const o=others[Math.floor(Math.random()*others.length)];pool.push(`Have you said hi to ${o}? They waved at me earlier.`,`It\'s nice having ${o} on the island too. The more the merrier!`)}
 pool.push(...SMALL,islandFact(),islandFact());
 let l,n=0;do l=pool[Math.floor(Math.random()*pool.length)].replace('NAME',nm);while(smallLast.includes(l)&&++n<20);smallLast=[l,...smallLast].slice(0,8);return l}

/* Thomas's faces for tutorials and missions (hamilton): happy ^ ^, wow (big eyes, little o mouth), think (eyes up, one brow), wink, worried */
function catFace(c,H,ink){const f={eye:{},brow:{},mouth:[],arc:{}};
 for(const o of H.children){const k=o.userData.fe;if(!k)continue;if(k==='mouth'){f.mouth.push(o);continue}const side=k.endsWith('-1')?-1:1;
  o.userData.p0=o.position.clone();o.userData.s0=o.scale.clone();o.userData.r0=o.rotation.z;f[k.startsWith('eye')?'eye':'brow'][side]=o}
 for(const s of[-1,1]){const e=f.eye[s];if(!e)continue;const a=mesh(new THREE.TorusGeometry(.05,.014,6,12,Math.PI),ink,false);a.position.copy(e.position);a.position.y-=.015;a.position.z+=.004;a.rotation.copy(e.rotation);a.visible=false;H.add(a);f.arc[s]=a}
 const o=mesh(SPH,ink,false);o.scale.set(.04,.045,.02);o.position.set(0,-.17,.425);o.visible=false;H.add(o);f.o=o;c.catF=f;c.faceK='n'}
function thFace(k){const c=game.thomas&&game.thomas.c,f=c&&c.catF;if(!f||c.faceK===k)return;c.faceK=k;
 for(const s of[-1,1]){const e=f.eye[s],b=f.brow[s],a=f.arc[s];if(!e||!b)continue;
  e.position.copy(e.userData.p0);e.scale.copy(e.userData.s0);b.position.copy(b.userData.p0);b.rotation.z=b.userData.r0;
  const closed=k==='happy'||(k==='wink'&&s===-1);e.visible=!closed;a.visible=closed;
  if(k==='happy')b.position.y+=.025;
  if(k==='wow'){e.scale.multiplyScalar(1.4);b.position.y+=.045}
  if(k==='think'){e.position.y+=.018;e.position.x+=.012;if(s===1){b.position.y+=.04;b.rotation.z+=.25}}
  if(k==='wink'&&s===1)b.position.y+=.02;
  if(k==='worry'){b.position.y+=.02;b.rotation.z=b.userData.r0+s*.38;e.scale.multiplyScalar(.85)}}
 for(const m of f.mouth)m.visible=k!=='wow';f.o.visible=k==='wow'}
/* handing things over: Thomas reaches out and each item arcs from his paw to you */
const flies=[],icoTex={};
function itemTex(k){if(icoTex[k])return icoTex[k];const cv=document.createElement('canvas');cv.width=cv.height=160;const x=cv.getContext('2d'),t=new THREE.CanvasTexture(cv);icoTex[k]=t;
 x.fillStyle='#fff';x.strokeStyle='#3a2342';x.lineWidth=9;x.beginPath();x.arc(80,80,70,0,7);x.fill();x.stroke();
 const im=new Image();im.onload=()=>{x.drawImage(im,26,26,108,108);t.needsUpdate=true};
 im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent((ICON[k]||'').replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" '));return t}
/* new clothes: into the wardrobe, with a dot on your name box -> passport -> Customize -> Wardrobe */
function unlockWear(slot,id){if(!WEAR[slot]||!WEAR[slot][id])return;const own=game.P.ward[slot]=game.P.ward[slot]||[WEAR_DEF[slot]];if(own.includes(id))return;own.push(id);game.P.wNew.push(slot+':'+id);store.set('th_player',game.P);renderHUD();renderPassDot();toast('New in your wardrobe: '+WEAR[slot][id]+'!')}
function renderPassDot(){const b=$('#pCustom');if(!b)return;b.style.position='relative';let d=b.querySelector('.nb');if(game.P.wNew.length&&!d){d=document.createElement('i');d.className='nb';b.append(d)}else if(!game.P.wNew.length&&d)d.remove()}
function giveFly(ks){if(!game.thomas||!game.me)return;try{startAct(game.thomas.c,'whack',()=>{})}catch(e){}
 ks.forEach((k,i)=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:itemTex(k),depthTest:false,transparent:true}));sp.renderOrder=20;sp.scale.setScalar(.01);sp.visible=false;scene.add(sp);flies.push({sp,k,t:-i*.38,d:.75})})}
function updateFlies(dt){for(let i=flies.length-1;i>=0;i--){const f=flies[i];f.t+=dt;if(f.t<0)continue;const u=Math.min(1,f.t/f.d),e=u*u*(3-2*u);f.sp.visible=true;
 const a=game.thomas.pos,b=game.me.pos,ax=a.x+(b.x-a.x)*.18,az=a.z+(b.z-a.z)*.18;
 f.sp.position.set(lerp(ax,b.x,e),lerp(a.y+.7,b.y+.8,e)+Math.sin(u*Math.PI)*.45,lerp(az,b.z,e));
 f.sp.scale.setScalar(u<.15?u/.15*.55:u>.85?.55*(1-(u-.85)/.15*.7):.55+Math.sin(u*Math.PI)*.1);
 if(u>=1){scene.remove(f.sp);f.sp.material.dispose();flies.splice(i,1);puff(b.x,b.z,'#ffe27a',8);tapSound();if(!game.me.c.act)try{startAct(game.me.c,'whack',()=>{})}catch(e){}}}}
/* a tutorial or mission talk holds you until it's read: no walking off, no bag or chat over it */
function talkOn(){return!!(game.thomas&&game.thomas.talk>0&&game.mode==='play'&&!$('#bubble').classList.contains('hide'))}
function missionOn(){return!!(game.thomas&&game.thomas.talk>0&&game.thomas.sticky&&game.mode==='play'&&!$('#bubble').classList.contains('hide'))}
let missionWas=false;function missionTick(){document.documentElement.classList.toggle('talking',talkOn());const on=missionOn();if(on!==missionWas){missionWas=on;document.documentElement.classList.toggle('mission',on);
 if(on){toggleBag(false);try{closeChat()}catch(e){}toggleEmotes(false);if(sticks.L){sticks.L=null;$('#stickL').classList.add('hide')}}renderEq()}
 if(game.thomas&&game.thomas.talk<=0&&game.thomas.c.faceK&&game.thomas.c.faceK!=='n')thFace('n')}
function giveThomas(ks){let lost=0;for(const k of ks){if(game.P.inv.includes(k))continue;const i=freeSlot();if(i<0){lost++;game.drops.length<99&&addDrop({id:'d_'+Date.now().toString(36)+k,k,x:game.me.pos.x,z:game.me.pos.z+1,by:'thomas'});continue}game.P.inv[i]=k}
 store.set('th_player',game.P);renderBag();giveFly(ks.filter(k=>game.P.inv.includes(k)));
 if(lost)toast('No room, so Thomas set it down next to you')}
/* a thought bubble drifts over Thomas whenever he has something to give you or tell you */
function thomasHas(){if(!game.P.metThomas)return true;if(!game.P.pack)return!game.P.inv.includes('backpack')&&!game.drops.some(d=>d.k==='backpack');/* mission open: nothing new until the backpack is on (unless it's lost) */return!game.P.gotKit||mayorNeedsTH()||mayorSuit()||(game.P.thomasMail|0)>0||!!(game.P.thomasQ&&game.P.thomasQ.length)}
function updateThBub(){const el=$('#thBub'),th=game.thomas,show=!!(th&&game.mode==='play'&&!game.hall&&!(th.talk>0)&&!(th.flee>0)&&thomasHas()&&th.c.g.visible);el.classList.toggle('hide',!show);if(!show)return;
 V.set(th.pos.x+Math.sin(game.T*1.3)*.18,th.pos.y+1.95+Math.sin(game.T*2.1)*.08,th.pos.z).project(cam);el.style.display=V.z>1?'none':'';el.style.left=(V.x*.5+.5)*gW()+'px';el.style.top=(-V.y*.5+.5)*gH()+'px'}
/* ---------- time of day: follows the host's clock ---------- */
const TOD={shift:0,n:0,last:''},C3=c=>new THREE.Color(c),tmpC=new THREE.Color();
const SKY=[C3('#86d8f2'),C3('#0c1433'),C3('#f0906e')],WAT=[C3('#36b8c9'),C3('#0e3556')],HSK=[C3('#f6ecdc'),C3('#6f86d8')],HGR=[C3('#5fa4b6'),C3('#152842')],SUNC=[C3('#fff0d0'),C3('#aebfff'),C3('#ffb070')];
const sky=new THREE.Group();scene.add(sky);
const stars=(()=>{const n=500,a=new Float32Array(n*3);for(let i=0;i<n;i++){const u=Math.random()*6.28,v=Math.random()*.9+.05,r=150;a[i*3]=Math.cos(u)*Math.cos(v)*r;a[i*3+1]=Math.sin(v)*r;a[i*3+2]=Math.sin(u)*Math.cos(v)*r}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));const p=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));sky.add(p);return p})();
const moon=new THREE.Mesh(new THREE.SphereGeometry(6,20,14),new THREE.MeshBasicMaterial({color:0xfff6dc,fog:false,transparent:true}));moon.position.set(-70,80,-90);sky.add(moon);
export function hostMinutes(){const tzo=NET.on&&NET.tzo!=null?NET.tzo:-new Date().getTimezoneOffset();return((Date.now()/60000+tzo+TOD.shift*60)%1440+1440)%1440}
/* paint the page behind the game (status bar, toolbars, rotation edges) the sky colour so no light-blue bars show */
let skyHex='';const themeM=document.querySelector('meta[name=theme-color]');function skyPaint(c){const h='#'+c.getHexString();if(h===skyHex)return;skyHex=h;document.documentElement.style.background=h;document.body.style.background=h;if(themeM)themeM.content=h}
/* ---------- weather (hamilton 2026-12-07): every screen works it out from the island code + the clock, so everyone shares the same sky and nothing is sent ----------
   Slots of 20 minutes. sunny / cloudy / rain / storm / fog (mornings), a rainbow can follow rain. WX.k eases toward each target so changes roll in */
export const WXC={gy:C3('#9fb0bd'),fog:C3('#dfe6ea'),w:C3('#ffffff'),cl:C3('#9aa6b2')},WX={k:{c:0,r:0,s:0,f:0,b:0},kind:'sunny',force:null,flash:0,thT:0};
Object.assign(sndHooks,{WX,hostMinutes});/* the sound engine reads the weather and the host clock */
const wxIsland=()=>(game.island&&game.island.code)||'demo',wxHour=()=>((hostMinutes()/60)+24)%24;
const wxNow=()=>wxNowAt(wxIsland(),Date.now(),wxHour(),WX.force);
let wxRain=null,wxBow=null,wxClouds=null;const DUMMY=new THREE.Object3D();
function wxInit(){if(wxRain)return;const N=700,g=new THREE.BoxGeometry(.022,.75,.022);g.translate(0,.375,0);
 wxRain=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:0xe4f2ff,transparent:true,opacity:.5,depthWrite:false}),N);wxRain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);wxRain.frustumCulled=false;wxRain.userData.d=[];for(let i=0;i<N;i++)wxRain.userData.d.push({x:(Math.random()-.5)*40,y:Math.random()*16,z:(Math.random()-.5)*40,v:14+Math.random()*6});scene.add(wxRain);
 /* rainbow: a soft banded arc far out over the sea */
 const bm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uA:{value:0}},vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vU;uniform float uA;vec3 hsv(float h){vec3 k=clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);return k;}void main(){float t=vU.y;float a=smoothstep(0.,.18,t)*smoothstep(1.,.82,t)*smoothstep(0.,.12,vU.x)*smoothstep(1.,.88,vU.x);gl_FragColor=vec4(mix(hsv(t*.8),vec3(1.),.25),a*uA*.55);}'});
 const rg=new THREE.RingGeometry(70,78,96,1,0,Math.PI);/* remap uv: x along the arc, y across the band */const uv=rg.attributes.uv,ps=rg.attributes.position;for(let i=0;i<ps.count;i++){const x=ps.getX(i),y=ps.getY(i),r=Math.hypot(x,y),a=Math.atan2(y,x);uv.setXY(i,a/Math.PI,(r-70)/8)}
 wxBow=new THREE.Mesh(rg,bm);wxBow.visible=false;wxBow.renderOrder=-2;scene.add(wxBow);
 /* puffy clouds: a few soft clumps high up; more of them, and greyer, when it's overcast */
 wxClouds=new THREE.Group();const cm=new THREE.MeshToonMaterial({color:0xffffff,transparent:true,opacity:.92});const sg=new THREE.SphereGeometry(1,12,9);
 for(let i=0;i<14;i++){const q=new THREE.Group(),n=3+Math.floor(Math.random()*3);for(let j=0;j<n;j++){const b=new THREE.Mesh(sg,cm);b.scale.set(3+Math.random()*2.5,1.6+Math.random(),2.6+Math.random()*1.5);b.position.set((j-n/2)*3.4+Math.random(),Math.random()*.8,Math.random()*2-1);q.add(b)}
  const a=i/14*6.283+Math.random()*.3,r=30+Math.random()*45;q.position.set(Math.cos(a)*r,26+Math.random()*8,Math.sin(a)*r);q.userData.i=i;q.userData.sp=.4+Math.random()*.5;wxClouds.add(q)}
 wxClouds.userData.m=cm;scene.add(wxClouds)}
function wxTick(dt){if(game.mode==='title'||!game.island){if(wxRain){wxRain.visible=false;wxBow.visible=false}return}wxInit();const w=wxNow(),t=WX_T[w.kind];WX.kind=w.kind;const K=WX.k,e=1-Math.exp(-dt/6);
 K.c+=(t.c-K.c)*e;K.r+=(t.r-K.r)*e;K.s+=(t.s-K.s)*e;K.f+=(t.f-K.f)*e;K.b+=((w.bow?1:0)-K.b)*e*.6;
 const inside=!!game.indoor,day=TOD.n!=null?1-TOD.n:1;
 /* rain: streaks around the camera, falling and slanting with the wind */
 const rn=inside?0:K.r,on=rn>.03;wxRain.visible=on;if(on){const d=wxRain.userData.d,cx=cam.position.x*.5+(game.me?game.me.pos.x:0)*.5,cz=cam.position.z*.5+(game.me?game.me.pos.z:0)*.5,n=Math.floor(d.length*(.35+.65*rn)),wnd=1.5+K.s*4,len=.5+K.s*.25;
  wxRain.count=n;DUMMY.rotation.set(0,0,-wnd*.05);for(let i=0;i<n;i++){const q=d[i];q.y-=q.v*dt;q.x+=wnd*dt*.4;if(q.y<-1){q.y=14+Math.random()*3;q.x=(Math.random()-.5)*40;q.z=(Math.random()-.5)*40;if(Math.random()<.04&&game.me)addPart(cx+q.x,groundY(cx+q.x,cz+q.z)+.05,cz+q.z,0,1.2,0,.25,'#e8f6ff',.5)}
   if(q.x>20)q.x-=40;DUMMY.position.set(cx+q.x,q.y,cz+q.z);DUMMY.scale.set(1,len*1.4,1);DUMMY.updateMatrix();wxRain.setMatrixAt(i,DUMMY.matrix)}
  wxRain.instanceMatrix.needsUpdate=true;wxRain.material.opacity=.38+.3*rn}
 /* rainbow, across from the afternoon sun, only by day */
 const ba=inside?0:K.b*day;wxBow.visible=ba>.02;if(wxBow.visible){wxBow.material.uniforms.uA.value=ba;wxBow.position.set(cam.position.x+18,-24,cam.position.z-125);wxBow.rotation.set(0,0,0)}
 /* clouds drift slowly; overcast fills the sky and greys them */
 wxClouds.visible=!inside;for(const q of wxClouds.children){q.position.x+=q.userData.sp*dt*(1+K.s*2);if(q.position.x>80)q.position.x-=160;const show=q.userData.i<3+K.c*11;q.visible=show}
 {let j=0;for(const q of wxClouds.children){if(!q.visible||j>=8)continue;const v=WXCS[j++];v.set(q.position.x+6,q.position.z+4,8+q.children.length*1.6)}for(;j<8;j++)WXCS[j].set(0,0,.001);if(WXU)WXU.uCK.value=inside?0:(.13+WX.k.c*.12)*(1-(TOD.n||0))*(1-WX.k.r*.6)}/* softer when it's all overcast (no sun to cast them) */
 wxClouds.userData.m.color.setRGB(1,1,1).lerp(WXC.cl,K.c*.5+K.s*.3).multiplyScalar(lerp(1,.35,TOD.n||0));
 /* storms: now and then the sky flashes, and thunder rolls a moment later */
 if(!inside&&K.s>.6){WX.thT-=dt;if(WX.thT<=0){WX.thT=7+Math.random()*14;WX.flash=1;WX.boom=.6+Math.random()*1.4}}
 if(WX.boom>0){WX.boom-=dt;if(WX.boom<=0)thunderSound()}WX.flash=Math.max(0,WX.flash-dt*3.2)}
function thunderSound(){try{if(!audio.AC||audio.AC.state!=='running'||!SND.master||!sndOn())return;const t=audio.AC.currentTime,n=audio.AC.sampleRate*2.6,b=audio.AC.createBuffer(1,n,audio.AC.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=v*.985+(Math.random()*2-1)*.15;d[i]=v}
 const s=audio.AC.createBufferSource();s.buffer=b;const f=audio.AC.createBiquadFilter();f.type='lowpass';f.frequency.value=180;const g=audio.AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.55,t+.08);g.gain.exponentialRampToValueAtTime(.001,t+2.5);s.connect(f);f.connect(g);g.connect(SND.master);s.start(t)}catch(e){}}
function updateTOD(){const hr=hostMinutes()/60;
 const n=hr<5||hr>=21?1:hr<7?1-sm((hr-5)/2):hr>=19?sm((hr-19)/2):0;// dawn 5-7 AM, dusk 7-9 PM
 const d=hr>=17.5&&hr<21?Math.sin(clamp((hr-17.5)/3.5,0,1)*Math.PI):hr>=5&&hr<8?Math.sin(clamp((hr-5)/3,0,1)*Math.PI)*.8:0;// sunrise and sunset glow
 tmpC.copy(SKY[0]).lerp(SKY[1],n).lerp(SKY[2],d*.5);scene.background.copy(tmpC);scene.fog.color.copy(tmpC);skyPaint(tmpC);
 water.material.color.copy(WAT[0]).lerp(WAT[1],n);
 hemi.color.copy(HSK[0]).lerp(HSK[1],n);hemi.groundColor.copy(HGR[0]).lerp(HGR[1],n);hemi.intensity=lerp(.6,.2,n)+d*.04;
 sun.color.copy(SUNC[0]).lerp(SUNC[1],n).lerp(SUNC[2],d*.7);sun.intensity=lerp(.62,.12,n);
 {const K=WX.k;tmpC.lerp(WXC.gy,K.c*.45+K.s*.25);tmpC.lerp(WXC.fog,K.f*.55*(1-n));if(WX.flash>0)tmpC.lerp(WXC.w,WX.flash*.5);scene.background.copy(tmpC);skyPaint(tmpC);scene.fog.color.copy(tmpC);/* weather on top of the hour */
  sun.intensity*=1-K.c*.62-K.s*.2;hemi.intensity*=1-K.c*.18-K.s*.12+WX.flash*.9;hemi.color.lerp(WXC.gy,K.c*.35);scene.fog.near=lerp(70,4,K.f);scene.fog.far=lerp(170,34,K.f)-K.r*45;stars.material.opacity=n*(1-K.c);}
 lamp.intensity=n*1.25;stars.material.opacity*=1;moon.material.opacity=n;moon.visible=n>.02;sky.position.copy(cam.position);
 TOD.n=n;TOD.hr=hr;const m=Math.floor(hostMinutes()),h12=(Math.floor(m/60)+11)%12+1,txt=h12+':'+String(m%60).padStart(2,'0')+(m<720?' AM':' PM');
 if(txt!==TOD.last){TOD.last=txt;$('#ckT').textContent=txt.slice(0,-3);$('#ckA').textContent=txt.slice(-2);
  const tzo=NET.on&&NET.tzo!=null?NET.tzo:-new Date().getTimezoneOffset(),dd=new Date(Date.now()+(tzo+TOD.shift*60)*60000);// the host's calendar date
  $('#ckD').textContent=dd.toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'});$('#ckW').textContent=dd.toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})+'.'}}
function sunDir(){const hr=TOD.hr||12;if(TOD.n>.5)return[-14,30,10];const a=clamp((hr-6)/12,0,1)*Math.PI;return[Math.cos(a)*24,Math.max(14,6+Math.sin(a)*26),12]}
// Testing: [ and ] move the island clock back or forward an hour on this screen only
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')return;if(e.code==='BracketLeft')TOD.shift--;if(e.code==='BracketRight')TOD.shift++;if(e.code==='BracketLeft'||e.code==='BracketRight')toast('Island time: '+(updateTOD(),TOD.last))});

/* ---------- effects ---------- */
/* particles (efficiency pass 2026-12-07): every speck of dust, splash and puff is one instance of ONE mesh, so they cost a single draw call and no new materials */
const pg=new THREE.SphereGeometry(.12,6,5),PMAX=256,parts=[],PM=new THREE.Matrix4(),PTS=(()=>{const m=new THREE.InstancedMesh(pg,new THREE.MeshBasicMaterial({color:0xffffff}),PMAX);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.setColorAt(0,new THREE.Color());m.count=0;m.frustumCulled=false;scene.add(m);return m})();
/* ---------- critters (hamilton 2026-12-07): butterflies drifting about, birds that land and fly off when you come close. Local only: nothing is sent over the network ---------- */
const CRIT={g:null,bf:[],birds:[]};
function critSpot(r0,r1,clear){for(let k=0;k<20;k++){const a=Math.random()*6.283,r=r0+Math.random()*(r1-r0),x=game.me.pos.x+Math.cos(a)*r,z=game.me.pos.z+Math.sin(a)*r;if(walkable(x,z)&&!onDock(x,z)&&!isSwim(x,z)&&!near(x,z,game.colliders,clear||.6))return{x,z}}return null}
function birdMesh(){const q=new THREE.Group(),pal=[['#7fb8e6','#f7efe0'],['#e8875b','#ffe1c4'],['#c9a14a','#fff2c8'],['#8a8f9e','#e9e4dc']][Math.floor(Math.random()*4)],c=pal[0];
 const b=mesh(new THREE.SphereGeometry(.13,12,10),tm(c));b.scale.set(1,.9,1.25);b.position.y=.17;q.add(b);const be=mesh(new THREE.SphereGeometry(.1,10,8),tm(pal[1]),false);be.scale.set(1,.8,1);be.position.set(0,.14,.05);q.add(be);
 const h=mesh(new THREE.SphereGeometry(.095,12,10),tm(c));h.position.set(0,.31,.1);q.add(h);
 const bk=mesh(new THREE.ConeGeometry(.028,.08,8),tm('#f2a33a'),false);bk.rotation.x=Math.PI/2;bk.position.set(0,.3,.22);h.add(bk);bk.position.set(0,-.01,.12);
 for(const sd of[-1,1]){const e=mesh(new THREE.SphereGeometry(.017,8,6),tm('#2a1d30'),false);e.position.set(sd*.055,.02,.075);h.add(e)}
 const wg=new THREE.BoxGeometry(.18,.025,.13);wg.translate(.09,0,0);const L=mesh(wg,tm(c));L.position.set(.07,.21,-.01);const Rw=mesh(wg,tm(c));Rw.position.set(-.07,.21,-.01);Rw.rotation.y=Math.PI;q.add(L,Rw);
 const tl=mesh(new THREE.BoxGeometry(.1,.02,.14),tm(c));tl.position.set(0,.2,-.19);tl.rotation.x=-.35;q.add(tl);
 for(const sd of[-1,1]){const lg=mesh(new THREE.CylinderGeometry(.008,.008,.08,5),tm('#f2a33a'),false);lg.position.set(sd*.04,.04,0);q.add(lg)}
 q.userData={L,R:Rw,h};addOutline(q);return q}
function critInit(){if(CRIT.g)return;const g=new THREE.Group();scene.add(g);CRIT.g=g;
 const wg=new THREE.PlaneGeometry(.17,.14);wg.rotateX(-Math.PI/2);wg.translate(.085,0,0);const cols=['#ffd23f','#ff9ec7','#b39dff','#fffaf0','#7fd6ff','#ffa94d'];
 for(let i=0;i<2;i++){/* just a couple (hamilton: 7 was way too many) */const q=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:cols[i%cols.length],side:THREE.DoubleSide});const L=new THREE.Mesh(wg,m),Rw=new THREE.Mesh(wg,m);Rw.rotation.y=Math.PI;
  const bd=new THREE.Mesh(new THREE.BoxGeometry(.025,.025,.11),new THREE.MeshBasicMaterial({color:0x3a2342}));q.add(L,Rw,bd);q.visible=false;g.add(q);CRIT.bf.push({q,L,R:Rw,ph:Math.random()*9,on:false})}
 for(let i=0;i<3;i++){const q=birdMesh();q.visible=false;g.add(q);CRIT.birds.push({q,st:'away',t:4+Math.random()*14})}}
function critTick(dt){if(!game.me||game.mode!=='play'||!game.island){if(CRIT.g)CRIT.g.visible=false;return}critInit();const show=!game.indoor&&!game.hall;CRIT.g.visible=show;if(!show)return;
 const m=hostMinutes(),day=m>390&&m<1170&&WX.k.r<.3;/* they take cover when it rains */
 for(const b of CRIT.bf){/* butterflies: drift between nearby spots with a bobbing, fluttery path */
  if(!day){b.q.visible=false;b.on=false;continue}if(!b.on||Math.hypot(b.x-game.me.pos.x,b.z-game.me.pos.z)>28){if(!day){b.q.visible=false;b.on=false;continue}const p=critSpot(7,22);if(!p)continue;b.on=true;b.x=p.x;b.z=p.z;b.y=.8+Math.random()*.8;b.tx=b.x;b.tz=b.z;b.q.visible=true}
  const dx=b.tx-b.x,dz=b.tz-b.z,d=Math.hypot(dx,dz);if(d<.3){const a=Math.random()*6.283,r=1.5+Math.random()*3.5;b.tx=b.x+Math.cos(a)*r;b.tz=b.z+Math.sin(a)*r}
  else{const sp=1.1*dt;b.x+=dx/d*sp+Math.sin(game.T*3.1+b.ph)*.4*dt;b.z+=dz/d*sp+Math.cos(game.T*2.7+b.ph)*.4*dt;b.q.rotation.y=Math.atan2(dx,dz)}
  const gy=groundY(b.x,b.z);b.y+=(Math.sin(game.T*2.2+b.ph)*.6+(1.1-b.y+gy)*.8)*dt;b.q.position.set(b.x,Math.max(gy+.35,b.y),b.z);const f=Math.sin(game.T*22+b.ph)*1.15;b.L.rotation.z=f;b.R.rotation.z=f}
 for(const w of CRIT.birds){const q=w.q,u=q.userData;w.t-=dt;
  if(w.st==='away'){q.visible=false;if(w.t<=0&&day){const p=critSpot(8,18,1);if(p){const a=Math.random()*6.283;w.from={x:p.x+Math.cos(a)*22,y:groundY(p.x,p.z)+9,z:p.z+Math.sin(a)*22};w.to={x:p.x,y:groundY(p.x,p.z),z:p.z};w.st='in';w.k=0;q.visible=true}else w.t=3}continue}
  const flap=k=>{const a=Math.sin(game.T*28)*k;u.L.rotation.set(0,0,a);u.R.rotation.set(0,Math.PI,a)};
  if(w.st==='in'||w.st==='off'){w.k=Math.min(1,w.k+dt/(w.st==='in'?3.2:2.4));const e=w.st==='in'?1-Math.pow(1-w.k,2):w.k*w.k,A=w.from,B=w.to;
   q.position.set(A.x+(B.x-A.x)*e,A.y+(B.y-A.y)*e+Math.sin(w.k*Math.PI)*(w.st==='in'?1.5:.5),A.z+(B.z-A.z)*e);q.rotation.y=Math.atan2(B.x-A.x,B.z-A.z);q.rotation.x=0;flap(1.1);
   if(w.k>=1){if(w.st==='in'){w.st='ground';w.t=1+Math.random()*2;w.left=8+Math.random()*14;u.L.rotation.set(0,1.4,-.15);u.R.rotation.set(0,Math.PI-1.4,-.15)}/* wings fold along its sides */else{w.st='away';w.t=15+Math.random()*30}}continue}
  /* on the ground: peck, hop, look around; anyone coming close sends it off */
  const who=[game.me,...game.bots].filter(o=>o&&o.pos);let scare=null;for(const o of who){if(Math.hypot(o.pos.x-q.position.x,o.pos.z-q.position.z)<3.6){scare=o;break}}
  if(!scare&&!day&&w.st==='ground')scare=game.me;/* rain (or dusk) sends it home */
  if(scare){const dx=q.position.x-scare.pos.x,dz=q.position.z-scare.pos.z,d=Math.hypot(dx,dz)||1;w.from={x:q.position.x,y:q.position.y,z:q.position.z};w.to={x:q.position.x+dx/d*24,y:q.position.y+10,z:q.position.z+dz/d*24};w.st='off';w.k=0;sfx('bird',.9,1.1+Math.random()*.3);continue}
  if(w.t<=0){w.t=.8+Math.random()*2.2;const r=Math.random();if(r<.35){w.hop=.32;w.hd=q.rotation.y+(Math.random()-.5)*1.6}else if(r<.75)w.peck=.45;else q.rotation.y+=(Math.random()-.5)*1.8;}
  w.left-=dt;if(w.left<=0&&!w.hop){w.left=undefined;w.from={x:q.position.x,y:q.position.y,z:q.position.z};const a=Math.random()*6.283;w.to={x:q.position.x+Math.cos(a)*24,y:q.position.y+10,z:q.position.z+Math.sin(a)*24};w.st='off';w.k=0;continue}/* sometimes it just leaves */
  if(w.hop>0){w.hop-=dt;q.rotation.y=w.hd;const s=.5*dt;const nx=q.position.x+Math.sin(w.hd)*s,nz=q.position.z+Math.cos(w.hd)*s;if(walkable(nx,nz)&&!isSwim(nx,nz)){q.position.x=nx;q.position.z=nz}q.position.y=groundY(q.position.x,q.position.z)+Math.abs(Math.sin(w.hop/.32*Math.PI*2))*.08}
  else q.position.y=groundY(q.position.x,q.position.z);
  if(w.peck>0){w.peck-=dt;u.h.rotation.x=Math.sin(w.peck/.45*Math.PI*2)>0?.6:0}else u.h.rotation.x=0}}
function addPart(x,y,z,vx,vy,vz,life,col,s,ng){if(parts.length>=PMAX)return;parts.push({x,y,z,vx,vy,vz,life,l0:life,s:s||1,ng:!!ng,c:new THREE.Color(col)})}
function updateParts(dt){for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=dt;if(p.life<=0){parts[i]=parts[parts.length-1];parts.pop();continue}if(!p.ng)p.vy-=12*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt}
 for(let i=0;i<parts.length;i++){const p=parts[i],k=Math.max(.01,p.life/p.l0)*(p.ng?.6:1)*p.s;PM.makeScale(k,k,k);PM.setPosition(p.x,p.y,p.z);PTS.setMatrixAt(i,PM);PTS.setColorAt(i,p.c)}
 PTS.count=parts.length;if(parts.length){PTS.instanceMatrix.needsUpdate=true;PTS.instanceColor.needsUpdate=true}}
export function puff(x,z,col,n=12){const y=groundY(x,z)+.4;for(let i=0;i<n;i++){const a=Math.random()*6.28,s=2+Math.random()*3;addPart(x,y,z,Math.cos(a)*s,3+Math.random()*3,Math.sin(a)*s,.7,col)}}
const KICK={grass:[0x4fb848,0x7bd36a],sand:[0xf3d28f,0xe6c27f],path:[0xb88f5f,0x9a7346],cobble:[0xa49c8f,0x8f877a],dock:[0xc98d5a,0xa8703f]};
function kickUp(x,z,yaw,sp){if(parts.length>160||!G.splat)return;let k='sand';if(onDock(x,z)||onRamp(x,z))k='dock';else{const i=gCell(x,z),t=i<0?G_SEA:G.t[i];if(t===G_SEA||landY(x,z)<-.3)return;k=t===G_PATH?'path':t===G_COBBLE?'cobble':G.gs[i]>.5?'grass':'sand'}
 const cols=KICK[k],n=k==='cobble'||k==='dock'?1:1+(sp>3.5?1:0)+(Math.random()<.4?1:0),y=onDock(x,z)?.42:groundY(x,z);
 for(let j=0;j<n;j++){const bx=-Math.sin(yaw),bz=-Math.cos(yaw),s2=.5+Math.random()*.8;/* thrown back from the heel */
  addPart(x+bx*.12+(Math.random()-.5)*.25,y+.06,z+bz*.12+(Math.random()-.5)*.25,bx*s2+(Math.random()-.5)*.6,1.4+Math.random()*1.2,bz*s2+(Math.random()-.5)*.6,.42,cols[j%2],k==='grass'?.42:.34)}}
export function spark(p){addPart(p.x,p.y,p.z,0,.5,0,.22,Math.random()<.5?0xffffff:0xffe27a,1,true)}
export function splash(x,z,n){for(let i=0;i<n;i++){const a=Math.random()*6.28;addPart(x+(Math.random()-.5)*.6,-.4,z+(Math.random()-.5)*.6,Math.cos(a)*1.5,2.5+Math.random()*2,Math.sin(a)*1.5,.45,0xffffff)}}
const floats=[];export const V=new THREE.Vector3();
function floatAt(text,x,y,z){const d=document.createElement('div');d.className='ft';d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y,z,life:1.2})}
function float(text,x,y,z){const d=document.createElement('div');d.className='ft';d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y:groundY(x,z)+y,z,life:1.2})}
const toastQ=[];let toastNext=0;
function chatBusy(){return!!(game.thomas&&game.thomas.talk>0&&!$('#bubble').classList.contains('hide'))}
export function toast(t){if(chatBusy()){if(!toastQ.includes(t))toastQ.push(t);return}showToast(t)}/* notes wait until a chat is over */
export function flushToasts(){if(!toastQ.length||chatBusy()||performance.now()<toastNext)return;toastNext=performance.now()+500;showToast(toastQ.shift())}
function showToast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;$('#toasts').appendChild(d);setTimeout(()=>d.remove(),2600);while($('#toasts').children.length>3)$('#toasts').firstChild.remove()}

/* ---------- camera ---------- */
view.camPitch=0;view.camZoom=1;
/* talking to Thomas: anything standing between the camera and the two of you turns see-through */
/* see-through: each object eases to .28 opacity over about a third of a second, and back (hamilton: gradual, intentional) */

/* mostly solid: still writes depth, so a building's inside parts never flicker through */
/* placed objects fade too (hamilton): lamps, fountains, bridges (a bridge checks a few spots along its length, and never while you're on it) */
/* only tall things fade (hamilton): lamp posts; fountains, bridges and fences stay solid */

view.camSnap=false;/* going in or out of a home cuts straight to the new shot (hamilton: no camera glide) */

/* ---------- loop ---------- */
const clock=new THREE.Clock();
const PERF={acc:0,n:0,good:0};
/* adaptive resolution (efficiency pass): every 2 s look at the frame time; slow (under ~40 fps) steps the pixel ratio down a notch, steady 55+ fps for 10 s steps it back up */
function perfTick(raw){if(document.hidden||raw>.25)return;PERF.acc+=raw;PERF.n++;if(PERF.acc<2)return;const ft=PERF.acc/PERF.n;PERF.acc=0;PERF.n=0;
 if(ft>.025&&game.prNow>1){game.prNow=Math.max(1,+(game.prNow-.25).toFixed(2));R.setPixelRatio(game.prNow);resize();PERF.good=0}
 else if(ft<.018&&game.prNow<PR_MAX){if(++PERF.good>=5){game.prNow=Math.min(PR_MAX,+(game.prNow+.25).toFixed(2));R.setPixelRatio(game.prNow);resize();PERF.good=0}}else PERF.good=0}
function loop(){requestAnimationFrame(loop);const raw=clock.getDelta(),dt=Math.min(raw,.05);game.T+=dt;WU.uT.value=game.T%1000;perfTick(raw);ambTick(dt);
 const fm=islandG.userData.foam;if(fm){const k=1+Math.sin(game.T*.9)*.004;fm.scale.set(k,1,k);fm.material.opacity=.42+Math.sin(game.T*.9)*.1}
 for(const t of game.trees){if(t.shake>0){t.shake-=dt;t.leaves.rotation.z=Math.sin(t.shake*40)*t.shake*.15}else{const w=game.T*(.9+WX.k.s*.9)+t.x*.31+t.z*.17,g=1+WX.k.r*.8+WX.k.s*3;t.leaves.rotation.z=(Math.sin(w)*.03+Math.sin(w*2.3+1)*.01)*g;t.leaves.rotation.x=Math.sin(w*.75+2)*.022*g}/* a gentle breeze, on this screen only (never sent) */if(t.rest>0)t.rest-=dt}
 if(game.mode==='play'&&!game.paused){updateMe(dt)}
 if(game.mode==='custom'&&game.me)animChar(game.me.c,dt,false);
 if(game.mode==='intro')updateIntro(dt);
 if(game.island&&game.mode!=='title')updateBots(dt);
 if(game.island)updateThomas(dt);updateMap(dt);updateSwimFx(dt);updateCamera(dt);updateMailbox(dt);updateDrops(dt);updateMarker();updateHall(dt);updateHouses(dt);updateTOD();if(game.me)lamp.position.set(game.me.pos.x,game.me.pos.y+2.4,game.me.pos.z+.8);
 missionTick();roomTick();if(flies.length&&game.thomas&&game.me)updateFlies(dt);
 updateParts(dt);critTick(dt);objTick(dt);wxTick(dt);thomasSync(dt);
 NET.tick();syncFriends(dt);updateCam(dt);updateSays(dt);renderPassport(dt);
 {const[sx,sy,sz]=sunDir();if(game.me){const g=2,fx=Math.round(game.me.pos.x/g)*g,fz=Math.round(game.me.pos.z/g)*g;sun.position.set(fx+sx,sy,fz+sz);sun.target.position.set(fx,0,fz)}/* follows you on the ground (not up into a jump), in steps, so shadows don't jump or shimmer */else{sun.position.set(sx,sy,sz);sun.target.position.set(0,0,0)}}
 for(let i=floats.length-1;i>=0;i--){const f=floats[i];f.life-=dt;V.set(f.x,f.y+(1.2-f.life)*1.2,f.z).project(cam);f.d.style.left=(V.x*.5+.5)*gW()+'px';f.d.style.top=(-V.y*.5+.5)*gH()+'px';f.d.style.opacity=Math.min(1,f.life*2);if(f.life<=0){f.d.remove();floats.splice(i,1)}}
 R.render(scene,cam);if(game.snapQ){game.snapQ=false;capturePhoto()}sfxFlush()}
/* ---------- boot ---------- */
try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(e){}
let booted=false;const boot=async()=>{if(booted)return;booted=true;await NET.init();$('#load').remove();showTitle();loop()};
(document.fonts?document.fonts.ready:Promise.resolve()).then(boot);setTimeout(boot,2500);
