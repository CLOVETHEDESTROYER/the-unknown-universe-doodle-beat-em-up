from PIL import Image
from pathlib import Path
import json
p=Path('art/chest-bonuses-v1');m=json.loads((p/'generation.json').read_text());im=Image.open(p/'source.png').convert('RGBA');out=Path('public/workshop/bonuses-v1');out.mkdir(parents=True,exist_ok=True)
assert im.getchannel('A').getextrema()[0]==0
for i,name in enumerate(m['ids']):
 x=i%5;y=i//5;tile=im.crop((round(x*im.width/5),round(y*im.height/4),round((x+1)*im.width/5),round((y+1)*im.height/4)));tile.thumbnail((256,256));canvas=Image.new('RGBA',(256,256));canvas.alpha_composite(tile,((256-tile.width)//2,(256-tile.height)//2));canvas.save(out/(name+'.webp'),lossless=True)
print('Packed twenty bonus icons')
