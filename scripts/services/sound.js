/**
 * Laser Lab: sound effects.
 *
 * Short tones made with the Web Audio API, so no audio files are loaded. The audio context is
 * created on the first sound after a click, never on page load, and blocked or missing audio
 * never interrupts the game.
 */

// --- Notes ---
/** The notes (in hertz) of each effect, played 90 ms apart. */
const EFFECTS = {
  rotate: [470],
  fire: [180, 340],
  miss: [220, 170],
  partial: [330, 300, 330],
  win: [440, 554, 659, 880],
};

// --- Player ---
/**
 * Creates the sound player.
 * @param {boolean} [enabled] whether sound starts on
 * @returns {{ setEnabled: (value: boolean) => void, play: (kind: keyof typeof EFFECTS) => void }}
 */
export function createSound(enabled = false) {
  let context;
  let master;

  function setEnabled(value) {
    enabled = value;
    if (master) master.gain.value = enabled ? 0.12 : 0;
  }

  function play(kind) {
    if (!enabled) return;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = 0.12;
        master.connect(context.destination);
      }
      context.resume().catch(() => {});
      EFFECTS[kind].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = context.currentTime + index * 0.09;
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.6, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
        oscillator.connect(gain).connect(master);
        oscillator.start(start);
        oscillator.stop(start + 0.15);
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
        };
      });
    } catch {
      // Unsupported or blocked audio never interrupts the game.
    }
  }

  return { setEnabled, play };
}
