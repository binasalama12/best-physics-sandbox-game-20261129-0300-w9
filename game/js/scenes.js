// Seeded scenes (4 presets) and challenge definitions.
import { makePlanet, makeWell, makeAsteroid, makeRocket, makeNode, makeTether, orbitVelocity } from './bodies.js';

export function seededRng(seed) {
  let s = (seed * 2654435761) >>> 0 || 12345;
  return function () {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function clearWorld(world) {
  world.particles.length = 0;
  world.constraints.length = 0;
  world.sparks.length = 0;
  world.time = 0; world.acc = 0;
}

export function sceneOrbital(world, W, H, rng) {
  clearWorld(world);
  const cx = W / 2, cy = H / 2 + 30;
  const planet = world.add(makePlanet(cx, cy, 38));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.5;
    const d = 120 + i * 26 + rng() * 14;
    const ast = world.add(makeAsteroid(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0, 0, 6 + rng() * 7));
    orbitVelocity(world, ast, planet, 1);
  }
  world.add(makeWell(cx - 330, cy - 170));
  return planet;
}

export function sceneSlingshot(world, W, H, rng) {
  clearWorld(world);
  const p1 = world.add(makePlanet(W * 0.38, H * 0.42, 32));
  const p2 = world.add(makePlanet(W * 0.68, H * 0.62, 28));
  const rocket = world.add(makeRocket(W * 0.14, H * 0.78, 1.8, -1.15));
  for (let i = 0; i < 4; i++) {
    const ast = world.add(makeAsteroid(W * 0.55 + rng() * 160, H * 0.2 + rng() * 80));
    orbitVelocity(world, ast, p2, -1);
  }
  world.target = { x: W * 0.88, y: H * 0.3, r: 26, p1, p2 };
  return rocket;
}

export function sceneDebris(world, W, H, rng) {
  clearWorld(world);
  const planet = world.add(makePlanet(W / 2, H / 2 + 40, 30));
  for (let i = 0; i < 26; i++) {
    const x = 60 + rng() * (W - 120), y = 110 + rng() * (H - 190);
    if (Math.hypot(x - planet.x, y - planet.y) < 70) continue;
    const ast = world.add(makeAsteroid(x, y, (rng() - 0.5) * 2.4, (rng() - 0.5) * 2.4, 5 + rng() * 9));
    if (rng() > 0.55) orbitVelocity(world, ast, planet, rng() > 0.5 ? 1 : -1);
  }
  return planet;
}

export function sceneStation(world, W, H, rng) {
  clearWorld(world);
  const cx = W / 2, cy = H / 2 + 30;
  const planet = world.add(makePlanet(cx, cy, 34));
  const nodes = [];
  const N = 10, R = 150;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const nd = world.add(makeNode(cx + Math.cos(a) * R, cy + Math.sin(a) * R));
    orbitVelocity(world, nd, planet, 1);
    nodes.push(nd);
  }
  for (let i = 0; i < N; i++) {
    makeTether(world, nodes[i], nodes[(i + 1) % N]);
    makeTether(world, nodes[i], nodes[(i + 2) % N]);
  }
  const hub = world.add(makeNode(cx + R + 60, cy));
  orbitVelocity(world, hub, planet, 1);
  makeTether(world, hub, nodes[0]);
  makeTether(world, hub, nodes[1]);
  const ast = world.add(makeAsteroid(cx - 260, cy - 120, 1.5, 0.6));
  orbitVelocity(world, ast, planet, 1);
  return planet;
}

export const PRESETS = { orbital: sceneOrbital, slingshot: sceneSlingshot, debris: sceneDebris, station: sceneStation };

export const CHALLENGES = {
  ace: { name: 'Slingshot Ace', goal: 'Launch a rocket that swings past 2 planets', target: 2 },
  truss: { name: 'Truss Master', goal: 'Build 400px of tether and hold it for 5 seconds', target: 400 },
  demolition: { name: 'Demolition', goal: 'Crash 5 asteroids into planets or other bodies', target: 5 },
};
