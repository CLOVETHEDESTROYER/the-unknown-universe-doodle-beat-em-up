Chest bonus artwork — built-in ImageGen
generation.json preserves the exact prompt, original source path and icon order.
source.png is the unchanged transparent 5x4 generated sheet.
python scripts/pack_chest_bonuses_v1.py rebuilds twenty 256px transparent WebPs.

Implemented rotation: Coin Pouch (75 Gold), Gold Cache (200 Gold), Royal Gold
Jackpot (1000 Gold), Gem Pouch (5 gems), Crystal Cluster (20 gems).
Workshop gems are permanent wallet currency, distinct from campaign gems.
Five workshop gems exchange for 100 Gold. Grants and opening receipt share
the existing atomic wallet save. Collecting/reloading never grants twice.

Remaining artwork is prepared for the following implementation passes:
loot magnet, stage Gold boost, reload booster; ricochet/piercing/lightning
mods; hero and elf cosmetics; victory animations; buddy accessories;
collector/supply choice tickets; optional treasure/arena keys; lore journal.
These assets are not loot rewards until their usable effects are implemented.
