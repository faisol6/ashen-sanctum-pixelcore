// @ts-check
// Ashen Sanctum — Playable 2D Souls-like pixel-art game scene built with pixelcore v0.2.0 (WebGL2 deferred lighting).
// Controls: A/D or Arrows to walk, Space/W to jump, J/Z/Click to slash, Shift/K to dodge-roll, E to rest at Bonfire, Q for Estus.
import plan from './plan-data.js';
import { createKnightCape, drawArmoredKnight, drawHollowSentinel } from './knight.js';
import {
  createApp, STEP, setFrame, withUrlEnv, bakeScene, blockoutScene, planGrid, Z, OCC_CAST, FACE_MIN_H,
  rampFrom, buildPalette, registerPalette, mixRamps, litRamp, airRamps, hexToLinear, mergeEnv, keyLight,
  shapeRect, shapePoly, shapeEllipse, shapeProfile, shapeMask, shapeFn, shapeOp, shapeEdge,
  formFlat, formPlane, formRound, formRelief, patternOf, paintSurface,
  Plate, skyGradient, cloudField, starField, discBody, bakeRim, bakeOcclusion, areasFromEmitters,
  createTilemap, createMoverWorld, createPlatformer, createPilot, createVirtualInput, createCamera,
  createWaveCloth, waveClothAt, waveClothDraw,
  createWind, createLife, createLamp, createHanger, createSpan, createCollider, createParticles,
  createWeather, makeStyle, liveStyle, makeRng,
} from './engine/pixelcore.js';

const [W, H] = plan.size, S = setFrame(W, H), px = S.px;

// ---- 1. Plan, Collision Grid & Curated Souls-like Palette ------------------------------------------------------
const PLAY = (plan.planes.find((/** @type {any} */ p) => p.depth === 0 && p.name !== 'sky') ?? {}).name;
const isSlab = (/** @type {any} */ s) => s.plane === PLAY && s.material?.cast === 'slab' && s.figure !== true;
const B = blockoutScene(plan, { view: [W, H], figures: false });
const GRID = planGrid(plan, [W, H], { slopes: true });

// Material ramps (dark -> light, unlit mid-tones; lighting is computed by WebGL2!)
const SKY = rampFrom([0x0b121c, 0x14202e, 0x203240, 0x334956, 0x4c6670, 0x6c868d, 0x8ea4a8], 8);
const MOON = rampFrom([0x4c6270, 0x7c96a4, 0xb8ccd6, 0xe4eef2], 5);
const STONE = rampFrom([0x1c222a, 0x2e3640, 0x46505c, 0x626d7a, 0x828e9b, 0xa2aeb9], 7);
const STONE_DARK = rampFrom([0x141920, 0x242c36, 0x38424e, 0x505c6a, 0x6c7988], 6);
const MOSS = rampFrom([0x16241f, 0x253c30, 0x3c5844, 0x58745a, 0x789474], 5);
const IRON = rampFrom([0x10141a, 0x202732, 0x384250, 0x566474, 0x7d8d9e], 5);
const ASH = rampFrom([0x16181c, 0x2b2f36, 0x464c54, 0x686e78, 0x8e95a0], 5);
const FIRE = rampFrom([0x5a1808, 0xb03a10, 0xee741c, 0xffb24c, 0xffe694], 6);
const GOLD = rampFrom([0x3c2912, 0x6e4f24, 0xa87e3c, 0xd8b468, 0xf6de9c], 5);
const CRIMSON = rampFrom([0x1e060a, 0x420d14, 0x6e1820, 0x9c282e, 0xc44242], 5);
const FORE_INK = [0x090c11, 0x121720, 0x1d2532];

// Hero (Ashen Knight) & Hollow Sentinel ramps
const KNIGHT_SKIN = rampFrom([0x2d1f1c, 0x6a4e46, 0xa4887c, 0xd8beb0, 0xf2dfd4], 5);
const KNIGHT_STEEL = rampFrom([0x141a22, 0x2c3644, 0x4e5c6e, 0x7c8ca0, 0xb4c2d0], 5);
const KNIGHT_LEGS = rampFrom([0x0c0f15, 0x1c222c, 0x323c4a], 4);
const KNIGHT_HELM = rampFrom([0x181f28, 0x384452, 0x647486], 4);
const HOLLOW_ARMOR = rampFrom([0x1b1612, 0x3c3024, 0x624e38, 0x8c7454], 4);

// Lighting environment: cool moonlight key from upper-left + misty twilight haze + subtle shafts
const MOON_KEY = hexToLinear(0xa2bed8);
const FIRE_WARM = hexToLinear(0xff9240);
const GOLD_WARM = hexToLinear(0xffca72);
const HAZE_HEX = 0x526976;

const BASE_ENV = B.stack.apply({
  ...B.env,
  palette: 'ashen',
  ambient: { near: [0.08, 0.10, 0.14], far: [0.16, 0.21, 0.26] },
  fog: { near: hexToLinear(0x2d3e4a), far: hexToLinear(HAZE_HEX), start: 0.24, end: 0.96, density: 0.70 },
  sun: { color: MOON_KEY, intensity: 0.88 },
  litClamp: 0.86,
  areas: [],
  shafts: {
    color: hexToLinear(0x98b6c6),
    intensity: 0.24,
    dir: [0.46, 0.89],
    spacing: 112,
    width: 0.32,
    phase: 0.18,
    from: 0.26,
    to: 0.88,
  },
  bloom: { threshold: 0.72, intensity: 0.68, radius: 1.5, halo: 0 },
  lights: { dither: 0.015, wobble: 0.012 },
});
const ENV = withUrlEnv(mergeEnv(BASE_ENV, keyLight({ azimuth: 118, elevation: 38, behind: false, color: MOON_KEY, intensity: 0.88 })));

// Build palette with exact computed lit ramps (moonlight key + warm firelight pools + haze air)
const keyMax = MOON_KEY.map((c) => c * 0.88 * 1.65);
const fireMax = FIRE_WARM.map((c) => c * 1.3 * 2.2);
const goldMax = GOLD_WARM.map((c) => c * 1.05 * 1.9);
const nearFill = ENV.ambient.near;
const overKey = (/** @type {number[]} */ r, /** @type {number[]} */ lampCol, share = 0.50) =>
  litRamp(r, lampCol, {
    steps: 7, from: 0, to: 1, litClamp: ENV.litClamp,
    fill: nearFill.map((f, i) => f + MOON_KEY[i] * 0.88 * share),
  });

const PAL_COLORS = buildPalette({
  colors: [...FORE_INK, 0x0a0c11, 0xfff8dc, 0xffd27a],
  ramps: [
    SKY, MOON, STONE, STONE_DARK, MOSS, IRON, ASH, FIRE, GOLD, CRIMSON,
    KNIGHT_SKIN, KNIGHT_STEEL, KNIGHT_LEGS, KNIGHT_HELM, HOLLOW_ARMOR,
    ...mixRamps([STONE.slice(1, 6), MOSS.slice(1, 5), ASH.slice(1, 5)], [keyMax, fireMax], { steps: 5, from: 0, to: 1, fill: nearFill, litClamp: ENV.litClamp }),
    overKey(STONE.slice(2, 6), fireMax, 0.48),
    overKey(STONE_DARK.slice(1, 5), fireMax, 0.35),
    overKey(STONE.slice(2, 6), goldMax, 0.45),
    litRamp(STONE_DARK.slice(1, 5), keyMax, { steps: 4, from: 0, to: 1, fill: ENV.ambient.far, fog: ENV.fog.far, fogAmount: 0.55, litClamp: ENV.litClamp }),
    ...airRamps(SKY, ENV, { fogAt: [0.62, 0.90] }),
  ],
});
registerPalette('ashen', PAL_COLORS);

// ---- 2. Procedural Gothic Architecture Helpers -----------------------------------------------------------------

/** Pointed gothic lancet arch cutout shape (cx = arch centre, topY = apex, springY = arch spring, botY = bottom, halfW = inner half-width) */
function pointedArchShape(/** @type {number} */ cx, /** @type {number} */ topY, /** @type {number} */ springY, /** @type {number} */ botY, /** @type {number} */ halfW) {
  /** @type {number[][]} */ const pts = [];
  const steps = 8;
  pts.push([cx - halfW, botY]);
  pts.push([cx - halfW, springY]);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = cx - halfW * Math.pow(1 - t, 1.35);
    const y = springY - (springY - topY) * Math.sin(t * Math.PI * 0.5);
    pts.push([x, y]);
  }
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = cx + halfW * Math.pow(t, 1.35);
    const y = topY + (springY - topY) * (1 - Math.cos(t * Math.PI * 0.5));
    pts.push([x, y]);
  }
  pts.push([cx + halfW, botY]);
  return shapePoly(pts);
}

/** Paint a gothic stone pier with stepped plinth base & capital */
function paintGothicPillar(/** @type {any} */ pb, /** @type {number} */ cx, /** @type {number} */ topY, /** @type {number} */ botY, /** @type {number} */ w, /** @type {number} */ seed, /** @type {number} */ z, /** @type {number} */ occ = OCC_CAST) {
  const hw = w * 0.5;
  const shaft = shapeEdge(shapeRect(cx - hw, topY + 10, w, botY - topY - 22), { kind: 'chip', amp: 1.8, cell: 9, seed });
  paintSurface(pb, shaft, formRound({ of: 'cylinder', box: [cx - hw, topY + 10, w, botY - topY - 22] }), {
    ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [px(20), px(9)], seed: seed + 3 }), wear: 0.38, occ, seed: seed + 1,
  }, { z });
  // Carved stepped capital
  const cap = shapeEdge(shapePoly([
    [cx - hw - 6, topY], [cx + hw + 6, topY], [cx + hw + 5, topY + 6],
    [cx + hw + 2, topY + 12], [cx - hw - 2, topY + 12], [cx - hw - 5, topY + 6],
  ]), { kind: 'chip', amp: 1.2, cell: 7, seed: seed + 11 });
  paintSurface(pb, cap, formRelief({ shape: cap, bumps: [[0.03, 7]], seed: seed + 12 }), {
    ramp: STONE, body: 4, pattern: patternOf('courses', { cell: [px(14), px(6)], seed: seed + 13 }), wear: 0.3, occ, seed: seed + 14,
  }, { z: z - 0.01 });
  // Stepped base plinth
  const base = shapeEdge(shapePoly([
    [cx - hw - 2, botY - 14], [cx + hw + 2, botY - 14], [cx + hw + 6, botY - 7],
    [cx + hw + 7, botY + 2], [cx - hw - 7, botY + 2], [cx - hw - 6, botY - 7],
  ]), { kind: 'chip', amp: 1.2, cell: 7, seed: seed + 21 });
  paintSurface(pb, base, formRelief({ shape: base, bumps: [[0.035, 7]], seed: seed + 22 }), {
    ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [px(16), px(7)], seed: seed + 23 }), wear: 0.35, occ, seed: seed + 24,
  }, { z: z - 0.01 });
  // Moss tuft on capital ledge
  const mossCap = shapeEdge(shapeRect(cx - hw - 4, topY - 2, w * 0.55, 5), { kind: 'wobble', amp: 2, cell: 6, seed: seed + 31 });
  paintSurface(pb, mossCap, formRound({ of: 'dome', box: [cx - hw - 4, topY - 2, w * 0.55, 5] }), {
    ramp: MOSS, body: 2, pattern: patternOf('clumps', { cell: [px(5), px(4)], seed: seed + 32 }), wear: 0.25, occ: 0, seed: seed + 33,
  }, { z: z - 0.015 });
}

/** Paint a weathered gothic gravestone / broken cross */
function paintGravestone(/** @type {any} */ pb, /** @type {number} */ cx, /** @type {number} */ botY, /** @type {number} */ kind, /** @type {number} */ seed) {
  let sh;
  if (kind === 0) {
    // Gothic stone cross
    const stem = shapeRect(cx - 2, botY - 28, 5, 28);
    const arms = shapeRect(cx - 8, botY - 22, 17, 5);
    sh = shapeEdge(shapeOp(stem, arms, 'or'), { kind: 'chip', amp: 1.1, cell: 5, seed });
  } else if (kind === 1) {
    // Pointed gothic headstone leaning slightly
    sh = shapeEdge(shapePoly([
      [cx - 6, botY], [cx - 7, botY - 17], [cx - 1, botY - 24], [cx + 6, botY - 16], [cx + 6, botY],
    ]), { kind: 'chip', amp: 1.2, cell: 5, seed });
  } else {
    // Ruined stone obelisk / cairn
    sh = shapeEdge(shapePoly([
      [cx - 8, botY], [cx - 6, botY - 22], [cx + 1, botY - 30], [cx + 6, botY - 18], [cx + 8, botY],
    ]), { kind: 'chip', amp: 1.3, cell: 6, seed });
  }
  paintSurface(pb, sh, formRelief({ shape: sh, bumps: [[0.04, 5]], seed: seed + 2 }), {
    ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [px(10), px(6)], seed: seed + 3 }), wear: 0.42, occ: 0, seed: seed + 4,
  }, { z: Z.PROP });
}

// ---- 3. Custom Baked Stages ------------------------------------------------------------------------------------
const bg1Areas = /** @type {any[]} */ ([]);

/** @type {import('./engine/world/bake.js').StageDef} */
const skyStage = {
  name: 'sky',
  paint(ctx) {
    const P = ctx.layers.sky, seed = ctx.seed + 11;
    const moonX = Math.round(P.w * 0.30), moonY = Math.round(P.h * 0.16);
    skyGradient(P, 0, 0, P.w, P.h, SKY, { glow: { x: moonX, y: moonY, r: px(92), strength: 0.42 }, seed });
    starField(P, 0, 0, P.w, Math.round(P.h * 0.48), [SKY[5], MOON[2], MOON[3]], { density: 0.0022, seed: seed + 1 });
    const cl = new Plate(P.w, P.h);
    cloudField(cl, { top: Math.round(P.h * 0.05), bottom: Math.round(P.h * 0.46), cover: 0.32, tones: { shade: 1, body: 2, lit: 3, rim: 4 }, light: [-0.85, -0.5], seed: seed + 2 });
    cl.flush(P, [SKY[1], SKY[2], SKY[3], SKY[5]]);
    // Pale waxing moon peeking cleanly between the ruined cathedral spires
    discBody(P, moonX, moonY, px(12), MOON, { light: [-0.65, -0.35], phase: 0.78, seed: seed + 5 });
  },
};

/** @type {import('./engine/world/bake.js').StageDef} */
const bg3Stage = {
  name: 'bg3',
  paint(ctx) {
    const P = ctx.layers.bg3, seed = ctx.seed + 31, w = P.w, h = P.h;
    const z = B.stack.planes.find((p) => p.name === 'bg3')?.z ?? 0.90;
    // Jagged valley peaks + distant gothic citadel spires & ruined belltower
    const ridge = shapePoly([
      [0, h * 0.46], [w * 0.05, h * 0.32], [w * 0.11, h * 0.38],
      // Left cathedral spire silhouette
      [w * 0.145, h * 0.34], [w * 0.16, h * 0.12], [w * 0.175, h * 0.34],
      [w * 0.21, h * 0.36], [w * 0.32, h * 0.42],
      // Mid ruined belltower
      [w * 0.41, h * 0.36], [w * 0.42, h * 0.18], [w * 0.445, h * 0.14], [w * 0.47, h * 0.18], [w * 0.48, h * 0.36],
      [w * 0.56, h * 0.40], [w * 0.66, h * 0.28],
      // Far right citadel twin spires
      [w * 0.72, h * 0.32], [w * 0.74, h * 0.10], [w * 0.76, h * 0.30],
      [w * 0.79, h * 0.30], [w * 0.81, h * 0.16], [w * 0.83, h * 0.32],
      [w * 0.92, h * 0.36], [w, h * 0.42], [w, h], [0, h],
    ]);
    // Carve small gothic belfry lancet window in the mid tower
    const belfryVoid = pointedArchShape(w * 0.445, h * 0.20, h * 0.24, h * 0.31, 6);
    const mass = shapeOp(ridge, belfryVoid, 'sub');
    paintSurface(P, mass, formFlat(), { ramp: STONE_DARK, body: 2, occ: 0, seed }, { z });
    bakeRim(P, { dir: ENV.sun.dir, color: 0x8ea8b6, plane: true, width: 2, minThick: 6, flank: 8, steps: 2, amount: 0.48 });
  },
};

/** @type {import('./engine/world/bake.js').StageDef} */
const bg2Stage = {
  name: 'bg2',
  paint(ctx) {
    const P = ctx.layers.bg2, seed = ctx.seed + 51, w = P.w, h = P.h;
    const z = B.stack.planes.find((p) => p.name === 'bg2')?.z ?? 0.62;
    // Ruined Gothic Cathedral Nave Colonnade with open pointed lancet bays so sky/mist shines through
    const bays = [
      { x: 8, bw: 112, top: 38, archX: 64, archW: 26, archTop: 68 },
      { x: 185, bw: 138, top: 30, archX: 254, archW: 34, archTop: 62 },
      { x: 382, bw: 148, top: 34, archX: 456, archW: 36, archTop: 64 },
      { x: 585, bw: 130, top: 40, archX: 650, archW: 32, archTop: 72 },
    ];
    for (let i = 0; i < bays.length; i++) {
      const b = bays[i];
      if (b.x > w + 10) continue;
      // Stepped ruined roofline
      const wall = shapeEdge(shapePoly([
        [b.x, h], [b.x, b.top + 12], [b.x + 14, b.top], [b.x + b.bw * 0.38, b.top + 4],
        [b.x + b.bw * 0.52, b.top + 14], [b.x + b.bw * 0.72, b.top + 6],
        [b.x + b.bw - 8, b.top + 16], [b.x + b.bw, b.top + 22], [b.x + b.bw, h],
      ]), { kind: 'chip', amp: 2.2, cell: 10, seed: seed + i * 7 });
      const archCut = pointedArchShape(b.archX, b.archTop, b.archTop + 34, h + 4, b.archW);
      const shaped = shapeOp(wall, archCut, 'sub');
      paintSurface(P, shaped, formRelief({ shape: shaped, bumps: [[0.025, 10]], seed: seed + i * 13 }), {
        ramp: STONE_DARK, body: 3, pattern: patternOf('courses', { cell: [px(26), px(10)], seed: seed + i * 17 }), wear: 0.35, occ: 0, seed: seed + i * 19,
      }, { z });
    }
    bakeRim(P, { dir: ENV.sun.dir, color: 0x90a8b6, plane: true, width: 2, minThick: 8, flank: 9, steps: 2, amount: 0.52 });
  },
};

/** @type {import('./engine/world/bake.js').StageDef} */
const bg1Stage = {
  name: 'bg1',
  paint(ctx) {
    const P = ctx.layers.bg1, seed = ctx.seed + 71, w = P.w, h = P.h;
    const z = B.stack.planes.find((p) => p.name === 'bg1')?.z ?? 0.34;
    // Ruined gothic buttress piers & broken abbey walls with glowing amber lancet windows
    const walls = [
      { x: 56, bw: 78, top: 88, win: false },
      { x: 248, bw: 112, top: 58, win: true, wx: 304, wy: 112 },
      { x: 468, bw: 118, top: 64, win: true, wx: 526, wy: 116 },
      { x: 660, bw: 100, top: 76, win: false },
    ];
    for (let i = 0; i < walls.length; i++) {
      const m = walls[i];
      if (m.x > w + 10) continue;
      const body = shapeEdge(shapePoly([
        [m.x, h], [m.x, m.top + 10], [m.x + 16, m.top], [m.x + m.bw * 0.6, m.top + 6],
        [m.x + m.bw, m.top + 18], [m.x + m.bw, h],
      ]), { kind: 'chip', amp: 2.0, cell: 9, seed: seed + i * 11 });
      paintSurface(P, body, formRelief({ shape: body, bumps: [[0.03, 8]], seed: seed + i * 13 }), {
        ramp: STONE_DARK, body: 2, pattern: patternOf('courses', { cell: [px(22), px(9)], seed: seed + i * 15 }), wear: 0.4, occ: 0, seed: seed + i * 17,
      }, { z });

      // Moss growth draping along broken upper ledges
      const moss = shapeEdge(shapeRect(m.x + 8, m.top + 4, m.bw * 0.55, 8), { kind: 'wobble', amp: 3, cell: 7, seed: seed + i * 29 });
      paintSurface(P, moss, formRound({ of: 'dome', box: [m.x + 8, m.top + 4, m.bw * 0.55, 8] }), {
        ramp: MOSS, body: 2, pattern: patternOf('clumps', { cell: [px(6), px(5)], seed: seed + i * 31 }), wear: 0.25, occ: 0, seed: seed + i * 33,
      }, { z: z - 0.01 });

      // Glowing gothic lancet window with dark stone tracery bars
      if (m.win && m.wx !== undefined && m.wy !== undefined) {
        const outerRecess = pointedArchShape(m.wx, m.wy - 18, m.wy - 4, m.wy + 26, 13);
        paintSurface(P, outerRecess, formFlat(), { ramp: STONE_DARK, body: 0, occ: 0, seed: seed + i }, { z: z - 0.005 });
        const pane = pointedArchShape(m.wx, m.wy - 14, m.wy - 2, m.wy + 23, 9);
        // Stone mullions carved out of glowing glass
        const mullionV = shapeRect(m.wx - 1, m.wy - 14, 2, 38);
        const mullionH1 = shapeRect(m.wx - 10, m.wy + 2, 20, 2);
        const mullionH2 = shapeRect(m.wx - 10, m.wy + 13, 20, 2);
        const glass = shapeOp(shapeOp(shapeOp(pane, mullionV, 'sub'), mullionH1, 'sub'), mullionH2, 'sub');
        paintSurface(P, glass, formFlat(), { ramp: FIRE, body: 3, emis: 102, occ: 0, seed: seed + i * 41 }, { z: z - 0.01 });
      }
    }
    bakeRim(P, { dir: ENV.sun.dir, color: 0x869caa, plane: true, width: 2, minThick: 8, flank: 7, steps: 2, amount: 0.45 });
    bg1Areas.length = 0;
    const bg1Plane = B.stack.planes.find((p) => p.name === 'bg1');
    bg1Areas.push(...areasFromEmitters(P, { max: 4, gain: 0.22, spread: 0.85, parallax: bg1Plane?.parallax ?? 0.6, view: [W, H] }));
  },
};

/** @type {import('./engine/world/bake.js').StageDef} */
const groundStage = {
  name: 'ground',
  paint(ctx) {
    const P = ctx.layers.surface, s = /** @type {NonNullable<typeof ctx.surface>} */ (ctx.surface), seed = ctx.seed;
    const body = shapeMask(s.solid, s.w, s.h);
    const crust = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && s.up[y * s.w + x] <= 3 ? 1 : 0));
    paintSurface(P, body, formRelief({ surface: s, round: px(8), bumps: [[0.025 / S.k, S.len(9)], [0.06 / S.k, S.len(4)]], seed }),
      { ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [px(36), px(7)], seed: seed + 1 }), wear: 0.42, occ: 255, seed: seed + 1 }, { z: Z.SURFACE });
    // Top lit stone flagstones the Ashen Knight walks on
    paintSurface(P, crust, formPlane({ pitch: 58 }),
      { ramp: STONE, body: 4, pattern: patternOf('courses', { cell: [px(24), px(4)], seed: seed + 7 }), wear: 0.25, occ: 255, seed: seed + 7 }, { z: Z.SURFACE, ztest: false });
    // Moss patches clinging to flagstone edges
    const rng = makeRng(seed + 101);
    for (let x = 28; x < s.w - 30; x += 34 + Math.floor(rng() * 38)) {
      let topY = -1;
      for (let y = 180; y < s.h; y++) if (s.solid[y * s.w + x]) { topY = y; break; }
      if (topY < 0) continue;
      const mw = 10 + Math.floor(rng() * 14);
      const patch = shapeEdge(shapeRect(x, topY - 1, mw, 4), { kind: 'wobble', amp: 1.5, cell: 4, seed: seed + x });
      paintSurface(P, patch, formPlane({ pitch: 52 }), {
        ramp: MOSS, body: 2, pattern: patternOf('clumps', { cell: [4, 3], seed: seed + x }), wear: 0.2, occ: 0, seed: seed + x,
      }, { z: Z.SURFACE - 0.005 });
    }
  },
};

/** @type {import('./engine/world/bake.js').StageDef} */
const sanctumStage = {
  name: 'sanctum',
  paint(ctx) {
    const P = ctx.layers.surface, seed = ctx.seed + 201;
    const floorLeft = 238, floorBridge = 230, floorRight = 238;

    // 1. Rear wrought-iron gothic courtyard fence behind bonfire courtyard (Z.WALL, occ: 0)
    for (let fx = 72; fx <= 300; fx += 14) {
      const h = (fx % 28 === 0) ? 44 : 36;
      const bar = shapeRect(fx, floorLeft - h, 2, h);
      paintSurface(P, bar, formFlat(), { ramp: IRON, body: 1, occ: 0, seed: seed + fx }, { z: Z.WALL });
      // Spearhead finial
      const tip = shapePoly([[fx - 1, floorLeft - h], [fx + 1, floorLeft - h - 5], [fx + 3, floorLeft - h]]);
      paintSurface(P, tip, formFlat(), { ramp: IRON, body: 2, occ: 0, seed: seed + fx + 1 }, { z: Z.WALL });
    }
    paintSurface(P, shapeRect(68, floorLeft - 28, 238, 2), formFlat(), { ramp: IRON, body: 1, occ: 0, seed }, { z: Z.WALL });
    paintSurface(P, shapeRect(68, floorLeft - 10, 238, 2), formFlat(), { ramp: IRON, body: 1, occ: 0, seed }, { z: Z.WALL });

    // 2. Left Ruined Gothic Archway (Opening view left anchor, x = 8..88)
    paintGothicPillar(P, 38, 52, floorLeft, 34, seed + 10, Z.PROP + 0.04, OCC_CAST);
    // Broken pointed arch ribs springing rightward from the left pier
    const leftSpringer = shapeEdge(shapePoly([
      [14, 32], [116, 32], [108, 48], [86, 56], [66, 72], [54, 96], [14, 96],
    ]), { kind: 'chip', amp: 2.2, cell: 8, seed: seed + 15 });
    const leftArchCut = pointedArchShape(112, 54, 88, 120, 56);
    const leftArch = shapeOp(leftSpringer, leftArchCut, 'sub');
    paintSurface(P, leftArch, formRelief({ shape: leftArch, bumps: [[0.03, 8]], seed: seed + 16 }), {
      ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [px(20), px(8)], seed: seed + 17 }), wear: 0.4, occ: OCC_CAST, seed: seed + 18,
    }, { z: Z.PROP + 0.03 });

    // 3. Weathered Gravestones & Crosses
    paintGravestone(P, 108, floorLeft, 0, seed + 41);
    paintGravestone(P, 134, floorLeft, 1, seed + 42);
    paintGravestone(P, 248, floorLeft, 2, seed + 43);
    paintGravestone(P, 276, floorLeft, 0, seed + 44);
    paintGravestone(P, 608, floorBridge, 1, seed + 45);
    paintGravestone(P, 742, floorRight, 0, seed + 46);

    // 4. SACRED BONFIRE SHRINE (Hero Landmark at x = 182, floor = 238)
    const bx = 182, by = floorLeft;
    // Stone shrine fire-ring base
    const fireRing = shapeEdge(shapePoly([
      [bx - 22, by], [bx - 20, by - 6], [bx + 20, by - 6], [bx + 22, by],
    ]), { kind: 'chip', amp: 1.2, cell: 6, seed: seed + 60 });
    paintSurface(P, fireRing, formRelief({ shape: fireRing, bumps: [[0.04, 5]], seed: seed + 61 }), {
      ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [10, 5], seed: seed + 62 }), wear: 0.35, occ: 0, seed: seed + 63,
    }, { z: Z.PROP - 0.01 });
    // Domed mound of dark ash & charred embers
    const ashMound = shapeEdge(shapeEllipse(bx, by - 6, 17, 10), { kind: 'wobble', amp: 1.8, cell: 5, seed: seed + 64 });
    const ashClip = shapeRect(bx - 20, by - 20, 40, 16);
    paintSurface(P, shapeOp(ashMound, ashClip, 'and'), formRound({ of: 'dome', box: [bx - 17, by - 16, 34, 16] }), {
      ramp: ASH, body: 2, pattern: patternOf('clumps', { cell: [4, 3], seed: seed + 65 }), wear: 0.3, occ: 0, seed: seed + 66,
    }, { z: Z.PROP - 0.015 });
    // Glowing ember coals nestled inside ash
    const coals = shapeEdge(shapeEllipse(bx, by - 10, 8, 4), { kind: 'wobble', amp: 1.2, cell: 3, seed: seed + 67 });
    paintSurface(P, coals, formFlat(), { ramp: FIRE, body: 3, emis: 118, occ: 0, seed: seed + 68 }, { z: Z.PROP - 0.02 });
    // Coiled Iron Bonfire Sword thrust diagonally into the mound!
    const blade = shapePoly([
      [bx - 1, by - 10], [bx + 2, by - 10], [bx + 7, by - 36], [bx + 4, by - 36],
    ]);
    const guard = shapePoly([
      [bx - 1, by - 34], [bx + 12, by - 32], [bx + 12, by - 29], [bx - 1, by - 31],
    ]);
    const hilt = shapePoly([
      [bx + 4, by - 36], [bx + 7, by - 36], [bx + 9, by - 43], [bx + 6, by - 43],
    ]);
    const sword = shapeOp(shapeOp(blade, guard, 'or'), hilt, 'or');
    paintSurface(P, sword, formFlat(), { ramp: IRON, body: 3, occ: 0, seed: seed + 69 }, { z: Z.PROP - 0.025 });

    // 5. GRAND GOTHIC NAVE ARCHWAY (x = 310..540)
    paintGothicPillar(P, 336, 56, floorLeft, 36, seed + 80, Z.PROP + 0.04, OCC_CAST);
    paintGothicPillar(P, 508, 56, floorBridge, 36, seed + 81, Z.PROP + 0.04, OCC_CAST);
    // Pointed ribbed stone arch overhead spanning between the two pillars (keystone around x = 422)
    const archBlock = shapeEdge(shapePoly([
      [308, 22], [358, 16], [422, 12], [486, 18], [536, 26], [536, 98], [308, 98],
    ]), { kind: 'chip', amp: 2.2, cell: 9, seed: seed + 82 });
    const naveOpening = pointedArchShape(422, 46, 86, 112, 68);
    const naveArch = shapeOp(archBlock, naveOpening, 'sub');
    paintSurface(P, naveArch, formRelief({ shape: naveArch, bumps: [[0.03, 9]], seed: seed + 83 }), {
      ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [px(24), px(9)], seed: seed + 84 }), wear: 0.4, occ: OCC_CAST, seed: seed + 85,
    }, { z: Z.PROP + 0.03 });

    // 6. Mossy Broken Stone Bridge Balustrade behind raised bridge (x = 448..630)
    const parapet = shapeEdge(shapePoly([
      [448, floorBridge], [448, floorBridge - 26], [496, floorBridge - 24],
      [536, floorBridge - 18], [574, floorBridge - 26], [628, floorBridge - 22], [628, floorBridge],
    ]), { kind: 'chip', amp: 2.0, cell: 8, seed: seed + 90 });
    paintSurface(P, parapet, formRelief({ shape: parapet, bumps: [[0.03, 7]], seed: seed + 91 }), {
      ramp: STONE_DARK, body: 3, pattern: patternOf('courses', { cell: [px(18), px(7)], seed: seed + 92 }), wear: 0.42, occ: 0, seed: seed + 93,
    }, { z: Z.WALL });

    // 7. Sanctum Brazier Pedestal (Second screen, x = 668, floor = 238)
    const rx = 668, ry = floorRight;
    const ped = shapeProfile(rx, ry - 48, 48, (t) => (t < 0.14 ? 13 : t > 0.82 ? 14 : 8 + Math.sin(t * Math.PI) * 2));
    paintSurface(P, shapeEdge(ped, { kind: 'chip', amp: 1.1, cell: 6, seed: seed + 110 }), formRound({ of: 'cylinder', box: [rx - 14, ry - 48, 28, 48] }), {
      ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [px(12), px(7)], seed: seed + 111 }), wear: 0.35, occ: 0, seed: seed + 112,
    }, { z: Z.PROP });
    const bowl = shapePoly([[rx - 14, ry - 54], [rx + 14, ry - 54], [rx + 10, ry - 46], [rx - 10, ry - 46]]);
    paintSurface(P, bowl, formRound({ of: 'cylinder', box: [rx - 14, ry - 54, 28, 8] }), { ramp: IRON, body: 2, occ: 0, seed: seed + 113 }, { z: Z.PROP - 0.01 });
    paintSurface(P, shapeEllipse(rx, ry - 55, 8, 3), formFlat(), { ramp: FIRE, body: 3, emis: 115, occ: 0, seed: seed + 114 }, { z: Z.PROP - 0.015 });

    // 8. MONUMENTAL CATHEDRAL BOSS FOG GATE ALTAR (Far right goal, x = 800..932)
    const gx = 866, gy = floorRight;
    paintGothicPillar(P, gx - 42, 68, gy, 24, seed + 130, Z.PROP + 0.02, 0);
    paintGothicPillar(P, gx + 42, 68, gy, 24, seed + 131, Z.PROP + 0.02, 0);
    // Pointed gothic cathedral portal gable
    const gable = shapeEdge(shapePoly([
      [gx - 58, 74], [gx, 26], [gx + 58, 74], [gx + 56, 128], [gx - 56, 128],
    ]), { kind: 'chip', amp: 2.0, cell: 8, seed: seed + 132 });
    const portalVoid = pointedArchShape(gx, 66, 114, gy + 2, 30);
    const gateGable = shapeOp(gable, portalVoid, 'sub');
    paintSurface(P, gateGable, formRelief({ shape: gateGable, bumps: [[0.035, 8]], seed: seed + 133 }), {
      ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [px(20), px(8)], seed: seed + 134 }), wear: 0.36, occ: 0, seed: seed + 135,
    }, { z: Z.PROP + 0.01 });
    // Ethereal Sacred Gold Boss Fog Gate Veil inside the portal
    const fogVeil = pointedArchShape(gx, 72, 116, gy, 27);
    paintSurface(P, fogVeil, formFlat(), {
      ramp: GOLD, body: 1, pattern: patternOf('streaks', { cell: [px(6), px(22)], seed: seed + 136 }), emis: 86, occ: 0, seed: seed + 137,
    }, { z: Z.PROP + 0.06 });

    // Contact & crevice occlusion so pillars, stones & shrines sit grounded
    bakeOcclusion(P, { radius: 8, strength: 0.45 });
  },
};

/** @type {import('./engine/world/bake.js').StageDef} */
const foreStage = {
  name: 'fore',
  paint(ctx) {
    const P = ctx.layers.fore, seed = ctx.seed + 301, w = P.w, h = P.h;
    const z = B.stack.planes.find((p) => p.name === 'fore')?.z ?? 0.14;
    // Shattered overhanging gothic arch stone corner at top-left (3 dark unlit ink tones)
    const canopy = shapeEdge(shapePoly([
      [0, 0], [116, 0], [82, 16], [52, 34], [24, 62], [8, 92], [0, 102],
    ]), { kind: 'chip', amp: 2.5, cell: 10, seed });
    paintSurface(P, canopy, formRelief({ shape: canopy, bumps: [[0.04, 10]], seed: seed + 1 }), {
      ramp: FORE_INK, body: 1, light: { unlit: true }, occ: 0, seed: seed + 2,
    }, { z, shade: { light: [-0.6, -0.8], steps: 1 } });

    // Low crumbling broken parapet rocks along the very bottom frame edge
    const lowRuin = shapeEdge(shapePoly([
      [0, h - 18], [46, h - 22], [92, h - 12], [184, h - 15], [274, h - 10],
      [364, h - 18], [448, h - 11], [548, h - 17], [656, h - 12], [776, h - 18],
      [884, h - 13], [w, h - 16], [w, h], [0, h],
    ]), { kind: 'chip', amp: 2.2, cell: 11, seed: seed + 9 });
    paintSurface(P, lowRuin, formRelief({ shape: lowRuin, bumps: [[0.03, 9]], seed: seed + 10 }), {
      ramp: FORE_INK, body: 1, light: { unlit: true }, occ: 0, seed: seed + 11,
    }, { z, shade: { light: [-0.5, -0.9], steps: 1 } });
  },
};

// ---- 4. Ashen Knight Hero & Patrolling Hollow Sentinel ---------------------------------------------------------
const AH = px(28), HERO_H = AH >= 20 && AH < FACE_MIN_H + 2 ? FACE_MIN_H + 2 : AH;
const END = Math.ceil(HERO_H / 2);
const MAP = createTilemap(GRID, { inset: END });
const KNIGHT_PAL = { steel: KNIGHT_STEEL, legs: KNIGHT_LEGS, gold: GOLD, fire: FIRE, crimson: CRIMSON, outline: 0x0a0c11 };
const SENTINEL_PAL = { armor: HOLLOW_ARMOR, iron: IRON, legs: KNIGHT_LEGS, fire: FIRE, gold: GOLD, outline: 0x0a0c11 };

// Tattered Crimson Cathedral Banners (wave cloth)
const BANNER_L = createWaveCloth({ cols: 5, rows: 7, w: 12, h: 38, pin: 'top' });
const BANNER_R = createWaveCloth({ cols: 5, rows: 7, w: 12, h: 36, pin: 'top' });
const BANNER_GATE = createWaveCloth({ cols: 5, rows: 8, w: 13, h: 44, pin: 'top' });

const IDLE = createVirtualInput(['left', 'right', 'up', 'down', 'jump']);
const STYLE_CLOTH = liveStyle(Z.PROP - 0.02);
const STYLE_FIRE = makeStyle({ z: Z.PROP - 0.03, emis: 125, occ: 0 });
const STYLE_GOLD = makeStyle({ z: Z.PROP + 0.04, emis: 112, occ: 0 });

// ---- 5. Minimal Procedural Web Audio (unlocked on user input) --------------------------------------------------
let audioCtx = /** @type {AudioContext | null} */ (null);
function playSfx(/** @type {'slash'|'hit'|'roll'|'bonfire'|'estus'} */ kind) {
  if (typeof window === 'undefined') return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (!audioCtx || audioCtx.state === 'suspended') { audioCtx?.resume().catch(() => {}); }
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.connect(g); g.connect(audioCtx.destination);
    if (kind === 'slash') {
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(340, t); osc.frequency.exponentialRampToValueAtTime(95, t + 0.13);
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.start(t); osc.stop(t + 0.15);
    } else if (kind === 'hit') {
      osc.type = 'triangle'; osc.frequency.setValueAtTime(190, t); osc.frequency.exponentialRampToValueAtTime(52, t + 0.16);
      g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      osc.start(t); osc.stop(t + 0.18);
    } else if (kind === 'roll') {
      osc.type = 'sine'; osc.frequency.setValueAtTime(140, t); osc.frequency.exponentialRampToValueAtTime(60, t + 0.12);
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.start(t); osc.stop(t + 0.14);
    } else if (kind === 'bonfire' || kind === 'estus') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'bonfire' ? 220 : 330, t);
      osc.frequency.exponentialRampToValueAtTime(kind === 'bonfire' ? 440 : 520, t + 0.45);
      g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.start(t); osc.stop(t + 0.56);
    }
  } catch { /* ignore headless audio errors */ }
}

// ---- 6. HUD Helper (safe no-op in Node headless runs) ----------------------------------------------------------
let bannerTimer = 0;
function showBanner(/** @type {string} */ title, /** @type {string} */ sub = '') {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('banner');
  const t = document.getElementById('banner-title');
  const s = document.getElementById('banner-sub');
  if (!el || !t || !s) return;
  t.textContent = title;
  s.textContent = sub;
  el.classList.add('show');
  bannerTimer = 2.6;
}

function updateHud(/** @type {any} */ sim) {
  if (typeof document === 'undefined') return;
  const hpEl = document.getElementById('hp-fill');
  const stEl = document.getElementById('st-fill');
  const esEl = document.getElementById('estus-n');
  const soEl = document.getElementById('souls-n');
  const prEl = document.getElementById('prompt');
  const snEl = document.getElementById('sentinel-tag');
  if (hpEl) hpEl.style.width = `${Math.max(0, Math.min(100, sim.hp))}%`;
  if (stEl) stEl.style.width = `${Math.max(0, Math.min(100, sim.stamina))}%`;
  if (esEl) esEl.textContent = String(sim.estus);
  if (soEl) soEl.textContent = String(sim.souls);
  if (snEl) snEl.textContent = sim.sentinel.alive ? `SENTINEL HP ${sim.sentinel.hp}/5` : 'SENTINEL SLAIN';
  if (prEl) {
    const nearBonfire = Math.abs(sim.ctl.anim.x - 182) < 34;
    const nearGate = sim.ctl.anim.x > 820;
    if (nearBonfire) { prEl.textContent = '[E] REST AT SACRED BONFIRE'; prEl.classList.add('show'); }
    else if (nearGate) { prEl.textContent = 'TRAVERSE THE GOLDEN FOG GATE'; prEl.classList.add('show'); }
    else { prEl.classList.remove('show'); }
  }
  if (bannerTimer > 0) {
    bannerTimer -= STEP;
    if (bannerTimer <= 0) document.getElementById('banner')?.classList.remove('show');
  }
}

// ---- 7. Game Simulation & Living World -------------------------------------------------------------------------
function standAt(/** @type {number} */ x) {
  for (let e = (END >> 3) + 1, tx = Math.max(e, Math.min(GRID.w - 1 - e, x >> 3)); tx < GRID.w - e; tx++)
    for (let ty = 1; ty < GRID.h; ty++) if (GRID.kinds[ty * GRID.w + tx] === 1 && GRID.kinds[(ty - 1) * GRID.w + tx] === 0) return [tx * 8 + 4, ty * 8];
  return [x, GRID.pxH - 8];
}

// Track extra Souls-like action key edges & on-screen pad controls cleanly in browser
const actionQueue = { slash: false, roll: false, bonfire: false, estus: false };
let activeInput = /** @type {any} */ (null);
const PAD_KEY_MAP = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space' };
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'KeyX') actionQueue.slash = true;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') actionQueue.roll = true;
    else if (e.code === 'KeyE') actionQueue.bonfire = true;
    else if (e.code === 'KeyQ') actionQueue.estus = true;
  });
  window.addEventListener('mousedown', (e) => {
    if (e.button === 0 && e.target === document.getElementById('view')) {
      document.getElementById('view')?.focus();
      actionQueue.slash = true;
    }
  });
  for (const btn of document.querySelectorAll('.pad-btn[data-hold]')) {
    const key = /** @type {'left'|'right'|'jump'} */ (btn.getAttribute('data-hold'));
    const code = PAD_KEY_MAP[key];
    const set = (/** @type {boolean} */ on) => {
      btn.classList.toggle('active', on);
      activeInput?.handleKey?.(code, on);
    };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); set(true); document.getElementById('view')?.focus(); });
    btn.addEventListener('pointerup', () => set(false));
    btn.addEventListener('pointerleave', () => set(false));
    btn.addEventListener('pointercancel', () => set(false));
  }
  for (const btn of document.querySelectorAll('.pad-btn[data-act]')) {
    const act = /** @type {'slash'|'roll'|'bonfire'|'estus'} */ (btn.getAttribute('data-act'));
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); actionQueue[act] = true; document.getElementById('view')?.focus(); });
  }
}

const LIGHTS = [
  { name: 'bonfire', x: 182, y: 218, radius: 155, color: FIRE_WARM, kind: 'point', intensity: 1.15 },
  { name: 'nave_lantern', x: 422, y: 122, radius: 145, color: hexToLinear(0xffaa54), kind: 'point', intensity: 1.0 },
  { name: 'brazier', x: 668, y: 178, radius: 145, color: hexToLinear(0xff8c3a), kind: 'point', intensity: 1.05 },
  { name: 'fog_gate', x: 866, y: 176, radius: 160, color: GOLD_WARM, kind: 'point', intensity: 0.95, soft: true },
];

function createSim(/** @type {any} */ app) {
  const seed = app.seed, demo = !!app.param('demo', false), [sx, sy] = standAt(108), goal = GRID.pxW - px(44);
  const poseDemo = String(app.param('pose', ''));
  const cam = createCamera({ viewW: W, viewH: H, seed });

  const sim = {
    cam, goal, done: false, stuck: 0, t: 0,
    hp: 100, stamina: 100, estus: 3, souls: 120,
    slashTicks: 0, slashMax: 20, slashHit: false, comboStep: 1, comboWindow: 0, slamImpact: false,
    rollTicks: 0, rollMax: 16, rollDir: 1, restTicks: 0, hitstop: 0, bonfireGlow: 0, gateReached: false,
    runDist: 0, cape: createKnightCape(7), windOut: new Float32Array(2),
    sentinel: { x: 632, y: 230, vx: 22, facing: -1, hp: 5, alive: true, hurtTicks: 0, attackTicks: 0, phase: 0 },
    world: /** @type {any} */ (null), ctl: /** @type {any} */ (null), pilot: /** @type {any} */ (null),
    life: /** @type {any} */ (null), wind: /** @type {any} */ (null), ps: /** @type {any} */ (null),
    emberId: 0, soulId: 0,
    reset() {
      sim.t = 0; sim.done = false; sim.stuck = 0;
      sim.hp = 100; sim.stamina = 100; sim.estus = 3; sim.souls = 120;
      sim.slashTicks = 0; sim.slashMax = 20; sim.slashHit = false; sim.comboStep = 1; sim.comboWindow = 0; sim.slamImpact = false;
      sim.rollTicks = 0; sim.rollMax = 16; sim.restTicks = 0; sim.hitstop = 0; sim.bonfireGlow = 0; sim.gateReached = false;
      sim.runDist = 0;
      sim.sentinel = { x: 632, y: 230, vx: 22, facing: -1, hp: 5, alive: true, hurtTicks: 0, attackTicks: 0, phase: 0 };

      sim.world = createMoverWorld(MAP);
      sim.ctl = createPlatformer(sim.world, sx - 4, sy - 16, { onEvent: (/** @type {string} */ type, /** @type {any} */ e) => app.events.emit(type, e) });
      sim.pilot = createPilot(sim.ctl, [{ to: goal }], { onEvent: (/** @type {string} */ type) => { if (type === 'stuck') sim.stuck++; } });
      sim.cape.reset(sim.ctl.anim.x, sim.ctl.anim.y - 18, 1);

      sim.wind = createWind({ x: S.len(12), gust: S.len(18), seed });
      ENV.areas.length = 0;
      ENV.areas.push(...bg1Areas);
      sim.ps = createParticles({ max: 260, seed });
      sim.emberId = sim.ps.define({
        colors: [FIRE[4], FIRE[3], FIRE[2], FIRE[1]],
        life: [0.45, 1.3], speed: [16, 46], dir: [-130, -50], gravity: -12, drag: 0.45, size: [1, 2], blend: 'add',
      });
      sim.soulId = sim.ps.define({
        colors: [GOLD[4], GOLD[3], GOLD[2]],
        life: [0.5, 1.3], speed: [22, 62], dir: [0, 360], gravity: -28, drag: 1.2, size: [2, 3], blend: 'add',
      });

      const col = createCollider({ tilemap: MAP });
      sim.life = createLife({ wind: sim.wind, events: app.events, collider: col, view: [W, H], seed, layers: B.stack });

      // 1. Sacred Bonfire Lamp
      sim.life.add(createLamp({
        x: 182, y: 218, color: FIRE_WARM, intensity: 1.2, radius: 155,
        model: 'flame', important: true, name: 'bonfire',
      }));
      // 2. Swinging Wrought-Iron Nave Lantern hanging from the Gothic Arch keystone
      sim.life.add(createHanger({
        x: 422, y: 50, len: 68, preset: 'lantern', colors: IRON, seed: seed + 12,
        amp: 4, period: 3.6, ring: 1.8, bump: true,
        light: { color: hexToLinear(0xffaa54), intensity: 1.05, radius: 150, model: 'flame', name: 'nave_lantern' },
      }));
      // 3. Draped iron chains between nave piers & ruins
      sim.life.add(createSpan({ x0: 54, y0: 76, x1: 318, y1: 64, sag: 26, colors: IRON, seed: seed + 20, z: Z.PROP + 0.01 }));
      sim.life.add(createSpan({ x0: 526, y0: 66, x1: 822, y1: 82, sag: 28, colors: IRON, seed: seed + 21, z: Z.PROP + 0.01 }));
      // 4. Sanctum Brazier Lamp
      sim.life.add(createLamp({
        x: 668, y: 178, color: hexToLinear(0xff8c3a), intensity: 1.1, radius: 145,
        model: 'flame', name: 'brazier',
      }));
      // 5. Golden Boss Fog Gate Light
      sim.life.add(createLamp({
        x: 866, y: 176, color: GOLD_WARM, intensity: 0.80, radius: 155,
        model: 'steady', soft: true, name: 'fog_gate',
      }));
      // 6. Drifting Sanctuary Ash Weather across depth sheets
      sim.life.add(createWeather(sim.ps, {
        kind: 'ash', density: 0.55, collider: col, view: [W, H], seed: seed + 30,
        colors: [0x7e8e98, 0xb8c6ce, 0xffaa54],
      }));

      cam.setScene({ pxW: GRID.pxW, pxH: GRID.pxH });
      cam.snap(sim.ctl.body);
      if (typeof document !== 'undefined') showBanner('ASHEN SANCTUM', 'PIXELCORE v0.2.0 · WEBGL2 REAL-TIME 2D LIGHTING');
    },
    step(/** @type {number} */ dt, /** @type {any} */ input) {
      sim.t += dt;
      const { world, ctl, pilot, life, wind, ps, sentinel } = sim;

      // Crisp hitstop freeze frame on heavy greatsword impacts
      if (sim.hitstop > 0) {
        sim.hitstop--;
        ps.update(dt * 0.35);
        cam.update(dt, ctl.body);
        return;
      }

      // Optional URL pose showcase for automated screenshot verification
      const tick = Math.round(sim.t / STEP);
      if (poseDemo === 'slash1' && tick === 48) { sim.comboStep = 1; sim.slashMax = 20; sim.slashTicks = 12; }
      if (poseDemo === 'slash3' && tick === 48) { sim.comboStep = 3; sim.slashMax = 26; sim.slashTicks = 14; }

      // Consume 3-Hit Greatsword Combo & Souls-like actions
      if (actionQueue.slash) {
        actionQueue.slash = false;
        const canChain = sim.slashTicks > 0 && sim.slashTicks <= 8;
        if ((sim.slashTicks <= 0 || canChain) && sim.rollTicks <= 0 && sim.stamina >= 18) {
          sim.restTicks = 0;
          if (canChain || sim.comboWindow > 0) sim.comboStep = (sim.comboStep % 3) + 1;
          else sim.comboStep = 1;
          sim.slashMax = sim.comboStep === 3 ? 26 : 20;
          sim.slashTicks = sim.slashMax;
          sim.comboWindow = sim.slashMax + 20;
          sim.slashHit = false;
          sim.slamImpact = false;
          sim.stamina = Math.max(0, sim.stamina - (sim.comboStep === 3 ? 24 : 18));
          playSfx('slash');
        }
      }
      if (actionQueue.roll) {
        actionQueue.roll = false;
        if (sim.rollTicks <= 0 && sim.stamina >= 24) {
          sim.restTicks = 0; sim.slashTicks = 0;
          sim.rollMax = 16; sim.rollTicks = 16;
          sim.rollDir = ctl.anim.facing || 1;
          sim.stamina = Math.max(0, sim.stamina - 24);
          ps.burst(sim.emberId, ctl.anim.x, ctl.anim.y - 2, 5);
          playSfx('roll');
        }
      }
      if (actionQueue.bonfire) {
        actionQueue.bonfire = false;
        if (Math.abs(ctl.anim.x - 182) < 42) {
          sim.hp = 100; sim.stamina = 100; sim.estus = 3; sim.bonfireGlow = 48; sim.restTicks = 90;
          ps.burst(sim.soulId, 182, 220, 28);
          playSfx('bonfire');
          showBanner('BONFIRE LIT', 'HP & ESTUS FLASK RESTORED');
        }
      }
      if (actionQueue.estus) {
        actionQueue.estus = false;
        if (sim.estus > 0 && sim.hp < 100) {
          sim.estus -= 1; sim.hp = Math.min(100, sim.hp + 45);
          ps.burst(sim.soulId, ctl.anim.x, ctl.anim.y - 14, 18);
          playSfx('estus');
        }
      }

      // Stamina regen & timers
      if (sim.slashTicks <= 0 && sim.rollTicks <= 0) sim.stamina = Math.min(100, sim.stamina + 34 * dt);
      if (sim.slashTicks > 0) sim.slashTicks--;
      if (sim.comboWindow > 0) sim.comboWindow--;
      if (sim.bonfireGlow > 0) sim.bonfireGlow--;
      if (sim.restTicks > 0) {
        if (Math.abs(ctl.anim.vx) > 6 || !ctl.anim.grounded) sim.restTicks = 0;
        else sim.restTicks--;
      }

      world.update(dt);
      if (demo) pilot.update(dt);
      ctl.update(dt, demo ? pilot.input : input);

      // Forward lunge during active sword-swing frames + ground impact on Combo 3 Overhead Slam!
      if (sim.slashTicks > 0) {
        const p = 1 - sim.slashTicks / Math.max(1, sim.slashMax);
        const f = ctl.anim.facing || 1;
        if (p >= 0.24 && p <= 0.52) {
          ctl.body.x = Math.max(END, Math.min(GRID.pxW - END - 8, ctl.body.x + f * (sim.comboStep === 3 ? 1.8 : 1.35)));
        }
        if (sim.comboStep === 3 && p >= 0.52 && !sim.slamImpact) {
          sim.slamImpact = true;
          ps.burst(sim.emberId, ctl.anim.x + f * 20, ctl.anim.y - 3, 22);
          ps.burst(sim.soulId, ctl.anim.x + f * 20, ctl.anim.y - 5, 10);
          cam.shake?.(4.5, 0.16);
          playSfx('hit');
        }
      }

      // Dodge-roll armored somersault impulse
      if (sim.rollTicks > 0) {
        sim.rollTicks--;
        ctl.body.x = Math.max(END, Math.min(GRID.pxW - END - 8, ctl.body.x + sim.rollDir * 2.8));
      }

      if (ctl.body.y > GRID.pxH + px(40)) { ctl.body.x = sx - 4; ctl.body.y = sy - 16; }
      if (ctl.anim.x >= goal) {
        sim.done = true;
        if (!sim.gateReached && !demo) {
          sim.gateReached = true;
          showBanner('FOG GATE REACHED', 'BEYOND LIES THE LORD OF CINDERS');
        }
      }

      // Track armored run distance & update billowing crimson cape
      if (ctl.anim.grounded && Math.abs(ctl.anim.vx) > 8) sim.runDist += Math.abs(ctl.anim.vx) * dt;
      const wOut = sim.windOut;
      wind.sample(ctl.anim.x, ctl.anim.y - 16, wOut);
      const capeAnchorX = ctl.anim.x - (ctl.anim.facing || 1) * 3;
      const capeAnchorY = sim.rollTicks > 0 ? ctl.anim.y - 10 : ctl.anim.y - 19;
      sim.cape.update(dt, capeAnchorX, capeAnchorY, ctl.anim.facing || 1, wOut[0] - ctl.anim.vx * 0.4, sim.t);

      // Bonfire & brazier ember streams (deterministic by tick)
      if (tick % 6 === 0) ps.burst(sim.emberId, 182 + ((tick % 5) - 2), 220, 1);
      if (tick % 8 === 0) ps.burst(sim.emberId, 668 + ((tick % 3) - 1), 178, 1);
      ps.update(dt);

      // Update Patrolling Armored Hollow Sentinel
      if (sentinel.alive) {
        const dx = ctl.anim.x - sentinel.x;
        const dist = Math.abs(dx);
        if (sentinel.hurtTicks > 0) sentinel.hurtTicks--;
        else if (dist < 125 && !demo) {
          sentinel.facing = dx >= 0 ? 1 : -1;
          if (dist > 26 && sentinel.attackTicks <= 0) sentinel.x += sentinel.facing * 26 * dt;
          else if (sentinel.attackTicks <= 0) sentinel.attackTicks = 38;
        } else {
          sentinel.x += sentinel.vx * dt;
          if (sentinel.x < 548) { sentinel.x = 548; sentinel.vx = 22; sentinel.facing = 1; }
          if (sentinel.x > 736) { sentinel.x = 736; sentinel.vx = -22; sentinel.facing = -1; }
        }
        sentinel.x = Math.max(528, Math.min(760, sentinel.x));
        sentinel.y = MAP.groundBelow(sentinel.x, 200, H) ?? 238;
        sentinel.phase += dt * (sentinel.attackTicks > 0 ? 1.5 : 4.2);

        // Sentinel Halberd cleave hit check (respects dodge-roll invulnerability)
        if (sentinel.attackTicks > 0) {
          sentinel.attackTicks--;
          if (sentinel.attackTicks === 14 && dist < 30 && sim.rollTicks <= 0 && !demo) {
            sim.hp = Math.max(10, sim.hp - 18);
            cam.shake?.(3.5, 0.14);
            playSfx('hit');
          }
        }
        // Knight 3-Hit Greatsword hit check (Combo 3 deals 2 damage!)
        if (sim.slashTicks > 0 && !sim.slashHit) {
          const p = 1 - sim.slashTicks / Math.max(1, sim.slashMax);
          if (p >= 0.28 && p <= 0.62) {
            const reach = sim.comboStep === 3 ? 34 : 28;
            const hitX = ctl.anim.x + (ctl.anim.facing || 1) * 18;
            if (Math.abs(hitX - sentinel.x) < reach && Math.abs(ctl.anim.y - sentinel.y) < 30) {
              sim.slashHit = true;
              const dmg = sim.comboStep === 3 ? 2 : 1;
              sentinel.hp -= dmg;
              sentinel.hurtTicks = 16;
              sentinel.x += (ctl.anim.facing || 1) * (sim.comboStep === 3 ? 18 : 11);
              sim.hitstop = sim.comboStep === 3 ? 5 : 3;
              cam.shake?.(sim.comboStep === 3 ? 5.0 : 2.8, 0.14);
              ps.burst(sim.emberId, sentinel.x, sentinel.y - 16, sim.comboStep === 3 ? 24 : 14);
              playSfx('hit');
              if (sentinel.hp <= 0) {
                sentinel.alive = false;
                sim.souls += 450;
                ps.burst(sim.soulId, sentinel.x, sentinel.y - 16, 40);
                showBanner('FOE VANQUISHED', '+450 SOULS ACQUIRED');
              }
            }
          }
        }
      }

      // Animate waving crimson cathedral banners in the sanctuary wind
      waveClothAt(BANNER_L, sim.t * 0.42, { amp: 2.8, waves: 1.5, sag: 0.08 });
      waveClothAt(BANNER_R, sim.t * 0.38 + 0.35, { amp: 2.5, waves: 1.4, sag: 0.08 });
      waveClothAt(BANNER_GATE, sim.t * 0.35 + 0.7, { amp: 3.0, waves: 1.6, sag: 0.08 });

      life.actor(ctl.body, ctl.anim.vx, ctl.anim.vy);
      life.update(dt, cam);
      cam.update(dt, ctl.body);
      updateHud(sim);
    },
  };
  sim.reset();
  return sim;
}

// ---- 8. Render Live Souls-like Details (Flames, Banners, Armored Knight, Sentinel, Fog Gate) -------------------
function drawFlameCluster(/** @type {any} */ b, /** @type {number} */ cx, /** @type {number} */ baseY, /** @type {number} */ t, /** @type {number} */ scale = 1) {
  b.style(STYLE_FIRE);
  const f1 = Math.round(Math.sin(t * 11) * 1.6);
  const f2 = Math.round(Math.cos(t * 15 + 1.2) * 1.4);
  const h1 = Math.round((13 + Math.sin(t * 9) * 2.5) * scale);
  const h2 = Math.round((9 + Math.cos(t * 13) * 2) * scale);
  b.tri(cx - 5 * scale, baseY, cx + 5 * scale, baseY, cx + f1, baseY - h1, FIRE[2]);
  b.tri(cx - 3 * scale, baseY, cx + 4 * scale, baseY, cx + f2, baseY - h2, FIRE[3]);
  b.rect(Math.round(cx - 2 * scale), Math.round(baseY - 4 * scale), Math.round(4 * scale), Math.round(4 * scale), FIRE[4]);
}

let lifeStats = () => /** @type {any} */ (null);

function level(/** @type {any} */ app) {
  const baked = bakeScene({
    grid: GRID,
    layers: B.stack.layers,
    stages: [skyStage, bg3Stage, bg2Stage, bg1Stage, groundStage, sanctumStage, foreStage],
    view: [W, H],
    size: B.size,
    seed: B.seed,
  });
  const sim = createSim(app);
  lifeStats = () => sim.life.stats;
  return {
    camera: sim.cam,
    enter() {
      app.renderer.setEnvironment(ENV);
      app.renderer.preloadPalette('ashen');
      app.setLayers(baked);
    },
    update(/** @type {number} */ dt) { sim.step(dt, app.input); },
    time(/** @type {number} */ t) {
      sim.reset();
      for (let i = 0, n = Math.round(t / STEP); i < n; i++) sim.step(STEP, IDLE);
    },
    render(/** @type {any} */ r) {
      const b = r.batch;
      // 1. Live kits behind the hero (chains, hanging iron lantern, lamps)
      sim.life.draw(b, 0, r.camera);

      // 2. Tattered Crimson Cathedral Banners rippling in wind
      b.style(STYLE_CLOTH);
      waveClothDraw(b, BANNER_L, 354, 72, CRIMSON, { dir: 1 });
      waveClothDraw(b, BANNER_R, 480, 72, CRIMSON, { dir: 1 });
      waveClothDraw(b, BANNER_GATE, 818, 92, CRIMSON, { dir: 1 });

      // 3. Sacred Bonfire & Sanctum Brazier live flames
      drawFlameCluster(b, 182, 224, sim.t, sim.bonfireGlow > 0 ? 1.45 : 1.05);
      drawFlameCluster(b, 668, 182, sim.t + 1.4, 0.9);

      // 4. Shimmering Boss Fog Gate ethereal wisps
      b.style(STYLE_GOLD);
      for (let i = 0; i < 4; i++) {
        const wx = 846 + i * 12 + Math.round(Math.sin(sim.t * 2.2 + i * 1.7) * 2);
        const wy = 116 + ((Math.round(sim.t * 14 + i * 27) % 108));
        b.rect(wx, 232 - (wy - 116), 3, 14, GOLD[3]);
      }

      // 5. Patrolling Armored Hollow Sentinel + Heavy Halberd
      if (sim.sentinel.alive) {
        drawHollowSentinel(b, sim.sentinel, SENTINEL_PAL);
      }

      // 6. Armored Ashen Knight Hero + Billowing Crimson Cape + 3-Hit Greatsword Combo
      const A = sim.ctl.anim;
      drawArmoredKnight(b, {
        x: A.x, y: A.y, vx: A.vx, vy: A.vy, facing: A.facing || 1, grounded: !!A.grounded,
        t: sim.t, runDist: sim.runDist,
        slashTicks: sim.slashTicks, slashMax: sim.slashMax, comboStep: sim.comboStep,
        rollTicks: sim.rollTicks, rollMax: sim.rollMax, rollDir: sim.rollDir,
        restTicks: sim.restTicks, cape: sim.cape,
      }, KNIGHT_PAL);

      // 7. Front kits, particles, weather, lights & spill areas
      sim.life.draw(b, 1);
      sim.life.drawFx(r.fx);
      sim.ps.drawInto(b, r.fx);
      sim.life.lights(r);
      sim.life.areas(ENV);
    },
    inspect() {
      const A = sim.ctl.anim;
      return {
        x: Math.round(A.x), y: Math.round(A.y), vx: Math.round(A.vx), vy: Math.round(A.vy),
        grounded: !!A.grounded, state: A.state, pose: sim.slashTicks > 0 ? `combo${sim.comboStep}` : (sim.rollTicks > 0 ? 'roll' : A.state),
        camX: Math.round(sim.cam.x), goal: sim.goal, inset: END, done: sim.done, stuck: sim.stuck,
        hp: sim.hp, souls: sim.souls, sentinelAlive: sim.sentinel.alive,
        warnings: [...B.warnings, ...sim.life.warnings], lamps: LIGHTS.length, regions: B.regions.length,
        life: { ...sim.life.stats },
      };
    },
    boxes() {
      const A = sim.ctl.anim;
      const list = [{ name: 'hero', role: 'hero', state: sim.slashTicks > 0 ? `combo${sim.comboStep}` : A.state, x: A.x - px(9), y: A.y - HERO_H - 2, w: px(18), h: HERO_H + 2 }];
      if (sim.sentinel.alive) list.push({ name: 'sentinel', role: 'npc', state: 'patrol', x: sim.sentinel.x - px(9), y: sim.sentinel.y - HERO_H - 4, w: px(18), h: HERO_H + 4 });
      return list;
    },
  };
}

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const app = await createApp({
  canvas, width: W, height: H, seed: B.seed, scenes: { level }, initial: 'level',
  input: { preset: 'platformer' }, rendererOptions: { depth: B.stack.depth },
  audio: { manifest: {}, storageKey: 'ashen.audio' },
});
const page = /** @type {any} */ (globalThis).__px;
if (page) { page.life = () => lifeStats(); page.lights = () => LIGHTS; }
activeInput = app.input;
app.start();
if (typeof document !== 'undefined') document.getElementById('loading')?.classList.add('hide');
canvas.focus();
