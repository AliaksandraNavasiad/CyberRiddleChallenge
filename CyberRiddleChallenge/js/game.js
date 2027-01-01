// Rules, score and interface. Drives the 3D scene in scene.js.
(() => {
  const LIVES = 3;
  const HINT_COST = 10; // seconds
  const MELT_AFTER = 4; // seconds without typing
  const LOW_TIME = 10; // seconds
  const FOG_BONUS = 200; // points for answering while the whole riddle is still hidden
  const SAVE_KEY = 'cyber-riddle-challenge';

  const LAYOUT = {
    en: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
    ru: ['ЙЦУКЕНГШЩЗХЪ', 'ФЫВАПРОЛДЖЭ', 'ЯЧСМИТЬБЮ'],
  };
  // Physical keys in the same order, so either game language works with either keyboard layout
  const CODES = [
    'KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight',
    'KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote',
    'KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period',
  ].map((row) => row.split(' '));

  const LEVELS = WORLDS.flatMap((world, w) =>
    world.riddles.map((riddle, i) => ({
      ...riddle,
      w,
      first: i === 0,
      last: i === world.riddles.length - 1,
    })),
  );

  const $ = (id) => document.getElementById(id);
  const scene = window.Scene;

  // ---------- saved progress
  const save = { level: 0, lang: 'en', sound: true, scores: [], best: 0 };
  try {
    const stored = JSON.parse(localStorage.getItem(SAVE_KEY)) ?? {};
    if (LEVELS[stored.level]) save.level = stored.level;
    if (LAYOUT[stored.lang]) save.lang = stored.lang;
    else if (/^ru\b/.test(navigator.language)) save.lang = 'ru';
    save.sound = stored.sound !== false;
    if (Array.isArray(stored.scores)) save.scores = stored.scores.slice(0, LEVELS.length);
    save.best = Number(stored.best) || 0;
  } catch {
    // no storage: play without saving
  }
  const store = () => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // storage is full or blocked
    }
  };

  // ---------- state of the current riddle
  let round; // replaced for every attempt, so late callbacks can tell that they are out of date
  let playing = false; // the clock waits for the first key press or click
  let lineTimer;

  const t = (entry) => entry[save.lang];
  const fill = (entry, values) => t(entry).replace(/{(\w+)}/g, (_, key) => values[key]);
  const level = () => LEVELS[save.level];
  const world = () => WORLDS[level().w];
  const answer = () => t(level().answer);
  const words = () => t(level().text).split(' ');
  const total = (key) => save.scores.reduce((sum, s) => sum + (s?.[key] ?? 0), 0);

  // ---------- interface
  const say = (lines, ms = 2400) => {
    const bubble = $('bubble');
    bubble.textContent = t(lines[Math.floor(Math.random() * lines.length)]);
    const mouth = scene.mouth();
    const x = Math.min(mouth.x, innerWidth - bubble.offsetWidth - 10);
    const y = Math.max(8, mouth.y - bubble.offsetHeight);
    bubble.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
    bubble.classList.add('on');
    clearTimeout(lineTimer);
    lineTimer = setTimeout(() => bubble.classList.remove('on'), ms);
  };

  const drawStatus = () => {
    const left = Math.max(0, round.left);
    $('time').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('time').classList.toggle('low', left <= LOW_TIME);
    $('bar').firstElementChild.style.transform = `scaleX(${left / world().seconds})`;
    [...$('lamps').children].forEach((lamp, i) => lamp.classList.toggle('off', i >= round.lives));
    $('lamps').setAttribute('aria-label', `${round.lives}/${LIVES}`);
    scene.near(1 - left / world().seconds);
  };

  const drawRiddle = () => {
    $('riddle').replaceChildren(
      ...words().flatMap((word, i) => {
        const span = document.createElement('span');
        span.textContent = word;
        if (i >= round.seen) span.className = 'fog';
        return [span, ' '];
      }),
    );
    $('riddle').classList.toggle('long', t(level().text).length > 130);
    $('count').textContent = fill(TEXT.riddleOf, { n: save.level + 1, all: LEVELS.length });
  };

  const drawMenu = () => {
    document.documentElement.lang = save.lang;
    document.body.dataset.world = world().file;
    $('worlds').replaceChildren(
      ...WORLDS.map((item, w) => {
        const button = document.createElement('button');
        button.className = 'key';
        button.dataset.w = w;
        button.setAttribute('aria-pressed', w === level().w);
        button.textContent = t(item.name);
        const pips = document.createElement('i');
        LEVELS.forEach((l, i) => {
          if (l.w === w)
            pips.append(Object.assign(document.createElement('b'), { className: save.scores[i] ? 'solved' : '' }));
        });
        button.append(pips);
        return button;
      }),
    );
    for (const lang of ['en', 'ru']) $(lang).setAttribute('aria-pressed', lang === save.lang);
    const label = t(save.sound ? TEXT.soundOn : TEXT.soundOff);
    $('sound').setAttribute('aria-label', label);
    $('sound').title = label;
    $('sound').classList.toggle('muted', !save.sound);
  };

  // ---------- starting a riddle
  const newRound = () => {
    clearInterval(round?.clock);
    const size = answer().length;
    const me = (round = {
      letters: Array(size).fill(''),
      locked: Array(size).fill(false),
      lives: LIVES,
      left: world().seconds,
      idle: 0,
      seen: world().fog ? 2 : Infinity,
      hints: 0,
      over: false,
      busy: false,
    });
    round.clock = setInterval(() => tick(me), 1000);
    $('note').textContent = t(world().rule);
    $('card').classList.remove('on');
    drawMenu();
    drawRiddle();
    store();
  };

  // Loads the world if needed, then sets the whole stage
  const start = async () => {
    const { w } = level();
    newRound();
    round.busy = true;
    const me = round;
    $('loading').textContent = t(TEXT.loading);
    $('loading').classList.add('on');
    try {
      await scene.prepare(w);
    } catch {
      if (me === round) $('loading').textContent = t(TEXT.loadFailed);
      return;
    }
    if (me !== round) return;
    $('loading').classList.remove('on');
    Sound.setWorld(world().file);
    scene.reset();
    scene.setWorld(w);
    scene.setKeys(LAYOUT[save.lang], [t(TEXT.hintKey), t(TEXT.deleteKey)]);
    scene.setRail(answer().length);
    scene.setBoss(w);
    round.busy = false;
    drawStatus();
    say(TAUNTS.start, 3200);
    if (WORLDS[w + 1]) Assets.load(WORLDS[w + 1].file).catch(() => {});
  };

  // The next riddle in the same world: the boss stays, wounds included
  const advance = () => {
    save.level++;
    newRound();
    scene.setRail(answer().length);
    scene.heal();
    drawStatus();
  };

  const goTo = (index) => {
    save.level = index;
    start();
  };

  // ---------- playing
  const tick = (me) => {
    if (me !== round || round.over || round.busy || document.hidden) return;
    if (!playing && !world().fog) return;
    round.left--;
    round.idle++;
    if (world().fog && round.seen < words().length) {
      round.seen += Math.ceil(words().length / 20);
      drawRiddle();
    }
    if (level().w === 1 && round.idle >= MELT_AFTER) {
      const i = lastLetter();
      if (i >= 0) {
        round.letters[i] = '';
        scene.drop(i, true);
        say(TAUNTS.melt, 1200);
      }
      round.idle = MELT_AFTER - 2;
    }
    if (round.left === LOW_TIME) {
      say(TAUNTS.lowTime);
      scene.roar(0.8);
    }
    if (round.left < LOW_TIME && round.left > 0) Sound.on('tick', { high: round.left % 2 });
    drawStatus();
    if (round.left <= 0) lose(TEXT.outOfTime);
  };

  const lastLetter = () => round.letters.findLastIndex((c, i) => c && !round.locked[i]);

  const type = (c) => {
    if (round.over || round.busy) return;
    const i = round.letters.indexOf('');
    if (i < 0 || !LAYOUT[save.lang].join('').includes(c)) return;
    playing = true;
    round.idle = 0;
    round.letters[i] = c;
    scene.look(c);
    const full = !round.letters.includes('');
    const me = round;
    if (full) round.busy = true;
    scene.fly(c, i, () => {
      if (full && me === round) scene.after(0.16, () => me === round && check());
    });
  };

  const erase = () => {
    if (round.over || round.busy) return;
    scene.act('del');
    const i = lastLetter();
    if (i < 0) return;
    round.letters[i] = '';
    round.idle = 0;
    scene.drop(i);
  };

  // The first hint explains, each later one also places a letter
  const hint = () => {
    if (round.over || round.busy) return;
    scene.act('hint');
    playing = true;
    round.left -= HINT_COST;
    const label = document.createElement('b');
    label.textContent = t(TEXT.hintLabel);
    $('note').replaceChildren(label, ' ', t(level().hint));
    if (round.hints++) {
      const i = round.locked.indexOf(false);
      if (i < round.letters.length - 1) {
        round.letters.forEach((c, j) => {
          if (!c || round.locked[j]) return;
          round.letters[j] = '';
          scene.drop(j);
        });
        round.letters[i] = answer()[i];
        round.locked[i] = true;
        scene.lock(i);
        scene.fly(answer()[i], i, null, true);
      }
    }
    drawStatus();
    if (round.left <= 0) lose(TEXT.outOfTime);
  };

  const check = () => {
    const me = round;
    if (round.letters.join('') === answer()) return win();
    round.lives--;
    round.idle = 0;
    const taunt = TAUNTS.wrong[LIVES - 1 - round.lives];
    if (!round.lives) {
      say(taunt);
      return lose(TEXT.outOfLives);
    }
    scene.smash(() => {
      if (me !== round) return;
      round.letters = round.letters.map((c, i) => (round.locked[i] ? c : ''));
      round.busy = false;
      drawStatus();
      say(taunt);
      scene.after(3.2, () => me === round && !round.over && scene.heal());
    });
  };

  const win = () => {
    const me = round;
    round.over = true;
    const count = words().length;
    const hidden = world().fog ? Math.max(0, count - round.seen) / (count - 2) : 0;
    const time = round.left * 10;
    const lives = round.lives * 50;
    const fog = Math.round((hidden * FOG_BONUS) / 10) * 10;
    save.scores[save.level] = { time, lives, fog, sum: time + lives + fog };
    store();
    drawMenu();
    say(TAUNTS.right);
    const { last } = level();
    scene.launch(() => {
      if (me === round) last ? showWorldCard() : advance();
    }, last);
  };

  const lose = (reason) => {
    const me = round;
    round.over = true;
    scene.hurl(() => {
      if (me !== round) return;
      Sound.on('lose');
      showCard({ title: TEXT.lost, text: t(reason), buttons: [[TEXT.retry, start]] });
    });
    scene.after(0.64, drawStatus);
  };

  // ---------- result cards
  const showCard = ({ title, score, text = '', rows = [], buttons }) => {
    clearInterval(round.clock);
    $('title').textContent = t(title);
    $('score').textContent = score ?? '';
    $('text').textContent = text;
    $('rows').replaceChildren(
      ...rows.map(([label, value]) => {
        const row = document.createElement('span');
        const number = document.createElement('b');
        number.textContent = value;
        row.append(t(label), number);
        return row;
      }),
    );
    $('actions').replaceChildren(
      ...buttons.map(([label, action]) => {
        const button = document.createElement('button');
        button.className = 'key';
        button.textContent = t(label);
        button.onclick = action;
        return button;
      }),
    );
    $('card').classList.add('on');
    $('actions').firstElementChild.focus();
  };

  const showWorldCard = () => {
    Sound.on('win');
    const { w } = level();
    const begin = LEVELS.findIndex((l) => l.w === w);
    const replay = [TEXT.replayWorld, () => goTo(begin)];
    if (WORLDS[w + 1]) {
      const sum = (key) => LEVELS.reduce((n, l, i) => n + (l.w === w ? (save.scores[i]?.[key] ?? 0) : 0), 0);
      const next = save.level + 1;
      showCard({
        title: TEXT.worldWon,
        score: sum('sum'),
        rows: [
          [TEXT.time, `+${sum('time')}`],
          [TEXT.lives, `+${sum('lives')}`],
        ],
        buttons: [[TEXT.nextWorld, () => goTo(next)], replay],
      });
      return;
    }
    const solved = LEVELS.filter((_, i) => save.scores[i]).length;
    save.best = Math.max(save.best, total('sum'));
    store();
    showCard({
      title: TEXT.worldWon,
      score: total('sum'),
      text: solved === LEVELS.length ? t(TEXT.finished) : fill(TEXT.skipped, { n: solved, all: LEVELS.length }),
      rows: [
        [TEXT.time, `+${total('time')}`],
        [TEXT.lives, `+${total('lives')}`],
        [TEXT.fogBonus, `+${total('fog')}`],
        [TEXT.best, save.best],
      ],
      buttons: [
        [
          TEXT.newGame,
          () => {
            save.scores = [];
            goTo(0);
          },
        ],
        replay,
      ],
    });
  };

  // ---------- input
  $('worlds').onclick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    Sound.wake();
    goTo(LEVELS.findIndex((l) => l.w === Number(button.dataset.w)));
  };
  for (const lang of ['en', 'ru']) {
    $(lang).onclick = () => {
      Sound.wake();
      if (lang === save.lang) return;
      save.lang = lang;
      start();
    };
  }
  $('sound').onclick = () => {
    Sound.enabled = save.sound = !save.sound;
    Sound.wake();
    store();
    drawMenu();
  };
  $('stage').onpointerdown = (event) => {
    Sound.wake();
    const key = scene.hitKey(event);
    if (!key) return;
    if (key.act === 'hint') hint();
    else if (key.act === 'del') erase();
    else type(key.c);
  };
  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || $('card').classList.contains('on')) return;
    if (event.key === 'Backspace') {
      event.preventDefault();
      Sound.wake();
      erase();
      return;
    }
    let c = event.key.length === 1 ? event.key.toUpperCase() : '';
    if (!c || c === ' ') return;
    if (!LAYOUT[save.lang].join('').includes(c)) {
      const row = CODES.findIndex((codes) => codes.includes(event.code));
      c = row < 0 ? '' : LAYOUT[save.lang][row][CODES[row].indexOf(event.code)];
    }
    if (!c || event.repeat) return;
    event.preventDefault();
    Sound.wake();
    type(c);
  });

  // ---------- first start
  if (!scene) {
    $('loading').textContent = t(TEXT.noWebGL);
    return;
  }
  Sound.enabled = save.sound;
  scene.onEvent = Sound.on;
  // Letters are painted on the keys, so wait a moment for the fonts
  const fonts = ['800 74px Unbounded', '700 50px Rubik'].map((font) => document.fonts.load(font, 'AЯ'));
  const patience = new Promise((resolve) => setTimeout(resolve, 2500));
  Promise.race([Promise.allSettled(fonts), patience]).then(() => {
    scene.start();
    start();
  });
})();
