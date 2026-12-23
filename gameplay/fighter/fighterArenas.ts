export const FIGHTER_ARENAS = {
  rooftop: { name: 'Rooftop Dojo', image: '/fighters/stage-rooftop-dojo.webp', music: '/audio/music/starbreak-overdrive.mp3' },
  witchwood: { name: 'Witchwood', image: '/fighters/stage-witchwood.webp', music: '/audio/music/witchwood-level.mp3' },
  furnace: { name: 'Cinder Furnace', image: '/platformer/furnace-routes/wall.webp', music: '/audio/music/cinder-colossus-heart-of-the-furnace.mp3' },
  graveyard: { name: 'Moonlit Mausoleum', image: '/platformer/graveyard-moonlit-panorama.png', music: '/audio/music/dark-dragon-dragons-breath.mp3' },
  dread: { name: 'Dread Citadel', image: '/platformer/void-regent-pencil-panorama-generated.png', music: '/audio/music/dread-planet-level.mp3' },
} as const;

export type FighterArenaId = keyof typeof FIGHTER_ARENAS;
export const FIGHTER_ARENA_IDS = Object.keys(FIGHTER_ARENAS) as FighterArenaId[];
export const ARCADE_ARENA_TOUR: readonly FighterArenaId[] = ['rooftop', 'graveyard', 'furnace', 'witchwood', 'dread'];
