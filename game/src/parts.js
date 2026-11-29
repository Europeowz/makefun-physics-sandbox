// Tumbleyard parts: everything the player can build with.
// A "part" is a small bundle of particles + links + a draw style. Each part
// costs budget points; heavy things cost more, so big builds need trade-offs.

import { Link, Particle } from './physics.js';

export const PART_COST = {
  beam: 2,
  rod: 4,
  ball: 3,
  wheel: 5,
  box: 6,
  rope: 2,
  pin: 1,
  bomb: 8,
};

/** Tool definitions for the toolbar, in the order they appear. */
export const TOOLS = [
  { id: 'beam', label: 'Beam', hint: 'Drag to lay a wooden beam', key: '1' },
  { id: 'rod', label: 'Steel Rod', hint: 'Drag to lay a steel rod — heavy, barely snaps', key: '2' },
  { id: 'ball', label: 'Ball', hint: 'Click to drop a bouncy ball', key: '3' },
  { id: 'wheel', label: 'Wheel', hint: 'Click to drop a rolling wheel', key: '4' },
  { id: 'box', label: 'Crate', hint: 'Click to drop a wooden crate', key: '5' },
  { id: 'rope', label: 'Rope', hint: 'Drag to hang a rope between two points', key: '6' },
  { id: 'pin', label: 'Pin', hint: 'Click to hammer in a fixed anchor pin', key: '7' },
  { id: 'bomb', label: 'Boom Ball', hint: 'Click to drop a ball that bursts on hard impact', key: '8' },
  { id: 'grab', label: 'Grab', hint: 'Drag any part around', key: 'G' },
  { id: 'erase', label: 'Eraser', hint: 'Click a part to remove it (refunds its cost)', key: 'X' },
];

let partId = 1;

/** A group of particles/links that behaves as one buildable thing. */
export class Part {
  constructor(kind, particles, links, extra = {}) {
    this.id = partId++;
    this.kind = kind;
    this.particles = particles;
    this.links = links;
    Object.assign(this, extra); // e.g. { radius, fused, label }
  }
  get alive() {
    return this.particles.length > 0;
  }
  centre() {
    let x = 0;
    let y = 0;
    for (const p of this.particles) {
      x += p.x;
      y += p.y;
    }
    return { x: x / this.particles.length, y: y / this.particles.length };
  }
}

/** Lay a beam/rod between two points: two end particles joined by a link. */
export function makeBeam(x1, y1, x2, y2, kind = 'beam') {
  const a = new Particle(x1, y1, 7, kind === 'rod' ? 0.6 : 1);
  const b = new Particle(x2, y2, 7, kind === 'rod' ? 0.6 : 1);
  const link = new Link(a, b, kind);
  return new Part(kind, [a, b], [link], { x1, y1, x2, y2 });
}

/** A bouncy ball. */
export function makeBall(x, y, radius = 16) {
  const p = new Particle(x, y, radius, 1);
  p.rest = 0.55;
  return new Part('ball', [p], [], { radius });
}

/** A wheel: a single rolling circle with low grip and spokes that spin
 *  with its travel. (An earlier two-particle hub version snapped its own
 *  centre link on the first step, so the hub is gone.) */
export function makeWheel(x, y, radius = 24) {
  const rim = new Particle(x, y, radius, 1);
  rim.grip = 0.06;
  rim.rest = 0.35;
  const part = new Part('wheel', [rim], [], { radius, angle: 0 });
  part.rim = rim;
  return part;
}

/** A crate: four corner particles braced into a rigid square. */
export function makeBox(x, y, size = 44) {
  const h = size / 2;
  const corners = [
    new Particle(x - h, y - h, 5, 1),
    new Particle(x + h, y - h, 5, 1),
    new Particle(x + h, y + h, 5, 1),
    new Particle(x - h, y + h, 5, 1),
  ];
  const links = [];
  const join = (i, j, kind = 'rod') => links.push(new Link(corners[i], corners[j], kind));
  join(0, 1);
  join(1, 2);
  join(2, 3);
  join(3, 0);
  join(0, 2);
  join(1, 3);
  return new Part('box', corners, links, { size });
}

/** A rope: a chain of small particles hanging between two anchor points. */
export function makeRope(x1, y1, x2, y2) {
  const steps = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 18));
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Sag a little in the middle so it hangs instead of lying straight.
    const sag = Math.sin(t * Math.PI) * 14;
    pts.push(new Particle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag, 4, 0.8));
  }
  const links = [];
  for (let i = 0; i < steps; i++) links.push(new Link(pts[i], pts[i + 1], 'rope'));
  return new Part('rope', pts, links, {});
}

/**
 * A seesaw arm: a steel bar that pivots on its fixed middle particle.
 * (An earlier version pinned the arm by its end, so it swung like a
 * pendulum and swept the scenery off the floor — the pivot belongs in
 * the middle.) The ball on the long end launches when something heavy
 * drops on the short end.
 */
export function makeSeesaw(x1, midX, x2, y) {
  const left = new Particle(x1, y, 7, 0.6);
  const mid = new Particle(midX, y, 7, 0, true);
  const right = new Particle(x2, y, 7, 0.6);
  const links = [new Link(left, mid, 'rod'), new Link(mid, right, 'rod')];
  return new Part('seesaw', [left, mid, right], links, {});
}

/** A fixed anchor pin the player can tie beams and ropes to. */
export function makePin(x, y) {
  const p = new Particle(x, y, 7, 0, true);
  return new Part('pin', [p], [], {});
}

/** A ball that bursts on a hard hit, flinging everything nearby. */
export function makeBomb(x, y) {
  const p = new Particle(x, y, 15, 1);
  p.rest = 0.4;
  const part = new Part('bomb', [p], [], { radius: 15, fused: false });
  part.body = p;
  return part;
}

/** A collectible star: a light circle that rests on a pedestal until knocked off. */
export function makeStar(x, y) {
  const p = new Particle(x, y, 14, 0.9);
  p.rest = 0.5;
  return new Part('star', [p], [], { radius: 14, homeX: x, homeY: y, taken: false });
}

/**
 * A welded crate tower: one rigid part, a grid of crate cells sharing their
 * corner particles and cross-braced, so it stands like a single table
 * instead of a stack of loose crates (loose crates balance corner on
 * corner and tip themselves over on rounding noise). Its bottom corners
 * start 5px above the surface it stands on, its top is where the star sits.
 * `cx` is the tower's centre x, `floorY` the surface under it.
 */
export function makeCrateTower(cx, floorY, cols, rows, cell = 46) {
  const left = cx - (cols * cell) / 2;
  const bottom = floorY - 5; // corners rest 5px above the surface
  const grid = [];
  const particles = [];
  for (let r = 0; r <= rows; r++) {
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const p = new Particle(left + c * cell, bottom - r * cell, 5, 1);
      row.push(p);
      particles.push(p);
    }
    grid.push(row);
  }
  const links = [];
  const join = (a, b, kind) => links.push(new Link(a, b, kind));
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (c < cols) join(grid[r][c], grid[r][c + 1], 'beam');
      if (r < rows) join(grid[r][c], grid[r + 1][c], 'beam');
      if (c < cols && r < rows) {
        join(grid[r][c], grid[r + 1][c + 1], 'rod');
        join(grid[r][c + 1], grid[r + 1][c], 'rod');
      }
    }
  }
  const top = bottom - rows * cell;
  return new Part('tower', particles, links, { cols, rows, cell, grid, top });
}
