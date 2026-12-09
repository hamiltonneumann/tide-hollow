// The main renderer, scene, camera and lights. Values moved out of main.ts unchanged (migration phase 2);
// the day/night cycle in main.ts still changes the lights' colours and intensities as time passes.
import * as THREE from 'three';

export interface Stage {
  R: THREE.WebGLRenderer;
  scene: THREE.Scene;
  cam: THREE.PerspectiveCamera;
  hemi: THREE.HemisphereLight;
  /** A soft glow around you at night. */
  lamp: THREE.PointLight;
  sun: THREE.DirectionalLight;
}

export function createStage(canvas: HTMLCanvasElement, pixelRatio: number): Stage {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true });
  R.setPixelRatio(pixelRatio); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fe3ff); scene.fog = new THREE.Fog(0x8fe3ff, 70, 170);
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 500);
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x6fb6c8, .78); scene.add(hemi);
  const lamp = new THREE.PointLight(0xffcf8a, 0, 10, 1.6); scene.add(lamp);
  const sun = new THREE.DirectionalLight(0xfff0d0, .82); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.bias = -.0008;
  scene.add(sun, sun.target);
  return { R, scene, cam, hemi, lamp, sun };
}

/** The game's one stage, filled in by initStage at start-up so any module can reach the camera or scene. */
export const stage = {} as Stage;
export function initStage(canvas: HTMLCanvasElement, pixelRatio: number): Stage {
  return Object.assign(stage, createStage(canvas, pixelRatio));
}
