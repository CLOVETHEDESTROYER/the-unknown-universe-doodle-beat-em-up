from pathlib import Path
from PIL import Image
import sys

source = Image.open(sys.argv[1]).convert("RGBA")
output = Path("public/characters/campaign-finishers-v1")
output.mkdir(parents=True, exist_ok=True)
# The middle Klause pose crosses the nominal row boundary, so use the clear gutter.
for hero, top, bottom, cell, foot, height in (
    ("kai", 0, 480, 384, 350, 222),
    ("klause", 480, 1024, 640, 600, 405),
):
    row = [source.crop((column * 512, top, (column + 1) * 512, bottom)) for column in range(3)]
    bounds = [frame.getchannel("A").point(lambda a: 255 if a >= 128 else 0).getbbox() for frame in row]
    scale = height / max(b[3] - b[1] for b in bounds)
    sheet = Image.new("RGBA", (cell * 3, cell))
    for index, (frame, box) in enumerate(zip(row, bounds)):
        assert box is not None
        frame = frame.crop(box)
        frame = frame.resize((round(frame.width * scale), round(frame.height * scale)), Image.Resampling.LANCZOS)
        # Anchor the torso over the planted foot. An extended kick may reach forward.
        anchor = round(frame.width * (0.46 if index == 0 else 0.32))
        sheet.alpha_composite(frame, (index * cell + cell // 2 - anchor, foot - frame.height))
    sheet.save(output / f"{hero}.webp", quality=91, method=6)
