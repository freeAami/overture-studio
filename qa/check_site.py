"""Verify desktop/mobile motion, keyboard interactions, and a mocked form submission."""

import sys
from urllib.parse import parse_qs

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8765"
PAGES = {
    "storefront": ("/studio/", ".hero a"),
    **{name: (f"/work/{name}/", ".hero a") for name in (
        "ironside", "lume", "keystone", "clearline", "forge", "harlow",
        "outfitter", "travel", "planetarium", "arcade", "bags", "streetwear", "hotel", "florist",
        "artschool", "rentals", "tattoo", "cocktail", "kiln",
    )},
    "thank-you": ("/thank-you.html", "main a"),
    "404": ("/404.html", "main a"),
}

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for slug in sys.argv[1:] or PAGES:
        path, cta_selector = PAGES[slug]
        for w, h in ((1440, 900), (390, 844)):
            for motion in ("no-preference", "reduce"):
                page = browser.new_page(viewport={"width": w, "height": h}, reduced_motion=motion, is_mobile=w == 390, has_touch=w == 390)
                problems = []
                page.on("pageerror", lambda err: problems.append(str(err)))
                page.on("console", lambda msg: problems.append(msg.text) if msg.type == "error" else None)
                page.on("response", lambda res: problems.append(f"HTTP {res.status} {res.url}") if res.status >= 400 else None)
                page.goto(BASE + path, wait_until="networkidle")
                if path != "/404.html" and path != "/thank-you.html":
                    page.wait_for_function("document.documentElement.matches('.kit-ready,.kit-static')")
                cta = page.locator(cta_selector).first
                page.wait_for_function("selector => document.querySelector(selector).checkVisibility({opacityProperty:true,visibilityProperty:true})", arg=cta_selector)
                if slug == "storefront" and motion == "no-preference":
                    page.wait_for_function("Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.curtain')).transform).m41) > document.querySelector('.curtain').offsetWidth*.93")
                rect = cta.bounding_box()
                assert rect and 0 <= rect["y"] <= h - rect["height"], (slug, w, motion, rect)
                assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
                assert page.evaluate("innerWidth") == w, (slug, w, motion, "viewport grew to fit overflowing content")
                cta.focus()
                assert cta.evaluate("el => getComputedStyle(el).outlineStyle === 'solid'")
                if slug == "storefront":
                    if motion == "no-preference" and w == 1440:
                        page.mouse.move(380, 250)
                        assert page.locator("[data-spotlight]").evaluate("el => el.style.getPropertyValue('--mx')") == "380px"
                        assert page.locator(".pin-spacer #work").count() == 1
                    else:
                        assert not page.locator(".pin-spacer #work").count()
                    cards = page.locator(".work-card")
                    assert cards.evaluate_all("cards => cards.map(card => card.getAttribute('href'))") == [
                        path for path, _ in PAGES.values() if path.startswith("/work/")
                    ]
                    for card in cards.all():
                        card.focus()
                        page.wait_for_function("(element) => {const r=element.getBoundingClientRect();return r.left>=-2 && r.right<=innerWidth+2 && r.top>=-2 && r.bottom<=innerHeight+2;}", arg=card.element_handle(), timeout=5000)
                        image = card.locator("img")
                        page.wait_for_function("el => el.complete && el.naturalWidth === 1440", arg=image.element_handle(), timeout=5000)
                    summary = page.get_by_text("Who owns the website?", exact=True)
                    summary.focus()
                    page.keyboard.press("Space")
                    assert summary.locator("..").evaluate("details => details.open")
                    form = page.locator('form[name="project"]')
                    assert form.get_attribute("method") == "POST"
                    assert form.get_attribute("action") == "/thank-you"
                    assert form.get_attribute("data-netlify") == "true"
                    assert form.get_attribute("netlify-honeypot") == "bot-field"
                    for template in ("Ironside", "Lume", "Keystone"):
                        buy = page.get_by_role("button", name=f"Buy template · $49 for {template}")
                        assert buy.get_attribute("data-checkout") == "TODO_PAYHIP_LINK"
                        buy.focus()
                        page.keyboard.press("Enter")
                        assert page.locator('select[name="template"]').input_value() == template
                        assert page.locator('#project-name').evaluate("el => el === document.activeElement")
                    assert page.locator('select[name="package"]').input_value() == "Template only"
                    for field, value in {
                        "name": "Test Visitor", "email": "visitor@example.com", "business-name": "Example",
                        "industry": "Roofing", "budget": "$49", "timeline": "This month", "message": "QA only",
                    }.items():
                        form.locator(f'[name="{field}"]').fill(value)
                    assert not form.locator('[name="bot-field"]').is_visible()
                    submitted = []
                    def mock_submit(route):
                        submitted.append((route.request.method, parse_qs(route.request.post_data, keep_blank_values=True)))
                        route.fulfill(status=200, content_type="text/html", body=page.request.get(BASE + "/thank-you.html").text())
                    page.route(BASE + "/thank-you", mock_submit)
                    with page.expect_navigation(url=BASE + "/thank-you", wait_until="domcontentloaded"):
                        form.get_by_role("button", name="Send project inquiry").click()
                    assert submitted == [("POST", {
                        "form-name": ["project"], "bot-field": [""], "name": ["Test Visitor"],
                        "email": ["visitor@example.com"], "business-name": ["Example"], "industry": ["Roofing"],
                        "package": ["Template only"], "template": ["Keystone"], "budget": ["$49"],
                        "timeline": ["This month"], "message": ["QA only"],
                    })]
                    assert page.get_by_role("heading", name="Thank you.").is_visible()
                elif slug == "lume":
                    page.get_by_role("tab", name="Antipasti").focus()
                    page.keyboard.press("ArrowRight")
                    assert page.get_by_role("tabpanel", name="Pasta").is_visible()
                    page.keyboard.press("End")
                    assert page.get_by_role("tabpanel", name="Dolci").is_visible()
                elif slug == "keystone":
                    range_input = page.get_by_role("slider")
                    range_input.focus()
                    page.keyboard.press("ArrowRight")
                    assert range_input.input_value() == "51"
                    assert page.locator(".compare").evaluate("el => el.style.getPropertyValue('--position')") == "51%"
                elif slug == "clearline":
                    summary = page.locator("summary").filter(has_text="Routine cleaning")
                    summary.focus()
                    page.keyboard.press("Space")
                    assert summary.locator("..").evaluate("details => details.open")
                elif slug == "forge":
                    page.get_by_role("radio", name="Monthly").focus()
                    page.keyboard.press("ArrowRight")
                    assert page.locator(".price").all_text_contents() == ["$590", "$1,190"]
                elif slug == "outfitter":
                    layers = page.get_by_role("button", name="Layers")
                    layers.focus()
                    page.keyboard.press("Space")
                    assert layers.get_attribute("aria-pressed") == "true"
                    assert page.locator(".products article:visible").count() == 3
                    assert page.get_by_text("3 products shown", exact=True).count() == 1
                elif slug == "arcade":
                    current = page.get_by_role("button", name="Neon Turn")
                    current.focus()
                    page.keyboard.press("ArrowRight")
                    assert page.get_by_role("button", name="Hill Run").get_attribute("aria-current") == "true"
                    assert page.locator(".game-name").text_content() == "Hill Run"
                    assert page.locator(".reel button:focus").get_attribute("aria-label") == "Hill Run"
                    page.get_by_role("button", name="Previous game").focus()
                    page.keyboard.press("Enter")
                    assert page.locator(".game-name").text_content() == "Neon Turn"
                elif slug == "bags":
                    sling = page.get_by_role("button", name="Sling")
                    sling.focus()
                    page.keyboard.press("Space")
                    assert sling.get_attribute("aria-pressed") == "true"
                    assert page.locator(".showcase h2").text_content() == "Sling"
                    assert page.locator(".product").get_attribute("alt") == "Olive crossbody sling bag"
                elif slug == "artschool":
                    page.get_by_role("tab", name="Basics").focus()
                    page.keyboard.press("ArrowRight")
                    assert page.get_by_role("tabpanel", name="Sketching").is_visible()
                    page.keyboard.press("End")
                    assert page.get_by_role("tabpanel", name="Stencils").is_visible()
                elif slug in ("tattoo", "cocktail"):
                    label = "What should I bring?" if slug == "tattoo" else "Smoky Guava · $15"
                    summary = page.locator("summary").filter(has_text=label)
                    summary.focus()
                    page.keyboard.press("Space")
                    assert summary.locator("..").evaluate("details => details.open")
                elif slug == "kiln":
                    page.get_by_label("Your drink").select_option(label="House drip · $3.25")
                    page.get_by_role("button", name="Preview pickup").focus()
                    page.keyboard.press("Enter")
                    assert page.get_by_role("status").text_content() == "House drip would be ready in about 4 minutes at Alder St."
                if motion == "reduce":
                    assert page.get_by_role("heading", level=1).is_visible()
                    assert not page.locator(".pin-spacer").count()
                assert not problems, problems
                print(f"{slug:10} {w}x{h} {motion:13} CTA in view, no overflow/errors, keyboard and interactions OK", flush=True)
                page.close()
