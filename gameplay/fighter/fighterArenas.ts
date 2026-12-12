export const FIGHTER_ARENAS = {
  rooftop: { name: 'Rooftop Dojo', image: '/fighters/stage-rooftop-dojo.webp' },
  witchwood: { name: 'Witchwood', image: '/fighters/stage-witchwood.webp' },
} as const;

export type FighterArenaId = keyof typeof FIGHTER_ARENAS;
