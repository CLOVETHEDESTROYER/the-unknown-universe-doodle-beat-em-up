FIVE-HERO MOTION AND FLOW POLISH — 2026-12-02

Review
  Open review.html for action loops, facing previews, numbered contact sheets
  and five before/after comparisons. Full-resolution generated sheets are in
  source/. References extracted from the shipped designs are in references/.
  Each *-prompt.json records generation provenance and any alpha repair.

Contents: 26 families, 295 selected runtime drawings
  Killer Kai: cannon and sword, 8 run + 4 jump + start/stop/landing per family.
  Killer Klause: launcher run/jump/transitions and a tucked flip entry. The
    coherent existing eight-frame flip remains between entry and recovery.
  X-God: hands/blaster/sword/Frost/Kai-arm transitions; full up/up-diagonal
    run/jump/idle/transitions; down/down-diagonal airborne drawings.
    Ember and Storm retain their existing unarmed body style.
  Z-God and Ezra: breathing idle + start/stop/landing for all six loadouts.
    Their working run, jump and combat families remain in use.
  Medic and engineer elves: eight-frame runs. Their existing eight authored
    airborne poses now cover staggered takeoff, apex, fall and landing.

Packing and reproduction (run from the repository root)
  python scripts/prepare_motion_references.py
  python scripts/pack_hero_motion_polish.py
  python scripts/audit_hero_motion_polish.py
  python scripts/preview_hero_motion_polish.py
  The packer supports --only <source-id> for incremental work. It performs
  cropping, component isolation, shared scaling and registration only.
  ImageGen created/repaired the drawings; Python does not repaint them.
  The two elf provenance records retain the exact initial prompts, including
  a template prefix error; their accepted eight-frame layouts and corrected
  reproduction prompts are recorded separately. Rejected Z-God drafts were
  excluded. Alpha-repair prompts are retained for the two repaired sheets.

Runtime contract
  public/characters/motion-polish-v1: trimmed WebP multiatlases, pages <=1024px.
  Logical cells 640x640, foot baseline 600. One scale per family; no per-pose
  stretching. Native alpha is retained; quality-85 color compression keeps
  the complete runtime pack about 10.3 MB. Original PNG sources remain intact.
  gameplay/heroMotion.generated.json records actions, calibration, stride
  spacing and muzzle/hand/eye sockets. The build checks every shipped page.
  Initially load the selected family. Newly equipped/aimed families load once
  on demand, with the existing art available during loading. No new UI blocks
  the player while an optional motion family downloads.

  HeroMotion selects presentation from actual horizontal travel, velocity
  and grounded transitions. Start, brake and landing poses are interruptible.
  Committed combat, hurt, death, special, crouch and mobility retain priority.
  Breathing idles hold a still pose under reduced motion. Arcade scale caches
  refresh before collider dimensions are set, keeping world colliders fixed.
  Muzzle/hand/eye registration follows scale and facing. Wardrobe overlays and
  Santa's rainbow mask restore trimmed frames at their original logical offset.

  Elves ease and fit the camera as a pair, with delayed jump phases. Original
  logical assist anchors still determine projectiles, targeting and healing.
  A short cosmetic projectile offset connects the visible engineer to that
  original path. Reset/death/scene cleanup clears follower/effect history.

Flow and controls
  A single contextual prompt describes the actual hero, loadout and device.
  Encounter objectives take priority. Equipment changes refresh instructions;
  charging is taught only for supported weapons. Jump/double-jump/slam,
  grenades, special and bridge/winch instructions follow the existing controls.
  Pause help uses the same capability model. Persistent HUD text keeps ammo,
  equipment and readiness; the large chapter title fades after arrival.

Preserved
  Movement parameters, jumps, damage, cooldowns, attack windows, hitboxes,
  projectile speed/aim limits, levels, encounters, story order, save formats,
  unlock codes, seasonal availability and all original action art.
  The earlier production prologue fix remains on main: shared prologue-v1
  WebPs survive pruning and all published story images are checked at build.

Verification entry points
  node scripts/test_motion_flow_models.mjs
  node scripts/test_motion_flow_v1.mjs
  node scripts/test_control_hint_ui.mjs
  node scripts/test_klause_launcher_run.mjs
  node scripts/test_christmas_preview_v1.mjs
  node scripts/run_regression_suite.mjs --skip-build
  Existing campaign story, chapters and finale scripts exercise real exits,
  boss defeats and flight landing. Browser scripts accept GAME_TEST_URL.
  Motion/story scripts accept GAME_TEST_BROWSER=webkit for iPad emulation.
  The loadout fixture is available only with capture=1, and is removed on
  scene teardown. Normal play and saves do not use that fixture.
  Evidence stays ignored under output/. A physical iPad still needs a manual
  feel/performance check; WebKit emulation is not physical-device verification.
