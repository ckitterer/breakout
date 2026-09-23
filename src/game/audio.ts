export type SoundKind = "brick" | "hard" | "paddle" | "power" | "lose" | "level" | "start" | "laser" | "mission";

type SoundPreset = [frequency: number, duration: number, oscillator: OscillatorType, gain: number];

/** Central sound palette so game events stay independent from Web Audio details. */
export const soundPresets: Record<SoundKind, SoundPreset> = {
  brick: [520, 0.05, "square", 0.05],
  hard: [310, 0.06, "triangle", 0.05],
  paddle: [240, 0.05, "sine", 0.05],
  power: [760, 0.09, "sine", 0.06],
  lose: [120, 0.18, "sawtooth", 0.05],
  level: [880, 0.14, "triangle", 0.06],
  start: [640, 0.08, "sine", 0.05],
  laser: [980, 0.04, "square", 0.04],
  mission: [1040, 0.12, "triangle", 0.08],
};

let audioContext: AudioContext | null = null;

/** Lazily creates the Web Audio context after user interaction. */
export function ensureAudio(): AudioContext | null {
  if (audioContext) return audioContext;

  const AudioCtor =
    window.AudioContext ||
    (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  try {
    audioContext = new AudioCtor();
  } catch {
    // Some browsers can still reject context creation in restricted environments.
    return null;
  }

  return audioContext;
}

/** Plays one short generated tone without loading external audio assets. */
function playTone(frequency: number, duration: number, type: OscillatorType, gain: number): void {
  const context = ensureAudio();
  if (!context) return;

  if (context.state === "suspended") {
    context.resume().catch(() => {});
  }

  const oscillator = context.createOscillator();
  const amplifier = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  amplifier.gain.value = 0.0001;
  oscillator.connect(amplifier);
  amplifier.connect(context.destination);

  const now = context.currentTime;
  amplifier.gain.exponentialRampToValueAtTime(gain, now + 0.01);
  amplifier.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

/** Plays the preset assigned to a gameplay event. */
export function playSound(kind: SoundKind): void {
  const [frequency, duration, type, gain] = soundPresets[kind];
  playTone(frequency, duration, type, gain);
}
