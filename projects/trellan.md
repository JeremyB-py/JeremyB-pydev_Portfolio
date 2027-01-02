# Trellan: Brokerage software for Adealia

**800+ real estate brokers** use Trellan daily. They track license renewals, sign up for events and ask questions about firm policies. The assistant cites the document and page behind each answer.

I joined through [CinderSpark](https://www.cinderspark.dev/) in November 2026 as one of two lead developers. I set priorities with the brokerage’s COO and handle most merges and releases.

The screenshots below come from a demo with fictional brokers and license records. The production system is private.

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

## What I bring to a client meeting

Before we meet, I break the work into steps and write down what I need to know for each one. Then I try to cross questions off the list. If I can find an answer in the code or work it out with the developers integrating another app, I do that first.

Take a broker with two licenses. I can work out how to store both records. What I need to ask the brokerage is **whether the same person supervises that broker in both states**. The answer changes what people see when they sign in.

I also start looking into work I think we’ll need soon. A few times, someone has suggested an audit or asked us to scope a feature and I’ve been able to bring findings from an investigation I started days earlier.

## Designing for the next state

Trellan originally assumed everyone worked in one state. When we added Colorado, I wanted the next rollout to take less work. I redesigned licensing so that adding a state triggers the common setup automatically. The brokerage can still use different supervisors, document libraries and renewal rules in each state.

For brokers licensed in multiple states, that design comes down to one choice at sign-in. They pick the state they’re working in and see the right supervisor and documents.

I also worked on course approvals, the staff review queue and the rules that decide which continuing education hours count toward a renewal. That’s why Bea can see the difference between hours she’s submitted and hours she can count.

<figure>
  <a href="../media/trellan/licensing-view-phone.png">
    <picture>
      <source media="(min-width: 721px)" srcset="../media/trellan/licensing-view.png" width="1250" height="814">
      <img src="../media/trellan/licensing-view-phone.png" width="780" height="1612" alt="Bea’s continuing education record in Trellan’s view for licensing staff.">
    </picture>
  </a>
  <figcaption>When licensing staff open Bea’s record from the work queue, they see the same six approved hours and six pending hours she sees.</figcaption>
</figure>

## When something can’t wait

When the COO flags an urgent bug or a missing feature, I usually respond within minutes. My first question is what someone is trying to get done and what’s stopping them. That tells me whether I can keep other work moving in parallel or need to put it down and focus on the issue.

Sometimes several reports turn out to be the same problem. That’s the story behind the house on my homepage. I traced what looked like separate bugs to a shared piece of code. One change fixed them all.

For everyday feedback, I built an API that connects reports from inside Trellan to Linear tickets. Coding agents can sort the reports and draft replies. A person reviews and sends each response, and the note stays open until someone answers the broker.

## What has to pass before release

I often start a change on my phone. I dictate a plan, break the work into tasks and ask coding agents to investigate open questions. I use separate Claude Code profiles for investigation, implementation and review.

When I sit down at my desk, I can pick up where I left off. I keep design notes, screenshots and test results together so I can compare what changed with what I asked for. The other lead and I review each other’s merge requests in GitLab. I decide which changes I’m ready to ship.

**Fast checks come first.** The full suite has more than 3,400 pytest tests, plus Playwright walkthroughs. When the pipeline slows down, I look for tests that cover the same behavior and remove redundant ones. I also maintain the Git worktrees and databases used for parallel development and testing.

**Most changes go through the development branch first.** I automated the nightly release from staging. If the tests fail, the release stops. Before a deployment, the pipeline backs up the database and a site admin posts a maintenance notice so brokers know when the app will restart.

## Performance and security

Most pages now load **2–3× as fast**, with speedups of **up to 9×** on some pages. For example, an admin page that took 1.6 seconds now loads in 0.5 seconds.

I also looked at what brokers had to download after each release. I reduced the icon font from 2.36 MB to 69 KB by keeping only the icons we use. Versioning static files lets browsers reuse unchanged assets after a deployment.

I addressed security audit findings around access between firms, tied form tokens to the user’s session and firm, limited uploads and archives, and stripped location data from uploaded photos.

## Stack

- **Backend:** Python 3.12, Flask, gunicorn
- **Data:** PostgreSQL 16
- **Assistant:** OpenAI embeddings, hybrid keyword and vector search, Anthropic Claude
- **Frontend:** server-rendered pages with JavaScript, installable as a phone app
- **Delivery:** GitLab CI, Docker, Dokku on DigitalOcean, Cloudflare
- **Testing:** pytest (3,400+ tests) and Playwright browser walkthroughs
- **Tracking:** Linear

---

Adealia owns the private codebase. [See how I built the CinderSpark site](./cinderspark.md) or [visit the studio](https://www.cinderspark.dev/).
