// Synthesizes a clean multi-tone café order chime using the Web Audio API
// so audio notifications work reliably offline without external MP3 dependencies.

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAudioContext(): void {
  getAudioContext();
}

export function playNewOrderChime(): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;

    const now = ctx.currentTime;
    // Crisp 3-note ascending chime: E5 -> G#5 -> B5 -> E6
    const notes = [
      { freq: 659.25, start: 0, duration: 0.24, gain: 0.22 },
      { freq: 830.61, start: 0.11, duration: 0.26, gain: 0.24 },
      { freq: 987.77, start: 0.22, duration: 0.34, gain: 0.26 },
      { freq: 1318.51, start: 0.34, duration: 0.55, gain: 0.22 },
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gainNode.gain.setValueAtTime(0.0001, now + n.start);
      gainNode.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now + n.start);
      osc.stop(now + n.start + n.duration + 0.02);
    });

    return true;
  } catch {
    return false;
  }
}
