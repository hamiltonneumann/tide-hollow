// Clothes from the themed packs (hamilton 2026-12-21): the knight's armour and crown, and the cowboy's hat, vest, chaps
// and boots. Each function adds one piece to a character while buildChar (character.ts) puts it together.
import * as THREE from 'three';
import { tm, mesh, SPH } from '../render/materials';

const STEEL='#c3ccd8',MAIL='#8a94a3',GOLD='#ffc93c',LEATHER='#7a4a28';
const darker=(c: string,k=.8)=>'#'+new THREE.Color(c).multiplyScalar(k).getHexString();
const two=(c: string)=>new THREE.MeshToonMaterial({color:c,side:THREE.DoubleSide});
const box=(w: number,h: number,d: number)=>new THREE.BoxGeometry(w,h,d);
const add=(g: THREE.Object3D,geo: THREE.BufferGeometry,m: THREE.Material,x: number,y: number,z: number,cast=true)=>{const o=mesh(geo,m,cast);o.position.set(x,y,z);g.add(o);return o};
const ring=(g: THREE.Object3D,r: number,t: number,m: THREE.Material,y: number,cast=true)=>{const o=add(g,new THREE.TorusGeometry(r,t,8,26),m,0,y,0,cast);o.rotation.x=Math.PI/2;return o};

/* ---------- castle ---------- */
/** Steel chest under a cloth tabard in your top colour, with a gold shield on it and a wide belt. */
export function knightTop(g: THREE.Group,col: string){const st=tm(STEEL);
 add(g,new THREE.CylinderGeometry(.226,.262,.33,20),st,0,.58,0);ring(g,.13,.032,tm(MAIL),.785);
 for(const s of[0,Math.PI]){const t=add(g,new THREE.CylinderGeometry(.234,.292,.46,14,1,true,-.62,1.24),two(col),0,.535,0);t.rotation.y=s;const hem=add(g,new THREE.CylinderGeometry(.29,.296,.03,14,1,true,-.62,1.24),two(GOLD),0,.312,0,false);hem.rotation.y=s}
 const sh=new THREE.Shape();sh.moveTo(-.062,.06);sh.lineTo(.062,.06);sh.lineTo(.062,-.01);sh.quadraticCurveTo(.05,-.065,0,-.09);sh.quadraticCurveTo(-.05,-.065,-.062,-.01);
 const e=add(g,new THREE.ExtrudeGeometry(sh,{depth:.02,bevelEnabled:false}),tm(GOLD),0,.625,.243);e.rotation.x=-.1;const c=add(g,box(.02,.1,.01),tm(col),0,.618,.27,false);c.rotation.x=-.1;const c2=add(g,box(.085,.02,.01),tm(col),0,.632,.269,false);c2.rotation.x=-.1;
 ring(g,.268,.024,tm(LEATHER),.445);add(g,box(.07,.06,.03),tm(GOLD),0,.445,.285)}
export function knightArm(t: THREE.Group,s: number){const st=tm(STEEL),p=add(t,SPH,st,s*.022,.005,0);p.scale.set(.105,.09,.115);const r=add(t,new THREE.TorusGeometry(.088,.012,6,20),tm(GOLD),s*.02,-.045,0,false);r.rotation.x=Math.PI/2;
 const el=add(t,SPH,st,0,-.17,0);el.scale.set(.064,.05,.064);add(t,new THREE.CylinderGeometry(.06,.074,.11,12),st,0,-.262,0)}
export function knightLeg(p: THREE.Group){const st=tm(STEEL);add(p,new THREE.CylinderGeometry(.094,.106,.17,14),st,0,-.215,0);const k=add(p,SPH,st,0,-.13,.045);k.scale.set(.062,.058,.06);add(p,box(.012,.13,.02),tm(darker(STEEL)),0,-.225,.1,false)}
export function sabaton(sk: THREE.Group){const st=tm(STEEL),d=tm(darker(STEEL));add(sk,SPH,st,0,0,0).scale.set(.088,.07,.155);const so=add(sk,new THREE.CylinderGeometry(.088,.09,.026,18),tm('#4a4452'),0,-.045,.005);so.scale.set(1,1,1.78);
 for(let i=0;i<3;i++){const a=add(sk,new THREE.TorusGeometry(.076-i*.008,.01,6,14,Math.PI),d,0,-.02,.03+i*.036,false);a.scale.y=.95-i*.12}add(sk,new THREE.CylinderGeometry(.072,.08,.08,14),st,0,.055,-.035)}
/** A round steel helmet, open at the face, with a raised visor and a plume in your top colour. w, h, d are the head's half sizes. */
export function helm(shape: THREE.Group,col: string,w: number,h: number,d: number){const st=tm(STEEL),dk=tm(darker(STEEL)),gold=tm(GOLD),g=new THREE.Group();g.position.set(0,.13,-.02);g.rotation.x=-.05;shape.add(g);
 add(g,new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2),st,0,0,0).scale.set(w*1.13,h*1.2,d*1.17);
 const side=add(g,new THREE.CylinderGeometry(1.135,1.06,.42,30,1,true,.86,Math.PI*2-1.72),two(STEEL),0,-.2,0);side.scale.set(w,1,d*1.03);
 const rim=add(g,new THREE.CylinderGeometry(1.085,1.13,.05,30,1,true,.86,Math.PI*2-1.72),two(GOLD),0,-.41,0);rim.scale.set(w,1,d*1.03);
 for(const e of[-1,1]){const b=add(g,box(.035,.42,.035),gold,e*Math.sin(.86)*1.12*w,-.2,Math.cos(.86)*1.12*d*1.03,false);b.rotation.y=e*.86;add(g,SPH,gold,e*w*1.13,-.02,0,false).scale.setScalar(.05)}
 const band=add(g,new THREE.CylinderGeometry(1.15,1.15,.055,30,1,true,-.86,1.72),two(GOLD),0,0,0);band.scale.set(w,1,d*1.03);
 const v=new THREE.Group();v.position.set(0,.13,.02);v.rotation.x=-.42;g.add(v);const vz=add(v,new THREE.CylinderGeometry(1.17,1.17,.17,24,1,true,-.8,1.6),two(darker(STEEL,.92)),0,0,0);vz.scale.set(w,1,d*1.05);/* the visor, pushed up */
 for(const e of[-2,-1,0,1,2]){const a=e*.24,sl=add(v,box(.055,.028,.02),tm('#3a3446'),Math.sin(a)*w*1.175,0,Math.cos(a)*d*1.235,false);sl.rotation.y=a}
 const crest=add(g,new THREE.TorusGeometry(1,.03,6,24,Math.PI),dk,0,0,0,false);crest.scale.set(d*1.18,h*1.21,1);crest.rotation.y=Math.PI/2;
 const pl=new THREE.CatmullRomCurve3([new THREE.Vector3(0,h*1.18,.02),new THREE.Vector3(0,h*1.18+.24,-.05),new THREE.Vector3(0,h*1.18+.27,-.26),new THREE.Vector3(0,h*1.18+.08,-.46),new THREE.Vector3(0,h*.72,-.58)]),N=9;
 for(let i=0;i<=N;i++){const q=pl.getPoint(i/N),r=.055+Math.sin(i/N*Math.PI)*.055;add(g,SPH,tm(i%2?col:darker(col,.88)),q.x,q.y,q.z).scale.set(r*.8,r,r*1.1)}
 add(g,new THREE.CylinderGeometry(.035,.05,.08,10),gold,0,h*1.2,.02)}
/** A gold crown with five points and jewels. */
export function crown(shape: THREE.Group,h: number){const g=new THREE.Group(),gold=tm(GOLD);g.position.set(0,h*.86,-.02);g.rotation.x=-.06;shape.add(g);
 add(g,new THREE.CylinderGeometry(.3,.27,.13,30,1,true),two(GOLD),0,.04,0);ring(g,.272,.024,gold,-.025);
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2,x=Math.sin(a),z=Math.cos(a),c=add(g,new THREE.ConeGeometry(.075,.17,4),gold,x*.295,.17,z*.295);c.rotation.y=a;add(g,SPH,tm('#fff6e2'),x*.3,.265,z*.3).scale.setScalar(.034);add(g,SPH,tm(i%2?'#4d9bff':'#e8505b'),x*.295,.05,z*.295,false).scale.set(.035,.035,.035)}
 add(g,SPH,tm('#c8323c'),0,.04,0).scale.set(.26,.15,.26)}

/* ---------- cowboy ---------- */
export function cowboyHat(shape: THREE.Group,col: string,h: number){const g=new THREE.Group(),felt='#a8703f';g.position.set(0,h*.66,-.02);g.rotation.x=-.1;shape.add(g);
 const b=new THREE.CylinderGeometry(.78,.78,.035,36,4),p=b.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),k=Math.abs(x)/.78;p.setY(i,p.getY(i)+k*k*k*.3-Math.abs(z)/.78*.05);p.setX(i,x*(1-k*k*.1))}b.computeVertexNormals();add(g,b,tm(felt),0,0,0);
 const c=new THREE.CylinderGeometry(.33,.42,.36,28,5),q=c.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),t=(y+.18)/.36;q.setXYZ(i,x*(1-t*t*(z>0?.28:.06)),y-(t>.9?Math.max(0,1-Math.abs(x)*5.5)*.11:0),z)}c.computeVertexNormals();add(g,c,tm(felt),0,.18,0);
 const bd=add(g,new THREE.CylinderGeometry(.418,.432,.075,28,1,true),two(col),0,.055,0);bd.scale.x=.99;add(g,box(.09,.07,.02),tm(GOLD),0,.055,.43)}
/** An open leather vest over your shirt, a bandana, a star, a big buckle and a coiled lasso at the hip. */
export function cowboyTop(g: THREE.Group,col: string){const hide='#8a5a34',le=two(hide),star=new THREE.Shape();
 add(g,new THREE.CylinderGeometry(.222,.266,.37,22,1,true,.44,Math.PI*2-.88),le,0,.57,0);for(const e of[-1,1]){const l=add(g,box(.03,.36,.02),tm(darker(hide,.75)),e*Math.sin(.44)*.247,.57,Math.cos(.44)*.249,false);l.rotation.set(-.12,e*.44,0);const st=add(g,box(.09,.035,.3),tm(hide),e*.12,.79,0);st.rotation.z=-e*.18}
 const red=tm('#e8505b');ring(g,.125,.034,red,.795);const tri=new THREE.Shape();tri.moveTo(-.12,0);tri.lineTo(.12,0);tri.lineTo(0,-.14);const t=add(g,new THREE.ExtrudeGeometry(tri,{depth:.018,bevelEnabled:false}),red,0,.785,.17);t.rotation.x=-.5;
 for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,r=i%2?.022:.05;star[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}const s=add(g,new THREE.ExtrudeGeometry(star,{depth:.014,bevelEnabled:false}),tm(GOLD),.152,.65,.176);s.rotation.y=.7;
 for(const y of[.62,.54])add(g,SPH,tm(darker(col,.7)),0,y,.235,false).scale.setScalar(.014);
 ring(g,.256,.026,tm(LEATHER),.42);const bk=add(g,new THREE.CylinderGeometry(.05,.05,.025,18),tm(GOLD),0,.42,.278);bk.rotation.x=Math.PI/2;bk.scale.set(1.35,1,1);
 for(let i=0;i<3;i++){const r=add(g,new THREE.TorusGeometry(.085-i*.006,.013,6,22),tm(i%2?'#cda662':'#e3c07a'),.275+i*.014,.345,.03);r.rotation.y=Math.PI/2}}
export function cowboyArm(t: THREE.Group,col: string){add(t,new THREE.CylinderGeometry(.06,.062,.06,12),tm(darker(col)),0,-.285,0)}
export function chaps(p: THREE.Group,s: number){const hide='#8a5a34',c=add(p,new THREE.CylinderGeometry(.098,.132,.29,16,1,true),two(hide),0,-.16,0);c.name='';
 for(let i=0;i<5;i++){const f=add(p,box(.045,.02,.02),tm('#c08a50'),s*(.115+i*.006),-.06-i*.05,0,false);f.rotation.z=-s*.5}}
export function cowboyBoot(sk: THREE.Group,m: THREE.Material,col: string){const dk=tm(darker(col,.6)),gold=tm(GOLD);add(sk,SPH,m,0,-.002,.012).scale.set(.078,.06,.155);const toe=add(sk,new THREE.ConeGeometry(.055,.09,12),m,0,-.014,.155);toe.rotation.x=Math.PI/2;toe.scale.z=.7;
 add(sk,new THREE.CylinderGeometry(.086,.074,.13,14),m,0,.07,-.035);const r=add(sk,new THREE.TorusGeometry(.086,.012,6,18),dk,0,.133,-.035,false);r.rotation.x=Math.PI/2;add(sk,box(.09,.05,.05),dk,0,-.045,-.095);const so=add(sk,new THREE.CylinderGeometry(.074,.074,.018,16),dk,0,-.05,.05);so.scale.z=1.5;
 const sp=add(sk,new THREE.CylinderGeometry(.036,.036,.012,6),gold,0,.015,-.165);sp.rotation.z=Math.PI/2;add(sk,box(.014,.014,.06),gold,0,.015,-.13)}
