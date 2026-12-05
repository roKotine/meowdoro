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
  rewards.ts           MeowCoin rate steps & XP per minute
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
- [ ] Login / register (Supabase)
- [ ] Server-validated rewards & cloud save
