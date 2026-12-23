"""
Build the Anbernic RG28XX (Knulli / PortMaster / LÖVE 11.5) optimized asset pack!
Converts & downscales existing hand-drawn sprites, cards, panoramas, enemies,
bosses, pickups, and copies real MP3 music + WAV SFX into:
  rg28xx-port/unknownuniverse/gamedata/assets/
so total RAM stays tiny and frame rate stays locked at 60 FPS on 640x480 H700!
"""
import os
import shutil
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "public")
PORT_ROOT = os.path.join(ROOT, "rg28xx-port")
GAME_ROOT = os.path.join(PORT_ROOT, "unknownuniverse")
GAMEDATA = os.path.join(GAME_ROOT, "gamedata")
ASSETS = os.path.join(GAMEDATA, "assets")


def ensure_dir(path: str):
    os.makedirs(path, exist_ok=True)


def save_png(im: Image.Image, dest: str):
    ensure_dir(os.path.dirname(dest))
    im.save(dest, "PNG", optimize=True)


def save_jpg(im: Image.Image, dest: str, quality: int = 84):
    ensure_dir(os.path.dirname(dest))
    im.convert("RGB").save(dest, "JPEG", quality=quality, optimize=True)


def trim_alpha(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    alpha = im.getchannel("A")
    mask = alpha.point(lambda a: 255 if a >= 16 else 0)
    bbox = mask.getbbox()
    return im.crop(bbox) if bbox else im


def fit_box(im: Image.Image, max_w: int, max_h: int, pad: int = 4) -> Image.Image:
    t = trim_alpha(im)
    tw, th = t.size
    scale = min((max_w - pad * 2) / max(1, tw), (max_h - pad * 2) / max(1, th))
    nw = max(1, int(round(tw * scale)))
    nh = max(1, int(round(th * scale)))
    resized = t.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (max_w, max_h), (0, 0, 0, 0))
    out.alpha_composite(resized, ((max_w - nw) // 2, max_h - pad - nh))
    return out


def pack_heroes():
    # All 11 playable heroes + Void Regent boss already have uniform 6x4 (288x288) atlases in public/fighters/!
    # Downscale cleanly to 6x4 (144x144 cells -> 864x576 RGBA PNG) for ultra-fast GPU blitting on RG28XX!
    ids = [
        "xgod", "zgod", "killer_kai", "nico", "barrett",
        "ezra", "elytron", "teleportation_c", "shadow_kid",
        "turkey_king", "killer_klause", "void_regent",
    ]
    for hid in ids:
        src = os.path.join(PUBLIC, "fighters", f"{hid}-sf.webp")
        im = Image.open(src).convert("RGBA")
        scaled = im.resize((864, 576), Image.Resampling.LANCZOS)
        save_png(scaled, os.path.join(ASSETS, "heroes", f"{hid}.png"))
    print(f"Packed {len(ids)} hero 6x4 PNG spritesheets (144x144 cells)")


def pack_cards():
    card_map = {
        "xgod": "cards/xgod-current-v2.webp",
        "zgod": "cards/z-god-card.png",
        "killer_kai": "cards/killer-kai-card-v2.webp",
        "nico": "cards/nico-card.png",
        "barrett": "cards/barrett-card.png",
        "ezra": "cards/ezra-card.png",
        "elytron": "cards/kaden-card.png",
        "teleportation_c": "cards/teleportation-c-card.png",
        "shadow_kid": "cards/shadow-kid-card-v1.png",
        "turkey_king": "characters/turkey-king-v3/card.webp",
        "killer_klause": "seasonal/christmas-v1/killer-klause/card.webp",
    }
    for hid, rel in card_map.items():
        p = os.path.join(PUBLIC, rel)
        if not os.path.exists(p):
            p = os.path.join(PUBLIC, "fighters", "portraits", f"{hid}.webp")
        im = Image.open(p).convert("RGBA")
        im.thumbnail((144, 210), Image.Resampling.LANCZOS)
        save_png(im, os.path.join(ASSETS, "cards", f"{hid}.png"))
    print(f"Packed {len(card_map)} hero card thumbnails")


def pack_backgrounds():
    bgs = {
        "title": "GameStartScreen.png",
        "level1": "platformer/school-rooftop-panorama.png",
        "level2": "platformer/graveyard-moonlit-panorama.png",
        "level3": "platformer/furnace-routes/wall.webp",
        "level4": "platformer/witchwood-panorama-generated.png",
        "level5": "flight/orbit-panorama-v3.png",
        "level6": "platformer/void-regent-pencil-panorama-generated.png",
    }
    for key, rel in bgs.items():
        src = os.path.join(PUBLIC, rel)
        im = Image.open(src).convert("RGB")
        if key == "title":
            # Fit cleanly inside 640x480
            im.thumbnail((640, 360), Image.Resampling.LANCZOS)
            save_jpg(im, os.path.join(ASSETS, "bg", "title.jpg"), quality=86)
            # Also create EmulationStation cover.png (480x360) and screenshot.png (640x480)
            cover = Image.open(src).convert("RGB").resize((640, 480), Image.Resampling.LANCZOS)
            save_png(cover, os.path.join(GAME_ROOT, "cover.png"))
            save_png(cover, os.path.join(GAME_ROOT, "screenshot.png"))
        else:
            # Scrollable panorama scaled cleanly to 480px tall (max width 1280px so GPU texture stays tiny!)
            target_h = 480
            scale = target_h / im.height
            target_w = min(1280, max(640, int(round(im.width * scale))))
            im = im.resize((target_w, target_h), Image.Resampling.LANCZOS)
            save_jpg(im, os.path.join(ASSETS, "bg", f"{key}.jpg"), quality=82)
    print(f"Packed {len(bgs)} RG28XX backgrounds + EmulationStation cover/screenshot")


def pack_bosses_and_enemies():
    # Boss 2-frame horizontal strips (256x144 each: frame 0 walk, frame 1 attack)
    boss_specs = [
        ("dark_dragon", "bosses/dark_dragon_walk_v2.png", 7, 0, "bosses/dark_dragon_attack_v2.png", 7, 3, False),
        ("killinas_daughter", "bosses/killinas_daughter_walk_v2.png", 8, 0, "bosses/killinas_daughter_attack_v2.png", 8, 3, False),
        ("ink_behemoth", "bosses/ink_behemoth_walk_v2.png", 6, 0, "bosses/ink_behemoth_attack_v2.png", 6, 2, False),
        ("kilina", "bosses/kilina-witch-v1/walk.png", 4, 0, "bosses/kilina-witch-v1/attack.png", 4, 2, False),
        ("void_regent", "bosses/void_regent_walk_v3.png", 4, 0, "bosses/void_regent_attack_v3.png", 4, 2, False),
    ]
    for bid, walk_rel, wc, wi, atk_rel, ac, ai, flip in boss_specs:
        strip = Image.new("RGBA", (320, 160), (0, 0, 0, 0))
        for slot_idx, (rel, cols, fi) in enumerate([(walk_rel, wc, wi), (atk_rel, ac, ai)]):
            full = os.path.join(PUBLIC, rel)
            im = Image.open(full).convert("RGBA")
            fw = im.width // max(1, cols)
            crop = im.crop((fi * fw, 0, (fi + 1) * fw, im.height))
            if flip:
                crop = ImageOps.mirror(crop)
            cell = fit_box(crop, 160, 160, pad=6)
            strip.alpha_composite(cell, (slot_idx * 160, 0))
        save_png(strip, os.path.join(ASSETS, "bosses", f"{bid}.png"))

    # Enemy single-sprite compact icons (96x96) from compact-v1 + level-v3
    enemy_sources = {
        "walker": ("enemies/compact-v1/grunt-0.webp", (0, 0, 254, 308)),
        "alien": ("enemies/compact-v1/alien-0.webp", (0, 0, 239, 230)),
        "dasher": ("enemies/compact-v1/dasher-0.webp", (0, 0, 244, 219)),
        "giant": ("enemies/compact-v1/giant-0.webp", (0, 0, 333, 289)),
        "bumper": ("enemies/compact-v1/bumper-0.webp", None),
        "tagger": ("enemies/compact-v1/tagger-0.webp", None),
        "spider": ("enemies/compact-v1/spider-0.webp", None),
        "lockwing": ("enemies/lockwing.webp", None),
    }
    for eid, (rel, box) in enemy_sources.items():
        full = os.path.join(PUBLIC, rel)
        if not os.path.exists(full):
            continue
        im = Image.open(full).convert("RGBA")
        if box:
            crop = im.crop(box)
        else:
            # Take top-left quadrant/tile cleanly
            cw = min(im.width, max(128, im.width // 3)) if im.width > 400 else im.width
            ch = min(im.height, max(128, im.height // 2)) if im.height > 400 else im.height
            crop = im.crop((0, 0, cw, ch))
        save_png(fit_box(crop, 96, 96, pad=4), os.path.join(ASSETS, "enemies", f"{eid}.png"))

    # Flight sprites (ship, void_pursuer, scout, interceptor, gunship, asteroid)
    flight_files = {
        "ship": ("flight/starbreak-ship-armed-v2.png", (110, 64)),
        "pursuer": ("flight/void-pursuer-v3.png", (160, 120)),
        "scout": ("flight/scout-v2.png", (64, 48)),
        "interceptor": ("flight/interceptor-v2.png", (76, 54)),
        "gunship": ("flight/gunship-v2.png", (96, 68)),
        "asteroid": ("flight/starbreak-asteroid-v1.png", (56, 56)),
    }
    for fid, (rel, (mw, mh)) in flight_files.items():
        full = os.path.join(PUBLIC, rel)
        if os.path.exists(full):
            im = Image.open(full).convert("RGBA")
            save_png(fit_box(im, mw, mh, pad=2), os.path.join(ASSETS, "flight", f"{fid}.png"))

    # Pickups & props
    pickups = {
        "gem": ("gold_pickup.png", 34),
        "heart": ("heart_sprite.png", 34),
        "shield": ("ink_shield_power.png", 38),
        "sword": ("xgod_sword_reward_fit.png", 44),
        "checkpoint": ("platformer/checkpoint-flag-generated.png", 64),
        "endgate": ("platformer/end-gate-generated.png", 112),
        "spring": ("platformer/rooftop-spring-pad-generated.png", 52),
    }
    for pid, (rel, sz) in pickups.items():
        full = os.path.join(PUBLIC, rel)
        if os.path.exists(full):
            im = Image.open(full).convert("RGBA")
            save_png(fit_box(im, sz, sz, pad=2), os.path.join(ASSETS, "pickups", f"{pid}.png"))
    print("Packed bosses, enemies, flight ships, and pickups!")


def pack_audio():
    music_files = [
        "unknown-universe-intro-new.mp3",
        "alley-blaster-party.mp3",
        "dark-dragon-dragons-breath.mp3",
        "cinder-colossus-heart-of-the-furnace.mp3",
        "witchwood-level.mp3",
        "starbreak-overdrive.mp3",
        "dread-planet-level.mp3",
        "kilina-boss.mp3",
        "killinas-daughter-the-brooding-collosus.mp3",
        "void-pursuer.mp3",
    ]
    ensure_dir(os.path.join(ASSETS, "audio", "music"))
    for mf in music_files:
        src = os.path.join(PUBLIC, "audio", "music", mf)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(ASSETS, "audio", "music", mf))

    sfx_files = {
        "jump.wav": "audio/sfx-v1/jump-1.wav",
        "blaster.wav": "audio/sfx-v1/blaster-1.wav",
        "hit.wav": "audio/sfx-v1/enemyHit-1.wav",
        "enemy_death.wav": "audio/sfx-v1/enemyDeath-1.wav",
        "boss_death.wav": "audio/sfx-v1/bossDeath-1.wav",
        "pickup.wav": "audio/sfx-v1/pickup-1.wav",
        "powerup.wav": "audio/sfx-v1/powerup-1.wav",
        "player_hit.wav": "audio/sfx-v1/playerHit-1.wav",
        "player_death.wav": "audio/sfx-v1/playerDeath-1.wav",
        "explosion.wav": "audio/sfx-v1/explosion-1.wav",
    }
    ensure_dir(os.path.join(ASSETS, "audio", "sfx"))
    for dst_name, rel in sfx_files.items():
        src = os.path.join(PUBLIC, rel)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(ASSETS, "audio", "sfx", dst_name))
    print(f"Copied {len(music_files)} MP3 music tracks + {len(sfx_files)} WAV SFX!")


if __name__ == "__main__":
    pack_heroes()
    pack_cards()
    pack_backgrounds()
    pack_bosses_and_enemies()
    pack_audio()
    total = 0
    for r, _, files in os.walk(ASSETS):
        for fn in files:
            total += os.path.getsize(os.path.join(r, fn))
    print(f"RG28XX asset pack complete! Total assets size: {total / (1024 * 1024):.1f} MB")
