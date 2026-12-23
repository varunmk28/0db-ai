// One number for how noisy the visitor is being. Everything that reacts to motion reads it.
export const level = {
  v: 0,
  add(x) { this.v = Math.min(1, this.v + x); },
  tick(dt) { this.v *= Math.exp(-dt * 1.7); if (this.v < 0.004) this.v = 0; },
  get db() { return Math.round(Math.pow(this.v, 0.7) * 94); },
};
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
