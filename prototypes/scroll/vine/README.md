# jeremyb.dev · From real thought to fruition

GitHub Pages publishes only `dist/vine` from this build on pushes to main. The original constellation lives in the portfolio case study.

Run from `prototypes/scroll` with Node 24 and the original study's dependencies (`npm ci`). Run `npm ci` in `site/` as well to install the production Markdown parser.

- `node vine/build.mjs` produces `dist/vine/index.html`, a self-contained landing page, plus the local case studies and their assets. Serve the whole `dist/vine` directory.
- `node vine/share-card.mjs` renders the 1200 × 630 social preview with Chrome. Rebuild after updating the image.
- `node vine/test.mjs` runs Chrome checks for scrolling, retraction, manual folds, early playback, touch input, resizing and fallbacks. Set `BROWSER_CHANNEL=msedge` for Edge.
- `node vine/inspect.mjs` saves viewport samples to the ignored `dist` directory for visual review.
- `node vine/inspect.mjs --stories` captures the opening, pause and outcome of each revised story in `dist/decisions.png`, plus phone-sized screenshots.
- `node vine/finale.test.mjs` checks the shortcut, reversible bloom, petal attraction, archive targets and mirror at four viewport sizes. It saves captures under `dist/finale-*` and includes a reduced motion run.
- `node vine/cases.test.mjs` checks the case-study index, project-specific drafts, copy fallback, table of contents links, local media and game selection at three widths.
- `node vine/folding.test.mjs` checks project section stacking, scroll reversal, manual folds and reduced motion. It samples frame intervals and checks scroll position and document height throughout a round trip.
- `node vine/bloom.bench.mjs` counts three seconds of idle WebGL draws and samples frame intervals while a simulated cursor circles the open flower in a 390 × 844 Chrome viewport at 2× device scale. This measures the host machine, so check real phones separately.
- The original study still builds separately with `npm run build`.

The case-study index and summaries share the roles, outcomes and icons in `vine/work.mjs`. The six scenes set the featured order. Every other project from `site/public/projects.json` follows in manifest order. The shared note dialog creates a local email draft or copies the message. It has no submission endpoint.

## Comparing the modes

Scroll until a project opens. Each scene runs for 9.4 seconds (6.2 for Likely Cause) and loops with a short hold and a fade at the end. The most visible scene starts at 65% open. It can stay active down to 58% on reversal to avoid restarting near the threshold. Reduced motion shows the finished illustration. Tap the numbers to jump. Hold near a branch, leaf or stem for about a quarter second. “Magnet active” means the field is on. A touch can catch the fluid within 108 CSS pixels. Once caught, the field grows to 138 pixels and the finger can drag vertically until release. Hover reaches 135 pixels. A press in an empty area leaves the liquid still. Release to let it relax. A quick tap still opens a project. An immediate swipe or a drag starting beyond the fluid’s reach scrolls normally. Links and controls retain their native actions. With a mouse, move near the fluid to attract it.

The settings menu keeps the comparison switch available. Auto retract is the default.

**Auto retract** lets a heading ride against the upper edge while its scene scrolls underneath. Branches sweep up from staggered growth points and flatten against the top or bottom of the usable viewport. Contact thickens the liquid into shallow pools and then retracts it. Reversing a stroke releases pressure along the same curve. The upper shoot wraps around the glass. On the way back, the heading folds from the upper edge into the lower strand over one row of travel. The strand presses against the visible bottom edge and the glass folds with it. Both edges use the same pressure and retraction curves. A reversal just before landing starts the handoff at the actual turn point. The first project has no preceding panel, so it folds into the introductory outline instead. On phones the liquid meets the navigation strip with a six-pixel gap. The title retracts over the last 21% of the fold. Mobile glass fits between the landed heading and the navigation, with eight pixels of clearance. The small viewport height keeps that layout stable while the address bar moves. The card uses the natural text height and shrinks its illustration first. Very short viewports or enlarged text can still scroll to reveal the full content. The navigation area is reserved outside the glass. Each pane leaves clearance for the following branch, even midway through a fold.

**Keep open** retains completed panels for rereading. Selecting an open heading folds that panel independently. An explicit fold removes that panel's space until it is reopened. Fold all or `return fruition` resets the outline in either mode.

## Rendering and measurement

The WebGL 2 renderer draws tapered segments into a height texture and shades it with a reflective material. The staggered surface peaks and clustered cones take motion cues from the [Beloit College ferrofluid demonstration](https://chemistry.beloit.edu/edetc/cineplex/ff/index.html), especially the lateral magnet movement around 9 seconds. No footage is bundled.

The renderer limits work to the visible vine, lowers its idle update frequency, changes resolution when frame times rise, and stops in hidden tabs. Text and navigation stay in HTML. Reduced motion omits the initial growth, ambient motion, automatic playback, edge compression and animated navigation.

Use the settings icon to show frame rate, frame times and render scale. The frame meter measures browser animation callbacks. Its refresh estimate and the automated benchmark depend on the computer and browser, including when testing a phone-sized viewport. Check touch behavior, heat and frame pacing separately on hardware.

## Project scenes

The mobile WebGL canvas uses the large viewport height to avoid stretching when the address bar moves. Test the transition between Trellan and Darkstock on Android Firefox with the browser toolbar expanding and collapsing. Desktop viewport emulation cannot reproduce all compositor behavior.

The shared player in `scene.js` handles layout, looping, timing, captions and the falling drop. The house and the five drawings in `illustrations.js` use decorative Python written for this prototype. Each project links to its local case study. The drawings are original illustrations of the ideas behind the projects.

Each animation should make a decision Jeremy faced during development visible. Show the problem, pause for the thought, then let the drop change the outcome. Keep the turquoise palette, Python calls, automatic loops and retracting panels.

- Trellan shows why chasing symptoms fails. A closer phone crop keeps the code legible. One roof holds the drifting house fragments in place.
- Darkstock's first loop felt too close to its inspiration. As the surrounding modes fade, dots keep moving through the exploration map. It replaces the core and brings back the color.
- ClipSpan anticipates Android's clipboard restriction. A photo stops short of the wall and takes the rougher road through a custom keyboard.
- Wrinkle Witch's separate repositories tangle. They braid into a monorepo, with growing shoots for ongoing maintenance.
- Zap talks but cannot use tools. A format mismatch shows up as plugs that cannot fit. The corrected plugs connect in sequence.
- Likely Cause stops after the discovery that Sentry already covers the need. The web, API and database checks build in order. When the drop lands, it reveals the [official Sentry wordmark](https://sentry.io/branding/) on the right. The app settles on the Experience shelf beside it. The panel remains in the document so the decision and case study stay accessible.

## The opening, finale and mirror

The landing pulls characters from the actual heading and project calls. The About comment and `skip_to("contact info")` link work throughout. Manual scrolling interrupts the journey. The contact anchor also works without JavaScript.

The last stretch of scroll opens the passionflower in two whorls, uncurls the filaments and releases turquoise droplets. Reverse to gather everything back into the vine. `liquidFlower.js` adds the petals and droplets to the vine’s WebGL pass before local attraction, so hovering or holding near a petal pulls it toward you. Once released, the 19 orbs follow the same paths on independent transform animations. A nearby magnet returns them to the liquid surface. The bloom keeps a stable render density capped at 1.65× on phones and 1.28 million pixels overall. It keeps the same petal geometry at rest and on contact, with a target of about 30 frames per second at rest. Reduced motion shows the finished flower. Without WebGL, the page scales a cached illustration from `bloom.js`.

Select `return fruition` to reveal four turquoise nodes in the top branch. The beads and icons drift and respond to the pointer. Each has a stationary 44-pixel hit area and a label on hover or keyboard focus. Fold all simply resets the outline. The infinity node for jeremyb.dev opens a recursive snapshot of the page. The mirror draws the live WebGL surface and measured text into a single source image. It reuses the geometry, neon strands and mipmaps in `site/src/mirror.ts`. Steer with the pointer or touch. The zoom can be paused and starts paused under reduced motion. Close with Escape or Close.

## Case studies

`cases.mjs` uses the production manifest, Markdown, media and game player. Each page shares the landing page's fonts, glass header, colors and interactive vine. The return link uses the project slug to open that scene again or returns to the revealed archive. The portfolio case study comes from `vine/portfolio.md`. The embedded map uses `site/src/constellation.ts` with a local theme root. Only the map switches palettes.

The white glass and turquoise palette lives in base.css. The fluid shader in fluid.js shades the vine and flower, with art.mjs and bloom.js supplying matching fallback art. The mirror reads these properties when capturing the page. The code illustrations sit on a pale turquoise grid with dark captions.

Case study sections keep their full height in normal flow while scrolling. The renderer clips each opening and translates the titles that follow it, so the scroll range stays stable even with long galleries. The heading sticks below the site bar as the article passes underneath, then the branch retracts. Only explicit clicks on a heading can remove its space or glide to its position. Reduced motion opens the full article without the scroll animation. The build reserves screenshot dimensions before lazy images load.

## Activity calendar

The calendar between Likely Cause and contact shows the last 365 completed UTC dates at import time. The shortcut includes the calendar's measured height. Select a square, use the day controls or move with arrow keys for the platform split. Narrow screens split the weeks over two grids.

Run `node vine/refresh-activity.mjs` with GitHub CLI and GitLab CLI authenticated, then `node vine/build.mjs` to refresh the static site. The import reads GitHub's contributionCalendar for JeremyB-py and the signed-in GitLab events feed for jeremyb.pydev. It counts each GitLab event ID once by UTC date. A push can include multiple commits. These are activity totals, and the sites may count mirrored work separately. Only the starting date and daily count pairs enter the static build. Review the aggregate counts before committing a refresh for publication.

Run `node vine/activity.test.mjs` to check the calendar, anchored bloom after the contact shortcut and theme switching and navigation in the original constellation.
