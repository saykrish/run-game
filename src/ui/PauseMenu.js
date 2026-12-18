export class PauseMenu {
  constructor(actions) {
    this.actions = actions;
    this.el = document.createElement('div');
    this.el.className = 'screen screen-backdrop modal-center';
    this.el.innerHTML = `
      <div class="panel panel-sm ui-interactive">
        <div class="panel-header">
          <div class="panel-title">Game Paused</div>
        </div>
        <div class="setting-row">
          <span>Music Volume</span>
          <input type="range" min="0" max="1" step="0.05" id="pm-music" />
        </div>
        <div class="setting-row">
          <span>SFX Volume</span>
          <input type="range" min="0" max="1" step="0.05" id="pm-sfx" />
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:6px;">
          <button class="btn btn-primary" id="pm-resume">▶ Resume Run</button>
          <button class="btn btn-gold" id="pm-restart">↻ Restart</button>
          <button class="btn btn-glass" id="pm-menu">🏠 Main Menu</button>
        </div>
      </div>
    `;

    this.musicSlider = this.el.querySelector('#pm-music');
    this.sfxSlider = this.el.querySelector('#pm-sfx');

    this.el.querySelector('#pm-resume').onclick = () => actions.resume();
    this.el.querySelector('#pm-restart').onclick = () => actions.restart();
    this.el.querySelector('#pm-menu').onclick = () => actions.mainMenu();

    this.musicSlider.oninput = (e) => actions.setMusicVol(parseFloat(e.target.value));
    this.sfxSlider.oninput = (e) => actions.setSfxVol(parseFloat(e.target.value));
  }

  refresh(saveSystem) {
    this.musicSlider.value = saveSystem.data.settings.musicVolume;
    this.sfxSlider.value = saveSystem.data.settings.sfxVolume;
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
