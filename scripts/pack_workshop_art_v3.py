"""Deliver ImageGen character art without cropping; make lightweight gallery posters."""
from pathlib import Path
import hashlib
import json
import sys
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'art/workshop-art-v3'
PUBLIC = ROOT / 'public/workshop/crates-v2/cards'
NEW = json.loads((ART / 'generation.json').read_text(encoding='utf-8'))['cards']
OLD = json.loads((ROOT / 'art/workshop-crates-v2/generation.json').read_text(encoding='utf-8'))['cards']
PARTIAL = '--partial' in sys.argv


def main():
    PUBLIC.mkdir(parents=True, exist_ok=True)
    assert len(NEW) == 16 and len({c['id'] for c in OLD + NEW}) == 49
    pending = [c['id'] for c in NEW if not (ART / 'cards' / (c['id'] + '-source.png')).is_file()]
    assert PARTIAL or not pending, ('Missing generated originals', pending)
    delivery = []
    contact = Image.new('RGB', (1000, 4 * 404 + 48), '#142936')
    draw = ImageDraw.Draw(contact)
    draw.text((16, 16), 'MYTHIC LEGENDS / WINTER WONDERS - 16 NEW COLLECTIBLES', fill='#fff1ca')
    for i, card in enumerate(NEW):
        source = ART / 'cards' / (card['id'] + '-source.png')
        if not source.exists():
            continue
        image = ImageOps.exif_transpose(Image.open(source)).convert('RGB')
        original_size = image.size
        assert .63 < image.width / image.height < .70, (card['id'], 'Expected 2:3 portrait', image.size)
        image.thumbnail((1024, 1536), Image.Resampling.LANCZOS)
        assert image.width >= 768 and image.height >= 1152, (card['id'], 'Insufficient full-art resolution')
        image.save(PUBLIC / (card['id'] + '.webp'), quality=88, method=6)
        preview = image.copy()
        preview.thumbnail((238, 357), Image.Resampling.LANCZOS)
        x, y = i % 4 * 250 + 6, i // 4 * 404 + 48
        contact.paste(preview, (x + (238 - preview.width) // 2, y))
        draw.text((x + 4, y + 362), card['name'], fill='#fff1ca')
        draw.text((x + 4, y + 378), card['series'], fill='#91d8d3')
        delivery.append({'id': card['id'], 'sourceSize': original_size, 'runtimeSize': image.size,
                         'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest()})
    # Old full-size art remains untouched. All 49 gallery tiles get their own
    # small preview; opening a collected card loads its complete illustration.
    poster_bytes = 0
    for card in OLD + NEW:
        full = PUBLIC / (card['id'] + '.webp')
        if not full.exists():
            assert PARTIAL, ('Missing full artwork', card['id'])
            continue
        image = Image.open(full).convert('RGB')
        image.thumbnail((512, 768), Image.Resampling.LANCZOS)
        poster = PUBLIC / (card['id'] + '-poster.webp')
        image.save(poster, quality=78, method=6)
        poster_bytes += poster.stat().st_size
    contact.save(ART / 'card-preview.jpg', quality=92)
    report = {'newCards': len(delivery), 'totalCards': len(OLD) + len(NEW), 'pending': pending,
              'newFullArtBytes': sum((PUBLIC / (c['id'] + '.webp')).stat().st_size for c in delivery),
              'galleryPosterBytes': poster_bytes, 'assets': delivery}
    (ART / 'delivery.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    catalog = [{k: c[k] for k in ['id', 'name', 'series', 'description']} for c in NEW]
    html = '''<!doctype html><html lang="en"><meta charset="utf-8"><title>New character collection</title>
<style>body{background:#142936;color:#fff1ca;font:17px system-ui;margin:30px}h1{margin-bottom:8px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:20px}button{color:inherit;background:#213e4b;border:1px solid #608c98;padding:12px;border-radius:12px;text-align:left;cursor:pointer}img{max-width:100%;height:auto;border-radius:6px}small{display:block;color:#91d8d3}dialog{background:#142936;color:#fff1ca;border:1px solid #91d8d3;max-width:900px;max-height:90vh;overflow:auto}dialog img{max-height:75vh;display:block;margin:auto}dialog::backdrop{background:#000b}</style>
<h1>Mythic Legends &amp; Winter Wonders</h1><p>16 new collectible illustrations. Open a piece to see the complete artwork.</p><main class="grid"></main><dialog><button id="close">Close artwork</button><img alt=""><h2></h2><p></p></dialog>
<script>const cards=CATALOG,dialog=document.querySelector('dialog');for(const c of cards){const b=document.createElement('button');const im=document.createElement('img');im.src='../../public/workshop/crates-v2/cards/'+c.id+'-poster.webp';im.alt=c.description;im.loading='lazy';b.append(im);const title=document.createElement('h2');title.textContent=c.name;b.append(title);const s=document.createElement('small');s.textContent=c.series;b.append(s);b.onclick=()=>{dialog.querySelector('img').src='../../public/workshop/crates-v2/cards/'+c.id+'.webp';dialog.querySelector('img').alt=c.description;dialog.querySelector('h2').textContent=c.name;dialog.querySelector('p').textContent=c.description;dialog.showModal()};document.querySelector('main').append(b)}document.querySelector('#close').onclick=()=>dialog.close();</script></html>'''.replace('CATALOG', json.dumps(catalog))
    (ART / 'review.html').write_text(html, encoding='utf-8')
    print(json.dumps({k: v for k, v in report.items() if k != 'assets'}))


if __name__ == '__main__':
    main()
