# Darkstock : An Idle Game for Android

**Darkstock** is an idle exploration game for Android that I'm building at [CinderSpark](https://www.cinderspark.dev/), where scanning real barcodes finds the creatures for your crew. I've made games since 2018, starting with the [Office Supply Stealth Game](https://jeremyb.dev/projects/ossg/) in Unity.

**Status:** In development (build stage). Started October 2026; no release date yet.

---

## Overview

The whole planet is one giant store. Darkstock is the oldest part of it, sealed off after something called the Recall. Every product on its shelves was copied from a creature, and those creatures, the Preanimates, are still in there.

- **Scan real barcodes** to find Preanimates for your crew
- **Explore the map:** send your crew to break boxes and claim aisles as outposts
- **Fight your way down:** beat the bosses between you and Department Zero, on a new map every run
- **Idle play:** your crew keeps exploring while you're away. No ads, and no paying to win.

---

## How it's built

### Engine

The game is built in Godot 4.7 with typed GDScript. Features register through a central registry and save into their own versioned sections, so a system can be switched off without deleting it and an old save is refused cleanly instead of loading wrong.

### Same result every time

The map's idle simulation never reads the real clock or the engine's random numbers. Every roll comes from the run's seed, and time moves from one event to the next (a walk, a rest, a box breaking), so catching up after eight hours away gives exactly the same result as playing those eight hours live. That's also what makes the bot runs below repeatable.

### Barcode scanning

Godot has no camera scanner for Android, so I wrote one: a Kotlin Android plugin that runs CameraX and ML Kit barcode scanning and hands the result back to the game. It's tested on the Android emulator by feeding the camera a still picture or a video of a barcode, so scanning can be checked without a phone.

### Play-testing bots

Bots play the game for me. They run headless and play two simulated weeks at a time in different player styles: an active player, one who checks in a few times a day, an idle player, and a sloppy one who makes random buys and wanders off. Each run is checked against a pacing guide (for example, how long the first boss should take), and the runs turn up bugs along the way. Their saves from set days become presets for testing later parts of the game. Each round of work also ends with a scripted check on the Android emulator with a real build.

### The novelty bot

An idle game lives or dies on whether something new keeps turning up. The novelty bot logs every new thing a simulated player meets, scores it as big, medium, or small (with repeats worth less each time), and flags two problems: a stretch that goes too long without anything new, when a player would get bored, and a bunch of big new things landing at once, when a player would be overwhelmed. It also tests a returning player who opens an old save after an update, to check that the new content arrives as a steady trickle instead of one flood. It only reports; I decide what changes.

### Performance on phones

Map tiles are drawn once and reused as pictures, screen refreshes are grouped and spread over a few frames, and a built-in profiler finds the spikes, so a late save with a big map stays smooth.

### Design

The game's design lives in one design codex (lore, creatures, goods, departments, and which parts are in the game yet), and every build milestone updates it.

---

## Art process

Each creature starts as a short written description. Next comes a concept drawn in code, then pixel art generated with Retro Diffusion, an AI pixel-art model. I review it and clean it up with scripts, run more rounds when needed (all the creatures were redone at 96 px when the art style changed), and finish with hand edits.

![The Wattwyrm in six steps: description, concept drawn in code, generated pixel art, review and code cleanup, another round at 96 px, and hand edits to the outlet](../media/darkstock/art-process-wattwyrm.png)

Some hand edits are small, like the Wattwyrm's outlet. Others add something the generator missed, like the handle on the Steamwoods' iron:

![The Steamwoods before and after hand edits: the iron's handle drawn by hand](../media/darkstock/art-process-steamwoods.png)

The art is still in progress and may change before release.

---

## How I work on it

Darkstock has gone through 30 planned rounds of work since October 2026. Each round runs a small crew of Claude Code sessions in parallel, each with its own written plan, and ends with a review, the bot runs, and an emulator check. I make every design decision: the agents write their suggestions as proposals, and nothing counts as settled until I decide it.

---

## Stack

- **Engine:** Godot 4.7, typed GDScript
- **Android:** Kotlin plugin with CameraX and ML Kit barcode scanning
- **Testing and tuning:** headless simulation bots, the novelty bot, Android emulator checks
- **Art:** concepts drawn in code, Retro Diffusion for pixel art, cleanup scripts, hand edits

---

## Repository

Private while the game is in development. Follow along at [cinderspark.dev](https://www.cinderspark.dev/#darkstock).

---

## Skills Demonstrated

- Game architecture with versioned saves and features that can be switched off
- Deterministic simulation for offline progress and repeatable testing
- Native Android plugin development in Kotlin for a cross-platform engine
- Camera and barcode scanning with CameraX and ML Kit
- Simulation bots that find bugs and tune pacing across player styles
- Measuring player experience (boredom and overload) with data
- Coordinating AI coding agents across planned rounds of work
