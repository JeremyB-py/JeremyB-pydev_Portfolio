import { escape } from "./metadata.mjs";

// The featured names and their order come from the animated scenes.
const work = {
  trellan: {
    role: "Co-lead developer",
    status: "In production",
    result: "Most pages load 2–3× as fast, some up to 9×.",
    icon: "M2 11 12 3l10 8M5 9v12h14V9M9 21v-8h6v8",
  },
  darkstock: {
    role: "Game developer",
    status: "In development",
    result: "Players scan real barcodes to recruit creatures.",
    icon: "M4 4h16v16H4zM8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1",
  },
  clipspan: {
    role: "Developer",
    status: "Open testing",
    result: "Synced clipboards across Android, Linux and Windows.",
    icon: "M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12h8m-8 4h5",
  },
  "wrinkle-website": {
    role: "Full-stack developer",
    status: "In production",
    result: "Built the booking site and the tools that run the studio.",
    icon: "M3 6h18v15H3zM7 3v6m10-6v6M3 11h18M9 16l2 2 4-4",
  },
  "zap-contributions": {
    role: "Contributor",
    status: "Merged",
    result: "Shipped three fixes for Linux users and local AI models.",
    icon: "M2 4h20v16H2zM6 9l3 3-3 3m6 0h5",
  },
  "likely-cause": {
    role: "Developer",
    status: "Shelved",
    result: "Combined health checks and provider reports to trace outages.",
    icon: "M2 12h5l3-8 4 16 3-8h5",
  },
  cinderspark: {
    role: "Founder",
    status: "Live",
    result: "One spark guides visitors through three 3D worlds.",
    icon: "M12 2c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 1-5 2-6l1 3c2-2 3-5 3-9ZM12 12l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z",
  },
  "wrinkle-crm": {
    name: "Wrinkle Witch CRM",
    status: "Internal tool",
    role: "Developer",
    result: "Gave the studio one place to manage its product catalog.",
    icon: "M3 6h18v4H3zM5 10v11h14V10M9 14h6M6 3h12",
  },
  "referral-tracker": {
    name: "Referral Tracker",
    status: "Internal tool",
    role: "Developer",
    result: "Linked client referrals to printable, branded cards.",
    icon: "M2 5h20v14H2zM6 10h4m-4 4h6m3-3 2 2 3-4",
  },
  portfolio: {
    name: "jeremyb.dev",
    status: "Live",
    label: "Portfolio",
    role: "Designer & developer",
    result: "Built an interactive ferrofluid vine that follows your scroll.",
    icon: "M5 21C5 13 13 9 18 6M8 14C4 14 2 9 3 5q6 1 6 7M12 11Q10 3 21 3q0 10-9 8M6 18q7-5 13-1-7 7-13 1",
  },
  ossg: {
    name: "OSSG",
    status: "Playable",
    role: "Game developer",
    result: "Made a 2018 platformer playable with touch and gamepad controls.",
    icon: "M7 6h10q4 0 5 11 0 4-6-2H8q-6 6-6 2Q3 6 7 6M6 11h4m-2-2v4m7-1h.1m2-2h.1",
  },
  claip: {
    name: "Learning AI",
    status: "Prototype",
    role: "Developer",
    result: "Added checkpoints and rollback to a prototype knowledge store.",
    icon: "M4 5v6h6M4 11a8 8 0 1 1 2 7M12 8v5l3 2",
  },
  blockchain: {
    name: "Toy Blockchain",
    status: "Prototype",
    role: "Developer",
    result: "Built a Python prototype that syncs blocks between nodes.",
    icon: "M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5 10-5M12 12v10M7 5l10 5",
  },
  agricultural: {
    name: "Crop forecasts",
    status: "Study",
    role: "Data analyst",
    result: "Modeled crop yields using regression and time series.",
    icon: "M4 21V4m0 17h17M8 16l4-6 3 2 6-8m-5 0h5v5",
  },
  powerbi: {
    name: "Power BI",
    status: "Nonprofit project",
    role: "Data analyst",
    result:
      "Brought a nonprofit’s donations, events and volunteer data into one dashboard.",
    icon: "M3 21v-7h6v7zm6 0V9h6v12zm6 0V3h6v18z",
  },
};

export function studyList(projects, manifest) {
  const featured = new Map(projects.map(({ slug, name }) => [slug, name]));
  const sources = new Map(manifest.map((s) => [s.slug, s]));
  return [...new Set([...featured.keys(), ...sources.keys()])].map((slug) => {
    const source = sources.get(slug);
    const entry = work[slug];
    if (!source || !entry)
      throw Error("Missing case study details for " + slug);
    const stack = source.tech.slice(0, 2).filter((t) => t !== "Open Source");
    return {
      ...source,
      ...entry,
      name: featured.get(slug) ?? entry.name,
      stack: stack.join(" · "),
    };
  });
}

export function studyIndex(studies) {
  return `<div id="case-studies" role="navigation" aria-labelledby="study-title">
    <h2 id="study-title">case_studies(<em>${studies.length}</em>)</h2>
    <div class="study-links">${studies
      .map(
        ({ slug, name, icon, label }) =>
          `<a href="projects/${slug}/index.html"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg><span>${escape(label ?? name)}</span></a>`,
      )
      .join("")}</div>
    <p>My projects take root in real thought. Each grows into its own branch, and together they bring the vine into bloom.</p>
  </div>`;
}
