"""Exercise each kit effect and its static fallback. Serve the repo on port 8765 first."""

from playwright.sync_api import sync_playwright


TARGETS = {
    "bufferfield": {
        "scramble": ("[data-scramble]", "[data-scramble] > span > [aria-hidden=true]"),
        "perspective": (None, '[data-perspective][style*="transform"]'),
    },
    "puddle-club": {
        "trail": (None, "[data-cursor-trail] > span[aria-hidden=true]"),
        "mask": ("[data-mask]", '[data-mask][style*="clip-path"]'),
        "velocity": ("[data-marquee-velocity]", '[data-marquee-velocity] > p[style*="transform"]'),
    },
    "relaydesk": {"stack": (None, '[data-stack-card][style*="transform"]')},
    "harbor-tails": {"blob": (None, '[data-blob][style*="border-radius"]')},
    "currentline": {"magnetic": (None, '[data-magnetic][style*="transform"]')},
}


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for motion in ("no-preference", "reduce"):
        for slug, checks in TARGETS.items():
            page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion=motion)
            page.goto(f"http://127.0.0.1:8765/work/{slug}/", wait_until="networkidle")
            page.locator("html.kit-ready" if motion == "no-preference" else "html.kit-static").wait_for()
            for effect, (target, selector) in checks.items():
                if effect == "trail":
                    page.mouse.move(125, 315)
                    page.mouse.move(333, 410, steps=6)
                elif effect == "magnetic":
                    box = page.locator("[data-magnetic]").bounding_box()
                    page.mouse.move(box["x"] + 9, box["y"] + 10)
                elif target:
                    page.locator(target).evaluate(
                        "el => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * .55)")
                state = page.locator(selector).first
                if motion == "no-preference":
                    state.wait_for(state="attached", timeout=2600)
                else:
                    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
                    assert state.count() == 0, (motion, slug, effect)
                print(f"{slug} {effect} {motion}: OK")
            page.close()
