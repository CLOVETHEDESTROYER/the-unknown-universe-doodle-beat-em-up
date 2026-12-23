import {
  getFighterDef,
  type FighterClipName,
  type FighterDefinition,
  type FighterId,
  type FighterMoveDef,
  type MoveId,
} from './fighterRoster';
import { challengeDummyInput, challengeOpponent, createPracticeChallenge, recordChallengeHit, recordChallengeMove, recordChallengeSlide, type PracticeChallenge, type PracticeChallengeId } from './fighterChallenges';

export const STAGE_MIN_X = -6.2;
export const STAGE_MAX_X = 6.2;
export const MAX_FIGHTER_SEPARATION = 9.0;
export const ROUND_TIME_SECONDS = 99;
export const ROUNDS_TO_WIN = 2;

export interface FighterInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  lp: boolean;
  hp: boolean;
  hk: boolean;
  special: boolean;
  superBtn: boolean;
  block?: boolean;
}

export const EMPTY_INPUT: FighterInput = {
  left: false,
  right: false,
  up: false,
  down: false,
  lp: false,
  hp: false,
  hk: false,
  special: false,
  superBtn: false,
  block: false,
};

export type FighterActionState =
  | 'idle'
  | 'walk_fwd'
  | 'walk_back'
  | 'crouch'
  | 'jump'
  | 'dash_fwd'
  | 'dash_back'
  | 'attack'
  | 'throw_whiff'
  | 'throwing'
  | 'being_thrown'
  | 'block'
  | 'hitstun'
  | 'knockdown'
  | 'victory'
  | 'ko';

export interface FighterProjectile {
  id: number;
  ownerSlot: 0 | 1;
  x: number;
  y: number;
  vx: number;
  launchX: number;
  radius: number;
  color: string;
  coreColor: string;
  damage: number;
  chipDamage: number;
  hitstunFrames: number;
  blockstunFrames: number;
  hitstopFrames: number;
  pushback: number;
  launchVy: number;
  knockdown: boolean;
  hitsRemaining: number;
  hitCooldown: number;
  lifeFrames: number;
  isSuper: boolean;
}

export interface FighterVfxEvent {
  id: number;
  kind:
    | 'hit'
    | 'heavy_hit'
    | 'block'
    | 'clash'
    | 'throw_tech'
    | 'super_flash'
    | 'ko'
    | 'fireball_cast'
    | 'uppercut_aura'
    | 'ground_bounce';
  x: number;
  y: number;
  color: string;
  createdTick: number;
  lifeFrames: number;
  slot?: 0 | 1;
  label?: string;
  isSuper?: boolean;
  finish?: { sourceX: number; direction: 1 | -1 };
}

export type FighterAudioCue =
  | 'hit_light'
  | 'hit_heavy'
  | 'block'
  | 'whiff'
  | 'fireball'
  | 'uppercut'
  | 'spin_kick'
  | 'super'
  | 'ko'
  | 'round_bell'
  | 'clash'
  | 'throw_grab'
  | 'throw_slam';

export interface FighterRumbleEvent {
  slot: 0 | 1 | 'both';
  kind: 'light' | 'heavy' | 'super';
}

export type FighterVoiceId =
  | 'round_1'
  | 'round_2'
  | 'final_round'
  | 'ready'
  | 'fight'
  | 'ko'
  | 'double_ko'
  | 'perfect'
  | 'time_over'
  | 'first_attack'
  | 'counter'
  | 'xgod_wins'
  | 'killer_kai_wins'
  | 'nico_wins'
  | 'barrett_wins'
  | 'zgod_wins'
  | 'xgod_fireball'
  | 'xgod_uppercut'
  | 'xgod_spinkick'
  | 'xgod_super'
  | 'xgod_ko'
  | 'kai_fireball'
  | 'kai_uppercut'
  | 'kai_spinkick'
  | 'kai_super'
  | 'kai_ko'
  | 'nico_fireball'
  | 'nico_uppercut'
  | 'nico_spinkick'
  | 'nico_super'
  | 'nico_ko'
  | 'barrett_fireball'
  | 'barrett_uppercut'
  | 'barrett_spinkick'
  | 'barrett_super'
  | 'barrett_ko'
  | 'zgod_fireball'
  | 'zgod_uppercut'
  | 'zgod_spinkick'
  | 'zgod_super'
  | 'zgod_ko';

export interface FighterVoiceCue {
  id: FighterVoiceId;
  channel: 'announcer' | 'p1' | 'p2';
  delayMs?: number;
  echo?: boolean;
}

export interface FighterActor {
  slot: 0 | 1;
  fighterId: FighterId;
  def: FighterDefinition;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  health: number;
  maxHealth: number;
  superMeter: number; // 0..100
  state: FighterActionState;
  stateFrame: number;
  currentMove: MoveId | null;
  moveHitsDealt: number;
  moveConnected: boolean;
  moveProjectileSpawned: boolean;
  moveInstanceId: number;
  lastHitMoveInstanceId: number;
  juggleCount: number;
  juggleLocked: boolean;
  touchedFloorInKnockdown: boolean;
  guardHoldFrames: number;
  isManualGuarding: boolean;
  throwDir: 1 | -1;
  stunFrames: number;
  knockdownBounces: number;
  invulnFrames: number;
  flashFrames: number;
  comboCount: number;
  comboTimer: number;
  roundWins: number;
  lastInput: FighterInput;
  /** 6-frame arcade input buffer timestamps (in match ticks) for crisp wakeup/recovery/cancel inputs. */
  inputBuffer: { lp: number; hp: number; hk: number; special: number; superBtn: number };
  /** Recent relative direction codes (numpad notation: 1..9) for classic SF motion detection! */
  dirHistory: { dir: number; tick: number }[];
  lastFwdTapTick: number;
  lastBackTapTick: number;
  lastMoveLabel: string;
  lastMoveLabelTimer: number;
  lastVoiceTick: number;
  lastVoiceMove: MoveId | null;
  /** Current 3D animation clip driven by simulation state. */
  clip: FighterClipName;
  clipVersion: number;
}

export type RoundPhase = 'intro' | 'fighting' | 'round_end' | 'match_end';
export type FighterMatchMode = '1p_cpu' | 'arcade_ladder' | 'practice' | '2p_local' | 'cpu_cpu';
export type CpuDifficulty = 'easy' | 'arcade' | 'xgod';
export type PracticeDummyMode = 'stand' | 'guard' | 'cpu';

export interface CreateMatchOptions {
  cpuDifficulty?: CpuDifficulty;
  practiceDummy?: PracticeDummyMode;
  challenge?: PracticeChallengeId;
  arcadeStage?: number;
}

export interface FighterMatchState {
  mode: FighterMatchMode;
  cpuDifficulty: CpuDifficulty;
  practiceDummy: PracticeDummyMode;
  challenge?: PracticeChallenge;
  arcadeStage: number;
  round: number;
  phase: RoundPhase;
  phaseFrames: number;
  timerFrames: number; // 99 * 60
  tick: number;
  hitstopFrames: number;
  superFreezeFrames: number;
  screenShake: number;
  bannerText: string;
  bannerSubtext: string;
  winnerSlot: 0 | 1 | 'draw' | null;
  firstAttackAwarded: boolean;
  fighters: [FighterActor, FighterActor];
  projectiles: FighterProjectile[];
  vfxEvents: FighterVfxEvent[];
  audioQueue: FighterAudioCue[];
  voiceQueue: FighterVoiceCue[];
  rumbleQueue: FighterRumbleEvent[];
  lastCounterVoiceTick: number;
  nextId: number;
}

export interface RectBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function getActiveSuperFinish(state: FighterMatchState) {
  return state.vfxEvents.find(event => event.kind === 'ko' && event.finish && event.slot !== undefined &&
    state.fighters[event.slot].health > 0 && state.tick - event.createdTick < event.lifeFrames);
}

function boxesOverlap(a: RectBox, b: RectBox): boolean {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function createActor(slot: 0 | 1, fighterId: FighterId, roundWins = 0, superMeter = 0): FighterActor {
  const def = getFighterDef(fighterId);
  return {
    slot,
    fighterId,
    def,
    x: slot === 0 ? -2.3 : 2.3,
    y: 0,
    vx: 0,
    vy: 0,
    facing: slot === 0 ? 1 : -1,
    health: def.stats.maxHealth,
    maxHealth: def.stats.maxHealth,
    superMeter,
    state: 'idle',
    stateFrame: 0,
    currentMove: null,
    moveHitsDealt: 0,
    moveConnected: false,
    moveProjectileSpawned: false,
    moveInstanceId: 0,
    lastHitMoveInstanceId: -1,
    juggleCount: 0,
    juggleLocked: false,
    touchedFloorInKnockdown: false,
    guardHoldFrames: 0,
    isManualGuarding: false,
    throwDir: slot === 0 ? 1 : -1,
    stunFrames: 0,
    knockdownBounces: 0,
    invulnFrames: 0,
    flashFrames: 0,
    comboCount: 0,
    comboTimer: 0,
    roundWins,
    lastInput: { ...EMPTY_INPUT },
    inputBuffer: { lp: -99, hp: -99, hk: -99, special: -99, superBtn: -99 },
    dirHistory: [],
    lastFwdTapTick: -99,
    lastBackTapTick: -99,
    lastMoveLabel: '',
    lastMoveLabelTimer: 0,
    lastVoiceTick: -180,
    lastVoiceMove: null,
    clip: 'Idle',
    clipVersion: 1,
  };
}

export function createMatchState(
  p1Id: FighterId,
  p2Id: FighterId,
  mode: FighterMatchMode,
  options?: CreateMatchOptions,
): FighterMatchState {
  const isPractice = mode === 'practice';
  const arcadeStage = options?.arcadeStage ?? 1;
  const setup = isPractice && options?.challenge ? createPracticeChallenge(options.challenge, p1Id) : undefined;
  const rival = setup ? challengeOpponent(setup.challenge.id, p1Id, p2Id) : p2Id;
  const fighters: [FighterActor, FighterActor] = [
    createActor(0, p1Id, 0, isPractice ? 100 : 0),
    createActor(1, rival, 0, isPractice ? 100 : 0),
  ];
  if (setup) {
    const startX = setup.challenge.id === 'punish' ? STAGE_MIN_X : -setup.distance / 2;
    fighters[0].x = startX;
    fighters[1].x = startX + setup.distance;
  }
  return {
    mode,
    cpuDifficulty: options?.cpuDifficulty ?? 'arcade',
    practiceDummy: options?.practiceDummy ?? 'stand',
    challenge: setup?.challenge,
    arcadeStage,
    round: 1,
    phase: isPractice ? 'fighting' : 'intro',
    phaseFrames: isPractice ? 0 : 100,
    timerFrames: ROUND_TIME_SECONDS * 60,
    tick: 0,
    hitstopFrames: 0,
    superFreezeFrames: 0,
    screenShake: 0,
    bannerText: isPractice
      ? ''
      : mode === 'arcade_ladder'
        ? `STAGE ${arcadeStage}`
        : 'ROUND 1',
    bannerSubtext: isPractice
      ? ''
      : mode === 'arcade_ladder'
        ? 'ROUND 1 · GET READY!'
        : 'GET READY!',
    winnerSlot: null,
    firstAttackAwarded: false,
    fighters,
    projectiles: [],
    vfxEvents: [],
    audioQueue: isPractice ? [] : ['round_bell'],
    voiceQueue: isPractice ? [] : [{ id: 'round_1', channel: 'announcer', echo: true }],
    rumbleQueue: [],
    lastCounterVoiceTick: -120,
    nextId: 1,
  };
}

function startNextRound(state: FighterMatchState): void {
  const f0 = state.fighters[0];
  const f1 = state.fighters[1];
  state.round += 1;
  state.phase = 'intro';
  state.phaseFrames = 100;
  state.timerFrames = ROUND_TIME_SECONDS * 60;
  state.hitstopFrames = 0;
  state.superFreezeFrames = 0;
  state.screenShake = 0;
  state.firstAttackAwarded = false;
  state.projectiles = [];
  state.vfxEvents = [];
  state.bannerText = state.round >= 3 ? 'FINAL ROUND' : `ROUND ${state.round}`;
  state.bannerSubtext = 'GET READY!';
  state.fighters = [
    createActor(0, f0.fighterId, f0.roundWins, Math.min(100, f0.superMeter)),
    createActor(1, f1.fighterId, f1.roundWins, Math.min(100, f1.superMeter)),
  ];
  state.audioQueue.push('round_bell');
  state.voiceQueue.push({
    id: state.round >= 3 ? 'final_round' : 'round_2',
    channel: 'announcer',
    echo: true,
  });
}

function setClip(actor: FighterActor, clip: FighterClipName, forceRestart = false): void {
  if (actor.clip !== clip || forceRestart) {
    actor.clip = clip;
    actor.clipVersion += 1;
  }
}

function getRelativeNumpadDir(input: FighterInput, facing: 1 | -1): number {
  const horiz = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const relX = horiz * facing; // +1 forward, -1 back
  const relY = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  return 5 + relX + relY * 3;
}

function recordDirection(actor: FighterActor, dir: number, tick: number): void {
  const hist = actor.dirHistory;
  if (hist.length === 0 || hist[hist.length - 1].dir !== dir) {
    hist.push({ dir, tick });
    if (hist.length > 16) hist.shift();
  }
}

function hasMotionSequence(actor: FighterActor, seq: number[], maxWindowTicks: number, now: number): boolean {
  const hist = actor.dirHistory;
  let seqIdx = seq.length - 1;
  for (let i = hist.length - 1; i >= 0; i--) {
    const entry = hist[i];
    if (now - entry.tick > maxWindowTicks) break;
    if (entry.dir === seq[seqIdx]) {
      seqIdx -= 1;
      if (seqIdx < 0) return true;
    }
  }
  return false;
}

export function getHurtbox(actor: FighterActor): RectBox {
  const crouching = actor.state === 'crouch' || (actor.state === 'attack' && actor.currentMove === 'lowKick');
  const move = actor.state === 'attack' && actor.currentMove ? actor.def.moves[actor.currentMove] : null;
  const lowProfileHeight = move && actor.stateFrame >= 3 && actor.stateFrame <= move.startupFrames + move.activeFrames
    ? move.lowProfileHeight : undefined;
  const h = lowProfileHeight ?? (crouching ? 1.18 : 1.72);
  const halfW = 0.44;
  return {
    x1: actor.x - halfW,
    y1: actor.y,
    x2: actor.x + halfW,
    y2: actor.y + h,
  };
}

export function getActiveHitbox(actor: FighterActor, move: FighterMoveDef): RectBox {
  const cx = actor.x + actor.facing * move.hitbox.x;
  const halfW = move.hitbox.width * 0.5;
  const halfH = move.hitbox.height * 0.5;
  const cy = actor.y + move.hitbox.y;
  return {
    x1: cx - halfW,
    y1: cy - halfH,
    x2: cx + halfW,
    y2: cy + halfH,
  };
}

function getFighterVoiceId(
  fighterId: FighterId,
  kind: 'fireball' | 'uppercut' | 'spinkick' | 'super' | 'ko',
): FighterVoiceId | null {
  if (fighterId === 'xgod') return `xgod_${kind}`;
  if (fighterId === 'killer_kai') return `kai_${kind}`;
  if (fighterId === 'nico') return `nico_${kind}`;
  if (fighterId === 'barrett') return `barrett_${kind}`;
  if (fighterId === 'zgod') return `zgod_${kind}`;
  return null;
}

function getFighterWinVoiceId(fighterId: FighterId): FighterVoiceId | null {
  if (fighterId === 'xgod') return 'xgod_wins';
  if (fighterId === 'killer_kai') return 'killer_kai_wins';
  if (fighterId === 'nico') return 'nico_wins';
  if (fighterId === 'barrett') return 'barrett_wins';
  if (fighterId === 'zgod') return 'zgod_wins';
  return null;
}

function startMove(state: FighterMatchState, actor: FighterActor, moveId: MoveId): void {
  const move = actor.def.moves[moveId];
  if (move.superCost && actor.superMeter < move.superCost) {
    return;
  }
  const voiceChan = actor.slot === 0 ? 'p1' : 'p2';

  const voiceCooldown = actor.lastVoiceMove === moveId ? 150 : 22;
  const canShoutSpecial = state.tick - actor.lastVoiceTick >= voiceCooldown;

  if (move.superCost) {
    actor.superMeter = state.mode === 'practice' && actor.slot === 0
      ? 100
      : Math.max(0, actor.superMeter - move.superCost);
    state.superFreezeFrames = 18;
    state.screenShake = Math.max(state.screenShake, 0.35);
    state.audioQueue.push('super');
    state.rumbleQueue.push({ slot: actor.slot, kind: 'super' });
    actor.lastVoiceTick = state.tick;
    actor.lastVoiceMove = moveId;
    const superVoice = getFighterVoiceId(actor.fighterId, 'super');
    if (superVoice) {
      state.voiceQueue.push({
        id: superVoice,
        channel: voiceChan,
        echo: true,
      });
    }
    pushVfx(state, {
      kind: 'super_flash',
      x: actor.x,
      y: actor.y + 1.05,
      color: actor.def.vfxPrimary,
      lifeFrames: 24,
      slot: actor.slot,
      label: move.displayName,
    });
  } else if (moveId === 'fireball') {
    state.audioQueue.push('fireball');
    if (canShoutSpecial) {
      actor.lastVoiceTick = state.tick;
      actor.lastVoiceMove = moveId;
      const vId = getFighterVoiceId(actor.fighterId, 'fireball');
      if (vId) state.voiceQueue.push({ id: vId, channel: voiceChan });
    }
  } else if (moveId === 'uppercut') {
    state.audioQueue.push('uppercut');
    if (canShoutSpecial) {
      actor.lastVoiceTick = state.tick;
      actor.lastVoiceMove = moveId;
      const vId = getFighterVoiceId(actor.fighterId, 'uppercut');
      if (vId) state.voiceQueue.push({ id: vId, channel: voiceChan });
    }
    pushVfx(state, {
      kind: 'uppercut_aura',
      x: actor.x,
      y: actor.y + 1.0,
      color: move.vfxColor ?? actor.def.vfxPrimary,
      lifeFrames: 22,
      slot: actor.slot,
      label: move.displayName,
    });
  } else if (moveId === 'spinKick') {
    state.audioQueue.push('spin_kick');
    if (canShoutSpecial) {
      actor.lastVoiceTick = state.tick;
      actor.lastVoiceMove = moveId;
      const vId = getFighterVoiceId(actor.fighterId, 'spinkick');
      if (vId) state.voiceQueue.push({ id: vId, channel: voiceChan });
    }
  } else {
    state.audioQueue.push('whiff');
  }

  recordChallengeMove(state, actor, moveId);
  actor.inputBuffer.lp = actor.inputBuffer.hp = actor.inputBuffer.hk = actor.inputBuffer.special = actor.inputBuffer.superBtn = -99;
  actor.state = 'attack';
  actor.stateFrame = 0;
  actor.currentMove = moveId;
  actor.moveHitsDealt = 0;
  actor.moveConnected = false;
  actor.moveProjectileSpawned = false;
  actor.moveInstanceId = state.nextId++;
  actor.isManualGuarding = false;
  actor.invulnFrames = Math.max(actor.invulnFrames, move.invulnFrames ?? 0);
  actor.superMeter = clamp(actor.superMeter + move.meterGain * 0.4, 0, 100);

  if (move.isSpecial) {
    actor.lastMoveLabel = move.displayName.toUpperCase();
    actor.lastMoveLabelTimer = 46;
  }

  if (move.upwardVel && actor.y <= 1.2) {
    actor.vy = move.upwardVel;
  }
  if (move.forwardVel) {
    actor.vx = actor.facing * move.forwardVel;
  } else if (actor.y <= 0.01) {
    actor.vx = 0;
  }

  setClip(actor, move.clip, true);
}

function pushVfx(
  state: FighterMatchState,
  event: Omit<FighterVfxEvent, 'id' | 'createdTick'>,
): void {
  state.vfxEvents.push({
    ...event,
    id: state.nextId++,
    createdTick: state.tick,
  });
}

function isBlockingHit(defender: FighterActor, input: FighterInput, hitHeight: FighterMoveDef['hitHeight']): boolean {
  if (defender.y > 0.05) return false;
  if (
    defender.state !== 'idle' &&
    defender.state !== 'walk_back' &&
    defender.state !== 'crouch' &&
    defender.state !== 'block'
  ) {
    return false;
  }
  const manualBlock = Boolean(input.block);
  const holdingBack = defender.facing === 1 ? input.left && !input.right : input.right && !input.left;
  if (!manualBlock && !holdingBack) return false;
  // Dedicated Block button (Shift / Q / LT) protects standing mids/highs/overheads and crouching lows (↓ + Block)!
  if (hitHeight === 'low') return input.down;
  if (hitHeight === 'overhead') return !input.down;
  return true;
}

function applyHit(
  state: FighterMatchState,
  attacker: FighterActor,
  defender: FighterActor,
  defenderInput: FighterInput,
  params: {
    move: MoveId;
    moveInstanceId?: number;
    isSpecial?: boolean;
    damage: number;
    chipDamage: number;
    hitstunFrames: number;
    blockstunFrames: number;
    hitstopFrames: number;
    pushback: number;
    launchVy: number;
    knockdown: boolean;
    hitHeight: FighterMoveDef['hitHeight'];
    hitX: number;
    hitY: number;
    color: string;
    meterGain: number;
    isHeavy: boolean;
    isSuper: boolean;
    direction: 1 | -1;
    sourceX?: number;
  },
): void {
  if (defender.invulnFrames > 0 || defender.state === 'ko') return;

  const blocked = isBlockingHit(defender, defenderInput, params.hitHeight);
  recordChallengeHit(state, attacker, defender, params.move, blocked);
  if (blocked) {
    const isPerfectBlock =
      defender.state !== 'block' && defender.guardHoldFrames > 0 && defender.guardHoldFrames <= 8;
    const chip = isPerfectBlock ? 0 : params.chipDamage;
    defender.health = Math.max(1, defender.health - chip);
    defender.state = 'block';
    defender.stateFrame = 0;
    defender.currentMove = null;
    defender.stunFrames = isPerfectBlock
      ? Math.max(4, params.blockstunFrames - 4)
      : params.blockstunFrames;
    const pushMul = isPerfectBlock ? 6.6 : 5.2;
    defender.vx = -defender.facing * (params.pushback * pushMul);
    // Corner pushback relief: push the attacker back when defender is pinned at the wall!
    if (Math.abs(defender.x) >= STAGE_MAX_X - 0.65 || isPerfectBlock) {
      attacker.vx = -attacker.facing * Math.max(isPerfectBlock ? 4.8 : 3.6, params.pushback * (isPerfectBlock ? 6.2 : 5.0));
    }
    defender.superMeter = clamp(defender.superMeter + (isPerfectBlock ? 10 : 5), 0, 100);
    attacker.superMeter = clamp(attacker.superMeter + params.meterGain * (isPerfectBlock ? 0.2 : 0.4), 0, 100);
    state.hitstopFrames = Math.max(
      state.hitstopFrames,
      isPerfectBlock ? 7 : Math.max(3, Math.floor(params.hitstopFrames * 0.7)),
    );
    setClip(defender, 'Block', true);
    state.audioQueue.push(isPerfectBlock ? 'clash' : 'block');
    if (isPerfectBlock) {
      defender.lastMoveLabel = 'PERFECT BLOCK';
      defender.lastMoveLabelTimer = 34;
    }
    pushVfx(state, {
      kind: 'block',
      x: params.hitX,
      y: params.hitY,
      color: isPerfectBlock ? '#facc15' : '#60a5fa',
      lifeFrames: isPerfectBlock ? 18 : 14,
      slot: defender.slot,
      label: isPerfectBlock ? 'PERFECT BLOCK!' : undefined,
    });
    return;
  }

  // Clean hit! (Keep visual FIRST ATTACK / COUNTER popups without extra mid-round announcer chatter)
  let bonusLabel: string | undefined;
  if (!state.firstAttackAwarded) {
    state.firstAttackAwarded = true;
    attacker.superMeter = clamp(attacker.superMeter + 10, 0, 100);
    bonusLabel = 'FIRST ATTACK!';
  } else if (defender.state === 'attack') {
    bonusLabel = 'COUNTER!';
  }

  // Combo scaling so multi-hit moves stay exciting & balanced
  const scale = defender.state === 'hitstun' || defender.y > 0.1
    ? Math.max(0.5, 1.0 - attacker.comboCount * 0.09)
    : 1.0;
  const finalDamage = Math.max(10, Math.round(params.damage * scale));

  const minHealth = state.mode === 'practice' ? 1 : 0;
  defender.health = Math.max(minHealth, defender.health - finalDamage);
  defender.flashFrames = 10;
  attacker.comboCount = defender.state === 'hitstun' || defender.comboTimer > 0 ? attacker.comboCount + 1 : 1;
  attacker.comboTimer = 55;
  defender.comboTimer = 55;
  attacker.superMeter = clamp(attacker.superMeter + params.meterGain, 0, 100);
  defender.superMeter = clamp(defender.superMeter + Math.round(finalDamage * 0.11), 0, 100);

  state.hitstopFrames = Math.max(state.hitstopFrames, params.hitstopFrames);
  state.screenShake = Math.max(state.screenShake, params.isHeavy ? 0.34 : 0.16);
  if (params.isHeavy || params.knockdown) {
    state.rumbleQueue.push({ slot: 'both', kind: 'heavy' });
  } else {
    state.rumbleQueue.push({ slot: defender.slot, kind: 'light' });
  }

  pushVfx(state, {
    kind: params.isHeavy ? 'heavy_hit' : 'hit',
    x: params.hitX,
    y: params.hitY,
    color: params.color,
    lifeFrames: params.isHeavy ? 18 : 13,
    slot: attacker.slot,
    label: bonusLabel,
    isSuper: params.isSuper,
  });

  if (defender.health <= 0) {
    defender.state = 'ko';
    defender.stateFrame = 0;
    defender.currentMove = null;
    defender.knockdownBounces = 1;
    defender.vx = -defender.facing * Math.max(5.8, params.pushback * 5.2);
    defender.vy = Math.max(8.8, params.launchVy);
    state.hitstopFrames = 18;
    state.screenShake = 0.55;
    setClip(defender, 'Knockdown', true);
    state.audioQueue.push('ko');
    state.rumbleQueue.push({ slot: 'both', kind: 'super' });
    const koVoice = getFighterVoiceId(defender.fighterId, 'ko');
    if (koVoice) {
      state.voiceQueue.push({
        id: koVoice,
        channel: defender.slot === 0 ? 'p1' : 'p2',
      });
    }
    pushVfx(state, {
      kind: 'ko',
      x: params.hitX,
      y: params.hitY,
      color: params.isSuper ? params.color : '#facc15',
      lifeFrames: params.isSuper ? 60 : 36,
      slot: attacker.slot,
      label: 'K.O.!',
      isSuper: params.isSuper,
      finish: params.isSuper ? { sourceX: params.sourceX ?? attacker.x, direction: params.direction } : undefined,
    });
    return;
  }

  state.audioQueue.push(params.isHeavy ? 'hit_heavy' : 'hit_light');

  const moveSeq = params.moveInstanceId ?? -1;
  const isSameMultiHitMove = moveSeq !== -1 && defender.lastHitMoveInstanceId === moveSeq;
  const wasAlreadyLaunched = defender.state === 'knockdown';
  if (moveSeq !== -1) {
    defender.lastHitMoveInstanceId = moveSeq;
  }

  if (params.knockdown || defender.y > 0.2 || wasAlreadyLaunched) {
    // Track distinct juggle extensions so multi-hit specials finish cleanly, but infinite air-juggles are IMPOSSIBLE!
    if (wasAlreadyLaunched && !isSameMultiHitMove) {
      defender.juggleCount += 1;
      // After 1 juggle extension, lock out further juggle hits and cleanly blow the defender away!
      if (defender.juggleCount >= 1) {
        defender.juggleLocked = true;
      }
    }
    // Single-hit knockdowns from sweeps or air-to-air hits should flip safely without inviting endless juggles
    if (!params.isSuper && !params.isSpecial && (wasAlreadyLaunched || defender.y > 0.2)) {
      defender.juggleLocked = true;
    }

    const cappedLaunch = defender.juggleLocked
      ? Math.min(6.4, Math.max(params.launchVy * 0.72, 4.6))
      : Math.max(params.launchVy, defender.y > 0.2 ? 5.6 : 5.0);
    const isHighLaunch = cappedLaunch >= 7.2 && !defender.juggleLocked;
    defender.state = 'knockdown';
    defender.stateFrame = 0;
    defender.currentMove = null;
    defender.stunFrames = isHighLaunch ? 36 : 30;
    defender.knockdownBounces = isHighLaunch ? 1 : 0;
    defender.touchedFloorInKnockdown = false;
    // Push defender cleanly away from attacker; extra separation on juggle-lock so they land safely out of corner loops!
    const awayDir = defender.x >= attacker.x ? 1 : -1;
    const horizSpeed = defender.juggleLocked
      ? Math.max(6.2, params.pushback * 6.8)
      : params.pushback < 0.5
        ? Math.max(2.0, params.pushback * 5.4) // Carry upward alongside rising multi-hit uppercut!
        : Math.max(4.6, params.pushback * 5.6);
    defender.vx = awayDir * horizSpeed;
    defender.vy = cappedLaunch;
    setClip(defender, 'Knockdown', true);
  } else {
    defender.state = 'hitstun';
    defender.stateFrame = 0;
    defender.currentMove = null;
    defender.stunFrames = params.hitstunFrames;
    defender.vx = -defender.facing * (params.pushback * 6.4);
    setClip(defender, 'Hitstun', true);
  }
}

function isThrowAttemptInput(
  actor: FighterActor,
  opponent: FighterActor,
  input: FighterInput,
  justPressed: FighterInput,
  now: number,
  allowWhiffOutOfRange: boolean,
): { attempted: boolean; throwDir: 1 | -1 } {
  if (actor.y > 0.04) return { attempted: false, throwDir: actor.facing };
  const relDir = getRelativeNumpadDir(input, actor.facing);
  const holdingForward = relDir === 6 || relDir === 9 || relDir === 3;
  const holdingBack = relDir === 4 || relDir === 7 || relDir === 1;
  const throwDir: 1 | -1 = holdingBack ? (-actor.facing as 1 | -1) : actor.facing;

  // 1. Modern SF two-button throw macro: LP + HK (F + H on keyboard / X + A on pad)
  if (input.lp && input.hk && (justPressed.lp || justPressed.hk)) {
    return { attempted: true, throwDir };
  }

  // 2. Classic SFII close-range Forward/Back + Heavy Punch throw
  const closeToOpponent = Math.abs(opponent.x - actor.x) <= 1.38 && opponent.y <= 0.12;
  if (
    justPressed.hp &&
    (holdingForward || holdingBack) &&
    (closeToOpponent || !allowWhiffOutOfRange) &&
    !hasMotionSequence(actor, [6, 2, 3], 18, now) &&
    !hasMotionSequence(actor, [6, 2, 6], 18, now) &&
    !hasMotionSequence(actor, [2, 3, 6], 16, now) &&
    !hasMotionSequence(actor, [2, 6], 14, now)
  ) {
    return { attempted: true, throwDir };
  }

  return { attempted: false, throwDir };
}

function triggerThrowTech(state: FighterMatchState, a: FighterActor, b: FighterActor): void {
  a.state = 'idle';
  a.stateFrame = 0;
  a.currentMove = null;
  a.stunFrames = 0;
  a.invulnFrames = 10;
  a.vx = -a.facing * 5.4;
  setClip(a, 'Idle', true);

  b.state = 'idle';
  b.stateFrame = 0;
  b.currentMove = null;
  b.stunFrames = 0;
  b.invulnFrames = 10;
  b.vx = -b.facing * 5.4;
  setClip(b, 'Idle', true);

  a.lastMoveLabel = 'THROW TECH';
  a.lastMoveLabelTimer = 38;
  b.lastMoveLabel = 'THROW TECH';
  b.lastMoveLabelTimer = 38;

  state.hitstopFrames = 8;
  state.screenShake = Math.max(state.screenShake, 0.22);
  state.audioQueue.push('clash');
  state.rumbleQueue.push({ slot: 'both', kind: 'light' });
  pushVfx(state, {
    kind: 'throw_tech',
    x: (a.x + b.x) * 0.5,
    y: 1.05,
    color: '#38bdf8',
    lifeFrames: 22,
    label: 'THROW TECH!',
  });
}

function startThrowAttempt(
  state: FighterMatchState,
  actor: FighterActor,
  opponent: FighterActor,
  throwDir: 1 | -1,
): void {
  const dist = Math.abs(opponent.x - actor.x);
  // Simultaneous throw clash -> instant Throw Tech!
  if (dist <= 1.45 && opponent.state === 'throwing' && opponent.stateFrame <= 7) {
    triggerThrowTech(state, actor, opponent);
    return;
  }

  const canGrab =
    dist <= 1.38 &&
    opponent.y <= 0.12 &&
    opponent.invulnFrames <= 0 &&
    opponent.state !== 'ko' &&
    opponent.state !== 'knockdown' &&
    opponent.state !== 'hitstun' &&
    opponent.state !== 'being_thrown' &&
    opponent.state !== 'victory';

  if (!canGrab) {
    actor.state = 'throw_whiff';
    actor.stateFrame = 0;
    actor.currentMove = null;
    actor.vx = 0;
    state.audioQueue.push('whiff');
    setClip(actor, 'LightPunch', true);
    return;
  }

  // Unblockable close-range grab! Breaks standing & crouching block!
  actor.state = 'throwing';
  actor.stateFrame = 0;
  actor.currentMove = null;
  actor.throwDir = throwDir;
  actor.vx = 0;
  setClip(actor, 'LightPunch', true);

  opponent.state = 'being_thrown';
  opponent.stateFrame = 0;
  opponent.currentMove = null;
  opponent.stunFrames = 20;
  opponent.vx = 0;
  opponent.vy = 0;
  opponent.x = clamp(actor.x + actor.facing * 0.72, STAGE_MIN_X, STAGE_MAX_X);
  setClip(opponent, 'Hitstun', true);

  state.audioQueue.push('throw_grab');
  state.rumbleQueue.push({ slot: 'both', kind: 'light' });
}

function executeThrowSlam(
  state: FighterMatchState,
  attacker: FighterActor,
  defender: FighterActor,
): void {
  const isBackThrow = attacker.throwDir !== attacker.facing;
  if (isBackThrow) {
    defender.x = clamp(attacker.x + attacker.throwDir * 0.92, STAGE_MIN_X, STAGE_MAX_X);
    attacker.facing = attacker.throwDir;
  }

  let bonusLabel: string | undefined = isBackThrow ? 'BACK THROW!' : 'THROW!';
  if (!state.firstAttackAwarded) {
    state.firstAttackAwarded = true;
    attacker.superMeter = clamp(attacker.superMeter + 10, 0, 100);
    bonusLabel = 'FIRST ATTACK!';
  }

  const throwDamage = 115;
  const minHealth = state.mode === 'practice' ? 1 : 0;
  defender.health = Math.max(minHealth, defender.health - throwDamage);
  defender.flashFrames = 10;
  attacker.comboCount = 1;
  attacker.comboTimer = 48;
  defender.comboTimer = 48;
  attacker.superMeter = clamp(attacker.superMeter + 12, 0, 100);
  defender.superMeter = clamp(defender.superMeter + 8, 0, 100);
  attacker.lastMoveLabel = isBackThrow ? 'BACK THROW' : 'THROW';
  attacker.lastMoveLabelTimer = 44;

  state.hitstopFrames = 10;
  state.screenShake = Math.max(state.screenShake, 0.42);
  state.audioQueue.push('throw_slam');
  state.rumbleQueue.push({ slot: 'both', kind: 'heavy' });
  setClip(attacker, 'HeavyPunch', true);

  pushVfx(state, {
    kind: 'heavy_hit',
    x: defender.x,
    y: 0.95,
    color: attacker.def.vfxPrimary,
    lifeFrames: 20,
    slot: attacker.slot,
    label: bonusLabel,
  });

  defender.facing = (-attacker.throwDir) as 1 | -1;

  if (defender.health <= 0) {
    defender.state = 'ko';
    defender.stateFrame = 0;
    defender.currentMove = null;
    defender.knockdownBounces = 1;
    defender.vx = attacker.throwDir * 6.4;
    defender.vy = 9.0;
    state.hitstopFrames = 18;
    state.screenShake = 0.55;
    setClip(defender, 'Knockdown', true);
    state.audioQueue.push('ko');
    state.rumbleQueue.push({ slot: 'both', kind: 'super' });
    const throwKoVoice = getFighterVoiceId(defender.fighterId, 'ko');
    if (throwKoVoice) {
      state.voiceQueue.push({
        id: throwKoVoice,
        channel: defender.slot === 0 ? 'p1' : 'p2',
      });
    }
    pushVfx(state, {
      kind: 'ko',
      x: defender.x,
      y: 0.95,
      color: '#facc15',
      lifeFrames: 36,
      slot: attacker.slot,
      label: 'K.O.!',
    });
    return;
  }

  defender.state = 'knockdown';
  defender.stateFrame = 0;
  defender.currentMove = null;
  defender.stunFrames = 38;
  defender.knockdownBounces = 1;
  defender.vx = attacker.throwDir * 6.2;
  defender.vy = 8.4;
  setClip(defender, 'Knockdown', true);
}

function pickSpecialOrNormal(
  actor: FighterActor,
  input: FighterInput,
  justPressed: FighterInput,
  now: number,
  canNormal: boolean,
): MoveId | null {
  const grounded = actor.y <= 0.04;
  const relDir = getRelativeNumpadDir(input, actor.facing);
  const holdingForward = relDir === 6 || relDir === 9 || relDir === 3;
  const holdingBack = relDir === 4 || relDir === 7 || relDir === 1;

  // 1. Super Move!
  if (justPressed.superBtn && actor.superMeter >= 100 && grounded) {
    return 'super';
  }

  // 2. Classic Street Fighter Motion Inputs (DP, QCF, QCB)
  if (grounded && (justPressed.lp || justPressed.hp)) {
    if (
      hasMotionSequence(actor, [6, 2, 3], 18, now) ||
      hasMotionSequence(actor, [6, 2, 6], 18, now)
    ) {
      return 'uppercut';
    }
    if (
      hasMotionSequence(actor, [2, 3, 6], 16, now) ||
      hasMotionSequence(actor, [2, 6], 14, now)
    ) {
      return 'fireball';
    }
  }
  if (grounded && justPressed.hk) {
    if (
      hasMotionSequence(actor, [2, 1, 4], 16, now) ||
      hasMotionSequence(actor, [2, 4], 14, now)
    ) {
      return 'spinKick';
    }
  }

  // 3. Accessible Arcade Special Shortcut (Special button + optional direction!)
  // Allow 6-frame jump-startup cancel so pressing Up slightly before Special cleanly fires Shoryuken!
  const canGroundSpecial = grounded || (actor.state === 'jump' && actor.stateFrame <= 6);
  if (justPressed.special) {
    if (canGroundSpecial && (input.up || holdingForward)) return 'uppercut';
    if (holdingBack || input.down) return 'spinKick';
    if (grounded) return 'fireball';
    return 'spinKick';
  }

  if (!canNormal) return null;

  // 4. Airborne Normal
  if (!grounded) {
    if (justPressed.hk || justPressed.hp || justPressed.lp) {
      return 'airKick';
    }
    return null;
  }

  // 5. Grounded Normals
  if (justPressed.hk) {
    return input.down ? 'lowKick' : 'kick';
  }
  if (justPressed.hp) {
    return 'heavyPunch';
  }
  if (justPressed.lp) {
    return 'lightPunch';
  }

  return null;
}

function updateActorControl(
  state: FighterMatchState,
  actor: FighterActor,
  opponent: FighterActor,
  input: FighterInput,
): void {
  const justPressed: FighterInput = {
    left: input.left && !actor.lastInput.left,
    right: input.right && !actor.lastInput.right,
    up: input.up && !actor.lastInput.up,
    down: input.down && !actor.lastInput.down,
    lp: input.lp && !actor.lastInput.lp,
    hp: input.hp && !actor.lastInput.hp,
    hk: input.hk && !actor.lastInput.hk,
    special: input.special && !actor.lastInput.special,
    superBtn: input.superBtn && !actor.lastInput.superBtn,
  };

  // Stamp 6-frame arcade input buffer so buttons pressed just before wakeup/recovery/cancel never drop!
  if (justPressed.lp) actor.inputBuffer.lp = state.tick;
  if (justPressed.hp) actor.inputBuffer.hp = state.tick;
  if (justPressed.hk) actor.inputBuffer.hk = state.tick;
  if (justPressed.special) actor.inputBuffer.special = state.tick;
  if (justPressed.superBtn) actor.inputBuffer.superBtn = state.tick;

  const INPUT_BUFFER_TICKS = 6;
  const bufferedPress: FighterInput = {
    ...justPressed,
    lp: justPressed.lp || state.tick - actor.inputBuffer.lp <= INPUT_BUFFER_TICKS,
    hp: justPressed.hp || state.tick - actor.inputBuffer.hp <= INPUT_BUFFER_TICKS,
    hk: justPressed.hk || state.tick - actor.inputBuffer.hk <= INPUT_BUFFER_TICKS,
    special: justPressed.special || state.tick - actor.inputBuffer.special <= INPUT_BUFFER_TICKS,
    superBtn: justPressed.superBtn || state.tick - actor.inputBuffer.superBtn <= INPUT_BUFFER_TICKS,
  };

  const relDir = getRelativeNumpadDir(input, actor.facing);
  recordDirection(actor, relDir, state.tick);

  // Track consecutive frames holding dedicated Block or Back for Perfect Block (8-frame Just-Guard window!)
  const holdingBackNow = actor.facing === 1 ? input.left && !input.right : input.right && !input.left;
  const holdingGuardNow = Boolean(input.block) || holdingBackNow;
  if (holdingGuardNow) {
    actor.guardHoldFrames = Math.min(999, actor.guardHoldFrames + 1);
  } else {
    actor.guardHoldFrames = 0;
  }
  actor.isManualGuarding = false;

  if (actor.invulnFrames > 0) actor.invulnFrames -= 1;
  if (actor.flashFrames > 0) actor.flashFrames -= 1;
  if (actor.comboTimer > 0) {
    actor.comboTimer -= 1;
    if (actor.comboTimer === 0) actor.comboCount = 0;
  }
  if (actor.lastMoveLabelTimer > 0) {
    actor.lastMoveLabelTimer -= 1;
    if (actor.lastMoveLabelTimer === 0) actor.lastMoveLabel = '';
  }

  actor.stateFrame += 1;

  // Auto-face opponent whenever grounded and neutral
  if (
    actor.y <= 0.02 &&
    (actor.state === 'idle' || actor.state === 'walk_fwd' || actor.state === 'walk_back' || actor.state === 'crouch')
  ) {
    if (Math.abs(opponent.x - actor.x) > 0.08) {
      actor.facing = opponent.x >= actor.x ? 1 : -1;
    }
  }

  if (actor.state === 'ko' || actor.state === 'victory') {
    actor.lastInput = { ...input };
    return;
  }

  // Being grabbed -> 7-frame Street Fighter Throw Tech escape window!
  if (actor.state === 'being_thrown') {
    if (actor.stateFrame <= 7 && opponent.state === 'throwing') {
      const techCheck = isThrowAttemptInput(actor, opponent, input, justPressed, state.tick, false);
      if (techCheck.attempted) {
        triggerThrowTech(state, opponent, actor);
        actor.lastInput = { ...input };
        return;
      }
    }
    if (actor.stateFrame > 22 && opponent.state !== 'throwing') {
      actor.state = 'idle';
      actor.stateFrame = 0;
      setClip(actor, 'Idle');
    }
    actor.lastInput = { ...input };
    return;
  }

  // Executing a throw -> slam on frame 8, finish pose on frame 20
  if (actor.state === 'throwing') {
    if (actor.stateFrame === 8 && opponent.state === 'being_thrown') {
      executeThrowSlam(state, actor, opponent);
    }
    if (actor.stateFrame >= 20) {
      actor.state = 'idle';
      actor.stateFrame = 0;
      if (Math.abs(opponent.x - actor.x) > 0.08) {
        actor.facing = opponent.x >= actor.x ? 1 : -1;
      }
      setClip(actor, 'Idle');
    }
    actor.lastInput = { ...input };
    return;
  }

  // Throw whiff recovery (punishable if missed!)
  if (actor.state === 'throw_whiff') {
    if (actor.stateFrame >= 22) {
      actor.state = 'idle';
      actor.stateFrame = 0;
      setClip(actor, 'Idle');
    }
    actor.lastInput = { ...input };
    return;
  }

  // Hitstun / Blockstun / Knockdown recovery
  if (actor.state === 'hitstun' || actor.state === 'block') {
    actor.stunFrames -= 1;
    actor.vx *= 0.84;
    if (actor.stunFrames <= 0) {
      actor.state = 'idle';
      actor.stateFrame = 0;
      setClip(actor, 'Idle');
    }
    actor.lastInput = { ...input };
    return;
  }

  if (actor.state === 'knockdown') {
    if (actor.y <= 0.01 && actor.knockdownBounces === 0) {
      actor.vx *= 0.78;
      actor.stunFrames -= 1;
      if (actor.stunFrames <= 0) {
        actor.state = 'idle';
        actor.stateFrame = 0;
        actor.invulnFrames = 18; // Generous wakeup grace frames so you can't be meaty-trapped!
        actor.juggleCount = 0;
        actor.juggleLocked = false;
        actor.touchedFloorInKnockdown = false;
        actor.lastHitMoveInstanceId = -1;
        setClip(actor, 'Idle');
      }
    }
    actor.lastInput = { ...input };
    return;
  }

  // Clear any stale juggle counters once back on neutral ground
  if (actor.y <= 0.02 && (actor.state === 'idle' || actor.state === 'walk_fwd' || actor.state === 'walk_back' || actor.state === 'crouch')) {
    actor.juggleCount = 0;
    actor.juggleLocked = false;
    actor.touchedFloorInKnockdown = false;
  }

  // Dash recovery
  if (actor.state === 'dash_fwd' || actor.state === 'dash_back') {
    if (actor.stateFrame >= 12) {
      actor.state = 'idle';
      actor.stateFrame = 0;
      actor.vx = 0;
      setClip(actor, 'Idle');
    } else {
      // Allow canceling forward dash into throws or attacks!
      if (actor.state === 'dash_fwd') {
        const dashThrow = isThrowAttemptInput(actor, opponent, input, justPressed, state.tick, true);
        if (dashThrow.attempted) {
          startThrowAttempt(state, actor, opponent, dashThrow.throwDir);
          actor.lastInput = { ...input };
          return;
        }
        const dashMove = pickSpecialOrNormal(actor, input, bufferedPress, state.tick, true);
        if (dashMove) {
          startMove(state, actor, dashMove);
        }
      }
    }
    actor.lastInput = { ...input };
    return;
  }

  // Attacking state (classic SF 2-in-1 normal -> special cancel + LP -> Heavy/Kick/Sweep target combo!)
  if (actor.state === 'attack' && actor.currentMove) {
    const move = actor.def.moves[actor.currentMove];
    // 2-in-1 Special Cancel on hit/block from grounded normals, plus LP target combo chains!
    if (!move.isSpecial && actor.moveConnected && actor.y <= 0.04) {
      let cancelMove = pickSpecialOrNormal(actor, input, bufferedPress, state.tick, false);
      if (!cancelMove && actor.currentMove === 'lightPunch') {
        if (bufferedPress.hk) cancelMove = input.down ? 'lowKick' : 'kick';
        else if (bufferedPress.hp) cancelMove = 'heavyPunch';
      }
      if (cancelMove) {
        startMove(state, actor, cancelMove);
        actor.lastInput = { ...input };
        return;
      }
    }

    // Spawn projectile on startup frame
    if (move.projectile && !actor.moveProjectileSpawned && actor.stateFrame >= move.startupFrames) {
      actor.moveProjectileSpawned = true;
      const proj = move.projectile;
      const sx = actor.x + actor.facing * proj.spawnOffsetX;
      const sy = actor.y + proj.spawnOffsetY;
      state.projectiles.push({
        id: state.nextId++,
        ownerSlot: actor.slot,
        x: sx,
        y: sy,
        vx: actor.facing * proj.speed,
        launchX: sx,
        radius: proj.radius,
        color: proj.color,
        coreColor: proj.coreColor,
        damage: move.damage,
        chipDamage: move.chipDamage,
        hitstunFrames: move.hitstunFrames,
        blockstunFrames: move.blockstunFrames,
        hitstopFrames: move.hitstopFrames,
        pushback: move.pushback,
        launchVy: move.launchVy ?? 0,
        knockdown: Boolean(move.knockdown),
        hitsRemaining: proj.hits,
        hitCooldown: 0,
        lifeFrames: proj.lifeFrames,
        isSuper: Boolean(move.superCost),
      });
      pushVfx(state, {
        kind: 'fireball_cast',
        x: sx,
        y: sy,
        color: proj.color,
        lifeFrames: 14,
        slot: actor.slot,
      });
    }

    // Slow down horizontal momentum after active frames end
    if (actor.stateFrame > move.startupFrames + move.activeFrames && actor.y <= 0.02) {
      actor.vx *= 0.78;
    }

    // End move when duration completes (or air attack lands)
    if (
      actor.stateFrame >= move.totalFrames ||
      (actor.currentMove === 'airKick' && actor.y <= 0.01 && actor.stateFrame > 3)
    ) {
      actor.state = actor.y > 0.05 ? 'jump' : 'idle';
      actor.stateFrame = 0;
      actor.currentMove = null;
      if (actor.y <= 0.02) actor.vx = 0;
      setClip(actor, actor.y > 0.05 ? 'Jump' : 'Idle');
    }

    actor.lastInput = { ...input };
    return;
  }

  // Neutral / Walk / Crouch / Jump -> Check close-range Throws, then Specials/Normals!
  const throwCheck = isThrowAttemptInput(actor, opponent, input, justPressed, state.tick, true);
  if (throwCheck.attempted) {
    startThrowAttempt(state, actor, opponent, throwCheck.throwDir);
    actor.lastInput = { ...input };
    return;
  }

  const chosenMove = pickSpecialOrNormal(actor, input, bufferedPress, state.tick, true);
  if (chosenMove) {
    startMove(state, actor, chosenMove);
    actor.lastInput = { ...input };
    return;
  }

  // Airborne movement
  if (actor.y > 0.02 || actor.state === 'jump') {
    setClip(actor, 'Jump');
    actor.lastInput = { ...input };
    return;
  }

  // Grounded Double-Tap Dash / Backdash!
  const pressedFwd = actor.facing === 1 ? justPressed.right : justPressed.left;
  const pressedBack = actor.facing === 1 ? justPressed.left : justPressed.right;
  if (pressedFwd) {
    if (state.tick - actor.lastFwdTapTick <= 13) {
      actor.state = 'dash_fwd';
      actor.stateFrame = 0;
      actor.vx = actor.facing * actor.def.stats.dashSpeed;
      actor.lastFwdTapTick = -99;
      setClip(actor, 'WalkForward', true);
      actor.lastInput = { ...input };
      return;
    }
    actor.lastFwdTapTick = state.tick;
  }
  if (pressedBack) {
    if (state.tick - actor.lastBackTapTick <= 13) {
      actor.state = 'dash_back';
      actor.stateFrame = 0;
      actor.vx = -actor.facing * (actor.def.stats.dashSpeed * 0.85);
      actor.invulnFrames = 6;
      actor.lastBackTapTick = -99;
      setClip(actor, 'WalkBack', true);
      actor.lastInput = { ...input };
      return;
    }
    actor.lastBackTapTick = state.tick;
  }

  // Dedicated Block button (Shift / Q / LT): plant feet immediately in a clear Guard Stance!
  if (input.block) {
    actor.isManualGuarding = true;
    actor.state = input.down ? 'crouch' : 'idle';
    actor.vx = 0;
    setClip(actor, 'Block');
    actor.lastInput = { ...input };
    return;
  }

  // Jump!
  if (input.up) {
    const horiz = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    actor.state = 'jump';
    actor.stateFrame = 0;
    actor.vy = actor.def.stats.jumpVelocity;
    actor.vx = horiz * (actor.def.stats.walkForwardSpeed * 0.92);
    setClip(actor, 'Jump', true);
    actor.lastInput = { ...input };
    return;
  }

  // Crouch!
  if (input.down) {
    actor.state = 'crouch';
    actor.vx = 0;
    setClip(actor, 'Crouch');
    actor.lastInput = { ...input };
    return;
  }

  // Walk Forward / Back / Idle
  const horiz = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (horiz !== 0) {
    const forward = horiz === actor.facing;
    actor.state = forward ? 'walk_fwd' : 'walk_back';
    actor.vx = horiz * (forward ? actor.def.stats.walkForwardSpeed : actor.def.stats.walkBackSpeed);
    setClip(actor, forward ? 'WalkForward' : 'WalkBack');
  } else {
    actor.state = 'idle';
    actor.vx = 0;
    setClip(actor, 'Idle');
  }

  actor.lastInput = { ...input };
}

function stepPhysics(state: FighterMatchState, dt: number): void {
  for (const actor of state.fighters) {
    actor.x += actor.vx * dt;

    const isSpinning =
      actor.state === 'attack' &&
      (actor.currentMove === 'spinKick' || (actor.fighterId === 'barrett' && actor.currentMove === 'super'));
    const isAirLaunched = actor.state === 'knockdown' || actor.state === 'ko';
    // Juggle-locked launches fall crisply to the floor so infinite juggles cannot happen!
    const gravityScale = isSpinning ? 0.36 : actor.juggleLocked ? 1.02 : isAirLaunched ? 0.84 : 1.0;

    if (actor.y > 0 || actor.vy > 0) {
      const prevVy = actor.vy;
      actor.y += actor.vy * dt;
      actor.vy -= actor.def.stats.gravity * gravityScale * dt;
      if (actor.y <= 0) {
        actor.y = 0;
        if (isAirLaunched && prevVy < -2.4) {
          // Once the fighter touches the floor during knockdown, they are 100% OTG/juggle-immune until wakeup!
          actor.touchedFloorInKnockdown = true;
          actor.juggleLocked = true;
          // Street Fighter floor impact thud + dust cloud + optional single back-bounce!
          state.audioQueue.push('hit_light');
          state.screenShake = Math.max(state.screenShake, actor.knockdownBounces > 0 ? 0.18 : 0.1);
          pushVfx(state, {
            kind: 'ground_bounce',
            x: actor.x,
            y: 0.08,
            color: '#e2e8f0',
            lifeFrames: 18,
            slot: actor.slot,
          });
          if (actor.knockdownBounces > 0) {
            actor.knockdownBounces -= 1;
            actor.vy = Math.min(4.8, Math.max(3.1, Math.abs(prevVy) * 0.35));
            actor.vx *= 0.62;
          } else {
            actor.vy = 0;
            actor.vx *= 0.45;
          }
        } else {
          actor.vy = 0;
          if (actor.state === 'jump') {
            actor.state = 'idle';
            actor.stateFrame = 0;
            actor.vx = 0;
            setClip(actor, 'Idle');
          }
        }
      }
    }

    actor.x = clamp(actor.x, STAGE_MIN_X, STAGE_MAX_X);
  }

  // Pushbox collision (prevent overlap when close at similar height, except during active grab)
  const [a, b] = state.fighters;
  const inThrowGrab =
    a.state === 'throwing' ||
    b.state === 'throwing' ||
    a.state === 'being_thrown' ||
    b.state === 'being_thrown';
  const minPushDist = 0.88;
  const dx = b.x - a.x;
  const dy = Math.abs(b.y - a.y);
  if (!inThrowGrab && dy < 1.15 && Math.abs(dx) < minPushDist) {
    const overlap = (minPushDist - Math.abs(dx)) * 0.5;
    const sign = dx === 0 ? (a.facing === 1 ? 1 : -1) : Math.sign(dx);
    a.x = clamp(a.x - sign * overlap, STAGE_MIN_X, STAGE_MAX_X);
    b.x = clamp(b.x + sign * overlap, STAGE_MIN_X, STAGE_MAX_X);
  }

  // Classic SF camera tether so fighters cannot walk miles apart
  const dist = Math.abs(b.x - a.x);
  if (dist > MAX_FIGHTER_SEPARATION) {
    const mid = (a.x + b.x) * 0.5;
    const half = MAX_FIGHTER_SEPARATION * 0.5;
    if (a.x < b.x) {
      a.x = mid - half;
      b.x = mid + half;
    } else {
      a.x = mid + half;
      b.x = mid - half;
    }
  }
}

function resolveMeleeCombat(state: FighterMatchState, inputs: [FighterInput, FighterInput]): void {
  for (let i = 0; i < 2; i++) {
    const attacker = state.fighters[i];
    const defender = state.fighters[1 - i];
    const defenderInput = inputs[1 - i];

    if (attacker.state !== 'attack' || !attacker.currentMove) continue;
    const move = attacker.def.moves[attacker.currentMove];
    // Pure projectile moves only hit via the spawned projectile (except point-blank cast doesn't double-hit)
    if (move.projectile) continue;

    const endActive = move.startupFrames + move.activeFrames;
    if (attacker.stateFrame < move.startupFrames || attacker.stateFrame > endActive) continue;

    const maxHits = move.multiHitCount ?? 1;
    if (attacker.moveHitsDealt >= maxHits) continue;

    // Space multi-hit ticks evenly across the active window!
    if (maxHits > 1) {
      const interval = Math.max(2, Math.floor(move.activeFrames / maxHits));
      const nextHitFrame = move.startupFrames + attacker.moveHitsDealt * interval;
      if (attacker.stateFrame < nextHitFrame) continue;
    }

    // Prevent cheap OTG & infinite air-juggle loops!
    if (defender.state === 'knockdown') {
      const sameMove = defender.lastHitMoveInstanceId === attacker.moveInstanceId;
      if (!sameMove) {
        // Never hit a fighter who already touched the floor or hit their juggle limit!
        if (defender.touchedFloorInKnockdown || defender.juggleLocked) continue;
        if (defender.y <= 0.05 && defender.knockdownBounces === 0) continue;
        // Normal attacks cannot re-juggle a knocked-down fighter (only a single special/super ender can!)
        if (!move.isSpecial) continue;
      }
    }

    const hitBox = getActiveHitbox(attacker, move);
    const hurtBox = getHurtbox(defender);
    if (!boxesOverlap(hitBox, hurtBox)) continue;

    attacker.moveHitsDealt += 1;
    attacker.moveConnected = true;

    const isLastHit = attacker.moveHitsDealt >= maxHits;
    // Rising launcher specials (Flame Uppercut, Flash Kick, Vertical Roll, Rising Star Kick, Supers)
    // MUST launch the opponent skyward on Hit 1 AND carry them upward into multi-hit juggles!
    const isRisingLauncher = Boolean(move.knockdown && (move.launchVy ?? 0) >= 8.0);
    const triggersKnockdown = Boolean(move.knockdown && (isLastHit || isRisingLauncher));
    const hitLaunchVy = isLastHit
      ? (move.launchVy ?? 0)
      : isRisingLauncher
        ? Math.max(8.6, (move.launchVy ?? 0) * 0.85)
        : Math.min(4.8, move.launchVy ?? 0);
    const hitPushback = isLastHit
      ? move.pushback
      : isRisingLauncher
        ? move.pushback * 0.32
        : move.pushback * 0.45;
    const hitX = (Math.max(hitBox.x1, hurtBox.x1) + Math.min(hitBox.x2, hurtBox.x2)) * 0.5;
    const hitY = (Math.max(hitBox.y1, hurtBox.y1) + Math.min(hitBox.y2, hurtBox.y2)) * 0.5;

    applyHit(state, attacker, defender, defenderInput, {
      move: move.id,
      moveInstanceId: attacker.moveInstanceId,
      isSpecial: Boolean(move.isSpecial),
      damage: move.damage,
      chipDamage: move.chipDamage,
      hitstunFrames: move.hitstunFrames,
      blockstunFrames: move.blockstunFrames,
      hitstopFrames: move.hitstopFrames,
      pushback: hitPushback,
      launchVy: hitLaunchVy,
      knockdown: triggersKnockdown,
      hitHeight: move.hitHeight,
      hitX,
      hitY,
      color: move.vfxColor ?? attacker.def.vfxPrimary,
      meterGain: move.meterGain,
      isHeavy: move.damage >= 85 || Boolean(move.isSpecial),
      isSuper: move.id === 'super',
      direction: attacker.facing,
    });
  }
}

function stepProjectiles(state: FighterMatchState, dt: number, inputs: [FighterInput, FighterInput]): void {
  for (const p of state.projectiles) {
    p.x += p.vx * dt;
    p.lifeFrames -= 1;
    if (p.hitCooldown > 0) p.hitCooldown -= 1;
  }

  // Projectile vs Projectile Clash (classic Hadouken vs Hadouken midair cancel!)
  for (let i = 0; i < state.projectiles.length; i++) {
    const a = state.projectiles[i];
    if (a.hitsRemaining <= 0 || a.lifeFrames <= 0) continue;
    for (let j = i + 1; j < state.projectiles.length; j++) {
      const b = state.projectiles[j];
      if (b.hitsRemaining <= 0 || b.lifeFrames <= 0 || a.ownerSlot === b.ownerSlot) continue;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist <= a.radius + b.radius) {
        const clashHits = Math.min(a.hitsRemaining, b.hitsRemaining);
        a.hitsRemaining -= clashHits;
        b.hitsRemaining -= clashHits;
        state.audioQueue.push('clash');
        pushVfx(state, {
          kind: 'clash',
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
          color: '#ffffff',
          lifeFrames: 18,
          label: 'CLASH!',
        });
      }
    }
  }

  // Projectile vs Opponent Hurtbox
  for (const p of state.projectiles) {
    if (p.hitsRemaining <= 0 || p.lifeFrames <= 0 || p.hitCooldown > 0) continue;
    const attacker = state.fighters[p.ownerSlot];
    const defender = state.fighters[1 - p.ownerSlot];
    const pBox: RectBox = {
      x1: p.x - p.radius,
      y1: p.y - p.radius,
      x2: p.x + p.radius,
      y2: p.y + p.radius,
    };
    const hurtbox = getHurtbox(defender);
    if (state.challenge) recordChallengeSlide(state, p, hurtbox.y2);
    const defenderDownOrLocked =
      defender.state === 'knockdown' &&
      (defender.touchedFloorInKnockdown ||
        defender.juggleLocked ||
        (defender.y <= 0.05 && defender.knockdownBounces === 0));
    if (
      boxesOverlap(pBox, hurtbox) &&
      defender.invulnFrames <= 0 &&
      defender.state !== 'ko' &&
      !defenderDownOrLocked
    ) {
      p.hitsRemaining -= 1;
      p.hitCooldown = 6;
      applyHit(state, attacker, defender, inputs[defender.slot], {
        move: p.isSuper ? 'super' : 'fireball',
        moveInstanceId: p.id,
        isSpecial: true,
        damage: p.damage,
        chipDamage: p.chipDamage,
        hitstunFrames: p.hitstunFrames,
        blockstunFrames: p.blockstunFrames,
        hitstopFrames: p.hitstopFrames,
        pushback: p.pushback,
        launchVy: p.launchVy,
        knockdown: p.knockdown && p.hitsRemaining === 0,
        hitHeight: 'mid',
        hitX: p.x,
        hitY: p.y,
        color: p.color,
        meterGain: p.isSuper ? 0 : 8,
        isHeavy: p.isSuper || p.damage >= 90,
        isSuper: p.isSuper,
        direction: p.vx < 0 ? -1 : 1,
        sourceX: p.launchX,
      });
      if (p.isSuper && defender.health === 0) p.hitsRemaining = 0;
    }
  }

  state.projectiles = state.projectiles.filter(
    (p) => p.hitsRemaining > 0 && p.lifeFrames > 0 && p.x >= STAGE_MIN_X - 2.5 && p.x <= STAGE_MAX_X + 2.5,
  );
}

function checkRoundCompletion(state: FighterMatchState): void {
  const [f0, f1] = state.fighters;
  const p0Dead = f0.health <= 0;
  const p1Dead = f1.health <= 0;
  const timeUp = state.timerFrames <= 0;
  if (!p0Dead && !p1Dead && !timeUp) return;

  let roundWinner: 0 | 1 | 'draw';
  if (p0Dead && p1Dead) {
    roundWinner = 'draw';
  } else if (p1Dead) {
    roundWinner = 0;
  } else if (p0Dead) {
    roundWinner = 1;
  } else {
    const pct0 = f0.health / f0.maxHealth;
    const pct1 = f1.health / f1.maxHealth;
    if (pct0 > pct1) roundWinner = 0;
    else if (pct1 > pct0) roundWinner = 1;
    else roundWinner = 'draw';
  }

  if (roundWinner === 0) {
    f0.roundWins += 1;
    f0.state = 'victory';
    setClip(f0, 'Victory', true);
  } else if (roundWinner === 1) {
    f1.roundWins += 1;
    f1.state = 'victory';
    setClip(f1, 'Victory', true);
  }

  const perfect =
    (roundWinner === 0 && f0.health === f0.maxHealth) ||
    (roundWinner === 1 && f1.health === f1.maxHealth);

  const matchOver = f0.roundWins >= ROUNDS_TO_WIN || f1.roundWins >= ROUNDS_TO_WIN;
  const endVoiceId: FighterVoiceId = timeUp ? 'time_over' : p0Dead && p1Dead ? 'double_ko' : 'ko';
  state.voiceQueue.push({ id: endVoiceId, channel: 'announcer', echo: true });
  if (perfect) {
    state.voiceQueue.push({ id: 'perfect', channel: 'announcer', delayMs: 820, echo: true });
  }

  if (matchOver) {
    state.phase = 'match_end';
    state.phaseFrames = 9999;
    state.winnerSlot = f0.roundWins >= ROUNDS_TO_WIN ? 0 : 1;
    const champ = state.fighters[state.winnerSlot];
    state.bannerText = `${champ.def.name} WINS!`;
    state.bannerSubtext = perfect ? 'PERFECT K.O.!' : timeUp ? 'TIME OVER!' : 'CHAMPION OF THE ARENA!';
    const winVoice = getFighterWinVoiceId(champ.fighterId);
    if (winVoice) {
      state.voiceQueue.push({
        id: winVoice,
        channel: 'announcer',
        delayMs: perfect ? 1650 : 950,
        echo: true,
      });
    }
  } else {
    state.phase = 'round_end';
    state.phaseFrames = 150;
    if (roundWinner === 'draw') {
      state.bannerText = timeUp ? 'DRAW GAME' : 'DOUBLE K.O.!';
      state.bannerSubtext = 'NEXT ROUND INCOMING';
    } else {
      const winner = state.fighters[roundWinner];
      state.bannerText = timeUp ? 'TIME OVER' : perfect ? 'PERFECT K.O.!' : 'K.O.!';
      state.bannerSubtext = `${winner.def.name} TAKES ROUND ${state.round}!`;
    }
  }
}

/**
 * Reactive Street Fighter CPU AI tailored to X-God (Ken Rushdown),
 * Killer Kai (Ryu Zoner), Nico (Guile Tactical Zoner), and Barrett (Blanka Wild Beast).
 */
export function computeCpuInput(state: FighterMatchState, slot: 0 | 1): FighterInput {
  const input: FighterInput = { ...EMPTY_INPUT };
  if (state.phase !== 'fighting') return input;

  const me = state.fighters[slot];
  const opp = state.fighters[1 - slot];
  const dx = opp.x - me.x;
  const dist = Math.abs(dx);
  const towardLeft = dx < 0;
  const towardRight = dx > 0;
  const isKenStyle =
    me.fighterId === 'xgod' || me.fighterId === 'ezra' || me.fighterId === 'elytron' || me.fighterId === 'teleportation_c';
  const isGuileStyle = me.fighterId === 'nico' || me.fighterId === 'shadow_kid' || me.fighterId === 'void_regent';
  const isBlankaStyle = me.fighterId === 'barrett' || me.fighterId === 'killer_klause' || me.fighterId === 'turkey_king';
  const isChunStyle = me.fighterId === 'zgod';

  // Deterministic pseudo-random wave per tick for natural human-like pacing
  const r = Math.abs(Math.sin(state.tick * 0.37 + slot * 7.13));
  const r2 = Math.abs(Math.cos(state.tick * 0.21 + slot * 3.71));
  const diff = state.cpuDifficulty ?? 'arcade';
  const cadenceScale = diff === 'easy' ? 1.85 : diff === 'xgod' ? 0.76 : 1.0;
  const blockScale = diff === 'easy' ? 0.36 : diff === 'xgod' ? 1.2 : 1.0;
  const antiAirScale = diff === 'easy' ? 0.32 : diff === 'xgod' ? 1.16 : 1.0;
  const scaledEvery = (base: number) => Math.max(4, Math.round(base * cadenceScale));

  // Throw Tech reaction on Arcade / X-God difficulty!
  if (me.state === 'being_thrown' && me.stateFrame >= 3 && me.stateFrame <= 6) {
    const techChance = diff === 'xgod' ? 0.55 : diff === 'arcade' ? 0.22 : 0.0;
    if (r < techChance) {
      input.lp = true;
      input.hk = true;
      return input;
    }
  }

  // Respect knockdown wakeup: step back to fair neutral spacing instead of endlessly smothering/juggling!
  if (opp.state === 'knockdown' && dist < 2.3) {
    if (dist < 1.65) {
      input.left = !towardLeft;
      input.right = !towardRight;
    }
    return input;
  }

  // 1. Incoming projectile reaction: block, Amazon River Slide under, or jump over!
  const incomingProj = state.projectiles.find(
    (p) => p.ownerSlot !== slot && Math.abs(p.x - me.x) < 2.6 && Math.sign(p.vx) === Math.sign(me.x - p.x),
  );
  if (incomingProj && me.y <= 0.04) {
    if (diff === 'easy' && r > 0.45) {
      return input;
    }
    if (isBlankaStyle && dist < 3.4 && r < 0.42 * blockScale) {
      // Blanka Amazon River Slide rushing low beneath fireballs!
      input.down = true;
      input.hk = true;
      return input;
    }
    if (isGuileStyle && dist > 2.8 && state.tick % scaledEvery(12) === 0 && r < 0.45) {
      // Guile counter-Sonic Boom clash!
      input.special = true;
      return input;
    }
    if (r < Math.min(0.92, (isGuileStyle ? 0.72 : 0.62) * blockScale)) {
      // Hold back to block projectile
      input.left = !towardLeft;
      input.right = !towardRight;
      return input;
    }
    // Jump forward over fireball!
    input.up = true;
    input.left = towardLeft;
    input.right = towardRight;
    return input;
  }

  // 2. Anti-air Shoryuken / Flash Kick / Vertical Roll when opponent jumps in close!
  const antiAirDist = isGuileStyle ? 2.4 : isBlankaStyle ? 2.3 : 2.1;
  const antiAirChance = Math.min(0.95, (isGuileStyle ? 0.84 : isBlankaStyle ? 0.78 : 0.68) * antiAirScale);
  if (opp.y > 0.6 && dist < antiAirDist && me.y <= 0.04 && state.tick % scaledEvery(isGuileStyle ? 7 : 9) === 0 && r < antiAirChance) {
    input.up = true;
    input.special = true;
    return input;
  }

  // 3. Defensive blocking when opponent attacks nearby (or Blanka Electric Thunder trap!)
  if (opp.state === 'attack' && dist < 2.05 && me.y <= 0.04 && r < Math.min(0.92, (isGuileStyle ? 0.72 : 0.56) * blockScale)) {
    if (isBlankaStyle && dist < 1.55 && r2 < 0.38 && diff !== 'easy') {
      input.special = true; // Electric Thunder shock counter!
      return input;
    }
    input.left = !towardLeft;
    input.right = !towardRight;
    if (opp.currentMove === 'lowKick' || isGuileStyle) input.down = true;
    return input;
  }

  // 4. Super finish when meter is full and opponent is in range!
  const superRange = isKenStyle ? 3.2 : isChunStyle ? 3.8 : isBlankaStyle ? 5.0 : isGuileStyle ? 5.6 : 6.0;
  const superChance = diff === 'easy' ? 0.25 : diff === 'xgod' ? 0.88 : 0.74;
  if (me.superMeter >= 100 && dist < superRange && state.tick % scaledEvery(24) === 0 && r < superChance) {
    input.superBtn = true;
    return input;
  }

  // 5. Close-range pressure, guard-break throws & combos (< 1.55)
  if (dist < 1.55) {
    // Throw turtle opponents who hold block up close!
    if (
      diff !== 'easy' &&
      dist <= 1.28 &&
      me.y <= 0.04 &&
      opp.y <= 0.04 &&
      (opp.state === 'block' || opp.state === 'crouch') &&
      state.tick % scaledEvery(16) === 0 &&
      r < (diff === 'xgod' ? 0.62 : 0.32)
    ) {
      input.lp = true;
      input.hk = true;
      if (r2 < 0.35) {
        // Occasional back-throw into the corner!
        input.left = !towardLeft;
        input.right = !towardRight;
      }
      return input;
    }

    if (diff !== 'easy' && me.state === 'attack' && me.moveConnected && !me.def.moves[me.currentMove!].isSpecial) {
      // Cancel normal into special (Chun-Li cancels Lightning Legs into Spinning Bird Kick or Rising Star Kick!)
      input.special = true;
      if (isBlankaStyle) {
        if (r < 0.35) input.up = true; // Vertical Roll
      } else if (isChunStyle) {
        if (r < 0.45) {
          input.left = !towardLeft;
          input.right = !towardRight;
        } else if (r < 0.78) {
          input.up = true;
        }
      } else if ((isKenStyle || isGuileStyle) && r < 0.5) {
        input.up = true;
      } else if (r2 < 0.35) {
        input.left = !towardLeft;
        input.right = !towardRight;
      }
      return input;
    }

    if (state.tick % scaledEvery(isChunStyle ? 12 : 14) === 0) {
      if (isBlankaStyle && r < 0.32) {
        // Signature Blanka Electric Thunder shock-field!
        input.special = true;
      } else if (isChunStyle && r < 0.42) {
        // Signature Chun-Li Lightning Legs pressure!
        input.hk = true;
      } else if (r < 0.34) {
        input.lp = true;
      } else if (r < 0.62) {
        input.hp = true;
      } else if (r < 0.82) {
        input.down = r2 < 0.55;
        input.hk = true;
      } else {
        input.up = true;
        input.special = true;
      }
      return input;
    }

    // Slight shimmy back/forward
    if (r2 < (isGuileStyle ? 0.48 : 0.32)) {
      input.left = !towardLeft;
      input.right = !towardRight;
    }
    return input;
  }

  // 6. Mid-range footsies (1.55..3.6)
  if (dist < 3.6) {
    // Classic Guile tactic: walk forward behind his own Sonic Boom!
    const mySonicBoom = isGuileStyle
      ? state.projectiles.find((p) => p.ownerSlot === slot)
      : undefined;
    if (mySonicBoom) {
      input.left = towardLeft;
      input.right = towardRight;
      return input;
    }

    const attackCadence = scaledEvery(isKenStyle || isBlankaStyle || isChunStyle ? 17 : isGuileStyle ? 20 : 22);
    if (state.tick % attackCadence === 0) {
      if (isChunStyle) {
        if (r < 0.34) {
          // Chun-Li Star Kikoken footsie fireball!
          input.special = true;
          return input;
        }
        if (r < 0.62) {
          // Chun-Li Spinning Bird Kick blitz!
          input.special = true;
          input.left = !towardLeft;
          input.right = !towardRight;
          return input;
        }
        if (r < 0.84) {
          // Lightning Legs or Star Axe Kick overhead!
          if (r2 < 0.55) input.hk = true;
          else input.hp = true;
          return input;
        }
        input.up = true;
        input.left = towardLeft;
        input.right = towardRight;
        return input;
      }
      if (isBlankaStyle) {
        if (r < 0.46) {
          // Blanka Horizontal Rolling Attack cannonball!
          input.special = true;
          input.left = !towardLeft;
          input.right = !towardRight;
          return input;
        }
        if (r < 0.72) {
          // Blanka Amazon River Slide!
          input.down = true;
          input.hk = true;
          return input;
        }
        if (r < 0.88) {
          input.hp = true;
          return input;
        }
        // Wild Beast jump-in!
        input.up = true;
        input.left = towardLeft;
        input.right = towardRight;
        return input;
      }
      if (isKenStyle && r < 0.44) {
        // Ken Blaze Spin Kick gap-closer!
        input.special = true;
        input.left = !towardLeft;
        input.right = !towardRight;
        return input;
      }
      if (isGuileStyle && r < 0.58) {
        // Guile fast-recovery Sonic Boom pressure!
        input.special = true;
        return input;
      }
      if (isGuileStyle && r < 0.78) {
        // Guile Spinning Backfist or Sobat Kick poke!
        if (r2 < 0.5) input.hp = true;
        else input.hk = true;
        return input;
      }
      if (!isKenStyle && !isGuileStyle && r < 0.52) {
        // Ryu Plasma Hadouken zoning!
        input.special = true;
        return input;
      }
      if (r < 0.75) {
        input.hk = true;
        return input;
      }
      // Jump-in kick (Guile rarely jumps recklessly — prefers Rocket Knee gap-closer!)
      if (isGuileStyle) {
        input.special = true;
        input.left = !towardLeft;
        input.right = !towardRight;
        return input;
      }
      input.up = true;
      input.left = towardLeft;
      input.right = towardRight;
      return input;
    }

    // Airborne jump-in kick on descent
    if (me.y > 0.35 && me.vy < 1.0 && dist < 2.2) {
      input.hk = true;
      return input;
    }

    // Advance (Ken & Blanka rush aggressively; Guile holds crouch-charge spacing; Ryu paces)
    if (isGuileStyle && r >= 0.42 && r < 0.78) {
      input.down = true;
      input.left = !towardLeft;
      input.right = !towardRight;
      return input;
    }
    if (isKenStyle || isBlankaStyle || r < 0.65) {
      input.left = towardLeft;
      input.right = towardRight;
    }
    return input;
  }

  // 7. Long range (> 3.6): Blanka launches Rolling Attack; zoners throw fireballs!
  if (isBlankaStyle) {
    if (state.tick % scaledEvery(24) === 0 && r < 0.64) {
      input.special = true;
      input.left = !towardLeft;
      input.right = !towardRight;
      return input;
    }
    input.left = towardLeft;
    input.right = towardRight;
    return input;
  }

  const longCadence = scaledEvery(isKenStyle ? 34 : isGuileStyle ? 22 : 26);
  const longChance = isKenStyle ? 0.38 : isGuileStyle ? 0.82 : 0.74;
  if (state.tick % longCadence === 0 && r < longChance) {
    input.special = true;
    return input;
  }

  input.left = towardLeft;
  input.right = towardRight;
  return input;
}

function computePracticeDummyInput(state: FighterMatchState): FighterInput {
  if (state.challenge) return { ...EMPTY_INPUT, ...challengeDummyInput(state) };
  if (state.practiceDummy === 'cpu') {
    return computeCpuInput(state, 1);
  }
  const input: FighterInput = { ...EMPTY_INPUT };
  if (state.practiceDummy === 'stand') {
    return input;
  }
  // 'guard' mode: block high/mid/low attacks automatically (still vulnerable to close-range Throws!)
  const p1 = state.fighters[0];
  const dummy = state.fighters[1];
  const hasIncomingProj = state.projectiles.some((p) => p.ownerSlot === 0);
  if (p1.state === 'attack' || hasIncomingProj || dummy.state === 'block') {
    const towardLeft = p1.x < dummy.x;
    input.left = !towardLeft;
    input.right = towardLeft;
    if (p1.state === 'attack' && p1.currentMove) {
      const move = p1.def.moves[p1.currentMove];
      input.down = move.hitHeight === 'low';
    }
  }
  return input;
}

/**
 * Advances the deterministic Street Fighter simulation by 1 fixed 60Hz frame.
 */
export function stepMatchFrame(
  state: FighterMatchState,
  p1Input: FighterInput,
  p2InputRaw?: FighterInput,
): void {
  const dt = 1 / 60;
  state.tick += 1;
  state.audioQueue = [];
  state.voiceQueue = [];
  state.rumbleQueue = [];
  state.screenShake = Math.max(0, state.screenShake * 0.84 - 0.004);

  // Prune expired VFX
  state.vfxEvents = state.vfxEvents.filter((e) => state.tick - e.createdTick < e.lifeFrames);

  if (state.superFreezeFrames > 0) {
    state.superFreezeFrames -= 1;
    return;
  }

  if (state.hitstopFrames > 0) {
    state.hitstopFrames -= 1;
    return;
  }

  // Round intro countdown
  if (state.phase === 'intro') {
    state.phaseFrames -= 1;
    if (state.phaseFrames === 30) {
      state.bannerText = 'FIGHT!';
      state.bannerSubtext = '';
      state.audioQueue.push('round_bell');
      state.voiceQueue.push({ id: 'fight', channel: 'announcer', echo: true });
    }
    if (state.phaseFrames <= 0) {
      state.phase = 'fighting';
      state.bannerText = '';
      state.bannerSubtext = '';
    }
    return;
  }

  // Round end pause -> auto advance to next round
  if (state.phase === 'round_end') {
    state.phaseFrames -= 1;
    stepPhysics(state, dt);
    if (state.phaseFrames <= 0) {
      startNextRound(state);
    }
    return;
  }

  if (state.phase === 'match_end') {
    stepPhysics(state, dt);
    return;
  }

  // Active Fighting Phase!
  if (state.mode !== 'practice') {
    state.timerFrames = Math.max(0, state.timerFrames - 1);
  } else {
    state.timerFrames = ROUND_TIME_SECONDS * 60;
    // Auto-restore health & Super Meter in Practice mode once combos settle!
    const [f0, f1] = state.fighters;
    if (f0.state !== 'attack') {
      f0.superMeter = Math.min(100, f0.superMeter + 3);
    }
    if (
      f0.comboTimer === 0 &&
      (f0.state === 'idle' || f0.state === 'walk_fwd' || f0.state === 'walk_back' || f0.state === 'crouch')
    ) {
      f0.health = Math.min(f0.maxHealth, f0.health + 24);
    }
    if (
      f1.comboTimer === 0 &&
      (f1.state === 'idle' || f1.state === 'walk_fwd' || f1.state === 'walk_back' || f1.state === 'crouch')
    ) {
      f1.health = Math.min(f1.maxHealth, f1.health + 24);
      f1.superMeter = Math.min(100, f1.superMeter + 2);
    }
  }

  const p2Input =
    state.mode === 'practice'
      ? computePracticeDummyInput(state)
      : state.mode !== '2p_local'
        ? computeCpuInput(state, 1)
        : (p2InputRaw ?? EMPTY_INPUT);
  const inputs: [FighterInput, FighterInput] = [
    state.mode === 'cpu_cpu' ? computeCpuInput(state, 0) : p1Input,
    p2Input,
  ];

  updateActorControl(state, state.fighters[0], state.fighters[1], inputs[0]);
  updateActorControl(state, state.fighters[1], state.fighters[0], inputs[1]);

  stepPhysics(state, dt);
  resolveMeleeCombat(state, inputs);
  stepProjectiles(state, dt, inputs);
  if (state.mode !== 'practice') {
    checkRoundCompletion(state);
  }
}
