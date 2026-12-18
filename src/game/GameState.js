export const STATES = {
  LOADING: 'LOADING',
  MAIN_MENU: 'MAIN_MENU',
  READY: 'READY',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
  CHARACTER_SELECT: 'CHARACTER_SELECT',
  MAP_SELECT: 'MAP_SELECT',
  SHOP: 'SHOP',
  SETTINGS: 'SETTINGS',
  MISSIONS: 'MISSIONS'
};

export class GameState {
  constructor() {
    this.current = STATES.LOADING;
    this.previous = null;
    this.listeners = new Set();
  }

  setState(next) {
    if (this.current === next) return;
    this.previous = this.current;
    this.current = next;
    for (const cb of this.listeners) {
      cb(next, this.previous);
    }
  }

  is(state) {
    return this.current === state;
  }

  isRunningGameplay() {
    return this.current === STATES.PLAYING;
  }

  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}
