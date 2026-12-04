// Starfall Cartographer — sound, synthesized live with WebAudio.
// No audio files: every blip, ping and hum is an oscillator, so the game
// loads nothing over the network and ships no assets.

export function makeAudio() {
  return { ctx: null, enabled: true, thrustNode: null };
}

function ensure(audio) {
  if (!audio.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
    } catch {
      audio.ctx = null;
    }
  }
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}

function blip(audio, freq, dur, type, vol, slideTo) {
  if (!audio.enabled) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function playScan(audio) { blip(audio, 880, 0.35, 'sine', 0.1, 1760); }
export function playCharted(audio) {
  blip(audio, 660, 0.15, 'sine', 0.12);
  setTimeout(() => blip(audio, 990, 0.2, 'sine', 0.12), 120);
  setTimeout(() => blip(audio, 1320, 0.3, 'sine', 0.12), 240);
}
export function playMine(audio) { blip(audio, 420, 0.08, 'square', 0.05, 640); }
export function playCoin(audio) { blip(audio, 1046, 0.12, 'sine', 0.1, 1568); }
export function playHit(audio) { blip(audio, 160, 0.25, 'sawtooth', 0.14, 60); }
export function playAlarm(audio) { blip(audio, 520, 0.3, 'square', 0.07, 380); }
export function playMission(audio) {
  blip(audio, 523, 0.15, 'triangle', 0.12);
  setTimeout(() => blip(audio, 784, 0.25, 'triangle', 0.12), 140);
}

// A quiet engine hum while thrusting, started and stopped by the loop.
export function setThrustHum(audio, on) {
  if (!audio.enabled) on = false;
  const ctx = ensure(audio);
  if (!ctx) return;
  if (on && !audio.thrustNode) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.03;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    audio.thrustNode = { osc, gain };
  } else if (!on && audio.thrustNode) {
    try { audio.thrustNode.osc.stop(); } catch { /* already stopped */ }
    audio.thrustNode.gain.disconnect();
    audio.thrustNode = null;
  }
}
