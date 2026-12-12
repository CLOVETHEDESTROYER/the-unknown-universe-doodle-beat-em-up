/** Chapter-specific ground enemies with their own signature attacks. */
export const UNIQUE_ENEMIES = {
  bumper:{level:1,name:'Rim Runt',move:'rebound_wheel',hp:5,speed:42,notice:410,tell:780,attack:430,recover:1050,color:0xffd275},
  tagger:{level:1,name:'Spray Skater',move:'paint_skip',hp:4,speed:115,notice:420,tell:650,attack:600,recover:1000,color:0xff4bbd},
  bellkeeper:{level:2,name:'Bone Bellkeeper',move:'grave_chime',hp:5,speed:42,notice:420,tell:900,attack:900,recover:1200,color:0x79f3cf},
  boiler:{level:3,name:'Boiler Crab',move:'coal_mortar',hp:6,speed:48,notice:480,tell:800,attack:550,recover:1250,color:0xffad46},
  mantis:{level:4,name:'Thorn Mantis',move:'returning_leaf',hp:5,speed:82,notice:430,tell:750,attack:550,recover:1200,color:0xb9f36b},
  mimic:{level:6,name:'Rift Maw',move:'rift_cross',hp:6,speed:52,notice:440,tell:850,attack:650,recover:1300,color:0xb990ff},
  hallmonitor:{level:1,name:'Hall Monitor',move:'ruler_sweep',hp:5,speed:68,notice:180,tell:720,attack:470,recover:1350,color:0xffd075},
  pallbearer:{level:2,name:'Crypt Pallbearer',move:'coffin_charge',hp:6,speed:48,notice:370,tell:900,attack:650,recover:1500,color:0x98ecd9},
  slagvent:{level:3,name:'Slag Salamander',move:'pressure_jet',hp:6,speed:57,notice:285,tell:810,attack:650,recover:1400,color:0xff9650},
  sporecap:{level:4,name:'Sporecap',move:'spore_bloom',hp:5,speed:73,notice:340,tell:850,attack:550,recover:1600,color:0xf6b5ff},
  phasejackal:{level:6,name:'Phase Jackal',move:'phase_ambush',hp:6,speed:84,notice:375,tell:950,attack:550,recover:1450,color:0x80e7ff},
} as const;
export type UniqueEnemyKind=keyof typeof UNIQUE_ENEMIES;
export const isUniqueEnemy=(kind:string):kind is UniqueEnemyKind=>Object.hasOwn(UNIQUE_ENEMIES,kind);
export const STAGE_ENEMY_KINDS = ['hallmonitor','pallbearer','slagvent','sporecap','phasejackal'] as const;
export type StageEnemyKind = typeof STAGE_ENEMY_KINDS[number];
export const isStageEnemy = (kind:string):kind is StageEnemyKind => STAGE_ENEMY_KINDS.some(foe => foe===kind);
export const UNIQUE_LEVEL_ENEMY:Record<number,UniqueEnemyKind>={1:'tagger',2:'bellkeeper',3:'boiler',4:'mantis',6:'mimic'};
export const UNIQUE_ENEMY_BODIES={
  bumper:{x:.27,y:.40,width:.46,height:.54,footAnchor:.94},
  tagger:{x:.29,y:.43,width:.42,height:.51,footAnchor:.94},
  bellkeeper:{x:.32,y:.34,width:.36,height:.60,footAnchor:.94},
  boiler:{x:.23,y:.56,width:.54,height:.38,footAnchor:.94},
  mantis:{x:.34,y:.30,width:.32,height:.64,footAnchor:.94},
  mimic:{x:.27,y:.45,width:.46,height:.49,footAnchor:.94},
  hallmonitor:{x:.32,y:.41,width:.36,height:.53,footAnchor:.94},
  pallbearer:{x:.24,y:.48,width:.52,height:.46,footAnchor:.94},
  slagvent:{x:.22,y:.54,width:.56,height:.40,footAnchor:.94},
  sporecap:{x:.28,y:.44,width:.44,height:.50,footAnchor:.94},
  phasejackal:{x:.23,y:.56,width:.54,height:.38,footAnchor:.94},
};
