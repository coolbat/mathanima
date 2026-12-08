// Original scores synthesized locally from pitch, rhythm, and envelope data.
export const MUSIC = [
  { id: 'none', name: '无配乐', description: '保留纯画面，方便后期另加音轨。' },
  { id: 'tide', name: '潮汐', description: '柔和的低音和弦，像呼吸一样起伏。' },
  { id: 'stardust', name: '星尘', description: '明亮的钟音和短回声，适合星空与几何。' },
  { id: 'still', name: '静谧', description: '稀疏的长音，给画面留一点空间。' },
];

const hz = note => 440 * 2 ** ((note - 69) / 12);
const previewLength = 6;

function tone(ctx, output, { note, at, length, level, attack, wave = 'sine', detune = 0, pan = 0 }) {
  if (length < 0.07) return;
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  const peak = at + Math.min(attack, length * 0.4);
  const end = at + length;
  oscillator.type = wave;
  oscillator.frequency.value = hz(note);
  oscillator.detune.value = detune;
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(level, peak);
  envelope.gain.exponentialRampToValueAtTime(Math.max(level * 0.18, 0.0001), end - length * 0.12);
  envelope.gain.linearRampToValueAtTime(0, end);
  oscillator.connect(envelope);
  if (pan && typeof ctx.createStereoPanner === 'function') {
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    envelope.connect(stereo).connect(output);
  } else {
    envelope.connect(output);
  }
  oscillator.start(at);
  oscillator.stop(end);
}

function score(ctx, output, id, start, length) {
  const add = (note, offset, duration, level, attack, options = {}) => {
    tone(ctx, output, {
      note, at: start + offset, length: Math.min(duration, length - offset),
      level, attack, ...options,
    });
  };
  if (id === 'tide') {
    const chords = [[38, 50, 57, 64, 65], [34, 53, 57, 60, 65], [36, 48, 55, 62, 64]];
    chords.forEach(([bass, ...notes], i) => {
      const offset = i * 3.55;
      add(bass, offset, 4.25, 0.16, 0.8);
      notes.forEach((note, j) => {
        add(note, offset + j * 0.12, 4.45, 0.073, 1.35, { detune: j % 2 ? 2.5 : -2, pan: j % 2 ? 0.35 : -0.35 });
        add(note + 12, offset + 0.75 + j * 0.28, 2.7, 0.016, 0.4, { pan: j % 2 ? -0.55 : 0.55 });
      });
    });
  } else if (id === 'stardust') {
    const melody = [74, 78, 81, 83, 78, 86, 81, 76, 79, 83, 88, 86, 79, 83, 90, 81];
    for (let i = 0; i * 0.45 < length; i++) {
      const note = melody[i % melody.length];
      const at = i * 0.45;
      const pan = i % 2 ? 0.45 : -0.45;
      add(note, at, 0.92, i % 4 === 0 ? 0.14 : 0.10, 0.018, { pan });
      add(note + 19, at, 0.32, 0.035, 0.012, { pan });
      add(note, at + 0.22, 0.64, 0.023, 0.02, { pan: -pan });
      if (i % 8 === 0) add([43, 45, 40, 47][Math.floor(i / 8) % 4], at, 3.9, 0.18, 0.5);
    }
  } else if (id === 'still') {
    const chords = [[41, 53, 60, 65, 67], [36, 55, 60, 62, 67], [38, 57, 60, 65, 69]];
    chords.forEach((notes, i) => {
      const offset = i * 4;
      notes.forEach((note, j) => {
        add(note, offset + j * 0.08, 5.2, j === 0 ? 0.115 : 0.062, 1.65, { wave: 'triangle', pan: (j - 2) * 0.19 });
      });
      add([72, 69, 74][i], offset + 0.65, 3.8, 0.075, 0.12, { pan: -0.3 });
      add([76, 79, 77][i], offset + 2.15, 3.4, 0.043, 0.28, { pan: 0.3 });
    });
  }
}

function resumeContext(context) {
  return new Promise((resolve, reject) => {
    const unavailable = () => new Error('无法播放所选配乐。请重试，或切换到「无配乐」。');
    const deadline = setTimeout(() => reject(unavailable()), 2600);
    // Call resume now; browsers may require the original pointer/keyboard gesture.
    let resumed;
    try { resumed = context.resume(); } catch {
      clearTimeout(deadline);
      reject(unavailable());
      return;
    }
    Promise.resolve(resumed).then(() => {
      clearTimeout(deadline);
      if (context.state === 'running') resolve();
      else reject(unavailable());
    }, () => {
      clearTimeout(deadline);
      reject(unavailable());
    });
  });
}

function createSession({ musicId, volume = 65, monitor }) {
  if (musicId === 'none' || !musicId) return null;
  if (!MUSIC.some(({ id }) => id === musicId)) throw new Error('找不到所选配乐。');
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Context) throw new Error('此浏览器无法合成配乐，请用 Chrome 或 Edge，或切换到「无配乐」。');
  let context;
  try {
    context = new Context();
    const master = context.createGain();
    const destination = monitor ? context.destination : context.createMediaStreamDestination();
    master.connect(destination);
    const track = monitor ? null : destination.stream.getAudioTracks()[0];
    if (!monitor && !track) throw new Error('无法创建音轨。');
    const ready = resumeContext(context);
    let stopped = false;
    return {
      track,
      ready,
      play(length) {
        if (stopped) return;
        const lead = 0.035;
        const start = context.currentTime + lead;
        const end = start + length - lead;
        const amount = Math.max(0, Math.min(100, Number(volume) || 0)) / 100;
        master.gain.setValueAtTime(0, start);
        master.gain.linearRampToValueAtTime(amount, start + 0.17);
        master.gain.setValueAtTime(amount, end - 0.38);
        master.gain.linearRampToValueAtTime(0, end - 0.025);
        score(context, master, musicId, start, length - lead);
      },
      stop() {
        if (stopped) return;
        stopped = true;
        track?.stop();
        void context.close().catch(() => {});
      },
    };
  } catch {
    if (context) void context.close().catch(() => {});
    throw new Error('无法初始化配乐。请重试，或切换到「无配乐」。');
  }
}

export function createExportMusic(project) {
  return createSession({ ...project, monitor: false });
}

/** Starts an audible six-second preview. Call within a user gesture. */
export function previewMusic(project) {
  let session;
  try {
    session = createSession({ ...project, monitor: true });
  } catch (error) {
    return { stop() {}, ready: Promise.reject(error) };
  }
  if (!session) return { stop() {}, ready: Promise.resolve() };
  let stopped = false;
  let timer;
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    session.stop();
  }
  const ready = session.ready.then(() => {
    if (stopped) return;
    session.play(previewLength);
    timer = setTimeout(stop, previewLength * 1000 + 100);
  }).catch(error => {
    if (stopped) return;
    stop();
    throw error;
  });
  return { stop, ready };
}
