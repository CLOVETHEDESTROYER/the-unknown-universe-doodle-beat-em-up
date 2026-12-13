import type Phaser from 'phaser';
import type { EnemyPlan, MovingPlatformPlan, PickupPlan, PlatformRect } from './platformerLevels';
import type { CrumblingPlatformPlan, TimedVentPlan } from './groundObstacles';

export const cityRoutes = [
  { name: 'WATER TOWER', tunnel: 'BOILER ROOM', entry: 3930, exit: 6560, street: 436 },
  { name: 'TRANSIT YARD', tunnel: 'SUBWAY', entry: 7820, exit: 11450, street: 480 },
  { name: 'CLOCKWORKS', tunnel: 'MAINTENANCE', entry: 16820, exit: 20200, street: 480 },
];

export const cityBottom = 2040;
export type CityRoute = typeof cityRoutes[number];

type Rider = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
type Patrol = (plan:EnemyPlan, surface:PlatformRect)=>Rider;

function subwayTrain(scene: Phaser.Scene, deck:(rect:PlatformRect)=>Phaser.GameObjects.Rectangle, patrol:Patrol) {
  if (!scene.textures.exists('subway-car')) return;
  const {entry,exit}=cityRoutes[1];
  const middle=(entry+exit)/2;
  const length=4*738-6;
  const tracks=[
    {floor:1200, start:entry-310, end:middle+100, boarding:entry},
    {floor:1840, start:middle-590, end:exit-65, boarding:middle-300},
  ].map(({floor,start,end,boarding})=>{
    const cars=scene.add.container(boarding+850,0).setDepth(.5).setVisible(false);
    const y=floor-148;
    for(let i=0;i<4;i++){
      const car=scene.add.image(-i*738,floor-4,'subway-car').setOrigin(1,1);
      car.setDisplaySize(732,160).setTint(0xa8c5cc);
      cars.add(car);
    }
    // Only expose roof inside the station. The train passes through the tunnel walls.
    const roof=deck({x:start,y,w:1,h:12,support:'none'});
    roof.setVisible(false);
    const body=roof.body as Phaser.Physics.Arcade.StaticBody;
    body.enable=false;
    let guard:Rider|undefined;
    let boarded=false;
    let arrived=false;
    return (delta:number, visible:boolean, player:Rider)=>{
      if(!visible) arrived=false;
      else if(floor===1200 || player.body.bottom>1520) arrived=true;
      visible=visible && arrived;
      cars.setVisible(visible);
      if(!visible){
        body.enable=false;
        if(guard?.active)guard.disableBody(true,true);
        return;
      }
      const dx=delta*.32;
      const feet=player.body;
      if(body.enable && feet.velocity.y>=0 && Math.abs(feet.bottom-y)<3 &&
          feet.right>body.left && feet.left<body.right && feet.center.x<end){
        player.x+=Math.min(dx,end-feet.center.x);
      }
      cars.x+=dx;
      if(cars.x-length>end+900) cars.x=start-850;
      const left=Math.max(start,cars.x-length);
      const right=Math.min(end,cars.x);
      body.enable=right>left;
      if(body.enable){
        roof.setPosition((left+right)/2,y+6).setDisplaySize(right-left,12);
        body.updateFromGameObject();
      }
      // One encounter per track. Defeated guards stay defeated on later passes.
      const center=cars.x-535;
      if(!boarded && center>=start+150 && center<end-150){
        boarded=true;
        guard=patrol({kind:'walker',x:center,y,left:center-130,right:center+130},
          {x:left,y,w:right-left,h:12,support:'none'});
      }
      if(!guard?.scene || !guard.body)return;
      if(center>end-80){
        guard.destroy();
        guard=undefined;
        return;
      }
      if(!guard.active)guard.enableBody(true,center,y,true,true);
      guard.setData('left',center-130).setData('right',Math.min(end-40,center+130)).setData('spawnX',center);
      guard.x+=dx;
    };
  });
  return (delta:number,visible:boolean,player:Rider)=>tracks.forEach(move=>move(delta,visible,player));
}
function building(scene:Phaser.Scene, surface:PlatformRect, base:number, variant:number){
  const key='roof-front-'+variant;
  if(!scene.textures.exists(key))return;
  const {x,y,w}=surface;
  const height=base-y-20;
  const image=scene.add.image(x-4,y+20,key).setOrigin(0).setDepth(-.5);
  const scale=(w+8)/image.width;
  image.setScale(scale,Math.max(scale,height/image.height));
  if(height<image.displayHeight)image.setCrop(0,0,image.width,Math.ceil(height/scale));
  image.setTint(0xc8cedc);
}
export const graveyardRoutes: CityRoute[] = [
  { name:'IVY MAUSOLEUM', tunnel:'IVY CRYPT', entry:1590, exit:2710, street:480 },
  { name:'LANTERN RIDGE', tunnel:'OSSUARY', entry:8370, exit:9930, street:504 },
  { name:'BELL TOWER', tunnel:'BELLKEEPER VAULT', entry:16440, exit:17610, street:480 },
];

export function buildCityRoutes(scene: Phaser.Scene, deck: (rect: PlatformRect) => Phaser.GameObjects.Rectangle,
  pickup: (point: PickupPlan) => void, patrol: Patrol,
  obstacles: { crumble: (plan:CrumblingPlatformPlan)=>void; lift:(plan:MovingPlatformPlan)=>void; vent:(plan:TimedVentPlan)=>void },
  graveyard = false) {
  const art = scene.add.graphics().setDepth(-1);
  const sign = (x:number,y:number,text:string,color='#fff0a1') =>
    scene.add.text(x,y,text,{fontFamily:'Gochi Hand, sans-serif',fontSize:'22px',color,
      backgroundColor:'#14263b',padding:{x:10,y:5},stroke:'#152136',strokeThickness:2})
      .setOrigin(.5).setDepth(6);
  const coin = (x:number,y:number) => pickup({kind:'coin',x,y:y-56});
  for (const [index,route] of (graveyard?graveyardRoutes:cityRoutes).entries()) {
    const {entry,exit,name,tunnel}=route;
    const left=entry-320, right=exit+100;
    const middle=Math.round((entry+exit)/2);
    // Short ascending hops, a high crossing, then a staggered descent.
    const heights=graveyard?[350,215,80,-55,40,160,270]:[350,215,80,-55,-190,-325,-460];
    const count=Math.floor((exit-entry)/220);
    for(let i=0;i<count;i++){
      const x=entry+i*220;
      const clockDescent = index===2 && i>=10;
      const y=clockDescent ? -460+(i-10)*112
        : heights[i] ?? (i>=count-3 ? -460+(i-count+4)*165 : -460-(i%2)*90);
      const w=clockDescent||graveyard&&i>=3?218:i<6?184:i===7||i===8?196:166;
      const surface: PlatformRect={x,y,w,h:32,support:'none'};
      const obstacleIndex = graveyard?2:index===0?8:9;
      if(i===obstacleIndex && index===0) obstacles.crumble({...surface,crumbleMs:900});
      else if(i===obstacleIndex && index===1) obstacles.lift({...surface,x:x-30,w:226,axis:'x',travel:28,period:3200,phase:.25});
      else deck(surface);
      if(i===obstacleIndex && index===2) obstacles.vent({x:x+w/2,y,w:48,height:100,phase:.35});
      if(i===obstacleIndex-1) sign(x+w/2,y-112,
        (graveyard?['FRAGILE GRAVESTONES','FUNERAL LIFT','WATCH THE CRYPT VENT']:['CRACKED DECK','MOVING CRANE PLATFORM','WATCH THE STEAM'])[index]);
      const firstPatrol = graveyard?4:index===1?10:7;
      if(i===firstPatrol || !graveyard && i===(index===2?count-1:count-2)){
        const kind = graveyard ? (['ghost','pallbearer','bellkeeper'] as const)[index]
          : i===firstPatrol ? (['walker','dasher','bumper'] as const)[index]
          : (['dasher','tagger','giant'] as const)[index];
        patrol({kind,x:x+w-45,y,left:x+70,right:x+w-22},surface);
      }
      if(i!==obstacleIndex || index===2){
        building(scene,surface,route.street,graveyard?Number(i===3||index===2&&i===4):(i+index)%2);
      }
      coin(x+w/2,y);
      if(i===(graveyard?3:6)){
        sign(x-120,y-92,name);
        pickup({kind:'heart',x:x+145,y:y-60});
      }
    }
    if(graveyard){
      const landing={x:exit-105,y:route.street-98,w:170,h:32};
      deck(landing);
      building(scene,landing,route.street,0);
      coin(exit-22,route.street-98);
    }
    if(!graveyard){
    const tower=entry+1380;
    art.fillStyle(0x28344c,.8).fillRect(tower-62,-410,124,860);
    for(let y=-395;y<390;y+=96){
      art.lineStyle(5,0x987350).strokeRect(tower-58,y,116,94)
        .lineBetween(tower-58,y,tower+58,y+94).lineBetween(tower+58,y,tower-58,y+94);
    }
    const landmarkKey='city-route-landmark-'+index;
    if(scene.textures.exists(landmarkKey)){
      scene.add.image(tower,-575,landmarkKey).setOrigin(.5,0)
        .setDisplaySize(index===1?820:420,780).setDepth(0);
    }else if(index===0){
      art.fillStyle(0x984d37).fillRoundedRect(tower-105,-397,210,210,18);
      for(let y=-375;y<-185;y+=55)art.fillStyle(0x342d39).fillRect(tower-110,y,220,10);
    }else if(index===1){
      art.fillStyle(0xe5a332).fillRect(tower-320,-400,870,24);
      for(const offset of [300,480])art.lineStyle(5,0x232b38).lineBetween(tower+offset,-380,tower+offset,-40);
      art.fillStyle(0xe5a332).fillRect(tower+270,-40,240,18);
    }else{
      art.fillStyle(0x392b35).fillCircle(tower,-260,125).fillStyle(0xffda86).fillCircle(tower,-260,112);
      for(let i=0;i<12;i++)art.fillStyle(0x422e36).fillCircle(tower+98*Math.cos(i*Math.PI/6),-260+98*Math.sin(i*Math.PI/6),6);
      art.lineStyle(10,0x422e36).lineBetween(tower,-260,tower,-333).lineBetween(tower,-260,tower+60,-237);
    }
    }
    if(graveyard) sign(entry,route.street-49,'↓  ?', '#a4dfb4');
    else sign(entry,439,'↓  '+tunnel,'#8ff6ff');
    sign(entry-105,285,'↗  '+name);
    art.fillStyle(0x172633).fillRect(entry-77,467,154,13);
    for(let x=entry-70;x<entry+72;x+=18)art.fillStyle(0x89f5f5).fillRect(x,468,8,10);
    const subway=!graveyard && index===1;
    const light = [0xffb969,0x96fff5,0xdaaaff][index];
    art.fillStyle(0x112033).fillRect(left-1100,subway?700:890,right-left+2200,1200);
    for(let y=subway?880:1200;y<=1840;y+=320){
      const wallKey=(graveyard?'graveyard-route-wall-':'city-route-wall-')+index;
      if(scene.textures.exists(wallKey)){
        for(let x=left,tile=0;x<right;x+=1000,tile++){
          const width=Math.min(1000,right-x);
          const wall=scene.add.image(x,y-320,wallKey).setOrigin(0).setDepth(0);
          wall.setCrop(tile%2?1000-width:0,0,width,320).setFlipX(tile%2===1);
        }
      }
      for(let x=left;x<right;x+=240){
        art.fillStyle(0x23394d).fillRoundedRect(x,y-297,225,283,16);
        art.lineStyle(7,0x496679).strokeRoundedRect(x+24,y-237,174,166,30);
        art.fillStyle(0x142639).fillRoundedRect(x+30,y-231,162,154,24);
        if(index===0){
          art.lineStyle(14,0x97583f).strokeRoundedRect(x+40,y-218,140,125,28);
          art.lineStyle(5,light).strokeCircle(x+110,y-158,32);
        }else if(index===2){
          art.lineStyle(9,0x74688d).strokeCircle(x+110,y-155,58);
          for(let i=0;i<8;i++){
            const dx=Math.cos(i*Math.PI/4),dy=Math.sin(i*Math.PI/4);
            art.lineBetween(x+110,y-155,x+110+dx*70,y-155+dy*70);
          }
        }
        art.fillStyle(light,.12).fillTriangle(x+88,y-262,x+5,y,x+218,y);
        art.fillStyle(light).fillRect(x+74,y-270,76,8);
      }
      art.fillStyle(0xb27448).fillRect(left,y-36,right-left,9);
    }
    const floor=(x:number,y:number,w:number)=>{
      const surface: PlatformRect={x,y,w,h:64,support:'none'};
      deck(surface);
      return surface;
    };
    floor(left-80,subway?640:826,right-left+160);
    const arrival=floor(left,1200,middle+190-left);
    const crossing=floor(middle-250,1520,645);
    const exitTrack=floor(left,1840,right-left);
    for(const [surface,x,kind] of [
      [arrival,entry+(graveyard?300:560),graveyard?'ghost':index===1?'dasher':'walker'],
      [crossing,middle+60,graveyard?'terror':index===2?'bumper':'dasher'],
      [exitTrack,exit-(graveyard?280:550),graveyard?'pallbearer':index===0?'walker':'giant'],
    ] as const) patrol({kind,x,y:surface.y,left:x-145,right:x+145},surface);
    // Side walls also contain a running jump across either drop.
    deck({x:left-80,y:905,w:80,h:1000});
    deck({x:right,y:905,w:80,h:1000});
    deck({x:middle+395,y:905,w:76,h:615});
    // Guide the second drop onto the lowest passage.
    if(subway) sign(entry+220,1105,'↑  JUMP ON THE TRAIN','#93fff4');else sign(entry+162,1040,tunnel+'  →','#93fff4');
    sign(middle+95,1120,'↓');
    sign(middle,1420,'←  LOWER TRACK');
    sign(middle-310,1760,'EXIT  →','#93fff4');
    sign(exit,1700,'↑  LIFT','#93fff4');
    for(const x of [entry-220,entry-160,entry-100])coin(x,1200);
    pickup({kind:'heart',x:entry-255,y:1075});
    for(let x=entry+240;x<middle+180;x+=195)coin(x,1200);
    for(let x=middle-190;x<middle+300;x+=132)coin(x,1520);
    for(let x=middle-240;x<exit-100;x+=190)coin(x,1840);
    art.fillStyle(0x45778c).fillRect(exit-76,1580,152,260);
    for(let y=1590;y<1840;y+=32)art.fillStyle(0x80b3ba).fillRect(exit-68,y,136,5);
    sign(exit,1765,'▲');
  }
  if(!graveyard)return subwayTrain(scene,deck,patrol);
}

