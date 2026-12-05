"""Pack reviewed ImageGen poses; crop/scale/register only, never synthesize drawings.

Native alpha, shared sequence scale, fixed roots, quality-85 WebP <=1024px atlas pages.
--partial permits review while other requested source sheets are still generating.
"""
from pathlib import Path
import json, sys, hashlib
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'art/motion-polish-v1'
OUT=ROOT/'public/characters/motion-polish-v1'
OUT.mkdir(parents=True,exist_ok=True)
PREVIEW=ART/'previews';PREVIEW.mkdir(exist_ok=True)
partial='--partial' in sys.argv
only=sys.argv[sys.argv.index('--only')+1] if '--only' in sys.argv else None
recipes=[j for j in json.loads((ART/'generation.json').read_text())['jobs'] if j['id'] not in ['xgod-ember','xgod-storm']]
for hero,family in [('killer_kai','cannon'),('killer_kai','sword'),('killer_klause','launcher')]:
    actions={'run':list(range(8)),'jump':list(range(8,12)),'start':[16,17],'stop':[18,19],'land':[20,21,22]}
    if hero=='killer_klause':actions['flipEntry']=[23]
    recipes.append({'id':hero+'-'+family,'hero':hero,'family':family,'count':24,'grid':[4,6],'actions':actions})
for family in ['up','up-diag']:
    recipes.append({'id':'xgod-'+family,'hero':'xgod','family':family,'count':24,'grid':[4,6],
                    'actions':{'run':list(range(8)),'jump':list(range(8,12)),'idle':list(range(12,16)),'start':[16,17],'stop':[18,19],'land':[20,21,22]}})
for role in ['medic','engineer']:
    recipes.append({'id':'elf-'+role,'hero':'elf-'+role,'family':'follow','count':8,'grid':[4,2] if role=='medic' else [8,1],'actions':{'run':list(range(8))}})

def isolate(recipe):
    rgba=np.asarray(Image.open(ART/'source'/(recipe['id']+'.png')).convert('RGBA'))
    assert rgba[:,:,3].min()==0,recipe['id']+' requires native transparent alpha'
    mask=rgba[:,:,3]>96
    labels,_=ndimage.label(mask)
    sizes=np.bincount(labels.ravel());boxes=ndimage.find_objects(labels)
    ids=[i for i in range(1,len(sizes)) if sizes[i]>2000]
    # Labels/numbers are small disconnected components and never enter the runtime.
    assert len(ids)==recipe['count'],(recipe['id'],'expected complete poses',recipe['count'],'found',len(ids))
    cols=recipe['grid'][0]
    ids.sort(key=lambda i:(boxes[i-1][0].start+boxes[i-1][0].stop)/2)
    ids=sum([sorted(ids[n:n+cols],key=lambda i:boxes[i-1][1].start) for n in range(0,len(ids),cols)],[])
    distance,nearest=ndimage.distance_transform_edt(~np.isin(labels,ids),return_indices=True)
    owners=labels[tuple(nearest)]
    poses=[]
    for i in ids:
        pixels=rgba.copy()
        pixels[:,:,3]=np.where((owners==i)&(distance<12),rgba[:,:,3],0)
        frame=Image.fromarray(pixels);box=frame.getchannel('A').point(lambda v:255 if v>32 else 0).getbbox()
        assert box
        poses.append(frame.crop(box))
    return poses

def largest_box(mask):
    labels,n=ndimage.label(mask)
    if not n:return None
    sizes=np.bincount(labels.ravel());idx=int(np.argmax(sizes[1:]))+1
    sy,sx=ndimage.find_objects(labels)[idx-1]
    return (sx.start,sy.start,sx.stop,sy.stop)

def body_top(pose,hero):
    a=np.asarray(pose);r,g,b,alpha=[a[:,:,i].astype(float) for i in range(4)]
    yy=np.indices(alpha.shape)[0]
    if hero=='xgod':mask=(alpha>128)&(g>120)&(r>70)&(b<100)&(g>r*.8)&(yy<pose.height*.65)
    elif hero=='ezra':mask=(alpha>128)&(r>170)&(g>75)&(b<100)&(yy<pose.height*.5)
    elif hero=='killer_kai':mask=(alpha>128)&(r>45)&(r<200)&(r>g*1.12)&(g>b*1.1)&(yy<pose.height*.45)
    elif hero=='zgod':mask=(alpha>128)&(r>130)&(r>g*1.3)&(b>70)&(yy<pose.height*.4)
    else:return 0
    box=largest_box(mask)
    return box[1] if box else 0

def points(frame,recipe):
    p=np.asarray(frame);r,g,b,a=[p[:,:,i].astype(float) for i in range(4)]
    yy,xx=np.indices(a.shape)
    skin=(a>160)&(r>175)&(g>95)&(g<225)&(b<175)&(r>g*1.04)&(g>b*1.13)&(yy<440)
    face=largest_box(skin)
    eye=[round(face[0]+(face[2]-face[0])*.62),round(face[1]+(face[3]-face[1])*.42),0] if face else [340,340,0]
    family,hero=recipe['family'],recipe['hero'];result={'eye':eye}
    if family in ['blaster','up','up-diag','down','down-diag','arm','cannon','launcher']:
        if hero=='killer_klause':mask=(a>128)&(r>120)&(g>80)&(b<100)&(xx>360)&(yy<440)
        elif hero=='killer_kai' or family=='arm':mask=(a>128)&(b>135)&(g>130)&(r<155)&(yy<470)
        elif hero=='zgod':mask=(a>128)&(r>150)&(g>85)&(b<110)&(xx>340)&(yy<470)
        else:
            mask=(a>128)&(g>115)&(g>r*.87)&(b<130)&(yy<530)
            # Exclude the largest green component (X-God's hair), not the barrel ring.
            if hero=='xgod':
                box=largest_box(mask)
                if box:mask[box[1]:box[3],box[0]:box[2]]=False
        ys,xs=np.where(mask)
        if len(xs):
            direction=family if family in ['up','up-diag','down','down-diag'] else 'forward'
            score=-ys if direction=='up' else ys if direction=='down' else xs-ys if direction=='up-diag' else xs+ys if direction=='down-diag' else xs
            threshold=np.quantile(score,.97);edge=score>=threshold
            result['muzzle']=[round(float(np.median(xs[edge]))),round(float(np.median(ys[edge])))]
        else:raise ValueError(recipe['id']+' missing barrel socket')
    if family=='frost':
        mask=(a>128)&(b>r*1.2)&(g>r*1.1)&(yy>200)&(yy<530)
        ys,xs=np.where(mask)
        if len(xs):
            edge=xs>=np.quantile(xs,.9);result['hand']=[round(float(np.median(xs[edge]))),round(float(np.median(ys[edge])))]
    return result

def atlas(name,frames):
    textures=[];page=Image.new('RGBA',(1024,1024));entries=[];x=y=2;row=0
    def flush():
        if not entries:return
        filename=f'{name}-{len(textures)}.webp'
        page.crop((0,0,1024,min(1024,y+row+2))).save(OUT/filename,quality=85,method=4,exact=True)
        textures.append({'image':filename,'frames':entries.copy()})
    for number,frame in frames.items():
        box=frame.getchannel('A').getbbox();crop=frame.crop(box)
        if x+crop.width+2>1024:x,y,row=2,y+row+4,0
        if y+crop.height+2>1024:
            flush();page=Image.new('RGBA',(1024,1024));entries=[];x=y=2;row=0
        page.alpha_composite(crop,(x,y))
        entries.append({'filename':str(number),'rotated':False,'trimmed':True,'frame':{'x':x,'y':y,'w':crop.width,'h':crop.height},
                        'sourceSize':{'w':640,'h':640},'spriteSourceSize':{'x':box[0],'y':box[1],'w':crop.width,'h':crop.height}})
        x+=crop.width+4;row=max(row,crop.height)
    flush()
    used={p['image'] for p in textures}
    for stale in OUT.glob(name+'-*.webp'):
        if stale.name not in used:
            assert stale.parent.resolve()==OUT.resolve()
            stale.unlink()
    (OUT/(name+'.json')).write_text(json.dumps({'textures':textures},separators=(',',':')))
    return len(textures)

assert not only or any(r['id']==only for r in recipes),('Unknown motion family',only)
assets=json.loads((ROOT/'gameplay/heroMotion.generated.json').read_text())['assets'] if only else {}
audit=[a for a in json.loads((ART/'audit.json').read_text())['assets'] if a['asset']!=only] if only else []
pending=[]
for recipe in recipes:
    name=recipe['id']
    if only and name!=only:continue
    if not (ART/'source'/(name+'.png')).exists():
        pending.append(name);continue
    poses=isolate(recipe)
    neutral=poses[-1] if recipe['count'] in [12,24] else poses[0]
    # Klause's final source cell is a tucked flip entry, not his standing reference.
    if recipe['hero']=='killer_klause':neutral=poses[22]
    # Fire hair, bows and the arm-cannon silhouette belong to the authored
    # standing height. Color masks can otherwise mistake a lower fragment of
    # those shapes for the top of the head and enlarge the entire family.
    top=body_top(neutral,recipe['hero']) if recipe['hero']=='xgod' and recipe['family']!='arm' else 0
    calibration=neutral.height-top
    source_height=420 if recipe['hero']=='killer_klause' else 230 if recipe['hero'].startswith('elf-') else 320
    scale=source_height/calibration
    scale=min(scale,580/max(p.width for p in poses),570/max(p.height for p in poses))
    # If the pose envelope requires extra room, calibration follows the same shared transform.
    source_height=calibration*scale
    actions=recipe['actions'];selected=sorted({i for v in actions.values() for i in v})
    frames={};attachments={};bounds=[]
    for n in selected:
        pose=poses[n];alpha=np.asarray(pose)[:,:,3];ys,xs=np.where(alpha>128)
        foot=xs[ys>=ys.max()-max(4,int(pose.height*.07))]
        pivot=(int(foot.min())+int(foot.max()))/2
        resized=pose.resize((round(pose.width*scale),round(pose.height*scale)),Image.Resampling.LANCZOS)
        # Frame-specific offsets register the root, without per-frame scale changes.
        x=round(320-pivot*scale);floor=588 if 'run' in actions and n in actions['run'] and n%4==3 else 600
        y=floor-resized.height
        if x<12 or x+resized.width>628:
            x=max(12,min(628-resized.width,x))
        frame=Image.new('RGBA',(640,640));frame.alpha_composite(resized,(x,y))
        box=frame.getchannel('A').point(lambda v:255 if v>32 else 0).getbbox()
        assert box and min(box[:2])>=10 and max(box[2:])<=630,(name,n,box)
        frames[n]=frame;attachments[str(n)]=points(frame,recipe);bounds.append({'frame':n,'bounds':list(box)})
    hashes=[hashlib.sha256(f.tobytes()).hexdigest() for f in frames.values()]
    assert len(set(hashes))==len(hashes),(name,'Duplicated normalized poses')
    pages=atlas(name,frames)
    key=recipe['hero']+'-'+recipe['family']
    assets[key]={'hero':recipe['hero'],'family':recipe['family'],'texture':'motion_'+key.replace('-','_'),
                 'url':'/characters/motion-polish-v1/'+name+'.json','cell':640,'baseline':600,'sourceHeight':source_height,
                 'distancePerFrame':24 if recipe['hero']=='killer_klause' else 30 if recipe['hero']=='killer_kai' else 27,
                 'actions':actions,'attachments':attachments}
    contact=Image.new('RGB',(1024,((len(selected)+3)//4)*280),'#dfddcf');draw=ImageDraw.Draw(contact)
    for i,(n,frame) in enumerate(frames.items()):
        small=frame.resize((256,256),Image.Resampling.LANCZOS);contact.paste(small,(i%4*256,i//4*280),small)
        draw.text((i%4*256+8,i//4*280+258),f'{name} {n}',fill='#242332')
    contact.save(PREVIEW/(name+'.jpg'),quality=91)
    for action,numbers in actions.items():
        animation=[]
        for n in numbers:
            f=frames[n].resize((320,320),Image.Resampling.LANCZOS);bg=Image.new('RGBA',(320,320),'#dfddcf');bg.alpha_composite(f);animation.append(bg.convert('RGB'))
        animation[0].save(PREVIEW/(name+'-'+action+'.gif'),save_all=True,append_images=animation[1:],duration=80 if action=='run' else 220 if action=='idle' else 65,loop=0)
    audit.append({'asset':name,'frames':len(frames),'pages':pages,'sourceScale':scale,'sourceHeight':source_height,'bounds':bounds})
    print(name,len(frames),'frames',pages,'pages')
assert partial or not pending,('Missing requested art',pending)
(ROOT/'gameplay/heroMotion.generated.json').write_text(json.dumps({'version':1,'assets':assets},indent=2)+'\n')
(ART/'audit.json').write_text(json.dumps({'assets':audit,'pending':pending,'runtimeFrames':sum(a['frames'] for a in audit)},indent=2)+'\n')
print('Packed',len(assets),'motion families;',sum(a['frames'] for a in audit),'runtime poses. Pending:',pending)
