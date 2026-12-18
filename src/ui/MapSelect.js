import { MAP_THEMES } from '../environment/MapThemes.js';

export class MapSelect {
  constructor(actions) {
    this.actions = actions;
    this.el = document.createElement('div');
    this.el.className = 'screen screen-backdrop modal-center';
    this.el.innerHTML = `
      <div class="panel ui-interactive">
        <div class="panel-header">
          <div class="panel-title">Select Route Map</div>
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="stat-pill"><span class="dot-coin"></span><span id="ms-coins">0</span></div>
            <button class="btn btn-glass" id="ms-back">✕ Close</button>
          </div>
        </div>
        <div class="panel-scroll">
          <div class="cards-grid" id="ms-grid"></div>
        </div>
      </div>
    `;
    this.el.querySelector('#ms-back').onclick = () => actions.back();
    this.grid = this.el.querySelector('#ms-grid');
  }

  refresh(saveSystem) {
    const d = saveSystem.data;
    this.el.querySelector('#ms-coins').textContent = d.totalCoins.toLocaleString();
    this.grid.innerHTML = '';

    for (const m of MAP_THEMES) {
      const unlocked = d.unlockedMaps.includes(m.id) || d.level >= m.unlockLevel;
      if (unlocked && !d.unlockedMaps.includes(m.id)) {
        d.unlockedMaps.push(m.id);
        saveSystem.save();
      }
      const selected = d.selectedMap === m.id;
      const card = document.createElement('div');
      card.className = `card ${selected ? 'selected' : ''}`;
      card.innerHTML = `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="card-badge" style="background:${m.badgeColor}28;color:${m.badgeColor}">${m.subtitle}</span>
          </div>
          <h3 style="font-size:18px;font-weight:800;">${m.name}</h3>
          <p style="font-size:12px;color:var(--text-muted);margin-top:6px;line-height:1.4;">${m.description}</p>
        </div>
        <div style="margin-top:8px;"></div>
      `;

      const footer = card.lastElementChild;
      const btn = document.createElement('button');
      btn.style.width = '100%';
      if (selected) {
        btn.className = 'btn btn-glass';
        btn.textContent = '✓ Active Route';
        btn.disabled = true;
      } else if (unlocked) {
        btn.className = 'btn btn-primary';
        btn.textContent = 'Select Map';
        btn.onclick = () => {
          this.actions.selectMap(m.id);
          this.refresh(saveSystem);
        };
      } else {
        const canAfford = d.totalCoins >= m.unlockCost;
        btn.className = 'btn btn-gold';
        btn.textContent = `🪙 ${m.unlockCost} (or Lvl ${m.unlockLevel})`;
        btn.disabled = !canAfford;
        btn.onclick = () => {
          if (this.actions.unlockMap(m.id, m.unlockCost)) {
            this.refresh(saveSystem);
          }
        };
      }
      footer.appendChild(btn);
      this.grid.appendChild(card);
    }
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
