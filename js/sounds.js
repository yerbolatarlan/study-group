/*
 * Background sounds for Study Group.
 *
 * Every sound is generated live in the browser with the Web Audio API:
 * there are no audio files, so there is nothing to download and no
 * licence to track. See SOUNDS.md for how each sound is made.
 *
 * Usage: put <div id="sounds"></div> on the page and load this script.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "studygroup.sounds.v1";
  var ctx = null;
  var master = null;

  // ---- noise buffers -----------------------------------------------------

  function noiseBuffer(kind, seconds) {
    var length = Math.floor(ctx.sampleRate * seconds);
    var buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var data = buffer.getChannelData(ch);
      var last = 0;
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (var i = 0; i < length; i++) {
        var white = Math.random() * 2 - 1;
        if (kind === "white") {
          data[i] = white * 0.5;
        } else if (kind === "brown") {
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 3.5;
        } else {
          // pink noise, Paul Kellet's refined method
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
        }
      }
    }
    return buffer;
  }

  function loopSource(buffer) {
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start(0, Math.random() * buffer.duration);
    return src;
  }

  function filter(type, freq, q) {
    var f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    if (q !== undefined) f.Q.value = q;
    return f;
  }

  // ---- sound recipes -----------------------------------------------------
  // Each recipe connects into `out` and returns a stop() function.

  var recipes = {
    rain: function (out) {
      // Steady hiss of rain: pink noise, low end cut, top softened.
      var hiss = loopSource(noiseBuffer("pink", 6));
      var hp = filter("highpass", 400);
      var lp = filter("lowpass", 7000);
      var g = ctx.createGain();
      g.gain.value = 0.9;
      hiss.connect(hp).connect(lp).connect(g).connect(out);

      // Single drops: short filtered noise bursts at random times.
      var dropNoise = noiseBuffer("white", 1);
      var timer = null;
      function drop() {
        var src = ctx.createBufferSource();
        src.buffer = dropNoise;
        var bp = filter("bandpass", 2000 + Math.random() * 4000, 8);
        var env = ctx.createGain();
        var pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        var t = ctx.currentTime;
        var peak = 0.15 + Math.random() * 0.35;
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(peak, t + 0.002);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.04 + Math.random() * 0.05);
        src.connect(bp).connect(env);
        if (pan) {
          pan.pan.value = Math.random() * 2 - 1;
          env.connect(pan).connect(out);
        } else {
          env.connect(out);
        }
        src.start(t, Math.random() * 0.9);
        src.stop(t + 0.12);
        timer = setTimeout(drop, 15 + Math.random() * 90);
      }
      drop();

      return function () {
        clearTimeout(timer);
        hiss.stop();
      };
    },

    cafe: function (out) {
      // GUESS: an impression of a cafe, not a recording. Low murmur of
      // voices (brown noise through speech-like band filters whose level
      // drifts) plus the odd cup or spoon clink.
      var stops = [];
      var murmurBuf = noiseBuffer("brown", 8);
      [[300, 1.2], [700, 1.5], [1400, 2]].forEach(function (band, idx) {
        var src = loopSource(murmurBuf);
        var bp = filter("bandpass", band[0], band[1]);
        var g = ctx.createGain();
        g.gain.value = 0.6;
        // slow drifting level, so it sounds like many people talking
        var lfo = ctx.createOscillator();
        var lfoGain = ctx.createGain();
        lfo.frequency.value = 0.15 + idx * 0.11 + Math.random() * 0.1;
        lfoGain.gain.value = 0.3;
        lfo.connect(lfoGain).connect(g.gain);
        lfo.start();
        src.connect(bp).connect(g).connect(out);
        stops.push(function () { src.stop(); lfo.stop(); });
      });

      var timer = null;
      function clink() {
        var t = ctx.currentTime;
        var base = 2200 + Math.random() * 1800;
        var pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        var env = ctx.createGain();
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(0.06, t + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        [1, 2.76].forEach(function (ratio) {
          var o = ctx.createOscillator();
          o.frequency.value = base * ratio;
          o.connect(env);
          o.start(t);
          o.stop(t + 0.7);
        });
        if (pan) {
          pan.pan.value = Math.random() * 1.6 - 0.8;
          env.connect(pan).connect(out);
        } else {
          env.connect(out);
        }
        timer = setTimeout(clink, 2500 + Math.random() * 7000);
      }
      timer = setTimeout(clink, 1500);

      return function () {
        clearTimeout(timer);
        stops.forEach(function (s) { s(); });
      };
    },

    white: function (out) {
      var src = loopSource(noiseBuffer("white", 4));
      var g = ctx.createGain();
      g.gain.value = 0.5;
      src.connect(g).connect(out);
      return function () { src.stop(); };
    },

    brown: function (out) {
      // Deep, soft rumble. Many people find it easier than white noise.
      var src = loopSource(noiseBuffer("brown", 6));
      src.connect(out);
      return function () { src.stop(); };
    }
  };

  var SOUNDS = [
    { id: "rain", label: "Rain", icon: "🌧️" },
    { id: "cafe", label: "Cafe", icon: "☕" },
    { id: "white", label: "White noise", icon: "📻" },
    { id: "brown", label: "Brown noise", icon: "🌊" }
  ];

  // ---- state ---------------------------------------------------------------

  var state = load();
  var running = {}; // id -> { gain, stop }

  function load() {
    var s = { master: 0.7, volumes: {}, on: {} };
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved) {
        s.master = typeof saved.master === "number" ? saved.master : s.master;
        s.volumes = saved.volumes || {};
      }
    } catch (e) { /* ignore broken storage */ }
    SOUNDS.forEach(function (snd) {
      if (typeof s.volumes[snd.id] !== "number") s.volumes[snd.id] = 0.6;
    });
    return s;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        master: state.master,
        volumes: state.volumes
      }));
    } catch (e) { /* private mode etc. */ }
  }

  function ensureContext() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = curve(state.master);
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return true;
  }

  // Sliders feel more natural on a squared curve.
  function curve(v) { return v * v; }

  function ramp(param, value) {
    var t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(value, t + 0.4);
  }

  function start(id) {
    if (running[id] || !ensureContext()) return;
    var g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    var stop = recipes[id](g);
    ramp(g.gain, curve(state.volumes[id]));
    running[id] = { gain: g, stop: stop };
  }

  function stop(id) {
    var r = running[id];
    if (!r) return;
    delete running[id];
    ramp(r.gain.gain, 0);
    setTimeout(function () { r.stop(); r.gain.disconnect(); }, 500);
  }

  // ---- UI ----------------------------------------------------------------------

  function render(root) {
    root.classList.add("sounds");
    root.innerHTML =
      '<h2 class="sounds__title">Background sounds</h2>' +
      '<div class="sounds__list"></div>' +
      '<label class="sounds__master">' +
      '<span>Master volume</span>' +
      '<input type="range" min="0" max="1" step="0.01" aria-label="Master volume">' +
      "</label>";

    var list = root.querySelector(".sounds__list");
    SOUNDS.forEach(function (snd) {
      var row = document.createElement("div");
      row.className = "sound";
      row.innerHTML =
        '<button type="button" class="sound__toggle" aria-pressed="false">' +
        '<span class="sound__icon" aria-hidden="true">' + snd.icon + "</span>" +
        '<span class="sound__label">' + snd.label + "</span>" +
        "</button>" +
        '<input type="range" class="sound__volume" min="0" max="1" step="0.01" ' +
        'aria-label="' + snd.label + ' volume">';

      var btn = row.querySelector("button");
      var slider = row.querySelector("input");
      slider.value = state.volumes[snd.id];

      btn.addEventListener("click", function () {
        var on = !running[snd.id];
        if (on) start(snd.id); else stop(snd.id);
        btn.setAttribute("aria-pressed", String(!!running[snd.id]));
        row.classList.toggle("is-on", !!running[snd.id]);
      });

      slider.addEventListener("input", function () {
        state.volumes[snd.id] = parseFloat(slider.value);
        if (running[snd.id]) ramp(running[snd.id].gain.gain, curve(state.volumes[snd.id]));
        save();
      });

      list.appendChild(row);
    });

    var masterSlider = root.querySelector(".sounds__master input");
    masterSlider.value = state.master;
    masterSlider.addEventListener("input", function () {
      state.master = parseFloat(masterSlider.value);
      if (master) ramp(master.gain, curve(state.master));
      save();
    });

    if (!(window.AudioContext || window.webkitAudioContext)) {
      root.insertAdjacentHTML("beforeend",
        '<p class="sounds__note">Your browser does not support Web Audio, so sounds are off.</p>');
    }
  }

  function init() {
    var root = document.getElementById("sounds");
    if (root) render(root);
  }

  // Small API for other parts of the site (e.g. the timer could mute on break).
  window.StudySounds = { start: start, stop: stop, list: SOUNDS };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
