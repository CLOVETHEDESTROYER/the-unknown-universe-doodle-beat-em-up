/** Ground run phase follows travel, not velocity commanded for the next physics step. */
export class RunTravel {
  private previous: { x: number; grounded: boolean } | null = null;
  stride = 0;
  distance = 0;
  sample(x: number, grounded: boolean, vx: number, delta: number) {
    const dx = this.previous ? Math.abs(x - this.previous.x) : 0;
    // Ignore checkpoint placement, teleports and airborne travel. Moving platforms
    // do not make an idle hero run just because their world position changes.
    const running = grounded && Math.abs(vx) > 18;
    this.distance =
      running && this.previous?.grounded && delta > 0 && dx <= Math.max(64, (1200 * delta) / 1000)
        ? dx
        : 0;
    this.stride = running ? this.stride + this.distance : 0;
    this.previous = { x, grounded };
    return this.distance;
  }
}
