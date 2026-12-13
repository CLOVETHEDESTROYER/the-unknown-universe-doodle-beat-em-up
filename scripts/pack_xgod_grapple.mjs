import sharp from 'sharp';
import {readFileSync} from 'node:fs';

const atlas=JSON.parse(readFileSync('public/fighters/xgod-sf.json'));
const layers=[];
for (const name of ['heavy','block','tatsu_1','jab']){
  const {x,y,w,h}=atlas.frames[name];
  const input=await sharp('public/fighters/xgod-sf.webp').extract({left:x,top:y,width:w,height:h}).png().toBuffer();
  layers.push({input,left:layers.length*288,top:0});
}
// Keep hips centered, using a shared scale and floor for reach, knee and throw.
for (const [i,hip] of [267,1050,1730].entries()){
  const left=i*724;
  const input=await sharp('art/campaign-finishers-v1/xgod-grapple.png')
    .extract({left,top:90,width:724,height:550}).resize(282,214).png().toBuffer();
  layers.push({input,left:layers.length*288+144-Math.round((hip-left)*282/724),top:64});
}
// The third strike uses the fighter's full-body kick pose.
{
  const {x,y,w,h}=atlas.frames.kick;
  const input=await sharp('public/fighters/xgod-sf.webp').extract({left:x,top:y,width:w,height:h}).png().toBuffer();
  layers.push({input,left:layers.length*288,top:0});
}
await sharp({create:{width:288*layers.length,height:288,channels:4,background:'#00000000'}})
  .composite(layers).webp({quality:94}).toFile('public/characters/campaign-finishers-v1/xgod-grapple.webp');
