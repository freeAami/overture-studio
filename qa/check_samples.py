"""Check new sample routes, assets, navigation, and layout. Serve the repo on port 8765 first."""

import sys

from playwright.sync_api import sync_playwright


def check(browser, slug, width, height, motion):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion=motion,
                            is_mobile=width == 390, has_touch=width == 390)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("response", lambda res: errors.append(f"HTTP {res.status}: {res.url}") if res.status >= 400 else None)
    page.goto(f"http://127.0.0.1:8765/work/{slug}/", wait_until="networkidle")
    assert page.get_by_role("heading", level=1).count() == 1
    assert page.locator('meta[name="robots"]').get_attribute("content") == "noindex"
    assert page.locator(".demo-bar").get_attribute("href") == "/studio/#work"
    assert "fictional" in page.locator("footer").inner_text().lower()
    page.keyboard.press("Tab")
    assert page.locator(".skip").evaluate("el => el === document.activeElement")
    page.keyboard.press("Enter")
    assert page.locator("#main").evaluate("el => el === document.activeElement")
    for link in page.locator("nav a").all():
        link.click()
        assert page.locator(link.get_attribute("href")).count() == 1
    for img in page.locator("main img").all():
        img.scroll_into_view_if_needed()
        page.wait_for_function("el => el.complete && el.naturalWidth > 0", arg=img.element_handle())
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "horizontal overflow"
    assert not errors, errors
    if motion == "reduce":
        assert page.get_by_role("heading", level=1).is_visible()
    print(f"{slug:23} {width}×{height} {motion:13} no overflow/errors; images and navigation OK", flush=True)
    page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for slug in sys.argv[1:]:
        for width, height in ((1440, 900), (390, 844)):
            for motion in ("no-preference", "reduce"):
                try:
                    check(browser, slug, width, height, motion)
                except AssertionError as error:
                    raise AssertionError(f"{slug} {width}×{height} {motion}: {error}") from error
