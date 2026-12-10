import type { SoundEventName } from './onlineProtocol.ts';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private eventSink: ((ev: SoundEventName) => void) | null = null;
  private lastEventAt: Record<string, number> = {};

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setEventSink(cb: ((ev: SoundEventName) => void) | null): void {
    this.eventSink = cb;
  }

  private emit(ev: SoundEventName): void {
    if (this.eventSink) this.eventSink(ev);
  }

  private canPlay(key: string, minGapMs = 45): boolean {
    if (this.muted) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastEventAt[key] ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastEventAt[key] = now;
    return true;
  }

  public playByName(ev: SoundEventName): void {
    switch (ev) {
      case 'slash':
        this.playSlash();
        break;
      case 'hit':
        this.playHit();
        break;
      case 'shieldBash':
        this.playShieldBash();
        break;
      case 'dash':
        this.playDash();
        break;
      case 'whirlwind':
        this.playWhirlwind();
        break;
      case 'dagger':
        this.playDagger();
        break;
      case 'hammer':
        this.playHammer();
        break;
      case 'flame':
        this.playFlame();
        break;
      case 'chain':
        this.playChain();
        break;
      case 'arrows':
        this.playArrows();
        break;
      case 'judgment':
        this.playJudgment();
        break;
      case 'playerHurt':
        this.playPlayerHurt();
        break;
      case 'pickup':
        this.playPickup();
        break;
      case 'waveClear':
        this.playWaveClear();
        break;
      case 'defeat':
        this.playDefeat();
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const sampleCount = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playNoise(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.01);
  }

  public playSlash(): void {
    this.emit('slash');
    if (!this.canPlay('slash', 45)) return;
    this.playNoise(0.11, 1400, 0.14);
    this.playTone(420, 140, 0.1, 'triangle', 0.09);
  }

  public playHit(): void {
    this.emit('hit');
    if (!this.canPlay('hit', 45)) return;
    this.playTone(190, 65, 0.09, 'sawtooth', 0.11);
    this.playNoise(0.06, 900, 0.1);
  }

  public playShieldBash(): void {
    this.emit('shieldBash');
    if (!this.canPlay('shieldBash', 60)) return;
    this.playTone(160, 52, 0.18, 'square', 0.14);
    this.playNoise(0.12, 500, 0.16);
  }

  public playDash(): void {
    this.emit('dash');
    this.playNoise(0.18, 1900, 0.12);
    this.playTone(300, 520, 0.14, 'sine', 0.08);
  }

  public playWhirlwind(): void {
    this.emit('whirlwind');
    this.playNoise(0.26, 1600, 0.13);
    this.playTone(280, 480, 0.2, 'triangle', 0.09);
    this.playTone(460, 220, 0.2, 'triangle', 0.08, 0.12);
  }

  public playDagger(): void {
    this.emit('dagger');
    this.playTone(920, 380, 0.08, 'triangle', 0.08);
    this.playNoise(0.05, 2800, 0.08);
  }

  public playHammer(): void {
    this.emit('hammer');
    this.playTone(110, 32, 0.32, 'sawtooth', 0.18);
    this.playNoise(0.24, 340, 0.2);
  }

  public playFlame(): void {
    this.emit('flame');
    this.playNoise(0.28, 720, 0.18);
    this.playTone(240, 95, 0.24, 'sawtooth', 0.09);
  }

  public playChain(): void {
    this.emit('chain');
    this.playTone(1150, 740, 0.07, 'square', 0.07);
    this.playTone(860, 1220, 0.09, 'square', 0.06, 0.05);
  }

  public playArrows(): void {
    this.emit('arrows');
    for (let i = 0; i < 4; i++) {
      this.playNoise(0.08, 2200, 0.09, i * 0.07);
      this.playTone(680, 290, 0.08, 'triangle', 0.05, i * 0.07);
    }
  }

  public playJudgment(): void {
    this.emit('judgment');
    this.playTone(261.6, 523.2, 0.28, 'triangle', 0.14);
    this.playTone(392.0, 784.0, 0.35, 'sine', 0.12, 0.05);
    this.playTone(130.8, 45, 0.38, 'sawtooth', 0.14, 0.08);
  }

  public playPlayerHurt(): void {
    this.emit('playerHurt');
    this.playTone(150, 58, 0.16, 'sawtooth', 0.15);
  }

  public playPickup(): void {
    this.emit('pickup');
    this.playTone(523.25, 783.99, 0.12, 'sine', 0.1);
    this.playTone(783.99, 1046.5, 0.15, 'sine', 0.09, 0.07);
  }

  public playWaveClear(): void {
    this.emit('waveClear');
    this.playTone(392, 392, 0.12, 'triangle', 0.11, 0);
    this.playTone(493.88, 493.88, 0.12, 'triangle', 0.11, 0.11);
    this.playTone(587.33, 783.99, 0.25, 'triangle', 0.13, 0.22);
  }

  public playDefeat(): void {
    this.emit('defeat');
    this.playTone(260, 180, 0.22, 'sawtooth', 0.12, 0);
    this.playTone(180, 95, 0.38, 'sawtooth', 0.12, 0.2);
  }
}

export const sound = new SoundEngine();
