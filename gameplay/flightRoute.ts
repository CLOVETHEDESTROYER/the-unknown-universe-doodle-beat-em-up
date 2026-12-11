import { CAMPAIGN_LAYOUT_VERSION } from './campaignRouteCoordinates';

// Spread out the approach. The finale and landing keep their original spacing.
const ORIGINAL_FINALE_START = 15400;
const APPROACH_EXTENSION = 4250;

export function flightRouteDistance(original: number) {
  return original + Math.round(APPROACH_EXTENSION * Math.min(original / ORIGINAL_FINALE_START, 1));
}

export const FLIGHT_END = flightRouteDistance(17000);
export const FLIGHT_MID_CHECKPOINTS = [6000, 11500].map(flightRouteDistance);
export const PURSUER_START = flightRouteDistance(ORIGINAL_FINALE_START);
export const PURSUER_CHECKPOINT = PURSUER_START - 100;
export const FLIGHT_CHECKPOINTS = [0, ...FLIGHT_MID_CHECKPOINTS, PURSUER_CHECKPOINT];
export const FLIGHT_CORE_TUTORIAL_END = flightRouteDistance(1800);
export const FLIGHT_ORBIT_START = flightRouteDistance(5000);
export const FLIGHT_VOID_START = FLIGHT_MID_CHECKPOINTS[1];
export const FLIGHT_COSMIC_FADE_START = flightRouteDistance(3500);
export const FLIGHT_COSMIC_FADE_END = flightRouteDistance(6500);
export const FLIGHT_LANDING_APPROACH = flightRouteDistance(16500);

export function restoredFlightCheckpoint(distance: number, layoutVersion?: number) {
  if (layoutVersion === CAMPAIGN_LAYOUT_VERSION) return FLIGHT_CHECKPOINTS.includes(distance) ? distance : null;
  if (layoutVersion !== undefined) return null;
  const index = [0, 6000, 11500, 15300].indexOf(distance);
  return FLIGHT_CHECKPOINTS[index] ?? null;
}
