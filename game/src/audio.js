// Synthesised sound: a propeller engine hum that follows the throttle, plus
// one-shot scoops, drops, hits and alarms. Everything is WebAudio oscillators
// and filtered noise — no audio files, nothing fetched. Browsers require a
// user gesture before sound, so the context is created lazily on start().

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let propLfo = null;
  let muted = false;

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function start() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    // Engine: a low sawtooth chopped by a propeller-rate LFO on its gain.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 72;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.05;
    propLfo = ctx.createOscillator();
    propLfo.type = 'square';
    propLfo.frequency.value = 24;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.025;
    propLfo.connect(lfoDepth);
    lfoDepth.connect(engineGain.gain);
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    propLfo.start();
  }

  /** Call every frame with the plane's throttle and speed. */
  function update(throttle, speedKnots) {
    if (!ctx || !engineOsc) return;
    const rpm = 58 + throttle * 64 + speedKnots * 0.08;
    engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
    propLfo.frequency.setTargetAtTime(16 + throttle * 22, ctx.currentTime, 0.08);
    engineGain.gain.setTargetAtTime(0.035 + throttle * 0.05, ctx.currentTime, 0.1);
  }

  function burst({ seconds, type, from, to, gain }) {
    if (!ctx) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), ctx.currentTime + seconds);
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(gain, ctx.currentTime);
    envelope.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(master);
    source.start();
  }

  function tone({ freq, seconds, gain, type = 'sine', slideTo = null }) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(gain, ctx.currentTime);
    envelope.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(envelope);
    envelope.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  return {
    start,
    update,

    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },

    /** Water rushing into the scoops: bright spray noise. */
    scoop() {
      burst({ seconds: 0.7, type: 'highpass', from: 900, to: 2400, gain: 0.16 });
    },

    /** The tank doors open: a falling wash of water. */
    drop() {
      burst({ seconds: 1.1, type: 'bandpass', from: 1600, to: 300, gain: 0.22 });
    },

    /** A front dies hissing under the curtain. */
    hit() {
      burst({ seconds: 1.4, type: 'highpass', from: 3000, to: 1200, gain: 0.14 });
      tone({ freq: 660, seconds: 0.35, gain: 0.08, slideTo: 880 });
    },

    miss() {
      tone({ freq: 220, seconds: 0.3, gain: 0.07, type: 'triangle', slideTo: 160 });
    },

    damage() {
      burst({ seconds: 0.35, type: 'lowpass', from: 900, to: 120, gain: 0.3 });
      tone({ freq: 90, seconds: 0.4, gain: 0.18, type: 'square', slideTo: 55 });
    },

    alarm() {
      tone({ freq: 980, seconds: 0.16, gain: 0.06, type: 'square' });
      setTimeout(() => tone({ freq: 980, seconds: 0.16, gain: 0.06, type: 'square' }), 200);
    },

    fanfare() {
      [523, 659, 784, 1047].forEach((freq, index) => {
        setTimeout(() => tone({ freq, seconds: 0.5, gain: 0.1, type: 'triangle' }), index * 160);
      });
    },
  };
}
