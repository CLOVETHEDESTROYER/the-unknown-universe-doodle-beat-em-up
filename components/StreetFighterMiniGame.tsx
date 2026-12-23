import React, { useCallback, useEffect, useRef, useState } from 'react';
import { fighterAudio } from '../gameplay/fighter/fighterAudio';
import {
  createMatchState,
  EMPTY_INPUT,
  getActiveSuperFinish,
  ROUNDS_TO_WIN,
  stepMatchFrame,
  type CpuDifficulty,
  type FighterInput,
  type FighterMatchMode,
  type FighterMatchState,
  type PracticeDummyMode,
} from '../gameplay/fighter/fighterEngine';
import {
  findFirstPressedPadButton,
  formatPadButtonName,
  GamepadMenuRepeater,
  getConnectedFighterGamepads,
  getFighterButtonMap,
  pollFighterGamepadCombat,
  pollFighterGamepadMenu,
  resetFighterButtonMap,
  setFighterButtonMap,
  triggerFighterGamepadRumble,
  type ConnectedGamepadInfo,
  type FighterButtonMap,
} from '../gameplay/fighter/fighterGamepad';
import {
  FIGHTER_ROSTER,
  getFighterDef,
  SELECT_ROSTER_SLOTS,
  type FighterId,
  type SelectRosterSlot,
} from '../gameplay/fighter/fighterRoster';
import { FighterCanvas2DStage, selectSpriteFrame } from '../gameplay/fighter/fighterCanvas2DStage';
import { ARCADE_ARENA_TOUR, FIGHTER_ARENA_IDS, FIGHTER_ARENAS, type FighterArenaId } from '../gameplay/fighter/fighterArenas';
import { PRACTICE_CHALLENGES, type PracticeChallenge, type PracticeChallengeId } from '../gameplay/fighter/fighterChallenges';
import {
  readFighterRecords,
  recordFighterMatchOutcome,
  recordPracticeDrillClear,
  type FighterRecords,
} from '../gameplay/fighter/fighterRecords';
import { mobileImagePath } from '../gameplay/mobileRuntime';

const SELECT_GRID_COLS = 6;
const TOTAL_ARCADE_STAGES = 5;

interface InputHistoryEntry {
  id: number;
  dirArrow: string;
  buttons: string[];
}

const DIR_ARROWS: Record<number, string> = {
  1: '↙',
  2: '↓',
  3: '↘',
  4: '←',
  5: '•',
  6: '→',
  7: '↖',
  8: '↑',
  9: '↗',
};

function buildArcadeLadder(p1Id: FighterId): FighterId[] {
  const finalBoss: FighterId = p1Id === 'void_regent' ? 'xgod' : 'void_regent';
  const pool = FIGHTER_ROSTER.map((f) => f.id).filter((id) => id !== p1Id && id !== finalBoss);
  // Deterministic varied 4-rival gauntlet rotated by fighter index, culminating in Void Regent!
  const seed = Math.max(0, FIGHTER_ROSTER.findIndex((f) => f.id === p1Id));
  const rivals: FighterId[] = [];
  for (let i = 0; i < 4 && i < pool.length; i++) {
    rivals.push(pool[(seed * 2 + i * 2) % pool.length]);
  }
  // Deduplicate defensively while preserving 4 unique rivals
  const unique = [...new Set(rivals)];
  for (const id of pool) {
    if (unique.length >= 4) break;
    if (!unique.includes(id)) unique.push(id);
  }
  return [...unique.slice(0, 4), finalBoss];
}

interface StreetFighterMiniGameProps {
  onExit: () => void;
  autoStart?: boolean;
}

type ScreenPhase = 'select' | 'match';

interface HudSnapshot {
  round: number;
  phase: FighterMatchState['phase'];
  timer: number;
  bannerText: string;
  bannerSubtext: string;
  winnerSlot: FighterMatchState['winnerSlot'];
  p1: {
    id: FighterId;
    name: string;
    archetype: string;
    accentColor: string;
    portraitUrl: string;
    headshotUrl: string;
    hp: number;
    maxHp: number;
    superMeter: number;
    roundWins: number;
    comboCount: number;
    moveLabel: string;
  };
  p2: {
    id: FighterId;
    name: string;
    archetype: string;
    accentColor: string;
    portraitUrl: string;
    headshotUrl: string;
    hp: number;
    maxHp: number;
    superMeter: number;
    roundWins: number;
    comboCount: number;
    moveLabel: string;
  };
  callout: string;
  modelsReady: boolean;
  challenge?: PracticeChallenge;
  superFinish: string | null;
}

function makeHudSnapshot(state: FighterMatchState, modelsReady: boolean): HudSnapshot {
  const [f0, f1] = state.fighters;
  const recentLabel = [...state.vfxEvents].reverse().find((v) => v.label)?.label ?? '';
  const finish = getActiveSuperFinish(state);
  return {
    round: state.round,
    phase: state.phase,
    timer: Math.ceil(state.timerFrames / 60),
    bannerText: state.bannerText,
    bannerSubtext: state.bannerSubtext,
    winnerSlot: state.winnerSlot,
    p1: {
      id: f0.fighterId,
      name: f0.def.name,
      archetype: f0.def.archetype,
      accentColor: f0.def.accentColor,
      portraitUrl: f0.def.portraitUrl,
      headshotUrl: f0.def.headshotUrl,
      hp: f0.health,
      maxHp: f0.maxHealth,
      superMeter: Math.floor(f0.superMeter),
      roundWins: f0.roundWins,
      comboCount: f0.comboCount,
      moveLabel: f0.lastMoveLabel,
    },
    p2: {
      id: f1.fighterId,
      name: f1.def.name,
      archetype: f1.def.archetype,
      accentColor: f1.def.accentColor,
      portraitUrl: f1.def.portraitUrl,
      headshotUrl: f1.def.headshotUrl,
      hp: f1.health,
      maxHp: f1.maxHealth,
      superMeter: Math.floor(f1.superMeter),
      roundWins: f1.roundWins,
      comboCount: f1.comboCount,
      moveLabel: f1.lastMoveLabel,
    },
    callout: recentLabel,
    modelsReady,
    challenge: state.challenge ? { ...state.challenge } : undefined,
    superFinish: finish?.slot === undefined ? null : state.fighters[finish.slot].def.moves.super.displayName,
  };
}

function moveGridCursor(index: number, dx: number, dy: number, total: number, cols: number): number {
  const rows = Math.ceil(total / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const nextCol = (col + dx + cols) % cols;
  const nextRow = (row + dy + rows) % rows;
  const candidate = nextRow * cols + nextCol;
  if (candidate < total) return candidate;
  return total - 1;
}

function mergeInput(a: FighterInput, b: FighterInput): FighterInput {
  return {
    left: a.left || b.left,
    right: a.right || b.right,
    up: a.up || b.up,
    down: a.down || b.down,
    lp: a.lp || b.lp,
    hp: a.hp || b.hp,
    hk: a.hk || b.hk,
    special: a.special || b.special,
    superBtn: a.superBtn || b.superBtn,
    block: Boolean(a.block || b.block),
  };
}

const StreetFighterMiniGame: React.FC<StreetFighterMiniGameProps> = ({ onExit, autoStart = false }) => {
  const [screen, setScreen] = useState<ScreenPhase>(autoStart ? 'match' : 'select');
  const [mode, setMode] = useState<FighterMatchMode>('1p_cpu');
  const [cpuDifficulty, setCpuDifficulty] = useState<CpuDifficulty>('arcade');
  const [practiceDummy, setPracticeDummy] = useState<PracticeDummyMode>('stand');
  const [arena, setArena] = useState<FighterArenaId>('rooftop');
  const [showHitboxes, setShowHitboxes] = useState<boolean>(false);
  const [arcadeStage, setArcadeStage] = useState<number>(1);
  const [p1Choice, setP1Choice] = useState<FighterId>('xgod');
  const [p2Choice, setP2Choice] = useState<FighterId>('killer_kai');
  const [p1CursorIdx, setP1CursorIdx] = useState<number>(0);
  const [p2CursorIdx, setP2CursorIdx] = useState<number>(1);
  const [activeSlot, setActiveSlot] = useState<'p1' | 'p2'>('p1');
  const [p1Locked, setP1Locked] = useState<boolean>(false);
  const [p2Locked, setP2Locked] = useState<boolean>(false);
  const [lockedNotice, setLockedNotice] = useState<string>('');
  const [connectedPads, setConnectedPads] = useState<ConnectedGamepadInfo[]>(() => getConnectedFighterGamepads());
  const [buttonMap, setButtonMapState] = useState<FighterButtonMap>(() => getFighterButtonMap());
  const [showRemapModal, setShowRemapModal] = useState<boolean>(false);
  const [listeningAction, setListeningAction] = useState<keyof FighterButtonMap | null>(null);
  const [inputHistory, setInputHistory] = useState<InputHistoryEntry[]>([]);
  const [showMoveList, setShowMoveList] = useState(false);
  const [isMatchPaused, setIsMatchPaused] = useState(false);
  const [voicesMuted, setVoicesMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(() => fighterAudio.isMusicMuted());
  const [records, setRecords] = useState<FighterRecords>(() => readFighterRecords());
  const [lastGoldReward, setLastGoldReward] = useState<number>(0);
  const [matchNonce, setMatchNonce] = useState(1);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<FighterCanvas2DStage | null>(null);
  const showHitboxesRef = useRef<boolean>(false);
  showHitboxesRef.current = showHitboxes;
  const isMatchPausedRef = useRef<boolean>(false);
  isMatchPausedRef.current = isMatchPaused;
  const recordedMatchNonceRef = useRef<number>(0);
  const recordedDrillKeyRef = useRef<string>('');
  const screenRef = useRef<ScreenPhase>(screen);
  screenRef.current = screen;
  const inputHistoryRef = useRef<{ lastSig: string; nextId: number; items: InputHistoryEntry[] }>({
    lastSig: '5:',
    nextId: 1,
    items: [],
  });
  const matchRef = useRef<FighterMatchState>(createMatchState('xgod', 'killer_kai', '1p_cpu'));
  const keysDownRef = useRef<Set<string>>(new Set());
  const pendingTapKeysRef = useRef<Set<string>>(new Set());
  const virtualP1Ref = useRef<FighterInput>({ ...EMPTY_INPUT });
  const p1MenuRepeaterRef = useRef<GamepadMenuRepeater>(new GamepadMenuRepeater());
  const p2MenuRepeaterRef = useRef<GamepadMenuRepeater>(new GamepadMenuRepeater());
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);
  const lockedNoticeTimerRef = useRef<number | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => makeHudSnapshot(matchRef.current, false));
  const [trailHp, setTrailHp] = useState<[number, number]>([100, 100]);

  const flashLockedNotice = useCallback((msg: string) => {
    setLockedNotice(msg);
    if (lockedNoticeTimerRef.current !== null) {
      window.clearTimeout(lockedNoticeTimerRef.current);
    }
    lockedNoticeTimerRef.current = window.setTimeout(() => {
      setLockedNotice('');
      lockedNoticeTimerRef.current = null;
    }, 1800);
  }, []);

  // Track live USB controller connect / disconnect events + lightweight poll for Chrome wake-on-button
  useEffect(() => {
    const syncPads = () => {
      const next = getConnectedFighterGamepads();
      setConnectedPads((prev) => {
        if (prev.length === next.length && prev.every((p, i) => p.index === next[i].index && p.name === next[i].name)) {
          return prev;
        }
        return next;
      });
    };
    window.addEventListener('gamepadconnected', syncPads);
    window.addEventListener('gamepaddisconnected', syncPads);
    const interval = window.setInterval(syncPads, 750);
    return () => {
      window.removeEventListener('gamepadconnected', syncPads);
      window.removeEventListener('gamepaddisconnected', syncPads);
      window.clearInterval(interval);
      if (lockedNoticeTimerRef.current !== null) {
        window.clearTimeout(lockedNoticeTimerRef.current);
      }
    };
  }, []);

  // Preload all 41 Street Fighter announcer & character voice buffers on mount for zero-latency callouts!
  useEffect(() => {
    fighterAudio.preloadVoices();
    return () => {
      fighterAudio.stopAllVoices();
    };
  }, []);

  const toggleVoicesMuted = () => {
    setVoicesMuted((prev) => {
      const next = !prev;
      fighterAudio.setMuted(next);
      return next;
    });
  };

  const startMatch = useCallback(
    (
      overrideP1?: FighterId,
      overrideP2?: FighterId,
      overrideMode?: FighterMatchMode,
      overrideStage?: number,
    ) => {
      const f1 = overrideP1 ?? p1Choice;
      const m = overrideMode ?? mode;
      const stageNum = m === 'arcade_ladder' ? (overrideStage ?? 1) : 1;
      const ladder = buildArcadeLadder(f1);
      const f2 =
        m === 'arcade_ladder'
          ? (overrideP2 ?? ladder[Math.min(ladder.length - 1, stageNum - 1)])
          : (overrideP2 ?? p2Choice);

      if (m === 'arcade_ladder') {
        setArcadeStage(stageNum);
        setP2Choice(f2);
        const tourArena = ARCADE_ARENA_TOUR[(stageNum - 1) % ARCADE_ARENA_TOUR.length];
        setArena(tourArena);
      }

      fighterAudio.stopAllVoices();
      fighterAudio.resetMatchLog();
      fighterAudio.preloadVoices();
      matchRef.current = createMatchState(f1, f2, m, {
        cpuDifficulty,
        practiceDummy,
        arcadeStage: stageNum,
      });
      setLastGoldReward(0);
      inputHistoryRef.current = { lastSig: '5:', nextId: 1, items: [] };
      setInputHistory([]);
      setTrailHp([100, 100]);
      setHud(makeHudSnapshot(matchRef.current, Boolean(stageRef.current?.areModelsLoaded())));
      setShowMoveList(false);
      setShowRemapModal(false);
      setListeningAction(null);
      setP1Locked(false);
      setP2Locked(false);
      setScreen('match');
      setMatchNonce((n) => n + 1);
    },
    [p1Choice, p2Choice, mode, cpuDifficulty, practiceDummy],
  );

  const advanceArcadeStage = useCallback(() => {
    const nextStage = Math.min(TOTAL_ARCADE_STAGES, arcadeStage + 1);
    const ladder = buildArcadeLadder(p1Choice);
    const nextRival = ladder[Math.min(ladder.length - 1, nextStage - 1)];
    startMatch(p1Choice, nextRival, 'arcade_ladder', nextStage);
  }, [arcadeStage, p1Choice, startMatch]);

  const cyclePracticeDummy = useCallback(() => {
    setPracticeDummy((prev) => {
      const next: PracticeDummyMode = prev === 'stand' ? 'guard' : prev === 'guard' ? 'cpu' : 'stand';
      matchRef.current.practiceDummy = next;
      return next;
    });
  }, []);

  const resetPractice = useCallback((challenge?: PracticeChallengeId) => {
    if (matchRef.current.mode !== 'practice') return;
    const p1 = matchRef.current.fighters[0];
    matchRef.current = createMatchState(p1.fighterId, p2Choice, 'practice', {
      cpuDifficulty,
      practiceDummy: matchRef.current.practiceDummy,
      challenge,
    });
    keysDownRef.current.clear();
    pendingTapKeysRef.current.clear();
    virtualP1Ref.current = { ...EMPTY_INPUT };
    inputHistoryRef.current = { lastSig: '5:', nextId: 1, items: [] };
    setInputHistory([]);
    setLastGoldReward(0);
    setTrailHp([100, 100]);
    setHud(makeHudSnapshot(matchRef.current, false));
    setMatchNonce(n => n + 1);
  }, [cpuDifficulty, p2Choice]);

  // Live USB gamepad button capture when Remap Modal is listening for an action!
  useEffect(() => {
    if (!showRemapModal || !listeningAction) return;
    let rafId = 0;
    let armed = false;
    const pollBind = () => {
      const pressed = findFirstPressedPadButton();
      if (!armed) {
        // Wait until all buttons are released first so clicking with pad doesn't instant-bind A
        if (pressed === null) armed = true;
      } else if (pressed !== null) {
        const updated = setFighterButtonMap({
          ...getFighterButtonMap(),
          [listeningAction]: pressed,
        });
        setButtonMapState(updated);
        setListeningAction(null);
        fighterAudio.play('hit_light');
        triggerFighterGamepadRumble('both', 'light');
        return;
      }
      rafId = window.requestAnimationFrame(pollBind);
    };
    rafId = window.requestAnimationFrame(pollBind);
    return () => window.cancelAnimationFrame(rafId);
  }, [showRemapModal, listeningAction]);

  const pickRosterSlot = useCallback(
    (slotIndex: number, target: 'p1' | 'p2', lockAfterPick = false) => {
      const entry = SELECT_ROSTER_SLOTS[slotIndex];
      if (!entry) return;
      if (target === 'p1') {
        setP1CursorIdx(slotIndex);
      } else {
        setP2CursorIdx(slotIndex);
      }
      if (!entry.playable || !entry.fighterId) {
        if (lockAfterPick) {
          fighterAudio.play('block');
          flashLockedNotice(`${entry.name} is coming soon to Universe Fighter VS!`);
        }
        return;
      }
      fighterAudio.play('whiff');
      if (target === 'p1') {
        setP1Choice(entry.fighterId);
        if (mode === 'arcade_ladder') {
          const stage1Rival = buildArcadeLadder(entry.fighterId)[0];
          setP2Choice(stage1Rival);
          const rIdx = SELECT_ROSTER_SLOTS.findIndex((s) => s.fighterId === stage1Rival);
          if (rIdx >= 0) setP2CursorIdx(rIdx);
        }
        if (lockAfterPick) {
          setP1Locked(true);
          if (mode !== '2p_local' && mode !== 'arcade_ladder') setActiveSlot('p2');
        }
      } else {
        setP2Choice(entry.fighterId);
        if (lockAfterPick) {
          setP2Locked(true);
        }
      }
    },
    [flashLockedNotice, mode],
  );

  const selectStateRef = useRef({
    mode,
    showRemapModal,
    activeSlot,
    p1CursorIdx,
    p2CursorIdx,
    p1Choice,
    p2Choice,
    p1Locked,
    p2Locked,
    startMatch,
    flashLockedNotice,
  });
  selectStateRef.current = {
    mode,
    showRemapModal,
    activeSlot,
    p1CursorIdx,
    p2CursorIdx,
    p1Choice,
    p2Choice,
    p1Locked,
    p2Locked,
    startMatch,
    flashLockedNotice,
  };

  // Character Select keyboard + USB Gamepad scrolling across the 6x2 headshot grid!
  // Uses selectStateRef so the rAF loop & GamepadMenuRepeater NEVER reset when scrolling!
  useEffect(() => {
    if (screen !== 'select') return;
    p1MenuRepeaterRef.current.reset();
    p2MenuRepeaterRef.current.reset();

    const stepCursor = (who: 'p1' | 'p2', dx: number, dy: number) => {
      fighterAudio.play('whiff');
      if (who === 'p1') {
        setP1Locked(false);
        setP1CursorIdx((idx) => {
          const next = moveGridCursor(idx, dx, dy, SELECT_ROSTER_SLOTS.length, SELECT_GRID_COLS);
          selectStateRef.current.p1CursorIdx = next;
          const entry = SELECT_ROSTER_SLOTS[next];
          if (entry?.playable && entry.fighterId) {
            setP1Choice(entry.fighterId);
            selectStateRef.current.p1Choice = entry.fighterId;
          }
          return next;
        });
      } else {
        setP2Locked(false);
        setP2CursorIdx((idx) => {
          const next = moveGridCursor(idx, dx, dy, SELECT_ROSTER_SLOTS.length, SELECT_GRID_COLS);
          selectStateRef.current.p2CursorIdx = next;
          const entry = SELECT_ROSTER_SLOTS[next];
          if (entry?.playable && entry.fighterId) {
            setP2Choice(entry.fighterId);
            selectStateRef.current.p2Choice = entry.fighterId;
          }
          return next;
        });
      }
    };

    const confirmSlot = (who: 'p1' | 'p2') => {
      const st = selectStateRef.current;
      const idx = who === 'p1' ? st.p1CursorIdx : st.p2CursorIdx;
      const entry = SELECT_ROSTER_SLOTS[idx];
      if (!entry || !entry.playable || !entry.fighterId) {
        fighterAudio.play('block');
        st.flashLockedNotice(`${entry?.name ?? 'This fighter'} is coming soon — pick a highlighted fighter!`);
        return;
      }
      if (who === 'p1') {
        setP1Choice(entry.fighterId);
        if (st.mode === 'arcade_ladder') {
          const stage1Rival = buildArcadeLadder(entry.fighterId)[0];
          st.startMatch(entry.fighterId, stage1Rival, 'arcade_ladder', 1);
          return;
        }
        if (st.mode !== '2p_local') {
          if (st.p1Locked) {
            st.startMatch(entry.fighterId, st.p2Choice, st.mode);
          } else {
            setP1Locked(true);
            setActiveSlot('p2');
            fighterAudio.play('hit_light');
          }
        } else {
          setP1Locked(true);
          fighterAudio.play('hit_light');
          if (st.p2Locked) st.startMatch(entry.fighterId, st.p2Choice, st.mode);
        }
      } else {
        setP2Choice(entry.fighterId);
        if (st.mode !== '2p_local') {
          st.startMatch(st.p1Choice, entry.fighterId, st.mode);
        } else {
          setP2Locked(true);
          fighterAudio.play('hit_light');
          if (st.p1Locked) st.startMatch(st.p1Choice, entry.fighterId, st.mode);
        }
      }
    };

    const onSelectKeyDown = (e: KeyboardEvent) => {
      const st = selectStateRef.current;
      if (st.showRemapModal) {
        if (e.code === 'Escape') {
          setListeningAction(null);
          setShowRemapModal(false);
        }
        return;
      }
      const code = e.code;
      const is1P = st.mode !== '2p_local';
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'Tab') {
        setActiveSlot((s) => (s === 'p1' ? 'p2' : 'p1'));
        return;
      }
      if (code === 'Escape') {
        if (st.activeSlot === 'p2' && is1P) {
          setActiveSlot('p1');
          setP1Locked(false);
        }
        return;
      }
      if (code === 'KeyV') {
        setArena((current) => FIGHTER_ARENA_IDS[(FIGHTER_ARENA_IDS.indexOf(current) + 1) % FIGHTER_ARENA_IDS.length]);
        return;
      }
      if (code === 'Enter') {
        st.startMatch();
        return;
      }
      // P1 / active cursor navigation
      const p1Target = is1P ? st.activeSlot : 'p1';
      if (code === 'KeyA' || (is1P && code === 'ArrowLeft')) stepCursor(p1Target, -1, 0);
      else if (code === 'KeyD' || (is1P && code === 'ArrowRight')) stepCursor(p1Target, 1, 0);
      else if (code === 'KeyW' || (is1P && code === 'ArrowUp')) stepCursor(p1Target, 0, -1);
      else if (code === 'KeyS' || (is1P && code === 'ArrowDown')) stepCursor(p1Target, 0, 1);
      else if (code === 'Space' || code === 'KeyF') confirmSlot(p1Target);
      // 2P keyboard cursor navigation
      else if (!is1P && code === 'ArrowLeft') stepCursor('p2', -1, 0);
      else if (!is1P && code === 'ArrowRight') stepCursor('p2', 1, 0);
      else if (!is1P && code === 'ArrowUp') stepCursor('p2', 0, -1);
      else if (!is1P && code === 'ArrowDown') stepCursor('p2', 0, 1);
      else if (!is1P && code === 'KeyJ') confirmSlot('p2');
    };

    window.addEventListener('keydown', onSelectKeyDown);

    // 60Hz USB Gamepad polling on Character Select screen (supports 1P and 2P controllers!)
    let rafId = 0;
    const pollSelectPads = (now: number) => {
      const st = selectStateRef.current;
      if (st.showRemapModal) {
        rafId = window.requestAnimationFrame(pollSelectPads);
        return;
      }
      const p1Ev = p1MenuRepeaterRef.current.sample(pollFighterGamepadMenu(0), now);
      const p1Target = st.mode !== '2p_local' ? st.activeSlot : 'p1';

      if (p1Ev.left) stepCursor(p1Target, -1, 0);
      else if (p1Ev.right) stepCursor(p1Target, 1, 0);
      if (p1Ev.up) stepCursor(p1Target, 0, -1);
      else if (p1Ev.down) stepCursor(p1Target, 0, 1);

      if (p1Ev.lb || p1Ev.rb) {
        setActiveSlot((s) => (s === 'p1' ? 'p2' : 'p1'));
      }
      if (p1Ev.select) {
        setMode((m) =>
          m === '1p_cpu'
            ? 'arcade_ladder'
            : m === 'arcade_ladder'
              ? 'practice'
              : m === 'practice'
                ? '2p_local'
                : m === '2p_local'
                  ? 'cpu_cpu'
                  : '1p_cpu',
        );
      }
      if (p1Ev.alt2) {
        setArena((current) => FIGHTER_ARENA_IDS[(FIGHTER_ARENA_IDS.indexOf(current) + 1) % FIGHTER_ARENA_IDS.length]);
      }
      if (p1Ev.confirm) {
        confirmSlot(p1Target);
      }
      if (p1Ev.cancel) {
        if (st.mode !== '2p_local' && st.activeSlot === 'p2') {
          setActiveSlot('p1');
          setP1Locked(false);
        } else if (st.p1Locked) {
          setP1Locked(false);
        }
      }
      if (p1Ev.start) {
        st.startMatch();
      }

      // Second USB Controller independently scrolls P2 headshot cursor in 2P Local VS!
      if (st.mode === '2p_local') {
        const p2Ev = p2MenuRepeaterRef.current.sample(pollFighterGamepadMenu(1), now);
        if (p2Ev.left) stepCursor('p2', -1, 0);
        else if (p2Ev.right) stepCursor('p2', 1, 0);
        if (p2Ev.up) stepCursor('p2', 0, -1);
        else if (p2Ev.down) stepCursor('p2', 0, 1);
        if (p2Ev.confirm) confirmSlot('p2');
        if (p2Ev.cancel) setP2Locked(false);
        if (p2Ev.start) st.startMatch();
      }

      rafId = window.requestAnimationFrame(pollSelectPads);
    };
    rafId = window.requestAnimationFrame(pollSelectPads);

    return () => {
      window.removeEventListener('keydown', onSelectKeyDown);
      window.cancelAnimationFrame(rafId);
    };
  }, [screen]);

  // Keyboard listener for 1P & 2P local controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement) return;
      fighterAudio.unlockMusic();
      const code = e.code;
      if (screenRef.current === 'match' && !e.repeat && (code === 'Escape' || code === 'KeyP')) {
        if (matchRef.current.phase !== 'match_end') {
          e.preventDefault();
          setIsMatchPaused((v) => !v);
          return;
        }
      }
      if (
        [
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Space',
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'KeyF',
          'KeyG',
          'KeyH',
          'KeyE',
          'KeyR',
          'KeyT',
          'KeyJ',
          'KeyK',
          'KeyL',
          'KeyO',
          'KeyU',
          'KeyI',
        ].includes(code)
      ) {
        e.preventDefault();
      }
      if (!e.repeat) {
        pendingTapKeysRef.current.add(code);
      }
      keysDownRef.current.add(code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysDownRef.current.clear();
      pendingTapKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Background music lifecycle: Select theme vs Arena fight BGM, auto-ducked on Pause/Super/KO
  useEffect(() => {
    const url = screen === 'select' ? '/audio/music/alley-blaster-party.mp3' : FIGHTER_ARENAS[arena].music;
    fighterAudio.playMusic(url);
  }, [screen, arena]);

  useEffect(() => {
    fighterAudio.setMusicPaused(isMatchPaused || showMoveList);
  }, [isMatchPaused, showMoveList]);

  useEffect(() => {
    const unlock = () => fighterAudio.unlockMusic();
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      fighterAudio.stopMusic();
      fighterAudio.stopAllVoices();
    };
  }, []);

  // 2D Hand-Drawn Canvas Street Fighter Arena lifecycle & 60Hz deterministic simulation loop
  useEffect(() => {
    if (screen !== 'match') {
      setIsMatchPaused(false);
      return;
    }
    const host = canvasHostRef.current;
    if (!host) return;

    const stage = new FighterCanvas2DStage(host, arena);
    stageRef.current = stage;

    let cancelled = false;
    const matchState = matchRef.current;

    // Flush initial match intro cues ("ROUND ONE!" + round bell) as soon as match mounts!
    for (const cue of matchState.audioQueue) {
      fighterAudio.play(cue);
    }
    matchState.audioQueue = [];
    for (const vcue of matchState.voiceQueue) {
      fighterAudio.playVoice(vcue);
    }
    matchState.voiceQueue = [];

    void stage
      .loadFighters(matchState.fighters[0].fighterId, matchState.fighters[1].fighterId)
      .then(() => {
        if (!cancelled) {
          setHud(makeHudSnapshot(matchRef.current, true));
        }
      });

    const onResize = () => stage.resize();
    window.addEventListener('resize', onResize);

    // Expose deterministic state hook for Playwright & automated verification
    const win = window as unknown as {
      render_fighter_to_text?: () => string;
      __fighterMatch?: FighterMatchState;
    };
    win.__fighterMatch = matchState;
    win.render_fighter_to_text = () => {
      const st = matchRef.current;
      const finishing = getActiveSuperFinish(st);
      return JSON.stringify({
        screen: 'match',
        mode: st.mode,
        arena,
        challenge: st.challenge,
        cpuDifficulty: st.cpuDifficulty,
        practiceDummy: st.practiceDummy,
        arcadeStage: st.arcadeStage,
        showHitboxes: showHitboxesRef.current,
        round: st.round,
        phase: st.phase,
        tick: st.tick,
        timer: Math.ceil(st.timerFrames / 60),
        bannerText: st.bannerText,
        superFinish: finishing?.slot === undefined ? null : {
          fighter: st.fighters[finishing.slot].fighterId,
          age: st.tick - finishing.createdTick,
          duration: finishing.lifeFrames,
          direction: finishing.finish?.direction,
        },
        modelsLoaded: stage.areModelsLoaded(),
        clipCounts: stage.getLoadedClipCounts(),
        loadedVoices: fighterAudio.getLoadedVoiceCount(),
        recentVoices: fighterAudio.getRecentVoices(),
        projectiles: st.projectiles.map((p) => ({
          owner: p.ownerSlot,
          x: Number(p.x.toFixed(2)),
          y: Number(p.y.toFixed(2)),
          isSuper: p.isSuper,
        })),
        fighters: st.fighters.map((f) => ({
          slot: f.slot,
          id: f.fighterId,
          x: Number(f.x.toFixed(2)),
          y: Number(f.y.toFixed(2)),
          facing: f.facing,
          hp: f.health,
          maxHp: f.maxHealth,
          superMeter: Math.floor(f.superMeter),
          state: f.state,
          move: f.currentMove,
          clip: f.clip,
          spriteFrame: selectSpriteFrame(f, st.tick),
          combo: f.comboCount,
          roundWins: f.roundWins,
        })),
      });
    };

    const readP1Keyboard = (): FighterInput => {
      const k = keysDownRef.current;
      const tap = pendingTapKeysRef.current;
      const hit = (code: string) => k.has(code) || tap.has(code);
      const is1P = matchRef.current.mode !== '2p_local';
      const throwKey = hit('KeyE');
      return {
        left: k.has('KeyA') || (is1P && k.has('ArrowLeft')),
        right: k.has('KeyD') || (is1P && k.has('ArrowRight')),
        up: hit('KeyW') || (is1P && hit('ArrowUp')),
        down: k.has('KeyS') || (is1P && k.has('ArrowDown')),
        lp: hit('KeyF') || throwKey || (is1P && hit('KeyJ')),
        hp: hit('KeyG') || (is1P && hit('KeyK')),
        hk: hit('KeyH') || throwKey || (is1P && hit('KeyL')),
        special: hit('KeyR') || hit('Space') || (is1P && hit('KeyU')),
        superBtn: hit('KeyT') || (is1P && hit('KeyI')),
        block: k.has('ShiftLeft') || k.has('KeyQ') || k.has('KeyC') || (is1P && k.has('ShiftRight')),
      };
    };

    const readP2Keyboard = (): FighterInput => {
      const k = keysDownRef.current;
      const tap = pendingTapKeysRef.current;
      const hit = (code: string) => k.has(code) || tap.has(code);
      const throwKey = hit('KeyO') || hit('Numpad6');
      return {
        left: k.has('ArrowLeft'),
        right: k.has('ArrowRight'),
        up: hit('ArrowUp'),
        down: k.has('ArrowDown'),
        lp: hit('KeyJ') || hit('Numpad1') || throwKey,
        hp: hit('KeyK') || hit('Numpad2'),
        hk: hit('KeyL') || hit('Numpad3') || throwKey,
        special: hit('KeyU') || hit('Numpad4'),
        superBtn: hit('KeyI') || hit('Numpad5'),
        block: k.has('ShiftRight') || k.has('KeyM') || k.has('Numpad0'),
      };
    };

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let hudCounter = 0;
    const FIXED_DT = 1 / 60;

    const frame = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Poll USB controller Start (pause Move List) and Match End shortcuts (Rematch / Select / Exit)
      const p1MenuEv = p1MenuRepeaterRef.current.sample(pollFighterGamepadMenu(0), now);
      if (matchRef.current.phase === 'match_end') {
        if (p1MenuEv.confirm || p1MenuEv.start) {
          if (
            matchRef.current.mode === 'arcade_ladder' &&
            matchRef.current.winnerSlot === 0 &&
            matchRef.current.arcadeStage < TOTAL_ARCADE_STAGES
          ) {
            advanceArcadeStage();
          } else if (matchRef.current.mode === 'arcade_ladder' && matchRef.current.winnerSlot !== 0) {
            startMatch(p1Choice, p2Choice, 'arcade_ladder', matchRef.current.arcadeStage);
          } else {
            startMatch();
          }
          return;
        }
        if (p1MenuEv.alt2) {
          setScreen('select');
          return;
        }
        if (p1MenuEv.cancel) {
          onExit();
          return;
        }
      } else if (p1MenuEv.start) {
        if (showMoveList) setShowMoveList(false);
        else setIsMatchPaused((v) => !v);
      } else if (isMatchPausedRef.current && p1MenuEv.cancel) {
        setIsMatchPaused(false);
      } else if (showMoveList && p1MenuEv.cancel) {
        setShowMoveList(false);
      }

      if (!showMoveList && !isMatchPausedRef.current && matchRef.current.mode === 'practice') {
        if (p1MenuEv.select) {
          const drills = Object.keys(PRACTICE_CHALLENGES) as PracticeChallengeId[];
          const current = matchRef.current.challenge?.id;
          resetPractice(drills[current ? drills.indexOf(current) + 1 : 0]);
          return;
        }
        if (p1MenuEv.alt2 && matchRef.current.challenge && matchRef.current.challenge.result !== 'active') {
          resetPractice(matchRef.current.challenge.id);
          return;
        }
      }

      if (!showMoveList && !isMatchPausedRef.current && (!matchRef.current.challenge || stage.areModelsLoaded())) {
        accumulator += dt;
        while (accumulator >= FIXED_DT) {
          const p1Input = mergeInput(
            mergeInput(readP1Keyboard(), virtualP1Ref.current),
            pollFighterGamepadCombat(0),
          );
          const p2Input =
            matchRef.current.mode === '2p_local'
              ? mergeInput(readP2Keyboard(), pollFighterGamepadCombat(1))
              : undefined;

          stepMatchFrame(matchRef.current, p1Input, p2Input);
          pendingTapKeysRef.current.clear();

          // Record P1 live input stream in Practice Mode!
          if (matchRef.current.mode === 'practice') {
            const f0 = matchRef.current.fighters[0];
            const hx = (p1Input.right ? 1 : 0) - (p1Input.left ? 1 : 0);
            const relX = hx * f0.facing;
            const relY = (p1Input.up ? 1 : 0) - (p1Input.down ? 1 : 0);
            const numpad = 5 + relX + relY * 3;
            const btns: string[] = [];
            if (p1Input.lp && p1Input.hk) {
              btns.push('THROW');
            } else {
              if (p1Input.lp) btns.push('LP');
              if (p1Input.hp) btns.push('HP');
              if (p1Input.hk) btns.push('HK');
            }
            if (p1Input.special) btns.push('SP');
            if (p1Input.superBtn) btns.push('SUPER');
            const sig = `${numpad}:${btns.join('+')}`;
            if (sig !== inputHistoryRef.current.lastSig && (numpad !== 5 || btns.length > 0)) {
              inputHistoryRef.current.lastSig = sig;
              const entry: InputHistoryEntry = {
                id: inputHistoryRef.current.nextId++,
                dirArrow: DIR_ARROWS[numpad] ?? '•',
                buttons: btns,
              };
              inputHistoryRef.current.items = [entry, ...inputHistoryRef.current.items].slice(0, 8);
              setInputHistory(inputHistoryRef.current.items);
            } else if (numpad === 5 && btns.length === 0) {
              inputHistoryRef.current.lastSig = '5:';
            }
          }

          for (const cue of matchRef.current.audioQueue) {
            fighterAudio.play(cue);
            if (cue === 'super' || cue === 'ko') fighterAudio.duckMusic(1200);
          }
          for (const vcue of matchRef.current.voiceQueue) {
            fighterAudio.playVoice(vcue);
          }
          for (const rev of matchRef.current.rumbleQueue) {
            triggerFighterGamepadRumble(rev.slot, rev.kind);
          }

          // Persist match records & Workshop Gold once when a match or Practice drill concludes
          const stNow = matchRef.current;
          if (stNow.phase === 'match_end' && recordedMatchNonceRef.current !== matchNonce) {
            recordedMatchNonceRef.current = matchNonce;
            if (stNow.mode === '1p_cpu' || stNow.mode === 'arcade_ladder') {
              const playerWon = stNow.winnerSlot === 0;
              const arcadeChampion =
                stNow.mode === 'arcade_ladder' && playerWon && stNow.arcadeStage >= TOTAL_ARCADE_STAGES;
              const perfectRound = playerWon && stNow.fighters[0].health >= stNow.fighters[0].maxHealth;
              const outcome = recordFighterMatchOutcome({
                playerWon,
                fighterId: stNow.fighters[0].fighterId,
                mode: stNow.mode,
                arcadeChampion,
                perfectRound,
              });
              setRecords(outcome.records);
              setLastGoldReward(outcome.goldEarned);
            }
          } else if (stNow.challenge?.result === 'cleared') {
            const drillKey = `${matchNonce}:${stNow.fighters[0].fighterId}:${stNow.challenge.id}`;
            if (recordedDrillKeyRef.current !== drillKey) {
              recordedDrillKeyRef.current = drillKey;
              const drillRes = recordPracticeDrillClear(stNow.fighters[0].fighterId, stNow.challenge.id);
              setRecords(drillRes.records);
              if (drillRes.goldEarned > 0) setLastGoldReward(drillRes.goldEarned);
            }
          }

          accumulator -= FIXED_DT;
        }
      }

      stage.render(matchRef.current, dt, {
        showHitboxes: matchRef.current.mode === 'practice' && showHitboxesRef.current,
      });

      hudCounter += 1;
      if (hudCounter % 2 === 0) {
        const snap = makeHudSnapshot(matchRef.current, stage.areModelsLoaded());
        setHud(snap);
        const pct0 = (snap.p1.hp / snap.p1.maxHp) * 100;
        const pct1 = (snap.p2.hp / snap.p2.maxHp) * 100;
        setTrailHp(([t0, t1]) => [
          t0 > pct0 ? Math.max(pct0, t0 - 1.4) : pct0,
          t1 > pct1 ? Math.max(pct1, t1 - 1.4) : pct1,
        ]);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      delete win.render_fighter_to_text;
      stage.dispose();
      stageRef.current = null;
    };
  }, [screen, matchNonce, showMoveList, startMatch, advanceArcadeStage, arena, p1Choice, p2Choice, onExit, resetPractice]);

  const setVirtualKey = (key: keyof FighterInput, pressed: boolean) => {
    virtualP1Ref.current = { ...virtualP1Ref.current, [key]: pressed };
  };

  const setVirtualThrow = (pressed: boolean) => {
    virtualP1Ref.current = { ...virtualP1Ref.current, lp: pressed, hk: pressed };
  };

  if (screen === 'select') {
    const p1Def = getFighterDef(p1Choice);
    const p2Def = getFighterDef(p2Choice);
    const p1PreviewSlot: SelectRosterSlot = SELECT_ROSTER_SLOTS[p1CursorIdx] ?? SELECT_ROSTER_SLOTS[0];
    const p2PreviewSlot: SelectRosterSlot = SELECT_ROSTER_SLOTS[p2CursorIdx] ?? SELECT_ROSTER_SLOTS[1];
    const p1PreviewDef = p1PreviewSlot.playable && p1PreviewSlot.fighterId ? getFighterDef(p1PreviewSlot.fighterId) : null;
    const p2PreviewDef = p2PreviewSlot.playable && p2PreviewSlot.fighterId ? getFighterDef(p2PreviewSlot.fighterId) : null;

    return (
      <div
        data-testid="fighter-select-screen"
        className="relative flex h-full w-full flex-col overflow-y-auto bg-[radial-gradient(circle_at_top,#3b1d5e_0%,#120d26_55%,#060510_100%)] px-3 py-2.5 font-['Gochi_Hand'] text-white sm:px-5 sm:py-3"
      >
        {/* Top Arcade Header + Live USB Controller Badge */}
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <h1 className="text-2xl font-black tracking-wide text-white drop-shadow-[0_3px_0_#1e1b4b] sm:text-3xl">
              UNIVERSE FIGHTER VS
            </h1>
            <p className="hidden text-xs font-bold tracking-[0.2em] text-amber-300 uppercase lg:inline">
              2D HAND-DRAWN STREET FIGHTER
            </p>
            {(records.wins + records.losses > 0 || records.arcadeClears.length > 0) && (
              <span
                data-testid="fighter-records-pill"
                className="rounded-full border border-amber-300/60 bg-slate-950/85 px-2.5 py-0.5 text-xs font-bold text-amber-200"
              >
                {records.wins}W–{records.losses}L
                {records.winStreak >= 2 ? ` · 🔥${records.winStreak}` : ''}
                {records.arcadeClears.length > 0 ? ` · 👑${records.arcadeClears.length}` : ''}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live USB Controller Status Pill + Remap Button */}
            <div className="flex items-center gap-1.5">
              <div
                data-testid="usb-controller-status"
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                  connectedPads.length > 0
                    ? 'border-emerald-300/80 bg-emerald-950/85 text-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.35)]'
                    : 'border-white/20 bg-slate-950/75 text-slate-300'
                }`}
              >
                <span aria-hidden="true">🎮</span>
                {connectedPads.length === 0 ? (
                  <span>USB Pad Ready</span>
                ) : connectedPads.length === 1 ? (
                  <span>P1: {connectedPads[0].name}</span>
                ) : (
                  <span>P1 + P2 Pads ({connectedPads[0].name})</span>
                )}
              </div>
              <button
                type="button"
                data-testid="remap-pad-button"
                onClick={() => {
                  setListeningAction(null);
                  setShowRemapModal(true);
                }}
                className="rounded-full border border-emerald-300/60 bg-emerald-950/80 px-2.5 py-0.5 text-xs font-bold text-emerald-200 hover:bg-emerald-900"
              >
                Remap Pad
              </button>
            </div>

            <div className="flex flex-wrap justify-center rounded-full border-2 border-amber-300/70 bg-slate-950/90 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setMode('arcade_ladder');
                  const stage1Rival = buildArcadeLadder(p1Choice)[0];
                  setP2Choice(stage1Rival);
                  const rIdx = SELECT_ROSTER_SLOTS.findIndex((s) => s.fighterId === stage1Rival);
                  if (rIdx >= 0) setP2CursorIdx(rIdx);
                  setActiveSlot('p1');
                }}
                aria-pressed={mode === 'arcade_ladder'}
                className={`rounded-full px-2.5 py-0.5 text-sm font-bold transition ${
                  mode === 'arcade_ladder' ? 'bg-amber-300 text-slate-950' : 'text-amber-100 hover:text-white'
                }`}
              >
                1P Arcade
              </button>
              <button
                type="button"
                onClick={() => setMode('1p_cpu')}
                aria-pressed={mode === '1p_cpu'}
                className={`rounded-full px-2.5 py-0.5 text-sm font-bold transition ${
                  mode === '1p_cpu' ? 'bg-amber-400 text-slate-950' : 'text-amber-100 hover:text-white'
                }`}
              >
                1P vs CPU
              </button>
              <button
                type="button"
                onClick={() => setMode('practice')}
                aria-pressed={mode === 'practice'}
                className={`rounded-full px-2.5 py-0.5 text-sm font-bold transition ${
                  mode === 'practice' ? 'bg-emerald-400 text-slate-950' : 'text-emerald-100 hover:text-white'
                }`}
              >
                Practice
              </button>
              <button
                type="button"
                onClick={() => setMode('2p_local')}
                aria-pressed={mode === '2p_local'}
                className={`rounded-full px-2.5 py-0.5 text-sm font-bold transition ${
                  mode === '2p_local' ? 'bg-sky-400 text-slate-950' : 'text-sky-100 hover:text-white'
                }`}
              >
                2P Local VS
              </button>
              <button
                type="button"
                onClick={() => setMode('cpu_cpu')}
                aria-pressed={mode === 'cpu_cpu'}
                className={`rounded-full px-2.5 py-0.5 text-sm font-bold transition ${
                  mode === 'cpu_cpu' ? 'bg-violet-400 text-slate-950' : 'text-violet-100 hover:text-white'
                }`}
              >
                CPU vs CPU
              </button>
            </div>

            {mode !== '2p_local' && (
              <div
                data-testid="cpu-difficulty-selector"
                className="flex items-center rounded-full border border-rose-300/50 bg-slate-950/90 p-0.5 text-xs font-bold"
              >
                {(
                  [
                    { id: 'easy', label: 'Easy' },
                    { id: 'arcade', label: 'Arcade' },
                    { id: 'xgod', label: 'X-God' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`difficulty-${d.id}`}
                    onClick={() => setCpuDifficulty(d.id)}
                    aria-pressed={cpuDifficulty === d.id}
                    className={`rounded-full px-2 py-0.5 transition ${
                      cpuDifficulty === d.id ? 'bg-rose-500 text-white' : 'text-rose-200 hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onExit}
              className="rounded-full border-2 border-white/60 bg-slate-900/90 px-3 py-0.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Back to Title
            </button>
          </div>
        </div>

        <div role="group" aria-label="Arena" className="mx-auto mt-2 flex w-full max-w-6xl flex-wrap items-center justify-center gap-2 text-sm">
          <span className="font-bold text-slate-300">Arena <span className="hidden text-xs font-normal text-slate-400 sm:inline">(V / Y)</span></span>
          {(Object.keys(FIGHTER_ARENAS) as FighterArenaId[]).map(id => (
            <button key={id} type="button" onClick={() => setArena(id)} aria-pressed={arena === id}
              className={`rounded-full border px-3 py-1 font-bold ${arena === id ? 'border-amber-200 bg-amber-300 text-slate-950' : 'border-slate-500 bg-slate-950 text-slate-100 hover:border-amber-200'}`}>
              {FIGHTER_ARENAS[id].name}
            </button>
          ))}
        </div>

        {/* VS Close-Up Headshot Staredown Banner */}
        <div className="mx-auto mt-2 grid w-full max-w-6xl grid-cols-1 gap-2.5 md:grid-cols-[1fr_auto_1fr] md:items-center">
          {/* P1 Staredown Card */}
          <div
            onClick={() => setActiveSlot('p1')}
            className={`cursor-pointer rounded-2xl border-[3px] bg-slate-950/85 p-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.55)] transition ${
              activeSlot === 'p1' ? 'ring-2 ring-amber-300/80' : 'opacity-90'
            }`}
            style={{ borderColor: p1PreviewSlot.playable ? p1PreviewSlot.accentColor : '#64748b' }}
          >
            <div className="flex items-center gap-3">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-[3px] border-amber-300/80 bg-slate-900 shadow-lg sm:h-24 sm:w-24">
                <img
                  src={mobileImagePath(p1PreviewSlot.headshotUrl)}
                  alt={p1PreviewSlot.name}
                  className={`h-full w-full object-cover ${p1PreviewSlot.playable ? '' : 'grayscale brightness-75'}`}
                />
                {!p1PreviewSlot.playable && (
                  <span className="absolute inset-x-0 bottom-0 bg-slate-950/90 py-0.5 text-center text-[10px] font-black tracking-widest text-slate-300">
                    LOCKED
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-block rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-slate-950">
                    {mode === 'cpu_cpu' ? 'CPU 1' : 'PLAYER 1'} {p1Locked ? '✓ READY' : activeSlot === 'p1' ? '◀ PICKING' : ''}
                  </span>
                  {!p1PreviewSlot.playable && (
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300">
                      Locked fighter: {p1Def.name}
                    </span>
                  )}
                </div>
                <h2
                  className="mt-0.5 truncate text-3xl font-black"
                  style={{ color: p1PreviewSlot.playable ? p1PreviewSlot.accentColor : '#cbd5e1' }}
                >
                  {p1PreviewSlot.name}
                </h2>
                <p className="text-xs font-bold tracking-wider text-amber-200">{p1PreviewSlot.archetype}</p>
                <p className="mt-0.5 text-sm leading-snug text-slate-200">{p1PreviewSlot.note}</p>
                {p1PreviewDef && <p className="mt-1 text-xs text-amber-100">{p1PreviewDef.counterplay}</p>}
              </div>
            </div>
            {p1PreviewDef ? (
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-xs">
                <div className="rounded-xl bg-white/5 px-2.5 py-1">
                  <span className="font-bold text-amber-300">Special (R/B):</span> {p1PreviewDef.moves.fireball.displayName}
                </div>
                <div className="rounded-xl bg-white/5 px-2.5 py-1">
                  <span className="font-bold text-orange-300">↑/→+SP:</span> {p1PreviewDef.moves.uppercut.displayName}
                </div>
                <div className="rounded-xl bg-white/5 px-2.5 py-1">
                  <span className="font-bold text-sky-300">←/↓+SP:</span> {p1PreviewDef.moves.spinKick.displayName}
                </div>
                <div className="rounded-xl bg-white/5 px-2.5 py-1">
                  <span className="font-bold text-pink-300">Super (T/RB):</span> {p1PreviewDef.moves.super.displayName}
                </div>
              </div>
            ) : (
              <div className="mt-2.5 rounded-xl border border-dashed border-slate-600/80 bg-slate-900/70 px-3 py-2 text-center text-xs text-slate-300">
                Not playable in VS mode yet — scroll to any full-color fighter to pick!
              </div>
            )}
          </div>

          {/* Center VS Badge & Fight Button */}
          <div className="flex flex-col items-center justify-center gap-2 py-1">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-amber-300 bg-gradient-to-br from-orange-500 via-red-600 to-purple-700 text-3xl font-black italic text-white shadow-[0_0_28px_rgba(249,115,22,0.75)]">
              VS
            </div>
            <button
              id="fighter-start-match-button"
              type="button"
              onClick={() => startMatch()}
              className="rounded-full border-4 border-amber-200 bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 px-9 py-2.5 text-2xl font-black tracking-wider text-slate-950 shadow-[0_7px_0_#7c2d12] transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 sm:text-3xl"
            >
              FIGHT!
            </button>
            <p className="text-xs font-bold text-amber-200/80">Press Enter or Start</p>
          </div>

          {/* P2 / CPU Staredown Card (Headshot Mirrored Facing Left!) */}
          <div
            onClick={() => setActiveSlot('p2')}
            className={`cursor-pointer rounded-2xl border-[3px] bg-slate-950/85 p-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.55)] transition ${
              activeSlot === 'p2' ? 'ring-2 ring-sky-300/80' : 'opacity-90'
            }`}
            style={{ borderColor: p2PreviewSlot.playable ? p2PreviewSlot.accentColor : '#64748b' }}
          >
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1 text-right">
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {!p2PreviewSlot.playable && (
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300">
                      Locked rival: {p2Def.name}
                    </span>
                  )}
                  <span className="inline-block rounded-full bg-sky-400 px-2.5 py-0.5 text-xs font-black text-slate-950">
                    {mode === 'cpu_cpu'
                      ? 'CPU 2'
                      : mode === 'arcade_ladder'
                        ? 'STAGE 1 / 5 RIVAL'
                        : mode === 'practice'
                          ? 'TRAINING DUMMY'
                          : mode === '1p_cpu'
                            ? 'CPU RIVAL'
                            : 'PLAYER 2'}{' '}
                    {p2Locked ? '✓ READY' : activeSlot === 'p2' ? '◀ PICKING' : ''}
                  </span>
                </div>
                <h2
                  className="mt-0.5 truncate text-3xl font-black"
                  style={{ color: p2PreviewSlot.playable ? p2PreviewSlot.accentColor : '#cbd5e1' }}
                >
                  {p2PreviewSlot.name}
                </h2>
                <p className="text-xs font-bold tracking-wider text-sky-200">{p2PreviewSlot.archetype}</p>
                <p className="mt-0.5 text-sm leading-snug text-slate-200">{p2PreviewSlot.note}</p>
                {p2PreviewDef && <p className="mt-1 text-xs text-sky-100">{p2PreviewDef.counterplay}</p>}
              </div>
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-[3px] border-sky-300/80 bg-slate-900 shadow-lg sm:h-24 sm:w-24">
                <img
                  src={mobileImagePath(p2PreviewSlot.headshotUrl)}
                  alt={p2PreviewSlot.name}
                  className={`h-full w-full -scale-x-100 object-cover ${p2PreviewSlot.playable ? '' : 'grayscale brightness-75'}`}
                />
                {!p2PreviewSlot.playable && (
                  <span className="absolute inset-x-0 bottom-0 bg-slate-950/90 py-0.5 text-center text-[10px] font-black tracking-widest text-slate-300">
                    LOCKED
                  </span>
                )}
              </div>
            </div>
            {p2PreviewDef ? (
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-xs">
                <div className="rounded-xl bg-white/5 px-2.5 py-1">
                  <span className="font-bold text-cyan-300">Special (U/B):</span> {p2PreviewDef.moves.fireball.displayName}
                </div>
                <div className="rounded-xl bg-white/5 px-2.5 py-1">
                  <span className="font-bold text-blue-300">↑/→+SP:</span> {p2PreviewDef.moves.uppercut.displayName}
                </div>
                <div className="rounded-xl bg-white/5 px-2.5 py-1">
                  <span className="font-bold text-indigo-300">←/↓+SP:</span> {p2PreviewDef.moves.spinKick.displayName}
                </div>
                <div className="rounded-xl bg-white/5 px-2.5 py-1">
                  <span className="font-bold text-pink-300">Super (I/RB):</span> {p2PreviewDef.moves.super.displayName}
                </div>
              </div>
            ) : (
              <div className="mt-2.5 rounded-xl border border-dashed border-slate-600/80 bg-slate-900/70 px-3 py-2 text-center text-xs text-slate-300">
                Not playable in VS mode yet — scroll to any full-color fighter to pick!
              </div>
            )}
          </div>
        </div>

        {/* Classic Street Fighter 6x2 Close-Up Headshot Portrait Select Grid */}
        <div className="mx-auto mt-2.5 w-full max-w-5xl">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-lg font-bold text-violet-200">SELECT YOUR FIGHTER</p>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                All {FIGHTER_ROSTER.length} Fighters Playable!
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {lockedNotice ? (
                <span className="rounded-full border border-rose-300/70 bg-rose-950/90 px-3 py-0.5 font-bold text-rose-200">
                  {lockedNotice}
                </span>
              ) : (
                <span className="text-slate-300">
                  D-Pad / Arrows to scroll · <strong className="text-amber-300">A / Space</strong> Lock ·{' '}
                  <strong className="text-sky-300">LB/RB / Tab</strong> Switch {mode === 'cpu_cpu' ? 'CPU 1/CPU 2' : '1P/Rival'}
                </span>
              )}
            </div>
          </div>

          <div
            data-testid="headshot-roster-grid"
            className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6"
          >
            {SELECT_ROSTER_SLOTS.map((slot, idx) => {
              const isP1Cursor = p1CursorIdx === idx;
              const isP2Cursor = p2CursorIdx === idx;
              const isP1Picked = slot.playable && slot.fighterId === p1Choice;
              const isP2Picked = slot.playable && slot.fighterId === p2Choice;

              let borderClass = 'border-white/20';
              if (isP1Cursor && isP2Cursor) {
                borderClass = 'border-amber-300 ring-2 ring-sky-400';
              } else if (isP1Cursor) {
                borderClass = 'border-amber-400 ring-2 ring-amber-300/80 shadow-[0_0_18px_rgba(251,191,36,0.5)]';
              } else if (isP2Cursor) {
                borderClass = 'border-sky-400 ring-2 ring-sky-300/80 shadow-[0_0_18px_rgba(56,189,248,0.5)]';
              } else if (!slot.playable) {
                borderClass = 'border-slate-700/80';
              }

              return (
                <div
                  key={slot.id}
                  data-testid={`roster-tile-${slot.id}`}
                  data-playable={slot.playable ? 'true' : 'false'}
                  data-p1-cursor={isP1Cursor ? 'true' : 'false'}
                  data-p2-cursor={isP2Cursor ? 'true' : 'false'}
                  onMouseMove={(e) => {
                    const prev = lastMousePosRef.current;
                    if (!prev) {
                      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
                      return;
                    }
                    if (Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 4) return;
                    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
                    if (activeSlot === 'p1') setP1CursorIdx(idx);
                    else setP2CursorIdx(idx);
                  }}
                  onClick={() => pickRosterSlot(idx, activeSlot, true)}
                  className={`group relative cursor-pointer overflow-hidden rounded-2xl border-[3px] bg-slate-950 transition duration-150 ${borderClass} ${
                    slot.playable ? 'hover:-translate-y-0.5 hover:brightness-110' : 'opacity-80 hover:opacity-95'
                  }`}
                >
                  {/* Close-up Street Fighter Headshot */}
                  <div className="relative aspect-square w-full overflow-hidden bg-slate-900">
                    <img
                      src={mobileImagePath(slot.headshotUrl)}
                      alt={slot.name}
                      className={`h-full w-full object-cover transition duration-150 ${
                        slot.playable
                          ? 'group-hover:scale-105'
                          : 'grayscale brightness-[0.65] contrast-110'
                      }`}
                    />

                    {/* Top-Left / Top-Right 1P & CPU/2P Classic Arcade Cursors */}
                    <div className="pointer-events-none absolute inset-x-1 top-1 flex items-center justify-between gap-1">
                      {isP1Cursor || isP1Picked ? (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black leading-none shadow ${
                            isP1Picked ? 'bg-amber-400 text-slate-950' : 'bg-amber-400/85 text-slate-950'
                          }`}
                        >
                          {mode === 'cpu_cpu' ? (isP1Picked ? 'CPU 1 ✓' : 'CPU 1') : isP1Picked ? '1P ✓' : '1P'}
                        </span>
                      ) : (
                        <span />
                      )}
                      {isP2Cursor || isP2Picked ? (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black leading-none shadow ${
                            isP2Picked ? 'bg-sky-400 text-slate-950' : 'bg-sky-400/85 text-slate-950'
                          }`}
                        >
                          {mode === 'cpu_cpu'
                            ? isP2Picked
                              ? 'CPU 2 ✓'
                              : 'CPU 2'
                            : mode === 'practice'
                              ? isP2Picked
                                ? 'DUMMY ✓'
                                : 'DUMMY'
                              : mode === '1p_cpu' || mode === 'arcade_ladder'
                                ? isP2Picked
                                  ? 'CPU ✓'
                                  : 'CPU'
                                : isP2Picked
                                  ? '2P ✓'
                                  : '2P'}
                        </span>
                      ) : !slot.playable ? (
                        <span className="rounded bg-slate-950/90 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-slate-300">
                          SOON
                        </span>
                      ) : (
                        <span />
                      )}
                    </div>

                    {/* Quick 1-click P1 / CPU buttons on playable headshots */}
                    {slot.playable && slot.fighterId && (
                      <div className="absolute inset-x-1 bottom-7 z-10 flex justify-between gap-1 opacity-95 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                        <button
                          type="button"
                          data-testid={`pick-p1-${slot.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            pickRosterSlot(idx, 'p1', true);
                          }}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black leading-none shadow ${
                            isP1Picked
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-950/90 text-amber-200 ring-1 ring-amber-400/70 hover:bg-amber-400 hover:text-slate-950'
                          }`}
                        >
                          {mode === 'cpu_cpu' ? (isP1Picked ? '✓ CPU 1' : 'CPU 1') : isP1Picked ? '✓ P1' : 'P1'}
                        </button>
                        <button
                          type="button"
                          data-testid={`pick-p2-${slot.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            pickRosterSlot(idx, 'p2', true);
                          }}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black leading-none shadow ${
                            isP2Picked
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-slate-950/90 text-sky-200 ring-1 ring-sky-400/70 hover:bg-sky-400 hover:text-slate-950'
                          }`}
                        >
                          {mode === 'cpu_cpu'
                            ? isP2Picked
                              ? '✓ CPU 2'
                              : 'CPU 2'
                            : mode === 'practice'
                              ? isP2Picked
                                ? '✓ DUMMY'
                                : 'DUMMY'
                              : mode === '1p_cpu' || mode === 'arcade_ladder'
                                ? isP2Picked
                                  ? '✓ CPU'
                                  : 'CPU'
                                : isP2Picked
                                  ? '✓ P2'
                                  : 'P2'}
                        </button>
                      </div>
                    )}

                    {/* Bottom Arcade Nameplate */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent px-1.5 pb-1 pt-3 text-center">
                      <p
                        className="truncate text-xs font-black tracking-wide sm:text-sm"
                        style={{ color: slot.playable ? slot.accentColor : '#94a3b8' }}
                      >
                        {slot.fighterId && records.arcadeClears.includes(slot.fighterId) ? `👑 ${slot.name}` : slot.name}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Controls Quick Reference (Keyboard + USB Controller) */}
        {mode === 'cpu_cpu' ? (
          <p className="mx-auto mt-3 w-full max-w-6xl rounded-2xl border border-violet-300/40 bg-slate-950/75 p-2.5 text-center text-sm text-violet-100">
            Pick both CPU fighters, then start the match to watch them battle. Moves pauses the action; Select lets you choose a new matchup.
          </p>
        ) : (
        <div className="mx-auto mt-2.5 grid w-full max-w-6xl grid-cols-1 gap-2 rounded-2xl border border-white/15 bg-slate-950/75 p-2 text-xs text-slate-200 sm:grid-cols-2">
          <div>
            <span className="font-bold text-amber-300">Keyboard:</span> WASD Move ·{' '}
            <kbd className="rounded bg-white/15 px-1">Shift</kbd>/<kbd className="rounded bg-white/15 px-1">Q</kbd>/Back Block ·{' '}
            <kbd className="rounded bg-white/15 px-1">F</kbd> Jab · <kbd className="rounded bg-white/15 px-1">G</kbd>{' '}
            Heavy · <kbd className="rounded bg-white/15 px-1">H</kbd> Kick ·{' '}
            <kbd className="rounded bg-white/15 px-1">E</kbd> Throw · <kbd className="rounded bg-white/15 px-1">R</kbd> Special ·{' '}
            <kbd className="rounded bg-white/15 px-1">T</kbd> Super
          </div>
          <div>
            <span className="font-bold text-emerald-300">🎮 USB Pad:</span> D-Pad / Stick Move ·{' '}
            <span className="text-cyan-300">LT</span>/Back Block ·{' '}
            <span className="text-amber-200">X</span> Jab · <span className="text-orange-300">Y</span> Heavy ·{' '}
            <span className="text-sky-300">A</span> Kick · <span className="text-fuchsia-300">LB</span> Throw ·{' '}
            <span className="text-rose-300">B</span> Special · <span className="text-pink-300">RB/RT</span> Super
          </div>
        </div>
        )}

        {/* USB CONTROLLER BUTTON REMAPPING MODAL */}
        {showRemapModal && (
          <div
            role="dialog"
            aria-label="Remap USB Controller Buttons"
            data-testid="remap-pad-modal"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-lg rounded-3xl border-4 border-emerald-300 bg-slate-900 p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-black text-emerald-300 sm:text-3xl">REMAP USB CONTROLLER</h2>
                  <p className="text-xs text-slate-300">
                    Click an action and press any face/shoulder button on your controller (saved automatically).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setListeningAction(null);
                    setShowRemapModal(false);
                  }}
                  className="rounded-full bg-emerald-400 px-4 py-1 text-lg font-black text-slate-950"
                >
                  Done
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {(
                  [
                    { key: 'lp', label: 'Jab (Light Punch)' },
                    { key: 'hp', label: 'Heavy Attack' },
                    { key: 'hk', label: 'Kick / ↓+Kick Sweep' },
                    { key: 'special', label: 'Special Move' },
                    { key: 'superBtn', label: 'Super Combo' },
                    { key: 'throwMacro', label: 'Throw / Tech Grab' },
                  ] as const
                ).map((item) => {
                  const isListening = listeningAction === item.key;
                  const currentBtn = buttonMap[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2"
                    >
                      <span className="text-base font-bold text-white">{item.label}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Previous button for ${item.label}`}
                          onClick={() => {
                            const nextIdx = (currentBtn + 11) % 12;
                            const updated = setFighterButtonMap({ ...buttonMap, [item.key]: nextIdx });
                            setButtonMapState(updated);
                          }}
                          className="rounded-lg border border-white/20 bg-slate-800 px-2 py-0.5 text-xs font-bold hover:bg-slate-700"
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          data-testid={`remap-bind-${item.key}`}
                          onClick={() => setListeningAction(isListening ? null : item.key)}
                          className={`min-w-[148px] rounded-lg border px-3 py-1 text-xs font-black transition ${
                            isListening
                              ? 'animate-pulse border-amber-300 bg-amber-400 text-slate-950'
                              : 'border-emerald-300/60 bg-emerald-950/90 text-emerald-200 hover:bg-emerald-900'
                          }`}
                        >
                          {isListening ? 'Press Pad Button…' : formatPadButtonName(currentBtn)}
                        </button>
                        <button
                          type="button"
                          aria-label={`Next button for ${item.label}`}
                          onClick={() => {
                            const nextIdx = (currentBtn + 1) % 12;
                            const updated = setFighterButtonMap({ ...buttonMap, [item.key]: nextIdx });
                            setButtonMapState(updated);
                          }}
                          className="rounded-lg border border-white/20 bg-slate-800 px-2 py-0.5 text-xs font-bold hover:bg-slate-700"
                        >
                          ▶
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    fighterAudio.play('hit_heavy');
                    triggerFighterGamepadRumble('both', 'heavy');
                  }}
                  className="rounded-full border border-sky-300/60 bg-sky-950/90 px-4 py-1 text-sm font-bold text-sky-200 hover:bg-sky-900"
                >
                  Test Haptic Rumble
                </button>
                <button
                  type="button"
                  data-testid="remap-reset-defaults"
                  onClick={() => {
                    setListeningAction(null);
                    setButtonMapState(resetFighterButtonMap());
                    fighterAudio.play('whiff');
                  }}
                  className="rounded-full border border-rose-300/60 bg-rose-950/85 px-4 py-1 text-sm font-bold text-rose-200 hover:bg-rose-900"
                >
                  Reset Defaults
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const p1Pct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p2Pct = Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));

  return (
    <div
      data-testid="fighter-match-screen"
      className="relative h-full w-full select-none overflow-hidden bg-slate-950 font-['Gochi_Hand'] text-white"
    >
      {/* Live 2.5D Three.js WebGL Stage */}
      <div ref={canvasHostRef} className="absolute inset-0 h-full w-full" />

      {/* Loading 2D Sprite Atlases Pill */}
      {!hud.modelsReady && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75">
          <div className="rounded-3xl border-4 border-amber-300 bg-slate-900 px-8 py-4 text-center shadow-2xl">
            <p className="text-3xl font-black text-amber-300">LOADING FIGHTERS…</p>
            <p className="text-lg text-slate-200">Preparing {FIGHTER_ARENAS[arena].name}</p>
          </div>
        </div>
      )}

      {/* TOP STREET FIGHTER ARCADE HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2 sm:p-4">
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-4">
          {/* P1 Headshot + Health & Rounds */}
          <div className="flex items-start gap-2">
            <img
              src={mobileImagePath(hud.p1.headshotUrl)}
              alt={hud.p1.name}
              className="hidden h-14 w-14 shrink-0 rounded-xl border-[3px] bg-slate-900 object-cover shadow-[0_3px_0_rgba(0,0,0,0.8)] sm:block"
              style={{ borderColor: hud.p1.accentColor }}
            />
            <div className="flex min-w-0 flex-1 flex-col">
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-wide drop-shadow-[0_2px_0_#000] sm:text-2xl" style={{ color: hud.p1.accentColor }}>
                  {hud.p1.name}
                </span>
                <span className="hidden rounded bg-black/60 px-2 py-0.5 text-xs text-amber-200 sm:inline">
                  {hud.p1.archetype}
                </span>
              </div>
              <div className="flex items-center gap-1.5" aria-label="P1 round wins">
                {Array.from({ length: ROUNDS_TO_WIN }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-4 w-4 rounded-full border-2 border-amber-200 ${
                      idx < hud.p1.roundWins ? 'bg-amber-400 shadow-[0_0_10px_#fbbf24]' : 'bg-slate-900/80'
                    }`}
                  />
                ))}
              </div>
            </div>
            {/* Angled Street Fighter HP Bar draining toward center */}
            <div className="relative h-6 w-full -skew-x-12 overflow-hidden rounded-md border-[3px] border-white bg-red-950/90 shadow-[0_4px_0_rgba(0,0,0,0.75)] sm:h-7">
              <div
                className="absolute inset-y-0 right-0 bg-red-500 transition-all duration-150"
                style={{ width: `${trailHp[0]}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-gradient-to-l from-lime-300 via-yellow-300 to-amber-400"
                style={{ width: `${p1Pct}%` }}
              />
            </div>
            {/* P1 Move Callout & Combo */}
            <div className="mt-1.5 flex items-center gap-2">
              {hud.p1.comboCount >= 2 && (
                <span className="rounded-lg border-2 border-amber-200 bg-orange-600/95 px-2.5 py-0.5 text-lg font-black text-white shadow">
                  {hud.p1.comboCount} HIT COMBO!
                </span>
              )}
              {hud.p1.moveLabel && (
                <span className="rounded-lg bg-slate-950/80 px-2 py-0.5 text-sm font-bold text-lime-300">
                  {hud.p1.moveLabel}!
                </span>
              )}
            </div>
            </div>
          </div>

          {/* Center Arcade Round Clock */}
          <div className="flex flex-col items-center">
            {mode === 'arcade_ladder' && (
              <span
                data-testid="arcade-stage-badge"
                className="mb-0.5 rounded-full border border-orange-300/80 bg-orange-950/90 px-2.5 py-0.5 text-[11px] font-black tracking-widest text-orange-200"
              >
                {arcadeStage >= TOTAL_ARCADE_STAGES ? `FINAL BOSS · STAGE ${arcadeStage} / ${TOTAL_ARCADE_STAGES}` : `STAGE ${arcadeStage} / ${TOTAL_ARCADE_STAGES}`}
              </span>
            )}
            <div className="flex h-14 w-16 items-center justify-center rounded-2xl border-[3px] border-amber-300 bg-slate-950/95 text-4xl font-black text-amber-300 shadow-[0_4px_0_rgba(0,0,0,0.8)] sm:h-16 sm:w-20 sm:text-5xl">
              {mode === 'practice' ? (
                <span data-testid="practice-infinity-timer">∞</span>
              ) : (
                hud.timer
              )}
            </div>
            <span className="mt-0.5 rounded-full bg-black/75 px-2.5 py-0.5 text-xs font-bold tracking-widest text-white">
              {mode === 'practice' ? 'PRACTICE' : `ROUND ${hud.round}`}
            </span>
          </div>

          {/* P2 Health & Rounds + Headshot */}
          <div className="flex items-start gap-2">
            <div className="flex min-w-0 flex-1 flex-col">
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" aria-label="P2 round wins">
                {Array.from({ length: ROUNDS_TO_WIN }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-4 w-4 rounded-full border-2 border-sky-200 ${
                      idx < hud.p2.roundWins ? 'bg-sky-400 shadow-[0_0_10px_#38bdf8]' : 'bg-slate-900/80'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden rounded bg-black/60 px-2 py-0.5 text-xs text-sky-200 sm:inline">
                  {hud.p2.archetype}
                </span>
                <span className="text-xl font-black tracking-wide drop-shadow-[0_2px_0_#000] sm:text-2xl" style={{ color: hud.p2.accentColor }}>
                  {hud.p2.name}
                </span>
              </div>
            </div>
            <div className="relative h-6 w-full skew-x-12 overflow-hidden rounded-md border-[3px] border-white bg-red-950/90 shadow-[0_4px_0_rgba(0,0,0,0.75)] sm:h-7">
              <div
                className="absolute inset-y-0 left-0 bg-red-500 transition-all duration-150"
                style={{ width: `${trailHp[1]}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-300 via-sky-300 to-blue-400"
                style={{ width: `${p2Pct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-end gap-2">
              {hud.p2.moveLabel && (
                <span className="rounded-lg bg-slate-950/80 px-2 py-0.5 text-sm font-bold text-cyan-300">
                  {hud.p2.moveLabel}!
                </span>
              )}
              {hud.p2.comboCount >= 2 && (
                <span className="rounded-lg border-2 border-cyan-200 bg-blue-600/95 px-2.5 py-0.5 text-lg font-black text-white shadow">
                  {hud.p2.comboCount} HIT COMBO!
                </span>
              )}
            </div>
            </div>
            <img
              src={mobileImagePath(hud.p2.headshotUrl)}
              alt={hud.p2.name}
              className="hidden h-14 w-14 shrink-0 -scale-x-100 rounded-xl border-[3px] bg-slate-900 object-cover shadow-[0_3px_0_rgba(0,0,0,0.8)] sm:block"
              style={{ borderColor: hud.p2.accentColor }}
            />
          </div>
        </div>

        {/* Center Callout (FIRST ATTACK / COUNTER / CLASH) */}
        {hud.superFinish ? (
          <div className="mt-2 flex justify-center" role="status">
            <span data-testid="fighter-super-finish" className="rounded-full border border-amber-200/80 bg-slate-950/90 px-3 py-0.5 text-xs font-bold tracking-wide text-amber-100 shadow-lg sm:text-sm">
              Super K.O. · {hud.superFinish}
            </span>
          </div>
        ) : hud.callout && !hud.bannerText && (
          <div className="mt-2 flex justify-center">
            <span className="rounded-full border-2 border-amber-300 bg-slate-950/85 px-4 py-0.5 text-lg font-black tracking-widest text-amber-300 shadow-lg">
              {hud.callout}
            </span>
          </div>
        )}
      </div>

      {hud.challenge && (
        <div className="pointer-events-none absolute left-2 top-[4.5rem] z-20 max-w-[min(21rem,62%)] rounded-lg border border-emerald-300/50 bg-slate-950/90 px-3 py-1.5 text-xs shadow-lg sm:left-3 sm:top-24">
          <p className="font-black text-emerald-300">{hud.challenge.title}</p>
          <p className="text-slate-100">{hud.challenge.goal}</p>
          <p role="status" data-testid="practice-challenge-result" data-result={hud.challenge.result} className={hud.challenge.result === 'missed' ? 'text-amber-200' : 'text-emerald-200'}>
            {hud.challenge.result === 'cleared' ? 'Cleared! ' : ''}{hud.challenge.readout || 'Ready'}
            {hud.challenge.result === 'cleared' && lastGoldReward > 0 ? ` · +${lastGoldReward} GOLD!` : ''}
          </p>
        </div>
      )}

      {/* PRACTICE MODE LIVE INPUT HISTORY OVERLAY */}
      {mode === 'practice' && (
        <div
          data-testid="practice-input-history"
          className={`pointer-events-none absolute left-3 z-20 w-40 flex-col gap-1 rounded-2xl border border-emerald-300/40 bg-slate-950/75 p-2 backdrop-blur-sm ${hud.challenge ? 'top-48 hidden lg:flex' : 'top-28 flex sm:top-32'}`}
        >
          <span className="text-[11px] font-black tracking-widest text-emerald-300">INPUT HISTORY</span>
          {inputHistory.length === 0 ? (
            <span className="text-xs text-slate-400">Move or attack…</span>
          ) : (
            inputHistory.map((entry) => (
              <div key={entry.id} className="flex items-center gap-1.5 text-xs font-bold text-white">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-white/10 text-sm text-amber-300">
                  {entry.dirArrow}
                </span>
                {entry.buttons.map((b) => (
                  <span
                    key={b}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                      b === 'THROW'
                        ? 'bg-fuchsia-500 text-white'
                        : b === 'SUPER'
                          ? 'bg-pink-500 text-white'
                          : b === 'SP'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-sky-500/80 text-white'
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {/* CENTER ARCADE BANNER (ROUND 1 / FIGHT! / K.O.! / WINS!) */}
      {hud.bannerText && !hud.superFinish && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center p-4 text-center">
          <div className="rounded-3xl border-4 border-amber-300 bg-slate-950/80 px-10 py-4 shadow-[0_14px_50px_rgba(0,0,0,0.8)] backdrop-blur-sm">
            <p className="text-5xl font-black italic tracking-wider text-amber-300 drop-shadow-[0_5px_0_#7c2d12] sm:text-7xl">
              {hud.bannerText}
            </p>
            {hud.bannerSubtext && (
              <p className="mt-1 text-2xl font-bold tracking-widest text-white sm:text-3xl">{hud.bannerSubtext}</p>
            )}
          </div>
        </div>
      )}

      {/* MATCH END ACTION BUTTONS */}
      {hud.phase === 'match_end' && !hud.superFinish && (
        <div className="absolute inset-x-0 bottom-24 z-30 flex flex-col items-center gap-2 px-4">
          {mode === 'arcade_ladder' && hud.winnerSlot === 0 && arcadeStage >= TOTAL_ARCADE_STAGES && (
            <div
              data-testid="arcade-champion-banner"
              className="rounded-full border-2 border-amber-200 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-6 py-1 text-xl font-black tracking-wider text-slate-950 shadow-xl"
            >
              🏆 UNIVERSE CHAMPION! ALL 5 STAGES CLEARED!
            </div>
          )}
          {(lastGoldReward > 0 || (hud.winnerSlot === 0 && records.winStreak >= 2)) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {lastGoldReward > 0 && (
                <span
                  data-testid="fighter-gold-reward"
                  className="rounded-full border-2 border-amber-300 bg-slate-950/95 px-4 py-0.5 text-base font-black text-amber-300 shadow-lg"
                >
                  🪙 +{lastGoldReward} GOLD → KAI&apos;S WORKSHOP
                </span>
              )}
              {hud.winnerSlot === 0 && records.winStreak >= 2 && (
                <span className="rounded-full border-2 border-orange-300 bg-orange-950/95 px-3 py-0.5 text-sm font-black text-orange-200 shadow-lg">
                  🔥 {records.winStreak} WIN STREAK
                </span>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {mode === 'arcade_ladder' && hud.winnerSlot === 0 && arcadeStage < TOTAL_ARCADE_STAGES ? (
              <button
                type="button"
                data-testid="arcade-next-stage-button"
                onClick={advanceArcadeStage}
                className="rounded-full border-4 border-emerald-200 bg-emerald-400 px-8 py-2.5 text-2xl font-black text-slate-950 shadow-xl hover:brightness-110"
              >
                Next Opponent (Stage {arcadeStage + 1}/{TOTAL_ARCADE_STAGES}) →
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  mode === 'arcade_ladder'
                    ? startMatch(
                        p1Choice,
                        undefined,
                        'arcade_ladder',
                        hud.winnerSlot === 0 ? 1 : arcadeStage,
                      )
                    : startMatch()
                }
                className="rounded-full border-4 border-amber-200 bg-amber-400 px-8 py-2.5 text-2xl font-black text-slate-950 shadow-xl hover:brightness-110"
              >
                {mode === 'arcade_ladder'
                  ? hud.winnerSlot === 0
                    ? 'Play Arcade Again'
                    : `Retry Stage ${arcadeStage}`
                  : 'Rematch'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setScreen('select')}
              className="rounded-full border-4 border-sky-200 bg-sky-500 px-7 py-2.5 text-2xl font-black text-slate-950 shadow-xl hover:brightness-110"
            >
              Character Select
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-full border-2 border-white/70 bg-slate-900/95 px-6 py-2.5 text-xl font-bold text-white shadow-xl hover:bg-slate-800"
            >
              Back to Title
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM SUPER METERS + UTILITY CONTROLS */}
      {mode !== 'cpu_cpu' && (
        <div role="group" aria-label={mode === 'practice' ? 'Practice movement' : 'Touch movement'} className="absolute bottom-24 left-2 z-30 grid grid-cols-3 gap-1 [@media(pointer:fine)]:hidden">
          {([['up', '↑', 'Jump', 'col-start-2'], ['left', '←', 'Move left', 'col-start-1'],
            ['down', '↓', 'Crouch', ''], ['right', '→', 'Move right', '']] as const).map(([key, arrow, label, placement]) => (
            <button key={key} type="button" aria-label={label} className={`h-9 w-9 touch-none rounded-lg border border-white/40 bg-slate-950/80 text-lg font-bold ${placement}`}
              onPointerDown={event => {
                event.currentTarget.setPointerCapture(event.pointerId);
                setVirtualKey(key, true);
              }}
              onPointerUp={() => setVirtualKey(key, false)}
              onPointerCancel={() => setVirtualKey(key, false)}
              onLostPointerCapture={() => setVirtualKey(key, false)}>{arrow}</button>
          ))}
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-2.5 sm:p-4">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-[1fr_auto_1fr] items-end gap-3">
          {/* P1 Super Gauge */}
          <div>
            <div className="mb-0.5 flex items-center justify-between text-xs font-bold sm:text-sm">
              <span className={hud.p1.superMeter >= 100 ? 'animate-pulse text-amber-300' : 'text-amber-100'}>
                {hud.p1.superMeter >= 100 ? (mode === 'cpu_cpu' ? '★ SUPER READY!' : '★ SUPER READY! (Press T)') : `SUPER METER ${hud.p1.superMeter}%`}
              </span>
            </div>
            <div className="h-3.5 w-full -skew-x-12 overflow-hidden rounded border-2 border-amber-200/80 bg-slate-900">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.p1.superMeter >= 100
                    ? 'bg-gradient-to-r from-yellow-300 via-orange-400 to-red-500'
                    : 'bg-gradient-to-r from-lime-400 to-amber-400'
                }`}
                style={{ width: `${hud.p1.superMeter}%` }}
              />
            </div>
          </div>

          {/* Center Quick Controls & On-Screen Special Buttons */}
          <div className={`flex flex-wrap items-center justify-center gap-1.5 ${mode === 'practice' ? 'max-w-[min(64vw,760px)]' : ''}`}>
            {mode === 'cpu_cpu' ? (
              <span className="rounded-lg bg-violet-950/90 px-2.5 py-1 text-xs font-bold text-violet-100 sm:text-sm">CPU vs CPU</span>
            ) : <>
            <button
              type="button"
              data-testid="virtual-block-button"
              onPointerDown={() => setVirtualKey('block', true)}
              onPointerUp={() => setVirtualKey('block', false)}
              onPointerLeave={() => setVirtualKey('block', false)}
              className="rounded-lg border border-cyan-300/70 bg-cyan-500/20 px-2.5 py-1 text-xs font-bold text-cyan-200 hover:bg-cyan-500/35 sm:text-sm"
            >
              Block (Shift/Q)
            </button>
            <button
              type="button"
              onPointerDown={() => setVirtualKey('lp', true)}
              onPointerUp={() => setVirtualKey('lp', false)}
              onPointerLeave={() => setVirtualKey('lp', false)}
              className="rounded-lg border border-white/30 bg-slate-900/90 px-2.5 py-1 text-xs font-bold text-white hover:bg-slate-800 sm:text-sm"
            >
              Jab (F)
            </button>
            <button
              type="button"
              onPointerDown={() => setVirtualKey('hp', true)}
              onPointerUp={() => setVirtualKey('hp', false)}
              onPointerLeave={() => setVirtualKey('hp', false)}
              className="rounded-lg border border-white/30 bg-slate-900/90 px-2.5 py-1 text-xs font-bold text-white hover:bg-slate-800 sm:text-sm"
            >
              Heavy (G)
            </button>
            <button
              type="button"
              onPointerDown={() => setVirtualKey('hk', true)}
              onPointerUp={() => setVirtualKey('hk', false)}
              onPointerLeave={() => setVirtualKey('hk', false)}
              className="rounded-lg border border-white/30 bg-slate-900/90 px-2.5 py-1 text-xs font-bold text-white hover:bg-slate-800 sm:text-sm"
            >
              Kick (H)
            </button>
            <button
              type="button"
              data-testid="virtual-throw-button"
              onPointerDown={() => setVirtualThrow(true)}
              onPointerUp={() => setVirtualThrow(false)}
              onPointerLeave={() => setVirtualThrow(false)}
              className="rounded-lg border border-fuchsia-300/60 bg-fuchsia-500/20 px-2.5 py-1 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-500/35 sm:text-sm"
            >
              Throw (E)
            </button>
            <button
              type="button"
              onPointerDown={() => setVirtualKey('special', true)}
              onPointerUp={() => setVirtualKey('special', false)}
              onPointerLeave={() => setVirtualKey('special', false)}
              className="rounded-lg border border-amber-300/60 bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/35 sm:text-sm"
            >
              Special (R)
            </button>
            </>}
            {mode === 'practice' && (
              <>
                <select aria-label="Practice challenge" title="Cycle drills with controller Select" value={hud.challenge?.id ?? ''}
                  onChange={event => {
                    resetPractice((event.target.value || undefined) as PracticeChallengeId | undefined);
                    event.currentTarget.blur();
                  }}
                  className="rounded-lg border border-emerald-300/60 bg-emerald-950 px-2 py-1 text-xs font-bold text-emerald-100 sm:text-sm">
                  <option value="">Free Practice</option>
                  {(Object.keys(PRACTICE_CHALLENGES) as PracticeChallengeId[]).map(id => {
                    const cleared = records.clearedDrills.includes(`${p1Choice}:${id}`);
                    return (
                      <option key={id} value={id}>
                        {cleared ? '✓ ' : ''}
                        {PRACTICE_CHALLENGES[id]}
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  data-testid="practice-dummy-toggle"
                  onClick={cyclePracticeDummy}
                  disabled={Boolean(hud.challenge)}
                  className="rounded-lg border border-cyan-300/60 bg-cyan-950/90 px-2.5 py-1 text-xs font-bold text-cyan-200 hover:bg-cyan-900 disabled:opacity-40 sm:text-sm"
                >
                  Dummy: {practiceDummy === 'stand' ? 'Stand' : practiceDummy === 'guard' ? 'Guard' : 'CPU'}
                </button>
                <button
                  type="button"
                  data-testid="hitbox-toggle"
                  onClick={() => setShowHitboxes((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold sm:text-sm ${
                    showHitboxes
                      ? 'border-lime-300 bg-lime-400 text-slate-950'
                      : 'border-lime-300/60 bg-lime-950/90 text-lime-200 hover:bg-lime-900'
                  }`}
                >
                  Hitboxes: {showHitboxes ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  data-testid="practice-reset-button"
                  onClick={() => resetPractice(hud.challenge?.id)}
                  className="rounded-lg border border-white/30 bg-slate-900/90 px-2 py-1 text-xs font-bold text-amber-200 hover:bg-slate-800 sm:text-sm"
                >
                  {hud.challenge ? 'Retry Drill' : 'Reset'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !musicMuted;
                setMusicMuted(next);
                fighterAudio.setMusicMuted(next);
              }}
              className="rounded-lg border border-sky-300/60 bg-sky-950/90 px-2.5 py-1 text-xs font-bold text-sky-100 hover:bg-sky-900 sm:text-sm"
            >
              {musicMuted ? 'BGM Off' : 'BGM On'}
            </button>
            <button
              type="button"
              onClick={toggleVoicesMuted}
              className="rounded-lg border border-emerald-300/60 bg-emerald-950/90 px-2.5 py-1 text-xs font-bold text-emerald-100 hover:bg-emerald-900 sm:text-sm"
            >
              {voicesMuted ? 'SFX Off' : 'SFX On'}
            </button>
            <button
              type="button"
              data-testid="fighter-pause-button"
              onClick={() => setIsMatchPaused((v) => !v)}
              className="rounded-lg border border-amber-300/60 bg-amber-950/90 px-2.5 py-1 text-xs font-bold text-amber-100 hover:bg-amber-900 sm:text-sm"
            >
              Pause
            </button>
            <button
              type="button"
              onClick={() => setShowMoveList((v) => !v)}
              className="rounded-lg border border-violet-300/60 bg-violet-950/90 px-2.5 py-1 text-xs font-bold text-violet-100 hover:bg-violet-900 sm:text-sm"
            >
              Moves
            </button>
            <button
              type="button"
              onClick={() => setScreen('select')}
              className="rounded-lg border border-white/30 bg-slate-900/90 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800 sm:text-sm"
            >
              Select
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg border border-rose-300/50 bg-rose-950/80 px-2.5 py-1 text-xs font-bold text-rose-100 hover:bg-rose-900 sm:text-sm"
            >
              Exit
            </button>
          </div>

          {/* P2 Super Gauge */}
          <div>
            <div className="mb-0.5 flex items-center justify-end text-xs font-bold sm:text-sm">
              <span className={hud.p2.superMeter >= 100 ? 'animate-pulse text-cyan-300' : 'text-sky-100'}>
                {hud.p2.superMeter >= 100 ? '★ SUPER READY!' : `SUPER METER ${hud.p2.superMeter}%`}
              </span>
            </div>
            <div className="h-3.5 w-full skew-x-12 overflow-hidden rounded border-2 border-sky-200/80 bg-slate-900">
              <div
                className={`ml-auto h-full transition-all duration-100 ${
                  hud.p2.superMeter >= 100
                    ? 'bg-gradient-to-l from-white via-cyan-300 to-blue-500'
                    : 'bg-gradient-to-l from-cyan-400 to-blue-500'
                }`}
                style={{ width: `${hud.p2.superMeter}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* MID-MATCH PAUSE OVERLAY */}
      {isMatchPaused && !showMoveList && (
        <div
          role="dialog"
          aria-label="Match Paused"
          data-testid="fighter-pause-modal"
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border-4 border-amber-300 bg-slate-900 p-6 text-center text-white shadow-2xl">
            <h2 className="text-4xl font-black tracking-wider text-amber-300">PAUSED</h2>
            <p className="mt-1 text-sm text-slate-300">
              {FIGHTER_ARENAS[arena].name} · {hud.p1.name} vs {hud.p2.name}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setIsMatchPaused(false)}
                className="rounded-full border-2 border-amber-200 bg-amber-400 py-2 text-2xl font-black text-slate-950 shadow-lg hover:brightness-110"
              >
                Resume Fight
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMatchPaused(false);
                  setShowMoveList(true);
                }}
                className="rounded-full border-2 border-violet-300/70 bg-violet-900/80 py-2 text-xl font-bold text-violet-100 hover:bg-violet-800"
              >
                Command / Move List
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !musicMuted;
                    setMusicMuted(next);
                    fighterAudio.setMusicMuted(next);
                  }}
                  className="rounded-full border border-sky-300/60 bg-sky-950/90 py-1.5 text-base font-bold text-sky-100 hover:bg-sky-900"
                >
                  {musicMuted ? 'BGM: Off' : 'BGM: On'}
                </button>
                <button
                  type="button"
                  onClick={toggleVoicesMuted}
                  className="rounded-full border border-emerald-300/60 bg-emerald-950/90 py-1.5 text-base font-bold text-emerald-100 hover:bg-emerald-900"
                >
                  {voicesMuted ? 'SFX / Voices: Off' : 'SFX / Voices: On'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMatchPaused(false);
                  startMatch(p1Choice, p2Choice, mode, arcadeStage);
                }}
                className="rounded-full border border-white/30 bg-slate-800 py-1.5 text-lg font-bold text-white hover:bg-slate-700"
              >
                Restart Match
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsMatchPaused(false);
                    setScreen('select');
                  }}
                  className="rounded-full border border-sky-300/50 bg-sky-900/70 py-1.5 text-base font-bold text-sky-100 hover:bg-sky-800"
                >
                  Character Select
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMatchPaused(false);
                    onExit();
                  }}
                  className="rounded-full border border-rose-300/50 bg-rose-950/80 py-1.5 text-base font-bold text-rose-100 hover:bg-rose-900"
                >
                  Back to Title
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MOVE LIST MODAL */}
      {showMoveList && (
        <div
          role="dialog"
          aria-label="Fighter Move List"
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border-4 border-amber-300 bg-slate-900 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-3xl font-black text-amber-300">COMMAND LIST (PAUSED)</h2>
              <button
                type="button"
                onClick={() => setShowMoveList(false)}
                className="rounded-full bg-amber-400 px-5 py-1 text-xl font-black text-slate-950"
              >
                Resume
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIGHTER_ROSTER.map((fighter) => (
                <div key={fighter.id} className="rounded-2xl border border-white/15 bg-slate-950/85 p-3">
                  <h3 className="text-2xl font-black" style={{ color: fighter.accentColor }}>
                    {fighter.name}
                  </h3>
                  <p className="text-xs font-bold text-slate-300">{fighter.archetype}</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    <li>
                      <strong>{fighter.moves.fireball.displayName}:</strong> R (or ↓↘→ + F/G)
                    </li>
                    <li>
                      <strong>{fighter.moves.uppercut.displayName}:</strong> ↑/→ + R (or →↓↘ + F/G)
                    </li>
                    <li>
                      <strong>{fighter.moves.spinKick.displayName}:</strong> ←/↓ + R (or ↓↙← + H)
                    </li>
                    <li>
                      <strong>{fighter.moves.lowKick.displayName}:</strong> ↓ + H (Low Sweep!)
                    </li>
                    <li>
                      <strong>{fighter.moves.super.displayName}:</strong> T at 100% Super Meter
                    </li>
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm text-slate-300">
              Tip: Chain <strong className="text-amber-300">Jab → Heavy / Kick / Sweep → Special</strong> for smooth target combos! Hold{' '}
              <strong className="text-cyan-300">Shift / Q / LT</strong> (or <strong>Back</strong>) to block — hold{' '}
              <strong className="text-cyan-300">↓ + Block</strong> for low sweeps, and tap Block right before impact for a{' '}
              <strong className="text-amber-300">PERFECT BLOCK</strong> (0 chip damage + bonus Super Meter)! Break turtle guards up close with{' '}
              <strong className="text-fuchsia-300">Throw</strong> (<kbd className="rounded bg-white/15 px-1">E</kbd>,{' '}
              <kbd className="rounded bg-white/15 px-1">F+H</kbd>,{' '}
              <kbd className="rounded bg-white/15 px-1">→/← + G</kbd>, or <strong className="text-emerald-300">LB</strong>{' '}
              on USB Pad) — press Throw within 7 frames of being grabbed for a{' '}
              <strong className="text-sky-300">THROW TECH!</strong>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default StreetFighterMiniGame;
