/**
 * High-DPI painterly 2D Canvas animation engine inspired by Sky: Children of the Light.
 * Renders a seamless 30.0-second cinematic Christmas story for Quỳnh Ngô, followed by
 * a tranquil living winter loop after t >= 30.0s.
 */

import {CANDLE_IGNITE_TIME, FILM_DURATION} from '../data/storyContent';

interface Star {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  brightness: number;
  warmth: number;
}

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  drift: number;
  phase: number;
  depth: number;
}

interface Lantern {
  x: number;
  y: number;
  scale: number;
  speedY: number;
  phase: number;
  hue: 'amber' | 'peach' | 'cream';
  delay: number;
  hasTassel: boolean;
}

interface Spark {
  angle: number;
  speed: number;
  size: number;
  life: number;
  offset: number;
  color: string;
}

interface Butterfly {
  orbitAngle: number;
  orbitRadius: number;
  speed: number;
  heightOffset: number;
  wingSpeed: number;
  size: number;
  phase: number;
}

interface CloudLobe {
  xRatio: number;
  yOffset: number;
  radiusX: number;
  radiusY: number;
}

interface FloatingShard {
  xOffset: number;
  yOffset: number;
  size: number;
  phase: number;
  speed: number;
}

// Deterministic pseudo-random generator for stable poetic compositions
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutQuart(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 4);
}

function smoothRange(t: number, start: number, end: number): number {
  return easeInOutCubic(clamp((t - start) / (end - start)));
}

type RGB = [number, number, number];

function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t);
  return [
    Math.round(lerp(a[0], b[0], k)),
    Math.round(lerp(a[1], b[1], k)),
    Math.round(lerp(a[2], b[2], k)),
  ];
}

function rgbStr(c: RGB, alpha = 1): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
}

interface PaletteStop {
  t: number;
  zenith: RGB;
  mid: RGB;
  horizon: RGB;
  cloudTop: RGB;
  cloudBase: RGB;
}

const SKY_PALETTE: PaletteStop[] = [
  {
    t: 0,
    zenith: [7, 13, 35],
    mid: [18, 30, 66],
    horizon: [34, 48, 89],
    cloudTop: [54, 72, 118],
    cloudBase: [15, 24, 52],
  },
  {
    t: 5.4,
    zenith: [10, 17, 44],
    mid: [25, 36, 74],
    horizon: [55, 58, 98],
    cloudTop: [78, 84, 132],
    cloudBase: [19, 27, 56],
  },
  {
    t: 6.8,
    zenith: [22, 26, 62],
    mid: [78, 49, 86],
    horizon: [196, 114, 90],
    cloudTop: [242, 180, 138],
    cloudBase: [60, 44, 78],
  },
  {
    t: 11.8,
    zenith: [20, 29, 68],
    mid: [64, 58, 102],
    horizon: [212, 136, 102],
    cloudTop: [247, 198, 158],
    cloudBase: [54, 48, 86],
  },
  {
    t: 17.8,
    zenith: [14, 24, 54],
    mid: [40, 49, 92],
    horizon: [142, 92, 106],
    cloudTop: [198, 154, 152],
    cloudBase: [30, 34, 66],
  },
  {
    t: 22.8,
    zenith: [10, 20, 46],
    mid: [28, 41, 78],
    horizon: [86, 68, 98],
    cloudTop: [130, 114, 140],
    cloudBase: [20, 27, 54],
  },
  {
    t: 30.0,
    zenith: [11, 19, 44],
    mid: [33, 41, 76],
    horizon: [118, 82, 92],
    cloudTop: [172, 132, 128],
    cloudBase: [24, 28, 56],
  },
];

function samplePalette(time: number): Omit<PaletteStop, 't'> {
  const t = clamp(time, 0, FILM_DURATION);
  let i = 0;
  while (i < SKY_PALETTE.length - 2 && SKY_PALETTE[i + 1].t < t) {
    i++;
  }
  const a = SKY_PALETTE[i];
  const b = SKY_PALETTE[i + 1];
  const local = clamp((t - a.t) / Math.max(0.001, b.t - a.t));
  const e = easeInOutCubic(local);
  return {
    zenith: lerpRGB(a.zenith, b.zenith, e),
    mid: lerpRGB(a.mid, b.mid, e),
    horizon: lerpRGB(a.horizon, b.horizon, e),
    cloudTop: lerpRGB(a.cloudTop, b.cloudTop, e),
    cloudBase: lerpRGB(a.cloudBase, b.cloudBase, e),
  };
}

interface TreeNode {
  x: number;
  y: number;
  tier: number;
  color: string;
  isEdge: boolean;
}

const TREE_STAR_TIP: [number, number] = [0, -1.0];
const TREE_TIERS: Array<Array<[number, number]>> = [
  [
    [-0.17, -0.66],
    [0, -0.60],
    [0.17, -0.66],
  ],
  [
    [-0.31, -0.34],
    [-0.14, -0.27],
    [0, -0.30],
    [0.14, -0.27],
    [0.31, -0.34],
  ],
  [
    [-0.46, 0.0],
    [-0.26, 0.08],
    [-0.08, 0.04],
    [0.08, 0.04],
    [0.26, 0.08],
    [0.46, 0.0],
  ],
  [
    [-0.60, 0.35],
    [-0.38, 0.44],
    [-0.18, 0.40],
    [0, 0.46],
    [0.18, 0.40],
    [0.38, 0.44],
    [0.60, 0.35],
  ],
  [
    [-0.74, 0.72],
    [-0.48, 0.80],
    [-0.24, 0.75],
    [0, 0.82],
    [0.24, 0.75],
    [0.48, 0.80],
    [0.74, 0.72],
  ],
];

const TREE_ORNAMENT_COLORS = ['#ffe3a3', '#ffb997', '#c8e4ff', '#ffd180', '#f9c5d5'];

interface SkyChildStyle {
  variant: 'quynh' | 'friend';
  capeTop: string;
  capeMid: string;
  capeDeep: string;
  capeTrim: string;
  scarfMain: string;
  scarfShadow: string;
  hairColor: string;
  hairHighlight: string;
  accentColor: string;
}

const QUYNH_STYLE: SkyChildStyle = {
  variant: 'quynh',
  capeTop: '#f6b17f',
  capeMid: '#e17e58',
  capeDeep: '#9e4742',
  capeTrim: '#fff0cc',
  scarfMain: '#fff5e3',
  scarfShadow: '#d9c5a9',
  hairColor: '#362333',
  hairHighlight: '#7c5362',
  accentColor: '#ffd47d',
};

const FRIEND_STYLE: SkyChildStyle = {
  variant: 'friend',
  capeTop: '#9fc5f5',
  capeMid: '#688ed1',
  capeDeep: '#394f8d',
  capeTrim: '#e8f2ff',
  scarfMain: '#f7d49c',
  scarfShadow: '#c79964',
  hairColor: '#2a2c47',
  hairHighlight: '#66709e',
  accentColor: '#ffe4a8',
};

export class SkySceneRenderer {
  private stars: Star[] = [];
  private snowflakes: Snowflake[] = [];
  private lanterns: Lantern[] = [];
  private sparks: Spark[] = [];
  private butterflies: Butterfly[] = [];
  private cloudBack: CloudLobe[] = [];
  private cloudMid: CloudLobe[] = [];
  private cloudFront: CloudLobe[] = [];
  private treeNodes: TreeNode[] = [];
  private shards: FloatingShard[] = [];
  private grainCanvas: HTMLCanvasElement | null = null;
  private lastAmbientTime = 0;
  private windOffset = 0;
  private cloudOffset = 0;

  constructor() {
    const rand = mulberry32(20261224);

    // 190 twinkling stars
    for (let i = 0; i < 190; i++) {
      this.stars.push({
        x: rand(),
        y: rand() * 0.78,
        size: 0.7 + Math.pow(rand(), 2.2) * 2.5,
        phase: rand() * Math.PI * 2,
        speed: 0.8 + rand() * 2.2,
        brightness: 0.35 + rand() * 0.65,
        warmth: rand(),
      });
    }

    // 100 falling snowflakes / stardust
    for (let i = 0; i < 100; i++) {
      const depth = 0.35 + rand() * 0.9;
      this.snowflakes.push({
        x: rand(),
        y: rand(),
        radius: 1.0 + depth * 2.1,
        speedY: (0.018 + rand() * 0.028) * depth,
        drift: 0.008 + rand() * 0.016,
        phase: rand() * Math.PI * 2,
        depth,
      });
    }

    // 26 Vietnamese-inspired glowing paper lanterns
    const hues: Lantern['hue'][] = ['amber', 'peach', 'cream'];
    for (let i = 0; i < 26; i++) {
      const scale = 0.58 + rand() * 0.82;
      this.lanterns.push({
        x: 0.06 + rand() * 0.88,
        y: 0.12 + rand() * 0.82,
        scale,
        speedY: 0.024 + rand() * 0.03,
        phase: rand() * Math.PI * 2,
        hue: hues[Math.floor(rand() * hues.length)],
        delay: rand() * 3.8,
        hasTassel: scale > 0.92,
      });
    }

    // 96 candle-ignition sparks
    const sparkPalette = ['#fff8e4', '#ffd889', '#ffba7d', '#ff9f84', '#ffe9b8'];
    for (let i = 0; i < 96; i++) {
      const angle = (i / 96) * Math.PI * 2 + (rand() - 0.5) * 0.32;
      this.sparks.push({
        angle,
        speed: 0.45 + rand() * 1.15,
        size: 1.3 + rand() * 2.9,
        life: 1.6 + rand() * 2.2,
        offset: rand() * 0.18,
        color: sparkPalette[Math.floor(rand() * sparkPalette.length)],
      });
    }

    // 16 golden Sky light butterflies
    for (let i = 0; i < 16; i++) {
      this.butterflies.push({
        orbitAngle: rand() * Math.PI * 2,
        orbitRadius: 52 + rand() * 135,
        speed: 0.52 + rand() * 0.65,
        heightOffset: -18 - rand() * 120,
        wingSpeed: 9 + rand() * 6,
        size: 5 + rand() * 3.8,
        phase: rand() * Math.PI * 2,
      });
    }

    // Floating tiny stone shard islets around the shrine
    this.shards = [
      {xOffset: -0.58, yOffset: 36, size: 22, phase: 0.4, speed: 1.25},
      {xOffset: -0.45, yOffset: 98, size: 13, phase: 1.8, speed: 1.0},
      {xOffset: 0.56, yOffset: 24, size: 19, phase: 2.7, speed: 1.15},
      {xOffset: 0.44, yOffset: 108, size: 15, phase: 4.1, speed: 0.9},
    ];

    // Multi-layer painterly cloud billows
    for (let i = 0; i < 14; i++) {
      this.cloudBack.push({
        xRatio: i / 12 - 0.08 + (rand() - 0.5) * 0.06,
        yOffset: (rand() - 0.5) * 28,
        radiusX: 0.11 + rand() * 0.09,
        radiusY: 0.075 + rand() * 0.055,
      });
    }
    for (let i = 0; i < 12; i++) {
      this.cloudMid.push({
        xRatio: i / 10 - 0.08 + (rand() - 0.5) * 0.06,
        yOffset: (rand() - 0.5) * 26,
        radiusX: 0.13 + rand() * 0.09,
        radiusY: 0.09 + rand() * 0.06,
      });
    }
    for (let i = 0; i < 10; i++) {
      this.cloudFront.push({
        xRatio: i / 8 - 0.08 + (rand() - 0.5) * 0.07,
        yOffset: (rand() - 0.5) * 24,
        radiusX: 0.15 + rand() * 0.1,
        radiusY: 0.095 + rand() * 0.065,
      });
    }

    TREE_TIERS.forEach((tierPts, tierIdx) => {
      tierPts.forEach(([x, y], idx) => {
        this.treeNodes.push({
          x,
          y,
          tier: tierIdx,
          color: TREE_ORNAMENT_COLORS[(tierIdx + idx) % TREE_ORNAMENT_COLORS.length],
          isEdge: idx === 0 || idx === tierPts.length - 1,
        });
      });
    });

    this.createGrainTexture();
  }

  private createGrainTexture(): void {
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const g = c.getContext('2d');
    if (!g) return;
    const img = g.createImageData(160, 160);
    const rand = mulberry32(9911);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rand() > 0.5 ? 255 : 200;
      img.data[i] = v;
      img.data[i + 1] = v - 6;
      img.data[i + 2] = v - 14;
      img.data[i + 3] = Math.floor(rand() * 11);
    }
    g.putImageData(img, 0, 0);
    this.grainCanvas = c;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    timelineTime: number,
    ambientTime: number
  ): void {
    const t = clamp(timelineTime, 0, FILM_DURATION);
    const dt = Math.max(0, Math.min(0.08, ambientTime - this.lastAmbientTime));
    this.lastAmbientTime = ambientTime;
    const palette = samplePalette(t);
    const isWarm = smoothRange(t, CANDLE_IGNITE_TIME - 0.1, CANDLE_IGNITE_TIME + 1.5);
    const flightFactor =
      smoothRange(t, 11.4, 13.0) * (1 - smoothRange(t, 17.6, 19.2));
    const treeReveal = smoothRange(t, 18.2, 23.0);
    const auroraReveal = smoothRange(t, 17.6, 20.6);
    const finaleFactor = smoothRange(t, 24.0, 26.2);

    // Smoothly integrate horizontal wind & cloud scroll so nothing snaps backwards on landing
    this.windOffset += dt * (0.004 + flightFactor * 0.085);
    this.cloudOffset += dt * (0.0045 + flightFactor * 0.042);

    ctx.save();

    // 1. Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, rgbStr(palette.zenith));
    skyGrad.addColorStop(0.55, rgbStr(palette.mid));
    skyGrad.addColorStop(1, rgbStr(palette.horizon));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle warm horizon bloom during candle ignition and finale
    const horizonGlowAlpha =
      0.16 * isWarm +
      0.22 * smoothRange(t, 5.6, 6.2) * (1 - smoothRange(t, 6.6, 10.5)) +
      0.12 * finaleFactor;
    if (horizonGlowAlpha > 0.01) {
      const hg = ctx.createRadialGradient(
        width * 0.5,
        height * 0.62,
        10,
        width * 0.5,
        height * 0.62,
        Math.max(width, height) * 0.72
      );
      hg.addColorStop(0, `rgba(255, 202, 136, ${horizonGlowAlpha})`);
      hg.addColorStop(0.55, `rgba(232, 146, 120, ${horizonGlowAlpha * 0.45})`);
      hg.addColorStop(1, 'rgba(232, 146, 120, 0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Twinkling Starfield + subtle shooting stars
    this.drawStars(ctx, width, height, ambientTime, isWarm);
    this.drawShootingStars(ctx, width, height, t, ambientTime);

    // 3. Soft Glowing Crescent Moon with delicate companion star
    this.drawMoon(ctx, width, height, ambientTime, flightFactor, finaleFactor);

    // 4. Shimmering Aurora Ribbons (Acts IV & V)
    if (auroraReveal > 0.01) {
      this.drawAurora(ctx, width, height, ambientTime, auroraReveal, finaleFactor);
    }

    // 5. Distant Friendship Arc bridging two glowing stars (Act III)
    if (flightFactor > 0.01) {
      this.drawDistanceArc(ctx, width, height, t, ambientTime, flightFactor);
    }

    // 6. Floating Vietnamese-inspired Paper Lanterns (Act III + lingering calm ones)
    const lanternVisibility =
      smoothRange(t, 11.4, 13.0) * (1 - smoothRange(t, 20.5, 24.5) * 0.6);
    if (lanternVisibility > 0.01) {
      this.drawLanterns(ctx, width, height, t, ambientTime, lanternVisibility);
    }

    // 7. Distant Misty Alpine Horizon for cinematic depth
    this.drawDistantMountains(ctx, width, height, palette, flightFactor, finaleFactor);

    // 8. Constellation Christmas Tree (Acts IV & V)
    if (treeReveal > 0.01) {
      this.drawConstellationTree(ctx, width, height, t, ambientTime, treeReveal, finaleFactor);
    }

    // 9. Back cloud layer (using continuous scroll offset — zero rewind snap!)
    const cloudBaseY =
      height * (0.79 - flightFactor * 0.06 + finaleFactor * 0.02);
    this.drawCloudLayer(
      ctx,
      width,
      height,
      this.cloudBack,
      cloudBaseY - height * 0.065,
      this.cloudOffset * 0.55,
      lerpRGB(palette.cloudTop, palette.mid, 0.25),
      lerpRGB(palette.cloudBase, palette.zenith, 0.25),
      0.72
    );

    // 10. Act I–II Floating Shrine Island & Characters
    const shrineVisibility = 1 - smoothRange(t, 11.6, 13.6);
    const act1Scale = clamp(width / 1020, 0.78, 1.16);
    const hover = Math.sin(ambientTime * 0.9) * 5;
    const shrineTopY = height * 0.59 + hover;
    if (shrineVisibility > 0.01) {
      const shrineDrop = smoothRange(t, 11.6, 13.6) * height * 0.42;
      ctx.save();
      ctx.globalAlpha = shrineVisibility;
      this.drawShrineIsland(ctx, width * 0.5, shrineTopY + shrineDrop, width, isWarm, ambientTime);
      this.drawAct1And2Characters(ctx, width * 0.5, shrineTopY + shrineDrop, width, t, ambientTime);
      ctx.restore();
    }

    // 11. Candle Ignition Shockwave, Sparks & Butterflies — locked to exact flame-kiss pixel!
    if (t >= CANDLE_IGNITE_TIME - 0.05) {
      const igniteX = width * 0.5;
      const igniteY = shrineTopY - 52 * act1Scale;
      this.drawIgnitionBurst(ctx, igniteX, igniteY, width, height, t - CANDLE_IGNITE_TIME);
    }

    // 12. Act III Soaring Hand-in-Hand Flight across the Cloud Sea
    if (flightFactor > 0.01) {
      this.drawAct3Flight(ctx, width, height, t, ambientTime, flightFactor);
    }

    // 13. Middle cloud layer
    this.drawCloudLayer(
      ctx,
      width,
      height,
      this.cloudMid,
      cloudBaseY + height * 0.015,
      this.cloudOffset * 0.95,
      palette.cloudTop,
      palette.cloudBase,
      0.86
    );

    // 14. Acts IV–V Snowy Ridge & Peaceful Cozy Seated Duo
    const ridgeReveal = smoothRange(t, 18.8, 22.0);
    if (ridgeReveal > 0.01) {
      this.drawFinaleRidgeAndDuo(ctx, width, height, t, ambientTime, ridgeReveal, finaleFactor);
    }

    // 15. Foreground drifting cloud wisps
    this.drawCloudLayer(
      ctx,
      width,
      height,
      this.cloudFront,
      height * (0.94 + finaleFactor * 0.045),
      this.cloudOffset * 1.4,
      lerpRGB(palette.cloudTop, palette.cloudBase, 0.25),
      palette.cloudBase,
      0.56 * (1 - finaleFactor * 0.35)
    );

    // 15. Snowflakes / Golden Stardust
    this.drawSnow(ctx, width, height, ambientTime, isWarm, flightFactor);

    // 16. Subtle warm golden flash right at candle ignition
    const flashDelta = t - CANDLE_IGNITE_TIME;
    if (flashDelta >= -0.04 && flashDelta < 1.2) {
      const flashAlpha =
        flashDelta < 0.08
          ? lerp(0, 0.34, clamp((flashDelta + 0.04) / 0.12))
          : lerp(0.34, 0, easeOutCubic((flashDelta - 0.08) / 1.12));
      ctx.fillStyle = `rgba(255, 226, 178, ${flashAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 17. Cinematic soft vignette
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.44,
      Math.min(width, height) * 0.28,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vig.addColorStop(0, 'rgba(6, 10, 26, 0)');
    vig.addColorStop(1, 'rgba(5, 8, 22, 0.46)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // 18. Measured bottom readability scrim
    const scrim = ctx.createLinearGradient(0, height * 0.62, 0, height);
    scrim.addColorStop(0, 'rgba(8, 12, 30, 0)');
    scrim.addColorStop(0.58, 'rgba(8, 12, 30, 0.36)');
    scrim.addColorStop(1, 'rgba(7, 11, 28, 0.72)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, height * 0.62, width, height * 0.38);

    // 19. Subtle watercolor paper grain overlay
    if (this.grainCanvas) {
      const pat = ctx.createPattern(this.grainCanvas, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, width, height);
      }
    }

    ctx.restore();
  }

  private drawStars(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    ambientTime: number,
    isWarm: number
  ): void {
    const parallaxPx = this.windOffset * width * 0.22;
    for (const s of this.stars) {
      let sx = (s.x * width - parallaxPx * (0.2 + s.size * 0.14)) % width;
      if (sx < 0) sx += width;
      const sy = s.y * height;
      const twinkle = 0.55 + 0.45 * Math.sin(ambientTime * s.speed + s.phase);
      const alpha = s.brightness * twinkle * (0.72 + isWarm * 0.28);

      const tint =
        s.warmth > 0.65
          ? `rgba(255, 234, 194, ${alpha})`
          : s.warmth < 0.28
          ? `rgba(196, 220, 255, ${alpha})`
          : `rgba(255, 248, 238, ${alpha})`;

      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();

      if (s.size > 2.05) {
        const sparkLen = s.size * (2.6 + twinkle * 1.4);
        ctx.strokeStyle = tint;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(sx - sparkLen, sy);
        ctx.lineTo(sx + sparkLen, sy);
        ctx.moveTo(sx, sy - sparkLen);
        ctx.lineTo(sx, sy + sparkLen);
        ctx.stroke();
      }
    }
  }

  private drawShootingStars(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    t: number,
    ambientTime: number
  ): void {
    const drawMeteor = (u: number, sx: number, sy: number, ex: number, ey: number, lenFrac: number) => {
      if (u <= 0 || u >= 1) return;
      const headX = lerp(sx, ex, u);
      const headY = lerp(sy, ey, u);
      const tailU = Math.max(0, u - lenFrac);
      const tailX = lerp(sx, ex, tailU);
      const tailY = lerp(sy, ey, tailU);
      const fade = Math.sin(u * Math.PI);

      const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
      grad.addColorStop(0, 'rgba(255, 238, 198, 0)');
      grad.addColorStop(0.7, `rgba(255, 232, 184, ${0.42 * fade})`);
      grad.addColorStop(1, `rgba(255, 252, 240, ${0.95 * fade})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(headX, headY);
      ctx.stroke();

      this.drawEightPointStar(ctx, headX, headY, 3.8 * fade, `rgba(255, 250, 236, ${fade})`, 14);
    };

    // Opening Act I wish meteor right before the friend descends
    if (t >= 1.1 && t <= 2.35) {
      drawMeteor((t - 1.1) / 1.25, width * 0.16, height * 0.12, width * 0.56, height * 0.30, 0.24);
    }

    // Gentle repeating wish meteor during the calm living finale loop
    if (t >= 25.0) {
      const cycle = ((ambientTime - 2.0) % 9.5 + 9.5) % 9.5;
      if (cycle < 1.35) {
        drawMeteor(cycle / 1.35, width * 0.22, height * 0.08, width * 0.62, height * 0.25, 0.22);
      }
    }
  }

  private drawDistantMountains(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    palette: Omit<PaletteStop, 't'>,
    flightFactor: number,
    finaleFactor: number
  ): void {
    ctx.save();
    const baseY = height * (0.76 - flightFactor * 0.05 + finaleFactor * 0.01);
    const farColor = lerpRGB(palette.mid, palette.zenith, 0.35);
    const nearColor = lerpRGB(palette.cloudBase, palette.mid, 0.32);
    const rim = lerpRGB(palette.cloudTop, [255, 234, 206], 0.35);

    const drawRange = (amp: number, shift: number, color: RGB, alpha: number, withRim: boolean) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = rgbStr(color);
      ctx.beginPath();
      ctx.moveTo(-20, height + 20);
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * (width + 40) - 20;
        const h =
          Math.sin(u * Math.PI * 3.2 + shift) * amp +
          Math.cos(u * Math.PI * 6.5 + shift * 1.7) * (amp * 0.38);
        ctx.lineTo(x, baseY - Math.abs(h) - 8);
      }
      ctx.lineTo(width + 20, height + 20);
      ctx.closePath();
      ctx.fill();

      if (withRim) {
        ctx.strokeStyle = rgbStr(rim, 0.16);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const x = u * (width + 40) - 20;
          const h =
            Math.sin(u * Math.PI * 3.2 + shift) * amp +
            Math.cos(u * Math.PI * 6.5 + shift * 1.7) * (amp * 0.38);
          if (i === 0) ctx.moveTo(x, baseY - Math.abs(h) - 8);
          else ctx.lineTo(x, baseY - Math.abs(h) - 8);
        }
        ctx.stroke();
      }
    };

    drawRange(height * 0.1, 0.6 + this.cloudOffset * 0.14, farColor, 0.42, false);
    drawRange(height * 0.068, 2.3 + this.cloudOffset * 0.25, nearColor, 0.48, true);
    ctx.restore();
  }

  private drawMoon(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    ambientTime: number,
    flightFactor: number,
    finaleFactor: number
  ): void {
    const mx = width * lerp(0.79, 0.83, finaleFactor) - flightFactor * width * 0.04;
    const my = height * lerp(0.18, 0.16, finaleFactor) + Math.sin(ambientTime * 0.5) * 2.5;
    const r = Math.max(24, Math.min(width, height) * 0.047);

    // Double luminous lunar corona
    const outerHalo = ctx.createRadialGradient(mx, my, r * 0.3, mx, my, r * 5.2);
    outerHalo.addColorStop(0, 'rgba(255, 238, 200, 0.22)');
    outerHalo.addColorStop(0.35, 'rgba(220, 206, 248, 0.11)');
    outerHalo.addColorStop(0.7, 'rgba(182, 198, 240, 0.03)');
    outerHalo.addColorStop(1, 'rgba(182, 198, 240, 0)');
    ctx.fillStyle = outerHalo;
    ctx.beginPath();
    ctx.arc(mx, my, r * 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted crescent with subtle golden-pearl gradient
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(-0.34);

    const moonGrad = ctx.createRadialGradient(-r * 0.45, -r * 0.25, r * 0.1, 0, 0, r * 1.15);
    moonGrad.addColorStop(0, '#fffaf0');
    moonGrad.addColorStop(0.65, '#f6e1b8');
    moonGrad.addColorStop(1, '#d8b796');

    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.33 * Math.PI, 1.67 * Math.PI, false);
    ctx.quadraticCurveTo(-r * 0.16, 0, r * Math.cos(0.33 * Math.PI), r * Math.sin(0.33 * Math.PI));
    ctx.closePath();
    ctx.fill();

    // Subtle painterly inner rim highlight
    ctx.strokeStyle = 'rgba(255, 253, 242, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.8, 0.45 * Math.PI, 1.55 * Math.PI, false);
    ctx.stroke();

    // Faint warm crater shadows on the crescent arc
    ctx.fillStyle = 'rgba(202, 168, 138, 0.2)';
    ctx.beginPath();
    ctx.arc(-r * 0.62, -r * 0.12, r * 0.12, 0, Math.PI * 2);
    ctx.arc(-r * 0.48, r * 0.36, r * 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Tiny nestled companion twilight star
    const starTwinkle = 0.72 + 0.28 * Math.sin(ambientTime * 2.4);
    this.drawEightPointStar(ctx, r * 0.62, -r * 0.24, 4.2 * starTwinkle, '#fff4d6', 12);

    ctx.restore();
  }

  private drawAurora(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    ambientTime: number,
    reveal: number,
    finaleFactor: number
  ): void {
    ctx.save();
    ctx.globalAlpha = reveal * (0.34 - finaleFactor * 0.05);
    const ribbons = [
      {y: height * 0.23, amp: 28, color: 'rgba(130, 224, 204, 0.42)', speed: 0.42, phase: 0},
      {y: height * 0.29, amp: 36, color: 'rgba(248, 208, 134, 0.34)', speed: 0.32, phase: 1.9},
      {y: height * 0.35, amp: 24, color: 'rgba(232, 162, 182, 0.26)', speed: 0.38, phase: 3.7},
    ];

    for (const r of ribbons) {
      const grad = ctx.createLinearGradient(0, r.y - 72, 0, r.y + 88);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.55, r.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;

      ctx.beginPath();
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * width;
        const y =
          r.y +
          Math.sin(i * 0.34 + ambientTime * r.speed + r.phase) * r.amp +
          Math.cos(i * 0.17 - ambientTime * 0.22) * (r.amp * 0.45);
        if (i === 0) ctx.moveTo(x, y - 54);
        else ctx.lineTo(x, y - 54);
      }
      for (let i = steps; i >= 0; i--) {
        const x = (i / steps) * width;
        const y =
          r.y +
          Math.sin(i * 0.34 + ambientTime * r.speed + r.phase) * r.amp +
          Math.cos(i * 0.17 - ambientTime * 0.22) * (r.amp * 0.45);
        ctx.lineTo(x, y + 60);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawDistanceArc(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    t: number,
    ambientTime: number,
    flightFactor: number
  ): void {
    const progress = smoothRange(t, 12.2, 16.5);
    const x1 = width * 0.22;
    const y1 = height * 0.28;
    const x2 = width * 0.78;
    const y2 = height * 0.23;
    const cx = width * 0.5;
    const cy = height * 0.08;

    ctx.save();
    ctx.globalAlpha = flightFactor * 0.78;

    ctx.strokeStyle = 'rgba(255, 224, 166, 0.48)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    const steps = 40;
    const maxStep = Math.floor(steps * progress);
    for (let i = 0; i <= maxStep; i++) {
      const u = i / steps;
      const px = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * cx + u * u * x2;
      const py = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * cy + u * u * y2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Moving starlight spark traveling along the friendship arc
    if (progress > 0.05 && progress < 1) {
      const u = progress;
      const tx = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * cx + u * u * x2;
      const ty = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * cy + u * u * y2;
      this.drawEightPointStar(ctx, tx, ty, 5.2, '#fff8e8', 16);
    }

    const pulse = 0.86 + Math.sin(ambientTime * 3.1) * 0.14;
    this.drawEightPointStar(ctx, x1, y1, 7.2 * pulse, 'rgba(198, 224, 255, 0.96)', 20);
    if (progress > 0.12) {
      this.drawEightPointStar(
        ctx,
        x2,
        y2,
        7.8 * pulse * smoothRange(progress, 0.12, 0.8),
        'rgba(255, 206, 146, 0.96)',
        22
      );
    }

    ctx.restore();
  }

  private drawLanterns(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    t: number,
    ambientTime: number,
    visibility: number
  ): void {
    const riseTime = Math.max(0, t - 11.2);
    for (const l of this.lanterns) {
      const active = clamp((riseTime - l.delay * 0.35) / 1.1);
      if (active <= 0.01) continue;

      const sway = Math.sin(ambientTime * 0.95 + l.phase) * 14 * l.scale;
      const tilt = Math.cos(ambientTime * 0.95 + l.phase) * 0.07;
      const lx = l.x * width + sway;
      let ly = ((l.y - riseTime * l.speedY) % 1.08) * height;
      if (ly < -50) ly += height * 1.08;

      const alpha = active * visibility * 0.92;
      const w = 13 * l.scale;
      const h = 18 * l.scale;

      const glowRGB =
        l.hue === 'amber'
          ? '255, 204, 122'
          : l.hue === 'peach'
          ? '255, 174, 128'
          : '255, 236, 198';

      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, w * 3.4);
      glow.addColorStop(0, `rgba(${glowRGB}, ${alpha * 0.56})`);
      glow.addColorStop(0.45, `rgba(${glowRGB}, ${alpha * 0.2})`);
      glow.addColorStop(1, `rgba(${glowRGB}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, w * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(tilt);

      // Classic tapered paper sky lantern silhouette (đèn hoa đăng / đèn trời)
      const bodyGrad = ctx.createRadialGradient(0, h * 0.14, 1, 0, 0, h * 0.72);
      bodyGrad.addColorStop(0, `rgba(255, 252, 236, ${alpha})`);
      bodyGrad.addColorStop(0.45, `rgba(${glowRGB}, ${alpha * 0.96})`);
      bodyGrad.addColorStop(1, `rgba(196, 108, 76, ${alpha * 0.85})`);

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.36, h * 0.48);
      ctx.quadraticCurveTo(-w * 0.62, -h * 0.12, -w * 0.4, -h * 0.44);
      ctx.quadraticCurveTo(0, -h * 0.62, w * 0.4, -h * 0.44);
      ctx.quadraticCurveTo(w * 0.62, -h * 0.12, w * 0.36, h * 0.48);
      ctx.closePath();
      ctx.fill();

      // Delicate translucent bamboo rib lines
      ctx.strokeStyle = `rgba(154, 78, 52, ${alpha * 0.34})`;
      ctx.lineWidth = Math.max(0.6, 0.75 * l.scale);
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.52);
      ctx.lineTo(0, h * 0.48);
      ctx.moveTo(-w * 0.22, -h * 0.48);
      ctx.quadraticCurveTo(-w * 0.3, 0, -w * 0.18, h * 0.48);
      ctx.moveTo(w * 0.22, -h * 0.48);
      ctx.quadraticCurveTo(w * 0.3, 0, w * 0.18, h * 0.48);
      ctx.stroke();

      // Bamboo bottom ring rim & top collar
      ctx.strokeStyle = `rgba(116, 60, 44, ${alpha * 0.68})`;
      ctx.lineWidth = 1.4 * l.scale;
      ctx.beginPath();
      ctx.ellipse(0, h * 0.47, w * 0.34, h * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner warm flickering flame bead
      const fPulse = 0.85 + Math.sin(ambientTime * 6 + l.phase) * 0.15;
      ctx.fillStyle = `rgba(255, 252, 234, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, h * 0.24, w * 0.15 * fPulse, h * 0.16 * fPulse, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gentle red-gold silk tassel swaying below larger foreground lanterns
      if (l.hasTassel) {
        const tasselSway = Math.sin(ambientTime * 2.2 + l.phase) * 3.5 * l.scale;
        ctx.strokeStyle = `rgba(218, 92, 82, ${alpha * 0.78})`;
        ctx.lineWidth = 1.2 * l.scale;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.52);
        ctx.quadraticCurveTo(tasselSway * 0.6, h * 0.78, tasselSway, h * 1.02);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 212, 130, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(tasselSway * 0.3, h * 0.66, 1.3 * l.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawConstellationTree(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    t: number,
    ambientTime: number,
    reveal: number,
    finaleFactor: number
  ): void {
    const isPortrait = height > width * 1.1;
    const cx = width * 0.5;
    const cy = height * lerp(0.41, isPortrait ? 0.29 : 0.34, finaleFactor);
    const scaleY = Math.min(height * (isPortrait ? 0.17 : 0.2), 175) * lerp(1, 0.86, finaleFactor);
    const scaleX = Math.min(width * 0.28, scaleY * 1.16);

    ctx.save();
    ctx.translate(cx, cy);

    // Ambient soft golden glow behind the tree
    const bgGlow = ctx.createRadialGradient(0, 0, 10, 0, 0, scaleY * 1.5);
    bgGlow.addColorStop(0, `rgba(255, 214, 146, ${0.18 * reveal})`);
    bgGlow.addColorStop(0.55, `rgba(148, 198, 212, ${0.08 * reveal})`);
    bgGlow.addColorStop(1, 'rgba(148, 198, 212, 0)');
    ctx.fillStyle = bgGlow;
    ctx.beginPath();
    ctx.arc(0, 0, scaleY * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Ethereal translucent pine mist silhouette nested softly inside the star lines
    const mistAlpha = smoothRange(t, 19.2, 22.8) * 0.26 * reveal;
    if (mistAlpha > 0.01) {
      const mistGrad = ctx.createLinearGradient(0, -scaleY, 0, scaleY * 0.9);
      mistGrad.addColorStop(0, `rgba(220, 240, 234, ${mistAlpha * 0.9})`);
      mistGrad.addColorStop(0.65, `rgba(116, 178, 174, ${mistAlpha * 0.55})`);
      mistGrad.addColorStop(1, `rgba(74, 108, 134, ${mistAlpha * 0.15})`);
      ctx.fillStyle = mistGrad;
      ctx.beginPath();
      ctx.moveTo(0, -scaleY * 0.96);
      ctx.lineTo(-scaleX * 0.22, -scaleY * 0.62);
      ctx.lineTo(-scaleX * 0.12, -scaleY * 0.6);
      ctx.lineTo(-scaleX * 0.36, -scaleY * 0.28);
      ctx.lineTo(-scaleX * 0.22, -scaleY * 0.25);
      ctx.lineTo(-scaleX * 0.52, scaleY * 0.06);
      ctx.lineTo(-scaleX * 0.34, scaleY * 0.09);
      ctx.lineTo(-scaleX * 0.66, scaleY * 0.42);
      ctx.lineTo(-scaleX * 0.45, scaleY * 0.45);
      ctx.lineTo(-scaleX * 0.78, scaleY * 0.76);
      ctx.quadraticCurveTo(0, scaleY * 0.9, scaleX * 0.78, scaleY * 0.76);
      ctx.lineTo(scaleX * 0.45, scaleY * 0.45);
      ctx.lineTo(scaleX * 0.66, scaleY * 0.42);
      ctx.lineTo(scaleX * 0.34, scaleY * 0.09);
      ctx.lineTo(scaleX * 0.52, scaleY * 0.06);
      ctx.lineTo(scaleX * 0.22, -scaleY * 0.25);
      ctx.lineTo(scaleX * 0.36, -scaleY * 0.28);
      ctx.lineTo(scaleX * 0.12, -scaleY * 0.6);
      ctx.lineTo(scaleX * 0.22, -scaleY * 0.62);
      ctx.closePath();
      ctx.fill();
    }

    const lineDraw = smoothRange(t, 18.4, 22.1);
    const tierCount = TREE_TIERS.length;

    // Shimmering garland arcs across each tier
    ctx.strokeStyle = `rgba(255, 226, 168, ${0.56 * reveal})`;
    ctx.lineWidth = 1.35;

    TREE_TIERS.forEach((tierPts, tierIdx) => {
      const tierStart = (tierCount - 1 - tierIdx) / (tierCount + 0.5);
      const tierProg = clamp((lineDraw - tierStart * 0.72) / 0.38);
      if (tierProg <= 0.01) return;

      ctx.beginPath();
      for (let i = 0; i < tierPts.length; i++) {
        const [nx, ny] = tierPts[i];
        const px = nx * scaleX;
        const py = ny * scaleY;
        if (i === 0) {
          ctx.moveTo(px, py);
        } else {
          const prev = tierPts[i - 1];
          const midX = ((prev[0] + nx) * 0.5) * scaleX;
          const midY = ((prev[1] + ny) * 0.5 + 0.055) * scaleY;
          const segT = clamp(tierProg * (tierPts.length - 1) - (i - 1));
          if (segT > 0) {
            if (segT >= 1) {
              ctx.quadraticCurveTo(midX, midY, px, py);
            } else {
              const ex = lerp(prev[0] * scaleX, px, segT);
              const ey = lerp(prev[1] * scaleY, py, segT);
              ctx.lineTo(ex, ey);
            }
          }
        }
      }
      ctx.stroke();
    });

    // Diagonal constellation branch lines ascending toward the apex
    if (lineDraw > 0.15) {
      ctx.strokeStyle = `rgba(255, 232, 186, ${0.38 * reveal})`;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      for (let i = 0; i < tierCount; i++) {
        const tier = TREE_TIERS[i];
        const left = tier[0];
        const right = tier[tier.length - 1];
        const nextApex =
          i === 0
            ? TREE_STAR_TIP
            : ([0, TREE_TIERS[i - 1][Math.floor(TREE_TIERS[i - 1].length / 2)][1]] as [number, number]);
        const segProg = clamp((lineDraw - (tierCount - 1 - i) * 0.14) / 0.36);
        if (segProg > 0) {
          ctx.moveTo(left[0] * scaleX, left[1] * scaleY);
          ctx.lineTo(
            lerp(left[0], nextApex[0], segProg) * scaleX,
            lerp(left[1], nextApex[1], segProg) * scaleY
          );
          ctx.moveTo(right[0] * scaleX, right[1] * scaleY);
          ctx.lineTo(
            lerp(right[0], nextApex[0], segProg) * scaleX,
            lerp(right[1], nextApex[1], segProg) * scaleY
          );
        }
      }
      ctx.stroke();
    }

    // Subtle sculpted trunk lines & glowing starlight pedestal base
    if (lineDraw > 0.05) {
      const trunkAlpha = clamp(lineDraw * 1.4) * 0.48 * reveal;
      ctx.strokeStyle = `rgba(255, 214, 152, ${trunkAlpha})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-scaleX * 0.075, scaleY * 0.8);
      ctx.lineTo(-scaleX * 0.095, scaleY * 0.99);
      ctx.moveTo(scaleX * 0.075, scaleY * 0.8);
      ctx.lineTo(scaleX * 0.095, scaleY * 0.99);
      ctx.stroke();
    }

    // Delicate ornaments & softly dangling teardrop star chimes on edge tips
    this.treeNodes.forEach((node, idx) => {
      const nodeReveal = clamp((t - (18.4 + (4 - node.tier) * 0.55 + (idx % 4) * 0.18)) / 0.7);
      if (nodeReveal <= 0.01) return;
      const nx = node.x * scaleX;
      const ny = node.y * scaleY;
      const twinkle = 0.72 + 0.28 * Math.sin(ambientTime * (2.2 + (idx % 5) * 0.4) + idx * 1.3);

      const halo = ctx.createRadialGradient(nx, ny, 0.5, nx, ny, 15 * nodeReveal);
      halo.addColorStop(0, node.color);
      halo.addColorStop(1, 'rgba(255, 226, 178, 0)');
      ctx.globalAlpha = 0.62 * nodeReveal * twinkle;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(nx, ny, 15 * nodeReveal, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = nodeReveal;
      ctx.fillStyle = '#fff9ec';
      ctx.beginPath();
      ctx.arc(nx, ny, (2.3 + (idx % 2) * 1.0) * twinkle, 0, Math.PI * 2);
      ctx.fill();

      // Tiny swaying diamond chime hanging from outer bough tips
      if (node.isEdge) {
        const sway = Math.sin(ambientTime * 1.9 + idx) * 2.5;
        ctx.strokeStyle = `rgba(255, 232, 180, ${0.42 * nodeReveal})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(nx, ny + 2);
        ctx.lineTo(nx + sway, ny + 12);
        ctx.stroke();

        ctx.fillStyle = node.color;
        ctx.beginPath();
        ctx.moveTo(nx + sway, ny + 11);
        ctx.lineTo(nx + sway + 3, ny + 15);
        ctx.lineTo(nx + sway, ny + 19);
        ctx.lineTo(nx + sway - 3, ny + 15);
        ctx.closePath();
        ctx.fill();
      }
    });

    // Radiant crowning 8-point Sky star with delicate double halo ring
    const crownReveal = smoothRange(t, 21.8, 22.9);
    if (crownReveal > 0.01) {
      const tx = TREE_STAR_TIP[0] * scaleX;
      const ty = TREE_STAR_TIP[1] * scaleY;
      const pulse = 0.92 + 0.1 * Math.sin(ambientTime * 2.6);

      ctx.strokeStyle = `rgba(255, 232, 180, ${0.48 * crownReveal})`;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(tx, ty, 20 * crownReveal * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 240, 208, ${0.24 * crownReveal})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(tx, ty, 27 * crownReveal * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = crownReveal;
      this.drawEightPointStar(ctx, tx, ty, 15.5 * crownReveal * pulse, '#fff3cf', 44);
    }

    ctx.restore();
  }

  private drawEightPointStar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string,
    glowRadius: number
  ): void {
    const glow = ctx.createRadialGradient(x, y, 1, x, y, glowRadius);
    glow.addColorStop(0, color);
    glow.addColorStop(0.35, 'rgba(255, 216, 146, 0.36)');
    glow.addColorStop(1, 'rgba(255, 216, 146, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      const r = i % 2 === 0 ? radius : radius * 0.28;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  private drawCloudLayer(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    lobes: CloudLobe[],
    baseY: number,
    scrollOffset: number,
    topColor: RGB,
    baseColor: RGB,
    alpha: number
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;

    const grad = ctx.createLinearGradient(0, baseY - height * 0.14, 0, height);
    grad.addColorStop(0, rgbStr(topColor));
    grad.addColorStop(0.45, rgbStr(lerpRGB(topColor, baseColor, 0.55)));
    grad.addColorStop(1, rgbStr(baseColor));

    // Solid bottom cloud floor so zero gaps ever appear between wrapped lobes
    ctx.fillStyle = grad;
    ctx.fillRect(-40, baseY, width + 80, height - baseY + 40);

    // Draw each wrapped billow as an independent closed dome (eliminates diagonal wrap seams!)
    const rimStroke = rgbStr(lerpRGB(topColor, [255, 240, 214], 0.52), 0.34);
    for (const lobe of lobes) {
      let lx = (lobe.xRatio - scrollOffset) % 1.24;
      if (lx < -0.14) lx += 1.24;
      const cx = lx * width;
      const cy = baseY + lobe.yOffset;
      const rx = lobe.radiusX * width;
      const ry = lobe.radiusY * height;

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, false);
      ctx.lineTo(cx + rx, height + 20);
      ctx.lineTo(cx - rx, height + 20);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = rimStroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.94, ry * 0.95, 0, Math.PI * 1.15, Math.PI * 1.85, false);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawShrineIsland(
    ctx: CanvasRenderingContext2D,
    cx: number,
    topY: number,
    width: number,
    isWarm: number,
    ambientTime: number
  ): void {
    const islandW = Math.min(width * 0.64, 580);
    const islandH = islandW * 0.16;

    // Tiny hovering Sky pebble islets flanking the sanctuary
    for (const shard of this.shards) {
      const sx = cx + shard.xOffset * islandW;
      const sy = topY + shard.yOffset + Math.sin(ambientTime * shard.speed + shard.phase) * 7;
      const sz = shard.size * (islandW / 540);
      ctx.fillStyle = rgbStr(lerpRGB([44, 54, 92], [88, 66, 86], isWarm), 0.92);
      ctx.beginPath();
      ctx.moveTo(sx - sz, sy);
      ctx.lineTo(sx - sz * 0.4, sy + sz * 1.1);
      ctx.lineTo(sx + sz * 0.2, sy + sz * 1.35);
      ctx.lineTo(sx + sz * 0.95, sy + sz * 0.25);
      ctx.lineTo(sx + sz * 0.6, sy - sz * 0.15);
      ctx.closePath();
      ctx.fill();

      // Tiny snow cap atop shard
      ctx.fillStyle = rgbStr(lerpRGB([206, 222, 246], [255, 226, 198], isWarm), 0.92);
      ctx.beginPath();
      ctx.ellipse(sx - sz * 0.1, sy - sz * 0.08, sz * 0.78, sz * 0.28, -0.06, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main floating rocky underside with carved angular facets
    const rockMain = ctx.createLinearGradient(cx, topY, cx, topY + islandH * 2.0);
    rockMain.addColorStop(0, rgbStr(lerpRGB([66, 78, 122], [128, 92, 108], isWarm)));
    rockMain.addColorStop(0.55, rgbStr(lerpRGB([30, 40, 74], [58, 44, 68], isWarm)));
    rockMain.addColorStop(1, 'rgba(11, 16, 38, 0.94)');
    ctx.fillStyle = rockMain;
    ctx.beginPath();
    ctx.moveTo(cx - islandW * 0.5, topY + 6);
    ctx.lineTo(cx - islandW * 0.43, topY + islandH * 0.92);
    ctx.lineTo(cx - islandW * 0.22, topY + islandH * 1.55);
    ctx.lineTo(cx - islandW * 0.06, topY + islandH * 1.98);
    ctx.lineTo(cx + islandW * 0.14, topY + islandH * 1.62);
    ctx.lineTo(cx + islandW * 0.34, topY + islandH * 1.25);
    ctx.lineTo(cx + islandW * 0.47, topY + islandH * 0.55);
    ctx.lineTo(cx + islandW * 0.5, topY + 6);
    ctx.closePath();
    ctx.fill();

    // Sunlit warm rock facet highlight on center-left & right cliffs
    ctx.fillStyle = rgbStr(lerpRGB([92, 108, 152], [166, 122, 122], isWarm), 0.32);
    ctx.beginPath();
    ctx.moveTo(cx - islandW * 0.28, topY + 14);
    ctx.lineTo(cx - islandW * 0.18, topY + islandH * 1.05);
    ctx.lineTo(cx - islandW * 0.06, topY + islandH * 1.98);
    ctx.lineTo(cx - islandW * 0.02, topY + 14);
    ctx.closePath();
    ctx.fill();

    // Delicate crystalline icicles hanging off the rock rim
    ctx.fillStyle = rgbStr(lerpRGB([188, 218, 250], [244, 214, 200], isWarm), 0.65);
    const iciclePositions = [-0.42, -0.36, -0.26, 0.28, 0.38, 0.44];
    iciclePositions.forEach((xp, idx) => {
      const ix = cx + xp * islandW;
      const iy = topY + 16 + (idx % 2) * 5;
      const ilen = 14 + (idx % 3) * 8;
      ctx.beginPath();
      ctx.moveTo(ix - 3.2, iy);
      ctx.lineTo(ix + 3.2, iy);
      ctx.lineTo(ix, iy + ilen);
      ctx.closePath();
      ctx.fill();
    });

    // Architectural carved Sky Stone Archway with double depth & hanging lanterns
    const archW = Math.min(islandW * 0.34, 158);
    const archH = archW * 0.96;
    const pillarW = Math.max(16, archW * 0.16);
    const leftX = cx - archW * 0.5;
    const rightX = cx + archW * 0.5;
    const springY = topY - archH * 0.54;

    ctx.save();
    // Back depth rim
    const stoneBack = rgbStr(lerpRGB([28, 38, 68], [62, 48, 68], isWarm), 0.9);
    const stoneFront = rgbStr(lerpRGB([58, 72, 112], [116, 86, 102], isWarm), 0.96);
    const stoneHighlight = rgbStr(lerpRGB([140, 162, 206], [238, 186, 152], isWarm), 0.55);

    ctx.fillStyle = stoneBack;
    ctx.beginPath();
    ctx.arc(cx, springY, archW * 0.5 + pillarW * 0.65, Math.PI, 0, false);
    ctx.lineTo(rightX + pillarW * 0.65, topY + 4);
    ctx.lineTo(rightX - pillarW * 0.45, topY + 4);
    ctx.lineTo(rightX - pillarW * 0.45, springY);
    ctx.arc(cx, springY, archW * 0.5 - pillarW * 0.45, 0, Math.PI, true);
    ctx.lineTo(leftX - pillarW * 0.65, topY + 4);
    ctx.closePath();
    ctx.fill();

    // Front sculpted stone face
    ctx.strokeStyle = stoneFront;
    ctx.lineWidth = pillarW;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(leftX, topY + 4);
    ctx.lineTo(leftX, springY);
    ctx.arc(cx, springY, archW * 0.5, Math.PI, 0, false);
    ctx.lineTo(rightX, topY + 4);
    ctx.stroke();

    // Inner glowing rim light tracing the arch interior when warm
    ctx.strokeStyle = `rgba(255, 224, 164, ${0.14 + isWarm * 0.46})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftX + pillarW * 0.46, topY);
    ctx.lineTo(leftX + pillarW * 0.46, springY);
    ctx.arc(cx, springY, archW * 0.5 - pillarW * 0.46, Math.PI, 0, false);
    ctx.lineTo(rightX - pillarW * 0.46, topY);
    ctx.stroke();

    // Carved beveled pillar pedestals & lintel blocks
    ctx.fillStyle = stoneFront;
    ctx.fillRect(leftX - pillarW * 0.72, topY - 12, pillarW * 1.44, 16);
    ctx.fillRect(rightX - pillarW * 0.72, topY - 12, pillarW * 1.44, 16);
    ctx.fillStyle = stoneHighlight;
    ctx.fillRect(leftX - pillarW * 0.72, topY - 12, pillarW * 1.44, 3);
    ctx.fillRect(rightX - pillarW * 0.72, topY - 12, pillarW * 1.44, 3);

    // Carved glowing chevron rune bands on the pillars
    const runeGlow = 0.25 + isWarm * (0.65 + Math.sin(ambientTime * 2.5) * 0.12);
    ctx.strokeStyle = `rgba(255, 226, 158, ${runeGlow})`;
    ctx.lineWidth = 1.6;
    [leftX, rightX].forEach((px) => {
      [topY - 30, topY - 46].forEach((py) => {
        ctx.beginPath();
        ctx.moveTo(px - 4.5, py + 3);
        ctx.lineTo(px, py - 2.5);
        ctx.lineTo(px + 4.5, py + 3);
        ctx.stroke();
      });
    });

    // Keystone diamond rune crowning the arch
    const ky = springY - archW * 0.5;
    ctx.fillStyle = stoneFront;
    ctx.beginPath();
    ctx.moveTo(cx - 12, ky - 14);
    ctx.lineTo(cx + 12, ky - 14);
    ctx.lineTo(cx + 8, ky + 12);
    ctx.lineTo(cx - 8, ky + 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `rgba(255, 228, 164, ${runeGlow})`;
    ctx.beginPath();
    ctx.moveTo(cx, ky - 7.5);
    ctx.lineTo(cx + 5, ky - 1);
    ctx.lineTo(cx, ky + 5.5);
    ctx.lineTo(cx - 5, ky - 1);
    ctx.closePath();
    ctx.fill();

    // Soft pillow of snow resting on the top crown of the stone arch
    ctx.fillStyle = rgbStr(lerpRGB([214, 226, 248], [255, 232, 206], isWarm), 0.94);
    ctx.beginPath();
    ctx.ellipse(cx, ky - 13, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Two delicate hanging warm lanterns swaying softly inside the arch corners
    const lanternSway = Math.sin(ambientTime * 1.45) * 3;
    [
      [leftX + pillarW * 0.95, springY - archW * 0.14],
      [rightX - pillarW * 0.95, springY - archW * 0.14],
    ].forEach(([lx, ly], idx) => {
      const sway = idx === 0 ? lanternSway : -lanternSway * 0.85;
      ctx.strokeStyle = 'rgba(218, 204, 192, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 10);
      ctx.lineTo(lx + sway, ly + 8);
      ctx.stroke();

      const lGlow = ctx.createRadialGradient(lx + sway, ly + 12, 1, lx + sway, ly + 12, 26);
      lGlow.addColorStop(0, `rgba(255, 218, 146, ${0.4 + isWarm * 0.35})`);
      lGlow.addColorStop(1, 'rgba(255, 218, 146, 0)');
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.arc(lx + sway, ly + 12, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5a495c';
      ctx.fillRect(lx + sway - 4.5, ly + 7, 9, 2.5);
      ctx.fillStyle = `rgba(255, 234, 180, ${0.72 + isWarm * 0.28})`;
      ctx.beginPath();
      ctx.roundRect(lx + sway - 4, ly + 9.5, 8, 9, 2.2);
      ctx.fill();
      ctx.fillStyle = '#5a495c';
      ctx.fillRect(lx + sway - 4.5, ly + 18, 9, 2);
    });
    ctx.restore();

    // Lush layered snowy blanket draping over the top of the floating island
    const snowGrad = ctx.createLinearGradient(cx, topY - 10, cx, topY + 30);
    snowGrad.addColorStop(0, rgbStr(lerpRGB([224, 234, 252], [255, 234, 212], isWarm)));
    snowGrad.addColorStop(0.65, rgbStr(lerpRGB([156, 174, 214], [224, 176, 160], isWarm)));
    snowGrad.addColorStop(1, rgbStr(lerpRGB([102, 118, 162], [168, 122, 124], isWarm)));
    ctx.fillStyle = snowGrad;
    ctx.beginPath();
    ctx.moveTo(cx - islandW * 0.505, topY + 6);
    ctx.quadraticCurveTo(cx - islandW * 0.34, topY - 12, cx - islandW * 0.14, topY - 5);
    ctx.quadraticCurveTo(cx, topY - 13, cx + islandW * 0.16, topY - 6);
    ctx.quadraticCurveTo(cx + islandW * 0.36, topY - 11, cx + islandW * 0.505, topY + 6);
    ctx.quadraticCurveTo(cx + islandW * 0.32, topY + 26, cx + islandW * 0.08, topY + 19);
    ctx.quadraticCurveTo(cx - islandW * 0.22, topY + 27, cx - islandW * 0.505, topY + 6);
    ctx.closePath();
    ctx.fill();

    // Quiet small carved stone candle pedestal resting at the shrine center
    const pedW = 22;
    const pedH = 14;
    ctx.fillStyle = rgbStr(lerpRGB([58, 70, 108], [108, 82, 96], isWarm));
    ctx.beginPath();
    ctx.moveTo(cx - pedW * 0.65, topY + 3);
    ctx.lineTo(cx - pedW * 0.45, topY - pedH);
    ctx.lineTo(cx + pedW * 0.45, topY - pedH);
    ctx.lineTo(cx + pedW * 0.65, topY + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgbStr(lerpRGB([150, 168, 206], [244, 198, 162], isWarm), 0.72);
    ctx.fillRect(cx - pedW * 0.5, topY - pedH, pedW, 3);

    // Rich storybook evergreens flanking the shrine island
    this.drawRichPine(ctx, cx - islandW * 0.38, topY + 1, islandW * 0.082, isWarm, 1, false, ambientTime);
    this.drawRichPine(ctx, cx - islandW * 0.31, topY + 3, islandW * 0.056, isWarm, 1, false, ambientTime);
    this.drawRichPine(ctx, cx + islandW * 0.37, topY + 2, islandW * 0.072, isWarm, -1, false, ambientTime);
  }

  private drawRichPine(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    size: number,
    isWarm: number,
    lightSide: 1 | -1,
    decorated: boolean,
    ambientTime: number
  ): void {
    // Trunk
    ctx.fillStyle = rgbStr(lerpRGB([28, 34, 62], [62, 42, 54], isWarm));
    ctx.fillRect(x - size * 0.09, baseY - size * 0.25, size * 0.18, size * 0.3);

    const pineDeep = rgbStr(lerpRGB([22, 38, 66], [42, 48, 66], isWarm));
    const pineMid = rgbStr(lerpRGB([36, 58, 92], [72, 66, 86], isWarm));
    const snowCap = rgbStr(lerpRGB([206, 224, 248], [255, 228, 204], isWarm), 0.9);
    const rimColor = `rgba(255, 214, 152, ${0.18 + isWarm * 0.38})`;

    // Four lush scalloped overlapping pine bough tiers
    for (let i = 0; i < 4; i++) {
      const y = baseY - size * 0.18 - i * size * 0.44;
      const w = size * (1.08 - i * 0.2);
      const h = size * (0.72 - i * 0.06);

      // Deep pine tier body with scalloped soft base
      ctx.fillStyle = i % 2 === 0 ? pineDeep : pineMid;
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.quadraticCurveTo(x - w * 0.28, y - h * 0.38, x - w * 0.56, y);
      ctx.quadraticCurveTo(x - w * 0.28, y + h * 0.14, x, y + h * 0.06);
      ctx.quadraticCurveTo(x + w * 0.28, y + h * 0.14, x + w * 0.56, y);
      ctx.quadraticCurveTo(x + w * 0.28, y - h * 0.38, x, y - h);
      ctx.closePath();
      ctx.fill();

      // Curved soft snow pillow clinging to upper bough tips
      ctx.fillStyle = snowCap;
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.quadraticCurveTo(x - w * 0.18, y - h * 0.52, x - w * 0.4, y - h * 0.16);
      ctx.quadraticCurveTo(x - w * 0.15, y - h * 0.28, x, y - h * 0.42);
      ctx.quadraticCurveTo(x + w * 0.16, y - h * 0.28, x + w * 0.42, y - h * 0.16);
      ctx.quadraticCurveTo(x + w * 0.18, y - h * 0.52, x, y - h);
      ctx.closePath();
      ctx.fill();

      // Subtle warm directional rim light on side facing the candles/tree
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.quadraticCurveTo(x + lightSide * w * 0.24, y - h * 0.38, x + lightSide * w * 0.54, y - 2);
      ctx.stroke();

      // Optional subtle festive starlight baubles on ridge pines
      if (decorated && i < 3) {
        const twinkle = 0.72 + 0.28 * Math.sin(ambientTime * 2.4 + i * 1.9 + x);
        ctx.fillStyle = i % 2 === 0 ? `rgba(255, 224, 152, ${twinkle})` : `rgba(255, 188, 162, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(x + lightSide * w * 0.28, y - 1, Math.max(1.6, size * 0.042), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawAct1And2Characters(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    groundY: number,
    width: number,
    t: number,
    ambientTime: number
  ): void {
    const scale = clamp(width / 1020, 0.78, 1.16);
    const lit = smoothRange(t, CANDLE_IGNITE_TIME - 0.05, CANDLE_IGNITE_TIME + 0.35);

    const approach = smoothRange(t, 4.3, 5.65);
    // Step right in so both candle flames literally kiss at t=5.75s!
    const charAX = centerX - lerp(62, 22, approach) * scale;
    const charAY = groundY;
    const tiltA = smoothRange(t, 5.2, 5.75) * (1 - smoothRange(t, 6.4, 7.6)) * 0.14;

    const glide = easeOutCubic(clamp((t - 2.3) / 2.4));
    const hasGlided = t >= 2.3;
    const charBX = centerX + lerp(225, 62, glide) * scale - approach * 40 * scale;
    const charBY =
      groundY - (1 - glide) * 215 * scale - Math.sin(glide * Math.PI) * 32 * scale;
    const tiltB = -smoothRange(t, 5.2, 5.75) * (1 - smoothRange(t, 6.4, 7.6)) * 0.14;
    const flyingB = hasGlided && glide < 0.96;

    // Warm ground bounce-light pool radiating outward when candles meet
    if (lit > 0.01) {
      const pool = ctx.createRadialGradient(centerX, groundY + 2, 4, centerX, groundY + 2, 175 * scale);
      pool.addColorStop(0, `rgba(255, 208, 134, ${0.48 * lit})`);
      pool.addColorStop(0.55, `rgba(255, 168, 124, ${0.18 * lit})`);
      pool.addColorStop(1, 'rgba(255, 168, 124, 0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(centerX, groundY + 2, 175 * scale, 30 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Character A: Quỳnh Ngô
    this.drawSkyChild(ctx, {
      x: charAX,
      y: charAY,
      scale,
      facing: 1,
      style: QUYNH_STYLE,
      ambientTime,
      phaseOffset: 0,
      tilt: tiltA,
      candleLit: lit > 0.05 ? lit : 0.08,
      holdCandle: true,
      pose: 'stand',
      wave: smoothRange(t, 7.2, 9.5) * Math.sin(ambientTime * 3.8) * 0.12,
    });

    // Subtle cold winter breath puff before the warm candle ignites
    if (t < CANDLE_IGNITE_TIME) {
      const bp = (ambientTime * 0.48) % 1;
      const bAlpha = Math.sin(bp * Math.PI) * 0.34 * (1 - smoothRange(t, 5.4, 5.8));
      if (bAlpha > 0.01) {
        ctx.fillStyle = `rgba(232, 242, 255, ${bAlpha})`;
        ctx.beginPath();
        ctx.arc(
          charAX + (12 + bp * 15) * scale,
          charAY - (53 + bp * 10) * scale,
          (2.2 + bp * 4.2) * scale,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    // Character B: Friend
    if (hasGlided) {
      ctx.save();
      ctx.globalAlpha = clamp((t - 2.3) / 0.65);
      this.drawSkyChild(ctx, {
        x: charBX,
        y: charBY,
        scale,
        facing: -1,
        style: FRIEND_STYLE,
        ambientTime,
        phaseOffset: 1.4,
        tilt: flyingB ? -0.26 : tiltB,
        candleLit: lit > 0.05 ? lit : 0.08,
        holdCandle: !flyingB,
        pose: flyingB ? 'fly' : 'stand',
        wave: smoothRange(t, 7.6, 10.0) * Math.sin(ambientTime * 3.6 + 1) * 0.12,
      });
      ctx.restore();
    }

    // Gentle rising warm light embers & friendship star motes in Act II
    const bondAlpha = smoothRange(t, 6.6, 8.2) * (1 - smoothRange(t, 11.2, 12.2));
    if (bondAlpha > 0.01) {
      for (let i = 0; i < 4; i++) {
        const rise = (ambientTime * (0.42 + i * 0.08) + i * 0.27) % 1;
        const hx = centerX + Math.sin(ambientTime * 1.8 + i * 2.1) * (14 + i * 6) * scale;
        const hy = groundY - (56 + rise * 68) * scale;
        ctx.save();
        ctx.globalAlpha = bondAlpha * Math.sin(rise * Math.PI);
        if (i === 0) {
          this.drawEightPointStar(ctx, hx, hy, 5.8 * scale, '#ffe8ba', 20 * scale);
        } else {
          ctx.fillStyle = '#ffe5ac';
          ctx.beginPath();
          ctx.arc(hx, hy, (2.2 - i * 0.3) * scale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  private drawIgnitionBurst(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    dt: number
  ): void {
    const maxR = Math.max(width, height) * 0.58;

    for (let ring = 0; ring < 2; ring++) {
      const localDt = dt - ring * 0.16;
      if (localDt >= 0 && localDt < 2.1) {
        const p = easeOutQuart(localDt / 2.1);
        const r = p * maxR * (ring === 0 ? 1 : 0.72);
        const alpha = (1 - p) * (ring === 0 ? 0.52 : 0.34);
        ctx.strokeStyle = `rgba(255, 224, 168, ${alpha})`;
        ctx.lineWidth = lerp(ring === 0 ? 5.5 : 3, 0.8, p);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (const s of this.sparks) {
      const localDt = dt - s.offset;
      if (localDt <= 0 || localDt > s.life) continue;
      const p = localDt / s.life;
      const dist = easeOutCubic(p) * s.speed * Math.min(width, height) * 0.42;
      const sx = x + Math.cos(s.angle) * dist;
      const sy = y + Math.sin(s.angle) * dist - p * p * 75;
      const alpha = (1 - p) * 0.95;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * (1 - p * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Swirl of luminous golden Sky butterflies
    const bAlpha = smoothRange(dt, 0.15, 0.85) * (1 - smoothRange(dt, 4.8, 6.2));
    if (bAlpha > 0.01) {
      ctx.save();
      for (const b of this.butterflies) {
        const angle = b.orbitAngle + dt * b.speed;
        const bx = x + Math.cos(angle) * b.orbitRadius * (0.75 + Math.min(dt, 2.2) * 0.16);
        const by = y + b.heightOffset - dt * 16 + Math.sin(angle * 2 + b.phase) * 20;
        const flap = 0.25 + 0.75 * Math.abs(Math.sin(dt * b.wingSpeed + b.phase));

        const glow = ctx.createRadialGradient(bx, by, 1, bx, by, b.size * 2.2);
        glow.addColorStop(0, `rgba(255, 232, 168, ${bAlpha * 0.52})`);
        glow.addColorStop(1, 'rgba(255, 232, 168, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(bx, by, b.size * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = bAlpha * 0.95;
        ctx.fillStyle = '#fff0c6';
        ctx.beginPath();
        ctx.ellipse(
          bx - b.size * 0.58 * flap,
          by,
          b.size * flap,
          b.size * 0.54,
          -0.42,
          0,
          Math.PI * 2
        );
        ctx.ellipse(
          bx + b.size * 0.58 * flap,
          by,
          b.size * flap,
          b.size * 0.54,
          0.42,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawAct3Flight(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    t: number,
    ambientTime: number,
    flightFactor: number
  ): void {
    const p = clamp((t - 11.6) / 6.8);
    const scale = clamp(width / 1020, 0.72, 1.06);

    const pathAt = (u: number): [number, number] => {
      const fx = lerp(0.14, 0.84, easeInOutCubic(u));
      const fy =
        0.54 -
        Math.sin(u * Math.PI) * 0.17 +
        Math.sin(u * Math.PI * 2.2) * 0.04;
      return [fx * width, fy * height];
    };

    ctx.save();
    ctx.globalAlpha = flightFactor;

    const [hx, hy] = pathAt(p);
    const tailStart = Math.max(0, p - 0.36);
    const [tx0, ty0] = pathAt(tailStart);

    // Dynamic tail-to-head gradient so the light ribbons always glow right from start!
    const drawRibbon = (offsetY: number, color: string, widthPx: number) => {
      const grad = ctx.createLinearGradient(tx0, ty0, hx, hy);
      grad.addColorStop(0, 'rgba(255,220,160,0)');
      grad.addColorStop(0.65, color);
      grad.addColorStop(1, color);
      ctx.strokeStyle = grad;
      ctx.lineWidth = widthPx;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const samples = 28;
      for (let i = 0; i <= samples; i++) {
        const u = lerp(tailStart, p, i / samples);
        const [rx, ry] = pathAt(u);
        const wave = Math.sin(u * 28 - ambientTime * 4.4 + offsetY) * 7.5;
        if (i === 0) ctx.moveTo(rx, ry + offsetY + wave);
        else ctx.lineTo(rx, ry + offsetY + wave);
      }
      ctx.stroke();
    };

    drawRibbon(-9, 'rgba(255, 206, 138, 0.74)', 3.8);
    drawRibbon(9, 'rgba(182, 214, 255, 0.64)', 3.2);
    drawRibbon(0, 'rgba(255, 244, 212, 0.48)', 1.7);

    const aura = ctx.createRadialGradient(hx, hy - 14, 6, hx, hy - 14, 112 * scale);
    aura.addColorStop(0, 'rgba(255, 224, 166, 0.34)');
    aura.addColorStop(1, 'rgba(255, 224, 166, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(hx, hy - 14, 112 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Sparkling wing-dust trailing directly from cape tips
    for (let i = 0; i < 8; i++) {
      const u = Math.max(0, p - i * 0.028 - (ambientTime * 0.015) % 0.02);
      const [sx, sy] = pathAt(u);
      const alpha = (1 - i / 8) * 0.88;
      ctx.fillStyle = `rgba(255, 240, 198, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx - 20 * scale, sy + Math.sin(i * 2.1 + ambientTime * 6) * 11, (2.6 - i * 0.22) * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Trailing friend (blue-lavender cape)
    const bob = Math.sin(ambientTime * 2.8) * 3.5;
    this.drawSkyChild(ctx, {
      x: hx - 32 * scale,
      y: hy + 10 * scale + bob,
      scale: scale * 0.96,
      facing: 1,
      style: FRIEND_STYLE,
      ambientTime,
      phaseOffset: 0.7,
      tilt: 0.46,
      candleLit: 0,
      holdCandle: false,
      pose: 'fly',
      wave: 0,
    });

    // Leading friend (Quỳnh Ngô — amber-coral cape)
    this.drawSkyChild(ctx, {
      x: hx + 28 * scale,
      y: hy - 2 * scale - bob * 0.6,
      scale: scale * 0.98,
      facing: 1,
      style: QUYNH_STYLE,
      ambientTime,
      phaseOffset: 0,
      tilt: 0.42,
      candleLit: 0.45,
      holdCandle: false,
      pose: 'fly',
      wave: 0,
    });

    // Draw reaching arms & glowing clasped-hand friendship star orb cleanly BETWEEN both shoulders
    const backHandX = hx - 22 * scale;
    const backHandY = hy - 26 * scale + bob;
    const frontHandX = hx + 16 * scale;
    const frontHandY = hy - 34 * scale - bob * 0.6;
    const handMidX = (backHandX + frontHandX) * 0.5;
    const handMidY = (backHandY + frontHandY) * 0.5;

    ctx.lineCap = 'round';
    ctx.strokeStyle = FRIEND_STYLE.capeMid;
    ctx.lineWidth = 4.2 * scale;
    ctx.beginPath();
    ctx.moveTo(backHandX - 6 * scale, backHandY + 4 * scale);
    ctx.lineTo(handMidX, handMidY);
    ctx.stroke();

    ctx.strokeStyle = QUYNH_STYLE.capeMid;
    ctx.lineWidth = 4.2 * scale;
    ctx.beginPath();
    ctx.moveTo(frontHandX + 5 * scale, frontHandY + 6 * scale);
    ctx.lineTo(handMidX, handMidY);
    ctx.stroke();

    this.drawEightPointStar(ctx, handMidX, handMidY, 4.6 * scale, '#fff9e6', 18 * scale);

    ctx.restore();
  }

  private drawFinaleRidgeAndDuo(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    t: number,
    ambientTime: number,
    reveal: number,
    finaleFactor: number
  ): void {
    const isPortrait = height > width * 1.1;
    const ridgeY = height * lerp(0.76, isPortrait ? 0.535 : 0.615, finaleFactor);
    const scale = clamp(width / 1020, 0.74, 1.04);

    ctx.save();
    ctx.globalAlpha = reveal;

    // Gentle curved snowy ridge right underneath the constellation tree
    const ridgeGrad = ctx.createLinearGradient(0, ridgeY - 26, 0, height);
    ridgeGrad.addColorStop(0, 'rgba(222, 212, 232, 0.9)');
    ridgeGrad.addColorStop(0.24, 'rgba(72, 68, 108, 0.94)');
    ridgeGrad.addColorStop(1, 'rgba(14, 19, 44, 0.98)');
    ctx.fillStyle = ridgeGrad;
    ctx.beginPath();
    ctx.moveTo(-20, height + 10);
    ctx.quadraticCurveTo(width * 0.25, ridgeY - 12, width * 0.5, ridgeY - 20);
    ctx.quadraticCurveTo(width * 0.76, ridgeY - 10, width + 20, ridgeY + 26);
    ctx.lineTo(width + 20, height + 10);
    ctx.closePath();
    ctx.fill();

    // Soft glowing horizon snow rim
    ctx.strokeStyle = 'rgba(255, 228, 190, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-20, ridgeY + 18);
    ctx.quadraticCurveTo(width * 0.25, ridgeY - 12, width * 0.5, ridgeY - 20);
    ctx.quadraticCurveTo(width * 0.76, ridgeY - 10, width + 20, ridgeY + 26);
    ctx.stroke();

    // Flanking layered storybook pines subtly decorated with warm twinkles
    this.drawRichPine(ctx, width * 0.14, ridgeY + 4, 48 * scale, 0.82, 1, true, ambientTime);
    this.drawRichPine(ctx, width * 0.20, ridgeY + 2, 32 * scale, 0.85, 1, false, ambientTime);
    this.drawRichPine(ctx, width * 0.82, ridgeY + 5, 44 * scale, 0.82, -1, true, ambientTime);
    this.drawRichPine(ctx, width * 0.87, ridgeY + 9, 29 * scale, 0.85, -1, false, ambientTime);

    // Two cozy seated Sky friends gathered around a glowing festive stone lantern
    const duoCenterX = width * 0.5;
    const duoY = ridgeY - 16;

    const pool = ctx.createRadialGradient(duoCenterX, duoY - 10, 4, duoCenterX, duoY - 10, 128 * scale);
    pool.addColorStop(0, 'rgba(255, 214, 140, 0.52)');
    pool.addColorStop(0.55, 'rgba(255, 168, 128, 0.18)');
    pool.addColorStop(1, 'rgba(255, 168, 128, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(duoCenterX, duoY - 10, 128 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Detailed cozy sculpted Sky campfire lantern/candle nestled between them
    this.drawSculptedCandle(ctx, duoCenterX, duoY - 1, scale * 1.15, 1, ambientTime, 0.5, true);

    // Small neatly wrapped festive gift box with twin satin ribbon bow beside the lantern
    const gx = duoCenterX + 15 * scale;
    const gy = duoY - 0.5;
    ctx.fillStyle = '#c45b58';
    ctx.beginPath();
    ctx.roundRect(gx - 5.8 * scale, gy - 9 * scale, 11.6 * scale, 9 * scale, 1.5 * scale);
    ctx.fill();
    ctx.fillStyle = '#f8d894';
    ctx.fillRect(gx - 1.15 * scale, gy - 9 * scale, 2.3 * scale, 9 * scale);
    ctx.fillRect(gx - 5.8 * scale, gy - 5.2 * scale, 11.6 * scale, 2 * scale);
    // Satin bow loops
    ctx.strokeStyle = '#ffe3a3';
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.ellipse(gx - 2.6 * scale, gy - 10.6 * scale, 2.8 * scale, 1.6 * scale, -0.45, 0, Math.PI * 2);
    ctx.ellipse(gx + 2.6 * scale, gy - 10.6 * scale, 2.8 * scale, 1.6 * scale, 0.45, 0, Math.PI * 2);
    ctx.stroke();

    // Soft rising ember motes floating up into the constellation tree above the duo
    for (let i = 0; i < 5; i++) {
      const rise = (ambientTime * (0.28 + i * 0.05) + i * 0.21) % 1;
      const ex = duoCenterX + Math.sin(ambientTime * 1.4 + i * 1.7) * (12 + i * 5) * scale;
      const ey = duoY - (18 + rise * 78) * scale;
      ctx.fillStyle = `rgba(255, 224, 158, ${Math.sin(rise * Math.PI) * 0.7})`;
      ctx.beginPath();
      ctx.arc(ex, ey, (1.9 - rise * 0.9) * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Symmetrical cozy seated duo leaning warmly toward the candle flame
    this.drawSkyChild(ctx, {
      x: duoCenterX - 31 * scale,
      y: duoY,
      scale: scale * 0.92,
      facing: 1,
      style: QUYNH_STYLE,
      ambientTime,
      phaseOffset: 0.3,
      tilt: 0.06,
      candleLit: 0.75,
      holdCandle: false,
      pose: 'sit',
      wave: smoothRange(t, 24.8, 26.8) * Math.sin(ambientTime * 2.2) * 0.08,
    });

    this.drawSkyChild(ctx, {
      x: duoCenterX + 33 * scale,
      y: duoY,
      scale: scale * 0.92,
      facing: -1,
      style: FRIEND_STYLE,
      ambientTime,
      phaseOffset: 1.8,
      tilt: -0.06,
      candleLit: 0.75,
      holdCandle: false,
      pose: 'sit',
      wave: 0,
    });

    ctx.restore();
  }

  private drawSculptedCandle(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    scale: number,
    lit: number,
    ambientTime: number,
    phaseOffset: number,
    withSaucer: boolean
  ): void {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);

    if (withSaucer) {
      // Brass & stone dish saucer
      ctx.fillStyle = '#6c5a6c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cfa772';
      ctx.beginPath();
      ctx.ellipse(0, -1, 6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tapered sculpted ivory wax body with warm top bounce gradient
    const waxGrad = ctx.createLinearGradient(-3, -12, 3, 0);
    waxGrad.addColorStop(0, '#fffaf0');
    waxGrad.addColorStop(0.55, '#f4e3c4');
    waxGrad.addColorStop(1, '#d3b896');
    ctx.fillStyle = waxGrad;
    ctx.beginPath();
    ctx.roundRect(-2.6, -12.5, 5.2, 12.2, 1.2);
    ctx.fill();

    // Subtle melted wax drip on front edge
    ctx.fillStyle = '#fff9ec';
    ctx.beginPath();
    ctx.ellipse(-1.4, -10.5, 1, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wick
    ctx.strokeStyle = '#3b2b28';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -12.5);
    ctx.lineTo(0, -14.8);
    ctx.stroke();

    if (lit > 0.04) {
      const flicker = 0.88 + Math.sin(ambientTime * 8.4 + phaseOffset) * 0.14;
      const glowR = 40 * lit * flicker;
      const glow = ctx.createRadialGradient(0, -18, 1, 0, -18, glowR);
      glow.addColorStop(0, `rgba(255, 240, 194, ${0.88 * lit})`);
      glow.addColorStop(0.35, `rgba(255, 192, 112, ${0.42 * lit})`);
      glow.addColorStop(1, 'rgba(255, 192, 112, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -18, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Layered teardrop flame (saffron outer -> bright golden middle -> incandescent white core)
      ctx.fillStyle = `rgba(255, 166, 86, ${lit * 0.95})`;
      ctx.beginPath();
      ctx.ellipse(0, -17.8, 3.8 * flicker, 7.2 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 224, 134, ${lit})`;
      ctx.beginPath();
      ctx.ellipse(0, -17.2, 2.5 * flicker, 5.1 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 254, 246, ${lit})`;
      ctx.beginPath();
      ctx.ellipse(0, -16.4, 1.35, 2.9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawSkyChild(
    ctx: CanvasRenderingContext2D,
    opts: {
      x: number;
      y: number;
      scale: number;
      facing: 1 | -1;
      style: SkyChildStyle;
      ambientTime: number;
      phaseOffset: number;
      tilt: number;
      candleLit: number;
      holdCandle: boolean;
      pose: 'stand' | 'fly' | 'sit';
      wave: number;
    }
  ): void {
    const {
      x,
      y,
      scale,
      facing,
      style,
      ambientTime,
      phaseOffset,
      tilt,
      candleLit,
      holdCandle,
      pose,
      wave,
    } = opts;

    const flying = pose === 'fly';
    const sitting = pose === 'sit';
    const flutter = Math.sin(ambientTime * (flying ? 8.5 : 2.6) + phaseOffset) * (flying ? 7.5 : 2.2);
    const bodyShiftY = sitting ? 14 : 0;

    ctx.save();
    ctx.translate(x, y);

    // Grounded flat contact shadow BEFORE torso tilt so it sits flush on the snow
    if (!flying) {
      ctx.fillStyle = 'rgba(18, 22, 48, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5, (sitting ? 18 : 14) * scale, 3.8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(tilt);
    ctx.scale(facing * scale, scale);
    ctx.translate(0, bodyShiftY);

    // 1. Articulated tunic legs & rounded winter boots
    if (sitting) {
      // Cozy tucked forward knee silhouette in cream tunic & dark winter boots
      ctx.fillStyle = '#efe4d0';
      ctx.beginPath();
      ctx.roundRect(-6, -26, 20, 11, 5);
      ctx.fill();
      ctx.fillStyle = '#26243d';
      ctx.beginPath();
      ctx.roundRect(10, -21, 9, 7.5, 3.5);
      ctx.fill();
    } else if (flying) {
      ctx.strokeStyle = '#ece1cc';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -15);
      ctx.lineTo(-17, -9 + flutter * 0.35);
      ctx.moveTo(2, -15);
      ctx.lineTo(-13, -4 + flutter * 0.25);
      ctx.stroke();

      ctx.fillStyle = '#26243d';
      ctx.beginPath();
      ctx.ellipse(-18, -9 + flutter * 0.35, 3.6, 2.4, -0.35, 0, Math.PI * 2);
      ctx.ellipse(-14, -4 + flutter * 0.25, 3.6, 2.4, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Soft cream pants tucked into tiny winter boots
      ctx.strokeStyle = '#efe4d0';
      ctx.lineWidth = 4.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.5, -19);
      ctx.lineTo(-4.5, -5);
      ctx.moveTo(4.5, -19);
      ctx.lineTo(4.5, -5);
      ctx.stroke();

      ctx.fillStyle = '#25233c';
      ctx.beginPath();
      ctx.roundRect(-7.5, -6, 7.2, 6, 2.6);
      ctx.roundRect(1.5, -6, 8, 6, 2.6);
      ctx.fill();
    }

    // 2. Back inner cape shadow fold (gives genuine 3D cloth volume)
    ctx.fillStyle = style.capeDeep;
    ctx.beginPath();
    ctx.moveTo(-4, -44);
    ctx.quadraticCurveTo(-28 - flutter * 0.8, -28, -26 - flutter * 1.1, sitting ? -14 : -10);
    ctx.quadraticCurveTo(-4, -4, 14, sitting ? -16 : -13);
    ctx.quadraticCurveTo(11, -30, 5, -44);
    ctx.closePath();
    ctx.fill();

    // 3. Sculpted multi-stop layered Sky Cape with scalloped Days of Feast fur hem
    const capeGrad = ctx.createLinearGradient(-20, -45, 16, -8);
    capeGrad.addColorStop(0, style.capeTop);
    capeGrad.addColorStop(0.58, style.capeMid);
    capeGrad.addColorStop(1, style.capeDeep);
    ctx.fillStyle = capeGrad;

    const hemY = sitting ? -15 : -11;
    ctx.beginPath();
    ctx.moveTo(-5, -44);
    ctx.quadraticCurveTo(-25 - flutter * 0.65, -26, -24 - flutter, hemY);
    ctx.quadraticCurveTo(-13 - flutter * 0.4, hemY + 5, -4, hemY + 1);
    ctx.quadraticCurveTo(6, hemY + 5.5, 16, hemY - 2);
    ctx.quadraticCurveTo(14, -30, 6, -44);
    ctx.closePath();
    ctx.fill();

    // Subtle diamond weave texture lines on cape
    ctx.strokeStyle = 'rgba(255, 245, 225, 0.14)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-6, -38);
    ctx.quadraticCurveTo(-12 - flutter * 0.35, -24, -14 - flutter * 0.7, hemY + 1);
    ctx.moveTo(0, -39);
    ctx.quadraticCurveTo(-2 - flutter * 0.2, -25, -2, hemY + 1);
    ctx.stroke();

    // Soft cream fluffy winter hem trim
    ctx.strokeStyle = style.capeTrim;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-23 - flutter, hemY);
    ctx.quadraticCurveTo(-13 - flutter * 0.4, hemY + 4.5, -4, hemY + 0.8);
    ctx.quadraticCurveTo(6, hemY + 4.8, 15.5, hemY - 2);
    ctx.stroke();

    // Authentic Sky 5-star glowing Winged Light emblem down the cape back
    const starXBase = -9 - flutter * 0.22;
    for (let i = 0; i < 4; i++) {
      const sy = -36 + i * 5.6;
      const sx = starXBase - i * 1.1;
      const pulse = 0.78 + 0.22 * Math.sin(ambientTime * 2.4 + phaseOffset + i * 0.7);
      const r = i === 0 ? 3.2 : 2.3;
      ctx.fillStyle = `rgba(255, 248, 220, ${0.88 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r);
      ctx.lineTo(sx + r * 0.7, sy);
      ctx.lineTo(sx, sy + r);
      ctx.lineTo(sx - r * 0.7, sy);
      ctx.closePath();
      ctx.fill();
    }

    // Warm rim highlight along front shoulder edge when facing candle light
    ctx.strokeStyle = `rgba(255, 232, 186, ${0.22 + candleLit * 0.48})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6, -43);
    ctx.quadraticCurveTo(14.5, -30, 15.5, hemY - 2);
    ctx.stroke();

    // 4. Layered rippling winter scarf + golden shoulder clasp
    const scarfGrad = ctx.createLinearGradient(-26, -34, 8, -44);
    scarfGrad.addColorStop(0, style.scarfShadow);
    scarfGrad.addColorStop(0.65, style.scarfMain);
    scarfGrad.addColorStop(1, style.scarfMain);

    // Trailing ribbon tail behind shoulder
    ctx.strokeStyle = scarfGrad;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1, -43);
    ctx.quadraticCurveTo(-15 - flutter * 0.55, -40, -25 - flutter * 1.15, -34 + flutter * 0.35);
    ctx.stroke();

    // Cozy neck cowl collar
    ctx.fillStyle = style.scarfMain;
    ctx.beginPath();
    ctx.ellipse(1, -43.5, 9.8, 3.8, 0.04, 0, Math.PI * 2);
    ctx.fill();

    // Golden diamond cape clasp
    ctx.fillStyle = style.accentColor;
    ctx.beginPath();
    ctx.moveTo(5.8, -45.6);
    ctx.lineTo(8.2, -43.4);
    ctx.lineTo(5.8, -41.2);
    ctx.lineTo(3.4, -43.4);
    ctx.closePath();
    ctx.fill();

    // 5. Expressive porcelain-ivory Sky child mask & face
    const headY = -53.5;
    const headGrad = ctx.createRadialGradient(4.5, headY - 2, 1, 1, headY, 12.2);
    headGrad.addColorStop(0, '#fffaf0');
    headGrad.addColorStop(0.68, '#f0e2ce');
    headGrad.addColorStop(1, '#c8b5a8');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(1.2, headY, 10.6, 0, Math.PI * 2);
    ctx.fill();

    // Gentle warm cheek blush amplified by warm candle bounce-light
    ctx.fillStyle = `rgba(248, 162, 128, ${0.26 + candleLit * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(5.8, headY + 2.4, 2.8, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm rim bounce highlight along the front curve of the mask when facing firelight
    if (candleLit > 0.1) {
      ctx.strokeStyle = `rgba(255, 226, 174, ${0.42 * candleLit})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(1.2, headY, 10.2, -0.45 * Math.PI, 0.38 * Math.PI, false);
      ctx.stroke();
    }

    // Expressive glowing almond eyes with gentle periodic blink
    const blinkPhase = (ambientTime * 0.28 + phaseOffset) % 1;
    const eyeScaleY = blinkPhase > 0.96 ? 0.18 : 1;
    ctx.fillStyle = '#2d2538';
    ctx.beginPath();
    ctx.ellipse(6.8, headY + 0.2, 1.45, 2.35 * eyeScaleY, -0.06, 0, Math.PI * 2);
    ctx.fill();
    // Tiny warm eye sparkle catchlight
    if (eyeScaleY > 0.5) {
      ctx.fillStyle = '#fff9ec';
      ctx.beginPath();
      ctx.arc(7.1, headY - 0.8, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Distinct Iconic Hairstyles & Festive Winter Accessories
    if (style.variant === 'quynh') {
      // Quỳnh Ngô: soft swept Sky bob with playful side tuft & golden star hairpin
      ctx.fillStyle = style.hairColor;
      ctx.beginPath();
      ctx.arc(0, headY - 1.6, 11.4, Math.PI * 0.82, Math.PI * 2.02, false);
      ctx.quadraticCurveTo(4.5, headY - 4.2, 0.8, headY - 1.8);
      ctx.quadraticCurveTo(-2.5, headY + 7.2, -10.2, headY + 8.6);
      ctx.quadraticCurveTo(-13.8, headY + 3.2, -10.8, headY - 2.2);
      ctx.closePath();
      ctx.fill();

      // Glossy hair rim sheen
      ctx.strokeStyle = style.hairHighlight;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, headY - 2, 9.6, Math.PI * 1.15, Math.PI * 1.78, false);
      ctx.stroke();

      // Cute fluffy festive winter earmuff perched neatly on side
      ctx.fillStyle = '#fff2da';
      ctx.beginPath();
      ctx.arc(-1.8, headY + 1.2, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e89668';
      ctx.beginPath();
      ctx.arc(-1.8, headY + 1.2, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Tiny golden star hairpin crowning her bangs
      this.drawEightPointStar(ctx, 4.4, headY - 7.2, 3.3, '#ffe399', 8);
    } else {
      // Friend: tousled short Sky hair with cozy fleece-trimmed winter hood/beanie
      ctx.fillStyle = style.hairColor;
      ctx.beginPath();
      ctx.arc(0.4, headY - 1.2, 11.2, Math.PI * 0.86, Math.PI * 1.98, false);
      ctx.quadraticCurveTo(4, headY - 4.8, 0.6, headY - 2.4);
      ctx.quadraticCurveTo(-4, headY + 4, -10.2, headY + 5);
      ctx.closePath();
      ctx.fill();

      // Cozy twilight-blue knitted beanie with cream fur cuff & pom-pom
      ctx.fillStyle = '#4f6ea8';
      ctx.beginPath();
      ctx.arc(0, headY - 4.4, 10.6, Math.PI, Math.PI * 2, false);
      ctx.quadraticCurveTo(-2, headY - 18.5, -13, headY - 11);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fff3de';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, headY - 3.6, 10.8, Math.PI * 1.06, Math.PI * 1.96, false);
      ctx.stroke();

      // Cute fluffy pom-pom tip swaying softly
      ctx.fillStyle = '#fff3de';
      ctx.beginPath();
      ctx.arc(-13.4 - flutter * 0.14, headY - 11, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Outstretched hand holding the sculpted golden candle
    if (holdCandle) {
      const handX = 16.5;
      const handY = -36 + wave * 16;

      // Cape-colored sleeve arm
      ctx.strokeStyle = style.capeMid;
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6, -39);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      // Tiny cuff & warm mitten hand
      ctx.fillStyle = style.capeTrim;
      ctx.beginPath();
      ctx.arc(handX - 1.5, handY, 2.8, 0, Math.PI * 2);
      ctx.fill();

      this.drawSculptedCandle(ctx, handX + 1.2, handY - 0.5, 1.0, candleLit, ambientTime, phaseOffset, false);
    }

    ctx.restore();
  }

  private drawSnow(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    ambientTime: number,
    isWarm: number,
    flightFactor: number
  ): void {
    const speedBoost = 1 + flightFactor * 0.7;
    for (const f of this.snowflakes) {
      const fx =
        ((f.x +
          Math.sin(ambientTime * 0.55 + f.phase) * f.drift -
          this.windOffset * 1.15 * f.depth) %
          1) *
        width;
      const x = fx < 0 ? fx + width : fx;
      const y = ((f.y + ambientTime * f.speedY * speedBoost) % 1.05) * height - height * 0.02;

      const alpha = (0.28 + f.depth * 0.44) * (0.85 + 0.15 * Math.sin(ambientTime * 2 + f.phase));
      ctx.fillStyle =
        isWarm > 0.35 && f.phase > 3.1
          ? `rgba(255, 226, 172, ${alpha})`
          : `rgba(232, 242, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
