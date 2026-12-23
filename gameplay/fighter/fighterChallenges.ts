import type { FighterActor, FighterInput, FighterMatchState, FighterProjectile } from './fighterEngine';
import type { FighterId, MoveId } from './fighterRoster';

const SPECIALTY: Record<FighterId, { title: string; goal: string; distance: number }> = {
  xgod: { title: 'Jab into flame', goal: 'Step in and land X-Jab. As it connects, use Up + Special to cancel into Flame X-Uppercut.', distance: 2.45 },
  killer_kai: { title: 'Long-range plasma', goal: 'Stay at long range and land Plasma Hadouken with a neutral Special.', distance: 5.6 },
  nico: { title: 'Protect the sky', goal: 'Let the rival jump toward you. Use Up + Special to catch them with Flash Kick.', distance: 3.2 },
  barrett: { title: 'Slide under fire', goal: 'As the blue shot approaches, use Down + Kick to slide beneath it and hit Kai.', distance: 3.5 },
  zgod: { title: 'Tip of the kick', goal: 'Land Lightning Legs with Kick from its outer range. Start with a single tap from here.', distance: 2.3 },
  ezra: { title: 'Molten boulder', goal: 'Hurl a Magma Boulder with neutral Special to scorch the rival from mid-range.', distance: 4.4 },
  elytron: { title: 'Pulse rush', goal: 'Launch Pulse Storm with Back + Special to shred the rival across mid-range.', distance: 3.2 },
  teleportation_c: { title: 'Blink ambush', goal: 'Use Back + Special to close the gap instantly with Blink Cyclone.', distance: 3.4 },
  shadow_kid: { title: 'Gravity trap', goal: 'Fire a multi-hit Gravity Singularity with neutral Special from long range.', distance: 5.0 },
  turkey_king: { title: 'Royal staff reach', goal: 'Land Royal Staff Slam with Heavy from mid-range.', distance: 2.4 },
  killer_klause: { title: 'Gift delivery', goal: 'Fire the Gift Launcher with neutral Special from across the arena.', distance: 4.8 },
  void_regent: { title: 'Sovereign wave', goal: 'Command the arena by landing Amethyst Wave with neutral Special.', distance: 5.0 },
};

export const PRACTICE_CHALLENGES = {
  specialty: 'Signature drill',
  anti_air: 'Stop a jump-in',
  punish: 'Block and punish',
} as const;

export type PracticeChallengeId = keyof typeof PRACTICE_CHALLENGES;

export interface PracticeChallenge {
  id: PracticeChallengeId;
  title: string;
  goal: string;
  result: 'active' | 'cleared' | 'missed';
  readout: string;
  checkpoint: number | null;
}

export function createPracticeChallenge(id: PracticeChallengeId, fighter: FighterId) {
  const setup = id === 'specialty' ? SPECIALTY[fighter] : id === 'anti_air'
    ? { title: PRACTICE_CHALLENGES.anti_air, distance: 3.2, goal: 'Use Up + Special to hit the rival while they are still airborne.' }
    : { title: PRACTICE_CHALLENGES.punish, distance: 1.1, goal: 'Hold Back at the wall to block Barrett’s Wild Maul. Release Back and jab before he recovers.' };
  const challenge: PracticeChallenge = { id, title: setup.title, goal: setup.goal, result: 'active', readout: '', checkpoint: null };
  return { challenge, distance: setup.distance };
}

export function challengeOpponent(id: PracticeChallengeId | undefined, fighter: FighterId, opponent: FighterId): FighterId {
  if (id === 'punish') return 'barrett';
  return id === 'specialty' && fighter === 'barrett' ? 'killer_kai' : opponent;
}

function clear(challenge: PracticeChallenge, readout: string) {
  challenge.result = 'cleared';
  challenge.readout = readout;
}

function miss(challenge: PracticeChallenge, readout: string) {
  challenge.result = 'missed';
  challenge.readout = readout;
}

export function recordChallengeMove(state: FighterMatchState, actor: FighterActor, move: MoveId) {
  const challenge = state.challenge;
  if (challenge?.id !== 'specialty' || challenge.result !== 'active' || actor.slot !== 0) return;
  if (actor.fighterId === 'xgod' && !(move === 'uppercut' && actor.currentMove === 'lightPunch' && actor.state === 'attack')) {
    challenge.checkpoint = null;
    challenge.readout = '';
  }
  if (actor.fighterId === 'barrett' && move === 'lowKick') {
    challenge.checkpoint = null;
    challenge.readout = '';
  }
}

export function challengeDummyInput(state: FighterMatchState): Partial<FighterInput> {
  const challenge = state.challenge;
  if (!challenge || challenge.result !== 'active') return {};
  const [player, dummy] = state.fighters;
  const seconds = challenge.id === 'anti_air' || challenge.id === 'punish' || player.fighterId === 'nico' || player.fighterId === 'barrett' ? 5 : 15;
  if (state.tick >= seconds * 60) {
    miss(challenge, 'Try again and use the opening shown in the drill.');
    return {};
  }
  if (challenge.id === 'punish') return { hp: state.tick === 75 };
  if (challenge.id === 'anti_air' || player.fighterId === 'nico') {
    if (state.tick === 65) return { up: true, left: player.x < dummy.x, right: player.x > dummy.x };
    return { hk: state.tick === 91 };
  }
  if (player.fighterId === 'barrett') return { special: state.tick === 80 };
  return {};
}

export function recordChallengeHit(
  state: FighterMatchState, attacker: FighterActor, defender: FighterActor, move: MoveId, blocked: boolean,
) {
  const challenge = state.challenge;
  if (!challenge || challenge.result !== 'active') return;
  if (attacker.slot === 1) {
    if (!blocked) miss(challenge, 'The rival hit you. Retry and wait for the opening.');
    else if (challenge.id === 'punish' && move === 'heavyPunch') {
      challenge.checkpoint = state.tick;
      challenge.readout = 'Blocked. Jab as soon as you can move.';
    }
    return;
  }
  if (blocked) return;

  if (challenge.id === 'punish') {
    const rivalMove = defender.currentMove && defender.def.moves[defender.currentMove];
    if (challenge.checkpoint !== null && move === 'lightPunch' && rivalMove?.id === 'heavyPunch' &&
        defender.stateFrame >= rivalMove.startupFrames + rivalMove.activeFrames) clear(challenge, 'Clean punish.');
    return;
  }
  if (challenge.id === 'anti_air' || attacker.fighterId === 'nico') {
    if (move === 'uppercut' && defender.y > .35) clear(challenge, 'Jump-in stopped.');
    return;
  }
  const distance = Math.abs(attacker.x - defender.x);
  switch (attacker.fighterId) {
    case 'xgod':
      if (move === 'lightPunch') {
        challenge.checkpoint = state.tick;
        challenge.readout = 'Jab landed. Cancel into your uppercut.';
      }
      if (move === 'uppercut' && challenge.checkpoint !== null && defender.state === 'hitstun') clear(challenge, 'Jab converted into Flame X-Uppercut.');
      break;
    case 'killer_kai':
      if (move === 'fireball' && distance >= 3.5) clear(challenge, 'Plasma landed from long range.');
      break;
    case 'barrett':
      if (move === 'lowKick' && challenge.checkpoint !== null) clear(challenge, 'Shot avoided and slide landed.');
      break;
    case 'zgod':
      if (move === 'kick' && distance >= 1.95) clear(challenge, 'Lightning Legs landed at the tip.');
      break;
    case 'ezra':
      if (move === 'fireball') clear(challenge, 'Magma Boulder landed cleanly.');
      break;
    case 'elytron':
      if (move === 'spinKick') clear(challenge, 'Pulse Storm shredded the rival.');
      break;
    case 'teleportation_c':
      if (move === 'spinKick') clear(challenge, 'Blink Cyclone caught the rival.');
      break;
    case 'shadow_kid':
      if (move === 'fireball' && distance >= 3.0) clear(challenge, 'Gravity Singularity trapped the rival.');
      break;
    case 'turkey_king':
      if (move === 'heavyPunch') clear(challenge, 'Royal Staff Slam connected.');
      break;
    case 'killer_klause':
      if (move === 'fireball') clear(challenge, 'Gift Launcher delivered.');
      break;
    case 'void_regent':
      if (move === 'fireball') clear(challenge, 'Amethyst Wave struck true.');
      break;
  }
}

export function recordChallengeSlide(state: FighterMatchState, projectile: FighterProjectile, hurtboxTop: number) {
  const challenge = state.challenge;
  const player = state.fighters[0];
  const shotBottom = projectile.y - projectile.radius;
  if (challenge?.id !== 'specialty' || challenge.result !== 'active' || challenge.checkpoint !== null ||
      player.fighterId !== 'barrett' || player.currentMove !== 'lowKick' || projectile.ownerSlot !== 1 ||
      Math.abs(projectile.x - player.x) > projectile.radius || shotBottom < hurtboxTop || shotBottom >= player.y + 1.18) return;
  challenge.checkpoint = state.tick;
  challenge.readout = 'Under the shot. Connect with the slide.';
}
