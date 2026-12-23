import type { SpriteFrameName } from './fighterCanvas2DStage';
import type { FighterId } from './fighterRoster';

type Pose = readonly [until: number, frame: SpriteFrameName];
type FinishStyle = {
  ink: string;
  light: string;
  edge: string;
  shadow: string;
  dim: number;
  poses: readonly Pose[];
};

const STYLES: Record<FighterId, FinishStyle> = {
  xgod: { ink: '#b63220', light: '#ff6a1a', edge: '#ffe09a', shadow: '#210d22', dim: .55,
    poses: [[.26, 'shoryuken_apex'], [.48, 'shoryuken_launch'], [.68, 'jump']] },
  killer_kai: { ink: '#1670ba', light: '#27d9ff', edge: '#ddfbff', shadow: '#101b3d', dim: .59,
    poses: [[.31, 'hadouken_release'], [.57, 'hadouken_charge'], [.72, 'idle_1']] },
  nico: { ink: '#ce8d2e', light: '#ffc54c', edge: '#fff5c6', shadow: '#202035', dim: .48,
    poses: [[.22, 'hadouken_release'], [.46, 'block'], [.64, 'idle_2']] },
  barrett: { ink: '#427cf2', light: '#76b7ff', edge: '#f5ffad', shadow: '#151333', dim: .62,
    poses: [[.10, 'tatsu_2'], [.22, 'tatsu_3'], [.34, 'tatsu_4'], [.51, 'heavy'], [.68, 'crouch']] },
  zgod: { ink: '#bb3b9e', light: '#ff7acc', edge: '#ffecaa', shadow: '#30143f', dim: .49,
    poses: [[.09, 'kick'], [.19, 'heavy'], [.29, 'kick'], [.46, 'air_kick'], [.62, 'shoryuken_apex']] },
  ezra: { ink: '#b91c1c', light: '#f97316', edge: '#fef08a', shadow: '#270c08', dim: .56,
    poses: [[.24, 'shoryuken_apex'], [.48, 'shoryuken_launch'], [.68, 'heavy']] },
  elytron: { ink: '#ca8a04', light: '#facc15', edge: '#e0f2fe', shadow: '#0d192e', dim: .58,
    poses: [[.12, 'tatsu_1'], [.24, 'tatsu_2'], [.36, 'tatsu_3'], [.52, 'tatsu_4'], [.68, 'victory']] },
  teleportation_c: { ink: '#6b21a8', light: '#a855f7', edge: '#f5d0fe', shadow: '#160926', dim: .58,
    poses: [[.28, 'hadouken_release'], [.52, 'tatsu_2'], [.7, 'idle_1']] },
  shadow_kid: { ink: '#4c1d95', light: '#c084fc', edge: '#e0e7ff', shadow: '#0d071d', dim: .62,
    poses: [[.30, 'hadouken_release'], [.54, 'hadouken_charge'], [.72, 'victory']] },
  turkey_king: { ink: '#b45309', light: '#f59e0b', edge: '#fef3c7', shadow: '#261306', dim: .52,
    poses: [[.22, 'shoryuken_apex'], [.46, 'heavy'], [.66, 'victory']] },
  killer_klause: { ink: '#991b1b', light: '#ef4444', edge: '#fef08a', shadow: '#24090c', dim: .55,
    poses: [[.28, 'hadouken_release'], [.52, 'heavy'], [.70, 'victory']] },
  void_regent: { ink: '#581c87', light: '#a855f7', edge: '#fde047', shadow: '#0d051a', dim: .66,
    poses: [[.30, 'hadouken_release'], [.56, 'shoryuken_apex'], [.74, 'victory']] },
};

type FinishView = {
  id: FighterId;
  age: number;
  hitX: number;
  hitY: number;
  sourceX: number;
  groundY: number;
  direction: 1 | -1;
  unit: number;
  width: number;
  height: number;
  reduced: boolean;
};

type FinishArt = {
  ctx: CanvasRenderingContext2D;
  age: number;
  floor: number;
  source: number;
  style: FinishStyle;
  fade: number;
};

const TAU = Math.PI * 2;
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const clamp01 = (p: number) => Math.max(0, Math.min(1, p));

export function superFinishPose(id: FighterId, age: number): SpriteFrameName {
  return STYLES[id].poses.find(([until]) => age < until)?.[1] ?? 'victory';
}

export function superFinishTint(id: FighterId): string {
  return STYLES[id].light;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, opacity: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, color);
  gradient.addColorStop(.40, `${color}a0`);
  gradient.addColorStop(1, `${color}00`);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function flame({ ctx, age, floor, style, fade }: FinishArt) {
  // The second diagonal cuts across the first, drawing X-God's mark in fire.
  for (const [i, side] of [1, -1].entries()) {
    const reveal = easeOut(clamp01((age - i * .07) / .19));
    if (!reveal) continue;
    ctx.save();
    ctx.rotate(-side * .59);
    ctx.scale(1, reveal);
    ctx.globalAlpha = fade * .88;
    ctx.fillStyle = i ? style.light : style.ink;
    ctx.beginPath();
    ctx.moveTo(-.36, 1.05);
    ctx.bezierCurveTo(-.75, .12, -.25, -.82, 0, -2.44);
    ctx.bezierCurveTo(.09, -1.42, .87, -.20, .14, .67);
    ctx.quadraticCurveTo(-.07, .92, -.36, 1.05);
    ctx.fill();
    ctx.strokeStyle = style.edge;
    ctx.lineWidth = .042;
    ctx.beginPath();
    ctx.moveTo(-.19, .63);
    ctx.quadraticCurveTo(.33, -.25, .035, -1.76);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 14; i++) {
    const drift = age * (1.25 + i % 4 * .55);
    const x = Math.sin(i * 3.15 + age * 3) * (.43 + drift * .56);
    const y = floor - .20 - drift * (1.55 + i % 3 * .23) - i % 5 * .18;
    ctx.globalAlpha = fade * (.49 + i % 3 * .16);
    ctx.fillStyle = i % 3 ? style.edge : style.light;
    ctx.fillRect(x, y, .032 + i % 2 * .022, .11 + drift * .055);
  }
}

function plasma({ ctx, age, source, style, fade }: FinishArt) {
  const length = Math.max(1.05, -source + .11);
  const collapse = (1 - age) ** 2;
  const beam = ctx.createLinearGradient(0, -.8, 0, .8);
  beam.addColorStop(0, `${style.light}00`);
  beam.addColorStop(.28, `${style.light}83`);
  beam.addColorStop(.49, style.edge);
  beam.addColorStop(.57, style.light);
  beam.addColorStop(1, `${style.light}00`);
  ctx.globalAlpha = fade;
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-length, -.23 * collapse);
  ctx.lineTo(.05, -.84 * collapse);
  ctx.lineTo(.66 + age * .7, 0);
  ctx.lineTo(.05, .84 * collapse);
  ctx.lineTo(-length, .23 * collapse);
  ctx.closePath();
  ctx.fill();

  for (let rail = 0; rail < 3; rail++) {
    const wave = (age * 2 + .62 - rail * .18);
    if (wave < 0 || wave > 1.65) continue;
    const x = -length + wave * (length + .46);
    const size = .37 + wave * .25;
    ctx.globalAlpha = fade * clamp01(1.6 - wave);
    ctx.strokeStyle = rail === 0 ? style.edge : style.light;
    ctx.lineWidth = rail === 0 ? .028 : .015;
    ctx.beginPath();
    ctx.moveTo(x - .26, -size * .82);
    ctx.lineTo(x + .12, -size);
    ctx.lineTo(x + .36, 0);
    ctx.lineTo(x + .12, size);
    ctx.lineTo(x - .26, size * .82);
    ctx.stroke();
  }
  for (let i = 0; i < 10; i++) {
    ctx.globalAlpha = fade * (.42 + .16 * (i % 3));
    ctx.fillStyle = i % 2 ? style.light : style.edge;
    ctx.fillRect(.20 + age * (1 + i % 5 * .42) + i % 3 * .18,
      Math.sin(i * 2.399) * (.18 + age * 1.9), .10 + i % 4 * .036, .028);
  }
}

function sonic({ ctx, age, floor, style, fade }: FinishArt) {
  for (let i = 0; i < 4; i++) {
    const travel = clamp01((age - i * .09) * 1.55);
    if (!travel || travel >= 1) continue;
    const radius = .42 + easeOut(travel) * (2.85 + i * .19);
    const x = travel * (.45 + i * .055);
    ctx.globalAlpha = fade * (1 - travel * .65);
    ctx.strokeStyle = style.ink;
    ctx.lineWidth = .105;
    ctx.beginPath();
    ctx.ellipse(x, -.12 - i * .10, radius, radius * .46, -.12, .1, TAU - .45);
    ctx.stroke();
    ctx.strokeStyle = i % 2 ? style.light : style.edge;
    ctx.lineWidth = .035;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, floor, radius * 1.12, radius * .12, 0, .18, Math.PI - .18);
    ctx.stroke();
  }
  // Short dash marks follow the pressure wave and drift apart like staff lines.
  ctx.strokeStyle = style.edge;
  ctx.lineWidth = .027;
  for (let i = 0; i < 8; i++) {
    const x = -.55 + (i % 4) * .36 - age * (1.32 + i % 2 * .8);
    const y = -.38 - i * .18;
    ctx.globalAlpha = fade * .65;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - .32 - age * .55, y);
    ctx.stroke();
  }
}

function lightning({ ctx, age, floor, style, fade }: FinishArt) {
  const spread = easeOut(clamp01(age / .36));
  for (const side of [-1, 1]) {
    ctx.globalAlpha = fade * .86;
    ctx.lineWidth = .085;
    ctx.strokeStyle = style.ink;
    ctx.beginPath();
    ctx.moveTo(0, floor - .04);
    ctx.lineTo(side * .57 * spread, floor + .14);
    ctx.lineTo(side * 1.06 * spread, floor + .05);
    ctx.lineTo(side * 1.77 * spread, floor + .28);
    ctx.lineTo(side * 2.67 * spread, floor + .14);
    ctx.stroke();
    ctx.lineWidth = .027;
    ctx.strokeStyle = style.edge;
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const progress = clamp01((age - i * .025) * 4);
    const angle = -Math.PI * (.1 + i * .16);
    const reach = progress * (2.05 + i % 3 * .45);
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach;
    ctx.globalAlpha = fade * (.60 + i % 2 * .27);
    ctx.lineWidth = .09;
    ctx.strokeStyle = i % 2 ? style.light : style.ink;
    ctx.beginPath();
    ctx.moveTo(0, .10);
    ctx.lineTo(dx * .37 + .10 * progress, dy * .29);
    ctx.lineTo(dx * .46 - .31 * progress, dy * .58);
    ctx.lineTo(dx * .76 + .17 * progress, dy * .57);
    ctx.lineTo(dx, dy);
    ctx.stroke();
    ctx.strokeStyle = style.edge;
    ctx.lineWidth = .029;
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const speed = age * (.9 + i % 5 * .55);
    const x = (i % 2 ? 1 : -1) * (.16 + speed);
    const y = floor - .23 - speed * (1 - age) * 1.7;
    ctx.globalAlpha = fade;
    ctx.fillStyle = i % 3 ? '#62668c' : style.edge;
    ctx.beginPath();
    ctx.moveTo(x - .075, y + .10);
    ctx.lineTo(x + .01, y - .06);
    ctx.lineTo(x + .12, y + .02);
    ctx.closePath();
    ctx.fill();
  }
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, angle: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = angle + TAU * i / 8;
    const r = i % 2 ? radius * .29 : radius;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function starlight({ ctx, age, style, fade }: FinishArt) {
  for (let i = 0; i < 4; i++) {
    const reveal = easeOut(clamp01((age - i * .052) * 5));
    if (!reveal) continue;
    ctx.save();
    ctx.rotate(-.55 + i * .34 - age * .1);
    ctx.scale(reveal, 1);
    ctx.globalAlpha = fade * (i % 2 ? .81 : .63);
    ctx.fillStyle = i % 2 ? style.light : style.ink;
    ctx.beginPath();
    ctx.moveTo(-2.25 - i * .13, .38);
    ctx.quadraticCurveTo(-.40, -.93 - i * .07, 1.68 + i * .13, -.34);
    ctx.quadraticCurveTo(.17, -.61 - i * .11, -2.25 - i * .13, .38);
    ctx.fill();
    ctx.strokeStyle = style.edge;
    ctx.lineWidth = .031;
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.399;
    const distance = .45 + easeOut(age) * (1.17 + i % 4 * .29);
    ctx.globalAlpha = fade * (.58 + i % 3 * .17);
    ctx.fillStyle = i % 3 ? style.edge : style.light;
    star(ctx, Math.cos(angle) * distance, Math.sin(angle) * distance * .78, .095 + i % 4 * .064, angle + age * .58);
  }
}

const ART: Record<FighterId, (art: FinishArt) => void> = {
  xgod: flame,
  killer_kai: plasma,
  nico: sonic,
  barrett: lightning,
  zgod: starlight,
  ezra: flame,
  elytron: lightning,
  teleportation_c: plasma,
  shadow_kid: starlight,
  turkey_king: sonic,
  killer_klause: flame,
  void_regent: plasma,
};

export function drawSuperFinish(ctx: CanvasRenderingContext2D, view: FinishView): number {
  const { id, age, hitX, hitY, sourceX, groundY, direction, unit, width, height, reduced } = view;
  const style = STYLES[id];
  const fade = (1 - clamp01(age)) ** 1.24;
  const floor = (groundY - hitY) / unit;
  const source = (sourceX - hitX) * direction / unit;

  ctx.save();
  if (!reduced) {
    ctx.globalAlpha = fade * style.dim;
    ctx.fillStyle = style.shadow;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.translate(hitX, hitY);
  ctx.scale(unit * direction, unit);
  ctx.globalCompositeOperation = 'screen';
  const soft = fade * (reduced ? .22 : .66);
  const ringSpread = 1.18 + easeOut(age) * 1.5;
  if (id === 'xgod') {
    glow(ctx, -.2, -.65, 1.65, 2.9, style.light, soft);
    glow(ctx, 0, floor, 2.65, .44, style.ink, soft);
  } else if (id === 'killer_kai') {
    glow(ctx, Math.min(0, source) * .5, 0, Math.max(2, -source * .72), .81, style.light, soft);
    glow(ctx, 0, floor, 2.35, .47, style.ink, soft);
  } else if (id === 'nico') {
    glow(ctx, 0, -.38, ringSpread, 1.18 + age * .7, style.light, soft);
    glow(ctx, 0, floor, ringSpread * 1.18, .33, style.light, soft * .62);
  } else if (id === 'barrett') {
    glow(ctx, 0, floor - .40, 2.95, 1.45, style.light, soft);
    glow(ctx, 0, floor, 1.75, .48, style.edge, soft * .49);
  } else {
    glow(ctx, -.27, -.48, 2.5, 1.75, style.light, soft);
    glow(ctx, .43, floor, 1.98, .49, style.ink, soft * .78);
  }
  if (!reduced) {
    ctx.globalCompositeOperation = 'source-over';
    ART[id]({ ctx, age, floor, source, style, fade });
  }
  ctx.restore();
  return fade;
}
