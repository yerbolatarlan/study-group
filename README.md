# study-group
📚 Study on your own or with friends! A website with a study timer, background sounds, study groups and daily motivation.

🚧 **Status:** in development. The front end is done; groups and friends use demo data until a backend is connected.

## Features
- [x] **Timer**: stopwatch or Pomodoro, daily goal ring, today / week / streak. Keeps running after a page reload. Space starts and pauses.
- [x] **Sounds**: white, pink and brown noise generated in the browser (mixable, works offline), plus lofi and nature streams from YouTube, or any YouTube link you paste.
- [x] **Group**: your groups with a live "studying now" grid and a today / week leaderboard, friends with their profiles, find / join / create a group.
- [x] **Motivation**: quote of the day, your goals with deadlines, last 7 days chart, 16-week heatmap, milestones.
- [x] **Profile**: avatar upload, name, handle, about me, "currently" tags, study time, what you are listening to.
- [ ] Real accounts, friends and groups (backend, e.g. Supabase)

## Tech stack
Plain HTML, CSS and JavaScript. No build step, no frameworks.

```
index.html
css/styles.css
js/icons.js   inline SVG icons
js/data.js    quotes, YouTube streams, demo people and groups
js/store.js   saved state (localStorage), timer engine, stats, SG.api (social data)
js/audio.js   noise generator (Web Audio API) and YouTube player
js/app.js     the five views and navigation
```

Your own data (profile, study time, goals) is saved in your browser's localStorage.
Everything social goes through `SG.api` in `js/store.js`, so connecting a backend only means replacing that object.

## Run locally
1. Clone the repository:
   `git clone https://github.com/yerbolatarlan/study-group.git`
2. Open `index.html` in your browser.

Fonts and YouTube streams need an internet connection; everything else works offline.
