// Neon Grid VR — Procedural Audio Manager

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private ensureCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  play(type: string, volume = 0.5) {
    try {
      const ctx = this.ensureCtx();
      const gain = ctx.createGain();
      gain.connect(this.masterGain!);
      gain.gain.value = volume;

      const now = ctx.currentTime;

      switch (type) {
        case 'shoot': {
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);
          osc.connect(gain);
          gain.gain.setValueAtTime(volume * 0.3, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          osc.start(now);
          osc.stop(now + 0.08);
          break;
        }

        case 'hit': {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(200, now);
          osc.frequency.exponentialRampToValueAtTime(50, now + 0.1);
          osc.connect(gain);
          gain.gain.setValueAtTime(volume * 0.4, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          osc.start(now);
          osc.stop(now + 0.1);
          break;
        }

        case 'explode': {
          const noise = ctx.createBufferSource();
          const bufferSize = ctx.sampleRate * 0.2;
          const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
          noise.buffer = buffer;

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(2000, now);
          filter.frequency.exponentialRampToValueAtTime(100, now + 0.2);

          noise.connect(filter);
          filter.connect(gain);
          gain.gain.setValueAtTime(volume * 0.5, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          noise.start(now);
          noise.stop(now + 0.2);
          break;
        }

        case 'geom': {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1200, now);
          osc.frequency.exponentialRampToValueAtTime(1800, now + 0.06);
          osc.connect(gain);
          gain.gain.setValueAtTime(volume * 0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.start(now);
          osc.stop(now + 0.06);
          break;
        }

        case 'powerup': {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(400, now);
          osc.frequency.exponentialRampToValueAtTime(1600, now + 0.2);
          osc.connect(gain);
          gain.gain.setValueAtTime(volume * 0.4, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.start(now);
          osc.stop(now + 0.25);
          break;
        }

        case 'bomb': {
          const noise = ctx.createBufferSource();
          const bufferSize = ctx.sampleRate * 0.5;
          const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
          noise.buffer = buffer;

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(3000, now);
          filter.frequency.exponentialRampToValueAtTime(50, now + 0.5);

          noise.connect(filter);
          filter.connect(gain);
          gain.gain.setValueAtTime(volume * 0.7, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
          noise.start(now);
          noise.stop(now + 0.5);

          // Sub boom
          const sub = ctx.createOscillator();
          sub.type = 'sine';
          sub.frequency.setValueAtTime(80, now);
          sub.frequency.exponentialRampToValueAtTime(20, now + 0.4);
          const subGain = ctx.createGain();
          sub.connect(subGain);
          subGain.connect(this.masterGain!);
          subGain.gain.setValueAtTime(volume * 0.6, now);
          subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
          sub.start(now);
          sub.stop(now + 0.4);
          break;
        }

        case 'death': {
          for (let i = 0; i < 3; i++) {
            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            const t = now + i * 0.15;
            osc.frequency.setValueAtTime(400 - i * 100, t);
            osc.frequency.exponentialRampToValueAtTime(30, t + 0.3);
            const g = ctx.createGain();
            osc.connect(g);
            g.connect(this.masterGain!);
            g.gain.setValueAtTime(volume * 0.4, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
            osc.start(t);
            osc.stop(t + 0.3);
          }
          break;
        }

        case 'start': {
          for (let i = 0; i < 4; i++) {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            const t = now + i * 0.1;
            osc.frequency.setValueAtTime(440 + i * 220, t);
            const g = ctx.createGain();
            osc.connect(g);
            g.connect(this.masterGain!);
            g.gain.setValueAtTime(volume * 0.3, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
            osc.start(t);
            osc.stop(t + 0.15);
          }
          break;
        }

        case 'tick': {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(660, now);
          osc.connect(gain);
          gain.gain.setValueAtTime(volume * 0.3, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          osc.start(now);
          osc.stop(now + 0.1);
          break;
        }

        case 'wave': {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(330, now);
          osc.frequency.exponentialRampToValueAtTime(660, now + 0.15);
          osc.connect(gain);
          gain.gain.setValueAtTime(volume * 0.4, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.start(now);
          osc.stop(now + 0.2);
          break;
        }

        case 'menu': {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, now);
          osc.connect(gain);
          gain.gain.setValueAtTime(volume * 0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
          osc.start(now);
          osc.stop(now + 0.05);
          break;
        }
      }
    } catch { /* ignore audio errors */ }
  }
}
