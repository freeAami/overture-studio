"""Capture the Kiln page and its liftable layers at 2×."""

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:8765")
args = parser.parse_args()
art = ROOT / "art"
art.mkdir(exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=2, reduced_motion="reduce")
    response = page.goto(args.base.rstrip("/") + "/work/kiln/", wait_until="networkidle")
    if not response or not response.ok:
        raise RuntimeError("Could not load the Kiln sample")
    page.evaluate("""async () => {
      document.querySelectorAll('img').forEach(img => img.loading = 'eager');
      window.scrollTo(0, document.documentElement.scrollHeight);
      await Promise.all([...document.images].map(img => img.decode()));
      await document.fonts.ready;
      window.scrollTo(0, 0);
    }""")
    page.add_style_tag(content=".demo-bar{display:none!important}")
    dimensions = page.evaluate("""() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
      heroHeight: Math.ceil(document.querySelector('.hero').getBoundingClientRect().bottom),
      layers: [...document.querySelectorAll('[data-layer]')].map(el => {
        const r = el.getBoundingClientRect();
        const x = Math.max(0, Math.floor(r.left) - 28), y = Math.max(0, Math.floor(r.top) - 28);
        return {
          id: el.dataset.layer, x, y,
          width: Math.min(innerWidth, Math.ceil(r.right) + 28) - x,
          height: Math.min(document.documentElement.scrollHeight, Math.ceil(r.bottom) + 28) - y,
          cx: r.left + r.width / 2, cy: r.top + r.height / 2, faceHeight: r.height
        };
      })
    })""")
    rect = dict(x=0, y=0, width=dimensions["width"], height=dimensions["heroHeight"])
    page.screenshot(path=art / "hero.png", clip=rect, full_page=True)
    layer_css = page.add_style_tag(content="[data-layer],[data-layer] *{visibility:hidden!important}")
    page.screenshot(path=art / "page.png", full_page=True)
    layer_css.evaluate("el => el.remove()")
    page.add_style_tag(content="""
      html,body{background:transparent!important}
      body *{visibility:hidden!important}
      [data-capture],[data-capture] *{visibility:visible!important}
      [data-capture] [data-layer],[data-capture] [data-layer] *{visibility:hidden!important}
    """)
    for layer in dimensions["layers"]:
        element = page.locator(f'[data-layer="{layer["id"]}"]')
        element.evaluate("el => el.setAttribute('data-capture', '')")
        region = {key: layer[key] for key in ("x", "y", "width", "height")}
        page.screenshot(path=art / (layer["id"] + ".png"), clip=region, full_page=True, omit_background=True)
        element.evaluate("el => el.removeAttribute('data-capture')")
    (art / "layout.json").write_text(json.dumps(dimensions, indent=2) + "\n")
    print(f'Captured {dimensions["width"]}×{dimensions["height"]} CSS pixels at 2× and {len(dimensions["layers"])} isolated layers')
