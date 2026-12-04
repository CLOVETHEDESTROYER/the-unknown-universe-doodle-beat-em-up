import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { FighterActor, FighterMatchState } from './fighterEngine';
import type { FighterClipName, FighterId } from './fighterRoster';
import { getFighterDef } from './fighterRoster';

const LOOPING_CLIPS = new Set<FighterClipName>([
  'Idle',
  'WalkForward',
  'WalkBack',
  'Crouch',
  'Jump',
  'Block',
  'SpinKick',
  'Victory',
]);

interface FighterRigInstance {
  slot: 0 | 1;
  fighterId: FighterId;
  root: THREE.Group;
  modelRoot: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  activeClip: string;
  lastClipVersion: number;
  shadowMesh: THREE.Mesh;
  auraGroup: THREE.Group;
  hitMeshes: THREE.Mesh[];
  loaded: boolean;
}

const gltfCache = new Map<string, Promise<GLTF>>();

function makeComicToonGradient(): THREE.DataTexture {
  // Crisp 3-band 2D-anime cel-shading ramp (rich comic shadow -> clean midtone -> bright highlight)
  const data = new Uint8Array([
    132, 132, 132, 255,
    218, 218, 218, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const COMIC_TOON_GRADIENT = makeComicToonGradient();

function toComicMaterial(src: THREE.Material): THREE.Material {
  if (!(src instanceof THREE.MeshStandardMaterial)) return src.clone();
  // Keep ink outlines (very dark unlit shells) crisp flat unlit ink!
  const isInkOutline = src.name.toLowerCase().includes('inkoutline');
  if (isInkOutline) {
    return new THREE.MeshBasicMaterial({
      color: src.color.clone(),
      side: src.side,
    });
  }
  // Keep glowing emissive cores/plasma bright and vibrant!
  const hasStrongGlow = src.emissiveIntensity > 1.2 && src.emissive.getHex() !== 0x000000;
  if (hasStrongGlow) {
    return src.clone();
  }
  const toon = new THREE.MeshToonMaterial({
    color: src.color.clone(),
    map: src.map,
    emissive: src.emissive.clone(),
    emissiveIntensity: src.emissiveIntensity,
    transparent: src.transparent,
    opacity: src.opacity,
    alphaTest: src.alphaTest,
    side: src.side,
    gradientMap: COMIC_TOON_GRADIENT,
  });
  toon.name = src.name;
  return toon;
}

function loadCachedGltf(loader: GLTFLoader, url: string): Promise<GLTF> {
  let cached = gltfCache.get(url);
  if (!cached) {
    cached = new Promise<GLTF>((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
    gltfCache.set(url, cached);
  }
  return cached;
}

function makeFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Comic Rooftop Dojo wooden/stone deck tiles
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#3a2d4f');
  grad.addColorStop(0.5, '#4b3b64');
  grad.addColorStop(1, '#2b203d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Hand-inked dojo floorboards & stone grid lines
  ctx.strokeStyle = 'rgba(18, 12, 30, 0.55)';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Painted bright yellow/amber fighting arena boundary stripes
  ctx.fillStyle = '#facc15';
  ctx.fillRect(48, 36, 928, 18);
  ctx.fillRect(48, 458, 928, 18);
  ctx.fillStyle = '#14101f';
  for (let x = 56; x < 968; x += 48) {
    ctx.fillRect(x, 36, 18, 18);
    ctx.fillRect(x, 458, 18, 18);
  }

  // Center VS Arena Medallion
  ctx.save();
  ctx.translate(512, 256);
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-64, -64);
  ctx.lineTo(64, 64);
  ctx.moveTo(64, -64);
  ctx.lineTo(-64, 64);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Vibrant Street Fighter sunset-twilight comic sky
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#0f172a');
  sky.addColorStop(0.32, '#312e81');
  sky.addColorStop(0.62, '#9d174d');
  sky.addColorStop(0.84, '#f97316');
  sky.addColorStop(1, '#fde047');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 640);

  // Giant comic sunset sun with crisp ink ring
  ctx.save();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(640, 395, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  // Comic speed clouds
  ctx.fillStyle = 'rgba(255, 224, 178, 0.28)';
  for (let i = 0; i < 6; i++) {
    const cx = 140 + i * 210;
    const cy = 120 + (i % 3) * 48;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 110, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far city & dojo rooftop silhouettes with warm lit windows
  const buildings = [
    { x: 0, w: 120, h: 240 },
    { x: 110, w: 96, h: 310 },
    { x: 200, w: 135, h: 215 },
    { x: 330, w: 92, h: 275 },
    { x: 425, w: 110, h: 175 },
    { x: 750, w: 115, h: 190 },
    { x: 865, w: 98, h: 285 },
    { x: 960, w: 138, h: 225 },
    { x: 1095, w: 92, h: 320 },
    { x: 1185, w: 105, h: 255 },
  ];
  for (const b of buildings) {
    ctx.fillStyle = '#1a1430';
    ctx.fillRect(b.x, 640 - b.h, b.w, b.h);
    ctx.strokeStyle = '#090612';
    ctx.lineWidth = 4;
    ctx.strokeRect(b.x, 640 - b.h, b.w, b.h);
    // Warm lit windows
    ctx.fillStyle = '#fde047';
    for (let wy = 640 - b.h + 22; wy < 580; wy += 32) {
      for (let wx = b.x + 16; wx < b.x + b.w - 22; wx += 26) {
        if ((wx * 3 + wy) % 5 !== 0) {
          ctx.fillRect(wx, wy, 12, 16);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FighterStageScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private loader: GLTFLoader;
  private rigs: [FighterRigInstance | null, FighterRigInstance | null] = [null, null];
  private projectileMeshes = new Map<number, THREE.Group>();
  private vfxMeshes = new Map<number, THREE.Group>();
  private superOverlayLight: THREE.PointLight;
  private ambientLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private disposed = false;
  private cameraX = 0;
  private cameraY = 1.65;
  private cameraZ = 7.6;

  constructor(container: HTMLElement) {
    this.container = container;
    this.loader = new GLTFLoader();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#131126');

    const w = Math.max(320, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 120);
    this.camera.position.set(0, 1.65, 7.6);
    this.camera.lookAt(0, 1.05, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    // 3-Point Arcade Hero Lighting
    this.ambientLight = new THREE.HemisphereLight('#e0f2fe', '#3b2454', 1.15);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight('#fff5e0', 2.2);
    this.keyLight.position.set(4.5, 9.5, 6.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 26;
    this.keyLight.shadow.camera.left = -10;
    this.keyLight.shadow.camera.right = 10;
    this.keyLight.shadow.camera.top = 7;
    this.keyLight.shadow.camera.bottom = -4;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight('#7dd3fc', 1.25);
    rimLight.position.set(-5.5, 5.0, -5.5);
    this.scene.add(rimLight);

    const warmBackFill = new THREE.DirectionalLight('#fb923c', 0.9);
    warmBackFill.position.set(0, 3.2, -7.5);
    this.scene.add(warmBackFill);

    this.superOverlayLight = new THREE.PointLight('#ffffff', 0, 16);
    this.superOverlayLight.position.set(0, 2.2, 2.5);
    this.scene.add(this.superOverlayLight);

    this.buildArenaEnvironment();
  }

  private buildArenaEnvironment(): void {
    // 1. Stylized Sunset Dojo Sky Backdrop
    const backdropGeo = new THREE.PlaneGeometry(34, 17);
    const backdropMat = new THREE.MeshBasicMaterial({ map: makeBackdropTexture() });
    const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
    backdrop.position.set(0, 5.2, -9.2);
    this.scene.add(backdrop);

    // 2. Elevated Rooftop Fighting Deck
    const floorGeo = new THREE.BoxGeometry(17.2, 0.55, 5.4);
    const floorTex = makeFloorTexture();
    const floorSideMat = new THREE.MeshStandardMaterial({ color: '#1e1633', roughness: 0.78 });
    const floorTopMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.08 });
    const floor = new THREE.Mesh(floorGeo, [
      floorSideMat,
      floorSideMat,
      floorTopMat,
      floorSideMat,
      floorSideMat,
      floorSideMat,
    ]);
    floor.position.set(0, -0.275, 0);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Front concrete rooftop ledge trim
    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(17.5, 0.16, 0.24),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45 }),
    );
    ledge.position.set(0, -0.02, 2.7);
    this.scene.add(ledge);

    // Rear dojo railing & glowing festival lanterns!
    const postMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 });
    const darkWood = new THREE.MeshStandardMaterial({ color: '#1f1630', roughness: 0.7 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });

    const railBeam = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.14, 0.14), darkWood);
    railBeam.position.set(0, 1.05, -2.55);
    this.scene.add(railBeam);

    for (let x = -7.2; x <= 7.21; x += 2.4) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.18), darkWood);
      post.position.set(x, 0.62, -2.55);
      this.scene.add(post);
    }

    // Iconic crimson dojo corner pillars with glowing lanterns framing the fight stage!
    for (const side of [-1, 1]) {
      const px = side * 7.25;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.6, 12), postMat);
      pillar.position.set(px, 1.8, -2.15);
      pillar.castShadow = true;
      this.scene.add(pillar);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.65), darkWood);
      cap.position.set(px, 3.62, -2.15);
      this.scene.add(cap);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), lanternMat);
      lantern.scale.set(0.85, 1.25, 0.85);
      lantern.position.set(px - side * 0.42, 3.1, -2.05);
      this.scene.add(lantern);
    }
  }

  public async loadFighters(p1Id: FighterId, p2Id: FighterId): Promise<void> {
    // Clear existing rigs if switching characters
    for (let i = 0; i < 2; i++) {
      const existing = this.rigs[i];
      if (existing) {
        this.scene.remove(existing.root);
        this.scene.remove(existing.shadowMesh);
        this.rigs[i] = null;
      }
    }

    const ids: [FighterId, FighterId] = [p1Id, p2Id];
    await Promise.all(
      ids.map(async (fighterId, idx) => {
        const slot = idx as 0 | 1;
        const def = getFighterDef(fighterId);
        const gltf = await loadCachedGltf(this.loader, def.modelUrl);
        if (this.disposed) return;

        const cloned = SkeletonUtils.clone(gltf.scene);
        const hitMeshes: THREE.Mesh[] = [];
        cloned.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = false;
            // Convert character materials to crisp 3-band 2D-anime cel shading (per fighter instance!)
            if (Array.isArray(obj.material)) {
              obj.material = obj.material.map((m) => toComicMaterial(m));
            } else if (obj.material) {
              obj.material = toComicMaterial(obj.material);
            }
            hitMeshes.push(obj);
          }
        });

        const root = new THREE.Group();
        cloned.scale.setScalar(def.modelScale);
        root.add(cloned);

        // Special-move energy aura rings (hidden until Uppercut / SpinKick / Super!)
        const auraGroup = new THREE.Group();
        const auraMat = new THREE.MeshBasicMaterial({
          color: def.vfxPrimary,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
        });
        for (let r = 0; r < 3; r++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55 + r * 0.12, 0.055, 8, 22), auraMat);
          ring.rotation.x = Math.PI * 0.5;
          ring.position.y = 0.45 + r * 0.45;
          auraGroup.add(ring);
        }
        auraGroup.visible = false;
        root.add(auraGroup);

        this.scene.add(root);

        // Ground contact shadow disc
        const shadowMesh = new THREE.Mesh(
          new THREE.CircleGeometry(0.58, 24),
          new THREE.MeshBasicMaterial({
            color: '#090612',
            transparent: true,
            opacity: 0.48,
            depthWrite: false,
          }),
        );
        shadowMesh.rotation.x = -Math.PI * 0.5;
        shadowMesh.position.set(slot === 0 ? -2.3 : 2.3, 0.012, 0);
        this.scene.add(shadowMesh);

        const mixer = new THREE.AnimationMixer(cloned);
        const actions = new Map<string, THREE.AnimationAction>();
        for (const clip of gltf.animations) {
          const action = mixer.clipAction(clip);
          if (LOOPING_CLIPS.has(clip.name as FighterClipName)) {
            action.setLoop(THREE.LoopRepeat, Infinity);
          } else {
            action.setLoop(THREE.LoopOnce, 1);
            action.clampWhenFinished = true;
          }
          actions.set(clip.name, action);
        }

        const idle = actions.get('Idle');
        if (idle) {
          idle.reset().play();
        }

        this.rigs[slot] = {
          slot,
          fighterId,
          root,
          modelRoot: cloned,
          mixer,
          actions,
          activeClip: 'Idle',
          lastClipVersion: 0,
          shadowMesh,
          auraGroup,
          hitMeshes,
          loaded: true,
        };
      }),
    );
  }

  public areModelsLoaded(): boolean {
    return Boolean(this.rigs[0]?.loaded && this.rigs[1]?.loaded);
  }

  public getLoadedClipCounts(): [number, number] {
    return [this.rigs[0]?.actions.size ?? 0, this.rigs[1]?.actions.size ?? 0];
  }

  public resize(): void {
    if (this.disposed) return;
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private syncRigToActor(rig: FighterRigInstance, actor: FighterActor, dt: number, pausedAnim: boolean): void {
    rig.root.position.set(actor.x, actor.y, 0);

    // Classic Street Fighter 2.5D 3/4 side facing!
    // Blender -Y becomes Three.js +Z, so +/-0.37*PI points right/left while showing face & chest emblem!
    const targetRotY = actor.facing === 1 ? Math.PI * 0.37 : -Math.PI * 0.37;
    rig.modelRoot.rotation.y += (targetRotY - rig.modelRoot.rotation.y) * Math.min(1, dt * 18);

    // Contact shadow follows fighter X and shrinks cleanly with altitude
    rig.shadowMesh.position.set(actor.x, 0.012, 0);
    const shadowScale = Math.max(0.45, 1.0 - actor.y * 0.16);
    rig.shadowMesh.scale.set(shadowScale, shadowScale, 1);
    (rig.shadowMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0.18, 0.48 - actor.y * 0.09);

    // Switch animation clip when simulation changes state/move
    if (actor.clipVersion !== rig.lastClipVersion) {
      rig.lastClipVersion = actor.clipVersion;
      const nextAction = rig.actions.get(actor.clip) ?? rig.actions.get('Idle');
      const prevAction = rig.actions.get(rig.activeClip);
      if (nextAction) {
        if (prevAction && prevAction !== nextAction) {
          prevAction.fadeOut(0.06);
        }
        nextAction.reset();
        // Match punchy arcade animation playback speed!
        if (actor.clip === 'SpinKick') nextAction.timeScale = 1.75;
        else if (actor.clip === 'LightPunch') nextAction.timeScale = 1.5;
        else if (actor.clip === 'Uppercut') nextAction.timeScale = 1.15;
        else nextAction.timeScale = 1.05;
        nextAction.fadeIn(0.05).play();
        rig.activeClip = actor.clip;
      }
    }

    if (!pausedAnim) {
      rig.mixer.update(dt);
    }

    // Special Move Fiery / Electric Aura!
    const showAura =
      actor.state === 'attack' &&
      (actor.currentMove === 'uppercut' || actor.currentMove === 'spinKick' || actor.currentMove === 'super');
    rig.auraGroup.visible = showAura;
    if (showAura) {
      rig.auraGroup.rotation.y += dt * 11;
      const pulse = actor.currentMove === 'super' ? 1.45 + Math.sin(performance.now() * 0.03) * 0.2 : 1.05;
      rig.auraGroup.scale.setScalar(pulse);
    }

    // Crisp subtle white hit-flash feedback when struck (supports MeshToonMaterial & MeshStandardMaterial!)
    const flash = actor.flashFrames > 0;
    for (const mesh of rig.hitMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshToonMaterial || m instanceof THREE.MeshStandardMaterial) {
          if (flash) {
            m.emissive.set('#ffffff');
            m.emissiveIntensity = 0.42;
          } else if (m.emissiveIntensity === 0.42 && m.emissive.getHex() === 0xffffff) {
            m.emissive.set('#000000');
            m.emissiveIntensity = 0;
          }
        }
      }
    }
  }

  private syncProjectiles(state: FighterMatchState, dt: number): void {
    const activeIds = new Set<number>();
    for (const p of state.projectiles) {
      activeIds.add(p.id);
      let grp = this.projectileMeshes.get(p.id);
      if (!grp) {
        grp = new THREE.Group();
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(p.radius * 0.62, 16, 12),
          new THREE.MeshBasicMaterial({ color: p.coreColor }),
        );
        const shell = new THREE.Mesh(
          new THREE.SphereGeometry(p.radius, 18, 14),
          new THREE.MeshBasicMaterial({
            color: p.color,
            transparent: true,
            opacity: 0.72,
          }),
        );
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(p.radius * 1.15, p.radius * 0.14, 8, 20),
          new THREE.MeshBasicMaterial({ color: p.color }),
        );
        const tail = new THREE.Mesh(
          new THREE.ConeGeometry(p.radius * 0.72, p.radius * 2.4, 12),
          new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.52 }),
        );
        tail.rotation.z = p.vx >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        tail.position.x = p.vx >= 0 ? -p.radius * 1.15 : p.radius * 1.15;

        const glow = new THREE.PointLight(p.color, p.isSuper ? 5 : 2.5, p.isSuper ? 6 : 3.5);
        grp.add(core, shell, ring, tail, glow);
        this.scene.add(grp);
        this.projectileMeshes.set(p.id, grp);
      }
      grp.position.set(p.x, p.y, 0.1);
      grp.children[2].rotation.x += dt * 10;
      grp.children[2].rotation.y += dt * 12;
      const pulse = 1 + Math.sin(state.tick * 0.55) * 0.08;
      grp.scale.setScalar(pulse);
    }

    for (const [id, grp] of this.projectileMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(grp);
        this.projectileMeshes.delete(id);
      }
    }
  }

  private syncVfx(state: FighterMatchState): void {
    const activeIds = new Set<number>();
    for (const ev of state.vfxEvents) {
      activeIds.add(ev.id);
      let grp = this.vfxMeshes.get(ev.id);
      if (!grp) {
        grp = new THREE.Group();
        if (ev.kind === 'block') {
          const shield = new THREE.Mesh(
            new THREE.CircleGeometry(0.55, 6),
            new THREE.MeshBasicMaterial({
              color: '#38bdf8',
              transparent: true,
              opacity: 0.75,
              side: THREE.DoubleSide,
            }),
          );
          const rim = new THREE.Mesh(
            new THREE.RingGeometry(0.52, 0.62, 6),
            new THREE.MeshBasicMaterial({ color: '#e0f2fe', side: THREE.DoubleSide }),
          );
          grp.add(shield, rim);
        } else {
          // Sleek starburst comic impact spark!
          const radius = ev.kind === 'super_flash' || ev.kind === 'ko' ? 0.82 : ev.kind === 'heavy_hit' ? 0.44 : 0.32;
          const burst = new THREE.Mesh(
            new THREE.OctahedronGeometry(radius, 0),
            new THREE.MeshBasicMaterial({ color: ev.color, transparent: true, opacity: 0.85 }),
          );
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(radius * 0.88, radius * 1.12, 16),
            new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
          );
          grp.add(burst, ring);
        }
        grp.position.set(ev.x, ev.y, 0.35);
        this.scene.add(grp);
        this.vfxMeshes.set(ev.id, grp);
      }
      const age = (state.tick - ev.createdTick) / Math.max(1, ev.lifeFrames);
      const scale = 0.65 + age * 1.15;
      grp.scale.setScalar(scale);
      grp.rotation.z = age * 2.2;
      grp.traverse((c) => {
        if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshBasicMaterial) {
          c.material.opacity = Math.max(0, 1 - age);
        }
      });
    }

    for (const [id, grp] of this.vfxMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(grp);
        this.vfxMeshes.delete(id);
      }
    }
  }

  public render(state: FighterMatchState, dt: number): void {
    if (this.disposed) return;

    const pausedAnim = state.hitstopFrames > 0 || state.superFreezeFrames > 0;
    for (let i = 0; i < 2; i++) {
      const rig = this.rigs[i];
      if (rig) {
        this.syncRigToActor(rig, state.fighters[i], dt, pausedAnim);
      }
    }

    this.syncProjectiles(state, dt);
    this.syncVfx(state);

    // Super-Freeze dramatic lighting flash!
    if (state.superFreezeFrames > 0) {
      this.superOverlayLight.intensity = 9.0;
      this.keyLight.intensity = 0.7;
      this.ambientLight.intensity = 0.45;
    } else {
      this.superOverlayLight.intensity = 0;
      this.keyLight.intensity = 2.2;
      this.ambientLight.intensity = 1.15;
    }

    // Dynamic 2.5D Street Fighter camera framing both fighters cleanly!
    const [f0, f1] = state.fighters;
    const midX = (f0.x + f1.x) * 0.5;
    const maxY = Math.max(f0.y, f1.y);
    const sep = Math.abs(f1.x - f0.x);

    const targetX = Math.max(-3.6, Math.min(3.6, midX));
    const targetY = 1.48 + maxY * 0.35;
    const targetZ = Math.max(6.8, Math.min(10.2, 5.4 + sep * 0.62));

    const smooth = Math.min(1, dt * 8);
    this.cameraX += (targetX - this.cameraX) * smooth;
    this.cameraY += (targetY - this.cameraY) * smooth;
    this.cameraZ += (targetZ - this.cameraZ) * smooth;

    const shakeX = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake : 0;
    const shakeY = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake : 0;

    this.camera.position.set(this.cameraX + shakeX, this.cameraY + shakeY, this.cameraZ);
    this.camera.lookAt(this.cameraX, 1.05 + maxY * 0.24, 0);

    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.disposed = true;
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
