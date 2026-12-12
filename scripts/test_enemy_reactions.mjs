import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { preview } from 'vite';

// Run after npm run build. A supplied GAME_TEST_URL can also point to a running instance.
const output = 'output/enemy-reactions';
await fs.mkdir(output, {recursive:true});
const rosters = {
  1: ['walker','dasher','giant','alien','spider','bumper','tagger','hallmonitor'],
  2: ['walker','ghost','terror','bellkeeper','pallbearer'],
  3: ['walker','boiler','slagvent'],
  4: ['walker','mantis','sporecap'],
  6: ['walker','cosmic','mimic','phasejackal'],
};
const server = process.env.GAME_TEST_URL ? null : await preview({
  preview:{host:'127.0.0.1',port:Number(process.env.GAME_TEST_PORT ?? 4506),strictPort:true},
  logLevel:'error',
});
const origin = process.env.GAME_TEST_URL || server.resolvedUrls.local[0];
const browser = await (process.env.GAME_TEST_BROWSER==='webkit' ? webkit : chromium).launch();
const page = await browser.newPage({viewport:{width:1280,height:720}});
const errors = [], evidence = [];
page.on('pageerror',error => errors.push(error.message));
await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({body:'',contentType:'text/css'}));
const read = () => page.evaluate(()=>JSON.parse(window.render_game_to_text()));
const step = ms => page.evaluate(ms=>window.advanceTime(ms),ms);

async function boot(level) {
  await page.goto(new URL(`?autostart=1&character=xgod&capture=1&deterministic=1&renderer=canvas&level=${level}`,origin).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(level=>{
    try {const state=JSON.parse(window.render_game_to_text());return state.level===level&&state.player?.grounded;} catch {return false;}
  },level,{timeout:90000});
  await step(0);
  await page.evaluate(()=>{
    window.__unknownPlatformerSetLoadoutForTest('hands');
    // Observe actual draws. An enemy's physics sprite keeps its own texture while
    // the wince is a separate image. Phaser's decoded images have blob URLs.
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    window.reactions=[];
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args) {
      if (this.canvas.isConnected && image.width===image.height*3 && args[2]===image.height) {
        const {a,b,c,d,f}=this.getTransform();
        window.reactions.push({image,srcX:args[0],size:image.height,
          width:Math.hypot(a,b)*args[6],height:Math.hypot(c,d)*args[7],feet:f});
      }
      return draw.call(this,image,...args);
    };
  });
}

async function check(level,kind) {
  const label=`L${level} ${kind}`;
  const asset=kind==='walker' ? level===1?'grunt':'grunt-'+level : kind;
  await page.evaluate(({level,kind})=>{
    window.__unknownPlatformerSetPlayerPosition(160,level<=2?480:520);
    window.__unknownPlatformerSpecialTest({kind,offsets:[88],hp:30,stationary:true,clearProps:true});
    window.reactions=[];
  },{level,kind});
  await step(120);
  const before=await read();
  assert.equal(before.enemies[0]?.kind,kind,label);
  await page.keyboard.down('Space');
  await step(32);
  await page.keyboard.up('Space');
  await step(165);
  const hit=await read(), foe=hit.enemies[0];
  assert(foe?.hp>0 && foe.hp<30,`${label} did not take one nonlethal hit`);
  assert(foe.flinching,`${label} missing hurt pose`);
  const pose=await page.evaluate(async asset=>{
    const last=window.reactions.at(-1);
    if (!last) return null;
    const {image,...geometry}=last;
    const expected=new Image();
    expected.src='/enemies/reactions-v1/'+asset+'.webp';
    await expected.decode();
    const canvas=document.createElement('canvas');
    const pixels=img=>{
      canvas.width=img.width;
      canvas.height=img.height;
      canvas.getContext('2d').drawImage(img,0,0);
      return canvas.toDataURL();
    };
    window.reactions=[];
    return {...geometry,matches:pixels(image)===pixels(expected)};
  },asset);
  assert(pose?.matches,`${label} wrong sheet`);
  assert.equal(pose.srcX,0,`${label} expected the first frame`);
  const size=Math.max(before.enemies[0].bodyHeight,before.enemies[0].bodyWidth);
  assert(pose.width>size*.75 && pose.width<size*1.6 && pose.height>size*.7 && pose.height<size*1.6,
    `${label} size ${pose.width}x${pose.height} for ${size}`);
  assert(Math.abs(pose.feet-foe.bodyBottom)<5,`${label} feet ${pose.feet} vs ${foe.bodyBottom}`);
  await page.screenshot({path:`${output}/${asset}.png`});
  await step(720);
  const recovered=await read(), after=recovered.enemies[0];
  assert.equal(after?.flinching,false,`${label} did not recover`);
  assert.equal(after.hp,foe.hp,`${label} duplicate hit`);
  assert.equal(after.bodyWidth,before.enemies[0].bodyWidth,`${label} changed body width`);
  assert.equal(after.bodyHeight,before.enemies[0].bodyHeight,`${label} changed body height`);
  assert.equal(recovered.progress.monstersDefeated,before.progress.monstersDefeated,label);
  await page.evaluate(()=>{window.reactions=[];});
  await step(40);
  assert.equal(await page.evaluate(()=>window.reactions.length),0,`${label} stale hurt image`);
  evidence.push({level,kind,asset,pose});
}

try {
  for (const [key,kinds] of Object.entries(rosters)) {
    const level=Number(key);
    await boot(level);
    for (const kind of kinds) await check(level,kind);
    assert.deepEqual((await read()).failedAssets,[]);
    assert.deepEqual(errors,[]);
    console.log(`Passed level ${level}, ${kinds.join(', ')}`);
  }
  await fs.writeFile(output+'/results.json',JSON.stringify(evidence,null,2));
} catch (error) {
  await fs.writeFile(output+'/failure.json',JSON.stringify({errors,error:String(error),state:await read().catch(()=>null),evidence},null,2));
  throw error;
} finally {
  await browser.close();
  server?.httpServer.close();
}
