from pathlib import Path
from PIL import Image

PUB = Path(r"C:\Users\analo\Documents\Playground\the-unknown-universe-doodle-beat-em-up\public\characters")
OUT = PUB / "campaign-finishers-v1"
OUT.mkdir(parents=True, exist_ok=True)


def extract_frames(path: Path, fw: int, fh: int, indices: list[int]) -> list[Image.Image]:
    im = Image.open(path).convert("RGBA")
    cols = im.size[0] // fw
    frames = []
    for idx in indices:
        c = idx % cols
        r = idx // cols
        frames.append(im.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh)))
    return frames


def pack_finisher(hero_id: str, frames: list[Image.Image], target_h: int = 222):
    assert len(frames) == 3
    cell = 384
    foot = 350
    sheet = Image.new("RGBA", (cell * 3, cell), (0, 0, 0, 0))
    # Compute uniform scale from the median visible height so proportions stay consistent across all 3 frames
    crops = []
    heights = []
    for f in frames:
        bb = f.getbbox()
        assert bb, f"Empty frame for {hero_id}"
        crop = f.crop(bb)
        crops.append(crop)
        heights.append(crop.size[1])
    ref_h = sorted(heights)[1]
    scale = target_h / ref_h
    for i, crop in enumerate(crops):
        cw, ch = crop.size
        nw = max(1, round(cw * scale))
        nh = max(1, round(ch * scale))
        if nw > cell - 16:
            s2 = (cell - 16) / nw
            nw = max(1, round(nw * s2))
            nh = max(1, round(nh * s2))
        if nh > foot - 8:
            s2 = (foot - 8) / nh
            nw = max(1, round(nw * s2))
            nh = max(1, round(nh * s2))
        resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
        ox = i * cell + (cell - nw) // 2
        oy = foot - nh
        sheet.paste(resized, (ox, oy), resized)
    dst = OUT / f"{hero_id}.webp"
    sheet.save(dst, "WEBP", quality=94, method=6)
    print(f"Packed finisher {dst.name}: {sheet.size}, ref_h={ref_h}, scale={scale:.3f}")


pack_finisher("barrett", extract_frames(PUB / "playable-v3/barrett-attack.png", 640, 512, [0, 2, 1]))
pack_finisher("nico", extract_frames(PUB / "equipment-v4/nico-hands-attack.png", 768, 512, [0, 2, 1]))
pack_finisher("ezra", extract_frames(PUB / "playable-v3/ezra-attack.png", 640, 512, [0, 2, 1]))
pack_finisher("teleportation_c", extract_frames(PUB / "teleportation_c/attack.png", 480, 360, [0, 1, 3]))
pack_finisher("zgod", extract_frames(PUB / "z-god-v1/hands-attack.png", 768, 512, [0, 2, 1]))
pack_finisher("shadow_kid", extract_frames(PUB / "shadow-kid-v1/throw.png", 512, 384, [1, 3, 5]))
pack_finisher("elytron", extract_frames(PUB / "elytron-v1/attack.png", 640, 512, [0, 1, 2]))
pack_finisher("turkey_king", extract_frames(PUB / "turkey-king-v3/combat.png", 640, 640, [0, 1, 3]))
