"""Create before/after animation comparisons and a local asset review gallery."""
from pathlib import Path
import json
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'art/motion-polish-v1';OUT=ART/'previews'
assets=json.loads((ROOT/'gameplay/heroMotion.generated.json').read_text())['assets']

def atlas_frames(path):
    path=ROOT/path;frames={}
    for page in json.loads(path.read_text())['textures']:
        image=Image.open(path.parent/page['image']).convert('RGBA')
        for f in page['frames']:
            b=f['frame'];s=f['spriteSourceSize'];size=f['sourceSize']
            canvas=Image.new('RGBA',(size['w'],size['h']))
            canvas.alpha_composite(image.crop((b['x'],b['y'],b['x']+b['w'],b['y']+b['h'])),(s['x'],s['y']))
            frames[int(f['filename'])]=canvas
    return frames
def sheet(path,w,h,n):
    im=Image.open(ROOT/path).convert('RGBA');cols=im.width//w
    return {i:im.crop(((i%cols)*w,(i//cols)*h,(i%cols+1)*w,(i//cols+1)*h)) for i in range(n)}

cases=[
 ('killer_kai',atlas_frames('public/characters/killer-kai-v1/movement.json'),list(range(4,12)),240,160/190,'killer_kai-cannon','run'),
 ('killer_klause',sheet('public/seasonal/christmas-v1/killer-klause/run-v2.png',640,640,8),list(range(8)),600,240/420,'killer_klause-launcher','run'),
 ('xgod',sheet('public/characters/xgod/drawn-v1/blaster-aim-up.webp',768,512,3),[0]*8,480,160/330,'xgod-up','run'),
 ('zgod',sheet('public/characters/z-god-v1/blaster-idle.png',768,512,1),[0]*4,480,105/241,'zgod-blaster','idle'),
 ('ezra',sheet('public/characters/equipment-v4/ezra-blaster-idle.png',768,512,1),[0]*4,480,160/323,'ezra-blaster','idle')]
for hero,before,sequence,baseline,scale,key,action in cases:
    asset=assets[key];after=atlas_frames('public'+asset['url']);numbers=asset['actions'][action];animation=[]
    target=240 if hero=='killer_klause' else 105 if hero=='zgod' else 160
    for i in range(max(len(sequence),len(numbers))):
        bg=Image.new('RGBA',(800,400),'#deddd0');draw=ImageDraw.Draw(bg)
        draw.text((20,16),'BEFORE',fill='#242332');draw.text((420,16),'AFTER',fill='#242332');draw.line((400,0,400,400),fill='#9b998d')
        for col,frame,root,zoom in [(0,before[sequence[i%len(sequence)]],baseline,scale),(1,after[numbers[i%len(numbers)]],600,target/asset['sourceHeight'])]:
            resized=frame.resize((round(frame.width*zoom),round(frame.height*zoom)),Image.Resampling.LANCZOS)
            bg.alpha_composite(resized,(round(col*400+170-frame.width/2*zoom),round(365-root*zoom)))
        animation.append(bg.convert('RGB'))
    animation[0].save(OUT/(hero+'-before-after.gif'),save_all=True,append_images=animation[1:],duration=85 if action=='run' else 220,loop=0)
catalog=[{'id':key,'hero':a['hero'],'family':a['family'],'actions':list(a['actions'])} for key,a in assets.items()]
html='''<!doctype html><html><head><meta charset="utf-8"><title>Hero motion review</title><style>
body{font:17px system-ui;background:#151923;color:#ecebdf;margin:32px;max-width:1200px}select,button{font:inherit;padding:10px;margin:8px 10px 8px 0;background:#e9e5d5;border:0;border-radius:6px}img{max-width:100%;background:#deddd0;border-radius:8px}#loop{width:380px}#contact{display:block;margin-top:20px;width:800px}a{color:#80e7d8}.note{color:#c0c6cf;max-width:850px}</style></head><body>
<h1>Five-hero motion polish</h1><p class="note">New authored movement and recovery poses with existing character designs. Run previews use representative timing; the game advances running by distance. Story and combat rules are preserved.</p>
<label>Animation family <select id="family"></select></label><label>Action <select id="action"></select></label><button id="flip">Face left</button>
<div><img id="loop" alt="Animation preview"></div><p><a id="comparison">Before/after comparison</a></p><img id="contact" alt="Numbered contact sheet">
<script>const catalog=CATALOG;const family=document.querySelector('#family'),action=document.querySelector('#action'),loop=document.querySelector('#loop'),contact=document.querySelector('#contact');
for(const a of catalog){const o=document.createElement('option');o.value=a.id;o.textContent=a.id;family.append(o)}
function update(){const a=catalog.find(a=>a.id===family.value);loop.src='previews/'+a.id+'-'+action.value+'.gif';contact.src='previews/'+a.id+'.jpg';const link=document.querySelector('#comparison');link.href='previews/'+a.hero+'-before-after.gif';link.hidden=a.hero.startsWith('elf-')}
family.onchange=()=>{const a=catalog.find(a=>a.id===family.value);action.replaceChildren();for(const name of a.actions){const o=document.createElement('option');o.value=o.textContent=name;action.append(o)}update()};action.onchange=update;let flipped=false;document.querySelector('#flip').onclick=()=>{flipped=!flipped;loop.style.transform=flipped?'scaleX(-1)':'';document.querySelector('#flip').textContent=flipped?'Face right':'Face left'};family.value='killer_kai-cannon';family.onchange();</script></body></html>'''.replace('CATALOG',json.dumps(catalog))
(ART/'review.html').write_text(html,encoding='utf-8')
print('Created five before/after GIFs and art/motion-polish-v1/review.html.')
