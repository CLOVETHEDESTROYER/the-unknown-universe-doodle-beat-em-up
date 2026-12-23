import {challengeAction} from './gameplay/chestChallenges';
import {redeemDiscovery} from './gameplay/chestDiscoveries';
import React, { Suspense, lazy, useEffect, useState } from "react";
import GameUpdates from "./components/GameUpdates";
import { LATEST_UPDATE, markLatestUpdateSeen, readSeenUpdate } from "./gameplay/gameUpdates";
import { CAMPAIGN_SAVE_KEY, readCampaignSave, writeCampaignSave, type CampaignSave } from './gameplay/campaignSave';
import TouchControls from "./components/TouchControls";
import AlleyRescue from "./components/AlleyRescue";
import RosterUnlockPad from "./components/RosterUnlockPad";
import SecretCodeEntry from './components/SecretCodeEntry';
import {readTurkeyKingUnlocked,unlockTurkeyKing,selectTurkeyKing} from './gameplay/turkeyKingUnlock';
import {readThanksgivingEnabled,readWorldTheme,resolveSeasonalTheme,storeThanksgivingEnabled,storeWorldTheme,type WorldThemeChoice} from './gameplay/seasonalTheme';
import {isChristmasAvailable,readChristmasPreview,storeChristmasPreview,watchChristmasAvailability,readSpiritOfChristmasUnlock,unlockSpiritOfChristmas} from './gameplay/christmasEvent';
import UIOverlay from "./components/UIOverlay";
import { CHARACTER_CONFIGS, CHARACTER_IDS, ROSTER_UNLOCK_STORAGE_KEY } from "./characters";
import { CharacterId, DifficultyMode, GameStats } from "./types";
import { FINAL_LEVEL, FLIGHT_LEVEL } from "./campaign";
import { createLoadout, equipKaiArm } from './gameplay/powerups';
import { SIGNATURE_SPECIALS } from './gameplay/signatureSpecials';
import {HERO_MOBILITY} from './gameplay/heroMobility';
import { mobileImagePath, isMobileGraphicsEnabled } from './gameplay/mobileRuntime';
import { GAME_LOADING_EVENT } from './gameplay/loadingProgress';
import { CAMERA_MOTION_KEY, readCameraMotion } from './gameplay/footfallCamera';
import CutscenePlayer from './components/CutscenePlayer';
import LevelResults from './components/LevelResults';
import Workshop from './components/Workshop';
import BuddyPicker from './components/BuddyPicker';
import PauseOverlay from './components/PauseOverlay';
import VictoryOverlay from './components/VictoryOverlay';
import TitleOptionsModal from './components/TitleOptionsModal';
import { useBackgroundMusic } from './components/useBackgroundMusic';
import {
  DEFAULT_STATS,
  KAI_RESCUE_KEY,
  LEVEL_ONE_INTRO_IMAGE,
  START_SCREEN_IMAGE,
  clamp,
  getInitialCharacterId,
  getInitialDifficulty,
  getInitialStats,
  isRosterUnlockBypassed,
  isRosterUnlockedFromStorage,
  readKaiRescued,
  shouldBypassStartFlow,
  shouldUseAutoRun,
  shouldUseLegacyBrawler,
  shouldUseLegacyDesktopControls,
  supportsLegacyBrawler
} from './gameplay/appBootstrap';
import {WALLET_KEY,COLLECTOR_SWEEP_GEMS,GRAND_SWEEP_GEMS,GRAND_SWEEP_GOLD,readWallet,bankLevelResult,acknowledgeResults,unfinishedLevelResult,trackRewardRun,nextRewardLevel,levelResult,type LevelResult,type PendingResult,type Wallet} from './gameplay/levelRewards';
import {CAMPAIGN_CHAPTERS,highestUnlockedChapter,isFullItemSweep,readBestRanks,readClearedHeroes,readLevelSweeps,recordBestRank,recordHeroCampaignClear,recordLevelSweep,type ArcadeRank} from './gameplay/stageRanks';
import {redeemSupply,equipCosmetic} from './gameplay/workshop';
import {openWorkshopCrate,collectCrateReward,CRATES} from './gameplay/workshopCrates';
import {COLLECTIBLE_CARDS} from './gameplay/collectibleCards';
import {readFighterRecords,type FighterRecords} from './gameplay/fighter/fighterRecords';
import {GamepadMenuRepeater,pollFighterGamepadMenu} from './gameplay/fighter/fighterGamepad';
import {exchangeChestGems} from './gameplay/chestBonuses';
import {equippedSpecial,SPECIALS,SHOP_ITEMS} from './gameplay/shopCatalog';
import { LEVEL_EXIT_STORIES, STORY_CHAPTERS, type StoryChapterId } from './story/campaignStory';
import { getAudioSettings, installGameAudio, installAudioDebug, subscribeAudioSettings, setEffectsPaused } from './audio/gameAudio';
import { getConnectedGamepadName, installGamepadControls, subscribeGamepadStatus } from './gameplay/gamepadControls';

const CombatGallery = lazy(() => import("./components/CombatGallery"));
const StreetFighterMiniGame = lazy(() => import("./components/StreetFighterMiniGame"));
const loadPlatformer = () => import('./components/PlatformerGameEngine');
const loadFlight = () => import('./components/FlightGameEngine');
const loadLegacy = () => import('./components/GameEngine');
const PlatformerGameEngine = lazy(loadPlatformer);
const FlightGameEngine = lazy(loadFlight);
const GameEngine = lazy(loadLegacy);
type AppPhase = "start" | "characterSelect" | "story" | "intro" | "game" | "alleyRescue" | "results" | "workshop" | "fighter";
type TitlePanel = "options" | "credits" | "updates" | null;

function isFighterQueryRequested(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("mode") === "fighter";
}

function isFighterAutoStartRequested(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("autostart") === "1";
}

const App: React.FC = () => {
  const [wallet,setWallet]=useState(()=>readWallet(DEFAULT_STATS));
  const walletRef=React.useRef(wallet);walletRef.current=wallet;
  useEffect(()=>{
    const syncWallet=()=>{
      setWallet(readWallet(DEFAULT_STATS));
      setFighterRecords(readFighterRecords());
    };
    window.addEventListener('unknown-universe:wallet-updated',syncWallet);
    return ()=>window.removeEventListener('unknown-universe:wallet-updated',syncWallet);
  },[]);
  const [workshopReturn,setWorkshopReturn]=useState<'start'|'story'>('start');
  const [shopError,setShopError]=useState('');
  const [shopMessage,setShopMessage]=useState('');
  const shopBusy=React.useRef(false);
  const workshopClosing=React.useRef(false);
  const initialResults=React.useRef(shouldBypassStartFlow()?null:wallet.pending).current;
  const [results,setResults]=useState<LevelResult|null>(initialResults?.result??null);
  const [resultError,setResultError]=useState('');
  const [bestRanks,setBestRanks]=useState<Partial<Record<number,ArcadeRank>>>(()=>readBestRanks());
  const [clearedHeroes,setClearedHeroes]=useState<string[]>(()=>readClearedHeroes());
  const [levelSweeps,setLevelSweeps]=useState<number[]>(()=>readLevelSweeps());
  const [fighterRecords,setFighterRecords]=useState<FighterRecords>(()=>readFighterRecords());
  const [isNewBestRank,setIsNewBestRank]=useState(false);
  const [isNewSweepAchievement,setIsNewSweepAchievement]=useState(false);
  const [completedAllSweeps,setCompletedAllSweeps]=useState(false);
  const [startingChapter,setStartingChapter]=useState<number>(1);
  const [selectFocusIdx,setSelectFocusIdx]=useState<number>(0);
  const menuRepeaterRef=React.useRef<GamepadMenuRepeater>(new GamepadMenuRepeater());
  const pendingResult=React.useRef<PendingResult|null>(initialResults);
  const resultsContinuing=React.useRef(false);
  // Read once at startup; engine snapshots drive writes without per-frame polling.
  const [savedCampaign, setSavedCampaign] = useState(() => readCampaignSave(DEFAULT_STATS));
  const [saveError, setSaveError] = useState('');
  const [campaignActive, setCampaignActive] = useState(Boolean(initialResults));
  const [alleyCampaign, setAlleyCampaign] = useState(false);
  const [alleyCompleted, setAlleyCompleted] = useState(false);
  const [restoreCheckpoint, setRestoreCheckpoint] = useState<GameStats['campaignCheckpoint']>();
  const [runId, setRunId] = useState(0);
  const [confirmNewRun, setConfirmNewRun] = useState(false);
  const [stats, updateStats] = useState<GameStats>(()=>trackRewardRun(initialResults?.campaign.stats??getInitialStats()));
  const setStats=React.useCallback((action:React.SetStateAction<GameStats>)=>{
    updateStats(previous=>trackRewardRun(typeof action==='function'?action(previous):action));
  },[]);
  const [difficulty, setDifficulty] = useState<DifficultyMode>(()=>initialResults?.campaign.difficulty??getInitialDifficulty());
  const [selectedCharacterId, setSelectedCharacterId] = useState<CharacterId>(()=>initialResults?.campaign.stats.selectedCharacterId??getInitialCharacterId());
  const activeShopMove=equippedSpecial(wallet.equipped,selectedCharacterId);
  const specialLabel=activeShopMove==='classic'?SIGNATURE_SPECIALS[selectedCharacterId].name:SPECIALS[activeShopMove].name;
  const [isRosterUnlocked, setIsRosterUnlocked] = useState(() => isRosterUnlockedFromStorage() || isRosterUnlockBypassed());
  const [kaiRescued, setKaiRescued] = useState(readKaiRescued);
  const completeAlleyRescue = React.useCallback(() => {
    setKaiRescued(true);
    try { localStorage.setItem(KAI_RESCUE_KEY, 'true'); } catch { /* Available for this session. */ }
    if (alleyCampaign && !alleyCompleted) {
      setStats(previous => previous.selectedCharacterId !== 'xgod' ? previous : {
        ...previous,
        equipment: equipKaiArm(previous.equipment ?? createLoadout('hands'), previous.level),
        hasFlameSword: false,
        swordDurability: 0
      });
      setAlleyCompleted(true);
    }
  }, [alleyCampaign, alleyCompleted]);
  const [worldTheme, setWorldTheme] = useState<WorldThemeChoice>(readWorldTheme);
  const [thanksgivingEnabled,setThanksgivingEnabled] = useState(readThanksgivingEnabled);
  const [turkeyKingUnlocked,setTurkeyKingUnlocked] = useState(readTurkeyKingUnlocked);
  const changeWorldTheme = (choice: WorldThemeChoice) => {
    storeWorldTheme(choice);
    setWorldTheme(choice);
    setThanksgivingEnabled(choice === "thanksgiving");
  };
  const activateTurkeyKing=()=>{unlockTurkeyKing();setTurkeyKingUnlocked(true);setSelectedCharacterId('turkey_king');changeWorldTheme('thanksgiving');};
  const changeThanksgiving = (enabled:boolean) => {storeThanksgivingEnabled(enabled);setThanksgivingEnabled(enabled);if(enabled)setWorldTheme('thanksgiving');else if(worldTheme==='thanksgiving')setWorldTheme('classic');};
  const [christmasAvailable,setChristmasAvailable]=useState(isChristmasAvailable);
  const [christmasPreview,setChristmasPreview]=useState(readChristmasPreview);
  const [spiritOfChristmasUnlocked,setSpiritOfChristmasUnlocked]=useState(readSpiritOfChristmasUnlock);
  useEffect(()=>watchChristmasAvailability(setChristmasAvailable),[]);
  const changeChristmasPreview=(enabled:boolean)=>{
    storeChristmasPreview(enabled);setChristmasPreview(enabled);
    const available=isChristmasAvailable();setChristmasAvailable(available);
    if(enabled)setSelectedCharacterId('killer_klause');
    else if(!available&&selectedCharacterId==='killer_klause')setSelectedCharacterId('xgod');
  };
  const activateSpiritOfChristmas=()=>{unlockSpiritOfChristmas();setSpiritOfChristmasUnlocked(true);changeChristmasPreview(true);setSelectedCharacterId('killer_klause');};
  const newRunTheme=(charId:CharacterId=selectedCharacterId):GameStats['seasonalTheme']=>resolveSeasonalTheme({worldTheme,characterId:charId,christmasPreview});
  const secretCodeProps={enabled:thanksgivingEnabled,onChange:changeThanksgiving,onTurkeyKing:activateTurkeyKing,
    christmasActive:christmasAvailable,christmasPreview,onChristmasPreview:changeChristmasPreview,onSpiritOfChristmas:activateSpiritOfChristmas};
  const [appPhase, setAppPhase] = useState<AppPhase>(() => isFighterQueryRequested() ? "fighter" : initialResults?initialResults.stage==='shop'?'workshop':'results':shouldBypassStartFlow() ? "game" : "start");
  const appPhaseRef = React.useRef<AppPhase>(appPhase);
  appPhaseRef.current = appPhase;
  const [storyChapter, setStoryChapter] = useState<StoryChapterId | null>(initialResults?.campaign.story??null);
  const storyTransitionRef = React.useRef(Boolean(initialResults));
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [seenUpdate, setSeenUpdate] = useState(readSeenUpdate);
  const [hasLegacyPlayHistory] = useState(isRosterUnlockedFromStorage);
  const returningPlayer = seenUpdate !== null || Boolean(savedCampaign) || kaiRescued || hasLegacyPlayHistory;
  const [updatesAfter, setUpdatesAfter] = useState<number | null>(seenUpdate ?? 0);
  const [titlePanel, setTitlePanel] = useState<TitlePanel>(() =>
    appPhase === "start" && returningPlayer && (seenUpdate ?? 0) < LATEST_UPDATE ? "updates" : null
  );

  const closeUpdates = () => {
    setSeenUpdate(markLatestUpdateSeen());
    setTitlePanel(null);
  };

  const rememberPlay = () => {
    // First-time players have already started on the current release.
    if (seenUpdate === null) setSeenUpdate(markLatestUpdateSeen());
  };
  const [workshopOpen,setWorkshopOpen]=useState(false);
  const workshopDialogRef=React.useRef<HTMLDialogElement>(null);
  const workshopTriggerRef=React.useRef<HTMLButtonElement>(null);
  const closeWorkshop=()=>{workshopDialogRef.current?.close();setWorkshopOpen(false);workshopTriggerRef.current?.focus();};
  useEffect(()=>{
    if(workshopOpen)workshopDialogRef.current?.showModal();
  },[workshopOpen]);
  const [isIntroExiting, setIsIntroExiting] = useState(false);
  const introStartedRef = React.useRef(0);
  const [isPaused, setIsPaused] = useState(false);
  const [mobileGraphics] = useState(isMobileGraphicsEnabled);
  const [portraitPhone, setPortraitPhone] = useState(() => mobileGraphics && window.innerWidth < 768 && window.innerHeight > window.innerWidth);
  const [graphicsLost, setGraphicsLost] = useState(false);
  const gameSuspended = isPaused || portraitPhone || graphicsLost;
  const [isIdeatorCollapsed, setIsIdeatorCollapsed] = useState(false);
  const [playerSprite, setPlayerSprite] = useState<string | null>(null);
  const [useLegacyDesktopControls] = useState(shouldUseLegacyDesktopControls);
  const [requestedLegacyBrawler, setRequestedLegacyBrawler] = useState(shouldUseLegacyBrawler);
  const useLegacyBrawler = requestedLegacyBrawler && supportsLegacyBrawler(selectedCharacterId);
  const [useAutoRun] = useState(shouldUseAutoRun);
  const [audioSettings,setAudioSettings]=useState(getAudioSettings);
  const [cameraMotion,setCameraMotion]=useState(readCameraMotion);
  const cameraMotionOption = (
    <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/75 px-3 py-2 text-sm text-white">
      <span>Camera motion</span>
      <input type="checkbox" checked={cameraMotion} onChange={event=>{
        const enabled = event.currentTarget.checked;
        setCameraMotion(enabled);
        try { localStorage.setItem(CAMERA_MOTION_KEY,enabled?'on':'off'); } catch { /* Use the setting for this visit. */ }
      }} className="h-4 w-4 accent-amber-300" />
    </label>
  );
  useEffect(() => {
    const update = (event: Event) => setLoadingProgress((event as CustomEvent<number>).detail);
    window.addEventListener(GAME_LOADING_EVENT, update);
    return () => window.removeEventListener(GAME_LOADING_EVENT, update);
  }, []);
  useEffect(() => { setLoadingProgress(0); }, [stats.level, selectedCharacterId, difficulty, playerSprite]);
  useEffect(() => {
    if (appPhase !== 'characterSelect') return;
    const load = useLegacyBrawler ? loadLegacy : stats.level === FLIGHT_LEVEL ? loadFlight : loadPlatformer;
    void load().catch(() => { /* React.lazy handles a later import failure. */ });
  }, [appPhase, useLegacyBrawler, stats.level]);
  useEffect(()=>{
    const removeAudio=installGameAudio(),removeDebug=installAudioDebug();
    const unsubscribe=subscribeAudioSettings(()=>setAudioSettings(getAudioSettings()));
    return ()=>{unsubscribe();removeDebug();removeAudio();};
  },[]);
  useEffect(()=>{setEffectsPaused((appPhase!=='game'&&appPhase!=='alleyRescue')||(appPhase==='game'&&gameSuspended));},[appPhase,gameSuspended]);

  useEffect(() => {
    let frame = 0;
    const fitViewport = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = window.visualViewport?.height ?? window.innerHeight;
        document.documentElement.style.setProperty('--app-height', `${Math.round(height)}px`);
        setPortraitPhone(mobileGraphics && window.innerWidth < 768 && window.innerHeight > window.innerWidth);
      });
    };
    const backgrounded = () => { if (document.hidden) setIsPaused(true); };
    const graphicsInterrupted = () => setGraphicsLost(true);
    fitViewport();
    window.addEventListener('resize', fitViewport);
    window.visualViewport?.addEventListener('resize', fitViewport);
    document.addEventListener('visibilitychange', backgrounded);
    window.addEventListener('unknown-universe:graphics-lost', graphicsInterrupted);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fitViewport);
      window.visualViewport?.removeEventListener('resize', fitViewport);
      document.removeEventListener('visibilitychange', backgrounded);
      window.removeEventListener('unknown-universe:graphics-lost', graphicsInterrupted);
    };
  }, [mobileGraphics]);

  useEffect(() => {
    if (appPhase !== "intro") {
      introStartedRef.current = 0;
      setIsIntroExiting(false);
      return;
    }

    if (!introStartedRef.current) introStartedRef.current = performance.now();
    if (!useLegacyBrawler && loadingProgress < 1) return;
    const remaining = Math.max(0, (useLegacyBrawler ? 3200 : 1200) - (performance.now() - introStartedRef.current));

    const beginExitTimer = window.setTimeout(() => {
      setIsIntroExiting(true);
    }, remaining);

    const finishIntroTimer = window.setTimeout(() => {
      setAppPhase("game");
      setIsIntroExiting(false);
    }, remaining + 800);

    return () => {
      window.clearTimeout(beginExitTimer);
      window.clearTimeout(finishIntroTimer);
    };
  }, [appPhase, loadingProgress, useLegacyBrawler]);

  const unlockRoster = React.useCallback(() => {
    try { window.localStorage.setItem(ROSTER_UNLOCK_STORAGE_KEY, "true"); } catch { /* Keep the roster unlocked for this session. */ }
    setIsRosterUnlocked(true);
  }, []);

  useEffect(() => {
    if (!stats.isVictory || selectedCharacterId !== "xgod" || typeof window === "undefined") {
      return;
    }

    unlockRoster();
  }, [selectedCharacterId, stats.isVictory, unlockRoster]);

  useEffect(() => {
    if (appPhase !== 'game' || !stats.isVictory) return;
    // The completed renderer stays released after the finale; expose the saved
    // result without mounting a fresh final-level scene behind the summary.
    const previous = window.render_game_to_text;
    const render = () => JSON.stringify({mode:'victory', selectedCharacterId, stats});
    window.render_game_to_text = render;
    return () => {if (window.render_game_to_text === render) window.render_game_to_text = previous;};
  }, [appPhase, selectedCharacterId, stats]);

  useEffect(() => {
    if (appPhase !== "start") {
      return;
    }

    const handleStartShortcut = (event: KeyboardEvent) => {
      if(workshopOpen)return;
      if (event.repeat) {
        return;
      }

      if (titlePanel === "updates") return;

      if (event.key === "Escape") {
        setTitlePanel(null);
        return;
      }

      if (titlePanel || confirmNewRun) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "enter" || key === " " || key === "s") {
        event.preventDefault();
        if (savedCampaign) continueCampaign(); else startGameFromTitle();
      }
    };

    window.addEventListener("keydown", handleStartShortcut);
    return () => {
      window.removeEventListener("keydown", handleStartShortcut);
    };
  }, [appPhase, titlePanel, savedCampaign, confirmNewRun,workshopOpen]);

  // USB Gamepad menu navigation for Title Screen & Character Select!
  useEffect(() => {
    if (appPhase !== "start" && appPhase !== "characterSelect") return;
    if (titlePanel || confirmNewRun || workshopOpen) return;
    menuRepeaterRef.current.reset();
    const visibleHeroes = CHARACTER_IDS.filter((id) => id !== 'killer_klause' || christmasAvailable);
    let raf = 0;
    const poll = (now: number) => {
      const ev = menuRepeaterRef.current.sample(pollFighterGamepadMenu(0), now);
      if (appPhase === "start") {
        if (ev.confirm || ev.start) {
          if (savedCampaign) continueCampaign();
          else startGameFromTitle();
          return;
        }
      } else if (appPhase === "characterSelect") {
        if (ev.cancel) {
          setAppPhase("start");
          return;
        }
        if (ev.left) setSelectFocusIdx((i) => (i - 1 + visibleHeroes.length) % visibleHeroes.length);
        else if (ev.right) setSelectFocusIdx((i) => (i + 1) % visibleHeroes.length);
        else if (ev.up) setSelectFocusIdx((i) => (i - 4 + visibleHeroes.length) % visibleHeroes.length);
        else if (ev.down) setSelectFocusIdx((i) => (i + 4) % visibleHeroes.length);
        if (ev.confirm || ev.start) {
          const heroId = visibleHeroes[selectFocusIdx] ?? visibleHeroes[0];
          if (heroId) beginRunWithCharacter(heroId);
          return;
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [appPhase, titlePanel, confirmNewRun, workshopOpen, savedCampaign, christmasAvailable, selectFocusIdx]);

  const togglePauseRef = React.useRef<() => void>(() => {});
  const [gamepadToast, setGamepadToast] = useState<string | null>(null);

  useEffect(() => {
    const uninstallPad = installGamepadControls({
      onTogglePause: () => togglePauseRef.current()
    });
    let toastTimer = 0;
    let lastPad = getConnectedGamepadName();
    const unsubPad = subscribeGamepadStatus(() => {
      const nextPad = getConnectedGamepadName();
      if (nextPad && nextPad !== lastPad) {
        setGamepadToast(`Controller connected: ${nextPad}`);
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => setGamepadToast(null), 3200);
      }
      lastPad = nextPad;
    });
    return () => {
      window.clearTimeout(toastTimer);
      unsubPad();
      uninstallPad();
    };
  }, []);

  useEffect(() => {
    const handleFullscreenToggle = (event: KeyboardEvent) => {
      if (appPhaseRef.current === "fighter" || appPhaseRef.current === "alleyRescue") return;
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
      if (event.repeat || event.key.toLowerCase() !== "f") {
        return;
      }

      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void document.documentElement.requestFullscreen?.();
      }
    };

    window.addEventListener("keydown", handleFullscreenToggle);

    return () => {
      window.removeEventListener("keydown", handleFullscreenToggle);
    };
  }, []);

  useBackgroundMusic({
    appPhase,
    storyChapter,
    gameSuspended,
    isGameOver: stats.isGameOver,
    isVictory: stats.isVictory,
    level: stats.level,
    activeBossId: stats.activeBossId,
    useLegacyBrawler,
    audioSettings
  });

  const handleStatsUpdate = (newStats: Partial<GameStats>) => {
    if (storyTransitionRef.current) return;
    const exitStory = LEVEL_EXIT_STORIES[stats.level];
    const finalStory = !stats.isVictory && stats.level === FINAL_LEVEL && newStats.isVictory === true;
    if (!useLegacyBrawler && appPhase === 'game' && (finalStory || exitStory && newStats.level === stats.level + 1)) {
      // Freeze the final snapshot before releasing the renderer. The next level
      // cannot mount until the player has reviewed results and finished the story.
      const chapter=finalStory?'level6':exitStory!;
      const updated=nextRewardLevel({...stats,...newStats,activeBossId:null});
      let result=levelResult(stats,updated);
      let newSweep=false;
      let allSixSwept=false;
      if (isFullItemSweep(result.metrics)) {
        const sweepRes = recordLevelSweep(result.level);
        setLevelSweeps(sweepRes.sweeps);
        newSweep = sweepRes.isNewSweep;
        allSixSwept = sweepRes.completedAllSix;
        const extraGold = allSixSwept ? GRAND_SWEEP_GOLD : 0;
        const extraGems = newSweep ? COLLECTOR_SWEEP_GEMS + (allSixSwept ? GRAND_SWEEP_GEMS : 0) : 0;
        if (extraGold > 0 || extraGems > 0) {
          result = {
            ...result,
            collectorBonusGold: (result.collectorBonusGold ?? 0) + extraGold,
            earnedGold: result.earnedGold + extraGold,
            ...(extraGems > 0 ? { collectorBonusGems: extraGems } : {}),
          };
        }
      }
      setIsNewSweepAchievement(newSweep);
      setCompletedAllSweeps(allSixSwept);
      const pending:PendingResult={result,campaign:{version:1,savedAt:Date.now(),difficulty,stats:updated,story:chapter}};
      pendingResult.current=pending;resultsContinuing.current=false;
      setResults(result);setResultError('');
      if (result.rank) {
        const rankRes = recordBestRank(result.level, result.rank);
        setBestRanks(rankRes.ranks);
        setIsNewBestRank(rankRes.isNewBest);
      } else {
        setIsNewBestRank(false);
      }
      if (finalStory) {
        setClearedHeroes(recordHeroCampaignClear(selectedCharacterId));
      }
      if(campaignActive){
        try{setWallet(bankLevelResult(readWallet(DEFAULT_STATS),pending));}
        catch{setResultError('Your reward could not be saved. Free up browser storage, then retry.');}
      }else{
        // Developer previews show the tally without modifying a real player's wallet or campaign.
        setWallet(previous=>({...previous,gold:previous.gold+result.earnedGold}));
      }
      storyTransitionRef.current = true;
      setStoryChapter(chapter);
      setIsPaused(false);
      setStats(updated);
      setAppPhase('results');
      return;
    }
    setStats((previous) => {
      const updated = { ...previous, ...newStats };
      if (updated.isVictory) {
        return { ...updated, isGameOver: false };
      }
      // Flight reports Game Over after its final ship's explosion has completed.
      const flightOwnsGameOver = !useLegacyBrawler && updated.level === FLIGHT_LEVEL && newStats.isGameOver === false;
      if (updated.lives <= 0 && !previous.isGameOver && !flightOwnsGameOver && !updated.isDying) {
        return { ...updated, isGameOver: true };
      }
      return updated;
    });
  };

  const finishIntermission=()=>{
    const pending=pendingResult.current;
    if(!pending)return false;
    if(campaignActive){
      try{
        if(pending.campaign.stats.isVictory)localStorage.removeItem(CAMPAIGN_SAVE_KEY);
        else if(!writeCampaignSave(pending.campaign))throw Error('Campaign save failed');
        setWallet(acknowledgeResults(readWallet(DEFAULT_STATS)));
        setSavedCampaign(pending.campaign.stats.isVictory?null:pending.campaign);
      }catch{
        const message='Your progress could not be saved. Free up browser storage, then retry.';
        if(appPhase==='workshop')setShopError(message);else setResultError(message);return false;
      }
    }
    resultsContinuing.current=true;setResultError('');setShopError('');setResults(null);
    setStats(pending.campaign.stats);setStoryChapter(pending.campaign.story);pendingResult.current=null;
    setAppPhase('story');
    return true;
  };

  const continueResults=()=>{
    const pending=pendingResult.current;if(!pending||resultsContinuing.current)return;
    try{
      if(campaignActive)setWallet(bankLevelResult(readWallet(DEFAULT_STATS),pending));
      if(pending.campaign.stats.isVictory){finishIntermission();return;}
      const nextPending:PendingResult={...pending,stage:'shop'};
      const next:Wallet=campaignActive?{...readWallet(DEFAULT_STATS),pending:nextPending}:{...walletRef.current,pending:nextPending};
      if(campaignActive)localStorage.setItem(WALLET_KEY,JSON.stringify(next));
      walletRef.current=next;setWallet(next);pendingResult.current=nextPending;
      resultsContinuing.current=true;workshopClosing.current=false;setResultError('');setResults(null);setWorkshopReturn('story');setShopError('');setShopMessage('');setAppPhase('workshop');
    }catch{setResultError('Your reward could not be saved. Free up browser storage, then retry.');}
  };

  const shopAction=(action:(current:Wallet)=>Wallet,message:string)=>{
    if(shopBusy.current)return false;shopBusy.current=true;
    try{
      const persist=campaignActive||!pendingResult.current;
      const current=persist?readWallet(DEFAULT_STATS):walletRef.current;
      const next=action(current);
      if(persist)try{localStorage.setItem(WALLET_KEY,JSON.stringify(next));}
      catch{throw Error('That change could not be saved. Please try again.');}
      walletRef.current=next;setWallet(next);if(next.pending){pendingResult.current=next.pending;setStats(next.pending.campaign.stats);}
      setShopError('');setShopMessage(message);return true;
    }catch(e){setShopError(e instanceof Error?e.message:'That change could not be saved. Please try again.');return false;}
    finally{queueMicrotask(()=>{shopBusy.current=false;});}
  };

  const leaveWorkshop=()=>{
    if(workshopClosing.current)return;workshopClosing.current=true;
    if(pendingResult.current){if(!finishIntermission())workshopClosing.current=false;return;}
    setShopError('');setAppPhase(workshopReturn==='start'?'start':'story');
  };

  const persistCampaign = React.useCallback(() => {
    if (!campaignActive || useLegacyBrawler || playerSprite || stats.isDying || stats.health <= 0 || stats.lives <= 0 || stats.isGameOver || stats.isVictory) return false;
    const save: CampaignSave = {version:1,savedAt:Date.now(),difficulty,stats:{...stats,activeBossId:null},story:appPhase === 'story' ? storyChapter : null,...(appPhase === 'alleyRescue' && alleyCampaign ? {interlude:alleyCompleted ? 'alley-rescue-complete' as const : 'alley-rescue' as const} : {})};
    if (!writeCampaignSave(save)) {setSaveError('Saving is unavailable in this browser. Keep playing, or enable browser storage and try again.');return false;}
    setSavedCampaign(save); setSaveError(''); return true;
  }, [campaignActive,useLegacyBrawler,playerSprite,stats,difficulty,appPhase,storyChapter,alleyCampaign,alleyCompleted]);

  useEffect(() => {
    if (!campaignActive || !['game','intro','story'].includes(appPhase) && !(appPhase === 'alleyRescue' && alleyCampaign)) return;
    if (stats.isVictory) {
      try {localStorage.removeItem(CAMPAIGN_SAVE_KEY);setSavedCampaign(null);} catch {setSaveError('Could not clear the completed campaign save.');}
      return;
    }
    persistCampaign();
  }, [persistCampaign]);

  const continueCampaign = () => {
    const save = readCampaignSave(DEFAULT_STATS);
    if (!save) {setSavedCampaign(null);setSaveError('That save could not be loaded. You can start a new game.');return;}
    rememberPlay();
    // A title opened with preview parameters must restore the real campaign unchanged.
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    setRequestedLegacyBrawler(false);
    setSelectedCharacterId(save.stats.selectedCharacterId);setDifficulty(save.difficulty);
    setStats(save.stats);setRestoreCheckpoint(save.stats.campaignCheckpoint);setRunId(n=>n+1);
    setPlayerSprite(null);setIsPaused(false);setTitlePanel(null);setConfirmNewRun(false);
    setCampaignActive(true);setSaveError('');
    setAlleyCampaign(Boolean(save.interlude));setAlleyCompleted(save.interlude === 'alley-rescue-complete');
    storyTransitionRef.current=!!save.story;setStoryChapter(save.story);setAppPhase(save.story?'story':save.interlude?'alleyRescue':'game');
  };

  const saveAndQuit = () => {
    if (!persistCampaign()) {if (stats.isDying || stats.health <= 0) setSaveError('Wait for your hero to respawn before saving and quitting.');return;}
    setCampaignActive(false);setIsPaused(false);setAppPhase('start');
  };

  const restartCurrentLevel = () => {
    setRestoreCheckpoint(undefined);
    setRunId((n) => n + 1);
    setStats((prev) => ({
      ...prev,
      health: prev.maxHealth,
      lives: Math.max(prev.lives, prev.maxLives),
      isGameOver: false,
      isDying: false,
      activeBossId: null,
      campaignCheckpoint: undefined,
      flightSave: undefined,
      completedEncounters: [],
    }));
    setIsPaused(false);
  };

  const togglePause = () => {
    if (appPhase !== "game") {
      return;
    }

    if (stats.isGameOver || stats.isVictory) {
      return;
    }

    setIsPaused((previous) => !previous);
  };
  togglePauseRef.current = togglePause;

  const jumpToLevelForTesting = (level: number) => {
    setCampaignActive(false);
    storyTransitionRef.current = false;
    setStoryChapter(null);
    const targetLevel = clamp(level, 1, useLegacyBrawler ? 4 : FINAL_LEVEL);
    const hasSword = targetLevel >= 2;
    const hasShield = targetLevel >= 3;
    const hasDinio = targetLevel >= 2;
    const hasDoghost = targetLevel >= 3;
    const hasTeleportationC = targetLevel >= 4;

    setIsPaused(false);
    setTitlePanel(null);
    setIsIntroExiting(false);
    setAppPhase("game");
    setStats({
      ...DEFAULT_STATS,
      level: targetLevel,
      seasonalTheme: newRunTheme(selectedCharacterId),
      equipment:createLoadout(hasSword?'sword':selectedCharacterId==='xgod'||selectedCharacterId==='killer_kai'?'blaster':'hands'),
      score: 0,
      souls: targetLevel >= 2 ? 3 : 0,
      health: DEFAULT_STATS.maxHealth,
      lives: DEFAULT_STATS.maxLives,
      swordUnlocked: hasSword,
      hasFlameSword: hasSword,
      swordDurability: hasSword ? DEFAULT_STATS.maxSwordDurability : 0,
      shieldUnlocked: hasShield,
      inkShieldReady: hasShield,
      dinioUnlocked: hasDinio,
      hasDinio,
      doghostUnlocked: hasDoghost,
      hasDoghost,
      teleportationCUnlocked: hasTeleportationC,
      hasTeleportationC,
      gravityCoreUnlocked: false,
      gravityCoreCharges: 0,
      selectedCharacterId,
      characterPowerUnlocked: targetLevel >= 2
    });
  };

  const testCharacterMode = (characterId: CharacterId, powered: boolean) => {
    if(characterId==='killer_klause'&&!isChristmasAvailable())return;
    setCampaignActive(false);
    storyTransitionRef.current = false;
    setStoryChapter(null);
    const currentLevel = clamp(stats.level, 1, useLegacyBrawler ? 4 : FINAL_LEVEL);
    const hasShield = currentLevel >= 3;
    const hasDinio = currentLevel >= 2;
    const hasDoghost = currentLevel >= 3;
    const hasTeleportationC = currentLevel >= 4;
    const xGodPowered = characterId === "xgod" && powered;

    setIsPaused(false);
    setTitlePanel(null);
    setIsIntroExiting(false);
    setIsRosterUnlocked(true);
    setSelectedCharacterId(characterId);
    setAppPhase("game");
    setStats({
      ...DEFAULT_STATS,
      level: currentLevel,
      seasonalTheme: newRunTheme(characterId),
      equipment:createLoadout(xGodPowered?'sword':characterId==='xgod'||characterId==='killer_kai'?'blaster':'hands'),
      health: DEFAULT_STATS.maxHealth,
      lives: DEFAULT_STATS.maxLives,
      souls: currentLevel >= 2 ? 3 : 0,
      selectedCharacterId: characterId,
      swordUnlocked: xGodPowered,
      hasFlameSword: xGodPowered,
      swordDurability: xGodPowered ? DEFAULT_STATS.maxSwordDurability : 0,
      shieldUnlocked: hasShield,
      inkShieldReady: hasShield,
      dinioUnlocked: hasDinio,
      hasDinio,
      doghostUnlocked: hasDoghost,
      hasDoghost,
      teleportationCUnlocked: hasTeleportationC,
      hasTeleportationC: characterId === "teleportation_c" ? false : hasTeleportationC,
      gravityCoreUnlocked: currentLevel >= (useLegacyBrawler ? 4 : FINAL_LEVEL) && powered,
      gravityCoreCharges: currentLevel >= (useLegacyBrawler ? 4 : FINAL_LEVEL) && powered ? 3 : 0,
      characterPowerUnlocked: characterId === 'zgod' || powered
    });
  };

  const restartGame = () => {
    setCampaignActive(false);setRestoreCheckpoint(undefined);setRunId(n=>n+1);
    storyTransitionRef.current = false;
    setStoryChapter(null);
    setStats({ ...DEFAULT_STATS, selectedCharacterId, seasonalTheme:newRunTheme(), klauseInvincible:selectedCharacterId==='killer_klause'&&spiritOfChristmasUnlocked, characterPowerUnlocked:selectedCharacterId==='zgod', equipment:createLoadout(selectedCharacterId==='xgod'||selectedCharacterId==='killer_kai'?'blaster':'hands') });
    setIsPaused(false);
    setTitlePanel(null);
    setIsIntroExiting(false);
    setAppPhase(shouldBypassStartFlow() ? "game" : "start");
  };

  const startGameFromTitle = () => {
    if (savedCampaign && !confirmNewRun) {setConfirmNewRun(true);return;}
    setConfirmNewRun(false);
    setStartingChapter(1);
    setIsPaused(false);
    setTitlePanel(null);
    setAppPhase("characterSelect");
  };

  const beginRunWithCharacter = (characterId: CharacterId) => {
    const canSelect = characterId==='killer_klause'?isChristmasAvailable():characterId==='turkey_king'?turkeyKingUnlocked:characterId === "xgod" || characterId === "zgod" || characterId === "killer_kai" && kaiRescued || isRosterUnlocked;
    if (!canSelect) {
      return;
    }

    rememberPlay();
    setRestoreCheckpoint(undefined);setRunId(n=>n+1);
    const maxChapter = highestUnlockedChapter(bestRanks, isRosterUnlocked);
    const targetLevel = requestedLegacyBrawler ? 1 : clamp(startingChapter, 1, maxChapter);
    const isChapterReplay = targetLevel > 1;
    setCampaignActive(!requestedLegacyBrawler && !window.location.search && !playerSprite);
    setSelectedCharacterId(characterId);
    selectTurkeyKing(characterId==='turkey_king');
    const hasSword = targetLevel >= 2;
    const hasShield = targetLevel >= 3;
    const hasDinio = targetLevel >= 2;
    const hasDoghost = targetLevel >= 3;
    const hasTeleportationC = targetLevel >= 4;
    setStats({
      ...DEFAULT_STATS,
      level: targetLevel,
      selectedCharacterId: characterId,
      klauseInvincible:characterId==='killer_klause'&&spiritOfChristmasUnlocked,
      seasonalTheme: newRunTheme(characterId),
      characterPowerUnlocked: characterId === 'zgod' || targetLevel >= 2,
      swordUnlocked: hasSword,
      hasFlameSword: hasSword,
      swordDurability: hasSword ? DEFAULT_STATS.maxSwordDurability : 0,
      shieldUnlocked: hasShield,
      inkShieldReady: hasShield,
      dinioUnlocked: hasDinio,
      hasDinio,
      doghostUnlocked: hasDoghost,
      hasDoghost,
      teleportationCUnlocked: hasTeleportationC,
      hasTeleportationC: characterId === 'teleportation_c' ? false : hasTeleportationC,
      equipment:createLoadout(hasSword?'sword':characterId==='xgod'||characterId==='killer_kai'?'blaster':'hands')
    });
    setIsPaused(false);
    setTitlePanel(null);
    const legacyRun = requestedLegacyBrawler && supportsLegacyBrawler(characterId);
    const skipStory = legacyRun || isChapterReplay;
    storyTransitionRef.current = !skipStory;
    setStoryChapter(skipStory ? null : characterId==='killer_klause'?'christmas':'prologue');
    setAppPhase(isChapterReplay ? 'game' : legacyRun ? 'intro' : 'story');
  };

  const completeStory = () => {
    storyTransitionRef.current = false;
    setIsPaused(false);
    if (storyChapter === 'level1') { setAlleyCampaign(true); setAlleyCompleted(false); setAppPhase('alleyRescue'); }
    else setAppPhase(storyChapter === 'prologue'||storyChapter === 'christmas' ? 'intro' : 'game');
    setStoryChapter(null);
  };

  const handleSpriteUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      setPlayerSprite(loadEvent.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div data-mobile={mobileGraphics ? 'true' : 'false'} data-phase={appPhase} className="game-app-shell mobile-safe-area flex h-[100dvh] w-screen overflow-hidden bg-slate-900">
      <div className="relative flex-grow overflow-hidden transition-all duration-500">
        {graphicsLost && (
          <div role="alert" className="absolute inset-0 z-[80] flex items-center justify-center bg-slate-950 p-6 text-center text-white">
            <div className="max-w-sm">
              <h2 className="text-2xl font-bold">Graphics interrupted</h2>
              <p className="my-4">Reload to start the game again.</p>
              <button type="button" className="rounded-xl bg-violet-700 px-6 py-3" onClick={() => window.location.reload()}>Reload game</button>
            </div>
          </div>
        )}
        {(appPhase === 'intro' || appPhase === 'game') && !stats.isVictory && (
          <Suspense fallback={null}>
          {useLegacyBrawler ? (
            <GameEngine
              key={`brawler-${playerSprite ? "custom-sprite" : "default"}-${selectedCharacterId}-${stats.level}-${difficulty}-${stats.characterPowerUnlocked ? "powered" : "base"}-${stats.hasFlameSword ? "sword" : "nosword"}`}
              isPaused={appPhase !== "game" || gameSuspended || stats.isGameOver || stats.isVictory}
              currentLevel={stats.level}
              difficulty={difficulty}
              selectedCharacterId={selectedCharacterId}
              initialScore={stats.score}
              playerSprite={playerSprite}
              initialSwordUnlocked={stats.swordUnlocked}
              initialHasFlameSword={stats.hasFlameSword}
              initialSwordDurability={stats.swordDurability}
              maxSwordDurability={stats.maxSwordDurability}
              initialShieldUnlocked={stats.shieldUnlocked}
              initialInkShieldReady={stats.inkShieldReady}
              initialDinioUnlocked={stats.dinioUnlocked}
              initialHasDinio={stats.hasDinio}
              initialDoghostUnlocked={stats.doghostUnlocked}
              initialHasDoghost={stats.hasDoghost}
              initialTeleportationCUnlocked={stats.teleportationCUnlocked}
              initialHasTeleportationC={stats.hasTeleportationC}
              initialGravityCoreUnlocked={stats.gravityCoreUnlocked}
              initialGravityCoreCharges={stats.gravityCoreCharges}
              initialCharacterPowerUnlocked={stats.characterPowerUnlocked}
              onStatsUpdate={handleStatsUpdate}
              onTogglePause={togglePause}
            />
          ) : stats.level === FLIGHT_LEVEL ? (
            <FlightGameEngine
              buddy={wallet.equipped.buddy}
              key={`flight-${selectedCharacterId}-${difficulty}-${runId}`}
              isPaused={appPhase !== "game" || gameSuspended || stats.isGameOver || stats.isVictory}
              selectedCharacterId={selectedCharacterId}
              difficulty={difficulty}
              initialStats={stats}
              onStatsUpdate={handleStatsUpdate}
              onTogglePause={togglePause}
            />
          ) : (
            <PlatformerGameEngine
            cameraMotion={cameraMotion}
            cosmetics={wallet.equipped}
              key={`platformer-${runId}-${playerSprite ? "custom-sprite" : "default"}-${selectedCharacterId}-${stats.level}-${difficulty}`}
            isPaused={appPhase !== "game" || gameSuspended || stats.isGameOver || stats.isVictory}
            currentLevel={stats.level}
            seasonalTheme={stats.seasonalTheme}
            initialLives={stats.lives}
            initialHealth={stats.health}
            initialCheckpoint={restoreCheckpoint}
            initialCompletedEncounters={stats.completedEncounters}
            initialSupplyCrates={stats.supplyCrates}
            initialChestStyles={Object.keys(wallet.enabledChestStyles??{}).filter(id=>wallet.enabledChestStyles?.[id as import('./gameplay/chestDiscoveries').GroundChestStyle]&&wallet.chestStyles?.[id as import('./gameplay/chestDiscoveries').GroundChestStyle]) as import('./gameplay/chestDiscoveries').GroundChestStyle[]}
            initialChestBoosts={stats.chestBoosts}
            initialEquipment={stats.equipment}
            difficulty={difficulty}
            selectedCharacterId={selectedCharacterId}
            initialScore={stats.score}
            initialSouls={stats.souls}
            initialCollectedGems={stats.collectedGems}
            initialMonstersDefeated={stats.monstersDefeated}
            playerSprite={playerSprite}
            initialSwordUnlocked={stats.swordUnlocked}
            initialHasFlameSword={stats.hasFlameSword}
            initialSwordDurability={stats.swordDurability}
            maxSwordDurability={stats.maxSwordDurability}
            initialShieldUnlocked={stats.shieldUnlocked}
            initialInkShieldReady={stats.inkShieldReady}
            initialDinioUnlocked={stats.dinioUnlocked}
            initialHasDinio={stats.hasDinio}
            initialDoghostUnlocked={stats.doghostUnlocked}
            initialHasDoghost={stats.hasDoghost}
            initialTeleportationCUnlocked={stats.teleportationCUnlocked}
            initialHasTeleportationC={stats.hasTeleportationC}
            initialGravityCoreUnlocked={stats.gravityCoreUnlocked}
            initialGravityCoreCharges={stats.gravityCoreCharges}
            initialCharacterPowerUnlocked={stats.characterPowerUnlocked}
            initialKlauseInvincible={stats.klauseInvincible}
            onStatsUpdate={handleStatsUpdate}
            onTogglePause={togglePause}
          />
          )
          }
          </Suspense>
        )}
        {appPhase === 'game' && !useLegacyBrawler && loadingProgress < 1 && (
          <div role="status" aria-label="Loading game" className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center font-['Gochi_Hand'] text-white">
            <p className="text-3xl">Entering the Unknown Universe…</p>
            <progress className="h-4 w-64 max-w-full accent-violet-500" max={100} value={Math.round(loadingProgress * 100)} />
            <p className="text-xl">{Math.round(loadingProgress * 100)}%</p>
          </div>
        )}
        {appPhase === "game" && (
          <UIOverlay
            stats={stats}
            difficulty={difficulty}
            selectedCharacterId={selectedCharacterId}
            isPaused={isPaused}
            useLegacyDesktopControls={useLegacyDesktopControls}
            legacyCampaign={useLegacyBrawler}
            equippedBuddyName={wallet.equipped.buddy !== 'none' ? SHOP_ITEMS.find((item) => item.id === wallet.equipped.buddy)?.name ?? null : null}
            onTogglePause={togglePause}
            onJumpToLevel={jumpToLevelForTesting}
            onTestCharacterMode={testCharacterMode}
          />
        )}
        {appPhase === "game" && !stats.isGameOver && !stats.isVictory && !useLegacyDesktopControls && (
          <TouchControls turkeyControls={selectedCharacterId==='turkey_king'} isPaused={gameSuspended} slamName={HERO_MOBILITY[selectedCharacterId].name} specialName={!useLegacyBrawler && stats.level!==FLIGHT_LEVEL ? specialLabel : undefined} flightMode={!useLegacyBrawler && stats.level === FLIGHT_LEVEL} isPlatformer={!useLegacyBrawler && stats.level !== FLIGHT_LEVEL} autoRun={!useLegacyBrawler && useAutoRun} starControls={selectedCharacterId === "zgod"} canCrouch={selectedCharacterId !== "xgod" || new URLSearchParams(window.location.search).get("xgodRun") !== "legacy" && new URLSearchParams(window.location.search).get("xgodArt") !== "model" && !playerSprite} canShoot={!useLegacyBrawler && (selectedCharacterId==='killer_klause'||stats.equipment?.active==='blaster'||stats.equipment?.active==='frost'||selectedCharacterId==='killer_kai'&&stats.equipment?.active==='hands')} blasterEquipped={!useLegacyBrawler && (stats.equipment?.active==='blaster'||stats.equipment?.active==='frost'||selectedCharacterId==='killer_kai'&&stats.equipment?.active==='hands')} teleportControls={!useLegacyBrawler&&stats.level!==FLIGHT_LEVEL&&selectedCharacterId==='teleportation_c'} />
        )}
        {appPhase === "game" && !stats.isGameOver && !stats.isVictory && (
          <div className="phone-portrait-rotate pointer-events-auto absolute inset-0 z-[60] items-center justify-center bg-slate-950/86 p-6 text-center font-['Gochi_Hand'] text-white backdrop-blur-md">
            <div className="max-w-sm rounded-3xl border-4 border-white/70 bg-slate-900/92 p-6 shadow-2xl">
              <p className="text-4xl font-bold">Turn Sideways</p>
              <p className="mt-3 text-2xl text-violet-100">The Unknown Universe plays best in landscape on phones.</p>
            </div>
          </div>
        )}

        {appPhase === "fighter" && (
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-slate-950 font-['Gochi_Hand'] text-3xl text-amber-300">
                Loading Universe Fighter VS…
              </div>
            }
          >
            <StreetFighterMiniGame
              autoStart={isFighterAutoStartRequested()}
              onExit={() => {
                if (window.location.search.includes("mode=fighter")) {
                  window.history.replaceState(null, "", window.location.pathname + window.location.hash);
                }
                setWallet(readWallet(DEFAULT_STATS));
                setFighterRecords(readFighterRecords());
                setAppPhase("start");
              }}
            />
          </Suspense>
        )}

        {appPhase === "alleyRescue" && <AlleyRescue buddy={wallet.equipped.buddy} onRescue={completeAlleyRescue} alreadyRescued={kaiRescued} armUnlocked={alleyCompleted}
          campaign={alleyCampaign} completed={alleyCompleted} saveError={saveError}
          onContinue={() => {setAlleyCampaign(false);setAlleyCompleted(false);setAppPhase('game');}}
          onExit={() => {if(alleyCampaign && campaignActive) saveAndQuit(); else {setAlleyCampaign(false);setAppPhase('start');}}} />}

        {appPhase === "start" && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#312e81_0%,#0f172a_55%,#020617_100%)]" />
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-2 overflow-y-auto p-3 sm:p-5 md:p-8">
              <div className="title-tools flex w-full max-w-5xl shrink-0 flex-wrap items-center justify-end gap-2"><button id="open-fighter-minigame-button" type="button" onClick={() => setAppPhase("fighter")} className="rounded-full border-2 border-orange-300 bg-gradient-to-r from-orange-600 via-red-600 to-amber-500 px-3 py-1 font-bold text-white shadow-lg transition hover:brightness-110 sm:px-5 sm:py-2">VS Fighter{fighterRecords.arcadeClears.length > 0 ? ` · 👑${fighterRecords.arcadeClears.length}/12` : ''}</button><button ref={workshopTriggerRef} type="button" onClick={()=>setWorkshopOpen(true)} className="rounded-full border-2 border-violet-200 bg-slate-950/90 px-3 py-1 font-bold text-violet-100 shadow-lg sm:px-5 sm:py-2">Art Gallery · {wallet.cards.length}/{COLLECTIBLE_CARDS.length}</button><button type="button" onClick={() => {setAlleyCampaign(false);setAlleyCompleted(false);setAppPhase("alleyRescue");}} className="rounded-full border-2 border-amber-200 bg-slate-950/90 px-3 py-1 font-bold text-amber-100 shadow-lg sm:px-5 sm:py-2">Alley Rescue{kaiRescued ? ' ✓' : ''}</button><button type="button" className={`min-h-11 rounded-xl border-2 bg-slate-950/95 px-3 py-1 text-sm font-['Gochi_Hand'] text-amber-200 sm:text-base md:text-lg ${wallet.gold >= CRATES.normal.price ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.4)]' : 'border-amber-200/70'}`} aria-label="Shop wallet" title="Open Kai’s Workshop" onClick={()=>{const saved=readWallet(DEFAULT_STATS);walletRef.current=saved;setWallet(saved);workshopClosing.current=false;setWorkshopReturn('start');setShopError('');setShopMessage('');setAppPhase('workshop');}}>
                  Wallet: {wallet.gold.toLocaleString()} Gold{' '}
                  {wallet.gold >= CRATES.normal.price && <span className="ml-1 rounded-full bg-amber-300 px-1.5 py-0.5 text-[10px] font-black text-slate-950">CRATE READY!</span>}
                  <span className="block text-xs text-white">Kai’s Workshop →</span>
                </button></div>
              <div
                data-testid="universe-progress-bar"
                className="flex w-full max-w-5xl shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-full border border-white/15 bg-slate-950/75 px-4 py-1 text-xs font-['Gochi_Hand'] text-slate-200 backdrop-blur sm:text-sm"
              >
                <span className="font-bold text-violet-200">
                  Chapters: <strong className="text-white">{Object.keys(bestRanks).length}/6</strong>
                  {Object.values(bestRanks).filter((r) => r === 'S').length > 0 && (
                    <span className="ml-1 text-amber-300">
                      ({Object.values(bestRanks).filter((r) => r === 'S').length} S-Rank)
                    </span>
                  )}
                </span>
                <span className="text-white/30">·</span>
                <span className="font-bold text-amber-200">
                  100% Sweeps: <strong className="text-white">{levelSweeps.length}/6 ★</strong>
                </span>
                <span className="text-white/30">·</span>
                <span className="font-bold text-emerald-200">
                  Heroes: <strong className="text-white">{CHARACTER_IDS.filter((id) => id === 'xgod' || id === 'zgod' || (id === 'killer_kai' && kaiRescued) || (id === 'turkey_king' ? turkeyKingUnlocked : id === 'killer_klause' ? christmasAvailable : isRosterUnlocked)).length}/{CHARACTER_IDS.length}</strong>
                </span>
                <span className="text-white/30">·</span>
                <span className="font-bold text-orange-200">
                  VS Fighter: <strong className="text-white">{fighterRecords.wins}W–{fighterRecords.losses}L</strong>
                  {fighterRecords.arcadeClears.length > 0 && <span className="ml-1 text-amber-300">👑 {fighterRecords.arcadeClears.length}/12</span>}
                </span>
                <span className="text-white/30">·</span>
                <span className="font-bold text-sky-200">
                  Cards: <strong className="text-white">{wallet.cards.length}/{COLLECTIBLE_CARDS.length}</strong>
                </span>
              </div>
              <div
                className="relative max-w-[1700px] shrink-0"
                style={{
                  aspectRatio: "3172 / 1344",
                  width: "min(100%, calc(60dvh * 2.3601))"
                }}
              >
                <img
                  src={mobileImagePath(START_SCREEN_IMAGE)}
                  alt="Unknown Universe game start screen"
                  className="absolute inset-0 block h-full w-full object-contain drop-shadow-[0_22px_65px_rgba(0,0,0,0.55)]"
                />

                <div className="pointer-events-none absolute left-[5.5%] top-[5.2%] rounded-full border-2 border-slate-900/70 bg-black/30 px-3 py-1 text-sm font-['Gochi_Hand'] text-white sm:text-base md:text-lg">
                  Mode: {difficulty}
                </div>


                {(savedCampaign || saveError) && <div className="absolute left-[12%] right-[12%] top-[42%] mx-auto max-w-md flex flex-col items-center gap-1 rounded-2xl border-2 border-slate-800 bg-slate-950/95 p-2 text-center font-['Gochi_Hand'] text-white sm:p-3">
                  {savedCampaign && <><button id="continue-game-button" onClick={continueCampaign} className="rounded-full border-2 border-slate-900 bg-emerald-400 px-6 py-1 text-xl font-bold text-slate-950 sm:text-2xl">Continue Game</button>
                  <p className="text-xs sm:text-base">{CHARACTER_CONFIGS[savedCampaign.stats.selectedCharacterId].name} · {savedCampaign.interlude ? 'Alley Rescue' : `Level ${savedCampaign.stats.level}`} · {savedCampaign.difficulty} · {savedCampaign.stats.campaignCheckpoint?.level === savedCampaign.stats.level && savedCampaign.stats.campaignCheckpoint.index >= 0 ? `Checkpoint ${savedCampaign.stats.campaignCheckpoint.index+1}` : savedCampaign.stats.flightSave?.checkpoint ? 'Flight checkpoint' : 'Chapter start'}</p></>}
                  {saveError && <p role="alert">{saveError}</p>}
                </div>}
                <div className="absolute left-[12.2%] right-[12.2%] top-[74.5%] grid h-[19%] grid-cols-3 gap-[2.4%]">
                  <button
                    type="button"
                    aria-label="Open options"
                    onClick={() => setTitlePanel("options")}
                    className="h-full w-full cursor-pointer rounded-[1.6rem] border-4 border-transparent bg-white/0 text-transparent outline-none transition duration-200 hover:border-violet-300/70 hover:bg-white/10 focus-visible:border-violet-300/80"
                  >
                    <span className="sr-only">OPTIONS</span>
                  </button>
                  <button
                    id="start-game-button"
                    type="button"
                    aria-label="Start game"
                    onClick={startGameFromTitle}
                    className="h-full w-full cursor-pointer rounded-[1.8rem] border-4 border-transparent bg-white/0 text-transparent outline-none transition duration-200 hover:border-amber-300/80 hover:bg-white/10 focus-visible:border-amber-300/90"
                  >
                    <span className="sr-only">START GAME</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Open credits"
                    onClick={() => setTitlePanel("credits")}
                    className="h-full w-full cursor-pointer rounded-[1.6rem] border-4 border-transparent bg-white/0 text-transparent outline-none transition duration-200 hover:border-sky-300/70 hover:bg-white/10 focus-visible:border-sky-300/80"
                  >
                    <span className="sr-only">CREDITS</span>
                  </button>
                </div>
              </div>
              <div className="title-secret-codes w-full max-w-5xl shrink-0 font-['Gochi_Hand']"><SecretCodeEntry {...secretCodeProps} /></div>
            </div>

            {confirmNewRun && <div role="dialog" aria-modal="true" aria-label="Start a new campaign" className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
              <div className="max-w-sm rounded-2xl bg-white p-5 text-center text-slate-900">
                <h2 className="text-2xl font-bold">Start a new campaign?</h2><p className="my-3">Your current save will be replaced when you choose a hero.</p>
                <button onClick={startGameFromTitle} className="m-2 rounded-xl bg-violet-700 px-4 py-2 text-white">Choose a hero</button>
                <button onClick={()=>setConfirmNewRun(false)} className="m-2 rounded-xl border px-4 py-2">Keep my save</button>
              </div>
            </div>}
            {returningPlayer && (
              <button
                type="button"
                onClick={() => { setUpdatesAfter(null); setTitlePanel("updates"); }}
                className="absolute bottom-3 right-3 z-10 min-h-11 rounded-full border-2 border-violet-300 bg-slate-950 px-4 py-2 font-['Gochi_Hand'] text-lg font-bold text-white hover:bg-violet-900 sm:bottom-5 sm:right-5"
              >
                What’s New
              </button>
            )}
            {titlePanel === "updates" && <GameUpdates after={updatesAfter} onClose={closeUpdates} />}
            {(titlePanel === "options" || titlePanel === "credits") && (
              <TitleOptionsModal
                panel={titlePanel}
                difficulty={difficulty}
                worldTheme={worldTheme}
                audioSettings={audioSettings}
                cameraMotionOption={cameraMotionOption}
                useLegacyBrawler={useLegacyBrawler}
                onSelectDifficulty={setDifficulty}
                onSelectWorldTheme={changeWorldTheme}
                onClose={() => setTitlePanel(null)}
              />
            )}
          </div>
        )}

        {appPhase === "characterSelect" && (
          <div className="character-select absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950 p-3 font-['Gochi_Hand'] sm:p-4" role="dialog" aria-labelledby="character-select-title">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_12%,rgba(124,58,237,0.36)_0%,rgba(15,23,42,0.92)_42%,#020617_100%)]" />
            <div className="character-select-content relative z-10 flex min-h-full w-full max-w-7xl shrink-0 flex-col justify-start py-3 md:justify-center">
              <div className="character-select-header mb-3 flex flex-wrap items-end justify-between gap-3 md:mb-5 md:gap-4">
                <div className="character-select-copy">
                  <h1 id="character-select-title" className="text-4xl font-bold text-white sm:text-5xl md:text-7xl">Pick Your Player</h1>
                  <p className="character-select-description mt-1 max-w-3xl text-base text-violet-100 sm:text-xl md:text-2xl">
                    {isRosterUnlocked
                      ? "The roster is unlocked. Choose who enters the Unknown Universe."
                      : "X God and Z-God are ready. Rescue Killer Kai in the alley, or beat the game with X God to unlock the other heroes."}
                  </p>
                </div>
                <RosterUnlockPad unlocked={isRosterUnlocked} onUnlock={unlockRoster} />
                <button
                  type="button"
                  onClick={() => setAppPhase("start")}
                  className="rounded-full border-4 border-white/70 bg-slate-900/80 px-5 py-2 text-xl text-white transition hover:bg-slate-800 md:text-2xl"
                >
                  Back
                </button>
              </div>

              <SecretCodeEntry {...secretCodeProps} />
              <BuddyPicker wallet={wallet} christmasAvailable={christmasAvailable} error={shopError} onChoose={id=>shopAction(w=>equipCosmetic(w,'buddy',id),'Buddy selected.')} />
              {!requestedLegacyBrawler && (
                <div data-testid="chapter-select-strip" className="mb-3 rounded-2xl border-2 border-violet-300/40 bg-slate-900/80 px-3 py-2">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-bold text-violet-200">STARTING CHAPTER · REPLAY MAP</span>
                    <span className="text-slate-300">
                      {startingChapter === 1 ? 'Full Campaign (starts at Prologue)' : `Chapter ${startingChapter} Replay (starts equipped for L${startingChapter})`}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {CAMPAIGN_CHAPTERS.map((ch) => {
                      const unlocked = ch.level <= highestUnlockedChapter(bestRanks, isRosterUnlocked);
                      const rank = bestRanks[ch.level];
                      const swept = levelSweeps.includes(ch.level);
                      const active = startingChapter === ch.level;
                      return (
                        <button
                          key={ch.level}
                          type="button"
                          disabled={!unlocked}
                          aria-pressed={active}
                          data-testid={`chapter-select-${ch.level}`}
                          onClick={() => setStartingChapter(ch.level)}
                          className={`rounded-xl border-2 px-2 py-1.5 text-left transition ${
                            active
                              ? 'border-amber-300 bg-amber-400/20 text-white shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                              : unlocked
                                ? 'border-white/20 bg-slate-950/75 text-slate-200 hover:border-violet-300'
                                : 'cursor-not-allowed border-slate-800 bg-slate-950/40 text-slate-500 opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-xs font-black">
                            <span>L{ch.level}{swept ? ' ★' : ''}</span>
                            {rank ? (
                              <span className={`rounded px-1 text-[10px] ${rank === 'S' ? 'bg-amber-400 text-slate-950' : rank === 'A' ? 'bg-emerald-400 text-slate-950' : 'bg-sky-400 text-slate-950'}`}>
                                {rank}
                              </span>
                            ) : !unlocked ? (
                              <span aria-hidden="true">🔒</span>
                            ) : null}
                          </div>
                          <p className="truncate text-xs font-bold leading-tight">{ch.name}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="character-roster grid min-h-0 grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 md:gap-4" role="group" aria-label="Choose a character" tabIndex={0}>
                {CHARACTER_IDS.filter(id=>id!=='killer_klause'||christmasAvailable).map((characterId, idx) => {
                  const character = CHARACTER_CONFIGS[characterId];
                  const locked = characterId==='killer_klause'?!christmasAvailable:characterId==='turkey_king'?!turkeyKingUnlocked:characterId !== "xgod" && characterId !== "zgod" && !(characterId === "killer_kai" && kaiRescued) && !isRosterUnlocked;
                  const heroCleared = clearedHeroes.includes(character.id);
                  const isPadFocused = idx === selectFocusIdx;
                  return (
                    <button
                      key={character.id}
                      type="button"
                      disabled={locked}
                      data-character-id={character.id}
                      autoFocus={character.id === selectedCharacterId}
                      aria-label={`${character.name}: ${locked ? characterId==='turkey_king'?'Locked. Enter his secret code to unlock.':characterId==='killer_kai'?'Locked. Find him in the Alley Rescue level.':'Locked. Beat the game with X God to unlock.' : 'Select character'}`}
                      onMouseEnter={() => setSelectFocusIdx(idx)}
                      onClick={() => beginRunWithCharacter(character.id)}
                      className={`character-card group relative flex min-h-0 flex-col overflow-hidden rounded-2xl border-4 bg-white text-left shadow-[8px_8px_0_rgba(0,0,0,0.45)] transition ${
                        locked
                          ? "border-slate-700 opacity-55 grayscale"
                          : isPadFocused
                            ? "border-amber-300 ring-2 ring-amber-300/80 hover:-translate-y-1 hover:border-white hover:shadow-[10px_12px_0_rgba(0,0,0,0.5)]"
                            : "border-amber-200 hover:-translate-y-1 hover:border-white hover:shadow-[10px_12px_0_rgba(0,0,0,0.5)]"
                      }`}
                    >
                      <div className="character-card-art relative aspect-[2/3] w-full overflow-hidden bg-slate-200">
                        <img
                          loading="lazy" decoding="async"
                          src={mobileImagePath(character.cardImage)}
                          alt={`${character.name} character card`}
                          className="h-full w-full object-contain"
                        />
                        {heroCleared && !locked && (
                          <span className="absolute right-1.5 top-1.5 rounded-full border border-amber-200 bg-slate-950/90 px-2 py-0.5 text-[11px] font-black text-amber-300 shadow">
                            👑 CLEARED
                          </span>
                        )}
                        {locked && (
                          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/64 px-3 text-center">
                            <p className="rounded-xl border-2 border-white/60 bg-black/70 px-2 py-2 text-base leading-tight text-white sm:px-3 sm:text-xl">
                              LOCKED
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="character-card-details border-t-4 border-slate-900 bg-white p-2 sm:p-3">
                        <p className="text-xl font-bold text-slate-900 sm:text-2xl">{character.name}</p>
                        <p className="text-base text-slate-600 sm:text-lg">{character.subtitle}</p>
                        <p className="mt-1 text-sm font-bold text-amber-700">{SIGNATURE_SPECIALS[character.id].name}</p>
                        <p className="mt-1 text-base font-bold text-violet-700">{locked ? "LOCKED" : "SELECT"}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="character-scroll-hint" aria-hidden="true">Swipe to browse heroes → · Tap SELECT to play</p>
            </div>
          </div>
        )}

        {appPhase === 'story' && storyChapter && (
          <CutscenePlayer key={storyChapter} chapter={STORY_CHAPTERS[storyChapter]} resumeStats={stats} onComplete={completeStory} />
        )}
        {appPhase === 'results' && results && <LevelResults result={results} gold={wallet.gold} error={resultError} onContinue={continueResults} nextLabel={results.level<FINAL_LEVEL?'Visit Kai’s Workshop':undefined} isNewBestRank={isNewBestRank} isNewSweepAchievement={isNewSweepAchievement} completedAllSweeps={completedAllSweeps} />}
        {appPhase === 'workshop' && <Workshop wallet={wallet} christmasAvailable={christmasAvailable} error={shopError} message={shopMessage} betweenLevels={Boolean(pendingResult.current)}
          onOpenCrate={id=>shopAction(w=>openWorkshopCrate(w,id),id==='christmas'?'Your two holiday discoveries are saved.':'Your discovery is saved.')}
          onChallengeAction={action=>shopAction(w=>challengeAction(w,action),'Challenge progress saved.')}
          onRedeemDiscovery={action=>shopAction(w=>redeemDiscovery(w,action),'Your selected discovery is saved.')}
          onExchangeGems={()=>shopAction(exchangeChestGems,'Exchanged 5 workshop gems for 100 Gold.')}
          onCollectReward={receipt=>shopAction(w=>collectCrateReward(w,receipt),'Your discovery is saved.')}
          onUseSupply={id=>shopAction(w=>redeemSupply(w,id),'Supply used. Your next-level loadout is saved.')}
          onEquip={(slot,id)=>shopAction(w=>equipCosmetic(w,slot,id),'Loadout updated.')}
          onContinue={leaveWorkshop} />}

        {appPhase === "intro" && (
          <div className="level-intro pointer-events-none absolute inset-0 z-40 overflow-hidden bg-slate-950">
            <div
              className={`level-intro-frame absolute inset-0 transition-transform duration-700 ease-in-out ${
                isIntroExiting ? "-translate-x-full" : "translate-x-0"
              }`}
            >
              <div className="level-intro-art">
                <img
                  src={stats.seasonalTheme==='christmas'?'/seasonal/christmas-v1/backgrounds/city.webp':mobileImagePath(LEVEL_ONE_INTRO_IMAGE)}
                  alt="Level 1 intro screen"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="level-intro-status flex justify-center" role="status">
                <div className="rounded-full border-2 border-white/70 bg-slate-950/65 px-6 py-2 font-['Gochi_Hand'] text-2xl tracking-wide text-white shadow-lg">
                  {loadingProgress === 1 ? 'READY!' : `LOADING LEVEL 1… ${Math.round(loadingProgress * 100)}%`}
                </div>
              </div>
            </div>
          </div>
        )}

        {appPhase === "game" && isPaused && !stats.isGameOver && (
          <PauseOverlay
            campaignActive={campaignActive}
            useLegacyBrawler={useLegacyBrawler}
            playerSprite={playerSprite}
            level={stats.level}
            selectedCharacterId={selectedCharacterId}
            equipment={stats.equipment?.active ?? (selectedCharacterId === 'xgod' || selectedCharacterId === 'killer_kai' ? 'blaster' : 'hands')}
            saveError={saveError}
            audioSettings={audioSettings}
            cameraMotionOption={cameraMotionOption}
            onSaveAndQuit={saveAndQuit}
            onRestartLevel={restartCurrentLevel}
            onReturnToTitle={restartGame}
            onResume={togglePause}
          />
        )}

        {appPhase === "game" && stats.isVictory && (
          <VictoryOverlay
            stats={stats}
            useLegacyBrawler={useLegacyBrawler}
            selectedCharacterId={selectedCharacterId}
            difficulty={difficulty}
            gold={wallet.gold}
            bestRanks={bestRanks}
            onOpenWorkshop={() => {
              const saved = readWallet(DEFAULT_STATS);
              walletRef.current = saved;
              setWallet(saved);
              workshopClosing.current = false;
              setWorkshopReturn('start');
              setShopError('');
              setShopMessage('');
              setAppPhase('workshop');
            }}
            onOpenFighter={() => {
              setAppPhase('fighter');
            }}
            onPlayAgain={restartGame}
          />
        )}

        {appPhase === "game" && stats.isGameOver && (
          <LevelResults result={unfinishedLevelResult(stats)} gold={wallet.gold} error="" outcome="defeat" onContinue={restartGame} />
        )}

        {gamepadToast && (
          <div
            role="status"
            className="pointer-events-none absolute bottom-4 left-1/2 z-[75] -translate-x-1/2 rounded-full border-2 border-emerald-300 bg-slate-950/90 px-5 py-2 font-['Gochi_Hand'] text-lg font-bold text-emerald-200 shadow-xl backdrop-blur"
          >
            {gamepadToast}
          </div>
        )}
        <div className={`pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 ${useLegacyDesktopControls ? "lg:block" : ""}`}>
          <div className="rounded-full border border-white/10 bg-slate-900/60 px-6 py-2 backdrop-blur">
            <p className="text-sm text-white/60 font-['Indie_Flower']">
              The Unknown Universe — Complete Edition
            </p>
          </div>
        </div>
      </div>

      {workshopOpen&&<dialog ref={workshopDialogRef} className="combat-gallery-dialog" aria-label="Art Gallery" onCancel={event=>{event.preventDefault();closeWorkshop();}}>
        <Suspense fallback={<p className="p-8">Opening the workshop…</p>}><CombatGallery cards={wallet.cards} onClose={closeWorkshop} onSpriteUpload={handleSpriteUpload} isSpriteLoaded={Boolean(playerSprite)}/></Suspense>
      </dialog>}
      {useLegacyDesktopControls && appPhase === 'game' && <div
        className={`relative h-full border-l-4 border-slate-700 bg-slate-50 transition-all duration-500 ease-in-out ${
          !useLegacyDesktopControls ? "hidden" : isIdeatorCollapsed || appPhase !== "game" ? "w-0" : "hidden w-0 lg:block lg:w-80"
        }`}
      >
        <button
          onClick={() => setIsIdeatorCollapsed(!isIdeatorCollapsed)}
          className={`absolute -left-10 top-1/2 z-50 rounded-l-xl bg-slate-700 p-2 text-white shadow-lg transition-colors hover:bg-slate-600 -translate-y-1/2 ${
            appPhase !== "game" || !useLegacyDesktopControls ? "hidden" : "hidden lg:block"
          }`}
          title={isIdeatorCollapsed ? "Open Workshop" : "Collapse Workshop"}
        >
          <div className="whitespace-nowrap px-1 text-xl font-bold -rotate-90 transform">
            {isIdeatorCollapsed ? "WORKSHOP" : "CLOSE"}
          </div>
        </button>
        <div className={`h-full overflow-hidden transition-opacity duration-300 ${isIdeatorCollapsed ? "opacity-0" : "opacity-100"}`}>
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center p-6 text-center text-slate-500 font-['Indie_Flower']">
                Loading Inspiration Lab...
              </div>
            }
          >
            <CombatGallery onSpriteUpload={handleSpriteUpload} isSpriteLoaded={Boolean(playerSprite)} />
          </Suspense>
        </div>
      </div>}
    </div>
  );
};

export default App;
