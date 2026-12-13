/* The grid world (phase 2 split from main.ts, code moved verbatim): the island's editable ground cells and their meshes. */
import * as THREE from 'three';
import { gCell, G_SEA, G, shapeF, G_GRASS, G_SAND, LV_Y, gIdx, FN, GS, pondF, FW, G_PATH, G_COBBLE, dockW, groundY, DOCK_L, onDock } from './terrain';
import { GN, GO } from './ground';
import { clamp, lerp, pick } from '../core/util';
import { sm } from '../camera/camera';
import { game } from '../core/state';
import { feltCanvas, tm, mesh } from '../render/materials';
import { feltify } from '../render/felt';
import { WU, islandG } from './island';
import { makeBlades } from '../render/blades';

/* ---------- the grid world (hamilton 2026-12-06: "more or less completely editable") ----------
   GN x GN cells of 1 m, cell (i,j) covers x in [i-GO, i-GO+1), z in [j-GO, j-GO+1).
   G.t = ground: 0 sea, 1 sand, 2 grass, 3 path. G.lv = level: -1 sea floor, 0 beach, 1 lawn (more later).
   Corner heights are the average of the cells around them, so slopes come for free and every slope cell is a real cell. */

export function gType(x: number,z: number){const k=gCell(x,z);return k<0?G_SEA:G.t[k]}
export function makeGrid(){for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){const x=i-GO+.5,z=j-GO+.5,d=Math.hypot(x,z),f=shapeF(Math.atan2(z,x)),k=j*GN+i;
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
export function gHeights(){const W=GN+1;let any=false;for(let k=0;k<GN*GN;k++){const p=isPondK(k);G.pd[k]=p?255:0;if(p)any=true}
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
export function gReshape(){const geo=G.mesh&&G.mesh.geometry;gHeights();if(!geo)return;const ps=geo.attributes.position;for(let n=0;n<ps.count;n++){const i=Math.round((ps.getX(n)+GO)*GS),j=Math.round((ps.getZ(n)+GO)*GS);ps.setY(n,G.hf[j*FW+i])}ps.needsUpdate=true;geo.computeVertexNormals()}
/* the splat: one texel per cell, r = grass, g = path. Read with soft blending in the ground shader, so edges come out round, never blocky */
export function gPaint(){if(!G.splat)G.splat=new Uint8Array(GN*GN*4);const d=G.splat;for(let k=0;k<GN*GN;k++){const t=G.t[k];d[k*4]=Math.round(G.gs[k]*255);d[k*4+1]=t===G_PATH?255:0;d[k*4+2]=isPondK(k)?0:Math.round(G.ss[k]*255);d[k*4+3]=t===G_COBBLE?255:0}/* a path keeps the ground under it (grass or sand), so lifting it gives that back */
 if(G.tex)G.tex.needsUpdate=true}
export const WXCS=Array.from({length:8},()=>new THREE.Vector3(0,0,.001));
export let WXU: any=null;
export function makeTerrain(){gPaint();if(!G.htex){G.htex=new THREE.DataTexture(new Uint8Array(FW*FW*4),FW,FW,THREE.RGBAFormat);G.htex.magFilter=G.htex.minFilter=THREE.LinearFilter;WU.uH.value=G.htex;WU.uOn.value=1}gHeights();G.tex=new THREE.DataTexture(G.splat,GN,GN,THREE.RGBAFormat);G.tex.magFilter=G.tex.minFilter=THREE.LinearFilter;G.tex.needsUpdate=true;
 G.ptex=new THREE.DataTexture(G.pd as Uint8Array<ArrayBuffer>,GN,GN,THREE.LuminanceFormat);G.ptex.magFilter=G.ptex.minFilter=THREE.LinearFilter;G.ptex.needsUpdate=true;
 const geo=new THREE.PlaneGeometry(GN,GN,FN,FN);geo.rotateX(-Math.PI/2);const ps=geo.attributes.position,uv=geo.attributes.uv;
 for(let n=0;n<ps.count;n++){const i=Math.round((ps.getX(n)+GO)*GS),j=Math.round((ps.getZ(n)+GO)*GS);ps.setY(n,G.hf[j*FW+i]);uv.setXY(n,i/FN,j/FN)}geo.computeVertexNormals();
 game.FELT=game.FELT||feltCanvas();const ft=new THREE.CanvasTexture(game.FELT);ft.wrapS=ft.wrapT=THREE.RepeatWrapping;ft.repeat.set(26,26);ft.anisotropy=8;
 const m=new THREE.MeshToonMaterial({color:0xffffff,map:ft,bumpMap:ft,bumpScale:.03});const col=(c: string | number | THREE.Color | undefined)=>{const q=new THREE.Color(c);q.offsetHSL(0,-.06,-.02);return q};
 const U={uPond:{value:G.ptex},uSplat:{value:G.tex},uGrass:{value:col('#6fd35b')},uSand:{value:col('#ffe1a0')},uPath:{value:col('#c9a070')},uRim:{value:col('#9a7346')},uStone:{value:col('#c4bcae')},uMortar:{value:col('#8f877a')},uWet:{value:col('#e6c27f')},uCS:{value:WXCS},uCK:{value:0},uT:WU.uT,uGPatch:{value:col('#62bd5c')},uGCool:{value:col('#68d27e')},uGLeaf:{value:col('#c2e866')},uGTip:{value:col('#e4f69c')},uGInk:{value:col('#4a876c')}};WXU=U;
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vSp;varying float vY;varying vec2 vWp;').replace('#include <uv_vertex>','#include <uv_vertex>\nvSp=uv;vY=position.y;vWp=(modelMatrix*vec4(position,1.)).xz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSp;varying float vY;varying vec2 vWp;uniform vec3 uCS[8];uniform float uCK;uniform sampler2D uSplat,uPond;uniform vec3 uGrass,uSand,uPath,uRim,uWet,uStone,uMortar;uniform float uT;uniform vec3 uGPatch,uGCool,uGLeaf,uGTip,uGInk;\nfloat gH1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nvec2 gH2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}\nfloat gVn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gH1(i),gH1(i+vec2(1.,0.)),f.x),mix(gH1(i+vec2(0.,1.)),gH1(i+1.),f.x),f.y);}\nfloat gWind(vec2 o){return sin(uT*1.6+o.x*.45+o.y*.25)*.06+(gVn(o*.09-vec2(uT*.35,uT*.12))-.5)*.5;}\n/* painted grass: leaf-shaped strokes on a jittered grid in world space, all leaning one way, each with an ink line down one side. Front-most (nearest the camera) wins */\nvec4 gBlades(vec2 p,float cs,float sd,float aa,float wd){vec2 ci=floor(p/cs);vec4 best=vec4(0.);float bz=-1e9;\n for(int j=0;j<=3;j++)for(int i=-1;i<=0;i++){vec2 c=ci+vec2(float(i),float(j));vec2 r=gH2(c+sd);vec2 o=(c+r)*cs;\n  if(gH1(c+sd+3.1)<.42)continue;\n  float a=.42+(gH1(c+sd+7.3)-.5)*.45+wd*(.6+.8*r.x);vec2 d=vec2(sin(a),-cos(a)),n=vec2(-d.y,d.x);\n  float L=cs*(1.7+.7*r.y),W=L*(.12+.04*gH1(c+sd+1.7));vec2 q=p-o;float u=dot(q,d)/L,v=dot(q,n)-L*.18*u*u;\n  if(u<-.02||u>1.2)continue;float hw=W*pow(max(sin(3.1416*pow(clamp(u,0.,1.),.75)),0.),.85);\n  float fill=smoothstep(hw+aa,hw-aa,abs(v))*step(0.,u)*step(u,1.);float lw=W*.32*(1.-.5*u);float ink=smoothstep(lw+aa,lw-aa,abs(v+hw))*step(.04,u)*step(u,1.16);\n  if((fill>.01||ink>.01)&&o.y>bz){bz=o.y;best=vec4(fill,ink,u,gH1(c+sd+9.9));}}\n return best;}\n')
   .replace('#include <map_fragment>',`vec4 tx=texture2D(map,vUv);vec4 tq=texture2D(map,vUv*3.7+.31);vec4 sp=texture2D(uSplat,vSp);float wob=(tx.r-.82)*.9+(tq.g-.82)*.5;
    float gw=smoothstep(.44,.56,sp.r+wob*.35);
    vec2 gp=vWp;float gpx=length(fwidth(gp));vec2 gr=mat2(.8,-.6,.6,.8)*gp;float pt=gVn(gr*vec2(.22,.6))+.5*gVn(gr*vec2(.7,1.9)+5.);
    vec3 gc=mix(uGrass,uGPatch,smoothstep(.72,.8,pt));gc=mix(gc,uGCool,smoothstep(.95,1.03,gVn(gr*vec2(.3,.9)+11.)+.35*gVn(gr*2.3)));
    vec4 gb=vec4(0.);if(gw>.01&&gpx<.2)gb=gBlades(gp,.39,0.,gpx*.6,gWind(gp));/* one pass, only the cells a leaning blade can reach from, and only on grass up close: cheap enough for phones without a strong GPU */
    vec3 leaf=mix(uGLeaf,mix(uGrass,uGLeaf,.55),step(.62,gb.w));leaf=mix(leaf,uGTip,smoothstep(.35,1.,gb.z)*.6*step(gb.w,.85));float far=smoothstep(.07,.16,gpx);
    gc=mix(gc,mix(leaf,gc,far*.6),gb.x*(1.-far*.4));gc=mix(gc,uGInk,gb.y*(1.-far)*.85);
    vec3 col=mix(uSand,gc,gw);col=mix(col,uWet,smoothstep(.2,.6,sp.b)*.7);
    /* pond banks: dry sand where the ground starts to dip, wet sand at the waterline. Follows the carved height, so the shore wanders */
    float pn=smoothstep(.0,.2,texture2D(uPond,vSp).r);col=mix(col,uSand,pn*smoothstep(.22,.1,vY+wob*.1));col=mix(col,uWet,pn*smoothstep(-.1,-.4,vY));
    float pv=sp.g+wob*.3,pw=smoothstep(.44,.54,pv),rim=clamp(smoothstep(.3,.44,pv)-pw,0.,1.);col=mix(col,uRim,rim*.85);
    col=mix(col,uPath*(.92+tq.r*.12),pw);
    /* cobblestones: rounded stones in offset rows, grey mortar between */
    vec2 wp=vSp*96.;vec2 q=wp*vec2(2.1,2.6);float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 cell=floor(q),f=fract(q)-.5;float hs=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
    float sd=length(max(abs(f)-vec2(.28,.24),0.))-.13;float stone=1.-smoothstep(-.02,.03,sd);vec3 sc=mix(uMortar,uStone*(.86+hs*.22),stone);
    float cv=sp.a+wob*.3,cw=smoothstep(.44,.54,cv),crim=clamp(smoothstep(.3,.44,cv)-cw,0.,1.);col=mix(col,uMortar,crim*.7);col=mix(col,sc,cw);
    float cs=0.;for(int i=0;i<8;i++){cs=max(cs,smoothstep(uCS[i].z,uCS[i].z*.35,distance(vWp,uCS[i].xy)));}col*=1.-cs*uCK;/* cloud shadows drifting over the island */
    diffuseColor.rgb*=col*mix(tx.rgb*1.04,vec3(.9+tx.r*.12),max(cw,gw*(1.-pw)*.7));`)};
 const t=new THREE.Mesh(geo,m);t.receiveShadow=true;t.userData.noFelt=true;G.mesh=t;
 t.add(makeBlades(U.uSplat,Math.floor((game.S?game.S.a:1)*1e6)));/* swaying grass tufts on top of the painted strokes */
 return t}
/* where you arrive: the dock, or the town hall when there's no dock, else the middle of the island */
export function spawnPt(){if(game.dock){const p=dockW(2,0);return{x:p.x,z:p.z,y:.42,yaw:Math.atan2(-game.dock.c,game.dock.s)}}if(game.civic&&game.civic.th){const x=game.civic.th.x,z=game.civic.th.z+3.6;return{x,z,y:groundY(x,z),yaw:0}}return{x:0,z:0,y:groundY(0,0),yaw:0}}
export function toSpawn(){const s=spawnPt();game.me!.pos.set(s.x,s.y,s.z);game.me!.yaw=s.yaw;game.me!.by=undefined}
/* does a W x D box centred at x,z (half sizes) touch the dock or its ramp? */
export function nearDock(x: number,z: number,hw: number,hd: number,d0=game.dock){if(!d0)return false;const c=Math.cos(d0.rot||0),s=Math.sin(d0.rot||0);for(let u=-1.6;u<=DOCK_L;u+=.5)for(const v of[-1.55,0,1.55]){const px=d0.x+u*c+v*s,pz=d0.z-u*s+v*c;if(Math.abs(px-x)<hw&&Math.abs(pz-z)<hd)return true}return false}
export function dockMesh(ghost: boolean){const dk=new THREE.Group(),M=(c: string | number | THREE.Color)=>{const m=tm(c);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};
 const deck=mesh(new THREE.BoxGeometry(DOCK_L,.22,3),M('#c98d5a'));deck.position.set(DOCK_L/2,.3,0);dk.add(deck);
 for(let x=1;x<DOCK_L;x+=1.1){const pl=mesh(new THREE.BoxGeometry(.06,.24,3.02),M('#a8703f'),false);pl.position.set(x,.31,0);dk.add(pl)}
 for(let x=3;x<=DOCK_L;x+=3.2)for(const s of[-1,1]){const po=mesh(new THREE.CylinderGeometry(.16,.16,1.6,8),M('#8b5a3c'));po.position.set(x,-.1,s*1.55);dk.add(po)}
 {const rp=mesh(new THREE.BoxGeometry(1.42,.12,2.5),M('#c98d5a'));rp.position.set(-.7,.2,0);rp.rotation.z=Math.atan2(.42,1.3);dk.add(rp)}/* a short ramp up from the beach */
 return dk}
export function buildDock(raw?: boolean | undefined){if(game.dockG){islandG.remove(game.dockG);game.dockG=null}game.mapV++;if(!game.dock)return;game.dockG=dockMesh(false);game.dockG.position.set(game.dock.x,0,game.dock.z);game.dockG.rotation.y=game.dock.rot;islandG.add(game.dockG);if(!raw)feltify(game.dockG)}
export const walkable=(x: number,z: number)=>Math.hypot(x,z)<36*shapeF(Math.atan2(z,x))||onDock(x,z);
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
export function tree(x: number,z: number,r: () => number){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);const s=.85+r()*.4;g.scale.setScalar(s);g.rotation.y=r()*6.28;
 const tr=mesh(new THREE.CylinderGeometry(.18,.26,1.5,8),tm('#9a6236'));tr.position.y=.75;g.add(tr);
 const greens=['#45c25a','#5cd66a','#3fb37a'];const leaves=new THREE.Group();g.add(leaves);
 for(let i=0;i<3;i++){const b=mesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshToonMaterial({color:pick(r,greens),flatShading:true} as THREE.MeshToonMaterialParameters));b.position.set((i-1)*.45,1.9+(i%2)*.45,(r()-.5)*.4);b.scale.setScalar(.85+r()*.3);leaves.add(b)}
 islandG.add(g);return slimTree({x,z,r:.55*s,g,leaves,shake:0,rest:0,leafy:true})}
export function palm(x: number,z: number,r: () => number){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);g.rotation.y=r()*6.28;const lean=.12+r()*.1;
 let px=0,py=0;for(let i=0;i<6;i++){const seg=mesh(new THREE.CylinderGeometry(.16,.2,.6,8),tm(i%2?'#c89058':'#b07a48'));seg.position.set(px,py+.3,0);seg.rotation.z=-lean*i*.5;g.add(seg);px+=Math.sin(lean*i*.5)*.6;py+=.57}
 const leaves=new THREE.Group();leaves.position.set(px,py,0);g.add(leaves);
 for(let i=0;i<7;i++){const piv=new THREE.Group();piv.rotation.set(0,i/7*6.28,-.45);const l=mesh(new THREE.BoxGeometry(2,.06,.5),tm(i%2?'#3fbf5a':'#5cd66a'));l.position.x=1;piv.add(l);leaves.add(piv)}
 islandG.add(g);return slimTree({x,z,r:.4,g,leaves,shake:0,rest:0,palm:true})}
