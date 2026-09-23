// Web Audio API dynamic melodic bell chime synthesizer
// Two-tone bell chime mimicking standard modern iOS/Android alarm chimes
// Uses dual sinusoidal oscillators (D5 587.33Hz and A5 880Hz) with exponential amplitude decay.

class TimerAudioService {
  private audioCtx: AudioContext | null = null;
  private intervalId: number | null = null;
  private isRinging: boolean = false;

  private getAudioContext(): AudioContext {
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  // Play a single 2-tone melodic harmonic chime strike
  private playChimeStrike() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // Primary tone D5 (587.33 Hz) and harmonic A5 (880 Hz)
      const primaryFreq = 587.33;
      const harmonicFreq = 880.0;

      // Note 1 (D5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(primaryFreq, now);

      gain1.gain.setValueAtTime(0.001, now);
      gain1.gain.exponentialRampToValueAtTime(0.4, now + 0.02);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

      osc1.connect(gain1);
      gain1.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.9);

      // Note 2 (A5) slight delay (+0.18s) for melodic two-tone bell sequence
      const note2Start = now + 0.18;
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(harmonicFreq, note2Start);

      gain2.gain.setValueAtTime(0.001, note2Start);
      gain2.gain.exponentialRampToValueAtTime(0.35, note2Start + 0.02);
      gain2.gain.exponentialRampToValueAtTime(0.0001, note2Start + 1.1);

      osc2.connect(gain2);
      gain2.connect(ctx.destination);

      osc2.start(note2Start);
      osc2.stop(note2Start + 1.15);
    } catch (err) {
      console.warn('Timer chime audio playback failed or was blocked by browser policy:', err);
    }
  }

  // Start continuous repeating chime alarm until dismissed
  public startAlarm() {
    if (this.isRinging) return;
    this.isRinging = true;

    // Play first strike immediately
    this.playChimeStrike();

    // Repeat melodically every 1.6 seconds
    this.intervalId = window.setInterval(() => {
      if (this.isRinging) {
        this.playChimeStrike();
      }
    }, 1600);
  }

  // Stop the alarm chime immediately
  public stopAlarm() {
    this.isRinging = false;
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // Preview / test chime sound
  public playPreview() {
    this.playChimeStrike();
  }
}

export const timerAudio = new TimerAudioService();
