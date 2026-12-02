"""Verify the complete shipped motion pack, atlas geometry and sockets."""
from pathlib import Path
import json
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
PUBLIC=ROOT/'public'
manifest=json.loads((ROOT/'gameplay/heroMotion.generated.json').read_text())
audit=json.loads((ROOT/'art/motion-polish-v1/audit.json').read_text())
assert len(manifest['assets'])==26
assert audit['pending']==[]
assert audit['runtimeFrames']==295
total=0
for name,asset in manifest['assets'].items():
    atlas_path=PUBLIC/asset['url'].lstrip('/')
    atlas=json.loads(atlas_path.read_text());frames={}
    for page in atlas['textures']:
        image=Image.open(atlas_path.parent/page['image']).convert('RGBA')
        assert max(image.size)<=1024,(name,image.size)
        assert image.getchannel('A').getextrema()[0]==0,(name,'Missing atlas transparency')
        for f in page['frames']:
            rect=f['frame'];logical=f['spriteSourceSize']
            assert f['filename'] not in frames
            assert f['sourceSize']=={'w':640,'h':640}
            assert rect['x']+rect['w']<=image.width and rect['y']+rect['h']<=image.height
            assert logical['x']>=0 and logical['y']>=0 and logical['x']+logical['w']<=640 and logical['y']+logical['h']<=640
            crop=image.crop((rect['x'],rect['y'],rect['x']+rect['w'],rect['y']+rect['h']))
            canvas=Image.new('RGBA',(640,640));canvas.alpha_composite(crop,(logical['x'],logical['y']));frames[f['filename']]=canvas
    required={str(i) for seq in asset['actions'].values() for i in seq}
    assert set(frames)==required,(name,'Wrong selected frame set')
    for number,frame in frames.items():
        alpha=np.asarray(frame)[:,:,3]
        assert alpha.max()>200 and (alpha>128).sum()>2000
        for field,point in asset['attachments'][number].items():
            x,y=round(point[0]),round(point[1]);assert 0<=x<640 and 0<=y<640,(name,number,field,point)
            assert alpha[max(0,y-8):y+9,max(0,x-8):x+9].max()>128,(name,number,field,'Socket detached from the drawing')
        if asset['family']=='frost':assert 'hand' in asset['attachments'][number],(name,number,'Missing gauntlet socket')
    assert len({frame.tobytes() for frame in frames.values()})==len(frames),(name,'Duplicate frames')
    if asset['hero'] in ['zgod','ezra'] or name=='xgod-arm':
        standing=frames[str(asset['actions']['land'][-1])].getchannel('A').point(lambda v:255 if v>32 else 0).getbbox()
        assert .9<(standing[3]-standing[1])/asset['sourceHeight']<1.1,(name,'Standing calibration drift')
    assert asset['baseline']==600 and asset['sourceHeight']>200
    total+=len(frames)
assert total==295
print('PASS: 26 motion families, 295 distinct shipped poses, native alpha, bounded 1024px pages, frame registration and weapon/wardrobe sockets.')
