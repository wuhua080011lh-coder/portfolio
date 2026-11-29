document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    const gameEngine = new GameEngine(canvas);
    const uiSystem = new UISystem(gameEngine);

    uiSystem.showStartMenu();

    // 浏览器自动播放策略：AudioContext 必须由用户手势激活。
    // 首次点击/按键时初始化音频并开播主菜单配乐（一次性监听）。
    const startMenuMusic = () => {
        gameEngine.playMusicScene('menu');
    };
    document.addEventListener('pointerdown', startMenuMusic, { once: true });
    document.addEventListener('keydown', startMenuMusic, { once: true });

    // 主菜单音量控制按钮
    const volumeSlider = document.getElementById('menuVolumeSlider');
    const volumeIcon = document.querySelector('.volume-icon');
    if (volumeSlider) {
        volumeSlider.addEventListener('input', (e) => {
            const vol = parseInt(e.target.value);
            gameEngine.settings.volume = vol;
            gameEngine.settings.musicVolume = vol;
            gameEngine.updateVolumeSettings();
            // 更新图标
            if (volumeIcon) {
                volumeIcon.textContent = vol === 0 ? '🔇' : vol < 40 ? '🔈' : vol < 70 ? '🔉' : '🔊';
            }
        });
    }
    if (volumeIcon) {
        volumeIcon.addEventListener('click', () => {
            if (gameEngine.settings.muted) {
                gameEngine.settings.muted = false;
                volumeIcon.textContent = '🔊';
                if (volumeSlider) volumeSlider.value = gameEngine.settings.volume;
            } else {
                gameEngine.settings.muted = true;
                volumeIcon.textContent = '🔇';
                if (volumeSlider) volumeSlider.value = 0;
            }
            gameEngine.updateVolumeSettings();
        });
    }

    window.addEventListener('beforeunload', () => {
        gameEngine.destroy();
    });
});
