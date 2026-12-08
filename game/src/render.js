// Lantern Alley Pinball — rendering.
// One clear job: draw the whole table on a 2D canvas from the game state.
// No logic here beyond what a frame needs to show.

import { TABLE, COLORS } from './config.js';

export function fitCanvas(canvas) {
  canvas.width = TABLE.width;
  canvas.height = TABLE.height;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowCircle(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.2);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawTable(ctx, state) {
  const t = state.table;
  // Night-market sky: deep purple gradient with paper-lantern glow.
  const bg = ctx.createLinearGradient(0, 0, 0, TABLE.height);
  bg.addColorStop(0, '#241145');
  bg.addColorStop(0.55, COLORS.felt);
  bg.addColorStop(1, '#0d0722');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TABLE.width, TABLE.height);

  // Faint paper-lantern string lights across the top.
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 48;
    const y = 44 + Math.sin(i * 1.3) * 6;
    glowCircle(ctx, x, y, 5, i % 2 ? '#ff9f1c' : '#ff3860', 0.35);
  }
  ctx.restore();

  // Playfield edge.
  ctx.strokeStyle = COLORS.rail;
  ctx.lineWidth = 4;
  ctx.shadowColor = COLORS.railGlow;
  ctx.shadowBlur = 12;
  roundRect(ctx, TABLE.wallLeft - 8, TABLE.wallTop - 8, TABLE.wallRight - TABLE.wallLeft + 16, TABLE.height - TABLE.wallTop - 4, 40);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Plunger lane divider.
  ctx.strokeStyle = '#7a6aa8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(TABLE.dividerX, TABLE.dividerTopY);
  ctx.lineTo(TABLE.dividerX, TABLE.dividerBottomY);
  ctx.stroke();

  // Ramps: glowing channels on the left and right.
  for (const ramp of t.ramps) {
    const lit = ramp.flash > 0;
    ctx.save();
    ctx.fillStyle = lit ? 'rgba(6,214,160,0.45)' : 'rgba(6,214,160,0.16)';
    ctx.strokeStyle = COLORS.ramp;
    ctx.lineWidth = 2;
    roundRect(ctx, ramp.x, ramp.y - ramp.h + 60, ramp.w, ramp.h, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eafff6';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ramp.id === 'dragon' ? 'DRAGON' : 'PHOENIX', ramp.x + ramp.w / 2, ramp.y - ramp.h + 78);
    ctx.fillText('RAMP 500', ramp.x + ramp.w / 2, ramp.y - ramp.h + 94);
    ctx.restore();
  }

  // Rollover lanes.
  for (const r of t.rollovers) {
    ctx.save();
    if (r.lit) glowCircle(ctx, r.x, r.y, 10, COLORS.lantern, 0.8);
    ctx.fillStyle = r.lit ? COLORS.lanternLit : '#5a4a86';
    ctx.beginPath();
    ctx.arc(r.x, r.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Lantern targets: paper lanterns that light up one by one.
  for (const lan of t.lanterns) {
    ctx.save();
    if (lan.lit) glowCircle(ctx, lan.x, lan.y, 16, COLORS.lantern, 0.9);
    ctx.translate(lan.x, lan.y);
    ctx.fillStyle = lan.lit ? '#fff3b0' : '#8a6d1f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lan.lit ? '#ff9f1c' : '#5a4a1f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-11, i * 7);
      ctx.quadraticCurveTo(0, i * 7 + 3, 11, i * 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Pop bumpers.
  for (const b of t.bumpers) {
    ctx.save();
    if (b.flash > 0) glowCircle(ctx, b.x, b.y, b.r, COLORS.bumperLit, 0.9);
    const g = ctx.createRadialGradient(b.x - 8, b.y - 8, 4, b.x, b.y, b.r);
    g.addColorStop(0, b.flash > 0 ? '#ffd3e0' : '#ff8fab');
    g.addColorStop(1, COLORS.bumper);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('100', b.x, b.y + 4);
    ctx.restore();
  }

  // Spinner.
  const sp = t.spinner;
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(sp.angle);
  ctx.fillStyle = '#06d6a0';
  ctx.fillRect(-3, -26, 6, 52);
  ctx.fillStyle = '#eafff6';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPIN', 0, -30);
  ctx.restore();

  // Slingshots.
  for (const s of t.slingshots) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = s.flash > 0 ? '#ffe66d' : '#f72585';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(0, 26);
    ctx.lineTo(34, 0);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Lane guides and inlane lights.
  for (const lane of t.lanes) {
    ctx.save();
    ctx.strokeStyle = lane.lit ? COLORS.lantern : '#4a3a78';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lane.x0, lane.y0);
    ctx.lineTo(lane.x1, lane.y1);
    ctx.stroke();
    if (lane.lit) {
      glowCircle(ctx, (lane.x0 + lane.x1) / 2, (lane.y0 + lane.y1) / 2, 8, COLORS.lantern, 0.7);
    }
    ctx.restore();
  }

  // Skill-shot target at the top of the plunger lane.
  ctx.save();
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  ctx.arc(440, 90, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#3a2400';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('1000', 440, 93);
  ctx.restore();

  drawPlunger(ctx, state);
  drawFlippers(ctx, state);
  drawBall(ctx, state);
  drawHud(ctx, state);
  drawOverlays(ctx, state);
}

function drawPlunger(ctx, state) {
  if (state.phase !== 'launch') return;
  const x = TABLE.plungerLaneX;
  const y0 = 700;
  const charge = state.launchCharge;
  ctx.save();
  ctx.fillStyle = '#3a2a66';
  roundRect(ctx, x - 12, y0, 24, 130, 8);
  ctx.fill();
  ctx.fillStyle = charge > 0.66 ? '#ff3860' : charge > 0.33 ? '#ff9f1c' : '#06d6a0';
  const h = 130 * charge;
  roundRect(ctx, x - 9, y0 + 130 - h, 18, h, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOLD SPACE', x, y0 - 12);
  ctx.fillText('TO LAUNCH', x, y0 + 148);
  ctx.restore();
}

function drawFlippers(ctx, state) {
  for (const f of [state.flipperLeft, state.flipperRight]) {
    ctx.save();
    ctx.translate(f.pivotX, f.pivotY);
    const dir = f.side === 'left' ? 1 : -1;
    // Rotate by angle mirrored for the right flipper, then mirror the
    // drawing so the right flipper points down-left at rest, matching
    // the physics tip position exactly.
    ctx.rotate(f.angle * dir);
    ctx.scale(dir, 1);
    const g = ctx.createLinearGradient(0, -8, 0, 8);
    g.addColorStop(0, '#ff7ab8');
    g.addColorStop(1, COLORS.flipper);
    ctx.fillStyle = g;
    ctx.shadowColor = COLORS.flipper;
    ctx.shadowBlur = 10;
    roundRect(ctx, -6, -8, f.len + 6, 16, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBall(ctx, state) {
  // Draw every ball on the table (one normally, three during multiball).
  const balls = state.balls && state.balls.length > 0 ? state.balls : [state.ball];
  for (const b of balls) {
    if (!b.visible) continue;
    ctx.save();
    glowCircle(ctx, b.x, b.y, b.radius, '#ffffff', 0.35);
    const g = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, b.radius);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#e8e8f0');
    g.addColorStop(1, '#9a9ab0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#55556a';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawHud(ctx, state) {
  const s = state.score;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('SCORE', 28, 52);
  ctx.font = 'bold 34px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(s.score).padStart(7, '0'), 28, 88);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = COLORS.dimText;
  ctx.fillText(`HIGH ${String(Math.max(s.highScore, s.score)).padStart(7, '0')}`, 28, 108);

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`x${s.multiplier}`, 400, 52);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#fff';
  const ballNo = Math.min(TABLE.ballsPerGame, TABLE.ballsPerGame - s.ballsLeft + 1);
  ctx.fillText(`BALL ${ballNo} / ${TABLE.ballsPerGame}`, 400, 76);
  if (s.multiball) {
    // Short label on the top-right: the top bumpers crowd the left side,
    // and "MULTIBALL!" at this size ends left of the right bumper.
    ctx.fillStyle = '#ff3860';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('MULTIBALL!', 400, 100);
  } else if (s.lanternsLit > 0) {
    ctx.fillStyle = COLORS.lantern;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`LANTERNS ${s.lanternsLit}/${5}`, 400, 100);
  }
  if (state.ballSave) {
    ctx.fillStyle = '#06d6a0';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('BALL SAVE', 400, 120);
  }

  // Recent scoring events ticker.
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px monospace';
  s.events.slice(0, 3).forEach((ev, i) => {
    ctx.globalAlpha = 1 - i * 0.3;
    ctx.fillStyle = '#ffe66d';
    ctx.fillText(`+${ev.points} ${ev.label}`, 28, 830 - i * 18);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawOverlays(ctx, state) {
  if (state.phase === 'attract') {
    ctx.save();
    ctx.fillStyle = 'rgba(10,5,30,0.72)';
    ctx.fillRect(0, 0, TABLE.width, TABLE.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('LANTERN ALLEY', 240, 300);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('PINBALL', 240, 338);
    ctx.fillStyle = '#b8a9d9';
    ctx.font = '15px sans-serif';
    ctx.fillText('Light all 5 lanterns for Festival Multiball', 240, 380);
    ctx.fillText('Ramps chain combos  •  Rollovers raise the multiplier', 240, 404);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Press ENTER or click to start', 240, 470);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#b8a9d9';
    ctx.fillText('Z / Left arrow — left flipper      / / Right arrow — right flipper', 240, 510);
    ctx.fillText('Hold SPACE to launch      3 balls per game', 240, 534);
    if (state.score.highScore > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`HIGH SCORE ${state.score.highScore}`, 240, 580);
    }
    ctx.restore();
  } else if (state.phase === 'over') {
    ctx.save();
    ctx.fillStyle = 'rgba(10,5,30,0.78)';
    ctx.fillRect(0, 0, TABLE.width, TABLE.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff3860';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText('GAME OVER', 240, 330);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(String(state.score.score).padStart(7, '0'), 240, 380);
    if (state.score.score >= state.score.highScore && state.score.score > 0) {
      ctx.fillStyle = '#ffcf3f';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('NEW HIGH SCORE!', 240, 414);
    }
    ctx.fillStyle = '#b8a9d9';
    ctx.font = '15px sans-serif';
    ctx.fillText('Press ENTER to play again', 240, 470);
    ctx.restore();
  } else if (state.phase === 'ballend') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(state.ballEndText, 240, 420);
    ctx.restore();
  }
}
