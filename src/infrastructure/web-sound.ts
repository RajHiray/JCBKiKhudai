import type { SoundEffect, SoundPlayer } from '#application/ports.ts';

const ENGINE_LEVEL = 0.05;
const HYDRAULICS_LEVEL = 0.07;
const FADE_SECONDS = 0.12;

/** [frequency in hertz, start in seconds] */
const NOTES: Readonly<Record<SoundEffect, readonly (readonly [number, number])[]>> = {
  right: [[880, 0]],
  wrong: [[220, 0]],
  danger: [
    [440, 0],
    [440, 0.22],
    [440, 0.44],
  ],
  passed: [
    [523, 0],
    [659, 0.13],
    [784, 0.26],
  ],
};

interface Engine {
  readonly motor: OscillatorNode;
  readonly motorLevel: GainNode;
  readonly pump: AudioBufferSourceNode;
  readonly pumpTone: BiquadFilterNode;
  readonly pumpLevel: GainNode;
}

/** All sounds are made in the browser, so there are no audio files to load. */
export class WebSound implements SoundPlayer {
  #context: AudioContext | null = null;
  #master: GainNode | null = null;
  #engine: Engine | null = null;
  #volume = 0.5;

  setVolume(volume: number): void {
    this.#volume = volume;
    if (this.#context && this.#master) {
      this.#master.gain.setTargetAtTime(volume, this.#context.currentTime, FADE_SECONDS);
    }
  }

  runEngine(effort: number): void {
    const context = this.#ready();
    if (!context || !this.#master) return;
    this.#engine ??= this.#startEngine(context, this.#master);
    const { motor, motorLevel, pumpTone, pumpLevel } = this.#engine;
    const now = context.currentTime;
    motor.frequency.setTargetAtTime(46 + 8 * effort, now, FADE_SECONDS);
    motorLevel.gain.setTargetAtTime(ENGINE_LEVEL * (1 + 0.6 * effort), now, FADE_SECONDS);
    pumpTone.frequency.setTargetAtTime(700 + 900 * effort, now, FADE_SECONDS);
    pumpLevel.gain.setTargetAtTime(HYDRAULICS_LEVEL * effort, now, FADE_SECONDS);
  }

  stopEngine(): void {
    this.#engine?.motor.stop();
    this.#engine?.pump.stop();
    this.#engine = null;
  }

  play(effect: SoundEffect): void {
    const context = this.#ready();
    if (!context || !this.#master) return;
    for (const [frequency, delay] of NOTES[effect]) {
      const start = context.currentTime + delay;
      const note = context.createOscillator();
      const level = context.createGain();
      note.type = effect === 'danger' ? 'square' : 'sine';
      note.frequency.value = frequency;
      level.gain.setValueAtTime(0.18, start);
      level.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      note.connect(level).connect(this.#master);
      note.start(start);
      note.stop(start + 0.22);
    }
  }

  /** Browsers only allow sound after the player has tapped or pressed something. */
  #ready(): AudioContext | null {
    if (this.#volume === 0 || !globalThis.navigator.userActivation?.hasBeenActive) return null;
    if (!this.#context) {
      this.#context = new AudioContext();
      this.#master = this.#context.createGain();
      this.#master.gain.value = this.#volume;
      this.#master.connect(this.#context.destination);
    }
    if (this.#context.state === 'suspended') void this.#context.resume();
    return this.#context;
  }

  #startEngine(context: AudioContext, output: AudioNode): Engine {
    const motor = context.createOscillator();
    motor.type = 'sawtooth';
    const motorTone = context.createBiquadFilter();
    motorTone.type = 'lowpass';
    motorTone.frequency.value = 260;
    const motorLevel = context.createGain();
    motorLevel.gain.value = 0;
    motor.connect(motorTone).connect(motorLevel).connect(output);

    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    const pump = context.createBufferSource();
    pump.buffer = noise;
    pump.loop = true;
    const pumpTone = context.createBiquadFilter();
    pumpTone.type = 'bandpass';
    const pumpLevel = context.createGain();
    pumpLevel.gain.value = 0;
    pump.connect(pumpTone).connect(pumpLevel).connect(output);

    motor.start();
    pump.start();
    return { motor, motorLevel, pump, pumpTone, pumpLevel };
  }
}
