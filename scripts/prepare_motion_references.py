"""Extract shipped reference poses without repainting them, for ImageGen edits."""
from pathlib import Path
import json
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'art/motion-polish-v1/references'
OUT.mkdir(parents=True,exist_ok=True)

def save(name,path,width=768,height=512,index=0):
    image=Image.open(ROOT/path).convert('RGBA')
    width=min(width,image.width)
    columns=image.width//width
    frame=image.crop(((index%columns)*width,(index//columns)*height,(index%columns+1)*width,(index//columns+1)*height))
    box=frame.getchannel('A').getbbox()
    assert box,(name,path)
    pose=frame.crop(box)
    pose.thumbnail((640,640),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(768,768))
    canvas.alpha_composite(pose,((768-pose.width)//2,700-pose.height))
    canvas.save(OUT/(name+'.png'))

for family in ['hands','blaster','sword']:
    save('xgod-'+family,'public/characters/xgod/drawn-v1/'+('' if family=='hands' else family+'-')+'idle.png')
for family in ['hands','blaster','sword','frost','ember','storm']:
    save('zgod-'+family,'public/characters/z-god-v1/'+family+'-idle.png')
    save('ezra-'+family,'public/characters/'+('playable-v3/ezra-idle.png' if family=='hands' else 'equipment-v4/ezra-'+family+'-idle.png'))
save('xgod-arm','public/characters/xgod/kai-arm-v1/arm.png')
atlas_path=ROOT/'public/characters/xgod/frost-v1/idle.json'
atlas=json.loads(atlas_path.read_text())['textures'][0]
entry=atlas['frames'][0];f=entry['frame'];logical=entry['spriteSourceSize']
page=Image.open(atlas_path.parent/atlas['image']).convert('RGBA')
pose=page.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
canvas=Image.new('RGBA',(768,768));pose.thumbnail((640,640),Image.Resampling.LANCZOS)
canvas.alpha_composite(pose,((768-pose.width)//2,700-pose.height));canvas.save(OUT/'xgod-frost.png')
def atlas_reference(name,path,index):
    path=ROOT/path
    textures=json.loads(path.read_text())['textures']
    for texture in textures:
        entry=next((f for f in texture['frames'] if str(f['filename'])==str(index)),None)
        if not entry:continue
        f=entry['frame'];image=Image.open(path.parent/texture['image']).convert('RGBA')
        pose=image.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
        pose.thumbnail((640,640),Image.Resampling.LANCZOS)
        canvas=Image.new('RGBA',(768,768));canvas.alpha_composite(pose,((768-pose.width)//2,700-pose.height))
        canvas.save(OUT/(name+'.png'));return
    raise ValueError(name)
atlas_reference('killer_kai-sword','public/characters/killer-kai-v1/sword.json',12)
for role in ['medic','engineer']:
    save('elf-'+role,'public/seasonal/christmas-v1/elves/'+role+'.png',320,320)
print('Prepared shipped hero/loadout references for whole-sequence edits.')
