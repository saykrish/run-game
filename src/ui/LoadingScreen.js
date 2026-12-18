import { renderMetroRushLogo } from './Logo.js';

export class LoadingScreen {
  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'screen loading-screen active';
    this.el.innerHTML = `
      <div class="loading-tracks-art"></div>
      <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:22px;">
        ${renderMetroRushLogo(false)}
        <div class="loading-bar-wrap">
          <div class="loading-bar-fill" id="loading-fill"></div>
        </div>
        <div class="loading-status" id="loading-status">INITIALIZING TRANSIT GRID... 0%</div>
      </div>
    `;
    this.fill = this.el.querySelector('#loading-fill');
    this.status = this.el.querySelector('#loading-status');
  }

  setProgress(ratio, label = 'LOADING 3D ASSETS') {
    const pct = Math.min(100, Math.round(ratio * 100));
    this.fill.style.width = `${pct}%`;
    this.status.textContent = `${label} ... ${pct}%`;
  }

  show() {
    this.el.classList.add('active');
  }

  hide() {
    this.el.classList.remove('active');
  }
}
