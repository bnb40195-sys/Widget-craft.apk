type AudioListener = (isPlaying: boolean, currentSource: string | null) => void;
type ProgressListener = (currentTime: number, duration: number, isPlaying: boolean, currentSource: string | null) => void;
type EndedListener = (endedSource: string) => void;

class AudioPlaybackManager {
  private audio: HTMLAudioElement | null = null;
  private synthCtx: AudioContext | null = null;
  private synthMasterGain: GainNode | null = null;
  private synthTimer: number | null = null;
  private synthElapsedTimer: number | null = null;
  private synthElapsedSec = 0;
  private synthVirtualDuration = 240;
  private currentSource: string | null = null;
  private currentLoop = false;
  private isPlaying = false;
  private volume = 0.85;
  private muted = false;
  private pausedTrackTime = 0;
  private listeners = new Set<AudioListener>();
  private progressListeners = new Set<ProgressListener>();
  private endedListeners = new Set<EndedListener>();

  private notify() {
    this.listeners.forEach((cb) => cb(this.isPlaying, this.currentSource));
    this.notifyProgress();
  }

  private notifyProgress() {
    const time = this.getCurrentTime();
    const dur = this.getDuration();
    this.progressListeners.forEach((cb) => cb(time, dur, this.isPlaying, this.currentSource));
  }

  private notifyEnded(source: string) {
    this.endedListeners.forEach((cb) => cb(source));
  }

  subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    listener(this.isPlaying, this.currentSource);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeProgress(listener: ProgressListener): () => void {
    this.progressListeners.add(listener);
    listener(this.getCurrentTime(), this.getDuration(), this.isPlaying, this.currentSource);
    return () => {
      this.progressListeners.delete(listener);
    };
  }

  subscribeEnded(listener: EndedListener): () => void {
    this.endedListeners.add(listener);
    return () => {
      this.endedListeners.delete(listener);
    };
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  getCurrentSource(): string | null {
    return this.currentSource;
  }

  getVolume(): number {
    return this.volume;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(val: number) {
    const clamped = Math.max(0, Math.min(1, val));
    this.volume = clamped;
    const effective = this.muted ? 0 : this.volume;
    if (this.audio) {
      this.audio.volume = effective;
    }
    if (this.synthMasterGain && this.synthCtx && this.synthCtx.state !== 'closed') {
      this.synthMasterGain.gain.setTargetAtTime(effective, this.synthCtx.currentTime, 0.04);
    }
    this.notifyProgress();
  }

  setMuted(mute: boolean) {
    this.muted = mute;
    const effective = this.muted ? 0 : this.volume;
    if (this.audio) {
      this.audio.volume = effective;
    }
    if (this.synthMasterGain && this.synthCtx && this.synthCtx.state !== 'closed') {
      this.synthMasterGain.gain.setTargetAtTime(effective, this.synthCtx.currentTime, 0.04);
    }
    this.notifyProgress();
  }

  getCurrentTime(): number {
    if (this.audio) {
      return Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
    }
    if (this.currentSource?.startsWith('synth://')) {
      return this.synthElapsedSec;
    }
    return 0;
  }

  getDuration(): number {
    if (this.audio) {
      return Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : 0;
    }
    if (this.currentSource?.startsWith('synth://')) {
      return this.synthVirtualDuration;
    }
    return 0;
  }

  seek(seconds: number) {
    const clamped = Math.max(0, seconds);
    if (this.audio) {
      const dur = Number.isFinite(this.audio.duration) ? this.audio.duration : clamped;
      this.audio.currentTime = Math.min(dur, clamped);
      this.pausedTrackTime = this.audio.currentTime;
      this.notifyProgress();
      return;
    }
    if (this.currentSource?.startsWith('synth://')) {
      this.synthElapsedSec = Math.min(this.synthVirtualDuration, clamped);
      this.notifyProgress();
    }
  }

  pause() {
    if (!this.isPlaying) return;
    if (this.audio) {
      this.pausedTrackTime = this.audio.currentTime;
      this.audio.pause();
      this.isPlaying = false;
      this.notify();
      return;
    }
    if (this.synthCtx && this.synthCtx.state === 'running') {
      this.synthCtx.suspend().catch(() => {});
      if (this.synthElapsedTimer !== null) {
        window.clearInterval(this.synthElapsedTimer);
        this.synthElapsedTimer = null;
      }
      this.isPlaying = false;
      this.notify();
    }
  }

  resume() {
    if (this.isPlaying) return;
    if (this.audio) {
      if (this.pausedTrackTime > 0 && Math.abs(this.audio.currentTime - this.pausedTrackTime) > 0.2) {
        this.audio.currentTime = this.pausedTrackTime;
      }
      this.audio
        .play()
        .then(() => {
          this.isPlaying = true;
          this.notify();
        })
        .catch(() => {
          this.isPlaying = false;
          this.notify();
        });
      return;
    }
    if (this.synthCtx && this.currentSource?.startsWith('synth://')) {
      this.synthCtx
        .resume()
        .then(() => {
          this.isPlaying = true;
          this.startSynthClock();
          this.notify();
        })
        .catch(() => {
          this.isPlaying = false;
          this.notify();
        });
    }
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'white' | 'pink' | 'brown', seconds = 3): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'white') {
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    } else if (type === 'pink') {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 2.4;
      }
    }
    return buffer;
  }

  private startSynthClock() {
    if (this.synthElapsedTimer !== null) {
      window.clearInterval(this.synthElapsedTimer);
    }
    this.synthElapsedTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.currentSource?.startsWith('synth://')) return;
      this.synthElapsedSec += 0.5;
      if (this.synthElapsedSec >= this.synthVirtualDuration) {
        if (this.currentLoop) {
          this.synthElapsedSec = 0;
        } else {
          const endedSrc = this.currentSource;
          this.stop();
          if (endedSrc) this.notifyEnded(endedSrc);
          return;
        }
      }
      this.notifyProgress();
    }, 500);
  }

  private playSynthTrack(sourceUrl: string, loop = true) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      this.isPlaying = false;
      this.currentSource = null;
      this.notify();
      return;
    }

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, ctx.currentTime);
    masterGain.connect(ctx.destination);

    this.synthCtx = ctx;
    this.synthMasterGain = masterGain;
    this.currentSource = sourceUrl;
    this.currentLoop = loop;
    this.synthElapsedSec = 0;
    this.isPlaying = true;

    const kind = sourceUrl.replace('synth://', '');

    if (kind === 'rain' || kind === 'ocean' || kind === 'white' || kind === 'wind' || kind === 'fan' || kind === 'fire') {
      this.synthVirtualDuration = 600;
      const noiseType = kind === 'white' ? 'white' : kind === 'rain' ? 'pink' : 'brown';
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, noiseType, 4);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      if (kind === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.5;
        gain.gain.value = 0.45;
      } else if (kind === 'ocean') {
        filter.type = 'lowpass';
        filter.frequency.value = 460;
        gain.gain.value = 0.3;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 240;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        const volLfo = ctx.createOscillator();
        const volLfoGain = ctx.createGain();
        volLfo.frequency.value = 0.14;
        volLfoGain.gain.value = 0.16;
        volLfo.connect(volLfoGain);
        volLfoGain.connect(gain.gain);
        volLfo.start();
      } else if (kind === 'white') {
        filter.type = 'lowpass';
        filter.frequency.value = 2600;
        gain.gain.value = 0.08;
      } else if (kind === 'wind') {
        filter.type = 'bandpass';
        filter.frequency.value = 520;
        filter.Q.value = 2.4;
        gain.gain.value = 0.32;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.18;
        lfoGain.gain.value = 220;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
      } else if (kind === 'fan') {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        gain.gain.value = 0.42;
      } else {
        // Warm crackling hearth
        filter.type = 'lowpass';
        filter.frequency.value = 300;
        gain.gain.value = 0.35;
        this.synthTimer = window.setInterval(() => {
          if (!this.synthCtx || this.synthCtx.state !== 'running' || !this.synthMasterGain) return;
          if (Math.random() > 0.55) return;
          const now = ctx.currentTime;
          const crack = ctx.createBufferSource();
          crack.buffer = this.createNoiseBuffer(ctx, 'white', 0.05);
          const hp = ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.value = 1800 + Math.random() * 1400;
          const cg = ctx.createGain();
          cg.gain.setValueAtTime(0.06 + Math.random() * 0.06, now);
          cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
          crack.connect(hp);
          hp.connect(cg);
          cg.connect(this.synthMasterGain);
          crack.start(now);
          crack.stop(now + 0.05);
        }, 220);
      }

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      src.start();
      this.startSynthClock();
      this.notify();
      return;
    }

    // Gentle Arabic/Maqam Hijaz & Nahawand harmonic ambient progression
    this.synthVirtualDuration = 240;
    const seed = kind === '2' ? 1 : kind === '3' ? 2 : 0;
    const scales = [
      [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 554.37, 587.33], // Hijaz-like D
      [261.63, 293.66, 311.13, 349.23, 392.0, 415.3, 466.16, 523.25], // Nahawand C
      [220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0], // Kurd/A minor ambient
    ];
    const notes = scales[seed];
    let step = 0;

    const triggerNote = () => {
      if (!this.synthCtx || this.synthCtx.state !== 'running' || !this.synthMasterGain) return;
      const now = ctx.currentTime;
      const freq = notes[(step * 3 + seed) % notes.length];
      step += 1;

      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      subOsc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      subOsc.frequency.setValueAtTime(freq / 2, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

      osc.connect(gain);
      subOsc.connect(gain);
      gain.connect(this.synthMasterGain);
      osc.start(now);
      subOsc.start(now);
      osc.stop(now + 1.4);
      subOsc.stop(now + 1.4);
    };

    triggerNote();
    this.synthTimer = window.setInterval(triggerNote, 950);
    this.startSynthClock();
    this.notify();
  }

  play(sourceUrl: string, loop = false, fallbackUrl?: string) {
    this.stop();
    if (sourceUrl.startsWith('synth://')) {
      this.playSynthTrack(sourceUrl, loop);
      return;
    }

    const audio = new Audio(sourceUrl);
    audio.loop = loop;
    audio.volume = this.muted ? 0 : this.volume;
    audio.preload = 'metadata';
    this.audio = audio;
    this.currentSource = sourceUrl;
    this.currentLoop = loop;
    this.pausedTrackTime = 0;

    let usedFallback = false;
    const tryFallback = () => {
      if (fallbackUrl && !usedFallback && fallbackUrl !== sourceUrl) {
        usedFallback = true;
        this.play(fallbackUrl, loop);
        return true;
      }
      return false;
    };

    audio.ontimeupdate = () => {
      this.notifyProgress();
    };
    audio.onloadedmetadata = () => {
      this.notifyProgress();
    };
    audio.onended = () => {
      const endedSrc = this.currentSource;
      this.isPlaying = false;
      this.pausedTrackTime = 0;
      this.notify();
      if (endedSrc) this.notifyEnded(endedSrc);
    };
    audio.onerror = () => {
      if (tryFallback()) return;
      this.isPlaying = false;
      this.currentSource = null;
      this.notify();
    };

    audio
      .play()
      .then(() => {
        this.isPlaying = true;
        this.notify();
      })
      .catch(() => {
        if (tryFallback()) return;
        this.isPlaying = false;
        this.notify();
      });
  }

  toggle(sourceUrl: string, loop = false, fallbackUrl?: string) {
    if (this.currentSource === sourceUrl || (fallbackUrl && this.currentSource === fallbackUrl)) {
      if (this.isPlaying) {
        this.pause();
      } else {
        this.resume();
      }
      return;
    }
    this.play(sourceUrl, loop, fallbackUrl);
  }

  stop() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.synthElapsedTimer !== null) {
      window.clearInterval(this.synthElapsedTimer);
      this.synthElapsedTimer = null;
    }
    if (this.synthCtx) {
      try {
        this.synthCtx.close();
      } catch {
        // ignore audio context close failure
      }
      this.synthCtx = null;
      this.synthMasterGain = null;
    }
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.ontimeupdate = null;
        this.audio.onloadedmetadata = null;
        this.audio.onended = null;
        this.audio.onerror = null;
        this.audio.currentTime = 0;
      } catch {
        // ignore audio reset failures
      }
      this.audio = null;
    }
    this.synthElapsedSec = 0;
    this.pausedTrackTime = 0;
    this.isPlaying = false;
    this.currentSource = null;
    this.notify();
  }
}

export const audioManager = new AudioPlaybackManager();

export function resolveSoundAssetUrl(soundId: string, customAudioUri?: string | null): string | null {
  if (customAudioUri && customAudioUri.trim()) return customAudioUri;
  switch (soundId) {
    case 'adhan_chime':
      return '/audio/adhan_chime.wav';
    case 'quran_recitation':
      return '/audio/quran_recitation.wav';
    case 'alert_sound':
      return '/audio/alert_sound.wav';
    case 'silent':
      return null;
    default:
      return '/audio/alert_sound.wav';
  }
}
