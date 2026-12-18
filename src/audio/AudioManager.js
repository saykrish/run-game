export class AudioManager {
  constructor(saveSystem) {
    this.saveSystem = saveSystem;
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.buffers = new Map();
    this.musicPlaying = false;
    this._stepIndex = 0;
    this._nextNoteTime = 0;
    this._schedulerTimer = null;
    this._lastPlayTime = new Map();
  }

  async preload() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.applySettings();

    const sfxList = ['coin', 'jump', 'land', 'slide', 'powerup', 'shield', 'crash', 'click', 'mission'];
    for (const key of sfxList) {
      try {
        const res = await fetch(`./assets/audio/${key}.wav`);
        const arr = await res.arrayBuffer();
        const decoded = await this.ctx.decodeAudioData(arr);
        this.buffers.set(key, decoded);
      } catch (e) {
        console.warn(`Audio preload skipped for ${key}:`, e);
      }
    }
  }

  unlock() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  applySettings() {
    if (!this.ctx) return;
    const s = this.saveSystem.data.settings;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(s.muted ? 0 : 1, now, 0.03);
    this.musicGain.gain.setTargetAtTime(s.musicVolume * 0.55, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(s.sfxVolume, now, 0.04);
  }

  playSFX(key, rateVariance = 0.06) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const buf = this.buffers.get(key);
    if (!buf) return;

    // Prevent rapid overlapping audio glitch (e.g. dense coin lines)
    const nowMs = performance.now();
    const last = this._lastPlayTime.get(key) || 0;
    if (key === 'coin' && nowMs - last < 45) return;
    this._lastPlayTime.set(key, nowMs);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 1 + (Math.random() - 0.5) * rateVariance;
    src.connect(this.sfxGain);
    src.start();
  }

  startMusic() {
    if (!this.ctx || this.musicPlaying) return;
    this.unlock();
    this.musicPlaying = true;
    this._stepIndex = 0;
    this._nextNoteTime = this.ctx.currentTime + 0.05;
    this._schedulerTimer = setInterval(() => this._scheduleLoop(), 40);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this._schedulerTimer) {
      clearInterval(this._schedulerTimer);
      this._schedulerTimer = null;
    }
  }

  /**
   * Original 128 BPM Energetic Electronic / Urban Synthwave Groove
   */
  _scheduleLoop() {
    if (!this.ctx || !this.musicPlaying || this.ctx.state !== 'running') return;
    const stepDur = 60 / 128 / 4; // 16th note (~0.117s)
    const bassPattern = [55, 55, 110, 55, 65.41, 65.41, 130.81, 65.41, 73.42, 73.42, 146.83, 73.42, 65.41, 73.42, 82.41, 98.0];
    const leadPattern = [440, 0, 523.25, 0, 659.25, 587.33, 523.25, 0, 587.33, 0, 659.25, 783.99, 659.25, 523.25, 440, 392];

    while (this._nextNoteTime < this.ctx.currentTime + 0.18) {
      const step = this._stepIndex % 16;
      const t = this._nextNoteTime;

      // Kick on 0, 4, 8, 12
      if (step % 4 === 0) this._synthKick(t);
      // Snare on 4, 12
      if (step === 4 || step === 12) this._synthSnare(t);
      // Crisp off-beat hi-hat
      if (step % 2 === 1) this._synthHat(t);
      // Driving synth bass
      this._synthBass(t, bassPattern[step], stepDur * 0.85);
      // Upbeat synth arpeggio lead
      const leadFreq = leadPattern[step];
      if (leadFreq > 0) this._synthLead(t, leadFreq, stepDur * 1.1);

      this._nextNoteTime += stepDur;
      this._stepIndex++;
    }
  }

  _synthKick(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  _synthSnare(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.08);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  _synthHat(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(6400, t);
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  _synthBass(t, freq, dur) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + dur);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  _synthLead(t, freq, dur) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.085, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }
}
