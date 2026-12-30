# Kinetic Motion Studio

Pick a racer before the first gate opens. Can it get through all six rings before the others? Kinetic lets clip makers run short animated challenges, replay a finish and download the video right in a browser.

[Open the studio](https://loganpendragonmultiverse.github.io/kinetic/) · [Download v2.1.0](https://github.com/loganpendragonmultiverse/kinetic/releases/tag/v2.1.0) · [Release notes](CHANGELOG.md)

## Design and compare Gate Rush tracks

Open Gate Rush and drag the six openings or adjust the selected gate with the keyboard. A custom layout fixes starting angles across seeds. Restore the seeded track to vary them again. Run 10, 25 or 100 consecutive seeds, compare wins by starting position, and load any result. An unfinished run reached the 8,500-step cap. Unequal win counts in a sample are a starting point for investigation.

Queue up to three recipes with their own encoder and frame settings. The vertical option overrides only the queued copy. Keep this tab visible. Cancellation or failure leaves the unfinished jobs in the queue. Download each completed clip before leaving. Pair it with its exported recipe by the k21 replay ID (engine generation, challenge, seed and settings fingerprint).

## Quick start

1. Choose **Gate Rush** under Challenges. Pick a number, then press **Play**. Space pauses the preview and R restarts it.
2. Set the frame to **Vertical**, choose **15 seconds** and add a short caption. Try **New variation** for another finish.
3. Choose **Generate video**. Keep the tab open until the download appears. Save the video and its recipe before leaving the page.

Try [the example recipe](examples/gate-rush.json) with **Load recipe** to repeat a race with seed 4821. Save the raw JSON file first.

## Features

- Race marbles, break rings or merge stars in 16 challenges with a finish.
- Explore 10 motion experiments and three classic backgrounds.
- Repeat a run with a seed and settings, or save the setup as a small JSON file.
- Fit the action to a square, portrait, vertical or wide frame. Add a caption or hide the statistics.
- Export MP4 where supported, use Automatic for a browser-selected recording format, or choose silent Motion JPEG AVI for short clips.

## Installation

Use the hosted studio or unzip the web download. From the folder containing index.html, run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000/ in your browser. In a source checkout, run the command inside `site/`. No build or account is required.

## Privacy and platforms

The studio draws and encodes locally. It has no analytics, upload service or external scripts. The host receives ordinary web requests. A saved recipe includes your caption and settings. Review it before sharing. Sharing a clip uses your chosen destination.

Use a current Chromium browser with Canvas 2D on a desktop. HTTPS or localhost is recommended for WebCodecs. Hardware, browser and codec support affect export options.

## Limitations

Choose from the built-in simulations. There is no freeform physics editor or timeline. These are animated illustrations and make no claim to physical accuracy. Keep the same version and recipe for repeat runs. Rendered bytes can vary by device.

AVI is silent and limited to 15 seconds at 360p and 12 fps. MP4 needs a compatible encoder. Long clips can use considerable memory. Save downloads before closing the tab. The studio retains up to three recent results in memory.

## Maintenance and contributions

This is the standalone open-source edition of the former Forge Lab. Maintenance is occasional. Issues and focused pull requests are welcome, with no promised release schedule. See [contributing](CONTRIBUTING.md), [development](DEVELOPMENT.md) and [tests](TESTING.md).

## License

[MIT](LICENSE). The bundled mp4-muxer 5.2.2 browser build retains [Vanilagy's MIT notice](site/mp4-muxer-LICENSE.txt).
