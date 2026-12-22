// What an area's people say (hamilton 2026-12-21): the lines written for them, small talk that suits who they are, or
// nothing at all. Lines can be said just once, and change once they've handed over what they had to give. Plain data and
// no imports from the scene, so it can be tested on its own.
import type { AreaNpc } from './doc';

/** How someone talks: the lines written for them, small talk that suits them, or not at all. */
export type Talk = '' | 'chat' | 'none';

/** What kind of character someone is, from what they wear. The first match wins, most telling pieces first. */
const WORN: [slot: string, piece: string, style: string][] = [
  ['hat', 'crown', 'royal'], ['shirt', 'samurai', 'samurai'], ['hat', 'kabuto', 'samurai'], ['shirt', 'kimono', 'samurai'], ['hat', 'kasa', 'samurai'], ['shirt', 'knight', 'knight'], ['hat', 'helm', 'knight'],
  ['shirt', 'coat', 'pirate'], ['hat', 'captainp', 'pirate'], ['hat', 'bandana', 'pirate'], ['shirt', 'sailor', 'pirate'], ['shirt', 'raincoat', 'fisher'], ['hat', 'rainhat', 'fisher'], ['pants', 'waders', 'fisher'], ['hat', 'bucket', 'fisher'],
  ['hat', 'cowboy', 'cowboy'], ['shirt', 'vest', 'cowboy'], ['shirt', 'ninja', 'ninja'], ['hat', 'ninja', 'ninja'],
];
export const styleOf = (app: any): string => WORN.find(([slot, piece]) => app?.[slot] === piece)?.[2] || '';

const ANY = ['Lovely day for a wander, isn\'t it?', 'Oh, hello! I didn\'t see you there.', 'Mind how you go out there.', 'I could stay here all day.', 'Have you been exploring? You look like an explorer.', 'I had the strangest dream last night. There was a talking turnip.', 'If you find something shiny, pick it up. That\'s what I always say.', 'It\'s nice to see a friendly face.'];
/** By what they wear, what they are, and what they're busy with. */
export const SMALL: Record<string, string[]> = {
  royal: ['Welcome to my kingdom!', 'You may bow. Or wave. Waving is fine.', 'This crown is heavier than it looks.', 'Every kingdom needs someone brave. Is that you?', 'I must remember to ask for a softer throne.'],
  samurai: ['A calm mind makes a steady hand.', 'The blossoms fall, and still the tree stands tall.', 'I train at dawn. And after lunch.', 'Honour first. Then noodles.', 'Bow to your friends, and to your teachers.'],
  knight: ['Halt! Oh, it\'s only you. Carry on.', 'I polished this armour all morning.', 'For honour! And for supper!', 'I once chased a dragon. It was a very small dragon.', 'It gets terribly warm in here.'],
  pirate: ['Arr! Fair winds to ye!', 'Seen any treasure about? Asking for a friend.', 'X marks the spot. It always does.', 'I\'ve sailed every sea there is, and a pond or two.', 'Me hat blew off in a storm once. Never again!'],
  fisher: ['They\'re biting today, I can feel it.', 'You should have seen the one that got away!', 'Patience. That\'s the whole secret.', 'Smell that sea air!', 'Rain or shine, the fish don\'t mind.'],
  cowboy: ['Howdy, partner!', 'This town\'s big enough for all of us.', 'Mighty fine weather for a ride.', 'I reckon there\'s beans for supper.', 'Yeehaw! Sorry. Force of habit.'],
  ninja: ['You didn\'t see me.', 'Shh. I\'m hiding.', 'I was behind you the whole time.', 'Silent as a shadow. Mostly.'],
  chicken: ['Bawk! Good morning!', 'Any seeds going spare?', 'I\'ve been up since before the sun.'], cat: ['I was napping. I\'ll be napping again soon.', 'That sunny spot over there is mine.', 'Purr-fect timing!'], dog: ['A visitor! A visitor! Hello!', 'Want to play fetch? I\'ll fetch.', 'You smell like adventure!'], rabbit: ['Hop along with me sometime!', 'Have you seen any carrots?', 'Oh! You startled me!'], horse: ['I went for a gallop this morning. Marvellous.', 'Neigh-bourly place, this.', 'Got an apple on you?'], sheep: ['I\'m not baa-d at conversation.', 'My wool\'s so fluffy today.', 'I tried counting myself once. Fell right asleep.'], mouse: ['Eep! Hello!', 'I know every little hole in this place.', 'Is that cheese I smell?'], frog: ['Ribbit! I mean, good day.', 'I do love a good puddle.', 'Hop to it!'], bear: ['I could go for some honey.', 'Is it nap time yet?', 'Big hugs! Or a handshake. Up to you.'],
  shop: ['Take a look, there\'s something for everyone.', 'Fresh stock in today!', 'Best prices around!'], cook: ['Hungry? You\'ve come to the right place.', 'The secret ingredient is butter.', 'Mmm, smell that!'], merc: ['Need someone at your side?', 'I\'ve never lost a fight. Well, one.', 'My blade is yours, for a price.'], heal: ['Let me take a look at you.', 'A little rest does wonders.', 'Scrapes and bruises? Not for long.'], smith: ['A good blade needs looking after.', 'Careful, it\'s hot!', 'I can mend just about anything.'],
  fish: ['Shh, you\'ll scare the fish.', 'I nearly had one just now!'], chop: ['Plenty of wood to get through before winter.', 'Stand back a bit!'], dig: ['I\'m sure I buried it around here.', 'Just one more hole.'], sweep: ['I only just swept there!', 'Dust, dust, and more dust.'], read: ['Don\'t tell me how it ends!', 'I\'m just at the good part.'], drink: ['Ahh. Nothing like a warm drink.', 'Pull up a chair!'], guard: ['Nothing gets past me.', 'Move along, please. Or don\'t.'],
};
/** Everything this person might say as small talk: mostly what suits them, with a little of what anyone might say. */
export function smallTalk(d: Pick<AreaNpc, 'app' | 'act' | 'work'>): string[] {
  const job = d.work?.job || '', own = [...new Set([job, d.act as string, styleOf(d.app), d.app?.race || ''])].flatMap(k => SMALL[k] || []);
  return own.length >= 5 ? own : [...own, ...ANY];
}
let last = '';
const chatter = (d: AreaNpc, r: () => number): string => { const all = smallTalk(d), l = all.filter(t => t !== last); return last = l[Math.floor(r() * l.length)] || all[0]; };

/** What they'd say now, a page at a time. Nothing at all means they keep quiet. given: they've handed over their item. heard: this player has already heard their lines. */
export function speech(d: AreaNpc, given: boolean, heard: boolean, r: () => number = Math.random): string[] {
  if (d.talk === 'none') return [];
  const done = (!!d.gift && given) || (!!d.once && heard);
  if (!done) return d.talk === 'chat' ? [chatter(d, r)] : d.say;
  if (d.after?.length) return d.after;
  return d.once ? [] : [chatter(d, r)]; // nothing written for afterwards: small talk, so the old lines never come round again
}
/** Would they say anything? Without picking what. */
export const talks = (d: AreaNpc, given: boolean, heard: boolean): boolean => {
  if (d.talk === 'none') return false; const done = (!!d.gift && given) || (!!d.once && heard);
  return done ? !!d.after?.length || !d.once : d.talk === 'chat' || !!d.say.length;
};
