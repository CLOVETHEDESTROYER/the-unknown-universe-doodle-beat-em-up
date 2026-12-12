"""Extract six generated scenery cutouts per stage and prepare repeatable deck textures."""

import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'art' / 'foreground-v1'
PUBLIC = ROOT / 'public' / 'foreground-v1'
LEVELS = ['scratch', 'graveyard', 'furnace', 'witchwood', 'starbreak', 'dread']
NAMES = ('platform', 'bridge', 'barrel', 'barricade', 'pier', 'crate')


def silhouette(image):
    """Take the dominant shape in a cell, ignoring specks or an adjacent cutout's fringe."""
    mask = image.getchannel('A').point(lambda alpha: 255 if alpha >= 115 else 0)
    bounds = mask.getbbox()
    if bounds is None:
        raise ValueError('Missing silhouette')
    best = None
    while bounds:
        left, top, right, bottom = bounds
        # Flood-filling a component in Pillow avoids inspecting every source pixel in Python.
        pixels = mask.load()
        seed = next((x, top) for x in range(left, right) if pixels[x, top] == 255)
        ImageDraw.floodfill(mask, seed, 128)
        component = mask.point(lambda value: 255 if value == 128 else 0)
        box = component.getbbox()
        size = component.histogram()[255]
        if best is None or size > best[0]:
            best = (size, box)
        mask.paste(0, mask=component)
        bounds = mask.getbbox()
        if best[0] > mask.histogram()[255]:
            break
    if best is None or best[0] < 3000:
        raise ValueError('Missing foreground artwork')
    return image.crop(best[1])


def tile_interior(image):
    """Find a flat opaque strip so the tile begins exactly at the collision edge."""
    inset = max(2, image.width // 28)
    trimmed = image.crop((inset, 0, image.width - inset, image.height))
    mask = trimmed.getchannel('A').load()
    rows = [y for y in range(trimmed.height)
            if sum(mask[x, y] >= 180 for x in range(trimmed.width)) >= trimmed.width * .98]
    if len(rows) < trimmed.height / 2:
        raise ValueError('Walkable tile must have a clean rectangular interior')
    return trimmed.crop((0, rows[0], trimmed.width, rows[-1] + 1))


def mirrored(image, vertical=False):
    w, h = image.size
    repeat = Image.new('RGBA', (2 * w, h * (2 if vertical else 1)))
    repeat.paste(image, (0, 0))
    repeat.paste(ImageOps.mirror(image), (w, 0))
    if vertical:
        repeat.paste(ImageOps.flip(repeat.crop((0, 0, 2 * w, h))), (0, h))
    return repeat


def pack(level, name):
    source_file = 'witchwood-alpha.png' if name == 'witchwood' else f'{name}-source.png'
    source = Image.open(ART / source_file).convert('RGBA')
    width, height = source.size
    if source.getchannel('A').getextrema()[0] != 0:
        raise ValueError(f'{name} source needs transparent gutters')
    pieces = {}
    for index, label in enumerate(NAMES):
        row, col = divmod(index, 2)
        piece = source.crop((col * width // 2, row * height // 3, (col + 1) * width // 2, (row + 1) * height // 3))
        pieces[label] = silhouette(piece)

    platform = tile_interior(pieces['platform'])
    platform.thumbnail((300, 105), Image.Resampling.LANCZOS)
    cap_depth = round(platform.height * .24)
    pieces['platform'] = mirrored(platform)
    pieces['cap'] = mirrored(platform.crop((0, 0, platform.width, cap_depth)))
    pieces['face'] = mirrored(platform.crop((0, cap_depth, platform.width, platform.height)), vertical=True)
    pieces['bridge'] = tile_interior(pieces['bridge'])
    for label, maximum in {'bridge': (400, 105), 'barrel': (124, 175), 'barricade': (232, 155),
                           'pier': (106, 198), 'crate': (148, 164)}.items():
        pieces[label].thumbnail(maximum, Image.Resampling.LANCZOS)

    placements = {'platform': (4, 4), 'cap': (4, 114), 'face': (4, 149), 'bridge': (612, 4),
                  'barrel': (612, 119), 'barricade': (756, 119), 'pier': (612, 300), 'crate': (740, 300)}
    atlas = Image.new('RGBA', (1024, 512))
    frames = {}
    for label, piece in pieces.items():
        x, y = placements[label]
        atlas.paste(piece, (x, y))
        w, h = piece.size
        frames[label] = {'frame': {'x': x, 'y': y, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False}
    file_name = f'level-{level}.webp'
    atlas.save(PUBLIC / file_name, 'WEBP', quality=79 if level == 1 else 85, method=4)
    meta = {'image': file_name, 'size': {'w': atlas.width, 'h': atlas.height}, 'scale': '1'}
    (PUBLIC / f'level-{level}.json').write_text(json.dumps({'frames': frames, 'meta': meta}, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('levels', nargs='*', type=int, choices=range(1, 7))
    args = parser.parse_args()
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for level in args.levels or range(1, 7):
        pack(level, LEVELS[level - 1])
