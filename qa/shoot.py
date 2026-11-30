"""QA harness: serve . and capture pages.
usage: python3 shoot.py <path> <outprefix> [--mobile] [--motion] [--hero-only]
--motion: real motion (scrolls through page to fire triggers), else reduced-motion static render.
Prints console errors."""
import sys, subprocess, time, os, socket
from playwright.sync_api import sync_playwright

def port_open(p):
    s = socket.socket(); r = s.connect_ex(("127.0.0.1", p)); s.close(); return r == 0

PORT = 8765
if not port_open(PORT):
    subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "-d", "."], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(30):
        if port_open(PORT): break
        time.sleep(0.2)

path, out = sys.argv[1], sys.argv[2]
mobile = "--mobile" in sys.argv
motion = "--motion" in sys.argv
hero = "--hero-only" in sys.argv
vw, vh = (390, 844) if mobile else (1440, 900)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=1, reduced_motion="no-preference" if motion else "reduce", is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
    pg.on("response", lambda r: errs.append(f"HTTP {r.status}: {r.url}") if r.status >= 400 else None)
    pg.goto(f"http://127.0.0.1:{PORT}{path}", wait_until="networkidle")
    pg.wait_for_timeout(2600 if motion else 600)
    if hero:
        pg.screenshot(path=f"{out}.png")
    elif motion:
        h = pg.evaluate("document.documentElement.scrollHeight")
        y = 0; i = 0
        while y < h:
            pg.screenshot(path=f"{out}-{i:02d}.png"); i += 1
            pg.mouse.wheel(0, vh * 0.9); pg.wait_for_timeout(1400)
            y += vh * 0.9; h = pg.evaluate("document.documentElement.scrollHeight")
            if i > 30: break
    else:
        pg.screenshot(path=f"{out}.png", full_page=True)
    print("\n".join(errs) or "no console errors")
    b.close()
