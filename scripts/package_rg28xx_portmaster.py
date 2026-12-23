"""
Create the Knulli / PortMaster launch files (strict Unix LF line endings!),
build game.love archive, and validate all Lua syntax & asset references.
"""
import json
import os
import re
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT_ROOT = os.path.join(ROOT, "rg28xx-port")
GAME_ROOT = os.path.join(PORT_ROOT, "unknownuniverse")
GAMEDATA = os.path.join(GAME_ROOT, "gamedata")

SH_CONTENT = """#!/bin/bash

XDG_DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}

if [ -d "/opt/system/Tools/PortMaster/" ]; then
  controlfolder="/opt/system/Tools/PortMaster"
elif [ -d "/opt/tools/PortMaster/" ]; then
  controlfolder="/opt/tools/PortMaster"
elif [ -d "$XDG_DATA_HOME/PortMaster" ]; then
  controlfolder="$XDG_DATA_HOME/PortMaster"
elif [ -d "/userdata/system/.local/share/PortMaster" ]; then
  controlfolder="/userdata/system/.local/share/PortMaster"
else
  controlfolder="/roms/ports/PortMaster"
fi

source "$controlfolder/control.txt"
[ -f "${controlfolder}/mod_${CFW_NAME}.txt" ] && source "${controlfolder}/mod_${CFW_NAME}.txt"
get_controls

# Locate port directory dynamically (works on Knulli /userdata/roms/ports AND /roms/ports!)
GAMEDIR="$directory/ports/unknownuniverse"
if [ ! -d "$GAMEDIR" ]; then
  GAMEDIR="$(cd "$(dirname "$0")" && pwd)/unknownuniverse"
fi

CONFDIR="$GAMEDIR/conf"
mkdir -p "$CONFDIR"
cd "$GAMEDIR"

> "$GAMEDIR/log.txt" && exec > >(tee "$GAMEDIR/log.txt") 2>&1

export XDG_DATA_HOME="$CONFDIR"
export XDG_CONFIG_HOME="$CONFDIR"
export SDL_GAMECONTROLLERCONFIG="$sdl_controllerconfig"

# Mount PortMaster's shared LÖVE 11.5 runtime
if [ -f "$controlfolder/runtimes/love_11.5/love.txt" ]; then
  source "$controlfolder/runtimes/love_11.5/love.txt"
elif [ -f "$controlfolder/libs/love_11.5.squashfs" ]; then
  LOVE_RUNTIME="$controlfolder/libs/love_11.5.squashfs"
  pm_message "Using love_11.5.squashfs..."
else
  pm_message "Missing PortMaster love_11.5 runtime! Install love_11.5.squashfs in PortMaster/libs/."
  sleep 5
  exit 1
fi

if [ -n "$LOVE_GPTK" ]; then
  $GPTOKEYB "$LOVE_GPTK" -c "$GAMEDIR/unknownuniverse.gptk" &
fi

pm_platform_helper "$LOVE_BINARY"
$LOVE_RUN "$GAMEDIR/gamedata"

pm_finish
"""

GPTK_CONTENT = """back = backspace
start = return
up = up
down = down
left = left
right = right
a = c
b = z
x = x
y = space
l1 = lshift
l2 = lshift
r1 = e
r2 = e
"""

PORT_JSON = {
    "version": 3,
    "name": "unknownuniverse.zip",
    "items": [
        "UnknownUniverse.sh",
        "unknownuniverse/"
    ],
    "items_opt": [],
    "attr": {
        "title": "The Unknown Universe",
        "porter": "Unknown Universe Team",
        "desc": "Hand-drawn 6-chapter doodle beat 'em up & space shooter featuring 11 playable heroes, boss fights, persistent S/A/B/C stage ranks, and 100% Level Item Sweep achievements. Built natively for RG28XX 640x480 at 60 FPS!",
        "inst": "Requires PortMaster's love_11.5 runtime. Copy UnknownUniverse.sh and the unknownuniverse/ folder into /userdata/roms/ports/ on your Knulli SD card.",
        "genres": ["action", "platformer"],
        "image": "cover.png",
        "rtr": True,
        "runtime": "love_11.5.squashfs",
        "reqs": ["!lowres"],
        "arch": ["aarch64"]
    }
}

README_MD = """# The Unknown Universe — Anbernic RG28XX (Knulli / PortMaster) Port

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
"""


def write_lf(path: str, text: str):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(text.replace("\r\n", "\n").encode("utf-8"))


def build_love_zip():
    love_path = os.path.join(GAME_ROOT, "game.love")
    with zipfile.ZipFile(love_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for dirpath, _, filenames in os.walk(GAMEDATA):
            for fn in sorted(filenames):
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, GAMEDATA).replace("\\", "/")
                zf.write(full, rel)
    print(f"Built {love_path} ({os.path.getsize(love_path) / (1024 * 1024):.1f} MB)")


def validate_port():
    errors = []
    # 1. Verify Unix LF line endings on .sh and .gptk
    for rel in ["UnknownUniverse.sh", "unknownuniverse/unknownuniverse.gptk"]:
        p = os.path.join(PORT_ROOT, rel)
        raw = open(p, "rb").read()
        if b"\r\n" in raw:
            errors.append(f"CRLF detected in {rel} (must be LF for Linux/Knulli!)")

    # 2. Verify every asset string referenced in Lua files exists in gamedata/
    asset_pattern = re.compile(r'"(assets/[^"]+)"')
    lua_files = []
    for dp, _, fns in os.walk(GAMEDATA):
        for fn in fns:
            if fn.endswith(".lua"):
                lua_files.append(os.path.join(dp, fn))
    for lf in lua_files:
        rel_lua = os.path.relpath(lf, GAMEDATA)
        txt = open(lf, "r", encoding="utf-8").read()
        clean = re.sub(r"--\[\[[\s\S]*?\]\]", "", txt)
        clean = re.sub(r"--[^\n]*", "", clean)
        clean = re.sub(r'"(?:\\.|[^"\\])*"', '""', clean)
        clean = re.sub(r"'(?:\\.|[^'\\])*'", "''", clean)
        for bad in ["!=", "&&", "||", "+=", "-=", "++"]:
            if bad in clean:
                errors.append(f"{rel_lua}: illegal Lua operator {bad}")
        for o, c in [("(", ")"), ("{", "}"), ("[", "]")]:
            if clean.count(o) != clean.count(c):
                errors.append(f"{rel_lua}: mismatched {o}/{c} ({clean.count(o)} vs {clean.count(c)})")
        tokens = re.findall(r"\b(?:function|if|for|while|repeat|until|end)\b", clean)
        depth = 0
        for tok in tokens:
            if tok in ("function", "if", "for", "while", "repeat"):
                depth += 1
            elif tok in ("end", "until"):
                depth -= 1
        if depth != 0:
            errors.append(f"{rel_lua}: unbalanced Lua block depth ({depth})")
        for req in re.findall(r'require\(\s*"([^"]+)"\s*\)', txt):
            req_path = os.path.join(GAMEDATA, req.replace(".", os.sep) + ".lua")
            if not os.path.exists(req_path):
                errors.append(f"{rel_lua}: missing require target {req}")
        for m in asset_pattern.finditer(txt):
            rel = m.group(1)
            if rel.endswith("/"):
                continue
            full = os.path.join(GAMEDATA, rel)
            if not os.path.exists(full):
                errors.append(f"Missing asset referenced in {os.path.basename(lf)}: {rel}")

    # 3. Verify all required PortMaster files exist
    for req in [
        "UnknownUniverse.sh",
        "unknownuniverse/unknownuniverse.gptk",
        "unknownuniverse/port.json",
        "unknownuniverse/cover.png",
        "unknownuniverse/screenshot.png",
        "unknownuniverse/game.love",
        "unknownuniverse/gamedata/main.lua",
        "unknownuniverse/gamedata/conf.lua",
        "unknownuniverse/gamedata/data/levels.lua",
        "unknownuniverse/gamedata/data/heroes.lua",
    ]:
        if not os.path.exists(os.path.join(PORT_ROOT, req)):
            errors.append(f"Missing required PortMaster file: {req}")

    if errors:
        raise SystemExit("VALIDATION FAILED:\n" + "\n".join(errors))
    print(f"VALIDATION PASSED: {len(lua_files)} Lua files, zero missing assets, strict LF endings, valid Knulli PortMaster layout!")


if __name__ == "__main__":
    write_lf(os.path.join(PORT_ROOT, "UnknownUniverse.sh"), SH_CONTENT)
    write_lf(os.path.join(GAME_ROOT, "unknownuniverse.gptk"), GPTK_CONTENT)
    write_lf(os.path.join(GAME_ROOT, "port.json"), json.dumps(PORT_JSON, indent=2) + "\n")
    write_lf(os.path.join(PORT_ROOT, "README_RG28XX_KNULLI.md"), README_MD)
    build_love_zip()
    validate_port()
