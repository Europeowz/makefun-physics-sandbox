// Tumbleyard boot: wires the world, the renderer, the input and the HUD
// together, then runs the fixed-timestep loop. Also honours ?shot=<name>,
// which stages a deterministic scene for screenshots and freezes the frame.

import { STEP, World } from './world.js';
import { drawWorld } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { PART_COST, TOOLS } from './parts.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = new World();
const sounds = new SoundBank();
const input = new Input(canvas, world, sounds, (id) => markTool(id));

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shotMode = shotName !== null;

// ---- toolbar ---------------------------------------------------------------
const toolbar = document.getElementById('toolbar');
for (const tool of TOOLS) {
  const btn = document.createElement('button');
  btn.className = 'tool';
  btn.dataset.tool = tool.id;
  btn.title = `${tool.hint}  [${tool.key}]`;
  btn.innerHTML = `<span class="cost">${PART_COST[tool.id] ?? '–'}</span>${tool.label}`;
  btn.addEventListener('click', () => input.setTool(tool.id));
  toolbar.appendChild(btn);
}

function markTool(id) {
  for (const btn of toolbar.querySelectorAll('.tool')) {
    btn.classList.toggle('active', btn.dataset.tool === id);
  }
  const tool = TOOLS.find((t) => t.id === id);
  document.getElementById('hint').textContent = tool ? tool.hint : '';
}
markTool('beam');

// ---- control buttons ---------------------------------------------------------
document.getElementById('pauseBtn').addEventListener('click', (e) => {
  world.paused = !world.paused;
  e.currentTarget.textContent = world.paused ? '▶ Play' : '⏸ Pause';
});
document.getElementById('windBtn').addEventListener('click', (e) => {
  world.windTarget = world.windTarget === 0 ? 260 : world.windTarget === 260 ? 620 : 0;
  e.currentTarget.textContent = input.windLabel();
});
document.getElementById('gravityBtn').addEventListener('click', (e) => {
  world.gravityScale = world.gravityScale === 1 ? 0.4 : world.gravityScale === 0.4 ? 1.6 : 1;
  e.currentTarget.textContent = world.gravityScale === 1 ? '🌍 Gravity: normal' : world.gravityScale === 0.4 ? '🌍 Gravity: moon' : '🌍 Gravity: heavy';
});
document.getElementById('soundBtn').addEventListener('click', (e) => {
  sounds.muted = !sounds.muted;
  e.currentTarget.textContent = sounds.muted ? '🔇 Sound: off' : '🔊 Sound: on';
});
document.getElementById('clearBtn').addEventListener('click', () => world.reset());
for (const btn of document.querySelectorAll('[data-scene]')) {
  btn.addEventListener('click', () => world.loadScene(btn.dataset.scene));
}

// ---- HUD ----------------------------------------------------------------------
const scoreEl = document.getElementById('score');
const budgetEl = document.getElementById('budget');
const goalsEl = document.getElementById('goals');
const statusEl = document.getElementById('status');

function renderGoals() {
  goalsEl.innerHTML = '';
  for (const goal of world.goals) {
    const li = document.createElement('li');
    li.className = goal.done ? 'done' : '';
    li.textContent = `${goal.done ? '✓' : '○'} ${goal.label} (+${goal.points})`;
    goalsEl.appendChild(li);
  }
}

let lastGoalState = '';
function refreshHud() {
  scoreEl.textContent = `★ ${world.score}`;
  budgetEl.textContent = `🧱 Budget: ${world.budget}`;
  const state = world.goals.map((g) => (g.done ? '1' : '0')).join('');
  if (state !== lastGoalState) {
    lastGoalState = state;
    renderGoals();
    const done = world.goals.filter((g) => g.done).length;
    statusEl.textContent = done === world.goals.length
      ? 'All goals complete! You cleared the yard.'
      : `${done} of ${world.goals.length} goals complete. Score ${world.score}.`;
  }
}
renderGoals();

// ---- screenshot mode -----------------------------------------------------------
if (shotMode) {
  stageShot(shotName, world);
  // Freeze on the staged frame: draw once, show the HUD over it.
  refreshHud();
  drawWorld(ctx, world, { drag: null, grabbed: null, mouse: { x: 0, y: 0 } });
  document.getElementById('shotTag').textContent = `Screenshot scene: ${shotName}`;
} else {
  // ---- live loop -----------------------------------------------------------------
  let accumulator = 0;
  let last = performance.now();
  let lastThudAt = 0;
  let lastSnapAt = 0;
  let lastBellRung = -10;
  let lastScore = 0;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += dt;
    const impacts = [];
    let snapped = false;
    while (accumulator >= STEP) {
      const before = world.snaps;
      input.applyGrab();
      world.step(STEP, impacts);
      if (world.snaps > before) snapped = true;
      accumulator -= STEP;
    }
    // Sounds, throttled so a collapse is a rumble, not a machine gun.
    if (impacts.length > 0 && now - lastThudAt > 90) {
      lastThudAt = now;
      const loudest = impacts.reduce((m, h) => Math.max(m, h.power), 0);
      sounds.thud(loudest);
    }
    if (snapped && now - lastSnapAt > 200) {
      lastSnapAt = now;
      sounds.snap();
    }
    if (world.bell && world.bell.rungAt !== lastBellRung) {
      lastBellRung = world.bell.rungAt;
      sounds.bell();
    }
    if (world.score !== lastScore) {
      lastScore = world.score;
      sounds.fanfare();
    }
    refreshHud();
    drawWorld(ctx, world, { drag: input.drag, grabbed: input.grabbed, mouse: input.mouse });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
