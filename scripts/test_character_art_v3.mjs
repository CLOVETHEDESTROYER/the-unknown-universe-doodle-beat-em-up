import {chromium,webkit,devices} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const origin=process.env.GAME_TEST_URL||'http://127.0.0.1:4191',out='output/character-art-v3';
await fs.mkdir(out,{recursive:true});
const {cards}=JSON.parse(await fs.readFile('art/workshop-art-v3/generation.json','utf8'));
const key='unknownUniverse.wallet.v1',errors=[],results=[];
for(const [engine,profile] of [['chromium','Desktop Chrome'],['webkit','iPad Pro 11'],['webkit','iPhone 15']]){
 const browser=await ({chromium,webkit})[engine].launch({headless:true});
 const context=await browser.newContext({...devices[profile],deviceScaleFactor:1});const page=await context.newPage();
 const requests=[];page.on('request',r=>{if(r.url().includes('/workshop/crates-v2/cards/'))requests.push(r.url())});
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url())});
 await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 const label=engine+'-'+profile.replaceAll(' ','-'),shot=n=>page.screenshot({path:out+'/'+label+'-'+n+'.png'});
 try{
  await context.addInitScript(({key,cards})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:1,gold:1500,receipts:[],pending:null,owned:[],cards:['xgod-3d',...cards],equipped:{}}))},{key,cards:cards.map(c=>c.id)});
  await page.goto(origin);await page.getByLabel('Shop wallet',{exact:true}).click();await page.getByRole('button',{name:/^Character gallery/}).click();
  assert.equal(await page.locator('.collectible-card').count(),49);assert.equal(await page.locator('.collectible-card.is-owned').count(),17);
  await page.getByLabel('Series',{exact:true}).selectOption('Mythic Legends');assert.equal(await page.locator('.collectible-card').count(),11);
  await page.locator('.collectible-card img').first().evaluate(im=>im.decode());await shot('mythic-gallery');
  assert(requests.every(url=>url.includes('-poster.webp')),'The grid requests thumbnails instead of full illustrations');
  await page.getByLabel('Series',{exact:true}).selectOption('Winter Wonders');assert.equal(await page.locator('.collectible-card').count(),5);await shot('winter-gallery');
  await page.getByLabel('Series',{exact:true}).selectOption('all');await page.getByLabel('Character',{exact:true}).selectOption('xgod');
  assert.equal(await page.locator('.collectible-card').count(),10);assert.equal(await page.locator('.collectible-card.is-owned').count(),3);
  await page.getByLabel('Character',{exact:true}).selectOption('all');await page.getByLabel('Collected only',{exact:true}).check();assert.equal(await page.locator('.collectible-card').count(),17);
  for(const card of cards){
   const button=page.locator(`[data-card-id="${card.id}"]`),keyboardEntry=card===cards[0];
   if(keyboardEntry){await button.focus();await button.press('Enter')}else await button.click();
   const art=page.locator('.collectible-viewer>img');await art.evaluate(im=>im.decode());
   assert(await art.evaluate((im,id)=>im.naturalWidth===1024&&im.naturalHeight===1536&&im.src.endsWith('/'+id+'.webp'),card.id));
   assert.equal(await page.locator('.collectible-viewer').getAttribute('aria-label'),card.name);
   const box=await page.locator('.collectible-viewer').boundingBox(),size=page.viewportSize();assert(box.x>=0&&box.y>=0&&box.x+box.width<=size.width+1&&box.y+box.height<=size.height+1);
   if(['klause-aurora-watch','kai-ice-forge','xgod-dragonlight'].includes(card.id))await shot(card.id);
   await page.keyboard.press('Escape');assert.equal(await page.locator('.collectible-viewer').evaluate(d=>d.open),false);
   if(keyboardEntry)assert(await button.evaluate(b=>document.activeElement===b),'Keyboard entry restores focus; Safari pointer taps do not focus buttons');
  }
  if(engine==='webkit'){
   const v=page.viewportSize();await page.setViewportSize({width:v.height,height:v.width});await page.emulateMedia({reducedMotion:'reduce'});
   assert(await page.locator('.workshop').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.locator('[data-card-id="zgod-ice-dance"]').click();await page.locator('.collectible-viewer>img').evaluate(im=>im.decode());await shot('rotated-full-art');await page.keyboard.press('Escape');
  }
  await page.reload();await page.getByLabel('Shop wallet',{exact:true}).click();await page.getByRole('button',{name:/^Character gallery/}).click();assert.equal(await page.locator('.collectible-card.is-owned').count(),17);
  assert.deepEqual(errors,[]);results.push({engine,profile,fullIllustrations:16,galleryCards:49,thumbnailOnlyGrid:true,filters:true,ownershipPreserved:true,keyboardFocus:true});console.log('PASS',label);
 }catch(e){await shot('failure').catch(()=>{});await fs.writeFile(out+'/failure.json',JSON.stringify({error:String(e),engine,profile,errors,results},null,2));throw e;}finally{await browser.close()}
}
await fs.writeFile(out+'/results.json',JSON.stringify({passed:true,results,errors},null,2));
