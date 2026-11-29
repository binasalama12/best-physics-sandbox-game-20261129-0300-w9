// Body factories: planets, wells, asteroids, rockets, truss nodes, tethers.
import { Particle, Constraint } from './engine.js';

export function makePlanet(x, y, r = 34) {
  const p = new Particle(x, y, { r, pinned: true, kind: 'planet', color: '#8fb6e8' });
  p.gm = r * r * 2.6;
  p.soft = r * 0.9;
  p.spin = Math.random() * Math.PI * 2;
  return p;
}

export function makeWell(x, y) {
  const p = new Particle(x, y, { r: 16, pinned: true, kind: 'well', color: '#bfe0ff' });
  p.gm = 26000;
  p.soft = 60;
  p.on = true;
  p.pulse = Math.random() * Math.PI * 2;
  return p;
}

export function makeAsteroid(x, y, vx = 0, vy = 0, r = null) {
  const rad = r || 7 + Math.random() * 8;
  const p = new Particle(x, y, { r: rad, vx, vy, kind: 'asteroid', color: '#c9d6e8' });
  p.jag = [];
  const n = 8;
  for (let i = 0; i < n; i++) p.jag.push(0.78 + Math.random() * 0.4);
  p.rot = Math.random() * Math.PI * 2;
  p.spinV = (Math.random() - 0.5) * 0.05;
  return p;
}

export function makeRocket(x, y, vx = 0, vy = 0) {
  const p = new Particle(x, y, { r: 10, vx, vy, kind: 'rocket', color: '#eef5ff' });
  p.angle = Math.atan2(vy, vx);
  p.fuel = 1;
  p.passedPlanets = new Set();
  return p;
}

export function makeNode(x, y, vx = 0, vy = 0) {
  const p = new Particle(x, y, { r: 7, vx, vy, kind: 'node', color: '#d7e6f7' });
  return p;
}

export function makeTether(world, a, b) {
  const c = new Constraint(a, b, null, 0.9);
  world.addConstraint(c);
  return c;
}

export function orbitVelocity(world, body, center, dir = 1) {
  const dx = body.x - center.x, dy = body.y - center.y;
  const d = Math.hypot(dx, dy) || 1;
  const g = world.gravityAt(body.x, body.y);
  const gmag = Math.hypot(g.x, g.y);
  // Engine velocity is stored per substep: circular-orbit speed per frame is
  // sqrt(g * d / 60); divide by the 3 substeps so bodies stay in orbit.
  const speed = (Math.sqrt(Math.max(gmag, 0.001) * d / 60) / 3) * 0.98;
  body.setVelocity((-dy / d) * speed * dir, (dx / d) * speed * dir);
  return body;
}
