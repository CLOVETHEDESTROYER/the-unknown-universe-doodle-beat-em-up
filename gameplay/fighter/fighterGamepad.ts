import { EMPTY_INPUT, type FighterInput } from './fighterEngine';

const COMBAT_STICK_DEADZONE = 0.34;
const MENU_STICK_DEADZONE = 0.58;
const BUTTON_THRESHOLD = 0.45;

// Track per-gamepad baseline axes so resting trigger axes (often -1.0 on DirectInput pads) are never mistaken for D-pad!
const padAxesBaseline = new Map<string, number[]>();

function getPadKey(pad: Gamepad): string {
  return `${pad.index}:${pad.id}`;
}

function recordBaselineIfNeeded(pad: Gamepad): number[] {
  const key = getPadKey(pad);
  let base = padAxesBaseline.get(key);
  if (!base || base.length !== pad.axes.length) {
    base = Array.from(pad.axes, (v) => (Number.isFinite(v) ? v : 0));
    padAxesBaseline.set(key, base);
  }
  return base;
}

export interface ConnectedGamepadInfo {
  slot: 0 | 1;
  index: number;
  name: string;
  mapping: string;
}

export interface GamepadMenuRaw {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  confirm: boolean; // A / Cross (0)
  cancel: boolean;  // B / Circle (1)
  alt: boolean;     // X / Square (2)
  alt2: boolean;    // Y / Triangle (3)
  lb: boolean;      // LB / L1 (4)
  rb: boolean;      // RB / R1 (5)
  select: boolean;  // Back / Select (8)
  start: boolean;   // Start / Options (9)
}

export const EMPTY_MENU_RAW: GamepadMenuRaw = {
  left: false,
  right: false,
  up: false,
  down: false,
  confirm: false,
  cancel: false,
  alt: false,
  alt2: false,
  lb: false,
  rb: false,
  select: false,
  start: false,
};

function isBtnDown(pad: Gamepad, idx: number, threshold = BUTTON_THRESHOLD): boolean {
  const b = pad.buttons[idx];
  if (!b) return false;
  return b.pressed || b.value >= threshold;
}

/**
 * Decodes Windows DirectInput POV hat encoded on axes[9] for non-standard generic USB controllers.
 * Neutral sits outside [-1.05, 1.05] (typically ~3.2857 on Chromium Windows).
 */
export function decodePovHat(pad: Gamepad): { up: boolean; down: boolean; left: boolean; right: boolean } {
  if (pad.mapping === 'standard' || pad.axes.length < 10) {
    return { up: false, down: false, left: false, right: false };
  }
  const v = pad.axes[9];
  if (!Number.isFinite(v) || Math.abs(v) > 1.05) {
    return { up: false, down: false, left: false, right: false };
  }
  // Standard 8-way DirectInput hat values:
  // -1.000 = U, -0.714 = UR, -0.429 = R, -0.143 = DR, +0.143 = D, +0.429 = DL, +0.714 = L, +1.000 = UL
  const near = (target: number) => Math.abs(v - target) < 0.14;
  return {
    up: near(-1.0) || near(-0.714) || near(1.0),
    right: near(-0.714) || near(-0.429) || near(-0.143),
    down: near(-0.143) || near(0.143) || near(0.429),
    left: near(0.429) || near(0.714) || near(1.0),
  };
}

/**
 * Reads directional input cleanly without letting idle trigger axes or stick noise corrupt directions.
 * - Standard mapping (Xbox / PS / Switch / 8BitDo X-input): D-pad buttons 12..15 + Left Stick axes[0..1].
 * - Generic DirectInput USB pads: also decodes POV hat (axes[9]) and zero-centered secondary D-pad axes[6..7].
 */
export function readPadDirections(
  pad: Gamepad,
  forMenu = false,
): { left: boolean; right: boolean; up: boolean; down: boolean } {
  const deadzoneX = forMenu ? MENU_STICK_DEADZONE : COMBAT_STICK_DEADZONE;
  const deadzoneY = forMenu ? MENU_STICK_DEADZONE : 0.45;
  const ax0 = Number.isFinite(pad.axes[0]) ? pad.axes[0] : 0;
  const ax1 = Number.isFinite(pad.axes[1]) ? pad.axes[1] : 0;

  const dpadUp = isBtnDown(pad, 12);
  const dpadDown = isBtnDown(pad, 13);
  const dpadLeft = isBtnDown(pad, 14);
  const dpadRight = isBtnDown(pad, 15);

  let secLeft = false;
  let secRight = false;
  let secUp = false;
  let secDown = false;

  if (pad.mapping !== 'standard') {
    const base = recordBaselineIfNeeded(pad);
    // Only treat axes[6]/axes[7] as D-pad if they rested near zero (not idle -1.0 triggers!)
    if (pad.axes.length >= 8 && Math.abs(base[6] ?? 1) < 0.25 && Math.abs(base[7] ?? 1) < 0.25) {
      const ax6 = Number.isFinite(pad.axes[6]) ? pad.axes[6] : 0;
      const ax7 = Number.isFinite(pad.axes[7]) ? pad.axes[7] : 0;
      secLeft = ax6 < -0.6;
      secRight = ax6 > 0.6;
      secUp = ax7 < -0.6;
      secDown = ax7 > 0.6;
    }
  }

  const pov = decodePovHat(pad);

  let left = dpadLeft || ax0 < -deadzoneX || secLeft || pov.left;
  let right = dpadRight || ax0 > deadzoneX || secRight || pov.right;
  let up = dpadUp || ax1 < -deadzoneY || secUp || pov.up;
  let down = dpadDown || ax1 > deadzoneY || secDown || pov.down;

  // Never output contradictory opposite directions on the same frame
  if (left && right) {
    left = false;
    right = false;
  }
  if (up && down) {
    up = false;
    down = false;
  }

  return { left, right, up, down };
}

function formatPadLabel(raw: string): string {
  const cleaned = raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'USB Controller';
  return cleaned.length > 26 ? `${cleaned.slice(0, 25)}…` : cleaned;
}

/**
 * Returns real connected USB / Bluetooth gamepads in slot order, skipping phantom/empty devices.
 */
export function getRealGamepads(): Gamepad[] {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
  const raw = navigator.getGamepads();
  const real: Gamepad[] = [];
  for (let i = 0; i < raw.length; i++) {
    const pad = raw[i];
    if (pad && pad.connected && (pad.buttons.length >= 4 || pad.axes.length >= 2)) {
      real.push(pad);
    }
  }
  return real;
}

export function getConnectedFighterGamepads(): ConnectedGamepadInfo[] {
  const pads = getRealGamepads();
  const list: ConnectedGamepadInfo[] = [];
  for (let i = 0; i < Math.min(2, pads.length); i++) {
    list.push({
      slot: i as 0 | 1,
      index: pads[i].index,
      name: formatPadLabel(pads[i].id),
      mapping: pads[i].mapping || 'generic-usb',
    });
  }
  return list;
}

/**
 * Polls Street Fighter combat input for Player 1 (slot 0) or Player 2 (slot 1).
 * Works across Xbox, PlayStation, Switch Pro, 8BitDo, Logitech & generic USB fightsticks.
 */
export function pollFighterGamepadCombat(slot: 0 | 1): FighterInput {
  const pads = getRealGamepads();
  const pad = pads[slot];
  if (!pad) return EMPTY_INPUT;

  const dir = readPadDirections(pad);
  return {
    left: dir.left,
    right: dir.right,
    up: dir.up,
    down: dir.down,
    lp: isBtnDown(pad, 2), // X / Square
    hp: isBtnDown(pad, 3), // Y / Triangle
    hk: isBtnDown(pad, 0), // A / Cross
    special: isBtnDown(pad, 1) || isBtnDown(pad, 4), // B / Circle or LB
    superBtn: isBtnDown(pad, 5) || isBtnDown(pad, 7, 0.35) || isBtnDown(pad, 6, 0.35), // RB / RT / LT
  };
}

/**
 * Polls raw menu/UI navigation buttons for Player 1 (slot 0) or Player 2 (slot 1).
 */
export function pollFighterGamepadMenu(slot: 0 | 1): GamepadMenuRaw {
  const pads = getRealGamepads();
  const pad = pads[slot];
  if (!pad) return EMPTY_MENU_RAW;

  const dir = readPadDirections(pad, true);
  // Generic USB controllers sometimes put Start on button 9 or 7, Select on 8 or 6
  const start = isBtnDown(pad, 9) || (pad.mapping !== 'standard' && pad.buttons.length <= 10 && isBtnDown(pad, 7));
  const select = isBtnDown(pad, 8) || (pad.mapping !== 'standard' && pad.buttons.length <= 10 && isBtnDown(pad, 6));
  return {
    left: dir.left,
    right: dir.right,
    up: dir.up,
    down: dir.down,
    confirm: isBtnDown(pad, 0),
    cancel: isBtnDown(pad, 1),
    alt: isBtnDown(pad, 2),
    alt2: isBtnDown(pad, 3),
    lb: isBtnDown(pad, 4),
    rb: isBtnDown(pad, 5),
    select,
    start,
  };
}

/**
 * Edge-triggered + smooth arcade repeat detector with anti-snapback lockout
 * so flicking a USB analog stick right never rebounds left!
 */
export class GamepadMenuRepeater {
  private prev: GamepadMenuRaw = { ...EMPTY_MENU_RAW };
  private dirHoldStart: Record<'left' | 'right' | 'up' | 'down', number> = {
    left: 0,
    right: 0,
    up: 0,
    down: 0,
  };
  private dirLastFire: Record<'left' | 'right' | 'up' | 'down', number> = {
    left: 0,
    right: 0,
    up: 0,
    down: 0,
  };
  private dirLastRelease: Record<'left' | 'right' | 'up' | 'down', number> = {
    left: -9999,
    right: -9999,
    up: -9999,
    down: -9999,
  };
  private initialized = false;

  public reset(): void {
    this.prev = { ...EMPTY_MENU_RAW };
    this.dirHoldStart = { left: 0, right: 0, up: 0, down: 0 };
    this.dirLastFire = { left: 0, right: 0, up: 0, down: 0 };
    this.dirLastRelease = { left: -9999, right: -9999, up: -9999, down: -9999 };
    this.initialized = false;
  }

  public sample(raw: GamepadMenuRaw, nowMs: number): GamepadMenuRaw {
    // On very first sample after mounting a screen, snapshot already-held buttons so they don't fire a ghost press!
    if (!this.initialized) {
      this.initialized = true;
      this.prev = { ...raw };
      return { ...EMPTY_MENU_RAW };
    }

    const opposite: Record<'left' | 'right' | 'up' | 'down', 'left' | 'right' | 'up' | 'down'> = {
      left: 'right',
      right: 'left',
      up: 'down',
      down: 'up',
    };

    const checkDir = (key: 'left' | 'right' | 'up' | 'down'): boolean => {
      if (!raw[key]) {
        // Only record release time for real (unsuppressed) directional presses so a suppressed snapback never blocks the next real tap!
        if (this.prev[key] && this.dirHoldStart[key] > 0) {
          this.dirLastRelease[key] = nowMs;
        }
        this.dirHoldStart[key] = 0;
        this.dirLastFire[key] = 0;
        return false;
      }
      // Suppress brief spring snapback into the opposite direction right after releasing a stick flick
      const oppReleasedAgo = nowMs - this.dirLastRelease[opposite[key]];
      if (!this.prev[key] && oppReleasedAgo >= 0 && oppReleasedAgo < 130) {
        return false;
      }
      if (!this.prev[key]) {
        this.dirHoldStart[key] = nowMs;
        this.dirLastFire[key] = nowMs;
        return true;
      }
      // If initial press was suppressed (e.g., anti-snapback), stay suppressed until stick returns to neutral!
      if (this.dirHoldStart[key] === 0) {
        return false;
      }
      const held = nowMs - this.dirHoldStart[key];
      const sinceFire = nowMs - this.dirLastFire[key];
      if (held >= 320 && sinceFire >= 155) {
        this.dirLastFire[key] = nowMs;
        return true;
      }
      return false;
    };

    const out: GamepadMenuRaw = {
      left: checkDir('left'),
      right: checkDir('right'),
      up: checkDir('up'),
      down: checkDir('down'),
      confirm: raw.confirm && !this.prev.confirm,
      cancel: raw.cancel && !this.prev.cancel,
      alt: raw.alt && !this.prev.alt,
      alt2: raw.alt2 && !this.prev.alt2,
      lb: raw.lb && !this.prev.lb,
      rb: raw.rb && !this.prev.rb,
      select: raw.select && !this.prev.select,
      start: raw.start && !this.prev.start,
    };

    this.prev = { ...raw };
    return out;
  }
}
