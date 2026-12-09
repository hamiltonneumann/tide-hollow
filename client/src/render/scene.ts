/* The canvas and the three.js stage (renderer, scene, camera, lights), made once at load so every module can import them. */
import { $ } from '../core/util';
import { game } from '../core/state';
import { initStage } from './stage';

/* ---------- three setup ---------- */
export const cv=$('#c');
export const PR_MAX=Math.min(devicePixelRatio,2);
game.prNow=PR_MAX;
export const{R,scene,cam,hemi,lamp,sun}=initStage(cv as HTMLCanvasElement,game.prNow);
