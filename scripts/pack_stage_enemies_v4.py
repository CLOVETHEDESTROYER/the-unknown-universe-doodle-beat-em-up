"""Normalize the generated enemy poses to one scale and pack the game's atlas frames."""

import json
from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'art' / 'stage-enemies-v4'
OUT = ROOT / 'public' / 'enemies' / 'stage-v4'
TARGET_HEIGHTS = {'hallmonitor': 166, 'pallbearer': 159, 'slagvent': 127,
                  'sporecap': 153, 'tether': 112, 'phasejackal': 119}


def subject_bounds(cell):
    mask = cell.getchannel('A').point(lambda alpha: 255 if alpha >= 96 else 0)
    best = (0, None)
    while box := mask.getbbox():
        left, top, right, _ = box
        pixels = mask.load()
        seed = next((x, top) for x in range(left, right) if pixels[x, top] == 255)
        ImageDraw.floodfill(mask, seed, 128)
        component = mask.point(lambda value: 255 if value == 128 else 0)
        size = component.histogram()[255]
        if size > best[0]:
            best = (size, component.getbbox())
        mask.paste(0, mask=component)
        if best[0] > mask.histogram()[255]:
            break
    if best[1] is None:
        raise ValueError('Missing enemy pose')
    return best[1]


def pack(name, desired_height):
    source = Image.open(ART / f'{name}-source.png').convert('RGBA')
    if source.getchannel('A').getextrema()[0] != 0:
        raise ValueError(f'{name} sheet requires transparent gutters')
    cells = []
    for idx in range(8):
        row, col = divmod(idx, 4)
        left, right = round(col * source.width / 4), round((col + 1) * source.width / 4)
        if name == 'hallmonitor' and idx in (5, 6):
            # The extended rule reaches past the nominal middle gutter in the attack pose.
            left, right = (left, 760) if idx == 5 else (760, right)
        elif name == 'slagvent' and idx in (5, 6):
            left, right = (left, 853) if idx == 5 else (853, right)
        cell = source.crop((left, round(row * source.height / 2), right, round((row + 1) * source.height / 2)))
        box = subject_bounds(cell)
        sprite = cell.crop(box)
        band = sprite.getchannel('A').crop((0, int(sprite.height * .86), sprite.width, sprite.height))
        feet = band.point(lambda alpha: 255 if alpha > 96 else 0).getbbox()
        center = (feet[0] + feet[2]) / 2 if feet else sprite.width / 2
        if name == 'hallmonitor' and idx == 6:
            center = 1165 - left - box[0]
        if name == 'tether':
            center = sprite.width / 2
        cells.append((sprite, center))
    scale = desired_height / median(sprite.height for sprite, _ in cells[:4])
    # A single scale fits the entire action set so the actor does not shrink during an attack.
    logical_w, logical_h = (256, 176) if name == 'tether' else (256, 256)
    anchor_y = round(logical_h * .94)
    scale = min([scale] + [min((logical_w / 2 - 2) / max(center, sprite.width - center),
                               (anchor_y - 2) / sprite.height) for sprite, center in cells])
    packed = Image.new('RGBA', (1024, 512))
    entries = []
    x = y = row_height = 0
    for sprite, center in cells:
        w, h = max(1, round(sprite.width * scale)), max(1, round(sprite.height * scale))
        frame = sprite.resize((w, h), Image.Resampling.LANCZOS)
        if x + w + 4 > packed.width:
            x, y, row_height = 0, y + row_height, 0
        if y + h + 4 > packed.height:
            raise ValueError(f'{name} atlas exceeded packing bounds')
        packed.paste(frame, (x + 2, y + 2))
        entries.append({'rotated': False, 'trimmed': True,
                        'frame': {'x': x + 2, 'y': y + 2, 'w': w, 'h': h},
                        'sourceSize': {'w': logical_w, 'h': logical_h},
                        'spriteSourceSize': {'x': round(logical_w / 2 - center * scale),
                                             'y': round((logical_h - h) / 2) if name == 'tether' else anchor_y - h,
                                             'w': w, 'h': h}})
        x += w + 4
        row_height = max(row_height, h + 4)
    image = f'{name}.webp'
    right = max(entry['frame']['x'] + entry['frame']['w'] + 2 for entry in entries)
    packed.crop((0, 0, right, y + row_height)).save(OUT / image, 'WEBP', quality=82, method=5)
    order = [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 7, 7, 7, 7, 7]
    frames = [{'filename': str(idx), **entries[pose]} for idx, pose in enumerate(order)]
    (OUT / f'{name}.json').write_text(json.dumps({'textures': [{'image': image, 'frames': frames}]}, separators=(',', ':')) + '\n', encoding='utf-8')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for enemy, height in TARGET_HEIGHTS.items():
        pack(enemy, height)
