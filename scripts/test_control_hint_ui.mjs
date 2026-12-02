import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const origin=process.env.GAME_TEST_URL||'http://127.0.0.1:4191',out='output/control-hint-ui';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});let page;const errors=[],results=[];
const read=()=>page.evaluate(()=>typeof window.render_game_to_text==='function'?JSON.parse(window.render_game_to_text()):null);
async function wait(fn){const until=Date.now()+60000;while(Date.now()<until){assert.deepEqual(errors,[]);const s=await read();if(s&&fn(s))return s;await page.waitForTimeout(25)}throw Error('Timeout '+fn+' '+JSON.stringify(await read()))}
const shot=n=>page.screenshot({path:out+'/'+n+'.png'});
const canvasShot=async n=>{const data=await page.locator('canvas').evaluate(c=>c.toDataURL('image/png'));await fs.writeFile(out+'/'+n+'.png',Buffer.from(data.split(',')[1],'base64'));};
async function boot(hero='zgod',level=1,extra=''){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true,deviceScaleFactor:1});page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 await page.goto(`${origin}/?autostart=1&capture=1&unlockRoster=1&character=${hero}&level=${level}${extra}`);await wait(s=>s.player?.grounded);return ctx;
}
try{
 let ctx=await boot();await wait(s=>s.controlHint?.text.includes('HIT: MELEE'));await shot('touch-melee');
 await page.keyboard.press('Shift');await wait(s=>s.controlHint?.text.includes('SPACE / C: MELEE'));await shot('keyboard-melee');
 await page.keyboard.press('Space');await wait(s=>!s.controlHint?.visible);results.push('Actual melee dismisses the tutorial');
 await page.evaluate(()=>window.__unknownPlatformerSetLoadoutForTest('blaster'));await wait(s=>s.controlHint?.text.includes('CHARGE'));await shot('pickup-charge');
 await page.touchscreen.tap(700,300);await wait(s=>s.controlHint?.text.startsWith('FIRE:'));results.push('Pickup and touch/keyboard instructions refresh');
 await page.evaluate(()=>{
  const pad={id:'Motion QA standard pad',index:0,connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:i===6,value:i===6?1:0,touched:i===6}))};
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});const event=new Event('gamepadconnected');Object.defineProperty(event,'gamepad',{value:pad});window.dispatchEvent(event);
 });
 await wait(s=>s.controlHint?.text.startsWith('X / RT:'));await shot('gamepad-charge');results.push('Controller uses its existing button mappings');
 await page.evaluate(()=>{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]});window.dispatchEvent(new Event('gamepaddisconnected'))});
 await page.keyboard.press('Shift');
 await page.evaluate(()=>window.__unknownPlatformerSetPlayerPosition(2800,480));
 await wait(s=>s.routeEncounters.some(e=>e.objectiveVisible));assert.equal((await read()).controlHint.visible,false);await shot('objective-priority');await ctx.close();
 results.push('Encounter objective suppresses contextual instructions');
 ctx=await boot('zgod',3);await page.evaluate(()=>window.__unknownPlatformerSetLoadoutForTest('frost'));await wait(s=>s.controlHint?.text.includes('FROST SHOT'));assert(!(await read()).controlHint.text.includes('CHARGE'));await shot('frost-no-charge');await ctx.close();
 results.push('Later-level equipment changes show accurate noncharging instructions');
 ctx=await boot();await page.keyboard.press('Shift');await page.evaluate(()=>{window.__unknownPlatformerPrepareGateTest();window.__unknownPlatformerSetLoadoutForTest('hands');window.__unknownPlatformerSetPlayerPosition(3650,480)});
 await wait(s=>s.controlHint?.id?.startsWith('winch:'));assert((await read()).controlHint.text.includes('STRIKE'));await shot('unarmed-winch');await ctx.close();results.push('Mandatory bridge prompt supports the unarmed interaction');
 ctx=await boot('killer_klause',1,'&code=spirit%20of%20christmas');await wait(s=>s.selectedCharacter.invincible&&s.killerKlause.rainbow.visible);
 await page.evaluate(()=>window.__unknownPlatformerDamagePlayer(50));assert.equal((await read()).player.health,100,'Spirit remains invincible');
 await page.evaluate(()=>window.__unknownPlatformerSpecialTest({offsets:[]}));await page.keyboard.down('ArrowRight');await wait(s=>s.heroMotion?.action==='run');
 let s=await wait(s=>s.killerKlause.rainbow.source.startsWith('motion_killer_klause_launcher:'));assert.equal(s.killerKlause.rainbow.source.split(':')[0],'motion_killer_klause_launcher');await shot('spirit-running-stripes');await page.keyboard.up('ArrowRight');
 await page.evaluate(()=>window.__unknownPlatformerSetPlayerPosition(160,480));await wait(s=>s.player.grounded);await page.keyboard.press('z');await wait(s=>!s.player.grounded);await page.waitForTimeout(100);await page.keyboard.press('z');
 await wait(s=>s.movement.heroMobility.texture==='klause_flip');await page.keyboard.press('p');await wait(s=>s.mode==='paused');s=await read();assert(s.killerKlause.rainbow.visible);assert(s.killerKlause.rainbow.source.startsWith('klause_flip:'));await shot('spirit-flip-stripes');await canvasShot('spirit-flip-canvas');
 assert(!(await page.locator('.pause-dialog').innerText()).includes('Fire / Charge:'));assert(!(await page.locator('.pause-dialog').innerText()).includes('aim up/diagonal'));await ctx.close();
 results.push('Spirit rainbow follows trimmed run frames and the authored flip');
 ctx=await boot('xgod',4);await page.evaluate(()=>localStorage.setItem('unknownUniverse.wallet.v1',JSON.stringify({version:1,gold:0,receipts:[],pending:null,owned:['rooftop-shades','sunset-band','blue-kicks'],equipped:{face:'rooftop-shades',head:'sunset-band',outfit:'blue-kicks'}})));await page.reload();await wait(s=>s.player?.grounded);
 await page.evaluate(()=>{window.__unknownPlatformerSpecialTest({offsets:[]});window.__unknownPlatformerSetPlayerPosition(90,520)});
 await page.keyboard.down('w');await page.keyboard.down('ArrowRight');await wait(s=>s.player.texture==='motion_xgod_up_diag'&&s.wardrobe?.startsWith('motion_xgod_up_diag/'));await shot('wardrobe-moving-aim');await page.keyboard.up('ArrowRight');await page.keyboard.up('w');
 await page.keyboard.press('p');await wait(s=>s.mode==='paused');let wardrobe=(await read()).wardrobe;await page.waitForTimeout(180);assert.equal((await read()).wardrobe,wardrobe);await ctx.close();results.push('Owned wardrobe follows the new aimed sprite and freezes on pause');
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/results.json',JSON.stringify({passed:true,results,errors},null,2));console.log(JSON.stringify({passed:true,results,errors}));
}catch(e){await shot('failure').catch(()=>{});await fs.writeFile(out+'/failure.json',JSON.stringify({error:String(e),state:await read().catch(()=>null),results,errors},null,2));throw e;}finally{await browser.close()}
