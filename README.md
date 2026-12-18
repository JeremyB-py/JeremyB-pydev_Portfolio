# Jeremy Brown · Full-Stack Engineer

The current portfolio is on **[jeremyb.dev](https://jeremyb.dev)**. This README is a snapshot for GitHub.

I build cross-platform systems, websites, apps, and LLM tooling through my studio, [CinderSpark](https://www.cinderspark.dev/). I'm currently a lead developer on [Trellan](https://jeremyb.dev/projects/trellan/), used daily by 800+ real estate brokers, and building [ClipSpan](https://jeremyb.dev/projects/clipspan/).

![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React%20Native](https://img.shields.io/badge/React%20Native-61DAFB?logo=react&logoColor=black)
![Kotlin](https://img.shields.io/badge/Kotlin-7F52FF?logo=kotlin&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-000000?logo=rust&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?logo=git&logoColor=white)

**Live site:** [jeremyb.dev](https://jeremyb.dev) · **Studio:** [cinderspark.dev](https://www.cinderspark.dev/) · **ClipSpan:** [clipspan.com](https://clipspan.com/)

---

## About

I'm a full-stack Python-first engineer and the founder of [CinderSpark](https://www.cinderspark.dev/), a software studio in St. Louis. After ten years in logistics, I bring a practical, process-driven approach to reliability and problem-solving.

Through CinderSpark I'm one of two lead developers on [Trellan](https://jeremyb.dev/projects/trellan/), Adealia's platform for real estate brokerages, which 800+ brokers use every day. I also build [ClipSpan](https://jeremyb.dev/projects/clipspan/), a local-first clipboard history and sync product for Android, Linux, and Windows, now in open testing, and [Darkstock](https://jeremyb.dev/projects/darkstock/), a barcode-scanning idle game for Android that's in development. My other work includes the Wrinkle Witch business platform, Likely Cause, and open-source contributions to the Zap terminal.

**Location:** St. Louis, MO (open to remote)

---

## Featured projects

Open a project on [jeremyb.dev](https://jeremyb.dev) for the full case study. Markdown sources also live in [`/projects`](./projects).

### Trellan: Brokerage Platform for Adealia

Client work through CinderSpark: a production platform 800+ real estate brokers use daily for licensing and continuing education, onboarding, events, and a document-grounded assistant.

- **Tech:** Python · Flask · PostgreSQL · pgvector · Claude · GitLab CI · Docker
- **Highlights:** One of two lead developers on a remote team since November 2026, with merge-request review in GitLab; CE and licensing compliance; Colorado as a second state; server responses about twice as fast; semantic versioning and nightly releases with a maintenance banner; a feedback API linked to Linear for AI coding agents
- Private client repository

[View on jeremyb.dev](https://jeremyb.dev/projects/trellan/)

### ClipSpan: Universal Clipboard Sync

One Android app plus Rust/Tauri desktop: clipboard history and sync for Android, Linux, and Windows, with first-run setup, signed updates, and optional E2E account.

- **Tech:** Kotlin · Rust · Tauri · Android · SQLite
- **Highlights:** One APK (companion + ClipSpan Keyboard); first-run wizards; signed desktop auto-updates; docked history picker; multimedia sync; offline-resilient history; optional E2E account + relay (v0.25.0, open testing)
- Private repository · Product site: [clipspan.com](https://clipspan.com/)

[View on jeremyb.dev](https://jeremyb.dev/projects/clipspan/)

### Darkstock: An Idle Game for Android

An idle game for Android from CinderSpark, in development: Godot 4.7, a Kotlin CameraX + ML Kit plugin that scans real barcodes, and bots that play simulated weeks to find bugs and tune pacing.

- **Tech:** Godot · GDScript · Kotlin · Android · ML Kit
- **Highlights:** Custom Android barcode-scanner plugin; deterministic idle simulation (offline catch-up matches live play); simulation bots in four player styles checked against a pacing guide; a novelty bot that flags boredom and overload; emulator checks each round
- Private repository · More at [cinderspark.dev](https://www.cinderspark.dev/#darkstock)

[View on jeremyb.dev](https://jeremyb.dev/projects/darkstock/)

### Wrinkle Witch Website & Multi-App Platform

Static site, FastAPI backend, Streamlit admin, scheduled jobs; Square Bookings, referrals, specials.

- **Tech:** Python · FastAPI · Streamlit · PostgreSQL · Railway · Cloudflare · HTML · CSS · JavaScript
- **Highlights:** Static customer site (Cloudflare Pages) + FastAPI (Railway); shared monorepo modules (auth, Square OAuth); Square Bookings; scheduled jobs and job dashboard; referral and specials flows
- Private repository

[View on jeremyb.dev](https://jeremyb.dev/projects/wrinkle-website/)

### Likely Cause: Dependency Health Dashboard

Mobile-first incident triage: custom health monitors, provider status, rule-based likely cause.

- **Tech:** Python · FastAPI · React Native · Expo · PostgreSQL · Docker
- **Highlights:** Monorepo (Expo Router mobile, FastAPI API, background worker); scheduled checks; provider status adapters; rule-based diagnosis engine; native Android/iOS home-screen widgets (v0.12.x)
- Private repository

[View on jeremyb.dev](https://jeremyb.dev/projects/likely-cause/)

### Office Supply Stealth Game

2018 Unity platformer: a discarded tape dispenser frames its ex-owner by piling office supplies on his desk. Playable in the browser as the original and as a 2026 AI-assisted modernization with gamepad, touch controls, bug fixes and tests.

- **Tech:** Unity · C# · WebGL · Input System · Claude Code
- **Highlights:** 2018 build preserved as is; Input System with gamepad and on-screen touch controls; eleven 2018 bugs fixed; scoring rules extracted with 22 unit tests; headless-browser playtest caught a WebGL-only bug; release build cut from 78 MB to 15.9 MB
- Private repository

[View on jeremyb.dev](https://jeremyb.dev/projects/ossg/) · [Play in browser](https://jeremyb.dev/games/ossg/modernized/)

### Zap: Open Source Contributions

Merged PRs to [zerx-lab/zap](https://github.com/zerx-lab/zap): BYOP agent tool execution, provider routing, Linux Settings paste.

- **Tech:** Rust · Open Source · BYOP AI
- **Highlights:** BYOP agent tool execution from JSON-in-text (#305); provider routing for OpenAI gpt-5.x, Anthropic, Ollama (#306); Linux Settings paste UX (#307)

[View on jeremyb.dev](https://jeremyb.dev/projects/zap-contributions/) · [zerx-lab/zap](https://github.com/zerx-lab/zap)

---

## Archive

Earlier experiments and smaller modules. Case studies are on the site.

- [Continuous Learning AI Prototype](https://jeremyb.dev/projects/claip/): Python experiment with JSON knowledge bases, checkpoints, and rollback
- [Toy Blockchain](https://jeremyb.dev/projects/blockchain/): Proof-of-work, transaction pool, and node sync in Python
- [Agricultural Forecasting Dashboard](https://jeremyb.dev/projects/agricultural/): Crop yield forecasting with regression, ARIMA, EDA, and Matplotlib
- [Power BI Non-Profit Dashboard](https://jeremyb.dev/projects/powerbi/): Multi-page dashboard for donor, event, and volunteer metrics
- [Wrinkle Witch CRM](https://jeremyb.dev/projects/wrinkle-crm/): Streamlit CRM with a product database and data pipelines, an internal app on the Wrinkle Witch platform
- [Referral Tracker Module](https://jeremyb.dev/projects/referral-tracker/): Referral tracking, PDF cards, and CSV sync for the Wrinkle Witch platform

---

## Supporting work

I also run local-LLM experiments (Phi-2 and Mistral-7B with LoRA/QLoRA), editor and Git automation, and a daily Ubuntu/Linux workstation.

---

## Technical skills

Languages, frameworks, and platforms I use regularly.

Python · FastAPI · Streamlit · React Native · Expo · HTML / CSS / JavaScript · Kotlin · Rust · SQL · PostgreSQL / SQLite · Pydantic · Pytest · REST APIs · Git · GitHub Actions · Railway · Cloudflare Pages · Playwright · Docker · Ubuntu · Linux · Cursor · VS Code

---

## Contact

Reach out for opportunities, collaborations, or questions about my work.

- **Email:** [contact@jeremyb.dev](mailto:contact@jeremyb.dev)
- **Studio:** [cinderspark.dev](https://www.cinderspark.dev/)
- **LinkedIn:** [linkedin.com/in/jeremyb-pydev](https://www.linkedin.com/in/jeremyb-pydev/)
- **GitHub:** [github.com/JeremyB-py](https://github.com/JeremyB-py)
- **Resume:** [View resume (PDF)](https://jeremyb.dev/docs/JeremyB_Resume.pdf)
- **Portfolio:** [jeremyb.dev](https://jeremyb.dev)

jeremyb.dev is the current portfolio. This README is a snapshot for GitHub.
