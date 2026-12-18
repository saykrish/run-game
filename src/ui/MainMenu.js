import { renderMetroRushLogo } from './Logo.js';
import { CHARACTERS } from '../player/CharacterData.js';
import { getMapTheme } from '../environment/MapThemes.js';

export class MainMenu {
  constructor(actions) {
    this.actions = actions;
    this.el = document.createElement('div');
    this.el.className = 'screen main-menu';
    this.el.innerHTML = `
      <div class="top-bar ui-interactive">
        ${renderMetroRushLogo(true)}
        <div class="pill-group">
          <div class="stat-pill">
            <span class="level-badge" id="mm-level">LVL 1</span>
            <span id="mm-xp">0 / 250 XP</span>
          </div>
          <div class="stat-pill">
            <span class="dot-coin"></span>
            <span id="mm-coins">0</span>
          </div>
          <div class="stat-pill">
            <span>🏆</span>
            <span id="mm-best">0</span>
          </div>
          <button class="btn btn-glass btn-icon" id="mm-fullscreen" title="Fullscreen">⛶</button>
          <button class="btn btn-glass btn-icon" id="mm-settings" title="Settings">⚙️</button>
        </div>
      </div>

      <div class="main-menu-bottom ui-interactive">
        <div class="menu-char-callout">
          <small id="mm-map-badge">MODERN METRO CITY</small>
          <h3 id="mm-char-name">Kai</h3>
          <p id="mm-char-title">Metro Street Sprinter</p>
        </div>

        <div class="menu-nav-grid">
          <button class="btn btn-glass menu-nav-btn" id="mm-chars"><span>👟</span>Runners</button>
          <button class="btn btn-glass menu-nav-btn" id="mm-maps"><span>🌆</span>Maps</button>
          <button class="btn btn-glass menu-nav-btn" id="mm-shop"><span>🛒</span>Shop</button>
          <button class="btn btn-glass menu-nav-btn" id="mm-missions"><span>🎯</span>Missions</button>
          <button class="btn btn-play" id="mm-play">▶ RUN</button>
        </div>
      </div>
    `;

    this.el.querySelector('#mm-play').onclick = () => actions.play();
    this.el.querySelector('#mm-chars').onclick = () => actions.openCharacters();
    this.el.querySelector('#mm-maps').onclick = () => actions.openMaps();
    this.el.querySelector('#mm-shop').onclick = () => actions.openShop();
    this.el.querySelector('#mm-missions').onclick = () => actions.openMissions();
    this.el.querySelector('#mm-settings').onclick = () => actions.openSettings();
    this.el.querySelector('#mm-fullscreen').onclick = () => actions.toggleFullscreen();
  }

  refresh(saveSystem) {
    const d = saveSystem.data;
    this.el.querySelector('#mm-coins').textContent = d.totalCoins.toLocaleString();
    this.el.querySelector('#mm-best').textContent = d.highScore.toLocaleString();
    this.el.querySelector('#mm-level').textContent = `LVL ${d.level}`;
    this.el.querySelector('#mm-xp').textContent = `${d.xp}/${saveSystem.getXPForNextLevel()} XP`;

    const ch = CHARACTERS.find((c) => c.id === d.selectedCharacter) || CHARACTERS[0];
    this.el.querySelector('#mm-char-name').textContent = ch.name;
    this.el.querySelector('#mm-char-title').textContent = ch.title;

    const map = getMapTheme(d.selectedMap);
    this.el.querySelector('#mm-map-badge').textContent = map.name.toUpperCase();
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
