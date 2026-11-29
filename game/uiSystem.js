class UISystem {
    constructor(gameEngine) {
        this.gameEngine = gameEngine;
        this.currentScreen = 'start';
        
        this.setupEventListeners();
        this.loadLeaderboard();
    }
    
    setupEventListeners() {
        document.getElementById('playBtn')?.addEventListener('click', () => this.showCharacterSelect(false));
        document.getElementById('coopBtn')?.addEventListener('click', () => this.showCharacterSelect(true));
        document.getElementById('leaderboardBtn')?.addEventListener('click', () => this.showLeaderboard());
        document.getElementById('achievementBtn')?.addEventListener('click', () => this.showAchievementGallery());
        document.getElementById('helpBtn')?.addEventListener('click', () => this.showHelpModal());
        document.getElementById('backToMenuBtn')?.addEventListener('click', () => this.hideHelpModal());
        
        document.getElementById('charBackBtn')?.addEventListener('click', () => this.showStartMenu());
        document.getElementById('levelBackBtn')?.addEventListener('click', () => this.showCharacterSelect(false));
        
        document.getElementById('coopBackBtn')?.addEventListener('click', () => this.showCharacterSelect(false));
        
        document.getElementById('resultRestartBtn')?.addEventListener('click', () => this.restartGame());
        document.getElementById('resultMenuBtn')?.addEventListener('click', () => this.backToMainMenu());

        document.getElementById('settingsBtn')?.addEventListener('click', () => this.showSettingsModal());
        document.getElementById('settingsCloseBtn')?.addEventListener('click', () => this.hideSettingsModal());

        document.getElementById('hangarBtn')?.addEventListener('click', () => this.showHangar());
        document.getElementById('hangarBackBtn')?.addEventListener('click', () => this.showStartMenu());
        
        document.getElementById('leaderboardBackBtn')?.addEventListener('click', () => this.showStartMenu());
        document.getElementById('achievementBackBtn')?.addEventListener('click', () => this.showStartMenu());
        
        document.getElementById('usernameInput')?.addEventListener('keyup', (e) => {
            if (e.key === 'Enter') {
                this.gameEngine.username = e.target.value;
                this.showCharacterSelect(false);
            }
        });

        // 用户名实时持久化（输入即存，死亡/重开/刷新均不丢）
        document.getElementById('usernameInput')?.addEventListener('input', (e) => {
            const name = e.target.value.trim();
            this.gameEngine.username = name;
            this.gameEngine.updateSetting('username', name);
        });

        // 启动时回填已保存的用户名
        const savedName = this.gameEngine.settings.username;
        if (savedName) {
            const input = document.getElementById('usernameInput');
            if (input) input.value = savedName;
            this.gameEngine.username = savedName;
        }

        this.setupSettingsForm();
    }

    showCharacterSelect(isCoopMode = false) {
        if (!this.gameEngine.username) {
            const usernameInput = document.getElementById('usernameInput');
            usernameInput.value = usernameInput.value || '玩家' + Math.floor(Math.random() * 9999);
            this.gameEngine.username = usernameInput.value;
            this.gameEngine.updateSetting('username', usernameInput.value);
        }

        if (isCoopMode) {
            this.gameEngine.setCoopMode(true);
            this.showScreen('coopSelect');
            this.renderCoopCharacterSelect();
        } else {
            this.gameEngine.setCoopMode(false);
            this.showScreen('character');
            this.renderCharacterSelect();
        }
    }

    renderCoopCharacterSelect() {
        const container = document.getElementById('coopCharacterGrid');
        if (!container) return;

        container.innerHTML = '';

        GAME_DATA.characters.forEach((char, index) => {
            const colors = GAME_DATA.characterColors[char.id] || GAME_DATA.characterColors.default;
            const card = document.createElement('div');
            card.className = 'character-card';
            card.id = `coop-char-${char.id}`;
            card.style.animationDelay = `${index * 0.2}s`;
            card.style.borderColor = colors.glow;

            card.innerHTML = `
                <div class="char-icon" style="border-color: ${colors.glow}; box-shadow: 0 0 20px ${colors.glow}40;">
                    <svg viewBox="-30 -30 60 60" width="80" height="80">
                        <defs>
                            <linearGradient id="body${char.id}" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" style="stop-color:${colors.bodyLight}"/>
                                <stop offset="100%" style="stop-color:${colors.bodyDark}"/>
                            </linearGradient>
                        </defs>
                        <polygon points="0,-24 -16,-6 -22,3 -20,16 -10,22 10,22 20,16 22,3 16,-6" fill="url(#body${char.id})" stroke="${colors.glow}" stroke-width="1"/>
                        <ellipse cx="0" cy="-6" rx="7" ry="11" fill="${colors.cockpit}" opacity="0.8"/>
                    </svg>
                </div>
                <div class="char-info">
                    <div class="char-name">${char.name}</div>
                    <div class="char-desc">${char.description}</div>
                </div>
            `;

            card.addEventListener('click', () => {
                this.gameEngine.character2 = char;
                this.showScreen('level');
                this.renderLevelSelect();
            });

            container.appendChild(card);
        });
    }

    showAchievementGallery() {
        this.showScreen('achievement');
        this.renderAchievements();
    }

    renderAchievements() {
        const container = document.getElementById('achievementGrid');
        const achievements = this.gameEngine.achievements;
        const unlockedCount = achievements.filter(a => a.unlocked).length;

        document.getElementById('achievementCount').textContent = unlockedCount;
        document.getElementById('totalAchievementCount').textContent = achievements.length;

        if (!container) return;
        container.innerHTML = '';

        achievements.forEach(achievement => {
            const card = document.createElement('div');
            card.className = `achievement-card ${achievement.unlocked ? 'unlocked' : 'locked'}`;

            const dateStr = achievement.unlocked && achievement.unlockedDate
                ? new Date(achievement.unlockedDate).toLocaleDateString()
                : '';

            card.innerHTML = `
                <div class="icon">${achievement.icon}</div>
                <div class="info">
                    <div class="name">${achievement.name}</div>
                    <div class="desc">${achievement.description}</div>
                    ${dateStr ? `<div class="date">解锁时间: ${dateStr}</div>` : ''}
                </div>
            `;

            container.appendChild(card);
        });
    }
    
    showScreen(screenName) {
        this.currentScreen = screenName;
        document.querySelectorAll('.screen').forEach(el => el.classList.add('hidden'));
        document.getElementById(screenName + 'Screen')?.classList.remove('hidden');
    }
    
    showStartMenu() {
        this.showScreen('start');
        this.animateStartScreen();
    }

    // 返回主菜单：先彻底停掉引擎（循环/定时器/实体全部清理），再切屏
    backToMainMenu() {
        this.gameEngine.stopGame();
        this.gameEngine.playMusicScene('menu');
        this.showStartMenu();
    }

    restartGame() {
        this.gameEngine.reset();
        this.gameEngine.startGame();
    }

    // ==================== 设置面板 ====================

    showSettingsModal() {
        this.syncSettingsForm();
        document.getElementById('settingsModal')?.classList.remove('hidden');
    }

    hideSettingsModal() {
        document.getElementById('settingsModal')?.classList.add('hidden');
    }

    setupSettingsForm() {
        const engine = this.gameEngine;

        document.getElementById('settingVolume')?.addEventListener('input', (e) => {
            const v = parseInt(e.target.value, 10);
            engine.updateSetting('volume', v);
            const label = document.getElementById('settingVolumeValue');
            if (label) label.textContent = v + '%';
        });

        document.getElementById('settingMusicVolume')?.addEventListener('input', (e) => {
            const v = parseInt(e.target.value, 10);
            engine.updateSetting('musicVolume', v);
            const label = document.getElementById('settingMusicVolumeValue');
            if (label) label.textContent = v + '%';
        });

        document.getElementById('settingMuted')?.addEventListener('change', (e) => {
            engine.updateSetting('muted', e.target.checked);
        });

        document.getElementById('settingQuality')?.addEventListener('change', (e) => {
            engine.updateSetting('quality', e.target.value);
        });

        document.getElementById('settingShake')?.addEventListener('change', (e) => {
            engine.updateSetting('shakeEnabled', e.target.checked);
        });

        document.getElementById('settingKeyScheme')?.addEventListener('change', (e) => {
            engine.updateSetting('keyScheme', e.target.value);
        });
    }

    syncSettingsForm() {
        const s = this.gameEngine.settings;
        const volume = document.getElementById('settingVolume');
        const volumeValue = document.getElementById('settingVolumeValue');
        const musicVolume = document.getElementById('settingMusicVolume');
        const musicVolumeValue = document.getElementById('settingMusicVolumeValue');
        const muted = document.getElementById('settingMuted');
        const quality = document.getElementById('settingQuality');
        const shake = document.getElementById('settingShake');
        const keyScheme = document.getElementById('settingKeyScheme');

        if (volume) volume.value = s.volume;
        if (volumeValue) volumeValue.textContent = s.volume + '%';
        if (musicVolume) musicVolume.value = s.musicVolume;
        if (musicVolumeValue) musicVolumeValue.textContent = s.musicVolume + '%';
        if (muted) muted.checked = s.muted;
        if (quality) quality.value = s.quality;
        if (shake) shake.checked = s.shakeEnabled;
        if (keyScheme) keyScheme.value = s.keyScheme;
    }
    
    animateStartScreen() {
        const title = document.getElementById('gameTitle');
        const subtitle = document.getElementById('gameSubtitle');
        
        title.style.animation = 'pulse 2s ease-in-out infinite';
        subtitle.style.animation = 'float 3s ease-in-out infinite';
        
        const ships = document.querySelectorAll('.floating-ship');
        ships.forEach((ship, i) => {
            ship.style.animation = `floatShip ${4 + i}s ease-in-out infinite`;
            ship.style.animationDelay = `${i * 0.5}s`;
        });
    }
    
    showHelpModal() {
        document.getElementById('helpModal')?.classList.remove('hidden');
    }
    
    hideHelpModal() {
        document.getElementById('helpModal')?.classList.add('hidden');
    }
    
    renderCharacterSelect() {
        const container = document.getElementById('characterGrid');
        if (!container) return;
        
        container.innerHTML = '';
        
        GAME_DATA.characters.forEach((char, index) => {
            const colors = GAME_DATA.characterColors[char.id] || GAME_DATA.characterColors.default;
            const card = document.createElement('div');
            card.className = 'character-card';
            card.id = `char-${char.id}`;
            card.style.animationDelay = `${index * 0.2}s`;
            card.style.borderColor = colors.glow;
            
            card.innerHTML = `
                <div class="char-icon" style="border-color: ${colors.glow}; box-shadow: 0 0 20px ${colors.glow}40;">
                    ${char.image
                        ? `<img src="${char.image}" alt="${char.name}" style="width:80px;height:80px;object-fit:contain;filter:drop-shadow(0 0 8px ${colors.glow}88);">`
                        : `<svg viewBox="-30 -30 60 60" width="80" height="80">
                        <defs>
                            <linearGradient id="body-${char.id}" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" style="stop-color:${colors.bodyLight}" />
                                <stop offset="40%" style="stop-color:${colors.bodyMain}" />
                                <stop offset="100%" style="stop-color:${colors.bodyDark}" />
                            </linearGradient>
                            <radialGradient id="cockpit-${char.id}" cx="50%" cy="30%" r="60%">
                                <stop offset="0%" style="stop-color:${colors.cockpit}" />
                                <stop offset="100%" style="stop-color:${colors.cockpitDark}" />
                            </radialGradient>
                            <filter id="glow-${char.id}">
                                <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
                                <feMerge>
                                    <feMergeNode in="coloredBlur"/>
                                    <feMergeNode in="SourceGraphic"/>
                                </feMerge>
                            </filter>
                        </defs>
                        <polygon points="0,-24 -16,-6 -22,3 -20,16 -10,22 10,22 20,16 22,3 16,-6"
                                 fill="url(#body-${char.id})" />
                        <polygon points="-14,-2 -18,14 -8,20 0,8 8,20 18,14 14,-2"
                                 fill="${colors.bodyDark}" />
                        <polygon points="-12,2 -16,-4 16,-4 12,2" fill="${colors.bodyLight}" />
                        <ellipse cx="0" cy="-6" rx="7" ry="11" fill="url(#cockpit-${char.id})" filter="url(#glow-${char.id})" />
                        <polygon points="-6,10 -4,18 4,18 6,10" fill="${colors.detail}" />
                        <polygon points="-6,22 0,28 6,22" fill="${colors.flameOuter}" opacity="0.8">
                            <animate attributeName="points" values="-6,22 0,28 6,22;-6,22 0,32 6,22;-6,22 0,28 6,22" dur="0.3s" repeatCount="indefinite" />
                        </polygon>
                    </svg>`}
                </div>
                <h3 style="color: ${colors.glow};">${char.name}</h3>
                <p>${char.description}</p>
                <div class="char-stats">
                    <span>速度: ${this.getStars(char.stats.speed, 10)}</span>
                    <span>火力: ${this.getStars(char.stats.fireRate, 300, true)}</span>
                    <span>生命: ${this.getStars(char.stats.health, 5)}</span>
                </div>
                <div class="char-skill" style="border-left: 3px solid ${colors.glow};">
                    <span class="skill-tag" style="color: ${colors.glow};">技能: ${char.specialSkill.name}</span>
                    <p>${char.specialSkill.description}</p>
                </div>
            `;
            
            card.addEventListener('click', () => this.selectCharacter(char));
            container.appendChild(card);
        });
    }
    
    getStars(value, max, inverse = false) {
        const stars = inverse ? Math.max(1, Math.ceil((1 - value / max) * 5)) : Math.ceil((value / max) * 5);
        return '★'.repeat(stars) + '☆'.repeat(5 - stars);
    }
    
    selectCharacter(char) {
        this.gameEngine.setCharacter(char);
        
        document.querySelectorAll('.character-card').forEach(card => {
            card.classList.remove('selected');
        });
        document.getElementById(`char-${char.id}`)?.classList.add('selected');
        
        setTimeout(() => {
            this.showLevelSelect();
        }, 300);
    }
    
    showLevelSelect() {
        this.showScreen('level');
        this.renderLevelSelect();
    }
    
    renderLevelSelect() {
        const container = document.getElementById('levelGrid');
        if (!container) return;
        
        container.innerHTML = '';
        
        GAME_DATA.levels.forEach((level, index) => {
            const card = document.createElement('div');
            card.className = 'level-card';
            card.id = `level-${level.id}`;
            card.style.animationDelay = `${index * 0.2}s`;
            
            // 难度可能超过 4（无尽/终极试炼），钳制到 0~4 防止 repeat 负数抛异常
            const diffStars = Math.max(0, Math.min(4, Math.round(level.difficulty)));

            card.innerHTML = `
                <div class="level-number">${index + 1}</div>
                <h3>${level.name}</h3>
                <p>${level.description}</p>
                <div class="level-difficulty">
                    <span>难度:</span>
                    <div class="difficulty-stars">${'★'.repeat(diffStars)}${'☆'.repeat(4 - diffStars)}</div>
                </div>
                <div class="level-stats">
                    <span>敌人: ${level.enemyCount}</span>
                    <span>速度: ${level.enemySpeed.min}-${level.enemySpeed.max}</span>
                </div>
                ${level.boss ? `<div class="boss-indicator">👑 BOSS战</div>` : ''}
                ${level.id === 'level12' ? `<div class="level-lock">🔒 固定使用 个人练习生</div>` : ''}
            `;
            
            card.addEventListener('click', () => this.selectLevel(level));
            container.appendChild(card);
        });
    }
    
    selectLevel(level) {
        // 雨姐挑战关固定锁定「个人练习生」战机
        if (level.id === 'level12') {
            const locked = GAME_DATA.characters.find(c => c.id === 'practicer');
            if (locked) this.gameEngine.setCharacter(locked);
        }
        this.gameEngine.setLevel(level);
        this.gameEngine.startGame();
    }
    
    // ==================== 机库强化 ====================

    showHangar() {
        this.showScreen('hangar');
        this.renderHangar();
    }

    renderHangar() {
        const engine = this.gameEngine;
        const goldEl = document.getElementById('hangarGold');
        if (goldEl) goldEl.textContent = engine.hangar.gold;

        const container = document.getElementById('hangarUpgrades');
        if (!container) return;
        container.innerHTML = '';

        const stats = [
            { id: 'attack', name: '⚔️ 攻击强化', desc: '子弹伤害 +10%/级' },
            { id: 'hp', name: '🛡️ 装甲强化', desc: '血量上限 +15%/级' },
            { id: 'fireRate', name: '⚡ 射速强化', desc: '射击间隔 -6%/级' }
        ];

        stats.forEach(stat => {
            const level = engine.hangar.upgrades[stat.id];
            const maxed = level >= 5;
            const cost = engine.upgradeCost(stat.id);
            const affordable = engine.hangar.gold >= cost;

            const row = document.createElement('div');
            row.className = 'hangar-item';
            row.innerHTML = `
                <div class="hangar-info">
                    <div class="hangar-name">${stat.name}</div>
                    <div class="hangar-desc">${stat.desc}</div>
                    <div class="hangar-level">${'★'.repeat(level)}${'☆'.repeat(5 - level)}</div>
                </div>
                <button class="btn btn-primary hangar-upgrade-btn"
                        ${maxed || !affordable ? 'disabled' : ''}>
                    ${maxed ? '已满级' : `强化 (${cost}💰)`}
                </button>
            `;

            if (!maxed) {
                row.querySelector('.hangar-upgrade-btn').addEventListener('click', () => {
                    if (engine.upgradeStat(stat.id)) {
                        this.renderHangar();
                    }
                });
            }
            container.appendChild(row);
        });
    }

    showLeaderboard() {
        this.showScreen('leaderboard');
        this.loadLeaderboard();
    }
    
    loadLeaderboard() {
        const scores = JSON.parse(localStorage.getItem('planeBattleScores') || '[]');
        const table = document.getElementById('leaderboardTable');
        
        if (!table) return;
        
        const tbody = table.querySelector('tbody');
        tbody.innerHTML = '';
        
        if (scores.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="empty">暂无记录</td></tr>';
            return;
        }
        
        scores.forEach((score, index) => {
            const row = document.createElement('tr');
            row.className = index < 3 ? `top-${index + 1}` : '';
            
            const char = GAME_DATA.characters.find(c => c.id === score.character);
            const level = GAME_DATA.levels.find(l => l.id === score.level);
            
            row.innerHTML = `
                <td>${index + 1}</td>
                <td>${score.username}</td>
                <td>${score.score}</td>
                <td>${char?.name || score.character}</td>
                <td>${level?.name || score.level}</td>
            `;
            
            tbody.appendChild(row);
        });
    }
    
    showResult(win, score, enemiesKilled, levelName) {
        this.showScreen('result');
        
        document.getElementById('resultTitle').textContent = win ? '胜利！' : '失败';
        document.getElementById('resultScore').textContent = score;
        document.getElementById('resultKills').textContent = enemiesKilled;
        document.getElementById('resultLevel').textContent = levelName;
        
        if (win) {
            this.playVictoryAnimation();
        }
    }
    
    playVictoryAnimation() {
        const resultScreen = document.getElementById('resultScreen');
        const confetti = document.createElement('div');
        confetti.className = 'confetti-container';
        
        for (let i = 0; i < 50; i++) {
            const piece = document.createElement('div');
            piece.className = 'confetti-piece';
            piece.style.left = `${Math.random() * 100}%`;
            piece.style.backgroundColor = ['#ff4757', '#ffa502', '#00ffff', '#a55eea', '#26de81'][Math.floor(Math.random() * 5)];
            piece.style.animationDelay = `${Math.random() * 2}s`;
            piece.style.animationDuration = `${2 + Math.random() * 3}s`;
            confetti.appendChild(piece);
        }
        
        resultScreen.appendChild(confetti);
        
        setTimeout(() => {
            confetti.remove();
        }, 5000);
    }
}
