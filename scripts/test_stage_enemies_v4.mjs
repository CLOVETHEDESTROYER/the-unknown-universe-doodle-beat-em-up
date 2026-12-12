import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, devices } from 'playwright';
import { preview } from 'vite';

const output = 'output/stage-enemies-v4';
await fs.mkdir(output, {recursive:true});
const port = Number(process.env.GAME_TEST_PORT ?? 4393);
const server = await preview({preview:{host:'127.0.0.1',port,strictPort:true},logLevel:'error'});
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const results = [];
const fixtures = [
  {level:1, kind:'hallmonitor', move:'ruler_sweep', encounter:'rapid_demo', floor:480, enterFloor:480, setupX:154, insideX:154, damage:9},
  {level:2, kind:'pallbearer', move:'coffin_charge', encounter:'crypt_courtyard', floor:480, enterFloor:436, setupX:115, insideX:244, damage:12},
  {level:3, kind:'slagvent', move:'pressure_jet', encounter:'smelter_line', floor:520, enterFloor:472, setupX:130, insideX:130, damage:13},
  {level:4, kind:'sporecap', move:'spore_bloom', encounter:'ruined_courtyard', floor:520, enterFloor:472, setupX:155, insideX:155, damage:10},
  {level:6, kind:'phasejackal', move:'phase_ambush', encounter:'outer_breach', floor:520, enterFloor:468, setupX:145, insideX:160, damage:11},
];
const wanted = process.env.STAGE_ENEMY_LEVELS?.split(',').map(Number) ?? [1,2,3,4,5,6];

async function open(level) {
  const page = await browser.newPage(level===4 ? {...devices['iPhone 13 landscape'],deviceScaleFactor:1} : {viewport:{width:1280,height:720}});
  const errors = [], assets = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response=>{
    if (response.url().startsWith(origin) && response.status()>=400) errors.push(response.url());
    if(response.url().includes('/enemies/stage-v4/'))assets.add(new URL(response.url()).pathname);
  });
  await page.route('https://fonts.googleapis.com/**', route=>route.fulfill({body:'',contentType:'text/css'}));
  await page.goto(`${origin}?autostart=1&level=${level}&character=xgod&capture=1&deterministic=1`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(level=>{
    try {const s=JSON.parse(window.render_game_to_text());return s.level===level&&(s.player?.grounded||s.flight?.phase==='boarding');} catch {return false;}
  },level,{timeout:60000});
  await page.getByRole('status',{name:'Loading game'}).waitFor({state:'hidden',timeout:60000});
  return {page,assets,errors,read:()=>page.evaluate(()=>JSON.parse(window.render_game_to_text())),
    step:ms=>page.evaluate(ms=>window.advanceTime(ms),ms),
    shot:name=>page.screenshot({path:`${output}/level-${level}-${name}.jpg`,quality:90})};
}

try {
  for(const f of fixtures.filter(f=>wanted.includes(f.level))){
    const {page,assets,errors,read,step,shot}=await open(f.level);
    const place=(x,y=f.floor)=>page.evaluate(({x,y})=>window.__unknownPlatformerSetPlayerPosition(x,y),{x,y});
    const early=await read();
    assert.deepEqual(early.failedAssets, []);
    assert.deepEqual([...assets].sort(),[`/enemies/stage-v4/${f.kind}.json`,`/enemies/stage-v4/${f.kind}.webp`]);
    const encounter=early.routeEncounters.find(plan=>plan.id===f.encounter);
    assert(encounter, 'Missing encounter '+f.encounter);
    await place(encounter.entry+55,f.enterFloor); await step(760);
    const campaign=await read();
    assert(campaign.enemies.some(e=>e.kind===f.kind&&e.routeEncounter),`L${f.level}: actual campaign wave must spawn ${f.kind}`);

    const setup=async()=>{
      await place(f.setupX);
      await page.evaluate(kind=>window.__unknownPlatformerEnemyTest(kind,20),f.kind);
      for(let i=0;i<30;i++){
        await step(85);
        const s=await read();
        if(s.enemies[0]?.attackState==='tell')return s;
      }
      throw new Error(`L${f.level}: no ${f.kind} warning`);
    };
    const evaded=await setup();
    assert.equal(evaded.enemies[0].move,f.move);
    assert(evaded.enemies[0].warningVisible&&[8,9].includes(evaded.enemies[0].visualFrame));
    await shot('tell');
    const safe=f.kind==='slagvent'?f.insideX:f.kind==='sporecap'?40:100;
    await place(safe);
    if(f.kind==='slagvent')await page.keyboard.down('ArrowDown');
    await step(1700);
    if(f.kind==='slagvent')await page.keyboard.up('ArrowDown');
    const clear=await read();
    assert.equal(clear.player.health,evaded.player.health,`L${f.level}: leave the warning or duck the jet`);
    assert(clear.enemies[0].attacksCompleted>=1,`L${f.level}: attacked after the dodge`);

    const vulnerable=await setup();
    await place(f.insideX);
    let contact, active;
    for(let i=0;i<40;i++){
      await step(40);
      const s=await read(), foe=s.enemies[0];
      if(!active&&foe?.visualFrame===10){active=s;await shot('attack');}
      if(s.player.health<vulnerable.player.health){contact=s;break;}
    }
    assert(active,`L${f.level}: attack sprite should be visible`);
    assert(contact,`L${f.level}: warned attack should hurt a player who stays in its range`);
    assert.equal(vulnerable.player.health-contact.player.health,f.damage);
    const effect=await read();
    assert.deepEqual(effect.failedAssets, []);
    assert.deepEqual(errors, []);
    results.push({level:f.level,kind:f.kind,move:f.move,damage:f.damage,dodge:true});
    console.log(`Passed ${f.kind}`);
    await page.close();
  }
  if(wanted.includes(5)){
    const {page,assets,errors,read,step,shot}=await open(5);
    assert(assets.has('/enemies/stage-v4/tether.webp'));
    const equip=()=>page.evaluate(()=>{window.__unknownFlightEnemyTest('tether',8);window.__unknownFlightSetShipPosition(245,305);});
    await equip();
    let s;
    for(let i=0;i<40;i++){await step(100);s=await read();if(s.enemies.find(e=>e.kind==='tether')?.phase==='tell')break;}
    const tether=s.enemies.find(e=>e.kind==='tether');
    assert.equal(tether.phase,'tell');
    await shot('tell');
    const health=s.player.health;
    await page.evaluate(()=>window.__unknownFlightSetShipPosition(245,460));
    await step(980);s=await read();
    const bolts=s.projectiles.filter(p=>p.pattern==='pincer');
    assert.equal(bolts.length,2);
    assert(bolts[0].vy>0&&bolts[1].vy<0,'Pincer closes from two directions');
    assert.equal(s.enemies.find(e=>e.kind==='tether').aimY,tether.aimY,'Tell commits before evasive steering');
    await shot('attack');
    await step(1550);
    assert.equal((await read()).player.health,health);
    assert.deepEqual(errors,[]);
    results.push({level:5,kind:'tether',move:'pincer',dodge:true});
    console.log('Passed tether drone');
    await page.close();
  }
  await fs.writeFile(`${output}/results.json`,JSON.stringify(results,null,2));
} finally {await browser.close(); await new Promise(resolve=>server.httpServer.close(resolve));}
