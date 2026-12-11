# MeowDoro 🐱⏱️

A cozy, gamified Pomodoro study app. Study to earn MeowCoins and XP for your cat.

## Run it locally

```bash
npm install      # first time only
npm run dev      # start the dev server, then open the printed URL
npm test         # run the reward/timer/level tests
npm run build    # production build into dist/
```

## Project layout

```
public/sprites/        pixel art (every cosmetic layer = same 64x64 canvas as the cat)
src/core/              pure game rules (no React) + tests
  rewards.ts           Focus rewards: coins, 10-min bonus, session bonus
  progression.ts       XP curve & levels (cap 100)
  timer.ts             timestamp-based Pomodoro timer
src/features/          React hooks wiring rules to state
src/components/        UI pieces (CatAvatar, TimerPanel, PlayerStats)
src/lib/               helpers (temporary localStorage save)
.github/workflows/     auto-deploy to GitHub Pages
```

## Status

Milestone 1 in progress:

- [x] Pomodoro timer (timestamp-based, survives reloads)
- [x] MeowCoin + XP rewards
- [x] Level progression
- [x] Basic cat avatar (layer-ready)
- [x] Login / register (Supabase, username + password)
- [x] Server-validated rewards & cloud save

Milestone 2 in progress:

- [x] Shop tab: cat breeds (150 MeowCoins each, bought + equipped server-side)
- [x] New base cat (Basemeow) and sprite XP bar
- [x] Layered cosmetics (6 types) + Inventory tab
- [x] Gacha boxes (Alpha Box #1), server-rolled, CS:GO-style opening, Unusual effects
- [x] Clock skins (100 coins) and XP bar skins (120 coins), bought once, equipped in Inventory
- [x] Sound effects (public/sounds/)
- [x] Music player (shuffled lofi from src/assets/music/) + 4 atmosphere loops
- [ ] Fishing minigame

## Database

SQL files in `supabase/migrations/` are run in order in the Supabase
SQL Editor. Players can only READ their own data; coins/XP are changed
only by server functions (`start_focus_cycle`, `pause_focus_cycle`, `skip_break`,
`end_focus_cycle`, `claim_focus_cycle`, ...), which calculate rewards from the server clock. Shop prices
live in the `items` table (edit them in Supabase, no code change needed);
`buy_shop_item` / `equip_breed` check balance and ownership server-side.

## Credits

- Font **BoldPixels** by YukiPixels - [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (https://linktr.ee/yukipixels)
- Font **Quest Square** by SpicyGame Studios - [CC0](https://creativecommons.org/public-domain/cc0/) (https://spicygame.itch.io/fonts)
- Lofi music by Avanti, Aventure, Lukrembo, massobeats and Moavii (see song titles in the player) - source: https://freetouse.com/music
- Icons from **Icons Essential** by Crusenho - [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (https://crusenho.itch.io)
