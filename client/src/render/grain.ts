/* Grain (phase 2 split from main.ts, code moved verbatim): sand grain printed on characters, paper speckle on menus. */
import { wrapBuilders } from '../entities/character';
import { grainCharMat, GRAIN_BTN, GRAIN_MENU } from './grainmat';

/* ---------- grain (hamilton, 2026-12-06): sand grain printed on characters, paper speckle on menus ---------- */
export function grainChar(root: THREE.Object3D){root.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl)return;o.material=Array.isArray(o.material)?o.material.map(grainCharMat):grainCharMat(o.material)})}
wrapBuilders((f: any)=>function(this: any){const c=f.apply(this,arguments);grainChar(c.g);return c});
{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d')!,d=x.createImageData(160,160),p=d.data,k=GRAIN_MENU;
 for(let i=0;i<p.length;i+=4){const r=Math.random();p[i]=p[i+1]=p[i+2]=r<.5?0:255;p[i+3]=Math.random()*(r<.5?38:30)*k+(Math.random()<.012?90*k:0)}x.putImageData(d,0,0);
 document.documentElement.style.setProperty('--grain','url('+c.toDataURL()+')');
 {const b=document.createElement('canvas');b.width=b.height=110;const y=b.getContext('2d')!,e=y.createImageData(110,110),q=e.data,kb=GRAIN_BTN;/* buttons get their own, stronger speckle */
  for(let i=0;i<q.length;i+=4){const r=Math.random();q[i]=q[i+1]=q[i+2]=r<.5?0:255;q[i+3]=Math.random()*(r<.5?38:30)*kb+(Math.random()<.012?90*kb:0)}y.putImageData(e,0,0);document.documentElement.style.setProperty('--grainB','url('+b.toDataURL()+')')}
 document.documentElement.classList.add('grain')}
