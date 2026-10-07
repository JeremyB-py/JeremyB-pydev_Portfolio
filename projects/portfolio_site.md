# This Portfolio

**This Portfolio** is the site you're on: a static portfolio built with Vite and TypeScript, no UI framework. The constellation map, themes and project pages are all built from scratch, and the source is public on [GitHub](https://github.com/JeremyB-py/JeremyB-pydev_Portfolio).

**Status:** Live at jeremyb.dev. Four themes and 12 project pages, deployed to GitHub Pages on every push to main.

> On the [home page](../../#projects), this project opens a little differently (intentional recursion included). Give it a try.

---

## Overview

**Project constellation**  
A hand-written Canvas 2D galaxy map. Projects orbit the hub, hovering a star brings its skills into focus, and it works with the keyboard.

**Themes**  
Nebula, Matrix, Ember and Paper, each with its own canvas effects, defined once and shared by the home page and every project page.

**Project pages**  
Each case study is a Markdown file, built into a static HTML page by a Node script on every deploy.

**Performance**  
Animations pause when they're off screen, static backgrounds are baked into a single image so they cost nothing per frame, and every effect respects reduced-motion settings.
