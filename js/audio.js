/* Sound engine: noise generated with the Web Audio API, plus YouTube streams. */
window.SG = window.SG || {};

(function () {
  let ctx = null;
  let master = null;
  const buffers = {};
  const channels = {}; // id -> { src, gain, volume, on }
  const SECONDS = 8;

  function ensureCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function makeBuffer(type) {
    if (buffers[type]) return buffers[type];
    const len = ctx.sampleRate * SECONDS;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      if (type === 'white') {
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.35;
      } else if (type === 'pink') {
        // Paul Kellet's refined pink noise filter
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.09;
          b6 = w * 0.115926;
        }
      } else {
        // Brown noise: integrated white noise (random walk)
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.2;
        }
      }
      // Make the loop seamless: tilt the signal so the last sample meets the first.
      const diff = d[len - 1] - d[0];
      for (let i = 0; i < len; i++) d[i] -= diff * (i / (len - 1));
    }
    buffers[type] = buf;
    return buf;
  }

  function channel(id) {
    if (!channels[id]) channels[id] = { src: null, gain: null, volume: 0.6, on: false };
    return channels[id];
  }

  SG.audio = {
    isOn(id) { return channel(id).on; },
    volume(id) { return channel(id).volume; },
    setVolume(id, v) {
      const c = channel(id);
      c.volume = v;
      if (c.gain) c.gain.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
    },
    start(id) {
      ensureCtx();
      const c = channel(id);
      if (c.on) return;
      const src = ctx.createBufferSource();
      src.buffer = makeBuffer(id);
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(c.volume, ctx.currentTime, 0.3); // fade in
      src.connect(gain).connect(master);
      src.start();
      Object.assign(c, { src, gain, on: true });
      SG.emit('sound');
    },
    stop(id) {
      const c = channel(id);
      if (!c.on) return;
      const { src, gain } = c;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15); // fade out
      setTimeout(() => { try { src.stop(); } catch (e) {} src.disconnect(); }, 700);
      Object.assign(c, { src: null, gain: null, on: false });
      SG.emit('sound');
    },
    toggle(id) { this.isOn(id) ? this.stop(id) : this.start(id); },
    active() { return SG.NOISES.filter((n) => channel(n.id).on); },
    stopAll() {
      SG.NOISES.forEach((n) => this.stop(n.id));
      SG.yt.stop();
    },
    chime() {
      ensureCtx();
      const t = ctx.currentTime;
      [660, 880, 990].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t + i * 0.18);
        g.gain.linearRampToValueAtTime(0.25, t + i * 0.18 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.18 + 0.9);
        o.connect(g).connect(ctx.destination);
        o.start(t + i * 0.18);
        o.stop(t + i * 0.18 + 1);
      });
    },
  };

  /* ---------- YouTube ---------- */
  function parseYouTube(url) {
    try {
      const u = new URL(url.trim());
      const host = u.hostname.replace(/^www\.|^m\./, '');
      if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
      if (host.endsWith('youtube.com')) {
        if (u.searchParams.get('v')) return u.searchParams.get('v');
        const m = u.pathname.match(/\/(embed|live|shorts)\/([\w-]{11})/);
        if (m) return m[2];
      }
    } catch (e) { /* not a URL */ }
    return /^[\w-]{11}$/.test(url.trim()) ? url.trim() : null;
  }

  let current = null;

  SG.yt = {
    parse: parseYouTube,
    current() { return current; },
    play(stream, host) {
      current = stream;
      host.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(stream.id) +
        '?autoplay=1&rel=0&modestbranding=1" title="' + stream.title.replace(/"/g, '&quot;') +
        '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
      SG.emit('sound');
    },
    stop() {
      if (!current) return;
      current = null;
      const host = document.getElementById('ytFrameHost');
      if (host) host.innerHTML = '';
      SG.emit('sound');
    },
  };
})();
