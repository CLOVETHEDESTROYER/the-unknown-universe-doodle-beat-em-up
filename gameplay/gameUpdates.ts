export const GAME_UPDATES = [
  {
    id: 20261220,
    title: 'Universe Fighter VS, Chapter Replay & Holiday Crates',
    changes: [
      'Universe Fighter VS now features all 12 playable fighters (including Ezra, Kaden, Teleportation C., Shadow Kid, Turkey King, Killer Klause & Final Boss Void Regent) across 5 animated arenas, Dedicated Block + Perfect Block parries, target combos, and Workshop Gold rewards.',
      'Persistent S/A/B/C Stage Ranks & a 6-chapter Replay Map are now live in Character Select alongside hero clear crowns and the unified Title Screen Universe Progress bar.',
      'Main campaign upgrades: branching underground/transit routes in Levels 3, 4 & 6, Iron Dozer Mk-1 tank-vs-tank showdown, X-God 1-2-3 punch combo, 11 Doodle Slug mech pilots & screen-throw finishers, plus the seasonal Santa Crate & Frosty Flurry buddy in Kai’s Workshop.',
    ],
  },
  {
    id: 20261113,
    title: 'Alley Rescue and new audio',
    changes: [
      'Rescue Killer Kai after Level 1 to unlock him and earn a blaster-arm power-up for X God in that campaign.',
      'Hear new music in the Furnace, Witchwood, and Dread Planet, plus dedicated tracks for Kilina and the Void Pursuer.',
      'Listen for new cues at liftoff, during the Void Pursuer and Void Regent fights, and before nearby vents erupt.',
    ],
  },
] as const;

const HISTORY_KEY = 'unknownUniverse.updateHistory.v1';
export const LATEST_UPDATE = GAME_UPDATES[0].id;

export function readSeenUpdate(): number | null {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return null;
    const id = Number(raw);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

// A saved revision also records that this browser has started playing.
export function markLatestUpdateSeen(): number {
  const seen = Math.max(readSeenUpdate() ?? 0, LATEST_UPDATE);
  try {
    localStorage.setItem(HISTORY_KEY, String(seen));
  } catch {
    // The current app session still remembers the dismissal or play start.
  }
  return seen;
}
