// Tumbleyard input: mouse + keyboard for every tool.
// Drag tools (beam, rod, rope) draw a ghost line from press to release;
// click tools (ball, wheel, box, pin, bomb) drop a part where you click;
// grab pulls a part around on a spring; erase removes a part and refunds it.

import { makeBall, makeBeam, makeBomb, makeBox, makePin, makeRope, makeWheel, PART_COST, TOOLS } from './parts.js';

const DRAG_TOOLS = new Set(['beam', 'rod', 'rope']);
const MIN_DRAG = 24;

export class Input {
  constructor(canvas, world, sounds, onToolChange) {
    this.canvas = canvas;
    this.world = world;
    this.sounds = sounds;
    this.onToolChange = onToolChange;
    this.tool = 'beam';
    this.drag = null; // {x1, y1, x2, y2} while a drag tool is held
    this.grabbed = null; // particle being pulled
    this.grabTarget = null; // {x, y} mouse position in yard space
    this.mouse = { x: 0, y: 0 };
    this.keys = new Set();

    canvas.addEventListener('pointerdown', (e) => this.press(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.release(e));
    canvas.addEventListener('pointerleave', () => this.cancel());
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
  }

  setTool(id) {
    if (!TOOLS.some((t) => t.id === id)) return;
    this.tool = id;
    this.drag = null;
    this.grabbed = null;
    if (this.onToolChange) this.onToolChange(id);
  }

  /** Yard coordinates for a pointer event (canvas is scaled to fit). */
  yardPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.world.width,
      y: ((e.clientY - rect.top) / rect.height) * this.world.height,
    };
  }

  press(e) {
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.yardPoint(e);
    this.mouse = p;
    if (this.tool === 'grab') {
      const part = this.nearestPart(p.x, p.y, 90);
      if (part) {
        // Grab the particle nearest the cursor, not the part's centre.
        let best = part.particles[0];
        let bestD = Infinity;
        for (const q of part.particles) {
          const d = Math.hypot(q.x - p.x, q.y - p.y);
          if (d < bestD) {
            bestD = d;
            best = q;
          }
        }
        this.grabbed = best;
        this.grabTarget = p;
      }
      return;
    }
    if (this.tool === 'erase') {
      const part = this.world.partAt(p.x, p.y);
      if (part) {
        this.world.refund(part.kind);
        this.world.removePart(part);
        this.sounds.place();
      }
      return;
    }
    if (DRAG_TOOLS.has(this.tool)) {
      this.drag = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
      return;
    }
    this.drop(p.x, p.y);
  }

  move(e) {
    const p = this.yardPoint(e);
    this.mouse = p;
    if (this.drag) {
      this.drag.x2 = p.x;
      this.drag.y2 = p.y;
    }
    if (this.grabbed) this.grabTarget = p;
  }

  release(e) {
    const p = this.yardPoint(e);
    if (this.drag) {
      const { x1, y1, x2, y2 } = this.drag;
      this.drag = null;
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < MIN_DRAG) return;
      if (!this.world.canAfford(this.tool)) {
        this.flashBudget();
        return;
      }
      let part = null;
      if (this.tool === 'rope') part = makeRope(x1, y1, x2, y2);
      else part = makeBeam(x1, y1, x2, y2, this.tool);
      this.world.spend(this.tool);
      this.world.addPart(part);
      this.sounds.place();
    }
    this.grabbed = null;
    this.grabTarget = null;
  }

  cancel() {
    this.drag = null;
    this.grabbed = null;
    this.grabTarget = null;
  }

  drop(x, y) {
    if (!this.world.canAfford(this.tool)) {
      this.flashBudget();
      return;
    }
    let part = null;
    if (this.tool === 'ball') part = makeBall(x, y, 16);
    else if (this.tool === 'wheel') part = makeWheel(x, y, 24);
    else if (this.tool === 'box') part = makeBox(x, y, 44);
    else if (this.tool === 'pin') part = makePin(x, y);
    else if (this.tool === 'bomb') part = makeBomb(x, y);
    if (!part) return;
    this.world.spend(this.tool);
    this.world.addPart(part);
    this.sounds.place();
  }

  nearestPart(x, y, maxD) {
    let best = null;
    let bestD = maxD;
    for (const part of this.world.parts) {
      const c = part.centre();
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = part;
      }
    }
    return best;
  }

  /** Pull the grabbed particle toward the mouse each frame (a soft spring). */
  applyGrab() {
    if (!this.grabbed || !this.grabTarget) return;
    const p = this.grabbed;
    if (p.invMass === 0) return; // pinned parts do not move
    const dx = this.grabTarget.x - p.x;
    const dy = this.grabTarget.y - p.y;
    p.x += dx * 0.35;
    p.y += dy * 0.35;
  }

  flashBudget() {
    const el = document.getElementById('budget');
    if (!el) return;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 500);
  }

  key(e) {
    const k = e.key.toLowerCase();
    this.keys.add(k);
    const tool = TOOLS.find((t) => t.key.toLowerCase() === k);
    if (tool) {
      this.setTool(tool.id);
      return;
    }
    if (k === ' ') {
      e.preventDefault();
      this.world.paused = !this.world.paused;
      document.getElementById('pauseBtn').textContent = this.world.paused ? '▶ Play' : '⏸ Pause';
    } else if (k === 'c') {
      this.world.reset();
    } else if (k === 'w') {
      // Cycle the wind: calm → breeze → gale → calm.
      this.world.windTarget = this.world.windTarget === 0 ? 260 : this.world.windTarget === 260 ? 620 : 0;
      document.getElementById('windBtn').textContent = this.windLabel();
    } else if (k === 'm') {
      this.sounds.muted = !this.sounds.muted;
    }
  }

  windLabel() {
    if (this.world.windTarget === 0) return '🌬 Wind: calm';
    if (this.world.windTarget === 260) return '🌬 Wind: breeze';
    return '🌬 Wind: gale';
  }
}

export { PART_COST };
