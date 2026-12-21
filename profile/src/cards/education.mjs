import { text, label, anim, tile, shapes, deco } from "../render/svg.mjs";
import { truncate } from "../render/fonts.mjs";
import { GROUP, accentText, R } from "../render/theme.mjs";
import { W } from "./kit.mjs";
import { careerHeight } from "./experience.mjs";

export function tiles({ profile }) {
  return [{ key: "education", slot: "half", group: "career", alt: "Education", draw: (t) => draw(profile, t) }];
}

function draw(profile, t) {
  const w = W.half, h = careerHeight(profile), P = R.pad + 8;
  const acc = accentText("education", t);
  let b = anim(label(P, P + 14, "Education", { fill: t.muted }), "rise");
  const y = P + 48, rowHeight = 110, gap = 12;
  const tw = w - R.pad * 2;
  profile.education.slice(0, 2).forEach((e, i) => {
    let c = tile(0, 0, tw, rowHeight, t);
    c += text(16, 31, truncate(e.school, "semibold", 16, tw - 32), { f: "semibold", size: 16, fill: t.text });
    c += text(16, 56, truncate(e.degree, "regular", 13, tw - 32), { size: 13, fill: t.muted });
    c += label(16, 84, e.year, { size: 10.5, fill: acc });
    b += anim(c, "rise", R.pad, y + i * (rowHeight + gap));
  });

  const decor = deco(shapes.rings(w + 6, -6, 34, GROUP.education.shape, 3, 12, 1.4, 0.7), "spin", 0.35);
  return { w, h, body: b, decor, bg: t.surface, stroke: t.stroke, title: "Education" };
}
