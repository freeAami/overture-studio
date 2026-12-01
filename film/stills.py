"""Render the seven review frames and a labeled contact sheet; does not render video."""

import argparse
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
TIMES = (0, 1.6, 2.5, 5, 6.5, 9.3, 11)
parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:8765")
parser.add_argument("--software", action="store_true", help="Use ANGLE SwiftShader on Linux")
args = parser.parse_args()
output = ROOT / "output"
output.mkdir(exist_ok=True)
flags = ["--no-sandbox"]
if args.software:
    flags += ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/google-chrome", args=flags)
    page = browser.new_page(viewport={"width": 1440, "height": 1152}, device_scale_factor=1)
    problems = []
    page.on("pageerror", lambda error: problems.append(str(error)))
    page.on("console", lambda event: problems.append(event.text) if event.type == "error" else None)
    page.goto(args.base.rstrip("/") + "/film/?stills", wait_until="networkidle")
    page.wait_for_function("window.filmReady === true || document.querySelector('[role=status]').textContent !== 'Loading the Kiln fly-over…'")
    assert page.evaluate("window.filmReady === true"), page.locator("[role=status]").text_content()
    frames = []
    for time in TIMES:
        page.evaluate("""async t => {
          window.seek(t);
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
        }""", time)
        path = output / f"kiln-{time:05.2f}s.png"
        page.locator(".screen").screenshot(path=path)
        frames.extend(("-label", f"{time:g} s", str(path)))
        print(f"{time:>4g} s → {path.name} (1440×1152)", flush=True)
    assert not problems, problems
    print("WebGL2: seven deterministic seeks, no browser errors")

subprocess.run(["montage", "-background", "#fdfdfd", "-fill", "#243c2d", "-font", "DejaVu-Sans",
                *frames, "-tile", "4x2", "-geometry", "360x288+10+10",
                str(output / "kiln-contact-sheet.png")], check=True)
print("Contact sheet → kiln-contact-sheet.png")
