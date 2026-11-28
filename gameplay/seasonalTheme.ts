export const THANKSGIVING_KEY = 'unknownUniverse.thanksgiving.v1';
export const WORLD_THEME_KEY = 'unknownUniverse.worldTheme.v1';
export type SeasonalTheme = 'thanksgiving' | 'christmas';
export type WorldThemeChoice = 'classic' | SeasonalTheme;

export function readThanksgivingEnabled() {
  try { return localStorage.getItem(THANKSGIVING_KEY) === 'true'; }
  catch { return false; }
}
export function storeThanksgivingEnabled(enabled: boolean) {
  try { localStorage.setItem(THANKSGIVING_KEY, String(enabled)); }
  catch { /* The setting still works for this session without browser storage. */ }
}
export function acceptsThanksgivingCode(code: string) {
  return code.trim().toLowerCase() === 'happyturkey';
}

export function readWorldTheme(): WorldThemeChoice {
  try {
    const raw = localStorage.getItem(WORLD_THEME_KEY);
    if (raw === 'classic' || raw === 'christmas' || raw === 'thanksgiving') return raw;
  } catch { /* Private browsing may deny storage. */ }
  return readThanksgivingEnabled() ? 'thanksgiving' : 'classic';
}

export function storeWorldTheme(choice: WorldThemeChoice) {
  try { localStorage.setItem(WORLD_THEME_KEY, choice); }
  catch { /* The setting still works for this session without browser storage. */ }
  storeThanksgivingEnabled(choice === 'thanksgiving');
}

export function resolveSeasonalTheme(options: {
  worldTheme: WorldThemeChoice;
  characterId?: string;
  christmasPreview?: boolean;
}): SeasonalTheme | undefined {
  if (options.characterId === 'killer_klause' || options.christmasPreview) return 'christmas';
  if (options.characterId === 'turkey_king') return 'thanksgiving';
  if (options.worldTheme === 'christmas') return 'christmas';
  if (options.worldTheme === 'thanksgiving') return 'thanksgiving';
  return undefined;
}
