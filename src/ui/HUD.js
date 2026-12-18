export class HUD {
  constructor(actions) {
    this.el = document.createElement('div');
    this.el.className = 'screen hud-screen';
    this.el.innerHTML = `
      <div>
        <div class="hud-top">
          <div class="hud-score-box">
            <div class="hud-score-val" id="hud-score">0</div>
            <div class="hud-sub-row">
              <span id="hud-dist">0 m</span>
              <span class="hud-mult-badge" id="hud-mult">1x</span>
            </div>
          </div>

          <div class="hud-right-group">
            <div class="stat-pill">
              <span class="dot-coin"></span>
              <span id="hud-coins">0</span>
            </div>
            <button class="btn btn-glass btn-icon" id="hud-pause" title="Pause (Esc)">⏸</button>
          </div>
        </div>
        <div class="hud-powerups" id="hud-powerups"></div>
      </div>

      <div class="hud-toast" id="hud-toast">Mission Complete!</div>

      <div class="hud-controls-hint">
        PC: A/D or ←/→ Switch Lane • W/↑/Space Jump • S/↓ Slide • Esc Pause
      </div>
    `;

    this.scoreEl = this.el.querySelector('#hud-score');
    this.distEl = this.el.querySelector('#hud-dist');
    this.multEl = this.el.querySelector('#hud-mult');
    this.coinsEl = this.el.querySelector('#hud-coins');
    this.powerupsEl = this.el.querySelector('#hud-powerups');
    this.toastEl = this.el.querySelector('#hud-toast');
    this._toastTimer = null;

    this.el.querySelector('#hud-pause').onclick = () => actions.pause();
  }

  update(scoreSystem, powerUpManager) {
    this.scoreEl.textContent = Math.floor(scoreSystem.score).toLocaleString();
    this.distEl.textContent = `${Math.floor(scoreSystem.distance)} m`;
    this.multEl.textContent = `${scoreSystem.getTotalMultiplier()}x`;
    this.coinsEl.textContent = scoreSystem.runCoins.toLocaleString();

    if (powerUpManager.activeTimers.size === 0) {
      if (this.powerupsEl.childElementCount > 0) this.powerupsEl.innerHTML = '';
      return;
    }

    let html = '';
    for (const [, info] of powerUpManager.activeTimers.entries()) {
      const pct = Math.max(0, Math.min(100, (info.remaining / info.maxDuration) * 100));
      html += `
        <div class="pu-chip">
          <span>${info.def.icon}</span>
          <div style="flex:1">
            <div style="font-size:11px;font-weight:800;display:flex;justify-content:space-between;">
              <span>${info.def.name}</span>
              <span>${info.remaining.toFixed(1)}s</span>
            </div>
            <div class="pu-chip-bar-bg">
              <div class="pu-chip-bar-fill" style="width:${pct}%;background:${info.def.color};"></div>
            </div>
          </div>
        </div>
      `;
    }
    this.powerupsEl.innerHTML = html;
  }

  showToast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('visible');
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 2800);
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
