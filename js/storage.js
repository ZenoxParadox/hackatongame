// storage.js — localStorage persistence. No backend, ever.
var Store = (function () {
  var KEY = 'silicon.save.v1';
  var data = load();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { solved: {}, muted: false, seenBoot: false };
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  if (!data.times) data.times = {};

  return {
    // best = fewest gates used to solve a level
    getBest: function (id) { return data.solved[id]; },
    isSolved: function (id) { return data.solved[id] != null; },
    recordSolve: function (id, gates) {
      var prev = data.solved[id];
      if (prev == null || gates < prev) data.solved[id] = gates;
      save();
    },
    // best time per level, in ms
    getBestTime: function (id) { return data.times[id]; },
    recordTime: function (id, ms) {
      var prev = data.times[id];
      var improved = (prev == null || ms < prev);
      if (improved) data.times[id] = ms;
      save();
      return improved;
    },
    solvedCount: function () { return Object.keys(data.solved).length; },
    // audio prefs — default ON when never set
    musicOn: function () { return data.musicOn !== false; },
    sfxOn: function () { return data.sfxOn !== false; },
    setMusicOn: function (b) { data.musicOn = !!b; save(); },
    setSfxOn: function (b) { data.sfxOn = !!b; save(); },
    reset: function () { data = { solved: {} }; save(); }
  };
})();
