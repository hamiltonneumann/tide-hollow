// The paper map's size: in the world (MAPW x MAPH, held in front of the camera) and on its canvas (MW x MH, drawn at MK times).

export const MAPW = 1.12, MAPH = .8, MW = 768, MH = 548, MK = 4 / 3;
/** Looking around on the open map: offset, whether you're dragging it, and the zoom. */
export const mapLook = { x: 0, y: 0, on: false, k: 0 };
