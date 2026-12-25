/**
 * Original ambient music-box & harp soundtrack synthesized with Web Audio API.
 * Strictly synchronized to the 30.0-second Sky: Children of the Light Christmas card.
 */

interface ScheduledNote {
  time: number;
  freq: number;
  duration: number;
  gain: number;
  voice: 'celesta' | 'harp' | 'chime' | 'pad';
}

// Note frequencies (F major / D minor pentatonic palette for serene warmth)
const N = {
  F2: 87.31,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
  D6: 1174.66,
  F6: 1396.91,
};

function buildScore(): ScheduledNote[] {
  const notes: ScheduledNote[] = [];

  const add = (
    time: number,
    freq: number,
    duration: number,
    gain: number,
    voice: ScheduledNote['voice']
  ) => {
    notes.push({time, freq, duration, gain, voice});
  };

  // --- Act I (0.0s - 5.6s): Quiet twilight celesta snowfall ---
  add(0.15, N.D3, 5.2, 0.045, 'pad');
  add(0.15, N.A3, 5.2, 0.032, 'pad');

  const act1Melody: Array<[number, number]> = [
    [0.5, N.A4],
    [1.3, N.F5],
    [2.1, N.E5],
    [2.9, N.D5],
    [3.8, N.A4],
    [4.45, N.C5],
    [5.05, N.D5],
  ];
  act1Melody.forEach(([t, f]) => add(t, f, 2.2, 0.09, 'celesta'));

  // --- Climax (5.8s): Candle Ignition golden harp bloom ---
  const burstChord = [N.F3, N.C4, N.F4, N.A4, N.C5, N.F5, N.G5, N.A5, N.C6];
  burstChord.forEach((f, idx) => {
    add(5.78 + idx * 0.055, f, 3.6 - idx * 0.12, idx < 3 ? 0.085 : 0.075, 'chime');
  });
  add(5.8, N.F2, 6.0, 0.055, 'pad');
  add(5.8, N.C3, 6.0, 0.045, 'pad');
  add(5.8, N.A3, 6.0, 0.038, 'pad');

  // --- Act II (6.4s - 11.8s): Warm recognition harp motif ---
  const act2Arp: Array<[number, number]> = [
    [6.9, N.A4],
    [7.4, N.C5],
    [7.9, N.F5],
    [8.5, N.E5],
    [9.1, N.C5],
    [9.6, N.A4],
    [10.1, N.G4],
    [10.7, N.A4],
    [11.2, N.C5],
  ];
  act2Arp.forEach(([t, f]) => add(t, f, 2.0, 0.075, 'harp'));

  // --- Act III (11.8s - 18.2s): Soaring cloud flight ---
  add(11.8, N.Bb2, 3.2, 0.05, 'pad');
  add(11.8, N.F3, 3.2, 0.04, 'pad');
  add(11.8, N.D4, 3.2, 0.032, 'pad');

  const flightBar1: Array<[number, number]> = [
    [11.9, N.F4],
    [12.25, N.A4],
    [12.6, N.D5],
    [13.0, N.F5],
    [13.4, N.A5],
    [13.85, N.G5],
    [14.3, N.F5],
    [14.7, N.D5],
  ];
  flightBar1.forEach(([t, f]) => add(t, f, 1.9, 0.07, 'harp'));

  add(15.0, N.C3, 3.2, 0.05, 'pad');
  add(15.0, N.G3, 3.2, 0.04, 'pad');
  add(15.0, N.E4, 3.2, 0.03, 'pad');

  const flightBar2: Array<[number, number]> = [
    [15.1, N.G4],
    [15.45, N.C5],
    [15.8, N.E5],
    [16.2, N.G5],
    [16.65, N.A5],
    [17.1, N.G5],
    [17.55, N.E5],
    [17.9, N.C5],
  ];
  flightBar2.forEach(([t, f]) => add(t, f, 2.0, 0.072, 'harp'));

  // --- Act IV (18.2s - 24.4s): Constellation Christmas Tree sparkles ---
  add(18.2, N.D3, 3.1, 0.05, 'pad');
  add(18.2, N.A3, 3.1, 0.038, 'pad');
  add(18.2, N.F4, 3.1, 0.028, 'pad');

  const treeTwinkles: Array<[number, number, ScheduledNote['voice']]> = [
    [18.3, N.A5, 'celesta'],
    [18.7, N.F5, 'harp'],
    [19.1, N.C6, 'celesta'],
    [19.55, N.A5, 'harp'],
    [20.0, N.G5, 'celesta'],
    [20.45, N.F5, 'harp'],
    [20.9, N.D5, 'celesta'],
    [21.3, N.F5, 'harp'],
    [21.7, N.A5, 'celesta'],
    [22.15, N.C6, 'chime'],
    [22.6, N.D6, 'celesta'],
    [23.1, N.C6, 'celesta'],
    [23.6, N.A5, 'harp'],
    [24.0, N.G5, 'celesta'],
  ];
  treeTwinkles.forEach(([t, f, v]) =>
    add(t, f, v === 'chime' ? 3.2 : 2.3, v === 'celesta' ? 0.068 : 0.065, v)
  );

  add(21.3, N.Bb2, 3.1, 0.05, 'pad');
  add(21.3, N.F3, 3.1, 0.04, 'pad');

  // --- Act V Finale (24.4s - 30.0s): Radiant resolving Fmaj9 lullaby ---
  add(24.4, N.F2, 5.8, 0.06, 'pad');
  add(24.4, N.C3, 5.8, 0.048, 'pad');
  add(24.4, N.A3, 5.8, 0.036, 'pad');
  add(24.4, N.G4, 5.8, 0.025, 'pad');

  const finaleChord: Array<[number, number]> = [
    [24.45, N.F4],
    [24.6, N.A4],
    [24.75, N.C5],
    [24.9, N.G5],
    [25.1, N.F5],
  ];
  finaleChord.forEach(([t, f]) => add(t, f, 4.4, 0.072, 'chime'));

  const closingLine: Array<[number, number]> = [
    [25.9, N.A5],
    [26.55, N.G5],
    [27.2, N.F5],
    [27.85, N.C5],
    [28.5, N.F5],
    [29.1, N.C6],
  ];
  closingLine.forEach(([t, f], i) =>
    add(t, f, i === closingLine.length - 1 ? 4.2 : 2.6, 0.062, 'celesta')
  );

  return notes.sort((a, b) => a.time - b.time);
}

const SCORE = buildScore();

export class SkyMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private muted = false;
  private nextIndex = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;

      // Soft stereo-like ambient echo bus
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 3400;
      filter.Q.value = 0.7;

      this.delayNode = this.ctx.createDelay(1.2);
      this.delayNode.delayTime.value = 0.34;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.34;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.28;

      this.masterGain.connect(filter);
      filter.connect(this.ctx.destination);

      filter.connect(this.delayNode);
      this.delayNode.connect(feedback);
      feedback.connect(this.delayNode);
      this.delayNode.connect(wetGain);
      wetGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore browser autoplay rejection gracefully
      });
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, now, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public seekTo(timelineTime: number): void {
    let idx = 0;
    while (idx < SCORE.length && SCORE[idx].time < timelineTime - 0.04) {
      idx++;
    }
    this.nextIndex = idx;
  }

  public reset(): void {
    this.nextIndex = 0;
  }

  public update(timelineTime: number, playing: boolean): void {
    if (!playing || !this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state !== 'running') return;

    while (this.nextIndex < SCORE.length && SCORE[this.nextIndex].time <= timelineTime) {
      this.triggerNote(SCORE[this.nextIndex]);
      this.nextIndex++;
    }
  }

  private triggerNote(note: ScheduledNote): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    if (note.voice === 'celesta') {
      osc.type = 'sine';
      const overtone = this.ctx.createOscillator();
      const overtoneGain = this.ctx.createGain();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(note.freq * 2, now);
      overtoneGain.gain.setValueAtTime(0.0001, now);
      overtoneGain.gain.linearRampToValueAtTime(note.gain * 0.22, now + 0.012);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + note.duration * 0.45);
      overtone.connect(overtoneGain);
      overtoneGain.connect(this.masterGain);
      overtone.start(now);
      overtone.stop(now + note.duration * 0.5);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(note.gain, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + note.duration);
    } else if (note.voice === 'harp') {
      osc.type = 'triangle';
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(note.gain, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + note.duration);
    } else if (note.voice === 'chime') {
      osc.type = 'sine';
      const harmonic = this.ctx.createOscillator();
      const hGain = this.ctx.createGain();
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(note.freq * 3, now);
      hGain.gain.setValueAtTime(0.0001, now);
      hGain.gain.linearRampToValueAtTime(note.gain * 0.14, now + 0.01);
      hGain.gain.exponentialRampToValueAtTime(0.0001, now + note.duration * 0.35);
      harmonic.connect(hGain);
      hGain.connect(this.masterGain);
      harmonic.start(now);
      harmonic.stop(now + note.duration * 0.4);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(note.gain, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + note.duration);
    } else {
      // Soft lush string/organ pad
      osc.type = 'sine';
      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 620;
      osc.connect(padFilter);
      padFilter.connect(env);
      env.connect(this.masterGain);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(note.gain, now + 1.1);
      env.gain.setValueAtTime(note.gain, now + Math.max(1.2, note.duration - 1.6));
      env.gain.exponentialRampToValueAtTime(0.0001, now + note.duration + 0.6);

      osc.frequency.setValueAtTime(note.freq, now);
      osc.start(now);
      osc.stop(now + note.duration + 0.7);
      return;
    }

    osc.frequency.setValueAtTime(note.freq, now);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + note.duration + 0.08);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.delayNode = null;
    }
  }
}
