// Tumbleyard screenshot scenes behind ?shot=cover|build|collapse|flight.
// Each one plays the real game forward from a fresh world for a fixed number
// of steps, so the frame is what a short game really looks like — the same
// seed always gives the same frame. No scene is composited or edited.

import { STEP, World } from './world.js';
import { Link } from './physics.js';
import { makeBall, makeBeam, makeBomb, makeBox, makeCrateTower, makePin, makeRope, makeStar, makeWheel } from './parts.js';

const SAMPLE = STEP;

/**
 * Build the named scene in `world` and return { hud: {...} } — the score and
 * goal state to show over it. Any other name is the cover scene.
 */
export function stageShot(name, world) {
  world.clearPlayfield();
  const impacts = [];
  if (name === 'build') {
    buildWorkshop(world);
    for (let i = 0; i < 4 / SAMPLE; i++) world.step(SAMPLE, impacts);
    return { screen: 'play' };
  }
  if (name === 'collapse') {
    buildTower(world);
    for (let i = 0; i < 2.2 / SAMPLE; i++) world.step(SAMPLE, impacts);
    // A boom ball drops onto the tower and the whole thing comes down.
    world.addPart(makeBomb(600, 60));
    for (let i = 0; i < 1.6 / SAMPLE; i++) world.step(SAMPLE, impacts);
    return { screen: 'play' };
  }
  if (name === 'flight') {
    buildCatapultShot(world);
    for (let i = 0; i < 2.6 / SAMPLE; i++) world.step(SAMPLE, impacts);
    return { screen: 'play' };
  }
  // Cover: a busy yard mid-play — tower standing, wheel rolling for the
  // ring, rope hung, ball in the air. Stepped briefly so nothing has
  // settled flat yet.
  buildCover(world);
  for (let i = 0; i < 2.4 / SAMPLE; i++) world.step(SAMPLE, impacts);
  return { screen: 'play' };
}

/** A half-finished workshop: a neat row of crates, planks laid as ramps,
 *  a rope hung between two pins, a wheel rolling in and a ball dropping. */
function buildWorkshop(world) {
  world.addPart(makeBox(350, 748, 44));
  world.addPart(makeBox(410, 748, 44));
  world.addPart(makeBox(470, 748, 44));
  world.addPart(makeBeam(250, 760, 450, 720, 'beam'));
  world.addPart(makeBeam(560, 720, 760, 760, 'beam'));
  world.addPart(makeBeam(820, 760, 1020, 720, 'rod'));
  const pinA = makePin(700, 480);
  const pinB = makePin(900, 480);
  world.addPart(pinA);
  world.addPart(pinB);
  const rope = makeRope(722, 480, 878, 480);
  world.addPart(rope);
  world.links.push(new Link(pinA.particles[0], rope.particles[0], 'rod'));
  world.links.push(new Link(pinB.particles[0], rope.particles[rope.particles.length - 1], 'rod'));
  const wheel = makeWheel(200, 700, 24);
  wheel.rim.kick(4, 0);
  world.addPart(wheel);
  world.addPart(makeBall(1050, 200, 16));
  world.windTarget = 200;
}

/** A tall welded crate tower with a star on top, ready to be knocked over. */
function buildTower(world) {
  const tower = makeCrateTower(600, world.height - 150, 2, 3);
  world.addPart(tower);
  world.tower = tower;
  const star = makeStar(577, tower.top - 14);
  world.addPart(star);
  world.star = star;
  world.addPart(makeWheel(200, 700, 24));
  world.addPart(makeBall(950, 180, 16));
}

/** The catapult scene: arm pivoted, ball on the arm, tower in its path. */
function buildCatapultShot(world) {
  world.loadScene('catapult');
  // Drop a boom ball on the arm's short end to fire it.
  world.addPart(makeBomb(360, 300));
}

/** The cover: everything at once, mid-motion — the star tower standing,
 *  a ball perched on it, a ramp of planks, a rope hung between pins, a
 *  wheel rolling for the golden ring and a ball in the air. */
function buildCover(world) {
  const tower = makeCrateTower(600, world.height - 150, 2, 3);
  world.addPart(tower);
  world.tower = tower;
  const star = makeStar(577, tower.top - 14);
  world.addPart(star);
  world.star = star;
  world.addPart(makeBall(623, tower.top - 16, 16));
  world.addPart(makeBeam(180, 760, 310, 730, 'beam'));
  world.addPart(makeBox(350, 748, 44));
  world.addPart(makeBox(410, 748, 44));
  const pinA = makePin(700, 480);
  const pinB = makePin(900, 480);
  world.addPart(pinA);
  world.addPart(pinB);
  const rope = makeRope(722, 480, 878, 480);
  world.addPart(rope);
  world.links.push(new Link(pinA.particles[0], rope.particles[0], 'rod'));
  world.links.push(new Link(pinB.particles[0], rope.particles[rope.particles.length - 1], 'rod'));
  const wheel = makeWheel(980, 700, 24);
  wheel.rim.kick(3, 0);
  world.addPart(wheel);
  world.addPart(makeBall(760, 240, 16));
  world.addPart(makeBall(180, 180, 16));
  world.windTarget = 260;
}
