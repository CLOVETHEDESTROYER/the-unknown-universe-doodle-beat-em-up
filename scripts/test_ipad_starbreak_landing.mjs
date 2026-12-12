import {webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const root = process.env.GAME_TEST_URL || 'http://127.0.0.1:4410';
const out='output/ipad-starbreak-landing';
await fs.mkdir(out,{recursive:true});
const browser=await webkit.launch();
const page=await browser.newPage(devices['iPad Pro 11 landscape']);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms);
const shot=name=>page.screenshot({path:out+'/'+name+'.png'});
async function pointer(control, type, pointerId, dx=0, dy=0){
  const box=await control.boundingBox();
  assert(box);
  await control.dispatchEvent(type,{
    pointerId,pointerType:'touch',isPrimary:pointerId===1,button:0,
    buttons:type==='pointerup'?0:1,clientX:box.x+box.width*(.5+dx),clientY:box.y+box.height*(.5+dy),
  });
}
const pad=page.locator('[data-touch-dpad]');
const attack=page.locator('button[data-touch-control="attack"]');
const jump=page.locator('button[data-touch-control="jump"]');
const visible=page.locator('[data-touch-visible="true"]');
try{
  await page.goto(root+'/?autostart=1&capture=1&level=5&flightFinale=1&character=zgod&unlockRoster=1&dinio=1&doghost=1&teleportc=1',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>{try{const s=JSON.parse(window.render_game_to_text());return s.engine==='flight'&&s.player&&s.flight.checkpoint>0;}catch{return false;}},{},{timeout:90000});
  await step(0);
  await visible.waitFor();
  await pointer(pad,'pointerdown',1,0,-.29);
  await pointer(attack,'pointerdown',2);
  await step(180);
  let s=await read();
  assert(s.touchControls.up && s.touchControls.attack);
  assert(s.player.velocityY < -200 && s.combat.shotsFired > 0);
  await shot('01-flight-touch');
  console.log('Flight D-pad and fire work on iPad WebKit');

  for(let i=0;i<760;i++){
    s=await read();
    if(s.flight.phase!=='flight')break;
    const boss=s.enemies.find(e=>e.kind==='pursuer');
    const target=boss?(boss.phase==='recover'?boss.y-45:boss.move==='barrage'&&['tell','attack'].includes(boss.phase)?boss.safeY:['tell','attack','charge'].includes(boss.phase)?boss.aimY<300?445:165:255):295;
    await pointer(pad,'pointermove',1,0,s.player.y>target+12?-.29:s.player.y<target-12?.29:0);
    await step(160);
  }
  s=await read();
  assert(s.flight.finaleDefeated);
  assert.equal(s.flight.phase,'landing');
  await pointer(pad,'pointermove',1,0,-.29);
  assert((await read()).touchControls.up && (await read()).touchControls.attack);
  await step(2900);
  assert.equal((await read()).flight.phase,'disembark');
  await shot('02-disembark');
  await step(2500);
  await page.getByRole('button',{name:/Visit Kai.s Workshop/}).tap();
  await page.getByRole('button',{name:/Continue story/}).tap();
  const nextStoryImage = page.getByRole('button', { name: 'Next story image', exact: true });
  while (await nextStoryImage.count()) await nextStoryImage.tap();
  await page.getByRole('button', { name: 'Enter Dread Planet', exact: true }).tap();
  await page.waitForFunction(()=>{try{const s=JSON.parse(window.render_game_to_text());return s.level===6&&s.player?.grounded;}catch{return false;}},{},{timeout:90000});
  await step(0);
  s=await read();
  assert.equal(s.mode,'platforming');
  assert(s.enemies.some(enemy=>enemy.bossId==='void_regent'));
  assert(!s.touchControls.up && !s.touchControls.attack && !s.touchControls.jump && !s.touchControls.right);
  assert.equal(s.touchControls.axisX,0);
  assert.equal(s.touchControls.axisY,0);
  assert(s.dinio.active&&s.doghost.active&&s.teleportationC.active);
  await visible.waitFor();
  await shot('03-level-six-ready');
  console.log('Results, workshop and story lead to Level 6 with held flight inputs cleared');

  await pointer(pad,'pointerdown',1,.29,0);
  await step(360);
  const moving=await read();
  assert(moving.touchControls.right && moving.player.x>s.player.x+45);
  await pointer(jump,'pointerdown',2);
  await step(150);
  const airborne=await read();
  assert(airborne.touchControls.jump && !airborne.player.grounded && airborne.player.bodyBottom<moving.player.bodyBottom-35);
  await pointer(jump,'pointerup',2);
  await pointer(attack,'pointerdown',3);
  await step(130);
  const attacking = await read();
  assert(attacking.touchControls.attack && attacking.weapon.shotsFired > airborne.weapon.shotsFired);
  await shot('04-level-six-touch-jump');
  await pointer(attack,'pointerup',3);
  await pointer(pad,'pointerup',1,.29,0);
  await step(550);
  const stopped=await read();
  assert(!stopped.touchControls.right&&!stopped.touchControls.attack&&!stopped.touchControls.jump);
  assert.equal(stopped.player.velocityX,0);
  assert.deepEqual(stopped.failedAssets,[]);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({level:6,walked:moving.player.x-s.player.x,jumped:moving.player.bodyBottom-airborne.player.bodyBottom,stopped:true,errors}));
}catch(error){
  const s=await read().catch(()=>null);
  await shot('failure').catch(()=>{});
  console.log({mode:s?.mode,phase:s?.flight?.phase,level:s?.level,errors,url:page.url()});
  throw error;
}finally{await browser.close();}
