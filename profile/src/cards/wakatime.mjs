import { text, label, anim, sq, rollNumber, delayed, shapes, deco, fmt } from "../render/svg.mjs";
import { width, truncate } from "../render/fonts.mjs";
import { LOUD, PAL, R } from "../render/theme.mjs";
import { W } from "./kit.mjs";

const C = LOUD.wakatime;

export function tiles({ stats, profile }) {
  const wk = stats.wakatime;
  if (wk && profile.wakatime?.url) {
    const title = `${fmt(wk.hours)} hours of coding tracked on WakaTime`;
    const metrics = {
      title, label: `WakaTime · ${wk.since || "all time"}`,
      value: wk.hours, caption: "hours in the editor", note: wk.dailyAvg && `${wk.dailyAvg} a day on average`,
      groups: [["Languages", wk.languages], ["Editors", wk.editors], ["OS", wk.os]],
    };
    return [{ key: "wakatime", slot: "half", group: "time", href: profile.wakatime.url, alt: title, draw: () => draw(metrics) }];
  }

  const { weekday, activeDays, currentStreak } = stats.activity;
  const total = stats.recent.contributions;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    .map((name, i) => ({ name, pct: total ? Math.round(weekday[i] * 100 / total) : 0 }));
  const title = `${activeDays} days with GitHub contributions in the last 12 months`;
  const metrics = {
    title, label: "GitHub activity · last 12 months", value: activeDays, caption: "days with contributions",
    note: `${currentStreak}-day current streak · share by weekday`,
    groups: [["Mon–Wed", days.slice(1, 4)], ["Thu–Fri", days.slice(4, 6)], ["Weekend", [days[6], days[0]]]],
  };
  return [{ key: "rhythm", slot: "half", group: "time", href: `https://github.com/${profile.handle}#contribution-activity`, alt: title, draw: () => draw(metrics) }];
}

export const ROW_H = 420;

function draw(metrics) {
  const w = W.half, h = ROW_H, P = R.pad + 8;
  let b = anim(label(P, P + 14, metrics.label, { fill: C.sub }), "rise");
  const n = fmt(metrics.value);
  b += anim(rollNumber(P - 5, P + 30 + 96, n, { size: 120, fill: C.fg, delay: 0.25 }), "rise");
  b += anim(text(P, P + 30 + 96 + 32, metrics.caption, { f: "display", size: 26, fill: C.fg }), "rise");
  if (metrics.note) b += anim(text(P, P + 30 + 96 + 56, metrics.note, { f: "mono", size: 12, fill: C.sub }), "rise");

  // three columns of horizontal bars: languages, editors, OS (3 rows each)
  const top = P + 30 + 96 + 86;
  const iw = w - R.pad * 2, ih = h - R.pad - top;
  let c = sq(0, 0, iw, ih, { fill: PAL.ink, opacity: 0.1 });
  const pad = 16, gap = 14, colW = (iw - pad * 2 - gap * 2) / 3;
  metrics.groups.forEach(([name, rows], gi) => {
    const x0 = pad + gi * (colW + gap);
    let yy = 28;
    c += label(x0, yy, name, { fill: C.sub, size: 9.5 });
    yy += 10;
    rows.slice(0, 3).forEach((r, i) => {
      c += text(x0, yy + 16, truncate(r.name, "semibold", 12, colW - 34), { f: "semibold", size: 12, fill: C.fg });
      c += text(x0 + colW, yy + 16, `${r.pct}%`, { f: "mono", size: 10, fill: C.sub, anchor: "end" });
      c += sq(x0, yy + 23, colW, 6, { r: "pill", fill: PAL.ink, opacity: 0.12 });
      c += delayed(sq(x0, yy + 23, Math.max(6, (colW * r.pct) / 100), 6, { r: "pill", fill: PAL.ink }), "sweep", 0.6 + gi * 0.15 + i * 0.06);
      yy += 42;
    });
  });
  b += anim(c, "rise", R.pad, top);

  const decor =
    deco(shapes.blob(w - 50, 80, 110, PAL.pink, 0.75), "fade", 0) +
    deco(shapes.wedge(w, 0, 120, PAL.paper, 90, 180), "drift", 0.2) +
    deco(shapes.rings(w - 60, 150, 26, PAL.ink, 3, 12, 1.5, 0.25), "spin", 0.4, true) +
    shapes.grain(w, h, 0.07);
  return { w, h, body: b, decor, bg: C.bg, title: metrics.title };
}
