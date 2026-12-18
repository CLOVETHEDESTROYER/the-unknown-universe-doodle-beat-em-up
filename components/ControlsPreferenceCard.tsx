import React, { useEffect, useState } from "react";
import {
  getTouchControlsMode,
  setTouchControlsMode,
  subscribeTouchControlsMode,
  type TouchControlsMode
} from "../gameplay/controlPreferences";
import { getConnectedGamepadName, subscribeGamepadStatus } from "../gameplay/gamepadControls";

const MODES: { id: TouchControlsMode; label: string }[] = [
  { id: "auto", label: "Auto (Touch)" },
  { id: "always", label: "Always Show" },
  { id: "off", label: "Hidden" }
];

interface ControlsPreferenceCardProps {
  showQuickReference?: boolean;
  chargeEnabled?: boolean;
}

const ControlsPreferenceCard: React.FC<ControlsPreferenceCardProps> = ({
  showQuickReference = false,
  chargeEnabled = false
}) => {
  const [mode, setMode] = useState<TouchControlsMode>(() => getTouchControlsMode());
  const [padName, setPadName] = useState<string | null>(() => getConnectedGamepadName());

  useEffect(() => subscribeTouchControlsMode(() => setMode(getTouchControlsMode())), []);
  useEffect(() => subscribeGamepadStatus(() => setPadName(getConnectedGamepadName())), []);

  return (
    <section
      aria-label="Controls settings"
      className="mb-3 rounded-xl border-2 border-slate-200 bg-slate-100 p-3 text-left text-slate-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-base font-bold text-slate-900">On-Screen Touch Controls</span>
        <div className="flex gap-1.5" role="group" aria-label="On-screen touch controls visibility">
          {MODES.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTouchControlsMode(opt.id)}
                className={`rounded-full border-2 px-3 py-1 text-sm font-bold transition ${
                  active
                    ? "border-violet-800 bg-violet-700 text-white"
                    : "border-slate-400 bg-white text-slate-700 hover:border-slate-700"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full ${
            padName ? "bg-emerald-500" : "bg-slate-400"
          }`}
          aria-hidden="true"
        />
        {padName ? (
          <span className="font-bold text-emerald-800">Controller ready: {padName}</span>
        ) : (
          <span>Gamepad supported — plug in any Xbox / PlayStation controller anytime.</span>
        )}
      </p>

      {showQuickReference && (
        <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-300 pt-2 text-xs text-slate-700 sm:text-sm">
          <div>
            <span className="font-bold text-slate-900">Move / 8-Way Aim:</span> Arrows / WASD · Stick
          </div>
          <div>
            <span className="font-bold text-slate-900">Jump / Slam:</span> Z / Up · A
          </div>
          <div>
            <span className="font-bold text-slate-900">{chargeEnabled ? "Fire / Charge:" : "Primary Attack:"}</span> Space / C · X / RT
          </div>
          <div>
            <span className="font-bold text-slate-900">Grab &amp; Throw:</span> Tap Attack 3× up close
          </div>
          <div>
            <span className="font-bold text-slate-900">Ink Grenade:</span> G / E · B / RB
          </div>
          <div>
            <span className="font-bold text-slate-900">Doodle Slug Mech:</span> E (Board / Mortar / Eject)
          </div>
          <div>
            <span className="font-bold text-slate-900">Special:</span> X · Y / LB
          </div>
          <div>
            <span className="font-bold text-slate-900">Underground:</span> ↓ / S on Street Grates
          </div>
          <div>
            <span className="font-bold text-slate-900">Ink Dash (X-God):</span> Shift / Q · LT
          </div>
          <div>
            <span className="font-bold text-slate-900">Pause / Full:</span> P / Esc / F · Start
          </div>
        </div>
      )}
    </section>
  );
};

export default ControlsPreferenceCard;
