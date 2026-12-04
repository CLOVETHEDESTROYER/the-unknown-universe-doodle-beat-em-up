# The Unknown Universe

A hand-drawn side-scrolling action platformer built with React, Phaser and Vite. The campaign combines ground platforming, melee/ranged combat, companions, powerups and a spaceship stage.

## Campaign

| Level | Setting | Boss |
| --- | --- | --- |
| 1 | The Scratch | Dark Dragon |
| 2 | Graveyard | Kilina's Daughter |
| 3 | Furnace / Cinder Rampart | Cinder Colossus |
| 4 | Witchwood | Kilina |
| 5 | Starbreak Run — spaceship flight | Pursuer |
| 6 | Dread Planet | Void Regent |

After The Scratch ending, **Alley Rescue** follows X God on the road to the Graveyard. Enter the house and help Killer Kai in the spare gun room to unlock him. In an X God campaign, Kai gives him a blaster-arm power-up for that run. Like the other power-ups, it replaces the currently equipped weapon and lasts for three unblocked hits; collecting a different power-up replaces it. Regular blaster pickups stay available without overwriting the arm. New games start with the regular blaster, even if Kai was rescued in an earlier game.

The nine core heroes are X God, Z-God, Barrett, Nico, Ezra, Teleportation C, Killer Kai, Kaden (Electric Ninja), and the unnamed Shadow Kid (displayed as ???). X God and Z-God are available from the start; the others follow the roster unlock rules. Main heroes share a 160px standing-height reference; Z-God is much shorter at 105px. Shadow Kid throws black holes and uses Void Burst as his special. Collect companion orbs to release Dinio, Doghost and Teleportation C on their stages. Heroes can equip the blaster, flame sword, frost gauntlet, ember boots or storm halo; three unblocked hits remove the equipped powerup. Drawn X God has dedicated Ice Gauntlet movement, casting and hurt art. The flight stage has destructible ships/asteroids and separate weapon upgrades.

## Encounters along the route

The Scratch has a gate guarded by Lockwing and a cracking rooftop escape. The Graveyard has a guarded Doghost rescue, and Witchwood has a two-wave moving-ferry ambush. Lockwing rises and falls in front of its gate. Wait for it to come down, then shoot or punch it to open the path. Completed encounters are remembered by Save and Continue. See [encounter notes](docs/route-encounters-v1.md) for previews and checks.

## Run locally

`npm run typecheck` checks the application TypeScript (with `strictNullChecks` enabled). `npm run lint` runs ESLint, `npm run format:check` checks Prettier formatting, and `npm run build` runs typecheck before creating the pruned production bundle in `dist/`. Generated files and old project exports under `output/` are excluded from compilation.

Run the core Playwright regression suite with `npm run test:suite` (or `node scripts/run_regression_suite.mjs --list` to run individual checks).

Use Node.js 20 or 22, then:

```sh
npm install
npm run dev
```

Open `http://localhost:3000`. Create a static production build with `npm run build`; output is in `dist/`. `npm run preview` serves that build locally. The game is frontend-only and does not require an API key. Local `.env` files are ignored.

## Controls

- Left/right arrows: move; reverse direction to skid.
- Z or Up: jump. Down or S: crouch where supported (or airborne slam when not firing).
- Space or C: use the equipped weapon/power, or punch while unarmed. With the blaster or Kai arm cannon, hold and release for a piercing charged shot (X-God charges faster); ordinary shots continue while charging.
- Directional aiming (blaster): hold **W** (or **Up** while airborne) to shoot straight up or 45° up-forward while moving; hold **Down / S** while firing in midair to shoot downward.
- Close-quarters auto-slash (X-God): firing right next to an enemy automatically snaps into a fast, high-impact close-quarters slash without dropping your blaster.
- **G** or **E** (or touch **BOMB**): throw an arcing Ink Grenade to clear squads, shatter destructible barricades, and trigger explosive ink barrel chains.
- Teleportation C: X to blink; R or Down+X to return to a valid anchor.
- Flight: arrows to steer; Space/C to fire.
- P: pause. Options and Pause contain separate music/effects volume and mute controls.
- Touch controls support phones/tablets; use landscape orientation. Slide your thumb across the D-pad to move or steer (diagonals supported). Up also jumps on ground stages; Down crouches or triggers an airborne slam. Phone controls sit in side rails outside the playfield so the hero stays visible.

## Seasonal codes

On the main screen or Pick Your Player, enter the exact-case code `SantaKisComing` to test Killer Klause and Christmas mode. No code is required during November 26 through December 25, 2026 (America/Denver). The preview can be turned off separately; saved runs retain their theme. See [Christmas preview notes](docs/christmas-v1/preview.md). The Turkey King and Killer Klause are additional seasonal characters.

On **Pick Your Player**, enter `happyturkey` in **Secret code** and press **Apply code**, then choose a hero. Thanksgiving mode adds fall leaves and an autumn level-one skyline, and replaces Dark Dragon with a giant turkey that charges with its talons and blows players back with wing gusts. The **Turn off** button selects classic mode for the next new game. Continue preserves the saved campaign's theme. The original D-pad roster unlock still works. See [Thanksgiving notes](docs/thanksgiving-v1.md) for artwork and checks.

## Save and Continue

Normal campaigns autosave to this browser as progress changes. Use **P → Save & Quit** to return to the title, then **Continue Game** (or Enter) to resume your hero, difficulty, health, lives, score, equipment, companions and last activated checkpoint. Story chapters and the Alley Rescue interlude between levels resume too; the interlude restarts its current scene after an interruption. Enemies and hazards reset when loading; this is a checkpoint save rather than a frozen scene.

There is one campaign slot per browser/site. Choosing a new hero after confirming a new campaign replaces it. Completing the campaign clears it; death/game over keeps the last healthy save. Clearing browser data removes the save, and saves do not sync between devices. Query-string preview/test runs, the legacy brawler and custom uploaded sprites do not autosave. Storage errors are shown in the pause menu, and Save & Quit keeps you in-game if saving fails.

Save regression: `node scripts/test_campaign_save_v1.mjs` with a running dev server (`GAME_TEST_URL` defaults to `http://127.0.0.1:4383`).

## Development and assets

The title screen has **Kai’s Workshop** through the Gold wallet for supplies, cosmetics, specials and buddies, and a separate **Art Gallery** for read-only power-up and companion animation previews.

- `components/PlatformerGameEngine.tsx`: ground campaign.
- `components/FlightGameEngine.tsx` and `gameplay/flight*.ts`: flight simulation and presentation.
- `gameplay/`: shared equipment, movement and encounter rules.
- `audio/`: effects library and mixer; `public/audio/music/`: supplied level/boss music.
- `public/`: shipped graphics, sounds and sprites.
- `art/`: editable source artwork, Blender scenes, generation prompts and rebuild notes.
- `scripts/`: asset preparation and existing focused gameplay checks.
- `docs/`: milestone designs, controls, reproduction notes and known limits.

Existing automated gameplay checks can be invoked with `npm run test:game` and the focused scripts under `scripts/`; their browser setup is described in the milestone docs. These checks are not run automatically by the production build. `npm run typecheck` verifies the full application TypeScript cleanly.

Direct previews use `?autostart=1&level=1` through `level=6`. A hero preview can add `character=nico&unlockRoster=1`; boss previews on ground levels can add `finishLevel=1`. Explicit preview flags are separate from normal campaign progression. The older brawler remains available through its existing `legacyBrawler=1` switch.

Open **VS Fighter** on the title screen (or `?mode=fighter`) for the arena fighting game. Choose **1P vs CPU**, **2P Local VS**, or **CPU vs CPU**. CPU vs CPU lets you pick both fighters and watch an automatic match; **Moves** pauses, **Select** changes the matchup, and **Rematch** starts another match with the same fighters and mode. Z-God renders at 80% of the other arena fighters' size. Run `node scripts/test_fighter_cpu_mode.mjs` for the focused CPU-mode regression.

## Previous main backup

The pre-platformer remote `main` is preserved as `codex/backup-main-2026-10-16` at commit `74126add1b20bff6dce1211c0c582e28f4b680d5`. See [release notes](docs/main-release-2026-10-16.md) for the replacement procedure and scope.
