# Tidehollow room server

A Cloudflare Worker that serves the built game (`../dist`, made by `npm run build` at the repository root) and runs one live room per island (a Durable Object), saving to the Google Sheet through the Apps Script API.

- `GET /api/health`, `POST /api/login`, `POST /api/island`, `GET /api/island/<CODE>`
- `GET /ws/<CODE>` (WebSocket): live room, max 4 players, host key = longest-present player (sailing to an area and back keeps it), autosave every 3 minutes while dirty and a save when the last player leaves.
- `GET /api/areas` lists the published areas; `GET /ws/<CODE>?area=<id>` is that island's own room in one.
- When the host's connection drops (as opposed to the host leaving) the room closes to everyone else and is held for them for `HOLD_MS`; others get `{t:'error', error:'host_away', name, secs}`. The game sends `ping` every 4 s so a silent socket is noticed, comes back with `resume: 1` in its `hello`, replays what it did, and ends with `sync` for the current state.
- `POST /api/maker/<me|list|get|save|publish|unpublish|delete|versions|restore>` is the world maker, for the player ids in the `MAKER_IDS` setting (`wrangler.jsonc`) only. Areas live in the `Atlas` Durable Object: drafts, what's published, and the last 10 published versions of each.

Secrets (set in Cloudflare by the deploy workflow, never committed): `SHEETS_URL`, `SHEETS_SECRET`.

## Deploys

Every push to `main` that touches `server/`, `client/`, the build config or the workflow deploys through GitHub Actions (`.github/workflows/deploy.yml`). It needs these repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `SHEETS_URL`, `SHEETS_SECRET`.

## Run locally

```sh
cd server && npm ci
printf 'SHEETS_URL=...\nSHEETS_SECRET=...\n' > .dev.vars
npx wrangler dev
```
