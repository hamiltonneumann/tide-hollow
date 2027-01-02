// The island's shape and the height of the ground anywhere on it: the ground grid (G), the dock,
// bridges, ponds, and where the sea starts. Players, the camera and building all ask these questions.
// Moved out of main.ts unchanged (migration phase 2); strict types come in a later pass.
import { clamp, lerp } from '../core/util';
import { game } from '../core/state';
import { GN, GO, setCells } from './ground';
import { AREA, areaArrays, areaEdge, waterAt, deckY, NO_WATER, SEA_Y } from '../area/state';
import { shipY } from './moor';

export const ROOM={x:1000,y:-40,z:0,W:10,D:10};
export const shapeF=(a: number)=>1+.08*Math.sin(3*a+game.S.a)+.05*Math.sin(5*a+game.S.b)+.03*Math.sin(2*a+game.S.c);
export const DOCK_L=16;
export const dockUV=(x: number,z: number)=>{if(!game.dock)return null;const dx=x-game.dock.x,dz=z-game.dock.z;return{u:dx*game.dock.c-dz*game.dock.s,v:dx*game.dock.s+dz*game.dock.c}};
export const onDock=(x: number,z: number)=>{const d=dockUV(x,z);return!!d&&d.u>-.1&&d.u<DOCK_L+.1&&Math.abs(d.v)<1.55};
export const onRamp=(x: number,z: number)=>{const d=dockUV(x,z);return!!d&&d.u>-1.4&&d.u<=-.1&&Math.abs(d.v)<1.25};
export const G_SEA=0,G_SAND=1,G_GRASS=2,G_PATH=3,G_COBBLE=4,/* areas only: */G_ROCK=5,G_SNOW=6,G_MUD=7,LV_Y=(lv: number)=>lv>=1?.25*lv:lv<0?-1.1:0;
/** The island's ground grid: one cell per metre (type, level, base type, grass, sand, height...) plus the meshes' heightfield. */
export interface Grid { t: Uint8Array; lv: Int8Array; base: Uint8Array; gs: Float32Array; ss: Float32Array; y: Float32Array; hv: Float32Array; splat: any; tex: any; hf: Float32Array; pd: Uint8Array; [k: string]: any }
export const G={t:new Uint8Array(GN*GN),lv:new Int8Array(GN*GN),base:new Uint8Array(GN*GN),gs:new Float32Array(GN*GN),ss:new Float32Array(GN*GN),y:new Float32Array(GN*GN),hv:new Float32Array((GN+1)*(GN+1)),splat:null,tex:null} as Grid;
export const gIdx=(i: number,j: number)=>i<0||j<0||i>=GN||j>=GN?-1:j*GN+i,gCell=(x: number,z: number)=>gIdx(Math.floor(x)+GO,Math.floor(z)+GO);
/** Height steps per metre, steps along a side, and points along a side. The last two follow the grid's size. */
export const GS=2;export let FN=GN*GS,FW=FN+1;
G.hf=new Float32Array(FW*FW);
G.pd=new Uint8Array(GN*GN);
/** Makes room for a place n cells across. Called before each place is built; does nothing when the size is already right. */
export function setGrid(n: number){if(n===GN)return;setCells(n);FN=n*GS;FW=FN+1;const c=n*n;
 Object.assign(G,{t:new Uint8Array(c),lv:new Int8Array(c),base:new Uint8Array(c),gs:new Float32Array(c),ss:new Float32Array(c),y:new Float32Array(c),hv:new Float32Array((n+1)*(n+1)),hf:new Float32Array(FW*FW),pd:new Uint8Array(c),splat:null,splat2:null,gs0:null,ss0:null,y0:null,lv0:null,mesh:null});
 for(const k of['tex','tex2','ptex','htex'])if(G[k]){G[k].dispose();G[k]=null}areaArrays(n)}
export function pondF(x: number,z: number){const ci=Math.floor(x+GO),cj=Math.floor(z+GO);let F=0,near=false;for(let b=cj-2;b<=cj+2;b++)for(let a=ci-2;a<=ci+2;a++){const k=gIdx(a,b);const sea=k<0||G.t[k]===G_SEA;if(!sea)continue;if(k>=0&&G.pd[k])near=true;const dx=x-(a-GO+.5),dz=z-(b-GO+.5);F+=Math.exp(-(dx*dx+dz*dz)/.62)}return near?F:0}
export const isPond=(x: number,z: number)=>landY(x,z)<-.55&&pondF(x,z)>.02;
export function landY(x: number,z: number){const fx=clamp((x+GO)*GS,0,FN-.001),fz=clamp((z+GO)*GS,0,FN-.001),i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,h=G.hf;
 return lerp(lerp(h[j*FW+i],h[j*FW+i+1],u),lerp(h[(j+1)*FW+i],h[(j+1)*FW+i+1],u),v)}
export function groundY(x: number,z: number){if(x>ROOM.x-100)return ROOM.y;if(AREA.on){const l=landY(x,z),b=bridgeY(x,z),d=deckY(x,z),s=shipY(x,z);return Math.max(l,b??l,d??l,s??l)}{const sy=shipY(x,z);if(onDock(x,z))return Math.max(.42,sy??-9);if(sy!=null)return sy}{const by=bridgeY(x,z);if(by!=null)return Math.max(by,landY(x,z))}if(onRamp(x,z)){const u=(dockUV(x,z)!.u+1.4)/1.3;return lerp(landY(x,z),.42,clamp(u,0,1))}return landY(x,z)}
export const near=(x: number,z: number,list: any[],d: number)=>list.some((o: any)=>Math.hypot(o.x-x,o.z-z)<d+(o.r||0));
export const SWIM_AT=37.3,SWIM_MAX=42.5;
export const isSwim=(x: number,z: number)=>AREA.on?waterAt(x,z)-groundY(x,z)>.55:x<ROOM.x-100&&!onDock(x,z)&&shipY(x,z)==null&&bridgeY(x,z)==null&&(Math.hypot(x,z)>SWIM_AT*shapeF(Math.atan2(z,x))||isPond(x,z));
/** The water's surface at a spot, on your island or in an area; NO_WATER where there's none. On an island the sea is everywhere the ground is lower. */
export const waterY=(x: number,z: number)=>AREA.on?waterAt(x,z):x>ROOM.x-100?NO_WATER:SEA_Y;
/** How far a boat can go: well out to sea, and in an area without one, only to its edge. */
export const OCEAN=70,boatEdge=()=>AREA.on?AREA.doc?.sea?areaEdge()+OCEAN:areaEdge():SWIM_MAX+OCEAN;
export const inOcean=(x: number,z: number)=>AREA.on?Math.max(Math.abs(x),Math.abs(z))<boatEdge():Math.hypot(x,z)<boatEdge();
/** Metres from a spot in the water to the nearest land, up to `most`. Docks and bridges aren't land. */
export function offshore(x: number,z: number,most=62){const y=waterY(x,z);for(let r=2;r<most;r+=2){const n=Math.min(48,8+r*2);for(let i=0;i<n;i++){const a=i/n*Math.PI*2;if(landY(x+Math.cos(a)*r,z+Math.sin(a)*r)>y-.1)return r}}return most}
/** Standing on a dock over the water: the island's own, a fishing dock, or a pier in an area. */
export const onPier=(x: number,z: number)=>AREA.on?deckY(x,z)!=null&&waterAt(x,z)-landY(x,z)>.3:onDock(x,z)||game.bridges.some((b: any)=>b.pier&&Math.abs((x-b.x)*b.c-(z-b.z)*b.s)<=b.L/2+.05&&Math.abs((x-b.x)*b.s+(z-b.z)*b.c)<b.W/2);
export function bridgeDeck(b: any,u: number){const t=clamp((u+b.L/2)/b.L,0,1);return lerp(b.y0,b.y1,t)+b.H*Math.sin(Math.PI*t)+.14}
export function bridgeY(x: number,z: number){for(const b of game.bridges){const dx=x-b.x,dz=z-b.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;if(Math.abs(u)<=b.L/2+.05&&Math.abs(v)<b.W/2-.12)return bridgeDeck(b,u)}return null}

export const HALLR={x:1200,y:-40,z:0,W:16,D:12,camH:8.6,camD:6.4,door:1.5};
/* a shop in an area (area/shoproom.ts) */
export const SHOPR={x:1400,y:-40,z:0,W:10,D:8.6,camH:6.9,camD:5,door:1.1};
/* the museum (world/museumroom.ts): five rooms side by side. camX: the camera comes along with you, up to this far from the middle */
export const MUSR={x:1600,y:-40,z:0,W:40,D:10,camH:6.2,camD:3.4,door:1.3,camX:15.2};
export const dockW=(u: number,v: number)=>({x:game.dock!.x+u*game.dock!.c+v*game.dock!.s,z:game.dock!.z-u*game.dock!.s+v*game.dock!.c});
