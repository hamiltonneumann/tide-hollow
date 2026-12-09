/* Grain (phase 2 split from main.ts, code moved verbatim): sand grain printed on characters, paper speckle on menus. */
import { wrapBuilders } from '../entities/character';

/* ---------- grain (hamilton, 2026-12-06): sand grain printed on characters, paper speckle on menus ---------- */
export const GRAIN_CHAR=.15,GRAIN_FREQ=160,GRAIN_MENU=.28,GRAIN_BTN=.55,/* toned down (hamilton): just a little contrast */GCM: Record<string, any>={};
export function grainCharMat(m: any){if(!m||!m.isMeshToonMaterial||m.map||m.transparent)return m;if(GCM[m.uuid])return GCM[m.uuid];const n=m.clone();
 n.onBeforeCompile=(sh: any)=>{sh.vertexShader='varying vec3 vOP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=(modelMatrix*vec4(position,1.0)).xyz-(modelMatrix*vec4(0.,0.,0.,1.)).xyz;');
  sh.fragmentShader='varying vec3 vOP;\nfloat gh3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}\n'+sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.rgb*=1.+(gh3(floor(vOP*'+GRAIN_FREQ.toFixed(1)+'))-.5)*'+(.38*GRAIN_CHAR).toFixed(4)+';')};
 n.customProgramCacheKey=()=>'grainChar';return GCM[m.uuid]=n}
export function grainChar(root: THREE.Object3D){root.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl)return;o.material=Array.isArray(o.material)?o.material.map(grainCharMat):grainCharMat(o.material)})}
wrapBuilders((f: any)=>function(this: any){const c=f.apply(this,arguments);grainChar(c.g);return c});
{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d')!,d=x.createImageData(160,160),p=d.data,k=GRAIN_MENU;
 for(let i=0;i<p.length;i+=4){const r=Math.random();p[i]=p[i+1]=p[i+2]=r<.5?0:255;p[i+3]=Math.random()*(r<.5?38:30)*k+(Math.random()<.012?90*k:0)}x.putImageData(d,0,0);
 document.documentElement.style.setProperty('--grain','url('+c.toDataURL()+')');
 {const b=document.createElement('canvas');b.width=b.height=110;const y=b.getContext('2d')!,e=y.createImageData(110,110),q=e.data,kb=GRAIN_BTN;/* buttons get their own, stronger speckle */
  for(let i=0;i<q.length;i+=4){const r=Math.random();q[i]=q[i+1]=q[i+2]=r<.5?0:255;q[i+3]=Math.random()*(r<.5?38:30)*kb+(Math.random()<.012?90*kb:0)}y.putImageData(e,0,0);document.documentElement.style.setProperty('--grainB','url('+b.toDataURL()+')')}
 document.documentElement.classList.add('grain')}
