/**
 * Quimitrat — Stateful Brown Impurity Particle System
 * Small, crisp, varied brown specks that flow left-to-right, curve around
 * individual carbon granules, decelerate and accumulate heavily on the inlet face
 * and first half of the bed. Zero impurities escape to the treated right side.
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
  }

  setBed(bed) {
    this.bed = bed;
  }

  respawn(i, initialScatter = false) {
    const { bedStart, bedEnd } = this.bed;
    const startX = initialScatter
      ? -0.02 + Math.random() * (bedStart + (bedEnd - bedStart) * 0.45)
      : -0.015 - Math.random() * 0.11;

    this.x[i] = startX;
    this.y[i] = 0.04 + Math.random() * 0.92;

    const flow = this.bed.sampleFlow(Math.max(0, this.x[i]), this.y[i]);
    const speedScale = 0.088 + Math.random() * 0.05;
    this.vx[i] = Math.max(0.55, flow.vx) * speedScale;
    this.vy[i] = flow.vy * speedScale;

    // Crisp varied small sediment specks (never oversized cross blobs)
    const sizeTier = Math.random();
    if (sizeTier < 0.52) {
      this.size[i] = 0.0036 + Math.random() * 0.0028;
    } else if (sizeTier < 0.88) {
      this.size[i] = 0.0064 + Math.random() * 0.0034;
    } else {
      this.size[i] = 0.0098 + Math.random() * 0.0032;
    }

    this.angle[i] = Math.random() * Math.PI * 2;
    this.spin[i] = (Math.random() - 0.5) * 1.1;
    this.aspect[i] = 0.72 + Math.random() * 0.56;
    this.shapeSeed[i] = Math.random() * 100.0;
    this.tone[i] = Math.random();
    this.baseOpacity[i] = 0.58 + Math.random() * 0.36;
    this.opacity[i] = this.baseOpacity[i];
    this.state[i] = PARTICLE_STATE.FREE;
    this.timer[i] = 0;
    this.holdDuration[i] = 4.6 + Math.random() * 6.2;
    this.captureBias[i] = Math.random();
  }

  prewarm(steps = 380) {
    const dt = 1 / 45;
    for (let s = 0; s < steps; s++) {
      this.step(dt);
    }
  }

  step(dt) {
    const clampedDt = Math.min(dt, 0.05);
    const bed = this.bed;
    const { bedStart, bedEnd } = bed;
    const bedWidth = bedEnd - bedStart;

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

      const inBed = px >= bedStart - 0.014 && px <= bedEnd - 0.05;
      const flow = bed.sampleFlow(Math.max(0, Math.min(1, px)), py);
      const { d, nx, ny } = bed.sampleSDF(Math.max(0, Math.min(1, px)), py);

      const baseSpeed = 0.095 + (i % 7) * 0.006;
      let targetVx = flow.vx * baseSpeed;
      let targetVy = flow.vy * baseSpeed;

      if (px < bedStart - 0.01) {
        targetVx = Math.max(targetVx, baseSpeed * 0.92);
      }

      if (st === PARTICLE_STATE.FREE) {
        const blend = 1 - Math.exp(-clampedDt * 9.0);
        this.vx[i] += (targetVx - this.vx[i]) * blend;
        this.vy[i] += (targetVy - this.vy[i]) * blend;

        // Curve cleanly around grains without cutting straight through them
        if (d < 0.003) {
          px += nx * (0.0035 - d);
          py += ny * (0.0035 - d);
          const vn = this.vx[i] * nx + this.vy[i] * ny;
          if (vn < 0) {
            this.vx[i] -= vn * nx * 1.1;
            this.vy[i] -= vn * ny * 1.1;
          }
        }

        // Strong capture and accumulation right at the inlet face and first half of the bed
        const depthFactor = inBed ? Math.max(0, (px - bedStart) / bedWidth) : 0;
        const nearInletFace = px >= bedStart - 0.014 && px <= bedStart + 0.095;
        const surfaceThreshold = nearInletFace ? 0.014 : 0.011;
        const captureCutoff = nearInletFace ? 0.88 : 0.72 + depthFactor * 0.28;

        if (inBed && d > -0.002 && d < surfaceThreshold && this.captureBias[i] < captureCutoff) {
          this.state[i] = PARTICLE_STATE.DECELERATING;
          this.timer[i] = 0;
        }
      } else if (st === PARTICLE_STATE.DECELERATING) {
        this.timer[i] += clampedDt;
        const drag = Math.exp(-clampedDt * 5.6);
        this.vx[i] *= drag;
        this.vy[i] *= drag;

        // Pull onto the visible entry face / edge of the granule
        if (d > 0.0005) {
          this.vx[i] -= nx * 0.016 * clampedDt;
          this.vy[i] -= ny * 0.016 * clampedDt;
        }

        const speed = Math.hypot(this.vx[i], this.vy[i]);
        if (d <= 0.002 || (speed < 0.008 && this.timer[i] > 0.16) || this.timer[i] > 0.85) {
          if (d < -0.001) {
            px += nx * (0.0012 - d);
            py += ny * (0.0012 - d);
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

      // Hard adsorption cutoff: zero impurities ever pass out of the right side
      const bedProgress = (px - bedStart) / bedWidth;
      if (px > bedStart && this.state[i] !== PARTICLE_STATE.ADSORBED) {
        if (bedProgress > 0.62) {
          this.opacity[i] *= Math.exp(-clampedDt * 6.5);
          if (this.opacity[i] < 0.03 || bedProgress >= 0.86) {
            this.respawn(i, false);
            continue;
          }
        }
      }

      if (px >= bedEnd - 0.02) {
        this.respawn(i, false);
        continue;
      }

      this.x[i] = px;
      this.y[i] = py;
    }
  }
}
