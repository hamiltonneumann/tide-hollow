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
export interface FaceOpts { eyes: number; mouth: number; mode: 'human'|'frog'|'animal'|'flat'; kind?: string; mad?: boolean; nose?: string; cheek?: 'side' }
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
 if(kind==='oops'||kind==='dizzy'){x.beginPath();x.moveTo(cx-34,my-6);for(let i=1;i<=4;i++)x.quadraticCurveTo(cx-34+i*17-8.5,my-6+(i%2?-12:12),cx-34+i*17,my-6);x.stroke();return}
 if(mad){x.beginPath();x.arc(cx,my+18,30,Math.PI*1.2,Math.PI*1.8);x.stroke();return}
 const smile=(r: number)=>{x.beginPath();x.arc(cx,my-26-(r-34)*.55,r,Math.PI*.2,Math.PI*.8);x.stroke()};
 const st=(frog?['wide','grin','small','tongue','kitty','o']:['small','kitty','grin','o','smirk','tongue'])[s]||'small';
 if(st==='grin'){const w=(frog?34:42);x.beginPath();x.moveTo(cx-w,my-16);x.quadraticCurveTo(cx,my-8,cx+w,my-16);x.quadraticCurveTo(cx,my+44,cx-w,my-16);x.fillStyle=RED;x.fill();x.stroke();if(!frog){x.fillStyle='#fff';x.fillRect(cx-26,my-12,52,9)}}
 else if(st==='kitty'){for(const sd of[-1,1]){x.beginPath();x.arc(cx+sd*14*W,my-24,14*W,Math.PI*.12,Math.PI*.88);x.stroke()}}
 else if(st==='o'){ell(cx,my-10,12,13,RED);x.beginPath();x.ellipse(cx,my-10,12,13,0,0,Math.PI*2);x.stroke()}
 else if(st==='smirk'){x.beginPath();x.moveTo(cx-30,my-16);x.quadraticCurveTo(cx+4,my+2,cx+32,my-28);x.stroke()}
 else if(st==='tongue'){smile(frog?62:34);x.beginPath();x.ellipse(cx+6,my-1,13,12,0,0,Math.PI);x.fillStyle=TONGUE;x.fill();x.lineWidth=6;x.stroke()}
 else smile(st==='wide'?64:34)}
/** A nose and mouth printed flat on the face (rabbits): the same 6 combos the snouted animals wear. */
function flatNose(x: CanvasRenderingContext2D,cx: number,mi: number,col: string,kind: string,mad: boolean){
 const ny=336,ell=(X: number,Y: number,rx: number,ry: number,f: string)=>{x.beginPath();x.ellipse(X,Y,rx,ry,0,0,Math.PI*2);x.fillStyle=f;x.fill()};
 x.save();x.translate(cx,ny);x.scale(1.4,1.4);x.translate(-cx,-ny);/* printed flat, so drawn a little bigger to read like a snout's nose */
 x.fillStyle=col;x.strokeStyle=INK;x.lineWidth=4;x.beginPath();
 x.moveTo(cx-16,ny-10);x.quadraticCurveTo(cx,ny-15,cx+16,ny-10);x.quadraticCurveTo(cx+19,ny-7,cx+12,ny);x.lineTo(cx+4,ny+9);x.quadraticCurveTo(cx,ny+13,cx-4,ny+9);x.lineTo(cx-12,ny);x.quadraticCurveTo(cx-19,ny-7,cx-16,ny-10);/* one little triangle nose; only the mouth changes (hamilton) */
 x.fill();ell(cx-5,ny-5,4,3,'#ffffff88');
 const my=ny+16;x.lineWidth=6;x.strokeStyle=INK;x.lineCap='round';
 const done=()=>x.restore();
 if(kind==='grin'||kind==='happy'||kind==='wow'){x.beginPath();x.moveTo(cx-24,my+2);x.quadraticCurveTo(cx,my+40,cx+24,my+2);x.closePath();x.fillStyle='#7a2238';x.fill();x.stroke();return done()}
 if(mad){x.beginPath();x.arc(cx,my+30,22,Math.PI*1.2,Math.PI*1.8);x.stroke();return done()}
 if(mi===5)return done();/* no mouth */
 x.beginPath();x.moveTo(cx,my-8);x.lineTo(cx,my+(mi===2?8:2));x.stroke();/* the mouth hangs from the nose */
 if(mi===4){x.beginPath();x.ellipse(cx,my+14,8,9,0,0,Math.PI*2);x.fillStyle='#7a2238';x.fill();x.stroke();return done()}
 if(mi===1){x.beginPath();x.arc(cx,my-14,26,Math.PI*.25,Math.PI*.75);x.stroke()}
 else if(mi===2){for(const sd of[-1,1]){x.beginPath();x.arc(cx+sd*13,my+20,13,Math.PI*1.05,Math.PI*1.95);x.stroke()}}/* the pout: a w turned over */
 else for(const sd of[-1,1]){x.beginPath();x.arc(cx+sd*13,my,13,Math.PI*.05,Math.PI*.95);x.stroke()}
 if(mi===3){x.fillStyle='#fffaf0';x.lineWidth=4;for(const sd of[-1,1]){x.beginPath();x.rect(cx+(sd<0?-12:1),my+10,11,13);x.fill();x.stroke()}}
 done()}
export function faceTex2(o: FaceOpts){const kind=o.kind||'n',key=[o.eyes,o.mouth,o.mode,kind,o.mad?1:0,o.nose||'',o.cheek||''].join('|');if(FT[key])return FT[key];
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d')!;x.lineCap=x.lineJoin='round';
 const cx=256,ex=o.mode==='frog'?146:o.mode!=='human'?104:92,ey=o.mode==='human'?286:o.mode==='frog'?200:268,by=o.mode==='frog'?316:o.cheek==='side'?ey+34:ey+64,bx=o.mode==='frog'?158:o.cheek==='side'?186:150;
 const ell=(X: number,Y: number,rx: number,ry: number,f: string)=>{x.beginPath();x.ellipse(X,Y,rx,ry,0,0,Math.PI*2);x.fillStyle=f;x.fill()};
 const bl=kind==='oops'?'#ff8fa899':o.mode==='frog'?'#ffa0b4c8':'#ff8fa866';/* green under a see-through pink turns muddy, so a frog's blush is near solid */
 if(o.mode!=='frog'){ell(cx-bx-6,by+14,44,26,'#f0707f99');ell(cx+bx+6,by+14,44,26,'#f0707f99')}else{ell(cx-bx,by,40,22,bl);ell(cx+bx,by,40,22,bl)}
 const arcEye=(X: number,up: boolean)=>{x.strokeStyle=INK;x.lineWidth=13;x.beginPath();if(up){x.moveTo(X-24,ey+8);x.quadraticCurveTo(X,ey-30,X+24,ey+8)}else{x.moveTo(X-24,ey-4);x.quadraticCurveTo(X,ey+26,X+24,ey-4)}x.stroke()};
 const up=kind==='think'?-20:0;/* looking up */
 for(const sd of[-1,1]){const X=cx+sd*ex;
  if(kind==='happy'||kind==='wink'&&sd<0)arcEye(X,true);
  else if(kind==='soft')arcEye(X,true);
  else if(kind==='sleep'||kind==='blink')arcEye(X,false);/* blink: eyes shut, the mouth stays as it is */
  else if(kind==='oops'){x.strokeStyle=INK;x.lineWidth=12;x.beginPath();x.moveTo(X-sd*22,ey-20);x.lineTo(X+sd*20,ey);x.lineTo(X-sd*22,ey+20);x.stroke()}
  else if(kind==='dizzy'){ell(X,ey,48,48,'#fff');x.strokeStyle=INK;x.lineWidth=12;x.beginPath();for(let i=0;i<=44;i++){const a=i/44*Math.PI*3.4,q=2+i/44*40;x.lineTo(X+Math.cos(a*sd)*q,ey+Math.sin(a*sd)*q)}x.stroke()}/* a Capling's cloud: eyes going round and round */
  else if(kind==='meh'){x.save();x.beginPath();x.rect(X-40,ey-4,80,60);x.clip();ell(X,ey,24,34,INK);ell(X-7,ey+12,4,4,'#fff');x.restore();x.strokeStyle=INK;x.lineWidth=9;x.beginPath();x.moveTo(X-28,ey-4);x.lineTo(X+28,ey-4);x.stroke()}
  else if(o.eyes===0&&o.mode!=='frog'){const q=kind==='wow'?1.18:kind==='worry'?.86:1;ell(X,ey,33*q,50*q,INK);ell(X+9,ey-19*q+up*.5,12.5*q,13.5*q,'#fff');if(!up)ell(X-11,ey+22*q,6.5*q,7*q,'#fff')}else eye(x,X,ey,o.eyes,sd,(kind==='wow'?1.12:1)*(o.mode==='frog'?1.25:1.3));
  if(kind==='think'&&sd>0||kind==='worry'){x.strokeStyle=INK;x.lineWidth=11;x.beginPath();if(kind==='think'){x.moveTo(X-30,ey-72);x.quadraticCurveTo(X+4,ey-98,X+32,ey-76)}else{x.moveTo(X-sd*28,ey-88);x.lineTo(X+sd*28,ey-66)}x.stroke()}
  if(o.mad){x.strokeStyle=INK;x.lineWidth=20;x.beginPath();x.moveTo(X+sd*42,ey-82);x.lineTo(X-sd*30,ey-50);x.stroke()}}
 if(o.mode==='human'){ell(cx,340,13,9,'#00000022');mouth(x,cx,396,o.mouth,false,kind,!!o.mad)}
 else if(o.mode==='frog'){for(const sd of[-1,1]){x.save();x.translate(cx+sd*20,276);x.rotate(sd*.5);ell(0,0,5,8,INK);x.restore()}mouth(x,cx,346,o.mouth,true,kind,!!o.mad)}
 else if(o.mode==='flat')flatNose(x,cx,o.mouth,o.nose||'#ff9fb4',kind,!!o.mad)
 const t=new THREE.CanvasTexture(c);t.anisotropy=4;return FT[key]=t}

/* ---------- patterns, printed on the head (a 512x256 wrap-around map; the front of the face is at x=128) ---------- */
const PT: Record<string, THREE.MeshToonMaterial>={};
/** What a pattern changes besides the print: the snout, the hands and the ears. */
export function patternFx(a: any){const R=raceOf(a.race),[c0,c1]=colsOf(a),pk=R.patterns.length?R.patterns[a.pattern|0].k:'plain';
 const pts=dark(c0,.55),base=pk==='darkface'?dark(c0,.5):c0;
 const muzzle=pk==='muzzle'||pk==='tux'||pk==='cheeks'||R.k==='horse'?c1:pk==='points'?pts:mix(c1,'#ffe6c2',.5);
 const hands=pk==='socks'||pk==='tux'?c1:pk==='points'?pts:c0;
 const ears=pk==='points'||pk==='darkears'?(pk==='points'?pts:dark(c0,.6)):base;
 return{pk,base,muzzle,hands,ears}}
function headMat(a: any){const R=raceOf(a.race),[c0,c1,c2]=colsOf(a),fx=patternFx(a),pk=fx.pk;
 if((pk==='plain'||pk==='socks'||pk==='darkears')&&R.k!=='horse')return tm(fx.base);
 const key=[R.k,pk,c0,c1,c2].join('|');if(PT[key])return PT[key];
 const cv=document.createElement('canvas');cv.width=512;cv.height=256;const x=cv.getContext('2d')!,F=128,EY=R.k==='frog'?102:121,r=mulberry(R.k.length*131+(a.pattern|0)*17);
 x.fillStyle=fx.base;x.fillRect(0,0,512,256);
 const blob=(X: number,Y: number,rx: number,ry: number,col: string,rot=0)=>{x.fillStyle=col;for(const o of[-512,0,512]){x.beginPath();x.ellipse(X+o,Y,rx,ry,rot,0,Math.PI*2);x.fill()}};
 const nearFace=(X: number,Y: number)=>Math.abs(Math.abs(X-F)-26)<24&&Math.abs(Y-EY)<26||Math.abs(X-F)<30&&Y>140&&Y<185;/* the eyes, and the snout */
 const lum=(c: string)=>{const q=new THREE.Color(c);return q.r*.3+q.g*.59+q.b*.11};
 const scatter=(n: number,r0: number,r1: number,col: string,y0=26,y1=228,avoid=true)=>{let k=0;for(let i=0;i<n*6&&k<n;i++){const X=i%3?F+(r()-.5)*190:r()*512,Y=y0+r()*(y1-y0);if(avoid&&nearFace(X,Y))continue;blob(X,Y,r0+r()*(r1-r0),(r0+r()*(r1-r0))*.85,col,r()*3);k++}};
 const stripes=(col: string)=>{x.strokeStyle=col;x.lineCap='round';x.lineWidth=9;
  for(const d of[-12,0,12]){x.beginPath();x.moveTo(F+d,52);x.lineTo(F+d*.8,90-Math.abs(d)*.8);x.stroke()}
  for(const sd of[-1,1])for(const[dx,y]of[[62,96],[74,122],[66,148],[110,104],[118,134]]){x.beginPath();x.moveTo(F+sd*(dx-12),y-6);x.quadraticCurveTo(F+sd*dx,y+4,F+sd*(dx+14),y-2);x.stroke()}
  for(const d of[-40,-20,0,20,40]){x.beginPath();x.moveTo(F+256+d,30);x.quadraticCurveTo(F+256+d+8,80,F+256+d,120);x.stroke()}};
 if(R.k==='frog'&&pk!=='plain'){blob(F,210,128,62,c1);x.fillStyle=c1;x.fillRect(0,240,512,16)}/* a cream belly from the smile down */
 if(R.k==='horse'){blob(F,172,92,50,c1)}/* the big soft muzzle */
 if(R.k==='frog'&&pk==='spots'){const sp=dark(c0,.62);blob(F,82,10,8,sp);for(const sd of[-1,1]){blob(F+sd*100,96,10,9,sp);blob(F+sd*140,64,14,12,sp)}blob(F+256,60,18,15,sp);blob(F+220,110,12,10,sp);blob(F+300,100,13,11,sp)}
 else if(R.k==='frog'&&pk==='belly'){}
 else if(pk==='muzzle')blob(F,166,44,28,c1);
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
 else if(pk==='tabby'&&R.k==='frog')stripes(dark(c0,.68));
 else if(pk==='tabby'){x.strokeStyle=dark(c0,.76);x.lineCap='round';x.lineWidth=8;for(const d of[-14,0,14]){x.beginPath();x.moveTo(F+d*1.15,d?82:79);x.lineTo(F+d*.95,d?97:101);x.stroke()}/* three short stripes on the brow, like the icon, and the same down the back */
  for(const d of[-34,0,34]){x.beginPath();x.moveTo(F+256+d,60);x.lineTo(F+256+d,104);x.stroke()}}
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
 * Each starts from the soft toy head, rounded off and pushed into shape (hamilton: cute, soft, no harsh points): a
 * cat's wide cheeks, a dog's round brow and snout, a rabbit's soft bell, a horse's upside-down egg with a big muzzle,
 * a sheep's round puff, a mouse's pear, a frog's wide jowls with eye domes on top, a bear's round cheeks, a chicken's egg. The printed face, the ears and
 * the snout are all placed on the shaped head, so they sit on it whatever it looks like. */
const sm=(t: number)=>t<=0?0:t>=1?1:t*t*(3-2*t);
type Shape=(p: THREE.Vector3,x: number,y: number,z: number,k: number)=>void;
/* softens the toy head's boxy corners towards a smooth egg (t 0..1) */
const soft=(p: THREE.Vector3,x: number,y: number,z: number,k: number,t: number)=>p.lerp(new THREE.Vector3(x*TW*k,y*TH*k,z*TD*k),t);
/* the frog's two eye domes, where its printed eyes sit (centred above them so the eyes sit on the domes' fronts: see faceTex2) */
const DOME=[-1,1].map(s=>new THREE.Vector3(Math.sin(s*.52)*Math.sin(1.0),Math.cos(1.0),Math.cos(s*.52)*Math.sin(1.0)));
const SHAPES: Record<string, Shape>={
 cat:(p,x,y,z,k)=>{soft(p,x,y,z,k,.45);p.x*=1.07+.1*sm((.1-y)/.8);p.y*=y>0?.93:.97;p.z*=.97},
 dog:(p,x,y,z,k)=>{soft(p,x,y,z,k,.5);p.x*=1+.05*sm(-y);p.z+=k*.06*sm(z)*sm((.2-y)/.7)},
 rabbit:(p,x,y,z,k)=>{soft(p,x,y,z,k,.6);p.x*=.92+.16*sm((.25-y)/.9);p.y*=y<0?.88:1.03;p.z*=.96},/* a soft bell: narrower brow, full cheeks, flat chin */
 horse:(p,x,y,z,k)=>{soft(p,x,y,z,k,.6);p.y*=1.04;p.x*=.95-.09*sm(y)+.07*sm(-y);p.z+=k*.04*sm(z)*sm(-y*1.4)},/* an upside-down egg: the wide end is the muzzle */
 sheep:(p,x,y,z,k)=>{soft(p,x,y,z,k,.6);p.x*=.95},
 mouse:(p,x,y,z,k)=>{soft(p,x,y,z,k,.5);p.x*=1-.1*sm(y)+.08*sm(-y);p.z+=k*.05*sm(z)*sm((.1-y)/.6)},
 frog:(p,x,y,z,k)=>{soft(p,x,y,z,k,.55);p.x*=1.1+.2*sm((.2-y)/1.1);p.y*=y>0?.64:.86;p.z*=.95;/* wide jowls, a low flat top... */
  const d=new THREE.Vector3(x,y,z);for(const c of DOME){const ang=Math.acos(Math.max(-1,Math.min(1,d.dot(c)))),u=Math.max(0,1-(ang/.62)**2),b=u*u*(1.6-.6*u);p.x+=k*b*c.x*.1;p.y+=k*b*.2;p.z+=k*b*.08}/* a round cap that eases into the head: no peak, no crease */},/* ...and two round eye domes on top */
 bear:(p,x,y,z,k)=>{soft(p,x,y,z,k,.55);p.x*=1.08+.06*sm(-y);p.y*=.96},
 chicken:(p,x,y,z,k)=>{soft(p,x,y,z,k,.55);p.y*=1.1;p.x*=1-.14*sm(y);p.z*=.96-.06*sm(y)}};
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
/** A soft teardrop: round at the bottom, tapering to a rounded tip at the top (ears, beaks, noses: nothing sharp). */
/** A teardrop: a ball that narrows towards +y by taper (the tip keeps 1-taper of the width). */
function dropGeo(taper: number,pw: number,ws=22,hs=16){const g=new THREE.SphereGeometry(1,ws,hs),q=g.attributes.position;for(let i=0;i<q.count;i++){const y=q.getY(i),t=(y+1)/2,k=1-taper*Math.pow(t,pw);q.setX(i,q.getX(i)*k);q.setZ(i,q.getZ(i)*k)}g.computeVertexNormals();return g}
const DROP=dropGeo(.6,1.7);
/** A fuller teardrop for ears that should read as soft: the tip stays wide and round. */
const DROPB=dropGeo(.42,2.2);
/* the menu's big pictures swap the small parts for smoother copies, so no edge shows its facets */
let HI: Map<THREE.BufferGeometry,THREE.BufferGeometry>|null=null;
export function hiGeo(g: THREE.BufferGeometry){if(!HI)HI=new Map<THREE.BufferGeometry,THREE.BufferGeometry>([[SPH,new THREE.SphereGeometry(1,48,36)],[DROP,dropGeo(.6,1.7,48,36)],[DROPB,dropGeo(.42,2.2,48,36)]]);return HI.get(g)}
/** An ear in one piece whose top half folds forward over itself (a teardrop bent along its length). */
const BENT: Record<string, THREE.BufferGeometry>={};
function bentGeo(angle: number,taper=.42,pw=2.2){const k=angle.toFixed(2)+taper;if(BENT[k])return BENT[k];const g=dropGeo(taper,pw,40,30),q=g.attributes.position,y0=.15,L=1-y0,R=L/angle;
 for(let i=0;i<q.count;i++){const y=q.getY(i),z=q.getZ(i);if(y<=y0)continue;const th=angle*(y-y0)/L;q.setY(i,y0+R*Math.sin(th)-z*Math.sin(th));q.setZ(i,R*(1-Math.cos(th))+z*Math.cos(th))}
 g.computeVertexNormals();return BENT[k]=g}
function foldEar(w: number,h: number,cols: EarCols,angle=1.7,flat=.5){const g=new THREE.Group();
 const o=mesh(bentGeo(angle),tm(cols.fur));o.scale.set(w,h*.5,w*flat);o.position.y=h*.38;g.add(o);
 const i=mesh(bentGeo(angle),tm(cols.inner),false);i.scale.set(w*.58,h*.34,w*flat*.35);i.position.set(0,h*.36,w*flat*.62);i.visible=false;g.add(i);return g}
/** A long ear in one piece that flops over partway up. */
function longFold(w: number,L: number,cols: EarCols,angle=1.9){const g=new THREE.Group();
 const o=mesh(bentGeo(angle,.08,1.5),tm(cols.fur));o.scale.set(w,L*.5,w*.45);o.position.y=L*.45;g.add(o);
 const i=mesh(bentGeo(angle,.08,1.5),tm(cols.inner),false);i.scale.set(w*.55,L*.38,w*.18);i.position.set(0,L*.47,w*.32);g.add(i);return g}
interface EarCols { fur: string; inner: string; c1: string; c2: string }
/** A soft pointed ear: a flattened teardrop with a smaller one in front for the inside. */
function softEar(w: number,h: number,cols: EarCols,flat=.5,blunt=false){const g=new THREE.Group(),D=blunt?DROPB:DROP;
 const o=mesh(D,tm(cols.fur));o.scale.set(w,h*.5,w*flat);o.position.y=h*.38;g.add(o);
 const i=mesh(D,tm(cols.inner),false);i.scale.set(w*.58,h*.34,w*flat*.35);i.position.set(0,h*.36,w*flat*.62);g.add(i);return g}
/** The icon's cat ear: a tall soft triangle, wide at the base, with a big pink inside. */
function iconEar(cols: EarCols){const g=new THREE.Group(),D=dropGeo(.72,1.25,40,30);
 const o=mesh(D,tm(cols.fur));o.scale.set(.215,.25,.1);o.position.y=.13;g.add(o);
 const i=mesh(D,tm(cols.inner),false);i.scale.set(.13,.165,.05);i.position.set(0,.12,.062);g.add(i);return g}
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
   if(i===0)seat(shape,iconEar(cols),s,.86,.72,.3);
   else if(i===1)seat(shape,softEar(.16,.4,cols),s,.6,.6,.32);
   else if(i===2){seat(shape,iconEar(cols),s,.86,.72,.3);if(s>0)for(const[az,l,t]of[[-.12,.17,.4],[0,.21,0],[.12,.17,-.4]]){/* a little tuft of hair between the ears */const f=mesh(DROP,tm(cols.fur));f.scale.set(.05,l*.5,.04);f.position.copy(hairPt(az,.16,1)).add(new THREE.Vector3(0,l*.3,0));f.rotation.z=t;f.userData.ear=true;shape.add(f)}}
   else if(i===3)seat(shape,softEar(.18,.28,cols),s,.92,.82,.78);
   else if(i===4)seat(shape,s<0?foldEar(.18,.34,cols):iconEar(cols),s,.86,.72,.3);/* one ear up, one folded over */
   else{seat(shape,roundEar(.12,.14,cols,.5),s,.62,.6,.4);if(s>0){/* a lion's mane: a ring of fluffy tufts all round the face (hamilton) */
    const mm=tm(dark(cols.fur,.72));for(let k=0;k<22;k++){const t=k/22*Math.PI*2,az=Math.sin(t)*1.68,th=1.38-Math.cos(t)*1.16,b=mesh(SPH,mm);b.scale.setScalar(.095+.02*((k*7)%3));b.position.copy(hairPt(az,th,.97));b.userData.ear=true;shape.add(b)}}}}break;
  case 'dog':for(const s of S){
   if(i===0)seat(shape,longEar(.13,.36,{...cols,fur:dark(cols.fur,.85)},false),s,1.2,.7,Math.PI-.62,-.15,1.0);
   else if(i===1)seat(shape,longEar(.12,.54,{...cols,fur:dark(cols.fur,.85)},false),s,1.25,.75,Math.PI-.45,-.15,1.0);
   else if(i===2)seat(shape,softEar(.17,.3,cols),s,.68,.62,.36);
   else if(i===3)seat(shape,s<0?foldEar(.17,.3,cols):softEar(.17,.3,cols),s,.68,.62,.36);/* one perky, one folded: each a single piece */
   else seat(shape,softEar(.24,.34,cols,.42),s,.82,.74,.62)}break;
  case 'rabbit':for(const s of S){
   if(i===0)seat(shape,longEar(.155,.56,cols),s,.66,.5,.3,.05);/* set well apart, like the reference bunny */
   else if(i===1)seat(shape,longEar(.15,.52,cols),s,1.05,.55,Math.PI-.75,-.2,1.0);
   else if(i===2){if(s<0)seat(shape,longEar(.155,.56,cols),s,.66,.5,.3,.05);else seat(shape,longFold(.155,.56,cols),s,.66,.5,.3,.05)}/* one ear flopped over, in one piece */
   else if(i===3)seat(shape,longEar(.16,.36,cols),s,.66,.5,.34,.05);
   else if(i===4)seat(shape,longEar(.15,.54,cols),s,.74,.58,.55,.05);
   else{const e=seat(shape,longEar(.15,.46,cols),s,1.05,.55,Math.PI-.7,-.2,1.0);const c=mesh(SPH,tm(cols.fur));c.scale.set(.13,.09,.07);c.position.set(0,.44,.03);e.add(c)}}break;
  case 'horse':{for(const s of S){
   if(i===0)seat(shape,softEar(.15,.24,cols,.5,true),s,.78,.62,.5);
   else if(i===1)seat(shape,softEar(.14,.17,cols,.5,true),s,.78,.62,.5);
   else if(i===2)seat(shape,softEar(.14,.32,cols,.5,true),s,.76,.6,.45);
   else if(i===3)seat(shape,roundEar(.12,.17,cols,.5),s,.78,.62,.5);
   else if(i===4)seat(shape,softEar(.15,.24,cols,.5,true),s,.98,.78,.85);
   else seat(shape,softEar(.15,.25,cols,.5,true),s,.78,.62,.5,.7)}
   const mane=tm(cols.c2);
   /* a lock of hair laid flat on the head: rooted at (az, th), its tip sweeping down the surface, turned by dir towards +az */
   const lay=(az: number,th: number,w: number,l: number,dir: number)=>{const p=hairPt(az,th,1),e=.02,d=hairPt(az,th+e,1).sub(p).normalize(),r=hairPt(az+e,th,1).sub(p).normalize(),n=new THREE.Vector3().crossVectors(d,r).normalize();
    const t=d.clone().multiplyScalar(Math.cos(dir)).addScaledVector(r,Math.sin(dir)).normalize(),z=n.clone().addScaledVector(t,-n.dot(t)).normalize(),x=new THREE.Vector3().crossVectors(t,z);
    const f=mesh(DROP,mane);f.scale.set(w,l*.5,w*.5);f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,t,z));f.position.copy(p).addScaledVector(t,l*.32).addScaledVector(n,w*.18);f.userData.ear=true;shape.add(f);return f};
   lay(0,.3,.11,.36,.2);lay(-.3,.74,.08,.22,.3);lay(-.06,.68,.105,.33,.55);lay(.2,.74,.09,.27,.85);/* a soft fringe swept to one side over the brow */
   for(let k=0;k<7;k++){const t=k/6;lay(Math.PI-.05-.42*t,.18+t*1.3,.13-.04*t,.34,-.35-.35*t)}/* and a full mane flowing down the back, falling to the same side */
   }break;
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
   else if(i===3)seat(shape,roundEar(.2,.2,cols),s,.78,.66,.5,.55);/* (the tall oval went: too much like a rabbit) */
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
  case 'frog':{const top=hairPt(0,0,1),put=(m: THREE.Mesh,x: number,y: number,z: number)=>{m.position.copy(top).add(new THREE.Vector3(x,y,z));m.userData.ear=true;shape.add(m);return m};
   if(i===1){put(mesh(new THREE.CylinderGeometry(.013,.017,.1,8),tm('#6b8f3a')),0,.04,0);const lf=put(mesh(SPH,tm('#5fcf52')),.07,.09,0);lf.scale.set(.1,.03,.055);lf.rotation.z=.45}
   else if(i===2){const lp=put(mesh(new THREE.CylinderGeometry(.2,.2,.03,28,1,false,.3,Math.PI*2-.6),tm('#4fae5a')),.04,.01,-.03);lp.rotation.set(.32,.6,-.12);const fl=put(mesh(SPH,tm('#ff9fc2')),.1,.06,.02);fl.scale.set(.06,.045,.06)}
   else if(i===3){for(let k=0;k<5;k++){const a=k/5*Math.PI*2,pt=put(mesh(SPH,tm('#ff9fc2')),.08+Math.cos(a)*.05,.03,Math.sin(a)*.05);pt.scale.set(.04,.02,.04)}const c=put(mesh(SPH,tm('#ffd93d')),.08,.045,0);c.scale.set(.025,.02,.025)}
   else if(i===4){put(mesh(new THREE.CylinderGeometry(.012,.015,.08,8),tm('#4f8f3a')),0,.03,0);for(let k=0;k<3;k++){const a=k/3*Math.PI*2+.5,l=put(mesh(SPH,tm('#6fcf6a')),Math.cos(a)*.05,.08,Math.sin(a)*.05);l.scale.set(.055,.02,.05)}}
   else if(i===5){put(mesh(new THREE.CylinderGeometry(.03,.035,.06,12),tm('#fff4e0')),.02,.02,0);const cap=put(mesh(new THREE.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI/2),tm('#ff6b5b')),.02,.045,0);cap.scale.set(.09,.07,.09);
    for(const[a,b]of[[0,.4],[2.1,.5],[4.2,.45],[1,1.05]]){const d=put(mesh(SPH,tm('#fffaf0')),.02+Math.cos(a)*.06*Math.sin(b),.045+.07*Math.cos(b),Math.sin(a)*.06*Math.sin(b));d.scale.setScalar(.014)}}}break}}

/* ---------- snouts, noses, mouths and beaks ---------- */
function addSnout(shape: THREE.Group,R: RaceDef,a: any,cols: {muzzle: string; c2: string; fur: string}){
 const big=R.k!=='horse',[sx,sy,sz,my]=big?[R.muzzle![0]*1.2,R.muzzle![1]*1.55,R.muzzle![2],R.muzzle![3]-.015]:R.muzzle!,mz=frontAt(my).z-sz*.5,mi=a.mouth|0;
 const mz0=mesh(SPH,tm(cols.muzzle),!big);mz0.scale.set(sx,sy,sz);mz0.position.set(0,my,mz);shape.add(mz0);
 const surf=(x: number,y: number)=>mz+sz*Math.sqrt(Math.max(0,1-(x/sx)**2-((y-my)/sy)**2));
 const tilt=(y: number)=>{const ny=(y-my)/(sy*sy),nz=Math.sqrt(Math.max(.01,1-((y-my)/sy)**2))/sz;return -Math.atan2(ny,nz)};
 const ink=tm('#2a1e2e'),noseC=R.k==='horse'?mix(cols.c2,cols.muzzle,.25):cols.c2,nm=tm(noseC);
 const put=(o: THREE.Object3D,x: number,y: number,off=0)=>{o.position.set(x,y,surf(x,y)+off);o.rotation.x+=tilt(y);shape.add(o);return o};
 const ny=my+sy*.42;
 if(R.k==='horse'){for(const s of[-1,1]){const n=mesh(SPH,nm,false);n.scale.set(.026,.036,.012);put(n,s*.072,my+sy*.18,-.004)}}
 else{const nose=new THREE.Group();
  if(big){const q=mesh(SPH,ink,false);q.scale.set(.062,.047,.018);nose.add(q);const f=mesh(dropGeo(.5,1.2),tm('#f58a9c'),false);f.scale.set(.05,.034,.03);f.rotation.z=Math.PI;nose.add(f)}else{const n=mesh(SPH,nm,false);n.scale.set(.045,.032,.03);nose.add(n)}/* one button nose for every snout (hamilton) */
  put(nose,0,ny,.004)}
 if(R.whiskers)for(const s of[-1,1])for(const k of[-1,1]){const w=mesh(new THREE.BoxGeometry(big?.15:.2,big?.018:.01,big?.018:.01),ink,false);if(big)w.position.copy(hairPt(s*1.12,1.72-k*.075,1.0));else w.position.set(s*(sx+.05),my+k*.025,mz+sz*.3);w.rotation.set(0,big?s*.5:-s*.35,s*k*(big?-.06:.12)*(big?-1:1));shape.add(w)}
 if(R.mouths[mi]==='No mouth')return;/* just the nose (hamilton) */
 const arc=(r: number,x: number,y: number,full=false)=>{const t=mesh(new THREE.TorusGeometry(r*(big?1.35:1),big?.0135:.0095,big?8:5,big?20:12,full?Math.PI*2:Math.PI),ink,false);if(!full)t.rotation.z=Math.PI;return put(t,x,y,-.002)};
 const my0=my-sy*.12;
 if(mi===2){for(const x of[-.03,.03]){const t=arc(.03,x,my0-.03);t.rotation.z=0}}/* a w turned over: a little pout (hamilton) */
 else if(mi===0||mi===3){arc(.03,big?-.04:-.03,my0);arc(.03,big?.04:.03,my0);const top=ny-.022,l=Math.max(.01,top-my0),st=mesh(new THREE.BoxGeometry(big?.027:.019,l,.01),ink,false);put(st,0,my0+l/2,-.002)}/* the w hangs from the nose (hamilton) */
 else if(mi===1||mi===5)arc(.05,0,my0+.01);

 else if(mi===4)arc(.016,0,my0-.005,true);
 if(mi===3){for(const s of[-1,1]){const t=mesh(new THREE.BoxGeometry(.022,.03,.01),tm('#fffaf0'),false);put(t,s*.012,my0-.03,.003)}}
 if(mi===5){const t=mesh(SPH,tm('#ff7a95'),false);t.scale.set(.022,.02,.01);put(t,.008,my0-.035,-.004)}
}
function addBeak(shape: THREE.Group,a: any,c2: string){const mi=a.mouth|0,bm=tm('#ffb547'),bd=tm('#f08a2a');const y=-.1,z=.4;
 const cone=(r: number,l: number,m: THREE.Material,up=0)=>{const c=mesh(DROP,m);c.scale.set(r,l*.6,r*.85);c.rotation.x=Math.PI/2-up;c.position.set(0,y,z+l*.3);shape.add(c);return c};/* a soft rounded beak */
 if(mi===0)cone(.065,.13,bm);
 else if(mi===1){const u=cone(.065,.13,bm,.2);u.position.y+=.025;const l=cone(.05,.1,bd,-.35);l.position.y-=.03;const ins=mesh(SPH,tm('#7a2238'),false);ins.scale.set(.04,.025,.03);ins.position.set(0,y,z+.03);shape.add(ins)}
 else if(mi===2)cone(.06,.22,bm);
 else if(mi===3){const b=mesh(SPH,bm);b.scale.set(.075,.05,.08);b.position.set(0,y,z+.03);shape.add(b)}
 else if(mi===4){cone(.06,.12,bm,-.3);for(const s of[-1,1]){const t=mesh(SPH,tm('#ff9fb4'),false);t.scale.set(.03,.02,.01);t.position.copy(frontAt(-.06)).add(new THREE.Vector3(s*.2,0,-.06));shape.add(t)}}
 else{cone(.065,.13,bm);for(const s of[-1,1]){const w=mesh(SPH,tm(c2));w.scale.set(.04,.065,.04);w.position.set(s*.03,y-.11,z+.03);shape.add(w)}}}

/* ---------- the whole head ---------- */
/** Builds a head into a group: returns it and a maker for the printed face in any expression. */
export function buildHead(a: any,o: {hood?: boolean; hi?: boolean; masked?: boolean}={}){const shape=new THREE.Group(),R=raceOf(a.race),q=o.hi?1.6:1,sg=(n: number)=>Math.round(n*q);/* hi: more segments, for the menu's big pictures */
 if(R.k==='human'){shape.add(mesh(toyG(1,sg(40),sg(30)),tm(a.skin)));if(!o.hood)buildHair(a.hair,shape,tm(a.hairC,true))}
 else{const[c0,c1,c2]=colsOf(a),fx=patternFx(a);RK=R.k;
  shape.add(mesh(headGeo(R.k,1,sg(R.k==='frog'?64:44),sg(R.k==='frog'?48:32)),headMat(a)));
  const inner=R.inner==='c2'?c2:R.inner==='c1'?c1:R.inner==='pink'?'#f4a7b5':dark(fx.ears,.72);
  if(!o.hood)addEars(shape,R,a.ears|0,{fur:fx.ears,inner,c1,c2});
  if(R.muzzle&&!o.masked)addSnout(shape,R,a,{muzzle:fx.muzzle,c2,fur:c0});else if(R.k==='chicken'&&!o.masked)addBeak(shape,a,c2)}
 const mode=R.k==='human'?'human':R.k==='frog'?'frog':R.k==='rabbit'?'flat':'animal';
 const fg=R.k==='human'?FACEG():headGeo(R.k,1.006,sg(R.k==='frog'?64:48),sg(R.k==='frog'?48:36),Math.PI/2-.9,1.8,.55,1.8);
 const fm=(k: string)=>{const m=new THREE.Mesh(fg,new THREE.MeshToonMaterial({map:faceTex2({eyes:a.eyes|0,mouth:a.mouth|0,mode,kind:k,mad:a.brows==='mad',nose:mode==='flat'?colsOf(a)[2]:'',cheek:R.k==='horse'?'side':undefined}),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.renderOrder=2;shape.add(m);return m};
 return{shape,fm,hands:R.k==='human'?a.skin:patternFx(a).hands}}
/** A key for everything that changes how a head looks (for cached portraits). */
export const headKey=(a: any)=>[a.race,a.skin,a.hair,a.hairC,a.eyes,a.mouth,a.ears,a.pattern,a.pal].join('|');
