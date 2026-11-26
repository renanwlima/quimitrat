/**
 * Quimitrat — Contour-Following Stateful Impurity Particle System
 * Particles follow the organic sweeping entry contour of the carbon mound,
 * decelerate and cling visibly onto front-facing granules (including the hero focal grain),
 * and never escape past the organic exit contour into treated water.
 */

export const PARTICLE_STATE = {
  FREE: 0,
  DECELERATING: 1,
  ADSORBED: 2,
  ABSORBING: 3,
};

export class ImpuritySystem {
  constructor(bed, count = 380) {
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

    for (let i = 0; i < count; i++) {
      this.respawn(i, true);
    }
    this.seedHeroCluster();
  }

  setBed(bed) {
    this.bed = bed;
    this.seedHeroCluster();
  }

  // Ensures several crisp adsorbed specks cling right around the focal grain for the pore zoom stage
  seedHeroCluster() {
    const hg = this.bed.heroGrain;
    if (!hg) return;
    const sampleCount = Math.min(10, Math.floor(this.count * 0.04));
    for (let k = 0; k < sampleCount; k++) {
      const ang = (k / sampleCount) * Math.PI * 1.4 - 0.7 + Math.PI; // mostly entry-left face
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

  prewarm(steps = 360) {
    const dt = 1 / 45;
    for (let s = 0; s < steps; s++) {
      this.step(dt);
    }
    this.seedHeroCluster();
  }

  step(dt) {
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
      const bedSpan = Math.max(0.18, rightEdge - leftEdge);

      const inBed = px >= leftEdge - 0.06 && px <= rightEdge - 0.05;
      const flow = bed.sampleFlow(Math.max(0, Math.min(1, px)), Math.max(0, Math.min(1, py)));
      const { d, nx, ny } = bed.sampleSDF(Math.max(0, Math.min(1, px)), Math.max(0, Math.min(1, py)));

      const baseSpeed = 0.092 + (i % 7) * 0.006;
      let targetVx = flow.vx * baseSpeed;
      let targetVy = flow.vy * baseSpeed;

      if (px < leftEdge - 0.05) {
        targetVx = Math.max(targetVx, baseSpeed * 0.92);
      }

      if (st === PARTICLE_STATE.FREE) {
        const blend = 1 - Math.exp(-clampedDt * 9.0);
        this.vx[i] += (targetVx - this.vx[i]) * blend;
        this.vy[i] += (targetVy - this.vy[i]) * blend;

        if (d < 0.003) {
          const push = Math.min(0.0018, 0.003 - d);
          px += nx * push;
          py += ny * push;
          const vn = this.vx[i] * nx + this.vy[i] * ny;
          if (vn < 0) {
            this.vx[i] -= vn * nx;
            this.vy[i] -= vn * ny;
          }
          this.vx[i] *= 0.88;
          this.vy[i] *= 0.88;
        }

        if (inBed && d < 0.004) {
          this.timer[i] += clampedDt;
        } else if (d >= 0.005) {
          this.timer[i] = Math.max(0, this.timer[i] - clampedDt * 2.0);
        }

        const depthFactor = inBed ? Math.max(0, (px - (leftEdge - 0.04)) / bedSpan) : 0;
        const nearInletContour = px >= leftEdge - 0.05 && px <= leftEdge + 0.1;
        const surfaceThreshold = nearInletContour ? 0.014 : 0.011;
        const captureCutoff = nearInletContour ? 0.88 : 0.72 + depthFactor * 0.28;
        const speed = Math.hypot(this.vx[i], this.vy[i]);
        const pinched = this.timer[i] > 0.14 || (inBed && d < 0.006 && speed < 0.02);

        if (
          pinched ||
          (inBed && d > -0.002 && d < surfaceThreshold && this.captureBias[i] < captureCutoff)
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
      if (px > leftEdge && this.state[i] !== PARTICLE_STATE.ADSORBED) {
        if (bedProgress > 0.6) {
          this.opacity[i] *= Math.exp(-clampedDt * 6.8);
          if (this.opacity[i] < 0.03 || bedProgress >= 0.84) {
            this.respawn(i, false);
            continue;
          }
        }
      }

      if (px >= rightEdge - 0.02) {
        this.respawn(i, false);
        continue;
      }

      this.x[i] = px;
      this.y[i] = py;
    }
  }
}
