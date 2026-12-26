// Samurai World: a cherry-blossom village with six areas around it, each opened by what the one before it gives you.
import { World, need, pay, sells, drop, DIRT, GRASS, SAND, COBBLE, MUD, ROCK, type P2 } from './kit';

export function samurai(): World {
  const w = new World('s2', 'Samurai World', 'Win the keys of four masters and climb to the Shogun\'s castle', { style: 'samurai', top: 19, topG: GRASS, road: DIRT, sky: 'sunny' }, 4711);
  // the areas, then the passes between them
  const cove = w.area('Sakura Landing', 0, 154, 27, 15, .5, SAND, 3), hub = w.area('Sakura Village', 0, 76, 51, 45, 1.4), maze = w.area('Bamboo Maze', 116, 92, 52, 50, 2, GRASS, 4), lake = w.area('Lantern Lake', -116, 92, 54, 52, 1);
  const canyon = w.area('War Canyon', -114, -30, 52, 42, 2.4, DIRT, 7), rice = w.area('Rice Terraces', 116, -30, 52, 42, 2.4), castle = w.area('Shogun\'s Castle', 0, -124, 58, 46, 12, GRASS, 4), hot = w.area('Hidden Hot Springs', -120, -138, 42, 32, 10.5, GRASS, 4), moon = w.area('Moon Garden', 126, -134, 42, 34, 11, GRASS, 4);
  const pBam: [P2, P2] = [[40, 82], [74, 90]], pLake: [P2, P2] = [[-41, 82], [-71, 86]], pWar: [P2, P2] = [[-112, 48], [-110, 2]], pRice: [P2, P2] = [[34, 48], [80, -8]], pMoon: [P2, P2] = [[42, -126], [90, -130]], pHome: [P2, P2] = [[-78, -4], [-34, 50]], climb: P2[] = [[0, 38], [-20, 12], [15, -16], [-14, -46], [0, -86]];
  w.pass([[0, 144], [0, 116]], 6, .6, 1.4); w.pass(pBam, 4.5, 1.4, 2); w.pass(pLake, 3.6, 1.4, 1); w.pass(pWar, 3.6, 1, 2.4); w.pass(pRice, 3.6, 1.4, 2.4); w.pass(pMoon, 3.6, 12, 11);
  w.pass(climb, 3.6, 1.4, 12); w.pass([[-112, -66], [-118, -106]], 4, 2.4, 2.4, ROCK);
  w.sea([[0, 190], [0, 200]], 24); w.pass(pHome, 3.6, 2.4, 1.4); w.shape();
  const kBam = w.key('bamboo', 'Bamboo key', '#5fd38a'), kJade = w.key('jade', 'Jade key', '#4d9bff'), kWar = w.key('war', 'War key', '#ff5d6c'), kShogun = w.key('shogun', 'Shogun\'s key', '#ffc93c');

  // a teahouse at the foot of the castle: the last quiet place before the Shogun
  w.shop('Teamaster Ume', 33, -93, -Math.PI / 2, { fit: 'ronin', col: '#5fae4c', act: 'cook', say: ['Sit. Breathe. The Shogun has waited all day, he can wait for one cup more.'], work: { job: 'cook', wares: [{ k: 'tea', p: 5, hp: 10, en: 20 }, { k: 'sushi', p: 10, hp: 50, en: 10 }, { k: 'ramen', p: 12, hp: 60, en: 15 }] } });
  w.put('teatable', 27, -87.5); w.put('parasol', 27, -88, { c: '#e8505b' }); w.put('toro', 30, -97); w.peace(28, -92, 9); w.glade('bonsai', 24, -92, 2);

  // Sakura Landing: the ship, and the way up to the village
  w.start = { x: 0, z: 153, r: Math.PI }; w.clear(0, 153, 5);
  w.harbour([-4, 161], [-4, 177], { lamp: 'toro', goods: ['barrel', 'crate', 'bonsai', 'rock'], boats: ['rowboat', 'rowboat', 'sailboat'], flag: 'nobori' });
  w.gate('torii', 0, 137, Math.PI);
  w.sign('Sakura Village, straight up the road.', 3.5, 145, [0, 153]);
  w.person('Boatman Kenji', -6, 151, { fit: 'fisher', face: [0, 153], say: ['Welcome to Samurai World! Keep your blade close, not everyone here is friendly.', 'Follow the lanterns to the village. Elder Haru knows how every gate here opens.', 'Bring people here a present and they grow fond of you. Some would even move to your island!'], safe: true });
  // the village
  w.town('samurai', 'village', 2, 7, 0, 78, 0); const T: P2 = [0, 78];
  const main = w.road([0, 146], T, 1.8); w.along(main, ['toro', 'redlamp'], 7, 2.8);
  w.person('Elder Haru', 4, 106, { fit: 'ronin', face: [0, 118], col: '#7a4fa0', say: ['Four masters hold the keys of this land. Start east, in the Bamboo Maze. Its master carries the Bamboo key.', 'That key opens the west gate to Lantern Lake. The Jade key lies on the lake\'s last island.', 'Jade opens War Canyon. General Kuro there holds the War key, and that one opens the north gate.', 'Then it is only you, the mountain path and the Shogun.'] });
  w.person('Merchant Aiko', -7, 100, { fit: 'ronin', face: [0, 100], col: '#e8705b', say: ['Packs, spare blades, and something nice to wear?', 'And if you find a pretty fan or a teacup out there, I buy those.'], work: { job: 'shop', wares: sells(['backpack', 30], ['bigpack', 90], ['dagger', 25], ['bow', 60], ['o:ronin', 80], ['o:samurai', 160]) } });
  w.person('Cook Mochi', 9, 98, { race: 'cat', face: [0, 98], act: 'cook', say: ['Eat before you fight. Ramen keeps your arms strong.'], work: { job: 'cook', wares: [{ k: 'sushi', p: 10, hp: 50, en: 10 }, { k: 'ramen', p: 12, hp: 60, en: 15 }, { k: 'tea', p: 5, hp: 10, en: 20 }] } });
  w.person('Smith Tetsu', -10, 62, { fit: 'samurai', face: [0, 62], act: 'smith', say: ['A dull blade is a heavy stick. Let me see yours.'], work: { job: 'smith', wares: sells(['katana', 45], ['dual', 80], ['greatsword', 95]) } });
  w.person('Healer Yuki', 10, 62, { fit: 'ronin', col: '#f4f8ff', face: [0, 62], say: ['Sit still. This only stings a little.'], work: { job: 'heal', fee: 5 } });
  w.person('Ronin Jiro', -5, 46, { fit: 'samurai', face: [0, 60], act: 'guard', say: ['My sword is for hire, and it has never lost.'], work: { job: 'merc', fee: 45, wk: 'katana', hp: 180, dmg: 14, mins: 15 } });
  w.person('Hana', 0, 88, { race: 'rabbit', act: 'walk', chat: true, rad: 9, say: ['Follow the petals, they always fall toward the village.'] }); w.person('Old Taro', -14, 84, { race: 'dog', act: 'sweep', say: ['Petals, petals. Every single day.'] }); w.person('Kiko', 14, 82, { race: 'mouse', act: 'dance', chat: true, say: ['There are warm pools behind War Canyon! You have to climb the wall to find them.'] });
  w.title('Sakura Village', 0, 112, 7); w.glade('cherry', T[0] + 18, 104);
  w.scatter(['cherry', 'cherry', 'cherry', 'pine', 'bush', 'flowers'], 90, hub, { gap: .8 }); w.foot(['cherry', 'bush', 'rock', 'pine', 'boulder'], 100, hub); w.foot(['palm', 'rock', 'bush', 'boulder'], 22, cove); w.scatter(['petals', 'flowers'], 30, hub, { gap: .2 });

  // Bamboo Maze: two rings, one way in through each, and its master in the middle
  const e1 = w.road(T, [78, 91], 1.5); w.along(e1, ['toro'], 9, 2.6); w.gateOn(pBam[0], pBam[1], .5, 'torii', undefined, '#2f8f6a');
  w.hedge('bamboo', 116, 92, 32, 2.7, [-Math.PI / 2 - .05, 1.9]); w.hedge('bamboo', 116, 92, 18, 2.7, [-Math.PI / 2 + .5]);
  for (const a of [-.5, 2.8]) w.row('bamboo', [116 + Math.sin(a) * 21, 92 + Math.cos(a) * 21], [116 + Math.sin(a) * 29, 92 + Math.cos(a) * 29], 2.6, { s: 1.9 });
  w.paint(DIRT, 116, 92, 11); w.ring('toro', 116, 92, 11.5, 8); w.put('bamboo', 116, 80, { s: 1.4 }); w.title('Bamboo Maze', 84, 91, 7);
  for (const [x, z] of [[116, 123], [145, 100], [100, 118], [134, 72], [110, 62]] as P2[]) w.foe('easy', 'sword', x, z, { n: 2 }); w.foe('normal', 'dagger', 116, 113, { n: 2 }); w.foe('normal', 'dual', 136, 92); w.foe('normal', 'bow', 104, 74);
  w.foe('elite', 'dual', 116, 92, { name: 'Bamboo Master Ren', col: '#2f8f6a', hp: 240, drops: [drop(kBam), { k: 'dual', p: 30 }] });
  w.chest(150, 78, 40, 'satchel', [116, 92]); w.chest(121, 116, 25, '', [116, 92]); w.foot(['pine', 'bush', 'rock', 'cherry'], 110, maze); w.scatter(['flowers', 'pebbles', 'lantern'], 24, maze, { gap: .3 });

  // Lantern Lake: islands joined by red bridges, with the Jade key on the last one
  const e2 = w.road(T, [-76, 87], 1.5); w.along(e2, ['toro'], 9, 2.6); w.gateOn(pLake[0], pLake[1], .5, 'torii', need(kBam));
  w.pond(-120, 90, 38, 34, 1.6); const isles: [number, number, number][] = [[-97, 88, 7], [-115, 99, 7], [-116, 77, 7], [-134, 88, 8.5]]; for (const [x, z, r] of isles) w.islet(x, z, r, .55);
  const span = (a: P2, b: P2) => w.bridge((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1])); span([-72, 88], [-97, 88]); span([-97, 88], [-115, 99]); span([-115, 99], [-134, 88]); span([-97, 88], [-116, 77]);
  w.put('pagoda', -137, 88, { r: Math.PI / 2, s: 1.3 }); w.chest(-130, 88, 60, 'k:' + kJade, [-115, 99]); w.put('teatable', -116, 75); w.glade('bonsai', -119, 79, 2);
  for (const [x, z] of isles) w.ring('toro', x, z, 5.6, 5, {}, .5); for (let i = 0; i < 26; i++) { const x = -120 + w.jit(32), z = 88 + w.jit(28); if (!w.dry(x, z) && w.free(x, z, 1, 1)) w.float('lily', x, z, { r: w.rnd() * 6 }); }
  w.title('Lantern Lake', -78, 87, 7); w.foe('normal', 'katana', -99, 91); w.foe('normal', 'katana', -113, 101); w.foe('tough', 'katana', -131, 92, { name: 'Lake Guardian', col: '#3d5a98' }); w.foe('normal', 'bow', -114, 79); w.foe('normal', 'sword', -84, 62, { n: 2 }); w.foe('normal', 'sword', -88, 118, { n: 2 }); w.foe('normal', 'dagger', -112, 54, { n: 2 });
  w.person('Fisher Umi', -82, 100, { race: 'frog', fit: 'fisher', act: 'fish', face: [-100, 96], say: ['The Jade key? In the chest by the pagoda. Cross the long way round, by the south island.'] });
  w.road([-76, 87], [-112, 50], 1.4); w.scatter(['cherry', 'bush', 'flowers', 'reeds'], 120, lake, { gap: .6 }); w.foot(['cherry', 'bush', 'rock', 'pine'], 110, lake);

  // War Canyon: an army camp, watchtowers, and the general
  w.gateOn(pWar[0], pWar[1], .5, 'torii', need(kJade), '#4d9bff'); const e3 = w.road([-112, 48], [-110, -6], 1.6); w.title('War Canyon', -110, 0, 7);
  w.town('samurai', 'camp', 1, 3, -110, -40, 0); w.along(e3, ['nobori'], 8, 3); for (const [x, z] of [[-138, -20], [-80, -24]] as P2[]) w.mesa(x, z, 4, 5);
  for (const [x, z, n] of [[-104, -14, 2], [-124, -20, 2], [-90, -38, 2], [-132, -42, 2]] as [number, number, number][]) w.foe('normal', 'katana', x, z, { n }); w.foe('normal', 'bow', -120, -56, { n: 2 }); w.foe('tough', 'katana', -98, -58, { col: '#8f2f3a' }); w.foe('tough', 'greatsword', -128, -32, { col: '#8f2f3a', fit: 'samurai' });
  w.foe('elite', 'greatsword', -110, -56, { name: 'General Kuro', fit: 'samurai', col: '#c8323c', hp: 380, drops: [drop(kWar), { k: 'greatsword', p: 35 }] });
  w.chest(-142, -46, 70, 'bow', [-110, -40]); w.scatter(['rock', 'boulder', 'spire', 'pebbles', 'pine', 'cherry'], 100, canyon, { gap: .8 }); w.foot(['rock', 'boulder', 'cliff', 'pine'], 100, canyon);
  // up the wall behind it
  w.sign('The rock is rough here. It could be climbed.', -113, -72, [-112, -62]); w.pond(-124, -138, 11, 8, 1.1, 10.4); w.glade('toro', -111, -130, 3); w.title('Hidden Hot Springs', -120, -112, 9);
  w.put('zen', -140, -128, { r: 1 }); w.put('parasol', -110, -140); w.put('teatable', -109, -136, { r: .4 }); w.ring('rock', -124, -138, 13.5, 14, { s: 1.1 });
  w.person('Grandmother Nori', -108, -122, { race: 'sheep', fit: 'ronin', face: [-118, -110], say: ['You climbed all that way? Then you have earned this, dear.'], after: ['Rest your feet in the water. Nobody will find you up here.'], gift: 'bigpack' }); w.chest(-140, -144, 120, 'o:ninja', [-124, -138]);
  w.scatter(['cherry', 'bonsai', 'bush', 'flowers', 'pine'], 80, hot, { gap: .6 }); w.foot(['pine', 'rock', 'bush'], 70, hot);

  // Rice Terraces: a toll, and good money for anyone who clears out the bandits
  const e4 = w.road(T, [84, -12], 1.5); w.gateOn(pRice[0], pRice[1], .45, 'torii', pay(60), '#ffc93c'); w.along(e4, ['toro'], 10, 2.6); w.title('Rice Terraces', 88, -12, 7);
  for (const [x, z, y] of [[100, -46, 2.6], [120, -46, 3], [140, -40, 3.4], [104, -26, 2.4], [124, -24, 2.8]] as [number, number, number][]) { w.level(x, z, 7, 6, 0, y, 3); w.pond(x, z, 6, 5, .4, y - .1, .06); for (let i = -4; i <= 4; i += 2) for (let j = -3; j <= 3; j += 2) w.put('reeds', x + i, z + j, { s: .8 }); }
  w.put('house', 134, -10, { r: -2.4 }); w.put('house', 146, -20, { r: -2 }); w.put('windpump', 88, -34); w.row('hay', [128, -8], [124, -4], 1.6);
  w.person('Farmer Goro', 96, -10, { race: 'horse', fit: 'ronin', act: 'dig', say: ['Bandits took my storehouse! Clear them out and whatever they hid is yours.'] });
  w.foe('normal', 'sword', 112, -14, { n: 2 }); w.foe('normal', 'dual', 112, -36, { n: 2 }); w.foe('normal', 'dagger', 132, -52, { n: 2 }); w.foe('elite', 'dual', 144, -30, { name: 'Bandit Chief Hachi', col: '#e08a3c', drops: [{ k: 'o:ronin', p: 60 }] });
  w.chest(150, -34, 160, 'trailpack', [120, -30]); w.chest(112, -60, 60, '', [112, -40]); w.scatter(['cherry', 'bush', 'flowers', 'pine'], 100, rice, { gap: .8 }); w.foot(['pine', 'bush', 'rock', 'cherry'], 90, rice);

  // the mountain path: a hundred gates' worth of red, then the castle
  w.gateOn([0, 38], [-20, 12], .72, 'torii', need(kWar), '#c8323c'); const up = w.road(T, [0, -88], 1.5, COBBLE);
  for (let i = 1, run = 0; i < up.length - 6; i++) { run += Math.hypot(up[i][0] - up[i - 1][0], up[i][1] - up[i - 1][1]); if (run < 11 || up[i][1] > 18) continue; run = 0; const [a, b] = [up[i - 1], up[i + 2]]; w.put('torii', up[i][0], up[i][1], { r: Math.atan2(b[0] - a[0], b[1] - a[1]) }); }
  w.along(up.filter(p => p[1] < 24), ['toro'], 9, 2.7); w.foe('tough', 'katana', -2, -30); w.foe('normal', 'bow', -6, -56, { n: 2 }); w.title('Shogun\'s Castle', 0, -88, 7);
  const cw = w.walls(0, -126, 10, 8, 0, { gate: 'torii', c: '#f0e6d8', roof: '#a83244', back: false }); w.road([0, -88], cw.front, 1.8, COBBLE); w.road(cw.front, [0, -124], 1.8, COBBLE);
  w.put('pagoda', 0, -132, { s: 1.6 }); for (const e of [-1, 1]) { w.put('dojo', e * 13, -131, { r: -e * Math.PI / 2 }); w.put('dojo', e * 13, -120, { r: -e * Math.PI / 2 }); w.put('cherry', e * 7, -136, { s: 1.1 }); w.put('taiko', e * 5, -123); w.put('armour', e * 4, -127); w.put('redlamp', e * 3.5, -117); w.put('nobori', e * 7, -113); w.put('nobori', e * 9.5, -106); w.put('swordrack', e * 9.5, -114); w.put('zen', e * 15, -139.5); }
  w.foe('tough', 'katana', -4, -98, { n: 2, col: '#8f2f3a' }); w.foe('tough', 'katana', 38, -116, { n: 2 }); w.foe('tough', 'dual', -34, -130, { n: 2 }); w.foe('normal', 'bow', 34, -140, { n: 2 }); w.foe('normal', 'bow', -32, -106, { n: 2 });
  w.foe('boss', 'katana', 0, -120, { name: 'Shogun Takeda', col: '#1f1a24', drops: [drop(kShogun), { k: 'o:samurai', p: 100 }, { k: 'katana', p: 50 }] }); w.chest(-5, -137, 150, '', [0, -120]);
  w.scatter(['cherry', 'cherry', 'pine', 'bonsai', 'bush', 'flowers', 'boulder'], 130, castle, { gap: .7 }); w.foot(['pine', 'pine', 'cherry', 'rock', 'boulder'], 110, castle);

  // Moon Garden: the reward
  w.gateOn(pMoon[0], pMoon[1], .5, 'torii', need(kShogun), '#ffc93c'); const e5 = w.road([0, -96], [94, -130], 1.5, COBBLE); w.along(e5.filter(p => p[0] > 46), ['toro'], 8, 2.7); w.title('Moon Garden', 94, -130, 7);
  w.pond(126, -140, 12, 9, 1.2, 10.9); w.put('dragon', 146, -128, { r: -Math.PI / 2, s: 1.8 }); w.put('zen', 112, -118); w.put('zen', 122, -116, { r: .5 }); w.put('koi', 108, -146); w.chest(140, -124, 500, 'titanpack', [120, -130]); w.chest(140, -132, 300, 'o:royal', [120, -130]);
  w.person('Moon Keeper Luna', 108, -128, { race: 'rabbit', fit: 'ronin', col: '#dfe6ff', face: [98, -130], say: ['No one has stood here in a hundred years. The treasure is yours.', 'Sail home when you\'re ready. The Shogun will want a rematch.'], safe: true });
  w.scatter(['cherry', 'bonsai', 'flowers', 'crystal', 'toro', 'petals'], 110, moon, { gap: .5 }); w.foot(['cherry', 'crystal', 'bush'], 80, moon);

  // the way home from War Canyon: the general's key opens it from either side
  w.gateOn(pHome[0], pHome[1], .5, 'torii', need(kWar), '#c8323c'); w.along(w.road([-84, -10], [-30, 54], 1.5), ['toro'], 9, 2.7); w.sign('Back to Sakura Village.', -83, -14, [-90, -20]);
  // the people out here, any of whom might come home with you, and what's hidden
  w.person('Bamboo Cutter Take', 82, 84, { race: 'horse', fit: 'ronin', col: '#5fd38a', act: 'chop', face: [88, 84], safe: true, say: ['The maze? Go round the outside first. The way into the inner ring is on the far side.', 'I dropped my jade charm in there somewhere. If you find it, it\'s yours.'] });
  w.person('Painter Mizu', -74, 104, { fit: 'ronin', col: '#4d9bff', act: 'sit', face: [-96, 96], safe: true, say: ['I paint this lake every day, and every day it\'s a different blue.'] });
  w.person('Deserter Ken', -96, 6, { fit: 'samurai', col: '#7a5640', face: [-108, 0], safe: true, say: ['I left Kuro\'s army. I\'d rather grow radishes.', 'His key opens the red gate behind me too. It\'s the quick way back to the village.'] });
  w.person('Bath Keeper Sora', -130, -126, { race: 'frog', act: 'sweep', face: [-124, -134], safe: true, say: ['Shoes off, please! Oh, never mind, the water\'s warm either way.'] });
  w.person('Rice Planter Emi', 92, -24, { race: 'rabbit', fit: 'ronin', col: '#ffc93c', act: 'dig', face: [100, -26], safe: true, say: ['Ankle-deep in mud since sunrise. I dream about living by the sea.'] });
  w.person('Little Ryu', 126, -4, { race: 'cat', act: 'dance', face: [120, -10], safe: true, say: ['When I grow up I\'m going to be a hero too. Or a baker.'] });
  w.person('Old Guard Isamu', 21, -89, { race: 'dog', fit: 'samurai', col: '#5a6b7c', act: 'drink', face: [28, -91], safe: true, say: ['I guarded that castle for forty years, until Takeda took it. Now I guard this teapot.', 'He swings wide and slow. Jump, don\'t block.'] });
  w.person('Star Gazer Tsuki', 134, -114, { race: 'sheep', fit: 'ronin', col: '#a77bff', act: 'read', face: [126, -122], safe: true, say: ['Come back after dark. When the fireflies are out, this garden looks like the sky fell into it.'] });
  w.gem('jade', 116, 120); w.gem('jade', -146, 112); w.gem('pearl', 104, -150); w.gem('teacup', -134, -152); w.gem('fan', 146, -56);
  w.chest(36, 104, 25, '', [20, 96]); w.chest(-34, 104, 20, '', [-20, 96]); w.chest(-154, 74, 45, '', [-140, 80]); w.chest(-76, -44, 55, '', [-90, -40]); w.chest(-40, -148, 80, '', [-24, -140]);
  w.skyline(['pine', 'pine', 'cherry'], 260); void MUD; return w;
}
