import { pathLength, samplePath } from './3c-lab-learning-core.mjs';

export const BALLS = [['cue', '手球（白）', '#FFFFFF'], ['o1', '第1的球（黄）', '#FACC15'], ['o2', '第2的球（赤）', '#F43F5E']];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function board(geo, title, options = {}) {
  const p = (q) => [60 + q[0] * 100, 60 + q[1] * 100];
  const pointList = (a) => a.map((q) => p(q).join(',')).join(' ');
  let s = '<svg class="l3-board' + (options.edit ? ' editable' : '') + '" viewBox="0 0 920 520" role="img" aria-label="' + esc(title) + '">';
  s += '<rect width="920" height="520" rx="10" fill="#171A22"/><rect x="42" y="42" width="836" height="436" rx="8" fill="#153F78"/><rect x="60" y="60" width="800" height="400" fill="#1E5AA8"/>';
  for (let x = 1; x < 8; x++) s += '<path d="M' + (60 + x * 100) + ',60V460" stroke="#FFFFFF" stroke-opacity=".1" stroke-dasharray="4 7"/><circle cx="' + (60 + x * 100) + '" cy="26" r="3" fill="#F3F4EF"/><circle cx="' + (60 + x * 100) + '" cy="494" r="3" fill="#F3F4EF"/>';
  for (let y = 1; y < 4; y++) s += '<path d="M60,' + (60 + y * 100) + 'H860" stroke="#FFFFFF" stroke-opacity=".1" stroke-dasharray="4 7"/><circle cx="26" cy="' + (60 + y * 100) + '" r="3" fill="#F3F4EF"/><circle cx="894" cy="' + (60 + y * 100) + '" r="3" fill="#F3F4EF"/>';
  if (options.edit) {
    for (let x = 0; x <= 8; x++) s += '<text x="' + (60 + x * 100) + '" y="48" text-anchor="middle" fill="#F3F4EF" font-size="17">' + x + '</text>';
    for (let y = 0; y <= 4; y++) s += '<text x="48" y="' + (66 + y * 100) + '" text-anchor="end" fill="#F3F4EF" font-size="17">' + y + '</text>';
  }
  if (options.trace && geo.pre) {
    s += '<polyline points="' + pointList(geo.pre) + '" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"/><polyline points="' + pointList(geo.post) + '" fill="none" stroke="#38BDF8" stroke-width="3.5" stroke-linejoin="round"/>';
    geo.marks.forEach((q, i) => {
      const [x, y] = p(q);
      const tx = Math.max(78, Math.min(842, x)), ty = Math.max(78, Math.min(442, y));
      s += '<circle cx="' + tx + '" cy="' + ty + '" r="13" fill="#38BDF8"/><text x="' + tx + '" y="' + (ty + 6) + '" text-anchor="middle" font-size="18" fill="#111827">' + (i + 1) + '</text>';
    });
  }
  let cue = geo.cue, o1 = geo.o1;
  if (options.fraction != null && geo.pre) {
    const full = geo.pre.concat(geo.post.slice(1)), contact = pathLength(geo.pre) / pathLength(full);
    cue = samplePath(full, options.fraction);
    o1 = samplePath(geo.ob, Math.max(0, (options.fraction - contact) / (1 - contact || 1)));
  }
  for (const [key, label, color] of BALLS.slice().reverse()) {
    const [x, y] = p(key === 'cue' ? cue : key === 'o1' ? o1 : geo.o2);
    if (options.edit && options.selectedBall === key) s += '<circle cx="' + x + '" cy="' + y + '" r="22" fill="none" stroke="#F3F4EF" stroke-width="2" stroke-dasharray="5 4"/>';
    s += '<g' + (options.edit ? ' data-ball-key="' + key + '"' : '') + '><circle cx="' + x + '" cy="' + y + '" r="12" fill="' + color + '" stroke="#111827" stroke-width="2"/><circle cx="' + (x - 3) + '" cy="' + (y - 4) + '" r="3.5" fill="#FFFFFF" fill-opacity=".55"/>' + (options.edit ? '<circle cx="' + x + '" cy="' + y + '" r="25" fill="transparent"/>' : '') + '</g>';
  }
  return s + '</svg>';
}
