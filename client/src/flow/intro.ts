/* Arriving in a new world (hamilton 2026-12-21): no more waking up on the beach. You go straight into the character
   creator, standing where you'd have woken up, and walk off from there once your islander is made. */
import { game } from '../core/state';
import { wake } from '../world/island';
import { openCustom } from '../ui/customizer';
import { hideGameUI } from './flow';

export function intro(){hideGameUI();const me=game.me!;me.pos.set(wake.x,0,wake.y);me.yaw=Math.atan2(-wake.x,-wake.y);/* facing inland */
 me.c.g.position.copy(me.pos);me.c.g.rotation.set(0,me.yaw,0);openCustom(true)}
