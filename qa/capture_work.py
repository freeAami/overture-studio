"""Capture storefront previews with Playwright and ImageMagick. Serve the repo on port 8765 first."""

from base64 import b64encode
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent.parent
DEMOS = (
    "ironside", "lume", "keystone", "clearline", "forge", "harlow",
    "outfitter", "travel", "planetarium", "arcade", "bags", "streetwear", "hotel", "florist",
    "artschool", "rentals", "tattoo", "cocktail",
)
SIZE = {"width": 1440, "height": 900}

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    preview = browser.new_page(viewport=SIZE, reduced_motion="reduce")
    frame = browser.new_page(viewport=SIZE)
    for slug in sys.argv[1:] or DEMOS:
        if slug not in DEMOS:
            raise ValueError(f"Unknown demo: {slug}")
        response = preview.goto(f"http://127.0.0.1:8765/work/{slug}/", wait_until="networkidle")
        if not response or not response.ok:
            raise RuntimeError(f"Could not load the {slug} demo")
        preview.evaluate("document.fonts.ready")
        source = b64encode(preview.screenshot()).decode("ascii")
        frame.set_content(f"""
          <style>
            *{{box-sizing:border-box}}body{{margin:0;background:#211b20;color:#f3f1ee;font:15px system-ui,sans-serif}}
            header{{height:36px;position:relative;display:flex;align-items:center;justify-content:center}}
            .dots{{position:absolute;left:15px;display:flex;gap:7px}}
            i{{width:9px;height:9px;border-radius:50%;background:#bb929b}}
            i:nth-child(2){{background:#ffb23f}}i:nth-child(3){{background:#a8a5a3}}
            span{{background:#3e353a;border-radius:5px;padding:2px 40px}}
            img{{display:block;width:100%;height:864px;object-fit:contain}}
          </style>
          <header><div class="dots"><i></i><i></i><i></i></div><span>/work/{slug}/</span></header>
          <img src="data:image/png;base64,{source}" alt="">
        """)
        frame.evaluate("document.images[0].decode()")
        path = ROOT / "assets" / f"work-{slug}.webp"
        subprocess.run(["convert", "png:-", "-strip", "-define", "webp:method=6", "-quality", "84", str(path)],
                       input=frame.screenshot(), check=True)
        print(f"{path.name}: 1440×900, {path.stat().st_size // 1024} KiB")
