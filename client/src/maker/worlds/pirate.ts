// Pirate Bay: a port town, a lagoon full of islets, and a skull fortress behind two gates in a row.
import { World, need, pay, level, sells, drop, DIRT, GRASS, SAND, MUD, ROCK, type P2 } from './kit';

export function pirate(): World {
  const w = new World('p2', 'Pirate Bay', 'Two stolen keys open the Skull Fortress. Captain Blackfin is waiting', { style: 'pirate', top: 18, topG: GRASS, road: DIRT, sky: 'sunny' }, 1720);
  const port = w.area('Port Marrow', 0, 108, 53, 46, .8, SAND), lagoon = w.area('Blue Lagoon', 0, 0, 56, 43, .7, SAND), jungle = w.area('Monkey Jungle', -114, 8, 46, 48, 1.4), caves = w.area('Smugglers\' Caves', 119, 6, 42, 46, 1.4, ROCK, 6);
  const market = w.area('Black Market', 118, 114, 42, 39, 1.2, SAND), wrecks = w.area('Shipwreck Graveyard', -118, 118, 42, 37, .6, SAND), fort = w.area('Skull Fortress', 0, -120, 54, 42, 7, ROCK, 4), cove = w.area('Treasure Cove', 120, -116, 41, 42, 4, SAND), hide = w.area('Hidden Lagoon', -118, -116, 42, 38, 9.5, GRASS, 4);
  const pJun: [P2, P2] = [[-48, 4], [-78, 6]], pCav: [P2, P2] = [[48, 4], [88, 6]], pMar: [P2, P2] = [[46, 110], [84, 113]], pWre: [P2, P2] = [[-46, 110], [-84, 115]], pFort: [P2, P2] = [[0, -36], [0, -88]], pHome: [P2, P2] = [[90, 38], [40, 84]], pCove: [P2, P2] = [[48, -120], [86, -118]];
  w.pass([[0, 72], [0, 34]], 6, .8, .7); w.pass(pJun, 4.5, .7, 1.4); w.pass(pCav, 3.6, .7, 1.4); w.pass(pMar, 3.6, .8, 1.2); w.pass(pWre, 3.6, .8, .6); w.pass(pFort, 3.6, .7, 7); w.pass(pCove, 3.6, 7, 4); w.pass([[-114, -34], [-118, -86]], 4, 1.4, 1.4, ROCK);
  w.sea([[0, 179], [0, 200]], 27); w.pass(pHome, 3.6, 1.4, .8); w.shape();
  const kRusty = w.key('rusty', 'Rusty key', '#ff9f43'), kSmug = w.key('smug', 'Smuggler\'s key', '#4d9bff'), kBone = w.key('bone', 'Bone key', '#dfe6ef'), kBlack = w.key('black', 'Blackfin\'s key', '#ffc93c');

  // a tavern on the lagoon, where every road on the island meets
  w.shop('Innkeeper Grog', 30, 31, Math.PI, { fit: 'pirate', race: 'bear', act: 'cook', say: ['Jungle, caves or fortress, you\'ll want a full belly first.'], work: { job: 'cook', wares: [{ k: 'chowder', p: 11, hp: 60, en: 10 }, { k: 'roast', p: 20, hp: 100, en: 20 }, { k: 'bread', p: 3, hp: 20, en: 0 }] } });
  w.shop('Bandage Bess', 38, 27, Math.PI, { col: '#f4f8ff', say: ['Everyone who goes to that fortress comes back to me. If they come back.'], work: { job: 'heal', fee: 8 } }); w.put('pirateflame', 25, 25); w.put('barrels', 26, 32); w.put('hammock', 25.5, 28.5, { r: 1.2 }); w.peace(32, 27, 9);

  // Port Marrow
  w.start = { x: 0, z: 140, r: Math.PI }; w.clear(0, 140, 5); w.harbour([-6, 146], [-6, 162], { lamp: 'shiplamp', goods: ['barrels', 'crate', 'crabpot', 'anchor', 'barrel'], boats: ['rowboat', 'rowboat', 'rowboat'], flag: 'skullflag' }); w.pier([24, 143], [24, 158]); w.float('sailboat', 12.5, 153);
  w.sign('Port Marrow. Mind your pockets!', 3.5, 132, [0, 140]);
  const town: P2 = [0, 98]; w.town('pirate', 'village', 2, 11, 0, 98, 0); const main = w.road([0, 137], town, 1.8); w.along(main, ['shiplamp', 'barrels'], 8, 2.9);
  w.person('Harbour Master Finn', -6, 137, { fit: 'pirate', face: [0, 140], safe: true, say: ['Welcome to Pirate Bay! Keep that blade of yours handy.', 'Talk to Old Marla up the road. She knows every lock on this island.', 'And be kind to folk! Bring them what they like and they might sail home with you.'] });
  w.person('Old Marla', 5, 120, { fit: 'captain', col: '#7a4fa0', face: [0, 124], say: ['Captain Blackfin sits in the Skull Fortress, north past the lagoon. Two gates, two keys.', 'The first is the Smuggler\'s key. The caves are locked, but the Monkey King in the jungle stole a Rusty key that fits.', 'The second is the Bone key, in the Shipwreck Graveyard to the west. They only let in sailors of level 3.', 'Beat Blackfin and his own key opens Treasure Cove. Nobody has come back with it yet.'] });
  w.person('Quartermaster Bo', -9, 112, { fit: 'pirate', race: 'dog', face: [0, 112], say: ['Bags, blades, and a hat if you like.', 'Found any old coins or shells? I\'ll take them off you for a fair price.'], work: { job: 'shop', wares: sells(['backpack', 30], ['bigpack', 90], ['dagger', 25], ['bow', 60], ['pole', 20], ['o:pirate', 80]) } });
  w.person('Cook Barnacle', 9, 110, { race: 'frog', act: 'cook', face: [0, 110], say: ['Chowder! Mostly fish.'], work: { job: 'cook', wares: [{ k: 'chowder', p: 11, hp: 60, en: 10 }, { k: 'bread', p: 3, hp: 20, en: 0 }, { k: 'pie', p: 9, hp: 35, en: 15 }] } });
  w.person('Smith Ironhook', -12, 82, { fit: 'pirate', col: '#5a4636', act: 'smith', face: [0, 86], say: ['I sharpen, I mend, I sell.'], work: { job: 'smith', wares: sells(['cutlass', 40], ['sword', 45], ['dual', 80]) } });
  w.person('Doc Coral', 12, 84, { fit: 'fisher', col: '#f4f8ff', face: [0, 88], say: ['Bitten, stabbed or seasick?'], work: { job: 'heal', fee: 5 } }); w.person('Mad Molly', 0, 76, { fit: 'captain', act: 'guard', face: [0, 90], say: ['I\'ll fight anyone, for a price.'], work: { job: 'merc', fee: 45, wk: 'cutlass', hp: 170, dmg: 14, mins: 15 } });
  w.person('Pip', 6, 102, { race: 'mouse', act: 'dance', chat: true, say: ['I saw a waterfall of light above the jungle cliffs. I bet you could climb up there!'] }); w.person('Sailor Tom', -10, 102, { fit: 'pirate', act: 'drink', say: ['The lagoon islands? Take a rowboat. There\'s a chest on every one.'] }); w.person('Gull', 0, 106, { race: 'chicken', act: 'walk', rad: 9, chat: true, say: ['Squawk! Shiny! Squawk!'] });
  w.title('Port Marrow', 0, 126, 7); w.glade('palm', 20, 122); w.scatter(['palm', 'palm', 'bush', 'crate', 'barrel', 'flowers', 'pebbles'], 70, port, { gap: .8 }); w.foot(['rock', 'boulder', 'bush', 'palm'], 90, port);

  // Blue Lagoon: rowboats, and a chest on each islet
  w.pond(0, -2, 42, 30, 1.6); const isles: [number, number, number][] = [[-20, -4, 6], [16, 7, 7], [6, -17, 6]]; for (const [x, z, r] of isles) w.islet(x, z, r, .6);
  const shore = w.road([0, 78], [0, 34], 1.8); w.along(shore, ['shiplamp'], 9, 3.4); w.title('Blue Lagoon', 0, 38, 8);
  for (const [x, z, r] of [[-6, 19, 0], [4, 20, .3], [-11.5, 12.5, -.4]] as [number, number, number][]) w.float('rowboat', x, z, { r }); w.put('xmark', -20, -6); w.chest(-22, -3, 45, 'bow', [0, 0]); w.chest(18, 9, 60, 'satchel', [0, 20]); w.chest(6, -18, 80, 'dual', [0, 20]); w.foe('normal', 'cutlass', 14, 4); w.foe('normal', 'cutlass', 4, -14); w.foe('easy', 'cutlass', -17, -5);
  for (const [x, z] of isles) w.scatter(['palm', 'palm', 'rock', 'bush', 'pirateflame'], 6, { x, z, rx: 5, rz: 5 }, { gap: .2 });
  w.road([0, 36], [-50, 4], 1.5); w.road([0, 36], [50, 4], 1.5); w.road([-44, 0], [0, -38], 1.4); w.road([44, 0], [0, -38], 1.4);
  w.person('Ferryman Skip', 10, 32, { fit: 'pirate', face: [0, 36], say: ['Those boats are free. Hop in and steer for the islands!'] }); w.scatter(['palm', 'palm', 'rock', 'bush', 'crabpot', 'reeds'], 50, lagoon, { gap: .8 }); w.foot(['boulder', 'rock', 'palm', 'bush'], 80, lagoon);

  // Monkey Jungle: thick trees, a camp, and the thief of the Rusty key
  const j1 = w.road([-50, 4], [-110, 8], 1.4); w.title('Monkey Jungle', -84, 6, 8); w.paint(DIRT, -118, 8, 9); w.ring('pirateflame', -118, 8, 9.5, 6, {}, .3); w.put('statue', -126, 8, { r: Math.PI / 2, s: 1.6 }); w.put('bones', -121, 13);
  for (const [x, z, r] of [[-104, 30, 1], [-132, 36, 2], [-134, -18, .4]] as [number, number, number][]) w.put('arch', x, z, { r, s: 1.5 }); w.ring('pillar', -118, 8, 13, 8, { s: 1.2 });
  for (const [x, z] of [[-96, 2], [-104, -14], [-100, 22]] as P2[]) w.foe('easy', 'dagger', x, z, { n: 2, col: '#7a5640' }); w.foe('normal', 'bow', -130, 24, { n: 2, col: '#5a4636' }); w.foe('normal', 'dual', -136, -8, { n: 2, col: '#7a5640' });
  w.foe('elite', 'dual', -118, 8, { name: 'The Monkey King', race: 'bear', col: '#e08a3c', hp: 240, drops: [drop(kRusty), { k: 'satchel', p: 60 }] }); w.chest(-146, 20, 40, 'dagger', [-118, 8]); w.chest(-124, 44, 35, '', [-118, 8]); void j1;
  w.scatter(['oak', 'beech', 'palm', 'bush', 'bigshroom', 'flowers', 'reeds'], 210, jungle, { gap: .4, big: 1.5 }); w.foot(['oak', 'bush', 'rock', 'boulder'], 100, jungle); w.sign('Rough rock. Good for climbing.', -114, -42, [-114, -34]);
  w.pond(-120, -122, 17, 13, 1.4, 9.4); w.title('Hidden Lagoon', -118, -92, 8); w.glade('palm', -104, -112, 3); w.cascade(-120, -124, Math.PI); w.person('Hermit Ziggy', -106, -100, { race: 'sheep', fit: 'pirate', face: [-116, -92], say: ['Forty years up here and you\'re my first guest! Take this old pack.'], after: ['The view fixes everything. Except boredom.'], gift: 'bigpack' }); w.chest(-142, -112, 130, 'o:pirate', [-120, -122]);
  w.scatter(['palm', 'cherry', 'flowers', 'bush', 'crystal'], 80, hide, { gap: .6 }); w.foot(['oak', 'rock', 'bush'], 70, hide);

  // Smugglers' Caves
  w.gateOn(pCav[0], pCav[1], .5, 'gate', need(kRusty), '#8a5a34'); w.road([50, 4], [112, 6], 1.5); w.title('Smugglers\' Caves', 89, 6, 8); w.town('pirate', 'camp', 1, 5, 116, 0, -Math.PI / 2);
  for (const [x, z, r] of [[100, -22, 5], [136, 24, 6], [98, 30, 4], [138, -20, 5]] as [number, number, number][]) w.mesa(x, z, r, 6); w.put('mine', 146, 4, { r: -Math.PI / 2 });
  for (const [x, z] of [[96, 10], [108, 28], [112, -26]] as P2[]) w.foe('normal', 'cutlass', x, z, { n: 2, col: '#3a3a4a' }); w.foe('normal', 'bow', 126, -14, { n: 2 }); w.foe('tough', 'cutlass', 124, 16, { col: '#8f2f6b' });
  w.foe('elite', 'cutlass', 136, 4, { name: 'Smuggler Queen Vex', col: '#8f2f6b', hp: 340, drops: [drop(kSmug), { k: 'cutlass', p: 35 }] }); w.chest(118, 36, 90, 'trailpack', [114, 6]); w.chest(114, -36, 60, '', [114, 6]);
  w.scatter(['spire', 'boulder', 'crystal', 'crate', 'barrels', 'lantern', 'rock', 'skull'], 100, caves, { gap: .9 }); w.foot(['boulder', 'cliff', 'crystal', 'rock'], 100, caves);

  // Black Market: a toll, then the best shopping in the bay
  w.gateOn(pMar[0], pMar[1], .5, 'gate', pay(60), '#ffc93c'); w.road(town, [84, 113], 1.5); w.road([84, 113], [116, 114], 1.6); w.title('Black Market', 90, 113, 8); w.paint(DIRT, 118, 114, 14); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + .6 + i * .86; w.put('stall', 118 + Math.sin(a) * 13, 114 + Math.cos(a) * 13, { r: a + Math.PI }); } w.put('pirateflame', 118, 114, { s: 1.5 });
  w.person('Silk Sadie', 118, 104, { fit: 'captain', col: '#8f2f6b', face: [118, 114], say: ['Nothing here is stolen. Recently.'], work: { job: 'shop', wares: sells(['o:captain', 180], ['trailpack', 160], ['giantpack', 300], ['katana', 90], ['greatsword', 110]), buying: true, buys: sells(['sword', 15], ['cutlass', 15], ['dagger', 8], ['bow', 20], ['dual', 30]) } }); w.person('One-Eye Rudd', 128, 118, { race: 'cat', fit: 'pirate', face: [118, 114], act: 'guard', say: ['The best there is. Twice the price.'], work: { job: 'merc', fee: 110, wk: 'greatsword', hp: 320, dmg: 22, mins: 20 } }); w.person('Whisper', 108, 122, { race: 'rabbit', face: [118, 114], say: ['Thieves hid their haul behind the tents at the back. You didn\'t hear it from me.'] });
  w.foe('normal', 'dagger', 144, 130, { n: 2 }); w.foe('tough', 'dual', 138, 138, { name: 'Pocket Pete' }); w.chest(146, 134, 170, 'bow', [118, 114]); w.scatter(['tent', 'crate', 'barrels', 'palm', 'bush', 'skullflag'], 60, market, { gap: 1 }); w.foot(['rock', 'boulder', 'palm', 'bush'], 80, market);

  // Shipwreck Graveyard
  w.gateOn(pWre[0], pWre[1], .5, 'gate', level(3), '#4a4452'); w.road(town, [-84, 115], 1.5); w.road([-84, 115], [-112, 118], 1.5); w.title('Shipwreck Graveyard', -88, 115, 8); w.pond(-124, 128, 22, 14, 1.5);
  for (const [x, z, r, s] of [[-102, 98, .6, 1.2], [-138, 100, 2.2, 1.3], [-124, 128, 1.2, 1.4], [-146, 122, .2, 1]] as number[][]) w.put('shipwreck', x, z, { r, s }); w.scatter(['skull', 'bones', 'anchor', 'grave', 'crate', 'boulder', 'lantern', 'broken'], 80, wrecks, { gap: .8 });
  w.foe('normal', 'cutlass', -104, 110, { n: 2, col: '#5f6f7f' }); w.foe('normal', 'sword', -120, 104, { n: 2, col: '#5f6f7f', fit: 'pirate' }); w.foe('normal', 'bow', -104, 136, { n: 2, col: '#5f6f7f' }); w.foe('tough', 'cutlass', -140, 110, { col: '#5f6f7f' });
  w.foe('elite', 'greatsword', -128, 110, { name: 'Bones McGraw', fit: 'captain', col: '#dfe6ef', hp: 380, drops: [drop(kBone), { k: 'greatsword', p: 35 }] }); w.chest(-148, 134, 110, 'finepole', [-118, 118]); w.foot(['boulder', 'rock', 'spire'], 80, wrecks);

  // the Skull Fortress, behind both gates
  w.gateOn(pFort[0], pFort[1], .36, 'gate', need(kSmug), '#4d9bff'); w.gateOn(pFort[0], pFort[1], .72, 'gate', need(kBone), '#dfe6ef'); const up = w.road([0, -38], [0, -90], 1.6); w.along(up, ['skullflag', 'pirateflame'], 7, 2.7); w.title('Skull Fortress', 0, -88, 8);
  const cw = w.walls(0, -124, 9, 7, 0, { gate: 'castlegate', c: '#8a8590', roof: '#3a3a4a' }); w.road([0, -90], cw.front, 1.8); w.road(cw.front, [0, -122], 1.8); w.put('skullrock', 0, -136, { s: 1.4 }); for (const e of [-1, 1]) { w.put('cannon', e * 6, -101, { r: 0 }); w.put('cannon', e * 12, -101); w.put('dockhut', e * 13, -132, { r: -e * Math.PI / 2 }); w.put('dockhut', e * 13, -120, { r: -e * Math.PI / 2 }); w.put('pirateflame', e * 5, -130); w.put('barrels', e * 8, -112); w.put('swordbarrel', e * 10, -126); w.put('skullflag', e * 4, -112); }
  w.foe('tough', 'cutlass', -8, -98, { n: 2, col: '#c8323c' }); w.foe('tough', 'cutlass', 30, -106, { n: 2, col: '#c8323c' }); w.foe('normal', 'bow', -30, -106, { n: 2 }); w.foe('tough', 'dual', -34, -130, { n: 2 }); w.foe('normal', 'bow', 34, -138, { n: 2 }); w.foe('tough', 'greatsword', 0, -112, { fit: 'pirate' });
  w.foe('boss', 'cutlass', 0, -122, { name: 'Captain Blackfin', col: '#1f1a24', fit: 'captain', drops: [drop(kBlack), { k: 'o:captain', p: 100 }, { k: 'cutlass', p: 50 }] }); w.chest(-7, -138, 150, '', [0, -122]);
  w.scatter(['boulder', 'spire', 'skull', 'bones', 'pine', 'rock', 'cannon'], 110, fort, { gap: .8 }); w.foot(['boulder', 'cliff', 'pine', 'rock'], 100, fort);

  // Treasure Cove
  w.gateOn(pCove[0], pCove[1], .5, 'gate', need(kBlack), '#ffc93c'); const last = w.road([0, -94], [88, -118], 1.5); w.along(last.filter(p => p[0] > 50), ['pirateflame'], 8, 2.7); w.title('Treasure Cove', 90, -118, 8); w.pond(130, -106, 16, 12, 1.4, 3.8);
  w.chest(118, -134, 500, 'titanpack', [104, -118]); w.chest(126, -132, 300, 'o:captain', [104, -118]); w.put('xmark', 122, -128, { s: 1.6 }); for (const [x, z] of [[112, -136], [122, -138], [132, -136], [110, -130]] as P2[]) w.put('pirateloot', x, z, { r: w.rnd() * 6, s: 1.2 }); for (const [x, z] of [[138, -128], [106, -140]] as P2[]) w.put('piratechest', x, z, { r: w.rnd() * 6 }); w.put('shipwreck', 144, -124, { r: 1 });
  w.person('Parrot Polly', 104, -112, { race: 'chicken', col: '#e8433f', face: [92, -118], safe: true, say: ['Squawk! You beat Blackfin! You beat Blackfin!', 'Take the gold, take the gold! He\'ll be back, he always comes back. Squawk!'] });
  w.scatter(['palm', 'palm', 'crystal', 'treasure', 'flowers', 'rock', 'bush'], 80, cove, { gap: .6 }); w.foot(['palm', 'boulder', 'crystal', 'bush'], 80, cove);

  // the way home from the caves: the Smuggler's key opens it from either side
  w.gateOn(pHome[0], pHome[1], .5, 'gate', need(kSmug), '#4d9bff'); w.along(w.road([94, 32], [36, 88], 1.5), ['shiplamp'], 9, 2.7); w.sign('Back to Port Marrow.', 96, 36, [102, 28]);
  // the people out here, any of whom might come home with you, and what's hidden
  w.person('Castaway Cass', -86, 14, { race: 'cat', fit: 'fisher', act: 'sit', face: [-80, 6], safe: true, say: ['I\'ve been stranded here for two years. Well, I can see the port from here, but the food in the jungle is better.', 'The Monkey King hides pretty things among the pillars.'] });
  w.person('Bat Watcher Nim', 88, -8, { race: 'mouse', fit: 'pirate', act: 'read', face: [94, 0], safe: true, say: ['Shhh. If you listen, you can hear the sea under the caves.', 'Vex\'s key opens the back tunnel to the port as well. Saves your feet.'] });
  w.person('Deckhand Joss', -92, 128, { fit: 'pirate', col: '#5b8def', act: 'sweep', face: [-86, 116], safe: true, say: ['I\'m the only one of my crew who isn\'t a skeleton. It gets lonely.'] });
  w.person('Card Sharp Lila', 104, 132, { race: 'rabbit', fit: 'captain', col: '#ff5d6c', act: 'sit', face: [118, 114], safe: true, say: ['Pick a card. No, not that one.', 'I\'d quit all this for a quiet island with a decent dock.'] });
  w.person('Waterfall Kid Bo', -126, -106, { race: 'frog', act: 'dance', face: [-120, -118], safe: true, say: ['Ziggy says I can stay as long as I don\'t tell anyone about the pearl. Oops.'] });
  w.person('Prisoner Mateo', -24, -92, { fit: 'pirate', col: '#dfe6ef', act: 'sit', face: [-6, -90], safe: true, say: ['I rowed for Blackfin for ten years. Beat him and I\'m a free man.', 'He keeps his best gold behind the skull.'] });
  w.person('Turtle Tess', 134, -96, { race: 'sheep', fit: 'fisher', act: 'fish', face: [130, -106], safe: true, say: ['No one has fished here since Blackfin locked the gate. They\'re biting like mad!'] });
  w.gem('pearl', 6, -19); w.gem('pearl', -142, -130); w.gem('spyglass', -146, -14); w.gem('bottle', -100, 142); w.gem('coin', 146, 96); w.gem('ruby', 152, 30);
  w.chest(38, 128, 25, '', [24, 118]); w.chest(-40, 88, 20, '', [-24, 92]); w.chest(-146, 90, 45, '', [-130, 100]); w.chest(-42, -140, 80, '', [-28, -132]);
  w.skyline(['oak', 'pine', 'beech'], 240); void MUD; return w;
}
