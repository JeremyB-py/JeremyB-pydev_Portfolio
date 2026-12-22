// Explicit local refresh. Keep API responses in memory, outside the site.
import { execFileSync, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { writeFile, rename } from "node:fs/promises";
import assert from "node:assert/strict";

const day = 86400000;
const end = Math.floor(Date.now() / day) * day;
const start = end - 365 * day;
const date = (ms) => new Date(ms).toISOString().slice(0, 10);
const counts = new Map(
  Array.from({ length: 365 }, (_, i) => [date(start + i * day), [null, 0]]),
);
function api(cli, args) {
  const value = execFileSync(cli, ["api", ...args], {
    encoding: "utf8",
    windowsHide: true,
  });
  return JSON.parse(value);
}
const gh = api("gh", [
  "graphql",
  "-f",
  `query=query {
  user(login:"JeremyB-py") {
    contributionsCollection(from:"${new Date(start).toISOString()}",to:"${new Date(end - 1000).toISOString()}") {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`,
]);
for (const week of gh.data.user.contributionsCollection.contributionCalendar
  .weeks)
  for (const d of week.contributionDays)
    if (counts.has(d.date)) counts.get(d.date)[0] = d.contributionCount;
const host = ["--hostname", "gitlab.com"];
const me = api("glab", [...host, "user"]);
assert.equal(me.username, "jeremyb.pydev", "Check the active GitLab profile");
const source = spawn(
  "glab",
  [
    "api",
    ...host,
    `events?after=${date(start - day)}&before=${date(end + day)}&per_page=100`,
    "--paginate",
    "--output",
    "ndjson",
  ],
  { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] },
);
const done = new Promise((resolve, reject) => {
  source.on("error", reject);
  source.on("close", resolve);
});
const seen = new Set();
for await (const line of createInterface({ input: source.stdout })) {
  if (!line.trim()) continue;
  const e = JSON.parse(line);
  const row = counts.get(date(Date.parse(e.created_at)));
  if (!row || e.author_id !== me.id || seen.has(e.id)) continue;
  seen.add(e.id);
  row[1]++;
}
assert.equal(await done, 0, "GitLab pagination failed");
assert(seen.size, "Empty GitLab feed. Keeping the existing calendar.");
const days = [...counts.values()];
assert(
  days.flat().every((n) => Number.isSafeInteger(n) && n >= 0),
  "Incomplete calendar",
);
const out = new URL("activity.json", import.meta.url);
const tmp = new URL("activity.json.tmp", import.meta.url);
await writeFile(tmp, JSON.stringify({ start: date(start), days }) + "\n");
await rename(tmp, out);
console.log(
  date(start),
  date(end - day),
  days.length,
  "days",
  days.reduce((n, d) => n + d[0], 0),
  "GitHub",
  seen.size,
  "GitLab",
);
