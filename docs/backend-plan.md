# Backend plan: Google Sheets + realtime rooms

The full, editable version lives in the project's Claude Doc ("Tidehollow: Google Sheets database and multiplayer plan"). Summary:

- **Google Sheets** is the save database, reached only through a **Google Apps Script web app** that checks a server secret.
- A **realtime room server** (recommended: Cloudflare Durable Objects, one per island code; alternative: Colyseus) runs live play: caps rooms at 4, relays moves ~10×/s, tracks the host key (longest-present player), loads on first join and saves when the last player leaves plus periodic autosave.
- **Google sign-in** gives each player a stable `player_id`.
- The game must be hosted on a normal web host (GitHub Pages, Netlify, Cloudflare Pages) to make network calls.

## Sheet tabs

| Tab | Key columns |
|---|---|
| Accounts | player_id, google_sub, created_at, last_login_at, status |
| Players | player_id, username, level, xp, shells, fruit, home_island_code, updated_at |
| Customization | player_id, height, head, skin, hair, hair_color, brows, eyes, eye_color, nose, mouth, eyewear, eyewear_color, top, top_color, bottom_color, shoe_color, updated_at |
| Islands | island_code, name, owner_id, seed, created_at, last_saved_at, save_version, players_online |
| IslandSaves | island_code, save_version, saved_at, reason, items_json, world_json (append-only) |
| Visits | island_code, player_id, first_joined_at, last_seen_at, intro_done |
| Sessions | at, island_code, player_id, event (join/leave/host_key), detail |
| WorldStats | island_code, total_visits, unique_visitors, items_placed, shells_collected, fruit_picked, play_minutes, updated_at |

Island codes: 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, shown as `ABCD-1234`.

In `index.html`, the `DB` object is the stub to replace: each method maps to one of these tabs.
