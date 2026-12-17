/* State, persistence, timer engine and the data API.
 * Your own data (profile, timer, study days, goals) is saved in localStorage.
 * Social data comes from SG.api, which today reads the demo data in data.js. */
window.SG = window.SG || {};

(function () {
  const KEY = 'studygroup.v1';
  const MIN = 60000;
  const HOUR = 60 * MIN;
  const PAGE_LOADED = Date.now();

  /* ---------- time helpers ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => {
    d = new Date(d);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const startOfWeek = (d) => { const x = startOfDay(d); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); }; // Monday

  function clock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
  }
  function short(ms) {
    const m = Math.floor(ms / MIN);
    return Math.floor(m / 60) + 'h ' + pad(m % 60) + 'm';
  }
  function hours(ms) {
    const h = ms / HOUR;
    return (h >= 10 ? Math.round(h) : Math.round(h * 10) / 10) + 'h';
  }

  SG.time = { MIN, HOUR, pad, dayKey, startOfDay, addDays, startOfWeek, clock, short, hours };

  /* ---------- state ---------- */
  function defaults() {
    return {
      profile: {
        name: '',
        handle: '',
        bio: 'Here to study a little every day.',
        school: '',
        studying: '',
        tags: ['focus', 'lofi'],
        avatar: null,
        hue: 165,
        joined: Date.now(),
        dailyGoalMin: 240,
      },
      timer: {
        mode: 'stopwatch',
        running: false,
        runStart: null,
        sessionMs: 0,
        phase: 'focus',
        phaseMs: 0,
        focusMin: 25,
        breakMin: 5,
      },
      days: {},
      goals: [],
      joined: SG.DEMO_JOINED.slice(),
      customGroups: [],
      activeGroup: SG.DEMO_JOINED[0],
      sidebarCollapsed: false,
      quoteOffset: 0,
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      const saved = JSON.parse(raw);
      const d = defaults();
      return Object.assign(d, saved, {
        profile: Object.assign(d.profile, saved.profile),
        timer: Object.assign(d.timer, saved.timer),
      });
    } catch (e) {
      console.warn('Could not read saved data, starting fresh.', e);
      return defaults();
    }
  }

  const state = load();
  SG.state = state;

  let saveTimer = null;
  SG.save = function (now) {
    if (now) { localStorage.setItem(KEY, JSON.stringify(state)); return; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(state)); }
      catch (e) { SG.emit && SG.emit('toast', 'Could not save: storage is full (try a smaller avatar).'); }
    }, 150);
  };

  /* ---------- tiny event bus ---------- */
  const listeners = {};
  SG.on = (name, fn) => { (listeners[name] = listeners[name] || []).push(fn); };
  SG.emit = (name, data) => { (listeners[name] || []).forEach((fn) => fn(data)); };

  /* ---------- study days ---------- */
  function addStudy(from, to) {
    let cur = from;
    while (cur < to) {
      const nextMidnight = addDays(startOfDay(cur), 1).getTime();
      const end = Math.min(to, nextMidnight);
      const k = dayKey(cur);
      state.days[k] = (state.days[k] || 0) + (end - cur);
      cur = end;
    }
  }

  /* ---------- timer engine ---------- */
  const T = state.timer;
  const phaseLen = () => (T.phase === 'focus' ? T.focusMin : T.breakMin) * MIN;
  const counting = () => T.mode === 'stopwatch' || T.phase === 'focus';

  function advance(now) {
    if (!T.running) return;
    let delta = now - T.runStart;
    if (delta <= 0) return;

    if (T.mode === 'pomodoro') {
      const remaining = phaseLen() - T.phaseMs;
      if (delta >= remaining) {
        const away = delta - remaining > 5000; // page was closed through the phase end
        const used = Math.max(0, remaining);
        if (counting()) { addStudy(T.runStart, T.runStart + used); T.sessionMs += used; }
        const ended = T.phase;
        T.phase = T.phase === 'focus' ? 'break' : 'focus';
        T.phaseMs = 0;
        T.runStart = T.runStart + used;
        if (away) { T.running = false; T.runStart = null; }
        SG.emit('phaseEnd', { ended, next: T.phase, away });
        if (T.running) advance(now);
        return;
      }
    }

    if (counting()) { addStudy(T.runStart, now); T.sessionMs += delta; }
    T.phaseMs += delta;
    T.runStart = now;
  }

  SG.timer = {
    tick() { advance(Date.now()); SG.save(); },
    start() {
      if (T.running) return;
      T.running = true; T.runStart = Date.now();
      SG.save(true); SG.emit('timer');
    },
    pause() {
      if (!T.running) return;
      advance(Date.now());
      T.running = false; T.runStart = null;
      SG.save(true); SG.emit('timer');
    },
    toggle() { T.running ? this.pause() : this.start(); },
    finish() {
      advance(Date.now());
      const total = T.sessionMs;
      T.running = false; T.runStart = null; T.sessionMs = 0; T.phaseMs = 0; T.phase = 'focus';
      SG.save(true); SG.emit('timer');
      return total;
    },
    skip() {
      advance(Date.now());
      T.phase = T.phase === 'focus' ? 'break' : 'focus';
      T.phaseMs = 0;
      if (T.running) T.runStart = Date.now();
      SG.save(true); SG.emit('timer');
    },
    setMode(mode) {
      if (T.mode === mode) return;
      advance(Date.now());
      T.mode = mode; T.phase = 'focus'; T.phaseMs = 0;
      SG.save(true); SG.emit('timer');
    },
    session() { return T.sessionMs; },
    phaseRemaining() { return Math.max(0, phaseLen() - T.phaseMs); },
    phaseLength: phaseLen,
    isStudying() { return T.running && counting(); },
  };

  /* ---------- your stats ---------- */
  function sumRange(from, to) {
    let total = 0;
    for (let d = startOfDay(from); d < to; d = addDays(d, 1)) total += state.days[dayKey(d)] || 0;
    return total;
  }

  SG.stats = {
    day(d) { return state.days[dayKey(d)] || 0; },
    today() { return state.days[dayKey(Date.now())] || 0; },
    week() { return sumRange(startOfWeek(Date.now()), addDays(startOfDay(Date.now()), 1)); },
    month() { const n = new Date(); return sumRange(new Date(n.getFullYear(), n.getMonth(), 1), addDays(startOfDay(n), 1)); },
    all() { return Object.values(state.days).reduce((a, b) => a + b, 0); },
    streak() {
      const min = 10 * MIN; // a day counts with at least 10 minutes
      let d = startOfDay(Date.now());
      if ((state.days[dayKey(d)] || 0) < min) d = addDays(d, -1); // today not done yet: count from yesterday
      let n = 0;
      while ((state.days[dayKey(d)] || 0) >= min) { n++; d = addDays(d, -1); }
      return n;
    },
    bestDay() { return Math.max(0, ...Object.values(state.days)); },
  };

  /* ---------- social API (demo data for now) ---------- */
  const people = {};
  SG.DEMO_PEOPLE.forEach((p) => { people[p.id] = p; });

  function liveSession(p, now) {
    return p.studying ? p.sinceMin * MIN + (now - PAGE_LOADED) : 0;
  }

  function me(now) {
    const pr = state.profile;
    return {
      id: 'me',
      me: true,
      name: pr.name || 'You',
      handle: pr.handle,
      hue: pr.hue,
      avatar: pr.avatar,
      bio: pr.bio,
      tags: pr.tags,
      studying: SG.timer.isStudying(),
      session: T.sessionMs,
      today: SG.stats.today(),
      week: SG.stats.week(),
    };
  }

  function view(p, now) {
    const s = liveSession(p, now);
    return Object.assign({}, p, { session: s, today: p.todayMin * MIN + s, week: p.weekMin * MIN + s });
  }

  function allGroups() { return SG.DEMO_GROUPS.concat(state.customGroups); }

  SG.api = {
    person(id, now) { now = now || Date.now(); return id === 'me' ? me(now) : people[id] ? view(people[id], now) : null; },
    friends(now) { now = now || Date.now(); return SG.DEMO_FRIENDS.map((id) => view(people[id], now)); },
    groups() { return allGroups().map((g) => Object.assign({}, g, { joined: state.joined.includes(g.id) })); },
    group(id) { return this.groups().find((g) => g.id === id) || null; },
    joinedGroups() { return this.groups().filter((g) => g.joined); },
    members(groupId, now) {
      now = now || Date.now();
      const g = this.group(groupId);
      if (!g) return [];
      const list = g.members.map((id) => this.person(id, now)).filter(Boolean);
      if (g.joined) list.unshift(me(now));
      return list;
    },
    join(id) {
      if (!state.joined.includes(id)) state.joined.push(id);
      state.activeGroup = id; SG.save(true);
    },
    leave(id) {
      state.joined = state.joined.filter((x) => x !== id);
      if (state.activeGroup === id) state.activeGroup = state.joined[0] || null;
      SG.save(true);
    },
    create(name, desc, goalH, isPublic, emoji) {
      const g = { id: 'c' + Date.now().toString(36), name, desc, emoji: emoji || '\u2728', members: [], goalH: goalH || 40, public: true, custom: true };
      state.customGroups.push(g);
      this.join(g.id);
      return this.group(g.id);
    },
  };
})();
