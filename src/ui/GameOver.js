export class GameOver {
  constructor(actions) {
    this.el = document.createElement('div');
    this.el.className = 'screen screen-backdrop modal-center';
    this.el.innerHTML = `
      <div class="panel panel-sm ui-interactive">
        <div class="panel-header">
          <div class="panel-title">Run Complete</div>
          <span class="card-badge" id="go-newbest" style="background:#ffc82c;color:#0b0f1a;display:none;">NEW BEST!</span>
        </div>

        <div class="go-stats-grid">
          <div class="go-stat"><small>Score</small><strong id="go-score">0</strong></div>
          <div class="go-stat"><small>Best Score</small><strong id="go-best">0</strong></div>
          <div class="go-stat"><small>Distance</small><strong id="go-dist">0 m</strong></div>
          <div class="go-stat"><small>Coins</small><strong id="go-coins">0</strong></div>
        </div>

        <div class="setting-row" style="justify-content:center;font-size:14px;font-weight:700;" id="go-xp-row">
          +0 XP Earned
        </div>

        <div id="go-missions-box" style="display:none;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.4);border-radius:14px;padding:10px 14px;font-size:13px;">
        </div>

        <div style="display:flex;gap:10px;margin-top:4px;">
          <button class="btn btn-glass" style="flex:1;" id="go-menu">🏠 Menu</button>
          <button class="btn btn-play" style="flex:1.6;padding:13px 20px;font-size:18px;" id="go-restart">↻ Play Again</button>
        </div>
      </div>
    `;

    this.el.querySelector('#go-restart').onclick = () => actions.restart();
    this.el.querySelector('#go-menu').onclick = () => actions.mainMenu();
  }

  setSummary(summary, saveSystem, completedMissions) {
    this.el.querySelector('#go-score').textContent = summary.finalScore.toLocaleString();
    this.el.querySelector('#go-best').textContent = saveSystem.data.highScore.toLocaleString();
    this.el.querySelector('#go-dist').textContent = `${summary.finalDist} m`;
    this.el.querySelector('#go-coins').textContent = `+${summary.runCoins}`;
    this.el.querySelector('#go-xp-row').textContent = `+${summary.xpEarned} XP ${summary.leveledUp ? '• LEVEL UP! 🎉' : ''}`;

    const badge = this.el.querySelector('#go-newbest');
    badge.style.display = summary.isNewBest ? 'inline-block' : 'none';

    const mBox = this.el.querySelector('#go-missions-box');
    if (completedMissions && completedMissions.length > 0) {
      mBox.style.display = 'block';
      mBox.innerHTML = `<strong>Missions Completed:</strong><br/>` +
        completedMissions.map((m) => `✓ ${m.title} (+${m.rewardCoins} coins)`).join('<br/>');
    } else {
      mBox.style.display = 'none';
    }
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
