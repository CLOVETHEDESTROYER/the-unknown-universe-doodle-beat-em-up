# The Unknown Universe — Anbernic RG28XX (Knulli / PortMaster) Port

Native **60 FPS LÖVE 11.5** edition built specifically for the **Anbernic RG28XX** (`640×480`, `aarch64`, 1 GB RAM) running **Knulli / Batocera + PortMaster**.

## What's Inside This Milestone 1 Build
- **All 6 Campaign Chapters** exported directly from the main game:
  1. *The Scratch* (Boss: Dark Dragon)
  2. *The Graveyard* (Boss: Kilina's Daughter)
  3. *The Furnace* (Boss: Ink Behemoth / Cinder Colossus)
  4. *The Witchwood* (Boss: Kilina)
  5. *Starbreak Run* (Side-scrolling orbital shooter · Boss: Void Pursuer)
  6. *The Dread Planet* (Final Boss: Void Regent)
- **All 11 Playable Heroes** with real hand-drawn sprite sheets, cards, stats, and signature specials.
- **Persistent Progress & 100% Level Item Sweep Achievements** (`S/A/B/C` ranks, `★ 100% Items` bonuses with `+150 Gold` + `+2 Workshop Gems`, Chapter Replay Map, saved locally inside `unknownuniverse/conf/`).
- **Compact 39.7 MB Asset Pack** (downscaled from 652 MB web build for fast loading & tiny RAM usage).

---

## How to Install on Your RG28XX (Knulli)

### Step 1 — Ensure PortMaster's `love_11.5` Runtime Is Installed
Because the RG28XX has no built-in Wi-Fi:
1. On your PC, download `love_11.5.squashfs` (aarch64) from PortMaster's official runtimes page (https://portmaster.games/runtimes.html).
2. Copy `love_11.5.squashfs` to your Knulli SD card at:
   `/userdata/system/.local/share/PortMaster/libs/love_11.5.squashfs`
   *(If you already have a LÖVE game like Balatro running via PortMaster on your RG28XX, you already have this runtime!)*

### Step 2 — Copy the Game Files to Your Knulli SD Card
Copy **both** items from `rg28xx-port/` into `/userdata/roms/ports/` on your SD card:
```text
/userdata/roms/ports/
├── UnknownUniverse.sh
└── unknownuniverse/
    ├── cover.png
    ├── screenshot.png
    ├── port.json
    ├── unknownuniverse.gptk
    ├── game.love
    └── gamedata/
        ├── main.lua
        ├── conf.lua
        ├── src/
        ├── data/
        └── assets/
```

### Step 3 — Refresh Game List & Play!
1. Boot your RG28XX into **Knulli**.
2. Press **Start → Game Settings → Update Gamelists**.
3. Open **Ports → UnknownUniverse** and play!

> **Troubleshooting:** If anything goes wrong on boot, plug your SD card back into your PC and inspect `/userdata/roms/ports/unknownuniverse/log.txt` — it captures the exact LÖVE / PortMaster launch output.

---

## RG28XX Controls
| Button | Action |
|---|---|
| **D-Pad** | Move / Aim / Crouch (`Down`) / Steer Ship (L5) |
| **B** (South) | **Jump / Double Jump** (`Down + B` in midair = **Slam**) |
| **Y** (West) | **3-Hit Melee Combo** (Punch / Flame Sword) |
| **A** (East) | **Shoot** (Ink Blaster / Rapid / Fan / Ship Lasers) |
| **X** (North) | **Signature Special Burst** |
| **L1 / L2** | **Invulnerable Ink Dash** |
| **R1 / R2** | **Swap Weapon** (Ink Blaster ↔ Flame Sword) |
| **Start** | **Pause** |
| **Select + Start** | **Exit to Knulli** |

---

## Bonus: Test Instantly on PC
You can also double-click `unknownuniverse/game.love` with **LÖVE 11.5** installed on Windows/Mac/Linux to preview the exact 640×480 RG28XX build on your PC before copying it to the SD card!
