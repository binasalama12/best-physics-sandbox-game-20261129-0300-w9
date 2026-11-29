// Seven tools plus mouse and keyboard interaction.
import { makePlanet, makeWell, makeAsteroid, makeRocket, makeNode, makeTether } from './bodies.js';

export const TOOL_NAMES = ['tether', 'planet', 'rocket', 'asteroid', 'well', 'grab', 'erase'];

export function pickBody(world, x, y, pad = 6) {
  let best = null, bestD = 1e9;
  for (const p of world.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < p.r + pad && d < bestD) { best = p; bestD = d; }
  }
  return best;
}

export class ToolHandler {
  constructor(world, state, synth, onChange) {
    this.world = world; this.state = state; this.synth = synth; this.onChange = onChange;
    this.grabbed = null;
  }
  down(x, y) {
    const w = this.world, s = this.state;
    if (s.tool === 'tether') {
      const hit = pickBody(w, x, y, 10) || w.add(makeNode(x, y));
      if (!s.tetherFirst) { s.tetherFirst = hit; }
      else if (s.tetherFirst !== hit) {
        makeTether(w, s.tetherFirst, hit);
        this.synth.attach();
        s.tetherFirst = null;
        this.onChange();
      }
    } else if (s.tool === 'planet') {
      w.add(makePlanet(x, y)); this.synth.place(); this.onChange();
    } else if (s.tool === 'asteroid') {
      w.add(makeAsteroid(x, y, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5));
      this.synth.place(); this.onChange();
    } else if (s.tool === 'well') {
      const hit = pickBody(w, x, y, 10);
      if (hit && hit.kind === 'well') { hit.on = !hit.on; this.synth.place(); }
      else { w.add(makeWell(x, y)); this.synth.place(); }
      this.onChange();
    } else if (s.tool === 'rocket') {
      s.drag = { x0: x, y0: y, x1: x, y1: y };
    } else if (s.tool === 'grab') {
      this.grabbed = pickBody(w, x, y, 10);
      if (this.grabbed) { this.grabbed.wasPinned = this.grabbed.pinned; this.grabbed.pinned = true; }
    } else if (s.tool === 'erase') {
      const hit = pickBody(w, x, y, 10);
      if (hit) { w.removeParticle(hit); this.synth.impact(); this.onChange(); }
    }
  }
  move(x, y) {
    const s = this.state;
    if (s.drag) { s.drag.x1 = x; s.drag.y1 = y; }
    if (this.grabbed) { this.grabbed.x = x; this.grabbed.y = y; this.grabbed.px = x; this.grabbed.py = y; }
  }
  up(x, y) {
    const w = this.world, s = this.state;
    if (s.tool === 'rocket' && s.drag) {
      const dx = s.drag.x0 - x, dy = s.drag.y0 - y;
      const power = Math.min(Math.hypot(dx, dy) / 22, 11) / 3;
      const ang = Math.atan2(dy, dx);
      const rocket = w.add(makeRocket(s.drag.x0, s.drag.y0, Math.cos(ang) * power, Math.sin(ang) * power));
      rocket.launchedAt = w.time;
      for (let i = 0; i < 16; i++) {
        w.sparks.push({ x: rocket.x - Math.cos(ang) * 12, y: rocket.y - Math.sin(ang) * 12, vx: -Math.cos(ang) * (1 + Math.random() * 2) + (Math.random() - 0.5), vy: -Math.sin(ang) * (1 + Math.random() * 2) + (Math.random() - 0.5), life: 16 + Math.random() * 14, color: '#ffb347' });
      }
      this.synth.launch();
      s.drag = null;
      this.onChange();
    }
    if (this.grabbed) {
      this.grabbed.pinned = !!this.grabbed.wasPinned;
      this.grabbed.setVelocity((x - this.grabbed.px) * 0, 0);
      this.grabbed = null;
    }
  }
}
