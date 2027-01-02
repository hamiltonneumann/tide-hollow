// The wire format between the game and the room server (server/src/index.js).
// Two kinds of WebSocket frames:
//   - binary Int16Array frames for the hot path (movement and quick effects), positions in centimetres
//   - JSON text frames ({ t: '<type>', ... }) for everything else
// Keep this file in step with the server: a change here is a protocol change.

/** Binary frame kinds (the first Int16 of every binary frame). */
export const BIN = { MOVE: 1, FX: 2, FOES: 3, DOC: 9 } as const;

const q = (v: number): number => Math.max(-32767, Math.min(32767, Math.round(v * 100)));

/** Client → server movement: [1, x, z, yaw, vx, vz] in hundredths (12 bytes). x and z are room-local when indoors. */
export function encodeMove(x: number, z: number, yaw: number, vx: number, vz: number): Int16Array {
  return new Int16Array([BIN.MOVE, q(x), q(z), q(yaw), q(vx), q(vz)]);
}

/** Client → server effect (emote, tool use, reaction...): [2, kind, arg] (6 bytes). */
export function encodeFx(k: number, arg = 0): Int16Array {
  return new Int16Array([BIN.FX, k, arg | 0]);
}

/** Numbers per enemy in a FOES frame: [index, x, z, yaw, hp, state], x, z and yaw in hundredths. */
export const FOE_N = 6;
/** Client → server enemy positions: [3, then FOE_N numbers per enemy] (12 bytes each; as text it was 25). Only the ones that changed. */
export function encodeFoes(rows: number[][]): Int16Array {
  const a = new Int16Array(1 + rows.length * FOE_N); a[0] = BIN.FOES;
  rows.forEach((r, i) => r.forEach((v, j) => { a[1 + i * FOE_N + j] = Math.max(-32767, Math.min(32767, v)); })); return a;
}

/** An area sent squashed: two bytes [9, 0], then its gzipped JSON. It arrives just before the welcome that needs it. */
export const isDoc = (data: ArrayBuffer): boolean => data.byteLength > 2 && new Uint8Array(data, 0, 1)[0] === BIN.DOC;
export const canUnzip = typeof DecompressionStream !== 'undefined';
export async function readDoc(data: ArrayBuffer): Promise<any> {
  return new Response(new Blob([new Uint8Array(data, 2)]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}

/** A binary frame relayed by the server, with the sender's slot added after the kind. */
export type BinaryPacket =
  | { kind: 'move'; slot: number; x: number; z: number; yaw: number; vx: number; vz: number }
  | { kind: 'fx'; slot: number; k: number; arg: number }
  | { kind: 'foes'; slot: number; rows: Int16Array };

export function decodeBinary(data: ArrayBuffer): BinaryPacket | null {
  const a = new Int16Array(data);
  if (a[0] === BIN.MOVE && a.length === 7) return { kind: 'move', slot: a[1], x: a[2] / 100, z: a[3] / 100, yaw: a[4] / 100, vx: a[5] / 100, vz: a[6] / 100 };
  if (a[0] === BIN.FX && a.length === 4) return { kind: 'fx', slot: a[1], k: a[2], arg: a[3] };
  if (a[0] === BIN.FOES && a.length > 2 && (a.length - 2) % FOE_N === 0) return { kind: 'foes', slot: a[1], rows: a.subarray(2) };
  return null;
}

/** JSON message types the server sends. */
export type ServerMessageType =
  | 'welcome' | 'error' | 'join' | 'leave' | 'host' | 'kicked'
  | 'drop' | 'drop_no' | 'pick' | 'give' | 'gave' | 'sign' | 'look' | 'chat' | 'lv' | 'mail'
  | 'thomas' | 'thsay' | 'island_name' | 'owner' | 'member' | 'civic'
  | 'ground' | 'path' | 'tree' | 'fence' | 'notes' | 'note_no' | 'flag'
  | 'townhall' | 'hall' | 'isle' | 'house_no' | 'follow';

/** A JSON message from the server. Payload fields depend on `t`; they are typed loosely until the handlers move out of main.ts. */
export interface ServerMessage { t: ServerMessageType; [field: string]: any }

/** Parses a JSON text frame; null if it isn't a message. */
export function parseMessage(text: string): ServerMessage | null {
  try {
    const m = JSON.parse(text);
    return m && typeof m === 'object' && typeof m.t === 'string' ? (m as ServerMessage) : null;
  } catch (e) { return null; }
}

/** Why the server closed the room socket (WebSocket close reason). */
export type CloseReason = 'auth' | 'kicked' | 'banned' | 'full' | 'no_island' | 'deleted' | 'leave' | string;

/** The toast shown when the server closes the room while you're on the island. */
export function closeReasonText(reason: CloseReason): string {
  switch (reason) {
    case 'kicked': return 'The mayor asked you to leave the island.';
    case 'banned': return 'You\'ve been banned from this island.';
    case 'full': return 'That island is full (4 of 4)';
    case 'no_island': return 'That island isn\'t there any more';
    case 'not_live': return 'Nobody is on that island any more';
    case 'harbor_full': return 'Four islands are open already. Try again when one of them closes.';
    case 'deleted': return 'The mayor deleted this island';
    default: return 'Lost connection to the island';
  }
}
