# Acknowledger First — website

Static site. No build step: open index.html directly, or upload the whole folder to any web host (Nginx, Apache, cPanel, Netlify, or Flask `static/`).

```
acknowledgerfirst-site/
├── index.html                  Page markup only
└── assets/
    ├── css/
    │   ├── brand.css           ← BRAND SETTINGS: fonts + colours (edit this to match the brand)
    │   ├── main.css            Layout and page sections
    │   └── widgets.css         Code2Hire agent pop-up ads + Acky mascot
    ├── js/
    │   ├── main.js             Header, mobile menu, reveal on scroll, services wall, product billboard, client logo lanes
    │   ├── agent-ads.js        Hira / Isha / Disha ads: a mini leather diary Acky presents, which opens, writes itself, counts down and closes (3D diamond, lantern, compass); corner card when Acky is away
    │   └── mascot.js           Acky, the 3D pen mascot (falls back to 2D automatically)
    ├── fonts/                  Self-hosted Plus Jakarta Sans + Caveat (woff2)
    ├── img/
    │   ├── brand/              Put logo-full.png and icon.png here (see below)
    │   ├── team/               Put rohith-ravish.png and asha-g.png here
    │   ├── clients/            28 client logos (WebP)
    │   ├── backgrounds/        Looping workspace scenes behind each section (SVG)
    │   └── sections/           Looping animated illustrations (SVG): product screens, case studies, service icons, contact plane, globe fallback
    └── vendor/three/           Three.js 0.160 classic build + room-environment.js (self-hosted, MIT licence)
```

## Brand
All brand values are in `assets/css/brand.css`:
- `--font-brand` and `--font-note`: the two fonts. To use another font, drop its `.woff2` files in `assets/fonts/`, add `@font-face` rules at the top of `brand.css`, and change `--font-brand`.
- `--ink`, `--blue`, `--blue-d`, etc.: the palette. `main.css` and `widgets.css` read these variables.
- `--hira`, `--isha`, `--disha`: the colours of the three agent ads.

## Images to add
Copy these from the current live site into `assets/img/`:
| File | From |
|---|---|
| `brand/logo-full.png` | https://acknowledgerfirst.com/brand/logo-full.png |
| `brand/icon.png` | https://acknowledgerfirst.com/brand/icon.png |
| `team/rohith-ravish.png` | https://acknowledgerfirst.com/team/rohith-ravish.png |
| `team/asha-g.png` | https://acknowledgerfirst.com/team/asha-g.png |

Until the brand and team images are added, the page loads them from the live site, and the logo falls back to text if neither source loads.

## Live backgrounds
Every section plays a real, looping, muted video full-width behind the content, with a tinted overlay so the text stays readable:

| Section | Clip (Mixkit, free licence) |
|---|---|
| Hero | Open office space (day) · business people by a high-rise window (evening) · working late in the office (night) |
| Products | Big city at night, aerial |
| Clients | Handshake between two colleagues |
| Services | Busy office space |
| How AI fits in | Raindrops on a window with blurred lights |
| Our work | Brainstorming over the meeting table |
| Careers | Two coworkers talking and laughing |
| Leadership | CEO giving feedback to his team |
| Contact | Night panorama of city skyscrapers |

**Order tried for each section:** your own file in `assets/video/` (e.g. `services.mp4`, or `hero-day.mp4`, `hero-evening.mp4`, `hero-night.mp4`), then the Mixkit clip at 720p, then 360p. If none load, the Unsplash photo with live light effects shows, and then the illustrated scene.

**For production, download the clips into `assets/video/`** with those names, so the site doesn't depend on Mixkit's servers. Videos play only while their section is on screen, and are skipped for visitors with "reduce motion" or data-saver turned on.

## Careers
Open roles come from `assets/data/jobs.js`. Either set `AF_JOBS_FEED` to a Code2Hire JSON endpoint (live roles, needs http/https), or edit the `AF_JOBS` list. **The six roles there are samples and show a SAMPLE stamp; replace them before going live.** Each role links to its full JD on Code2Hire (`jdUrl`).

## Time of day
The hero and leadership lighting, and Acky's routine, follow the visitor's local time: morning (5–11), day (11–16), evening (16–19) and night. Preview any of them with `index.html?time=morning`, `?time=day`, `?time=evening`, `?time=night`, or `?time=night&late=1` for after midnight.

## Settings
- **Agent ads** (`assets/js/agent-ads.js`): `SHOW_SECONDS`, `GAP_SECONDS`, `FIRST_DELAY`, and the `AGENTS` copy (name, role, line, colour).
- **Product billboard** (`assets/js/main.js`): `AD_MS`.
- **Mascot name** (`assets/js/mascot.js`): `NAME`.
- **Mascot lines** (`assets/js/mascot.js`): the `LINES` object, with idle chatter, wake-up lines, section tips, agent lines and more.
- **Contact form** (`assets/js/mascot.js`): replace the `TODO` line in the form handler with a POST to your backend.

## Notes
- Works by double-clicking `index.html` (file://) and on any web server.
- If a browser blocks WebGL, the mascot switches to a 2D version with the same behaviour.

## Services section (menu + stage)
- Files: `assets/js/services.js` (data + behaviour) and `assets/css/services.css`.
- Edit copy in the `SERVICES` array: title, lead, three points, "best for", the contact-form need it pre-selects, and Acky's one-liner.
- Auto-advances every 7 s (`AUTO_MS`) while on screen; stops once a visitor picks a service. Hover or keyboard focus pauses it.
- On screens ≤ 900 px it becomes an accordion: the stage opens under the picked service.
- Only the active clip loads. Order: `assets/video/services/<key>.mp4` (drop your own file to override) → Mixkit 720p → 360p. Keys: software, hrtech, assess, marketing, recruit, deploy, gcc, finance, cyber.
- Clips (all Mixkit Stock Video Free License, commercial use allowed): 41654 code on screen · 4835 hands typing on devices · 1728 developer code close-up · 41278 analytics screen · 4844 video call with client · 918 busy office · 100328 office meeting with laptops · 18302 counting and accounts · 50734 security screens.
- The section background is now a still photo (no video) so the stage clip is the only motion.

## Recent work (live cards)
- Files: `assets/js/work.js`, `assets/css/work.css`. Each card plays real footage, shows the city's real local time, and runs a feed of workflow steps (edit them in each card's `data-feed` attribute in index.html).
- Clips (Mixkit Free License): 4547 team meeting · 221 screen reflected in glasses · 42664 analyst working with reports. Override with `assets/video/work/hiring.mp4`, `screening.mp4`, `finance.mp4`.
- The Recent work background is now a still photo so only the cards move.

## Layout notes
- The header scrolls away with the page (no longer sticky).
- On desktop the services section is sized to exactly one screen; the menu scrolls inside if the window is very short.
- The Code2Hire ad is an upright pocket diary (206 px wide): leather cover with an elastic band, ruled page, ribbon bookmark.

## Hero background
- The hero always shows the morning scene (clip 914 with warm morning light); it no longer changes with the time of day. Replace it with `assets/video/hero.mp4` if you have your own footage.
- Leadership lighting and Acky's routine (mug, nightcap, etc.) still follow local time.

## Deploy (beta.acknowledgerfirst.com on CloudPanel)
Copy `deploy.sh` to the server once, then:
- `sudo bash deploy.sh` — first run creates the site, sets up a read-only deploy key (private repo), publishes `main`, and installs SSL once DNS points to the server. Later runs publish the latest `main`.
- `sudo bash deploy.sh rollback` — back to the previous release (last 5 are kept).
- `sudo bash deploy.sh status` — what's live.
Beta is hidden from search engines (robots.txt + noindex meta). Remove both before going live on the main domain.
