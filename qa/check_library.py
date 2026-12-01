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
            assert page.locator(".genre-title").all_text_contents() == sorted({s["genre"] for s in SAMPLES})
            assert page.evaluate("document.documentElement.scrollWidth === innerWidth && innerWidth === " + str(w))
            for card in cards.all():
                card.scroll_into_view_if_needed()
                page.wait_for_function("img => img.complete && img.naturalWidth === 1440",
                                       arg=card.locator("img").element_handle())
            search = page.get_by_role("searchbox", name="Search designs")
            business = page.get_by_role("group", name="Business type")
            genres = page.get_by_role("group", name="Design genre")
            assert business.get_by_role("button").count() == 15
            assert genres.get_by_role("button").count() == 10
            places = business.get_by_role("button", name="Travel & places")
            places.click()
            genres.get_by_role("button", name="Cinematic / immersive").click()
            expect(places).to_have_attribute("aria-pressed", "true")
            expected = [s["id"] for s in SAMPLES if s["group"] == "Travel & places" and s["genre"] == "Cinematic / immersive"]
            assert cards.evaluate_all("links => links.map(link => link.dataset.sample)") == expected
            search.fill("rust")
            assert cards.count() == 1
            assert cards.first.get_by_role("heading").inner_text() == "Gatehouse Travel"
            search.fill("unlisted design")
            assert "No designs match" in page.get_by_role("status").text_content()
            search.fill("")
            genres.get_by_role("button", name="All genres").click()
            expect(places).to_have_attribute("aria-pressed", "true")
            business.get_by_role("button", name="All business types").click()
            motion_group = page.get_by_role("group", name="Motion", exact=True)
            assert motion_group.get_by_role("button").count() == 1 + len({effect for s in SAMPLES for effect in s.get("motion", [])})
            mask = motion_group.get_by_role("button", name="Masked image reveal")
            mask.click()
            assert set(cards.evaluate_all("links => links.map(link => link.dataset.sample)")) == {
                s["id"] for s in SAMPLES if "Masked image reveal" in s.get("motion", [])}
            business.get_by_role("button", name="Creative & portfolios").click()
            genres.get_by_role("button", name="Cinematic / immersive").click()
            expect(mask).to_have_attribute("aria-pressed", "true")
            expect(cards.locator(".tags").first).to_contain_text("Masked image reveal")
            assert cards.evaluate_all("links => links.map(link => link.dataset.sample)") == [
                s["id"] for s in SAMPLES if s["group"] == "Creative & portfolios" and
                s["genre"] == "Cinematic / immersive" and "Masked image reveal" in s.get("motion", [])]
            motion_group.get_by_role("button", name="All motion effects").click()
            search.fill("masked image reveal")
            expect(cards.locator(".tags").first).to_contain_text("Masked image reveal")
            search.fill("")
            genres.get_by_role("button", name="All genres").click()
            business.get_by_role("button", name="All business types").click()
            sequence = cards.evaluate_all("links => links.map(link => link.dataset.sample)")
            card = cards.first
            card.focus()
            page.keyboard.press("Enter")
            modal = page.get_by_role("dialog")
            assert modal.is_visible()
            assert page.url.endswith("#sample-" + sequence[0])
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
            assert page.url.endswith("#sample-" + sequence[1])
            modal.get_by_role("button", name="Previous design").click()
            assert page.url.endswith("#sample-" + sequence[0])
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
