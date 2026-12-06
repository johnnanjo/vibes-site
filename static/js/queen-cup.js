/* Shared settings and display state for the operator-approved W3C preset. */
(function () {
  'use strict';

  var ID = 'w3c-queen';
  // Preserve the tournament-day caption when rendering its historical configuration.
  var TITLE = Date.now() < Date.parse('2026-12-05T23:59:00+09:00') ? 'W3C PRE QUEEN CUP 2026' : 'W3C QUEEN CUP';

  // December 5 Pre Queen Cup. The separate W3C preset below is for 25 points.
  var preQueenRounds = [
    { id: 'prequeen-qual', admin: 'queenL', name: 'ゼッケン決定戦', points: 7, limit: 20, back: true, end: 'both', note: '裏撞きあり・未達は両者負け' },
    { id: 'prequeen-final', admin: 'queenF', name: 'ベスト8まで', points: 7, limit: 20, back: false, end: 'sd', note: '決勝トーナメント・準々決勝まで' },
    { id: 'prequeen-semi', admin: 'queenS', name: '準決勝', points: 10, limit: 25, back: false, end: 'sd', referee: true, note: '審判のスマホで入力' }   /* 2026-12-05 運営者「準決勝から（審判のスマホを）使う」 */,
    { id: 'prequeen-referee', admin: 'queenZ', name: '決勝', points: 10, limit: 0, back: false, end: 'pts', referee: true, note: '審判のスマホで入力' }
  ];
  function preQueenFormat(points, limit) {
    return points + '点・' + (limit ? limit + 'キュー' : '打ち切りなし');
  }
  function preQueenConfig(round) {
    return {
      title: 'Pre Queen Cup 2026-2027｜第5回 アマチュアスリークッションビリヤード 女王杯',
      round: round.name, mode: '3c', h: [round.points, round.points], limit: round.limit,
      back: round.back, end: round.end, clk: 0, warn: true, to: 0, stats: true, brk: 'alt'
    };
  }

  function active(config) {
    return !!config && config.preset === ID;
  }

  function preset() {
    return {
      preset: ID,
      mode: '3c',
      h: [25, 25],
      limit: 35,
      back: true,
      clk: 40,
      warn: true,
      to: 2,
      stats: true,
      brk: 'alt',
      end: 'pts',
      title: TITLE
    };
  }

  function status(state) {
    var config = state.cfg || {};
    var first = state.p[0];
    var playing = active(config) && !state.over;
    return {
      final: !!(playing && config.limit && state.inn >= config.limit),
      equalizing: !!(playing && config.back && first.h > 0 && first.s >= first.h)
    };
  }

  /* Older saved states only have a count. Their used slots are the first ones. */
  function usedMask(player) {
    if (player.ext != null) return player.ext & 3;
    return (1 << Math.max(0, Math.min(2, player.to | 0))) - 1;
  }

  function extend(player, slot) {
    if (slot !== 0 && slot !== 1) return false;
    var mask = usedMask(player);
    if (mask & (1 << slot)) return false;
    player.ext = mask | (1 << slot);
    player.to = (player.ext & 1) + ((player.ext >> 1) & 1);
    return true;
  }

  window.VibesQueenCup = {
    id: ID,
    title: TITLE,
    preQueenRounds: preQueenRounds, preQueenFormat: preQueenFormat, preQueenConfig: preQueenConfig,
    active: active,
    preset: preset,
    status: status,
    usedMask: usedMask,
    extend: extend
  };
})();
