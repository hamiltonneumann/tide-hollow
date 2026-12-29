// Clothes from the themed packs (hamilton 2026-12-21): the knight's armour and crown, and the cowboy's hat, vest, chaps
// and boots, and the pirate's hats, eye patch, coat, sailor shirt and boots. Each function adds one piece to a character while buildChar (character.ts) puts it together.
import * as THREE from 'three';
import { tm, mesh, SPH } from '../render/materials';
import { headPt } from './heads';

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

/* ---------- pirate ---------- */
/** A captain's hat: the brim folded up at the front and back into two points, edged in gold, with a skull and a feather. */
export function captainHat(shape: THREE.Group,col: string,h: number){const g=new THREE.Group(),felt=darker(col,.42),gold=tm(GOLD),bone=tm('#fffaf0');g.position.set(0,h*.62,-.02);g.rotation.x=-.1;shape.add(g);
 add(g,new THREE.SphereGeometry(1,26,12,0,Math.PI*2,0,Math.PI/2),tm(felt),0,0,0).scale.set(.46,.36,.42);
 for(const s of[1,-1]){const N=24,P: number[]=[],I: number[]=[],top: THREE.Vector3[]=[];
  for(let i=0;i<=N;i++){const f=(i/N-.5)*Math.PI,x=.76*Math.sin(f),z=s*.47*Math.cos(f)**.8,H=.09+(s>0?.37:.3)*Math.cos(f)**1.5;P.push(x*.86,-.04,z*.92,x,H,z*1.12);top.push(new THREE.Vector3(x,H,z*1.12));if(i<N){const a=i*2;I.push(a,a+2,a+1,a+1,a+2,a+3)}}
  const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(P,3));b.setAttribute('uv',new THREE.Float32BufferAttribute(new Array((N+1)*4).fill(0),2));b.setIndex(I);b.computeVertexNormals();add(g,b,two(felt),0,0,0);
  add(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top),40,.024,6),gold,0,0,0,false)}
 const k=new THREE.Group();k.position.set(0,.2,.525);k.rotation.x=.1;g.add(k);for(const e of[-1,1]){const b=add(k,new THREE.CylinderGeometry(.014,.014,.25,6),bone,0,-.035,0,false);b.rotation.z=e*1.1;for(const f of[-1,1])add(k,SPH,bone,f*.115,-.035-e*f*.058,0,false).scale.setScalar(.024)}
 add(k,SPH,bone,0,.03,.01).scale.set(.085,.078,.04);add(k,box(.08,.05,.05),bone,0,-.04,.015,false);for(const e of[-1,1])add(k,SPH,tm('#2a1d22'),e*.033,.03,.043,false).scale.set(.023,.026,.014);
 const fe=new THREE.CatmullRomCurve3([new THREE.Vector3(.4,.1,.3),new THREE.Vector3(.5,.4,.12),new THREE.Vector3(.46,.56,-.16),new THREE.Vector3(.34,.5,-.42)]);for(let i=0;i<=8;i++){const q=fe.getPoint(i/8),r=.03+Math.sin(i/8*Math.PI)*.055;add(g,SPH,tm(i%2?col:darker(col,.88)),q.x,q.y,q.z,i<7).scale.set(r*.6,r,r*1.3)}}
/** The icon's bandana: a band across the brow in front of the ears, a row of big dots, and a two-loop knot at the side. */
export function bandana(shape: THREE.Group,race: string,col: string){const m=two(col),wt=tm('#fffaf0'),N=72,H=7,K=1.05,P: number[]=[],I: number[]=[];
 const at=(a: number,v: number)=>{const f=(1+Math.cos(a))/2;return headPt(race,a,(.98+.3*(1-f))-(race==='frog'?.85:.34+.02*f)*v,K+.035*Math.sin(v*Math.PI))};
 for(let i=0;i<=N;i++)for(let j=0;j<=H;j++){const p=at(i/N*Math.PI*2-Math.PI,j/H);P.push(p.x,p.y,p.z);if(i<N&&j<H){const q=i*(H+1)+j;I.push(q,q+H+1,q+1,q+1,q+H+1,q+H+2)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Array(P.length/3*2).fill(0),2));g.setIndex(I);g.computeVertexNormals();shape.add(mesh(g,m));
 for(let i=0;i<13;i++){const a=(i-6)*.42;const p=at(a,.5),d=add(shape,SPH,wt,p.x,p.y,p.z,false);d.scale.set(.042,.042,.008);const u=at(a+.02,.5).sub(p),v=at(a,.52).sub(p),n=new THREE.Vector3().crossVectors(u,v).normalize();if(n.dot(p)<0)n.negate();d.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n)}
 const b=headPt(race,1.62,1.12,K+.05);add(shape,SPH,tm(col),b.x,b.y,b.z).scale.set(.06,.06,.06);
 for(const[up,l]of[[.5,.15],[-.75,.13]]){const t=add(shape,SPH,tm(col),b.x+Math.cos(up)*l,b.y+Math.sin(up)*l,b.z);t.scale.set(l,.07,.05);t.rotation.z=up}}
/** A black patch over one eye, with its strap running round the head. */
export function eyePatch(shape: THREE.Group,race: string){const ink=tm('#2a2630'),fr=race==='frog',ea=fr?.51:.323,et=fr?1.25:race==='human'?1.555:1.49,s=fr?1.15:1,P: number[]=[],I: number[]=[],N=22;
 const c=headPt(race,ea,et,1.1);P.push(c.x,c.y,c.z);for(let r=1;r<=2;r++)for(let i=0;i<N;i++){const q=i/N*Math.PI*2,w=r/2*s,p=headPt(race,ea+Math.cos(q)*.235*w,et+(Math.sin(q)*.27+(Math.sin(q)<0?.05:0))*w,r===1?1.085:1.03);P.push(p.x,p.y,p.z)}
 for(let i=0;i<N;i++){const j=(i+1)%N;I.push(0,1+i,1+j,1+i,1+N+i,1+j,1+j,1+N+i,1+N+j)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Array(P.length/3*2).fill(0),2));g.setIndex(I);g.computeVertexNormals();shape.add(mesh(g,two('#2a2630')));
 const pts: THREE.Vector3[]=[];for(let i=0;i<40;i++){const a=i/40*Math.PI*2,q=Math.sin(ea-a);pts.push(headPt(race,a,et-.06-q*(q>0?.62:.1),1.035))}add(shape,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),80,.017,5,true),ink,0,0,0,false)}
/** A long captain's coat in your top colour, open over a frilled shirt, with gold trim, big buttons and a wide belt. */
export function pirateCoat(g: THREE.Group,col: string){const W=tm('#fffaf0'),gold=tm(GOLD),A=.5;add(g,new THREE.CylinderGeometry(.214,.254,.36,20),W,0,.58,0);ring(g,.125,.03,W,.795);
 for(let i=0;i<4;i++){const f=add(g,SPH,W,0,.75-i*.062,.205+i*.011);f.scale.set(.062-i*.006,.032,.03)}
 add(g,new THREE.CylinderGeometry(.232,.272,.36,24,1,true,A,Math.PI*2-A*2),two(col),0,.585,0);const sk=add(g,new THREE.CylinderGeometry(.272,.35,.25,24,1,true,A,Math.PI*2-A*2),two(col),0,.285,0);sk.name='';
 add(g,new THREE.TorusGeometry(.35,.014,6,30,Math.PI*2-A*2),gold,0,.16,0,false).rotation.set(Math.PI/2,0,Math.PI/2+A);
 for(const e of[-1,1]){const x=Math.sin(A)*e,z=Math.cos(A);for(const[r0,r1,y,l]of[[.234,.274,.585,.36],[.274,.352,.285,.25]]){const t=add(g,box(.03,l+.02,.02),gold,x*(r0+r1)/2,y,z*(r0+r1)/2,false);t.rotation.order='YXZ';t.rotation.set(-(r1-r0)/l,e*A,0)}
  const lp=add(g,box(.085,.2,.02),tm(darker(col,.8)),e*.155,.68,.185);lp.rotation.set(-.1,e*.72,e*.12);for(const y of[.62,.53])add(g,SPH,gold,e*.19,y,.185+(.62-y)*.12,false).scale.set(.022,.022,.014);const st=add(g,box(.12,.035,.26),gold,e*.2,.785,0);st.rotation.z=-e*.3}
 ring(g,.276,.028,tm('#3a2c34'),.42);add(g,box(.13,.1,.03),gold,0,.42,.297);add(g,box(.07,.045,.034),tm('#3a2c34'),0,.42,.3,false)}
export function pirateArm(t: THREE.Group,col: string){add(t,new THREE.CylinderGeometry(.064,.09,.11,14),tm(darker(col,.8)),0,-.235,0);const r=add(t,new THREE.TorusGeometry(.078,.011,6,20),tm(GOLD),0,-.185,0,false);r.rotation.x=Math.PI/2;const f=add(t,new THREE.TorusGeometry(.066,.022,6,14),tm('#fffaf0'),0,-.298,0);f.rotation.x=Math.PI/2}
/** A sailor's striped shirt, with a sash in your top colour. */
export function sailorTop(g: THREE.Group,col: string){const st=tm(col);add(g,new THREE.CylinderGeometry(.211,.251,.38,22),tm('#fffaf0'),0,.565,0);for(let i=0;i<4;i++)ring(g,.218+i*.0095,.0145,st,.71-i*.078,false).scale.z=1.6;ring(g,.13,.024,st,.785);
 ring(g,.252,.036,tm(darker(col,.8)),.415);for(const e of[0,1]){const t=add(g,box(.05,.17,.018),tm(darker(col,.8)),.15+e*.045,.31,.215-e*.018);t.rotation.set(-.1,.4,e?.25:-.05)}}
/** Tall sea boots with the top folded over and a gold buckle. */
export function seaBoot(sk: THREE.Group,m: THREE.Material,col: string){const dk=tm(darker(col,.62));add(sk,SPH,m,0,-.002,.02).scale.set(.083,.066,.155);const so=add(sk,new THREE.CylinderGeometry(.084,.086,.026,16),dk,0,-.05,.015);so.scale.z=1.75;
 add(sk,new THREE.CylinderGeometry(.09,.076,.13,14),m,0,.06,-.035);add(sk,new THREE.CylinderGeometry(.116,.1,.07,16),tm(darker(col,.8)),0,.125,-.035);add(sk,box(.17,.026,.16),dk,0,.03,.02,false);add(sk,box(.055,.045,.02),tm(GOLD),0,.035,.105,false)}

/* ---------- fisherman ---------- */
/** A soft bucket hat with a band, a couple of lures stuck in it. */
export function bucketHat(shape: THREE.Group,col: string,h: number){const g=new THREE.Group(),m=two(col),dk=tm(darker(col,.72));g.position.set(0,h*.6,-.02);g.rotation.x=-.08;shape.add(g);
 add(g,new THREE.CylinderGeometry(.36,.47,.3,26,1,true),m,0,.15,0);add(g,new THREE.SphereGeometry(1,26,8,0,Math.PI*2,0,Math.PI/2),m,0,.295,0).scale.set(.36,.07,.36);add(g,new THREE.CylinderGeometry(.475,.7,.17,30,1,true),m,0,-.055,0,false);
 ring(g,.462,.026,dk,.045);ring(g,.7,.016,dk,-.14,false);for(const[a,c]of[[.55,'#ff5d5d'],[.85,'#ffc93c']]as const){const l=add(g,SPH,tm(c),Math.sin(a)*.475,.075,Math.cos(a)*.475,false);l.scale.set(.03,.05,.03);l.rotation.z=.4}}
/** A fisherman's rain hat: a round crown and a brim that's long at the back. */
export function rainHat(shape: THREE.Group,col: string,h: number){const g=new THREE.Group(),m=two(col),dk=tm(darker(col,.8));g.position.set(0,h*.58,-.02);g.rotation.x=-.12;shape.add(g);
 add(g,new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2),m,0,.02,0).scale.set(.485,.42,.47);const b=new THREE.CylinderGeometry(.475,.68,.13,34,1,true),p=b.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)<0){const z=p.getZ(i),k=Math.max(0,-z/.68);p.setZ(i,z*(1+.32*k));p.setY(i,p.getY(i)-.13*k+.07*Math.max(0,z/.68))}b.computeVertexNormals();add(g,b,m,0,-.03,0,false);
 ring(g,.482,.018,dk,.03);for(let i=0;i<2;i++)add(g,new THREE.TorusGeometry(1,.02,5,24,Math.PI),dk,0,.03,0,false).scale.set(.488,.415,1);const s=g.children[g.children.length-1];s.rotation.y=Math.PI/2;s.scale.set(.472,.415,1)}
/** A long raincoat in your top colour with a flap, toggles and big pockets. */
export function raincoat(g: THREE.Group,col: string){const m=tm(col),dk=tm(darker(col,.8)),W=tm('#fffaf0');add(g,new THREE.CylinderGeometry(.22,.268,.37,24),m,0,.575,0);const sk=add(g,new THREE.CylinderGeometry(.268,.325,.2,24,1,true),two(col),0,.3,0);sk.name='';ring(g,.325,.015,dk,.205,false);
 const c=add(g,new THREE.CylinderGeometry(.13,.215,.09,20),dk,0,.785,0);c.name='';const f=add(g,box(.09,.5,.02),dk,0,.52,.262);f.rotation.x=-.16;for(let i=0;i<4;i++){const y=.7-i*.115,z=.236+i*.0185;const t=add(g,new THREE.CylinderGeometry(.013,.013,.09,8),tm('#8b5a3c'),0,y,z+.028,false);t.rotation.z=Math.PI/2;add(g,SPH,W,.055,y,z+.018,false).scale.set(.014,.014,.01)}
 for(const e of[-1,1]){const p=add(g,box(.13,.1,.025),dk,e*.165,.36,.245);p.rotation.y=e*.58;p.rotation.x=-.12;const l=add(g,box(.14,.035,.03),m,e*.168,.41,.243,false);l.rotation.y=e*.58}}
export function raincoatArm(t: THREE.Group,col: string){const m=tm(col);add(t,new THREE.CylinderGeometry(.064,.092,.16,14),m,0,-.2,0);const r=add(t,new THREE.TorusGeometry(.088,.012,6,20),tm(darker(col,.8)),0,-.278,0,false);r.rotation.x=Math.PI/2}
/** Chest waders: rubber trousers held up by braces, worn over your shirt. */
export function waderBib(g: THREE.Group,col: string){const m=tm(col),dk=tm(darker(col,.7));add(g,new THREE.CylinderGeometry(.236,.262,.24,24),m,0,.475,0);add(g,SPH,m,0,.37,0).scale.set(.258,.09,.235);const b=add(g,box(.22,.14,.02),m,0,.62,.212);b.rotation.x=-.1;ring(g,.24,.014,dk,.59,false);
 for(const e of[-1,1]){const s=add(g,box(.04,.3,.02),dk,e*.1,.7,.18,false);s.rotation.x=-.5;const k=add(g,box(.04,.34,.02),dk,e*.1,.68,-.2,false);k.rotation.x=.3;add(g,box(.04,.02,.26),dk,e*.1,.815,-.01,false);add(g,SPH,tm(GOLD),e*.085,.66,.226,false).scale.set(.018,.018,.012)}
 const p=add(g,box(.12,.085,.02),dk,0,.58,.232,false);p.rotation.x=-.1}
export function waderLeg(p: THREE.Group,col: string){add(p,new THREE.CylinderGeometry(.104,.122,.3,16),tm(col),0,-.15,0);const r=add(p,new THREE.TorusGeometry(.12,.012,6,18),tm(darker(col,.7)),0,-.29,0,false);r.rotation.x=Math.PI/2}
/** Plain, shiny rubber boots with a light band at the top. */
export function rubberBoot(sk: THREE.Group,m: THREE.Material,col: string){add(sk,SPH,m,0,0,.022).scale.set(.084,.068,.152);add(sk,new THREE.CylinderGeometry(.092,.08,.17,16),m,0,.075,-.035);const r=add(sk,new THREE.TorusGeometry(.092,.017,7,20),tm('#fffaf0'),0,.158,-.035);r.rotation.x=Math.PI/2;const so=add(sk,new THREE.CylinderGeometry(.086,.088,.028,16),tm(darker(col,.6)),0,-.05,.015);so.scale.z=1.75;add(sk,SPH,tm('#ffffff'),.035,.045,.1,false).scale.set(.014,.01,.026)}
