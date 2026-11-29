const GAME_DATA = {
    achievements: [
        {
            id: 'first_blood',
            name: '初战告捷',
            description: '首次击落敌人',
            icon: '🏆',
            unlocked: false,
            condition: { type: 'kill', target: 1 },
            category: 'beginner'
        },
        {
            id: 'ten_kills',
            name: '空战新手',
            description: '累计击落10架敌机',
            icon: '⭐',
            unlocked: false,
            condition: { type: 'kill', target: 10 },
            category: 'beginner'
        },
        {
            id: 'fifty_kills',
            name: '空战精英',
            description: '累计击落50架敌机',
            icon: '🎖️',
            unlocked: false,
            condition: { type: 'kill', target: 50 },
            category: 'combat'
        },
        {
            id: 'hundred_kills',
            name: '王牌飞行员',
            description: '累计击落100架敌机',
            icon: '👑',
            unlocked: false,
            condition: { type: 'kill', target: 100 },
            category: 'combat'
        },
        {
            id: 'five_hundred_kills',
            name: '空中死神',
            description: '累计击落500架敌机',
            icon: '💀',
            unlocked: false,
            condition: { type: 'kill', target: 500 },
            category: 'combat'
        },
        {
            id: 'first_boss',
            name: 'Boss猎人',
            description: '首次击败Boss',
            icon: '🐉',
            unlocked: false,
            condition: { type: 'boss_kill', target: 1 },
            category: 'boss'
        },
        {
            id: 'all_bosses',
            name: 'Boss终结者',
            description: '击败所有类型的Boss',
            icon: '🔥',
            unlocked: false,
            condition: { type: 'boss_types', target: 4 },
            category: 'boss'
        },
        {
            id: 'perfect_run',
            name: '完美通关',
            description: '满血通关任意关卡',
            icon: '💎',
            unlocked: false,
            condition: { type: 'perfect_level', target: 1 },
            category: 'challenge'
        },
        {
            id: 'level_master',
            name: '关卡大师',
            description: '通关所有关卡',
            icon: '🏅',
            unlocked: false,
            condition: { type: 'complete_levels', target: 8 },
            category: 'challenge'
        },
        {
            id: 'high_score',
            name: '高分达人',
            description: '单局得分超过10000',
            icon: '⭐',
            unlocked: false,
            condition: { type: 'score', target: 10000 },
            category: 'challenge'
        },
        {
            id: 'speed_demon',
            name: '极速通关',
            description: '3分钟内通关任意关卡',
            icon: '⚡',
            unlocked: false,
            condition: { type: 'speed_run', target: 180 },
            category: 'challenge'
        },
        {
            id: 'skill_user',
            name: '技能大师',
            description: '累计使用技能100次',
            icon: '✨',
            unlocked: false,
            condition: { type: 'skill_usage', target: 100 },
            category: 'skill'
        },
        {
            id: 'combo_master',
            name: '连击王者',
            description: '单次游戏达到30连击',
            icon: '🔥',
            unlocked: false,
            condition: { type: 'combo', target: 30 },
            category: 'combat'
        },
        {
            id: 'survivor',
            name: '生存专家',
            description: '在无尽模式中存活5分钟',
            icon: '🛡️',
            unlocked: false,
            condition: { type: 'survival', target: 300 },
            category: 'challenge'
        },
        {
            id: 'team_player',
            name: '团队协作',
            description: '完成一次双人模式',
            icon: '🤝',
            unlocked: false,
            condition: { type: 'coop_play', target: 1 },
            category: 'social'
        },
        {
            id: 'elite_hunter',
            name: '精英猎手',
            description: '累计击落20架精英敌机',
            icon: '💠',
            unlocked: false,
            condition: { type: 'elite_kill', target: 20 },
            category: 'combat'
        }
    ],
    achievementCategories: {
        beginner: { name: '新手入门', color: '#4CAF50' },
        combat: { name: '战斗精英', color: '#FF5722' },
        boss: { name: 'Boss挑战', color: '#9C27B0' },
        challenge: { name: '挑战成就', color: '#2196F3' },
        skill: { name: '技能大师', color: '#FFEB3B' },
        social: { name: '社交互动', color: '#E91E63' }
    },
    characterColors: {
        practicer: {
            bodyLight: '#f5f5f5',
            bodyMain: '#c8c8c8',
            bodyDark: '#5a5a5a',
            cockpit: '#ff7675',
            cockpitDark: '#c0392b',
            cockpitGlow: '#ff7675',
            detail: '#8b0000',
            flameOuter: '#ff6348',
            flameInner: '#ffd700',
            glow: '#ff7675'
        },
        alpha: {
            bodyLight: '#6ab0ff',
            bodyMain: '#4a90d9',
            bodyDark: '#2a5a99',
            cockpit: '#00ffff',
            cockpitDark: '#0088aa',
            cockpitGlow: '#00ffff',
            detail: '#3a7ac9',
            flameOuter: '#0066ff',
            flameInner: '#00ffff',
            glow: '#00ffff'
        },
        beta: {
            bodyLight: '#e74c3c',
            bodyMain: '#c0392b',
            bodyDark: '#8b2c1e',
            cockpit: '#ffa500',
            cockpitDark: '#cc8800',
            cockpitGlow: '#ffa500',
            detail: '#a03020',
            flameOuter: '#ff4757',
            flameInner: '#ffa500',
            glow: '#ff6b6b'
        },
        gamma: {
            bodyLight: '#9b59b6',
            bodyMain: '#7d3c98',
            bodyDark: '#5d2c78',
            cockpit: '#00ff66',
            cockpitDark: '#00aa44',
            cockpitGlow: '#00ff66',
            detail: '#6d2c88',
            flameOuter: '#6600ff',
            flameInner: '#00ff88',
            glow: '#a55eea'
        },
        delta: {
            bodyLight: '#2ecc71',
            bodyMain: '#27ae60',
            bodyDark: '#1e8449',
            cockpit: '#00ffaa',
            cockpitDark: '#00aa77',
            cockpitGlow: '#00ffaa',
            detail: '#1e9450',
            flameOuter: '#00aa55',
            flameInner: '#00ff88',
            glow: '#00ff88'
        },
        omega: {
            bodyLight: '#daa520',
            bodyMain: '#b8860b',
            bodyDark: '#8b6914',
            cockpit: '#ffa500',
            cockpitDark: '#cc8800',
            cockpitGlow: '#ffa500',
            detail: '#9b7010',
            flameOuter: '#ff8800',
            flameInner: '#ffa500',
            glow: '#ffd700'
        },
        default: {
            bodyLight: '#6ab0ff',
            bodyMain: '#4a90d9',
            bodyDark: '#2a5a99',
            cockpit: '#00ffff',
            cockpitDark: '#0088aa',
            cockpitGlow: '#00ffff',
            detail: '#3a7ac9',
            flameOuter: '#0066ff',
            flameInner: '#00ffff',
            glow: '#00ffff'
        }
    },
    characters: [
        {
            id: 'alpha',
            name: '阿尔法战机',
            description: '均衡型战机，适合新手玩家',
            color: '#4a90d9',
            image: 'images/sprites/fighter_alpha.png',
            stats: { speed: 5, fireRate: 150, health: 3, damage: 1 },
            specialSkill: {
                name: '能量护盾',
                description: '激活后3秒内无敌',
                cooldown: 20000,
                key: 'q'
            },
            icon: '🚀'
        },
        {
            id: 'beta',
            name: '贝塔闪电',
            description: '高速型战机，擅长快速移动',
            color: '#c0392b',
            image: 'images/sprites/fighter_beta.png',
            stats: { speed: 7, fireRate: 120, health: 2, damage: 1 },
            specialSkill: {
                name: '瞬移',
                description: '瞬间移动到屏幕另一侧',
                cooldown: 15000,
                key: 'q'
            },
            icon: '⚡'
        },
        {
            id: 'gamma',
            name: '伽马重炮',
            description: '重装型战机，伤害极高',
            color: '#7d3c98',
            image: 'images/sprites/fighter_gamma.png',
            stats: { speed: 4, fireRate: 250, health: 4, damage: 3 },
            specialSkill: {
                name: '毁灭射线',
                description: '释放强大的激光清屏',
                cooldown: 25000,
                key: 'q'
            },
            icon: '💥'
        },
        {
            id: 'delta',
            name: '德尔塔幻影',
            description: '幻影战机，隐身突袭',
            color: '#27ae60',
            image: 'images/sprites/fighter_delta.png',
            stats: { speed: 6, fireRate: 100, health: 2, damage: 2 },
            specialSkill: {
                name: '隐身突袭',
                description: '隐身3秒并加速',
                cooldown: 18000,
                key: 'q'
            },
            icon: '👻'
        },
        {
            id: 'omega',
            name: '欧米伽终极',
            description: '终极战机，综合所有能力',
            color: '#b8860b',
            image: 'images/sprites/fighter_omega.png',
            stats: { speed: 5.5, fireRate: 80, health: 5, damage: 2 },
            specialSkill: {
                name: '终极爆发',
                description: '全屏轰炸+无敌',
                cooldown: 40000,
                key: 'q'
            },
            engineConfig: {
                baseFlame: 15,
                flameVariance: 12,
                flameColorOuter: '#ff8800',
                flameColorInner: '#ffa500',
                positions: [{ x: -12, y: 24 }, { x: 0, y: 26 }, { x: 12, y: 24 }]
            },
            icon: '👑'},
        {
            id: 'practicer',
            name: '个人练习生',
            description: '全民制作人们大家好！喜欢唱、跳、rap、篮球',
            color: '#2c2c2c',
            image: 'images/sprites/panda_plane.png',
            stats: { speed: 6, fireRate: 120, health: 3, damage: 2 },
            specialSkill: {
                name: '鸡你太美',
                description: '唱跳rap篮球！释放追踪篮球弹幕',
                cooldown: 20000,
                key: 'q'
            },
            icon: '🏀'
        }
    ],
    levels: [
        {
            id: 'level1',
            name: '星际边境',
            description: '新手训练关卡，敌人较弱',
            difficulty: 1,
            stage: 'easy',
            enemySpawnRate: 0.017,
            enemySpeed: { min: 1, max: 2 },
            enemyCount: 15,
            spawnWave: 3,
            bgColor: ['#0c0c1e', '#1a1a3e'],
            bgStyle: 'nebula',
            boss: null,
            intro: '欢迎来到星际边境！这是你的训练任务。',
            outro: '太棒了！你完成了训练任务！'
        },
        {
            id: 'level2',
            name: '陨石地带',
            description: '陨石群中穿梭，考验闪避',
            difficulty: 2,
            stage: 'easy',
            enemySpawnRate: 0.0255,
            enemySpeed: { min: 1.5, max: 3 },
            enemyCount: 25,
            spawnWave: 4,
            bgColor: ['#1a1a2e', '#2d2d44'],
            bgStyle: 'asteroids',
            boss: null,
            intro: '陨石地带！敌人开始变得凶猛！',
            outro: '完美！你穿越了陨石地带！'
        },
        {
            id: 'level3',
            name: '星云迷宫',
            description: '在星云中穿行，出现精英敌人',
            difficulty: 2.5,
            stage: 'medium',
            enemySpawnRate: 0.02975,
            enemySpeed: { min: 1.8, max: 3.5 },
            enemyCount: 30,
            spawnWave: 5,
            hasElite: true,
            bgColor: ['#1a1a3e', '#2d2d55'],
            bgStyle: 'nebula',
            boss: null,
            intro: '星云迷宫！视线受阻，精英敌人出现！',
            outro: '你走出了星云迷宫！'
        },
        {
            id: 'level4',
            name: '太空站',
            description: '废弃太空站，Boss战',
            difficulty: 3,
            stage: 'boss',
            enemySpawnRate: 0.017,
            enemySpeed: { min: 1.5, max: 3 },
            enemyCount: 10,
            spawnWave: 2,
            hasElite: true,
            bgColor: ['#16213e', '#0f3460'],
            bgStyle: 'station',
            boss: {
                name: '黑暗领主',
                title: '暗影指挥官',
                health: 65,
                speed: 1,
                fireRate: 1000,
                pattern: 'zigzag',
                attacks: ['single', 'spread', 'charge'],
                phase2Attacks: ['ring', 'spiral'],
                color: '#8b0000'
            },
            intro: '废弃太空站...',
            bossIntro: '警报！检测到强大能量信号！\nBoss - 黑暗领主 出现！',
            outro: 'Boss已被击败！太空站安全了！'
        },
        {
            id: 'level5',
            name: '小行星带',
            description: '密集小行星，考验反应',
            difficulty: 3.5,
            stage: 'medium',
            enemySpawnRate: 0.03825,
            enemySpeed: { min: 2.2, max: 4.5 },
            enemyCount: 40,
            spawnWave: 5,
            hasElite: true,
            bgColor: ['#2d2d44', '#3d3d55'],
            bgStyle: 'asteroids',
            boss: null,
            intro: '小行星带！这里是最危险的区域！',
            outro: '你成功穿越了小行星带！'
        },
        {
            id: 'level6',
            name: '虫洞入口',
            description: '虫洞边缘，时空扭曲',
            difficulty: 4,
            stage: 'boss',
            enemySpawnRate: 0.0255,
            enemySpeed: { min: 2.5, max: 5 },
            enemyCount: 20,
            spawnWave: 3,
            hasElite: true,
            bgColor: ['#2d132c', '#1a0a1f'],
            bgStyle: 'wormhole',
            boss: {
                name: '虚空主宰',
                title: '时空领主',
                health: 104,
                speed: 1.5,
                fireRate: 800,
                pattern: 'spiral',
                attacks: ['single', 'spread', 'charge'],
                phase2Attacks: ['spiral', 'laser'],
                color: '#8b00ff'
            },
            intro: '虫洞入口...时空开始扭曲...',
            bossIntro: '警告！时空裂缝打开！\nBoss - 虚空主宰 降临！',
            outro: '虚空主宰被消灭！虫洞稳定了！'
        },
        {
            id: 'level7',
            name: '黑洞边缘',
            description: '重力异常，处处危险',
            difficulty: 4.5,
            stage: 'boss',
            enemySpawnRate: 0.02975,
            enemySpeed: { min: 2.8, max: 5.5 },
            enemyCount: 25,
            spawnWave: 3,
            hasElite: true,
            bgColor: ['#1a0a0a', '#2d1a1a'],
            bgStyle: 'blackhole',
            boss: {
                name: '引力巨兽',
                title: '黑洞守护者',
                health: 130,
                speed: 1.2,
                fireRate: 600,
                pattern: 'gravity',
                attacks: ['single', 'spread', 'charge'],
                phase2Attacks: ['aimed_burst', 'laser'],
                color: '#ff4444'
            },
            intro: '黑洞边缘！重力异常波动！',
            bossIntro: '检测到超强引力源！\nBoss - 引力巨兽 出现！',
            outro: '引力巨兽被击败！黑洞危机解除！'
        },
        {
            id: 'level8',
            name: '暗物质区',
            description: '未知领域，终极挑战',
            difficulty: 5,
            stage: 'boss',
            enemySpawnRate: 0.034,
            enemySpeed: { min: 3, max: 6 },
            enemyCount: 30,
            spawnWave: 4,
            hasElite: true,
            bgColor: ['#0a0a1a', '#1a1a2d'],
            bgStyle: 'darkmatter',
            boss: {
                name: '宇宙帝王',
                title: '黑暗统治者',
                health: 195,
                speed: 2,
                fireRate: 500,
                pattern: 'ultimate',
                attacks: ['single', 'spread', 'charge'],
                phase2Attacks: ['ring', 'spiral', 'laser'],
                color: '#ffaa00'
            },
            intro: '暗物质区！终极挑战即将开始...',
            bossIntro: '宇宙的黑暗面觉醒了！\nBoss - 宇宙帝王 降临！',
            outro: '宇宙帝王被击败！宇宙恢复了和平！'
        },
        {
            id: 'level9',
            name: '无尽模式',
            description: '无限挑战，敌人不断增强',
            difficulty: 6,
            endless: true,
            enemySpawnRate: 0.034,
            enemySpeed: { min: 2, max: 4 },
            enemyCount: 9999,
            bgColor: ['#1a1a2e', '#2d2d44'],
            bgStyle: 'infinite',
            boss: null,
            intro: '无尽模式！敌人会不断增强，看你能坚持多久！',
            outro: '挑战结束！你表现得很棒！'
        },
        {
            id: 'level10',
            name: '终极试炼',
            description: '所有Boss轮番上阵',
            difficulty: 7,
            enemySpawnRate: 0.0595,
            enemySpeed: { min: 3.5, max: 7 },
            enemyCount: 80,
            bgColor: ['#0a1a0a', '#1a2d1a'],
            bgStyle: 'ultimate',
            boss: {
                name: '最终审判者',
                health: 260,
                speed: 2.5,
                fireRate: 400,
                pattern: 'final'
            },
            intro: '终极试炼！所有Boss都会登场！',
            outro: '恭喜！你完成了终极试炼！你是真正的星际英雄！'
        },
        {
            id: 'level11',
            name: '全网挑战',
            description: '特殊Boss战：神秘嘉宾空降，贴图与配乐支持自定义',
            difficulty: 5,
            stage: 'boss',
            enemySpawnRate: 0.0255,
            enemySpeed: { min: 2, max: 4 },
            enemyCount: 20,
            spawnWave: 3,
            hasElite: true,
            bgColor: ['#1a0a2e', '#2d1a4a'],
            bgStyle: 'nebula',
            boss: {
                name: '神秘嘉宾',
                title: '全网顶流',
                health: 234,
                speed: 1.6,
                fireRate: 7000,   // 弹幕节奏：约 7 秒一轮（二阶段 4.2 秒）
                size: 150,        // 判定框（自定义贴图更大更醒目）
                pattern: 'free',
                attacks: ['single', 'spread', 'aimed_burst'],
                phase2Attacks: ['ring', 'spiral', 'laser'],
                color: '#ff69b4',
                custom: true
            },
            intro: '特殊挑战关！有位神秘嘉宾空降战场...',
            bossIntro: '舞台灯光亮起！\nBoss - 神秘嘉宾 闪亮登场！',
            outro: '神秘嘉宾谢幕退场！全网挑战成功！'
        },
        {
            id: 'level12',
            name: '雨姐挑战关',
            description: '终极彩蛋：无小怪直击 Boss 雨姐！震屏碎裂转场 16:9 宽幕决战',
            difficulty: 5,
            stage: 'boss',
            enemySpawnRate: 0,
            enemySpeed: { min: 2, max: 4 },
            enemyCount: 0,           // 无小怪：纯 Boss 战
            bgColor: ['#2b0a12', '#4a1420'],
            bgStyle: 'nebula',
            bossWidescreen: true,
            bulletSpeedScale: 0.8,   // 本关普通子弹速度为常规关卡的 0.8 倍
            bossHitSfx: true,        // Boss 受击播放自定义特殊音效（audio/boss_hit.*）
            boss: {
                name: '雨姐',
                title: '全网顶流',
                health: 260,
                speed: 1.6,
                fireRate: 7000,
                size: 150,
                pattern: 'free',
                attacks: ['single', 'spread', 'aimed_burst'],
                phase2Attacks: ['ring', 'spiral', 'laser'],
                color: '#ff4444',
                custom: true
            },
            intro: '雨姐挑战关！传说级的对手出现了...',
            bossIntro: '舞台灯光拉满！\nBoss - 雨姐 闪亮登场！',
            outro: '雨姐挑战成功！你就是全网最强！'
        }
    ],
    enemies: [
        {
            type: 'scout',
            name: '侦察机',
            color: '#ff4757',
            health: 1,
            speed: 2,
            score: 10,
            taunts: ['哼，小菜鸡！', '你能打中我？', '太慢了！', '就这？', '回家吧！']
        },
        {
            type: 'fighter',
            name: '战斗机',
            color: '#ffa502',
            health: 2,
            speed: 1.5,
            score: 20,
            taunts: ['尝尝这个！', '受死吧！', '我很强的！', '看招！', '你完了！']
        },
        {
            type: 'bomber',
            name: '轰炸机',
            color: '#a55eea',
            health: 4,
            speed: 1,
            score: 40,
            taunts: ['轰碎你！', '准备爆炸吧！', '大块头来了！', '接招！', '爆炸吧！']
        },
        {
            type: 'elite',
            name: '精英机',
            color: '#26de81',
            health: 6,
            speed: 2,
            score: 60,
            taunts: ['你不是对手！', '我是最强的！', '绝望吧！', '认输吧！', '没用的！']
        },
        {
            type: 'boss_minion',
            name: 'Boss护卫',
            color: '#ff00ff',
            health: 8,
            speed: 1.8,
            score: 100,
            taunts: ['保护Boss！', '为了Boss！', '不准伤害Boss！', '先过我这关！', '保护主人！']
        }
    ],
    tauntMob: {
        name: '嘲讽机',
        color: '#ffd700',
        health: 4,
        speed: 1.8,
        score: 80,
        taunts: ['道具是我的嫁妆！', '来打我呀～', '追不上我吧！', '嘿嘿，够得着吗？', '宝物在此！', '手慢则无！']
    },
    skills: [
        {
            id: 'clear_screen',
            name: '清屏',
            description: '清除屏幕上所有敌人',
            key: 'e',
            cooldown: 30000
        },
        {
            id: 'slow_time',
            name: '时间减缓',
            description: '敌人速度降低50%持续5秒',
            key: 'r',
            cooldown: 25000
        },
        {
            id: 'double_fire',
            name: '双发模式',
            description: '双倍射速持续8秒',
            key: 'f',
            cooldown: 20000
        }
    ],
    effects: {
        explosions: [
            { name: 'small', particles: 8, colors: ['#ff4757', '#ff6b6b', '#ff8888'] },
            { name: 'medium', particles: 15, colors: ['#ffa502', '#ff8800', '#ff6600'] },
            { name: 'large', particles: 25, colors: ['#a55eea', '#8855aa', '#6644aa'] },
            { name: 'boss', particles: 40, colors: ['#ff00ff', '#ff44ff', '#ff88ff'] }
        ],
        screenShakes: [
            { name: 'light', intensity: 2, duration: 100 },
            { name: 'medium', intensity: 5, duration: 200 },
            { name: 'heavy', intensity: 10, duration: 300 },
            { name: 'boss', intensity: 15, duration: 500 }
        ]
    }
};
