/* Time of day and weather in the sky (phase 2 split from main.ts, code moved verbatim): the host's clock, sky colour, rain, rainbows and clouds. */
import { PAINT } from '../core/look';
import { MORNING, sunTurn } from './crew';
import * as THREE from 'three';
import { scene, cam, hemi, sun, lamp } from '../render/scene';
import { NET } from '../net/room';
import { audio, SND, sndOn } from '../audio/sound';
import { game } from '../core/state';
import { wxNow as wxNowAt, WX_T } from './weather';
import { addPart, toast } from '../entities/critters';
import { groundY } from './terrain';
import { GN, ISLE_N } from './ground';
import { lerp, clamp, $ } from '../core/util';
import { sm } from '../camera/camera';
import { water } from './island';
import { WXCS, WXU } from './grid';
import { AREA } from '../area/state';
import { nightTick, NIGHT } from '../render/night';
import { graded } from '../render/stage';
import { olNight } from '../render/materials';
import { view } from '../camera/view';

/* ---------- time of day: follows the host's clock ---------- */
const DUSKW=new THREE.Color('#8f7fe0');
export const TOD: {shift:number,n:number,last:string,hr?:number}={shift:0,n:0,last:''},C3=(c: string | number | THREE.Color | undefined)=>new THREE.Color(c),tmpC=new THREE.Color();
export const SKY=[C3(PAINT?'#b4d8f0':'#86d8f2'),C3('#0c1433'),C3('#ff8f78')],WAT=[C3(PAINT?'#4d8fd2':'#36b8c9'),C3('#0e3556')],HSK=[C3(PAINT?'#eef1e8':'#f6ecdc'),C3('#6f86d8')],HGR=[C3(PAINT?'#5f86b6':'#5fa4b6'),C3('#152842')],SUNC=[C3('#fff0d0'),C3('#aebfff'),C3('#ffb070')];
export const sky=new THREE.Group();
scene.add(sky);
export const stars=(()=>{const n=500,a=new Float32Array(n*3);for(let i=0;i<n;i++){const u=Math.random()*6.28,v=Math.random()*.9+.05,r=150;a[i*3]=Math.cos(u)*Math.cos(v)*r;a[i*3+1]=Math.sin(v)*r;a[i*3+2]=Math.sin(u)*Math.cos(v)*r}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));const p=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));sky.add(p);return p})();
export const moon=new THREE.Mesh(new THREE.SphereGeometry(6,20,14),new THREE.MeshBasicMaterial({color:0xfff6dc,fog:false,transparent:true}));
moon.position.set(-70,80,-90);
sky.add(moon);
/** The sunset: a dome that fades in at dusk and dawn, gold low down, pink above, with the sun sitting on the sea (hamilton 2026-12-21). */
export const dusk=(()=>{const u={uA:{value:0},uTop:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uSun:{value:new THREE.Vector3(-1,.1,0)}},m=new THREE.Mesh(new THREE.SphereGeometry(140,32,20),new THREE.ShaderMaterial({uniforms:u,side:THREE.BackSide,transparent:true,depthWrite:false,fog:false,
 vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 vD;uniform float uA;uniform vec3 uTop,uHor,uSun;void main(){vec3 d=normalize(vD),s=normalize(uSun);float y=max(0.,d.y),near=.5+.5*dot(normalize(d.xz+1e-4),normalize(s.xz));
 vec3 c=mix(uHor,mix(uHor,vec3(1.,.76,.38),.75),near*near*smoothstep(-.02,.06,d.y));c=mix(c,vec3(1.,.55,.62),smoothstep(.06,.26,y)*.85);c=mix(c,uTop,smoothstep(.2,.75,y));
 for(int i=0;i<3;i++){float f=float(i),b=smoothstep(.035,.0,abs(y-(.13+f*.075)-.018*sin(atan(d.z,d.x)*(5.+f*2.)+f*2.)));c=mix(c,vec3(1.,.83,.72),b*.28);}
 float q=dot(d,s);c+=vec3(1.,.62,.28)*pow(max(0.,q),14.)*.38;c=mix(c,vec3(1.,.95,.76),smoothstep(.9962,.997,q));${PAINT?`c=${graded('c')};`:''}gl_FragColor=vec4(c,uA);}`}));
 m.renderOrder=PAINT?-29:-20;m.frustumCulled=false;m.visible=false;sky.add(m);return m})();
export function hostMinutes(){if(game.mode==='title')return MORNING;if(AREA.lit)return 660;if(AREA.on&&AREA.doc&&AREA.doc.time>=0)return AREA.doc.time;/* an area can stop the clock */const tzo=NET.on&&NET.tzo!=null?NET.tzo:-new Date().getTimezoneOffset();return((Date.now()/60000+tzo+TOD.shift*60)%1440+1440)%1440}
/* paint the page behind the game (status bar, toolbars, rotation edges) the sky colour so no light-blue bars show */
export let skyHex='';
export const themeM=document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
export function skyPaint(c: THREE.Color){const h='#'+c.getHexString();if(h===skyHex)return;skyHex=h;document.documentElement.style.background=h;document.body.style.background=h;if(themeM&&!document.documentElement.classList.contains('palms'))themeM.content=h}
/* ---------- weather (hamilton 2026-12-07): every screen works it out from the island code + the clock, so everyone shares the same sky and nothing is sent ----------
   Slots of 20 minutes. sunny / cloudy / rain / storm / fog (mornings), a rainbow can follow rain. WX.k eases toward each target so changes roll in */
export const WXC={gy:C3('#9fb0bd'),fog:C3('#dfe6ea'),w:C3('#ffffff'),cl:C3('#9aa6b2')},WX: any={k:{c:0,r:0,s:0,f:0,b:0},kind:'sunny',force:null,flash:0,thT:0};
/* the sound engine reads the weather and the host clock */
export const wxIsland=()=>(game.island&&game.island.code)||'demo',wxHour=()=>((hostMinutes()/60)+24)%24;
export const wxNow=()=>wxNowAt(wxIsland(),Date.now(),wxHour(),AREA.lit?'sunny':AREA.on&&AREA.storm?'storm':(AREA.on&&AREA.doc&&AREA.doc.sky)||WX.force);
export let wxRain: any=null,wxBow: any=null,wxClouds: any=null;
export const DUMMY=new THREE.Object3D();
export function wxInit(){if(wxRain)return;const N=700,g=new THREE.BoxGeometry(.022,.75,.022);g.translate(0,.375,0);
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
export function wxTick(dt: number){if(game.mode==='title'||!game.island){if(wxRain)wxRain.visible=wxBow.visible=wxClouds.visible=false;for(const k in WX.k)WX.k[k]=0;/* the menu's sky is always clear */return}wxInit();const w=wxNow(),t=WX_T[w.kind];WX.kind=w.kind;const K=WX.k,e=1-Math.exp(-dt/6);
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
 wxClouds.visible=!inside&&!view.maker&&!PAINT;/* they'd drift between the maker's camera and the ground */wxClouds.position.y=AREA.on?14:0;/* clear of the peaks */for(const q of wxClouds.children){q.position.x+=q.userData.sp*dt*(1+K.s*2);const mx=AREA.on&&GN>ISLE_N?cam.position.x:0;if(q.position.x>mx+80)q.position.x-=160;else if(mx&&q.position.x<mx-80)q.position.x+=160;if(mx){if(q.position.z>cam.position.z+80)q.position.z-=160;else if(q.position.z<cam.position.z-80)q.position.z+=160}/* in a big area they keep you company */const show=q.userData.i<3+K.c*11;q.visible=show}
 {let j=0;for(const q of wxClouds.children){if(!q.visible||j>=8)continue;const v=WXCS[j++];v.set(q.position.x+6,q.position.z+4,8+q.children.length*1.6)}for(;j<8;j++)WXCS[j].set(0,0,.001);if(WXU)WXU.uCK.value=inside?0:(.13+WX.k.c*.12)*(1-(TOD.n||0))*(1-WX.k.r*.6)}/* softer when it's all overcast (no sun to cast them) */
 wxClouds.userData.m.color.setRGB(1,1,1).lerp(WXC.cl,K.c*.5+K.s*.3).multiplyScalar(lerp(1,.35,TOD.n||0));
 /* storms: now and then the sky flashes, and thunder rolls a moment later */
 if(!inside&&K.s>.6){WX.thT-=dt;if(WX.thT<=0){WX.thT=7+Math.random()*14;WX.flash=1;WX.boom=.6+Math.random()*1.4}}
 if(WX.boom>0){WX.boom-=dt;if(WX.boom<=0)thunderSound()}WX.flash=Math.max(0,WX.flash-dt*3.2)}
export function thunderSound(){try{if(!audio.AC||audio.AC.state!=='running'||!SND.master||!sndOn())return;const t=audio.AC.currentTime,n=audio.AC.sampleRate*2.6,b=audio.AC.createBuffer(1,n,audio.AC.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=v*.985+(Math.random()*2-1)*.15;d[i]=v}
 const s=audio.AC.createBufferSource();s.buffer=b;const f=audio.AC.createBiquadFilter();f.type='lowpass';f.frequency.value=180;const g=audio.AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.55,t+.08);g.gain.exponentialRampToValueAtTime(.001,t+2.5);s.connect(f);f.connect(g);g.connect(SND.master);s.start(t)}catch(e){}}
export function updateTOD(){const hr=hostMinutes()/60;
 const n=hr<5||hr>=21?1:hr<7?1-sm((hr-5)/2):hr>=19?sm((hr-19)/2):0;// dawn 5-7 AM, dusk 7-9 PM
 const d=hr>=17.5&&hr<21?Math.sin(clamp((hr-17.5)/3.5,0,1)*Math.PI):hr>=5&&hr<8?Math.sin(clamp((hr-5)/3,0,1)*Math.PI)*.8:0;// sunrise and sunset glow
 tmpC.copy(SKY[0]).lerp(SKY[1],n).lerp(SKY[2],d*.76);(scene.background as THREE.Color).copy(tmpC);(scene.fog as THREE.Fog).color.copy(tmpC);/* the page behind gets its colour once the weather is in it, below: two colours a frame would have the whole page worked out again every time */
 water.material.color.copy(WAT[0]).lerp(WAT[1],n).lerp(DUSKW,d*.3);nightTick(n);olNight(n);NIGHT.uNight.value=n;NIGHT.uGlow.value=AREA.on&&AREA.doc&&AREA.doc.glow?n:0;
 hemi.color.copy(HSK[0]).lerp(HSK[1],n);hemi.groundColor.copy(HGR[0]).lerp(HGR[1],n);hemi.intensity=lerp(PAINT?.88:.6,.2,n)+d*.04;
 sun.color.copy(SUNC[0]).lerp(SUNC[1],n).lerp(SUNC[2],d*.7);sun.intensity=lerp(PAINT?.36:.62,.12,n);
 {const K=WX.k;tmpC.lerp(WXC.gy,K.c*.45+K.s*.25);tmpC.lerp(WXC.fog,K.f*.55*(1-n));if(WX.flash>0)tmpC.lerp(WXC.w,WX.flash*.5);(scene.background as THREE.Color).copy(tmpC);skyPaint(tmpC);(scene.fog as THREE.Fog).color.copy(tmpC);/* weather on top of the hour */
  sun.intensity*=1-K.c*.62-K.s*.2;hemi.intensity*=1-K.c*.18-K.s*.12+WX.flash*.9;hemi.color.lerp(WXC.gy,K.c*.35);{const z=view.maker?4:1;/* building: see it all */(scene.fog as THREE.Fog).near=lerp(70,4,K.f)*z;(scene.fog as THREE.Fog).far=(lerp(170,34,K.f)-K.r*45)*z}stars.material.opacity=n*(1-K.c);}
 {const k=clamp(d*1.7,0,1)*(1-WX.k.c*.85)*(1-WX.k.f),u=dusk.material.uniforms;dusk.visible=k>.01&&!game.indoor;if(dusk.visible){const am=hr<12,e=am?(hr-5)/3:(21-hr)/3.5,a=am?.5:2.6;u.uA.value=k;u.uHor.value.copy(tmpC);u.uTop.value.copy(SKY[0]).lerp(SKY[1],Math.min(1,n*.9+.12));u.uSun.value.set(Math.cos(a),-.06+e*.34,-Math.sin(a))}}
 lamp.intensity=n*1.25;stars.material.opacity*=1;moon.material.opacity=n;moon.visible=n>.02;sky.position.copy(cam.position);
 TOD.n=n;TOD.hr=hr;const m=Math.floor(hostMinutes()),h12=(Math.floor(m/60)+11)%12+1,txt=h12+':'+String(m%60).padStart(2,'0')+(m<720?' AM':' PM');
 if(txt!==TOD.last){TOD.last=txt;$('#ckT').textContent=txt.slice(0,-3);$('#ckA').textContent=txt.slice(-2);
  const tzo=NET.on&&NET.tzo!=null?NET.tzo:-new Date().getTimezoneOffset(),dd=new Date(Date.now()+(tzo+TOD.shift*60)*60000);// the host's calendar date
  $('#ckD').textContent=dd.toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'});$('#ckW').textContent=dd.toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'})+'.'}}
export function sunDir(){const hr=Math.round((TOD.hr||12)*120)/120;/* it moves on every half minute: creeping all the time, it would make the edges of shadows boil */if(TOD.n>.5)return[-14,30,10];const a=clamp((hr-6)/12,0,1)*Math.PI;const x=Math.cos(a)*24,r=sunTurn();return[x*Math.cos(r)-12*Math.sin(r),Math.max(14,6+Math.sin(a)*26),x*Math.sin(r)+12*Math.cos(r)]}
// Testing: [ and ] move the island clock back or forward an hour on this screen only
addEventListener('keydown',e=>{if((e.target as HTMLElement).tagName==='INPUT'||(e.target as HTMLElement).tagName==='TEXTAREA'||view.maker)return;if(e.code==='BracketLeft')TOD.shift--;if(e.code==='BracketRight')TOD.shift++;if(e.code==='BracketLeft'||e.code==='BracketRight')toast('Island time: '+(updateTOD(),TOD.last))});
