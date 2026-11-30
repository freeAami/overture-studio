# Overture Studio: handoff brief for Devin

You're taking over a web design studio project. **Overture** sells custom, heavily animated websites to local businesses. It also sells a few ready-made templates. Your job is to finish the demo sites and the studio storefront, then deploy everything to Netlify's free tier.

The bar is Awwwards "Site of the Day" quality: smooth, deliberate, high-end motion, every page different. Sites must still load fast and stay accessible.

## 1. What already exists

```
/kit/motion.js        Motion kit: data-attribute animations on GSAP + ScrollTrigger + SplitText + Lenis (read the header comment)
/kit/base.css         Reset, focus styles, reduced-motion floor, hooks that hide elements until animated
/kit/fonts.css        Self-hosted @font-face for every font in /fonts
/vendor/              gsap.min.js 3.15, ScrollTrigger, SplitText, lenis.min.js (self-hosted, no CDN)
/fonts/               woff2 files (Bodoni Moda, Hanken Grotesk, Anton, Archivo, Gloock, Work Sans,
                      Barlow Condensed, IBM Plex Sans, Plus Jakarta Sans, Libre Caslon Display, Karla, Anybody)
/work/ironside/       DONE: barbershop demo (reviewed, desktop + mobile)
/work/lume/           BUILT, NOT REVIEWED: Italian restaurant demo. Check it renders, then polish
```

GSAP and all its plugins (SplitText, ScrollTrigger, etc.) are free for commercial use since Webflow acquired GreenSock. Keep using the self-hosted copies in `/vendor`.

All absolute paths (`/kit/...`, `/fonts/...`) assume the repo root is the site root. Serve locally with `python3 -m http.server 8765` from the repo root.

## 2. Motion kit cheat sheet (use these, don't reinvent)

| Attribute | Effect |
|---|---|
| `data-split="lines\|words\|chars"` | Masked text reveal on scroll |
| `data-split-load="chars"` | Same, but plays on page load (use it for hero headlines) |
| `data-reveal="up\|fade\|scale\|left\|right"` + `data-load` | Entrance. Add `data-load` to anything above the fold, or it waits for scroll and never shows |
| `data-stagger="0.08"` | Children enter in sequence |
| `data-clip="up\|left\|circle"` | Clip-path wipe reveal |
| `data-parallax="0.2"` | Scroll parallax |
| `data-magnetic="0.35"` | Element follows the cursor (use on CTAs) |
| `data-marquee="30"` (+ `data-marquee-dir="-1"`) | Infinite marquee that speeds up with scroll velocity |
| `data-count="250"` (+ `-prefix`, `-suffix`, `-decimals`) | Count-up number |
| `data-draw` on an `<svg>` | Strokes draw in on scroll |
| `data-skew` | Skews with scroll velocity |
| `data-pin-horizontal` + child `data-track` | Pinned sideways-scrolling section (desktop only, stacks on mobile) |
| `data-tilt="8"` | 3D tilt toward the pointer |
| `data-spotlight` | Sets `--mx` / `--my` CSS vars at the pointer position |
| `data-progress` | Bar that scales with page scroll |

For page-specific choreography, put it inside `Kit.ready((gsap, K) => { if (K.reduce) return; ... })`.

Load scripts at the end of `<body>`, in this order: gsap, ScrollTrigger, SplitText, lenis, `/kit/motion.js`, then your page script.

## 3. Remaining work, in order

### A. Finish the demo sites (`/work/<slug>/index.html`, one self-contained file each)
Each demo is a fictional local business. Each one needs:
- its own palette, fonts and layout
- one signature motion idea tied to the business
- the fixed pill linking back to the studio (`<a class="demo-bar" href="/#work">Demo by Overture · Get a site like this</a>`)
- a footer line saying the business is fictional
- `<meta name="robots" content="noindex">`

Copy the structure of `/work/ironside/index.html`.

| Slug | Business | Direction | Fonts | Signature motion |
|---|---|---|---|---|
| ironside | Barbershop | DONE | Anton + Archivo | Spinning barber pole, char-split hero, red hover fill on price rows |
| lume | Italian restaurant | Polish | Gloock + Work Sans | Rotating text ring, plate that draws itself, tabbed menu, pinned horizontal "day in the kitchen" |
| keystone | Roofing / general contractor | Blueprint: navy grid, safety orange, technical line art | Barlow Condensed + IBM Plex Sans | House line drawing that draws on scroll (`data-draw`), before/after slider, count-up stats, quote-request form |
| clearline | Dental clinic | Soft clinical: white, mint, deep teal, generous radius | Plus Jakarta Sans | Smile curve that morphs, smooth gradient blobs following the cursor, treatment accordion, booking CTA |
| forge | Strength gym | High energy: charcoal + hot coral `#FF5A4E` (NOT black + acid green) | Anybody (variable width axis) | Headline whose width stretches with scroll velocity (animate `font-stretch` 50% to 150%), schedule grid, membership price toggle |
| harlow | Law firm | Prestige: deep forest green + brass, editorial | Libre Caslon Display + Karla | Slow line reveals, practice areas with clip-path image wipes, results counters, consultation form |

Optional extras if time allows: florist, real estate agent, auto detailer, yoga studio, coffee roaster, wedding photographer.

Rules for every demo:
- No stock photos (we can't license or fetch them). Make imagery from SVG, CSS gradients, shapes and type. It's part of the look.
- No "AI-generated" tells:
  - no cream background + terracotta serif
  - no black + acid green
  - no ALL-CAPS eyebrow labels on every section
  - no "01 / 02 / 03" numbering unless it's a real sequence
  - no identical rounded cards with the same soft shadow
  - no "→" glued onto every button
- Copy should be specific and plain: real prices, hours and services.
- Reviews or testimonials must be labeled as sample or fictional.

### B. Build the studio storefront (`/index.html`)
Brand: **Overture**. Theme: the curtain rising before the show. Your website is your business's opening act.

Palette:
- Oxblood `#3A0E1A` for dark sections
- Chalk `#F3F1EE`
- Ink `#1B1418`
- Spotlight amber `#FFB23F`
- Dusty rose `#D9B8BE`

Fonts: Bodoni Moda (display, use the italic expressively) + Hanken Grotesk (body).

Sections:
1. **Nav:** wordmark, Work, Templates, Pricing, FAQ, and a "Start a project" button (magnetic).
2. **Hero:** two oxblood velvet curtain panels part on load (CSS gradient folds + GSAP). The headline is char-split and rises. An amber spotlight follows the cursor (`data-spotlight` + radial-gradient using `--mx`/`--my`). Headline idea: "Websites that open the show." Subline: "Custom, animated websites for local businesses. Live in 7 days."
3. **Marquee:** the niches we serve (barbers, restaurants, contractors, dentists, gyms, law firms, florists, salons, real estate...).
4. **Work:** pinned horizontal scroll of demo cards. Each card is a browser-frame screenshot of a demo (generate the screenshots with Playwright at 1440x900). Each links to `/work/<slug>/`.
5. **Packages:**

   | Package | Price | What's included |
   |---|---|---|
   | Launch | $590 | One-page site, one design direction, motion kit, 7-day delivery, free Netlify hosting setup |
   | Business | $1,490 | Up to 6 pages, custom signature animation, booking/menu/forms integration, basic SEO, 10 days |
   | Custom | from $3,500 | Bespoke design and interactions, CMS if needed, copywriting |
   | Care plan (add-on) | $39/month | Hosting management, monthly edits, uptime checks |

6. **Templates shop:** 3 templates (Ironside, Lume, Keystone) at $49 each. Single-site license, HTML/CSS/JS, edit text and colors, deploy free on Netlify. The "Buy template" button opens the order form with the template preselected for now. The owner will swap in Payhip checkout links later. Leave a clearly marked `TODO_PAYHIP_LINK` in each button's `data-checkout` attribute.
7. **Process:** a real sequence, so numbers are fine. Brief (10-min form) → Two directions in 48h → Build (5–7 days) → Launch + handoff.
8. **FAQ:** accessible accordion (`<details>`), 6–8 questions: ownership, hosting cost, edits, timeline, payment terms (50% upfront), domain, what I need to provide.
9. **Start a project form** (Netlify Forms):

   ```html
   <form name="project" method="POST" data-netlify="true" netlify-honeypot="bot-field" action="/thank-you">
   ```

   Fields: name, email, business name, industry, package (select), template (select, optional), budget, timeline, message. Add a hidden honeypot. Create `/thank-you.html`, which Netlify serves at `/thank-you`.
10. **Footer.**

### C. Deploy to Netlify (free tier)
- Create a new Netlify site from this repo. There's no build command; the publish directory is the repo root.
- After the first deploy, turn on **Forms > Enable form detection**, then redeploy.
- Add a form notification email to the owner (ask them for the address).
- Submit one real test of the form. If it doesn't show up, check the Spam tab.

### D. QA before calling anything done
- Render every page at 1440x900 and 390x844 with Playwright, both with motion and with `reduced_motion="reduce"`. Content must be fully visible and usable in both.
- No console errors. No horizontal scroll on mobile. Hero CTAs visible above the fold on both sizes.
- Keyboard: visible focus everywhere, tabs and accordions work with the keyboard.
- Lighthouse: Performance and Accessibility ≥ 90 on mobile.
- Use QA harness `qa/shoot.py` if present: `python3 qa/shoot.py /work/lume/ out --motion --hero-only`.

## 4. Website-builder playbook (reuse for every real client)
1. **Intake:** business name, niche, city, services + prices, hours, contact, booking tool, brand colors/logo, 3 sites they like, and the one action visitors should take.
2. **Direction:** pick or invent a direction (palette of 4–6 hex values, 1–2 fonts, layout concept, one signature motion idea from the business's own world). Make sure it's not a generic default.
3. **Build:** start from the closest demo. Swap the tokens and content, keep the motion kit.
4. **QA:** checklist D.
5. **Deploy:** a new Netlify site per client (free), with the client's domain connected, and forms on.
6. **Handoff:** a short video or Loom showing how to request edits; the care plan upsell.
