// Heads for the character creator (hamilton 2026-12-21): a human with hair, or one of nine animals with ears (or a
// comb), a snout or beak with a nose and mouth, a pattern printed on the head, and the printed eyes everyone shares.
// Built from the same soft toy head as everyone else, so every islander keeps one cosy, rounded look.
import * as THREE from 'three';
import { tm, SPH, mesh } from '../render/materials';
import { toyG, FACEG, buildHair, sgn, TW, TH, TD, EXX, EXY, EXZ } from './character';
import { raceOf, colsOf } from './species';
import type { RaceDef } from './species';
import { mulberry } from '../core/util';

const INK='#21141f';
const mix=(a: string,b: string,t: number)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),t).getHexString();
const dark=(a: string,k=.72)=>'#'+new THREE.Color(a).multiplyScalar(k).getHexString();

/* ---------- the printed face: eyes (10 styles), blush, and for humans and frogs the mouth ---------- */
const FT: Record<string, THREE.CanvasTexture>={};
export interface FaceOpts { eyes: number; mouth: number; mode: 'human'|'frog'|'animal'; kind?: string; mad?: boolean }
/** Draws one eye in style s at X (side sd: -1 left, 1 right), at height ey, r times the usual size. */
function eye(x: CanvasRenderingContext2D,X: number,ey: number,s: number,sd: number,r: number){
 const ell=(cx: number,cy: number,rx: number,ry: number,f: string,rot=0)=>{x.beginPath();x.ellipse(cx,cy,rx,ry,rot,0,Math.PI*2);x.fillStyle=f;x.fill()};
 const W='#fff';
 if(s===1){ell(X,ey+4,15*r,17*r,INK);ell(X+5,ey-3,5,5,W)}
 else if(s===2){ell(X,ey,28*r,35*r,INK);ell(X+9,ey-11,11,12,W);ell(X-9,ey+13,6,6,W);
  x.fillStyle=W;x.beginPath();const sx=X-13,sy=ey-17,k=7;x.moveTo(sx,sy-k);x.quadraticCurveTo(sx,sy,sx+k,sy);x.quadraticCurveTo(sx,sy,sx,sy+k);x.quadraticCurveTo(sx,sy,sx-k,sy);x.quadraticCurveTo(sx,sy,sx,sy-k);x.fill()}
 else if(s===3){x.save();x.beginPath();x.rect(X-40,ey-6,80,70);x.clip();ell(X,ey+2,24*r,30*r,INK);ell(X+7,ey+4,6,6,W);x.restore();x.strokeStyle=INK;x.lineWidth=10;x.beginPath();x.moveTo(X-29,ey-4);x.quadraticCurveTo(X,ey-12,X+29,ey-4);x.stroke()}
 else if(s===4){ell(X,ey,24*r,34*r,INK);ell(X+8,ey-12,8,9,W);ell(X-7,ey+12,4,4,W);x.strokeStyle=INK;x.lineWidth=8;
  for(const[a,b,c,d]of[[19,-22,40,-44],[8,-31,18,-54],[-4,-34,-6,-56]]){x.beginPath();x.moveTo(X+sd*a,ey+b);x.quadraticCurveTo(X+sd*(a+(c-a)*.35),ey+b+(d-b)*.6,X+sd*c,ey+d);x.stroke()}}
 else if(s===5){ell(X,ey,31*r,31*r,W);x.strokeStyle=INK;x.lineWidth=7;x.beginPath();x.ellipse(X,ey,31*r,31*r,0,0,Math.PI*2);x.stroke();ell(X-sd*3,ey+3,16*r,18*r,INK);ell(X+2,ey-4,6,6,W)}
 else if(s===6){x.strokeStyle=INK;x.lineWidth=14;x.beginPath();x.moveTo(X-25,ey+10);x.quadraticCurveTo(X,ey-32,X+25,ey+10);x.stroke()}
 else if(s===7){ell(X,ey+2,29*r,21*r,INK);ell(X+9,ey-5,8,6,W);ell(X-10,ey+8,4,3,W)}
 else if(s===8){ell(X,ey,15*r,31*r,INK,sd*.12);ell(X+4,ey-13,6,8,W)}
 else if(s===9){ell(X,ey,25*r,33*r,INK);x.fillStyle=W;x.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?4.5:11;x.lineTo(X+6+Math.cos(a)*rr,ey-9+Math.sin(a)*rr)}x.closePath();x.fill();ell(X-8,ey+14,4,4,W)}
 else{ell(X,ey,24*r,34*r,INK);ell(X+8,ey-12,8,9,W);ell(X-7,ey+12,4,4,W)}}
/** The mouth for a human (6 styles) or a frog (6 wide ones), or the expression's own when it has one. */
function mouth(x: CanvasRenderingContext2D,cx: number,my: number,s: number,frog: boolean,kind: string,mad: boolean){
 const ell=(X: number,Y: number,rx: number,ry: number,f: string)=>{x.beginPath();x.ellipse(X,Y,rx,ry,0,0,Math.PI*2);x.fillStyle=f;x.fill()};
 x.strokeStyle=INK;x.lineWidth=9;const W=frog?1.7:1,RED='#7a2238',TONGUE='#ff7a95';
 if(kind==='grin'||kind==='happy'){const w=42*W;x.beginPath();x.moveTo(cx-w,my-16);x.quadraticCurveTo(cx,my-8,cx+w,my-16);x.quadraticCurveTo(cx,my+44,cx-w,my-16);x.fillStyle=RED;x.fill();x.stroke();if(!frog){x.fillStyle='#fff';x.fillRect(cx-26,my-12,52,9)}return}
 if(kind==='sleep'||kind==='wow'){const k=kind==='wow';ell(cx,my-8,k?17:11,k?21:12,RED);x.beginPath();x.ellipse(cx,my-8,k?17:11,k?21:12,0,0,Math.PI*2);x.stroke();return}
 if(kind==='meh'){x.beginPath();x.moveTo(cx-24*W,my-10);x.lineTo(cx+24*W,my-10);x.stroke();return}
 if(kind==='oops'){x.beginPath();x.moveTo(cx-34,my-6);for(let i=1;i<=4;i++)x.quadraticCurveTo(cx-34+i*17-8.5,my-6+(i%2?-12:12),cx-34+i*17,my-6);x.stroke();return}
 if(mad){x.beginPath();x.arc(cx,my+18,30,Math.PI*1.2,Math.PI*1.8);x.stroke();return}
 const smile=(r: number)=>{x.beginPath();x.arc(cx,my-26-(r-34)*.55,r,Math.PI*.2,Math.PI*.8);x.stroke()};
 const st=(frog?['wide','grin','small','tongue','kitty','o']:['small','kitty','grin','o','smirk','tongue'])[s]||'small';
 if(st==='grin'){const w=(frog?34:42);x.beginPath();x.moveTo(cx-w,my-16);x.quadraticCurveTo(cx,my-8,cx+w,my-16);x.quadraticCurveTo(cx,my+44,cx-w,my-16);x.fillStyle=RED;x.fill();x.stroke();if(!frog){x.fillStyle='#fff';x.fillRect(cx-26,my-12,52,9)}}
 else if(st==='kitty'){for(const sd of[-1,1]){x.beginPath();x.arc(cx+sd*14*W,my-24,14*W,Math.PI*.12,Math.PI*.88);x.stroke()}}
 else if(st==='o'){ell(cx,my-10,12,13,RED);x.beginPath();x.ellipse(cx,my-10,12,13,0,0,Math.PI*2);x.stroke()}
 else if(st==='smirk'){x.beginPath();x.moveTo(cx-30,my-16);x.quadraticCurveTo(cx+4,my+2,cx+32,my-28);x.stroke()}
 else if(st==='tongue'){smile(frog?62:34);x.beginPath();x.ellipse(cx+6,my-1,13,12,0,0,Math.PI);x.fillStyle=TONGUE;x.fill();x.lineWidth=6;x.stroke()}
 else smile(st==='wide'?64:34)}
export function faceTex2(o: FaceOpts){const kind=o.kind||'n',key=[o.eyes,o.mouth,o.mode,kind,o.mad?1:0].join('|');if(FT[key])return FT[key];
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d')!;x.lineCap=x.lineJoin='round';
 const cx=256,ex=o.mode==='frog'?104:92,ey=o.mode==='human'?286:o.mode==='frog'?262:268;
 const ell=(X: number,Y: number,rx: number,ry: number,f: string)=>{x.beginPath();x.ellipse(X,Y,rx,ry,0,0,Math.PI*2);x.fillStyle=f;x.fill()};
 ell(cx-150,ey+64,40,22,kind==='oops'?'#ff8fa899':'#ff8fa866');ell(cx+150,ey+64,40,22,kind==='oops'?'#ff8fa899':'#ff8fa866');
 const arcEye=(X: number,up: boolean)=>{x.strokeStyle=INK;x.lineWidth=13;x.beginPath();if(up){x.moveTo(X-24,ey+8);x.quadraticCurveTo(X,ey-30,X+24,ey+8)}else{x.moveTo(X-24,ey-4);x.quadraticCurveTo(X,ey+26,X+24,ey-4)}x.stroke()};
 for(const sd of[-1,1]){const X=cx+sd*ex;
  if(kind==='happy'||kind==='soft')arcEye(X,true);
  else if(kind==='sleep')arcEye(X,false);
  else if(kind==='oops'){x.strokeStyle=INK;x.lineWidth=12;x.beginPath();x.moveTo(X-sd*22,ey-20);x.lineTo(X+sd*20,ey);x.lineTo(X-sd*22,ey+20);x.stroke()}
  else if(kind==='meh'){x.save();x.beginPath();x.rect(X-40,ey-4,80,60);x.clip();ell(X,ey,24,34,INK);ell(X-7,ey+12,4,4,'#fff');x.restore();x.strokeStyle=INK;x.lineWidth=9;x.beginPath();x.moveTo(X-28,ey-4);x.lineTo(X+28,ey-4);x.stroke()}
  else eye(x,X,ey,o.eyes,sd,kind==='wow'?1.12:1);
  if(o.mad){x.strokeStyle=INK;x.lineWidth=20;x.beginPath();x.moveTo(X+sd*42,ey-82);x.lineTo(X-sd*30,ey-50);x.stroke()}}
 if(o.mode==='human'){ell(cx,340,13,9,'#00000022');mouth(x,cx,396,o.mouth,false,kind,!!o.mad)}
 else if(o.mode==='frog'){for(const sd of[-1,1])ell(cx+sd*16,322,5,4,'#21141f88');mouth(x,cx,384,o.mouth,true,kind,!!o.mad)}
 const t=new THREE.CanvasTexture(c);t.anisotropy=4;return FT[key]=t}

/* ---------- patterns, printed on the head (a 512x256 wrap-around map; the front of the face is at x=128) ---------- */
const PT: Record<string, THREE.MeshToonMaterial>={};
/** What a pattern changes besides the print: the snout, the hands and the ears. */
export function patternFx(a: any){const R=raceOf(a.race),[c0,c1]=colsOf(a),pk=R.patterns.length?R.patterns[a.pattern|0].k:'plain';
 const pts=dark(c0,.55),base=pk==='darkface'?dark(c0,.5):c0;
 const muzzle=pk==='muzzle'||pk==='tux'||pk==='cheeks'?c1:pk==='points'?pts:mix(base,'#ffffff',.3);
 const hands=pk==='socks'||pk==='tux'?c1:pk==='points'?pts:c0;
 const ears=pk==='points'||pk==='darkears'?(pk==='points'?pts:dark(c0,.6)):base;
 return{pk,base,muzzle,hands,ears}}
function headMat(a: any){const R=raceOf(a.race),[c0,c1,c2]=colsOf(a),fx=patternFx(a),pk=fx.pk;
 if(pk==='plain'||pk==='socks'||pk==='darkears')return tm(fx.base);
 const key=[R.k,pk,c0,c1,c2].join('|');if(PT[key])return PT[key];
 const cv=document.createElement('canvas');cv.width=512;cv.height=256;const x=cv.getContext('2d')!,F=128,EY=121,r=mulberry(R.k.length*131+(a.pattern|0)*17);
 x.fillStyle=fx.base;x.fillRect(0,0,512,256);
 const blob=(X: number,Y: number,rx: number,ry: number,col: string,rot=0)=>{x.fillStyle=col;for(const o of[-512,0,512]){x.beginPath();x.ellipse(X+o,Y,rx,ry,rot,0,Math.PI*2);x.fill()}};
 const nearFace=(X: number,Y: number)=>Math.abs(Math.abs(X-F)-26)<24&&Math.abs(Y-EY)<26||Math.abs(X-F)<30&&Y>140&&Y<185;/* the eyes, and the snout */
 const lum=(c: string)=>{const q=new THREE.Color(c);return q.r*.3+q.g*.59+q.b*.11};
 const scatter=(n: number,r0: number,r1: number,col: string,y0=26,y1=228,avoid=true)=>{let k=0;for(let i=0;i<n*6&&k<n;i++){const X=i%3?F+(r()-.5)*190:r()*512,Y=y0+r()*(y1-y0);if(avoid&&nearFace(X,Y))continue;blob(X,Y,r0+r()*(r1-r0),(r0+r()*(r1-r0))*.85,col,r()*3);k++}};
 const stripes=(col: string)=>{x.strokeStyle=col;x.lineCap='round';x.lineWidth=9;
  for(const d of[-12,0,12]){x.beginPath();x.moveTo(F+d,52);x.lineTo(F+d*.8,90-Math.abs(d)*.8);x.stroke()}
  for(const sd of[-1,1])for(const[dx,y]of[[62,96],[74,122],[66,148],[110,104],[118,134]]){x.beginPath();x.moveTo(F+sd*(dx-12),y-6);x.quadraticCurveTo(F+sd*dx,y+4,F+sd*(dx+14),y-2);x.stroke()}
  for(const d of[-40,-20,0,20,40]){x.beginPath();x.moveTo(F+256+d,30);x.quadraticCurveTo(F+256+d+8,80,F+256+d,120);x.stroke()}};
 if(pk==='muzzle')blob(F,166,44,28,c1);
 else if(pk==='tux'){blob(F,172,66,44,c1);x.fillStyle=c1;x.fillRect(0,200,512,56);blob(F,108,9,40,c1)}
 else if(pk==='blaze'){x.fillStyle=c1;x.beginPath();x.moveTo(F-7,40);x.lineTo(F+7,40);x.lineTo(F+9,150);x.lineTo(F-9,150);x.closePath();x.fill();blob(F,40,7,7,c1);if(R.k!=='mouse')blob(F,158,15,12,c1)}
 else if(pk==='star')blob(F,92,12,10,c1,.785);
 else if(pk==='patch')blob(F+26,EY+2,25,23,c1==='#ffffff'?dark(c0):(R.k==='cat'?dark(c0,.55):c1));
 else if(pk==='panda'){for(const sd of[-1,1])blob(F+sd*26,EY+4,20,25,c1,sd*.45)}
 else if(pk==='mask')blob(F,EY+2,58,15,dark(c0,.72));
 else if(pk==='spots')scatter(R.k==='dog'?16:11,7,14,R.k==='dog'||R.k==='frog'?(lum(c0)>.5?'#3a3036':c1):c1);
 else if(pk==='pinto')scatter(5,24,40,c1);
 else if(pk==='dapple')scatter(40,4,8,mix(fx.base,c1,.7),20,236,false);
 else if(pk==='freckles'){for(const sd of[-1,1])for(const[dx,dy]of[[34,150],[44,144],[48,156],[38,160],[54,150]])blob(F+sd*dx,dy,2.8,2.6,dark(fx.base,.62))}
 else if(pk==='tabby')stripes(dark(c0,.68));
 else if(pk==='cap'){x.fillStyle=c1;x.beginPath();x.moveTo(0,0);x.lineTo(512,0);x.lineTo(512,60);for(let X=512;X>=0;X-=32)x.quadraticCurveTo(X-16,72,X-32,60);x.closePath();x.fill()}
 else if(pk==='split'){x.fillStyle=c1;x.fillRect(F,0,256,256);blob(F,110,10,60,c1)}
 else if(pk==='calico'){const pa=lum(c0)>.6?'#e8893a':c1;blob(F-36,74,30,26,pa,.4);blob(F+44,120,24,32,dark(c0,.42),-.3);blob(F+150,60,40,34,pa);blob(F+250,140,44,40,dark(c0,.42));blob(F-120,150,36,30,pa);blob(F+300,50,30,26,pa)}
 else if(pk==='points'){const g=x.createRadialGradient(F,162,6,F,162,58);g.addColorStop(0,fx.muzzle);g.addColorStop(.6,fx.muzzle);g.addColorStop(1,fx.base);x.fillStyle=g;x.fillRect(F-70,100,140,110)}
 else if(pk==='cheeks'){if(R.k==='chicken'){for(const sd of[-1,1])blob(F+sd*40,146,11,9,c2)}else for(const sd of[-1,1])blob(F+sd*24,162,26,21,c1)}
 else if(pk==='moon'){blob(F,90,15,12,c1);blob(F,84,13,10,fx.base)}
 else if(pk==='belly'){blob(F,206,120,54,c1);x.fillStyle=c1;x.fillRect(0,224,512,32)}
 else if(pk==='speckle')scatter(60,2,4,c1,10,240,false);
 else if(pk==='barred'){x.fillStyle=c1;for(let y=36;y<236;y+=24)x.fillRect(0,y,512,8)}
 else if(pk==='laced'){x.strokeStyle=c1;x.lineWidth=5;for(let row=0,y=34;y<240;y+=22,row++)for(let X=(row%2)*14;X<540;X+=28){x.beginPath();x.arc(X,y,13,0,Math.PI);x.stroke()}}
 const t=new THREE.CanvasTexture(cv);t.anisotropy=4;return PT[key]=new THREE.MeshToonMaterial({map:t})}


/* ---------- head shapes: every animal its own (hamilton 2026-12-21) ----------
 * Each starts from the soft toy head and is pushed into shape: a cat's wide cheeks, a dog's rounded brow and
 * snout, a rabbit's tall egg, a horse's long face, a sheep's round puff, a mouse's pear with a pointed nose,
 * a frog's wide flat top, a bear's big round cheeks and a chicken's tall egg. The printed face, the ears and
 * the snout are all placed on the shaped head, so they sit on it whatever it looks like. */
const sm=(t: number)=>t<=0?0:t>=1?1:t*t*(3-2*t);
type Shape=(p: THREE.Vector3,x: number,y: number,z: number,k: number)=>void;
const SHAPES: Record<string, Shape>={
 cat:(p,x,y,z,k)=>{p.x*=1.07+.16*sm((.15-y)/.75);p.y*=y>0?.9:.98;p.z*=.96},
 dog:(p,x,y,z,k)=>{p.x*=.97;p.y*=y>0?1.06:1;p.z+=k*.11*sm(z)*sm((.25-y)/.7)},
 rabbit:(p,x,y,z,k)=>{p.y*=1.1;p.x*=1-.16*sm(y)+.07*sm(-y)},
 horse:(p,x,y,z,k)=>{p.y*=1.12;p.x*=.86-.06*sm(y);p.z+=k*.2*sm(z*1.15)*sm((.15-y)/.8);p.y-=k*.05*sm(z)*sm(-y)},
 sheep:(p,x,y,z,k)=>{p.lerp(new THREE.Vector3(x*.47*k,y*.45*k,z*.45*k),.55);p.x*=.95},
 mouse:(p,x,y,z,k)=>{p.x*=1-.2*sm(y)+.1*sm(-y);p.z+=k*.09*sm(z)*sm((.1-y)/.6);p.y*=.97},
 frog:(p,x,y,z,k)=>{p.x*=1.17;p.y*=y>0?.7:.9;p.z*=.96},
 bear:(p,x,y,z,k)=>{p.x*=1.08+.08*sm(-y);p.y*=.97;p.z*=1.02},
 chicken:(p,x,y,z,k)=>{p.y*=1.12;p.x*=1-.17*sm(y);p.z*=.95-.08*sm(y)}};
function basePt(x: number,y: number,z: number,k: number){const jaw=1+.07*Math.max(0,-y)-.05*Math.max(0,y);return new THREE.Vector3(sgn(x,EXX)*TW*k*jaw,sgn(y,EXY)*TH*k,sgn(z,EXZ)*TD*k)}
/** A point on a species' head: azimuth a (0 is the front, + is to the right), polar angle th from the top. */
export function headPt(race: string,a: number,th: number,k=1.08){const phi=a+Math.PI/2,x=-Math.cos(phi)*Math.sin(th),y=Math.cos(th),z=Math.sin(phi)*Math.sin(th),p=basePt(x,y,z,k);const f=SHAPES[race];if(f)f(p,x,y,z,k);return p}
const HG: Record<string, THREE.BufferGeometry>={};
/** A species' head (or a piece of it, like the patch the face is printed on), cached. */
export function headGeo(race: string,k: number,ws: number,hs: number,ps?: number,pl?: number,ts?: number,tl?: number){const f=SHAPES[race];if(!f)return toyG(k,ws,hs,...[ps,pl,ts,tl].filter(v=>v!==undefined));
 const key=[race,k,ws,hs,ps,pl,ts,tl].join('|');if(HG[key])return HG[key];const g=new THREE.SphereGeometry(1,ws,hs,ps,pl,ts,tl),q=g.attributes.position;
 for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),p=basePt(x,y,z,k);f(p,x,y,z,k);q.setXYZ(i,p.x,p.y,p.z)}g.computeVertexNormals();return HG[key]=g}
let RK='human';
const hairPt=(a: number,th: number,k=1.08)=>headPt(RK,a,th,k);
/** The height-th point down the middle of the face: where a snout or beak sits. */
function frontAt(y: number){let best=hairPt(0,1.6,1),d=9;for(let th=1.2;th<2.8;th+=.02){const p=hairPt(0,th,1),e=Math.abs(p.y-y);if(e<d){d=e;best=p}}return best}

/* ---------- ears, combs and bumps ---------- */
const CONE4=new THREE.ConeGeometry(1,1,4),CONE12=new THREE.ConeGeometry(1,1,14);
interface EarCols { fur: string; inner: string; c1: string; c2: string }
/** A pointed ear: a flattened pyramid with a smaller one in front for the inside. */
function pointEar(w: number,h: number,cols: EarCols,round=false,flat=.55){const g=new THREE.Group(),G=round?CONE12:CONE4;
 const o=mesh(G,tm(cols.fur));o.scale.set(w,h,w*flat);o.position.y=h*.42;if(!round)o.rotation.y=Math.PI/4;g.add(o);
 const i=mesh(G,tm(cols.inner),false);i.scale.set(w*.55,h*.62,w*flat*.4);i.position.set(0,h*.38,w*flat*.42);if(!round)i.rotation.y=Math.PI/4;g.add(i);return g}
/** A rounded ear: a squashed ball with its inside showing at the front. */
function roundEar(rx: number,ry: number,cols: EarCols,depth=.42){const g=new THREE.Group();
 const o=mesh(SPH,tm(cols.fur));o.scale.set(rx,ry,rx*depth);o.position.y=ry*.55;g.add(o);
 const i=mesh(SPH,tm(cols.inner),false);i.scale.set(rx*.62,ry*.62,rx*depth*.45);i.position.set(0,ry*.55,rx*depth*.62);g.add(i);return g}
/** A long ear (rabbits, floppy dogs): a tall flattened oval pivoting at its base. */
function longEar(w: number,L: number,cols: EarCols,inner=true){const g=new THREE.Group();
 const o=mesh(SPH,tm(cols.fur));o.scale.set(w,L*.5,w*.45);o.position.y=L*.45;g.add(o);
 if(inner){const i=mesh(SPH,tm(cols.inner),false);i.scale.set(w*.55,L*.38,w*.18);i.position.set(0,L*.47,w*.32);g.add(i)}return g}
/** Places an ear on the head: at azimuth az and polar angle th, leaning out (z) and back (x). */
function seat(shape: THREE.Group,ear: THREE.Object3D,s: number,az: number,th: number,out: number,back=0,k=.96){const p=hairPt(s*az,th,k);ear.position.copy(p);ear.rotation.set(-back,0,-s*out,'ZXY');ear.userData.ear=true;shape.add(ear);return ear}
function addEars(shape: THREE.Group,R: RaceDef,i: number,cols: EarCols){const S=[-1,1];
 const ball=(p: THREE.Vector3,r: number,col: string,sx=1,sy=1,sz=1)=>{const b=mesh(SPH,tm(col));b.scale.set(r*sx,r*sy,r*sz);b.position.copy(p);b.userData.ear=true;shape.add(b);return b};
 switch(R.k){
  case 'cat':for(const s of S){
   if(i===0)seat(shape,pointEar(.16,.3,cols),s,.62,.62,.38);
   else if(i===1)seat(shape,pointEar(.15,.42,cols),s,.58,.58,.28);
   else if(i===2)seat(shape,roundEar(.14,.2,cols,.5),s,.62,.62,.38);
   else if(i===3)seat(shape,pointEar(.17,.28,cols),s,.92,.8,.75);
   else if(i===4)seat(shape,pointEar(.15,.2,cols),s,.6,.6,.35,-1.05);
   else{const e=seat(shape,pointEar(.16,.32,cols),s,.62,.62,.34);const t=mesh(CONE12,tm(dark(cols.fur,.55)));t.scale.set(.025,.13,.025);t.position.y=.36;e.add(t)}}break;
  case 'dog':for(const s of S){
   if(i===0)seat(shape,longEar(.13,.36,{...cols,fur:dark(cols.fur,.85)},false),s,1.2,.7,Math.PI-.62,-.15,1.0);
   else if(i===1)seat(shape,longEar(.12,.54,{...cols,fur:dark(cols.fur,.85)},false),s,1.25,.75,Math.PI-.45,-.15,1.0);
   else if(i===2)seat(shape,pointEar(.15,.3,cols,false,.5),s,.66,.6,.32);
   else if(i===3){const e=seat(shape,pointEar(.15,.2,cols,false,.5),s,.66,.6,.3);const tip=pointEar(.09,.14,cols,false,.5);tip.position.y=.16;tip.rotation.x=1.6;e.add(tip)}
   else if(i===4)seat(shape,roundEar(.12,.15,cols,.45),s,.7,.62,.4);
   else seat(shape,pointEar(.22,.36,cols,true,.4),s,.8,.72,.6)}break;
  case 'rabbit':for(const s of S){
   if(i===0)seat(shape,longEar(.11,.6,cols),s,.32,.28,.12);
   else if(i===1)seat(shape,longEar(.11,.55,cols),s,1.1,.55,Math.PI-.72,-.2,1.0);
   else if(i===2){if(s<0)seat(shape,longEar(.11,.6,cols),s,.32,.28,.12);else{const e=seat(shape,longEar(.11,.3,cols),s,.32,.28,.12);const top=longEar(.105,.32,cols);top.position.y=.28;top.rotation.z=-1.9;e.add(top)}}
   else if(i===3)seat(shape,longEar(.12,.36,cols),s,.34,.3,.16);
   else if(i===4)seat(shape,longEar(.11,.58,cols),s,.5,.42,.45);
   else{const e=seat(shape,longEar(.11,.5,cols),s,1.1,.55,Math.PI-.7,-.2,1.0);const c=mesh(new THREE.TorusGeometry(.05,.035,8,14,Math.PI*1.3),tm(cols.fur));c.position.set(0,.5,.03);c.rotation.set(0,Math.PI/2,0);e.add(c)}}break;
  case 'horse':for(const s of S){
   const ear=(w: number,h: number)=>pointEar(w,h,cols,true,.55);
   if(i===0)seat(shape,ear(.08,.28),s,.48,.4,.22);
   else if(i===1)seat(shape,ear(.08,.18),s,.5,.42,.25);
   else if(i===2)seat(shape,ear(.08,.38),s,.46,.4,.18);
   else if(i===3)seat(shape,ear(.08,.28),s,.5,.42,.2,-.45);
   else if(i===4)seat(shape,ear(.09,.26),s,.8,.62,.55);
   else seat(shape,ear(.08,.26),s,.5,.42,.22)}
   if(i===5){for(let k=0;k<3;k++){const b=ball(hairPt((k-1)*.2,.5+Math.abs(k-1)*.06,1.0),.085,cols.c2,.9,1.6,.7);b.rotation.set(.75,0,(k-1)*-.3)}}break;
  case 'sheep':{for(let k=0;k<11;k++){const a=k*2.4,rr=k/11;ball(hairPt(Math.cos(a)*rr*1.4,.12+rr*.62,1.02),.11+.02*(k%3),cols.c1)}
   for(const s of S){
    const side=(w: number,l: number,down: number)=>{const e=longEar(w,l,cols);seat(shape,e,s,1.45,1.15,Math.PI/2+down,.05,.98);return e};
    if(i===0)side(.06,.22,.25);else if(i===1)side(.06,.24,.85);else if(i===2)side(.05,.15,.3);else if(i===3)side(.06,.22,-.35);else if(i===4)side(.06,.32,.4);
    else{side(.05,.16,.4);const hn=new THREE.Group(),hm=tm('#e8d9b8');for(let k=0;k<7;k++){const b=mesh(SPH,hm);const a=k*.85,rr=.05+k*.012;b.scale.setScalar(.06-k*.004);b.position.set(Math.cos(a)*rr*s,Math.sin(a)*rr,0);hn.add(b)}
     hn.position.copy(hairPt(s*1.2,.75,1.02));hn.rotation.y=s*.5;hn.userData.ear=true;shape.add(hn)}}}break;
  case 'mouse':for(const s of S){
   if(i===0)seat(shape,roundEar(.2,.2,cols),s,.78,.62,.55);
   else if(i===1)seat(shape,roundEar(.27,.27,cols),s,.85,.68,.62);
   else if(i===2)seat(shape,roundEar(.14,.14,cols),s,.74,.6,.5);
   else if(i===3)seat(shape,roundEar(.15,.24,cols),s,.72,.6,.45);
   else if(i===4)seat(shape,roundEar(.2,.2,cols),s,.78,.66,.5,.55);
   else seat(shape,roundEar(.2,.18,cols),s,.95,.8,1.25)}break;
  case 'bear':for(const s of S){
   if(i===0)seat(shape,roundEar(.13,.13,cols,.5),s,.72,.58,.45);
   else if(i===1)seat(shape,roundEar(.09,.09,cols,.5),s,.72,.58,.45);
   else if(i===2)seat(shape,roundEar(.17,.17,cols,.5),s,.75,.62,.5);
   else if(i===3)seat(shape,roundEar(.12,.12,cols,.5),s,.5,.42,.25);
   else if(i===4)seat(shape,roundEar(.13,.13,cols,.5),s,1.05,.78,.85);
   else seat(shape,roundEar(.14,.11,cols,.6),s,.75,.6,.45,.25)}break;
  case 'chicken':{const red=cols.c2;
   if(i===0||i===1){const n=i?5:4,r0=i?.085:.065;for(let k=0;k<n;k++){const b=-.42+k/(n-1)*.84,p=hairPt(b<0?0:Math.PI,Math.abs(b),1.0);ball(p.add(new THREE.Vector3(0,r0*.8,0)),r0*(1-.3*Math.abs(b)),red,.55,1.25,1)}}
   else if(i===2){ball(hairPt(0,.3,1.02),.12,red,1.1,.45,1.2);for(let k=0;k<5;k++)ball(hairPt((k-2)*.18,.28,1.08),.035,red)}
   else if(i===3){for(const[a,b]of[[-.25,.35],[0,.45],[.25,.35]]){const f=mesh(SPH,tm(cols.c1==='#f4f0ec'?dark(cols.fur,.8):cols.c1));f.scale.set(.04,.18,.03);const p=hairPt(a,.25,1.0);f.position.copy(p).add(new THREE.Vector3(0,.12,-.04));f.rotation.set(-b,0,-a*1.2);f.userData.ear=true;shape.add(f)}}
   else if(i===4){for(let k=0;k<3;k++)ball(hairPt(0,.18+k*.16,1.03),.045,red,.8,1,1)}
   else{for(let k=0;k<9;k++){const a=k*2.4,rr=k/9;ball(hairPt(Math.cos(a)*rr*.8,.1+rr*.42,1.04),.1-.02*rr,cols.fur)}}}break;
  case 'frog':{const g=cols.fur;
   if(i===1||i===5){for(const s of S)ball(hairPt(s*.45,.62,.92),i===5?.16:.11,g,1,.85,1)}
   else if(i===2){const st=mesh(new THREE.CylinderGeometry(.012,.016,.12,6),tm('#6b8f3a'));st.position.copy(hairPt(0,0,1)).add(new THREE.Vector3(0,.05,0));st.userData.ear=true;shape.add(st);
    const lf=mesh(SPH,tm('#5fcf52'));lf.scale.set(.1,.025,.05);lf.position.copy(st.position).add(new THREE.Vector3(.07,.06,0));lf.rotation.z=.5;lf.userData.ear=true;shape.add(lf)}
   else if(i===3){const lp=mesh(new THREE.CylinderGeometry(.24,.24,.03,24,1,false,.3,Math.PI*2-.6),tm('#4fae5a'));lp.position.copy(hairPt(0,0,1)).add(new THREE.Vector3(.03,.01,-.02));lp.rotation.set(.38,.6,-.12);lp.userData.ear=true;shape.add(lp);
    const fl=mesh(SPH,tm('#ff9fc2'));fl.scale.set(.06,.045,.06);fl.position.copy(lp.position).add(new THREE.Vector3(.08,.04,.06));fl.userData.ear=true;shape.add(fl)}
   else if(i===4){for(let k=0;k<4;k++){const b=-.45+k*.3;ball(hairPt(b<0?0:Math.PI,Math.abs(b),.99),.075,dark(g,.82),.6,1.1,1)}}}break}}

/* ---------- snouts, noses, mouths and beaks ---------- */
function addSnout(shape: THREE.Group,R: RaceDef,a: any,cols: {muzzle: string; c2: string; fur: string}){
 const m=R.muzzle!,[sx,sy,sz,my]=m,mz=frontAt(my).z-sz*.5,mi=a.mouth|0;
 const mz0=mesh(SPH,tm(cols.muzzle));mz0.scale.set(sx,sy,sz);mz0.position.set(0,my,mz);shape.add(mz0);
 const surf=(x: number,y: number)=>mz+sz*Math.sqrt(Math.max(0,1-(x/sx)**2-((y-my)/sy)**2));
 const tilt=(y: number)=>{const ny=(y-my)/(sy*sy),nz=Math.sqrt(Math.max(.01,1-((y-my)/sy)**2))/sz;return -Math.atan2(ny,nz)};
 const ink=tm('#2a1e2e'),noseC=R.k==='horse'?dark(cols.muzzle,.5):cols.c2,nm=tm(noseC);
 const put=(o: THREE.Object3D,x: number,y: number,off=0)=>{o.position.set(x,y,surf(x,y)+off);o.rotation.x+=tilt(y);shape.add(o);return o};
 const ny=my+sy*.42;
 if(R.k==='horse'){for(const s of[-1,1]){const n=mesh(SPH,nm,false);n.scale.set(.024,.034,.012);put(n,s*.075,my+sy*.15,-.004)}}
 else{const nose=new THREE.Group();
  if(mi===0){const n=mesh(SPH,nm,false);n.scale.set(.045,.032,.03);nose.add(n)}
  else if(mi===1){for(const s of[-1,1]){const n=mesh(SPH,nm,false);n.scale.set(.026,.024,.022);n.position.set(s*.018,.006,0);nose.add(n)}const b=mesh(CONE12,nm,false);b.scale.set(.034,.035,.02);b.rotation.z=Math.PI;b.position.y=-.016;nose.add(b)}
  else if(mi===2){const b=mesh(CONE4,nm,false);b.scale.set(.045,.04,.026);b.rotation.set(0,Math.PI/4,Math.PI);nose.add(b)}
  else if(mi===3){const n=mesh(SPH,nm,false);n.scale.set(.068,.03,.03);nose.add(n)}
  else if(mi===4){const n=mesh(SPH,nm,false);n.scale.set(.024,.018,.018);nose.add(n)}
  else{for(const s of[-1,1]){const n=mesh(SPH,nm,false);n.scale.set(.03,.026,.024);n.position.x=s*.016;n.rotation.z=s*.3;nose.add(n)}}
  put(nose,0,ny,.004)}
 const arc=(r: number,x: number,y: number,full=false)=>{const t=mesh(new THREE.TorusGeometry(r,.0095,5,12,full?Math.PI*2:Math.PI),ink,false);if(!full)t.rotation.z=Math.PI;return put(t,x,y,-.002)};
 const my0=my-sy*.12;
 if(mi===0||mi===3){arc(.03,-.03,my0);arc(.03,.03,my0)}
 else if(mi===1||mi===5)arc(.05,0,my0+.01);
 else if(mi===2){const o=mesh(SPH,tm('#7a2238'),false);o.scale.set(.034,.028,.012);put(o,0,my0-.012,-.006)}
 else if(mi===4)arc(.016,0,my0-.005,true);
 if(mi===3){for(const s of[-1,1]){const t=mesh(new THREE.BoxGeometry(.022,.03,.01),tm('#fffaf0'),false);put(t,s*.012,my0-.032,-.004)}}
 if(mi===5){const t=mesh(SPH,tm('#ff7a95'),false);t.scale.set(.022,.02,.01);put(t,.008,my0-.035,-.004)}
 if(R.whiskers)for(const s of[-1,1])for(const k of[-1,1]){const w=mesh(new THREE.BoxGeometry(.2,.01,.01),ink,false);w.position.set(s*(sx+.05),my+k*.025,mz+sz*.3);w.rotation.set(0,-s*.35,s*k*.12);shape.add(w)}}
function addBeak(shape: THREE.Group,a: any,c2: string){const mi=a.mouth|0,bm=tm('#ffb547'),bd=tm('#f08a2a');const y=-.1,z=.4;
 const cone=(r: number,l: number,m: THREE.Material,up=0)=>{const c=mesh(CONE12,m);c.scale.set(r,l,r*.85);c.rotation.x=Math.PI/2-up;c.position.set(0,y,z+l*.45);shape.add(c);return c};
 if(mi===0)cone(.065,.13,bm);
 else if(mi===1){const u=cone(.065,.13,bm,.2);u.position.y+=.025;const l=cone(.05,.1,bd,-.35);l.position.y-=.03;const ins=mesh(SPH,tm('#7a2238'),false);ins.scale.set(.04,.025,.03);ins.position.set(0,y,z+.03);shape.add(ins)}
 else if(mi===2)cone(.06,.22,bm);
 else if(mi===3){const b=mesh(SPH,bm);b.scale.set(.075,.05,.08);b.position.set(0,y,z+.03);shape.add(b)}
 else if(mi===4){cone(.06,.12,bm,-.3);for(const s of[-1,1]){const t=mesh(SPH,tm('#ff9fb4'),false);t.scale.set(.03,.02,.01);t.position.copy(frontAt(-.06)).add(new THREE.Vector3(s*.2,0,-.06));shape.add(t)}}
 else{cone(.065,.13,bm);for(const s of[-1,1]){const w=mesh(SPH,tm(c2));w.scale.set(.04,.065,.04);w.position.set(s*.03,y-.11,z+.03);shape.add(w)}}}

/* ---------- the whole head ---------- */
/** Builds a head into a group: returns it and a maker for the printed face in any expression. */
export function buildHead(a: any,o: {hood?: boolean}={}){const shape=new THREE.Group(),R=raceOf(a.race);
 if(R.k==='human'){shape.add(mesh(toyG(1,40,30),tm(a.skin)));if(!o.hood)buildHair(a.hair,shape,tm(a.hairC,true))}
 else{const[c0,c1,c2]=colsOf(a),fx=patternFx(a);RK=R.k;
  shape.add(mesh(headGeo(R.k,1,44,32),headMat(a)));
  if(R.k==='cat'&&!o.hood)for(const sd of[-1,1])for(const[th,ln]of[[1.78,.17],[1.98,.13]]){/* cheek fluff */const f=mesh(CONE4,tm(fx.base));f.scale.set(.06,ln,.05);const p=hairPt(sd*1.38,th,.98);f.position.copy(p);f.rotation.set(0,0,-sd*(Math.PI/2+.35+(th-1.78)*1.5));f.userData.ear=true;shape.add(f)}
  const inner=R.inner==='c2'?c2:R.inner==='c1'?c1:dark(fx.ears,.72);
  if(!o.hood)addEars(shape,R,a.ears|0,{fur:fx.ears,inner,c1,c2});
  if(R.muzzle)addSnout(shape,R,a,{muzzle:fx.muzzle,c2,fur:c0});else if(R.k==='chicken')addBeak(shape,a,c2)}
 const mode=R.k==='human'?'human':R.k==='frog'?'frog':'animal';
 const fg=R.k==='human'?FACEG():headGeo(R.k,1.006,48,36,Math.PI/2-.9,1.8,.55,1.8);
 const fm=(k: string)=>{const m=new THREE.Mesh(fg,new THREE.MeshToonMaterial({map:faceTex2({eyes:a.eyes|0,mouth:a.mouth|0,mode,kind:k,mad:a.brows==='mad'}),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.renderOrder=2;shape.add(m);return m};
 return{shape,fm,hands:R.k==='human'?a.skin:patternFx(a).hands}}
/** A key for everything that changes how a head looks (for cached portraits). */
export const headKey=(a: any)=>[a.race,a.skin,a.hair,a.hairC,a.eyes,a.mouth,a.ears,a.pattern,a.pal].join('|');
