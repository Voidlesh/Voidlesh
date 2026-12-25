// Renders the README header: a black hole whose disc is made of real GitHub contributions.
// Usage: GITHUB_TOKEN=... node scripts/void.mjs <username>
import { mkdirSync, writeFileSync } from "node:fs";
import { HOLE, LETTERS } from "./wordmark.mjs";

const USERNAME = process.argv[2] ?? "Voidlesh";
const TOKEN = process.env.GITHUB_TOKEN;
const OUT_DIR = "assets";

const WIDTH = 840;
const HEIGHT = 320;
const TILT = -14; // degrees
const SQUASH = 0.27; // how flat the disc looks from our angle
const INNER = HOLE.r * 1.22;
const OUTER = HOLE.r * 3.35;
const BANDS = 7;
const MAX_PARTICLES = 3000; // keeps the file small on very busy years
const FASTEST_ORBIT = 14; // seconds for the innermost band
const STARS = 46;

const THEMES = {
  dark: { text: "#f0f6fc", hole: "#000000", ring: "#ede9fe", glow: "#8b5cf6", glowOpacity: 0.7, star: "#c9d1d9", disc: ["#ffffff", "#ddd6fe", "#a78bfa", "#8b5cf6"] },
  light: { text: "#1f2328", hole: "#0b0712", ring: "#7c3aed", glow: "#8b5cf6", glowOpacity: 0.35, star: "#8c959f", disc: ["#c4b5fd", "#a78bfa", "#8b5cf6", "#7c3aed"] },
};

async function fetchDailyCounts() {
  if (!TOKEN) throw new Error("GITHUB_TOKEN is not set");
  const query = `query($login: String!) {
    user(login: $login) {
      contributionsCollection { contributionCalendar { weeks { contributionDays { contributionCount } } } }
    }
  }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login: USERNAME } }),
  });
  if (!res.ok) throw new Error(`GitHub API responded ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GitHub API error: ${JSON.stringify(json.errors)}`);
  return json.data.user.contributionsCollection.contributionCalendar.weeks
    .flatMap((week) => week.contributionDays)
    .map((day) => day.contributionCount);
}

// Seeded, so the picture only changes when the contributions do.
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const point = (radius, angle) => `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`;

// One streak per contribution. The oldest circle closest to the hole.
function discBands(total) {
  const random = createRandom(7);
  const count = Math.min(total, MAX_PARTICLES);
  const streaks = Array.from({ length: count }, (_, i) => {
    const age = (i + random()) / count;
    const radius = INNER + (OUTER - INNER) * age ** 0.8;
    const start = random() * Math.PI * 2;
    const length = (6 + random() * 24) / radius;
    return { age, path: `M${point(radius, start)}A${radius.toFixed(1)} ${radius.toFixed(1)} 0 0 1 ${point(radius, start + length)}` };
  });
  return Array.from({ length: BANDS }, (_, band) =>
    streaks.filter(({ age }) => Math.min(BANDS - 1, Math.floor(age * BANDS)) === band).map(({ path }) => path).join(""),
  );
}

function orbitSeconds(band) {
  const radius = INNER + ((OUTER - INNER) * band) / (BANDS - 1);
  return FASTEST_ORBIT * (radius / INNER) ** 1.5; // Kepler's third law
}

function stars(theme) {
  const random = createRandom(42);
  return Array.from({ length: STARS }, () => {
    const [x, y, r, opacity] = [random() * WIDTH, random() * HEIGHT, 0.5 + random() * 0.9, 0.2 + random() * 0.5];
    return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" opacity="${opacity.toFixed(2)}"/>`;
  }).join("");
}

function render(total, theme) {
  const bands = discBands(total);
  const defs = bands.map((d, i) => `<path id="b${i}" d="${d}"/>`).join("");
  const spin = bands.map((_, i) => `.s${i}{animation-duration:${orbitSeconds(i).toFixed(1)}s}`).join("");
  const colorOf = (i) => theme.disc[Math.floor((i / BANDS) * theme.disc.length)];
  // Only behind the letters: in front, its clipped edge would show.
  const haze = `<circle r="${((INNER + OUTER) / 2.3).toFixed(1)}" fill="none" stroke="url(#haze)" stroke-width="${(OUTER - INNER).toFixed(1)}"/>`;
  const half = (clip) => `<g clip-path="url(#${clip})"><g transform="scale(1 ${SQUASH})">
      ${clip === "back" ? haze : ""}
      ${bands.map((_, i) => `<g class="s s${i}" stroke="${colorOf(i)}" stroke-width="${(5.6 - i * 0.35).toFixed(2)}" opacity="${(1 - i * 0.07).toFixed(2)}"><use href="#b${i}"/></g>`).join("")}
    </g></g>`;
  const place = `translate(${HOLE.x} ${HOLE.y}) rotate(${TILT})`;
  const reach = Math.ceil(OUTER * 1.2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="voidlesh, with a black hole as the o. ${total} contributions from the last year orbit it.">
  <style>.s{fill:none;stroke-linecap:round;transform-origin:0 0;animation:o linear infinite}${spin}@keyframes o{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.s{animation:none}}</style>
  <defs>
    ${defs}
    <radialGradient id="glow"><stop offset=".3" stop-color="${theme.glow}" stop-opacity="${theme.glowOpacity}"/><stop offset="1" stop-color="${theme.glow}" stop-opacity="0"/></radialGradient>
    <radialGradient id="haze" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${OUTER.toFixed(1)}"><stop offset=".34" stop-color="${theme.glow}" stop-opacity="${theme.glowOpacity}"/><stop offset="1" stop-color="${theme.glow}" stop-opacity="0"/></radialGradient>
    <clipPath id="back"><rect x="-${reach}" y="-${reach}" width="${reach * 2}" height="${reach}"/></clipPath>
    <clipPath id="front"><rect x="-${reach}" y="0" width="${reach * 2}" height="${reach}"/></clipPath>
  </defs>
  <g fill="${theme.star}">${stars(theme)}</g>
  <circle cx="${HOLE.x}" cy="${HOLE.y}" r="${(HOLE.r * 2).toFixed(1)}" fill="url(#glow)"/>
  <g transform="${place}">${half("back")}</g>
  <path d="${LETTERS}" fill="${theme.text}"/>
  <circle cx="${HOLE.x}" cy="${HOLE.y}" r="${HOLE.r}" fill="${theme.hole}" stroke="${theme.ring}" stroke-width="3"/>
  <g transform="${place}">${half("front")}</g>
</svg>
`;
}

const total = (await fetchDailyCounts()).reduce((sum, count) => sum + count, 0);
mkdirSync(OUT_DIR, { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) {
  writeFileSync(`${OUT_DIR}/void-${name}.svg`, render(total, theme));
}
console.log(`Rendered ${total} contributions`);
