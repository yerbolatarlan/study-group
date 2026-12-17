# study-group
📚 Study on your own or with friends! A website with a study timer, background sounds, study groups and daily motivation.

🚧 **Status:** in development. Works in two modes: **demo** (no setup, fake friends and groups) and **online** (real accounts, friends and groups through Supabase).

## Features
- [x] **Timer**: stopwatch or Pomodoro, daily goal ring, today / week / streak. Keeps running after a page reload. Space starts and pauses.
- [x] **Sounds**: white, pink and brown noise generated in the browser (mixable, works offline), plus lofi and nature streams from YouTube, or any YouTube link you paste.
- [x] **Group**: your groups with a live "studying now" grid and a today / week leaderboard, friends with their profiles, find / join a group, and a separate page to create a group (icon, goal, public or private, live preview, invite code).
- [x] **Motivation**: quote of the day, your goals with deadlines, last 7 days chart, 16-week heatmap, milestones.
- [x] **Profile**: avatar upload, name, handle, about me, "currently" tags, study time, what you are listening to.
- [x] **Accounts** (Supabase): guest access for now (no email or password), friends by handle with requests, public groups and private groups with invite codes, live "studying now" status, study time synced between devices.

## Tech stack
Plain HTML, CSS and JavaScript. No build step, no frameworks.

```
index.html
css/styles.css
js/icons.js   inline SVG icons
js/data.js    quotes, YouTube streams, demo people and groups
js/config.js  Supabase URL and anon key (empty = demo mode)
js/store.js   saved state (localStorage), timer engine, stats, SG.api (demo social data)
js/cloud.js   Supabase: auth, sync, and the real SG.api
supabase/schema.sql  tables, Row Level Security, functions
js/audio.js   noise generator (Web Audio API) and YouTube player
js/app.js     the five views and navigation
```

## Connect Supabase (online mode)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the whole `supabase/schema.sql`, press **Run**.
3. Open **Project Settings > API** and copy the **Project URL** and the **anon public** key into `js/config.js`.
   Never put the `service_role` key there.
4. Optional, for easier testing: **Authentication > Sign In / Providers > Email**, turn off **Confirm email**.
   If you keep it on, new users must click the link in their email before they can sign in.
5. **Guest access** (on for now): **Authentication > Sign In / Providers**, turn on **Allow anonymous sign-ins**.
   Visitors get an account without email or password. It lives in their browser: clearing site data loses it.
   If this is off, the site falls back to demo mode. Email sign-in can come back later (`USE_GUEST_ACCESS` in `js/app.js`).
6. Open `index.html`.

How it works:
- Your study time is kept in the browser and uploaded every 30 seconds. Each day only grows on the server, so two devices never double-count.
- Friends' and groups' data refreshes every 20 seconds. "Studying now" turns off by itself if someone's tab has been closed for 3 minutes.
- Any signed-in user can read profiles and study times (needed for leaderboards). Private groups and friend requests are only visible to the people in them.
- Goals stay in the browser only.

Demo mode: leave `js/config.js` empty. Your data stays in localStorage and friends and groups are fake.

## Run locally
1. Clone the repository:
   `git clone https://github.com/yerbolatarlan/study-group.git`
2. Open `index.html` in your browser.

Fonts and YouTube streams need an internet connection; everything else works offline.
