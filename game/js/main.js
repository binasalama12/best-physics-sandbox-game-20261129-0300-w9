// Boot, game loop, HUD wiring, challenges, screenshot modes.
import { World } from './engine.js';
import { Synth } from './audio.js';
import { drawWorld, makeStars } from './render.js';
import { PRESETS, CHALLENGES, seededRng, sceneStation } from './scenes.js';
import { ToolHandler, TOOL_NAMES, pickBody } from './tools.js';
import { makeRocket } from './bodies.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10) || 1;

let W = 1280, H = 800;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W; canvas.height = H;
  world.width = W; world.height = H;
}
const world = new World(W, H);
const synth = new Synth();
const state = { tool: 'tether', drag: null, tetherFirst: null, paused: false };
let stars = makeStars(W, H, seededRng(seed * 7 + 3));
window.addEventListener('resize', () => { resize(); stars = makeStars(W, H, seededRng(seed * 7 + 3)); });
resize();

let challenge = null;
let progress = 0;
let trussHold = 0;
let bannerTimer = 0;
const statusEl = document.getElementById('challenge-status');
const barEl = document.getElementById('progress-bar');

function showBanner(text) {
  const b = document.getElementById('banner');
  b.textContent = text; b.classList.add('show');
  bannerTimer = 150;
  synth.win();
}
function setChallenge(key) {
  challenge = key ? { key, ...CHALLENGES[key] } : null;
  progress = 0; trussHold = 0;
  document.querySelectorAll('[data-challenge]').forEach((el) => el.classList.toggle('active', el.dataset.challenge === key));
  if (challenge) statusEl.textContent = challenge.name + ': ' + challenge.goal;
  else statusEl.textContent = 'Pick a challenge or just build freely.';
  updateBar(0);
}
function updateBar(frac) { barEl.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%'; }
function completeChallenge() {
  if (!challenge) return;
  showBanner(challenge.name + ' COMPLETE!');
  statusEl.textContent = challenge.name + ' complete! Pick another or keep building.';
  challenge = null;
  document.querySelectorAll('[data-challenge]').forEach((el) => el.classList.remove('active'));
  updateBar(1);
}

world.onCollision = (a, b) => {
  synth.impact();
  if (challenge && challenge.key === 'demolition') {
    if (a.kind === 'asteroid' || b.kind === 'asteroid') {
      progress++;
      statusEl.textContent = 'Demolition: ' + progress + ' / 5 crashes';
      updateBar(progress / 5);
      if (progress >= 5) completeChallenge();
    }
  }
};

const tools = new ToolHandler(world, state, synth, () => {});
function setTool(name) {
  state.tool = name; state.tetherFirst = null;
  document.querySelectorAll('.tool').forEach((el) => el.classList.toggle('active', el.dataset.tool === name));
}
document.querySelectorAll('.tool').forEach((el) => el.addEventListener('click', () => setTool(el.dataset.tool)));
document.querySelectorAll('[data-preset]').forEach((el) => el.addEventListener('click', () => {
  PRESETS[el.dataset.preset](world, W, H, seededRng(seed + world.particles.length));
  synth.place();
}));
document.querySelectorAll('[data-challenge]').forEach((el) => el.addEventListener('click', () => setChallenge(el.dataset.challenge)));
document.getElementById('btn-pause').addEventListener('click', (e) => {
  state.paused = !state.paused; e.target.textContent = state.paused ? 'Resume' : 'Pause';
});
document.getElementById('btn-reset').addEventListener('click', () => { PRESETS.orbital(world, W, H, seededRng(seed)); setChallenge(null); });
document.getElementById('btn-sound').addEventListener('click', (e) => {
  synth.muted = !synth.muted; e.target.textContent = synth.muted ? 'Sound Off' : 'Sound On';
});
window.addEventListener('keydown', (e) => {
  const idx = parseInt(e.key, 10);
  if (idx >= 1 && idx <= 7) setTool(TOOL_NAMES[idx - 1]);
  if (e.key === ' ') { state.paused = !state.paused; e.preventDefault(); }
});
function pos(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
canvas.addEventListener('pointerdown', (e) => { const p = pos(e); tools.down(p.x, p.y); });
canvas.addEventListener('pointermove', (e) => { const p = pos(e); tools.move(p.x, p.y); });
canvas.addEventListener('pointerup', (e) => { const p = pos(e); tools.up(p.x, p.y); });

// ---- screenshot staging (deterministic) ----
function stageShot(name) {
  document.body.classList.add('shot');
  const rng = seededRng(seed);
  if (name === 'cover') {
    document.body.classList.add('shot-cover');
    PRESETS.orbital(world, W, H, rng);
  } else if (name === 'flight') {
    PRESETS.slingshot(world, W, H, rng);
    const extra = world.add(makeRocket(W * 0.3, H * 0.62, 1.75, -0.9));
    extra.launchedAt = 0;
  } else if (name === 'build') {
    sceneStation(world, W, H, rng);
  } else if (name === 'collapse') {
    sceneStation(world, W, H, rng);
    const cs = world.constraints;
    for (let i = 0; i < cs.length; i += 2) cs[i].broken = true;
    for (const p of world.particles) if (p.kind === 'node') p.addVelocity((rng() - 0.5) * 1.6, 0.8);
    world.burst(W / 2 + 120, H / 2, 22, '#ffd9a0');
  }
  const steps = name === 'cover' ? 50 : name === 'flight' ? 85 : name === 'build' ? 60 : 95;
  for (let i = 0; i < steps; i++) { world.step(1 / 60); recordTrails(); }
  document.getElementById('count').textContent = 'Bodies ' + world.particles.length;
  document.getElementById('tether-len').textContent = 'Tether ' + Math.round(world.totalTetherLength()) + 'px';
}

function recordTrails() {
  for (const p of world.particles) {
    if (p.kind !== 'rocket' && p.kind !== 'asteroid') continue;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 42) p.trail.shift();
    if (p.kind === 'rocket') {
      const v = p.velocity();
      if (Math.hypot(v.x, v.y) > 0.7) {
        world.sparks.push({ x: p.x - v.x * 4, y: p.y - v.y * 4, vx: -v.x * 0.4 + (Math.random() - 0.5) * 0.6, vy: -v.y * 0.4 + (Math.random() - 0.5) * 0.6, life: 10 + Math.random() * 8, color: '#ffb347' });
      }
    }
  }
}

function checkChallenges(dt) {
  if (!challenge) return;
  if (challenge.key === 'truss') {
    const len = world.totalTetherLength();
    document.getElementById('tether-len').textContent = 'Tether ' + Math.round(len) + 'px';
    if (len >= 400) {
      trussHold += dt;
      statusEl.textContent = 'Truss Master: holding ' + trussHold.toFixed(1) + 's / 5s at ' + Math.round(len) + 'px';
      updateBar(Math.min(len / 400, 1) * 0.6 + (trussHold / 5) * 0.4);
      if (trussHold >= 5) completeChallenge();
    } else {
      trussHold = 0;
      statusEl.textContent = 'Truss Master: tether total ' + Math.round(len) + 'px / 400px';
      updateBar(len / 400 * 0.6);
    }
  }
  if (challenge.key === 'ace') {
    let best = 0;
    for (const p of world.particles) {
      if (p.kind !== 'rocket') continue;
      for (const pl of world.particles) {
        if (pl.kind !== 'planet') continue;
        const d = Math.hypot(p.x - pl.x, p.y - pl.y);
        if (d < pl.r + 90) p.passedPlanets.add(pl.id);
      }
      best = Math.max(best, p.passedPlanets.size);
    }
    statusEl.textContent = 'Slingshot Ace: rocket passed ' + best + ' / 2 planets';
    updateBar(best / 2);
    if (best >= 2) completeChallenge();
  }
}

// ---- boot ----
if (shot) stageShot(shot);
else PRESETS.orbital(world, W, H, seededRng(seed));
void pickBody;

let last = performance.now(), frames = 0, fpsTimer = 0;
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!state.paused) {
    world.step(dt);
    recordTrails();
    checkChallenges(dt);
  }
  drawWorld(ctx, world, stars, state);
  frames++; fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    document.getElementById('fps').textContent = 'FPS ' + Math.round(frames / fpsTimer);
    document.getElementById('count').textContent = 'Bodies ' + world.particles.length;
    if (!challenge) document.getElementById('tether-len').textContent = 'Tether ' + Math.round(world.totalTetherLength()) + 'px';
    frames = 0; fpsTimer = 0;
  }
  if (bannerTimer > 0) { bannerTimer--; if (bannerTimer === 0) document.getElementById('banner').classList.remove('show'); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
