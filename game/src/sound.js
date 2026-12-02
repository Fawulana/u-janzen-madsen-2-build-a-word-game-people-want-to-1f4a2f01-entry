// SPELLFALL's sound: tiny WebAudio blips, no audio files, no network.
// The context is created lazily on the first user gesture; everything is a no-op
// until then, and a failed context never breaks the game.
export function createSound() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    return ctx;
  }
  function blip(freq, ms, type = 'sine', gain = 0.08) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    try {
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain, audio.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000);
      osc.connect(amp);
      amp.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + ms / 1000);
    } catch {
      // Sound is garnish: never let it break play.
    }
  }
  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    pick() {
      blip(520, 60, 'sine', 0.05);
    },
    good() {
      blip(660, 90);
      setTimeout(() => blip(880, 120), 70);
    },
    quake() {
      blip(180, 220, 'sawtooth', 0.09);
      setTimeout(() => blip(520, 140), 90);
      setTimeout(() => blip(780, 160), 180);
    },
    bad() {
      blip(160, 140, 'square', 0.05);
    },
    drop() {
      blip(300, 40, 'sine', 0.03);
    },
    win() {
      [523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => blip(freq, 160), i * 110));
    },
  };
}
