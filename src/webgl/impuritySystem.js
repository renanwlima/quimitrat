/**
 * Quimitrat — Contour-Following Stateful Impurity Particle System
 * - Before charcoal settles (bedSettle = 0), starts unfiltered across full width flowing left-to-right
 * - Each height band begins retaining impurities & deflecting flow strictly as its carbon grains settle
 * - Particles already past the bed exit continue smoothly off the right edge before respawning on the left
 */

import { bandSettlement } from './grainBed';

export const PARTICLE_STATE = {
  FREE: 0,
  DECELERATING: 1,
  ADSORBED: 2,
  ABSORBING: 3,
};

export class ImpuritySystem {
  constructor(bed, count = 380, { startUnfiltered = false } = {}) {
    this.bed = bed;
    this.count = count;

    this.x = new Float32Array(count);
    this.y = new Float32Array(count);
    this.vx = new Float32Array(count);
    this.vy = new Float32Array(count);
    this.size = new Float32Array(count);
    this.angle = new Float32Array(count);
    this.spin = new Float32Array(count);
    this.aspect = new Float32Array(count);
    this.shapeSeed = new Float32Array(count);
    this.tone = new Float32Array(count);
    this.baseOpacity = new Float32Array(count);
    this.opacity = new Float32Array(count);
    this.state = new Uint8Array(count);
    this.timer = new Float32Array(count);
    this.holdDuration = new Float32Array(count);
    this.captureBias = new Float32Array(count);

    if (startUnfiltered) {
      this.scatterUnfiltered();
    } else {
      for (let i = 0; i < count; i++) {
        this.respawn(i, true);
      }
      this.seedHeroCluster();
    }
  }

  setBed(bed, seedCluster = true) {
    this.bed = bed;
    if (seedCluster) {
      this.seedHeroCluster();
    }
  }

  // Ensures adsorbed specks cling right around the focal grain for the pore zoom stage once settled
  seedHeroCluster() {
    const hg = this.bed.heroGrain;
    if (!hg) return;
    const sampleCount = Math.min(10, Math.floor(this.count * 0.04));
    for (let k = 0; k < sampleCount; k++) {
      const ang = (k / sampleCount) * Math.PI * 1.4 - 0.7 + Math.PI;
      const dist = hg.r * (0.86 + (k % 3) * 0.08);
      this.x[k] = hg.x + (Math.cos(ang) * dist) / Math.max(this.bed.aspect, 0.5);
      this.y[k] = hg.y + Math.sin(ang) * dist;
      this.vx[k] = 0;
      this.vy[k] = 0;
      this.size[k] = 0.0042 + (k % 3) * 0.0018;
      this.state[k] = PARTICLE_STATE.ADSORBED;
      this.timer[k] = (k * 0.6) % 3.5;
      this.holdDuration[k] = 7.5 + (k % 4);
      this.baseOpacity[k] = 0.84;
      this.opacity[k] = 0.84;
    }
  }

  initParticleProps(i) {
    const sizeTier = Math.random();
    if (sizeTier < 0.52) {
      this.size[i] = 0.0036 + Math.random() * 0.0026;
    } else if (sizeTier < 0.88) {
      this.size[i] = 0.0062 + Math.random() * 0.0032;
    } else {
      this.size[i] = 0.0094 + Math.random() * 0.003;
    }
    this.angle[i] = Math.random() * Math.PI * 2;
    this.spin[i] = (Math.random() - 0.5) * 1.1;
    this.aspect[i] = 0.72 + Math.random() * 0.52;
    this.shapeSeed[i] = Math.random() * 100.0;
    this.tone[i] = Math.random();
    this.baseOpacity[i] = 0.58 + Math.random() * 0.36;
    this.opacity[i] = this.baseOpacity[i];
    this.state[i] = PARTICLE_STATE.FREE;
    this.timer[i] = 0;
    this.holdDuration[i] = 4.6 + Math.random() * 6.2;
    this.captureBias[i] = Math.random();
  }

  // Frame 1 unfiltered amber water: particles evenly spread across full screen with zero bed contour
  scatterUnfiltered() {
    for (let i = 0; i < this.count; i++) {
      const x = -0.04 + Math.random() * 1.06;
      const y = 0.03 + Math.random() * 0.94;
      const speedScale = 0.088 + Math.random() * 0.044;
      this.x[i] = x;
      this.y[i] = y;
      this.vx[i] = speedScale;
      this.vy[i] = Math.sin(y * 10.0 + x * 3.5) * 0.04 * speedScale;
      this.initParticleProps(i);
    }
  }

  respawn(i, initialScatter = false) {
    const y = 0.03 + Math.random() * 0.94;
    const leftEdge = this.bed.leftContour(y);
    const rightEdge = this.bed.rightContour(y);
    const bedSpan = rightEdge - leftEdge;

    const startX = initialScatter
      ? -0.02 + Math.random() * (leftEdge + bedSpan * 0.42)
      : -0.02 - Math.random() * 0.12;

    this.x[i] = startX;
    this.y[i] = y;

    const flow = this.bed.sampleFlow(Math.max(0, startX), y);
    const speedScale = 0.086 + Math.random() * 0.048;
    this.vx[i] = Math.max(0.55, flow.vx) * speedScale;
    this.vy[i] = flow.vy * speedScale;
    this.initParticleProps(i);
  }

  prewarm(steps = 360) {
    const dt = 1 / 45;
    for (let s = 0; s < steps; s++) {
      this.step(dt, 1.0);
    }
    this.seedHeroCluster();
  }

  step(dt, bedSettle = 1.0) {
    const clampedDt = Math.min(dt, 0.05);
    const bed = this.bed;

    for (let i = 0; i < this.count; i++) {
      const st = this.state[i];

      if (st === PARTICLE_STATE.ADSORBED) {
        this.timer[i] += clampedDt;
        this.opacity[i] = this.baseOpacity[i] * 0.94;
        if (this.timer[i] >= this.holdDuration[i]) {
          this.state[i] = PARTICLE_STATE.ABSORBING;
          this.timer[i] = 0;
        }
        continue;
      }

      if (st === PARTICLE_STATE.ABSORBING) {
        this.timer[i] += clampedDt;
        const fade = Math.max(0, 1 - this.timer[i] / 1.25);
        this.opacity[i] = this.baseOpacity[i] * 0.94 * fade;
        if (fade <= 0.01) {
          this.respawn(i, false);
        }
        continue;
      }

      let px = this.x[i];
      let py = this.y[i];

      const leftEdge = bed.leftContour(py);
      const rightEdge = bed.rightContour(py);
      const bedSpan = Math.max(0.14, rightEdge - leftEdge);
      const settled = bedSettle >= 0.999 ? 1.0 : bandSettlement(py, bedSettle);
      const baseSpeed = 0.092 + (i % 7) * 0.006;

      // Impurities already past the bed exit continue cleanly out the right edge without vanishing abruptly
      if (px > rightEdge - 0.02) {
        const blend = 1 - Math.exp(-clampedDt * 6.0);
        const exitVx = Math.max(this.vx[i], baseSpeed * 0.95);
        const exitVy = Math.sin(py * 10.0 + px * 3.5) * 0.03 * baseSpeed;
        this.vx[i] += (exitVx - this.vx[i]) * blend;
        this.vy[i] += (exitVy - this.vy[i]) * blend;
        px += this.vx[i] * clampedDt;
        py += this.vy[i] * clampedDt;
        this.angle[i] += this.spin[i] * clampedDt;

        if (py < 0.025) py = 0.025;
        else if (py > 0.975) py = 0.975;

        if (px > 1.06) {
          this.respawn(i, false);
          continue;
        }
        this.x[i] = px;
        this.y[i] = py;
        continue;
      }

      // Unsettled height band: free stream across screen from left to right, zero bed retention
      if (settled < 0.18) {
        const blend = 1 - Math.exp(-clampedDt * 7.0);
        const freeVx = baseSpeed;
        const freeVy = Math.sin(py * 10.0 + px * 3.5) * 0.04 * baseSpeed;
        this.vx[i] += (freeVx - this.vx[i]) * blend;
        this.vy[i] += (freeVy - this.vy[i]) * blend;
        px += this.vx[i] * clampedDt;
        py += this.vy[i] * clampedDt;
        this.angle[i] += this.spin[i] * clampedDt;

        if (py < 0.025) {
          py = 0.025;
          this.vy[i] = Math.abs(this.vy[i]);
        } else if (py > 0.975) {
          py = 0.975;
          this.vy[i] = -Math.abs(this.vy[i]);
        }

        if (px > 1.06) {
          this.respawn(i, false);
          continue;
        }
        this.x[i] = px;
        this.y[i] = py;
        continue;
      }

      // Settling / settled height band: deflect and retain only proportional to band settlement
      const inBed = px >= leftEdge - 0.06 && px <= rightEdge - 0.05;
      const flow = bed.sampleFlow(Math.max(0, Math.min(1, px)), Math.max(0, Math.min(1, py)));
      const { d, nx, ny } = bed.sampleSDF(Math.max(0, Math.min(1, px)), Math.max(0, Math.min(1, py)));

      let targetVx = flow.vx * baseSpeed;
      let targetVy = flow.vy * baseSpeed;
      if (px < leftEdge - 0.05) {
        targetVx = Math.max(targetVx, baseSpeed * 0.92);
      }
      targetVx = baseSpeed * (1.0 - settled) + targetVx * settled;
      targetVy = Math.sin(py * 10.0 + px * 3.5) * 0.04 * baseSpeed * (1.0 - settled) + targetVy * settled;

      if (st === PARTICLE_STATE.FREE) {
        const blend = 1 - Math.exp(-clampedDt * 9.0);
        this.vx[i] += (targetVx - this.vx[i]) * blend;
        this.vy[i] += (targetVy - this.vy[i]) * blend;

        if (d < 0.003) {
          const push = Math.min(0.0018, 0.003 - d) * settled;
          px += nx * push;
          py += ny * push;
          const vn = this.vx[i] * nx + this.vy[i] * ny;
          if (vn < 0) {
            this.vx[i] -= vn * nx * settled;
            this.vy[i] -= vn * ny * settled;
          }
          const damp = 1.0 - 0.12 * settled;
          this.vx[i] *= damp;
          this.vy[i] *= damp;
        }

        if (inBed && d < 0.004 && settled >= 0.30) {
          this.timer[i] += clampedDt * settled;
        } else if (d >= 0.005) {
          this.timer[i] = Math.max(0, this.timer[i] - clampedDt * 2.0);
        }

        const depthFactor = inBed ? Math.max(0, (px - (leftEdge - 0.04)) / bedSpan) : 0;
        const nearInletContour = px >= leftEdge - 0.05 && px <= leftEdge + 0.1;
        const surfaceThreshold = nearInletContour ? 0.014 : 0.011;
        const captureCutoff = (nearInletContour ? 0.88 : 0.72 + depthFactor * 0.28) * settled;
        const speed = Math.hypot(this.vx[i], this.vy[i]);
        const pinched = this.timer[i] > 0.14 || (inBed && d < 0.006 && speed < 0.02);

        if (
          settled >= 0.30 &&
          (pinched ||
            (inBed && d > -0.002 && d < surfaceThreshold && this.captureBias[i] < captureCutoff))
        ) {
          this.state[i] = PARTICLE_STATE.DECELERATING;
          this.timer[i] = 0;
        }
      } else if (st === PARTICLE_STATE.DECELERATING) {
        this.timer[i] += clampedDt;
        const drag = Math.exp(-clampedDt * 5.6);
        this.vx[i] *= drag;
        this.vy[i] *= drag;
        this.spin[i] *= Math.exp(-clampedDt * 6.5);

        if (d > 0.0005) {
          this.vx[i] -= nx * 0.016 * clampedDt;
          this.vy[i] -= ny * 0.016 * clampedDt;
        }

        const speed = Math.hypot(this.vx[i], this.vy[i]);
        if (d <= 0.002 || (speed < 0.008 && this.timer[i] > 0.16) || this.timer[i] > 0.85) {
          if (d < -0.001) {
            const snapPush = Math.min(0.0015, 0.0012 - d);
            px += nx * snapPush;
            py += ny * snapPush;
          }
          this.vx[i] = 0;
          this.vy[i] = 0;
          this.spin[i] = 0;
          this.state[i] = PARTICLE_STATE.ADSORBED;
          this.timer[i] = 0;
        }
      }

      px += this.vx[i] * clampedDt;
      py += this.vy[i] * clampedDt;
      this.angle[i] += this.spin[i] * clampedDt;

      if (py < 0.025) {
        py = 0.025;
        this.vy[i] = Math.abs(this.vy[i]);
      } else if (py > 0.975) {
        py = 0.975;
        this.vy[i] = -Math.abs(this.vy[i]);
      }

      const bedProgress = (px - leftEdge) / bedSpan;
      if (settled >= 0.75 && px > leftEdge && this.state[i] !== PARTICLE_STATE.ADSORBED) {
        if (bedProgress > 0.6) {
          const absorbWeight = (settled - 0.75) / 0.25;
          this.opacity[i] *= Math.exp(-clampedDt * 6.8 * absorbWeight);
          if (this.opacity[i] < 0.03 || (absorbWeight > 0.85 && bedProgress >= 0.84)) {
            this.respawn(i, false);
            continue;
          }
        }
      }

      this.x[i] = px;
      this.y[i] = py;
    }
  }
}
