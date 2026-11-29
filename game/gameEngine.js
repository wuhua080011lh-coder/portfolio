class GameEngine {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;

        this.gameState = 'menu';
        this.currentScreen = 'start';

        this.player = null;
        this.player2 = null;
        this.isCoopMode = false;
        // 玩家1阵亡标志（双人模式下玩家1先死时游戏继续，玩家2继续作战）
        this.playerDead = false;
        // 计分冻结闸门：endGame 触发后置 true，此后一切加分/击杀/扣分一律拒绝
        this.scoreFrozen = false;
        this.bullets = [];
        this.enemies = [];
        this.items = [];
        this.particles = [];
        this.stars = [];
        this.nebulaParticles = [];
        this.asteroids = [];
        this.activeSkills = [];

        this.score = 0;
        this.level = null;
        this.character = null;
        this.character2 = null;
        this.username = '';

        // 伤害标尺（血条系统）：敌弹/撞机/撞Boss 均按此扣血
        this.DAMAGE = { enemyBullet: 15, bossBullet: 20, bossCharge: 35, crash: 50, bossCrash: 80, heal: 60 };

        this.enemiesKilled = 0;
        this.levelEnemiesKilled = 0;
        this.currentWave = 0;
        this.enemiesInWave = 0;
        this.bossActive = false;
        this.boss = null;

        this.keys = {};
        this.keys2 = {};
        this.skillCooldowns = {};
        this.skillCooldowns2 = {};

        // 指针拖动状态（鼠标/触屏）
        this.pointerActive = false;
        this.pointerFiring = false;
        this.pointerOffset = { x: 0, y: 0 };

        // Boss 战影院模式与配乐状态
        this.bossCinemaActive = false;
        this.bossCinemaScale = 1;
        this.bossCinemaResizeHandler = null;
        this.bossCinemaExitTimer = null;
        this.customBossMusicProbed = false;
        this.customBossMusicAvailable = false;
        this.customBossMusicFile = null;
        this.customBossMusicActive = false;
        this.customBossAudio = null;
        // 16:9 宽屏 Boss 战状态（baseWidth/Height 记住常规画布尺寸）
        this.baseWidth = canvas.width;
        this.baseHeight = canvas.height;
        this.bossWidescreenActive = false;

        this.lastTime = 0;
        this.animationFrameId = null;

        // 震动效果系统
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeOffset = { x: 0, y: 0 };

        // 性能监控
        this.frameCount = 0;
        this.lastFpsUpdate = 0;
        this.fps = 60;
        this.frameTime = 0;

        // 过场动画系统
        this.cutsceneActive = false;
        this.cutsceneProgress = 0;
        this.cutsceneType = '';
        this.cutsceneText = '';
        this.cutsceneSubText = '';
        this.cutsceneImages = [];

        // 难度阶段系统
        this.currentStage = 'easy';
        this.stageProgress = 0;

        // 成就系统
        this.achievements = this.loadAchievements();
        this.currentCombo = 0;
        this.maxCombo = 0;
        // 连击窗口：窗口时间内连续击杀则累计，超时清零（修复原版每帧强制清零导致连击恒为 1）
        this.comboWindow = 2000;
        this.comboTimer = 0;
        this.lastKillTime = 0;
        this.totalKills = 0;
        this.totalBossKills = 0;
        this.bossTypesKilled = new Set();
        this.completedLevels = new Set();
        this.totalSkillUses = 0;
        this.eliteKills = 0;
        this.gameStartTime = 0;

        // 特效系统
        this.hitEffects = [];

        // 粒子系统优化 - 对象池
        this.particlePool = [];
        this.maxParticles = 500;
        this.maxHitEffects = 50;
        // 阵营化子弹后敌弹数量显著增加：上调上限，超限时优先丢弃最老的敌弹
        this.maxBullets = 400;

        // 待清理的定时器集合（返回主菜单/重开时统一清除，防止残留回调修改状态）
        this.pendingTimeouts = new Set();
        this.pendingResult = null;

        // 设置系统（localStorage 持久化，死亡/重开/重启游戏均不丢失）
        this.settings = this.loadSettings();
        this.username = this.settings.username || '';

        // 机库成长系统（金币 + 强化等级，跨局持久化）
        this.hangar = this.loadHangar();
        this.goldEarned = 0;

        // 特殊嘲讽小怪：专属嘲讽气泡的道具 carrier（低概率出现，保底整局至少一只）
        this.tauntMobSpawned = false;

        // WebAudio 音效（懒加载，首次用户操作时创建）
        this.audioCtx = null;
        this.masterGain = null;
        this.musicEngine = null;

        // applyQuality 内部会按画质档位调用 initStars/initNebula/initAsteroids
        this.applyQuality();
        this.setupInput();
        // 精灵图加载（Kenney Space Shooter Redux, CC0）：加载失败自动回退矢量绘制
        this.sprites = this.initSprites();
    }

    // ==================== 精灵图系统 ====================

    initSprites() {
        const defs = {
            // 玩家战机（5 角色，雷霆战机风格自绘重型机型）
            player_alpha: 'images/sprites/fighter_alpha.png',
            player_beta: 'images/sprites/fighter_beta.png',
            player_gamma: 'images/sprites/fighter_gamma.png',
            player_delta: 'images/sprites/fighter_delta.png',
            player_omega: 'images/sprites/fighter_omega.png',
            player_practicer: 'images/sprites/panda_plane.png',
            // 技能展示过场素材
            practicer_dance: 'images/sprites/practicer_dance.png',
            // 追踪篮球弹幕贴图（"篮球！！"梗图）
            bullet_basketball: 'images/sprites/basketball_bullet.png',
            // 小怪（类型 -> 素材）
            enemy_scout: 'images/sprites/enemyRed3.png',
            enemy_fighter: 'images/sprites/enemyRed2.png',
            enemy_bomber: 'images/sprites/enemyBlack2.png',
            enemy_elite: 'images/sprites/enemyGreen2.png',
            enemy_boss_minion: 'images/sprites/enemyBlue4.png',
            enemy_taunt_mob: 'images/sprites/ufoYellow.png',
            // Boss（名字 -> 素材）
            boss_黑暗领主: 'images/sprites/enemyBlack4.png',
            boss_虚空主宰: 'images/sprites/enemyBlue5.png',
            boss_引力巨兽: 'images/sprites/enemyRed4.png',
            boss_宇宙帝王: 'images/sprites/enemyGreen4.png',
            boss_最终审判者: 'images/sprites/enemyBlack5.png',
            // 自定义 Boss 贴图槽：用户把有授权的图放到 images/boss/custom_boss.png 即生效；
            // 文件缺失时自动回退 Kenney 素材，再缺失回退矢量绘制
            boss_神秘嘉宾: 'images/boss/custom_boss.png',
            boss_雨姐: 'images/boss/yujie_boss.png',
            // 道具与子弹
            item_power: 'images/sprites/powerupBlue_bolt.png',
            item_heal: 'images/sprites/pill_green.png',
            item_shield: 'images/sprites/powerupBlue_shield.png',
            item_bomb: 'images/sprites/powerupRed_star.png',
            item_magnet: 'images/sprites/powerupYellow_bolt.png',
            item_wingman: 'images/sprites/powerupGreen_star.png',
            bullet_player: 'images/sprites/laserBlue01.png'
        };
        const sprites = {};
        // 自定义贴图缺失时的回退目标（防 onerror 链无限循环）
        const customFallbacks = {
            boss_神秘嘉宾: 'images/sprites/enemyBlack5.png',
            boss_雨姐: 'images/sprites/enemyBlack5.png'
        };
        // 精灵 URL 加实例级版本参数：素材文件更新后刷新即生效，不恋旧缓存
        const bust = 'sv=' + Date.now();
        Object.entries(defs).forEach(([key, src]) => {
            const img = new Image();
            img.onerror = () => {
                const fb = customFallbacks[key];
                if (fb && img.dataset.fellBack !== '1') {
                    img.dataset.fellBack = '1';
                    img.src = fb;
                }
            };
            img.src = src + (src.includes('?') ? '&' : '?') + bust;
            sprites[key] = img;
        });
        return sprites;
    }

    // 精灵是否已就绪（未加载完成时调用方回退到矢量绘制）
    spriteReady(img) {
        return !!img && img.complete && img.naturalWidth > 0;
    }

    // ==================== 设置持久化 ====================

    loadSettings() {
        const defaults = {
            username: '',
            volume: 50,
            musicVolume: 60,
            muted: false,
            quality: 'high',
            shakeEnabled: true,
            keyScheme: 'both' // both | wasd | arrows（仅影响玩家1移动键）
        };
        try {
            const saved = JSON.parse(localStorage.getItem('planeBattleSettings') || '{}');
            return { ...defaults, ...saved };
        } catch (e) {
            return { ...defaults };
        }
    }

    saveSettings() {
        try {
            localStorage.setItem('planeBattleSettings', JSON.stringify(this.settings));
        } catch (e) {
            // localStorage 不可用（隐私模式等）时静默降级为仅内存生效
        }
    }

    updateSetting(key, value) {
        this.settings[key] = value;
        this.saveSettings();
        if (key === 'username') this.username = value;
        if (key === 'volume' || key === 'musicVolume' || key === 'muted') this.applyVolume();
        if (key === 'quality') this.applyQuality();
    }

    applyQuality() {
        const scale = { high: 1, medium: 0.6, low: 0.35 }[this.settings.quality] || 1;
        this.qualityScale = scale;
        this.maxParticles = Math.round(500 * scale);
        this.initStars();
        this.initNebula();
        this.initAsteroids();
    }

    // ==================== 音效引擎（WebAudio，音量受设置控制） ====================

    ensureAudio() {
        if (this.audioCtx) {
            if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
            return;
        }
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            this.audioCtx = new AC();
            this.masterGain = this.audioCtx.createGain();
            this.masterGain.gain.value = this.settings.muted ? 0 : this.settings.volume / 100;
            this.masterGain.connect(this.audioCtx.destination);

            // 配乐引擎：与音效共用 AudioContext，但走独立音乐总线（音量可分别调节）
            if (!this.musicEngine && typeof MusicEngine !== 'undefined') {
                try {
                    this.musicEngine = new MusicEngine(this.audioCtx, this.audioCtx.destination);
                    this.musicEngine.setMasterLevel(this.settings.muted ? 0 : this.settings.musicVolume / 100);
                } catch (e) {
                    this.musicEngine = null;
                }
            }
        } catch (e) {
            this.audioCtx = null;
            this.masterGain = null;
        }
    }

    applyVolume() {
        if (this.masterGain) {
            this.masterGain.gain.value = this.settings.muted ? 0 : this.settings.volume / 100;
        }
        if (this.musicEngine) {
            // 自定义 Boss 音乐播放中：程序化配乐保持压住，音量变更落到自定义音频上
            if (this.customBossMusicActive) {
                this.musicEngine.setMasterLevel(0);
            } else {
                this.musicEngine.setMasterLevel(this.settings.muted ? 0 : this.settings.musicVolume / 100);
            }
        }
        if (this.customBossAudio) {
            this.customBossAudio.volume = this.settings.muted ? 0 : this.settings.musicVolume / 100;
        }
        if (this.bossHitAudio) {
            this.bossHitAudio.volume = this.settings.muted ? 0 : this.settings.volume / 100;
        }
    }

    // 场景配乐切换入口（menu / game / boss）。音频未初始化时先初始化（需用户手势后调用）。
    playMusicScene(scene) {
        this.ensureAudio();
        // 自定义 Boss 音乐播放中时压住程序化配乐，避免两轨混响
        if (scene === 'boss' && this.customBossMusicActive) return;
        if (this.musicEngine) {
            if (this.audioCtx && this.audioCtx.state === 'suspended') {
                this.audioCtx.resume().catch(() => {});
            }
            this.musicEngine.playScene(scene);
        }
    }

    // ==================== Boss 战音乐系统 ====================
    // 优先级：自定义音频文件（audio/boss_battle.mp3，需自行确保授权）> 程序化 Boss 场景「灭世狂想」

    // 探测自定义 Boss 音乐文件（支持 mp3/ogg/wav/m4a，结果缓存，整个会话只探测一次）
    probeCustomBossMusic() {
        if (this.customBossMusicProbed) return Promise.resolve(this.customBossMusicAvailable);
        this.customBossMusicProbed = true;
        this.customBossMusicAvailable = false;
        this.customBossMusicFile = null;
        // 仅浏览器环境探测（相对 URL 依赖页面基址；Node 测试环境直接回退程序化配乐）
        if (typeof fetch !== 'function' || typeof location === 'undefined') {
            return Promise.resolve(false);
        }
        const candidates = [
            'audio/boss_battle.mp3', 'audio/boss_battle.ogg',
            'audio/boss_battle.wav', 'audio/boss_battle.m4a'
        ];
        const tryNext = (i) => {
            if (i >= candidates.length) return Promise.resolve(false);
            return fetch(candidates[i], { method: 'HEAD' }).then(resp => {
                if (resp.ok) {
                    this.customBossMusicFile = candidates[i];
                    this.customBossMusicAvailable = true;
                    return true;
                }
                return tryNext(i + 1);
            }).catch(() => tryNext(i + 1));
        };
        return tryNext(0);
    }

    // Boss 战开始：切 Boss 配乐场景（或播放自定义音频）
    startBossMusic() {
        if (this.customBossMusicActive) return;
        this.probeCustomBossMusic().then(available => {
            // 探测期间可能已退场
            if (!this.bossActive || this.customBossMusicActive) return;
            if (available) {
                try {
                    if (!this.customBossAudio) {
                        this.customBossAudio = new Audio(this.customBossMusicFile || 'audio/boss_battle.mp3');
                        this.customBossAudio.loop = true;
                    }
                    this.customBossAudio.volume = this.settings.muted ? 0 : this.settings.musicVolume / 100;
                    this.customBossMusicActive = true;
                    this.customBossAudio.play().catch(() => { this.customBossMusicActive = false; });
                } catch (e) {
                    this.customBossMusicActive = false;
                }
            } else {
                // 默认：程序化原创 Boss 场景「灭世狂想」
                this.playMusicScene('boss');
            }
        });
    }

    // Boss 战结束：停自定义音频，配乐回到游戏场景
    stopBossMusic() {
        if (this.customBossAudio) {
            try {
                this.customBossAudio.pause();
                this.customBossAudio.currentTime = 0;
            } catch (e) {}
        }
        if (this.customBossMusicActive) {
            this.customBossMusicActive = false;
            // 若仍在对局中，程序化配乐切回游戏场景
            if (this.gameState === 'playing' || this.gameState === 'cutscene') {
                this.playMusicScene('game');
            }
        }
    }

    playTone(freq, duration, type = 'square', volume = 0.15, freqEnd = null) {
        if (this.settings.muted || this.settings.volume <= 0) return;
        this.ensureAudio();
        if (!this.audioCtx || !this.masterGain) return;
        try {
            const t = this.audioCtx.currentTime;
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t);
            if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), t + duration);
            gain.gain.setValueAtTime(volume, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(t);
            osc.stop(t + duration);
        } catch (e) {}
    }

    playShootSound() { this.playTone(880, 0.08, 'square', 0.06, 440); }
    playExplosionSound() { this.playTone(150, 0.25, 'sawtooth', 0.15, 40); }
    playHitSound() { this.playTone(220, 0.15, 'triangle', 0.12, 110); }
    playSkillSound() { this.playTone(523, 0.2, 'sine', 0.12, 1046); }

    // ==================== 定时器管理 ====================

    scheduleTimeout(fn, delay) {
        const id = setTimeout(() => {
            this.pendingTimeouts.delete(id);
            fn();
        }, delay);
        this.pendingTimeouts.add(id);
        return id;
    }

    clearPendingTimeouts() {
        this.pendingTimeouts.forEach(id => clearTimeout(id));
        this.pendingTimeouts.clear();
    }

    initStars() {
        this.stars = [];
        for (let i = 0; i < 150; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 2 + 0.5,
                speed: Math.random() * 2 + 0.5,
                twinkle: Math.random(),
                brightness: Math.random() * 0.5 + 0.5,
                color: Math.random() > 0.7 ? '#ffffff' : (Math.random() > 0.5 ? '#aaddff' : '#ffddaa')
            });
        }
    }

    initNebula() {
        this.nebulaParticles = [];
        const count = Math.round(30 * (this.qualityScale || 1));
        for (let i = 0; i < count; i++) {
            this.nebulaParticles.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 100 + 50,
                speed: Math.random() * 0.5 + 0.2,
                color: ['#ff006620', '#00ff6620', '#6600ff20', '#ff660020'][Math.floor(Math.random() * 4)],
                pulse: Math.random() * Math.PI * 2
            });
        }
    }

    initAsteroids() {
        this.asteroids = [];
        const count = Math.round(15 * (this.qualityScale || 1));
        for (let i = 0; i < count; i++) {
            this.asteroids.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 20 + 10,
                speed: Math.random() * 0.8 + 0.3,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.02,
                color: ['#555555', '#666666', '#777777'][Math.floor(Math.random() * 3)]
            });
        }
    }

    setupInput() {
        document.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;
            if (this.isCoopMode) {
                this.keys2[e.key.toLowerCase()] = true;
            }
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
            if (this.isCoopMode) {
                this.keys2[e.key.toLowerCase()] = false;
            }
        });

        this.setupPointerInput();
    }

    // ===== 指针拖动（鼠标/触屏，对标雷霆战机拖动操作）=====
    // 单人模式：按住画布拖动移动战机（保持相对偏移，手指不遮挡机体），按住期间自动开火。
    // 双人模式禁用，避免与键盘双人操作冲突。
    setupPointerInput() {
        const canvas = this.canvas;
        canvas.style.touchAction = 'none';

        canvas.addEventListener('pointerdown', (e) => {
            if (!this.player || this.playerDead || this.isCoopMode) return;
            const pos = this.getCanvasPointerPos(e);
            this.pointerActive = true;
            this.pointerFiring = true;
            this.pointerOffset = {
                x: (this.player.x + this.player.width / 2) - pos.x,
                y: (this.player.y + this.player.height / 2) - pos.y
            };
            canvas.setPointerCapture?.(e.pointerId);
        });

        canvas.addEventListener('pointermove', (e) => {
            if (!this.pointerActive || !this.player || this.playerDead) return;
            const pos = this.getCanvasPointerPos(e);
            const targetX = pos.x + this.pointerOffset.x - this.player.width / 2;
            const targetY = pos.y + this.pointerOffset.y - this.player.height / 2;
            this.player.x = Math.max(0, Math.min(this.width - this.player.width, targetX));
            this.player.y = Math.max(0, Math.min(this.height - this.player.height, targetY));
        });

        const releasePointer = () => {
            this.pointerActive = false;
            this.pointerFiring = false;
        };
        canvas.addEventListener('pointerup', releasePointer);
        canvas.addEventListener('pointercancel', releasePointer);
    }

    // 屏幕坐标 -> 画布内部坐标（处理 CSS 缩放）
    getCanvasPointerPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left) * (this.canvas.width / rect.width),
            y: (e.clientY - rect.top) * (this.canvas.height / rect.height)
        };
    }

    loadAchievements() {
        const saved = localStorage.getItem('planeBattleAchievements');
        if (saved) {
            const savedData = JSON.parse(saved);
            return GAME_DATA.achievements.map(achievement => ({
                ...achievement,
                unlocked: savedData[achievement.id]?.unlocked || false,
                unlockedDate: savedData[achievement.id]?.unlockedDate || null
            }));
        }
        return GAME_DATA.achievements.map(a => ({ ...a }));
    }

    saveAchievements() {
        const saveData = {};
        this.achievements.forEach(achievement => {
            saveData[achievement.id] = {
                unlocked: achievement.unlocked,
                unlockedDate: achievement.unlockedDate
            };
        });
        localStorage.setItem('planeBattleAchievements', JSON.stringify(saveData));
    }

    unlockAchievement(achievementId) {
        const achievement = this.achievements.find(a => a.id === achievementId);
        if (achievement && !achievement.unlocked) {
            achievement.unlocked = true;
            achievement.unlockedDate = new Date().toISOString();
            this.saveAchievements();
            this.showAchievementNotification(achievement);
        }
    }

    showAchievementNotification(achievement) {
        const notification = document.createElement('div');
        notification.className = 'achievement-notification';
        notification.innerHTML = `
            <div class="achievement-icon">${achievement.icon}</div>
            <div class="achievement-content">
                <div class="achievement-name">${achievement.name}</div>
                <div class="achievement-desc">${achievement.description}</div>
            </div>
        `;
        document.getElementById('gameScreen')?.appendChild(notification);
        setTimeout(() => {
            notification.remove();
        }, 4000);
    }

    checkAchievements() {
        this.achievements.forEach(achievement => {
            if (achievement.unlocked) return;

            switch (achievement.condition.type) {
                case 'kill':
                    if (this.totalKills >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'boss_kill':
                    if (this.totalBossKills >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'boss_types':
                    if (this.bossTypesKilled.size >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'perfect_level':
                    if (this.player && !this.playerDead
                        && this.player.hp === this.player.maxHp
                        && this.levelEnemiesKilled >= this.level.enemyCount) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'complete_levels':
                    if (this.completedLevels.size >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'score':
                    if (this.score >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'speed_run':
                    const elapsed = (Date.now() - this.gameStartTime) / 1000;
                    if (elapsed < achievement.condition.target && this.levelEnemiesKilled >= this.level.enemyCount) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'skill_usage':
                    if (this.totalSkillUses >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'combo':
                    if (this.maxCombo >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'survival':
                    const survivalTime = (Date.now() - this.gameStartTime) / 1000;
                    if (survivalTime >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'coop_play':
                    if (this.isCoopMode) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
                case 'elite_kill':
                    if (this.eliteKills >= achievement.condition.target) {
                        this.unlockAchievement(achievement.id);
                    }
                    break;
            }
        });
    }

    setCoopMode(enabled, char2 = null) {
        this.isCoopMode = enabled;
        this.character2 = char2;
        if (char2) {
            this.lives2 = char2.stats.health;
        }
    }

    setScreen(screen) {
        this.currentScreen = screen;
        document.querySelectorAll('.screen').forEach(el => el.classList.add('hidden'));
        document.getElementById(screen + 'Screen')?.classList.remove('hidden');
    }

    setCharacter(char) {
        this.character = char;
    }

    setLevel(level) {
        this.level = level;
        this.enemiesKilled = 0;
        this.levelEnemiesKilled = 0;
        this.score = 0;
        this.currentWave = 0;
        this.enemiesInWave = 0;
        this.bossActive = false;
        this.boss = null;
        this.currentStage = level.stage || 'easy';
        this.stageProgress = 0;
    }

    startGame() {
        // 防御：开始新一局前，先终止旧循环与旧定时器，避免多循环叠加
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        this.clearPendingTimeouts();
        this.pendingResult = null;
        this.playerDead = false;
        this.scoreFrozen = false;
        // 宽幕画布安全复位（幂等）：任何路径重开一局都在常规分辨率上
        this.setBossWidescreen(false);

        this.gameState = 'cutscene';
        this.cutsceneActive = true;
        this.cutsceneType = 'intro';
        this.cutsceneProgress = 0;
        this.cutsceneText = this.level.intro;
        this.gameStartTime = Date.now();
        this.currentCombo = 0;
        this.maxCombo = 0;
        this.comboTimer = 0;
        this.lastKillTime = 0;

        // 完整重置当局状态（分数/生命/进度/震屏），死亡重开不再继承残局
        this.score = 0;
        this.enemiesKilled = 0;
        this.levelEnemiesKilled = 0;
        this.goldEarned = 0;
        this.currentWave = 0;
        this.enemiesInWave = 0;
        this.bossActive = false;
        this.boss = null;
        this.bossDefeated = false;
        this.endlessBossConfig = null;
        this.nextEndlessBossAt = this.isEndlessMode() ? 100 : Infinity;
        this.tauntMobSpawned = false;
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeOffset = { x: 0, y: 0 };
        this.currentStage = this.level.stage || 'easy';
        this.stageProgress = 0;

        // 回收粒子到对象池
        this.particles.forEach(p => this.particlePool.push(p));
        this.bullets = [];
        this.enemies = [];
        this.items = [];
        this.particles = [];
        this.activeSkills = [];
        this.skillCooldowns = {};
        this.skillCooldowns2 = {};
        this.hitEffects = [];

        this.player = {
            x: this.width / 2 - 25,
            y: this.height - 100,
            width: 50,
            height: 50,
            speed: this.character.stats.speed,
            lastShot: 0,
            // 机库强化：射速冷却随等级缩短
            shootCooldown: Math.round(this.character.stats.fireRate * this.cooldownMultiplier()),
            invincible: false,
            invincibleTimer: 0,
            doubleFire: false,
            doubleFireTimer: 0,
            invisible: false,
            invisibleTimer: 0,
            // 血条系统：血量 = 角色健康值 × 100（机库血量强化加成）
            hp: Math.round(this.character.stats.health * 100 * this.hpMultiplier()),
            maxHp: Math.round(this.character.stats.health * 100 * this.hpMultiplier()),
            // 火力等级 1~5（吃 P 道具升级）；护盾剩余时间
            weaponLevel: 1,
            shieldTimer: 0,
            magnetTimer: 0,
            wingmanTimer: 0,
            wingmanLastShot: 0
        };

        if (this.isCoopMode && this.character2) {
            this.player2 = {
                x: this.width / 2 + 25,
                y: this.height - 100,
                width: 50,
                height: 50,
                speed: this.character2.stats.speed,
                lastShot: 0,
                shootCooldown: Math.round(this.character2.stats.fireRate * this.cooldownMultiplier()),
                invincible: false,
                invincibleTimer: 0,
                doubleFire: false,
                doubleFireTimer: 0,
                invisible: false,
                invisibleTimer: 0,
                hp: Math.round(this.character2.stats.health * 100 * this.hpMultiplier()),
                maxHp: Math.round(this.character2.stats.health * 100 * this.hpMultiplier()),
                weaponLevel: 1,
                shieldTimer: 0,
                magnetTimer: 0,
                wingmanTimer: 0,
                wingmanLastShot: 0
            };
        } else {
            this.player2 = null;
        }

        this.setScreen('game');
        // 配乐：切换到游戏场景，张力从低位起步（随后随时长/Boss 渐强）
        if (this.musicEngine) this.musicEngine.setIntensity(0.15);
        this.playMusicScene('game');
        this.gameLoop();
    }

    triggerShake(intensity, duration) {
        this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
        this.shakeDuration = Math.max(this.shakeDuration, duration);
    }

    updateShake() {
        if (this.shakeDuration > 0) {
            this.shakeOffset.x = (Math.random() - 0.5) * this.shakeIntensity * 2;
            this.shakeOffset.y = (Math.random() - 0.5) * this.shakeIntensity * 2;
            this.shakeDuration -= 16;
            if (this.shakeDuration < 0) {
                this.shakeDuration = 0;
                this.shakeIntensity = 0;
                this.shakeOffset = { x: 0, y: 0 };
            }
        }
    }

    gameLoop(timestamp = 0) {
        // 帧率统计
        this.frameCount++;
        if (timestamp - this.lastFpsUpdate >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastFpsUpdate = timestamp;
        }
        this.frameTime = timestamp - this.lastTime;

        if (this.gameState === 'cutscene') {
            this.updateCutscene();
            this.renderCutscene();
            this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
            return;
        }

        if (this.gameState !== 'playing') return;

        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update(deltaTime);
        this.render();

        this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
    }

    updateCutscene() {
        this.cutsceneProgress += 0.008;
        if (this.cutsceneProgress >= 1) {
            this.cutsceneActive = false;
            if (this.cutsceneType === 'outro') {
                // 结算过场：进入终态并展示结算页，绝不回到 playing（防重复结算/死亡循环）
                this.gameState = 'ended';
                if (this.pendingResult) {
                    const result = this.pendingResult;
                    this.pendingResult = null;
                    this.showResult(result);
                }
            } else {
                this.gameState = 'playing';
                if (this.cutsceneType === 'boss') {
                    this.spawnBoss();
                }
            }
        }
    }

    renderCutscene() {
        this.ctx.fillStyle = '#000000';
        this.ctx.fillRect(0, 0, this.width, this.height);

        if (this.cutsceneType === 'boss') {
            this.renderBossCutscene();
        } else {
            this.renderNormalCutscene();
        }
    }

    renderNormalCutscene() {
        const alpha = Math.min(1, this.cutsceneProgress * 2);
        const fadeOut = Math.max(0, 1 - (this.cutsceneProgress - 0.7) * 3.33);

        this.ctx.save();
        this.ctx.globalAlpha = alpha * fadeOut;

        this.ctx.fillStyle = '#00ffff';
        this.ctx.font = 'bold 20px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';

        const lines = this.wrapText(this.cutsceneText, 300);
        const totalHeight = lines.length * 30;
        let y = this.height / 2 - totalHeight / 2;

        lines.forEach(line => {
            this.ctx.fillText(line, this.width / 2, y);
            y += 30;
        });

        this.ctx.restore();

        if (this.cutsceneProgress < 0.7) {
            this.ctx.fillStyle = `rgba(0, 255, 255, ${0.5 + Math.sin(Date.now() * 0.005) * 0.5})`;
            this.ctx.font = '14px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('点击任意键跳过', this.width / 2, this.height - 50);
        }
    }

    renderBossCutscene() {
        const progress = this.cutsceneProgress;
        const bossConfig = this.level.boss;

        this.ctx.fillStyle = '#0a0a1a';
        this.ctx.fillRect(0, 0, this.width, this.height);

        if (progress < 0.2) {
            this.renderBossIntroPhase1(progress);
        } else if (progress < 0.4) {
            this.renderBossIntroPhase2(progress - 0.2);
        } else if (progress < 0.7) {
            this.renderBossIntroPhase3(progress - 0.4);
        } else {
            this.renderBossIntroPhase4(progress - 0.7);
        }
    }

    renderBossIntroPhase1(progress) {
        const alpha = progress * 5;
        this.ctx.fillStyle = `rgba(255, 0, 0, ${alpha * 0.3})`;
        this.ctx.fillRect(0, 0, this.width, this.height);

        this.ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        this.ctx.font = 'bold 16px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('警报！检测到强大能量信号！', this.width / 2, this.height / 2);
    }

    renderBossIntroPhase2(progress) {
        this.triggerShake(3, 50);

        this.ctx.fillStyle = '#1a0000';
        this.ctx.fillRect(0, 0, this.width, this.height);

        const alpha = progress;
        const scale = 0.5 + progress * 0.5;

        this.ctx.save();
        this.ctx.translate(this.width / 2, this.height / 3);
        this.ctx.scale(scale, scale);
        this.ctx.rotate(Math.sin(Date.now() * 0.002) * 0.1);

        const bossColor = this.level.boss.color || '#ff0000';
        this.ctx.shadowColor = bossColor;
        this.ctx.shadowBlur = 30;

        this.ctx.fillStyle = bossColor;
        this.ctx.beginPath();
        this.ctx.moveTo(0, -40);
        this.ctx.lineTo(-30, -10);
        this.ctx.lineTo(-35, 20);
        this.ctx.lineTo(-20, 35);
        this.ctx.lineTo(20, 35);
        this.ctx.lineTo(35, 20);
        this.ctx.lineTo(30, -10);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = '#880000';
        this.ctx.beginPath();
        this.ctx.moveTo(0, -30);
        this.ctx.lineTo(-20, 0);
        this.ctx.lineTo(-22, 25);
        this.ctx.lineTo(0, 30);
        this.ctx.lineTo(22, 25);
        this.ctx.lineTo(20, 0);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.shadowColor = '#ff6600';
        this.ctx.shadowBlur = 20;
        this.ctx.fillStyle = '#ff6600';
        this.ctx.beginPath();
        this.ctx.ellipse(0, -15, 8, 12, 0, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();

        this.ctx.globalAlpha = alpha;
        this.ctx.fillStyle = '#ff0000';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Boss 正在接近...', this.width / 2, this.height - 80);
    }

    renderBossIntroPhase3(progress) {
        const alpha = Math.min(1, progress * 1.5);
        const shakeIntensity = (1 - progress) * 5;

        this.triggerShake(shakeIntensity, 100);

        this.ctx.fillStyle = '#0f0000';
        this.ctx.fillRect(0, 0, this.width, this.height);

        this.ctx.save();
        this.ctx.translate(this.width / 2, this.height / 3);

        this.ctx.shadowColor = this.level.boss.color || '#ff0000';
        this.ctx.shadowBlur = 50 + Math.sin(Date.now() * 0.005) * 20;

        const bossColor = this.level.boss.color || '#ff0000';
        this.ctx.fillStyle = bossColor;
        this.ctx.beginPath();
        this.ctx.moveTo(0, -50);
        this.ctx.lineTo(-35, -15);
        this.ctx.lineTo(-40, 25);
        this.ctx.lineTo(-25, 40);
        this.ctx.lineTo(25, 40);
        this.ctx.lineTo(40, 25);
        this.ctx.lineTo(35, -15);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = '#990000';
        this.ctx.beginPath();
        this.ctx.moveTo(0, -35);
        this.ctx.lineTo(-25, -5);
        this.ctx.lineTo(-28, 30);
        this.ctx.lineTo(0, 38);
        this.ctx.lineTo(28, 30);
        this.ctx.lineTo(25, -5);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.shadowColor = '#ffaa00';
        this.ctx.shadowBlur = 30;
        this.ctx.fillStyle = '#ffaa00';
        this.ctx.beginPath();
        this.ctx.ellipse(0, -18, 10, 15, 0, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();

        this.ctx.globalAlpha = alpha;
        this.ctx.fillStyle = '#ff0000';
        this.ctx.font = 'bold 28px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(this.level.boss.name, this.width / 2, this.height - 60);

        if (this.level.boss.title) {
            this.ctx.fillStyle = '#ff6600';
            this.ctx.font = '16px Arial';
            this.ctx.fillText(`「${this.level.boss.title}」`, this.width / 2, this.height - 30);
        }
    }

    renderBossIntroPhase4(progress) {
        const fadeOut = 1 - progress;

        this.ctx.fillStyle = '#0a0a1a';
        this.ctx.fillRect(0, 0, this.width, this.height);

        this.ctx.globalAlpha = fadeOut;
        this.ctx.fillStyle = '#ff0000';
        this.ctx.font = 'bold 28px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(this.level.boss.name, this.width / 2, this.height / 2);

        if (this.level.boss.title) {
            this.ctx.fillStyle = '#ff6600';
            this.ctx.font = '16px Arial';
            this.ctx.fillText(`「${this.level.boss.title}」`, this.width / 2, this.height / 2 + 30);
        }
    }

    wrapText(text, maxWidth) {
        const words = text.split('');
        const lines = [];
        let currentLine = '';

        words.forEach(char => {
            const testLine = currentLine + char;
            const metrics = this.ctx.measureText(testLine);
            const testWidth = metrics.width;
            if (testWidth > maxWidth && currentLine !== '') {
                lines.push(currentLine);
                currentLine = char;
            } else {
                currentLine = testLine;
            }
        });
        if (currentLine) {
            lines.push(currentLine);
        }
        return lines;
    }

    update(deltaTime) {
        // 技能展示过场：冻结一切战场更新，只推进过场计时（render 仍绘制冻结帧+过场层）
        if (this.skillShowcase) {
            this.updateSkillShowcase(deltaTime);
            return;
        }
        this.updateShake();
        this.updateStars();
        this.updateNebula();
        this.updateAsteroids();
        // 配乐张力推进：3 分钟内从 0.15 渐强到 0.85，Boss 战直接拉满
        if (this.musicEngine) {
            const elapsed = (Date.now() - this.gameStartTime) / 1000;
            let intensity = Math.min(0.15 + elapsed / 180 * 0.7, 0.85);
            if (this.bossActive || this.boss) intensity = 1;
            this.musicEngine.setIntensity(intensity);
        }
        if (!this.playerDead) {
            this.updatePlayer();
        }
        if (this.player2) {
            this.updatePlayer2();
        }
        // 技能输入独立于 updatePlayer：玩家1阵亡后玩家2仍需能放技能
        this.checkSkillInputs();
        this.updateBullets();
        this.spawnEnemies();
        this.updateEnemies();
        this.updateTauntMobSpawner();
        this.updateEndlessMode();
        this.updateParticles();
        // 个人练习生奥义模式更新
        if (this.practicerUltimate && this.practicerUltimate.active) {
            this.updatePracticerUltimate(deltaTime);
        }
        this.updateActiveSkills(deltaTime);
        this.updateHitEffects();
        this.updateItems();

        // 连击窗口衰减：窗口时间内没有新击杀则连击清零
        if (this.comboTimer > 0) {
            this.comboTimer -= deltaTime;
            if (this.comboTimer <= 0) {
                this.comboTimer = 0;
                this.currentCombo = 0;
            }
        }

        this.checkCollisions();
        this.checkLevelComplete();
        this.checkAchievements();
    }

    updateStars() {
        // 使用 filter 批量处理超出边界的星星
        this.stars = this.stars.filter(star => {
            star.y += star.speed;
            star.twinkle += 0.05;
            return star.y <= this.height;
        });

        // 补充星星数量到初始值
        const initialStarCount = 150;
        while (this.stars.length < initialStarCount) {
            this.stars.push({
                x: Math.random() * this.width,
                y: -10,
                size: Math.random() * 2 + 0.5,
                speed: Math.random() * 2 + 0.5,
                twinkle: Math.random(),
                brightness: Math.random() * 0.5 + 0.5,
                color: Math.random() > 0.7 ? '#ffffff' : (Math.random() > 0.5 ? '#aaddff' : '#ffddaa')
            });
        }
    }

    updateNebula() {
        this.nebulaParticles = this.nebulaParticles.filter(nebula => {
            nebula.y += nebula.speed;
            nebula.pulse += 0.02;
            return nebula.y <= this.height + nebula.size;
        });

        // 补充星云粒子
        const initialNebulaCount = 30;
        while (this.nebulaParticles.length < initialNebulaCount) {
            this.nebulaParticles.push({
                x: Math.random() * this.width,
                y: -50,
                size: Math.random() * 100 + 50,
                speed: Math.random() * 0.5 + 0.2,
                color: ['#ff006620', '#00ff6620', '#6600ff20', '#ff660020'][Math.floor(Math.random() * 4)],
                pulse: Math.random() * Math.PI * 2
            });
        }
    }

    updateAsteroids() {
        this.asteroids = this.asteroids.filter(asteroid => {
            asteroid.y += asteroid.speed;
            asteroid.rotation += asteroid.rotationSpeed;
            return asteroid.y <= this.height + asteroid.size;
        });

        // 补充小行星
        const initialAsteroidCount = 15;
        while (this.asteroids.length < initialAsteroidCount) {
            this.asteroids.push({
                x: Math.random() * this.width,
                y: -20,
                size: Math.random() * 20 + 10,
                speed: Math.random() * 0.8 + 0.3,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.02,
                color: ['#555555', '#666666', '#777777'][Math.floor(Math.random() * 3)]
            });
        }
    }

    isMoveKeyActive(arrowKey, wasdKey) {
        // 双人模式：玩家1 固定 WASD，方向键专属玩家2，避免一键同时操控两机
        if (this.isCoopMode) return !!this.keys[wasdKey];
        const scheme = this.settings ? this.settings.keyScheme : 'both';
        if (scheme === 'arrows') return !!this.keys[arrowKey];
        if (scheme === 'wasd') return !!this.keys[wasdKey];
        return !!(this.keys[arrowKey] || this.keys[wasdKey]);
    }

    updatePlayer() {
        if (this.isMoveKeyActive('arrowleft', 'a')) {
            this.player.x -= this.player.speed;
        }
        if (this.isMoveKeyActive('arrowright', 'd')) {
            this.player.x += this.player.speed;
        }
        if (this.isMoveKeyActive('arrowup', 'w')) {
            this.player.y -= this.player.speed;
        }
        if (this.isMoveKeyActive('arrowdown', 's')) {
            this.player.y += this.player.speed;
        }

        this.player.x = Math.max(0, Math.min(this.width - this.player.width, this.player.x));
        this.player.y = Math.max(0, Math.min(this.height - this.player.height, this.player.y));

        // 普通攻击全自动：按射速间隔持续开火，玩家专注走位与技能（空格/拖动仍可手动补火）
        if (Date.now() - this.player.lastShot > this.player.shootCooldown) {
            this.player.lastShot = Date.now();
            this.createBullet();
        }

        if (this.player.invincible) {
            this.player.invincibleTimer -= 16;
            if (this.player.invincibleTimer <= 0) {
                this.player.invincible = false;
            }
        }

        if (this.player.invisible) {
            this.player.invisibleTimer -= 16;
            if (this.player.invisibleTimer <= 0) {
                this.player.invisible = false;
            }
        }

        if (this.player.shieldTimer > 0) {
            this.player.shieldTimer -= 16;
        }

        if (this.player.magnetTimer > 0) {
            this.player.magnetTimer -= 16;
        }

        // 僚机：挂在玩家1左侧，自动直线开火（Gradius Option 式）
        if (this.player.wingmanTimer > 0) {
            this.player.wingmanTimer -= 16;
            if (Date.now() - (this.player.wingmanLastShot || 0) > 400) {
                this.player.wingmanLastShot = Date.now();
                this.bullets.push({
                    x: this.player.x - 24,
                    y: this.player.y + 14,
                    width: 4,
                    height: 12,
                    speed: 10,
                    damage: Math.max(1, Math.round(this.character.stats.damage * this.attackMultiplier() * 0.6)),
                    owner: 'player',
                    wingman: true
                });
            }
        }

        if (this.player.doubleFire) {
            this.player.doubleFireTimer -= 16;
            if (this.player.doubleFireTimer <= 0) {
                this.player.doubleFire = false;
            }
        }
    }

    updatePlayer2() {
        if (!this.player2 || !this.character2) return;

        if (this.keys2['j'] || this.keys2['arrowleft']) {
            this.player2.x -= this.player2.speed;
        }
        if (this.keys2['l'] || this.keys2['arrowright']) {
            this.player2.x += this.player2.speed;
        }
        if (this.keys2['i'] || this.keys2['arrowup']) {
            this.player2.y -= this.player2.speed;
        }
        if (this.keys2['k'] || this.keys2['arrowdown']) {
            this.player2.y += this.player2.speed;
        }

        this.player2.x = Math.max(0, Math.min(this.width - this.player2.width, this.player2.x));
        this.player2.y = Math.max(0, Math.min(this.height - this.player2.height, this.player2.y));

        // 普通攻击全自动（玩家2）
        if (Date.now() - this.player2.lastShot > this.player2.shootCooldown) {
            this.player2.lastShot = Date.now();
            this.createBullet2();
        }

        if (this.player2.invincible) {
            this.player2.invincibleTimer -= 16;
            if (this.player2.invincibleTimer <= 0) {
                this.player2.invincible = false;
            }
        }

        if (this.player2.invisible) {
            this.player2.invisibleTimer -= 16;
            if (this.player2.invisibleTimer <= 0) {
                this.player2.invisible = false;
            }
        }

        if (this.player2.shieldTimer > 0) {
            this.player2.shieldTimer -= 16;
        }

        if (this.player2.magnetTimer > 0) {
            this.player2.magnetTimer -= 16;
        }

        // 僚机：挂在玩家2右侧
        if (this.player2.wingmanTimer > 0) {
            this.player2.wingmanTimer -= 16;
            if (Date.now() - (this.player2.wingmanLastShot || 0) > 400) {
                this.player2.wingmanLastShot = Date.now();
                this.bullets.push({
                    x: this.player2.x + this.player2.width + 20,
                    y: this.player2.y + 14,
                    width: 4,
                    height: 12,
                    speed: 10,
                    damage: Math.max(1, Math.round(this.character2.stats.damage * this.attackMultiplier() * 0.6)),
                    owner: 'player',
                    isPlayer2: true,
                    wingman: true
                });
            }
        }
    }

    createBullet2() {
        // 关卡子弹速度缩放（雨姐挑战关 0.8 倍）× 机库攻击强化
        const bulletSpeed = 10 * (this.level && this.level.bulletSpeedScale ? this.level.bulletSpeedScale : 1);
        const damage = this.character2.stats.damage * this.attackMultiplier();
        this.playShootSound();

        this.fireWeaponPattern(this.player2, damage, bulletSpeed, true);

        this.createParticles(
            this.player2.x + this.player2.width / 2,
            this.player2.y,
            3,
            ['#ff6600', '#ffaa00'],
            'spark'
        );
    }

    updateHitEffects() {
        // 使用 filter 替代 forEach + splice
        this.hitEffects = this.hitEffects.filter(effect => {
            effect.life -= 0.02;
            effect.scale += 0.05;
            return effect.life > 0;
        });

        // 限制 hitEffects 数量
        if (this.hitEffects.length > this.maxHitEffects) {
            this.hitEffects = this.hitEffects.slice(-this.maxHitEffects);
        }
    }

    createHitEffect(x, y, isBoss = false) {
        const effect = {
            x: x,
            y: y,
            life: 1,
            scale: 1,
            isBoss: isBoss
        };
        this.hitEffects.push(effect);
    }

    renderHitEffects() {
        this.hitEffects.forEach(effect => {
            this.ctx.save();
            this.ctx.globalAlpha = effect.life;
            
            if (effect.isBoss) {
                const gradient = this.ctx.createRadialGradient(
                    effect.x, effect.y, 0,
                    effect.x, effect.y, 40 * effect.scale
                );
                gradient.addColorStop(0, 'rgba(255, 255, 0, 0.8)');
                gradient.addColorStop(0.5, 'rgba(255, 100, 0, 0.5)');
                gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
                this.ctx.fillStyle = gradient;
                this.ctx.beginPath();
                this.ctx.arc(effect.x, effect.y, 40 * effect.scale, 0, Math.PI * 2);
                this.ctx.fill();

                for (let i = 0; i < 8; i++) {
                    const angle = (Math.PI * 2 * i) / 8 + Date.now() * 0.003;
                    const length = 20 * effect.scale * effect.life;
                    this.ctx.strokeStyle = `rgba(255, 255, 0, ${effect.life})`;
                    this.ctx.lineWidth = 3;
                    this.ctx.beginPath();
                    this.ctx.moveTo(effect.x, effect.y);
                    this.ctx.lineTo(
                        effect.x + Math.cos(angle) * length,
                        effect.y + Math.sin(angle) * length
                    );
                    this.ctx.stroke();
                }
            } else {
                const gradient = this.ctx.createRadialGradient(
                    effect.x, effect.y, 0,
                    effect.x, effect.y, 30 * effect.scale
                );
                gradient.addColorStop(0, 'rgba(0, 255, 255, 0.8)');
                gradient.addColorStop(0.5, 'rgba(0, 150, 255, 0.5)');
                gradient.addColorStop(1, 'rgba(0, 100, 255, 0)');
                this.ctx.fillStyle = gradient;
                this.ctx.beginPath();
                this.ctx.arc(effect.x, effect.y, 30 * effect.scale, 0, Math.PI * 2);
                this.ctx.fill();

                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI * 2 * i) / 6 + Date.now() * 0.005;
                    const length = 15 * effect.scale * effect.life;
                    this.ctx.strokeStyle = `rgba(0, 255, 255, ${effect.life})`;
                    this.ctx.lineWidth = 2;
                    this.ctx.beginPath();
                    this.ctx.moveTo(effect.x, effect.y);
                    this.ctx.lineTo(
                        effect.x + Math.cos(angle) * length,
                        effect.y + Math.sin(angle) * length
                    );
                    this.ctx.stroke();
                }
            }

            this.ctx.restore();
        });
    }

    createBullet() {
        // 关卡子弹速度缩放（雨姐挑战关 0.8 倍）× 机库攻击强化
        const bulletSpeed = 10 * (this.level && this.level.bulletSpeedScale ? this.level.bulletSpeedScale : 1);
        const damage = this.character.stats.damage * this.attackMultiplier();
        this.playShootSound();

        this.fireWeaponPattern(this.player, damage, bulletSpeed, false);

        this.createParticles(
            this.player.x + this.player.width / 2,
            this.player.y,
            3,
            ['#00ff00', '#00ff88'],
            'spark'
        );
    }

    // ===== 火力等级弹型（对标雷霆战机 P 升级）：
    // Lv1 单发 → Lv2 双发 → Lv3 三发微扇 → Lv4 五发扇形 → Lv5 五发+双追踪导弹
    fireWeaponPattern(player, damage, bulletSpeed, isPlayer2) {
        const level = this.getWeaponLevel(player);
        const cx = player.x + player.width / 2;
        const y = player.y;

        const spawn = (dx, vx = 0, opts = {}) => {
            this.bullets.push({
                x: cx + dx - 2,
                y,
                width: 4,
                height: 12,
                speed: bulletSpeed,
                damage,
                owner: 'player',
                ...(isPlayer2 ? { isPlayer2: true } : {}),
                ...opts
            });
        };

        switch (level) {
            case 1:
                spawn(0);
                break;
            case 2:
                spawn(-8);
                spawn(8);
                break;
            case 3:
                spawn(0);
                spawn(-10, -1.2);
                spawn(10, 1.2);
                break;
            case 4:
                spawn(0);
                spawn(-8);
                spawn(8);
                spawn(-15, -2.2);
                spawn(15, 2.2);
                break;
            default: // Lv5
                spawn(0);
                spawn(-8);
                spawn(8);
                spawn(-14, -1.8);
                spawn(14, 1.8);
                this.spawnHomingMissile(cx - 18, y, damage * 2, isPlayer2);
                this.spawnHomingMissile(cx + 18, y, damage * 2, isPlayer2);
                break;
        }
    }

    // 追踪导弹：锁定自己上方最近的敌人/Boss，水平方向逐步转向
    spawnHomingMissile(x, y, damage, isPlayer2) {
        this.bullets.push({
            x: x - 3,
            y,
            width: 6,
            height: 14,
            speed: 8,
            damage,
            owner: 'player',
            homing: true,
            vx: (Math.random() - 0.5) * 2,
            color: '#ffd700',
            ...(isPlayer2 ? { isPlayer2: true } : {})
        });
    }

    checkSkillInputs() {
        if (!this.playerDead) {
            if (this.keys['q'] && !this.skillCooldowns['q']) {
                this.activateSpecialSkill();
            }
            if (this.keys['e'] && !this.skillCooldowns['e']) {
                this.activateSkill('clear_screen');
            }
            if (this.keys['r'] && !this.skillCooldowns['r']) {
                this.activateSkill('slow_time');
            }
            if (this.keys['f'] && !this.skillCooldowns['f']) {
                this.activateSkill('double_fire');
            }
        }

        if (this.player2) {
            if (this.keys2['u'] && !this.skillCooldowns2['u']) {
                this.activateSpecialSkill2();
            }
            if (this.keys2['o'] && !this.skillCooldowns2['o']) {
                this.activateSkill2('clear_screen');
            }
            if (this.keys2['p'] && !this.skillCooldowns2['p']) {
                this.activateSkill2('slow_time');
            }
        }
    }

    activateSpecialSkill2() {
        const skill = this.character2.specialSkill;
        this.skillCooldowns2['u'] = true;
        this.totalSkillUses++;

        this.scheduleTimeout(() => {
            delete this.skillCooldowns2['u'];
        }, skill.cooldown);
        this.playSkillSound();

        switch (this.character2.id) {
            case 'alpha':
                this.player2.invincible = true;
                this.player2.invincibleTimer = 3000;
                this.triggerShake(3, 200);
                break;
            case 'beta':
                this.player2.x = this.width - this.player2.x - this.player2.width;
                this.player2.speed = this.character2.stats.speed * 2;
                this.scheduleTimeout(() => {
                    if (this.player2) {
                        this.player2.speed = this.character2.stats.speed;
                    }
                }, 2000);
                break;
            case 'gamma':
                // 修复：原版从屏幕顶部生成向上飞的子弹（下一帧即出界消失），
                // 改为从机身发射扇形重炮弹幕
                {
                    const gx = this.player2.x + this.player2.width / 2;
                    const gy = this.player2.y;
                    for (let i = -2; i <= 2; i++) {
                        this.bullets.push({
                            x: gx + i * 10 - 2,
                            y: gy,
                            width: 5,
                            height: 14,
                            speed: 12,
                            damage: this.character2.stats.damage * 3,
                            owner: 'player',
                            isPlayer2: true,
                            vx: i * 1.2
                        });
                    }
                }
                break;
            case 'delta':
                this.player2.invisible = true;
                this.player2.invisibleTimer = 3000;
                break;
            case 'omega':
                this.player2.invincible = true;
                this.player2.invincibleTimer = 5000;
                this.enemies.forEach(enemy => {
                    this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'small');
                    // 修复：原版只把 health 置 0，击杀不计分也不推进关卡进度，关卡可能因此卡住
                    this.registerKill(enemy);
                });
                this.enemies = this.enemies.filter(e => e.health > 0);
                this.createExplosion(this.player2.x + this.player2.width / 2, this.player2.y + this.player2.height / 2, 'medium');
                break;
        }
    }

    activateSkill2(skillId) {
        // 修复：原引用不存在的 GAME_DATA.skillConfigs 导致玩家2技能静默失效
        const skillConfig = GAME_DATA.skills.find(s => s.id === skillId);
        if (!skillConfig) return;

        // 冷却按玩家2按键（u/o/p）记录，与 checkSkillInputs 的查询键一致，
        // 否则按住技能键会每帧重复触发
        const cooldownKey = { clear_screen: 'o', slow_time: 'p', double_fire: 'p2f' }[skillId] || skillId;
        this.skillCooldowns2[cooldownKey] = true;
        this.totalSkillUses++;

        this.scheduleTimeout(() => {
            delete this.skillCooldowns2[cooldownKey];
        }, skillConfig.cooldown);
        this.playSkillSound();

        switch (skillId) {
            case 'clear_screen':
                this.enemies.forEach(enemy => {
                    this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'large');
                    if (!this.scoreFrozen && this.gameState === 'playing') {
                        this.score += enemy.score || 10;
                        this.totalKills++;
                    }
                });
                this.enemies = [];
                this.triggerShake(10, 300);
                break;
            case 'slow_time':
                this.enemies.forEach(enemy => {
                    enemy.speed *= 0.3;
                });
                this.scheduleTimeout(() => {
                    this.enemies.forEach(enemy => {
                        enemy.speed *= 3.33;
                    });
                }, 5000);
                break;
        }
    }

    activateSpecialSkill() {
        const skill = this.character.specialSkill;
        this.skillCooldowns['q'] = true;
        this.totalSkillUses++;
        this.checkAchievements();

        this.scheduleTimeout(() => {
            delete this.skillCooldowns['q'];
        }, skill.cooldown);
        this.playSkillSound();

        switch (this.character.id) {
            case 'practicer':
                // 个人练习生：先播放角色展示过场（冻结战场），结束后释放追踪篮球弹幕
                this.startSkillShowcase();
                break;
            case 'alpha':
                this.player.invincible = true;
                this.player.invincibleTimer = 3000;
                this.triggerShake(3, 200);
                break;
            case 'beta':
                this.player.x = this.width - this.player.x - this.player.width;
                this.triggerShake(2, 100);
                break;
            case 'gamma':
                this.enemies.forEach(enemy => {
                    this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'large');
                    this.registerKill(enemy);
                });
                this.enemies = [];
                this.triggerShake(10, 300);
                break;
            case 'delta':
                this.player.invisible = true;
                this.player.invisibleTimer = 3000;
                this.player.speed = this.character.stats.speed * 1.5;
                this.scheduleTimeout(() => {
                    if (this.player) {
                        this.player.speed = this.character.stats.speed;
                    }
                }, 3000);
                break;
            case 'omega':
                this.player.invincible = true;
                this.player.invincibleTimer = 5000;
                this.enemies.forEach(enemy => {
                    this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'boss');
                    this.registerKill(enemy);
                });
                this.enemies = [];
                this.triggerShake(15, 500);
                break;
        }

        this.showSkillNotification(skill.name);
    }

    activateSkill(skillId) {
        const skill = GAME_DATA.skills.find(s => s.id === skillId);
        if (!skill) return;

        this.skillCooldowns[skill.key] = true;
        this.totalSkillUses++;
        this.checkAchievements();

        this.scheduleTimeout(() => {
            delete this.skillCooldowns[skill.key];
        }, skill.cooldown);
        this.playSkillSound();

        switch (skillId) {
            case 'clear_screen':
                this.enemies.forEach(enemy => {
                    this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'medium');
                    this.registerKill(enemy);
                });
                this.enemies = [];
                this.triggerShake(8, 250);
                break;
            case 'slow_time':
                this.activeSkills.push({
                    id: 'slow_time',
                    timer: 5000,
                    effect: (enemy) => { enemy.speed *= 0.5; }
                });
                this.triggerShake(2, 100);
                break;
            case 'double_fire':
                this.player.doubleFire = true;
                this.player.doubleFireTimer = 8000;
                this.triggerShake(2, 100);
                break;
        }

        this.showSkillNotification(skill.name);
    }

    // ==================== 技能展示过场（个人练习生） ====================
    // 参考"按键触发角色展示 1~2 秒过场"的效果：冻结战场 → 舞者滑入弹跳 + 大字标语 →
    // 结束后释放追踪篮球弹幕并恢复战斗。

    startSkillShowcase() {
        this.skillShowcase = { t: 0, dur: 1000 };
        this.practicerBarragePending = true;
        // 设置10秒奥义模式：过场结束后进入强化状态
        this.practicerUltimate = { active: false, timer: 0, dur: 10000, fireTimer: 0, fireInterval: 200 };
    }

    // 过场期间的战场冻结由 update() 顶部守卫实现；这里只负责推进计时与收尾
    updateSkillShowcase(deltaTime) {
        const s = this.skillShowcase;
        s.t += deltaTime;
        if (s.t >= s.dur) {
            this.skillShowcase = null;
            if (this.practicerBarragePending) {
                this.practicerBarragePending = false;
                this.firePracticerBarrage();
                // 激活10秒奥义模式
                if (this.practicerUltimate) {
                    this.practicerUltimate.active = true;
                    this.practicerUltimate.timer = this.practicerUltimate.dur;
                    this.practicerUltimate.fireTimer = 0;
                    this.showSkillNotification('🏀 奥义·鸡你太美！10秒强化');
                }
            }
        }
    }

    // 奥义模式更新：持续10秒，自动发射追踪篮球弹幕
    updatePracticerUltimate(deltaTime) {
        if (!this.practicerUltimate || !this.practicerUltimate.active) return;
        const u = this.practicerUltimate;
        u.timer -= deltaTime;
        u.fireTimer -= deltaTime;
        // 每200ms发射一波追踪篮球
        if (u.fireTimer <= 0) {
            u.fireTimer = u.fireInterval;
            this.firePracticerBarrage();
        }
        // 10秒结束，退出奥义模式
        if (u.timer <= 0) {
            u.active = false;
            this.showSkillNotification('奥义结束');
        }
    }

    // 追踪篮球弹幕：8 发带贴图的"篮球！！"梗图弹，水平散开后各自锁定目标
    firePracticerBarrage() {
        const baseDamage = this.character ? this.character.stats.damage : 2;
        for (let i = 0; i < 8; i++) {
            this.bullets.push({
                x: this.player.x + this.player.width / 2 - 15 + (i - 3.5) * 18,
                y: this.player.y + 10,
                width: 30,
                height: 30,
                speed: 6.5,
                damage: Math.max(2, Math.round(baseDamage * 2 * this.attackMultiplier())),
                owner: 'player',
                homing: true,
                basketball: true,
                spin: Math.random() * Math.PI * 2,
                vx: (i - 3.5) * 1.6
            });
        }
        this.triggerShake(4, 250);
    }

    renderSkillShowcase() {
        const s = this.skillShowcase;
        if (!s) return;
        const p = Math.min(1, s.t / s.dur);
        this.ctx.save();

        const cx = this.width / 2;
        const cy = this.height / 2;

        // 阶段划分：0-0.15 闪白冲击，0.15-0.85 角色展示，0.85-1.0 淡出
        const flashPhase = Math.min(1, s.t / 150);  // 0-150ms
        const showPhase = Math.max(0, Math.min(1, (s.t - 150) / 700));  // 150-850ms
        const fadeOut = Math.max(0, Math.min(1, (s.t - 850) / 150));  // 850-1000ms

        // === 背景：深空暗场 ===
        this.ctx.fillStyle = `rgba(0, 0, 0, ${0.85 * (1 - fadeOut * 0.3)})`;
        this.ctx.fillRect(0, 0, this.width, this.height);

        // === 闪白冲击（开场闪光） ===
        if (flashPhase < 1) {
            const flashAlpha = (1 - flashPhase) * 0.7;
            this.ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
            this.ctx.fillRect(0, 0, this.width, this.height);
        }

        // === 能量光环（角色背后） ===
        if (showPhase > 0) {
            const ringAlpha = showPhase * (1 - fadeOut) * 0.6;
            const ringRadius = 80 + showPhase * 120;
            // 外层光环
            const ring1 = this.ctx.createRadialGradient(cx, cy, ringRadius * 0.3, cx, cy, ringRadius);
            ring1.addColorStop(0, `rgba(255, 100, 50, ${ringAlpha})`);
            ring1.addColorStop(0.5, `rgba(255, 50, 100, ${ringAlpha * 0.5})`);
            ring1.addColorStop(1, 'rgba(255, 50, 100, 0)');
            this.ctx.fillStyle = ring1;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
            this.ctx.fill();

            // 内层光晕
            const ring2 = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, ringRadius * 0.5);
            ring2.addColorStop(0, `rgba(255, 215, 0, ${ringAlpha * 0.4})`);
            ring2.addColorStop(1, 'rgba(255, 215, 0, 0)');
            this.ctx.fillStyle = ring2;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, ringRadius * 0.5, 0, Math.PI * 2);
            this.ctx.fill();
        }

        // === 角色图片：从中心缩放弹出 ===
        const img = this.sprites.practicer_dance;
        if (this.spriteReady(img) && showPhase > 0) {
            // 缩放弹出动画：0.3s 内从0.5放大到1.0，带回弹
            const scaleT = Math.min(1, showPhase / 0.35);
            const bounce = 1 + Math.sin(scaleT * Math.PI) * 0.12;
            const scale = (0.5 + 0.5 * Math.min(1, scaleT * 1.2)) * bounce;
            
            const baseH = this.height * 0.75;
            const baseW = img.naturalWidth / img.naturalHeight * baseH;
            const w = baseW * scale;
            const h = baseH * scale;

            // 轻微摇摆
            const bob = Math.sin(s.t / 100) * 6 * showPhase;
            const rot = Math.sin(s.t / 150) * 0.03 * showPhase;

            this.ctx.save();
            this.ctx.globalAlpha = showPhase * (1 - fadeOut);
            this.ctx.translate(cx, cy + bob);
            this.ctx.rotate(rot);
            
            // 角色发光效果
            this.ctx.shadowColor = '#ff6348';
            this.ctx.shadowBlur = 30 + Math.sin(s.t / 80) * 10;
            
            this.ctx.drawImage(img, -w / 2, -h / 2, w, h);
            this.ctx.shadowBlur = 0;
            this.ctx.restore();
        }

        // === 竖向能量光柱 ===
        if (showPhase > 0.2) {
            const beamAlpha = Math.min(1, (showPhase - 0.2) / 0.3) * (1 - fadeOut) * 0.25;
            const beamGrad = this.ctx.createLinearGradient(cx, 0, cx, this.height);
            beamGrad.addColorStop(0, 'rgba(255, 100, 50, 0)');
            beamGrad.addColorStop(0.3, `rgba(255, 100, 50, ${beamAlpha})`);
            beamGrad.addColorStop(0.5, `rgba(255, 200, 100, ${beamAlpha * 0.8})`);
            beamGrad.addColorStop(0.7, `rgba(255, 100, 50, ${beamAlpha})`);
            beamGrad.addColorStop(1, 'rgba(255, 100, 50, 0)');
            this.ctx.fillStyle = beamGrad;
            this.ctx.fillRect(cx - 60, 0, 120, this.height);
        }

        // === 大字标语：弹跳出现 + 金色描边 ===
        if (showPhase > 0.15) {
            const textAlpha = Math.min(1, (showPhase - 0.15) / 0.25) * (1 - fadeOut);
            const title = '鸡你太美！';
            const pop = Math.min(1, (showPhase - 0.15) / 0.25);
            const titleSize = Math.round(52 * (0.4 + 0.6 * pop));

            this.ctx.save();
            this.ctx.globalAlpha = textAlpha;
            this.ctx.font = `bold ${titleSize}px Arial`;
            this.ctx.textAlign = 'center';
            
            // 文字描边
            this.ctx.strokeStyle = '#ff6348';
            this.ctx.lineWidth = 3;
            this.ctx.strokeText(title, cx, this.height - 65);
            
            // 文字填充
            this.ctx.fillStyle = '#ffd700';
            this.ctx.shadowColor = '#ff4500';
            this.ctx.shadowBlur = 20;
            this.ctx.fillText(title, cx, this.height - 65);
            this.ctx.shadowBlur = 0;
            
            // 副标题
            this.ctx.font = 'bold 18px Arial';
            this.ctx.fillStyle = '#ffffff';
            this.ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
            this.ctx.shadowBlur = 4;
            this.ctx.fillText('唱 · 跳 · rap · 篮球', cx, this.height - 30);
            this.ctx.restore();
        }

        // === 粒子效果 ===
        if (showPhase > 0.3 && !this._showcaseParticles) {
            this._showcaseParticles = [];
            for (let i = 0; i < 20; i++) {
                this._showcaseParticles.push({
                    x: cx + (Math.random() - 0.5) * 200,
                    y: cy + (Math.random() - 0.5) * 200,
                    vx: (Math.random() - 0.5) * 8,
                    vy: (Math.random() - 0.5) * 8,
                    size: Math.random() * 4 + 2,
                    life: 1,
                    color: Math.random() > 0.5 ? '#ffd700' : '#ff6348'
                });
            }
        }
        if (this._showcaseParticles) {
            this._showcaseParticles.forEach(pt => {
                pt.x += pt.vx;
                pt.y += pt.vy;
                pt.life -= 0.025;
                if (pt.life > 0) {
                    this.ctx.save();
                    this.ctx.globalAlpha = pt.life * (1 - fadeOut);
                    this.ctx.fillStyle = pt.color;
                    this.ctx.beginPath();
                    this.ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
                    this.ctx.fill();
                    this.ctx.restore();
                }
            });
            if (fadeOut >= 1) this._showcaseParticles = null;
        }

        this.ctx.restore();
    }
    showSkillNotification(name) {        // 单例显示：先移除旧提醒，防止堆叠遮挡视野
        if (typeof document.querySelector === 'function') {
            const existing = document.querySelector('.skill-notification');
            if (existing && existing.remove) existing.remove();
        }
        const notification = document.createElement('div');
        notification.className = 'skill-notification';
        notification.textContent = name + ' 激活！';
        document.getElementById('gameScreen').appendChild(notification);
        setTimeout(() => {
            notification.remove();
        }, 2000);
    }

    // 道具拾取提醒：7 秒节流（用户要求），避免连续拾取时提醒刷屏挡住敌情
    showItemNotice(name) {
        const now = Date.now();
        if (now - (this.lastItemNoticeAt || 0) < 7000) return;
        this.lastItemNoticeAt = now;
        this.showSkillNotification(name);
    }

    updateActiveSkills(deltaTime) {
        this.activeSkills.forEach((skill, index) => {
            skill.timer -= 16;
            if (skill.timer <= 0) {
                this.activeSkills.splice(index, 1);
            }
        });
    }

    updateBullets() {
        // 使用 filter 替代 forEach + splice，减少数组操作开销
        // 阵营化：玩家子弹向上飞，敌方子弹向下飞（修复敌弹朝天上飞、永不威胁玩家的 bug）
        this.bullets = this.bullets.filter(bullet => {
            // 追踪导弹：水平方向朝上方最近目标逐步转向
            if (bullet.homing) {
                let best = null;
                let bestD = Infinity;
                const candidates = this.boss ? this.enemies.concat([this.boss]) : this.enemies;
                candidates.forEach(target => {
                    if (target.y >= bullet.y) return; // 只追踪上方的目标
                    const dx = target.x + target.width / 2 - bullet.x;
                    const dy = bullet.y - target.y;
                    const d = dx * dx + dy * dy;
                    if (d < bestD) {
                        bestD = d;
                        best = target;
                    }
                });
                if (best) {
                    const dx = best.x + best.width / 2 - bullet.x;
                    bullet.vx = Math.max(-4, Math.min(4, (bullet.vx || 0) + Math.sign(dx) * 0.35));
                }
            }
            if (bullet.owner === 'enemy') {
                // 敌弹默认向下；带 vy 的弹幕（如 Boss 环形弹）按速度矢量飞行
                bullet.y += (bullet.vy !== undefined ? bullet.vy : bullet.speed);
            } else {
                bullet.y -= bullet.speed;
            }
            // 处理带有 vx 的子弹（斜射弹/追踪弹/Boss 瞄准弹）
            if (bullet.vx) {
                bullet.x += bullet.vx;
            }
            return bullet.x > -bullet.width && bullet.x < this.width + bullet.width &&
                   bullet.y > -bullet.height * 2 && bullet.y < this.height + bullet.height * 2;
        });

        // 限制子弹数量防止内存泄漏：超限时优先丢弃最老的敌方子弹，尽量保住玩家火力
        if (this.bullets.length > this.maxBullets) {
            const over = this.bullets.length - this.maxBullets;
            const oldestEnemyBullets = this.bullets.filter(b => b.owner === 'enemy').slice(0, over);
            if (oldestEnemyBullets.length > 0) {
                const drop = new Set(oldestEnemyBullets);
                this.bullets = this.bullets.filter(b => !drop.has(b));
            }
            if (this.bullets.length > this.maxBullets) {
                this.bullets = this.bullets.slice(-this.maxBullets);
            }
        }
    }

    spawnEnemies() {
        if (this.bossActive) return;
        // 纯 Boss 关（enemyCount 0）：Boss 已击败后不再召唤，否则无限 Boss 循环
        if (this.bossDefeated) return;

        const spawnWave = this.level.spawnWave || 3;
        const enemiesPerWave = Math.ceil(this.level.enemyCount / spawnWave);

        const currentWave = Math.min(Math.floor(this.levelEnemiesKilled / enemiesPerWave), spawnWave - 1);
        if (currentWave !== this.currentWave) {
            this.currentWave = currentWave;
            this.enemiesInWave = 0;
        }

        if (this.levelEnemiesKilled >= this.level.enemyCount) {
            if (this.level.boss && !this.bossActive) {
                this.triggerBossCutscene();
            }
            return;
        }

        let waveDifficulty = 1 + currentWave * 0.2;
        let adjustedSpawnRate = this.level.enemySpawnRate * waveDifficulty;

        // 小怪密度全局下调 30%（用户反馈密集影响体验）
        adjustedSpawnRate *= 0.7;
        // 无尽模式：难度随时间爬坡（每分钟生成率+15%，10 分钟封顶 2.5 倍；速度温和提升）
        if (this.isEndlessMode()) {
            const minutes = (Date.now() - this.gameStartTime) / 60000;
            const ramp = 1 + Math.min(minutes, 10) * 0.15;
            adjustedSpawnRate *= ramp;
            waveDifficulty *= Math.sqrt(ramp);
        }

        if (Math.random() < adjustedSpawnRate) {
            // 编队生成：波次越靠后概率越高（对标雷霆战机编队进攻）
            const formationChance = 0.1 + currentWave * 0.05;
            if (Math.random() < formationChance) {
                this.spawnFormation(currentWave, waveDifficulty);
            } else {
                this.spawnSingleEnemy(waveDifficulty);
            }
        }
    }

    // 单个敌机生成（原逻辑 + 武装/移动模式字段）
    spawnSingleEnemy(waveDifficulty) {
        const enemyTypes = GAME_DATA.enemies;
        const typeIndex = Math.min(Math.floor(this.levelEnemiesKilled / 8), enemyTypes.length - 1);
        const enemyType = enemyTypes[typeIndex];

        const isElite = this.level.hasElite && Math.random() < 0.15 + this.currentWave * 0.05;

        const enemy = {
            x: Math.random() * (this.width - 40),
            y: -40,
            width: isElite ? 50 : 40,
            height: isElite ? 50 : 40,
            // 小怪移速全局下调至 0.7 倍（移速过快易死）
            speed: (this.level.enemySpeed.min + Math.random() * (this.level.enemySpeed.max - this.level.enemySpeed.min)) * waveDifficulty * 0.7,
            health: isElite ? enemyType.health * 2 : enemyType.health,
            maxHealth: isElite ? enemyType.health * 2 : enemyType.health,
            type: enemyType.type,
            color: isElite ? '#ff6600' : enemyType.color,
            score: isElite ? enemyType.score * 2 : enemyType.score,
            taunt: null,
            tauntTimer: 0,
            name: isElite ? '精英 ' + enemyType.name : enemyType.name,
            taunts: enemyType.taunts,
            isElite: isElite,
            shootTimer: Math.random() * 60,
            movePattern: 'straight',
            armed: isElite || (enemyType.type === 'bomber' && Math.random() < 0.6)
                || (enemyType.type === 'fighter' && this.currentWave >= 1 && Math.random() < 0.25),
            shootInterval: isElite ? 100 : 150 + Math.random() * 120
        };

        this.enemies.forEach(e => {
            if (Math.abs(e.x - enemy.x) < 60 && Math.abs(e.y - enemy.y) < 60) {
                enemy.x = Math.random() * (this.width - enemy.width);
            }
        });

        this.enemies.push(enemy);
        this.enemiesInWave++;
    }

    // ===== 编队生成（对标雷霆战机）：横排 / V 字 / 正弦蛇行 / 斜切俯冲 =====
    // 编队固定使用当前进度前一档机型：以数量换强度，避免开局即被围剿
    spawnFormation(currentWave, waveDifficulty) {
        const types = GAME_DATA.enemies;
        const typeIndex = Math.max(0, Math.min(Math.floor(this.levelEnemiesKilled / 8) - 1, types.length - 1));
        const enemyType = types[typeIndex];
        const kind = ['line', 'vshape', 'sine', 'swoop'][Math.floor(Math.random() * 4)];
        // 移速全局 0.7 倍
        const speed = (this.level.enemySpeed.min + Math.random() * (this.level.enemySpeed.max - this.level.enemySpeed.min)) * waveDifficulty * 0.7;

        const makeEnemy = (x, y, extra = {}) => {
            this.enemies.push({
                x, y,
                width: 40,
                height: 40,
                speed,
                health: enemyType.health,
                maxHealth: enemyType.health,
                type: enemyType.type,
                color: enemyType.color,
                score: enemyType.score,
                taunt: null,
                tauntTimer: 0,
                name: enemyType.name,
                taunts: enemyType.taunts,
                isElite: false,
                shootTimer: Math.random() * 60,
                movePattern: 'straight',
                armed: enemyType.type === 'elite' || (enemyType.type === 'bomber' && Math.random() < 0.6),
                shootInterval: 150 + Math.random() * 120,
                ...extra
            });
        };

        switch (kind) {
            case 'line': {
                const n = 3 + Math.min(2, currentWave);
                const spacing = 55;
                const startX = Math.random() * Math.max(1, this.width - n * spacing);
                for (let i = 0; i < n; i++) makeEnemy(startX + i * spacing, -40);
                break;
            }
            case 'vshape': {
                const cx = 60 + Math.random() * (this.width - 120);
                [[0, 0], [-55, 40], [55, 40], [-110, 80], [110, 80]].forEach(([dx, dy]) => {
                    makeEnemy(cx + dx, -40 + dy);
                });
                break;
            }
            case 'sine': {
                const baseX = 80 + Math.random() * (this.width - 160);
                const amp = Math.min(60, baseX - 40, this.width - 40 - baseX);
                for (let i = 0; i < 3; i++) {
                    makeEnemy(baseX, -40 - i * 45, {
                        movePattern: 'sine',
                        baseX,
                        sineT: i * 0.9,
                        sineAmp: Math.max(20, amp),
                        sineFreq: 0.035
                    });
                }
                break;
            }
            default: { // swoop 斜切俯冲
                const fromLeft = Math.random() < 0.5;
                for (let i = 0; i < 3; i++) {
                    makeEnemy(fromLeft ? -40 - i * 45 : this.width + 40 + i * 45, -40 - i * 25, {
                        movePattern: 'swoop',
                        vx: fromLeft ? 2.2 : -2.2
                    });
                }
                break;
            }
        }
    }

    isEndlessMode() {
        return !!(this.level && this.level.endless);
    }

    // ==================== 机库成长系统（对标雷霆战机强化） ====================

    loadHangar() {
        const saved = JSON.parse(localStorage.getItem('planeBattleHangar') || 'null');
        if (saved && saved.upgrades) {
            return {
                gold: saved.gold || 0,
                upgrades: {
                    attack: saved.upgrades.attack || 0,
                    hp: saved.upgrades.hp || 0,
                    fireRate: saved.upgrades.fireRate || 0
                }
            };
        }
        return { gold: 0, upgrades: { attack: 0, hp: 0, fireRate: 0 } };
    }

    saveHangar() {
        localStorage.setItem('planeBattleHangar', JSON.stringify(this.hangar));
    }

    // 强化上限 5 级；升级费用递增（base x 当前下一级）
    upgradeCost(stat) {
        const base = { attack: 100, hp: 100, fireRate: 150 }[stat] || 100;
        return base * (this.hangar.upgrades[stat] + 1);
    }

    upgradeStat(stat) {
        if (!(stat in this.hangar.upgrades)) return false;
        if (this.hangar.upgrades[stat] >= 5) return false;
        const cost = this.upgradeCost(stat);
        if (this.hangar.gold < cost) return false;
        this.hangar.gold -= cost;
        this.hangar.upgrades[stat]++;
        this.saveHangar();
        return true;
    }

    // 强化加成倍率：攻击 +10%/级，血量 +15%/级，射速冷却 -6%/级
    attackMultiplier() { return 1 + this.hangar.upgrades.attack * 0.10; }
    hpMultiplier() { return 1 + this.hangar.upgrades.hp * 0.15; }
    cooldownMultiplier() { return 1 - this.hangar.upgrades.fireRate * 0.06; }

    // 击杀获得金币（当局累计，结算时入库）
    earnGold(enemy) {
        this.goldEarned += Math.max(1, Math.round((enemy.score || 10) / 2));
    }

    bankGold() {
        if (this.goldEarned > 0) {
            this.hangar.gold += this.goldEarned;
            this.goldEarned = 0;
            this.saveHangar();
        }
    }

    // ===== 无尽模式：每 100 击杀召唤一个轮换 Boss（循环使用各关 Boss 配置）=====
    // 用阈值累进而非 取模判定：若到达阈值时场上敌人过多，延迟到清场后立即召唤，不会跳过
    updateEndlessMode() {
        if (!this.isEndlessMode() || this.gameState !== 'playing') return;
        if (this.boss || this.bossActive) return;
        if (this.enemiesKilled >= this.nextEndlessBossAt && this.enemies.length <= 3) {
            const bosses = GAME_DATA.levels.filter(l => l.boss).map(l => l.boss);
            const index = Math.floor(this.enemiesKilled / 100 - 1) % bosses.length;
            this.endlessBossConfig = bosses[index];
            this.nextEndlessBossAt += 100;
            this.triggerBossCutscene();
        }
    }

    // ==================== Boss 受击特殊音效（自定义音频槽） ====================
    // 探测 audio/boss_hit.*（多格式），命中后受击时节流播放（默认 350ms 间隔防刷屏）

    probeBossHitSfx() {
        if (this.bossHitSfxProbed) return Promise.resolve(this.bossHitSfxAvailable);
        this.bossHitSfxProbed = true;
        this.bossHitSfxAvailable = false;
        this.bossHitSfxFile = null;
        if (typeof fetch !== 'function' || typeof location === 'undefined') {
            return Promise.resolve(false);
        }
        const candidates = [
            'audio/boss_hit.mp3', 'audio/boss_hit.ogg',
            'audio/boss_hit.wav', 'audio/boss_hit.m4a'
        ];
        const tryNext = (i) => {
            if (i >= candidates.length) return Promise.resolve(false);
            return fetch(candidates[i], { method: 'HEAD' }).then(resp => {
                if (resp.ok) {
                    this.bossHitSfxFile = candidates[i];
                    this.bossHitSfxAvailable = true;
                    return true;
                }
                return tryNext(i + 1);
            }).catch(() => tryNext(i + 1));
        };
        return tryNext(0);
    }

    playBossHitSfx() {
        if (!this.level || !this.level.bossHitSfx) return;
        if (!this.bossHitSfxAvailable) {
            // 懒探测：首次受击时才探测一次
            this.probeBossHitSfx().then(ok => { if (ok) this.playBossHitSfx(); });
            return;
        }
        const now = Date.now();
        if (now - (this.lastBossHitSfxAt || 0) < 350) return; // 节流
        this.lastBossHitSfxAt = now;
        try {
            if (!this.bossHitAudio) {
                this.bossHitAudio = new Audio(this.bossHitSfxFile);
                this.bossHitAudio.volume = this.settings.muted ? 0 : this.settings.volume / 100;
            }
            this.bossHitAudio.currentTime = 0;
            this.bossHitAudio.play().catch(() => {});
        } catch (e) {}
    }

    // ==================== 16:9 宽屏 Boss 战 ====================
    // 宽幕关卡（level.bossWidescreen）在 Boss 登场时把画布从 480x720 切到 1280x720：
    // 实体坐标按比例映射、玩家归中、背景重铸；退出时逆向还原。

    setBossWidescreen(on) {
        if (on === this.bossWidescreenActive) return;
        const canvas = this.canvas;
        if (!canvas) return;
        this.bossWidescreenActive = on;

        const oldW = this.width;
        const newW = on ? 1280 : this.baseWidth;
        const newH = on ? 720 : this.baseHeight;
        const ratio = newW / oldW;
        canvas.width = newW;
        canvas.height = newH;
        this.width = newW;
        this.height = newH;

        // 背景按新尺寸重铸
        this.applyQuality();

        // 实体重定位：玩家归中（双人分列），其余实体按横向比例映射
        if (this.player) {
            this.player.x = Math.max(0, Math.min(this.width - this.player.width,
                this.width / 2 - this.player.width / 2 - (this.player2 ? 60 : 0)));
            this.player.y = Math.min(this.height - this.player.height, this.player.y);
        }
        if (this.player2) {
            this.player2.x = Math.max(0, Math.min(this.width - this.player2.width,
                this.width / 2 + 60));
            this.player2.y = Math.min(this.height - this.player2.height, this.player2.y);
        }
        if (this.boss) {
            this.boss.x = Math.max(0, Math.min(this.width - this.boss.width,
                this.boss.x * ratio));
            this.boss.targetX = Math.max(0, Math.min(this.width - this.boss.width,
                (this.boss.targetX || 0) * ratio));
        }
        this.enemies.forEach(en => {
            en.x *= ratio;
            if (en.baseX !== undefined) en.baseX *= ratio;
        });
        this.items.forEach(it => { it.x *= ratio; });
    }

    triggerBossCutscene() {
        const bossConfig = this.endlessBossConfig || this.level.boss;
        this.gameState = 'cutscene';
        this.cutsceneActive = true;
        this.cutsceneType = 'boss';
        this.cutsceneProgress = 0;
        this.cutsceneText = this.isEndlessMode()
            ? `警报！强敌接近！\nBoss - ${bossConfig.name} 出现！`
            : (this.level.bossIntro || `Boss - ${bossConfig.name} 出现！`);
        this.bossActive = true;
        // Boss 登场仪式：震碎屏幕转场 → （宽幕关）切 16:9 → 全屏影院 → Boss 配乐
        // （顺序不可换：碎裂快照必须截取旧布局画面；宽幕在碎片覆盖下完成切换）
        this.shatterTransition();
        if (this.level && this.level.bossWidescreen) {
            this.setBossWidescreen(true);
        }
        this.enterBossCinema();
        this.startBossMusic();
        this.triggerShake(12, 700);
        this.playNoiseBurst(0.32, 0.4);
    }

    // ===== 震碎屏幕转场：截取当前画面 → 白闪 + 玻璃碎片飞散（带重力下坠），露出下层全屏影院 =====
    shatterTransition() {
        try {
            const canvas = this.canvas;
            if (!canvas || typeof canvas.toDataURL !== 'function' || !document.body) return;
            const rect = canvas.getBoundingClientRect();
            if (!rect || rect.width <= 0) return;
            const dataUrl = canvas.toDataURL('image/png');

            const overlay = document.createElement('div');
            overlay.style.cssText = 'position:fixed;inset:0;z-index:2000;pointer-events:none;';
            const flash = document.createElement('div');
            flash.className = 'shatter-flash';
            overlay.appendChild(flash);

            // 共享抖动网格点：相邻碎片共享边缘 → 玻璃裂纹观感
            const cols = 5, rows = 8;
            const cw = rect.width / cols, ch = rect.height / rows;
            const pts = [];
            for (let j = 0; j <= rows; j++) {
                const row = [];
                for (let i = 0; i <= cols; i++) {
                    const jx = (i === 0 || i === cols) ? 0 : (Math.random() - 0.5) * cw * 0.5;
                    const jy = (j === 0 || j === rows) ? 0 : (Math.random() - 0.5) * ch * 0.5;
                    row.push({ x: i * cw + jx, y: j * ch + jy });
                }
                pts.push(row);
            }
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;

            for (let j = 0; j < rows; j++) {
                for (let i = 0; i < cols; i++) {
                    const p00 = pts[j][i], p10 = pts[j][i + 1], p01 = pts[j + 1][i], p11 = pts[j + 1][i + 1];
                    const left = rect.left + i * cw, top = rect.top + j * ch;
                    const w = cw + 2, h = ch + 2; // 2px 重叠防碎片缝隙露底
                    const shard = document.createElement('div');
                    shard.className = 'shatter-shard';
                    shard.style.left = (left - 1) + 'px';
                    shard.style.top = (top - 1) + 'px';
                    shard.style.width = w + 'px';
                    shard.style.height = h + 'px';
                    shard.style.backgroundImage = `url(${dataUrl})`;
                    shard.style.backgroundSize = `${rect.width}px ${rect.height}px`;
                    shard.style.backgroundPosition = `${-(left - rect.left)}px ${-(top - rect.top)}px`;
                    const toLocal = (p) =>
                        `${(((p.x - (left - 1)) / w) * 100).toFixed(1)}% ${(((p.y - (top - 1)) / h) * 100).toFixed(1)}%`;
                    shard.style.clipPath = `polygon(${toLocal(p00)},${toLocal(p10)},${toLocal(p11)},${toLocal(p01)})`;
                    // 从屏幕中心向外飞散 + 重力下坠 + 随机旋转
                    const dx = left + cw / 2 - cx, dy = top + ch / 2 - cy;
                    const len = Math.hypot(dx, dy) || 1;
                    const dist = 260 + Math.random() * 300;
                    shard.style.setProperty('--tx', `${(dx / len * dist).toFixed(0)}px`);
                    shard.style.setProperty('--ty', `${(dy / len * dist + 150).toFixed(0)}px`);
                    shard.style.setProperty('--rot', `${((Math.random() - 0.5) * 170).toFixed(0)}deg`);
                    shard.style.animationDelay = `${(Math.random() * 0.12).toFixed(2)}s`;
                    overlay.appendChild(shard);
                }
            }
            document.body.appendChild(overlay);
            setTimeout(() => overlay.remove(), 1500);
        } catch (e) {
            // 转场是装饰性的：任何环境下失败都不影响游戏进行
        }
    }

    // 玻璃碎裂爆音：短噪声脉冲 + 带通（静音闸门内，测试环境零输出）
    playNoiseBurst(duration = 0.3, volume = 0.35) {
        if (this.settings.muted || this.settings.volume <= 0) return;
        this.ensureAudio();
        if (!this.audioCtx || !this.masterGain) return;
        try {
            const ctx = this.audioCtx;
            const len = Math.floor(ctx.sampleRate * duration);
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
            }
            const src = ctx.createBufferSource();
            src.buffer = buf;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.value = 2400;
            bp.Q.value = 0.7;
            const g = ctx.createGain();
            g.gain.value = volume;
            src.connect(bp);
            bp.connect(g);
            g.connect(this.masterGain);
            src.start();
        } catch (e) {}
    }

    // ==================== Boss 战全屏影院模式 ====================
    // FLIP 转场：先量取画布原位置 → 切全屏布局 → 施加"反向桥接变换" →
    // 下一帧释放，浏览器动画从原位置丝滑过渡到全屏居中（退出反向同理）。

    enterBossCinema() {
        if (this.bossCinemaActive) return;
        const screen = document.getElementById('gameScreen');
        const cinema = document.getElementById('gameCinema');
        const canvas = this.canvas;
        if (!screen || !cinema || !canvas) return;
        this.bossCinemaActive = true;

        // 计算全屏适配缩放：等比 contain 铺满屏幕高度（HUD 悬浮在画面上层）
        const fitScale = Math.min(
            window.innerWidth / this.width,
            window.innerHeight / this.height
        );
        this.bossCinemaScale = Math.max(0.5, fitScale);

        let bridge = '';
        if (typeof canvas.getBoundingClientRect === 'function') {
            const r0 = canvas.getBoundingClientRect();
            // 先切到全屏布局
            screen.classList.add('boss-cinema');
            cinema.style.setProperty('--boss-scale', this.bossCinemaScale);
            const r1 = canvas.getBoundingClientRect();
            if (r0.width > 0 && r1.width > 0) {
                // 反向桥接：把全屏状态变换回原位置原尺寸
                const dx = (r0.left + r0.width / 2) - (r1.left + r1.width / 2);
                const dy = (r0.top + r0.height / 2) - (r1.top + r1.height / 2);
                const s = r0.width / r1.width;
                bridge = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(4)})`;
                // 无动画落到桥接状态
                canvas.style.transition = 'none';
                canvas.style.transform = bridge;
                void canvas.offsetWidth; // 强制重排
                canvas.style.transition = '';
                // 释放桥接 → 丝滑过渡到全屏
                canvas.style.transform = '';
            }
        } else {
            // 测试环境无布局 API：直接切类
            screen.classList.add('boss-cinema');
            cinema.style.setProperty('--boss-scale', this.bossCinemaScale);
        }

        // 视口尺寸变化时重算适配缩放
        this.bossCinemaResizeHandler = () => {
            if (!this.bossCinemaActive) return;
            const s = Math.max(0.5, Math.min(
                window.innerWidth / this.width,
                window.innerHeight / this.height
            ));
            this.bossCinemaScale = s;
            cinema.style.setProperty('--boss-scale', s);
        };
        window.addEventListener('resize', this.bossCinemaResizeHandler);
    }

    exitBossCinema() {
        if (!this.bossCinemaActive) return;
        const screen = document.getElementById('gameScreen');
        const cinema = document.getElementById('gameCinema');
        const canvas = this.canvas;
        this.bossCinemaActive = false;
        if (this.bossCinemaResizeHandler) {
            window.removeEventListener('resize', this.bossCinemaResizeHandler);
            this.bossCinemaResizeHandler = null;
        }
        if (!screen || !cinema || !canvas) return;

        // 反向 FLIP：当前全屏状态 → 原布局状态
        if (typeof canvas.getBoundingClientRect === 'function'
            && typeof document.getElementById('hudScore')?.getBoundingClientRect === 'function') {
            const r1 = canvas.getBoundingClientRect();
            screen.classList.add('boss-cinema'); // 保持布局以量取桥接目标
            // 临时移除类量取原布局位置（会闪一帧？不会：同帧内恢复）
            screen.classList.remove('boss-cinema');
            const r0 = canvas.getBoundingClientRect();
            screen.classList.add('boss-cinema');
            if (r0.width > 0 && r1.width > 0) {
                const dx = (r0.left + r0.width / 2) - (r1.left + r1.width / 2);
                const dy = (r0.top + r0.height / 2) - (r1.top + r1.height / 2);
                const s = r0.width / r1.width;
                // 从当前全屏状态动画回原位置
                canvas.style.transform = ''; // 先到全屏稳态
                void canvas.offsetWidth;
                canvas.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(4)})`;
                // 动画结束后移除类并清内联（视觉无跳变），随后还原宽幕画布
                clearTimeout(this.bossCinemaExitTimer);
                this.bossCinemaExitTimer = setTimeout(() => {
                    screen.classList.remove('boss-cinema');
                    canvas.style.transform = '';
                    this.setBossWidescreen(false);
                }, 950);
                return;
            }
        }
        screen.classList.remove('boss-cinema');
        canvas.style.transform = '';
        this.setBossWidescreen(false);
    }

    spawnBoss() {
        // 无尽模式轮换 Boss 优先；普通关卡用关卡自带配置
        const bossConfig = this.endlessBossConfig || this.level.boss;
        const size = bossConfig.size || 80;
        this.boss = {
            x: this.width / 2 - size / 2,
            y: -80,
            width: size,
            height: size,
            speed: bossConfig.speed,
            health: bossConfig.health,
            maxHealth: bossConfig.health,
            fireRate: bossConfig.fireRate,
            lastShot: 0,
            pattern: bossConfig.pattern,
            attacks: bossConfig.attacks || ['single'],
            phase2Attacks: bossConfig.phase2Attacks,
            color: bossConfig.color || '#ff0000',
            name: bossConfig.name,
            title: bossConfig.title,
            phase: 1,
            moveTimer: 0,
            targetX: this.width / 2 - size / 2,
            spiralAngle: 0,
            laser: null,
            isCustom: !!bossConfig.custom
        };
        this.triggerShake(5, 500);
    }

    updateEnemies() {
        const hasSlowTime = this.activeSkills.some(s => s.id === 'slow_time');
        const speedMultiplier = hasSlowTime ? 0.5 : 1;

        // 使用 filter 批量处理：多移动模式 + 统一的开火逻辑
        this.enemies = this.enemies.filter(enemy => {
            switch (enemy.movePattern) {
                case 'sine':
                    enemy.sineT += enemy.sineFreq * speedMultiplier;
                    enemy.x = enemy.baseX + Math.sin(enemy.sineT) * enemy.sineAmp;
                    enemy.y += enemy.speed * speedMultiplier;
                    break;
                case 'swoop':
                    enemy.x += enemy.vx * speedMultiplier;
                    enemy.y += enemy.speed * speedMultiplier;
                    break;
                default:
                    enemy.y += enemy.speed * speedMultiplier;
            }

            // 武装敌机开火（仅在屏内且目标在下方时）
            if (enemy.armed && enemy.shootTimer++ > enemy.shootInterval
                && enemy.y > 30 && enemy.y < this.height * 0.7) {
                this.enemyShoot(enemy);
                enemy.shootTimer = 0;
            }

            // 嘲讽气泡：仅特殊嘲讽机会冒泡，每 3.3~6 秒一条，显示 2.5 秒后消失
            enemy.tauntTimer++;
            if (enemy.isTauntMob && enemy.tauntTimer > (enemy.tauntInterval || 240)) {
                enemy.taunt = enemy.taunts[Math.floor(Math.random() * enemy.taunts.length)];
                enemy.tauntDisplay = 150;
                enemy.tauntTimer = 0;
            }
            if (enemy.tauntDisplay > 0) {
                enemy.tauntDisplay--;
                if (enemy.tauntDisplay <= 0) {
                    enemy.taunt = null;
                }
            }

            // 越界（底部漏过 / 斜切飞出侧边）离开战场：扣分
            if (enemy.y > this.height || enemy.x < -80 || enemy.x > this.width + 80) {
                this.deductScore(5);
                return false;
            }
            return true;
        });

        if (this.boss) {
            this.updateBoss(speedMultiplier);
        }
    }

    // ===== 敌机开火：轰炸机三发扇形，其余瞄准玩家单发 =====
    enemyShoot(enemy) {
        // 玩家1阵亡后转而瞄准玩家2
        const target = (!this.playerDead && this.player) ? this.player
                     : (this.player2 || this.player);
        if (!target) return;

        const ex = enemy.x + enemy.width / 2;
        const ey = enemy.y + enemy.height;
        const tx = target.x + target.width / 2;
        const ty = target.y + target.height / 2;
        if (ty <= ey) return; // 目标不在下方，不开火

        if (enemy.type === 'bomber') {
            for (let i = -1; i <= 1; i++) {
                this.bullets.push({
                    x: ex - 4, y: ey,
                    width: 8, height: 8,
                    speed: 2.2,
                    damage: this.DAMAGE.enemyBullet,
                    owner: 'enemy',
                    color: '#c0392b',
                    vx: i * 1.1
                });
            }
            return;
        }

        // 瞄准单发：垂直全速 + 水平偏移近似追踪
        const dx = tx - ex;
        const dy = ty - ey;
        const len = Math.hypot(dx, dy) || 1;
        this.bullets.push({
            x: ex - 2, y: ey,
            width: 4, height: 10,
            speed: 2.6,
            damage: this.DAMAGE.enemyBullet,
            owner: 'enemy',
            color: '#ff4444',
            vx: (dx / len) * 2.1
        });
    }

    updateBoss(speedMultiplier) {
        if (this.boss.y < 50) {
            this.boss.y += 1;
            return;
        }

        this.boss.moveTimer++;
        
        switch (this.boss.pattern) {
            case 'zigzag':
                this.boss.x += Math.sin(this.boss.moveTimer * 0.02) * 2 * speedMultiplier;
                break;
            case 'spiral':
                this.boss.x += Math.cos(this.boss.moveTimer * 0.03) * 1.5 * speedMultiplier;
                this.boss.y += Math.sin(this.boss.moveTimer * 0.02) * 0.5 * speedMultiplier;
                break;
            case 'gravity':
                if (this.boss.moveTimer % 120 === 0) {
                    this.boss.targetX = Math.random() * (this.width - this.boss.width);
                }
                this.boss.x += (this.boss.targetX - this.boss.x) * 0.02;
                break;
            case 'ultimate':
                if (this.boss.moveTimer < 60) {
                    this.boss.x += 3 * speedMultiplier;
                } else if (this.boss.moveTimer < 120) {
                    this.boss.x -= 3 * speedMultiplier;
                } else {
                    this.boss.moveTimer = 0;
                }
                break;
            case 'free': {
                // 自由左右移动：目标点 = 50% 概率贴玩家横向位置 + 50% 随机游走，
                // 缓动逼近 + 速度钳制，呈现"自来熟地游走"的临场感
                if (this.boss.moveTimer % 75 === 0 || this.boss.freeTargetX === undefined) {
                    this.boss.freeTargetX = Math.random() * (this.width - this.boss.width);
                }
                if (!this.playerDead && this.player && Math.random() < 0.4) {
                    this.boss.freeTargetX = this.player.x - this.boss.width / 2;
                }
                const freeDx = this.boss.freeTargetX - this.boss.x;
                const step = Math.max(-2.8, Math.min(2.8, freeDx * 0.05)) * speedMultiplier;
                this.boss.x += step;
                break;
            }
            default:
                this.boss.x += Math.sin(this.boss.moveTimer * 0.02) * 1.5 * speedMultiplier;
        }

        this.boss.x = Math.max(0, Math.min(this.width - this.boss.width, this.boss.x));

        // 激光状态机：预警 → 灼烧（光柱内每帧判定，受无敌帧/护盾保护）
        if (this.boss.laser) {
            const beam = this.boss.laser;
            if (beam.warnTimer > 0) {
                beam.warnTimer--;
            } else if (beam.fireTimer > 0) {
                beam.fireTimer--;
                if (!this.playerDead && !this.player.invincible && !this.player.invisible
                    && Math.abs((this.player.x + this.player.width / 2) - beam.x) < 22) {
                    this.damagePlayer1(this.DAMAGE.bossCharge);
                }
                if (this.player2 && !this.player2.invincible && !this.player2.invisible
                    && Math.abs((this.player2.x + this.player2.width / 2) - beam.x) < 22) {
                    this.damagePlayer2(this.DAMAGE.bossCharge);
                }
            } else {
                this.boss.laser = null;
            }
        }

        if (Date.now() - this.boss.lastShot > this.boss.fireRate) {
            this.boss.lastShot = Date.now();
            this.bossShoot();
        }

        const healthPercent = this.boss.health / this.boss.maxHealth;
        if (healthPercent < 0.3 && this.boss.phase === 1) {
            this.boss.phase = 2;
            this.boss.fireRate *= 0.6;
            this.triggerShake(6, 500);
            this.showSkillNotification(`${this.boss.name} 进入狂暴状态！`);
            // 狂暴瞬间释放一轮环形弹幕作为阶段转换提示
            if ((this.boss.phase2Attacks || []).includes('ring') || this.boss.attacks.length > 0) {
                const savedAttacks = this.boss.attacks;
                this.boss.attacks = ['ring'];
                this.bossShoot();
                this.boss.attacks = savedAttacks;
            }
        }
    }

    bossShoot() {
        // 二阶段（血量<30%）切换专属弹幕形态，不再只是提高射速
        const pool = (this.boss.phase === 2 && this.boss.phase2Attacks)
            ? this.boss.phase2Attacks
            : this.boss.attacks;
        const attack = pool[Math.floor(Math.random() * pool.length)];
        // 玩家1阵亡后，Boss 转而瞄准玩家2；双亡时不会再进入此函数
        const target = (!this.playerDead && this.player) ? this.player
                     : (this.player2 ? this.player2 : this.player);
        const playerCenter = target.x + target.width / 2;
        const bossCenterX = this.boss.x + this.boss.width / 2;
        const bossCenterY = this.boss.y + this.boss.height / 2;

        switch (attack) {
            case 'single':
                this.bullets.push({
                    x: bossCenterX - 3,
                    y: bossCenterY,
                    width: 6,
                    height: 15,
                    speed: 4,
                    damage: this.DAMAGE.bossBullet,
                    owner: 'enemy',
                    color: '#ff0000'
                });
                break;
            case 'spread':
                for (let i = -2; i <= 2; i++) {
                    this.bullets.push({
                        x: bossCenterX - 3,
                        y: bossCenterY,
                        width: 5,
                        height: 12,
                        speed: 3.5,
                        damage: this.DAMAGE.bossBullet,
                        owner: 'enemy',
                        color: '#ff6600',
                        vx: i * 0.5
                    });
                }
                break;
            case 'charge': {
                // 修复：原 atan2(playerCenter - bossCenterX, 0) 计算的是无意义的水平角，
                // 且子弹向上飞。现在朝玩家方向下落（vx 为水平分量）
                const dx = playerCenter - bossCenterX;
                const dy = Math.max(60, (target.y + target.height) - bossCenterY);
                const len = Math.hypot(dx, dy) || 1;
                for (let i = 0; i < 5; i++) {
                    this.scheduleTimeout(() => {
                        if (this.boss) {
                            this.bullets.push({
                                x: this.boss.x + this.boss.width / 2 - 4,
                                y: this.boss.y + this.boss.height,
                                width: 8,
                                height: 8,
                                speed: 5,
                                damage: this.DAMAGE.bossCharge,
                                owner: 'enemy',
                                color: '#ffff00',
                                vx: (dx / len) * 2
                            });
                        }
                    }, i * 100);
                }
                break;
            }
            case 'ring': {
                // 环形弹幕：12 发全向速度矢量弹（速度矢量飞行的视觉冲击波）
                for (let i = 0; i < 12; i++) {
                    const angle = (Math.PI * 2 * i) / 12;
                    this.bullets.push({
                        x: bossCenterX - 4,
                        y: bossCenterY - 4,
                        width: 8,
                        height: 8,
                        speed: 2.4,
                        vy: Math.sin(angle) * 2.4,
                        damage: this.DAMAGE.bossBullet,
                        owner: 'enemy',
                        color: '#ff22aa'
                    });
                }
                break;
            }
            case 'aimed_burst': {
                // 三连瞄准快弹：朝玩家方向瞬时三发
                const dx = playerCenter - bossCenterX;
                const dy = Math.max(60, (target.y + target.height) - bossCenterY);
                const len = Math.hypot(dx, dy) || 1;
                for (let i = -1; i <= 1; i++) {
                    const spreadAngle = i * 0.18;
                    const cos = Math.cos(spreadAngle);
                    const sin = Math.sin(spreadAngle);
                    const ndx = (dx * cos - dy * sin) / len;
                    const ndy = (dx * sin + dy * cos) / len;
                    this.bullets.push({
                        x: bossCenterX - 4,
                        y: bossCenterY,
                        width: 8,
                        height: 8,
                        speed: 4.5,
                        vy: Math.max(1, ndy * 4.5),
                        vx: ndx * 4.5,
                        damage: this.DAMAGE.bossBullet,
                        owner: 'enemy',
                        color: '#ffdd00'
                    });
                }
                break;
            }
            case 'fast_spread': {
                // 高速宽扇形：比普通 spread 更快更宽
                for (let i = -3; i <= 3; i++) {
                    this.bullets.push({
                        x: bossCenterX - 4,
                        y: bossCenterY,
                        width: 6,
                        height: 12,
                        speed: 5,
                        damage: this.DAMAGE.bossBullet,
                        owner: 'enemy',
                        color: '#ff8800',
                        vx: i * 0.9
                    });
                }
                break;
            }
            case 'spiral': {
                // 三臂旋转螺旋弹：每次射击推进旋转角，形成持续螺旋下旋弹幕
                for (let a = 0; a < 3; a++) {
                    const angle = this.boss.spiralAngle + (Math.PI * 2 * a) / 3;
                    const vy = Math.abs(Math.sin(angle)) * 2.4 + 0.9; // 保证向下偏置
                    this.bullets.push({
                        x: bossCenterX - 3 + Math.cos(angle) * 8,
                        y: bossCenterY,
                        width: 6,
                        height: 6,
                        speed: vy,
                        damage: this.DAMAGE.bossBullet,
                        owner: 'enemy',
                        color: '#ff66ff',
                        vx: Math.cos(angle) * 2.4
                    });
                }
                this.boss.spiralAngle += 0.42;
                break;
            }
            case 'laser': {
                // 瞄准激光：在玩家当前位置生成垂直光柱（预警 0.75s → 灼烧 0.67s）
                this.boss.laser = {
                    x: Math.max(20, Math.min(this.width - 20, playerCenter)),
                    warnTimer: 45,
                    fireTimer: 40
                };
                break;
            }
        }
    }

    updateParticles() {
        // 使用 filter 替代 forEach + splice，减少数组操作开销
        this.particles = this.particles.filter(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.gravity || 0;
            p.life -= 0.02;
            p.size *= p.decay || 0.98;
            return p.life > 0 && p.size >= 0.5;
        });

        // 限制粒子数量防止内存泄漏
        if (this.particles.length > this.maxParticles) {
            this.particles = this.particles.slice(-this.maxParticles);
        }
    }

    createParticles(x, y, count, colors, type = 'normal') {
        // 限制每次创建的粒子数量，防止一次创建过多
        const maxCreate = 20;
        const actualCount = Math.min(count, maxCreate);

        for (let i = 0; i < actualCount; i++) {
            const angle = (Math.PI * 2 * i) / actualCount + Math.random() * 0.5;
            const speed = Math.random() * 4 + 2;

            // 尝试从对象池获取粒子
            let particle = this.particlePool.pop();
            if (!particle) {
                particle = {};
            }

            particle.x = x;
            particle.y = y;
            particle.vx = Math.cos(angle) * speed;
            particle.vy = Math.sin(angle) * speed;
            particle.life = 1;
            particle.color = colors[Math.floor(Math.random() * colors.length)];
            particle.size = Math.random() * 4 + 2;
            particle.decay = type === 'spark' ? 0.95 : 0.98;
            particle.gravity = type === 'explosion' ? 0.05 : 0;

            this.particles.push(particle);
        }

        // 如果粒子数量超过上限，回收多余的粒子到对象池
        while (this.particles.length > this.maxParticles) {
            const removed = this.particles.shift();
            if (removed) {
                this.particlePool.push(removed);
            }
        }
    }

    createExplosion(x, y, sizeType) {
        const configs = GAME_DATA.effects.explosions.find(e => e.name === sizeType) || GAME_DATA.effects.explosions[1];
        this.createParticles(x, y, configs.particles, configs.colors, 'explosion');
        this.playExplosionSound();

        const shakeConfig = GAME_DATA.effects.screenShakes.find(s => s.name === sizeType) || GAME_DATA.effects.screenShakes[1];
        this.triggerShake(shakeConfig.intensity, shakeConfig.duration);
    }

    checkCollisions() {
        // 注意：无敌/隐身只豁免"玩家被撞/被弹"判定，绝不能在此整体 return，
        // 否则无敌期间双方子弹命中、Boss 判定会全部停摆（原实现的真实 bug）。

        // 使用标记法替代在 forEach 中 splice，减少数组操作开销
        const bulletsToRemove = new Set();
        const enemiesToRemove = new Set();

        // 阵营化子弹检测：玩家子弹只打敌人/Boss，敌方子弹只打玩家（修复敌弹自伤友军、不打玩家的问题）
        this.bullets.forEach((bullet, bIndex) => {
            if (bulletsToRemove.has(bIndex)) return;

            // ===== 敌方子弹 vs 玩家 =====
            if (bullet.owner === 'enemy') {
                if (!this.playerDead && this.player && !this.player.invincible && !this.player.invisible
                    && this.isColliding(bullet, this.player)) {
                    bulletsToRemove.add(bIndex);
                    this.damagePlayer1(bullet.damage);
                    return;
                }
                if (this.player2 && !this.player2.invincible && !this.player2.invisible
                    && this.isColliding(bullet, this.player2)) {
                    bulletsToRemove.add(bIndex);
                    this.damagePlayer2(bullet.damage);
                }
                return;
            }

            // ===== 玩家子弹（玩家1+玩家2）vs 敌人 =====
            this.enemies.forEach((enemy, eIndex) => {
                if (enemiesToRemove.has(eIndex)) return;

                if (this.isColliding(bullet, enemy)) {
                    enemy.health -= bullet.damage;
                    bulletsToRemove.add(bIndex);
                    this.createHitEffect(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);

                    if (enemy.health <= 0) {
                        const explosionSize = enemy.isElite || enemy.type === 'boss_minion' || enemy.type === 'elite' ? 'large' :
                                             enemy.type === 'bomber' ? 'medium' : 'small';
                        this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, explosionSize);
                        enemiesToRemove.add(eIndex);
                        this.registerKill(enemy);

                        if (enemy.isElite && !this.scoreFrozen) {
                            this.eliteKills++;
                        }
                    } else {
                        this.createParticles(
                            enemy.x + enemy.width / 2,
                            enemy.y + enemy.height / 2,
                            5,
                            [enemy.color],
                            'spark'
                        );
                    }
                }
            });

            // Boss 碰撞检测
            if (this.boss && !bulletsToRemove.has(bIndex) && this.isColliding(bullet, this.boss)) {
                this.boss.health -= bullet.damage;
                bulletsToRemove.add(bIndex);
                this.createHitEffect(this.boss.x + this.boss.width / 2, this.boss.y + this.boss.height / 2, true);
                this.playBossHitSfx();

                this.createParticles(
                    bullet.x + bullet.width / 2,
                    bullet.y + bullet.height / 2,
                    3,
                    ['#ffff00', '#ff8800'],
                    'spark'
                );

                if (this.boss.health <= 0) {
                    this.createBossExplosion();
                    if (!this.scoreFrozen && this.gameState === 'playing') {
                        this.score += 500;
                        this.enemiesKilled++;
                        this.totalBossKills++;
                        this.totalKills++;
                        this.bossTypesKilled.add(this.boss.name);
                        this.goldEarned += 100; // Boss 击杀重金奖励
                        // Boss 必掉双道具：火力 + 修复
                        this.spawnItem('power', this.boss.x + 8, this.boss.y + 20);
                        this.spawnItem('heal', this.boss.x + this.boss.width - 32, this.boss.y + 20);
                    }
                    this.boss = null;
                    this.bossActive = false;
                    this.bossDefeated = true; // 纯 Boss 关防再召唤
                    // Boss 退场：配乐与全屏影院模式还原
                    this.stopBossMusic();
                    this.exitBossCinema();
                    // 无尽模式轮换 Boss 退场后清空临时配置，恢复正常刷怪
                    this.endlessBossConfig = null;
                    this.triggerShake(15, 1000);
                }
            }
        });

        // 批量删除子弹和敌人
        if (bulletsToRemove.size > 0) {
            this.bullets = this.bullets.filter((_, idx) => !bulletsToRemove.has(idx));
        }
        if (enemiesToRemove.size > 0) {
            this.enemies = this.enemies.filter((_, idx) => !enemiesToRemove.has(idx));
        }

        // 敌人与玩家1碰撞检测（阵亡/无敌帧/隐身时豁免被撞判定）
        if (!this.playerDead && !this.player.invincible && !this.player.invisible) {
            this.enemies.forEach((enemy, index) => {
                if (this.isColliding(this.player, enemy)) {
                    this.enemies.splice(index, 1);
                    this.damagePlayer1(this.DAMAGE.crash);
                    return;
                }
            });
        }

        // 敌人与玩家2碰撞检测（无敌帧/隐身时豁免）
        if (this.player2 && !this.player2.invincible && !this.player2.invisible) {
            this.enemies.forEach((enemy, index) => {
                if (this.player2 && this.isColliding(this.player2, enemy)) {
                    this.enemies.splice(index, 1);
                    this.damagePlayer2(this.DAMAGE.crash);
                    return;
                }
            });
        }

        // Boss 与玩家1/玩家2 碰撞检测（阵亡/无敌帧/隐身时豁免）
        if (this.boss && !this.playerDead && !this.player.invincible && !this.player.invisible
            && this.isColliding(this.player, this.boss)) {
            this.damagePlayer1(this.DAMAGE.bossCrash);
        }
        if (this.boss && this.player2 && !this.player2.invincible && !this.player2.invisible
            && this.isColliding(this.player2, this.boss)) {
            this.damagePlayer2(this.DAMAGE.bossCrash);
        }

        // 道具拾取（玩家1/玩家2 均可拾取）
        this.items = this.items.filter(item => {
            let who = null;
            if (!this.playerDead && this.player && this.isColliding(item, this.player)) {
                who = 'p1';
            } else if (this.player2 && this.isColliding(item, this.player2)) {
                who = 'p2';
            }
            if (who) this.applyItem(item.type, who);
            return !who;
        });
    }

    // ===== 玩家1统一受击入口：护盾吸收/爆炸特效/音效/震屏/扣血/无敌帧/死亡结算 =====
    damagePlayer1(amount) {
        if (this.playerDead) return;
        if (this.player.shieldTimer > 0) {
            // 护盾吸收全部伤害（不叠加无敌帧，护盾到期前持续有效）
            this.createParticles(this.player.x + this.player.width / 2, this.player.y + this.player.height / 2,
                8, ['#ffd700', '#ffff00', '#ffaa00'], 'spark');
            this.playHitSound();
            return;
        }
        this.createExplosion(
            this.player.x + this.player.width / 2,
            this.player.y + this.player.height / 2,
            'medium'
        );
        this.player.hp -= amount;
        this.playHitSound();
        this.triggerShake(3, 200);

        if (this.player.hp <= 0) {
            this.player.hp = 0;
            this.handlePlayer1Down();
        } else {
            // 受击无敌帧：1 秒内无法再被命中
            this.player.invincible = true;
            this.player.invincibleTimer = 1000;
        }
    }

    // ===== 玩家2统一受击入口 =====
    damagePlayer2(amount) {
        if (!this.player2) return;
        if (this.player2.shieldTimer > 0) {
            this.createParticles(this.player2.x + this.player2.width / 2, this.player2.y + this.player2.height / 2,
                8, ['#ffd700', '#ffff00', '#ffaa00'], 'spark');
            this.playHitSound();
            return;
        }
        this.createExplosion(
            this.player2.x + this.player2.width / 2,
            this.player2.y + this.player2.height / 2,
            'medium'
        );
        this.player2.hp -= amount;
        this.playHitSound();
        this.triggerShake(3, 200);

        if (this.player2.hp <= 0) {
            this.player2.hp = 0;
            this.handlePlayer2Down();
        } else {
            this.player2.invincible = true;
            this.player2.invincibleTimer = 1000;
        }
    }

    createBossExplosion() {
        const centerX = this.width / 2;
        const centerY = this.height / 3;

        for (let i = 0; i < 50; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 8 + 3;
            this.particles.push({
                x: centerX,
                y: centerY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: Math.random() * 15 + 5,
                life: 1,
                decay: 0.95,
                color: ['#ff0000', '#ff6600', '#ffff00', '#ffffff'][Math.floor(Math.random() * 4)]
            });
        }

        for (let i = 0; i < 30; i++) {
            this.scheduleTimeout(() => {
                this.createExplosion(
                    centerX + (Math.random() - 0.5) * 100,
                    centerY + (Math.random() - 0.5) * 100,
                    'large'
                );
            }, i * 100);
        }
    }

    isColliding(a, b) {
        return a.x < b.x + b.width &&
               a.x + a.width > b.x &&
               a.y < b.y + b.height &&
               a.y + a.height > b.y;
    }

    // ===== 计分闸门：所有加分/击杀/扣分必须经此入口，结算后一律拒绝 =====
    awardScore(points) {
        if (this.scoreFrozen || this.gameState !== 'playing') return;
        this.score += points;
    }

    deductScore(points) {
        if (this.scoreFrozen || this.gameState !== 'playing') return;
        this.score = Math.max(0, this.score - points);
    }

    // 击杀登记：countForLevel=true 时同时推进关卡击杀进度（子弹击杀/角色技）；
    // 技能2 的清屏（activateSkill2 clear_screen）原版只加 totalKills，保持原语义。
    registerKill(enemy, countForLevel = true) {
        if (this.scoreFrozen || this.gameState !== 'playing') return;
        this.bumpCombo();
        // 连击加成：从第 2 连击起每连击 +2% 击杀分，30 连击封顶 +60%（单次击杀无加成）
        const comboBonus = 1 + Math.max(0, Math.min(this.currentCombo - 1, 30)) * 0.02;
        this.awardScore(Math.round((enemy.score || 10) * comboBonus));
        this.enemiesKilled++;
        if (countForLevel) this.levelEnemiesKilled++;
        this.totalKills++;
        if (enemy.isTauntMob) {
            // 嘲讽机必掉一件随机道具（击杀它=必得奖励）
            this.dropRandomItem(enemy);
        } else {
            this.maybeDropItem(enemy);
        }
        this.earnGold(enemy);
    }

    // 嘲讽机击落：必掉随机道具（权重：火力>修复>护盾>炸弹>磁铁/僚机）
    dropRandomItem(enemy) {
        if (this.scoreFrozen || this.gameState !== 'playing') return;
        const roll = Math.random();
        const type = roll < 0.26 ? 'power'
            : roll < 0.48 ? 'heal'
            : roll < 0.66 ? 'shield'
            : roll < 0.78 ? 'bomb'
            : roll < 0.89 ? 'magnet'
            : 'wingman';
        this.spawnItem(type, enemy.x + enemy.width / 2 - 12, enemy.y);
    }

    // ===== 特殊嘲讽小怪 =====
    // 低概率随机出现（平均每 10 秒 1~3 只的期望密度），保底整局至少一只；
    // 它是唯一会冒嘲讽气泡的小怪，击杀必掉道具。
    tauntMobCount() {
        return this.enemies.filter(e => e.isTauntMob).length;
    }

    updateTauntMobSpawner() {
        if (this.gameState !== 'playing' || this.bossActive || !this.level) return;
        if (this.level.boss || this.level.enemyCount === 0) return; // Boss 关与纯 Boss 关不出嘲讽机
        if (this.tauntMobCount() >= 2) return; // 场上同屏上限

        // 保底：普通关卡进度 60% 前必出现一次；无尽模式 45 秒前必出现一次
        if (!this.tauntMobSpawned) {
            const progress = this.level.enemyCount > 900 ? 0 : this.levelEnemiesKilled / this.level.enemyCount;
            const elapsed = (Date.now() - this.gameStartTime) / 1000;
            if (progress >= 0.6 || (this.isEndlessMode() && elapsed >= 45)) {
                this.spawnTauntMob();
                return;
            }
        }

        // 常规生成：0.0035/帧 ≈ 期望 2.1 只/10 秒（落在用户要求的 1~3 次区间）
        if (Math.random() < 0.0035) {
            this.spawnTauntMob();
        }
    }

    spawnTauntMob() {
        const cfg = GAME_DATA.tauntMob;
        const baseX = 60 + Math.random() * (this.width - 120);
        const amp = Math.max(20, Math.min(70, baseX - 50, this.width - 50 - baseX));
        this.enemies.push({
            x: baseX,
            y: -44,
            width: 44,
            height: 44,
            speed: cfg.speed,
            health: cfg.health,
            maxHealth: cfg.health,
            type: 'taunt_mob',
            color: cfg.color,
            score: cfg.score,
            taunt: null,
            tauntTimer: Math.floor(Math.random() * 120),
            // 每 3.3~6 秒冒一次嘲讽气泡（每 10 秒约 1.7~3 次）
            tauntInterval: 200 + Math.floor(Math.random() * 160),
            tauntDisplay: 0,
            name: cfg.name,
            taunts: cfg.taunts,
            isElite: false,
            isTauntMob: true,
            shootTimer: 0,
            movePattern: 'sine',
            baseX,
            sineT: 0,
            sineAmp: amp,
            sineFreq: 0.03,
            armed: false
        });
        this.tauntMobSpawned = true;
        this.showSkillNotification('发现嘲讽机！击落必得道具');
    }

    // ===== 连击登记：窗口时间内连续击杀累计，否则从 1 重新开始 =====
    bumpCombo() {
        const now = Date.now();
        if (this.currentCombo > 0 && now - this.lastKillTime <= this.comboWindow) {
            this.currentCombo++;
        } else {
            this.currentCombo = 1;
        }
        this.lastKillTime = now;
        this.comboTimer = this.comboWindow;
        if (this.currentCombo > this.maxCombo) {
            this.maxCombo = this.currentCombo;
        }
    }

    // ==================== 道具系统（对标雷霆战机：P 火力 / 血包 / 护盾 / 炸弹） ====================

    spawnItem(type, x, y) {
        if (this.items.length >= 12) return; // 场上道具上限，防堆积刷屏
        this.items.push({
            type,
            x: Math.max(0, Math.min(this.width - 24, x)),
            y,
            width: 24,
            height: 24,
            speed: 1.6,
            wobble: Math.random() * Math.PI * 2,
            life: 300 // 5 秒寿命（60fps），未被拾取即消失
        });
    }

    // 击落掉落：精英必掉，普通敌机小概率，Boss 必掉双道具（在 Boss 击杀处单独处理）
    maybeDropItem(enemy) {
        if (this.scoreFrozen || this.gameState !== 'playing') return;
        const x = enemy.x + enemy.width / 2 - 12;
        const y = enemy.y;

        if (enemy.isElite) {
            const roll = Math.random();
            const type = roll < 0.5 ? 'power' : roll < 0.7 ? 'heal' : roll < 0.85 ? 'shield' : 'bomb';
            this.spawnItem(type, x, y);
            return;
        }

        const roll = Math.random();
        if (roll < 0.08) this.spawnItem('power', x, y);
        else if (roll < 0.13) this.spawnItem('heal', x, y);
        else if (roll < 0.16) this.spawnItem('shield', x, y);
        else if (roll < 0.19) this.spawnItem('bomb', x, y);
    }

    updateItems() {
        this.items = this.items.filter(item => {
            // 5 秒寿命：到时未被拾取即消失（最后 1.5 秒闪烁提示）
            item.life--;
            item.y += item.speed;
            item.wobble += 0.05;
            item.x += Math.sin(item.wobble) * 0.4;

            // 磁铁道具：存在激活磁铁的玩家时，附近道具被吸向该玩家
            const magnet = this.getMagnetPlayer(item);
            if (magnet) {
                const dx = (magnet.x + magnet.width / 2) - (item.x + item.width / 2);
                const dy = (magnet.y + magnet.height / 2) - (item.y + item.height / 2);
                const dist = Math.hypot(dx, dy) || 1;
                if (dist < 160) {
                    item.x += (dx / dist) * 3.2;
                    item.y += (dy / dist) * 3.2;
                }
            }

            return item.life > 0 && item.y < this.height + 30;
        });
    }

    // 距道具最近的、处于磁铁激活状态的玩家
    getMagnetPlayer(item) {
        let best = null;
        let bestDist = Infinity;
        const candidates = [];
        if (!this.playerDead && this.player && this.player.magnetTimer > 0) {
            candidates.push(this.player);
        }
        if (this.player2 && this.player2.magnetTimer > 0) {
            candidates.push(this.player2);
        }
        candidates.forEach(p => {
            const d = Math.hypot((p.x + p.width / 2) - (item.x + item.width / 2),
                (p.y + p.height / 2) - (item.y + item.height / 2));
            if (d < bestDist) {
                bestDist = d;
                best = p;
            }
        });
        return bestDist < 160 ? best : null;
    }

    // 玩家实际生效的火力等级：P 道具等级 + 双发技能临时 +1，上限 5
    getWeaponLevel(player) {
        if (!player) return 1;
        return Math.min(5, (player.weaponLevel || 1) + (player.doubleFire ? 1 : 0));
    }

    applyItem(type, who) {
        const target = who === 'p2' ? this.player2 : this.player;
        if (!target) return;

        switch (type) {
            case 'power': {
                const before = target.weaponLevel || 1;
                target.weaponLevel = Math.min(5, before + 1);
                if (target.weaponLevel > before) {
                    this.showItemNotice(`火力升级 Lv.${target.weaponLevel}`);
                } else {
                    this.showItemNotice('火力已满级');
                }
                break;
            }
            case 'heal':
                target.hp = Math.min(target.maxHp, target.hp + this.DAMAGE.heal);
                this.showItemNotice(`修复 +${this.DAMAGE.heal}`);
                break;
            case 'shield':
                target.shieldTimer = 6000;
                this.showItemNotice('能量护盾 6 秒');
                break;
            case 'magnet':
                target.magnetTimer = 8000;
                this.showItemNotice('道具磁铁 8 秒');
                break;
            case 'wingman':
                target.wingmanTimer = 15000;
                target.wingmanLastShot = 0;
                this.showItemNotice('僚机加入 15 秒');
                break;
            case 'bomb':
                this.detonateBomb();
                break;
        }
        this.playSkillSound();
        this.createParticles(target.x + target.width / 2, target.y, 12, ['#ffff00', '#00ffff', '#ffaa00'], 'spark');
    }

    // 炸弹道具：清空全部敌弹 + 屏上敌人受 5 点重创（击杀正常登记）
    detonateBomb() {
        this.bullets = this.bullets.filter(b => b.owner !== 'enemy');
        const survivors = [];
        this.enemies.forEach(enemy => {
            this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'medium');
            enemy.health -= 5;
            if (enemy.health <= 0) {
                this.registerKill(enemy);
            } else {
                survivors.push(enemy);
            }
        });
        this.enemies = survivors;
        this.triggerShake(10, 400);
    }

    // ===== 玩家阵亡处理：双人模式须两架均死亡才结算 =====
    handlePlayer1Down() {
        if (this.isCoopMode && this.player2) {
            // 玩家2仍在作战：玩家1标记阵亡，游戏继续
            this.playerDead = true;
        } else {
            this.endGame(false);
        }
    }

    handlePlayer2Down() {
        this.player2 = null;
        // 玩家1已阵亡 → 两架均死亡，进入结算
        if (this.playerDead) {
            this.endGame(false);
        }
    }

    checkLevelComplete() {
        if (!this.boss && !this.bossActive && this.levelEnemiesKilled >= this.level.enemyCount && this.enemies.length === 0) {
            this.endGame(true);
        }
    }

    endGame(win) {
        // 防重入：一局只允许结算一次（碰撞/通关检测可能在同帧或后续帧重复触发）
        if (this.gameState !== 'playing') return;

        // Boss 战遗留状态还原（影院模式/配乐）
        this.stopBossMusic();
        this.exitBossCinema();

        // ① 立即冻结计分：此后 awardScore/registerKill 全部拒绝，
        //    同帧残留的子弹命中、技能清屏、敌人越界扣分均不再生效
        this.scoreFrozen = true;

        // ② 终止残留定时任务与持续技能（慢速恢复、Boss爆炸级联、技能冷却回调等），
        //    防止它们在结算过场期间继续篡改游戏状态
        this.clearPendingTimeouts();
        this.activeSkills = [];
        this.skillCooldowns = {};
        this.skillCooldowns2 = {};

        this.gameState = 'cutscene';
        this.cutsceneActive = true;
        this.cutsceneType = 'outro';
        this.cutsceneProgress = 0;
        this.cutsceneText = this.level.outro;

        // 配乐：结算过场淡回菜单场景（outro + 结算页氛围归于平静）
        this.playMusicScene('menu');

        // 金币入库：胜利/失败均可获得当局金币（防重入闸门内，只结算一次）
        const earnedGold = this.goldEarned;
        this.bankGold();

        if (win) {
            this.completedLevels.add(this.level.id);
            this.checkAchievements();
        }

        // 结算数据暂存，由 outro 过场播放完毕后统一展示（updateCutscene 中触发）
        this.pendingResult = {
            win: win,
            score: this.score,
            enemiesKilled: this.enemiesKilled,
            goldEarned: earnedGold,
            level: this.level.id,
            character: this.character.id,
            username: this.username
        };
    }

    showResult(result) {
        this.saveScore(result);
        this.setScreen('result');

        document.getElementById('resultTitle').textContent = result.win ? '胜利！'
            : (this.isEndlessMode() ? '挑战结束！' : '失败');
        document.getElementById('resultScore').textContent = result.score;
        document.getElementById('resultKills').textContent = result.enemiesKilled;
        document.getElementById('resultLevel').textContent = this.level.name;
        const goldEl = document.getElementById('resultGold');
        if (goldEl) goldEl.textContent = `+${result.goldEarned || 0}（共 ${this.hangar.gold}）`;

        if (result.win) {
            this.playVictoryAnimation();
        }
    }

    playVictoryAnimation() {
        const canvas = this.canvas;
        const ctx = this.ctx;
        let frame = 0;

        const animate = () => {
            frame++;
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            for (let i = 0; i < 50; i++) {
                const x = canvas.width / 2 + Math.cos(frame * 0.05 + i) * (100 + frame * 2);
                const y = canvas.height / 2 + Math.sin(frame * 0.05 + i) * (100 + frame * 2);
                const size = Math.sin(frame * 0.1 + i) * 5 + 5;

                ctx.fillStyle = `hsl(${i * 7}, 100%, 50%)`;
                ctx.globalAlpha = 1 - (frame / 100);
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.globalAlpha = 1;

            if (frame < 100) {
                requestAnimationFrame(animate);
            }
        };

        animate();
    }

    saveScore(result) {
        const scores = JSON.parse(localStorage.getItem('planeBattleScores') || '[]');
        scores.push({
            username: result.username,
            score: result.score,
            level: result.level,
            character: result.character,
            date: new Date().toISOString()
        });

        scores.sort((a, b) => b.score - a.score);
        localStorage.setItem('planeBattleScores', JSON.stringify(scores.slice(0, 20)));
    }

    render() {
        this.ctx.save();
        this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);

        if (this.level) {
            const bgGradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
            bgGradient.addColorStop(0, this.level.bgColor[0]);
            bgGradient.addColorStop(1, this.level.bgColor[1]);
            this.ctx.fillStyle = bgGradient;
        } else {
            this.ctx.fillStyle = '#0c0c1e';
        }
        this.ctx.fillRect(0, 0, this.width, this.height);

        this.renderNebula();
        this.renderStars();
        this.renderAsteroids();
        this.renderItems();
        this.renderBullets();
        this.renderEnemies();
        this.renderBoss();
        this.renderPlayer();
        if (this.player2) {
            this.renderPlayer2();
        }
        this.renderParticles();
        this.renderHitEffects();
        // 技能展示过场：最上层渲染
        if (this.skillShowcase) {
            this.renderSkillShowcase();
        }

        this.ctx.restore();
        this.updateHUD();
    }

    // 道具渲染：精灵图 + 字母标识（P 火力 / ♥ 修复 / 盾 护盾 / B 炸弹 / 磁 磁铁 / 僚 僚机）
    renderItems() {
        const cfg = {
            power:  { color: '#00e5ff', label: 'P', sprite: 'item_power' },
            heal:   { color: '#2ecc71', label: '♥', sprite: 'item_heal' },
            shield: { color: '#ffd700', label: '盾', sprite: 'item_shield' },
            bomb:   { color: '#ff4757', label: 'B', sprite: 'item_bomb' },
            magnet: { color: '#ffdd33', label: '磁', sprite: 'item_magnet' },
            wingman:{ color: '#26de81', label: '僚', sprite: 'item_wingman' }
        };

        this.items.forEach(item => {
            const style = cfg[item.type] || cfg.power;
            const cx = item.x + item.width / 2;
            const cy = item.y + item.height / 2;

            // 最后 1.5 秒闪烁提示即将消失
            const blinking = item.life < 90;
            const alpha = blinking ? 0.35 + 0.65 * Math.abs(Math.sin(item.life * 0.25)) : 1;
            this.ctx.save();
            this.ctx.globalAlpha = alpha;

            const glow = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, 20);
            glow.addColorStop(0, style.color + '66');
            glow.addColorStop(1, 'transparent');
            this.ctx.fillStyle = glow;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, 20, 0, Math.PI * 2);
            this.ctx.fill();

            const itemSprite = this.sprites[style.sprite];
            if (this.spriteReady(itemSprite)) {
                this.ctx.drawImage(itemSprite, item.x - 2, item.y - 2, item.width + 4, item.height + 4);
                this.ctx.fillStyle = '#fff';
                this.ctx.font = 'bold 11px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText(style.label, cx, cy + 1);
                this.ctx.textBaseline = 'alphabetic';
            } else {
                this.ctx.fillStyle = 'rgba(10, 10, 30, 0.85)';
                this.ctx.strokeStyle = style.color;
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.roundRect(item.x, item.y, item.width, item.height, 6);
                this.ctx.fill();
                this.ctx.stroke();

                this.ctx.fillStyle = style.color;
                this.ctx.font = 'bold 14px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText(style.label, cx, cy + 1);
                this.ctx.textBaseline = 'alphabetic';
            }
            this.ctx.restore();
        });
    }

    renderStars() {
        this.stars.forEach(star => {
            const alpha = (0.5 + Math.sin(star.twinkle) * 0.5) * star.brightness;
            this.ctx.fillStyle = star.color.replace('ff', Math.floor(alpha * 255).toString(16).padStart(2, '0'));
            this.ctx.beginPath();
            this.ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }

    renderNebula() {
        if (!this.level || (this.level.bgStyle !== 'nebula' && this.level.bgStyle !== 'darkmatter' && this.level.bgStyle !== 'infinite')) {
            return;
        }

        this.nebulaParticles.forEach(nebula => {
            const scale = 0.8 + Math.sin(nebula.pulse) * 0.2;
            const size = nebula.size * scale;
            const gradient = this.ctx.createRadialGradient(
                nebula.x, nebula.y, 0,
                nebula.x, nebula.y, size
            );
            gradient.addColorStop(0, nebula.color);
            gradient.addColorStop(1, 'transparent');
            this.ctx.fillStyle = gradient;
            this.ctx.beginPath();
            this.ctx.arc(nebula.x, nebula.y, size, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }

    renderAsteroids() {
        if (!this.level || (this.level.bgStyle !== 'asteroids' && this.level.bgStyle !== 'station')) {
            return;
        }

        this.asteroids.forEach(asteroid => {
            this.ctx.save();
            this.ctx.translate(asteroid.x, asteroid.y);
            this.ctx.rotate(asteroid.rotation);
            this.ctx.fillStyle = asteroid.color;

            const sides = 7;
            this.ctx.beginPath();
            for (let i = 0; i < sides; i++) {
                const angle = (Math.PI * 2 * i) / sides;
                const r = asteroid.size * (0.7 + Math.sin(i * 1.5) * 0.3);
                const x = Math.cos(angle) * r;
                const y = Math.sin(angle) * r;
                if (i === 0) this.ctx.moveTo(x, y);
                else this.ctx.lineTo(x, y);
            }
            this.ctx.closePath();
            this.ctx.fill();
            this.ctx.restore();
        });
    }

    renderBoss() {
        if (!this.boss) return;

        // 激光光柱在 renderBossHealthBar 内绘制（世界坐标，画于机体上下层均可）
        this.ctx.save();
        const x = this.boss.x + this.boss.width / 2;
        const y = this.boss.y + this.boss.height / 2;
        this.ctx.translate(x, y);

        const scale = this.boss.y < 50 ? 0.5 + (this.boss.y / 50) * 0.5 : 1;
        this.ctx.scale(scale, scale);

        const color = this.boss.color || '#ff0000';
        this.ctx.shadowColor = color;
        this.ctx.shadowBlur = 30 + Math.sin(Date.now() * 0.005) * 10;

        // Boss 精灵图优先，未加载回退矢量
        const bossSprite = this.sprites['boss_' + this.boss.name];
        if (this.spriteReady(bossSprite)) {
            // 自定义贴图正立不翻转、等比放大到判定框 1.3 倍（更震撼）；
            // Kenney 素材原图朝上需垂直翻转
            const isCustom = !!this.boss.isCustom;
            const box = isCustom ? this.boss.width * 1.3 : 116;
            const nw = bossSprite.naturalWidth || box;
            const nh = bossSprite.naturalHeight || box;
            const fit = Math.min(box / nw, box / nh);
            const dw = nw * fit;
            const dh = nh * fit;
            this.ctx.save();
            if (!isCustom) {
                this.ctx.scale(1, -1);
            }
            this.ctx.drawImage(bossSprite, -dw / 2, -dh / 2, dw, dh);
            this.ctx.restore();
            this.ctx.shadowBlur = 0;
            this.ctx.restore();
            this.renderBossHealthBar();
            return;
        }

        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.moveTo(0, -40);
        this.ctx.lineTo(-35, -15);
        this.ctx.lineTo(-40, 25);
        this.ctx.lineTo(-25, 40);
        this.ctx.lineTo(25, 40);
        this.ctx.lineTo(40, 25);
        this.ctx.lineTo(35, -15);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = this.adjustColor(color, -50);
        this.ctx.beginPath();
        this.ctx.moveTo(0, -30);
        this.ctx.lineTo(-25, -5);
        this.ctx.lineTo(-28, 30);
        this.ctx.lineTo(0, 38);
        this.ctx.lineTo(28, 30);
        this.ctx.lineTo(25, -5);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.shadowColor = '#ffaa00';
        this.ctx.shadowBlur = 25;
        const cockpitGradient = this.ctx.createRadialGradient(0, -15, 0, 0, -15, 15);
        cockpitGradient.addColorStop(0, '#ffaa00');
        cockpitGradient.addColorStop(1, '#aa6600');
        this.ctx.fillStyle = cockpitGradient;
        this.ctx.beginPath();
        this.ctx.ellipse(0, -15, 12, 18, 0, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.shadowBlur = 0;
        this.ctx.fillStyle = '#333';
        this.ctx.beginPath();
        this.ctx.arc(-5, -18, 3, 0, Math.PI * 2);
        this.ctx.arc(5, -18, 3, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.fillStyle = '#ff3333';
        this.ctx.beginPath();
        this.ctx.moveTo(-35, -10);
        this.ctx.lineTo(-45, -5);
        this.ctx.lineTo(-42, 15);
        this.ctx.lineTo(-30, 8);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.beginPath();
        this.ctx.moveTo(35, -10);
        this.ctx.lineTo(45, -5);
        this.ctx.lineTo(42, 15);
        this.ctx.lineTo(30, 8);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.restore();

        this.renderBossHealthBar();
    }

    renderBossHealthBar() {
        if (!this.boss) return;

        // Boss 瞄准激光：红色虚线预警 → 白芯红晕光柱灼烧
        const beam = this.boss.laser;
        if (beam) {
            const topY = this.boss.y + this.boss.height;
            if (beam.warnTimer > 0) {
                const blink = Math.floor(Date.now() / 90) % 2 === 0;
                if (blink) {
                    this.ctx.save();
                    this.ctx.strokeStyle = 'rgba(255, 60, 60, 0.85)';
                    this.ctx.lineWidth = 2;
                    this.ctx.setLineDash([8, 8]);
                    this.ctx.beginPath();
                    this.ctx.moveTo(beam.x, topY);
                    this.ctx.lineTo(beam.x, this.height);
                    this.ctx.stroke();
                    this.ctx.restore();
                }
            } else {
                const coreW = 10;
                this.ctx.save();
                const beamGradient = this.ctx.createLinearGradient(beam.x - 22, 0, beam.x + 22, 0);
                beamGradient.addColorStop(0, 'rgba(255, 40, 40, 0)');
                beamGradient.addColorStop(0.5, 'rgba(255, 60, 60, 0.55)');
                beamGradient.addColorStop(1, 'rgba(255, 40, 40, 0)');
                this.ctx.fillStyle = beamGradient;
                this.ctx.fillRect(beam.x - 22, topY, 44, this.height - topY);
                this.ctx.fillStyle = '#fff';
                this.ctx.shadowColor = '#ff4444';
                this.ctx.shadowBlur = 14;
                this.ctx.fillRect(beam.x - coreW / 2, topY, coreW, this.height - topY);
                this.ctx.restore();
            }
        }

        const barWidth = 200;
        const barHeight = 15;
        const x = this.width / 2 - barWidth / 2;
        const y = 60;

        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.fillRect(x, y, barWidth, barHeight);

        const healthPercent = this.boss.health / this.boss.maxHealth;
        const gradient = this.ctx.createLinearGradient(x, y, x + barWidth, y);
        
        if (healthPercent > 0.5) {
            gradient.addColorStop(0, '#00ff00');
            gradient.addColorStop(1, '#88ff88');
        } else if (healthPercent > 0.25) {
            gradient.addColorStop(0, '#ffff00');
            gradient.addColorStop(1, '#ffaa00');
        } else {
            gradient.addColorStop(0, '#ff0000');
            gradient.addColorStop(1, '#ff4444');
        }

        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(x, y, barWidth * healthPercent, barHeight);

        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x, y, barWidth, barHeight);

        this.ctx.fillStyle = '#fff';
        this.ctx.font = 'bold 12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(`${this.boss.name} - ${Math.floor(healthPercent * 100)}%`, this.width / 2, y - 8);
    }

    adjustColor(color, amount) {
        const hex = color.replace('#', '');
        const r = Math.max(0, Math.min(255, parseInt(hex.substr(0, 2), 16) + amount));
        const g = Math.max(0, Math.min(255, parseInt(hex.substr(2, 2), 16) + amount));
        const b = Math.max(0, Math.min(255, parseInt(hex.substr(4, 2), 16) + amount));
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }

    renderPlayer() {
        if (!this.player || !this.character || this.playerDead) return;

        this.ctx.save();
        this.ctx.translate(this.player.x + this.player.width / 2, this.player.y + this.player.height / 2);

        if (this.player.invincible && Math.floor(Date.now() / 100) % 2 === 0) {
            this.ctx.globalAlpha = 0.5;
        }

        if (this.player.invisible) {
            this.ctx.globalAlpha = 0.3;
        }

        const char = this.character;
        const colors = GAME_DATA.characterColors[char.id] || GAME_DATA.characterColors.default;

        // 僚机（玩家1 左侧）：先于本机绘制
        if (this.player.wingmanTimer > 0) {
            const wingmanSprite = this.sprites['player_' + char.id];
            this.ctx.save();
            this.ctx.translate(-40, 16);
            this.ctx.scale(0.5, 0.5);
            if (this.spriteReady(wingmanSprite)) {
                this.ctx.drawImage(wingmanSprite, -25, -25, 50, 50);
            } else {
                this.ctx.fillStyle = colors.glow;
                this.ctx.beginPath();
                this.ctx.moveTo(0, -20);
                this.ctx.lineTo(-13, 12);
                this.ctx.lineTo(13, 12);
                this.ctx.closePath();
                this.ctx.fill();
            }
            this.ctx.restore();
        }

        // 奥义模式：个人练习生使用practicer_dance.png作为战机图片
        let playerSprite;
        if (this.practicerUltimate && this.practicerUltimate.active && char.id === 'practicer') {
            playerSprite = this.sprites.practicer_dance;
        } else {
            playerSprite = this.sprites['player_' + char.id];
        }
        if (this.spriteReady(playerSprite)) {
            this.ctx.shadowColor = colors.glow;
            this.ctx.shadowBlur = 15;
            this.ctx.drawImage(playerSprite, -27, -27, 54, 54);
            this.ctx.shadowBlur = 0;
            this.renderEngines(0, 0);
            this.ctx.restore();
            return;
        }

        this.ctx.shadowColor = colors.glow;
        this.ctx.shadowBlur = 15;

        const cx = 0, cy = 0;

        const bodyGradient = this.ctx.createLinearGradient(cx, cy - 25, cx, cy + 25);
        bodyGradient.addColorStop(0, colors.bodyLight);
        bodyGradient.addColorStop(0.4, colors.bodyMain);
        bodyGradient.addColorStop(1, colors.bodyDark);

        this.ctx.fillStyle = bodyGradient;
        this.ctx.beginPath();
        this.ctx.moveTo(cx, cy - 24);
        this.ctx.lineTo(cx - 16, cy - 6);
        this.ctx.lineTo(cx - 22, cy + 3);
        this.ctx.lineTo(cx - 20, cy + 16);
        this.ctx.lineTo(cx - 10, cy + 22);
        this.ctx.lineTo(cx + 10, cy + 22);
        this.ctx.lineTo(cx + 20, cy + 16);
        this.ctx.lineTo(cx + 22, cy + 3);
        this.ctx.lineTo(cx + 16, cy - 6);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = colors.bodyDark;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 14, cy - 2);
        this.ctx.lineTo(cx - 18, cy + 14);
        this.ctx.lineTo(cx - 8, cy + 20);
        this.ctx.lineTo(cx, cy + 8);
        this.ctx.lineTo(cx + 8, cy + 20);
        this.ctx.lineTo(cx + 18, cy + 14);
        this.ctx.lineTo(cx + 14, cy - 2);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = colors.bodyLight;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 12, cy + 2);
        this.ctx.lineTo(cx - 16, cy - 4);
        this.ctx.lineTo(cx + 16, cy - 4);
        this.ctx.lineTo(cx + 12, cy + 2);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.shadowColor = colors.cockpitGlow;
        this.ctx.shadowBlur = 20;
        const cockpitGradient = this.ctx.createRadialGradient(cx, cy - 6, 0, cx, cy - 6, 10);
        cockpitGradient.addColorStop(0, colors.cockpit);
        cockpitGradient.addColorStop(1, colors.cockpitDark);
        this.ctx.fillStyle = cockpitGradient;
        this.ctx.beginPath();
        this.ctx.ellipse(cx, cy - 6, 7, 11, 0, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.shadowBlur = 0;

        this.ctx.fillStyle = colors.detail;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 6, cy + 10);
        this.ctx.lineTo(cx - 4, cy + 18);
        this.ctx.lineTo(cx + 4, cy + 18);
        this.ctx.lineTo(cx + 6, cy + 10);
        this.ctx.closePath();
        this.ctx.fill();

        const flameHeight = 12 + Math.random() * 8;
        this.ctx.fillStyle = colors.flameOuter;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 6, cy + 22);
        this.ctx.lineTo(cx, cy + 22 + flameHeight);
        this.ctx.lineTo(cx + 6, cy + 22);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = colors.flameInner;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 3, cy + 22);
        this.ctx.lineTo(cx, cy + 22 + flameHeight * 0.7);
        this.ctx.lineTo(cx + 3, cy + 22);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.shadowColor = colors.flameInner;
        this.ctx.shadowBlur = 10;
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 1, cy + 22);
        this.ctx.lineTo(cx, cy + 22 + flameHeight * 0.4);
        this.ctx.lineTo(cx + 1, cy + 22);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.shadowBlur = 0;

        this.ctx.restore();
    }

    renderPlayer2() {
        if (!this.player2 || !this.character2) return;

        this.ctx.save();
        this.ctx.translate(this.player2.x + this.player2.width / 2, this.player2.y + this.player2.height / 2);

        if (this.player2.invincible && Math.floor(Date.now() / 100) % 2 === 0) {
            this.ctx.globalAlpha = 0.5;
        }

        if (this.player2.invisible) {
            this.ctx.globalAlpha = 0.3;
        }

        const char = this.character2;
        const colors = GAME_DATA.characterColors[char.id] || GAME_DATA.characterColors.default;

        // 僚机（玩家2 右侧）
        if (this.player2.wingmanTimer > 0) {
            const wingmanSprite = this.sprites['player_' + char.id];
            this.ctx.save();
            this.ctx.translate(40, 16);
            this.ctx.scale(0.5, 0.5);
            if (this.spriteReady(wingmanSprite)) {
                this.ctx.drawImage(wingmanSprite, -25, -25, 50, 50);
            } else {
                this.ctx.fillStyle = colors.glow;
                this.ctx.beginPath();
                this.ctx.moveTo(0, -20);
                this.ctx.lineTo(-13, 12);
                this.ctx.lineTo(13, 12);
                this.ctx.closePath();
                this.ctx.fill();
            }
            this.ctx.restore();
        }

        // 精灵图优先，未加载完成回退矢量
        const player2Sprite = this.sprites['player_' + char.id];
        if (this.spriteReady(player2Sprite)) {
            this.ctx.shadowColor = colors.glow;
            this.ctx.shadowBlur = 15;
            this.ctx.drawImage(player2Sprite, -27, -27, 54, 54);
            this.ctx.shadowBlur = 0;
            this.renderEngines(0, 0);
            this.ctx.restore();
            return;
        }

        this.ctx.shadowColor = colors.glow;
        this.ctx.shadowBlur = 15;

        const cx = 0, cy = 0;

        const bodyGradient = this.ctx.createLinearGradient(cx, cy - 25, cx, cy + 25);
        bodyGradient.addColorStop(0, colors.bodyLight);
        bodyGradient.addColorStop(0.4, colors.bodyMain);
        bodyGradient.addColorStop(1, colors.bodyDark);

        this.ctx.fillStyle = bodyGradient;
        this.ctx.beginPath();
        this.ctx.moveTo(cx, cy - 24);
        this.ctx.lineTo(cx - 16, cy - 6);
        this.ctx.lineTo(cx - 22, cy + 3);
        this.ctx.lineTo(cx - 20, cy + 16);
        this.ctx.lineTo(cx - 10, cy + 22);
        this.ctx.lineTo(cx + 10, cy + 22);
        this.ctx.lineTo(cx + 20, cy + 16);
        this.ctx.lineTo(cx + 22, cy + 3);
        this.ctx.lineTo(cx + 16, cy - 6);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = colors.bodyDark;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 14, cy - 2);
        this.ctx.lineTo(cx - 18, cy + 14);
        this.ctx.lineTo(cx - 8, cy + 20);
        this.ctx.lineTo(cx, cy + 8);
        this.ctx.lineTo(cx + 8, cy + 20);
        this.ctx.lineTo(cx + 18, cy + 14);
        this.ctx.lineTo(cx + 14, cy - 2);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = colors.bodyLight;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 12, cy + 2);
        this.ctx.lineTo(cx - 16, cy - 4);
        this.ctx.lineTo(cx + 16, cy - 4);
        this.ctx.lineTo(cx + 12, cy + 2);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.shadowColor = colors.cockpitGlow;
        this.ctx.shadowBlur = 20;
        const cockpitGradient = this.ctx.createRadialGradient(cx, cy - 6, 0, cx, cy - 6, 10);
        cockpitGradient.addColorStop(0, colors.cockpit);
        cockpitGradient.addColorStop(1, colors.cockpitDark);
        this.ctx.fillStyle = cockpitGradient;
        this.ctx.beginPath();
        this.ctx.ellipse(cx, cy - 6, 7, 11, 0, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.shadowBlur = 0;

        this.ctx.fillStyle = colors.detail;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 6, cy + 10);
        this.ctx.lineTo(cx - 4, cy + 18);
        this.ctx.lineTo(cx + 4, cy + 18);
        this.ctx.lineTo(cx + 6, cy + 10);
        this.ctx.closePath();
        this.ctx.fill();

        const flameHeight = 12 + Math.random() * 8;
        this.ctx.fillStyle = colors.flameOuter;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 6, cy + 22);
        this.ctx.lineTo(cx, cy + 22 + flameHeight);
        this.ctx.lineTo(cx + 6, cy + 22);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.fillStyle = colors.flameInner;
        this.ctx.beginPath();
        this.ctx.moveTo(cx - 3, cy + 22);
        this.ctx.lineTo(cx, cy + 22 + flameHeight * 0.7);
        this.ctx.lineTo(cx + 3, cy + 22);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.restore();
    }

    renderEngines(cx, cy) {
        const engineConfig = this.character.engineConfig || {
            baseFlame: 10,
            flameVariance: 6,
            flameColorOuter: '#0066ff',
            flameColorInner: '#00ffff',
            positions: [{ x: -8, y: 22 }, { x: 8, y: 22 }]
        };
        
        const flameHeight = engineConfig.baseFlame + Math.random() * engineConfig.flameVariance;
        const positions = engineConfig.positions || [{ x: -8, y: 22 }, { x: 8, y: 22 }];
        
        positions.forEach(pos => {
            this.ctx.fillStyle = engineConfig.flameColorOuter || '#0066ff';
            this.ctx.beginPath();
            this.ctx.moveTo(cx + pos.x - 4, cy + pos.y);
            this.ctx.lineTo(cx + pos.x, cy + pos.y + flameHeight);
            this.ctx.lineTo(cx + pos.x + 4, cy + pos.y);
            this.ctx.closePath();
            this.ctx.fill();

            this.ctx.fillStyle = engineConfig.flameColorInner || '#00ffff';
            this.ctx.beginPath();
            this.ctx.moveTo(cx + pos.x - 2, cy + pos.y);
            this.ctx.lineTo(cx + pos.x, cy + pos.y + flameHeight * 0.7);
            this.ctx.lineTo(cx + pos.x + 2, cy + pos.y);
            this.ctx.closePath();
            this.ctx.fill();

            this.ctx.shadowColor = engineConfig.flameColorInner || '#00ffff';
            this.ctx.shadowBlur = 10;
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            this.ctx.beginPath();
            this.ctx.moveTo(cx + pos.x - 1, cy + pos.y);
            this.ctx.lineTo(cx + pos.x, cy + pos.y + flameHeight * 0.4);
            this.ctx.lineTo(cx + pos.x + 1, cy + pos.y);
            this.ctx.closePath();
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        });
    }

    renderBullets() {
        this.bullets.forEach(bullet => {
            const cx = bullet.x + bullet.width / 2;
            const cy = bullet.y + bullet.height / 2;

            if (bullet.owner === 'enemy') {
                // 敌方子弹（雷霆战机式弹幕弹体）：外层色光晕 + 白色高光芯，微脉动强化可读性
                const pulse = 1 + Math.sin(Date.now() / 90 + bullet.x * 0.1) * 0.12;
                const glowR = Math.max(bullet.width, bullet.height) * 1.7 * pulse;
                const gradient = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
                gradient.addColorStop(0, bullet.color || '#ff4444');
                gradient.addColorStop(0.55, (bullet.color || '#ff4444') + '88');
                gradient.addColorStop(1, 'transparent');
                this.ctx.fillStyle = gradient;
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
                this.ctx.fill();

                this.ctx.fillStyle = '#fff';
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, Math.max(1.5, bullet.width * 0.32), 0, Math.PI * 2);
                this.ctx.fill();
                return;
            }

            // 追踪篮球：梗图贴图自旋（回退：橙色圆球+沟线）
            if (bullet.basketball) {
                const ballImg = this.sprites.bullet_basketball;
                this.ctx.save();
                this.ctx.translate(cx, cy);
                this.ctx.rotate((bullet.spin || 0) + Date.now() / 240);
                if (this.spriteReady(ballImg)) {
                    this.ctx.drawImage(ballImg, -15, -15, 30, 30);
                } else {
                    this.ctx.fillStyle = '#e8710a';
                    this.ctx.beginPath();
                    this.ctx.arc(0, 0, 13, 0, Math.PI * 2);
                    this.ctx.fill();
                    this.ctx.strokeStyle = '#3a1c04';
                    this.ctx.lineWidth = 1.2;
                    this.ctx.beginPath();
                    this.ctx.moveTo(-13, 0); this.ctx.lineTo(13, 0);
                    this.ctx.moveTo(0, -13); this.ctx.lineTo(0, 13);
                    this.ctx.stroke();
                    this.ctx.beginPath(); this.ctx.arc(-15, 0, 10, -0.8, 0.8); this.ctx.stroke();
                    this.ctx.beginPath(); this.ctx.arc(15, 0, 10, Math.PI - 0.8, Math.PI + 0.8); this.ctx.stroke();
                }
                this.ctx.restore();
                return;
            }

            // 追踪导弹：金色弹体（不用激光贴图，保持辨识度）
            if (bullet.homing) {
                const gradient = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, 10);
                gradient.addColorStop(0, '#ffd700');
                gradient.addColorStop(1, 'transparent');
                this.ctx.fillStyle = gradient;
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, 10, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.fillStyle = '#fff8d0';
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
                this.ctx.fill();
                return;
            }

            // 僚机子弹：青色细弹
            if (bullet.wingman) {
                this.ctx.fillStyle = '#00e5ff';
                this.ctx.shadowColor = '#00e5ff';
                this.ctx.shadowBlur = 8;
                this.ctx.fillRect(bullet.x - 1.5, bullet.y, 3, 10);
                this.ctx.shadowBlur = 0;
                return;
            }

            // 玩家主炮弹：激光弹体贴图（Kenney laserBlue01，朝上），回退矢量
            const laserSprite = this.sprites.bullet_player;
            if (this.spriteReady(laserSprite)) {
                const gradient = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, 10);
                gradient.addColorStop(0, 'rgba(0, 229, 255, 0.35)');
                gradient.addColorStop(1, 'transparent');
                this.ctx.fillStyle = gradient;
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, 10, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.drawImage(laserSprite, cx - 3.5, bullet.y - 5, 7, 20);
                return;
            }

            const gradient = this.ctx.createRadialGradient(
                bullet.x, bullet.y + 6, 0,
                bullet.x, bullet.y + 6, 15
            );
            gradient.addColorStop(0, 'rgba(0, 255, 0, 0.5)');
            gradient.addColorStop(1, 'transparent');
            this.ctx.fillStyle = gradient;
            this.ctx.beginPath();
            this.ctx.arc(bullet.x, bullet.y + 6, 15, 0, Math.PI * 2);
            this.ctx.fill();

            this.ctx.fillStyle = bullet.color || '#00ff00';
            this.ctx.shadowColor = bullet.color || '#00ff00';
            this.ctx.shadowBlur = 10;
            this.ctx.fillRect(bullet.x - 2, bullet.y, 4, 12);
            this.ctx.shadowBlur = 0;
        });
    }

    renderEnemies() {
        this.enemies.forEach(enemy => {
            this.ctx.save();
            this.ctx.translate(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);

            const glowGradient = this.ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
            glowGradient.addColorStop(0, enemy.color + '40');
            glowGradient.addColorStop(1, 'transparent');
            this.ctx.fillStyle = glowGradient;
            this.ctx.beginPath();
            this.ctx.arc(0, 0, 30, 0, Math.PI * 2);
            this.ctx.fill();

            // 精灵图优先（敌机朝下飞，垂直翻转素材），未加载回退矢量
            const enemySprite = this.sprites['enemy_' + enemy.type];
            if (this.spriteReady(enemySprite)) {
                this.ctx.save();
                if (enemy.isTauntMob) {
                    // 嘲讽机金色呼吸光晕，强化"特殊目标"辨识度
                    const pulse = 1 + Math.sin(Date.now() / 180) * 0.12;
                    this.ctx.shadowColor = '#ffd700';
                    this.ctx.shadowBlur = 18 * pulse;
                }
                this.ctx.scale(1, -1);
                this.ctx.drawImage(enemySprite, -enemy.width / 2, -enemy.height / 2, enemy.width, enemy.height);
                this.ctx.restore();
            } else {
                this.ctx.fillStyle = enemy.color;
                this.ctx.beginPath();
                this.ctx.moveTo(0, 20);
                this.ctx.lineTo(-18, -15);
                this.ctx.lineTo(-8, -10);
                this.ctx.lineTo(-8, -20);
                this.ctx.lineTo(8, -20);
                this.ctx.lineTo(8, -10);
                this.ctx.lineTo(18, -15);
                this.ctx.closePath();
                this.ctx.fill();
            }

            if (enemy.health < enemy.maxHealth) {
                this.ctx.fillStyle = '#333';
                this.ctx.fillRect(-15, -25, 30, 4);
                this.ctx.fillStyle = '#26de81';
                this.ctx.fillRect(-15, -25, 30 * (enemy.health / enemy.maxHealth), 4);
            }

            if (enemy.taunt) {
                this.ctx.fillStyle = '#fff';
                this.ctx.strokeStyle = '#333';
                this.ctx.lineWidth = 2;
                this.ctx.font = '12px Arial';
                this.ctx.textAlign = 'center';

                const bubbleWidth = 80;
                const bubbleHeight = 24;

                this.ctx.beginPath();
                this.ctx.roundRect(-bubbleWidth / 2, -45 - bubbleHeight, bubbleWidth, bubbleHeight, 8);
                this.ctx.fill();
                this.ctx.stroke();

                this.ctx.beginPath();
                this.ctx.moveTo(-10, -45);
                this.ctx.lineTo(0, -35);
                this.ctx.lineTo(10, -45);
                this.ctx.fill();

                this.ctx.fillStyle = '#333';
                const displayText = enemy.taunt.length > 10 ? enemy.taunt.substring(0, 10) + '...' : enemy.taunt;
                this.ctx.fillText(displayText, 0, -45 - bubbleHeight / 2 + 5);
            }

            this.ctx.restore();
        });
    }

    renderParticles() {
        this.particles.forEach(p => {
            this.ctx.fillStyle = p.color;
            this.ctx.globalAlpha = p.life;
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.globalAlpha = 1;
        });
    }

    updateHUD() {
        document.getElementById('hudScore').textContent = this.score;
        document.getElementById('hudLevel').textContent = this.level.name;
        document.getElementById('hudProgress').textContent = `${this.levelEnemiesKilled}/${this.level.enemyCount}`;

        // 血条显示（双人模式显示两条）
        this.updateHpBar('hpFillP1', this.player && !this.playerDead ? this.player.hp : 0,
            this.player ? this.player.maxHp : 1);
        const p2Wrap = document.getElementById('hpWrapP2');
        if (p2Wrap) {
            p2Wrap.classList.toggle('hidden', !this.player2);
            if (this.player2) {
                this.updateHpBar('hpFillP2', this.player2.hp, this.player2.maxHp);
            }
        }

        // 火力等级显示（双人模式分别显示）
        const powerEl = document.getElementById('hudPower');
        if (powerEl && this.player) {
            powerEl.textContent = this.player2
                ? `火力 P1:Lv${this.getWeaponLevel(this.player)} P2:Lv${this.getWeaponLevel(this.player2)}`
                : `火力 Lv.${this.getWeaponLevel(this.player)}`;
        }

        // 添加帧率显示
        const fpsEl = document.getElementById('hudFps');
        if (fpsEl) {
            fpsEl.textContent = `${this.fps} FPS`;
            fpsEl.style.color = this.fps >= 55 ? '#00ff00' : (this.fps >= 30 ? '#ffaa00' : '#ff0000');
        }

        // 添加连击显示（含分数加成百分比）
        const comboEl = document.getElementById('hudCombo');
        if (comboEl && this.currentCombo > 1) {
            const bonusPct = Math.max(0, Math.min(this.currentCombo - 1, 30)) * 2;
            comboEl.textContent = `${this.currentCombo} 连击! 分数+${bonusPct}%`;
            comboEl.style.display = 'block';
        } else if (comboEl) {
            comboEl.style.display = 'none';
        }

        GAME_DATA.skills.forEach(skill => {
            const cooldownEl = document.getElementById(`cooldown-${skill.key}`);
            if (cooldownEl) {
                cooldownEl.classList.toggle('active', !!this.skillCooldowns[skill.key]);
            }
        });

        const qCooldown = document.getElementById('cooldown-q');
        if (qCooldown) {
            qCooldown.classList.toggle('active', !!this.skillCooldowns['q']);
        }
    }

    // 单条血条渲染：宽度百分比 + 低血变色
    updateHpBar(fillId, hp, maxHp) {
        const fill = document.getElementById(fillId);
        if (!fill) return;
        const pct = Math.max(0, Math.min(1, hp / maxHp));
        fill.style.width = `${pct * 100}%`;
        if (pct > 0.5) {
            fill.style.background = 'linear-gradient(90deg, #26de81, #7bed9f)';
        } else if (pct > 0.25) {
            fill.style.background = 'linear-gradient(90deg, #ffa502, #ffd32a)';
        } else {
            fill.style.background = 'linear-gradient(90deg, #ff4757, #ff6b6b)';
        }
    }

    // 停止当前对局：终止渲染循环、清除全部残留定时器、状态归零。
    // 返回主菜单或重开一局前必须调用，保证游戏状态干净。
    stopGame() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        this.clearPendingTimeouts();
        this.pendingResult = null;
        this.gameState = 'menu';
        this.cutsceneActive = false;
        this.cutsceneProgress = 0;
        this.stopBossMusic();
        this.exitBossCinema();
        // 立即还原宽幕（exitBossCinema 的延迟还原可能晚于重开一局，这里强制收口）
        clearTimeout(this.bossCinemaExitTimer);
        this.bossCinemaExitTimer = null;
        this.setBossWidescreen(false);
        this.bullets = [];
        this.enemies = [];
        this.items = [];
        this.particles = [];
        this.activeSkills = [];
        this.hitEffects = [];
        this.skillCooldowns = {};
        this.skillCooldowns2 = {};
        this.boss = null;
        this.bossActive = false;
        this.playerDead = false;
        this.scoreFrozen = false;
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeOffset = { x: 0, y: 0 };
    }

    // 完整重置（供"再来一局"使用）：停止旧对局后重置计分与生命，
    // 保留已选角色/关卡/双人模式，由 startGame() 重新拉起一局。
    reset() {
        this.stopGame();
        this.score = 0;
        this.enemiesKilled = 0;
        this.levelEnemiesKilled = 0;
        this.currentWave = 0;
        this.enemiesInWave = 0;
        this.currentCombo = 0;
        this.maxCombo = 0;
        this.comboTimer = 0;
        this.lastKillTime = 0;
        this.currentStage = this.level ? (this.level.stage || 'easy') : 'easy';
        this.stageProgress = 0;
        // 重置奥义模式状态
        this.skillShowcase = null;
        this.practicerBarragePending = false;
        this.practicerUltimate = null;
        this._showcaseParticles = null;
        // 清空所有子弹/敌人/道具/粒子
        this.bullets = [];
        this.enemies = [];
        this.items = [];
        this.particles = [];
        this.boss = null;
        this.bossActive = false;
    }

    destroy() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        this.clearPendingTimeouts();
        this.stopBossMusic();
        if (this.bossCinemaExitTimer) {
            clearTimeout(this.bossCinemaExitTimer);
            this.bossCinemaExitTimer = null;
        }
        if (this.bossCinemaResizeHandler) {
            window.removeEventListener('resize', this.bossCinemaResizeHandler);
            this.bossCinemaResizeHandler = null;
        }
        if (this.musicEngine) {
            this.musicEngine.dispose();
            this.musicEngine = null;
        }
    }
}
