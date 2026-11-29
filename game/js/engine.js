// Verlet physics core: particles, distance constraints, gravity, collisions.
export class Particle {
  constructor(x, y, opts = {}) {
    this.x = x; this.y = y;
    this.px = x - (opts.vx || 0); this.py = y - (opts.vy || 0);
    this.r = opts.r || 8;
    this.mass = opts.mass || this.r * this.r * 0.02;
    this.invMass = opts.pinned ? 0 : 1 / this.mass;
    this.pinned = !!opts.pinned;
    this.kind = opts.kind || 'node';
    this.color = opts.color || '#cfe3ff';
    this.trail = [];
    this.id = Particle.nextId++;
    this.dead = false;
    this.hitFlash = 0;
  }
  velocity() { return { x: this.x - this.px, y: this.y - this.py }; }
  setVelocity(vx, vy) { this.px = this.x - vx; this.py = this.y - vy; }
  addVelocity(vx, vy) { this.px -= vx; this.py -= vy; }
}
Particle.nextId = 1;

export class Constraint {
  constructor(a, b, rest = null, stiffness = 1) {
    this.a = a; this.b = b;
    const dx = b.x - a.x, dy = b.y - a.y;
    this.rest = rest === null ? Math.hypot(dx, dy) : rest;
    this.stiffness = stiffness;
    this.broken = false;
    this.id = Constraint.nextId++;
  }
  length() { return Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y); }
}
Constraint.nextId = 1;

export class World {
  constructor(width, height) {
    this.width = width; this.height = height;
    this.particles = [];
    this.constraints = [];
    this.sparks = [];
    this.onCollision = null;
    this.time = 0;
    this.acc = 0;
    this.stepSize = 1 / 60;
    this.substeps = 3;
    this.iterations = 5;
    this.baseGravity = 0;
  }
  add(p) { this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }
  removeParticle(p) {
    p.dead = true;
    this.particles = this.particles.filter((q) => q !== p);
    this.constraints = this.constraints.filter((c) => c.a !== p && c.b !== p);
  }
  gravityAt(x, y) {
    let gx = 0, gy = this.baseGravity;
    for (const src of this.particles) {
      if (src.kind !== 'planet' && src.kind !== 'well') continue;
      if (src.kind === 'well' && !src.on) continue;
      const gm = src.kind === 'planet' ? src.gm : src.gm;
      const dx = src.x - x, dy = src.y - y;
      const d2 = dx * dx + dy * dy + src.soft * src.soft;
      const d = Math.sqrt(d2);
      const f = gm / (d2 * d);
      gx += dx * f; gy += dy * f;
    }
    return { x: gx, y: gy };
  }
  step(dt) {
    this.acc += Math.min(dt, 0.05);
    let guard = 0;
    while (this.acc >= this.stepSize && guard < 4) {
      this.substep(this.stepSize);
      this.acc -= this.stepSize;
      guard++;
    }
  }
  substep(dt) {
    this.time += dt;
    const h = dt / this.substeps;
    for (let s = 0; s < this.substeps; s++) this.integrate(h);
    for (const sp of this.sparks) { sp.x += sp.vx; sp.y += sp.vy; sp.vx *= 0.96; sp.vy *= 0.96; sp.life -= 1; }
    this.sparks = this.sparks.filter((sp) => sp.life > 0);
    for (const p of this.particles) if (p.hitFlash > 0) p.hitFlash -= 1;
  }
  integrate(h) {
    const damp = 0.999;
    for (const p of this.particles) {
      if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
      const g = this.gravityAt(p.x, p.y);
      const nx = p.x + (p.x - p.px) * damp + g.x * h * h * 60;
      const ny = p.y + (p.y - p.py) * damp + g.y * h * h * 60;
      p.px = p.x; p.py = p.y; p.x = nx; p.y = ny;
    }
    for (let i = 0; i < this.iterations; i++) {
      for (const c of this.constraints) {
        if (c.broken) continue;
        const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = ((d - c.rest) / d) * c.stiffness;
        const wa = c.a.invMass, wb = c.b.invMass, sum = wa + wb;
        if (sum === 0) continue;
        c.a.x += dx * diff * (wa / sum); c.a.y += dy * diff * (wa / sum);
        c.b.x -= dx * diff * (wb / sum); c.b.y -= dy * diff * (wb / sum);
      }
      this.collide();
    }
    this.collide();
  }
  burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.6;
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 14 + Math.random() * 16, color: color || '#ffd9a0' });
    }
  }
  collide() {
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const overlap = rr - d;
        const wa = a.invMass, wb = b.invMass, sum = wa + wb;
        if (sum === 0) continue;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * overlap * (wa / sum); a.y -= ny * overlap * (wa / sum);
        b.x += nx * overlap * (wb / sum); b.y += ny * overlap * (wb / sum);
        const rel = Math.abs((b.x - b.px) - (a.x - a.px)) + Math.abs((b.y - b.py) - (a.y - a.py));
        if (rel > 1.1 && this.time - (a.lastHit || 0) > 0.12) {
          a.lastHit = this.time; b.lastHit = this.time;
          a.hitFlash = 6; b.hitFlash = 6;
          this.shake = Math.min(9, (this.shake || 0) + rel * 1.4);
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          this.burst(mx, my, 7, '#ffd9a0');
          if (this.onCollision) this.onCollision(a, b, mx, my);
        }
      }
    }
    for (const p of ps) {
      if (p.x < p.r) { p.x = p.r; p.px = p.x + (p.x - p.px) * 0.4; }
      if (p.x > this.width - p.r) { p.x = this.width - p.r; p.px = p.x + (p.x - p.px) * 0.4; }
      if (p.y < p.r) { p.y = p.r; p.py = p.y + (p.y - p.py) * 0.4; }
      if (p.y > this.height - p.r) { p.y = this.height - p.r; p.py = p.y + (p.y - p.py) * 0.4; }
    }
  }
  totalTetherLength() {
    let sum = 0;
    for (const c of this.constraints) if (!c.broken) sum += c.length();
    return sum;
  }
}
