# Ground movement and run cadence

Killer Klause runs at 360 world pixels per second. His acceleration is 2600,
braking 3200 and turn acceleration 3500 pixels per second squared. His enlarged
240px presentation uses 36px per authored run frame: an eight-frame cycle spans
288 world pixels. The same cadence applies to his older fallback sheet. The
packing scripts reproduce these values; no sprite or collider resizing is needed.

Other heroes retain their individual movement profiles in gameplay/platformerLevels.ts.
RunTravel measures actual grounded body movement before visual selection. It
excludes airborne movement, teleports/checkpoint placement, and idle travel on
moving platforms. Firing can request multiple visual updates in a frame; those
updates share a single ground-distance sample. HeroMotion deduplicates that sample.

Run scripts/test_run_travel.mjs for frame-rate, blocked-motion and duplicate-pass
checks. With a Vite server on port 4405 (or GAME_TEST_URL), run
scripts/test_natural_run.mjs for all eleven heroes and
scripts/test_natural_run_touch.mjs for Klause on iPad WebKit touch controls.
RUN_HEROES selects a comma-separated subset; RUN_REPORT selects the output JSON
name. The fixtures use capture=1&deterministic=1 and the existing seasonal unlock
codes to keep movement checks independent of the calendar.
