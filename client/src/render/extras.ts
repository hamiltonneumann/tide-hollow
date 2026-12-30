// What a place will draw later in some way of its own: things drawn together (area/batch.ts), doors that open a crack (world/ajar.ts).
// warm.ts draws one of each behind the loading screen, or the first of them would stop the game for a frame or two.
import type * as THREE from 'three';
export interface Extra { list: THREE.Object3D[]; /** once they've been drawn */ done: () => void }
export const extras: (() => Extra)[] = [];
