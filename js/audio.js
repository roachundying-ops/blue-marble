/* ============================================================
   브루마블 온라인 — Web Audio API 효과음 모듈
   별도 음원 파일 없이 깔끔한 보드게임 효과음 생성
   ============================================================ */

class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration = 0.12, type = 'triangle', volume = 0.12, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(name) {
    if (!this.enabled) return;
    switch (name) {
      case 'dice': {
        // 점점 느려지는 현실감 있는 주사위 구르는 소리
        const delays = [0, 0.07, 0.14, 0.22, 0.31, 0.42, 0.55, 0.7, 0.88, 1.08];
        delays.forEach((d, idx) => {
          this.tone(170 + (idx % 3) * 75 + Math.random() * 140, 0.055, 'square', 0.055, d);
        });
        break;
      }
      case 'dice_land':
        this.tone(160, 0.09, 'triangle', 0.14, 0);
        this.tone(280, 0.06, 'sine', 0.09, 0.05);
        break;
      case 'step':
        this.tone(360, 0.07, 'sine', 0.09, 0);
        this.tone(480, 0.06, 'sine', 0.07, 0.04);
        break;
      case 'buy':
      case 'money':
        this.tone(660, 0.09, 'triangle', 0.12, 0);
        this.tone(880, 0.14, 'triangle', 0.12, 0.07);
        break;
      case 'build':
        this.tone(240, 0.08, 'square', 0.09, 0);
        this.tone(320, 0.09, 'square', 0.09, 0.08);
        this.tone(480, 0.15, 'triangle', 0.12, 0.16);
        break;
      case 'pay':
        this.tone(340, 0.12, 'sawtooth', 0.07, 0);
        this.tone(230, 0.18, 'sawtooth', 0.07, 0.09);
        break;
      case 'key':
        this.tone(523, 0.1, 'triangle', 0.12, 0);
        this.tone(659, 0.1, 'triangle', 0.12, 0.08);
        this.tone(784, 0.1, 'triangle', 0.12, 0.16);
        this.tone(1046, 0.24, 'triangle', 0.12, 0.24);
        break;
      case 'island':
        this.tone(300, 0.18, 'sine', 0.1, 0);
        this.tone(240, 0.22, 'sine', 0.1, 0.16);
        this.tone(180, 0.3, 'sine', 0.1, 0.32);
        break;
      case 'double':
        this.tone(587, 0.09, 'triangle', 0.12, 0);
        this.tone(880, 0.12, 'triangle', 0.12, 0.07);
        this.tone(1174, 0.2, 'triangle', 0.13, 0.14);
        break;
      case 'win':
        [523, 659, 784, 1046, 784, 1046].forEach((f, idx) => {
          this.tone(f, idx === 5 ? 0.45 : 0.12, 'triangle', 0.14, idx * 0.12);
        });
        break;
      case 'chat':
        this.tone(680, 0.06, 'sine', 0.06, 0);
        break;
      case 'emoji':
        this.tone(520, 0.07, 'sine', 0.08, 0);
        this.tone(760, 0.09, 'sine', 0.08, 0.05);
        break;
      default:
        break;
    }
  }
}

window.soundFX = new SoundFX();
