# Tidehollow

A cosy, landscape-only island game prototype. You wake up on the beach, build your character, explore and decorate your island, and share it with up to 3 friends by island code.

**Status:** multiplayer prototype. Served from Cloudflare, islands live in rooms of up to 4 players and save to a Google Sheet. Opened anywhere else (or with the server unreachable) it falls back to an offline demo with simulated friends.

## Play

**https://tidehollow.<your-subdomain>.workers.dev** once deployed. On iPhone, open it in Safari, tap Share → Add to Home Screen, and launch it from the icon for full-screen landscape play.

## Layout

- `public/`: the game (one HTML file, three.js r128 from a CDN)
- `server/`: Cloudflare Worker + Durable Object room server ([server/README.md](server/README.md))
- `apps-script/`: Google Sheets database script ([apps-script/README.md](apps-script/README.md))
- `.github/workflows/deploy.yml`: deploys `server/` and `public/` to Cloudflare on every push to main

## Controls

| | Phone (landscape) | PC |
|---|---|---|
| Walk | Left thumb | WASD or arrow keys |
| Aim / face | Right thumb | Mouse |
| Act (shake tree, place item) | Quick tap on the right side | Click, E or Space |
| Decorate mode | Hammer button | Hammer button or B |
| Rotate item | | R |
| Menu | ☰ in your player box | ☰ or Esc |

## What's in it

- Title screen: start a new island or join one with a code (`ABCD-1234`)
- Wake-up-on-the-beach intro on your first visit to an island
- Character builder: height, head shape, hair, eyebrows, eyes, nose, mouth, eyewear, outfit and colours, plus a username
- Island generated from its code's seed: homes, town hall, dock and boat, fountain, trees, palms, flowers
- Shells and tree fruit to collect for XP and levels
- Decorate mode: place and remove flowers, trees, benches, lamps, fences, picnic rugs and bushes
- Top bar of player boxes (1x1 up to 1x4) with level, XP and the host crown
- Simulated friends to test joining, leaving and host-key handoff
- Share-your-island screen with a friendly invite

## Next steps

See [docs/backend-plan.md](docs/backend-plan.md) for the Google Sheets schema and the realtime room server needed for live 4-player islands.

Built with [three.js](https://threejs.org/) r128.
