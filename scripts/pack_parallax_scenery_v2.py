"""Pack generated 2x2 transparent scenery sheets into level-local game atlases."""

import json
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'art' / 'parallax-scenery-v2'
PUBLIC = ROOT / 'public' / 'parallax-scenery-v2'
PADDING = 6
LEVELS = ['scratch', 'graveyard', 'furnace', 'witchwood', 'starbreak', 'dread']


def pack(level, name):
    source = Image.open(ART / f'{name}-source.png').convert('RGBA')
    width, height = source.size
    xs = [0, width // 2, width]
    # The rooftop sheet's clear horizontal gutter is slightly below center.
    ys = [0, 500 if name == 'scratch' else height // 2, height]
    # The opening stage shares the initial download budget with the game engine.
    cell, quality = (352, 78) if level == 1 else (512, 84)
    atlas = Image.new('RGBA', (cell * 2, cell * 2))
    frames = {}
    for index in range(4):
        row, col = divmod(index, 2)
        crop = source.crop((xs[col], ys[row], xs[col + 1], ys[row + 1]))
        # Use the substantial silhouette to find the bounds, preserving native alpha within them.
        bounds = crop.getchannel('A').point(lambda alpha: 255 if alpha >= 72 else 0).getbbox()
        if bounds is None:
            raise ValueError(f'{name} quadrant {index} has no artwork')
        left, top, right, bottom = bounds
        art = crop.crop((max(left - 5, 0), max(top - 5, 0), min(right + 5, crop.width), min(bottom + 5, crop.height)))
        art.thumbnail((cell - PADDING * 2, cell - PADDING * 2), Image.Resampling.LANCZOS)
        x, y = col * cell + PADDING, row * cell + PADDING
        atlas.paste(art, (x, y))
        size = {'w': art.width, 'h': art.height}
        frames[str(index)] = {
            'frame': {'x': x, 'y': y, **size}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, **size}, 'sourceSize': size,
        }
    image_name = f'level-{level}.webp'
    atlas.save(PUBLIC / image_name, 'WEBP', quality=quality, method=6, exact=True)
    metadata = {'frames': frames, 'meta': {'image': image_name, 'size': {'w': atlas.width, 'h': atlas.height}, 'scale': '1'}}
    (PUBLIC / f'level-{level}.json').write_text(json.dumps(metadata, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for level, name in enumerate(LEVELS, 1):
        pack(level, name)
