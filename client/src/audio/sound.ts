/* The sound engine (phase 2 split from main.ts, code moved verbatim): every sound is a recipe rendered once into a sample bank,
   sfx() queues, sfxFlush() plays once per frame; plus footsteps, NPC gibberish, permit sounds and the ambient island bed. */
import { clamp } from '../core/util';
import { game } from '../core/state';
import { ROOM, onDock, onRamp, shapeF, G_SEA, G_PATH, G_COBBLE, G_ROCK, G_SNOW, G_MUD, G, gCell, landY, isSwim } from '../world/terrain';
import { WX, hostMinutes } from '../world/sky';
import { AREA, waterAt } from '../area/state';
import { music } from './music';

// How the engine works (moved with it from main.ts):
/* ---------- moving sounds (hamilton 2026-12-07): a footstep per ground, swim strokes, jump, landing. All made on the fly, no audio files ----------
   Everyone near you is heard, quieter with distance (silent past 16 m) */
/* ---------- the sound engine (rebuilt 2026-12-07 after water lag; hamilton: "rethink how we talk to the sound engine") ----------
   1. Every sound is a recipe that is rendered ONCE into a small sample (a bank), so playing one is just 2 audio nodes, not 5-8 live filters/oscillators.
   2. Game code never touches the audio engine directly: sfx() only drops a request in a queue. sfxFlush() plays the queue once per frame, inside try/catch,
      so a sound can never throw into the game loop (a bad number used to break every frame while swimming).
   3. Hard caps: at most 24 sounds playing, at most 10 new ones per frame; anything over is simply skipped.
   4. All sound goes through one master volume (Sound off = 0). The ambient bed is 2 long-running nodes, nudged 4 times a second. */
/* recipes: ['n', start, length, volume, lowpass Hz, lowpass end Hz, highpass Hz] noise, or ['t', start, length, volume, Hz, end Hz, wave, vibrato Hz, vibrato depth] tone */
/* the only way game code makes a sound */
/* footsteps (soft and low), swim strokes, jump, flip, landing */
/* NPC talk: Thomas's gibberish, one short blip per syllable, pitched from the letters so the same line sounds the same */
/* building: a sound per permit, shovel digs, hammer-and-chime for finished buildings, a swoosh for picking one up */
/* ambient island: waves louder near the shore, a soft breeze, birds by day, crickets at night; hushed indoors */

export const audio = { AC: null as AudioContext | null }
export const SND: { master: GainNode | null; bank: Record<string, AudioBuffer>; live: number; q: any[]; MAX: number; PER: number; warm: string[] | null }={master:null,bank:{},live:0,q:[],MAX:24,PER:10,warm:null};
/** The player's Sound setting, whether or not the browser lets us play yet. */
const wanted=()=>!(game.P.set&&game.P.set.sound===false);
/* a phone only lets sound start as a tap ends (see music.ts), a mouse or key as it goes down. On the window and first in line, so nothing that handles the tap can hide it */
let heard: boolean|null=null;
function wake(){try{heard=wanted();music(heard);audio.AC=audio.AC||new(window.AudioContext||window.webkitAudioContext)();if(audio.AC.state!=='running')audio.AC.resume().catch(()=>{})}catch(e: any){}}
['pointerdown','pointerup','touchend','click','keydown'].forEach(ev=>addEventListener(ev,wake,{passive:true,capture:true}));
/* put aside, the game goes quiet: a page that plays with the phone on silent would otherwise go on behind the lock screen */
document.addEventListener('visibilitychange',()=>{if(!audio.AC)return;music(wanted());(document.hidden?audio.AC.suspend():audio.AC.resume()).catch(()=>{})});
export const sndOn=()=>wanted()&&!!audio.AC&&audio.AC.state==='running';
export const RX: Record<string, any>={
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
 stamp:[['t',0,.16,.26,150,48,'s'],['n',0,.05,.2,1500,400],['t',.004,.05,.07,420,190,'q'],['n',.09,.07,.05,2600,1500,900]],/* a rubber stamp hitting a desk */
 p_lift:[['t',0,.35,.08,700,180,'s'],['n',0,.3,.05,900,300,300]],
 bird:[0,.11,.22].map((d,i)=>['t',d,.08,.018,2800*(1+i*.04),2800*1.35,'s']),
 critter:[['t',0,.09,.07,520,760,'r'],['t',.1,.12,.06,640,500,'r']],/* a wild animal, or yours: higher or lower for each kind */
 cricket:[0,.045,.09].map(d=>['t',d,.03,.008,4300,4250,'s']),
 /* combat */
 swish:[['n',0,.11,.16,1400,5200,1100]],
 whack:[['n',0,.014,.55,9000,9000,3500],['n',0,.05,.45,5200,1800,900],['t',0,.09,.4,230,60,'q']],
 hurt:[['t',0,.12,.22,320,140,'q'],['n',0,.05,.22,2600,900]],
 fwup:[['t',0,.8,.05,500,2100,'s'],['n',0,.7,.05,3000,1500,900]],
 fwboom:[['n',0,.09,.5,1800,900],['t',0,.35,.35,120,45,'s'],['n',.12,.75,.09,6500,4200,3000]],
 /* someone loves their present, and the big one for a last heart or a yes */
 yay:[523,659,784,1047].map((f,i)=>['t',i*.075,i>2?.38:.13,.1,f,f,'r']),
 yaybig:[[0,523,.12],[.1,659,.12],[.2,784,.12],[.3,1047,.22],[.46,880,.12],[.56,1047,.12],[.66,1319,.6],[.66,784,.6],[.66,1047,.6]].map(([d,f,l])=>['t',d,l,.085,f,f,'r']),
 /* a store: a coin on the counter and the till's bell; and coins poured into your hand */
 buy:[['n',0,.03,.16,5200,5200,2600],['t',0,.05,.07,1500,1100,'q'],['n',.07,.05,.12,6500,6500,3200],['t',.1,.5,.1,1568,1568,'r'],['t',.17,.6,.1,2093,2093,'r'],['t',.17,.5,.03,4186,4186,'s']],
 sold:[0,.06,.12,.2].map((d,i)=>['t',d,.16,.07,1760+i*220,1760+i*220,'r']),
 sizzle:[['n',0,1,.16,9000,5200,3200],...[.08,.21,.3,.47,.55,.72,.83].map(d=>['n',d,.03,.22,8000,5000,2400])],
 munch:[0,.11,.22].map(d=>['n',d,.07,.3,2400,900,500]),
 pop:[['n',0,.025,.7,6000,2500,800],['t',0,.07,.35,1100,160,'s'],['n',.04,.4,.14,900,220,150]]};
/* XP shards: crystal breaking off, one letting fly, and each one landing, a glassy note higher than the last */
RX.shatter=[['n',0,.03,.2,8500,8500,4200],...[2637,3520,3136,4186].map((f,i)=>['t',.015+i*.035,.22,.045,f,f*.99,'s'])];
RX.needle=[['t',0,.13,.07,900,2900,'r'],['n',0,.12,.09,3000,8000,2200]];
[1,1.12,1.26,1.5,1.68,2].forEach((k,i)=>RX['shard'+i]=[['n',0,.015,.16,9000,9000,4500],['t',0,.2,.07,1046*k,1046*k,'r'],['t',0,.28,.035,2637*k,2637*k,'s']]);
[1,1.12,1.26,1.5,1.68,2].forEach((k,i)=>RX['blip'+i]=[['t',0,.065,.09,340*k,340*k*1.06,'r']]);
/* an element in the blade: a whoosh of flame, frost ringing, a gust, and stone breaking */
RX.rn_fire=[['n',0,.34,.3,700,2600,160],['n',.05,.3,.14,3200,900,900],['t',0,.2,.1,130,60,'s']];
RX.rn_ice=[['n',0,.05,.16,9000,7000,4200],...[1760,2349,3136,2794].map((f,i)=>['t',i*.028,.3,.05,f,f*1.01,'r'])];
RX.rn_wind=[['n',0,.36,.32,600,3600,350],['n',.08,.3,.12,4200,1200,1500]];
RX.rn_earth=[['t',0,.26,.42,95,38,'s'],['n',0,.16,.34,900,240],['n',.07,.1,.2,1500,500],['n',.14,.09,.13,1200,400]];
export function sndRender(rec: any[]){const sr=audio.AC!.sampleRate,len=Math.max(...rec.map((l: any[])=>l[1]+l[2]))+.02,N=Math.ceil(len*sr),out=new Float32Array(N);let seed=12345;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x3fffffff-1};
 for(const L of rec){const[k,at,dur,vol]=L,i0=Math.floor(at*sr),n=Math.floor(dur*sr),atk=Math.min(.008,dur*.2)*sr;let ph=0,y1=0,y2=0,h=0;
  for(let j=0;j<n&&i0+j<N;j++){const u=j/n,e=(j<atk?j/atk:Math.exp(-(j-atk)/(n*.3)))*(1-u)*vol;let x;
   if(k==='n'){const fc=L[4]*Math.pow(L[5]/L[4],u),a=1-Math.exp(-2*Math.PI*fc/sr);let w=rnd();if(L[6]){const ah=1-Math.exp(-2*Math.PI*L[6]/sr);h+=ah*(w-h);w-=h}y1+=a*(w-y1);y2+=a*(y1-y2);x=y2*2.2}
   else{let f=L[4]*Math.pow(L[5]/L[4],u);if(L[7])f+=L[8]*Math.sin(2*Math.PI*L[7]*j/sr);ph+=2*Math.PI*f/sr;const sn=Math.sin(ph);x=L[6]==='q'?Math.tanh(3*sn)*.6:L[6]==='r'?(2/Math.PI)*Math.asin(sn):sn}
   out[i0+j]+=x*e}}
 for(let i=0;i<N;i++)out[i]=Math.max(-1,Math.min(1,out[i]));const b=audio.AC!.createBuffer(1,N,sr);b.getChannelData(0).set(out);return b}
export function sndBank(name: string){return SND.bank[name]||(RX[name]?SND.bank[name]=sndRender(RX[name]):null)}
export function sfx(name: string,vol=1,rate=1,delay=0){if(!sndOn()||!RX[name])return;if(!(vol>0.001)||!isFinite(vol))return;if(SND.q.length>=SND.PER)return;SND.q.push([name,Math.min(vol,1.5),isFinite(rate)?clamp(rate,.5,2):1,isFinite(delay)?Math.max(0,delay):0])}
export function sfxFlush(){if(!audio.AC)return;try{if(heard!==wanted())music(heard=wanted());/* Sound was switched on or off */if(!SND.master){SND.master=audio.AC.createGain();SND.master.connect(audio.AC.destination)}
  const want=sndOn()?1:0;if(SND.master.gain.value!==want)SND.master.gain.value=want;
  if(!SND.warm&&audio.AC.state==='running')SND.warm=Object.keys(RX);if(SND.warm&&SND.warm.length&&!SND.q.length)sndBank(SND.warm.shift()!);/* render the bank a sample per quiet frame, so first plays don't hitch */
  const t=audio.AC.currentTime;for(const[name,vol,rate,delay]of SND.q){if(SND.live>=SND.MAX)break;const buf=sndBank(name);if(!buf)continue;
   const src=audio.AC.createBufferSource(),g=audio.AC.createGain();src.buffer=buf;src.playbackRate.value=rate;g.gain.value=vol;src.connect(g);g.connect(SND.master);SND.live++;
   src.onended=()=>{SND.live=Math.max(0,SND.live-1);try{src.disconnect();g.disconnect()}catch(e: any){}};src.start(t+delay)}}catch(e: any){}SND.q.length=0}
export function groundKind(x: number,z: number){if(x>ROOM.x-100)return'wood';if(onDock(x,z)||onRamp(x,z))return'wood';if(isSwim(x,z))return'water';const i=gCell(x,z),t=i<0?G_SEA:G.t[i];
 if(t===G_SEA||landY(x,z)<(AREA.on?waterAt(x,z):-.45))return'shallow';if(AREA.on&&t===G_ROCK)return'cobble';if(AREA.on&&(t===G_MUD||t===G_SNOW))return t===G_MUD?'path':'sand';return t===G_PATH?'path':t===G_COBBLE?'cobble':G.gs[i]>.5?'grass':'sand'}
export function sfxVol(x: number,z: number){if(!game.me||!isFinite(x)||!isFinite(z))return 0;const d=Math.hypot(x-game.me.pos.x,z-game.me.pos.z);return d>16?0:1-d/16}
export const rr=(a=.08)=>1-a+Math.random()*a*2;
export function stepSound(x: number,z: number,run: boolean,k?: string | undefined){if(!sndOn())return;const v=sfxVol(x,z)*(run?.8:.6);if(v<=0)return;sfx('step_'+(k||groundKind(x,z)),v,rr())}
export function jumpSound(x: number,z: number,flip: boolean){if(sndOn())sfx(flip?'flip':'jump',sfxVol(x,z),rr(.04))}
export function landSound(x: number,z: number){if(!sndOn())return;const v=sfxVol(x,z);if(v<=0)return;const k=groundKind(x,z);if(k==='water'){sfx('step_water',v,rr());return}sfx('land',v,rr(.05));sfx('step_'+k,v*.8,rr())}
export function doorSound(){sfx('door',1,rr(.03))}
export function shutterSound(){sfx('shutter',1,rr(.02))}
export function tapSound(){sfx('tap',1)}
export function gibberish(text: string,x: number,z: number){if(!sndOn()||!text)return;const v=sfxVol(x,z);if(v<=0)return;const words=String(text).replace(/<[^>]*>/g,'').split(/\s+/).filter(Boolean);let t=0,n=0;
 for(const w of words){const syl=Math.max(1,Math.min(3,Math.round(w.replace(/[^a-z]/gi,'').length/3)));for(let i=0;i<syl&&n<20;i++,n++){const ch=w.charCodeAt(i*2%w.length)||97;
   SND.q.length<SND.PER*2&&SND.q.push(['blip'+(ch%6),v*.9,.96+((ch*7)%9)/100,t]);t+=.075}t+=.05;if(n>=20)break}}
export function placeSound(k: string,remove?: boolean){if(remove&&k!=='shovel'){sfx('p_remove',1,rr());return}const m={path:'p_path',cobble:'p_cobble',grass:'p_grass',sand:'p_sand',water:'p_water',tree:'p_tree',palm:'p_tree',rock:'p_cobble',shovel:'p_shovel',build:'p_build',lift:'p_lift'}[k];sfx(m||'tap',1,rr(.04))}
export const AMB: { on: boolean; bird: number; crk: number; acc: number; [k: string]: any }={on:false,bird:3,crk:1,acc:0};
export function ambTick(dt: number){AMB.acc+=dt;if(AMB.acc<.25)return;const step=AMB.acc;AMB.acc=0;/* 4 times a second, never per frame */
 try{if(!audio.AC||audio.AC.state!=='running'||!SND.master)return;const t=audio.AC.currentTime,play=sndOn()&&!!game.me&&(game.mode==='play'||game.mode==='intro'||game.mode==='film');
  if(!AMB.on){if(!play)return;AMB.on=true;const n=audio.AC.sampleRate*2,b=audio.AC.createBuffer(1,n,audio.AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
   const mk=(type: BiquadFilterType,f: number,q: number)=>{const s=audio.AC!.createBufferSource();s.buffer=b;s.loop=true;const bf=audio.AC!.createBiquadFilter();bf.type=type;bf.frequency.value=f;bf.Q.value=q;const g=audio.AC!.createGain();g.gain.value=0;s.connect(bf);bf.connect(g);g.connect(SND.master!);s.start();return[g,bf]};
   [AMB.wg,AMB.wf]=mk('lowpass',520,.6);[AMB.bg,AMB.bf]=mk('bandpass',380,.4);[AMB.rg,AMB.rf]=mk('highpass',1400,.5)}
  const set=(p: any,v: number,k: number)=>{if(!isFinite(v))return;p.cancelScheduledValues(t);p.setTargetAtTime(v,t,k)};
  if(!play){set(AMB.wg.gain,0,.3);set(AMB.bg.gain,0,.3);set(AMB.rg.gain,0,.3);return}set(AMB.rg.gain,(game.indoor?.006:.03)*WX.k.r*(1+WX.k.s*.6),.8);/* rain on the roof, or all around you */
  const inside=!!game.indoor,d=Math.hypot(game.me!.pos.x,game.me!.pos.z),shore=AREA.on?(AREA.doc&&AREA.doc.sea?clamp((d-22)/22,.1,1):.05):clamp(1-(37*shapeF(Math.atan2(game.me!.pos.z,game.me!.pos.x))-d)/22,.15,1),swell=.5+.5*Math.sin(game.T*.42)*Math.sin(game.T*.17+1);
  set(AMB.wg.gain,inside?.004:.01+.035*shore*(.45+.55*swell),.3);set(AMB.wf.frequency,380+520*swell,.4);set(AMB.bg.gain,inside?.002:(.007+.006*Math.sin(game.T*.23))*(1+WX.k.s*3),.5);
  if(inside)return;const m=hostMinutes(),day=m>390&&m<1170,night=m>1230||m<330;
  if(day&&(AMB.bird-=step)<=0){AMB.bird=3+Math.random()*7;sfx('bird',1,.8+Math.random()*.45)}
  if(night&&(AMB.crk-=step)<=0){AMB.crk=.7+Math.random()*.9;sfx('cricket',1,rr(.03))}}catch(e: any){}}
