# Tidehollow

A cosy, landscape-only island game prototype. You create an account, build your character (a human or one of nine animals), explore your island, and share it with up to 3 friends by island code. The game always plays sideways: on a phone held upright it turns itself.

**Status:** multiplayer prototype. Served from Cloudflare, islands live in rooms of up to 4 players and save to a Google Sheet. Opened anywhere else (or with the server unreachable) it falls back to an offline demo with simulated friends.

## Play

**https://tidehollow.hamiltonneumann.workers.dev** On iPhone, open it in Safari, tap Share → Add to Home Screen, and launch it from the icon for full-screen landscape play.

## Layout

- `client/`: the game. `client/index.html` holds the page and styles. The game code is strict TypeScript with three.js r128 from npm, in `client/src/`: `main.ts` boots the game and runs the frame loop, and the rest is split by area into `core/` (shared state, helpers, input), `save/` (device storage), `net/` (server protocol, online rooms, offline play), `render/` (renderer, lights, materials, effects), `world/` (terrain, ground, weather, buildings), `flora/` (grass, bushes and trees, from Christian Reed's Forest walk), `entities/` (characters, Thomas, critters), `camera/`, `audio/`, `town/` (roles and meetings), `area/` (areas built in the world maker: terrain, objects, people), `maker/` (the world maker itself), `ui/` (menus and panels) and `flow/` (title and island entry). `scripts/` holds the tools used to split `main.ts` and the load-order check run by the build, and `client/public/` the icons and manifest
- `package.json`, `vite.config.ts`, `tsconfig.json`: the build. `npm run dev` plays it locally, `npm test` runs the tests in `client/test/`, `npm run build` type-checks, tests and writes `dist/`; after a build, `npm run e2e` plays the game in a browser against the local Worker (`e2e/`, also run on every pull request)
- `server/`: Cloudflare Worker + Durable Object room server ([server/README.md](server/README.md))
- `apps-script/`: Google Sheets database script ([apps-script/README.md](apps-script/README.md))
- `.github/workflows/deploy.yml`: builds the game and deploys `server/` and `dist/` to Cloudflare on every push to main
- `.github/workflows/build.yml`: type-checks and builds every pull request

## Controls

| | Phone | PC |
|---|---|---|
| Walk | Left thumb (touch anywhere on the left half) | WASD or arrow keys |
| Act (shake tree, wave) | Single tap on the right half | Click or E |
| Jump | Double tap on the right half | Double click or Space |
| Menu | ☰ top right | ☰ or Esc |

## What's in it

- Account first: Google sign-in once `GOOGLE_CLIENT_ID` is set in `server/wrangler.jsonc`, otherwise a username-only account; then the island menu
- Title screen: start a new island or join one with a code (`ABCD-1234`). The island you visited last is at the top of the list
- Loading screen (`#load` in `client/index.html`, `client/src/ui/loading.ts`): the creator's palms and Sam's ship as a silhouette, shown while the game opens, an island loads or you sail
- A new world starts on the beach (`client/src/flow/intro.ts`): you wake up, build your character, and find Thomas. He hands over a backpack, a camera and a map, then the town hall. Once you've built that and anything else from its permits (`hasBuilt` in `town/roles.ts`), he hands over the dock: new islands have none (`civic.dock` is null, set by `/new` in the island's room when it's created), and the pirate ship waits out at sea until the mayor builds it. `e2e/start.e2e.ts` plays all of it. Islands from before this keep their dock
- Character creator on your first visit to an island (and from the menu any time): a human or a chicken, cat, dog, rabbit, horse, sheep, mouse, frog or bear, each with 6 ears (or hair), 10 eyes, 6 noses and mouths, 6 patterns and fixed 3-colour palettes; outfit pieces you own and outfit palettes. A dice rolls a random islander. Everyone is the same small height. Species and their options live in `client/src/entities/species.ts`, the heads in `heads.ts`
- Island generated from its code's seed: a lawn of single grass blades that sway in the wind, sand, dock, and oaks, beeches, pines, birches, bushes and palms placed at random. Fewer blades are drawn when the frame rate drops; `?plants=0` to `4` in the address holds one level for testing
- Top bar of player boxes (1x1 up to 1x4) with level, XP and the host crown
- Simulated friends (offline demo) to test joining, leaving and host-key handoff
- Losing the connection as the host: you stay in the world and play on alone while the game reconnects (`client/src/net/steady.ts`, the numbers are at the top). What you build meanwhile is sent when you're back. Everyone else waits outside and is let in again as soon as you return, or after 2 minutes without you (`HOLD_MS` in `server/src/index.js`). After 10 minutes you go to the menu, and what you built is sent on your next visit. Leaving, or putting the phone aside, hands the crown over as before
- Share-your-island screen with a friendly invite
- Saving is automatic: player progress when you leave, the island when the last player leaves and every 3 minutes

- Areas: places built in the world maker that players reach on the pirate ship, in their own copy per island. They have real hills and lakes, placed enemies, people, chests, doors and title spots
- Home islands have no enemies. Enemies live in areas
- Sailor Sam's duel (`client/src/world/duel.ts`): before your first trip he gives you a cutlass and teaches shield, energy, attacking, jump dodge and jump attack, one at a time. Each has to be done before the next. Then he's your friend on that island (each new island starts from the top, `client/src/core/sam.ts`) and takes you to the areas. Friends who sail along without a weapon get a cutlass as the ship leaves
- Sailing to an area: the crew sees the ship leave, then comes in on it and walks off onto a dock. The way home goes the same, in reverse. `client/src/area/landing.ts` finds that dock: the Dock nearest the player start that the ship can reach, or else a new one on the nearest shore with deep, open water. An area without a sea has no way in, so players appear at its start (the world maker says so). The cutscenes run on `client/src/world/film.ts`; `sailOff` and `sailIn` in `client/src/world/ship.ts` are the two there are
- The pirate ship: tied up across the end of the dock, it sails round the island when the dock moves (`client/src/world/ship.ts`, with its walkable deck in `moor.ts`). Talk to Sailor Sam aboard to call a trip to any published area. Everyone on the island gets a notice, and when the player who called it sets sail, only the players on the deck go. The room server keeps the trip (`sail` messages, `onSail` in `server/src/index.js`); what players see is in `client/src/world/voyage.ts`. "Sail home" in the settings (or Sam, aboard the ship) is the way back. Everything earned belongs to the player's home island
- The island's flag: any islander paints it at the easel in the town hall (`client/src/ui/flagpaint.ts`), 30 by 20 squares in 16 colours. The room server keeps one per island (`civic.flag`, checked by `client/src/core/flag.ts`, which both sides share). It flies from the ship, in the hall, and on flagpoles and small flags from New Constructions (`client/src/world/flag.ts`).
- The bank (`client/src/world/bank.ts`): the mayor gets it from New Constructions. It's kept with the homes, as `civic.npc.bank`. Its counter shows your lifetime achievements, which are yours alone and run over all your islands. What's counted, and the medals, is the list in `client/src/core/deeds.ts`; call `tally(name, n)` (`client/src/save/life.ts`) where it happens. They're saved in your profile on the device (`P.life`), outside the island kits
- Villagers: people in areas without a job can be befriended with what they ask for, then invited home (up to 7 per island). The rules, personalities and lines are in `client/src/core/villagers.ts`, which the room server shares; the friendship card, moving in and walking about are in `client/src/town/villagers.ts`. The island keeps them in `civic.folk` (`folk` messages). Hearts, the limit, how fast they drift away and the odds of a present are the numbers at the top of the rules file
- Villager jobs and homes: at a town hall meeting the mayor or co-mayor can give a villager a job (`job` op in `client/src/core/villagers.ts`). That puts their shop under New Constructions, with a choice of looks while placing it. A shop is kept as an island home under `civic.npc['s_' + villager id]`. The buildings, what each shop sells, the keeper behind the counter and the furnished rooms are in `client/src/town/village.ts`. Villagers and Thomas are at home about 30% of the time, worked out from the shared clock by `atHome`, so every player finds the same thing
- Ready-made worlds: five huge areas, one per pack (`client/src/maker/worlds/`, each a separate download), opened from the world maker's home screen as a draft that only the maker sees until it's published. Each is carved out of high rock: a town, then areas joined by narrow passes whose gates open with a key, coins or a level. `kit.ts` has the tools they're built with; `client/test/worlds.test.ts` checks they fit an area's limits and hand out every key they ask for.
- Ready-made builds: villages, castles, camps, markets, farms and gardens in six themes, laid out from a seed (`client/src/area/plans.ts`). Placing one levels the ground, clears trees and lays paths; its pieces share a mark (`g`) and move as one until they're ungrouped. The maker's own saved builds are kept in the atlas (`b:<id>`) and can be placed in any area.
- Pieces that click together: walls, gates, towers, fences, docks, blocks and steps join edge to edge at the same height as you place or drag them (`JOINTS` in `client/src/area/joins.ts`; add a piece's joints there). Anything picked shows a ring to turn it by, in 15 degree steps, with an arrow out of its front.
- Area sizes: Small (96 m, like an island), Medium, Large and Huge (384 m), with room for more things in each (`SIZES` in `client/src/area/doc.ts`). An area can grow with everything staying in place. The ground grid takes the size of the place you're in (`setGrid`), so read `GN` and `GO` when needed and never keep a copy
- Drawing less: ground and grass in squares, nothing behind a hill, and repeated objects in batches (`client/src/area/batch.ts`)
- See-through: whatever stands between the camera and you slowly dissolves into dots and comes back once you're clear, and in an area its neighbours thin out a little too (`client/src/camera/seethrough.ts`). Anything placed in an area is judged by its real shape (`sightgrid.ts`), so new pieces and buildings need nothing extra; list the ones that should always stay solid in `STAYS`.
- Characters: built from 40 to 60 pieces, then joined into one per moving part by `slimChar` (`client/src/entities/slim.ts`). Build one with `slimChar(buildChar(...))` and take it away with `dropChar`, which frees it. Menus that recolour single pieces use `buildChar` alone.
- Hills: `client/src/area/walk.ts` decides what you can walk up, what has to be climbed, when you slide, and how far you fell. Its numbers are in `CLIMB` and `FALL`. Climbing costs energy (`climbCost` in `combat.ts`), which only comes back on firm ground.
- Running and swimming: `client/src/core/pace.ts` has the numbers for how a run gains momentum, how the legs keep step with it (`stride`), and what swimming costs. Out of energy in the water, a player has a few seconds to get out before they drown (`swimCost` in `combat.ts`), which is the same as being knocked out, except that their lost XP waits on the shore.
- An area's edge: sea, open land, or mountains (`peaks`, drawn by `drawPeaks` in `area/build.ts`). `coast` in `area/doc.ts` turns the outer strip into a shore. `levelWater` there keeps lakes to one surface.
- On the wire: enemy positions are binary, only the ones that changed (`encodeFoes` in `client/src/net/protocol.ts`), and an area goes out gzipped just before its welcome. Shadows are redrawn every other frame (`main.ts`). Files under `/assets` and `/fonts` are kept by the browser for good (`client/public/_headers`), so give a font a new name if it changes.
- Fishing: poles, twelve kinds of fish, the basket and campfire cooking live in `client/src/entities/fishing.ts`, with all the numbers in `client/src/core/fish.ts`.
- Boats: `client/src/area/boats.ts`. Whoever steers decides where the boat is, and the room server only keeps who sits where (`boat` messages). Seats are listed in `area/boatkinds.ts` and again in `server/src/index.js` (`BOAT_SEATS`).
- Locks, keys and drops: the rules are in `client/src/core/locks.ts`, your key ring and what you've opened in `client/src/area/keyring.ts`, and the fog, padlocks and gate bars in `client/src/area/ways.ts`.
- Weapon wear: how many hits each weapon lasts is `LIFE` in `client/src/core/wear.ts`. The blacksmith's repair price is set per person in the world maker.
- People can be hurt (friendly fire): lock on by tapping one from a few steps away, or catch them with a jump attack or an arrow. They and anyone who saw run off; beaten ones are gone until you come back from another place. Per person: health, or "can't be hurt" (area/folk.ts).
- What people say (area/talk.ts): their own lines, generic talk that suits their clothes, kind and job, or nothing. Lines can be said once per player, and change after they've handed over their item.
- What people do (entities/tools.ts, area/working.ts): fish, cook, hammer at an anvil, chop, dig, sweep, read, drink or stand guard, and what's in their hand. They keep out of deep water unless told otherwise.
- Balance lives in `TUNE`, `BLADE` and `FOE_W` (entities/combat.ts) and the Easy to Boss buttons (`foePanel` in maker.ts). Enemies with 50 to 119 health strike quicker (`quick`), and any with 50 or more can only be staggered every so often (`firmFor`).
- Height: people and enemies can be set on roofs and stumps. Too high, or off the edge, and they fall and take damage (area/perch.ts). Players can jump up onto solid objects; walls, gates and towers stay barriers (joins.ts).
- World maker: an editor for areas (`client/src/maker/`, a separate download), open only to the player ids in `MAKER_IDS` in `server/wrangler.jsonc`; the server checks on every request. Add `?maker` to the address to see your own player id
- Shops (area/shops.ts): everyone with a trade can work inside a building made for it, with a forge, a kitchen, a full store, a healer's house or a mercenary hall behind the door. The buildings are in `area/shopprops.ts` (six looks, one per pack), the rooms in `area/shoproom.ts`, going in and out in `area/indoors.ts`, and the world maker's part in `maker/shops.ts`. A person's `in` names the building they work in; `openShops` gives shops to people who have none.
- Little treasures: 20 things to find (`core/finds.ts`), scattered with the world maker's Finds tool. Each player finds their own copy, in the same place as everyone else's (`area/finds.ts`), and keeps them in a pouch (`P.finds`, codes like `t:shell`). Every merchant buys them at the list price unless told not to, or given a price of their own.
- Painting the map: an area's map starts as blank paper and is painted in around you and the friends you're there with (`client/src/area/painted.ts`), and each player keeps theirs for next time. How far you see is `brush` in `client/src/core/painted.ts`; the paper and its brushed edge are in `client/src/ui/unpainted.ts`. Home islands are painted from the start.
- No-weapon zones: a zone of kind `peace`. Weapons are put away inside, enemies can't follow or enter, and nobody in one can be hurt (`inPeace` in `area/state.ts`).
- People with jobs: merchant (sells, and buys from players), cook, healer, blacksmith (sells and upgrades weapons) and mercenary (hired to fight beside you). What each job holds and how people and enemies move (auto, in a circle, along a path) is in `area/jobs.ts`, the shop window in `area/shop.ts`, hired help in `area/merc.ts`
- Light and water: windows that light up at night, rippling light in shallow water, glowing water (a switch for each area), sunsets, roof tiles and peeling paint (a switch for each building). See `render/night.ts` and the sunset dome in `world/sky.ts`
- Themed packs: objects, outfits and weapons that belong together, each its own category in the world maker (the samurai, castle, cowboy and pirate packs). Objects live in `area/props.ts` and `area/packprops.ts` and `area/pirateprops.ts`, clothes in `entities/packwear.ts`, backpack sizes in `core/packs.ts`

## Next steps

See [docs/backend-plan.md](docs/backend-plan.md) for the Google Sheets schema and the realtime room server needed for live 4-player islands.

Built with [three.js](https://threejs.org/) r128.
