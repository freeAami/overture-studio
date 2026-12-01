"""Verify the gallery, live preview, and keyboard behavior at both site breakpoints."""

import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:8765"
SAMPLES = json.loads((Path(__file__).resolve().parent.parent / "library/samples.json").read_text())

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for w, h in ((1440, 900), (390, 844)):
        for motion in ("no-preference", "reduce"):
            page = browser.new_page(viewport={"width": w, "height": h}, reduced_motion=motion,
                                    is_mobile=w == 390, has_touch=w == 390)
            problems = []
            page.on("pageerror", lambda err: problems.append(str(err)))
            page.on("console", lambda msg: problems.append(msg.text) if msg.type == "error" else None)
            page.on("response", lambda res: problems.append(f"HTTP {res.status} {res.url}") if res.status >= 400 else None)
            page.goto(BASE, wait_until="networkidle")
            cards = page.locator(".sample")
            assert cards.count() == len(SAMPLES)
            assert page.evaluate("document.documentElement.scrollWidth === innerWidth && innerWidth === " + str(w))
            for card in cards.all():
                card.scroll_into_view_if_needed()
                page.wait_for_function("img => img.complete && img.naturalWidth === 1440",
                                       arg=card.locator("img").element_handle())
            search = page.get_by_role("searchbox", name="Search designs")
            page.get_by_role("button", name="Places").click()
            search.fill("rust")
            assert cards.count() == 1
            assert cards.first.get_by_role("heading").inner_text() == "Gatehouse Travel"
            search.fill("unlisted design")
            assert "No designs match" in page.get_by_role("status").text_content()
            search.fill("")
            page.get_by_role("button", name="All designs").click()
            card = cards.first
            card.focus()
            page.keyboard.press("Enter")
            modal = page.get_by_role("dialog")
            assert modal.is_visible()
            assert page.url.endswith("#sample-" + SAMPLES[0]["id"])
            assert modal.get_by_role("button", name="Close").evaluate("el => el === document.activeElement")
            page.keyboard.press("Shift+Tab")
            assert modal.get_by_role("link", name="Open in new tab").evaluate("el => el === document.activeElement")
            modal.get_by_role("button", name="Mobile").click()
            frame = page.frame_locator("iframe")
            frame.get_by_role("heading", level=1).wait_for()
            expect(modal.locator("iframe")).to_have_css("width", "390px")
            assert frame.locator("html").evaluate("() => innerWidth") == 390
            modal.get_by_role("button", name="Desktop").click()
            expect(modal.locator("iframe")).to_have_css("width", "1440px")
            assert frame.locator("html").evaluate("() => innerWidth") == 1440
            modal.get_by_role("button", name="Next design").click()
            assert page.url.endswith("#sample-" + SAMPLES[1]["id"])
            modal.get_by_role("button", name="Previous design").click()
            assert page.url.endswith("#sample-" + SAMPLES[0]["id"])
            iframe_link = frame.locator(".demo-bar")
            iframe_link.focus()
            assert iframe_link.get_attribute("href") == "/studio/#work"
            page.keyboard.press("Escape")
            modal.wait_for(state="hidden")
            assert card.evaluate("el => el === document.activeElement")
            page.goto(BASE + "/#sample-studio", wait_until="commit")
            modal.get_by_role("heading", name="Overture Studio").wait_for()
            assert modal.get_by_role("link", name="Open in new tab").get_attribute("href") == "/studio/"
            page.keyboard.press("Escape")
            modal.wait_for(state="hidden")
            assert not problems, problems
            print(f"library {w}x{h} {motion:13} cards, filters, keyboard, preview widths and deep link OK", flush=True)
            page.close()
