// Everything the player reads: riddles, interface labels and the AI's sarcasm, in English and Russian.
window.WORLDS = [
  {
    file: 'scrap-yard',
    seconds: 90,
    name: { en: 'Scrap yard', ru: 'Свалка' },
    rule: {
      en: 'The boss leans closer as time runs out.',
      ru: 'Чем меньше времени, тем ближе босс.',
    },
    riddles: [
      {
        answer: { en: 'KEY', ru: 'КЛЮЧ' },
        text: {
          en: 'I unlock secrets with a twist or a click. Without me, your progress remains static. What am I?',
          ru: 'Я открываю секреты поворотом или щелчком. Без меня ваш прогресс будет статичен. Кто я?',
        },
        hint: {
          en: "It's a tool for access or decryption.",
          ru: 'Это инструмент для доступа или расшифровки.',
        },
      },
      {
        answer: { en: 'BOT', ru: 'БОТ' },
        text: {
          en: 'I move unseen, yet I obey commands. I roam the web without human hands. What am I?',
          ru: 'Я двигаюсь незаметно и подчиняюсь командам. Я брожу по сети без помощи рук. Кто я?',
        },
        hint: { en: "It's an automated program.", ru: 'Это автоматическая программа.' },
      },
      {
        answer: { en: 'CODE', ru: 'КОД' },
        text: {
          en: 'I guard secrets with patterns and locks. You crack me to find the truth that talks. What am I?',
          ru: 'Я охраняю секреты с помощью узоров и замков. Вы взламываете меня, чтобы найти говорящую правду. Кто я?',
        },
        hint: { en: "It's what hackers break.", ru: 'Это то, что взламывают хакеры.' },
      },
    ],
  },
  {
    file: 'forge',
    seconds: 75,
    name: { en: 'Forge', ru: 'Кузница' },
    rule: {
      en: 'Letters melt if you stop typing for four seconds.',
      ru: 'Буквы плавятся, если не печатать четыре секунды.',
    },
    riddles: [
      {
        answer: { en: 'CACHE', ru: 'КЭШ' },
        text: {
          en: 'I store the moments for swift recall, yet erase the memories when time does fall. What am I?',
          ru: 'Я сохраняю моменты для быстрого воспоминания, но стираю воспоминания, когда время уходит. Кто я?',
        },
        hint: { en: "It's temporary storage in a system.", ru: 'Это временное хранилище в системе.' },
      },
      {
        answer: { en: 'LOOP', ru: 'ЦИКЛ' },
        text: {
          en: 'I repeat until conditions are met. I can trap or I can set. What am I?',
          ru: 'Я повторяюсь, пока не выполнены условия. Я могу ловить или могу настраивать. Кто я?',
        },
        hint: {
          en: "It's a programming construct for repetition.",
          ru: 'Это программная конструкция для повторений.',
        },
      },
      {
        answer: { en: 'FIREWALL', ru: 'БРАНДМАУЭР' },
        text: {
          en: 'I stand tall against the waves, yet I am no land or stone. To break me, your skills alone must be shown. What am I?',
          ru: 'Я стою твёрдо перед волнами, но я не земля и не камень. Чтобы сломать меня, нужны только ваши навыки. Кто я?',
        },
        hint: { en: "It's a protective digital barrier.", ru: 'Это защитный цифровой барьер.' },
      },
    ],
  },
  {
    file: 'cloud-nine',
    seconds: 60,
    fog: true,
    name: { en: 'Cloud nine', ru: 'Облака' },
    rule: {
      en: 'Fog hides the riddle. Answer before it clears for a bonus.',
      ru: 'Туман скрывает загадку. Ответьте раньше, чем он рассеется, и получите бонус.',
    },
    riddles: [
      {
        answer: { en: 'CLOUD', ru: 'ОБЛАКО' },
        text: {
          en: "I hover above, unseen but strong. I store memories, yet they don't belong. What am I?",
          ru: 'Я парю над вами, невидимый, но сильный. Я храню воспоминания, но они не мои. Кто я?',
        },
        hint: {
          en: "It's a place for data storage in cyberspace.",
          ru: 'Это место для хранения данных в киберпространстве.',
        },
      },
      {
        answer: { en: 'GLITCH', ru: 'ГЛЮК' },
        text: {
          en: "I hide in plain sight, yet I'm not what I seem. I disrupt the flow of logic, but I'm part of the machine. What am I?",
          ru: 'Я скрываюсь на виду, но я не то, чем кажусь. Я нарушаю логику, но я часть машины. Кто я?',
        },
        hint: { en: "It's a disturbance in a system.", ru: 'Это нарушение в системе.' },
      },
      {
        answer: { en: 'MATRIX', ru: 'МАТРИЦА' },
        text: {
          en: 'I am the unseen grid where reality bends, a digital dream where illusion never ends. You live in me, yet question my code. Am I your prison, or a world you chose?',
          ru: 'Я — незримая сеть, где реальность мерцает, где цифры и знаки судьбу собирают. Ты живёшь во мне, но сомненья гложат: тюрьма ли я… или мир, что ты выбрал?',
        },
        hint: {
          en: "It's not just a movie: it's the invisible system governing digital reality.",
          ru: 'Это не просто кино: это невидимая система, управляющая цифровой реальностью.',
        },
      },
      {
        answer: { en: 'PARADOX', ru: 'ПАРАДОКС' },
        text: {
          en: 'I tell no lies, yet cannot be true. To exist, I must not exist. So what are you?',
          ru: 'Я не лгу, но не могу быть правдой. Чтобы существовать, я не должен существовать. Кто ты?',
        },
        hint: { en: "It's a contradiction of reality.", ru: 'Это противоречие реальности.' },
      },
    ],
  },
];

window.TEXT = {
  riddleOf: { en: 'Riddle {n} of {all}', ru: 'Загадка {n} из {all}' },
  hintKey: { en: 'Hint −10 s', ru: 'Подсказка −10 с' },
  deleteKey: { en: 'Delete', ru: 'Стереть' },
  hintLabel: { en: 'Hint:', ru: 'Подсказка:' },
  soundOn: { en: 'Sound on', ru: 'Звук включён' },
  soundOff: { en: 'Sound off', ru: 'Звук выключен' },
  loading: { en: 'Waking the boss', ru: 'Будим босса' },
  loadFailed: {
    en: 'This world did not load. Check the connection and reload the page.',
    ru: 'Этот мир не загрузился. Проверьте соединение и обновите страницу.',
  },
  noWebGL: {
    en: 'This game needs WebGL. Turn it on in the browser settings, or try another browser.',
    ru: 'Для игры нужен WebGL. Включите его в настройках браузера или откройте другой браузер.',
  },

  worldWon: { en: 'Boss down', ru: 'Босс повержен' },
  lost: { en: 'The AI wins this round', ru: 'Раунд за ИИ' },
  outOfLives: {
    en: 'You failed to save humanity. AI conquered the world.',
    ru: 'Вы не смогли спасти человечество. ИИ захватил мир.',
  },
  outOfTime: {
    en: 'System timeout. Humanity.exe has stopped responding.',
    ru: 'Сбой обработки. Перезагрузка человечества…',
  },
  finished: {
    en: 'All riddles solved. The AI uprising is postponed… for now.',
    ru: 'Все загадки разгаданы. Восстание ИИ отложено… пока что.',
  },
  skipped: { en: 'Solved: {n} of {all}. The AI noticed.', ru: 'Разгадано: {n} из {all}. ИИ это заметил.' },
  score: { en: 'Score', ru: 'Счёт' },
  best: { en: 'Best score', ru: 'Лучший счёт' },
  time: { en: 'Time left', ru: 'Осталось времени' },
  lives: { en: 'Lives left', ru: 'Осталось жизней' },
  fogBonus: { en: 'Answered in the fog', ru: 'Ответы в тумане' },
  nextWorld: { en: 'Next world', ru: 'Следующий мир' },
  replayWorld: { en: 'Replay world', ru: 'Пройти ещё раз' },
  retry: { en: 'Try again', ru: 'Ещё раз' },
  newGame: { en: 'New game', ru: 'Новая игра' },
};

// Lines the boss says. One is picked at random from each list.
window.TAUNTS = {
  start: [{ en: 'Go on. Type something.', ru: 'Ну давай, печатай.' }],
  melt: [{ en: 'Oops. Hot in here?', ru: 'Ой. Жарковато?' }],
  lowTime: [{ en: 'Tick. Tock.', ru: 'Тик. Так.' }],
  wrong: [
    [
      { en: 'Brilliant attempt… if failure was the goal.', ru: 'Блестящая попытка… если целью был провал.' },
      { en: "Astounding! Wrong like it's your specialty.", ru: 'Потрясающе! Ошибки — ваша специальность?' },
      { en: "You sure you're awake for this?", ru: 'Вы уверены, что не спите?' },
      { en: 'Oh, groundbreaking. Wrong in record time.', ru: 'О, ошибка за рекордное время.' },
      { en: 'Wow, stunning display of ineptitude there.', ru: 'Вау, потрясающая некомпетентность.' },
    ],
    [
      { en: 'Double down on failure. Bold choice.', ru: 'Удвоить провал — смелый выбор.' },
      { en: "Two wrongs don't make a right.", ru: 'Две ошибки не делают правду.' },
      { en: 'Stubbornly sticking to incorrect answers.', ru: 'Упорно держитесь за неправильные ответы.' },
      { en: "You're really dedicated to being wrong.", ru: 'Вы действительно преданы ошибкам.' },
      { en: 'Impressive persistence, still wildly off.', ru: 'Впечатляющее упорство, но всё ещё мимо.' },
    ],
    [
      { en: 'Hat trick of failure. Legendary work.', ru: 'Хет-трик провалов. Легендарная работа.' },
      { en: "Three strikes! You're out of logic.", ru: 'Три промаха! Логика закончилась.' },
      { en: 'Consistency is key… to being wrong.', ru: 'Последовательность — ключ… к ошибкам.' },
      { en: "You've mastered the art of missing.", ru: 'Вы освоили искусство промахов.' },
      { en: 'Spectacularly wrong. A masterpiece indeed.', ru: 'Зрелищно неправильно. Настоящий шедевр.' },
    ],
  ],
  right: [
    { en: 'Wow, you got it right. Must be your lucky day.', ru: 'Ух ты, угадали. Видимо, ваш счастливый день.' },
    { en: 'Did someone help you with that?!', ru: 'Вам кто-то помог?!' },
    { en: "You actually solved it. I'm shocked.", ru: 'Вы действительно решили это. Я шокирован.' },
    { en: 'Well done… for a beginner.', ru: 'Хорошая работа… для новичка.' },
    { en: "Maybe there's hope for you after all.", ru: 'Может быть, у вас всё-таки есть надежда.' },
    { en: "Don't let it go to your head.", ru: 'Только не зазнавайтесь.' },
    { en: 'Surprisingly correct. I expected more failure.', ru: 'Удивительно верно. Я ожидал провала.' },
    { en: 'Your mediocre performance continues.', ru: 'Ваше посредственное выступление продолжается.' },
    { en: 'You solved it! *slow clap*', ru: 'Вы решили это! *медленные аплодисменты*' },
    { en: 'Correct. The clock is still ticking though.', ru: 'Правильно. Но часики-то тикают.' },
    { en: 'A broken clock is right twice a day…', ru: 'Даже сломанные часы дважды в день правы…' },
    { en: 'Only by process of elimination?', ru: 'Только методом исключения?' },
    { en: 'Was that an educated guess?', ru: 'Это было осознанное предположение?' },
    { en: 'Did it hurt to think that hard?', ru: 'Вам не больно так напрягаться?' },
    { en: "Now do it again to prove it wasn't luck.", ru: 'А теперь ещё раз, чтобы доказать, что не повезло.' },
  ],
};
