import { shiftBridgeX } from './bridgeChasms';

// Cuts use the original playable coordinates, after bridge widening.
export const GROUND_EXPANSION = {
  1: [{ x: 3790, length: 1323 }, { x: 8465, length: 1764 }, { x: 13580, length: 1322 }],
  2: [{ x: 1550, length: 1248 }, { x: 7080, length: 1665 }, { x: 13490, length: 1248 }],
  3: [{ x: 1140, length: 1245 }, { x: 8830, length: 1659 }, { x: 13100, length: 1245 }],
  4: [{ x: 2070, length: 1163 }, { x: 9100, length: 1550 }, { x: 11900, length: 1162 }],
  6: [{ x: 1140, length: 1231 }, { x: 8410, length: 1642 }, { x: 12850, length: 1231 }],
} as const;

export const CAMPAIGN_LAYOUT_VERSION = 2;

export function groundSections(level: number): readonly { x: number; length: number }[] {
  return GROUND_EXPANSION[level as keyof typeof GROUND_EXPANSION] ?? [];
}

export function expandGroundX(level: number, x: number, includeCut = true) {
  return x + groundSections(level).reduce((offset, cut) =>
    offset + (x > cut.x || (includeCut && x === cut.x) ? cut.length : 0), 0);
}

export function authoredGroundX(level: number, x: number) {
  return expandGroundX(level, shiftBridgeX(level, x));
}
