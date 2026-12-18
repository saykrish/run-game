export class Settings {
  constructor(actions) {
    this.actions = actions;
    this._confirmReset = false;
    this.el = document.createElement('div');
    this.el.className = 'screen screen-backdrop modal-center';
    this.el.innerHTML = `
      <div class="panel panel-sm ui-interactive">
        <div class="panel-header">
          <div class="panel-title">Settings</div>
          <button class="btn btn-glass" id="st-back">✕ Close</button>
        </div>

        <div class="panel-scroll">
          <div class="setting-row">
            <span>Music Volume</span>
            <input type="range" min="0" max="1" step="0.05" id="st-music" />
          </div>
          <div class="setting-row">
            <span>SFX Volume</span>
            <input type="range" min="0" max="1" step="0.05" id="st-sfx" />
          </div>
          <div class="setting-row">
            <span>Audio Mute</span>
            <button class="btn btn-glass" id="st-mute">Sound On</button>
          </div>
          <div class="setting-row">
            <span>Graphics Quality</span>
            <div style="display:flex;gap:6px;">
              <button class="tab-btn" data-q="low">Low</button>
              <button class="tab-btn" data-q="medium">Med</button>
              <button class="tab-btn" data-q="high">High</button>
            </div>
          </div>
          <div class="setting-row">
            <span>Display</span>
            <button class="btn btn-primary" id="st-fs">Toggle Fullscreen</button>
          </div>

          <div style="background:rgba(255,255,255,0.04);border-radius:12px;padding:12px;font-size:12px;color:var(--text-muted);line-height:1.55;">
            <strong style="color:#fff;">Controls:</strong><br/>
            Desktop: ←/→ or A/D (Lanes) • ↑/W/Space (Jump) • ↓/S (Slide) • Esc (Pause)<br/>
            Mobile: Swipe Left/Right/Up/Down
          </div>

          <button class="btn btn-danger" id="st-reset">Reset Saved Progress</button>
        </div>
      </div>
    `;

    this.musicSlider = this.el.querySelector('#st-music');
    this.sfxSlider = this.el.querySelector('#st-sfx');
    this.muteBtn = this.el.querySelector('#st-mute');
    this.resetBtn = this.el.querySelector('#st-reset');

    this.el.querySelector('#st-back').onclick = () => actions.back();
    this.musicSlider.oninput = (e) => actions.setMusicVol(parseFloat(e.target.value));
    this.sfxSlider.oninput = (e) => actions.setSfxVol(parseFloat(e.target.value));
    this.muteBtn.onclick = () => {
      actions.toggleMute();
      if (this._save) this.refresh(this._save);
    };
    this.el.querySelector('#st-fs').onclick = () => actions.toggleFullscreen();

    for (const qBtn of this.el.querySelectorAll('[data-q]')) {
      qBtn.onclick = () => {
        actions.setQuality(qBtn.dataset.q);
        if (this._save) this.refresh(this._save);
      };
    }

    this.resetBtn.onclick = () => {
      if (!this._confirmReset) {
        this._confirmReset = true;
        this.resetBtn.textContent = 'Click Again to Confirm Reset';
        setTimeout(() => {
          this._confirmReset = false;
          this.resetBtn.textContent = 'Reset Saved Progress';
        }, 3000);
      } else {
        this._confirmReset = false;
        this.resetBtn.textContent = 'Progress Reset!';
        actions.resetSave();
        if (this._save) this.refresh(this._save);
      }
    };
  }

  refresh(saveSystem) {
    this._save = saveSystem;
    const s = saveSystem.data.settings;
    this.musicSlider.value = s.musicVolume;
    this.sfxSlider.value = s.sfxVolume;
    this.muteBtn.textContent = s.muted ? '🔇 Muted' : '🔊 Sound On';

    for (const qBtn of this.el.querySelectorAll('[data-q]')) {
      qBtn.classList.toggle('active', qBtn.dataset.q === s.graphicsQuality);
    }
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
