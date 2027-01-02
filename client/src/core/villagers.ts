// Villagers (hamilton 2026-12-24): people you meet in areas who come to live on your island. This file is the rules and the
// words: how friendship grows, who says yes, what they like, and when they leave. Plain data and arithmetic with no
// imports from the scene, because the room server (server/src/index.js) and the offline demo (net/offline.ts) both run it.
import { fishOf } from './fish';
import { findOf } from './finds';
import { RARITY } from './rarity';
import { wears } from './wear';

/** The most villagers an island has room for (hamilton 2026-12-29: as many as it can run). Each brings a walk, a house and maybe a shop, so the
 *  limits are what a phone can draw and how many homes fit with streets between them, trees, shops and players' houses left standing. */
export const FOLK_MAX = 30;
/** Hearts: the most there are, how many a villager has on moving in, and how many make them a friend and not a stranger. */
export const HEARTS = 5, HEARTS_IN = 3, HEARTS_PAL = 2;
/** Days without a present before a heart goes. Only days somebody plays on the island count, so a holiday costs nothing. */
export const IDLE_DAYS = 4;
/** The chance of a rare present, once a day for each player, from a villager with this many hearts. */
export const GIFT_ODDS = .02, GIFT_HEARTS = 4;

/** Out of hearts they pack (hamilton 2027-01-02): this many days somebody plays, they wait beside Sam's dock with their luggage, and can be
 *  talked out of it. Whoever stays has this many hearts again. */
export const GO_DAYS = 3, STAY_HEARTS = 2;

/** The jobs a town meeting can give a villager, and the looks their shop can have (the same ones the world maker has). */
export const TRADES = ['shop', 'cook', 'smith', 'heal', 'merc'] as const;
export type Trade = typeof TRADES[number];
/** Jobs in a building the island already has: one villager each, behind the desk. */
export const POSTS = ['hall', 'bank', 'shelter', 'museum'] as const;
export type Post = typeof POSTS[number];
/** What each post's building is called, and what they do there. All but the town hall are kept with the homes, under the post's own name. */
export const POST_AT: Record<Post, { n: string; d: string }> = {
  hall: { n: 'town hall', d: 'Helps with permits at the town hall desk' }, bank: { n: 'bank', d: 'Looks after everyone\'s records at the bank' },
  shelter: { n: 'animal shelter', d: 'Looks after everyone\'s animals at the shelter' }, museum: { n: 'museum', d: 'Takes in donations at the museum desk' },
};
export type Job = Trade | Post;
/** The job, if it comes with a shop of their own. */
export const tradeOf = (j: Job | undefined): Trade | null => TRADES.find(t => t === j) || null;
export const SHOP_LOOKS = ['cosy', 'samurai', 'castle', 'cowboy', 'pirate', 'fishing'] as const;
export type ShopLook = typeof SHOP_LOOKS[number];
/** A villager's shop stands among the island's homes (FolkHome.npc) under this key; their house is under their own id. A shop nobody
 *  works in yet goes by its trade instead: s_cook. */
export const shopKey = (id: string): string => 's_' + id;
/** Whose shop a key is for, or its trade while it's empty, or '' if it isn't one. */
export const shopOwner = (key: string): string => key.startsWith('s_v_') || key.startsWith('s_') && TRADES.includes(key.slice(2) as Trade) ? key.slice(2) : '';
/** The trade of the shop with this key. */
export const shopTrade = (folk: Folk | undefined, key: string): Trade | null => { const who = shopOwner(key); return !who ? null : tradeOf(who as Trade) || (folk && Object.hasOwn(folk, who) ? tradeOf(folk[who].job) : null); };
/** Does the island have a shop for this trade, with or without anybody in it? */
export const hasShop = (h: FolkHome, t: Trade): boolean => Object.keys(h.npc || {}).some(k => shopTrade(h.folk, k) === t);
/** Empty shops go to whoever has the job and no shop yet. Was there one? */
export function moveIntoShops(h: FolkHome): boolean {
  let any = false; const npc = h.npc || {};
  for (const t of TRADES) { const v = npc[shopKey(t)] && Object.values(h.folk || {}).find(v => v.job === t && !npc[shopKey(v.id)]); if (v) { npc[shopKey(v.id)] = npc[shopKey(t)]; delete npc[shopKey(t)]; any = true; } }
  return any;
}
/** Someone gives up their shop: it stays, empty, unless there's an empty one like it already. t is the trade it was for. */
function vacate(h: FolkHome, id: string, t: Trade | null): boolean {
  const s = h.npc?.[shopKey(id)]; if (!s) return false; delete h.npc![shopKey(id)]; if (t && !h.npc![shopKey(t)]) h.npc![shopKey(t)] = s; return true;
}
export const shopLook = (v: unknown): ShopLook => SHOP_LOOKS.includes(v as ShopLook) ? v as ShopLook : 'cosy';
/** May this islander put up this building for a villager? Their house, their shop once they have a job, or an empty shop if the island has none like it. */
export function mayBuild(folk: Folk | undefined, key: string, npc?: Record<string, any>): boolean { const empty = tradeOf(shopOwner(key) as Trade); if (empty) return !hasShop({ folk, npc }, empty); const who = shopOwner(key), v = folk && Object.hasOwn(folk, who || key) ? folk[who || key] : null; return !!v && (!who || !!tradeOf(v.job)); }

/** How long someone stays in or out, in seconds, and how often they're found at home. */
export const HOME_FOR = 300, HOME_ODDS = .3;
/** Is someone with a house in it just now? Worked out from the shared clock, so everybody finds them in the same place. */
export function atHome(id: string, sec: number): boolean { const off = num('h' + id) % HOME_FOR; return num(id + '@' + Math.floor((sec + off) / HOME_FOR)) % 1000 < HOME_ODDS * 1000; }
/** When they last came out of the door, or if they're in, when they might next: on the hour of their own clock (HOME_FOR), the same for everybody. */
export function outSince(id: string, sec: number): number {
  const off = num('h' + id) % HOME_FOR; let n = Math.floor((sec + off) / HOME_FOR); const start = () => n * HOME_FOR - off;
  if (atHome(id, sec)) { n++; return start(); } for (let i = 0; i < 60 && !atHome(id, start() - 1); i++) n--; return start();
}

export interface Want { k: string; n: number }
export interface Villager {
  id: string; name: string; app: any; /** size */ s: number; /** which of PERSON */ pers: string; /** who invited them */ by: string;
  /** hearts, and days since the last present */
  h: number; idle: number;
  /** the day of their last present (dayOf) */
  given?: number;
  /** the day somebody last did them a favor (core/favors.ts): one a day gives a heart */
  fav?: number;
  /** who has had their chance of a rare present, and on which day */
  met: Record<string, number>;
  /** packed and waiting at the dock: the days left before they go, 1 on the last */
  go?: number;
  /** who has tried to talk them out of it, and on which day */
  pled?: Record<string, number>;
  /** what a town meeting made them, if anything */
  job?: Job;
  /** what they're good at (see skillOf), and the most hearts they've ever had, which is what decides how much of it is known */
  sk?: Skill; top?: number;
}
export type Folk = Record<string, Villager>;
/** The part of an island's shared state these rules touch. */
export interface FolkHome { folk?: Folk; folkDay?: number; npc?: Record<string, any>; /** what's been dug up and is kept (prices.ts) */ spare?: Record<string, number> }

export const dayOf = (ms: number): number => Math.floor(ms / 864e5);
const num = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** Someone from an area, known by one short id on every island. */
export const folkId = (area: string, npc: string): string => 'v_' + num(area + '/' + npc).toString(36);
export const FOLK_ID = /^v_[a-z0-9]{1,10}$/;

/* ---------- what they're good at (hamilton 2026-12-28) ---------- */
/** Everyone who can move in has one trade they're good at, and a rarity (0 common to 3 legendary, core/rarity.ts) that decides what
 *  their shop has. Thomas and Sailor Sam aren't villagers, so they have neither. */
export interface Skill { t: Trade; r: number; /** the heart at which they tell you (TELL_ODDS) */ at: number }
/** The odds of each rarity. */
export const SKILL_ODDS = [.5, .28, .16, .06];
/** How likely they are to have told you their trade by each heart, for each rarity (hamilton 2026-12-28): someone ordinary tells you early, someone
 *  special holds out, and the last heart always does it. What's been found out stays known. */
export const TELL_ODDS = [[.5, .8, 1, 1, 1], [0, .2, .6, 1, 1], [0, 0, 0, .5, 1], [0, 0, 0, .2, 1]];
/** What someone is good at if they live on this island: chance decides, but it's the same for every player there, before they move in and after. */
export function skillOf(id: string, isle: string): Skill {
  let u = num('r' + isle + id) / 2 ** 32, r = 0; while (r < SKILL_ODDS.length - 1 && (u -= SKILL_ODDS[r]) >= 0) r++;
  const luck = num('t' + isle + id) / 2 ** 32; return { t: TRADES[num('s' + isle + id) % TRADES.length], r, at: TELL_ODDS[r].findIndex(o => luck < o) + 1 };
}
/** The stars you've seen so far, up to one for a Common and four for a Legendary. The first comes with their trade, then one a heart, and the last heart shows them all. */
export const starsOf = (s: Skill, q: { h: number; top?: number }): number => { const h = Math.max(q.h, q.top || 0); return h >= HEARTS ? s.r + 1 : h >= s.at ? Math.min(s.r + 1, h - s.at + 1) : 0; };
/** How much of it is known, from their hearts: their trade, and all their stars. */
export const known = (s: Skill, q: { h: number; top?: number }): { trade: boolean; rare: boolean } => { const n = starsOf(s, q); return { trade: n > 0, rare: n > s.r }; };
const STAR = (on: boolean): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500l2.900 6.100 6.600.900-4.800 4.600 1.200 6.700L12 17.600l-5.900 3.200 1.200-6.700L2.500 9.500l6.600-.900z"${on ? ' fill="currentColor"' : ''}/></svg>`;
/** Their specialty in a box, with blank stars that fill in as you become friends, or '' while it's all a secret (hamilton: nothing else tells the player). */
export const skillBox = (s: Skill, q: { h: number; top?: number }): string => { const n = starsOf(s, q); return n ? `<span class="skill" role="img" data-stars="${n}" aria-label="${JOB_NAME[s.t]}, ${n} of ${RARITY.length} stars">${JOB_NAME[s.t]}<i>${RARITY.map((_, i) => STAR(i < n)).join('')}</i></span>` : ''; };
/** How good their shop is: as good as the stars you've seen, so there's more in it as you become friends. */
export const shopRank = (v: Villager): number => v.sk ? Math.max(0, starsOf(v.sk, v) - 1) : 0;
/** Telling you, the first time. {job} is the trade. */
export const TELL_TRADE = ['Can I tell you something? I\'m a _{job}_!', 'You know, I\'ve always been good at one thing. I\'m a _{job}_!'];
export const TELL_RARE = ['I\'m still learning my trade, but you\'ll always get my best.', 'I don\'t like to boast, but I\'m better at my trade than most.', 'I\'ll let you in on a secret: there are very few as good at this as I am.', 'I\'ve never told anyone here, but where I come from, they call me a legend.'];
/** Brings everyone who moved in earlier up to date. Whoever has a shop already is good at that, and what players had been told (it took 3 hearts for everyone, before TELL_ODDS) stays told. */
function settle(h: FolkHome, isle: string): boolean {
  let any = false;
  for (const v of Object.values(h.folk || {})) {
    if (v.sk?.at) continue; const s = skillOf(v.id, isle), t = tradeOf(v.job), told = !!t || !!v.sk && Math.max(v.h, v.top || 0) >= 3; any = true;
    v.sk = { t: t || v.sk?.t || s.t, r: v.sk?.r ?? s.r, at: told ? Math.min(s.at, 3) : s.at }; if (t) v.top = Math.max(3, v.top || 0, v.h);
  }
  return any;
}

/* ---------- what they like ---------- */
/** Something to give, and how many. */
export interface Item { k: string; n: number }
/** Everyone loves one kind of thing (hamilton 2026-12-27) and hints at it when you talk: `hint` goes where a line says {want}.
 *  The words between _ and _ are what to listen for, and light up (hamilton 2026-12-28; hlWords in ui/chat.ts). */
export type Taste = 'weapon' | 'find' | 'food' | 'fish';
export const TASTES: Record<Taste, { hint: string[]; has: (k: string) => boolean }> = {
  weapon: { hint: ['a fine new _weapon_', 'something with a good _sharp edge_', 'a _weapon_, any weapon at all'], has: wears },
  find: { hint: ['a little _treasure_ for my collection', 'something pretty you _found lying about_', 'a new _collectible_ to put on my shelf'], has: k => !!findOf(k) },
  food: { hint: ['something _tasty to eat_', 'a piece of _fruit_ or a nice _cooked fish_', 'a really good _snack_'], has: k => k === 'fruit' || !!fishOf(k)?.cooked || !!fishOf(k)?.f.veg },
  fish: { hint: ['a _fresh fish_', 'something _straight out of the water_', 'a _good catch_, still wriggling'], has: k => !!fishOf(k) && !fishOf(k)!.cooked && !fishOf(k)!.f.junk && !fishOf(k)!.f.veg },
};
const TASTE = Object.keys(TASTES) as Taste[];
/** What someone loves never changes, and is the same for every player. A foodie is always after food. */
export const tasteOf = (id: string): Taste => persOf(id) === 'foodie' ? 'food' : TASTE[num('t' + id) % TASTE.length];
export const likes = (id: string, k: string): boolean => TASTES[tasteOf(id)].has(k);
/** What they say when you've nothing they'd like, and when they've had one of everything you brought. */
export const NO_GIFT = ['Nothing for me just now? What I\'d really love is {want}.', 'You know what would make my day? {want}!', 'If you ever come across {want}, think of me!'];
export const HAD_ALL = ['You\'ve spoiled me today! Surprise me with something different, or come back tomorrow.', 'I\'ve had one of each already! Bring me something new, or try me tomorrow.'];
/** What you gave someone today. Each villager takes as many presents as you like, but one of each kind a day (hamilton 2027-01-02). */
export interface Gifts { last?: string; day?: number; had?: string[] }
export const giftsToday = (p: Gifts | undefined, day: number): string[] => p?.day !== day ? [] : p.had || (p.last ? [p.last] : []);
export function noteGift(p: Gifts, k: string, day: number): void { p.had = [...new Set([...giftsToday(p, day), k])]; p.last = k; p.day = day; }
/** Of everything you have, what you can give them now: what they love, and haven't had from you today. */
export const giftsFor = (id: string, all: string[], p: Gifts | undefined, day: number): string[] => { const had = giftsToday(p, day); return all.filter(k => likes(id, k) && !had.includes(k)); };

/* ---------- would they move? ---------- */
/** The chance they say yes, by hearts (hamilton 2026-12-26): anyone might, and every heart helps. Certain at the most, because by then there's nothing left to bring them before asking again. */
export const YES_ODDS = [.1, .25, .45, .65, .85, 1];
export const yesOdds = (hearts: number): number => YES_ODDS[Math.max(0, Math.min(HEARTS, hearts | 0))];
export const saysYes = (hearts: number, rnd: () => number): boolean => rnd() < yesOdds(hearts);

/* ---------- who they are ---------- */
export interface Person {
  n: string;
  /** hinting at what they like: {want} is one of its TASTES hints */
  ask: string[]; thanks: string[];
  /** saying no as a stranger, saying no as a friend, and yes */
  early: string; maybe: string[]; yes: string;
  /** around the island */
  home: string[];
  /** no house yet, feeling forgotten, and handing over something special */
  roof: string; low: string[]; gift: string;
  /** the last thing they say in a talk */ bye: string[];
}
export const PERSON: Record<string, Person> = {
  sunny: { n: 'Cheerful', ask: ['Ooh, you know what would make today perfect? {want}!', 'I\'ve been dreaming about {want} all morning!'], thanks: ['You remembered! You\'re the best!', 'Yay! Best day ever!'],
    early: 'Aw, that\'s so sweet! Let\'s get to know each other first, though.', maybe: ['Eek, I nearly said yes! Ask me again after one more little favour.', 'So tempting! I just need a bit longer to think.'], yes: 'Really?! YES! I\'ll pack right now! See you on your island!',
    home: ['Good morning, sunshine! Even if it isn\'t morning!', 'I waved at a crab today. It waved back!', 'I\'ve named every tree here. That one is Gerald.', 'Living here is like a holiday that never ends!', 'I made up a song about the dock. It goes: dock, dock, dock!', 'You look like you could use a high five!'],
    roof: 'Sleeping under the stars is an adventure! A house would be lovely too, though.', low: ['Oh... hi. I was starting to think you\'d forgotten me.', 'I\'ve been a bit lonely lately. Maybe I should move on.'], gift: 'Close your eyes and hold out your hands! I found something amazing, and it\'s for YOU!', bye: ['Bye for now! Come back soon, okay?', 'See you later! I\'ll be waving the whole way!'] },
  grump: { n: 'Grumpy', ask: ['Hmph. If you must do something useful, bring me {want}.', 'My back hurts, and {want} would help. Don\'t ask how.'], thanks: ['Hmph. It\'ll do. ...Thank you.', 'About time. It\'s exactly right, actually.'],
    early: 'Move in with a stranger? In this economy? No.', maybe: ['Hmph. I\'ll think about it. Don\'t rush me.', 'Not today. My knee says it\'s going to rain.'], yes: 'Fine. FINE. But I\'m bringing my own chair, and nobody sits in it.',
    home: ['Too much sun. Yesterday there was too much shade.', 'Those waves were at it all night. Whoosh, whoosh, whoosh.', 'I\'m not smiling. That\'s just my face.', 'Back in my day, islands were bigger. And quieter.', 'Someone said good morning to me. The nerve.', 'This place is... tolerable. Don\'t tell anyone I said so.'],
    roof: 'I slept on a root last night. A ROOT. Where\'s my house?', low: ['Oh, so you do still live here.', 'I\'ve had my bag half packed for days. Not that you\'d notice.'], gift: 'Here. It was cluttering up the place. Don\'t make a fuss about it.', bye: ['Right. Off you go, then. Goodbye.', 'That\'s enough chatter for one day. Bye.'] },
  sleepy: { n: 'Sleepy', ask: ['*yawn* I\'d get up for {want}. Maybe.', 'I dreamt you brought me {want}. Was it a dream?'], thanks: ['Mmm, lovely. I\'ll enjoy it after my nap.', 'You\'re so kind. Wake me if you need anything. Or don\'t.'],
    early: 'Moving sounds like a lot of... zzz... a lot of work.', maybe: ['Let me sleep on it. I sleep on everything.', 'Mmm, maybe. Ask me when I\'m more awake.'], yes: 'Does your island have hammocks? Never mind. Yes. I\'ll bring my pillow.',
    home: ['Five more minutes...', 'The best thing about sand is that it\'s already bed-shaped.', 'I\'m not asleep. I\'m resting my eyes while walking.', 'I counted sheep last night. One of them said hello.', 'Is it bedtime? It feels like bedtime.', 'I found a new napping spot. That makes eleven.'],
    roof: 'I can sleep anywhere, but a bed with a roof over it... mmm.', low: ['I had a sad dream. You weren\'t in it.', 'Maybe I\'d sleep better somewhere else.'], gift: 'I woke up holding this. No idea where it came from. You have it.', bye: ['*yawn* Goodbye. Or goodnight. Whichever it is.', 'Bye-bye. I\'m off to find somewhere soft.'] },
  sporty: { n: 'Sporty', ask: ['Big training day! I need {want} to keep me going!', 'Race you! Winner gets {want}. I win, so pay up!'], thanks: ['Power up! You\'re a champ!', 'That\'s what I call teamwork!'],
    early: 'Whoa, slow down! You have to warm up before the big jump!', maybe: ['Good try! One more lap and ask me again!', 'So close! Show me that team spirit one more time!'], yes: 'You\'re on! I\'ll race you there! Three, two, one, GO!',
    home: ['I\'ve run round the whole island twice today!', 'Did you know jumping twice makes you flip? I taught myself that!', 'That sand is brilliant for the legs!', 'Push-ups with me? No? Tomorrow, then!', 'I raced a butterfly. It cheated.', 'Never skip breakfast. Or second breakfast.'],
    roof: 'Camping toughens you up! But even champions need a front door.', low: ['It\'s no fun playing on a team of one.', 'I might be up for a transfer. Just saying.'], gift: 'First prize! I won this ages ago, and you deserve it more than I do!', bye: ['Gotta run! See you at the finish line!', 'Time for another lap! Catch you later!'] },
  posh: { n: 'Fancy', ask: ['One simply must have {want} before afternoon tea.', 'Be a dear and find me {want}, would you?'], thanks: ['Exquisite! You have marvellous taste.', 'Darling, you shouldn\'t have! But I\'m glad you did.'],
    early: 'Darling, we\'ve barely been introduced!', maybe: ['I shall consult my diary. Do ask again.', 'Perhaps. A person of quality is never hasty.'], yes: 'An island residence! How very chic. I accept. Do mind the hat boxes.',
    home: ['The sea view is simply divine this evening. Or morning. Whichever it is.', 'I\'ve decided to call the beach "the promenade".', 'Sand in one\'s shoes is terribly fashionable this season.', 'I do hope there\'s to be a ball at the town hall.', 'Pinkies up, darling. Always.', 'That cat has remarkable poise.'],
    roof: 'A house, darling. With walls. I\'ve been sleeping on my luggage.', low: ['One does begin to feel overlooked.', 'I\'ve had an invitation from elsewhere. I may accept it.'], gift: 'A little something from my private collection. Wear it, use it, adore it.', bye: ['Farewell, darling. Until next time.', 'I must dash. Do take care, won\'t you?'] },
  shy: { n: 'Shy', ask: ['Um... if it\'s no trouble... could I have {want}?', 'I didn\'t want to ask, but... {want} would be nice.'], thanks: ['Oh! For me? Thank you so much...', 'That\'s the kindest thing anyone\'s done today.'],
    early: 'Oh! Um. I don\'t really know you very well yet...', maybe: ['I want to. I\'m just a bit nervous. Ask me again?', 'M-maybe. New places are scary.'], yes: 'You really want me there? ...Okay. Yes. I\'d like that a lot.',
    home: ['Oh! Hello. I was just talking to this flower.', 'I like it here. It\'s quiet in the good way.', 'I practised saying hello today. Hello!', 'I drew a picture of the island. Maybe I\'ll show you one day.', 'The crickets are good listeners.', 'You\'re easy to talk to.'],
    roof: 'I don\'t want to be a bother, but... it does get cold at night without a house.', low: ['It\'s okay if you\'re busy. I understand.', 'I thought maybe you didn\'t want me here any more...'], gift: 'I, um... I\'ve been saving this for someone special. It\'s you. Here.', bye: ['Um... bye. It was nice talking to you.', 'I should go... See you soon, I hope?'] },
  foodie: { n: 'Foodie', ask: ['I\'d swap my very last biscuit for {want}!', 'I want {want} even more than second breakfast!'], thanks: ['Ooh, delicious! I mean, delightful! Thank you!', 'This calls for a celebration snack!'],
    early: 'Let\'s share a few snacks before we share an island!', maybe: ['Hmm, let me chew it over. Get it? Chew?', 'It needs to simmer a little longer. Ask again soon!'], yes: 'An island with fruit growing on the trees? I\'m in! Dinner\'s at mine!',
    home: ['Do you think clouds taste like cream?', 'I\'ve planned breakfast, lunch, and three secret lunches.', 'Everything tastes better by the sea.', 'I tried a coconut. The outside bit is not the good bit.', 'Snack break! It\'s always snack break.', 'If you smell something delicious, that\'s my next idea.'],
    roof: 'No house means no kitchen, and no kitchen is an emergency!', low: ['My snack jar is empty. So is my heart.', 'I hear other islands have better pantries...'], gift: 'I found this at the bottom of my picnic basket. It isn\'t food, so it\'s yours!', bye: ['Bye! My stomach says it\'s lunchtime.', 'See you later! I smell something baking.'] },
  dreamer: { n: 'Dreamy', ask: ['The stars told me you\'d bring me {want}.', 'If I had {want}, I\'d write a poem about it tonight.'], thanks: ['It\'s beautiful. I\'ll remember this moment.', 'You have a kind sort of glow, you know.'],
    early: 'Our stories have only just begun. Let\'s turn a few more pages.', maybe: ['The wind hasn\'t made up its mind. Neither have I.', 'I\'ll ask the moon tonight. Ask me again.'], yes: 'I saw an island in a dream once, and you were on it. Yes. I\'ll come.',
    home: ['Every shell has a bit of the sea\'s diary in it.', 'I wonder what the fish think of us.', 'I saw a cloud shaped like a smaller cloud.', 'If you stand still, you can hear the grass gossiping.', 'Some days I feel like a lighthouse.', 'The horizon and I had a long talk.'],
    roof: 'The sky is a fine ceiling, but it leaks.', low: ['I\'ve been watching the ships go by. One of them might be mine.', 'Even the tide goes out when nobody visits.'], gift: 'This washed up in a dream, and it was still here when I woke. It has your name on it.', bye: ['Farewell. May the tide carry you somewhere lovely.', 'Goodbye for now. I\'ll look for you in the clouds.'] },
};
export const persOf = (id: string): string => { const k = Object.keys(PERSON); return k[num('p' + id) % k.length]; };
export const person = (k: string): Person => PERSON[k] || PERSON.sunny;

/* ---------- talking them out of leaving ---------- */
/** Why they're off, which tells you what they need to hear; what you can say to it, the right thing first; and what comes of it. */
export interface Plea { why: string; say: [string, string, string]; yes: string; no: string }
export const PLEA: Record<string, Plea> = {
  sunny: { why: 'I waved at everybody this week, and _nobody waved back_. I don\'t think anyone would notice if I left.', say: ['I\'d notice! The island isn\'t the same without you waving.', 'You could try waving a bit less.', 'The weather\'s nicer here, though.'], yes: 'You\'d really miss me? Then I\'m staying! Help me unpack!', no: 'Oh. That\'s not really it... Thanks for trying, though.' },
  grump: { why: 'Nobody here _asks what I think_. Not about the noise, not about anything. So I\'m off.', say: ['What do you think we should do better?', 'Cheer up, it\'s not that bad!', 'You do complain rather a lot.'], yes: 'Hmph. First sensible question in weeks. I\'ve got a list. I\'ll need to stay to read it out.', no: 'Typical. See, that\'s exactly what I mean.' },
  sleepy: { why: '*yawn* I keep waking up and _nobody\'s there to say good morning_. It\'s a lonely way to wake up.', say: ['I\'ll come by and say good morning.', 'Have you tried going to bed earlier?', 'The ship will be far too noisy to sleep on.'], yes: 'Mmm, good morning to you too. I\'ll stay. Can I nap on my suitcase first?', no: 'Mmm... no. That won\'t help me sleep.' },
  sporty: { why: 'I trained all week and had _nobody to race_. A champion needs a team!', say: ['I\'m on your team. Race you to the town hall!', 'You could always race the crabs.', 'Maybe you should take a rest.'], yes: 'A teammate! Transfer cancelled! Last one there carries the bags!', no: 'That\'s not team spirit. Swing and a miss!' },
  posh: { why: 'Not one _invitation_, darling. Not a tea, not a party. One has feelings, you know.', say: ['Would you do me the honour of having tea with me?', 'We\'re not really a fancy sort of island.', 'Those are lovely suitcases.'], yes: 'Tea! At last, some manners. Have my hat boxes sent back at once, I\'m staying.', no: 'How... kind of you to say. My ship awaits.' },
  shy: { why: 'I thought maybe I was _in the way_ here. It\'s okay. You don\'t have to say anything.', say: ['You\'re not in the way. You belong here.', 'You should speak up more.', 'You\'ll make new friends somewhere else.'], yes: 'I... belong here? ...Okay. I\'d like to stay. Thank you for coming to find me.', no: 'Oh. Um. Yes. Maybe you\'re right...' },
  foodie: { why: 'I cooked dinner for two every night, and _ate both halves alone_. It\'s just not as tasty.', say: ['Save me a plate. I\'m coming to dinner!', 'At least you got seconds.', 'Cook for one, then. It\'s less washing up.'], yes: 'A dinner guest! Quick, where did I pack the good spoons? I\'m staying!', no: 'Hmm. That leaves a bad taste. Needs more... you know. Company.' },
  dreamer: { why: 'I wrote this island a poem, and there was _nobody to read it to_. The tide says it\'s time to go.', say: ['Read it to me. I\'d love to hear it.', 'Tides come and go. Don\'t worry about it.', 'You could write a shorter one.'], yes: 'You\'d listen? Then the last verse has changed. It ends with me staying.', no: 'The wind carried your words right past me.' },
};
export const pleaOf = (pers: string): Plea => PLEA[pers] || PLEA.sunny;
/** Has this player had their try today? */
export const pledToday = (v: Villager, pid: string, day: number): boolean => v.pled?.[pid] === day;
/** They unpack. */
function unpack(v: Villager): void { delete v.go; delete v.pled; v.h = Math.max(STAY_HEARTS, v.h); v.top = Math.max(v.top || 0, v.h); v.idle = 0; }

/* ---------- at work ---------- */
export const JOB_NAME: Record<Job, string> = { shop: 'Merchant', cook: 'Cook', smith: 'Blacksmith', heal: 'Healer', merc: 'Mercenary', hall: 'Town clerk', bank: 'Banker', shelter: 'Animal keeper', museum: 'Curator' };
/** What they say as you come in, and out on a walk. */
export const WORK_LINES: Record<Job, { hello: string[]; out: string }> = {
  shop: { hello: ['Welcome in! Have a look around.', 'I buy treasures too, if you\'ve found any.'], out: 'The shop\'s open! Pop in whenever you like.' },
  cook: { hello: ['Sit down! Something\'s nearly ready.', 'You look hungry. I can fix that.'], out: 'I came out for some air. The stew can look after itself.' },
  smith: { hello: ['Mind the sparks! What needs mending?', 'Bring that blade here. Let\'s have a look.'], out: 'Even a _blacksmith_ needs a break from the heat.' },
  heal: { hello: ['Come in, come in. Where does it hurt?', 'Take a deep breath. You\'re in good hands.'], out: 'Fresh air is the best medicine. Well, the second best.' },
  merc: { hello: ['Looking for someone to watch your back?', 'Trouble out there? I\'m your blade.'], out: 'All quiet on the island. I don\'t mind, for once.' },
  hall: { hello: ['Welcome to the town hall! Need a permit?', 'Permits, plans, paint. I\'ve got the forms right here.'], out: 'If you need a permit, come and find me at the town hall.' },
  bank: { hello: ['Welcome to the bank! Shall we look at your records?', 'Good to see you. Your records are all in order.'], out: 'I counted every coin twice today. All there!' },
  shelter: { hello: ['Welcome to the shelter! Everyone\'s been fed.', 'Come to see your animals? They\'ve missed you.'], out: 'The animals are all napping, so I came out for a stroll.' },
  museum: { hello: ['Welcome to the museum! Found anything new for us?', 'Have a look around. Every piece has a story.'], out: 'If you find something rare, bring it to me at the museum.' },
};

/* ---------- the island's side ---------- */
export interface Who { pid: string; islander: boolean; admin: boolean; now: number; /** a town meeting is on */ hall?: boolean; /** the island's code */ isle?: string }
/** What to tell everyone, what to tell only the player who asked, and whether a house came down with it. */
export interface Told { all?: any; me?: any; home?: boolean }
const app = (v: any): any => { try { return v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length < 2500 ? v : {}; } catch { return {}; } };
const word = (v: unknown, n: number): string => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
function leave(h: FolkHome, id: string): boolean { const t = tradeOf(h.folk![id].job); delete h.folk![id]; let had = vacate(h, id, t); if (h.npc?.[id]) { delete h.npc[id]; had = true; if (h.spare) h.spare.villager = (h.spare.villager || 0) + 1; /* the house is kept, for the next one who moves in */ } moveIntoShops(h); return had; }

/** One message about villagers ({t: 'folk', op, ...}). Changes the island's state; null when there was nothing to do. */
export function folkAct(h: FolkHome, m: any, who: Who, rnd: () => number = Math.random): Told | null {
  const folk = h.folk ||= {}, id = String(m.op === 'join' ? m.v?.id : m.id), v = Object.hasOwn(folk, id) ? folk[id] : undefined, day = dayOf(who.now), isle = who.isle || '';
  settle(h, isle);
  if (m.op === 'join') {
    if (!who.islander || !FOLK_ID.test(id)) return { me: { t: 'folk_no', why: 'role', id } };
    if (v) return { me: { t: 'folk', folk } }; // a friend asked them first
    if (Object.keys(folk).length >= FOLK_MAX) return { me: { t: 'folk_no', why: 'full', id } };
    const s = +m.v.s, h0 = Math.max(HEARTS_IN, Math.min(HEARTS, m.v.h | 0)); // the friendship you built out there comes with them
    folk[id] = { id, name: word(m.v.name, 20) || 'Islander', app: app(m.v.app), s: s >= .5 && s <= 2 ? s : 1, pers: persOf(id), by: who.pid, h: h0, top: h0, idle: 0, met: {}, sk: skillOf(id, isle) };
    return { all: { t: 'folk', op: 'in', id, by: who.pid, folk } };
  }
  if (!v) return m.op === 'give' ? { me: { t: 'folk_no', why: 'late', id, k: m.k, n: m.n } } : null;
  if (m.op === 'give') {
    if (!likes(id, String(m.k)) || m.n !== 1) return { me: { t: 'folk_no', why: 'late', id, k: m.k, n: m.n } }; // they get their things back. There's no limit to how many they'll take (hamilton 2027-01-02)
    v.top = Math.max(v.top || 0, v.h); v.h = Math.min(HEARTS, v.h + 1); v.top = Math.max(v.top, v.h); v.idle = 0; if (v.go) unpack(v); /* any present they love changes their mind */ v.given = day; return { all: { t: 'folk', op: 'gave', id, by: who.pid, k: m.k, n: m.n, folk } };
  }
  if (m.op === 'favor') { // whoever did it has been paid by their own game; the heart comes once a day
    if (v.fav === day) return null; v.fav = day; v.top = Math.max(v.top || 0, v.h); v.h = Math.min(HEARTS, v.h + 1); v.top = Math.max(v.top, v.h); v.idle = 0; if (v.go) unpack(v); return { all: { t: 'folk', op: 'favor', id, by: who.pid, folk } };
  }
  if (m.op === 'stay') { // the right words, one try a day for each player
    if (!v.go || pledToday(v, who.pid, day)) return null; if (m.say === 0) { unpack(v); return { all: { t: 'folk', op: 'stay', id, by: who.pid, folk } }; }
    v.pled = { ...Object.fromEntries(Object.entries(v.pled || {}).filter(([, d]) => d === day)), [who.pid]: day }; return { me: { t: 'folk', op: 'nostay', id, folk } };
  }
  if (m.op === 'chat') {
    if (v.h < GIFT_HEARTS || v.met[who.pid] === day) return null;
    v.met = { ...Object.fromEntries(Object.entries(v.met).filter(([, d]) => d === day)), [who.pid]: day };
    return rnd() < GIFT_ODDS ? { me: { t: 'folk', op: 'gift', id } } : {};
  }
  if (m.op === 'job') { // given out at a town meeting: a shop's trade, only the one they're good at and once you know what that is, or a post, which anyone can have. The shop they had stays where it is, empty, for the next one with that trade; an empty one for the new trade is theirs at once
    const post = POSTS.find(t => t === m.job), job = tradeOf(m.job) || post; if (!who.admin || !who.hall || job === v.job || job && !post && (job !== v.sk!.t || !known(v.sk!, v).trade) || post && post !== 'hall' && !h.npc?.[post]) return null;
    if (post) for (const o of Object.values(folk)) if (o.job === post) delete o.job; // one at a time: whoever had it is free again
    const out = vacate(h, id, tradeOf(v.job)); if (job) v.job = job; else delete v.job; const shop = moveIntoShops(h) || out;
    return { all: { t: 'folk', op: 'job', id, job: job || '', folk }, home: shop };
  }
  if (m.op === 'leave') { if (!who.admin) return null; const name = v.name, home = leave(h, id); return { all: { t: 'folk', op: 'out', id, name, why: 'asked', folk }, home }; }
  return null;
}
/** A new day on the island: anyone left without a present for too long loses a heart, and after the last one packs and waits at the dock for a few days, then goes. */
export function folkDay(h: FolkHome, now: number, isle = ''): { changed: boolean; left: { id: string; name: string }[] } {
  const day = dayOf(now), folk = h.folk ||= {}, left: { id: string; name: string }[] = []; const fresh = settle(h, isle); if (h.folkDay === day) return { changed: fresh, left };
  h.folkDay = day;
  for (const v of Object.values(folk)) {
    if (v.go) v.go--; else if (++v.idle >= IDLE_DAYS) { v.idle = 0; v.top = Math.max(v.top || 0, v.h); if (--v.h <= 0) { v.h = 0; v.go = GO_DAYS; } }
    if (v.go === 0) { left.push({ id: v.id, name: v.name }); leave(h, v.id); } else delete (v as any).want; // from when they asked for one exact thing
  }
  return { changed: true, left };
}
