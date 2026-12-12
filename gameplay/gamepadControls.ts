import type { TouchControlState } from "../types";
import { getLastInputDevice, setLastInputDevice } from "./controlPreferences";

const DEADZONE = 0.24;

function emptyPadState(): TouchControlState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    attack: false,
    shoot: false,
    jump: false,
    dash: false,
    recall: false,
    bomb: false,
    dodge: false,
    axisX: 0,
    axisY: 0
  };
}

let connectedName: string | null = null;
const statusListeners = new Set<() => void>();

export const getConnectedGamepadName = () => connectedName;

export function subscribeGamepadStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

function notifyStatus(name: string | null) {
  if (connectedName === name) return;
  connectedName = name;
  statusListeners.forEach((fn) => fn());
}

function pressed(pad: Gamepad, index: number, threshold = 0.45): boolean {
  const btn = pad.buttons[index];
  if (!btn) return false;
  return btn.pressed || btn.value >= threshold;
}

function applyDeadzone(value: number): number {
  if (!Number.isFinite(value) || Math.abs(value) < DEADZONE) return 0;
  return Math.max(-1, Math.min(1, value));
}

function formatPadName(raw: string): string {
  const cleaned = raw.replace(/\s*\([^)]*\)\s*/g, " ").trim();
  return cleaned.length > 26 ? `${cleaned.slice(0, 25)}…` : cleaned || "Gamepad";
}

/**
 * Installs HTML5 Gamepad API polling (Xbox / PlayStation / Switch Pro standard mapping).
 * Zero overhead while no controller is connected; automatically starts on connect.
 */
export function installGamepadControls(options: { onTogglePause?: () => void } = {}) {
  if (typeof window === "undefined" || typeof navigator === "undefined" || !navigator.getGamepads) {
    return () => {};
  }

  let rafId: number | null = null;
  let prevJump = false;
  let prevDown = false;
  let prevAttack = false;
  let prevDash = false;
  let prevPause = false;

  const findActivePad = (): Gamepad | null => {
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      if (pad && pad.connected && (pad.buttons.length >= 4 || pad.axes.length >= 2)) return pad;
    }
    return null;
  };

  const decodePov = (pad: Gamepad) => {
    if (pad.mapping === "standard" || pad.axes.length < 10) {
      return { up: false, down: false, left: false, right: false };
    }
    const v = pad.axes[9];
    if (!Number.isFinite(v) || Math.abs(v) > 1.05) return { up: false, down: false, left: false, right: false };
    const near = (t: number) => Math.abs(v - t) < 0.14;
    return {
      up: near(-1.0) || near(-0.714) || near(1.0),
      right: near(-0.714) || near(-0.429) || near(-0.143),
      down: near(-0.143) || near(0.143) || near(0.429),
      left: near(0.429) || near(0.714) || near(1.0),
    };
  };

  const resetPadState = () => {
    prevJump = prevDown = prevAttack = prevDash = prevPause = false;
    window.__unknownUniverseGamepadControls = emptyPadState();
  };

  const loseController = () => {
    resetPadState();
    notifyStatus(null);
    if (getLastInputDevice() === "gamepad") setLastInputDevice("keyboard");
  };

  const tick = () => {
    const pad = findActivePad();
    if (!pad) {
      loseController();
      rafId = null;
      return;
    }

    notifyStatus(formatPadName(pad.id));

    const rawX = applyDeadzone(pad.axes[0] ?? 0);
    const rawY = applyDeadzone(pad.axes[1] ?? 0);
    const pov = decodePov(pad);
    const dpadUp = pressed(pad, 12) || pov.up;
    const dpadDown = pressed(pad, 13) || pov.down;
    const dpadLeft = pressed(pad, 14) || pov.left;
    const dpadRight = pressed(pad, 15) || pov.right;

    const left = dpadLeft || rawX < -DEADZONE;
    const right = dpadRight || rawX > DEADZONE;
    const up = dpadUp || rawY < -0.52;
    const down = dpadDown || rawY > 0.52;

    const axisX = dpadLeft ? -1 : dpadRight ? 1 : rawX;
    const axisY = dpadUp ? -1 : dpadDown ? 1 : rawY;

    // Standard Gamepad layout:
    // A/Cross (0): Jump | X/Square (2) or RT (7): Fire/Attack
    // B/Circle (1) or RB (5): Ink Grenade | Y/Triangle (3) or LB (4): Special
    // LT (6): Ink Dash / Dodge-Roll | Back/Select (8): Recall | Start/Options (9): Pause
    const jump = pressed(pad, 0);
    const attack = pressed(pad, 2) || pressed(pad, 7, 0.35);
    const bomb = pressed(pad, 1) || pressed(pad, 5);
    const dash = pressed(pad, 3) || pressed(pad, 4);
    const dodge = pressed(pad, 6, 0.35);
    const recall = pressed(pad, 8);
    const pause = pressed(pad, 9);

    const anyInput = left || right || up || down || jump || attack || bomb || dash || dodge || recall || pause;
    if (anyInput) {
      setLastInputDevice("gamepad");
    }

    window.__unknownUniverseGamepadControls = {
      left,
      right,
      up,
      down,
      attack,
      shoot: attack,
      jump,
      dash,
      recall,
      bomb,
      dodge,
      axisX,
      axisY
    };

    if (jump && !prevJump) window.dispatchEvent(new Event("unknown-universe:jump"));
    if (down && !prevDown) window.dispatchEvent(new Event("unknown-universe:down"));
    if (attack && !prevAttack) window.dispatchEvent(new Event("unknown-universe:attack"));
    if (dash && !prevDash) window.dispatchEvent(new Event("unknown-universe:special"));
    if (pause && !prevPause) options.onTogglePause?.();

    prevJump = jump;
    prevDown = down;
    prevAttack = attack;
    prevDash = dash;
    prevPause = pause;

    rafId = window.requestAnimationFrame(tick);
  };

  const ensureLoop = () => {
    if (rafId !== null) return;
    if (findActivePad()) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const onConnected = (event: GamepadEvent) => {
    const padId = event.gamepad?.id ?? findActivePad()?.id ?? "";
    if (padId) {
      notifyStatus(formatPadName(padId));
    }
    ensureLoop();
  };

  const onDisconnected = () => {
    if (!findActivePad()) {
      loseController();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }
  };

  window.addEventListener("gamepadconnected", onConnected);
  window.addEventListener("gamepaddisconnected", onDisconnected);
  ensureLoop();

  return () => {
    window.removeEventListener("gamepadconnected", onConnected);
    window.removeEventListener("gamepaddisconnected", onDisconnected);
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    resetPadState();
  };
}
