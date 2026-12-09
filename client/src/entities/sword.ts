// The sword every islander carries: its model, where it rests (in a sheath across the back, or in the right hand),
// and the key poses of every sword move. Moves are short and sharp, in the anime way: a tiny wind-up, a strike that
// lands within a frame or two, a frozen beat on the follow-through, then a quick return to guard. No spins.
import * as THREE from 'three';
import { tm, mesh, SPH } from '../render/materials';
import { lerp } from '../core/util';

/** The sword: the grip is at the origin (where the hand holds it) and the blade points along +z. */
export function swordMesh(){const g=new THREE.Group(),steel=tm('#e9eef5'),edge=tm('#aab6c4'),gold=tm('#ffc93c'),wrap=tm('#5a3446');
 const grip=mesh(new THREE.CylinderGeometry(.026,.03,.2,8),wrap);grip.rotation.x=Math.PI/2;grip.position.z=.02;g.add(grip);
 const pom=mesh(SPH,gold);pom.scale.setScalar(.042);pom.position.z=-.1;g.add(pom);
 const guard=mesh(new THREE.BoxGeometry(.24,.045,.05),gold);guard.position.z=.13;g.add(guard);
 const blade=mesh(new THREE.BoxGeometry(.075,.018,.66),steel);blade.position.z=.48;g.add(blade);
 const fuller=mesh(new THREE.BoxGeometry(.018,.024,.48),edge,false);fuller.position.z=.43;g.add(fuller);
 const tg=new THREE.ConeGeometry(.053,.14,4);tg.rotateY(Math.PI/4);tg.scale(1,1,.24);tg.rotateX(Math.PI/2);/* a flat point */
 const tip=mesh(tg,steel);tip.position.z=.88;g.add(tip);
 const end=new THREE.Object3D();end.position.z=.9;g.add(end);g.userData.tip=end;return g}

/** Builds the sheath on a character's back with the sword in it. The hilt sits up by the right shoulder. */
export function swordOnBack(lower: THREE.Object3D,pack: boolean){const back=new THREE.Group();
 back.position.set(-.2,.98,pack?-.4:-.3);back.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(.42,-.66,-.04).normalize());
 const sh=mesh(new THREE.BoxGeometry(.11,.045,.7),tm('#6b4630'));sh.position.z=.5;back.add(sh);
 const cap=mesh(new THREE.BoxGeometry(.12,.05,.08),tm('#ffc93c'));cap.position.z=.86;back.add(cap);
 const mouth=mesh(new THREE.BoxGeometry(.13,.055,.05),tm('#ffc93c'));mouth.position.z=.16;back.add(mouth);
 lower.add(back);const sword=swordMesh();back.add(sword);return{back,sword}}

/** Puts the sword in the right hand, or back in its sheath. */
export function swordToHand(c: any){if(!c.sword)return;const g=c.grip?c.grip[0]:c.arms[0];g.add(c.sword);c.sword.position.set(0,c.handY||-.36,0);c.sword.rotation.set(0,0,0);c.sword.scale.setScalar(1.2);c.swIn=true}
export function swordToBack(c: any){if(!c.sword||!c.swBack)return;c.swBack.add(c.sword);c.sword.position.set(0,0,0);c.sword.rotation.set(0,0,0);c.sword.scale.setScalar(1);c.swIn=false}

/* A pose: [right arm lift, right arm turn, right arm out, left arm lift, left arm out, body turn, body tilt, body height, wrist, right leg, left leg].
   Lift raises the arm forward: -1.57 is straight ahead, about -3.2 straight up. Turn swings it around the shoulder: negative out to
   the right, positive across the body. The wrist angles the blade: 1.57 carries it straight on from the arm, less tips it up. */
export type Pose=number[];
const H=Math.PI/2;
const G: Pose=[-1.1,.3,0,-.5,.3,-.2,.06,-.04,.58,.25,-.2];/* guard: blade up and forward, knees soft */
const RUN: Pose=[.6,-.2,0,-.2,.3,0,0,0,2.0,0,0];/* running: blade trails low behind */
const R0: Pose=[0,0,0,0,0,0,0,0,0,0,0];/* empty-handed rest */
const W1: Pose=[-1.45,-1.9,0,-.7,.25,-.6,.02,-.07,H,.3,-.3],S1: Pose=[-1.5,1.15,0,-.2,.35,.75,.12,-.1,H,-.3,.45],S1b: Pose=[-1.5,1.25,0,-.2,.37,.8,.13,-.11,H,-.3,.45];/* right to left, flat */
const W2: Pose=[-1.1,1.3,0,-.6,.3,.6,.04,-.1,H,-.2,.3],S2: Pose=[-2.15,-1.5,0,-.4,.3,-.7,-.05,.02,H,.4,-.3],S2b: Pose=[-2.2,-1.6,0,-.4,.32,-.75,-.06,.02,H,.4,-.3];/* rising backhand, left to right */
const W3: Pose=[-3.3,.25,0,-3.3,-.25,-.05,-.2,.03,.68,-.2,.1],S3: Pose=[-1.2,.25,0,-1.2,-.3,0,.38,-.14,1.81,.55,-.55],S3b: Pose=[-1.18,.25,0,-1.18,-.3,0,.4,-.16,1.81,.55,-.55];/* two-handed overhead chop */
const REACH: Pose=[-3.3,0,-.1,-.3,.2,-.3,-.04,0,1.2,0,0];/* hand over the right shoulder to the hilt */
const FLOUR: Pose=[-1.6,-1.2,0,-.4,.4,.3,.05,-.06,H+.3,.2,-.1];/* blade out to the side */
const HURT: Pose=[-.5,-.4,0,-.7,.9,.3,-.35,-.06,.8,.2,-.3];
const BLOCK: Pose=[-2.0,.95,0,-1.9,-.45,-.35,-.06,-.06,H,.3,-.3];/* guard up: blade across in front of the face */
const TIRED: Pose=[.1,.1,0,.1,.2,0,.32,-.1,.95,.35,-.25];/* exhausted: bent over, blade low */

/* Each move: its length, when the blade lands (or the sword changes hands), and keyframes [time, pose, ease].
   null is the pose the move starts from (guard with the sword out, rest without). Eases: sm smooth, snap (lands at once), lin. */
type Key=[number,Pose|null,string?,number?];
export interface SwordMove{d:number;hit:number;k:Key[];trail?:[number,number]}
/* enemy swings: a wind-up, a short trembling hold that tells you it's coming, then the same snap as yours. Combo swings skip the hold. */
const ENEMY=(W: Pose,S: Pose,Sb: Pose,wu: number,hold: number): SwordMove=>{const h=wu+hold+.035;return{d:h+.3,hit:h,k:[[0,null],[wu,W,'sm'],[wu+hold,W,'lin',hold?1:0],[h,S,'snap'],[h+.13,Sb,'lin'],[h+.3,G,'sm']],trail:[h-.04,h+.08]}};
export const SW: Record<string,SwordMove>={
 sw1:{d:.3,hit:.065,k:[[0,null],[.03,W1,'sm'],[.065,S1,'snap'],[.17,S1b,'lin'],[.3,G,'sm']],trail:[.03,.12]},
 sw2:{d:.3,hit:.065,k:[[0,null],[.03,W2,'sm'],[.065,S2,'snap'],[.17,S2b,'lin'],[.3,G,'sm']],trail:[.03,.12]},
 sw3:{d:.38,hit:.08,k:[[0,null],[.04,W3,'sm'],[.08,S3,'snap'],[.22,S3b,'lin'],[.38,G,'sm']],trail:[.04,.14]},
 esw1:ENEMY(W1,S1,S1b,.2,.1),esw2:ENEMY(W2,S2,S2b,.2,.1),ec1:ENEMY(W1,S1,S1b,.09,0),ec2:ENEMY(W2,S2,S2b,.09,0),
 draw:{d:.42,hit:.13,k:[[0,null],[.12,REACH,'sm'],[.14,REACH,'lin'],[.22,FLOUR,'snap'],[.3,FLOUR,'lin'],[.42,G,'sm']]},
 sheathe:{d:.4,hit:.2,k:[[0,null],[.1,FLOUR,'sm'],[.18,REACH,'snap'],[.24,REACH,'lin'],[.4,R0,'sm']]},
 hurt:{d:.32,hit:0,k:[[0,null],[.04,HURT,'snap'],[.32,null,'sm']]},
 eblk:{d:.95,hit:0,k:[[0,null],[.05,BLOCK,'snap'],[.85,BLOCK,'lin'],[.95,G,'sm']]}};
const EASE: Record<string,(u: number)=>number>={sm:u=>u*u*(3-2*u),snap:u=>1-(1-u)**5,lin:u=>u};
const N=11,OUT: Pose=new Array(N).fill(0);
/** The pose of move k at time t; base is the pose it starts from. shake is set during a held wind-up. */
export function swordPose(k: string,t: number,base: Pose){const m=SW[k],K=m.k;let i=0;while(i<K.length-2&&t>=K[i+1][0])i++;
 const a=K[i],b=K[i+1],u=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0]||1))),e=EASE[b[2]||'sm'](u),pa=a[1]||base,pb=b[1]||base;
 for(let j=0;j<N;j++)OUT[j]=lerp(pa[j],pb[j],e);if(b[3]){OUT[0]+=Math.sin(t*95)*.03;OUT[5]+=Math.sin(t*80)*.015}/* a trembling held wind-up tells you a strike is coming */
 return OUT}
/** The stance with the sword out: guard when standing, blade trailing when running (w = how much you're running), bent over when exhausted. */
export function swordStance(w: number,tired: number){for(let j=0;j<N;j++)OUT[j]=lerp(lerp(G[j],RUN[j],w),TIRED[j],tired);return OUT}
export const restPose=(drawn: boolean)=>drawn?G:R0;
