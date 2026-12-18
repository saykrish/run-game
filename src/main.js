import { Game } from './game/Game.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

const game = new Game(canvas, uiRoot);
window.__METRO_RUSH__ = game;
game.init().catch((err) => {
  console.error('Failed to initialize METRO RUSH:', err);
});
