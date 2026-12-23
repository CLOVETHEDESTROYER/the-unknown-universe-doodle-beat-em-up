import {RunTravel} from '../gameplay/runTravel';
import {ChestLooks,loadChestLooks} from '../gameplay/chestLooks';
import type {GroundChestStyle} from '../gameplay/chestDiscoveries';
import { encountersForLevel } from '../gameplay/routeEncounters';
import {TurkeyKingCombat,loadTurkeyKingAssets} from '../gameplay/turkeyKing';
import {KillerKlauseCombat,loadKillerKlauseAssets} from '../gameplay/killerKlause';
import {ChristmasSnow} from '../gameplay/christmasSnow';
import { RouteEncounterRuntime } from '../gameplay/routeEncounterRuntime';
import {SupplyCrateRuntime} from '../gameplay/supplyCrateRuntime';
import {supplyCratePlans,type SupplyCrateSave} from '../gameplay/supplyCrates';
import {
  MetalSlugBattlefield,
  difficultyCombatTuning,
  loadMetalSlugAssets,
  playCloseSlashVisual,
  resolveAimVector,
  spawnShellCasing
} from '../gameplay/metalSlugCombat';
import { InteractiveSetPiecesRuntime } from '../gameplay/interactiveSetPieces';
import { authoredGroundX, expandGroundX, CAMPAIGN_LAYOUT_VERSION } from '../gameplay/campaignRouteCoordinates';
import { CampaignFinisher, CloseAttackInput, TAP_MELEE_REACH, KLAUSE_GRAB_REACH, canLaunchEnemy, finisherArt } from '../gameplay/campaignFinisher';
import { LevelOneControlHints } from '../gameplay/controlHints';
import {xgodRunPose,HeroMotion,loadHeroMotion,ensureHeroMotion,motionAttachment} from '../gameplay/heroMotion';
import { readVirtualControls } from '../gameplay/controlPreferences';
import { XGodDashController } from '../gameplay/xgodDash';
import { drawShieldOverlays, equipShieldGuard, resolveShieldHit } from '../gameplay/shieldGuards';
import { MiniBossRuntime } from '../gameplay/miniBosses';
import { BossArenaRuntime } from '../gameplay/bossArenaCombat';
import { DoodleSlugRuntime } from '../gameplay/doodleSlug';
import { drawPlatformArchitecture } from '../gameplay/levelArchitecture';
import { addGroundParallaxScenery, loadParallaxScenery } from '../gameplay/parallaxScenery';
import { addForegroundTiles, hasForegroundArt, loadForegroundArt } from '../gameplay/foregroundArt';
import { BLASTER_CHARGE_MS, CHARGED_BOLT_TEXTURE, ChargedBlasterEffects } from '../gameplay/chargedBlasterEffects';
import { FootfallCamera } from '../gameplay/footfallCamera';
import {updateLockwingVolley,clearLockwingCombat} from '../gameplay/lockwingCombat';
import {CombatEffects} from '../gameplay/combatEffects';
import {DEFAULT_COSMETICS,equippedSpecial,inkColor,SPECIALS,type CosmeticLoadout} from '../gameplay/shopCatalog';
import {WorkshopCombat} from '../gameplay/workshopCombat';
import {loadKaiEquippedArt,makeKaiArtAnimations} from '../gameplay/kaiWorkshopRuntime';
import {XGodWardrobe} from '../gameplay/xgodWardrobe';
import {regularEnemyHealth} from '../gameplay/enemyBalance';
import {REGENT_PHASE_ONE,REGENT_PHASE_TWO,REGENT_PHASE_THREE,regentPhaseForHealth,regentCounterWindow,regentTellDuration,regentBattlePose,regentCrashFrame,makeRegentCombatTextures,regentTeleportTarget,regentBlinkFrame,RegentRiftEffects,isRegentMove} from '../gameplay/voidRegent';
import React, { useEffect, useRef } from "react";
import Phaser from "phaser";
import { loadGameSheet, loadGameImage, mobileGameOptions, watchGameViewport, landscapeGameViewport } from "../gameplay/mobileRuntime";
import { CHARACTER_CONFIGS } from "../characters";
import { CharacterId, DifficultyMode, GameStats } from "../types";
import { FINAL_LEVEL } from "../campaign";
import { createCrumble, stepCrumble, ventPhase } from "../gameplay/groundObstacles";
import type { CrumbleState, CrumblingPlatformPlan, TimedVentPlan } from "../gameplay/groundObstacles";
import { PlatformRouteRuntime } from '../gameplay/platformRouteRuntime';
import { branchingRoutesForLevel, buildCityRoutes, cityBottom, routeAssetManifest, routeHasTransit, type CityRoute } from '../gameplay/cityRoutes';
import { CHECKPOINT_ART,checkpointSupport } from '../gameplay/checkpointPlacement';
import { TELEPORT_HELPER,loadTeleportHelper,helperPose,helperAssistFrame } from '../gameplay/teleportHelper';
import { FLOW_BOSSES,bossFlowFrame } from '../gameplay/bossFlow';
import { RESTORED_ENEMIES, ENEMY_REINTRODUCTIONS, isRestoredEnemy, localEnemyKind, enemyDisplayName } from "../gameplay/enemyVariety";
import { EnemyFlinches, REACTION_CELL, reactionKey } from '../gameplay/enemyReactions';
import { ENEMY_MOTION, GRUNT_THEMES, foeAsset, foeFolder, foeTexture, foeWalk } from '../gameplay/enemyMotion';
import type { GroundFoe } from '../gameplay/enemyMotion';
import {UNIQUE_ENEMIES,UNIQUE_LEVEL_ENEMY,isStageEnemy,isUniqueEnemy} from '../gameplay/uniqueEnemies';
import {updateUniqueEnemy,updateUniqueProjectiles,uniqueProjectileWall} from '../gameplay/uniqueEnemyRuntime';
import { localEnemyMove, updateLocalEnemy, playEnemyDefeat } from '../gameplay/enemyMotionRuntime';
import type { RestoredEnemyKind } from "../gameplay/enemyVariety";
import {GUN_UPGRADES,gunInterval,gunIconPath,canSpawnGunVolley,BASE_BLASTER} from '../gameplay/gunUpgrades';
import type {GunUpgradeId} from '../gameplay/gunUpgrades';
import {GUN_BOLT_TEXTURES,GUN_CALLOUTS,makeGunUpgradeTextures,steerGunSeekers} from '../gameplay/gunUpgradeRuntime';
import {loadWorkshopPickup,makeWorkshopAnimations,animateWorkshopPickup,workshopKey} from '../gameplay/workshopRuntime';
import { POWERUPS, restoreLoadout, createLoadout, equipPowerup, hitPowerup, powerupRoute, gunUpgradeRoute, upgradeGun } from '../gameplay/powerups';
import type { BlasterStyle, PowerupLoadout, EquippedPowerup,PowerupId } from '../gameplay/powerups';
import { createTeleport, blinkDestination, safeTeleportPoint, teleportPathClear, startTeleport, resetTeleport, BLINK_COOLDOWN } from '../gameplay/teleportation';
import { playSfx } from '../audio/gameAudio';
import {companionStride,stepCompanionGround} from '../gameplay/companionMotion';
import { reportGameLoading, trackSceneLoading } from '../gameplay/loadingProgress';
import { addBackdropDetail, addTerrainTiles, drawTerrainDetail } from '../gameplay/terrainTextures';
import {KAI_ART,killerKaiPose} from '../gameplay/killerKai';
import {sizePlayerBody,sizeCharacter,CHARACTER_SIZES,standingBodyHeight,visibleCharacterHeight} from '../gameplay/characterSizing';
import {XGOD_FROST_FOLDER,XGOD_FROST_ACTIONS,xgodFrostPose} from '../gameplay/xgodFrost';
import {SHADOW_ART,shadowKidPose} from '../gameplay/shadowKid';
import {ELYTRON_ART,elytronPose} from '../gameplay/elytron';
import { SignatureSpecialRuntime } from '../gameplay/signatureSpecialRuntime';
import { AirborneMoves } from '../gameplay/airborneMoves';
import {hasNewMobilityArt} from '../gameplay/heroMobility';
import { EMBER_DASH, EmberJets } from '../gameplay/emberJets';
import { FLAME_SWORD, FireBlades } from '../gameplay/fireBlade';
import { BossVulnerabilityCue } from '../gameplay/bossVulnerabilityCue';
import { BOSS_DEATH_BASE_FACING, BOSS_DEFEAT_DURATION, BOSS_STUN_MS, bossCounterWindow, bossDeathPose, bossDeathTexture } from '../gameplay/bossPresentation';
import {HeroCelebration,loadHeroCelebrationAssets,type CelebrationKind} from '../gameplay/heroCelebration';
import {TURKEY_MOVES,turkeyFlight,makeTurkeyGustTexture,AutumnLeaves} from '../gameplay/turkeyBoss';
import type {SeasonalTheme} from '../gameplay/seasonalTheme';
import {KILINA_PHASE_ONE,KILINA_PHASE_TWO,isKilinaNewMove,kilinaBattlePose,PlayerFreeze} from '../gameplay/kilinaCombat';

interface PlatformerGameEngineProps {
  cameraMotion?: boolean;
  cosmetics?:CosmeticLoadout;
  seasonalTheme?: SeasonalTheme;
  initialChestStyles?: GroundChestStyle[];
  initialChestBoosts?: GameStats["chestBoosts"];
  initialEquipment?: PowerupLoadout;
  initialCollectedGems?: GameStats['collectedGems'];
  isPaused: boolean;
  initialLives?: number;
  initialHealth?: number;
  initialCheckpoint?: GameStats["campaignCheckpoint"];
  initialCompletedEncounters?: string[];
  initialSupplyCrates?: SupplyCrateSave;
  currentLevel: number;
  difficulty: DifficultyMode;
  selectedCharacterId: CharacterId;
  initialScore: number;
  initialSouls: number;
  initialMonstersDefeated: number;
  playerSprite: string | null;
  initialSwordUnlocked: boolean;
  initialHasFlameSword: boolean;
  initialSwordDurability: number;
  maxSwordDurability: number;
  initialShieldUnlocked: boolean;
  initialInkShieldReady: boolean;
  initialDinioUnlocked: boolean;
  initialHasDinio: boolean;
  initialDoghostUnlocked: boolean;
  initialHasDoghost: boolean;
  initialTeleportationCUnlocked: boolean;
  initialHasTeleportationC: boolean;
  initialGravityCoreUnlocked: boolean;
  initialGravityCoreCharges: number;
  initialCharacterPowerUnlocked: boolean;
  initialKlauseInvincible?: boolean;
  onStatsUpdate: (stats: Partial<GameStats>) => void;
  onTogglePause: () => void;
}

import {
  BOSS_ATTACK_VISUALS,
  BOSS_BODY_PROFILES,
  BOSS_DEFINITIONS,
  BOSS_MOVES,
  CHARACTER_FEEL,
  ENEMY_BODY_PROFILES,
  LEVELS, ORIGINAL_REWARD_ROUTES,
  levelKey,
  pointValueForPickup,
  type BossId,
  type EnemyKind,
  type EnemyPlan,
  type MovingPlatformPlan,
  type PickupKind,
  type PickupPlan,
  type PlatformRect,
  type SpringPadPlan
} from '../gameplay/platformerLevels';

declare global {
  interface Window {
    __unknownPlatformerForceFall?: () => void;
    __unknownPlatformerDamagePlayer?: (damage?: number) => void;
    __unknownPlatformerSetPlayerPosition?: (x: number, y?: number) => void;
    __unknownPlatformerCollectPickup?: (kind?: string) => void;
    __unknownPlatformerSetLoadoutForTest?: (kind:PowerupId|'shield') => void;
    __unknownPlatformerSpecialTest?: (options?: {offsets?:number[];hp?:number;kind?:GroundFoe;stationary?:boolean;shielded?:boolean;testWallOffset?:number;projectile?:boolean;incoming?:boolean;boss?:boolean;guarded?:boolean;lift?:number;wall?:boolean;clearProps?:boolean}) => void;
    __unknownPlatformerEnemyTest?: (kind:string,hp?:number)=>void;
    __unknownPlatformerPrepareGateTest?: () => void;
    __unknownPlatformerBossRulesTest?: (options:{state:'tell'|'attack'|'recover';contact?:boolean;shot?:'boss'|'enemy'|'freeze';cooldown?:boolean;regentMove?:string;stageMove?:string;naturalTiming?:boolean;phase?:1|2|3;hp?:number})=>void;
    advanceTime?: (ms: number) => Promise<void>;
    render_game_to_text?: () => string;
  }
}

const SCREEN_HEIGHT = 576;
const BOSS_ARENA_WIDTH = 1024;
const DRAGON_LUNGE_HEIGHT = 112;
const WORLD_HEIGHT = 720;
const MAX_LEVEL = FINAL_LEVEL;
const FRAME_WIDTH = 200;
const FRAME_HEIGHT = 327;
const XGOD_SIDE_SCROLL_RUN_FRAME_SIZE = 512;
const XGOD_SWORD_RUN_FRAME_WIDTH = 248;
const CHARACTER_WALK_FRAME_WIDTH = 256;
const CHARACTER_WALK_FRAME_HEIGHT = 360;
const CHARACTER_ATTACK_FRAME_WIDTH = 480;
const CHARACTER_ATTACK_FRAME_HEIGHT = 360;
const GRUNT_WALK_FRAME_WIDTH = 543;
const GRUNT_WALK_FRAME_HEIGHT = 724;
const SMALL_ENEMY_FRAME_WIDTH = 280;
const SMALL_ENEMY_FRAME_HEIGHT = 280;
const GIANT_ENEMY_FRAME_WIDTH = 360;
const GIANT_ENEMY_FRAME_HEIGHT = 420;
const XGOD_PLATFORM_STAND_OFFSET = 11;
const PLAYER_VISUAL_SCALE_MULTIPLIER = 1.15;
const TURN_SKID_DURATION_MS = 108;
const ATTACK_BUFFER_MS = 150;
const TURN_SKID_DECELERATION = 900;
const STOMP_HOP_SPEED = 420;
const STOMP_BOOST_SPEED = 650;


const PlatformerGameEngine: React.FC<PlatformerGameEngineProps> = ({
  seasonalTheme,
  initialEquipment,
  initialChestBoosts,
  initialChestStyles=[],
  initialCollectedGems,
  isPaused,
  initialLives = 3,
  initialHealth = 100,
  initialCheckpoint,
  initialCompletedEncounters,
  initialSupplyCrates,
  currentLevel,
  difficulty,
  selectedCharacterId,
  initialScore,
  initialSouls,
  initialMonstersDefeated,
  playerSprite,
  initialSwordUnlocked,
  initialHasFlameSword,
  initialSwordDurability,
  maxSwordDurability,
  initialShieldUnlocked,
  initialInkShieldReady,
  initialDinioUnlocked,
  initialHasDinio,
  initialDoghostUnlocked,
  initialHasDoghost,
  initialTeleportationCUnlocked,
  initialHasTeleportationC,
  initialGravityCoreUnlocked,
  initialGravityCoreCharges,
  initialCharacterPowerUnlocked,
  initialKlauseInvincible=false,
  cameraMotion = true,
  cosmetics = DEFAULT_COSMETICS,
  onStatsUpdate,
  onTogglePause
}) => {
  const gameContainerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const isPausedRef = useRef(isPaused);
  const onStatsUpdateRef = useRef(onStatsUpdate);
  const onTogglePauseRef = useRef(onTogglePause);
  const cameraMotionRef = useRef(cameraMotion);
  const cosmeticsRef=useRef(cosmetics);cosmeticsRef.current=cosmetics;

  useEffect(() => { cameraMotionRef.current = cameraMotion; }, [cameraMotion]);

  useEffect(() => {
    onStatsUpdateRef.current = onStatsUpdate;
    onTogglePauseRef.current = onTogglePause;
  }, [onStatsUpdate, onTogglePause]);

  useEffect(() => {
    isPausedRef.current = isPaused;
    const scene = gameRef.current?.scene.getScene("PlatformerScene");
    if (scene) {
      if (isPaused) scene.scene.pause();
      else scene.scene.resume();
    }
  }, [isPaused]);

  useEffect(() => {
    if (!gameContainerRef.current) return;

    let viewport = landscapeGameViewport(gameContainerRef.current);
    const selectedCharacter = CHARACTER_CONFIGS[selectedCharacterId];
    const isXGod = selectedCharacterId === "xgod";
    const isKlause=selectedCharacterId==='killer_klause';
    const isTurkeyKing=selectedCharacterId==='turkey_king';
    const isNativeHero=isTurkeyKing||isKlause;
    const isZGod = selectedCharacterId === "zgod";
    const isKai = selectedCharacterId === 'killer_kai';
    const isShadow = selectedCharacterId === 'shadow_kid';
    const isElytron = selectedCharacterId === 'elytron';
    const heroBodyWidth = isShadow ? 70 : isKai ? 48 : isZGod ? 80 : 96;
    const heroBodyHeight = isShadow ? 210 : isKai ? 135 : isZGod ? 210 : 270;
    let zGodDashUntil = -9999, zGodDashReadyAt = 0, zGodReactUntil = -9999, zGodReactReadyAt = 0, zGodVictoryUntil = -9999;
    const params = new URLSearchParams(window.location.search);
    const debugFinish = params.get("finishLevel") === "1";
    const debugStompCourse = currentLevel === 1 && params.get("stompCourse") === "1";
    const debugCheckpoint = params.get("checkpoint") === "1";
    const useSideScrollXGodRun = params.get("xgodRun") !== "legacy" && !playerSprite;
    const useDrawnXGod = isXGod && useSideScrollXGodRun && params.get('xgodArt') !== 'model';
    const isAutoRun = ["1", "true", "yes"].includes(params.get("autoRun") ?? "")
      && !["1", "true", "yes"].includes(params.get("manualRun") ?? "");
    const playFeel = CHARACTER_FEEL[selectedCharacterId];
    const originalLevel = LEVELS[levelKey(currentLevel)];
    const thanksgiving = seasonalTheme === 'thanksgiving';
    const christmas = seasonalTheme === 'christmas';
    const replacements = new Map<EnemyPlan, RestoredEnemyKind>();
    for (const [kind,index,replacement] of ENEMY_REINTRODUCTIONS[currentLevel] ?? []) {
      const plan = originalLevel.enemies.filter(enemy => enemy.kind === kind && !enemy.bounceLane)[index];
      if (plan) replacements.set(plan,replacement);
    }
    const level = {...originalLevel,enemies:originalLevel.enemies.map((enemy,index) => ({...enemy,
      bossId:thanksgiving&&currentLevel===1&&enemy.bossId==='dark_dragon'?'turkey':enemy.bossId,
      kind:enemy===originalLevel.enemies.find(e=>e.kind==='walker')?'walker':localEnemyKind(currentLevel,replacements.get(enemy)??enemy.kind,index) as EnemyKind}))};
    const encounterPlans = encountersForLevel(currentLevel,level.endX);
    const branchingRoutes = branchingRoutesForLevel(currentLevel);
    const combatBeats=encounterPlans.filter(p=>p.kind==='combat');
    if(combatBeats.length){
      level.enemies=level.enemies.filter(e=>e.kind==='boss'||!combatBeats.some(p=>e.x>=p.entry&&e.x<=p.exit));
    }
    if(currentLevel===1){
      level.enemies=level.enemies.filter(e=>e.kind==='boss'||e.x<level.endX-1680||e.x>level.endX-980);
      // Recovery after the encounter is now earned from the health crate.
    }
    // Replace existing patrols inside the set pieces, keeping total pressure readable.
    if (currentLevel === 1) {
      const crumbleStart = authoredGroundX(1, 10520);
      level.platforms = level.platforms.filter(p => !(p.x === crumbleStart && p.y === 480));
      level.crumblingPlatforms = [...(level.crumblingPlatforms ?? []),
        {x:crumbleStart,y:480,w:170,h:42,crumbleMs:950,restoreMs:3800},
        {x:authoredGroundX(1, 10690),y:480,w:170,h:42,crumbleMs:950,restoreMs:3800},
        {x:authoredGroundX(1, 10860),y:480,w:180,h:42,crumbleMs:950,restoreMs:3800}];
      const runoutMin = authoredGroundX(1, 10150);
      const runoutMax = authoredGroundX(1, 11100);
      level.enemies = level.enemies.filter(e => e.kind==='boss'||e.x<runoutMin||e.x>runoutMax);
    }
    if (currentLevel === 2) level.enemies = level.enemies.filter(e => e.kind==='boss'||e.x<authoredGroundX(2, 1900)||e.x>authoredGroundX(2, 3120));
    if (currentLevel === 4) level.enemies = level.enemies.filter(e => e.kind==='boss'||e.x<authoredGroundX(4, 9680)||e.x>authoredGroundX(4, 10660));
    // Replace two existing ground placements; keep the opening grunt and all bounce lessons.
    const uniqueKind=UNIQUE_LEVEL_ENEMY[currentLevel];
    const candidates=level.enemies.filter(e=>e.kind!=='boss'&&e.kind!=='walker'&&e.kind!==uniqueKind&&!e.bounceLane&&e.y>=440);
    const kindCounts=new Map<EnemyKind,number>();
    for(const plan of level.enemies)kindCounts.set(plan.kind,(kindCounts.get(plan.kind)??0)+1);
    let replacementsMade=0;
    for(const plan of candidates){
      // Keep at least one placement of every other local silhouette.
      if((kindCounts.get(plan.kind)??0)<=1)continue;
      kindCounts.set(plan.kind,kindCounts.get(plan.kind)!-1);plan.kind=uniqueKind;
      if(++replacementsMade===2)break;
    }
    // Spread a few tire throwers across the campaign by replacing existing
    // ground patrols after the level-specific roster has been assembled.
    const rimRuntLocations:Partial<Record<number,number[]>>={1:[authoredGroundX(1, 8180)],2:[authoredGroundX(2, 7620)],4:[authoredGroundX(4, 8220)]};
    for(const x of rimRuntLocations[currentLevel]??[]){
      const plan=level.enemies.find(enemy=>enemy.x===x&&enemy.kind!=='boss');
      if(plan)plan.kind='bumper';
    }
    const worldWidth = Math.max(6000, level.endX + 300);
    const failedAssetKeys = new Set<string>();
    const flinches = new EnemyFlinches();
    const enemyDeaths=new Set<Phaser.GameObjects.Sprite>();
    const completedEncounters = new Set(initialCompletedEncounters ?? []);
    let supplyCrateState:SupplyCrateSave=initialSupplyCrates??{broken:[],collected:[]};
    let supplyCrates:SupplyCrateRuntime|null=null;
    let battlefield:MetalSlugBattlefield|null=null;
    let setPieces:InteractiveSetPiecesRuntime|null=null;
    let miniBoss:MiniBossRuntime|null=null;
    let bossArenaCombat:BossArenaRuntime|null=null;
    let doodleSlug:DoodleSlugRuntime|null=null;
    let stageDeaths=0;
    let controlHints:LevelOneControlHints|null=null;
    let xgodDash:XGodDashController|null=null;
    let rapidBarrelFlip=1;
    let damageVignette:Phaser.GameObjects.Graphics|null=null;
    let shieldOverlay:Phaser.GameObjects.Graphics|null=null;
    let activeDamagePops=0;
    let specialUsedForHint=false;
    let currentAimMode:'forward'|'up'|'up-diag'|'down'|'down-diag'='forward';
    let routeEncounters: RouteEncounterRuntime[] = [];
    let signature: SignatureSpecialRuntime | null = null;
    let nativeCombat:TurkeyKingCombat|KillerKlauseCombat|null=null;
    let christmasSnow:ChristmasSnow|null=null;
    let platformRoute:PlatformRouteRuntime|null=null;
    const extraPlatformRoutes: PlatformRouteRuntime[] = [];
    let platformRouteCamera=false;
    let tunnel: CityRoute | undefined;
    let cityCamera = false;
    let updateSubway: ReturnType<typeof buildCityRoutes>;
    let regentRifts:RegentRiftEffects|null=null;
    let regentResumePending=false;
    let autumnLeaves:AutumnLeaves|null=null;
    let playerFreeze:PlayerFreeze|null=null;
    let freezeTapQueued=false;
    let mobility: AirborneMoves | null = null;
    let emberJets: EmberJets | null = null;
    let fireBlades: FireBlades | null = null;
    let specialQueuedAt = -9999;
    let jumpQueuedAt = -9999, downQueuedAt = -9999, downWasHeld = false;
    let equipmentAttackQueuedAt = -9999;
    let turkeyThrowQueuedAt = -9999;

    let player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    let footfallCamera: FootfallCamera | undefined;
    let platforms: Phaser.Physics.Arcade.StaticGroup;
    let terrainDetail: Phaser.GameObjects.Graphics;
    let archBackGfx: Phaser.GameObjects.Graphics;
    let archRailGfx: Phaser.GameObjects.Graphics;
    const distantPanoramas: Array<{ image: Phaser.GameObjects.Image; minWidth: number }> = [];
    const rockTerrain = currentLevel === 3 || currentLevel === FINAL_LEVEL;
    const lifts: Array<{ plan: MovingPlatformPlan; sprite: Phaser.GameObjects.TileSprite; body: Phaser.Physics.Arcade.Body }> = [];
    const crumbleLedges: Array<{plan:CrumblingPlatformPlan;state:CrumbleState;art:Phaser.GameObjects.TileSprite;cracks:Phaser.GameObjects.Graphics;body:Phaser.Physics.Arcade.StaticBody}> = [];
    const vents: Array<{plan:TimedVentPlan;art:Phaser.GameObjects.Image;warning:Phaser.GameObjects.Graphics;body:Phaser.Physics.Arcade.StaticBody;phase:string}> = [];
    const springPads: Array<{ plan: SpringPadPlan; sprite: Phaser.GameObjects.Image; readyAt: number; launches: number }> = [];
    let springJumpUntil = -9999;
    let rushState: "ready" | "active" | "complete" = "ready";
    let rushCollected = 0;
    let rushEndsAt = 0;
    let rushHud: Phaser.GameObjects.Text | null = null;
    let rushNoticeUntil = 0;
    let liftClock = 0;
    let hazards: Phaser.Physics.Arcade.StaticGroup;
    let enemies: Phaser.Physics.Arcade.Group;
    let pickups: Phaser.Physics.Arcade.Group;
    let projectiles: Phaser.Physics.Arcade.Group;
    let dinioCompanion: Phaser.GameObjects.Sprite | null = null;
    const dinioStride=companionStride();
    let dinioDistance=0;
    let dinioShots=0,dinioHits=0,doghostShots=0,doghostHits=0,doghostNextShotAt=0,doghostAttackUntil=0,doghostAttackFacing=1;
    let dinioNextShotAt = 0;
    let dinioAttackUntil = 0;
    let dinioAttackFacing = 1;
    let doghostCompanion: Phaser.GameObjects.Sprite | null = null;
    let teleportationCCompanion: Phaser.GameObjects.Sprite | null = null;
    let xgodDamagePose: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | null = null;
    let xgodDeathPose: Phaser.GameObjects.Image | null = null;
    let heroDeathVisual: Phaser.GameObjects.Sprite | null = null;
    let heroDeathStartedAt=-9999;
    let checkpoints: Phaser.Physics.Arcade.StaticGroup;
    let endGate: Phaser.Types.Physics.Arcade.SpriteWithStaticBody;
    let bossBarrier: Phaser.GameObjects.Rectangle | null = null;
    let bossHudText: Phaser.GameObjects.Text | null = null;
    let bossHudFrame: Phaser.GameObjects.Rectangle | null = null;
    let bossHudFill: Phaser.GameObjects.Rectangle | null = null;
    let bossTellMarker: Phaser.GameObjects.Image | null = null;
    let bossAttackVisual: Phaser.GameObjects.Sprite | null = null;
    let bossAttackWarning: Phaser.GameObjects.Graphics | null = null;
    let bossGuardVisual: Phaser.GameObjects.Graphics | null = null;
    let bossVulnerabilityCue: BossVulnerabilityCue | null = null;
    let bossArenaCameraLocked = false;
    let bossArenaCenterX: number | null = null;
    let bossArenaBounds: Phaser.Geom.Rectangle | null = null;
    let bossArenaWall: Phaser.GameObjects.Rectangle | null = null;
    let levelTitle: Phaser.GameObjects.Text | null = null;
    const heroMotion=new HeroMotion();
    let chestLooks:ChestLooks|null=null;
    const reducedHeroMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let bossDeathVisual: Phaser.GameObjects.Sprite | null = null;
    let bossDeathStage: "none" | "recoil" | "collapse" | "fallen" | "finished" = "none";
    let bossDeathId: BossId | null = null;
    let bossDeathStartedAt = 0;
    let cursors: Phaser.Types.Input.Keyboard.CursorKeys;
    let attackKey: Phaser.Input.Keyboard.Key;
    let shootKey: Phaser.Input.Keyboard.Key;
    let jumpKey: Phaser.Input.Keyboard.Key;
    let jumpAltKey: Phaser.Input.Keyboard.Key;
    let dashKey: Phaser.Input.Keyboard.Key;
    let recallKey:Phaser.Input.Keyboard.Key;
    const teleport=createTeleport();
    let blinkHeld=false,recallHeld=false,teleportStride=0;
    let characterStride=0;
    const runTravel=new RunTravel();
    let blinkQueuedAt=-9999,recallQueuedAt=-9999;
    let teleportHud:Phaser.GameObjects.Text|null=null;
    let allyAssistAt=0,allyReturnAt=0,allyAssistKind:'none'|'intercept'|'strike'='none',allyIntercepts=0,allyStrikes=0;
    let allyClock=0,allyStride=0,allyLandUntil=0,allyArrivalUntil=0,allyWasAir=false,allyAssistNonce=0,allyMode='idle';
    let crouchKey: Phaser.Input.Keyboard.Key;
    let hitStopActive = false;
    let playerHealth = isZGod ? 100 : Phaser.Math.Clamp(initialHealth, 1, 100);
    let playerLives = initialLives;
    let currentScore = initialScore;
    let currentSouls = initialSouls;
    const collectedGems = new Set(initialCollectedGems?.level === currentLevel
      ? initialCollectedGems.ids.map(id => {
        if (initialCollectedGems.layoutVersion === CAMPAIGN_LAYOUT_VERSION) return id;
        const [x, y] = id.split(',').map(Number);
        return `${expandGroundX(currentLevel, x)},${y}`;
      }) : []);
    const stageGemIds = new Set<string>();
    let fullSweepAnnounced = false;
    let currentKills = initialMonstersDefeated;
    let checkpoint = { x: level.spawn.x, y: getPlatformStandY(level.spawn.x) ?? level.spawn.y };
    let checkpointIndex = -1;
    if (initialCheckpoint?.level === currentLevel && initialCheckpoint.index >= 0) {
      const id = initialCheckpoint.id ?? `original-${initialCheckpoint.index}`;
      checkpointIndex = level.checkpoints.findIndex(point => point.id === id);
    }
    if (checkpointIndex >= 0) {
      const point = level.checkpoints[checkpointIndex];
      checkpoint = { x: point.x, y: getPlatformStandY(point.x) ?? point.y };
    }
    let lastGroundedAt = 0;
    let jumpBufferedAt = -9999;
    let jumpWasHeld = false;
    let airLaunchKind: "jump" | "double-jump" | "butt-bomb" | "ground-punch" | "spring" | "stomp" | "boss-stomp" | null = null;
    let jumpVisualAirborne=false;
    let audioAirborneAt:number|null=null;
    let jumpVisualStartedAt=0;
    let lastAirborneVelocity=0;
    let landingVisualStartedAt=-9999;
    let stompChain = 0;
    let bestStompChain = 0;
    let stompCount = 0;
    let lastStompAt = -9999;
    let bossBounceInvulnUntil = -9999;
    let lastStompBoosted = false;
    let lastStompSpeed = 0;
    let stompHint: Phaser.GameObjects.Text | null = null;
    let isCrouching = false;
    let isRespawning = false;
    let crouchVisualProgress = 0;
    let autoRunDirection = 1;
    let lastAttackAt = -9999;
    let lastShotAt = -9999;
    let shotsFired = 0;
    let blasterChargeMs = 0;
    let chargeWasHeld = false;
    let chargeEffects: ChargedBlasterEffects;
    let combatEffects:CombatEffects;
    let wardrobe:XGodWardrobe|undefined;
    let workshopCombat:WorkshopCombat;
    let shotRecoilUntil = -9999;
    let lastAttackInputAt = -9999;
    let attackComboStep = 0;
    const closeAttack = new CloseAttackInput();
    const grabArt = isXGod && !useDrawnXGod ? undefined : finisherArt(selectedCharacterId);
    let finisher: CampaignFinisher | undefined;
    let meleeHintShown = false;
    let meleePoseUntil = -9999;
    let meleeDirection = 1;
    let unarmedPunchStepUntil = -9999;
    let unarmedPunchStepDir = 0;
    let clinch: { enemy: Phaser.Physics.Arcade.Sprite; until: number; direction: number } | undefined;
    let pendingMeleeHit = 0;
    let kaiMeleeHits = 0;
    let attackStartedAt = -9999;
    let lastDamageAt = -9999;
    let movementLockedUntil = -9999;
    let attackVisualUntil = -9999;
    let latestSceneTime = 0;
    let attackDebug = { active: false, hits: 0, x: 0, y: 0, w: 0, h: 0 };
    let attackResolution='none';
    let blinkStrikeVisual=false;
    let facingDirection = 1;
    let skidTurnDirection = 0;
    let skidMomentumDirection = 0;
    let skidUntil = -9999;
    let isSkidding = false;
    let turnSkidCount = 0;
    let lastTurnSkidStartSpeed = 0;
    let lastGroundedRunFrame = 0;
    let characterPowerUnlocked = initialCharacterPowerUnlocked;
    let hasFlameSword = initialHasFlameSword;
    let swordUnlocked = initialSwordUnlocked;
    let swordDurability = initialSwordDurability;
    let shieldUnlocked = initialShieldUnlocked;
    let inkShieldReady = initialInkShieldReady;
    let dinioUnlocked = initialDinioUnlocked;
    let hasDinio = initialHasDinio;
    let doghostUnlocked = initialDoghostUnlocked;
    let hasDoghost = initialHasDoghost;
    let teleportationCUnlocked = initialTeleportationCUnlocked;
    let hasTeleportationC = initialHasTeleportationC && selectedCharacterId!=='teleportation_c';
    let gravityCoreUnlocked = initialGravityCoreUnlocked;
    let gravityCoreCharges = initialGravityCoreCharges;
    const stageBoost=(id:string)=>initialChestBoosts?.level===currentLevel&&initialChestBoosts.active.some(b=>b===id);
    const stageGunInterval=(mode:import('../gameplay/gunUpgrades').GunUpgradeId|undefined)=>gunInterval(mode)*(stageBoost('quick-reload')?.75:1);
    let equipment=restoreLoadout(initialEquipment,initialHasFlameSword?'sword':isXGod||isKai?'blaster':'hands');
    const hasKaiArm=()=>isXGod && equipment.active==='blaster' && equipment.blasterVariant==='kai_arm';
    if(isNativeHero){equipment={active:'hands',hits:0,unlocked:[]};characterPowerUnlocked=true;hasFlameSword=false;swordUnlocked=false;swordDurability=0;shieldUnlocked=inkShieldReady=dinioUnlocked=hasDinio=doghostUnlocked=hasDoghost=teleportationCUnlocked=hasTeleportationC=gravityCoreUnlocked=false;gravityCoreCharges=0;}
    hasFlameSword=equipment.active==='sword';
    swordDurability=hasFlameSword?equipment.hits:0;
    let powerHud:Phaser.GameObjects.Text;
    let powerAura:Phaser.GameObjects.Graphics;
    let powerUses=0,powerHits=0,clearedBolts=0,icicleSplinters=0,snowglobeShatters=0,lastPowerAt=-9999,emberUntil=-9999,emberDirection=1;
    let emberRemaining=0,emberClockAt=-9999;
    const emberTargets=new Set<Phaser.Physics.Arcade.Sprite>();
    const rewardRoute = ORIGINAL_REWARD_ROUTES[currentLevel];
    const originalPowers = isNativeHero ? [] : powerupRoute(currentLevel, rewardRoute);
    const moveReward = <T extends { x: number }>(reward: T): T => ({ ...reward, x: expandGroundX(currentLevel, reward.x) });
    const routePowers = originalPowers.map(moveReward);
    const originalGunUpgrades = isNativeHero ? [] : gunUpgradeRoute(rewardRoute, originalPowers);
    const gunUpgradePlans=originalGunUpgrades.map(moveReward).map(p=>
      currentLevel===1&&p.mode==='rapid'?{...p,x:880,y:418}:p);
    const cratePlans = supplyCratePlans(currentLevel, rewardRoute.endX, rewardRoute,
      [...originalPowers, ...originalGunUpgrades]).map(moveReward);
    const gunStations:Array<{mode:GunUpgradeId;x:number;y:number;nextAt:number;sprite:Phaser.Physics.Arcade.Sprite;label:Phaser.GameObjects.Text}>=[];
    const availablePowers=(['blaster','sword','frost','ember','storm'] as EquippedPowerup[])
      .filter(id=>POWERUPS[id].level<=currentLevel||equipment.active===id);
    const powerStations:Array<{kind:EquippedPowerup;blasterStyle?:BlasterStyle;x:number;y:number;nextAt:number;sprite:Phaser.Physics.Arcade.Sprite;label:Phaser.GameObjects.Text}>=[];
    let bossDefeated = !level.enemies.some((enemy) => enemy.kind === "boss");
    let activeBossId: BossId | null = null;
    let bossAttackAt = -9999;
    let isLevelClearing = false;
    let isGateRunout = false;
    let heroCelebration:HeroCelebration|null=null;
    const celebrationQueue:CelebrationKind[]=[];
    let swordPresentationSeen=initialSwordUnlocked||initialHasFlameSword;

    const syncStats = (extra: Partial<GameStats> = {}) => {
      onStatsUpdateRef.current({
        isDying: (!isXGod || useDrawnXGod) && isRespawning,
        activeBossId,
        campaignCheckpoint: {level: currentLevel, index: checkpointIndex, id: level.checkpoints[checkpointIndex]?.id, layoutVersion: CAMPAIGN_LAYOUT_VERSION},
        completedEncounters: [...completedEncounters],
        supplyCrates:supplyCrateState,
        score: currentScore,
        souls: currentSouls,
        collectedGems:{level:currentLevel,layoutVersion:CAMPAIGN_LAYOUT_VERSION,ids:[...collectedGems]},
        monstersDefeated: currentKills,
        health: playerHealth,
        lives: playerLives,
        level: currentLevel,
        swordUnlocked,
        hasFlameSword,
        swordDurability,
        maxSwordDurability:3,
        shieldUnlocked,
        inkShieldReady,
        dinioUnlocked,
        hasDinio,
        doghostUnlocked,
        hasDoghost,
        teleportationCUnlocked,
        hasTeleportationC,
        gravityCoreUnlocked,
        gravityCoreCharges,
        selectedCharacterId,
        characterPowerUnlocked,
        equipment:{...equipment,unlocked:[...equipment.unlocked]},
        stageMetrics:(() => {
          const crateIds = cratePlans.map((c) => c.id);
          const collectedCrates = crateIds.filter((id) => supplyCrateState.collected.includes(id)).length;
          const collectedStageGems = [...stageGemIds].filter((id) => collectedGems.has(id)).length;
          const itemsTotal = stageGemIds.size + crateIds.length;
          const itemsCollected = collectedStageGems + collectedCrates;
          if (!fullSweepAnnounced && itemsTotal > 0 && itemsCollected >= itemsTotal) {
            fullSweepAnnounced = true;
            playSfx('powerup', { pitch: 1.25 });
          }
          return {
            captivesRescued:setPieces?.read().captivesRescued??0,
            captivesTotal:setPieces?.read().captivesTotal??0,
            maxCombo:battlefield?.read().maxCombo??0,
            structuresDestroyed:(setPieces?.read().towersDestroyed??0)+(setPieces?.read().gatesBreached??0),
            miniBossDefeated:Boolean(miniBoss?.read()?.defeated),
            deaths:stageDeaths,
            itemsCollected,
            itemsTotal,
          };
        })(),
        ...extra
      });
    };

    const config: Phaser.Types.Core.GameConfig = {
      ...mobileGameOptions(),
      audio:{noAudio:true},
      type: params.get("renderer") === "canvas" ? Phaser.CANVAS : Phaser.AUTO,
      render: { preserveDrawingBuffer: params.get("capture") === "1" },
      parent: gameContainerRef.current,
      width: viewport.width,
      height: SCREEN_HEIGHT,
      backgroundColor: "#0f172a",
      physics: {
        default: "arcade",
        arcade: {
          gravity: { y: 1280, x: 0 },
          debug: params.get("debugHitboxes") === "1"
        }
      },
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: viewport.width,
        height: SCREEN_HEIGHT,
        expandParent: false
      },
      scene: {
        key: "PlatformerScene",
        preload,
        create,
        update
      }
    };

    function preload(this: Phaser.Scene) {
      loadChestLooks(this.load,initialChestStyles);
      loadHeroMotion(this.load,selectedCharacterId,isKlause?'launcher':isKai?(equipment.active==='sword'?'sword':'cannon'):hasKaiArm()?'arm':equipment.active);
      if(level.enemies.some(enemy=>enemy.kind==='bumper')||encounterPlans.some(plan=>plan.waves.some(wave=>wave.some(enemy=>enemy.kind==='bumper'))))
        loadGameImage(this.load,'offroad_tire_v1','enemies/level-v3/offroad-tire-v1.png');
      if(christmas&&currentLevel<=3)loadGameImage(this.load,'christmas_panorama',`seasonal/christmas-v1/backgrounds/${currentLevel===1?'city':currentLevel===2?'north-pole':'workshop'}.webp`);
      loadKaiEquippedArt(this.load,cosmeticsRef.current);
      loadHeroCelebrationAssets(this.load,selectedCharacterId,isXGod,isKai);
      trackSceneLoading(this.load);
      if (useDrawnXGod) {
        this.load.multiatlas('xgod_double_jump', '/characters/xgod/mobility-v1/double-jump.json', '/characters/xgod/mobility-v1/');
        this.load.multiatlas('xgod_butt_bomb', '/characters/xgod/mobility-v1/butt-bomb.json', '/characters/xgod/mobility-v1/');
      }
      if (isZGod) {
        this.load.multiatlas('zgod_double_jump', '/characters/z-god-v1/mobility-v1/double-jump.json', '/characters/z-god-v1/mobility-v1/');
        this.load.multiatlas('zgod_ground_punch', '/characters/z-god-v1/mobility-v1/ground-punch.json', '/characters/z-god-v1/mobility-v1/');
      }
      if(currentLevel>=3){
        this.load.multiatlas('ember_jets','/powerups/ember-jets-v1/jets.json','/powerups/ember-jets-v1/');
        if(useDrawnXGod)this.load.multiatlas('ember_xgod_dash','/powerups/ember-jets-v1/xgod.json','/powerups/ember-jets-v1/');
      }
      this.load.spritesheet('fire_blade','/powerups/fire-blade-v1/blade.png',{frameWidth:128,frameHeight:224});
      if(!isNativeHero)this.load.multiatlas('signature_special',isShadow?SHADOW_ART.folder+'throw.json':isElytron?ELYTRON_ART.folder+'special.json':isKai?'/characters/kai-thunderfall-v1/special.json':`/characters/signature-specials-v1/${selectedCharacterId}.json`,isShadow?SHADOW_ART.folder:isElytron?ELYTRON_ART.folder:isKai?'/characters/kai-thunderfall-v1/':'/characters/signature-specials-v1/');
      if(isKai)this.load.multiatlas('kai_thunder_beam','/characters/kai-thunderfall-v1/beams.json','/characters/kai-thunderfall-v1/');
      if(selectedCharacterId==='ezra')this.load.multiatlas('signature_pillar','/characters/signature-specials-v1/fx/ezra.json','/characters/signature-specials-v1/fx/');
      this.load.on("loaderror", (file: { key?: string }) => {
        if (file.key) failedAssetKeys.add(file.key);
      });

      if (currentLevel === 1) {
        loadGameImage(this.load, "lockwing", "enemies/lockwing.webp");
        loadGameImage(this.load, "lockwing_open", "enemies/lockwing-open.webp");
        loadGameImage(this.load, "platform_school_block", "platformer/school-rooftop-block.png");
        loadGameImage(this.load, "school_rooftop_panorama", thanksgiving?'seasonal/thanksgiving-v1/autumn-skyline.webp':"platformer/school-rooftop-panorama.png");
        loadGameImage(this.load, "platform_ink_hazard", "platformer/ink-hazard-generated.png");
        loadGameImage(this.load, "rooftop_spring_pad", "platformer/rooftop-spring-pad-generated.png");
      }
      if (currentLevel === 2) {
        loadGameImage(this.load, "platform_graveyard_block", "platformer/graveyard-moss-block.png");
        loadGameImage(this.load, "graveyard_moonlit_panorama", "platformer/graveyard-moonlit-panorama.png");
        loadGameImage(this.load, "platform_fog_hazard", "platformer/fog-hazard-generated.png");
      }
      if (currentLevel === 3) {
        loadGameImage(this.load, "platform_furnace_block", "platformer/furnace-block-generated.png");
        loadGameImage(this.load, "platform_lava_hazard", "platformer/lava-hazard-generated.png");
        loadGameImage(this.load, "rooftop_spring_pad", "platformer/rooftop-spring-pad-generated.png");
      }
      if (currentLevel === 4) {
        for(const [key,path] of [['kilina_frost_hex','frost-hex'],['kilina_ice_shard','ice-shard'],['kilina_shadow_crescent','shadow-crescent'],['kilina_ice_prison','ice-prison']])loadGameImage(this.load,key,`bosses/kilina-combat-v2/${path}.png`);
        loadGameImage(this.load, "platform_witchwood_block", "platformer/graveyard-moss-block.png");
        loadGameImage(this.load, "platform_witchwood_hazard", "platformer/fog-hazard-generated.png");
        loadGameImage(this.load, "witchwood_panorama", "platformer/witchwood-panorama-generated.png");
        loadGameImage(this.load, "witchwood_parallax", "platformer/witchwood-parallax-generated.png");
        loadGameImage(this.load, "rooftop_spring_pad", "platformer/rooftop-spring-pad-generated.png");
      }
      if (currentLevel === FINAL_LEVEL) {
        loadGameImage(this.load, "platform_dread_planet_block", "platformer/dread-planet-block-generated.png");
        loadGameImage(this.load, "void_regent_pencil_panorama", "platformer/void-regent-pencil-panorama-generated.png");
        loadGameImage(this.load, "platform_void_hazard", "platformer/void-hazard-generated.png");
        loadGameImage(this.load, "rooftop_spring_pad", "platformer/rooftop-spring-pad-generated.png");
      }
      if (isXGod && useSideScrollXGodRun) {
        if (useDrawnXGod) {
          const folder='characters/xgod/drawn-v1';
          if(hasKaiArm()){
            const armFolder = 'characters/xgod/kai-arm-v1';
            const armSheets = {xgod_kai_arm:'arm', xgod_kai_arm_run:'run-v2', xgod_kai_arm_crouch:'crouch', xgod_kai_arm_jump:'jump'};
            for (const [key, sheet] of Object.entries(armSheets)) {
              loadGameSheet(this.load,key,`${armFolder}/${sheet}.png`,{frameWidth:768,frameHeight:512});
            }
            this.load.json('xgod_kai_arm_meta',`${armFolder}/muzzles.json`);
          }
          if(availablePowers.includes('frost')){
            for(const action of XGOD_FROST_ACTIONS)this.load.multiatlas('hero_frost_'+action,XGOD_FROST_FOLDER+action+'.json',XGOD_FROST_FOLDER);
            this.load.json('xgod_frost_meta',XGOD_FROST_FOLDER+'metadata.json');
          }
          for (const action of ['idle','run','jump','attack','crouch','skid','blaster-idle','blaster-run','blaster-jump','blaster-attack','blaster-crouch','blaster-skid','sword-idle','sword-jump','sword-crouch','sword-skid']) {
            const sheet = action === 'run' ? 'run-swing' : action === 'blaster-run' ? 'blaster-run-stride' : action;
            loadGameSheet(this.load,`runner_${action}`,`${folder}/${sheet}.png`,{frameWidth:768,frameHeight:512});
          }
          if(availablePowers.some(p=>p==='frost'||p==='ember'||p==='storm')){
            loadGameSheet(this.load,'runner_elemental-run',`${folder}/run.png`,{frameWidth:768,frameHeight:512});
          }
          loadGameSheet(this.load,'xgod_side_scroll_fire_sword_run_v1',`${folder}/sword-run.png`,{frameWidth:768,frameHeight:512});
          loadGameSheet(this.load,'xgod_side_scroll_fire_sword_attack_v1',`${folder}/sword-attack.png`,{frameWidth:768,frameHeight:512});
          loadGameSheet(this.load,'runner_damage',`${folder}/damage.png`,{frameWidth:768,frameHeight:512});
          loadGameSheet(this.load,'hero_death',`${folder}/death.png`,{frameWidth:768,frameHeight:512});
          this.load.spritesheet('runner_blaster-aim-up',`${folder}/blaster-aim-up.webp`,{frameWidth:768,frameHeight:512});
          this.load.spritesheet('runner_blaster-aim-up-diag',`${folder}/blaster-aim-up-diag.webp`,{frameWidth:768,frameHeight:512});
          this.load.spritesheet('runner_blaster-aim-down',`${folder}/blaster-aim-down.webp`,{frameWidth:768,frameHeight:512});
          this.load.json('xgod_drawn_meta',`${folder}/metadata-gun-run-v2.json`);
        } else {
        loadGameImage(this.load, "xgod_damage_pose", "characters/xgod/runner-blaster-v1/damage-pose-v1.png");
        loadGameImage(this.load, "xgod_death_pose", "characters/xgod/runner-blaster-v1/death-pose-v1.png");
        loadGameSheet(this.load, "xgod_side_scroll_fire_sword_run_v1", "xgod_side_scroll_fire_sword_run_v1.png", {
          frameWidth: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE,
          frameHeight: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE
        });
        loadGameSheet(this.load, "xgod_side_scroll_fire_sword_attack_v1", "xgod_side_scroll_fire_sword_attack_v1.png", {
          frameWidth: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE,
          frameHeight: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE
        });
        ["idle", "run", "jump", "attack", "crouch", "sword-idle", "sword-run", "sword-jump", "sword-attack", "sword-crouch"].forEach((action) => {
          const revisedPose = ["sword-idle", "sword-jump", "sword-crouch"].includes(action);
          const spriteSet = action === "sword-jump" ? "jump-v3" : action === "sword-idle" ? "sword-idle-v3" : revisedPose ? "motion-v2" : action.startsWith("sword-") ? "runner-sword-v1" : "runner-v4";
          loadGameSheet(this.load, `runner_${action}`, `characters/xgod/${spriteSet}/${action}.png`, { frameWidth: 512, frameHeight: 512, endFrame: action === "sword-jump" ? 7 : action.endsWith("jump") || revisedPose && action.endsWith("crouch") ? 5 : action.endsWith("crouch") || action.endsWith("idle") ? 3 : 7 });
        });
        ["idle", "run", "jump", "attack", "crouch"].forEach((action) => {
          loadGameSheet(this.load, `runner_blaster-${action}`, `characters/xgod/${action === "run" ? "blaster-run-v3" : action === "jump" ? "jump-v3" : "motion-v2"}/blaster-${action}.png`, { frameWidth: 512, frameHeight: 512, endFrame: action === "run" ? 15 : action === "crouch" ? 5 : action === "idle" ? 3 : 7 });
        });
        this.load.json("xgod_motion_v2_meta", "characters/xgod/motion-v2/metadata.json");
        this.load.json("xgod_jump_v3_meta", "characters/xgod/jump-v3/metadata.json");
        this.load.json("xgod_blaster_run_v3_meta", "characters/xgod/blaster-run-v3/metadata.json");
        }
      }
      loadGameImage(this.load, "checkpoint_flag", "platformer/checkpoint-flag-generated.png");
      loadGameImage(this.load, "end_gate", "platformer/end-gate-generated.png");
      loadGameImage(this.load, "gold_pickup", "gold_pickup.png");
      loadGameImage(this.load, "heart", "heart_sprite.png");
      loadForegroundArt(this.load, currentLevel);
      for (const asset of routeAssetManifest(currentLevel)) {
        loadGameImage(this.load, asset.key, asset.path);
      }
      loadMetalSlugAssets(this.load, selectedCharacterId);
      if (!christmas || currentLevel > 3) loadParallaxScenery(this.load, currentLevel);
      loadGameImage(this.load, "shield_pickup", "ink_shield_power.png");
      loadGameImage(this.load, "gravity_pickup", "doodles/gravity_core.png");
      availablePowers.forEach(id=>loadGameImage(this.load, `equipment_${id}`,POWERUPS[id].icon));
      // Load animated art only for the equipment and pickups this stage can display.
      const workshopPickups=new Set<string>([...availablePowers,'heart','shield','gravity']);
      if(hasKaiArm())workshopPickups.add('kai-arm');
      if(gunUpgradePlans.length)for(const id of ['rapid','fan','homing'])workshopPickups.add(id);
      if(level.rooftopRush)workshopPickups.add('rush-star');
      workshopPickups.forEach(id=>loadWorkshopPickup(this.load,id));
      if (!isNativeHero) {
        (Object.keys(GUN_UPGRADES) as GunUpgradeId[]).forEach(mode => {
          loadGameImage(this.load,`gun_upgrade_${mode}`, gunIconPath(mode));
        });
      }
      if (hasDinio || level.pickups.some(p => p.kind === 'dinio')) {
        loadGameImage(this.load, "dinio_pickup", "doodles/dinio_orb.png");
        loadGameImage(this.load, "dinio_shot", "doodles/dinio_shot.png");
        this.load.spritesheet('workshop_dinio','/workshop/v1/dinio.webp',{frameWidth:320,frameHeight:320,endFrame:15});
      }
      if (hasDoghost || level.pickups.some(p => p.kind === 'doghost')) {
        loadGameImage(this.load, "doghost_pickup", "doodles/doghost_orb.png");
        this.load.spritesheet('workshop_doghost','/workshop/v1/doghost.webp',{frameWidth:320,frameHeight:320,endFrame:15});
      }
      if (hasTeleportationC || level.pickups.some(p => p.kind === 'teleportation_c')) {
        loadTeleportHelper(this.load);
        loadGameImage(this.load, "teleportation_c_pickup", "doodles/teleportation_c_orb.png");
        loadGameSheet(this.load, "teleportation_c_walk", "characters/teleportation_c/walk.png", { frameWidth:256,frameHeight:360 });
        loadGameSheet(this.load, 'teleportation_c_dash','characters/teleportation_c/dash.png',{frameWidth:256,frameHeight:360});
        loadGameSheet(this.load, 'teleportation_c_attack','characters/teleportation_c/attack.png',{frameWidth:480,frameHeight:360});
      }
      if(thanksgiving)loadGameSheet(this.load,'autumn_leaves','seasonal/thanksgiving-v1/leaves.png',{frameWidth:128,frameHeight:128});
      loadGameImage(this.load, "shadow", "doodles/shadow_oval.png");
      loadGameImage(this.load, "enemy_hit_impact", "doodles/impact-vfx-generated.png");
      loadGameImage(this.load, "boss_tell_ring", "doodles/tell-ring-generated.png");
      loadGameImage(this.load, "projectile_static", isNativeHero||isElytron || isKai || isZGod || isXGod ? "doodles/attack_slash.png" :isShadow?"characters/shadow-kid-v1/black-hole.png": `characters/${selectedCharacterId}/projectile.png`);
      loadGameImage(this.load, "boss_fire_orb", "bosses/boss_fire_orb_v2.png");
      loadGameImage(this.load, "boss_ink_orb", "bosses/boss_ink_orb_v2.png");
      loadGameImage(this.load, "boss_bullet", "bosses/boss_bullet_v2.png");
      Object.values(BOSS_DEFINITIONS).forEach((boss) => {
        if (!level.enemies.some(enemy => enemy.bossId && BOSS_DEFINITIONS[enemy.bossId] === boss)) return;
        loadGameSheet(this.load, boss.textureKey, boss.assetPath, {
          frameWidth: boss.frameWidth,
          frameHeight: boss.frameHeight
        });
      });
      for(const id of FLOW_BOSSES)if(level.enemies.some(enemy=>enemy.bossId===id))loadGameSheet(this.load,'boss_flow_'+id,'/bosses/flow-v3/'+id+'.png',{frameWidth:640,frameHeight:640});
      level.enemies.filter(enemy => enemy.bossId).forEach(enemy => {
        const bossId = enemy.bossId as BossId;
        const visual = BOSS_ATTACK_VISUALS[bossId];
        if(bossId==='void_regent')loadGameSheet(this.load,'boss_stun_void_regent','bosses/void-regent-stun-v1/stun.png',{frameWidth:640,frameHeight:640});
        if(bossId==='turkey')loadGameSheet(this.load,bossDeathTexture(bossId),visual.path,{frameWidth:512,frameHeight:512});
        else this.load.multiatlas(bossDeathTexture(bossId), `/bosses/deaths-v1/${bossId}.json`, '/bosses/deaths-v1/');
        loadGameSheet(this.load, `boss_attack_${bossId}`, visual.path, {
          frameWidth: visual.frameWidth,
          frameHeight: visual.frameHeight
        });
      });

      level.backgrounds.forEach((backgroundKey) => {
        if (currentLevel <= 2) return;
        if (currentLevel === 4 || currentLevel === FINAL_LEVEL && backgroundKey === "void_regent_pencil_panorama") return;
        const path = backgroundKey.startsWith("space_") ? `doodles/${backgroundKey}.png` : `${backgroundKey}.png`;
        loadGameImage(this.load, backgroundKey, path);
      });

      if (grabArt) this.load.spritesheet(grabArt.key, grabArt.file, { frameWidth: grabArt.cell, frameHeight: grabArt.cell });
      if(hasNewMobilityArt(selectedCharacterId))this.load.multiatlas('hero_mobility',isShadow?SHADOW_ART.folder+'mobility.json':isElytron?ELYTRON_ART.folder+'mobility.json':isKai?KAI_ART.folder+'mobility.json':`/characters/mobility-v2/${selectedCharacterId}.json`,isShadow?SHADOW_ART.folder:isElytron?ELYTRON_ART.folder:isKai?KAI_ART.folder:'/characters/mobility-v2/');
      if (isZGod) {
        this.load.json('hero_equipment_meta', 'characters/z-god-v1/metadata.json');
        for (const power of availablePowers) for (const action of ['run','jump','idle','attack','crouch']) {
          loadGameSheet(this.load, `hero_${power}_${action}`, `characters/z-god-v1/${power}-${action}.png`, {frameWidth:768,frameHeight:512});
        }
        for (const [key, action] of [['character_walk','run'],['character_jump','jump'],['character_attack','attack']]) {
          loadGameSheet(this.load, key, `characters/z-god-v1/hands-${action}.png`, {frameWidth:768,frameHeight:512});
        }
        loadGameImage(this.load, 'character_idle', 'characters/z-god-v1/idle.png');
        for (const action of ['idle','crouch','dash','react','victory']) {
          loadGameSheet(this.load, `z_${action}`, `characters/z-god-v1/extras-${action}.png`, {frameWidth:768,frameHeight:512});
        }
        loadGameSheet(this.load, 'hero_death', 'characters/z-god-v1/death-collapse.png', {frameWidth:768,frameHeight:512});
      } else if (isNativeHero) {
        if(isKlause)loadKillerKlauseAssets(this.load);else loadTurkeyKingAssets(this.load);
      } else if (isShadow) {
        for(const action of ['idle','run','jump','throw','crouch','hurt'])this.load.multiatlas('shadow_'+action,SHADOW_ART.folder+action+'.json',SHADOW_ART.folder);
        loadGameSheet(this.load,'hero_death',SHADOW_ART.folder+'death.png',{frameWidth:512,frameHeight:384});
      } else if (isElytron) {
        for(const sheet of ['movement','locomotion','combat','reactions','fx','extras','mobility'])this.load.multiatlas('elytron_'+sheet,ELYTRON_ART.folder+sheet+'.json',ELYTRON_ART.folder);
      } else if (isKai) {
        for(const sheet of ['movement','combat','reactions','sword','fx'])this.load.multiatlas('kai_'+sheet,KAI_ART.folder+sheet+'.json',KAI_ART.folder);
        loadGameImage(this.load, 'character_crouch', KAI_ART.folder+'crouch.webp');
      } else if (!isXGod) {
        this.load.json('hero_equipment_meta','characters/equipment-v4/metadata.json');
        for(const power of availablePowers)for(const action of ['run','jump','idle','attack']){
          loadGameSheet(this.load, `hero_${power}_${action}`,`characters/equipment-v4/${selectedCharacterId}-${power}-${action}.png`,{frameWidth:768,frameHeight:512});
        }
        loadGameSheet(this.load, 'hero_death','characters/equipment-v4/'+selectedCharacterId+'-death-collapse.png',{frameWidth:768,frameHeight:512});
        const legacyTeleport=selectedCharacterId==='teleportation_c';
        const unarmedNico=selectedCharacterId==='nico';
        loadGameSheet(this.load, "character_walk", legacyTeleport ? `characters/${selectedCharacterId}/walk.png` : unarmedNico ? 'characters/equipment-v4/nico-hands-run.png' : `characters/playable-v3/${selectedCharacterId}-run.png`, {
          frameWidth: legacyTeleport ? CHARACTER_WALK_FRAME_WIDTH : unarmedNico ? 768 : 640,
          frameHeight: legacyTeleport ? CHARACTER_WALK_FRAME_HEIGHT : 512
        });
        loadGameSheet(this.load, "character_attack", legacyTeleport ? `characters/${selectedCharacterId}/attack.png` : unarmedNico ? 'characters/equipment-v4/nico-hands-attack.png' : `characters/playable-v3/${selectedCharacterId}-attack.png`, {
          frameWidth: legacyTeleport ? CHARACTER_ATTACK_FRAME_WIDTH : unarmedNico ? 768 : 640,
          frameHeight: legacyTeleport ? CHARACTER_ATTACK_FRAME_HEIGHT : 512
        });
        loadGameSheet(this.load, "character_jump", unarmedNico ? 'characters/equipment-v4/nico-hands-jump.png' : `characters/playable-v3/${selectedCharacterId}-jump.png`, {frameWidth:unarmedNico?768:640,frameHeight:512});
        loadGameImage(this.load, "character_idle", unarmedNico ? 'characters/equipment-v4/nico-hands-idle.png' : `characters/playable-v3/${selectedCharacterId}-idle.png`);
        if(legacyTeleport)loadGameImage(this.load, 'character_land','characters/playable-v3/teleportation_c-land.png');
        loadGameImage(this.load, "character_dash", `characters/${selectedCharacterId}/dash.png`);
        loadGameImage(this.load, "character_hurt", `characters/${selectedCharacterId}/dazed.png`);
        loadGameImage(this.load, "character_crouch", unarmedNico ? 'characters/equipment-v4/nico-hands-crouch.png' : `characters/playable-v3/${selectedCharacterId}-crouch.png`);
      } else if (playerSprite) {
        loadGameSheet(this.load, "player_walk", playerSprite, { frameWidth: FRAME_WIDTH, frameHeight: FRAME_HEIGHT });
      } else if (!useSideScrollXGodRun) {
        loadGameSheet(this.load, "player_walk_internal", "player_walk.png", { frameWidth: FRAME_WIDTH, frameHeight: FRAME_HEIGHT });
        loadGameSheet(this.load, "xgod_platformer_run", "xgod_platformer_run.png", { frameWidth: FRAME_WIDTH, frameHeight: FRAME_HEIGHT });
        loadGameSheet(this.load, "xgod_side_scroll_run_v1", "xgod_side_scroll_run_v1.png", {
          frameWidth: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE,
          frameHeight: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE
        });
        loadGameSheet(this.load, "xgod_side_scroll_sprint_run_v1", "xgod_side_scroll_sprint_run_v1.png", {
          frameWidth: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE,
          frameHeight: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE
        });
        loadGameSheet(this.load, "xgod_side_scroll_jump_v1", "xgod_side_scroll_jump_v1.png", {
          frameWidth: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE,
          frameHeight: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE
        });
        loadGameSheet(this.load, "xgod_side_scroll_attack_v2", "xgod_side_scroll_attack_v2.png", {
          frameWidth: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE,
          frameHeight: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE
        });
        loadGameSheet(this.load, "xgod_side_scroll_fire_sword_run_v1", "xgod_side_scroll_fire_sword_run_v1.png", {
          frameWidth: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE,
          frameHeight: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE
        });
        loadGameSheet(this.load, "xgod_side_scroll_fire_sword_attack_v1", "xgod_side_scroll_fire_sword_attack_v1.png", {
          frameWidth: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE,
          frameHeight: XGOD_SIDE_SCROLL_RUN_FRAME_SIZE
        });
        loadGameImage(this.load, "player_jump", "player_jump.png");
        loadGameImage(this.load, "player_attack", "player_attack.png");
        loadGameImage(this.load, "player_dash", "player_dash.png");
        loadGameSheet(this.load, "player_sword_walk", "player_sword_walk.png", { frameWidth: 232, frameHeight: 327 });
        loadGameSheet(this.load, "xgod_platformer_sword_run", "xgod_platformer_sword_run.png", { frameWidth: XGOD_SWORD_RUN_FRAME_WIDTH, frameHeight: FRAME_HEIGHT });
        loadGameSheet(this.load, "player_sword_attack", "player_sword_attack.png", { frameWidth: 350, frameHeight: 332 });
      }

      for(const kind of Object.keys(ENEMY_MOTION) as GroundFoe[]) {
        if(!level.enemies.some(enemy=>enemy.kind===kind)&&!encounterPlans.some(plan=>plan.waves.some(wave=>wave.some(enemy=>enemy.kind===kind))))continue;
        this.load.spritesheet(reactionKey(kind,currentLevel), '/enemies/reactions-v1/'+foeAsset(kind,currentLevel)+'.webp', {frameWidth:REACTION_CELL, frameHeight:REACTION_CELL});
        const asset = foeAsset(kind,currentLevel);
        const folder = '/enemies/' + foeFolder(kind) + '/';
        const compact = ['grunt','giant','spider','alien','dasher','tagger','bumper'].includes(asset);
        this.load.multiatlas(foeTexture(kind), folder + asset + '.json', compact ? '/enemies/compact-v1/' : folder);
      }
    }

    function create(this: Phaser.Scene) {
      const scene = this;
      if (branchingRoutes.length) scene.physics.world.setBounds(0,-1150,worldWidth,cityBottom+1150);
      else scene.physics.world.setBounds(0, 0, worldWidth, WORLD_HEIGHT);
      scene.cameras.main.setBounds(0, 0, worldWidth, SCREEN_HEIGHT);
      scene.cameras.main.setDeadzone(230, 120);

      makeBackground(scene);
      makeCinderShockwaveTexture(scene);
      makeAnimations(scene);
      makeWorkshopAnimations(scene);
      makeKaiArtAnimations(scene);

      platforms = scene.physics.add.staticGroup();
      hazards = scene.physics.add.staticGroup();
      enemies = scene.physics.add.group({ allowGravity: true });
      pickups = scene.physics.add.group({ allowGravity: false });
      projectiles = scene.physics.add.group({ allowGravity: false });
      fireBlades = new FireBlades(scene,projectiles);
      chargeEffects = new ChargedBlasterEffects(scene,()=>inkColor(cosmeticsRef.current,true));
      combatEffects = new CombatEffects(scene,()=>cosmeticsRef.current);
      const shotArtwork = scene.add.graphics();
      shotArtwork.fillStyle(0x1c1824).fillEllipse(2, 2, 32, 17);
      shotArtwork.fillStyle(0xf4f0b3).fillEllipse(5, 4, 25, 12);
      shotArtwork.fillStyle(0xc9f98f).fillEllipse(11, 6, 16, 7);
      shotArtwork.lineStyle(2, 0xffffff, 0.9).lineBetween(15, 5, 27, 5);
      shotArtwork.generateTexture("player_ink_shot", 36, 22);
      shotArtwork.destroy();
      checkpoints = scene.physics.add.staticGroup();

      archBackGfx = scene.add.graphics().setDepth(0);
      archRailGfx = scene.add.graphics().setDepth(0.5);
      terrainDetail = scene.add.graphics().setDepth(2);
      level.platforms.forEach((rect) => addPlatform(scene, rect));
      const cityObstacleSetup: Array<()=>void> = [];
      if (branchingRoutes.length) {
        updateSubway=buildCityRoutes(scene, rect => {
          const tile = rect.h <= 56 ? 'platform' : 'face';
          if (hasForegroundArt(scene)) {
            addForegroundTiles(scene,rect.x,rect.y,rect.w,rect.h,tile,220,Math.min(rect.h,96)).setDepth(1);
          } else {
            scene.add.rectangle(rect.x,rect.y,rect.w,rect.h,0x524051).setOrigin(0).setDepth(1);
          }
          const surface=scene.add.rectangle(rect.x+rect.w/2,rect.y+rect.h/2,rect.w,rect.h,0,0);
          scene.physics.add.existing(surface,true);
          surface.setData('oneWay',rect.h<=56).setData('underground',rect.y>=800);
          platforms.add(surface); return surface;
        }, point => addPickup(scene,point), (plan,surface) => addEnemy(scene,plan,surface).setData('cityPatrol',true),{
          crumble:plan=>cityObstacleSetup.push(()=>addCrumblingPlatform(scene,plan)),
          lift:plan=>cityObstacleSetup.push(()=>addMovingPlatform(scene,plan)),
          vent:plan=>cityObstacleSetup.push(()=>addTimedVent(scene,plan)),
        },currentLevel);
      }
      level.hazards.forEach((rect) => addHazard(scene, rect));
      level.checkpoints.forEach((point, index) => addCheckpoint(scene, point.x, point.y, index));
      level.pickups.filter((pickup) => {
        if (pickup.requiresBossDefeat) return false;
        if (pickup.kind === "dinio") return !dinioUnlocked;
        if (pickup.kind === "doghost") return !doghostUnlocked && !encounterPlans.some(plan=>plan.kind==='rescue');
        if (pickup.kind === "teleportation_c") return !teleportationCUnlocked;
        return true;
      }).forEach((pickup) => addPickup(scene, pickup));
      routePowers.forEach(plan=>addPowerStation(scene,plan));
      makeGunUpgradeTextures(scene);
      gunUpgradePlans.forEach(plan=>addGunStation(scene,plan));
      level.enemies.forEach((enemy) => addEnemy(scene, enemy));
      if (level.enemies.some(enemy => enemy.kind === "boss")) {
        bossAttackWarning = scene.add.graphics().setDepth(14);
        bossGuardVisual = scene.add.graphics().setDepth(17);
      }
      level.springPads?.forEach((plan) => addSpringPad(scene, plan));
      if (currentLevel === 4) scene.add.text(authoredGroundX(4, 2940), 305, "JUMP ONTO THE RUINS", {
        fontFamily: "Gochi Hand, sans-serif", fontSize: "20px", color: "#f8d7f0", stroke: "#342537", strokeThickness: 4
      }).setDepth(7);
      const firstBounceTarget = level.enemies.find(enemy => enemy.bounceLane);
      if (firstBounceTarget) {
        stompHint = scene.add.text(firstBounceTarget.x - 210, 288, "HOLD JUMP TO BOUNCE HIGH", {
          fontFamily: "Gochi Hand, sans-serif", fontSize: "22px", color: "#d8f5af", stroke: "#263020", strokeThickness: 4
        }).setOrigin(0.5).setDepth(7);
      }
      if (level.rooftopRush) {
        makeRooftopStarTexture(scene);
        addRooftopRushStars(scene);
        rushHud = scene.add.text(viewport.width - Math.max(24,viewport.safeRight), 110, "", {
          fontFamily: "Gochi Hand, sans-serif", fontSize: "23px", color: "#f4dcff",
          stroke: "#271d36", strokeThickness: 5
        }).setOrigin(1, 0).setScrollFactor(0).setDepth(83).setVisible(false);
      }

      if(isKai){
        scene.anims.create({key:'kai_pellet',frames:[0,1,2,3].map(frame=>({key:'kai_fx',frame:String(frame)})),frameRate:18,repeat:-1});
        scene.anims.create({key:'kai_victory',frames:[8,9,10,11].map(frame=>({key:'kai_reactions',frame:String(frame)})),frameRate:7,repeat:-1});
      }
      if(isElytron)scene.anims.create({key:'elytron_pulse',frames:[0,1,2,3].map(frame=>({key:'elytron_fx',frame:String(frame)})),frameRate:14,repeat:-1});
      if(currentLevel===FINAL_LEVEL){
        regentRifts=new RegentRiftEffects(scene);
      }
      scene.events.on(Phaser.Scenes.Events.RESUME,()=>{regentResumePending=true;});
      scene.events.on(Phaser.Scenes.Events.PAUSE, () => { equipmentAttackQueuedAt = -9999; });
      const playerKey = getPlayerWalkTexture(scene);
      player = scene.physics.add.sprite(checkpoint.x, checkpoint.y, playerKey, 0);
      if (useDrawnXGod) {
        const updateWardrobe = () => {
          const style = cosmeticsRef.current;
          if (!wardrobe && (style.face !== 'classic' || style.head !== 'classic' || style.outfit !== 'classic')) wardrobe = new XGodWardrobe(scene);
          wardrobe?.update(heroDeathVisual ?? xgodDamagePose ?? heroCelebration?.visibleSprite ??
            signature?.visibleSprite ?? mobility?.visibleSprite ?? player, style);
        };
        scene.events.on(Phaser.Scenes.Events.PRE_RENDER, updateWardrobe);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.PRE_RENDER, updateWardrobe));
      }
      player.setDepth(20).setCollideWorldBounds(false).setDragX(0).setMaxVelocity(520, 900);
      if(currentLevel===4)playerFreeze=new PlayerFreeze(scene,player);
      heroCelebration=new HeroCelebration(scene,selectedCharacterId,()=>playSfx('swordSwing',{volume:.35,pitch:.85}));
      const playerScale = isXGod
        ? (useSideScrollXGodRun ? 0.3 : 0.36)
        : 0.34;
      player.setScale(isShadow?SHADOW_ART.scale:isElytron?ELYTRON_ART.scale:isKai?KAI_ART.scale:playerScale * PLAYER_VISUAL_SCALE_MULTIPLIER);
      player.body.setSize(isXGod ? 58 : 70, isXGod ? 126 : 132, true);
      if(!isXGod){
        const baseline=isNativeHero?600:isShadow?352:isKai?KAI_ART.baseline:selectedCharacterId==='teleportation_c'?344:480;
        player.setOrigin(.5,baseline/player.height);
        player.body.setSize(heroBodyWidth,heroBodyHeight,false).setOffset((player.width-heroBodyWidth)/2,baseline-heroBodyHeight);
      }
      if (isXGod && useSideScrollXGodRun) {
        player.setOrigin(0.5, 480 / 512).setScale(0.4);
        player.body.setSize(96, 270, false).setOffset((player.width-96)/2, 210);
      }
      if(!isXGod||useDrawnXGod)sizePlayerBody(player,selectedCharacterId,false);
      placePlayerOnPlatform(checkpoint.x, getPlatformStandY(checkpoint.x) ?? checkpoint.y);
      if (isXGod && useSideScrollXGodRun) player.setTexture(playerPosePrefix()+'idle', 0);
      powerAura=scene.add.graphics().setDepth(23);
      if(currentLevel>=3)emberJets=new EmberJets(scene,player,useDrawnXGod);
      powerHud=scene.add.text(viewport.width-viewport.safeRight,72,'',{fontFamily:'Gochi Hand, sans-serif',fontSize:'18px',align:'right',color:'#fff4d6',stroke:'#19182e',strokeThickness:4})
        .setOrigin(1,0).setScrollFactor(0).setDepth(82);
      if(selectedCharacterId==='teleportation_c')teleportHud=scene.add.text(viewport.width-viewport.safeRight,122,'',{fontFamily:'Gochi Hand, sans-serif',fontSize:'17px',color:'#cfb6ff',stroke:'#19182e',strokeThickness:4})
        .setOrigin(1,0).setScrollFactor(0).setDepth(82);
      checkpoint = { x: checkpoint.x, y: player.y };
      supplyCrates=new SupplyCrateRuntime(scene,cratePlans,supplyCrateState,{
        changed:state=>{supplyCrateState=state;syncStats();},
        collect:reward=>{
          if(reward==='health'||isTurkeyKing){
            playerHealth=Math.min(100,playerHealth+30);
            showCompanionJoinNotice(scene,'HEALTH +30','#a9f5bf');
          }else{
            if(equipment.active!=='blaster')applyEquipment(scene,'blaster');
            equipment=upgradeGun(equipment,reward);
            battlefield?.popupCallout(player.x,player.y-68,GUN_CALLOUTS[reward],'#'+GUN_UPGRADES[reward].color.toString(16));
            showCompanionJoinNotice(scene,GUN_UPGRADES[reward].name.toUpperCase(),'#'+GUN_UPGRADES[reward].color.toString(16));
          }
          playSfx('powerup');syncStats();
        }
      });
      battlefield=new MetalSlugBattlefield(scene,currentLevel,level.endX,{
        player,
        platforms,
        enemies,
        cameraMotion:()=>cameraMotionRef.current&&!isPausedRef.current,
        grenadeStyle:()=>cosmeticsRef.current.grenade,
        onDamageEnemy:(enemy,damage,isBlast)=>damageEnemy(scene,enemy,damage,false,false,isBlast),
        onHealPlayer:amount=>{playerHealth=Math.min(100,playerHealth+amount);syncStats();},
        onGrantScore:points=>{currentScore+=points;syncStats();},
        onGrantWeapon:upgrade=>{
          if(equipment.active!=='blaster')applyEquipment(scene,'blaster');
          equipment=upgradeGun(equipment,upgrade);
          battlefield?.popupCallout(player.x,player.y-68,GUN_CALLOUTS[upgrade],'#'+GUN_UPGRADES[upgrade].color.toString(16));
          playSfx('powerup');syncStats();
        },
        onTriggerHitStop:ms=>triggerHitStop(scene,ms),
        canReceiveWeaponUpgrade:()=>!isNativeHero,
        onExplosion:(x,y,radius,damage)=>{
          setPieces?.damageStructuresInRadius(x,y,radius,damage);
          miniBoss?.damageInRadius(x,y,radius,damage);
          bossArenaCombat?.damageInRadius(x,y,radius,damage);
        }
      },viewport.width,isXGod?6:4);
      setPieces=new InteractiveSetPiecesRuntime(scene,currentLevel,level.endX,{
        player,
        enemies,
        cameraMotion:()=>cameraMotionRef.current&&!isPausedRef.current,
        onDamageEnemy:(enemy,damage,isBlast)=>damageEnemy(scene,enemy,damage,false,false,isBlast),
        onGrantScore:points=>{currentScore+=points;syncStats();},
        onSpawnDrop:(x,y,kind)=>battlefield?.spawnDropPublic(x,y,kind),
        onPopupCallout:(x,y,text,color)=>battlefield?.popupCallout(x,y,text,color),
        onTriggerHitStop:ms=>triggerHitStop(scene,ms)
      });
      miniBoss=new MiniBossRuntime(scene,currentLevel,{
        player,
        projectiles,
        difficulty,
        cameraMotion:()=>cameraMotionRef.current&&!isPausedRef.current,
        onGrantScore:points=>{currentScore+=points;syncStats();},
        onSpawnDrop:(x,y,kind)=>battlefield?.spawnDropPublic(x,y,kind),
        onPopupCallout:(x,y,text,color)=>battlefield?.popupCallout(x,y,text,color),
        onShowGoArrow:now=>battlefield?.showGoArrow(now),
        onTriggerHitStop:ms=>triggerHitStop(scene,ms),
        onDamagePlayer:dmg=>damagePlayer(scene,dmg,false)
      });
      bossArenaCombat=new BossArenaRuntime(scene,{
        player,
        enemies,
        projectiles,
        getPlayerHealthRatio:()=>playerHealth/100,
        cameraMotion:()=>cameraMotionRef.current&&!isPausedRef.current,
        onDamageBoss:(foe,dmg)=>damageEnemy(scene,foe,dmg,false,false,true),
        onSpawnDrop:(x,y,kind)=>battlefield?.spawnDropPublic(x,y,kind),
        onPopupCallout:(x,y,text,color)=>battlefield?.popupCallout(x,y,text,color),
        onTriggerHitStop:ms=>triggerHitStop(scene,ms)
      });
      doodleSlug=new DoodleSlugRuntime(scene,currentLevel,viewport.width,{
        player,
        projectiles,
        enemies,
        platforms,
        isXGod,
        isKai,
        heroId: selectedCharacterId,
        isMiniBossDefeated:()=>Boolean(miniBoss?.read()?.defeated),
        cameraMotion:()=>cameraMotionRef.current&&!isPausedRef.current,
        onDamageEnemy:(enemy,damage,isBlast)=>damageEnemy(scene,enemy,damage,false,false,isBlast),
        onExplosion:(x,y,radius,damage,source)=>{
          setPieces?.damageStructuresInRadius(x,y,radius,damage);
          miniBoss?.damageInRadius(x,y,radius,damage,source ?? 'blast');
          bossArenaCombat?.damageInRadius(x,y,radius,damage);
        },
        onPopupCallout:(x,y,text,color)=>battlefield?.popupCallout(x,y,text,color),
        onTriggerHitStop:ms=>triggerHitStop(scene,ms)
      });
      controlHints=new LevelOneControlHints(scene,currentLevel);
      if (grabArt) {
        finisher = new CampaignFinisher(scene);
        scene.events.on(Phaser.Scenes.Events.PAUSE, () => {
          closeAttack.cancel();
          equipmentAttackQueuedAt = -9999;
        });
      }
      xgodDash=isXGod?new XGodDashController(scene):null;
      damageVignette=scene.add.graphics().setScrollFactor(0).setDepth(96).setAlpha(0);
      shieldOverlay=scene.add.graphics().setDepth(17);
      drawDamageVignette(viewport.width,SCREEN_HEIGHT);
      if (hasDinio) spawnDinioCompanion(scene);
      if (hasDoghost) spawnDoghostCompanion(scene);
      if (hasTeleportationC) spawnTeleportationCCompanion(scene);
      lastGroundedAt = scene.time.now;
      level.movingPlatforms?.forEach(plan => addMovingPlatform(scene, plan));
      level.crumblingPlatforms?.forEach(plan=>addCrumblingPlatform(scene,plan));
      level.timedVents?.forEach(plan=>addTimedVent(scene,plan));
      cityObstacleSetup.forEach(setup=>setup());
      if(level.platformRoute)platformRoute=new PlatformRouteRuntime(scene,level.platformRoute,player,currentLevel,()=>damagePlayer(scene,12,false));
      for (const route of level.extraPlatformRoutes ?? []) {
        extraPlatformRoutes.push(new PlatformRouteRuntime(scene, route, player, currentLevel, () => damagePlayer(scene, 12, false)));
      }
      routeEncounters = encounterPlans.map(plan => new RouteEncounterRuntime(scene, plan, {
        player,
        gate: locked => {
          const body=player.body as Phaser.Physics.Arcade.Body;
          const camera=scene.cameras.main;
          if(locked){
            const left=plan.entry-100,width=plan.exit-left;
            body.setBoundsRectangle(new Phaser.Geom.Rectangle(left,-WORLD_HEIGHT*2,width,WORLD_HEIGHT*4)).setCollideWorldBounds(true,0,0);
            camera.setBounds(left,0,width,SCREEN_HEIGHT);
          }else if(!bossArenaCameraLocked){
            body.setBoundsRectangle(undefined).setCollideWorldBounds(false);
            camera.setBounds(0,0,worldWidth,SCREEN_HEIGHT);
          }
        },
        spawn: enemy => {
          if(enemy.kind!=='lockwing')return addEnemy(scene,{...enemy,kind:enemy.kind});
          const sprite = enemies.create(enemy.x,enemy.y,'lockwing') as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
          sprite.setDisplaySize(150,118).setDepth(14)
            .setData('kind','lockwing').setData('hp',6).setData('maxHp',6)
            .setData('baseScale',sprite.scaleX).setData('attackState','patrol').setData('move','vertical_patrol');
          sprite.body.setAllowGravity(false).setSize(sprite.width*.66,sprite.height*.65,true);
          return sprite;
        },
        updateGateGuard:(enemy,delta)=>updateLockwingVolley(scene,enemy,player,projectiles,delta),
        clearGateGuard:enemy=>{if(enemy.getData('kind')==='lockwing')clearLockwingCombat(enemy,projectiles);},
        rescued: () => isNativeHero||doghostUnlocked,
        releaseDoghost: () => addPickup(scene, {kind:'doghost',x:plan.marker.x,y:plan.marker.y}),
        complete: id => {
          if (completedEncounters.has(id)) return;
          completedEncounters.add(id);
          currentScore += id==='dread_citadel_hold'?600:id==='rooftop_crossfire'||id==='dragon_approach'?500:id==='last_ferry'||id==='rooftop_gauntlet'||id==='graveyard_ambush'||id==='furnace_foundry_hold'||id==='witchwood_crossfire'?450:350;
          if (id==='rooftop_runout'||id==='rooftop_crossfire'||id==='rooftop_gauntlet'||id==='dragon_approach'||id==='graveyard_ambush'||id==='furnace_foundry_hold'||id==='witchwood_crossfire') {
            playerHealth=Math.min(100,playerHealth+20);
          }
          if (id==='dread_citadel_hold') playerHealth=Math.min(100,playerHealth+25);
          if (id==='last_ferry'&&!isNativeHero) {shieldUnlocked=true;inkShieldReady=true;}
          if (plan.hold || plan.kind==='gate') battlefield?.showGoArrow(scene.time.now);
          syncStats();
        },
        collapse: elapsed => {
          // Falling follows behind the player with an initial warning, never ahead.
          const runoutStart = authoredGroundX(1, 10520);
          const runoutEnd = authoredGroundX(1, 11040);
          for (const ledge of crumbleLedges.filter(l => l.plan.x >= runoutStart && l.plan.x < runoutEnd)) {
            if (elapsed >= 4200+(ledge.plan.x-runoutStart)*5 && player.x>ledge.plan.x+ledge.plan.w+30 && ledge.state.phase==='ready') {
              ledge.state.phase='shaking';ledge.state.elapsed=0;
            }
          }
        },
        onFerry: () => lifts.some(({plan:lift,body}) => plan.kind==='ferry' && lift.x>=plan.entry && lift.x<plan.exit && player.body!.right>body.left && player.body!.left<body.right
          && Math.abs(player.body!.bottom-body.top)<8 && (player.body as Phaser.Physics.Arcade.Body).velocity.y>=-20)
      }, completedEncounters.has(plan.id)||Boolean(plan.gate&&checkpoint.x>plan.gate.x), viewport.width, Math.min(gameContainerRef.current!.clientWidth/viewport.width,gameContainerRef.current!.clientHeight/viewport.height)));
      scene.cameras.main.startFollow(player, true, 0.12, 0.12, 0, 45);
      if (currentLevel===1) footfallCamera = new FootfallCamera(scene.cameras.main,()=>cameraMotionRef.current&&!isPausedRef.current);

      endGate = scene.physics.add.staticSprite(level.endX, 410, "end_gate");
      endGate.setDepth(10);
      endGate.setDisplaySize(100, 172).refreshBody();
      endGate.body.setSize(76, 150).setOffset(12, 12);
      if (!bossDefeated) {
        bossTellMarker = scene.add.image(0, 0, "boss_tell_ring").setDepth(11).setAlpha(0.72).setVisible(false);
        bossVulnerabilityCue = new BossVulnerabilityCue(scene);
        if (currentLevel === 1 || currentLevel >= 4) bossTellMarker.setDisplaySize(150, 150);
        else bossTellMarker.setScale(0.75);
        bossBarrier = scene.add.rectangle(level.endX - 150, 320, 28, 480, 0x7c3aed, 0.3).setDepth(14);
        scene.physics.add.existing(bossBarrier, true);
        scene.physics.add.collider(player, bossBarrier);
        bossHudFrame = scene.add.rectangle(viewport.width / 2, 148, 420, 24, 0x111827, 0.82)
          .setStrokeStyle(3, 0xfef3c7)
          .setScrollFactor(0)
          .setDepth(84)
          .setVisible(false);
        bossHudFill = scene.add.rectangle(viewport.width / 2 - 202, 148, 404, 14, 0xef4444, 1)
          .setOrigin(0, 0.5)
          .setScrollFactor(0)
          .setDepth(85)
          .setVisible(false);
        bossHudText = scene.add.text(viewport.width / 2, 120, "GUARDIAN", {
          fontFamily: "Gochi Hand, sans-serif",
          fontSize: "22px",
          color: "#fda4af",
          stroke: "#111827",
          strokeThickness: 5
        }).setOrigin(0.5).setScrollFactor(0).setDepth(85);
        bossHudText.setVisible(false);
      }

      cursors = scene.input.keyboard!.createCursorKeys();
      attackKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      shootKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.C);
      jumpKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
      jumpAltKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
      dashKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.X);
      recallKey=scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.R);
      crouchKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      const aimUpKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      const bombKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.G);
      const bombAltKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      const dodgeKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
      const dodgeAltKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
      scene.data.set('msKeys',{aimUpKey,bombKey,bombAltKey,dodgeKey,dodgeAltKey});

      scene.physics.add.collider(player, platforms, undefined, (_, platform) => {
        if ((platform as Phaser.GameObjects.Rectangle).getData('underground') && !tunnel) return false;
        const platformBody = (platform as Phaser.GameObjects.Rectangle).body as Phaser.Physics.Arcade.StaticBody;
        const body = player.body as Phaser.Physics.Arcade.Body;
        return !(platform as Phaser.GameObjects.Rectangle).getData("oneWay") || (body.velocity.y >= 0 && body.prev.y + body.height <= platformBody.top + 8);
      });
      scene.physics.add.collider(enemies, platforms, undefined, (enemy, platform) => {
        const kind = (enemy as Phaser.Physics.Arcade.Sprite).getData("kind");
        if(kind==='ghost'||kind==='lockwing')return false;
        if(!(platform as Phaser.GameObjects.Rectangle).getData('oneWay'))return true;
        if(kind==='boss')return false;
        const body=(enemy as Phaser.Physics.Arcade.Sprite).body as Phaser.Physics.Arcade.Body;
        const surface=(platform as Phaser.GameObjects.Rectangle).body as Phaser.Physics.Arcade.StaticBody;
        return body.velocity.y>=0&&body.prev.y+body.height<=surface.top+8;
      });
      scene.physics.add.collider(projectiles, platforms, (projectile) => {
        const shot = projectile as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        if (!shot.active || !shot.body) return;
        if (shot.getData('chargedShot')) chargeEffects.impact(shot.x,shot.y,false);
        if (shot.getData('cosmeticInk') === 'snowball-rounds') spawnSnowballBurst(scene, shot.x, shot.y, Boolean(shot.getData('chargedShot')));
        if(shot.getData('bonusRicochet')>0){const v=shot.getData('bonusVelocity') as {x:number;y:number};const b=shot.body as Phaser.Physics.Arcade.Body;const x=b.blocked.left||b.blocked.right||b.touching.left||b.touching.right?-v.x:v.x,y=b.blocked.up||b.blocked.down||b.touching.up||b.touching.down?-v.y:v.y;shot.setVelocity(x,y).setRotation(Math.atan2(y,x)).setData('bonusVelocity',{x,y}).setData('bonusRicochet',shot.getData('bonusRicochet')-1);return;}
        uniqueProjectileWall(scene,shot);
      }, (_, platform) =>
        !(platform as Phaser.GameObjects.Rectangle).getData("oneWay"));
      if (battlefield) {
        scene.physics.add.overlap(projectiles, battlefield.propStaticGroup, (projectileObj, propObj) => {
          const projectile = projectileObj as Phaser.Physics.Arcade.Sprite;
          if (!projectile.active || projectile.getData('enemyProjectile')) return;
          const damage = Number(projectile.getData('damage')) || 2;
          const charged = Boolean(projectile.getData('chargedShot'));
          if (battlefield?.damageProp(propObj as Phaser.GameObjects.GameObject, damage)) {
            if (!charged) projectile.destroy();
            else chargeEffects.impact(projectile.x, projectile.y, false);
          }
        });
      }
      if (setPieces) {
        scene.physics.add.overlap(projectiles, setPieces.targetSwitchGroup, (projectileObj, switchObj) => {
          const projectile = projectileObj as Phaser.Physics.Arcade.Sprite;
          if (!projectile.active || projectile.getData('enemyProjectile')) return;
          const damage = Number(projectile.getData('damage')) || 2;
          if (setPieces?.hitSwitch(switchObj as Phaser.GameObjects.GameObject, damage)) {
            if (!projectile.getData('chargedShot')) projectile.destroy();
          }
        });
      }
      scene.physics.add.overlap(player, hazards, () => damagePlayer(scene, 12, false));
      scene.physics.add.overlap(player, enemies, (_, enemyObj) => handlePlayerEnemyOverlap(scene, enemyObj as Phaser.Physics.Arcade.Sprite));
      scene.physics.add.overlap(player, pickups, (_, pickupObj) => collectPickup(scene, pickupObj as Phaser.Physics.Arcade.Sprite));
      scene.physics.add.overlap(player, checkpoints, (_, checkpointObj) => activateCheckpoint(checkpointObj as Phaser.Physics.Arcade.Sprite));
      scene.physics.add.overlap(player, endGate, () => clearLevel(scene));
      scene.physics.add.overlap(projectiles, enemies, (projectileObj, enemyObj) => {
        const projectile = projectileObj as Phaser.Physics.Arcade.Sprite;
        if(!projectile.active)return;
        if (projectile.getData("enemyProjectile")) return;
        if(projectile.getData('fireBlade')){
          fireBlades?.hit(projectile,enemyObj as Phaser.Physics.Arcade.Sprite,(enemy,amount)=>damageEnemy(scene,enemy,amount,true));
          return;
        }
        const damage = Number(projectile.getData("damage")) || (selectedCharacterId === "nico" ? 3 : 2);
        const isPlayerShot = Boolean(projectile.getData("playerShotExpiresAt"));
        const charged = Boolean(projectile.getData('chargedShot'));
        const frost=Boolean(projectile.getData('frostShot'));
        const elytronPulse=Boolean(projectile.getData('elytronPulse'));
        const shadowSpecial=Boolean(projectile.getData('shadowSpecial'));
        const workshopShot=Boolean(projectile.getData('workshopShot'));
        const companion=projectile.getData('companion') as 'dinio'|'doghost'|undefined;
        const enemy=enemyObj as Phaser.Physics.Arcade.Sprite;
        const targets=projectile.getData('companionTargets') as Set<Phaser.Physics.Arcade.Sprite>|undefined;
        if(targets?.has(enemy))return;
        targets?.add(enemy);
        const isHomingShot = projectile.getData('gunUpgrade') === 'homing';
        const isSnowballShot = projectile.getData('cosmeticInk') === 'snowball-rounds' && !projectile.getData('shatterShard');
        const isIcicleShatter = Boolean(projectile.getData('icicleShatter')) && !projectile.getData('shatterShard');
        const shotBody = projectile.body as Phaser.Physics.Arcade.Body;
        const shotAngle = Math.atan2(shotBody?.velocity.y || 0, shotBody?.velocity.x || facingDirection);
        const hitX = projectile.x;
        const hitY = projectile.y;
        const bonusChain=Boolean(projectile.getData('bonusChain'));
        const pierces=Number(projectile.getData('companionPierces')??1);
        if(pierces<=1)projectileObj.destroy();else projectile.setData('companionPierces',pierces-1);
        const damaged=charged
          ? hitChargedShot(scene,enemy,damage)
          : damageEnemy(scene,enemy,damage,isPlayerShot||Boolean(companion)||workshopShot,false,false,elytronPulse);
        if(damaged&&bonusChain)chainChestHit(scene,enemy,hitX,hitY);
        if(damaged&&isSnowballShot){
          spawnSnowballBurst(scene,hitX,hitY,charged);
          if(enemy.active&&enemy.body&&enemy.getData('kind')!=='boss'){
            enemy.setData('frozenUntil',Math.max(Number(enemy.getData('frozenUntil')??0),scene.time.now+(charged?850:480)));
            enemy.setVelocityX(0).setTint(0x8ce5fa);
          }
        }
        if(damaged&&isIcicleShatter){
          spawnIcicleSplinters(scene,enemy,hitX,hitY,shotAngle);
        }
        if(damaged&&isHomingShot){
          const ring=scene.add.circle(hitX,hitY,18,0x38bdf8,0.6).setStrokeStyle(3,0xfef08a,0.95).setDepth(26);
          scene.tweens.add({targets:ring,scale:3.2,alpha:0,duration:220,ease:'quad.out',onComplete:()=>ring.destroy()});
          playSfx('explosion',{volume:0.42,pitch:1.45});
          for(const other of enemies.getChildren() as Phaser.Physics.Arcade.Sprite[]){
            if(other===enemy||!other.active||Number(other.getData('hp'))<=0)continue;
            if(Phaser.Math.Distance.Between(hitX,hitY,other.x,other.y)<=76){
              damageEnemy(scene,other,1.5,true);
            }
          }
        }
        if(elytronPulse||shadowSpecial)signature?.recordPulseHit(damaged);
        if(companion&&damaged){if(companion==='dinio')dinioHits++;else doghostHits++;}
        if(companion&&!damaged&&projectile.active)projectile.destroy();
        if(damaged&&frost&&enemy.active&&enemy.body&&enemy.getData('kind')!=='boss'){
          clearEnemyIntent(enemy);enemy.setData('attackState','patrol').setData('nextAttackAt',scene.time.now+1400);
          enemy.setData('frozenUntil',scene.time.now+900);enemy.setVelocityX(0);enemy.setTint(0x8ce5fa);
          powerHits++;
        }
      });
      scene.physics.add.overlap(player, projectiles, (_, projectileObj) => {
        const projectile = projectileObj as Phaser.Physics.Arcade.Sprite;
        if (!projectile.active || !projectile.body) return;
        if (!projectile.getData("enemyProjectile")) return;
        if(projectile.getData('pattern')==='turkey_gust'){
          const source=projectile.getData('sourceBoss') as Phaser.Physics.Arcade.Sprite;
          const direction=Math.sign((projectile.body as Phaser.Physics.Arcade.Body).velocity.x);
          projectile.destroy();
          if(!bossCanDamage(source,scene.time.now)||isRespawning||signature?.invulnerable||workshopCombat?.isSnowProtected(scene.time.now)||heroCelebration?.active||scene.time.now-lastDamageAt<850)return;
          const shielded=inkShieldReady;
          damagePlayer(scene,7,false,source);
          if(!shielded&&!isZGod&&!isRespawning&&player.active&&player.body&&!(selectedCharacterId==='teleportation_c'&&scene.time.now<teleport.phaseUntil)){
            mobility?.cancel();player.setVelocity(direction*480,-135);
            movementLockedUntil=scene.time.now+320;
            source.setData('gustPushes',Number(source.getData('gustPushes')??0)+1);
          }
          return;
        }
        const damage = Number(projectile.getData("damage"));
        const sourceBoss=projectile.getData("sourceBoss") as Phaser.Physics.Arcade.Sprite|undefined;
        const freezes=projectile.getData('pattern')==='frost_hex';
        projectile.destroy();
        const healthBefore=playerHealth;
        damagePlayer(scene, Number.isFinite(damage) && damage > 0 ? damage : 10, false, sourceBoss, true);
        if(freezes&&playerHealth<healthBefore&&!isRespawning&&playerHealth>0&&player.active&&player.body&&playerFreeze?.start()){
          nativeCombat?.cancel();signature?.cancel(false);mobility?.cancel();stopEmber();fireBlades?.clear();player.setVelocityX(0);setCrouching(false,scene.time.now);
          [...projectiles.getChildren()].filter(shot=>shot.active&&shot.getData('sourceBoss')===sourceBoss).forEach(shot=>shot.destroy());
          playSfx('frost',{pitch:.7,volume:.65});
        }
      });

      if (debugCheckpoint && level.checkpoints[0]) {
        checkpointIndex = 0;
        checkpoint = { x: level.checkpoints[0].x, y: getPlatformStandY(level.checkpoints[0].x) ?? level.checkpoints[0].y - 30 };
        if(!isXGod||useDrawnXGod)sizePlayerBody(player,selectedCharacterId,false);
      placePlayerOnPlatform(checkpoint.x, checkpoint.y);
        checkpoint = { x: checkpoint.x, y: player.y };
      }
      if (debugFinish) {
        placePlayerOnPlatform(level.endX - 180, 430);
      }
      if (debugStompCourse) {
        placePlayerOnPlatform(3078, 400);
        checkpoint = { x: 3078, y: 400 };
        checkpointIndex = level.checkpoints.filter(point => point.x < 3078).length - 1;
        scene.cameras.main.centerOn(player.x, SCREEN_HEIGHT / 2);
      }
      if(params.get('obstacleCourse')==='1'&&level.obstacleStart){
        const prior=level.checkpoints.filter(point=>point.x<level.obstacleStart!);
        checkpointIndex=prior.length-1;
        const point=prior[prior.length-1]??level.spawn;
        checkpoint={x:point.x,y:getPlatformStandY(point.x)??point.y};
        placePlayerOnPlatform(level.obstacleStart,getPlatformStandY(level.obstacleStart)??520);
        scene.cameras.main.centerOn(player.x,SCREEN_HEIGHT/2);
      }
      if(params.get('platformCourse')==='1'&&level.platformRoute){
        const start=level.platformRoute.start+40;
        checkpointIndex=level.checkpoints.findIndex(point=>point.x===start);
        checkpoint={x:start,y:level.platformRoute.floor};
        placePlayerOnPlatform(start,checkpoint.y);
        scene.cameras.main.centerOn(player.x,SCREEN_HEIGHT/2);
      }
      if (params.get('enemyPreview')) {
        const kind=params.get('enemyPreview')!;
        const target=enemies.getChildren().find(child=>child.getData('kind')===kind) as Phaser.Physics.Arcade.Sprite | undefined;
        if(target){
          const floor=Number(target.getData('supportY')??target.getData('floorY')??getPlatformStandY(target.x)??480);
          const support=level.platforms.find(rect=>rect.y===floor&&target.x>=rect.x&&target.x<=rect.x+rect.w);
          const preferred=Math.max(80,Number(target.getData('left'))-180);
          const x=support?Phaser.Math.Clamp(preferred,support.x+70,support.x+support.w-70):preferred;
          placePlayerOnPlatform(x,floor);
          target.setData('nextAttackAt',scene.time.now+350);
          scene.cameras.main.centerOn(player.x,SCREEN_HEIGHT/2);
        }
      }
      if(params.get('powerupPreview')==='1'&&routePowers[0]){
        const p=routePowers[0];placePlayerOnPlatform(p.x-140,p.y+62);
        scene.cameras.main.centerOn(player.x,SCREEN_HEIGHT/2);
      }

      window.__unknownPlatformerForceFall = () => {
        if (!player?.active) return;
        player.setPosition(player.x, WORLD_HEIGHT + 120);
        player.body.setVelocity(0, 900);
      };
      window.__unknownPlatformerDamagePlayer = (damage = 10) => {
        if (!player?.active) return;
        damagePlayer(scene, damage, false);
      };
      const encounterPreview=encounterPlans.find(plan=>plan.id===params.get('encounter'));
      if (encounterPreview) {
        const x=encounterPreview.kind==='gate'?encounterPreview.entry+4:encounterPreview.entry-60,y=getPlatformStandY(x)??480;
        placePlayerOnPlatform(x,y);
        if(encounterPreview.kind==='gate')checkpoint={x,y};
      }
      if(currentLevel===1&&params.get('rimRuntPreview')==='1'){
        checkpoint={x:4560,y:407};
        placePlayerOnPlatform(checkpoint.x,checkpoint.y);
        scene.cameras.main.centerOn(checkpoint.x,SCREEN_HEIGHT/2);
      }
      window.__unknownPlatformerSetPlayerPosition = (x: number, y?: number) => {
        if (!player?.active) return;
        placePlayerOnPlatform(x, y ?? getPlatformStandY(x) ?? player.y);
        if(!bossArenaCameraLocked)scene.cameras.main.centerOn(player.x,SCREEN_HEIGHT/2);
      };
      window.__unknownPlatformerCollectPickup = (kind?: string) => {
        if (!pickups) return;
        const target = pickups.getChildren()
          .map((child) => child as Phaser.Physics.Arcade.Sprite)
          .find((pickup) => pickup.active && (!kind || pickup.getData("kind") === kind));
        if (target) collectPickup(scene, target);
      };
      if(params.get('capture')==='1')window.__unknownPlatformerSetLoadoutForTest=(kind)=>{
        if(isNativeHero)return;
        if(kind==='shield'){shieldUnlocked=true;inkShieldReady=true;syncStats();return;}
        if(!Object.hasOwn(POWERUPS,kind))return;
        if(kind==='hands'){
          stopEmber();equipment={...createLoadout('hands'),unlocked:equipment.unlocked};hasFlameSword=false;swordDurability=0;
        }else applyEquipment(scene,kind);
        updatePlayerVisual(scene,isPlayerGrounded(player.body as Phaser.Physics.Arcade.Body),0);syncStats();
      };
      if(params.get('capture')==='1'||params.get('devTools')==='1')window.__unknownPlatformerEnemyTest=(kind,hp=12)=>{
        if(!Object.hasOwn(ENEMY_MOTION,kind)||!scene.textures.exists(foeTexture(kind as GroundFoe)))throw Error('Enemy is not in this level roster');
        enemies.getChildren().slice().forEach(child=>child.destroy());
        signature?.cancel(false);mobility?.cancel();fireBlades?.clear();
        projectiles.getChildren().slice().forEach(child=>child.destroy());
        routeEncounters.forEach(encounter=>encounter.destroy());routeEncounters=[];
      enemyDeaths.forEach(sprite=>sprite.destroy());enemyDeaths.clear();
        addEnemy(scene,{kind:kind as GroundFoe,x:360,y:currentLevel<=2?450:470,left:240,right:680});
        const enemy=enemies.getChildren().at(-1) as Phaser.Physics.Arcade.Sprite;
        enemy.setData('hp',hp).setData('maxHp',hp).setData('nextAttackAt',scene.time.now+650);
      };
      if(params.get('capture')==='1')window.__unknownPlatformerPrepareGateTest=()=>{
        enemies.getChildren().slice().forEach(enemy=>enemy.destroy());
        projectiles.getChildren().slice().forEach(projectile=>projectile.destroy());
        routeEncounters.forEach(encounter=>encounter.destroy());routeEncounters=[];
        bossDefeated=true;bossBarrier?.destroy();bossBarrier=null;setBossArenaCamera(scene,null,false);
        placePlayerOnPlatform(level.endX-180,getPlatformStandY(level.endX-180)??480);
      };
      if(params.get('capture')==='1'||params.get('devTools')==='1')window.__unknownPlatformerBossRulesTest=options=>{
        const boss=enemies.getChildren().find(e=>e.getData('kind')==='boss') as Phaser.Physics.Arcade.Sprite;
        if(!boss)throw Error('This scene has no ground boss');
        enemies.getChildren().slice().filter(e=>e!==boss).forEach(e=>e.destroy());
        projectiles.getChildren().slice().forEach(e=>e.destroy());
        mobility?.cancel(true);signature?.cancel(false);movementLockedUntil=lastDamageAt=bossBounceInvulnUntil=-9999;playerHealth=100;
        playerFreeze?.clear();
        if(!isNativeHero)equipment=equipPowerup(equipment,'blaster',currentLevel);
        const floor=Number(boss.getData('floorY')),x=boss.x,id=boss.getData('bossId') as BossId;
        setBossArenaCamera(scene,null,false);placePlayerOnPlatform(x-260,floor);placeBossAt(boss,x,floor);
        boss.setData('left',x-180).setData('right',x+200).setData('floorY',floor).setData('engaged',true)
          .setData('phase',options.phase??1).setData('phasePending',false).setData('hp',Math.max(1,options.hp??100)).setData('maxHp',Math.max(1,options.hp??100))
          .setData('hurtUntil',-9999).setData('strobeUntil',-9999).setData('recoilUntil',-9999).setData('damageReadyAt',options.cooldown?scene.time.now+10000:0).setData('buttBombHits',0);
        if(id==='turkey'||id==='kilina')boss.setData('left',x-480).setData('right',x+200);
        if(id==='void_regent'&&options.regentMove){
          if(!isRegentMove(options.regentMove))throw Error('Unknown Regent attack');
          boss.setData('left',level.endX-1080).setData('right',level.endX-200)
            .setData('phase',options.phase??1).setData('phasePending',false);
        }
        if(options.stageMove&&!(id==='turkey'&&Object.hasOwn(TURKEY_MOVES,options.stageMove)||id==='dark_dragon'&&['fire_volley','dragon_lunge','low_breath'].includes(options.stageMove)||id==='killinas_daughter'&&['axe_dash','cannon_burst','leap_slam'].includes(options.stageMove)||id==='ink_behemoth'&&['cinder_bound','furnace_quake','ember_rain'].includes(options.stageMove)||id==='kilina'&&(KILINA_PHASE_ONE.includes(options.stageMove)||isKilinaNewMove(options.stageMove))))throw Error('Attack does not belong to this boss');
        if(id==='killinas_daughter')beginKilinaMove(scene,boss,options.stageMove??'cannon_burst');
        else beginStageBossMove(scene,boss,options.stageMove??(id==='turkey'?'talon_charge':id==='ink_behemoth'?'ember_rain':id==='kilina'?'witch_hex':id==='void_regent'&&options.regentMove?options.regentMove:id==='void_regent'?'star_fan':'fire_volley'));
        if(options.state==='recover'){
          if(id==='killinas_daughter')recoverKilina(scene,boss);else recoverStageBoss(scene,boss);
        }else{
          const spec=BOSS_MOVES[options.stageMove??options.regentMove??'talon_charge'];
          const tell=options.state==='tell'?(options.naturalTiming?Number(boss.getData('tellDuration')):id==='void_regent'&&options.regentMove?regentTellDuration(options.phase??1,spec.tell):id==='turkey'||id==='kilina'&&options.stageMove?spec.tell-((options.phase??1)===2?120:0):10000):0;
          boss.setData('tellDuration',tell).setData('attackTellUntil',scene.time.now+tell);
        }
        if(options.contact)placePlayerOnPlatform(boss.x,floor);
        if(options.shot){
          placeBossAt(player,player.x,player.y);
          const body=player.body as Phaser.Physics.Arcade.Body;
          const p=stageBossProjectile(scene,boss,body.center.x,body.center.y,0,0,options.shot==='freeze'?'frost_hex':'rule_test',32,options.shot==='freeze'?8:11);
          placeBossAt(p,p.x,p.y);
          if(options.shot==='enemy')p.setData('sourceBoss',undefined).setData('sourceKind','walker');
        }
        syncStats();scene.cameras.main.centerOn(x,SCREEN_HEIGHT/2);
      };

      if(isNativeHero){
        const hooks={player,enemies,projectiles,facing:()=>facingDirection,
          canUse:()=>!doodleSlug?.isPiloted&&!isRespawning&&!isLevelClearing&&!heroCelebration?.active&&!celebrationQueue.length&&!mobility?.busy&&!playerFreeze?.active&&scene.time.now>=movementLockedUntil,
          clearLine:(enemy:Phaser.Physics.Arcade.Sprite)=>!platformSeparatesPlayerAndEnemy(enemy),
          damage:(enemy:Phaser.Physics.Arcade.Sprite,amount:number,shot?:boolean)=>damageEnemy(scene,enemy,amount,shot),
          melee:(targets:Phaser.Physics.Arcade.Sprite[],amount:number,combo:number,direction:number)=>
            resolveMelee(scene,targets,amount,combo,direction,KLAUSE_GRAB_REACH),
          fired:()=>{shotsFired++;},floorAt:getPlatformStandY,
          heal:(amount:number)=>{const before=playerHealth;playerHealth=Math.min(100,playerHealth+amount);syncStats();return playerHealth-before;}};
        nativeCombat=isKlause?new KillerKlauseCombat(scene,hooks):new TurkeyKingCombat(scene,hooks);
      }
      workshopCombat = new WorkshopCombat(scene, {
        player,enemies,projectiles,facing:()=>facingDirection,
        damage:(enemy,amount)=>damageEnemy(scene,enemy,amount,true),
        clearLine:enemy=>!platformSeparatesPlayerAndEnemy(enemy),
        heal:amount=>{if(isZGod||playerHealth<=0)return 0;const before=playerHealth;playerHealth=Math.min(100,playerHealth+amount);syncStats();return playerHealth-before;},
        repair:()=>{if(isNativeHero||equipment.active==='hands'||equipment.hits>=3)return false;equipment={...equipment,hits:equipment.hits+1};if(equipment.active==='sword')swordDurability=equipment.hits;syncStats();return true;},
        magnet:()=>{for(const child of pickups.getChildren()){const coin=child as Phaser.Physics.Arcade.Sprite;if(!coin.active||coin.getData('kind')!=='coin'||!coin.body?.enable||platformSeparatesPlayerAndEnemy(coin))continue;const d=Phaser.Math.Distance.Between(coin.x,coin.y,player.x,player.y-45);if(d<130){scene.tweens.killTweensOf(coin);coin.setPosition(Phaser.Math.Linear(coin.x,player.x,.12),Phaser.Math.Linear(coin.y,player.y-45,.12));}}},
      });
      if(!isNativeHero)signature = new SignatureSpecialRuntime(scene, selectedCharacterId, {
        player, enemies, projectiles,
        facing: () => facingDirection,
        grounded: () => isPlayerGrounded(player.body as Phaser.Physics.Arcade.Body),
        canUse: () => !doodleSlug?.isPiloted && !isRespawning && !isLevelClearing && !heroCelebration?.active && !celebrationQueue.length && (!isCrouching||isKai) && !mobility?.busy && scene.time.now>=emberUntil,
        clearLine: enemy => !platformSeparatesPlayerAndEnemy(enemy),
        damage: (enemy, amount,electric) => damageEnemy(scene, enemy, amount,false,false,false,electric),
        lockMovement: until => { movementLockedUntil = Math.max(movementLockedUntil, until); },
        launch: (vx, vy) => {
          player.setVelocity(vx, vy);springJumpUntil=scene.time.now+450;
          jumpBufferedAt=lastGroundedAt=-9999;airLaunchKind='spring';
        },
        landing: signatureLanding,
        relocate: to => {
          const body=player.body as Phaser.Physics.Arcade.Body;
          const from={x:player.x,y:body.bottom};
          if(selectedCharacterId==='teleportation_c')startTeleport(teleport,scene.time.now,from,to,false);
          placePlayerOnPlatform(to.x,to.y);facingDirection=to.facing;
          body.setVelocity(0,0);portalBurst(scene,to.x,to.y);
        },
        floor: x => {
          const y=getPlatformStandY(x),body=player.body as Phaser.Physics.Arcade.Body;
          if(y===null)return null;
          const space=teleportSpace(),from={x:player.x,y:body.bottom};
          return safeTeleportPoint(x,y,space,true)&&teleportPathClear(from,{x,y},space)?y:null;
        },
      });
      if (useDrawnXGod || !isXGod) mobility = new AirborneMoves(scene, {
        player, enemies, projectiles, facing: () => facingDirection,
        equipment:()=>equipment.active,
        impact:(x,y)=>combatEffects.landing(x,y),
        canUse: () => !doodleSlug?.isPiloted && !isRespawning && !isLevelClearing && !heroCelebration?.active && !celebrationQueue.length && !signature?.casting
          && scene.time.now >= emberUntil && scene.time.now >= movementLockedUntil,
        clearLine: enemy => !platformSeparatesPlayerAndEnemy(enemy),
        damage: (enemy, amount, direct) => {
          const damaged = damageEnemy(scene, enemy, amount, false, true, true);
          if (direct && damaged && (isXGod || isElytron)) triggerHitStop(scene,68);
          return damaged;
        },
        onBossBounce: (boss, _vx, vy) => {
          const now = scene.time.now;
          bossBounceInvulnUntil = Math.max(bossBounceInvulnUntil, now + 450);
          movementLockedUntil = Math.max(movementLockedUntil, now + 185);
          lastGroundedAt = jumpBufferedAt = -9999;
          airLaunchKind = 'boss-stomp';
          lastStompAt = now;
          lastStompSpeed = Math.abs(vy);
          lastStompBoosted = false;
          stompCount += 1;
          stompChain = 0;
          const bBody = boss.body as Phaser.Physics.Arcade.Body | null;
          const bx = bBody ? bBody.center.x : boss.x;
          const by = bBody ? bBody.top - 18 : boss.y - 120;
          battlefield?.popupCallout(bx, by, "SLAM BOUNCE!", "#fde047");
        },
        miniBossTarget: () => miniBoss?.activeSprite ?? null,
        damageMiniBoss: (amount) => {
          const hit = Boolean(miniBoss?.damage(amount, 'mortar'));
          if (hit) miniBoss?.triggerStrobe(scene.time.now);
          return hit;
        },
        smashSources: enemy => {
          if(enemy.getData('kind')!=='boss'||!bossAttackVisual?.active)return [enemy];
          return bossAttackVisual.visible ? [bossAttackVisual,enemy] : [enemy,bossAttackVisual];
        },
        damageProps: (area, amount) => { supplyCrates?.damageRect(area, amount); battlefield?.damagePropsInRect(area, amount); setPieces?.hitSwitchesInRect(area); },
      }, selectedCharacterId);
      if(params.get('capture')==='1'||params.get('devTools')==='1')window.__unknownPlatformerSpecialTest=(options={})=>{
        enemies.getChildren().slice().forEach(child=>child.destroy());
        projectiles.getChildren().slice().forEach(child=>child.destroy());
        if(options.clearProps){
          battlefield?.propStaticGroup.clear(true,true);
          const feet=(player.body as Phaser.Physics.Arcade.Body).bottom;
          platforms.getChildren().forEach(p=>{const b=p.body as Phaser.Physics.Arcade.Body|Phaser.Physics.Arcade.StaticBody;if(b&&b.top<feet-5)b.checkCollision.none=true;});
        }
        if (options.testWallOffset !== undefined) {
          addPlatform(scene, { x:player.x+options.testWallOffset, y:player.y-160, w:18, h:160 });
        } else if(options.wall){const b=player.body as Phaser.Physics.Arcade.Body;const wall=scene.add.rectangle(player.x+180,b.center.y-30,18,240,0x697d83);scene.physics.add.existing(wall,true);platforms.add(wall);}
        for(const offset of options.offsets??[180]){
          const x=player.x+offset;
          addEnemy(scene,{kind:options.boss?'boss':options.kind??'walker',bossId:options.boss?'dark_dragon':undefined,
            x,y:getPlatformStandY(x)??480,left:x-40,right:x+40});
          const enemy=enemies.getChildren().at(-1) as Phaser.Physics.Arcade.Sprite;
          if (options.hp !== undefined || options.stationary !== false) enemy.setData('hp',options.hp??20).setData('maxHp',options.hp??20).setData('hurtUntil',scene.time.now+5000);
          if (options.stationary) (enemy.body as Phaser.Physics.Arcade.Body).setMaxVelocity(0, 900);
          if (options.shielded) equipShieldGuard(enemy);
          if(options.lift){
            (enemy.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
            placeBossAt(enemy,enemy.x,enemy.y-options.lift);
          }
          if(options.boss)enemy.setData('engaged',true);
          if(options.boss)enemy.setData('attackState',options.guarded?'tell':'recover').setData('moveState','recover')
            .setData('recoverUntil',scene.time.now+5000).setData('phaseState','recover');
        }
        if(options.projectile){
          const shot=projectiles.create(player.x+155,player.y-60,'boss_fire_orb') as Phaser.Physics.Arcade.Sprite;
          shot.setDisplaySize(22,22).setData('enemyProjectile',true).setData('damage',10);
          (shot.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setVelocity(options.incoming?-240:0,0);
        }
      };

      chestLooks=new ChestLooks(scene,initialChestStyles);
      levelTitle = scene.add.text(Math.max(28,viewport.safeLeft), 72, `${level.chapter}: ${level.title}`, {
        fontFamily: "Gochi Hand, sans-serif",
        fontSize: "28px",
        color: "#fff7ed",
        stroke: "#0f172a",
        strokeThickness: 6
      }).setScrollFactor(0).setDepth(80).setAlpha(0.82);
      scene.tweens.add({targets:levelTitle,alpha:0,delay:3000,duration:250});

      window.render_game_to_text = renderGameToText;
      let captureClock:number|undefined;
      window.advanceTime = async (ms: number) => {
        if(params.get('capture')==='1'&&params.get('deterministic')==='1'){
          const game=scene.game;
          if(captureClock===undefined){captureClock=game.loop.now;game.loop.stop();}
          for(let remaining=ms;remaining>0;){const delta=Math.min(1000/60,remaining);captureClock+=delta;game.step(captureClock,delta);remaining-=delta;}
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, ms));
      };
      syncStats();
      // The scene may finish loading after the initial pause effect ran.
      if (isPausedRef.current) scene.scene.pause();
      reportGameLoading(1);
      if(params.get('capture')==='1'&&params.get('heroVictoryPreview')==='1'){
        scene.time.delayedCall(300,()=>window.__unknownPlatformerBossRulesTest?.({state:'recover',hp:1}));
      }
    }

    function update(this: Phaser.Scene, _time: number, delta: number) {
      if(isRespawning||heroDeathVisual?.active||isLevelClearing)chestLooks?.hide();
      const scene = this;
      autumnLeaves?.update(delta);
      christmasSnow?.update(delta,viewport.width);
      if (!player || !player.active || isLevelClearing || isRespawning) {
        finisher?.clear();
        closeAttack.cancel();
        footfallCamera?.clear(platformRouteCamera ? 120 : 45);
        nativeCombat?.cancel(true); signature?.cancel(false); mobility?.cancel(); emberJets?.hide(); fireBlades?.clear(); bossVulnerabilityCue?.hide();
        blasterChargeMs=0; chargeWasHeld=false; chargeEffects?.clear();combatEffects?.clear();
        // Arcade physics still carries the hero past the gate during the clear
        // delay. Keep every hero's normal movement poses in step with that motion.
        if (player?.active && isGateRunout && !isRespawning) {
          latestSceneTime = scene.time.now;
          const body = player.body as Phaser.Physics.Arcade.Body;
          updatePlayerVisual(scene, isPlayerGrounded(body), delta);
        }
        return;
      }

      const course=level.platformRoute;
      const followHeights = !bossArenaCameraLocked && [course, ...(level.extraPlatformRoutes ?? [])]
        .some(route => route && player.x >= route.start - 80 && player.x <= route.start + route.length + 80);
      const aboveCity = !bossArenaCameraLocked && !tunnel &&
        branchingRoutes.some(route=>player.x>=route.entry-180 && player.x<=route.exit+150);
      if(!tunnel && (followHeights!==platformRouteCamera || cityCamera!==aboveCity)){
        cityCamera=aboveCity;
        platformRouteCamera=followHeights;
        // Keep the full hero visible above the high route; the arena retains its fixed frame.
        const rise=aboveCity?1150:followHeights?260:0;
        scene.cameras.main.setBounds(0,-rise,worldWidth,SCREEN_HEIGHT+rise);
        scene.cameras.main.setFollowOffset(0,followHeights?120:45);
      }

      const now = scene.time.now;
      // Phaser Clock.now follows wall time; Arcade integrates smoothed delta.
      // Keep thrust/cooldown on simulation time, including after Pause resumes.
      if(equipment.active==='ember'&&emberClockAt>=0){
        const gap=now-emberClockAt-delta;
        lastAttackAt+=gap;lastPowerAt+=gap;emberClockAt=now;
      }
      if(emberRemaining>0){
        const wasUntil=emberUntil;
        emberRemaining=Math.max(0,emberRemaining-delta);emberUntil=now+emberRemaining;
        if(movementLockedUntil===wasUntil)movementLockedUntil=emberUntil;
      }
      updateMovingPlatforms(delta);
      updateGroundObstacles(scene,delta);
      const camView = scene.cameras.main.worldView;
      const bobOffset = -5 + Math.sin(now * 0.0035) * 5;
      for (const child of pickups.getChildren()) {
        const p = child as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        if (!p.active) continue;
        if (p.x >= camView.left - 140 && p.x <= camView.right + 140) {
          const baseY = p.getData("baseY") as number | undefined;
          if (baseY !== undefined) p.y = baseY + bobOffset;
        }
      }
      updateSubway?.(hitStopActive ? 0 : delta,routeHasTransit(currentLevel,tunnel),player,Boolean(tunnel));
      if (isRespawning || !player?.active || !player.body) return;
      latestSceneTime = now;
      const body = player.body as Phaser.Physics.Arcade.Body;
      const touch = readVirtualControls();
      const grounded = isPlayerGrounded(body);
      finisher?.update(delta);
      if (finisher?.planted && (!grounded || doodleSlug?.isPiloted)) finisher.cancelPose();
      runTravel.sample(body.center.x,grounded,body.velocity.x,delta);
      const wasFrozen=Boolean(playerFreeze?.active);
      const escapeHeld=jumpKey.isDown||jumpAltKey.isDown||attackKey.isDown||shootKey.isDown||Boolean(touch.jump||touch.up||touch.attack||touch.shoot)
        ||performance.now()-jumpQueuedAt<180||performance.now()-equipmentAttackQueuedAt<180;
      playerFreeze?.update(delta,escapeHeld,freezeTapQueued);freezeTapQueued=false;
      if(wasFrozen){
        closeAttack.cancel();
        clinch = undefined;
        blasterChargeMs=0; chargeWasHeld=false; chargeEffects?.clear();combatEffects?.clear();
        nativeCombat?.updateEffects(delta);
        jumpQueuedAt=downQueuedAt=specialQueuedAt=blinkQueuedAt=recallQueuedAt=equipmentAttackQueuedAt=jumpBufferedAt=-9999;
        jumpWasHeld=jumpKey.isDown||jumpAltKey.isDown||Boolean(touch.jump||touch.up);
        downWasHeld=cursors.down.isDown||crouchKey.isDown||Boolean(touch.down);
        blinkHeld=dashKey.isDown||Boolean(touch.dash);recallHeld=recallKey.isDown||Boolean(touch.recall);
        Phaser.Input.Keyboard.JustDown(dashKey);Phaser.Input.Keyboard.JustDown(attackKey);
        body.setVelocityX(0);updatePlayerVisual(scene,grounded,0);player.anims.stop();
        playerFreeze?.present();updateWorldCombat(scene,delta);return;
      }
      if(grounded&&!heroCelebration?.active&&celebrationQueue.length){
        const kind=celebrationQueue.shift()!;
        nativeCombat?.cancel(true);
        signature?.cancel(false);mobility?.cancel(true);stopEmber();fireBlades?.clear();
        setCrouching(false,now);player.anims.stop();player.setAngle(0).setAlpha(1).setVelocityX(0);
        attackVisualUntil=shotRecoilUntil=-9999;
        if(heroCelebration?.start(kind,body.center.x,body.bottom,facingDirection)){
          player.setVisible(false);
          if(kind==='sword')playSfx('powerup',{pitch:.9});
        }
      }
      if(heroCelebration?.active){
        blasterChargeMs=0; chargeWasHeld=false; chargeEffects?.clear();combatEffects?.clear();
        body.setVelocityX(0);
        chestLooks?.update({delta,x:body.center.x,feet:body.bottom,height:CHARACTER_SIZES[selectedCharacterId].target,facing:facingDirection,visible:false,airPose:false,celebrating:true});
        heroCelebration.update(delta,body.center.x,body.bottom,facingDirection);
        jumpQueuedAt=downQueuedAt=specialQueuedAt=blinkQueuedAt=recallQueuedAt=equipmentAttackQueuedAt=jumpBufferedAt=-9999;
        jumpWasHeld=jumpKey.isDown||jumpAltKey.isDown||Boolean(touch.jump||touch.up);
        downWasHeld=cursors.down.isDown||crouchKey.isDown||Boolean(touch.down);
        Phaser.Input.Keyboard.JustDown(dashKey);Phaser.Input.Keyboard.JustDown(attackKey);
        if(!heroCelebration.active){player.setVisible(true);lastAttackAt=lastShotAt=now;updatePlayerVisual(scene,grounded,0);}
        return;
      }
      if(!grounded){audioAirborneAt??=now;}
      else if(audioAirborneAt!==null){
        if(now-audioAirborneAt>180&&!mobility?.busy)playSfx('landing');
        audioAirborneAt=null;
      }
      mobility?.update(grounded);
      if (grounded && body.velocity.y >= 0 && now - lastStompAt > 120) {
        stompChain = 0;
        airLaunchKind = null;
      }
      // Keep the old jump height while making the return to the ground quicker.
      body.setGravityY(!grounded && body.velocity.y >= 0 ? 620 : 220);
      let jumpedThisFrame = false;
      if (grounded) lastGroundedAt = now;
      const jumpHeld = jumpKey.isDown || jumpAltKey.isDown || Boolean(touch.jump || touch.up);
      const queuedJump = performance.now()-jumpQueuedAt < 200;
      jumpQueuedAt = -9999;
      if (queuedJump || jumpHeld && !jumpWasHeld) {
        jumpBufferedAt = now;
      }
      const jumpCutSpeed = airLaunchKind === "stomp" ? 380 : 300;
      if (!jumpHeld && jumpWasHeld && body.velocity.y < -jumpCutSpeed && now >= springJumpUntil) body.setVelocityY(-jumpCutSpeed);
      jumpWasHeld = jumpHeld;
      const downHeld = cursors.down.isDown || crouchKey.isDown || Boolean(touch.down);
      const downPressed = performance.now()-downQueuedAt < 200 || downHeld && !downWasHeld;
      downQueuedAt = -9999; downWasHeld = downHeld;
      if (branchingRoutes.length && grounded && !doodleSlug?.isPiloted && !mobility?.busy && !finisher?.planted) {
        const camera=scene.cameras.main;
        if (tunnel) {
          if (body.bottom>=1835 && player.x>=tunnel.exit-90) {
            const destination=tunnel;
            tunnel=undefined;
            placePlayerOnPlatform(destination.exit,destination.street);
            camera.setBounds(0,0,worldWidth,SCREEN_HEIGHT);
            camera.centerOn(player.x,SCREEN_HEIGHT/2);
            playSfx('teleport');
            return;
          }
        } else if (downPressed) {
          const entrance=branchingRoutes.find(route=>Math.abs(player.x-route.entry)<75 &&
            Math.abs(body.bottom-(currentLevel===1?480:route.street))<10);
          if (entrance) {
            placePlayerOnPlatform(entrance.entry,1200);
            tunnel=entrance;
            cityCamera=platformRouteCamera=false;
            const ceiling=routeHasTransit(currentLevel,entrance)?700:890;
            camera.setBounds(0,ceiling,worldWidth,cityBottom-ceiling);
            camera.centerOn(player.x,1150);
            playSfx('teleport');
            return;
          }
        }
      }
      const firingInputNow = attackKey.isDown || shootKey.isDown || Boolean(touch.attack || touch.shoot);
      if (!grounded && downPressed && !firingInputNow && canStandUp() && mobility?.startBomb()) {
        setCrouching(false, now);
        jumpBufferedAt = lastGroundedAt = -9999;
        attackVisualUntil = shotRecoilUntil = -9999;
        airLaunchKind = isZGod ? 'ground-punch' : 'butt-bomb';
      }
      const specialCrouch=isKai&&signature?.casting&&now<signature.state.startedAt+1200;
      const wantsCrouch = grounded&&!finisher?.planted&&(specialCrouch||!signature?.casting&&!mobility?.busy&&now>=emberUntil&&downHeld);
      setCrouching(wantsCrouch, now);

      // Auto-turn inside boss yards: a missed attack must never strand a mobile runner at the gate.
      if (isAutoRun && !bossDefeated && player.x > level.endX - 220) autoRunDirection = -1;
      if (bossDefeated || player.x < level.endX - 1080) autoRunDirection = 1;
      const keyboardAxis=Number(cursors.right.isDown)-Number(cursors.left.isDown);
      const touchAxis=touch.axisX??(Number(Boolean(touch.right))-Number(Boolean(touch.left)));
      const moveAxis = isAutoRun && !tunnel ? autoRunDirection : keyboardAxis || touchAxis;
      const runSpeed = isXGod && equipment.active==='hands' ? 405 : playFeel.runSpeed;
      const targetVelocity = isCrouching ? 0 : runSpeed * moveAxis;
      if (moveAxis !== 0 && !finisher?.planted) facingDirection = Math.sign(moveAxis);
      if(now<emberUntil)facingDirection=emberDirection;
      const requestedDirection = Math.sign(targetVelocity);
      const currentDirection = Math.sign(body.velocity.x);
      if (!isAutoRun && grounded && requestedDirection !== 0 && currentDirection !== 0
        && requestedDirection !== currentDirection && Math.abs(body.velocity.x) > playFeel.runSpeed * 0.42
        && skidTurnDirection !== requestedDirection) {
        skidTurnDirection = requestedDirection;
        skidMomentumDirection = currentDirection;
        skidUntil = now + TURN_SKID_DURATION_MS;
        turnSkidCount += 1;
        lastTurnSkidStartSpeed = Math.round(Math.abs(body.velocity.x));
        showTurnSkidDust(scene, skidMomentumDirection);
      }
      if (requestedDirection === 0 || requestedDirection === currentDirection) skidTurnDirection = 0;
      isSkidding = grounded && now < skidUntil
        && (requestedDirection === 0 || requestedDirection === -skidMomentumDirection)
        && Math.sign(body.velocity.x) === skidMomentumDirection;
      const movementRate = !grounded
        ? targetVelocity === 0 ? playFeel.airBraking : playFeel.airAcceleration
        : targetVelocity === 0
          ? playFeel.braking
          : body.velocity.x * targetVelocity < 0
            ? playFeel.turnAcceleration
            : playFeel.acceleration;
      const nextVelocityX = isSkidding
        ? skidMomentumDirection * Math.max(0, Math.abs(body.velocity.x) - TURN_SKID_DECELERATION * delta / 1000)
        : Phaser.Math.Clamp(
          targetVelocity,
          body.velocity.x - movementRate * delta / 1000,
          body.velocity.x + movementRate * delta / 1000
        );
      const xgodDashing = Boolean(xgodDash?.isActive(now));
      if (xgodDashing) {
        body.setMaxVelocity(720, 900);
        xgodDash?.update(player, grounded, now);
      } else {
        xgodDash?.update(player, grounded, now);
        if (!finisher?.planted && !mobility?.busy) {
          if (now >= movementLockedUntil) body.setVelocityX(Math.abs(nextVelocityX) < 1 ? 0 : nextVelocityX);
          else if (isXGod && grounded && equipment.active === 'hands') {
            body.setVelocityX(now < unarmedPunchStepUntil ? unarmedPunchStepDir * 145 : 0);
          }
        }
      }

      if (finisher?.planted) jumpBufferedAt = -9999;
      if (!signature?.casting && !mobility?.busy && now - jumpBufferedAt < 140 && now - lastGroundedAt < 130 && (!isCrouching || canStandUp())) {
        setCrouching(false, now);
        body.setVelocityY(-playFeel.jumpVelocity);
        body.blocked.down = body.touching.down = false;
        playSfx('jump');
        airLaunchKind = "jump";
        jumpBufferedAt = -9999;
        lastGroundedAt = -9999;
        jumpedThisFrame = true;
      } else if (!grounded && !signature?.casting && !mobility?.busy && now-jumpBufferedAt < 140
        && canStandUp() && mobility?.doubleJump(playFeel.jumpVelocity*.94)) {
        setCrouching(false, now);
        airLaunchKind = 'double-jump';
        jumpBufferedAt = lastGroundedAt = -9999;
        springJumpUntil = now+180;
        jumpedThisFrame = true;
      } else if (!grounded && now-jumpBufferedAt < 140 && canStandUp() && mobility?.bombAfterDoubleJump()) {
        setCrouching(false, now);
        jumpBufferedAt = lastGroundedAt = -9999;
        attackVisualUntil = shotRecoilUntil = -9999;
        airLaunchKind = isZGod ? 'ground-punch' : 'butt-bomb';
      }
      // Inputs during a committed ground pound cannot become a jump on recovery.
      if (mobility?.busy) jumpBufferedAt = -9999;
      const blinkInput=dashKey.isDown||Boolean(touch.dash),recallInput=recallKey.isDown||Boolean(touch.recall);
      const blinkPressed=Phaser.Input.Keyboard.JustDown(dashKey),recallPressed=Phaser.Input.Keyboard.JustDown(recallKey);
      const queuedBlink=performance.now()-blinkQueuedAt<160,queuedRecall=performance.now()-recallQueuedAt<160;
      blinkQueuedAt=recallQueuedAt=-9999;
      if(!doodleSlug?.isPiloted&&selectedCharacterId==='teleportation_c'&&now>=emberUntil&&!signature?.casting&&!mobility?.busy&&!isCrouching){
        if(queuedRecall||recallPressed||recallInput&&!recallHeld)tryTeleport(scene,true,grounded);
      }
      const queuedSpecial=performance.now()-specialQueuedAt<250;
      if (isNativeHero && finisher?.planted) nativeCombat?.updateEffects(delta);
      else if (isNativeHero) {
        nativeCombat?.update(attackKey.isDown||Phaser.Input.Keyboard.JustDown(attackKey)||Boolean(touch.attack)||performance.now()-equipmentAttackQueuedAt<200,
          shootKey.isDown||Phaser.Input.Keyboard.JustDown(shootKey)||Boolean(touch.shoot)||performance.now()-turkeyThrowQueuedAt<200,
          queuedSpecial||queuedBlink||blinkPressed||blinkInput&&!blinkHeld,delta);
        equipmentAttackQueuedAt = -9999;
        turkeyThrowQueuedAt = -9999;
      }
      specialQueuedAt=-9999;
      const alternate=equippedSpecial(cosmeticsRef.current,selectedCharacterId);
      if(!finisher?.planted && (queuedSpecial||queuedBlink||blinkPressed||blinkInput&&!blinkHeld)){
        if(alternate==='classic')signature?.trigger();
        else if(!doodleSlug?.isPiloted&&!isCrouching&&!mobility?.busy&&!playerFreeze?.active&&!celebrationQueue.length&&now>=emberUntil&&now>=movementLockedUntil)workshopCombat.trigger(alternate);
      }
      signature?.update();
      if(alternate!=='classic'){
        const move=SPECIALS[alternate];
        signature?.showEquippedMove(move.name,workshopCombat.cooldownRemainingMs,move.color);
      }
      blinkHeld=blinkInput;recallHeld=recallInput;
      if(teleport.anchor&&now>=teleport.anchor.expires)teleport.anchor=null;
      if(teleportHud)teleportHud.setText(teleport.anchor?'R: RETURN TO PORTAL':'X / SP: RIFT AMBUSH');

      const msKeys = scene.data.get('msKeys') as {
        aimUpKey: Phaser.Input.Keyboard.Key;
        bombKey: Phaser.Input.Keyboard.Key;
        bombAltKey: Phaser.Input.Keyboard.Key;
        dodgeKey?: Phaser.Input.Keyboard.Key;
        dodgeAltKey?: Phaser.Input.Keyboard.Key;
      } | undefined;
      const aimUpInput = Boolean(msKeys?.aimUpKey.isDown || window.__unknownUniverseGamepadControls?.up || (!grounded && (cursors.up.isDown || touch.up)));
      const aimDownAirInput = !grounded && Boolean(downHeld && (firingInputNow || now < shotRecoilUntil));
      currentAimMode = resolveAimVector(facingDirection, moveAxis, aimUpInput, aimDownAirInput).mode;
      const dodgeTouchHeld = Boolean(touch.dodge);
      const dodgeTouchJustPressed = dodgeTouchHeld && !scene.data.get('dodgeTouchWasHeld');
      scene.data.set('dodgeTouchWasHeld', dodgeTouchHeld);
      const dodgePressed = Boolean(
        (msKeys?.dodgeKey && Phaser.Input.Keyboard.JustDown(msKeys.dodgeKey)) ||
        (msKeys?.dodgeAltKey && Phaser.Input.Keyboard.JustDown(msKeys.dodgeAltKey)) ||
        dodgeTouchJustPressed
      );
      if (doodleSlug?.isPiloted && dodgePressed) {
        doodleSlug.eject(facingDirection, now);
      } else if (isXGod && dodgePressed && !finisher?.planted && !mobility?.busy && !signature?.casting && !playerFreeze?.active) {
        if (xgodDash?.trigger(player, facingDirection, grounded, now)) {
          setCrouching(false, now);
          body.setMaxVelocity(720, 900);
        }
      }
      const bombTouchHeld = Boolean(touch.bomb);
      const bombTouchJustPressed = bombTouchHeld && !scene.data.get('bombTouchWasHeld');
      scene.data.set('bombTouchWasHeld', bombTouchHeld);
      const bombKeyDown = Boolean(msKeys && Phaser.Input.Keyboard.JustDown(msKeys.bombKey));
      const bombAltDown = Boolean(msKeys && Phaser.Input.Keyboard.JustDown(msKeys.bombAltKey));
      const boardKeyHeld = Boolean(msKeys?.bombAltKey.isDown);
      const boardedSlug = Boolean(
        doodleSlug && !doodleSlug.isPiloted &&
        (bombAltDown || boardKeyHeld || bombTouchJustPressed) &&
        doodleSlug.tryBoard(now)
      );
      if (boardedSlug) {
        // The player body drives the tank; on-foot poses must release it on boarding.
        mobility?.cancel(true);
        signature?.cancel(false);
        nativeCombat?.cancel();
        xgodDash?.cancel();
        finisher?.cancelPose();
        clinch = undefined;
        pendingMeleeHit++;
        meleePoseUntil = -9999;
        stopEmber();
        setCrouching(false, now);
        attackVisualUntil = shotRecoilUntil = jumpBufferedAt = -9999;
        player.setVisible(false);
      }
      if (!boardedSlug && (bombKeyDown || bombAltDown || bombTouchJustPressed) && !mobility?.busy && !signature?.casting) {
        if (doodleSlug?.isPiloted) {
          doodleSlug.fireMortar(facingDirection, now);
        } else {
          battlefield?.throwGrenade(facingDirection, now, body.velocity.x);
        }
      }

      const blasterEquipped = equipment.active==='blaster'||equipment.active==='frost'||isKai&&equipment.active==='hands';
      const attackQueued = performance.now() - equipmentAttackQueuedAt < ATTACK_BUFFER_MS;
      const attackHeld = shootKey.isDown || Boolean(touch.attack || touch.shoot);
      const canAttack = !signature?.casting && !mobility?.busy && !finisher?.planted;
      const tapMeleeEnabled = (isKai && (equipment.active === 'hands' || equipment.active === 'blaster'))
        || (useDrawnXGod && equipment.active === 'blaster');
      const heldAttack = attackKey.isDown || attackHeld;
      const closeTarget = tapMeleeEnabled && canAttack && !doodleSlug?.isPiloted && (isKai || (!aimUpInput && !xgodDash?.isActive(now))) &&
        meleeTargets(TAP_MELEE_REACH, facingDirection).some(enemy => isKai || canLaunchEnemy(String(enemy.getData('kind'))));
      if (closeTarget && !meleeHintShown) {
        meleeHintShown = true;
        const hint = showCompanionJoinNotice(scene, isKai ? 'TAP: MELEE · HOLD: ARM CANNON' : 'CLOSE: MELEE · TAP 3×: GRAB + THROW', '#aeeaff');
        const camera = scene.cameras.main;
        hint.setScale(Math.min(1, (camera.width - 32) / hint.width));
        const margin = hint.displayWidth / 2 + 12;
        hint.x = camera.scrollX + Phaser.Math.Clamp(player.x - camera.scrollX, margin, camera.width - margin);
      }
      const attackIntent = tapMeleeEnabled && canAttack && !doodleSlug?.isPiloted
        ? isXGod && closeTarget
          ? { melee: attackQueued || (heldAttack && now >= meleePoseUntil), shot: false, charge: false }
          : closeAttack.update(heldAttack, attackQueued, closeTarget, delta) : null;
      if (!attackIntent) closeAttack.cancel(heldAttack);
      if (isXGod) {
        if (attackIntent?.shot) clinch = undefined;
        const direction = closeTarget && !attackIntent?.shot ? facingDirection : 0;
        if (closeAttack.nextPunch(Boolean(attackIntent?.melee), direction, now >= meleePoseUntil)) startTapMelee(scene);
      } else if (attackIntent?.melee) startTapMelee(scene);
      if (attackIntent || tapMeleeEnabled && !doodleSlug?.isPiloted) equipmentAttackQueuedAt = -9999;
      if (doodleSlug?.isPiloted) {
        if (attackQueued || attackHeld || attackKey.isDown) {
          const slugAim = resolveAimVector(facingDirection, moveAxis, aimUpInput, false);
          if (doodleSlug.fireVulcan(facingDirection, slugAim, now)) {
            equipmentAttackQueuedAt = -9999;
            shotsFired += 1;
          }
        }
      } else {
      const chargeEligible = !isNativeHero && canAttack && (equipment.active==='blaster' || isKai && equipment.active==='hands');
      const chargeHeld = attackIntent?.charge ?? (!tapMeleeEnabled && heldAttack);
      if(chargeEligible && chargeHeld) {
        const wasReady = blasterChargeMs >= BLASTER_CHARGE_MS;
        blasterChargeMs = Math.min(BLASTER_CHARGE_MS,blasterChargeMs+delta*(isXGod?1.35:1));
        if (!wasReady && blasterChargeMs >= BLASTER_CHARGE_MS) playSfx('blasterChargeReady');
      }
      else {
        if(chargeEligible && chargeWasHeld && blasterChargeMs>=BLASTER_CHARGE_MS && firePlayerShot(scene,true)){
          lastShotAt=now; shotRecoilUntil=now+180;
          if (tapMeleeEnabled) attackComboStep = 0;
        }
        blasterChargeMs=0;
      }
      chargeWasHeld=chargeEligible && chargeHeld;
      const wantsShot = attackIntent
        ? closeAttack.wantsShot(attackIntent.shot, attackQueued, delta, ATTACK_BUFFER_MS)
        : !tapMeleeEnabled && (attackQueued || heldAttack);
      if (canAttack && blasterEquipped && wantsShot && now >= attackVisualUntil && now - lastShotAt >= (isKai&&equipment.active==='hands'?(stageBoost('quick-reload')?210:280):equipment.active==='blaster'?stageGunInterval(equipment.gunUpgrade):POWERUPS[equipment.active].cooldown)) {
        if (equipment.active==='frost'?fireFrostShot(scene):firePlayerShot(scene)) {
          equipmentAttackQueuedAt = -9999;
          lastShotAt = now;
          closeAttack.fired();
          if (tapMeleeEnabled) attackComboStep = 0;
          shotRecoilUntil = now + 180;
        }
      }

      if (!isNativeHero && canAttack && !blasterEquipped && (attackQueued || attackHeld) && now - lastAttackAt >= Math.max(POWERUPS[equipment.active].cooldown,isShadow&&equipment.active==='hands'?800:0,selectedCharacterId==='teleportation_c'?430:0)) {
        equipmentAttackQueuedAt = -9999;
        if(equipment.active==='ember'||equipment.active==='storm'){
          triggerElementalPower(scene);
        }else{
        if (now - lastAttackInputAt > 1050) attackComboStep = 0;
        attackComboStep = (attackComboStep % 3) + 1;
        lastAttackInputAt = now;
        lastAttackAt = now;
        attackStartedAt = now;
        playSfx(equipment.active==='sword'?'swordSwing':'punchSwing', equipment.active==='sword' ? undefined : { pitch: attackComboStep === 1 ? 1.14 : attackComboStep === 2 ? 0.96 : 0.80 });
        if (isXGod && useSideScrollXGodRun && equipment.active === 'hands') {
          meleePoseUntil = attackVisualUntil = now + 260;
          meleeDirection = facingDirection;
          if (grounded) {
            movementLockedUntil = now + 215;
            if (moveAxis * facingDirection > 0) {
              unarmedPunchStepUntil = now + 65;
              unarmedPunchStepDir = facingDirection;
              player.setVelocityX(facingDirection * 145);
              if (!reducedHeroMotion.matches) showTurnSkidDust(scene, facingDirection);
            } else {
              unarmedPunchStepUntil = -9999;
              player.setVelocityX(0);
            }
          }
        } else {
          attackVisualUntil = now + (isShadow&&equipment.active==='hands'?800:selectedCharacterId==='teleportation_c'?420:isXGod && useSideScrollXGodRun ? 430 : attackComboStep === 3 ? 360 : 300);
        }
        const combo = attackComboStep;
        const attackEquipment=equipment.active;
        const blinkCounter=selectedCharacterId==='teleportation_c'&&now<teleport.counterUntil;
        blinkStrikeVisual=blinkCounter;
        const attackTeleport=teleport.blinks+teleport.recalls;
        attackResolution='pending';
        scene.time.delayedCall(isShadow&&attackEquipment==='hands'?500:selectedCharacterId==='teleportation_c'?(blinkCounter?55:125):isXGod && useSideScrollXGodRun ? (hasFlameSword ? 172 : 140) : !isXGod ? 100 : 0, () => {
          attackResolution=!player.active||isRespawning||isLevelClearing?'inactive':equipment.active!==attackEquipment?'equipment_changed':now<=lastDamageAt?'damaged':selectedCharacterId==='teleportation_c'&&attackTeleport!==teleport.blinks+teleport.recalls?'teleported':'resolved';
          if(attackResolution==='resolved' && !doodleSlug?.isPiloted && !mobility?.busy){
            if(isShadow&&attackEquipment==='hands'){
              const closeShadow=combo===3?meleeTargets(TAP_MELEE_REACH+20,facingDirection):[];
              if(closeShadow.length)resolveMelee(scene,closeShadow,2,3,facingDirection,TAP_MELEE_REACH+20);
              else fireShadowHole(scene);
            }else performAttack(scene, combo,blinkCounter);
          }
        });
        }
      }
      }
      updatePowerupEffects(scene);

      if (!mobility?.busy && tryHeadStomp(scene)) jumpedThisFrame = true;
      if (!mobility?.busy && trySpringLaunch(scene)) jumpedThisFrame = true;
      const platformSnapped = snapPlayerToPlatformTop();
      if (platformSnapped) lastGroundedAt = now;
      updatePlayerVisual(scene, (grounded || platformSnapped) && !jumpedThisFrame, delta);
      signature?.present();
      mobility?.present(Boolean(doodleSlug?.isPiloted||nativeCombat?.casting||nativeCombat?.swinging||signature?.casting || xgodDamagePose?.active || !isCrouching&&now < attackVisualUntil || now<emberUntil),
        Boolean(doodleSlug?.isPiloted||signature?.casting || xgodDamagePose?.active || now<emberUntil),
        isCrouching?{equipment:isKai&&equipment.active==='hands'?'blaster':equipment.active,firing:now<shotRecoilUntil||now<attackVisualUntil}:undefined);
      if(isKlause&&nativeCombat instanceof KillerKlauseCombat)
        nativeCombat.present(mobility?.visibleSprite??player,initialKlauseInvincible||now-lastDamageAt>=0&&now-lastDamageAt<850,now);
      emberJets?.present(equipment.active==='ember'&&now<emberUntil,EMBER_DASH.duration-emberRemaining,emberDirection,
        Boolean(signature?.casting||xgodDamagePose?.active||heroDeathVisual?.active),Boolean(signature?.casting||xgodDamagePose?.active||heroDeathVisual?.active||mobility?.read().texture));
      if (xgodDamagePose?.active) {
        xgodDamagePose.setPosition(player.x, (player.body as Phaser.Physics.Arcade.Body).bottom).setFlipX(facingDirection < 0);
      }
      updateWorldCombat(scene,delta);
    }

    function updateWorldCombat(scene:Phaser.Scene,delta:number){
      supplyCrates?.update(player,projectiles,hitStopActive?0:delta);
      battlefield?.update(scene.time.now, finisher?.active);
      setPieces?.update(hitStopActive?0:delta,scene.time.now);
      miniBoss?.update(hitStopActive?0:delta,scene.time.now);
      bossArenaCombat?.update(hitStopActive?0:delta,scene.time.now);
      doodleSlug?.update(facingDirection,scene.time.now);
      if(stageBoost('loot-magnet'))for(const child of pickups.getChildren()){const coin=child as Phaser.Physics.Arcade.Sprite;if(!coin.active||coin.getData('kind')!=='coin'||!coin.body?.enable||platformSeparatesPlayerAndEnemy(coin))continue;const distance=Phaser.Math.Distance.Between(coin.x,coin.y,player.x,player.y-45);if(distance<190){scene.tweens.killTweensOf(coin);const t=Math.min(.25,delta/140);coin.setPosition(Phaser.Math.Linear(coin.x,player.x,t),Phaser.Math.Linear(coin.y,player.y-45,t));}}
      chestLooks?.update({delta,x:player.x,feet:(player.body as Phaser.Physics.Arcade.Body).bottom,height:CHARACTER_SIZES[selectedCharacterId].target,facing:facingDirection,visible:player.visible&&!isRespawning&&!heroDeathVisual?.active,airPose:Boolean(mobility?.visibleSprite?.visible),celebrating:Boolean(heroCelebration?.active),elves:nativeCombat instanceof KillerKlauseCombat?nativeCombat.read().helpers.avatars:undefined,buddy:workshopCombat?.buddyVisual});
      const mobilityHints=mobility?.read();
      controlHints?.update({hero:selectedCharacterId,equipment:equipment.active,x:player.x,now:scene.time.now,
        attacks:nativeCombat instanceof KillerKlauseCombat?nativeCombat.read().meleeSwings:attackStartedAt,
        shots:shotsFired,grenades:battlefield?.read().grenadesThrown??0,special:specialUsedForHint,
        airborne:!isPlayerGrounded(player.body as Phaser.Physics.Arcade.Body),doubleJumps:mobilityHints?.doubleJumps??0,
        slams:mobilityHints?.bombs??0,objective:routeEncounters.some(e=>e.read().objectiveVisible),winch:setPieces?.nearestWinch(player.x)});
      if(!isRespawning&&!heroCelebration?.active&&player.visible){
        const hurtElapsed=scene.time.now-lastDamageAt;
        if(hurtElapsed>=0&&hurtElapsed<850&&!isZGod){
          player.setAlpha(Math.floor(hurtElapsed/70)%2===0?0.48:1);
        }else if(player.alpha!==1&&!signature?.invulnerable){
          player.setAlpha(1);
        }
      }
      updateEnemies(scene);
      flinches.update(scene.time.now);
      if (shieldOverlay) drawShieldOverlays(shieldOverlay, enemies, scene.time.now);
      if (!hitStopActive) routeEncounters.forEach(encounter=>encounter.update(delta));
      if (footfallCamera) {
        const camera = scene.cameras.main;
        const followY = platformRouteCamera ? 120 : 45;
        if (bossArenaCameraLocked || camera.panEffect.isRunning || routeEncounters.some(encounter=>encounter.holdsCamera)) {
          footfallCamera.clear(followY);
        } else {
          const body = player.body;
          const touch = readVirtualControls();
          const aiming = attackKey.isDown || shootKey.isDown || Boolean(touch?.attack||touch?.shoot) || scene.time.now<shotRecoilUntil;
          const steady = !aiming && !isCrouching && !isSkidding && !mobility?.busy && !hitStopActive;
          const unarmedRun = isXGod && equipment.active==='hands';
          footfallCamera.update(delta,characterStride,body.velocity.x,unarmedRun?405:playFeel.runSpeed,isPlayerGrounded(body),steady,followY,unarmedRun?34:27);
        }
      }
      updateDinioCompanion(scene, delta);
      updateDoghostCompanion(scene, delta);
      updateTeleportationCCompanion(scene, delta);
      workshopCombat.updateBuddy(cosmeticsRef.current.buddy,delta,!hitStopActive&&!heroCelebration?.active);
      cleanupProjectiles(delta);
      combatEffects.tick(projectiles);
      chargeEffects.clear();
      if (blasterChargeMs >= 350) {
        const {x,y} = blasterMuzzle(scene);
        chargeEffects.muzzle(x,y,blasterChargeMs,scene.time.now);
      }
      for (const child of projectiles.getChildren()) {
        const shot = child as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        if (shot.active && shot.getData('chargedShot')) {
          chargeEffects.trail(shot.x,shot.y,Number(shot.getData('chargeOriginX')),Math.sign(shot.body.velocity.x));
        }
      }
      fireBlades?.update(delta);
      updateBossHud(scene);
      mobility?.refreshSmashVisibility();
      updateRooftopRush(scene);

      if (player.y > (tunnel ? cityBottom : WORLD_HEIGHT + 160)) {
        damagePlayer(scene, 35, true);
      }
    }

    function makeBackground(scene: Phaser.Scene) {
      addBackdropDetail(scene, currentLevel, worldWidth * .44 + 1600);
      if (!christmas || currentLevel > 3) addGroundParallaxScenery(scene, currentLevel, worldWidth, thanksgiving);
      const panorama = (key: string, depth: number, y = 0, alpha = 1, minWidth = 2520) => {
        const image = scene.add.image(0, y, key).setOrigin(0).setDepth(depth).setAlpha(alpha);
        distantPanoramas.push({ image, minWidth });
        layoutDistantPanoramas();
      };
      if(thanksgiving)autumnLeaves=new AutumnLeaves(scene,viewport.width);
      if(christmas){christmasSnow=new ChristmasSnow(scene);if(currentLevel<=3){panorama('christmas_panorama',-30);return;}}
      if (currentLevel <= 2) {
        panorama(currentLevel === 1 ? 'school_rooftop_panorama' : 'graveyard_moonlit_panorama', -30);
        return;
      }
      if (currentLevel === 4) {
        scene.add.rectangle(0, 0, worldWidth, SCREEN_HEIGHT, 0x746184).setOrigin(0).setDepth(-50);
        panorama('witchwood_panorama', -40);
        panorama('witchwood_parallax', -25, -45, .78, 2920);
        return;
      }
      if (currentLevel === FINAL_LEVEL) {
        scene.add.rectangle(0, 0, worldWidth, SCREEN_HEIGHT, 0x111022).setOrigin(0).setDepth(-50);
        panorama('void_regent_pencil_panorama', -30);
        return;
      }
      scene.add.rectangle(0, 0, worldWidth, SCREEN_HEIGHT, 0x0f172a).setOrigin(0).setDepth(-50);
      let currentX = 0;
      let bgIndex = 0;
      while (currentX < worldWidth) {
        const key = level.backgrounds[bgIndex % level.backgrounds.length];
        const image = scene.add.image(currentX, SCREEN_HEIGHT, key)
          .setOrigin(0, 1)
          .setDisplaySize(1520, 640)
          .setDepth(-30)
          .setTint(level.tint);
        image.setScrollFactor(0.20,0);
        currentX += 1460;
        bgIndex += 1;
      }
      scene.add.rectangle(0, 520, worldWidth, 220, 0x020617, 0.16).setOrigin(0).setDepth(-15);
    }

    function layoutDistantPanoramas() {
      const travel = Math.max(1, worldWidth - viewport.width);
      for (const { image, minWidth } of distantPanoramas) {
        const width = Math.max(minWidth, viewport.width + 320);
        image.setDisplaySize(width, SCREEN_HEIGHT).setScrollFactor((width - viewport.width) / travel, 0);
      }
    }

    function canStandUp() {
      const body = player.body as Phaser.Physics.Arcade.Body;
      const top = body.bottom - ((!isXGod||useDrawnXGod)?standingBodyHeight(selectedCharacterId):heroBodyHeight * player.scaleY);
      return !platforms.getChildren().some(child => {
        const b = child.body as Phaser.Physics.Arcade.StaticBody | undefined;
        return Boolean(b?.enable && b.height > 56 && body.right > b.x + 1 && body.left < b.x + b.width - 1
          && top < b.y + b.height && player.y > b.y + 1);
      });
    }

    function setCrouching(crouched: boolean, now: number) {
      if (!isXGod) {
        if (crouched === isCrouching || !crouched && !canStandUp()) return;
        const body = player.body as Phaser.Physics.Arcade.Body;
        const previousHeight = body.height;
        isCrouching = crouched;
        const height = crouched ? (isKai?75:isZGod?135:150) : heroBodyHeight;
        const baseline=player.originY*player.height;
        body.setSize(heroBodyWidth,height,false).setOffset((player.width-heroBodyWidth)/2,baseline-height);
        sizePlayerBody(player,selectedCharacterId,crouched);
        const shift = previousHeight-body.height;
        body.position.y += shift; body.prev.y += shift; body.prevFrame.y += shift; body.updateCenter();
        return;
      }
      if (!isXGod || !useSideScrollXGodRun || crouched === isCrouching) return;
      if (!crouched && !canStandUp()) return;
      const body = player.body as Phaser.Physics.Arcade.Body;
      const previousHeight = body.height;
      isCrouching = crouched;
      if (crouched) {
        attackVisualUntil = now;
      }
      // Shift both current and previous bounds; otherwise Arcade treats the resize as movement.
      body.setSize(96, crouched ? 160 : 270, false).setOffset((player.width-96)/2, crouched ? 320 : 210);
      if(useDrawnXGod)sizePlayerBody(player,selectedCharacterId,crouched);
      const shift = previousHeight - body.height;
      body.position.y += shift;
      body.prev.y += shift;
      body.prevFrame.y += shift;
      body.updateCenter();
    }

    function makeAnimations(scene: Phaser.Scene) {
      for(const kind of Object.keys(ENEMY_MOTION) as GroundFoe[]){
        if(!scene.textures.exists(foeTexture(kind)))continue;
        scene.anims.create({key:foeWalk(kind),frames:Array.from({length:8},(_,n)=>({key:foeTexture(kind),frame:String(n)})),frameRate:ENEMY_MOTION[kind].fps,repeat:-1});
      }

      const walkKey = getPlayerWalkTexture(scene);
      const walkAnimKey = getWalkAnimationKey(walkKey);
      if (scene.textures.exists(walkKey) && !scene.anims.exists(walkAnimKey)) {
        const usableFrames = getPlatformerRunFrameCount(scene, walkKey);
        scene.anims.create({
          key: walkAnimKey,
          frames: scene.anims.generateFrameNumbers(walkKey, { start: 0, end: Math.max(0, usableFrames - 1) }),
          frameRate: walkKey === "runner_blaster-run" ? 32 : walkKey.startsWith("runner_") || walkKey === "xgod_side_scroll_sprint_run_v1" ? 16 : isXGod ? 12 : 10,
          repeat: -1
        });
      }
      if (scene.textures.exists("character_attack") && !scene.anims.exists("platformer_player_attack")) {
        const usableFrames = Math.max(1, getPlatformerRunFrameCount(scene, "character_attack"));
        scene.anims.create({ key: "platformer_player_attack", frames: scene.anims.generateFrameNumbers("character_attack", { start: 0, end: Math.max(0, usableFrames - 1) }), frameRate: 9, repeat: 0 });
      }
      if (scene.textures.exists("doghost_walk") && !scene.anims.exists("platformer_doghost_walk")) {
        scene.anims.create({ key: "platformer_doghost_walk", frames: Array.from({length:8},(_,n)=>({key:"doghost_walk",frame:String(n)})), frameRate: 12, repeat: -1 });
      }
      if (scene.textures.exists("teleportation_c_walk") && !scene.anims.exists("platformer_teleportation_c_walk")) {
        scene.anims.create({ key: "platformer_teleportation_c_walk", frames: scene.anims.generateFrameNumbers("teleportation_c_walk", { start: 0, end: 3 }), frameRate: 12, repeat: -1 });
      }
      if (scene.textures.exists("xgod_side_scroll_attack_v2") && !scene.anims.exists("platformer_xgod_side_scroll_attack")) {
        scene.anims.create({
          key: "platformer_xgod_side_scroll_attack",
          frames: scene.anims.generateFrameNumbers("xgod_side_scroll_attack_v2", { start: 0, end: 5 }),
          frameRate: 12,
          repeat: 0
        });
      }
      Object.values(BOSS_DEFINITIONS).forEach((boss) => {
        const animationKey = getBossAnimationKey(boss);
        if (scene.textures.exists(boss.textureKey) && !scene.anims.exists(animationKey)) {
          scene.anims.create({
            key: animationKey,
            frames: boss.textureKey === "boss_kilina" ? [1, 2, 3, 2].map(frame => ({ key: boss.textureKey, frame }))
              : scene.anims.generateFrameNumbers(boss.textureKey, { start: 0, end: boss.frameCount - 1 }),
            frameRate: boss.textureKey === "boss_void_regent" || boss.textureKey === "boss_kilina" ? 9 : 7,
            repeat: -1
          });
        }
      });
    }

    function makeCinderShockwaveTexture(scene: Phaser.Scene) {
      if (scene.textures.exists("cinder_quake_wave")) return;
      const art = scene.make.graphics({ x: 0, y: 0 }, false);
      art.fillStyle(0xf97316, 0.28).fillEllipse(48, 25, 92, 34);
      art.lineStyle(8, 0xff8a1f, 0.96).strokeEllipse(48, 25, 84, 24);
      art.lineStyle(3, 0xffe089, 0.95).strokeEllipse(48, 23, 56, 12);
      art.generateTexture("cinder_quake_wave", 96, 50);
      art.destroy();
    }

    function getPlayerWalkTexture(scene: Phaser.Scene) {
      if(isNativeHero)return isKlause?'klause_body':'turkey_king_body';
      if(isShadow)return 'shadow_idle';
      if(isElytron)return 'elytron_movement';
      if(isKai)return 'kai_movement';
      if (!isXGod && scene.textures.exists("character_walk")) return "character_walk";
      if (playerSprite && scene.textures.exists("player_walk")) return "player_walk";
      if (isXGod && useSideScrollXGodRun) {
        if (hasFlameSword && scene.textures.exists("xgod_side_scroll_fire_sword_run_v1")) return "xgod_side_scroll_fire_sword_run_v1";
        return playerPosePrefix()+'run';
      }
      if (hasFlameSword && scene.textures.exists("xgod_platformer_sword_run")) return "xgod_platformer_sword_run";
      if (isXGod && scene.textures.exists("xgod_platformer_run")) return "xgod_platformer_run";
      if (hasFlameSword && scene.textures.exists("player_sword_walk")) return "player_sword_walk";
      return "player_walk_internal";
    }

    function getWalkAnimationKey(textureKey: string) {
      return `platformer_player_walk_${textureKey}`;
    }

    function getBossAnimationKey(boss: typeof BOSS_DEFINITIONS[BossId]) {
      return `platformer_boss_${boss.textureKey}`;
    }

    function getPlatformerRunFrameCount(scene: Phaser.Scene, textureKey: string) {
      const frameTotal = scene.textures.get(textureKey).frameTotal;
      return Math.max(1, frameTotal - 1);
    }

    function addPlatform(scene: Phaser.Scene, rect: PlatformRect) {
      if (hasForegroundArt(scene)) {
        if (rect.h <= 56) {
          addForegroundTiles(scene, rect.x, rect.y, rect.w, rect.h, 'platform', 220, rect.h).setDepth(1);
        } else {
          const cap = 13;
          addForegroundTiles(scene, rect.x, rect.y, rect.w, cap, 'cap', 220, cap).setDepth(1);
          addForegroundTiles(scene, rect.x, rect.y + cap, rect.w, rect.h - cap, 'face', 220, 96).setDepth(1);
        }
      } else if (!rockTerrain) {
        const texture = scene.textures.get(level.blockKey);
        if (!texture.has("cap")) {
          const image = texture.getSourceImage();
          texture.add("cap", 0, 0, 0, image.width, 196);
          texture.add("bricks", 0, 0, 196, image.width, image.height - 196);
        }
        const tint = currentLevel === 4 ? 0xd4deac : 0xffffff;
        addTerrainTiles(scene, rect.x, rect.y, rect.w, Math.min(20, rect.h), level.blockKey, "cap", .26, 20 / 196).setOrigin(0).setDepth(1).setTilePosition(rect.x, 0).setTint(tint);
        if (rect.h > 20) addTerrainTiles(scene, rect.x, rect.y + 20, rect.w, rect.h - 20, level.blockKey, "bricks", .26).setOrigin(0).setDepth(1).setTilePosition(rect.x, 0).setTint(tint);
      } else {
        const texture = scene.textures.get(level.blockKey);
        if (!texture.has('rock')) {
          const inset = currentLevel === FINAL_LEVEL ? 240 : 75;
          const width = texture.getSourceImage().width - 2 * inset;
          texture.add('rockCap', 0, inset, 0, width, 52);
          texture.add('rock', 0, inset, 52, width, 204);
        }
        const lip = Math.min(12, rect.h);
        addTerrainTiles(scene, rect.x, rect.y, rect.w, lip, level.blockKey, 'rockCap', .52, lip / 52).setOrigin(0).setDepth(1).setTilePosition(rect.x, 0);
        if (rect.h > lip) addTerrainTiles(scene, rect.x, rect.y + lip, rect.w, rect.h - lip, level.blockKey, 'rock', .52, Math.min(.44, (rect.h - lip) / 204)).setOrigin(0).setDepth(1).setTilePosition(rect.x, 0);
      }
      drawPlatformArchitecture(scene, archBackGfx, archRailGfx, rect, level.platforms, currentLevel);
      if (!hasForegroundArt(scene)) drawTerrainDetail(terrainDetail, rect, currentLevel);
      const body = scene.add.rectangle(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h, 0xffffff, 0);
      scene.physics.add.existing(body, true);
      body.setData("oneWay", rect.h <= 56);
      platforms.add(body);
    }

    function addMovingPlatform(scene: Phaser.Scene, plan: MovingPlatformPlan) {
      const horizontal=plan.axis==='x';
      const displacement=Math.cos((plan.phase??0)*Math.PI*2)*plan.travel;
      const startY = plan.y + (horizontal?0:displacement);
      // Industrial steel hoist cables / rail tracks so moving platforms feel mechanized, not floating.
      if(horizontal){
        scene.add.rectangle(plan.x+plan.w/2,plan.y+plan.h/2,plan.travel*2+plan.w,8,0x272038,.82).setDepth(0);
        scene.add.rectangle(plan.x+plan.w/2,plan.y+plan.h/2,plan.travel*2+plan.w,2,0x94a3b8,.85).setDepth(0);
      } else {
        for (const x of [plan.x + 14, plan.x + plan.w - 14]) {
          scene.add.rectangle(x, (plan.y + plan.travel + plan.h) / 2, 6, plan.y + plan.travel + plan.h, 0x1e192c, 0.78).setDepth(0);
          scene.add.rectangle(x, (plan.y + plan.travel + plan.h) / 2, 2, plan.y + plan.travel + plan.h, 0x94a3b8, 0.72).setDepth(0);
        }
      }
      const startX = plan.x + (horizontal ? displacement : 0);
      const sprite = hasForegroundArt(scene)
        ? addForegroundTiles(scene, startX, startY, plan.w, plan.h, 'bridge', 180, plan.h)
        : addTerrainTiles(scene, startX, startY, plan.w, plan.h, level.blockKey, rockTerrain ? 'rock' : undefined, rockTerrain ? .52 : .22, rockTerrain ? .22 : .1).setOrigin(0).setTint(0xd8fff0);
      sprite.setDepth(3);
      scene.physics.add.existing(sprite);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false).setImmovable(true);
      body.setFriction(1,0);
      body.checkCollision.down = body.checkCollision.left = body.checkCollision.right = false;
      lifts.push({ plan, sprite, body });
      scene.physics.add.collider(player, sprite, undefined, () => {
        const rider = player.body as Phaser.Physics.Arcade.Body;
        return rider.velocity.y >= body.velocity.y - 10 && rider.prev.y + rider.height <= body.prev.y + 10;
      });
    }

    function addCrumblingPlatform(scene:Phaser.Scene,plan:CrumblingPlatformPlan){
      const art = hasForegroundArt(scene)
        ? addForegroundTiles(scene, plan.x, plan.y, plan.w, plan.h, 'platform', 180, plan.h)
        : addTerrainTiles(scene,plan.x,plan.y,plan.w,plan.h,level.blockKey,rockTerrain ? 'rock' : undefined,rockTerrain ? .52 : .22,rockTerrain ? .2 : .1).setOrigin(0).setTint(0xe8d3b6);
      art.setDepth(3);
      const cracks=scene.add.graphics().setPosition(plan.x,plan.y).setDepth(4);
      // Cracked masonry lip & rusted iron wall-bolts so crumbling ledges look weathered, not floating
      cracks.fillStyle(0x271f33, 0.88).fillRect(2, plan.h - 4, plan.w - 4, 8);
      cracks.lineStyle(3, 0x1c1628, 0.92).strokeRect(0, 0, plan.w, plan.h);
      cracks.lineStyle(2,0x392c3e,.85);
      for(const x of [plan.w*.3,plan.w*.7])cracks.lineBetween(x,2,x-8,12).lineBetween(x-8,12,x+3,21).lineBetween(x+3,21,x-4,plan.h-2);
      const collider=scene.add.rectangle(plan.x+plan.w/2,plan.y+plan.h/2,plan.w,plan.h,0xffffff,0);
      scene.physics.add.existing(collider,true);
      const body=collider.body as Phaser.Physics.Arcade.StaticBody;
      crumbleLedges.push({plan,state:createCrumble(),art,cracks,body});
      scene.physics.add.collider(player,collider,undefined,()=>{
        const rider=player.body as Phaser.Physics.Arcade.Body;
        return body.enable&&rider.velocity.y>=0&&rider.prev.y+rider.height<=body.top+8;
      });
    }

    function addTimedVent(scene:Phaser.Scene,plan:TimedVentPlan){
      scene.add.image(plan.x+plan.w/2,plan.y-5,level.hazardKey).setDisplaySize(plan.w,16).setDepth(4);
      const texture=scene.textures.get(level.hazardKey);
      if(!texture.has('eruption')){
        const [x,y,w,h]=currentLevel===3?[190,231,200,343]:[940,143,200,426];
        texture.add('eruption',0,x,y,w,h);
      }
      const art=scene.add.image(plan.x+plan.w/2,plan.y,level.hazardKey,'eruption')
        .setDisplaySize(plan.w,plan.height).setOrigin(.5,1).setDepth(6).setVisible(false);
      const warning=scene.add.graphics().setDepth(5);
      const collider=scene.add.rectangle(plan.x+plan.w/2,plan.y-plan.height/2,plan.w,plan.height,0xffffff,0);
      scene.physics.add.existing(collider,true);hazards.add(collider);
      const body=collider.body as Phaser.Physics.Arcade.StaticBody;
      body.enable=false;
      vents.push({plan,art,warning,body,phase:'idle'});
    }

    function updateGroundObstacles(scene:Phaser.Scene,delta:number){
      if(hitStopActive)return;
      platformRoute?.update(delta);
      for (const route of extraPlatformRoutes) route.update(delta);
      const rider=player.body as Phaser.Physics.Arcade.Body;
      for(const ledge of crumbleLedges){
        const {plan,state,body,art,cracks}=ledge;
        const overlap=rider.right>plan.x&&rider.left<plan.x+plan.w;
        const riding=body.enable&&overlap&&Math.abs(rider.bottom-plan.y)<=4&&rider.velocity.y>=-20;
        stepCrumble(state,plan,delta,riding,overlap&&rider.bottom>plan.y-4&&rider.top<plan.y+plan.h);
        body.enable=state.phase!=='gone';
        const falling=state.phase==='gone';
        const visible=!falling||state.elapsed<280;
        const shake=state.phase==='shaking'?Math.sin(state.elapsed*.08)*2:0;
        const fall=falling?state.elapsed*.2:0;
        art.setVisible(visible).setPosition(plan.x+shake,plan.y+fall)
          .setAlpha(falling?Math.max(0,1-state.elapsed/280):1)
          .setTint(state.phase==='shaking'?0xffcc84:0xe8d3b6);
        cracks.setVisible(visible).setPosition(art.x,art.y).setAlpha(art.alpha);
      }
      for(const vent of vents){
        const {plan,body,art,warning}=vent;
        const nextPhase=ventPhase(liftClock,plan);
        if(nextPhase==='warning'&&vent.phase!=='warning'
          &&Math.abs(rider.center.x-plan.x-plan.w/2)<450&&Math.abs(rider.center.y-plan.y)<300){
          playSfx('ventWarning',{pitch:currentLevel===6?.85:1});
        }
        vent.phase=nextPhase;
        body.enable=vent.phase==='active';
        art.setVisible(body.enable).setAlpha(.8+Math.sin(liftClock*.025)*.15);
        warning.clear();
        if(vent.phase==='warning'){
          warning.lineStyle(2,0xffd276,.6+Math.sin(liftClock*.018)*.25)
            .strokeRect(plan.x,plan.y-plan.height,plan.w,plan.height);
          warning.fillStyle(0xffd276,.15).fillRect(plan.x,plan.y-plan.height,plan.w,plan.height);
        }
      }
    }

    function resetGroundObstacles(){
      routeEncounters.forEach(encounter=>encounter.reset());
      battlefield?.refillBombs(isXGod?6:4);
      setPieces?.resetOnRespawn();
      for(const ledge of crumbleLedges){ledge.state=createCrumble();ledge.body.enable=true;ledge.art.setPosition(ledge.plan.x,ledge.plan.y).setVisible(true).setAlpha(1);}
    }

    function addSpringPad(scene: Phaser.Scene, plan: SpringPadPlan) {
      const texture = scene.textures.get("rooftop_spring_pad");
      if (!texture.has("pad")) texture.add("pad", 0, 55, 240, 1810, 465);
      const sprite = scene.add.image(plan.x, plan.y + 2, "rooftop_spring_pad", "pad")
        .setOrigin(0.5, 1).setDisplaySize(plan.width, 42).setDepth(5);
      springPads.push({ plan, sprite, readyAt: 0, launches: 0 });
      if (springPads.length === 1) {
        scene.add.text(plan.x, plan.y - 74, "BOUNCE!", {
          fontFamily: "Gochi Hand, sans-serif", fontSize: "23px", color: "#dcf4ac",
          stroke: "#263020", strokeThickness: 4
        }).setOrigin(0.5).setDepth(7);
      }
    }

    function trySpringLaunch(scene: Phaser.Scene) {
      const body = player.body as Phaser.Physics.Arcade.Body;
      if (body.velocity.y < -20 || scene.time.now < movementLockedUntil) return false;
      const pad = springPads.find(({ plan, readyAt }) => scene.time.now >= readyAt
        && body.right > plan.x - plan.width / 2 + 8 && body.left < plan.x + plan.width / 2 - 8
        && body.bottom >= plan.y - 10 && body.bottom <= plan.y + 18);
      if (!pad) return false;
      setCrouching(false, scene.time.now);
      placePlayerOnPlatform(player.x, pad.plan.y - 26, true);
      body.setVelocityY(-pad.plan.launchSpeed);
      body.blocked.down = body.touching.down = false;
      springJumpUntil = scene.time.now + 650;
      stompChain = 0;
      airLaunchKind = "spring";
      jumpBufferedAt = lastGroundedAt = -9999;
      pad.readyAt = scene.time.now + 450;
      pad.launches += 1;
      playSfx('spring');
      const baseX = pad.sprite.scaleX;
      const baseY = pad.sprite.scaleY;
      scene.tweens.add({ targets: pad.sprite, scaleX: baseX * 1.13, scaleY: baseY * 0.48,
        duration: 85, yoyo: true, ease: "Back.easeOut" });
      return true;
    }

    function makeRooftopStarTexture(scene: Phaser.Scene) {
      // Small gameplay marker: irregular ink edges and pencil hatch strokes.
      const art = scene.make.graphics({ x: 0, y: 0 });
      const points = Array.from({ length: 10 }, (_, i) => {
        const angle = -Math.PI / 2 + i * Math.PI / 5;
        const radius = i % 2 === 0 ? 25 : 12;
        return new Phaser.Geom.Point(32 + Math.cos(angle) * radius, 32 + Math.sin(angle) * radius);
      });
      art.fillStyle(0xf2b4e9).fillPoints(points, true);
      art.lineStyle(3, 0x332334).strokePoints(points, true);
      art.lineStyle(1, 0x995b9c, 0.65);
      [[24, 22, 38, 17], [23, 29, 42, 22], [20, 37, 41, 29], [25, 42, 41, 36]].forEach(([x1, y1, x2, y2]) => art.lineBetween(x1, y1, x2, y2));
      art.generateTexture("rooftop_rush_star", 64, 64);
      art.destroy();
    }

    function addRooftopRushStars(scene: Phaser.Scene) {
      level.rooftopRush?.stars.forEach((point) => addPickup(scene, { ...point, kind: "rush_star" }));
    }

    function resetRooftopRush(scene: Phaser.Scene) {
      if (!level.rooftopRush || rushState !== "active") return;
      pickups.getChildren().filter((child) => (child as Phaser.Physics.Arcade.Sprite).getData("kind") === "rush_star")
        .forEach((child) => child.destroy());
      rushState = "ready";
      rushCollected = 0;
      rushEndsAt = 0;
      addRooftopRushStars(scene);
      rushHud?.setText("STARS RESET — TRY AGAIN!").setColor("#fff0bd").setVisible(true);
      rushNoticeUntil = scene.time.now + 1600;
    }

    function updateRooftopRush(scene: Phaser.Scene) {
      if (!level.rooftopRush || !rushHud) return;
      if (rushState === "active") {
        if (scene.time.now >= rushEndsAt) {
          resetRooftopRush(scene);
          return;
        }
        const seconds = (rushEndsAt - scene.time.now) / 1000;
        rushHud.setVisible(true).setColor(seconds < 4 ? "#ffb494" : "#f4dcff")
          .setText(`ROOFTOP RUSH  ${rushCollected}/${level.rooftopRush.stars.length}  ·  ${seconds.toFixed(1)}s`);
      } else if (scene.time.now >= rushNoticeUntil) rushHud.setVisible(false);
    }

    function isPlayerGrounded(body: Phaser.Physics.Arcade.Body) {
      if (body.blocked.down) return true;
      // Overlap-only coins, checkpoints, and enemies also set touching.down.
      // A grounded player needs an actual supporting surface beneath their feet.
      if (body.velocity.y >= -20 && level.platforms.some(rect =>
        body.right > rect.x + 2 && body.left < rect.x + rect.w - 2 && Math.abs(body.bottom - rect.y) <= 3)) return true;
      if (setPieces?.isStandingOnSetPiece(body)) return true;
      if(crumbleLedges.some(ledge=>ledge.body.enable&&body.velocity.y>=-20&&body.right>ledge.body.left&&body.left<ledge.body.right&&Math.abs(body.bottom-ledge.body.top)<=3))return true;
      // Arcade contact can skip a tick as a lift accelerates away from the rider.
      return lifts.some(({ body: lift }) =>
        body.right > lift.left && body.left < lift.right &&
        Math.abs(body.bottom - lift.top) <= 3 &&
        body.velocity.y >= lift.velocity.y - 120);
    }

    function updateMovingPlatforms(delta: number) {
      if (hitStopActive || delta <= 0) return;
      const dtSec = Math.max(0.001, delta / 1000);
      liftClock += delta;
      for (const { plan, sprite, body } of lifts) {
        if (!sprite.active || !body) continue;
        const phase = (liftClock / plan.period + (plan.phase ?? 0)) * Math.PI * 2;
        const target = (plan.axis==='x'?plan.x:plan.y) + Math.cos(phase) * plan.travel;
        if(plan.axis==='x')body.setVelocityX((target-body.x)/dtSec);
        else body.setVelocityY((target - body.y) / dtSec);
      }
    }

    function snapPlayerToPlatformTop() {
      if (!isXGod || useSideScrollXGodRun) return false;
      if (!player?.active) return false;
      const body = player.body as Phaser.Physics.Arcade.Body;
      if (body.velocity.y < -20) return false;

      const playerHalfWidth = player.displayWidth * 0.24;
      const candidate = level.platforms
        .filter((rect) => player.x + playerHalfWidth >= rect.x && player.x - playerHalfWidth <= rect.x + rect.w)
        .map((rect) => ({ rect, standY: getPlatformStandY(player.x, rect) }))
        .filter((candidate): candidate is { rect: PlatformRect; standY: number } => candidate.standY !== null)
        .filter(({ standY }) => player.y >= standY - 2 && player.y <= standY + 10)
        .sort((a, b) => Math.abs(player.y - a.standY) - Math.abs(player.y - b.standY))[0];

      if (!candidate) return false;
      placePlayerOnPlatform(player.x, candidate.standY, true);
      body.blocked.down = true;
      return true;
    }

    function placePlayerOnPlatform(x: number, preferredY?: number, keepHorizontalVelocity = false) {
      if (tunnel && (preferredY??480)<890) {
        tunnel=undefined;
        player.scene.cameras.main.setBounds(0,0,worldWidth,SCREEN_HEIGHT);
      }
      mobility?.cancel(true);
      if(!keepHorizontalVelocity) {
        heroMotion.reset();
        clinch = undefined;
        closeAttack.cancel();
      }
      audioAirborneAt=null;
      if(!keepHorizontalVelocity)stopEmber();
      jumpQueuedAt = downQueuedAt = jumpBufferedAt = -9999;
      const body = player.body as Phaser.Physics.Arcade.Body;
      // A raised platform can overlap the ground below it. Explicit stand heights
      // must win here or a valid mid-air catch would incorrectly snap to ground.
      const y = preferredY ?? getPlatformStandY(x) ?? player.y;
      const velocityX = keepHorizontalVelocity ? body.velocity.x : 0;
      body.reset(x, y);
      setCrouching(false, latestSceneTime);
      body.setVelocity(velocityX, 0);
      body.blocked.down = true;
      body.touching.down = true;
    }

    function getPlatformStandY(x: number, onlyRect?: PlatformRect) {
      const standOffset = !isXGod || useSideScrollXGodRun ? 0 : XGOD_PLATFORM_STAND_OFFSET;
      const platform = (onlyRect ? [onlyRect] : level.platforms)
        .find((rect) => x >= rect.x && x <= rect.x + rect.w);
      return platform ? platform.y - standOffset : null;
    }

    function addHazard(scene: Phaser.Scene, rect: PlatformRect) {
      if (currentLevel === 1 || rect.h <= 20) {
        scene.add.image(rect.x + rect.w / 2, rect.y + rect.h / 2, level.hazardKey).setDisplaySize(rect.w, rect.h).setDepth(4);
      } else {
        addTerrainTiles(scene, rect.x, rect.y, rect.w, rect.h, level.hazardKey).setOrigin(0).setDepth(4);
      }
      const body = scene.add.rectangle(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h, 0xffffff, 0);
      scene.physics.add.existing(body, true);
      hazards.add(body);
    }

    function addCheckpoint(scene: Phaser.Scene, x: number, y: number, index: number) {
      const support=checkpointSupport(x,level.platforms);
      const flag = checkpoints.create(support.x, support.y, "checkpoint_flag") as Phaser.Types.Physics.Arcade.SpriteWithStaticBody;
      flag.setData("index", index).setDepth(8);
      if (index <= checkpointIndex) flag.setTint(0x34d399);
      flag.setOrigin(CHECKPOINT_ART.originX,CHECKPOINT_ART.originY).setDisplaySize(CHECKPOINT_ART.width,CHECKPOINT_ART.height).refreshBody();
      flag.body.setSize(42*1.2,74*1.2);
      flag.body.position.set(support.x-42*1.2/2,support.y-74*1.2);
      flag.body.updateCenter();
    }

    function teleportSpace(){
      const body=player.body as Phaser.Physics.Arcade.Body;
      const staticRects: Array<{x:number;y:number;w:number;h:number}> = [];
      for(const child of platforms.getChildren()){
        const b=child.body as Phaser.Physics.Arcade.StaticBody|undefined;
        if(b?.enable)staticRects.push({x:b.x,y:b.y,w:b.width,h:b.height});
      }
      const rectangles=[...staticRects,...lifts.map(l=>({x:l.body.x,y:l.body.y,w:l.body.width,h:l.body.height})),
        ...crumbleLedges.filter(l=>l.body.enable).map(l=>l.plan)];
      const solids=rectangles.filter(r=>r.h>56);
      for(const encounter of routeEncounters){
        const gate=encounter.barrier();
        if(gate)solids.push(gate);
      }
      if(bossBarrier?.active&&bossBarrier.body){const b=bossBarrier.body as Phaser.Physics.Arcade.StaticBody;if(b.enable)solids.push({x:b.x,y:b.y,w:b.width,h:b.height});}
      return {solids,supports:rectangles,hazards:[...level.hazards,...vents.filter(v=>v.phase==='active').map(v=>({x:v.body.x,y:v.body.y,w:v.body.width,h:v.body.height}))],
        left:bossArenaBounds?.left??0,right:bossArenaBounds?.right??level.endX,
        halfWidth:body.width/2,height:body.height};
    }

    function signatureLanding(enemy:Phaser.Physics.Arcade.Sprite|null,behind:boolean){
      const body=player.body as Phaser.Physics.Arcade.Body,space=teleportSpace();
      const from={x:player.x,y:body.bottom};
      if(!enemy){
        const to=blinkDestination(from.x,from.y,facingDirection,space,isPlayerGrounded(body));
        return to?{...to,facing:facingDirection}:null;
      }
      const target=enemy.body as Phaser.Physics.Arcade.Body;
      const enemyDirection=enemy.getData('kind')==='boss' ? Number(enemy.getData('facing')) : enemy.flipX ? 1 : -1;
      const direction=behind?enemyDirection:Math.sign(target.center.x-player.x)||facingDirection;
      const x=target.center.x-direction*(target.width/2+body.width/2+14);
      const y=getPlatformStandY(x);
      if(y===null||Math.abs(y-from.y)>150||Math.abs(x-player.x)>540)return null;
      const to={x,y};
      if(!safeTeleportPoint(x,y,space,true)||!teleportPathClear(from,to,space))return null;
      return {...to,facing:Math.sign(target.center.x-x)||facingDirection};
    }

    function portalBurst(scene:Phaser.Scene,x:number,feet:number){
      const portal=scene.add.image(x,feet-48,'boss_tell_ring').setTint(0xc5a0ff).setDisplaySize(38,105).setDepth(24);
      scene.tweens.add({targets:portal,displayWidth:80,displayHeight:120,alpha:0,duration:300,onComplete:()=>portal.destroy()});
    }

    function tryTeleport(scene:Phaser.Scene,recall:boolean,grounded:boolean){
      const now=scene.time.now,body=player.body as Phaser.Physics.Arcade.Body;
      if(now<teleport.readyAt||isRespawning||isLevelClearing)return false;
      const from={x:player.x,y:body.bottom},space=teleportSpace();
      const anchor=teleport.anchor;
      const to=recall?anchor&&now<anchor.expires&&Math.abs(anchor.x-from.x)<=380&&Math.abs(anchor.y-from.y)<130
        &&safeTeleportPoint(anchor.x,anchor.y,space,true)&&teleportPathClear(from,anchor,space)?anchor:null:blinkDestination(from.x,from.y,facingDirection,space,grounded);
      if(!to){teleport.blocked++;return false;}
      if(!startTeleport(teleport,now,from,to,recall))return false;
      playSfx('teleport',{pitch:recall?.86:1});
      // Air blinks keep momentum; only a supported departure can become a safe recall point.
      if(!recall&&!safeTeleportPoint(from.x,from.y,space,true))teleport.anchor=null;
      const velocity={x:body.velocity.x,y:body.velocity.y};
      const ghost=scene.add.image(player.x,player.y,player.texture.key,player.frame.name).setOrigin(player.originX,player.originY)
        .setScale(player.scaleX,player.scaleY).setFlipX(player.flipX).setTint(0xb48bff).setAlpha(.5).setDepth(18);
      scene.tweens.add({targets:ghost,alpha:0,duration:260,onComplete:()=>ghost.destroy()});
      portalBurst(scene,from.x,from.y);portalBurst(scene,to.x,to.y);
      body.reset(to.x,to.y);body.setVelocity(velocity.x,velocity.y);body.updateFromGameObject();body.prev.copy(body.position);body.prevFrame.copy(body.position);
      attackVisualUntil=shotRecoilUntil=-9999;
      return true;
    }

    function playerPosePrefix(){
      return equipment.active==='sword'?'runner_sword-':equipment.active==='blaster'?'runner_blaster-':'runner_';
    }

    function applyEquipment(scene:Phaser.Scene,id:EquippedPowerup,blasterStyle?:BlasterStyle){
      if(isNativeHero)return;
      const next=equipPowerup(equipment,id,currentLevel);
      if(next===equipment)return;
      equipmentAttackQueuedAt = -9999;
      closeAttack.cancel();
      clinch = undefined;
      blasterChargeMs=0;chargeWasHeld=false;
      stopEmber();
      equipment=next;hasFlameSword=id==='sword';swordDurability=hasFlameSword?equipment.hits:0;
      const firstSword=isXGod&&id==='sword'&&!swordPresentationSeen;
      if(!firstSword)playSfx('powerup',{pitch:id==='frost'?1.15:id==='ember'?.85:id==='storm'?1.05:1});
      if(hasFlameSword)swordUnlocked=true;
      characterPowerUnlocked=true;emberUntil=-9999;powerAura?.clear();
      lastShotAt=lastAttackAt=-9999;attackVisualUntil=shotRecoilUntil=-9999;
      if(!firstSword)showCompanionJoinNotice(scene,`${hasKaiArm()?'KAI BLASTER ARM':POWERUPS[id].name.toUpperCase()} · 3 HITS`, hasKaiArm()?'#8feaff':'#'+POWERUPS[id].color.toString(16).padStart(6,'0'));
      if(firstSword)requestSwordPresentation();
      syncStats();
    }

    function requestSwordPresentation(){
      if(!isXGod||swordPresentationSeen)return;
      swordPresentationSeen=true;celebrationQueue.push('sword');
    }

    function addGunStation(scene:Phaser.Scene,plan:{mode:GunUpgradeId;x:number;y:number}){
      const sprite=pickups.create(plan.x,plan.y,workshopKey(plan.mode)) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      animateWorkshopPickup(sprite,plan.mode);
      sprite.setDisplaySize(58,58).setDepth(10).setData('kind','gun_'+plan.mode).setData('gunStation',true);
      (sprite.body as Phaser.Physics.Arcade.Body).setSize(sprite.width*.85,sprite.height*.85,true).setAllowGravity(false);
      const label=scene.add.text(plan.x,plan.y+35,GUN_UPGRADES[plan.mode].name.toUpperCase(),{fontFamily:'Gochi Hand, sans-serif',fontSize:'16px',color:'#'+GUN_UPGRADES[plan.mode].color.toString(16),stroke:'#19182e',strokeThickness:4}).setOrigin(.5).setDepth(10).setVisible(false);
      sprite.disableBody(true,true);gunStations.push({...plan,nextAt:0,sprite,label});
      scene.tweens.add({targets:sprite,y:plan.y-8,yoyo:true,repeat:-1,duration:850,ease:'sine.inOut'});
    }

    function addPowerStation(scene:Phaser.Scene,plan:{kind:EquippedPowerup;blasterStyle?:BlasterStyle;x:number;y:number}){
      const artId=plan.blasterStyle==='kai-arm'?'kai-arm':plan.kind;
      const sprite=pickups.create(plan.x,plan.y,workshopKey(artId)) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      animateWorkshopPickup(sprite,artId);
      sprite.setDisplaySize(58,58).setDepth(10).setData('kind',plan.kind).setData('powerStation',true);
      sprite.body.setSize(sprite.width*.85,sprite.height*.85,true);
      const arm = plan.blasterStyle==='kai-arm';
      const label=scene.add.text(plan.x,plan.y+35,arm?'KAI BLASTER ARM':POWERUPS[plan.kind].name.toUpperCase(),{fontFamily:'Gochi Hand, sans-serif',fontSize:'16px',color:arm?'#8feaff':'#'+POWERUPS[plan.kind].color.toString(16).padStart(6,'0'),stroke:'#19182e',strokeThickness:4})
        .setOrigin(.5).setDepth(10);
      powerStations.push({...plan,nextAt:0,sprite,label});
      scene.tweens.add({targets:sprite,y:plan.y-8,yoyo:true,repeat:-1,duration:850,ease:'sine.inOut'});
    }

    function fireFrostShot(scene:Phaser.Scene){
      const count=projectiles.getChildren().filter(p=>p.active&&p.getData('frostShot')).length;
      if(count>=3)return false;
      const body=player.body as Phaser.Physics.Arcade.Body;
      if(!isXGod&&!isKai&&!isElytron&&!isShadow){
        updatePlayerVisual(scene,isPlayerGrounded(body),0);
        if(!isCrouching&&isPlayerGrounded(body)&&Math.abs(body.velocity.x)<=18)player.setTexture('hero_frost_attack',0);
      }
      if(useDrawnXGod&&equipment.active==='frost'){
        updatePlayerVisual(scene,isPlayerGrounded(body),0);
        if(isCrouching||isPlayerGrounded(body)&&Math.abs(body.velocity.x)<=18)player.setTexture(isCrouching?'hero_frost_crouch':'hero_frost_attack','2');
        sizePlayerBody(player,selectedCharacterId,isCrouching);
      }
      const hand=useDrawnXGod&&equipment.active==='frost'?heroAttachment(scene,'hand'):isCrouching?crouchMuzzle():heroAttachment(scene,'hand');
      const shot=projectiles.create(hand?.x??player.x+facingDirection*38,hand?.y??body.center.y,'equipment_frost') as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      shot.setDisplaySize(32,28).setData('damage',1.5).setData('frostShot',true).setData('playerShotExpiresAt',scene.time.now+1300)
        .setDepth(22).setVelocityX(facingDirection*540).setAngularVelocity(facingDirection*210);
      (shot.body as Phaser.Physics.Arcade.Body).setSize(shot.width*.7,shot.height*.7,true).setAllowGravity(false);
      playSfx('frost');lastPowerAt=scene.time.now;powerUses++;shotsFired++;return true;
    }

    function triggerElementalPower(scene:Phaser.Scene){
      const now=scene.time.now,body=player.body as Phaser.Physics.Arcade.Body;
      lastPowerAt=lastAttackAt=now;powerUses++;
      if(equipment.active==='ember'){
        playSfx('ember');
        emberRemaining=EMBER_DASH.duration;emberClockAt=now;emberUntil=now+emberRemaining;emberDirection=facingDirection;emberTargets.clear();movementLockedUntil=emberUntil;
        body.setMaxVelocity(EMBER_DASH.speed,900).setVelocityX(emberDirection*EMBER_DASH.speed);
        return;
      }
      // A short pulse clears hostile shots; bosses still use their normal guard/opening checks.
      playSfx('storm');
      const ring=scene.add.image(player.x,body.center.y,'boss_tell_ring').setDisplaySize(45,45).setTint(POWERUPS.storm.color).setDepth(24);
      scene.tweens.add({targets:ring,displayWidth:300,displayHeight:300,alpha:0,duration:320,onComplete:()=>ring.destroy()});
      [...enemies.getChildren()].forEach(child=>{
        const enemy=child as Phaser.Physics.Arcade.Sprite,target=enemy.body as Phaser.Physics.Arcade.Body|null;
        if(enemy.active&&target&&Phaser.Geom.Intersects.CircleToRectangle(new Phaser.Geom.Circle(body.center.x,body.center.y,150),new Phaser.Geom.Rectangle(target.x,target.y,target.width,target.height))
          &&!platformSeparatesPlayerAndEnemy(enemy)&&damageEnemy(scene,enemy,2.5,true))powerHits++;
      });
      [...projectiles.getChildren()].forEach(child=>{
        const bolt=child as Phaser.Physics.Arcade.Sprite;
        if(bolt.active&&bolt.getData('enemyProjectile')&&Phaser.Math.Distance.Between(player.x,body.center.y,bolt.x,bolt.y)<=150){bolt.destroy();clearedBolts++;}
      });
    }

    function stopEmber(){
      if(movementLockedUntil===emberUntil)movementLockedUntil=-9999;
      emberRemaining=0;emberClockAt=-9999;emberUntil=-9999;emberTargets.clear();emberJets?.hide();
      if(player?.active)(player.body as Phaser.Physics.Arcade.Body).setMaxVelocity(520,900);
    }

    function updatePowerupEffects(scene:Phaser.Scene){
      const now=scene.time.now,body=player.body as Phaser.Physics.Arcade.Body;
      powerHud.setText(`${POWERUPS[equipment.active].name.toUpperCase()}  ${'●'.repeat(equipment.hits)}${'○'.repeat(equipment.active==='hands'?0:3-equipment.hits)}\n${POWERUPS[equipment.active].hint}`)
        .setColor('#'+POWERUPS[equipment.active].color.toString(16).padStart(6,'0'));
      if(hasKaiArm()&&!equipment.gunUpgrade)powerHud.setText(`KAI BLASTER ARM ${'●'.repeat(equipment.hits)}${'○'.repeat(3-equipment.hits)}\nHOLD FIRE, RELEASE: CHARGE`).setColor('#8feaff');
      if(isKai&&(equipment.active==='hands'||equipment.active==='blaster'))powerHud.setText(`ARM CANNON ${equipment.active==='hands'?'': '●'.repeat(equipment.hits)}\nHOLD FIRE, RELEASE: CHARGE · X: SPECIAL`).setColor('#8feaff');
      if(isShadow&&equipment.active==='hands')powerHud.setText('BLACK HOLES\nATTACK: THROW · X / SP: VOID BURST').setColor('#c69aff');
      if(isElytron&&equipment.active==='hands')powerHud.setText('ELECTRIC FISTS\nX / SP: PULSE STORM').setColor('#ffda39');
      if(isKlause)powerHud.setText('PRESENT LAUNCHER + ELF HELPERS\nSPACE: BASH · C: PRESENT · X: ELVES').setColor('#b8f6da');
      else if(isNativeHero)powerHud.setText('ROYAL STAFF + TURKEY TOSS\nSPACE: STAFF · C: TOSS · X: STORM').setColor('#ffdb9c');
      if (isZGod) powerHud.setText(`INVINCIBLE · ONE-HIT POWER · ${POWERUPS[equipment.active].name.toUpperCase()}`).setColor('#ffd0e5');
      if(equipment.active==='blaster'&&equipment.gunUpgrade)powerHud.setText(`${GUN_UPGRADES[equipment.gunUpgrade].name.toUpperCase()}  ${'●'.repeat(equipment.hits)}${'○'.repeat(3-equipment.hits)}\nHOLD FIRE, RELEASE: CHARGE`).setColor('#'+GUN_UPGRADES[equipment.gunUpgrade].color.toString(16));
      if(isXGod&&xgodDash){
        const cd=xgodDash.cooldownRemaining(now);
        const dashTag=cd<=0?'SHIFT/Q: INK DASH READY':`INK DASH ${(cd/1000).toFixed(1)}s`;
        powerHud.setText(`${powerHud.text.split('\n')[0]}\n${dashTag.replace('SHIFT/Q: ','')}`);
      }
      // Persistent HUD keeps resources and readiness. Context/pause help teaches controls.
      if(!isXGod)powerHud.setText(powerHud.text.split('\n')[0]);
      powerHud.setFontSize(16);
      powerAura.clear();
      if(inkShieldReady&&cosmeticsRef.current.shieldMod==='snowglobe-barrier'){
        const cx=player.x,cy=body.center.y,pulse=Math.sin(now/240)*3;
        powerAura.fillStyle(0x7dd3fc,.12).fillCircle(cx,cy,60+pulse);
        powerAura.lineStyle(3,0xbae6fd,.82).strokeCircle(cx,cy,60+pulse);
        powerAura.lineStyle(1.8,0xfef08a,.75).strokeEllipse(cx,body.bottom-4,76,16);
        for(let i=0;i<6;i++){
          const a=now/520+i*Math.PI/3,sx=cx+Math.cos(a)*46,sy=cy+Math.sin(a*1.3)*42;
          powerAura.fillStyle(i%2===0?0xffffff:0xfde047,.88).fillCircle(sx,sy,i%2===0?2.8:2.2);
        }
      }
      if(now>=emberUntil&&!xgodDash?.isActive(now))body.setMaxVelocity(520,900);
      if(selectedCharacterId==='teleportation_c'&&teleport.anchor){
        powerAura.lineStyle(3,0xb9a0ff,.8).strokeEllipse(teleport.anchor.x,teleport.anchor.y-5,46+Math.sin(now/90)*4,12);
      }
      if((isXGod||isKai||isElytron||isShadow)&&['frost','ember','storm'].includes(equipment.active)){
        const color=POWERUPS[equipment.active].color;
        if(equipment.active==='storm'){
          powerAura.lineStyle(3,color,.9).strokeEllipse(player.x,body.top-12,50,14);
          for(let i=0;i<3;i++){const a=now/350+i*Math.PI*2/3;powerAura.fillStyle(color,.8).fillCircle(player.x+Math.cos(a)*27,body.top-12+Math.sin(a)*7,3);}
        }else if(equipment.active==='frost'){
          if(!useDrawnXGod)powerAura.fillStyle(color,.8).fillCircle(player.x+facingDirection*25,body.center.y,9);
        }else{
          powerAura.fillStyle(color,.65).fillEllipse(player.x-9,body.bottom-5,20,10).fillEllipse(player.x+9,body.bottom-5,20,10);
        }
      }
      if(now<emberUntil&&equipment.active==='ember'){
        // Physics handles solid walls and gaps. This is a fast attack, not invulnerability.
        if(emberDirection>0?body.blocked.right:body.blocked.left){stopEmber();return;}
        body.setVelocityX(emberDirection*EMBER_DASH.speed);
        const dash=new Phaser.Geom.Rectangle(body.x-12,body.y,body.width+24,body.height);
        [...enemies.getChildren()].forEach(child=>{
          const enemy=child as Phaser.Physics.Arcade.Sprite,target=enemy.body as Phaser.Physics.Arcade.Body|null;
          if(enemy.active&&target&&!emberTargets.has(enemy)&&Phaser.Geom.Intersects.RectangleToRectangle(dash,new Phaser.Geom.Rectangle(target.x,target.y,target.width,target.height))){
            emberTargets.add(enemy);if(damageEnemy(scene,enemy,EMBER_DASH.damage,true))powerHits++;
          }
        });
      }
      for(const p of gunStations){
        const eligible=equipment.active==='blaster'&&equipment.gunUpgrade!==p.mode;
        if(!eligible){p.sprite.disableBody(true,true);p.label.setVisible(false);continue;}
        if(p.nextAt&&(now<p.nextAt||Math.abs(player.x-p.x)<140))continue;
        if(!p.sprite.body?.enable){p.nextAt=0;p.sprite.enableBody(false,p.x,p.y,true,true);p.label.setVisible(true);}
      }
      for(const p of powerStations){
        if(!p.nextAt||now<p.nextAt||Math.abs(player.x-p.x)<140)continue;
        p.nextAt=0;p.sprite.enableBody(false,p.x,p.y,true,true);p.label.setVisible(true);
      }
    }

    function addPickup(scene: Phaser.Scene, pickup: PickupPlan) {
      const gemId=`${pickup.x},${pickup.y}`;
      if(pickup.kind==='coin')stageGemIds.add(gemId);
      if(pickup.kind==='coin'&&collectedGems.has(gemId))return;
      if(isNativeHero&&!['coin','heart','rush_star'].includes(pickup.kind))return;
      if((pickup.kind==='power'&&!pickup.requiresBossDefeat)||['blaster','sword','frost','ember','storm'].includes(pickup.kind))return;
      const texture = pickup.kind === "power" ? "equipment_sword" : pickup.kind === "heart" ? "heart" : pickup.kind === "shield" ? "shield_pickup" : pickup.kind === "gravity" ? "gravity_pickup" : pickup.kind === "dinio" ? "dinio_pickup" : pickup.kind === "doghost" ? "doghost_pickup" : pickup.kind === "teleportation_c" ? "teleportation_c_pickup" : "gold_pickup";
      const sprite = pickups.create(pickup.x, pickup.y, texture) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      const scale = pickup.kind === "dinio" ? 0.31 : pickup.kind === "doghost" ? 0.2 : pickup.kind === "teleportation_c" ? 0.3 : 0.36;
      sprite.setData("kind", pickup.kind).setData("bounceReward", Boolean(pickup.bounceReward)).setDepth(9).setScale(scale);
      if(pickup.kind==='coin')sprite.setData('gemId',gemId);
      if (pickup.kind === "power") sprite.setDisplaySize(64, 64);
      if (pickup.bounceReward) sprite.setDisplaySize(54, 54);
      if (pickup.kind === "rush_star") sprite.setTexture("rooftop_rush_star").setDisplaySize(44, 44);
      const artId=pickup.kind==='power'?'sword':pickup.kind==='rush_star'?'rush-star':pickup.kind;
      if(scene.anims.exists(workshopKey(artId))){
        const size=pickup.kind==='heart'?54:pickup.kind==='rush_star'?44:pickup.kind==='power'?64:54;
        sprite.setTexture(workshopKey(artId),0).setDisplaySize(size,size);
        animateWorkshopPickup(sprite,artId);
      }
      sprite.body.setSize(sprite.width * 0.65, sprite.height * 0.75, true);
      sprite.setData("baseY", pickup.y);
    }

    function spawnDinioCompanion(scene: Phaser.Scene) {
      if (dinioCompanion?.active || !player?.active) return;
      const feet = (player.body as Phaser.Physics.Arcade.Body).bottom;
      const travelDirection = getCompanionTravelDirection();
      dinioCompanion = scene.add.sprite(player.x - travelDirection * 112, feet, "workshop_dinio", 0)
        .setOrigin(0.5, 0.9375).setScale(0.39).setDepth(19);
      dinioNextShotAt = scene.time.now + 500;
    }

    function updateDinioCompanion(scene: Phaser.Scene, delta: number) {
      if (!hasDinio) return;
      if (!dinioCompanion?.active) spawnDinioCompanion(scene);
      const dinio = dinioCompanion;
      if (!dinio?.active) return;
      const travelDirection = getCompanionTravelDirection();
      const targetX = player.x - travelDirection * 112;
      const targetY = (player.body as Phaser.Physics.Arcade.Body).bottom;
      const position=stepCompanionGround(dinioStride,dinio,{x:scene.time.now<dinioAttackUntil?dinio.x:targetX,y:targetY,airborne:!(player.body as Phaser.Physics.Arcade.Body).blocked.down},delta,companionFloorAt);
      dinioDistance+=Math.abs(position.x-dinio.x);
      dinio.setPosition(position.x,position.y);

      const now = scene.time.now;
      const target = enemies.getChildren()
        .map((child) => child as Phaser.Physics.Arcade.Sprite)
        .filter((enemy) => companionCanTarget(dinio,enemy,540))
        .sort((a, b) => Phaser.Math.Distance.Between(dinio.x, dinio.y, a.x, a.y) - Phaser.Math.Distance.Between(dinio.x, dinio.y, b.x, b.y))[0];
      if (target && now >= dinioNextShotAt) {
        dinioNextShotAt = now + 880;
        dinioAttackUntil = now + 360;
        dinioAttackFacing = target.x < dinio.x ? -1 : 1;
        scene.time.delayedCall(90, () => {
          if (!dinio.active || !companionCanTarget(dinio,target,580)) return;
          const targetBody = target.body as Phaser.Physics.Arcade.Body;
          const startX = dinio.x + dinioAttackFacing * 42;
          const startY = dinio.y - 74;
          const angle = Phaser.Math.Angle.Between(startX, startY, targetBody.center.x, targetBody.center.y);
          const shot = projectiles.create(startX, startY, "dinio_shot") as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
          dinioShots++;
          shot.setData("companion","dinio").setData("companionTargets",new Set()).setData("enemyProjectile", false).setData("damage", 2).setData("dinioShotExpiresAt", scene.time.now + 1700)
            .setDepth(18).setDisplaySize(48, 25).setFlipX(dinioAttackFacing < 0);
          shot.body.setAllowGravity(false).setSize(105, 48, true);
          shot.setVelocity(Math.cos(angle) * 500, Math.sin(angle) * 500);
        });
      }
      if (now < dinioAttackUntil) {
        const age=360-(dinioAttackUntil-now);
        dinio.setFrame(12+Math.min(3,Math.floor(age/90)));
        dinio.setOrigin(0.5, 0.9375);
        dinio.setFlipX(dinioAttackFacing < 0);
      } else {
        dinio.setFrame(!dinioStride.grounded?7:Math.abs(dinioStride.vx)>18?4+Math.floor(dinioDistance/14)%8:Math.floor(now/200)%4);
        dinio.setOrigin(0.5, 0.9375);
        dinio.setFlipX(travelDirection < 0);
      }
    }

    function spawnDoghostCompanion(scene: Phaser.Scene) {
      if (doghostCompanion?.active || !player?.active) return;
      const feet = (player.body as Phaser.Physics.Arcade.Body).bottom;
      const travelDirection = getCompanionTravelDirection();
      doghostCompanion = scene.add.sprite(player.x - travelDirection * 190, feet - 54, "workshop_doghost", 0)
        .setOrigin(0.5, 0.9375).setScale(.36).setAlpha(0.94).setDepth(18);
    }

    function updateDoghostCompanion(scene: Phaser.Scene, delta: number) {
      if (!hasDoghost) return;
      if (!doghostCompanion?.active) spawnDoghostCompanion(scene);
      const doghost = doghostCompanion;
      if (!doghost?.active) return;
      const feet = (player.body as Phaser.Physics.Arcade.Body).bottom;
      const travelDirection = getCompanionTravelDirection();
      const targetX = player.x - travelDirection * 190;
      const targetY = feet - 54 + Math.sin(scene.time.now * 0.006) * 7;
      const moving=Math.abs(targetX-doghost.x)>8;
      followCompanion(doghost, targetX, targetY, delta);
      const now=scene.time.now;
      if(!scene.textures.exists('doghost_pulse')){
        const art=scene.add.graphics();art.lineStyle(5,0xe3fff6,.95).beginPath().arc(32,32,23,-1.1,1.1).strokePath()
          .lineStyle(3,0x91e4d4,.8).beginPath().arc(22,32,26,-1.1,1.1).strokePath();art.generateTexture('doghost_pulse',64,64);art.destroy();
      }
      const target=enemies.getChildren().map(e=>e as Phaser.Physics.Arcade.Sprite)
        .filter(e=>companionCanTarget(doghost,e,580)).sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
      if(target&&now>=doghostNextShotAt){
        doghostNextShotAt=now+1450;doghostAttackUntil=now+440;doghostAttackFacing=target.x<doghost.x?-1:1;
        scene.time.delayedCall(160,()=>{
          if(!doghost.active||!companionCanTarget(doghost,target,620))return;
          const b=target.body as Phaser.Physics.Arcade.Body,x=doghost.x+doghostAttackFacing*35,y=doghost.y-42;
          const angle=Phaser.Math.Angle.Between(x,y,b.center.x,b.center.y);
          const pulse=projectiles.create(x,y,'doghost_pulse') as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
          pulse.setData('companion','doghost').setData('companionTargets',new Set()).setData('companionPierces',2)
            .setData('enemyProjectile',false).setData('damage',3).setData('companionShotExpiresAt',scene.time.now+1600)
            .setDisplaySize(58,58).setRotation(angle).setDepth(18).setVelocity(Math.cos(angle)*470,Math.sin(angle)*470);
          pulse.body.setAllowGravity(false).setSize(42,42,true);doghostShots++;playSfx('frost',{volume:.2,pitch:.65});
        });
      }
      if(now<doghostAttackUntil)doghost.setFrame(12+Math.min(3,Math.floor((440-(doghostAttackUntil-now))/110))).setFlipX(doghostAttackFacing<0);
      else doghost.setFrame(moving?4+Math.floor(now/85)%8:Math.floor(now/200)%4).setFlipX(travelDirection<0);
      doghost.setDepth(17);
    }

    function spawnTeleportationCCompanion(scene: Phaser.Scene) {
      if(selectedCharacterId==='teleportation_c')return;
      if (teleportationCCompanion?.active || !player?.active) return;
      const feet = (player.body as Phaser.Physics.Arcade.Body).bottom;
      const travelDirection = getCompanionTravelDirection();
      teleportationCCompanion = scene.add.sprite(player.x + travelDirection * 124, feet, TELEPORT_HELPER.key, 0)
        .setOrigin(.5,TELEPORT_HELPER.originY).setScale(TELEPORT_HELPER.scale).setAlpha(.95).setDepth(19);
    }

    function updateTeleportationCCompanion(scene: Phaser.Scene, delta: number) {
      if (!hasTeleportationC) return;
      if (!teleportationCCompanion?.active) spawnTeleportationCCompanion(scene);
      const ally = teleportationCCompanion;
      if (!ally?.active) return;
      allyClock+=delta;
      ally.setOrigin(.5,TELEPORT_HELPER.originY).setScale(TELEPORT_HELPER.scale);
      const feet = (player.body as Phaser.Physics.Arcade.Body).bottom;
      const travelDirection = getCompanionTravelDirection();
      const targetX = player.x + travelDirection * 124;
      const playerAirborne=!isPlayerGrounded(player.body as Phaser.Physics.Arcade.Body);
      const targetY = playerAirborne?feet:companionFloorAt(targetX,feet)??feet;
      const now=allyClock;
      if(now<allyReturnAt){
        ally.anims.stop();ally.setTexture(TELEPORT_HELPER.key,helperAssistFrame(allyAssistKind,TELEPORT_HELPER.assistMs-(allyReturnAt-now)));
        allyMode=allyAssistKind;
        return;
      }
      if(allyAssistKind!=='none'){
        portalBurst(scene,ally.x,ally.y);allyAssistKind='none';allyAssistNonce++;
        ally.setPosition(targetX,targetY);portalBurst(scene,targetX,targetY);allyArrivalUntil=now+150;
      }
      if(now>=allyAssistAt&&selectedCharacterId!=='teleportation_c'){
        const bolt=projectiles.getChildren().find(child=>child.active&&child.getData('enemyProjectile')&&Phaser.Math.Distance.Between(player.x,feet-54,(child as Phaser.Physics.Arcade.Sprite).x,(child as Phaser.Physics.Arcade.Sprite).y)<125) as Phaser.Physics.Arcade.Sprite|undefined;
        const foe=enemies.getChildren().map(child=>child as Phaser.Physics.Arcade.Sprite)
          .filter(e=>e.active&&Math.abs(e.x-player.x)<480&&!platformSeparatesPlayerAndEnemy(e)&&(e.getData('kind')==='boss'?isBossVulnerable(e,now):Number(e.getData('hp'))>0))
          .sort((a,b)=>Number(b.getData('kind')==='boss')-Number(a.getData('kind')==='boss')||Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
        if(bolt){
          portalBurst(scene,ally.x,ally.y);ally.setPosition(bolt.x,bolt.y+48);bolt.destroy();allyIntercepts++;allyAssistKind='intercept';
        }else if(foe){
          const b=foe.body as Phaser.Physics.Arcade.Body;
          portalBurst(scene,ally.x,ally.y);ally.setPosition(foe.x+(player.x<foe.x?-65:65),b.bottom).setFlipX(player.x>foe.x);
          const nonce=++allyAssistNonce;
          scene.time.delayedCall(110,()=>{if(nonce===allyAssistNonce&&ally.active&&foe.active&&!isRespawning&&!platformSeparatesPlayerAndEnemy(foe)&&damageEnemy(scene,foe,3,true))allyStrikes++;});
          allyAssistKind='strike';
        }
        if(allyAssistKind!=='none'){playSfx('teleport',{volume:.45,pitch:1.15});portalBurst(scene,ally.x,ally.y);allyAssistAt=now+1900;allyReturnAt=now+TELEPORT_HELPER.assistMs;ally.setTexture(TELEPORT_HELPER.key,helperAssistFrame(allyAssistKind,0));allyMode=allyAssistKind;return;}
      }
      const oldX=ally.x,oldY=ally.y;
      const warped=Phaser.Math.Distance.Between(ally.x,ally.y,targetX,targetY)>280;
      if(warped){portalBurst(scene,ally.x,ally.y);ally.setPosition(targetX,targetY);portalBurst(scene,targetX,targetY);allyArrivalUntil=now+150;}
      else followCompanion(ally,targetX,targetY,delta);
      const speed=warped?0:Math.abs(ally.x-oldX)*1000/Math.max(1,delta),vy=warped?0:(ally.y-oldY)*1000/Math.max(1,delta);
      if(!warped)allyStride+=Math.abs(ally.x-oldX);
      const airborne=playerAirborne||Math.abs(ally.y-targetY)>12;
      if(allyWasAir&&!airborne)allyLandUntil=now+110;
      allyWasAir=airborne;
      const pose=helperPose(now,allyStride,speed,vy,airborne,now<allyLandUntil,now<allyArrivalUntil);
      allyMode=pose.mode;ally.anims.stop();ally.setTexture(TELEPORT_HELPER.key,pose.frame);
      ally.setFlipX(travelDirection < 0).setDepth(19);
    }

    function companionFloorAt(x:number,near:number){
      let best:number|null=null;
      const check=(rx:number,ry:number,rw:number,rh:number)=>{
        if(rh>200&&rw<=100)return;
        if(x>=rx+4&&x<=rx+rw-4&&ry>=near-180&&ry+rh>=near-12&&(best===null||ry<best))best=ry;
      };
      for(const child of platforms.getChildren()){
        const b=child.body as Phaser.Physics.Arcade.StaticBody|undefined;
        if(b?.enable)check(b.x,b.y,b.width,b.height);
      }
      for(const l of lifts)check(l.body.x,l.body.y,l.body.width,l.body.height);
      for(const l of crumbleLedges)if(l.body.enable)check(l.plan.x,l.plan.y,l.plan.w,l.plan.h);
      return best;
    }
    function companionCanTarget(ally:Phaser.GameObjects.Sprite,enemy:Phaser.Physics.Arcade.Sprite,range:number){
      if(!enemy.active||Number(enemy.getData('hp'))<=0||!enemy.body?.enable)return false;
      if(enemy.getData('kind')==='boss'&&!isBossVulnerable(enemy,latestSceneTime))return false;
      const b=enemy.body as Phaser.Physics.Arcade.Body;
      const direction=enemy.x<ally.x?-1:1;
      const startX=ally.x+direction*(ally===dinioCompanion?42:35),startY=ally.y-(ally===dinioCompanion?74:42);
      if(Phaser.Math.Distance.Between(startX,startY,b.center.x,b.center.y)>range)return false;
      const line=new Phaser.Geom.Line(startX,startY,b.center.x,b.center.y);
      return !platforms.getChildren().some(child=>{
        const body=child.body as Phaser.Physics.Arcade.StaticBody;
        return body&&Phaser.Geom.Intersects.LineToRectangle(line,new Phaser.Geom.Rectangle(body.x,body.y,body.width,body.height));
      });
    }

    function getCompanionTravelDirection() {
      const horizontalSpeed = (player.body as Phaser.Physics.Arcade.Body).velocity.x;
      return Math.abs(horizontalSpeed) > 36 ? Math.sign(horizontalSpeed) : facingDirection;
    }

    function followCompanion(sprite: Phaser.GameObjects.Sprite, targetX: number, targetY: number, delta: number) {
      if (Phaser.Math.Distance.Between(sprite.x, sprite.y, targetX, targetY) > 560) {
        sprite.setPosition(targetX, targetY);
        return;
      }
      const smoothing = 1 - Math.exp(-delta / 165);
      sprite.setPosition(
        Phaser.Math.Linear(sprite.x, targetX, smoothing),
        Phaser.Math.Linear(sprite.y, targetY, smoothing)
      );
    }

    function showTurnSkidDust(scene: Phaser.Scene, momentumDirection: number) {
      const feet = (player.body as Phaser.Physics.Arcade.Body).bottom;
      for (let index = 0; index < 3; index += 1) {
        const puff = scene.add.ellipse(player.x - momentumDirection * (18 + index * 9), feet - 7 - index * 3, 12, 7, 0xd6d3d1, 0.48)
          .setDepth(16);
        scene.tweens.add({
          targets: puff,
          x: puff.x - momentumDirection * 16,
          y: puff.y - 8,
          alpha: 0,
          scale: 1.45,
          duration: 190 + index * 35,
          onComplete: () => puff.destroy()
        });
      }
    }

    function addEnemy(scene: Phaser.Scene, plan: EnemyPlan, citySurface?: PlatformRect) {
      const boss = plan.bossId ? BOSS_DEFINITIONS[plan.bossId] : null;
      const unique = isUniqueEnemy(plan.kind)?UNIQUE_ENEMIES[plan.kind]:null;
      const restored = isRestoredEnemy(plan.kind) ? RESTORED_ENEMIES[plan.kind] : null;
      const texture = boss?.textureKey ?? foeTexture(plan.kind as GroundFoe);
      const enemy = enemies.create(plan.x, plan.y, texture, 0) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      const diffHpScale = difficultyCombatTuning(difficulty).hpScale;
      const maxHp = boss?.maxHp ?? Math.round(regularEnemyHealth(unique?.hp ?? restored?.hp ?? (plan.kind === "giant" ? 7 : plan.kind === "dasher" ? 5 : 4)) * diffHpScale * 100) / 100;
      enemy.setData("kind", plan.kind)
        .setData("bounceLane", Boolean(plan.bounceLane))
        .setData("bossId", plan.bossId ?? null)
        .setData("left", plan.left)
        .setData("right", plan.right)
        .setData("spawnX", plan.x)
        .setData("spawnY", plan.y)
        .setData("direction", -1)
        .setData("hp", maxHp)
        .setData("maxHp", maxHp)
        .setData("hurtUntil", -9999)
        .setData("attackState", "patrol")
        .setData("attackTellUntil", -9999)
        .setData("attackUntil", -9999)
        .setData("attackFired", false)
        .setData("nextAttackAt", 900 + plan.x / 3);
      if (!boss) enemy.setData("reactionKey", reactionKey(plan.kind as GroundFoe, currentLevel));
      if (boss) enemy.setData("phase", 1);
      enemy.setDepth(12).setScale(boss?.scale ?? (unique ? .35 : undefined) ?? restored?.scale ?? (plan.kind === "giant" ? 0.32 : plan.kind === "walker" ? 0.22 : 0.54));
      if(!boss)enemy.setScale(enemy.scaleX*2);
      enemy.setData("baseScale", enemy.scaleX);
      if (plan.kind === "giant") equipShieldGuard(enemy, 5);
      if (boss) {
        const profile = BOSS_BODY_PROFILES[plan.bossId as BossId];
        enemy.setOrigin(0.5, 600 / 640);
        enemy.body.setSize(enemy.width * profile.width, enemy.height * profile.height, false)
          .setOffset(enemy.width * profile.x, enemy.height * profile.y);
      } else {
        const profile = ENEMY_BODY_PROFILES[plan.kind as Exclude<EnemyKind, "boss">];
        enemy.setOrigin(0.5, profile.footAnchor);
        enemy.body.setSize(enemy.width * profile.width, enemy.height * profile.height, false)
          .setOffset(enemy.width * profile.x, enemy.height * profile.y);
      }
      if (boss) enemy.body.setAllowGravity(false);
      if (boss) {
        const floor = currentLevel <= 2 ? 480 : 520;
        placeBossAt(enemy, plan.x, floor);
        enemy.setData("floorY", floor).setData("left", level.endX - (plan.bossId==='void_regent'?1080:850)).setData("right", level.endX - (plan.bossId==='void_regent'?200:350))
          .setData("engaged", false).setData("attackIndex", 0).setData("move", "axe_dash")
          .setData("facing", -1).setData("damageReadyAt", 0).setData("guardedHits", 0).setData("openingHits", 0)
          .setData("attacksCompleted", 0).setData("phasePending", false).setData("teleportsCompleted",0).setData("teleportsThisMove",0)
          .setData("move", plan.bossId === 'turkey' ? 'talon_charge' : plan.bossId === "dark_dragon" ? "fire_volley" : plan.bossId === "ink_behemoth" ? "furnace_quake"
            : plan.bossId === "void_regent" ? "blink_burst" : plan.bossId === "kilina" ? "witch_hex" : "axe_dash");
      }
      if (boss && plan.bossId && scene.textures.exists(`boss_attack_${plan.bossId}`)) {
        const visual = BOSS_ATTACK_VISUALS[plan.bossId];
        bossAttackVisual = scene.add.sprite(plan.x, plan.y, `boss_attack_${plan.bossId}`, 0)
          .setOrigin(visual.originX, visual.originY).setScale(boss.scale).setDepth(13).setVisible(false);
      }
      if (!boss) {
        const margin = enemy.width * ENEMY_BODY_PROFILES[plan.kind as Exclude<EnemyKind,'boss'>].width * enemy.scaleX / 2 + 8;
        const support = citySurface ?? level.platforms.filter((rect) => plan.x >= rect.x && plan.x <= rect.x + rect.w
          && rect.y >= plan.y && rect.w >= margin * 2)
          .sort((a, b) => a.y - b.y)[0];
        if (support) {
          const left = Phaser.Math.Clamp(plan.left, support.x + margin, support.x + support.w - margin);
          const right = Phaser.Math.Clamp(plan.right, left, support.x + support.w - margin);
          enemy.setData("left", left).setData("right", Math.max(left, right))
            .setData("supportY", support.y).setData("spawnY", support.y);
          enemy.body.reset(Phaser.Math.Clamp(plan.x, left, Math.max(left, right)), support.y);
          enemy.setData("spawnX", enemy.x);
        }
        enemy.body.setAllowGravity(true);
      }
      if(restored){
        enemy.setData('move',restored.move).setData('attacksCompleted',0).setData('shotsInBurst',0);
        if(plan.kind==='ghost'){
          const floor=Number(enemy.getData('supportY')??getPlatformStandY(plan.x)??480);
          const homeY=floor-135;
          placeBossAt(enemy,enemy.x,homeY);
          enemy.body.setAllowGravity(false);
          enemy.setData('homeY',homeY).setData('floorY',floor).setData('spawnY',homeY);
        }
      }
      enemy.once('destroy',()=>clearEnemyIntent(enemy));
      enemy.setData('move',boss?enemy.getData('move'):unique?.move??localEnemyMove(plan.kind as GroundFoe,currentLevel));
      enemy.anims.play(boss ? getBossAnimationKey(boss) : foeWalk(plan.kind as GroundFoe),true);
      return enemy;
    }

    function holdingEnemy(enemy: Phaser.Physics.Arcade.Sprite, now: number) {
      if (clinch?.enemy !== enemy) return false;
      const body = player.body as Phaser.Physics.Arcade.Body;
      const target = enemy.body as Phaser.Physics.Arcade.Body;
      const gap = (target.center.x - body.center.x) * clinch.direction;
      if (!enemy.active || now >= clinch.until || isRespawning || isLevelClearing || isCrouching ||
          facingDirection !== clinch.direction || gap <= 0 || gap > TAP_MELEE_REACH + target.halfWidth + 10 ||
          !isPlayerGrounded(body) || signature?.casting || mobility?.busy || doodleSlug?.isPiloted ||
          wallBetween(body.center.x, target.center.x, body.center.y)) {
        clinch = undefined;
        return false;
      }
      return true;
    }

    function updateEnemies(scene: Phaser.Scene) {
      const now = scene.time.now;
      [...enemies.getChildren()].forEach((child) => {
        const enemy = child as Phaser.Physics.Arcade.Sprite;
        if (!enemy.active || !enemy.body) return;
        if (enemy.getData('kind')==='lockwing') return;
        if (holdingEnemy(enemy, now)) {
          const gap = (enemy.body.center.x - player.body!.center.x) * facingDirection;
          enemy.setVelocityX(facingDirection * Phaser.Math.Clamp((70 - gap) * 12, -165, 165));
          return;
        }
        if(now<Number(enemy.getData('specialStunUntil')??0)){
          const pull=now<Number(enemy.getData('slamPullUntil')??0);
          enemy.setVelocityX(pull?Phaser.Math.Clamp((Number(enemy.getData('slamPullX'))-enemy.x)*4,-180,180):0);return;
        }
        const kind = enemy.getData("kind") as EnemyKind;
        const underground = enemy.getData('cityPatrol') && Number(enemy.getData('spawnY')) >= 890;
        if (enemy.y > (underground ? cityBottom : WORLD_HEIGHT + 96)) {
          enemy.setPosition(enemy.getData("spawnX") as number, enemy.getData("spawnY") as number);
          enemy.setVelocity(0, 0);
          enemy.setData("direction", -1).setData("attackState", "patrol").clearTint();
          return;
        }
        if (enemy.getData('cityPatrol') && Math.abs(enemy.y-player.y)>220) {
          enemy.setVelocityX(0);
          return;
        }
        if (kind !== 'boss') {
          // Keep patrols/committed charges on their assigned supporting platform.
          enemy.x = Phaser.Math.Clamp(enemy.x, enemy.getData("left") as number, enemy.getData("right") as number);
        }
        if (now < (enemy.getData("hurtUntil") as number)) return;
        const left = enemy.getData("left") as number;
        const right = enemy.getData("right") as number;
        let direction = enemy.getData("direction") as number;
        const distanceToPlayer = Math.abs(player.x - enemy.x);

        if (kind === "boss") {
          updateBoss(scene, enemy, now);
          return;
        }
        if(now<Number(enemy.getData('frozenUntil')??0)){
          enemy.setVelocityX(0).setTint(0x8ce5fa);enemy.anims.timeScale=.15;return;
        }
        if(enemy.getData('frozenUntil')){enemy.setData('frozenUntil',0).clearTint();enemy.anims.timeScale=1;}
        if(enemy.getData('attackState')!=='tell'){
          const color=kind==='ghost'&&currentLevel===4?0xc9b2ff:kind==='spider'&&currentLevel===1?0xffeac2:0xffffff;
          enemy.setTint(color);
        }
        if(isUniqueEnemy(kind)){
          updateUniqueEnemy(scene,enemy,kind,now,{difficulty,player,projectiles,clearIntent:clearEnemyIntent,floorAt:getPlatformStandY});
        } else if(isRestoredEnemy(kind)){
          updateRestoredEnemy(scene,enemy,kind,now);
        } else if (enemy.getData("bounceLane")) {
          enemy.x=Phaser.Math.Clamp(enemy.x,left,right);
          if(enemy.x<=left+1)direction=1;if(enemy.x>=right-1)direction=-1;
          enemy.setData('direction',direction).setVelocityX(direction*28);
          enemy.anims.play(foeWalk(kind as GroundFoe),true);enemy.anims.timeScale=.65;
          faceNormalEnemy(enemy,kind,direction);return;
        } else {
          updateLocalEnemy(scene,enemy,kind as GroundFoe,now,{level:currentLevel,difficulty,player,projectiles,place:placeBossAt,
            damage:amount=>damagePlayer(scene,amount,false),clearLine:enemy=>!platformSeparatesPlayerAndEnemy(enemy),
            clearIntent:clearEnemyIntent,showIntent:(enemy,kind)=>showEnemyIntent(scene,enemy,kind),
            firePulse:(enemy,damage,color,speed,target)=>fireEnemyPulse(scene,enemy,damage,color,speed,target)});
        }
        if (!enemy.active || !enemy.body) return;
        const state = enemy.getData('attackState');
        if (state === 'tell' || state === 'attack') enemy.setFlipX(Number(enemy.getData('attackDirection')) > 0);
        if (state === 'recover' && Math.abs(player.x - enemy.x) > 12) enemy.setFlipX(player.x > enemy.x);
      });
    }

    function faceNormalEnemy(enemy: Phaser.Physics.Arcade.Sprite, kind: EnemyKind, direction: number) {
      enemy.setFlipX(direction > 0);
    }

    function clearEnemyIntent(enemy: Phaser.Physics.Arcade.Sprite) {
      (enemy.getData('tellVisual') as Phaser.GameObjects.Graphics | undefined)?.destroy();
      enemy.setData('tellVisual',null);
    }

    function showEnemyIntent(scene:Phaser.Scene,enemy:Phaser.Physics.Arcade.Sprite,kind:GroundFoe) {
      clearEnemyIntent(enemy);
      const body=enemy.body as Phaser.Physics.Arcade.Body;
      const targetX=Number(enemy.getData('targetX')),targetY=Number(enemy.getData('targetY'));
      const visual=scene.add.graphics().setDepth(17);
      visual.lineStyle(3,kind==='ghost'?0xf5a3d5:0xffd166,0.9);
      if(kind==='alien'){
        visual.lineBetween(body.center.x,body.center.y,targetX,targetY);
        visual.strokeCircle(targetX,targetY,18);
      }
      else if(kind==='giant') visual.strokeEllipse(enemy.x,body.bottom-6,320,34);
      else if(kind==='ghost') visual.strokeEllipse(targetX,targetY-body.height/2,90,65);
      else if(kind==='cosmic'){
        visual.lineBetween(body.center.x,body.center.y,targetX,targetY);
        visual.strokeCircle(targetX,targetY,12);
      }else{
        const direction=Number(enemy.getData('attackDirection'));
        const reach=kind==='spider'?140:110;
        visual.lineBetween(enemy.x,body.bottom-7,enemy.x+direction*reach,body.bottom-7);
        visual.strokeTriangle(enemy.x+direction*reach,body.bottom-7,enemy.x+direction*(reach-15),body.bottom-17,enemy.x+direction*(reach-15),body.bottom+3);
      }
      enemy.setData('tellVisual',visual);
    }

    function updateRestoredEnemy(scene:Phaser.Scene,enemy:Phaser.Physics.Arcade.Sprite,kind:RestoredEnemyKind,now:number) {
      if(!enemy.active||!enemy.body)return;
      const def=RESTORED_ENEMIES[kind];
      const body=enemy.body as Phaser.Physics.Arcade.Body;
      if(kind==='ghost')body.setVelocityY(0);
      const left=Number(enemy.getData('left')),right=Number(enemy.getData('right'));
      enemy.x=Phaser.Math.Clamp(enemy.x,left,right);
      const state=enemy.getData('attackState') as string;
      const started=Number(enemy.getData('stateStartedAt')??now);
      const elapsed=now-started;
      const lockedDirection=Number(enemy.getData('attackDirection')??-1);
      if(state==='tell'){
        enemy.setVelocityX(0).anims.stop();enemy.setTexture(foeTexture(kind),elapsed<def.tellMs/2?'8':'9');
        // Face the committed attack; moving behind the enemy does not redirect it.
        enemy.setFlipX(lockedDirection>0);
        if(elapsed<def.tellMs)return;
        clearEnemyIntent(enemy);
        enemy.clearTint().setData('attackState','attack').setData('stateStartedAt',now).setData('shotsInBurst',0);
        if(kind==='spider')enemy.setVelocity(lockedDirection*310,-300);
        if(kind==='ghost')enemy.setData('launchX',enemy.x).setData('launchY',enemy.y);
        return;
      }
      if(state==='attack'){
        enemy.anims.stop();
        enemy.setTexture(foeTexture(kind),elapsed<def.attackMs*.65?'10':'11');
        enemy.setFlipX(lockedDirection>0);
        if(kind==='spider') enemy.setVelocityX(lockedDirection*310);
        if(kind==='spider'&&currentLevel===4&&elapsed>=140&&!enemy.getData('attackFired')){
          enemy.setData('attackFired',true);
          for(const dy of [-48,0,48])fireEnemyPulse(scene,enemy,8,0xbce69a,190,{x:Number(enemy.getData('targetX')),y:Number(enemy.getData('targetY'))+dy});
        }
        if(kind==='ghost'&&currentLevel===4&&elapsed>=def.attackMs*.7&&!enemy.getData('attackFired')){
          enemy.setData('attackFired',true);
          for(const dy of [-40,40])fireEnemyPulse(scene,enemy,9,0xd8a7ff,190,{x:Number(enemy.getData('targetX')),y:Number(enemy.getData('targetY'))+dy});
        }
        if(kind==='ghost'){
          const t=Phaser.Math.Clamp(elapsed/def.attackMs,0,1),ease=t*t*(3-2*t);
          placeBossAt(enemy,Phaser.Math.Linear(Number(enemy.getData('launchX')),Number(enemy.getData('targetX')),ease),
            Phaser.Math.Linear(Number(enemy.getData('launchY')),Number(enemy.getData('targetY')),ease));
        }
        if(kind==='terror'){
          enemy.setVelocityX(lockedDirection*100);
          if(elapsed>=120&&!enemy.getData('attackFired')){
            enemy.setData('attackFired',true);
            const strike=new Phaser.Geom.Rectangle(body.center.x+(lockedDirection>0?10:-120),body.center.y-48,110,96);
            const claw=scene.add.image(strike.centerX,strike.centerY,'enemy_hit_impact').setDisplaySize(100,85).setFlipX(lockedDirection<0).setDepth(19);
            scene.tweens.add({targets:claw,alpha:0,duration:180,onComplete:()=>claw.destroy()});
            const target=player.body as Phaser.Physics.Arcade.Body;
            if(!platformSeparatesPlayerAndEnemy(enemy)&&Phaser.Geom.Intersects.RectangleToRectangle(strike,new Phaser.Geom.Rectangle(target.left,target.top,target.width,target.height))){
              damagePlayer(scene,16,false);
              if(!enemy.active||!enemy.body)return;
            }
          }
        }
        if(kind==='cosmic'){
          enemy.setVelocityX(0);
          const fired=Number(enemy.getData('shotsInBurst'));
          if(fired<2&&elapsed>=fired*220){
            fireEnemyPulse(scene,enemy,10,0xd6adff,270,{x:Number(enemy.getData('targetX')),y:Number(enemy.getData('targetY'))});
            enemy.setData('shotsInBurst',fired+1);
          }
        }
        if(elapsed>=def.attackMs){
          enemy.setVelocityX(0).setData('attackState','recover').setData('stateStartedAt',now)
            .setData('recoverFromX',enemy.x).setData('recoverFromY',enemy.y)
            .setData('attacksCompleted',Number(enemy.getData('attacksCompleted'))+1);
        }
        return;
      }
      if(state==='recover'){
        enemy.setVelocityX(0);
        if(kind==='ghost'){
          const t=Phaser.Math.Clamp(elapsed/def.recoverMs,0,1),ease=t*t*(3-2*t);
          placeBossAt(enemy,Phaser.Math.Linear(Number(enemy.getData('recoverFromX')),Number(enemy.getData('launchX')),ease),
            Phaser.Math.Linear(Number(enemy.getData('recoverFromY')),Number(enemy.getData('homeY')),ease));
        }
        enemy.anims.stop();
        enemy.setTexture(foeTexture(kind),'7');
        if(elapsed>=def.recoverMs){
          enemy.setData('attackState','patrol').setData('stateStartedAt',now).setData('nextAttackAt',now+def.cooldownMs);
        }
        return;
      }
      clearEnemyIntent(enemy);
      let direction=Number(enemy.getData('direction'));
      if(enemy.x<=left+1)direction=1;
      if(enemy.x>=right-1)direction=-1;
      enemy.setData('direction',direction).setFlipX(direction>0);
      enemy.anims.play(foeWalk(kind),true);
      enemy.anims.timeScale=1;
      if(kind==='ghost'){
        placeBossAt(enemy,enemy.x,Number(enemy.getData('homeY'))+Math.sin(now/850+Number(enemy.getData('spawnX')))*55);
        enemy.setAngle(Math.sin(now/600)*4);
      }else enemy.setAngle(0);
      enemy.setVelocityX(direction*def.speed);
      const target=player.body as Phaser.Physics.Arcade.Body;
      const inLane=kind==='ghost'?Math.abs(target.center.y-body.center.y)<260:Math.abs(target.bottom-body.bottom)<155;
      if(now>=Number(enemy.getData('nextAttackAt'))&&Math.abs(player.x-enemy.x)<def.notice&&inLane){
        const attackDirection=player.x<enemy.x?-1:1;
        enemy.setData('attackState','tell').setData('stateStartedAt',now).setData('attackDirection',attackDirection)
          .setData('attackFired',false).setData('targetX',kind==='ghost'?Phaser.Math.Clamp(player.x,left,right):target.center.x)
          .setData('targetY',kind==='ghost'?Math.min(Number(enemy.getData('floorY'))-6,target.center.y+body.height/2):target.center.y)
          .setTint(0xffd166).setVelocityX(0).setAngle(0);
        enemy.anims.stop();enemy.setTexture(foeTexture(kind),'8');
        showEnemyIntent(scene,enemy,kind);
      }
    }

    function setBossAttackPose(boss: Phaser.Physics.Arcade.Sprite, bossId: BossId, direction: number, frame: number | null, dragonWalkPose = false) {
      if (!bossAttackVisual?.active) return;
      boss.setVisible(frame === null);
      bossAttackVisual.setVisible(frame !== null);
      if (frame === null) return;
      const visual = BOSS_ATTACK_VISUALS[bossId];
      const age=boss.scene.time.now-Number(boss.getData('stateStartedAt'));
      const state=String(boss.getData('attackState'));
      // Keep the approved gun socket aligned with the actual cannon rounds.
      const cannonKeyPose=bossId==='killinas_daughter'&&boss.getData('move')==='cannon_burst'&&
        (state==='attack'||state==='tell'&&age>=180||state==='recover'&&age<140);
      const flow=sceneHasBossFlow(boss,bossId)&&!cannonKeyPose;
      const flipX = flow||visual.facesRight && !dragonWalkPose ? direction < 0 : direction > 0;
      const stunned=boss.getData('attackState')==='recover'&&Boolean(boss.getData('counterStunned'));
      const stunElapsed=boss.scene.time.now-Number(boss.getData('stateStartedAt'));
      bossAttackVisual.setTexture(dragonWalkPose ? 'boss_dark_dragon' : bossId==='void_regent'&&stunned?'boss_stun_void_regent':`boss_attack_${bossId}`);
      if(flow){
        const now=boss.scene.time.now,move=String(boss.getData('move')),phaseTwo=Number(boss.getData('phase'))>=2;
        const travel=move==='leap_slam'?(phaseTwo?800:960):move==='axe_dash'?(phaseTwo?500:620):(BOSS_MOVES[move]?.attack??1000)-(phaseTwo?100:0);
        frame=bossFlowFrame(bossId,String(boss.getData('attackState')),move,now-Number(boss.getData('stateStartedAt')),Number(boss.getData('tellDuration'))||800,now-Number(boss.getData('lastBurstAt')),phaseTwo,travel);
        if(stunned&&age>180)frame=bossId==='killinas_daughter'?9:11;
        bossAttackVisual.setTexture('boss_flow_'+bossId);
      }
      if(bossId==='void_regent'&&stunned)frame=stunElapsed<160?0:1+Math.floor((stunElapsed-160)/240)%3;
      bossAttackVisual.setPosition(boss.x, boss.y).setAngle(0).setAlpha(1).setScale(boss.getData("baseScale") as number)
        .setOrigin(flipX ? 1 - visual.originX : visual.originX, visual.originY)
        .setFlipX(flipX).setFrame(frame);
    }
    function sceneHasBossFlow(boss:Phaser.Physics.Arcade.Sprite,id:BossId){return (FLOW_BOSSES as readonly string[]).includes(id)&&boss.scene.textures.exists('boss_flow_'+id);}

    function applyBossImpactStrobe(boss: Phaser.Physics.Arcade.Sprite, now: number) {
      const strobeUntil = Number(boss.getData("strobeUntil") ?? -9999);
      const baseScale = Number(boss.getData("baseScale") ?? 1);
      const targets = [boss, ...(bossAttackVisual?.active ? [bossAttackVisual] : [])];
      if (now < strobeUntil) {
        const startedAt = Number(boss.getData("strobeStartedAt") ?? now);
        const step = Math.floor((now - startedAt) / 46) % 3;
        const recoilUntil = Number(boss.getData("recoilUntil") ?? -9999);
        const recoilDecay = now < recoilUntil ? Math.max(0, (recoilUntil - now) / 280) : 0;
        const jitterX = recoilDecay > 0 ? Math.sin((now - startedAt) * 0.095) * 7.5 * recoilDecay : 0;
        for (const spr of targets) {
          if (step === 0) spr.setTintFill(0xffffff).setAlpha(1);
          else if (step === 1) spr.setTint(0xfff07a).setAlpha(0.74);
          else spr.clearTint().setAlpha(1);
        }
        // Apply visual squash & recoil jitter strictly from baseScale on the visual overlay (never compound physics body!)
        if (bossAttackVisual?.active && bossAttackVisual.visible) {
          if (recoilDecay > 0) {
            bossAttackVisual.setScale(baseScale * (1 + 0.14 * recoilDecay), baseScale * (1 - 0.18 * recoilDecay));
            bossAttackVisual.setX(boss.x + jitterX);
          } else {
            bossAttackVisual.setScale(baseScale);
          }
        }
      } else if (strobeUntil > 0) {
        boss.setData("strobeUntil", -9999);
        boss.setData("recoilUntil", -9999);
        for (const spr of targets) {
          spr.clearTint().setAlpha(1);
        }
        if (bossAttackVisual?.active) bossAttackVisual.setScale(baseScale);
      }
    }

    function updateBoss(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, now: number) {
      preserveBossClock(scene,boss,now);
      const state = boss.getData('attackState');
      if (state !== 'tell' && state !== 'attack' && !(state === 'recover' && boss.getData('counterStunned')) && Math.abs(player.x - boss.x) > 12) {
        boss.setData('facing', player.x < boss.x ? -1 : 1);
      }
      const bossId = boss.getData("bossId") as BossId;
      if (bossId === "killinas_daughter") {
        updateKilina(scene, boss, now);
        applyBossImpactStrobe(boss, now);
        return;
      }
      updateStageBoss(scene, boss, now);
      applyBossImpactStrobe(boss, now);
    }

    function showStageBossPose(boss: Phaser.Physics.Arcade.Sprite, frame: number, angle = 0, stretch = 1, dragonWalkPose = false) {
      const id = boss.getData("bossId") as BossId;
      if(id==='kilina')frame=kilinaBattlePose(String(boss.getData('move')),String(boss.getData('attackState')),boss.scene.time.now-Number(boss.getData('stateStartedAt')),boss.scene.time.now-Number(boss.getData('lastBurstAt')),Boolean(boss.getData('counterStunned')));
      if(id==='void_regent')frame=regentBattlePose(String(boss.getData('move')),String(boss.getData('attackState')),boss.scene.time.now-Number(boss.getData('stateStartedAt')),boss.scene.time.now-Number(boss.getData('lastBurstAt')));
      const facing = Number(boss.getData("facing"));
      setBossAttackPose(boss, id, facing, frame, dragonWalkPose);
      boss.setFlipX(id === "ink_behemoth" || id === "kilina" ? facing < 0 : facing > 0);
      bossAttackVisual?.setAngle(angle).setScale(Number(boss.getData("baseScale")) / stretch,
        Number(boss.getData("baseScale")) * stretch);
    }

    function beginStageBossMove(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, move: string) {
      const spec = BOSS_MOVES[move];
      const left = Number(boss.getData("left"));
      const right = Number(boss.getData("right"));
      const phaseTwo = boss.getData("phase") === 2;
      const direction = player.x < boss.x ? -1 : 1;
      const teleportX = boss.getData('bossId')==='void_regent'?regentTeleportTarget(boss.x,left,right,viewport.width):boss.x < (left + right) / 2 ? right - 25 : left + 25;
      const targetX = move === "blink_burst" ? teleportX : move === 'void_crash' || move === "cinder_bound" || move === "witch_step" ? player.x
        : boss.x + direction * Phaser.Math.Clamp(Math.abs(player.x - boss.x) + 70, 280, 420);
      const travels = ['void_crash',"witch_dash", "talon_charge", "dragon_lunge", "cinder_bound", "shadow_dash", "witch_step"].includes(move);
      let destination = Phaser.Math.Clamp(targetX, left + 15, right - 15);
      // Reposition across the yard when cornered instead of performing a motionless charge.
      if (travels && Math.abs(destination - boss.x) < 180) destination = boss.x < (left + right) / 2 ? right - 15 : left + 15;
      playSfx('bossWarning');
      boss.setVelocity(0, 0).setData("attackState", "tell").setData("move", move)
        .setData("facing", move === "blink_burst" ? player.x < teleportX ? -1 : 1 : travels ? Math.sign(destination - boss.x) : direction)
        .setData("stateStartedAt", scene.time.now).setData("tellDuration", spec.tell - (phaseTwo ? 120 : 0))
        .setData("startX", boss.x).setData("targetX", destination)
        .setData("aimX", player.x).setData("aimY", player.y - (move==='frost_hex'?105:85)).setData("shotsInBurst", 0)
        .setData("lastAfterimageAt", -9999).setData("landingFired", false).setData("teleportsThisMove",0)
        .setData("returnX",regentTeleportTarget(teleportX,left,right,viewport.width))
        .setData("markedXs", (phaseTwo ? [-260, -130, 0, 130, 260] : [-170, 0, 170])
          .map(offset => Phaser.Math.Clamp(player.x + offset, left - 160, right + 160)));
      if(boss.getData('bossId')==='void_regent'){
        const phase=Number(boss.getData('phase'));
        boss.setData('tellDuration',regentTellDuration(phase,spec.tell));
        if(phase===3)boss.setData('markedXs',[-300,-200,-100,0,100,200,300].map(offset=>Phaser.Math.Clamp(player.x+offset,left-160,right+160)));
      }
    }

    function teleportRegent(scene:Phaser.Scene,boss:Phaser.Physics.Arcade.Sprite,x:number,floor:number){
      const from=boss.x,pose=bossAttackVisual;
      if(pose)regentRifts?.burst(pose,from,x,floor);
      placeBossAt(boss,x,floor);
      const aim=Number(boss.getData('aimX'));
      boss.setData('facing',aim<x?-1:1).setData('landingFired',true)
        .setData('teleportsThisMove',Number(boss.getData('teleportsThisMove'))+1)
        .setData('teleportsCompleted',Number(boss.getData('teleportsCompleted')??0)+1)
        .setData('lastTeleportElapsed',scene.time.now-Number(boss.getData('stateStartedAt')))
        .setData('arrivalSafeUntil',scene.time.now+240);
      playSfx('teleport',{pitch:1.08,volume:.65});
    }

    function recoverStageBoss(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite) {
      if(boss.getData('bossId')==='kilina'&&playerFreeze?.active)playerFreeze.thaw();
      const base=BOSS_MOVES[boss.getData('move') as string].recovery;
      const duration = boss.getData('bossId')==='void_regent'?regentCounterWindow(Number(boss.getData('phase')),base):bossCounterWindow(Number(boss.getData('phase')),base);
      placeBossAt(boss, boss.x, Number(boss.getData("floorY")));
      boss.setData("attackState", "recover").setData("stateStartedAt", scene.time.now)
        .setData('counterStunned',false).setData("recoveryDuration", duration).setData("recoverUntil", scene.time.now + duration)
        .setData("attacksCompleted", Number(boss.getData("attacksCompleted")) + 1);
      if(boss.getData('bossId')==='void_regent')for(const shot of [...projectiles.getChildren()]){
        if(shot.getData('sourceBoss')===boss)shot.destroy();
      }
      bossAttackWarning?.clear();
      bossTellMarker?.setVisible(false);
    }

    function stageBossProjectile(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, x: number, y: number,
      vx: number, vy: number, kind: string, size = 32, damage = 10) {
      const config = BOSS_DEFINITIONS[boss.getData("bossId") as BossId];
      if(kind==='turkey_gust')makeTurkeyGustTexture(scene);
      if(kind==='regent_nova'||kind==='regent_crash_wave')makeRegentCombatTextures(scene);
      const key = kind==='regent_nova'?'regent_nova_star':kind==='regent_crash_wave'?'regent_crash_wave':kind==='frost_hex'?'kilina_frost_hex':kind==='falling_ice'?'kilina_ice_shard':kind==='witch_crescent'?'kilina_shadow_crescent':kind === "quake" ? "cinder_quake_wave" : config.projectileKey;
      const orb = projectiles.create(x, y, key) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      orb.setData("sourceBoss",boss).setData("enemyProjectile", true).setData("damage", damage).setData("bossMove", boss.getData("move"))
        .setData("bossShotExpiresAt", scene.time.now + (kind === "quake" ? 1900 : 2600))
        .setData("quakeWave", kind === "quake").setData("pattern", kind).setDepth(18)
        .setDisplaySize(kind === 'turkey_gust' ? 160 : kind === "quake" ? 86 : size, kind === 'turkey_gust' ? 120 : kind === "quake" ? 34 : size)
        .setTint(kind==='turkey_gust'?0xffffff:config.tint).setVelocity(vx, vy);
      (orb.body as Phaser.Physics.Arcade.Body).setSize(orb.width * 0.65, orb.height * 0.65, true).setAllowGravity(false);
      if (kind === "quake") orb.setFlipX(vx < 0);
      if(kind==='turkey_gust')orb.setFlipX(vx<0).setData('bossShotExpiresAt',scene.time.now+1050);
      if(kind==='frost_hex')orb.setDisplaySize(46,46).clearTint().setData('bossShotExpiresAt',scene.time.now+1650);
      if(kind==='falling_ice'){
        orb.setDisplaySize(60,104).clearTint().setData('bossShotExpiresAt',scene.time.now+1150);
        orb.body.setSize(orb.width*.3,orb.height*.8,true);
      }
      if(kind==='witch_crescent')orb.setDisplaySize(86,105).clearTint().setFlipX(vx<0).setData('bossShotExpiresAt',scene.time.now+1000);
      if(kind==='regent_nova')orb.clearTint().setData('bossShotExpiresAt',scene.time.now+1800);
      if(kind==='regent_crash_wave')orb.setDisplaySize(92,34).clearTint().setData('bossShotExpiresAt',scene.time.now+1450);
      return orb;
    }

    function stageBossFan(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, count: number, spread: number, kind: string) {
      const direction = Number(boss.getData("facing"));
      const x = boss.x + direction * (boss.getData("bossId") === "dark_dragon" ? 95 : 75);
      const y = boss.y - 135;
      // Clamp aim to the committed side: crossing behind a boss never turns a shot backwards.
      const angle = (direction > 0 ? 0 : Math.PI) + Phaser.Math.Clamp(Math.atan2(
        Number(boss.getData("aimY")) - y, Math.max(100, Math.abs(Number(boss.getData("aimX")) - x))), -0.5, 0.5) * direction;
      for (let i = 0; i < count; i++) {
        const a = angle + (i - (count - 1) / 2) * spread;
        stageBossProjectile(scene, boss, x, y, Math.cos(a) * 480, Math.sin(a) * 480, kind, 28, 10);
      }
    }

    function stageBossWaves(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, kind = "quake") {
      [-1, 1].forEach(direction => stageBossProjectile(scene, boss, boss.x + direction * 105,
        Number(boss.getData("floorY")) - 18, direction * 360, 0, kind, 34, 10));
      scene.cameras.main.shake(140, 0.004);
    }

    function hitStageBossLanding(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite) {
      const body = player.body as Phaser.Physics.Arcade.Body;
      if (Math.abs(body.center.x - boss.x) < 145 && body.bottom > Number(boss.getData("floorY")) - 48) {
        damagePlayer(scene, 16, false, boss);
      }
    }

    function drawStageBossWarning(boss: Phaser.Physics.Arcade.Sprite, progress: number) {
      const warning = bossAttackWarning;
      if (!warning) return;
      const floor = Number(boss.getData("floorY"));
      const target = Number(boss.getData("targetX"));
      const move = boss.getData("move") as string;
      const color = move==='frost_hex'||move==='ice_storm'?0x8ceeff:BOSS_DEFINITIONS[boss.getData("bossId") as BossId].tint;
      warning.lineStyle(3, color, 0.4 + progress * 0.5);
      if (move === 'ice_storm' || move === "ember_rain" || move === "void_rain") {
        (boss.getData("markedXs") as number[]).forEach(x => {
          warning.fillStyle(color, 0.08 + progress * 0.13).fillRect(x - 22, floor - 460, 44, 460);
          warning.strokeEllipse(x, floor - 5, 58, 22);
        });
      } else if (move === "rune_bloom") {
        (boss.getData("markedXs") as number[]).forEach(x => {
          warning.fillStyle(color, 0.1 + progress * 0.15).fillRect(x - 24, floor - 190, 48, 190);
          warning.strokeEllipse(x, floor - 6, 70, 25);
        });
      } else if(move==='crown_nova'){
        const radius=70+progress*80;
        warning.lineStyle(3,0xffd47e,.35+progress*.5).strokeCircle(boss.x,floor-95,radius);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          warning.lineBetween(boss.x+Math.cos(a)*55,floor-95+Math.sin(a)*55,boss.x+Math.cos(a)*radius,floor-95+Math.sin(a)*radius);
        }
      } else if (move === 'void_crash' || move === "cinder_bound" || move === "witch_step" || move === "blink_burst") {
        bossTellMarker?.setPosition(target, floor - 5).setDisplaySize(move === "cinder_bound" ? 290 : move === "witch_step" ? 190 : 140, 32)
          .setTint(color).setAlpha(0.55 + progress * 0.4).setVisible(true);
        if(move==='void_crash')bossTellMarker?.setDisplaySize(300,38);
        if (move === "blink_burst") {
          warning.strokeEllipse(target,floor-105,80,210)
            .strokeEllipse(Number(boss.getData('startX')),floor-105,70,190)
            .lineStyle(2,color,.25).lineBetween(Number(boss.getData('startX')),floor-18,target,floor-18);
          if(boss.getData('phase')>=2)warning.strokeEllipse(Number(boss.getData('returnX')),floor-105,60,200);
        }
      } else if(move==='wing_gust'){
        const direction=Number(boss.getData('facing'));
        warning.fillStyle(0xb8efff,.08+progress*.06).fillRect(direction<0?boss.x-650:boss.x+80,floor-200,570,185);
        for(let i=0;i<3;i++)warning.lineBetween(boss.x+direction*110,floor-50-i*50,boss.x+direction*550,floor-50-i*50);
      } else if (move === 'dragon_lunge') {
        const start = Number(boss.getData('startX'));
        const points = Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          return new Phaser.Math.Vector2(Phaser.Math.Linear(start, target, Phaser.Math.SmoothStep(t, 0, 1)), floor - 28 - Math.sin(t * Math.PI) * DRAGON_LUNGE_HEIGHT);
        });
        warning.strokePoints(points).strokeEllipse(target, floor - 10, 150, 28);
      } else if (move === 'witch_dash' || move === 'talon_charge' || move === "shadow_dash") {
        warning.lineBetween(boss.x, floor - 14, target, floor - 14);
        warning.strokeEllipse(target, floor - 10, 115, 25);
      } else if (move === "low_breath" || move === "furnace_quake") {
        warning.lineBetween(boss.x - (move === "furnace_quake" ? 390 : 0), floor - 12,
          boss.x + (move === "furnace_quake" ? 390 : Number(boss.getData("facing")) * 390), floor - 12);
      } else {
        warning.lineBetween(boss.x + Number(boss.getData("facing")) * 80, boss.y - 135,
          Number(boss.getData("aimX")), Number(boss.getData("aimY")));
      }
    }

    function preserveBossClock(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, now: number) {
        if(regentResumePending){
          // Phaser Clock.now follows wall time on resume; preserve this fight's
          // warning, teleport and full counter window instead of skipping ahead.
          const gap=Math.max(0,now-Number(boss.getData('regentClockAt')??now)-scene.game.loop.delta);
          for(const key of ['stateStartedAt','nextAttackAt','recoverUntil','attackTellUntil','damageReadyAt','guardFlashUntil','arrivalSafeUntil']){
            const value=Number(boss.getData(key));if(value>0)boss.setData(key,value+gap);
          }
          for(const shot of projectiles.getChildren())if(shot.getData('sourceBoss')===boss){
            const until=Number(shot.getData('bossShotExpiresAt'));if(until>0)shot.setData('bossShotExpiresAt',until+gap);
          }
          regentResumePending=false;
        }
        boss.setData('regentClockAt',now);
    }
    function updateStageBoss(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, now: number) {
      const id = boss.getData("bossId") as BossId;
      const floor = Number(boss.getData("floorY"));
      const left = Number(boss.getData("left"));
      const right = Number(boss.getData("right"));
      const distance = Math.abs(player.x - boss.x);
      bossAttackWarning?.clear();
      bossTellMarker?.setVisible(false);
      if (!bossArenaCameraLocked && (distance > 1150 || player.x < bossArenaEntry(left, right))) {
        if(id==='kilina')playerFreeze?.clear();
        if (boss.getData("engaged")) projectiles.getChildren().filter(p => p.getData("enemyProjectile")).forEach(p => p.destroy());
        placeBossAt(boss, Phaser.Math.Clamp(boss.x, left, right), floor);
        boss.setData("engaged", false).setData("attackState", "patrol").setAlpha(1);
        if(id==='void_regent'){regentRifts?.clear();boss.setData('teleportsThisMove',0).setData('attackIndex',0);}
        setBossArenaCamera(scene, boss, false);
        if (id === "kilina") {
          setBossAttackPose(boss, id, Number(boss.getData("facing")), null);
          boss.anims.stop();
          boss.setFrame(0).setFlipX(Number(boss.getData("facing")) < 0);
        } else showStageBossPose(boss, 0);
        return;
      }
      if (!boss.getData("engaged")) boss.setData("engaged", true).setData("nextAttackAt", now + 950);
      setBossArenaCamera(scene, boss, true);
      let state = boss.getData("attackState") as string;
      const phase=Number(boss.getData('phase'));
      const phaseTwo = phase>=2;
      const facing = Number(boss.getData("facing"));
      const move = boss.getData("move") as string;
      const elapsed = now - Number(boss.getData("stateStartedAt"));
      boss.x = Phaser.Math.Clamp(boss.x, left, right);
      if(id==='void_regent'&&Number(boss.getData('hp'))>0&&regentPhaseForHealth(Number(boss.getData('hp')),Number(boss.getData('maxHp')))>phase)boss.setData('phasePending',true);
      if (boss.getData("phasePending") && (state === "patrol" || state === "recover" && now >= Number(boss.getData("recoverUntil")))) {
        boss.setData("phase", id==='void_regent'?Math.min(3,phase+1):2).setData("phasePending", false).setData("attackState", "phase").setData("stateStartedAt", now);
        if(id==='void_regent')playSfx('regentPhase',{pitch:phase===2?.85:1});
        state = "phase";
        if(id==='void_regent'||id==='kilina')boss.setData('attackIndex',0);
        scene.cameras.main.shake(180, 0.003);
      }
      if (state === "phase") {
        const phaseAge = now - Number(boss.getData('stateStartedAt'));
        if (id === 'dark_dragon') {
          const roaring = phaseAge >= 180 && phaseAge < 700;
          showStageBossPose(boss, roaring ? 0 : phaseAge < 180 ? 6 : 3, Math.sin(phaseAge / 52) * 3, roaring ? 1.05 : 1, !roaring);
        } else showStageBossPose(boss, id === 'kilina' ? 0 : 1, Math.sin(now / 95) * 2);
        if (phaseAge >= 950) {
          boss.setData("attackState", "patrol").setData("nextAttackAt", now + 300);
        }
        return;
      }
      if (state === "tell") {
        const progress = Phaser.Math.Clamp(elapsed / Number(boss.getData("tellDuration")), 0, 1);
        if(id==='turkey'){
          showStageBossPose(boss,move==='wing_gust'?(progress<.25?0:progress<.6?1:6):progress<.45?1:2,-facing*progress*3);
          if(move==='talon_charge')placeBossAt(boss,Number(boss.getData('startX')),floor-Math.max(0,(progress-.45)/.55)*45);
        } else if (id === 'dark_dragon') {
          const frame = progress < .3 ? 3 : move === 'fire_volley' ? 6 : 5;
          showStageBossPose(boss, frame, -facing * progress * 7, 1 - progress * .06, true);
        } else showStageBossPose(boss, id === 'kilina' || id === 'ink_behemoth' && progress < .45 ? 0 : 1, -facing * progress * 4, 1 - Math.sin(progress * Math.PI) * 0.025);
        drawStageBossWarning(boss, progress);
        if (progress >= 1) boss.setData("attackState", "attack").setData("stateStartedAt", now);
        return;
      }
      if (state === "attack") {
        let duration = BOSS_MOVES[move].attack;
        const startX = Number(boss.getData("startX"));
        const targetX = Number(boss.getData("targetX"));
        let fired = Number(boss.getData("shotsInBurst"));
        if(move==='crown_nova'){
          duration=phase===3?3100:phase===2?2800:2550;
          const bursts=phase===3?4:phase===2?3:2;
          const count=phase===3?12:phase===2?10:8;
          showStageBossPose(boss,3,Math.sin(now/140));
          if(fired<bursts&&elapsed>=220+fired*450){
            const offset=fired*Math.PI/count;
            for(let i=0;i<count;i++){
              const a=i*Math.PI*2/count+offset,speed=phase===3?360:phase===2?330:300;
              stageBossProjectile(scene,boss,boss.x+Math.cos(a)*65,floor-95+Math.sin(a)*65,Math.cos(a)*speed,Math.sin(a)*speed,'regent_nova',28,11);
            }
            boss.setData('shotsInBurst',fired+1).setData('lastBurstAt',now);playSfx('storm',{pitch:.65,volume:.7});
          }
        }else if(move==='void_crash'){
          if(phase===3)duration+=350;
          const crash=regentCrashFrame(elapsed);
          placeBossAt(boss,Phaser.Math.Linear(startX,targetX,crash.travel),floor-crash.lift);
          showStageBossPose(boss,crash.landed?7:elapsed<400?5:6);
          if(!crash.landed)drawStageBossWarning(boss,.9);
          if(crash.landed&&!boss.getData('landingFired')){
            boss.setData('landingFired',true);hitStageBossLanding(scene,boss);scene.cameras.main.shake(180,.006);playSfx('slamBarrett',{volume:.6,pitch:.7});
          }
          if(fired<(phase===3?3:phase===2?2:1)&&elapsed>=850+fired*400){
            for(const d of [-1,1])stageBossProjectile(scene,boss,boss.x+d*95,floor-18,d*410,0,'regent_crash_wave',92,13);
            boss.setData('shotsInBurst',fired+1).setData('lastBurstAt',now);
          }
        }else if(move==='frost_hex'){
          const count=phaseTwo?2:1;
          if(fired<count&&elapsed>=140+fired*520){
            const x=boss.x+facing*92,y=floor-145;
            const aim=Phaser.Math.Clamp(Math.atan2(Number(boss.getData('aimY'))-y,Math.max(120,Math.abs(Number(boss.getData('aimX'))-x))),-.45,.45);
            stageBossProjectile(scene,boss,x,y,facing*Math.cos(aim)*350,Math.sin(aim)*350,'frost_hex',46,8);
            boss.setData('shotsInBurst',fired+1).setData('lastBurstAt',now);playSfx('frost',{pitch:.8});
          }
          showStageBossPose(boss,1);
        }else if(move==='ice_storm'){
          const pulses=phaseTwo?2:1;
          drawStageBossWarning(boss,.8);
          placeBossAt(boss,startX,floor-Math.min(1,elapsed/280)*95);
          showStageBossPose(boss,3,Math.sin(now/180));
          if(fired<pulses&&elapsed>=250+fired*950){
            for(const x of new Set(boss.getData('markedXs') as number[]))stageBossProjectile(scene,boss,x,floor-450,0,510,'falling_ice',38,13);
            boss.setData('shotsInBurst',fired+1).setData('lastBurstAt',now);playSfx('frost',{pitch:.6,volume:.7});
          }
        }else if(move==='witch_dash'){
          const t=Phaser.Math.Clamp(elapsed/(phaseTwo?340:430),0,1);
          placeBossAt(boss,Phaser.Math.Linear(startX,targetX,t),floor);
          showStageBossPose(boss,t<1?5:6);
          if(t<1&&now-Number(boss.getData('lastAfterimageAt'))>75&&bossAttackVisual){
            boss.setData('lastAfterimageAt',now);
            const echo=scene.add.image(boss.x,boss.y,bossAttackVisual.texture.key,bossAttackVisual.frame.name)
              .setOrigin(.5,600/640).setScale(Number(boss.getData('baseScale'))).setFlipX(bossAttackVisual.flipX).setTint(0xb69aff).setAlpha(.35).setDepth(11);
            scene.tweens.add({targets:echo,alpha:0,duration:220,onComplete:()=>echo.destroy()});
          }
          if(fired<(phaseTwo?2:1)&&elapsed>=610+fired*320){
            stageBossProjectile(scene,boss,boss.x+facing*90,floor-58,facing*360,0,'witch_crescent',86,13);
            boss.setData('shotsInBurst',fired+1).setData('lastBurstAt',now);playSfx('swordSwing',{pitch:.65});
          }
        }else if(move==='talon_charge'){
          const flight=turkeyFlight(elapsed,phaseTwo);
          placeBossAt(boss,Phaser.Math.Linear(startX,targetX,flight.travel),floor-flight.lift);
          showStageBossPose(boss,flight.frame,flight.leg==='retreat'?Math.sin(now/110)*3:0);
          boss.setData('flightLeg',flight.leg);
        }else if(move==='wing_gust'){
          placeBossAt(boss,startX,floor);
          const cycle=elapsed%360;
          showStageBossPose(boss,elapsed>1800?8:[6,7,8,7][Math.floor(cycle/90)]);
          const count=phaseTwo?4:3;
          if(fired<count&&elapsed>=160+fired*360){
            stageBossProjectile(scene,boss,boss.x+facing*145,floor-65,facing*480,0,'turkey_gust',160,7);
            boss.setData('shotsInBurst',fired+1).setData('lastBurstAt',now);playSfx('swordSwing',{volume:.35,pitch:.65});
          }
        }else if (move === "dragon_lunge" || move === "cinder_bound" || move === "shadow_dash" || move === "witch_step") {
          duration -= id==='void_regent'&&phase===3?220:phaseTwo?100:0;
          const travelDuration=duration;
          // Warned landing waves need an active interval before recovery clears
          // boss projectiles. Keep the full counter window safe afterward.
          if(move==='cinder_bound'||move==='witch_step'||id==='void_regent'&&move==='shadow_dash'&&phaseTwo)duration+=450;
          const t = Phaser.Math.Clamp(elapsed / travelDuration, 0, 1);
          const height = move === "cinder_bound" ? 165 : move === "witch_step" ? 125 : move === "dragon_lunge" ? DRAGON_LUNGE_HEIGHT : 24;
          placeBossAt(boss, Phaser.Math.Linear(startX, targetX, Phaser.Math.SmoothStep(t, 0, 1)), floor - Math.sin(t * Math.PI) * height);
          if (move === 'dragon_lunge') {
            showStageBossPose(boss, t < .18 ? 6 : t < .68 ? 0 : 5, facing * (t - .48) * 25, 1 + Math.sin(t * Math.PI) * .075, t < .18 || t >= .68);
          } else if (move === 'cinder_bound') {
            showStageBossPose(boss, t < .24 ? 1 : t < .84 ? 0 : elapsed < travelDuration + 160 ? 2 : 3, facing * Math.sin(t * Math.PI) * 6);
          } else showStageBossPose(boss, t < 0.7 ? 2 : 3, facing * Math.sin(t * Math.PI) * 4);
          if (move === "cinder_bound" || move === "witch_step") drawStageBossWarning(boss, 1);
          if (move === "shadow_dash" && now - Number(boss.getData("lastAfterimageAt")) >= 100 && bossAttackVisual) {
            boss.setData("lastAfterimageAt", now);
            const ghost = scene.add.image(bossAttackVisual.x, bossAttackVisual.y, bossAttackVisual.texture.key, bossAttackVisual.frame.name)
              .setOrigin(bossAttackVisual.originX, bossAttackVisual.originY).setScale(bossAttackVisual.scaleX, bossAttackVisual.scaleY)
              .setFlipX(bossAttackVisual.flipX).setTint(0xb080ff).setAlpha(0.25).setDepth(11);
            scene.tweens.add({ targets: ghost, alpha: 0, duration: 240, onComplete: () => ghost.destroy() });
          }
          if (t >= 1 && !boss.getData("landingFired")) {
            boss.setData("landingFired", true);
            if (!bossVulnerabilityCue?.reducedMotion && (move === "dragon_lunge" || move === "cinder_bound")) {
              scene.cameras.main.shake(200, move === "cinder_bound" ? 0.006 : 0.005, true);
            }
            if (move === "cinder_bound") { hitStageBossLanding(scene, boss); stageBossWaves(scene, boss); }
            if (move === "shadow_dash" && phaseTwo) stageBossWaves(scene, boss, "shadow_wave");
            if (move === "witch_step") stageBossWaves(scene, boss, "witch_wisp");
          }
        } else if (move === "fire_volley" || move === "low_breath") {
          const mouthScale = Number(boss.getData("baseScale")) / 1.05;
          const count = phaseTwo ? 4 : 3;
          const cadence = phaseTwo ? 195 : 230;
          if (fired < count && elapsed >= fired * cadence + 110) {
            if (move === "low_breath") stageBossProjectile(scene, boss, boss.x + facing * 115 * mouthScale, floor - 18, facing * (phaseTwo ? 370 : 310), 0, "low_fire", 34);
            else {
              const aim = Math.atan2(Number(boss.getData("aimY")) - (floor - 135 * mouthScale), Math.max(130, Math.abs(Number(boss.getData("aimX")) - boss.x)));
              const angle = (facing > 0 ? 0 : Math.PI) + (Phaser.Math.Clamp(aim, -0.4, 0.4) + (fired - (count - 1) / 2) * 0.12) * facing;
              const speed = phaseTwo ? 410 : 355;
              stageBossProjectile(scene, boss, boss.x + facing * 95 * mouthScale, floor - 135 * mouthScale, Math.cos(angle) * speed, Math.sin(angle) * speed, "fire_volley", 30);
            }
            boss.setData("shotsInBurst", fired + 1).setData("lastBurstAt", now);
          }
          const recoil = Math.max(0, 1 - (now - Number(boss.getData("lastBurstAt") ?? -9999)) / 170);
          placeBossAt(boss, Phaser.Math.Clamp(startX - facing * recoil * 9, left, right), floor);
          // Keep the actual projectiles legible against the original painted flame cone.
          const shooting = recoil > .35;
          showStageBossPose(boss, shooting ? 0 : move === 'low_breath' ? 5 : 6,
            facing * (move === 'low_breath' ? 8 - recoil * 7 : -recoil * 9), 1 + recoil * .055, !shooting);
        } else if (move === "furnace_quake") {
          const count = phaseTwo ? 2 : 1;
          if (fired < count && elapsed >= 260 + fired * 280) {
            stageBossWaves(scene, boss);
            boss.setData("shotsInBurst", ++fired).setData("lastBurstAt", now);
          }
          const sinceImpact = now - Number(boss.getData('lastBurstAt'));
          showStageBossPose(boss, sinceImpact < 170 ? 2 : fired < count ? 1 : 3,
            sinceImpact < 170 ? facing * Math.sin(sinceImpact / 170 * Math.PI) * 6 : 0);
        } else if (move === "ember_rain" || move === "void_rain") {
          const lanes = boss.getData("markedXs") as number[];
          drawStageBossWarning(boss, 0.4);
          if(move==='void_rain'&&phase===3)duration=3200;
          const rainCount=move==='void_rain'&&phase===3?lanes.length*2:lanes.length;
          if (fired < rainCount && elapsed >= 120 + fired * (move==='void_rain'&&phase===3?140:170)) {
            stageBossProjectile(scene, boss, lanes[fired%lanes.length], floor - 450, 0, 470, move==='void_rain'?"falling_void":"falling_ember", 38, 12);
            boss.setData("shotsInBurst", fired + 1).setData("lastBurstAt", now);
          }
          showStageBossPose(boss, elapsed < 350 ? 1 : elapsed < 1150 ? 2 : 3, Math.sin(now / 90) * 1.5);
        } else if (move === "witch_hex") {
          const count = phaseTwo ? 5 : 3;
          if (fired < count && elapsed >= 140 + fired * 230) {
            const orb = stageBossProjectile(scene, boss, boss.x + facing * 65, floor - 145,
              facing * (phaseTwo ? 340 : 300), [-150, -65, -230, -100, -190][fired], "curved_hex", 30, 11);
            // Local gravity offsets the world's 1280 so these spells follow gentle arcs.
            (orb.body as Phaser.Physics.Arcade.Body).setAllowGravity(true).setGravityY(-900);
            boss.setData("shotsInBurst", fired + 1).setData("lastBurstAt", now);
          }
          const recoil = Math.max(0, 1 - (now - Number(boss.getData("lastBurstAt") ?? -9999)) / 180);
          showStageBossPose(boss, 1, -facing * recoil * 5, 1 - recoil * 0.018);
        } else if (move === "rune_bloom") {
          drawStageBossWarning(boss, 0.65);
          const pulses = phaseTwo ? 2 : 1;
          if (fired < pulses && elapsed >= 280 + fired * 800) {
            (boss.getData("markedXs") as number[]).forEach(x => {
              const pillar = stageBossProjectile(scene, boss, x, floor - 95, 0, 0, "rune_pillar", 42, 12);
              pillar.setDisplaySize(42, 190).setAlpha(0.8).setData("bossShotExpiresAt", now + 600);
              (pillar.body as Phaser.Physics.Arcade.Body).setSize(pillar.width * 0.65, pillar.height * 0.9, true);
            });
            boss.setData("shotsInBurst", fired + 1).setData("lastBurstAt", now);
          }
          showStageBossPose(boss, elapsed < 220 ? 0 : 1, Math.sin(now / 120) * 1.5);
        } else {
          const blink=move==='blink_burst';
          if(blink){
            duration=phase===3?4700:phaseTwo?3600:2500;
            const rift=regentBlinkFrame(elapsed,phase);
            drawStageBossWarning(boss,.8);
            if(rift.returnWarning){
              const arrival=Number(boss.getData(rift.warningLeg===3?'targetX':'returnX'));
              bossTellMarker?.setPosition(arrival,floor-5).setDisplaySize(140,32).setVisible(true);
              bossAttackWarning?.strokeEllipse(arrival,floor-105,88,210);
            }
            const count=Number(boss.getData('teleportsThisMove'));
            if(elapsed>=160&&count<1)teleportRegent(scene,boss,targetX,floor);
            if(phaseTwo&&elapsed>=1240&&Number(boss.getData('teleportsThisMove'))<2)teleportRegent(scene,boss,Number(boss.getData('returnX')),floor);
            if(phase===3&&elapsed>=2320&&Number(boss.getData('teleportsThisMove'))<3)teleportRegent(scene,boss,targetX,floor);
            showStageBossPose(boss,rift.alpha<1?1:elapsed<(phaseTwo&&rift.leg===2?1680:650)?1:2);
            bossAttackVisual?.setAlpha(rift.alpha);
          }else{
            if(phase===3)duration=2700;
            placeBossAt(boss,boss.x,floor-10-Math.sin(elapsed/170)*5);
            showStageBossPose(boss,elapsed<180?1:elapsed<duration-220?2:3,facing*Math.sin(elapsed/180)*2);
          }
          const bursts=blink?(phase===3?3:phaseTwo?2:1):(phase===3?4:phaseTwo?3:2);
          const fireAt=blink?[650,1680,2760][fired]:180+fired*400;
          if(fired<bursts&&elapsed>=fireAt){
            stageBossFan(scene,boss,phase===3?9:phaseTwo?7:5,.22,'void_star');
            boss.setData('shotsInBurst',fired+1).setData('lastBurstAt',now);
          }
        }
        if (elapsed >= duration) recoverStageBoss(scene, boss);
        return;
      }
      if (state === "recover") {
        const remaining = Number(boss.getData("recoverUntil")) - now;
        showStageBossPose(boss, id==='turkey'?now<Number(boss.getData('hurtUntil'))?10:boss.getData('counterStunned')||elapsed<550?9:0:id === 'dark_dragon' ? elapsed < 300 ? 5 : 3 : 3,
          facing * Math.max(0, 1 - elapsed / 700) * 3, 1, id === 'dark_dragon');
        if (remaining <= 0) boss.setData("attackState", "patrol").setData("nextAttackAt", now + (id==='void_regent'?phase===3?180:phaseTwo?300:500:id==='dark_dragon'?phaseTwo?160:360:phaseTwo?350:600));
        return;
      }
      const direction = facing;
      boss.setFlipX(id === "ink_behemoth" || id === "kilina" ? direction < 0 : direction > 0);
      setBossAttackPose(boss, id, direction, null);
      const desired = distance > 350 ? direction * (id === "ink_behemoth" ? 46 : id === "kilina" ? phaseTwo ? 185 : 140 : id === "void_regent" ? phase===3?185:phaseTwo?155:120 : id==='dark_dragon'?phaseTwo?150:110:75)
        : distance < 210 ? -direction * (id === "kilina" ? 105 : 65) : 0;
      boss.setVelocityX((boss.x <= left + 2 && desired < 0 || boss.x >= right - 2 && desired > 0) ? 0 : desired);
      if (id === "kilina" && Math.abs((boss.body as Phaser.Physics.Arcade.Body).velocity.x) < 1) {
        boss.anims.stop();
        boss.setFrame(0);
      } else {
        boss.anims.play(getBossAnimationKey(BOSS_DEFINITIONS[id]), true);
        boss.anims.timeScale = phaseTwo ? 1.2 : 0.9;
      }
      if (now >= Number(boss.getData("nextAttackAt"))) {
        const pattern = id === 'turkey' ? ['talon_charge','wing_gust'] : id === "dark_dragon" ? (phaseTwo ? ['dragon_lunge', 'fire_volley', 'dragon_lunge', 'low_breath'] : ['fire_volley', 'dragon_lunge', 'low_breath'])
          : id === "ink_behemoth" ? ["furnace_quake", "cinder_bound", "ember_rain"]
            : id === "kilina" ? phaseTwo?KILINA_PHASE_TWO:KILINA_PHASE_ONE : phase===3?REGENT_PHASE_THREE:phaseTwo?REGENT_PHASE_TWO:REGENT_PHASE_ONE;
        const index = Number(boss.getData("attackIndex"));
        boss.setData("attackIndex", index + 1);
        beginStageBossMove(scene, boss, pattern[index % pattern.length]);
      }
    }

    function showKilinaPose(boss: Phaser.Physics.Arcade.Sprite, frame: number, angle = 0, stretch = 1, offsetX = 0) {
      const direction = boss.getData("facing") as number;
      setBossAttackPose(boss, "killinas_daughter", direction, frame);
      boss.setFlipX(direction < 0);
      bossAttackVisual?.setAngle(angle).setScale((boss.getData("baseScale") as number) / stretch,
        (boss.getData("baseScale") as number) * stretch).setX(boss.x + offsetX);
    }

    function placeBossAt(boss: Phaser.Physics.Arcade.Sprite, x: number, y: number) {
      const body = boss.body as Phaser.Physics.Arcade.Body;
      body.reset(x, y);
      // Arcade reset starts at the texture's top-left and omits custom offsets.
      // Synchronize now so same-frame collisions and counters use her actual body.
      body.updateFromGameObject();
      body.prev.copy(body.position);
      body.prevFrame.copy(body.position);
    }

    function bossArenaPlayerWidth(left: number, right: number) {
      // Keep the hero's art inside the camera while leaving room to dodge past wide bosses.
      const margin = Phaser.Math.Clamp((BOSS_ARENA_WIDTH - (right - left)) / 4, 0, 52);
      return BOSS_ARENA_WIDTH - 2 * margin;
    }

    function bossArenaEntry(left: number, right: number) {
      const body = player.body as Phaser.Physics.Arcade.Body;
      return Math.max(left - 200, (left + right - bossArenaPlayerWidth(left, right)) / 2 + body.halfWidth);
    }

    function setBossArenaCamera(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite | null, locked: boolean) {
      if (bossArenaCameraLocked === locked) return;
      bossArenaCameraLocked = locked;
      bossArenaCenterX=locked&&boss?(Number(boss.getData('left'))+Number(boss.getData('right')))/2:null;
      activeBossId = locked && boss ? boss.getData("bossId") as BossId : null;
      levelTitle?.setVisible(!locked);
      const camera = scene.cameras.main;
      const body = player.body as Phaser.Physics.Arcade.Body;
      if (locked && boss) {
        platformRouteCamera=false;
        camera.setBounds(0,0,worldWidth,SCREEN_HEIGHT);
        camera.setFollowOffset(0,45);
        // The minimum viewport fits the whole arena, even after rotation or resizing.
        const width = bossArenaPlayerWidth(Number(boss.getData('left')), Number(boss.getData('right')));
        const left = bossArenaCenterX! - width / 2;
        bossArenaBounds = new Phaser.Geom.Rectangle(left, -WORLD_HEIGHT * 2, width, WORLD_HEIGHT * 4);
        body.setBoundsRectangle(bossArenaBounds).setCollideWorldBounds(true, 0, 0);
        bossArenaWall = scene.add.rectangle(left + 4, SCREEN_HEIGHT / 2, 8, SCREEN_HEIGHT, 0x7c3aed, scene.textures.exists("ms_lock_gate") ? 0 : 0.5).setDepth(14);
        bossArenaCombat?.enter(left, left + width, Number(boss.getData("floorY") ?? (currentLevel <= 2 ? 480 : 520)), scene.time.now);
        camera.stopFollow();
        camera.pan((Number(boss.getData("left")) + Number(boss.getData("right"))) / 2,
          SCREEN_HEIGHT / 2, 650, "Sine.easeInOut", true);
      } else {
        bossArenaBounds = null;
        body.setBoundsRectangle(undefined).setCollideWorldBounds(false);
        bossArenaWall?.destroy();
        bossArenaWall = null;
        bossArenaCombat?.exit();
        bossAttackWarning?.clear();
        bossTellMarker?.setVisible(false);
        bossGuardVisual?.clear();
        bossVulnerabilityCue?.hide();
        bossHudText?.setVisible(false);
        bossHudFrame?.setVisible(false);
        bossHudFill?.setVisible(false);
        regentRifts?.clear();
        camera.panEffect.reset();
        camera.startFollow(player, true, 0.12, 0.12, 0, 45);
      }
      syncStats();
    }

    function beginKilinaMove(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, move: string, followUp = false) {
      const now = scene.time.now;
      // If crowded, use the axe rather than fire backwards through her own gun.
      if (move === "cannon_burst" && Math.abs(player.x - boss.x) < 215) move = "leap_slam";
      const phaseTwo = boss.getData("phase") === 2;
      const direction = player.x < boss.x ? -1 : 1;
      const tellMs = followUp ? 420 : move === "leap_slam" ? phaseTwo ? 650 : 800 : phaseTwo ? 540 : 680;
      const left = boss.getData("left") as number;
      const right = boss.getData("right") as number;
      playSfx('bossWarning');
      boss.setVelocity(0, 0).setData("attackState", "tell").setData("move", move).setData("facing", direction)
        .setData("stateStartedAt", now).setData("attackTellUntil", now + tellMs).setData('tellDuration',tellMs)
        .setData("startX", boss.x).setData("followUp", followUp).setData("shotsInBurst", 0).setData("lastBurstAt", -9999)
        .setData("aimX", player.x).setData("aimY", player.y - 90)
        .setData("targetX", Phaser.Math.Clamp(move === "leap_slam" ? player.x
          : boss.x + direction * Phaser.Math.Clamp(Math.abs(player.x - boss.x) + 90, 280, 430), left + 10, right - 10));
    }

    function recoverKilina(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite) {
      const duration = bossCounterWindow(Number(boss.getData('phase')));
      boss.setVelocity(0, 0).setData("attackState", "recover").setData("stateStartedAt", scene.time.now)
        .setData('counterStunned',false).setData('recoveryDuration', duration).setData("recoverUntil", scene.time.now + duration)
        .setData("attacksCompleted", Number(boss.getData("attacksCompleted")) + 1);
      bossTellMarker?.setVisible(false);
      bossAttackWarning?.clear();
    }

    function isBossVulnerable(boss: Phaser.Physics.Arcade.Sprite, now: number) {
      return Boolean(boss.getData("engaged")) && boss.getData("attackState") === "recover"
        && now < Number(boss.getData("recoverUntil"));
    }

    function bossCanDamage(boss:Phaser.Physics.Arcade.Sprite,now:number) {
      if(boss.getData('bossId')==='turkey'){
        if(!boss.getData('engaged')||boss.getData('attackState')!=='attack')return false;
        if(boss.getData('move')==='talon_charge'&&turkeyFlight(now-Number(boss.getData('stateStartedAt')),boss.getData('phase')===2).leg!=='charge')return false;
      }
      const phasing=boss.getData('bossId')==='void_regent'&&boss.getData('move')==='blink_burst'&&boss.getData('attackState')==='attack'
        &&!regentBlinkFrame(now-Number(boss.getData('stateStartedAt')),Number(boss.getData('phase'))).contact;
      return boss.active && Number(boss.getData('hp'))>0 && !phasing && now>=Number(boss.getData('arrivalSafeUntil')??0) && !isBossVulnerable(boss,now);
    }

    function bossProjectileCanDamage(boss:Phaser.Physics.Arcade.Sprite,now:number){
      // Visible stars keep travelling through subsequent rifts. Arrival grace
      // protects against the teleporting body; recovery still clears all spells.
      if(boss.getData('bossId')==='void_regent')return boss.active&&Number(boss.getData('hp'))>0
        &&Boolean(boss.getData('engaged'))&&!['recover','phase'].includes(String(boss.getData('attackState')))&&!isBossVulnerable(boss,now);
      return bossCanDamage(boss,now);
    }

    function updateBossGuard(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite) {
      if (!bossGuardVisual) return;
      bossGuardVisual.clear();
      if (!boss.getData("engaged")) return;
      const open = isBossVulnerable(boss, scene.time.now);
      const pulse = bossVulnerabilityCue?.reducedMotion ? .8 : 0.65 + Math.sin(scene.time.now / 100) * 0.15;
      if (open) {
        // A shrinking gold arc and foot ring mark the time left to counter.
        const duration = Number(boss.getData("recoveryDuration") ?? bossCounterWindow(Number(boss.getData('phase'))));
        const fraction = Phaser.Math.Clamp((Number(boss.getData("recoverUntil")) - scene.time.now) / duration, 0, 1);
        bossGuardVisual.lineStyle(4, 0xffdc80, pulse).strokeEllipse(boss.x, boss.y - 7, 155, 29);
        bossGuardVisual.beginPath().arc(boss.x, boss.y - 132, 88, -Math.PI / 2, -Math.PI / 2 + fraction * Math.PI * 2, false).strokePath();
      } else {
        bossGuardVisual.lineStyle(2, 0xcaa0ff, 0.35).strokeEllipse(boss.x, boss.y - 126, 150, 235);
      }
    }

    function hitKilinaAxe(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, landing = false) {
      const body = player.body as Phaser.Physics.Arcade.Body;
      const floor = boss.getData("floorY") as number;
      const direction = boss.getData("facing") as number;
      const hit = landing
        ? new Phaser.Geom.Rectangle(boss.x - 112, floor - 52, 224, 55)
        : new Phaser.Geom.Rectangle(boss.x + (direction > 0 ? 20 : -165), floor - 133, 145, 92);
      if (!Phaser.Geom.Rectangle.Overlaps(hit, new Phaser.Geom.Rectangle(body.x, body.y, body.width, body.height))) return;
      const before = lastDamageAt;
      damagePlayer(scene, landing ? 15 : 16, false, boss);
      if (before !== lastDamageAt && !isRespawning) {
        body.setVelocity((player.x < boss.x ? -1 : 1) * 300, -250);
        movementLockedUntil = scene.time.now + 150;
      }
    }

    function fireKilinaRound(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, index: number) {
      const direction = boss.getData("facing") as number;
      const muzzleX = boss.x + direction * 153;
      const muzzleY = boss.y - 175;
      const angle = Phaser.Math.Angle.Between(muzzleX, muzzleY, boss.getData("aimX") as number, boss.getData("aimY") as number)
        + [0, -0.035, 0.035, -0.08, 0.08][index];
      const round = projectiles.create(muzzleX, muzzleY, "boss_bullet") as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      const speed = boss.getData("phase") === 2 ? 510 : 440;
      round.setData("sourceBoss",boss).setData("enemyProjectile", true).setData("kilinaShot", true).setData("damage", 11)
        .setData("bossShotExpiresAt", scene.time.now + 2200).setDepth(18).setDisplaySize(30, 18).setRotation(angle).setTint(0xe4b0ff)
        .setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
      (round.body as Phaser.Physics.Arcade.Body).setSize(round.width * 0.75, round.height * 0.65, true).setAllowGravity(false);
      const flash = scene.add.ellipse(muzzleX, muzzleY, 26, 18, 0xf6cdff, 0.9).setDepth(19);
      scene.tweens.add({ targets: flash, alpha: 0, scale: 1.8, duration: 100, onComplete: () => flash.destroy() });
      boss.setData("lastBurstAt", scene.time.now);
    }

    function landKilina(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite) {
      hitKilinaAxe(scene, boss, true);
      if (!bossVulnerabilityCue?.reducedMotion) scene.cameras.main.shake(170, 0.005, true);
      const floor = boss.getData("floorY") as number;
      const ripple = scene.add.image(boss.x, floor - 6, "boss_tell_ring").setDisplaySize(230, 42).setTint(0xd8a4ff).setDepth(15);
      scene.tweens.add({ targets: ripple, alpha: 0, scaleX: ripple.scaleX * 1.5, duration: 330, onComplete: () => ripple.destroy() });
      if (boss.getData("phase") === 2) {
        [-1, 1].forEach(direction => {
          const wave = projectiles.create(boss.x + direction * 55, floor - 15, "boss_ink_orb") as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
          wave.setData("sourceBoss",boss).setData("enemyProjectile", true).setData("kilinaShot", true).setData("damage", 10)
            .setData("bossShotExpiresAt", scene.time.now + 1300).setDisplaySize(54, 26).setTint(0xd8a4ff).setDepth(18)
            .setVelocityX(direction * 280);
          (wave.body as Phaser.Physics.Arcade.Body).setSize(wave.width * 0.75, wave.height * 0.6, true).setAllowGravity(false);
        });
      }
      recoverKilina(scene, boss);
    }

    function updateKilina(scene: Phaser.Scene, boss: Phaser.Physics.Arcade.Sprite, now: number) {
      const floor = boss.getData("floorY") as number;
      const left = boss.getData("left") as number;
      const right = boss.getData("right") as number;
      const distance = Math.abs(player.x - boss.x);
      bossAttackWarning?.clear();
      bossTellMarker?.setVisible(false);
      if (!bossArenaCameraLocked && (distance > 1100 || player.x < bossArenaEntry(left, right))) {
        placeBossAt(boss, boss.x, floor);
        boss.setData("engaged", false).setData("attackState", "patrol");
        setBossArenaCamera(scene, boss, false);
        showKilinaPose(boss, 0, 0, 1 + Math.sin(now / 220) * 0.004);
        return;
      }
      if (!boss.getData("engaged")) {
        boss.setData("engaged", true).setData("nextAttackAt", now + 850);
      }
      setBossArenaCamera(scene, boss, true);
      let state = boss.getData("attackState") as string;
      const move = boss.getData("move") as string;
      const phaseTwo = boss.getData("phase") === 2;
      const facing = boss.getData("facing") as number;
      boss.x = Phaser.Math.Clamp(boss.x, left, right);

      if (boss.getData("phasePending") && (state === "patrol" || state === "recover" && now >= Number(boss.getData("recoverUntil")))) {
        boss.setVelocity(0, 0).setData("phase", 2).setData("phasePending", false).setData("attackState", "phase")
          .setData("attackIndex", 1).setData("stateStartedAt", now).setData("phaseUntil", now + 950);
        state = "phase";
        scene.cameras.main.shake(200, 0.003);
      }
      if (state === "phase") {
        const elapsed = now - (boss.getData("stateStartedAt") as number);
        showKilinaPose(boss, 1, -facing * Math.sin(elapsed / 85) * 3, 1 + Math.sin(elapsed / 100) * 0.015);
        bossTellMarker?.setPosition(boss.x, floor - 8).setDisplaySize(170, 45).setTint(0xffa7f5).setVisible(true);
        if (now >= (boss.getData("phaseUntil") as number)) beginKilinaMove(scene, boss, "axe_dash");
        return;
      }
      if (state === "tell") {
        boss.setVelocity(0, 0);
        const progress = Phaser.Math.Clamp((now - Number(boss.getData("stateStartedAt")))
          / (Number(boss.getData("attackTellUntil")) - Number(boss.getData("stateStartedAt"))), 0, 1);
        showKilinaPose(boss, progress < .23 ? 0 : move === "cannon_burst" ? 4 : 1, -facing * progress * (move === "cannon_burst" ? 2 : 7), 1 - Math.sin(progress * Math.PI) * 0.035);
        const targetX = boss.getData("targetX") as number;
        if (move === "leap_slam") {
          bossTellMarker?.setPosition(targetX, floor - 5).setDisplaySize(224, 42).setTint(0xe9a8ff).setAlpha(0.45 + progress * 0.45).setVisible(true);
        } else if (bossAttackWarning) {
          bossAttackWarning.lineStyle(3, 0xf0c6ff, 0.25 + progress * 0.5);
          if (move === "axe_dash") {
            bossAttackWarning.lineBetween(boss.x, floor - 12, targetX, floor - 12);
            bossAttackWarning.fillStyle(0xf0c6ff, 0.6).fillTriangle(targetX, floor - 12, targetX - facing * 20, floor - 24, targetX - facing * 20, floor);
          } else bossAttackWarning.lineBetween(boss.x + facing * 153, floor - 175, Number(boss.getData("aimX")), Number(boss.getData("aimY")));
        }
        if (now >= Number(boss.getData("attackTellUntil"))) {
          boss.setData("attackState", "attack").setData("stateStartedAt", now).setData("startX", boss.x);
        }
        return;
      }
      if (state === "attack") {
        const elapsed = now - Number(boss.getData("stateStartedAt"));
        const startX = boss.getData("startX") as number;
        const targetX = boss.getData("targetX") as number;
        if (move === "axe_dash") {
          const t = Phaser.Math.Clamp(elapsed / (phaseTwo ? 500 : 620), 0, 1);
          placeBossAt(boss, Phaser.Math.Linear(startX, targetX, 1 - (1 - t) ** 2), floor);
          showKilinaPose(boss, t < .12 ? 1 : t < .67 ? 2 : 3, facing * (t < .67 ? -5 : 4), 1 - Math.sin(t * Math.PI) * .025);
          if (t > 0.12 && t < 0.78) hitKilinaAxe(scene, boss);
          if (t >= 1) {
            if (phaseTwo && !boss.getData("followUp") && Math.abs(player.x - boss.x) > 140) beginKilinaMove(scene, boss, "axe_dash", true);
            else recoverKilina(scene, boss);
          }
        } else if (move === "cannon_burst") {
          const count = phaseTwo ? 5 : 3;
          const fired = Number(boss.getData("shotsInBurst"));
          if (fired < count && elapsed >= fired * 190) {
            fireKilinaRound(scene, boss, fired);
            boss.setData("shotsInBurst", fired + 1);
          }
          placeBossAt(boss, Phaser.Math.Clamp(startX - facing * Math.min(60, elapsed * 0.07), left, right), floor);
          const recoil = Phaser.Math.Clamp((now - Number(boss.getData("lastBurstAt"))) / 140, 0, 1);
          showKilinaPose(boss, recoil < 0.65 ? 5 : 4, -facing * (1 - recoil) * 4, 1);
          if (elapsed >= count * 190 + 170) recoverKilina(scene, boss);
        } else {
          const t = Phaser.Math.Clamp(elapsed / (phaseTwo ? 800 : 960), 0, 1);
          placeBossAt(boss, Phaser.Math.Linear(startX, targetX, Phaser.Math.SmoothStep(t, 0, 1)), floor - Math.sin(t * Math.PI) * 175);
          showKilinaPose(boss, t < .14 ? 1 : t < .9 ? 6 : 7, facing * (t - .5) * 16, 1.025);
          bossTellMarker?.setPosition(targetX, floor - 5).setDisplaySize(224, 42).setTint(0xe9a8ff).setVisible(true);
          if (t >= 1) landKilina(scene, boss);
        }
        return;
      }
      if (state === "recover") {
        boss.setVelocity(0, 0);
        const elapsed = now - Number(boss.getData("stateStartedAt"));
        const remaining = Number(boss.getData("recoverUntil")) - now;
        showKilinaPose(boss, elapsed > 460 ? 0 : move === "cannon_burst" ? 4 : move === "leap_slam" ? 7 : 3,
          facing * Math.max(0, 1 - elapsed / 700) * 4, 1 - Math.sin(Math.min(1, elapsed / 700) * Math.PI) * 0.025);
        if (remaining <= 0) boss.setData("attackState", "patrol").setData("nextAttackAt", now + (phaseTwo ? 450 : 650));
        return;
      }

      boss.setY(floor);
      const direction = facing;
      boss.setFlipX(direction < 0);
      const desired = distance > 345 ? direction * (phaseTwo ? 145 : 112) : distance < 225 ? -direction * 145 : 0;
      const velocity = boss.x <= left + 2 && desired < 0 || boss.x >= right - 2 && desired > 0 ? 0 : desired;
      boss.setVelocityX(velocity);
      if (Math.abs(velocity) > 1) {
        setBossAttackPose(boss, "killinas_daughter", direction, null);
        boss.anims.play(getBossAnimationKey(BOSS_DEFINITIONS.killinas_daughter), true);
        boss.anims.timeScale = phaseTwo ? 1.65 : 1.3;
      } else showKilinaPose(boss, 0, 0, 1 + Math.sin(now / 180) * 0.006);
      if (now >= Number(boss.getData("nextAttackAt")) && distance < 950) {
        const index = Number(boss.getData("attackIndex"));
        const pattern = phaseTwo ? ["axe_dash", "leap_slam", "cannon_burst", "axe_dash", "cannon_burst"] : ["axe_dash", "cannon_burst", "leap_slam"];
        boss.setData("attackIndex", index + 1);
        beginKilinaMove(scene, boss, distance > 650 ? "cannon_burst" : pattern[index % pattern.length]);
      }
    }

    function fireEnemyPulse(scene: Phaser.Scene, enemy: Phaser.Physics.Arcade.Sprite, damage: number, tint: number, speed = 220, lockedTarget?:{x:number;y:number}) {
      const direction = (lockedTarget?.x??player.x) < enemy.x ? -1 : 1;
      const source = enemy.body as Phaser.Physics.Arcade.Body;
      const target = player.body as Phaser.Physics.Arcade.Body;
      const pulse = projectiles.create(source.center.x + direction * 32, source.center.y - 4, "boss_ink_orb") as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      const angle = Phaser.Math.Angle.Between(pulse.x, pulse.y, lockedTarget?.x??target.center.x, lockedTarget?.y??target.center.y);
      pulse.setData("enemyProjectile", true).setData("damage", damage).setDepth(18).setTint(tint).setDisplaySize(28, 24);
      pulse.setData('bossShotExpiresAt',scene.time.now+3200).setData('sourceKind',enemy.getData('kind'));
      pulse.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
      pulse.body.setSize(pulse.width * 0.7, pulse.height * 0.7, true);
      pulse.body.setAllowGravity(false);
    }

    function blasterMuzzle(scene: Phaser.Scene) {
      const heldMuzzle=armCannonMuzzle(scene) ?? (isCrouching?crouchMuzzle():heroAttachment(scene,'muzzle'));
      if (heldMuzzle) return heldMuzzle;
      const action = player.texture.key.replace('runner_', '');
      const attachmentSet=useDrawnXGod?'xgod_drawn_meta':action==='blaster-run'?'xgod_blaster_run_v3_meta':action==='blaster-jump'?'xgod_jump_v3_meta':'xgod_motion_v2_meta';
      const muzzle = !hasFlameSword && scene.cache.json.get(attachmentSet)?.actions[action]?.attachments[Number(player.frame.name)]?.muzzle;
      return muzzle
        ? {x:player.x+facingDirection*(muzzle[0]-(useDrawnXGod?384:256))*player.scaleX,y:player.y+(muzzle[1]-(useDrawnXGod ? player.displayOriginY : 480))*player.scaleY}
        : {x:player.x+facingDirection*(hasFlameSword?76:82),y:player.y-(hasFlameSword?72:92)};
    }

    function hitChargedShot(scene: Phaser.Scene, enemy: Phaser.Physics.Arcade.Sprite, damage: number) {
      const {x,y} = (enemy.body as Phaser.Physics.Arcade.Body).center;
      if (!damageEnemy(scene,enemy,damage,true)) return false;
      chargeEffects.impact(x,y,true);
      playSfx('blasterChargeHit');
      return true;
    }

    function spawnSnowballBurst(scene:Phaser.Scene,x:number,y:number,strong=false){
      if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      const count=strong?8:5;
      for(let i=0;i<count;i++){
        const ang=(Math.PI*2*i)/count+(i%2)*.22,dist=strong?44:28;
        const puff=scene.add.circle(x,y,strong?6:4.2,i%2===0?0xffffff:0xbae6fd,.92).setStrokeStyle(1.5,0x1e293b,.75).setDepth(26);
        scene.tweens.add({targets:puff,x:x+Math.cos(ang)*dist,y:y+Math.sin(ang)*dist-8,alpha:0,scale:.35,duration:220,ease:'quad.out',onComplete:()=>puff.destroy()});
      }
    }

    function spawnIcicleSplinters(scene:Phaser.Scene,hitEnemy:Phaser.Physics.Arcade.Sprite,x:number,y:number,baseAngle:number){
      icicleSplinters+=1;
      for(const offset of [-0.28,0,0.28]){
        const ang=baseAngle+offset;
        const shard=projectiles.create(x+Math.cos(ang)*14,y+Math.sin(ang)*14,'player_ink_shot') as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        shard.setData('damage',1).setData('playerShotExpiresAt',scene.time.now+360)
          .setData('inkShot',true).setData('shatterShard',true).setData('frostShot',true)
          .setData('companionPierces',2).setData('companionTargets',new Set<Phaser.Physics.Arcade.Sprite>([hitEnemy]))
          .setDepth(23).setRotation(ang).setAlpha(0).setVelocity(Math.cos(ang)*700,Math.sin(ang)*700);
        (shard.body as Phaser.Physics.Arcade.Body).setSize(18,12,true).setAllowGravity(false);
      }
      playSfx('frost',{volume:.42,pitch:1.35});
    }

    function shatterSnowglobeBarrier(scene:Phaser.Scene){
      snowglobeShatters+=1;
      const body=player.body as Phaser.Physics.Arcade.Body,cx=player.x,cy=body.center.y,now=scene.time.now;
      const dome=scene.add.circle(cx,cy,56,0x7dd3fc,.42).setStrokeStyle(5,0xfef08a,.95).setDepth(28);
      scene.tweens.add({targets:dome,scale:3.9,alpha:0,duration:320,ease:'quad.out',onComplete:()=>dome.destroy()});
      spawnSnowballBurst(scene,cx,cy,true);
      for(const child of [...projectiles.getChildren()]){
        const bolt=child as Phaser.Physics.Arcade.Sprite;
        if(bolt.active&&bolt.getData('enemyProjectile')&&Phaser.Math.Distance.Between(cx,cy,bolt.x,bolt.y)<=225){
          bolt.destroy();clearedBolts+=1;
        }
      }
      for(const child of [...enemies.getChildren()]){
        const enemy=child as Phaser.Physics.Arcade.Sprite;
        if(!enemy.active||Number(enemy.getData('hp'))<=0)continue;
        if(Phaser.Math.Distance.Between(cx,cy,enemy.x,enemy.y)<=220){
          damageEnemy(scene,enemy,3,true);
          if(enemy.active&&enemy.body&&enemy.getData('kind')!=='boss'){
            clearEnemyIntent(enemy);
            enemy.setData('attackState','patrol').setData('nextAttackAt',now+2300).setData('frozenUntil',now+2000);
            enemy.setVelocityX(0).setTint(0x8ce5fa);
          }
        }
      }
      showCompanionJoinNotice(scene,'SNOWGLOBE SHATTER!','#bae6fd');
      playSfx('frost',{volume:.75,pitch:.92});
    }

    function chainChestHit(scene:Phaser.Scene,enemy:Phaser.Physics.Arcade.Sprite,hitX:number,hitY:number){
      const nearby=(enemies.getChildren() as Phaser.Physics.Arcade.Sprite[]).filter(e=>e!==enemy&&e.active&&Number(e.getData('hp'))>0&&Phaser.Math.Distance.Between(e.x,e.y,hitX,hitY)<170&&!platformSeparatesPlayerAndEnemy(e)).slice(0,2);
      for(const target of nearby){
        if(!damageEnemy(scene,target,1,true))continue;
        const arc=scene.add.graphics().setDepth(25).lineStyle(3,0xcba2ff,.9);
        arc.beginPath();arc.moveTo(hitX,hitY);
        arc.lineTo((hitX+target.x)/2+10,(hitY+target.y-45)/2-15);arc.lineTo(target.x,target.y-45);arc.strokePath();
        scene.tweens.add({targets:arc,alpha:0,duration:160,onComplete:()=>arc.destroy()});
      }
    }

    function firePlayerShot(scene: Phaser.Scene, charged=false) {
      const activeShots = projectiles.getChildren().filter((child) => {
        const shot = child as Phaser.Physics.Arcade.Sprite;
        return shot.active && shot.getData("playerShotExpiresAt");
      }).length;
      const mode=!charged&&equipment.active==='blaster'?equipment.gunUpgrade:undefined;
      const spec=mode?GUN_UPGRADES[mode]:undefined;
      if (!charged && !canSpawnGunVolley(activeShots, mode,stageBoost('quick-reload')?4/3:1)) return false;

      const body = player.body as Phaser.Physics.Arcade.Body;
      const groundedNow = isPlayerGrounded(body);
      const touch = readVirtualControls();
      const msKeys = scene.data.get('msKeys') as { aimUpKey: Phaser.Input.Keyboard.Key } | undefined;
      const moveAxisNow = Number(cursors.right.isDown) - Number(cursors.left.isDown) || (touch.axisX ?? 0);
      const gamepadUpHeld = Boolean(window.__unknownUniverseGamepadControls?.up);
      const aimUpHeld = Boolean(msKeys?.aimUpKey.isDown || gamepadUpHeld || (!groundedNow && (cursors.up.isDown || touch.up)));
      const aimDownInAir = !groundedNow && Boolean(cursors.down.isDown || crouchKey.isDown || touch.down);
      const aim = resolveAimVector(facingDirection, moveAxisNow, aimUpHeld, aimDownInAir);

      // Metal Slug close-quarters auto-slash: X-God snaps into a rapid high-impact slash
      // when firing right next to a ground enemy or destructible cover without dropping his gun.
      if (isXGod && !charged && aim.mode === 'forward' && scene.time.now - Number(scene.data.get('lastCloseSlashAt') ?? -9999) >= 210) {
        const slashRect = new Phaser.Geom.Rectangle(
          facingDirection > 0 ? body.center.x + 4 : body.center.x - 118,
          body.top - 12,
          114,
          body.height + 16
        );
        const closeFoes = enemies.getChildren()
          .map((child) => child as Phaser.Physics.Arcade.Sprite)
          .filter((enemy) => {
            if (!enemy.active || Number(enemy.getData('hp')) <= 0) return false;
            if (enemy.getData('kind') === 'boss' && !isBossVulnerable(enemy, scene.time.now)) return false;
            const eBody = enemy.body as Phaser.Physics.Arcade.Body;
            return Phaser.Geom.Rectangle.Overlaps(slashRect, new Phaser.Geom.Rectangle(eBody.x, eBody.y, eBody.width, eBody.height));
          });
        const hasCloseStructure = Boolean(
          battlefield?.hasMeleeTargetInRect(slashRect) ||
          setPieces?.hasBlastGateInRect(slashRect) ||
          miniBoss?.hasInRect(slashRect)
        );
        if (closeFoes.length > 0 || hasCloseStructure) {
          scene.data.set('lastCloseSlashAt', scene.time.now);
          playCloseSlashVisual(scene, body.center.x + facingDirection * 42, body.center.y - 6, facingDirection);
          playSfx('swordSwing', { volume: 0.62, pitch: 1.25 });
          for (const foe of closeFoes) damageEnemy(scene, foe, 4, false);
          battlefield?.damagePropsInRect(slashRect, 4);
          supplyCrates?.damageRect(slashRect, 4);
          setPieces?.hitSwitchesInRect(slashRect, 4);
          if (miniBoss?.hasInRect(slashRect)) miniBoss.damage(4);
          shotsFired += 1;
          return true;
        }
      }

      if(!isXGod&&!isKai&&!isElytron&&!isShadow){
        updatePlayerVisual(scene,groundedNow,0);
        if(!isCrouching&&groundedNow&&Math.abs(body.velocity.x)<80)player.setTexture('hero_blaster_attack',1);
      }
      if(isXGod||isKai)updatePlayerVisual(scene,groundedNow,0);
      if (equipment.active==='blaster' && isXGod && !hasKaiArm() && !isCrouching && useSideScrollXGodRun && groundedNow && Math.abs(body.velocity.x) <= 18 && aim.mode==='forward') {
        // Releasing crouch and firing should use the raised barrel immediately.
        player.anims.stop();
        player.setTexture("runner_blaster-attack", useDrawnXGod ? 1 : 0);
      }
      const counterShot = Boolean(isXGod && !charged && xgodDash?.consumeCounterBonus(scene.time.now));
      const baseMuzzle = blasterMuzzle(scene);
      const rapidOffset = mode === 'rapid' ? (rapidBarrelFlip = -rapidBarrelFlip) * 5 : 0;
      const movingSocket=motionAttachment(player,'muzzle');
      const muzzleX = movingSocket?movingSocket.x+rapidOffset:aim.mode === 'up' ? body.center.x + facingDirection * 10 + rapidOffset : aim.mode === 'down' ? body.center.x + facingDirection * 12 + rapidOffset : baseMuzzle.x;
      const muzzleY = movingSocket?movingSocket.y:aim.mode === 'up' ? body.top - 10 : aim.mode === 'up-diag' ? body.top + 8 : aim.mode === 'down' || aim.mode === 'down-diag' ? body.bottom - 12 : baseMuzzle.y + rapidOffset;
      const damage=(charged?6:spec?.damage??(hasFlameSword?1:2)) + (counterShot ? 1 : 0);
      let shot:Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      const speed = (spec?.speed ?? (isXGod ? 720 : 650)) * (counterShot ? 1.18 : 1);
      for(const spread of spec?.angles??[0]){
        const finalAngle = aim.mode === 'forward' ? (facingDirection > 0 ? spread : Math.PI - spread) : aim.angle + spread;
        const customBoltTex = !charged && mode && scene.textures.exists(GUN_BOLT_TEXTURES[mode]) ? GUN_BOLT_TEXTURES[mode] : null;
        const texture = charged ? CHARGED_BOLT_TEXTURE : customBoltTex ? customBoltTex : isKai ? 'kai_fx' : 'player_ink_shot';
        const bolt=projectiles.create(muzzleX,muzzleY,texture,!charged&&!customBoltTex&&isKai?'0':undefined) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        bolt.setData('damage',damage).setData('playerShotExpiresAt',scene.time.now+(spec?.lifetime??BASE_BLASTER.lifetime))
          .setData('inkShot',true).setData('cosmeticInk',cosmeticsRef.current.ink)
          .setDepth(22).setRotation(finalAngle).setVelocity(Math.cos(finalAngle)*speed,Math.sin(finalAngle)*speed);
        if(!charged&&!customBoltTex&&isKai)bolt.setDisplaySize(42,22).play('kai_pellet');
        if(charged){
          bolt.setData('chargedShot',true).setData('chargeOriginX',muzzleX);
          if(isXGod)bolt.setData('companionPierces',3).setData('companionTargets',new Set<Phaser.Physics.Arcade.Sprite>());
        }
        else if(spec){
          if(!customBoltTex)bolt.setTint(spec.color);
          bolt.setData('gunUpgrade',mode).setData('gunDirection',facingDirection).setData('pattern','gun_'+mode);
        }
        else if(counterShot)bolt.setTint(0xfde047).setScale(1.22);
        else if(hasFlameSword)bolt.setTint(0xffb35c);
        else if(hasKaiArm())bolt.setTint(0x60eaff);
        if(cosmeticsRef.current.ink!=='classic')bolt.setTint(inkColor(cosmeticsRef.current,charged));
        (bolt.body as Phaser.Physics.Arcade.Body).setSize(charged?bolt.width*.8:isKai&&!customBoltTex?160:27,charged?bolt.height*.8:isKai&&!customBoltTex?130:13,true).setAllowGravity(false);
        if(!charged){
          if(cosmeticsRef.current.ammoMod==='icicle-shatter')bolt.setData('icicleShatter',true);
          if(stageBoost('ricochet-rounds'))bolt.setData('bonusRicochet',2).setData('bonusVelocity',{x:Math.cos(finalAngle)*speed,y:Math.sin(finalAngle)*speed}).setTint(0xffbb66);
          if(stageBoost('piercing-rounds'))bolt.setData('companionPierces',3).setData('companionTargets',new Set<Phaser.Physics.Arcade.Sprite>()).setTint(0xe8f2ff);
          if(stageBoost('chain-lightning'))bolt.setData('bonusChain',true).setTint(0xcba2ff);
        }
        if(spread===0)shot=bolt;
      }
      if (counterShot) {
        const tag = scene.add.text(body.center.x, body.top - 18, "COUNTER!", {
          fontFamily: "Gochi Hand, sans-serif", fontSize: "19px", color: "#fde047", stroke: "#181326", strokeThickness: 4
        }).setOrigin(0.5).setDepth(30);
        scene.tweens.add({ targets: tag, y: tag.y - 26, alpha: 0, duration: 420, onComplete: () => tag.destroy() });
      }

      // An enemy inside the drawn barrel must be hit before the shot spawns past it.
      const barrelPath = aim.mode === 'forward'
        ? new Phaser.Geom.Rectangle(facingDirection > 0 ? player.x + 16 : muzzleX,
            muzzleY - 8, Math.max(0, Math.abs(muzzleX - player.x) - 16), 16)
        : new Phaser.Geom.Rectangle(muzzleX - 14, muzzleY - 14, 28, 28);
      const closeTarget = enemies.getChildren().map((child) => child as Phaser.Physics.Arcade.Sprite)
        .filter((enemy) => {
          if (!enemy.active) return false;
          const target = enemy.body as Phaser.Physics.Arcade.Body;
          return Phaser.Geom.Rectangle.Overlaps(barrelPath, new Phaser.Geom.Rectangle(target.x, target.y, target.width, target.height));
        }).sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x))[0];
      const crateInBarrel=supplyCrates?.damageRect(barrelPath,damage) || battlefield?.damagePropsInRect(barrelPath,damage) || setPieces?.hitSwitchesInRect(barrelPath);
      if(crateInBarrel&&shot!.active&&!charged)shot!.destroy();
      if (closeTarget&&!crateInBarrel) {
        if(!charged&&stageBoost('piercing-rounds')&&shot!.active){
          shot!.setData('companionPierces',2);
          (shot!.getData('companionTargets') as Set<Phaser.Physics.Arcade.Sprite>).add(closeTarget);
        }else if(!charged)shot!.destroy();
        if (charged) hitChargedShot(scene,closeTarget,damage);
        else {
          const hitClose = damageEnemy(scene, closeTarget, damage, true);
          if (hitClose && cosmeticsRef.current.ink === 'snowball-rounds') spawnSnowballBurst(scene, muzzleX, muzzleY, false);
          if (hitClose && cosmeticsRef.current.ammoMod === 'icicle-shatter') spawnIcicleSplinters(scene, closeTarget, muzzleX, muzzleY, facingDirection > 0 ? 0 : Math.PI);
          if (hitClose && stageBoost('chain-lightning')) chainChestHit(scene,closeTarget,muzzleX,muzzleY);
        }
      }

      const flash = scene.add.ellipse(muzzleX, muzzleY, charged?70:mode==='fan'?46:mode==='homing'?34:28, charged?55:mode==='fan'?36:20, charged?0x9bf5ff:counterShot?0xfde047:(spec?.color??0xf4f0b3), 0.88).setDepth(21);
      scene.tweens.add({ targets: flash, scaleX: 1.55, scaleY: mode==='fan'?1.2:0.3, alpha: 0, duration: 95, onComplete: () => flash.destroy() });
      spawnShellCasing(scene, body.center.x - facingDirection * 8, muzzleY - 4, facingDirection, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (charged && cameraMotionRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        scene.cameras.main.shake(95, 0.004);
      }
      shotsFired += 1;
      combatEffects.muzzle(muzzleX,muzzleY,charged||counterShot);
      if (charged) playSfx('blasterChargeFire');
      else if (mode === 'homing') playSfx('shipMissile', { volume: 0.55, pitch: 1.15 });
      else if (mode === 'fan') playSfx('blaster', { volume: 0.58, pitch: 0.78 });
      else if (mode === 'rapid') playSfx('blaster', { volume: 0.36, pitch: 1.24 });
      else playSfx('blaster', counterShot ? { volume: 0.55, pitch: 1.2 } : {});
      return true;
    }

    function cleanupProjectiles(delta:number) {
      steerGunSeekers(projectiles,enemies,delta);
      updateUniqueProjectiles(player.scene,projectiles,latestSceneTime);
      [...projectiles.getChildren()].forEach((child) => {
        const projectile = child as Phaser.Physics.Arcade.Sprite;
        if (!projectile.active) return;
        const sourceBoss=projectile.getData('sourceBoss') as Phaser.Physics.Arcade.Sprite|undefined;
        if(sourceBoss&&!bossProjectileCanDamage(sourceBoss,latestSceneTime)){projectile.destroy();return;}
        if (projectile.active && (projectile.x < -160 || projectile.x > worldWidth + 160 || projectile.y < (cityCamera ? -1310 : -160) || projectile.y > (tunnel ? cityBottom : WORLD_HEIGHT + 160) || (projectile.getData("dinioShotExpiresAt") && latestSceneTime > projectile.getData("dinioShotExpiresAt")) || (projectile.getData("playerShotExpiresAt") && latestSceneTime > projectile.getData("playerShotExpiresAt")) || (projectile.getData("bossShotExpiresAt") && latestSceneTime > projectile.getData("bossShotExpiresAt")) || (projectile.getData("companionShotExpiresAt") && latestSceneTime > projectile.getData("companionShotExpiresAt")))) {
          projectile.destroy();
        }
      });
    }

    function updateBossHud(scene: Phaser.Scene) {
      bossGuardVisual?.clear();
      if (!bossHudText) return;
      const boss = enemies.getChildren().map((child) => child as Phaser.Physics.Arcade.Sprite).find((enemy) => enemy.active && enemy.getData("kind") === "boss");
      if (!boss || !boss.getData("engaged")) {
        bossVulnerabilityCue?.hide();
        bossHudText.setVisible(false);
        bossHudFrame?.setVisible(false);
        bossHudFill?.setVisible(false);
        return;
      }
      const config = BOSS_DEFINITIONS[boss.getData("bossId") as BossId];
      // Keep the leaping boss's face clear of the health display.
      const kilinaHud = boss.getData("bossId") === "killinas_daughter";
      const compactHud = scene.scale.displaySize.height < 500;
      bossHudText.setY(compactHud ? 96 : 56);
      bossHudFrame?.setY(compactHud ? 126 : 83);
      bossHudFill?.setY(compactHud ? 126 : 83);
      const ratio = Phaser.Math.Clamp((boss.getData("hp") as number) / (boss.getData("maxHp") as number), 0, 1);
      const state = boss.getData("attackState") as string;
      const phase = Number(boss.getData("phase") ?? 1);
      const kilinaMove = boss.getData("move");
      const kilinaOpen = isBossVulnerable(boss, scene.time.now);
      const pose = bossAttackVisual?.active && bossAttackVisual.visible ? bossAttackVisual : boss;
      bossVulnerabilityCue?.update(boss, pose, kilinaOpen, Number(boss.getData('recoverUntil')),
        Number(boss.getData('recoveryDuration') ?? bossCounterWindow(phase)), compactHud);
      updateBossGuard(scene, boss);
      const openingSeconds = Math.max(0, Math.ceil((Number(boss.getData("recoverUntil")) - scene.time.now) / 100) / 10);
      const openingIntent=`${boss.getData('counterStunned')?'STUNNED':'STALLED'} ${openingSeconds.toFixed(1)}s - ${boss.getData('counterStunned')?'ATTACK!':'HIT TO STUN!'}`;
      const kilinaIntent = kilinaOpen ? openingIntent : state === "phase" ? "GUARDED - SECOND WIND!"
        : state === "tell" || state === "attack" ? kilinaMove === "axe_dash" ? "GUARDED: AXE - JUMP!"
          : kilinaMove === "leap_slam" ? "GUARDED: SLAM - MOVE!" : phase === 2 ? "GUARDED: CANNON - MOVE!" : "GUARDED: CANNON - DUCK!" : "GUARDED";
      const intent = kilinaHud ? kilinaIntent : kilinaOpen ? openingIntent
        : state === "phase" ? phase===3?'GUARDED - FINAL ASCENSION!':"GUARDED - SECOND WIND!" : state === "tell" || state === "attack"
          ? `GUARDED: ${BOSS_MOVES[kilinaMove as string]?.hint ?? config.attackName}` : "GUARDED";
      bossHudText.setVisible(true).setText(`${phase > 1 ? `PHASE ${phase}  ·  ` : ""}${config.name}  ${Math.round(Number(boss.getData("hp")) * 10) / 10} / ${boss.getData("maxHp")}  -  ${intent}`);
      bossHudText.setColor(kilinaOpen ? "#ffdf8c" : "#d6b7ff");
      bossHudFrame?.setVisible(true);
      bossHudFill?.setVisible(true).setDisplaySize(404 * ratio, 14).setFillStyle(kilinaOpen ? 0xffdc80 : 0x9970bf);
    }

    function updatePlayerVisual(scene: Phaser.Scene, grounded: boolean, delta: number) {
      characterStride=teleportStride=runTravel.stride;
      choosePlayerVisual(scene,grounded,delta);
      const body=player.body as Phaser.Physics.Arcade.Body,now=scene.time.now;
      const nativeObscured=isNativeHero&&!['klause_body','klause_run'].includes(player.texture.key);
      const pose=heroMotion.select({hero:selectedCharacterId,equipment:equipment.active,arm:hasKaiArm(),aim:currentAimMode,
        now,delta,grounded,distance:runTravel.distance,vx:body.velocity.x,vy:body.velocity.y,facing:facingDirection,crouching:isCrouching,skidding:isSkidding,firing:now<shotRecoilUntil,reducedMotion:reducedHeroMotion.matches,
        blocked:!player.visible||isRespawning||Boolean(heroDeathVisual?.active||heroCelebration?.active||signature?.casting||playerFreeze?.active||xgodDamagePose?.active)
          ||now<attackVisualUntil||now<emberUntil||now-lastDamageAt<280||nativeObscured||Boolean(xgodDash?.isActive(now))||now<zGodDashUntil
          ||grounded&&Math.abs(body.velocity.x)<=18&&now<shotRecoilUntil&&currentAimMode==='forward'});
      if(pose){
        ensureHeroMotion(scene,pose.asset);
        if(scene.textures.exists(pose.texture))player.setTexture(pose.texture,String(pose.frame)).setOrigin(.5,pose.asset.baseline/pose.asset.cell).setAngle(0);
      }
      if (grabArt && finisher?.planted) {
        player.anims.stop();
        player.setTexture(grabArt.key, finisher.frame).setOrigin(.5, grabArt.foot / grabArt.cell)
          .setAngle(0).setFlipX(finisher.facing < 0);
      } else if (grabArt && now < meleePoseUntil && (!isXGod || grounded)) {
        player.anims.stop();
        const elapsed = now - attackStartedAt;
        const frame = isXGod
          ? attackComboStep === 1
            ? (elapsed < 45 ? 1 : elapsed < 165 ? 3 : 1)
            : attackComboStep === 2
              ? (elapsed < 45 ? 5 : elapsed < 165 ? 0 : 1)
              : (elapsed < 50 ? 5 : elapsed < 175 ? 7 : 2)
          : attackComboStep - 1;
        player.setTexture(grabArt.key, frame).setOrigin(.5, grabArt.foot / grabArt.cell)
          .setAngle(0).setFlipX(meleeDirection < 0);
      } else if (isXGod && grabArt && clinch?.enemy.active && now < clinch.until && grounded && !isCrouching
          && now >= attackVisualUntil && Math.abs(body.velocity.x) < 18 && facingDirection === clinch.direction
          && !signature?.casting && !mobility?.busy && !playerFreeze?.active) {
        player.setTexture(grabArt.key, 4).setOrigin(.5, grabArt.foot / grabArt.cell).setFlipX(facingDirection < 0);
      }
      if(!isXGod||useDrawnXGod)sizePlayerBody(player,selectedCharacterId,isCrouching);
    }

    function choosePlayerVisual(scene: Phaser.Scene, grounded: boolean, delta: number) {
      player.setFlipX(facingDirection < 0);
      const body = player.body as Phaser.Physics.Arcade.Body;
      if(isNativeHero){
        // The shared ground-travel phase also drives native fallback art.
        const pose=nativeCombat?.pose(grounded,body.velocity.x,body.velocity.y,characterStride,scene.time.now-lastDamageAt,isCrouching)??{texture:isKlause?'klause_body':'turkey_king_body',frame:0};
        player.anims.stop();player.setTexture(pose.texture,pose.frame)
          .setOrigin(.5,600/640).setFlipX((nativeCombat?.facing??facingDirection)<0).setAngle(0);
        return;
      }
      if(!isXGod){
        if(!grounded){
          if(!jumpVisualAirborne||body.velocity.y< -300&&lastAirborneVelocity>=0)jumpVisualStartedAt=scene.time.now;
          jumpVisualAirborne=true;lastAirborneVelocity=body.velocity.y;landingVisualStartedAt=-9999;
        }else if(jumpVisualAirborne){
          if(lastAirborneVelocity>180)landingVisualStartedAt=scene.time.now;
          jumpVisualAirborne=false;
        }
        if(isShadow){
          const now=scene.time.now;

          const pose=shadowKidPose({now,grounded,velocityX:body.velocity.x,velocityY:body.velocity.y,stride:characterStride,
            jumpAge:now-jumpVisualStartedAt,landingAge:now-landingVisualStartedAt,shotAge:now-lastShotAt,hurtAge:now-lastDamageAt,
            attackAge:now-attackStartedAt,attacking:now<attackVisualUntil,dashing:now<emberUntil,skidding:isSkidding,equipment:equipment.active,crouching:isCrouching});
          player.anims.stop();player.setTexture(pose.key,String(pose.frame)).setAngle(0).setOrigin(.5,352/384);
          const height=isCrouching?125:heroBodyHeight;
          body.setSize(heroBodyWidth,height,false).setOffset((player.width-heroBodyWidth)/2,352-height);
          return;
        }
        if(isElytron){
          const now=scene.time.now;

          const pose=elytronPose({now,grounded,velocityX:body.velocity.x,velocityY:body.velocity.y,stride:characterStride,
            jumpAge:now-jumpVisualStartedAt,landingAge:now-landingVisualStartedAt,shotAge:now-lastShotAt,hurtAge:now-lastDamageAt,
            attackAge:now-attackStartedAt,attacking:now<attackVisualUntil,dashing:now<emberUntil,skidding:isSkidding,equipment:equipment.active,crouching:isCrouching});
          player.anims.stop();player.setTexture(pose.key,String(pose.frame)).setAngle(0).setOrigin(.5,ELYTRON_ART.baseline/ELYTRON_ART.height);
          const height=isCrouching?150:heroBodyHeight;
          body.setSize(heroBodyWidth,height,false).setOffset((player.width-heroBodyWidth)/2,ELYTRON_ART.baseline-height);
          return;
        }
        if(!isZGod&&isCrouching){
          player.anims.stop();player.setAngle(0).setAlpha(1);
          if(scene.textures.exists('character_crouch')){
            player.setTexture('character_crouch').setOrigin(.5,isKai?KAI_ART.baseline/KAI_ART.height:480/512);
          }
          const duckHeight=isKai?75:150;
          body.setSize(heroBodyWidth,duckHeight,false).setOffset((player.width-heroBodyWidth)/2,player.originY*player.height-duckHeight);
          return;
        }
        if(isKai){
          const now=scene.time.now;

          const pose=killerKaiPose({now,grounded,velocityX:body.velocity.x,velocityY:body.velocity.y,stride:characterStride,
            jumpAge:now-jumpVisualStartedAt,landingAge:now-landingVisualStartedAt,shotAge:now-lastShotAt,hurtAge:now-lastDamageAt,
            attackAge:now-attackStartedAt,attacking:now<attackVisualUntil,dashing:now<emberUntil,skidding:isSkidding,equipment:equipment.active});
          player.anims.stop();player.setTexture(pose.key,String(pose.frame)).setAngle(0).setOrigin(.5,KAI_ART.baseline/KAI_ART.height);
          body.setSize(heroBodyWidth,heroBodyHeight,false).setOffset((player.width-heroBodyWidth)/2,KAI_ART.baseline-heroBodyHeight);
          return;
        }
        if (isZGod) {
          updateZGodVisual(scene, grounded, delta);
          return;
        }
        if(equipment.active!=='hands'&&scene.textures.exists(`hero_${equipment.active}_idle`)){
          updateEquippedHeroVisual(scene,grounded,delta);
          return;
        }
      }
      if(selectedCharacterId==='teleportation_c'){
        const now=scene.time.now;
        player.anims.stop();player.setAlpha(now<teleport.phaseUntil ? .55 : 1);
        if(now-lastDamageAt<280&&scene.textures.exists('character_hurt')){
          player.setTexture('character_hurt').setOrigin(.5,350/360).setAngle(-facingDirection*5);
          body.setSize(96,270,false).setOffset((player.width-96)/2,350-270);
          return;
        }
        if(now<teleport.phaseUntil){
          player.setTexture('teleportation_c_dash',Math.min(3,Math.floor((now-teleport.lastAt)/35))).setAngle(0);
        }else if(now<attackVisualUntil){
          const elapsed=now-attackStartedAt+(blinkStrikeVisual?65:0);
          player.setTexture('character_attack',elapsed<65?0:elapsed<125?1:elapsed<205?2:elapsed<285?3:4).setAngle(0);
        }else if(!grounded){
          const frame=now-jumpVisualStartedAt<60?0:body.velocity.y< -180?1:body.velocity.y<150?2:3;
          player.setTexture('character_jump',frame).setAngle(Phaser.Math.Clamp(body.velocity.x*.006+body.velocity.y*.002,-6,6));
        }else if(now-landingVisualStartedAt<90){
          player.setTexture('character_land').setAngle(0);
        }else if(Math.abs(body.velocity.x)>18){

          player.setTexture('character_walk',[0,1,2,3][Math.floor(teleportStride/32)%4]).setAngle(Math.sin(teleportStride/32*Math.PI)*1.2+(isSkidding?-facingDirection*4:facingDirection*1.5));
        }else{
          teleportStride=0;player.setTexture('character_idle').setAngle(Math.sin(now/300)*.45);
        }
        // Original drawings have different transparent foot margins; keep their feet on the collider.
        const pose=player.texture.key,frame=Number(player.frame.name)||0;
        const baseline=pose==='character_walk'?[344,335,341,335][frame%4]:pose==='character_attack'?[338,338,339,338,339][Math.min(frame,4)]
          :pose==='teleportation_c_dash'?[351,344,349,344][frame%4]:480;
        player.setOrigin(.5,baseline/player.height);
        body.setSize(96,270,false).setOffset((player.width-96)/2,baseline-270);
        return;
      }
      if(!isXGod){
        const now=scene.time.now;
        player.anims.stop();
        if(now-lastDamageAt<280&&scene.textures.exists('character_hurt')){
          const hurtFoot=selectedCharacterId==='nico'?329:328;
          player.setTexture('character_hurt').setOrigin(.5,hurtFoot/360).setAngle(-facingDirection*5);
          body.setSize(96,270,false).setOffset((player.width-96)/2,hurtFoot-270);
          return;
        }
        if(now<attackVisualUntil){
          const elapsed=now-attackStartedAt;
          player.setTexture('character_attack',elapsed<100?0:elapsed<215?1:2).setAngle(0);
        }else if(!grounded){
          const frame=now-jumpVisualStartedAt<60?0:body.velocity.y< -180?1:body.velocity.y<150?2:3;
          player.setTexture('character_jump',frame).setAngle(Phaser.Math.Clamp(body.velocity.x*.003,-2,2));
        }else if(now-landingVisualStartedAt<(Math.abs(body.velocity.x)>80?65:120)){
          player.setTexture('character_jump',0).setAngle(0);
        }else if(now<shotRecoilUntil&&Math.abs(body.velocity.x)<80){
          player.setTexture('character_attack',now-lastShotAt<95?1:2).setAngle(0);
        }else if(Math.abs(body.velocity.x)>18){
          const stride=selectedCharacterId==='barrett'?27:selectedCharacterId==='nico'?31:29;

          player.setTexture('character_walk',Math.floor(characterStride/stride)%8)
            .setAngle(isSkidding?-facingDirection*4:0);
        }else{
          characterStride=0;
          player.setTexture('character_idle').setAngle(Math.sin(now/(selectedCharacterId==='barrett'?380:460))*.35);
        }
        player.setOrigin(.5,480/512);
        body.setSize(96,270,false).setOffset((player.width-96)/2,210);
        return;
      }
      if (isXGod && useSideScrollXGodRun) {
        if (useDrawnXGod) {
          updateDrawnXGodVisual(scene,grounded,delta);
          return;
        }
        const prefix = playerPosePrefix();
        if(!grounded){
          // A stomp/spring replaces the falling motion immediately with a new takeoff.
          if(!jumpVisualAirborne||body.velocity.y< -300&&lastAirborneVelocity>=0)jumpVisualStartedAt=scene.time.now;
          jumpVisualAirborne=true;lastAirborneVelocity=body.velocity.y;landingVisualStartedAt=-9999;
        }else if(jumpVisualAirborne){
          if(scene.time.now-jumpVisualStartedAt>140&&lastAirborneVelocity>180)landingVisualStartedAt=scene.time.now;
          jumpVisualAirborne=false;
        }
        // Collision responds immediately; the art eases down and reverses on release.
        // Jump and attack take over immediately instead of waiting for the rise frames.
        const crouchTarget = isCrouching ? 1 : 0;
        crouchVisualProgress = !grounded || !isCrouching && (scene.time.now < attackVisualUntil || scene.time.now < shotRecoilUntil)
          ? 0 : Phaser.Math.Clamp(crouchVisualProgress + (crouchTarget ? 1 : -1) * delta / 180, 0, 1);
        if (isCrouching || crouchVisualProgress > 0) {
          player.anims.stop();
          player.setTexture(`${prefix}crouch`, Math.round(crouchVisualProgress * (prefix==='runner_'?3:5)));
        } else if (equipment.active==='blaster' && grounded && Math.abs(body.velocity.x) <= 18 && scene.time.now < shotRecoilUntil) {
          player.anims.stop();
          player.setTexture("runner_blaster-attack", Math.min(7, Math.floor((scene.time.now - lastShotAt) / 23)));
        } else if (scene.time.now < attackVisualUntil) {
          player.anims.stop();
          const elapsed = scene.time.now - attackStartedAt;
          if (hasFlameSword && scene.textures.exists("xgod_side_scroll_fire_sword_attack_v1")) {
            // Play the complete hand-drawn wind-up, slash, follow-through, and recovery.
            const frame = elapsed < 48 ? 0
              : elapsed < 104 ? 1
                : elapsed < 164 ? 2
                  : elapsed < 226 ? 3
                    : elapsed < 318 ? 4
                      : 5;
            player.setTexture("xgod_side_scroll_fire_sword_attack_v1", frame);
          } else {
            const frame = elapsed < 130 ? Math.floor(elapsed / 45) : elapsed < 275 ? 3 : Math.min(7, 4 + Math.floor((elapsed - 275) / 39));
            player.setTexture(`${prefix}attack`, frame);
          }
        } else if (!grounded) {
          player.anims.stop();
          const frame = scene.time.now-jumpVisualStartedAt<55&&body.velocity.y< -300 ? 0
            : body.velocity.y< -550 ? 1 : body.velocity.y< -110 ? 2 : body.velocity.y<110 ? 3 : body.velocity.y<450 ? 4 : 5;
          player.setTexture(`${prefix}jump`, frame);
        } else if (scene.time.now-landingVisualStartedAt<(Math.abs(body.velocity.x)>80?65:120)) {
          player.anims.stop();
          player.setTexture(`${prefix}jump`,prefix==='runner_'?5:scene.time.now-landingVisualStartedAt<60?6:7);
        } else if (Math.abs(body.velocity.x) > 18) {
          const key = hasFlameSword && scene.textures.exists("xgod_side_scroll_fire_sword_run_v1")
            ? "xgod_side_scroll_fire_sword_run_v1"
            : `${prefix}run`;
          const animation = getWalkAnimationKey(key);
          if (!scene.anims.exists(animation)) scene.anims.create({ key: animation,
            frames: scene.anims.generateFrameNumbers(key, { start: 0, end: Math.max(0,getPlatformerRunFrameCount(scene,key)-1) }),
            frameRate: key==='runner_blaster-run'?32:16, repeat: -1 });
          player.anims.play(animation, true);
          player.anims.timeScale = Phaser.Math.Clamp(Math.abs(body.velocity.x) / playFeel.runSpeed, 0.45, 1.4);
        } else {
          const key = `${prefix}idle`;
          const animation = getWalkAnimationKey(key);
          if (!scene.anims.exists(animation)) scene.anims.create({ key: animation, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: 3 }), frameRate: 6, repeat: -1 });
          player.anims.play(animation, true);
          player.anims.timeScale = 1;
        }
        return;
      }
      if (scene.time.now < attackVisualUntil && !isXGod && scene.anims.exists("platformer_player_attack")) {
        player.anims.play("platformer_player_attack", true);
      } else if (scene.time.now < attackVisualUntil && isXGod && useSideScrollXGodRun && hasFlameSword && scene.textures.exists("xgod_side_scroll_fire_sword_attack_v1")) {
        player.anims.stop();
        const attackElapsed = scene.time.now - attackStartedAt;
        // The full forward slash (frame 3) is held through the impact window.
        const attackFrame = attackElapsed < 48 ? 0
          : attackElapsed < 104 ? 1
            : attackElapsed < 164 ? 2
              : attackElapsed < 226 ? 3
                : attackElapsed < 318 ? 4
                  : 5;
        player.setTexture("xgod_side_scroll_fire_sword_attack_v1", attackFrame);
      } else if (scene.time.now < attackVisualUntil && isXGod && useSideScrollXGodRun && !hasFlameSword && scene.textures.exists("xgod_side_scroll_attack_v2")) {
        player.anims.stop();
        const attackElapsed = scene.time.now - attackStartedAt;
        const attackFrame = attackElapsed < 48 ? 0
          : attackElapsed < 96 ? 1
            : attackElapsed < 138 ? 2
              : attackElapsed < 230 ? 3
                : attackElapsed < 278 ? 4
                  : 5;
        player.setTexture("xgod_side_scroll_attack_v2", attackFrame);
      } else if (scene.time.now < attackVisualUntil && isXGod && scene.textures.exists(hasFlameSword ? "player_sword_attack" : "player_attack")) {
        player.anims.stop();
        if (hasFlameSword && scene.textures.exists("player_sword_attack")) {
          const attackFrame = Math.min(attackComboStep, Math.max(0, scene.textures.get("player_sword_attack").frameTotal - 2));
          player.setTexture("player_sword_attack", attackFrame);
        } else {
          player.setTexture("player_attack");
        }
      } else if (!grounded && isXGod && useSideScrollXGodRun && scene.textures.exists("xgod_side_scroll_jump_v1")) {
        player.anims.stop();
        const jumpFrame = body.velocity.y < -500 ? 0
          : body.velocity.y < -160 ? 1
            : body.velocity.y < 100 ? 2
              : body.velocity.y < 430 ? 3
                : 4;
        player.setTexture("xgod_side_scroll_jump_v1", jumpFrame);
      } else if (!grounded && isXGod && scene.textures.exists("player_jump")) {
        player.anims.stop();
        player.setTexture("player_jump");
      } else if (!grounded && !isXGod && scene.textures.exists("character_jump")) {
        player.anims.stop();
        player.setTexture("character_jump");
      } else if (Math.abs(body.velocity.x) > 18) {
        const walkKey = getPlayerWalkTexture(scene);
        const walkAnimKey = getWalkAnimationKey(walkKey);
        if (scene.textures.exists(walkKey) && !scene.anims.exists(walkAnimKey)) {
          const usableFrames = getPlatformerRunFrameCount(scene, walkKey);
          scene.anims.create({
            key: walkAnimKey,
            frames: scene.anims.generateFrameNumbers(walkKey, { start: 0, end: Math.max(0, usableFrames - 1) }),
            frameRate: walkKey === "xgod_side_scroll_sprint_run_v1" ? 16 : isXGod ? 12 : 10,
            repeat: -1
          });
        }
        if (player.texture.key !== walkKey) player.setTexture(walkKey);
        player.anims.play(walkAnimKey, true);
        const isSideScrollSprint = walkKey === "xgod_side_scroll_sprint_run_v1";
        player.anims.timeScale = Phaser.Math.Clamp(
          Math.abs(body.velocity.x) / playFeel.runSpeed,
          isSideScrollSprint ? 0.95 : 0.7,
          isSideScrollSprint ? 1.5 : 1.35
        );
        lastGroundedRunFrame = Number(player.frame.name) || lastGroundedRunFrame;
      } else {
        const walkKey = getPlayerWalkTexture(scene);
        // Preserve the last grounded run pose when the player releases the direction.
        // Only reset to the first frame when transitioning from a different pose.
        if (player.texture.key !== walkKey) {
          player.setTexture(walkKey);
        }
        player.anims.stop();
        player.setFrame(player.texture.key === walkKey ? lastGroundedRunFrame : 0);
      }
      // Traditional walk/jump/attack frames share a foot baseline, with wider attack cells.
      // Keep their collider on that baseline instead of resetting their movement every frame.
      if(!isXGod)body.setSize(96,270,false).setOffset((player.width-96)/2,player.height-270);
    }

    function updateDrawnXGodVisual(scene:Phaser.Scene,grounded:boolean,delta:number){
      const now=scene.time.now,body=player.body as Phaser.Physics.Arcade.Body;
      const prefix=playerPosePrefix();
      let lift = 0;
      const armCannon = hasKaiArm();
      const jumpTexture = armCannon ? 'xgod_kai_arm_jump' : prefix+'jump';
      if(!grounded){
        if(!jumpVisualAirborne||body.velocity.y< -300&&lastAirborneVelocity>=0)jumpVisualStartedAt=now;
        jumpVisualAirborne=true;lastAirborneVelocity=body.velocity.y;landingVisualStartedAt=-9999;
      }else if(jumpVisualAirborne){
        if(now-jumpVisualStartedAt>140&&lastAirborneVelocity>180)landingVisualStartedAt=now;
        jumpVisualAirborne=false;
      }
      player.anims.stop();player.setAngle(0);
      crouchVisualProgress=!grounded?0:Phaser.Math.Clamp(crouchVisualProgress+(isCrouching?1:-1)*delta/150,0,1);
      if(equipment.active==='frost'){

        const pose=xgodFrostPose({now,grounded,vy:body.velocity.y,vx:body.velocity.x,stride:characterStride,
          crouching:isCrouching,crouchProgress:crouchVisualProgress,shotAge:now-lastShotAt,jumpAge:now-jumpVisualStartedAt,
          landingAge:now-landingVisualStartedAt,skidding:isSkidding,skidAge:now-skidUntil+TURN_SKID_DURATION_MS});
        player.setTexture('hero_frost_'+pose.action,String(pose.frame)).setOrigin(.5,480/512);
        return;
      }
      if(isCrouching||crouchVisualProgress>0){
        const crouchFrame = armCannon && isCrouching
          ? Math.min(2, Math.floor(crouchVisualProgress * 3))
          : isCrouching ? (crouchVisualProgress < .5 ? 0 : 1) : 3;
        player.setTexture(armCannon ? 'xgod_kai_arm_crouch' : prefix+'crouch',crouchFrame);
      }else if(now<attackVisualUntil){
        const elapsed=now-attackStartedAt;
        if(hasFlameSword){
          const frame=elapsed<48?0:elapsed<104?1:elapsed<164?2:elapsed<226?3:elapsed<318?4:5;
          player.setTexture('xgod_side_scroll_fire_sword_attack_v1',frame);
        }else{
          const frame=elapsed<85?0:elapsed<215?1:2;
          player.setTexture(prefix+'attack',frame);
          if(!reducedHeroMotion.matches){
            player.setAngle((frame===0?-2.2:frame===1?2.4:0)*facingDirection);
            if(frame===0&&now<unarmedPunchStepUntil)lift=5;
          }
        }
      }else if(equipment.active==='blaster'&&!armCannon&&currentAimMode!=='forward'&&scene.textures.exists('runner_blaster-aim-up')){
        const shotAge = now - lastShotAt;
        const aimKey = currentAimMode==='up' ? 'runner_blaster-aim-up' : currentAimMode==='up-diag' ? 'runner_blaster-aim-up-diag' : 'runner_blaster-aim-down';
        const aimFrame = now < shotRecoilUntil ? (shotAge < 95 ? 1 : 2) : 0;
        player.setTexture(aimKey, aimFrame);
      }else if(equipment.active==='blaster'&&grounded&&Math.abs(body.velocity.x)<=18&&now<shotRecoilUntil){
        const shotAge = now - lastShotAt;
        if (armCannon) player.setTexture('xgod_kai_arm',shotAge<65?2:3);
        else player.setTexture('runner_blaster-attack',shotAge<90?1:2);
      }else if(!grounded){
        player.setTexture(jumpTexture,now-jumpVisualStartedAt<55&&body.velocity.y< -300?0:body.velocity.y< -180?1:body.velocity.y<150?2:3);
      }else if(now-landingVisualStartedAt<(Math.abs(body.velocity.x)>80?65:110)){
        player.setTexture(jumpTexture,0);
      }else if(isSkidding){
        const frame=Math.min(3,Math.floor((now-skidUntil+TURN_SKID_DURATION_MS)/50));
        player.setTexture(armCannon ? 'xgod_kai_arm' : prefix+'skid',armCannon?1:Math.max(0,frame));
      }else if(Math.abs(body.velocity.x)>18){

        const elemental = equipment.active==='ember' || equipment.active==='storm';
        const key=armCannon?'xgod_kai_arm_run':hasFlameSword?'xgod_side_scroll_fire_sword_run_v1':elemental?'runner_elemental-run':prefix+'run';
        if (key === 'runner_blaster-run' || key === 'runner_run') {
          const pose = xgodRunPose(characterStride, key === 'runner_run', reducedHeroMotion.matches);
          player.setTexture(key, pose.frame);
          lift = pose.lift;
        } else player.setTexture(key,Math.floor(characterStride/27)%8);
      }else{
        characterStride=0;
        player.setTexture(armCannon ? 'xgod_kai_arm' : prefix+'idle',armCannon ? 0 : Math.floor(now/170)%4);
      }
      player.setOrigin(.5,(480 + lift)/512);
      const height=isCrouching?160:270;
      body.setSize(96,height,false).setOffset((player.width-96)/2,480-height);
    }

    function updateZGodVisual(scene:Phaser.Scene,grounded:boolean,_delta:number){
      const now=scene.time.now,body=player.body as Phaser.Physics.Arcade.Body;
      const equipped=equipment.active!=='hands';
      const key=(action:string)=>equipped?`hero_${equipment.active}_${action}`:action==='run'?'character_walk':action==='jump'?'character_jump':action==='attack'?'character_attack':'z_idle';
      player.anims.stop();player.setAngle(0).setAlpha(1);
      if(now-lastDamageAt<280&&scene.textures.exists('z_react')){
        player.setTexture('z_react',now-lastDamageAt<140?0:1).setAngle(-facingDirection*4);
      }else if(isCrouching){
        player.setTexture(equipped?key('crouch'):'z_crouch',equipped&&equipment.active==='storm'?0:1);
      }else if(now<zGodDashUntil){
        player.setTexture(equipped?key('run'):'z_dash',equipped?Math.floor(now/32)%8:Math.min(3,Math.floor((now-zGodDashUntil+250)/65)));
      }else if(now<attackVisualUntil||equipped&&(equipment.active==='ember'&&now<emberUntil||equipment.active==='storm'&&now-lastPowerAt<300)){
        const elapsed=now-(now<attackVisualUntil?attackStartedAt:lastPowerAt);
        player.setTexture(key('attack'),elapsed<100?0:elapsed<215?1:2);
      }else if(!grounded){
        player.setTexture(key('jump'),now-jumpVisualStartedAt<60?0:body.velocity.y< -180?1:body.velocity.y<150?2:3);
      }else if(now-landingVisualStartedAt<90){
        player.setTexture(key('jump'),0);
      }else if(now<shotRecoilUntil&&Math.abs(body.velocity.x)<80){
        player.setTexture(key('attack'),now-lastShotAt<95?1:2);
      }else if(Math.abs(body.velocity.x)>18){

        player.setTexture(key('run'),Math.floor(characterStride/27)%8).setAngle(isSkidding?-facingDirection*4:0);
      }else if(!equipped&&now<zGodVictoryUntil){
        player.setTexture('z_victory',Math.floor(now/180)%2);
      }else if(!equipped&&now<zGodReactUntil){
        player.setTexture('z_react',Math.floor(now/150)%2);
      }else{
        characterStride=0;player.setTexture(key('idle'),equipped?0:Math.floor(now/220)%4);
      }
      player.setOrigin(.5,480/512);
      const height=isCrouching?135:heroBodyHeight;
      body.setSize(heroBodyWidth,height,false).setOffset((player.width-heroBodyWidth)/2,480-height);
    }

    function updateEquippedHeroVisual(scene:Phaser.Scene,grounded:boolean,_delta:number){
      const now=scene.time.now,body=player.body as Phaser.Physics.Arcade.Body;
      const prefix=`hero_${equipment.active}_`;
      const count=(action:string)=>Math.max(1,scene.textures.get(prefix+action).frameTotal-1);
      const phasing=selectedCharacterId==='teleportation_c'&&now<teleport.phaseUntil;
      player.anims.stop();player.setAlpha(phasing?.55:1).setAngle(0);
      if(now-lastDamageAt<280&&scene.textures.exists('character_hurt')){
        const hurtFoot=selectedCharacterId==='teleportation_c'?350:selectedCharacterId==='nico'?329:328;
        player.setTexture('character_hurt').setOrigin(.5,hurtFoot/360).setAngle(-facingDirection*5);
        body.setSize(96,270,false).setOffset((player.width-96)/2,hurtFoot-270);
        return;
      }
      if(phasing){
        player.setTexture(prefix+'run',Math.floor((now-teleport.lastAt)/35)%count('run'));
      }else if(now<attackVisualUntil){
        const elapsed=now-attackStartedAt+(blinkStrikeVisual?65:0);
        const frame=count('attack')===1?0:elapsed<100?0:elapsed<215?1:2;
        player.setTexture(prefix+'attack',Math.min(count('attack')-1,frame));
      }else if(equipment.active==='ember'&&now<emberUntil||equipment.active==='storm'&&now-lastPowerAt<300){
        player.setTexture(prefix+'attack',0);
      }else if(now<shotRecoilUntil&&grounded&&Math.abs(body.velocity.x)<80){
        player.setTexture(prefix+'attack',count('attack')===1?0:now-lastShotAt<95?1:2);
      }else if(!grounded){
        const frame=count('jump')===2?(body.velocity.y>100?1:0):now-jumpVisualStartedAt<60?0:body.velocity.y< -180?1:body.velocity.y<150?2:3;
        player.setTexture(prefix+'jump',frame);
      }else if(now-landingVisualStartedAt<(Math.abs(body.velocity.x)>80?65:120)){
        player.setTexture(prefix+'jump',0);
      }else if(Math.abs(body.velocity.x)>18){

        const stride=selectedCharacterId==='barrett'?27:selectedCharacterId==='nico'?31:selectedCharacterId==='teleportation_c'?32:29;
        const n=count('run'),distancePerFrame=n===4?stride*2:stride;
        player.setTexture(prefix+'run',Math.floor(characterStride/distancePerFrame)%n).setAngle(isSkidding?-facingDirection*4:0);
      }else{
        characterStride=0;player.setTexture(prefix+'idle',0).setAngle(Math.sin(now/420)*.3);
      }
      player.setOrigin(.5,480/512);
      body.setSize(96,270,false).setOffset((player.width-96)/2,210);
    }

    function crouchMuzzle(){
      const body=player.body as Phaser.Physics.Arcade.Body;
      return {x:player.x+facingDirection*60,y:body.bottom-38};
    }

    function armCannonMuzzle(scene: Phaser.Scene) {
      if (!useDrawnXGod || !hasKaiArm()) return null;
      const point = scene.cache.json.get('xgod_kai_arm_meta')?.[player.texture.key]?.[Number(player.frame.name)];
      if (!point) return null;
      return {
        x: player.x + (point[0] - 384) * player.scaleX * facingDirection,
        y: player.y + (point[1] - 480) * player.scaleY,
      };
    }

    function heroAttachment(scene:Phaser.Scene,field:'hand'|'muzzle'){
      const moving=motionAttachment(player,field);if(moving)return moving;
      if(field==='muzzle'){
        const muzzle = armCannonMuzzle(scene);
        if (muzzle) return muzzle;
      }
      if(useDrawnXGod&&equipment.active==='frost'&&player.texture.key.startsWith('hero_frost_')){
        const action=player.texture.key.slice('hero_frost_'.length);
        const point=scene.cache.json.get('xgod_frost_meta')?.actions[action]?.poses[Number(player.frame.name)]?.hand;
        if(point)return {x:player.x+(point[0]-384)*player.scaleX*facingDirection,y:player.y+(point[1]-480)*player.scaleY};
      }
      if(isXGod)return null;
      if(isKai){const body=player.body as Phaser.Physics.Arcade.Body;return {x:player.x+facingDirection*60,y:body.bottom-87};}
      const match=/^hero_(blaster|frost)_(run|jump|idle|attack|crouch)$/.exec(player.texture.key);
      if(!match)return null;
      const point=scene.cache.json.get('hero_equipment_meta')?.[selectedCharacterId]?.[match[1]]?.[match[2]]?.poses[Number(player.frame.name)]?.[field];
      if(!point)return null;
      const x=(point[0]-384)*player.scaleX*facingDirection,y=(point[1]-480)*player.scaleY;
      const angle=player.rotation;
      return {x:player.x+x*Math.cos(angle)-y*Math.sin(angle),y:player.y+x*Math.sin(angle)+y*Math.cos(angle)};
    }

    function fireShadowHole(scene:Phaser.Scene){
      const body=player.body as Phaser.Physics.Arcade.Body;
      const shot=projectiles.create(player.x+facingDirection*48,body.bottom-90,'projectile_static') as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      shot.setDisplaySize(46,46).setDepth(24).setData('damage',3).setData('shadowHole',true)
        .setData('playerShotExpiresAt',scene.time.now+1500).setVelocityX(facingDirection*480).setAngularVelocity(120);
      (shot.body as Phaser.Physics.Arcade.Body).setSize(shot.width*.65,shot.height*.65,true).setAllowGravity(false);
      shotsFired++;playSfx('teleport',{volume:.55});
    }

    function meleeTargets(reach: number, direction: number) {
      const body = player.body as Phaser.Physics.Arcade.Body;
      if (!isPlayerGrounded(body) || isCrouching) return [];
      const hit = new Phaser.Geom.Rectangle(direction > 0 ? body.center.x : body.center.x - reach, body.top - 12, reach, body.height + 16);
      return (enemies.getChildren() as Phaser.Physics.Arcade.Sprite[]).filter(enemy => {
        const target = enemy.body as Phaser.Physics.Arcade.Body;
        return enemy.active && target?.enable && enemy.getData('hp') > 0
          && !platformSeparatesPlayerAndEnemy(enemy) && !wallBetween(body.center.x, target.center.x, body.center.y)
          && Phaser.Geom.Rectangle.Overlaps(hit, new Phaser.Geom.Rectangle(target.left,target.top,target.width,target.height));
      });
    }

    function wallBetween(a: number, b: number, y: number) {
      const left = Math.min(a,b), right = Math.max(a,b);
      const blocks = (x: number, top: number, width: number, height: number) =>
        top < y && top + height > y && x < right && x + width > left;
      if (routeEncounters.some(encounter => {
        const gate = encounter.barrier();
        return gate && blocks(gate.x, gate.y, gate.w, gate.h);
      })) return true;
      return [platforms, battlefield?.propStaticGroup, setPieces?.wallColliders].some(group =>
        group?.getChildren().some(platform => {
          const body = (platform as Phaser.Physics.Arcade.Sprite).body;
          return body?.enable && !body.checkCollision.none && blocks(body.left, body.top, body.width, body.height);
        }));
    }

    function startTapMelee(scene: Phaser.Scene) {
      const now = scene.time.now;
      if (now < meleePoseUntil) return;
      if (isXGod) {
        player.setVelocityX(0);
        movementLockedUntil = now + 205;
        unarmedPunchStepUntil = -9999;
      }
      attackComboStep = now - lastAttackInputAt > 1050 ? 1 : attackComboStep % 3 + 1;
      lastAttackInputAt = lastAttackAt = attackStartedAt = now;
      meleePoseUntil = attackVisualUntil = now + 205;
      meleeDirection = facingDirection;
      if (isXGod && !reducedHeroMotion.matches && isPlayerGrounded(player.body as Phaser.Physics.Arcade.Body)) {
        showTurnSkidDust(scene, facingDirection);
      }
      const combo = attackComboStep, direction = facingDirection, startedWith = equipment.active;
      const cast = ++pendingMeleeHit;
      playSfx('punchSwing', { pitch: combo === 1 ? 1.14 : combo === 2 ? 0.96 : 0.80 });
      scene.time.delayedCall(72, () => {
        if (pendingMeleeHit !== cast || !player.active || isRespawning || isLevelClearing || lastDamageAt >= now
          || equipment.active !== startedWith || doodleSlug?.isPiloted || mobility?.busy || playerFreeze?.active || signature?.casting) return;
        const hits = resolveMelee(scene, meleeTargets(TAP_MELEE_REACH, direction), combo === 3 ? 2 : 1, combo, direction, TAP_MELEE_REACH).length;
        if (isKai) kaiMeleeHits += hits;
      });
    }

    function resolveMelee(scene: Phaser.Scene, targets: Phaser.Physics.Arcade.Sprite[], damage: number, combo: number, direction: number, reach: number) {
      const body = player.body as Phaser.Physics.Arcade.Body;
      const sorted = [...targets].sort((a,b) => Math.abs(a.x-player.x) - Math.abs(b.x-player.x));
      const canGrab = grabArt && isPlayerGrounded(body) && !doodleSlug?.isPiloted && !isCrouching;
      let launched = false, caught = false;
      return sorted.filter(enemy => {
        const target = enemy.body as Phaser.Physics.Arcade.Body;
        const gap = (target.center.x-body.center.x)*direction;
        const eligible = canGrab && !launched && canLaunchEnemy(String(enemy.getData('kind')))
          && gap > 0 && gap <= reach + target.halfWidth && (target.blocked.down || target.touching.down)
          && Math.abs(target.bottom-body.bottom) < 18 && !wallBetween(body.center.x, target.center.x, body.center.y);
        const finish = eligible && (combo === 3 || isZGod);
        const curHp = Number(enemy.getData('hp') ?? 0);
        const maxHp = Number(enemy.getData('maxHp') ?? curHp);
        // Hit 3 is the signature Grab + Screen-Throw finisher on normal/weakened foes.
        const finishBonus = finish && !isKai && !isKlause ? (curHp <= maxHp * 0.45 ? Math.max(1, curHp - damage + 0.5) : 1) : 0;
        const hit = damageEnemy(scene, enemy, damage + finishBonus, false, false, false, false, finish ? direction : 0);
        if (isXGod && eligible && hit && enemy.active && !caught && combo < 3) {
          caught = true;
          clinch = { enemy, until: scene.time.now + 560, direction };
          enemy.setVelocity(0, 0);
          enemy.anims.stop();
          enemy.setTexture(foeTexture(enemy.getData('kind')), '0').setFlipX(direction < 0);
        }
        if (eligible && hit && !enemy.active && finisher?.planted) launched = true;
        return hit;
      });
    }

    function performAttack(scene: Phaser.Scene, comboStep: number,blinkCounter=false) {
      if (equipment.active==='blaster' && (selectedCharacterId === "nico" || selectedCharacterId === "ezra")) {
        const projectile = projectiles.create(player.x + facingDirection * 44, (player.body as Phaser.Physics.Arcade.Body).center.y, "projectile_static") as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        const projectileDamage = selectedCharacterId === "nico" ? 2 + Math.min(2, comboStep - 1) : 1 + comboStep;
        projectile.setData("damage", projectileDamage).setDepth(18).setScale((selectedCharacterId === "nico" ? 0.38 : 0.32) * (1 + comboStep * 0.08)).setVelocityX(facingDirection * (selectedCharacterId === "nico" ? 540 : 430));
        projectile.body.setSize(64, 50, true);
        projectile.body.setAllowGravity(false);
        playSfx('blaster',{pitch:selectedCharacterId==='nico'?.8:1.15});
        return;
      }

      const blinkStrike=selectedCharacterId==='teleportation_c'&&blinkCounter;
      const swordReach=selectedCharacterId==='xgod'?165:150;
      const attackRange = (equipment.active==='hands'?86+comboStep*8:(hasFlameSword?swordReach:Math.max(playFeel.attackRange,swordReach)) + comboStep * 18)+(blinkStrike?45:0);
      let damage = equipment.active==='hands'?(selectedCharacterId==='barrett'?2:1)+(comboStep===3?1:0):selectedCharacterId === "xgod"
        ? (hasFlameSword ? 2 : 1) + (comboStep === 3 ? 1 : 0)
        : selectedCharacterId === "barrett"
          ? (comboStep === 3 ? 3 : 2)
          : 1 + Math.floor(comboStep / 2);
      if(hasFlameSword)damage=comboStep===3?FLAME_SWORD.finisherDamage:FLAME_SWORD.damage;
      if(blinkStrike){damage+=1;teleport.counterUntil=0;teleport.strikes++;portalBurst(scene,player.x+facingDirection*50,player.y);}
      const hitRect = new Phaser.Geom.Rectangle(
        facingDirection > 0 ? player.x - 12 : player.x - attackRange + 12,
        player.y - (isCrouching?75:142),
        attackRange,
        isCrouching?90:172
      );
      const slash = scene.add.image(player.x + facingDirection * 66, player.y - 70, hasFlameSword?'fire_blade':"projectile_static",hasFlameSword?0:undefined)
        .setDepth(22)
        .setScale((isXGod && !hasFlameSword ? 0.35 : 0.7) * facingDirection, isXGod && !hasFlameSword ? 0.35 : 0.7)
        .setAlpha(0.82);
      if(hasFlameSword)slash.setDisplaySize(65,140).setFlipX(facingDirection<0);
      let hits = 0;
      supplyCrates?.damageRect(hitRect,damage);
      battlefield?.damagePropsInRect(hitRect,damage);
      setPieces?.hitSwitchesInRect(hitRect);
      const swordTargets=new Set<Phaser.Physics.Arcade.Sprite>();
      const fistTargets = grabArt && equipment.active === 'hands' && !isKai
        ? [] as Phaser.Physics.Arcade.Sprite[] : null;
      scene.tweens.add({ targets: slash, alpha: 0, scaleX: slash.scaleX * 1.35, scaleY: 0.9, duration: 180 + comboStep * 35, onComplete: () => slash.destroy() });
      enemies.getChildren().forEach((child) => {
        const enemy = child as Phaser.Physics.Arcade.Sprite;
        const target = enemy.body as Phaser.Physics.Arcade.Body;
        const targetRect = new Phaser.Geom.Rectangle(target.left, target.top, target.width, target.height);
        if (enemy.active && !platformSeparatesPlayerAndEnemy(enemy) && Phaser.Geom.Rectangle.Overlaps(hitRect, targetRect)) {
          hits += 1;
          if(hasFlameSword)swordTargets.add(enemy);
          if (fistTargets) fistTargets.push(enemy);
          else damageEnemy(scene, enemy, damage);
        }
      });
      if (fistTargets) resolveMelee(scene, fistTargets, damage, comboStep, facingDirection, TAP_MELEE_REACH + 20);
      if(hasFlameSword){
        const body=player.body as Phaser.Physics.Arcade.Body;
        // Short heroes need the cutting edge clear of the floor, too.
        fireBlades?.launch(player.x+facingDirection*32,Math.min(body.center.y,body.bottom-54),facingDirection,swordTargets);
      }
      attackDebug = { active: true, hits, x: Math.round(hitRect.x), y: Math.round(hitRect.y), w: Math.round(hitRect.width), h: Math.round(hitRect.height) };
      scene.time.delayedCall(260, () => {
        attackDebug = { ...attackDebug, active: false };
      });
    }

    function damageEnemy(scene: Phaser.Scene, enemy: Phaser.Physics.Arcade.Sprite, damage: number, isLightShot = false, isStomp = false, isButtBomb = false, electric = false, launchDirection = 0) {
      if (!enemy.active || Number(enemy.getData("hp")) <= 0) return false;
      if (clinch?.enemy === enemy) clinch = undefined;
      const targetBody = enemy.body as Phaser.Physics.Arcade.Body;
      const isBoss = enemy.getData("kind") === "boss";
      let appliedDamage = isZGod ? Number(enemy.getData('hp')) : damage;
      if (!isBoss && !isZGod) {
        const shieldRes = resolveShieldHit(scene, enemy, player.x, {
          isLightShot,
          isStomp,
          isBlast: isButtBomb,
          isHeavyOrMelee: !isLightShot || damage >= 4
        });
        appliedDamage *= shieldRes.damageMultiplier;
      }
      if (isBoss && !isZGod) {
        const open=isBossVulnerable(enemy, scene.time.now);
        if (!open && !isButtBomb) {
          enemy.setData("guardedHits", Number(enemy.getData("guardedHits")) + 1);
          // Blocking must not spend the opening's hit cooldown or interrupt an attack.
          if (scene.time.now >= Number(enemy.getData("guardFlashUntil") ?? 0)) {
            playSfx('shield',{volume:.35,pitch:.78});
            enemy.setData("guardFlashUntil", scene.time.now + 120);
            const block = scene.add.ellipse(targetBody.center.x, targetBody.center.y, 110, 180)
              .setStrokeStyle(4, 0xd5b3ff, 0.9).setDepth(26);
            scene.tweens.add({ targets: block, alpha: 0, scale: 1.15, duration: 140, onComplete: () => block.destroy() });
          }
          return false;
        }
        // A bomb already deduplicates targets per cast, so a recent gun hit cannot eat it.
        if (!isButtBomb && scene.time.now < Number(enemy.getData("damageReadyAt"))) return false;
        if(open)appliedDamage *= enemy.getData("bossId") === "ink_behemoth" ? 2 : 1.5;
        enemy.setData("damageReadyAt", scene.time.now + 160);
        if(open)enemy.setData("openingHits", Number(enemy.getData("openingHits")) + 1);
      }
      if(isBoss&&isButtBomb)enemy.setData('buttBombHits',Number(enemy.getData('buttBombHits')??0)+1);
      const contactX = targetBody.center.x + Math.sign(player.x - targetBody.center.x) * targetBody.width * .38;
      const impact = scene.add.image(isBoss ? targetBody.center.x : contactX, targetBody.top + targetBody.height * (isBoss ? .35 : .6), "enemy_hit_impact")
        .setDepth(25).setAlpha(0.9);
      if(electric)impact.setDisplaySize(44,44).setTintFill(isElytron?0xffda39:0x8aeaff);
      else {
        const diameter = Math.min(isLightShot ? 32 : 50, targetBody.height * .42);
        impact.setDisplaySize(diameter, diameter);
      }
      if (!electric && currentLevel >= 4 && enemy.getData("kind") === "boss") impact.setTint(currentLevel === 4 ? 0xf04c86 : 0xc084fc);
      scene.tweens.add({ targets: impact, scaleX: impact.scaleX * 1.7, scaleY: impact.scaleY * 1.7, alpha: 0, duration: 170, ease: "quad.out", onComplete: () => impact.destroy() });
      const hp = Math.max(0, (enemy.getData("hp") as number) - appliedDamage);
      const isCritPop = isButtBomb || appliedDamage >= 4 || (isBoss && isBossVulnerable(enemy, scene.time.now));
      spawnDamagePop(scene, targetBody.center.x + Phaser.Math.Between(-14, 14), targetBody.top - 6, Math.max(1, Math.round(appliedDamage)), isCritPop);
      if (!isBoss && hp > 0 && appliedDamage > 0) flinches.show(enemy, isLightShot || electric, player.x);
      if(hp===0)workshopCombat?.enemyDefeated();
      combatEffects.hit(isBoss&&bossAttackVisual?.visible?bossAttackVisual:enemy,targetBody.center.x,targetBody.center.y,damage>=3||isButtBomb||electric);
      // Only the first accepted, nonlethal hit in this opening starts a stun.
      // Subsequent hits deal damage without refreshing it or cancelling attacks.
      if(isBoss&&hp>0&&isBossVulnerable(enemy,scene.time.now)&&!enemy.getData('counterStunned')){
        enemy.setData('counterStunned',true).setData('stateStartedAt',scene.time.now)
          .setData('recoveryDuration',BOSS_STUN_MS).setData('recoverUntil',scene.time.now+BOSS_STUN_MS);
        playSfx('shield',{volume:.5,pitch:.6});
      }
      // The storm and screen-wide slam own their impact sounds.
      if(!electric&&!isButtBomb)playSfx(isStomp?'stomp':isLightShot?'enemyHit':equipment.active==='sword'?'swordHit':'punchHit');
      else if(!electric&&isBoss)playSfx('enemyHit',{volume:.45});
      enemy.setData("hp", hp);
      if (enemy.getData('kind')==='lockwing') enemy.setData('wobbleUntil',scene.time.now+300);
      const baseScale = enemy.getData("baseScale") as number;
      const knockDirection = enemy.x < player.x ? -1 : 1;
      if (isBoss) {
        // Sonic-style rapid boss strobe + impact recoil sparks on Butt Bomb / Head Stomp!
        const now = scene.time.now;
        if (isButtBomb || isStomp) {
          enemy.setData("strobeStartedAt", now).setData("strobeUntil", now + 680).setData("recoilUntil", now + 280);
          const ring = scene.add
            .circle(targetBody.center.x, targetBody.top + 22, 18, 0xfef08a, 0.72)
            .setStrokeStyle(5, 0xffffff, 0.95)
            .setDepth(27);
          scene.tweens.add({
            targets: ring,
            scale: 3.1,
            alpha: 0,
            duration: 240,
            ease: "quad.out",
            onComplete: () => ring.destroy()
          });
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + (i % 2) * 0.25;
            const spark = scene.add
              .circle(targetBody.center.x, targetBody.top + 22, i % 2 === 0 ? 7 : 5, i % 2 === 0 ? 0xfde047 : 0x67e8f9, 0.95)
              .setStrokeStyle(2, 0x181326, 0.9)
              .setDepth(27);
            scene.tweens.add({
              targets: spark,
              x: spark.x + Math.cos(ang) * 78,
              y: spark.y + Math.sin(ang) * 58 - 18,
              alpha: 0,
              scale: 0.3,
              duration: 280,
              ease: "quad.out",
              onComplete: () => spark.destroy()
            });
          }
        } else {
          // Regular sword/blaster hits keep crisp 90ms armor flash
          const tint = 0xffe7a0;
          enemy.setTint(tint);
          bossAttackVisual?.setTint(tint);
          scene.time.delayedCall(90, () => {
            if (!enemy.active || scene.time.now < Number(enemy.getData("strobeUntil") ?? -9999)) return;
            enemy.clearTint();
            bossAttackVisual?.clearTint();
          });
        }
        const wasPending = Boolean(enemy.getData("phasePending"));
        if(hp>0&&enemy.getData('bossId')==='void_regent')enemy.setData('phasePending',regentPhaseForHealth(hp,Number(enemy.getData('maxHp')))>Number(enemy.getData('phase')));
        else if (hp > 0 && enemy.getData("phase") === 1 && hp <= Number(enemy.getData("maxHp")) / 2) enemy.setData("phasePending", true);
        if (!wasPending && Boolean(enemy.getData("phasePending"))) {
          bossArenaCombat?.onBossPhaseShift(enemy.x, enemy.y, Number(enemy.getData("phase") ?? 1) + 1);
        }
      } else if (isLightShot||electric) {
        enemy.setTint(electric?(isElytron?0xffda39:0x8aeaff):0xfff5b1);
        scene.time.delayedCall(85, () => { if (enemy.active) enemy.clearTint(); });
      } else {
        const stageEnemy = isStageEnemy(enemy.getData('kind'));
        clearEnemyIntent(enemy);
        if(stageEnemy)enemy.setData('nextAttackAt', scene.time.now + 500);
        enemy.setData("hurtUntil", scene.time.now + 180).setTint(0xff5b5b);
        enemy.setData("attackState", "patrol");
        enemy.setScale(baseScale * 1.14, baseScale * 0.82);
        if (enemy.active && enemy.body) {
          enemy.setVelocityX(knockDirection * (damage >= 3 ? 330 : 240));
          enemy.setVelocityY(-150);
        }
        scene.tweens.add({ targets: enemy, scaleX: baseScale, scaleY: baseScale, duration: 150, ease: "quad.out" });
        scene.time.delayedCall(180, () => { if (enemy.active) enemy.clearTint(); });
        if (!isStomp) triggerHitStop(scene, damage >= 3 ? 75 : 55);
      }
      if (hp <= 0) {
        if (isZGod && isBoss) zGodVictoryUntil=scene.time.now+2200;
        currentKills += 1;
        currentScore += isBoss ? 1500 : 150;
        if (isBoss) {
          playBossDefeat(scene, enemy);
        } else if(enemy.getData('kind')==='lockwing'){
          clearLockwingCombat(enemy,projectiles);
          playSfx('enemyDeath');
          const fallen=scene.add.sprite(enemy.x,enemy.y,'lockwing_open').setDisplaySize(enemy.displayWidth,enemy.displayHeight).setDepth(14).setData('kind','lockwing');
          enemyDeaths.add(fallen);
          enemy.destroy();
          const fallTo = fallen.y+110;
          scene.tweens.add({targets:fallen,y:fallen.y-23,angle:-12,duration:125,ease:'quad.out',onComplete:()=>{
            if(!fallen.active)return;
            scene.tweens.add({targets:fallen,y:fallTo,angle:63,alpha:0,duration:470,ease:'quad.in',onComplete:()=>{
              enemyDeaths.delete(fallen);
              fallen.destroy();
            }});
          }});
        } else {
          const deadX = enemy.x;
          const deadY = enemy.y;
          const deadKind = String(enemy.getData('kind'));
          playSfx('enemyDeath');
          clearEnemyIntent(enemy);
          if (launchDirection && finisher && grabArt && scene.textures.exists(grabArt.key)) {
            finisher.begin(enemy, player, launchDirection, reducedHeroMotion.matches, selectedCharacterId);
            const body = player.body as Phaser.Physics.Arcade.Body;
            body.setVelocityX(0);
            movementLockedUntil = scene.time.now + finisher.poseDuration;
            if (isXGod) attackVisualUntil = movementLockedUntil;
            if (nativeCombat instanceof KillerKlauseCombat) nativeCombat.cancel();
            scene.tweens.killTweensOf(enemy);
            enemy.destroy();
          } else playEnemyDefeat(scene,enemy,enemyDeaths);
          battlefield?.registerKill(deadX,deadY,deadKind,scene.time.now,playerHealth/100);
        }
        syncStats();
      }
      return true;
    }

    function playBossDefeat(scene: Phaser.Scene, enemy: Phaser.Physics.Arcade.Sprite) {
      playerFreeze?.clear();
      playSfx('bossDeath');
      regentRifts?.clear();
      const bossId = enemy.getData("bossId") as BossId;
      const bossX = enemy.x;
      const floorY = Number(enemy.getData('floorY'));
      const startY = Math.min(enemy.y, floorY);
      const facing = Number(enemy.getData('facing')) < 0 ? -1 : 1;
      bossDeathVisual = scene.add.sprite(bossX, startY, bossDeathTexture(bossId), bossId==='turkey'?10:'0')
        .setOrigin(.5, 600/640).setScale(BOSS_DEFINITIONS[bossId].scale)
        .setFlipX(BOSS_DEATH_BASE_FACING[bossId] !== facing).setDepth(14);
      const death = bossDeathVisual;
      bossDeathId = bossId;
      bossDeathStartedAt = scene.time.now;
      bossDeathStage = "recoil";
      // The attack sprite is independent of the physics enemy; both must leave combat.
      bossAttackVisual?.destroy();
      bossAttackVisual = null;
      bossTellMarker?.setVisible(false);
      bossAttackWarning?.clear();
      bossGuardVisual?.clear();
      bossHudText?.setVisible(false);
      bossVulnerabilityCue?.hide();
      bossHudFrame?.setVisible(false);
      bossHudFill?.setVisible(false);
      projectiles.getChildren().filter((child) => (child as Phaser.Physics.Arcade.Sprite).getData("enemyProjectile"))
        .forEach((child) => child.destroy());
      scene.tweens.killTweensOf(enemy);
      enemy.destroy();
      scene.cameras.main.shake(220, 0.009);
      bossArenaCombat?.triggerBossDefeatFireworks(bossX, floorY);
      // Scene-clock animation freezes with Pause. A removed physics enemy can
      // neither hit the player nor receive another score/reward during collapse.
      scene.tweens.addCounter({ from: 0, to: BOSS_DEFEAT_DURATION, duration: BOSS_DEFEAT_DURATION,
        onUpdate: tween => {
          if (!death.active) return;
          const elapsed = tween.getValue() ?? 0, pose = bossDeathPose(elapsed);
          bossDeathStage = pose.stage;
          death.setFrame(bossId==='turkey'?pose.frame===0?10:11:String(pose.frame)).setAlpha(pose.alpha)
            .setY(Phaser.Math.Linear(startY, floorY, Math.min(1, elapsed/540)));
        },
        onComplete: () => {
          death.destroy(); bossDeathVisual = null; bossDeathStage = 'finished';
          setBossArenaCamera(scene, null, false);
          finishBossDefeat(scene, bossId, bossX);
        } });
    }

    function finishBossDefeat(scene: Phaser.Scene, bossId: BossId, x: number) {
      if (bossDefeated) return;
      bossDefeated = true;
      celebrationQueue.push('victory');
      bossBarrier?.destroy();
      bossBarrier = null;
      level.pickups.filter((pickup) => pickup.requiresBossDefeat).forEach((pickup) => addPickup(scene, pickup));
      const notice = scene.add.text(x, 170, `${BOSS_DEFINITIONS[bossId].name} DEFEATED!`, {
        fontFamily: "Gochi Hand, sans-serif", fontSize: "38px", color: "#fef3c7",
        stroke: "#111827", strokeThickness: 7
      }).setOrigin(0.5).setDepth(90);
      scene.tweens.add({ targets: notice, alpha: 0, delay: 1500, duration: 500, onComplete: () => notice.destroy() });
      battlefield?.showGoArrow(scene.time.now, 3400);
      syncStats();
    }

    function drawDamageVignette(width: number, height: number) {
      if (!damageVignette) return;
      damageVignette.clear();
      const edge = 26;
      damageVignette.fillStyle(0xdc2626, 0.72);
      damageVignette.fillRect(0, 0, width, edge);
      damageVignette.fillRect(0, height - edge, width, edge);
      damageVignette.fillRect(0, edge, edge, Math.max(0, height - edge * 2));
      damageVignette.fillRect(width - edge, edge, edge, Math.max(0, height - edge * 2));
    }

    function flashDamageVignette(scene: Phaser.Scene) {
      if (!damageVignette) return;
      scene.tweens.killTweensOf(damageVignette);
      damageVignette.setAlpha(0.42);
      scene.tweens.add({
        targets: damageVignette,
        alpha: 0,
        duration: 280,
        ease: "quad.out"
      });
    }

    function spawnDamagePop(scene: Phaser.Scene, x: number, y: number, amount: number, crit: boolean) {
      if (activeDamagePops >= 10) return;
      activeDamagePops += 1;
      const pop = scene.add
        .text(x, y, crit ? `-${amount}!` : `-${amount}`, {
          fontFamily: "Gochi Hand, sans-serif",
          fontSize: crit ? "26px" : "20px",
          color: crit ? "#fde047" : "#fff7ed",
          stroke: crit ? "#7f1d1d" : "#181326",
          strokeThickness: crit ? 6 : 4
        })
        .setOrigin(0.5)
        .setDepth(28)
        .setScale(crit ? 1.2 : 1);
      scene.tweens.add({
        targets: pop,
        y: y - (crit ? 42 : 28),
        scaleX: 1,
        scaleY: 1,
        alpha: 0,
        duration: crit ? 520 : 400,
        ease: "quad.out",
        onComplete: () => {
          activeDamagePops = Math.max(0, activeDamagePops - 1);
          pop.destroy();
        }
      });
    }

    function triggerHitStop(scene: Phaser.Scene, duration: number) {
      if (hitStopActive) return;
      hitStopActive = true;
      scene.physics.world.pause();
      scene.time.delayedCall(duration, () => {
        scene.physics.world.resume();
        hitStopActive = false;
      });
    }

    function handlePlayerEnemyOverlap(scene: Phaser.Scene, enemy: Phaser.Physics.Arcade.Sprite) {
      if(signature?.invulnerable||workshopCombat?.isSnowProtected(scene.time.now)||xgodDash?.isInvulnerable(scene.time.now)||doodleSlug?.isEjectInvulnerable(scene.time.now)||scene.time.now<bossBounceInvulnUntil)return;
      if(doodleSlug?.isPiloted){doodleSlug.absorbHit(scene.time.now);return;}
      if(mobility?.contact(enemy, canStomp(enemy))) return;
      if(selectedCharacterId==='teleportation_c'&&scene.time.now<teleport.phaseUntil)return;
      if(emberRemaining>0&&equipment.active==='ember'&&enemy.active&&enemy.getData('kind')!=='boss'){
        if(!emberTargets.has(enemy)){emberTargets.add(enemy);if(damageEnemy(scene,enemy,EMBER_DASH.damage,true))powerHits++;}
        return;
      }
      if (platformSeparatesPlayerAndEnemy(enemy)) return;
      const body = player.body as Phaser.Physics.Arcade.Body;
      const kind = enemy.getData("kind") as EnemyKind;
      const isBoss = kind === "boss";
      // Sprite origins and deliberately compact Arcade bodies do not share a center.
      // Give a descending player a small contact window at the enemy's visible head.
      if (canStomp(enemy)) {
        // In run mode, a clean downward head stomp always removes normal enemies.
        stompEnemy(scene, enemy);
        return;
      }
      if(isBoss&&!bossCanDamage(enemy,scene.time.now))return;
      if (isZGod) { damagePlayer(scene,0,false); return; }
      const attackState = enemy.getData("attackState") as string;
      const bossConfig = isBoss ? BOSS_DEFINITIONS[enemy.getData("bossId") as BossId] : null;
      if (holdingEnemy(enemy, scene.time.now)) return;
      if (isBoss && scene.time.now < (enemy.getData("hurtUntil") as number)) return;
      if (scene.time.now - lastDamageAt < 850) return;
      const livesBeforeContact = playerLives;
      const contactDamage = isBoss
        ? attackState === "recover" ? 4 : attackState === "attack"
          && (bossConfig?.attackStyle === "rush" || ['void_crash',"dragon_lunge", "cinder_bound", "shadow_dash", "witch_step"].includes(enemy.getData("move"))) ? 16 : 8
        : kind === "giant" ? 18 : 12;
      damagePlayer(scene, contactDamage, false, isBoss?enemy:undefined);
      if (playerLives !== livesBeforeContact) return;
      const knockDirection = player.x < enemy.x ? -1 : 1;
      body.setVelocity(knockDirection * 280, -240);
      movementLockedUntil = scene.time.now + 180;
    }

    function tryHeadStomp(scene: Phaser.Scene) {
      const body = player.body as Phaser.Physics.Arcade.Body;
      if (body.velocity.y <= 0) return false;

      const target = enemies.getChildren()
        .map((child) => child as Phaser.Physics.Arcade.Sprite)
        .find((enemy) => {
          return canStomp(enemy);
        });

      if (!target) return false;
      stompEnemy(scene, target);
      return true;
    }

    function canStomp(enemy: Phaser.Physics.Arcade.Sprite) {
      if (!enemy.active) return false;
      const body = player.body as Phaser.Physics.Arcade.Body;
      const target = enemy.body as Phaser.Physics.Arcade.Body;
      return body.velocity.y > 0 && body.right > target.left + 3 && body.left < target.right - 3
        && body.prev.y + body.height <= target.top + 16 && body.bottom >= target.top - 4
        && !platformSeparatesPlayerAndEnemy(enemy);
    }

    function platformSeparatesPlayerAndEnemy(enemy: Phaser.Physics.Arcade.Sprite) {
      const body = player.body as Phaser.Physics.Arcade.Body;
      const target = enemy.body as Phaser.Physics.Arcade.Body;
      // A walker beneath a thin roof must not hurt (or be stomped by) its rider.
      return platforms.getChildren().some(child => {
        const b = child.body as Phaser.Physics.Arcade.StaticBody | undefined;
        return Boolean(b?.enable && body.bottom <= b.y + 4 && target.top >= b.y - 12
          && target.center.y >= b.y + b.height && body.right > b.x + 2 && body.left < b.x + b.width - 2);
      });
    }

    function stompEnemy(scene: Phaser.Scene, enemy: Phaser.Physics.Arcade.Sprite) {
      if (!enemy.active) return;
      const body = player.body as Phaser.Physics.Arcade.Body;
      const isBoss = enemy.getData("kind") === "boss";
      const touch = readVirtualControls();
      const boosted = !isBoss && (jumpKey.isDown || jumpAltKey.isDown || Boolean(touch.jump || touch.up));
      const targetBody = enemy.body as Phaser.Physics.Arcade.Body;
      const contactX = targetBody.center.x;
      const contactY = targetBody.top;
      if (!isBoss) {
        const flatten = scene.add.sprite(enemy.x, targetBody.bottom, enemy.texture.key, enemy.frame.name)
          .setOrigin(enemy.originX, enemy.originY).setDepth(13).setFlipX(enemy.flipX)
          .setScale(enemy.scaleX * 1.15, enemy.scaleY * 0.24);
        scene.tweens.add({ targets: flatten, alpha: 0, scaleX: flatten.scaleX * 1.12,
          duration: 170, onComplete: () => flatten.destroy() });
      }
      const damaged = damageEnemy(scene, enemy, isBoss ? 4 : Number(enemy.getData("hp")), false, true);
      lastGroundedAt = jumpBufferedAt = -9999;
      body.blocked.down = body.touching.down = false;
      lastStompSpeed = isBoss ? 485 : boosted ? STOMP_BOOST_SPEED : STOMP_HOP_SPEED;
      if (isBoss) {
        const dx = body.center.x - targetBody.center.x;
        const pushDir = Math.abs(dx) > 10 ? Math.sign(dx) : -facingDirection;
        body.setVelocity(pushDir * 245, -lastStompSpeed);
        bossBounceInvulnUntil = Math.max(bossBounceInvulnUntil, scene.time.now + 380);
        movementLockedUntil = Math.max(movementLockedUntil, scene.time.now + 150);
      } else {
        body.setVelocityY(-lastStompSpeed);
      }
      airLaunchKind = isBoss ? "boss-stomp" : "stomp";
      lastStompAt = scene.time.now;
      lastStompBoosted = boosted;
      stompCount += 1;
      stompChain = isBoss ? 0 : stompChain + 1;
      bestStompChain = Math.max(bestStompChain, stompChain);
      const points = isBoss ? damaged ? 50 : 0 : Math.min(1600, 200 * 2 ** (Math.min(stompChain, 4) - 1));
      // Normal defeats already award 150; the bounce bonus makes totals 200/400/800/1600.
      currentScore += isBoss ? points : points - 150;
      if (!isBoss) {
        const pop = scene.add.text(contactX, contactY - 30, `${stompChain > 1 ? `${stompChain} STOMPS! ` : boosted ? "HIGH BOUNCE! " : "BOUNCE! "}+${points}`, {
          fontFamily: "Gochi Hand, sans-serif", fontSize: stompChain > 1 ? "28px" : "22px",
          color: stompChain > 1 ? "#ffe1a0" : "#d7f5a2", stroke: "#253326", strokeThickness: 4
        }).setOrigin(0.5).setDepth(27);
        scene.tweens.add({ targets: pop, y: pop.y - 40, alpha: 0, duration: 650, onComplete: () => pop.destroy() });
        if (boosted) stompHint?.setVisible(false);
      }
      syncStats();
    }

    function resetNormalEnemyAttacks(now:number) {
      // A checkpoint retry starts a fresh readable encounter, without old aim lines or volleys.
      [...enemies.getChildren()].forEach(child=>{
        const enemy=child as Phaser.Physics.Arcade.Sprite;
        if(!enemy.active||!enemy.body||!Object.hasOwn(ENEMY_MOTION,enemy.getData('kind')))return;
        clearEnemyIntent(enemy);
        enemy.setData('attackState','patrol').setData('nextAttackAt',now+1600).clearTint();
        enemy.setVelocity(0,0);
      });
      [...projectiles.getChildren()].filter(child=>child.active&&Object.hasOwn(ENEMY_MOTION,child.getData('sourceKind')??'')).forEach(child=>child.destroy());
    }

    function damagePlayer(scene: Phaser.Scene, damage: number, forceRespawn: boolean, sourceBoss?:Phaser.Physics.Arcade.Sprite, sourceProjectile=false) {
      if(isRespawning||isLevelClearing)return;
      if(isKlause&&initialKlauseInvincible)return;
      if(heroCelebration?.active&&!forceRespawn)return;
      if(forceRespawn&&(heroCelebration?.active||celebrationQueue.length)){
        heroCelebration?.cancel();celebrationQueue.length=0;player.setVisible(true);
      }
      if(!forceRespawn&&sourceBoss&&!(sourceProjectile?bossProjectileCanDamage(sourceBoss,scene.time.now):bossCanDamage(sourceBoss,scene.time.now)))return;
      if(!forceRespawn&&sourceBoss&&playerFreeze?.protected)return;
      if(!forceRespawn&&signature?.invulnerable)return;
      if(!forceRespawn&&workshopCombat?.isSnowProtected(scene.time.now))return;
      if(!forceRespawn&&xgodDash?.isInvulnerable(scene.time.now))return;
      if(!forceRespawn&&doodleSlug?.isEjectInvulnerable(scene.time.now))return;
      if(!forceRespawn&&doodleSlug?.absorbHit(scene.time.now))return;
      if(forceRespawn&&doodleSlug?.isPiloted){doodleSlug.eject(facingDirection,scene.time.now);}
      const now = scene.time.now;
      if (isZGod) {
        if (forceRespawn) {
          resetGroundObstacles();
          resetNormalEnemyAttacks(now);
          isCrouching=false;zGodDashUntil=-9999;movementLockedUntil=-9999;
          jumpVisualAirborne=false;landingVisualStartedAt=-9999;
          if(!isXGod||useDrawnXGod)sizePlayerBody(player,selectedCharacterId,false);
      placePlayerOnPlatform(checkpoint.x,checkpoint.y);
          setBossArenaCamera(scene,null,false);
          zGodReactUntil=now+350;
          playSfx('teleport');
        } else if (now >= zGodReactReadyAt) {
          zGodReactReadyAt=now+750;zGodReactUntil=now+280;
          playSfx('shield',{volume:.25,pitch:1.3});
        }
        return;
      }
      if(!forceRespawn&&selectedCharacterId==='teleportation_c'&&now<teleport.phaseUntil)return;
      if (now - lastDamageAt < 850) return;
      const safeDamage = Number.isFinite(damage) && damage > 0 ? damage : 0;
      if (safeDamage === 0) return;
      equipmentAttackQueuedAt = -9999;
      lastDamageAt = now;
      finisher?.cancelPose();
      clinch = undefined;
      closeAttack.cancel();
      pendingMeleeHit++;
      meleePoseUntil = -9999;
      stompChain = 0;
      if (inkShieldReady && !forceRespawn) {
        inkShieldReady = false;
        playSfx('shield');
        if (cosmeticsRef.current.shieldMod === 'snowglobe-barrier') shatterSnowglobeBarrier(scene);
        syncStats();
        return;
      }
      playerHealth = Math.max(0, playerHealth - safeDamage);
      signature?.cancel();
      mobility?.cancel();
      playSfx(forceRespawn||playerHealth<=0?'playerDeath':'playerHit');
      const previousPower=equipment.active;
      equipment=hitPowerup(equipment,forceRespawn||playerHealth<=0);
      hasFlameSword=equipment.active==='sword';swordDurability=hasFlameSword?equipment.hits:0;
      stopEmber();movementLockedUntil=-9999;attackVisualUntil=shotRecoilUntil=-9999;powerAura?.clear();
      if(previousPower!=='hands')showCompanionJoinNotice(scene,equipment.active==='hands'?isKai?'POWERUP LOST · ARM CANNON READY':'POWERUP LOST · FISTS READY':`${hasKaiArm()?'KAI BLASTER ARM':POWERUPS[equipment.active].name.toUpperCase()} · ${equipment.hits} HITS LEFT`,equipment.active==='hands'?'#ffe8b6':'#ffc3a5');
      const useXGodSideScrollPoses = isXGod && useSideScrollXGodRun;
      if (useXGodSideScrollPoses) showXGodDamagePose(scene);
      else {
        player.setTint(0xff7777);
        scene.time.delayedCall(160, () => player?.clearTint());
      }
      flashDamageVignette(scene);
      if (cameraMotionRef.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        scene.cameras.main.shake(forceRespawn || playerHealth <= 0 ? 190 : 115, forceRespawn || playerHealth <= 0 ? 0.0085 : 0.0055);
      }
      if (!forceRespawn && playerHealth > 0) {
        triggerHitStop(scene, 35);
        if (sourceProjectile) {
          const pBody = player.body as Phaser.Physics.Arcade.Body;
          pBody.setVelocity(-facingDirection * 190, Math.min(pBody.velocity.y, -170));
        }
      }
      if (forceRespawn || playerHealth <= 0) {
        if (!bossDeathVisual?.active) setBossArenaCamera(scene, null, false);
        playerFreeze?.clear();
        resetTeleport(teleport);blinkQueuedAt=recallQueuedAt=-9999;allyReturnAt=allyClock;allyAssistAt=allyClock+1200;allyAssistNonce++;allyAssistKind='none';
        // Lost equipment stays lost; nearby supply pickups become available on the retry.
        powerStations.forEach(p=>{if(p.nextAt)p.nextAt=now+800;});
        resetNormalEnemyAttacks(now);
        resetRooftopRush(scene);
        resetGroundObstacles();
        jumpVisualAirborne=false;landingVisualStartedAt=-9999;
        springJumpUntil = -9999;
        if (playerHealth <= 0) {
          playerLives = Math.max(0, playerLives - 1);
          stageDeaths += 1;
        }
        // Every checkpoint retry is a fresh health pool, including nonfatal
        // fall resets. Carrying the remaining fall HP creates one-hit loops.
        playerHealth = 100;
        if(!isXGod || useDrawnXGod){
          showHeroDeath(scene);
          syncStats({isDying:true,isGameOver:false});
          return;
        }
        if (playerLives <= 0) {
          if (useXGodSideScrollPoses) showXGodDeathPose(scene);
          syncStats({ isGameOver: true });
          return;
        }
        if (useXGodSideScrollPoses) showXGodDeathPose(scene);
        else placePlayerOnPlatform(checkpoint.x, checkpoint.y);
      }
      syncStats();
    }

    function showXGodDamagePose(scene: Phaser.Scene) {
      xgodDamagePose?.destroy();
      xgodDeathPose?.destroy();
      xgodDeathPose = null;
      player.setVisible(false);
      if (useDrawnXGod) {
        const frost=equipment.active==='frost',key=frost?'xgod_frost_hurt':'xgod_drawn_hurt';
        if(!scene.anims.exists(key))scene.anims.create({key,frames:frost?[0,1,2,3].map(frame=>({key:'hero_frost_hurt',frame:String(frame)})):scene.anims.generateFrameNumbers('runner_damage',{start:0,end:3}),frameRate:14,repeat:0});
        xgodDamagePose = scene.add.sprite(player.x,(player.body as Phaser.Physics.Arcade.Body).bottom,frost?'hero_frost_hurt':'runner_damage',frost?'0':0)
          .setOrigin(.5,480/512).setScale(player.scaleX,player.scaleY).setFlipX(facingDirection<0).setDepth(24).play(key);
      } else {
        xgodDamagePose = scene.add.image(player.x, (player.body as Phaser.Physics.Arcade.Body).bottom, "xgod_damage_pose")
          .setOrigin(0.5, 0.94).setDisplaySize(176, 176).setFlipX(facingDirection < 0).setDepth(24);
      }
      const pose = xgodDamagePose;
      if(useDrawnXGod&&xgodDamagePose)sizeCharacter(xgodDamagePose as Phaser.GameObjects.Sprite,selectedCharacterId);
      scene.time.delayedCall(useDrawnXGod?300:250, () => {
        if (xgodDamagePose !== pose) return;
        pose.destroy();
        xgodDamagePose = null;
        if (!isRespawning && player?.active) player.setVisible(true);
      });
    }

    function showHeroDeath(scene:Phaser.Scene){
      if(heroDeathVisual?.active)return;
      xgodDamagePose?.destroy();xgodDamagePose=null;
      isRespawning=true;heroDeathStartedAt=scene.time.now;
      const body=player.body as Phaser.Physics.Arcade.Body;
      const feet=Math.min(body.bottom,SCREEN_HEIGHT-28);
      body.setVelocity(0,0);body.enable=false;
      player.anims.stop();player.setVisible(false).setAlpha(1).clearTint();
      powerAura.clear();playerHealth=0;
      const deathKey=isElytron?'elytron_reactions':isKai?'kai_reactions':scene.textures.exists('hero_death')?'hero_death':'z_react';
      const isFallbackZGod=deathKey==='z_react';
      if(!scene.anims.exists('hero_collapse'))scene.anims.create({key:'hero_collapse',frames:isElytron?[8,9,10,11].map(frame=>({key:'elytron_reactions',frame:String(frame)})):isKai?[4,5,6,7].map(frame=>({key:'kai_reactions',frame:String(frame)})):isFallbackZGod?scene.anims.generateFrameNumbers('z_react',{start:0,end:1}):scene.anims.generateFrameNumbers('hero_death',{start:isKlause?8:0,end:isKlause?11:3}),frameRate:5,repeat:0});
      heroDeathVisual=scene.add.sprite(player.x,feet,deathKey,isElytron?'8':isKai?'4':isKlause?8:0).setOrigin(.5,isNativeHero?600/640:isShadow?352/384:isKai?KAI_ART.baseline/KAI_ART.height:480/512)
        .setScale(player.scaleX,player.scaleY).setFlipX(facingDirection<0).setDepth(25).play('hero_collapse');
      sizeCharacter(heroDeathVisual,selectedCharacterId,'death');
      const death=heroDeathVisual;
      scene.time.delayedCall(1100,()=>{
        if(heroDeathVisual!==death||!player?.active)return;
        death.anims.stop();death.setFrame(isElytron?'11':isKai?'7':isKlause?11:isFallbackZGod?1:3);
        if(playerLives<=0){
          isRespawning=false;isLevelClearing=true;
          syncStats({isDying:false,isGameOver:true});
          return;
        }
        death.destroy();heroDeathVisual=null;
        body.enable=true;playerHealth=100;
        player.setVisible(true).setAlpha(1).clearTint();
        if(!isXGod||useDrawnXGod)sizePlayerBody(player,selectedCharacterId,false);
      placePlayerOnPlatform(checkpoint.x,checkpoint.y);
        isRespawning=false;lastGroundedAt=scene.time.now;lastDamageAt=scene.time.now;
        updatePlayerVisual(scene,true,0);
        syncStats({isDying:false,isGameOver:false});
      });
    }

    function showXGodDeathPose(scene: Phaser.Scene) {
      isRespawning = true;
      xgodDamagePose?.destroy();
      xgodDamagePose = null;
      xgodDeathPose?.destroy();
      const body = player.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(0, 0);
      body.enable = false;
      player.setVisible(false);
      xgodDeathPose = scene.add.image(player.x, body.bottom, "xgod_death_pose")
        .setOrigin(0.5, 0.85).setDisplaySize(220, 220).setFlipX(facingDirection < 0).setDepth(25);
      const pose = xgodDeathPose;
      if (playerLives <= 0) {
        isLevelClearing = true;
        return;
      }
      scene.time.delayedCall(620, () => {
        if (xgodDeathPose !== pose || !player?.active) return;
        pose.destroy();
        xgodDeathPose = null;
        body.enable = true;
        player.setVisible(true);
        if(!isXGod||useDrawnXGod)sizePlayerBody(player,selectedCharacterId,false);
      placePlayerOnPlatform(checkpoint.x, checkpoint.y);
        isRespawning = false;
        lastGroundedAt = scene.time.now;
        lastDamageAt = scene.time.now;
      });
    }

    function collectPickup(scene: Phaser.Scene, pickup: Phaser.Physics.Arcade.Sprite) {
      if (!pickup.active) return;
      if(heroCelebration?.active)return;
      const kind = pickup.getData("kind") as PickupKind;
      if(isNativeHero&&!['coin','heart','rush_star'].includes(kind))return;
      // Do not immediately overwrite Kai's gift with the ordinary blaster at
      // the Graveyard entrance; it remains available after the arm is lost.
      if(kind==='blaster' && hasKaiArm())return;
      if(pickup.getData('gunStation')){
        if(equipment.active!=='blaster'||!pickup.body?.enable)return;
        const station=gunStations.find(p=>p.sprite===pickup)!;
        equipment=upgradeGun(equipment,station.mode);
        station.sprite.disableBody(true,true);station.label.setVisible(false);station.nextAt=scene.time.now+12000;
        currentScore+=pickup.getData('collectedOnce')?0:150;pickup.setData('collectedOnce',true);
        playSfx('powerup');battlefield?.popupCallout(player.x,player.y-68,GUN_CALLOUTS[station.mode],'#'+GUN_UPGRADES[station.mode].color.toString(16));showCompanionJoinNotice(scene,GUN_UPGRADES[station.mode].name.toUpperCase(),'#'+GUN_UPGRADES[station.mode].color.toString(16));syncStats();return;
      }
      if(pickup.getData('powerStation')){
        const station=powerStations.find(p=>p.sprite===pickup)!;
        if(!pickup.body?.enable)return;
        station.sprite.disableBody(true,true);station.label.setVisible(false);station.nextAt=scene.time.now+12000;
        currentScore+=station.sprite.getData('collectedOnce')?0:150;station.sprite.setData('collectedOnce',true);
        applyEquipment(scene,station.kind,station.blasterStyle);return;
      }
      if(kind==='coin'){
        const id=pickup.getData('gemId') as string|undefined;
        if(id&&collectedGems.has(id)){pickup.destroy();return;}
        if(id)collectedGems.add(id);
      }
      pickup.destroy();
      if(kind!=='power')playSfx(kind==='coin'||kind==='rush_star'?'pickup':kind==='shield'?'shield':'powerup');
      currentScore += pointValueForPickup(kind);
      if (kind === "rush_star" && level.rooftopRush && rushState !== "complete") {
        if (rushState === "ready") {
          rushState = "active";
          rushEndsAt = scene.time.now + level.rooftopRush.durationMs;
        }
        rushCollected += 1;
        const pop = scene.add.text(pickup.x, pickup.y - 24, `${rushCollected}/${level.rooftopRush.stars.length}`, {
          fontFamily: "Gochi Hand, sans-serif", fontSize: "23px", color: "#fbd3f6", stroke: "#332334", strokeThickness: 4
        }).setOrigin(0.5).setDepth(24);
        scene.tweens.add({ targets: pop, y: pop.y - 28, alpha: 0, duration: 500, onComplete: () => pop.destroy() });
        if (rushCollected === level.rooftopRush.stars.length) {
          rushState = "complete";
          currentScore += 1200;
          if(!isNativeHero)shieldUnlocked = inkShieldReady = true;
          playerHealth = Math.min(100, playerHealth + 15);
          rushHud?.setText("ROOFTOP RUSH!  +1200 + SHIELD").setColor("#d7f5a2").setVisible(true);
          rushNoticeUntil = scene.time.now + 2600;
        }
      }
      if (kind === "coin") currentSouls += 1;
      if (kind === "heart") playerHealth = Math.min(100, playerHealth + 30);
      if (kind === "power") {
        characterPowerUnlocked = true;
        applyEquipment(scene,'sword');
        if (isXGod) {
          swordUnlocked = true;
          hasFlameSword = true;
          swordDurability = equipment.hits;
        }
      }
      if (kind === "shield") {
        shieldUnlocked = true;
        inkShieldReady = true;
      }
      if (kind === "gravity") {
        gravityCoreUnlocked = true;
        gravityCoreCharges = 3;
      }
      if (kind === "dinio") {
        dinioUnlocked = true;
        hasDinio = true;
        spawnDinioCompanion(scene);
        const notice = scene.add.text(player.x, player.y - 105, "DINIO JOINED!", {
          fontFamily: "Gochi Hand, sans-serif", fontSize: "28px", color: "#ff8ac8",
          stroke: "#37112e", strokeThickness: 6
        }).setOrigin(0.5).setDepth(90);
        scene.tweens.add({ targets: notice, y: notice.y - 35, alpha: 0, duration: 1100, onComplete: () => notice.destroy() });
      }
      if (kind === "doghost") {
        doghostUnlocked = true;
        hasDoghost = true;
        spawnDoghostCompanion(scene);
        showCompanionJoinNotice(scene, "DOGHOST JOINED!", "#f8fafc");
      }
      if (kind === "teleportation_c") {
        teleportationCUnlocked = true;
        hasTeleportationC = selectedCharacterId!=='teleportation_c';
        if(!hasTeleportationC)teleport.readyAt=scene.time.now;
        spawnTeleportationCCompanion(scene);
        showCompanionJoinNotice(scene, hasTeleportationC?"TELEPORTATION C JOINED!":"PORTAL CORE READY!", "#c4b5fd");
      }
      syncStats();
    }

    function showCompanionJoinNotice(scene: Phaser.Scene, message: string, color: string) {
      const notice = scene.add.text(player.x, player.y - 105, message, {
        fontFamily: "Gochi Hand, sans-serif", fontSize: "28px", color,
        stroke: "#171329", strokeThickness: 6
      }).setOrigin(0.5).setDepth(90);
      scene.tweens.add({ targets: notice, y: notice.y - 35, alpha: 0, duration: 1100, onComplete: () => notice.destroy() });
      return notice;
    }

    function activateCheckpoint(flag: Phaser.Physics.Arcade.Sprite) {
      if(routeEncounters.some(encounter=>encounter.read().locked))return;
      const index = flag.getData("index") as number;
      if (index <= checkpointIndex) return;
      checkpointIndex = index;
      checkpoint = { x: flag.x, y: getPlatformStandY(flag.x) ?? flag.y - 30 };
      flag.setTint(0x34d399);
      currentScore += 200;
      syncStats();
    }

    function clearLevel(scene: Phaser.Scene) {
      if (isLevelClearing) return;
      if (!bossDefeated) return;
      if(heroCelebration?.active||celebrationQueue.length)return;
      if (currentLevel===1 && !isNativeHero && !swordUnlocked) {
        applyEquipment(scene, 'sword');
        if (celebrationQueue.length) return;
      }
      isLevelClearing = true;
      isGateRunout = true;
      // The runout takes over from any attack or turn animation at the gate.
      attackVisualUntil=shotRecoilUntil=lastShotAt=lastAttackAt=-9999;
      isSkidding=false;
      currentScore += 900;
      if(currentLevel===1)characterPowerUnlocked=true;
      scene.add.text(viewport.width / 2, 210, currentLevel >= MAX_LEVEL ? "UNIVERSE SAVED!" : "LEVEL CLEAR!", {
        fontFamily: "Gochi Hand, sans-serif",
        fontSize: "60px",
        color: "#fef3c7",
        stroke: "#111827",
        strokeThickness: 8
      }).setOrigin(0.5).setScrollFactor(0).setDepth(90);
      scene.time.delayedCall(900, () => {
        if (currentLevel >= MAX_LEVEL) {
          syncStats({ isVictory: true });
        } else {
          syncStats({
            level: currentLevel + 1,
            health: playerHealth,
            isGameOver: false,
            isVictory: false
          });
        }
      });
    }

    function renderGameToText() {
      const body = player?.body as Phaser.Physics.Arcade.Body | undefined;
      const activeEnemies = enemies
        ? enemies.getChildren().map((child) => child as Phaser.Physics.Arcade.Sprite).filter((enemy) => enemy.active).map((enemy) => ({
          kind: enemy.getData("kind"),
          name: enemy.getData('kind')==='walker'?GRUNT_THEMES[currentLevel].name:enemyDisplayName(currentLevel,enemy.getData('kind')),
          texture: enemy.texture.key,
          flinching: flinches.has(enemy),
          velocityY: Math.round((enemy.body as Phaser.Physics.Arcade.Body).velocity.y),
          warningVisible: Boolean(enemy.getData('tellVisual')?.active),
          frozenRemainingMs:Math.max(0,Number(enemy.getData('frozenUntil')??0)-latestSceneTime),
          stunnedRemainingMs:Math.max(0,Number(enemy.getData('specialStunUntil')??0)-latestSceneTime),
          attackDirection: enemy.getData('attackDirection')??null,
          targetY: enemy.getData('targetY')??null,
          bounceLane: Boolean(enemy.getData("bounceLane")),
          bossId: enemy.getData("bossId") ?? null,
          x: Math.round(enemy.x),
          y: Math.round(enemy.y),
          velocityX: Math.round((enemy.body as Phaser.Physics.Arcade.Body).velocity.x),
          hp: enemy.getData("hp"),
          routeEncounter: enemy.getData("routeEncounter") ?? null,
          maxHp: enemy.getData("maxHp"),
          phase: enemy.getData("phase") ?? null,
          phasePending:Boolean(enemy.getData('phasePending')),
          phaseCount:enemy.getData('bossId')==='void_regent'?3:enemy.getData('kind')==='boss'?2:null,
          attackState: enemy.getData("attackState"),
          stateElapsedMs: enemy.getData("stateStartedAt") != null ? Math.max(0, Math.round(latestSceneTime - Number(enemy.getData("stateStartedAt")))) : 0,
          move: enemy.getData("move") ?? null,
          facing: enemy.getData("facing") ?? null,
          targetX: enemy.getData("targetX") != null ? Math.round(enemy.getData("targetX")) : null,
          startX:enemy.getData('startX')??null,
          vulnerable: enemy.getData("kind") === "boss" && isBossVulnerable(enemy, latestSceneTime),
          counterStunned:enemy.getData('attackState')==='recover'&&Boolean(enemy.getData('counterStunned')),
          recoveryRemainingMs: enemy.getData("kind") === "boss" && isBossVulnerable(enemy, latestSceneTime)
            ? Math.max(0, Math.round(Number(enemy.getData("recoverUntil")) - latestSceneTime)) : 0,
          recoveryDurationMs: enemy.getData("kind") === "boss"
            ? Number(enemy.getData("recoveryDuration") ?? bossCounterWindow(Number(enemy.getData('phase')))) : null,
          buttBombHits:enemy.getData("buttBombHits")??0,
          strobing:(enemy.scene?.time?.now??0)<Number(enemy.getData("strobeUntil")??-9999),
          guardedHits: enemy.getData("guardedHits") ?? null,
          openingHits: enemy.getData("openingHits") ?? null,
          attacksCompleted: enemy.getData("attacksCompleted") ?? null,
          shotsInBurst: enemy.getData("shotsInBurst") ?? null,
          followUp: enemy.getData("followUp") ?? null,
          visualFrame: enemy.getData("kind") === "boss" && bossAttackVisual?.visible ? Number(bossAttackVisual.frame.name) : Number(enemy.frame.name),
          visualTexture:enemy.getData('kind')==='boss'&&bossAttackVisual?.visible?bossAttackVisual.texture.key:enemy.texture.key,
          visualFlipX: enemy.getData("kind") === "boss" && bossAttackVisual?.visible ? bossAttackVisual.flipX : enemy.flipX,
          coreOpen: enemy.getData("bossId") === "ink_behemoth" && isBossVulnerable(enemy, latestSceneTime),
          floorY: enemy.getData("floorY") ?? null,
          markedXs: enemy.getData("markedXs") ?? null,
          teleported: enemy.getData("move") === "blink_burst" && Boolean(enemy.getData("landingFired")),
          teleportsThisMove:enemy.getData('teleportsThisMove')??0,
          teleportsCompleted:enemy.getData('teleportsCompleted')??0,
          lastTeleportElapsed:enemy.getData('lastTeleportElapsed')??null,
          arrivalSafeRemainingMs:Math.max(0,Number(enemy.getData('arrivalSafeUntil')??0)-latestSceneTime),
          engaged:Boolean(enemy.getData('engaged')),
          returnX:enemy.getData('returnX')??null,
          flightLeg:enemy.getData('flightLeg')??null,
          gustPushes:enemy.getData('gustPushes')??0,
          canDamage:enemy.getData('kind')==='boss'?bossCanDamage(enemy,latestSceneTime):true,
          attackName: enemy.getData("kind") === "boss" ? enemy.getData("move")
            : isRestoredEnemy(enemy.getData('kind')) ? enemy.getData('move') : null,
          left: enemy.getData("left"),
          right: enemy.getData("right"),
          bodyBottom: Math.round((enemy.body as Phaser.Physics.Arcade.Body).bottom),
          bodyWidth: Math.round((enemy.body as Phaser.Physics.Arcade.Body).width),
          bodyHeight: Math.round((enemy.body as Phaser.Physics.Arcade.Body).height),
          supportY: enemy.getData("supportY") ?? null,
          grounded: (enemy.body as Phaser.Physics.Arcade.Body).blocked.down || (enemy.body as Phaser.Physics.Arcade.Body).touching.down,
          bodyTop: Math.round((enemy.body as Phaser.Physics.Arcade.Body).top)
        }))
        : [];
      const activePickups = pickups
        ? pickups.getChildren().map((child) => child as Phaser.Physics.Arcade.Sprite).filter((pickup) => pickup.active).map((pickup) => ({
          kind: pickup.getData("kind"),
          texture:pickup.texture.key,frame:pickup.frame.name,
          gemId:pickup.getData('gemId')??null,
          bounceReward: Boolean(pickup.getData("bounceReward")),
          x: Math.round(pickup.x),
          y: Math.round(pickup.y)
        }))
        : [];
      const activeProjectiles = projectiles
        ? projectiles.getChildren().map((child) => child as Phaser.Physics.Arcade.Sprite).filter((projectile) => projectile.active).map((projectile) => ({
          x: Math.round(projectile.x),
          y: Math.round(projectile.y),
          enemyProjectile: Boolean(projectile.getData("enemyProjectile")),
          sourceKind:projectile.getData('sourceKind')??null,
          width:Math.round(projectile.displayWidth),height:Math.round(projectile.displayHeight),
          sourceBoss:projectile.getData('sourceBoss')?.getData('bossId')??null,
          companion:projectile.getData('companion')??null,
          armed: Boolean((projectile.body as Phaser.Physics.Arcade.Body).enable),
          returned: Boolean(projectile.getData('returned')),
          bounces: projectile.getData('bounces')??0,
          quakeWave: Boolean(projectile.getData("quakeWave")),
          pattern: projectile.getData("pattern") ?? null,
          gunUpgrade:projectile.getData("gunUpgrade")??null,
          bossMove: projectile.getData("bossMove") ?? null,
          velocityX: Math.round((projectile.body as Phaser.Physics.Arcade.Body).velocity.x),
          velocityY: Math.round((projectile.body as Phaser.Physics.Arcade.Body).velocity.y),
          bonusRicochet:projectile.getData("bonusRicochet")??0,bonusChain:Boolean(projectile.getData("bonusChain")),bonusPierces:projectile.getData("companionPierces")??1,
          playerShot: Boolean(projectile.getData("playerShotExpiresAt")),
          frostShot: Boolean(projectile.getData('frostShot')),
          shatterShard: Boolean(projectile.getData('shatterShard')),
          icicleShatter: Boolean(projectile.getData('icicleShatter')),
          chargedShot: Boolean(projectile.getData('chargedShot')),
          fireBlade: Boolean(projectile.getData('fireBlade')),
          texture:projectile.texture.key,frame:projectile.frame.name,
          cosmeticInk:projectile.getData('cosmeticInk')??null,tint:projectile.tintTopLeft,
          fireBladeAge:projectile.getData('fireBladeAge')??null,
          fireBladeTravel:projectile.getData('fireBlade')?Math.round(Math.abs(projectile.x-Number(projectile.getData('fireBladeStart')))):null,
          damage: projectile.getData("damage") ?? null
        }))
        : [];

      return JSON.stringify({
        coordinateSystem: "origin=(0,0) top-left; +x moves right; +y moves down; platformer gravity pulls +y",
        cameraMotion: footfallCamera?.read() ?? null,
        combatEffects:combatEffects?.read()??null,
        wardrobe:wardrobe?.read()??null,
        workshopCombat:{...workshopCombat?.read(),special:equippedSpecial(cosmeticsRef.current,selectedCharacterId),icicleSplinters,snowglobeShatters,grenade:cosmeticsRef.current.grenade,ammoMod:cosmeticsRef.current.ammoMod,shieldMod:cosmeticsRef.current.shieldMod},
        engine: "platformer",
        viewport: {...viewport},
        mode: isPausedRef.current ? "paused" : isLevelClearing ? "transition" : "platforming",
        seasonalTheme:seasonalTheme??null,
        playerFreeze:playerFreeze?.read()??null,
        autumnLeafCount:autumnLeaves?.count??0,
        special: isNativeHero?nativeCombat?.read()??null:signature?.read() ?? null,
        turkeyKing:isTurkeyKing?nativeCombat?.read()??null:null,
        killerKlause:isKlause?nativeCombat?.read()??null:null,
        autoRun: isAutoRun,
        level: currentLevel,
        chapter: level.chapter,
        section: level.title,
        failedAssets: Array.from(failedAssetKeys),
        selectedCharacter: {
          id: selectedCharacterId,
          name: selectedCharacter.name,
          rewardName: selectedCharacter.rewardName,
          rewardUnlocked: characterPowerUnlocked,
          standingHeight:CHARACTER_SIZES[selectedCharacterId].target,
          spriteArt: isKlause?'christmas-v1':isNativeHero?'turkey-king-v3':isShadow?'shadow-kid-v1':isElytron?'elytron-v1':isKai?'killer-kai-v1':isXGod ? useDrawnXGod ? 'drawn-v1' : 'previous' : null,
          invincible: isZGod || isKlause && initialKlauseInvincible,
          oneHitPower: isZGod,
          starComet: isZGod ? signature?.read() ?? null : null
        },
        player: player ? {
          x: Math.round(player.x),
          y: Math.round(player.y),
          velocityX: Math.round(body?.velocity.x ?? 0),
          velocityY: Math.round(body?.velocity.y ?? 0),
          grounded: Boolean(body && isPlayerGrounded(body)),
          crouching: isCrouching,
          crouchVisualProgress: Math.round(crouchVisualProgress * 100) / 100,
          bodyHeight: Math.round(body?.height ?? 0),
          visualScale:player.scaleY,
          visibleHeight:params.get('capture')==='1'?visibleCharacterHeight(player):undefined,
          facing: facingDirection === 1 ? "right" : "left",
          rangedTool: isKai&&(equipment.active==='blaster'||equipment.active==='hands')||hasKaiArm()?'plasma_arm_cannon':equipment.active==='blaster'?'ink_marker_blaster':equipment.active==='frost'?'frost_gauntlet':null,
          texture: player.texture.key,
          frame: player.frame.name,
          visible: player.visible,
          health: playerHealth,
          lives: playerLives,
          bodyBottom: Math.round(body?.bottom ?? 0)
        } : null,
        xgodPose: xgodDeathPose?.active ? "death" : xgodDamagePose?.active ? "damage" : isRespawning ? "respawning" : "normal",
        xgodDamageTexture:xgodDamagePose?.texture.key??null,
        heroDeath: !isXGod || useDrawnXGod ? {active:Boolean(heroDeathVisual?.active),frame:heroDeathVisual?.active?Number(heroDeathVisual.frame.name):null,
          elapsedMs:heroDeathVisual?.active?Math.max(0,(gameRef.current?.scene.getScene('PlatformerScene').time.now??latestSceneTime)-heroDeathStartedAt):0,
          final:playerLives<=0,respawning:isRespawning} : null,
        weapon: { primary: isKlause?'present_launcher':isNativeHero?'royal_staff':equipment.active, kaiArm: hasKaiArm(), shotsFired, chargeMs:Math.round(blasterChargeMs), chargeReady:blasterChargeMs>=BLASTER_CHARGE_MS,fireBlades:fireBlades?.read()??null },
        equipment:{...equipment,name:hasKaiArm()?'Kai Blaster Arm':isKai&&equipment.active==='hands'?'Arm Cannon':POWERUPS[equipment.active].name,maxHits:3,uses:powerUses,hitsLanded:powerHits,clearedBolts,
          cooldownRemainingMs:Math.max(0,(equipment.active==='blaster'?stageGunInterval(equipment.gunUpgrade):POWERUPS[equipment.active].cooldown)-(latestSceneTime-Math.max(lastShotAt,lastAttackAt))),emberActive:latestSceneTime<emberUntil,
          emberRemainingMs:Math.max(0,emberUntil-latestSceneTime),emberSpeed:EMBER_DASH.speed,emberDurationMs:EMBER_DASH.duration,emberJets:emberJets?.read()??null},
        gunUpgradeStations:gunStations.map(p=>({mode:p.mode,x:p.x,y:p.y,available:p.sprite.visible,rechargeMs:Math.max(0,p.nextAt-latestSceneTime)})),
        powerStations:powerStations.map(p=>({kind:p.kind,blasterStyle:p.blasterStyle,x:p.x,y:p.y,texture:p.sprite.texture.key,frame:p.sprite.frame.name,available:p.sprite.visible,rechargeMs:Math.max(0,p.nextAt-latestSceneTime)})),
        bossDefeated,
        routeEncounters: routeEncounters.map(encounter=>encounter.read()),
        completedEncounters: [...completedEncounters],
        supplyCrates:supplyCrates?.read()??[],
        battlefield:battlefield?.read()??null,
        setPieces:setPieces?.read()??null,
        miniBoss:miniBoss?.read()??null,
        bossArenaCombat:bossArenaCombat?.read()??null,
        doodleSlug:doodleSlug?.read()??null,
        aimMode:currentAimMode,
        controlHint:controlHints?.read()??null,
        campaignFinisher: finisher?.read() ?? null,
        holdingEnemy: Boolean(clinch?.enemy.active && player.scene.time.now < clinch.until),
        kaiMeleeHits,
        heroMotion:heroMotion.read(),
        runTravel:{stride:Math.round(runTravel.stride*100)/100,distance:Math.round(runTravel.distance*100)/100},
        chestLooks:chestLooks?.read(),
        chestBoosts:initialChestBoosts?.level===currentLevel?initialChestBoosts.active:[],
        xgodDash:xgodDash?.read(latestSceneTime)??null,
        celebration:{...heroCelebration?.read(),queue:[...celebrationQueue],swordClaimed:swordPresentationSeen,inputLocked:Boolean(heroCelebration?.active)},
        bossAttackVisualVisible: Boolean(bossAttackVisual?.active && bossAttackVisual.visible),
        enemyDeaths:[...enemyDeaths].filter(s=>s.active).map(s=>({kind:s.getData('kind'),texture:s.texture.key,frame:s.frame.name,alpha:s.alpha})),
        bossDeath: { bossId: bossDeathId, stage: bossDeathStage, visible: Boolean(bossDeathVisual?.active && bossDeathVisual.visible), texture: bossDeathVisual?.active ? bossDeathVisual.texture.key : null,
          frame: bossDeathVisual?.active ? Number(bossDeathVisual.frame.name) : null, elapsedMs: bossDeathId ? Math.max(0, latestSceneTime-bossDeathStartedAt) : 0 },
      attack: {
          ...attackDebug,
          resolution:attackResolution,
          combo: attackComboStep,
          visualActive: latestSceneTime < attackVisualUntil,
          visualElapsed: Math.max(0, Math.round(latestSceneTime - attackStartedAt)),
        sideScrollVariant: useSideScrollXGodRun
      },
      movement: {
        xgodMobility: useDrawnXGod ? mobility?.read() ?? null : null,
        zgodMobility: isZGod ? mobility?.read() ?? null : null,
        heroMobility: mobility?.read() ?? null,
        turnSkidActive: isSkidding,
        skidTimeRemainingMs: Math.max(0, Math.round(skidUntil - latestSceneTime)),
        turnSkidsTriggered: turnSkidCount,
        lastTurnSkidStartSpeed,
        airLaunchKind, stompChain, bestStompChain, stompCount, lastStompBoosted, lastStompSpeed,
        jumpPose:isXGod&&useSideScrollXGodRun&&player?.texture.key.endsWith('-jump')
          ? ['takeoff','rise','tuck','apex','unfold','reach','land','settle'][Number(player.frame.name)]??null:null,
        landingVisualActive:latestSceneTime-landingVisualStartedAt<120
      },
        checkpoint: { index: checkpointIndex, x: Math.round(checkpoint.x), y: Math.round(checkpoint.y) },
        checkpointFlags:checkpoints.getChildren().map(child=>{const flag=child as Phaser.Physics.Arcade.Sprite;return {index:flag.getData('index'),x:flag.x,groundY:flag.y,width:flag.displayWidth,height:flag.displayHeight,visualBottom:flag.y,active:Number(flag.getData('index'))<=checkpointIndex};}),
        progress: {
          score: currentScore,
          souls: currentSouls,
          monstersDefeated: currentKills,
          levelEndX: level.endX
        },
        powerups: {
          swordUnlocked,
          hasFlameSword,
          swordDurability,
          shieldUnlocked,
          inkShieldReady,
          characterPowerUnlocked,
          gravityCoreUnlocked,
          gravityCoreCharges
        },
        dinio: { unlocked: dinioUnlocked, active: hasDinio, shots:dinioShots,hits:dinioHits,grounded:dinioStride.grounded,velocityX:Math.round(dinioStride.vx),warps:dinioStride.warps,frame:dinioCompanion?.frame.name,attacking:latestSceneTime<dinioAttackUntil, x: dinioCompanion?.active ? Math.round(dinioCompanion.x) : null, y: dinioCompanion?.active ? Math.round(dinioCompanion.y) : null },
        doghost: { unlocked: doghostUnlocked, active: hasDoghost,shots:doghostShots,hits:doghostHits,frame:doghostCompanion?.frame.name,attacking:latestSceneTime<doghostAttackUntil, x: doghostCompanion?.active ? Math.round(doghostCompanion.x) : null, y: doghostCompanion?.active ? Math.round(doghostCompanion.y) : null },
        teleportationC: { unlocked: teleportationCUnlocked, active: hasTeleportationC, x: teleportationCCompanion?.active ? Math.round(teleportationCCompanion.x) : null, y: teleportationCCompanion?.active ? Math.round(teleportationCCompanion.y) : null,
          assist:allyAssistKind,intercepts:allyIntercepts,strikes:allyStrikes,cooldownRemainingMs:Math.max(0,allyAssistAt-allyClock),mode:allyMode,frame:teleportationCCompanion?.frame.name,texture:teleportationCCompanion?.texture.key,flipX:teleportationCCompanion?.flipX },
        teleport:selectedCharacterId==='teleportation_c'?{...teleport,phaseActive:latestSceneTime<teleport.phaseUntil,counterReady:latestSceneTime<teleport.counterUntil,cooldownRemainingMs:Math.max(0,teleport.readyAt-latestSceneTime),stride:teleportStride}:null,
        enemies: activeEnemies,
        movingPlatforms: lifts.map(({ plan, body }, index) => ({
          id: index, x: Math.round(body.x), y: Math.round(body.y), width: plan.w,
          axis:plan.axis??'y',minX:plan.x-(plan.axis==='x'?plan.travel:0),maxX:plan.x+(plan.axis==='x'?plan.travel:0),
          minY: plan.y - (plan.axis==='x'?0:plan.travel), maxY: plan.y + (plan.axis==='x'?0:plan.travel),
          velocityX:Math.round(body.velocity.x),velocityY: Math.round(body.velocity.y)
        })),
        crumblingPlatforms:crumbleLedges.map(({plan,state,body})=>({...plan,...state,solid:body.enable})),
        timedVents:vents.map(({plan,phase,body})=>({...plan,phase,active:body.enable})),
        platformRoute:platformRoute?.read()??null,
        terrain:{platforms:level.platforms,hazards:level.hazards,checkpoints:level.checkpoints,obstacleStart:level.obstacleStart??null},
        springPads: springPads.map(({ plan, launches, readyAt }) => ({
          x: plan.x, y: plan.y, width: plan.width, launches, ready: latestSceneTime >= readyAt
        })),
        rooftopRush: level.rooftopRush ? {
          state: rushState, collected: rushCollected, total: level.rooftopRush.stars.length,
          remainingMs: rushState === "active" ? Math.max(0, Math.round(rushEndsAt - latestSceneTime)) : 0,
          reward: "+1200 points and ink shield"
        } : null,
        pickups: activePickups,
        projectiles: activeProjectiles,
        regentRiftEffects:regentRifts?.count??0,
        bossArenaCamera: { locked: bossArenaCameraLocked, left: Math.round(sceneCameraLeft()), width: viewport.width,
          minX: bossArenaBounds?.left??null, maxX: bossArenaBounds?.right??null },
        bossCues: { warningVisible: Boolean(bossAttackWarning?.commandBuffer.length), statusVisible: Boolean(bossGuardVisual?.commandBuffer.length),
          vulnerability: bossVulnerabilityCue?.read() ?? null },
        touchControls: window.__unknownUniverseTouchControls ?? {}
      });
    }

    function sceneCameraLeft() {
      return gameRef.current?.scene.getScene("PlatformerScene").cameras.main.scrollX ?? 0;
    }

    const queueSpecial=()=>{
      if(!isPausedRef.current&&!isRespawning&&!isLevelClearing&&!heroCelebration?.active){
        specialQueuedAt=performance.now();
        specialUsedForHint=true;
      }
    };
    window.addEventListener('unknown-universe:special',queueSpecial);
    const queueJump = () => {
      if(playerFreeze?.active&&!isPausedRef.current)freezeTapQueued=true;
      if(!isPausedRef.current&&!isRespawning&&!isLevelClearing&&!heroCelebration?.active) jumpQueuedAt=performance.now();
    };
    const queueDown = () => {
      if(!isPausedRef.current&&!isRespawning&&!isLevelClearing&&!heroCelebration?.active) downQueuedAt=performance.now();
    };
    const queueEquipmentAttack=()=>{
      if(playerFreeze?.active&&!isPausedRef.current)freezeTapQueued=true;
      if(!isPausedRef.current&&!isRespawning&&!isLevelClearing&&!heroCelebration?.active){
        if(isNativeHero&&readVirtualControls().shoot)turkeyThrowQueuedAt=performance.now();
        else equipmentAttackQueuedAt=performance.now();
      }
    };
    window.addEventListener('unknown-universe:jump',queueJump);
    window.addEventListener('unknown-universe:down',queueDown);
    window.addEventListener('unknown-universe:attack',queueEquipmentAttack);
    const handlePause=(event:KeyboardEvent)=>{
      if(event.code==='KeyX'&&!event.repeat)queueSpecial();
      if(isNativeHero&&event.code==='KeyC'&&!event.repeat&&!isPausedRef.current)turkeyThrowQueuedAt=performance.now();
      if(!event.repeat&&(event.code==='Space'||event.code==='KeyC'&&!isNativeHero))queueEquipmentAttack();
      if(!event.repeat && (event.code==='KeyZ'||event.code==='ArrowUp')) queueJump();
      if(!event.repeat && (event.code==='KeyS'||event.code==='ArrowDown')) queueDown();
      if(selectedCharacterId==='teleportation_c'&&!event.repeat&&!isPausedRef.current&&!isRespawning&&!isLevelClearing&&!heroCelebration?.active){
        if(event.code==='KeyX')blinkQueuedAt=performance.now();
        if(event.code==='KeyR')recallQueuedAt=performance.now();
      }
      if((event.code==='KeyP'||event.code==='Escape')&&!event.repeat){event.preventDefault();onTogglePauseRef.current();}
    };
    window.addEventListener('keydown',handlePause);
    let cancelled = false;
    let unwatchViewport: (() => void) | undefined;
    const bootFrame = requestAnimationFrame(() => {
      if (cancelled || !gameContainerRef.current) return;
      gameRef.current = new Phaser.Game(config);
      unwatchViewport = watchGameViewport(gameRef.current, gameContainerRef.current, next => {
        const changed=viewport.width!==next.width || viewport.height!==next.height;
        if (changed) finisher?.clear();
        viewport=next;
        autumnLeaves?.resize(next.width);
        const scene=gameRef.current?.scene.getScene('PlatformerScene');
        const camera=scene?.cameras?.main;
        if(!camera)return;
        camera.setSize(next.width,next.height);
        layoutDistantPanoramas();
        routeEncounters.forEach(encounter=>encounter.resize(next.width,Math.min(gameContainerRef.current!.clientWidth/next.width,gameContainerRef.current!.clientHeight/next.height)));
        battlefield?.resize(next.width);
        doodleSlug?.resize(next.width);
        drawDamageVignette(next.width,SCREEN_HEIGHT);
        powerHud?.setX(next.width-next.safeRight);
        teleportHud?.setX(next.width-next.safeRight);
        rushHud?.setX(next.width-Math.max(24,next.safeRight));
        levelTitle?.setX(Math.max(28,next.safeLeft));
        bossHudFrame?.setX(next.width/2);
        bossHudFill?.setX(next.width/2-202);
        bossHudText?.setX(next.width/2);
        if(changed&&bossArenaCameraLocked&&bossArenaCenterX!==null){
          camera.panEffect.reset();camera.centerOn(bossArenaCenterX,SCREEN_HEIGHT/2);
        }
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(bootFrame);
      unwatchViewport?.();
      window.removeEventListener('keydown',handlePause);
      window.removeEventListener('unknown-universe:special',queueSpecial);
      window.removeEventListener('unknown-universe:jump',queueJump);
      window.removeEventListener('unknown-universe:down',queueDown);
      window.removeEventListener('unknown-universe:attack',queueEquipmentAttack);
      window.render_game_to_text = () => JSON.stringify({
        coordinateSystem: "origin=(0,0) top-left; +x moves right; +y moves down; platformer gravity pulls +y",
        engine: "platformer",
        viewport: {...viewport},
        mode: "remounting",
        level: currentLevel,
        chapter: level.chapter,
        section: level.title,
        failedAssets: Array.from(failedAssetKeys),
        selectedCharacter: {
          id: selectedCharacterId,
          name: selectedCharacter.name,
          rewardName: selectedCharacter.rewardName,
          rewardUnlocked: characterPowerUnlocked
        },
        player: null,
        checkpoint: { index: checkpointIndex, x: Math.round(checkpoint.x), y: Math.round(checkpoint.y) },
        progress: {
          score: currentScore,
          souls: currentSouls,
          monstersDefeated: currentKills,
          levelEndX: level.endX
        },
        powerups: {
          swordUnlocked,
          hasFlameSword,
          swordDurability,
          shieldUnlocked,
          inkShieldReady,
          characterPowerUnlocked,
          gravityCoreUnlocked,
          gravityCoreCharges
        },
        enemies: [],
        pickups: [],
        touchControls: window.__unknownUniverseTouchControls ?? {}
      });
      window.advanceTime = async (ms: number) => {
        await new Promise((resolve) => window.setTimeout(resolve, ms));
      };
      window.__unknownPlatformerForceFall = undefined;
      window.__unknownPlatformerDamagePlayer = undefined;
      window.__unknownPlatformerSetPlayerPosition = undefined;
      window.__unknownPlatformerCollectPickup = undefined;
      window.__unknownPlatformerSetLoadoutForTest = undefined;
      window.__unknownPlatformerSpecialTest = undefined;
      window.__unknownPlatformerEnemyTest = undefined;
      window.__unknownPlatformerPrepareGateTest = undefined;
      window.__unknownPlatformerBossRulesTest = undefined;
      autumnLeaves?.destroy();autumnLeaves=null;
      playerFreeze?.destroy();playerFreeze=null;
      routeEncounters.forEach(encounter=>encounter.destroy());routeEncounters=[];
      supplyCrates?.destroy();supplyCrates=null;
      battlefield?.destroy();battlefield=null;
      setPieces?.destroy();setPieces=null;
      miniBoss?.destroy();miniBoss=null;
      bossArenaCombat?.destroy();bossArenaCombat=null;
      doodleSlug?.destroy();doodleSlug=null;
      controlHints?.destroy();controlHints=null;
      finisher?.clear();
      damageVignette?.destroy();damageVignette=null;
      shieldOverlay?.destroy();shieldOverlay=null;
      enemyDeaths.forEach(sprite=>sprite.destroy());enemyDeaths.clear();
      signature?.destroy();signature=null;nativeCombat?.destroy();nativeCombat=null;christmasSnow?.destroy();christmasSnow=null;
      mobility?.destroy();mobility=null;
      flinches.clear();
      footfallCamera?.destroy();
      combatEffects?.destroy();
      wardrobe?.destroy();
      bossVulnerabilityCue?.destroy();bossVulnerabilityCue=null;
      heroCelebration?.destroy();heroCelebration=null;celebrationQueue.length=0;
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, [
    currentLevel,
    seasonalTheme,
    difficulty,
    selectedCharacterId,
    playerSprite
  ]);

  return <div ref={gameContainerRef} className="unknown-universe-game h-full w-full" />;
};

export default PlatformerGameEngine;
