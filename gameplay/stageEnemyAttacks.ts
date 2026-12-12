import Phaser from 'phaser';
import { UNIQUE_ENEMIES, type StageEnemyKind } from './uniqueEnemies';

type Enemy = Phaser.Physics.Arcade.Sprite;
type Shot = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
type Zone = { x: number; y: number; w: number; h: number };
type SpawnZone = (zone: Zone, damage: number, duration: number, delay: number) => void;

function limitToPatrol(enemy: Enemy, x: number) {
  return Phaser.Math.Clamp(x, Number(enemy.getData('left')), Number(enemy.getData('right')));
}

/** Lock both the warning and hit area to the same coordinates before the attack begins. */
export function markStageAttack(enemy: Enemy, kind: StageEnemyKind, art: Phaser.GameObjects.Graphics, floorAt: (x: number) => number | null) {
  const body = enemy.body as Phaser.Physics.Arcade.Body;
  const floor = body.bottom;
  const direction = Number(enemy.getData('attackDirection'));
  const target = Number(enemy.getData('targetX'));
  const color = UNIQUE_ENEMIES[kind].color;
  if (kind === 'pallbearer') {
    const end = limitToPatrol(enemy, enemy.x + direction * 310);
    enemy.setData('stageChargeEnd', end);
    art.lineStyle(3, color, .94).lineBetween(enemy.x, floor - 10, end, floor - 10)
      .lineBetween(end, floor - 10, end - direction * 16, floor - 23)
      .lineBetween(end, floor - 10, end - direction * 16, floor - 1);
    return;
  }

  let zone: Zone;
  if (kind === 'hallmonitor' || kind === 'slagvent') {
    const reach = kind === 'hallmonitor' ? 140 : 245;
    const mid = kind === 'hallmonitor' ? 23 : 90;
    zone = {x: body.center.x + direction * (24 + reach / 2), y: floor - mid, w: reach, h: kind === 'hallmonitor' ? 24 : 28};
    art.fillStyle(color, .14).fillRect(zone.x - zone.w / 2, zone.y - zone.h / 2, zone.w, zone.h)
      .lineStyle(2, color, .85).strokeRect(zone.x - zone.w / 2, zone.y - zone.h / 2, zone.w, zone.h);
  } else {
    const targetFloor = floorAt(target);
    const landing = kind === 'sporecap' && targetFloor !== null && Math.abs(targetFloor - floor) < 6
      ? target : limitToPatrol(enemy, target + (kind === 'phasejackal' ? direction * 84 : 0));
    zone = {x: landing, y: floor - 28, w: kind === 'sporecap' ? 132 : 156, h: 54};
    art.fillStyle(color, .14).fillEllipse(zone.x, floor - 5, zone.w, 16)
      .lineStyle(3, color, .92).strokeEllipse(zone.x, floor - 5, zone.w, 16);
    if (kind === 'phasejackal') art.lineBetween(zone.x - 12, floor - 23, zone.x + 12, floor - 49)
      .lineBetween(zone.x + 12, floor - 23, zone.x - 12, floor - 49);
  }
  enemy.setData('stageAttackZone', zone);
}

export function launchStageAttack(enemy: Enemy, kind: StageEnemyKind, spawn: SpawnZone) {
  if (kind === 'pallbearer') return;
  const zone = enemy.getData('stageAttackZone') as Zone;
  if (kind === 'phasejackal') {
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    body.reset(zone.x, enemy.y);
    enemy.setFlipX(Number(enemy.getData('targetX')) > zone.x);
    spawn(zone, 11, 220, 0);
  } else if (kind === 'sporecap') {
    spawn(zone, 10, 1350, 240);
  } else {
    spawn(zone, kind === 'slagvent' ? 13 : 9, kind === 'slagvent' ? 435 : 165, 0);
  }
}

export function updatePallbearerCharge(enemy: Enemy, elapsed: number, delta: number) {
  const end = Number(enemy.getData('stageChargeEnd'));
  const distance = end - enemy.x;
  if (elapsed < 70 || Math.abs(distance) < 2 || elapsed > 550) {
    enemy.setVelocityX(0);
    return;
  }
  const direction = Number(enemy.getData('attackDirection'));
  // Keep the rush inside the same platform even on a frame that reaches the end of the lane.
  enemy.setVelocityX(direction * Math.min(650, Math.max(0, distance * direction) / Math.max(.016, delta / 1000)));
}

export function fitStageZone(shot: Shot, zone: Zone, delay: number, now: number) {
  shot.setDisplaySize(zone.w, zone.h).setAlpha(delay ? .3 : .86);
  shot.body.setSize(shot.width, shot.height, true);
  if (delay) {
    shot.setData('armAt', now + delay);
    shot.body.enable = false;
  }
}
