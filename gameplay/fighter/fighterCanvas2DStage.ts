import {
  getActiveHitbox,
  getActiveSuperFinish,
  getHurtbox,
  type FighterActor,
  type FighterMatchState,
  type FighterProjectile,
  type FighterVfxEvent,
} from './fighterEngine';
import type { FighterId } from './fighterRoster';
import { FIGHTER_ARENAS, type FighterArenaId } from './fighterArenas';
import { mobileImagePath } from '../mobileRuntime';
import { drawDreadAtmosphere, drawFurnaceAtmosphere, drawGraveyardAtmosphere, drawImpactLighting, drawRooftopAtmosphere, drawWitchwoodAtmosphere } from './fighterStageEffects';
import { drawSuperFinish, superFinishPose, superFinishTint } from './fighterSuperFinishEffects';

export type SpriteFrameName =
  | 'idle_1'
  | 'idle_2'
  | 'walk_1'
  | 'walk_2'
  | 'crouch'
  | 'jump'
  | 'block'
  | 'victory'
  | 'jab'
  | 'heavy'
  | 'kick'
  | 'low_kick'
  | 'air_kick'
  | 'hitstun'
  | 'ko_air'
  | 'ko_ground'
  | 'hadouken_charge'
  | 'hadouken_release'
  | 'shoryuken_launch'
  | 'shoryuken_apex'
  | 'tatsu_1'
  | 'tatsu_2'
  | 'tatsu_3'
  | 'tatsu_4';

interface AtlasFrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
  footY: number;
}

interface FighterSpriteAtlasJson {
  image: string;
  cellWidth: number;
  cellHeight: number;
  footBaseline: number;
  frames: Record<SpriteFrameName, AtlasFrameRect>;
}

interface LoadedFighterAtlas {
  meta: FighterSpriteAtlasJson;
  img: HTMLImageElement;
}

interface AfterimageGhost {
  slot: 0 | 1;
  x: number;
  y: number;
  facing: 1 | -1;
  frame: SpriteFrameName;
  color: string;
  alpha: number;
}

const atlasCache = new Map<FighterId, Promise<LoadedFighterAtlas>>();
const stageImageCache = new Map<FighterArenaId, Promise<HTMLImageElement>>();

// Z-God & Shadow Kid stay nimble; Bruisers and Void Regent tower with imposing presence.
function fighterDrawScale(id: FighterId): number {
  if (id === 'zgod') return 0.8;
  if (id === 'shadow_kid') return 0.9;
  if (id === 'turkey_king' || id === 'killer_klause') return 1.06;
  if (id === 'void_regent') return 1.15;
  return 1;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function loadFighterAtlas(id: FighterId): Promise<LoadedFighterAtlas> {
  let cached = atlasCache.get(id);
  if (!cached) {
    cached = (async () => {
      const res = await fetch(`/fighters/${id}-sf.json`);
      if (!res.ok) throw new Error(`Failed to load fighter atlas JSON for ${id}`);
      const meta = (await res.json()) as FighterSpriteAtlasJson;
      const img = await loadImage(meta.image);
      return { meta, img };
    })();
    atlasCache.set(id, cached);
  }
  return cached;
}

function loadStageImage(arena: FighterArenaId): Promise<HTMLImageElement> {
  let image = stageImageCache.get(arena);
  if (!image) {
    image = loadImage(mobileImagePath(FIGHTER_ARENAS[arena].image)).catch(error => {
      stageImageCache.delete(arena);
      throw error;
    });
    stageImageCache.set(arena, image);
  }
  return image;
}

export function selectSpriteFrame(actor: FighterActor, tick: number): SpriteFrameName {
  if (actor.state === 'victory') return 'victory';
  if (actor.state === 'ko' || actor.state === 'knockdown') {
    return actor.y > 0.16 ? 'ko_air' : 'ko_ground';
  }
  if (actor.state === 'being_thrown' || actor.state === 'hitstun') return 'hitstun';
  if (actor.state === 'throw_whiff') return 'jab';
  if (actor.state === 'throwing') {
    return actor.stateFrame < 8 ? 'jab' : 'heavy';
  }
  if (actor.state === 'block' || actor.isManualGuarding) return 'block';
  if (actor.state === 'crouch') return 'crouch';

  if (actor.state === 'attack' && actor.currentMove) {
    const move = actor.def.moves[actor.currentMove];
    switch (actor.currentMove) {
      case 'lightPunch':
        return 'jab';
      case 'heavyPunch':
        return 'heavy';
      case 'kick':
        return 'kick';
      case 'lowKick':
        return 'low_kick';
      case 'airKick':
        return 'air_kick';
      case 'fireball':
        return actor.stateFrame < move.startupFrames ? 'hadouken_charge' : 'hadouken_release';
      case 'uppercut':
        return actor.stateFrame < move.startupFrames ? 'shoryuken_launch' : 'shoryuken_apex';
      case 'spinKick': {
        const seq: SpriteFrameName[] = ['tatsu_1', 'tatsu_2', 'tatsu_3', 'tatsu_4'];
        return seq[Math.floor(actor.stateFrame / 3) % seq.length];
      }
      case 'super':
        if (actor.fighterId === 'xgod' || actor.fighterId === 'ezra' || actor.fighterId === 'turkey_king') {
          return actor.stateFrame < 6 ? 'shoryuken_launch' : 'shoryuken_apex';
        }
        if (actor.fighterId === 'barrett' || actor.fighterId === 'elytron') {
          const seq: SpriteFrameName[] = ['tatsu_1', 'tatsu_2', 'tatsu_3', 'tatsu_4'];
          return seq[Math.floor(actor.stateFrame / 2) % seq.length];
        }
        if (actor.fighterId === 'zgod') {
          if (actor.stateFrame >= 32) return 'shoryuken_apex';
          return Math.floor(actor.stateFrame / 3) % 2 === 0 ? 'kick' : 'heavy';
        }
        return actor.stateFrame < move.startupFrames ? 'hadouken_charge' : 'hadouken_release';
    }
  }

  if (actor.state === 'jump' || actor.y > 0.08) return 'jump';
  if (actor.state === 'walk_fwd' || actor.state === 'dash_fwd') {
    return Math.floor(actor.stateFrame / 7) % 2 === 0 ? 'walk_1' : 'walk_2';
  }
  if (actor.state === 'walk_back' || actor.state === 'dash_back') {
    return Math.floor(actor.stateFrame / 8) % 2 === 0 ? 'walk_2' : 'walk_1';
  }

  // Rhythmic Street Fighter idle cadence (Z-God & Ken bounce briskly, Blanka/Guile alert, Ryu steady)
  const cadence =
    actor.fighterId === 'zgod' ? 12 : actor.fighterId === 'xgod' ? 14 : actor.fighterId === 'barrett' ? 15 : actor.fighterId === 'nico' ? 16 : 20;
  return Math.floor(tick / cadence) % 2 === 0 ? 'idle_1' : 'idle_2';
}

export class FighterCanvas2DStage {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tintCanvas: HTMLCanvasElement;
  private tintCtx: CanvasRenderingContext2D;
  private atlases: [LoadedFighterAtlas | null, LoadedFighterAtlas | null] = [null, null];
  private stageImg: HTMLImageElement | null = null;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private ghosts: AfterimageGhost[] = [];
  private disposed = false;
  private cameraX = 0;
  private cameraZoom = 1.0;
  private lastGhostTick = -1;

  constructor(container: HTMLElement, private readonly arena: FighterArenaId = 'rooftop') {
    this.container = container;
    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    container.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas2D context unavailable');
    this.ctx = ctx;

    this.tintCanvas = document.createElement('canvas');
    this.tintCanvas.width = 288;
    this.tintCanvas.height = 288;
    this.tintCtx = this.tintCanvas.getContext('2d')!;

    this.resize();
  }

  public async loadFighters(p1Id: FighterId, p2Id: FighterId): Promise<void> {
    this.atlases = [null, null];
    this.ghosts = [];
    const [a0, a1, bg] = await Promise.all([
      loadFighterAtlas(p1Id),
      loadFighterAtlas(p2Id),
      loadStageImage(this.arena),
    ]);
    if (this.disposed) return;
    this.atlases = [a0, a1];
    this.stageImg = bg;
  }

  public areModelsLoaded(): boolean {
    return Boolean(this.atlases[0] && this.atlases[1] && this.stageImg);
  }

  public getLoadedClipCounts(): [number, number] {
    return [
      this.atlases[0] ? Object.keys(this.atlases[0].meta.frames).length : 0,
      this.atlases[1] ? Object.keys(this.atlases[1].meta.frames).length : 0,
    ];
  }

  public resize(): void {
    if (this.disposed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private drawTintedSprite(
    atlas: LoadedFighterAtlas,
    rect: AtlasFrameRect,
    tintColor: string,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    facing: 1 | -1,
    alpha: number,
  ): void {
    const tctx = this.tintCtx;
    tctx.clearRect(0, 0, rect.w, rect.h);
    tctx.globalCompositeOperation = 'source-over';
    tctx.drawImage(atlas.img, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
    tctx.globalCompositeOperation = 'source-atop';
    tctx.fillStyle = tintColor;
    tctx.fillRect(0, 0, rect.w, rect.h);
    tctx.globalCompositeOperation = 'source-over';

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(dx, dy);
    ctx.scale(facing, 1);
    ctx.drawImage(this.tintCanvas, 0, 0, rect.w, rect.h, -dw * 0.5, -dh, dw, dh);
    ctx.restore();
  }

  private drawProjectile(
    proj: FighterProjectile,
    worldToScreenX: (x: number) => number,
    worldToScreenY: (y: number) => number,
    pxPerUnit: number,
    tick: number,
  ): void {
    const ctx = this.ctx;
    const sx = worldToScreenX(proj.x);
    const sy = worldToScreenY(proj.y);
    const r = proj.radius * pxPerUnit;
    const dir = proj.vx >= 0 ? 1 : -1;
    const pulse = 1 + Math.sin(tick * 0.55 + proj.id) * 0.08;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(dir, 1);

    // Guile-style sleek spinning golden-lime Sonic Boom razor-crescent & Sonic Hurricane cyclone!
    const isSonicBlade = proj.color === '#facc15' || proj.color === '#fde047';
    if (isSonicBlade) {
      const spin = tick * (proj.isSuper ? 0.58 : 0.48) + proj.id;
      const rx = r * (proj.isSuper ? 1.48 : 1.32) * pulse;
      const ry = r * (proj.isSuper ? 1.15 : 0.86) * pulse;

      // Crisp horizontal sonic boom slipstream streaks
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.75)';
      ctx.lineWidth = Math.max(2, r * 0.065);
      for (let k = -2; k <= 2; k++) {
        const yOff = k * ry * 0.36;
        const streakLen = rx * (1.25 + ((tick + Math.abs(k) * 5) % 4) * 0.24);
        ctx.beginPath();
        ctx.moveTo(-rx * 0.2, yOff);
        ctx.lineTo(-rx * 0.2 - streakLen, yOff);
        ctx.stroke();
      }

      // Outer golden-lime sonic aura glow
      const haloGrad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx * 1.28);
      haloGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      haloGrad.addColorStop(0.42, 'rgba(250, 204, 21, 0.72)');
      haloGrad.addColorStop(0.75, 'rgba(163, 230, 53, 0.38)');
      haloGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.28, ry * 1.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Perspective-squashed spinning crescent wind blades (classic SF Guile Sonic Boom disc!)
      ctx.save();
      ctx.scale(1, proj.isSuper ? 0.82 : 0.66);
      ctx.rotate(spin);

      const bladeCount = proj.isSuper ? 4 : 2;
      for (let b = 0; b < bladeCount; b++) {
        ctx.save();
        ctx.rotate((Math.PI * 2 * b) / bladeCount);

        // Razor-thin crescent arc (outer radius R, inner concave cutout shifted slightly inward)
        const outerRad = rx * 1.04;
        const innerRad = rx * 0.72;
        ctx.fillStyle = b % 2 === 0 ? '#facc15' : '#bef264';
        ctx.strokeStyle = '#110d1c';
        ctx.lineWidth = Math.max(2, r * 0.065);
        ctx.beginPath();
        ctx.arc(0, 0, outerRad, -0.35, 2.05, false);
        ctx.arc(rx * 0.16, rx * 0.1, innerRad, 2.0, -0.25, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Inner bright white-gold vortex ring
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = Math.max(2.5, r * 0.09);
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.52, 0, Math.PI * 1.45);
      ctx.stroke();

      // Blinding white sonic eye core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      return;
    }

    // Chun-Li / Z-God radiant spinning pink-and-gold Star Kikoken orb!
    const isStarKikoken = proj.color === '#f472b6';
    if (isStarKikoken) {
      const spin = tick * 0.24 + proj.id;

      // Trailing pink-gold energy rings
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.65)';
      ctx.lineWidth = Math.max(2.5, r * 0.09);
      for (let w = 1; w <= 2; w++) {
        ctx.globalAlpha = 0.65 - w * 0.22;
        ctx.beginPath();
        ctx.ellipse(-w * r * 0.65, 0, r * 0.28, r * (0.9 - w * 0.16) * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Soft pink-gold starlight aura
      const aura = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.42 * pulse);
      aura.addColorStop(0, '#ffffff');
      aura.addColorStop(0.45, 'rgba(254, 240, 138, 0.9)');
      aura.addColorStop(0.78, 'rgba(244, 114, 182, 0.72)');
      aura.addColorStop(1, 'rgba(244, 114, 182, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.42 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Crisp comic-ink pink outer ring
      ctx.fillStyle = '#f472b6';
      ctx.strokeStyle = '#110d1c';
      ctx.lineWidth = Math.max(2.5, r * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spinning 5-point golden star core (matches Z-God's sweater emblem!)
      ctx.save();
      ctx.rotate(spin);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#110d1c';
      ctx.lineWidth = Math.max(2, r * 0.065);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * i) / 5 - Math.PI / 2;
        const rr = (i % 2 === 0 ? 0.78 : 0.36) * r * pulse;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // White hot center dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      return;
    }

    // Trailing anime energy comet tail!
    const tailLen = r * (proj.isSuper ? 4.4 : 2.9);
    const grad = ctx.createLinearGradient(-tailLen, 0, r * 1.1, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.45, proj.color);
    grad.addColorStop(1, proj.coreColor);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-tailLen, 0);
    ctx.lineTo(-r * 0.1, -r * 0.95 * pulse);
    ctx.arc(0, 0, r * 0.95 * pulse, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();

    // Comic ink outer outline on fireball wave
    ctx.strokeStyle = '#110d1c';
    ctx.lineWidth = Math.max(2.5, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94 * pulse, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.stroke();

    // Outer blazing ring
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92 * pulse, r * 0.82 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hot white-core crescent (classic Street Fighter Hadouken hands silhouette feel!)
    ctx.fillStyle = proj.coreColor;
    ctx.beginPath();
    ctx.ellipse(r * 0.14, 0, r * 0.54 * pulse, r * 0.48 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dynamic jagged energy streaks
    ctx.strokeStyle = proj.coreColor;
    ctx.lineWidth = 3;
    for (let k = -1; k <= 1; k++) {
      const yOff = k * r * 0.52;
      const len = r * (1.2 + ((tick + k * 7) % 5) * 0.18);
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, yOff);
      ctx.lineTo(-r * 0.3 - len, yOff + k * 5);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawVfx(
    ev: FighterVfxEvent,
    worldToScreenX: (x: number) => number,
    worldToScreenY: (y: number) => number,
    pxPerUnit: number,
    tick: number,
  ): void {
    const ctx = this.ctx;
    const age = (tick - ev.createdTick) / Math.max(1, ev.lifeFrames);
    if (age < 0 || age >= 1) return;

    const sx = worldToScreenX(ev.x);
    const sy = worldToScreenY(ev.y);
    const alpha = Math.max(0, 1 - age);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = alpha;

    if (ev.kind === 'ground_bounce') {
      // Classic Street Fighter dojo floor slam dust puffs expanding left & right!
      const spread = (0.35 + age * 1.15) * pxPerUnit;
      const puffR = (0.26 + age * 0.24) * pxPerUnit;
      ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * spread, -puffR * 0.35, puffR * 1.2, puffR * 0.65, side * -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Flat shockwave ring on the wooden deck
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, spread * 1.25, spread * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (ev.kind === 'throw_tech') {
      // Crisp Street Fighter Throw Tech double shock-ring + gold/cyan sparks!
      const rad = (0.45 + age * 1.05) * pxPerUnit;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + age * 0.6;
        ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rad * 0.45, Math.sin(a) * rad * 0.45);
        ctx.lineTo(Math.cos(a) * rad * 1.18, Math.sin(a) * rad * 1.18);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (ev.kind === 'block') {
      // Classic Capcom hexagonal guard flash shield (golden glow on Perfect Block!)
      const isPerfect = ev.color === '#facc15';
      const rad = (isPerfect ? 0.54 + age * 0.56 : 0.42 + age * 0.38) * pxPerUnit;
      ctx.fillStyle = isPerfect ? 'rgba(250, 204, 21, 0.46)' : 'rgba(56, 189, 248, 0.42)';
      ctx.strokeStyle = isPerfect ? '#fef08a' : '#e0f2fe';
      ctx.lineWidth = isPerfect ? 5 : 4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Classic hand-drawn Capcom starburst impact flash!
    const baseR =
      ev.kind === 'super_flash' || ev.kind === 'ko'
        ? 1.15
        : ev.kind === 'heavy_hit' || ev.kind === 'clash'
          ? 0.72
          : 0.48;
    const outerR = baseR * (0.65 + age * 0.85) * pxPerUnit;
    const innerR = outerR * 0.36;
    const spikes = ev.kind === 'super_flash' ? 12 : 8;

    ctx.rotate(age * 0.9 + ev.id);
    ctx.fillStyle = ev.color;
    ctx.strokeStyle = '#110d1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (Math.PI * i) / spikes;
      const rr = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hot white center star
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  public render(state: FighterMatchState, dt: number, options?: { showHitboxes?: boolean }): void {
    if (this.disposed) return;

    const ctx = this.ctx;
    const reduced = this.reducedMotion.matches;
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);

    const [f0, f1] = state.fighters;
    const midX = (f0.x + f1.x) * 0.5;
    const sep = Math.abs(f1.x - f0.x);

    const targetCamX = Math.max(-2.6, Math.min(2.6, midX * 0.65));
    const targetZoom = state.superFreezeFrames > 0 && !reduced ? 1.13 : Math.max(0.95, Math.min(1.09, 1.14 - sep * 0.026));
    const smooth = Math.min(1, dt * 8);
    this.cameraX += (targetCamX - this.cameraX) * smooth;
    this.cameraZoom += (targetZoom - this.cameraZoom) * smooth;

    const shakeX = !reduced && state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 38 : 0;
    const shakeY = !reduced && state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 28 : 0;

    // 1. Background fill
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#120d26';
    ctx.fillRect(0, 0, w, h);

    // 2. Hand-Drawn Rooftop Dojo Stage with Dynamic 2D Fighting Camera Pan & Zoom!
    const stageOverscan = 1.18 * this.cameraZoom;
    if (this.stageImg) {
      const imgAspect = this.stageImg.width / Math.max(1, this.stageImg.height);
      let drawW = w * stageOverscan;
      let drawH = drawW / imgAspect;
      if (drawH < h * stageOverscan) {
        drawH = h * stageOverscan;
        drawW = drawH * imgAspect;
      }
      const panPx = -this.cameraX * (w * 0.032) * this.cameraZoom;
      const drawX = (w - drawW) * 0.5 + panPx + shakeX * 0.65;
      const drawY = (h - drawH) * 0.52 + shakeY * 0.65;
      ctx.drawImage(this.stageImg, drawX, drawY, drawW, drawH);
      const drawAtmosphere =
        this.arena === 'witchwood'
          ? drawWitchwoodAtmosphere
          : this.arena === 'furnace'
            ? drawFurnaceAtmosphere
            : this.arena === 'graveyard'
              ? drawGraveyardAtmosphere
              : this.arena === 'dread'
                ? drawDreadAtmosphere
                : drawRooftopAtmosphere;
      drawAtmosphere(ctx, drawX, drawY, drawW, drawH, state.tick, this.cameraX, reduced);
      // Add a crisp fighting-floor apron on panorama backdrops so fighters' feet look grounded!
      if (this.arena === 'furnace' || this.arena === 'graveyard' || this.arena === 'dread') {
        const floorTop = h * 0.81;
        const floorGrad = ctx.createLinearGradient(0, floorTop, 0, h);
        floorGrad.addColorStop(0, 'rgba(15, 23, 42, 0.0)');
        floorGrad.addColorStop(0.28, this.arena === 'furnace' ? 'rgba(42, 18, 12, 0.78)' : this.arena === 'graveyard' ? 'rgba(17, 32, 42, 0.76)' : 'rgba(24, 14, 48, 0.80)');
        floorGrad.addColorStop(1, 'rgba(10, 8, 22, 0.94)');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, floorTop, w, h - floorTop);
        ctx.strokeStyle = this.arena === 'furnace' ? 'rgba(251, 146, 60, 0.5)' : this.arena === 'graveyard' ? 'rgba(110, 231, 183, 0.4)' : 'rgba(192, 132, 252, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.86);
        ctx.lineTo(w, h * 0.86);
        ctx.stroke();
      }
    }

    // Dramatic Super-Freeze Comic Speedlines Overlay!
    if (state.superFreezeFrames > 0 && !reduced) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 24, 0.64)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 3;
      const cx = w * 0.5;
      const cy = h * 0.5;
      for (let i = 0; i < 28; i++) {
        const a = (Math.PI * 2 * i) / 28 + state.tick * 0.08;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140);
        ctx.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Coordinate mapping from fighterEngine meters -> 2D screen pixels aligned on Dojo wooden floor!
    const pxPerUnit = Math.min(w / 10.6, h / 5.5) * this.cameraZoom;
    const groundScreenY = h * 0.855 + shakeY;
    const worldToScreenX = (wx: number) => w * 0.5 + (wx - this.cameraX) * pxPerUnit + shakeX;
    const worldToScreenY = (wy: number) => groundScreenY - wy * pxPerUnit;

    let impact: FighterVfxEvent | undefined;
    for (const event of state.vfxEvents) {
      if (event.kind === 'ko' || (impact?.kind !== 'ko' && event.kind === 'heavy_hit' && event.isSuper)) impact = event;
    }
    const finish = getActiveSuperFinish(state);
    const finisher = finish?.slot !== undefined ? state.fighters[finish.slot] : undefined;
    const finishAge = finish ? (state.tick - finish.createdTick) / finish.lifeFrames : 0;
    let impactStrength = 0;
    if (finish?.finish && finisher) {
      impactStrength = drawSuperFinish(ctx, {
        id: finisher.fighterId, age: finishAge, hitX: worldToScreenX(finish.x), hitY: worldToScreenY(finish.y),
        sourceX: worldToScreenX(finish.finish.sourceX), groundY: groundScreenY, direction: finish.finish.direction,
        unit: pxPerUnit, width: w, height: h, reduced,
      });
    } else if (impact) {
      impactStrength = drawImpactLighting(ctx, impact, state.tick,
        worldToScreenX(impact.x), worldToScreenY(impact.y), groundScreenY, w, h, reduced);
    }
    const impactColor = finisher ? superFinishTint(finisher.fighterId) : impact?.color;

    // 3. Record Capcom-style Colored Afterimages during Specials / Dashes / Supers!
    if (state.tick !== this.lastGhostTick && state.hitstopFrames === 0 && state.superFreezeFrames === 0) {
      this.lastGhostTick = state.tick;
      for (const actor of state.fighters) {
        const wantsTrail =
          actor.state === 'dash_fwd' ||
          actor.state === 'dash_back' ||
          (actor.state === 'attack' &&
            (actor.currentMove === 'uppercut' || actor.currentMove === 'spinKick' || actor.currentMove === 'super'));
        if (wantsTrail && state.tick % 2 === 0) {
          this.ghosts.push({
            slot: actor.slot,
            x: actor.x,
            y: actor.y,
            facing: actor.facing,
            frame: selectSpriteFrame(actor, state.tick),
            color: actor.def.vfxPrimary,
            alpha: actor.currentMove === 'super' ? 0.62 : 0.45,
          });
        }
      }
      for (const g of this.ghosts) g.alpha -= 0.08;
      this.ghosts = this.ghosts.filter((g) => g.alpha > 0.04);
    }

    // Sprite scale calibrated so standing fighters match classic Street Fighter ~37% viewport height!
    const spriteDrawSize = pxPerUnit * 2.55;

    // 4. Ground Contact Shadows on the Wooden Dojo Deck
    for (const actor of state.fighters) {
      const sx = worldToScreenX(actor.x);
      const scale = Math.max(0.45, 1.0 - actor.y * 0.16) * fighterDrawScale(actor.fighterId);
      const rx = pxPerUnit * 0.66 * scale;
      const ry = pxPerUnit * 0.16 * scale;
      ctx.save();
      ctx.fillStyle = `rgba(10, 6, 20, ${Math.max(0.18, 0.48 - actor.y * 0.09)})`;
      ctx.beginPath();
      ctx.ellipse(sx, groundScreenY + 4, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Afterimage Ghost Trails
    for (const g of this.ghosts) {
      const atlas = this.atlases[g.slot];
      if (!atlas) continue;
      const rect = atlas.meta.frames[g.frame];
      if (!rect) continue;
      const sx = worldToScreenX(g.x);
      const sy = worldToScreenY(g.y);
      const ghostDrawSize = spriteDrawSize * fighterDrawScale(state.fighters[g.slot].fighterId);
      const footOffset = (1 - rect.footY / rect.h) * ghostDrawSize;
      this.drawTintedSprite(atlas, rect, g.color, sx, sy + footOffset, ghostDrawSize, ghostDrawSize, g.facing, g.alpha);
    }

    // 6. Draw Both 2D Hand-Drawn Fighters (attacker / thrower draws on top!)
    const p1OnTop = state.fighters[0].state === 'attack' || state.fighters[0].state === 'throwing';
    const drawOrder = p1OnTop ? [1, 0] : [0, 1];
    for (const idx of drawOrder) {
      const actor = state.fighters[idx];
      const atlas = this.atlases[idx];
      if (!atlas) continue;

      const finishing = finisher === actor && !reduced;
      const frameName = finishing ? superFinishPose(actor.fighterId, finishAge) : selectSpriteFrame(actor, state.tick);
      const rect = atlas.meta.frames[frameName] ?? atlas.meta.frames.idle_1;

      const sx = worldToScreenX(actor.x);
      const sy = worldToScreenY(actor.y);
      const drawScale = fighterDrawScale(actor.fighterId);
      const actorDrawSize = spriteDrawSize * drawScale;
      const footOffset = (1 - rect.footY / rect.h) * actorDrawSize;

      // Subtle springy arcade squash/stretch on idle breathing & landing!
      let sxScale = 1.0;
      let syScale = 1.0;
      if (actor.state === 'idle') {
        const breath = Math.sin(state.tick * (actor.fighterId === 'xgod' ? 0.18 : 0.12));
        sxScale = 1.0 - breath * 0.018;
        syScale = 1.0 + breath * 0.022;
      }

      const dw = actorDrawSize * sxScale;
      const dh = actorDrawSize * syScale;
      const anchorY = sy + footOffset;

      // Special fiery / electric aura behind fighter during Uppercut / SpinKick / Super / Blanka Electric Thunder!
      const isBlankaShock =
        actor.fighterId === 'barrett' &&
        actor.state === 'attack' &&
        (actor.currentMove === 'fireball' || actor.currentMove === 'super');
      if (
        actor.state === 'attack' &&
        (actor.currentMove === 'uppercut' || actor.currentMove === 'spinKick' || actor.currentMove === 'super' || isBlankaShock)
      ) {
        ctx.save();
        const auraR = pxPerUnit * (actor.currentMove === 'super' || isBlankaShock ? 1.45 : 0.95) * drawScale;
        const auraY = sy - pxPerUnit * 0.9 * drawScale;
        const auraGrad = ctx.createRadialGradient(sx, auraY, auraR * 0.12, sx, auraY, auraR);
        auraGrad.addColorStop(0, actor.def.vfxPrimary);
        auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = isBlankaShock ? 0.58 : 0.45;
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(sx, auraY, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw crisp hand-drawn 2D sprite (apply Street Fighter P2 alternate palette on mirror matches!)
      const isMirrorP2 = actor.slot === 1 && state.fighters[0].fighterId === state.fighters[1].fighterId;
      ctx.save();
      ctx.translate(sx, anchorY);
      const facing = finishing ? finish?.finish?.direction ?? actor.facing : actor.facing;
      ctx.scale(facing, 1);
      if (isMirrorP2 && 'filter' in ctx) {
        ctx.filter = 'hue-rotate(155deg) saturate(1.12)';
      }
      ctx.drawImage(atlas.img, rect.x, rect.y, rect.w, rect.h, -dw * 0.5, -dh, dw, dh);
      ctx.restore();

      // Active Guard Shield Barrier when holding Block (Shift / Q / LT) or blocking an attack!
      if (actor.isManualGuarding || actor.state === 'block') {
        const crouchGuard = actor.state === 'crouch' || (actor.isManualGuarding && actor.lastInput.down);
        const shieldX = sx + actor.facing * pxPerUnit * (0.56 * drawScale);
        const shieldY = sy - pxPerUnit * ((crouchGuard ? 0.62 : 0.96) * drawScale);
        const rx = pxPerUnit * (0.2 * drawScale);
        const ry = pxPerUnit * ((crouchGuard ? 0.52 : 0.72) * drawScale);
        ctx.save();
        ctx.translate(shieldX, shieldY);
        ctx.fillStyle = actor.state === 'block' ? 'rgba(125, 211, 252, 0.34)' : 'rgba(56, 189, 248, 0.22)';
        ctx.strokeStyle = actor.state === 'block' ? '#e0f2fe' : 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = actor.state === 'block' ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.48, Math.PI * 0.48, actor.facing === -1);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.85, ry * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle air-recovery shimmer when juggle-locked so players see knockdown protection clearly!
      if (actor.state === 'knockdown' && actor.juggleLocked && actor.y > 0.1) {
        ctx.save();
        const ringY = sy - pxPerUnit * 0.75 * drawScale;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(sx, ringY, pxPerUnit * 0.62 * drawScale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle overhead P1 / P2 marker during mirror matches so cross-ups stay 100% readable!
      if (state.fighters[0].fighterId === state.fighters[1].fighterId && actor.state !== 'ko') {
        const tagY = sy - pxPerUnit * (1.88 * drawScale) - 10;
        const tagColor = actor.slot === 0 ? '#a3e635' : '#38bdf8';
        const tagLabel = actor.slot === 0 ? 'P1' : state.mode === '2p_local' ? 'P2' : 'CPU';
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = tagColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx - 18, tagY - 18, 36, 17, 6);
        ctx.fill();
        ctx.stroke();
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = tagColor;
        ctx.fillText(tagLabel, sx, tagY - 9);
        // Little downward pointer triangle
        ctx.beginPath();
        ctx.moveTo(sx - 5, tagY);
        ctx.lineTo(sx + 5, tagY);
        ctx.lineTo(sx, tagY + 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Blanka-style crackling Electric Thunder lightning bolts around Barrett!
      if (isBlankaShock && actor.stateFrame >= 4) {
        ctx.save();
        const cx = sx;
        const cy = sy - pxPerUnit * 0.88;
        const ringR = pxPerUnit * (actor.currentMove === 'super' ? 1.32 : 1.18);
        const bolts = actor.currentMove === 'super' ? 10 : 8;
        for (let b = 0; b < bolts; b++) {
          const baseAngle = (Math.PI * 2 * b) / bolts + state.tick * 0.28;
          const jitter = Math.sin(state.tick * 1.9 + b * 3.1) * 0.25;
          const a = baseAngle + jitter;
          const midR = ringR * 0.62;
          const midA = a + ((b % 2 === 0 ? 1 : -1) * 0.22);
          const x0 = cx + Math.cos(a) * (ringR * 0.28);
          const y0 = cy + Math.sin(a) * (ringR * 0.28);
          const x1 = cx + Math.cos(midA) * midR;
          const y1 = cy + Math.sin(midA) * midR;
          const x2 = cx + Math.cos(a - jitter * 0.5) * ringR;
          const y2 = cy + Math.sin(a - jitter * 0.5) * ringR;

          ctx.strokeStyle = b % 2 === 0 ? '#38bdf8' : '#fde047';
          ctx.lineWidth = b % 2 === 0 ? 5 : 3.5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (impact?.kind === 'ko' && impactColor && Math.abs(actor.x - impact.x) < 2.5) {
        const falloff = 1 - Math.abs(actor.x - impact.x) / 2.5;
        this.drawTintedSprite(atlas, rect, impactColor, sx, anchorY, dw, dh, facing,
          impactStrength * falloff * (reduced ? .12 : .28));
      }
      // The regular hit timer stops at K.O.; use the impact age to fade the defeated fighter's flash.
      const flashFrames = actor.state === 'ko'
        ? Math.min(actor.flashFrames, impact?.kind === 'ko' ? 10 - (state.tick - impact.createdTick) : 0)
        : actor.flashFrames;
      if (flashFrames > 0) {
        this.drawTintedSprite(
          atlas,
          rect,
          '#ffffff',
          sx,
          anchorY,
          dw,
          dh,
          facing,
          Math.min(reduced ? 0.24 : 0.68, flashFrames * 0.09),
        );
      }
    }

    // 7. Draw Hadouken / Plasma / Super Projectiles
    for (const proj of state.projectiles) {
      this.drawProjectile(proj, worldToScreenX, worldToScreenY, pxPerUnit, state.tick);
    }

    // 8. Draw Hit-Sparks, Block Shields, Clashes & KO Bursts
    for (const ev of state.vfxEvents) {
      if (finish && (ev === finish || (ev.kind === 'heavy_hit' && ev.isSuper && ev.slot === finish.slot && ev.createdTick === finish.createdTick))) continue;
      this.drawVfx(ev, worldToScreenX, worldToScreenY, pxPerUnit, state.tick);
    }

    // 9. Optional Training Mode Hitbox / Hurtbox Frame-Data Viewer!
    if (options?.showHitboxes) {
      ctx.save();
      const drawWorldBox = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        fill: string,
        stroke: string,
        tag?: string,
      ) => {
        const sx1 = worldToScreenX(x1);
        const sx2 = worldToScreenX(x2);
        const syTop = worldToScreenY(y2);
        const syBot = worldToScreenY(y1);
        const bw = sx2 - sx1;
        const bh = syBot - syTop;
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.fillRect(sx1, syTop, bw, bh);
        ctx.strokeRect(sx1, syTop, bw, bh);
        if (tag) {
          ctx.font = 'bold 11px monospace';
          ctx.fillStyle = stroke;
          ctx.fillText(tag, sx1 + 4, syTop + 13);
        }
      };

      for (const actor of state.fighters) {
        const hurt = getHurtbox(actor);
        const isInvuln = actor.invulnFrames > 0;
        drawWorldBox(
          hurt.x1,
          hurt.y1,
          hurt.x2,
          hurt.y2,
          isInvuln ? 'rgba(255, 255, 255, 0.22)' : 'rgba(34, 197, 94, 0.18)',
          isInvuln ? '#f8fafc' : '#4ade80',
          isInvuln ? 'INVULN' : `P${actor.slot + 1} HURT`,
        );

        // Active melee hitbox
        if (actor.state === 'attack' && actor.currentMove) {
          const move = actor.def.moves[actor.currentMove];
          if (
            !move.projectile &&
            actor.stateFrame >= move.startupFrames &&
            actor.stateFrame <= move.startupFrames + move.activeFrames
          ) {
            const hit = getActiveHitbox(actor, move);
            drawWorldBox(
              hit.x1,
              hit.y1,
              hit.x2,
              hit.y2,
              'rgba(239, 68, 68, 0.28)',
              '#f87171',
              'HIT',
            );
          }
        }

        // Throw grab box visualization
        if (actor.state === 'throwing' || (actor.state === 'throw_whiff' && actor.stateFrame <= 5)) {
          const tx1 = actor.facing === 1 ? actor.x : actor.x - 1.38;
          const tx2 = actor.facing === 1 ? actor.x + 1.38 : actor.x;
          drawWorldBox(
            tx1,
            actor.y + 0.35,
            tx2,
            actor.y + 1.45,
            'rgba(217, 70, 239, 0.24)',
            '#e879f9',
            'THROW',
          );
        }

        // White foot-anchor crosshair
        const fx = worldToScreenX(actor.x);
        const fy = worldToScreenY(actor.y);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx - 7, fy);
        ctx.lineTo(fx + 7, fy);
        ctx.moveTo(fx, fy - 7);
        ctx.lineTo(fx, fy + 7);
        ctx.stroke();
      }

      for (const proj of state.projectiles) {
        drawWorldBox(
          proj.x - proj.radius,
          proj.y - proj.radius,
          proj.x + proj.radius,
          proj.y + proj.radius,
          'rgba(245, 158, 11, 0.28)',
          '#fbbf24',
          'PROJ',
        );
      }
      ctx.restore();
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
