// Tiny synthesised sounds: a kick thump, a whistle and a crowd swell.
// Everything is made with the Web Audio API; the game ships no audio files.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gainValue, when = 0) {
    const audio = ensure();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(gainValue, audio.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + when + seconds);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(audio.currentTime + when);
    oscillator.stop(audio.currentTime + when + seconds);
  }

  return {
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    kick() {
      tone(140, 0.12, 'sine', 0.25);
    },
    whistle(long = false) {
      tone(2100, long ? 0.5 : 0.18, 'square', 0.08);
      if (long) tone(2100, 0.4, 'square', 0.08, 0.55);
    },
    cheer() {
      // A swell of short noise-like tones stands in for the crowd.
      for (let i = 0; i < 14; i += 1) {
        tone(500 + Math.random() * 900, 0.3, 'triangle', 0.05, i * 0.05);
      }
    },
  };
}
