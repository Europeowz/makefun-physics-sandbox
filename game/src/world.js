// Tumbleyard world: the yard itself — its size, its parts, its goals and score.
// The world owns the physics lists and answers one question each frame:
// "did anything worth points just happen?"

import { Link, Particle, Segment, stepPhysics } from './physics.js';
import { makeBall, makeBeam, makeBomb, makeBox, makeCrateTower, makePin, makeRope, makeSeesaw, makeStar, makeWheel, PART_COST } from './parts.js';

export const YARD_WIDTH = 1280;
export const YARD_HEIGHT = 800;
export const START_BUDGET = 60;
export const STEP = 1 / 60;

const GOAL_DEFS = [
  { id: 'star', label: 'Knock the star off its tower', points: 50 },
  { id: 'bell', label: 'Ring the bell — hit it hard', points: 40 },
  { id: 'ring', label: 'Park a wheel or ball in the golden ring', points: 60 },
  { id: 'demolish', label: 'Snap 5 beams in one collapse', points: 30 },
];

export class World {
  constructor() {
    this.init();
  }

  /** (Re)build the yard from scratch, in place, so every counter and list
   *  belongs to this world — a reset must not share state with a throwaway. */
  init() {
    this.width = YARD_WIDTH;
    this.height = YARD_HEIGHT;
    this.particles = [];
    this.links = [];
    this.segments = [];
    this.parts = [];
    this.sparks = []; // impact flashes {x, y, life, power}
    this.floaters = []; // floating score text {x, y, text, life}
    this.wind = 0;
    this.windTarget = 0;
    this.gravityScale = 1;
    this.paused = false;
    this.score = 0;
    this.budget = START_BUDGET;
    this.spent = 0;
    this.snaps = 0;
    this.goals = GOAL_DEFS.map((g) => ({ ...g, done: false }));
    this.bell = null; // {x, y, r, rungAt}
    this.ring = null; // {x, y, r}
    this.time = 0;
    this.star = null;
    this.tower = null;
    this.onSnap = (x, y, kind) => this.handleSnap(x, y, kind);
    this.buildStaticYard();
    this.buildGoalScene();
  }

  // ---- static yard: floor, walls, ramps and pedestals --------------------
  buildStaticYard() {
    const w = this.width;
    const h = this.height;
    this.segments.push(new Segment(0, h - 24, w, h - 24, 0.5)); // floor
    this.segments.push(new Segment(0, 0, 0, h, 0.3)); // left wall
    this.segments.push(new Segment(w, 0, w, h, 0.3)); // right wall
    this.segments.push(new Segment(60, h - 24, 240, h - 150, 0.4)); // left ramp
    this.segments.push(new Segment(w - 60, h - 24, w - 240, h - 150, 0.4)); // right ramp
    this.segments.push(new Segment(530, h - 24, 530, h - 150, 0.4)); // star pedestal
    this.segments.push(new Segment(530, h - 150, 670, h - 150, 0.4)); // pedestal top
    this.segments.push(new Segment(670, h - 24, 670, h - 150, 0.4)); // pedestal side
    this.segments.push(new Segment(980, h - 24, 980, h - 210, 0.4)); // bell post
  }

  // ---- the default goal scene: star tower, bell, golden ring --------------
  buildGoalScene() {
    // A welded crate tower on the pedestal with the star on top: one rigid
    // part, so it stands until the player knocks it over.
    const tower = makeCrateTower(600, this.height - 150, 2, 3);
    this.addPart(tower);
    this.tower = tower;
    const star = makeStar(577, tower.top - 14);
    this.addPart(star);
    this.star = star;
    // The bell hangs from its post; the ring waits on the floor.
    this.bell = { x: 980, y: this.height - 250, r: 26, rungAt: -10 };
    // The bell is a real body, not just a drawing: a fixed particle the
    // same size as the drawing, so a ball thrown at it really hits it.
    this.particles.push(new Particle(this.bell.x, this.bell.y, this.bell.r, 0, true));
    this.ring = { x: 1120, y: this.height - 24, r: 52 };
    // A couple of balls and a wheel already rolling, so the yard feels alive.
    this.addPart(makeBall(300, 200, 16));
    this.addPart(makeWheel(180, 300, 24));
  }

  // ---- parts ---------------------------------------------------------------
  addPart(part) {
    this.parts.push(part);
    for (const p of part.particles) this.particles.push(p);
    for (const l of part.links) this.links.push(l);
    return part;
  }

  removePart(part) {
    this.parts = this.parts.filter((p) => p !== part);
    const dead = new Set(part.particles);
    this.particles = this.particles.filter((p) => !dead.has(p));
    const deadLinks = new Set(part.links);
    this.links = this.links.filter((l) => !deadLinks.has(l) && l.alive);
    if (part === this.star) this.star = null;
    if (part === this.tower) this.tower = null;
  }

  canAfford(kind) {
    return this.budget >= (PART_COST[kind] ?? 0);
  }

  spend(kind) {
    const cost = PART_COST[kind] ?? 0;
    if (this.budget < cost) return false;
    this.budget -= cost;
    this.spent += cost;
    return true;
  }

  refund(kind) {
    this.budget += PART_COST[kind] ?? 0;
  }

  partAt(x, y) {
    let best = null;
    let bestD = 30;
    for (const part of this.parts) {
      if (part.kind === 'star') continue;
      const c = part.centre();
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = part;
      }
    }
    return best;
  }

  // ---- goals & scoring ------------------------------------------------------
  award(goalId, x, y) {
    const goal = this.goals.find((g) => g.id === goalId);
    if (!goal || goal.done) return;
    goal.done = true;
    this.score += goal.points;
    this.floaters.push({ x, y, text: `+${goal.points}  ${goal.label}`, life: 2.2 });
  }

  handleSnap(x, y, kind) {
    this.snaps += 1;
    this.sparks.push({ x, y, life: 0.35, power: 0.9, kind: 'snap' });
    if (this.snaps >= 5) this.award('demolish', x, y);
  }

  checkGoals() {
    // Star knocked off: it has moved well away from its perch.
    if (this.star && !this.star.taken) {
      const p = this.star.particles[0];
      if (Math.hypot(p.x - this.star.homeX, p.y - this.star.homeY) > 70) {
        this.star.taken = true;
        this.award('star', p.x, p.y - 20);
      }
    }
    // Ring: a ball or wheel centre inside the golden ring, near the floor.
    if (this.ring) {
      for (const part of this.parts) {
        if (part.kind !== 'ball' && part.kind !== 'wheel') continue;
        const c = part.centre();
        const d = Math.hypot(c.x - this.ring.x, c.y - (this.ring.y - this.ring.r * 0.4));
        if (d < this.ring.r * 0.8) {
          this.award('ring', this.ring.x, this.ring.y - 70);
          break;
        }
      }
    }
  }

  checkBell(impacts) {
    if (!this.bell) return;
    for (const hit of impacts) {
      const d = Math.hypot(hit.x - this.bell.x, hit.y - this.bell.y);
      if (d < this.bell.r + 26 && hit.power > 0.45 && this.time - this.bell.rungAt > 1.5) {
        this.bell.rungAt = this.time;
        this.award('bell', this.bell.x, this.bell.y - 40);
        this.sparks.push({ x: this.bell.x, y: this.bell.y, life: 0.6, power: 1, kind: 'bell' });
      }
    }
  }

  detonate(bomb) {
    const p = bomb.body;
    bomb.fused = true;
    this.sparks.push({ x: p.x, y: p.y, life: 0.7, power: 1, kind: 'blast' });
    this.floaters.push({ x: p.x, y: p.y - 24, text: 'BOOM!', life: 1.2 });
    for (const q of this.particles) {
      if (q === p || q.invMass === 0) continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 260) {
        const force = (1 - d / 260) * 26;
        q.kick((dx / d) * force, (dy / d) * force - 6);
      }
    }
    // Break links near the blast so structures come apart, and count each
    // one as a snap (the demolish goal counts snapped beams).
    for (const link of this.links) {
      if (!link.alive) continue;
      const mx = (link.a.x + link.b.x) / 2;
      const my = (link.a.y + link.b.y) / 2;
      if (Math.hypot(mx - p.x, my - p.y) < 190) {
        link.alive = false;
        this.onSnap(mx, my, link.kind);
      }
    }
    this.removePart(bomb);
  }

  // ---- stepping --------------------------------------------------------------
  step(dt, impacts) {
    if (this.paused) return;
    this.time += dt;
    // Wind eases toward its target so gusts feel like weather, not a switch.
    this.wind += (this.windTarget - this.wind) * Math.min(1, dt * 1.5);
    stepPhysics(this, dt, impacts);
    // Wheels roll: spin their spokes with their travel.
    for (const part of this.parts) {
      if (part.kind === 'wheel') {
        const v = part.rim.x - part.rim.px;
        part.angle = (part.angle ?? 0) + (v / Math.max(1, part.radius)) * 0.9;
      }
    }
    // Bombs burst on a hard landing.
    for (const part of [...this.parts]) {
      if (part.kind !== 'bomb' || part.fused) continue;
      const p = part.body;
      const hit = impacts.some((h) => Math.hypot(h.x - p.x, h.y - p.y) < p.r + 14 && h.power > 0.55);
      if (hit) this.detonate(part);
    }
    this.checkBell(impacts);
    this.checkGoals();
    // Fade effects.
    for (const s of this.sparks) s.life -= dt;
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 22 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    // Drop dead links so the lists stay short.
    if (this.links.some((l) => !l.alive)) {
      this.links = this.links.filter((l) => l.alive);
    }
  }

  reset() {
    this.init();
  }

  /**
   * Empty the playfield for a staged scene: every part goes, the score and
   * goals reset, but the static yard, the bell and the ring stay.
   */
  clearPlayfield() {
    for (const part of [...this.parts]) this.removePart(part);
    this.star = null;
    this.tower = null;
    this.sparks = [];
    this.floaters = [];
    this.score = 0;
    this.budget = START_BUDGET;
    this.spent = 0;
    this.snaps = 0;
    this.goals = GOAL_DEFS.map((g) => ({ ...g, done: false }));
    this.time = 0;
    this.wind = 0;
    this.windTarget = 0;
  }

  // ---- preset scenes for the toolbar's "Load a scene" buttons ---------------
  loadScene(name) {
    // Start from an empty yard (the default tower goes too) so the scene's
    // own parts never overlap the goal scene's.
    this.clearPlayfield();
    if (name === 'bridge') {
      // Two cliffs, a gap, and a star waiting on the far side.
      this.segments.push(new Segment(880, this.height - 24, 880, this.height - 260, 0.4));
      this.segments.push(new Segment(880, this.height - 260, 1280, this.height - 260, 0.4));
      const star = makeStar(1150, this.height - 274);
      this.addPart(star);
      this.star = star;
      this.addPart(makeBall(200, 200, 16));
      this.addPart(makeWheel(140, 300, 24));
      this.floaters.push({ x: 640, y: 120, text: 'Bridge the gap — beams cost 2, rods cost 4', life: 4 });
    } else if (name === 'catapult') {
      // A seesaw arm pivoted in its middle, a ball on its long end, and a
      // welded crate tower with the star on top, standing on the floor.
      const seesaw = makeSeesaw(330, 430, 580, this.height - 200);
      this.addPart(seesaw);
      this.addPart(makeBall(540, this.height - 225, 15));
      const tower = makeCrateTower(780, this.height - 24, 2, 2);
      this.addPart(tower);
      this.tower = tower;
      const star = makeStar(757, tower.top - 14);
      this.addPart(star);
      this.star = star;
      this.floaters.push({ x: 640, y: 120, text: 'Drop a boom ball on the arm — launch the ball at the tower', life: 4 });
    } else if (name === 'tower') {
      // A tall welded tower with the star on top, standing until it is hit.
      const tower = makeCrateTower(600, this.height - 150, 2, 5);
      this.addPart(tower);
      this.tower = tower;
      const star = makeStar(577, tower.top - 14);
      this.addPart(star);
      this.star = star;
      this.floaters.push({ x: 640, y: 120, text: 'Topple the tower — the star falls with it', life: 4 });
    }
  }
}
