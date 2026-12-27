// The little ghost that holds on to your coins and XP after you're knocked out (core/lost.ts). The bag is your coins and the stars are your XP.
import * as THREE from 'three';
import { addOutline, mesh, SPH } from './materials';


const GOLD = '#ffcf4a', STAR = '#8fe3ff', ROPE = '#e9d2a0';
/** Its colours glow a little, or it would be a black shape in the dark. */
const mats: Record<string, THREE.MeshToonMaterial> = {};
const tm = (c: string) => mats[c] ||= new THREE.MeshToonMaterial({ color: c, emissive: c, emissiveIntensity: .3 });
const put = (p: THREE.Object3D, g: THREE.BufferGeometry, c: string | THREE.Material, x = 0, y = 0, z = 0, r: [number, number, number] = [0, 0, 0]): THREE.Mesh => {
  const m = mesh(g, typeof c === 'string' ? tm(c) : c); m.position.set(x, y, z); m.rotation.set(...r); p.add(m); return m;
};
const ball = (p: THREE.Object3D, r: number, c: string | THREE.Material, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]): THREE.Mesh => { const m = put(p, SPH, c, x, y, z); m.scale.set(r * s[0], r * s[1], r * s[2]); return m; };

let starG: THREE.ExtrudeGeometry | null = null;
function starGeo(): THREE.ExtrudeGeometry {
  if (starG) return starG; const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .52 : 1; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath(); starG = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelThickness: .16, bevelSize: .16, bevelSegments: 2 }); starG.translate(0, 0, -.15); return starG;
}
/** Stars shine by themselves, so they show at night. */
const starM = new THREE.MeshBasicMaterial({ color: STAR });
const star = (p: THREE.Object3D, r: number, x: number, y: number, z: number): THREE.Mesh => { const m = put(p, starGeo(), starM, x, y, z); m.scale.setScalar(r); return m; };

/** A pool of warm light on the ground and a soft beam above, so you can find your way back to it from far off. */
let beamT: THREE.CanvasTexture | null = null, poolT: THREE.CanvasTexture | null = null;
function fade(w: number, h: number, paint: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); return new THREE.CanvasTexture(c); }
function light(p: THREE.Group, col: string): (t: number, look: number) => void {
  beamT ||= fade(32, 64, x => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#000'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.fillRect(0, 0, 32, 64); const e = x.createLinearGradient(0, 0, 32, 0); for (const [k, v] of [[0, 0], [.25, 130], [.5, 255], [.75, 130], [1, 0]]) e.addColorStop(k, `rgb(${v},${v},${v})`); x.globalCompositeOperation = 'multiply'; x.fillStyle = e; x.fillRect(0, 0, 32, 64); });
  poolT ||= fade(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const glow = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ color: col, map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const bm = glow(beamT), pm = glow(poolT), beam = mesh(new THREE.PlaneGeometry(1.5, 5), bm, false), pool = mesh(new THREE.PlaneGeometry(2.6, 2.6), pm, false);
  beam.position.y = 2.5; pool.rotation.x = -Math.PI / 2; pool.position.y = .04; p.add(beam, pool);
  return (t, look) => { beam.rotation.y = look; bm.opacity = .34 + Math.sin(t * 2) * .07; pm.opacity = .5 + Math.sin(t * 2) * .1; };
}
/** Everything solid gets the ink line the characters have; what's called after stays without. */
const ink = (p: THREE.Object3D) => addOutline(p);

/** A star flying to you: a share of your XP. */
export function starPiece(): THREE.Group { const g = new THREE.Group(); ink(star(g, .12, 0, 0, 0)); return g; }

/** The burst behind it for a blink as a blow lands, like in a comic. */
function burst(p: THREE.Object3D): (k: number, look: number) => void {
  const shape = (r: number) => { const s = new THREE.Shape(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, q = r * (i % 2 ? .6 : i % 4 ? .86 : 1.1); if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(q, 0); } s.closePath(); return new THREE.ShapeGeometry(s); };
  const g = new THREE.Group(), flat = (r: number, c: string, z: number) => { const m = mesh(shape(r), new THREE.MeshBasicMaterial({ color: c }), false); m.position.z = z; g.add(m); };
  flat(1.12, '#3a2342', -.52); flat(1.02, '#ffd84a', -.5); flat(.74, '#ffffff', -.48); g.position.y = .75; g.visible = false; p.add(g);
  return (k, look) => { g.visible = k < 1; g.rotation.set(0, look, 0); g.rotateZ(k * .5); g.scale.setScalar(.75 + .45 * k); };
}

const WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' }), HURT = .55, GONE = 1.1;
export interface LostGhost {
  g: THREE.Group;
  /** Moves it on by dt. turn is the way to the player, look the way to the camera. False once it has flown off. */
  tick(dt: number, turn: number, look: number): boolean;
  /** A blow lands: it goes white, winces and reels, and its bag is that much lighter (left: the share still in it). At 0 it lets go and flies off. */
  hit(left: number): void;
  /** How much is in the bag as it appears. */
  bag(left: number): void;
}
export function makeGhost(): LostGhost {
  const g = new THREE.Group(), b = new THREE.Group(), l = light(g, '#cfe2ff'), INK = '#3a2342'; g.add(b);
  const P: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; P.push(new THREE.Vector2(Math.sin(a) * .36 + .0001, .62 + Math.cos(a) * .4)); } P.push(new THREE.Vector2(.38, .4), new THREE.Vector2(.43, .16), new THREE.Vector2(.46, .05)); P.reverse();
  const body = new THREE.LatheGeometry(P, 40), ps = body.attributes.position; for (let i = 0; i < ps.count; i++) { const y = ps.getY(i); if (y < .3) { const a = Math.atan2(ps.getZ(i), ps.getX(i)), k = 1 - y / .3; ps.setY(i, y + Math.sin(a * 6) * .07 * k); } } body.computeVertexNormals();
  const white = new THREE.MeshToonMaterial({ color: '#f6f8ff', emissive: '#5d6c9c', emissiveIntensity: .35, side: THREE.DoubleSide }); put(b, body, white);
  const arms = [-1, 1].map(e => ball(b, .1, white, e * .3, .5, .27, [1, .85, 1.25]));
  const eyes = new THREE.Group(), wince = new THREE.Group(), face = new THREE.Group(); b.add(face); face.add(eyes, wince); wince.visible = false;
  for (const e of [-1, 1]) {
    ball(eyes, .052, INK, e * .125, .74, .325, [.85, 1.25, .5]); ball(eyes, .018, '#ffffff', e * .125 + .015, .765, .352); ball(face, .055, '#ffb3c4', e * .225, .655, .29, [1, .6, .4]);
    for (const u of [-1, 1]) put(wince, new THREE.BoxGeometry(.115, .03, .03), INK, e * .135, .745 + u * .028, .35, [0, e * .35, u * e * -.5]); // > <
  }
  ball(face, .035, INK, 0, .645, .36, [1, .8, .5]); face.traverse(o => { o.castShadow = false; });
  const bag = new THREE.Group(); b.add(bag); bag.position.set(0, .36, .42); ball(bag, .2, '#b9743f', 0, 0, 0, [1, .92, .9]); put(bag, new THREE.CylinderGeometry(.13, .08, .1, 12), '#a5643a', 0, .22, 0); put(bag, new THREE.TorusGeometry(.085, .026, 6, 14), ROPE, 0, .175, 0, [Math.PI / 2, 0, 0]); put(bag, new THREE.CylinderGeometry(.09, .09, .03, 16), GOLD, 0, .0, .18, [Math.PI / 2, 0, 0]);
  const solid: [THREE.Mesh, THREE.Material | THREE.Material[]][] = []; b.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) solid.push([m, m.material]); }); ink(b);
  const ss = [0, 1].map(() => star(g, .085, 0, 0, 0)); ss.forEach(ink); const pow = burst(g);
  let t = 0, hurt = 9, gone = -1, lit = false;
  const flash = (on: boolean) => { if (on !== lit) { lit = on; for (const [m, was] of solid) m.material = on ? WHITE : was; } };
  const fill = (left: number) => { bag.visible = left > 0; bag.scale.setScalar(.55 + .45 * left); };
  return {
    g, bag: fill,
    hit(left) { hurt = 0; fill(left); if (left <= 0) { gone = 0; ss.forEach(s => { s.visible = false; }); } },
    tick(dt, turn, look) {
      t += dt; hurt += dt; l(t, look - turn); g.rotation.y = turn; flash(hurt < .07); pow(hurt / .16, look - turn); eyes.visible = !(wince.visible = hurt < HURT || gone >= 0 && gone < .3);
      const h = Math.max(0, 1 - hurt / HURT), q = 1 + Math.sin(t * 2.2 + 1) * .025 - Math.sin(hurt * 22) * .2 * h; // it squashes and springs back
      b.position.set(0, .22 + Math.sin(t * 2.2) * .09, -.35 * h * h); b.rotation.set(-.45 * h, 0, Math.sin(t * 1.5) * .07 + Math.sin(hurt * 26) * .16 * h); b.scale.set(1 / q, q, 1 / q);
      arms.forEach((a, i) => { a.position.y = .5 + Math.sin(t * 2.2 + i) * .015 + (gone >= 0 ? .3 : .22 * h); });
      ss.forEach((s, i) => { const a = t * 1.2 + i * Math.PI; s.position.set(Math.cos(a) * .62, .85 + Math.sin(t * 2 + i * 2) * .12, Math.sin(a) * .62); s.rotation.y = t * 2 + i; });
      if (gone < 0) return true;
      gone += dt; const k = Math.max(0, (gone - .3) / (GONE - .3)), s = 1 - k * k; b.position.y += k * k * 3.2; b.rotation.y = k * k * 14; b.scale.set(s * (1 - .3 * k) + .001, s * (1 + .5 * k) + .001, s * (1 - .3 * k) + .001); return gone < GONE; // off it goes, spinning up into the sky
    },
  };
}
