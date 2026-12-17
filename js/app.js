/* UI: navigation and the five views. */
(function () {
  const S = SG.state;
  const t = SG.time;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let currentView = 'motivation';
  let groupTab = 'groups';
  let range = 'today';
  let streamCat = 'lofi';

  /* ---------- shared bits ---------- */
  function initials(name) {
    return (name || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  }
  function avatar(p, cls) {
    const style = p.avatar
      ? 'background-image:url(' + p.avatar + ')'
      : '--av:linear-gradient(135deg,hsl(' + p.hue + ' 55% 45%),hsl(' + (p.hue + 40) + ' 60% 18%))';
    return '<span class="avatar ' + (cls || '') + '" style="' + style + '">' + (p.avatar ? '' : esc(initials(p.name))) + '</span>';
  }
  function paintAvatar(el, p) {
    el.textContent = p.avatar ? '' : initials(p.name || 'You');
    el.style.backgroundImage = p.avatar ? 'url(' + p.avatar + ')' : '';
    el.style.setProperty('--av', 'linear-gradient(135deg,hsl(' + p.hue + ' 55% 45%),hsl(' + (p.hue + 40) + ' 60% 18%))');
  }

  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  SG.on('toast', toast);

  // Run an async action, show its error as a toast, and disable the button while it runs.
  async function act(btn, fn) {
    if (btn) btn.disabled = true;
    try { return await fn(); }
    catch (e) { toast(e.message || 'Something went wrong'); console.warn(e); return undefined; }
    finally { if (btn) btn.disabled = false; }
  }

  const modal = $('#modal');
  let modalLocked = false;
  function openModal(title, html, onMount, opts) {
    modalLocked = !!(opts && opts.locked);
    modal.classList.toggle('locked', modalLocked);
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    modal.hidden = false;
    SG.hydrateIcons(modal);
    if (onMount) onMount($('#modalBody'));
    const first = $('#modalBody input, #modalBody textarea');
    if (first) setTimeout(() => first.focus(), 50);
  }
  function closeModal() { modal.hidden = true; $('#modalBody').innerHTML = ''; }
  modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]') && !modalLocked) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden && !modalLocked) closeModal();
    // Space toggles the timer when you are not typing
    if (e.code === 'Space' && modal.hidden && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName) && currentView === 'timer') {
      e.preventDefault(); SG.timer.toggle();
    }
  });

  /* ---------- navigation ---------- */
  function setView(name) {
    if (!document.getElementById('view-' + name)) name = 'motivation';
    currentView = name;
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name));
    const navName = name === 'create' ? 'group' : name;
    $$('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === navName));
    if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
    window.scrollTo({ top: 0 });
    renderView(name);
  }
  function renderView(name) {
    if (name === 'timer') renderTimer(true);
    if (name === 'sounds') renderSounds();
    if (name === 'group') renderGroup();
    if (name === 'motivation') renderMotivation();
    if (name === 'profile') renderProfile();
    if (name === 'create') resetCreate();
  }
  $$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  window.addEventListener('hashchange', () => setView(location.hash.slice(1)));

  const app = $('#app');
  function applyCollapse() {
    app.classList.toggle('collapsed', !!S.sidebarCollapsed);
    $('#collapseBtn').title = S.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
  }
  $('#collapseBtn').addEventListener('click', () => { S.sidebarCollapsed = !S.sidebarCollapsed; applyCollapse(); SG.save(); });
  $('#meButton').addEventListener('click', () => setView('profile'));

  /* =========================================================
     TIMER
     ========================================================= */
  const RING = 2 * Math.PI * 100;
  let liveSignature = '';

  function renderTimer(force) {
    const T = S.timer;
    const pomo = T.mode === 'pomodoro';
    const today = SG.stats.today();
    const goalMs = S.profile.dailyGoalMin * t.MIN;
    const goalPct = goalMs ? Math.min(1, today / goalMs) : 0;

    const shown = pomo ? SG.timer.phaseRemaining() : SG.timer.session();
    $('#bigTime').textContent = t.clock(shown);
    $('#phaseLabel').textContent = pomo ? (T.phase === 'focus' ? 'Focus' : 'Break') : (T.running ? 'Studying' : T.sessionMs ? 'Paused' : 'Session');

    let progress = goalPct;
    if (pomo) progress = 1 - SG.timer.phaseRemaining() / SG.timer.phaseLength();
    $('#ringFill').style.strokeDashoffset = RING * (1 - progress);
    $('#ringSub').textContent = pomo
      ? 'Session ' + t.short(T.sessionMs) + ' · ' + Math.round(goalPct * 100) + '% of goal'
      : Math.round(goalPct * 100) + '% of daily goal';

    const card = $('.timer-card');
    card.classList.toggle('running', T.running);
    card.classList.toggle('on-break', pomo && T.phase === 'break');
    const play = $('#playBtn');
    play.classList.toggle('running', T.running);
    play.setAttribute('aria-label', T.running ? 'Pause' : 'Start');
    const icon = T.running ? 'pause' : 'play';
    play.firstElementChild.dataset.icon = icon;
    $('#skipBtn').hidden = !pomo;
    $$('#modeSeg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === T.mode));
    $('#goalBtnText').textContent = fmtGoal(S.profile.dailyGoalMin) + ' goal';

    $('#statToday').textContent = t.short(today);
    $('#statWeek').textContent = t.short(SG.stats.week());
    const st = SG.stats.streak();
    $('#statStreak').textContent = st + (st === 1 ? ' day' : ' days');

    // mini timer in the sidebar
    $('#miniTime').textContent = t.clock(shown);
    $('#miniDot').classList.toggle('on', T.running);
    $('#miniTimerToggle').firstElementChild.dataset.icon = icon;
    $('#meSub').textContent = SG.timer.isStudying() ? 'Studying · ' + t.short(T.sessionMs) : 'Today ' + t.short(today);
    document.title = T.running ? t.clock(shown) + ' · Study Group' : 'Study Group';
    SG.hydrateIcons(play.parentElement);
    SG.hydrateIcons($('#miniTimer'));

    renderLiveGrid(force);
  }

  function fmtGoal(min) { return min % 60 ? (min / 60).toFixed(1) + 'h' : min / 60 + 'h'; }

  function renderLiveGrid(force) {
    let gid = S.activeGroup;
    if (!gid || !(SG.api.group(gid) || {}).joined) {
      const first = SG.api.joinedGroups()[0];
      gid = first ? first.id : null;
      if (gid) S.activeGroup = gid;
    }
    const g = gid && SG.api.group(gid);
    const grid = $('#liveGrid');
    if (!g || !g.joined) {
      $('#liveGroupName').textContent = 'No group yet';
      $('#liveCount').textContent = '0';
      if (force || liveSignature !== 'none') {
        grid.innerHTML = '<div class="empty" style="grid-column:1/-1">Join a group to see who is studying with you.<br><br><button class="btn" data-goto="group">Find a group</button></div>';
        grid.querySelector('[data-goto]').onclick = () => { groupTab = 'find'; setView('group'); };
        liveSignature = 'none';
      }
      return;
    }
    const members = SG.api.members(gid).sort((a, b) => (b.studying - a.studying) || (b.today - a.today));
    $('#liveGroupName').textContent = g.emoji + ' ' + g.name;
    $('#liveCount').textContent = members.filter((m) => m.studying).length;

    const sig = gid + '|' + members.map((m) => m.id + (m.studying ? 1 : 0)).join(',') + '|' + S.profile.name + (S.profile.avatar ? 'a' : '');
    if (force || sig !== liveSignature) {
      liveSignature = sig;
      grid.innerHTML = members.map((m) =>
        '<button class="member' + (m.studying ? ' studying' : '') + (m.me ? ' is-me' : '') + '" data-person="' + m.id + '">' +
          avatar(m) +
          '<span class="member-name">' + esc(m.me ? m.name + ' (you)' : m.name) + '</span>' +
          '<span class="member-time" data-time="' + m.id + '">' + t.clock(m.today) + '</span>' +
          '<span class="member-state">' + (m.studying ? 'studying now' : 'resting') + '</span>' +
        '</button>').join('');
    } else {
      members.forEach((m) => { const el = grid.querySelector('[data-time="' + m.id + '"]'); if (el) el.textContent = t.clock(m.today); });
    }
  }

  $('#playBtn').addEventListener('click', () => SG.timer.toggle());
  $('#miniTimerToggle').addEventListener('click', () => SG.timer.toggle());
  $('#skipBtn').addEventListener('click', () => SG.timer.skip());
  $('#resetBtn').addEventListener('click', () => {
    const total = SG.timer.finish();
    toast(total > t.MIN ? 'Session saved: ' + t.short(total) + '. Nice work!' : 'Session cleared.');
  });
  $('#modeSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) SG.timer.setMode(b.dataset.mode); });
  $('#goalBtn').addEventListener('click', openTimerSettings);

  function openTimerSettings() {
    const T = S.timer;
    openModal('Timer settings',
      '<form class="form" id="tsForm">' +
        '<div class="field"><label>Daily goal (hours)</label><input type="number" id="tsGoal" min="0.5" max="16" step="0.5" value="' + S.profile.dailyGoalMin / 60 + '"></div>' +
        '<div class="field-row">' +
          '<div class="field"><label>Pomodoro focus (min)</label><input type="number" id="tsFocus" min="5" max="120" value="' + T.focusMin + '"></div>' +
          '<div class="field"><label>Break (min)</label><input type="number" id="tsBreak" min="1" max="60" value="' + T.breakMin + '"></div>' +
        '</div>' +
        '<div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn" type="submit">Save</button></div>' +
      '</form>',
      (root) => {
        $('#tsForm', root).addEventListener('submit', (e) => {
          e.preventDefault();
          const g = parseFloat($('#tsGoal', root).value);
          if (g > 0) S.profile.dailyGoalMin = Math.round(g * 60);
          const f = parseInt($('#tsFocus', root).value, 10);
          const b = parseInt($('#tsBreak', root).value, 10);
          if (f > 0) T.focusMin = f;
          if (b > 0) T.breakMin = b;
          SG.save(true); closeModal(); renderTimer(true); toast('Settings saved');
        });
      });
  }

  SG.on('timer', () => renderTimer());
  SG.on('phaseEnd', (e) => {
    SG.audio.chime();
    toast(e.ended === 'focus' ? 'Focus done. Take a ' + S.timer.breakMin + ' minute break.' : 'Break over. Back to focus!');
    renderTimer(true);
  });

  /* =========================================================
     SOUNDS
     ========================================================= */
  function renderSounds() {
    $('#noiseGrid').innerHTML = SG.NOISES.map((n) => {
      const on = SG.audio.isOn(n.id);
      const v = Math.round(SG.audio.volume(n.id) * 100);
      return '<div class="noise' + (on ? ' on' : '') + '" data-noise="' + n.id + '">' +
        '<div class="noise-top">' +
          '<div class="noise-ic"><span class="ic" data-icon="' + n.icon + '"></span></div>' +
          '<div><div class="noise-name">' + n.name + '</div><div class="noise-desc">' + n.desc + '</div></div>' +
          '<button class="play-sm" data-toggle aria-label="' + (on ? 'Stop' : 'Play') + ' ' + n.name + '"><span class="ic" data-icon="' + (on ? 'pause' : 'play') + '"></span></button>' +
        '</div>' +
        '<div class="vol"><span class="ic" data-icon="volume"></span><input type="range" min="0" max="100" value="' + v + '" style="--p:' + v + '%" aria-label="' + n.name + ' volume"><div class="eq"><i></i><i></i><i></i><i></i></div></div>' +
      '</div>';
    }).join('');

    const cur = SG.yt.current();
    $('#streamList').innerHTML = SG.STREAMS[streamCat].map((s) =>
      '<button class="stream' + (cur && cur.id === s.id ? ' active' : '') + '" data-stream="' + s.id + '">' +
        '<span class="stream-thumb" style="background-image:url(https://i.ytimg.com/vi/' + s.id + '/mqdefault.jpg)">' + (s.live ? '<span class="badge-live">LIVE</span>' : '') + '</span>' +
        '<span class="stream-meta"><span class="stream-title">' + esc(s.title) + '</span><span class="stream-by">' + esc(s.by) + '</span></span>' +
      '</button>').join('');
    $$('#streamSeg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.cat === streamCat));
    $('#playerEmpty').hidden = !!cur;
    SG.hydrateIcons($('#view-sounds'));
  }

  $('#noiseGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-noise]');
    if (card && e.target.closest('[data-toggle]')) SG.audio.toggle(card.dataset.noise);
  });
  $('#noiseGrid').addEventListener('input', (e) => {
    if (e.target.type !== 'range') return;
    const id = e.target.closest('[data-noise]').dataset.noise;
    e.target.style.setProperty('--p', e.target.value + '%');
    SG.audio.setVolume(id, e.target.value / 100);
  });
  $('#streamSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { streamCat = b.dataset.cat; renderSounds(); } });
  $('#streamList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-stream]');
    if (!b) return;
    const s = SG.STREAMS.lofi.concat(SG.STREAMS.nature).find((x) => x.id === b.dataset.stream);
    SG.yt.play(Object.assign({ cat: streamCat }, s), $('#ytFrameHost'));
  });
  $('#customLinkForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = SG.yt.parse($('#customLink').value);
    if (!id) { toast('That does not look like a YouTube link'); return; }
    SG.yt.play({ id, title: 'Your YouTube link', by: 'Custom', cat: 'custom' }, $('#ytFrameHost'));
    $('#customLink').value = '';
  });
  $('#miniToggle').addEventListener('click', () => SG.audio.stopAll());

  function nowPlaying() {
    const yt = SG.yt.current();
    const noises = SG.audio.active();
    if (yt) return { title: yt.title, sub: yt.by + (noises.length ? ' + ' + noises.map((n) => n.name.split(' ')[0].toLowerCase()).join(', ') : ''), cover: 'https://i.ytimg.com/vi/' + yt.id + '/default.jpg' };
    if (noises.length) return { title: noises.map((n) => n.name).join(' + '), sub: 'Generated noise', cover: null };
    return null;
  }

  function renderNowPlaying() {
    const np = nowPlaying();
    [['#miniPlayer'], ['#pListening']].forEach(([sel]) => {
      const root = $(sel);
      const cover = $('.mini-cover', root);
      $('.mini-title', root).textContent = np ? np.title : 'Nothing playing';
      $('.mini-sub', root).textContent = np ? np.sub : (sel === '#miniPlayer' ? 'Pick a sound' : 'Sounds tab');
      cover.style.backgroundImage = np && np.cover ? 'url(' + np.cover + ')' : '';
      cover.classList.toggle('playing', !!np && !np.cover);
      cover.querySelector('.ic').style.visibility = np && np.cover ? 'hidden' : '';
    });
    $('#miniToggle').style.visibility = np ? '' : 'hidden';
  }
  SG.on('sound', () => { renderNowPlaying(); if (currentView === 'sounds') renderSounds(); });

  /* =========================================================
     GROUP
     ========================================================= */
  function renderGroup() {
    $$('#groupTabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === groupTab));
    $$('#view-group .tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + groupTab));
    if (groupTab === 'groups') renderMyGroups();
    if (groupTab === 'friends') renderFriends();
    if (groupTab === 'find') renderFind();
  }
  $('#groupTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { groupTab = b.dataset.tab; renderGroup(); } });

  function renderMyGroups() {
    const joined = SG.api.joinedGroups();
    const panel = $('#tab-groups');
    if (!joined.length) {
      $('#groupChips').innerHTML = '';
      $('.group-grid', panel).hidden = true;
      if (!$('#noGroups')) panel.insertAdjacentHTML('beforeend', '<div class="card empty" id="noGroups">You are not in any group yet.<br><br><button class="btn ghost" id="goFind">Find a group</button> <button class="btn" id="goCreate">Create your own</button></div>');
      $('#goFind').onclick = () => { groupTab = 'find'; renderGroup(); };
      $('#goCreate').onclick = () => setView('create');
      return;
    }
    if ($('#noGroups')) $('#noGroups').remove();
    $('.group-grid', panel).hidden = false;
    if (!joined.some((g) => g.id === S.activeGroup)) S.activeGroup = joined[0].id;

    $('#groupChips').innerHTML = joined.map((g) =>
      '<button class="group-chip' + (g.id === S.activeGroup ? ' active' : '') + '" data-group="' + g.id + '">' + g.emoji + ' ' + esc(g.name) + '</button>').join('') +
      '<button class="group-chip add-group-chip" data-newgroup>+ New group</button>';
    renderLeaderboard();
  }

  function renderLeaderboard() {
    const g = SG.api.group(S.activeGroup);
    if (!g) return;
    const members = SG.api.members(g.id);
    const key = range === 'today' ? 'today' : 'week';
    members.sort((a, b) => b[key] - a[key]);
    const max = Math.max(1, ...members.map((m) => m[key]));
    const weekTotal = members.reduce((a, m) => a + m.week, 0);

    $('#groupTitle').textContent = g.emoji + ' ' + g.name;
    $('#groupMeta').textContent = members.length + ' members · ' + members.filter((m) => m.studying).length + ' studying now';
    $('#groupDesc').textContent = g.desc || 'No description yet.';
    $('#groupWeekTotal').textContent = t.short(weekTotal);
    const pct = Math.min(100, (weekTotal / (g.goalH * t.HOUR)) * 100);
    $('#groupGoalBar').style.width = pct + '%';
    $('#groupGoalText').textContent = Math.round(weekTotal / t.HOUR) + ' of ' + g.goalH + ' hours this week (' + Math.round(pct) + '%)';
    $$('#rangeSeg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.range === range));
    $('#inviteBox').hidden = !g.inviteCode;
    if (g.inviteCode) {
      $('#inviteCode').textContent = g.inviteCode;
      $('#inviteVis').textContent = g.public ? '(public group)' : '(private group)';
    }

    $('#leaderboard').innerHTML = members.map((m, i) =>
      '<li class="lb-row' + (m.me ? ' is-me' : '') + '" data-person="' + m.id + '">' +
        '<span class="lb-rank">' + (i + 1) + '</span>' +
        avatar(m, 'sm') +
        '<div class="lb-mid"><span class="lb-name">' + esc(m.name) + (m.me ? ' <small>you</small>' : '') + (m.studying ? ' <span class="dot on"></span>' : '') + '</span>' +
        '<div class="bar"><span style="width:' + (m[key] / max) * 100 + '%"></span></div></div>' +
        '<span class="lb-time">' + t.short(m[key]) + '</span>' +
      '</li>').join('');
  }

  $('#groupChips').addEventListener('click', (e) => {
    if (e.target.closest('[data-newgroup]')) { setView('create'); return; }
    const b = e.target.closest('[data-group]');
    if (b) { S.activeGroup = b.dataset.group; SG.save(); renderMyGroups(); liveSignature = ''; }
  });
  $('#rangeSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-range]'); if (b) { range = b.dataset.range; renderLeaderboard(); } });
  $('#leaveGroupBtn').addEventListener('click', () => {
    const g = SG.api.group(S.activeGroup);
    if (!g) return;
    openModal('Leave ' + g.name + '?',
      '<p class="hint" style="margin-bottom:18px">You can join again later from "Find a group".</p>' +
      '<div class="form-actions"><button class="btn ghost" data-close>Cancel</button><button class="btn" id="confirmLeave">Leave group</button></div>',
      (root) => {
        $('#confirmLeave', root).onclick = (e) => act(e.currentTarget, async () => {
          await SG.api.leave(g.id); closeModal(); liveSignature = ''; renderGroup(); toast('You left ' + g.name);
        });
      });
  });

  function renderFriends() {
    const list = SG.api.friends().sort((a, b) => (b.studying - a.studying) || (b.today - a.today));
    const reqBox = $('#friendRequests');
    if (SG.cloud.enabled) {
      const inc = SG.cloud.incoming();
      const out = SG.cloud.outgoing();
      reqBox.innerHTML =
        inc.map((p) => '<div class="request">' + avatar(p, 'sm') + '<span><b>' + esc(p.name) + '</b> <small>@' + esc(p.handle) + '</small> wants to be friends</span>' +
          '<button class="btn" data-accept="' + p.id + '">Accept</button><button class="btn ghost" data-decline="' + p.id + '">Decline</button></div>').join('') +
        out.map((p) => '<div class="request out">' + avatar(p, 'sm') + '<span>Request sent to <b>' + esc(p.name) + '</b> <small>@' + esc(p.handle) + '</small></span>' +
          '<button class="btn ghost" data-decline="' + p.id + '">Cancel</button></div>').join('');
      if (!list.length) {
        $('#friendGrid').innerHTML = '<div class="card empty" style="grid-column:1/-1">No friends yet. Add someone by their handle above.' +
          (S.profile.handle ? '<br>Your handle is <b>@' + esc(S.profile.handle) + '</b>, send it to friends.' : '') + '</div>';
        return;
      }
    } else {
      reqBox.innerHTML = '';
    }
    $('#friendGrid').innerHTML = list.map((f) =>
      '<button class="friend" data-person="' + f.id + '">' +
        '<div class="friend-top">' + avatar(f, 'md') +
          '<div><div class="friend-name">' + esc(f.name) + (f.studying ? ' <span class="dot on"></span>' : '') + '</div>' +
          '<div class="friend-handle">@' + esc(f.handle) + ' · ' + (f.studying ? 'studying now' : 'offline') + '</div></div></div>' +
        '<p class="friend-bio">' + esc(f.bio) + '</p>' +
        '<div class="friend-stats">' +
          '<div class="stat"><span class="stat-label">Today</span><span class="stat-value mono" data-ftoday="' + f.id + '">' + t.short(f.today) + '</span></div>' +
          '<div class="stat"><span class="stat-label">This week</span><span class="stat-value mono">' + t.short(f.week) + '</span></div>' +
        '</div>' +
      '</button>').join('');
  }

  function renderFind() {
    const q = $('#groupSearch').value.trim().toLowerCase();
    const list = SG.api.groups().filter((g) => !q || (g.name + ' ' + g.desc).toLowerCase().includes(q));
    if (!list.length) { $('#findGrid').innerHTML = '<div class="card empty" style="grid-column:1/-1">No groups match "' + esc(q) + '". Create your own?</div>'; return; }
    $('#findGrid').innerHTML = list.map((g) => {
      const members = g.members.map((id) => SG.api.person(id)).filter(Boolean);
      const studying = members.filter((m) => m.studying).length;
      return '<div class="card find-card">' +
        '<div class="find-top"><div class="group-emoji">' + g.emoji + '</div><div><h3 class="card-title" style="margin:0">' + esc(g.name) + '</h3>' +
        '<div class="find-meta">' + (members.length + (g.joined ? 1 : 0)) + ' members · ' + studying + ' studying now · goal ' + g.goalH + 'h/week</div></div></div>' +
        '<p class="group-desc">' + esc(g.desc) + '</p>' +
        '<div class="find-foot"><div class="avatars">' + members.slice(0, 5).map((m) => avatar(m)).join('') + '</div>' +
        (g.joined
          ? '<button class="btn ghost" data-open="' + g.id + '">Open</button>'
          : '<button class="btn" data-join="' + g.id + '"><span class="ic" data-icon="plus"></span>Join</button>') +
        '</div></div>';
    }).join('');
    SG.hydrateIcons($('#findGrid'));
  }
  $('#groupSearch').addEventListener('input', renderFind);
  $('#findGrid').addEventListener('click', (e) => {
    const j = e.target.closest('[data-join]');
    const o = e.target.closest('[data-open]');
    if (j) act(j, async () => { await SG.api.join(j.dataset.join); liveSignature = ''; toast('Joined ' + SG.api.group(j.dataset.join).name); groupTab = 'groups'; renderGroup(); });
    if (o) { S.activeGroup = o.dataset.open; SG.save(); groupTab = 'groups'; renderGroup(); }
  });
  $('#createGroupBtn').addEventListener('click', () => setView('create'));

  /* =========================================================
     CREATE GROUP (own page)
     ========================================================= */
  const EMOJIS = ['\u2728', '\uD83D\uDCDA', '\uD83C\uDFAF', '\uD83D\uDD25', '\uD83E\uDDE0', '\uD83D\uDE80', '\uD83C\uDF19', '\u23F3', '\uD83E\uDDEA', '\uD83E\uDDEE', '\uD83C\uDF0D', '\uD83D\uDCBB', '\uD83E\uDE7A', '\uD83C\uDFA8', '\uD83C\uDFB5', '\uD83C\uDFC6'];
  const draft = { emoji: EMOJIS[0], vis: 'public' };
  let createdGroupId = null;

  function resetCreate() {
    $('#createForm').reset();
    draft.emoji = EMOJIS[0]; draft.vis = 'public';
    $('#createStep').hidden = false;
    $('#createdStep').hidden = true;
    renderCreate();
  }

  const GOAL_MAX_H = 168; // hours in a week
  const GOAL_WARN_H = 80; // above this we ask if the student is sure

  function renderCreate() {
    $('#cEmojis').innerHTML = EMOJIS.map((e) =>
      '<button type="button" class="emoji-btn' + (e === draft.emoji ? ' active' : '') + '" data-emoji="' + e + '" aria-label="Icon ' + e + '">' + e + '</button>').join('');
    $$('#cVisibility .vis-opt').forEach((b) => b.classList.toggle('active', b.dataset.vis === draft.vis));
    const goal = $('#cGoal');
    goal.style.setProperty('--p', ((goal.value - goal.min) / (goal.max - goal.min)) * 100 + '%');
    $('#cGoalVal').textContent = goal.value + ' hours';
    const goalH = parseInt(goal.value, 10);
    const warn = $('#cGoalWarn');
    warn.hidden = goalH <= GOAL_WARN_H;
    if (!warn.hidden) {
      warn.textContent = 'Are you sure? ' + goalH + ' hours a week is about ' + (goalH / 7).toFixed(1) +
        ' hours every day. Pick a goal your group can really reach.';
    }
    $('#cNameCount').textContent = $('#cName').value.length;
    $('#cDescCount').textContent = $('#cDesc').value.length;

    const meP = SG.api.person('me');
    const name = $('#cName').value.trim() || 'Your group name';
    const desc = $('#cDesc').value.trim() || 'Your description will appear here.';
    const priv = SG.cloud.enabled && draft.vis === 'private';
    $('#cPreview').innerHTML =
      '<div class="find-top"><div class="group-emoji">' + draft.emoji + '</div><div><h3 class="card-title" style="margin:0">' + esc(name) + '</h3>' +
      '<div class="find-meta">1 member · ' + (priv ? 'private' : 'public') + ' · goal ' + goal.value + 'h/week</div></div></div>' +
      '<p class="group-desc">' + esc(desc) + '</p>' +
      '<div class="find-foot"><div class="avatars">' + avatar(meP) + '</div><span class="btn">' + (priv ? 'Invite only' : 'Join') + '</span></div>';
  }

  $('#createForm').addEventListener('input', renderCreate);
  $('#cEmojis').addEventListener('click', (e) => { const b = e.target.closest('[data-emoji]'); if (b) { draft.emoji = b.dataset.emoji; renderCreate(); } });
  $('#cVisibility').addEventListener('click', (e) => { const b = e.target.closest('[data-vis]'); if (b) { draft.vis = b.dataset.vis; renderCreate(); } });
  $('#createBack').addEventListener('click', () => setView('group'));
  $('#createCancel').addEventListener('click', () => setView('group'));
  $('#createdAnother').addEventListener('click', resetCreate);
  $('#createdOpen').addEventListener('click', () => {
    S.activeGroup = createdGroupId; SG.save(); groupTab = 'groups'; setView('group');
  });
  $('#createdCopy').addEventListener('click', async () => {
    const code = $('#createdCode').textContent;
    try { await navigator.clipboard.writeText(code); toast('Invite code copied: ' + code); } catch (e) { toast('Invite code: ' + code); }
  });
  $('#createForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#cName').value.trim();
    if (!name) { toast('Give your group a name'); $('#cName').focus(); return; }
    act($('#createSubmit'), async () => {
      const g = await SG.api.create(name, $('#cDesc').value.trim(), Math.min(GOAL_MAX_H, Math.max(1, parseInt($('#cGoal').value, 10) || 40)), draft.vis !== 'private', draft.emoji);
      createdGroupId = g.id;
      liveSignature = '';
      $('#createStep').hidden = true;
      $('#createdStep').hidden = false;
      $('#createdEmoji').textContent = g.emoji;
      $('#createdName').textContent = g.name + ' is ready';
      $('#createdText').textContent = !SG.cloud.enabled
        ? 'Demo mode: only you are in this group.'
        : g.public
          ? 'Friends can find it in "Find a group", or join right away with this code:'
          : 'It is private. Send this code to friends so they can join:';
      $('#createdCode').textContent = g.inviteCode || '';
      window.scrollTo({ top: 0 });
    });
  });

  $('#addFriendForm').addEventListener('submit', (e) => {
    e.preventDefault();
    act(e.submitter, async () => {
      const msg = await SG.cloud.addFriend($('#friendHandle').value);
      $('#friendHandle').value = '';
      toast(msg); renderFriends();
    });
  });
  $('#friendRequests').addEventListener('click', (e) => {
    const a = e.target.closest('[data-accept]');
    const d = e.target.closest('[data-decline]');
    if (a) act(a, async () => { await SG.cloud.acceptFriend(a.dataset.accept); toast('New friend!'); renderFriends(); });
    if (d) act(d, async () => { await SG.cloud.removeFriend(d.dataset.decline); renderFriends(); });
  });
  $('#joinCodeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = $('#joinCode').value.trim();
    if (!code) return;
    act(e.submitter, async () => {
      const g = await SG.cloud.joinByCode(code);
      $('#joinCode').value = ''; liveSignature = ''; groupTab = 'groups'; renderGroup();
      toast('Joined ' + (g ? g.name : 'the group'));
    });
  });
  $('#copyInvite').addEventListener('click', async () => {
    const code = $('#inviteCode').textContent;
    try { await navigator.clipboard.writeText(code); toast('Invite code copied: ' + code); } catch (e) { toast('Invite code: ' + code); }
  });

  /* person modal: any [data-person] opens it */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-person]');
    if (!el || el.closest('.modal')) return;
    const id = el.dataset.person;
    if (id === 'me') { setView('profile'); return; }
    const p = SG.api.person(id);
    if (!p) return;
    openModal(p.name,
      '<div class="profile-modal">' +
        '<div class="pm-top">' + avatar(p, 'md') + '<div><div class="friend-name">' + esc(p.name) + (p.studying ? ' <span class="dot on"></span>' : '') + '</div>' +
        '<div class="friend-handle">@' + esc(p.handle) + ' · ' + (p.studying ? 'studying for ' + t.short(p.session) : 'not studying now') + '</div></div></div>' +
        '<p class="group-desc">' + esc(p.bio) + '</p>' +
        '<div class="chips">' + p.tags.map((x) => '<span class="chip">' + esc(x) + '</span>').join('') + '</div>' +
        '<div class="stat-row">' +
          '<div class="stat"><span class="stat-label">Today</span><span class="stat-value mono">' + t.short(p.today) + '</span></div>' +
          '<div class="stat"><span class="stat-label">This week</span><span class="stat-value mono">' + t.short(p.week) + '</span></div>' +
          '<div class="stat"><span class="stat-label">Daily avg</span><span class="stat-value mono">' + t.short(p.week / 7) + '</span></div>' +
        '</div>' +
        (SG.cloud.enabled ? friendAction(p.id) : '') +
      '</div>',
      (root) => {
        const b = $('[data-friend-act]', root);
        if (!b) return;
        b.onclick = () => act(b, async () => {
          if (b.dataset.friendAct === 'add') toast(await SG.cloud.addFriend(p.handle));
          else { await SG.cloud.removeFriend(p.id); toast('Removed from friends'); }
          closeModal(); renderView(currentView);
        });
      });
  });

  function friendAction(id) {
    const isFriend = SG.api.friends().some((f) => f.id === id);
    const pending = SG.cloud.outgoing().some((f) => f.id === id);
    const p = SG.api.person(id);
    if (pending) return '<div class="form-actions"><button class="btn ghost" disabled>Request sent</button></div>';
    if (isFriend) return '<div class="form-actions"><button class="btn ghost danger" data-friend-act="remove">Remove friend</button></div>';
    if (!p.handle) return '';
    return '<div class="form-actions"><button class="btn" data-friend-act="add"><span class="ic" data-icon="plus"></span>Add friend</button></div>';
  }

  /* =========================================================
     MOTIVATION
     ========================================================= */
  let quoteShift = 0;
  function renderQuote() {
    const dayNum = Math.floor(t.startOfDay(Date.now()).getTime() / 86400000);
    const q = SG.QUOTES[(dayNum + quoteShift) % SG.QUOTES.length];
    $('#quoteText').textContent = q.t;
    $('#quoteAuthor').textContent = '\u2014 ' + q.a;
    $('#quoteDate').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }
  $('#nextQuote').addEventListener('click', () => {
    quoteShift++;
    const el = $('#quoteText');
    el.style.opacity = 0;
    setTimeout(() => { renderQuote(); el.style.opacity = 1; }, 250);
  });

  function renderGoals() {
    const today = t.dayKey(Date.now());
    const goals = S.goals.slice().sort((a, b) => (a.done - b.done) || ((a.due || '9') > (b.due || '9') ? 1 : -1));
    $('#goalsDone').textContent = S.goals.filter((g) => g.done).length;
    $('#goalsTotal').textContent = S.goals.length;
    $('#goalList').innerHTML = goals.length ? goals.map((g) => {
      const late = g.due && !g.done && g.due < today;
      const due = g.due ? new Date(g.due + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
      return '<li class="goal' + (g.done ? ' done' : '') + '" data-goal="' + g.id + '">' +
        '<button class="goal-check" data-check aria-label="Mark done"><span class="ic" data-icon="check"></span></button>' +
        '<span class="goal-text">' + esc(g.text) + '</span>' +
        (due ? '<span class="goal-due' + (late ? ' late' : '') + '">' + (late ? 'late · ' : '') + due + '</span>' : '') +
        '<button class="icon-btn" data-del aria-label="Delete goal"><span class="ic" data-icon="trash"></span></button>' +
      '</li>';
    }).join('') : '<li class="empty">No goals yet. Write one thing you want to finish this week.</li>';
    SG.hydrateIcons($('#goalList'));
  }
  $('#goalForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('#goalInput').value.trim();
    if (!text) return;
    S.goals.push({ id: Date.now().toString(36), text, due: $('#goalDate').value || null, done: false, created: Date.now() });
    $('#goalInput').value = ''; $('#goalDate').value = '';
    SG.save(); renderGoals(); renderMilestones();
  });
  $('#goalList').addEventListener('click', (e) => {
    const li = e.target.closest('[data-goal]');
    if (!li) return;
    const g = S.goals.find((x) => x.id === li.dataset.goal);
    if (e.target.closest('[data-check]')) { g.done = !g.done; if (g.done) toast('Goal done. Keep going!'); }
    if (e.target.closest('[data-del]')) S.goals = S.goals.filter((x) => x !== g);
    SG.save(); renderGoals(); renderMilestones();
  });

  function renderJourney() {
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(t.addDays(t.startOfDay(Date.now()), -i));
    const vals = days.map((d) => SG.stats.day(d));
    const max = Math.max(S.profile.dailyGoalMin * t.MIN, ...vals);
    $('#weekBars').innerHTML = days.map((d, i) => {
      const v = vals[i];
      const isToday = i === 6;
      return '<div class="bar-col' + (isToday ? ' is-today' : '') + '">' +
        '<div class="bar-v' + (v > 0 ? ' has' : '') + (isToday ? ' today' : '') + '" style="height:' + Math.max(2, (v / max) * 100) + '%">' + (v >= t.MIN ? '<span>' + t.hours(v) + '</span>' : '') + '</div>' +
        '<span class="bar-day">' + d.toLocaleDateString('en-US', { weekday: 'short' }) + '</span></div>';
    }).join('');
    const total7 = vals.reduce((a, b) => a + b, 0);
    $('#weekAvg').textContent = 'avg ' + t.short(total7 / 7) + ' / day';

    // heatmap: 16 weeks, columns are weeks (Mon..Sun)
    const start = t.addDays(t.startOfWeek(Date.now()), -7 * 15);
    const now = Date.now();
    let cells = '';
    for (let w = 0; w < 16; w++) {
      for (let d = 0; d < 7; d++) {
        const day = t.addDays(start, w * 7 + d);
        if (day.getTime() > now) { cells += '<i class="future"></i>'; continue; }
        const v = SG.stats.day(day);
        const h = v / t.HOUR;
        const lvl = v <= 0 ? 0 : h < 1 ? 1 : h < 2.5 ? 2 : h < 4 ? 3 : 4;
        cells += '<i class="l' + lvl + '" title="' + day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ': ' + t.short(v) + '"></i>';
      }
    }
    $('#heatmap').innerHTML = cells;
  }

  function renderMilestones() {
    const all = SG.stats.all();
    const streak = SG.stats.streak();
    const best = SG.stats.bestDay();
    const goalsDone = S.goals.filter((g) => g.done).length;
    const list = [
      { icon: 'play', name: 'First step', sub: 'Study for 1 minute', cur: all, need: t.MIN, fmt: t.short },
      { icon: 'clock', name: 'First hour', sub: '1 hour in total', cur: all, need: t.HOUR, fmt: t.short },
      { icon: 'target', name: 'Deep day', sub: 'Study 4h in one day', cur: best, need: 4 * t.HOUR, fmt: t.short },
      { icon: 'fire', name: 'On fire', sub: '7-day streak', cur: streak, need: 7, fmt: (n) => n + ' days' },
      { icon: 'check', name: 'Finisher', sub: 'Complete 5 goals', cur: goalsDone, need: 5, fmt: (n) => n + ' goals' },
      { icon: 'trophy', name: '50 hours', sub: '50 hours in total', cur: all, need: 50 * t.HOUR, fmt: t.short },
      { icon: 'spark', name: 'Month strong', sub: '30-day streak', cur: streak, need: 30, fmt: (n) => n + ' days' },
      { icon: 'globe', name: 'Centurion', sub: '100 hours in total', cur: all, need: 100 * t.HOUR, fmt: t.short },
    ];
    $('#milestones').innerHTML = list.map((m) => {
      const got = m.cur >= m.need;
      const pct = Math.min(100, (m.cur / m.need) * 100);
      return '<div class="milestone' + (got ? ' got' : '') + '"><span class="ic" data-icon="' + (got ? m.icon : 'lock') + '"></span>' +
        '<div><div class="milestone-name">' + m.name + '</div><div class="milestone-sub">' + (got ? 'Unlocked' : m.sub + ' · ' + m.fmt(m.cur)) + '</div></div>' +
        '<div class="bar"><span style="width:' + pct + '%"></span></div></div>';
    }).join('');
    $('#totalAll').textContent = 'All time ' + t.short(all);
    SG.hydrateIcons($('#milestones'));
  }

  function renderMotivation() { renderQuote(); renderGoals(); renderJourney(); renderMilestones(); }

  /* =========================================================
     PROFILE
     ========================================================= */
  function renderMe() {
    const p = S.profile;
    const meP = { name: p.name || 'You', avatar: p.avatar, hue: p.hue };
    paintAvatar($('#meAvatar'), meP);
    $('#meName').textContent = p.name || 'You';
  }

  function renderProfile() {
    const p = S.profile;
    renderMe();
    $('#pName').textContent = p.name || 'You';
    $('#pJoined').textContent = 'joined ' + new Date(p.joined).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toLowerCase();
    paintAvatar($('#pAvatar'), { name: p.name || 'You', avatar: p.avatar, hue: p.hue });
    $('#pStudying').textContent = p.studying || 'not set';
    $('#pSchool').textContent = p.school || 'not set';
    $('#pGoal').textContent = fmtGoal(p.dailyGoalMin) + ' a day';
    $('#pHandle').textContent = p.handle ? '@' + p.handle : 'not set';
    $('#pBio').textContent = p.bio || 'Tell people what you are studying for.';
    $('#pChips').innerHTML = (p.tags.length ? p.tags : ['add tags']).map((x) => '<span class="chip">' + esc(x) + '</span>').join('');
    renderProfileStats();
    renderNowPlaying();
  }
  function renderProfileStats() {
    $('#pToday').textContent = t.short(SG.stats.today());
    $('#pWeek').textContent = t.short(SG.stats.week());
    $('#pMonth').textContent = t.short(SG.stats.month());
    $('#pAll').textContent = t.short(SG.stats.all());
    $('#view-profile .profile-name .dot').classList.toggle('on', SG.timer.isStudying());
  }

  function resizeImage(file, size) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const reader = new FileReader();
      reader.onload = () => { img.src = reader.result; };
      reader.onerror = reject;
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        const s = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // Cyrillic (Russian + Kazakh) to Latin, for handle suggestions.
  const TR = { а: 'a', ә: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', ң: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ұ: 'u', ү: 'u', ф: 'f', х: 'h', һ: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ы: 'y', і: 'i', э: 'e', ю: 'yu', я: 'ya' };
  const translit = (str) => str.replace(/[\u0400-\u04FF]/g, (c) => (TR[c] != null ? TR[c] : ''));

  function openProfileEditor(first) {
    const p = S.profile;
    let newAvatar = p.avatar;
    openModal(first ? 'Welcome! Set up your profile' : 'Edit profile',
      '<form class="form" id="peForm">' +
        (first ? '<p class="hint">' + (SG.cloud.enabled ? 'You are in as a guest, no password needed. Pick a name, and a handle friends can find you by.' : 'This stays in your browser for now. You can change it any time.') + '</p>' : '') +
        '<div class="avatar-edit"><span class="avatar" id="peAvatar"></span>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn ghost file-btn"><span class="ic" data-icon="upload"></span>Upload photo<input type="file" id="peFile" accept="image/*"></label>' +
          '<button type="button" class="btn ghost" id="peRemove">Remove</button></div></div>' +
        '<div class="field-row">' +
          '<div class="field"><label>Name</label><input type="text" id="peName" maxlength="30" required value="' + esc(p.name) + '" placeholder="Your name"></div>' +
          '<div class="field"><label>Handle' + (SG.cloud.enabled ? ' (friends add you by it)' : '') + '</label><input type="text" id="peHandle" maxlength="24" value="' + esc(p.handle) + '" placeholder="username"' + (SG.cloud.enabled ? ' required pattern="@?[A-Za-z0-9_.]{2,24}"' : '') + '></div>' +
        '</div>' +
        '<div class="field-row">' +
          '<div class="field"><label>Studying for</label><input type="text" id="peStudying" maxlength="40" value="' + esc(p.studying) + '" placeholder="IELTS, UNT, SAT…"></div>' +
          '<div class="field"><label>School / university</label><input type="text" id="peSchool" maxlength="40" value="' + esc(p.school) + '"></div>' +
        '</div>' +
        '<div class="field"><label>About me</label><textarea id="peBio" rows="3" maxlength="240">' + esc(p.bio) + '</textarea></div>' +
        '<div class="field"><label>Currently (comma separated)</label><input type="text" id="peTags" maxlength="120" value="' + esc(p.tags.join(', ')) + '" placeholder="biology, lofi, early bird"></div>' +
        '<div class="form-actions">' + (first ? '' : '<button type="button" class="btn ghost" data-close>Cancel</button>') + '<button class="btn" type="submit">Save</button></div>' +
      '</form>',
      (root) => {
        const preview = () => paintAvatar($('#peAvatar', root), { name: $('#peName', root).value || 'You', avatar: newAvatar, hue: p.hue });
        preview();
        $('#peName', root).addEventListener('input', preview);
        if (SG.cloud.enabled && !p.handle) {
          const h = $('#peHandle', root);
          const suffix = String(Math.floor(Math.random() * 900) + 100);
          let touched = false;
          h.addEventListener('input', () => { touched = true; });
          $('#peName', root).addEventListener('input', (e) => {
            if (touched) return;
            const base = translit(e.target.value.toLowerCase()).normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 18);
            h.value = base ? base + suffix : '';
          });
        }
        $('#peFile', root).addEventListener('change', async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          try { newAvatar = await resizeImage(f, 256); preview(); } catch (err) { toast('Could not read that image'); }
        });
        $('#peRemove', root).addEventListener('click', () => { newAvatar = null; preview(); });
        $('#peForm', root).addEventListener('submit', (e) => {
          e.preventDefault();
          const next = {
            name: $('#peName', root).value.trim(),
            handle: $('#peHandle', root).value.trim().replace(/^@/, '').replace(/\s+/g, '_').toLowerCase(),
            studying: $('#peStudying', root).value.trim(),
            school: $('#peSchool', root).value.trim(),
            bio: $('#peBio', root).value.trim(),
            tags: $('#peTags', root).value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 8),
            avatar: newAvatar,
          };
          if (SG.cloud.enabled && !/^[a-z0-9_.]{2,24}$/.test(next.handle)) {
            toast('Pick a handle: 2 to 24 characters, only a-z, 0-9, _ and . (friends add you by it)');
            $('#peHandle', root).focus();
            return;
          }
          act(e.submitter, async () => {
            const old = Object.assign({}, p);
            Object.assign(p, next);
            if (SG.cloud.enabled) {
              try { await SG.cloud.saveProfile(); } catch (err) { Object.assign(p, old); throw err; }
            }
            SG.save(true); closeModal(); renderMe(); liveSignature = '';
            renderView(currentView);
            toast(first ? 'Welcome, ' + p.name + '!' : 'Profile saved');
          });
        });
      }, { locked: first && SG.cloud.enabled });
  }
  SG.ui = { openProfileEditor };
  $('#editProfileTop').addEventListener('click', () => openProfileEditor(false));
  $$('[data-edit]').forEach((b) => b.addEventListener('click', () => openProfileEditor(false)));
  $('#shareProfile').addEventListener('click', async () => {
    const p = S.profile;
    const text = (p.name || 'Me') + ' on Study Group: ' + t.short(SG.stats.week()) + ' this week, ' + SG.stats.streak() + '-day streak.';
    try { await navigator.clipboard.writeText(text); toast('Copied: ' + text); } catch (e) { toast(text); }
  });

  /* =========================================================
     Loop
     ========================================================= */
  let ticks = 0;
  function loop() {
    SG.timer.tick();
    ticks++;
    renderTimer();
    if (currentView === 'group' && groupTab === 'groups' && ticks % 2 === 0) renderLeaderboard();
    if (currentView === 'group' && groupTab === 'friends') {
      SG.api.friends().forEach((f) => { const el = $('[data-ftoday="' + f.id + '"]'); if (el) el.textContent = t.short(f.today); });
    }
    if (currentView === 'profile') renderProfileStats();
    if (currentView === 'motivation' && ticks % 30 === 0) { renderJourney(); renderMilestones(); }
  }

  // boot
  SG.hydrateIcons();
  applyCollapse();
  renderMe();
  renderNowPlaying();
  setView(location.hash.slice(1) || 'motivation');
  setInterval(loop, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  window.addEventListener('beforeunload', () => { SG.timer.tick(); SG.save(true); });

  /* =========================================================
     Accounts (Supabase)
     ========================================================= */
  document.body.classList.toggle('is-cloud', SG.cloud.enabled);
  document.body.classList.toggle('is-demo', !SG.cloud.enabled);

  function openAuth(mode, notice) {
    const signup = mode === 'signup';
    openModal(signup ? 'Create your account' : 'Welcome back',
      '<form class="form" id="authForm">' +
        '<p class="hint">' + esc(notice || (signup ? 'Study with friends: your time, groups and friends are saved in your account.' : 'Sign in to see your groups and friends.')) + '</p>' +
        (signup ? '<div class="field"><label>Name</label><input type="text" id="auName" maxlength="30" required autocomplete="name"></div>' : '') +
        '<div class="field"><label>Email</label><input type="email" id="auEmail" required autocomplete="email"></div>' +
        '<div class="field"><label>Password</label><input type="password" id="auPass" required minlength="6" autocomplete="' + (signup ? 'new-password' : 'current-password') + '"></div>' +
        '<div class="form-actions auth-actions">' +
          '<button type="button" class="link-btn" id="auSwitch">' + (signup ? 'I already have an account' : 'New here? Create an account') + '</button>' +
          '<button class="btn" type="submit">' + (signup ? 'Create account' : 'Sign in') + '</button>' +
        '</div>' +
      '</form>',
      (root) => {
        $('#auSwitch', root).onclick = () => openAuth(signup ? 'signin' : 'signup');
        $('#authForm', root).addEventListener('submit', (e) => {
          e.preventDefault();
          const email = $('#auEmail', root).value.trim();
          const pass = $('#auPass', root).value;
          act(e.submitter, async () => {
            const res = signup
              ? await SG.cloud.signUp(email, pass, $('#auName', root).value.trim())
              : await SG.cloud.signIn(email, pass);
            if (res.needsConfirm) { openAuth('signin', 'Check ' + email + ' and click the confirmation link, then sign in here.'); return; }
            afterSignIn(res);
          });
        });
      }, { locked: true });
  }

  function afterSignIn(res) {
    document.body.classList.toggle('is-guest', SG.cloud.isGuest());
    $('#guestNote').hidden = !SG.cloud.isGuest();
    closeModal();
    liveSignature = '';
    renderMe();
    renderView(currentView);
    if (res.isNew) setTimeout(() => openProfileEditor(true), 200);
    else if (!SG.cloud.isGuest()) toast('Signed in as ' + (S.profile.name || 'you'));
  }

  $('#signOutBtn').addEventListener('click', () => act($('#signOutBtn'), async () => {
    SG.timer.pause();
    await SG.cloud.signOut();
    openAuth('signin', 'You are signed out.');
  }));

  SG.on('cloud', () => {
    if (!modal.hidden && currentView !== 'group') return;
    if (currentView === 'group') renderGroup();
    else if (currentView === 'timer') renderLiveGrid(false);
  });

  function startDemo(reason) {
    document.body.classList.remove('is-cloud', 'is-guest');
    document.body.classList.add('is-demo');
    if (reason) setTimeout(() => toast(reason), 600);
    liveSignature = '';
    renderView(currentView);
    if (!S.profile.name) setTimeout(() => openProfileEditor(true), 400);
  }

  // Email + password sign-in is switched off for now: everyone enters as a guest.
  // To bring it back, call openAuth('signup') instead of SG.cloud.signInGuest() below.
  const USE_GUEST_ACCESS = true;

  if (SG.cloud.enabled) {
    SG.cloud.init()
      .then((res) => {
        if (res.signedIn) return res;
        return USE_GUEST_ACCESS ? SG.cloud.signInGuest() : (openAuth('signup'), null);
      })
      .then((res) => { if (res) afterSignIn(res); })
      .catch((e) => {
        console.error(e);
        SG.cloud.disable();
        const off = /anonymous/i.test(e.message);
        startDemo(off ? 'Guest access is not enabled on the server yet. Showing demo mode.' : 'Could not reach the server. Showing demo mode.');
      });
  } else {
    startDemo(SG.cloud.loadError);
  }
})();
