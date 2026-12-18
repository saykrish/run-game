import { CHARACTERS } from '../player/CharacterData.js';

export class CharacterSelect {
  constructor(actions) {
    this.actions = actions;
    this.previewId = 'kai';
    this.el = document.createElement('div');
    this.el.className = 'screen';
    this.el.innerHTML = `
      <div class="top-bar ui-interactive">
        <button class="btn btn-glass" id="cs-back">← Back</button>
        <div class="stat-pill"><span class="dot-coin"></span><span id="cs-coins">0</span></div>
      </div>

      <div class="char-select-layout">
        <div></div>
        <div class="char-select-bottom">
          <div class="char-info-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
              <div>
                <small id="cs-title" style="color:var(--accent-secondary);font-weight:800;letter-spacing:0.12em;text-transform:uppercase;"></small>
                <h2 id="cs-name" style="font-size:28px;font-weight:900;margin:2px 0;">Kai</h2>
              </div>
              <button class="btn btn-primary" id="cs-action-btn">Equipped</button>
            </div>
            <p id="cs-desc" style="font-size:13px;color:var(--text-muted);margin-top:6px;"></p>
            <div id="cs-stats" style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"></div>
          </div>

          <div class="char-strip" id="cs-strip"></div>
        </div>
      </div>
    `;

    this.el.querySelector('#cs-back').onclick = () => actions.back();
    this.actionBtn = this.el.querySelector('#cs-action-btn');
    this.strip = this.el.querySelector('#cs-strip');
  }

  refresh(saveSystem) {
    this.previewId = saveSystem.data.selectedCharacter;
    this._render(saveSystem);
  }

  _render(saveSystem) {
    const d = saveSystem.data;
    this.el.querySelector('#cs-coins').textContent = d.totalCoins.toLocaleString();

    const ch = CHARACTERS.find((c) => c.id === this.previewId) || CHARACTERS[0];
    const unlocked = d.unlockedCharacters.includes(ch.id);
    const equipped = d.selectedCharacter === ch.id;

    this.el.querySelector('#cs-title').textContent = ch.title;
    this.el.querySelector('#cs-name').textContent = ch.name;
    this.el.querySelector('#cs-desc').textContent = ch.description;
    this.el.querySelector('#cs-stats').innerHTML = `
      <span class="card-badge" style="background:rgba(255,255,255,0.1)">${ch.stats.style}</span>
      <span class="card-badge" style="background:rgba(0,229,255,0.16);color:#67e8f9">${ch.stats.speedFeel}</span>
      <span class="card-badge" style="background:rgba(255,200,44,0.16);color:#fde047">${ch.stats.perk}</span>
    `;

    if (equipped) {
      this.actionBtn.className = 'btn btn-glass';
      this.actionBtn.textContent = '✓ Equipped';
      this.actionBtn.disabled = true;
    } else if (unlocked) {
      this.actionBtn.className = 'btn btn-primary';
      this.actionBtn.textContent = 'Select Runner';
      this.actionBtn.disabled = false;
      this.actionBtn.onclick = () => {
        this.actions.selectCharacter(ch.id);
        this._render(saveSystem);
      };
    } else {
      const canAfford = d.totalCoins >= ch.cost;
      this.actionBtn.className = 'btn btn-gold';
      this.actionBtn.textContent = `🪙 Unlock ${ch.cost}`;
      this.actionBtn.disabled = !canAfford;
      this.actionBtn.onclick = () => {
        if (this.actions.unlockCharacter(ch.id, ch.cost)) {
          this._render(saveSystem);
        }
      };
    }

    this.strip.innerHTML = '';
    for (const c of CHARACTERS) {
      const isUnlocked = d.unlockedCharacters.includes(c.id);
      const isSelected = c.id === this.previewId;
      const btn = document.createElement('button');
      btn.className = `char-thumb ${isSelected ? 'active' : ''}`;
      btn.innerHTML = `
        <div style="width:26px;height:6px;border-radius:99px;background:${c.swatch};margin-bottom:6px;"></div>
        <div style="font-weight:800;font-size:15px;">${c.name}</div>
        <div style="font-size:11px;color:var(--text-muted);">${
          d.selectedCharacter === c.id ? 'Equipped' : isUnlocked ? 'Unlocked' : `🪙 ${c.cost}`
        }</div>
      `;
      btn.onclick = () => {
        this.previewId = c.id;
        this.actions.previewCharacter(c.id);
        this._render(saveSystem);
      };
      this.strip.appendChild(btn);
    }
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
