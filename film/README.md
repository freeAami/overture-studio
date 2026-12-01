# Kiln Coffee Roasters fly-over

This is the review-stage, 14.5-second WebGL2 preview. It does not render or include an MP4 or audio.

From the repository root, with Python Playwright, Chrome and ImageMagick installed:

1. Start `python -m http.server 8765`.
2. Run `python film/capture.py`. It captures Kiln at 1440 CSS pixels and 2× pixel density, isolating its `data-layer` elements into `film/art/`. Add `--base https://overture-library.netlify.app` to capture the production sample instead.
3. Open `http://127.0.0.1:8765/film/` for playback, or use the slider to inspect any time. With `?stills` the controls disappear; the page exposes `window.filmReady` and `window.seek(seconds)`.
4. Run `python film/stills.py --software` on Linux when no hardware GPU is available. It renders the seven requested frames and labeled sheet in `film/output/`. Skip `--software` on a hardware-accelerated browser.

The flight integrates one acceleration/cruise/deceleration curve. Its cruise speed is fitted to Kiln’s captured page length so it meets the footer on cue. The opening camera backs off to keep the real mockup in frame at the requested tilt and focal length. The source art and review stills are generated rather than checked in. Capture again and review the timing if the Kiln page layout changes.
