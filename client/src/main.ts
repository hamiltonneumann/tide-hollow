// Tidehollow game client: the entry point. Loads every module, then runs the game loop.
// The game itself lives in the modules under src/ (split out of this file in migration phase 2).
import { decorTick } from './ui/decorate';
import * as THREE from 'three';
import { game } from './core/state';
import { gW,gH } from './core/screen';
import { animChar } from './entities/character';
import { updateCam,camT,camL } from './camera/camera';
import { catchCam } from './camera/catchcam';
import { sfxFlush,ambTick } from './audio/sound';
import { R,cam,scene,sun,lamp,PR_MAX } from './render/scene';
import { updateHouses } from './world/houses';
import { ajarTick } from './world/ajar';
import { updateCamera,updateMailbox,roomTick,capturePhoto } from './world/rooms';
import { updateSwimFx } from './render/ripples';
import { showTitle } from './flow/flow';
import { hideLoad } from './ui/loading';
import { updateIntro } from './flow/intro';
import { NET } from './net/room';
import { cloudSync } from './save/cloud';
import { objTick } from './world/objects';
import { fireflyTick } from './world/fireflies';
import { lampTick } from './world/lamplight';
import { horizonTick } from './world/horizon';
import { flagTick } from './world/flag';
import { updateHall } from './town/meeting';
import { updateMap,updateMarker } from './ui/islandmap';
import { V,updateParts,critTick,floats } from './entities/critters';
import { fireworkTick } from './entities/fireworks';
import { WX,updateTOD,wxTick,sunDir } from './world/sky';
import { errandSweep } from './town/errands';
import { updateThomas,missionTick,flies,updateFlies,thomasSync } from './entities/thomas';
import { syncFriends,renderPassport } from './ui/passport';
import { renderPetPass } from './ui/petpass';
import { renderVilPass } from './ui/vilpass';
import { updateSays } from './ui/chat';
import { boatsTick } from './area/boats';
import { raceTick } from './area/race';
import { fishTick } from './entities/fishing';
import { farmTick } from './entities/farm';
import { keyTick } from './entities/keyget';
import { updateDrops } from './ui/inventory';
import { updateMe } from './entities/player';
import { updateBots } from './net/party';
import { WU,islandG } from './world/island';
import { resize } from './core/viewport';
import { flipWindTick } from './render/flipwind';
import { combatTick,timeScale } from './entities/combat';
import { fpsTick } from './ui/fps';
import { statusTick } from './ui/status';
import { lowHealthTick } from './ui/lowhealth';
import { fruitTick } from './entities/fruit';
import { chatDotsTick } from './ui/chatdots';
import { reviveTick } from './entities/revive';
import { floraTick,floraStep } from './flora/flora';
import { areaTick } from './area/play';
import { mercTick } from './area/merc';
import { wildTick } from './entities/wild';
import { shelterTick } from './ui/shelter';
import { museumTick } from './world/museumroom';
import { view } from './camera/view';
import { villagersTick } from './town/villagers';
import { presentTick } from './town/present';
import { favorsTick } from './town/favors';
import { visitsTick } from './world/visits';
import { levelUpTick } from './ui/levelup';
import { AREA } from './area/state';
import { landY } from './world/terrain';
import { aimSun } from './render/stage';
import { exploreInit } from './area/explore';
import { shipTick } from './world/ship';
import { voyageTick } from './world/voyage';

// Every module, in the order the game used to run them as one file: several set things up when they load
// (event listeners, the profile, item icons), so each must load even if main.ts names nothing from it.
import './entities/appearance';
import './save/db';
import './save/profile';
import './render/scene';
import './render/warm';
import './core/viewport';
import './entities/character';
import './world/island';
import './world/grid';
import './render/felt';
import './net/party';
import './core/keys';
import './ui/traits';
import './entities/player';
import './world/signs';
import './ui/inventory';
import './entities/emotes';
import './ui/chat';
import './ui/passport';
import './entities/thomas';
import './world/sky';
import './render/effects';
import './entities/critters';
import './ui/modals';
import './ui/customizer';
import './net/room';
import './flow/flow';
import './flow/titletown';
import './flow/intro';
import './ui/islandmap';
import './camera/camera';
import './render/ripples';
import './world/rooms';
import './render/furniture';
import './town/roles';
import './town/meeting';
import './world/houses';
import './render/plot';
import './net/offline';
import './ui/tactile';
import './audio/sound';
import './render/grain';
import './world/townhall';
import './world/objects';
import './world/fence';
import './world/voyage';
import './world/permits';
import { buildListTick } from './ui/buildlist';
import { permitGetTick } from './ui/permitget';
import './ui/icons';
import './world/names';
import './entities/actions';
import './entities/combat';
import './entities/fruit';
import './flora/flora';
import { clearShot,talkCam } from './camera/talkcam';
import './ui/achievements';
import './ui/money';

/* ---------- loop ---------- */
const clock=new THREE.Clock();
const PERF={acc:0,n:0,good:0,crawl:0,half:false,halved:0};
/* adaptive resolution (efficiency pass): every 2 s look at the frame time; slow (under ~40 fps) steps the pixel ratio down a notch, steady 55+ fps for 10 s steps it back up */
function perfTick(raw: number){if(document.hidden)return;if(raw>.25){if(raw<2&&++PERF.crawl>=6){PERF.crawl=0;floraStep(-9)}return}/* one long frame is a hitch; six in a row and the plants thin right out */PERF.crawl=0;PERF.acc+=raw;PERF.n++;if(PERF.acc<2)return;const ft=PERF.acc/PERF.n;PERF.acc=0;PERF.n=0;
 if(ft>.025&&floraStep(-1))PERF.good=0;/* grass goes first: thinner grass shows less than a blurrier picture */
 else if(ft>.025&&game.prNow>1){game.prNow=Math.max(1,+(game.prNow-.25).toFixed(2));R.setPixelRatio(game.prNow);resize();PERF.good=0}
 else if(ft>.025){if(!PERF.half){PERF.half=true;PERF.halved++}}/* last of all: shadows every other frame, half the work but jittery behind anyone moving (never in the menu) */
 else if(ft<.018&&PERF.half&&PERF.halved<2){if(++PERF.good>=5){PERF.half=false;PERF.good=0}}/* one more try, not back and forth forever */
 else if(ft<.018&&game.prNow<PR_MAX){if(++PERF.good>=5){game.prNow=Math.min(PR_MAX,+(game.prNow+.25).toFixed(2));R.setPixelRatio(game.prNow);resize();PERF.good=0}}
 else if(ft<.018){if(++PERF.good>=8){floraStep(1);PERF.good=0}}else PERF.good=0}
let shadowN=0;
function loop(){requestAnimationFrame(loop);const raw=clock.getDelta(),dt=Math.min(raw,.05)*timeScale(raw);/* hit-stop: a blow freezes everything for a few frames */game.T+=dt;WU.uT.value=game.T%1000;perfTick(raw);fpsTick(raw);ambTick(dt);
 const fm=islandG.userData.foam;if(fm){const k=1+Math.sin(game.T*.9)*.004;fm.scale.set(k,1,k);fm.material.opacity=.42+Math.sin(game.T*.9)*.1}
 for(const t of game.trees){if(t.shake>0){t.shake-=dt;t.leaves.rotation.z=Math.sin(t.shake*40)*t.shake*.15}else if(t.lod){if(t.leaves.rotation.z)t.leaves.rotation.z=0}/* the wind moves these itself (flora/shader.ts) */else if(t.g.visible){const w=game.T*(.9+WX.k.s*.9)+t.x*.31+t.z*.17,g=1+WX.k.r*.8+WX.k.s*3;t.leaves.rotation.z=(Math.sin(w)*.03+Math.sin(w*2.3+1)*.01)*g;t.leaves.rotation.x=Math.sin(w*.75+2)*.022*g}/* a gentle breeze, on this screen only (never sent) */if(t.rest>0)t.rest-=dt}
 if(game.mode==='play'&&!game.paused){updateMe(dt)}
 if(!game.paused){combatTick(dt,Math.min(raw,.05));mercTick(dt);wildTick(dt);shelterTick(dt);museumTick();fruitTick(dt);statusTick();lowHealthTick()}
 fishTick(dt);
 if(game.mode==='intro')updateIntro(dt);
 if(game.mode==='custom'&&game.me)animChar(game.me.c,dt,false);
 if(game.island&&game.mode!=='title')updateBots(dt);
 if(game.island)updateThomas(dt);villagersTick(dt);errandSweep();favorsTick(dt);visitsTick(dt);updateMap(dt);updateSwimFx(dt);updateCamera(dt);updateMailbox(dt);areaTick(dt);raceTick(dt);boatsTick(dt);shipTick(dt);voyageTick(dt);presentTick();keyTick(dt);levelUpTick(dt);updateDrops(dt);updateMarker();updateHall(dt);updateHouses(dt);permitGetTick();buildListTick();ajarTick(dt);updateTOD();if(game.me)lamp.position.set(game.me.pos.x,game.me.pos.y+2.4,game.me.pos.z+.8);
 missionTick();roomTick();decorTick();if(flies.length&&game.thomas&&game.me)updateFlies(dt);
 updateParts(dt);fireworkTick(dt);critTick(dt);fireflyTick(dt);lampTick(dt);horizonTick();objTick(dt);farmTick();flagTick();wxTick(dt);thomasSync(dt);
 NET.tick();syncFriends(dt);updateCam(Math.min(raw,.05));/* in real time: a blow freezes the fighters, not the camera */catchCam(cam,camT,camL,dt);talkCam(dt);chatDotsTick();reviveTick(dt);flipWindTick(dt,cam.position);floraTick(dt);updateSays(dt);renderPassport(dt);renderPetPass(dt);renderVilPass(dt);
 const fresh=!PERF.half||(shadowN^=1)===1||!!game.snapQ||!!view.film||game.mode==='title';
 if(fresh){/* the sun stays put when the shadows aren't drawn anew, or the old ones land in the wrong place */const at=view.focus||view.shade||(game.me&&game.me.pos);if(at)aimSun(sun,at.x,AREA.on?Math.round(landY(at.x,at.z)/3)*3:0,at.z,sunDir());/* follows you on the ground, not up into a jump */else aimSun(sun,0,0,0,sunDir())}
 for(let i=floats.length-1;i>=0;i--){const f=floats[i];f.life-=dt;V.set(f.x,f.y+(1.2-f.life)*1.2,f.z).project(cam);f.d.style.left=(V.x*.5+.5)*gW()+'px';f.d.style.top=(-V.y*.5+.5)*gH()+'px';f.d.style.opacity=Math.min(1,f.life*2);if(f.life<=0){f.d.remove();floats.splice(i,1)}}
 if(game.mode!=='custom'&&!(view.chart&&game.mode==='title')){R.shadowMap.needsUpdate=fresh;/* always in the menu, where the camera glides close past people and it shows. every frame: at every other one, the shadow of anyone moving drops back and catches up, over and over */const back=clearShot();R.render(scene,cam);back()}/* the creator covers the screen with its own picture */if(game.snapQ){game.snapQ=false;capturePhoto()}sfxFlush()}
/* ---------- boot ---------- */
try{const so=screen.orientation as any;so&&so.lock&&so.lock('landscape').catch(()=>{})}catch(e){}
let booted=false;const boot=async()=>{if(booted)return;booted=true;await NET.init();await cloudSync();exploreInit();showTitle();hideLoad();loop()};
(document.fonts?document.fonts.ready:Promise.resolve()).then(boot);setTimeout(boot,2500);
