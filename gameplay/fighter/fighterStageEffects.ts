import type { FighterVfxEvent } from './fighterEngine';

const LANTERNS = [[.107, .348], [.195, .397], [.339, .398], [.451, .42], [.572, .427], [.681, .395], [.812, .392], [.899, .354]];
const SKYLINE = [[0, 0], [.125, 0], [.221, .188], [.309, .324], [.46, .383], [.60, .389], [.675, .304], [.8, .132], [.884, 0], [1, 0]];

export function drawRooftopAtmosphere(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
  tick: number, cameraX: number, reduced: boolean,
): void {
  const seconds = reduced ? 0 : tick / 60;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);

  // Keep distant cloud drift behind the painted eaves and rooflines.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (const [edgeX, edgeY] of SKYLINE) ctx.lineTo(edgeX, edgeY);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const cx = ((.18 + i * .207 + seconds * (.017 + i * .002)) % 1.28) - .14 + cameraX * .018;
    const cy = .085 + i % 3 * .063;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, .19);
    const cloud = ctx.createRadialGradient(0, 0, 0, 0, 0, .14);
    cloud.addColorStop(0, 'rgba(255, 198, 160, .28)');
    cloud.addColorStop(.52, 'rgba(255, 153, 157, .15)');
    cloud.addColorStop(1, 'rgba(255, 153, 157, 0)');
    ctx.fillStyle = cloud;
    ctx.fillRect(-.14, -.14, .28, .28);
    ctx.restore();
  }
  ctx.restore();

  ctx.globalCompositeOperation = 'screen';
  for (const [i, [lightX, lightY]] of LANTERNS.entries()) {
    const radius = .036 + .004 * Math.sin(seconds * 1.7 + i * 1.6);
    const lantern = ctx.createRadialGradient(lightX, lightY, 0, lightX, lightY, radius);
    lantern.addColorStop(0, 'rgba(255, 188, 78, .44)');
    lantern.addColorStop(.46, 'rgba(255, 107, 46, .16)');
    lantern.addColorStop(1, 'rgba(255, 107, 46, 0)');
    ctx.fillStyle = lantern;
    ctx.fillRect(lightX - radius, lightY - radius, radius * 2, radius * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  if (!reduced) {
    for (let i = 0; i < 13; i++) {
      const px = ((i * .137 + seconds * (.036 + i % 4 * .011)) % 1.14) - .07 - cameraX * .021;
      const py = .24 + i % 7 * .081 + Math.sin(seconds * 1.9 + i * 2.1) * .029;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(seconds * (i % 2 ? 1.2 : -1.5) + i);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,221,155,.79)' : 'rgba(234,121,126,.73)';
      ctx.beginPath();
      ctx.ellipse(0, 0, .0038 + i % 3 * .0008, .0019, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawImpactLighting(
  ctx: CanvasRenderingContext2D, event: FighterVfxEvent, tick: number,
  x: number, y: number, groundY: number, width: number, height: number, reduced: boolean,
): number {
  const age = (tick - event.createdTick) / event.lifeFrames;
  const ko = event.kind === 'ko';
  const superKo = ko && event.isSuper;
  const strength = Math.max(0, 1 - age) ** 1.6;
  const radius = height * (superKo ? .63 : ko ? .45 : .28);
  ctx.save();
  if (ko && !reduced) {
    ctx.globalAlpha = strength * (superKo ? .61 : .38);
    ctx.fillStyle = '#130c23';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = strength * (reduced ? .27 : superKo ? .79 : ko ? .62 : .39);
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, '#fff0ca');
  halo.addColorStop(.23, event.color);
  halo.addColorStop(.58, `${event.color}52`);
  halo.addColorStop(1, `${event.color}00`);
  ctx.fillStyle = halo;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

  if (ko) {
    ctx.translate(x, groundY);
    ctx.scale(1, .19);
    const reflection = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    reflection.addColorStop(0, event.color);
    reflection.addColorStop(1, `${event.color}00`);
    ctx.fillStyle = reflection;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  }
  ctx.restore();

  if (superKo && !reduced) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = strength * .78;
    ctx.strokeStyle = event.color;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI * .2 + event.id * .37;
      const start = radius * (.21 + age * .73 + i % 3 * .035);
      const end = start + radius * (.10 + i % 3 * .075);
      ctx.lineWidth = i % 3 + 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * start, Math.sin(angle) * start);
      ctx.lineTo(Math.cos(angle) * end, Math.sin(angle) * end);
      ctx.stroke();
    }
    ctx.restore();
  }
  return strength;
}

export function drawWitchwoodAtmosphere(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
  tick: number, cameraX: number, reduced: boolean,
): void {
  const seconds = reduced ? 0 : tick / 60;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);
  ctx.globalCompositeOperation = 'screen';

  // Low mist passes behind the fighters and carries the distant moonlight.
  ctx.save();
  ctx.beginPath();
  ctx.rect(.04, .49, .92, .265);
  ctx.clip();
  for (let i = 0; i < 5; i++) {
    const mistX = ((.07 + i * .28 + seconds * (.025 + i * .0018)) % 1.48) - .24 + cameraX * .017;
    ctx.save();
    ctx.translate(mistX, .64 + i % 3 * .034);
    ctx.scale(1, .17);
    const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, .29);
    mist.addColorStop(0, 'rgba(149, 191, 211, .31)');
    mist.addColorStop(.55, 'rgba(160, 130, 225, .13)');
    mist.addColorStop(1, 'rgba(160, 130, 225, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(-.29, -.29, .58, .58);
    ctx.restore();
  }
  ctx.restore();

  // Fireflies drift at a second depth while near leaves move more quickly.
  for (let i = 0; i < 17; i++) {
    const flightX = .1 + ((i * .3819) % .8) + Math.sin(seconds * .76 + i * 1.7) * .044 - cameraX * .012;
    const flightY = .32 + i % 8 * .052 + Math.sin(seconds * 1.14 + i) * .036;
    const glow = ctx.createRadialGradient(flightX, flightY, 0, flightX, flightY, .008);
    glow.addColorStop(0, '#fff4aa');
    glow.addColorStop(.27, 'rgba(213, 246, 152, .88)');
    glow.addColorStop(1, 'rgba(162, 218, 102, 0)');
    ctx.globalAlpha = .48 + .4 * Math.sin(seconds * 1.65 + i * 2.4);
    ctx.fillStyle = glow;
    ctx.fillRect(flightX - .009, flightY - .009, .018, .018);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (!reduced) {
    for (let i = 0; i < 8; i++) {
      const phase = (seconds * (.11 + i * .005) + i * .618) % 1;
      ctx.save();
      ctx.translate(.08 + (i * .214 % .9) + Math.sin(phase * 5 + i) * .045 - cameraX * .027, .10 + phase * .68);
      ctx.rotate(phase * 7 + i);
      ctx.fillStyle = i % 3 === 0 ? '#b28959a8' : '#718c63a8';
      ctx.beginPath();
      ctx.ellipse(0, 0, .006, .0024, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}
