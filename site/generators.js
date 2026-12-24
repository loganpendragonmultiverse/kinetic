(() => {
  "use strict";

  const K = window.Kinetic;
  const Base = K.Simulation;
  const turn = Math.PI * 2;

  const additions = {
    pinball: [
      "Neon Pinball",
      "Marbles ricochet through spinning bumpers. Watch the score climb.",
      "PHYSICS / ARCADE",
      "✷",
      "Bumper board",
    ],
    billiards: [
      "Comet Billiards",
      "Comets trade momentum and leave glowing trails inside a circular arena.",
      "PHYSICS / COLLISIONS",
      "◌",
      "Colliding comets",
    ],
    tunnel: [
      "Glass Tunnel",
      "Color bands drift through a faceted tunnel and return to their starting point.",
      "LOOP / 8 SECONDS",
      "⬡",
      "Prismatic depth",
    ],
    loom: [
      "Orbit Loom",
      "Counter-rotating threads weave and unwind into the same pattern.",
      "LOOP / 8 SECONDS",
      "✳",
      "Woven orbits",
    ],
    rain: [
      "Pixel Rain",
      "Seeded strands of pixels fall in a repeating neon downpour.",
      "LOOP / 8 SECONDS",
      "⠿",
      "Digital downpour",
    ],
    eclipse: [
      "Paper Eclipse",
      "Layered paper-like discs open and close around a moving moon.",
      "LOOP / 8 SECONDS",
      "◒",
      "Layered silhouettes",
    ],
  };
  for (const [
    id,
    [name, description, category, symbol, detail],
  ] of Object.entries(additions)) {
    K.families[id] = [name, description];
    K.meta[id] = [category, symbol, detail];
  }

  K.groups = {
    new: Object.keys(additions),
    physics: ["ring", "bounce", "merge", "race", "pinball", "billiards"],
    loops: ["current", "tiles", "tunnel", "loom", "rain", "eclipse"],
    patterns: ["orbit", "spiral", "flow", "pendulum"],
  };
  K.inactive = {
    ring: [],
    bounce: ["complexity"],
    merge: ["complexity"],
    race: ["energy"],
    orbit: ["count", "gravity"],
    spiral: ["count", "gravity"],
    current: ["count", "gravity", "trails"],
    tiles: ["count", "gravity", "trails"],
    flow: ["gravity"],
    pendulum: ["gravity", "complexity", "trails"],
    pinball: [],
    billiards: ["gravity", "complexity"],
    tunnel: ["count", "gravity", "trails"],
    loom: ["gravity", "trails"],
    rain: ["gravity", "trails"],
    eclipse: ["count", "gravity", "trails"],
  };

  const normalize = K.normalize;
  K.normalize = (settings = {}) => ({
    ...normalize(settings),
    caption:
      typeof settings.caption === "string"
        ? Array.from(settings.caption.trim().replace(/\s+/g, " "))
            .slice(0, 70)
            .join("")
        : "",
  });

  const ink = K.color;
  function circle(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, turn);
  }

  function polygon(ctx, x, y, radius, sides, angle) {
    ctx.beginPath();
    for (let index = 0; index < sides; index++) {
      const a = angle + (index * turn) / sides;
      ctx.lineTo(x + radius * Math.cos(a), y + radius * Math.sin(a));
    }
    ctx.closePath();
  }

  class Motion extends Base {
    constructor(settings, onHit) {
      super(settings, onHit);
      this.s.caption = K.normalize(settings).caption;
      this.addition = additions[this.s.family];
      if (!this.addition) return;

      const { family, count, energy, complexity } = this.s;
      const speed = 80 + energy * 2;
      if (family === "billiards") {
        this.comets = Array.from({ length: count }, (_, index) => {
          const angle = Math.sqrt(5) * index * Math.PI + this.phase;
          const radius = 25 * Math.sqrt(index);
          const heading = this.rand() * turn;
          return {
            x: Math.cos(angle) * radius,
            y: Math.sin(angle) * radius,
            vx: Math.cos(heading) * speed,
            vy: Math.sin(heading) * speed,
            h: this.rand() * 360,
            r: 7 + this.rand() * 5,
          };
        });
      }
      if (family === "pinball") {
        this.bumpers = Array.from(
          { length: 7 + Math.floor(complexity / 9) },
          (_, index) => ({
            angle: this.rand() * turn,
            orbit: 45 + this.rand() * 203,
            radius: 13 + this.rand() * 13,
            speed: (index % 2 ? 1 : -1) * (0.15 + this.rand() * 0.45),
          }),
        );
        this.comets = Array.from({ length: count }, () => ({
          x: this.rand() * 370 - 185,
          y: -244 + this.rand() * 50,
          vx: (this.rand() - 0.5) * speed,
          vy: this.rand() * speed,
          h: this.rand() * 360,
          r: 5 + this.rand() * 4,
        }));
        this.placeBumpers();
      }
      if (family === "rain") {
        const columns = Math.min(56, 6 + count);
        this.columns = Array.from({ length: columns }, (_, index) => ({
          x: -293 + (586 * (index + 0.5)) / columns,
          offset: this.rand(),
          hue: this.rand() * 360,
          speed: 1 + (index % 3),
        }));
      }
    }

    placeBumpers() {
      for (const bumper of this.bumpers) {
        const phase =
          bumper.angle + (this.t * bumper.speed * this.s.energy) / 90;
        bumper.x = Math.cos(phase) * bumper.orbit;
        bumper.y = Math.sin(phase) * bumper.orbit;
      }
    }

    step(dt) {
      if (!this.addition) {
        super.step(dt);
        return;
      }
      this.t += dt;
      if (!this.comets) return;

      const pinball = this.s.family === "pinball";
      if (pinball) this.placeBumpers();
      for (const ball of this.comets) {
        if (pinball) ball.vy += this.s.gravity * 4 * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        if (pinball) {
          if (Math.abs(ball.x) > 284 - ball.r) {
            ball.x = Math.sign(ball.x) * (284 - ball.r);
            ball.vx *= -0.94;
          }
          if (ball.y > 283 || ball.y < -330) {
            ball.y = -265;
            ball.x = this.rand() * 465 - 232;
            ball.vy = 45 + this.rand() * 80;
          }
          for (const bumper of this.bumpers) {
            this.collide(ball, bumper, bumper.radius, false);
          }
        } else {
          const distance = Math.hypot(ball.x, ball.y);
          if (distance > 287 - ball.r) {
            const nx = ball.x / distance;
            const ny = ball.y / distance;
            const projection = ball.vx * nx + ball.vy * ny;
            ball.x = nx * (287 - ball.r);
            ball.y = ny * (287 - ball.r);
            if (projection > 0) {
              ball.vx -= 2 * projection * nx;
              ball.vy -= 2 * projection * ny;
            }
          }
        }
        const speed = Math.hypot(ball.vx, ball.vy);
        if (speed > 460) {
          ball.vx *= 460 / speed;
          ball.vy *= 460 / speed;
        }
      }
      if (!pinball) {
        for (const [i, ball] of this.comets.entries()) {
          for (let j = 0; j < i; j++) {
            this.collide(ball, this.comets[j], this.comets[j].r, true);
          }
        }
      }
    }

    collide(ball, other, radius, movable) {
      const dx = ball.x - other.x;
      const dy = ball.y - other.y;
      const distance = Math.hypot(dx, dy);
      const overlap = ball.r + radius - distance;
      if (overlap <= 0) return;

      const nx = distance ? dx / distance : 1;
      const ny = distance ? dy / distance : 0;
      const correction = movable ? overlap / 2 : overlap;
      ball.x += nx * correction;
      ball.y += ny * correction;
      if (movable) {
        other.x -= nx * correction;
        other.y -= ny * correction;
      }
      const projection = movable
        ? (ball.vx - other.vx) * nx + (ball.vy - other.vy) * ny
        : ball.vx * nx + ball.vy * ny;
      if (projection >= 0) return;

      const impulse = movable
        ? projection
        : projection * 1.92 - this.s.energy * 0.35;
      ball.vx -= impulse * nx;
      ball.vy -= impulse * ny;
      if (movable) {
        other.vx += impulse * nx;
        other.vy += impulse * ny;
      }
      this.score++;
    }

    draw(ctx, width, height, clear) {
      if (!this.addition) {
        super.draw(ctx, width, height, clear);
      } else {
        ctx.save();
        ctx.fillStyle =
          this.comets && this.s.trails && !clear
            ? "rgba(6,9,17,.23)"
            : "#060911";
        ctx.fillRect(0, 0, width, height);
        ctx.translate(width / 2, height / 2);
        const scale = Math.min(width, height) / 720;
        ctx.scale(scale, scale);

        if (this.comets) {
          this.drawArena(ctx);
        } else {
          const beat = (this.t * turn) / 8;
          const tint = this.phase * 57;
          if (this.s.family === "tunnel") this.drawTunnel(ctx, beat, tint);
          if (this.s.family === "loom") this.drawLoom(ctx, beat, tint);
          if (this.s.family === "rain") this.drawRain(ctx, beat);
          if (this.s.family === "eclipse") this.drawEclipse(ctx, beat, tint);
        }
        ctx.restore();
      }

      if (this.s.caption) {
        // A fixed backing resets the caption region on every frame, including with trails.
        const shortSide = Math.min(width, height);
        const top = height / 2 - shortSide * 0.487;
        const size = Math.round(shortSide * 0.044);
        const padding = size * 0.65;
        ctx.save();
        ctx.font = `700 ${size}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const boxWidth = Math.min(
          ctx.measureText(this.s.caption).width + padding * 2,
          width * 0.94,
        );
        ctx.fillStyle = "#0c1420";
        ctx.fillRect((width - boxWidth) / 2, top, boxWidth, size * 1.85);
        ctx.fillStyle = "#f3f7ff";
        ctx.fillText(
          this.s.caption,
          width / 2,
          top + size * 0.925,
          boxWidth - padding * 2,
        );
        ctx.restore();
      }
    }

    drawArena(ctx) {
      const pinball = this.s.family === "pinball";
      ctx.strokeStyle = "#345363";
      ctx.lineWidth = 2.5;
      if (pinball) {
        ctx.strokeRect(-284, -284, 568, 568);
        for (const bumper of this.bumpers) {
          circle(ctx, bumper.x, bumper.y, bumper.radius);
          ctx.fillStyle = "#172537";
          ctx.fill();
          ctx.strokeStyle = ink(this.s.palette, bumper.angle * 57, 70);
          ctx.stroke();
        }
      } else {
        circle(ctx, 0, 0, 287);
        ctx.stroke();
      }
      for (const ball of this.comets) {
        circle(ctx, ball.x, ball.y, ball.r);
        ctx.fillStyle = ink(this.s.palette, ball.h);
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      if (!this.s.stats) return;
      ctx.fillStyle = "#e3f6ff";
      ctx.textAlign = "center";
      ctx.font = "600 24px monospace";
      ctx.fillText(
        `${pinball ? "HITS" : "COLLISIONS"} / ${this.score}`,
        0,
        322,
      );
    }

    drawTunnel(ctx, beat, tint) {
      const { complexity, energy, palette } = this.s;
      const layers = 10 + Math.floor(complexity / 6);
      const sides = 5 + Math.floor(complexity / 25);
      const glide = energy * 0.34;
      for (let index = layers - 1; index >= 0; index--) {
        const depth = (index + (((((beat / turn) * 2) % 1) + 1) % 1)) / layers;
        const radius = 22 + 270 * depth ** 1.6;
        const x = Math.cos(beat + depth * 2 + this.phase) * glide * (1 - depth);
        const y = Math.sin(beat - depth * 2) * glide * (1 - depth);
        const angle = beat + depth * 1.6 + this.phase;
        polygon(ctx, x, y, radius, sides, angle);
        ctx.globalAlpha = Math.sin(depth * Math.PI) * 0.88;
        ctx.strokeStyle = ink(palette, tint + depth * 280, 68);
        ctx.lineWidth = 1 + depth * 12;
        ctx.stroke();
      }
    }

    drawLoom(ctx, beat, tint) {
      const { count, complexity, energy, palette } = this.s;
      const lines = Math.min(64, 10 + count);
      const harmonic = 2 + Math.floor(complexity / 25);
      const turnAmount = 0.35 + energy / 140;
      ctx.lineWidth = 1.4;
      for (let index = 0; index < lines; index++) {
        const angle = (index * turn) / lines;
        const a = angle + beat;
        const b = angle * harmonic - beat;
        const control =
          angle + Math.sin(beat + angle + this.phase) * turnAmount;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 272, Math.sin(a) * 272);
        ctx.quadraticCurveTo(
          Math.cos(control) * 96,
          Math.sin(control) * 96,
          Math.cos(b) * 215,
          Math.sin(b) * 215,
        );
        ctx.strokeStyle = ink(palette, tint + (index * 360) / lines);
        ctx.globalAlpha = 0.57;
        ctx.stroke();
      }
    }

    drawRain(ctx, beat) {
      const { complexity, energy, palette } = this.s;
      const length = 4 + Math.floor(complexity / 9);
      const speed = Math.max(1, Math.round(energy / 55));
      const pitch = 610 / this.columns.length;
      for (const column of this.columns) {
        const start = column.offset + (beat / turn) * column.speed * speed;
        for (let index = 0; index < length; index++) {
          const phase = (((start - index * 0.035) % 1) + 1) % 1;
          const size = Math.min(12, pitch * 0.59);
          ctx.globalAlpha = (1 - index / length) * Math.sin(phase * Math.PI);
          ctx.fillStyle = ink(palette, column.hue, index ? 61 : 88);
          ctx.fillRect(
            column.x - size / 2,
            phase * 565 - 282,
            size,
            size * 1.45,
          );
        }
      }
    }

    drawEclipse(ctx, beat, tint) {
      const { complexity, energy, palette } = this.s;
      const layers = 6 + Math.floor(complexity / 13);
      for (let index = layers; index > 0; index--) {
        const fraction = index / layers;
        const angle = beat + index * 0.37 + this.phase;
        const offset = (18 + energy * 0.28) * (1 - fraction);
        const radius = 68 + fraction * 205;
        circle(ctx, Math.cos(angle) * offset, Math.sin(angle) * offset, radius);
        ctx.fillStyle = ink(
          palette,
          tint + fraction * 106,
          20 + (1 - fraction) * 48,
        );
        ctx.fill();
        ctx.strokeStyle = ink(
          palette,
          tint + fraction * 106,
          41 + (1 - fraction) * 39,
        );
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
      const x = Math.cos(beat + this.phase) * (54 + energy * 0.32);
      const y = Math.sin(beat + this.phase) * 57;
      circle(ctx, x, y, 74);
      ctx.fillStyle = "#060911";
      ctx.fill();
      ctx.strokeStyle = ink(palette, tint + 46, 88);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  K.Simulation = Motion;
})();
