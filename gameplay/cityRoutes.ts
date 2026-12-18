import type Phaser from 'phaser';
import type { EnemyPlan, MovingPlatformPlan, PickupPlan, PlatformRect } from './platformerLevels';
import type { CrumblingPlatformPlan, TimedVentPlan } from './groundObstacles';

export const cityRoutes = [
  { name: 'WATER TOWER', tunnel: 'BOILER ROOM', entry: 3930, exit: 6560, street: 436 },
  { name: 'TRANSIT YARD', tunnel: 'SUBWAY', entry: 7820, exit: 11450, street: 480 },
  { name: 'CLOCKWORKS', tunnel: 'MAINTENANCE', entry: 16820, exit: 20200, street: 480 },
];

export const graveyardRoutes: CityRoute[] = [
  { name: 'IVY MAUSOLEUM', tunnel: 'IVY CRYPT', entry: 1590, exit: 2710, street: 480 },
  { name: 'LANTERN RIDGE', tunnel: 'OSSUARY', entry: 8370, exit: 9930, street: 504 },
  { name: 'BELL TOWER', tunnel: 'BELLKEEPER VAULT', entry: 16440, exit: 17610, street: 480 },
];

export const furnaceRoutes: CityRoute[] = [
  { name: 'SMELTER CATWALK', tunnel: 'SLAG CHUTE', entry: 1185, exit: 2300, street: 520 },
  { name: 'FOUNDRY CRANE', tunnel: 'ORE CART LINE', entry: 10120, exit: 11650, street: 520 },
  { name: 'PRESSURE STACKS', tunnel: 'BOILER VAULT', entry: 16050, exit: 17165, street: 520 },
];

export const witchwoodRoutes: CityRoute[] = [
  { name: 'MOONTHORN CANOPY', tunnel: 'ROOT CELLAR', entry: 2115, exit: 3150, street: 520 },
  { name: 'HOLLOW ARCHES', tunnel: 'MOONLIT RIVER', entry: 10310, exit: 11730, street: 520 },
  { name: 'BRIAR SPIRES', tunnel: 'SPORE GROTTO', entry: 14660, exit: 15690, street: 520 },
];

export const dreadRoutes: CityRoute[] = [
  { name: 'OBELISK RIDGE', tunnel: 'VOID CONDUIT', entry: 1185, exit: 2290, street: 520 },
  { name: 'CRYSTAL CAUSEWAY', tunnel: 'MAG-LEV TRENCH', entry: 9690, exit: 11200, street: 520 },
  { name: 'CITADEL OVERPASS', tunnel: 'REGENT CATACOMBS', entry: 15770, exit: 16870, street: 520 },
];

export const cityBottom = 2040;
export type CityRoute = typeof cityRoutes[number];

export function branchingRoutesForLevel(level: number): CityRoute[] {
  if (level === 1) return cityRoutes;
  if (level === 2) return graveyardRoutes;
  if (level === 3) return furnaceRoutes;
  if (level === 4) return witchwoodRoutes;
  if (level === 6) return dreadRoutes;
  return [];
}

export function routeHasTransit(level: number, route: CityRoute | undefined): boolean {
  if (!route || level === 2) return false;
  const routes = branchingRoutesForLevel(level);
  return routes[1] === route;
}

export function routeAssetManifest(level: number): Array<{ key: string; path: string }> {
  if (level === 1) {
    return [
      { key: 'roof-front-0', path: 'platformer/city-routes/front-0.webp' },
      { key: 'roof-front-1', path: 'platformer/city-routes/front-1.webp' },
      { key: 'transit-car', path: 'platformer/city-routes/train.webp' },
      ...cityRoutes.map((_, i) => ({ key: 'city-route-wall-' + i, path: 'platformer/city-routes/wall-' + i + '.webp' })),
      ...cityRoutes.map((_, i) => ({ key: 'city-route-landmark-' + i, path: 'platformer/city-routes/landmark-' + i + '.webp' })),
    ];
  }
  if (level === 2) {
    return [
      { key: 'roof-front-0', path: 'platformer/graveyard-routes/front-0.webp' },
      { key: 'roof-front-1', path: 'platformer/graveyard-routes/front-1.webp' },
      ...graveyardRoutes.map((_, i) => ({ key: 'graveyard-route-wall-' + i, path: 'platformer/graveyard-routes/wall-' + i + '.webp' })),
    ];
  }
  if (level === 3) {
    return [
      { key: 'transit-car', path: 'platformer/furnace-routes/train.webp' },
      { key: 'stage-route-wall', path: 'platformer/furnace-routes/wall.webp' },
    ];
  }
  if (level === 4) {
    return [
      { key: 'transit-car', path: 'platformer/witchwood-routes/train.webp' },
      { key: 'stage-route-wall', path: 'platformer/witchwood-routes/wall.webp' },
    ];
  }
  if (level === 6) {
    return [
      { key: 'transit-car', path: 'platformer/dread-routes/train.webp' },
      { key: 'stage-route-wall', path: 'platformer/dread-routes/wall.webp' },
    ];
  }
  return [];
}

type Rider = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
type Patrol = (plan:EnemyPlan, surface:PlatformRect)=>Rider;

function undergroundTransit(scene: Phaser.Scene, level: number, route: CityRoute,
  deck:(rect:PlatformRect)=>Phaser.GameObjects.Rectangle, patrol:Patrol) {
  if (!scene.textures.exists('transit-car')) return;
  const {entry,exit}=route;
  const middle=(entry+exit)/2;
  const carCount = level === 1 ? 4 : 3;
  const carWidth = level === 1 ? 732 : 520;
  const carHeight = level === 1 ? 160 : 148;
  const stride = carWidth + 6;
  const length = carCount * stride - 6;
  const speed = level === 6 ? .36 : level === 4 ? .24 : level === 3 ? .3 : .32;
  const tint = level === 1 ? 0xa8c5cc : 0xffffff;
  const guardKind: EnemyPlan['kind'] = level === 3 ? 'boiler' : level === 4 ? 'mantis' : level === 6 ? 'cosmic' : 'walker';
  const tracks=[
    {floor:1200, start:entry-310, end:middle+100, boarding:entry},
    {floor:1840, start:middle-590, end:exit-65, boarding:middle-300},
  ].map(({floor,start,end,boarding})=>{
    const cars=scene.add.container(boarding+850,0).setDepth(.5).setVisible(false);
    const y=floor-(carHeight-12);
    for(let i=0;i<carCount;i++){
      const car=scene.add.image(-i*stride,floor-4,'transit-car').setOrigin(1,1);
      car.setDisplaySize(carWidth,carHeight).setTint(tint);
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
      const dx=delta*speed;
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
      const center=cars.x-Math.round(carWidth*.73);
      if(!boarded && center>=start+150 && center<end-150){
        boarded=true;
        guard=patrol({kind:guardKind,x:center,y,left:center-130,right:center+130},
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
const STAGE_THEME: Record<number, {
  bg: number; arch: number; trim: number; grate: number; accent: string;
  lights: [number, number, number];
  obstacleLabels: [string, string, string];
  highPatrols: [EnemyPlan['kind'], EnemyPlan['kind'], EnemyPlan['kind']];
  undergroundPatrols: [EnemyPlan['kind'], EnemyPlan['kind'], EnemyPlan['kind']];
  transitHint: string;
}> = {
  1: {
    bg: 0x112033, arch: 0x23394d, trim: 0xb27448, grate: 0x89f5f5, accent: '#8ff6ff',
    lights: [0xffb969, 0x96fff5, 0xdaaaff],
    obstacleLabels: ['CRACKED DECK', 'MOVING CRANE PLATFORM', 'WATCH THE STEAM'],
    highPatrols: ['walker', 'dasher', 'bumper'],
    undergroundPatrols: ['walker', 'dasher', 'giant'],
    transitHint: '↑  JUMP ON THE TRAIN',
  },
  2: {
    bg: 0x112033, arch: 0x23394d, trim: 0x6f7f78, grate: 0xa4dfb4, accent: '#a4dfb4',
    lights: [0x90e0ef, 0xa4dfb4, 0xdaaaff],
    obstacleLabels: ['FRAGILE GRAVESTONES', 'FUNERAL LIFT', 'WATCH THE CRYPT VENT'],
    highPatrols: ['ghost', 'pallbearer', 'bellkeeper'],
    undergroundPatrols: ['ghost', 'terror', 'pallbearer'],
    transitHint: '',
  },
  3: {
    bg: 0x22120f, arch: 0x42231c, trim: 0xd97706, grate: 0xff9f43, accent: '#ffba6b',
    lights: [0xff7b29, 0xffd166, 0xff5e5b],
    obstacleLabels: ['MOLTEN GRATING', 'SMELTER GANTRY', 'PRESSURE VALVE'],
    highPatrols: ['slagvent', 'boiler', 'giant'],
    undergroundPatrols: ['slagvent', 'boiler', 'dasher'],
    transitHint: '↑  RIDE THE ORE CART',
  },
  4: {
    bg: 0x121d24, arch: 0x213538, trim: 0x4d7c5f, grate: 0x7df9ff, accent: '#a7f3d0',
    lights: [0x7dd3fc, 0xc084fc, 0x6ee7b7],
    obstacleLabels: ['ROTTING BOUGH', 'CANOPY VINE LIFT', 'SPORE GEYSER'],
    highPatrols: ['sporecap', 'mantis', 'ghost'],
    undergroundPatrols: ['sporecap', 'mantis', 'ghost'],
    transitHint: '↑  BOARD THE ROOT FERRY',
  },
  6: {
    bg: 0x130d24, arch: 0x281c45, trim: 0x8b5cf6, grate: 0xc4b5fd, accent: '#d8b4fe',
    lights: [0xa855f7, 0x38bdf8, 0xf472b6],
    obstacleLabels: ['CRACKED MONOLITH', 'VOID HOVER LIFT', 'PLASMA CONDUIT'],
    highPatrols: ['phasejackal', 'cosmic', 'mimic'],
    undergroundPatrols: ['phasejackal', 'mimic', 'cosmic'],
    transitHint: '↑  RIDE THE MAG-LEV',
  },
};

export function buildCityRoutes(scene: Phaser.Scene, deck: (rect: PlatformRect) => Phaser.GameObjects.Rectangle,
  pickup: (point: PickupPlan) => void, patrol: Patrol,
  obstacles: { crumble: (plan:CrumblingPlatformPlan)=>void; lift:(plan:MovingPlatformPlan)=>void; vent:(plan:TimedVentPlan)=>void },
  levelOrGraveyard: number | boolean = 1) {
  const level = typeof levelOrGraveyard === 'boolean' ? (levelOrGraveyard ? 2 : 1) : levelOrGraveyard;
  const routes = branchingRoutesForLevel(level);
  const theme = STAGE_THEME[level] ?? STAGE_THEME[1];
  const compact = level !== 1;
  const art = scene.add.graphics().setDepth(-1);
  const undergroundArt = scene.add.graphics().setDepth(-1).setVisible(false);
  const undergroundVisuals: Phaser.GameObjects.GameObject[] = [undergroundArt];
  const sign = (x:number,y:number,text:string,color='#fff0a1',underground=false) => {
    const label = scene.add.text(x,y,text,{fontFamily:'Gochi Hand, sans-serif',fontSize:'22px',color,
      backgroundColor:'#14263b',padding:{x:10,y:5},stroke:'#152136',strokeThickness:2})
      .setOrigin(.5).setDepth(6);
    if (underground) { label.setVisible(false); undergroundVisuals.push(label); }
    return label;
  };
  const coin = (x:number,y:number) => pickup({kind:'coin',x,y:y-56});
  for (const [index,route] of routes.entries()) {
    const {entry,exit,name,tunnel}=route;
    const left=entry-320, right=exit+100;
    const middle=Math.round((entry+exit)/2);
    // Short ascending hops, a high crossing, then a staggered descent.
    const heights=compact?[370,235,100,-35,60,180,290]:[350,215,80,-55,-190,-325,-460];
    const count=Math.floor((exit-entry)/220);
    for(let i=0;i<count;i++){
      const x=entry+i*220;
      const clockDescent = level===1 && index===2 && i>=10;
      const y=clockDescent ? -460+(i-10)*112
        : heights[i] ?? (i>=count-3 ? -460+(i-count+4)*165 : -460-(i%2)*90);
      const w=clockDescent||compact&&i>=3?218:i<6?184:i===7||i===8?196:166;
      const surface: PlatformRect={x,y,w,h:32,support:'none'};
      const obstacleIndex = compact?2:index===0?8:9;
      if(i===obstacleIndex && index===0) obstacles.crumble({...surface,crumbleMs:900});
      else if(i===obstacleIndex && index===1) obstacles.lift({...surface,x:x-30,w:226,axis:'x',travel:28,period:3200,phase:.25});
      else deck(surface);
      if(i===obstacleIndex && index===2) obstacles.vent({x:x+w/2,y,w:48,height:100,phase:.35});
      if(i===obstacleIndex-1) sign(x+w/2,y-112,theme.obstacleLabels[index]);
      const firstPatrol = compact?4:index===1?10:7;
      if(i===firstPatrol || !compact && i===(index===2?count-1:count-2)){
        const kind = compact ? theme.highPatrols[index]
          : i===firstPatrol ? theme.highPatrols[index]
          : (['dasher','tagger','giant'] as const)[index];
        patrol({kind,x:x+w-45,y,left:x+70,right:x+w-22},surface);
      }
      if((level===1 || level===2) && (i!==obstacleIndex || index===2)){
        building(scene,surface,route.street,level===2?Number(i===3||index===2&&i===4):(i+index)%2);
      } else if (level >= 3 && (i!==obstacleIndex || index===2)) {
        // Architectural pillar / buttress support beneath high walkways in Furnace, Witchwood, and Dread Planet
        art.fillStyle(theme.arch,.62).fillRect(x+w/2-18,y+28,36,Math.max(0,route.street-y-28));
        art.lineStyle(3,theme.trim,.72).strokeRect(x+w/2-18,y+28,36,Math.max(0,route.street-y-28));
      }
      coin(x+w/2,y);
      if(i===(compact?3:6)){
        sign(x-120,y-92,name);
        pickup({kind:'heart',x:x+145,y:y-60});
      }
    }
    if(compact){
      const landing={x:exit-105,y:route.street-98,w:170,h:32};
      deck(landing);
      if (level === 2) building(scene,landing,route.street,0);
      else art.fillStyle(theme.arch,.65).fillRect(landing.x+65,landing.y+28,40,route.street-landing.y-28);
      coin(exit-22,route.street-98);
    }
    if(level===1){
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
    const entryFloorY = level === 1 ? 480 : route.street;
    if(level===2) sign(entry,entryFloorY-49,'↓  ?', theme.accent);
    else sign(entry,entryFloorY-41,'↓  '+tunnel,theme.accent);
    sign(entry-105,entryFloorY-195,'↗  '+name);
    art.fillStyle(0x172633).fillRect(entry-77,entryFloorY-13,154,13);
    for(let x=entry-70;x<entry+72;x+=18)art.fillStyle(theme.grate).fillRect(x,entryFloorY-12,8,10);
    const hasTransit = routeHasTransit(level, route);
    const light = theme.lights[index];
    undergroundArt.fillStyle(theme.bg).fillRect(left-1100,hasTransit?700:890,right-left+2200,1200);
    for(let y=hasTransit?880:1200;y<=1840;y+=320){
      const wallKey = level===1 ? 'city-route-wall-'+index : level===2 ? 'graveyard-route-wall-'+index : 'stage-route-wall';
      const hasWallTex = scene.textures.exists(wallKey);
      if(hasWallTex){
        for(let x=left,tile=0;x<right;x+=1000,tile++){
          const width=Math.min(1000,right-x);
          const wall=scene.add.image(x,y-320,wallKey).setOrigin(0).setDepth(0).setVisible(false);
          wall.setDisplaySize(1000,320);
          const cropW = Math.round(wall.width * (width / 1000));
          wall.setCrop(tile%2?wall.width-cropW:0,0,cropW,wall.height).setFlipX(tile%2===1);
          undergroundVisuals.push(wall);
        }
      } else {
        for(let x=left;x<right;x+=240){
          undergroundArt.fillStyle(theme.arch).fillRect(x,y-297,225,283);
          undergroundArt.lineStyle(7,theme.trim).strokeRect(x+24,y-237,174,166);
          undergroundArt.fillStyle(theme.bg).fillRect(x+30,y-231,162,154);
          undergroundArt.fillStyle(light,.14).fillTriangle(x+88,y-262,x+5,y,x+218,y);
          undergroundArt.fillStyle(light).fillRect(x+74,y-270,76,8);
        }
      }
      undergroundArt.fillStyle(theme.trim).fillRect(left,y-36,right-left,9);
    }
    const floor=(x:number,y:number,w:number)=>{
      const surface: PlatformRect={x,y,w,h:64,support:'none'};
      deck(surface);
      return surface;
    };
    floor(left-80,hasTransit?640:826,right-left+160);
    const arrival=floor(left,1200,middle+190-left);
    const crossing=floor(middle-250,1520,645);
    const exitTrack=floor(left,1840,right-left);
    for(const [surface,x,kind] of [
      [arrival,entry+(compact?300:560),theme.undergroundPatrols[0]],
      [crossing,middle+60,theme.undergroundPatrols[1]],
      [exitTrack,exit-(compact?280:550),theme.undergroundPatrols[2]],
    ] as const) patrol({kind,x,y:surface.y,left:x-145,right:x+145},surface);
    // Side walls also contain a running jump across either drop.
    deck({x:left-80,y:905,w:80,h:1000});
    deck({x:right,y:905,w:80,h:1000});
    deck({x:middle+395,y:905,w:76,h:615});
    // Guide the second drop onto the lowest passage.
    if(hasTransit) sign(entry+220,1105,theme.transitHint,theme.accent,true);else sign(entry+162,1040,tunnel+'  →',theme.accent,true);
    sign(middle+95,1120,'↓','#fff0a1',true);
    sign(middle,1420,'←  LOWER TRACK','#fff0a1',true);
    sign(middle-310,1760,'EXIT  →',theme.accent,true);
    sign(exit,1700,'↑  LIFT',theme.accent,true);
    for(const x of [entry-220,entry-160,entry-100])coin(x,1200);
    pickup({kind:'heart',x:entry-255,y:1075});
    for(let x=entry+240;x<middle+180;x+=195)coin(x,1200);
    for(let x=middle-190;x<middle+300;x+=132)coin(x,1520);
    for(let x=middle-240;x<exit-100;x+=190)coin(x,1840);
    undergroundArt.fillStyle(0x45778c).fillRect(exit-76,1580,152,260);
    for(let y=1590;y<1840;y+=32)undergroundArt.fillStyle(0x80b3ba).fillRect(exit-68,y,136,5);
    sign(exit,1765,'▲','#fff0a1',true);
  }
  const transitRoute = routes[1];
  const moveTransit = transitRoute && routeHasTransit(level, transitRoute)
    ? undergroundTransit(scene, level, transitRoute, deck, patrol)
    : undefined;
  let undergroundShown = false;
  return (delta: number, transitActive: boolean, player: Rider, inTunnel = transitActive) => {
    if (inTunnel !== undergroundShown) {
      undergroundShown = inTunnel;
      for (const obj of undergroundVisuals) {
        if ('setVisible' in obj && typeof obj.setVisible === 'function') obj.setVisible(inTunnel);
      }
    }
    moveTransit?.(delta, transitActive, player);
  };
}

