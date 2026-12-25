// Renders the README activity graph: contributions of the last weeks, added up day by day.
// Usage: GITHUB_TOKEN=... node scripts/activity.mjs <username>
import { mkdirSync, writeFileSync } from "node:fs";
import { fetchDays, sumCounts } from "./contributions.mjs";

const USERNAME = process.argv[2] ?? "Voidlesh";
const OUT_DIR = "assets";
const WEEKS = 12;
const DAYS_PER_WEEK = 7;
const MAX_GRID_STEPS = 4;

const WIDTH = 600; // small, so the text stays readable when a phone scales the image down
const HEIGHT = 270;
const PLOT = { left: 46, right: 536, top: 50, bottom: 208 };
const WEEK_WIDTH = (PLOT.right - PLOT.left) / WEEKS;
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

const THEMES = {
  dark: { text: "#f0f6fc", muted: "#9198a1", grid: "#1c2128", line: "#3fb950" },
  light: { text: "#1f2328", muted: "#59636e", grid: "#eaeef2", line: "#1a7f37" },
};

// GitHub weeks start on Sunday, and so does the calendar. Only the current week can be shorter.
function lastWeeks(days) {
  const weeks = Array.from({ length: Math.ceil(days.length / DAYS_PER_WEEK) }, (_, i) =>
    days.slice(i * DAYS_PER_WEEK, (i + 1) * DAYS_PER_WEEK),
  );
  return weeks.slice(-WEEKS);
}

// Round grid steps (1, 2, 5, 10, 20, 50, ...), at most MAX_GRID_STEPS of them.
function gridStep(total) {
  const rough = Math.max(1, total / MAX_GRID_STEPS);
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((factor) => factor * power).find((step) => step >= rough);
}

const formatDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function render(weeks, theme) {
  const days = weeks.flat();
  const total = sumCounts(days);
  const title = `${total} contribution${total === 1 ? "" : "s"} in the last ${WEEKS} weeks`;
  const step = gridStep(total);
  const top = Math.max(1, Math.ceil(total / step)) * step;
  const y = (value) => PLOT.bottom - (value / top) * (PLOT.bottom - PLOT.top);
  const endX = PLOT.left + (WEEK_WIDTH / DAYS_PER_WEEK) * days.length;
  const weekCenter = (i) => (PLOT.left + WEEK_WIDTH * (i + 0.5)).toFixed(1);

  const grid = Array.from({ length: top / step + 1 }, (_, i) => i * step)
    .map((value) => `<path d="M${PLOT.left} ${y(value).toFixed(1)}H${endX.toFixed(1)}" stroke="${theme.grid}"/><text x="${PLOT.left - 8}" y="${(y(value) + 5).toFixed(1)}" text-anchor="end" fill="${theme.muted}">${value}</text>`)
    .join("");
  const points = Array.from({ length: days.length + 1 }, (_, i) => ({
    x: PLOT.left + (WEEK_WIDTH / DAYS_PER_WEEK) * i,
    y: y(sumCounts(days.slice(0, i))),
  }));
  const line = `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`;
  const end = points.at(-1);
  const labels = weeks
    .map((week, i) => {
      const added = sumCounts(week);
      const date = i % 2 === 1 ? `<text x="${weekCenter(i)}" y="256" fill="${theme.muted}">${formatDate(week[0].date)}</text>` : "";
      return `<text x="${weekCenter(i)}" y="233" font-size="16" font-weight="600" fill="${added ? theme.text : theme.muted}">${added ? `+${added}` : 0}</text>${date}`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="${FONT}" font-size="14" role="img" aria-label="${title}. New per week, oldest first: ${weeks.map(sumCounts).join(", ")}.">
  <text x="0" y="20" font-size="18" font-weight="600" fill="${theme.text}">${title}</text>
  ${grid}
  <path d="${line}V${PLOT.bottom}H${PLOT.left}Z" fill="${theme.line}" opacity=".15"/>
  <path d="${line}" fill="none" stroke="${theme.line}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${end.x.toFixed(1)}" cy="${end.y.toFixed(1)}" r="5.5" fill="${theme.line}"/>
  <text x="${(end.x + 10).toFixed(1)}" y="${(end.y + 6).toFixed(1)}" font-size="18" font-weight="700" fill="${theme.text}">${total}</text>
  <g text-anchor="middle">${labels}</g>
</svg>
`;
}

const weeks = lastWeeks(await fetchDays(USERNAME));
mkdirSync(OUT_DIR, { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) {
  writeFileSync(`${OUT_DIR}/activity-${name}.svg`, render(weeks, theme));
}
console.log(`Rendered ${sumCounts(weeks.flat())} contributions over ${weeks.length} weeks`);
