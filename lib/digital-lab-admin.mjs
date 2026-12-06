// The archived template retains its event rules for old setups and scoring tests.
// Publish the same current presets in the organiser page and its standalone copy.
export function currentAdminMenu(html) {
  const start = html.indexOf('  ].concat(QC.preQueenRounds.map(');
  if (start === -1) return html;
  const regular = html.indexOf("    { id: 'official'", start);
  const end = html.indexOf('  ]);\n  var C = null', regular);
  if (regular < start || end < regular) throw new Error('Unexpected Digital Lab preset list');
  return (html.slice(0, start) + html.slice(regular, end) + '  ];' + html.slice(end + 5))
    .replace("pick('queenL')", "pick('official')")
    .replace('プレクイーンは回戦の点数を使います。', '');
}
