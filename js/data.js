/* Static content and demo social data.
 * Friends and groups are DEMO data until a backend (e.g. Supabase) is connected.
 * Everything social goes through SG.api in store.js, so swapping the source later
 * only touches that file. */
window.SG = window.SG || {};

SG.QUOTES = [
  { t: 'It always seems impossible until it is done.', a: 'Nelson Mandela' },
  { t: 'The secret of getting ahead is getting started.', a: 'Mark Twain (attributed)' },
  { t: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', a: 'Will Durant, on Aristotle' },
  { t: 'Success is the sum of small efforts, repeated day in and day out.', a: 'Robert Collier' },
  { t: 'You do not rise to the level of your goals. You fall to the level of your systems.', a: 'James Clear' },
  { t: 'Discipline is choosing between what you want now and what you want most.', a: 'Abraham Lincoln (attributed)' },
  { t: 'The expert in anything was once a beginner.', a: 'Helen Hayes' },
  { t: 'Don\u2019t watch the clock; do what it does. Keep going.', a: 'Sam Levenson' },
  { t: 'Education is the most powerful weapon which you can use to change the world.', a: 'Nelson Mandela' },
  { t: 'Live as if you were to die tomorrow. Learn as if you were to live forever.', a: 'Mahatma Gandhi (attributed)' },
  { t: 'An investment in knowledge pays the best interest.', a: 'Benjamin Franklin (attributed)' },
  { t: 'Focus on being productive instead of busy.', a: 'Tim Ferriss' },
  { t: 'It does not matter how slowly you go as long as you do not stop.', a: 'Confucius (attributed)' },
  { t: 'Motivation is what gets you started. Habit is what keeps you going.', a: 'Jim Ryun' },
  { t: 'The beautiful thing about learning is that no one can take it away from you.', a: 'B.B. King' },
  { t: 'Hard work beats talent when talent doesn\u2019t work hard.', a: 'Tim Notke' },
  { t: 'Either you run the day or the day runs you.', a: 'Jim Rohn' },
  { t: 'A year from now you may wish you had started today.', a: 'Karen Lamb' },
  { t: 'Quality is not an act, it is a habit.', a: 'Will Durant' },
  { t: 'The only way to do great work is to love what you do.', a: 'Steve Jobs' },
  { t: 'What we learn with pleasure we never forget.', a: 'Alfred Mercier' },
  { t: 'Concentrate all your thoughts upon the work at hand.', a: 'Alexander Graham Bell' },
  { t: 'Well done is better than well said.', a: 'Benjamin Franklin' },
  { t: 'Action is the foundational key to all success.', a: 'Pablo Picasso (attributed)' },
  { t: 'Start where you are. Use what you have. Do what you can.', a: 'Arthur Ashe' },
  { t: 'Strive for progress, not perfection.', a: 'Unknown' },
  { t: 'The man who moves a mountain begins by carrying away small stones.', a: 'Confucius (attributed)' },
  { t: 'You don\u2019t have to be great to start, but you have to start to be great.', a: 'Zig Ziglar' },
  { t: 'Dream big. Start small. Act now.', a: 'Robin Sharma' },
  { t: 'Learning never exhausts the mind.', a: 'Leonardo da Vinci (attributed)' },
];

SG.STREAMS = {
  lofi: [
    { id: '4xDzrJKXOOY', title: 'synthwave radio', by: 'Lofi Girl', live: true },
    { id: '7NOSDKb0HlU', title: 'lofi hip hop radio', by: 'Chillhop Music', live: true },
    { id: 'lTRiuFIWV54', title: '1 A.M Study Session', by: 'Lofi Girl' },
  ],
  nature: [
    { id: 'mPZkdNFkNps', title: 'Rain on window with thunder', by: 'Rain sounds' },
    { id: 'q76bMs-NwRk', title: 'Gentle night rain, 3 hours', by: 'Rain sounds' },
    { id: 'xNN7iTA57jM', title: 'Forest ambience, bird song', by: 'The Guild of Ambience' },
    { id: 'eKFTSSKCzWA', title: 'Forest waterfall', by: 'Nature sounds' },
    { id: 'WHPEKLQID4U', title: 'Ocean waves, 10 hours', by: 'Ocean sounds' },
  ],
};

SG.NOISES = [
  { id: 'white', name: 'White noise', desc: 'Bright, masks voices', icon: 'noise' },
  { id: 'pink', name: 'Pink noise', desc: 'Softer, like steady rain', icon: 'rain' },
  { id: 'brown', name: 'Brown noise', desc: 'Deep, like a waterfall', icon: 'leaf' },
];

/* Demo people. Minutes are "today" / "this week" before the page opened.
 * studying: true means their timer is running right now (it ticks live). */
SG.DEMO_PEOPLE = [
  { id: 'u1', name: 'Aruzhan', handle: 'aruzhan.k', hue: 160, studying: true, sinceMin: 47, todayMin: 252, weekMin: 1310, bio: 'NIS student. Chemistry olympiad prep. Coffee and Brown noise.', tags: ['chemistry', 'olympiad', 'brown noise'] },
  { id: 'u2', name: 'Daniyar', handle: 'dan.studies', hue: 200, studying: true, sinceMin: 12, todayMin: 188, weekMin: 1145, bio: 'IELTS 7.5 or bust. Mornings only.', tags: ['IELTS', 'english', 'early bird'] },
  { id: 'u3', name: 'Madina', handle: 'madi', hue: 320, studying: false, sinceMin: 0, todayMin: 301, weekMin: 1620, bio: 'Future doctor. Anatomy flashcards all day.', tags: ['medicine', 'anatomy', 'anki'] },
  { id: 'u4', name: 'Timur', handle: 'timur_codes', hue: 30, studying: true, sinceMin: 95, todayMin: 140, weekMin: 870, bio: 'Learning algorithms for UNT and Codeforces.', tags: ['coding', 'math', 'lofi'] },
  { id: 'u5', name: 'Aigerim', handle: 'aika', hue: 280, studying: false, sinceMin: 0, todayMin: 96, weekMin: 740, bio: 'SAT in March. Reading and writing grind.', tags: ['SAT', 'reading'] },
  { id: 'u6', name: 'Nurlan', handle: 'nurik', hue: 100, studying: true, sinceMin: 30, todayMin: 64, weekMin: 520, bio: 'Physics and calculus. Pomodoro gang.', tags: ['physics', 'calculus', 'pomodoro'] },
  { id: 'u7', name: 'Dana', handle: 'dana.reads', hue: 350, studying: false, sinceMin: 0, todayMin: 210, weekMin: 990, bio: 'History nerd. Writing my thesis slowly.', tags: ['history', 'thesis'] },
  { id: 'u8', name: 'Alikhan', handle: 'ali', hue: 220, studying: false, sinceMin: 0, todayMin: 0, weekMin: 365, bio: 'Back after a break. Starting again tomorrow.', tags: ['economics'] },
  { id: 'u9', name: 'Kamila', handle: 'kami', hue: 50, studying: true, sinceMin: 5, todayMin: 33, weekMin: 610, bio: 'Biology and white noise forever.', tags: ['biology', 'white noise'] },
  { id: 'u10', name: 'Yerlan', handle: 'yerlan', hue: 180, studying: false, sinceMin: 0, todayMin: 155, weekMin: 1200, bio: 'Grinding for KBTU.', tags: ['math', 'UNT'] },
];

SG.DEMO_FRIENDS = ['u1', 'u2', 'u3', 'u4', 'u6', 'u9'];

SG.DEMO_GROUPS = [
  { id: 'g1', name: '23 Hours Club', emoji: '\u23F3', desc: 'We study every day and compare hours at midnight. No excuses, just the timer.', members: ['u1', 'u2', 'u3', 'u4', 'u6', 'u9'], goalH: 150, public: true },
  { id: 'g2', name: 'IELTS 7.5 Squad', emoji: '\uD83C\uDDEC\uD83C\uDDE7', desc: 'Reading, listening and writing practice. Exam dates spread from January to April.', members: ['u2', 'u5', 'u7'], goalH: 60, public: true },
  { id: 'g3', name: 'Med School Grind', emoji: '\uD83E\uDE7A', desc: 'Future doctors. Anatomy, biology and chemistry. Anki streaks matter here.', members: ['u3', 'u9', 'u1'], goalH: 90, public: true },
  { id: 'g4', name: 'UNT 140+', emoji: '\uD83C\uDFAF', desc: 'Preparing for UNT together. Math, history of Kazakhstan, profile subjects.', members: ['u10', 'u4', 'u8'], goalH: 80, public: true },
  { id: 'g5', name: 'Night Owls', emoji: '\uD83E\uDD89', desc: 'For people who focus best after 22:00. Lofi on, lights off.', members: ['u4', 'u7', 'u10', 'u5'], goalH: 70, public: true },
  { id: 'g6', name: 'SAT Bootcamp', emoji: '\uD83D\uDCD8', desc: 'Digital SAT prep. Daily practice modules and weekly mock tests.', members: ['u5', 'u8'], goalH: 50, public: true },
];

SG.DEMO_JOINED = ['g1', 'g2'];
