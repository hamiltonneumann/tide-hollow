/* The grid world (phase 2 split from main.ts, code moved verbatim): the island's editable ground cells and their meshes. */
import { PAINT } from '../core/look';
import { crownShade, palmLeaves, palmShade, shadeMesh } from '../flora/leaves';
import { floraMat } from '../flora/shader';
import { inFront } from '../core/plot';
import * as THREE from 'three';
import { gCell, G_SEA, G, shapeF, G_GRASS, G_SAND, LV_Y, gIdx, FN, GS, pondF, FW, G_PATH, G_COBBLE, G_ROCK, G_SNOW, G_MUD, dockW, groundY, DOCK_L, onDock } from './terrain';
import { GN, GO, ISLE_N } from './ground';
import { AREA, areaEdge, waterAt } from '../area/state';
import { clamp, lerp } from '../core/util';
import { sm } from '../camera/camera';
import { game } from '../core/state';
import { feltCanvas, tm, mesh } from '../render/materials';
import { feltify } from '../render/felt';
import { WU, islandG, wake } from './island';
import { OAK, PINE, treeKind, treeModel } from '../flora/trees';
import { lawnTexture } from '../flora/lawn';
import { bearsAt } from '../entities/fruit';
import { boatStand } from './boatstand';

/* ---------- the grid world (hamilton 2026-12-06: "more or less completely editable") ----------
   GN x GN cells of 1 m, cell (i,j) covers x in [i-GO, i-GO+1), z in [j-GO, j-GO+1).
   G.t = ground: 0 sea, 1 sand, 2 grass, 3 path. G.lv = level: -1 sea floor, 0 beach, 1 lawn (more later).
   Corner heights are the average of the cells around them, so slopes come for free and every slope cell is a real cell. */

export function gType(x: number,z: number){const k=gCell(x,z);return k<0?G_SEA:G.t[k]}
export function makeGrid(){if(AREA.on){areaGrid();gHeights();return}for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){const x=i-GO+.5,z=j-GO+.5,d=Math.hypot(x,z),f=shapeF(Math.atan2(z,x)),k=j*GN+i;
  const t=d<28*f?G_GRASS:d<37*f?G_SAND:G_SEA;G.t[k]=G.base[k]=t;G.lv[k]=t===G_GRASS?1:t===G_SAND?0:-1;
  /* untouched cells keep a soft edge value from the island's shape, so the coast and the lawn edge stay smooth curves instead of 1 m stairs */
  G.gs[k]=clamp(.5+(28*f-d)/1.4,0,1);(G.gs0=G.gs0||new Float32Array(GN*GN))[k]=G.gs[k];G.ss[k]=clamp(.5+(d-37*f)/1.6,0,1);G.y[k]=.25*G.gs[k]-1.1*G.ss[k]}G.ss0=G.ss.slice();G.y0=G.y.slice();G.lv0=G.lv.slice();G.wKey='';gHeights()}
/* an edited cell is hard-edged: its own type and level, no soft blend */
export function gSet(k: number,t: number,lv: number | null){G.t[k]=t;if(lv!=null)G.lv[k]=lv;G.gs[k]=t===G_GRASS?1:0;G.ss[k]=t===G_SEA?1:0;G.y[k]=LV_Y(G.lv[k])}
export const isPondK=(k: number)=>G.t[k]===G_SEA&&G.base[k]!==G_SEA;
/* soft value noise, so pond shores wander instead of following the 1 m grid */
export const vh=(i: number,j: number)=>{const n=Math.sin(i*127.1+j*311.7)*43758.5453;return n-Math.floor(n)};
export function vnoise(x: number,z: number){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return lerp(lerp(vh(i,j),vh(i+1,j),a),lerp(vh(i,j+1),vh(i+1,j+1),a),b)}
/* pond field: a soft blob around every water cell, summed, so ponds come out as rounded shapes, not 1 m squares */
/* next to a pond the real sea counts too, so water painted on the beach joins the sea with no ridge left at the old coastline */
/* an area's cells come from what was painted, and its heights from its own corners (area/state.ts) instead of the island's levels */
export function areaGrid(i0=0,j0=0,i1=GN,j1=GN){for(let j=Math.max(0,j0);j<Math.min(GN,j1);j++)for(let i=Math.max(0,i0);i<Math.min(GN,i1);i++){const k=j*GN+i,x=i-GO+.5,z=j-GO+.5,W=GN+1,c=j*W+i,y=(AREA.h[c]+AREA.h[c+1]+AREA.h[c+W]+AREA.h[c+W+1])/4;
  G.t[k]=G.base[k]=AREA.g[k];G.lv[k]=0;G.gs[k]=AREA.g[k]===G_GRASS&&y>waterAt(x,z)-.05?1:0;G.ss[k]=clamp((waterAt(x,z)+.12-y)/.4,0,1);G.y[k]=y;G.pd[k]=0}}
/* fills the half-metre heights from the corner heights for a patch of cells, and reshapes just that part of the ground mesh */
export function areaHeights(i0=0,j0=0,i1=GN,j1=GN){const W=GN+1,a0=Math.max(0,i0*GS-1),b0=Math.max(0,j0*GS-1),a1=Math.min(FN,i1*GS+1),b1=Math.min(FN,j1*GS+1);
 for(let j=b0;j<=b1;j++)for(let i=a0;i<=a1;i++){const a=Math.min(i>>1,GN-1),b=Math.min(j>>1,GN-1),u=i/GS-a,v=j/GS-b,h=AREA.h;G.hf[j*FW+i]=lerp(lerp(h[b*W+a],h[b*W+a+1],u),lerp(h[(b+1)*W+a],h[(b+1)*W+a+1],u),v);if(G.htex)G.htex.image.data[(j*FW+i)*4]=Math.round(clamp((G.hf[j*FW+i]+1.5)/2,0,1)*255)}
 const all=b1-b0>=FN;if(G.htex&&(all||GN<=192))G.htex.needsUpdate=true;/* a big area's waits for the end of the stroke (repaint) */if(!G.mesh)return;const ps=G.mesh.geometry.attributes.position,nm=G.mesh.geometry.attributes.normal,H=(i: number,j: number)=>G.hf[clamp(j,0,FN)*FW+clamp(i,0,FN)];
 for(let j=Math.max(0,b0-1);j<=Math.min(FN,b1+1);j++)for(let i=Math.max(0,a0-1);i<=Math.min(FN,a1+1);i++){const n=j*FW+i,rim=i===0||j===0||i===FN||j===FN,nx=H(i-1,j)-H(i+1,j),nz=H(i,j-1)-H(i,j+1),l=Math.hypot(nx,2/GS,nz);ps.setY(n,rim?Math.min(-2,G.hf[n]):G.hf[n]);nm.setXYZ(n,nx/l,2/GS/l,nz/l)}/* the outermost edge drops below the sea, so you never see under the ground */
 for(const at of[ps,nm]){/* only the rows that changed go to the graphics chip */const lo=Math.max(0,b0-1)*FW*3,hi=(Math.min(FN,b1+1)+1)*FW*3,r=at.updateRange,more=r.count>=0/* not sent yet */,o=more?Math.min(r.offset,lo):lo,e=more?Math.max(r.offset+r.count,hi):hi;r.offset=o;r.count=e-o;at.needsUpdate=true}tileBounds(b0-1,b1+1)}
export function gHeights(){if(AREA.on){areaHeights();return}const W=GN+1;let any=false;for(let k=0;k<GN*GN;k++){const p=isPondK(k);G.pd[k]=p?255:0;if(p)any=true}
 /* corner heights: the average of the land cells around them (a pond cell doesn't drag its banks down: the pond field below carves it) */
 for(let j=0;j<=GN;j++)for(let i=0;i<=GN;i++){let s=0,n=0,m=0;for(const[a,b]of[[i-1,j-1],[i,j-1],[i-1,j],[i,j]]){const k=gIdx(a,b);const y=k<0?-1.1:G.y[k];if(k>=0&&isPondK(k)){m++;continue}s+=y;n++}G.hv[j*W+i]=n?s/n:-1.1}
 for(let j=0;j<=FN;j++)for(let i=0;i<=FN;i++){const x=i/GS-GO,z=j/GS-GO,fx=i/GS,fz=j/GS,a=Math.min(Math.floor(fx),GN-1),b=Math.min(Math.floor(fz),GN-1),u=fx-a,v=fz-b,h=G.hv;
  let y=lerp(lerp(h[b*W+a],h[b*W+a+1],u),lerp(h[(b+1)*W+a],h[(b+1)*W+a+1],u),v);
  if(any){const f=pondF(x,z);if(f>.02){const n=(vnoise(x*.9,z*.9)-.5)*.5+(vnoise(x*2.3+9.3,z*2.3+4.1)-.5)*.22,t=clamp((f+n-.04)/.95,0,1);
   /* a shelf: the bank eases down to just under the waterline, then drops to the pond floor */y=t<.4?lerp(y,-.3,sm(t/.4)):lerp(-.3,-1.3,sm((t-.4)/.6))}}
  G.hf[j*FW+i]=y}
 if(G.htex){const d=G.htex.image.data;for(let n=0;n<FW*FW;n++)d[n*4]=Math.round(clamp((G.hf[n]+1.5)/2,0,1)*255);G.htex.needsUpdate=true}
 if(G.ptex)G.ptex.needsUpdate=true}
/* painted water (hamilton 2026-12-07): those cells sink to the sea floor and the sea shows through; reshape the ground mesh when the set of water cells changes */
export function gReshape(){if(AREA.on){areaGrid();areaHeights();return}const geo=G.mesh&&G.mesh.geometry;gHeights();if(!geo)return;const ps=geo.attributes.position;for(let n=0;n<ps.count;n++){const i=Math.round((ps.getX(n)+GO)*GS),j=Math.round((ps.getZ(n)+GO)*GS);ps.setY(n,G.hf[j*FW+i])}ps.needsUpdate=true;geo.computeVertexNormals();tileBounds()}
/* the splat: one texel per cell, r = grass, g = path. Read with soft blending in the ground shader, so edges come out round, never blocky */
export function gPaint(){if(!G.splat)G.splat=new Uint8Array(GN*GN*4);const d=G.splat;for(let k=0;k<GN*GN;k++){const t=G.t[k];d[k*4]=Math.round(G.gs[k]*255);d[k*4+1]=t===G_PATH?255:0;d[k*4+2]=isPondK(k)?0:Math.round(G.ss[k]*255);d[k*4+3]=t===G_COBBLE?255:0;if(G.splat2){const e=G.splat2;e[k*4]=t===G_ROCK?255:0;e[k*4+1]=t===G_SNOW?255:0;e[k*4+2]=t===G_MUD?255:0}}/* a path keeps the ground under it (grass or sand), so lifting it gives that back */
 if(G.tex)G.tex.needsUpdate=true;if(G.tex2)G.tex2.needsUpdate=true;if(AREA.on&&G.htex)G.htex.needsUpdate=true}
export const WXCS=Array.from({length:8},()=>new THREE.Vector3(0,0,.001));
export let WXU: any=null;
export function makeTerrain(){G.mesh=null;if(!G.splat2)G.splat2=new Uint8Array(GN*GN*4);gPaint();if(!G.htex){G.htex=new THREE.DataTexture(new Uint8Array(FW*FW*4),FW,FW,THREE.RGBAFormat);G.htex.magFilter=G.htex.minFilter=THREE.LinearFilter;WU.uH.value=G.htex;WU.uOn.value=1}gHeights();G.tex=new THREE.DataTexture(G.splat,GN,GN,THREE.RGBAFormat);G.tex.magFilter=G.tex.minFilter=THREE.LinearFilter;G.tex.needsUpdate=true;
 G.ptex=new THREE.DataTexture(G.pd as Uint8Array<ArrayBuffer>,GN,GN,THREE.LuminanceFormat);G.ptex.magFilter=G.ptex.minFilter=THREE.LinearFilter;G.ptex.needsUpdate=true;
 G.tex2=new THREE.DataTexture(G.splat2,GN,GN,THREE.RGBAFormat);G.tex2.magFilter=G.tex2.minFilter=THREE.LinearFilter;G.tex2.needsUpdate=true;
 const geo=new THREE.PlaneGeometry(GN,GN,FN,FN);geo.rotateX(-Math.PI/2);const ps=geo.attributes.position,uv=geo.attributes.uv;
 for(let n=0;n<ps.count;n++){const i=Math.round((ps.getX(n)+GO)*GS),j=Math.round((ps.getZ(n)+GO)*GS);ps.setY(n,G.hf[j*FW+i]);uv.setXY(n,i/FN,j/FN)}geo.computeVertexNormals();
 game.FELT=game.FELT||feltCanvas();const ft=new THREE.CanvasTexture(game.FELT);ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(26*GN/ISLE_N,26*GN/ISLE_N);ft.anisotropy=4;
 const m=new THREE.MeshToonMaterial({color:0xffffff,map:ft,bumpMap:ft,bumpScale:.03});const col=(c: string | number | THREE.Color | undefined)=>{const q=new THREE.Color(c);q.offsetHSL(0,-.06,-.02);return q};
 const U={uGN:{value:GN},uSplat2:{value:G.tex2},uRocky:{value:AREA.on&&AREA.doc&&AREA.doc.rocky?1:0},uPond:{value:G.ptex},uSplat:{value:G.tex},uGrassC:{value:lawnTexture()},uSand:{value:col(PAINT ? '#f3d9a4' : '#ffe1a0')},uPath:{value:col('#c9a070')},uRim:{value:col('#9a7346')},uStone:{value:col('#c4bcae')},uMortar:{value:col('#8f877a')},uWet:{value:col('#e6c27f')},uCS:{value:WXCS},uCK:{value:0}};WXU=U;m.userData={rocky:U.uRocky};if(AREA.on)m.defines={...m.defines,AREA_GROUND:''};/* islands skip the areas' extra ground kinds, so they draw as fast as ever */
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vSp;varying float vY,vUp,vCl;varying vec2 vWp;uniform vec3 uCS[8];uniform float uCK;').replace('#include <uv_vertex>','#include <uv_vertex>\nvSp=uv;vUp=normal.y;vY=position.y;vWp=(modelMatrix*vec4(position,1.)).xz;float cs=0.;for(int i=0;i<8;i++)cs=max(cs,smoothstep(uCS[i].z,uCS[i].z*.35,distance(vWp,uCS[i].xy)));vCl=1.-cs*uCK;/* cloud shadows drifting over the island: soft, so every half metre is plenty */');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSp;varying float vY,vUp,vCl;varying vec2 vWp;uniform float uRocky,uGN;uniform sampler2D uSplat2,uSplat,uPond,uGrassC;uniform vec3 uSand,uPath,uRim,uWet,uStone,uMortar;')
   .replace('#include <map_fragment>',`vec4 tx=texture2D(map,vUv);vec4 tq=texture2D(map,vUv*3.7+.31);vec4 sp=texture2D(uSplat,vSp);float wob=(tx.r-.82)*.9+(tq.g-.82)*.5;${PAINT ? 'tx=mix(vec4(.955),tx,.16);tq=mix(vec4(.84),tq,.3);' : ''}
    float gw=smoothstep(.44,.56,sp.r+wob*.35);vec3 col=mix(uSand,texture2D(uGrassC,vSp).rgb,gw);col=mix(col,uWet,smoothstep(.2,.6,sp.b)*.7);
    /* pond banks: dry sand where the ground starts to dip, wet sand at the waterline. Follows the carved height, so the shore wanders */
    float pn=smoothstep(.0,.2,texture2D(uPond,vSp).r);col=mix(col,uSand,pn*smoothstep(.22,.1,vY+wob*.1));col=mix(col,uWet,pn*smoothstep(-.1,-.4,vY));
    float pv=sp.g+wob*.3,pw=smoothstep(.44,.54,pv),rim=clamp(smoothstep(.3,.44,pv)-pw,0.,1.);col=mix(col,uRim,rim*.85);
    col=mix(col,uPath*(.92+tq.r*.12),pw);
    /* cobblestones: rounded stones in offset rows, grey mortar between */
    vec2 wp=vSp*uGN;vec2 q=wp*vec2(2.1,2.6);float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 cell=floor(q),f=fract(q)-.5;float hs=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
    float sd=length(max(abs(f)-vec2(.28,.24),0.))-.13;float stone=1.-smoothstep(-.02,.03,sd);vec3 sc=mix(uMortar,uStone*(.86+hs*.22),stone);
    float cv=sp.a+wob*.3,cw=smoothstep(.44,.54,cv),crim=clamp(smoothstep(.3,.44,cv)-cw,0.,1.);col=mix(col,uMortar,crim*.7);col=mix(col,sc,cw);
#ifdef AREA_GROUND
    /* areas: painted snow, dark earth and rock, and bare rock in soft layers wherever a hill is too steep for grass */
    vec4 s2=texture2D(uSplat2,vSp);float mw=smoothstep(.44,.56,s2.b+wob*.3);col=mix(col,vec3(.42,.28,.2)*(.9+tq.g*.18),mw);
    float steep=uRocky*smoothstep(.8,.68,vUp+wob*.12),rk=max(steep,smoothstep(.44,.56,s2.r+wob*.3));
    float lay=sin(vY*4.2+wob*5.+sin(vWp.x*.5)*.8+sin(vWp.y*.45)*.8);vec3 rc=mix(vec3(.5,.45,.47),vec3(.68,.62,.6),smoothstep(-.35,.35,lay));${PAINT ? `/* painted: broad folds down the face, lighter toward the top, and only a hint of layers */float fo=vWp.x*.62+vWp.y*.5,stk=sin(fo+sin(fo*.37)*1.8+vY*.12)*.6+sin(fo*2.3+1.+sin(vY*.4+fo*.4)*.9)*.4;rc=mix(vec3(.6,.54,.49),vec3(.72,.66,.59),smoothstep(-.8,.8,stk+lay*.16));rc*=mix(.84,1.06,smoothstep(0.,9.,vY));` : ''}rc=mix(rc,vec3(.76,.71,.68),smoothstep(.82,.95,vUp)*.5);col=mix(col,rc,rk);
    float sn=smoothstep(.44,.56,s2.g+wob*.35)*(1.-uRocky*smoothstep(.74,.6,vUp));col=mix(col,vec3(.95,.975,1.),sn);
#endif

    col*=vCl;
    diffuseColor.rgb*=col*mix(tx.rgb*1.04,vec3(.9+tx.r*.12),cw);`)
   /* the felt's bumps from the texture already read above, instead of reading it three more times */
   .replace('#include <normal_fragment_maps>','normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(tx.r),dFdy(tx.r))*bumpScale,faceDirection);')};
 const t=new THREE.Mesh(geo,m);t.receiveShadow=true;t.userData.noFelt=true;G.mesh=t;tiles(t);return t}
/* The ground is drawn in 16 m squares, so the ones out of view are skipped (it used to be one piece, drawn whole every frame). They share the
   whole ground's points, which stay in G.mesh for reshaping; G.mesh itself draws nothing. Drawn after everything solid, so what grass and buildings cover isn't painted twice. */
const TILE=32;let tileM: THREE.Mesh[]=[];
function tiles(t: THREE.Mesh){const geo=t.geometry,all=geo.index!.array,T=FN/TILE;tileM=[];
 for(let b=0;b<T;b++)for(let a=0;a<T;a++){const idx=new (FW*FW>65535?Uint32Array:Uint16Array)(TILE*TILE*6);for(let j=0;j<TILE;j++){const at=((b*TILE+j)*FN+a*TILE)*6;idx.set((all as Uint16Array).subarray(at,at+TILE*6),j*TILE*6)}
  const g=new THREE.BufferGeometry();for(const n of Object.keys(geo.attributes))g.setAttribute(n,geo.attributes[n]);g.setIndex(new THREE.BufferAttribute(idx,1));g.boundingSphere=new THREE.Sphere();
  const m=new THREE.Mesh(g,t.material);m.receiveShadow=true;m.userData.noFelt=true;m.renderOrder=1;m.matrixAutoUpdate=false;t.add(m);tileM.push(m)}
 geo.setDrawRange(0,0);tileBounds()}
/** The highest the ground gets in each quarter of a tile, for area/cover.ts. */
export function tileTops(): { m: THREE.Mesh; q: { x: number; z: number; r: number; top: number; box: THREE.Box3 }[] }[] {
 const T=FN/TILE,h=TILE/2,w=h/GS;return tileM.map((m,k)=>{const q=[];for(let b=0;b<2;b++)for(let a=0;a<2;a++){const i0=k%T*TILE+a*h,j0=Math.floor(k/T)*TILE+b*h;let top=-99,low=99;for(let j=j0;j<=j0+h;j++)for(let i=i0;i<=i0+h;i++){top=Math.max(top,G.hf[j*FW+i]);low=Math.min(low,G.hf[j*FW+i])}const x=(i0+h/2)/GS-GO,z=(j0+h/2)/GS-GO;q.push({x,z,r:w*.7072,top,box:new THREE.Box3(new THREE.Vector3(x-w/2,low,z-w/2),new THREE.Vector3(x+w/2,top,z+w/2)).expandByScalar(.1)})}return{m,q}})}
function tileBounds(j0=0,j1=FN){const T=FN/TILE;tileM.forEach((m,k)=>{const a=k%T,b=Math.floor(k/T);if((b+1)*TILE<j0||b*TILE>j1)return;let lo=99,hi=-99;for(let j=b*TILE;j<=(b+1)*TILE;j++)for(let i=a*TILE;i<=(a+1)*TILE;i++){const y=G.hf[j*FW+i];if(y<lo)lo=y;if(y>hi)hi=y}lo=Math.min(lo,-2);const w=TILE/GS/2,s=m.geometry.boundingSphere!;s.center.set((a*2+1)*w-GO,(lo+hi)/2,(b*2+1)*w-GO);s.radius=Math.hypot(w,w,(hi-lo)/2)})}
/* where you arrive: the dock, or the town hall when there's no dock, else the beach you woke up on */
export function spawnPt(){if(AREA.on&&AREA.doc){const s=AREA.doc.start;return{x:s.x,z:s.z,y:groundY(s.x,s.z),yaw:s.r}}if(game.dock){const p=dockW(2,0);return{x:p.x,z:p.z,y:.42,yaw:Math.atan2(-game.dock.c,game.dock.s)}}if(game.civic&&game.civic.th){const{x,z}=inFront(game.civic.th,3.6);return{x,z,y:groundY(x,z),yaw:game.civic.th.rot||0}}return{x:wake.x,z:wake.y,y:groundY(wake.x,wake.y),yaw:Math.atan2(-wake.x,-wake.y)}}
export function toSpawn(){const s=spawnPt();game.me!.pos.set(s.x,s.y,s.z);game.me!.yaw=s.yaw;game.me!.by=undefined}
/* does a W x D box centred at x,z (half sizes) touch the dock or its ramp? */
export function nearDock(x: number,z: number,hw: number,hd: number,d0=game.dock){if(!d0)return false;const c=Math.cos(d0.rot||0),s=Math.sin(d0.rot||0);for(let u=-1.6;u<=DOCK_L;u+=.5)for(const v of[-1.55,0,1.55]){const px=d0.x+u*c+v*s,pz=d0.z-u*s+v*c;if(Math.abs(px-x)<hw&&Math.abs(pz-z)<hd)return true}return false}
export function dockMesh(ghost: boolean){const dk=new THREE.Group(),M=(c: string | number | THREE.Color)=>{const m=tm(c);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};
 const deck=mesh(new THREE.BoxGeometry(DOCK_L,.22,3),M('#c98d5a'));deck.position.set(DOCK_L/2,.3,0);dk.add(deck);
 for(let x=1;x<DOCK_L;x+=1.1){const pl=mesh(new THREE.BoxGeometry(.06,.24,3.02),M('#a8703f'),false);pl.position.set(x,.31,0);dk.add(pl)}
 for(let x=3;x<=DOCK_L;x+=3.2)for(const s of[-1,1]){const po=mesh(new THREE.CylinderGeometry(.16,.16,1.6,8),M('#8b5a3c'));po.position.set(x,-.1,s*1.55);dk.add(po)}
 {const rp=mesh(new THREE.BoxGeometry(1.42,.12,2.5),M('#c98d5a'));rp.position.set(-.7,.2,0);rp.rotation.z=Math.atan2(.42,1.3);dk.add(rp)}/* a short ramp up from the beach */
 return dk}
export function buildDock(raw?: boolean | undefined){if(game.dockG){islandG.remove(game.dockG);game.dockG=null}game.mapV++;if(!game.dock){boatStand();return}game.dockG=dockMesh(false);game.dockG.position.set(game.dock.x,0,game.dock.z);game.dockG.rotation.y=game.dock.rot;boatStand();islandG.add(game.dockG);if(!raw)feltify(game.dockG)}
export const walkable=(x: number,z: number)=>AREA.on?Math.max(Math.abs(x),Math.abs(z))<areaEdge():Math.hypot(x,z)<36*shapeF(Math.atan2(z,x))||onDock(x,z);
export function polar(r: number,a: number){return[Math.cos(a)*r*shapeF(a),Math.sin(a)*r*shapeF(a)]}
/* merge a group's meshes into one mesh with vertex colours (efficiency pass): same look, far fewer draw calls */
export const TREE_M=new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true}),LEAF_M=new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true,flatShading:true} as THREE.MeshToonMaterialParameters);
export function mergeInto(root: any,keep: null,mat: THREE.Material | THREE.Material[]){root.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),M=new THREE.Matrix4(),pos: number[]=[],nor: number[]=[],uv: number[]=[],col: number[]=[],kill: any[]=[];
 root.traverse((o: any)=>{if(!o.isMesh||o===keep)return;let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();M.multiplyMatrices(inv,o.matrixWorld);g.applyMatrix4(M);
  const c=o.material.color,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));u?uv.push(u.getX(i),u.getY(i)):uv.push(0,0);col.push(c.r,c.g,c.b)}g.dispose();kill.push(o)});
 for(const o of kill)o.parent.remove(o);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 const m=mesh(g,mat);root.add(m);return m}
export function slimTree(t: any){const L=t.leaves;/* leaves stay their own group so they can still shake */
 t.g.remove(L);mergeInto(t.g,null,TREE_M);t.g.add(L);mergeInto(L,null,LEAF_M);return t}
/* oaks, beeches, pines and birches (flora/trees.ts). It draws from r exactly as often as the old round tree did, so every island keeps its layout */
export function tree(x: number,z: number,r: () => number,kind=treeKindAt(x,z)){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);const s=.85+r()*.4;g.rotation.y=r()*6.28;const q=[];for(let i=0;i<9;i++)q.push(r());
 g.scale.set(s,s*(.92+q[0]*.2),s);const md=treeModel(kind),leaves=new THREE.Group(),trunkM=mesh(md.near.trunk,md.trunkMat),leafM=mesh(md.near.leaves,md.leafMats[Math.floor(q[1]*md.leafMats.length)]);if(PAINT)leafM.receiveShadow=leafM.castShadow=false;
 g.add(trunkM,leaves);leaves.add(leafM);if(PAINT)leaves.add(shadeMesh(crownShade(md.near.leaves,kind===PINE?.74:.84)));
 islandG.add(g);return{x,z,r:.55*s,g,leaves,shake:0,rest:0,leafy:true,crown:md.crownR*s,fruitAt:md.fruit,lod:md,near:true,trunkM,leafM}}
/* fruit never grows on a pine: a pine that would bear some is an oak instead */
export function treeKindAt(x: number,z: number){const k=treeKind(x,z);return k===PINE&&bearsAt(x,z)?OAK:k}
let PALM_M: any=null;
export function palm(x: number,z: number,r: () => number){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);g.rotation.y=r()*6.28;const lean=.12+r()*.1;
 let px=0,py=0;for(let i=0;i<6;i++){const seg=mesh(new THREE.CylinderGeometry(.16,.2,.6,8),tm(i%2?'#c89058':'#b07a48'));seg.position.set(px,py+.3,0);seg.rotation.z=-lean*i*.5;g.add(seg);px+=Math.sin(lean*i*.5)*.6;py+=.57}
 const leaves=new THREE.Group();leaves.position.set(px,py,0);g.add(leaves);
 if(PAINT){const seg=mergeInto(g,null,TREE_M);seg.receiveShadow=true;const pl=mesh(palmLeaves(),PALM_M=PALM_M||floraMat({wind:.05,windH:2,leaf:1},0xffffff,1.15));pl.receiveShadow=pl.castShadow=false;leaves.add(pl,shadeMesh(palmShade()));islandG.add(g);return{x,z,r:.4,g,leaves,shake:0,rest:0,palm:true}}
 for(let i=0;i<7;i++){const piv=new THREE.Group();piv.rotation.set(0,i/7*6.28,-.45);const l=mesh(new THREE.BoxGeometry(2,.06,.5),tm(i%2?'#3fbf5a':'#5cd66a'));l.position.x=1;piv.add(l);leaves.add(piv)}
 islandG.add(g);return slimTree({x,z,r:.4,g,leaves,shake:0,rest:0,palm:true})}
