/* Supabase backend. When js/config.js has a URL and key, this replaces the demo
 * SG.api with real accounts, groups and friends. The UI reads a local cache that
 * is refreshed every 20 seconds, so it stays synchronous and fast. */
window.SG = window.SG || {};

(function () {
  const cfg = SG.CONFIG || {};
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  SG.cloud = { enabled };
  if (!enabled) return;
  if (!window.supabase) {
    SG.cloud.enabled = false;
    SG.cloud.loadError = 'Could not load the Supabase library (are you offline?). Running in demo mode.';
    return;
  }

  const S = SG.state;
  const t = SG.time;
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const STALE_MS = 3 * t.MIN;      // no heartbeat for this long = not studying anymore
  const HEARTBEAT_MS = 30 * 1000;
  const REFRESH_MS = 20 * 1000;

  let user = null;
  let timers = [];
  const cache = { people: {}, groups: [], friendships: [] };

  function check(res) {
    if (res.error) throw new Error(res.error.message);
    return res.data;
  }

  /* ---------- mapping ---------- */
  function toPerson(row, days) {
    const today = t.dayKey(Date.now());
    const weekStart = t.dayKey(t.startOfWeek(Date.now()));
    let todayMs = 0, weekMs = 0;
    (days || []).forEach((d) => {
      if (d.day === today) todayMs += Number(d.ms);
      if (d.day >= weekStart && d.day <= today) weekMs += Number(d.ms);
    });
    return {
      id: row.id,
      name: row.name || 'New member',
      handle: row.handle || '',
      hue: row.hue,
      avatar: row.avatar,
      bio: row.bio,
      tags: row.tags || [],
      isStudying: row.is_studying,
      sessionStart: row.session_start ? Date.parse(row.session_start) : null,
      liveSince: row.live_since ? Date.parse(row.live_since) : null,
      lastSeen: Date.parse(row.last_seen),
      todayMs, weekMs,
    };
  }

  function live(p, now) {
    const studying = p.isStudying && now - p.lastSeen < STALE_MS;
    const extra = studying && p.liveSince ? Math.max(0, Math.min(now - p.liveSince, STALE_MS)) : 0;
    return Object.assign({}, p, {
      studying,
      session: studying && p.sessionStart ? Math.max(0, now - p.sessionStart) : 0,
      today: p.todayMs + extra,
      week: p.weekMs + extra,
    });
  }

  /* ---------- loading ---------- */
  async function refresh() {
    if (!user) return;
    const [groups, members, friendships] = await Promise.all([
      sb.from('groups').select('*').order('created_at').limit(300).then(check),
      sb.from('group_members').select('group_id,user_id').limit(5000).then(check),
      sb.from('friendships').select('*').then(check),
    ]);

    const ids = new Set();
    members.forEach((m) => ids.add(m.user_id));
    friendships.forEach((f) => { ids.add(f.requester); ids.add(f.addressee); });
    ids.delete(user.id);
    const idList = Array.from(ids);

    let profiles = [], days = [];
    if (idList.length) {
      const weekStart = t.dayKey(t.startOfWeek(Date.now()));
      [profiles, days] = await Promise.all([
        sb.from('profiles').select('*').in('id', idList).then(check),
        sb.from('study_days').select('user_id,day,ms').in('user_id', idList).gte('day', weekStart).then(check),
      ]);
    }
    const byUser = {};
    days.forEach((d) => { (byUser[d.user_id] = byUser[d.user_id] || []).push(d); });
    const people = {};
    profiles.forEach((p) => { people[p.id] = toPerson(p, byUser[p.id]); });

    cache.people = people;
    cache.friendships = friendships;
    cache.groups = groups.map((g) => {
      const gm = members.filter((m) => m.group_id === g.id).map((m) => m.user_id);
      return {
        id: g.id,
        name: g.name,
        desc: g.description,
        emoji: g.emoji,
        goalH: g.goal_h,
        public: g.is_public,
        inviteCode: g.invite_code,
        owner: g.owner,
        isOwner: g.owner === user.id,
        joined: gm.includes(user.id),
        members: gm.filter((id) => id !== user.id && people[id]),
      };
    });
    SG.emit('cloud');
  }

  async function safeRefresh() {
    try { await refresh(); } catch (e) { console.warn('refresh failed', e); }
  }

  /* ---------- your data ---------- */
  function profileRow() {
    const p = S.profile;
    return {
      id: user.id,
      name: p.name,
      handle: p.handle || null,
      bio: p.bio,
      school: p.school,
      studying: p.studying,
      tags: p.tags,
      avatar: p.avatar,
      hue: p.hue,
      daily_goal_min: p.dailyGoalMin,
    };
  }

  async function saveProfile() {
    const res = await sb.from('profiles').update(profileRow()).eq('id', user.id);
    if (res.error) {
      if (/profiles_handle_key|duplicate/i.test(res.error.message)) throw new Error('That handle is taken. Try another one.');
      if (/handle_check/.test(res.error.message)) throw new Error('Handle: 2 to 24 characters, only a-z, 0-9, _ and .');
      throw new Error(res.error.message);
    }
  }

  function dayRows(keys) {
    return keys.filter((k) => S.days[k] > 0).map((k) => ({ day: k, ms: Math.min(Math.round(S.days[k]), 86400000) }));
  }

  async function heartbeat() {
    if (!user) return;
    SG.timer.tick();
    const now = Date.now();
    const keys = [t.dayKey(now), t.dayKey(t.addDays(now, -1))];
    const studying = SG.timer.isStudying();
    try {
      const rows = dayRows(keys);
      if (rows.length) check(await sb.rpc('sync_days', { rows }));
      check(await sb.from('profiles').update({
        is_studying: studying,
        session_start: studying ? new Date(now - S.timer.sessionMs).toISOString() : null,
        live_since: new Date(now).toISOString(),
        last_seen: new Date(now).toISOString(),
      }).eq('id', user.id));
    } catch (e) { console.warn('heartbeat failed', e); }
  }

  /* First sign-in on this browser: merge both sides. Each day keeps the larger value,
   * so time studied before signing up is uploaded and nothing is counted twice. */
  async function bootstrap() {
    const row = check(await sb.from('profiles').select('*').eq('id', user.id).maybeSingle());
    let isNew = false;
    if (!row || !row.handle) {
      isNew = true;
      if (row && row.name && !S.profile.name) S.profile.name = row.name;
      if (!row) check(await sb.from('profiles').insert({ id: user.id }));
    } else {
      Object.assign(S.profile, {
        name: row.name, handle: row.handle || '', bio: row.bio, school: row.school, studying: row.studying,
        tags: row.tags || [], avatar: row.avatar, hue: row.hue, dailyGoalMin: row.daily_goal_min,
        joined: Date.parse(row.created_at),
      });
    }
    const remote = check(await sb.from('study_days').select('day,ms').eq('user_id', user.id));
    remote.forEach((d) => { S.days[d.day] = Math.max(S.days[d.day] || 0, Number(d.ms)); });
    const rows = dayRows(Object.keys(S.days));
    for (let i = 0; i < rows.length; i += 500) check(await sb.rpc('sync_days', { rows: rows.slice(i, i + 500) }));
    S.cloudUser = user.id;
    if (!S.activeGroup || !/^[0-9a-f-]{36}$/.test(S.activeGroup)) S.activeGroup = null;
    SG.save(true);
    return isNew;
  }

  function startLoops() {
    stopLoops();
    timers.push(setInterval(heartbeat, HEARTBEAT_MS));
    timers.push(setInterval(safeRefresh, REFRESH_MS));
  }
  function stopLoops() { timers.forEach(clearInterval); timers = []; }

  SG.on('timer', () => { heartbeat().then(safeRefresh); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && user) { heartbeat(); safeRefresh(); } });

  /* ---------- public interface ---------- */
  Object.assign(SG.cloud, {
    client: sb,
    user: () => user,

    async init() {
      const { data } = await sb.auth.getSession();
      user = data.session ? data.session.user : null;
      if (!user) return { signedIn: false };
      if (S.cloudUser && S.cloudUser !== user.id) resetLocalForNewUser();
      const isNew = await bootstrap();
      await refresh();
      await heartbeat();
      startLoops();
      return { signedIn: true, isNew };
    },

    // Guest access: a real account without email or password (Supabase anonymous sign-in).
    async signInGuest() {
      check(await sb.auth.signInAnonymously());
      return this.init();
    },
    isGuest() { return !!(user && user.is_anonymous); },

    // Go back to demo mode (used when guest sign-in is not enabled on the project).
    disable() {
      stopLoops();
      Object.assign(SG.api, demoApi);
      SG.cloud.enabled = false;
    },

    async signIn(email, password) {
      check(await sb.auth.signInWithPassword({ email, password }));
      return this.init();
    },

    async signUp(email, password, name) {
      const data = check(await sb.auth.signUp({ email, password, options: { data: { name } } }));
      if (!data.session) return { needsConfirm: true };
      if (name) S.profile.name = name;
      return this.init();
    },

    async signOut() {
      try {
        await sb.from('profiles').update({ is_studying: false, last_seen: new Date().toISOString() }).eq('id', user.id);
      } catch (e) { /* ignore */ }
      stopLoops();
      await sb.auth.signOut();
      user = null;
    },

    saveProfile,
    refresh: safeRefresh,
    heartbeat,

    async joinByCode(code) {
      const gid = check(await sb.rpc('join_by_code', { code }));
      S.activeGroup = gid; SG.save(true);
      await refresh();
      return SG.api.group(gid);
    },

    async addFriend(handle) {
      handle = handle.trim().replace(/^@/, '').toLowerCase();
      const p = check(await sb.from('profiles').select('id,name').eq('handle', handle).maybeSingle());
      if (!p) throw new Error('Nobody with the handle @' + handle);
      if (p.id === user.id) throw new Error('That is you :)');
      const existing = cache.friendships.find((f) => (f.requester === p.id && f.addressee === user.id) || (f.requester === user.id && f.addressee === p.id));
      if (existing && existing.status === 'accepted') throw new Error(p.name + ' is already your friend');
      if (existing && existing.requester === p.id) {
        check(await sb.from('friendships').update({ status: 'accepted' }).eq('requester', p.id).eq('addressee', user.id));
        await refresh();
        return 'You are now friends with ' + p.name;
      }
      if (existing) throw new Error('Request already sent');
      check(await sb.from('friendships').insert({ requester: user.id, addressee: p.id }));
      await refresh();
      return 'Friend request sent to ' + p.name;
    },

    async acceptFriend(id) {
      check(await sb.from('friendships').update({ status: 'accepted' }).eq('requester', id).eq('addressee', user.id));
      await refresh();
    },

    async removeFriend(id) {
      check(await sb.from('friendships').delete().or(
        'and(requester.eq.' + id + ',addressee.eq.' + user.id + '),and(requester.eq.' + user.id + ',addressee.eq.' + id + ')'));
      await refresh();
    },

    incoming() {
      return cache.friendships.filter((f) => f.status === 'pending' && f.addressee === user.id)
        .map((f) => cache.people[f.requester]).filter(Boolean).map((p) => live(p, Date.now()));
    },
    outgoing() {
      return cache.friendships.filter((f) => f.status === 'pending' && f.requester === user.id)
        .map((f) => cache.people[f.addressee]).filter(Boolean).map((p) => live(p, Date.now()));
    },
  });

  function resetLocalForNewUser() {
    // A different account signed in on this browser: do not mix their data.
    S.days = {};
    S.goals = [];
    S.timer.running = false; S.timer.runStart = null; S.timer.sessionMs = 0; S.timer.phaseMs = 0;
    S.profile.avatar = null; S.profile.name = ''; S.profile.handle = '';
    S.activeGroup = null;
  }

  /* ---------- replace the demo API ---------- */
  const demoApi = Object.assign({}, SG.api);
  const demoMe = SG.api.person.bind(SG.api);
  Object.assign(SG.api, {
    person(id, now) {
      now = now || Date.now();
      if (id === 'me' || (user && id === user.id)) return demoMe('me', now);
      return cache.people[id] ? live(cache.people[id], now) : null;
    },
    friends(now) {
      now = now || Date.now();
      if (!user) return [];
      return cache.friendships.filter((f) => f.status === 'accepted')
        .map((f) => cache.people[f.requester === user.id ? f.addressee : f.requester])
        .filter(Boolean).map((p) => live(p, now));
    },
    groups() { return cache.groups.slice(); },
    group(id) { return cache.groups.find((g) => g.id === id) || null; },
    joinedGroups() { return cache.groups.filter((g) => g.joined); },
    members(groupId, now) {
      now = now || Date.now();
      const g = this.group(groupId);
      if (!g) return [];
      const list = g.members.map((id) => this.person(id, now)).filter(Boolean);
      if (g.joined) list.unshift(this.person('me', now));
      return list;
    },
    async join(id) {
      check(await sb.from('group_members').insert({ group_id: id, user_id: user.id }));
      S.activeGroup = id; SG.save(true);
      await refresh();
    },
    async leave(id) {
      check(await sb.from('group_members').delete().eq('group_id', id).eq('user_id', user.id));
      if (S.activeGroup === id) S.activeGroup = null;
      SG.save(true);
      await refresh();
    },
    async create(name, desc, goalH, isPublic, emoji) {
      const g = check(await sb.from('groups').insert({
        name, description: desc || '', goal_h: goalH || 40, is_public: isPublic !== false, owner: user.id, emoji: emoji || '\u2728',
      }).select().single());
      S.activeGroup = g.id; SG.save(true);
      await refresh();
      return SG.api.group(g.id);
    },
  });
})();
