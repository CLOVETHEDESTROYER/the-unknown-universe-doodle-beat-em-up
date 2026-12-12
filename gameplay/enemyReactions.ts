import Phaser from 'phaser';
import {foeAsset, type GroundFoe} from './enemyMotion';

export const REACTION_CELL = 216;
export const reactionKey = (kind: GroundFoe, level: number) => 'reaction_' + foeAsset(kind, level);
type Enemy = Phaser.Physics.Arcade.Sprite;

// A separate image leaves AI animations, collisions and attack timing untouched.
export class EnemyFlinches {
  private active = new Map<Enemy, {image: Phaser.GameObjects.Image; start: number; duration: number}>();

  show(enemy: Enemy, light: boolean, fromX: number) {
    const scene = enemy.scene;
    const key = enemy.getData('reactionKey');
    if (!key || !scene.textures.exists(key) || (!enemy.visible && !this.active.has(enemy))) return;
    let hit = this.active.get(enemy);
    if (!hit) {
      const image = scene.add.image(enemy.x, enemy.y, key, 0).setDepth(enemy.depth).setOrigin(.5, .97);
      hit = {image, start: 0, duration: 0};
      this.active.set(enemy, hit);
      enemy.once('destroy', this.remove, this);
      enemy.setVisible(false);
    }
    hit.image.setFlipX(fromX > enemy.x);
    hit.start = scene.time.now;
    hit.duration = light ? 120 : 185;
    this.position(enemy, hit.image, 0);
  }

  private position(enemy: Enemy, image: Phaser.GameObjects.Image, t: number) {
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    const size = Math.max(body.height * 1.18, body.width, 64);
    const pulse = Math.sin(Math.PI * t);
    image.setPosition(body.center.x, body.bottom).setAlpha(enemy.alpha)
      .setDisplaySize(size * (1 + .08 * pulse), size * (1 - .09 * pulse))
      .setAngle((image.flipX ? -1 : 1) * 7 * pulse);
  }

  update(now: number) {
    for (const [enemy, hit] of this.active) {
      const t = (now - hit.start) / hit.duration;
      if (!enemy.active || t >= 1) this.remove(enemy);
      else this.position(enemy, hit.image, t);
    }
  }

  has(enemy: Enemy) { return this.active.has(enemy); }

  private remove(enemy: Enemy) {
    this.active.get(enemy)?.image.destroy();
    this.active.delete(enemy);
    enemy.off('destroy', this.remove, this);
    if (enemy.active) enemy.setVisible(true);
  }

  clear() { for (const enemy of this.active.keys()) this.remove(enemy); }
}
