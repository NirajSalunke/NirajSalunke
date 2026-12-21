import { anim, cell, drawAttrs, fmt, label, sq, text } from "../render/svg.mjs";
import { PAL, R } from "../render/theme.mjs";
import { W } from "./kit.mjs";

const P = R.pad + 12;
const accent = (theme) => theme.name === "dark" ? PAL.lime : PAL.blue;

export function tiles({ profile, stats }) {
  const github = `https://github.com/${profile.handle}`;
  return [
    { key: "overview", group: "extra-summary", slot: "half", href: github, alt: "GitHub overview", draw: (theme) => overview(stats, theme) },
    { key: "language-breakdown", group: "extra-summary", slot: "half", href: `${github}?tab=repositories`, alt: "Language breakdown", draw: (theme) => languages(stats, theme) },
    { key: "contribution-snake", slot: "full", href: `${github}#contribution-activity`, alt: "Animated contribution snake", draw: (theme) => snake(stats.recent.days, theme) },
    { key: "activity-graph", slot: "full", href: `${github}#contribution-activity`, alt: "Contribution activity over the last 31 days", draw: (theme) => activityGraph(stats.recent.days.slice(-31), theme) },
  ];
}

function overview(stats, theme) {
  const w = W.half, h = 218;
  let body = anim(text(P, 48, "GitHub overview", { f: "display", size: 25, fill: theme.text }), "rise");
  const totals = [
    ["Contributions", stats.allTime.contributions], ["Public repos", stats.repos.public],
    ["Stars", stats.repos.stars], ["Followers", stats.followers],
  ];
  totals.forEach(([name, count], i) => {
    const x = P + (i % 2) * ((w - 2 * P) / 2);
    const y = 93 + Math.floor(i / 2) * 70;
    body += anim(label(x, y, name, { fill: theme.muted }) +
      text(x, y + 32, fmt(count), { f: "display", size: 25, fill: accent(theme) }), "rise");
  });
  return { w, h, body, bg: theme.surface, stroke: theme.stroke, title: "GitHub overview" };
}

function languages(stats, theme) {
  const w = W.half, h = 218;
  let body = anim(text(P, 48, "Language breakdown", { f: "display", size: 25, fill: theme.text }), "rise");
  const shown = stats.languages.slice(0, 4);
  shown.forEach(({ name, pct }, i) => {
    const y = 84 + i * 33;
    body += anim(text(P, y, name, { f: "semibold", size: 13, fill: theme.text }) +
      text(w - P, y, `${pct}%`, { f: "mono", size: 11, anchor: "end", fill: theme.muted }), "rise");
    body += sq(P, y + 8, w - 2 * P, 5, { r: "pill", fill: theme.track });
    body += anim(sq(0, 0, (w - 2 * P) * pct / 100, 5, { r: "pill", fill: accent(theme) }), "sweep", P, y + 8);
  });
  return { w, h, body, bg: theme.surface, stroke: theme.stroke, title: "Language breakdown" };
}

function snake(days, theme) {
  const w = W.full, h = 224, top = 70;
  const offset = days[0].weekday;
  const columns = Math.ceil((offset + days.length) / 7);
  const pitch = (w - 2 * P) / columns;
  const max = Math.max(1, ...days.map((day) => day.contributionCount));
  const duration = 9;
  const routeSize = columns * 7;
  const routeTime = (col, row) => (row * columns + (row % 2 ? columns - 1 - col : col)) / (routeSize - 1);
  let body = text(P, 48, "Contribution snake", { f: "display", size: 25, fill: theme.text });
  for (const [i, day] of days.entries()) {
    const col = Math.floor((i + offset) / 7), row = (i + offset) % 7;
    const opacity = day.contributionCount ? 0.23 + 0.77 * Math.sqrt(day.contributionCount / max) : 1;
    const fill = day.contributionCount ? accent(theme) : theme.track;
    const drawing = cell(P + col * pitch, top + row * pitch, pitch - 2, fill, opacity);
    body += day.contributionCount
      ? `<g class="snake-food" style="--arrival:${(duration * routeTime(col, row)).toFixed(3)}s">${drawing}</g>`
      : drawing;
  }
  const frames = [];
  for (let row = 0; row < 7; row++) {
    const left = row % 2 ? columns - 1 : 0;
    for (const col of [left, columns - 1 - left]) {
      frames.push(`${(100 * routeTime(col, row)).toFixed(3)}%{opacity:1;transform:translate(${(col * pitch).toFixed(2)}px,${(row * pitch).toFixed(2)}px)}`);
    }
  }
  body += `<style>.snake-segment{opacity:0}
    @media(prefers-reduced-motion:no-preference){
      .snake-segment{animation:snake-path ${duration}s var(--delay) linear}
      .snake-food{animation:snake-bite .65s var(--arrival) ease-out}
      @keyframes snake-path{${frames.join("")}}
      @keyframes snake-bite{20%{opacity:0}}
    }</style>`;
  for (let i = 3; i >= 0; i--) {
    const segment = cell(P + 1, top + 1, pitch - 4, theme.name === "dark" ? PAL.pink : PAL.violet, 1 - i * 0.14);
    body += `<g class="snake-segment" style="--delay:${i * 0.045}s">${segment}</g>`;
  }
  const total = days.reduce((count, day) => count + day.contributionCount, 0);
  body += label(P, h - 22, `${fmt(total)} contributions in the last 12 months`, { fill: theme.muted });
  return { w, h, body, bg: theme.surface, stroke: theme.stroke, title: "Animated contribution snake" };
}

function activityGraph(days, theme) {
  const w = W.full, h = 278, chartTop = 84, base = 220;
  const peak = Math.max(1, ...days.map((day) => day.contributionCount));
  const points = days.map((day, i) => [
    P + i * (w - 2 * P) / Math.max(days.length - 1, 1),
    base - day.contributionCount * (base - chartTop) / peak,
  ]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  let body = text(P, 46, "Contribution activity", { f: "display", size: 25, fill: theme.text });
  body += label(w - P, 44, "Last 31 days", { fill: theme.muted, anchor: "end" });
  body += `<path d="${line}L${w - P} ${base}H${P}Z" fill="${accent(theme)}" opacity=".14"/>`;
  body += `<path d="${line}" fill="none" stroke="${accent(theme)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"${drawAttrs(0.2)}/>`;
  points.forEach(([x, y], i) => {
    if (i % 5 === 0 || i === points.length - 1) {
      body += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${accent(theme)}"/>`;
      body += label(x, base + 26, days[i].date.slice(5), { fill: theme.muted, anchor: "middle", size: 10 });
    }
  });
  return { w, h, body, bg: theme.surface, stroke: theme.stroke, title: "Contribution activity over the last 31 days" };
}
