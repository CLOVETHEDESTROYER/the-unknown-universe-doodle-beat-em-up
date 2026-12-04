Chest bonuses — built-in ImageGen originals and runtime assets

generation.json preserves the exact prompt, source path and icon order.
source.png is the unchanged transparent 5x4 generated icon sheet.
accessories-generation.json records four cape flutter and four star-badge
poses in accessories-source.png. python scripts/pack_chest_bonuses_v1.py
rebuilds twenty 256px transparent icons and the 1024x512 accessory atlas.
Native alpha and shared scale remain. Original art stays archived here.

All twenty icons now have usable rewards (105 rewards total):
- Coin Pouch 75 Gold; Gold Cache 200; Royal Gold Jackpot 1000.
- Gem Pouch 5 workshop gems; Crystal Cluster 20. Five gems buy 100 Gold.
- Loot Magnet, Gold Rush, Quick Reload: activate between campaign levels
  for one ground stage. Attract nearby gems, double gem-haul Gold on clear,
  or cut ordinary blaster/Kai cannon firing intervals by 25 percent.
- Ricochet, Piercing, Chain Lightning: one cartridge per ground stage.
  Ordinary blaster/Kai cannon shots bounce off two walls, pierce three
  enemies, or arc for one damage to two neighbors. Boss guards still apply.
- Permanent Star Cape, Elf Adventure Capes, Victory Starburst, Buddy Star
  Badge: equip/remove in inventory. Ground attachments preserve existing
  hero/elf/buddy art and colliders. Main cape hides for dedicated mobility
  poses; victory stars respect reduced motion.
- Collector ticket: choose uncollected artwork. Supply ticket: choose a
  stored supply; normal campaign-use restrictions still apply.
- Character Journal: choose one of five permanent established-lore pages.
- Treasure Room / Target Arena keys: optional workshop minigames. Spend
  a key on entry, save every choice, collect completion rewards once.
  These do not advance or gate story progress.

Workshop gems are distinct from campaign gems. Opening debit, payout and
receipt share an atomic wallet write. Stock, choices, styles, challenge
progress and stage boosts survive reload. Runtime: public/workshop/bonuses-v1.
