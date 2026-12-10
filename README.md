# MayChuGameTG — Game Server Configuration Studio

Ứng dụng web cấu hình server game (ARK: Survival Ascended, ARK: Survival Evolved, Palworld, 7 Days to Die) chạy 100% client-side trên **GitHub Pages**, tích hợp sẵn kho dữ liệu Vanilla + **194 Mod packs** và công cụ tự thêm Mod mới.

> Phát triển bởi **TG Server** — Dựa theo cấu trúc của Beacon.

## Supported Games
- **ARK: Survival Ascended (ASA)** — 360 config options, 509 creatures, 2,094 engrams, 313 loot drops, 331 spawn points, 9 maps
- **ARK: Survival Evolved (ASE)** — 329 config options, 600 creatures, 2,038 engrams, 516 loot drops, 425 spawn points, 12 maps
- **Palworld** — 63 `PalWorldSettings.ini` options with visual toggles, numbers, and text editors
- **7 Days to Die** — `serverconfig.xml` generator & importer

## Included Beacon Editors
- Project Settings & Multi-Project Switcher (auto-saved in browser `localStorage`)
- General Settings (searchable, grouped, modified-only filter)
- Loot Drops Editor + Interactive Loot Roll Simulator (`ConfigOverrideSupplyCrateItems`)
- Creature Spawns & Spawn Weights Editor (`ConfigAddNPCSpawnEntriesContainer`, `DinoSpawnWeightMultipliers`)
- Engram Control + GFI Command Copy (`OverrideNamedEngramEntries`, `EngramEntryAutoUnlocks`)
- Crafting Costs Editor (auto-loads official recipes)
- Harvest Rates, Stack Sizes & Spoil Timers
- Breeding Multipliers + Live Creature Maturation & Imprint Calculator
- Day & Night Cycle Visual Duration Calculator
- Difficulty & Max Wild Level Calculator
- Experience & Player Level Curve Wizard
- Stat Multipliers Matrix (12 stats × 5 categories) & Stat Limits (`ItemStatClamps`)
- Dino Adjustments (Wild/Tamed Damage & Resistance, Prevent Taming)
- Accounts (Admins / Whitelist / Banned) & Custom Config
- Export / Import (`Game.ini`, `GameUserSettings.ini`, `PalWorldSettings.ini`, `serverconfig.xml`, `.beacon.json`)

## Deploy to GitHub Pages
1. Push the `beacon-web` directory to a GitHub repository.
2. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. The included workflow `.github/workflows/deploy.yml` automatically builds and deploys the site on every push to `main`.

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
