// The ship in the mayor's opening (flow/ship.ts): a deck out at sea that the ground, the shore and the
// swimming checks treat as solid floor while the scene runs. Kept tiny and free of imports so terrain,
// the player and the strangers can all ask it without tying themselves in knots.
export const SHIP={on:false,x:0,z:-118,/** deck height above the sea */y:2.4,/** half length (along x) and half width (along z) */hl:10.6,hw:3.1,
 /** roll (radians, + tips the -z side down), pitch (+ lifts the stern at +x) and how far it has settled into the water */roll:0,pitch:0,sink:0,
 /** let the player step off the rail (the jump at the end) */open:false,/** the scene has the player (waking up, the leap): no walking */lock:false,/** made it off the ship: Thomas greets you on the beach */survived:false};
/** On the deck? */
export const onShip=(x: number,z: number)=>SHIP.on&&Math.abs(x-SHIP.x)<=SHIP.hl&&Math.abs(z-SHIP.z)<=SHIP.hw;
/** Deck height at a point, rolling, pitching and sinking as it goes down. */
export function shipY(x: number,z: number){return SHIP.y-SHIP.sink+Math.tan(SHIP.roll)*(z-SHIP.z)+Math.tan(SHIP.pitch)*(x-SHIP.x)}
/** Keep someone on the deck (a long box: the pointed bow is out of reach behind the bow rails). */
export function shipClamp(x: number,z: number): [number,number]{return[Math.max(SHIP.x-SHIP.hl,Math.min(SHIP.x+SHIP.hl,x)),Math.max(SHIP.z-SHIP.hw,Math.min(SHIP.z+SHIP.hw,z))]}
