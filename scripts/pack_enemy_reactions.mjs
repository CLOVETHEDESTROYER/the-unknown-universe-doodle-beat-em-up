import sharp from 'sharp';
import {mkdirSync} from 'node:fs';

const folder='public/enemies/reactions-v1';
mkdirSync(folder,{recursive:true});
const sheets=[
  ['grunt','giant','dasher','terror'],
  ['spider','bumper','tagger','bellkeeper'],
  ['boiler','mantis','mimic','alien'],
  ['ghost','cosmic','grunt-2','grunt-3'],
  ['grunt-4','grunt-6'],
  ['hallmonitor','pallbearer','slagvent'],
  ['sporecap','phasejackal'],
];
const cell=216;
for (const [i,names] of sheets.entries()){
  const path='art/enemy-reactions-v1/'+i+'.png';

  const {data,info:{width,height}}=await sharp(path).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  // Find transparent gutters near each nominal cell edge.
  function split(horizontal,count){
    const length=horizontal?width:height;
    const density=new Uint32Array(length);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++)
      if(data[(y*width+x)*4+3]>75)density[horizontal?x:y]++;
    const edges=[0];
    for(let n=1;n<count;n++){
      const mid=Math.round(n*length/count);
      let best=mid;
      for(let p=mid-48;p<=mid+48;p++){
        if(density[p]*100+Math.abs(mid-p)<density[best]*100+Math.abs(mid-best))best=p;
      }
      edges.push(best);
    }
    return [...edges,length];
  }
  const rows=split(false,names.length), cols=split(true,3);
  console.log(i,cols,rows);
  for(const [row,name] of names.entries()){
    const layers=[];
    for(let col=0;col<3;col++){
      let l=width,t=height,r=0,b=0;
      for(let y=rows[row];y<rows[row+1];y++)for(let x=cols[col];x<cols[col+1];x++){
        if(data[(y*width+x)*4+3]<100)continue;
        l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
      }
      const frame=await sharp(path).extract({left:l,top:t,width:r-l+1,height:b-t+1})
        .resize(202,202,{fit:'inside'}).png().toBuffer({resolveWithObject:true});
      layers.push({input:frame.data,left:col*cell+Math.floor((cell-frame.info.width)/2),
        top:col===0?209-frame.info.height:Math.floor((cell-frame.info.height)/2)});
    }
    await sharp({create:{width:cell*3,height:cell,channels:4,background:'#00000000'}})
      .composite(layers).webp({quality:78,effort:5}).toFile(folder+'/'+name+'.webp');
  }
}

// Use the original atlas JSON and lossless alpha, with lighter RGB delivery copies.
const compact='public/enemies/compact-v1';
mkdirSync(compact,{recursive:true});
for(const name of ['grunt','giant','spider','alien','dasher','tagger','bumper']){
  const group=['tagger','bumper'].includes(name)?'level-v3':'motion-v2';
  const file=name+'-0.webp';
  const original=sharp('public/enemies/'+group+'/'+file);
  const dest=compact+'/'+file;
  await original.clone().webp({quality:82,alphaQuality:100,effort:5}).toFile(dest);
  const alpha=source=>source.extractChannel('alpha').raw().toBuffer();
  if(!(await alpha(original)).equals(await alpha(sharp(dest))))throw Error('Alpha changed for '+file);
}
