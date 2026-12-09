# Tidehollow room server

A Cloudflare Worker that serves the built game (`../dist`, made by `npm run build` at the repository root) and runs one live room per island (a Durable Object), saving to the Google Sheet through the Apps Script API.

- `GET /api/health`, `POST /api/login`, `POST /api/island`, `GET /api/island/<CODE>`
- `GET /ws/<CODE>` (WebSocket): live room, max 4 players, host key = longest-present player, autosave every 3 minutes while dirty and a save when the last player leaves.

Secrets (set in Cloudflare by the deploy workflow, never committed): `SHEETS_URL`, `SHEETS_SECRET`.

## Deploys

Every push to `main` that touches `server/`, `client/`, the build config or the workflow deploys through GitHub Actions (`.github/workflows/deploy.yml`). It needs these repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `SHEETS_URL`, `SHEETS_SECRET`.

## Run locally

```sh
cd server && npm ci
printf 'SHEETS_URL=...\nSHEETS_SECRET=...\n' > .dev.vars
npx wrangler dev
```
