# Tidehollow Sheets database

`Code.gs` builds the spreadsheet and is its API.

## Set up (about 5 minutes)

1. Go to [sheets.new](https://sheets.new) and name the sheet **Tidehollow DB**.
2. Open **Extensions → Apps Script**. Delete what's in `Code.gs`, paste in this folder's `Code.gs`, and save.
3. In the function menu at the top choose **setup**, press **Run**, and approve the permissions prompt (Google warns because the script is yours and unverified: choose Advanced → Go to project).
4. Back in the sheet you'll see 8 tabs: Accounts, Players, Customization, Islands, IslandSaves, Visits, Sessions, WorldStats.
5. When the room server is ready: **Deploy → New deployment → Web app**, Execute as **Me**, Who has access **Anyone**. Copy the web app URL. The `SERVER_SECRET` is in **Project Settings → Script Properties** (and in the Run log). Both go to the room server only, never into the game page.

## API

POST JSON `{ "secret": "...", "action": "...", "data": { ... } }` to the web app URL.

| action | data | returns |
|---|---|---|
| login | google_sub | player_id, created |
| getPlayer | player_id | player, look |
| savePlayer | player_id, username, level, xp, shells, fruit | true |
| saveLook | player_id, height, head, skin, hair, … | true |
| createIsland | name, owner_id | island_code, seed |
| getIsland | island_code | island, latest save (items, world) |
| saveIsland | island_code, reason, items, world, players_online | save_version |
| setOnline | island_code, players_online | true |
| visit | island_code, player_id | intro_needed |
| introDone | island_code, player_id | true |
| logSession | island_code, player_id, event, detail | true |
| addStats | island_code, items_placed, shells_collected, … | true |
