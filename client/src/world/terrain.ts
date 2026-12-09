// The island's shape and the height of the ground anywhere on it: the ground grid (G), the dock,
// bridges, ponds, and where the sea starts. Players, the camera and building all ask these questions.
// Moved out of main.ts unchanged (migration phase 2); strict types come in a later pass.
// @ts-nocheck
import { clamp, lerp } from '../core/util';
import { game } from '../core/state';
import { GN, GO } from './ground';

export const ROOM={x:1000,y:-40,z:0,W:10,D:10};
export const shapeF=a=>1+.08*Math.sin(3*a+game.S.a)+.05*Math.sin(5*a+game.S.b)+.03*Math.sin(2*a+game.S.c);
export const DOCK_L=16;
export const dockUV=(x,z)=>{if(!game.dock)return null;const dx=x-game.dock.x,dz=z-game.dock.z;return{u:dx*game.dock.c-dz*game.dock.s,v:dx*game.dock.s+dz*game.dock.c}};
export const onDock=(x,z)=>{const d=dockUV(x,z);return!!d&&d.u>-.1&&d.u<DOCK_L+.1&&Math.abs(d.v)<1.55};
export const onRamp=(x,z)=>{const d=dockUV(x,z);return!!d&&d.u>-1.4&&d.u<=-.1&&Math.abs(d.v)<1.25};
export const G_SEA=0,G_SAND=1,G_GRASS=2,G_PATH=3,G_COBBLE=4,LV_Y=lv=>lv>=1?.25*lv:lv<0?-1.1:0;
export const G={t:new Uint8Array(GN*GN),lv:new Int8Array(GN*GN),base:new Uint8Array(GN*GN),gs:new Float32Array(GN*GN),ss:new Float32Array(GN*GN),y:new Float32Array(GN*GN),hv:new Float32Array((GN+1)*(GN+1)),splat:null,tex:null};
export const gIdx=(i,j)=>i<0||j<0||i>=GN||j>=GN?-1:j*GN+i,gCell=(x,z)=>gIdx(Math.floor(x)+GO,Math.floor(z)+GO);
export const GS=2,FN=GN*GS,FW=FN+1;
G.hf=new Float32Array(FW*FW);
G.pd=new Uint8Array(GN*GN);
export function pondF(x,z){const ci=Math.floor(x+GO),cj=Math.floor(z+GO);let F=0,near=false;for(let b=cj-2;b<=cj+2;b++)for(let a=ci-2;a<=ci+2;a++){const k=gIdx(a,b);const sea=k<0||G.t[k]===G_SEA;if(!sea)continue;if(k>=0&&G.pd[k])near=true;const dx=x-(a-GO+.5),dz=z-(b-GO+.5);F+=Math.exp(-(dx*dx+dz*dz)/.62)}return near?F:0}
export const isPond=(x,z)=>landY(x,z)<-.55&&pondF(x,z)>.02;
export function landY(x,z){const fx=clamp((x+GO)*GS,0,FN-.001),fz=clamp((z+GO)*GS,0,FN-.001),i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,h=G.hf;
 return lerp(lerp(h[j*FW+i],h[j*FW+i+1],u),lerp(h[(j+1)*FW+i],h[(j+1)*FW+i+1],u),v)}
export function groundY(x,z){if(x>ROOM.x-100)return ROOM.y;if(onDock(x,z))return .42;{const by=bridgeY(x,z);if(by!=null)return Math.max(by,landY(x,z))}if(onRamp(x,z)){const u=(dockUV(x,z).u+1.4)/1.3;return lerp(landY(x,z),.42,clamp(u,0,1))}return landY(x,z)}
export const near=(x,z,list,d)=>list.some(o=>Math.hypot(o.x-x,o.z-z)<d+(o.r||0));
export const SWIM_AT=37.3,SWIM_MAX=42.5;
export const isSwim=(x,z)=>x<ROOM.x-100&&!onDock(x,z)&&bridgeY(x,z)==null&&(Math.hypot(x,z)>SWIM_AT*shapeF(Math.atan2(z,x))||isPond(x,z));
export function bridgeDeck(b,u){const t=clamp((u+b.L/2)/b.L,0,1);return lerp(b.y0,b.y1,t)+b.H*Math.sin(Math.PI*t)+.14}
export function bridgeY(x,z){for(const b of game.bridges){const dx=x-b.x,dz=z-b.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;if(Math.abs(u)<=b.L/2+.05&&Math.abs(v)<b.W/2-.12)return bridgeDeck(b,u)}return null}

export const HALLR={x:1200,y:-40,z:0,W:16,D:12,camH:8.6,camD:6.4,door:1.5};
export const dockW=(u,v)=>({x:game.dock.x+u*game.dock.c+v*game.dock.s,z:game.dock.z-u*game.dock.s+v*game.dock.c});
