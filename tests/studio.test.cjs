const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
global.window = globalThis;
for (const name of ["engine", "generators", "motion", "avi"])
  require("../site/" + name + ".js");
const K = window.Kinetic;
const base = require("../examples/gate-rush.json");
const families = ["challenges", "lab", "archive"].flatMap((x) => K.groups[x]);
test("library exposes 16 challenges, 10 experiments and 3 backgrounds", () => {
  assert.deepEqual(
    ["challenges", "lab", "archive"].map((x) => K.groups[x].length),
    [16, 10, 3],
  );
  assert.equal(new Set(families).size, 29);
});
for (const family of families)
  test(family + " advances to the requested end and stops", () => {
    const run = new K.Simulation({ ...base, family, duration: "4" });
    for (let i = 0; i < 480; i++) run.step(1 / 120);
    assert.equal(run.finished, true);
    run.step(1 / 120);
    assert.equal(run.t, 4);
    if (run.a) assert.equal(run.steps, run.total);
  });
test("changing clip length preserves the winner and simulation steps", () => {
  function play(duration) {
    const clip = new K.Simulation({ ...base, duration });
    while (!clip.finished) clip.step(1 / 120);
    assert.ok(clip.a.win);
    return [clip.steps, clip.a.win];
  }
  assert.deepEqual(play("end"), play("15"));
});
test("invalid inputs normalize to safe controls", () => {
  const s = K.normalize({
    family: "__proto__",
    gravity: 200,
    seed: -32,
    energy: 0,
  });
  assert.equal(s.family, "ring");
  assert.equal(s.gravity, 100);
  assert.equal(s.seed, 0);
  assert.equal(s.energy, 20);
});
test("muxer matches the licensed upstream 5.2.2 browser build", () => {
  assert.equal(
    require("node:crypto")
      .createHash("sha256")
      .update(fs.readFileSync("site/mp4-muxer-v5.2.2.js"))
      .digest("hex"),
    "cc4d30bd20b9ffe0b15f59cf0de3e1930626ccd46a5146e36e4d619d7fecf63d",
  );
});
