import type { WorldEvent } from "./world";

const SOUND_KEY = "dog-town-sound";

/** [start Hz, end Hz, seconds, delay seconds] */
type Note = readonly [number, number, number, number?];

const NOTES: Partial<Record<WorldEvent["type"], readonly Note[]>> = {
  start: [[330, 330, 0.07], [494, 494, 0.07, 0.08], [659, 659, 0.12, 0.16]],
  jump: [[260, 520, 0.11]],
  bone: [[880, 880, 0.05], [1175, 1175, 0.08, 0.05]],
  heart: [[523, 523, 0.07], [784, 784, 0.14, 0.07]],
  hit: [[180, 60, 0.2]],
  smash: [[320, 90, 0.12]],
  zoom: [[392, 392, 0.06], [523, 523, 0.06, 0.06], [784, 784, 0.06, 0.12], [1047, 1047, 0.16, 0.18]],
  milestone: [[659, 659, 0.06], [659, 659, 0.1, 0.09]],
  over: [[392, 370, 0.14, 0.12], [311, 294, 0.14, 0.27], [233, 196, 0.3, 0.42]],
  pet: [[420, 620, 0.08], [420, 700, 0.1, 0.12]],
};

/** Chip sounds made on the fly. Off until the visitor asks for them. */
export class DogTownSound {
  enabled = false;
  private ctx: AudioContext | null = null;

  /** Reads the visitor's last choice. */
  restore() {
    try {
      this.enabled = window.localStorage.getItem(SOUND_KEY) === "on";
    } catch {
      // Storage is blocked: stay silent.
    }
    return this.enabled;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    try {
      window.localStorage.setItem(SOUND_KEY, enabled ? "on" : "off");
    } catch {
      // Storage is blocked: the choice lasts for this visit.
    }
    if (enabled) this.play("bone");
  }

  play(type: WorldEvent["type"]) {
    const notes = NOTES[type];
    if (!this.enabled || !notes) return;
    this.ctx ??= new AudioContext();
    const { ctx } = this;
    if (ctx.state === "suspended") void ctx.resume();

    for (const [from, to, seconds, delay = 0] of notes) {
      const at = ctx.currentTime + delay;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(from, at);
      oscillator.frequency.exponentialRampToValueAtTime(to, at + seconds);
      gain.gain.setValueAtTime(0.035, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + seconds);
    }
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = null;
  }
}
