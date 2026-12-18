# FaC — Merge Memory & Quick Reference

> Compact index to avoid re-scanning `Combat2` and `Farm2` in future turns.

## Source Paths
- **Base (Combat2)**: `h:\HK1_2026-2027\University\KTHP_3subjects\TestFarm3mb\2\Combat2\Web-game-pixel-K24`
- **Farm2**: `h:\HK1_2026-2027\University\KTHP_3subjects\TestFarm3mb\2\Farm2\Web-game-pixel-K24\Demo-WordFarm-main\Demo-WordFarm-main`
- **Merged (FaC)**: `h:\HK1_2026-2027\University\KTHP_3subjects\TestFarm3mb\2\FaC`

## Keep 100% from Combat2
- `1_FrontEnd_IN4529/src/components/BookCodexModal.jsx` (user requirement: book + images from Combat2)
- `1_FrontEnd_IN4529/src/components/BattleStageView.jsx`, `DevAdminPanel.jsx`, `PixelFxSprite.jsx`, `AuthPixelModal.jsx`
- `1_FrontEnd_IN4529/src/game/battleVfxCanvas.js`
- `1_FrontEnd_IN4529/src/styles/components.css`, `layout.css`
- `1_FrontEnd_IN4529/public/assets/` (all 408 Combat2 assets: 10 Heroes, 32 Monsters, 36 Combat FX)
- `3_BackEnd_IN4533/database/04_sync_full_game_data.sql`, `wordfarm_pgadmin_server.json`
- Backend solution layout: `2_OOP_CSharp_IN4211/WordFarm.API` & `WordFarm.Infrastructure`

## Ported from Farm2
- **Assets**: `TemplateObject/Icons/tool_shovel.png`, `TemplateObject/crops/watermelon/growth_basic/watermelon_16x16_7frames.png`
- **Frontend**:
  - `farmCanvasEngine.js`: Camera follow, click-to-world (`screenToFarmWorld`), fountain/pond water refill (`CENTER_FOUNTAIN`, `isNearWaterSource`, `isClickOnWaterSource`), detailed `isFarmBlocked`, 2x(4x2) fenced plots, `spawnPlotParticles` + Combat2's 8-dir walking animation & `HANG 25 MAN`.
  - `App.jsx`: Shovel (`shovel`/`clear`), water refill from fountain/pond, click-on-plot/water interaction + Combat2's DevAdminPanel/25 stages/transitions.
  - `gameCatalog.js`: Watermelon 7-frame sprite path + Combat2's 10 Roles / 25 Stages / 32 Monsters / 36 FX.
  - `ShopPixelModal.jsx`, `ChestStorageModal.jsx`, `LoadoutStageModal.jsx`, `wordFarmApi.js`: Combat2's 10 Roles/25 Stages/Pixel RPG UI + Farm2's `clear` action & inventory/role sync.
- **Backend C#**:
  - `DomainEntities.cs`: `UnlockedRolesJson`, `SetUnlockedRolesJson`, `FarmPlot.Clear()`, `UnlockNextStage` cap = 25.
  - `GameDtos.cs`: `UnlockedRoles` in `PlayerSnapshotDto`.
  - `AuthAndProfileUseCases.cs`: `UnlockRoleAsync` (10 roles), `ChangeRoleAsync` (check unlocked + auto-clean banned crops), `EquipLoadoutAsync` (transaction + dedup + ownership check).
  - `FarmAndShopUseCases.cs`: `ExecuteInTransactionAsync`, `case "clear"`, `SellProduceAsync` loadout sync.
  - `BattleAndCodexUseCases.cs`: produce stock check on enter, `StageLockedException` on complete, `rusty_bronze_key` ownership check.
  - `GameControllers.cs`: `POST /unlock-role`.
  - `Repositories.cs`: only cache vocab when `words.Count > 0`.
  - `Program.cs`: `ALTER TABLE hero_profiles ADD COLUMN IF NOT EXISTS unlocked_roles_json`, CORS, `testfull` seed.

## Merge Checklist
- [x] Step 1: Base `FaC` created + Farm2 assets copied
- [x] Step 2: `farmCanvasEngine.js` merged (Farm2 map/camera/fountain/collision + Combat2 8-dir walk & `HANG 25 MAN`)
- [x] Step 3: Frontend shared files merged (`App.jsx`, `wordFarmApi.js`, `gameCatalog.js`, Book/Combat 100% Combat2)
- [x] Step 4: Backend C# merged (`DomainEntities`, `GameDtos`, `UseCases`, `GameControllers`, `Repositories`, `Program.cs`)
- [x] Step 5: Frontend (`npm run build`) & Backend (`dotnet build`) verified; Vite dev server running at `http://127.0.0.1:5176/`
- [ ] Step 6: Browser QA (Farm + Combat) — waiting for Chrome Remote Debugging (`chrome://inspect/#remote-debugging`)
