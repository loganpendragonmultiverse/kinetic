(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
  const families = {
    ring: [
      "Ring Escape",
      "Rotating gates, bouncing objects and breakable rings.",
    ],
    bounce: [
      "Harmonic Chamber",
      "Bounce balls through a circle, square or diamond chamber.",
    ],
    merge: [
      "Merge Arena",
      "Match marked particles as they fuse into larger ones.",
    ],
    race: [
      "Gravity Race",
      "Drop racers through a peg course and see which marble reaches the finish first.",
    ],
    orbit: [
      "Orbital Garden",
      "Bright satellites trace a changing mesh of intersecting orbits.",
    ],
    spiral: [
      "Spiral Bloom",
      "Layers of petals grow and turn into a changing rosette.",
    ],
  };
  const palettes = [
    "Rainbow",
    "Ocean",
    "Ember",
    "Mono",
    "Violet",
    "Citrus",
    "Rose",
    "Ice",
  ];
  const hueRanges = {
    Ocean: [160, 90],
    Ember: [0, 51],
    Violet: [235, 71],
    Citrus: [41, 92],
    Rose: [298, 62],
    Ice: [169, 53],
  };
  const styles = {
    ring: {
      label: "Gate size",
      options: [
        ["standard", "Original gap"],
        ["tight", "Needle gaps"],
        ["wide", "Wide gates"],
      ],
    },
    bounce: {
      label: "Chamber shape",
      options: [
        ["standard", "Circle"],
        ["square", "Square"],
        ["diamond", "Diamond"],
      ],
    },
    merge: {
      label: "Color groups",
      options: [
        ["standard", "Four groups"],
        ["duo", "Two groups"],
        ["six", "Six groups"],
      ],
    },
    race: {
      label: "Race format",
      options: [
        ["standard", "Endless course"],
        ["sprint", "Sprint to the finish"],
        ["fork", "Split course"],
      ],
    },
    orbit: {
      label: "Orbit shape",
      options: [
        ["standard", "Ellipses"],
        ["ribbon", "Thin ribbons"],
        ["round", "Rounder orbits"],
      ],
    },
    spiral: {
      label: "Petals",
      options: [
        ["standard", "Three petals"],
        ["five", "Five petals"],
        ["seven", "Seven petals"],
      ],
    },
    current: {
      label: "Wave direction",
      options: [
        ["standard", "Left to right"],
        ["counter", "Counterflow"],
        ["standing", "Standing waves"],
      ],
    },
    tiles: {
      label: "Wave origin",
      options: [
        ["standard", "Center ripple"],
        ["sweep", "Side sweep"],
        ["cross", "Cross waves"],
      ],
    },
    flow: {
      label: "Current",
      options: [
        ["standard", "Curling field"],
        ["vortex", "Twin vortex"],
        ["jet", "Jet stream"],
      ],
    },
    pendulum: {
      label: "Swing pattern",
      options: [
        ["standard", "Traveling wave"],
        ["sync", "In sync"],
        ["alternate", "Alternating"],
      ],
    },
  };
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function bounded(v, lo, hi, d) {
    v = Number(v);
    return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
  }
  function normalize(s = {}) {
    const family = Object.prototype.hasOwnProperty.call(families, s.family)
      ? s.family
      : "ring";
    const style = styles[family];
    const variant = style?.options.some(([id]) => id === s.variant)
      ? s.variant
      : "standard";
    return {
      family,
      variant,
      seed: Math.floor(bounded(s.seed, 0, 4294967295, 4821)),
      count: Math.floor(bounded(s.count, 1, 80, 12)),
      gravity: bounded(s.gravity, 0, 100, 40),
      energy: bounded(s.energy, 20, 150, 90),
      complexity: Math.floor(bounded(s.complexity, 5, 100, 40)),
      palette: palettes.includes(s.palette) ? s.palette : "Rainbow",
      trails: s.trails !== false,
      stats: s.stats !== false,
    };
  }
  function line(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function dot(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  function gateGap(variant) {
    return variant === "wide" ? 1.05 : variant === "tight" ? 0.29 : 0.65;
  }
  function groupCount(variant) {
    return variant === "duo" ? 2 : variant === "six" ? 6 : 4;
  }
  function color(palette, hue, light) {
    const angle = ((hue % 360) + 360) % 360;
    if (palette === "Mono") return `hsl(0 0% ${light ?? 55 + angle / 12}%)`;
    const [start, spread] = hueRanges[palette] || [0, 360];
    return `hsl(${start + (angle * spread) / 360} 86% ${light ?? (palette === "Ember" ? 60 : 65)}%)`;
  }
  class Simulation {
    constructor(settings, onHit = () => {}) {
      this.s = normalize(settings);
      this.rand = rng(this.s.seed);
      this.hit = onHit;
      this.t = 0;
      this.score = 0;
      this.broken = 0;
      this.finishers = [];
      this.b = [];
      this.rings = [];
      this.pegs = [];
      const s = this.s;
      for (let i = 0; i < s.count; i++) {
        let a = this.rand() * TAU,
          r = this.rand() * (s.family === "ring" ? 18 : 220);
        this.b.push({
          id: i,
          x: Math.cos(a) * r,
          y: Math.sin(a) * r,
          vx: (this.rand() - 0.5) * 200,
          vy: (this.rand() - 0.5) * 200,
          r: s.family === "ring" ? 4 : 7 + this.rand() * 5,
          h: i * 137.5,
          group: i % groupCount(s.variant),
          a,
          phase: this.rand() * TAU,
        });
      }
      if (s.family === "ring") {
        let n = Math.min(45, Math.ceil(s.complexity / 2));
        for (let i = 0; i < n; i++)
          this.rings.push({
            r: 42 + (i * 250) / n,
            a: this.rand() * TAU,
            w: (this.rand() - 0.5) * 1.2,
            h: (i * 360) / n,
            dead: false,
          });
      }
      if (s.family === "race") {
        for (const [i, b] of this.b.entries()) {
          const stagger = -285 - Math.floor(i / 20) * 24;
          b.x = -220 + (i % 20) * 22;
          b.y = stagger;
          b.vx = (this.rand() - 0.5) * 60;
          b.vy = 0;
          b.r = s.variant === "standard" ? b.r : Math.min(b.r, 8);
        }
        for (let row = 0; row < 7; row++)
          for (let col = 0; col < 7; col++) {
            if (s.variant === "fork" && col === 3) continue;
            this.pegs.push({
              x: -240 + col * 75 + (row % 2) * 30,
              y: -205 + row * 66,
              r: 8 + s.complexity / 20,
            });
          }
        if (s.variant === "fork") {
          for (let row = 0; row < 12; row++)
            this.pegs.push({ x: 0, y: -135 + row * 24, r: 12 });
        }
      }
    }
    event(b) {
      this.score++;
      this.hit(b.group, this.score);
    }
    step(dt) {
      const s = this.s;
      this.t += dt;
      if (s.family === "orbit" || s.family === "spiral") return;
      for (const b of this.b) {
        if (b.finished) continue;
        const ox = b.x,
          oy = b.y;
        b.vy += s.gravity * 3 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (s.family === "race") {
          this.stepRacer(b);
          continue;
        }
        if (s.family === "ring") {
          const gap = gateGap(s.variant);
          const old = Math.hypot(ox, oy),
            distance = Math.hypot(b.x, b.y) || 1;
          for (const ring of this.rings) {
            if (ring.dead) continue;
            const angle =
              (Math.atan2(b.y, b.x) - ring.a - ring.w * this.t + TAU * 100) %
              TAU;
            const cross = (old - ring.r) * (distance - ring.r) <= 0;
            if (cross && angle < gap) {
              ring.dead = true;
              this.broken++;
              this.event(b);
              continue;
            }
            if ((cross || Math.abs(distance - ring.r) < b.r) && angle >= gap) {
              const nx = b.x / distance,
                ny = b.y / distance;
              const projection = b.vx * nx + b.vy * ny,
                side = old < ring.r ? -1 : 1;
              b.x = nx * (ring.r + side * (b.r + 0.5));
              b.y = ny * (ring.r + side * (b.r + 0.5));
              if (projection * side < 0) {
                b.vx -= 1.9 * projection * nx;
                b.vy -= 1.9 * projection * ny;
                this.event(b);
              }
              break;
            }
          }
        }
        this.keepInChamber(b);
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 420) {
          b.vx *= 420 / speed;
          b.vy *= 420 / speed;
        }
        if (speed < 12) {
          b.vx += 20 * dt * Math.cos(b.a);
          b.vy -= 30 * dt;
        }
      }
      if (s.family === "merge") {
        for (let i = this.b.length - 1; i >= 0; i--) {
          let a = this.b[i];
          for (let j = 0; j < i; j++) {
            let b = this.b[j],
              dx = a.x - b.x,
              dy = a.y - b.y,
              d = Math.hypot(dx, dy) || 0.01;
            if (d < a.r + b.r) {
              if (a.group === b.group && a.r + b.r < 85) {
                b.r = Math.sqrt(a.r * a.r + b.r * b.r);
                b.vx = (a.vx + b.vx) / 2;
                b.vy = (a.vy + b.vy) / 2;
                this.b.splice(i, 1);
                this.event(b);
                break;
              }
              let nx = dx / d,
                ny = dy / d,
                o = (a.r + b.r - d) / 2;
              a.x += nx * o;
              a.y += ny * o;
              b.x -= nx * o;
              b.y -= ny * o;
              let v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
              if (v < 0) {
                a.vx -= v * nx;
                a.vy -= v * ny;
                b.vx += v * nx;
                b.vy += v * ny;
                this.event(a);
              }
            }
          }
        }
      }
    }
    stepRacer(b) {
      if (Math.abs(b.x) > 290 - b.r) {
        b.x = Math.sign(b.x) * (290 - b.r);
        b.vx *= -0.85;
        this.event(b);
      }
      for (const p of this.pegs) {
        const dx = b.x - p.x,
          dy = b.y - p.y,
          distance = Math.hypot(dx, dy) || 1;
        const limit = p.r + b.r;
        if (distance >= limit) continue;
        const nx = dx / distance,
          ny = dy / distance,
          projection = b.vx * nx + b.vy * ny;
        b.x = p.x + nx * limit;
        b.y = p.y + ny * limit;
        if (projection < 0) {
          b.vx -= 1.8 * projection * nx;
          b.vy -= 1.8 * projection * ny;
          this.event(b);
        }
      }
      if (b.y > 305) {
        this.event(b);
        if (this.s.variant === "sprint") {
          b.finished = true;
          this.finishers.push(b);
        } else {
          b.y = -305;
          b.vy = 0;
          b.x = -230 + this.rand() * 460;
        }
      }
    }
    keepInChamber(b) {
      const { family, variant, energy } = this.s;
      const rebound = 1 + energy / 100;
      if (family === "bounce" && variant === "square") {
        const limit = 248 - b.r;
        if (Math.abs(b.x) > limit) {
          b.x = Math.sign(b.x) * limit;
          if (b.vx * b.x > 0) {
            b.vx *= -energy / 100;
            this.event(b);
          }
        }
        if (Math.abs(b.y) > limit) {
          b.y = Math.sign(b.y) * limit;
          if (b.vy * b.y > 0) {
            b.vy *= -energy / 100;
            this.event(b);
          }
        }
        return;
      }
      if (family === "bounce" && variant === "diamond") {
        const limit = 323 - Math.SQRT2 * b.r;
        const extent = Math.abs(b.x) + Math.abs(b.y);
        if (extent > limit) {
          const xSign = Math.sign(b.x) || 1,
            ySign = Math.sign(b.y) || 1;
          b.x *= limit / extent;
          b.y *= limit / extent;
          const projection = (b.vx * xSign + b.vy * ySign) / 2;
          if (projection > 0) {
            b.vx -= rebound * projection * xSign;
            b.vy -= rebound * projection * ySign;
            this.event(b);
          }
        }
        return;
      }
      const distance = Math.hypot(b.x, b.y) || 1;
      if (distance > 305 - b.r) {
        const nx = b.x / distance,
          ny = b.y / distance,
          projection = b.vx * nx + b.vy * ny;
        b.x = nx * (305 - b.r);
        b.y = ny * (305 - b.r);
        if (projection > 0) {
          b.vx -= rebound * projection * nx;
          b.vy -= rebound * projection * ny;
          this.event(b);
        }
      }
    }
    draw(ctx, w, h, clear = false) {
      const s = this.s;
      ctx.save();
      ctx.fillStyle = s.trails && !clear ? "rgba(6,9,17,.22)" : "#060911";
      ctx.fillRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      const scale = Math.min(w, h) / 720;
      ctx.scale(scale, scale);
      if (s.family === "orbit" || s.family === "spiral") this.drawGeometry(ctx);
      else this.drawPhysics(ctx);
      if (s.stats) this.drawStats(ctx);
      ctx.restore();
    }
    drawGeometry(ctx) {
      const s = this.s;
      const proportion =
        s.variant === "ribbon" ? 0.19 : s.variant === "round" ? 0.71 : 0.36;
      const petals = s.variant === "five" ? 5 : s.variant === "seven" ? 7 : 3;
      for (let i = 0; i < s.complexity; i++) {
        const angle =
          (i * TAU) / s.complexity +
          (this.t * 0.13 * s.energy) / 90 +
          (s.seed % 628) / 100;
        const radius = 20 + i * 2.8;
        const hue = color(s.palette, (i * 360) / s.complexity);
        ctx.beginPath();
        ctx.strokeStyle = hue;
        ctx.lineWidth = 1.15;
        ctx.globalAlpha = 0.55 + (i / s.complexity) * 0.4;
        if (s.family === "orbit") {
          const minor = Math.max(8, radius * proportion);
          ctx.ellipse(0, 0, radius, minor, angle, 0, TAU);
          ctx.stroke();
          const q =
            (this.t * (0.3 + i * 0.01) * s.energy) / 90 +
            i +
            (s.seed % 628) / 100;
          ctx.globalAlpha = 1;
          ctx.fillStyle = hue;
          dot(
            ctx,
            Math.cos(q) * radius * Math.cos(angle) -
              Math.sin(q) * minor * Math.sin(angle),
            Math.cos(q) * radius * Math.sin(angle) +
              Math.sin(q) * minor * Math.cos(angle),
            2.7,
          );
        } else {
          for (let j = 0; j <= 140; j++) {
            const q = (j * TAU) / 140;
            const r =
              radius *
              (0.65 +
                0.35 *
                  Math.sin(
                    q * petals +
                      (this.t * s.energy) / 90 +
                      i * 0.13 +
                      (s.seed % 628) / 100,
                  ));
            ctx.lineTo(Math.cos(q + angle) * r, Math.sin(q + angle) * r);
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    drawPhysics(ctx) {
      const s = this.s;
      ctx.beginPath();
      ctx.strokeStyle = "#416174";
      ctx.lineWidth = 2;
      if (s.family === "race") ctx.rect(-300, -320, 600, 640);
      else if (s.family === "bounce" && s.variant === "square")
        ctx.rect(-248, -248, 496, 496);
      else if (s.family === "bounce" && s.variant === "diamond") {
        ctx.moveTo(0, -323);
        ctx.lineTo(323, 0);
        ctx.lineTo(0, 323);
        ctx.lineTo(-323, 0);
        ctx.closePath();
      } else ctx.arc(0, 0, 305, 0, TAU);
      ctx.stroke();
      if (s.family === "race") {
        ctx.fillStyle = "#8197a1";
        for (let x = 0; x < 30; x++) {
          for (let y = 0; y < 2; y++)
            if ((x + y) % 2 === 0)
              ctx.fillRect(-300 + x * 20, 300 + y * 7, 20, 7);
        }
      }
      for (const p of this.pegs) {
        ctx.fillStyle = "#1c3244";
        ctx.strokeStyle = "#5c7889";
        ctx.lineWidth = 1.5;
        dot(ctx, p.x, p.y, p.r);
        ctx.stroke();
      }
      for (const ring of this.rings) {
        if (ring.dead) continue;
        const angle = ring.a + ring.w * this.t,
          gap = gateGap(s.variant);
        ctx.beginPath();
        ctx.arc(0, 0, ring.r, angle + gap, angle + TAU);
        ctx.strokeStyle = color(s.palette, ring.h);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = ctx.strokeStyle;
        dot(ctx, Math.cos(angle) * ring.r, Math.sin(angle) * ring.r, 3.2);
        dot(
          ctx,
          Math.cos(angle + gap) * ring.r,
          Math.sin(angle + gap) * ring.r,
          3.2,
        );
      }
      for (const b of this.b) {
        if (b.finished) continue;
        const hue =
          s.family === "merge" ? (b.group * 360) / groupCount(s.variant) : b.h;
        ctx.fillStyle = color(s.palette, hue);
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 11;
        dot(ctx, b.x, b.y, b.r);
        ctx.shadowBlur = 0;
        if (s.family === "merge") {
          ctx.strokeStyle = "#101724";
          ctx.lineWidth = Math.max(1, b.r * 0.1);
          const n = b.group + 1;
          for (let i = 0; i < n; i++) {
            const a = (i * TAU) / n + b.a;
            line(
              ctx,
              b.x + Math.cos(a) * b.r * 0.27,
              b.y + Math.sin(a) * b.r * 0.27,
              b.x + Math.cos(a) * b.r * 0.72,
              b.y + Math.sin(a) * b.r * 0.72,
            );
          }
        }
      }
      if (s.stats && this.finishers.length) {
        ctx.fillStyle = "#08111a";
        const top = s.caption ? -248 : -309;
        ctx.fillRect(-114, top, 228, 40);
        ctx.fillStyle = color(s.palette, this.finishers[0].h);
        ctx.textAlign = "center";
        ctx.font = "600 21px monospace";
        ctx.fillText("FIRST / " + (this.finishers[0].id + 1), 0, top + 26);
      }
    }
    drawStats(ctx) {
      const s = this.s;
      const labels = {
        ring: "RINGS BROKEN / " + this.broken + " OF " + this.rings.length,
        bounce: "BOUNCES / " + this.score,
        merge: "OBJECTS LEFT / " + this.b.length,
        race:
          s.variant === "sprint"
            ? "FINISHED / " + this.finishers.length + " OF " + s.count
            : "COURSE HITS / " + this.score,
        orbit: "SEED / " + s.seed,
        spiral: "SEED / " + s.seed,
      };
      ctx.fillStyle = "#e3f6ff";
      ctx.font = "600 25px monospace";
      ctx.textAlign = "center";
      ctx.fillText(labels[s.family], 0, 343);
    }
  }
  root.Kinetic = {
    Simulation,
    normalize,
    rng,
    families,
    styles,
    palettes,
    color,
  };
  if (typeof module !== "undefined") module.exports = root.Kinetic;
})(typeof globalThis !== "undefined" ? globalThis : this);

(function (K) {
  "use strict";
  const TAU = Math.PI * 2,
    Base = K.Simulation;
  Object.assign(K.families, {
    current: [
      "Soft Current",
      "A ribbon field that returns home every eight seconds.",
    ],
    tiles: [
      "Phase Tiles",
      "A geometric wave. Eight seconds from ripple to repeat.",
    ],
    flow: [
      "Particle Field",
      "Send particles through curls, twin vortices or a jet stream.",
    ],
    pendulum: [
      "Pendulum Choir",
      "Swing in sync, alternate directions or send a wave across the row.",
    ],
  });
  K.meta = {
    ring: ["PHYSICS / CHAOS LAB", "◎", "Rotating gates"],
    bounce: ["PHYSICS / BOUNCE", "◉", "Elastic motion"],
    merge: ["PHYSICS / MERGE", "●", "Particle fusion"],
    race: ["PHYSICS / MARBLES", "⁙", "Obstacle course"],
    orbit: ["GEOMETRY / ORBITS", "⊕", "Harmonic paths"],
    spiral: ["GEOMETRY / BLOOM", "✺", "Living patterns"],
    current: ["LOOP / 8 SECONDS", "≋", "Silk ribbons"],
    tiles: ["LOOP / 8 SECONDS", "▦", "Wave patterns"],
    flow: ["PARTICLES / FIELD", "∴", "Curling currents"],
    pendulum: ["HARMONICS / WAVE", "⌁", "Swinging rhythm"],
  };
  K.Simulation = class extends Base {
    constructor(s, onHit) {
      super(s, onHit);
      this.phase = ((this.s.seed % 10000) / 10000) * TAU;
      this.particles = [];
      if (this.s.family === "flow")
        for (let i = 0; i < this.s.count * 5; i++)
          this.particles.push({
            x: this.rand() * 620 - 310,
            y: this.rand() * 620 - 310,
            h: this.rand() * 360,
          });
    }
    step(dt) {
      const f = this.s.family;
      if (["current", "tiles", "flow", "pendulum"].includes(f)) {
        this.t += dt;
        if (f === "flow")
          for (const p of this.particles) {
            const speed = 20 + this.s.energy * 0.6;
            const drift =
              Math.sin(p.x * 0.009 + this.phase) +
              Math.cos(p.y * 0.011 - this.phase) +
              this.t * 0.08;
            let a = drift * 2;
            if (this.s.variant === "vortex") {
              const center = p.x < 0 ? -152 : 152;
              a =
                Math.atan2(p.y, p.x - center) +
                (p.x < 0 ? -1 : 1) * 1.49 +
                Math.sin(this.t * 0.4 + this.phase) * 0.22;
            }
            if (this.s.variant === "jet")
              a = Math.sin(p.y * 0.017 + this.phase + this.t * 0.64) * 0.71;
            p.x += Math.cos(a) * speed * dt;
            p.y += Math.sin(a) * speed * dt;
            if (p.x > 325) p.x = -325;
            if (p.x < -325) p.x = 325;
            if (p.y > 325) p.y = -325;
            if (p.y < -325) p.y = 325;
          }
        return;
      }
      super.step(dt);
    }
    draw(ctx, w, h, clear = false) {
      if (!["current", "tiles", "flow", "pendulum"].includes(this.s.family))
        return super.draw(ctx, w, h, clear);
      const s = this.s,
        f = s.family,
        loop = (TAU * (this.t % 8)) / 8,
        phase = this.phase;
      ctx.save();
      ctx.fillStyle =
        s.trails && !clear && f === "flow" ? "rgba(6,9,17,.13)" : "#060911";
      ctx.fillRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      const scale = Math.min(w, h) / 720;
      ctx.scale(scale, scale);
      const c = (i) => K.color(s.palette, i + phase * 50);
      if (f === "current") {
        const n = 8 + Math.floor(s.complexity / 3),
          amp = 25 + s.energy * 0.55;
        for (let i = 0; i < n; i++) {
          ctx.beginPath();
          for (let j = 0; j <= 100; j++) {
            const x = -320 + j * 6.4,
              base = -260 + (i * 520) / (n - 1),
              envelope = Math.sin(((x + 320) / 640) * Math.PI);
            const wave = x * 0.012 + phase + i * 0.16;
            const offset =
              s.variant === "standing"
                ? Math.sin(wave) * Math.cos(loop)
                : Math.sin(
                    wave + loop * (s.variant === "counter" && i % 2 ? -1 : 1),
                  );
            const y =
              base +
              offset * amp * envelope +
              Math.cos(loop * 2 + i * 0.2) * 18 * envelope;
            if (!j) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = c((i * 360) / n);
          ctx.lineWidth = 1.5 + (i % 4 === 0 ? 0.95 : 0);
          ctx.stroke();
        }
      } else if (f === "tiles") {
        const n = 6 + Math.floor(s.complexity / 10),
          cell = 580 / n;
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) {
            const dx = x - (n - 1) / 2,
              dy = y - (n - 1) / 2;
            const origin =
              s.variant === "sweep"
                ? dx * 0.74
                : s.variant === "cross"
                  ? (Math.abs(dx) + Math.abs(dy)) * 0.64
                  : Math.hypot(dx, dy) * 0.8;
            const v =
              0.5 +
              Math.sin(origin - loop + phase) *
                Math.min(0.49, 0.1 + s.energy / 225);
            ctx.save();
            ctx.translate(dx * cell, dy * cell);
            ctx.rotate(Math.sin(loop + phase) * 0.32);
            ctx.fillStyle = c(v * 260 + x * 6);
            const z = cell * (0.15 + v * 0.7);
            ctx.beginPath();
            if (ctx.roundRect)
              ctx.roundRect(-z / 2, -z / 2, z, z, Math.min(6, z / 4));
            else ctx.rect(-z / 2, -z / 2, z, z);
            ctx.fill();
            ctx.restore();
          }
      } else if (f === "flow") {
        for (const p of this.particles) {
          ctx.fillStyle = c(p.h);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.3 + s.complexity / 60, 0, TAU);
          ctx.fill();
        }
      } else {
        const n = Math.min(40, s.count),
          spread = 580 / Math.max(1, n);
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * spread,
            length = 170 + i * 3.2;
          const tempo = s.variant === "standard" ? 0.6 + i * 0.025 : 0.91;
          const offset = s.variant === "alternate" ? (i % 2) * Math.PI : 0;
          const a =
            Math.sin(this.t * tempo * (s.energy / 90) + phase + offset) * 0.8;
          const bx = x + Math.sin(a) * length,
            by = -180 + Math.cos(a) * length;
          ctx.strokeStyle = "#617b80";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x, -180);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.fillStyle = c((i * 360) / n);
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(4, Math.min(11, spread * 0.35)), 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = "#8ca5a2";
        ctx.fillRect(-315, -183, 630, 3);
      }
      ctx.restore();
    }
  };
})(window.Kinetic);
