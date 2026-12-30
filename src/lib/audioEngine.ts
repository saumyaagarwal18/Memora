import { MusicTrack } from '../types/museum';

// Lush, zero-404 procedural Web Audio API soundtrack engine with warm felt-piano & string pad voicings
// Also seamlessly plays creator-uploaded audio files via HTMLAudioElement.

interface ChordDef {
  notes: number[]; // Hz
  melody: number[];
}

const PRESET_COMPOSITIONS: Record<string, { bpm: number; chords: ChordDef[] }> = {
  'soft-mornings': {
    bpm: 64,
    chords: [
      { notes: [261.63, 329.63, 392.0, 493.88], melody: [659.25, 587.33, 523.25, 659.25] }, // Cmaj7
      { notes: [220.0, 261.63, 329.63, 392.0], melody: [523.25, 493.88, 440.0, 523.25] },  // Am7
      { notes: [174.61, 220.0, 261.63, 329.63], melody: [523.25, 587.33, 659.25, 440.0] }, // Fmaj7
      { notes: [196.0, 246.94, 293.66, 392.0], melody: [587.33, 493.88, 440.0, 392.0] },   // G
    ],
  },
  'sunlight-lace': {
    bpm: 72,
    chords: [
      { notes: [293.66, 369.99, 440.0, 554.37], melody: [739.99, 659.25, 587.33, 659.25] }, // Dmaj7
      { notes: [246.94, 293.66, 369.99, 440.0], melody: [587.33, 554.37, 493.88, 587.33] }, // Bm7
      { notes: [196.0, 246.94, 293.66, 369.99], melody: [659.25, 587.33, 493.88, 554.37] }, // Gmaj7
      { notes: [220.0, 277.18, 329.63, 440.0], melody: [554.37, 659.25, 587.33, 440.0] },   // A
    ],
  },
  'window-letters': {
    bpm: 60,
    chords: [
      { notes: [233.08, 293.66, 349.23, 440.0], melody: [587.33, 523.25, 466.16, 523.25] }, // Bbmaj7
      { notes: [196.0, 233.08, 293.66, 349.23], melody: [523.25, 466.16, 392.0, 440.0] },   // Gm7
      { notes: [155.56, 196.0, 233.08, 293.66], melody: [466.16, 523.25, 587.33, 466.16] }, // Ebmaj7
      { notes: [174.61, 220.0, 261.63, 349.23], melody: [523.25, 440.0, 392.0, 349.23] },   // F
    ],
  },
  'starlight-atrium': {
    bpm: 56,
    chords: [
      { notes: [246.94, 293.66, 369.99, 440.0], melody: [659.25, 739.99, 587.33, 659.25] }, // Bm7
      { notes: [196.0, 246.94, 293.66, 369.99], melody: [587.33, 493.88, 554.37, 493.88] }, // Gmaj7
      { notes: [293.66, 369.99, 440.0, 554.37], melody: [739.99, 880.0, 739.99, 659.25] },  // Dmaj7
      { notes: [185.0, 220.0, 277.18, 369.99], melody: [554.37, 493.88, 440.0, 493.88] },   // F#m7
    ],
  },
};

class MuseumAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private intervalId: number | null = null;
  private currentTrack: MusicTrack | null = null;
  private step = 0;
  private volume = 0.55;
  private isPlaying = false;
  private elapsedSec = 0;
  private progressTimer: number | null = null;
  private onEndedCb: (() => void) | null = null;

  private ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.35;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.35, this.ctx.currentTime, 0.08);
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = this.volume;
    }
  }

  public setOnEnded(cb: () => void) {
    this.onEndedCb = cb;
  }

  public getElapsed(): number {
    if (this.currentTrack?.sourceType === 'upload' && this.htmlAudio) {
      return this.htmlAudio.currentTime || 0;
    }
    return this.elapsedSec;
  }

  public seek(sec: number) {
    if (this.currentTrack?.sourceType === 'upload' && this.htmlAudio) {
      this.htmlAudio.currentTime = Math.max(0, sec);
      return;
    }
    this.elapsedSec = Math.max(0, sec);
  }

  private playFeltNote(freq: number, startOffset: number, duration: number, gainPeak: number, type: OscillatorType = 'triangle') {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + startOffset;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'sine' ? 1400 : 980, now);
    filter.Q.value = 0.7;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private stopSynth() {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.progressTimer !== null) {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private stopHtmlAudio() {
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.onended = null;
      this.htmlAudio = null;
    }
  }

  public play(track: MusicTrack, resolvedAudioUrl?: string) {
    if (this.currentTrack?.id === track.id && this.isPlaying) return;
    const sameTrack = this.currentTrack?.id === track.id;
    this.stopSynth();
    this.stopHtmlAudio();
    this.currentTrack = track;
    if (!sameTrack) this.elapsedSec = 0;
    this.isPlaying = true;

    if (track.sourceType === 'youtube') {
      // YouTube plays through its official embedded IFrame inside the MusicPlayer UI
      return;
    }

    if (track.sourceType === 'upload' && resolvedAudioUrl) {
      const audio = new Audio(resolvedAudioUrl);
      audio.volume = this.volume;
      audio.currentTime = sameTrack ? this.elapsedSec : 0;
      audio.onended = () => this.onEndedCb?.();
      audio.play().catch(() => {});
      this.htmlAudio = audio;
      return;
    }

    // Ambient conservatory composition
    this.ensureCtx();
    const preset = PRESET_COMPOSITIONS[track.ambientPresetId || 'soft-mornings'] || PRESET_COMPOSITIONS['soft-mornings'];
    const beatMs = (60 / preset.bpm) * 1000;

    const triggerMeasure = () => {
      if (!this.isPlaying) return;
      const chordIdx = Math.floor(this.step / 4) % preset.chords.length;
      const sub = this.step % 4;
      const chord = preset.chords[chordIdx];

      if (sub === 0) {
        // Warm sustained string pad chord
        chord.notes.forEach((hz, i) => {
          this.playFeltNote(hz, i * 0.04, (beatMs / 1000) * 4.2, 0.14, 'sine');
        });
      }
      // Delicate arpeggiated piano/music-box melody
      const note = chord.melody[sub];
      this.playFeltNote(note, 0, (beatMs / 1000) * 2.1, 0.11, 'triangle');
      if (sub === 2) {
        this.playFeltNote(chord.notes[2] * 2, 0.28, (beatMs / 1000) * 1.6, 0.055, 'sine');
      }
      this.step++;
    };

    triggerMeasure();
    this.intervalId = window.setInterval(triggerMeasure, beatMs);

    this.progressTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.elapsedSec += 0.25;
      if (this.elapsedSec >= track.durationSec) {
        this.elapsedSec = 0;
        this.onEndedCb?.();
      }
    }, 250);
  }

  public pause() {
    this.isPlaying = false;
    this.stopSynth();
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
  }

  public stop() {
    this.isPlaying = false;
    this.stopSynth();
    this.stopHtmlAudio();
    this.currentTrack = null;
    this.elapsedSec = 0;
  }
}

export const audioEngine = new MuseumAudioEngine();
