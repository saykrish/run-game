import { STATES } from '../game/GameState.js';
import { LoadingScreen } from './LoadingScreen.js';
import { MainMenu } from './MainMenu.js';
import { HUD } from './HUD.js';
import { PauseMenu } from './PauseMenu.js';
import { GameOver } from './GameOver.js';
import { CharacterSelect } from './CharacterSelect.js';
import { MapSelect } from './MapSelect.js';
import { Shop } from './Shop.js';
import { MissionsModal } from './MissionsModal.js';
import { Settings } from './Settings.js';

export class UIManager {
  constructor(rootEl, actions) {
    this.root = rootEl;
    this.loading = new LoadingScreen();
    this.mainMenu = new MainMenu(actions);
    this.hud = new HUD(actions);
    this.pauseMenu = new PauseMenu(actions);
    this.gameOver = new GameOver(actions);
    this.charSelect = new CharacterSelect(actions);
    this.mapSelect = new MapSelect(actions);
    this.shop = new Shop(actions);
    this.missions = new MissionsModal(actions);
    this.settings = new Settings(actions);

    this.screens = [
      this.loading,
      this.mainMenu,
      this.hud,
      this.pauseMenu,
      this.gameOver,
      this.charSelect,
      this.mapSelect,
      this.shop,
      this.missions,
      this.settings
    ];

    for (const s of this.screens) {
      this.root.appendChild(s.el);
    }
  }

  syncState(state, saveSystem) {
    for (const s of this.screens) s.hide();

    switch (state) {
      case STATES.LOADING:
        this.loading.show();
        break;
      case STATES.MAIN_MENU:
        this.mainMenu.refresh(saveSystem);
        this.mainMenu.show();
        break;
      case STATES.PLAYING:
      case STATES.READY:
        this.hud.show();
        break;
      case STATES.PAUSED:
        this.hud.show();
        this.pauseMenu.refresh(saveSystem);
        this.pauseMenu.show();
        break;
      case STATES.GAME_OVER:
        this.gameOver.show();
        break;
      case STATES.CHARACTER_SELECT:
        this.charSelect.refresh(saveSystem);
        this.charSelect.show();
        break;
      case STATES.MAP_SELECT:
        this.mapSelect.refresh(saveSystem);
        this.mapSelect.show();
        break;
      case STATES.SHOP:
        this.shop.refresh(saveSystem);
        this.shop.show();
        break;
      case STATES.MISSIONS:
        this.missions.refresh(saveSystem);
        this.missions.show();
        break;
      case STATES.SETTINGS:
        this.settings.refresh(saveSystem);
        this.settings.show();
        break;
    }
  }
}
