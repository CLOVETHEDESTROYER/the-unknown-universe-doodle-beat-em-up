import type { TouchControlKey, TouchControlState } from "../types";

export type TouchControlsMode = "auto" | "always" | "off";
export type InputDeviceKind = "keyboard" | "touch" | "gamepad";

const STORAGE_KEY = "unknownUniverse.touchControls.v1";

function readStoredMode(): TouchControlsMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "auto" || raw === "always" || raw === "off") return raw;
  } catch {
    // Ignore storage restriction in private browsing.
  }
  return "auto";
}

let currentMode: TouchControlsMode = typeof window !== "undefined" ? readStoredMode() : "auto";
let lastDevice: InputDeviceKind = "keyboard";
const modeListeners = new Set<() => void>();
const deviceListeners = new Set<() => void>();

export const getTouchControlsMode = (): TouchControlsMode => currentMode;

export function setTouchControlsMode(mode: TouchControlsMode) {
  if (currentMode === mode) return;
  currentMode = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Storage may be unavailable.
  }
  modeListeners.forEach((fn) => fn());
}

export function subscribeTouchControlsMode(listener: () => void) {
  modeListeners.add(listener);
  return () => {
    modeListeners.delete(listener);
  };
}

export const getLastInputDevice = (): InputDeviceKind => lastDevice;

export function setLastInputDevice(kind: InputDeviceKind) {
  if (lastDevice === kind) return;
  lastDevice = kind;
  deviceListeners.forEach((fn) => fn());
}

export function subscribeInputDevice(listener: () => void) {
  deviceListeners.add(listener);
  return () => {
    deviceListeners.delete(listener);
  };
}

/** True on phones/tablets or coarse-pointer touch screens where on-screen controls should appear by default. */
export function isCoarseTouchViewport(): boolean {
  if (typeof window === "undefined") return false;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const noHover = window.matchMedia?.("(hover: none)")?.matches ?? false;
  const mobileWidth = window.innerWidth < 900 && (navigator.maxTouchPoints > 0 || coarse);
  return coarse || noHover || mobileWidth;
}

export function shouldShowTouchControlsVisually(
  mode: TouchControlsMode,
  device: InputDeviceKind
): boolean {
  if (mode === "always") return true;
  if (mode === "off") return false;
  if (device === "touch") return true;
  if (device === "gamepad") return false;
  return isCoarseTouchViewport();
}

const VIRTUAL_KEYS: TouchControlKey[] = [
  "left",
  "right",
  "up",
  "down",
  "attack",
  "shoot",
  "jump",
  "dash",
  "recall",
  "bomb",
  "dodge"
];

/**
 * Merges on-screen TouchControls with connected Gamepad state so both
 * PlatformerGameEngine and FlightGameEngine support touch + controller seamlessly.
 */
export function readVirtualControls(): Partial<TouchControlState> {
  if (typeof window === "undefined") return {};
  const touch = window.__unknownUniverseTouchControls;
  const pad = window.__unknownUniverseGamepadControls;
  if (!pad) return touch ?? {};
  if (!touch) return pad;

  const merged: Partial<TouchControlState> = {};
  for (const key of VIRTUAL_KEYS) {
    merged[key] = Boolean(touch[key] || pad[key]);
  }
  const touchX = touch.axisX ?? (Number(Boolean(touch.right)) - Number(Boolean(touch.left)));
  const touchY = touch.axisY ?? (Number(Boolean(touch.down)) - Number(Boolean(touch.up)));
  const padX = pad.axisX ?? (Number(Boolean(pad.right)) - Number(Boolean(pad.left)));
  const padY = pad.axisY ?? (Number(Boolean(pad.down)) - Number(Boolean(pad.up)));
  merged.axisX = Math.abs(touchX) >= Math.abs(padX) ? touchX : padX;
  merged.axisY = Math.abs(touchY) >= Math.abs(padY) ? touchY : padY;
  return merged;
}
