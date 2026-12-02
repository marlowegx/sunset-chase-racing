// audio.js — synthetic sound, no files, no network: a WebAudio engine hum
// whose pitch follows speed, wind noise, and a skid rasp when the car
// drifts. Created lazily on the first user gesture, so it never blocks load.
export function createAudio() {
  let context = null;
  let engine = null;
  let engineGain = null;
  let wind = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      engine = context.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      engineGain = context.createGain();
      engineGain.gain.value = 0.0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engine.start();
      // Wind: a looped noise buffer through a band-pass.
      const length = context.sampleRate;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      wind = context.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const windFilter = context.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 800;
      windGain = context.createGain();
      windGain.gain.value = 0.0;
      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(context.destination);
      wind.start();
      return true;
    } catch {
      return false;
    }
  }

  return {
    /** Call from a user gesture; safe to call any time. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** speedRatio 0..1, drifting true while sliding or off road. */
    update(speedRatio, drifting) {
      if (!context || muted) return;
      const now = context.currentTime;
      engine.frequency.setTargetAtTime(55 + speedRatio * 165, now, 0.08);
      engineGain.gain.setTargetAtTime(0.035 + speedRatio * 0.05, now, 0.1);
      windGain.gain.setTargetAtTime(drifting ? 0.06 : speedRatio * 0.03, now, 0.1);
    },
    /** Short two-note chime for the finish. */
    chime() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      [523.25, 783.99].forEach((freq, i) => {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.12, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.5);
        osc.connect(gain);
        gain.connect(context.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.55);
      });
    },
  };
}
