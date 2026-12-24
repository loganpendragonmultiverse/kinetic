# Checking the studio

Run these commands from the project root on Linux with Node 24 and Python 3.11 or newer.

```sh
npm ci
npm run check
npm test
npx playwright install --with-deps chromium
npm run browser
npm run build
(cd dist && sha256sum -c SHA256SUMS)
```

Unit checks advance every generator, compare Gate Rush finishes, exercise input bounds and verify the bundled muxer. The Chromium test serves a subdirectory, checks narrow and wide layouts, rejects invalid JSON, loads a known race and renders a silent AVI.

For a manual codec check, load the example, play the preview and export a 15-second MP4. Check the dimensions and winner. Try cancelling a second render and making a new variation. Confirm a saved recipe reopens in a fresh tab. Test actual phones separately before making device-specific claims.
