// @ts-check
// knight.js — Procedural pixel-art Armored Knight, 3-hit Greatsword Combo, billowing crimson cape,
// armored dodge-roll somersault, and upgraded Armored Hollow Sentinel for Ashen Sanctum.

import { makeStyle, liveStyle, Z } from './engine/pixelcore.js';

const STYLE_ARMOR = liveStyle(Z.HERO);
const STYLE_CAPE = liveStyle(Z.HERO + 0.008);
const STYLE_SWORD = liveStyle(Z.HERO - 0.008);
const STYLE_EMIS = makeStyle({ z: Z.HERO - 0.014, emis: 155, occ: 0 });
const STYLE_ARC_OUT = makeStyle({ z: Z.HERO - 0.018, emis: 120, occ: 0 });
const STYLE_ARC_MID = makeStyle({ z: Z.HERO - 0.020, emis: 155, occ: 0 });
const STYLE_ARC_HOT = makeStyle({ z: Z.HERO - 0.022, emis: 195, occ: 0 });
const STYLE_ENEMY = liveStyle(Z.ACTOR);
const STYLE_ENEMY_EMIS = makeStyle({ z: Z.ACTOR - 0.012, emis: 150, occ: 0 });

const R = (/** @type {number} */ v) => Math.round(v);

/**
 * Dynamic multi-node trailing crimson knight cape (deterministic Verlet-style spring chain).
 * @param {number} [nodes]
 */
export function createKnightCape(nodes = 7) {
  const x = new Float32Array(nodes);
  const y = new Float32Array(nodes);
  const px = new Float32Array(nodes);
  const py = new Float32Array(nodes);
  const segLen = 3.2;
  return {
    n: nodes, x, y,
    reset(/** @type {number} */ ax, /** @type {number} */ ay, /** @type {number} */ facing = 1) {
      for (let i = 0; i < nodes; i++) {
        x[i] = px[i] = ax - facing * i * 2.2;
        y[i] = py[i] = ay + i * 2.1;
      }
    },
    update(/** @type {number} */ dt, /** @type {number} */ ax, /** @type {number} */ ay, /** @type {number} */ facing, /** @type {number} */ windX, /** @type {number} */ t) {
      x[0] = ax; y[0] = ay;
      for (let i = 1; i < nodes; i++) {
        const vx = (x[i] - px[i]) * 0.84;
        const vy = (y[i] - py[i]) * 0.84;
        px[i] = x[i]; py[i] = y[i];
        const wave = Math.sin(t * 7.5 - i * 0.9) * 0.35;
        const breeze = (-facing * 0.55 + windX * 0.025 + wave) * (0.6 + i * 0.12);
        x[i] += vx + breeze;
        y[i] += vy + 0.52 + Math.cos(t * 5.2 - i * 0.7) * 0.14;
      }
      // Distance constraints (3 passes keep cape taut & crisp)
      for (let k = 0; k < 3; k++) {
        x[0] = ax; y[0] = ay;
        for (let i = 1; i < nodes; i++) {
          const dx = x[i] - x[i - 1], dy = y[i] - y[i - 1];
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = (d - segLen) / d;
          if (i === 1) {
            x[i] -= dx * diff; y[i] -= dy * diff;
          } else {
            x[i - 1] += dx * diff * 0.35; y[i - 1] += dy * diff * 0.35;
            x[i] -= dx * diff * 0.65; y[i] -= dy * diff * 0.65;
          }
        }
      }
    },
    draw(/** @type {any} */ b, /** @type {number[]} */ crimson, /** @type {number} */ outline) {
      b.style(STYLE_CAPE);
      for (let i = 0; i < nodes - 1; i++) {
        const w0 = 2.6 + i * 0.75;
        const w1 = 2.6 + (i + 1) * 0.75;
        const x0 = R(x[i]), y0 = R(y[i]), x1 = R(x[i + 1]), y1 = R(y[i + 1]);
        // Dark outline underside
        b.tri(x0 - 1, y0, x1 - 1, y1 + 1, x1 + R(w1 * 0.6), y1 + R(w1) + 1, outline);
        // Main crimson cloth fold
        const col = i < 2 ? crimson[2] : (i % 2 === 0 ? crimson[3] : crimson[1]);
        b.tri(x0, y0, x0, y0 + R(w0), x1, y1 + R(w1), col);
        b.tri(x0, y0, x1, y1 + R(w1), x1, y1, i < 3 ? crimson[3] : crimson[2]);
      }
      // Tattered hem tails at the end
      const ex = R(x[nodes - 1]), ey = R(y[nodes - 1]);
      b.rect(ex - 2, ey + 1, 2, 3, crimson[1]);
      b.rect(ex + 1, ey + 2, 2, 2, crimson[2]);
    },
  };
}

/**
 * Draw a wide, dramatic multi-layered glowing crescent sword-slash smear arc.
 * @param {any} b @param {number} cx @param {number} cy @param {number} f
 * @param {number} a0 @param {number} a1 @param {number} rIn @param {number} rOut
 * @param {number[]} fire @param {number[]} gold @param {number} [hot]
 */
function drawCrescentArc(b, cx, cy, f, a0, a1, rIn, rOut, fire, gold, hot = 1) {
  const segs = 10;
  /** @param {number} ri @param {number} ro @param {number} s0 @param {number} s1 @param {number} col */
  const strip = (ri, ro, s0, s1, col) => {
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const ang0 = s0 + (s1 - s0) * t0;
      const ang1 = s0 + (s1 - s0) * t1;
      // Taper crescent thickness smoothly at the tail and thicken toward the leading blade edge
      const taper0 = Math.sin(t0 * Math.PI * 0.85) * (0.35 + 0.65 * t0);
      const taper1 = Math.sin(t1 * Math.PI * 0.85) * (0.35 + 0.65 * t1);
      const ri0 = ro - (ro - ri) * taper0;
      const ri1 = ro - (ro - ri) * taper1;
      const ax0 = R(cx + f * Math.cos(ang0) * ri0), ay0 = R(cy + Math.sin(ang0) * ri0);
      const bx0 = R(cx + f * Math.cos(ang0) * ro), by0 = R(cy + Math.sin(ang0) * ro);
      const ax1 = R(cx + f * Math.cos(ang1) * ri1), ay1 = R(cy + Math.sin(ang1) * ri1);
      const bx1 = R(cx + f * Math.cos(ang1) * ro), by1 = R(cy + Math.sin(ang1) * ro);
      b.tri(ax0, ay0, bx0, by0, bx1, by1, col);
      b.tri(ax0, ay0, bx1, by1, ax1, ay1, col);
    }
  };
  b.style(STYLE_ARC_OUT);
  strip(rIn, rOut, a0, a1, fire[2]);
  b.style(STYLE_ARC_MID);
  strip(rIn + (rOut - rIn) * 0.34, rOut, a0 + (a1 - a0) * 0.18, a1, fire[3]);
  if (hot > 0) {
    b.style(STYLE_ARC_HOT);
    strip(rIn + (rOut - rIn) * 0.64, rOut + 1, a0 + (a1 - a0) * 0.42, a1, gold[4]);
  }
}

/**
 * Draw a gleaming two-handed Greatsword (Claymore) from hand position (hx, hy) at angle `ang`.
 * @param {any} b @param {number} hx @param {number} hy @param {number} f @param {number} ang
 * @param {number} len @param {number[]} steel @param {number[]} gold @param {number} outline @param {boolean} [emberGlow]
 */
function drawGreatsword(b, hx, hy, f, ang, len, steel, gold, outline, emberGlow = false) {
  const dx = f * Math.cos(ang), dy = Math.sin(ang);
  const nx = -dy, ny = dx; // perpendicular
  const pomX = hx - dx * 5, pomY = hy - dy * 5;
  const gX = hx + dx * 3, gY = hy + dy * 3;
  const tipX = hx + dx * len, tipY = hy + dy * len;
  const shoulderX = hx + dx * (len - 4), shoulderY = hy + dy * (len - 4);

  b.style(STYLE_SWORD);
  // Dark steel outline behind blade
  b.line(R(pomX), R(pomY), R(tipX), R(tipY), 4, outline);
  // Wide tapering greatsword blade (two triangles forming a forged claymore profile)
  const wBase = 2.0, wMid = 1.4;
  b.tri(
    R(gX + nx * wBase), R(gY + ny * wBase),
    R(gX - nx * wBase), R(gY - ny * wBase),
    R(shoulderX + nx * wMid), R(shoulderY + ny * wMid),
    steel[3],
  );
  b.tri(
    R(gX - nx * wBase), R(gY - ny * wBase),
    R(shoulderX - nx * wMid), R(shoulderY - ny * wMid),
    R(shoulderX + nx * wMid), R(shoulderY + ny * wMid),
    steel[2],
  );
  // Pointed blade tip
  b.tri(
    R(shoulderX + nx * wMid), R(shoulderY + ny * wMid),
    R(shoulderX - nx * wMid), R(shoulderY - ny * wMid),
    R(tipX), R(tipY),
    steel[4],
  );
  // Gleaming sharp edge highlight along leading side
  b.line(R(gX + nx * 1.1), R(gY + ny * 1.1), R(tipX), R(tipY), 1, steel[4]);
  // Ornate gold crossguard & pommel
  b.line(R(gX - nx * 4.2), R(gY - ny * 4.2), R(gX + nx * 4.2), R(gY + ny * 4.2), 2, gold[3]);
  b.rect(R(pomX - 1), R(pomY - 1), 2, 2, gold[2]);

  if (emberGlow) {
    b.style(STYLE_EMIS);
    b.line(R(gX + dx * 4), R(gY + dy * 4), R(tipX), R(tipY), 1, gold[4]);
  }
}

/**
 * Draw an outlined pixel rectangle for crisp plate armor silhouettes.
 * @param {any} b @param {number} x @param {number} y @param {number} w @param {number} h @param {number} fill @param {number} outline
 */
function plateRect(b, x, y, w, h, fill, outline) {
  b.rect(R(x) - 1, R(y) - 1, R(w) + 2, R(h) + 2, outline);
  b.rect(R(x), R(y), R(w), R(h), fill);
}

/**
 * Render the full procedural Armored Knight hero with:
 * - Greathelm + crest + glowing visor slit
 * - Layered steel pauldrons, cuirass with gold heraldic trim, gauntlets & greaves
 * - Dynamic 3-Hit Greatsword Combo (Horizontal Cleave -> Rising Uppercut -> Overhead Slam)
 * - Spinning armored dodge-roll somersault
 * - Kneeling Bonfire Rest pose
 *
 * @param {any} b
 * @param {{ x: number, y: number, vx: number, vy: number, facing: number, grounded: boolean,
 *           t: number, runDist: number, slashTicks: number, slashMax: number, comboStep: number,
 *           rollTicks: number, rollMax: number, rollDir: number, restTicks: number, cape: any }} st
 * @param {{ steel: number[], legs: number[], gold: number[], fire: number[], crimson: number[], outline: number }} pal
 */
export function drawArmoredKnight(b, st, pal) {
  const { steel, legs, gold, fire, crimson, outline } = pal;
  const f = st.facing || 1;
  const x = R(st.x), y = R(st.y);

  // 1. Billowing Crimson Cape (drawn behind the armor)
  st.cape.draw(b, crimson, outline);

  // 2. Armored Dodge-Roll Somersault!
  if (st.rollTicks > 0) {
    const p = 1 - st.rollTicks / Math.max(1, st.rollMax);
    const cy = y - 10;
    const ang = p * Math.PI * 2 * st.rollDir;
    b.style(STYLE_ARMOR);
    // Compact spinning armored ball silhouette
    b.circle(x, cy, 8, outline);
    b.circle(x, cy, 7, steel[1]);
    // Rotating steel pauldron & helm glint strips
    const gx = R(x + Math.cos(ang) * 4), gy = R(cy + Math.sin(ang) * 4);
    b.circle(gx, gy, 3, steel[3]);
    b.rect(R(x - Math.cos(ang) * 4) - 1, R(cy - Math.sin(ang) * 4) - 1, 3, 3, gold[3]);
    // Tucked greatsword spinning along back
    drawGreatsword(b, x, cy, st.rollDir, ang - 1.4, 18, steel, gold, outline, false);
    return;
  }

  // 3. Kneeling Bonfire Rest Pose!
  if (st.restTicks > 0) {
    const breath = Math.round(Math.sin(st.t * 2.4) * 0.6);
    b.style(STYLE_ARMOR);
    // Kneeling greaves
    plateRect(b, x - 5, y - 6, 10, 5, legs[1], outline);
    plateRect(b, x - 3, y - 15 + breath, 7, 10, steel[2], outline);
    b.rect(x + f * 1, y - 14 + breath, 2, 7, gold[2]); // heraldic stripe
    // Bowed Greathelm
    plateRect(b, x - 3 + f, y - 22 + breath, 7, 7, steel[3], outline);
    b.rect(x + f * 2, y - 19 + breath, 3, 1, outline);
    b.style(STYLE_EMIS);
    b.rect(x + f * 3, y - 19 + breath, 2, 1, gold[4]);
    // Greatsword planted vertically in front of kneeling knight
    drawGreatsword(b, x + f * 8, y - 18, f, Math.PI * 0.5, 18, steel, gold, outline, true);
    return;
  }

  // 4. Compute pose kinematics (Idle, Run, Air, or 3-Hit Greatsword Combo)
  const speed = Math.abs(st.vx);
  const running = st.grounded && speed > 10;
  const breath = st.grounded && !running && st.slashTicks <= 0 ? Math.round(Math.sin(st.t * 3.1) * 0.7) : 0;
  const runPhase = st.runDist * 0.16;
  const bob = running ? Math.round(Math.abs(Math.sin(runPhase)) * 2) : 0;

  let leanX = running ? f * 2 : 0;
  let crouchY = bob;
  let swordAng = -2.25; // Default: iconic Dark Souls greatsword resting over shoulder!
  let handX = x - f * 2;
  let handY = y - 16 - crouchY;
  let swordLen = 24;
  let emberBlade = false;

  // 3-Hit Combo Animation Phases!
  let arcSpec = /** @type {null | { a0: number, a1: number, rIn: number, rOut: number, hot: number }} */ (null);
  if (st.slashTicks > 0) {
    const p = 1 - st.slashTicks / Math.max(1, st.slashMax);
    const step = st.comboStep || 1;
    if (step === 1) {
      // COMBO 1: Heavy Horizontal Cleave (windup -> sweeping cleave -> follow-through)
      if (p < 0.25) {
        const k = p / 0.25;
        leanX = -f * Math.round(2 * k);
        crouchY = 2;
        swordAng = -2.55 - 0.35 * k;
        handX = x - f * 5; handY = y - 15;
      } else if (p < 0.62) {
        const k = (p - 0.25) / 0.37;
        const ease = 1 - Math.pow(1 - k, 3);
        leanX = f * 4;
        crouchY = 1;
        swordAng = -2.3 + ease * 3.15;
        handX = x + f * 6; handY = y - 14;
        emberBlade = true;
        arcSpec = { a0: -1.65, a1: -1.35 + ease * 2.25, rIn: 11, rOut: 29, hot: 1 - k * 0.5 };
      } else {
        leanX = f * 3;
        crouchY = 1;
        swordAng = 0.88;
        handX = x + f * 5; handY = y - 13;
      }
    } else if (step === 2) {
      // COMBO 2: Rising Underhand Uppercut Slash (low crouch -> soaring upward cleave)
      if (p < 0.22) {
        const k = p / 0.22;
        leanX = -f * 2;
        crouchY = 3;
        swordAng = 1.45 + 0.35 * k;
        handX = x - f * 3; handY = y - 9;
      } else if (p < 0.60) {
        const k = (p - 0.22) / 0.38;
        const ease = 1 - Math.pow(1 - k, 3);
        leanX = f * 4;
        crouchY = -2;
        swordAng = 1.55 - ease * 3.35;
        handX = x + f * 6; handY = y - 17;
        emberBlade = true;
        arcSpec = { a0: 1.25, a1: 1.05 - ease * 2.55, rIn: 11, rOut: 30, hot: 1 - k * 0.4 };
      } else {
        leanX = f * 2;
        crouchY = -1;
        swordAng = -1.78;
        handX = x + f * 3; handY = y - 20;
      }
    } else {
      // COMBO 3: Overhead Greatsword Slam Finisher!
      swordLen = 26;
      if (p < 0.30) {
        const k = p / 0.30;
        leanX = -f * 2;
        crouchY = -2;
        swordAng = -1.75 - 0.45 * k;
        handX = x - f * 1; handY = y - 22;
        emberBlade = true;
      } else if (p < 0.62) {
        const k = (p - 0.30) / 0.32;
        const ease = 1 - Math.pow(1 - k, 4);
        leanX = f * 5;
        crouchY = 3;
        swordAng = -2.1 + ease * 2.75;
        handX = x + f * 7; handY = y - 12;
        emberBlade = true;
        arcSpec = { a0: -2.05, a1: -1.8 + ease * 2.45, rIn: 10, rOut: 34, hot: 1 };
      } else {
        // Heavy grounded follow-through
        leanX = f * 4;
        crouchY = 3;
        swordAng = 0.65;
        handX = x + f * 7; handY = y - 11;
      }
    }
  } else if (!st.grounded) {
    // Jump / Fall pose
    leanX = f * 1;
    crouchY = st.vy < 0 ? -1 : 1;
    swordAng = st.vy < 0 ? -2.4 : -1.9;
    handX = x - f * 1; handY = y - 16;
  } else if (running) {
    // Dynamic armored sprint: greatsword swept low/back ready to cleave
    swordAng = -2.55 + Math.sin(runPhase) * 0.14;
    handX = x - f * 3; handY = y - 15 - crouchY;
  }

  // Draw sword BEHIND armor when resting on shoulder during idle/run
  const swordBehind = st.slashTicks <= 0;
  if (swordBehind) {
    drawGreatsword(b, handX, handY, f, swordAng, swordLen, steel, gold, outline, false);
  }

  // 5. Draw Articulated Armored Legs (Greaves & Sabatons)
  b.style(STYLE_ARMOR);
  let l1x = x - f * 3, l1y = y, l2x = x + f * 3, l2y = y;
  if (!st.grounded) {
    l1x = x - f * 4; l1y = y - 3;
    l2x = x + f * 3; l2y = y - 1;
  } else if (st.slashTicks > 0) {
    // Wide planted combat stance
    l1x = x - f * 5; l2x = x + f * 6;
  } else if (running) {
    const s = Math.sin(runPhase);
    l1x = x + R(s * 6); l1y = y - Math.max(0, R(-Math.cos(runPhase) * 3));
    l2x = x - R(s * 6); l2y = y - Math.max(0, R(Math.cos(runPhase) * 3));
  }
  // Far leg (darker shaded steel)
  plateRect(b, l1x - 2, l1y - 10, 4, 10, legs[1], outline);
  b.rect(R(l1x - 1), R(l1y - 3), 4, 3, steel[1]); // sabaton boot
  // Near leg (brighter steel + knee cop)
  plateRect(b, l2x - 2, l2y - 10, 4, 10, steel[1], outline);
  b.rect(R(l2x - 1), R(l2y - 7), 3, 2, steel[3]); // knee cop glint
  b.rect(R(l2x - 1), R(l2y - 3), 4, 3, steel[2]);

  // 6. Layered Plate Cuirass + Tassets + Gold Heraldic Trim
  const tx = x + leanX;
  const ty = y - 20 + crouchY + breath;
  // Armored waist tassets
  plateRect(b, tx - 4, ty + 7, 8, 4, steel[1], outline);
  b.rect(tx - 4, ty + 7, 8, 1, gold[2]); // gold belt trim
  // Broad steel breastplate
  plateRect(b, tx - 4, ty, 9, 8, steel[2], outline);
  b.rect(tx - 3, ty + 1, 7, 3, steel[3]); // upper chest highlight
  b.rect(tx + f * 1, ty + 1, 2, 6, gold[3]); // vertical gold knight tabard trim

  // 7. Greathelm (Elite Knight / Sallet Helm + Crest + Glowing Visor Slit)
  const hx = tx + f * 1;
  const hy = ty - 8;
  // Steel neck gorget
  b.rect(hx - 3, hy + 6, 6, 2, steel[1]);
  // Main Greathelm dome
  plateRect(b, hx - 3, hy, 7, 7, steel[3], outline);
  // Pointed visor crown & brow ridge
  b.rect(hx - 2, hy - 1, 5, 1, steel[4]); // top steel crest glint
  b.rect(hx - f * 2, hy - 2, 3, 2, crimson[3]); // short crimson helm plume
  b.rect(hx - 1 + f * 1, hy + 2, 4, 4, steel[1]); // recessed visor faceplate
  b.rect(hx + f * 2, hy + 3, 3, 1, outline); // visor slit shadow
  b.style(STYLE_EMIS);
  b.rect(hx + f * 3, hy + 3, 2, 1, gold[4]); // subtle glowing ember eyes in visor

  // 8. Curved Steel Pauldron & Armored Gauntlet
  b.style(STYLE_ARMOR);
  const px0 = tx - f * 2, py0 = ty;
  plateRect(b, px0 - 3, py0 - 1, 6, 5, steel[3], outline);
  b.rect(px0 - 2, py0 - 1, 4, 2, steel[4]); // pauldron top steel rim
  b.rect(px0 - 2, py0 + 3, 5, 1, gold[2]); // pauldron gold edge
  // Gauntlet reaching to sword hilt
  plateRect(b, handX - 2, handY - 2, 4, 4, steel[3], outline);

  // 9. Draw Greatsword & Sweeping Glowing Crescent Slash Arc in front during attacks!
  if (!swordBehind) {
    drawGreatsword(b, handX, handY, f, swordAng, swordLen, steel, gold, outline, emberBlade);
    if (arcSpec) {
      drawCrescentArc(b, tx + f * 2, ty + 4, f, arcSpec.a0, arcSpec.a1, arcSpec.rIn, arcSpec.rOut, fire, gold, arcSpec.hot);
    }
  }
}

/**
 * Render the upgraded Armored Hollow Sentinel (tarnished iron plate, horned helm, glowing eyes, heavy Halberd).
 * @param {any} b
 * @param {{ x: number, y: number, facing: number, phase: number, attackTicks: number, hurtTicks: number }} s
 * @param {{ armor: number[], iron: number[], legs: number[], fire: number[], gold: number[], outline: number }} pal
 */
export function drawHollowSentinel(b, s, pal) {
  const { armor, iron, legs, fire, gold, outline } = pal;
  const f = s.facing || -1;
  const x = R(s.x), y = R(s.y);
  const stride = Math.sin(s.phase) * 5;
  const bob = Math.round(Math.abs(Math.sin(s.phase)) * 1.5);
  const hurt = s.hurtTicks > 0;
  const bodyCol = hurt ? gold[3] : armor[2];
  const hiCol = hurt ? gold[4] : armor[3];

  b.style(STYLE_ENEMY);
  // Tattered dark shroud behind sentinel
  b.tri(x - f * 3, y - 22 + bob, x - f * 10, y - 5, x - f * 2, y - 6, legs[1]);

  // Heavy iron legs
  plateRect(b, x + R(stride) - 2, y - 11, 4, 11, legs[1], outline);
  plateRect(b, x - R(stride) - 2, y - 11, 4, 11, armor[1], outline);

  // Broad tarnished plate cuirass
  const ty = y - 23 + bob;
  plateRect(b, x - 5, ty, 10, 12, bodyCol, outline);
  b.rect(x - 4, ty + 1, 8, 3, hiCol);
  // Spiked pauldron
  plateRect(b, x - f * 4 - 2, ty - 1, 6, 5, iron[3], outline);

  // Horned Hollow Knight Helm
  const hy = ty - 8;
  plateRect(b, x - 3, hy, 7, 7, iron[2], outline);
  // Twin curved iron horns
  b.line(x - 3, hy + 1, x - 6, hy - 4, 2, iron[3]);
  b.line(x + 3, hy + 1, x + 6, hy - 4, 2, iron[3]);
  // Glowing hollow eyes
  b.style(STYLE_ENEMY_EMIS);
  b.rect(x + f * 2, hy + 3, 2, 1, fire[3]);

  // Heavy Iron Halberd with telegraphed overhead wind-up & cleave
  b.style(STYLE_ENEMY);
  let hAng = -1.15;
  let drawArc = false;
  if (s.attackTicks > 0) {
    if (s.attackTicks > 18) {
      // Wind-up telegraph! Halberd raised high behind head
      hAng = -2.35;
      b.style(STYLE_ENEMY_EMIS);
      b.circle(x - f * 10, y - 34, 2, fire[3]);
      b.style(STYLE_ENEMY);
    } else if (s.attackTicks > 10) {
      // Active downward cleave!
      const k = (18 - s.attackTicks) / 8;
      hAng = -2.1 + k * 2.65;
      drawArc = true;
    } else {
      // Recovery hold
      hAng = 0.55;
    }
  }
  const hx = x + f * 3, hy0 = ty + 5;
  const dx = f * Math.cos(hAng), dy = Math.sin(hAng);
  const bx = hx - dx * 9, by = hy0 - dy * 9;
  const tx = hx + dx * 24, ty0 = hy0 + dy * 24;
  b.line(R(bx), R(by), R(tx), R(ty0), 2, iron[2]);
  // Halberd axe blade + spear tip
  const nx = -dy, ny = dx;
  b.tri(R(tx), R(ty0), R(tx - dx * 7 + nx * 6), R(ty0 - dy * 7 + ny * 6), R(tx - dx * 8), R(ty0 - dy * 8), iron[4]);
  b.line(R(tx), R(ty0), R(tx + dx * 5), R(ty0 + dy * 5), 2, iron[4]);

  if (drawArc) {
    drawCrescentArc(b, hx, hy0, f, -1.8, hAng, 14, 28, fire, gold, 0.4);
  }
}
