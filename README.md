# Overture Studio

Animated websites for local businesses. Static site, no build step. Start with HANDOFF.md.

The design library is at `/`; the Overture storefront and project form are at `/studio/`.

## Add a sample

1. Put the sample at `work/<slug>/index.html`, with its local assets next to it.
2. Add one entry to `library/samples.json`: a unique `id` matching the slug, a display `name`, a `niche`, a business `group`, a design `genre`, and `tags` for style and palette. Use the facet values in `library/library.js`. Only add `path` if the sample isn't at `/work/<slug>/`.
3. Serve the repository with `python -m http.server 8765`, then with Python Playwright, Chrome and ImageMagick installed run `python qa/add_sample.py <slug>`. Commit the generated `assets/work-<slug>.webp` with the entry.
4. Open `/#sample-<slug>` to check the preview directly, or run `python qa/check_library.py` to check the library controls.
