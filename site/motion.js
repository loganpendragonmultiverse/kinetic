(() => {
  "use strict";
  const K = window.Kinetic,
    T = 2 * Math.PI,
    colors = ["#ff593d", "#36e4ff", "#ffe652", "#b780ff", "#65f49a", "#ff70b7"],
    names = ["Red", "Blue", "Gold", "Violet", "Green", "Pink"];
  const scenes = [
    [
      "Gate Rush",
      "Race up to six numbered comets through six gates. The first one out wins the round.",
    ],
    [
      "Split Second",
      "Each bounce creates a twin. Set the population limit and see how fast the chamber fills.",
    ],
    [
      "Spiral Peel",
      "A bouncing comet carves a spiral one sliver at a time. Watch the last turn unwind.",
    ],
    [
      "Star Drop",
      "Matching stars fuse on contact. How many levels can they climb?",
    ],
    [
      "Phase Shift",
      "Two frequencies draw a single figure. Watch the trail cross its own path.",
    ],
    ...Object.values(K.families),
  ];
  function circle(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, T);
    c.fill();
  }
  class Run {
    constructor(i, seed, hit, s) {
      this.i = i;
      this.hit = hit;
      this.t = 0;
      this.r = K.rng(seed);
      this.phase = this.r() * T;
      this.b = [];
      this.n = this.score = this.level = 0;
      this.fx = [];
      this.s = s;
      this.colors =
        s.palette === "Rainbow"
          ? colors
          : colors.map((_, j) => K.color(s.palette, 55 * j));
      this.colors = this.colors.concat(
        [35, 160, 252, 330].map((x) => K.color(s.palette, x, 78)),
      );
      this.limit = [128, 256, 384, 512][
        Math.min(3, Math.floor(s.complexity / 25))
      ];
      this.cut = Math.max(4, Math.round(16 - s.complexity * 0.15));
      for (
        let k = 0;
        k <
        (i === 0
          ? Math.min(6, s.count)
          : i === 3
            ? 0
            : i === 1
              ? Math.min(8, s.count)
              : 1);
        k++
      )
        this.add(k, 0, 0);
    }
    add(k, x, y) {
      let a = this.phase * 3 + k * 1.58 + this.r() * 0.7,
        s = this.i === 1 ? 290 + this.r() * 155 : 340 + 100 * this.r();
      this.b.push({
        k,
        x,
        y,
        u: s * Math.cos(a),
        v: s * Math.sin(a),
        trail: [],
        gate: 0,
      });
    }
    angle(j) {
      return (
        (this.s.track?.[j] ?? this.phase + j * 1.12) +
        (this.end || this.t) * (1.35 + 0.24 * j) * (j % 2 ? -1 : 1)
      );
    }
    flash(p) {
      this.hit(p.k);
      this.fx.push([p.x, p.y, this.t, this.colors[p.k]]);
    }
    step() {
      const dt = 1 / 120,
        t = (this.t += dt),
        i = this.i;

      if (i === 2 && this.score * this.cut >= 2080 && !this.win) {
        this.win = "Spiral cleared";
        this.end = t;
      }
      if (this.win) return;
      this.fx = this.fx.filter((f) => t - f[2] < 0.33);
      if (i === 3 && this.b.length >= 70) this.b.splice(0, 6);
      if (
        i === 3 &&
        this.n < 64 &&
        this.n < 1 + t * (0.75 + this.s.count * 0.22)
      ) {
        this.add(0, (this.r() - 0.5) * 95, -184);
        this.n++;
        let p = this.b.at(-1);
        p.u = this.r() * 140 - 70;
        p.v = 160;
      }
      if (i === 4) {
        let a = 3 + (Math.floor(this.phase) % 5),
          b = a + 1 + Math.floor(this.s.complexity / 25);
        let p = this.b[0];
        p.x = 168 * Math.sin(t * a + this.phase);
        p.y = 168 * Math.sin(t * b);
        p.trail.push([p.x, p.y]);
        if (p.trail.length > 80 + this.s.count * 24) p.trail.shift();
        if (Math.floor(t * 4) > this.n) this.hit(this.n++ % 6);
        this.label = a + " \xd7 " + b;
        return;
      }
      for (let p of [...this.b]) {
        if (i === 0 && p.gate === 6) continue;
        if (i === 3) p.v += (300 + this.s.gravity * 11) * dt;
        else if (i === 0) p.v += this.s.gravity * 2.4 * dt;
        p.x += p.u * dt;
        p.y += p.v * dt;
        p.trail.push([p.x, p.y]);
        if (p.trail.length > 33) p.trail.shift();
        let d = Math.hypot(p.x, p.y),
          x = p.x / d,
          y = p.y / d,
          g = p.gate,
          R =
            i === 0
              ? 76 + 29 * g
              : i === 3
                ? 218 - 14 - 6 * p.k
                : i === 2
                  ? 74
                  : 218 -
                    Math.min(17, 10 + 7 * (this.b.length / this.limit) ** 3);
        if (d >= R) {
          if (
            i === 0 &&
            Math.cos(Math.atan2(y, x) - this.angle(g)) >
              Math.cos(0.65 - this.s.complexity * 0.005 + t * 0.022)
          ) {
            this.flash(p);
            p.gate++;
            if (p.gate === 6) {
              this.win = "Racer " + (p.k + 1) + " escapes";
              this.end = t;
              return;
            }
            continue;
          }
          let v = p.u * x + p.v * y;
          p.x = x * (R - 0.1);
          p.y = y * (R - 0.1);
          if (v > 0) {
            p.u -= v * x * (i === 3 ? 1.48 : 2);
            p.v -= v * y * (i === 3 ? 1.48 : 2);
            if (i !== 3) {
              let s = Math.hypot(p.u, p.v),
                speed =
                  i === 2
                    ? 445 + this.phase * 18 + 120 * t
                    : i === 0
                      ? 430 + 10 * t
                      : s;
              p.u *= speed / s;
              p.v *= speed / s;
            }
            if (i !== 3 || v > 65) {
              this.score++;
              this.flash(p);
            }
            if (i === 1 && this.b.length < this.limit) {
              this.add(this.b.length % 6, p.x * 0.94, p.y * 0.94);
              let q = this.b.at(-1);
              q.u = p.u * 0.86 - p.v * 0.51;
              q.v = p.u * 0.51 + p.v * 0.86;
              if (q.u * x + q.v * y > 0) {
                q.u *= -1;
                q.v *= -1;
              }
            }
          }
        }
      }
      if (i === 3)
        for (let j = this.b.length - 1; j > 0; j--) {
          let p = this.b[j];
          for (let l = 0; l < j; l++) {
            let q = this.b[l],
              x = p.x - q.x,
              y = p.y - q.y,
              d = Math.hypot(x, y) || 0.01,
              r = 28 + 6 * (p.k + q.k);
            if (d >= r) continue;
            if (p.k === q.k && p.k < 9) {
              q.k++;
              q.v = -180;
              q.u = (p.u + q.u) / 2;
              this.level = Math.max(this.level, q.k);
              this.flash(q);
              this.b.splice(j, 1);
              break;
            }
            x /= d;
            y /= d;
            let z = (r - d) / 2,
              v = Math.min(0, (p.u - q.u) * x + (p.v - q.v) * y) * 0.84;
            p.x += z * x;
            p.y += z * y;
            q.x -= z * x;
            q.y -= z * y;
            p.u -= x * v;
            p.v -= y * v;
            q.u += x * v;
            q.v += y * v;
          }
        }
    }
    frame() {
      for (let j = 0; j < 2; j++) this.step();
    }
    draw(c, thumb = false) {
      const { i, t } = this,
        w = c.canvas.width,
        h = c.canvas.height;

      c.save();
      c.fillStyle = "#090a11";
      c.fillRect(0, 0, w, h);
      c.translate(w / 2, h / 2);
      let scale = Math.min(w / (thumb ? 450 : 535), h / (thumb ? 450 : 590));
      c.scale(scale, scale);
      let bg = c.createRadialGradient(0, 0, 0, 0, 0, 355);
      bg.addColorStop(0, "#1b1c32");
      bg.addColorStop(1, "#090a11");
      c.fillStyle = bg;
      c.fillRect(-360, -360, 720, 720);
      for (let j = 0; j < 230; j++)
        circle(
          c,
          Math.sin(j * 177) * 321,
          Math.sin(j * 39.1) * 267,
          (j % 4) * 0.24,
          "#ffffff40",
        );
      c.lineCap = "round";
      c.textAlign = "center";
      c.textBaseline = "middle";
      function arc(r, a, b, col, s) {
        c.beginPath();
        c.strokeStyle = col;
        c.lineWidth = s;
        c.arc(0, 0, r, a, b);
        c.stroke();
      }
      if (!i)
        for (let j = 5; j >= (this.cleared || 0); j--) {
          let a = this.angle(j),
            r = 83 + j * 29,
            g = gap(this, j);
          let grad = c.createConicGradient(a, 0, 0);
          for (let k = 0; k <= 6; k++)
            grad.addColorStop(
              k / 6,
              K.color(this.s.palette, k * 60 + j * 15 + 175),
            );
          arc(r, 0, T, "#ffffff10", 1);
          c.shadowBlur = 13;
          c.shadowColor = this.colors[j];
          arc(r, a + g, a + T - g, grad, 5.4);
          c.shadowBlur = 0;
          for (let f of [-g, g])
            circle(c, r * Math.cos(a + f), r * Math.sin(a + f), 2.1, "white");
        }
      if (i === 1 && this.b.length > this.limit * 0.55) {
        const hot = (this.b.length / this.limit - 0.55) / 0.45;
        c.save();
        c.globalAlpha = 0.18 * hot;
        circle(c, 0, 0, 218, "#ff6346");
        c.restore();
        for (let j = 0; j < Math.floor(hot * 36); j++) {
          const q = (j * T) / 36;
          arc(225 + 3 * Math.cos(j + t * 12), q, q + 0.128, "#ff704b", 3);
        }
      }
      if (i === 1 || i === 3) {
        let g = c.createConicGradient(t * 0.4, 0, 0);
        this.colors
          .slice(0, 6)
          .concat(this.colors[0])
          .forEach((x, k) => g.addColorStop(k / 6, x));
        arc(218, 0, T, g, 4);
      }
      if (i === 2) {
        for (let j = Math.min(2080, this.score * this.cut); j < 2080; j++) {
          let a = (j * T) / 760 + this.phase + t * 0.24,
            r = 78 + j * 0.052;
          c.save();
          c.rotate(a);
          c.fillStyle = K.color(this.s.palette, j * 0.19 + 185);
          c.fillRect(r, 0, 31 + 6 * Math.sin(63 * j), 2);
          c.restore();
        }
        arc(76, 0, T, "#ffffff50", 1);
      }
      for (let [x, y, start, col] of this.fx) {
        let f = (this.end || t) - start;
        c.save();
        c.globalAlpha = Math.max(0, 1 - f * 3);
        c.translate(x, y);
        arc(5 + 65 * f, 0, T, col, 1.8);
        c.restore();
      }
      for (let p of this.b) {
        let col = this.colors[p.k],
          r =
            i === 3
              ? 14 + p.k * 6
              : i === 1
                ? Math.min(17, 10 + 7 * (this.b.length / this.limit) ** 3)
                : 8;
        if (i === 4) {
          for (let j = 1; j < p.trail.length; j++) {
            c.beginPath();
            c.moveTo(...p.trail[j - 1]);
            c.lineTo(...p.trail[j]);
            c.strokeStyle = K.color(this.s.palette, j * 0.45 + t * 28);
            c.lineWidth = 1 + j / 225;
            c.stroke();
          }
        } else if (i !== 3 && this.s.trails)
          for (
            let j = 0;
            j < p.trail.length;
            j += this.b.length > 80 ? 14 : this.b.length > 20 ? 6 : 1
          ) {
            let f = j / p.trail.length;
            c.globalAlpha = f * 0.72;
            circle(c, ...p.trail[j], r * f, col);
          }
        c.globalAlpha = 1;
        c.shadowColor = col;
        c.shadowBlur = this.b.length > 64 ? 0 : thumb ? 4 : 16;
        circle(c, p.x, p.y, r, col);
        c.shadowBlur = 0;
        if (i === 0) {
          c.fillStyle = "#060911";
          c.font = "bold 12px Arial";
          c.fillText(p.k + 1, p.x, p.y);
        } else if (i === 3) {
          c.fillStyle = "#131323";
          c.font = "bold " + r + "px Arial";
          c.fillText(p.k >= 5 ? String(p.k + 1) : "\u2726", p.x, p.y);
        } else circle(c, p.x, p.y, r * 0.57, "#fff");
      }
      if (i === 4 && !thumb && this.s.stats) {
        c.fillStyle = "white";
        c.font = "bold 21px Arial";
        c.fillText(
          [
            this.score + " bounces",
            this.b.length + " / " + this.limit + " balls",
            Math.max(0, 2080 - this.score * this.cut) + " slivers",
            "Level " + (this.level + 1),
            this.label || "Phase Shift",
          ][i],
          0,
          -247,
        );
        if (this.win) {
          c.fillStyle = "#090a11de";
          c.fillRect(-175, -30, 350, 60);
          c.fillStyle = "white";
          c.font = "bold 26px Arial";
          c.fillText(
            this.win ||
              [
                "Time up",
                this.score + " impacts",
                this.score + " bounces",
                "Level " + (this.level + 1),
                "Cycle complete",
              ][i],
            0,
            1,
          );
        }
      }
      c.restore();
    }
  }
  const ids = ["gate", "split", "peel", "stars", "phase"];
  ids.forEach((id, i) => {
    K.families[id] = scenes[i];
    K.meta[id] = [
      i === 4 ? "MATHEMATICS" : "PHYSICS / CHALLENGE",
      "",
      [
        "Gate race",
        "Duplication",
        "Spiral erosion",
        "Level merge",
        "Harmonics",
      ][i],
    ];
    K.inactive[id] = [
      [],
      ["gravity"],
      ["count", "gravity"],
      ["complexity", "trails"],
      ["gravity", "trails"],
    ][i];
    K.groups[i === 4 ? "patterns" : "physics"].push(id);
  });
  K.groups.new = ids;
  K.styles.bounce.options.push(["grow", "Grow on impact"]);
  K.styles.merge.options.push(["refill", "Chain reaction"]);
  K.styles.ring.options.push(["waves", "Endless waves"]);
  const norm = K.normalize,
    Base = K.Simulation;
  K.normalize = (s) => ({
    ...norm(s),
    effect: ["mirror", "echo"].includes(s.effect) ? s.effect : "normal",
  });
  class Studio {
    constructor(s, hit = () => {}) {
      this.s = K.normalize(s);
      if (s.family === "phase") this.s.effect = "normal";
      this.i = ids.indexOf(s.family);
      this.hit = hit;
      this.t = 0;
      this.round = 0;
      this.begin();
    }
    begin() {
      const s = this.s,
        seed = (s.seed + this.round * 7919) >>> 0;
      this.elapsed = this.debt = 0;
      this.end = null;
      this.clear = true;
      this.scene =
        this.i < 0
          ? new Base({ ...s, seed }, this.hit)
          : new Run(this.i, seed, this.hit, s);
      this.previous = this.scene.score;
      if (s.family === "ring" && s.variant === "waves") {
        const a = this.scene;
        a.rings.forEach((ring, i) => {
          ring.w =
            (i % 2 ? 1 : -1) *
            (0.36 + a.rand() * 0.7) *
            (1 + this.round * 0.06);
        });
        a.b.forEach((b) => {
          b.vx *= 2;
          b.vy *= 2;
          b.r = 5;
        });
        a.drawStats = (c) => {
          c.fillStyle = "#f2f4ff";
          c.font = "bold 22px monospace";
          c.textAlign = "center";
          c.fillText(
            "ROUND " +
              (this.round + 1) +
              "   /   " +
              a.broken +
              " OF " +
              a.rings.length +
              " RINGS",
            0,
            339,
          );
        };
      }
      if (s.family === "merge" && s.variant === "refill") {
        const a = this.scene;
        this.merges = 0;
        a.drawStats = (c) => {
          c.fillStyle = "#f2f4ff";
          c.font = "bold 22px monospace";
          c.textAlign = "center";
          c.fillText(this.merges + " MERGES", 0, 339);
        };
      }
      if (s.family === "bounce" && s.variant === "grow") {
        const a = this.scene;
        a.b = a.b.slice(0, 10);
        a.event = (b) => {
          this.hit(b.group);
          a.score++;
          b.r = Math.min(96, b.r + 1.9);
          if (b.r === 96) b.r = 9;
        };
      }
    }
    step(dt) {
      const a = this.scene,
        s = this.s;
      this.t += dt;
      this.elapsed += dt;
      if (this.i >= 0) {
        this.debt += s.energy / 90;
        while (this.debt >= 1) {
          a.step();
          this.debt--;
        }
        if (a.win || (this.i === 1 && a.b.length >= a.limit))
          this.end ??= this.t;
        if (this.end && this.t - this.end > (this.i === 1 ? 5 : 1.45)) {
          this.round++;
          this.begin();
        }
      } else {
        const before = a.b?.length;
        a.step(dt);
        if (s.variant === "refill") this.merges += before - a.b.length;
        if (
          s.family === "merge" &&
          s.variant === "refill" &&
          a.b.length < s.count &&
          Math.floor(this.elapsed * 3) > Math.floor((this.elapsed - dt) * 3)
        ) {
          a.b.push({
            ...a.b[0],
            x: a.rand() * 140 - 70,
            y: -235,
            r: 10,
            group: Math.floor(a.rand() * 4),
            vx: a.rand() * 180 - 90,
            vy: 130,
          });
        }
        if (
          (s.family === "ring" &&
            s.variant === "waves" &&
            (a.broken === a.rings.length || this.elapsed >= 15)) ||
          (s.family === "race" &&
            s.variant !== "standard" &&
            a.finishers.length === a.b.length)
        )
          this.end ??= this.t;
        if (this.end && this.t - this.end > 1.3) {
          this.round++;
          this.begin();
        }
        if (
          ["pinball", "billiards"].includes(s.family) &&
          a.score !== this.previous
        )
          this.hit(a.score % 6);
        this.previous = a.score;
      }
    }
    draw(c, w, h, clear = false) {
      const a = this.scene,
        s = this.s,
        d = Math.min(w, h);
      if (this.i < 0) {
        a.s.stats = s.stats && s.effect === "normal";
        a.s.caption = "";
        a.draw(c, w, h, clear || this.clear);
      } else a.draw(c);
      this.clear = false;
      c.save();
      if (s.effect === "mirror") {
        c.translate(w, 0);
        c.scale(-1, 1);
        c.drawImage(
          c.canvas,
          0,
          0,
          Math.floor(w / 2),
          h,
          0,
          0,
          Math.floor(w / 2),
          h,
        );
      }
      if (s.effect === "echo") {
        c.globalCompositeOperation = "screen";
        c.globalAlpha = 0.42;
        c.translate(w / 2, h / 2);
        c.rotate(0.4 * Math.sin((this.t * T) / 8));
        c.drawImage(c.canvas, -w * 0.42, -h * 0.42, w * 0.84, h * 0.84);
        c.restore();
        c.save();
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      const label = (text, y, size) => {
        c.font = "bold " + size + "px Arial";
        let width = Math.min(w * 0.94, c.measureText(text).width + size);
        c.fillStyle = "#060911";
        c.fillRect((w - width) / 2, y - size * 0.76, width, size * 1.52);
        c.fillStyle = "white";
        c.fillText(text, w / 2, y, width - size * 0.6);
      };
      if (s.caption)
        label(s.caption, h > d * 1.2 ? (h - d) / 4 : d * 0.054, d * 0.042);
      if (s.stats && [0, 1, 2].includes(this.i))
        label("ROUND " + (this.round + 1), h / 2 + d * 0.435, d * 0.029);
      c.restore();
    }
  }
  // Advance moving arcs in small increments. Resolve the closest point on
  // each arc, including the two rounded tips of a rotating opening.
  function gap(a, j) {
    const size = { tight: -0.14, wide: 0.16 }[a.s.variant] || 0;
    return Math.min(
      1.52,
      0.7 + size - a.s.complexity * 0.004 + Math.max(0, a.t - 6) * 0.033,
    );
  }
  function gates(a) {
    const ring = a.s.family === "ring",
      dt = 1 / 360;
    for (let sub = 0; sub < 3; sub++) {
      a.t += dt;
      const arcs = [];
      for (let j = a.cleared; j < 6; j++) {
        const q = a.angle(j),
          g = gap(a, j),
          r = 83 + j * 29;
        arcs.push({
          r,
          x: Math.cos(q),
          y: Math.sin(q),
          cos: Math.cos(g),
          tips: [-g, g].map((f) => [r * Math.cos(q + f), r * Math.sin(q + f)]),
        });
      }
      for (const p of a.b) {
        p.v += a.s.gravity * 2.2 * dt;
        p.x += p.u * dt;
        p.y += p.v * dt;
        for (const wall of arcs) {
          const d = Math.hypot(p.x, p.y) || 0.001;
          if (Math.abs(d - wall.r) > 11) continue;
          let cx, cy;
          if (p.x * wall.x + p.y * wall.y < wall.cos * d) {
            cx = (p.x * wall.r) / d;
            cy = (p.y * wall.r) / d;
          } else [cx, cy] = wall.tips[Number(p.y * wall.x - p.x * wall.y > 0)];
          const dist = Math.hypot(p.x - cx, p.y - cy) || 0.001;
          if (dist >= 10.8) continue;
          let nx = (p.x - cx) / dist,
            ny = (p.y - cy) / dist,
            v = p.u * nx + p.v * ny;
          p.x = cx + nx * 10.81;
          p.y = cy + ny * 10.81;
          if (v < 0) {
            p.u -= 2 * v * nx;
            p.v -= 2 * v * ny;
            let scale = 390 / (Math.hypot(p.u, p.v) || 1);
            p.u *= scale;
            p.v *= scale;
            if (!p.last || a.t - p.last > 0.04) {
              a.score++;
              a.flash(p);
              p.last = a.t;
            }
          }
        }
        const distance = Math.hypot(p.x, p.y);
        if (ring && distance > 94 + a.cleared * 29) {
          a.cleared++;
          a.flash(p);
        }
        if (distance > 239) {
          a.win = ring
            ? "All six rings cleared"
            : "Racer " + (p.k + 1) + " escapes";
          a.end = a.t;
          return;
        }
        if (sub === 2) {
          p.trail.push([p.x, p.y]);
          if (p.trail.length > 18) p.trail.shift();
        }
      }
    }
    a.fx = a.fx.filter((f) => a.t - f[2] < 0.33);
  }
  const challenges = [
    "stars",
    "gate",
    "split",
    "peel",
    "ring",
    "bounce",
    "race",
    "merge",
  ];
  K.groups.challenges = challenges;
  K.groups.lab = [
    "orbit",
    "spiral",
    "phase",
    "pendulum",
    "flow",
    "tiles",
    "loom",
    "eclipse",
    "billiards",
    "pinball",
  ];
  K.groups.archive = ["rain", "tunnel", "current"];
  const goals = {
    stars: "Can matching stars reach level 6 before the 64th drop settles?",
    gate: "Which racer gets out first? Each rotating wall can send a racer back inside.",
    split:
      "Every wall hit adds a twin. The chamber bursts when the last ball arrives.",
    peel: "Each impact strips away part of the spiral. The last hit clears the screen.",
    ring: "Each opening lets a ball escape and breaks the ring for everyone. Clear all six.",
    bounce:
      "Each wall hit makes a ball grow. Which one reaches the target size first?",
    race: "Pick a numbered marble. The first one past the checkered line wins.",
    merge:
      "Matching particles fuse. Can you reach ten merges before time runs out?",
  };
  for (const id of challenges) {
    K.families[id][1] = goals[id];
    K.meta[id][0] = "CHALLENGE";
  }
  K.meta.bounce[2] = "Growth race";
  K.meta.ring[2] = "Break six rings";
  K.meta.merge[2] = "Ten merges";
  K.families.flow[1] =
    "Trace a changing vector field. Switch the current to compare how particles follow the flow.";
  K.styles.ring.options = K.styles.ring.options.filter((x) => x[0] !== "waves");
  for (const id of ["race", "bounce", "merge"]) delete K.styles[id];
  K.inactive.bounce = ["complexity"];
  K.inactive.merge = ["complexity"];
  const normalize21 = K.normalize;
  K.normalize = (s) => {
    const r = normalize21(s);
    const v = { race: "sprint", merge: "refill", bounce: "grow" }[r.family];
    if (v) r.variant = v;
    if (challenges.includes(r.family)) r.effect = "normal";
    if (
      r.family === "gate" &&
      Array.isArray(s.track) &&
      s.track.length === 6 &&
      Array.from(s.track).every(
        (n) => Number.isFinite(n) && Math.abs(n) <= Math.PI,
      )
    )
      r.track = s.track.slice();
    return r;
  };
  K.startGap = (s) => gap({ s, t: 0 }, 0);
  K.gateTrial = (input) => {
    const s = K.normalize({ ...input, family: "gate" });
    const a = makeRound(s, () => {});
    let steps = 0;
    while (!a.win && steps < 8500) {
      tick(a, s);
      steps++;
    }
    const result = /^Racer (\d+) escapes$/.exec(a.win);
    return { steps, winner: result ? Number(result[1]) - 1 : null };
  };
  K.replayId = (input) => {
    const recipe = JSON.stringify([
      K.normalize(input),
      input.duration,
      input.format,
      input.quality,
      input.sound,
    ]);
    let hash = 2166136261;
    for (let i = 0; i < recipe.length; i++)
      hash = Math.imul(hash ^ recipe.charCodeAt(i), 16777619);
    return (
      "k22-" + input.family + "-" + input.seed + "-" + (hash >>> 0).toString(36)
    );
  };
  function makeRound(s, hit) {
    if (extra[s.family]) return newGame(s, hit);
    const f = s.family,
      i = f === "ring" ? 0 : ids.indexOf(f);
    const a =
      i >= 0
        ? new Run(i, s.seed, hit, s)
        : new Base({ ...s, variant: f === "race" ? "sprint" : s.variant }, hit);
    a.cleared = 0;
    a.merges = 0;
    a.sent = 0;
    if (f === "race") {
      a.s.variant = "sprint";
      a.s.gravity = Math.max(18, s.gravity);
      a.s.stats = false;
      a.b.forEach((p, j) => {
        p.x = -220 + (440 * (j + 0.5)) / a.b.length;
        p.r = 12;
        p.y = -288 - 12 * (j % 2);
      });
    }
    if (f === "bounce") {
      a.b.forEach((p, k) => {
        p.r = 12;
        p.vx = 210 * Math.cos(p.a);
        p.vy = 210 * Math.sin(p.a);
      });
      a.event = (p) => {
        if (a.win) return;
        a.score++;
        hit(p.group);
        p.r += 6;
        const z = 285 / Math.max(1, Math.hypot(p.vx, p.vy));
        p.vx *= z;
        p.vy *= z;
        if (p.r >= 96) a.win = "Ball " + (p.id + 1) + " reached full size";
      };
    }
    if (f === "merge") a.s.stats = false;
    return a;
  }
  function tick(a, s) {
    if (a.tick) {
      if (!a.win) a.tick();
      return;
    }
    const f = s.family;
    if (a.win) return;
    if (f === "gate" || f === "ring") gates(a);
    else if (f === "split" || f === "stars" || f === "peel") {
      a.step();
      if (f === "split" && a.b.length >= a.limit)
        a.win = "Overload!  " + a.limit + " balls";
      if (f === "stars") {
        if (a.level >= 5) a.win = "Level 6 in " + a.n + " drops";
        else if (a.t >= 63 / (0.75 + s.count * 0.22) + 2)
          a.win = "64 drops  ·  Level " + (a.level + 1);
      }
    } else {
      const before = a.b.length;
      a.step(1 / 120);
      if (f === "race" && a.finishers.length)
        a.win = "Marble " + (a.finishers[0].id + 1) + " wins";
      if (f === "merge") {
        a.merges += before - a.b.length;
        if (a.merges >= 10) a.win = "Ten merges!";
        if (a.b.length < s.count && a.sent < 24 && a.t * 3 > a.sent) {
          a.b.push({
            ...a.b[0],
            x: a.rand() * 180 - 90,
            y: -244,
            r: 11,
            group: a.sent % 4,
            vx: a.rand() * 210 - 105,
            vy: 145,
          });
          a.sent++;
        }
        if (a.t >= 30 && !a.win) a.win = a.merges + " of 10 merges";
      }
    }
    if (!a.win && a.t >= 60 && f !== "stars")
      a.win =
        {
          gate: "No escape",
          ring: a.cleared + " rings cleared",
          race: "No finisher",
          bounce: "Time up",
          peel: "Spiral survived",
        }[f] || "Time up";
  }
  const extra = {
    turf: [
      "Color Clash",
      "Two teams repaint the grid with every bounce. Who owns more tiles at the buzzer?",
      "Territory battle",
      "Team size",
      1,
      5,
      2,
    ],
    stack: [
      "Stack Slip",
      "Every overhang falls away. Can the tower survive all 16 drops?",
      "Balance",
      "",
      0,
      0,
      0,
      "Drift",
    ],
    relay: [
      "Light Chain",
      "One spark starts a chain reaction. Can it reach every beacon?",
      "Chain reaction",
      "Beacons",
      36,
      100,
      76,
      "Spark radius",
    ],
    breach: [
      "Brick Break",
      "Which ball will punch through the last row and escape at the top?",
      "Breakout",
      "Balls",
      2,
      6,
      3,
      "Wall depth",
    ],
    maze: [
      "Maze Dash",
      "Two runners start in opposite corners. Who reaches the center first?",
      "Maze race",
      "",
      0,
      0,
      0,
      "Maze size",
    ],
    wells: [
      "Twin Suns",
      "Two moving suns pull in passing satellites. Which one captures more?",
      "Orbital capture",
      "Satellites",
      12,
      55,
      30,
      "Pull",
    ],
    pocket: [
      "Corner Call",
      "Pick a ball. Which one reaches a corner pocket first?",
      "Corner race",
      "Balls",
      2,
      8,
      4,
      "Pocket size",
    ],
    last: [
      "Last Orbit",
      "A widening gap lets marbles fall out. Which number stays inside longest?",
      "Elimination",
      "Marbles",
      4,
      16,
      10,
      "Gap width",
    ],
  };
  K.extra = extra;
  for (const [id, row] of Object.entries(extra)) {
    K.families[id] = row.slice(0, 2);
    K.meta[id] = ["VIDEO CHALLENGE", "", row[2]];
    K.inactive[id] = [
      "gravity",
      ...(!row[3] ? ["count"] : []),
      ...(!row[7] ? ["complexity"] : []),
      ...(["stack", "relay"].includes(id) ? ["trails"] : []),
    ];
    K.groups.physics.push(id);
    challenges.push(id);
  }
  function newGame(s, hit) {
    const id = s.family,
      rand = K.rng(s.seed),
      opt = extra[id],
      n = Math.min(opt[5], Math.max(opt[4], s.count)),
      k = s.complexity / 100;
    const a = { t: 0, win: "", stat: "", tick: null, draw: null },
      dt = 1 / 120,
      balls = [],
      fx = [];
    const color = (i) =>
      s.palette === "Rainbow"
        ? ["#47efff", "#ff657f", "#ffc35c", "#a389ff", "#78f89b", "#ff85ed"][
            i % 6
          ]
        : K.color(s.palette, ((i % 6) * 151) % 360, 50 + 8 * (i % 5));
    const add = (x, y, angle, speed, i) => {
      let p = {
        x,
        y,
        u: speed * Math.cos(angle),
        v: speed * Math.sin(angle),
        i,
        history: [],
      };
      balls.push(p);
      return p;
    };
    const ping = (x, y, i) => {
      hit(i);
      fx.push({ x, y, i, start: a.t });
    };
    const move = (p) => {
      p.x += p.u * dt;
      p.y += p.v * dt;
    };
    const wall = (p, r = 191) => {
      for (let [x, v] of [
        ["x", "u"],
        ["y", "v"],
      ])
        if (Math.abs(p[x]) >= r && p[x] * p[v] > 0) {
          p[x] = Math.sign(p[x]) * r;
          p[v] *= -1;
          ping(p.x, p.y, p.i);
        }
    };
    let c;
    function box(x, y, w, h, col, r = 3) {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    }
    function line(x, y, u, v, col, w = 2) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
    }
    function arc(x, y, r, col, w = 2, start = 0, end = T) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.arc(x, y, r, start, end);
      c.stroke();
    }
    function label(x, y, str, size = 15, col = "#071021") {
      c.fillStyle = col;
      c.font = "bold " + size + "px Arial";
      c.fillText(str, x, y);
    }
    function rim() {
      box(-205, -205, 410, 410, "#53637c", 11);
      box(-201, -201, 402, 402, "#090f1b", 8);
    }
    function marble(p, r = 10, number = true) {
      const col = color(p.i);
      if (s.trails && p.history)
        for (let j = 0; j < p.history.length; j++) {
          let f = j / p.history.length;
          c.globalAlpha = 0.36 * f;
          circle(c, ...p.history[j], r * f, col);
        }
      c.globalAlpha = 1;
      c.shadowBlur = 9;
      c.shadowColor = col;
      circle(c, p.x, p.y, r, col);
      c.shadowBlur = 0;
      if (number) label(p.x, p.y + 1, p.i + 1, r * 1.15);
      else circle(c, p.x, p.y, r * 0.44, "white");
    }
    const versus = (x, y, name = "Team") =>
      x === y
        ? "Tie  " + x + " – " + y
        : name +
          " " +
          (x > y ? 1 : 2) +
          " wins  " +
          Math.max(x, y) +
          " – " +
          Math.min(x, y);
    if (id === "turf") {
      const grid = Array.from({ length: 400 }, (_, i) => (i % 20 < 10 ? 0 : 1));
      for (let i = 0; i < 2 * n; i++)
        add(
          i % 2 ? 106 : -106,
          rand() * 340 - 170,
          (i % 2 ? Math.PI : 0) + (rand() - 0.5) * 2,
          260 + rand() * 55,
          i % 2,
        );
      a.tick = () => {
        for (const p of balls) {
          let old = p.x;
          move(p);
          wall(p, 195);
          let x = Math.floor((p.x + 200) / 20),
            y = Math.floor((p.y + 200) / 20),
            b = x + 20 * y;
          if (grid[b] !== p.i) {
            grid[b] = p.i;
            if (Math.floor((old + 200) / 20) !== x) p.u *= -1;
            else p.v *= -1;
            ping(p.x, p.y, p.i);
          }
        }
        const b = grid.reduce((u, v) => u + v, 0);
        a.stat =
          "Team 1: " +
          (400 - b) +
          "    ·    " +
          Math.max(0, Math.ceil(20 - a.t)) +
          "s    ·    Team 2: " +
          b;
        if (a.t >= 20 || !b || b === 400) a.win = versus(400 - b, b);
      };
      a.draw = () => {
        rim();
        grid.forEach((v, j) => {
          c.globalAlpha = 0.61;
          box(
            -199 + (j % 20) * 20,
            -199 + Math.floor(j / 20) * 20,
            18,
            18,
            color(v),
            2,
          );
        });
        c.globalAlpha = 1;
        balls.forEach((p) => marble(p, 10));
      };
    }
    if (id === "stack") {
      const tower = [{ x: -124, w: 248 }],
        debris = [];
      let x = 0,
        y = 0,
        offset = 0,
        period = 1.05;
      const prepare = () => {
        offset = (rand() - 0.5) * (31 + 75 * k);
        period = 0.78 + rand() * 0.46;
      };
      prepare();
      let start = 0;
      a.tick = () => {
        const f = Math.min(1, (a.t - start) / period),
          p = tower.at(-1),
          dir = tower.length % 2 ? 1 : -1;
        x = p.x + dir * (1 - f) * 225 + offset * f;
        y = 170 - 22 * tower.length - 33 * (1 - f * f);
        if (f >= 1) {
          const l = Math.max(p.x, x),
            r = Math.min(x + p.w, p.x + p.w);
          if (r <= l) {
            a.win = "Missed layer " + tower.length;
            return;
          }
          debris.push({
            x: Math.min(x, p.x),
            y,
            w: Math.abs(x - p.x),
            i: tower.length,
            dir: Math.sign(offset),
            t: a.t,
          });
          tower.push({ x: l, w: r - l });
          ping((l + r) / 2, y, tower.length - 1);
          start = a.t;
          prepare();
          if (tower.length === 17) a.win = "All 16 layers stacked!";
        }
        a.stat = tower.length - 1 + " / 16 layers";
      };
      a.draw = () => {
        line(-190, 194, 190, 194, "#526686", 4);
        tower.forEach((b, j) => box(b.x, 170 - j * 22, b.w, 20, color(j)));
        if (!a.win || tower.length < 17)
          box(x, y, tower.at(-1).w, 20, color(tower.length));
        for (let b of debris) {
          let f = a.t - b.t;
          if (f > 1.8) continue;
          c.save();
          c.translate(b.x + b.w / 2 + f * b.dir * 52, b.y + 10 + 290 * f * f);
          c.rotate(f * b.dir * 4);
          box(-b.w / 2, -10, b.w, 20, color(b.i));
          c.restore();
        }
      };
    }
    if (id === "relay") {
      let cells = [{ x: 0, y: 0, on: 0 }],
        reach = 39 + 57 * k,
        lit = 1;
      for (let j = 0; j < 3000 && cells.length < n; j++) {
        let x = rand() * 400 - 200,
          y = rand() * 400 - 200;
        if (
          Math.hypot(x, y) < 210 &&
          cells.every((b) => Math.hypot(b.x - x, b.y - y) > 26)
        )
          cells.push({ x, y, on: Infinity });
      }
      for (let p of cells)
        p.links = cells.filter(
          (q) => p !== q && Math.hypot(q.x - p.x, q.y - p.y) <= reach,
        );
      a.tick = () => {
        let pending = false;
        for (let p of cells)
          if (isFinite(p.on) && !p.spent) {
            pending = true;
            let f = (a.t - p.on - 0.23) * 54;
            for (let q of p.links)
              if (!isFinite(q.on) && Math.hypot(q.x - p.x, q.y - p.y) <= f) {
                q.on = a.t;
                q.from = p;
                ping(q.x, q.y, lit++ % 6);
              }
            if (f >= reach) p.spent = true;
          }
        a.stat = lit + " / " + cells.length + " lit";
        if (!pending || lit === cells.length)
          a.win =
            lit === cells.length
              ? "Every beacon lit!"
              : cells.length - lit + " stayed dark";
      };
      a.draw = () => {
        for (const p of cells) {
          if (p.from) line(p.x, p.y, p.from.x, p.from.y, color(0), 1.6);
          if (!p.spent && isFinite(p.on)) {
            let r = Math.max(0.1, (a.t - p.on - 0.23) * 54);
            c.globalAlpha = 0.48 * (1 - r / reach);
            arc(p.x, p.y, r, color(3));
            c.globalAlpha = 1;
          }
        }
        for (const p of cells) {
          const lit = isFinite(p.on);
          circle(
            c,
            p.x,
            p.y,
            9,
            lit ? color(p === cells[0] ? 2 : 0) : "#303c52",
          );
          circle(c, p.x, p.y, 4, lit ? "white" : "#72839a");
        }
      };
    }
    if (id === "breach" || id === "pocket") {
      const brick = id === "breach",
        blocks = [],
        radius = 13 + k * 26;
      if (brick)
        for (let y = 0; y < 4 + Math.floor(8 * k); y++)
          for (let x = 0; x < 10; x++)
            blocks.push({ x: -180 + 40 * x, y: -189 + 21 * y, i: y });
      for (let j = 0; j < n; j++)
        add(
          -163 + (326 * (j + 0.5)) / n,
          brick ? 155 : rand() * 210 - 105,
          -Math.PI / 2 + (rand() - 0.5) * (brick ? 1.84 : 5),
          260 + rand() * 90,
          j,
        );
      let hits = 0;
      a.tick = () => {
        for (const p of balls) {
          if (a.win) break;
          const ox = p.x,
            oy = p.y;
          move(p);
          if (brick) {
            if (p.y < -211) {
              a.win = "Ball " + (p.i + 1) + " breaks out";
              break;
            }
            if (Math.abs(p.x) > 190 && p.u * p.x > 0) p.u *= -1;
            if (p.y > 190 && p.v > 0) p.v *= -1;
            for (let j = blocks.length - 1; j >= 0; j--) {
              const b = blocks[j],
                dx = p.x - b.x,
                dy = p.y - b.y;
              if (
                Math.hypot(
                  Math.max(0, Math.abs(dx) - 19),
                  Math.max(0, Math.abs(dy) - 9),
                ) > 10
              )
                continue;
              if (Math.abs(ox - b.x) >= 28) p.u = -p.u;
              else p.v = -p.v;
              p.x = ox;
              p.y = oy;
              blocks.splice(j, 1);
              hits++;
              ping(b.x, b.y, b.i);
              break;
            }
          } else {
            if (
              a.t >= 3 &&
              Math.hypot(200 - Math.abs(p.x), 200 - Math.abs(p.y)) < radius
            ) {
              a.win = "Ball " + (p.i + 1) + " takes the corner";
              break;
            }
            if (Math.abs(p.x) >= 190 || Math.abs(p.y) >= 190) hits++;
            wall(p, 190);
          }
        }
        a.stat =
          !brick && a.t < 3
            ? "Pockets open in " + Math.ceil(3 - a.t)
            : hits + (brick ? " bricks broken" : " rebounds");
        if (!a.win && a.t >= 40)
          a.win = brick ? "The wall held" : "No corner hit";
      };
      a.draw = () => {
        rim();
        if (brick) {
          box(-199, -206, 398, 9, "#090a11");
          for (const b of blocks) box(b.x - 19, b.y - 9, 38, 18, color(b.i));
        } else
          for (const x of [-200, 200])
            for (const y of [-200, 200]) {
              circle(c, x, y, radius, "#030508");
              arc(x, y, radius, a.t < 3 ? "#49526c" : color(2), 3);
            }
        balls.forEach((p) => marble(p));
      };
    }
    if (id === "last") {
      let gate = rand() * T,
        width = 0.08,
        live = n;
      for (let j = 0; j < n; j++)
        add(
          Math.cos((T * j) / n) * 83,
          Math.sin((T * j) / n) * 83,
          rand() * T,
          235 + rand() * 105,
          j,
        );
      a.tick = () => {
        gate += dt * 0.88;
        width = 0.065 + k * 0.17 + a.t * 0.017;
        for (const p of balls) {
          if (p.gone) continue;
          move(p);
          let r = Math.hypot(p.x, p.y);
          if (r > 194) {
            if (
              p.exiting ||
              Math.cos(Math.atan2(p.y, p.x) - gate) > Math.cos(width - 0.058)
            ) {
              p.exiting = true;
              if (r > 218) {
                p.gone = true;
                live--;
                ping(p.x, p.y, p.i);
                if (live === 1) {
                  a.win =
                    "Marble " +
                    (balls.find((q) => !q.gone).i + 1) +
                    " survives";
                  break;
                }
              }
            } else {
              const x = p.x / r,
                y = p.y / r,
                v = x * p.u + y * p.v;
              if (v > 0) {
                p.x = x * 194;
                p.y = y * 194;
                p.u -= 2 * v * x;
                p.v -= 2 * v * y;
              }
            }
          }
        }
        a.stat = live + " left";
        if (!a.win && a.t >= 45) a.win = live + " survivors";
      };
      a.draw = () => {
        for (let j = 0; j < 90; j++) {
          let start = gate + width + (j * (T - 2 * width)) / 90;
          arc(
            0,
            0,
            206,
            K.color(s.palette, j * 4),
            6,
            start,
            start + (T - 2 * width) / 90 + 0.002,
          );
        }
        balls.filter((p) => !p.gone).forEach((p) => marble(p, 9));
      };
    }
    if (id === "wells") {
      const suns = [
          { x: -110, y: 0, i: 0 },
          { x: 110, y: 0, i: 1 },
        ],
        score = [0, 0];
      for (let j = 0; j < n; j++) {
        let q = rand() * T;
        add(184 * Math.cos(q), 184 * Math.sin(q), q + 1.6, 55 + rand() * 96, j);
      }
      a.tick = () => {
        for (const p of suns) {
          const q = a.t * 0.4 + Math.PI * p.i;
          p.x = Math.cos(q) * 102;
          p.y = Math.sin(q) * 102;
        }
        for (let p of balls)
          if (!p.gone) {
            for (let b of suns) {
              const dx = b.x - p.x,
                dy = b.y - p.y,
                r = Math.hypot(dx, dy);
              if (r < 24 + score[b.i] * 0.65) {
                score[b.i]++;
                p.gone = true;
                ping(p.x, p.y, b.i);
                break;
              }
              let f = (dt * (430000 + 1300000 * k)) / Math.pow(r + 9, 3);
              p.u += f * dx;
              p.v += f * dy;
            }
            move(p);
            let r = Math.hypot(p.x, p.y);
            if (r > 209) {
              let x = p.x / r,
                y = p.y / r,
                v = x * p.u + y * p.v;
              if (v > 0) {
                p.u -= 1.9 * v * x;
                p.v -= 1.9 * v * y;
              }
            }
          }
        a.stat = "Sun 1   " + score[0] + "    ·    " + score[1] + "   Sun 2";
        if (score[0] + score[1] === n || a.t >= 24)
          a.win = versus(...score, "Sun");
      };
      a.draw = () => {
        arc(0, 0, 210, "#34405c");
        arc(0, 0, 102, "#243049");
        balls.filter((p) => !p.gone).forEach((p) => marble(p, 4, false));
        for (const p of suns) {
          let r = 21 + score[p.i] * 0.65;
          arc(p.x, p.y, r + 6, color(p.i));
          marble(p, r);
        }
      };
    }
    if (id === "maze") {
      const size = 9 + 2 * Math.floor(5 * k),
        w = 408 / size,
        mid = Math.floor((size * size) / 2);
      const cells = Array.from({ length: size * size }, (_, j) => ({
        x: ((j % size) - size / 2 + 0.5) * w,
        y: (Math.floor(j / size) - size / 2 + 0.5) * w,
        j,
        neighbors: [],
      }));
      const stack = [cells[mid]];
      cells[mid].via = null;
      while (stack.length) {
        const b = stack.at(-1),
          choices = [1, -1, size, -size]
            .map((o) => cells[b.j + o])
            .filter(
              (q) => q && q.via === undefined && Math.abs(q.x - b.x) < w * 1.1,
            );
        if (!choices.length) {
          stack.pop();
          continue;
        }
        const q = choices[Math.floor(rand() * choices.length)];
        q.via = b;
        b.neighbors.push(q);
        stack.push(q);
      }
      for (let j = 0; j < 2; j++) {
        const p = add(0, 0, 0, 0, j);
        p.path = [];
        let q = cells[j ? cells.length - 1 : 0];
        while (q) {
          p.path.push(q);
          q = q.via;
        }
        p.speed = 4.5 + rand() * 2;
        p.x = p.path[0].x;
        p.y = p.path[0].y;
      }
      a.tick = () => {
        for (const p of balls) {
          let d = a.t * p.speed,
            j = Math.floor(d),
            q = p.path[j],
            b = p.path[j + 1];
          if (!b) {
            p.x = p.y = 0;
            a.win = "Runner " + (p.i + 1) + " wins";
            break;
          }
          p.x = q.x + (b.x - q.x) * (d - j);
          p.y = q.y + (b.y - q.y) * (d - j);
          if (j !== p.j) {
            p.j = j;
            hit(j % 6);
          }
        }
        a.stat = "Race to the center";
      };
      a.draw = () => {
        box(-209, -209, 418, 418, "#44556e");
        for (const p of cells) {
          box(p.x - w * 0.42, p.y - w * 0.42, w * 0.84, w * 0.84, "#090e1c", 1);
          if (p.via) line(p.x, p.y, p.via.x, p.via.y, "#090e1c", w * 0.84);
        }
        circle(c, 0, 0, w * 0.35, color(2));
        for (const p of balls) {
          if (s.trails)
            for (let j = 1; j <= p.j; j++) {
              const b = p.path[j],
                q = p.path[j - 1];
              line(b.x, b.y, q.x, q.y, color(p.i), 2);
            }
          marble(p, w * 0.36);
        }
      };
    }
    const advance = a.tick,
      paint = a.draw;
    a.tick = () => {
      a.t += dt;
      advance();
      while (fx.length && a.t - fx[0].start >= 0.26) fx.shift();
      if (s.trails)
        for (const p of balls)
          if (!p.gone) {
            p.history.push([p.x, p.y]);
            if (p.history.length > 23) p.history.shift();
          }
    };
    a.draw = (ctx) => {
      c = ctx;
      c.save();
      let w = c.canvas.width,
        h = c.canvas.height,
        scale = Math.min(w, h) / 540;
      c.fillStyle = "#070b15";
      c.fillRect(0, 0, w, h);
      c.translate(w / 2, h / 2);
      c.scale(scale, scale);
      c.textAlign = "center";
      c.textBaseline = "middle";
      paint();
      for (const f of fx) {
        let t = (a.t - f.start) / 0.26;
        c.globalAlpha = Math.max(0, 1 - t);
        arc(f.x, f.y, 5 + t * 21, color(f.i), 2);
      }
      c.restore();
    };
    return a;
  }
  const cache = new Map();
  class Clip {
    constructor(input, hit = () => {}) {
      const s = (this.s = K.normalize(input)),
        f = s.family;
      this.t = 0;
      this.clock = 0;
      this.steps = 0;
      this.hit = hit;
      this.seconds = Number(input.duration) || 8;
      if (!challenges.includes(f)) {
        this.lab = new Studio(s, hit);
        return;
      }
      const key = JSON.stringify([
        f,
        s.seed,
        s.count,
        s.gravity,
        s.energy,
        s.complexity,
        s.variant,
        s.track,
      ]);
      let steps = cache.get(key);
      if (!steps) {
        const a = makeRound(s, () => {});
        steps = 0;
        while (!a.win && steps < 8500) {
          tick(a, s);
          steps++;
        }
        if (cache.size > 48) cache.delete(cache.keys().next().value);
        cache.set(key, steps);
      }
      this.total = steps;
      this.tail = f === "split" ? 2 : 1.5;
      if (input.duration === "end")
        this.seconds = Math.ceil(
          ((steps / 120) * 90) / Math.max(50, s.energy) + this.tail,
        );
      this.active = Math.round((this.seconds - this.tail) * 120);
      this.a = makeRound(s, hit);
    }
    step(dt) {
      if (this.finished) return;
      this.clock++;
      this.t = this.clock / 120;
      if (this.lab) this.lab.step(dt);
      else {
        const n = Math.min(
          this.total,
          Math.floor((this.total * this.clock) / this.active),
        );
        while (this.steps < n) {
          tick(this.a, this.s);
          this.steps++;
        }
        if (this.clock === this.active) this.hit(5);
      }
      this.finished = this.clock >= this.seconds * 120;
    }
    draw(c, w, h, clear) {
      const s = this.s,
        a = this.a,
        f = s.family,
        d = Math.min(w, h);
      if (this.lab) {
        this.lab.s.caption = s.caption;
        this.lab.s.stats = s.stats;
        this.lab.draw(c, w, h, clear);
        return;
      }
      const done = this.clock >= this.active,
        age = (this.clock - this.active) / 120;
      if (f === "split" && done) {
        c.fillStyle = "#090a11";
        c.fillRect(0, 0, w, h);
        c.save();
        c.translate(w / 2, h / 2);
        c.scale(d / 530, d / 530);
        c.globalAlpha = Math.max(0, 1 - age * 0.53);
        for (let j = 0; j < a.b.length; j++) {
          const p = a.b[j],
            angle = Math.atan2(p.y, p.x),
            speed = (130 + (j % 17) * 23) * age;
          circle(
            c,
            p.x + speed * Math.cos(angle),
            p.y + speed * Math.sin(angle),
            Math.max(1, 16 - age * 10),
            a.colors[p.k],
          );
        }
        for (let j = 0; j < 48; j++) {
          const q = (j * T) / 48 + Math.sin(j) * age * 0.13;
          c.strokeStyle = a.colors[j % 6];
          c.lineWidth = 4;
          c.beginPath();
          c.arc(0, 0, 218 + age * (85 + (j % 7) * 28), q, q + 0.106);
          c.stroke();
        }
        c.restore();
      } else if (a.tick) {
        a.draw(c);
      } else if (a instanceof Run) {
        a.draw(c);
      } else {
        a.s.stats = false;
        a.s.caption = "";
        a.draw(c, w, h, clear);
        if (f === "bounce" || f === "race") {
          c.save();
          c.translate(w / 2, h / 2);
          c.scale(d / 720, d / 720);
          c.fillStyle = "#081013";
          c.textAlign = "center";
          c.textBaseline = "middle";
          for (const p of a.b) {
            c.font = "bold " + Math.min(44, p.r * 1.2) + "px Arial";
            c.fillText(p.id + 1, p.x, p.y);
          }
          c.restore();
        }
      }
      c.save();
      c.textAlign = "center";
      c.textBaseline = "middle";
      const label = (txt, y, size, col = "white") => {
        c.font = "bold " + size + "px Arial";
        const width = Math.min(w * 0.96, c.measureText(txt).width + size * 1.3);
        c.fillStyle = "#090b12ef";
        c.beginPath();
        c.roundRect(
          (w - width) / 2,
          y - size * 0.85,
          width,
          size * 1.7,
          size * 0.4,
        );
        c.fill();
        c.fillStyle = col;
        c.fillText(txt, w / 2, y, width - size * 0.65);
      };
      const top = h / 2 - d * 0.455;
      const hook = {
        turf: "Who takes the grid?",
        last: "Who stays in?",
        stack: "Can it reach 16?",
        breach: "Which ball escapes?",
        maze: "Who finds the center?",
        pocket: "Who gets the corner?",
        wells: "Which sun takes more?",
        relay: "Will every beacon light?",
        stars: "Can they reach level 6?",
        gate: "Who escapes first?",
        ring: "Can they break all six?",
        peel: "How many hits to clear it?",
        split: "Every bounce makes a twin",
        bounce: "Who grows fastest?",
        race: "Pick a marble",
        merge: "Can they merge ten times?",
      };
      if (s.caption || h > d * 1.38)
        label(s.caption || hook[f], h > d * 1.38 ? top * 0.43 : top, d * 0.044);
      if (s.stats) {
        const stat = a.tick
          ? a.stat
          : {
              stars: "Level " + (a.level + 1) + " / 6   ·   " + a.n + " drops",
              split: a.b.length + " / " + a.limit + " balls",
              gate: a.score + " bounces",
              ring: a.cleared + " / 6 rings",
              peel:
                Math.max(0, 2080 - a.score * a.cut) +
                " left  ·  " +
                a.score +
                " hits",
              merge: a.merges + " / 10 merges",
              race: a.b.length + " racers",
              bounce: a.score + " bounces",
            }[f];
        label(stat, h / 2 + d * 0.455, d * 0.036);
      }
      if (done) label(a.win || "Finished", h / 2, d * 0.061, "#d1fa67");
      c.restore();
    }
  }
  K.Simulation = Clip;
})();
