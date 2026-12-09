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
import { createStage } from './render/stage';
import { GN, GO, unpackGround } from './world/ground';
import { WX_T, wxNow as wxNowAt } from './world/weather';
import { encodeMove, encodeFx, decodeBinary, parseMessage, closeReasonText } from './net/protocol';

{
const NAME1=['Coral','Sunny','Mango','Pebble','Breezy','Lagoon','Marigold','Driftwood','Cocoa','Seashell','Papaya','Honey'];
const NAME2=['Cove','Key','Isle','Atoll','Haven','Reef','Shore','Bay'];
const FRIENDS=['Pipkin','Marlo','Tansy','Bex','Juno','Kit','Ollie','Wren','Moss','Indy','Fennel','Saffi'];
const islandName=r=>pick(r,NAME1)+' '+pick(r,NAME2);

/* ---------- appearance options ---------- */
const OPT={gender:['boy','girl']};
const HAIRS=['crop','messy','spiky','swoop','quiff','curly','bob','bangs','wavy','long','pony','bun','twinbuns','braid','pigtails','none'];
const HAIR_OLD={tuft:'crop'};
const SKIN=['#ffe3cc','#f6c9a0','#e3a878','#c4865a','#8d5a3b','#5e3a26','#a8dcff','#c8b6ff'];
const HAIRC=['#2b1d16','#6b3e22','#c8742c','#f2c94c','#f7f1e3','#ff6fa8','#4fb6ff','#7a5cff','#3fbf7f'];
const CLOTH=['#ff5d5d','#ff9f43','#ffd93d','#6bd968','#2ec4b6','#4d9bff','#8f6bff','#ff7ac6','#ffffff','#3a3a4a'];
const CUS=[
 {tab:'Body',rows:[{k:'gender',t:'opt',l:'Boy or girl'},{k:'height',t:'range',l:'Height',min:.8,max:1.25},{k:'skin',t:'col',l:'Skin tone',p:SKIN}]},
 {tab:'Hair',rows:[{k:'hair',t:'hair',l:'Hairstyle'},{k:'hairC',t:'col',l:'Hair colour',p:HAIRC}]},
 {tab:'Clothes',ward:true,rows:[{k:'shirt',t:'wear',l:'Shirt',ck:'topC'},{k:'pants',t:'wear',l:'Pants',ck:'botC'},{k:'shoes',t:'wear',l:'Shoes',ck:'shoeC'},{k:'hat',t:'wear',l:'Hat'}]}
];/* hamilton: one Clothes tab, each piece a picture grid like the hair, its colours right under it */
/* clothing (hamilton 2026-12-07): styles are unlocked by playing; what you own shows in the Wardrobe tab. Colours stay free */
const WEAR={shirt:{tee:'T-shirt',buttonup:'Suit & tie'},pants:{pants:'Pants'},shoes:{sneakers:'Sneakers',dress:'Dress shoes'},hat:{none:'No hat'}},WEAR_DEF={shirt:'tee',pants:'pants',shoes:'sneakers',hat:'none'};
function wearOf(a,slot){const v=a&&a[slot];return WEAR[slot][v]?v:WEAR_DEF[slot]}
// Everyone shares the same eyes, nose and smile now: only boy/girl, hair, height and colours are chosen. Older looks default to boy.
const fixApp=a=>{if(a&&!a.legacy){if(a.gender!=='girl')a.gender='boy';a.hair=HAIR_OLD[a.hair]||a.hair;if(!HAIRS.includes(a.hair))a.hair='crop'}return a};
function randomApp(r=Math.random){return{height:+(0.85+r()*.35).toFixed(2),gender:pick(r,OPT.gender),hair:pick(r,HAIRS.slice(0,-1)),skin:pick(r,SKIN.slice(0,6)),hairC:pick(r,HAIRC),topC:pick(r,CLOTH),botC:pick(r,CLOTH),shoeC:pick(r,CLOTH)}}

/* ---------- Sheets stub ---------- */
const DB={log:store.get('th_log',[]),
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
const ROOM={x:1000,y:-40,z:0,W:10,D:10};let roomG=null;game.indoor=null;
/* the town hall's own room (hamilton 2026-12-07): bigger, taller, with a permit desk inside. RM is whichever room you're in */
const HALLR={x:1200,y:-40,z:0,W:16,D:12,camH:8.6,camD:6.4,door:1.5};let hallG=null,hallCols=[];game.RM=ROOM;/* inside a home: see the room code below */
game.P=store.get('th_player',null);
if(!game.P||!game.P.app){game.P={id:uid(),username:'',app:randomApp(),level:1,xp:0,visited:{},created:Date.now()};store.set('th_player',game.P)}
delete game.P.bag;game.P.visited=game.P.visited||{};fixApp(game.P.app);game.P.ward=game.P.ward||{shirt:['tee'],pants:['pants'],shoes:['sneakers'],hat:['none']};game.P.wNew=game.P.wNew||[];
/* 2 pockets you always have, plus 4 backpack slots once you wear a backpack (P.pack). null = empty */
const POCKETS=2,INV_N=6;
{const ok=k=>k==='axe'||k==='camera'||k==='map'||k==='backpack';let inv=Array.isArray(game.P.inv)?game.P.inv.slice(0,INV_N).map(k=>ok(k)?k:null):[];while(inv.length<INV_N)inv.push(null);
 if((game.P.invV|0)<4){/* 2026-12-06: everyone starts over with empty pockets and gets the starter backpack from Thomas */inv=inv.map(()=>null);game.P.pack=null;game.P.metThomas=false;game.P.gotKit=false;game.P.tipN=0;game.P.thomasQ=[];game.P.invV=4}game.P.inv=inv}
/* world reset (hamilton 2026-12-06): every island, kit and item starts over; your account, looks, level, friends and photos stay */
const WORLD_EPOCH=2;if(store.get('th_world',1)!==WORLD_EPOCH){store.set('th_islands',{});store.set('th_town',null);game.P.kits={};game.P.kitCode=null;game.P.inv=Array(INV_N).fill(null);game.P.pack=null;game.P.packInv=null;game.P.metThomas=false;game.P.gotKit=false;game.P.thomasQ=[];game.P.newI=[];game.P.tipN=0;game.P.visited={};store.set('th_player',game.P);store.set('th_world',WORLD_EPOCH)}
if(game.P.app)game.P.app.pack=game.P.pack||null;
game.P.eq=null;/* you always arrive on an island empty-handed */
const need=l=>Math.round(30*Math.pow(l,1.35));
let lastSave=0;
function save(why,force){NET.stats();const n=Date.now();if(force||n-lastSave>6000){DB.savePlayer(game.P,why);lastSave=n}else store.set('th_player',game.P)}

/* ---------- three setup ---------- */
const cv=$('#c');
const PR_MAX=Math.min(devicePixelRatio,2);let prNow=PR_MAX;
const{R,scene,cam,hemi,lamp,sun}=createStage(cv,prNow);
// Always sideways: a portrait touch screen turns the whole game 90 degrees, so it plays the same as landscape.
// iPhone home-screen app: iOS reports a viewport one status bar too short while the page is drawn from the very top,
// which left a blank strip and put the clock under the status bar. There the screen size is the truth.
const IOS_APP=navigator.standalone===true;let VW=innerWidth,VH=innerHeight;
function measure(){let w=innerWidth,h=innerHeight;const v=window.visualViewport;if(v){w=Math.max(w,Math.round(v.width));h=Math.max(h,Math.round(v.height))}
 /* iOS Safari: the toolbars float over the page, so fill the large viewport (behind them) instead of leaving a bar */
 if(!IOS_APP){const L=document.getElementById('lvh');if(L){w=Math.max(w,L.offsetWidth);h=Math.max(h,L.offsetHeight)}}
 if(IOS_APP){const a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height);if(h>=w){w=Math.max(w,a);h=Math.max(h,b)}else{w=Math.max(w,b);h=Math.max(h,a)}}VW=w;VH=h}
let ROT=false,baseFov=42,SAFE_T=0;const gW=()=>ROT?VH:VW,gH=()=>ROT?VW:VH;
function resize(){const H=document.documentElement,st=H.style;
 measure();ROT=false;H.classList.toggle('portrait',VH>VW&&(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0));/* portrait phones get the Turn your phone card instead of a turned game */
 const cs=getComputedStyle($('#safe')),sa=[cs.paddingTop,cs.paddingRight,cs.paddingBottom,cs.paddingLeft];
 if(IOS_APP&&ROT)sa[0]=Math.max(parseFloat(sa[0])||0,54)+'px';// keep clear of the status bar (now on the game's left edge)
 const[t,r,b,l]=ROT?[sa[1],sa[2],sa[3],sa[0]]:sa;// game top/right/bottom/left = screen right/bottom/left/top when turned
 st.setProperty('--st',t);SAFE_T=parseFloat(t)||0;st.setProperty('--sr',r);st.setProperty('--sb',b);st.setProperty('--sl',l);
 st.setProperty('--sw',VW+'px');st.setProperty('--gw',gW()+'px');st.setProperty('--gh',gH()+'px');H.classList.toggle('short',gH()<=430);
 R.setSize(gW(),gH());OL.w.value=4/gH();OL.asp.value=gW()/gH();cam.aspect=gW()/gH();baseFov=cam.aspect<1.2?55:42;cam.fov=baseFov;cam.updateProjectionMatrix()}
addEventListener('resize',resize);window.visualViewport&&visualViewport.addEventListener('resize',resize);setInterval(()=>{const w=VW,h=VH;measure();if(w!==VW||h!==VH)resize()},1000);// iOS doesn't always fire resize after a turn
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
const HR=.42;
/* ---------- islander build (2026-12-06): soft toy head with a printed face, short sweater body, sneakers ---------- */
const TW=.5,TH=.45,TD=.43,EXX=.8,EXY=.86,EXZ=.82;
const sgn=(v,e)=>Math.sign(v)*Math.abs(v)**e;
function toyGeo(k,ws,hs,ps,pl,ts,tl){const g=new THREE.SphereGeometry(1,ws,hs,ps,pl,ts,tl),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),jaw=1+.07*Math.max(0,-y)-.05*Math.max(0,y);p.setXYZ(i,sgn(x,EXX)*TW*k*jaw,sgn(y,EXY)*TH*k,sgn(z,EXZ)*TD*k)}
 g.computeVertexNormals();return g}
const TOYG={};const toyG=(k,...q)=>{const key=k+'|'+q.join(',');return TOYG[key]||(TOYG[key]=toyGeo(k,...q))};
/* everyone shares the same eyes, nose and smile; girls add one lash at the outer corner of each eye */
const FACES={};
/* printed faces: n normal, grin (camera), happy ^^ + grin, soft ^^ + smile, sleep closed + little o, meh half-lidded + flat mouth, oops squeezed > < + wobbly mouth, wow round eyes + o */
function faceTex(girl,kind){kind=kind===true?'grin':kind||'n';const key=(girl?'g':'b')+kind;if(FACES[key])return FACES[key];
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.lineCap=x.lineJoin='round';
 const ink='#21141f',cx=256,ey=286,ex=92;const ell=(X,Y,rx,ry,f)=>{x.beginPath();x.ellipse(X,Y,rx,ry,0,0,Math.PI*2);x.fillStyle=f;x.fill()};
 ell(cx-150,ey+64,40,22,kind==='oops'?'#ff8fa899':'#ff8fa866');ell(cx+150,ey+64,40,22,kind==='oops'?'#ff8fa899':'#ff8fa866');
 const arcEye=(X,up)=>{x.strokeStyle=ink;x.lineWidth=13;x.beginPath();if(up){x.moveTo(X-24,ey+8);x.quadraticCurveTo(X,ey-30,X+24,ey+8)}else{x.moveTo(X-24,ey-4);x.quadraticCurveTo(X,ey+26,X+24,ey-4)}x.stroke()};
 for(const s of[-1,1]){const X=cx+s*ex;
  if(kind==='happy'||kind==='soft')arcEye(X,true);
  else if(kind==='sleep')arcEye(X,false);
  else if(kind==='oops'){x.strokeStyle=ink;x.lineWidth=12;x.beginPath();x.moveTo(X-s*22,ey-20);x.lineTo(X+s*20,ey);x.lineTo(X-s*22,ey+20);x.stroke()}
  else if(kind==='meh'){x.save();x.beginPath();x.rect(X-40,ey-4,80,60);x.clip();ell(X,ey,24,34,ink);ell(X-7,ey+12,4,4,'#fff');x.restore();x.strokeStyle=ink;x.lineWidth=9;x.beginPath();x.moveTo(X-28,ey-4);x.lineTo(X+28,ey-4);x.stroke()}
  else{const r=kind==='wow'?1.12:1;ell(X,ey,24*r,34*r,ink);ell(X+8,ey-12,8,9,'#fff');ell(X-7,ey+12,4,4,'#fff')}
  if(girl&&kind!=='oops'){x.strokeStyle=ink;x.lineWidth=8;x.beginPath();x.moveTo(X+s*19,ey-22);x.quadraticCurveTo(X+s*34,ey-30,X+s*40,ey-44);x.stroke()}}
 ell(cx,340,13,9,'#00000022');
 x.strokeStyle=ink;x.lineWidth=9;const my=396;
 if(kind==='grin'||kind==='happy'){x.beginPath();x.moveTo(cx-42,my-16);x.quadraticCurveTo(cx,my-8,cx+42,my-16);x.quadraticCurveTo(cx,my+44,cx-42,my-16);x.fillStyle='#7a2238';x.fill();x.stroke();x.fillStyle='#fff';x.fillRect(cx-26,my-12,52,9)}
 else if(kind==='sleep'||kind==='wow'){ell(cx,my-8,kind==='wow'?17:11,kind==='wow'?21:12,'#7a2238');x.beginPath();x.ellipse(cx,my-8,kind==='wow'?17:11,kind==='wow'?21:12,0,0,Math.PI*2);x.stroke()}
 else if(kind==='meh'){x.beginPath();x.moveTo(cx-24,my-10);x.lineTo(cx+24,my-10);x.stroke()}
 else if(kind==='oops'){x.beginPath();x.moveTo(cx-34,my-6);for(let i=1;i<=4;i++)x.quadraticCurveTo(cx-34+i*17-8.5,my-6+(i%2?-12:12),cx-34+i*17,my-6);x.stroke()}
 else{x.beginPath();x.arc(cx,my-26,34,Math.PI*.2,Math.PI*.8);x.stroke()}
 const t=new THREE.CanvasTexture(c);t.anisotropy=4;return FACES[key]=t}
/* which face goes with which emote or town hall reaction */
const EXPR={wave:'grin',dance:'happy',sleep:'sleep',sit:'n',clap:'happy',shake:'meh',nod:'soft',facepalm:'oops',laugh:'happy'};
function applyFace(c){if(!c.faceSet)return;const k=c.exprWant||(c.smiling?'grin':'n');if(c.exprK===k)return;c.exprK=k;
 if(!c.faceSet.m[k])c.faceSet.m[k]=c.faceSet.make(k);for(const q in c.faceSet.m)c.faceSet.m[q].visible=q===k}
const FACEG=()=>toyG(1.006,48,36,Math.PI/2-.9,1.8,.55,1.8);
/* ---------- hair (2026-12-06): every style is a shell around the toy head, cut to its own outline, plus a few extra pieces ---------- */
const smh=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
/* profile: how far down (theta, 0 = crown, 1.57 = eye line, 2.3 = chin) the hair reaches at each angle a round the head (0 = front, ±π = back) */
function prof(F,S,B,o={}){return a=>{const w=Math.abs(a+(o.tilt||0)*Math.sign(a||1));let t=w<Math.PI/2?F+(S-F)*smh(w/(Math.PI/2)):S+(B-S)*smh((w-Math.PI/2)/(Math.PI/2));
 if(o.part!=null){const d=a-o.part;t-=(o.partD||.12)*Math.exp(-d*d*40)}
 if(o.sweep){t+=o.sweep*smh((a+.9)/1.1)*(a<.3?1:0)*Math.exp(-Math.max(0,a-.1)*6)}
 if(o.jag){const k=o.jagN||12,u=(a/(2*Math.PI))*k,f=u-Math.floor(u);t+=o.jag*(o.jagFront?Math.max(0,Math.cos(a)):1)*(f<.5?f*2:2-f*2)-o.jag*.5}
 if(o.wave){t+=o.wave*Math.sin(a*(o.waveN||16))}
 if(o.face){const fw=o.faceW||.95,e=Math.abs(a);if(e<fw)t=Math.min(t,o.face+(e>fw-.12?(e-(fw-.12))/.12*(t-o.face):0))}
 return t}}
function hairShell(pf,k,flare=.1,hang=.42){const g=new THREE.PlaneGeometry(1,1,48,22),p=g.attributes.position,uv=g.attributes.uv,TH0=1.85;/* a grid, not a sphere: no pole at the hair's edge, so the edge stays clean */
 for(let i=0;i<p.count;i++){const phi=uv.getX(i)*Math.PI*2,th0=(1-uv.getY(i))*Math.PI;let a=phi-Math.PI/2;a=Math.atan2(Math.sin(a),Math.cos(a));
  const te=pf(a),th=th0/Math.PI*te,tc=Math.min(th,TH0),kk=k*(1+flare*Math.max(0,tc-1.4));
  const x=-Math.cos(phi)*Math.sin(tc),y=Math.cos(tc),z=Math.sin(phi)*Math.sin(tc),jaw=1+.07*Math.max(0,-y)-.05*Math.max(0,y);
  p.setXYZ(i,sgn(x,EXX)*TW*kk*jaw,sgn(y,EXY)*TH*kk-(th>TH0?(th-TH0)*hang:0),sgn(z,EXZ)*TD*kk)}
 g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}g.computeVertexNormals()}return g}
/* point on the hair surface at angle a round the head and height th */
function hairPt(a,th,k=1.08){const phi=a+Math.PI/2,x=-Math.cos(phi)*Math.sin(th),y=Math.cos(th),z=Math.sin(phi)*Math.sin(th),jaw=1+.07*Math.max(0,-y)-.05*Math.max(0,y);return new THREE.Vector3(sgn(x,EXX)*TW*k*jaw,sgn(y,EXY)*TH*k,sgn(z,EXZ)*TD*k)}
const HAIRP={
 crop:prof(1.12,1.6,2.15,{jag:.07,jagN:16,jagFront:true}),
 messy:prof(1.22,1.65,2.2,{jag:.16,jagN:11}),
 spiky:prof(1.0,1.45,1.95,{jag:.12,jagN:14}),
 swoop:prof(1.0,1.55,2.1,{sweep:.32,part:.75,partD:.1}),
 quiff:prof(.95,1.5,2.1),
 curly:prof(1.05,1.55,2.05),
 bob:prof(1.0,2.2,2.3,{part:0,partD:.16,face:1.05,faceW:1.0}),
 bangs:prof(1.3,2.25,2.35,{face:1.3,faceW:1.0}),
 wavy:prof(1.05,2.5,2.75,{part:.35,face:1.05,faceW:1.05,wave:.06,waveN:18}),
 long:prof(1.0,2.95,3.1,{part:0,partD:.16,face:1.0,faceW:1.0}),
 pony:prof(1.0,1.5,2.0,{part:.4}),
 bun:prof(1.05,1.5,1.95,{jag:.05,jagN:20,jagFront:true}),
 twinbuns:prof(1.15,1.55,2.0,{part:0}),
 braid:prof(1.0,1.55,2.05,{part:-.45,partD:.15}),
 pigtails:prof(1.2,1.65,2.05,{part:0,partD:.18})};
function buildHair(style,shape,hairM){const S=HAIR_OLD[style]||style;if(S==='none'||!HAIRP[S])return;
 const long=['bob','bangs','wavy','long'].includes(S);
 shape.add(mesh(hairShell(HAIRP[S],1.075,long?.16:.06,S==='long'?.5:.4),hairM));
 const ball=(v,r,sx=1,sy=1,sz=1)=>{const b=mesh(SPH,hairM);b.scale.set(r*sx,r*sy,r*sz);b.position.copy(v);shape.add(b);return b};
 const chain=(pts,r0,r1)=>pts.forEach((v,i)=>ball(v,r0+(r1-r0)*i/Math.max(1,pts.length-1)));
 const up=new THREE.Vector3(0,1,0);
 if(S==='spiky'||S==='messy'){const n=S==='spiky'?11:7;for(let i=0;i<n;i++){const a=(i/n)*Math.PI*2+.3,th=S==='spiky'?.55+(i%2)*.25:.75+(i%3)*.15,base=hairPt(a,th,1.04),nv=base.clone().normalize();nv.y+=S==='spiky'?.5:.2;nv.normalize();
  const c=mesh(new THREE.ConeGeometry(S==='spiky'?.085:.07,S==='spiky'?.28:.18,6),hairM);c.position.copy(base).addScaledVector(nv,.08);c.quaternion.setFromUnitVectors(up,nv);shape.add(c)}}
 if(S==='quiff'){const q=mesh(new THREE.TorusGeometry(.13,.075,10,16,Math.PI*1.2),hairM);q.position.set(.03,TH*.95,TD*.45);q.rotation.set(0,Math.PI/2,.5);shape.add(q)}
 if(S==='swoop'){const w=ball(hairPt(-.35,.95,1.05),.2,1.5,.55,.9);w.rotation.z=.35}
 if(S==='curly'){const n=90;for(let i=0;i<n;i++){const y=1-i/(n-1)*1.15,th=Math.acos(Math.max(-1,y)),a=((i*2.39996)%(Math.PI*2))-Math.PI;if(th>1.85||(Math.abs(a)<.95&&th>1.02))continue;ball(hairPt(a,th,1.1),.075+(i%3)*.01)}}
 if(S==='pony'){ball(hairPt(Math.PI,.95,1.08),.07);chain([0,1,2,3,4].map(i=>hairPt(Math.PI,.95,1.12).add(new THREE.Vector3(0,-.07*i-.02*i*i,-.1-.045*i))),.11,.07)}
 if(S==='bun')ball(hairPt(Math.PI,.55,1.12),.17);
 if(S==='twinbuns')for(const s of[-1,1])ball(hairPt(s*1.9,.62,1.12),.14);
 if(S==='braid'){const b0=hairPt(1.75,1.55,1.06);chain([0,1,2,3,4,5].map(i=>b0.clone().add(new THREE.Vector3(.03*i,-.08*i,.05*i))),.085,.06);const tie=mesh(SPH,hairM);tie.scale.set(.05,.03,.05);tie.position.copy(b0).add(new THREE.Vector3(.18,-.5,.3));shape.add(tie)}
 if(S==='pigtails')for(const s of[-1,1]){const r=hairPt(s*1.75,1.15,1.08);ball(r,.06);chain([1,2,3,4].map(i=>r.clone().add(new THREE.Vector3(s*.06*i,-.08*i,-.02*i))),.1,.07)}
}
function buildChar(a,name){
 a=fixApp({...a});if(a.legacy)return buildOld(a,name);
 const g=new THREE.Group(),rig=new THREE.Group(),lower=new THREE.Group();g.add(rig);rig.add(lower);
 const h=a.height||1;lower.scale.set(.92+.08*h,h,.92+.08*h);
 const skin=tm(a.skin),top=tm(a.topC),bot=tm(a.botC),shoe=tm(a.shoeC),hairM=tm(a.hairC,true),W=tm('#fbf6ec');
 const dk=c=>tm('#'+new THREE.Color(c).multiplyScalar(.82).getHexString());
 const legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.1,.36,0);const l=mesh(new THREE.CylinderGeometry(.085,.092,.34,12),bot);l.position.y=-.17;p.add(l);
  const cuff=mesh(new THREE.CylinderGeometry(.1,.1,.06,12),dk(a.botC));cuff.position.y=-.235;p.add(cuff);
  const sk=new THREE.Group();sk.position.set(0,-.335,.05);sk.scale.setScalar(1.22);p.add(sk);
  if(wearOf(a,'shoes')==='dress'){/* dress shoes: a slim polished upper on a thin dark sole, small heel, nothing else (simple and clean) */const sc=a.shoeC==='#fbf6ec'?'#3b2a2e':a.shoeC,up=mesh(SPH,tm(sc));up.scale.set(.08,.058,.16);up.position.set(0,-.005,.01);sk.add(up);
   const so=mesh(new THREE.CylinderGeometry(.084,.086,.022,18),tm('#2a1d22'));so.scale.set(1,1,1.85);so.position.set(0,-.045,.015);sk.add(so);const hl=mesh(new THREE.BoxGeometry(.1,.035,.05),tm('#2a1d22'));hl.position.set(0,-.045,-.105);sk.add(hl);
   const tp=mesh(new THREE.TorusGeometry(.055,.012,6,16),dk(sc));tp.rotation.x=Math.PI/2;tp.position.set(0,.04,-.04);sk.add(tp)}else{
  /* sneaker: rubber sole, padded upper, toe cap, collar, laces, heel tab */
  const sole=mesh(new THREE.CylinderGeometry(.092,.095,.04,18),W);sole.scale.set(1,1,1.75);sole.position.y=-.04;sk.add(sole);
  const stripe=mesh(new THREE.CylinderGeometry(.096,.096,.012,18),dk(a.shoeC),false);stripe.scale.set(1,1,1.76);stripe.position.y=-.03;sk.add(stripe);
  const up=mesh(SPH,shoe);up.scale.set(.085,.07,.15);sk.add(up);
  const toe=mesh(SPH,W);toe.scale.set(.078,.045,.06);toe.position.set(0,-.018,.1);sk.add(toe);
  const col=mesh(new THREE.TorusGeometry(.066,.02,8,18),dk(a.shoeC));col.rotation.x=Math.PI/2;col.position.set(0,.055,-.04);sk.add(col);
  const tab=mesh(new THREE.BoxGeometry(.045,.055,.022),dk(a.shoeC));tab.position.set(0,.05,-.11);tab.rotation.x=-.25;sk.add(tab);
  for(let i=0;i<3;i++){const lc=mesh(new THREE.BoxGeometry(.055,.01,.012),W,false),lz=.03+i*.032;lc.position.set(0,.07*Math.sqrt(1-(lz/.15)**2)+.006,lz);lc.rotation.x=.25+i*.2;sk.add(lc)}}
  lower.add(p);return p});
 const torso=mesh(new THREE.CylinderGeometry(.205,.245,.38,18),top);torso.position.y=.56;lower.add(torso);
 const sho=mesh(SPH,top);sho.scale.set(.205,.075,.18);sho.position.y=.75;lower.add(sho);
 const hips=mesh(SPH,bot);hips.scale.set(.23,.07,.2);hips.position.y=.37;lower.add(hips);
 /* default outfit: a tee and pants (more outfits unlock later) */
 const hem=mesh(new THREE.TorusGeometry(.243,.016,6,22),top);hem.rotation.x=Math.PI/2;hem.position.y=.38;lower.add(hem);
 const bu=wearOf(a,'shirt')==='buttonup';
 if(!bu){const neck=mesh(new THREE.TorusGeometry(.12,.024,8,18),dk(a.topC));neck.rotation.x=Math.PI/2;neck.position.y=.79;lower.add(neck)}
 else{/* suit (hamilton: blazer vibe, tie that really stands out): the jacket is your top colour with darker lapels, a white shirt shows in a V, a bold outlined tie down the middle, white collar and cuffs, a pocket square */
  const Wsh=tm('#fbf6ec'),jc=new THREE.Color(a.topC),warm=jc.r>.6&&jc.g<.45,tie=tm(warm?'#f2b705':'#d9213b'),lap=dk(a.topC);
  const rr=y=>.205+.04*clamp((.75-y)/.38,0,1),zs=(x,y)=>Math.sqrt(Math.max(.001,rr(y)**2-x*x));/* torso surface, so flat pieces hug it */
  const hug=(g,off)=>{const q=g.attributes.position;for(let k=0;k<q.count;k++){const x=q.getX(k),y=q.getY(k);q.setZ(k,q.getZ(k)+zs(x,y)+off)}q.needsUpdate=true;g.computeVertexNormals();return g};
  const VW=.115,VB=.455,vx=u=>VW*Math.pow(u,.7),pts=[];/* the opening stays wide down the chest, then closes at the button */for(let k=0;k<=6;k++)pts.push(new THREE.Vector2(-VW+k*VW/3,.775));for(let k=1;k<=8;k++){const u=1-k/8;pts.push(new THREE.Vector2(vx(u),VB+(.775-VB)*u))}for(let k=7;k>=1;k--){const u=k/8;pts.push(new THREE.Vector2(-vx(u),VB+(.775-VB)*u))}
  const vs=mesh(hug(new THREE.ShapeGeometry(new THREE.Shape(pts)),.005),Wsh,false);lower.add(vs);/* the shirt V */
  for(const sd of[-1,1]){const lp=[new THREE.Vector2(sd*VW,.775),new THREE.Vector2(sd*(VW+.045),.775),new THREE.Vector2(sd*(VW+.03),.7),new THREE.Vector2(sd*(VW+.055),.69)];for(let k=0;k<=8;k++){const u=k/8;lp.push(new THREE.Vector2(sd*(vx(1-u)+.05*(1-u)+.004),.67-(.67-VB)*u))}for(let k=7;k>=1;k--){const u=k/8;lp.push(new THREE.Vector2(sd*vx(u),VB+(.775-VB)*u))}const lg=new THREE.Shape(lp);/* notched lapel along the opening *//* lapel along each edge of the V */
   const lm=mesh(hug(new THREE.ShapeGeometry(lg),.007),lap,false);lower.add(lm)}
  for(const sd of[-1,1]){const c=mesh(new THREE.BoxGeometry(.1,.025,.085),Wsh);c.position.set(sd*.055,.795,.115);c.rotation.set(-.5,sd*-.55,sd*.35);lower.add(c)}
  const band=mesh(new THREE.TorusGeometry(.11,.02,8,18),Wsh);band.rotation.x=Math.PI/2;band.position.y=.795;lower.add(band);
  const ts=new THREE.Shape([new THREE.Vector2(-.024,.735),new THREE.Vector2(.024,.735),new THREE.Vector2(.046,.53),new THREE.Vector2(0,.475),new THREE.Vector2(-.046,.53)]);
  const tg=new THREE.ExtrudeGeometry(ts,{depth:.018,bevelEnabled:false});hug(tg,.009);const tb=mesh(tg,tie);lower.add(tb);/* the tie: wide, bright and outlined */
  const kn=mesh(new THREE.BoxGeometry(.06,.05,.04),tie);kn.position.set(0,.76,zs(0,.76)+.022);kn.rotation.x=-.2;lower.add(kn);
  const stp=mesh(new THREE.BoxGeometry(.075,.012,.004),tm(warm?'#8a5a00':'#ffd6dc'),false);stp.position.set(0,.6,zs(0,.6)+.029);stp.rotation.z=.5;lower.add(stp);/* a little stripe across the tie */
  for(let k=0;k<2;k++){const bt=mesh(SPH,tm('#2a1d22'),false);bt.scale.setScalar(.016);bt.position.set(0,.43-k*.045,zs(0,.44-k*.045)+.006);lower.add(bt)}
  const ps=mesh(new THREE.BoxGeometry(.06,.03,.012),Wsh,false);ps.position.set(.13,.67,zs(.13,.67)+.006);ps.rotation.set(0,.55,.15);lower.add(ps)}
 const grip=[];
 const arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.24,.72,0);const t=new THREE.Group();t.rotation.z=s*.3;p.add(t);grip.push(t);
  const arm=mesh(new THREE.CylinderGeometry(.052,.05,.3,10),bu?top:skin);arm.position.y=-.16;t.add(arm);
  const sl=mesh(new THREE.CylinderGeometry(.074,.07,.14,10),top);sl.position.y=-.05;t.add(sl);
  if(bu){const cf=mesh(new THREE.CylinderGeometry(.058,.058,.05,10),tm('#fbf6ec'));cf.position.y=-.29;t.add(cf)}
  const hand=mesh(SPH,skin);hand.scale.setScalar(.098);hand.position.y=-.36;t.add(hand);lower.add(p);return p});
 if(a.pack){/* starter backpack, brown */const bc=tm('#9a6338'),bd=tm('#7a4a28'),pk=new THREE.Group();pk.position.set(0,.57,-.25);lower.add(pk);
  const body=mesh(SPH,bc);body.scale.set(.2,.22,.1);pk.add(body);const flap=mesh(SPH,bd);flap.scale.set(.19,.09,.1);flap.position.set(0,.13,-.012);pk.add(flap);
  const pocket=mesh(new THREE.BoxGeometry(.2,.1,.06),bd);pocket.position.set(0,-.08,-.07);pk.add(pocket);const btn=mesh(SPH,tm('#ffc93c'),false);btn.scale.setScalar(.02);btn.position.set(0,.09,-.11);pk.add(btn);
  const sx=bu?.165:.1;/* in a suit the straps sit wider so the lapels and tie show */for(const s of[-1,1]){const st=mesh(new THREE.BoxGeometry(.045,.035,.32),bd);st.position.set(s*sx,.8,-.04);lower.add(st);const fr=mesh(new THREE.BoxGeometry(.045,.24,.025),bd);fr.position.set(s*sx,.66,Math.sqrt(Math.max(.001,.215**2-sx*sx))+.01);fr.rotation.x=.12;lower.add(fr)}}
 // head
 const head=new THREE.Group();head.position.y=.845*h+.39;head.scale.setScalar(.94);/* a little gap under the head, halfway between floating and resting */rig.add(head);
 const shape=new THREE.Group();head.add(shape);
 shape.add(mesh(toyG(1,40,30),skin));
 buildHair(a.hair,shape,hairM);
 const girl=a.gender==='girl',fm=k=>{const m=new THREE.Mesh(FACEG(),new THREE.MeshToonMaterial({map:faceTex(girl,k),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.renderOrder=2;shape.add(m);return m};
 const face=fm('n'),grinF=fm('grin');grinF.visible=false;
 let tag=null;/* names no longer float over heads: they ride on the speech bubble instead */
 addOutline(rig);shape.traverse(o=>{if(o.isMesh&&o.material===hairM)o.castShadow=false});/* hair doesn't throw a shadow band across the printed face */
 return{g,rig,lower,legs,arms,grip,handY:-.36,headY:head.position.y,head,tag,name:name||'',shirt:a.topC||'#ffc93c',faceSet:{m:{n:face,grin:grinF},make:k=>fm(k)},exprK:'n',mouthParts:[face],smileParts:[grinF],smileT:0,walk:0,h,air:-1,jst:'kick',act:null,emote:null,held:null,heldK:null};
}
function buildOld(a,name){/* the first build; Thomas still uses it */
 const g=new THREE.Group(),rig=new THREE.Group(),lower=new THREE.Group();g.add(rig);rig.add(lower);
 const h=a.height||1;lower.scale.set(.92+.08*h,h,.92+.08*h);
 const skin=tm(a.skin),top=tm(a.topC),bot=tm(a.botC),shoe=tm(a.shoeC),hairM=tm(a.hairC,true),dark=tm('#2a1e2e');
 const legG=new THREE.CylinderGeometry(.11,.12,.4,10);
 const legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.14,.42,0);const l=mesh(legG,bot);l.position.y=-.2;p.add(l);const sh=mesh(SPH,shoe);sh.scale.set(.14,.09,.2);sh.position.set(0,-.4,.05);p.add(sh);lower.add(p);return p});
 const ov=a.top==='overalls';
 const torso=mesh(new THREE.CylinderGeometry(.27,.35,.52,16),ov?tm('#fff4dc'):top);torso.position.y=.68;lower.add(torso);
 const hips=mesh(SPH,ov?bot:top);hips.scale.set(.35,.12,.3);hips.position.y=.43;lower.add(hips);
 if(ov){const bib=mesh(new THREE.BoxGeometry(.36,.3,.08),bot);bib.position.set(0,.6,.27);bib.rotation.x=-.1;lower.add(bib);
  for(const s of[-1,1]){const st=mesh(new THREE.BoxGeometry(.06,.36,.05),bot);st.position.set(s*.15,.8,.25);st.rotation.x=-.25;lower.add(st);const bt=mesh(SPH,tm('#ffd93d'));bt.scale.setScalar(.035);bt.position.set(s*.13,.72,.32);lower.add(bt)}}
 if(a.top==='hoodie'){const hood=mesh(new THREE.TorusGeometry(.22,.09,8,16),top);hood.position.set(0,.93,-.08);hood.rotation.x=1.2;lower.add(hood);
  const pocket=mesh(new THREE.BoxGeometry(.32,.12,.05),tm(a.topC));pocket.position.set(0,.55,.31);lower.add(pocket)}
 if(a.top==='tee'){const st=mesh(new THREE.TorusGeometry(.2,.03,6,16),tm('#ffffff'));st.position.y=.93;st.rotation.x=Math.PI/2;lower.add(st)}
 const sleeve=a.top==='tank'?skin:a.top==='hoodie'?top:null;
 const arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.36,.88,0);
  const up=mesh(new THREE.CylinderGeometry(.08,.075,.42,8),sleeve||skin);up.position.y=-.2;p.add(up);
  if(!sleeve){const sl=mesh(new THREE.CylinderGeometry(.1,.1,.16,8),top);sl.position.y=-.06;p.add(sl)}
  const hand=mesh(SPH,skin);hand.scale.setScalar(.1);hand.position.y=-.43;p.add(hand);lower.add(p);return p});
 // head
 const head=new THREE.Group();head.position.y=.93*h+.4;rig.add(head);
 const sq=a.head==='square',sc={round:[1,1,1],egg:[.92,1.14,.95],square:[1,1,1],wide:[1.16,.92,1]}[a.head]||[1,1,1];
 const shape=new THREE.Group();shape.scale.set(...sc);head.add(shape);
 const hm=sq?mesh(new THREE.BoxGeometry(.84,.8,.78),skin):mesh(SPH,skin);if(!sq)hm.scale.setScalar(HR);shape.add(hm);
 for(const s of[-1,1]){const ear=mesh(SPH,skin);ear.scale.set(.07,.1,.06);ear.position.set(s*(sq?.43:HR*sc[0]),-.02,0);head.add(ear)}
 // hair
 if(a.hair!=='none'){
  if(sq){const c=mesh(new THREE.BoxGeometry(.9,.2,.84),hairM);c.position.y=.38;shape.add(c)}
  else{const c=mesh(new THREE.SphereGeometry(HR*1.07,22,12,0,Math.PI*2,0,Math.PI*.36),hairM);shape.add(c)}
  const back=th=>{if(sq){const b=mesh(new THREE.BoxGeometry(.9,.75*th,.12),hairM);b.position.set(0,.4-.375*th,-.43);shape.add(b)}else shape.add(mesh(new THREE.SphereGeometry(HR*1.09,22,12,Math.PI,Math.PI,0,Math.PI*th),hairM))};
  if(a.hair==='bob')back(.72);
  if(a.hair==='long'){back(.8);const l=mesh(new THREE.BoxGeometry(.66,.55,.14),hairM);l.position.set(0,-.48,-.27);head.add(l)}
  if(a.hair==='bun'){back(.55);const b=mesh(SPH,hairM);b.scale.setScalar(.17);b.position.set(0,HR*1.02,-HR*.55);shape.add(b)}
  if(a.hair==='tuft'||a.hair==='spiky'){const n=a.hair==='tuft'?3:9,up=new THREE.Vector3(0,1,0);
   for(let i=0;i<n;i++){const cone=mesh(new THREE.ConeGeometry(a.hair==='tuft'?.07:.09,a.hair==='tuft'?.26:.32,6),hairM);
    let nv;if(a.hair==='tuft')nv=new THREE.Vector3((i-1)*.25,1,.55).normalize();else{const ph=i/n*Math.PI*2;nv=new THREE.Vector3(Math.cos(ph)*.55,.85,Math.sin(ph)*.55-.1).normalize()}
    cone.position.copy(nv).multiplyScalar(sq?.45:HR);if(sq)cone.position.y=Math.max(cone.position.y,.45);cone.quaternion.setFromUnitVectors(up,nv);shape.add(cone)}
   if(a.hair==='spiky')back(.5)}
 }
 // face features
 const fz=(x,y)=>sq?.395:sc[2]*HR*Math.sqrt(Math.max(.05,1-(x/(sc[0]*HR))**2-(y/(sc[1]*HR))**2));
 const put=(m,x,y,dz=0)=>{y*=sq?1:sc[1]**.5;m.position.set(x,y,fz(x,y)+dz);if(!sq){m.rotation.y+=Math.asin(clamp(x/(sc[0]*HR),-1,1))*.8;m.rotation.x+=-Math.asin(clamp(y/(sc[1]*HR),-1,1))*.8}head.add(m);return m};
 const EX=.15,EY=-.005;
 for(const s of[-1,1]){const x=s*EX;
  if(a.eyes==='dot'){const e=mesh(SPH,dark,false);e.scale.set(.045,.065,.025);put(e,x,EY);e.userData.fe='eye'+s}
  if(a.eyes==='big'){const w=mesh(SPH,tm('#ffffff'),false);w.scale.set(.085,.1,.03);put(w,x,EY);const ir=mesh(SPH,tm(a.eyeC),false);ir.scale.set(.06,.07,.02);put(ir,x,EY-.01,.022);const pu=mesh(SPH,dark,false);pu.scale.set(.03,.036,.02);put(pu,x,EY-.012,.034);const hl=mesh(SPH,tm('#ffffff'),false);hl.scale.setScalar(.014);put(hl,x+.02,EY+.02,.045)}
  if(a.eyes==='happy'){const e=mesh(new THREE.TorusGeometry(.05,.014,6,12,Math.PI),dark,false);put(e,x,EY-.02,.004)}
  if(a.eyes==='sleepy'){const e=mesh(new THREE.TorusGeometry(.05,.013,6,12,Math.PI),dark,false);e.rotation.z=Math.PI;put(e,x,EY+.01,.004);const lash=mesh(new THREE.BoxGeometry(.11,.015,.01),dark,false);put(lash,x,EY+.012,.006)}
  if(a.eyes!=='dot'&&a.eyes!=='big'){}
  const bc=tm(a.hair==='none'?'#5a3a2a':a.hairC);
  if(a.brows==='raised'){const b=mesh(new THREE.TorusGeometry(.06,.016,6,12,Math.PI),bc,false);put(b,x,.12,.006)}
  else{const th=a.brows==='bold'?.045:.024,b=mesh(new THREE.BoxGeometry(a.brows==='bold'?.13:.11,th,.02),bc,false);b.rotation.z=a.brows==='angry'?s*.4:a.brows==='soft'?-s*.12:0;put(b,x,a.brows==='angry'?.105:.115,.006);b.userData.fe='brow'+s}
 }
 const nd=tm(new THREE.Color(a.skin).multiplyScalar(.86).getStyle());
 if(a.nose==='button'){const n=mesh(SPH,nd,false);n.scale.set(.05,.04,.04);put(n,0,-.1)}
 if(a.nose==='pointy'){const n=mesh(new THREE.ConeGeometry(.045,.13,8),nd,false);n.rotation.x=Math.PI/2;put(n,0,-.09,.05)}
 if(a.nose==='long'){const n=mesh(SPH,nd,false);n.scale.set(.05,.05,.12);put(n,0,-.1,.02)}
 const md=tm('#7a2238'),mo0=head.children.length;
 if(a.mouth==='smile'){const m=mesh(new THREE.TorusGeometry(.065,.014,6,12,Math.PI),md,false);m.rotation.z=Math.PI;put(m,0,-.17,.004)}
 if(a.mouth==='grin'){const m=new THREE.Mesh(new THREE.CircleGeometry(.08,16,Math.PI,Math.PI),md);put(m,0,-.18,.012);const t=new THREE.Mesh(new THREE.PlaneGeometry(.12,.025),tm('#ffffff'));put(t,0,-.19,.016)}
 if(a.mouth==='oh'){const m=mesh(new THREE.TorusGeometry(.03,.014,6,14),md,false);put(m,0,-.2,.004)}
 if(a.mouth==='flat'){const m=mesh(new THREE.BoxGeometry(.1,.018,.01),md,false);put(m,0,-.2,.004)}
 const mouthParts=head.children.slice(mo0);
 // camera smile: a big grin that shows while someone points a camera at you
 const sm0=head.children.length;{const m=new THREE.Mesh(new THREE.CircleGeometry(.085,16,Math.PI,Math.PI),md);put(m,0,-.17,.014);const t=new THREE.Mesh(new THREE.PlaneGeometry(.13,.026),tm('#ffffff'));put(t,0,-.18,.018)}
 const smileParts=head.children.slice(sm0);smileParts.forEach(m=>m.visible=false);
 const wm=tm(a.wearC);
 if(a.wear==='round'){for(const s of[-1,1]){const r=mesh(new THREE.TorusGeometry(.08,.014,6,18),wm,false);put(r,s*EX,EY,.03)}const br=mesh(new THREE.BoxGeometry(.1,.016,.016),wm,false);put(br,0,EY+.02,.035)}
 if(a.wear==='shades'){for(const s of[-1,1]){const r=mesh(new THREE.BoxGeometry(.15,.1,.02),tm('#1d1b2b'),false);put(r,s*EX,EY,.03)}const br=mesh(new THREE.BoxGeometry(.36,.025,.02),wm,false);put(br,0,EY+.05,.035)}
 if(a.wear==='visor'){const vm=new THREE.MeshToonMaterial({color:a.wearC,transparent:true,opacity:.65});const v=new THREE.Mesh(new THREE.BoxGeometry(.48,.12,.03),vm);put(v,0,EY,.04)}
 // tag
 let tag=null;/* names no longer float over heads: they ride on the speech bubble instead */
 addOutline(rig);
 return{g,rig,lower,legs,arms,head,tag,name:name||'',shirt:a.topC||'#ffc93c',mouthParts,smileParts,smileT:0,walk:0,h,air:-1,jst:'kick',act:null,emote:null,held:null,heldK:null};
}
function animChar(c,dt,moving,speed=1){/* the stride is driven by the ground actually covered, so feet plant instead of sliding */
 idleOff(c);
 const gp=c.g.position;let d=0;if(c.lx!=null){d=Math.hypot(gp.x-c.lx,gp.z-c.lz);if(d>1.5)d=0}c.lx=gp.x;c.lz=gp.z;
 if(c.airP!==undefined&&c.g.visible!==false){if(c.air>=0&&(c.airP<0||c.air<c.airP))jumpSound(gp.x,gp.z,c.airP>=0);else if(c.air<0&&c.airP>=0)landSound(gp.x,gp.z)}c.airP=c.air;/* jump, double-jump flip, landing */
 const v=dt>0?d/dt:0;c.spd=lerp(c.spd||0,moving?v:0,Math.min(1,dt*10));const sp=c.spd,run=clamp((sp-2.4)/2.8,0,1);
 if(sp>.8&&!c.swim&&c.air<0){c.dustT=(c.dustT||0)-dt*(.6+sp*.35);if(c.dustT<=0){c.dustT=.55+Math.random()*.35;kickUp(gp.x,gp.z,c.g.rotation.y,sp)}}/* every so often the ground kicks up a little: grass bits, sand, dirt, stone chips, wood dust */
 c.gw=lerp(c.gw||0,moving?1:0,Math.min(1,dt*(moving?9:7)));const w=c.gw;
 if(c.hipY==null){/* leg length in world units, measured once from the hip pivot to the lowest piece of the leg */c.hipY=c.legs[0].position.y;c.g.updateMatrixWorld(true);const l=c.legs[0],lo=l.children.reduce((a,m)=>m.position.y<a.position.y?m:a),P1=new THREE.Vector3(),P2=new THREE.Vector3();l.getWorldPosition(P1);lo.getWorldPosition(P2);c.footL=P1.distanceTo(P2)}const L=c.footL,Aw=.6;
 const D=lerp(.62,.42,run),A=lerp(Aw,.95,run),cyc=lerp(2*L*Math.sin(Aw)/.62,1.7,run);/* stride length in metres (two steps): a walk is matched to the legs so the planted foot stays put; a run gets a little flight */
 if(moving)c.walk+=Math.max(d/cyc*Math.PI*2,dt*5*speed);
 {const st=Math.floor(c.walk/Math.PI);if(c.stepN!==st){if(c.stepN!=null&&moving&&!c.swim&&c.air<0&&sp>.5&&c.g.visible!==false)stepSound(gp.x,gp.z,run>.3);c.stepN=st}}/* a footstep each time a foot comes down */
 const u0=(c.walk/(Math.PI*2))%1,f=Math.min(1,dt*50),lift=lerp(.06,.12,run);let drop=0,ground=false;
 for(let i=0;i<2;i++){const u=(u0+i*.5)%1;let an,up=0;/* stance: the foot slides back at a steady rate under the moving body; swing: it lifts and swings forward */
  if(u<D){an=lerp(-A,A,u/D);ground=true}else{const t=(u-D)/(1-D);an=lerp(A,-A,t*t*(3-2*t));up=Math.sin(t*Math.PI)*lift}
  const lg=c.legs[i];lg.rotation.x=lerp(lg.rotation.x,an*w,f);lg.position.y=c.hipY+up*w}
 const s=Math.sin(c.walk),co=Math.cos(c.walk),cu=Math.cos(u0*Math.PI*2),arm=lerp(.45,.95,run)*w;
 c.arms[0].rotation.x=lerp(c.arms[0].rotation.x,cu*arm,f);c.arms[1].rotation.x=lerp(c.arms[1].rotation.x,-cu*arm,f);
 drop=L*(1-Math.cos(A*w))*lerp(1,.4,run)*(.5+.5*Math.cos(u0*Math.PI*4));/* a smooth dip twice per stride, lowest when the feet are spread */const fl=run*.05*w*Math.max(0,-Math.cos(u0*Math.PI*4)),by=-drop+fl+w*.015;/* hips dip as the feet spread and rise as they pass, so the planted foot stays on the ground */
 c.lower.position.y=lerp(c.lower.position.y,by,Math.min(1,dt*20));c.lower.rotation.y=-cu*.12*w;c.lower.rotation.z=co*.03*w*(1-run);
 c.lean=c.swim?0:w*lerp(.05,.16,run);
 c.head.position.y=(c.headY!=null?c.headY:.93*c.h+.4)+c.lower.position.y*.75+(moving?0:Math.sin(game.T*2)*.015*(1-w));c.head.rotation.z=lerp(c.head.rotation.z,moving?co*.025*w:Math.sin(game.T*1.3)*.03,Math.min(1,dt*8));poseChar(c,dt)}

/* ---------- poses: jumps, swings, emotes ---------- */
const sm=t=>t*t*(3-2*t),V2=new THREE.Vector3();
const EMOTES=['wave','dance','sleep','sit'],REACTS=['clap','wave','shake','nod','facepalm','laugh'],REACT_NAME={clap:'Clap',wave:'Wave',shake:'Shake head',nod:'Nod',facepalm:'Facepalm',laugh:'Laugh'},ITEM_ID={sign:1,axe:2,camera:3,hammer:4,shovel:5},ID_ITEM=[null,'sign','axe','camera','hammer','shovel'];
function startAct(c,k,onHit){const D={whack:[.4,.2],axe1:[.44,.23],axe2:[.62,.34],axe3:[.76,.47]}[k];if(!D)return;c.act={k,t:0,dur:D[0],hitT:D[1],hit:false,onHit};c.emote=null}
/* the raised camera sits level between both hands, just in front of the face, lens pointing ahead */
const HQ0=new THREE.Quaternion(),HQ1=new THREE.Quaternion(),HQ2=new THREE.Quaternion(),HQI=new THREE.Quaternion(),HE=new THREE.Euler(),HV0=new THREE.Vector3(),HV1=new THREE.Vector3(),HV2=new THREE.Vector3(),HUP=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);
function holdCamera(c){const it=c.held;if(!it||c.heldK!=='camera')return;const u=c.camU||0,A0=c.arms[0],A1=c.arms[1];
 if(u<=0){it.position.set(0,-.43,0);it.quaternion.identity();it.scale.setScalar(1);return}
 HQ0.setFromEuler(HE.copy(A0.rotation));HQ1.setFromEuler(HE.copy(A1.rotation));
 HV0.set(0,-.43,0).applyQuaternion(HQ0).add(A0.position);HV1.set(0,-.43,0).applyQuaternion(HQ1).add(A1.position);
 HV2.copy(HV0).add(HV1).multiplyScalar(.5);HV2.y+=.03;HV2.z+=.06;/* centred between the hands */
 HQI.copy(HQ0).invert();HV2.sub(A0.position).applyQuaternion(HQI);HQ2.copy(HQI).multiply(HUP);
 it.position.set(0,-.43,0).lerp(HV2,u);it.quaternion.identity().slerp(HQ2,u);it.scale.setScalar(1+.2*u)}
/* idle (hamilton: bigger idle in the arms and body): a slow breath that lifts the chest and swings the arms out a little, plus a lazy weight shift side to side. Added on top of the pose each frame and taken off again first, so nothing drifts */
function idleOff(c){const o=c.idO;if(!o)return;c.arms[0].rotation.x-=o[0];c.arms[0].rotation.z-=o[1];c.arms[1].rotation.x-=o[2];c.arms[1].rotation.z-=o[3];c.idO=null}
function idleOn(c,dt){const ok=!c.emote&&!c.act&&c.air<0&&!c.sit&&(c.swimW||0)<.05&&(c.mapW||0)<.05;c.idW=lerp(c.idW||0,ok?1-(c.gw||0):0,Math.min(1,dt*3));const k=c.idW;
 if(c.idP==null)c.idP=Math.random()*20;const t=game.T+c.idP,b=Math.sin(t*1.9),sh=Math.sin(t*.55),sw=Math.sin(t*1.1+.7);
 c.rig.rotation.z+=sh*.035*k;c.rig.rotation.x+=b*.03*k;c.rig.scale.y=1+(b*.5+.5)*.022*k;c.rig.position.x+=sh*.025*k;
 if(k<.01)return 0;const camUp=c.heldK==='camera',h0=!!c.heldK;
 const o=[h0?0:(sw*.07+sh*.04)*k,h0?0:-(.07+(b*.5+.5)*.09-sh*.03)*k,camUp?0:(-sw*.07+sh*.04)*k,camUp?0:(.07+(b*.5+.5)*.09+sh*.03)*k];
 c.arms[0].rotation.x+=o[0];c.arms[0].rotation.z+=o[1];c.arms[1].rotation.x+=o[2];c.arms[1].rotation.z+=o[3];c.idO=o}
function poseChar(c,dt){const A0=c.arms[0],A1=c.arms[1],L0=c.legs[0],L1=c.legs[1],h=c.h,f=Math.min(1,dt*14);
 idleOff(c);
 let rx=0,ry=0,px=0,py=0,pz=0,piv=.85*h;
 for(const q of[A0,A1,L0,L1])q.rotation.z=lerp(q.rotation.z,0,f);
 if(c.heldK&&!c.act)A0.rotation.x=lerp(A0.rotation.x,-.6,f);
 if(c.heldK==='camera'&&!c.act){c.camT=(c.camT||0)+dt*1.3;/* raise animation 30% quicker (hamilton) */const t=c.camT;
  c.camU=0;if(t<.55){const u=sm(t/.55);A0.rotation.x=.6*u;A0.rotation.z=-.3*u;ry=-.12*u}/* reach down into the pocket */
  else if(t<.95){const u=sm((t-.55)/.4);A0.rotation.x=lerp(.6,-.4,u);A0.rotation.z=-.3*(1-u);ry=-.12*(1-u)}/* pull it out */
  else{const u=sm(Math.min(1,(t-.95)/.6));A0.rotation.x=lerp(-.4,-1.72,u);A0.rotation.z=.4*u;A1.rotation.x=-1.72*u;A1.rotation.z=-.4*u;c.head.rotation.x=-.06*u;c.camU=u}}/* both hands bring it up in front of the face */
 holdCamera(c);
 const e=c.emote;
 if(e){e.t+=dt;const t=e.t;
  if(e.k==='wave'){A1.rotation.z=1.72+Math.sin(t*13)*.18;A1.rotation.x=-.12;c.head.rotation.z=-.08;if(t>2.4)c.emote=null}/* hand waves beside the head, never through it */
  else if(e.k==='dance'){const b=Math.sin(t*8);py=Math.abs(b)*.14;ry=Math.sin(t*4)*.45;A0.rotation.z=-1.3-b*.9;A1.rotation.z=1.3-b*.9;A0.rotation.x=A1.rotation.x=0;L0.rotation.x=b*.35;L1.rotation.x=-b*.35;c.head.rotation.z=b*.15}
  else if(e.k==='sit'&&e.lie){/* lying on a bed: on your back, head toward the headboard */py=e.seat+.13;rx=-Math.PI/2;piv=0;L0.rotation.x=L1.rotation.x=0;L0.rotation.z=-.05;L1.rotation.z=.05;A0.rotation.x=A1.rotation.x=0;A0.rotation.z=-.22;A1.rotation.z=.22;c.head.rotation.z=Math.sin(t*.8)*.04}
  else if(e.k==='sit'){py=e.seat?e.seat+SIT_LIFT-.357*h:-(.42*h-.15);/* on a seat the hips rest on top of it */L0.rotation.x=L1.rotation.x=e.seat?-1.25:-1.45;L0.rotation.z=-.12;L1.rotation.z=.12;A0.rotation.x=A1.rotation.x=-.55;c.head.rotation.z=Math.sin(t*1.2)*.05}
  else if(e.k==='sleep'){rx=-Math.PI/2;piv=0;py=.32;pz=.5*h;L0.rotation.x=L1.rotation.x=0;A0.rotation.z=-.2;A1.rotation.z=.2;A0.rotation.x=A1.rotation.x=0;c.head.rotation.z=.25;
   e.z=(e.z||.4)-dt;if(e.z<=0){e.z=1.2;c.head.getWorldPosition(V2);floatAt('z',V2.x+.3,V2.y+.5,V2.z)}}}
 const rc=c.react;/* town hall reactions: upper body only, so you stay seated */
 if(rc){rc.t+=dt;const t=rc.t,H=c.head,fade=Math.min(1,t*5,Math.max(0,(rc.d-t)*4));
  if(rc.k==='clap'){const s=(Math.sin(t*17)+1)/2;A0.rotation.x=A1.rotation.x=-1.25*fade;A0.rotation.z=(.05+.42*s)*fade;A1.rotation.z=-(.05+.42*s)*fade}
  else if(rc.k==='wave'){A1.rotation.z=(1.72+Math.sin(t*13)*.18)*fade;A1.rotation.x=-.12*fade}
  else if(rc.k==='shake'){H.rotation.y=Math.sin(t*13)*.42*fade}
  else if(rc.k==='nod'){H.rotation.x=Math.abs(Math.sin(t*7))*.32*fade}
  else if(rc.k==='facepalm'){A1.rotation.x=-1.55*fade;A1.rotation.z=-.3*fade;H.rotation.x=.35*fade;H.rotation.z=Math.sin(t*2.2)*.06*fade}/* the hand meets the face from below as the head drops into it */
  else if(rc.k==='laugh'){H.rotation.x=(-.22+Math.sin(t*20)*.07)*fade;py+=Math.abs(Math.sin(t*20))*.03*fade;A0.rotation.x=A1.rotation.x=-.75*fade;A0.rotation.z=.35*fade;A1.rotation.z=-.35*fade;
   rc.f=(rc.f||.2)-dt;if(rc.f<=0&&t<rc.d-.4){rc.f=.55;H.getWorldPosition(V2);floatAt('ha',V2.x+(Math.random()-.5)*.6,V2.y+.45,V2.z)}}
  if(t>=rc.d){c.react=null;H.rotation.y=0;H.rotation.z=0}}
 c.exprWant=c.react?EXPR[c.react.k]:c.emote?EXPR[c.emote.k]:null;applyFace(c);
 if(c.air>=0){c.air+=dt;const ph=Math.min(1,c.air/.66),w=Math.sin(ph*Math.PI);
  if(c.jst==='flip'){rx=sm(ph)*Math.PI*2;L0.rotation.x=L1.rotation.x=-1.7*w;A0.rotation.x=A1.rotation.x=-1.3*w;A0.rotation.z=-.4*w;A1.rotation.z=.4*w}
  else if(c.jst==='star'){ry=sm(ph)*Math.PI*2;A0.rotation.z=-2.5*w;A1.rotation.z=2.5*w;A0.rotation.x=A1.rotation.x=0;L0.rotation.z=-.6*w;L1.rotation.z=.6*w;L0.rotation.x=L1.rotation.x=0}
  else{const k=Math.sin(ph*Math.PI*3);L0.rotation.x=(k*1.1-.25)*w;L1.rotation.x=(-k*1.1-.25)*w;A0.rotation.x=-k*1.6*w;A1.rotation.x=k*1.6*w;A0.rotation.z=-.5*w;A1.rotation.z=.5*w;rx=.18*w}}
 const a=c.act;
 if(a){a.t+=dt;const t=a.t,sg=(t0,t1)=>clamp((t-t0)/(t1-t0),0,1);let trail=false;
  if(a.k==='whack'){A0.rotation.x=t<.13?lerp(-.3,-2.8,sm(sg(0,.13))):t<.22?lerp(-2.8,-.5,sg(.13,.22)**2):lerp(-.5,0,sg(.22,.4));ry=t<.13?-.2*sm(sg(0,.13)):t<.22?lerp(-.2,.25,sg(.13,.22)):lerp(.25,0,sg(.22,.4));A0.rotation.z=-.15}
  else if(a.k==='axe1'){// diagonal slash
   A0.rotation.x=t<.15?lerp(-.6,-2.9,sm(sg(0,.15))):t<.27?lerp(-2.9,-.3,sg(.15,.27)**1.5):lerp(-.3,-.6,sm(sg(.27,.44)));
   A0.rotation.z=t<.15?lerp(0,-.9,sm(sg(0,.15))):t<.27?lerp(-.9,.75,sg(.15,.27)):lerp(.75,0,sm(sg(.27,.44)));
   ry=t<.15?lerp(0,-.55,sm(sg(0,.15))):t<.27?lerp(-.55,.75,sg(.15,.27)):lerp(.75,0,sm(sg(.27,.44)));A1.rotation.z=.5;trail=t>.14&&t<.3}
  else if(a.k==='axe2'){// spinning sweep
   const u=sg(.04,.52);A0.rotation.x=-1.5;A0.rotation.z=-1.25*Math.sin(Math.min(1,t/.1)*Math.PI/2);A1.rotation.z=1;ry=-sm(u)*Math.PI*2;py=Math.sin(sg(0,.62)*Math.PI)*.3;L0.rotation.x=-.5*Math.sin(u*Math.PI);trail=t>.06&&t<.52}
  else if(a.k==='axe3'){// leap and slam
   py=Math.sin(sg(0,.47)*Math.PI)*1.05;const x=t<.3?lerp(-.6,-3.1,sm(sg(0,.3))):t<.47?lerp(-3.1,-.25,sg(.3,.47)**2):lerp(-.25,-.6,sm(sg(.55,.76)));
   A0.rotation.x=A1.rotation.x=x;A1.rotation.z=.25;A0.rotation.z=-.25;rx=t<.3?lerp(0,-.25,sg(0,.3)):t<.47?lerp(-.25,.4,sg(.3,.47)):lerp(.4,0,sm(sg(.47,.76)));
   L0.rotation.x=L1.rotation.x=-.7*Math.sin(sg(0,.47)*Math.PI);trail=t>.3&&t<.49}
  if(trail&&c.held&&c.held.userData.tip){c.held.userData.tip.getWorldPosition(V2);spark(V2)}
  if(!a.hit&&t>=a.hitT){a.hit=true;if(a.onHit)a.onHit()}
  if(t>=a.dur){c.act=null;c.lastEnd=performance.now()}}
 // reading the map: both hands up holding it open
 c.mapW=lerp(c.mapW||0,c.map?1:0,Math.min(1,dt*7));
 if(c.mapW>.01){const w=c.mapW;A0.rotation.x=lerp(A0.rotation.x,-1.3,w);A1.rotation.x=lerp(A1.rotation.x,-1.3,w);A0.rotation.z=lerp(A0.rotation.z,-.5,w);A1.rotation.z=lerp(A1.rotation.z,.5,w);// hands out on the rollers, clear of the map
  if(!c.mapG)c.mapG=mapMesh(c);const m=c.mapG,u=clamp((w-.3)/.7,0,1),e=sm(u);m.visible=true;m.position.set(0,lerp(.35*h+.1,.7*h+.22,sm(Math.min(1,w*1.6))),lerp(.25,.42,w));
  m.userData.paper.scale.x=Math.max(.04,e);for(const[i,r]of m.userData.rolls.entries())r.position.x=(i?1:-1)*(MAPW/2*Math.max(.04,e)+.03);if(c.held)c.held.visible=false}
 else if(c.mapG)c.mapG.visible=false;
 // swimming: body flat in the water, front crawl arms, flutter kick
 for(const q of[A0,A1])if(Math.abs(q.rotation.x)>Math.PI)q.rotation.x=Math.atan2(Math.sin(q.rotation.x),Math.cos(q.rotation.x));
 c.swimW=lerp(c.swimW||0,c.swim?1:0,Math.min(1,dt*6));
 c.crawlW=lerp(c.crawlW||0,c.swim&&c.swimMove?1:0,Math.min(1,dt*4));
 if(c.swimW>.01){const w=c.swimW;c.swimT=(c.swimT||0)+dt*(c.swimMove?1:.55);const t=c.swimT*6;{const on=!!(c.swimMove&&c.swim);if(on&&!c.strokeOn){const q=c.g.position;stepSound(q.x,q.z,false,'water')}c.strokeOn=on}/* one splash when you start swimming, not every stroke (hamilton: too repetitive) */rx=lerp(rx,1.3,w*c.crawlW);
  if(c.swim&&c.crawlW<.5){// still in the water: upright, treading water and bobbing
   A0.rotation.x=-.35+Math.sin(t*.9)*.2;A1.rotation.x=-.35-Math.sin(t*.9)*.2;A0.rotation.z=-(.95+Math.sin(t*1.2)*.35);A1.rotation.z=.95+Math.sin(t*1.2)*.35;
   L0.rotation.x=Math.sin(t*1.5)*.35;L1.rotation.x=-Math.sin(t*1.5)*.35;py+=Math.sin(t*.7)*.05;c.head.rotation.z=Math.sin(t*.5)*.05}
  else if(c.swim){A0.rotation.x=-(t%(Math.PI*2));A1.rotation.x=-((t+Math.PI)%(Math.PI*2));A0.rotation.z=-.3;A1.rotation.z=.3;L0.rotation.x=Math.sin(t*2.2)*.45;L1.rotation.x=-Math.sin(t*2.2)*.45;c.head.rotation.z=Math.sin(t)*.08}}
 if(c.held)c.held.visible=!(c.swimW>.3)&&!(c.mapW>.05)&&!(c.heldK==='camera'&&(c.camT||0)<.55);
 if(c.lean&&!c.emote&&!c.act&&c.air<0)rx+=c.lean;c.rig.rotation.set(rx,ry,0);
 if(piv&&rx)c.rig.position.set(px,py+piv-piv*Math.cos(rx),pz-piv*Math.sin(rx));else c.rig.position.set(px,py,pz);idleOn(c,dt)}

/* ---------- held items ---------- */
function itemMesh(k){const g=new THREE.Group();
 if(k==='hammer'){const wd=tm('#a8743f'),mt=tm('#8d939e');const hd=mesh(new THREE.CylinderGeometry(.028,.034,.5,8),wd);hd.rotation.x=Math.PI/2;hd.position.z=.22;g.add(hd);
  const head=mesh(new THREE.BoxGeometry(.08,.2,.08),mt);head.position.set(0,.02,.48);g.add(head);const face=mesh(new THREE.CylinderGeometry(.05,.05,.05,10),mt);face.position.set(0,.13,.48);g.add(face)}
 if(k==='shovel'){const wd=tm('#a8743f'),mt=tm('#8d939e');const hd=mesh(new THREE.CylinderGeometry(.026,.03,.78,8),wd);hd.rotation.x=Math.PI/2;hd.position.z=.32;g.add(hd);
  const grip=mesh(new THREE.BoxGeometry(.16,.035,.035),wd);grip.position.z=-.07;g.add(grip);
  const bl=mesh(new THREE.BoxGeometry(.2,.025,.24),mt);bl.position.set(0,-.01,.82);g.add(bl);const tip=mesh(new THREE.CylinderGeometry(.1,.1,.025,14,1,false,0,Math.PI),mt);tip.position.set(0,-.01,.94);g.add(tip)}
 if(k==='axe'){/* a plain stick for now (hamilton): still counts as a weapon */g.scale.setScalar(1.35);const bk=tm('#a8743f');
  const s1=mesh(new THREE.CylinderGeometry(.03,.038,.45,7),bk);s1.rotation.x=Math.PI/2;s1.position.z=.2;g.add(s1);
  const s2=mesh(new THREE.CylinderGeometry(.024,.03,.4,7),bk);s2.rotation.x=Math.PI/2-.22;s2.position.set(0,-.04,.6);g.add(s2);
  const tw=mesh(new THREE.CylinderGeometry(.012,.018,.16,6),bk);tw.rotation.set(Math.PI/2,0,.9);tw.position.set(.06,0,.42);g.add(tw);
  const lf=mesh(SPH,tm('#7bd389'));lf.scale.set(.05,.015,.035);lf.position.set(.12,.01,.46);g.add(lf);
  const tip=new THREE.Object3D();tip.position.set(0,-.08,.8);g.add(tip);g.userData.tip=tip}
 if(k==='sign'){const st=mesh(new THREE.BoxGeometry(.05,.05,.6),tm('#8b5a3c'));st.position.z=.25;g.add(st);
  const b=mesh(new THREE.BoxGeometry(.42,.06,.3),tm('#e9c48a'));b.position.set(0,-.02,.6);g.add(b)}
 if(k==='camera'){/* classic black film camera with a silver top plate */const bd=mesh(new THREE.BoxGeometry(.34,.22,.14),tm('#2b2b31'));bd.rotation.x=Math.PI/2;bd.position.set(0,-.02,.1);g.add(bd);
  const tp=mesh(new THREE.BoxGeometry(.345,.225,.045),tm('#c9ced6'));tp.rotation.x=Math.PI/2;tp.position.set(0,-.02,.185);g.add(tp);
  const rg=mesh(new THREE.CylinderGeometry(.085,.09,.07,14),tm('#c9ced6'));rg.position.set(0,-.1,.1);g.add(rg);
  const ln=mesh(new THREE.CylinderGeometry(.065,.07,.1,14),tm('#1a1a1f'));ln.position.set(0,-.13,.1);g.add(ln);
  const bt=mesh(new THREE.BoxGeometry(.06,.04,.04),tm('#e8505b'));bt.position.set(.1,.03,.22);g.add(bt)}
 if(k==='backpack'){const b=mesh(SPH,tm('#9a6338'));b.scale.set(.2,.22,.1);b.rotation.x=-Math.PI/2;b.position.set(0,-.02,.2);g.add(b);const f=mesh(SPH,tm('#7a4a28'));f.scale.set(.19,.1,.09);f.rotation.x=-Math.PI/2;f.position.set(0,.0,.33);g.add(f)}
 if(k==='path'||k==='cobble'||k==='grass'||k==='sand'){const t=mesh(new THREE.BoxGeometry(.34,.06,.34),tm({path:'#c9a070',cobble:'#b8b0a2',grass:'#6fd35b',sand:'#ffe1a0'}[k]));t.position.set(0,-.04,.26);g.add(t)}
 if(k==='tree'||k==='palm'){const pot=mesh(new THREE.CylinderGeometry(.09,.07,.12,10),tm('#c77a4a'));pot.position.set(0,-.03,.2);g.add(pot);const lf=mesh(k==='tree'?new THREE.IcosahedronGeometry(.13,0):new THREE.ConeGeometry(.14,.18,6),tm(k==='tree'?'#45c25a':'#3fbf5a'));lf.position.set(0,.12,.2);g.add(lf)}
 if(k==='map'){const pp=mesh(new THREE.BoxGeometry(.5,.03,.36),tm('#bfe9a8'));pp.position.set(0,-.05,.3);g.add(pp);
  for(const x of[-.08,.08]){const f=mesh(new THREE.BoxGeometry(.015,.035,.36),tm('#8fc27a'),false);f.position.set(x,-.045,.3);g.add(f)}
  const xm=mesh(new THREE.BoxGeometry(.1,.04,.025),tm('#e8505b'),false);xm.position.set(.15,-.04,.26);xm.rotation.y=.8;g.add(xm)}
 return g}
/* builder mode (hamilton 2026-12-07): any permit or building in hand shows as a hammer (a shovel for the shovel permit) plus a yellow hard hat, so others can see you're building */
const BUILDS=['house','townhall','npchome','dock','o_bridge','o_fountain','o_lamp'];
function heldOf(k){if(!k)return null;if(k==='shovel')return'shovel';if(BUILDS.includes(k)||(typeof PERMIT!=='undefined'&&PERMIT[k]))return'hammer';return k}
function hardHat(){const g=new THREE.Group(),y=tm('#ffc93c'),yd=tm('#f2ae22'),DG=new THREE.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2);
 const dome=mesh(DG,y);dome.scale.set(.6,.5,.58);g.add(dome);
 const ridge=mesh(DG,yd);ridge.scale.set(.12,.535,.6);g.add(ridge);/* the raised stripe over the top */
 const brim=mesh(new THREE.CylinderGeometry(1,1,.035,28),y);brim.scale.set(.68,1,.66);brim.position.set(0,.01,.06);g.add(brim);
 const band=mesh(new THREE.CylinderGeometry(.605,.605,.07,24,1,true),yd);band.position.y=.045;band.scale.z=.965;g.add(band);
 g.position.set(0,.14,-.02);g.rotation.x=-.1;return g}
function setHat(c,on){if(!!c.hat===on)return;if(c.hat){c.hat.parent&&c.hat.parent.remove(c.hat);c.hat=null;for(const o of c.hatHid||[])o.visible=true;c.hatHid=null}if(!on||!c.head)return;const sh=c.head.children[0]||c.head,h=hardHat();sh.add(h);addOutline(h);c.hat=h;
 /* hair bits on top of the head (spikes, buns) would poke through the hat: tuck them away while it's on */c.hatHid=sh.children.slice(2).filter(o=>o.isMesh&&o!==h&&!(o.material&&o.material.map)&&o.position.y>.2&&o.visible);for(const o of c.hatHid)o.visible=false}
function setHeld(c,k){k=heldOf(k);setHat(c,k==='hammer'||k==='shovel');c.camT=0;c.camU=0;if(c.held){c.held.parent&&c.held.parent.remove(c.held);c.held=null}c.heldK=k||null;if(!k)return;
 const it=itemMesh(k);it.position.y=c.handY||-.43;(c.grip?c.grip[0]:c.arms[0]).add(it);addOutline(it);c.held=it}

/* ---------- island ---------- */
const islandG=new THREE.Group();scene.add(islandG);
let S={a:0,b:0,c:0},colliders=[],trees=[],wake=new THREE.Vector2(),dock=null,DOCK0=null,dockG=null;
const shapeF=a=>1+.08*Math.sin(3*a+S.a)+.05*Math.sin(5*a+S.b)+.03*Math.sin(2*a+S.c);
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
const DOCK_L=16;
function setDockPose(d){dock=d?{x:d.x,z:d.z,rot:d.rot||0,c:Math.cos(d.rot||0),s:Math.sin(d.rot||0)}:null}
const dockUV=(x,z)=>{if(!dock)return null;const dx=x-dock.x,dz=z-dock.z;return{u:dx*dock.c-dz*dock.s,v:dx*dock.s+dz*dock.c}};
const dockW=(u,v)=>({x:dock.x+u*dock.c+v*dock.s,z:dock.z-u*dock.s+v*dock.c});
const onDock=(x,z)=>{const d=dockUV(x,z);return!!d&&d.u>-.1&&d.u<DOCK_L+.1&&Math.abs(d.v)<1.55};
const onRamp=(x,z)=>{const d=dockUV(x,z);return!!d&&d.u>-1.4&&d.u<=-.1&&Math.abs(d.v)<1.25};
/* ---------- the grid world (hamilton 2026-12-06: "more or less completely editable") ----------
   GN x GN cells of 1 m, cell (i,j) covers x in [i-GO, i-GO+1), z in [j-GO, j-GO+1).
   G.t = ground: 0 sea, 1 sand, 2 grass, 3 path. G.lv = level: -1 sea floor, 0 beach, 1 lawn (more later).
   Corner heights are the average of the cells around them, so slopes come for free and every slope cell is a real cell. */
const G_SEA=0,G_SAND=1,G_GRASS=2,G_PATH=3,G_COBBLE=4,LV_Y=lv=>lv>=1?.25*lv:lv<0?-1.1:0;
const G={t:new Uint8Array(GN*GN),lv:new Int8Array(GN*GN),base:new Uint8Array(GN*GN),gs:new Float32Array(GN*GN),ss:new Float32Array(GN*GN),y:new Float32Array(GN*GN),hv:new Float32Array((GN+1)*(GN+1)),splat:null,tex:null};
const gIdx=(i,j)=>i<0||j<0||i>=GN||j>=GN?-1:j*GN+i,gCell=(x,z)=>gIdx(Math.floor(x)+GO,Math.floor(z)+GO);
function gType(x,z){const k=gCell(x,z);return k<0?G_SEA:G.t[k]}
function makeGrid(){for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){const x=i-GO+.5,z=j-GO+.5,d=Math.hypot(x,z),f=shapeF(Math.atan2(z,x)),k=j*GN+i;
  const t=d<28*f?G_GRASS:d<37*f?G_SAND:G_SEA;G.t[k]=G.base[k]=t;G.lv[k]=t===G_GRASS?1:t===G_SAND?0:-1;
  /* untouched cells keep a soft edge value from the island's shape, so the coast and the lawn edge stay smooth curves instead of 1 m stairs */
  G.gs[k]=clamp(.5+(28*f-d)/1.4,0,1);(G.gs0=G.gs0||new Float32Array(GN*GN))[k]=G.gs[k];G.ss[k]=clamp(.5+(d-37*f)/1.6,0,1);G.y[k]=.25*G.gs[k]-1.1*G.ss[k]}G.ss0=G.ss.slice();G.y0=G.y.slice();G.lv0=G.lv.slice();G.wKey='';gHeights()}
/* an edited cell is hard-edged: its own type and level, no soft blend */
function gSet(k,t,lv){G.t[k]=t;if(lv!=null)G.lv[k]=lv;G.gs[k]=t===G_GRASS?1:0;G.ss[k]=t===G_SEA?1:0;G.y[k]=LV_Y(G.lv[k])}
const GS=2,FN=GN*GS,FW=FN+1;G.hf=new Float32Array(FW*FW);G.pd=new Uint8Array(GN*GN);
const isPondK=k=>G.t[k]===G_SEA&&G.base[k]!==G_SEA;
/* soft value noise, so pond shores wander instead of following the 1 m grid */
const vh=(i,j)=>{const n=Math.sin(i*127.1+j*311.7)*43758.5453;return n-Math.floor(n)};
function vnoise(x,z){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return lerp(lerp(vh(i,j),vh(i+1,j),a),lerp(vh(i,j+1),vh(i+1,j+1),a),b)}
/* pond field: a soft blob around every water cell, summed, so ponds come out as rounded shapes, not 1 m squares */
function pondF(x,z){const ci=Math.floor(x+GO),cj=Math.floor(z+GO);let F=0,near=false;for(let b=cj-2;b<=cj+2;b++)for(let a=ci-2;a<=ci+2;a++){const k=gIdx(a,b);const sea=k<0||G.t[k]===G_SEA;if(!sea)continue;if(k>=0&&G.pd[k])near=true;const dx=x-(a-GO+.5),dz=z-(b-GO+.5);F+=Math.exp(-(dx*dx+dz*dz)/.62)}return near?F:0}/* next to a pond the real sea counts too, so water painted on the beach joins the sea with no ridge left at the old coastline */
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
function gReshape(){const geo=G.mesh&&G.mesh.geometry;gHeights();if(!geo)return;const ps=geo.attributes.position;for(let n=0;n<ps.count;n++){const i=Math.round((ps.getX(n)+GO)*GS),j=Math.round((ps.getZ(n)+GO)*GS);ps.setY(n,G.hf[j*FW+i])}ps.needsUpdate=true;geo.computeVertexNormals()}
const isPond=(x,z)=>landY(x,z)<-.55&&pondF(x,z)>.02;
function landY(x,z){const fx=clamp((x+GO)*GS,0,FN-.001),fz=clamp((z+GO)*GS,0,FN-.001),i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,h=G.hf;
 return lerp(lerp(h[j*FW+i],h[j*FW+i+1],u),lerp(h[(j+1)*FW+i],h[(j+1)*FW+i+1],u),v)}
/* the splat: one texel per cell, r = grass, g = path. Read with soft blending in the ground shader, so edges come out round, never blocky */
function gPaint(){if(!G.splat)G.splat=new Uint8Array(GN*GN*4);const d=G.splat;for(let k=0;k<GN*GN;k++){const t=G.t[k];d[k*4]=Math.round(G.gs[k]*255);d[k*4+1]=t===G_PATH?255:0;d[k*4+2]=isPondK(k)?0:Math.round(G.ss[k]*255);d[k*4+3]=t===G_COBBLE?255:0}/* a path keeps the ground under it (grass or sand), so lifting it gives that back */
 if(G.tex)G.tex.needsUpdate=true}
const WXCS=Array.from({length:8},()=>new THREE.Vector3(0,0,.001));let WXU=null;
function makeTerrain(){gPaint();if(!G.htex){G.htex=new THREE.DataTexture(new Uint8Array(FW*FW*4),FW,FW,THREE.RGBAFormat);G.htex.magFilter=G.htex.minFilter=THREE.LinearFilter;WU.uH.value=G.htex;WU.uOn.value=1}gHeights();G.tex=new THREE.DataTexture(G.splat,GN,GN,THREE.RGBAFormat);G.tex.magFilter=G.tex.minFilter=THREE.LinearFilter;G.tex.needsUpdate=true;
 G.ptex=new THREE.DataTexture(G.pd,GN,GN,THREE.LuminanceFormat);G.ptex.magFilter=G.ptex.minFilter=THREE.LinearFilter;G.ptex.needsUpdate=true;
 const geo=new THREE.PlaneGeometry(GN,GN,FN,FN);geo.rotateX(-Math.PI/2);const ps=geo.attributes.position,uv=geo.attributes.uv;
 for(let n=0;n<ps.count;n++){const i=Math.round((ps.getX(n)+GO)*GS),j=Math.round((ps.getZ(n)+GO)*GS);ps.setY(n,G.hf[j*FW+i]);uv.setXY(n,i/FN,j/FN)}geo.computeVertexNormals();
 FELT=FELT||feltCanvas();const ft=new THREE.CanvasTexture(FELT);ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(26,26);ft.anisotropy=8;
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
function groundY(x,z){if(x>ROOM.x-100)return ROOM.y;if(onDock(x,z))return .42;{const by=bridgeY(x,z);if(by!=null)return Math.max(by,landY(x,z))}if(onRamp(x,z)){const u=(dockUV(x,z).u+1.4)/1.3;return lerp(landY(x,z),.42,clamp(u,0,1))}return landY(x,z)}
/* where you arrive: the dock, or the town hall when there's no dock, else the middle of the island */
function spawnPt(){if(dock){const p=dockW(2,0);return{x:p.x,z:p.z,y:.42,yaw:Math.atan2(-dock.c,dock.s)}}if(game.civic&&game.civic.th){const x=game.civic.th.x,z=game.civic.th.z+3.6;return{x,z,y:groundY(x,z),yaw:0}}return{x:0,z:0,y:groundY(0,0),yaw:0}}
function toSpawn(){const s=spawnPt();game.me.pos.set(s.x,s.y,s.z);game.me.yaw=s.yaw;game.me.by=undefined}
/* does a W x D box centred at x,z (half sizes) touch the dock or its ramp? */
function nearDock(x,z,hw,hd,d0=dock){if(!d0)return false;const c=Math.cos(d0.rot||0),s=Math.sin(d0.rot||0);for(let u=-1.6;u<=DOCK_L;u+=.5)for(const v of[-1.55,0,1.55]){const px=d0.x+u*c+v*s,pz=d0.z-u*s+v*c;if(Math.abs(px-x)<hw&&Math.abs(pz-z)<hd)return true}return false}
function dockMesh(ghost){const dk=new THREE.Group(),M=c=>{const m=tm(c);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};
 const deck=mesh(new THREE.BoxGeometry(DOCK_L,.22,3),M('#c98d5a'));deck.position.set(DOCK_L/2,.3,0);dk.add(deck);
 for(let x=1;x<DOCK_L;x+=1.1){const pl=mesh(new THREE.BoxGeometry(.06,.24,3.02),M('#a8703f'),false);pl.position.set(x,.31,0);dk.add(pl)}
 for(let x=3;x<=DOCK_L;x+=3.2)for(const s of[-1,1]){const po=mesh(new THREE.CylinderGeometry(.16,.16,1.6,8),M('#8b5a3c'));po.position.set(x,-.1,s*1.55);dk.add(po)}
 {const rp=mesh(new THREE.BoxGeometry(1.42,.12,2.5),M('#c98d5a'));rp.position.set(-.7,.2,0);rp.rotation.z=Math.atan2(.42,1.3);dk.add(rp)}/* a short ramp up from the beach */
 return dk}
function buildDock(raw){if(dockG){islandG.remove(dockG);dockG=null}mapV++;if(!dock)return;dockG=dockMesh(false);dockG.position.set(dock.x,0,dock.z);dockG.rotation.y=dock.rot;islandG.add(dockG);if(!raw)feltify(dockG)}
const walkable=(x,z)=>Math.hypot(x,z)<36*shapeF(Math.atan2(z,x))||onDock(x,z);
function polar(r,a){return[Math.cos(a)*r*shapeF(a),Math.sin(a)*r*shapeF(a)]}
const near=(x,z,list,d)=>list.some(o=>Math.hypot(o.x-x,o.z-z)<d+(o.r||0));

/* merge a group's meshes into one mesh with vertex colours (efficiency pass): same look, far fewer draw calls */
const TREE_M=new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true}),LEAF_M=new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true,flatShading:true});
function mergeInto(root,keep,mat){root.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),M=new THREE.Matrix4(),NM=new THREE.Matrix3(),pos=[],nor=[],uv=[],col=[],kill=[];
 root.traverse(o=>{if(!o.isMesh||o===keep)return;let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();M.multiplyMatrices(inv,o.matrixWorld);g.applyMatrix4(M);
  const c=o.material.color,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));u?uv.push(u.getX(i),u.getY(i)):uv.push(0,0);col.push(c.r,c.g,c.b)}g.dispose();kill.push(o)});
 for(const o of kill)o.parent.remove(o);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 const m=mesh(g,mat);root.add(m);return m}
function slimTree(t){const L=t.leaves;/* leaves stay their own group so they can still shake */
 t.g.remove(L);mergeInto(t.g,null,TREE_M);t.g.add(L);mergeInto(L,null,LEAF_M);return t}
function tree(x,z,r){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);const s=.85+r()*.4;g.scale.setScalar(s);g.rotation.y=r()*6.28;
 const tr=mesh(new THREE.CylinderGeometry(.18,.26,1.5,8),tm('#9a6236'));tr.position.y=.75;g.add(tr);
 const greens=['#45c25a','#5cd66a','#3fb37a'];const leaves=new THREE.Group();g.add(leaves);
 for(let i=0;i<3;i++){const b=mesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshToonMaterial({color:pick(r,greens),flatShading:true}));b.position.set((i-1)*.45,1.9+(i%2)*.45,(r()-.5)*.4);b.scale.setScalar(.85+r()*.3);leaves.add(b)}
 islandG.add(g);return slimTree({x,z,r:.55*s,g,leaves,shake:0,rest:0})}
function palm(x,z,r){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);g.rotation.y=r()*6.28;const lean=.12+r()*.1;
 let px=0,py=0;for(let i=0;i<6;i++){const seg=mesh(new THREE.CylinderGeometry(.16,.2,.6,8),tm(i%2?'#c89058':'#b07a48'));seg.position.set(px,py+.3,0);seg.rotation.z=-lean*i*.5;g.add(seg);px+=Math.sin(lean*i*.5)*.6;py+=.57}
 const leaves=new THREE.Group();leaves.position.set(px,py,0);g.add(leaves);
 for(let i=0;i<7;i++){const piv=new THREE.Group();piv.rotation.set(0,i/7*6.28,-.45);const l=mesh(new THREE.BoxGeometry(2,.06,.5),tm(i%2?'#3fbf5a':'#5cd66a'));l.position.x=1;piv.add(l);leaves.add(piv)}
 islandG.add(g);return slimTree({x,z,r:.4,g,leaves,shake:0,rest:0,palm:true})}

/* ---------- felted wool world (island only; characters stay plain) ---------- */
let FELT=null;const FM={};
// tm() materials are shared with characters, so felt goes on clones (one per colour and texture scale)
function feltMat(m,rad){if(!m||!m.isMeshToonMaterial||m.map)return m;FELT=FELT||feltCanvas();const rep=Math.round(Math.max(1,Math.min(90,rad*1.4))),k=m.uuid+'|'+rep;if(FM[k])return FM[k];
 const n=m.clone(),t=new THREE.CanvasTexture(FELT);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;n.map=t;n.bumpMap=t;n.bumpScale=.03;n.color.offsetHSL(0,-.06,-.02);return FM[k]=n}
function feltify(root){root.updateMatrixWorld(true);const sc=new THREE.Vector3();root.traverse(o=>{if(!o.isMesh||o.userData.noFelt)return;o.geometry.computeBoundingSphere();o.getWorldScale(sc);
 const rad=o.geometry.boundingSphere.radius*Math.max(sc.x,sc.y,sc.z);o.material=Array.isArray(o.material)?o.material.map((m,i)=>o.userData.keep===i?m:feltMat(m,rad)):feltMat(o.material,rad)})}

// Each island's layout comes from its seed: same island code = same trees for everyone.
function buildIsland(seed){
 clearGroup(islandG);colliders=[];trees=[];drops=[];mark=null;for(const id in houses)houses[id].lab.remove();houses={};for(const id in npcHouses)npcHouses[id].lab.remove();npcHouses={};hall=null;if(townhall)townhall.lab.remove();townhall=null;pathMesh=null;pathSet=new Set();gOv=new Map();objList=[];objKey='';bridges=[];fenceMap=new Map();fenceG=null;fenceCols=[];treeEd={rm:[],add:[]};game.civic={th:null,thReady:false};
 const r=mulberry(seed);S={a:r()*6.28,b:r()*6.28,c:r()*6.28};
 /* the old white foam disc is gone: it sat over the whole island and washed out ponds. The sea shader draws foam from the real depth now */
 makeGrid();islandG.add(makeTerrain());/* the ground is a 1 m grid now (grass, sand, path, sea), drawn as one painted mesh */
 // dock (east)
 const e=36*shapeF(0);DOCK0={x:e-6,z:0,rot:0};setDockPose(DOCK0);dockG=null;buildDock(true);/* the starting dock, east; civic.dock moves or lifts it */
 // trees on the grass, at random
 const keepClear=[{x:e-8,z:0,r:3}];const nT=16+Math.floor(r()*10);
 let tries=0;while(trees.length<nT&&tries++<800){const a=r()*6.28,d=Math.sqrt(r())*25.5;const[x,z]=polar(d,a);
  if(near(x,z,keepClear,2)||near(x,z,trees,2.6))continue;const t=tree(cellC(x),cellC(z),r);trees.push(t);colliders.push(t)}
 // palms on the sand, at random
 const nP=9+Math.floor(r()*8);let np=0;tries=0;while(np<nP&&tries++<400){const a=r()*6.28;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.22)continue;
  const[x,z]=polar(30.5+r()*4,a);if(near(x,z,colliders,1.8))continue;const t=palm(cellC(x),cellC(z),r);trees.push(t);colliders.push(t);np++}
 buildMailbox(e-6+1.7,-2.75);
 const wa=Math.PI*.62;[wake.x,wake.y]=polar(32.5,wa);
 feltify(islandG);
}

/* ---------- party / multiplayer stub ---------- */
game.island=null;game.party=[];game.bots=[];game.me=null;game.T=0;
const crown='<svg width="18" height="18" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.6" fill="#9fe3d6" stroke="#3a2342" stroke-width="2"/><path d="M5.9 14V6.4l4.1 5.2 4.1-5.2V14" fill="none" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';/* the mayor's mark: a circle with an M (hamilton 2026-12-07) */
game.hostId=null;const star='<svg width="15" height="15" viewBox="0 0 16 16"><path d="M8 1.5l2 4.2 4.6.6-3.4 3.2.9 4.6L8 11.8 3.9 14l.9-4.6L1.4 6.3 6 5.7z" fill="#ffd9a0" stroke="#3a2342" stroke-width="1.5" stroke-linejoin="round"/></svg>';
function hostOf(){return(game.hostId&&game.party.find(p=>p.id===game.hostId))||game.party[0]}
/* coins (hamilton 2026-12-07): the island currency, shown where the HP numbers were. Nothing earns or spends them yet */
const COIN_SVG='<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.4" fill="#ffcf4a" stroke="#3a2342" stroke-width="2"/><circle cx="10" cy="10" r="5.4" fill="none" stroke="#e0a325" stroke-width="1.4"/><path d="M12 7.6a3 3 0 1 0 0 4.8" fill="none" stroke="#a8701a" stroke-width="1.8" stroke-linecap="round"/></svg>';
const HP_BASE=100;/* health: everyone starts at 100/100 (no combat yet, so it stays full) */
function renderHUD(){const seen=new Set([...document.querySelectorAll('#hud .pb')].map(e=>e.dataset.id));
 $('#hud').innerHTML=[...game.party].sort((a,b)=>(b.you?1:0)-(a.you?1:0)).map(p=>{const a=p.you?game.P.app:p.app,lv=p.you?game.P.level:p.level,xp=p.you?game.P.xp/need(game.P.level)*100:p.xp,hpMax=p.you?(game.P.hpMax||HP_BASE):(p.hpMax||HP_BASE),hp=Math.max(0,Math.min(hpMax,p.you?(game.P.hp??hpMax):(p.hp??hpMax)));
  if(!p.you)return`<div class="pb mini ${seen.has(p.id)?'seen':''}" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.name)}: open passport"><div class="av pic"><img alt="" src="${headPic(a)}"></div><div class="pn">${roleOf(p.id)==='mayor'?crown:roleOf(p.id)==='co_mayor'?star:''}<span>${esc(p.name)}</span></div></div>`;
  return`<div class="mecol"><div class="pb ${p.you?'me':''} ${seen.has(p.id)?'seen':''}" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.you?(game.P.username||'You'):p.name)}: open passport"><div class="av pic"><img alt="" src="${headPic(a)}"></div>${p.you&&game.P.wNew&&game.P.wNew.length?'<i class="nb"></i>':''}<div class="pi"><div class="pn">${roleOf(p.id)==='mayor'?crown:roleOf(p.id)==='co_mayor'?star:''}<span class="nm">${esc(p.you?(game.P.username||'You'):p.name)}</span><span class="lv">Lv ${lv}</span></div><div class="bar hp"><b style="width:${(hp/hpMax*100).toFixed(1)}%"></b><i>${hp}/${hpMax}</i></div><div class="bar"><b style="width:${xp.toFixed(1)}%"></b></div></div></div><div class="money" aria-label="${(game.P.coins||0)} coins">${COIN_SVG}<span>${(game.P.coins||0).toLocaleString()}</span></div></div>`}).join('');
 const fc=$('#fCount');if(fc)fc.textContent=game.party.length+' of 4';renderPassDot()}
function addBot(name,app,host){if(game.party.length>=4){toast('This island is full (4 of 4)');return}
 const r=Math.random;const b={id:uid(),name:name||pick(r,FRIENDS.filter(n=>!game.party.some(p=>p.name===n))),home:islandName(r),app:app||randomApp(),level:1+Math.floor(r()*12),xp:r()*90,joined:Date.now()};
 b.c=buildChar(b.app,b.name);{const sp=dock?{...dockW(DOCK_L-1,0),y:.42}:spawnPt();b.pos=new THREE.Vector3(sp.x,sp.y,sp.z)}b.c.g.position.copy(b.pos);scene.add(b.c.g);b.tgt=null;b.wait=1;
 game.bots.push(b);game.party.push(b);DB.session(game.island.code,'join',b.name);if(!host)toast(b.name+' hopped off the boat!');renderHUD()}
function removeBot(id){const i=game.party.findIndex(p=>p.id===id);if(i<0)return;const was=hostOf();const b=game.party[i];game.party.splice(i,1);
 const bi=game.bots.indexOf(b);if(bi>=0){scene.remove(b.c.g);game.bots.splice(bi,1)}DB.session(game.island.code,'leave',b.name);toast(b.name+' sailed home');
 const nh=hostOf();if(was!==nh&&nh){DB.session(game.island.code,'host_key',nh.you?game.P.username:nh.name)}renderHUD()}
function botGrab(b,d){if(!drops.includes(d))return;b.c.act=null;startAct(b.c,'whack',()=>{});removeDrop(d.id);if(d.k!=='map')setHeld(b.c,d.k);toast(b.name+' picked up '+(d.mine?'your ':'the ')+INAME[d.k].toLowerCase())}
function updateBots(dt){for(const b of game.bots){let moving=false;
 if(hall&&hall.phase==='meet'&&hallBot(b,dt))continue;/* everyone at the meeting sits, on every screen */
 if(b.net){const age=Math.min(.35,(performance.now()-b.t0)/1000),px=b.tx+b.vx*age,pz=b.tz+b.vz*age;// predict ahead from last velocity
  const dx=px-b.pos.x,dz=pz-b.pos.z,d=Math.hypot(dx,dz);if(d>6){b.pos.x=px;b.pos.z=pz}else{const k=Math.min(1,dt*14);b.pos.x+=dx*k;b.pos.z+=dz*k}
  moving=(b.vx||b.vz)&&d>.01||d>.08;let dy=b.tyaw-b.c.g.rotation.y;dy=Math.atan2(Math.sin(dy),Math.cos(dy));b.c.g.rotation.y+=dy*Math.min(1,dt*12);
  if(b.jy>0||b.vy>0){b.vy-=26*dt;b.jy=Math.max(0,b.jy+b.vy*dt);if(b.jy===0){b.vy=0;b.c.air=-1}}
  if(moving&&b.c.emote&&b.c.emote.k!=='wave')b.c.emote=null;
  b.c.swim=isSwim(b.pos.x,b.pos.z)&&!(b.jy>0);b.c.swimMove=moving;b.pos.y=baseY(b,dt)+(b.jy||0);b.c.g.position.copy(b.pos);animChar(b.c,dt,moving&&!(b.jy>0));continue}
 if(!b.tgt&&drops.length&&performance.now()>(b.lookT||0)){b.lookT=performance.now()+2000+Math.random()*3000;const d=drops.find(q=>performance.now()-q.born>5000&&!game.bots.some(o=>o.tgt&&o.tgt.drop===q));if(d)b.tgt={x:d.x,z:d.z,drop:d}}
 if(!b.tgt){b.wait-=dt;if(b.wait<=0){let x,z,k=0;do{const a=Math.random()*6.28,d=Math.random()*30;[x,z]=polar(d,a);k++}while((near(x,z,colliders,.8)||!walkable(x,z))&&k<20);b.tgt={x,z}}}
 else{const dx=b.tgt.x-b.pos.x,dz=b.tgt.z-b.pos.z,d=Math.hypot(dx,dz);if(d<.4){if(b.tgt.drop)botGrab(b,b.tgt.drop);b.tgt=null;b.wait=1+Math.random()*3}else{const sp=3.2*dt;let nx=b.pos.x+dx/d*sp,nz=b.pos.z+dz/d*sp;[nx,nz]=resolve(nx,nz,.45);
  if(Math.hypot(nx-b.pos.x,nz-b.pos.z)<sp*.3){b.stuck=(b.stuck||0)+dt;if(b.stuck>1){b.tgt=null;b.stuck=0}}b.pos.x=nx;b.pos.z=nz;moving=true;b.c.g.rotation.y=Math.atan2(dx,dz)}}
 b.pos.y=groundY(b.pos.x,b.pos.z);b.c.g.position.copy(b.pos);animChar(b.c,dt,moving,.8)}}

/* ---------- input ---------- */
const keys={};game.touchMode=false;if(matchMedia('(pointer:coarse)').matches)document.documentElement.classList.add('touch');
const sticks={L:null};
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')return;keys[e.code]=true;if(game.mode!=='play'||game.paused)return;
 if(e.code==='Escape'&&placing){equip(null);return}
 if(e.code==='KeyR'&&canRot()){rotateBuild();return}
 if(e.code==='KeyI'){toggleBag();return}if(e.code==='KeyT'){toggleEmotes();return}if(e.code==='KeyQ'){equip(null);return}
 if(/^Digit[1-6]$/.test(e.code)){const k=game.P.inv[+e.code.slice(5)-1];if(k)equip(k);return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump()}if(e.code==='KeyE'||e.code==='Enter'){e.preventDefault();doAction()}if(e.code==='Escape')openMine()});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
// Screen -> game coordinates (the game turns itself sideways on a portrait screen)
const gp=e=>ROT?{x:e.clientY,y:VW-e.clientX}:{x:e.clientX,y:e.clientY};
// taps: a tap or click is the action (never a jump)
function tap(){doAction()}/* a tap or click is always the action, right away; jumping is only Space or the jump button */
cv.addEventListener('pointerdown',e=>{if(game.mode!=='play')return;
 if(missionOn()){if(e.pointerType!=='mouse'){game.touchMode=true;document.documentElement.classList.add('touch')}if(e.pointerType!=='mouse'||e.button===0)talkThomas();return}/* tutorial talk: any tap turns the page */
 if(hp&&!game.paused&&!(e.pointerType!=='mouse'&&gp(e).x<gW()*PLACE_WALK&&!sticks.L)){try{cv.setPointerCapture(e.pointerId)}catch(x){}hpDown(e);return}/* placing: only a narrow strip on the far left walks you *//* placing a house: the screen moves the plot */
 if(pmOn()&&pmDown(e))return;/* path maker: taps lay or lift tiles */
 if(e.pointerType==='mouse'){if(e.button===0&&!mapTapAt(gp(e)))tap();return}
 game.touchMode=true;document.documentElement.classList.add('touch');try{cv.setPointerCapture(e.pointerId)}catch(x){}const g=gp(e);
 if(g.x<gW()*.5&&!sticks.L){sticks.L={id:e.pointerId,x0:g.x,y0:g.y,dx:0,dy:0,t0:performance.now()};const el=$('#stickL');el.style.left=g.x+'px';el.style.top=g.y+'px';el.classList.remove('hide');el.firstChild.style.transform='';return}
 /* phones: the right side acts the instant your finger lands, even mid-run */if(!mapTapAt(g))tap(true)});
const tapStart={};
cv.addEventListener('pointermove',e=>{const st=sticks.L;if(!st||st.id!==e.pointerId)return;const g=gp(e);let dx=g.x-st.x0,dy=g.y-st.y0;const d=Math.hypot(dx,dy);if(d>50){dx*=50/d;dy*=50/d}st.dx=dx;st.dy=dy;$('#stickL').firstChild.style.transform=`translate(${dx}px,${dy}px)`});
function endPtr(e){if(hp&&hp.drag){hpUp(e);return}if(pm.drag&&pm.drag.id===e.pointerId){pmUp(e);return}const st=sticks.L;if(st&&st.id===e.pointerId){sticks.L=null;$('#stickL').classList.add('hide');if(mapOpen&&e.type!=='pointercancel'&&Math.hypot(st.dx,st.dy)<10&&performance.now()-st.t0<350)mapTapAt({x:st.x0,y:st.y0});return}
 const t=tapStart[e.pointerId];delete tapStart[e.pointerId];if(!t||e.type==='pointercancel')return;const g=gp(e);if(Math.hypot(g.x-t.x,g.y-t.y)<24&&performance.now()-t.t<450&&!mapTapAt(g))tap(true)}
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);

/* ---------- player ---------- */
/* the world is a grid of 1 m cells: trees take a cell, a house takes 4 by 4 */
const cellC=v=>Math.floor(v)+.5,HOUSE_CELLS=4;
function makeMe(){if(game.me)scene.remove(game.me.c.g);const c=buildChar(game.P.app,game.P.username||' ');setHeld(c,game.P.eq);scene.add(c.g);game.me={c,pos:game.me?game.me.pos:new THREE.Vector3(),yaw:game.me?game.me.yaw:0,jy:0,vy:0,land:0};c.g.position.copy(game.me.pos);c.g.rotation.y=game.me.yaw;if(!game.P.username&&c.tag)c.tag.visible=false}
// how far out you can go: the usual swim limit, stretched around the dock so you can walk to its end and hop off into the water
function swimLimit(x,z){const R=SWIM_MAX*shapeF(Math.atan2(z,x)),d=dockUV(x,z);if(d&&d.u>0&&Math.abs(d.v)<5){const f=dockW(DOCK_L+2.2,d.v);return Math.max(R,Math.hypot(f.x,f.z))}return R}
function edge(x,z){if(x>ROOM.x-100)return[x,z];if(onDock(x,z)||bridgeY(x,z)!=null)return[x,z];const d=Math.hypot(x,z),R=swimLimit(x,z);if(d<=R)return[x,z];return[x*R/d,z*R/d]}
// Swimming: past the sand you can swim a short way out (about 5 m) before the soft edge holds you back
const SWIM_AT=37.3,SWIM_MAX=42.5;
const isSwim=(x,z)=>x<ROOM.x-100&&!onDock(x,z)&&bridgeY(x,z)==null&&(Math.hypot(x,z)>SWIM_AT*shapeF(Math.atan2(z,x))||isPond(x,z));
function baseY(o,dt){const sw=o.c.swim,ty=sw?-.45-.85*o.c.h+.1+Math.sin(game.T*3+o.c.h*9)*.04:groundY(o.pos.x,o.pos.z);o.by=o.by===undefined?ty:lerp(o.by,ty,Math.min(1,dt*(sw?6:ty>o.by?16:12)));return o.by}
// First jump is a kick; jump again in the air for a double jump that flips
function jump(){if(!game.me||game.mode!=='play'||game.me.c.swim||game.P.eq==='camera'||hall||missionOn())return;if(game.me.sit){standUp();return}if(mapOpen){closeMap();return}
 if(game.me.jy>0){if(game.me.dbl)return;game.me.dbl=true;game.me.vy=8.2;game.me.c.air=0;game.me.c.jst='flip';NET.fx(1,1);return}
 game.me.vy=8.5;game.me.jy=.001;game.me.dbl=false;game.me.c.air=0;game.me.c.jst='kick';stopEmote();NET.fx(1,0)}
function resolve(x,z,r){for(const c of colliders){const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz),m=r+c.r;if(d<m&&d>1e-4){x=c.x+dx/d*m;z=c.z+dz/d*m}}return[x,z]}
function updateMe(dt){if(hall&&hall.phase==='meet'){hallMe(dt);return}let mx=0,mz=0;
 if(game.me.sit){/* seated (hamilton): the walk keys / stick swing the over-the-shoulder camera; only the action button or jump stands you up */
  {let ax=0,az=0;if(keys.KeyA||keys.ArrowLeft)ax-=1;if(keys.KeyD||keys.ArrowRight)ax+=1;if(keys.KeyW||keys.ArrowUp)az-=1;if(keys.KeyS||keys.ArrowDown)az+=1;if(sticks.L){ax+=sticks.L.dx/50;az+=sticks.L.dy/50}
   const sc=game.me.sc||(game.me.sc={a:0,p:0}),k=game.touchMode?1.3:1.7;sc.a=clamp(sc.a-ax*dt*k,-2.5,2.5);sc.p=clamp(sc.p-az*dt*k*.6,-.35,.5)}
  if(!game.me.sit.room.parent)standUp();else{const p=game.me.sit;game.me.pos.set(p.x,groundY(p.x,p.z),p.z);game.me.yaw=p.yaw;if(!game.me.c.emote||game.me.c.emote.k!=='sit')game.me.c.emote={k:'sit',t:0,seat:p.y,lie:!!p.lie};game.me.c.swim=false;game.me.c.g.position.copy(game.me.pos);game.me.c.g.rotation.y=game.me.yaw;animChar(game.me.c,dt,false,0);updateTarget();return}}
 if(keys.KeyW||keys.ArrowUp)mz-=1;if(keys.KeyS||keys.ArrowDown)mz+=1;if(keys.KeyA||keys.ArrowLeft)mx-=1;if(keys.KeyD||keys.ArrowRight)mx+=1;
 if(sticks.L){mx+=sticks.L.dx/50;mz+=sticks.L.dy/50}
 if(missionWas){mx=mz=0}/* a tutorial talk holds you in place until it's read */
 let len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len;len=1}
 const sp=6*(keys.ShiftLeft?1.5:1)*(game.me.c.swim?.55:1);{/* ease into and out of a run instead of starting at full speed */const ka=1-Math.exp(-dt*(len>.15?11:14));game.me.wx=lerp(game.me.wx||0,mx*sp,ka);game.me.wz=lerp(game.me.wz||0,mz*sp,ka)}let sx=game.me.wx*dt,sz=game.me.wz*dt;
 if(game.P.eq==='camera'){if(game.me.c.camT>1.2){const k=game.touchMode?.4:1;/* gentler on phones */game.me.yaw-=mx*dt*1.5*k;camPitch=clamp(camPitch-mz*dt*k,-.55,.5)}sx=sz=0;len=0;game.me.wx=game.me.wz=0}// camera out: you stand still; the stick pans and tilts
 // soft shoreline: walking outward slows down over the last stretch of sand, so you glide along the edge instead of hitting a wall
 {const x=game.me.pos.x,z=game.me.pos.z,d=Math.hypot(x,z);if(!game.indoor&&d>1&&!onDock(x+sx,z+sz)&&bridgeY(x+sx,z+sz)==null&&bridgeY(x,z)==null){const Re=swimLimit(x,z),soft=2.2,ux=x/d,uz=z/d,out=sx*ux+sz*uz;
  if(out>0&&d>Re-soft){let k=clamp((Re-d)/soft,0,1);k=k*k*(3-2*k);sx-=ux*out*(1-k);sz-=uz*out*(1-k)}}}
 let nx=game.me.pos.x+sx,nz=game.me.pos.z+sz;[nx,nz]=resolve(nx,nz,.42);
 [nx,nz]=edge(nx,nz);if(game.indoor)[nx,nz]=roomClamp(nx,nz);
 if(mapOpen){// the stick / arrow keys look around the map instead of walking
  if(len>.15){mapLook.on=true;mapLook.x=clamp(mapLook.x+mx*dt*1.1,-1,1);mapLook.y=clamp(mapLook.y+mz*dt*1.1,-1,1)}nx=game.me.pos.x;nz=game.me.pos.z;len=0;mx=mz=0;game.me.wx=game.me.wz=0}
 game.me.pos.x=nx;game.me.pos.z=nz;const moving=len>.15||Math.hypot(game.me.wx,game.me.wz)>1;if(moving&&game.me.c.emote)stopEmote();if(moving&&game.thomas&&game.thomas.talk>0&&game.thomas.talk<TALK-.4){game.thomas.talk=0;game.thomas.pages=null;$('#bubble').classList.add('hide')}
 if(!game.me.c.act&&game.me.comboQ){game.me.comboQ=false;swingAxe()}
 // jump
 if(game.me.jy>0||game.me.vy>0){game.me.vy-=26*dt;game.me.jy=Math.max(0,game.me.jy+game.me.vy*dt);if(game.me.jy===0){game.me.vy=0;game.me.land=.18;game.me.c.air=-1;game.me.dbl=false}}
 const sw=isSwim(nx,nz)&&!(game.me.jy>0);if(sw&&!game.me.c.swim){stopEmote();closeMap();splash(nx,nz,8)}if(!sw&&game.me.c.swim)splash(nx,nz,5);game.me.c.swim=sw;game.me.c.swimMove=moving;
 if(sw&&moving){game.me.spl=(game.me.spl||0)-dt;if(game.me.spl<=0){game.me.spl=.35;splash(nx,nz,3)}}
 game.me.pos.y=baseY(game.me,dt)+game.me.jy;
 // face where you walk
 if(mapOpen&&!moving){let dy=Math.PI-game.me.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));game.me.yaw+=dy*Math.min(1,dt*8)}
 if(len>.15&&game.P.eq!=='camera'){const ty=Math.atan2(mx,mz);/* only steer while you're pushing: easing to a stop keeps your facing */let dy=ty-game.me.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));game.me.yaw+=dy*Math.min(1,dt*14)}
 game.me.c.g.position.copy(game.me.pos);game.me.c.g.rotation.y=game.me.yaw;animChar(game.me.c,dt,moving&&game.me.jy===0,len);
 if(game.me.land>0){game.me.land-=dt;const k=Math.sin(game.me.land/.18*Math.PI)*.05;game.me.c.g.scale.set(1+k,1-k,1+k)}else game.me.c.g.scale.set(1,1,1);
 /* XP only comes from combat (not in the game yet), so walking gives none */
 updateTarget()}
let target=null;
function updateTarget(){target=null;updatePathHL();const act=$('#act'),k=game.touchMode?'Tap: ':'E: ';
 if(placing){updatePlacing();act.textContent=placing.ok?k+'put sign here':'Can\'t put a sign here';act.classList.remove('hide');return}
 if(!game.indoor&&!(isPermit(game.P.eq)&&!hp)){/* doors win over a chat (hamilton): no talking to Thomas by accident on the doorstep */
  if(townhall&&Math.hypot(townhall.x-game.me.pos.x,townhall.z+2.7-game.me.pos.z)<2.8){target=townhall;act.textContent=k+'enter town hall';act.classList.remove('hide');return}
  const d=homeDoorNear();if(d){target={door:true,h:d};act.textContent=k+'enter home';act.classList.remove('hide');return}}
 if(game.thomas&&!(game.thomas.flee>0)&&Math.hypot(game.thomas.pos.x-game.me.pos.x,game.thomas.pos.z-game.me.pos.z)<2.4){target=game.thomas;act.textContent=k+'talk to Thomas';act.classList.remove('hide');return}
 if(isPermit(game.P.eq)&&!hp){const q=PERMIT[game.P.eq],c=pathCell(),st=permitAt(q,c);target={pathTile:true,nohit:true,c,has:!!st.has,why:st.why||''};act.textContent=st.has?k+(q.sh?'dig up':'remove'):st.why?st.why:k+(q.tr?'plant':'place');act.classList.toggle('hide',game.touchMode);return}/* phones tap the ground itself */
 if(townhall&&Math.hypot(townhall.x-game.me.pos.x,townhall.z+2.7-game.me.pos.z)<2.8){target=townhall;act.textContent=k+'enter town hall';act.classList.remove('hide');return}
 if(game.indoor&&game.RM===HALLR&&Math.hypot(game.me.pos.x-(HALLR.x-HALLR.W/2+1.1),game.me.pos.z-(HALLR.z+HALL_BOARD_Z))<1.9){target={board:true,nohit:true};act.textContent=k+'notice board';act.classList.remove('hide');return}
 if(game.indoor&&game.RM===HALLR&&Math.hypot(game.me.pos.x-(HALLR.x+HALL_DESK.x),game.me.pos.z-(HALLR.z+HALL_DESK.z+1.2))<1.9){target={desk:true,nohit:true};act.textContent=k+'permit desk';act.classList.remove('hide');return}
 if(game.me.sit){target={stand:true,nohit:true};act.textContent=k+(game.me.sit.lie?'get up':'stand up');act.classList.remove('hide');return}
 {const p=seatNear();if(p){target={seat:p,nohit:true};act.textContent=k+(p.lie?'lie down':'sit down');act.classList.remove('hide');return}}
 if(game.indoor){target=null;act.classList.add('hide');return}
 {const d=homeDoorNear();if(d){target={door:true,h:d};act.textContent=k+'enter home';act.classList.remove('hide');return}}
 if(mailbox&&!mailbox.off&&Math.hypot(mailbox.x-game.me.pos.x,mailbox.z-game.me.pos.z)<2.3){target=mailbox;act.textContent=k+'check mail';act.classList.remove('hide');return}
 let best=null,bd=2.6;for(const g of signs){const d=Math.hypot(g.x-game.me.pos.x,g.z-game.me.pos.z);if(d<bd){bd=d;best=g}}
 if(!best){bd=2.6;for(const t of trees){const d=Math.hypot(t.x-game.me.pos.x,t.z-game.me.pos.z);if(d<bd){bd=d;best=t}}}
 target=best;if(best){act.textContent=k+(best.sign?'edit or remove sign':game.P.eq==='axe'?'whack tree':'shake tree');act.classList.remove('hide')}
 else if(game.P.eq==='axe'){act.textContent=k+'swing stick';act.classList.remove('hide')}else act.classList.add('hide')}
$('#act').addEventListener('click',()=>doAction());
function shakeTree(t){t.shake=.6}
function doAction(){if(game.mode!=='play'||!game.me||game.paused)return;if(missionOn()){talkThomas();return}if(hall)return;if(hp){hpConfirm();return}if(mapOpen){closeMap();return}
 {const dp=nearDrop();if(dp&&!(game.P.eq==='camera'&&game.me.c.camT>2.1)){pickUp(dp);return}}/* camera held but not raised still picks things up */
 if(game.P.eq==='camera'){snap();return}
 if(target&&target.mail){openMailbox();return}
 if(target&&target.townhall){enterHome(townhall);return}
 if(target&&target.desk){openTown();return}
 if(target&&target.board){openBoard();return}
 if(target&&target.stand){standUp();return}
 if(target&&target.seat){sitAt(target.seat);return}
 if(target&&target.door){askEnter(target.h);return}
 if(target&&target.pathTile){permitAct(PERMIT[game.P.eq],target.c,target.has?'remove':'add');return}/* (Thomas has a .path of his own: his walking route) */
 if(target&&target.cat){talkThomas();return}
 if(placing){if(!placing.ok){toast('Can\'t put a sign there');return}signEdit={x:placing.x,z:placing.z,rot:placing.rot};openSignText('');return}
 if(target&&target.sign){signEdit={sign:target};$('#soText').textContent=target.text;openModal('mSignOpt');return}
 if(game.P.eq==='axe'){swingAxe();return}
 if(game.me.c.act)return;
 const t=target&&!target.sign&&!target.nohit?target:null;stopEmote();
 startAct(game.me.c,'whack',()=>{if(t)hitTree(t)});NET.fx(4)}
function hitTree(t){shakeTree(t);NET.fx(3,trees.indexOf(t));if(t.rest<=0){t.rest=20}}
// Axe: press again during a swing to chain a 3-hit combo (slash, spinning sweep, leap slam)
function swingAxe(){const a=game.me.c.act;if(a){if(a.k.startsWith('axe')&&a.t>a.dur*.45)game.me.comboQ=true;return}stopEmote();
 const chain=performance.now()-(game.me.c.lastEnd||0)<450&&game.me.lastAxe;const n=chain?game.me.lastAxe%3+1:1;game.me.lastAxe=n;
 const t=target&&!target.sign&&!target.cat&&!target.nohit?target:null;
 startAct(game.me.c,'axe'+n,()=>{if(t)hitTree(t);if(n===3)camShake=.35});NET.fx(5,n)}

/* ---------- signs (first placeable item: tests world saving) ---------- */
const signG=new THREE.Group();scene.add(signG);let signs=[],placing=null,signEdit=null;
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
function addSign(it,pop){const s={...it,sign:true};s.g=signMesh(s);signG.add(s.g);s.col={x:s.x,z:s.z,r:.38};colliders.push(s.col);signs.push(s);if(pop)puff(s.x,s.z,'#ffc93c',10);return s}
function dropSign(s){signG.remove(s.g);const i=colliders.indexOf(s.col);if(i>=0)colliders.splice(i,1);signs.splice(signs.indexOf(s),1);puff(s.x,s.z,'#ffffff',10)}
function retextSign(s,text){s.text=text;const f=s.g.userData.face;if(f.map)f.map.dispose();f.map=signTex(text);f.needsUpdate=true}
const SIGNS_ON=false;/* building is paused: placed signs stay saved but aren't shown */
function loadSigns(items){clearGroup(signG);signs=[];if(!SIGNS_ON)return;for(const it of items||[])if(it.k==='sign')addSign(it)}
function signItems(){return signs.map(s=>({id:s.id,k:'sign',x:s.x,z:s.z,rot:s.rot,text:s.text,by:s.by}))}
function persistSigns(){if(NET.on||!game.island)return;game.island.items=signItems();DB.putIsland(game.island)}// offline demo saves in this browser
function startPlacing(quiet){placing={x:0,z:0,rot:0,ok:false};hl.visible=true;$('#cancelPlace').textContent='Put sign away';$('#cancelPlace').classList.remove('hide');if(game.me)updatePlacing();if(!quiet)toast(game.touchMode?'Walk to a spot, then tap to put up a sign':'Walk to a spot, then press E to put up a sign')}
function cancelPlacing(){placing=null;hl.visible=false;$('#cancelPlace').classList.add('hide')}
function updatePlacing(){const fx=Math.sin(game.me.yaw),fz=Math.cos(game.me.yaw),x=Math.round(game.me.pos.x+fx*2.1),z=Math.round(game.me.pos.z+fz*2.1);
 const ok=walkable(x,z)&&!onDock(x,z)&&Math.hypot(x,z)<34*shapeF(Math.atan2(z,x))&&!colliders.some(c=>!c.sign&&Math.hypot(c.x-x,c.z-z)<(c.r||0)+.55)&&!signs.some(s=>s.x===x&&s.z===z);
 placing.x=x;placing.z=z;placing.ok=ok;placing.rot=0;// signs face the camera so they are always readable
 hl.position.set(x,groundY(x,z)+.04,z);hl.children.slice(0,4).forEach(b=>b.material.color.set(ok?0x111111:0xd63a2c));hl.userData.fill.material.color.set(ok?0x111111:0xd63a2c)}
$('#cancelPlace').onclick=()=>equip(null);
function openSignText(text){$('#sgTitle').textContent=signEdit&&signEdit.sign?'Edit your sign':'Write your sign';$('#sgText').value=text;$('#sgCount').textContent=text.length+' / 80';openModal('mSign');setTimeout(()=>$('#sgText').focus(),60)}
$('#sgText').addEventListener('input',e=>{const v=e.target.value.replace(/[\r\n]+/g,' ');if(v!==e.target.value)e.target.value=v;$('#sgCount').textContent=v.length+' / 80'});
$('#sgText').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#sgSave').click()}});
$('#sgSave').onclick=()=>{const text=$('#sgText').value.replace(/\s+/g,' ').trim().slice(0,80);if(!text){$('#sgText').focus();return}
 const se=signEdit;signEdit=null;closeModals();$('#sgText').blur();if(!se)return;
 if(se.sign){if(signs.includes(se.sign)){retextSign(se.sign,text);NET.send({t:'sign',op:'edit',id:se.sign.id,text});persistSigns();toast('Sign updated')}}
 else{const it={id:'s_'+Math.random().toString(36).slice(2,10),k:'sign',x:se.x,z:se.z,rot:se.rot,text,by:NET.pid||game.P.id};addSign(it,true);NET.send({t:'sign',op:'add',item:it});persistSigns();toast('Sign put up!')}};
$('#soEdit').onclick=()=>{const s=signEdit&&signEdit.sign;if(!s)return;openSignText(s.text)};
$('#soRemove').onclick=()=>{const s=signEdit&&signEdit.sign;signEdit=null;closeModals();if(!s||!signs.includes(s))return;dropSign(s);NET.send({t:'sign',op:'remove',id:s.id});persistSigns();toast('Sign taken down')};
function gainXP(n){game.P.xp+=n;NET.stats();let up=false;while(game.P.xp>=need(game.P.level)){game.P.xp-=need(game.P.level);game.P.level++;up=true}
 if(up){toast('Level up! You are now level '+game.P.level);puff(game.me.pos.x,game.me.pos.z,'#ffc93c',20);save('level up',true);renderHUD()}
 else{const b=$('#hud .me .bar b');if(b)b.style.width=(game.P.xp/need(game.P.level)*100).toFixed(1)+'%'}}

/* ---------- inventory ---------- */
const ICON={sign:'<svg viewBox="0 0 32 32"><rect x="14" y="14" width="4" height="16" rx="1" fill="#8b5a3c" stroke="#3a2342" stroke-width="2"/><rect x="4" y="5" width="24" height="13" rx="2" fill="#e9c48a" stroke="#3a2342" stroke-width="2.5"/><path d="M8 10h16M8 14h11" stroke="#3a2342" stroke-width="2" stroke-linecap="round"/></svg>',
 axe:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-linejoin="round" stroke-linecap="round"><path d="M7 27 15 17l3-6 7-7" fill="none" stroke-width="5.2"/><path d="M7 27 15 17l3-6 7-7" fill="none" stroke="#a8743f" stroke-width="2.6"/><path d="M15 17l-4-5" fill="none" stroke-width="4"/><path d="M15 17l-4-5" fill="none" stroke="#a8743f" stroke-width="1.6"/><path d="M11 12c-3-1-5 0-6 2 3 1 5 0 6-2z" fill="#7bd389" stroke-width="1.8"/></svg>',
 map:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M4 8l7-3 10 3 7-3v19l-7 3-10-3-7 3z" fill="#bfe9a8"/><path d="M11 5v19M21 8v19" fill="none"/><path d="M14 13l4 4M18 13l-4 4" stroke="#e8505b" fill="none"/></svg>',
 cobble:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><rect x="5" y="5" width="22" height="22" rx="4" fill="#8f877a"/><rect x="8" y="8" width="7" height="6" rx="2.5" fill="#d2cabd" stroke-width="1.6"/><rect x="17" y="8" width="7" height="6" rx="2.5" fill="#c4bcae" stroke-width="1.6"/><rect x="12" y="17" width="8" height="7" rx="2.5" fill="#d2cabd" stroke-width="1.6"/></svg>',
 grass:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><rect x="5" y="5" width="22" height="22" rx="4" fill="#6fd35b"/><path d="M10 21l1-5 2 5M17 20l1-6 2 6M21 14l1-4 1 4" fill="none" stroke="#2f8a3a" stroke-width="1.8" stroke-linecap="round"/></svg>',
 sand:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><rect x="5" y="5" width="22" height="22" rx="4" fill="#ffe1a0"/><circle cx="11" cy="12" r="1.2" fill="#c9a565" stroke="none"/><circle cx="20" cy="10" r="1.2" fill="#c9a565" stroke="none"/><circle cx="16" cy="19" r="1.2" fill="#c9a565" stroke="none"/><circle cx="22" cy="21" r="1.2" fill="#c9a565" stroke="none"/></svg>',
 tree:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><rect x="14" y="17" width="4" height="11" rx="1" fill="#9a6236"/><circle cx="16" cy="12" r="8.5" fill="#45c25a"/></svg>',
 palm:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><path d="M15 29c0-6 1-11 2-15" fill="none" stroke="#b07a48" stroke-width="3.4" stroke-linecap="round"/><path d="M17 14C12 8 6 9 4 13c4-1 8-1 13 1zM17 14c4-6 10-6 12-2-4-1-8 0-12 2zM17 14c-1-6 1-10 5-11-1 4-3 7-5 11z" fill="#3fbf5a"/></svg>',
 path:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><rect x="5" y="5" width="22" height="22" rx="4" fill="#ecd39a"/><circle cx="11" cy="11" r="1.3" fill="#c9a66b" stroke="none"/><circle cx="20" cy="13" r="1.1" fill="#c9a66b" stroke="none"/><circle cx="14" cy="20" r="1.4" fill="#c9a66b" stroke="none"/><circle cx="22" cy="22" r="1" fill="#c9a66b" stroke="none"/></svg>',
 townhall:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.1" stroke-linejoin="round"><path d="M3 12 16 4l13 8z" fill="#5b8def"/><rect x="4" y="12" width="24" height="3" fill="#fff1d0"/><path d="M7 15v9M12 15v9M20 15v9M25 15v9" stroke-width="2.6"/><rect x="14" y="17" width="4" height="7" fill="#8b5a3c"/><rect x="3" y="24" width="26" height="4" rx="1" fill="#fff1d0"/><circle cx="16" cy="9" r="1.6" fill="#fff"/></svg>',
 house:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><path d="M5 15 16 5l11 10" fill="#ff7a6b"/><path d="M8 14v13h16V14" fill="#fff1d0"/><path d="M14 27v-7h5v7" fill="#8b5a3c"/><rect x="10" y="16" width="3.5" height="3.5" fill="#7fd3e6"/><rect x="20" y="7" width="3" height="5" fill="#c98d5a"/></svg>',
 backpack:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M12 7V6a4 4 0 0 1 8 0v1" fill="none"/><path d="M7 14a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v12a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="#9a6338"/><path d="M7.5 15c3 2 14 2 17 0" fill="none"/><path d="M11 19h10v7H11z" fill="#7a4a28"/><circle cx="16" cy="17" r="1.4" fill="#ffc93c" stroke-width="1.4"/></svg>',
 camera:'<svg viewBox="0 0 32 32" stroke-linejoin="round"><path d="M4 12a3 3 0 0 1 3-3h3l2-3h8l2 3h3a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#2b2b31" stroke="#3a2342" stroke-width="2.5"/><path d="M5.3 13h21.4" stroke="#c9ced6" stroke-width="2.4"/><circle cx="16" cy="18" r="6" fill="#c9ced6" stroke="#3a2342" stroke-width="2"/><circle cx="16" cy="18" r="3.6" fill="#1a1a1f"/><circle cx="16" cy="18" r="2" fill="#5fb8d0"/><circle cx="15" cy="17" r=".8" fill="#fff"/><rect x="22.5" y="6.8" width="3.4" height="2" rx=".8" fill="#e8505b" stroke="#3a2342" stroke-width="1.2"/></svg>'};
const INAME={sign:'Sign',axe:'Stick',path:'Dirt path',cobble:'Cobblestone path',grass:'Grass',sand:'Sand',tree:'Tree',palm:'Palm tree',townhall:'Town hall',camera:'Camera',map:'Map',house:'House',npchome:'Thomas\'s home',backpack:'Starter backpack'};let bagOpen=false,emOpen=false;
const slotOpen=i=>i<POCKETS||(!!game.P.pack&&i<INV_N);
function freeSlot(){for(let i=0;i<INV_N;i++)if(slotOpen(i)&&!game.P.inv[i])return i;return-1}
/* the inventory button shows what you're holding, else your backpack, else nothing (an empty dashed box) */
/* new items (hamilton): a dot on the inventory button, and on the item itself while the inventory is open; seen once you close it, tap it or hold it */
let invSnap=null;function invKnown(){const k=new Set([...game.P.inv,...(game.P.packInv||[])].filter(Boolean));if(game.P.pack)k.add('backpack');return k}
function noteInv(){const cur=invKnown();game.P.newI=(game.P.newI||[]).filter(k=>cur.has(k)&&k!==game.P.eq);if(invSnap)for(const k of cur)if(!invSnap.has(k)&&k!==game.P.eq&&!game.P.newI.includes(k))game.P.newI.push(k);invSnap=cur}
function renderBagIcon(){noteInv();/* what you hold fills the button; else the worn pack; solid while the pack is on, dashed without it */const b=$('#bBag'),h=game.P.eq&&ICON[game.P.eq]?game.P.eq:null;b.innerHTML=h?ICON[h]:game.P.pack?ICON.backpack:'';b.classList.toggle('worn',!!game.P.pack);b.classList.toggle('nopack',!game.P.pack&&!h);b.setAttribute('aria-label','Inventory');b.title='Inventory';if(game.P.newI.length&&!bagOpen)b.insertAdjacentHTML('beforeend','<i class="nb" aria-hidden="true"></i>')}
function renderBag(){noteInv();const cell=i=>{const k=game.P.inv[i];return k?`<button data-slot="${i}" class="slot full ${game.P.eq===k||(k==='map'&&mapOpen)?'on':''}" data-item="${k}" aria-label="${INAME[k]}${game.P.newI.includes(k)?', new':''}${game.P.eq===k?', holding: tap to put away':''}" title="${INAME[k]}">${ICON[k]}${game.P.newI.includes(k)?'<i class="nb" aria-hidden="true"></i>':''}</button>`:`<div class="slot" data-slot="${i}" aria-hidden="true"></div>`};
 $('#bag').innerHTML=cell(0)+cell(1)+(game.P.pack?'<div class="bsep" aria-hidden="true"></div>'+[2,3,4,5].map(cell).join(''):'');renderBagIcon()}
function renderEq(){renderBagIcon();const c=$('#eqChip'),show=game.mode==='play'&&(!!game.P.eq||mapOpen)&&!bagOpen&&game.P.eq!=='sign'&&!hall;c.setAttribute('aria-label',mapOpen?'Put the map away':'Put away');c.classList.toggle('hide',!show);document.documentElement.classList.toggle('camon',game.P.eq==='camera');$('#bBag').classList.toggle('on',bagOpen)}
/* putting the backpack on: it leaves your pockets, shows on your back and opens 4 more slots */
function wearPack(ground){const i=game.P.inv.indexOf('backpack');if((i<0&&!ground)||game.P.pack)return;if(i>=0&&!ground)game.P.inv[i]=null;game.P.pack='brown';game.P.app.pack='brown';const pi=game.P.packInv||[];for(let n=0;n<4;n++)game.P.inv[POCKETS+n]=pi[n]||null;game.P.packInv=null;save('backpack on',true);
 if(game.me){makeMe();NET.send({t:'look',app:game.P.app,name:game.P.username})}renderBagIcon();renderBag();tapSound();const bb=$('#bBag');bb.classList.remove('boing');void bb.offsetWidth;bb.classList.add('boing');setTimeout(()=>bb.classList.remove('boing'),400);
 if(!bagOpen)toggleBag(true)}
function packOff(){/* shared by taking the backpack off and dropping it: what's inside goes with it */
 const inside=game.P.inv.slice(POCKETS,INV_N);if(BUILDS.some(k=>inside.includes(k))){toast(inside.includes('house')?'Take your house out of the backpack first':'Take the town hall out of the backpack first');renderBag();return null}
 if(game.P.eq&&inside.includes(game.P.eq))equip(null);if(mapOpen&&inside.includes('map'))closeMap();for(let n=POCKETS;n<INV_N;n++)game.P.inv[n]=null;game.P.pack=null;game.P.app.pack=null;
 if(game.me){makeMe();NET.send({t:'look',app:game.P.app,name:game.P.username})}return inside}
function unwearPack(j){const inside=packOff();if(!inside)return;game.P.inv[j]='backpack';game.P.packInv=inside;save('backpack off',true);renderBagIcon();renderBag();tapSound()}
function dropWornPack(){if(game.indoor){toast('Drop things outside');renderBag();return}const inside=packOff();if(!inside)return;save('backpack dropped',true);spawnDrops(['backpack',...inside.filter(Boolean)]);renderBagIcon();renderBag()}
function toggleBag(v){const was=bagOpen;bagOpen=v===undefined?!bagOpen:v;if(was&&!bagOpen&&game.P.newI&&game.P.newI.length){game.P.newI=[];store.set('th_player',game.P)}if(bagOpen&&!$('#chatBar').classList.contains('hide'))closeChat();renderBag();$('#bag').classList.toggle('hide',!bagOpen);document.documentElement.classList.toggle('bagopen',bagOpen);renderEq();placeBag()}
/* the bag sits right next to the backpack button, and steps left past any other buttons out along the bottom (hamilton) */
function placeBag(){const bg=$('#bag');if(!bagOpen||bg.classList.contains('hide'))return;let left=innerWidth;for(const id of['#bBag','#eqChip','#bRot']){const e=$(id);if(!e||e.classList.contains('hide')||getComputedStyle(e).display==='none')continue;const r=e.getBoundingClientRect();if(r.width&&r.bottom>innerHeight-140)left=Math.min(left,r.left)}if(left<innerWidth){const rt=innerWidth-left+10;bg.style.right=rt+'px';bg.style.maxWidth=Math.max(160,innerWidth-rt-12)+'px'}}
addEventListener('resize',()=>placeBag())
function equip(k){if(game.indoor&&k&&k!=='camera'&&k!==game.P.eq){toast('Only your camera works inside');return}/* indoors the bag is locked except the camera (hamilton) */if(k==='backpack'){wearPack();return}if(k&&!game.P.inv.includes(k))k=null;camZoom=1;if(BUILDS.includes(k)&&game.P.eq!==k){if(hall){toast('Not during a town meeting');return}if(game.indoor){toast('Build outside');return}}if(game.indoor&&isPermit(k)){toast('Permits work outside');return}cancelHousePlace();if(k==='map'){toggleBag(false);mapTool();return}/* the map is read, not held */if(k)closeMap();camPitch=0;if(k&&k===game.P.eq)k=null;game.P.eq=k||null;store.set('th_player',game.P);if(game.me)setHeld(game.me.c,game.P.eq);NET.fx(7,ITEM_ID[heldOf(game.P.eq)]||0);
 if(isPermit(game.P.eq)&&game.mode==='play')permitHint(game.P.eq);if(game.P.eq==='sign'&&game.mode==='play')startPlacing();else cancelPlacing();if(BUILDS.includes(game.P.eq)&&game.mode==='play')startHousePlace(game.P.eq);pathHL.visible=isPermit(game.P.eq)&&game.mode==='play';renderRot();if(!placing)$('#cancelPlace').classList.add('hide');/* the red X next to the bag puts the permit away */renderBag();renderEq()}
$('#bag').addEventListener('click',e=>{if(bagDrag.ate){bagDrag.ate=false;return}if(e.isTrusted&&bagDrag.tapT&&performance.now()-bagDrag.tapT<800){bagDrag.tapT=0;return}const b=e.target.closest('[data-item]');if(b)bagPick(b.dataset.item)});
/* drag an item: onto another slot to reorder, or out of the backpack to drop it on the ground */
const bagDrag={el:null,ate:false};
$('#bBag').addEventListener('pointerdown',e=>{if(hall)return;const hi=game.P.eq?game.P.inv.indexOf(game.P.eq):-1;if(hi<0&&!game.P.pack)return;const g=gp(e);bagDrag.el=null;bagDrag.src={i:hi>=0?hi:'pk',k:hi>=0?game.P.eq:'backpack',b:$('#bBag'),x:g.x,y:g.y,id:e.pointerId}});/* the worn backpack lives on the bag button: drag it off from there */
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
let drops=[];const DROP_LIFE=300e3;/* dropped items vanish after 5 minutes if nobody picks them up */
function dropItem(i){const k=game.P.inv[i];if(!k||!game.me)return renderBag();if(game.indoor){toast('Drop things outside');return renderBag()}if(k==='npchome'||k==='dock'||OBJ_OF(k)){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast((OBJ_OF(k)?OBJS[OBJ_OF(k)].name:k==='dock'?'The dock':'Thomas\'s house permit')+' went back to the town hall');return}if(k==='house'){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast('The house permit went back to the town hall');return}if(k==='townhall'){toast('The town hall can\'t be dropped. Hold it and press action to build it.');return renderBag()}
 if(isPermit(k)){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast('The '+INAME[k].toLowerCase()+' permit went back to the town hall');return}/* permits don't drop: they just go back */if(game.P.eq===k)equip(null);if(k==='map'&&mapOpen)closeMap();game.P.inv[i]=null;
 const ks=[k];if(k==='backpack'){ks.push(...(game.P.packInv||[]).filter(Boolean));game.P.packInv=null}store.set('th_player',game.P);spawnDrops(ks);renderBag()}
/* set items down in front of you, fanned out a little; everyone sees them and anyone can pick them up */
function spawnDrops(ks){if(!game.me)return;ks.forEach((k,n)=>{const a=game.me.yaw+(n?(n%2?1:-1)*Math.ceil(n/2)*.55:0),r=1.3+(n?.35:0);let x=game.me.pos.x+Math.sin(a)*r,z=game.me.pos.z+Math.cos(a)*r;for(let m=0;m<40&&isSwim(x,z);m++){x*=.97;z*=.97}
  const item={id:'d_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+n,k,x:Math.round(x*100)/100,z:Math.round(z*100)/100,by:NET.pid||game.P.id};const d=addDrop(item);if(d)d.mine=true;NET.send({t:'drop',...item})});
 toast(ks.length>1?'Backpack dropped, with everything in it':INAME[ks[0]]+' dropped. Anyone can pick it up with action.')}
/* dropped items are shared: everyone on the island sees them and the first to press action next to one gets it */
function addDrop(item){if(drops.some(d=>d.id===item.id))return drops.find(d=>d.id===item.id);if(!ITEM_ID[item.k]&&item.k!=='map'&&item.k!=='backpack')return null;
 const g=new THREE.Group(),it=itemMesh(item.k);if(item.k==='axe')it.rotation.z=Math.PI/2;it.position.set(0,.14,-.3);g.add(it);addOutline(it);
 const sh=new THREE.Mesh(new THREE.CircleGeometry(.42,20),new THREE.MeshBasicMaterial({color:0x3a2342,transparent:true,opacity:.18,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.03;g.add(sh);
 g.scale.setScalar(1.35);g.position.set(item.x,groundY(item.x,item.z),item.z);islandG.add(g);const now=performance.now(),d={...item,g,it,t:0,born:now-(item.age||0),exp:now+DROP_LIFE-(item.age||0)};drops.push(d);return d}
function removeDrop(id){const d=drops.find(q=>q.id===id);if(!d)return null;islandG.remove(d.g);drops.splice(drops.indexOf(d),1);return d}
function nearDrop(){if(!game.me)return null;let best=null,bd=1.9;for(const d of drops){if(d.pending)continue;const dd=Math.hypot(d.x-game.me.pos.x,d.z-game.me.pos.z);if(dd<bd){bd=dd;best=d}}return best}
function grantItem(k,at){const i=at!=null?at:freeSlot();if(i<0)return false;if(k)game.P.inv[i]=k;store.set('th_player',game.P);renderBag();tapSound();const bb=$('#bBag');bb.classList.remove('boing');void bb.offsetWidth;bb.classList.add('boing');setTimeout(()=>bb.classList.remove('boing'),400);return true}
function packStraightOn(k){return k==='backpack'&&!game.P.pack&&freeSlot()<0}/* hamilton: full pockets + a backpack on the ground = wear it */
function takeItem(k){if(packStraightOn(k)){wearPack(true);toast('Backpack on: more room!');return true}return grantItem(k)}
function pickUp(d){if(freeSlot()<0&&!packStraightOn(d.k)){toast(game.P.pack?'Your backpack is full':'Your pockets are full');return}
 /* reach down with a hand, same as a whack, so everyone sees the grab */stopEmote();game.me.yaw=Math.atan2(d.x-game.me.pos.x,d.z-game.me.pos.z);game.me.c.act=null;startAct(game.me.c,'whack',()=>{});NET.fx(4);
 if(NET.on&&NET.ws&&NET.ws.readyState===1){d.pending=true;NET.send({t:'pick',id:d.id});setTimeout(()=>{d.pending=false},3000);return}
 removeDrop(d.id);takeItem(d.k)}
function updateDrops(dt){const now=performance.now();for(const d of[...drops]){if(now>d.exp){removeDrop(d.id);puff&&puff(d.x,d.z,'#fff7e8',8);if(d.mine)toast('Your '+INAME[d.k].toLowerCase()+' washed away');continue}d.g.visible=d.exp-now>20e3||Math.floor(now/180)%2===0;d.t+=dt;d.it.position.y=.14+Math.max(0,Math.sin(d.t*2.2))*.06;d.g.rotation.y+=dt*.6}}
$('#bBag').onclick=()=>{if(bagDrag.ate){bagDrag.ate=false;return}toggleBag()};renderBagIcon();
$('#bJump').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();jump()});$('#eqChip').onclick=()=>{if(mapOpen){closeMap();return}equip(null)};$('#bRot').onclick=e=>{e.stopPropagation();rotateBuild()};/* the red X also folds the map away */

/* ---------- emotes ---------- */
ICON.npchome=ICON.house;
/* clothing pictures for the Clothes grid, drawn in the colour you picked */
function wearIcon(k,id,c){const S='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">',dk='#'+new THREE.Color(c).multiplyScalar(.78).getHexString(),jc=new THREE.Color(c),tie=jc.r>.6&&jc.g<.45?'#f2b705':'#d9213b';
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
function toggleEmotes(v){const open=!$('#chatBar').classList.contains('hide'),want=v===undefined?!open:v;if(want)openChat(true);else if(open)closeChat()}
function doEmote(k){if(!game.me||hall)return;closeMap();if(game.me.c.emote&&game.me.c.emote.k===k){stopEmote();return}game.me.c.act=null;game.me.c.emote={k,t:0};NET.fx(6,EMOTES.indexOf(k)+1)}
function react(c,k){c.react={k,t:0,d:{clap:2.2,wave:2.4,shake:1.6,nod:1.6,facepalm:2.4,laugh:2.2}[k]||2}}
function doReact(k){if(!game.me||!hall||hall.phase!=='meet')return;react(game.me.c,k);NET.fx(10,REACTS.indexOf(k)+1)}
function stopEmote(){if(game.me&&game.me.c.emote){game.me.c.emote=null;NET.fx(6,0)}}
$('#emotes').addEventListener('click',e=>{const b=e.target.closest('[data-em]');if(!b)return;e.preventDefault();doEmote(b.dataset.em);closeChat()});

/* ---------- jump style ---------- */

/* ---------- chat: what you say floats above your head ---------- */
const says=[];
/* the speaker's name sits on a pill at the bubble's top-left corner, in the colour of their top */
function namePill(name,col){const b=document.createElement('b');b.className='snm';b.textContent=name;col=col||'#ffc93c';b.style.background=col;
 const c=new THREE.Color(col),l=.2126*c.r+.7152*c.g+.0722*c.b;b.style.color=l>.45?'#3a2342':'#fff';return b}
function speakerName(who){return String((who===game.me?game.P.username:who.name||who.c.name)||'').trim()}
function sayOver(who,text,max){text=String(text||'').replace(/\s+/g,' ').trim().slice(0,max||80);if(!text||!who||!who.c)return;if(who===game.thomas&&text!=='...')gibberish(text,who.pos.x,who.pos.z);
 for(let i=says.length-1;i>=0;i--)if(says[i].who===who){says[i].d.remove();says.splice(i,1)}
 if(hall&&hall.phase==='meet'&&(who===game.me?myId():who.id)===hall.floor)hall.talk=Math.min(6,2+text.length*.06);/* everyone nods along */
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
function wantsFollow(q,t){const th=game.thomas;if(!th||!q||!q.pos||!FOLLOW_RX.test(t)||th.flee>0)return false;const dd=o=>Math.hypot(o.pos.x-th.pos.x,o.pos.z-th.pos.z);if(dd(q)>TH_EAR)return false;
 const others=[game.me,...game.bots].filter(o=>o&&o!==q&&o.pos&&o.c&&o.c.g.parent&&dd(o)<TH_EAR+1.5);return !others.length||/^\s*thomas\b/i.test(t)}
function startFollow(q){const th=game.thomas;th.fol={q,until:performance.now()/1000+15};th.c.emote=null;sayOver(th,FOL_YES[Math.floor(Math.random()*FOL_YES.length)]);th.listen=2.5}
function followStep(th,dt){const f=th.fol;if(!f)return false;const q=f.q;if(performance.now()/1000>f.until||!q||!q.c||!q.c.g.parent||Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z)>25){th.fol=null;if(q&&q.c&&q.c.g.parent)sayOver(th,FOL_BYE[Math.floor(Math.random()*FOL_BYE.length)]);return false}
 if(th.talk>0)return false;const dx=q.pos.x-th.pos.x,dz=q.pos.z-th.pos.z,d=Math.hypot(dx,dz);th.c.emote=null;th.folMv=false;th.folSp=.6;
 if(d>1.8){catStep(th,q.pos.x-dx/d*1.4,q.pos.z-dz/d*1.4,d>4?7.6:Math.max(2.2,d*1.9),dt);th.folMv=true;th.folSp=d>4?1.2:.7}th.yaw=turnTo(th.yaw,Math.atan2(dx,dz),dt*(th.folMv?10:6));return true}
function askThomas(t){const th=game.thomas;if(!th||!game.me||game.mode!=='play'||(hall&&hall.phase==='meet')||th.talk>0||th.flee>0)return;const dd=q=>Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z);if(dd(game.me)>TH_EAR)return;
 const crowd=game.bots.some(b=>b.pos&&b.c&&b.c.g.parent&&dd(b)<TH_EAR+1.5);if(crowd&&!/^\s*thomas\b/i.test(t))return;
 if(FOLLOW_RX.test(t)){if(wantsFollow(game.me,t))startFollow(game.me);return}/* handled on every client, no AI needed */
 if(NET.on){if(NET.ws&&NET.ws.readyState===1)NET.send({t:'thomas',text:t,ctx:thomasCtx()});return}
 thomasHear({op:'think',id:myId()});setTimeout(()=>thomasHear({op:'say',id:myId(),text:/\?/.test(t)&&Math.random()<.5?islandFact():smallTalk((game.P.username||'').trim()||'friend')}),1200)}/* offline demo: no AI, so he answers with his usual lines */
function thomasCtx(){const nT=trees.filter(t=>Math.hypot(t.x,t.z)<29).length;return{time:($('#clock .t')||{}).textContent||'',trees:nT,palms:trees.length-nT,players:[game.P.username,...game.bots.map(b=>b.name||(b.c&&b.c.name))].filter(Boolean).slice(0,6)}}
function thomasHear(m){const th=game.thomas;if(!th)return;const q=m.id===myId()?game.me:game.party.find(p=>p.id===m.id&&!p.you);th.listenTo=q||th.listenTo;
 if(m.op==='think'){th.listen=15;th.c.emote=null;sayOver(th,'...');const sy=says[says.length-1];if(sy&&sy.who===th){sy.life=15;sy.d.classList.add('think')}return}
 if(m.op==='say'&&m.text){sayOver(th,m.text,170);th.listen=Math.min(9,2.5+m.text.length*.06)}}
$('#chatIn').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeChat()}});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||game.paused)return;if(e.code==='Enter'&&game.mode==='play'&&!placing&&!target){e.preventDefault();e.stopImmediatePropagation();openChat()}},true);

/* ---------- passport: tap a name at the top ---------- */
function myHomeIsland(){return Object.values(DB.islands()).filter(i=>i.owner===game.P.id||(NET.pid&&i.owner===NET.pid)).sort((a,b)=>(b.created||0)-(a.created||0))[0]||null}
function myHome(){const mine=Object.values(DB.islands()).filter(i=>i.owner===game.P.id||(NET.pid&&i.owner===NET.pid)).sort((a,b)=>(b.created||0)-(a.created||0));return mine.length?mine[0].name:''}
const PS={r:null,scene:null,cam:null,c:null,yaw:0,drag:null,open:false};
function passScene(){if(PS.r)return;PS.r=new THREE.WebGLRenderer({antialias:true,alpha:true});PS.r.setPixelRatio(Math.min(devicePixelRatio,2));
 PS.scene=new THREE.Scene();PS.scene.add(new THREE.HemisphereLight(0xfff4e0,0x6fb6c8,.8));const d=new THREE.DirectionalLight(0xfff0d0,.75);d.position.set(2,4,5);PS.scene.add(d);
 PS.cam=new THREE.PerspectiveCamera(30,1,.1,50);
 const el=$('#pPhoto');el.prepend(PS.r.domElement);
 el.addEventListener('pointerdown',e=>{PS.drag=gp(e).x;el.setPointerCapture(e.pointerId)});
 el.addEventListener('pointermove',e=>{if(PS.drag===null)return;const x=gp(e).x;PS.yaw+=(x-PS.drag)*.014;PS.drag=x});
 el.addEventListener('pointerup',()=>PS.drag=null);el.addEventListener('pointercancel',()=>PS.drag=null)}
const friends=()=>game.P.friends||(game.P.friends=[]),isFriend=id=>friends().some(f=>f.id===id);
const fmtSeen=t=>{if(!t)return'A while ago';const d=new Date(t),n=new Date(),hm=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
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
function renderFList(){const fl=friends(),el=$('#flist');$('#bSim').classList.toggle('hide',NET.on||!game.island||game.party.length>=4);
 if(!fl.length){el.innerHTML='<p class="fempty">No friends yet. Tap a player\'s name at the top of the screen to open their passport, then press Add Friend.</p>';return}
 el.innerHTML=fl.slice().sort((a,b)=>(game.party.some(p=>p.id===b.id)-game.party.some(p=>p.id===a.id))||a.name.localeCompare(b.name)).map(f=>{const a=fixApp({...(f.app||{})}),here=game.party.some(p=>p.id===f.id);
  return`<button class="btn ghost frow" data-fid="${esc(f.id)}"><div class="av pic"><img alt="" src="${headPic(a)}"></div><div class="fi"><span class="fn">${esc(f.name)}</span><span class="fh">${esc(f.home||'Home island not set')}</span></div>${here?'<span class="on">● Here now</span>':''}</button>`}).join('')}
$('#flist').addEventListener('click',e=>{const b=e.target.closest('[data-fid]');if(b)openPassport(b.dataset.fid)});
function openPassport(id){let pl=game.party.find(p=>p.id===id),off=null;if(!pl){off=friends().find(f=>f.id===id);if(!off)return;pl=off}passScene();
 const you=!!pl.you,app=you?game.P.app:pl.app,name=you?(game.P.username||'You'):pl.name,home=you?myHome():pl.home;PS.id=id;PS.you=you;PS.unf=false;
 if(PS.c)PS.scene.remove(PS.c.g);PS.c=buildChar(app||{});setHeld(PS.c,you?game.P.eq:pl.c&&pl.c.heldK);PS.scene.add(PS.c.g);PS.yaw=-.35;
 $('#pName').textContent=name;$('#pHome').textContent=home||'Not set yet';$('#pHomeEdit').classList.toggle('hide',!(you&&myHomeIsland()));$('#pHomeForm').classList.add('hide');$('#pHome').classList.remove('hide');$('#pLv').textContent=you?game.P.level:pl.level;
 $('#pSinceRow').classList.toggle('hide',!you);$('#pSince').textContent=you?new Date(game.P.created||Date.now()).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';
 $('#pSeen').textContent=off?fmtSeen(off.seen):'Online now';renderFriendBtn();{const rl=off?null:roleOf(id);$('#pRoleRow').classList.toggle('hide',!rl);if(rl)$('#pRole').textContent=ROLE_NAME[rl]}$('#bAdmin').classList.toggle('hide',!(you&&isAdminMe()&&!hall&&game.mode==='play'));$('#bSet').classList.toggle('hide',!you);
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
let camShake=0;game.thomas=null;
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
function catPath(seed){const r=mulberry(seed^0x5eed);/* he roams the grass, the beach, the dock and a little way into the shallows */const ok=(x,z)=>(onDock(x,z)||onRamp(x,z)||Math.hypot(x,z)<Math.min(39.5*shapeF(Math.atan2(z,x)),swimLimit(x,z)-1.2))&&!colliders.some(c=>!c.cat&&c!==mailbox&&c.x<900&&Math.hypot(c.x-x,c.z-z)<(c.r||0)+.9);/* only things every player has (your own mailbox and rooms don't count) */
 const clear=(a,b)=>{const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.5);for(let i=1;i<=n;i++){const t=i/n;if(!ok(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}return true};
 let st=null;for(let k=0;k<200&&!st;k++){const[x,z]=polar(Math.sqrt(r())*18,r()*6.28);if(ok(x,z))st={x,z}}if(!st)st={x:0,z:0};{const hm=game.civic.npc&&game.civic.npc.thomas;if(hm){const d={x:hm.x+Math.sin(hm.rot||0)*3.1,z:hm.z+Math.cos(hm.rot||0)*3.1};if(ok(d.x,d.z))st=d}}/* with a home, every loop of his walk starts and ends at his door */
 /* paths players lay (hamilton): the more path the island has, the more of his walks follow it. Sorted, so every player works out the same route */
 const pk=[...pathSet].sort(),pw=Math.min(.8,pk.length/50),pc=k=>{const[x,z]=k.split(',').map(Number);return{x:x+.5,z:z+.5}};
 const onPath=last=>{const near_=pk.filter(k=>{const c=pc(k);return Math.hypot(c.x-last.x,c.z-last.z)<14});if(near_.length<3)return null;
  const s0=near_[Math.floor(r()*near_.length)],c0=pc(s0);if(!ok(c0.x,c0.z)||!clear(last,c0))return null;
  const prev=new Map([[s0,null]]),q=[s0],far=[];while(q.length&&prev.size<400){const k=q.shift(),[x,z]=k.split(',').map(Number),dd=(far.length,0);
   for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=(x+a)+','+(z+b);if(!prev.has(n)&&pathSet.has(n)){const c=pc(n);if(!ok(c.x,c.z))continue;prev.set(n,k);q.push(n);far.push(n)}}}
  const cand=far.slice(Math.floor(far.length*.4));if(!cand.length)return null;let k=cand[Math.floor(r()*cand.length)];const way=[];while(k){way.push(k);k=prev.get(k)}way.reverse();
  const out=[{...c0,go:true}];for(let i=2;i<way.length-1;i+=2)out.push({...pc(way[i]),go:true});out.push(pc(way[way.length-1]));return out};
 const pts=[st];for(let i=0;i<30;i++){const last=pts[pts.length-1];let nx=null;
  if(i%7===3){/* an outing: down to the shore and into the shallows, or along the dock */const toDock=r()<.35,va=(r()-.5)*.8,vb=(r()-.5)*1.4;
   if(toDock&&dock){const a=dockW(-1.6,va),b=dockW(DOCK_L-1.2,vb);if(clear(last,a)){pts.push(a,b,a);continue}}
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
 let n=0,sx=0;for(const c of colliders)if(!c.cat&&c!==mailbox&&c.x<900){n++;sx+=Math.round(c.x*10)+Math.round(c.z*7)}
 const sig=n+'|'+sx+'|'+pathSet.size+'|'+JSON.stringify(game.civic.npc||{})+'|'+(dock?[dock.x,dock.z,dock.rot].join():'-');
 if(sig!==thSig){thSig=sig;clearTimeout(thomasSync.t);thomasSync.t=setTimeout(()=>{if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},1500)}}
function makeThomas(seed){thSig='';if(game.thomas)scene.remove(game.thomas.c.g);const c=buildCat(),path=catPath(seed),s=catAt(path,wNow()/1000);
 c.h=c.h||.9;game.thomas={c,path,pos:new THREE.Vector3(s.x,0,s.z),yaw:s.yaw,talk:0,flee:0,cat:true};game.thomas.col={x:s.x,z:s.z,r:.42,cat:true};colliders.push(game.thomas.col);scene.add(c.g)}
const turnTo=(a,b,k)=>{let d=b-a;d=Math.atan2(Math.sin(d),Math.cos(d));return a+d*Math.min(1,k)};
// someone close by holding the axe scares him off
function nearTh(th){let best=null,bd=th.nearQ?3.6:3;for(const q of[game.me,...game.bots]){if(!q||!q.c||!q.c.g.parent||(q===game.me&&game.mode!=='play'))continue;const d=Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z);if(d<bd){bd=d;best=q}}th.nearQ=best;return best}
function threatOf(th){for(const q of[game.me,...game.bots]){if(!q||!q.c||q.c.heldK!=='axe'||(q===game.me&&game.mode!=='play'))continue;if(Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z)<(th.scaredOf===q?14:7))return q}return null}// once he's running he keeps going until there's real space between you
function catStep(th,tx,tz,sp,dt){// move toward a point at a capped speed, sliding round trees and staying on land
 const dx=tx-th.pos.x,dz=tz-th.pos.z,d=Math.hypot(dx,dz);if(d<1e-4)return 0;const st=Math.min(d,sp*dt);let nx=th.pos.x+dx/d*st,nz=th.pos.z+dz/d*st;
 for(const c of colliders){if(c===th.col)continue;const ex=nx-c.x,ez=nz-c.z,e=Math.hypot(ex,ez),m=.42+(c.r||0);if(e<m&&e>1e-4){nx=c.x+ex/e*m;nz=c.z+ez/e*m}}
 if(!onDock(nx,nz)&&!onRamp(nx,nz)){const r=Math.hypot(nx,nz),R=swimLimit(nx,nz)-.8;if(r>R){nx*=R/r;nz*=R/r}}
 th.pos.x=nx;th.pos.z=nz;return st}
function photog(th){if(game.me&&game.mode==='play'&&game.P.eq==='camera'&&game.me.c.camT>.9&&Math.hypot(game.me.pos.x-th.pos.x,game.me.pos.z-th.pos.z)<12)return game.me;for(const b of game.bots)if(b.c&&b.c.heldK==='camera'&&Math.hypot(b.pos.x-th.pos.x,b.pos.z-th.pos.z)<12)return b;return null}
const YELLS=['Meow!!','!@%!#@','HISS HISS','MRRROWW!','Put that DOWN!','#$%&!!','Not the stick!!','Hsssss!','Leave me ALONE!','Mew?! MEW!!'];
function updateThomas(dt){const th=game.thomas;if(!th)return;if(hall&&hall.phase==='meet'&&hallThomas(th,dt))return;const s=catAt(th.path,wNow()/1000);let moving=false,spd=.5;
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
 updateThBub();if(th.talk>0){V.set(th.pos.x,th.pos.y+1.6,th.pos.z).project(cam);const b=$('#bubble'),w=b.offsetWidth,hx=(V.x*.5+.5)*gW(),cx=clamp(hx,w/2+14,gW()-w/2-14);b.style.left=cx+'px';b.style.top=Math.max(SAFE_T+16+b.offsetHeight,(-V.y*.5+.5)*gH()-6)+'px';/* sits just over his head (hamilton: was floating too high) */b.style.setProperty('--tx',clamp(hx-(cx-w/2),26,w-26)+'px')}}/* talk shot: the bubble sits at the top, the HUD steps aside (hamilton) */
// Thomas knows his island: a random fact, built from the island itself
function islandFact(){const n=(game.island&&game.island.name)||'this island',nT=trees.filter(t=>Math.hypot(t.x,t.z)<29).length,nP=trees.length-nT,ns=signs.length,here=game.party.length;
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
 else if(!game.P.pack){sticky=true;if(!game.P.inv.includes('backpack')&&!drops.some(d=>d.k==='backpack')){giveThomas(['backpack']);thFace('worry');line='Lost your backpack? Here, I had a spare. Drag it onto the empty box to put it on!'}else{thFace('think');line='Put your backpack on first! Open your pockets and drag it onto the empty box.'}}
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
function giveThomas(ks){let lost=0;for(const k of ks){if(game.P.inv.includes(k))continue;const i=freeSlot();if(i<0){lost++;drops.length<99&&addDrop({id:'d_'+Date.now().toString(36)+k,k,x:game.me.pos.x,z:game.me.pos.z+1,by:'thomas'});continue}game.P.inv[i]=k}
 store.set('th_player',game.P);renderBag();giveFly(ks.filter(k=>game.P.inv.includes(k)));
 if(lost)toast('No room, so Thomas set it down next to you')}
/* a thought bubble drifts over Thomas whenever he has something to give you or tell you */
function thomasHas(){if(!game.P.metThomas)return true;if(!game.P.pack)return!game.P.inv.includes('backpack')&&!drops.some(d=>d.k==='backpack');/* mission open: nothing new until the backpack is on (unless it's lost) */return!game.P.gotKit||mayorNeedsTH()||mayorSuit()||(game.P.thomasMail|0)>0||!!(game.P.thomasQ&&game.P.thomasQ.length)}
function updateThBub(){const el=$('#thBub'),th=game.thomas,show=!!(th&&game.mode==='play'&&!hall&&!(th.talk>0)&&!(th.flee>0)&&thomasHas()&&th.c.g.visible);el.classList.toggle('hide',!show);if(!show)return;
 V.set(th.pos.x+Math.sin(game.T*1.3)*.18,th.pos.y+1.95+Math.sin(game.T*2.1)*.08,th.pos.z).project(cam);el.style.display=V.z>1?'none':'';el.style.left=(V.x*.5+.5)*gW()+'px';el.style.top=(-V.y*.5+.5)*gH()+'px'}
/* ---------- time of day: follows the host's clock ---------- */
const TOD={shift:0,n:0,last:''},C3=c=>new THREE.Color(c),tmpC=new THREE.Color();
const SKY=[C3('#86d8f2'),C3('#0c1433'),C3('#f0906e')],WAT=[C3('#36b8c9'),C3('#0e3556')],HSK=[C3('#f6ecdc'),C3('#6f86d8')],HGR=[C3('#5fa4b6'),C3('#152842')],SUNC=[C3('#fff0d0'),C3('#aebfff'),C3('#ffb070')];
const sky=new THREE.Group();scene.add(sky);
const stars=(()=>{const n=500,a=new Float32Array(n*3);for(let i=0;i<n;i++){const u=Math.random()*6.28,v=Math.random()*.9+.05,r=150;a[i*3]=Math.cos(u)*Math.cos(v)*r;a[i*3+1]=Math.sin(v)*r;a[i*3+2]=Math.sin(u)*Math.cos(v)*r}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));const p=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));sky.add(p);return p})();
const moon=new THREE.Mesh(new THREE.SphereGeometry(6,20,14),new THREE.MeshBasicMaterial({color:0xfff6dc,fog:false,transparent:true}));moon.position.set(-70,80,-90);sky.add(moon);
function hostMinutes(){const tzo=NET.on&&NET.tzo!=null?NET.tzo:-new Date().getTimezoneOffset();return((Date.now()/60000+tzo+TOD.shift*60)%1440+1440)%1440}
/* paint the page behind the game (status bar, toolbars, rotation edges) the sky colour so no light-blue bars show */
let skyHex='';const themeM=document.querySelector('meta[name=theme-color]');function skyPaint(c){const h='#'+c.getHexString();if(h===skyHex)return;skyHex=h;document.documentElement.style.background=h;document.body.style.background=h;if(themeM)themeM.content=h}
/* ---------- weather (hamilton 2026-12-07): every screen works it out from the island code + the clock, so everyone shares the same sky and nothing is sent ----------
   Slots of 20 minutes. sunny / cloudy / rain / storm / fog (mornings), a rainbow can follow rain. WX.k eases toward each target so changes roll in */
const WXC={gy:C3('#9fb0bd'),fog:C3('#dfe6ea'),w:C3('#ffffff'),cl:C3('#9aa6b2')},WX={k:{c:0,r:0,s:0,f:0,b:0},kind:'sunny',force:null,flash:0,thT:0};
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
function thunderSound(){try{if(!AC||AC.state!=='running'||!SND.master||!sndOn())return;const t=AC.currentTime,n=AC.sampleRate*2.6,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=v*.985+(Math.random()*2-1)*.15;d[i]=v}
 const s=AC.createBufferSource();s.buffer=b;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=180;const g=AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.55,t+.08);g.gain.exponentialRampToValueAtTime(.001,t+2.5);s.connect(f);f.connect(g);g.connect(SND.master);s.start(t)}catch(e){}}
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
function critSpot(r0,r1,clear){for(let k=0;k<20;k++){const a=Math.random()*6.283,r=r0+Math.random()*(r1-r0),x=game.me.pos.x+Math.cos(a)*r,z=game.me.pos.z+Math.sin(a)*r;if(walkable(x,z)&&!onDock(x,z)&&!isSwim(x,z)&&!near(x,z,colliders,clear||.6))return{x,z}}return null}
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
function critTick(dt){if(!game.me||game.mode!=='play'||!game.island){if(CRIT.g)CRIT.g.visible=false;return}critInit();const show=!game.indoor&&!hall;CRIT.g.visible=show;if(!show)return;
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
function puff(x,z,col,n=12){const y=groundY(x,z)+.4;for(let i=0;i<n;i++){const a=Math.random()*6.28,s=2+Math.random()*3;addPart(x,y,z,Math.cos(a)*s,3+Math.random()*3,Math.sin(a)*s,.7,col)}}
const KICK={grass:[0x4fb848,0x7bd36a],sand:[0xf3d28f,0xe6c27f],path:[0xb88f5f,0x9a7346],cobble:[0xa49c8f,0x8f877a],dock:[0xc98d5a,0xa8703f]};
function kickUp(x,z,yaw,sp){if(parts.length>160||!G.splat)return;let k='sand';if(onDock(x,z)||onRamp(x,z))k='dock';else{const i=gCell(x,z),t=i<0?G_SEA:G.t[i];if(t===G_SEA||landY(x,z)<-.3)return;k=t===G_PATH?'path':t===G_COBBLE?'cobble':G.gs[i]>.5?'grass':'sand'}
 const cols=KICK[k],n=k==='cobble'||k==='dock'?1:1+(sp>3.5?1:0)+(Math.random()<.4?1:0),y=onDock(x,z)?.42:groundY(x,z);
 for(let j=0;j<n;j++){const bx=-Math.sin(yaw),bz=-Math.cos(yaw),s2=.5+Math.random()*.8;/* thrown back from the heel */
  addPart(x+bx*.12+(Math.random()-.5)*.25,y+.06,z+bz*.12+(Math.random()-.5)*.25,bx*s2+(Math.random()-.5)*.6,1.4+Math.random()*1.2,bz*s2+(Math.random()-.5)*.6,.42,cols[j%2],k==='grass'?.42:.34)}}
function spark(p){addPart(p.x,p.y,p.z,0,.5,0,.22,Math.random()<.5?0xffffff:0xffe27a,1,true)}
function splash(x,z,n){for(let i=0;i<n;i++){const a=Math.random()*6.28;addPart(x+(Math.random()-.5)*.6,-.4,z+(Math.random()-.5)*.6,Math.cos(a)*1.5,2.5+Math.random()*2,Math.sin(a)*1.5,.45,0xffffff)}}
const floats=[];const V=new THREE.Vector3();
function floatAt(text,x,y,z){const d=document.createElement('div');d.className='ft';d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y,z,life:1.2})}
function float(text,x,y,z){const d=document.createElement('div');d.className='ft';d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y:groundY(x,z)+y,z,life:1.2})}
const toastQ=[];let toastNext=0;
function chatBusy(){return!!(game.thomas&&game.thomas.talk>0&&!$('#bubble').classList.contains('hide'))}
function toast(t){if(chatBusy()){if(!toastQ.includes(t))toastQ.push(t);return}showToast(t)}/* notes wait until a chat is over */
function flushToasts(){if(!toastQ.length||chatBusy()||performance.now()<toastNext)return;toastNext=performance.now()+500;showToast(toastQ.shift())}
function showToast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;$('#toasts').appendChild(d);setTimeout(()=>d.remove(),2600);while($('#toasts').children.length>3)$('#toasts').firstChild.remove()}

/* ---------- UI: modals ---------- */
game.mode='load';
function openModal(id){$$('.modal').forEach(m=>m.classList.add('hide'));$('#'+id).classList.remove('hide');game.paused=true}
function closeModals(){$$('.modal').forEach(m=>m.classList.add('hide'));game.paused=false;signEdit=null}
game.paused=false;
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 
 if(t.hasAttribute('data-close')||e.target.classList.contains('modal'))closeModals();
 const go=t.dataset.go;if(go==='char'){closeModals();openCustom(false)}if(go==='share')openShare();if(go==='flist'){renderFList();openModal('mFList')}if(go==='photos')openPhotos();
 if(go==='leave'){const others=game.party.filter(p=>!p.you);$('#leaveTxt').textContent=others.length?`The host key will stay with ${others[0].name}. Your character and progress are saved.`:`You're the last one here, so the island gets saved to the database as you leave.`;openModal('mLeave')}
 if(t.dataset.kick)removeBot(t.dataset.kick)});
document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)closeModals()}));
$('#bSim').onclick=()=>{addBot();renderFList()};
function inviteText(){return`Hey! Come hang out on my island, ${game.island.name} Open Tidehollow, tap "Join a friend's island" and type in code ${game.island.code}. There's a spot on the dock with your name on it!`}
function openShare(){$('#sName').textContent=game.island.name;$('#sCode').textContent=game.island.code;$('#sInvite').textContent=inviteText();$('#copied').textContent='';openModal('mShare');DB.op('Islands','read_code',{island_code:game.island.code})}
async function copy(txt){try{await navigator.clipboard.writeText(txt);$('#copied').textContent='Copied! Paste it to a friend.'}catch(e){const r=document.createRange();r.selectNodeContents($('#sInvite'));const s=getSelection();s.removeAllRanges();s.addRange(r);$('#copied').textContent='Copy was blocked here, so the invite is selected: copy it yourself.'}}
$('#bCopy').onclick=()=>copy(inviteText());$('#bCopyCode').onclick=()=>copy(game.island.code);
$('#bLeave').onclick=()=>{if(hall&&hall.by!==myId()){toast('You can leave once the town meeting is over');return}closeModals();leaveIsland()};

/* ---------- customizer ---------- */
let cTab=0,cFirst=false,cYaw=0,A=null;
/* little head-and-hair pictures for the hairstyle grid, drawn once per hair colour */
let HIR=null;const HIC={};
function hairIcon(st,col){const key=st+col;if(HIC[key])return HIC[key];
 if(!HIR){HIR={r:new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),sc:new THREE.Scene(),cam:new THREE.PerspectiveCamera(30,1,.1,10)};HIR.r.setSize(96,96);HIR.r.setClearColor(0,0);
  HIR.sc.add(new THREE.HemisphereLight('#ffffff','#d8cdbd',.62));const d=new THREE.DirectionalLight('#fffaf0',.42);d.position.set(1.5,2,3);HIR.sc.add(d);HIR.cam.position.set(.95,.25,2.75);HIR.cam.lookAt(0,-.16,0)}
 const g=new THREE.Group();g.add(new THREE.Mesh(toyG(1,40,30),tm('#fbefd9')));buildHair(st,g,tm(col,true));if(st==='none'){}g.rotation.y=-.25;HIR.sc.add(g);
 HIR.r.render(HIR.sc,HIR.cam);HIR.sc.remove(g);return HIC[key]=HIR.r.domElement.toDataURL()}
/* name plates show a little portrait of the player's real head: skin, hair, face (and lash for girls) */
const HPC={};
function headPic(a){a=fixApp({...(a||{})});const key=[a.skin,a.hair,a.hairC,a.gender].join('|');if(HPC[key])return HPC[key];hairIcon('none','#000');
 const g=new THREE.Group(),shape=new THREE.Group();g.add(shape);shape.add(mesh(toyG(1,40,30),tm(a.skin||'#f6c9a0')));buildHair(a.hair,shape,tm(a.hairC||'#6b3e22',true));
 const fm=new THREE.Mesh(FACEG(),new THREE.MeshToonMaterial({map:faceTex(a.gender==='girl',false),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));fm.renderOrder=2;shape.add(fm);addOutline(g);
 g.rotation.y=.12;HIR.sc.add(g);const c0=HIR.cam.position.clone(),w0=OL.w.value,a0=OL.asp.value;HIR.cam.position.set(.22,.14,2.2);HIR.cam.lookAt(0,.02,0);HIR.r.setSize(128,128);OL.w.value=.045;OL.asp.value=1;
 HIR.r.render(HIR.sc,HIR.cam);const url=HIR.r.domElement.toDataURL();HIR.sc.remove(g);HIR.cam.position.copy(c0);HIR.cam.lookAt(0,-.16,0);HIR.r.setSize(96,96);OL.w.value=w0;OL.asp.value=a0;return HPC[key]=url}
function renderCustom(){$('#ctabs').innerHTML=CUS.map((t,i)=>`<button class="tab ${i===cTab?'on':''}" data-tab="${i}" style="position:relative">${t.tab}${t.ward&&game.P.wNew.length?'<i class="nb"></i>':''}</button>`).join('');
 $('#crows').innerHTML=CUS[cTab].rows.map(r=>{
  if(r.t==='range')return`<label class="crow"><span>${r.l}</span><input type="range" min="${r.min}" max="${r.max}" step="0.01" value="${A.height}" data-k="height"></label>`;
  if(r.t==='hair')return`<div class="crow"><span>${r.l}</span><div class="hgrid">${HAIRS.map(o=>`<button class="hcell ${A.hair===o?'on':''}" data-k="hair" data-v="${o}" aria-label="${cap(o)}"><img alt="" src="${hairIcon(o,A.hairC)}"></button>`).join('')}</div></div>`;
  if(r.t==='wear'){const own=(game.P.ward[r.k]||[WEAR_DEF[r.k]]).filter(o=>WEAR[r.k][o]),cur=wearOf(A,r.k),col=r.ck?A[r.ck]:'#fbf6ec',n=Math.max(8,own.length);
   const cells=own.map(o=>`<button class="hcell wc ${cur===o?'on':''}" data-k="${r.k}" data-v="${o}" title="${WEAR[r.k][o]}" aria-label="${WEAR[r.k][o]}">${wearIcon(r.k,o,col)}${game.P.wNew.includes(r.k+':'+o)?'<i class="nb"></i>':''}</button>`).join('')+'<i class="hcell wc lock"></i>'.repeat(n-own.length);
   return`<div class="crow"><span>${r.l}<b class="wname">${WEAR[r.k][cur]||''}</b></span><div class="hgrid">${cells}</div>${r.ck?`<div class="sws" style="margin-top:7px">${CLOTH.map(c=>`<button class="sw ${A[r.ck]===c?'on':''}" style="background:${c}" data-k="${r.ck}" data-v="${c}" aria-label="${r.l} colour ${c}"></button>`).join('')}</div>`:''}</div>`}
  if(r.t==='opt')return`<div class="crow"><span>${r.l}</span><div class="chips">${OPT[r.k].map(o=>`<button class="chip ${A[r.k]===o?'on':''}" data-k="${r.k}" data-v="${o}">${cap(o)}</button>`).join('')}</div></div>`;
  if(r.t==='col')return`<div class="crow"><span>${r.l}</span><div class="sws">${r.p.map(c=>`<button class="sw ${A[r.k]===c?'on':''}" style="background:${c}" data-k="${r.k}" data-v="${c}" aria-label="${r.l} ${c}"></button>`).join('')}</div></div>`;
  return`<div class="crow"><span>${r.l}</span><input type="text" id="uname" maxlength="14" value="${esc(A.username)}" placeholder="Pick a name" autocomplete="off"><p class="muted" style="margin:6px 0 0">Letters, numbers and spaces, up to 14. You can change it any time from your passport.</p></div>`}).join('')}
$('#ctabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){cTab=+b.dataset.tab;renderCustom();}});
$('#crows').addEventListener('click',e=>{const b=e.target.closest('[data-k][data-v]');if(!b)return;A[b.dataset.k]=b.dataset.v;{const j=game.P.wNew.indexOf(b.dataset.k+':'+b.dataset.v);if(j>=0){game.P.wNew.splice(j,1);store.set('th_player',game.P);renderHUD()}}applyA();renderCustom()});
$('#crows').addEventListener('input',e=>{if(e.target.dataset.k==='height'){A.height=+e.target.value;applyA()}if(e.target.id==='uname'){A.username=e.target.value.replace(/[^\w ]/g,'').slice(0,14);if(e.target.value!==A.username)e.target.value=A.username}});
function applyA(){const{username,...app}=A;app.pack=game.P.pack||null;game.P.app=app;const keep=game.P.username;game.P.username=username.trim()||' ';makeMe();game.P.username=keep;if(game.me.c.tag)game.me.c.tag.visible=!!username.trim();game.me.c.g.rotation.y=cYaw}
$('#cRand').onclick=()=>{const u=A.username;A={...randomApp(),username:u};applyA();renderCustom()};
$('#cDone').onclick=()=>{const u=(A.username||'').trim()||'Islander';
 const{username,...app}=A;game.P.app=app;game.P.username=u;NET.saveSess();makeMe();save('customize',true);DB.op('Customization','upsert',{player_id:game.P.id,...app});
 $('#custom').classList.add('hide');$('#cdrag').classList.add('hide');$('#chint').classList.add('hide');
 NET.send({t:'look',app:game.P.app,name:game.P.username});if(cFirst)NET.send({t:'intro_done'});if(game.me.c.tag)game.me.c.tag.visible=true;
 if(cFirst){game.P.visited[game.island.code]=true;save('first visit',true);toast('Welcome to '+game.island.name+', '+u+'!');setTimeout(()=>toast(game.touchMode||matchMedia('(pointer:coarse)').matches?'Left thumb walks. Tap to act, the arrow button jumps':'WASD to walk, E to act, Space to jump'),1200)}
 startPlay()};
function openCustom(first){cFirst=first;game.mode='custom';A={...game.P.app,username:game.P.username||''};cTab=!first&&game.P.wNew.length?CUS.findIndex(t=>t.ward):0;cYaw=0;game.me.c.g.rotation.y=0;renderCustom();
 $('#ctitle').textContent=first?'Who washed up today?':'Change your look';$('#cRand').classList.toggle('hide',!first);/* Surprise me only while making your islander (hamilton) */$('#custom').classList.remove('hide');$('#cdrag').classList.remove('hide');$('#chint').classList.remove('hide');hideGameUI()}
{let dragX=null;const d=$('#cdrag');d.addEventListener('pointerdown',e=>{dragX=gp(e).x;d.setPointerCapture(e.pointerId)});d.addEventListener('pointermove',e=>{if(dragX===null)return;const x=gp(e).x;cYaw+=(x-dragX)*.012;dragX=x;game.me.c.g.rotation.y=cYaw});d.addEventListener('pointerup',()=>dragX=null)}

/* ---------- network (room server) ---------- */
const NET={on:false,pid:null,token:null,gcid:'',ws:null,code:null,last:{x:0,z:0,yaw:0,t:0},statT:0,
 async init(){const h=await checkHealth(2500);if(!h.on){this.on=false;return}
  this.on=true;this.gcid=h.googleClientId;const ss=store.get('th_sess',null);
  if(ss&&ss.token&&(!!this.gcid===!!ss.google)){this.pid=ss.pid;this.token=ss.token;game.P.username=ss.username||''}else game.P.username=''},
 // a signed-in account: from Google (/api/auth) or a username-only account (/api/login)
 startSession(d){this.pid=d.player_id;this.token=d.token;game.P.username=d.username||'';if(d.app&&d.app.head){const keep={};for(const k of Object.keys(WEAR))if(game.P.app&&game.P.app[k])keep[k]=game.P.app[k];game.P.app={...d.app,...keep}}if(d.level>game.P.level){game.P.level=d.level;game.P.xp=d.xp||0}this.saveSess();store.set('th_player',game.P)},
 saveSess(){if(this.token)store.set('th_sess',{pid:this.pid,token:this.token,username:game.P.username,google:!!this.gcid})},
 signOut(){store.set('th_sess',null);this.pid=this.token=null;game.P.username='';store.set('th_player',game.P);try{window.google&&google.accounts.id.disableAutoSelect()}catch(e){}},
 async api(path,body){try{return await apiCall(path,body)}catch(e){if(e instanceof ApiError&&e.signedOut){this.signOut();setTimeout(showTitle,0)}throw e}},
 fx(k,arg=0){if(this.on&&this.ws&&this.ws.readyState===1)this.ws.send(encodeFx(k,arg))},/* 6 bytes */
 send(o){if(this.on&&this.ws&&this.ws.readyState===1)this.ws.send(JSON.stringify(o))},
 stats(){if(!this.on)return;const n=Date.now();if(n-this.statT<10000&&game.P.level===this.lvSent)return;this.lvSent=game.P.level;this.statT=n;this.send({t:'stats',level:game.P.level,xp:game.P.xp})},
 tick(){if(!this.on||game.mode!=='play'||!game.me||!this.ws||this.ws.readyState!==1)return;const n=performance.now(),L=this.last,dt=(n-L.t)/1000;
  const mvd=Math.hypot(game.me.pos.x-L.x,game.me.pos.z-L.z)>.005,turned=Math.abs(game.me.yaw-L.yaw)>.03;
  const vx=mvd&&dt<.5?(game.me.pos.x-L.x)/dt:0,vz=mvd&&dt<.5?(game.me.pos.z-L.z)/dt:0;
  if(L.t){if(!mvd&&!turned&&!L.moving)return;/* standing still: nothing to send */
   if(mvd&&L.moving){if(dt<.05)return;if(Math.hypot(vx-L.vx,vz-L.vz)<.6&&Math.abs(game.me.yaw-L.yaw)<.2&&dt<.25)return}/* a steady run needs 4 a second, a turn gets sent at once (up to 20) */
   if(!mvd&&!L.moving&&dt<.1)return}
  const ox=game.indoor?game.RM.x:0,oz=game.indoor?game.RM.z:0;this.ws.send(encodeMove(game.me.pos.x-ox,game.me.pos.z-oz,game.me.yaw,vx,vz));/* 12 bytes */Object.assign(L,{x:game.me.pos.x,z:game.me.pos.z,yaw:game.me.yaw,t:n,moving:mvd,vx,vz})},
 close(){const w=this.ws;this.ws=null;if(w)try{w.close(1000,'leave')}catch(e){}},
 connect(code,name){this.close();this.code=code;this.last={x:0,z:0,yaw:0,t:0,vx:0,vz:0};$('#title').classList.add('hide');name=name||(DB.islands()[code]||{}).name;toast('Rowing to '+(name||'the island')+'…');
  const ws=new WebSocket(roomUrl(code));ws.binaryType='arraybuffer';this.ws=ws;
  ws.onopen=()=>ws.send(JSON.stringify({t:'hello',home:myHome(),tzo:-new Date().getTimezoneOffset(),eq:game.P.eq?ITEM_ID[game.P.eq]:0,token:this.token,name:game.P.username||'New islander',app:game.P.app,level:game.P.level,xp:game.P.xp}));
  ws.onmessage=e=>{if(ws!==this.ws)return;const d=e.data;
   if(typeof d!=='string'){const a=decodeBinary(d);if(!a)return;const b=game.bots.find(q=>q.net&&q.slot===a.slot);if(!b)return;/* binary: [kind, slot, ...] */
    if(a.kind==='move'){const R0=b.inside?roomOf(b.room):null;b.tx=a.x+(R0?R0.x:0);b.tz=a.z+(R0?R0.z:0);if(b.snap){b.snap=false;b.pos.set(b.tx,groundY(b.tx,b.tz),b.tz);b.c.g.position.copy(b.pos)}b.tyaw=a.yaw;b.vx=a.vx;b.vz=a.vz;b.t0=performance.now()}
    else netFx(b,a.k,a.arg);return}
   const m=parseMessage(d);if(!m)return;this.on_(m)};
  ws.onclose=ev=>{if(ws!==this.ws)return;this.ws=null;if(ev.reason==='auth'){this.signOut();toast('Please sign in again');game.island=null;if(game.me){scene.remove(game.me.c.g);game.me=null}return showTitle()}if(game.island&&game.mode!=='title'){toast(closeReasonText(ev.reason));leaveIsland()}else showTitle()}},
 on_(m){
  if(m.t==='error'){if(m.error==='auth')return;if(m.error==='banned'){toast('You\'re banned from this island.');return}if(m.error==='full')toast('That island is full (4 of 4)');else if(m.error==='no_island'||m.error==='deleted'){const n=(DB.islands()[NET.code]||{}).name;DB.dropIsland(NET.code);toast(m.error==='deleted'&&n?n+' was deleted by its mayor':n?n+' isn\'t there any more':'No island has that code')}else toast('The island could not load. Try again.');return}
  if(m.t==='welcome'){if(m.tzo!=null)this.tzo=m.tzo;if(m.now)this.skew=m.now-Date.now();const is={...m.island,items:m.items};DB.putIsland({...is,owner:is.owner,last:Date.now(),items:[]});loadIsland(is);game.hostId=m.host;
   for(const p of m.players){if(p.id===this.pid)game.party.push({id:p.id,you:true});else netAdd(p,true)}
   for(const it of m.drops||[])addDrop(it);
   setRoles(m.owner,m.members);setCivic(m.civic||{});
   makeMe();if(m.intro_needed||!game.P.username)intro();else{toSpawn();toast('Back on '+is.name);startPlay()}
   const h=hostOf();if(h&&!h.you)setTimeout(()=>toast(h.name+' is hosting. Say hi!'),600);return}
  if(!game.island)return;
  const who=id=>game.party.find(p=>p.id===id&&!p.you);
  if(m.t==='join'){netAdd(m.player);toast(m.player.name+' hopped off the boat!');renderHUD()}
  if(m.t==='leave'){const b=who(m.id);if(b){scene.remove(b.c.g);game.bots.splice(game.bots.indexOf(b),1);game.party.splice(game.party.indexOf(b),1);toast(b.name+' sailed home');renderHUD()}}
  if(m.t==='host'){game.hostId=m.host;if(m.tzo!=null)this.tzo=m.tzo;const h=hostOf();if(h)renderHUD()}
  if(m.t==='drop'){if(m.op==='add')addDrop(m.item);if(m.op==='remove'){const d=removeDrop(m.id);if(d&&d.mine&&m.name)toast(m.name+' picked up your '+INAME[d.k].toLowerCase())}}
  if(m.t==='drop_no'){const d=removeDrop(m.id);if(d&&d.mine){if(!takeItem(d.k))toast('Couldn\'t drop that here')}return}/* the server refused it: back into your bag, never lost */
  if(m.t==='pick'){const d=removeDrop(m.id);if(m.ok){if(!takeItem(m.k))NET.send({t:'drop',...{id:'d_'+Date.now().toString(36)+'r',k:m.k,x:game.me.pos.x,z:game.me.pos.z}})}else if(d)toast('Someone grabbed it first')}
  if(m.t==='sign'&&SIGNS_ON){if(m.op==='add'&&!signs.some(s=>s.id===m.item.id))addSign(m.item,true);const s=signs.find(q=>q.id===m.id);if(s&&m.op==='edit')retextSign(s,m.text);if(s&&m.op==='remove')dropSign(s)}
  if(m.t==='look'){const b=who(m.id);if(b){b.app=m.app;b.name=m.name;scene.remove(b.c.g);const hk=b.c.heldK;b.c=buildChar(b.app,b.name);setHeld(b.c,hk);b.c.g.position.copy(b.pos);scene.add(b.c.g);renderHUD()}}
  if(m.t==='chat'){const b=who(m.id);if(b){sayOver(b,m.text);if(wantsFollow(b,m.text)&&!(game.thomas.talk>0))startFollow(b)}}
  if(m.t==='thomas')thomasHear(m);
  if(m.t==='thsay'&&game.thomas&&m.text){const q=game.party.find(p=>p.id===m.id&&!p.you);if(!(game.thomas.talk>0)){sayOver(game.thomas,m.text,170);game.thomas.listen=Math.min(9,2.5+m.text.length*.06);if(q)game.thomas.listenTo=q}}/* his lines to another player: a bubble over his head, he looks at them (your own close-up chat wins) */
  if(m.t==='island_name'&&game.island){game.island.name=m.name;const d=DB.islands()[game.island.code];if(d){d.name=m.name;DB.putIsland(d)}renderHUD();toast('The island is now called '+m.name)}
  if(m.t==='mail'){toast((m.from||'A friend')+' sent you mail!'+(mailbox&&!mailbox.off?' Check your mailbox.':' It\'ll be waiting in your mailbox once you have a house.'));checkMail()}
  if(m.t==='lv'){const b=who(m.id);if(b){b.level=m.level;b.xp=0;renderHUD()}}
  onWorld(m)}
};
function netAdd(p,quiet){if(game.party.some(q=>q.id===p.id))return;const b={id:p.id,slot:p.s,vx:0,vz:0,t0:performance.now(),name:p.name,home:p.home||'',app:p.app&&p.app.skin?p.app:randomApp(),level:p.level||1,xp:Math.min(100,(p.xp||0)/need(p.level||1)*100),net:true};
 b.c=buildChar(b.app,b.name);setHeld(b.c,ID_ITEM[p.eq|0]);{const sp=spawnPt();b.pos=new THREE.Vector3(p.x||sp.x,sp.y,p.z||sp.z)}b.tx=b.pos.x;b.tz=b.pos.z;b.tyaw=p.yaw||0;b.c.g.position.copy(b.pos);scene.add(b.c.g);if(p.in){b.inside=true;b.room=p.in;const R0=roomOf(p.in);b.pos.set((p.x||0)+R0.x,R0.y,(p.z||0)+R0.z);b.tx=b.pos.x;b.tz=b.pos.z;b.c.g.position.copy(b.pos);botRoomVis(b)}game.bots.push(b);game.party.push(b)}
// Effects from other players: 1 jump (style), 3 shake tree, 4 hand whack, 5 axe swing (1-3), 6 emote (0 stops), 7 hold item (0 none, 1 sign, 2 axe, 3 camera), 8 map, 9 photo flash, 10 town hall reaction
function netFx(b,k,a){const c=b.c;
 if(k===1&&(!(b.jy>0)||a===1)){b.vy=a===1?8.2:8.5;b.jy=Math.max(b.jy||0,.001);c.air=0;c.jst=a===1?'flip':'kick';c.emote=null}
 if(k===3&&trees[a])shakeTree(trees[a]);
 if(k===4)startAct(c,'whack');
 if(k===5)startAct(c,'axe'+clamp(a,1,3),null);
 if(k===6)c.emote=a>0&&EMOTES[a-1]?{k:EMOTES[a-1],t:0}:null;
 if(k===7)setHeld(c,ID_ITEM[a]||null);
 if(k===8)c.map=a===1;
 if(k===9){c.head.getWorldPosition(V2);for(let i=0;i<4;i++)spark(V2)}
 if(k===10&&REACTS[a-1])react(c,REACTS[a-1]);
 if(k===11){const was=b.room|0;b.room=a>0?a:0;b.inside=b.room>0;if(was!==b.room)b.snap=true;botRoomVis(b)}}
async function joinOnline(code){$('#cErr').textContent='';try{const is=await NET.api('/api/island/'+encodeURIComponent(code));if(!is){if(DB.islands()[code]){const n=DB.islands()[code].name;DB.dropIsland(code);toast(n+' isn\'t there any more');return showTitle()}$('#cErr').textContent='No island has that code. Check it with your friend.';return}NET.connect(is.code,is.name)}
 catch(e){$('#cErr').textContent='Could not reach the island: '+e.message}}

/* ---------- flow ---------- */
function hideGameUI(){cancelPlacing();if(typeof tGhost!=='undefined'&&tGhost)tGhost.g.visible=false;$('#bRot').classList.add('hide');closeMap();toggleBag(false);toggleEmotes(false);['#hud','#side','#act','#tools','#eqChip','#clock','#bubble','#chatBar'].forEach(s=>$(s).classList.add('hide'));for(const s of says)s.d.remove();says.length=0;sticks.L=null;$('#stickL').classList.add('hide')}
function startPlay(){game.mode='play';checkMail();['#hud','#side','#tools','#clock'].forEach(s=>$(s).classList.remove('hide'));renderHUD();renderEq();if(game.P.eq==='sign')startPlacing(true)}
const signedIn=()=>NET.on?!!(NET.token&&game.P.username):!!game.P.username;
/* an old page left open on a phone (hamilton's playtest: a friend had no bridges and an empty Thomas home) checks for a newer version:
   on the title screen it reloads at once, during play it says so once */
const MY_VER=(()=>{const e=document.getElementById('ver');return e?e.textContent.trim():''})();let verTold=false;
function verCheck(){if(!NET.on||!MY_VER)return;fetch('/?vc='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>{const m=/<div id="ver">([^<]*)/.exec(t||'');if(!m||m[1].trim()===MY_VER)return;
 if(game.mode==='title'&&!rowing)location.reload();else if(!verTold){verTold=true;toast('A new version of Tidehollow is ready. Leave the island to update.')}}).catch(()=>{})}
setInterval(verCheck,5*60000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')verCheck()});
function showTitle(){game.mode='title';setTimeout(verCheck,300);rowFree();hideGameUI();$('#title').classList.remove('hide');$('#gid').textContent=NET.on?'':'(offline demo)';
 if(!game.island){if(!loadTitleTown())loadIsland({code:'DEMO',name:'',seed:hash('demo'+Date.now()%7),items:[],title:true},true);shotsMake()}
 ['#tNew','#tJoin','#tAcct'].forEach(s=>$(s).classList.add('hide'));
 if(!signedIn())return showAcct();
 $('#tMain').classList.remove('hide');$('#acctName').textContent=game.P.username;
 const all=DB.islands(),mine=Object.values(all).sort((a,b)=>(b.last||b.created)-(a.last||a.created)).slice(0,4);
 $('#recentWrap').classList.toggle('hide',!mine.length);$('#recent').innerHTML=mine.map(i=>`<div class="irow"><button data-code="${esc(i.code)}"><span>${esc(i.name)}</span><small class="live" data-live="${esc(i.code)}">${NET.on?'–':'0'}/4</small></button><button class="idel" data-del="${esc(i.code)}" aria-label="Delete ${esc(i.name)}" title="Delete">${TRASH_SVG}</button></div>`).join('');liveCounts(mine.map(i=>i.code))}
const TRASH_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/></svg>';
/* how many players are on each island right now */
async function liveCounts(codes){if(!NET.on||!codes.length)return;try{const r=await NET.api('/api/islands/live',{codes});for(const c of codes){const el=document.querySelector(`[data-live="${c}"]`);if(el)el.textContent=(r.live[c]|0)+'/'+(r.max||4)}}catch(e){}}
/* trash: your own island is deleted for everyone (kept in an admin-only archive); someone else's just leaves your list */
let delCode=null;
let delFn=null;function openDelBox(o){delCode=null;delFn=o.fn;$('#dTitle').textContent=o.title;$('#dWarn').classList.remove('hide');$('#dWarn').textContent=o.warn;$('#dTxt').classList.add('hide');$('#dGo').textContent=o.go;$('#dErr').textContent='';$('#dGo').disabled=false;openModal('mDel')}
function askDelete(code){const i=DB.islands()[code];if(!i)return;delCode=code;delFn=null;$('#dWarn').innerHTML='<b>This can\'t be undone.</b> <span id="dWarnName"></span> will be deleted for everyone: every house, and everything built or left there, goes with it. Anyone on the island right now is sent home, and nobody can visit it again, even with the code.';const own=i.owner&&(i.owner===NET.pid||i.owner===game.P.id);$('#dTitle').textContent=(own?'Delete ':'Remove ')+i.name+'?';
 $('#dWarn').classList.toggle('hide',!own);$('#dTxt').classList.toggle('hide',own);$('#dTxt').textContent=own?'':'It disappears from your list, but the island stays. You can come back any time with its code.';$('#dWarnName').textContent=i.name;$('#dGo').textContent=own?'Delete forever':'Remove';$('#dErr').textContent='';$('#dGo').disabled=false;openModal('mDel')}
$('#dKeep').onclick=()=>{delCode=null;delFn=null;closeModals()};
$('#dGo').onclick=async()=>{if(delFn){const f=delFn;delFn=null;closeModals();f();return}const code=delCode,i=code&&DB.islands()[code];if(!i)return closeModals();const own=i.owner&&(i.owner===NET.pid||i.owner===game.P.id);
 if(own&&NET.on){$('#dGo').disabled=true;try{await NET.api('/api/island/'+encodeURIComponent(code)+'/delete',{token:NET.token})}catch(e){$('#dGo').disabled=false;
  if(e.message==='not_mayor'){DB.dropIsland(code);closeModals();toast('Only the mayor can delete '+i.name+'. It\'s off your list.');return showTitle()}
  $('#dErr').textContent=e.message==='sheet_update_needed'?'Deleting islands isn\'t switched on yet. Try again later.':'Could not delete it: '+e.message;return}}
 DB.dropIsland(code);delCode=null;closeModals();toast(own?i.name+' was deleted':i.name+' is off your list');showTitle()};
// Account first: nobody reaches the island menu without one.
function showAcct(){$('#tMain').classList.add('hide');$('#tAcct').classList.remove('hide');$('#aErr').textContent='';
 const google=NET.on&&NET.gcid&&!NET.token;
 $('#gWrap').classList.toggle('hide',!google);$('#aNameWrap').classList.toggle('hide',!!google);
 $('#aTitle').textContent=NET.token?'Pick a username':'Create your account';
 $('#aTxt').textContent=google?'Sign in with Google to keep your character and islands safe. You pick a username next.':'Pick a username. Friends see it above your head, and you can change it later from your passport.';
 $('#bAcct').textContent=NET.token?'Continue':'Create account';$('#aName').value=game.P.username&&game.P.username.trim()?game.P.username:'';
 if(google)loadGoogle()}
function loadGoogle(){if(window.google&&google.accounts&&google.accounts.id)return renderGoogle();if(loadGoogle.busy)return;loadGoogle.busy=true;
 const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=()=>{loadGoogle.busy=false;renderGoogle()};
 sc.onerror=()=>{loadGoogle.busy=false;$('#aErr').textContent='Google sign-in could not load. Check your connection and try again.'};document.head.appendChild(sc)}
function renderGoogle(){google.accounts.id.initialize({client_id:NET.gcid,callback:async r=>{$('#aErr').textContent='Signing in…';
  try{NET.startSession(await NET.api('/api/auth',{credential:r.credential}));$('#aErr').textContent='';showTitle()}catch(e){$('#aErr').textContent='Sign-in did not work: '+e.message}}});
 $('#gBtn').innerHTML='';google.accounts.id.renderButton($('#gBtn'),{theme:'filled_blue',size:'large',shape:'pill',text:'continue_with',width:260})}
$('#aName').addEventListener('input',e=>{const v=e.target.value.replace(/[^\w ]/g,'').slice(0,14);if(v!==e.target.value)e.target.value=v});
$('#aName').addEventListener('keydown',e=>{if(e.key==='Enter')$('#bAcct').click()});
$('#bAcct').onclick=async()=>{const u=$('#aName').value.trim();if(u.length<2){$('#aErr').textContent='Usernames need at least 2 letters or numbers.';return}
 const b=$('#bAcct');b.disabled=true;$('#aErr').textContent='';
 try{if(NET.on){if(!NET.token)NET.startSession(await NET.api('/api/login',{guest_id:game.P.id}));await NET.api('/api/profile',{token:NET.token,username:u,app:game.P.app})}
  game.P.username=u;NET.saveSess();DB.savePlayer(game.P,'account');$('#aName').blur();showTitle()}
 catch(e){$('#aErr').textContent='Could not create the account: '+e.message}finally{b.disabled=false}};
$('#bOut').onclick=()=>{NET.signOut();showTitle()};
/* loading an island: one tap only, and the button says Rowing… until you're there (hamilton) */
let rowing=false;function rowLock(b){rowing=true;b.dataset.txt=b.dataset.txt||b.innerHTML;b.classList.add('rowing');b.innerHTML='<span>Rowing…</span>';$$('#recent button,#bGo').forEach(x=>x.disabled=true)}
function rowFree(){rowing=false;$$('#recent button,#bGo').forEach(x=>{x.disabled=false;x.classList.remove('rowing');if(x.dataset.txt){x.innerHTML=x.dataset.txt;x.removeAttribute('data-txt')}})}
function rowGo(b,fn){if(rowing)return;rowLock(b);Promise.resolve().then(fn).catch(()=>{}).finally(()=>{if(game.mode==='title'&&!NET.ws)rowFree();else setTimeout(()=>{if(game.mode==='title')rowFree()},6000)})}
$('#recent').addEventListener('click',e=>{if(rowing)return;const d=e.target.closest('[data-del]');if(d){askDelete(d.dataset.del);return}const b=e.target.closest('[data-code]');if(!b)return;const c=b.dataset.code;rowGo(b,()=>NET.on?joinOnline(c):enter(DB.getIsland(c),false))});
$('#bNew').onclick=()=>{$('#tMain').classList.add('hide');$('#tNew').classList.remove('hide');$('#iName').value=islandName(Math.random)};
$('#bDice').onclick=()=>{$('#iName').value=islandName(Math.random)};
$('#bJoin').onclick=()=>{$('#tMain').classList.add('hide');$('#tJoin').classList.remove('hide');$('#cErr').textContent='';$('#iCode').value=''};
$$('[data-back]').forEach(b=>b.onclick=()=>{['#tNew','#tJoin'].forEach(s=>$(s).classList.add('hide'));$('#tMain').classList.remove('hide')});
$('#bCreate').onclick=async()=>{const n=$('#iName').value.trim().slice(0,20)||islandName(Math.random);
 if(!NET.on)return enter(DB.createIsland(n,game.P.id),false);
 const b=$('#bCreate');b.disabled=true;b.textContent='Setting sail…';
 try{const r=await NET.api('/api/island',{name:n,token:NET.token});DB.putIsland({code:r.island_code,name:r.name,seed:r.seed,owner:NET.pid,created:Date.now(),items:[]});NET.connect(r.island_code,r.name)}
 catch(e){toast('Could not create the island: '+e.message)}finally{b.disabled=false;b.textContent='Set sail'}};
$('#iCode').addEventListener('input',e=>{let v=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);if(v.length>4)v=v.slice(0,4)+'-'+v.slice(4);e.target.value=v});
$('#bGo').onclick=()=>{const code=$('#iCode').value;if(!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)){$('#cErr').textContent='Codes look like ABCD-1234 (8 letters or numbers).';return}
 if(NET.on)return rowGo($('#bGo'),()=>joinOnline(code));
 let is=DB.getIsland(code);let join=true;
 if(!is){const r=mulberry(hash(code));is={code,name:islandName(r),seed:hash(code),owner:'remote',created:Date.now(),items:[],remote:true};DB.putIsland(is)}
 else if(is.owner===game.P.id)join=false;enter(is,join)};
/* each island has its own kit: arriving somewhere new means empty pockets and meeting Thomas again; level and looks come with you */
const KIT_KEYS=['inv','pack','packInv','eq','metThomas','gotKit','thomasQ','newI'];
function switchKit(code){if(!code||game.P.kitCode===code)return;game.P.kits=game.P.kits||{};
 if(game.P.kitCode){const k={};for(const n of KIT_KEYS)k[n]=game.P[n]===undefined?null:JSON.parse(JSON.stringify(game.P[n]));game.P.kits[game.P.kitCode]=k}
 const k=game.P.kitCode?game.P.kits[code]:null;/* first time after this update: what you're carrying stays with the island you're on now */
 if(game.P.kitCode){if(k)for(const n of KIT_KEYS)game.P[n]=k[n];else{game.P.inv=Array(INV_N).fill(null);game.P.pack=null;game.P.packInv=null;game.P.eq=null;game.P.metThomas=false;game.P.gotKit=false;game.P.thomasQ=[]}}
 if(!Array.isArray(game.P.inv)||game.P.inv.length!==INV_N)game.P.inv=Array(INV_N).fill(null);game.P.kitCode=code;game.P.app.pack=game.P.pack||null;game.P.newI=game.P.newI||[];invSnap=null;store.set('th_player',game.P);renderBag();renderBagIcon()}
/* ---------- the town on the title screen (hamilton 2026-12-08) ----------
   The last island you played is kept on this phone (th_town: seed, homes, town hall, dock, ground, trees, fence, objects),
   so the menu shows YOUR town straight away, with no network. The camera cuts between a few slow shots, like a film. */
function cacheTown(){if(!game.island||game.island.title||game.island.code==='DEMO'||game.mode==='title'||game.indoor)return;
 try{store.set('th_town',{v:1,code:game.island.code,name:game.island.name,seed:game.island.seed,owner:roles.owner,members:Object.values(roles.members||{}),civic:{...game.civic,notes:[],ground:civicGround(),trees:treeEd,fence:Object.fromEntries(fenceMap)},at:Date.now()})}catch(e){}}
setInterval(()=>{if(game.mode==='play')cacheTown()},20000);
function loadTitleTown(){const tw=store.get('th_town',null);if(!tw||tw.seed==null)return false;
 try{loadIsland({code:tw.code,name:tw.name,seed:tw.seed,items:[],title:true},true);setRoles(tw.owner,tw.members||[]);setCivic(tw.civic||{});return true}catch(e){console.warn('title town',e);return false}}
const SH={list:[],i:0,t:0,len:6};
/* is the view from (ax,az) to the subject (bx,bz) free of trees and buildings? the last few metres (the subject itself) don't count */
function shotClear(ax,az,bx,bz,near){const d=Math.hypot(bx-ax,bz-az);if(isSwim(ax,az)&&groundY(ax,az)<-3)return true;
 for(let i=0;i<=12;i++){const u=i/12,x=ax+(bx-ax)*u,z=az+(bz-az)*u;if(d*(1-u)<near)break;for(const c of colliders){if(c.r>3)continue;if(Math.hypot(c.x-x,c.z-z)<c.r+(i<3?(c.g&&!c.obj?1.7:.6):.6))return false/* a tree's leaves spread past its trunk: keep the lens well clear */}}return true}
/* a shot of a subject at (x,y,z): camera dist d, height h, from direction ang (0 = +z), slow push in with a small arc */
function shotAt(x,y,z,ang,d0,h,near){for(const d of[d0,d0*.75,d0*1.3])for(const k of[0,.35,-.35,.7,-.7,1.05,-1.05]){const a=ang+k,pt=(aa,dd)=>({x:x+Math.sin(aa)*dd,z:z+Math.cos(aa)*dd}),A=pt(a-.13,d+1.2),B=pt(a+.13,d-.6);
  if(!shotClear(A.x,A.z,x,z,near)||!shotClear(B.x,B.z,x,z,near))continue;const gy=(q)=>Math.max(groundY(q.x,q.z),0);
  return{a:[A.x,gy(A)+h,A.z],b:[B.x,gy(B)+h*.92,B.z],l:[x,y,z]}}return null}
function shotsMake(){const L=[];SH.i=0;SH.t=0;if(!game.island){SH.list=L;return}
 L.push({orbit:true,a0:Math.random()*6.28});
 if(dock){const e=dockW(DOCK_L+7,3),e2=dockW(DOCK_L+4.5,-1),l=dockW(2,0);L.push({a:[e.x,2.1,e.z],b:[e2.x,1.8,e2.z],l:[l.x,1.3,l.z]})}
 if(townhall){const s=shotAt(townhall.x,2.4,townhall.z,0,12.5,2.2,5);if(s)L.push(s)}
 for(const h of allHomes().slice(0,6)){const r=h.rot||0,s=shotAt(h.x+Math.sin(r)*1.2,1.7,h.z+Math.cos(r)*1.2,r+.3,8.5,1.7,3.5);if(s)L.push(s)}
 for(const o of objList.slice(0,8)){const d=o.d;if(d.k==='fountain'){const s=shotAt(d.x,1,d.z,Math.random()*6.28,8,1.8,2.5);if(s)L.push(s)}
  else if(d.k==='bridge'){const r=d.rot||0,s=shotAt(d.x,1,d.z,r,9,1.3,4);if(s)L.push(s)}}
 /* one wide shot, then the close ones in a shuffled order */
 const rest=L.slice(1);for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
 SH.list=[L[0],...rest]}
function titleCam(dt){if(!game.island||!SH.list.length)return false;{const w=gW(),h=gH();if(w>h*1.2)cam.setViewOffset(w,h,w*.2,0,w,h)}/* the menu card covers the right side: the picture slides so the subject sits on the left */SH.t+=Math.min(dt,.1);const sh=SH.list[SH.i%SH.list.length],len=sh.orbit?SH.len*1.4:SH.len;
 if(SH.t>len){SH.t=0;SH.i++;return titleCam(0)}
 const u=SH.t/len,e=u*u*(3-2*u)*.4+u*.6;/* mostly even, a little ease at the ends */
 if(sh.orbit){const a=sh.a0+u*.5;cam.position.set(Math.cos(a)*52,26-u*3,Math.sin(a)*52);cam.lookAt(0,1,0);return true}
 cam.position.set(sh.a[0]+(sh.b[0]-sh.a[0])*e,sh.a[1]+(sh.b[1]-sh.a[1])*e,sh.a[2]+(sh.b[2]-sh.a[2])*e);cam.lookAt(sh.l[0],sh.l[1],sh.l[2]);return true}
function loadIsland(is,demo){if(game.indoor)leaveHome(true,true);if(!demo)switchKit(is.code);game.island=is;cancelPlacing();buildIsland(is.seed);makeThomas(is.seed);loadSigns(is.items);for(const b of game.bots)scene.remove(b.c.g);game.bots=[];game.party=[]}
function enter(is,joining){$('#title').classList.add('hide');is.last=Date.now();DB.putIsland(is);loadIsland(is);
 if(joining){const r=mulberry(hash(is.code)+1);addBot(pick(r,FRIENDS),randomApp(r),true);game.party[0].joined-=99999}
 game.party.push({id:game.P.id,you:true,joined:Date.now()});DB.session(is.code,'join',game.P.username||'new player');
 setRoles(is.owner==='remote'?'remote':is.owner||game.P.id,is.members?Object.values(is.members):[]);setCivic(is.civic||{});
 if(joining)setTimeout(()=>toast(game.party[0].name+' is hosting. Say hi!'),400);
 makeMe();
 if(!game.P.visited[is.code]||!game.P.username)intro();else{toSpawn();toast('Back on '+is.name);startPlay()}}
function leaveIsland(){cacheTown();endHallLocal(true);for(const k of['house','townhall']){const i=game.P.inv.indexOf(k);if(i>=0)game.P.inv[i]=null}if(game.P.eq){game.P.eq=null;store.set('th_player',game.P)}if(NET.on){NET.statT=0;NET.stats();NET.close();game.island.last=Date.now();DB.putIsland({...game.island,items:[]});game.island=null;game.hostId=null;if(game.me){scene.remove(game.me.c.g);game.me=null}for(const b of game.bots)scene.remove(b.c.g);game.bots=[];game.party=[];return showTitle()}const others=game.party.filter(p=>!p.you);DB.session(game.island.code,'leave',game.P.username);
 if(!others.length)DB.op('Islands','snapshot',{island_code:game.island.code,players_online:0});
 save('leave',true);game.island.last=Date.now();DB.putIsland(game.island);game.island=null;if(game.me){scene.remove(game.me.c.g);game.me=null}showTitle()}

/* ---------- intro: waking up ---------- */
let introT=0;
function intro(){game.mode='intro';introT=0;hideGameUI();game.me.pos.set(wake.x,0,wake.y);game.me.yaw=Math.atan2(-wake.x,-wake.y);game.me.c.g.position.copy(game.me.pos);game.me.c.g.rotation.set(-Math.PI/2,game.me.yaw,0,'YXZ');
 $('#lids').classList.remove('hide');$('#skip').classList.remove('hide');setLids(0)}
function setLids(o){$('#lids').style.background=o<=0?'#2a1830':`radial-gradient(ellipse ${70+o*90}% ${o*130}% at 50% 50%,transparent 0 92%,#2a1830 100%)`}
function updateIntro(dt){introT+=dt;const t=introT;
 const lid=t<1?0:t<1.6?(t-1)/.6*.45:t<1.9?.45-(t-1.6)/.3*.45:t<2.3?0:t<3.1?(t-2.3)/.8:1;setLids(Math.min(1,lid));
 const say=$('#say');if(t>3.2&&t<5.4){say.textContent=t<4.3?'Mmm… waves?':'Where… am I?';say.classList.remove('hide')}else say.classList.add('hide');
 const up=clamp((t-5.4)/1,0,1),e=up*up*(3-2*up);
 game.me.c.g.rotation.set(-Math.PI/2*(1-e),game.me.yaw,0,'YXZ');game.me.c.g.position.set(game.me.pos.x,.3*(1-e)+Math.sin(e*Math.PI)*.4,game.me.pos.z);
 if(t<5.4){const fx=-Math.sin(game.me.yaw),fz=-Math.cos(game.me.yaw);cam.position.set(game.me.pos.x+fx*.5,4+t*.15,game.me.pos.z+fz*.5);cam.up.set(fx,0,fz);cam.lookAt(game.me.pos.x+fx*.9,0,game.me.pos.z+fz*.9)}else cam.up.set(0,1,0)
 if(t>6.6)finishIntro()}
function finishIntro(){cam.up.set(0,1,0);$('#lids').classList.add('hide');$('#skip').classList.add('hide');$('#say').classList.add('hide');game.me.c.g.rotation.set(0,0,0);game.me.c.g.position.copy(game.me.pos);openCustom(true)}
$('#skip').onclick=()=>{if(game.mode==='intro')finishIntro()};

/* ---------- island map ---------- */
// Pull out a paper map: the camera moves in over your shoulder and the map shows the island, signs, Thomas and everyone here. Walking puts it away.
const MAPW=1.12,MAPH=.8,MW=768,MH=548,MK=4/3;const mapLook={x:0,y:0,on:false,k:0};let mapOpen=false,mapBaseCv=null,mapBaseKey='',mapT=0,mapV=0;/* mapV: bumped whenever ground, trees or buildings change, so the paper map redraws */
const mapCv=document.createElement('canvas');mapCv.width=MW*MK;mapCv.height=MH*MK;const mapTex=new THREE.CanvasTexture(mapCv);mapTex.anisotropy=8;
function mapMesh(c){const g=new THREE.Group(),piv=new THREE.Group();piv.rotation.y=Math.PI;g.add(piv);const tilt=new THREE.Group();tilt.rotation.x=-.55;piv.add(tilt);
 const paper=new THREE.Group();tilt.add(paper);
 const f=new THREE.Mesh(new THREE.PlaneGeometry(MAPW,MAPH),new THREE.MeshBasicMaterial({map:mapTex}));paper.add(f);
 const b=new THREE.Mesh(new THREE.PlaneGeometry(MAPW,MAPH),tm('#e3c98f'));b.rotation.y=Math.PI;b.position.z=-.002;paper.add(b);
 const rolls=[-1,1].map(s=>{const r=mesh(new THREE.CylinderGeometry(.035,.035,MAPH+.04,10),tm('#d9b779'));r.position.x=s*MAPW/2;tilt.add(r);return r});
 g.userData={paper,rolls,face:f};g.visible=false;c.g.add(g);return g}
function mapTool(){if(game.mode!=='play'||!game.me||game.paused)return;if(game.indoor){toast('Your map only works outdoors');return}if(!mapOpen&&!game.P.inv.includes('map')){toast('Your map isn\'t in your backpack');return}mapOpen?closeMap():openMap()}
function openMap(){if(mapOpen||game.mode!=='play'||!game.me||game.me.c.swim||game.me.jy>0)return;if(game.P.eq==='camera')equip(null);toggleBag(false);toggleEmotes(false);stopEmote();if(game.P.eq==='sign')equip(null);
 if(game.thomas&&game.thomas.talk>0){game.thomas.talk=0;$('#bubble').classList.add('hide')}mapOpen=true;game.me.c.map=true;mapT=0;renderEq();mapLook.x=mapLook.y=0;mapLook.on=false;mapLook.k=0;drawMap();NET.fx(8,1)}
function closeMap(){if(!mapOpen)return;mapOpen=false;renderEq();if(game.me){game.me.c.map=false;game.me.c.head.visible=true}NET.fx(8,0)}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||game.mode!=='play'||game.paused)return;
 if(e.code==='KeyM'){e.stopImmediatePropagation();mapTool()}else if(e.code==='Escape'&&mapOpen){e.stopImmediatePropagation();closeMap()}},true);
const MS=5.15,MCX=MW/2,MCY=MH/2+16,mX=x=>MCX+x*MS,mY=z=>MCY+z*MS;
function mapFont(px,w){return(w||700)+' '+px+'px '+getComputedStyle(document.body).fontFamily}
function islandPath(x,r){x.beginPath();for(let i=0;i<=120;i++){const a=i/120*Math.PI*2,R=r*shapeF(a);i?x.lineTo(mX(Math.cos(a)*R),mY(Math.sin(a)*R)):x.moveTo(mX(Math.cos(a)*R),mY(Math.sin(a)*R))}x.closePath()}
function mapBase(){const key=(game.island&&game.island.seed)+'|'+mapV+'|'+signs.length+'|'+signs.map(g=>g.x.toFixed(1)).join();if(mapBaseCv&&key===mapBaseKey)return mapBaseCv;mapBaseKey=key;
 const cv=mapBaseCv||document.createElement('canvas');cv.width=MW;cv.height=MH;const x=cv.getContext('2d'),rr=mulberry(7);
 x.fillStyle='#f3e2b8';x.fillRect(0,0,MW,MH);for(let i=0;i<900;i++){x.fillStyle=`rgba(${rr()<.5?'120,80,30':'255,255,255'},${.03+rr()*.06})`;x.fillRect(rr()*MW,rr()*MH,1+rr()*3,1+rr()*3)}
 // sea, with the swimmable shallows a paler band
 x.save();x.beginPath();x.roundRect?x.roundRect(22,22,MW-44,MH-44,18):x.rect(22,22,MW-44,MH-44);x.clip();x.fillStyle='#8fd8e2';x.fillRect(0,0,MW,MH);
 x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=2;for(let i=0;i<46;i++){const px=40+rr()*(MW-80),py=40+rr()*(MH-80);if(Math.hypot(px-MCX,py-MCY)<SWIM_MAX*MS*1.18)continue;x.beginPath();x.arc(px,py,7,Math.PI*1.15,Math.PI*1.85);x.arc(px+12,py,7,Math.PI*1.15,Math.PI*1.85);x.stroke()}
 islandPath(x,SWIM_MAX);x.fillStyle='#b5e9ee';x.fill();x.setLineDash([6,6]);x.strokeStyle='rgba(58,35,66,.35)';x.lineWidth=1.5;x.stroke();x.setLineDash([]);
 islandPath(x,37);x.fillStyle='#ffe1a0';x.fill();x.strokeStyle='#3a2342';x.lineWidth=2.5;x.stroke();
 islandPath(x,28.6);x.fillStyle='#d9b779';x.fill();islandPath(x,28);x.fillStyle='#7fd86a';x.fill();
 // painted ground: paths, cobbles and re-turfed grass or sand, cell by cell
 const GC={path:'#b98a5e',cobble:'#b9b3ab',grass:'#7fd86a',sand:'#ffe1a0',water:'#b5e9ee'};
 for(const[key,v]of gOv){const c=GC[v];if(!c||v==='water')continue;const[gx,gz]=key.split(',').map(Number);x.fillStyle=c;x.fillRect(Math.floor(mX(gx)),Math.floor(mY(gz)),Math.ceil(MS)+1,Math.ceil(MS)+1)}
 /* ponds: sample the carved ground, so the map shows the real rounded shoreline */
 {const seen=new Set();x.fillStyle=GC.water;for(const[key,v]of gOv){if(v!=='water')continue;const[gx,gz]=key.split(',').map(Number);for(let qz=gz-2;qz<gz+3;qz+=.25)for(let qx=gx-2;qx<gx+3;qx+=.25){const sk=qx+','+qz;if(seen.has(sk))continue;seen.add(sk);if(landY(qx+.125,qz+.125)<-.45)x.fillRect(mX(qx),mY(qz),MS/4+.6,MS/4+.6)}}}
 for(const[key,v]of gOv){if(v!=='cobble')continue;const[gx,gz]=key.split(',').map(Number);x.fillStyle='rgba(58,35,66,.28)';x.fillRect(mX(gx+.2),mY(gz+.25),1.6,1.6);x.fillRect(mX(gx+.65),mY(gz+.6),1.6,1.6)}
 // dock
 if(dock){x.save();x.translate(mX(dock.x),mY(dock.z));x.rotate(-dock.rot);x.fillStyle='#c98d5a';x.strokeStyle='#3a2342';x.lineWidth=2;x.fillRect(0,-1.5*MS,DOCK_L*MS,3*MS);x.strokeRect(0,-1.5*MS,DOCK_L*MS,3*MS);
  for(let u=1.1;u<DOCK_L;u+=1.1){x.beginPath();x.moveTo(u*MS,-1.5*MS);x.lineTo(u*MS,1.5*MS);x.lineWidth=1;x.stroke()}x.restore()}
 // the town hall and everyone's homes, in their own colours
 const bld=(cx,cz,rot,w,d,fill,roof,ridge)=>{x.save();x.translate(mX(cx),mY(cz));x.rotate(-rot);x.scale(1.5,1.5);x.strokeStyle='#3a2342';x.lineWidth=2;
  x.fillStyle=fill;x.fillRect(-w/2*MS,-d/2*MS,w*MS,d*MS);x.strokeRect(-w/2*MS,-d/2*MS,w*MS,d*MS);
  const rw=(w-.5)*MS/2,rd=(d-.5)*MS/2;x.fillStyle=roof;x.fillRect(-rw,-rd,rw*2,rd*2);x.lineWidth=1.5;x.strokeRect(-rw,-rd,rw*2,rd*2);x.beginPath();
  if(ridge){x.moveTo(-rw,0);x.lineTo(rw,0)}else{x.moveTo(-rw,-rd);x.lineTo(rw,rd);x.moveTo(rw,-rd);x.lineTo(-rw,rd)}x.stroke();
  x.fillStyle='#8b5a3c';x.fillRect(-2.5,d/2*MS-1,5,3.5);x.restore()};
 if(game.civic.th)bld(game.civic.th.x,game.civic.th.z,0,7,3.2,'#ffffff','#5b8def',true);
 for(const id in npcHouses){const h=npcHouses[id];bld(h.x,h.z,h.rot||0,3.4,2.8,h.wall,h.roof,false)}
 for(const id in houses){const h=houses[id];bld(h.x,h.z,h.rot||0,3.4,2.8,vacantHome(id)?'#d9d2c4':(h.wall||'#fff1d0'),vacantHome(id)?'#a59c8c':h.roof||'#ff7a6b',false)}
 // trees and palms
 for(const t of trees){const px=mX(t.x),py=mY(t.z),palm=!!t.palm;x.lineWidth=2;x.strokeStyle='#3a2342';
  if(palm){x.fillStyle='#4cc46a';x.beginPath();for(let i=0;i<10;i++){const a=i/10*Math.PI*2,r=i%2?3:8;x.lineTo(px+Math.cos(a)*r,py+Math.sin(a)*r)}x.closePath();x.fill();x.stroke()}
  else{x.fillStyle='#2e9e5b';x.beginPath();x.arc(px,py,7,0,7);x.fill();x.stroke();x.fillStyle='rgba(255,255,255,.35)';x.beginPath();x.arc(px-2,py-2,2.5,0,7);x.fill()}}
 // signs
 for(const g of signs){const px=mX(g.x),py=mY(g.z);x.fillStyle='#e9c48a';x.strokeStyle='#3a2342';x.lineWidth=2;x.fillRect(px-6,py-5,12,8);x.strokeRect(px-6,py-5,12,8);x.beginPath();x.moveTo(px,py+3);x.lineTo(px,py+8);x.stroke()}
 x.restore();
 // frame, title ribbon and compass
 x.strokeStyle='#3a2342';x.lineWidth=3;x.beginPath();x.roundRect?x.roundRect(22,22,MW-44,MH-44,18):x.rect(22,22,MW-44,MH-44);x.stroke();
 x.strokeStyle='rgba(58,35,66,.35)';x.lineWidth=1.5;x.strokeRect(12,12,MW-24,MH-24);
 const nm=(game.island&&game.island.name)||'Your island';x.font=mapFont(24,800);const tw=x.measureText(nm).width+48;x.fillStyle='#fff7e6';x.strokeStyle='#3a2342';x.lineWidth=3;
 x.beginPath();x.moveTo(MCX-tw/2,8);x.lineTo(MCX+tw/2,8);x.lineTo(MCX+tw/2-10,26);x.lineTo(MCX+tw/2,44);x.lineTo(MCX-tw/2,44);x.lineTo(MCX-tw/2+10,26);x.closePath();x.fill();x.stroke();
 x.fillStyle='#3a2342';x.textAlign='center';x.textBaseline='middle';x.fillText(nm,MCX,27);
 const cx=MW-72,cy=86;x.fillStyle='#fff7e6';x.beginPath();x.arc(cx,cy,26,0,7);x.fill();x.stroke();x.fillStyle='#e8505b';x.beginPath();x.moveTo(cx,cy-20);x.lineTo(cx+7,cy);x.lineTo(cx-7,cy);x.closePath();x.fill();
 x.fillStyle='#3a2342';x.beginPath();x.moveTo(cx,cy+20);x.lineTo(cx+7,cy);x.lineTo(cx-7,cy);x.closePath();x.fill();x.font=mapFont(14,800);x.fillText('N',cx,cy-34+4);
 return cv}
function mapPin(x,px,py,col,label,big){x.save();x.translate(px,py);const r=big?11:8;
 if(big){const k=(game.T*1.4)%1;x.strokeStyle=`rgba(232,80,91,${1-k})`;x.lineWidth=3;x.beginPath();x.arc(0,0,r+4+k*14,0,7);x.stroke()}
 x.fillStyle=col;x.strokeStyle='#3a2342';x.lineWidth=3;x.beginPath();x.arc(0,0,r,0,7);x.fill();x.stroke();
 x.font=mapFont(big?17:15,800);const w=x.measureText(label).width+14;x.fillStyle='#fff';x.lineWidth=2.5;x.beginPath();x.roundRect?x.roundRect(-w/2,-r-30,w,22,8):x.rect(-w/2,-r-30,w,22);x.fill();x.stroke();
 x.fillStyle='#3a2342';x.textAlign='center';x.textBaseline='middle';x.fillText(label,0,-r-19);x.restore()}
function drawMap(){const x=mapCv.getContext('2d');x.setTransform(MK,0,0,MK,0,0);x.drawImage(mapBase(),0,0);
 const cl=(v,a,b)=>clamp(v,a,b),pin=(p,c,l,b)=>mapPin(x,cl(mX(p.x),40,MW-40),cl(mY(p.z),56,MH-40),c,l,b);
 if(game.thomas){const p=game.thomas.pos,px=mX(p.x),py=mY(p.z);x.fillStyle='#f4a04f';x.strokeStyle='#3a2342';x.lineWidth=2.5;x.beginPath();x.moveTo(px-8,py-4);x.lineTo(px-6,py-14);x.lineTo(px-1,py-7);x.lineTo(px+1,py-7);x.lineTo(px+6,py-14);x.lineTo(px+8,py-4);x.arc(px,py,8.5,0,Math.PI);x.closePath();x.fill();x.stroke();
  x.font=mapFont(13,800);x.fillStyle='#3a2342';x.textAlign='center';x.fillText('Thomas',px,py+22)}
 for(const b of game.bots)if(b.c&&b.c.g.parent)pin(b.pos,(b.app&&b.app.topC)||'#ffc93c',b.name||'Friend',false);
 if(mark){const px=mX(mark.x),py=mY(mark.z);x.save();x.translate(px,py);x.strokeStyle='#3a2342';x.lineWidth=3;x.fillStyle='#e8505b';
  x.beginPath();x.moveTo(0,0);x.lineTo(0,-30);x.stroke();x.beginPath();x.moveTo(0,-30);x.lineTo(18,-24);x.lineTo(0,-17);x.closePath();x.fill();x.stroke();
  x.fillStyle='rgba(232,80,91,.25)';x.beginPath();x.ellipse(0,0,9,4,0,0,7);x.fill();x.restore()}
 if(game.me){pin(game.me.pos,game.P.app.topC||'#ffc93c','You',true)}
 x.font=mapFont(14,800);x.fillStyle='rgba(58,35,66,.7)';x.textAlign='center';x.textBaseline='middle';x.fillText(mark?'Tap your flag to take it away':'Tap the map to drop a marker',MCX,MH-36);
 mapTex.needsUpdate=true}
/* map marker: tap the paper to plant a flag; an arrow by your feet points the way and it clears when you get there */
let mark=null;const mRay=new THREE.Raycaster(),mNdc=new THREE.Vector2();
function mapTapAt(g){if(!mapOpen||!game.me||!game.me.c.mapG||game.me.c.mapW<.8)return false;mNdc.set(g.x/gW()*2-1,-(g.y/gH())*2+1);mRay.setFromCamera(mNdc,cam);
 const hit=mRay.intersectObject(game.me.c.mapG.userData.face,false)[0];if(!hit||!hit.uv)return false;
 const px=hit.uv.x*MW,py=(1-hit.uv.y)*MH;let x=(px-MCX)/MS,z=(py-MCY)/MS;
 if(mark&&Math.hypot(x-mark.x,z-mark.z)<4){mark=null;toast('Marker removed');drawMap();tapSound();return true}
 const lim=SWIM_MAX*shapeF(Math.atan2(z,x))-.5,d=Math.hypot(x,z);if(d>lim){x*=lim/d;z*=lim/d}
 mark={x,z};drawMap();tapSound();haptic();toast('Marker set! Follow the arrow.');return true}
function updateMarker(){const el=$('#markArrow');if(!mark||!game.me||game.mode!=='play'||mapOpen||game.paused||game.P.eq==='camera'){el.classList.add('hide');return}
 const d=Math.hypot(mark.x-game.me.pos.x,mark.z-game.me.pos.z);if(d<2.2){mark=null;el.classList.add('hide');toast('You made it to your marker!');tapSound();return}
 V.set(game.me.pos.x,game.me.pos.y+.6,game.me.pos.z).project(cam);const sx=(V.x*.5+.5)*gW(),sy=(-V.y*.5+.5)*gH();
 V.set(mark.x,groundY(mark.x,mark.z),mark.z).project(cam);const tx=(V.x*.5+.5)*gW(),ty=(-V.y*.5+.5)*gH();
 const a=Math.atan2(ty-sy,tx-sx),R=Math.min(86,gH()*.2);el.classList.remove('hide');
 el.style.left=(sx+Math.cos(a)*R)+'px';el.style.top=(sy+Math.sin(a)*R)+'px';el.firstChild.style.transform=`rotate(${a}rad)`;el.lastChild.textContent=Math.round(d)+' m'}
function updateMap(dt){if(!game.me)return;const anyOpen=mapOpen||game.bots.some(b=>b.c&&b.c.map);
 if(anyOpen){mapT-=dt;if(mapT<=0){mapT=.12;drawMap()}}
 // over-the-shoulder view: hide your own head and name once the camera is right behind it
 const near=mapOpen&&game.me.c.mapW>.6;game.me.c.head.visible=!near;for(const ch of game.me.c.lower.children)if(!game.me.c.arms.includes(ch))ch.visible=!near;if(game.me.c.tag&&near)game.me.c.tag.visible=false}

/* ---------- camera ---------- */
let camPitch=0,camZoom=1;const camF={x:0,y:0,z:0,vx:0,vz:0,on:false};const CL=new THREE.Vector3(),camT=new THREE.Vector3(),camL=new THREE.Vector3(),QM=new THREE.Quaternion(),V3=new THREE.Vector3(),V4=new THREE.Vector3();
/* talking to Thomas: anything standing between the camera and the two of you turns see-through */
/* see-through: each object eases to .28 opacity over about a third of a second, and back (hamilton: gradual, intentional) */
const fadeOn=new Map(),FADE_LO=.28,FADE_T=.45;
function fadeStart(g){const st={k:0,to:1,ms:[]};g.traverse(o=>{if(!o.isMesh)return;const ol=!!o.userData.isOl,m0=o.material,mk=m=>{const f=m.clone();f.transparent=true;f.depthWrite=false;return f};
 if(!ol)o.material=Array.isArray(m0)?m0.map(mk):mk(m0);else o.visible=false;/* outlines keep their own (shared, live) material and just hide */st.ms.push({o,m0,ol,op:[].concat(m0).map(m=>m.opacity==null?1:m.opacity)})});return st}
function fadeEnd(st){for(const e of st.ms){if(e.ol){e.o.visible=true;continue}[].concat(e.o.material).forEach(m=>m.dispose());e.o.material=e.m0}}
function fadeApply(st){const u=st.k*st.k*(3-2*st.k);for(const e of st.ms){if(e.ol){e.o.visible=false;continue}/* outline hulls can't be half see-through: they'd show as a solid shape through the faded walls */const a=1-(1-FADE_LO)*u;[].concat(e.o.material).forEach((m,i)=>{m.opacity=e.op[i]*a;m.depthWrite=a>.75})}}/* mostly solid: still writes depth, so a building's inside parts never flicker through */
/* placed objects fade too (hamilton): lamps, fountains, bridges (a bridge checks a few spots along its length, and never while you're on it) */
function objCands(){const L=[];for(const o of objList){const d=o.d;if(o.g&&d.k==='lamp')L.push([o.g,d.x,d.z,.75])}return L}/* only tall things fade (hamilton): lamp posts; fountains, bridges and fences stay solid */
function inTheWay(C,T,x,z,r){const dx=T.x-C.x,dz=T.z-C.z,L=dx*dx+dz*dz||1,t=((x-C.x)*dx+(z-C.z)*dz)/L;if(t<=0||t>=.97)return false;return Math.hypot(C.x+dx*t-x,C.z+dz*t-z)<r}
function updateFade(dt){dt=Math.min(.1,dt||.016);const want=new Set();/* anything between the camera and you is see-through, always (hamilton); during a talk, Thomas too */
 if(game.me&&game.mode==='play'){const C=cam.position,talk=!!(game.thomas&&game.thomas.talk>0);
  const cand=[...trees.map(t=>[t.g,t.x,t.z,1.7*((t.g.scale&&t.g.scale.x)||1)]),...allHomes().map(h=>[h.g,h.x,h.z,2.4]),...(townhall?[[townhall.g,townhall.x,townhall.z,4.3]]:[]),...objCands()];
  for(const[g,x,z,r]of cand)if(g&&((talk&&inTheWay(C,game.thomas.pos,x,z,r))||inTheWay(C,game.me.pos,x,z,r)))want.add(g)}
 for(const g of want){let st=fadeOn.get(g);if(!st){st=fadeStart(g);fadeOn.set(g,st)}st.to=1}
 for(const[g,st]of fadeOn){if(!want.has(g))st.to=0;const d=dt/FADE_T;st.k=st.to?Math.min(1,st.k+d):Math.max(0,st.k-d);
  if(!st.to&&st.k<=0||!g.parent){fadeEnd(st);fadeOn.delete(g)}else fadeApply(st)}}
let camSnap=false;/* going in or out of a home cuts straight to the new shot (hamilton: no camera glide) */
function updateCam(dt){updateFade(dt);{const on=!!game.indoor&&game.mode==='play'&&!!game.me&&(game.P.eq==='camera'&&game.me.c.camT>2.1||!!game.me.sit&&!(hall&&hall.phase==='meet'));/* only once you look through the lens, or sit down (the seated camera sees all around) */for(const g of[roomG,hallG])if(g&&g.userData.shut)g.userData.shut.visible=on&&g.parent&&(g===(game.RM===HALLR?hallG:roomG))}{const sh=!game.indoor;if(sun.castShadow!==sh)sun.castShadow=sh}/* no sun shadows inside homes (hamilton: glitchy) */if(game.me&&game.me.sit&&game.mode==='play'&&game.P.eq!=='camera'&&!(hall&&hall.phase==='meet')){seatCam(dt);return}if(game.indoor&&game.me&&game.mode==='play'&&game.P.eq!=='camera'&&!(hall&&hall.phase==='meet')){roomCam(dt);return}
 if(cam.view&&cam.view.enabled&&!(game.thomas&&game.thomas.talk>0)){cam.clearViewOffset();if(game.thomas)game.thomas.camUp=0}/* talk shot shifts the picture down; undo it after */
 if(!Number.isFinite(cam.position.x+cam.position.y+cam.position.z))cam.position.set(0,30,58);/* never let a bad number blank the screen for good */
 if(game.mode==='title'){if(titleCam(dt))return;const a=game.T*.06;camT.set(Math.cos(a)*58,30,Math.sin(a)*58);cam.position.lerp(camT,1-Math.exp(-dt*2));cam.lookAt(0,0,0);return}
 if(game.mode==='intro')return;
 if(hall&&hall.phase==='meet'&&game.mode==='play'&&game.me){hallCam(dt);return}
 if(game.mode==='custom'){const p=game.me.pos,h=game.me.c.h,dist=4.6;const half=dist*Math.tan(cam.fov*Math.PI/360)*cam.aspect;const off=gW()>700?half*.48:half*.42;
  camT.set(p.x,p.y+1.02*h,p.z+dist);camL.set(p.x+off,p.y+.8*h,p.z);cam.position.lerp(camT,1-Math.exp(-dt*5));cam.lookAt(camL);
  if(!dragging())game.me.c.g.rotation.y=lerp(game.me.c.g.rotation.y,cYaw,.1);return}
 // talking to Thomas: swing round to a front shot of him, looking past your shoulder
 if(game.thomas&&game.thomas.talk>0){/* talk shot (hamilton: well composed, no headroom): you and Thomas fill the space from just under the bubble to the bottom of the screen */
  const th=game.thomas,fx=Math.sin(th.talkYaw),fz=Math.cos(th.talkYaw),mx=(th.pos.x+game.me.pos.x)/2,mz=(th.pos.z+game.me.pos.z)/2,gy=Math.min(th.pos.y,game.me.pos.y),bb=$('#bubble');
  const top=bb.classList.contains('hide')?gH()*.18:SAFE_T+16+bb.offsetHeight+18,bot=gH()-Math.max(14,gH()*.04),f=Math.max(.3,(bot-top)/gH()),tn=Math.tan(cam.fov*Math.PI/360);
  const FH=1.98,sep=Math.hypot(th.pos.x-game.me.pos.x,th.pos.z-game.me.pos.z)+1.4,D=Math.max(FH/(f*2*tn),sep/(2*tn*cam.aspect*.8),2.6);
  camT.set(mx+fx*D,gy+FH*.62,mz+fz*D);cam.position.lerp(camT,1-Math.exp(-dt*4));camL.set(mx,gy+FH*.5,mz);cam.lookAt(camL);
  const want=(top+bot)/2-gH()/2;th.camUp=lerp(th.camUp||0,want,Math.min(1,dt*5));cam.setViewOffset(gW(),gH(),0,-th.camUp,gW(),gH());return}
 if(mapOpen&&game.me.c.mapG&&game.me.c.mapW>.35){const f=game.me.c.mapG.userData.face;f.getWorldPosition(camL);V2.set(0,0,1).applyQuaternion(f.getWorldQuaternion(QM));
  const d=(MAPH*.5)/Math.tan(cam.fov*Math.PI/360)/.84,dw=(MAPW*.5)/Math.tan(cam.fov*Math.PI/360)/cam.aspect/.9;mapLook.k=lerp(mapLook.k,mapLook.on?1:0,Math.min(1,dt*4));const q=QM,k=mapLook.k;V3.set(1,0,0).applyQuaternion(q);V4.set(0,1,0).applyQuaternion(q);
  camL.addScaledVector(V3,mapLook.x*MAPW*.3*k).addScaledVector(V4,-mapLook.y*MAPH*.3*k);// look around: pan and lean in closer
  camT.copy(camL).addScaledVector(V2,Math.max(d,dw)*(1-.42*k));
  cam.position.lerp(camT,1-Math.exp(-dt*4.5));cam.lookAt(camL);return}
 if(game.P.eq==='camera'&&game.me&&game.me.c.camT>1.35){game.me.c.head.getWorldPosition(V2);const fx=Math.sin(game.me.yaw),fz=Math.cos(game.me.yaw),cp=Math.cos(camPitch);camT.set(V2.x+fx*.35,V2.y+.05,V2.z+fz*.35);
  const k=game.me.c.camT<2.6?1-Math.exp(-dt*3.2):1-Math.exp(-dt*12);{const tf=baseFov/camZoom;if(Math.abs(cam.fov-tf)>.01){cam.fov=lerp(cam.fov,tf,Math.min(1,dt*8));cam.updateProjectionMatrix()}}
  cam.position.lerp(camT,k);// glides in slowly the first time, then stays locked to the eye
  camL.set(camT.x+fx*6*cp,camT.y+6*Math.sin(camPitch)-.25,camT.z+fz*6*cp);V4.copy(camL);if(game.me.c.camT<2.6){CL.lerp(V4,k)}else CL.copy(V4);cam.lookAt(CL);return}
 CL.copy(game.me?game.me.pos:V4);if(Math.abs(cam.fov-baseFov)>.01){cam.fov=baseFov;cam.updateProjectionMatrix()}
 const p=game.me.pos;const far=cam.aspect<1.4?1.25:1;{/* soft follow: a damped spring trails you a little and eases in and out, leaning slightly ahead of where you run */const F=camF,lx=p.x+(game.me.wx||0)*.2,lz=p.z+(game.me.wz||0)*.2;if(!F.on||Math.hypot(F.x-lx,F.z-lz)>9){F.x=lx;F.z=lz;F.y=p.y;F.vx=F.vz=0;F.on=true}const om=4.5,n=Math.ceil(Math.min(dt,.25)/.02),e=Math.min(dt,.25)/n;for(let i=0;i<n;i++)for(const k of['x','z']){const vk='v'+k,t=k==='x'?lx:lz,acc=om*om*(t-F[k])-2*om*F[vk];F[vk]+=acc*e;F[k]+=F[vk]*e}F.y=lerp(F.y,p.y,1-Math.exp(-dt*3))}camF.top=lerp(camF.top||0,hp||placing||pmOn()?1:0,1-Math.exp(-dt*4));const tp=camF.top;/* placing a house or object: ease up to the old high angle so you can see the ground grid */camT.set(camF.x,camF.y+lerp(6.5,11.5,tp)*far,camF.z+lerp(10.5,8.6,tp)*far);camL.set(camF.x,camF.y+.6*tp,camF.z);camMods(dt,far,tp);cam.position.lerp(camT,camSnap?1:1-Math.exp(-dt*10));camSnap=false;/* lower, looking across the island (hamilton's tuning, 2026-12-06) */
 if(camShake>0){camShake-=dt;const k=camShake*.9;camL.x+=(Math.random()-.5)*k;camL.y+=(Math.random()-.5)*k}cam.lookAt(camL)}
const dragging=()=>false;

/* ---------- loop ---------- */
const clock=new THREE.Clock();
const PERF={acc:0,n:0,good:0};
/* adaptive resolution (efficiency pass): every 2 s look at the frame time; slow (under ~40 fps) steps the pixel ratio down a notch, steady 55+ fps for 10 s steps it back up */
function perfTick(raw){if(document.hidden||raw>.25)return;PERF.acc+=raw;PERF.n++;if(PERF.acc<2)return;const ft=PERF.acc/PERF.n;PERF.acc=0;PERF.n=0;
 if(ft>.025&&prNow>1){prNow=Math.max(1,+(prNow-.25).toFixed(2));R.setPixelRatio(prNow);resize();PERF.good=0}
 else if(ft<.018&&prNow<PR_MAX){if(++PERF.good>=5){prNow=Math.min(PR_MAX,+(prNow+.25).toFixed(2));R.setPixelRatio(prNow);resize();PERF.good=0}}else PERF.good=0}
function loop(){requestAnimationFrame(loop);const raw=clock.getDelta(),dt=Math.min(raw,.05);game.T+=dt;WU.uT.value=game.T%1000;perfTick(raw);ambTick(dt);
 const fm=islandG.userData.foam;if(fm){const k=1+Math.sin(game.T*.9)*.004;fm.scale.set(k,1,k);fm.material.opacity=.42+Math.sin(game.T*.9)*.1}
 for(const t of trees){if(t.shake>0){t.shake-=dt;t.leaves.rotation.z=Math.sin(t.shake*40)*t.shake*.15}else{const w=game.T*(.9+WX.k.s*.9)+t.x*.31+t.z*.17,g=1+WX.k.r*.8+WX.k.s*3;t.leaves.rotation.z=(Math.sin(w)*.03+Math.sin(w*2.3+1)*.01)*g;t.leaves.rotation.x=Math.sin(w*.75+2)*.022*g}/* a gentle breeze, on this screen only (never sent) */if(t.rest>0)t.rest-=dt}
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
 R.render(scene,cam);if(snapQ){snapQ=false;capturePhoto()}sfxFlush()}

/* ---------- rings of moving water around swimmers ---------- */
const ringGeo=new THREE.RingGeometry(.42,.52,40);ringGeo.rotateX(-Math.PI/2);
const ringOwners=new Set();
function updateSwimFx(dt){const live=new Set([game.me,...game.bots].filter(Boolean).map(o=>o.c));for(const c of ringOwners)if(!live.has(c)){c.wr.forEach(m=>{scene.remove(m);m.material.dispose()});c.wr=null;ringOwners.delete(c)}
 for(const o of[game.me,...game.bots]){if(!o||!o.c)continue;const c=o.c,on=!!c.swim&&!!c.g.parent;
 if(!c.wr){if(!on)continue;c.wr=[0,1].map(()=>{const m=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));m.renderOrder=2;scene.add(m);return m});ringOwners.add(c)}
 c.wr.forEach((m,k)=>{m.visible=on;if(!on)return;const ph=(game.T*(c.swimMove?1.1:.6)+k*.5)%1;m.position.set(o.pos.x,-.43,o.pos.z);m.scale.setScalar(.8+ph*(c.swimMove?1.6:1.1));m.material.opacity=(1-ph)*.55});
 if(on&&!c.swimMove){c.drip=(c.drip||0)-dt;if(c.drip<=0){c.drip=.7+Math.random()*.9;splash(o.pos.x+(Math.random()-.5)*.6,o.pos.z+(Math.random()-.5)*.6,2)}}}}

/* ---------- camera: look through the viewfinder and take photos ---------- */
let snapQ=false,snapCD=0;
function setSmile(c,on){if(c.faceSet){c.smiling=on;applyFace(c);return}if(!c.smileParts||c.smiling===on)return;c.smiling=on;c.smileParts.forEach(m=>m.visible=on);c.mouthParts.forEach(m=>m.visible=!on)}
/* ---------- inside a home (hamilton 2026-12-06): action at a door -> Enter home / Close; a default 10 by 10 room with walls and a floor, to be made editable later ----------
   The room is built once, far off to the east and below sea level, so nothing on the island shows through. Walk out through the doorway to leave. */
function roomTex(kind){const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d'),r=mulberry(kind==='floor'?11:23);
 if(kind==='floor'){for(let i=0;i<8;i++){const c=['#b88552','#b07e4c','#bd8a57','#b5814f'][i%4];x.fillStyle=c;x.fillRect(0,i*32,256,32);x.fillStyle='rgba(90,55,30,.35)';x.fillRect(0,i*32,256,2);const j=(i%2?96:200);x.fillRect(j,i*32,2,32);
  for(let k=0;k<14;k++){x.fillStyle=`rgba(${r()<.5?'90,55,30':'255,235,200'},${.06+r()*.08})`;x.fillRect(r()*256,i*32+3+r()*26,10+r()*40,1.5)}}}
 else{x.fillStyle='#e6d2b0';x.fillRect(0,0,256,256);for(let k=0;k<26;k++){const px=(k%5)*52+(Math.floor(k/5)%2?26:0)+6,py=Math.floor(k/5)*52+10;x.fillStyle='rgba(214,150,140,.45)';x.beginPath();x.arc(px,py,5,0,7);x.fill();x.fillStyle='rgba(150,190,140,.45)';x.fillRect(px-1,py+5,2,8)}
  for(let k=0;k<400;k++){x.fillStyle=`rgba(120,90,60,${.03+r()*.04})`;x.fillRect(r()*256,r()*256,2,2)}}
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
/* the cut-away front + open top, closed for the camera (hamilton): a front wall with the doorway, a lintel over it, and a ceiling */
function roomShut(g,wall,W,D,H,door,ceil){const sh=new THREE.Group();g.add(sh);const sw=W/2-door;
 for(const sd of[-1,1])sh.add(wall(sw+.12,sd*(door+sw/2+.06),D/2+.12,Math.PI));
 const li=wall(door*2,0,D/2+.12,Math.PI);li.scale.y=(H-2.5)/H;li.position.y=2.5;for(const c of li.children)if(c.position.y<1.3)c.visible=false;sh.add(li);
 {const dw=door*2,dz=D/2+.2,dm=tm('#8b5a3c'),pm=tm('#a8703f');const d=new THREE.Mesh(FB(dw,2.5,.08),dm);d.position.set(0,1.25,dz);sh.add(d);/* the door, shut, so the lens never looks out into nothing */
  for(const sd of(dw>2.4?[-1,1]:[0])){const pw=dw>2.4?dw/2-.3:dw-.5;for(const[py,ph]of[[.75,.9],[1.85,.7]]){const pn=new THREE.Mesh(FB(pw,ph,.04),pm);pn.position.set(sd*dw/4,py,dz-.05);sh.add(pn)}const kb=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),tm('#e8c35a'));kb.position.set(sd?sd*.18:dw/2-.25,1.15,dz-.09);sh.add(kb)}}
 const cm=new THREE.MeshToonMaterial({color:new THREE.Color(ceil)});const c=new THREE.Mesh(new THREE.BoxGeometry(W+.48,.12,D+.48),cm);c.position.y=H+.06;sh.add(c);
 for(const z of[-D/4,D/4]){const b=new THREE.Mesh(new THREE.BoxGeometry(W,.16,.22),tm('#c9a27a'));b.position.set(0,H-.08,z);sh.add(b)}return sh}
function buildRoom(){if(roomG)return roomG;const g=new THREE.Group();g.position.set(ROOM.x,ROOM.y,ROOM.z);const W=ROOM.W,D=ROOM.D,H=3.1;
 const ft=roomTex('floor');ft.repeat.set(2.5,2.5);const fl=mesh(new THREE.BoxGeometry(W,.3,D),new THREE.MeshToonMaterial({map:ft,color:0xffffff}));fl.position.y=-.15;fl.receiveShadow=true;g.add(fl);
 const wt=roomTex('wall');wt.repeat.set(3,1);const wm=new THREE.MeshToonMaterial({map:wt,color:0xffffff}),wain=tm('#a8c6a0'),trim=tm('#f7efe0'),base=tm('#8b5a3c');
 const wall=(w,x,z,ry)=>{const q=new THREE.Group();q.position.set(x,0,z);q.rotation.y=ry;const p=mesh(new THREE.BoxGeometry(w,H,.24),wm);p.position.y=H/2;q.add(p);
  const lo=mesh(new THREE.BoxGeometry(w,1,.06),wain);lo.position.set(0,.5,.15);q.add(lo);const rail=mesh(new THREE.BoxGeometry(w,.09,.12),trim);rail.position.set(0,1.02,.18);q.add(rail);
  const bb=mesh(new THREE.BoxGeometry(w,.14,.1),base);bb.position.set(0,.07,.19);q.add(bb);g.add(q);return q};
 wall(W+.24,0,-D/2-.12,0);wall(D,-W/2-.12,0,Math.PI/2);wall(D,W/2+.12,0,-Math.PI/2);
 /* the front is cut away so you can see in; a low skirting and a doormat mark the way out */
 for(const s of[-1,1]){const k=mesh(new THREE.BoxGeometry(W/2-1.2,.35,.24),base);k.position.set(s*(W/4+.6),.17,D/2+.12);g.add(k)}
 const mat=mesh(new THREE.BoxGeometry(2,.04,1),tm('#d9644f'));mat.position.set(0,.02,D/2-.6);g.add(mat);const mt=mesh(new THREE.BoxGeometry(1.6,.045,.12),tm('#f7efe0'));mt.position.set(0,.03,D/2-.6);g.add(mt);
 const pl=new THREE.PointLight(0xffe2b0,.45,16,1.6);pl.position.set(0,2.8,0);g.add(pl);
 const voidM=new THREE.MeshBasicMaterial({color:0x1d1320});const v=new THREE.Mesh(new THREE.PlaneGeometry(200,200),voidM);v.rotation.x=-Math.PI/2;v.position.y=-.32;g.add(v);
 g.userData.shut=roomShut(g,wall,W,D,H,1.1,'#f3e6cf');addOutline(g);g.userData.shut.visible=false;scene.add(g);roomG=g;return g}
/* ---------- furniture assets (hamilton 2026-12-07: every piece used in a room is an asset we'll reuse to build homes later) ----------
   FURN[id] = {name, cat, wall?, make(opts) -> THREE.Group with its origin on the floor (or the wall face for wall pieces), foot: [[x,z,r],...] colliders in its own space}.
   placeFurn(room, id, x, z, ry, opts) drops one into a room group and returns its world colliders. Rooms are just a list of placements. */
const FB=(w,h,d)=>new THREE.BoxGeometry(w,h,d),FC=(a,b,h,n=14)=>new THREE.CylinderGeometry(a,b,h,n);
function fPut(q,geo,c,x,y,z,o={}){const m=mesh(geo,typeof c==='string'?tm(c,o.ds):c,o.cast!==false);m.position.set(x,y,z);if(o.ry)m.rotation.y=o.ry;if(o.rx)m.rotation.x=o.rx;if(o.rz)m.rotation.z=o.rz;q.add(m);return m}
/* texture on everything (hamilton: break up how vibrant it is): painted canvases get a soft wash, speckle and fibres; plain pieces get felt + muted colour */
function fGrain(x,w,h,k=1){x.fillStyle=`rgba(236,224,206,${.14*k})`;x.fillRect(0,0,w,h);const r=mulberry(w*7+h);const n=Math.round(w*h/90*k);for(let i=0;i<n;i++){const d=r()<.55;x.fillStyle=d?`rgba(70,45,30,${.05+r()*.07})`:`rgba(255,250,240,${.05+r()*.08})`;x.fillRect(r()*w,r()*h,1+r()*2.2,1+r()*2.2)}
 x.lineWidth=1;for(let i=0;i<n/6;i++){x.strokeStyle=`rgba(90,60,40,${.04+r()*.05})`;const px=r()*w,py=r()*h,a=r()*6.28,l=3+r()*9;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke()}}
function fCanvas(w,h,draw,k=1){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');draw(x,w,h);if(k)fGrain(x,w,h,k);const t=new THREE.CanvasTexture(cv);t.anisotropy=4;return t}
const FFM={};function furnMat(m,rad){if(!m||!m.isMeshToonMaterial||m.map)return m;FELT=FELT||feltCanvas();const rep=Math.round(Math.max(1,Math.min(40,rad*1.6))),k=m.uuid+'|'+rep;if(FFM[k])return FFM[k];
 const n=m.clone(),t=new THREE.CanvasTexture(FELT);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;n.map=t;n.bumpMap=t;n.bumpScale=.04;n.color.offsetHSL(0,-.16,-.035);return FFM[k]=n}
function furnTexture(root){root.updateMatrixWorld(true);const sc=new THREE.Vector3();root.traverse(o=>{if(!o.isMesh||o.userData.noFelt)return;
 if(o.material&&o.material.map&&o.material.isMeshToonMaterial&&!o.material.userData.toned){o.material.color.multiplyScalar(.94);o.material.userData.toned=1}
 if(o.material&&o.material.isMeshBasicMaterial&&o.material.color&&!o.material.userData.toned){o.material.color.multiplyScalar(.93);o.material.userData.toned=1}
 o.geometry.computeBoundingSphere();o.getWorldScale(sc);o.material=furnMat(o.material,o.geometry.boundingSphere.radius*Math.max(sc.x,sc.y,sc.z))})}
const FURN={
 bench:{name:'Bench',cat:'seat',seats:[[-.85,.03],[0,.03],[.85,.03]],seatY:.53,seatYaw:Math.PI,foot:[[-.9,.05,.38],[0,.05,.38],[.9,.05,.38]],make(o={}){const q=new THREE.Group(),c=o.color||'#c98d5a',l=o.leg||'#8b5a3c';fPut(q,FB(2.6,.1,.5),c,0,.48,0);fPut(q,FB(2.6,.55,.08),c,0,.85,.24,{rx:-.12});for(const e of[-1.1,1.1]){fPut(q,FB(.1,.48,.44),l,e,.24,0);fPut(q,FB(.08,.7,.08),l,e,.75,.24)}return q}},
 plant:{name:'Potted plant',cat:'decor',foot:[[0,0,.45]],make(o={}){const q=new THREE.Group();fPut(q,FC(.32,.24,.55),o.pot||'#e8705b',0,.28,0);fPut(q,FC(.35,.35,.08),'#fffaf0',0,.56,0);for(const[a,b,c,r]of[[0,1.05,0,.42],[.25,.9,.15,.32],[-.22,.92,-.1,.34],[.05,1.35,-.05,.3]])fPut(q,new THREE.IcosahedronGeometry(r,0),o.leaf||'#5fbf5a',a,b,c);return q}},
 lectern:{name:'Lectern',cat:'civic',foot:[[0,0,.55]],make(){const q=new THREE.Group();fPut(q,FB(.9,1.05,.6),'#8b5a3c',0,.52,0);fPut(q,FB(1.05,.08,.72),'#a8703f',0,1.09,.02,{rx:-.25});fPut(q,new THREE.CircleGeometry(.24,24),'#7cc7c0',0,.6,.305,{cast:false});fPut(q,new THREE.CircleGeometry(.15,24),'#fffaf0',0,.6,.31,{cast:false});
  fPut(q,FB(.06,.06,.32),'#3a2342',.18,1.2,.04,{rx:-.6});fPut(q,new THREE.SphereGeometry(.07,8,6),'#3a2342',.18,1.31,-.08);return q}},
 stage:{name:'Stage',cat:'civic',foot:[[-2.4,0,1.3],[0,0,1.3],[2.4,0,1.3]],make(){const q=new THREE.Group();fPut(q,FB(7.2,.36,2.6),'#b8824f',0,.18,0);fPut(q,FB(7.3,.06,2.7),'#d9a46b',0,.38,0);fPut(q,FB(2.4,.18,.5),'#b8824f',0,.09,1.55);fPut(q,FB(7.2,.3,.05),'#d9644f',0,.18,1.32,{cast:false});
  for(let i=0;i<7;i++)fPut(q,new THREE.SphereGeometry(.09,8,6),i%2?'#ffc93c':'#7cc7c0',-3.2+i*1.07,.16,1.37,{cast:false});return q}},
 permitDesk:{name:'Permit desk',cat:'civic',foot:[[-1.2,0,.75],[0,0,.75],[1.2,0,.75]],make(){const q=new THREE.Group();fPut(q,FB(3.4,1.02,1),'#a8703f',0,.51,0);fPut(q,FB(3.6,.1,1.2),'#f7efe0',0,1.07,0);for(let i=-1;i<=1;i++)fPut(q,FB(.9,.7,.04),'#c98d5a',i*1.1,.52,.52,{cast:false});
  q.add(FURN.deskBell.make().translateX(-1.1).translateY(1.12).translateZ(.15));q.add(FURN.paperStack.make().translateX(.6).translateY(1.12).translateZ(.05));
  fPut(q,FB(.5,.03,.36),'#bfe9a8',1.25,1.14,-.1,{ry:-.2});fPut(q,FC(.05,.04,.22,8),'#7cc7c0',1.25,1.26,.22);
  const sg=fCanvas(256,96,(x,w,h)=>{x.fillStyle='#fffaf0';x.fillRect(0,0,w,h);x.strokeStyle='#3a2342';x.lineWidth=8;x.strokeRect(4,4,w-8,h-8);x.fillStyle='#3a2342';x.font='800 44px Fredoka, system-ui, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('PERMITS',w/2,h/2+3)});
  const sp=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.64),new THREE.MeshBasicMaterial({map:sg}));sp.position.set(0,2.55,.2);q.add(sp);for(const e of[-.6,.6])fPut(q,FC(.015,.015,1.1,6),'#3a2342',e,3.4,.2);return q}},
 deskBell:{name:'Desk bell',cat:'small',foot:[],make(){const q=new THREE.Group();fPut(q,FC(.13,.17,.06),'#c9a23a',0,.03,0);fPut(q,new THREE.SphereGeometry(.12,14,8,0,Math.PI*2,0,Math.PI/2),'#ffc93c',0,.05,0);fPut(q,new THREE.SphereGeometry(.03,8,6),'#c9a23a',0,.19,0);return q}},
 paperStack:{name:'Paper stack',cat:'small',foot:[],make(){const q=new THREE.Group();for(let i=0;i<4;i++)fPut(q,FB(.5,.03,.36),i%2?'#ffffff':'#fff2c9',0,.015+i*.035,0,{ry:i*.08});return q}},
 bookshelf:{name:'Bookshelf',cat:'storage',foot:[[-.5,0,.7],[.5,0,.7]],make(o={}){const q=new THREE.Group(),wd=o.wood||'#8b5a3c',dk='#6b4229';fPut(q,FB(2,2.6,.08),dk,0,1.3,-.26);for(const e of[-.96,.96])fPut(q,FB(.08,2.6,.6),wd,e,1.3,0);fPut(q,FB(2,.1,.6),wd,0,2.55,0);fPut(q,FB(2,.12,.6),wd,0,.06,0);
  const bc=['#e8705b','#3fb3a6','#ffc93c','#7b6fd6','#6fd35b','#f4a04f','#fffaf0'];for(let r=0;r<3;r++){fPut(q,FB(1.84,.06,.52),wd,0,.42+r*.75,0);let x=-.86,i=r*3+1;while(x<.78){const w=.1+((i*37)%5)*.02,h=.42+((i*53)%4)*.06;fPut(q,FB(w,h,.4),bc[i%bc.length],x+w/2,.45+r*.75+h/2,.02,{rz:i%9===4?.18:0});x+=w+.02;i++}}return q}},
 tallClock:{name:'Tall clock',cat:'decor',foot:[[0,0,.55]],make(){const q=new THREE.Group();fPut(q,FB(.8,2.5,.5),'#8b5a3c',0,1.25,0);fPut(q,FB(.95,.14,.6),'#6b4229',0,2.55,0);fPut(q,new THREE.CircleGeometry(.28,24),'#fffaf0',0,2.05,.26,{cast:false});fPut(q,FB(.03,.22,.02),'#3a2342',0,2.12,.28,{cast:false});fPut(q,FB(.16,.03,.02),'#3a2342',.06,2.05,.28,{cast:false});
  fPut(q,FB(.4,.9,.02),'#3a2342',0,.95,.26,{cast:false});fPut(q,new THREE.CircleGeometry(.11,16),'#ffc93c',0,.75,.28,{cast:false});return q}},
 pendantLamp:{name:'Pendant lamp',cat:'light',foot:[],make(o={}){const q=new THREE.Group(),drop=o.drop||1;fPut(q,FC(.015,.015,drop,6),'#3a2342',0,-drop/2,0,{cast:false});fPut(q,new THREE.ConeGeometry(.42,.34,16,1,true),o.shade||'#ffc93c',0,-drop-.1,0,{cast:false,ds:true});
  fPut(q,FC(.1,.1,.05,12),'#3a2342',0,-drop+.06,0,{cast:false});const bl=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),new THREE.MeshBasicMaterial({color:0xfff2c0}));bl.position.y=-drop-.24;q.add(bl);return q}},
 column:{name:'Column',cat:'build',foot:[[0,0,.45]],make(o={}){const q=new THREE.Group(),h=o.h||3.9;fPut(q,FC(.3,.34,h,16),'#fffaf0',0,h/2,0);fPut(q,FB(.82,.2,.82),'#e8dcc6',0,.1,0);fPut(q,FB(.82,.2,.82),'#e8dcc6',0,h+.05,0);return q}},
 window:{name:'Window',cat:'wall',wall:true,foot:[],make(){const q=new THREE.Group();const p=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.9),new THREE.MeshBasicMaterial({color:0xbdeef7}));p.position.z=.01;q.add(p);
  for(const[w,h,x,y]of[[1.7,.12,0,1],[1.7,.12,0,-1],[.12,2.1,-.8,0],[.12,2.1,.8,0],[.07,1.9,0,0],[1.5,.07,0,.25]])fPut(q,FB(w,h,.1),'#fffaf0',x,y,.05);fPut(q,FB(1.9,.1,.26),'#fffaf0',0,-1.08,.12);return q}},
 noticeBoard:{name:'Notice board',cat:'wall',wall:true,foot:[],make(o={}){const q=new THREE.Group();const nb=fCanvas(320,220,(x,w,h)=>{x.fillStyle='#c98f5a';x.fillRect(0,0,w,h);const r=mulberry(5);for(let k=0;k<500;k++){x.fillStyle=`rgba(${r()<.5?'90,55,30':'240,200,150'},.18)`;x.fillRect(r()*w,r()*h,2,2)}
   for(const[c,nx,ny,rr]of[['#fff2a8',20,18,-.06],['#ffd0dd',120,30,.05],['#c9f0e6',220,14,-.03],['#ffffff',40,118,.04],['#ffe0b0',150,124,-.05],['#d8e6ff',236,116,.06]]){x.save();x.translate(nx+36,ny+40);x.rotate(rr);x.fillStyle='rgba(0,0,0,.15)';x.fillRect(-34,-36,72,80);x.fillStyle=c;x.fillRect(-36,-40,72,80);x.fillStyle='rgba(58,35,66,.45)';for(let l=0;l<4;l++)x.fillRect(-26,-22+l*14,40+((l*13)%14),4);x.fillStyle='#e8505b';x.beginPath();x.arc(0,-34,5,0,7);x.fill();x.restore()}});
  const p=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.8),new THREE.MeshToonMaterial({map:o.tex||nb}));p.position.z=.05;q.add(p);for(const[w,h,x,y]of[[2.8,.12,0,.96],[2.8,.12,0,-.96],[.12,2,-1.36,0],[.12,2,1.36,0]])fPut(q,FB(w,h,.1),'#8b5a3c',x,y,.06);return q}},
 banner:{name:'Banner',cat:'wall',wall:true,foot:[],make(o={}){const q=new THREE.Group(),c1=o.color||'#3fb3a6',c2=o.accent||'#ffc93c';const t=fCanvas(128,320,(x,w,h)=>{x.fillStyle=c1;x.fillRect(0,0,w,h);x.fillStyle=c2;x.fillRect(0,0,w,18);x.beginPath();x.arc(w/2,120,34,0,7);x.fill();x.strokeStyle='#fffaf0';x.lineWidth=7;
   for(const yy of[168,192]){x.beginPath();x.moveTo(w/2-26,yy);for(let i=1;i<=4;i++)x.quadraticCurveTo(w/2-26+i*13-6.5,yy+(i%2?-8:8),w/2-26+i*13,yy);x.stroke()}});
  const sh=new THREE.Shape();sh.moveTo(-.5,0);sh.lineTo(.5,0);sh.lineTo(.5,-2.3);sh.lineTo(0,-2.7);sh.lineTo(-.5,-2.3);sh.closePath();const geo=new THREE.ShapeGeometry(sh),uv=geo.attributes.uv,ps=geo.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,ps.getX(i)+.5,1+ps.getY(i)/2.7);
  const m=new THREE.Mesh(geo,new THREE.MeshToonMaterial({map:t,side:THREE.DoubleSide}));m.position.z=.01;q.add(m);fPut(q,FC(.04,.04,1.3,8),'#8b5a3c',0,.03,.06,{rz:Math.PI/2});for(const e of[-1,1])fPut(q,new THREE.SphereGeometry(.07,8,6),c2,e*.68,.03,.06);return q}},
 frame:{name:'Picture frame',cat:'wall',wall:true,foot:[],make(o={}){const q=new THREE.Group(),w=o.w||3.6,h=o.h||2.56;const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:o.map||null,color:o.map?0xffffff:0xf3e2b8}));p.position.z=.02;q.add(p);
  for(const[a,b,x,y]of[[w+.35,.2,0,h/2+.08],[w+.35,.2,0,-h/2-.08],[.2,h+.4,-w/2-.08,0],[.2,h+.4,w/2+.08,0]])fPut(q,FB(a,b,.14),o.wood||'#c98d5a',x,y,.04);return q}},
 roundRug:{name:'Round rug',cat:'floor',foot:[],make(o={}){const r0=o.r||3.3,t=fCanvas(256,256,(x,w,h)=>{const c=w/2,ring=(r,col)=>{x.fillStyle=col;x.beginPath();x.arc(c,c,r,0,7);x.fill()};ring(128,'#3a2342');ring(122,o.c1||'#3fb3a6');ring(104,'#fffaf0');ring(96,o.c2||'#e8705b');ring(70,'#fffaf0');ring(62,o.c3||'#ffc93c');
   x.strokeStyle='#fffaf0';x.lineWidth=5;for(let i=0;i<16;i++){const a=i/16*Math.PI*2;x.beginPath();x.arc(c+Math.cos(a)*113,c+Math.sin(a)*113,4,0,7);x.stroke()}x.fillStyle=o.c2||'#e8705b';for(let i=0;i<8;i++){const a=i/8*Math.PI*2;x.beginPath();x.moveTo(c,c);x.arc(c,c,40,a-.18,a+.18);x.fill()}},1.8);
  const q=new THREE.Group(),m=new THREE.Mesh(new THREE.CircleGeometry(r0,48),new THREE.MeshToonMaterial({map:t}));m.rotation.x=-Math.PI/2;m.position.y=.02;m.receiveShadow=true;q.add(m);return q}},
 /* Thomas's home (hamilton 2026-12-08): every piece is a future player item; beds and chairs can be used */
 bed:{name:'Bed',cat:'bed',lie:true,seats:[[0,1.02]],seatY:.62,seatYaw:0,foot:[[0,-.75,.8],[0,.05,.8],[0,.8,.75]],make(o={}){const q=new THREE.Group(),wd=o.wood||'#a8703f',qc=o.quilt||'#7cc7c0',qa=o.accent||'#fffaf0';
  fPut(q,FB(1.6,.3,2.3),wd,0,.27,0);for(const[x,z]of[[-.72,-1.07],[.72,-1.07],[-.72,1.07],[.72,1.07]])fPut(q,FB(.14,.3,.14),'#8b5a3c',x,.12,z);
  fPut(q,FB(1.7,1.15,.12),wd,0,.6,-1.15);fPut(q,FB(1.82,.12,.18),'#8b5a3c',0,1.2,-1.15);fPut(q,FB(1.7,.55,.1),wd,0,.42,1.15);
  fPut(q,FB(1.5,.18,2.15),'#fffaf0',0,.5,-.02);/* mattress */
  const qt=fCanvas(128,160,(x,w,h)=>{x.fillStyle=qc;x.fillRect(0,0,w,h);x.fillStyle=qa;for(let i=0;i<4;i++)for(let j=0;j<5;j++)if((i+j)%2)x.fillRect(i*32,j*32,32,32);x.strokeStyle='rgba(58,35,66,.25)';x.lineWidth=2;for(let i=0;i<=4;i++){x.beginPath();x.moveTo(i*32,0);x.lineTo(i*32,h);x.stroke()}for(let j=0;j<=5;j++){x.beginPath();x.moveTo(0,j*32);x.lineTo(w,j*32);x.stroke()}},1.2);
  const ql=new THREE.Mesh(FB(1.56,.06,1.5),new THREE.MeshToonMaterial({map:qt}));ql.position.set(0,.6,.35);q.add(ql);fPut(q,FB(1.56,.08,.22),qa,0,.62,-.43);/* quilt and its folded edge */
  fPut(q,new THREE.SphereGeometry(.5,14,8),'#fffaf0',0,.66,-.82).scale.set(1.2,.24,.5);return q}},
 nightstand:{name:'Nightstand',cat:'storage',foot:[[0,0,.38]],make(o={}){const q=new THREE.Group(),wd=o.wood||'#c98d5a';fPut(q,FB(.6,.6,.5),wd,0,.3,0);fPut(q,FB(.66,.05,.56),'#8b5a3c',0,.62,0);fPut(q,FB(.5,.2,.02),'#a8703f',0,.4,.26,{cast:false});fPut(q,new THREE.SphereGeometry(.035,8,6),'#ffc93c',0,.4,.28,{cast:false});return q}},
 tableLamp:{name:'Table lamp',cat:'light',foot:[],make(o={}){const q=new THREE.Group();fPut(q,FC(.1,.13,.06),'#3a2342',0,.03,0);fPut(q,FC(.025,.025,.3,8),'#3a2342',0,.2,0);fPut(q,new THREE.ConeGeometry(.2,.24,14,1,true),o.shade||'#ffc93c',0,.43,0,{cast:false,ds:true});const bl=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),new THREE.MeshBasicMaterial({color:0xfff2c0}));bl.position.y=.36;q.add(bl);return q}},
 armchair:{name:'Armchair',cat:'seat',seats:[[0,.08]],seatY:.5,seatYaw:0,foot:[[0,0,.55]],make(o={}){const q=new THREE.Group(),c=o.color||'#e8705b',d='#'+new THREE.Color(c).multiplyScalar(.8).getHexString();
  fPut(q,FB(.95,.36,.85),d,0,.2,0);fPut(q,FB(.8,.14,.72),c,0,.44,.06);fPut(q,FB(.95,.75,.18),c,0,.75,-.36,{rx:.08});for(const e of[-1,1])fPut(q,FB(.16,.32,.82),c,e*.47,.53,0);
  for(const[x,z]of[[-.4,-.36],[.4,-.36],[-.4,.36],[.4,.36]])fPut(q,FC(.04,.03,.06,8),'#3a2342',x,.01,z);return q}},
 sideTable:{name:'Side table',cat:'table',foot:[[0,0,.35]],make(o={}){const q=new THREE.Group(),wd=o.wood||'#a8703f';fPut(q,FC(.34,.34,.05,20),wd,0,.62,0);fPut(q,FC(.05,.05,.6,8),'#8b5a3c',0,.31,0);fPut(q,FC(.22,.25,.04,16),'#8b5a3c',0,.02,0);return q}},
 teacup:{name:'Teacup',cat:'small',foot:[],make(o={}){const q=new THREE.Group();fPut(q,FC(.12,.12,.015,14),'#fffaf0',0,.008,0);fPut(q,FC(.07,.05,.08,12),o.color||'#ffd0dd',0,.055,0);fPut(q,new THREE.TorusGeometry(.03,.01,6,10,Math.PI),o.color||'#ffd0dd',.075,.06,0,{rz:-Math.PI/2});return q}},
 dresser:{name:'Dresser',cat:'storage',foot:[[-.5,0,.45],[.5,0,.45]],make(o={}){const q=new THREE.Group(),wd=o.wood||'#c98d5a';fPut(q,FB(1.6,1.1,.6),wd,0,.6,0);fPut(q,FB(1.7,.06,.66),'#8b5a3c',0,1.18,0);for(const[x,z]of[[-.72,-.24],[.72,-.24],[-.72,.24],[.72,.24]])fPut(q,FB(.1,.1,.1),'#8b5a3c',x,.05,z);
  for(let r=0;r<3;r++)for(const e of[-1,1]){fPut(q,FB(.72,.28,.02),'#a8703f',e*.39,.3+r*.32,.31,{cast:false});fPut(q,new THREE.SphereGeometry(.035,8,6),'#ffc93c',e*.39,.3+r*.32,.33,{cast:false})}return q}},
 floorLamp:{name:'Floor lamp',cat:'light',foot:[[0,0,.25]],make(o={}){const q=new THREE.Group();fPut(q,FC(.2,.24,.05),'#3a2342',0,.025,0);fPut(q,FC(.03,.03,1.6,8),'#3a2342',0,.82,0);fPut(q,new THREE.ConeGeometry(.34,.36,16,1,true),o.shade||'#fffaf0',0,1.7,0,{cast:false,ds:true});const bl=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),new THREE.MeshBasicMaterial({color:0xfff2c0}));bl.position.y=1.6;q.add(bl);return q}},
 rugRect:{name:'Rug',cat:'floor',foot:[],make(o={}){const w=o.w||2.4,d=o.d||1.6,t=fCanvas(256,170,(x,W,H)=>{x.fillStyle=o.c1||'#f4a04f';x.fillRect(0,0,W,H);x.fillStyle=o.c2||'#fffaf0';x.fillRect(10,10,W-20,H-20);x.fillStyle=o.c1||'#f4a04f';x.fillRect(18,18,W-36,H-36);x.fillStyle=o.c3||'#e8705b';for(let i=0;i<5;i++){x.beginPath();x.moveTo(40+i*44,H/2);x.lineTo(62+i*44,H/2-26);x.lineTo(84+i*44,H/2);x.lineTo(62+i*44,H/2+26);x.closePath();x.fill()}},1.6);
  const q=new THREE.Group(),m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshToonMaterial({map:t}));m.rotation.x=-Math.PI/2;m.position.y=.02;m.receiveShadow=true;q.add(m);return q}},
 fishPainting:{name:'Fish painting',cat:'wall',wall:true,foot:[],make(){const t=fCanvas(256,192,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#a8ecff');g.addColorStop(1,'#3fb3a6');x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle='rgba(255,255,255,.5)';for(const[a,b,r]of[[40,40,6],[52,24,4],[200,150,5]]){x.beginPath();x.arc(a,b,r,0,7);x.fill()}
   x.fillStyle='#f4a04f';x.beginPath();x.ellipse(128,100,62,34,0,0,7);x.fill();x.beginPath();x.moveTo(184,100);x.lineTo(228,70);x.lineTo(228,130);x.closePath();x.fill();x.fillStyle='#fffaf0';x.beginPath();x.arc(92,92,10,0,7);x.fill();x.fillStyle='#3a2342';x.beginPath();x.arc(94,92,5,0,7);x.fill();x.strokeStyle='#e8705b';x.lineWidth=5;for(const sx of[120,140,160]){x.beginPath();x.moveTo(sx,74);x.quadraticCurveTo(sx+8,100,sx,126);x.stroke()}},1);
  return FURN.frame.make({w:1.3,h:1,map:t,wood:'#8b5a3c'})}},
 doormat:{name:'Doormat',cat:'floor',foot:[],make(o={}){const q=new THREE.Group();fPut(q,FB(2.6,.04,1.1),o.color||'#3fb3a6',0,.02,0,{cast:false});
  if(o.tex){const p=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.94),new THREE.MeshToonMaterial({map:o.tex,transparent:true}));p.rotation.x=-Math.PI/2;p.position.y=.045;p.userData.noFelt=true;q.add(p)}else fPut(q,FB(2.2,.045,.12),'#fffaf0',0,.03,0,{cast:false});return q}}
};
function placeFurn(room,id,x,z,ry=0,o={}){const a=FURN[id],q=a.make(o);q.position.set(x,o.y||0,z);q.rotation.y=ry;q.userData.furn=id;room.add(q);const c=Math.cos(ry),s=Math.sin(ry),cols=[];for(const[fx,fz,r]of a.foot)cols.push({x:room.position.x+x+fx*c+fz*s,z:room.position.z+z-fx*s+fz*c,r});
 if(a.seats)for(const[fx,fz]of a.seats)seatSpots.push({x:room.position.x+x+fx*c+fz*s,z:room.position.z+z-fx*s+fz*c,y:(o.y||0)+a.seatY,yaw:ry+a.seatYaw,room,furn:id,lie:!!a.lie});/* anything with seats can be sat on */return{obj:q,cols}}
let seatSpots=[];
const SIT_LIFT=.08;/* hip pivot sits this far above the seat top */
function seatNear(){if(!game.me)return null;let b=null,bd=1.35;for(const p of seatSpots){if(!p.room.parent)continue;const d=Math.hypot(p.x-game.me.pos.x,p.z-game.me.pos.z);if(d<bd&&!seatTaken(p)){bd=d;b=p}}return b}
function seatTaken(p){return game.bots.some(b=>b.sit===p)||(game.thomas&&game.thomas.sit===p)}
function sitAt(p){if(!game.me||game.me.c.act)return;if(game.P.eq)equip(null);game.me.sit=p;game.me.sc={a:0,p:0};game.me.pos.set(p.x,game.me.pos.y,p.z);game.me.yaw=p.yaw;game.me.wx=game.me.wz=0;game.me.c.emote={k:'sit',t:0,seat:p.y,lie:!!p.lie};NET.fx(6,0);tapSound()}
function standUp(){if(!game.me||!game.me.sit)return;const p=game.me.sit;game.me.sit=null;game.me.pos.x=p.x+Math.sin(p.yaw)*.62;game.me.pos.z=p.z+Math.cos(p.yaw)*.62;if(game.me.c.emote&&game.me.c.emote.k==='sit')game.me.c.emote=null;game.me.by=undefined}
/* ---------- the town hall inside: just a layout of FURN pieces ----------
   back wall: stage + lectern, the island's own map framed between two banners. right: the permit desk (walk up to it for the town hall menu).
   left: notice board, bookshelf. middle: a round rug and benches facing the stage. Pendant lamps, tall windows, plants. */
const HALL_DESK={x:4.9,z:-1.4};
/* the island's name, woven into the welcome mat (hamilton: put the island name inside) */
let hallMat=null;function matText(x,w,h){x.clearRect(0,0,w,h);const nm=((game.island&&game.island.name)||'Our island').toUpperCase();x.fillStyle='#fffaf0';x.textAlign='center';x.textBaseline='middle';
 x.font='800 34px Fredoka, system-ui, sans-serif';x.fillText('WELCOME TO',w/2,h*.3);let fs=76;x.font=`800 ${fs}px Fredoka, system-ui, sans-serif`;while(x.measureText(nm).width>w*.9&&fs>30){fs-=4;x.font=`800 ${fs}px Fredoka, system-ui, sans-serif`}x.fillText(nm,w/2,h*.66);
 x.strokeStyle='rgba(255,250,240,.8)';x.lineWidth=5;x.setLineDash([14,10]);x.strokeRect(10,10,w-20,h-20);x.setLineDash([]);const r=mulberry(3);for(let i=0;i<900;i++){x.fillStyle=`rgba(40,90,85,${.08+r()*.1})`;x.fillRect(r()*w,r()*h,2,2)}}
/* the notice board (hamilton 2026-12-07): anyone on the island pins a note (120 characters, 3 each, 12 on the board); you take down your own, the mayor and co-mayors any */
const NOTE_C=['#fff2a8','#ffd0dd','#c9f0e6','#ffe0b0','#d8e6ff'];
/* offline islands: Thomas pins a note now and then, same lines and rules as the server */
const NPC_NOTES={thomas:["Lost: one sunny nap spot. Last seen by the dock. Reward: a purr.", "Reminder: the palms on {island}'s beach are best for napping between 2 and 4.", "Fish of the week: whoever catches it, please share. I'm not asking for me. (I am.)", "Please do not move my favourite rock. You know which one.", "Town meeting idea: more benches in the sun.", "Found: one shiny shell. It is mine now. Finders keepers.", "Paths are nice, but have you tried walking on warm sand? Highly recommend.", "If you hear singing at night, it's the crickets. Not me. Definitely not me.", "Welcome to all new islanders! Say hi to the cat. I am the cat.", "The tide comes in and out every day and nobody asks how it's doing. How are you, tide?", "Pond rules: no splashing the cat.", "Trees make shade. Shade makes naps. Plant more trees. Thank you.", "To whoever left a fish by the town hall: I know nothing about where it went.", "Today's weather report: warm, breezy, perfect for doing nothing.", "Help wanted: someone to throw a stick. I will not fetch it.", "{island} is the best island. I have checked all of them. (I have checked one.)", "Look at the stars tonight. I'll be up on a roof somewhere, judging them.", "Please wave when you pass me. I will pretend not to notice. I notice.", "Beach cleanup sign-up: ____ ____ ____ (Thomas will supervise)", "The mayor is doing a great job. This note was not written in exchange for a snack."]};
function localNpcNote(){if(NET.on||!game.island||game.island.remote)return;const now=Date.now();if(now-(game.civic.npcNoteAt||0)<6*36e5)return;if(Math.random()<.5){game.civic.npcNoteAt=now-3*36e5;saveLocalCivic();return}game.civic.npcNoteAt=now;const N=(game.civic.notes||[]).slice(),mine=N.filter(n=>n.by==='npc:thomas');if(mine.length>=2)N.splice(N.indexOf(mine[0]),1);if(N.length<12){const used=game.civic.npcUsed=game.civic.npcUsed||[],pool=NPC_NOTES.thomas.map((t,i)=>i).filter(i=>!used.includes(i)),i=pool[Math.floor(Math.random()*pool.length)];used.push(i);if(used.length>12)used.shift();
 N.push({id:'n'+now.toString(36)+'th',by:'npc:thomas',npc:'thomas',name:'Thomas',text:NPC_NOTES.thomas[i].replace('{island}',game.island.name||'our island').slice(0,120),c:Math.floor(Math.random()*5),at:now})}game.civic.notes=N;renderBoard();saveLocalCivic()}let hallBoard=null,nbColor=0;
function boardDraw(x,w,h){x.fillStyle='#c98f5a';x.fillRect(0,0,w,h);const r=mulberry(5);for(let k=0;k<700;k++){x.fillStyle=`rgba(${r()<.5?'90,55,30':'240,200,150'},.18)`;x.fillRect(r()*w,r()*h,2,2)}
 const N=(game.civic.notes||[]).slice(-12);if(!N.length){x.save();x.translate(w/2,h/2);x.rotate(-.04);x.fillStyle='#fffaf0';x.fillRect(-90,-38,180,76);x.fillStyle='#3a2342';x.font='800 24px Fredoka, system-ui, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('Pin a note!',0,2);x.fillStyle='#e8505b';x.beginPath();x.arc(0,-32,6,0,7);x.fill();x.restore();return}
 const cols=4,cw=w/cols,rows=Math.ceil(N.length/cols)>2?3:2,rh=h/rows;N.forEach((n,i)=>{const cx=(i%cols+.5)*cw,cy=(Math.floor(i/cols)+.5)*rh,rr=((n.id.charCodeAt(2)||0)%7-3)*.025;x.save();x.translate(cx,cy);x.rotate(rr);const nw=cw*.82,nh=rh*.82;
  x.fillStyle='rgba(0,0,0,.16)';x.fillRect(-nw/2+3,-nh/2+4,nw,nh);x.fillStyle=NOTE_C[n.c]||NOTE_C[0];x.fillRect(-nw/2,-nh/2,nw,nh);x.fillStyle='#3a2342';x.font='700 15px Fredoka, system-ui, sans-serif';x.textAlign='left';x.textBaseline='top';
  const words=n.text.split(' ');let line='',ly=-nh/2+12,lines=0;for(const wd of words){const t=line?line+' '+wd:wd;if(x.measureText(t).width>nw-14&&line){x.fillText(line,-nw/2+7,ly);ly+=17;line=wd;if(++lines>=Math.floor((nh-24)/17))break}else line=t}if(lines<Math.floor((nh-24)/17))x.fillText(line,-nw/2+7,ly);
  x.fillStyle='#e8505b';x.beginPath();x.arc(0,-nh/2+4,5,0,7);x.fill();x.restore()})}
function renderBoard(){if(hallBoard){boardDraw(hallBoard.image.getContext('2d'),hallBoard.image.width,hallBoard.image.height);hallBoard.needsUpdate=true}if(!$('#mBoard').classList.contains('hide'))renderBoardModal()}
function canDelNote(n){return n.by===myId()||['mayor','co_mayor'].includes(roleOf(myId()))}
function renderBoardModal(){const N=game.civic.notes||[];$('#nbCount').textContent=N.length+' / 12';
 $('#nbList').innerHTML=N.length?N.map(n=>`<div class="nbNote" style="background:${NOTE_C[n.c]||NOTE_C[0]};--r:${((n.id.charCodeAt(2)||0)%7-3)*.6}deg">${esc(n.text)}<span class="by"${n.npc?' style="color:#c0662a;opacity:.9"':''}>${esc(n.name||'Someone')}</span>${canDelNote(n)?`<button class="del" data-ndel="${esc(n.id)}" aria-label="Take down">×</button>`:''}</div>`).join(''):'<div class="nbEmpty">Nothing pinned yet. Be the first!</div>';
 $('#nbCols').innerHTML=NOTE_C.map((c,i)=>`<button type="button" data-nc="${i}" class="${i===nbColor?'on':''}" style="background:${c}" aria-label="Note colour ${i+1}"></button>`).join('')}
function openBoard(){renderBoardModal();openModal('mBoard');tapSound()}
$('#mBoard').addEventListener('click',e=>{const d=e.target.closest('[data-ndel]');if(d){srv({t:'note',op:'del',id:d.dataset.ndel});placeSound('lift');return}const c=e.target.closest('[data-nc]');if(c){nbColor=+c.dataset.nc;renderBoardModal()}});
$('#nbPin').onclick=()=>{const t=$('#nbText').value.trim();if(!t){toast('Write something first');return}srv({t:'note',op:'add',text:t,c:nbColor});$('#nbText').value='';placeSound('build')};
$('#nbText').addEventListener('keydown',e=>e.stopPropagation());
let hallMap=null;function hallMapRefresh(){if(hallMat){matText(hallMat.image.getContext('2d'),hallMat.image.width,hallMat.image.height);hallMat.needsUpdate=true}if(!hallMap)return;try{const src=mapBase(),x=hallMap.image.getContext('2d');x.drawImage(src,0,0,hallMap.image.width,hallMap.image.height);fGrain(x,hallMap.image.width,hallMap.image.height,.7);hallMap.needsUpdate=true}catch(e){}}
const HALL_BOARD_Z=-.3;/* between the two windows on the left wall */
const HALL_LAYOUT=(W,D,H)=>[
 ['column',-W/2+.45,-D/2+.45],['column',W/2-.45,-D/2+.45],['column',-W/2+.45,D/2-.6],['column',W/2-.45,D/2-.6],
 ['window',-W/2+.02,-3.7,Math.PI/2,{y:2.3}],['window',-W/2+.02,3.1,Math.PI/2,{y:2.3}],['window',W/2-.02,-2.6,-Math.PI/2,{y:2.3}],['window',W/2-.02,1.6,-Math.PI/2,{y:2.3}],
 ['stage',0,-D/2+1.3],['lectern',0,-D/2+1.6,0,{y:.4,s:.7}],
 ['frame',0,-D/2+.02,0,{y:2.75,map:'hallMap'}],['banner',-3.1,-D/2+.04,0,{y:3.85,color:'#3fb3a6'}],['banner',3.1,-D/2+.04,0,{y:3.85,color:'#e8705b'}],
 ['permitDesk',HALL_DESK.x,HALL_DESK.z],['noticeBoard',-W/2+.03,HALL_BOARD_Z,Math.PI/2,{y:2.05,tex:'hallBoard'}],['bookshelf',-5.4,-D/2+.45],['tallClock',5.6,-D/2+.4],
 ['roundRug',-.3,1.3],...[-.6,1.2,3].flatMap(z=>[['bench',-2.9,z],['bench',2.1,z]]),
 ['plant',-7.1,4.9],['plant',7.1,4.9],['plant',-3.9,-D/2+.7,0,{s:.9}],['plant',3.9,-D/2+.7,0,{s:.9}],['plant',7.05,-.1,0,{s:.85}],
 ['pendantLamp',-3.2,0,0,{y:H}],['pendantLamp',3.2,0,0,{y:H}],['pendantLamp',0,2.6,0,{y:H}],['doormat',0,D/2-.65,0,{tex:'hallMat'}]];
/* Thomas's home: his room is the plain home shell plus these pieces (all reusable FURN items) */
const NPC_ROOMS={thomas:[['bed',-2.9,-3.6,0,{quilt:'#7cc7c0',accent:'#fffaf0'}],['nightstand',-1.55,-4.4],['tableLamp',-1.55,-4.4,0,{y:.65}],['teacup',-1.4,-4.25,0,{y:.65}],
 ['fishPainting',-2.9,-4.98,0,{y:2.05}],['window',1.1,-4.98,0,{y:2.1}],['bookshelf',3.6,-4.55,0],['dresser',-4.6,.4,Math.PI/2],['plant',-4.3,3.6,0,{s:.8}],
 ['armchair',2.9,-.6,-.7,{color:'#e8705b'}],['sideTable',3.95,-1.7],['teacup',3.95,-1.7,0,{y:.65,color:'#bfe9a8'}],['floorLamp',4.3,.7],['rugRect',-2.9,-1.4,0,{w:2.6,d:1.7}],['roundRug',1.2,.8,0,{r:1.7,c1:'#f4a04f',c2:'#7cc7c0',c3:'#fffaf0'}]]};
let decorG=null,decorCols=[];
function roomDecor(h){if(decorG){scene.remove(decorG);for(const c of decorCols){const i=colliders.indexOf(c);if(i>=0)colliders.splice(i,1)}seatSpots=seatSpots.filter(p=>p.room!==decorG);decorG=null;decorCols=[]}
 const L=h&&h.npc&&NPC_ROOMS[h.npc];if(!L)return;const g=new THREE.Group();g.position.set(ROOM.x,ROOM.y,ROOM.z);
 for(const[id,x,z,ry,o]of L){const op={...(o||{})};const p=placeFurn(g,id,x,z,ry||0,op);if(op.s){p.obj.scale.setScalar(op.s);for(const c of p.cols)c.r*=op.s}decorCols.push(...p.cols)}
 furnTexture(g);addOutline(g);scene.add(g);decorG=g;colliders.push(...decorCols)}
function buildHall(){if(hallG)return hallG;const g=new THREE.Group(),R0=HALLR;g.position.set(R0.x,R0.y,R0.z);const W=R0.W,D=R0.D,H=4.2,cols=[];
 /* the shell: floor, striped walls over a teal wainscot (a room, not furniture) */
 const ft=roomTex('floor');ft.repeat.set(4,3);fPut(g,FB(W,.3,D),new THREE.MeshToonMaterial({map:ft,color:0xe6d2bc}),0,-.15,0,{cast:false});
 for(const[w,d,x,z]of[[W-.6,.08,0,-D/2+.3],[.08,D-.6,-W/2+.3,0],[.08,D-.6,W/2-.3,0]])fPut(g,FB(w,.012,d),'#8b5a3c',x,.006,z,{cast:false});
 const wt=fCanvas(256,256,(x,w,h)=>{x.fillStyle='#fbf0dc';x.fillRect(0,0,w,h);for(let i=0;i<w;i+=32){x.fillStyle='rgba(240,190,150,.28)';x.fillRect(i,0,12,h)}});wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.repeat.set(4,1);const wm=new THREE.MeshToonMaterial({map:wt,color:0xffffff});
 const wall=(w,x,z,ry)=>{const q=new THREE.Group();q.position.set(x,0,z);q.rotation.y=ry;fPut(q,FB(w,H,.24),wm,0,H/2,0);fPut(q,FB(w,1.15,.06),'#7cc7c0',0,.58,.15);fPut(q,FB(w,.1,.13),'#fffaf0',0,1.18,.18);fPut(q,FB(w,.16,.1),'#5f8f8a',0,.08,.19);fPut(q,FB(w,.18,.16),'#fffaf0',0,H-.09,.16);g.add(q);return q};
 wall(W+.24,0,-D/2-.12,0);wall(D,-W/2-.12,0,Math.PI/2);wall(D,W/2+.12,0,-Math.PI/2);g.userData.shut=roomShut(g,wall,W,D,H,R0.door,'#f6ead4');for(const s of[-1,1])fPut(g,FB(W/2-R0.door-.2,.4,.24),'#5f8f8a',s*(W/4+R0.door/2+.1),.2,D/2+.12,{cast:false});
 hallMap=fCanvas(512,366,(x,w,h)=>{x.fillStyle='#f3e2b8';x.fillRect(0,0,w,h)},0);hallMat=fCanvas(640,250,matText,0);hallBoard=fCanvas(416,288,boardDraw,0);
 for(const[id,x,z,ry,o]of HALL_LAYOUT(W,D,H)){const op={...(o||{})};if(op.map==='hallMap')op.map=hallMap;if(op.tex==='hallMat')op.tex=hallMat;if(op.tex==='hallBoard')op.tex=hallBoard;const p=placeFurn(g,id,x,z,ry||0,op);if(op.s){p.obj.scale.setScalar(op.s);for(const c of p.cols)c.r*=op.s}cols.push(...p.cols)}
 for(const[x,z]of[[-3,0],[3,0]]){const pl=new THREE.PointLight(0xffe2b0,.42,18,1.5);pl.position.set(x,H-1.3,z);g.add(pl)}
 furnTexture(g);const v=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshBasicMaterial({color:0x1d1320}));v.rotation.x=-Math.PI/2;v.position.y=-.32;v.userData.noFelt=true;g.add(v);
 addOutline(g);g.userData.shut.visible=false;scene.add(g);hallG=g;hallCols=cols;return g}
function roomClamp(x,z){let rx=x-game.RM.x,rz=z-game.RM.z;const m=game.RM.W/2-.45,door=Math.abs(rx)<(game.RM.door||1.1);rx=clamp(rx,-m,m);rz=clamp(rz,-game.RM.D/2+.45,door?game.RM.D/2+.3:game.RM.D/2-.45);return[game.RM.x+rx,game.RM.z+rz]}
function homeDoorNear(){if(!game.me||game.indoor)return null;for(const h of allHomes()){const id=Object.keys(houses).find(k=>houses[k]===h);if(id&&vacantHome(id))continue;const r=h.rot||0,dx=h.x+Math.sin(r)*2.1,dz=h.z+Math.cos(r)*2.1;if(Math.hypot(dx-game.me.pos.x,dz-game.me.pos.z)<1.5)return h}return null}
function homeName(h){if(h.npc)return NPCS[h.npc].name+'\'s house';const id=Object.keys(houses).find(k=>houses[k]===h);if(id===myId())return'Your house';const m=roles.members[id];return((m&&m.name)||'Someone')+'\'s house'}
let enterH=null;function askEnter(h){enterH=h;$('#enT').textContent=homeName(h);$('#enP').textContent='Step inside? Walk back out through the door to leave.';openModal('mEnter')}
$('#enGo').onclick=()=>{closeModals();if(enterH)enterHome(enterH)};
function fadeSwap(fn){const f=$('#fadeBlk');f.classList.add('on');setTimeout(()=>{fn();setTimeout(()=>f.classList.remove('on'),60)},300)}
function enterHome(h){if(game.indoor||!game.me)return;if(game.P.eq&&game.P.eq!=='camera')equip(null);closeMap();toggleBag(false);
 doorSound();fadeSwap(()=>enterNow(h))}
/* players see each other indoors (hamilton): each room has a small key (town hall 1, a home = its owner's id hashed), sent with fx 11.
   Indoors, moves go out room-local (Int16 can't hold x 1000); receivers put them back in that room's space and show the player only if they're in the same room */
function roomKey(h){if(!h)return 0;if(h.townhall)return 1;let id=Object.keys(houses).find(k=>houses[k]===h);if(!id){const n=Object.keys(npcHouses).find(k=>npcHouses[k]===h);id=n?'npc:'+n:'x'}return 2+(hash('room:'+id)%30000)}
const roomOf=k=>k===1?HALLR:ROOM;
function botRoomVis(b){b.c.g.visible=(b.room|0)===(game.indoor?roomKey(game.indoor.h):0)}/* same room (or both outside) */
function botsRoomVis(){for(const b of game.bots)if(b.net)botRoomVis(b)}
function enterNow(h){game.RM=h.townhall?HALLR:ROOM;if(h.townhall){buildHall();localNpcNote();hallMapRefresh();for(const c of hallCols)if(!colliders.includes(c))colliders.push(c)}else buildRoom();roomDecor(h.townhall?null:h);game.indoor={h,back:{x:game.me.pos.x,z:game.me.pos.z}};game.me.pos.set(game.RM.x,game.RM.y,game.RM.z+game.RM.D/2-1.6);game.me.yaw=Math.PI;game.me.wx=game.me.wz=0;game.me.by=undefined;game.me.sit=null;camF.on=false;camSnap=true;
  document.documentElement.classList.add('indoor');NET.fx(11,roomKey(h));NET.last.t=0;botsRoomVis()}
function leaveHome(now,quiet){if(!game.indoor)return;if(game.me)game.me.sit=null;if(!now)doorSound();const h=game.indoor.h,go=()=>{const r=h.rot||0;game.indoor=null;roomDecor(null);document.documentElement.classList.remove('indoor');for(const c of hallCols){const i=colliders.indexOf(c);if(i>=0)colliders.splice(i,1)}game.RM=ROOM;
  if(game.me){const od=h.townhall?3.6:2.6;game.me.pos.set(h.x+Math.sin(r)*od,0,h.z+Math.cos(r)*od);game.me.pos.y=groundY(game.me.pos.x,game.me.pos.z);game.me.yaw=r;game.me.wx=game.me.wz=0;game.me.by=undefined;camF.on=false;camSnap=true}if(!quiet)NET.fx(11,0);NET.last.t=0;botsRoomVis()};now?go():fadeSwap(go)}
function roomTick(){if(game.indoor&&game.me&&game.mode==='play'&&game.me.pos.z-game.RM.z>game.RM.D/2+.15&&!game.indoor.leaving){game.indoor.leaving=true;leaveHome()}}
/* seated: over the right shoulder, swung around by the walk keys / stick (me.sc), kept inside the room */
function seatCam(dt){const sc=game.me.sc||(game.me.sc={a:0,p:0}),H=V2;game.me.c.head.getWorldPosition(H);const a=game.me.yaw+sc.a,fx=Math.sin(a),fz=Math.cos(a),rx=-Math.cos(a),rz=Math.sin(a);
 if(game.me.sit&&game.me.sit.lie){/* in bed: a soft high shot from the side of the bed, swung by the stick */const b=a+Math.PI/2;camT.set(H.x+Math.sin(b)*2.3,H.y+1.9+sc.p*1.4,H.z+Math.cos(b)*2.3);camL.set(H.x+fx*.6,H.y,H.z+fz*.6)}
 else{camT.set(H.x-fx*2.6+rx*1.15,H.y+.6+sc.p*1.2,H.z-fz*2.6+rz*1.15);
 camL.set(H.x+fx*5+rx*.9,H.y+.1-sc.p*2.2,H.z+fz*5+rz*.9)}
 if(game.indoor&&game.RM){const w=game.RM.W/2-.35,d=game.RM.D/2-.35;camT.x=clamp(camT.x,game.RM.x-w,game.RM.x+w);camT.z=clamp(camT.z,game.RM.z-d,game.RM.z+d+1.5);camT.y=Math.min(camT.y,game.RM.y+3.2)}
 cam.position.lerp(camT,camSnap?1:1-Math.exp(-dt*5));camSnap=false;CL.lerp(camL,1-Math.exp(-dt*7));cam.lookAt(CL);
 if(Math.abs(cam.fov-baseFov)>.01){cam.fov=baseFov;cam.updateProjectionMatrix()}if(cam.view&&cam.view.enabled)cam.clearViewOffset()}
/* standing still by a door or on the dock (hamilton): stop for a moment, not just pass by, and the play camera eases in.
   Door: in and lower, from in front of the door looking past you at it. Dock: low behind you, looking out to sea for the view. */
const CM={still:0,d:0,k:0,i:0,dx:0,dz:0,nx:0,nz:1};
function camMods(dt,far,tp){const p=game.me.pos,moving=Math.hypot(game.me.wx||0,game.me.wz||0)>.25||!!sticks.L&&Math.hypot(sticks.L.dx,sticks.L.dy)>8||game.me.c.air>=0;
 CM.still=moving?0:CM.still+dt;const ok=CM.still>.55&&tp<.05&&!game.me.c.swim&&!mapOpen&&!game.indoor;
 let door=null;if(ok){if(townhall&&Math.hypot(townhall.x-p.x,townhall.z+2.7-p.z)<2.8)door={x:townhall.x,z:townhall.z+2.7,nx:0,nz:1};else{const h=homeDoorNear();if(h){const r=h.rot||0;door={x:h.x+Math.sin(r)*2.1,z:h.z+Math.cos(r)*2.1,nx:Math.sin(r),nz:Math.cos(r)}}}}
 const dk=ok&&!door&&dock&&onDock(p.x,p.z);
 if(door){CM.dx=door.x;CM.dz=door.z;CM.nx=door.nx;CM.nz=door.nz}
 CM.d=lerp(CM.d,door?1:0,1-Math.exp(-dt*(door?1.8:4)));CM.k=dk?Math.min(1,CM.k+dt/5):Math.max(0,CM.k-dt*1.6);/* dock: a slow 5 s drift down behind you (hamilton) */
 const idle=ok&&!door&&!dk&&CM.still>3;CM.i=idle?Math.min(1,CM.i+dt/3):Math.max(0,CM.i-dt*2);/* idle a few seconds: the camera settles lower */
 if(CM.i>.002){const k=sm(CM.i);camT.y=lerp(camT.y,camF.y+3.7*far,k);camT.z=lerp(camT.z,camF.z+8.6*far,k);camL.y=lerp(camL.y,camF.y+1.1,k)}
 if(CM.d>.002){const k=sm(CM.d),mx=lerp(p.x,CM.dx,.35),mz=lerp(p.z,CM.dz,.35);
  camT.x=lerp(camT.x,mx+CM.nx*5.4,k);camT.y=lerp(camT.y,p.y+2.9,k);camT.z=lerp(camT.z,mz+CM.nz*5.4,k);camL.x=lerp(camL.x,mx,k);camL.y=lerp(camL.y,p.y+1.25,k);camL.z=lerp(camL.z,mz,k)}
 if(CM.k>.002&&dock){const k=sm(CM.k),ox=dock.c,oz=-dock.s;/* out along the dock, toward the open sea */
  const sx=-oz,sz=ox;camT.x=lerp(camT.x,p.x-ox*5.6+sx*.9,k);camT.y=lerp(camT.y,p.y+2.3,k);camT.z=lerp(camT.z,p.z-oz*5.6+sz*.9,k);camL.x=lerp(camL.x,p.x+ox*14,k);camL.y=lerp(camL.y,p.y+.8,k);/* tilted down ~20% of the screen (hamilton): more sea, less sky */camL.z=lerp(camL.z,p.z+oz*14,k)}}
function roomCam(dt){const rx=game.me.pos.x-game.RM.x,k=game.RM===HALLR?.45:.3;camT.set(game.RM.x+rx*k,game.RM.y+(game.RM.camH||7.4),game.RM.z+game.RM.D/2+(game.RM.camD||5.2));cam.position.lerp(camT,camSnap?1:1-Math.exp(-dt*6));camSnap=false;camL.set(game.RM.x+rx*k,game.RM.y+.6,game.RM.z+.4);cam.lookAt(camL);
 if(Math.abs(cam.fov-baseFov)>.01){cam.fov=baseFov;cam.updateProjectionMatrix()}if(cam.view&&cam.view.enabled)cam.clearViewOffset()}
function updateCamera(dt){const out=game.P.eq==='camera'&&game.mode==='play'&&!!game.me,on=out&&game.me.c.camT>2.1;
 // whoever is in the viewfinder smiles for the photo; Thomas sometimes waves
 if(on){cam.getWorldDirection(V3);for(const o of[...game.bots,game.thomas]){if(!o||!o.c||!o.c.g.parent)continue;V4.set(o.pos.x-cam.position.x,o.pos.y+1-cam.position.y,o.pos.z-cam.position.z);const d=V4.length();
  if(d<16&&V4.normalize().dot(V3)>.93){o.c.smileT=.5;if(o===game.thomas&&!o.mim&&!(o.talk>0)&&!(o.flee>0)&&!o.c.emote&&(o.waveCD||0)<=0){o.waveCD=7;if(Math.random()<.45)o.c.emote={k:'wave',t:0}}}}}
 for(const o of[...game.bots,game.thomas]){if(!o||!o.c)continue;o.c.smileT=Math.max(0,(o.c.smileT||0)-dt);setSmile(o.c,o.c.smileT>0);if(o.waveCD>0)o.waveCD-=dt}if(game.me)game.me.c.g.visible=!(out&&game.me.c.camT>1.35)||(cam.position.distanceTo(game.me.pos)>2.2);// you're behind the lens
 $('#vf').classList.toggle('hide',!on);$('#zoomBox').classList.toggle('hide',!on||game.paused);if(on)$('#vfZ').textContent=Math.round(35*camZoom)+'mm';
 /* a clean frame: no name tags or speech bubbles while you look through the lens (only for you) */
 for(const o of[...game.bots,game.thomas])if(o&&o.c&&o.c.tag)o.c.tag.visible=!on&&!(o===game.thomas&&o.talk>0);$('#says').style.visibility=on?'hidden':'';if(on)$('#bubble').classList.add('hide');if(on)$('#vfN').textContent=String(Math.max(0,PH_MAX-photos.length)).padStart(2,'0');$('#clock').style.visibility=on?'hidden':'';$('#shutter').classList.add('hide');/* no on-screen shutter: a right-side tap (or E / click) takes the photo */if(snapCD>0)snapCD-=dt}
function snap(){if(snapCD>0||!game.me||(game.me.c.camT||0)<2.1)return;snapCD=.6;snapQ=true;const f=$('#flash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');shutterSound();haptic();NET.fx(9)}
function capturePhoto(){try{const src=R.domElement,W=src.width,H=src.height,ar=16/9;let sw=W,sh=W/ar;if(sh>H){sh=H;sw=H*ar}
 const c=document.createElement('canvas');c.width=640;c.height=360;c.getContext('2d').drawImage(src,(W-sw)/2,(H-sh)/2,sw,sh,0,0,640,360);
 const url=c.toDataURL('image/jpeg',.75);addPhoto({src:url});flyPhoto(url)}catch(e){toast('Could not take that photo')}}
// the photo you just took shrinks and flies into the menu button, like putting it in your album
function flyPhoto(src){const g=r=>{const cx=r.left+r.width/2,cy=r.top+r.height/2;return ROT?{x:cy,y:VW-cx,w:r.height,h:r.width}:{x:cx,y:cy,w:r.width,h:r.height}};
 const a=g($('#vf .fr').getBoundingClientRect()),b=g(($('.pb.me')||$('#hud')).getBoundingClientRect()),im=document.createElement('img');im.className='flyph';im.src=src;
 const w=Math.min(a.w*.62,520);im.style.width=w+'px';im.style.height=w*9/16+'px';im.style.left=a.x+'px';im.style.top=a.y+'px';$('#app').appendChild(im);
 const k=Math.max(.06,b.w/w);const an=im.animate([{left:a.x+'px',top:a.y+'px',transform:'translate(-50%,-50%) scale(1) rotate(0deg)',opacity:1,offset:0},
  {left:a.x+'px',top:a.y+'px',transform:'translate(-50%,-50%) scale(.9) rotate(-4deg)',opacity:1,offset:.3},
  {left:b.x+'px',top:b.y+'px',transform:`translate(-50%,-50%) scale(${k}) rotate(-14deg)`,opacity:.6,offset:1}],{duration:1000,easing:'cubic-bezier(.55,0,.35,1)'});
 an.onfinish=()=>{im.remove();const bu=($('.pb.me')||$('#hud'));bu.classList.remove('boing');void bu.offsetWidth;bu.classList.add('boing');setTimeout(()=>bu.classList.remove('boing'),400);tapSound()}}
function zoom(d){camZoom=clamp(camZoom*(d>0?1.35:1/1.35),1,4);$('#vfZ').textContent=Math.round(35*camZoom)+'mm'}
$('#zIn').onclick=()=>zoom(1);$('#zOut').onclick=()=>zoom(-1);
addEventListener('keydown',e=>{if(game.P.eq!=='camera'||game.mode!=='play'||e.target.tagName==='INPUT')return;if(e.code==='Equal'||e.code==='NumpadAdd')zoom(1);if(e.code==='Minus'||e.code==='NumpadSubtract')zoom(-1)});
$('#shutter').addEventListener('click',e=>{e.stopPropagation();snap()});
$('#shutter').addEventListener('pointerdown',e=>e.stopPropagation());
// photos live on this device (newest first), up to 30
const PH_MAX=30;let photos=store.get('th_photos',[])||[];
function savePhotos(){for(;;){if(store.trySet('th_photos',photos))return true;if(photos.length<=1)return false;photos.pop()}}
function addPhoto(ph){photos.unshift({id:'ph'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),t:Date.now(),...ph});if(photos.length>PH_MAX)photos.length=PH_MAX;savePhotos()}
let curPhoto=null,delArm=false;
function openPhotos(){const g=$('#pgrid');g.innerHTML=photos.length?photos.map(p=>`<button data-ph="${p.id}" aria-label="Photo${p.from?' from '+esc(p.from):''}"><img src="${p.src}" alt=""></button>`).join(''):'<p class="fempty">No photos yet. Take the camera out of your backpack and tap to snap one.</p>';openModal('mPhotos')}
$('#pgrid').addEventListener('click',e=>{const b=e.target.closest('[data-ph]');if(b)openPhoto(b.dataset.ph)});
function openPhoto(id){curPhoto=photos.find(p=>p.id===id);if(!curPhoto)return;delArm=false;$('#phDel').textContent='Delete';$('#phImg').src=curPhoto.src;
 $('#phFrom').classList.toggle('hide',!curPhoto.from);$('#phFrom').textContent=curPhoto.from?'From '+curPhoto.from:'';
 const i=photos.indexOf(curPhoto),n=photos.length;$('#phPrev').disabled=n<2;$('#phNext').disabled=n<2;$('#phN').textContent=(i+1)+' / '+n;if($('#mPhoto').classList.contains('hide'))openModal('mPhoto')}
/* arrows (and keyboard / swipe) step through the archive, wrapping round at the ends */
function stepPhoto(d){if(!curPhoto||photos.length<2)return;const i=photos.indexOf(curPhoto);openPhoto(photos[(i+d+photos.length)%photos.length].id)}
$('#phPrev').onclick=()=>stepPhoto(-1);$('#phNext').onclick=()=>stepPhoto(1);
addEventListener('keydown',e=>{if($('#mPhoto').classList.contains('hide'))return;if(e.code==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();stepPhoto(-1)}else if(e.code==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();stepPhoto(1)}},true);
{let sx=null;const im=$('#phImg');im.addEventListener('pointerdown',e=>{sx=gp(e).x});im.addEventListener('pointerup',e=>{if(sx===null)return;const dx=gp(e).x-sx;sx=null;if(Math.abs(dx)>40)stepPhoto(dx<0?1:-1)})}
$('#phBack').onclick=openPhotos;
/* save to the phone/computer: on phones the share sheet offers Save Image (Photos); elsewhere it downloads a .jpg */
$('#phSave').onclick=async()=>{if(!curPhoto)return;const d=new Date(curPhoto.t||Date.now()),name='tidehollow-'+d.toISOString().slice(0,19).replace(/[T:]/g,'-')+'.jpg';
 let blob=null;try{blob=await(await fetch(curPhoto.src)).blob()}catch(e){}
 const file=blob&&new File([blob],name,{type:blob.type||'image/jpeg'});
 if(file&&(game.touchMode||matchMedia('(pointer:coarse)').matches)&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}}
 try{const a=document.createElement('a');a.href=blob?URL.createObjectURL(blob):curPhoto.src;a.download=name;document.body.appendChild(a);a.click();a.remove();if(blob)setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Photo saved to your device')}
 catch(e){toast('Could not save. Press and hold the photo to save it instead.')}};
$('#phDel').onclick=()=>{if(!curPhoto)return;if(!delArm){delArm=true;$('#phDel').textContent='Tap again to delete';return}photos=photos.filter(p=>p!==curPhoto);savePhotos();curPhoto=null;toast('Photo deleted');openPhotos()};
$('#phSend').onclick=()=>{if(!curPhoto)return;const fl=friends();
 $('#sendList').innerHTML=`<button class="btn ghost frow" data-to="thomas"><div class="av cat"></div><div class="fi"><span class="fn">Thomas</span><span class="fh">The island cat</span></div></button>`+
  (fl.length?fl.map(f=>{const a=fixApp({...(f.app||{})});return`<button class="btn ghost frow" data-to="${esc(f.id)}"><div class="av pic"><img alt="" src="${headPic(a)}"></div><div class="fi"><span class="fn">${esc(f.name)}</span><span class="fh">${esc(f.home||'')}</span></div></button>`}).join('')
  :'<p class="fempty">Add friends from their passport to send them photos too.</p>');openModal('mSend')};
$('#sendList').addEventListener('click',async e=>{const b=e.target.closest('[data-to]');if(!b||!curPhoto||b.disabled)return;const to=b.dataset.to;
 if(to==='thomas'){game.P.thomasMail=(game.P.thomasMail|0)+1;save('mail thomas',true);closeModals();toast('Sent to Thomas! Say hi to him next time.');return}
 const f=friends().find(x=>x.id===to);if(!f)return;
 if(!NET.on||!NET.token){closeModals();toast('Sent to '+f.name+'! (Offline demo: real mail needs the live game.)');return}
 b.disabled=true;try{await NET.api('/api/mail/send',{token:NET.token,to,img:curPhoto.src,fromName:game.P.username});NET.send({t:'mailping',to});closeModals();toast('Sent to '+f.name+'! It\'s waiting in their mailbox.')}
 catch(err){b.disabled=false;toast('Could not send: '+err.message)}});
// mailbox by the dock: everyone's own mail shows here, with a badge when something's waiting
let mailbox=null,mailN=0,mailT=0;
function buildMailbox(x,z){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);g.rotation.y=Math.PI/2;g.scale.setScalar(.9);/* door faces the dock path; box about chest high on an islander */
 const post=mesh(new THREE.CylinderGeometry(.08,.1,1.1,8),tm('#8b5a3c'));post.position.y=.55;g.add(post);
 const box=mesh(new THREE.BoxGeometry(.46,.42,.7),tm('#2ec4b6'));box.position.y=1.25;g.add(box);
 const lid=mesh(new THREE.CylinderGeometry(.23,.23,.7,14,1,false,0,Math.PI),tm('#2ec4b6'));lid.rotation.z=Math.PI/2;lid.rotation.y=Math.PI/2;lid.position.y=1.46;g.add(lid);
 const door=mesh(new THREE.BoxGeometry(.4,.36,.04),tm('#fff1d0'));door.position.set(0,1.26,.36);g.add(door);
 const fp=new THREE.Group();fp.position.set(.25,1.3,-.1);g.add(fp);const fs=mesh(new THREE.BoxGeometry(.04,.4,.04),tm('#8b5a3c'));fs.position.y=.2;fp.add(fs);
 const fl=mesh(new THREE.BoxGeometry(.04,.14,.2),tm('#ff5b6b'));fl.position.set(0,.33,.09);fp.add(fl);fp.rotation.x=1.4;
 islandG.add(g);
 const cv=document.createElement('canvas');cv.width=cv.height=128;const x2=cv.getContext('2d');x2.fillStyle='#ff5b6b';x2.strokeStyle='#3a2342';x2.lineWidth=8;x2.beginPath();x2.arc(64,64,54,0,7);x2.fill();x2.stroke();
 x2.fillStyle='#fff';x2.lineWidth=6;x2.beginPath();x2.rect(32,44,64,42);x2.fill();x2.stroke();x2.beginPath();x2.moveTo(32,44);x2.lineTo(64,70);x2.lineTo(96,44);x2.stroke();
 const badge=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false}));badge.scale.set(.8,.8,.8);badge.renderOrder=5;badge.visible=false;islandG.add(badge);
 mailbox={x,z,r:.4,mail:true,g,flag:fp,badge};colliders.push(mailbox)}
function updateMailbox(dt){if(!mailbox)return;const on=mailN>0&&!mailbox.off;mailbox.badge.visible=on;if(on)mailbox.badge.position.set(mailbox.x,mailbox.g.position.y+2.75+Math.sin(game.T*3)*.12,mailbox.z);
 mailbox.flag.rotation.x=lerp(mailbox.flag.rotation.x,on?0:1.4,Math.min(1,dt*5));
 if(game.mode==='play'){mailT-=dt;if(mailT<=0)checkMail()}}
async function checkMail(){mailT=45;if(!NET.on||!NET.token)return;try{const d=await NET.api('/api/mail/count',{token:NET.token});const was=mailN;mailN=d.n|0;if(mailN>was&&game.mode==='play'&&was>=0&&mailT>0)renderHUD&&0}catch(e){}}
async function openMailbox(){const L=$('#mailList');openModal('mMail');
 if(!NET.on||!NET.token){L.innerHTML='<p class="fempty">No mail right now. (In the offline demo, mail can\'t arrive.)</p>';return}
 L.innerHTML='<p class="fempty">Opening the mailbox…</p>';
 try{const d=await NET.api('/api/mail/list',{token:NET.token});const items=(d.items||[]).sort((a,b)=>b.t-a.t);mailN=items.length;renderMail(items)}catch(e){L.innerHTML='<p class="fempty">The mailbox is stuck. Try again in a moment.</p>'}}
function renderMail(items){const L=$('#mailList');L._items=items;
 L.innerHTML=items.length?items.map(m=>`<div class="mrow"><div class="th"><img src="${m.img}" alt=""></div><div class="mi">Photo from ${esc(m.fromName||'a friend')}<small>${esc(fmtSeen(m.t))}</small></div><button class="btn alt" data-keep="${esc(m.id)}">Keep</button><button class="btn ghost" data-drop="${esc(m.id)}">Discard</button></div>`).join('')
  :'<p class="fempty">No mail right now. Photos your friends send you will show up here.</p>'}
$('#mailList').addEventListener('click',async e=>{const b=e.target.closest('[data-keep],[data-drop]');if(!b)return;const L=$('#mailList'),id=b.dataset.keep||b.dataset.drop,m=(L._items||[]).find(x=>x.id===id);if(!m)return;
 b.disabled=true;try{await NET.api('/api/mail/take',{token:NET.token,id});if(b.dataset.keep){addPhoto({src:m.img,from:m.fromName||'a friend'});toast('Saved to Photos')}else toast('Discarded');
  L._items=L._items.filter(x=>x!==m);mailN=L._items.length;renderMail(L._items)}catch(err){b.disabled=false;toast('Could not reach the mailbox: '+err.message)}});


/* ---------- island roles: mayor, co-mayors, residents ---------- */
const ROLE_NAME={mayor:'Mayor',co_mayor:'Co-Mayor',islander:'Islander',visitor:'Visitor',banned:'Banned'};
const DESK='<svg viewBox="0 0 32 32" fill="none" stroke="#3a2342" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M4 13 16 6l12 7z" fill="#fff7e8"/><path d="M7 13v11M12.5 13v11M19.5 13v11M25 13v11"/><path d="M4 26h24" stroke-width="3"/></svg>';
let roles={owner:null,members:{}},houses={},hall=null,hp=null,npcHouses={};
/* NPC homes (hamilton 2026-12-06): the mayor builds them from New Constructions for NPCs on the island, Thomas first. Stored in the island's civic data */
const NPCS={thomas:{name:'Thomas',roof:'#2ec4b6',wall:'#ffe1a0',mail:'#f4a04f'}};
const allHomes=()=>[...Object.values(houses),...Object.values(npcHouses)];
function addNpcHome(id,h,pop){const n=NPCS[id];if(!n||npcHouses[id])return;mapV++;const g=houseMesh(n.roof,false,n.wall);g.position.set(h.x,groundY(h.x,h.z),h.z);g.rotation.y=h.rot||0;islandG.add(g);
 const lab=document.createElement('div');lab.className='htag hide';lab.textContent=n.name+'\'s house';$('#app').appendChild(lab);lab.y=g.position.y+4.55;
 const col={x:h.x,z:h.z,r:1.95,house:'npc:'+id};colliders.push(col);const mb=decoMailbox(h,n.mail);
 npcHouses[id]={g,lab,col,mb,x:h.x,z:h.z,rot:h.rot||0,roof:n.roof,wall:n.wall,npc:id};if(pop){placeSound('build');puff(h.x,h.z,'#ffc93c',22);puff(h.x+1,h.z+1,'#ffffff',12)}
 if(id==='thomas'&&game.thomas&&game.island)setTimeout(()=>{if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},400)}/* he starts dropping by his new home on his walks */
function removeNpcHome(id){const h=npcHouses[id];if(!h)return;if(game.indoor&&game.indoor.h===h)leaveHome(true);mapV++;islandG.remove(h.g);h.lab.remove();if(h.mb)islandG.remove(h.mb);const i=colliders.indexOf(h.col);if(i>=0)colliders.splice(i,1);delete npcHouses[id]}
function renderNpcHomes(pop){for(const id in npcHouses)if(!(game.civic.npc||{})[id])removeNpcHome(id);for(const id in game.civic.npc||{})addNpcHome(id,game.civic.npc[id],pop)}
function myId(){return NET.on?NET.pid:game.P.id}
function roleOf(id){if(!id)return'visitor';if(id===roles.owner)return'mayor';const m=roles.members[id];return m?m.role:'visitor'}
const isAdminMe=()=>{const r=roleOf(myId());return r==='mayor'||r==='co_mayor'};
function myMember(){return roles.members[myId()]||{role:roleOf(myId())}}
function nameOfId(id){if(id===myId())return game.P.username||'You';const p=game.party.find(q=>q.id===id);if(p)return p.name;const m=roles.members[id];return(m&&m.name)||'Someone'}
function setRoles(owner,list){roles={owner:owner||null,members:{}};for(const m of list||[])roles.members[m.id]=m;for(const id in houses)removeHouse(id);for(const m of list||[])if(m.house)addHouse(m);syncHouseItem();placeMyMailbox();renderHUD()}
function upsertMember(m0){const{t,kicked,by,demoted,...m}=m0;const was=roles.members[m.id],mm=roles.members[m.id]={...(was||{}),...m};
 const hk=houseKey(mm);if(!mm.house&&houses[m.id]&&game.indoor&&game.indoor.h===houses[m.id])leaveHome(true);if(houses[m.id]&&houses[m.id].hk!==hk)removeHouse(m.id);if(mm.house&&!houses[m.id])addHouse(mm,!(was&&was.house));syncHouseItem();placeMyMailbox();renderHUD();if(hpick&&!$('#mPick').classList.contains('hide'))renderPick();if(hall)renderHallBar();
 if(!NET.on&&game.island&&!game.island.remote){game.island.members=roles.members;DB.putIsland(game.island)}}
/* the house sits in your backpack while it's yours to build on this island */
/* houses come from the town hall's Building Permits now (hamilton 2026-12-06): one per islander, mayor included; nothing lands in your pockets by itself */
const houseOk=()=>!!game.island&&isIslander()&&!myMember().house;
function syncHouseItem(){if(!game.island||game.island.title)return;const want=houseOk(),i=game.P.inv.indexOf('house');
 if(!want&&i>=0){game.P.inv[i]=null;if(game.P.eq==='house')equip(null)}store.set('th_player',game.P);if(bagOpen)renderBag()}
/* hamilton: the suit waits until the mayor has built the town hall and a home and has tried a town hall meeting */
function mayorSuit(){return!!game.island&&!(game.P.ward.shirt||[]).includes('buttonup')&&roleOf(myId())==='mayor'&&!!game.P.gotKit&&!!townhall&&!!houses[myId()]&&!vacantHome(myId())&&!!game.P.hallTried}
function mayorNeedsHouse(){if(!game.island||roleOf(myId())!=='mayor'||!game.civic.th)return false;const m=myMember();return!m.house&&!m.ready}
function mayorNeedsTH(){return!!game.island&&roleOf(myId())==='mayor'&&!game.civic.th&&!game.civic.thReady}

/* one place for messages to the island: the live server, or a stand-in for the offline demo */
function srv(o){if(NET.on&&NET.ws&&NET.ws.readyState===1)NET.send(o);else if(!NET.on)localSrv(o)}
function onWorld(m){
 if(m.t==='owner'){setRoles(m.owner,m.members);if(!NET.on&&game.island&&!game.island.remote){game.island.owner=m.owner;game.island.members=roles.members;DB.putIsland(game.island)}if(hall)renderHallBar();return}
 if(m.t==='member'){const before=roleOf(m.id);upsertMember(m);const you=m.id===myId();if(you)syncCivicItem();
  if(m.demoted)toast(m.role==='islander'?(you?'You\'re an Islander now':m.name+' is an Islander now'):(you?'You\'re a visitor on this island now':m.name+' is a visitor now'));
  if(m.kicked){toast(m.name+(m.role==='banned'?' was banned from the island':' was asked to leave'))}
  else if(m.role!==before&&!hall){if(m.role==='co_mayor')toast(you?'You\'re now a Co-Mayor!':m.name+' is now a Co-Mayor')}}
 if(m.t==='house_no'){toast(m.what==='townhall'?'That\'s too close to the town hall':'That\'s too close to another house');if(m.what==='townhall'&&roleOf(myId())==='mayor'&&!game.civic.th){game.civic.thReady=true;syncCivicItem()}}
 if(m.t==='civic'){setCivic({...m,live:true})}
 if(m.t==='path'){if(m.op==='add')gOv.set(m.x+','+m.z,'path');else gOv.delete(m.x+','+m.z);renderGround()}
 if(m.t==='notes'){game.civic.notes=m.notes||[];renderBoard();saveLocalCivic()}
 if(m.t==='note_no'){toast({kind:'Let\'s keep notes kind',slow:'Wait a moment before pinning another',full:'The board is full. Take a note down first',mine:'You can pin 3 notes at a time',empty:'Write something first'}[m.why]||'That note didn\'t stick')}
 if(m.t==='fence'){for(const[x,z,v]of m.cells||[]){const k=x+','+z;if(v==null)fenceMap.delete(k);else fenceMap.set(k,v)}game.civic.fence=Object.fromEntries(fenceMap);renderFence()}
 if(m.t==='ground'){for(const[x,z,g]of m.cells||[[m.x,m.z,m.g]]){const k=x+','+z;if(g)gOv.set(k,g);else gOv.delete(k)}renderGround()}
 if(m.t==='tree'){const c={x:m.x,z:m.z};if(m.op==='add'){if(!treeEd.add.some(a=>a[0]===m.x&&a[1]===m.z)){const ro=+m.rot||0;treeEd.add.push([m.x,m.z,m.k==='palm'?'palm':'tree',ro]);plantTree(m.x,m.z,m.k==='palm'?'palm':'tree',true,ro)}}
  else{const t=treeAt(c),i=treeEd.add.findIndex(a=>a[0]===m.x&&a[1]===m.z);if(i>=0)treeEd.add.splice(i,1);else if(t&&!treeEd.rm.includes(tKey(t)))treeEd.rm.push(tKey(t));if(t){dropTree(t);puff(m.x+.5,m.z+.5,'#7bd389',8)}}}
 if(m.t==='hall')hallMsg(m)}

/* ---------- town hall: called from your passport, run from the meeting ---------- */
$('#bAdmin').innerHTML=DESK;
$('#bAdmin').onclick=()=>{if(hall||!isAdminMe())return;closeModals();openModal('mAdmin')};
$('#adNo').onclick=()=>closeModals();
$('#adHall').onclick=()=>{if(hall)return;closeModals();srv({t:'hall',op:'call'})};
const HALL_COUNT=5;
function hallSpot(){if(game.civic.th&&townhall){buildHall();const D=HALLR.D;return{in:true,x:HALLR.x,z:HALLR.z-D/2+.85,y:.41,a:Math.PI/2,step:{x:HALLR.x+1.25,z:HALLR.z-D/2+1.75}}}/* the meeting is held inside the town hall (hamilton) */
 if(game.civic.th)return{x:game.civic.th.x,z:game.civic.th.z+3.3,a:Math.PI/2};/* out front of the town hall, the crowd facing it */if(dock){const p=dockW(3.4,0);return{x:p.x,z:p.z,a:Math.atan2(dock.s,-dock.c)}}return{x:0,z:0,a:Math.PI/2}}
const spotYaw=S=>Math.atan2(Math.cos(S.a),Math.sin(S.a)),stepTo=S=>S.step||({x:S.x+Math.cos(S.a)*1.15,z:S.z+Math.sin(S.a)*1.15});
function hallSeats(n){const S=hallSpot(),out=[];
 if(S.in){const sp=seatSpots.filter(p=>p.room===hallG).sort((a,b)=>a.z-b.z||Math.abs(a.x-HALLR.x)-Math.abs(b.x-HALLR.x));/* front rows first, middle first */
  for(let i=0;i<n;i++){const p=sp[i];if(p)out.push({x:p.x,z:p.z,yaw:p.yaw,seat:p.y});else{const k=i-sp.length,row=Math.floor(k/6),x=HALLR.x+((k%6)-2.5)*1.25,z=HALLR.z+4.4-row*.9;out.push({x,z,yaw:Math.PI,stand:true})}}return out}let row=0,left=n,i=0;while(left>0){const cap=row===0?5:7,k=Math.min(cap,left),R=5.2+row*2;
  for(let j=0;j<k;j++){const a=S.a+(k===1?0:(j/(k-1)-.5)*(row===0?1.25:1.45));let x=S.x+Math.cos(a)*R,z=S.z+Math.sin(a)*R;
   for(let t=0;t<12&&(!walkable(x,z)||isSwim(x,z));t++){x*=.97;z*=.97}out.push({x,z,yaw:Math.atan2(S.x-x,S.z-z)});i++}left-=k;row++}return out}
function hallMsg(m){
 if(m.op==='call'){startHall(m);return}
 if(!hall)return;
 if(m.op==='seat'){if(!hall.seats.includes(m.id))hall.seats.push(m.id);if(hall.phase==='meet')layoutHall();renderHallBar();return}
 if(m.op==='vote'){hall.vote={id:m.id,name:m.name,until:performance.now()+(m.secs||20)*1000,voted:m.by===myId(),yes:m.yes|0,no:m.no|0};closePick();showVote();renderHallBar();return}
 if(m.op==='tally'&&hall.vote){hall.vote.yes=m.yes;hall.vote.no=m.no;showVote();return}
 if(m.op==='result'){$('#voteCard').classList.add('hide');hall.vote=null;if(m.member)upsertMember(m.member);
  if(!m.pass){banner('The island voted no ('+m.yes+' to '+m.no+')','');setTimeout(()=>{if(hall&&!hall.welcome)hideBanner()},2600);renderHallBar();return}
  cheer(m.id,m.name,m.name+' joins the island!');return}
 if(m.op==='cheer'){cheer(m.id,m.name,m.text);return}
 if(m.op==='floor'){hall.floor=m.id;if(hall.phase==='meet')applyFloor();renderHallBar();
  if(m.id!==hall.by)toast(m.id===myId()?'You have the floor! Everyone can hear you':m.name+' has the floor');else if(hall.by!==myId())toast(nameOfId(hall.by)+' has the floor again');return}
 if(m.op==='end'){endHallLocal();toast(m.why==='left'?'The mayor left, so the meeting is over':'The meeting is over')}}
function cheer(id,name,text){if(!hall||hall.phase!=='meet'||!hall.at[id]){toast(text);return}hall.welcome={id,name,text,t:0};closePick();renderHallBar()}
function banner(t,n){$('#hallTxt').textContent=t;$('#hallN').textContent=n;$('#hallBan').classList.remove('hide')}
function hideBanner(){$('#hallBan').classList.add('hide')}
function startHall(m){if(!game.P.hallTried){game.P.hallTried=true;store.set('th_player',game.P)}if(game.indoor&&!(game.indoor.h===townhall&&hallSpot().in))leaveHome(true);if(game.me)game.me.sit=null;closeModals();toggleBag(false);closeMap();toggleEmotes(false);stopEmote();if(game.P.eq)equip(null);cancelHousePlace();if(game.thomas&&game.thomas.talk>0){game.thomas.talk=0;game.thomas.pages=null;$('#bubble').classList.add('hide')}
 hall={by:m.by,name:m.name,role:m.role,seats:m.seats||[],phase:'count',t:0,t0:performance.now(),talk:0,orbit:0,floor:m.floor||m.by};renderEq();
 if(m.now){enterMeeting();toast((m.role==='co_mayor'?'Co-Mayor ':'Mayor ')+m.name+' is holding a town meeting. Take a seat!');return}
 const title=(m.role==='co_mayor'?'Co-Mayor ':'Mayor ')+(m.by===myId()?'You':m.name);banner((m.by===myId()?'You have':title+' has')+' called for a town meeting in…',String(HALL_COUNT))}
function enterMeeting(){hall.phase='meet';hideBanner();document.documentElement.classList.add('hallon');
 closeModals();toggleBag(false);closeMap();toggleEmotes(false);if(game.P.eq)equip(null);cancelHousePlace();if(game.me){game.me.c.act=null;if(game.me.c.emote&&game.me.c.emote.k!=='sit')stopEmote()}
 if(hallSpot().in&&game.me){if(game.indoor&&game.indoor.h!==townhall)leaveHome(true,true);if(!game.indoor)enterNow(townhall);game.me.sit=null;$('#fadeBlk').classList.add('on');setTimeout(()=>$('#fadeBlk').classList.remove('on'),350)}
 layoutHall();for(const b of game.bots)if(!b.net)b.tgt=null;renderHallBar();
 camT.set(hall.spot.x-14,6,hall.spot.z);if(hall.spot.in)hallCam(0,true);cam.position.copy(camT)}
function layoutHall(){const S=hallSpot(),list=[...hall.seats.filter(id=>id!==hall.by&&game.party.some(p=>p.id===id)),...(game.thomas?['thomas']:[])],seats=hallSeats(list.length);
 hall.spot=S;hall.base={};list.forEach((id,i)=>hall.base[id]=seats[i]);hall.base[hall.by]={x:S.x,z:S.z,y:S.y,yaw:spotYaw(S),stand:true};applyFloor()}
/* whoever has the floor stands on the dock; the one who called the meeting takes their seat */
function applyFloor(){const S=hall.spot,f=hall.base[hall.floor]?hall.floor:hall.by;hall.floor=f;hall.at={...hall.base};
 if(f!==hall.by){hall.at[hall.by]={...hall.base[f]};hall.at[f]={x:S.x,z:S.z,y:S.y,yaw:spotYaw(S),stand:true}}
 for(const id in hall.at){const c=seatedC(id);if(c&&hall.at[id].stand&&c.emote&&c.emote.k==='sit')c.emote=null}}
function renderReactBar(){const on=!!hall&&hall.phase==='meet'&&!!hall.at[myId()]&&!hall.vote;$('#reactBar').classList.toggle('hide',!on);document.documentElement.classList.toggle('hallrun',!!hall&&hall.by===myId())}
$('#reactBar').innerHTML=REACTS.map(k=>`<button class="btn ghost" data-react="${k}" type="button">${REACT_NAME[k]}</button>`).join('');
$('#reactBar').addEventListener('click',e=>{const b=e.target.closest('[data-react]');if(b)doReact(b.dataset.react)});
function renderHallBar(){renderReactBar();const bar=$('#hallBar'),show=!!hall&&hall.phase==='meet'&&hall.by===myId()&&!hall.welcome;bar.classList.toggle('hide',!show);if(!show)return;
 const busy=!!hall.vote,mayor=roleOf(myId())==='mayor',given=hall.floor!==hall.by;
 $('#hbDemote').classList.toggle('hide',!mayor);$('#hbFloor').textContent=given?'Retake the floor':'Give the Floor';
 for(const q of['#hbPromote','#hbDemote','#hbKick','#hbFloor'])$(q).disabled=busy}
function endHallLocal(silent){if(!hall)return;const H=hall;hall=null;document.documentElement.classList.remove('hallon');hideBanner();closePick();$('#hallTag').classList.add('hide');$('#reactBar').classList.add('hide');$('#hallBar').classList.add('hide');$('#voteCard').classList.add('hide');
 if(game.me){if(game.me.c.emote&&game.me.c.emote.k==='sit')game.me.c.emote=null;game.me.c.hand=0}
 for(const b of game.bots){if(b.c.emote&&b.c.emote.k==='sit')b.c.emote=null;b.c.hand=0;b.wait=1+Math.random()*2}
 if(game.thomas){game.thomas.c.emote=null;game.thomas.c.hand=0}
 if(H.spot&&H.spot.in){const t=townhall||{x:0,z:0};if(game.indoor&&game.indoor.h===townhall&&game.me)leaveHome();/* everyone files back out onto the steps */
  for(const b of game.bots){if(b.pos.x>900){const a=Math.random()*Math.PI,r=3.6+Math.random()*2.5;b.pos.set(t.x+Math.cos(a)*r,0,t.z+Math.sin(a)*r);b.pos.y=groundY(b.pos.x,b.pos.z);b.tx=b.pos.x;b.tz=b.pos.z;b.c.g.position.copy(b.pos)}b.c.g.visible=!b.inside}
  if(game.thomas&&game.thomas.pos.x>900){game.thomas.pos.set(t.x+1.5,0,t.z+3.8);game.thomas.pos.y=groundY(game.thomas.pos.x,game.thomas.pos.z)}}
 renderEq()}
function seatedC(id){if(id===myId())return game.me&&game.me.c;if(id==='thomas')return game.thomas&&game.thomas.c;const p=game.bots.find(b=>b.id===id);return p&&p.c}
function hallStepY(){return hall&&hall.spot&&hall.spot.in?.41:0}/* the walk-up ends on the stage */
function walksUp(id){const w=hall.welcome;return!!w&&w.id===id&&id!==hall.floor}/* the honoured player walks up to shake hands */
function hallMe(dt){const a=hall.at[myId()];let moving=false;
 if(walksUp(myId())&&a){const S=hall.spot,{x:tx,z:tz}=stepTo(S);const dx=tx-game.me.pos.x,dz=tz-game.me.pos.z,d=Math.hypot(dx,dz);
  if(d>.08){const sp=Math.min(d,3.2*dt);game.me.pos.x+=dx/d*sp;game.me.pos.z+=dz/d*sp;game.me.yaw=Math.atan2(dx,dz);moving=true;game.me.c.emote=null}else game.me.yaw=Math.atan2(S.x-game.me.pos.x,S.z-game.me.pos.z)}
 else if(a){game.me.pos.x=a.x;game.me.pos.z=a.z;game.me.yaw=a.yaw;if(!a.stand&&(!game.me.c.emote||game.me.c.emote.k!=='sit'))game.me.c.emote={k:'sit',t:0,seat:a.seat}}
 game.me.c.swim=false;game.me.pos.y=baseY(game.me,dt)+(walksUp(myId())?hallStepY():(a&&a.y)||0);game.me.c.g.position.copy(game.me.pos);game.me.c.g.rotation.y=game.me.yaw;animChar(game.me.c,dt,moving,1)}
function hallBot(b,dt){const a=hall.at[b.id];if(!a)return false;let moving=false;
 if(walksUp(b.id)){const S=hall.spot,{x:tx,z:tz}=stepTo(S),dx=tx-b.pos.x,dz=tz-b.pos.z,d=Math.hypot(dx,dz);if(d>.08){const sp=Math.min(d,3.2*dt);b.pos.x+=dx/d*sp;b.pos.z+=dz/d*sp;b.c.g.rotation.y=Math.atan2(dx,dz);moving=true;b.c.emote=null}else b.c.g.rotation.y=Math.atan2(S.x-b.pos.x,S.z-b.pos.z)}
 else{b.pos.x=a.x;b.pos.z=a.z;b.c.g.rotation.y=a.yaw;if(!a.stand&&(!b.c.emote||b.c.emote.k!=='sit'))b.c.emote={k:'sit',t:0,seat:a.seat}}
 b.c.g.visible=true;b.c.swim=false;b.pos.y=groundY(b.pos.x,b.pos.z)+(walksUp(b.id)?hallStepY():a.y||0);b.c.g.position.copy(b.pos);animChar(b.c,dt,moving,.8);return true}
function hallThomas(th,dt){const a=hall.at.thomas;if(!a)return false;th.pos.x=a.x;th.pos.z=a.z;th.yaw=a.yaw;th.talk=0;th.mim=false;
 if(!th.c.emote||th.c.emote.k!=='sit')th.c.emote={k:'sit',t:0,seat:a.seat};th.pos.y=groundY(a.x,a.z);th.c.g.position.copy(th.pos);th.c.g.rotation.y=a.yaw;animChar(th.c,dt,false,.5);return true}
function hallCam(dt,snap){const S=hall.spot;if(S.in){hall.orbit+=dt*.16;const sw=Math.sin(hall.orbit);camT.set(HALLR.x+sw*2.4,HALLR.y+6.6+Math.sin(hall.orbit*.7)*.3,HALLR.z+HALLR.D/2+3);if(snap){cam.position.copy(camT)}else cam.position.lerp(camT,1-Math.exp(-dt*1.6));camL.set(HALLR.x+sw*.8,HALLR.y+.9,HALLR.z-1.4);cam.lookAt(camL);
  if(Math.abs(cam.fov-baseFov)>.01){cam.fov=baseFov;cam.updateProjectionMatrix()}if(cam.view&&cam.view.enabled)cam.clearViewOffset();return}hall.orbit+=dt*.16;const ang=S.a+Math.sin(hall.orbit)*1.05,R=11.5;/* sweeps back and forth around the crowd, the speaker in the middle */
 camT.set(S.x+Math.cos(ang)*R,4.6+Math.sin(hall.orbit*.7)*.8,S.z+Math.sin(ang)*R);cam.position.lerp(camT,1-Math.exp(-dt*1.6));camL.set(S.x+Math.cos(S.a)*1.2,1.3,S.z+Math.sin(S.a)*1.2);cam.lookAt(camL)}
function updateHall(dt){if(!hall)return;hall.t+=dt;
 if(hall.phase==='count'){const n=Math.ceil(HALL_COUNT-(performance.now()-hall.t0)/1000);/* wall clock, so slow phones keep in step */if(n>0)$('#hallN').textContent=String(n);else enterMeeting();return}
 hall.talk=Math.max(0,hall.talk-dt);const k=Math.min(1,hall.talk*2);let i=0;/* heads bob while the speaker talks */
 for(const id in hall.at){const c=seatedC(id);i++;if(!c||id===hall.floor)continue;c.head.rotation.x=(c.head.rotation.x||0)*.6+Math.sin(game.T*9+i*1.7)*.16*k;c.head.rotation.z=Math.sin(game.T*4.5+i)*.07*k}
 if(!NET.on)for(const b of game.bots){if(!hall.at[b.id]||b.id===hall.floor||b.c.react)continue;b.rT=(b.rT??3+Math.random()*6)-dt*(hall.talk>0?2.5:1);if(b.rT<=0){b.rT=5+Math.random()*9;react(b.c,REACTS[Math.floor(Math.random()*REACTS.length)])}}/* offline test friends react too */
 if(hall.vote&&!$('#voteCard').classList.contains('hide'))showVote();
 const w=hall.welcome;if(w){w.t+=dt;const S=hall.spot,solo=w.id===hall.floor,a=seatedC(w.id),b=solo?null:seatedC(hall.floor);
  const pos=w.id===myId()?game.me.pos:(game.bots.find(x=>x.id===w.id)||{}).pos,there=solo||(pos&&Math.hypot(pos.x-stepTo(S).x,pos.z-stepTo(S).z)<.3);
  if(there||w.t>4.5){w.shake=(w.shake||0)+dt;if(!solo){const s=Math.sin(game.T*14)*.25;for(const c of[a,b])if(c){c.arms[1].rotation.x=-1.35+s;c.arms[1].rotation.z=.15}}
   if(!w.said){w.said=true;banner(w.text,'🎉');puff(S.x-.6,S.z,'#ffc93c',18);tapSound()}
   if(w.shake>3.2){hideBanner();hall.welcome=null;for(const c of[a,b])if(c){c.arms[1].rotation.x=0;c.arms[1].rotation.z=0}renderHallBar()}}}}
function showVote(){const v=hall.vote,left=Math.max(0,Math.ceil((v.until-performance.now())/1000)),c=$('#voteCard');c.classList.remove('hide');
 const mine=v.id===myId();$('#vTxt').textContent=mine?'Everyone is voting on whether you can live on '+game.island.name+'!':'Should '+v.name+' live on '+game.island.name+'?';
 $('#vBtns').classList.toggle('hide',mine||v.voted);$('#vInfo').textContent=(v.voted?'Thanks for voting! ':'')+v.yes+' yes · '+v.no+' no · '+left+'s'}
$('#vYes').onclick=()=>{if(!hall||!hall.vote)return;hall.vote.voted=true;srv({t:'hall',op:'vote',yes:true});showVote()};
$('#vNo').onclick=()=>{if(!hall||!hall.vote)return;hall.vote.voted=true;srv({t:'hall',op:'vote',yes:false});showVote()};
/* meeting tools: pick a player, then what to do */
let hpick=null;
function hallPeople(f){return Object.keys((hall&&hall.base)||{}).filter(id=>id!=='thomas'&&id!==myId()&&game.party.some(p=>p.id===id)&&(!f||f(id)))}
function openPick(kind){if(!hall||hall.vote||hall.welcome)return;hpick={kind,id:null};renderPick();openModal('mPick')}
function closePick(){if(hpick&&!$('#mPick').classList.contains('hide'))closeModals();hpick=null}
function renderPick(){if(!hpick||!hall)return;const k=hpick.kind,meMayor=roleOf(myId())==='mayor';
 if(k==='promote'&&hpick.id){const id=hpick.id,r=roleOf(id);$('#pkTitle').textContent='Promote '+nameOfId(id);const o=[];
  if(r==='visitor')o.push(['islander','Promote to Islander','Everyone votes. If yes, they get a house.']);
  if(r==='visitor'||r==='islander')o.push(['co_mayor','Promote to Co-Mayor','They can call and run town halls too.']);
  if(meMayor&&r!=='mayor')o.push(['mayor','Promote to Mayor','Give them the island. You become a Co-Mayor.']);
  $('#pkList').innerHTML=o.length?o.map(([v,l,h])=>`<button class="btn ghost frow" data-to="${v}" type="button"><div class="fi"><span class="fn">${l}</span><span class="fh">${h}</span></div></button>`).join(''):'<p class="fempty">There\'s nothing higher to promote them to.</p>';return}
 const list=hallPeople(id=>{const r=roleOf(id);if(k==='promote')return r!=='mayor'&&r!=='banned'&&(r!=='co_mayor'||meMayor);if(k==='demote')return r==='co_mayor'||r==='islander';if(k==='kick')return r!=='mayor';return true});
 $('#pkTitle').textContent={promote:'Promote',demote:'Demote',kick:'Kick',floor:'Give the Floor'}[k];
 $('#pkList').innerHTML=list.length?list.map(id=>{const r=roleOf(id),kk=(roles.members[id]||{}).kicks|0,hint=k==='kick'?(kk?'Kicked '+kk+' of 3 times':'3 kicks is a ban'):k==='demote'?(r==='co_mayor'?'Back to Islander':'Back to Visitor, and their house comes down'):k==='floor'?'Stands on the dock and talks to everyone':'';
  return`<button class="btn ghost frow" data-pid="${esc(id)}" type="button"><div class="fi"><span class="fn">${esc(nameOfId(id))}</span><span class="fh">${ROLE_NAME[r]}${hint?' · '+hint:''}</span></div></button>`}).join('')
  :'<p class="fempty">'+(k==='demote'?'Nobody here can be demoted.':'Nobody here for that right now.')+'</p>'}
function armRow(b,txt){b.dataset.arm=1;b.classList.add('arm');const f=b.querySelector('.fh');if(f)f.textContent=txt;setTimeout(()=>{if(b.isConnected&&b.dataset.arm)renderPick()},3000)}
$('#pkList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!hpick||!hall)return;
 if(b.dataset.to){const to=b.dataset.to,id=hpick.id;if(to==='mayor'&&!b.dataset.arm){armRow(b,'Tap again to give '+nameOfId(id)+' the island');return}closePick();srv({t:'hall',op:'promote',id,to});return}
 const id=b.dataset.pid;if(!id)return;
 if(hpick.kind==='promote'){hpick.id=id;renderPick();return}
 if(hpick.kind==='floor'){closePick();srv({t:'hall',op:'floor',id});return}
 if(!b.dataset.arm){const nm=nameOfId(id);armRow(b,hpick.kind==='kick'?(((roles.members[id]||{}).kicks|0)>=2?'Tap again to ban '+nm:'Tap again to kick '+nm):'Tap again to demote '+nm);return}
 const kind=hpick.kind;closePick();srv({t:'hall',op:kind,id})});
$('#hbPromote').onclick=()=>openPick('promote');$('#hbDemote').onclick=()=>openPick('demote');$('#hbKick').onclick=()=>openPick('kick');
$('#hbFloor').onclick=()=>{if(!hall)return;if(hall.floor!==hall.by)srv({t:'hall',op:'floor',id:myId()});else openPick('floor')};
$('#hbEnd').onclick=()=>{if(hall&&hall.by===myId())srv({t:'hall',op:'end'})};

/* ---------- houses ---------- */
function houseMesh(col,ghost,wallC){const g=new THREE.Group(),M=c=>{const m=tm(c);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};
 /* sized to the islanders (about 1.8 m tall): the door clears the tallest one, the house still fits its 4 x 4 plot */
 const W=3.4,D=2.8,H=2.6;
 const wall=mesh(new THREE.BoxGeometry(W,H,D),M(wallC||'#fff1d0'));wall.position.y=H/2;g.add(wall);
 const roof=mesh(new THREE.ConeGeometry(2.75,1.75,4),M(col||'#ff7a6b'));roof.rotation.y=Math.PI/4;roof.scale.set(1,1,.88);roof.position.y=H+.86;g.add(roof);
 const door=mesh(new THREE.BoxGeometry(.95,2.15,.06),M('#8b5a3c'));door.position.set(0,1.075,D/2+.01);g.add(door);
 const knob=mesh(new THREE.SphereGeometry(.065,8,6),M('#ffc93c'),false);knob.position.set(.3,1.05,D/2+.06);g.add(knob);
 for(const sx of[-1.12,1.12]){const w=mesh(new THREE.BoxGeometry(.7,.7,.06),M('#7fd3e6'));w.position.set(sx,1.5,D/2+.01);g.add(w)}
 const ch=mesh(new THREE.BoxGeometry(.4,1,.4),M('#c98d5a'));ch.position.set(.85,H+1.15,-.4);g.add(ch);
 const step=mesh(new THREE.BoxGeometry(1.3,.14,.5),M('#d9b779'));step.position.set(0,.07,D/2+.25);g.add(step);
 if(!ghost){feltify(g);addOutline(g)}return g}
const vacantHome=id=>!['mayor','co_mayor','islander'].includes(roleOf(id));/* its owner isn't an islander any more: locked until they are again */
function houseKey(m){return JSON.stringify([m.house||null,m.style||null,vacantHome(m.id)])}
function addHouse(m,pop){mapV++;if(!m.house||houses[m.id])return;const h=m.house,st=m.style||{},isMe=m.id===myId(),p=game.party.find(q=>q.id===m.id),col=st.roof||(isMe?game.P.app.topC:p&&p.app&&p.app.topC)||'#ff7a6b';
 const g=houseMesh(col,false,st.wall);g.position.set(h.x,groundY(h.x,h.z),h.z);g.rotation.y=h.rot||0;islandG.add(g);
 const nm=m.name||'Someone',vac=vacantHome(m.id),lab=document.createElement('div');lab.className='htag hide'+(isMe&&!vac?' mine':'')+(vac?' vacant':'');
 lab.innerHTML=vac?'Islander\'s Home'+(roleOf(myId())==='mayor'?`<button type="button" class="hdel" data-hdel="${esc(m.id)}" aria-label="Remove this empty home">${TRASH_SVG}</button>`:''):esc(isMe?'Your house':nm+'\'s house')+(isMe?'<button type="button" data-hedit aria-label="Edit your house">'+PENCIL+'</button>':'');$('#app').appendChild(lab);lab.y=g.position.y+4.55;
 const col_={x:h.x,z:h.z,r:1.95,house:m.id};colliders.push(col_);
 let mb=null;if(!isMe||vac){mb=decoMailbox(h,st.mail);}
 houses[m.id]={g,lab,col:col_,mb,x:h.x,z:h.z,rot:h.rot||0,roof:col,wall:st.wall,hk:houseKey(m),mail:st.mail||''};if(pop){placeSound('build');puff(h.x,h.z,'#ffc93c',22);puff(h.x+1,h.z+1,'#ffffff',12)}if(isMe)placeMyMailbox()}
function removeHouse(id){mapV++;const h=houses[id];if(!h)return;islandG.remove(h.g);h.lab.remove();if(h.mb)islandG.remove(h.mb);const i=colliders.indexOf(h.col);if(i>=0)colliders.splice(i,1);delete houses[id]}
function mailSpot(h){const r=h.rot||0,c=Math.cos(r),s=Math.sin(r),lx=2.3,lz=1.9;return{x:h.x+lx*c+lz*s,z:h.z-lx*s+lz*c}}
function decoMailbox(h,mc){const p=mailSpot(h),g=new THREE.Group();g.position.set(p.x,groundY(p.x,p.z),p.z);g.rotation.y=h.rot||0;g.scale.setScalar(1);/* door faces the camera; the box sits about chest high on an islander */
 const post=mesh(new THREE.CylinderGeometry(.07,.09,1,8),tm('#8b5a3c'));post.position.y=.5;g.add(post);const box=mesh(new THREE.BoxGeometry(.4,.36,.6),tm(mc||'#2ec4b6'));box.position.y=1.12;g.add(box);
 const dr=mesh(new THREE.BoxGeometry(.32,.28,.04),tm('#fff1d0'));dr.position.set(0,1.12,.31);g.add(dr);islandG.add(g);return g}
/* your own mailbox moves to the front of your house */
function placeMyMailbox(){if(!mailbox)return;const h=vacantHome(myId())?null:houses[myId()];/* no house (or locked out of it): no mailbox until you have one */
 mailbox.off=!h;mailbox.g.visible=!!h;{const i=colliders.indexOf(mailbox);if(h&&i<0)colliders.push(mailbox);if(!h&&i>=0)colliders.splice(i,1)}if(!h)return;const p=mailSpot(h);
 if(mailbox.homeX===undefined){mailbox.homeX=mailbox.x;mailbox.homeZ=mailbox.z}mailbox.x=p.x;mailbox.z=p.z;mailbox.g.position.set(p.x,groundY(p.x,p.z),p.z);mailbox.g.rotation.y=h?(h.rot||0):Math.PI/2;/* at a house the door faces the camera */
 const mc=(h&&h.mail)||'#2ec4b6';for(const k of[1,2]){const o=mailbox.g.children[k];if(o&&o.material&&o.material.color)o.material.color.set(mc)}}
/* an element's box in game coordinates (the game is turned sideways on portrait phones) */
function appRect(el){const r=el.getBoundingClientRect(),a=$('#app').getBoundingClientRect();if(Math.abs(a.width-gW())<2)return{left:r.left-a.left,top:r.top-a.top,right:r.right-a.left,bottom:r.bottom-a.top};return{left:el.offsetLeft,top:el.offsetTop,right:el.offsetLeft+el.offsetWidth,bottom:el.offsetTop+el.offsetHeight}}
function updateHouses(dt){flushToasts();if(!game.me)return;const hbs=[...$('#hud').children].map(appRect);
 /* walking up to a house (hamilton 2026-12-06): its owner's name pops up above YOUR head; only the closest house, within a few steps */
 let nearH=null,nd=6.2;for(const h of allHomes()){const d=Math.hypot(h.x-game.me.pos.x,h.z-game.me.pos.z);if(d<nd){nd=d;nearH=h}}
 for(const h of[...allHomes(),...(townhall?[townhall]:[])]){const free=!(game.P.eq==='camera')&&!hall&&game.mode==='play'&&!game.paused,on=free&&(h.townhall?Math.hypot(h.x-game.me.pos.x,h.z-game.me.pos.z)<12:h===nearH);
  let ok=false;if(on){if(h.townhall)V.set(h.x,h.lab.y,h.z);else V.set(game.me.pos.x,game.me.pos.y+2.55,game.me.pos.z);V.project(cam);const y=(-V.y*.5+.5)*gH(),x=(V.x*.5+.5)*gW(),w=h.lab.offsetWidth||h.lw||170,hh=h.lab.offsetHeight||h.lh||42;if(h.lab.offsetWidth){h.lw=w;h.lh=hh}/* sizes kept from when it was showing, so it doesn't flicker */const hit=(x,y)=>y-hh<4||hbs.some(hb=>y>hb.top&&y-hh<hb.bottom&&x+w/2>hb.left&&x-w/2<hb.right);let lx=x,ly=y;ok=V.z<1&&!hit(lx,ly);
   if(!ok&&V.z<1&&!h.townhall){V.set(game.me.pos.x,game.me.pos.y+1.55,game.me.pos.z).project(cam);lx=(V.x*.5+.5)*gW()+w/2+34;ly=(-V.y*.5+.5)*gH()+hh/2;ok=!hit(lx,ly)}/* under the name boxes: it sits beside your head instead */
   if(ok){h.lab.style.left=lx+'px';h.lab.style.top=ly+'px'}}/* sits over its house; if that's under the name boxes it just hides */
  h.lab.classList.toggle('hide',!ok)}
 if(hp)updateHousePlace()}
/* placing your house: a see-through preview that faces the camera, an outline on the ground, then a confirm */
function makePlot(W,D,N=14){const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0x111111});
 for(const[x,z,w,d]of[[0,-D/2,W+.08,.08],[0,D/2,W+.08,.08],[-W/2,0,.08,D],[W/2,0,.08,D]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,.03,d),m);b.position.set(x,0,z);g.add(b)}
 const fill=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshBasicMaterial({color:0x111111,transparent:true,opacity:.1,depthWrite:false}));fill.rotation.x=-Math.PI/2;g.add(fill);g.userData.fill=fill;
 const pts=[];for(let i=-N/2;i<=N/2;i++){pts.push(i,0,-N/2,i,0,N/2,-N/2,0,i,N/2,0,i)}const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
 const grid=new THREE.LineSegments(gg,new THREE.LineBasicMaterial({color:0x3a2342,transparent:true,opacity:.22,depthWrite:false}));grid.position.y=-.01;g.add(grid);
 g.visible=false;scene.add(g);return g}
const hl3=makePlot(4,4),hl8=makePlot(8,4,18),hlDock=makePlot(DOCK_L+1.4,3.2,0);
/* the dock goes on the beach and reaches out over the water */
function dockWhy(x,z,rot){const c=Math.cos(rot),s=Math.sin(rot),W=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
 const[ax,az]=W(-1.4,0),k=gCell(ax,az);if(k<0||isSwim(ax,az)||G.base[k]===G_SEA||gOv.get(Math.floor(ax)+','+Math.floor(az))==='water'||landY(ax,az)<-.25)return'Start the dock on the beach';
 if(landY(ax,az)>.2)return'Start the dock on the beach, not the grass';
 const[fx,fz]=W(DOCK_L,0);if(Math.hypot(fx,fz)<SWIM_AT*shapeF(Math.atan2(fz,fx)))return'The dock needs to reach out over the sea';
 for(let u=-1.6;u<=DOCK_L;u+=.5)for(const v of[-1.6,0,1.6]){const[px,pz]=W(u,v);
  if(allHomes().some(h=>Math.abs(h.x-px)<2.3&&Math.abs(h.z-pz)<2.3)||(game.civic.th&&Math.abs(game.civic.th.x-px)<4.3&&Math.abs(game.civic.th.z-pz)<2.8))return'A building is in the way';
  if(trees.some(t=>Math.hypot(t.x-px,t.z-pz)<t.r+.3))return'A tree is in the way'}
 return''}
/* turning (hamilton 2026-12-07): homes and docks while placing, trees before planting. Not paths, not the town hall */
function canRot(){return game.mode==='play'&&!hall&&((hp&&hp.kind!=='townhall')||(!hp&&!!PERMIT[game.P.eq]&&(!!PERMIT[game.P.eq].tr||!!PERMIT[game.P.eq].fe)))}
function renderRot(){const b=$('#bRot');if(b)b.classList.toggle('hide',!canRot());fenceBarShow()}
function rotateBuild(){if(!canRot())return;tapSound();if(!hp&&game.P.eq==='fence'){game.P.fenceRot=game.P.fenceRot?0:1;store.set('th_player',game.P);toast(game.P.fenceRot?'A lone fence now runs front to back':'A lone fence now runs side to side');return}if(hp){hp.rot=(hp.rot+(hp.kind==='dock'||hp.obj==='bridge'?Math.PI/4:Math.PI/2))%(Math.PI*2);updateHousePlace();return}game.P.treeRot=((game.P.treeRot||0)+Math.PI/4)%(Math.PI*2)}
function startHousePlace(kind='house'){if(hp||!game.me)return;if(OBJ_OF(kind)){objPlaceStart(OBJ_OF(kind));return}const th=kind==='townhall',npc=kind==='npchome',dk=kind==='dock',g=dk?dockMesh(true):th?townhallMesh(true):npc?houseMesh(NPCS.thomas.roof,true,NPCS.thomas.wall):houseMesh(game.P.app.topC,true);scene.add(g);const fx=Math.sin(game.me.yaw),fz=Math.cos(game.me.yaw),far=th?7:4.5;
 const out=Math.round(-Math.atan2(game.me.pos.z,game.me.pos.x)/(Math.PI/4))*(Math.PI/4);/* a new dock points out to sea from where you stand */
 hp={kind,W:th?8:HOUSE_CELLS,D:th?4:HOUSE_CELLS,hl:dk?hlDock:th?hl8:hl3,g,x:0,z:0,rot:dk?out:0,ok:false,tx:game.me.pos.x+fx*far,tz:game.me.pos.z+fz*far};hp.hl.visible=true;toggleBag(false);renderRot();
 $('#mHouse h2').textContent=dk?'Build the dock here?':th?'Build the town hall here?':npc?'Build Thomas\'s house here?':'Put your house here?';$('#hsYes').textContent=th?'Build the town hall':'Build it here';
 const what=dk?'the dock':th?'the town hall':npc?'Thomas\'s house':'the house';toast(game.touchMode?`Drag ${what} where you want it, then tap it to build`:`Move ${what} with your mouse, then click to build`)}
function cancelHousePlace(){if(!hp)return;if(hp.g)scene.remove(hp.g);hp.hl.visible=false;hp=null;renderRot();if($('#mHouse')&&!$('#mHouse').classList.contains('hide'))closeModals()}
function updateHousePlace(){if(hp.obj){objPlaceUpdate();return}const x=Math.round(hp.tx),z=Math.round(hp.tz),H=hp.W/2,HD=hp.D/2,TH=hp.kind==='townhall';/* snaps to the grid: a house plot is 4 by 4 cells, the town hall 8 by 4 */
 if(hp.kind==='dock'){const why=dockWhy(x,z,hp.rot);hp.x=x;hp.z=z;hp.ok=!why;hp.why=why;hp.g.position.set(x,0,z);hp.g.rotation.y=hp.rot;
  const c=Math.cos(hp.rot),s=Math.sin(hp.rot),u=(DOCK_L-1.4)/2;hp.hl.position.set(x+u*c,.48,z-u*s);hp.hl.rotation.y=hp.rot;hp.hl.children.slice(0,4).forEach(b=>b.material.color.set(hp.ok?0x111111:0xd63a2c));hp.hl.userData.fill.material.color.set(hp.ok?0x111111:0xd63a2c);return}
 let why='';
 for(let cx=x-H;cx<x+H&&!why;cx++)for(let cz=z-HD;cz<z+HD&&!why;cz++){const px=cx+.5,pz=cz+.5;if(!walkable(px,pz)||isSwim(px,pz)||Math.hypot(px,pz)>32*shapeF(Math.atan2(pz,px)))why=TH?'The town hall needs to be on dry land':'Houses need to be on dry land'}
 if(!why&&nearDock(x,z,H+2,HD+2))why='Too close to the dock';
 if(!why&&allHomes().some(h=>Math.abs(h.x-x)<H+2&&Math.abs(h.z-z)<HD+2))why='That spot is taken by a house';
 if(!why&&game.civic.th&&!TH&&Math.abs(game.civic.th.x-x)<H+4&&Math.abs(game.civic.th.z-z)<HD+2)why='That spot is taken by the town hall';
 if(!why){for(let cx=x-H;cx<x+H&&!why;cx++)for(let cz=z-HD;cz<z+HD&&!why;cz++)if(gOv.get(cx+','+cz)==='water')why='Not on the water'}
 if(!why&&colliders.some(c=>!c.house&&!c.townhall&&c!==mailbox&&Math.abs(c.x-x)<H+(c.r||0)*.7&&Math.abs(c.z-z)<HD+(c.r||0)*.7))why='Something is in the way';
 if(!why&&game.thomas&&Math.abs(game.thomas.pos.x-x)<H+.4&&Math.abs(game.thomas.pos.z-z)<HD+.4)why='Thomas is in the way';
 hp.x=x;hp.z=z;hp.ok=!why;hp.why=why;const y=groundY(x,z);hp.g.position.set(x,y,z);hp.g.rotation.y=TH?0:hp.rot;/* the door faces the camera until you turn it */
 hp.hl.position.set(x,y+.04,z);hp.hl.children.slice(0,4).forEach(b=>b.material.color.set(hp.ok?0x111111:0xd63a2c));hp.hl.userData.fill.material.color.set(hp.ok?0x111111:0xd63a2c)}
/* point at the ground to move the plot: drag with a finger, or just move the mouse; tap or click the house to build */
const hpRay=new THREE.Raycaster(),hpNdc=new THREE.Vector2(),hpPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-.4),hpHit=new THREE.Vector3();
function hpAim(g){hpNdc.set(g.x/gW()*2-1,-(g.y/gH())*2+1);hpRay.setFromCamera(hpNdc,cam);if(!hpRay.ray.intersectPlane(hpPlane,hpHit))return false;
 const d=Math.hypot(hpHit.x-game.me.pos.x,hpHit.z-game.me.pos.z);if(d>22){hpHit.x=game.me.pos.x+(hpHit.x-game.me.pos.x)*22/d;hpHit.z=game.me.pos.z+(hpHit.z-game.me.pos.z)*22/d}hp.tx=hpHit.x;hp.tz=hpHit.z;return true}
function hpOnHouse(g){hpNdc.set(g.x/gW()*2-1,-(g.y/gH())*2+1);hpRay.setFromCamera(hpNdc,cam);if(hp.g&&hpRay.intersectObject(hp.g,true).length)return true;/* on the see-through house, or on its plot */
 if(!hpRay.ray.intersectPlane(hpPlane,hpHit))return false;return Math.abs(hpHit.x-hp.x)<hp.W/2+.2&&Math.abs(hpHit.z-hp.z)<hp.D/2+.2}
function hpConfirm(){if(!hp)return;if(!hp.ok){toast(hp.why||'You can\'t build there');return}objModal();openModal('mHouse')}
function hpDown(e){const g=gp(e);hp.drag={id:e.pointerId,x:g.x,y:g.y,t:performance.now(),moved:false,on:hpOnHouse(g)};if(e.pointerType==='mouse'){if(hpAim(g)){updateHousePlace();hpConfirm()}hp.drag=null}}
cv.addEventListener('pointermove',e=>{if(!hp||game.mode!=='play')return;const g=gp(e);
 if(e.pointerType==='mouse'&&!e.buttons){hpAim(g);return}/* the plot follows the mouse */
 const d=hp.drag;if(!d||d.id!==e.pointerId)return;if(Math.hypot(g.x-d.x,g.y-d.y)>10)d.moved=true;if(d.moved)hpAim(g)});
function hpUp(e){const d=hp&&hp.drag;if(!d||d.id!==e.pointerId)return;hp.drag=null;if(e.type==='pointercancel')return;const g=gp(e);
 if(!d.moved){if(d.on){fastT=performance.now();fastXY=[e.clientX,e.clientY];hpConfirm()}else hpAim(g)}}/* the late click is swallowed so it can't close the pop-up *//* tap the house to build, tap elsewhere to move it there */
$('#hsNo').onclick=()=>closeModals();
const HOME_COL={roof:['#ff7a6b','#ff9f43','#ffc93c','#7bd389','#2ec4b6','#5b8def','#9b6bd6','#ff8fc7','#8b5a3c','#3a2342'],
 wall:['#fff1d0','#ffffff','#ffe1e8','#e3f4ff','#e6f7d9','#f2e2c4','#d9c2a3','#c9b8e8','#b8b8b8','#6b5a4a'],
 mail:['#2ec4b6','#ff5b6b','#ffc93c','#5b8def','#7bd389','#9b6bd6','#ff9f43','#ffffff','#3a2342','#8b5a3c']};
const PENCIL='<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M4 20l1-4L16 5l3 3L8 19z" fill="#ffc93c"/><path d="M14 7l3 3"/></svg>';
function myStyle(){const m=myMember(),st=m.style||{};return{roof:st.roof||game.P.app.topC||'#ff7a6b',wall:st.wall||'#fff1d0',mail:st.mail||'#2ec4b6'}}
function renderHome(){const st=myStyle();for(const[k,el]of[['roof','#hmRoof'],['wall','#hmWall'],['mail','#hmMail']])
 $(el).innerHTML=HOME_COL[k].map(c=>`<button class="sw ${st[k]===c?'on':''}" style="background:${c}" data-hk="${k}" data-v="${c}" type="button" aria-label="${k} ${c}"></button>`).join('')}
document.addEventListener('click',e=>{if(e.target.closest('[data-hedit]')&&houses[myId()]){renderHome();openModal('mHome')}
 const d=e.target.closest('[data-hdel]');if(d&&roleOf(myId())==='mayor'){const id=d.dataset.hdel;openDelBox({title:'Remove this empty home?',warn:`It belongs to ${nameOfId(id)}, who isn't an islander any more. If you remove it and they're voted back in, they get a brand new house to place.`,go:'Remove home',fn:()=>{srv({t:'house_del',id});return true}})}});
let homeT=0;$('#mHome').addEventListener('click',e=>{const b=e.target.closest('[data-hk]');if(!b)return;const st={...myStyle(),[b.dataset.hk]:b.dataset.v};
 upsertMember({id:myId(),style:st});renderHome();clearTimeout(homeT);homeT=setTimeout(()=>srv({t:'house_style',...st}),500)});/* shows right away, saves a moment later */
$('#hsYes').onclick=()=>{closeModals();if(!hp||!hp.ok)return;const x=hp.x,z=hp.z,kind=hp.kind,rot=Math.round((hp.rot||0)*100)/100;if(hp.obj){const k=hp.obj,c=hp.c;equip(null);const i=game.P.inv.indexOf(kind);if(i>=0)game.P.inv[i]=null;store.set('th_player',game.P);renderBag();srv({t:'obj',op:'add',k,x,z,rot,c});placeSound('build');return}equip(null);if(kind==='npchome'||kind==='dock'){const i=game.P.inv.indexOf(kind);if(i>=0)game.P.inv[i]=null;store.set('th_player',game.P);renderBag();srv(kind==='dock'?{t:'dock',op:'place',x,z,rot}:{t:'npc_home',npc:'thomas',x,z,rot});return}if(kind==='townhall'){const i=game.P.inv.indexOf('townhall');if(i>=0)game.P.inv[i]=null;game.civic.thReady=false;store.set('th_player',game.P);srv({t:'townhall',x,z})}else srv({t:'house',x,z,rot})};

/* ---------- offline demo: plays the server's part, with the test friends voting ---------- */
function localSrv(o){if(!game.island)return;const me_=myId(),bc=m=>setTimeout(()=>{NET.on_?NET.on_(m):onWorld(m)},30),mem=id=>roles.members[id]||{id,name:nameOfId(id),role:'visitor',kicks:0,ready:false,house:null};
 const pub=id=>({...mem(id),id,name:nameOfId(id),role:roleOf(id)}),L=localSrv;
 if(o.t==='npc_home'&&o.op!=='lift'&&roleOf(me_)==='mayor'&&NPCS[o.npc]&&!(game.civic.npc||{})[o.npc]){bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,npc:{...(game.civic.npc||{}),[o.npc]:{x:Math.round(o.x),z:Math.round(o.z),rot:o.rot||0}}});setTimeout(saveLocalCivic,80);return}
 if(o.t==='npc_home'&&o.op==='lift'&&roleOf(me_)==='mayor'&&(game.civic.npc||{})[o.npc]){const n={...game.civic.npc};delete n[o.npc];bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,npc:n});setTimeout(saveLocalCivic,80);return}
 if(o.t==='townhall'&&o.op==='lift'){if(roleOf(me_)==='mayor'&&game.civic.th)bc({t:'civic',th:null,thReady:true});setTimeout(saveLocalCivic,80);return}
 if(o.t==='fence'){setTimeout(saveLocalCivic,80);return}
 if(o.t==='obj'){const ob=(game.civic.objs||[]).slice();if(o.op==='add'&&OBJS[o.k]&&ob.length<OBJ_MAX&&isIslander())ob.push({id:'o'+Date.now().toString(36),k:o.k,x:Math.round(o.x*2)/2,z:Math.round(o.z*2)/2,rot:o.rot||0,c:o.c,by:me_});else if(o.op==='lift'){const i=ob.findIndex(q=>q.id===o.id);if(i<0)return;ob.splice(i,1)}else return;bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,objs:ob});setTimeout(saveLocalCivic,80);return}
 if(o.t==='dock'&&roleOf(me_)==='mayor'){if(o.op==='lift'&&game.civic.dock!==null)bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,dock:null});if(o.op==='place'&&game.civic.dock===null)bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,dock:{x:o.x,z:o.z,rot:o.rot||0}});setTimeout(saveLocalCivic,80);return}
 if(o.t==='house_lift'){const m=pub(me_);if(m.house)bc({t:'member',...m,ready:false,house:null});return}
 if(o.t==='thomas_th'&&roleOf(me_)==='mayor'&&!game.civic.th&&!game.civic.thReady)bc({t:'civic',th:null,thReady:true});
 if(o.t==='townhall'&&o.op!=='lift'&&roleOf(me_)==='mayor'&&!game.civic.th)bc({t:'civic',th:{x:o.x,z:o.z},thReady:false});
 if(o.t==='note'){const N=(game.civic.notes||[]).slice();if(o.op==='add'){const text=String(o.text||'').replace(/\s+/g,' ').trim().slice(0,120);if(!text)return;if(N.length>=12){bc({t:'note_no',why:'full'});return}if(N.filter(n=>n.by===me_).length>=3){bc({t:'note_no',why:'mine'});return}
  N.push({id:'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),by:me_,name:game.P.username||'You',text,c:Math.max(0,Math.min(4,o.c|0)),at:Date.now()})}else{const i=N.findIndex(n=>n.id===o.id);if(i<0)return;N.splice(i,1)}bc({t:'notes',notes:N});return}
 if(o.t==='path'||o.t==='ground'||o.t==='tree'){}/* already drawn locally */
 if((o.t==='thomas_house'&&roleOf(me_)==='mayor')||(o.t==='house_take'&&isIslander())){const m=pub(me_);if(!m.house)bc({t:'member',...m,ready:true})}
 if(o.t==='house'){const m=pub(me_);if(m.ready&&!m.house)bc({t:'member',...m,ready:false,house:{x:o.x,z:o.z,rot:o.rot||0}})}
 if(o.t==='house_style'){const m=pub(me_);if(m.house)bc({t:'member',...m,style:{roof:o.roof,wall:o.wall,mail:o.mail}})}
 if(o.t!=='hall')return;const H=hall,admin=isAdminMe();
 if(o.op==='call'){if(admin&&!H)bc({t:'hall',op:'call',by:me_,name:game.P.username,role:roleOf(me_),seats:game.party.filter(p=>!p.you).map(p=>p.id)});return}
 if(!H)return;
 if(o.op==='vote'){if(L.v){o.yes?L.v.yes++:L.v.no++;bc({t:'hall',op:'tally',yes:L.v.yes,no:L.v.no});L.done()}return}
 if(H.by!==me_||!admin)return;
 if(o.op==='end'){L.v=null;bc({t:'hall',op:'end',why:'mayor'});return}
 if(L.v)return;const id=o.id,r=roleOf(id),nm=nameOfId(id);
 if(o.op==='floor'){bc({t:'hall',op:'floor',id,name:nm});return}
 if(!id||id===me_)return;
 if(o.op==='promote'){
  if(o.to==='islander'&&r==='visitor'){const v={id,name:nm,yes:1,no:0};L.v=v;bc({t:'hall',op:'vote',id,name:nm,secs:20,yes:1,no:0,by:me_});/* proposing is a yes */
   const voters=game.bots.filter(b=>b.id!==id&&H.at&&H.at[b.id]);v.need=voters.length+1;if(!voters.length)setTimeout(()=>L.done(),400);
   voters.forEach(b=>setTimeout(()=>{if(L.v!==v)return;Math.random()<.8?v.yes++:v.no++;bc({t:'hall',op:'tally',yes:v.yes,no:v.no});L.done()},1200+Math.random()*2500));
   L.done=(force)=>{if(L.v!==v)return;if(!force&&v.yes+v.no<v.need)return;L.v=null;const pass=v.yes>v.no;bc({t:'hall',op:'result',id,name:nm,pass,yes:v.yes,no:v.no,member:pass?{...pub(id),role:'islander',ready:!mem(id).house}:null})};
   setTimeout(()=>L.done(true),20000)}
  if(o.to==='co_mayor'&&(r==='visitor'||r==='islander')){bc({t:'member',...pub(id),role:'co_mayor',ready:!mem(id).house});bc({t:'hall',op:'cheer',id,name:nm,text:nm+' is now a Co-Mayor!'})}
  if(o.to==='mayor'&&roleOf(me_)==='mayor'){const ms=Object.values(roles.members).filter(m=>m.id!==id&&m.id!==me_);ms.push({...pub(me_),role:'co_mayor'},{...pub(id),role:'visitor',ready:!mem(id).house});
   bc({t:'owner',owner:id,members:ms});bc({t:'hall',op:'cheer',id,name:nm,text:nm+' is the new Mayor!'})}
  return}
 if(o.op==='demote'&&roleOf(me_)==='mayor'){if(r==='co_mayor')bc({t:'member',...pub(id),role:'islander',demoted:true,by:game.P.username});else if(r==='islander')bc({t:'member',...pub(id),role:'visitor',house:null,ready:false,demoted:true,by:game.P.username})}
 if(o.op==='kick'&&r!=='mayor'){const m=pub(id),k=(m.kicks|0)+1;bc({t:'member',...m,kicks:k,role:k>=3?'banned':m.role,kicked:true});setTimeout(()=>{const b=game.bots.find(x=>x.id===id);if(b){removeBot(b.id);if(hall&&hall.base){delete hall.base[id];if(hall.floor===id)hall.floor=hall.by;applyFloor()}}},60)}}

/* ---------- tactile buttons: press in, spring back, a soft pop and a haptic tick ---------- */
let AC=null;
/* ---------- moving sounds (hamilton 2026-12-07): a footstep per ground, swim strokes, jump, landing. All made on the fly, no audio files ----------
   Everyone near you is heard, quieter with distance (silent past 16 m) */
/* ---------- the sound engine (rebuilt 2026-12-07 after water lag; hamilton: "rethink how we talk to the sound engine") ----------
   1. Every sound is a recipe that is rendered ONCE into a small sample (a bank), so playing one is just 2 audio nodes, not 5-8 live filters/oscillators.
   2. Game code never touches the audio engine directly: sfx() only drops a request in a queue. sfxFlush() plays the queue once per frame, inside try/catch,
      so a sound can never throw into the game loop (a bad number used to break every frame while swimming).
   3. Hard caps: at most 24 sounds playing, at most 10 new ones per frame; anything over is simply skipped.
   4. All sound goes through one master volume (Sound off = 0). The ambient bed is 2 long-running nodes, nudged 4 times a second. */
const SND={master:null,bank:{},live:0,q:[],MAX:24,PER:10,warm:null};
['pointerdown','keydown'].forEach(ev=>addEventListener(ev,()=>{try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state!=='running')AC.resume()}catch(e){}},{passive:true}));
const sndOn=()=>!(game.P.set&&game.P.set.sound===false)&&!!AC&&AC.state==='running';
/* recipes: ['n', start, length, volume, lowpass Hz, lowpass end Hz, highpass Hz] noise, or ['t', start, length, volume, Hz, end Hz, wave, vibrato Hz, vibrato depth] tone */
const RX={
 tap:[['t',0,.1,.16,420,820,'s']],
 step_grass:[['n',0,.09,.03,900,500],['t',0,.05,.025,95,70,'s']],
 step_sand:[['n',0,.1,.03,1300,600],['t',0,.05,.02,90,65,'s']],
 step_path:[['n',0,.08,.045,650,300],['t',0,.06,.04,100,65,'s']],
 step_cobble:[['t',0,.045,.03,380,300,'s'],['n',0,.04,.025,1100,900]],
 step_wood:[['t',0,.09,.05,175,140,'s'],['n',0,.05,.02,700,600]],
 step_shallow:[['n',0,.14,.035,1100,500]],
 step_water:[['n',0,.24,.05,900,350],['n',.05,.16,.02,700,300]],
 jump:[['t',0,.14,.07,300,720,'s'],['n',0,.12,.03,900,2600,500]],
 flip:[['t',0,.14,.07,420,980,'s'],['n',0,.12,.03,1100,3000,600]],
 land:[['t',0,.12,.12,130,55,'s'],['n',0,.09,.08,700,250]],
 door:[['n',0,.025,.12,3400,3400,1800],['t',0,.03,.03,900,600,'q'],['t',.05,.4,.035,150,240,'r',23,18],['t',.4,.08,.05,170,130,'s']],
 shutter:[['n',0,.018,.22,9000,9000,4200],['t',0,.025,.035,1650,900,'q'],['t',.004,.09,.018,3100,2900,'s'],['n',.075,.03,.14,3200,3200,1700],['t',.075,.035,.05,700,420,'r']],
 p_path:[['n',0,.16,.12,1100,350],['t',.02,.09,.08,120,70,'s']],
 p_cobble:[['t',0,.04,.07,900,630,'r'],['n',0,.03,.06,2600,2600,1600],['t',.06,.04,.07,1250,875,'r'],['n',.06,.03,.06,2600,2600,1600],['t',.11,.04,.07,760,530,'r'],['n',.11,.03,.06,2600,2600,1600]],
 p_grass:[['n',0,.22,.06,3600,2000,1400],['n',.08,.18,.04,2800,2800,1200]],
 p_sand:[['n',0,.3,.06,5200,5200,2800]],
 p_water:[['t',0,.16,.12,260,720,'s'],['t',.09,.12,.07,420,900,'s'],['n',0,.25,.05,1200,500,400]],
 p_tree:[['n',0,.25,.06,2600,1400,1000],['t',.12,.1,.08,520,1040,'s']],
 p_shovel:[['n',0,.09,.08,9000,9000,3000],['n',.08,.16,.12,800,250],['t',.08,.1,.08,110,60,'s']],
 p_remove:[['n',0,.14,.07,1800,500,600],['t',0,.12,.05,520,260,'s']],
 p_build:[0,.13,.26].flatMap(d=>[['t',d,.06,.04,780,500,'q'],['n',d,.04,.08,1600,1600,1000],['t',d,.1,.07,160,110,'s']]).concat([523,659,784].map((f,i)=>['t',.42+i*.08,.3,.06,f,f,'s'])),
 p_lift:[['t',0,.35,.08,700,180,'s'],['n',0,.3,.05,900,300,300]],
 bird:[0,.11,.22].map((d,i)=>['t',d,.08,.018,2800*(1+i*.04),2800*1.35,'s']),
 cricket:[0,.045,.09].map(d=>['t',d,.03,.008,4300,4250,'s'])};
[1,1.12,1.26,1.5,1.68,2].forEach((k,i)=>RX['blip'+i]=[['t',0,.065,.09,340*k,340*k*1.06,'r']]);
function sndRender(rec){const sr=AC.sampleRate,len=Math.max(...rec.map(l=>l[1]+l[2]))+.02,N=Math.ceil(len*sr),out=new Float32Array(N);let seed=12345;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x3fffffff-1};
 for(const L of rec){const[k,at,dur,vol]=L,i0=Math.floor(at*sr),n=Math.floor(dur*sr),atk=Math.min(.008,dur*.2)*sr;let ph=0,y1=0,y2=0,h=0;
  for(let j=0;j<n&&i0+j<N;j++){const u=j/n,e=(j<atk?j/atk:Math.exp(-(j-atk)/(n*.3)))*(1-u)*vol;let x;
   if(k==='n'){const fc=L[4]*Math.pow(L[5]/L[4],u),a=1-Math.exp(-2*Math.PI*fc/sr);let w=rnd();if(L[6]){const ah=1-Math.exp(-2*Math.PI*L[6]/sr);h+=ah*(w-h);w-=h}y1+=a*(w-y1);y2+=a*(y1-y2);x=y2*2.2}
   else{let f=L[4]*Math.pow(L[5]/L[4],u);if(L[7])f+=L[8]*Math.sin(2*Math.PI*L[7]*j/sr);ph+=2*Math.PI*f/sr;const sn=Math.sin(ph);x=L[6]==='q'?Math.tanh(3*sn)*.6:L[6]==='r'?(2/Math.PI)*Math.asin(sn):sn}
   out[i0+j]+=x*e}}
 for(let i=0;i<N;i++)out[i]=Math.max(-1,Math.min(1,out[i]));const b=AC.createBuffer(1,N,sr);b.getChannelData(0).set(out);return b}
function sndBank(name){return SND.bank[name]||(RX[name]?SND.bank[name]=sndRender(RX[name]):null)}
/* the only way game code makes a sound */
function sfx(name,vol=1,rate=1,delay=0){if(!sndOn()||!RX[name])return;if(!(vol>0.001)||!isFinite(vol))return;if(SND.q.length>=SND.PER)return;SND.q.push([name,Math.min(vol,1.5),isFinite(rate)?clamp(rate,.5,2):1,isFinite(delay)?Math.max(0,delay):0])}
function sfxFlush(){if(!AC)return;try{if(!SND.master){SND.master=AC.createGain();SND.master.connect(AC.destination)}
  const want=sndOn()?1:0;if(SND.master.gain.value!==want)SND.master.gain.value=want;
  if(!SND.warm&&AC.state==='running')SND.warm=Object.keys(RX);if(SND.warm&&SND.warm.length&&!SND.q.length)sndBank(SND.warm.shift());/* render the bank a sample per quiet frame, so first plays don't hitch */
  const t=AC.currentTime;for(const[name,vol,rate,delay]of SND.q){if(SND.live>=SND.MAX)break;const buf=sndBank(name);if(!buf)continue;
   const src=AC.createBufferSource(),g=AC.createGain();src.buffer=buf;src.playbackRate.value=rate;g.gain.value=vol;src.connect(g);g.connect(SND.master);SND.live++;
   src.onended=()=>{SND.live=Math.max(0,SND.live-1);try{src.disconnect();g.disconnect()}catch(e){}};src.start(t+delay)}}catch(e){}SND.q.length=0}
function groundKind(x,z){if(x>ROOM.x-100)return'wood';if(onDock(x,z)||onRamp(x,z))return'wood';if(isSwim(x,z))return'water';const i=gCell(x,z),t=i<0?G_SEA:G.t[i];
 if(t===G_SEA||landY(x,z)<-.45)return'shallow';return t===G_PATH?'path':t===G_COBBLE?'cobble':G.gs[i]>.5?'grass':'sand'}
function sfxVol(x,z){if(!game.me||!isFinite(x)||!isFinite(z))return 0;const d=Math.hypot(x-game.me.pos.x,z-game.me.pos.z);return d>16?0:1-d/16}
const rr=(a=.08)=>1-a+Math.random()*a*2;
/* footsteps (soft and low), swim strokes, jump, flip, landing */
function stepSound(x,z,run,k){if(!sndOn())return;const v=sfxVol(x,z)*(run?.8:.6);if(v<=0)return;sfx('step_'+(k||groundKind(x,z)),v,rr())}
function jumpSound(x,z,flip){if(sndOn())sfx(flip?'flip':'jump',sfxVol(x,z),rr(.04))}
function landSound(x,z){if(!sndOn())return;const v=sfxVol(x,z);if(v<=0)return;const k=groundKind(x,z);if(k==='water'){sfx('step_water',v,rr());return}sfx('land',v,rr(.05));sfx('step_'+k,v*.8,rr())}
function doorSound(){sfx('door',1,rr(.03))}
function shutterSound(){sfx('shutter',1,rr(.02))}
function tapSound(){sfx('tap',1)}
/* NPC talk: Thomas's gibberish, one short blip per syllable, pitched from the letters so the same line sounds the same */
function gibberish(text,x,z){if(!sndOn()||!text)return;const v=sfxVol(x,z);if(v<=0)return;const words=String(text).replace(/<[^>]*>/g,'').split(/\s+/).filter(Boolean);let t=0,n=0;
 for(const w of words){const syl=Math.max(1,Math.min(3,Math.round(w.replace(/[^a-z]/gi,'').length/3)));for(let i=0;i<syl&&n<20;i++,n++){const ch=w.charCodeAt(i*2%w.length)||97;
   SND.q.length<SND.PER*2&&SND.q.push(['blip'+(ch%6),v*.9,.96+((ch*7)%9)/100,t]);t+=.075}t+=.05;if(n>=20)break}}
/* building: a sound per permit, shovel digs, hammer-and-chime for finished buildings, a swoosh for picking one up */
function placeSound(k,remove){if(remove&&k!=='shovel'){sfx('p_remove',1,rr());return}const m={path:'p_path',cobble:'p_cobble',grass:'p_grass',sand:'p_sand',water:'p_water',tree:'p_tree',palm:'p_tree',shovel:'p_shovel',build:'p_build',lift:'p_lift'}[k];sfx(m||'tap',1,rr(.04))}
/* ambient island: waves louder near the shore, a soft breeze, birds by day, crickets at night; hushed indoors */
const AMB={on:false,bird:3,crk:1,acc:0};
function ambTick(dt){AMB.acc+=dt;if(AMB.acc<.25)return;const step=AMB.acc;AMB.acc=0;/* 4 times a second, never per frame */
 try{if(!AC||AC.state!=='running'||!SND.master)return;const t=AC.currentTime,play=sndOn()&&!!game.me&&(game.mode==='play'||game.mode==='intro');
  if(!AMB.on){if(!play)return;AMB.on=true;const n=AC.sampleRate*2,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
   const mk=(type,f,q)=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;const bf=AC.createBiquadFilter();bf.type=type;bf.frequency.value=f;bf.Q.value=q;const g=AC.createGain();g.gain.value=0;s.connect(bf);bf.connect(g);g.connect(SND.master);s.start();return[g,bf]};
   [AMB.wg,AMB.wf]=mk('lowpass',520,.6);[AMB.bg,AMB.bf]=mk('bandpass',380,.4);[AMB.rg,AMB.rf]=mk('highpass',1400,.5)}
  const set=(p,v,k)=>{if(!isFinite(v))return;p.cancelScheduledValues(t);p.setTargetAtTime(v,t,k)};
  if(!play){set(AMB.wg.gain,0,.3);set(AMB.bg.gain,0,.3);set(AMB.rg.gain,0,.3);return}set(AMB.rg.gain,(game.indoor?.006:.03)*WX.k.r*(1+WX.k.s*.6),.8);/* rain on the roof, or all around you */
  const inside=!!game.indoor,d=Math.hypot(game.me.pos.x,game.me.pos.z),shore=clamp(1-(37*shapeF(Math.atan2(game.me.pos.z,game.me.pos.x))-d)/22,.15,1),swell=.5+.5*Math.sin(game.T*.42)*Math.sin(game.T*.17+1);
  set(AMB.wg.gain,inside?.004:.01+.035*shore*(.45+.55*swell),.3);set(AMB.wf.frequency,380+520*swell,.4);set(AMB.bg.gain,inside?.002:(.007+.006*Math.sin(game.T*.23))*(1+WX.k.s*3),.5);
  if(inside)return;const m=hostMinutes(),day=m>390&&m<1170,night=m>1230||m<330;
  if(day&&(AMB.bird-=step)<=0){AMB.bird=3+Math.random()*7;sfx('bird',1,.8+Math.random()*.45)}
  if(night&&(AMB.crk-=step)<=0){AMB.crk=.7+Math.random()*.9;sfx('cricket',1,rr(.03))}}catch(e){}}
// iPhone Safari has no vibration API, but toggling a native switch control gives a real haptic tick (iOS 18+)
const hapSw=(()=>{const l=document.createElement('label');l.setAttribute('aria-hidden','true');l.style.cssText='position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
 const i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');i.tabIndex=-1;l.appendChild(i);document.body.appendChild(l);return l})();
function haptic(){const ae=document.activeElement;if(ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'))return;// don't pull focus out of a text box
 if(navigator.vibrate){try{navigator.vibrate(12)}catch(e){}return}try{hapSw.click()}catch(e){}}
const TACT='button,.pb,.slot.full';let pressedEl=null,pressedId=null;
document.addEventListener('pointerdown',e=>{const b=e.target.closest(TACT);if(!b||b.disabled||b.closest('label')===hapSw)return;pressedEl=b;pressedId=e.pointerId;b.classList.remove('boing');b.classList.add('press');tapSound();if(navigator.vibrate||e.pointerType!=='touch')haptic()},true);
function unpress(e){if(!pressedEl||(e&&e.pointerId!==pressedId))return;/* only the finger that pressed it lets go */const b=pressedEl;pressedEl=null;b.classList.remove('press');void b.offsetWidth;b.classList.add('boing');setTimeout(()=>b.classList.remove('boing'),360);
 if(e&&e.type==='pointerup'&&e.pointerType==='touch'&&!navigator.vibrate)haptic()}// iOS only lets the tick through on the finger lifting
document.addEventListener('pointerup',unpress,true);document.addEventListener('pointercancel',unpress,true);
/* fast taps: phones drop the click on a second finger (say, a button tapped while your thumb is on the move stick),
   so a touch that starts and ends on a button fires it right away; the late native click, if any, is swallowed */
const FAST='button,.pb';const fastPtr={};
document.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;const b=e.target.closest(FAST);if(b&&!b.disabled&&!b.closest('#bag'))fastPtr[e.pointerId]={b,x:e.clientX,y:e.clientY}},true);
document.addEventListener('pointercancel',e=>{delete fastPtr[e.pointerId]},true);
document.addEventListener('pointerup',e=>{const f=fastPtr[e.pointerId];delete fastPtr[e.pointerId];if(!f||f.b.disabled||Math.hypot(e.clientX-f.x,e.clientY-f.y)>18)return;
 const over=document.elementFromPoint(e.clientX,e.clientY);if(!over||!f.b.contains(over))return;fastT=performance.now();fastXY=[e.clientX,e.clientY];f.b.click()},true);
let fastT=0,fastXY=[0,0];document.addEventListener('click',e=>{if(e.isTrusted&&fastT&&performance.now()-fastT<800&&Math.hypot(e.clientX-fastXY[0],e.clientY-fastXY[1])<30){fastT=0;e.stopImmediatePropagation();e.preventDefault()}},true);


/* ---------- grain (hamilton, 2026-12-06): sand grain printed on characters, paper speckle on menus ---------- */
const GRAIN_CHAR=.15,GRAIN_FREQ=160,GRAIN_MENU=.28,GRAIN_BTN=.55,/* toned down (hamilton): just a little contrast */GCM={};
function grainCharMat(m){if(!m||!m.isMeshToonMaterial||m.map||m.transparent)return m;if(GCM[m.uuid])return GCM[m.uuid];const n=m.clone();
 n.onBeforeCompile=sh=>{sh.vertexShader='varying vec3 vOP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=(modelMatrix*vec4(position,1.0)).xyz-(modelMatrix*vec4(0.,0.,0.,1.)).xyz;');
  sh.fragmentShader='varying vec3 vOP;\nfloat gh3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}\n'+sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.rgb*=1.+(gh3(floor(vOP*'+GRAIN_FREQ.toFixed(1)+'))-.5)*'+(.38*GRAIN_CHAR).toFixed(4)+';')};
 n.customProgramCacheKey=()=>'grainChar';return GCM[m.uuid]=n}
function grainChar(root){root.traverse(o=>{if(!o.isMesh||o.userData.isOl)return;o.material=Array.isArray(o.material)?o.material.map(grainCharMat):grainCharMat(o.material)})}
{const _b=buildChar;buildChar=function(){const c=_b.apply(this,arguments);grainChar(c.g);return c};const _o=buildOld;buildOld=function(){const c=_o.apply(this,arguments);grainChar(c.g);return c}}
{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d'),d=x.createImageData(160,160),p=d.data,k=GRAIN_MENU;
 for(let i=0;i<p.length;i+=4){const r=Math.random();p[i]=p[i+1]=p[i+2]=r<.5?0:255;p[i+3]=Math.random()*(r<.5?38:30)*k+(Math.random()<.012?90*k:0)}x.putImageData(d,0,0);
 document.documentElement.style.setProperty('--grain','url('+c.toDataURL()+')');
 {const b=document.createElement('canvas');b.width=b.height=110;const y=b.getContext('2d'),e=y.createImageData(110,110),q=e.data,kb=GRAIN_BTN;/* buttons get their own, stronger speckle */
  for(let i=0;i<q.length;i+=4){const r=Math.random();q[i]=q[i+1]=q[i+2]=r<.5?0:255;q[i+3]=Math.random()*(r<.5?38:30)*kb+(Math.random()<.012?90*kb:0)}y.putImageData(e,0,0);document.documentElement.style.setProperty('--grainB','url('+b.toDataURL()+')')}
 document.documentElement.classList.add('grain')}

/* ---------- town hall + sand paths (hamilton, 2026-12-06) ----------
   The mayor's first build is the town hall (8 x 4 cells), handed over by Thomas before the house. Meetings happen out front.
   Islanders use it for Building Permits: a sand path permit lays 1 m tiles on the grid, free and without asking; it never runs out.
   Saved by the island's room server (its own storage), so everyone sees the same town. */
let townhall=null,pathSet=new Set(),pathMesh=null;game.civic={th:null,thReady:false};
const PATH_MAX=3000,isIslander=()=>['mayor','co_mayor','islander'].includes(roleOf(myId()));
function townhallMesh(ghost){const g=new THREE.Group(),M=c=>{const m=tm(c);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};
 const W=7.2,D=3.0,H=3.4,cream='#fff1d0';
 const base=mesh(new THREE.BoxGeometry(7.7,.3,3.7),M('#e6d3ad'));base.position.set(0,.15,0);g.add(base);
 const wall=mesh(new THREE.BoxGeometry(W,H,D),M(cream));wall.position.set(0,.3+H/2,-.2);g.add(wall);
 const rs=new THREE.Shape();rs.moveTo(-1.95,0);rs.lineTo(1.95,0);rs.lineTo(0,1.3);rs.closePath();const rg=new THREE.ExtrudeGeometry(rs,{depth:W+.5,bevelEnabled:false});rg.translate(0,0,-(W+.5)/2);rg.rotateY(Math.PI/2);/* a proper gable: ridge on top, running the length of the hall */
 const roof=mesh(rg,M('#5b8def'));roof.position.set(0,.3+H,-.2);g.add(roof);
 const ent=mesh(new THREE.BoxGeometry(5.6,.35,.9),M(cream));ent.position.set(0,.3+H-.05,1.55);g.add(ent);/* the beam over the porch */
 const pb=.3+H+.125,sh=new THREE.Shape();sh.moveTo(-2.95,0);sh.lineTo(2.95,0);sh.lineTo(0,1.15);sh.closePath();/* the pediment: a flat triangle sitting ON the porch beam (it used to poke down through it) */
 const ped=mesh(new THREE.ExtrudeGeometry(sh,{depth:.55,bevelEnabled:false}),M('#5b8def'));ped.position.set(0,pb,1.27);g.add(ped);
 const clock=mesh(new THREE.CylinderGeometry(.3,.3,.06,20),M('#ffffff'));clock.rotation.x=Math.PI/2;clock.position.set(0,pb+.42,1.85);g.add(clock);
 for(const[r,l]of[[0,.22],[1.9,.16]]){const hnd=mesh(new THREE.BoxGeometry(.045,l,.03),M('#3a2342'),false);hnd.position.set(Math.sin(r)*l/2,pb+.42+Math.cos(r)*l/2,1.9);hnd.rotation.z=-r;g.add(hnd)}
 for(const x of[-2.5,-.95,.95,2.5]){const c=mesh(new THREE.CylinderGeometry(.2,.24,H-.3,12),M('#ffffff'));c.position.set(x,.3+(H-.3)/2,1.6);g.add(c)}
 const door=mesh(new THREE.BoxGeometry(1.5,2.3,.08),M('#8b5a3c'));door.position.set(0,.3+1.15,1.32);g.add(door);
 const split=mesh(new THREE.BoxGeometry(.05,2.3,.1),M('#5e3a24'),false);split.position.set(0,.3+1.15,1.37);g.add(split);
 for(const x of[-2.6,-1.6,1.6,2.6]){const w=mesh(new THREE.BoxGeometry(.6,1.1,.06),M('#7fd3e6'));w.position.set(x,.3+1.9,1.31);g.add(w)}
 for(const[i,z]of[[0,2.05],[1,2.4]]){const st=mesh(new THREE.BoxGeometry(2.4-i*.4,.15,.4),M('#d9b779'));st.position.set(0,.3-.15*(i+1)+.075,z);g.add(st)}
 const pole=mesh(new THREE.CylinderGeometry(.04,.04,1.6,8),M('#8b5a3c'));pole.position.set(2.9,.3+H+1.3,-.2);g.add(pole);
 const flag=mesh(new THREE.BoxGeometry(.7,.42,.04),M('#ff7a6b'));flag.position.set(3.27,.3+H+1.85,-.2);g.add(flag);
 if(!ghost){feltify(g);addOutline(g)}return g}

/* ---------- outdoor objects (hamilton 2026-12-08): arched bridge, round fountain, lamp posts ----------
   Islanders take one from New Constructions, place and turn it like the dock, pick its colour on the confirm card; the shovel lifts it.
   Saved by the island server in civic.objs [{id,k,x,z,rot,c,by}]. Bridges are walkable (bridgeY feeds groundY), even over water. */
const OBJ_MAX=60,OBJ_COL=['#d9443b','#ff9f43','#ffc93c','#7bd389','#2ec4b6','#5b8def','#9b6bd6','#ff8fc7','#fffaf0','#a8703f','#8d939e','#3a2342'];
const OBJS={bridge:{name:'Arched bridge',sub:'Walk right over the water',c:'#d9443b',L:7,W:2,H:1.15},fountain:{name:'Round fountain',sub:'A splash for a square or a garden',c:'#e8dcc6',R:1.7},lamp:{name:'Lamp post',sub:'Lights up at dusk',c:'#3a2342'}};
const OBJ_IDS=Object.keys(OBJS),OBJ_OF=k=>typeof k==='string'&&k.startsWith('o_')&&OBJS[k.slice(2)]?k.slice(2):null;
let objList=[],objKey='',bridges=[];
const objCS=o=>({c:Math.cos(o.rot||0),s:Math.sin(o.rot||0)});
function bridgeEnds(x,z,rot){const c=Math.cos(rot),s=Math.sin(rot),L=OBJS.bridge.L/2;return[{x:x-L*c,z:z+L*s},{x:x+L*c,z:z-L*s}]}
function bridgeDeck(b,u){const t=clamp((u+b.L/2)/b.L,0,1);return lerp(b.y0,b.y1,t)+b.H*Math.sin(Math.PI*t)+.14}
function bridgeY(x,z){for(const b of bridges){const dx=x-b.x,dz=z-b.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;if(Math.abs(u)<=b.L/2+.05&&Math.abs(v)<b.W/2-.12)return bridgeDeck(b,u)}return null}
function objAt(x,z){for(const o of objList){const q=o.d,dx=x-q.x,dz=z-q.z;if(q.k==='bridge'){const{c,s}=objCS(q),u=dx*c-dz*s,v=dx*s+dz*c;if(Math.abs(u)<OBJS.bridge.L/2&&Math.abs(v)<1.2)return q}else if(Math.hypot(dx,dz)<(q.k==='fountain'?OBJS.fountain.R+.2:.7))return q}return null}
function objMats(c,ghost){const M=col=>{const m=tm(col);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};return M}
function bridgeMesh(o,ghost){const g=new THREE.Group(),M=objMats(o.c,ghost),B=OBJS.bridge,b={L:B.L,W:B.W,H:B.H,y0:o.y0||0,y1:o.y1||0},wd=M('#c98d5a'),wd2=M('#a8703f'),col=M(o.c),dk=M('#'+new THREE.Color(o.c).multiplyScalar(.75).getHexString());
 const n=18,du=B.L/n;for(let i=0;i<n;i++){const u0=-B.L/2+i*du,u1=u0+du,y0=bridgeDeck(b,u0),y1=bridgeDeck(b,u1),len=Math.hypot(du,y1-y0);const pk=mesh(new THREE.BoxGeometry(len+.02,.1,B.W),i%2?wd:wd2);pk.position.set((u0+u1)/2,(y0+y1)/2-.05,0);pk.rotation.z=Math.atan2(y1-y0,du);g.add(pk)}
 for(const sd of[-1,1]){const v=sd*(B.W/2-.06),top=[],arc=[];for(let i=0;i<=12;i++){const u=-B.L/2+.15+i*(B.L-.3)/12,y=bridgeDeck(b,u);top.push(new THREE.Vector3(u,y+.72,v));arc.push(new THREE.Vector3(u,y-.22,sd*(B.W/2-.02)))}
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top),40,.055,7,false),col));g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc),40,.09,7,false),dk));
  for(let i=0;i<=7;i++){const u=-B.L/2+.15+i*(B.L-.3)/7,y=bridgeDeck(b,u),p=mesh(new THREE.CylinderGeometry(.06,.07,.76,8),col);p.position.set(u,y+.36,v);g.add(p);if(i===0||i===7){const k=mesh(new THREE.SphereGeometry(.1,10,8),col);k.position.set(u,y+.8,v);g.add(k)}}}
 if(!ghost){feltify(g);addOutline(g)}return g}
function fountainMesh(o,ghost){const g=new THREE.Group(),M=objMats(o.c,ghost),R=OBJS.fountain.R,st=M(o.c),dk=M('#'+new THREE.Color(o.c).multiplyScalar(.82).getHexString());
 const rim=mesh(new THREE.TorusGeometry(R-.12,.16,10,36),st);rim.rotation.x=Math.PI/2;rim.position.y=.5;g.add(rim);
 const wall=mesh(new THREE.CylinderGeometry(R-.02,R+.04,.5,36,1,true),st);wall.material=wall.material.clone();wall.material.side=THREE.DoubleSide;wall.position.y=.25;g.add(wall);
 const bed=mesh(new THREE.CylinderGeometry(R-.1,R-.1,.1,36),dk);bed.position.y=.05;g.add(bed);
 const wm=new THREE.MeshToonMaterial({color:0x6fd0e6,transparent:true,opacity:ghost?.3:.82});const w=new THREE.Mesh(new THREE.CircleGeometry(R-.14,36),wm);w.rotation.x=-Math.PI/2;w.position.y=.38;g.add(w);
 const ped=mesh(new THREE.CylinderGeometry(.16,.24,1.1,14),st);ped.position.y=.6;g.add(ped);
 const bowl=mesh(new THREE.CylinderGeometry(.62,.28,.22,22),st);bowl.position.y=1.2;g.add(bowl);const bw=new THREE.Mesh(new THREE.CircleGeometry(.54,22),wm);bw.rotation.x=-Math.PI/2;bw.position.y=1.3;g.add(bw);
 const tip=mesh(new THREE.CylinderGeometry(.05,.09,.38,10),st);tip.position.y=1.48;g.add(tip);
 const jm=new THREE.MeshBasicMaterial({color:0xe8fbff,transparent:true,opacity:ghost?.2:.6,depthWrite:false}),jet=new THREE.Mesh(new THREE.ConeGeometry(.07,.55,10,1,true),jm);jet.position.y=1.9;jet.rotation.x=Math.PI;g.add(jet);
 const fall=new THREE.Mesh(new THREE.CylinderGeometry(.6,.5,.85,24,1,true),jm.clone());fall.material.opacity=ghost?.1:.32;fall.position.y=.83;g.add(fall);
 const rings=[0,1,2].map(i=>{const r=new THREE.Mesh(new THREE.RingGeometry(.5,.56,30),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false}));r.rotation.x=-Math.PI/2;r.position.y=.395;g.add(r);return r});
 g.userData.fx={jet,fall,rings};if(!ghost){feltify(g);addOutline(g)}return g}
function lampMesh(o,ghost){const g=new THREE.Group(),M=objMats(o.c,ghost),c=M(o.c);
 const base=mesh(new THREE.CylinderGeometry(.2,.26,.3,12),c);base.position.y=.15;g.add(base);const pole=mesh(new THREE.CylinderGeometry(.06,.075,2.5,10),c);pole.position.y=1.5;g.add(pole);
 const ring=mesh(new THREE.TorusGeometry(.1,.03,6,14),c);ring.rotation.x=Math.PI/2;ring.position.y=2.75;g.add(ring);
 const cage=mesh(new THREE.CylinderGeometry(.22,.16,.08,6),c);cage.position.y=2.78;g.add(cage);const cap=mesh(new THREE.ConeGeometry(.3,.26,6),c);cap.position.y=3.32;g.add(cap);const fin=mesh(new THREE.SphereGeometry(.06,8,6),c);fin.position.y=3.5;g.add(fin);
 const glass=new THREE.Mesh(new THREE.CylinderGeometry(.24,.18,.4,6),new THREE.MeshBasicMaterial({color:0xfff4cf,transparent:true,opacity:ghost?.3:.9}));glass.position.y=3.02;g.add(glass);
 for(let i=0;i<6;i++){const a=i/6*Math.PI*2,bar=mesh(new THREE.BoxGeometry(.03,.42,.03),c);bar.position.set(Math.cos(a)*.22,3.02,Math.sin(a)*.22);g.add(bar)}
 if(!ghost){const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0xffd98a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));glow.scale.setScalar(2.4);glow.position.y=3.02;g.add(glow);
  const pool=new THREE.Mesh(new THREE.CircleGeometry(2.6,28),new THREE.MeshBasicMaterial({map:glowTex(),color:0xffcf73,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));pool.rotation.x=-Math.PI/2;pool.position.y=.06;pool.renderOrder=-1;g.add(pool);g.userData.lit={glass,glow,pool}}
 if(!ghost){feltify(g);addOutline(g)}return g}
let GLOWT=null;function glowTex(){if(GLOWT)return GLOWT;const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d'),gr=x.createRadialGradient(64,64,0,64,64,64);for(let i=0;i<=10;i++){const u=i/10;gr.addColorStop(u,'rgba(255,255,255,'+(Math.pow(1-u,2.4)).toFixed(3)+')')}x.fillStyle=gr;x.fillRect(0,0,128,128);/* soft falloff, no hard ring (hamilton: glow was too much) */return GLOWT=new THREE.CanvasTexture(cv)}
function objMesh(o,ghost){return o.k==='bridge'?bridgeMesh(o,ghost):o.k==='fountain'?fountainMesh(o,ghost):lampMesh(o,ghost)}
function objPrep(o){if(o.k==='bridge'){const[a,b]=bridgeEnds(o.x,o.z,o.rot||0);o.y0=Math.max(0,landY(a.x,a.z));o.y1=Math.max(0,landY(b.x,b.z))}return o}
function renderObjs(pop){const list=game.civic.objs||[],key=JSON.stringify(list);if(key===objKey)return;objKey=key;mapV++;
 const old=new Map(objList.map(e=>[e.d.id,e]));objList=[];bridges=[];
 for(const d0 of list){const d=objPrep({...d0}),k2=JSON.stringify(d0),e=old.get(d.id);if(e&&e.k2===k2){old.delete(d.id);e.d=d;objList.push(e);if(d.k==='bridge')bridges.push(e.b);continue}
  const g=objMesh(d,false),y=d.k==='bridge'?0:groundY(d.x,d.z);g.position.set(d.x,y,d.z);g.rotation.y=d.rot||0;islandG.add(g);const cols=[];
  let b=null;if(d.k==='bridge'){const B=OBJS.bridge,{c,s}=objCS(d);b={x:d.x,z:d.z,c,s,L:B.L,W:B.W,H:B.H,y0:d.y0,y1:d.y1};bridges.push(b);for(const sd of[-1,1])for(let u=-B.L/2+.2;u<=B.L/2-.2;u+=.55){const v=sd*(B.W/2+.05);cols.push({x:d.x+u*c+v*s,z:d.z-u*s+v*c,r:.16,obj:true})}}
  else cols.push({x:d.x,z:d.z,r:d.k==='fountain'?OBJS.fountain.R+.1:.3,obj:true});colliders.push(...cols);
  objList.push({d,k2,g,cols,b});if(pop&&d.by!==myId()){placeSound('build');puff(d.x,d.z,'#ffffff',12)}else if(pop)puff(d.x,d.z,'#ffc93c',16)}
 for(const e of old.values()){islandG.remove(e.g);for(const c of e.cols){const i=colliders.indexOf(c);if(i>=0)colliders.splice(i,1)}}
 if(game.thomas&&game.island)replanThomas()}
/* every frame: fountains splash, lamps glow after dusk (and on dark rainy days) */
function objTick(dt){if(!objList.length||game.indoor)return;const m=hostMinutes(),dark=clamp(Math.max((m<400?(400-m)/40:m>1080?(m-1080)/40:0),WX.k.c*.6+WX.k.s*.5-.2),0,1);
 for(const e of objList){const u=e.g.userData;if(u.fx){const f=u.fx,t=game.T*2.4+e.d.x;f.jet.scale.set(1,1+Math.sin(t*3)*.12,1);f.fall.material.opacity=.26+Math.sin(t*2)*.06;f.rings.forEach((r,i)=>{const k=((game.T*.5+i/3)%1);r.scale.setScalar(.9+k*1.9);r.material.opacity=.5*(1-k)})}
  if(u.lit){const l=u.lit,ph=e.d.x*1.7+e.d.z*2.3,f=.82+.12*Math.sin(game.T*1.6+ph)+.06*Math.sin(game.T*7.3+ph*2)*Math.sin(game.T*2.9+ph);/* a soft breathing glow with a little candle flicker, each lamp in its own rhythm */l.glow.material.opacity=dark*.45*f;l.glow.scale.setScalar(1.5+.2*f);l.pool.material.opacity=dark*.2*f;l.pool.scale.setScalar(.8+.08*f);l.glass.material.color.setRGB(1,lerp(.96,.84+.06*f,dark),lerp(.81,.42+.12*f,dark))}}}
/* placing one: like the dock, plus a colour on the confirm card */
const hlObj={bridge:makePlot(OBJS.bridge.L+.4,OBJS.bridge.W+.6,0),fountain:makePlot(4,4),lamp:makePlot(1,1,6)};
function objPlaceStart(k){const fx=Math.sin(game.me.yaw),fz=Math.cos(game.me.yaw),far=k==='bridge'?5:3;hp={kind:'o_'+k,obj:k,c:game.P.objC&&game.P.objC[k]||OBJS[k].c,hl:hlObj[k],g:null,gk:'',x:0,z:0,rot:k==='bridge'?Math.round(game.me.yaw/(Math.PI/4))*(Math.PI/4)-Math.PI/2:0,ok:false,W:k==='fountain'?4:1,D:k==='fountain'?4:1,tx:game.me.pos.x+fx*far,tz:game.me.pos.z+fz*far};
 hp.hl.visible=true;toggleBag(false);renderRot();$('#cbList').dataset.k='';fenceBarShow();$('#mHouse h2').textContent='Build the '+OBJS[k].name.toLowerCase()+' here?';$('#hsYes').textContent='Build it here';
 toast(game.touchMode?`Drag the ${OBJS[k].name.toLowerCase()} where you want it, then tap it to build`:`Move the ${OBJS[k].name.toLowerCase()} with your mouse, then click to build`)}
function objWhy(k,x,z,rot){const dry=(px,pz)=>!isSwim(px,pz)&&landY(px,pz)>-.05&&walkable(px,pz)&&gOv.get(Math.floor(px)+','+Math.floor(pz))!=='water';
 let pts;if(k==='bridge'){const[a,b]=bridgeEnds(x,z,rot);if(!dry(a.x,a.z)||!dry(b.x,b.z))return'Both ends of a bridge need dry land';const c=Math.cos(rot),s=Math.sin(rot);pts=[];for(let u=-3.5;u<=3.5;u+=.5)for(const v of[-1,0,1])pts.push([x+u*c+v*s,z-u*s+v*c])}
 else{const R=k==='fountain'?OBJS.fountain.R:.3;pts=[[x,z]];if(k==='fountain')for(let i=0;i<8;i++)pts.push([x+Math.cos(i/8*6.283)*R,z+Math.sin(i/8*6.283)*R]);if(pts.some(([px,pz])=>!dry(px,pz)))return'It needs dry land'}
 for(const[px,pz]of pts){if(nearDock(px,pz,.9,.9))return'Too close to the dock';if(allHomes().some(h=>Math.abs(h.x-px)<2.2&&Math.abs(h.z-pz)<2.2))return'A house is in the way';if(game.civic.th&&Math.abs(game.civic.th.x-px)<4.6&&Math.abs(game.civic.th.z-pz)<2.8)return'The town hall is in the way';
  if(colliders.some(c=>!c.house&&!c.townhall&&c!==mailbox&&Math.hypot(c.x-px,c.z-pz)<(c.r||0)+.25))return'Something is in the way';if(objAt(px,pz))return'Something is in the way'}
 if(game.thomas&&pts.some(([px,pz])=>Math.hypot(game.thomas.pos.x-px,game.thomas.pos.z-pz)<.8))return'Thomas is in the way';return''}
function objPlaceUpdate(){const k=hp.obj,x=Math.round(hp.tx),z=Math.round(hp.tz),rot=hp.rot||0,why=objWhy(k,x,z,rot);hp.x=x;hp.z=z;hp.ok=!why;hp.why=why;
 const gk=[x,z,rot,hp.c].join();if(gk!==hp.gk){hp.gk=gk;if(hp.g)scene.remove(hp.g);hp.g=objMesh(objPrep({k,x,z,rot,c:hp.c}),true);hp.g.position.set(x,k==='bridge'?0:groundY(x,z),z);hp.g.rotation.y=rot;scene.add(hp.g)}
 const y=k==='bridge'?Math.max(.1,groundY(x,z)):groundY(x,z);hp.hl.position.set(x,y+.05,z);hp.hl.rotation.y=rot;hp.hl.children.slice(0,4).forEach(b=>b.material.color.set(hp.ok?0x111111:0xd63a2c));hp.hl.userData.fill.material.color.set(hp.ok?0x111111:0xd63a2c)}
function objModal(){const ob=hp&&hp.obj;$('#hsCol').classList.add('hide');$('#hsSub').textContent=ob?'The shovel can lift it again later.':'Once it\'s built it can\'t be moved.'}
$('#hsCol').addEventListener('click',e=>{const b=e.target.closest('[data-oc]');if(!b||!hp||!hp.obj)return;hp.c=b.dataset.oc;game.P.objC=game.P.objC||{};game.P.objC[hp.obj]=hp.c;store.set('th_player',game.P);objPlaceUpdate();objModal();tapSound()});
ICON.o_bridge='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M3 22h26" stroke="#5b8def" stroke-width="2.4"/><path d="M3 19c5-9 21-9 26 0" fill="none" stroke="#d9443b" stroke-width="3.2"/><path d="M3 15c5-9 21-9 26 0" fill="none" stroke="#d9443b" stroke-width="2"/><path d="M8 17v-4M13 15v-4.5M19 15v-4.5M24 17v-4" stroke="#d9443b" stroke-width="1.8"/></svg>';
ICON.o_fountain='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2" stroke-linejoin="round"><path d="M4 21h24v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="#e8dcc6"/><path d="M5 21h22" stroke="#6fd0e6" stroke-width="2.4"/><path d="M14 21v-7h4v7" fill="#e8dcc6"/><path d="M9 13h14l-2 3H11z" fill="#e8dcc6"/><path d="M16 12c0-4 0-6 0-8M16 6c-3 1-5 3-6 6M16 6c3 1 5 3 6 6" fill="none" stroke="#6fd0e6"/></svg>';
ICON.o_lamp='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2" stroke-linejoin="round"><circle cx="16" cy="10" r="7" fill="#ffd98a" stroke="none" opacity=".55"/><path d="M12 6h8l-1 7h-6z" fill="#fff4cf"/><path d="M11 6l5-3 5 3z" fill="#3a2342"/><path d="M16 13v14M12 28h8" stroke-width="2.6"/></svg>';ICON.lamp=ICON.o_lamp;

/* ---------- wooden fence (hamilton 2026-12-08): a building permit you paint like a path, one 1 m cell at a time, in a colour from the bar.
   Each cell has a post; rails reach toward every neighbour that has a fence too, so lines, corners, T's and crosses form on their own.
   A lone piece runs side to side, or front to back after the turn button. fenceMap "x,z" -> colour*2 + lone direction; server civic.fence */
const FENCE_COL=['#a8703f','#c98d5a','#6b4229','#fffaf0','#d9443b','#ff9f43','#ffc93c','#7bd389','#2ec4b6','#5b8def','#9b6bd6','#3a2342'];
let fenceMap=new Map(),fenceG=null,fenceCols=[];
const olMatI=olMat.clone();olMatI.uniforms=olMat.uniforms;olMatI.vertexShader='uniform float w;uniform float asp;void main(){vec4 p=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);vec2 o=n.xy*w;o.x/=asp;p.xy+=o*p.w;gl_Position=p;}';
function fenceWhy(c){const px=c.x+.5,pz=c.z+.5;if(fenceMap.has(c.k))return{has:true};
 if(!walkable(px,pz)||isSwim(px,pz)||landY(px,pz)<-.05||gOv.get(c.k)==='water')return{why:'Fences go on dry land'};if(onDock(px,pz)||onRamp(px,pz)||bridgeY(px,pz)!=null)return{why:'Not on the dock'};
 if(allHomes().some(h=>Math.abs(h.x-px)<2.2&&Math.abs(h.z-pz)<2.2)||(game.civic.th&&Math.abs(game.civic.th.x-px)<4.5&&Math.abs(game.civic.th.z-pz)<2.5))return{why:'A building is here'};
 if(trees.some(t=>Math.hypot(t.x-px,t.z-pz)<.8))return{why:'A tree is in the way'};if(objAt(px,pz))return{why:'Something is in the way'};
 if(game.me&&Math.abs(game.me.pos.x-px)<.75&&Math.abs(game.me.pos.z-pz)<.75)return{why:'You\'re standing there'};if(fenceMap.size>=1500)return{why:'The island has all the fence it can hold'};return{}}
function lampWhy(c){const px=c.x+.5,pz=c.z+.5,me_=myId();const o=(game.civic.objs||[]).find(q=>q.k==='lamp'&&Math.hypot(q.x-px,q.z-pz)<.6);
 if(o)return(o.by===me_||roleOf(me_)==='mayor'||roleOf(me_)==='co_mayor')?{has:true,o}:{why:'Only whoever put it up, or the mayor, can take that down'};
 if((game.civic.objs||[]).some(q=>q.k==='lamp'&&Math.hypot(q.x-px,q.z-pz)<2.5))return{why:'Too close to another lamp',same:true};if(fenceMap.has(c.k))return{why:'A fence is here'};
 if((game.civic.objs||[]).length>=OBJ_MAX)return{why:'The island has all the decorations it can hold'};const w=objWhy('lamp',px,pz,0);return w?{why:w}:{}}
const FQ={c:[],t:0};function fenceSet(x,z,v){const k=x+','+z;if(v==null)fenceMap.delete(k);else fenceMap.set(k,v);game.civic.fence=Object.fromEntries(fenceMap);renderFence();FQ.c.push([x,z,v]);if(FQ.c.length>=64)fenceFlush();else if(!FQ.t)FQ.t=setTimeout(fenceFlush,150)}
function fenceFlush(){clearTimeout(FQ.t);FQ.t=0;if(!FQ.c.length)return;srv({t:'fence',cells:FQ.c.splice(0)})}
function renderFence(){if(fenceG){islandG.remove(fenceG);fenceG.traverse(o=>{if(o.isInstancedMesh)o.dispose()})}for(const c of fenceCols){const i=colliders.indexOf(c);if(i>=0)colliders.splice(i,1)}fenceG=null;fenceCols=[];mapV++;if(!fenceMap.size)return;
 const posts=[],rails=[],M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(1,1,1),Pv=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
 for(const[k,v]of fenceMap){const[x,z]=k.split(',').map(Number),cx=x+.5,cz=z+.5,y=groundY(cx,cz),col=FENCE_COL[(v>>1)%FENCE_COL.length];posts.push([cx,y,cz,col]);fenceCols.push({x:cx,z:cz,r:.32,fence:true});
  const nb=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>fenceMap.has((x+a)+','+(z+b)));const dirs=nb.length?nb:(v&1?[[0,1],[0,-1]]:[[1,0],[-1,0]]);
  for(const[a,b]of dirs){const ex=cx+a*.5,ez=cz+b*.5,ey=nb.length?(y+groundY(cx+a,cz+b))/2:groundY(ex,ez);for(const h of[.32,.62])rails.push([(cx+ex)/2,(y+ey)/2+h,(cz+ez)/2,a?0:Math.PI/2,Math.atan2(ey-y,.5),col]);if(nb.length)fenceCols.push({x:ex,z:ez,r:.22,fence:true})}}
 const g=new THREE.Group(),C=new THREE.Color();
 const mk=(geo,list,set)=>{const mat=tm('#ffffff');const im=new THREE.InstancedMesh(geo,mat,list.length),ol=new THREE.InstancedMesh(geo,olMatI,list.length);im.castShadow=true;im.receiveShadow=true;ol.castShadow=false;
  list.forEach((q,i)=>{set(q);M.compose(Pv,Q,S);im.setMatrixAt(i,M);ol.setMatrixAt(i,M);im.setColorAt(i,C.set(q[q.length-1]))});im.instanceMatrix.needsUpdate=ol.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;g.add(ol,im)};
 const pg=new THREE.BoxGeometry(.14,.9,.14);pg.translate(0,.45,0);mk(pg,posts,q=>{Pv.set(q[0],q[1]-.02,q[2]);Q.identity()});
 const tg=new THREE.BoxGeometry(.18,.06,.18);tg.translate(0,.93,0);mk(tg,posts,q=>{Pv.set(q[0],q[1]-.02,q[2]);Q.identity()});
 const rg=new THREE.BoxGeometry(.52,.08,.06);const E=new THREE.Euler();mk(rg,rails,q=>{Pv.set(q[0],q[1],q[2]);Q.setFromEuler(E.set(0,q[3],q[4],'YXZ'))});
 fenceG=g;islandG.add(g);colliders.push(...fenceCols)}
/* one small colour strip for anything you're placing (hamilton: small, beside the bag, slides left and right) */
/* the colour strip sits left of whatever round buttons are showing (bag, red X, turn), never under them (hamilton) */
function placeFenceBar(){const b=$('#fenceBar');if(!b||b.classList.contains('hide'))return;let left=innerWidth;for(const id of['#bBag','#eqChip','#bRot']){const e=$(id);if(!e||e.classList.contains('hide')||getComputedStyle(e).display==='none')continue;const r=e.getBoundingClientRect();if(r.width&&r.bottom>innerHeight-140)left=Math.min(left,r.left)}if(left<innerWidth)b.style.right=(innerWidth-left+8)+'px';/* and it stretches left to the clock (hamilton) */const ck=$('#clock');let l0=12;if(ck&&!ck.classList.contains('hide')){const r=ck.getBoundingClientRect();if(r.width)l0=r.right+12}b.style.left=l0+'px'}
setInterval(placeFenceBar,300);
function fenceBarShow(){const b=$('#fenceBar');if(!b)return;const ob=hp&&hp.obj,lp=game.P.eq==='lamp'&&!hp,on=((game.P.eq==='fence'||lp)&&!hp||!!ob)&&game.mode==='play'&&!game.indoor&&!hall;b.classList.toggle('hide',!on);if(!on)return;requestAnimationFrame(placeFenceBar);
 const L=$('#cbList'),list=ob||lp?OBJ_COL:FENCE_COL,cur=ob?OBJ_COL.indexOf(hp.c):lp?(game.P.lampC??11):(game.P.fenceC|0),key=(ob?'o':lp?'l':'f')+cur;if(L.dataset.k!==key){L.dataset.k=key;L.innerHTML=list.map((c,i)=>`<button class="sw ${cur===i?'on':''}" style="background:${c}" data-fc="${i}" type="button" aria-label="Colour ${c}"></button>`).join('')}
 placeFenceBar()}
$('#fenceBar').addEventListener('click',e=>{const a=e.target.closest('[data-cs]');if(a){$('#cbList').scrollBy({left:+a.dataset.cs*140});return}const b=e.target.closest('[data-fc]');if(!b)return;const i=+b.dataset.fc;if(hp&&hp.obj){hp.c=OBJ_COL[i];game.P.objC=game.P.objC||{};game.P.objC[hp.obj]=hp.c;store.set('th_player',game.P);objPlaceUpdate()}else if(game.P.eq==='lamp'){game.P.lampC=i;store.set('th_player',game.P)}else{game.P.fenceC=i;store.set('th_player',game.P)}$('#cbList').dataset.k='';fenceBarShow();tapSound()});
$('#cbList').addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();$('#cbList').scrollBy({left:e.deltaY})}},{passive:false});
ICON.fence='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2" stroke-linejoin="round"><path d="M3 12h26v3H3zM3 20h26v3H3z" fill="#c98d5a"/><path d="M6 27V8l2-3 2 3v19zM15 27V8l2-3 2 3v19zM24 27V8l2-3 2 3v19z" fill="#e0a86e"/></svg>';
function setCivic(c){c=c||{};const was=game.civic.th,npc0=game.civic.npc,dk0=game.civic.dock;const ob0=game.civic.objs;game.civic={objs:Array.isArray(c.objs)?c.objs:(ob0||[]),th:c.th||null,thReady:!!c.thReady,npc:c.npc!==undefined?(c.npc||{}):(npc0||{}),dock:'dock' in c?c.dock:dk0,notes:Array.isArray(c.notes)?c.notes:(game.civic.notes||[]),npcNoteAt:c.npcNoteAt!==undefined?c.npcNoteAt:game.civic.npcNoteAt,npcUsed:c.npcUsed||game.civic.npcUsed};if(c.notes)renderBoard();renderNpcHomes(!!c.live);
 {const want=game.civic.dock===null?null:game.civic.dock||DOCK0;if(JSON.stringify(want&&[want.x,want.z,want.rot||0])!==JSON.stringify(dock&&[dock.x,dock.z,dock.rot])){setDockPose(want);buildDock();if(want&&c.live)placeSound('build');if(want&&c.live)puff(dockW(DOCK_L/2,0).x,dockW(DOCK_L/2,0).z,'#c98d5a',18)}}
 if(c.gp!=null){gOv=new Map(Object.entries(unpackGround(c.gp)));renderGround()}
 else if(c.ground||c.paths){gOv=new Map(Object.entries(c.ground||{}));if(c.paths)for(const q of c.paths)gOv.set(q[0]+','+q[1],'path');renderGround()}
 if(c.trees){treeEd={rm:(c.trees.rm||[]).slice(),add:(c.trees.add||[]).map(a=>a.slice())};applyTrees()}
 if(JSON.stringify(was)!==JSON.stringify(game.civic.th)){removeTownhall();if(game.civic.th)addTownhall(game.civic.th,!was&&!!c.live)}
 if(c.fence&&typeof c.fence==='object'){fenceMap=new Map(Object.entries(c.fence).map(([k,v])=>[k,+v]));renderFence()}game.civic.fence=Object.fromEntries(fenceMap);renderObjs(!!c.live);saveLocalCivic();
 syncCivicItem();if(bagOpen)renderBag()}
function syncCivicItem(){if(!game.island||game.island.title)return;const want=game.civic.thReady&&!game.civic.th&&roleOf(myId())==='mayor',i=game.P.inv.indexOf('townhall');
 if(want&&i<0){const j=freeSlot();if(j>=0){game.P.inv[j]='townhall'}}
 if(!want&&i>=0){game.P.inv[i]=null;if(game.P.eq==='townhall')equip(null)}
 {const d=game.P.inv.indexOf('dock');if(d>=0&&(game.civic.dock!==null||roleOf(myId())!=='mayor')){game.P.inv[d]=null;if(game.P.eq==='dock')equip(null)}}
 if(!isIslander())for(const q of PERMITS){const k=game.P.inv.indexOf(q.k);if(k>=0){game.P.inv[k]=null;if(game.P.eq===q.k)equip(null)}}/* permits are for islanders */
 store.set('th_player',game.P)}
function addTownhall(t,pop){mapV++;const g=townhallMesh(false);g.position.set(t.x,groundY(t.x,t.z),t.z);islandG.add(g);
 const lab=document.createElement('div');lab.className='htag hide townhall';lab.textContent='Town Hall';$('#app').appendChild(lab);lab.y=g.position.y+5.9;
 const cols=[];for(let dx=-3.1;dx<=3.11;dx+=.62){cols.push({x:t.x+dx,z:t.z+.35,r:.95,townhall:true},{x:t.x+dx,z:t.z-.75,r:.95,townhall:true})}for(let dx=-3.3;dx<=3.31;dx+=.6)cols.push({x:t.x+dx,z:t.z+1.6,r:.4,townhall:true});/* walls and the whole porch: you stand on the steps, never inside a pillar */colliders.push(...cols);
 townhall={townhall:true,nohit:true,g,lab,cols,x:t.x,z:t.z};if(pop){placeSound('build');puff(t.x,t.z+2,'#ffc93c',26);puff(t.x+2,t.z+2,'#ffffff',14)}}
function removeTownhall(){mapV++;if(!townhall)return;if(game.indoor&&game.indoor.h===townhall)leaveHome(true);islandG.remove(townhall.g);townhall.lab.remove();for(const c of townhall.cols){const i=colliders.indexOf(c);if(i>=0)colliders.splice(i,1)}townhall=null}
/* ---------- building permits (hamilton 2026-12-06): paint the ground, plant or clear trees ----------
   gOv = painted cells, "x,z" -> path | cobble | grass | sand. pathSet = the walkable paths (sand + cobble), which Thomas follows.
   treeEd = {rm: seed trees cleared (cell keys), add: [x, z, 'tree'|'palm'] planted}. Both live in civic and on the server. */
const PERMITS=[{k:'shovel',name:'Shovel',sh:true},{k:'path',name:'Dirt path',g:'path'},{k:'cobble',name:'Cobblestone path',g:'cobble'},{k:'grass',name:'Grass',g:'grass'},{k:'sand',name:'Sand',g:'sand'},{k:'water',name:'Water',g:'water'},{k:'tree',name:'Tree',tr:'tree'},{k:'palm',name:'Palm tree',tr:'palm'},{k:'fence',name:'Wooden fence',fe:true},{k:'lamp',name:'Lamp post',lp:true}];
const PERMIT=Object.fromEntries(PERMITS.map(q=>[q.k,q])),isPermit=k=>!!PERMIT[k];
let gOv=new Map(),treeEd={rm:[],add:[]};
function renderPaths(){renderGround()}
function renderGround(){mapV++;if(!game.island||!G.splat)return;pathSet=new Set([...gOv].filter(([k,v])=>{if(v!=='path'&&v!=='cobble')return false;const[x,z]=k.split(',').map(Number),cx=x+.5,cz=z+.5;return!isSwim(cx,cz)&&landY(cx,cz)>-.15}).map(([k])=>k));/* paths that ended up under water aren't walkways (hamilton): NPCs skip them */
 clearTimeout(renderGround.th);renderGround.th=setTimeout(()=>{if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},2500);/* Thomas re-plans his walks to use the paths */
 for(let k=0;k<GN*GN;k++){G.t[k]=G.base[k];G.gs[k]=G.gs0?G.gs0[k]:G.gs[k];if(G.y0){G.ss[k]=G.ss0[k];G.y[k]=G.y0[k];G.lv[k]=G.lv0[k]}}
 const wk=[];for(const[key,v]of gOv){const[x,z]=key.split(',').map(Number),k=gCell(x+.5,z+.5);if(k<0||G.base[k]===G_SEA)continue;
  if(v==='path')G.t[k]=G_PATH;else if(v==='cobble')G.t[k]=G_COBBLE;else if(v==='grass'){G.t[k]=G_GRASS;G.gs[k]=1}else if(v==='sand'){G.t[k]=G_SAND;G.gs[k]=0}else if(v==='water'){gSet(k,G_SEA,-1);wk.push(k)}}
 const key=wk.join(',');if(key!==G.wKey){G.wKey=key;gReshape();if(typeof reseatAll==='function')reseatAll()}gPaint()}
function civicGround(){return Object.fromEntries(gOv)}
/* painted cells go out in batches (efficiency pass): a drag of 20 cells is one small message, not 20 */
const GQ={c:[],t:0};function groundOut(x,z,g){GQ.c.push([x,z,g]);if(GQ.c.length>=64)groundFlush();else if(!GQ.t)GQ.t=setTimeout(groundFlush,150)}
function groundFlush(){clearTimeout(GQ.t);GQ.t=0;if(!GQ.c.length)return;const cells=GQ.c.splice(0);srv({t:'ground',cells})}
function saveLocalCivic(){if(!NET.on&&game.island&&!game.island.remote&&!game.island.title){game.island.civic={...game.civic,ground:civicGround(),trees:treeEd};delete game.island.civic.paths;if(game.civic.dock===undefined)delete game.island.civic.dock;DB.putIsland(game.island)}}
/* trees: seed trees are known by their cell, planted ones are rebuilt from treeEd */
const tKey=t=>Math.floor(t.x)+','+Math.floor(t.z);
function dropTree(t){mapV++;islandG.remove(t.g);let i=trees.indexOf(t);if(i>=0)trees.splice(i,1);i=colliders.indexOf(t);if(i>=0)colliders.splice(i,1)}
function plantTree(x,z,kind,pop,rot){mapV++;const cx=x+.5,cz=z+.5,r=mulberry(hash(x+','+z+kind)),t=kind==='palm'?palm(cx,cz,r):tree(cx,cz,r);t.planted=true;if(rot!=null&&isFinite(rot))t.g.rotation.y=rot;feltify(t.g);trees.push(t);colliders.push(t);if(pop)puff(cx,cz,'#7bd389',10);return t}
function applyTrees(){for(const t of trees.slice()){if(t.planted)dropTree(t);else if(treeEd.rm.includes(tKey(t)))dropTree(t)}for(const[x,z,k,ro]of treeEd.add)plantTree(x,z,k,false,ro)}
function treeAt(c){return trees.find(t=>Math.floor(t.x)===c.x&&Math.floor(t.z)===c.z)}
function pathCell(){const fx=Math.sin(game.me.yaw),fz=Math.cos(game.me.yaw),x=Math.floor(game.me.pos.x+fx*1.1),z=Math.floor(game.me.pos.z+fz*1.1);return{x,z,k:x+','+z}}
/* what holding permit q does at cell c: {has} = something to X out, {why} = can't put it there */
function permitAt(q,c){const px=c.x+.5,pz=c.z+.5;
 if(q.sh)return shovelAt(c);
 if(q.fe)return fenceWhy(c);
 if(q.lp)return lampWhy(c);
 if(q.tr){const t=treeAt(c);if(t)return(t.palm?'palm':'tree')===q.tr?{has:true,t}:{why:t.palm?'That\'s a palm tree':'That\'s a tree'};
  if(!walkable(px,pz)||isSwim(px,pz)||onDock(px,pz)||onRamp(px,pz)||gType(px,pz)===G_SEA||landY(px,pz)<-.05)return{why:'Trees need dry land'};
  if(allHomes().some(h=>Math.abs(h.x-px)<3&&Math.abs(h.z-pz)<3)||(game.civic.th&&Math.abs(game.civic.th.x-px)<5&&Math.abs(game.civic.th.z-pz)<3.5))return{why:'Too close to a building'};
  if(colliders.some(o=>!o.cat&&Math.hypot(o.x-px,o.z-pz)<(o.r||0)+1.1))return{why:'Too close to something'};
  if(gOv.get(c.k)==='path'||gOv.get(c.k)==='cobble')return{why:'Not on a path'};
  if(treeEd.add.length>=400)return{why:'The island has all the new trees it can hold'};return{}}
 const cur=gOv.get(c.k);if(cur===q.g)return{has:true};
 if(cur==='water')return{why:'That\'s water. Use the shovel to fill it in'};
 if(onDock(px,pz)||onRamp(px,pz))return{why:'Not on the dock'};
 {const k0=gCell(px,pz);if(k0<0||G.base[k0]===G_SEA||Math.hypot(px,pz)>SWIM_AT*shapeF(Math.atan2(pz,px)))return{why:q.g==='water'?'Already water':'Not in the water'}}/* right up to the water's edge (hamilton 2026-12-07): any cell that is land, even the wet sand */
 if(allHomes().some(h=>Math.abs(h.x-px)<2&&Math.abs(h.z-pz)<2)||(game.civic.th&&Math.abs(game.civic.th.x-px)<4&&Math.abs(game.civic.th.z-pz)<2))return{why:'A building is here'};
 if((q.g==='path'||q.g==='cobble'||q.g==='water')&&trees.some(t=>Math.hypot(t.x-px,t.z-pz)<.75))return{why:'A tree is in the way'};
 if(q.g==='water'&&(colliders.some(o=>o===mailbox?!mailbox.off&&Math.hypot(o.x-px,o.z-pz)<1.3:false)||(game.me&&Math.abs(game.me.pos.x-px)<.9&&Math.abs(game.me.pos.z-pz)<.9&&!isPond(game.me.pos.x,game.me.pos.z))))return{why:game.me&&Math.abs(game.me.pos.x-px)<.9&&Math.abs(game.me.pos.z-pz)<.9?'You\'re standing there':'Something is in the way'};
 const k=gCell(px,pz),base=k<0?G_SEA:G.base[k];if(!cur&&((q.g==='grass'&&base===G_GRASS&&G.gs[k]>.6)||(q.g==='sand'&&base===G_SAND&&G.gs[k]<.4)))return{why:q.g==='grass'?'Already grass':'Already sand',same:true};
 if(gOv.size>=6000)return{why:'The island can\'t hold more changes'};return{}}
/* the shovel (hamilton 2026-12-07): digs up whatever was placed on a cell. Trees and painted ground go at once; buildings ask first */
const onHome=(h,px,pz)=>Math.abs(h.x-px)<2&&Math.abs(h.z-pz)<2;
function shovelAt(c){const px=c.x+.5,pz=c.z+.5,me_=myId(),may=roleOf(me_)==='mayor';
 const t=treeAt(c);if(t)return{has:true,kind:'tree',t};
 for(const id in houses){const h=houses[id];if(!onHome(h,px,pz))continue;if(id===me_)return{has:true,kind:'house',id,h};if(vacantHome(id))return may?{has:true,kind:'vacant',id,h}:{why:'Only the mayor can clear an empty home'};return{why:'That\'s '+nameOfId(id)+'\'s home'}}
 for(const id in npcHouses){const h=npcHouses[id];if(onHome(h,px,pz))return may?{has:true,kind:'npc',id,h}:{why:'Only the mayor can move '+NPCS[id].name+'\'s home'}}
 if(game.civic.th&&Math.abs(game.civic.th.x-px)<4&&Math.abs(game.civic.th.z-pz)<2)return may?{has:true,kind:'th',h:game.civic.th}:{why:'Only the mayor can move the town hall'};
 if(dock&&[[0,0],[.35,.35],[-.35,.35],[.35,-.35],[-.35,-.35]].some(([a,b])=>onDock(px+a,pz+b)||onRamp(px+a,pz+b)))return may?{has:true,kind:'dock'}:{why:'Only the mayor can move the dock'};
 if(fenceMap.has(c.k))return{has:true,kind:'fence'};
 {const o=objAt(px,pz);if(o)return(o.by===me_||may||roleOf(me_)==='co_mayor')?{has:true,kind:'obj',o}:{why:'Only whoever built it, or the mayor, can move that'}}
 const cur=gOv.get(c.k);if(cur)return{has:true,kind:'ground',g:cur};
 return{why:'Nothing to dig up here'}}
function liftTree(c,t){const key=tKey(t),i=treeEd.add.findIndex(a=>a[0]===c.x&&a[1]===c.z);if(i>=0)treeEd.add.splice(i,1);else if(!treeEd.rm.includes(key))treeEd.rm.push(key);dropTree(t);puff(c.x+.5,c.z+.5,'#7bd389',8);srv({t:'tree',op:'remove',x:c.x,z:c.z,base:i<0})}
function shovelAct(c,st,quiet){const k=st.kind;
 if(k==='tree'){liftTree(c,st.t);replanThomas()}
 else if(k==='fence'){fenceSet(c.x,c.z,null);puff(c.x+.5,c.z+.5,'#c98d5a',6)}
 else if(k==='ground'){gOv.delete(c.k);renderGround();puff(c.x+.5,c.z+.5,st.g==='water'?'#ffffff':'#c9a070',6);groundOut(c.x,c.z,null)}
 else{if(quiet)return false;/* buildings only on a single tap, and only after a yes */
  if(k==='vacant'){openDelBox({title:'Remove this empty home?',warn:`It belongs to ${nameOfId(st.id)}, who isn't an islander any more. If you remove it and they're voted back in, they get a brand new house to place.`,go:'Remove home',fn:()=>{srv({t:'house_del',id:st.id});placeSound('lift');return true}});return false}
  if(k==='house')openDelBox({title:'Pick up your home?',warn:'It goes back to New Constructions at the town hall, so you can build it somewhere else. Your mailbox comes with it, and what\'s inside stays the way it is.',go:'Pick it up',fn:()=>{srv({t:'house_lift'});placeSound('lift');return true}});
  if(k==='npc')openDelBox({title:'Pick up '+NPCS[st.id].name+'\'s home?',warn:'It goes back to New Constructions at the town hall, so you can build it somewhere else.',go:'Pick it up',fn:()=>{srv({t:'npc_home',op:'lift',npc:st.id});placeSound('lift');return true}});
  if(k==='th'){if(freeSlot()<0){toast('Make room in your pockets first: the town hall goes there');return false}
   openDelBox({title:'Pick up the town hall?',warn:'It goes into your pockets. Nobody can get permits until you build it again. Hold it and pick a new spot.',go:'Pick it up',fn:()=>{srv({t:'townhall',op:'lift'});placeSound('lift');return true}})}
  if(k==='obj'){const q=OBJS[st.o.k];openDelBox({title:'Pick up the '+q.name.toLowerCase()+'?',warn:'It goes back to New Constructions at the town hall.',go:'Pick it up',fn:()=>{srv({t:'obj',op:'lift',id:st.o.id});placeSound('lift');return true}});return false}
  if(k==='dock')openDelBox({title:'Pick up the dock?',warn:'It goes to New Constructions at the town hall. Until you build it again, everyone arrives at the town hall.',go:'Pick it up',fn:()=>{srv({t:'dock',op:'lift'});placeSound('lift');return true}});
  return false}
 return true}
function replanThomas(){if(game.thomas&&game.island){clearTimeout(renderGround.th);renderGround.th=setTimeout(()=>{if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},2500)}}
function permitAct(q,c,op,quiet){if(!isIslander()){if(!quiet)toast('Only islanders can use permits');return}const st=permitAt(q,c);
 if(op==='remove'&&!st.has||op==='add'&&st.has)return;if(!st.has&&st.why){if(!quiet&&!st.same)toast(st.why);return}
 if(q.sh){if(!shovelAct(c,st,quiet))return}
 else if(q.lp){if(st.has)srv({t:'obj',op:'lift',id:st.o.id});else srv({t:'obj',op:'add',k:'lamp',x:c.x+.5,z:c.z+.5,rot:0,c:OBJ_COL[(game.P.lampC??11)%OBJ_COL.length]});puff(c.x+.5,c.z+.5,'#ffd98a',6)}
 else if(q.fe){fenceSet(c.x,c.z,st.has?null:(game.P.fenceC|0)*2+(game.P.fenceRot?1:0));puff(c.x+.5,c.z+.5,'#c98d5a',5)}
 else if(q.tr){if(st.has)liftTree(c,st.t);
  else{const ro=Math.round((game.P.treeRot||0)*100)/100;treeEd.add.push([c.x,c.z,q.tr,ro]);plantTree(c.x,c.z,q.tr,true,ro);srv({t:'tree',op:'add',x:c.x,z:c.z,k:q.tr,rot:ro})}
  replanThomas()}
 else{if(st.has)gOv.delete(c.k);else gOv.set(c.k,q.g);renderGround();puff(c.x+.5,c.z+.5,q.g==='grass'?'#7bd389':q.g==='cobble'?'#bdb6a8':q.g==='water'?'#ffffff':'#ecd39a',5);groundOut(c.x,c.z,st.has?null:q.g)}
 placeSound(q.sh?'shovel':q.fe||q.lp?'tree':q.tr||q.g,!!st.has&&!q.sh);saveLocalCivic()}
const pathHL=(()=>{const g=makePlot(1,1,0);g.children.forEach(b=>{if(b.material)b.material=b.material.clone()});return g})();
function updatePathHL(){const q=PERMIT[game.P.eq];pathHL.visible=!!game.me&&!!q&&game.mode==='play'&&!hall&&!game.paused;pathX.visible=false;if(tGhost)tGhost.g.visible=false;if(!pathHL.visible)return;
 const c=pm.aim&&performance.now()-pm.aimT<2500?pm.aim:pathCell(),st=permitAt(q,c),bad=!st.has&&!!st.why,y=groundY(c.x+.5,c.z+.5);pathHL.position.set(c.x+.5,y+.08,c.z+.5);
 const col=bad||st.has?0xd63a2c:0x111111;pathHL.children.slice(0,4).forEach(b=>b.material.color.set(col));pathHL.userData.fill.material.color.set(col);
 pathX.scale.setScalar(1);pathX.rotation.y=0;
 if(st.has){pathX.visible=true;pathX.position.set(c.x+.5,y+(q.tr||st.kind==='tree'?.6:.1),c.z+.5);
  if(st.kind==='house'||st.kind==='npc'||st.kind==='vacant'){pathX.position.set(st.h.x,groundY(st.h.x,st.h.z)+4.7,st.h.z);pathX.scale.setScalar(4)}
  else if(st.kind==='th'){pathX.position.set(st.h.x,groundY(st.h.x,st.h.z)+5.4,st.h.z);pathX.scale.setScalar(6)}
  else if(st.kind==='obj'){pathX.position.set(st.o.x,groundY(st.o.x,st.o.z)+.6,st.o.z);pathX.scale.setScalar(st.o.k==='bridge'?3.4:st.o.k==='fountain'?2.6:1.2);pathX.rotation.y=st.o.rot||0}
  else if(st.kind==='dock'){const d=dockUV(c.x+.5,c.z+.5),p=dockW(clamp(d.u,1.5,DOCK_L-1.5),0);pathX.position.set(p.x,.6,p.z);pathX.scale.setScalar(3.4);pathX.rotation.y=dock.rot}}
 treeGhost(q.tr&&!st.has&&!st.why?q.tr:null,c.x+.5,y,c.z+.5)}/* a red X over what you'd remove */
let tGhost=null;
function treeGhost(kind,x,y,z){if(tGhost&&tGhost.k!==kind){scene.remove(tGhost.g);tGhost=null}if(!kind)return;
 if(!tGhost){const t=kind==='palm'?palm(0,0,mulberry(7)):tree(0,0,mulberry(7));islandG.remove(t.g);t.g.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.5;o.material.depthWrite=false}});scene.add(t.g);tGhost={k:kind,g:t.g}}
 tGhost.g.visible=true;tGhost.g.position.set(x,y,z);tGhost.g.rotation.y=game.P.treeRot||0}
const pathX=(()=>{const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0xd63a2c});for(const a of[1,-1]){const b=new THREE.Mesh(new THREE.BoxGeometry(.8,.03,.12),m);b.rotation.y=a*Math.PI/4;g.add(b)}g.visible=false;scene.add(g);return g})();
/* permit mode (hamilton 2026-12-06): holding a permit, the camera rises like placing a house; tap or click a spot to place, tap what's there to X it out, no confirm; keep the finger down to paint a run.
   Phones: a drag that starts on the left half is still the walk stick */
const pm={aim:null,aimT:0,drag:null},PLACE_WALK=.28;/* while placing, the walk stick only takes the left 28% of the screen (hamilton): the right hand does the placing */
function pmOn(){return!!game.me&&isPermit(game.P.eq)&&game.mode==='play'&&!hall&&!game.paused&&!hp}
function pmCell(g){hpNdc.set(g.x/gW()*2-1,-(g.y/gH())*2+1);hpRay.setFromCamera(hpNdc,cam);if(!hpRay.ray.intersectPlane(hpPlane,hpHit))return null;
 if(Math.hypot(hpHit.x-game.me.pos.x,hpHit.z-game.me.pos.z)>24)return null;const x=Math.floor(hpHit.x),z=Math.floor(hpHit.z);return{x,z,k:x+','+z}}
function pmPaint(c,op,quiet){if(!c)return;pm.aim=c;pm.aimT=performance.now();permitAct(PERMIT[game.P.eq],c,op,quiet)}
function pmStart(d,g){const c=pmCell(g);if(!c){d.op='none';return}d.op=permitAt(PERMIT[game.P.eq],c).has?'remove':'add';d.k=c.k;pmPaint(c,d.op,false)}
function pmDown(e){const g=gp(e),mouse=e.pointerType==='mouse';if(mouse&&e.button!==0)return false;if(mapOpen&&mapTapAt(g))return true;
 if(!mouse){game.touchMode=true;document.documentElement.classList.add('touch')}try{cv.setPointerCapture(e.pointerId)}catch(x){}
 const d=pm.drag={id:e.pointerId,x:g.x,y:g.y,t:performance.now(),op:null,k:null,left:!mouse&&g.x<gW()*PLACE_WALK&&!sticks.L};
 if(!d.left)pmStart(d,g);return true}/* the left half waits a moment: a drag there walks you instead */
function pmMove(e){const g=gp(e);if(e.pointerType==='mouse'&&!e.buttons){const c=pmCell(g);if(c){pm.aim=c;pm.aimT=performance.now()}return}
 const d=pm.drag;if(!d||d.id!==e.pointerId)return;
 if(!d.op){if(Math.hypot(g.x-d.x,g.y-d.y)<12)return;if(d.left){pm.drag=null;sticks.L={id:e.pointerId,x0:d.x,y0:d.y,dx:0,dy:0,t0:d.t};const el=$('#stickL');el.style.left=d.x+'px';el.style.top=d.y+'px';el.classList.remove('hide');return}pmStart(d,g);return}
 if(d.op==='none')return;const c=pmCell(g);if(c&&c.k!==d.k){const[x0,z0]=d.k.split(',').map(Number),n=Math.max(Math.abs(c.x-x0),Math.abs(c.z-z0));/* fill every cell between, so a quick swipe leaves no gaps */
  let px=x0,pz=z0;for(let i=1;i<=n;i++){const x=Math.round(x0+(c.x-x0)*i/n),z=Math.round(z0+(c.z-z0)*i/n);if(x!==px&&z!==pz)pmPaint({x,z:pz,k:x+','+pz},d.op,true);/* no corner-only joins */pmPaint({x,z,k:x+','+z},d.op,true);px=x;pz=z}d.k=c.k}}
function pmUp(e){const d=pm.drag;pm.drag=null;if(e.type==='pointercancel'||d.op)return;pmStart(d,gp(e))}/* a quick tap on the left half */
cv.addEventListener('pointermove',e=>{if(pmOn()&&game.mode==='play')pmMove(e)});
/* the town hall menu */
function openTown(){if(!isIslander()){toast('Only islanders can use the town hall. Ask the mayor at a town meeting!');return}twView('twMain');openModal('mTown');doorSound()}
function twView(v){for(const id of['twMain','twPerm','twCons'])$('#'+id).classList.toggle('hide',id!==v);$('#twTitle').textContent=v==='twPerm'?'Building Permits':v==='twCons'?'New Constructions':'Town Hall';if(v==='twPerm')renderPermits();if(v==='twCons')renderCons()}
function renderCons(){const built=!!myMember().house,hold=game.P.inv.includes('house');
 const row=(k,ic,title,done,hold)=>`<div class="twitem"><span class="ic">${ic}</span><b>${title}</b>${hold?`<button class="btn ghost" data-back="${k}" type="button" title="Put it back">In your pockets</button>`:`<button class="btn ${done?'ghost':'leaf'}" data-take="${k}" type="button" ${done?'disabled':''}>${done?'Built':'Take'}</button>`}</div>`;
 $('#twConsItems').innerHTML=row('house',ICON.house,'Home',built,hold)
  +(roleOf(myId())==='mayor'&&game.civic.dock===null?row('dock',ICON.dock,'Dock<small class="twsub">Where everyone arrives. Mayor only</small>',false,game.P.inv.includes('dock')):'')
  +OBJ_IDS.filter(k=>k!=='lamp').map(k=>row('o_'+k,ICON['o_'+k],OBJS[k].name+`<small class="twsub">${OBJS[k].sub}</small>`,false,game.P.inv.includes('o_'+k))).join('')
  +(roleOf(myId())==='mayor'?(()=>{const nb=!!(game.civic.npc&&game.civic.npc.thomas),nh=game.P.inv.includes('npchome');return row('npchome',ICON.house,'Thomas\'s home<small class="twsub">For island NPCs. Mayor only</small>',nb,nh)})():'')}
function renderPermits(){
 $('#twItems').innerHTML=PERMITS.map(q=>{const have=game.P.inv.includes(q.k);return`<div class="twitem"><span class="ic">${ICON[q.k]}</span><b>${q.name}${q.sh?'<small class="twsub">Digs up anything that was placed</small>':''}</b>${have?`<button class="btn ghost" data-back="${q.k}" type="button" title="Put it back">In your pockets</button>`:`<button class="btn leaf" data-take="${q.k}" type="button">Take</button>`}</div>`}).join('')}
$('#twPermits').onclick=()=>twView('twPerm');$('#twNew').onclick=()=>twView('twCons');$('#mTown').addEventListener('click',e=>{if(e.target.closest('[data-twback]'))twView('twMain');
 const bk=e.target.closest('[data-back]');if(bk){const k=bk.dataset.back,i=game.P.inv.indexOf(k);if(i>=0){if(game.P.eq===k)equip(null);game.P.inv[i]=null;game.P.newI=(game.P.newI||[]).filter(x=>x!==k);store.set('th_player',game.P);renderBag();renderEq();tapSound()}renderPermits();renderCons();return}/* tapping "In your pockets" hands it back */
 {const b=e.target.closest('[data-take]');if(b&&b.dataset.take==='dock'){if(roleOf(myId())!=='mayor'||game.civic.dock!==null||game.P.inv.includes('dock'))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]='dock';grantItem(null,j);renderCons();return}}
 const b=e.target.closest('[data-take]');if(b&&b.dataset.take==='npchome'){if(roleOf(myId())!=='mayor'||(game.civic.npc&&game.civic.npc.thomas)||game.P.inv.includes('npchome'))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]='npchome';grantItem(null,j);renderCons();return}
 if(b&&OBJ_OF(b.dataset.take)){const k=b.dataset.take;if(game.P.inv.includes(k))return;if((game.civic.objs||[]).length>=OBJ_MAX){toast('This island has all the decorations it can hold');return}const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]=k;grantItem(null,j);renderCons();return}
 if(b&&b.dataset.take==='house'){if(!houseOk()||game.P.inv.includes('house'))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}
  game.P.inv[j]='house';srv({t:'house_take'});grantItem(null,j);renderCons();return}/* one house each: the server holds you to it */
 if(b){const k=b.dataset.take,q=PERMIT[k];if(!q||game.P.inv.includes(k))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]=k;grantItem(null,j);renderPermits();return}});
/* first time you hold a permit, a one-line how-to */
function permitHint(k){const q=PERMIT[k];if(!q)return;game.P.hint=game.P.hint||{};if(game.P.hint[k])return;game.P.hint[k]=1;
  const v=game.touchMode?'Tap':'Click';toast(q.sh?`${v} anything that was placed to dig it up.`:q.tr?`${v} a spot to plant a ${q.name.toLowerCase()}. ${v} one to clear it.`:`${v} the ground to lay ${q.name.toLowerCase()}. ${v} it again to remove it.`)}
/* ---------- boot ---------- */
try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(e){}
let booted=false;const boot=async()=>{if(booted)return;booted=true;await NET.init();$('#load').remove();showTitle();loop()};
(document.fonts?document.fonts.ready:Promise.resolve()).then(boot);setTimeout(boot,2500);
}
