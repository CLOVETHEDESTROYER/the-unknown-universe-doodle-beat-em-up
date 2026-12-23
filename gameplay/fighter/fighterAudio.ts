import type { FighterAudioCue, FighterVoiceCue, FighterVoiceId } from './fighterEngine';

const ALL_VOICE_IDS: readonly FighterVoiceId[] = [
  'round_1',
  'round_2',
  'final_round',
  'ready',
  'fight',
  'ko',
  'double_ko',
  'perfect',
  'time_over',
  'first_attack',
  'counter',
  'xgod_wins',
  'killer_kai_wins',
  'nico_wins',
  'barrett_wins',
  'zgod_wins',
  'xgod_fireball',
  'xgod_uppercut',
  'xgod_spinkick',
  'xgod_super',
  'xgod_ko',
  'kai_fireball',
  'kai_uppercut',
  'kai_spinkick',
  'kai_super',
  'kai_ko',
  'nico_fireball',
  'nico_uppercut',
  'nico_spinkick',
  'nico_super',
  'nico_ko',
  'barrett_fireball',
  'barrett_uppercut',
  'barrett_spinkick',
  'barrett_super',
  'barrett_ko',
  'zgod_fireball',
  'zgod_uppercut',
  'zgod_spinkick',
  'zgod_super',
  'zgod_ko',
];

class FighterAudioSynth {
  private ctx: AudioContext | null = null;
  private buffers = new Map<FighterVoiceId, AudioBuffer>();
  private loading = new Map<FighterVoiceId, Promise<AudioBuffer | null>>();
  private activeChannelSource = new Map<'announcer' | 'p1' | 'p2', AudioBufferSourceNode>();
  private scheduledTimers: number[] = [];
  private announcerBus: AudioNode | null = null;
  private announcerEchoBus: AudioNode | null = null;
  private muted = false;
  private musicMuted = false;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmUrl = '';
  private bgmDuckTimer: number | null = null;
  private bgmDucked = false;
  private bgmPaused = false;
  private readonly bgmBaseVolume = 0.24;
  private preloadStarted = false;
  private playedVoices: FighterVoiceId[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
        this.buildAnnouncerBuses(this.ctx);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildAnnouncerBuses(ctx: AudioContext): void {
    // Classic 90s Capcom Arcade Ring-Announcer Chain: warm low-shelf + vocal presence + compressor!
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 170;
    lowShelf.gain.value = 4.5;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 3100;
    presence.Q.value = 1.1;
    presence.gain.value = 3.5;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 1.05;

    lowShelf.connect(presence);
    presence.connect(comp);
    comp.connect(masterGain);
    masterGain.connect(ctx.destination);
    this.announcerBus = lowShelf;

    // Dramatic Stadium Slap-Back Echo Bus for "ROUND 1!", "FIGHT!", "K.O.!", "PERFECT!", "WINS!"
    const echoIn = ctx.createGain();
    echoIn.gain.value = 1.0;

    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.125;

    const feedback = ctx.createGain();
    feedback.gain.value = 0.34;

    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 2600;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.36;

    echoIn.connect(lowShelf); // dry signal
    echoIn.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(feedback);
    feedback.connect(delay);
    echoFilter.connect(wetGain);
    wetGain.connect(lowShelf);
    this.announcerEchoBus = echoIn;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopAllVoices();
    this.syncMusicVolume();
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    this.syncMusicVolume();
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMusicPaused(paused: boolean): void {
    this.bgmPaused = paused;
    this.syncMusicVolume();
  }

  private syncMusicVolume(): void {
    if (!this.bgmAudio) return;
    if (this.muted || this.musicMuted) {
      this.bgmAudio.volume = 0;
      return;
    }
    const mult = this.bgmPaused ? 0.3 : this.bgmDucked ? 0.35 : 1.0;
    this.bgmAudio.volume = this.bgmBaseVolume * mult;
  }

  public playMusic(url: string): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (this.bgmAudio && this.bgmUrl === url) {
      this.syncMusicVolume();
      if (this.bgmAudio.paused) void this.bgmAudio.play().catch(() => {});
      return;
    }
    this.stopMusic();
    try {
      const audio = new Audio(url);
      audio.loop = true;
      audio.preload = 'auto';
      this.bgmAudio = audio;
      this.bgmUrl = url;
      this.syncMusicVolume();
      void audio.play().catch(() => {});
    } catch {
      // ignore autoplay blocks until next user gesture
    }
  }

  public unlockMusic(): void {
    if (this.bgmAudio && this.bgmAudio.paused) {
      this.syncMusicVolume();
      void this.bgmAudio.play().catch(() => {});
    }
  }

  public duckMusic(durationMs = 950): void {
    if (typeof window === 'undefined') return;
    this.bgmDucked = true;
    this.syncMusicVolume();
    if (this.bgmDuckTimer !== null) window.clearTimeout(this.bgmDuckTimer);
    this.bgmDuckTimer = window.setTimeout(() => {
      this.bgmDucked = false;
      this.bgmDuckTimer = null;
      this.syncMusicVolume();
    }, durationMs);
  }

  public stopMusic(): void {
    if (this.bgmDuckTimer !== null) {
      window.clearTimeout(this.bgmDuckTimer);
      this.bgmDuckTimer = null;
    }
    this.bgmDucked = false;
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.bgmAudio = null;
    }
    this.bgmUrl = '';
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getLoadedVoiceCount(): number {
    return this.buffers.size;
  }

  public getRecentVoices(): FighterVoiceId[] {
    return this.playedVoices.slice(-12);
  }

  public resetMatchLog(): void {
    this.playedVoices = [];
  }

  public stopAllVoices(): void {
    for (const tid of this.scheduledTimers) {
      window.clearTimeout(tid);
    }
    this.scheduledTimers = [];
    for (const src of this.activeChannelSource.values()) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.activeChannelSource.clear();
  }

  private async loadVoiceBuffer(id: FighterVoiceId): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(id);
    if (existing) return existing;
    const inflight = this.loading.get(id);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = (async () => {
      try {
        const res = await fetch(`/audio/fighter-voices/${id}.mp3`);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.buffers.set(id, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loading.delete(id);
      }
    })();

    this.loading.set(id, promise);
    return promise;
  }

  public preloadVoices(): void {
    if (this.preloadStarted) return;
    this.preloadStarted = true;
    for (const id of ALL_VOICE_IDS) {
      void this.loadVoiceBuffer(id);
    }
  }

  public playVoice(cue: FighterVoiceCue): void {
    this.playedVoices.push(cue.id);
    if (this.playedVoices.length > 40) this.playedVoices.shift();
    if (this.muted) return;
    if (cue.channel === 'announcer') this.duckMusic(1050);

    const run = () => {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const fire = (buf: AudioBuffer) => {
        if (this.muted) return;
        const prev = this.activeChannelSource.get(cue.channel);
        if (prev) {
          try {
            prev.stop();
          } catch {
            // ignore
          }
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const gain = ctx.createGain();
        gain.gain.value = cue.channel === 'announcer' ? 1.0 : 0.88;

        if (cue.channel === 'announcer') {
          const dest = cue.echo && this.announcerEchoBus ? this.announcerEchoBus : (this.announcerBus ?? ctx.destination);
          src.connect(gain);
          gain.connect(dest);
        } else {
          // Stereo pan P1 slightly left & P2 slightly right for crisp arcade spatial depth!
          const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
          if (pan) {
            pan.pan.value = cue.channel === 'p1' ? -0.22 : 0.22;
            src.connect(gain);
            gain.connect(pan);
            pan.connect(cue.echo && this.announcerEchoBus ? this.announcerEchoBus : ctx.destination);
          } else {
            src.connect(gain);
            gain.connect(ctx.destination);
          }
        }

        this.activeChannelSource.set(cue.channel, src);
        src.onended = () => {
          if (this.activeChannelSource.get(cue.channel) === src) {
            this.activeChannelSource.delete(cue.channel);
          }
        };
        src.start();
      };

      const cached = this.buffers.get(cue.id);
      if (cached) {
        fire(cached);
      } else {
        void this.loadVoiceBuffer(cue.id).then((buf) => {
          if (buf) fire(buf);
        });
      }
    };

    if (cue.delayMs && cue.delayMs > 0) {
      const tid = window.setTimeout(run, cue.delayMs);
      this.scheduledTimers.push(tid);
    } else {
      run();
    }
  }

  public play(cue: FighterAudioCue): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (
      type: OscillatorType,
      f0: number,
      f1: number,
      dur: number,
      vol: number,
      delay = 0,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, f1), now + delay + dur);
      gain.gain.setValueAtTime(vol, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.01);
    };

    const noise = (dur: number, vol: number, freq = 900, delay = 0) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, now + delay);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + delay);
    };

    switch (cue) {
      case 'whiff':
        noise(0.07, 0.08, 1500);
        break;
      case 'hit_light':
        tone('triangle', 220, 68, 0.09, 0.22);
        noise(0.07, 0.18, 1100);
        break;
      case 'hit_heavy':
        tone('sawtooth', 180, 42, 0.16, 0.28);
        noise(0.13, 0.24, 700);
        break;
      case 'block':
        tone('square', 680, 340, 0.08, 0.15);
        noise(0.06, 0.13, 2400);
        break;
      case 'fireball':
        tone('sawtooth', 260, 740, 0.2, 0.14);
        tone('sine', 520, 180, 0.24, 0.12, 0.03);
        noise(0.16, 0.11, 1800);
        break;
      case 'uppercut':
        tone('sawtooth', 160, 880, 0.26, 0.18);
        noise(0.22, 0.15, 1200);
        break;
      case 'spin_kick':
        noise(0.09, 0.13, 1300, 0);
        noise(0.09, 0.13, 1500, 0.11);
        noise(0.09, 0.11, 1700, 0.22);
        break;
      case 'clash':
        tone('square', 960, 1420, 0.14, 0.18);
        noise(0.14, 0.2, 3000);
        break;
      case 'super':
        tone('sawtooth', 180, 980, 0.36, 0.22);
        tone('triangle', 420, 1280, 0.32, 0.18, 0.06);
        noise(0.28, 0.18, 2200);
        break;
      case 'ko':
        tone('sawtooth', 140, 32, 0.52, 0.3);
        noise(0.45, 0.26, 480);
        break;
      case 'round_bell':
        tone('sine', 784, 784, 0.24, 0.13);
        tone('sine', 1175, 1175, 0.2, 0.09, 0.04);
        break;
      case 'throw_grab':
        tone('triangle', 320, 150, 0.08, 0.2);
        noise(0.06, 0.16, 1350);
        break;
      case 'throw_slam':
        tone('sawtooth', 165, 36, 0.26, 0.32);
        tone('sine', 95, 28, 0.28, 0.26, 0.02);
        noise(0.22, 0.26, 560);
        break;
    }
  }
}

export const fighterAudio = new FighterAudioSynth();
