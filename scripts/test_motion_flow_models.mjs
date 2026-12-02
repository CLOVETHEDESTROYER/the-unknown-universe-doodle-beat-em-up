import assert from 'node:assert/strict';
import {build} from 'esbuild';
const compiled=await build({stdin:{contents:"export * from './gameplay/controlHintModel'; export * from './gameplay/elfFollowers'; export * from './gameplay/heroMotion';",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const {attackCapability,ControlHintModel,ElfFollowers,HeroMotion,MOTION_ASSETS}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
for(const device of ['keyboard','gamepad','touch']){
  for(const hero of ['xgod','killer_kai','zgod','killer_klause','ezra'])for(const equipment of ['hands','blaster','sword','frost','ember','storm']){
    const cap=attackCapability(hero,equipment,device);
    assert.equal(cap.charge,hero!=='killer_klause'&&(equipment==='blaster'||hero==='killer_kai'&&equipment==='hands'));
    if(!cap.charge)assert(!cap.primary.includes('CHARGE'));
    if(device==='touch')assert(!/SPACE|RT:|W:/.test(cap.primary));
  }
}
const context={hero:'ezra',equipment:'hands',device:'keyboard',level:1,x:100,now:0,attacks:0,shots:0,grenades:0,special:false,airborne:false,doubleJumps:0,slams:0,objective:false};
const hints=new ControlHintModel();assert(hints.update(context).text.includes('MELEE'));
assert.equal(hints.update({...context,now:1,attacks:1}),null,'A real melee use dismisses the fists tutorial');
assert(hints.update({...context,now:2,equipment:'blaster',attacks:1}).text.includes('CHARGE'),'Pickup updates the instruction');
assert.equal(hints.update({...context,now:3,objective:true,winch:{id:'bridge',x:900,y:285}}),null,'Encounter objective suppresses all tutorial prompts');
assert(hints.update({...context,now:4,level:3,winch:{id:'bridge',x:900,y:285}}).text.includes('STRIKE'),'Unarmed winch prompt teaches actual melee interaction');
const elves=new ElfFollowers();let pair=elves.update({now:0,delta:16,x:160,feet:480,vy:0,airborne:false,facing:1,cameraLeft:0,cameraWidth:1024});
assert(pair.every(e=>e.x>=72),'Both helpers fit the starting camera');assert(Math.abs(pair[0].x-pair[1].x)>=80);
pair=elves.update({now:16,delta:16,x:160,feet:480,vy:0,airborne:false,facing:-1,cameraLeft:0,cameraWidth:1024});
assert(Math.abs(pair[0].x-154)<35,'Turning does not teleport the helpers');
let distinct=false,airFrames=new Set();
for(let now=32;now<900;now+=16){
  pair=elves.update({now,delta:16,x:500,feet:now<600?350:480,vy:now<220?-300:now<400?0:300,airborne:now<600,facing:1,cameraLeft:0,cameraWidth:1024});
  if(pair[0].phase!==pair[1].phase||pair[0].frame!==pair[1].frame)distinct=true;
  for(const e of pair)if(e.phase==='air'||e.phase==='land')airFrames.add(e.frame);
}
assert(distinct,'Helpers have distinct delayed jump phases');assert(airFrames.size>=6,'Takeoff, airborne and landing poses are used');
const before=JSON.stringify(pair);pair=elves.update({now:896,delta:0,x:500,feet:480,vy:0,airborne:false,facing:1,cameraLeft:0,cameraWidth:1024});
assert.equal(JSON.stringify(pair),before,'Zero simulation delta freezes presentation');
elves.reset();pair=elves.update({now:1000,delta:16,x:5000,feet:480,vy:0,airborne:false,facing:1,cameraLeft:4800,cameraWidth:1024});assert(pair.every(p=>p.x>=4872),'Respawn resets into the new viewport');
const asset={hero:'killer_kai',family:'cannon',texture:'fixture',url:'',sourceHeight:420,baseline:600,cell:640,distancePerFrame:30,attachments:{},actions:{run:[0,1,2,3,4,5,6,7],idle:[12,13,14,15],jump:[8,9,10,11],start:[16,17],stop:[18,19],land:[20,21,22]}};
MOTION_ASSETS['killer_kai-cannon']=asset;
const motion=new HeroMotion(),state={hero:'killer_kai',equipment:'blaster',arm:false,aim:'forward',now:0,delta:16,grounded:true,vx:0,vy:0,facing:1,crouching:false,blocked:false,skidding:false,firing:false};
assert.equal(motion.select(state).action,'idle');assert.equal(motion.select({...state,now:16,vx:350,firing:true}).action,'start');
assert.equal(motion.select({...state,now:120,vx:350,firing:true}).action,'run','Firing keeps running legs');
assert.equal(motion.select({...state,now:140,grounded:false,vy:-400}).action,'jump');
assert.equal(motion.select({...state,now:300,grounded:false,vy:0}).frame,10,'Apex matches vertical motion');
assert.equal(motion.select({...state,now:500}).action,'land');
assert.equal(motion.select({...state,now:510,blocked:true}),null,'Damage/committed actions retain control');
assert.equal(motion.select({...state,now:520,crouching:true}),null,'Crouch is preserved');
motion.reset();assert.equal(motion.select({...state,now:1100,reducedMotion:true}).frame,12,'Reduced motion holds the breathing idle');
console.log('Motion/flow models passed: capability matrix, contextual priority, melee learning, elf following/jumps/pause/reset, pose transitions and overrides.');
