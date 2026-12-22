/* 植物大战僵尸 · 晴空保卫战 — 合成音效
 * 全部声音由 Web Audio API 实时合成，没有外部音频文件。
 */
(function (global) {
  'use strict';

  class PVZAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.lastPlayed = {};
      this.failed = false;
      this.baseVolume = 0.32;
    }

    init() {
      if (this.ctx || this.failed) return;
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) { this.failed = true; return; }
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.baseVolume;
        this.master.connect(this.ctx.destination);

        const length = Math.floor(this.ctx.sampleRate * 1.2);
        this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      } catch (err) {
        this.failed = true;
        this.ctx = null;
      }
    }

    unlock() {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.master && this.ctx) {
        try {
          this.master.gain.setTargetAtTime(this.muted ? 0 : this.baseVolume, this.ctx.currentTime, 0.015);
        } catch (err) { /* ignore */ }
      }
    }

    ready() {
      return !!this.ctx && !this.muted && this.ctx.state !== 'closed';
    }

    throttle(name, ms) {
      const now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
      if (this.lastPlayed[name] && now - this.lastPlayed[name] < ms) return false;
      this.lastPlayed[name] = now;
      return true;
    }

    tone(freq, dur, type, vol, slide, delay) {
      if (!this.ready()) return;
      try {
        const ctx = this.ctx;
        const t0 = ctx.currentTime + (delay || 0.001);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(Math.max(24, freq), t0);
        if (slide) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(24, freq + slide), t0 + dur);
        }
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.15), t0 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + dur + 0.035);
      } catch (err) { /* 音效失败不应影响游戏 */ }
    }

    noise(dur, vol, filterType, freq, freqEnd, delay, q) {
      if (!this.ready() || !this.noiseBuffer) return;
      try {
        const ctx = this.ctx;
        const t0 = ctx.currentTime + (delay || 0.001);
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = filterType || 'lowpass';
        filter.frequency.setValueAtTime(Math.max(30, freq || 800), t0);
        if (freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
        if (q) filter.Q.value = q;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(vol || 0.2, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        src.start(t0);
        src.stop(t0 + dur + 0.03);
      } catch (err) { /* ignore */ }
    }

    click() {
      this.tone(520, 0.045, 'square', 0.12);
      this.tone(720, 0.05, 'square', 0.1, 40, 0.035);
    }

    select() {
      this.tone(620, 0.055, 'square', 0.12);
      this.tone(880, 0.07, 'square', 0.12, 0, 0.045);
    }

    deselect() {
      this.tone(430, 0.06, 'square', 0.09, -80);
    }

    deny() {
      this.tone(170, 0.11, 'square', 0.14, -55);
      this.tone(125, 0.13, 'sawtooth', 0.1, -35, 0.075);
    }

    plant() {
      this.tone(185, 0.09, 'triangle', 0.28, 100);
      this.tone(430, 0.07, 'triangle', 0.15, 85, 0.05);
      this.noise(0.07, 0.17, 'lowpass', 900, 300);
    }

    shovel() {
      this.noise(0.09, 0.2, 'bandpass', 1600, 500, 0, 1.2);
      this.tone(360, 0.09, 'triangle', 0.16, -140);
    }

    shoot(kind) {
      if (!this.throttle('shoot', 42)) return;
      if (kind === 'snow') {
        this.tone(920, 0.075, 'square', 0.075, -360);
        this.tone(1500, 0.045, 'sine', 0.055, -400, 0.01);
      } else {
        this.tone(640, 0.07, 'square', 0.085, -270);
      }
    }

    hit() {
      if (!this.throttle('hit', 34)) return;
      this.noise(0.045, 0.15, 'highpass', 700, 1400);
    }

    sunCollect() {
      if (!this.throttle('sunCollect', 70)) return;
      this.tone(880, 0.12, 'triangle', 0.16);
      this.tone(1108, 0.12, 'triangle', 0.15, 0, 0.055);
      this.tone(1479, 0.16, 'triangle', 0.15, 0, 0.11);
      this.tone(2217, 0.08, 'sine', 0.07, 0, 0.15);
    }

    chomp() {
      if (!this.throttle('chomp', 70)) return;
      this.noise(0.075, 0.22, 'bandpass', 300, 160, 0, 1.5);
      this.tone(120, 0.07, 'sawtooth', 0.14, -40);
    }

    plantDie() {
      this.noise(0.13, 0.26, 'lowpass', 650, 180);
      this.tone(170, 0.13, 'triangle', 0.24, -95);
    }

    armorPop() {
      this.tone(270, 0.075, 'square', 0.13, 230);
      this.noise(0.055, 0.14, 'bandpass', 1700, 900, 0, 2);
    }

    zombieDie() {
      if (!this.throttle('zombieDie', 65)) return;
      this.tone(190, 0.15, 'sawtooth', 0.12, -105);
      this.noise(0.11, 0.16, 'lowpass', 700, 240);
    }

    lob(butter) {
      if (!this.throttle('lob', 70)) return;
      this.tone(butter ? 350 : 410, 0.11, 'triangle', 0.12, butter ? 120 : 90);
      this.tone(butter ? 540 : 630, 0.09, 'sine', 0.085, 45, 0.04);
    }

    spike() {
      if (!this.throttle('spike', 55)) return;
      this.noise(0.045, 0.085, 'highpass', 2100, 900);
      this.tone(760, 0.04, 'triangle', 0.055, -150);
    }

    boss() {
      if (!this.throttle('boss', 260)) return;
      this.tone(64, 0.75, 'sawtooth', 0.28, 12);
      this.tone(94, 0.65, 'square', 0.12, -18, 0.12);
      this.noise(0.65, 0.19, 'lowpass', 260, 80, 0.06);
    }

    bossSmash() {
      if (!this.throttle('bossSmash', 105)) return;
      this.noise(0.22, 0.3, 'lowpass', 420, 90);
      this.tone(70, 0.2, 'square', 0.26, -20);
    }

    bossDown() {
      if (!this.throttle('bossDown', 400)) return;
      this.noise(0.7, 0.4, 'lowpass', 900, 90);
      this.tone(110, 0.7, 'sawtooth', 0.25, 110);
      this.tone(330, 0.45, 'triangle', 0.18, 180, 0.32);
      this.tone(520, 0.5, 'triangle', 0.15, 200, 0.48);
    }

    explosion() {
      this.noise(0.7, 0.62, 'lowpass', 1500, 60);
      this.noise(0.2, 0.3, 'highpass', 1800, 600, 0.01);
      this.tone(88, 0.5, 'sawtooth', 0.36, -45);
      this.tone(160, 0.23, 'square', 0.2, -95, 0.02);
    }

    mower() {
      if (!this.throttle('mower', 350)) return;
      this.tone(68, 0.55, 'sawtooth', 0.28, 150);
      this.tone(150, 0.48, 'square', 0.1, 70, 0.05);
      this.noise(0.6, 0.14, 'lowpass', 520, 210);
    }

    wave() {
      this.tone(92, 0.55, 'sawtooth', 0.2, 6);
      this.tone(138, 0.7, 'sawtooth', 0.17, -22, 0.15);
      this.tone(69, 0.9, 'square', 0.16, 0, 0.22);
    }

    pause() {
      this.tone(440, 0.07, 'square', 0.1, -100);
    }

    resume() {
      this.tone(440, 0.06, 'square', 0.1, 140);
      this.tone(660, 0.07, 'square', 0.1, 60, 0.045);
    }

    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0];
      notes.forEach((freq, i) => {
        this.tone(freq, 0.22, 'triangle', 0.2, 0, i * 0.12);
        this.tone(freq / 2, 0.2, 'square', 0.055, 0, i * 0.12);
      });
      this.tone(1046.5, 0.65, 'triangle', 0.16, 0, 0.78);
      this.tone(1318.5, 0.65, 'triangle', 0.12, 0, 0.78);
      this.tone(1568.0, 0.65, 'triangle', 0.1, 0, 0.78);
    }

    lose() {
      const notes = [392, 349.23, 293.66, 246.94, 196, 146.83];
      notes.forEach((freq, i) => {
        this.tone(freq, 0.28, 'sawtooth', 0.16, -12, i * 0.17);
        this.tone(freq / 2, 0.28, 'triangle', 0.18, -6, i * 0.17);
      });
    }
  }

  global.PVZAudio = PVZAudio;
})(window);
