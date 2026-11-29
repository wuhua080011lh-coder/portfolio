/**
 * MusicEngine —— 程序化原创配乐引擎（WebAudio 实时合成，无音频文件）
 *
 * 设计说明（第一性原理）：
 * - 配乐 = 按时间组织的音符事件流 + 音色。全部用 OscillatorNode 实时合成，
 *   循环天然无缝、渐强可参数化、零加载零版权风险。
 * - 风格提取（非复制）：《星际穿越》式配器特征 = 管风琴谐波叠加（8'+4'+2' 音栓近似）
 *   + ostinato 固定音型 + 长混响 + 不谐和摩擦音。音符进行为原创。
 * - 双场景共享一个 lookahead 调度框架（25ms 轮询 + 0.12s 前瞻），
 *   场景切换 = 等功率（sin/cos）交叉淡入淡出，中点无音量塌陷。
 *
 * 场景一 menu「星尘低语」：D 多利亚，60BPM，舒缓神秘 + 低频失谐 drone 的不安。
 * 场景二 game「曲率引擎」：D 弗里几亚，132BPM，三全音 ostinato + 低频脉冲 + 渐强张力。
 */

// MIDI 音符号 → 频率（A4=69=440Hz）
function midiFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
}

// ==================== 原创乐谱数据 ====================

// 菜单场景：D 多利亚。每和弦 4 小节（60BPM 下 16s），4 和弦循环 = 64s 大循环
const MENU_SCORE = {
    bpm: 60,
    chordsPerLoop: 4,
    barsPerChord: 4,
    chords: [
        [50, 57, 60, 64],   // Dm9:  D3 A3 C4 E4
        [46, 50, 53, 57],   // Bbmaj7: Bb2 D3 F3 A3
        [53, 57, 60, 64],   // Fmaj9: F3 A3 C4 E4
        [45, 52, 57, 62]    // Asus4: A2 E3 A3 D4（悬挂，未解决 -> 悬念）
    ],
    rootMidi: 38,           // D2 持续 drone
    bellNotes: [74, 76, 79, 81, 86], // D5 E5 G5 A5 D6（五声，辽阔）
    shimmerNotes: [88, 89]  // E6 F6 小二度摩擦（不安）
};

// 游戏场景：D 弗里几亚。每和弦 2 小节（132BPM 下 ~3.6s），4 和弦循环
const GAME_SCORE = {
    bpm: 132,
    chordsPerLoop: 4,
    barsPerChord: 2,
    chords: [
        [50, 53, 57],       // Dm:    D3 F3 A3
        [50, 51, 57],       // Dm(b9): D3 Eb3 A3（Eb 对 D 小二度摩擦）
        [46, 50, 53],       // Bb:    Bb2 D3 F3
        [45, 49, 52, 58]    // A(b9): A2 C#3 E3 Bb3（属功能 + b9 张力）
    ],
    bassRoots: [38, 38, 34, 33],        // D2 D2 Bb1 A1
    ostinato: [62, 65, 68, 69],         // D4 F4 Ab4 A4（D->Ab 三全音，压迫感核心）
    stabChord: [62, 65, 69],            // D4 F4 A4 刺音
    dissonantCluster: [74, 75, 80]      // D5 Eb5 Ab5 高强度时的不谐和簇
};

// Boss 战场景「灭世狂想」：A 和声小调转 A 弗里几亚，150BPM。
// 与 game 场景同框架但全面加密：16 分 ostinato 常开、双八度贝斯、
// 属七刺音 + 持续不谐和簇、每循环强制 riser，张力恒定拉满。
const BOSS_SCORE = {
    bpm: 150,
    chordsPerLoop: 4,
    barsPerChord: 1,
    chords: [
        [45, 52, 57],       // Am:  A2 E3 A3
        [45, 51, 56],       // Ab 半音下移（惊悚和声）: A2 Ab3 Ab3
        [41, 48, 53],       // F:   F2 C3 F3
        [45, 49, 52, 56]    // E7(b9): A2 G#3 B3 Ab3（属功能暴力解决回 Am）
    ],
    bassRoots: [33, 32, 29, 28],        // A1 Ab1 F1 E1（半音下行压迫链）
    ostinato: [69, 72, 76, 72],         // A4 C5 E5 C5（小三+大三轮廓，疯狂感）
    stabChord: [69, 73, 76],            // A4 C#5 E5（大临时离调，亮一下更狠）
    dissonantCluster: [81, 82, 87]      // A5 Bb5 Eb5 高压簇
};

class MusicEngine {
    /**
     * @param {AudioContext} ctx 共享 GameEngine 的 AudioContext
     * @param {AudioNode} destination 音乐总线挂接点（通常直连 destination，
     *        音乐与音效走相互独立的增益总线，音量可分别调节）
     */
    constructor(ctx, destination) {
        this.ctx = ctx;

        // 音乐总线：音乐音量 × 总静音 的统一落点
        this.bus = ctx.createGain();
        this.bus.gain.value = 0;
        this.bus.connect(destination);

        // 长混响（程序化脉冲响应，太空辽阔感的关键）
        this.reverb = ctx.createConvolver();
        this.reverb.buffer = this.createImpulseResponse(3.2, 2.6);
        this.reverbGain = ctx.createGain();
        this.reverbGain.gain.value = 0.55;
        this.reverb.connect(this.reverbGain);
        this.reverbGain.connect(this.bus);

        this.currentSceneName = null;
        this.scenes = {};          // name -> scene runtime object
        this.intensity = 0;        // 0..1 游戏张力（驱动渐强/织体加密）
        this.intensityGainNode = null;
        this.suspended = false;    // 音量 0 / 静音时挂起调度（省 CPU）
        this.masterLevel = 0;      // 当前总线目标电平
        this.pendingStopTimer = null;

        // 调度参数
        this.lookaheadMs = 25;
        this.scheduleAheadTime = 0.12;
    }

    // ==================== 公共 API ====================

    /** 切换场景（幂等）。交叉淡化 ~2.5s，真等功率（sin/cos）曲线，中点无能量塌陷。 */
    playScene(name) {
        if (this.currentSceneName === name) return;
        const now = this.ctx.currentTime;
        const fadeTime = 2.5;

        const next = this.getScene(name);
        const prev = this.currentSceneName ? this.scenes[this.currentSceneName] : null;

        // 取消上一次未完成的"停旧调度器"任务（快速来回切换场景时防误停）
        if (this.pendingStopTimer) {
            clearTimeout(this.pendingStopTimer);
            this.pendingStopTimer = null;
        }

        // 等功率淡化：新场景 sin(0→π/2) 淡入，旧场景 cos(0→π/2) 淡出。
        // 中点 sin²(π/4)+cos²(π/4)=1，响度无塌陷（线性淡化在中点会 -3dB）。
        const N = 32;
        const curveIn = new Float32Array(N);
        const curveOut = new Float32Array(N);
        for (let i = 0; i < N; i++) {
            const x = (i / (N - 1)) * (Math.PI / 2);
            curveIn[i] = Math.sin(x);
            curveOut[i] = Math.cos(x);
        }

        next.gain.gain.cancelScheduledValues(now);
        next.gain.gain.setValueAtTime(next.gain.gain.value, now);
        next.gain.gain.setValueCurveAtTime(curveIn, now, fadeTime);
        this.startScheduler(next);

        if (prev) {
            prev.gain.gain.cancelScheduledValues(now);
            prev.gain.gain.setValueAtTime(prev.gain.gain.value, now);
            prev.gain.gain.setValueCurveAtTime(curveOut, now, fadeTime);
            this.pendingStopTimer = setTimeout(() => {
                this.stopScheduler(prev);
                this.pendingStopTimer = null;
            }, (fadeTime + 0.2) * 1000);
        }

        this.currentSceneName = name;
    }

    /** 游戏张力 0..1：驱动游戏场景的渐强、ostinato 加密、不谐和簇进入。 */
    setIntensity(x) {
        this.intensity = Math.max(0, Math.min(1, x));
    }

    /** 总线电平（音乐音量 × 静音）。0 时挂起调度省 CPU，恢复时无缝重启。 */
    setMasterLevel(level) {
        const clamped = Math.max(0, Math.min(1, level));
        this.masterLevel = clamped;
        const now = this.ctx.currentTime;
        this.bus.gain.cancelScheduledValues(now);
        this.bus.gain.setValueAtTime(this.bus.gain.value, now);
        this.bus.gain.linearRampToValueAtTime(clamped, now + 0.15);

        if (clamped <= 0 && !this.suspended) {
            this.suspended = true;
            Object.values(this.scenes).forEach(s => this.stopScheduler(s));
        } else if (clamped > 0 && this.suspended) {
            this.suspended = false;
            if (this.currentSceneName) {
                this.startScheduler(this.scenes[this.currentSceneName]);
            }
        }
    }

    /** 释放全部资源（页面卸载时调用）。 */
    dispose() {
        if (this.pendingStopTimer) clearTimeout(this.pendingStopTimer);
        Object.values(this.scenes).forEach(s => this.stopScheduler(s));
        try { this.bus.disconnect(); } catch (e) {}
    }

    // ==================== 场景运行时装配 ====================

    getScene(name) {
        if (this.scenes[name]) return this.scenes[name];

        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        gain.connect(this.bus);

        const score = name === 'game' ? GAME_SCORE : name === 'boss' ? BOSS_SCORE : MENU_SCORE;
        const scene = {
            name: name,
            score: score,
            gain: gain,
            timerID: null,
            step: 0,
            nextNoteTime: 0,
            stepDuration: 60 / score.bpm / 4  // 16 分音符步长
        };
        this.scenes[name] = scene;
        return scene;
    }

    startScheduler(scene) {
        if (scene.timerID || this.suspended) return;
        scene.step = 0;
        scene.nextNoteTime = this.ctx.currentTime + 0.08;
        scene.timerID = setInterval(() => this.schedulerTick(scene), this.lookaheadMs);
    }

    stopScheduler(scene) {
        if (scene.timerID) {
            clearInterval(scene.timerID);
            scene.timerID = null;
        }
    }

    schedulerTick(scene) {
        // 挂起/总线 silent 时不排新音符
        if (this.suspended) return;
        while (scene.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
            this.scheduleStep(scene, scene.step, scene.nextNoteTime);
            scene.nextNoteTime += scene.stepDuration;
            scene.step++;
        }
    }

    // ==================== 谱面调度（16 分音符网格） ====================

    scheduleStep(scene, step, t) {
        if (scene.name === 'menu') this.scheduleMenuStep(scene, step, t);
        else if (scene.name === 'boss') this.scheduleBossStep(scene, step, t);
        else this.scheduleGameStep(scene, step, t);
    }

    // ---------- 菜单「星尘低语」 ----------
    scheduleMenuStep(scene, step, t) {
        const score = scene.score;
        const stepsPerBar = 16;
        const stepsPerChord = stepsPerBar * score.barsPerChord; // 64 步
        const loopSteps = stepsPerChord * score.chordsPerLoop;  // 256 步
        const s = step % loopSteps;
        const chordIdx = Math.floor(s / stepsPerChord);

        // 层1 管风琴长音垫：每和弦起始，跨 4 小节，慢起音
        if (s % stepsPerChord === 0) {
            const chord = score.chords[chordIdx];
            const dur = stepsPerChord * scene.stepDuration;
            chord.forEach((m, i) => {
                this.playOrgan(midiFreq(m), t, dur * 1.05, 0.05 + 0.012 * i, scene.gain, {
                    attack: dur * 0.25, release: dur * 0.3, reverbSend: 0.7
                });
            });
        }

        // 层2 低频 drone：D2 双振荡微失谐 -> 拍频 ~0.5Hz（不安的物理来源）
        if (s === 0) {
            const dur = loopSteps * scene.stepDuration;
            const f = midiFreq(score.rootMidi);
            this.playTone(f, t, dur, 0.10, scene.gain, { type: 'sine', attack: 3, release: 3, detune: -4 });
            this.playTone(f, t, dur, 0.10, scene.gain, { type: 'sine', attack: 3, release: 3, detune: 4 });
        }

        // 层3 稀疏钟声：每小节最多 1 个，25% 概率，五声高音 + 长混响（辽阔感）
        if (s % stepsPerBar === 0 && Math.random() < 0.25) {
            const m = score.bellNotes[Math.floor(Math.random() * score.bellNotes.length)];
            this.playBell(midiFreq(m), t, 0.045, scene.gain);
        }

        // 层4 高音摩擦簇：每循环末尾（第 4 和弦最后一小节），E6/F6 小二度
        if (s === loopSteps - stepsPerBar) {
            score.shimmerNotes.forEach(m => {
                this.playTone(midiFreq(m), t, 3.5, 0.016, scene.gain, {
                    type: 'sine', attack: 1.6, release: 1.8, reverbSend: 0.9
                });
            });
        }
    }

    // ---------- 游戏「曲率引擎」 ----------
    scheduleGameStep(scene, step, t) {
        const score = scene.score;
        const stepsPerBar = 16;
        const stepsPerChord = stepsPerBar * score.barsPerChord; // 32 步
        const loopSteps = stepsPerChord * score.chordsPerLoop;  // 128 步
        const s = step % loopSteps;
        const chordIdx = Math.floor(s / stepsPerChord);
        const stepInBar = s % stepsPerBar;
        const I = this.intensity;

        // 层1 低频脉冲贝斯：8 分音符锯齿，低通截止随强度开（低频推进感）
        if (stepInBar % 2 === 0) {
            const f = midiFreq(score.bassRoots[chordIdx]);
            this.playTone(f, t, scene.stepDuration * 1.8, 0.16 + 0.10 * I, scene.gain, {
                type: 'sawtooth', attack: 0.004, release: 0.08,
                filterFreq: 220 + 900 * I
            });
        }

        // 层2 ostinato 固定音型：强度 <0.4 时 8 分音符，>=0.4 升级 16 分（加密=渐强手段）
        const ostinatoDivision = I >= 0.4 ? 1 : 2;
        if (stepInBar % ostinatoDivision === 0) {
            const seq = score.ostinato;
            const m = seq[(step >> (ostinatoDivision === 1 ? 0 : 1)) % seq.length];
            this.playTone(midiFreq(m), t, scene.stepDuration * ostinatoDivision * 0.9,
                0.05 + 0.05 * I, scene.gain, {
                    type: 'square', attack: 0.003, release: 0.05,
                    filterFreq: 1200 + 2200 * I, reverbSend: 0.25
                });
        }

        // 层3 管风琴刺音：2、4 拍，强度越高越响（节奏压迫）
        if (stepInBar === 4 || stepInBar === 12) {
            score.stabChord.forEach((m, i) => {
                this.playOrgan(midiFreq(m), t, scene.stepDuration * 3, 0.028 + 0.030 * I + 0.006 * i,
                    scene.gain, { attack: 0.01, release: 0.12, reverbSend: 0.4 });
            });
        }

        // 层4 和弦垫（强度 >0.25 才进入）：每和弦起始
        if (I > 0.25 && s % stepsPerChord === 0) {
            const chord = score.chords[chordIdx];
            const dur = stepsPerChord * scene.stepDuration;
            chord.forEach((m, i) => {
                this.playOrgan(midiFreq(m), t, dur * 1.02, (0.020 + 0.006 * i) * (0.5 + I),
                    scene.gain, { attack: dur * 0.3, release: dur * 0.25, reverbSend: 0.6 });
            });
        }

        // 层5 riser：每循环末尾 1 小节，噪声带通扫频上升（渐强推进）
        if (s === loopSteps - stepsPerBar) {
            this.playRiser(t, stepsPerBar * scene.stepDuration, 0.05 + 0.06 * I, scene.gain);
        }

        // 层6 不谐和簇（强度 >0.7，Boss 战级张力）：每和弦第 3 拍
        if (I > 0.7 && stepInBar === 8) {
            score.dissonantCluster.forEach(m => {
                this.playTone(midiFreq(m), t, scene.stepDuration * 6, 0.020, scene.gain, {
                    type: 'sawtooth', attack: 0.3, release: 0.4,
                    filterFreq: 3200, reverbSend: 0.7
                });
            });
        }
    }

    // ---------- Boss 战「灭世狂想」 ----------
    // 张力恒定 1.0：16 分 ostinato 常开、双八度贝斯、持续不谐和簇、每循环强制 riser
    scheduleBossStep(scene, step, t) {
        const score = scene.score;
        const stepsPerBar = 16;
        const stepsPerChord = stepsPerBar * score.barsPerChord; // 16 步
        const loopSteps = stepsPerChord * score.chordsPerLoop;  // 64 步
        const s = step % loopSteps;
        const chordIdx = Math.floor(s / stepsPerChord);
        const stepInBar = s % stepsPerBar;

        // 层1 双八度锯齿贝斯：每 8 分音符，恒定高压
        if (stepInBar % 2 === 0) {
            const f = midiFreq(score.bassRoots[chordIdx]);
            this.playTone(f, t, scene.stepDuration * 1.6, 0.22, scene.gain, {
                type: 'sawtooth', attack: 0.003, release: 0.06, filterFreq: 1300
            });
            this.playTone(f * 2, t, scene.stepDuration * 1.4, 0.10, scene.gain, {
                type: 'sawtooth', attack: 0.003, release: 0.05, filterFreq: 1800
            });
        }

        // 层2 16 分 ostinato 常开（持续疯狂推进）
        {
            const m = score.ostinato[step % score.ostinato.length];
            this.playTone(midiFreq(m), t, scene.stepDuration * 0.85, 0.055, scene.gain, {
                type: 'square', attack: 0.002, release: 0.04,
                filterFreq: 2400, reverbSend: 0.2
            });
        }

        // 层3 属七刺音：每拍 2、4，Boss 战恒定强度
        if (stepInBar === 4 || stepInBar === 12) {
            score.stabChord.forEach((m, i) => {
                this.playOrgan(midiFreq(m), t, scene.stepDuration * 2.5, 0.040 + 0.007 * i,
                    scene.gain, { attack: 0.008, release: 0.10, reverbSend: 0.4 });
            });
        }

        // 层4 和弦垫：每和弦起始（和声骨架）
        if (s % stepsPerChord === 0) {
            const chord = score.chords[chordIdx];
            const dur = stepsPerChord * scene.stepDuration;
            chord.forEach((m, i) => {
                this.playOrgan(midiFreq(m), t, dur * 1.02, 0.024 + 0.006 * i,
                    scene.gain, { attack: dur * 0.25, release: dur * 0.3, reverbSend: 0.65 });
            });
        }

        // 层5 不谐和簇：每和弦第 3 拍（恒定 0.9 强度以上）
        if (stepInBar === 8) {
            score.dissonantCluster.forEach(m => {
                this.playTone(midiFreq(m), t, scene.stepDuration * 5, 0.022, scene.gain, {
                    type: 'sawtooth', attack: 0.25, release: 0.35,
                    filterFreq: 3400, reverbSend: 0.75
                });
            });
        }

        // 层6 riser：每循环最后半小节（循环咬合的推进感）
        if (s === loopSteps - Math.floor(stepsPerBar / 2)) {
            this.playRiser(t, (stepsPerBar / 2) * scene.stepDuration, 0.10, scene.gain);
        }
    }

    // ==================== 音色合成原语 ====================

    /** 管风琴：基频 + 8ve(0.5) + 2.5x 泛音(0.3)，近似 8'+4'+2' 音栓 */
    playOrgan(freq, t, dur, vol, dest, opts = {}) {
        const partials = [[1, 1], [2, 0.5], [3, 0.3]];
        partials.forEach(([mult, amp]) => {
            this.playTone(freq * mult, t, dur, vol * amp, dest, {
                type: 'sine',
                attack: opts.attack || 0.05,
                release: opts.release || 0.2,
                reverbSend: opts.reverbSend || 0
            });
        });
    }

    /** 钟声：基频 + 非谐泛音 2.76x（金属感），快速衰减 */
    playBell(freq, t, vol, dest) {
        this.playTone(freq, t, 2.8, vol, dest, { type: 'sine', attack: 0.002, release: 2.4, reverbSend: 1.0 });
        this.playTone(freq * 2.76, t, 1.6, vol * 0.25, dest, { type: 'sine', attack: 0.002, release: 1.4, reverbSend: 1.0 });
    }

    /** riser：循环噪声 buffer + 带通扫频上升 */
    playRiser(t, dur, vol, dest) {
        try {
            const ctx = this.ctx;
            if (!this.noiseBuffer) {
                const len = ctx.sampleRate * 2;
                this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
                const data = this.noiseBuffer.getChannelData(0);
                for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
            }
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer;
            src.loop = true;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = 6;
            bp.frequency.setValueAtTime(300, t);
            bp.frequency.exponentialRampToValueAtTime(3800, t + dur);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.85);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.05);
            src.connect(bp); bp.connect(g); g.connect(dest);
            src.start(t); src.stop(t + dur * 1.1);
        } catch (e) {}
    }

    /**
     * 基础音符原语：osc -> (filter) -> gain(包络) -> dest，可选混响发送。
     * 所有 osc 都有确定的 stop 时间，无句柄泄漏。
     */
    playTone(freq, t, dur, vol, dest, opts = {}) {
        try {
            const ctx = this.ctx;
            const attack = opts.attack || 0.01;
            const release = Math.min(opts.release || 0.1, dur * 0.9);

            const osc = ctx.createOscillator();
            osc.type = opts.type || 'sine';
            osc.frequency.setValueAtTime(freq, t);
            if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);

            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(Math.max(vol, 0.0002), t + attack);
            g.gain.setValueAtTime(Math.max(vol, 0.0002), t + Math.max(dur - release, attack));
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

            let head = osc;
            if (opts.filterFreq) {
                const lp = ctx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(opts.filterFreq, t);
                osc.connect(lp);
                head = lp;
            }

            head.connect(g);
            g.connect(dest);
            if (opts.reverbSend) {
                const send = ctx.createGain();
                send.gain.value = opts.reverbSend;
                g.connect(send);
                send.connect(this.reverb);
            }

            osc.start(t);
            osc.stop(t + dur + 0.05);
        } catch (e) {}
    }

    /** 程序化混响脉冲响应：双声道指数衰减噪声 */
    createImpulseResponse(seconds, decay) {
        const rate = this.ctx.sampleRate;
        const len = Math.floor(rate * seconds);
        const buf = this.ctx.createBuffer(2, len, rate);
        for (let ch = 0; ch < 2; ch++) {
            const data = buf.getChannelData(ch);
            for (let i = 0; i < len; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
            }
        }
        return buf;
    }
}
