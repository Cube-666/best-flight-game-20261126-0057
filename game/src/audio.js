// Sound, synthesised, no audio files: one job — the engine, the chimes, the crash.
// Everything is guarded: no audio hardware, no AudioContext, no problem.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let noiseGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return ctx !== null;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineGain.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc.connect(engineGain);
      engineOsc.start();
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'triangle';
      engineOsc2.frequency.value = 110;
      const gain2 = ctx.createGain();
      gain2.gain.value = 0.4;
      engineOsc2.connect(gain2);
      gain2.connect(engineGain);
      engineOsc2.start();
      // Wind noise: a looped buffer through a low-pass filter.
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // A tone that cannot play is a tone nobody hears.
    }
  }

  return {
    unlock() {
      if (ensure() && ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setMuted(value) {
      muted = value;
      if (engineGain && ctx) engineGain.gain.value = muted ? 0 : engineGain.gain.value;
    },
    isMuted() {
      return muted;
    },
    // Called every frame while flying: engine note follows throttle, wind follows speed.
    engine(throttle, speedKnots, flying) {
      if (!ctx || muted || !engineGain) return;
      try {
        const target = flying ? 0.045 + throttle * 0.075 : 0;
        engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
        engineOsc.frequency.setTargetAtTime(48 + throttle * 62 + speedKnots * 0.08, ctx.currentTime, 0.1);
        engineOsc2.frequency.setTargetAtTime(96 + throttle * 124, ctx.currentTime, 0.1);
        if (noiseGain) noiseGain.gain.setTargetAtTime(flying ? 0.012 + (speedKnots / 340) * 0.05 : 0, ctx.currentTime, 0.2);
      } catch {
        // Engine sound is garnish; the game flies without it.
      }
    },
    ring() {
      tone(880, 0.18, 'sine', 0.22);
      tone(1318, 0.28, 'sine', 0.18, 0.07);
    },
    denied() {
      tone(220, 0.16, 'square', 0.1);
      tone(174, 0.22, 'square', 0.1, 0.09);
    },
    warn() {
      tone(660, 0.09, 'square', 0.08);
    },
    land() {
      tone(523, 0.2, 'sine', 0.2);
      tone(659, 0.2, 'sine', 0.2, 0.1);
      tone(784, 0.34, 'sine', 0.22, 0.2);
    },
    crash() {
      if (!ctx || muted) return;
      try {
        const len = ctx.sampleRate * 0.7;
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        const gain = ctx.createGain();
        gain.gain.value = 0.5;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();
      } catch {
        // Silence is an acceptable crash sound.
      }
    },
  };
}
