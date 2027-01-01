// Sound effects. The scene announces what happens on screen and each event plays its sample,
// so sound stays in step with the picture, slow motion included.
window.Sound = (() => {
  const MELODY = [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5, 3, 3.333]; // pitch of each landing letter
  const buffers = {}; // world file name -> sample name -> AudioBuffer
  let context, output, room, world;
  let enabled = true;

  const decode = async (name) => {
    if (buffers[name]) return;
    const { sounds } = await Assets.load(name);
    const set = (buffers[name] = {});
    const decoder = new OfflineAudioContext(1, 1, 44100);
    for (const key in sounds) {
      const bytes = Uint8Array.from(atob(sounds[key]), (c) => c.charCodeAt(0));
      decoder.decodeAudioData(bytes.buffer).then(
        (buffer) => {
          set[key] = buffer;
          if (key === 'amb') ambience();
        },
        () => {}, // a browser without this codec simply stays silent
      );
    }
    delete PACKS[name].sounds; // the base64 text is no longer needed
  };

  const play = (name, volume = 1, x = 0, rate = 1) => {
    const buffer = buffers[world]?.[name] ?? buffers.common?.[name];
    if (!enabled || !context || !buffer) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const pan = context.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    pan.pan.value = Math.max(-0.7, Math.min(0.7, x / 7));
    source.connect(gain).connect(pan).connect(output);
    source.start();
  };

  // The quiet background loop of the current world
  const ambience = () => {
    const buffer = enabled && buffers[world]?.amb;
    if (!context || room?.buffer === (buffer || null)) return;
    if (room) {
      room.gain.gain.setTargetAtTime(0, context.currentTime, 0.25);
      room.source.stop(context.currentTime + 1.5);
      room = null;
    }
    if (!buffer) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.16, context.currentTime, 0.8);
    source.connect(gain).connect(output);
    source.start();
    room = { source, gain, buffer };
  };

  // Browsers allow sound only after a click or a key press
  const wake = () => {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      context = new Context({ latencyHint: 'interactive' });
      output = context.createDynamicsCompressor();
      output.threshold.value = -12;
      output.ratio.value = 5;
      output.attack.value = 0.002;
      output.release.value = 0.18;
      const master = context.createGain();
      master.gain.value = 0.85;
      output.connect(master).connect(context.destination);
    }
    if (!document.hidden) context.resume();
    ambience();
  };

  document.addEventListener('visibilitychange', () => {
    if (context) document.hidden ? context.suspend() : context.resume();
  });

  const vary = () => 0.96 + Math.random() * 0.08;
  const pick = (n) => Math.floor(Math.random() * n);
  const EVENTS = {
    key: (e) => play(`key${pick(3)}`, 0.55, e.x, vary()),
    land: (e) => play('land', 0.34, e.x, MELODY[e.n % 10]),
    melt: (e) => play('sizz', 0.7, e.x),
    throw: (e) => play('sizz', 0.22, e.x, 1.7),
    wind: (e) => play('wind', 0.75, e.x),
    zap: (e) => play('zap', 0.6, e.x, vary()),
    strike: (e) => play('strike', 1, e.x),
    shat: (e) => play('shat', 0.75, e.x, vary()),
    roar: () => play('roar', 0.6, 0, vary()),
    laugh: () => play('laugh', 0.6),
    hit: (e) => play('hit', 0.8 * e.big, e.x, e.big > 1 ? 0.82 : 1 + 0.03 * e.n),
    hurt: (e) => play(`hurt${e.n % 2}`, 0.5, e.x, 1 + 0.035 * e.n),
    die: () => play('die'),
    tick: (e) => play('tick', 0.5, 0, e.high ? 1 : 0.8),
    win: () => play('win', 0.7),
    lose: () => play('lose', 0.7),
  };

  return {
    wake,
    on: (name, event = {}) => EVENTS[name]?.(event),
    setWorld(name) {
      world = name;
      decode('common').catch(() => {});
      decode(name).catch(() => {});
      ambience();
    },
    get enabled() {
      return enabled;
    },
    set enabled(value) {
      enabled = value;
      ambience();
    },
  };
})();
