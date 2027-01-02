// Buildings made from separate pieces: the roof has to rest on the walls, with nothing to see through in between.
import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
// a stand-in for the page: the buildings paint their signs, planks and tiles on canvases
const any: any = vi.hoisted(() => { const any: any = new Proxy(function () {}, { get: (_t, k) => k === Symbol.toPrimitive ? () => 1 : k === 'length' ? 0 : k === 'then' ? undefined : any, set: () => true, apply: () => any, construct: () => any }); return any; });
(globalThis as any).localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
for (const k of ['document', 'window', 'location', 'addEventListener', 'matchMedia', 'Image', 'Audio', 'devicePixelRatio', 'innerWidth', 'innerHeight', 'MutationObserver', 'ResizeObserver', 'requestAnimationFrame', 'screen', 'navigator', 'history', 'visualViewport']) if (!(k in globalThis)) (globalThis as any)[k] = any;
vi.mock('../src/render/scene', () => ({ scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(), R: any, cv: any, PR_MAX: 1, hemi: any, lamp: any, sun: any }));
vi.mock('../src/render/felt', () => ({ feltify: () => {}, feltMat: (m: unknown) => m }));
vi.mock('../src/world/grid', () => ({ TREE_M: {}, dockMesh: () => null }));
vi.mock('../src/world/houses', () => ({ houseMesh: () => null }));
vi.mock('../src/world/townhall', () => ({ townhallMesh: () => null }));
vi.mock('../src/entities/fishing', () => ({ fishMesh: () => new THREE.Group(), poleMesh: () => new THREE.Group() }));
vi.mock('../src/world/signs', () => ({ signTex: () => null }));
vi.mock('../src/world/objects', () => ({ OBJS: { bridge: {}, fountain: {}, lamp: {} }, OBJ_COL: {} }));
vi.mock('../src/world/terrain', () => ({ ROOM: { x: 0, z: 0 } }));
const { catalogue } = await import('../src/area/props');
const { bankMesh } = await import('../src/world/bank');
const { shelterMesh } = await import('../src/world/shelter');
const { museumMesh } = await import('../src/world/museum');
const { styledHouse } = await import('../src/world/housestyles');

/** Looks at a building from the back and both sides, level and from below, up one line after another. Where the look goes far past the wall
 *  and then meets something close again just above, there's a hole under the roof. Says where. upTo is as high as
 *  its walls and eaves go: over that, the lip of a chimney or a sign looks the same. */
function holes(g: THREE.Object3D, upTo = 3.45, across = [-.9, -.45, .15, .6, .9]): string[] {
  const smoke: THREE.Object3D[] = []; g.traverse(o => { if (o.name === 'smoke') smoke.push(o); }); for (const o of smoke) o.parent!.remove(o);
  g.updateMatrixWorld(true); const ray = new THREE.Raycaster(), out: string[] = [];
  for (const [side, a] of [['back', Math.PI], ['left', -Math.PI / 2], ['right', Math.PI / 2]] as const) for (const tilt of [0, .25]) for (const u of across) {
    const from = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), along = new THREE.Vector3(from.z, 0, -from.x), dir = from.clone().negate().setY(tilt).normalize(); let near = 0, far = 0;
    for (let y = 1; y < upTo; y += .03) {
      ray.set(from.clone().multiplyScalar(8).addScaledVector(along, u).setY(y - 6.6 * tilt), dir); const d = ray.intersectObject(g, true)[0]?.distance ?? 99;
      if (!near) { near = d; continue; }
      if (d > near + 1.3) far += .03; else { if (far && far < .6) { out.push(`${side} ${u} at ${y.toFixed(2)}`); break; } near = d; far = 0; }
    }
  }
  return out;
}
const made = (k: string, v?: string) => { const p = catalogue()[k]; return p.make!(p.c || '', () => .5, { i: 'x', k, x: 0, z: 0, v, t: 'x' } as any); };

it('sees a gap under a roof when there is one', () => {
  const g = new THREE.Group(), put = (h: number, y: number, w: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshBasicMaterial()); m.position.y = y; g.add(m); return m; };
  put(2.5, 1.25, 3); const roof = put(.2, 2.6, 3.4); expect(holes(g)).toEqual([]); roof.position.y = 2.72; expect(holes(g).length).toBeGreaterThan(0);
});
for (const k of ['dojo', 'dockhut', 'saloon', 'sheriff', 'store']) it(`${k}: its roof rests on its walls`, () => expect(holes(made(k))).toEqual([]));
it('pagoda: every storey rests on the roof under it', () => expect(holes(made('pagoda'), 5.2)).toEqual([]));
it('baitshop: its roof rests on its walls', () => expect(holes(made('baitshop'), 3.45, [-.9, -.45, .15])).toEqual([])); // open at the front
for (const [n, f] of [['bank', bankMesh], ['shelter', shelterMesh], ['museum', museumMesh]] as const) it(`${n}: its roof rests on its walls`, () => expect(holes(f())).toEqual([]));
for (const v of ['cosy', 'samurai', 'castle', 'cowboy', 'pirate', 'fishing']) it(`the shops built the ${v} way: their roofs rest on their walls`, () => { for (const k of ['shop_smith', 'shop_cook', 'shop_goods', 'shop_heal', 'shop_merc']) expect(holes(made(k, v)), k).toEqual([]); });
for (const [k, upTo] of [['cabin', 2.9], ['timber', 3.4], ['aframe', 3.6], ['mushroom', 3.4], ['tower', 3.6], ['tea', 3.2], ['boat', 3.2]] as const) it(`${k} house: its roof rests on its walls`, () => expect(holes(styledHouse(k, '#ff7a6b', '#fff1d0'), upTo)).toEqual([]));
