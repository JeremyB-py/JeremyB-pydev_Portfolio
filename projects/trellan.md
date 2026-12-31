# Trellan : Brokerage Platform for Adealia

**Trellan** is Adealia's platform for real estate brokerages. Brokers and office staff use it to track licenses and continuing education, move people through onboarding and offboarding, run events, and ask an assistant questions that it answers from the firm's own documents, with the source cited. I work on it remotely through my studio, [CinderSpark](https://www.cinderspark.dev/), as one of its two lead developers.

**Status:** In production and used daily by 800+ brokers. Ongoing contract since November 2026.

Brokerages use Trellan as a private internal system. To protect client data, I captured every screenshot in this case study using a demo version with fictional brokers and license records.

---

## A broker’s renewal

Bea has 58 days to renew her license. She’s submitted 12 hours of coursework, but only six count so far. I wanted her to see which hours were still waiting for review and what she could do next.

<div class="demo-gallery">
  <figure>
    <figcaption>See the deadline</figcaption>
    <a href="../media/trellan/renewal-reminder.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/trellan/renewal-reminder-desktop.png" width="1250" height="814">
        <img src="../media/trellan/renewal-reminder.png" width="780" height="1612" alt="Bea’s Trellan home screen flags her New Mexico license renewal and links to her course hours.">
      </picture>
    </a>
  </figure>
  <figure>
    <figcaption>Check the hours</figcaption>
    <a href="../media/trellan/course-hours.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/trellan/course-hours-desktop.png" width="1250" height="814">
        <img src="../media/trellan/course-hours.png" width="780" height="1612" alt="Six hours approved, six awaiting licensing review and 24 still needed. The next step is to make up a core course.">
      </picture>
    </a>
  </figure>
  <figure>
    <figcaption>Find a course</figcaption>
    <a href="../media/trellan/course-search.png">
      <picture>
        <source media="(min-width: 721px)" srcset="../media/trellan/course-search-desktop.png" width="1250" height="814">
        <img src="../media/trellan/course-search.png" width="780" height="1612" alt="The approved-course list opens with Core Course already in the search field and a New Mexico course in the results.">
      </picture>
    </a>
  </figure>
</div>

Select any image to see it full size.

## Overview

Trellan began as a knowledge hub with an AI assistant and grew into a multi-tenant operations platform:

- **Licensing and continuing education:** course approvals, a review queue, and a compliance console for licensing staff
- **Onboarding and offboarding:** step-by-step journeys for new and departing brokers, with invitations and a people roster
- **Events:** a calendar, a calendar feed, and reminders that escalate when nobody responds
- **Assistant:** answers from the firm's own documents using hybrid keyword and vector search, with citations to the document and page
- **Notifications:** email and web push, and an installable app for phones

The other lead developer built the first version from August to October 2026. I joined in November, and since then I have worked across most of the app.

---

## What I've built

### Compliance and a second state

My largest area is continuing education and licensing: course approvals, the review queue, the compliance console, and the rules for each license cycle. I also added Colorado as a second state, which meant routing each person to the right supervising broker per state, letting people who work in both states choose one at sign-in, and splitting the document library by state.

<figure>
  <a href="../media/trellan/licensing-view-phone.png">
    <picture>
      <source media="(min-width: 721px)" srcset="../media/trellan/licensing-view.png" width="1250" height="814">
      <img src="../media/trellan/licensing-view-phone.png" width="780" height="1612" alt="Bea’s continuing education record in Trellan’s view for licensing staff.">
    </picture>
  </a>
  <figcaption>When licensing staff open Bea’s record from the work queue, they see the same six approved hours and six pending hours she sees.</figcaption>
</figure>

### Speed

I made the server answer about twice as fast on average, and the slowest admin page went from 1.6 s to 0.5 s. Static files are now requested at their version and cached for a year, so after a deploy a browser fetches only what changed, and the icon font went from 2.36 MB to 69 KB by keeping only the icons the app uses.

### Releases

I introduced semantic versioning (the app's version shows in the footer) and a nightly release from staging to production that takes a backup first. Before a release restarts the app, a site admin posts a maintenance banner so nobody is caught mid-task.

### A feedback loop for AI agents

Trellan has feedback built into every page. I added an API that lets my AI coding agents read that feedback, draft replies, and triage it, and that links each note to its Linear ticket. A person still sends every reply, and a note stays open until someone answers the person who wrote it.

### Security

I worked through the findings of a security audit: form tokens tied to the sign-in and firm, limits on uploads and archives, location data stripped from uploaded photos, and fixes to what one firm's users can see or change at another firm.

### Working with the client

I work directly with the client brokerage's COO, so the issues brokers run into reach me quickly and fixes go out in the next release.

---

## How I work on it

Most of my changes are written by a small crew of Claude Code sessions that I coordinate: one plans and reviews, others build features, fix bugs, and investigate. Every change gets a written plan, a review, and tests before it merges, and I decide what ships.

The team is remote: the other lead developer and I review each other's merge requests in GitLab, track the work in Linear, and since November I've handled most of the merges and releases.

---

## Stack

- **Backend:** Python 3.12, Flask, gunicorn
- **Data:** PostgreSQL 16 with pgvector
- **Assistant:** OpenAI embeddings, hybrid keyword and vector search, Anthropic Claude
- **Frontend:** server-rendered pages with JavaScript, installable as a phone app
- **Delivery:** GitLab CI, Docker, Dokku on DigitalOcean, Cloudflare
- **Testing:** pytest (3,400+ tests) and Playwright browser walkthroughs
- **Tracking:** Linear

---

## Repository

The codebase belongs to Adealia and is private. More about the studio: [cinderspark.dev](https://www.cinderspark.dev/).

---

## Skills Demonstrated

- Shipping features into a production app with real daily users
- Multi-tenant data rules and per-state compliance logic
- Performance work measured before and after
- Release engineering: versioning, nightly releases, maintenance notices
- Coordinating AI coding agents with plans, reviews, and tests
- Remote teamwork: merge-request review, shared tickets, and releases
- Working directly with a client's operations lead
