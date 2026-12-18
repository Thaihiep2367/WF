// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 3] Web Audio API — Hybrid Sample + Synth RPG Engine
// Kết hợp 30 file âm thanh thật (.wav/.ogg từ RPG_Essentials + Kenney_Impact + Kenney_RPG)
// chạy qua chuỗi Master Compressor + WaveShaper Overdrive + Cavern Reverb,
// tự động fallback Web Audio Synth nếu sample đang tải ở cú bấm đầu tiên!
// ============================================================================

const SFX_SAMPLE_URLS = {
  slash:        '/assets/SFX/RPG_Essentials/10_Battle_SFX/22_Slash_04.wav',
  swing:        '/assets/SFX/RPG_Essentials/12_Player_Movement_SFX/56_Attack_03.wav',
  hitLight:     '/assets/SFX/RPG_Essentials/10_Battle_SFX/15_Impact_flesh_02.wav',
  hitHeavy:     '/assets/SFX/RPG_Essentials/10_Battle_SFX/77_flesh_02.wav',
  claw:         '/assets/SFX/RPG_Essentials/10_Battle_SFX/03_Claw_03.wav',
  bite:         '/assets/SFX/RPG_Essentials/10_Battle_SFX/08_Bite_04.wav',
  block:        '/assets/SFX/RPG_Essentials/10_Battle_SFX/39_Block_03.wav',
  encounter:    '/assets/SFX/RPG_Essentials/10_Battle_SFX/55_Encounter_02.wav',
  enemyDeath:   '/assets/SFX/RPG_Essentials/10_Battle_SFX/69_Enemy_death_01.wav',
  fireBoom:     '/assets/SFX/RPG_Essentials/8_Atk_Magic_SFX/04_Fire_explosion_04_medium.wav',
  iceBoom:      '/assets/SFX/RPG_Essentials/8_Atk_Magic_SFX/13_Ice_explosion_01.wav',
  thunder:      '/assets/SFX/RPG_Essentials/8_Atk_Magic_SFX/18_Thunder_02.wav',
  wind:         '/assets/SFX/RPG_Essentials/8_Atk_Magic_SFX/25_Wind_01.wav',
  earthSlam:    '/assets/SFX/RPG_Essentials/8_Atk_Magic_SFX/30_Earth_02.wav',
  ultCharge:    '/assets/SFX/RPG_Essentials/8_Atk_Magic_SFX/45_Charge_05.wav',
  poison:       '/assets/SFX/RPG_Essentials/8_Atk_Magic_SFX/46_Poison_01.wav',
  heal:         '/assets/SFX/RPG_Essentials/8_Buffs_Heals_SFX/02_Heal_02.wav',
  atkBuff:      '/assets/SFX/RPG_Essentials/8_Buffs_Heals_SFX/16_Atk_buff_04.wav',
  revive:       '/assets/SFX/RPG_Essentials/8_Buffs_Heals_SFX/30_Revive_03.wav',
  speedUp:      '/assets/SFX/RPG_Essentials/8_Buffs_Heals_SFX/48_Speed_up_02.wav',
  playerHurt:   '/assets/SFX/RPG_Essentials/12_Player_Movement_SFX/61_Hit_03.wav',
  teleport:     '/assets/SFX/RPG_Essentials/12_Player_Movement_SFX/88_Teleport_02.wav',
  bellHeavy:    '/assets/SFX/Kenney_Impact/impactBell_heavy_000.ogg',
  glassBreak:   '/assets/SFX/Kenney_Impact/impactGlass_heavy_001.ogg',
  metalHeavy:   '/assets/SFX/Kenney_Impact/impactMetal_heavy_002.ogg',
  plateBlock:   '/assets/SFX/Kenney_Impact/impactPlate_heavy_001.ogg',
  punchHeavy:   '/assets/SFX/Kenney_Impact/impactPunch_heavy_000.ogg',
  arrowSlice:   '/assets/SFX/Kenney_RPG/knifeSlice2.ogg',
  trapLatch:    '/assets/SFX/Kenney_RPG/metalLatch.ogg',
  coins:        '/assets/SFX/Kenney_RPG/handleCoins.ogg',
  dodge:        '/assets/SFX/RPG_Essentials/10_Battle_SFX/35_Miss_Evade_02.wav',
  uiConfirm:    '/assets/SFX/RPG_Essentials/10_UI_Menu_SFX/013_Confirm_03.wav',
  uiDenied:     '/assets/SFX/RPG_Essentials/10_UI_Menu_SFX/033_Denied_03.wav',
  uiEquip:      '/assets/SFX/RPG_Essentials/10_UI_Menu_SFX/070_Equip_10.wav',
  uiBuySell:    '/assets/SFX/RPG_Essentials/10_UI_Menu_SFX/079_Buy_sell_01.wav',
  bookOpen:     '/assets/SFX/Kenney_RPG/bookOpen.ogg',
  doorOpen:     '/assets/SFX/Kenney_RPG/doorOpen_1.ogg',
  doorClose:    '/assets/SFX/Kenney_RPG/doorClose_1.ogg',
  stepGrass0:   '/assets/SFX/RPG_Essentials/12_Player_Movement_SFX/03_Step_grass_03.wav',
  stepGrass1:   '/assets/SFX/Kenney_Impact/footstep_grass_001.ogg',
  stepWood0:    '/assets/SFX/RPG_Essentials/12_Player_Movement_SFX/12_Step_wood_03.wav',
  stepWood1:    '/assets/SFX/Kenney_Impact/footstep_wood_002.ogg',
  stepStone0:   '/assets/SFX/RPG_Essentials/12_Player_Movement_SFX/08_Step_rock_02.wav',
  stepStone1:   '/assets/SFX/Kenney_Impact/footstep_concrete_001.ogg',
  dig:          '/assets/SFX/Kenney_Impact/impactMining_001.ogg',
  chopWood:     '/assets/SFX/Kenney_RPG/chop.ogg',
  waterSplash:  '/assets/SFX/RPG_Essentials/8_Atk_Magic_SFX/22_Water_02.wav',
  plantCloth:   '/assets/SFX/Kenney_RPG/cloth2.ogg',
  bagRustle:    '/assets/SFX/Kenney_RPG/handleSmallLeather.ogg',
  chestCreak:   '/assets/SFX/Kenney_RPG/creak1.ogg',
  bookFlip1:    '/assets/SFX/Kenney_RPG/bookFlip1.ogg',
  bookFlip2:    '/assets/SFX/Kenney_RPG/bookFlip2.ogg',
  bookClose:    '/assets/SFX/Kenney_RPG/bookClose.ogg',
  hammerWood:   '/assets/SFX/Kenney_Impact/impactWood_heavy_001.ogg',
  uiHover:      '/assets/SFX/RPG_Essentials/10_UI_Menu_SFX/001_Hover_01.wav',
  uiDecline:    '/assets/SFX/RPG_Essentials/10_UI_Menu_SFX/029_Decline_09.wav',
  uiUseItem:    '/assets/SFX/RPG_Essentials/10_UI_Menu_SFX/051_use_item_01.wav',
};

class SoundFxEngine {
  constructor() {
    this._enabled = true;
    this.ctx = null;
    this._noiseBuf = null;
    this._pinkBuf = null;
    this._master = null;
    this._driveIn = null;
    this._reverbIn = null;
    this._buffers = new Map();
    this._loading = new Set();
    this._preloaded = false;
    this._lastStepMs = 0;
    this._stepParity = 0;
    // Hệ thống âm thanh nền Thời Tiết & Thiên Nhiên (Mưa / Giông / Sấm / Gió / Chim / Dế / Lửa)
    this._amb = null;
    this._lastAmbUpdateMs = 0;
    this._lastThunderMs = 0;
    this._nextBirdMs = 0;
    this._nextCricketMs = 0;
    this._nextCrackleMs = 0;
  }

  get enabled() { return this._enabled; }
  set enabled(val) {
    this._enabled = Boolean(val);
    if (!this._enabled) this.stopWeatherAmbience();
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this._buildMasterBus(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Lazy-load: chỉ tải từng sample khi thực sự phát để không chiếm băng thông hình ảnh trên VPS! */
  _preloadSamples() {
    // Tắt nạp hàng loạt 57 file .wav ngay lúc khởi động -> _playSample tự gọi _loadSample(key) theo nhu cầu.
  }

  async _loadSample(key) {
    if (this._buffers.has(key) || this._loading.has(key)) return;
    const url = SFX_SAMPLE_URLS[key];
    if (!url || !this.ctx || typeof fetch === 'undefined') return;
    this._loading.add(key);
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      this._buffers.set(key, buf);
    } catch {
      // Nếu trình duyệt không giải mã được hoặc offline -> tự dùng Web Audio synth fallback
    } finally {
      this._loading.delete(key);
    }
  }

  /** Phát sample thật qua Master Bus (trả true nếu đã sẵn buffer, false nếu cần fallback) */
  _playSample(key, { vol = 0.72, rate = 1.0, jitter = 0.04, delaySec = 0, driven = false, reverb = 0.22 } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return false;
    const buf = this._buffers.get(key);
    if (!buf) {
      this._loadSample(key);
      return false;
    }
    const t0 = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const randRate = jitter > 0 ? rate * (1 + (Math.random() * 2 - 1) * jitter) : rate;
    src.playbackRate.setValueAtTime(Math.max(0.45, Math.min(2.2, randRate)), t0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    src.connect(gain);
    this._route(gain, { driven, reverb });
    src.start(t0);
    return true;
  }

  /** Dựng Master Bus: Compressor chống rè + Drive bão hòa lực đánh + Reverb hang động */
  _buildMasterBus(ctx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-12, ctx.currentTime);
    comp.knee.setValueAtTime(14, ctx.currentTime);
    comp.ratio.setValueAtTime(6, ctx.currentTime);
    comp.attack.setValueAtTime(0.002, ctx.currentTime);
    comp.release.setValueAtTime(0.14, ctx.currentTime);

    const masterOut = ctx.createGain();
    masterOut.gain.setValueAtTime(0.96, ctx.currentTime);
    comp.connect(masterOut);
    masterOut.connect(ctx.destination);
    this._master = comp;

    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i * 2) / 1024 - 1;
      curve[i] = ((3 + 12) * x * 20 * (Math.PI / 180)) / (Math.PI + 12 * Math.abs(x));
    }
    shaper.curve = curve;
    shaper.oversample = '2x';

    const driveOut = ctx.createGain();
    driveOut.gain.setValueAtTime(0.76, ctx.currentTime);
    shaper.connect(driveOut);
    driveOut.connect(comp);
    this._driveIn = shaper;

    try {
      const revLen = Math.floor(ctx.sampleRate * 0.42);
      const ir = ctx.createBuffer(2, revLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < revLen; i++) {
          const decay = Math.pow(1 - i / revLen, 2.8);
          d[i] = (Math.random() * 2 - 1) * decay;
        }
      }
      const conv = ctx.createConvolver();
      conv.buffer = ir;
      const revFilter = ctx.createBiquadFilter();
      revFilter.type = 'lowpass';
      revFilter.frequency.setValueAtTime(3400, ctx.currentTime);
      const revGain = ctx.createGain();
      revGain.gain.setValueAtTime(0.24, ctx.currentTime);
      conv.connect(revFilter);
      revFilter.connect(revGain);
      revGain.connect(comp);
      this._reverbIn = conv;
    } catch {
      this._reverbIn = null;
    }
  }

  _dest(driven = false) {
    return driven && this._driveIn ? this._driveIn : (this._master || this.ctx.destination);
  }

  _route(node, { driven = false, reverb = 0 } = {}) {
    node.connect(this._dest(driven));
    if (reverb > 0 && this._reverbIn && this.ctx) {
      const send = this.ctx.createGain();
      send.gain.setValueAtTime(reverb, this.ctx.currentTime);
      node.connect(send);
      send.connect(this._reverbIn);
    }
  }

  _getNoiseBuffer(ctx) {
    if (this._noiseBuf && this._noiseBuf.sampleRate === ctx.sampleRate) return this._noiseBuf;
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
    return buf;
  }

  tone(freq, dur = 0.08, type = 'square', vol = 0.08, delaySec = 0, opts = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(28, freq), t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(gain);
    this._route(gain, opts);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _sweep(fStart, fEnd, dur = 0.14, type = 'sawtooth', vol = 0.14, delaySec = 0, opts = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(22, fStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(22, fEnd), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(gain);
    this._route(gain, opts);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _subDrop(fStart = 160, fEnd = 34, dur = 0.24, vol = 0.34, delaySec = 0, driven = true) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(28, fStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), t0 + dur * 0.78);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(gain);
    this._route(gain, { driven, reverb: 0.14 });
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _click(vol = 0.26, delaySec = 0, freq = 2600) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this._getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.setValueAtTime(0.9, t0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.018);
    src.connect(filter);
    filter.connect(gain);
    this._route(gain, { driven: true });
    src.start(t0);
    src.stop(t0 + 0.024);
  }

  _noiseSweep(dur = 0.16, fStart = 3200, fEnd = 400, filterType = 'bandpass', vol = 0.20, delaySec = 0, q = 1.2, opts = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this._getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, fStart), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t0 + dur);
    filter.Q.setValueAtTime(q, t0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    this._route(gain, opts);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  _fmClang(carrierFreq, modFreq, modDepth, dur = 0.24, vol = 0.16, delaySec = 0, opts = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const outGain = ctx.createGain();
    car.type = 'sine';
    mod.type = 'triangle';
    car.frequency.setValueAtTime(carrierFreq, t0);
    mod.frequency.setValueAtTime(modFreq, t0);
    modGain.gain.setValueAtTime(modDepth, t0);
    modGain.gain.exponentialRampToValueAtTime(10, t0 + dur);
    outGain.gain.setValueAtTime(0.0001, t0);
    outGain.gain.linearRampToValueAtTime(vol, t0 + 0.003);
    outGain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(outGain);
    this._route(outGain, opts);
    car.start(t0);
    mod.start(t0);
    car.stop(t0 + dur + 0.02);
    mod.stop(t0 + dur + 0.02);
  }

  // --- GIAO DIỆN, THẾ GIỚI, NÔNG TRẠI & CỬA HÀNG ---
  keyClick() {
    if (!this._playSample('uiHover', { vol: 0.42, rate: 1.08, jitter: 0.05, reverb: 0.06 })) {
      this.tone(660, 0.036, 'triangle', 0.065);
    }
  }
  uiConfirm() {
    if (!this._playSample('uiConfirm', { vol: 0.65, reverb: 0.12 })) this.tone(880, 0.08, 'triangle', 0.08);
  }
  uiCancel() {
    if (!this._playSample('uiDecline', { vol: 0.62, reverb: 0.12 })) this.tone(360, 0.07, 'triangle', 0.07);
  }
  uiDenied() {
    if (!this._playSample('uiDenied', { vol: 0.72, reverb: 0.12 })) this._sweep(240, 120, 0.12, 'sawtooth', 0.10);
  }
  equip() {
    if (!this._playSample('uiEquip', { vol: 0.72, reverb: 0.18 })) this.harvest();
  }
  bagRustle() {
    if (!this._playSample('bagRustle', { vol: 0.70, jitter: 0.08, reverb: 0.12 })) this.keyClick();
  }
  chestOpen() {
    const ok = this._playSample('chestCreak', { vol: 0.72, rate: 1.05, reverb: 0.22 });
    this._playSample('trapLatch', { vol: 0.50, delaySec: 0.06, reverb: 0.18 });
    if (!ok) this.uiConfirm();
  }
  coinBuy() {
    const ok = this._playSample('uiBuySell', { vol: 0.78, reverb: 0.22 });
    this._playSample('coins', { vol: 0.58, delaySec: 0.04, reverb: 0.2 });
    if (!ok) this.harvest();
  }
  bookOpen() {
    if (!this._playSample('bookOpen', { vol: 0.78, reverb: 0.18 })) this.keyClick();
  }
  bookClose() {
    if (!this._playSample('bookClose', { vol: 0.75, reverb: 0.18 })) this.uiCancel();
  }
  pageFlip() {
    this._stepParity = (this._stepParity + 1) % 2;
    const key = this._stepParity === 0 ? 'bookFlip1' : 'bookFlip2';
    if (!this._playSample(key, { vol: 0.68, jitter: 0.06, reverb: 0.14 })) this.keyClick();
  }
  doorOpen() {
    if (!this._playSample('doorOpen', { vol: 0.76, reverb: 0.22 })) this.keyClick();
  }
  doorClose() {
    if (!this._playSample('doorClose', { vol: 0.72, reverb: 0.22 })) this.keyClick();
  }
  portal() {
    if (!this._playSample('teleport', { vol: 0.72, rate: 1.02, reverb: 0.45 })) {
      this._sweep(320, 980, 0.22, 'sine', 0.10, 0, { reverb: 0.4 });
    }
  }
  /** Bước chân êm ái theo mặt đất (grass / wood / stone), tự giới hạn 275ms/nhịp */
  step(surface = 'grass') {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this._lastStepMs < 275) return;
    this._lastStepMs = now;
    this._stepParity = (this._stepParity + 1) % 2;
    const key = surface === 'wood'
      ? (this._stepParity === 0 ? 'stepWood0' : 'stepWood1')
      : (surface === 'stone'
        ? (this._stepParity === 0 ? 'stepStone0' : 'stepStone1')
        : (this._stepParity === 0 ? 'stepGrass0' : 'stepGrass1'));
    this._playSample(key, { vol: 0.26, rate: 1.0, jitter: 0.09, reverb: surface === 'stone' ? 0.25 : 0.08 });
  }
  /** Cuốc đất / Xẻng dọn ô đất */
  dig() {
    const ok = this._playSample('dig', { vol: 0.68, jitter: 0.08, reverb: 0.12 });
    this._playSample('chopWood', { vol: 0.38, rate: 0.85, delaySec: 0.02 });
    if (!ok) this._noiseSweep(0.10, 1200, 320, 'lowpass', 0.16);
  }
  /** Gieo hạt giống xuống đất */
  plantSeed() {
    this._playSample('plantCloth', { vol: 0.65, rate: 1.15, jitter: 0.08, reverb: 0.1 });
    this.tone(587.33, 0.07, 'triangle', 0.07, 0.02);
    this.tone(783.99, 0.09, 'sine', 0.07, 0.065);
  }
  /** Tưới nước / Múc bình nước / Thả cần câu cá */
  waterSplash() {
    if (!this._playSample('waterSplash', { vol: 0.72, rate: 1.08, jitter: 0.06, reverb: 0.24 })) {
      this._noiseSweep(0.18, 2200, 750, 'bandpass', 0.18);
    }
  }
  /** Búa gỡ đồ nội thất */
  hammer() {
    const ok = this._playSample('hammerWood', { vol: 0.78, jitter: 0.06, reverb: 0.2 });
    this._playSample('chopWood', { vol: 0.45, delaySec: 0.015 });
    if (!ok) this.heavySlam();
  }
  /** Tiếng trò chuyện thân thiện của NPC Làng */
  npcTalk() {
    this._playSample('uiHover', { vol: 0.35, rate: 0.92, reverb: 0.1 });
    const f = 420 + Math.random() * 140;
    this.tone(f, 0.055, 'triangle', 0.065, 0);
    this.tone(f * 1.18, 0.065, 'sine', 0.055, 0.05);
  }
  /** Tiếng thú cưng dễ thương khi được chủ vuốt ve (không có tiếng cào chiến đấu) */
  petVoice(species = 'cat') {
    if (species === 'dog') {
      this._sweep(370, 560, 0.07, 'triangle', 0.11, 0, { reverb: 0.16 });
      this._sweep(420, 620, 0.08, 'triangle', 0.11, 0.10, { reverb: 0.16 });
    } else {
      this._sweep(680, 1080, 0.11, 'sine', 0.10, 0, { reverb: 0.18 });
      this._sweep(1080, 760, 0.12, 'triangle', 0.09, 0.09, { reverb: 0.18 });
    }
  }
  /** Tiếng quay Đài Gacha Đền Cổ */
  gachaSpin() {
    this._playSample('coins', { vol: 0.65, reverb: 0.2 });
    if (!this._playSample('ultCharge', { vol: 0.72, rate: 1.12, delaySec: 0.04, reverb: 0.45 })) {
      this._sweep(280, 1280, 0.45, 'triangle', 0.11, 0.04, { reverb: 0.4 });
    }
  }
  /** Tiếng mở thưởng Cổ Vật Gacha */
  gachaReveal(isHigh = false) {
    if (isHigh) {
      this._playSample('revive', { vol: 0.85, reverb: 0.55 });
      this.victory();
    } else {
      this._playSample('atkBuff', { vol: 0.72, reverb: 0.35 });
      this._playSample('coins', { vol: 0.55, delaySec: 0.08, reverb: 0.25 });
    }
  }
  dodge() {
    if (!this._playSample('dodge', { vol: 0.80, reverb: 0.25 })) {
      this._noiseSweep(0.14, 4200, 1400, 'bandpass', 0.18, 0, 1.8);
    }
  }
  harvest() {
    this._playSample('bagRustle', { vol: 0.42, rate: 1.12 });
    this.tone(523.25, 0.09, 'triangle', 0.11, 0, { reverb: 0.15 });
    this.tone(659.25, 0.09, 'triangle', 0.11, 0.055, { reverb: 0.15 });
    this.tone(783.99, 0.15, 'triangle', 0.125, 0.11, { reverb: 0.22 });
  }

  // =========================================================================
  // ÂM THANH CHIÊU THỨC CHIẾN ĐẤU (SAMPLE THẬT + SUB-BASS STUDIO PUNCH)
  // =========================================================================

  /** Tiếng chém kiếm / đâm giáo / song trảm sắc bén */
  slash(doubleHit = false) {
    const ok = this._playSample('slash', { vol: 0.85, rate: 1.0, driven: true, reverb: 0.22 });
    this._playSample('swing', { vol: 0.45, rate: 1.12, delaySec: 0.01 });
    this._subDrop(175, 50, 0.14, 0.24, 0.01, true);
    if (!ok) {
      this._click(0.30, 0, 3200);
      this._noiseSweep(0.15, 5200, 650, 'bandpass', 0.26, 0, 1.3, { driven: true, reverb: 0.25 });
      this._fmClang(1580, 2410, 920, 0.17, 0.13, 0.008, { reverb: 0.45 });
    }
    if (doubleHit) {
      const ok2 = this._playSample('slash', { vol: 0.88, rate: 1.24, delaySec: 0.105, driven: true, reverb: 0.26 });
      this._subDrop(195, 55, 0.13, 0.25, 0.11, true);
      if (!ok2) {
        this._noiseSweep(0.14, 6200, 800, 'bandpass', 0.26, 0.105, 1.3, { driven: true, reverb: 0.25 });
      }
    }
  }

  /** Tiếng nện búa / đập đất địa chấn (Thợ Rèn / Hộ Vệ) */
  heavySlam() {
    const ok1 = this._playSample('earthSlam', { vol: 0.88, rate: 0.96, driven: true, reverb: 0.32 });
    this._playSample('metalHeavy', { vol: 0.72, rate: 0.86, delaySec: 0.01, driven: true, reverb: 0.4 });
    this._subDrop(180, 28, 0.34, 0.44, 0, true);
    if (!ok1) {
      this._click(0.38, 0, 1500);
      this._noiseSweep(0.28, 1750, 160, 'lowpass', 0.32, 0.005, 1.1, { driven: true, reverb: 0.42 });
      this._fmClang(310, 478, 620, 0.26, 0.18, 0.006, { driven: true, reverb: 0.55 });
    }
  }

  /** Tiếng bật dây cung & mũi tên xé gió tốc độ cao */
  bowShoot(crit = false) {
    const ok = this._playSample('wind', { vol: 0.75, rate: crit ? 1.28 : 1.12, reverb: 0.24 });
    this._playSample('arrowSlice', { vol: 0.72, rate: crit ? 1.2 : 1.0, delaySec: 0.015, driven: true });
    if (!ok) {
      this._sweep(210, 480, 0.055, 'triangle', 0.18, 0, { driven: true });
      this._noiseSweep(0.17, 6200, 1500, 'bandpass', 0.24, 0.018, 2.2, { driven: true, reverb: 0.32 });
    }
    if (crit) {
      this._playSample('arrowSlice', { vol: 0.78, rate: 1.38, delaySec: 0.085, driven: true, reverb: 0.32 });
      this._fmClang(1980, 2970, 680, 0.15, 0.11, 0.085, { reverb: 0.45 });
    }
  }

  /** Tiếng nổ lửa lớn / Bom Phá Hủy AoE */
  explosion(big = true) {
    const ok = this._playSample('fireBoom', { vol: big ? 0.96 : 0.78, rate: big ? 0.88 : 1.08, driven: true, reverb: 0.42 });
    this._subDrop(big ? 190 : 160, 26, big ? 0.44 : 0.30, big ? 0.48 : 0.34, 0, true);
    if (!ok) {
      this._click(0.42, 0, 1200);
      this._noiseSweep(big ? 0.42 : 0.28, 2600, 140, 'lowpass', big ? 0.36 : 0.28, 0.006, 0.9, { driven: true, reverb: 0.55 });
    }
  }

  /** Tiếng bẫy gấu sắt sập hàm sắc lạnh */
  trapSnap() {
    const ok1 = this._playSample('metalHeavy', { vol: 0.85, rate: 1.18, driven: true, reverb: 0.36 });
    this._playSample('trapLatch', { vol: 0.85, rate: 1.0, delaySec: 0.01, driven: true });
    this._subDrop(150, 44, 0.18, 0.28, 0.01, true);
    if (!ok1) {
      this._fmClang(780, 1340, 1400, 0.22, 0.22, 0, { driven: true, reverb: 0.48 });
    }
  }

  /** Tiếng cường hóa / buff */
  powerUp() {
    const ok = this._playSample('atkBuff', { vol: 0.82, rate: 1.0, reverb: 0.35 });
    if (!ok) {
      [440, 554.37, 659.25, 880].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.12, i * 0.04, { reverb: 0.45 }));
    }
  }

  /** Tiếng thi triển phép thuật phân biệt rõ 7 hệ (dùng sample RPG_Essentials thật!) */
  magicCast(element = 'arcane') {
    if (element === 'fire') {
      const ok = this._playSample('fireBoom', { vol: 0.86, rate: 1.04, driven: true, reverb: 0.36 });
      this._subDrop(165, 36, 0.30, 0.34, 0.01, true);
      if (!ok) this._noiseSweep(0.34, 2400, 260, 'bandpass', 0.32, 0, 0.85, { driven: true, reverb: 0.48 });
    } else if (element === 'lightning') {
      const ok = this._playSample('thunder', { vol: 0.92, rate: 1.05, driven: true, reverb: 0.42 });
      this._click(0.34, 0, 5200);
      this._subDrop(145, 34, 0.26, 0.32, 0.04, true);
      if (!ok) {
        this._fmClang(1450, 3100, 2200, 0.16, 0.19, 0.005, { driven: true, reverb: 0.45 });
        this._noiseSweep(0.24, 2800, 220, 'bandpass', 0.24, 0.06, 1.3, { driven: true, reverb: 0.6 });
      }
    } else if (element === 'ice') {
      const ok = this._playSample('iceBoom', { vol: 0.88, rate: 1.02, reverb: 0.45 });
      this._playSample('glassBreak', { vol: 0.45, rate: 1.25, delaySec: 0.04, reverb: 0.4 });
      if (!ok) {
        [1318.5, 1760, 2093, 2637].forEach((f, i) => this._fmClang(f, f * 1.49, 480, 0.20, 0.12, i * 0.032, { reverb: 0.6 }));
      }
    } else if (element === 'nature' || element === 'heal') {
      const ok = this._playSample('heal', { vol: 0.82, rate: 1.0, reverb: 0.45 });
      if (!ok) {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.125, i * 0.04, { reverb: 0.55 }));
      }
    } else if (element === 'acid' || element === 'poison') {
      const ok = this._playSample('poison', { vol: 0.86, rate: 1.0, driven: true, reverb: 0.3 });
      if (!ok) this._noiseSweep(0.30, 3200, 750, 'bandpass', 0.26, 0, 2.8, { driven: true, reverb: 0.35 });
    } else if (element === 'music') {
      this._playSample('speedUp', { vol: 0.65, rate: 1.0, reverb: 0.45 });
      [293.66, 440, 587.33, 880, 1174.66].forEach((f, i) => {
        this.tone(f, 0.22, 'triangle', 0.10, i * 0.032, { reverb: 0.55 });
      });
    } else {
      const ok = this._playSample('teleport', { vol: 0.84, rate: 1.05, reverb: 0.48 });
      this._subDrop(155, 42, 0.22, 0.26, 0.03, true);
      if (!ok) this._sweep(220, 1380, 0.20, 'sawtooth', 0.14, 0, { driven: true, reverb: 0.48 });
    }
  }

  /** Tiếng đòn đánh chạm trúng mục tiêu */
  hitImpact(heavy = false) {
    const ok = this._playSample(heavy ? 'hitHeavy' : 'hitLight', { vol: heavy ? 0.90 : 0.80, rate: 1.0, driven: true, reverb: 0.24 });
    if (heavy) this._playSample('punchHeavy', { vol: 0.72, rate: 0.95, driven: true });
    this._subDrop(heavy ? 195 : 210, heavy ? 34 : 58, heavy ? 0.24 : 0.14, heavy ? 0.38 : 0.24, 0, true);
    if (!ok) {
      this._click(heavy ? 0.42 : 0.30, 0, heavy ? 2200 : 2800);
      this._noiseSweep(heavy ? 0.19 : 0.12, 2000, 320, 'bandpass', 0.24, 0, 1.0, { driven: true });
    }
  }

  /** Tiếng CHÍ MẠNG (CRIT!) cực uy lực: Đòn nặng + Sét nổ + Chuông kim loại! */
  critStrike() {
    this.hitImpact(true);
    const ok = this._playSample('thunder', { vol: 0.62, rate: 1.28, delaySec: 0.015, driven: true, reverb: 0.38 });
    this._playSample('bellHeavy', { vol: 0.52, rate: 1.45, delaySec: 0.02, reverb: 0.52 });
    this._subDrop(165, 28, 0.30, 0.42, 0.04, true);
    if (!ok) {
      this._fmClang(1568, 2352, 1100, 0.26, 0.18, 0.015, { reverb: 0.6 });
    }
  }

  /** Tiếng Linh Thuẫn / Khiên Thánh đỡ đòn (kim loại thật nảy vang!) */
  shieldBlock() {
    const ok = this._playSample('block', { vol: 0.88, rate: 1.0, driven: true, reverb: 0.42 });
    this._playSample('plateBlock', { vol: 0.72, rate: 1.08, delaySec: 0.01, reverb: 0.5 });
    if (!ok) {
      this._fmClang(740, 1184, 980, 0.32, 0.22, 0, { driven: true, reverb: 0.65 });
    }
  }

  /** Tiếng VỠ KHIÊN / PHÁ GIÁP (kính pha lê + sắt vỡ tan!) */
  shieldBreak() {
    const ok = this._playSample('glassBreak', { vol: 0.92, rate: 0.96, driven: true, reverb: 0.48 });
    this._playSample('metalHeavy', { vol: 0.65, rate: 1.25, delaySec: 0.02, driven: true, reverb: 0.42 });
    this._subDrop(175, 36, 0.26, 0.38, 0.01, true);
    if (!ok) {
      this._noiseSweep(0.26, 6200, 900, 'highpass', 0.30, 0, 1.0, { driven: true, reverb: 0.55 });
    }
  }

  /** Tiếng giải nhanh Quick Hit giòn tan */
  quickHit() {
    const ok = this._playSample('speedUp', { vol: 0.72, rate: 1.15, reverb: 0.35 });
    if (!ok) {
      this.tone(880, 0.09, 'triangle', 0.13, 0, { reverb: 0.35 });
      this.tone(1318.5, 0.12, 'triangle', 0.14, 0.045, { reverb: 0.42 });
    }
  }

  /** Tiếng Thú Cưng ra chiêu hỗ trợ (tiếng thú + tiếng cào thật!) */
  petSkill(species = 'cat') {
    this._playSample('claw', { vol: 0.76, rate: species === 'dog' ? 0.92 : 1.18, delaySec: 0.14, driven: true, reverb: 0.28 });
    if (species === 'dog') {
      this._sweep(360, 580, 0.075, 'sawtooth', 0.14, 0, { driven: true });
      this._sweep(560, 270, 0.075, 'triangle', 0.13, 0.055);
      this._sweep(420, 680, 0.09, 'sawtooth', 0.14, 0.12, { driven: true });
    } else {
      this._sweep(680, 1180, 0.11, 'triangle', 0.13, 0, { reverb: 0.25 });
      this._sweep(1180, 760, 0.13, 'sawtooth', 0.10, 0.095, { reverb: 0.25 });
    }
    this._subDrop(160, 48, 0.18, 0.24, 0.15, true);
  }

  /**
   * Tiếng KHAI TRIỂN LÃNH ĐỊA — TUYỆT KỸ 100% (Chiêng + Tụ lực thật + Nổ riêng từng Chức Vụ!)
   */
  domainUltimate(roleId = 'Mage') {
    // Pha 1 (0ms): Tụ năng lượng + Hồi chiêng cổ + Sub-Bass nén áp suất
    const okCharge = this._playSample('ultCharge', { vol: 0.90, rate: 0.98, reverb: 0.55 });
    this._playSample('bellHeavy', { vol: 0.85, rate: 0.72, driven: true, reverb: 0.75 });
    this._subDrop(135, 28, 0.60, 0.48, 0, true);
    if (!okCharge) {
      this._fmClang(196, 294, 520, 0.72, 0.24, 0, { driven: true, reverb: 0.85 });
      this._sweep(180, 1850, 0.39, 'sawtooth', 0.16, 0.04, { driven: true, reverb: 0.55 });
    }

    // Pha 2 (410ms): Đóng ấn nổ lớn + Bản sắc âm thanh riêng cho 10 Chức Vụ
    const t = 0.41;
    this._subDrop(210, 25, 0.55, 0.54, t, true);
    if (roleId === 'Ranger') {
      [0.41, 0.49, 0.57, 0.65].forEach((dt, i) => {
        this._playSample('arrowSlice', { vol: 0.82, rate: 1.05 + i * 0.1, delaySec: dt, driven: true, reverb: 0.3 });
      });
      this._playSample('wind', { vol: 0.85, rate: 1.0, delaySec: t, reverb: 0.4 });
    } else if (roleId === 'Assassin') {
      [0.41, 0.50, 0.60].forEach((dt, i) => {
        this._playSample('slash', { vol: 0.90, rate: 1.05 + i * 0.14, delaySec: dt, driven: true, reverb: 0.35 });
      });
      this._playSample('thunder', { vol: 0.65, rate: 1.25, delaySec: 0.54, driven: true, reverb: 0.4 });
    } else if (roleId === 'Blacksmith' || roleId === 'Paladin' || roleId === 'Farmer' || roleId === 'Trapper') {
      this._playSample('earthSlam', { vol: 0.95, rate: 0.88, delaySec: t, driven: true, reverb: 0.55 });
      this._playSample('metalHeavy', { vol: 0.85, rate: 0.82, delaySec: t + 0.04, driven: true, reverb: 0.6 });
    } else if (roleId === 'Alchemist') {
      this._playSample('poison', { vol: 0.94, rate: 0.9, delaySec: t, driven: true, reverb: 0.48 });
      this._playSample('fireBoom', { vol: 0.72, rate: 0.95, delaySec: t + 0.04, driven: true, reverb: 0.45 });
    } else if (roleId === 'Gundam') {
      // Gundam Newtype Overdrive: Đao Beam kép + Pháo Beam Plasma nổ rền!
      this._playSample('slash', { vol: 0.92, rate: 1.18, delaySec: t, driven: true, reverb: 0.42 });
      this._playSample('thunder', { vol: 0.88, rate: 1.15, delaySec: t + 0.06, driven: true, reverb: 0.52 });
      this._playSample('fireBoom', { vol: 0.94, rate: 0.86, delaySec: t + 0.12, driven: true, reverb: 0.58 });
    } else if (roleId === 'Cleric' || roleId === 'Bard') {
      this._playSample('revive', { vol: 0.92, rate: 1.0, delaySec: t, reverb: 0.65 });
      this._playSample('heal', { vol: 0.75, rate: 1.08, delaySec: t + 0.08, reverb: 0.6 });
    } else {
      // Mage: Họa Quyển Thủy Mặc / Thiên Thạch Ngũ Hành
      this._playSample('fireBoom', { vol: 0.92, rate: 0.88, delaySec: t, driven: true, reverb: 0.58 });
      this._playSample('thunder', { vol: 0.85, rate: 1.0, delaySec: t + 0.07, driven: true, reverb: 0.58 });
      this._playSample('iceBoom', { vol: 0.72, rate: 1.1, delaySec: t + 0.14, reverb: 0.55 });
    }
  }

  /** Tiếng Quái ra đòn */
  monsterAttack(isRanged = false, isBoss = false) {
    if (isRanged) {
      const ok = this._playSample('claw', { vol: isBoss ? 0.85 : 0.65, rate: isBoss ? 0.72 : 1.05, driven: true, reverb: 0.35 });
      if (!ok) this._sweep(isBoss ? 520 : 820, 140, 0.20, 'sawtooth', 0.16, 0, { driven: true });
    } else {
      const ok = this._playSample('bite', { vol: isBoss ? 0.90 : 0.76, rate: isBoss ? 0.75 : 1.0, driven: true, reverb: 0.28 });
      if (!ok) this._sweep(260, 75, 0.16, 'sawtooth', 0.16, 0, { driven: true });
    }
    if (isBoss) this._subDrop(130, 32, 0.32, 0.42, 0, true);
  }

  /** Tiếng Quái bị hạ gục + rơi vàng leng keng */
  monsterDeath() {
    const ok = this._playSample('enemyDeath', { vol: 0.82, rate: 1.0, driven: true, reverb: 0.35 });
    this._playSample('coins', { vol: 0.68, rate: 1.08, delaySec: 0.12, reverb: 0.32 });
    this._subDrop(185, 42, 0.20, 0.26, 0, true);
    if (!ok) {
      this._sweep(420, 72, 0.22, 'sawtooth', 0.14, 0, { driven: true, reverb: 0.35 });
      this.tone(1567.98, 0.14, 'sine', 0.12, 0.16, { reverb: 0.5 });
    }
  }

  /** Tiếng chuyển đợt quái mới */
  waveTransition() {
    const ok = this._playSample('encounter', { vol: 0.80, rate: 1.0, reverb: 0.45 });
    if (!ok) {
      [293.66, 369.99, 440, 587.33].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.13, i * 0.068, { reverb: 0.52 }));
    }
  }

  attack() { this.slash(false); }

  /** Tiếng Hero bị trúng đòn */
  hurt() {
    const ok = this._playSample('playerHurt', { vol: 0.88, rate: 1.0, driven: true, reverb: 0.28 });
    this._playSample('punchHeavy', { vol: 0.72, rate: 0.88, driven: true });
    this._subDrop(150, 34, 0.24, 0.36, 0, true);
    if (!ok) {
      this._sweep(220, 52, 0.22, 'sawtooth', 0.20, 0, { driven: true, reverb: 0.32 });
    }
  }

  /** Nhạc khải hoàn Chiến Thắng */
  victory() {
    this._playSample('revive', { vol: 0.58, rate: 1.05, reverb: 0.5 });
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const dur = i === 3 ? 0.46 : 0.15;
      this.tone(f, dur, 'triangle', 0.15, i * 0.105, { reverb: 0.55 });
      this.tone(f * 0.5, dur, 'sawtooth', 0.075, i * 0.105, { reverb: 0.45 });
    });
    this.tone(1318.5, 0.44, 'sine', 0.12, 0.33, { reverb: 0.6 });
  }

  /** Nhạc Thất Bại trầm buồn */
  defeat() {
    const notes = [329.63, 293.66, 261.63, 196.0];
    notes.forEach((f, i) => {
      const dur = i === 3 ? 0.52 : 0.20;
      this.tone(f, dur, 'sawtooth', 0.11, i * 0.145, { reverb: 0.55 });
      this.tone(f * 0.5, dur, 'sine', 0.12, i * 0.145, { reverb: 0.5 });
    });
  }

  /** Tạo buffer pink-noise 4 giây chạy lặp mượt mà cho tiếng mưa & gió tự nhiên */
  _getPinkNoiseBuffer(ctx) {
    if (this._pinkBuf && this._pinkBuf.sampleRate === ctx.sampleRate) return this._pinkBuf;
    const len = Math.floor(ctx.sampleRate * 4.0);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
      // Làm mượt điểm nối đầu-cuối (crossfade 60ms) để lặp vô tận 0 tiếng khấc!
      const fade = Math.min(2400, Math.floor(len * 0.02));
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        data[len - fade + i] = data[len - fade + i] * (1 - t) + data[i] * t;
      }
    }
    this._pinkBuf = buf;
    return buf;
  }

  /** Dựng bộ tạo tiếng Mưa + Gió chạy nền liên tục (chỉ khởi tạo khi AudioContext đã mở sau click) */
  _ensureAmbientGraph() {
    if (!this._enabled || !this.ctx || this.ctx.state !== 'running') return null;
    if (this._amb) return this._amb;
    const ctx = this.ctx;
    const pink = this._getPinkNoiseBuffer(ctx);

    // 1. Kênh Mưa (Rain / Storm): Highpass loại ù + Lowpass biến thiên (ngoài trời sắc / trong nhà ấm trầm!)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = pink;
    rainSrc.loop = true;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.setValueAtTime(320, ctx.currentTime);
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.setValueAtTime(2400, ctx.currentTime);
    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    rainSrc.connect(rainHp);
    rainHp.connect(rainLp);
    rainLp.connect(rainGain);
    this._route(rainGain, { reverb: 0.16 });
    rainSrc.start();

    // 2. Kênh Gió (Wind / Breeze / Magic Cavern): Bandpass resonant + LFO thổi dập dìu tự nhiên
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pink;
    windSrc.loop = true;
    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.setValueAtTime(360, ctx.currentTime);
    windBp.Q.setValueAtTime(2.6, ctx.currentTime);
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.16, ctx.currentTime);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(110, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(windBp.frequency);
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    windSrc.connect(windBp);
    windBp.connect(windGain);
    this._route(windGain, { reverb: 0.28 });
    windSrc.start();
    lfo.start();

    this._amb = { rainLp, rainGain, windBp, windGain };
    return this._amb;
  }

  /** Tiếng sấm rền tự nhiên đồng bộ chớp sáng trên màn hình khi trời Giông Bão! */
  thunderStrike(muffled = false) {
    if (!this._enabled || !this.ctx || this.ctx.state !== 'running') return;
    const volScale = muffled ? 0.42 : 0.78;
    const ok = this._playSample('thunder', { vol: volScale, rate: muffled ? 0.56 : 0.66, jitter: 0.08, delaySec: 0.08, driven: !muffled, reverb: 0.72 });
    this._subDrop(muffled ? 78 : 96, 24, 0.95, muffled ? 0.24 : 0.42, 0.06, !muffled);
    if (!ok) {
      this._noiseSweep(0.95, muffled ? 420 : 1200, 95, 'lowpass', muffled ? 0.16 : 0.30, 0.08, 0.9, { reverb: 0.7 });
    }
  }

  /** Tiếng chim hót êm dịu ban ngày trời nắng đẹp (phong cách Stardew Valley) */
  _birdChirp() {
    const base = 2150 + Math.random() * 850;
    this._sweep(base, base * 1.24, 0.075, 'sine', 0.028, 0, { reverb: 0.35 });
    this._sweep(base * 1.18, base * 0.94, 0.085, 'sine', 0.025, 0.095, { reverb: 0.35 });
    if (Math.random() < 0.55) {
      this._sweep(base * 1.05, base * 1.32, 0.07, 'sine', 0.024, 0.21, { reverb: 0.35 });
    }
  }

  /** Tiếng dế kêu nhịp nhàng vào ban đêm ngoài trời */
  _cricketChirp() {
    const f = 4150 + Math.random() * 320;
    for (let i = 0; i < 3; i++) {
      this.tone(f, 0.032, 'sine', 0.017, i * 0.052, { reverb: 0.25 });
    }
  }

  /** Tiếng lửa bập bùng nhẹ ở bệ đá Đền Cổ Ma Thuật */
  _fireCrackle() {
    this._click(0.055, 0, 2600 + Math.random() * 1800);
    if (Math.random() < 0.4) this._click(0.04, 0.06, 3600);
  }

  /**
   * Đồng bộ âm thanh Thời Tiết & Ngày/Đêm mượt mà 60fps:
   *  - Mưa / Giông bão tự fade theo worldEnv.weatherMix
   *  - Bước vào Nhà Chính -> tiếng mưa lập tức trầm ấm như nghe qua mái gỗ!
   *  - Giông sét chớp -> tự đánh tiếng Sấm rền đúng khoảnh khắc!
   *  - Ban ngày Nắng -> chim hót; Ban đêm -> dế kêu; Đền Cổ -> gió hang + lửa bập bùng!
   */
  updateWeatherAmbience(worldEnv, { inHouse = false, inMagic = false, nowMs = 0 } = {}) {
    if (!this._enabled || !worldEnv) {
      this.stopWeatherAmbience();
      return;
    }
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = nowMs || (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const amb = this._ensureAmbientGraph();
    if (!amb) return;

    // 1. Sấm rền tức thời khi chớp sáng Giông Bão nổ lên (edge trigger, cooldown >= 3.4s)
    if ((worldEnv.lightningAlpha || 0) > 0.45 && now - this._lastThunderMs > 3400 && !inMagic) {
      this._lastThunderMs = now;
      this.thunderStrike(inHouse);
    }

    // Throttle cập nhật mượt ~140ms/lần để tiết kiệm tối đa CPU
    if (now - this._lastAmbUpdateMs < 140) return;
    this._lastAmbUpdateMs = now;

    const mix = worldEnv.weatherMix || {
      sunny: worldEnv.weather === 'sunny' ? 1 : 0,
      cloudy: worldEnv.weather === 'cloudy' ? 1 : 0,
      rain: worldEnv.weather === 'rain' ? 1 : 0,
      storm: worldEnv.weather === 'storm' ? 1 : 0,
    };
    const rainW = Math.max(0, Math.min(1, mix.rain || 0));
    const stormW = Math.max(0, Math.min(1, mix.storm || 0));
    const cloudyW = Math.max(0, Math.min(1, mix.cloudy || 0));
    const sunnyW = Math.max(0, Math.min(1, mix.sunny || 0));

    let targetRainVol = rainW * 0.17 + stormW * 0.28;
    let targetRainLp = 2100 + stormW * 1100;
    let targetWindVol = cloudyW * 0.085 + rainW * 0.07 + stormW * 0.18 + sunnyW * 0.025;
    let targetWindFreq = 320 + stormW * 170;

    if (inHouse) {
      // Trong nhà gỗ: mưa & gió trầm ấm, dịu nhẹ như nghe qua cửa sổ!
      targetRainVol *= 0.42;
      targetRainLp = 580 + stormW * 180;
      targetWindVol *= 0.30;
      targetWindFreq = 220;
    } else if (inMagic) {
      // Đền Cổ Ma Thuật: gió hang sâu thẳm, hầu như không có tiếng mưa ngoài trời
      targetRainVol *= 0.15;
      targetRainLp = 480;
      targetWindVol = 0.10;
      targetWindFreq = 210;
    }

    const t = this.ctx.currentTime;
    amb.rainGain.gain.setTargetAtTime(Math.max(0.0001, targetRainVol), t, 0.38);
    amb.rainLp.frequency.setTargetAtTime(targetRainLp, t, 0.38);
    amb.windGain.gain.setTargetAtTime(Math.max(0.0001, targetWindVol), t, 0.42);
    amb.windBp.frequency.setTargetAtTime(targetWindFreq, t, 0.42);

    // 2. Âm thanh thiên nhiên ngẫu nhiên (Chim ban ngày nắng / Dế ban đêm / Lửa bập bùng Đền Cổ)
    const mins = worldEnv.minutes ?? 540;
    const isDay = mins >= 360 && mins < 1050; // 06:00 -> 17:30
    const isNight = mins >= 1140 || mins < 310; // 19:00 -> 05:10

    if (!inHouse && !inMagic) {
      if (isDay && sunnyW > 0.55 && rainW < 0.2 && stormW < 0.2) {
        if (this._nextBirdMs === 0) this._nextBirdMs = now + 2200 + Math.random() * 2500;
        else if (now >= this._nextBirdMs) {
          this._nextBirdMs = now + 4800 + Math.random() * 5200;
          this._birdChirp();
        }
      }
      if (isNight && stormW < 0.45 && rainW < 0.55) {
        if (this._nextCricketMs === 0) this._nextCricketMs = now + 1800 + Math.random() * 2000;
        else if (now >= this._nextCricketMs) {
          this._nextCricketMs = now + 2800 + Math.random() * 3400;
          this._cricketChirp();
        }
      }
    } else if (inMagic) {
      if (now >= this._nextCrackleMs) {
        this._nextCrackleMs = now + 900 + Math.random() * 1400;
        this._fireCrackle();
      }
    }
  }

  /** Tắt êm toàn bộ âm thanh nền Thời Tiết (khi vào Hang Chiến Đấu hoặc bấm [M] tắt tiếng) */
  stopWeatherAmbience() {
    if (!this._amb || !this.ctx) return;
    const t = this.ctx.currentTime;
    this._amb.rainGain.gain.setTargetAtTime(0.0001, t, 0.22);
    this._amb.windGain.gain.setTargetAtTime(0.0001, t, 0.22);
  }

  speakEnglish(word) {
    if (!this.enabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    u.rate = 0.92;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }
}

export const soundFx = new SoundFxEngine();
