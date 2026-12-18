import { CHARACTERS, OUTFIT_SKINS } from '../player/CharacterData.js';
import { POWERUP_DEFS } from '../powerups/PowerUpManager.js';

export class Shop {
  constructor(actions) {
    this.actions = actions;
    this.activeTab = 'powerups';
    this.el = document.createElement('div');
    this.el.className = 'screen screen-backdrop modal-center';
    this.el.innerHTML = `
      <div class="panel ui-interactive">
        <div class="panel-header">
          <div class="panel-title">Metro Armory & Shop</div>
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="stat-pill"><span class="dot-coin"></span><span id="sh-coins">0</span></div>
            <button class="btn btn-glass" id="sh-back">✕ Close</button>
          </div>
        </div>

        <div class="tabs-row">
          <button class="tab-btn active" data-tab="powerups">⚡ Power-Ups</button>
          <button class="tab-btn" data-tab="outfits">🎨 Outfits</button>
          <button class="tab-btn" data-tab="characters">👟 Runners</button>
        </div>

        <div class="panel-scroll">
          <div class="cards-grid" id="sh-grid"></div>
        </div>
      </div>
    `;

    this.el.querySelector('#sh-back').onclick = () => actions.back();
    this.grid = this.el.querySelector('#sh-grid');

    for (const tabBtn of this.el.querySelectorAll('.tab-btn')) {
      tabBtn.onclick = () => {
        this.activeTab = tabBtn.dataset.tab;
        for (const b of this.el.querySelectorAll('.tab-btn')) b.classList.remove('active');
        tabBtn.classList.add('active');
        if (this._lastSave) this.refresh(this._lastSave);
      };
    }
  }

  refresh(saveSystem) {
    this._lastSave = saveSystem;
    const d = saveSystem.data;
    this.el.querySelector('#sh-coins').textContent = d.totalCoins.toLocaleString();
    this.grid.innerHTML = '';

    if (this.activeTab === 'powerups') {
      for (const pu of POWERUP_DEFS) {
        const lvl = d.powerUpLevels[pu.id] || 1;
        const maxLvl = 5;
        const cost = pu.upgradeCost * lvl;
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:26px;">${pu.icon}</span>
              <span class="card-badge" style="background:${pu.color}28;color:${pu.color}">LVL ${lvl}/${maxLvl}</span>
            </div>
            <h3 style="font-size:17px;font-weight:800;margin-top:6px;">${pu.name}</h3>
            <p style="font-size:12px;color:var(--text-muted);margin-top:4px;">${pu.desc}</p>
            <div style="font-size:12px;color:var(--accent-secondary);margin-top:6px;font-weight:700;">
              Duration: ${(pu.baseDuration + (lvl - 1) * 2.2).toFixed(1)}s
            </div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.style.width = '100%';
        if (lvl >= maxLvl) {
          btn.className = 'btn btn-glass';
          btn.textContent = '★ MAXED';
          btn.disabled = true;
        } else {
          btn.className = 'btn btn-gold';
          btn.textContent = `Upgrade 🪙 ${cost}`;
          btn.disabled = d.totalCoins < cost;
          btn.onclick = () => {
            if (this.actions.upgradePowerUp(pu.id, cost)) this.refresh(saveSystem);
          };
        }
        card.appendChild(btn);
        this.grid.appendChild(card);
      }
    } else if (this.activeTab === 'outfits') {
      const currentChar = d.selectedCharacter;
      const equippedOutfit = d.equippedOutfits[currentChar] || 'default';
      for (const sk of OUTFIT_SKINS) {
        const unlocked = d.unlockedOutfits.includes(sk.id);
        const equipped = equippedOutfit === sk.id;
        const card = document.createElement('div');
        card.className = `card ${equipped ? 'selected' : ''}`;
        card.innerHTML = `
          <div>
            <div style="display:flex;gap:6px;margin-bottom:8px;">
              <span style="width:20px;height:20px;border-radius:50%;background:${sk.colors ? '#' + sk.colors.top.toString(16).padStart(6, '0') : '#ff5a36'};border:1px solid #fff3;"></span>
              <span style="width:20px;height:20px;border-radius:50%;background:${sk.colors ? '#' + sk.colors.accent.toString(16).padStart(6, '0') : '#00e5ff'};border:1px solid #fff3;"></span>
            </div>
            <h3 style="font-size:17px;font-weight:800;">${sk.name}</h3>
            <p style="font-size:12px;color:var(--text-muted);margin-top:4px;">${sk.desc}</p>
          </div>
        `;
        const btn = document.createElement('button');
        btn.style.width = '100%';
        if (equipped) {
          btn.className = 'btn btn-glass';
          btn.textContent = '✓ Equipped';
          btn.disabled = true;
        } else if (unlocked) {
          btn.className = 'btn btn-primary';
          btn.textContent = 'Equip Outfit';
          btn.onclick = () => {
            this.actions.equipOutfit(sk.id);
            this.refresh(saveSystem);
          };
        } else {
          btn.className = 'btn btn-gold';
          btn.textContent = `🪙 Buy ${sk.cost}`;
          btn.disabled = d.totalCoins < sk.cost;
          btn.onclick = () => {
            if (this.actions.unlockOutfit(sk.id, sk.cost)) this.refresh(saveSystem);
          };
        }
        card.appendChild(btn);
        this.grid.appendChild(card);
      }
    } else {
      for (const ch of CHARACTERS) {
        const unlocked = d.unlockedCharacters.includes(ch.id);
        const equipped = d.selectedCharacter === ch.id;
        const card = document.createElement('div');
        card.className = `card ${equipped ? 'selected' : ''}`;
        card.innerHTML = `
          <div>
            <div style="width:32px;height:7px;border-radius:99px;background:${ch.swatch};margin-bottom:8px;"></div>
            <h3 style="font-size:17px;font-weight:800;">${ch.name}</h3>
            <small style="color:var(--accent-secondary);font-weight:700;">${ch.title}</small>
            <p style="font-size:12px;color:var(--text-muted);margin-top:4px;">${ch.description}</p>
          </div>
        `;
        const btn = document.createElement('button');
        btn.style.width = '100%';
        if (equipped) {
          btn.className = 'btn btn-glass';
          btn.textContent = '✓ Equipped';
          btn.disabled = true;
        } else if (unlocked) {
          btn.className = 'btn btn-primary';
          btn.textContent = 'Equip Runner';
          btn.onclick = () => {
            this.actions.selectCharacter(ch.id);
            this.refresh(saveSystem);
          };
        } else {
          btn.className = 'btn btn-gold';
          btn.textContent = `🪙 Unlock ${ch.cost}`;
          btn.disabled = d.totalCoins < ch.cost;
          btn.onclick = () => {
            if (this.actions.unlockCharacter(ch.id, ch.cost)) this.refresh(saveSystem);
          };
        }
        card.appendChild(btn);
        this.grid.appendChild(card);
      }
    }
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
