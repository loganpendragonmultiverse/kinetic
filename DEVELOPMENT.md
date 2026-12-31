# Developing Kinetic

The runtime consists of static files in `site/`. Start a loopback server there or serve the directory below a path prefix. Keep all assets relative. Use Node 24, npm and Python 3.11 or newer for development.

## Simulation and export

The engine installs the Kinetic namespace. Generators extend its simulation class. Motion registers the final library and maps a fixed 120 Hz step to a clip. Challenge runs count steps to the outcome before pacing the replay. Keep seed, normalization and step order stable when editing a generator. The studio owns controls, temporary blob URLs and export cancellation.

Load the AVI helper, the unmodified mp4-muxer browser bundle and MP4 adapter before using the studio. Keep the upstream notice and verify the bundle against the matching npm tarball on upgrades. No runtime dependencies are fetched.

## Custom tracks

Keep the six starting angles in both the recipe and the simulation cache key. The k22 identifier fingerprints the recipe and export settings. Test that custom gates use the same collision model in the preview, fairness report and exported clip.

## Release

Update package.json, the studio footer, README and changelog together. Run the checks in TESTING.md. Merge by reviewed squash after required checks, then tag the resulting commit. Verify the tagged web archive and SHA256SUMS. The main branch publishes only site/ to GitHub Pages. Never include deployment credentials or private analytics configuration.
