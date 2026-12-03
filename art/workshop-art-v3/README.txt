MYTHIC LEGENDS / WINTER WONDERS — CHARACTER ART EXPANSION

Created with the built-in ImageGen tool using the shipped roster designs as
identity references. The 16 original PNGs are saved in cards/. generation.json
contains the complete prompt set; each *-generation.json preserves the exact
prompt, identity reference, original generation path and local source copy.
No API key or external image-generation CLI was used.

COLLECTION
Dragonlight Vanguard | xgod | Mythic Legends | Legendary
Clockwork Guardian | killer_kai | Mythic Legends | Epic
Honeywood Sentinel | barrett | Mythic Legends | Rare
Skyship Lookout | nico | Mythic Legends | Epic
Cinder Crown | ezra | Mythic Legends | Legendary
Folded Realms | teleportation_c | Mythic Legends | Epic
Star Meadow | zgod | Mythic Legends | Rare
Thunder Temple | elytron | Mythic Legends | Epic
A Universe in His Hands | shadow_kid | Mythic Legends | Epic
The Harvest Court | turkey_king | Mythic Legends | Epic
The Gift Titan | killer_klause | Mythic Legends | Legendary
Powder Day, X God | xgod | Winter Wonders | Rare
Starlight on Ice | zgod | Winter Wonders | Rare
The Ice Forge | killer_kai | Winter Wonders | Epic
Aurora Watch | killer_klause | Winter Wonders | Legendary
A Thousand Warm Lights | ezra | Winter Wonders | Epic

Mythic Legends covers all eleven playable heroes. Winter Wonders adds five
seasonal illustrations. These are permanent gallery rewards: they do not
change playable outfits, powers, character access, combat or event dates.
The catalog now has 49 cards and 85 total crate rewards. The existing 125/400
Gold crate prices, rarity-tier weights and duplicate protection are retained.

DELIVERY
Run python scripts/pack_workshop_art_v3.py from the repository root.
Pillow is required. The packer keeps the full generated composition, with no
crop or repainting, and writes 1024x1536 quality-88 WebPs to
public/workshop/crates-v2/cards/. It also creates quality-78 512x768 posters
for all 49 cards; older full-size illustrations remain untouched.
To regenerate every collection from scratch, run the existing
pack_workshop_crates_v2.py first, then pack_workshop_art_v3.py.
delivery.json records dimensions, source checksums and delivery byte counts.
The new full illustrations total about 9.94MB; all 49 posters total 5.60MB.

REVIEW
card-preview.jpg shows all sixteen pieces. Open review.html to browse the
new collection without altering wallet ownership. The shipped gallery uses
small posters in the grid and loads complete art when opening a collected
card. Locked cards retain their artwork concealment and show the correct
series name. Production builds validate every full illustration and poster.

VERIFICATION
scripts/test_workshop_crates_v2.mjs exercises all 85 reachable rewards,
normal/legendary odds, real new-card purchase and reload, duplicate protection,
old wallets, all 49 full illustrations/posters, existing supplies and mobile UI.
scripts/test_character_art_v3.mjs checks production Chromium and WebKit
desktop/iPad/iPhone artwork loading, filters, focus, rotation and persistence.
Browser screenshots and test state are ignored under output/.
