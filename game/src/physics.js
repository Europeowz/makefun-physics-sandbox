// Tumbleyard physics: a small Verlet point-and-link engine.
// Every moving thing is a Particle; stiff things are joined by Link constraints
// that can snap when stretched too far, so towers really do collapse.
// No libraries, no network: plain numbers, plain loops.

export const GRAVITY = 1500; // px per second squared, downward
export const AIR_DRAG = 0.999;
export const MAX_PARTICLE_SPEED = 2400;

/** One point mass. px/py hold the previous position (Verlet). */
export class Particle {
  constructor(x, y, radius, invMass = 1, fixed = false) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.r = radius;
    this.invMass = fixed ? 0 : invMass;
    this.fixed = fixed;
    this.rest = 0.25; // bounce
    this.grip = 0.4; // surface friction
    this.id = Particle.nextId++;
  }
  speed() {
    const dx = this.x - this.px;
    const dy = this.y - this.py;
    return Math.hypot(dx, dy);
  }
  kick(dx, dy) {
    this.px -= dx;
    this.py -= dy;
  }
}
Particle.nextId = 1;

/**
 * A link between two particles. `kind` is 'beam' (wood plank, snaps under
 * strain), 'rod' (steel, almost never snaps) or 'rope' (only pulls, never pushes).
 * `strain` is how far past its rest length it may stretch before breaking.
 */
export class Link {
  constructor(a, b, kind = 'beam') {
    this.a = a;
    this.b = b;
    this.kind = kind;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y);
    // Rods and ropes are the sturdy stuff: a rod holds a crate square under
    // a dropped beam, and a rope hangs without snapping under its own ends.
    // Wooden beams are the breakable ones (they are the demolish goal), but
    // not so brittle that one breaks just from landing on the floor.
    this.strain = kind === 'rod' ? 0.6 : kind === 'rope' ? 2.0 : 0.18;
    this.alive = true;
    this.stress = 0; // 0..1, how close to snapping (for the creak sound + render)
  }
  /** Current stretch as a fraction of rest length. */
  stretch() {
    const d = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
    return d / Math.max(1, this.rest) - 1;
  }
}

/** A static segment (ground, walls, pedestals, ramps) that circles bounce off. */
export class Segment {
  constructor(x1, y1, x2, y2, grip = 0.5) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
    this.grip = grip;
  }
}

/**
 * One fixed-timestep physics step over a world shaped like:
 * { particles, links, segments, wind, gravityScale, onSnap, onImpact }
 * `impacts` collects {x, y, power} hits for sound and spark effects.
 */
export function stepPhysics(world, dt, impacts) {
  const g = GRAVITY * (world.gravityScale ?? 1);
  const wind = world.wind ?? 0;
  for (const p of world.particles) {
    if (p.fixed || p.invMass === 0) continue;
    const vx = (p.x - p.px) * AIR_DRAG;
    const vy = (p.y - p.py) * AIR_DRAG;
    // Settle damping: a particle barely moving loses half its remaining
    // speed each step, so a resting stack stops creeping and a balanced
    // crate cannot tip itself over on rounding noise — but anything a
    // player throws moves far faster than this and is untouched.
    const slow = Math.hypot(vx, vy) < 0.6;
    const damp = slow ? 0.5 : 1;
    const nx = p.x + vx * damp + wind * dt * dt;
    const ny = p.y + vy * damp + g * dt * dt;
    p.px = p.x;
    p.py = p.y;
    p.x = nx;
    p.y = ny;
    // Clamp runaway speed so a bomb blast stays fair.
    const dx = p.x - p.px;
    const dy = p.y - p.py;
    const sp = Math.hypot(dx, dy);
    const cap = MAX_PARTICLE_SPEED * dt;
    if (sp > cap) {
      p.x = p.px + (dx / sp) * cap;
      p.y = p.py + (dy / sp) * cap;
    }
  }

  // Relax the links a few times; a link stretched past its strain snaps.
  for (let pass = 0; pass < 4; pass++) {
    for (const link of world.links) {
      if (!link.alive) continue;
      const { a, b } = link;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const stretch = dist / Math.max(1, link.rest) - 1;
      link.stress = Math.min(1, Math.abs(stretch) / Math.max(0.01, link.strain));
      if (Math.abs(stretch) > link.strain) {
        link.alive = false;
        if (world.onSnap) world.onSnap((a.x + b.x) / 2, (a.y + b.y) / 2, link.kind);
        continue;
      }
      if (link.kind === 'rope' && stretch < 0) continue; // rope goes slack
      const total = a.invMass + b.invMass;
      if (total === 0) continue;
      const diff = (dist - link.rest) / dist;
      const stiff = link.kind === 'rod' ? 1 : 0.9;
      const ax = dx * diff * stiff * (a.invMass / total);
      const ay = dy * diff * stiff * (a.invMass / total);
      const bx = dx * diff * stiff * (b.invMass / total);
      const by = dy * diff * stiff * (b.invMass / total);
      a.x += ax;
      a.y += ay;
      b.x -= bx;
      b.y -= by;
    }
  }

  collideParticles(world, impacts);
  collideSegments(world, impacts);
  collideLinks(world, impacts);
  collideBounds(world, impacts);
}

/** Push one circle out of one segment, with bounce and grip. Returns hit depth. */
function pushOutOfSegment(p, x1, y1, x2, y2, grip, impacts) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - x1) * dx + (p.y - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const d = Math.hypot(ox, oy);
  if (d >= p.r || d === 0) return null;
  const nx = ox / d;
  const ny = oy / d;
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  p.x = cx + nx * p.r;
  p.y = cy + ny * p.r;
  if (vn < 0) {
    const tx = -ny;
    const ty = nx;
    const vt = vx * tx + vy * ty;
    const keep = 1 - grip * 0.15;
    // Restitution only for a real hit: a gentle resting contact must not
    // bounce, or a stack of crates jiggles itself apart one tap at a time.
    const bounce = -vn > 1.2 ? p.rest : 0;
    const nvx = nx * -vn * bounce + tx * vt * keep;
    const nvy = ny * -vn * bounce + ty * vt * keep;
    p.px = p.x - nvx;
    p.py = p.y - nvy;
    if (-vn > 2.3 && impacts) impacts.push({ x: p.x, y: p.y, power: Math.min(1, -vn / 10) });
  }
  return { depth: p.r - d, nx, ny, t };
}

/** Circle-vs-circle pushes, with a little bounce and a recorded impact. */
function collideParticles(world, impacts) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      const total = a.invMass + b.invMass;
      if (total === 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const overlap = (min - d) / d;
      const push = overlap * 0.5;
      const ax = dx * push * (a.invMass / total) * 2;
      const ay = dy * push * (a.invMass / total) * 2;
      const bx = dx * push * (b.invMass / total) * 2;
      const by = dy * push * (b.invMass / total) * 2;
      a.x -= ax;
      a.y -= ay;
      b.x += bx;
      b.y += by;
      const closing = Math.abs((b.x - b.px - (a.x - a.px)) * (dx / d) + (b.y - b.py - (a.y - a.py)) * (dy / d));
      // Speeds here are px per step (60 steps a second): 1.5 px/step is
      // about 90 px/s, a tap worth hearing.
      if (closing > 1.5 && impacts) impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, closing / 8) });
    }
  }
}

/** Circles bouncing off static segments (ground, ramps, pedestals). */
function collideSegments(world, impacts) {
  for (const p of world.particles) {
    if (p.invMass === 0) continue;
    for (const s of world.segments) {
      pushOutOfSegment(p, s.x1, s.y1, s.x2, s.y2, s.grip, impacts);
    }
  }
}

/**
 * Circles resting on links: a ball can sit on a beam, a crate can sit on the
 * crate below it. A particle never collides with a link it endpoints.
 */
function collideLinks(world, impacts) {
  for (const p of world.particles) {
    if (p.invMass === 0) continue;
    for (const link of world.links) {
      if (!link.alive) continue;
      if (link.a === p || link.b === p) continue;
      // No reaction push on the link's ends: pressing a beam's ends down by
      // position each step fights the constraint solver and walks a stack
      // through its supports. The beam still holds the ball like a shelf,
      // and it snaps when its ends are yanked apart or a blast breaks it.
      pushOutOfSegment(p, link.a.x, link.a.y, link.b.x, link.b.y, 0.4, impacts);
    }
  }
}

/** Keep everything inside the yard's walls and floor. */
function collideBounds(world, impacts) {
  const { width, height } = world;
  for (const p of world.particles) {
    if (p.invMass === 0) continue;
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    if (p.x < p.r) {
      p.x = p.r;
      p.px = p.x + vx * p.rest;
      if (Math.abs(vx) > 2.3 && impacts) impacts.push({ x: p.x, y: p.y, power: 0.4 });
    }
    if (p.x > width - p.r) {
      p.x = width - p.r;
      p.px = p.x + vx * p.rest;
      if (Math.abs(vx) > 2.3 && impacts) impacts.push({ x: p.x, y: p.y, power: 0.4 });
    }
    if (p.y < p.r) {
      p.y = p.r;
      p.py = p.y + vy * p.rest;
    }
    if (p.y > height - p.r) {
      p.y = height - p.r;
      const hit = Math.abs(vy);
      p.py = p.y + vy * p.rest;
      // Rolling friction on the floor.
      p.px = p.x - vx * (1 - p.grip * 0.08);
      if (hit > 2.7 && impacts) impacts.push({ x: p.x, y: p.y, power: Math.min(1, hit / 12) });
    }
  }
}
