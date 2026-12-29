/* The sand grain printed on characters. On its own, so the character modules can use it while they load. */
export const GRAIN_CHAR=0,GRAIN_FREQ=160,GRAIN_MENU=.28,GRAIN_BTN=.55,/* toned down (hamilton): just a little contrast, and none on people since the icon look */GCM: Record<string, any>={};
export function grainCharMat(m: any){if(!m||!m.isMeshToonMaterial||m.map||m.transparent)return m;if(GCM[m.uuid])return GCM[m.uuid];const n=m.clone();
 n.onBeforeCompile=(sh: any)=>{sh.vertexShader='varying vec3 vOP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=(modelMatrix*vec4(position,1.0)).xyz-(modelMatrix*vec4(0.,0.,0.,1.)).xyz;');
  sh.fragmentShader='varying vec3 vOP;\nfloat gh3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}\n'+sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.rgb*=1.+(gh3(floor(vOP*'+GRAIN_FREQ.toFixed(1)+'))-.5)*'+(.38*GRAIN_CHAR).toFixed(4)+';')};
 n.customProgramCacheKey=()=>'grainChar';return GCM[m.uuid]=n}
