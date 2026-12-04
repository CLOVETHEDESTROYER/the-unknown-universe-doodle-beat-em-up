"""Generates all 23 Street Fighter announcer and character vocal clips using neural TTS."""
import asyncio
import os
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "audio", "fighter-voices")

VOICE_LINES = [
    # === ARCADE ANNOUNCER (Deep booming tournament ring announcer!) ===
    ("round_1", "en-US-ChristopherNeural", "-10Hz", "-4%", "+15%", "Round One!"),
    ("round_2", "en-US-ChristopherNeural", "-10Hz", "-4%", "+15%", "Round Two!"),
    ("final_round", "en-US-ChristopherNeural", "-12Hz", "-6%", "+20%", "Final Round!"),
    ("ready", "en-US-ChristopherNeural", "-8Hz", "+4%", "+15%", "Get Ready!"),
    ("fight", "en-US-ChristopherNeural", "-6Hz", "+12%", "+25%", "FIGHT!"),
    ("ko", "en-US-ChristopherNeural", "-14Hz", "-12%", "+25%", "K! O!"),
    ("double_ko", "en-US-ChristopherNeural", "-12Hz", "-6%", "+20%", "Double K! O!"),
    ("perfect", "en-US-ChristopherNeural", "-8Hz", "-6%", "+22%", "PERFECT!"),
    ("time_over", "en-US-ChristopherNeural", "-10Hz", "-4%", "+15%", "Time Over!"),
    ("first_attack", "en-US-ChristopherNeural", "-4Hz", "+14%", "+18%", "First Attack!"),
    ("counter", "en-US-ChristopherNeural", "-2Hz", "+18%", "+18%", "Counter!"),
    ("xgod_wins", "en-US-ChristopherNeural", "-10Hz", "-2%", "+20%", "X-God wins!"),
    ("killer_kai_wins", "en-US-ChristopherNeural", "-10Hz", "-2%", "+20%", "Killer Kai wins!"),
    ("nico_wins", "en-US-ChristopherNeural", "-10Hz", "-2%", "+20%", "Nico wins!"),
    ("barrett_wins", "en-US-ChristopherNeural", "-10Hz", "-2%", "+20%", "Barrett wins!"),
    ("zgod_wins", "en-US-ChristopherNeural", "-10Hz", "-2%", "+20%", "Z-God wins!"),

    # === X-GOD (Ken-style fiery energetic teen brawler!) ===
    ("xgod_fireball", "en-US-AndrewNeural", "+12Hz", "+14%", "+18%", "Ink Blast!"),
    ("xgod_uppercut", "en-US-AndrewNeural", "+16Hz", "+12%", "+22%", "Flame Uppercut!"),
    ("xgod_spinkick", "en-US-AndrewNeural", "+14Hz", "+18%", "+20%", "Blaze Spin Kick!"),
    ("xgod_super", "en-US-AndrewNeural", "+18Hz", "+8%", "+25%", "X-Breaker!"),
    ("xgod_ko", "en-US-AndrewNeural", "+10Hz", "+5%", "+15%", "Gah!"),

    # === KILLER KAI (Ryu-style disciplined heroic cyber warrior!) ===
    ("kai_fireball", "en-US-GuyNeural", "-6Hz", "+8%", "+20%", "Plasma Hadouken!"),
    ("kai_uppercut", "en-US-GuyNeural", "-4Hz", "+10%", "+24%", "Thunder Shoryuken!"),
    ("kai_spinkick", "en-US-GuyNeural", "-4Hz", "+14%", "+20%", "Jet Hurricane!"),
    ("kai_super", "en-US-GuyNeural", "-10Hz", "+4%", "+25%", "Thunderfall!"),
    ("kai_ko", "en-US-GuyNeural", "-8Hz", "+0%", "+15%", "Ugh!"),

    # === NICO (Guile-style sharp tactical commando!) ===
    ("nico_fireball", "en-US-EricNeural", "-2Hz", "+12%", "+20%", "Sonic Boom!"),
    ("nico_uppercut", "en-US-EricNeural", "+4Hz", "+14%", "+24%", "Flash Kick!"),
    ("nico_spinkick", "en-US-EricNeural", "+2Hz", "+16%", "+22%", "Rocket Knee!"),
    ("nico_super", "en-US-EricNeural", "-4Hz", "+6%", "+25%", "Sonic Hurricane!"),
    ("nico_ko", "en-US-EricNeural", "-6Hz", "+0%", "+16%", "Argh!"),

    # === BARRETT "THE BEAR" (Blanka-style fierce beast-mode boy brawler!) ===
    ("barrett_fireball", "en-US-RogerNeural", "-6Hz", "+14%", "+24%", "Electric Thunder!"),
    ("barrett_uppercut", "en-US-RogerNeural", "-2Hz", "+16%", "+25%", "Vertical Roll!"),
    ("barrett_spinkick", "en-US-RogerNeural", "-4Hz", "+18%", "+25%", "Rolling Attack!"),
    ("barrett_super", "en-US-RogerNeural", "-8Hz", "+8%", "+25%", "Lightning Cannonball!"),
    ("barrett_ko", "en-US-RogerNeural", "-10Hz", "+5%", "+20%", "Raaah!"),

    # === Z-GOD (X-God's little sister — Chun-Li-style lightning striker!) ===
    ("zgod_fireball", "en-US-AnaNeural", "+6Hz", "+14%", "+20%", "Star Kikoken!"),
    ("zgod_uppercut", "en-US-AnaNeural", "+10Hz", "+16%", "+22%", "Rising Star Kick!"),
    ("zgod_spinkick", "en-US-AnaNeural", "+8Hz", "+16%", "+22%", "Spinning Bird Kick!"),
    ("zgod_super", "en-US-AnaNeural", "+12Hz", "+10%", "+25%", "Star Lightning Barrage!"),
    ("zgod_ko", "en-US-AnaNeural", "+8Hz", "+6%", "+18%", "Whoa!"),
]


async def synth_one(clip_id, voice, pitch, rate, volume, text):
    out_path = os.path.join(OUT_DIR, f"{clip_id}.mp3")
    if os.path.exists(out_path) and os.path.getsize(out_path) > 2000:
        print(f"[skip] {clip_id}.mp3")
        return
    for attempt in range(1, 4):
        try:
            comm = edge_tts.Communicate(text=text, voice=voice, pitch=pitch, rate=rate, volume=volume)
            await comm.save(out_path)
            print(f"[ok] {clip_id}.mp3 ({os.path.getsize(out_path)} bytes) -> {text}")
            return
        except Exception as err:
            print(f"[retry {attempt}] {clip_id}: {err}")
            await asyncio.sleep(1.2 * attempt)
    raise RuntimeError(f"Failed to synthesize {clip_id}")


async def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for item in VOICE_LINES:
        await synth_one(*item)
        await asyncio.sleep(0.25)
    print(f"\nGenerated all {len(VOICE_LINES)} neural arcade voice clips in {OUT_DIR}")


if __name__ == "__main__":
    asyncio.run(main())
