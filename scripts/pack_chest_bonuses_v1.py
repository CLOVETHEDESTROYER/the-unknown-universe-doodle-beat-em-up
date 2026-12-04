from PIL import Image
from pathlib import Path
import json
p=Path('art/chest-bonuses-v1');m=json.loads((p/'generation.json').read_text());im=Image.open(p/'source.png').convert('RGBA');out=Path('public/workshop/bonuses-v1');out.mkdir(parents=True,exist_ok=True)
assert im.getchannel('A').getextrema()[0]==0
for i,name in enumerate(m['ids']):
 x=i%5;y=i//5;tile=im.crop((round(x*im.width/5),round(y*im.height/4),round((x+1)*im.width/5),round((y+1)*im.height/4)));tile.thumbnail((256,256));canvas=Image.new('RGBA',(256,256));canvas.alpha_composite(tile,((256-tile.width)//2,(256-tile.height)//2));canvas.save(out/(name+'.webp'),lossless=True)
print('Packed twenty bonus icons')

# Shared scale per accessory sequence; register cape clasps and badge centers.
accessory=Image.open(p/'accessories-source.png').convert('RGBA');sheet=Image.new('RGBA',(1024,512))
for row in range(2):
 frames=[accessory.crop((round(i*accessory.width/4),round(row*accessory.height/2),round((i+1)*accessory.width/4),round((row+1)*accessory.height/2))) for i in range(4)]
 boxes=[f.getchannel('A').point(lambda a:255 if a>80 else 0).getbbox() for f in frames]
 scale=min(228/max(b[2]-b[0] for b in boxes),210/max(b[3]-b[1] for b in boxes))
 for i,(frame,b) in enumerate(zip(frames,boxes)):
  crop=frame.crop(b);crop=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.LANCZOS)
  x=246-crop.width if row==0 else (256-crop.width)//2;y=20 if row==0 else (256-crop.height)//2
  sheet.alpha_composite(crop,(i*256+x,row*256+y))
sheet.save(out/'accessories.webp',lossless=True)
