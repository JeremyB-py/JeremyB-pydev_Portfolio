# Wrinkle Witch Website & Full-Stack Business Platform

I built the website and the tools that **The Wrinkle Witch** uses to run her skincare studio. Clients can choose treatments, book several services together and use referral credits. On the studio side, she can manage clients, products and rewards and see when appointments last synced with Square.

As the tools grew, I kept needing the same sign-in, database and Square integration code in different places. I moved the website, FastAPI backend, Streamlit apps and scheduled jobs into one repository so I could make those changes once.

---

## Booking flow

A first-time client can describe what they want from a facial, choose a budget and review a recommendation. Here, a $100 limit leads to the regular Essential Facial. Upgrades stay optional.

<div class="demo-gallery">
  <figure>
    <figcaption>Find a first facial</figcaption>
    <a href="../media/wrinkle_witch_website/booking-guide.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/booking-guide-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/booking-guide.png" width="780" height="1688" alt="The guide matches a $100 budget to the 60-minute Essential Facial.">
      </picture>
    </a>
  </figure>
  <figure>
    <figcaption>Review the options</figcaption>
    <a href="../media/wrinkle_witch_website/booking-services.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/booking-services-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/booking-services.png" width="780" height="1688" alt="The $100 regular facial is selected, with prices and durations for three optional upgrades.">
      </picture>
    </a>
  </figure>
</div>

The calendar shows the next three dates with room for the whole visit. Clients can book as guests or sign in, then review their details before confirming through Square.

<div class="demo-gallery">
  <figure>
    <figcaption>Choose a time</figcaption>
    <a href="../media/wrinkle_witch_website/booking-times.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/booking-times-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/booking-times.png" width="780" height="1688" alt="The first three available dates and a 10:30 AM appointment selected for January 15.">
      </picture>
    </a>
  </figure>
  <figure>
    <figcaption>Check the confirmation</figcaption>
    <a href="../media/wrinkle_witch_website/booking-confirmed.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/booking-confirmed-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/booking-confirmed.png" width="780" height="1688" alt="A sample confirmation for the Essential Facial at 10:30 AM Central on January 15.">
      </picture>
    </a>
  </figure>
</div>

The screenshots use the studio’s service menu with sample appointment and referral details. Select an image to see it full size.

## Overview

The platform has four main parts:

**Customer-facing website (Static HTML)**  
Hosted as static pages for speed and simplicity (ideal for branding/SEO). Public pages call backend APIs when needed (referrals, unsubscribe, specials).

**Backend API service (FastAPI)**  
A dedicated API layer that performs validation, business logic execution, and database writes. Deployed independently (Railway) and reachable via a stable subdomain.

**Internal admin apps (Streamlit)**  
Admin-facing tools for managing clients, referrals, specials/packages, and internal workflows. Protected behind database-backed authentication with roles.

**Scheduled jobs (`/jobs`)**  
Background tasks (credit expiration, quarterly reset/prizes, appointment sync) run via Railway cron; job status is visible and manually triggerable from the referral app.

All layers share reusable modules inside `/shared` (auth, Square OAuth helpers, domain/environment utilities, business_id handling, etc.).

---

## Architecture Highlights

### Monorepo Structure

- `homepage/` → Static site (Cloudflare Pages)
- `backend/` → FastAPI service (Railway)
- `referral_app/` → Streamlit internal admin + referral tooling
- `skincare_db/` → Streamlit product database tooling
- `jobs/` → Scheduled background jobs (Railway cron)
- `shared/` → Shared Python modules used across apps

### "Static UI + API Backend" Migration

A key evolution in this project was migrating client-facing flows away from Streamlit pages to static branded pages, while keeping the "real logic" in the backend:

- **Referral activation:** Static HTML form → POST `/api/referrals/activate` → database
- **Unsubscribe:** Static confirmation page → POST `/api/unsubscribe` → database update
- **Online booking:** Custom multi-step flow on `booking.html` (service, date/time, your info, secure card step, review) calling Square Bookings API and optional Square Web Payments SDK for card-on-file
- **QR codes** updated to point to stable, branded URLs on the main domain (instead of Streamlit routes)

This keeps customer experiences fast and consistent while still supporting server-side validation and logging.

---

## Key Features

| Category | Description |
|-----------|-------------|
| `Customer-Facing Website` | Static, fast-loading pages with a consistent brand design system; responsive layout + theme toggle (light/dark). Referral: dedicated landing page with URL parsing (`/ref/CODE` or `?code=CODE`), manual code entry fallback, and referral-program/leaderboard/terms pages. Unsubscribe confirmation with token/type parsing. Online booking on `booking.html` (multi-step flow, Square integration). Specials/packages slideshows; maintenance banners during scheduled job runs. |
| `Backend API Service (FastAPI)` | Production API deployed via Railway on `api.thewrinklewitch.com`. Endpoints: referral activation + referrer-info, unsubscribe (token-based), specials/featured/packages + analytics tracking; full booking API (create, list, get, update, cancel, availability, services, team-members, locations, payment-config). Strong API hygiene: Pydantic validation, clear status codes/errors, CORS via env, rate limiting. |
| `Square Bookings & Payments` | Multi-step booking flow: service selection (from Square Catalog when configured), date/time, your information (required allergies/special-requests, phone validation), secure card step (Square Web Payments SDK, tokenize, optional save-on-file), review and confirmation. Cancellation policy and payment-config endpoint for SDK init. Booking tokens for referral credits and pre-fill; single-use enforcement. |
| `Scheduled Jobs` | Credit expiration (daily), quarterly reset, quarterly prizes, and Square appointment sync run via Railway cron; single scheduler entry point checks due jobs. Job execution logged in DB; referral app has Job Status tab for history, health, and manual trigger. Maintenance status API for frontend banners during job runs. |
| `Shared Modules and Reusable Integrations` | Shared Square OAuth refactor: OAuth moved into `shared/square_auth.py`, token storage standardized with a token adapter protocol so each app can provide its own DB model/storage. Shared SquareManager focuses on Square API calls, while OAuth/token lifecycle lives in the shared auth module. Shared business_id handling: `get_business_id()` moved into `shared/business_id.py` to work in Streamlit, FastAPI, and CLI contexts. Domain/environment utilities: Shared helpers for staging vs production URL construction and routing-ready subdomain strategy. |
| `Security & Admin Tooling` | Database-backed authentication + roles: Upgraded from simple password checks to bcrypt password hashing, role-based access control (admin/user), and session persistence within Streamlit. Added an admin-only User Management page: create users, change passwords, delete users (with safety checks), optional login attempt rate limiting + failed login logging. OAuth flow safety: OAuth callback routes are configured to avoid auth interruptions during the Square connection handshake (prevents broken OAuth sessions). |
| `Specials / Packages System (Marketing Engine)` | A major feature addition is a full Specials/Deals management system that powers dynamic homepage content. Admin can create/edit specials (title, description, dates, featured/active flags) with optional images with automatic optimization (resize/compress for web). Frontend: `booking.html` and `index.html` show specials slideshows and featured specials (with fallback when none exist); clickable images route to booking/service links. Analytics tracking: View/click tracking events stored in the database, admin analytics dashboard with totals + CTR-style metrics + exports. A/B testing groundwork: Variant fields + traffic split logic exist in the backend layer, admin UI supports creating tests and comparing performance (frontend variant selection can be wired in as a next enhancement). |
| `Referral Program (Overhaul)` | Event-based status (invited → booked → completed), two-sided rewards, milestone bonuses (1/3/5/10/15/20/30/40/50 referrals), quarterly leaderboard with prizes, booking tokens with pre-filled links, fraud prevention (self-referral, new-client validation), automated email/SMS notifications. |
| `Staging & E2E` | Staging homepage (`staging.thewrinklewitch.com`) and API (`staging-api.thewrinklewitch.com`) with automatic env detection in `api-base.js`; Playwright E2E tests runnable against staging (`E2E_HOME_BASE` / `E2E_API_BASE`). |
| `Observability` | Structured JSON logging to stdout (Railway-visible); `X-Request-ID` on every response for log correlation; optional Sentry DSN for 5xx and unhandled exceptions. |
| `Security & SEO` | Favicon, `robots.txt`, and `sitemap.xml` served by backend; dotfile probe protection (410) for common scanner paths; user-agent logging; log rotation and file permissions. Security headers and sanitized errors across the API. Cloudflare DNS guidance: gray-cloud API subdomain for accurate client IP rate limiting. |
| `Testing & CI` | Component-level tests across the monorepo (shared modules, referral app, homepage HTML validation). CI with path-based filtering and PR support; git-based change detection for conditional test runs. |

---

## Tech Stack

- **Frontend (Public):** HTML · CSS · JavaScript (static site)
- **Admin UI:** Streamlit + custom styling
- **Backend:** FastAPI + Uvicorn
- **Data Layer:** PostgreSQL (prod) / SQLite (dev/testing) with SQLAlchemy models
- **Integrations:** Square OAuth, Bookings API, Catalog, Web Payments SDK (card tokenization); shared adapter design
- **Deployment:** Cloudflare Pages (static site) · Railway (API service + cron for scheduled jobs)
- **Tooling:** pytest · GitHub Actions CI · scheduled jobs (apscheduler/croniter) · structured monorepo

---

## Media

<div class="demo-gallery">
  <figure>
    <figcaption>Homepage</figcaption>
    <a href="../media/wrinkle_witch_website/Homepage.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/Homepage-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/Homepage.png" width="780" height="1688" alt="The Kirkwood studio and shortcuts to the first facial guide and online booking.">
      </picture>
    </a>
  </figure>
  <figure>
    <figcaption>Dark mode</figcaption>
    <a href="../media/wrinkle_witch_website/Darkmode.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/Darkmode-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/Darkmode.png" width="780" height="1688" alt="The same studio homepage with the dark theme turned on.">
      </picture>
    </a>
  </figure>
</div>

**FastAPI API Setup (CORS Middleware):** FastAPI initialization and `CORSMiddleware` setup for the production-facing service.  
![FastAPI API + CORS Middleware](../media/wrinkle_witch_website/api_main.png)

**FastAPI Docs (Specials Endpoints):** ReDoc view of the Specials/Packages endpoints used by the static site for homepage content.  
![FastAPI ReDoc - Specials](../media/wrinkle_witch_website/fastapi_redoc_specials.png)

**Admin Specials Manager:** Streamlit admin UI for creating and managing specials/packages content (marketing engine).  
![Admin Specials Manager](../media/wrinkle_witch_website/app_specials_manager.png)

**Admin User Management:** Admin-only UI for user management, supporting role-based access and bcrypt-backed authentication.  
![Admin User Management](../media/wrinkle_witch_website/app_user_management.png)

<div class="demo-gallery">
  <figure>
    <figcaption>Share a referral</figcaption>
    <a href="../media/wrinkle_witch_website/referral_html.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/referral_html-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/referral_html.png" width="780" height="1688" alt="The referral program explains how a client and a friend each get $20.">
      </picture>
    </a>
  </figure>
  <figure>
    <figcaption>Enter a code without the QR card</figcaption>
    <a href="../media/wrinkle_witch_website/manual_referral_entry.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/manual_referral_entry-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/manual_referral_entry.png" width="780" height="1688" alt="The referral form asks for a code, a name and either an email address or phone number.">
      </picture>
    </a>
  </figure>
  <figure>
    <figcaption>Book with a referral</figcaption>
    <a href="../media/wrinkle_witch_website/manual_referral_success.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/wrinkle_witch_website/manual_referral_success-desktop.png" width="1250" height="814">
        <img src="../media/wrinkle_witch_website/manual_referral_success.png" width="780" height="1688" alt="Sample activation message with a link to book a first visit.">
      </picture>
    </a>
  </figure>
</div>

**Referral Management (Admin):** Streamlit admin interface for managing and tracking referrals (Clients listed are test clients, not actual clients).  
![Referral Management](../media/wrinkle_witch_website/referral_management.png)

---

## Highlights

- Unified platform: static site, FastAPI backend, Streamlit admin apps, and scheduled jobs in one monorepo.
- Square Bookings and Web Payments SDK power online appointment booking with optional card-on-file and referral credit support.
- Referral program overhaul complete: event-based tracking, milestones, quarterly leaderboard/prizes, booking tokens, and fraud checks.
- Staging environment with Playwright E2E and structured logging for production debugging.
- Job dashboard and maintenance messaging keep operations visible without blocking the site.

---

## Repository

The repo is private.

Portfolio case study: [jeremyb.dev/projects/wrinkle-website/](https://jeremyb.dev/projects/wrinkle-website/)

---

## Skills Demonstrated

- Full-stack system design (static frontend + API backend + admin apps + scheduled jobs)
- Modular monorepo architecture with shared utilities
- FastAPI + Uvicorn services; Pydantic validation; CORS, rate limiting, and structured errors
- Payment and booking flows (Square Bookings API, Web Payments SDK, tokenization)
- PostgreSQL data modeling and production deployment debugging
- Secure auth patterns (bcrypt hashing, roles, admin tooling)
- API integration patterns (Square OAuth refactor + adapter interfaces)
- Marketing/analytics engineering (specials engine, tracking, A/B testing groundwork)
- JavaScript & responsive static UI (multi-step booking, theme toggle, slideshows)
- Cloudflare Pages (static site) + Railway (API, cron jobs, apscheduler/croniter)
- pytest & GitHub Actions CI (path-filtered pipelines, Playwright E2E on staging)
- QR codes, branded URLs, and customer-facing HTML flows (referral, unsubscribe)
- SEO & ops hygiene (robots.txt, sitemap, security headers, logging)

---

## Next Steps

- Customer accounts (v1.5) with contact-based credit lookup and booking UX improvements
- Wire A/B test variant selection into the homepage slideshow fetch logic
- Self-serve reschedule/cancel for bookings (contact-based flow in place for now)
- Build the "Endorsed Products" system to power the Shop page dynamically
- Continue hardening multi-tenant patterns (business_id from auth context/subdomain)

---
