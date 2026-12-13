import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';

const origin = process.env.GAME_TEST_URL || 'http://127.0.0.1:4432';
const out = 'output/campaign-finishers';
await fs.mkdir(out, { recursive:true });
const profile = process.env.FINISHER_DEVICE || 'Desktop Chrome';
const touch = profile !== 'Desktop Chrome';
const engine = /iPhone|iPad/.test(profile) ? webkit : chromium;
const browser = await engine.launch();
const page = await browser.newPage({ ...devices[profile], deviceScaleFactor:1 });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('https://fonts.googleapis.com/**', route => route.fulfill({body:'',contentType:'text/css'}));
const read = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const step = ms => page.evaluate(ms => window.advanceTime(ms), ms);
const button = key => page.locator(`button[data-touch-control="${key}"]`);
async function press(key, down) {
  if (!touch) return page.keyboard[down ? 'down' : 'up'](key === 'shoot' ? 'KeyC' : 'Space');
  await button(key).dispatchEvent(down ? 'pointerdown' : 'pointerup', {
    pointerId:1, pointerType:'touch', button:0, buttons:down ? 1 : 0,
  });
}
async function tap(key='attack', duration=32) {
  await press(key,true);
  await step(duration);
  await press(key,false);
}
async function boot(hero, reducedMotion='no-preference') {
  await page.emulateMedia({ reducedMotion });
  await page.goto(`${origin}/?autostart=1&capture=1&deterministic=1&level=1&unlockRoster=1&character=${hero}${hero==='killer_klause'?'&code=SantaKisComing':''}`,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(() => {
    try { return JSON.parse(window.render_game_to_text()).player?.grounded; } catch { return false; }
  }, {}, {timeout:90000});
  await step(0);
  assert.equal((await read()).selectedCharacter.id,hero);
}
async function enemies(options) {
  await page.evaluate(options => {
    window.__unknownPlatformerSetPlayerPosition(160,480);
    window.__unknownPlatformerSpecialTest({clearProps:true,stationary:true,...options});
  }, options);
  await step(120);
}
async function combo(hero, options, ending) {
  await enemies(options);
  if (options.offsets[0] < 0) {
    if(touch){
      const pad=page.locator('[data-touch-dpad]');
      const box=await pad.boundingBox();
      await pad.dispatchEvent('pointerdown',{pointerId:3,pointerType:'touch',button:0,buttons:1,clientX:box.x+box.width*.13,clientY:box.y+box.height*.5});
      await step(24);
      await pad.dispatchEvent('pointerup',{pointerId:3,pointerType:'touch',button:0,buttons:0});
    }else{
      await page.keyboard.down('ArrowLeft');await step(24);await page.keyboard.up('ArrowLeft');
    }
    await step(90);
  }
  const initial=await read();
  const klause=hero==='killer_klause';
  for(let index=0;index<3;index++){
    await tap();
    if (!index && hero==='xgod') {
      await step(165);
      assert((await read()).enemies.some(e=>e.flinching),'A surviving enemy shows its hurt drawing');
      await page.screenshot({path:`${out}/${profile}-hurt-${options.kind??'walker'}.png`});
      await step(220);
      assert(!(await read()).enemies.some(e=>e.flinching),'Hurt art clears before the next attack');
    } else await step(index===2 ? (klause?220:initial.equipment.active==='hands'&&hero==='xgod'?150:107) : klause?410:385);
    if (index<2) {
      const state=await read();
      assert.equal(state.campaignFinisher,null);
      if (hero==='xgod' && ending) {
        assert(state.holdingEnemy,JSON.stringify({index,attack:state.attack,targets:state.enemies}));
        assert.equal(state.player.bodyHeight,108);
        if (!index) await page.screenshot({path:`${out}/${profile}-${hero}-${options.kind??"walker"}-${ending}-hold.png`});
      }
    }
  }
  let grab=await read();
  if(!ending){
    assert.equal(grab.campaignFinisher,null);
    if (!options.testWallOffset) assert.equal(grab.weapon.shotsFired,initial.weapon.shotsFired);
    return;
  }
  assert.equal(grab.campaignFinisher?.ending,ending,JSON.stringify({effect:grab.campaignFinisher,attack:grab.attack,targets:grab.enemies.map(e=>({x:e.x,hp:e.hp,kind:e.kind})),hits:grab.kaiMeleeHits,klause:grab.killerKlause?.comboStage}));
  assert.equal(grab.campaignFinisher.phase,'grab');
  assert.equal(Number(grab.campaignFinisher.frame),0);
  assert(grab.campaignFinisher.reaction);
  assert.equal(grab.campaignFinisher.direction,Math.sign(options.offsets[0]));
  assert.equal(grab.progress.monstersDefeated,initial.progress.monstersDefeated+options.offsets.length);
  assert(grab.progress.score >= initial.progress.score + 150*options.offsets.length);
  const creditedScore = grab.progress.score;
  assert.equal(grab.weapon.shotsFired,initial.weapon.shotsFired);
  assert.match(grab.player.texture,/campaign_finisher_/);
  assert.equal(grab.player.velocityX,0);
  await page.screenshot({path:`${out}/${profile}-${hero}-${options.kind??"walker"}-${ending}-grab.png`});
  if (hero==='xgod') {
    await step(78);
    assert.equal(Number((await read()).player.frame),5);
    await step(87);
    assert.equal(Number((await read()).player.frame),2);
    await step(110);
  } else await step(143);
  const kick=await read();
  assert.equal(kick.campaignFinisher?.phase,'launch');
  if (hero==='xgod') assert.equal(Number(kick.player.frame),6);
  assert.match(kick.player.texture,/campaign_finisher_/);
  await page.screenshot({path:`${out}/${profile}-${hero}-${options.kind??"walker"}-${ending}-kick.png`});
  assert.equal(Number(kick.campaignFinisher.frame),1);
  await step(130);
  await page.screenshot({path:`${out}/${profile}-shock-${options.kind??'walker'}.png`});
  await step(135);
  const impact=await read();
  assert.equal(impact.campaignFinisher?.phase,'impact');
  assert.equal(impact.campaignFinisher.planted,false);
  await page.screenshot({path:`${out}/${profile}-${hero}-${options.kind??"walker"}-${ending}-impact.png`});
  if (ending==='slide') {
    assert.equal(Number(impact.campaignFinisher.frame),2);
    await step(415);
    const sliding=(await read()).campaignFinisher;
    assert(sliding.y > impact.campaignFinisher.y + 20);
    await page.screenshot({path:`${out}/${profile}-slide-${options.kind??'walker'}.png`});
  }
  await step(400);
  assert.equal((await read()).campaignFinisher,null);
  const finished = await read();
  assert.equal(finished.progress.monstersDefeated,initial.progress.monstersDefeated+options.offsets.length);
  assert.equal(finished.progress.score,creditedScore);
}
async function checkBlaster(closeMelee = false) {
  await step(450);
  await enemies({offsets:[88],hp:40});
  let before=await read();
  await press('attack',true);
  if (closeMelee) {
    await step(600);
    const close = await read();
    assert.equal(close.weapon.shotsFired,before.weapon.shotsFired,'Holding fire near an enemy uses melee');
    assert(close.enemies[0].hp < before.enemies[0].hp,'Holding fire lands close attacks');
    await press('attack',false);await step(55);
  } else {
  await step(115);
  assert.equal((await read()).weapon.shotsFired,before.weapon.shotsFired);
  await step(1550);
  const charging=await read();
  assert(charging.weapon.shotsFired>before.weapon.shotsFired);
  assert(charging.weapon.chargeReady);
  await press('attack',false);await step(55);
  assert((await read()).weapon.shotsFired>charging.weapon.shotsFired);
  }
  await enemies({offsets:[]});await step(450);
  before=await read();await tap();await step(60);
  assert((await read()).weapon.shotsFired>before.weapon.shotsFired);
  await step(70);await tap();await step(190);
  assert.equal((await read()).weapon.shotsFired,before.weapon.shotsFired+2,'Second ranged tap survives the cooldown');
}
try {
  await boot('xgod');
  await combo('xgod',{offsets:[100],stationary:false},'slide');
  await enemies({offsets:[121],kind:'hallmonitor',hp:5});
  const beforeRapid=await read();
  for(let i=0;i<3;i++) {await tap();await step(65);}
  await step(300);
  const rapid=await read();
  assert.equal(rapid.campaignFinisher?.reaction,'reaction_hallmonitor','Rapid taps at the far edge of melee must grab and launch');
  assert.equal(rapid.weapon.shotsFired,beforeRapid.weapon.shotsFired);
  if(!touch) {
    await page.keyboard.down('KeyQ');
    await page.keyboard.down('ArrowDown');
    await step(145);
    const locked=await read();
    assert.equal(locked.player.x,rapid.player.x);
    assert.equal(locked.player.bodyHeight,108);
    await page.keyboard.up('KeyQ');
    await page.keyboard.up('ArrowDown');
  }
  await step(1300);
  await combo('xgod',{offsets:[88],hp:12},null);
  assert.deepEqual((await read()).failedAssets,[]);
  await checkBlaster(true);
  await combo('xgod',{offsets:[-88],hp:4,kind:'giant'},'slide');
  if (!touch) {
    await boot('xgod','reduce');
    await page.evaluate(()=>window.__unknownPlatformerSetLoadoutForTest('hands'));
    await combo('xgod',{offsets:[88],hp:4},'lateral');
  }
  await boot('killer_kai');
  await combo('killer_kai',{offsets:[88],hp:4},'slide');
  await checkBlaster();
  await combo('killer_kai',{offsets:[88],hp:12},null);
  await boot('killer_klause');
  await combo('killer_klause',{offsets:[-120],hp:17,kind:'giant'},'slide');
  const shots=(await read()).weapon.shotsFired;
  await tap('shoot');await step(260);
  assert((await read()).weapon.shotsFired>shots);
  if (!touch) {
    await boot('killer_kai');
    await combo('killer_kai',{offsets:[78,101],hp:4},'slide');
    await combo('killer_kai',{offsets:[88],hp:4.2,shielded:true},'slide');
    const hitsBeforeWall = (await read()).kaiMeleeHits;
    await combo('killer_kai',{offsets:[88],hp:1,testWallOffset:48},null);
    assert.equal((await read()).kaiMeleeHits,hitsBeforeWall,'A solid wall blocks Kai melee contact');
    await boot('killer_kai','reduce');
    await combo('killer_kai',{offsets:[88],hp:4},'lateral');
  }
  assert.deepEqual((await read()).failedAssets,[]);
  assert.deepEqual(errors,[]);
  console.log(`PASS ${profile}: Kai tap/hold/charge, all three combos, Klause launcher, exact rewards and effect cleanup`);
} catch(error) {
  const state=await read().catch(()=>null);
  await fs.writeFile(`${out}/${profile}-failure.json`,JSON.stringify({state,error:String(error),errors},null,2));
  throw error;
} finally { await browser.close(); }
