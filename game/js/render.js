// Canvas rendering: starfield, glowing bodies, orange tethers, trails, sparks.
export function makeStars(W, H, rng) {
  const stars = [];
  for (let i = 0; i < 170; i++) stars.push({ x: rng() * W, y: rng() * H, r: rng() * 1.4 + 0.3, tw: rng() * Math.PI * 2 });
  return stars;
}

export function drawWorld(ctx, world, stars, state) {
  const W = world.width, H = world.height;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#060d1f'); grad.addColorStop(1, '#0a1526');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  const shake = world.shake || 0;
  if (shake > 0.2) {
    ctx.save();
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    world.shake = shake * 0.86;
    world.shakeActive = true;
  }
  for (const s of stars) {
    const a = 0.35 + 0.3 * Math.sin(world.time * 1.4 + s.tw);
    ctx.fillStyle = 'rgba(220,235,255,' + a.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  if (world.target) {
    const t = world.target;
    ctx.strokeStyle = 'rgba(255,217,160,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(t.x, t.y, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd9a0'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TARGET', t.x, t.y - t.r - 8);
  }
  // gravity wells: pulsing rings
  for (const p of world.particles) {
    if (p.kind !== 'well') continue;
    const pulse = 1 + 0.12 * Math.sin(world.time * 3 + p.pulse);
    ctx.strokeStyle = p.on ? 'rgba(160,205,255,0.5)' : 'rgba(120,140,160,0.25)';
    ctx.lineWidth = 2;
    for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(p.x, p.y, (18 + k * 16) * pulse, 0, Math.PI * 2); ctx.stroke(); }
  }
  // trails
  for (const p of world.particles) {
    if (!p.trail || p.trail.length < 2) continue;
    ctx.strokeStyle = p.kind === 'rocket' ? 'rgba(255,190,110,0.65)' : 'rgba(170,200,240,0.4)';
    ctx.lineWidth = p.kind === 'rocket' ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(p.trail[0].x, p.trail[0].y);
    for (const pt of p.trail) ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }
  // tethers glow orange
  for (const c of world.constraints) {
    if (c.broken) continue;
    const strain = Math.abs(c.length() - c.rest) / Math.max(c.rest, 1);
    ctx.strokeStyle = strain > 0.25 ? '#ff7a3c' : '#ffa245';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 7;
    ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  for (const p of world.particles) drawBody(ctx, p, world.time);
  // sparks
  for (const sp of world.sparks) {
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.min(1, sp.life / 12);
    ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // drag aim arrow
  if (state.drag) {
    const d = state.drag;
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(d.x0, d.y0); ctx.lineTo(d.x1, d.y1); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(d.x0, d.y0, 5, 0, Math.PI * 2); ctx.fill();
  }
  if (state.tetherFirst) {
    ctx.strokeStyle = '#ffa245'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(state.tetherFirst.x, state.tetherFirst.y, 13, 0, Math.PI * 2); ctx.stroke();
  }
  if (world.shakeActive) { ctx.restore(); world.shakeActive = false; }
}

function drawBody(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const flash = p.hitFlash > 0;
  if (p.kind === 'planet') {
    const g = ctx.createRadialGradient(-p.r * 0.3, -p.r * 0.3, p.r * 0.2, 0, 0, p.r);
    g.addColorStop(0, flash ? '#ffffff' : '#dceeff'); g.addColorStop(0.55, '#7ea8d8'); g.addColorStop(1, '#33507a');
    ctx.fillStyle = g;
    ctx.shadowColor = '#8fb6e8'; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(220,238,255,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.45, p.r * 0.42, -0.4, 0, Math.PI * 2); ctx.stroke();
  } else if (p.kind === 'well') {
    ctx.fillStyle = p.on ? '#bfe0ff' : '#5a6c80';
    ctx.shadowColor = '#a8c5e8'; ctx.shadowBlur = p.on ? 16 : 0;
    ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a1830'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(p.on ? 'W' : 'w', 0, 4);
  } else if (p.kind === 'rocket') {
    const v = p.velocity();
    if (Math.hypot(v.x, v.y) > 0.2) p.angle = Math.atan2(v.y, v.x);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-18, -4); ctx.lineTo(-18, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#eef5ff';
    ctx.shadowColor = '#cfe3ff'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -6); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#3a6ea8'; ctx.beginPath(); ctx.arc(3, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'asteroid') {
    p.rot += p.spinV;
    ctx.rotate(p.rot);
    ctx.fillStyle = flash ? '#ffffff' : '#aebfd4';
    ctx.strokeStyle = '#e6eef8'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    const n = p.jag.length;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rr = p.r * p.jag[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = flash ? '#ffffff' : '#d7e6f7';
    ctx.shadowColor = '#a8c5e8'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#33507a'; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
