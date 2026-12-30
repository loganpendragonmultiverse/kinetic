const { chromium } = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const http = require("node:http");

const assets = new Map();
for (const file of fs.readdirSync("site")) {
  const mime = {
    js: "text/javascript",
    css: "text/css",
    html: "text/html",
    svg: "image/svg+xml",
  }[file.split(".").pop()];
  if (mime)
    assets.set("/kinetic/" + file, {
      mime,
      bytes: fs.readFileSync("site/" + file),
    });
}
assets.set("/kinetic/", assets.get("/kinetic/index.html"));
const server = http.createServer((req, res) => {
  const asset = assets.get(req.url);
  if (!asset) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("Content-Type", asset.mime);
  res.end(asset.bytes);
});
async function run() {
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage();
    const errors = [];
    const origin = "http://127.0.0.1:" + server.address().port;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (res) => {
      if (res.status() >= 400 || !res.url().startsWith(origin))
        errors.push(res.url());
    });
    await page.goto(origin + "/kinetic/");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.setInputFiles("#load", {
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page.waitForFunction(() =>
      /not a Kinetic recipe/i.test(
        document.querySelector("#exportStatus").textContent,
      ),
    );
    await page.setInputFiles("#load", "examples/gate-rush.json");
    await page.waitForFunction(
      () => document.querySelector("#title").textContent === "Gate Rush",
    );
    assert.equal(await page.inputValue("#seed"), "4821");
    assert.equal(await page.inputValue("#format"), "9:16");
    await page.selectOption("#ringNumber", "2");
    await page.locator("#ringAngle").fill("60");
    await page.click("#trials");
    await page.waitForFunction(
      () => document.querySelector("#trialResult").options.length === 10,
    );
    assert.equal(
      await page.evaluate(() => window.KineticStudio.settings().track.length),
      6,
    );
    await page.selectOption("#trialResult", "3");
    await page.click("#useSeed");
    assert.equal(await page.inputValue("#seed"), "4824");
    await page.click("#play");
    await page.waitForFunction(() => window.KineticStudio.getState().time > 0);
    await page.click("#restart");
    await page.selectOption("#duration", "15");
    await page.selectOption("#encoder", "avi");
    await page.check("#vertical");
    await page.click("#enqueue");
    await page.click("#batch");
    await page.waitForFunction(
      () =>
        document.querySelector("#results article") ||
        /error|failed/i.test(
          document.querySelector("#exportStatus").textContent,
        ),
      null,
      { timeout: 60000 },
    );
    console.log(await page.innerText("#exportStatus"));
    assert.match(await page.innerText("#results"), /AVI|Motion JPEG/i);
    assert.match(await page.innerText("#results"), /k21-gate-4824-/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
server.listen(0, "127.0.0.1", () =>
  run()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => server.close()),
);
