// Tumbleyard renderer: draws the yard, its parts and its effects on a canvas.
// Materials get texture from canvas gradients and grain lines, not images,
// so the whole game ships as code and stays offline.

export function drawWorld(ctx, world, view) {
  const { width, height } = world;
  drawSky(ctx, width, height, world);
  drawGround(ctx, world);
  drawPedestal(ctx, world);
  drawRing(ctx, world);
  drawBell(ctx, world);
  drawSegments(ctx, world);
  drawParts(ctx, world);
  drawSparks(ctx, world);
  drawFloaters(ctx, world);
  if (view && view.drag) drawDragPreview(ctx, view);
  if (view && view.grabbed) drawGrabLine(ctx, view);
}

/** Sky, sun, clouds and the yard's back wall. */
function drawSky(ctx, width, height, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.55, '#bfe3f7');
  sky.addColorStop(1, '#ffe9c4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Sun.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.25)';
  ctx.beginPath();
  ctx.arc(1120, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds (they move with the wind, so the wind is visible).
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const drift = (world.time * (6 + world.wind * 0.4)) % 1400;
  cloud(ctx, 200 - drift + 1400 > 1400 ? 200 - drift : 200 - drift + 1400, 90, 1);
  cloud(ctx, 640 - drift < -160 ? 640 - drift + 1400 : 640 - drift, 150, 0.7);
  cloud(ctx, 980 - drift < -160 ? 980 - drift + 1400 : 980 - drift, 60, 0.9);
  // Distant hills.
  ctx.fillStyle = '#9ecf8f';
  ctx.beginPath();
  ctx.moveTo(0, height - 24);
  ctx.quadraticCurveTo(320, height - 190, 640, height - 60);
  ctx.quadraticCurveTo(960, height - 200, 1280, height - 80);
  ctx.lineTo(1280, height);
  ctx.lineTo(0, height);
  ctx.fill();
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 28 * s, y - 8 * s, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 56 * s, y, 24 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** The floor strip and the yard's name painted on the back wall. */
function drawGround(ctx, world) {
  const h = world.height;
  ctx.fillStyle = '#8a6b4a';
  ctx.fillRect(0, h - 24, world.width, 24);
  ctx.fillStyle = '#a5855f';
  ctx.fillRect(0, h - 24, world.width, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TUMBLEYARD', 24, 44);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('build it · break it · ring the bell', 24, 68);
}

/** The golden ring goal on the floor. */
function drawRing(ctx, world) {
  const ring = world.ring;
  if (!ring) return;
  ctx.save();
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(ring.x, ring.y - 6, ring.r, ring.r * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245,179,1,0.35)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(ring.x, ring.y - 6, ring.r, ring.r * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8a5a00';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PARK HERE', ring.x, ring.y - 26);
  ctx.restore();
}

/** The bell on its post, swinging after it is rung. */
function drawBell(ctx, world) {
  const bell = world.bell;
  if (!bell) return;
  const swing = Math.max(0, 1 - (world.time - bell.rungAt)) * 0.35 * Math.sin(world.time * 14);
  ctx.save();
  ctx.translate(bell.x, bell.y - bell.r - 6);
  ctx.rotate(swing);
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.moveTo(-bell.r, 0);
  ctx.quadraticCurveTo(-bell.r * 1.1, -bell.r * 1.1, 0, -bell.r * 1.25);
  ctx.quadraticCurveTo(bell.r * 1.1, -bell.r * 1.1, bell.r, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f7cd6b';
  ctx.beginPath();
  ctx.ellipse(0, -bell.r * 0.55, bell.r * 0.55, bell.r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a00';
  ctx.beginPath();
  ctx.arc(0, 4, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (world.time - bell.rungAt < 0.6) {
    ctx.strokeStyle = 'rgba(255,220,90,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bell.x, bell.y - bell.r * 0.6, bell.r + 18, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Static ramps, pedestals and posts. The pedestal's three segments are
 *  drawn as one solid stone column instead (see drawPedestal), so the
 *  empty frame does not read as a goalpost. */
function drawSegments(ctx, world) {
  for (const s of world.segments) {
    // The floor itself is painted by drawGround; skip it here.
    if (s.y1 === world.height - 24 && s.y2 === world.height - 24) continue;
    // Pedestal edges: drawn as a solid column by drawPedestal.
    if (isPedestalEdge(s, world)) continue;
    ctx.strokeStyle = '#6f5638';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.strokeStyle = '#8a6f47';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
}

function isPedestalEdge(s, world) {
  const top = world.height - 150;
  const left = 530;
  const right = 670;
  const vertical = s.x1 === s.x2 && (s.x1 === left || s.x1 === right) && s.y1 >= top;
  const horizontal = s.y1 === s.y2 && s.y1 === top && s.x1 >= left && s.x2 <= right;
  return vertical || horizontal;
}

/** The star pedestal as a solid stone column with brick courses. */
function drawPedestal(ctx, world) {
  const top = world.height - 150;
  const left = 530;
  const right = 670;
  const bottom = world.height - 24;
  const grad = ctx.createLinearGradient(left, 0, right, 0);
  grad.addColorStop(0, '#9aa0a8');
  grad.addColorStop(0.5, '#c3c8cf');
  grad.addColorStop(1, '#8b9098');
  ctx.fillStyle = grad;
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.fillStyle = '#7d838e';
  ctx.fillRect(left, top, right - left, 8);
  ctx.strokeStyle = 'rgba(90,95,105,0.6)';
  ctx.lineWidth = 2;
  for (let y = top + 30; y < bottom; y += 30) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,95,105,0.4)';
  ctx.beginPath();
  ctx.moveTo((left + right) / 2, top + 8);
  ctx.lineTo((left + right) / 2, bottom);
  ctx.stroke();
}

/** Every part, by kind. */
function drawParts(ctx, world) {
  for (const part of world.parts) {
    if (part.kind === 'beam' || part.kind === 'rod') drawBeam(ctx, part);
    else if (part.kind === 'rope') drawRope(ctx, part);
    else if (part.kind === 'ball') drawBall(ctx, part);
    else if (part.kind === 'wheel') drawWheel(ctx, part);
    else if (part.kind === 'box') drawBox(ctx, part);
    else if (part.kind === 'pin') drawPin(ctx, part);
    else if (part.kind === 'bomb') drawBomb(ctx, part);
    else if (part.kind === 'star') drawStar(ctx, part);
    else if (part.kind === 'tower') drawTower(ctx, part);
    else if (part.kind === 'seesaw') drawSeesaw(ctx, part);
  }
}

/** A seesaw arm: a steel bar on its pivot bolt. */
function drawSeesaw(ctx, part) {
  const [left, mid, right] = part.particles;
  ctx.strokeStyle = '#7d838e';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();
  ctx.strokeStyle = '#c8ccd4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();
  ctx.fillStyle = '#3a3f47';
  ctx.beginPath();
  ctx.arc(mid.x, mid.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5b301';
  ctx.beginPath();
  ctx.arc(mid.x, mid.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

/** A welded crate tower: every cell drawn as a crate face. */
function drawTower(ctx, part) {
  for (let r = 0; r < part.rows; r++) {
    for (let c = 0; c < part.cols; c++) {
      const pts = [part.grid[r][c], part.grid[r][c + 1], part.grid[r + 1][c + 1], part.grid[r + 1][c]];
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      const cx = (pts[0].x + pts[2].x) / 2;
      const cy = (pts[0].y + pts[2].y) / 2;
      const grad = ctx.createLinearGradient(cx - 25, cy - 25, cx + 25, cy + 25);
      grad.addColorStop(0, '#e0aa66');
      grad.addColorStop(1, '#a9762f');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#7a4d1c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(122,77,28,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.moveTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[3].x, pts[3].y);
      ctx.stroke();
    }
  }
}

function drawBeam(ctx, part) {
  const [a, b] = part.particles;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const thick = part.kind === 'rod' ? 9 : 13;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(0, -thick / 2, 0, thick / 2);
  if (part.kind === 'rod') {
    grad.addColorStop(0, '#c8ccd4');
    grad.addColorStop(0.5, '#7d838e');
    grad.addColorStop(1, '#565b66');
  } else {
    grad.addColorStop(0, '#d9a05f');
    grad.addColorStop(0.5, '#b57e3e');
    grad.addColorStop(1, '#8a5a26');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, -thick / 2, len, thick);
  if (part.kind === 'beam') {
    // Wood grain.
    ctx.strokeStyle = 'rgba(120,72,20,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, -thick / 5);
    ctx.lineTo(len - 4, -thick / 5);
    ctx.moveTo(4, thick / 5);
    ctx.lineTo(len - 4, thick / 5);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -thick / 2 + 1.5);
    ctx.lineTo(len, -thick / 2 + 1.5);
    ctx.stroke();
  }
  // Stress cracks glow red as the link nears snapping.
  const link = part.links[0];
  if (link && link.stress > 0.55) {
    ctx.strokeStyle = `rgba(255,60,30,${(link.stress - 0.55) * 2})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(len * 0.4, -thick / 2);
    ctx.lineTo(len * 0.5, 0);
    ctx.lineTo(len * 0.6, thick / 2);
    ctx.stroke();
  }
  ctx.restore();
  // Bolts at the ends.
  ctx.fillStyle = '#3d2b16';
  for (const p of part.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRope(ctx, part) {
  ctx.strokeStyle = '#c9a35f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  part.particles.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
}

function drawBall(ctx, part) {
  const p = part.particles[0];
  const grad = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, part.radius);
  grad.addColorStop(0, '#ff8a7a');
  grad.addColorStop(1, '#d63d2a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(p.x - 5, p.y - 6, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawWheel(ctx, part) {
  const p = part.rim;
  const grad = ctx.createRadialGradient(p.x - 6, p.y - 7, 3, p.x, p.y, part.radius);
  grad.addColorStop(0, '#5b6b7f');
  grad.addColorStop(1, '#2c3542');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2);
  ctx.fill();
  // Spokes, rotating with the wheel.
  ctx.strokeStyle = '#e8ecf1';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = part.angle + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * (part.radius - 3), p.y + Math.sin(a) * (part.radius - 3));
    ctx.stroke();
  }
  ctx.fillStyle = '#f5b301';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawBox(ctx, part) {
  const pts = part.particles;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  const c = part.centre();
  const grad = ctx.createLinearGradient(c.x - 25, c.y - 25, c.x + 25, c.y + 25);
  grad.addColorStop(0, '#e0aa66');
  grad.addColorStop(1, '#a9762f');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#7a4d1c';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cross planks.
  ctx.strokeStyle = 'rgba(122,77,28,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.moveTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.stroke();
}

function drawPin(ctx, part) {
  const p = part.particles[0];
  ctx.fillStyle = '#3a3f47';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8ecf1';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBomb(ctx, part) {
  const p = part.body;
  const grad = ctx.createRadialGradient(p.x - 4, p.y - 5, 2, p.x, p.y, part.radius);
  grad.addColorStop(0, '#5a5f6b');
  grad.addColorStop(1, '#17191d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2);
  ctx.fill();
  // Sparking fuse.
  const t = performance.now() / 90;
  ctx.strokeStyle = '#c9a35f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - part.radius);
  ctx.quadraticCurveTo(p.x + 8, p.y - part.radius - 10, p.x + 14, p.y - part.radius - 6);
  ctx.stroke();
  ctx.fillStyle = Math.floor(t) % 2 === 0 ? '#ffdd55' : '#ff7722';
  ctx.beginPath();
  ctx.arc(p.x + 14, p.y - part.radius - 6, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx, part) {
  const p = part.particles[0];
  const r = part.radius;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(performance.now() / 600) * 0.15);
  ctx.fillStyle = '#ffd94d';
  ctx.strokeStyle = '#c98f00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Impact flashes, snap bursts and bell rings. */
function drawSparks(ctx, world) {
  for (const s of world.sparks) {
    const a = Math.max(0, s.life / 0.7);
    if (s.kind === 'blast') {
      ctx.fillStyle = `rgba(255,${Math.floor(140 + 80 * a)},40,${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 90 * (1 - a * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,240,180,${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 40 * (1 - a * 0.4), 0, Math.PI * 2);
      ctx.fill();
    } else if (s.kind === 'bell') {
      ctx.strokeStyle = `rgba(255,220,90,${a})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 14, 34 + (1 - a) * 26, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Wood chips flying off a snapped beam.
      ctx.fillStyle = `rgba(181,126,62,${a})`;
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 + s.life * 3;
        ctx.fillRect(s.x + Math.cos(ang) * 14 * (1 - a), s.y + Math.sin(ang) * 14 * (1 - a), 4, 4);
      }
    }
  }
}

/** Floating "+50" score text. */
function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#fff7d6';
    ctx.strokeStyle = 'rgba(90,50,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

/** Ghost preview of the beam/rod/rope being dragged out. */
function drawDragPreview(ctx, view) {
  const { drag } = view;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(drag.x1, drag.y1);
  ctx.lineTo(drag.x2, drag.y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const len = Math.round(Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1));
  ctx.fillText(`${len}px`, drag.x2 + 10, drag.y2 - 10);
  ctx.restore();
}

/** The spring line from the mouse to a grabbed part. */
function drawGrabLine(ctx, view) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(view.grabbed.x, view.grabbed.y);
  ctx.lineTo(view.mouse.x, view.mouse.y);
  ctx.stroke();
  ctx.restore();
}
