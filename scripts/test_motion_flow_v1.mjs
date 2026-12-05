import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const origin=process.env.GAME_TEST_URL||'http://127.0.0.1:4191';
const engine=process.env.GAME_TEST_BROWSER||'chromium';
const out='output/motion-flow-v1/'+engine;await fs.mkdir(out,{recursive:true});
const browser=await ({chromium,webkit})[engine].launch({headless:true});
const errors=[],results=[];let page;
const read=()=>page.evaluate(()=>typeof window.render_game_to_text==='function'?JSON.parse(window.render_game_to_text()):null);
async function wait(fn,timeout=45000){const until=Date.now()+timeout;while(Date.now()<until){assert.deepEqual(errors,[]);const s=await read();if(s&&fn(s))return s;await page.waitForTimeout(25);}throw Error('Timeout '+fn+'; '+JSON.stringify(await read()));}
async function fresh(extra={}){
 const context=await browser.newContext({...engine==='webkit'?devices['iPad Pro 11 landscape']:{viewport:{width:1280,height:800}},deviceScaleFactor:1,...extra});
 page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 page.on('console',m=>{if(/Texture.*not found|Missing.*frame|No animation/.test(m.text()))errors.push(m.text())});
 return context;
}
async function boot(hero,extra=''){
 await page.goto(`${origin}/?autostart=1&capture=1&unlockRoster=1&character=${hero}&level=4${extra}`);
 await wait(s=>s.player?.grounded);assert.equal((await read()).selectedCharacter.id,hero);
 await page.evaluate(()=>{window.__unknownPlatformerSpecialTest({offsets:[]});window.__unknownPlatformerSetPlayerPosition(90,520)});
 await wait(s=>s.player.grounded);
}
async function sample(ms=1700){return page.evaluate(ms=>new Promise(resolve=>{
 const start=performance.now(),frames=[];
 const tick=()=>{const s=JSON.parse(window.render_game_to_text());frames.push({player:s.player,motion:s.heroMotion,mobility:s.movement?.heroMobility,helpers:s.killerKlause?.helpers,shots:s.weapon.shotsFired,aim:s.aimMode});if(s.player.x>780)window.__unknownPlatformerSetPlayerPosition(90,520);if(performance.now()-start<ms)requestAnimationFrame(tick);else resolve(frames)};requestAnimationFrame(tick);
}),ms);}
async function shot(name){await page.screenshot({path:out+'/'+name+'.png'});}
try{
 for(const hero of process.env.MOTION_HEROES?.split(',')||['xgod','killer_kai','zgod','killer_klause','ezra']){
  const context=await fresh();await boot(hero);let s=await read();
  const bodyHeight=hero==='zgod'?76:108;
  assert.equal(s.player.bodyHeight,bodyHeight);assert.deepEqual(s.failedAssets,[]);
  if(hero==='killer_klause')assert(s.killerKlause.helpers.avatars.every(a=>a.visible&&a.x>=72),'Both elves visible at the initial screen edge');
  await shot(hero+'-idle');
  await page.keyboard.down('ArrowRight');const running=await sample(3100);await page.keyboard.up('ArrowRight');
  await fs.writeFile(out+'/'+hero+'-running.json',JSON.stringify(running,null,2));
  assert(running.some(f=>f.player.velocityX>200));assert(running.every(f=>f.player.bodyHeight===bodyHeight));
  if(['killer_kai','killer_klause'].includes(hero))assert(running.some(f=>f.motion?.action==='run'),'New authored run is used');
  const stopped=await sample(650);assert(stopped.some(f=>f.motion?.action==='stop'),'Stop transition is exercised');
  await shot(hero+'-stopped');
  await page.evaluate(()=>window.__unknownPlatformerSetPlayerPosition(90,520));
  await page.keyboard.down('ArrowRight');await page.keyboard.down('c');const firing=await sample(2200);await page.keyboard.up('c');await page.keyboard.up('ArrowRight');
  if(['xgod','killer_kai','killer_klause'].includes(hero))assert(firing.at(-1).shots>firing[0].shots,'Moving shots still fire');
  if(hero==='killer_kai')assert(firing.filter(f=>f.player.velocityX>100).every(f=>!f.player.texture.startsWith('kai_combat')),'No planted cannon recoil during a run');
  await page.waitForTimeout(1100);await wait(s=>!s.killerKlause?.active&&!s.killerKlause?.fireQueued);
  await page.evaluate(()=>window.__unknownPlatformerSetPlayerPosition(160,520));await wait(s=>s.player.grounded);
  await page.keyboard.press('z');await wait(s=>!s.player.grounded);await page.waitForTimeout(100);await page.keyboard.press('z');
  const airborne=await sample(1900);await fs.writeFile(out+'/'+hero+'-airborne.json',JSON.stringify(airborne,null,2));assert(airborne.some(f=>f.mobility?.doubleJumps===1));
  if(hero==='killer_klause'){
   assert(airborne.some(f=>f.mobility?.texture==='klause_flip'),'The authored flip remains active');
   assert(airborne.some(f=>f.mobility?.texture==='motion_killer_klause_launcher'),'Flip transition uses its new drawings');
   assert(airborne.some(f=>f.helpers.avatars[0].frame!==f.helpers.avatars[1].frame),'Elves have independently phased jump poses');
   await page.evaluate(()=>window.__unknownPlatformerSetPlayerPosition(90,520));await page.keyboard.press('ArrowLeft',{delay:50});await page.waitForTimeout(250);
   s=await read();assert(s.killerKlause.helpers.avatars.every(a=>a.x>=72));await shot(hero+'-helpers-left-edge');
  }
  if(hero!=='killer_klause')for(const power of ['hands','blaster','sword','frost','ember','storm']){
   await page.evaluate(k=>window.__unknownPlatformerSetLoadoutForTest(k),power);
   await wait(s=>s.player.grounded&&!s.celebration?.active);await page.waitForTimeout(220);s=await read();
   assert.equal(s.equipment.active,power);assert.equal(s.player.bodyHeight,bodyHeight);
   if(['ezra','zgod'].includes(hero)){
    s=await wait(s=>s.heroMotion?.action==='idle'&&s.player.texture===s.heroMotion.texture);
    assert(s.heroMotion?.action==='idle',`${hero}/${power} uses the breathing idle`);
   }
   await shot(hero+'-'+power);
   if(power==='frost'){
    await page.keyboard.down('ArrowRight');await page.keyboard.down('c');const frost=await sample(1400);await page.keyboard.up('c');await page.keyboard.up('ArrowRight');
    assert(frost.filter(f=>f.player.grounded&&f.player.velocityX>100).every(f=>!/_attack$/.test(f.player.texture)),'Frost firing preserves moving legs');
   }
  }
  if(hero==='xgod'){
   await page.evaluate(()=>window.__unknownPlatformerSetLoadoutForTest('blaster'));await page.waitForTimeout(400);
   await page.keyboard.down('w');await page.keyboard.down('ArrowRight');const aim=await sample(1600);await page.keyboard.up('ArrowRight');await page.keyboard.up('w');
   assert(aim.some(f=>f.motion?.texture==='motion_xgod_up_diag'&&f.motion.action==='run'),'Moving diagonal aiming uses real running sprites');await shot('xgod-moving-aim');
  }
  await wait(s=>s.player.grounded);await page.keyboard.press('p');await wait(s=>s.mode==='paused');const frozen=await read();await page.waitForTimeout(250);s=await read();
  assert.deepEqual(s.player,frozen.player);assert.deepEqual(s.killerKlause?.helpers,frozen.killerKlause?.helpers);await page.keyboard.press('p');await wait(s=>s.mode==='platforming');
  s=await read();assert.deepEqual(s.failedAssets,[]);results.push({hero,run:true,firing:true,doubleJump:true,pause:true,bodyHeight,poses:[...new Set([...running,...airborne].map(f=>f.motion?.texture||f.mobility?.texture||f.player.texture))]});
  await context.close();console.log('PASS',engine,hero);
 }
 // Normal title/intro path and actual decoded Christmas panels on iPad WebKit.
 if(engine==='webkit'){
  for(const device of ['iPad Pro 11','iPad Pro 11 landscape']){
   const context=await fresh(devices[device]);await page.goto(origin+'/?capture=1&unlockRoster=1');await page.getByRole('button',{name:'Start game',exact:true}).click();await page.locator('[data-character-id="killer_klause"]').click();
   for(let index=0;index<12;index++){
    await page.waitForFunction(i=>{const s=JSON.parse(window.render_game_to_text());return s.mode==='campaign-story'&&s.index===i&&!s.busy&&s.image.loaded&&!s.image.error},index);
    assert(await page.locator('.campaign-story-art img').evaluate(img=>img.complete&&img.naturalWidth>0));
    if(index===0||index===11)await shot(device.replaceAll(' ','-')+'-christmas-'+index);
    if(index<11)await page.getByRole('button',{name:'Next story image',exact:true}).click();
   }
   await context.close();results.push({device,christmasImages:12});
  }
 }
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/results.json',JSON.stringify({passed:true,engine,results,errors},null,2));
}catch(error){await shot('failure').catch(()=>{});await fs.writeFile(out+'/failure.json',JSON.stringify({error:String(error),state:await read().catch(()=>null),results,errors},null,2));throw error;}finally{await browser.close()}
